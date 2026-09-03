// engine/threat.js — whom to attack, whom to drain (four-seat series, step
// 1F; plan §8.4). Every question the later steps ask of `chooseOpponent`,
// asked on a four-seat table with the AI seat `ai` choosing, plus the N=2
// regression: on a state with no `turnOrder` the answer is the one opponent
// for every purpose.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chooseOpponent, threatScores, candidateSeats, familyOf, DEFAULT_KNOBS } from '../threat';
import { normalizePersona, personaKnobs, PERSONA_KNOB_DEFAULTS, OPPONENTS } from '../../services/opponents';

describe('threat — the leaf imports what its header says', () => {
  it('seats.js, statics.js and the one P/T reader in services/rules.js — nothing else', () => {
    // The step record says "seats.js and statics.js only"; `getStats` is the
    // recorded deviation (the header explains it). Pinned so the closure can
    // never widen silently — statics.js already imports rules.js, so the
    // module graph below this leaf is exactly what the record allowed.
    const text = readFileSync(fileURLToPath(new URL('../threat.js', import.meta.url)), 'utf-8');
    const imports = [...text.matchAll(/^import\s[^;]*?\sfrom\s+'([^']+)'/gm)].map(m => m[1]);
    expect(imports).toEqual(['./seats', './statics', '../services/rules']);
    const statics = readFileSync(fileURLToPath(new URL('../statics.js', import.meta.url)), 'utf-8');
    expect(statics).toMatch(/^import\s[^;]*\bgetStats\b[^;]*\sfrom\s+'\.\.\/services\/rules'/m);
  });
});

const creature = (id, name, power, toughness, extra = {}) => ({
  instanceId: id, name, typeLine: 'Creature — Beast', owner: id.split('_')[0],
  power: String(power), toughness: String(toughness), ...extra
});
const land = (id) => ({ instanceId: id, name: 'Forest', typeLine: 'Basic Land — Forest', owner: id.split('_')[0] });

/** Four seats in the order player → ai → ai2 → ai3; `ai` is the chooser. */
const fourSeat = (over = {}) => ({
  turnOrder: ['player', 'ai', 'ai2', 'ai3'],
  seats: {
    player: { kind: 'human', personaId: null },
    ai: { kind: 'ai', personaId: 'jace' },
    ai2: { kind: 'ai', personaId: 'liliana' },
    ai3: { kind: 'ai', personaId: 'chandra' }
  },
  activePlayer: 'ai',
  playerLife: 30, aiLife: 40, ai2Life: 25, ai3Life: 35,
  playerBattlefield: [], aiBattlefield: [], ai2Battlefield: [], ai3Battlefield: [],
  playerHand: [], aiHand: [], ai2Hand: [], ai3Hand: [],
  playerLibrary: [], aiLibrary: [], ai2Library: [], ai3Library: [],
  commanderDamage: { player: {}, ai: {}, ai2: {}, ai3: {} },
  ...over
});

const twoSeat = (over = {}) => ({
  activePlayer: 'player',
  playerLife: 30, aiLife: 40,
  playerBattlefield: [creature('player_a', 'Bears', 2, 2)], aiBattlefield: [creature('ai_a', 'Wurm', 6, 6)],
  playerHand: [{ instanceId: 'player_h1' }], aiHand: [],
  playerLibrary: [{ instanceId: 'player_l1' }], aiLibrary: [{ instanceId: 'ai_l1' }, { instanceId: 'ai_l2' }],
  commanderDamage: { player: {}, ai: {} },
  ...over
});

// The heuristics alone: no grudge, no politics.
const NEUTRAL = { grudge: 0, politics: 0 };

const PURPOSES = ['damage', 'drain', 'mill', 'burn', 'defender', 'attack', 'wipe', 'tapAll', 'steal', 'bounce',
  'handPeek', 'discard', 'librarySteal', 'exileTop', 'curse', 'enchantOpponent', 'enchantPlayer', 'somethingElse'];

describe('threat — the lowest-life family', () => {
  it('damage picks the lowest life among the live opponents', () => {
    const s = fourSeat();
    expect(chooseOpponent(s, 'ai', { purpose: 'damage', knobs: NEUTRAL })).toBe('ai2');
    expect(chooseOpponent(s, 'ai', { purpose: 'drain', knobs: NEUTRAL })).toBe('ai2');
    expect(chooseOpponent(s, 'ai', { purpose: 'burn', knobs: NEUTRAL })).toBe('ai2');
    expect(chooseOpponent(s, 'ai', { purpose: 'mill', knobs: NEUTRAL })).toBe('ai2');
    // Seen from the human's seat the lowest opponent is still ai2.
    expect(chooseOpponent(s, 'player', { purpose: 'damage', knobs: NEUTRAL })).toBe('ai2');
  });

  it('breaks a life tie by the commander damage already taken from ME', () => {
    const s = fourSeat({
      playerLife: 25, ai2Life: 25,
      commanderDamage: { player: { ai_cmd_1: 9 }, ai: {}, ai2: { ai_cmd_1: 3, ai3_cmd_1: 20 }, ai3: {} }
    });
    expect(chooseOpponent(s, 'ai', { purpose: 'damage', knobs: NEUTRAL })).toBe('player');
    // Someone else's commander damage is not mine to finish.
    const rows = threatScores(s, 'ai', { purpose: 'damage', knobs: NEUTRAL });
    expect(rows.find(r => r.seat === 'ai2').cmdFromMe).toBe(3);
    expect(rows.find(r => r.seat === 'player').cmdFromMe).toBe(9);
  });

  it('a full tie goes to turn order after the chooser, whatever order the caller listed', () => {
    const s = fourSeat({ playerLife: 25, ai2Life: 25, ai3Life: 25 });
    expect(chooseOpponent(s, 'ai', { purpose: 'damage', knobs: NEUTRAL })).toBe('ai2');
    expect(chooseOpponent(s, 'ai', { purpose: 'damage', knobs: NEUTRAL, candidates: ['player', 'ai3', 'ai2'] })).toBe('ai2');
    expect(chooseOpponent(s, 'ai', { purpose: 'damage', knobs: NEUTRAL, candidates: ['player', 'ai3'] })).toBe('ai3');
    expect(chooseOpponent(s, 'ai2', { purpose: 'damage', knobs: NEUTRAL })).toBe('ai3');
  });

  it('defender picks among the ATTACKED seats only, even when another seat is lower', () => {
    const s = fourSeat({ playerLife: 5, ai2Life: 25, ai3Life: 20 });
    expect(chooseOpponent(s, 'ai', { purpose: 'defender', candidates: ['ai2', 'ai3'], knobs: NEUTRAL })).toBe('ai3');
    expect(chooseOpponent(s, 'ai', { purpose: 'defender', candidates: ['ai2'], knobs: NEUTRAL })).toBe('ai2');
  });

  it('an unknown purpose is the damage answer', () => {
    expect(familyOf('somethingElse')).toBe('lowestLife');
    expect(chooseOpponent(fourSeat(), 'ai', { purpose: 'somethingElse', knobs: NEUTRAL })).toBe('ai2');
    expect(chooseOpponent(fourSeat(), 'ai', { knobs: NEUTRAL })).toBe('ai2');
  });
});

describe('threat — attack', () => {
  const attacker = creature('ai_x', 'Centaur', 3, 3);

  it('prefers the seat whose untapped blockers cannot profitably block a 3/3', () => {
    const s = fourSeat({
      playerLife: 30, ai2Life: 30, ai3Life: 30,
      ai2Battlefield: [creature('ai2_b', 'Wall', 4, 4)],
      ai3Battlefield: [creature('ai3_b', 'Goblin', 2, 2), land('ai3_l')],
      playerBattlefield: [creature('player_b', 'Bigger', 5, 5, { tapped: true })]
    });
    expect(chooseOpponent(s, 'ai', { purpose: 'attack', attacker, candidates: ['ai2', 'ai3'], knobs: NEUTRAL })).toBe('ai3');
    // A tapped 5/5 blocks nothing; the human is as safe as ai3 and ai3 is first in turn order.
    expect(chooseOpponent(s, 'ai', { purpose: 'attack', attacker, knobs: NEUTRAL })).toBe('ai3');
    const rows = threatScores(s, 'ai', { purpose: 'attack', attacker, knobs: NEUTRAL });
    expect(rows.map(r => [r.seat, r.canBlockProfitably])).toEqual([['ai2', true], ['ai3', false], ['player', false]]);
  });

  it('a 3/3 blocker trades and a 1/4 survives: both block profitably; a 2/2 does not', () => {
    const base = fourSeat({ playerLife: 30, ai2Life: 30, ai3Life: 30 });
    const with3 = { ...base, ai2Battlefield: [creature('ai2_b', 'Trader', 3, 3)], ai3Battlefield: [creature('ai3_b', 'Goblin', 2, 2)] };
    expect(chooseOpponent(with3, 'ai', { purpose: 'attack', attacker, candidates: ['ai2', 'ai3'], knobs: NEUTRAL })).toBe('ai3');
    const with14 = { ...base, ai2Battlefield: [creature('ai2_b', 'Wall', 1, 4)], ai3Battlefield: [creature('ai3_b', 'Goblin', 2, 2)] };
    expect(chooseOpponent(with14, 'ai', { purpose: 'attack', attacker, candidates: ['ai2', 'ai3'], knobs: NEUTRAL })).toBe('ai3');
  });

  it('safe outranks close-to-lethal; among safe seats the lowest life wins', () => {
    const s = fourSeat({
      playerLife: 40, ai2Life: 4, ai3Life: 30,
      ai2Battlefield: [creature('ai2_b', 'Wall', 4, 4)]
    });
    // ai2 at 4 life has a 4/4 waiting; ai3 and the human are open — ai3 is lower.
    expect(chooseOpponent(s, 'ai', { purpose: 'attack', attacker, knobs: NEUTRAL })).toBe('ai3');
  });

  it("avoids a seat at 18 from someone ELSE's commander — let them finish it", () => {
    const s = fourSeat({
      playerLife: 30, ai2Life: 30, ai3Life: 20,
      commanderDamage: { player: {}, ai: {}, ai2: {}, ai3: { ai2_cmd_1: 18 } }
    });
    expect(chooseOpponent(s, 'ai', { purpose: 'attack', attacker, candidates: ['ai3', 'player'], knobs: NEUTRAL })).toBe('player');
    // The same 18 from MY commander is a reason to keep going.
    const mine = { ...s, commanderDamage: { player: {}, ai: {}, ai2: {}, ai3: { ai_cmd_1: 18 } } };
    expect(chooseOpponent(mine, 'ai', { purpose: 'attack', attacker, candidates: ['ai3', 'player'], knobs: NEUTRAL })).toBe('ai3');
  });

  it('reads the attacker and the blockers through the statics map when one is given', () => {
    const s = fourSeat({
      playerLife: 30, ai2Life: 30, ai3Life: 30,
      ai2Battlefield: [creature('ai2_b', 'Runt', 2, 2)],
      ai3Battlefield: [creature('ai3_b', 'Goblin', 2, 2)]
    });
    // An anthem on ai2's side makes its 2/2 a 3/3 — now it trades with the attacker.
    const staticsMap = new Map([['ai2_b', { powerDelta: 1, toughnessDelta: 1, grantedKeywords: [] }]]);
    expect(chooseOpponent(s, 'ai', { purpose: 'attack', attacker, candidates: ['ai2', 'ai3'], staticsMap, knobs: NEUTRAL })).toBe('ai3');
    expect(chooseOpponent(s, 'ai', { purpose: 'attack', attacker, candidates: ['ai3', 'ai2'], knobs: NEUTRAL })).toBe('ai2');
  });

  it('with no attacker in hand, attack is the biggest threat', () => {
    const s = fourSeat({ playerLife: 20, ai2Life: 20, ai3Life: 20, ai3Battlefield: [creature('ai3_b', 'Dragon', 6, 6)] });
    expect(chooseOpponent(s, 'ai', { purpose: 'attack', knobs: NEUTRAL })).toBe('ai3');
  });
});

describe('threat — boards, hands, libraries, threats', () => {
  it('wipe picks the largest board by summed power, statics-aware', () => {
    const s = fourSeat({
      ai2Battlefield: [creature('ai2_a', 'Bear', 2, 2), creature('ai2_b', 'Bear', 2, 2), land('ai2_l')],
      ai3Battlefield: [creature('ai3_a', 'Ogre', 3, 3)],
      playerBattlefield: [creature('player_a', 'Elf', 1, 1)]
    });
    expect(chooseOpponent(s, 'ai', { purpose: 'wipe', knobs: NEUTRAL })).toBe('ai2');
    expect(chooseOpponent(s, 'ai', { purpose: 'tapAll', knobs: NEUTRAL })).toBe('ai2');
    expect(chooseOpponent(s, 'ai', { purpose: 'steal', knobs: NEUTRAL })).toBe('ai2');
    expect(chooseOpponent(s, 'ai', { purpose: 'bounce', knobs: NEUTRAL })).toBe('ai2');
    const staticsMap = new Map([['ai3_a', { powerDelta: 2, toughnessDelta: 0, grantedKeywords: [] }]]);
    expect(chooseOpponent(s, 'ai', { purpose: 'wipe', staticsMap, knobs: NEUTRAL })).toBe('ai3');
    expect(threatScores(s, 'ai', { purpose: 'wipe', staticsMap, knobs: NEUTRAL }).map(r => [r.seat, r.board]))
      .toEqual([['ai2', 4], ['ai3', 5], ['player', 1]]);
  });

  it('handPeek and discard pick the fullest hand', () => {
    const s = fourSeat({
      ai3Hand: [{ instanceId: 'ai3_h1' }, { instanceId: 'ai3_h2' }, { instanceId: 'ai3_h3' }],
      playerHand: [{ instanceId: 'player_h1' }, { instanceId: 'player_h2' }]
    });
    expect(chooseOpponent(s, 'ai', { purpose: 'handPeek', knobs: NEUTRAL })).toBe('ai3');
    expect(chooseOpponent(s, 'ai', { purpose: 'discard', knobs: NEUTRAL })).toBe('ai3');
  });

  it('librarySteal and exileTop pick the largest library', () => {
    const s = fourSeat({
      playerLibrary: [{ instanceId: 'player_l1' }, { instanceId: 'player_l2' }],
      ai2Library: [{ instanceId: 'ai2_l1' }]
    });
    expect(chooseOpponent(s, 'ai', { purpose: 'librarySteal', knobs: NEUTRAL })).toBe('player');
    expect(chooseOpponent(s, 'ai', { purpose: 'exileTop', knobs: NEUTRAL })).toBe('player');
  });

  it('curse and enchantOpponent pick the biggest threat: board first, life as the tie-break', () => {
    const s = fourSeat({
      ai2Life: 20, ai3Life: 40, playerLife: 40,
      ai2Battlefield: [creature('ai2_a', 'Dragon', 6, 6)]
    });
    // ai2: 6 + 20/4 = 11; ai3: 0 + 10 = 10; player: 10.
    expect(chooseOpponent(s, 'ai', { purpose: 'curse', knobs: NEUTRAL })).toBe('ai2');
    expect(chooseOpponent(s, 'ai', { purpose: 'enchantOpponent', knobs: NEUTRAL })).toBe('ai2');
    const even = { ...s, ai2Battlefield: [] };
    expect(chooseOpponent(even, 'ai', { purpose: 'curse', knobs: NEUTRAL })).toBe('ai3');
  });

  it('enchantPlayer may list the chooser, who is never preferred and chosen only alone', () => {
    const s = fourSeat();
    expect(chooseOpponent(s, 'ai', { purpose: 'enchantPlayer', candidates: ['ai', 'ai2', 'ai3', 'player'], knobs: NEUTRAL })).not.toBe('ai');
    expect(chooseOpponent(s, 'ai', { purpose: 'enchantPlayer', candidates: ['ai'], knobs: NEUTRAL })).toBe('ai');
    expect(chooseOpponent(s, 'ai', { purpose: 'damage', candidates: ['ai', 'ai3'], knobs: NEUTRAL })).toBe('ai3');
    expect(candidateSeats(s, 'ai', ['ai', 'player', 'ai3'])).toEqual(['ai3', 'player', 'ai']);
  });
});

describe('threat — the persona knobs', () => {
  it('grudge: 1 picks the seat that attacked me last turn over a slightly lower one', () => {
    const s = fourSeat({
      ai2Life: 25, ai3Life: 26,
      seats: { ...fourSeat().seats, ai: { kind: 'ai', personaId: 'jace', lastAttackedBy: { seat: 'ai3', turn: 7 } } }
    });
    expect(chooseOpponent(s, 'ai', { purpose: 'damage', knobs: { grudge: 0, politics: 0 } })).toBe('ai2');
    expect(chooseOpponent(s, 'ai', { purpose: 'damage', knobs: { grudge: 1, politics: 0 } })).toBe('ai3');
    expect(threatScores(s, 'ai', { purpose: 'damage', knobs: { grudge: 1, politics: 0 } }).map(r => [r.seat, r.attackedMe]))
      .toEqual([['ai2', false], ['ai3', true], ['player', false]]);
    // A grudge is a nudge, never an override: a lethal gap still wins.
    const gap = { ...s, ai2Life: 5 };
    expect(chooseOpponent(gap, 'ai', { purpose: 'damage', knobs: { grudge: 1, politics: 0 } })).toBe('ai2');
  });

  it('politics: 1 avoids the leader (highest life + board) when another seat is close', () => {
    const s = fourSeat({
      aiLife: 30, ai2Life: 25, ai3Life: 26, playerLife: 30,
      ai2Battlefield: [creature('ai2_a', 'Titan', 20, 20)]
    });
    expect(chooseOpponent(s, 'ai', { purpose: 'damage', knobs: { grudge: 0, politics: 0 } })).toBe('ai2');
    expect(chooseOpponent(s, 'ai', { purpose: 'damage', knobs: { grudge: 0, politics: 1 } })).toBe('ai3');
    expect(threatScores(s, 'ai', { purpose: 'damage', knobs: NEUTRAL }).map(r => [r.seat, r.leader]))
      .toEqual([['ai2', true], ['ai3', false], ['player', false]]);
    // When the chooser itself leads, politics moves nothing.
    const meLeading = { ...s, ai2Battlefield: [], aiLife: 40 };
    expect(chooseOpponent(meLeading, 'ai', { purpose: 'damage', knobs: { grudge: 0, politics: 1 } })).toBe('ai2');
    expect(threatScores(meLeading, 'ai', { purpose: 'damage', knobs: NEUTRAL }).every(r => r.leader === false)).toBe(true);
  });

  it('the leaf defaults to the roster defaults, and the roster stamps them on every persona', () => {
    expect(DEFAULT_KNOBS).toEqual(PERSONA_KNOB_DEFAULTS);
    expect(DEFAULT_KNOBS).toEqual({ grudge: 0.5, politics: 0.5 });
    const bare = normalizePersona({ name: 'Nobody Special' });
    expect([bare.grudge, bare.politics]).toEqual([0.5, 0.5]);
    expect(personaKnobs({})).toEqual({ grudge: 0.5, politics: 0.5 });
    expect(personaKnobs({ grudge: 2, politics: -1 })).toEqual({ grudge: 1, politics: 0 });
    expect(normalizePersona({ name: 'Hothead', grudge: '0.9', politics: 'x' })).toMatchObject({ grudge: 0.9, politics: 0.5 });
    // The two built-ins that differ, and one that plays at the defaults.
    expect(personaKnobs(OPPONENTS.find(o => o.id === 'chandra'))).toEqual({ grudge: 0.9, politics: 0.1 });
    expect(personaKnobs(OPPONENTS.find(o => o.id === 'jace'))).toEqual({ grudge: 0.2, politics: 0.8 });
    expect(personaKnobs(OPPONENTS.find(o => o.id === 'nissa'))).toEqual({ grudge: 0.5, politics: 0.5 });
    // Omitting `knobs` is the same as passing the defaults.
    const s = fourSeat({ ai2Life: 25, ai3Life: 26, seats: { ...fourSeat().seats, ai: { kind: 'ai', personaId: 'jace', lastAttackedBy: { seat: 'ai3', turn: 7 } } } });
    expect(threatScores(s, 'ai', { purpose: 'damage' })).toEqual(threatScores(s, 'ai', { purpose: 'damage', knobs: DEFAULT_KNOBS }));
  });
});

describe('threat — live seats, N=2, determinism', () => {
  it('an eliminated candidate is never chosen, even when listed explicitly', () => {
    const s = fourSeat({
      ai2Life: 1,
      seats: { ...fourSeat().seats, ai2: { kind: 'ai', personaId: 'liliana', eliminated: { reason: 'life', turn: 9, sweep: 1, by: null } } }
    });
    for (const purpose of PURPOSES) {
      expect(chooseOpponent(s, 'ai', { purpose, knobs: NEUTRAL, attacker: creature('ai_x', 'Centaur', 3, 3) })).not.toBe('ai2');
    }
    expect(chooseOpponent(s, 'ai', { purpose: 'damage', candidates: ['ai2', 'ai3'], knobs: NEUTRAL })).toBe('ai3');
    expect(chooseOpponent(s, 'ai', { purpose: 'damage', candidates: ['ai2'], knobs: NEUTRAL })).toBeNull();
    expect(candidateSeats(s, 'ai', ['ai2', 'ai3'])).toEqual(['ai3']);
  });

  it('no candidates → null: an empty list, unknown ids, or every opponent gone', () => {
    const s = fourSeat();
    expect(chooseOpponent(s, 'ai', { purpose: 'damage', candidates: [] })).toBeNull();
    expect(chooseOpponent(s, 'ai', { purpose: 'damage', candidates: ['ai9', 'nobody'] })).toBeNull();
    expect(threatScores(s, 'ai', { purpose: 'damage', candidates: [] })).toEqual([]);
    const gone = () => ({ kind: 'ai', personaId: null, eliminated: { reason: 'life', turn: 3, sweep: 1, by: null } });
    const alone = fourSeat({ seats: { player: gone(), ai: { kind: 'ai', personaId: 'jace' }, ai2: gone(), ai3: gone() } });
    expect(chooseOpponent(alone, 'ai', { purpose: 'damage' })).toBeNull();
    expect(chooseOpponent(alone, 'ai', { purpose: 'attack', attacker: creature('ai_x', 'Centaur', 3, 3) })).toBeNull();
  });

  it('N=2 (no turnOrder): the one opponent for every purpose, from either seat', () => {
    const s = twoSeat();
    const attacker = creature('ai_x', 'Centaur', 3, 3);
    for (const purpose of PURPOSES) {
      expect(chooseOpponent(s, 'ai', { purpose, attacker })).toBe('player');
      expect(chooseOpponent(s, 'player', { purpose, attacker: creature('player_x', 'Centaur', 3, 3) })).toBe('ai');
    }
    // The seatless coverage-probe shape too: no life keys, no seats map.
    expect(chooseOpponent({}, 'ai', { purpose: 'damage' })).toBe('player');
    expect(chooseOpponent({}, 'player', { purpose: 'wipe' })).toBe('ai');
    expect(threatScores(s, 'player', { purpose: 'damage' })).toEqual([{
      seat: 'ai', life: 40, board: 6, hand: 0, library: 2, cmdFromMe: 0, attackedMe: false, leader: true, score: -40 - 0.5 * 6
    }]);
  });

  it('is deterministic across calls and does not mutate the state', () => {
    const s = fourSeat({
      playerLife: 25, ai2Life: 25, ai3Life: 25,
      ai2Battlefield: [creature('ai2_a', 'Bear', 2, 2)],
      seats: { ...fourSeat().seats, ai: { kind: 'ai', personaId: 'jace', lastAttackedBy: { seat: 'player', turn: 2 } } }
    });
    const frozen = JSON.stringify(s);
    const first = chooseOpponent(s, 'ai', { purpose: 'damage' });
    const rows = threatScores(s, 'ai', { purpose: 'damage' });
    for (let i = 0; i < 5; i += 1) {
      expect(chooseOpponent(s, 'ai', { purpose: 'damage' })).toBe(first);
      expect(threatScores(s, 'ai', { purpose: 'damage' })).toEqual(rows);
    }
    expect(JSON.stringify(s)).toBe(frozen);
    expect(rows.map(r => r.seat)).toEqual(['ai2', 'ai3', 'player']);
  });
});
