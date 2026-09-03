// Four-seat series, step 2D — a seat that loses leaves the game (CR 800.4a)
// in the printed order, every loser of one check in one sweep, the game
// continues to the last seat standing, and the two-player game is the
// special case in which nothing is ever swept (plan §7; §0.4 R5–R7, R18, M32).
//
// Everything below is pinned on APPLIED STATE through the real entry points
// — `runStateBasedActions` (the sweep inside the fixed-point loop),
// `applyMutations` (which ends in that loop), `checkGameEnd` (through
// rules.js, the name the table reads), `concedeSeat`, `revertControlWhere` —
// never by calling the clause helpers one at a time. Every oracle string is
// real Scryfall text.

import { describe, it, expect, afterAll } from 'vitest';
import { runStateBasedActions } from '../sba';
import { applyMutations } from '../mutations';
import { revertControlWhere } from '../ownership';
import { turnOrdinal } from '../phases';
import { liveSeats, activeSeatForPriority, humanSeat, isAiVersusAi } from '../seats';
import { registerResumer, unregisterResumer } from '../resumers';
import { checkGameEnd } from '../../services/rules';
import {
  seatLoses, lossReasonOf, losersOf, eliminateSeat, sweepEliminatedSeats, concedeSeat, gameOverLine,
  checkGameEnd as checkGameEndOfTable
} from '../elimination';

const SEATS = ['player', 'ai', 'ai2', 'ai3'];
const ZONES = ['Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library', 'PhasedOut'];

/** A four-seat table, ai3's turn, ai3 holding priority two passes into the round. */
const fourSeatState = (over = {}) => {
  const s = {
    turnOrder: [...SEATS],
    seats: {
      player: { kind: 'human', personaId: null },
      ai: { kind: 'ai', personaId: 'jace' },
      ai2: { kind: 'ai', personaId: 'liliana' },
      ai3: { kind: 'ai', personaId: 'chandra' }
    },
    stack: [], logHistory: [],
    activePlayer: 'ai3', priorityPlayer: 'ai3', passedInSuccession: 2, holdingPriority: false,
    turnNumber: 5, currentPhase: 'main1',
    commanderDamage: { player: {}, ai: {}, ai2: {}, ai3: {} }
  };
  SEATS.forEach(seat => {
    ZONES.forEach(z => { s[`${seat}${z}`] = []; });
    s[`${seat}Life`] = 40;
    s[`${seat}ManaPool`] = {};
    s[`${seat}DeckedOut`] = false;
    s[`${seat}CommandZone`] = { commander: { instanceId: `${seat}_cmd_1`, name: `Commander of ${seat}` }, taxCount: 0, inZone: true };
  });
  return { ...s, ...over };
};

/** The two-seat state every older fixture builds. */
const twoSeatState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerHand: [], aiHand: [],
  playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40,
  playerDeckedOut: false, aiDeckedOut: false,
  playerManaPool: {}, aiManaPool: {},
  commanderDamage: { player: {}, ai: {} },
  stack: [], logHistory: [], activePlayer: 'player', priorityPlayer: 'player', turnNumber: 3,
  ...over
});

const creature = (id, owner, name, over = {}) => ({
  instanceId: id, owner, name, typeLine: 'Creature — Bear',
  power: '2', toughness: '2', rulesText: '', cmc: 2, manaCost: '{1}{G}',
  counters: {}, tapped: false, summoningSickness: false, ...over
});
const card = (id, owner, name, typeLine = 'Instant', over = {}) => ({
  instanceId: id, owner, name, typeLine, rulesText: '', cmc: 1, manaCost: '{R}', counters: {}, ...over
});
const names = (pile) => (pile || []).map(c => c.name);
const log = (state) => (state.logHistory || []).join('\n');
const apply = (state, muts, controller) => applyMutations(state, muts, controller, {});

// The walk resumer the request tests use: parks on the human, answers for
// anyone else, settles by recording the batch on the state.
const WALK = 'elimination-test-walk';
registerResumer(WALK, (request) => ({
  decide: (state, seat) => (seat === 'player' ? { ask: { ...request } } : `answer-of-${seat}`),
  settle: (state, batch) => ({ ...state, settled: batch })
}));
afterAll(() => unregisterResumer(WALK));

// ---------------------------------------------------------------------------

describe('2D — ai3 at 0 life leaves the game, CR 800.4a in order', () => {
  const table = () => fourSeatState({
    ai3Life: 0,
    ai3Battlefield: [
      creature('ai3_bear', 'ai3', 'Bear of AI3'),
      // Owned by ai, controlled by ai3 through ai3's Mind Control — a control effect that ends.
      creature('ai_taken', 'ai', 'Taken by AI3', { controlSourceId: 'ai3_mc' }),
      card('ai3_mc', 'ai3', 'Mind Control', 'Enchantment — Aura', { rulesText: 'Enchant creature\nYou control enchanted creature.', attachedTo: 'ai_taken', cmc: 4 }),
      // Owned by ai, cast by ai3 off Gonti — controlled by default, no effect to end.
      creature('ai_prize', 'ai', 'Prize of Gonti')
    ],
    aiBattlefield: [
      // Owned by ai3, controlled by ai through ai's Mind Control: it leaves the game from ai's field.
      creature('ai3_lent', 'ai3', 'Lent to AI', { controlSourceId: 'ai_mc' }),
      card('ai_mc', 'ai', 'Mind Control', 'Enchantment — Aura', { rulesText: 'Enchant creature\nYou control enchanted creature.', attachedTo: 'ai3_lent', cmc: 4 }),
      card('ai_watch', 'ai', 'Watcher', 'Enchantment', { rulesText: 'Whenever a creature you control leaves the battlefield, you gain 2 life.', cmc: 3 }),
      creature('ai_artist', 'ai', 'Blood Artist', {
        typeLine: 'Creature — Vampire', power: '0', toughness: '1',
        rulesText: 'Whenever Blood Artist or another creature dies, target player loses 1 life and you gain 1 life.'
      })
    ],
    ai2Exile: [
      card('ai3_imp', 'ai3', 'Impulse Card', 'Instant', { castPermission: { by: 'ai2', free: false } }),
      card('ai2_ex', 'ai2', 'Own Exiled', 'Sorcery')
    ],
    ai3Hand: [card('ai3_h1', 'ai3', 'In Hand')],
    ai3Library: [card('ai3_l1', 'ai3', 'On Top'), card('ai3_l2', 'ai3', 'Below')],
    ai3Graveyard: [card('ai3_g1', 'ai3', 'Buried')],
    playerBattlefield: [
      creature('player_att', 'player', 'Attacker', { attacking: true, attackingPlayer: 'ai3' }),
      card('player_curse', 'player', 'Curse of Vengeance', 'Enchantment — Aura Curse', {
        rulesText: 'Enchant player\nWhenever enchanted player casts a spell, put a spite counter on Curse of Vengeance.',
        attachedToPlayer: 'ai3', attachedToName: 'AI3', cmc: 1
      })
    ],
    stack: [
      { instanceId: 'stack_1', controller: 'ai3', card: card('ai3_bolt', 'ai3', 'Lightning Bolt'), targetCardId: null, countered: false },
      // Villainous Wealth: ai's card, cast and controlled by ai3.
      { instanceId: 'stack_2', controller: 'ai3', card: card('ai_titan', 'ai', 'Sun Titan', 'Creature — Giant', { castPermission: { by: 'ai3', free: true }, cmc: 6 }), targetCardId: null, countered: false },
      { instanceId: 'stack_3', controller: 'ai', card: card('ai_spell', 'ai', 'Own Spell'), targetCardId: null, countered: false },
      { instanceId: 'trigger_1', controller: 'ai3', isTrigger: true, card: { name: 'Bear Death Trigger', isTrigger: true, typeLine: 'Triggered Ability', rulesText: 'x' }, targetCardId: null, countered: false }
    ],
    // A walk parked on the human with ai3's answer already recorded.
    pendingKeepSacrifice: {
      sourceCardName: 'Fleshbag Marauder', who: 'player', keep: [], sacrifice: [],
      audience: 'player', remainingSeats: ['ai2'],
      answers: [{ seat: 'ai3', answer: ['ai3_bear'] }, { seat: 'ai', answer: ['ai_x'] }],
      resumeKey: WALK, controller: 'ai', mode: 'simultaneous'
    }
  });

  it('runStateBasedActions departs ai3: owned objects gone from every zone of every seat, control ended, what it still controlled exiled, its stack objects gone', () => {
    const state = table();
    const s = runStateBasedActions(state);

    // (10) the record and the counter; the seating untouched; the turn goes on without an active player.
    expect(s.seats.ai3.eliminated).toEqual({ reason: 'life', turn: turnOrdinal(state), sweep: 1, by: null });
    expect(s.eliminationSweeps).toBe(1);
    expect(s.turnOrder).toEqual(SEATS);
    expect(s.activePlayer).toBe('ai3');
    expect(activeSeatForPriority(s)).toBe('player');
    expect(liveSeats(s)).toEqual(['player', 'ai', 'ai2']);
    expect(log(s)).toContain('=== AI3 leaves the game (life) ===');

    // (1) every zone of ai3's is empty, its commander gone from its command zone.
    ZONES.forEach(z => expect(s[`ai3${z}`]).toEqual([]));
    expect(s.ai3CommandZone.commander).toBeNull();
    // (1) the permanent it owned on ai's field left the game — and ai's Mind Control, orphaned, is binned by the loop.
    expect(names(s.aiBattlefield)).not.toContain('Lent to AI');
    expect(names(s.aiBattlefield)).not.toContain('Mind Control');
    expect(names(s.aiGraveyard)).toContain('Mind Control');
    // (1) its face-down castable card left ai2's exile; ai2's own card stays.
    expect(names(s.ai2Exile)).toEqual(['Own Exiled']);
    // (2) the creature it controlled through an effect is back on ai's field, unmarked.
    const back = s.aiBattlefield.find(c => c.instanceId === 'ai_taken');
    expect(back).toBeTruthy();
    expect(back.controlSourceId).toBeUndefined();
    // (4) the Gonti prize it controlled by default is in its OWNER's exile.
    expect(names(s.aiExile)).toContain('Prize of Gonti');
    // (1)/(3)/(4) the stack: its spell gone, its trigger ceased, the Villainous-Wealth spell in ai's exile, ai's own spell untouched.
    expect(s.stack.map(i => i.instanceId)).toEqual(['stack_3']);
    expect(names(s.aiExile)).toContain('Sun Titan');
    expect(s.aiExile.find(c => c.name === 'Sun Titan').castPermission).toBeUndefined();
    expect(log(s)).toContain('"Bear Death Trigger" on the Stack ceases to exist — AI3 has left the game.');
    // (5) the leaves-the-battlefield observer on ai's field saw its own creature leave; Blood Artist did not (CR 700.4).
    expect(s.aiLife).toBe(42);
    expect(log(s)).not.toContain('Blood Artist');
    // The Curse on the departed player has nothing to enchant (CR 704.5m).
    expect(names(s.playerBattlefield)).toEqual(['Attacker']);
    expect(names(s.playerGraveyard)).toEqual(['Curse of Vengeance']);
    // (7) its recorded answer is dropped from the walk, which stays parked on the human.
    expect(s.pendingKeepSacrifice.answers).toEqual([{ seat: 'ai', answer: ['ai_x'] }]);
    expect(s.pendingKeepSacrifice.audience).toBe('player');
    // (8) priority to the next live seat, the pass count kept.
    expect(s.priorityPlayer).toBe('player');
    expect(s.passedInSuccession).toBe(2);
    expect(s.holdingPriority).toBe(false);
    // (9) the attacker aimed at it is still attacking it.
    expect(s.playerBattlefield[0]).toMatchObject({ attacking: true, attackingPlayer: 'ai3' });
    // The game is not over: three seats play on.
    expect(checkGameEnd(s)).toEqual({ over: false });
  });

  it('(6) a CREATE_TOKEN for the departed seat creates nothing, out loud', () => {
    const s = runStateBasedActions(table());
    const t = apply(s, [{ type: 'CREATE_TOKEN', controller: 'ai3', name: 'Spirit', typeLine: 'Creature — Spirit', power: '1', toughness: '1', amount: 1 }], 'ai3');
    expect(t.ai3Battlefield).toEqual([]);
    expect(log(t)).toContain('AI3 has left the game — no "Spirit" token is created.');
    // …while a live seat still gets its token.
    const u = apply(s, [{ type: 'CREATE_TOKEN', controller: 'ai2', name: 'Spirit', typeLine: 'Creature — Spirit', power: '1', toughness: '1', amount: 1 }], 'ai2');
    expect(u.ai2Battlefield).toHaveLength(1);
  });

  it('(7) a walk parked ON the departed seat resumes past it and parks on the human', () => {
    const state = fourSeatState({
      ai3Life: 0,
      pendingKeepSacrifice: {
        sourceCardName: 'Fleshbag Marauder', audience: 'ai3', remainingSeats: ['player'],
        answers: [{ seat: 'ai', answer: 'answer-of-ai' }], resumeKey: WALK, controller: 'ai', mode: 'simultaneous'
      }
    });
    const s = runStateBasedActions(state);
    expect(s.pendingKeepSacrifice).toMatchObject({
      audience: 'player', remainingSeats: [], answers: [{ seat: 'ai', answer: 'answer-of-ai' }], resumeKey: WALK, controller: 'ai'
    });
    expect(s.settled).toBeUndefined();
  });

  it('(7) a walk whose CONTROLLER left is dropped: its spell ceased to exist', () => {
    const state = fourSeatState({
      ai3Life: 0,
      pendingKeepSacrifice: {
        sourceCardName: 'Fleshbag Marauder', audience: 'player', remainingSeats: ['ai2'],
        answers: [], resumeKey: WALK, controller: 'ai3', mode: 'simultaneous'
      }
    });
    const s = runStateBasedActions(state);
    expect(s.pendingKeepSacrifice).toBeNull();
    expect(log(s)).toContain('[Request] "Fleshbag Marauder" — AI3, whose spell asked it, has left the game; the request is dropped.');
  });

  it('the human seat leaves like any other: priority handed on, the hold released, the table an AI-vs-AI game', () => {
    const state = fourSeatState({ playerLife: 0, priorityPlayer: 'player', holdingPriority: true, activePlayer: 'player' });
    const s = runStateBasedActions(state);
    expect(s.seats.player.eliminated).toMatchObject({ reason: 'life', sweep: 1 });
    expect(s.priorityPlayer).toBe('ai');
    expect(s.holdingPriority).toBe(false);
    expect(humanSeat(s)).toBeNull();
    expect(isAiVersusAi(s)).toBe(true);
    expect(activeSeatForPriority(s)).toBe('ai');
    expect(checkGameEnd(s)).toEqual({ over: false });
  });

  it('a departed seat is never departed twice', () => {
    const s = runStateBasedActions(table());
    expect(eliminateSeat(s, 'ai3', 'life')).toBe(s);
    expect(sweepEliminatedSeats(s)).toEqual({ state: s, changed: false, departed: [] });
    expect(runStateBasedActions(s).eliminationSweeps).toBe(1);
  });

  it("(1) a live seat's card in the departed seat's exile goes home WITHOUT the dead cast permission; a permission the departed seat held anywhere is dropped", () => {
    const state = fourSeatState({
      ai3Life: 0,
      // ai's card, exiled into ai3's pile with ai3 allowed to cast it (the Gonti / impulse shape).
      ai3Exile: [card('ai_imp', 'ai', 'Impulse of AI', 'Instant', { castPermission: { by: 'ai3', free: false } })],
      aiExile: [
        card('ai_imp2', 'ai', 'Second Impulse', 'Instant', { castPermission: { by: 'ai3', free: true } }),
        card('ai_keep', 'ai', 'Kept', 'Instant', { castPermission: { by: 'ai2', free: false } })
      ],
      playerGraveyard: [card('player_g', 'player', 'From the Yard', 'Sorcery', { castPermission: { by: 'ai3', free: false } })]
    });
    const s = runStateBasedActions(state);
    expect(s.ai3Exile).toEqual([]);
    expect(s.aiExile.map(c => [c.name, c.castPermission ?? null])).toEqual([
      ['Second Impulse', null], ['Kept', { by: 'ai2', free: false }], ['Impulse of AI', null]
    ]);
    expect(s.playerGraveyard.map(c => [c.name, c.castPermission ?? null])).toEqual([['From the Yard', null]]);
    expect(log(s)).toContain('"Impulse of AI" goes to AI\'s exile — it was in AI3\'s (CR 400.3).');
    expect(log(s)).toContain('"Impulse of AI" may no longer be cast — AI3, who could cast it, has left the game.');
    expect(log(s)).toContain('"Second Impulse" may no longer be cast — AI3, who could cast it, has left the game.');
    expect(log(s)).not.toContain('"Kept" may no longer be cast');
  });

  it('(6) a draw echo stamped for the departed seat is cleared; another seat\'s stays', () => {
    const gone = runStateBasedActions(fourSeatState({ ai3Life: 0, pendingTurnDrawEvent: 'ai3' }));
    expect(gone.seats.ai3.eliminated).toBeTruthy();
    expect('pendingTurnDrawEvent' in gone).toBe(false);
    const kept = runStateBasedActions(fourSeatState({ ai3Life: 0, pendingTurnDrawEvent: 'ai' }));
    expect(kept.pendingTurnDrawEvent).toBe('ai');
  });

  it('the human chair played by an AI leaves like any seat: priority to ai with the count kept, the table AI-vs-AI, the standings carry its persona', () => {
    const state = fourSeatState({
      playerLife: 0, priorityPlayer: 'player', holdingPriority: true, activePlayer: 'player', passedInSuccession: 1,
      seats: { ...fourSeatState().seats, player: { kind: 'ai', personaId: 'vraska' } }
    });
    const s = runStateBasedActions(state);
    expect(s.seats.player).toEqual({ kind: 'ai', personaId: 'vraska', eliminated: { reason: 'life', turn: turnOrdinal(state), sweep: 1, by: null } });
    expect(s.priorityPlayer).toBe('ai');
    expect(s.passedInSuccession).toBe(1);
    expect(s.holdingPriority).toBe(false);
    expect(activeSeatForPriority(s)).toBe('ai');
    expect(humanSeat(s)).toBeNull();
    expect(isAiVersusAi(s)).toBe(true);
    expect(log(s)).toContain('=== PLAYER leaves the game (life) ===');
    expect(checkGameEnd(s)).toEqual({ over: false });
    const end = checkGameEnd({ ...s, ai2Life: 0, ai3Life: 0 });
    expect(end).toMatchObject({ over: true, winner: 'ai', reason: 'life' });
    expect(end.standings.find(r => r.seat === 'player')).toMatchObject({ personaId: 'vraska', place: 4, reason: 'life', sweep: 1, life: 0 });
  });
});

// ---------------------------------------------------------------------------

describe('2D — simultaneous losers share the sweep whatever the first departure triggers', () => {
  // The Watcher's text is the shape 2B's leaves-the-battlefield observer
  // reads; its compiled gain applies inline through applyMutations, which
  // ends in runStateBasedActions — a NESTED state-based pass mid-departure.
  const WATCH = 'Whenever a creature you control leaves the battlefield, you gain 2 life.';
  const MC = 'Enchant creature\nYou control enchanted creature.';
  const board = () => fourSeatState({
    ai2Life: 0, ai3Life: 0,
    aiBattlefield: [
      // ai2's creature under ai's Mind Control: it leaves ai's field when ai2 departs, and ai's Watcher sees it.
      creature('ai2_taken', 'ai2', 'Taken by AI', { controlSourceId: 'ai_mc' }),
      card('ai_mc', 'ai', 'Mind Control', 'Enchantment — Aura', { rulesText: MC, attachedTo: 'ai2_taken', cmc: 4 }),
      card('ai_watch', 'ai', 'Watcher', 'Enchantment', { rulesText: WATCH, cmc: 3 })
    ],
    ai3Battlefield: [
      // ai3 loses alongside ai2 and holds the same Watcher over ai2's creature: it must gain nothing.
      creature('ai2_lent', 'ai2', 'Lent to AI3', { controlSourceId: 'ai3_mc' }),
      card('ai3_mc', 'ai3', 'Mind Control', 'Enchantment — Aura', { rulesText: MC, attachedTo: 'ai2_lent', cmc: 4 }),
      card('ai3_watch', 'ai3', 'Watcher', 'Enchantment', { rulesText: WATCH, cmc: 3 })
    ],
    // ai2 controls a creature ai3 owns: with ai3 already stamped, the revert exiles it (and announces it) rather than returning it.
    ai2Battlefield: [
      creature('ai3_borrowed', 'ai3', 'Borrowed from AI3', { controlSourceId: 'ai2_mc' }),
      card('ai2_mc', 'ai2', 'Mind Control', 'Enchantment — Aura', { rulesText: MC, attachedTo: 'ai3_borrowed', cmc: 4 })
    ]
  });

  it("ai2 and ai3 at 0 with an LTB observer on ai's field: one sweep, both records sweep 1, the observer fired once, and the two share a place", () => {
    const state = board();
    const s = runStateBasedActions(state);
    expect(s.seats.ai2.eliminated).toEqual({ reason: 'life', turn: turnOrdinal(state), sweep: 1, by: null });
    expect(s.seats.ai3.eliminated).toEqual({ reason: 'life', turn: turnOrdinal(state), sweep: 1, by: null });
    expect(s.eliminationSweeps).toBe(1);
    expect(liveSeats(s)).toEqual(['player', 'ai']);
    // ai's Watcher saw "Taken by AI" leave (+2) — and its nested state-based pass swept nothing more.
    expect(s.aiLife).toBe(42);
    // ai3's own Watcher, a seat that lost in the same sweep, gained it nothing (stamped before anything was announced).
    expect(s.ai3Life).toBe(0);
    ZONES.forEach(z => { expect(s[`ai2${z}`]).toEqual([]); expect(s[`ai3${z}`]).toEqual([]); });
    expect(names(s.aiBattlefield)).toEqual(['Watcher']);
    expect(names(s.aiGraveyard)).toEqual(['Mind Control']);
    expect(log(s)).toContain('=== AI2 leaves the game (life) ===');
    expect(log(s)).toContain('=== AI3 leaves the game (life) ===');
    // The co-loser's permanent ai2 controlled was exiled by the revert, not returned, and left the game with ai3.
    expect(log(s)).toContain('[Control] "Borrowed from AI3" would return to AI3, who has left the game — it is exiled instead.');
    expect(checkGameEnd(s)).toEqual({ over: false });
    const end = checkGameEnd({ ...s, playerLife: 0 });
    expect(end.standings.map(r => [r.seat, r.place, r.sweep])).toEqual([['ai', 1, null], ['player', 2, 2], ['ai2', 3, 1], ['ai3', 3, 1]]);
  });

  it('the sweep alone: every loser is stamped with the shared ordinal before the first departure runs', () => {
    const state = board();
    const swept = sweepEliminatedSeats(state);
    expect(swept.changed).toBe(true);
    expect(swept.departed).toEqual(['ai2', 'ai3']);
    expect(swept.state.seats.ai2.eliminated.sweep).toBe(1);
    expect(swept.state.seats.ai3.eliminated.sweep).toBe(1);
    expect(swept.state.eliminationSweeps).toBe(1);
    // The priority holder (ai3, a co-loser) hands to the next LIVE seat past the other loser.
    expect(swept.state.priorityPlayer).toBe('player');
    expect(swept.state.passedInSuccession).toBe(2);
  });

  // The pin above puts the co-loser's Watcher on ai3 — a seat the bus on
  // this base never scans (its observed walk is the two-seat [player, ai]
  // until 2B's apnapOrder lands), so it held trivially (the verifier's
  // find). This one puts the co-loser's Watcher on `ai`, which every walk
  // scans, over a creature of the HUMAN's — the human departs first in turn
  // order, so on a sweep that announced each departure as it went the
  // Watcher would still be standing when the human's creature left (it was:
  // this pin is red on the announce-as-you-go sweep). The same board with
  // `ai` live proves the Watcher does fire: the silence is the sweep's
  // order — every loser's objects leave before any departure is announced —
  // not the walk's.
  const scanned = (over = {}) => fourSeatState({
    playerLife: 0,
    aiBattlefield: [
      creature('player_taken', 'player', 'Taken by AI', { controlSourceId: 'ai_mc' }),
      card('ai_mc', 'ai', 'Mind Control', 'Enchantment — Aura', { rulesText: MC, attachedTo: 'player_taken', cmc: 4 }),
      card('ai_watch', 'ai', 'Watcher', 'Enchantment', { rulesText: WATCH, cmc: 3 })
    ],
    ...over
  });

  it("a co-loser's observer on a seat the bus scans gains nothing; the same seat live gains 2", () => {
    const state = scanned({ aiLife: 0 });
    const s = runStateBasedActions(state);
    expect(s.seats.player.eliminated).toEqual({ reason: 'life', turn: turnOrdinal(state), sweep: 1, by: null });
    expect(s.seats.ai.eliminated).toEqual({ reason: 'life', turn: turnOrdinal(state), sweep: 1, by: null });
    expect(liveSeats(s)).toEqual(['ai2', 'ai3']);
    // The human departs first; ai's Watcher is gone before "Taken by AI" is announced.
    expect(s.aiLife).toBe(0);
    expect(s.aiBattlefield).toEqual([]);
    expect(s.playerExile).toEqual([]);
    expect(log(s)).toContain("PLAYER's cards leave the game: 1 permanent(s), 0 card(s) in hands, libraries, graveyards and exile, 0 spell(s) on the stack.");
    // The control: only the human loses — ai's Watcher sees the human's creature leave and gains.
    const alone = runStateBasedActions(scanned());
    expect(alone.seats.ai.eliminated).toBeUndefined();
    expect(alone.aiLife).toBe(42);
    expect(names(alone.aiBattlefield)).toEqual(['Watcher']);
    expect(names(alone.aiGraveyard)).toEqual(['Mind Control']);
  });
});

// ---------------------------------------------------------------------------

describe('2D — "you win the game" / "loses the game" at the table (WIN_GAME / LOSE_GAME)', () => {
  const departedAi3 = () => fourSeatState({
    seats: {
      player: { kind: 'human', personaId: null },
      ai: { kind: 'ai', personaId: 'jace' },
      ai2: { kind: 'ai', personaId: 'liliana' },
      ai3: { kind: 'ai', personaId: 'chandra', eliminated: { reason: 'life', turn: 9, sweep: 1, by: null } }
    },
    eliminationSweeps: 1, ai3Life: 0
  });

  it('LOSE_GAME in a pod: the named seat leaves (CR 800.4a) with its cards, and the table plays on', () => {
    const state = fourSeatState({ ai3Battlefield: [creature('ai3_b', 'ai3', 'Bear of AI3')], logHistory: ['prior line'] });
    const s = apply(state, [{ type: 'LOSE_GAME', loser: 'ai3', sourceName: 'Biovisionary' }], 'player');
    expect(s.gameOver).toBeUndefined();
    expect(s.seats.ai3.eliminated).toEqual({ reason: 'effect', turn: turnOrdinal(state), sweep: 1, by: null });
    expect(s.ai3Battlefield).toEqual([]);
    expect(liveSeats(s)).toEqual(['player', 'ai', 'ai2']);
    expect(s.logHistory.slice(0, 3)).toEqual([
      'prior line', '[Game] "Biovisionary": AI3 loses the game.', '=== AI3 leaves the game (effect of "Biovisionary") ==='
    ]);
    expect(checkGameEnd(s)).toEqual({ over: false });
    // The departed seat cannot lose again.
    const again = apply(s, [{ type: 'LOSE_GAME', loser: 'ai3', sourceName: 'Biovisionary' }], 'player');
    expect(again.seats.ai3.eliminated).toEqual(s.seats.ai3.eliminated);
    expect(again.logHistory.at(-1)).toBe('[Game] "Biovisionary": AI3 has already left the game — no effect.');
  });

  it('LOSE_GAME for the last opponent ends the game as at N=2, with standings', () => {
    const state = fourSeatState({
      seats: {
        player: { kind: 'human', personaId: null },
        ai: { kind: 'ai', personaId: 'jace' },
        ai2: { kind: 'ai', personaId: 'liliana', eliminated: { reason: 'life', turn: 9, sweep: 1, by: null } },
        ai3: { kind: 'ai', personaId: 'chandra', eliminated: { reason: 'concede', turn: 9, sweep: 1, by: null } }
      },
      eliminationSweeps: 1
    });
    const s = apply(state, [{ type: 'LOSE_GAME', sourceName: 'Biovisionary' }], 'ai');
    expect(s.gameOver).toMatchObject({ over: true, winner: 'player', reason: 'effect', detail: '"Biovisionary": AI loses the game.' });
    expect(s.gameOver.standings.map(r => [r.seat, r.place, r.reason, r.sweep])).toEqual([
      ['player', 1, null, null], ['ai', 2, 'effect', 2], ['ai2', 3, 'life', 1], ['ai3', 3, 'concede', 1]
    ]);
    expect(s.seats.ai.eliminated).toBeUndefined();
    expect(s.logHistory).toEqual(['[Game] "Biovisionary": AI loses the game.', '=== GAME OVER: PLAYER wins (effect) ===']);
  });

  it('WIN_GAME in a pod ends the game for everyone (CR 104.1): the other live seats share second place, nobody departs', () => {
    const s = apply(departedAi3(), [{ type: 'WIN_GAME', winner: 'ai2', sourceName: 'Mechanized Production' }], 'ai2');
    expect(s.gameOver).toMatchObject({ over: true, winner: 'ai2', reason: 'effect', detail: '"Mechanized Production": AI2 wins the game.' });
    expect(s.gameOver.standings.map(r => [r.seat, r.place, r.reason])).toEqual([
      ['ai2', 1, null], ['player', 2, 'effect'], ['ai', 2, 'effect'], ['ai3', 4, 'life']
    ]);
    expect(s.gameOver.standings[0]).toMatchObject({ personaId: 'liliana', life: 40 });
    expect(s.seats.player.eliminated).toBeUndefined();
    expect(s.seats.ai.eliminated).toBeUndefined();
    expect(s.logHistory).toEqual(['[Game] "Mechanized Production": AI2 wins the game.', '=== GAME OVER: AI2 wins (effect) ===']);
    // A game already over stays as it ended.
    expect(apply(s, [{ type: 'LOSE_GAME', loser: 'player', sourceName: 'Test' }], 'player').gameOver).toEqual(s.gameOver);
  });

  it("at N=2 both write today's gameOver plus standings and today's two lines, byte for byte", () => {
    const state = twoSeatState({ logHistory: ['prior line'], opponentId: 'jace' });
    const won = apply(state, [{ type: 'WIN_GAME', sourceName: 'Mechanized Production' }], 'ai');
    expect(won).toEqual({
      ...state,
      logHistory: ['prior line', '[Game] "Mechanized Production": AI wins the game.', '=== GAME OVER: AI wins (effect) ==='],
      gameOver: {
        over: true, winner: 'ai', reason: 'effect', detail: '"Mechanized Production": AI wins the game.',
        standings: [
          { seat: 'ai', personaId: 'jace', place: 1, life: 40, reason: null, turn: turnOrdinal(state), sweep: null, detail: null },
          { seat: 'player', personaId: null, place: 2, life: 40, reason: 'effect', turn: turnOrdinal(state), sweep: 1, detail: null }
        ]
      }
    });
    const lost = apply(state, [{ type: 'LOSE_GAME', loser: 'player', sourceName: 'Biovisionary' }], 'player');
    expect(lost.gameOver).toEqual({
      over: true, winner: 'ai', reason: 'effect', detail: '"Biovisionary": PLAYER loses the game.',
      standings: [
        { seat: 'ai', personaId: 'jace', place: 1, life: 40, reason: null, turn: turnOrdinal(state), sweep: null, detail: null },
        { seat: 'player', personaId: null, place: 2, life: 40, reason: 'effect', turn: turnOrdinal(state), sweep: 1, detail: null }
      ]
    });
    expect(lost.logHistory).toEqual(['prior line', '[Game] "Biovisionary": PLAYER loses the game.', '=== GAME OVER: AI wins (effect) ===']);
    expect(lost.seats).toBeUndefined();
    expect(gameOverLine(lost.gameOver)).toBe('=== GAME OVER: AI wins (effect) ===');
  });

  // The verifier's find: a spell whose OWN effect makes a seat leave is no
  // longer on the stack when the departure runs — the applier holds it as
  // `ctx.resolvingCard` and disposes of it AFTER the batch — so the
  // departure's zone sweep cannot reach it and the disposal must read the
  // record instead (a Glorious End of the loser's landed back in its
  // graveyard; a Demonic Pact entered under it). Today's corpus emits
  // LOSE_GAME from triggers only (Biovisionary, Demonic Pact's upkeep,
  // Glorious End's delayed trigger), whose disposal is a log line; the pins
  // hand the applier the mutation with the SPELL as the resolving card — the
  // shape a "you lose the game" spell would take — because the hole is in
  // the applier, not in the corpus.
  const GLORIOUS_END = "Take an extra turn after this one. At the beginning of that turn's end step, you lose the game.";
  const DEMONIC_PACT = "At the beginning of your upkeep, choose one that hasn't been chosen —\n• Demonic Pact deals 4 damage to any target and you gain 4 life.\n• Target player discards two cards.\n• Draw two cards.\n• You lose the game.";
  const resolving = (resolvingCard) => ({ resolvingCard });

  it("LOSE_GAME with the loser's own resolving sorcery: the card is put nowhere — every zone of the departed seat is empty within the one applier call", () => {
    const spell = card('ai2_end', 'ai2', 'Glorious End', 'Sorcery', { rulesText: GLORIOUS_END, cmc: 3, manaCost: '{2}{R}' });
    const s = applyMutations(fourSeatState(), [{ type: 'LOSE_GAME', loser: 'ai2', sourceName: 'Glorious End' }], 'ai2', resolving(spell));
    expect(s.seats.ai2.eliminated).toMatchObject({ reason: 'effect', sweep: 1 });
    ZONES.forEach(z => expect(s[`ai2${z}`]).toEqual([]));
    SEATS.forEach(seat => expect(s[`${seat}Graveyard`]).toEqual([]));
    expect(log(s)).toContain('"Glorious End" leaves the game with AI2 — it is put nowhere.');
    expect(log(s)).not.toContain('resolves and moves to Graveyard');
  });

  it("…with the loser's resolving permanent spell: nothing enters the battlefield under a departed seat", () => {
    const pact = card('ai2_pact', 'ai2', 'Demonic Pact', 'Enchantment', { rulesText: DEMONIC_PACT, cmc: 4, manaCost: '{2}{B}{B}' });
    const s = applyMutations(fourSeatState(), [{ type: 'LOSE_GAME', loser: 'ai2', sourceName: 'Demonic Pact' }], 'ai2', resolving(pact));
    SEATS.forEach(seat => expect(s[`${seat}Battlefield`]).toEqual([]));
    ZONES.forEach(z => expect(s[`ai2${z}`]).toEqual([]));
    expect(log(s)).toContain('"Demonic Pact" leaves the game with AI2 — it is put nowhere.');
    expect(log(s)).not.toContain('enters the Battlefield');
  });

  it("…with a live seat's card the loser cast off Gonti: exiled to its owner without the cast permission (clause 4)", () => {
    const stolen = card('ai_end', 'ai', 'Glorious End', 'Sorcery', { rulesText: GLORIOUS_END, cmc: 3, manaCost: '{2}{R}', castPermission: { by: 'ai2', free: true } });
    const s = applyMutations(fourSeatState(), [{ type: 'LOSE_GAME', loser: 'ai2', sourceName: 'Glorious End' }], 'ai2', resolving(stolen));
    expect(s.aiExile.map(c => [c.name, c.castPermission ?? null])).toEqual([['Glorious End', null]]);
    expect(s.aiGraveyard).toEqual([]);
    ZONES.forEach(z => expect(s[`ai2${z}`]).toEqual([]));
    expect(log(s)).toContain('"Glorious End" is exiled to AI\'s exile — AI2 controlled it and has left the game.');
  });

  it("…a live seat resolving a card OWNED by the seat that leaves: put nowhere, never into the caster's graveyard", () => {
    // No printed spell makes ANOTHER player lose as it resolves (Door to
    // Nothingness is an activated ability), so the shape is the human
    // resolving ai2's card off Gonti while ai2 leaves — the disposal rule
    // itself is what is pinned.
    const borrowed = card('ai2_end', 'ai2', 'Glorious End', 'Sorcery', { rulesText: GLORIOUS_END, cmc: 3, manaCost: '{2}{R}', castPermission: { by: 'player', free: true } });
    const s = applyMutations(fourSeatState(), [{ type: 'LOSE_GAME', loser: 'ai2', sourceName: 'Glorious End' }], 'player', resolving(borrowed));
    expect(s.playerGraveyard).toEqual([]);
    expect(s.playerExile).toEqual([]);
    ZONES.forEach(z => expect(s[`ai2${z}`]).toEqual([]));
    expect(s.seats.player.eliminated).toBeUndefined();
    expect(log(s)).toContain('"Glorious End" leaves the game with AI2 — it is put nowhere.');
  });

  it('…a COPY of a permanent spell the loser controlled ceases to exist instead of becoming its token', () => {
    const copy = card('ai2_copy', 'ai2', 'Demonic Pact', 'Enchantment', { rulesText: DEMONIC_PACT, cmc: 4, manaCost: '{2}{B}{B}', isCopy: true });
    const s = applyMutations(fourSeatState(), [{ type: 'LOSE_GAME', loser: 'ai2', sourceName: 'Demonic Pact' }], 'ai2', resolving(copy));
    SEATS.forEach(seat => expect(s[`${seat}Battlefield`]).toEqual([]));
    expect(log(s)).toContain('The copy of "Demonic Pact" resolves and ceases to exist.');
    expect(log(s)).not.toContain('becomes a token');
  });

  it("at N=2 the disposal is unchanged: the loser's sorcery still goes to its graveyard as the game ends, a trigger is still a log line", () => {
    const state = twoSeatState({ logHistory: ['prior line'] });
    const spell = card('player_end', 'player', 'Glorious End', 'Sorcery', { rulesText: GLORIOUS_END, cmc: 3, manaCost: '{2}{R}' });
    const lost = applyMutations(state, [{ type: 'LOSE_GAME', loser: 'player', sourceName: 'Glorious End' }], 'player', resolving(spell));
    expect(lost.gameOver).toMatchObject({ over: true, winner: 'ai', reason: 'effect' });
    expect(lost.playerGraveyard).toEqual([spell]);
    expect(lost.logHistory).toEqual([
      'prior line', '[Game] "Glorious End": PLAYER loses the game.', '=== GAME OVER: AI wins (effect) ===',
      '"Glorious End" resolves and moves to Graveyard.'
    ]);
    const trigger = {
      instanceId: 'trig_1', name: 'Biovisionary', isTrigger: true, typeLine: 'Triggered Ability',
      rulesText: 'At the beginning of the end step, if you control four or more creatures named Biovisionary, you win the game.'
    };
    const won = applyMutations(state, [{ type: 'WIN_GAME', winner: 'player', sourceName: 'Biovisionary' }], 'player', resolving(trigger));
    expect(won.gameOver).toMatchObject({ over: true, winner: 'player', reason: 'effect' });
    expect(won.logHistory.at(-1)).toBe('[Ability/Trigger] "Biovisionary" resolves and is removed from the Stack.');
  });
});

// ---------------------------------------------------------------------------

describe('2D — a single departure outside the loop settles its state-based consequences', () => {
  // The verifier's find: the scoop used to hand Tabletop a state in which the
  // Auras and Equipment other seats had on the conceding seat's permanents
  // were still attached to nothing until the NEXT state-based check.
  const PACIFISM = "Enchant creature\nEnchanted creature can't attack or block.";
  const BONESPLITTER = 'Equipped creature gets +2/+0.\nEquip {1}';
  const attached = (over = {}) => fourSeatState({
    priorityPlayer: 'player', activePlayer: 'player',
    playerBattlefield: [creature('player_b', 'player', 'Bear of PLAYER')],
    aiBattlefield: [
      card('ai_pac', 'ai', 'Pacifism', 'Enchantment — Aura', { rulesText: PACIFISM, attachedTo: 'player_b', attachedToName: 'Bear of PLAYER', cmc: 2 }),
      card('ai_axe', 'ai', 'Bonesplitter', 'Artifact — Equipment', { rulesText: BONESPLITTER, attachedTo: 'player_b', attachedToName: 'Bear of PLAYER', cmc: 1 })
    ],
    ...over
  });

  it("concedeSeat in a pod bins the Aura and detaches the Equipment a live seat had on the scooper's creature", () => {
    const s = concedeSeat(attached(), 'player');
    expect(s.gameOver).toBeUndefined();
    expect(s.playerBattlefield).toEqual([]);
    expect(names(s.aiBattlefield)).toEqual(['Bonesplitter']);
    expect(s.aiBattlefield[0].attachedTo).toBeUndefined();
    expect(names(s.aiGraveyard)).toEqual(['Pacifism']);
    expect(log(s)).toContain('[Aura] "Pacifism" is put into the graveyard — the permanent it enchanted left the battlefield.');
    expect(log(s)).toContain('[Equipment] "Bonesplitter" detaches — the creature it equipped left the battlefield.');
    expect(s.priorityPlayer).toBe('ai');
  });

  it('eliminateSeat itself settles them, and a seat left losing at that moment is swept in a sweep of its own', () => {
    const s = eliminateSeat(attached({ ai3Life: 0, priorityPlayer: 'ai3' }), 'player', 'concede');
    expect(names(s.aiGraveyard)).toEqual(['Pacifism']);
    expect(s.seats.player.eliminated).toMatchObject({ reason: 'concede', sweep: 1 });
    // ai3 did not lose WITH the concession: it was found losing by the check that followed.
    expect(s.seats.ai3.eliminated).toMatchObject({ reason: 'life', sweep: 2 });
    expect(s.eliminationSweeps).toBe(2);
    expect(liveSeats(s)).toEqual(['ai', 'ai2']);
    expect(s.priorityPlayer).toBe('ai');
    expect(checkGameEnd(s)).toEqual({ over: false });
  });

  it('at N=2 the scoop still touches nothing but gameOver and the log (nothing departs, nothing is settled)', () => {
    const state = twoSeatState({
      playerBattlefield: [creature('player_b', 'player', 'Bear of PLAYER')],
      aiBattlefield: [card('ai_pac', 'ai', 'Pacifism', 'Enchantment — Aura', { rulesText: PACIFISM, attachedTo: 'player_b', attachedToName: 'Bear of PLAYER', cmc: 2 })]
    });
    const s = concedeSeat(state, 'player');
    expect(s.playerBattlefield).toBe(state.playerBattlefield);
    expect(s.aiBattlefield).toBe(state.aiBattlefield);
    expect(s.gameOver).toMatchObject({ over: true, winner: 'ai', reason: 'concede', detail: null });
  });
});

// ---------------------------------------------------------------------------

describe('2D — commander damage is per commander object', () => {
  it('21 from one commander eliminates; 15 + 15 from two does not (CR 903.10a)', () => {
    const one = fourSeatState({ commanderDamage: { player: {}, ai: {}, ai2: { player_cmd_1: 21 }, ai3: {} } });
    const two = fourSeatState({ commanderDamage: { player: {}, ai: {}, ai2: { player_cmd_1: 15, ai_cmd_1: 15 }, ai3: {} } });
    expect(seatLoses(one, 'ai2')).toBe(true);
    expect(seatLoses(two, 'ai2')).toBe(false);
    expect(losersOf(one)).toEqual(['ai2']);
    expect(losersOf(two)).toEqual([]);
    expect(runStateBasedActions(two).seats.ai2.eliminated).toBeUndefined();
  });

  it('the departure names the commander, and the record carries its id', () => {
    const state = fourSeatState({
      playerBattlefield: [creature('player_cmd_1', 'player', 'Kefka, Court Mage', { isCommander: true, typeLine: 'Legendary Creature — Human Wizard' })],
      commanderDamage: { player: {}, ai: {}, ai2: { player_cmd_1: 21 }, ai3: {} }
    });
    const s = runStateBasedActions(state);
    expect(s.seats.ai2.eliminated).toEqual({ reason: 'commander', turn: turnOrdinal(state), sweep: 1, by: 'player_cmd_1' });
    expect(log(s)).toContain('=== AI2 leaves the game (commander damage from "Kefka, Court Mage") ===');
    expect(lossReasonOf(state, 'ai2').detail).toEqual({ commanderId: 'player_cmd_1', name: 'Kefka, Court Mage', owner: 'player' });
  });

  it('the _cmd_ id survives MOVE_CARD to the command zone and back and GAIN_CONTROL, and the row keeps accumulating', () => {
    const cmd = creature('ai_cmd_1', 'ai', 'Kefka, Court Mage', { isCommander: true, typeLine: 'Legendary Creature — Human Wizard', cmc: 4 });
    const state = twoSeatState({
      aiBattlefield: [cmd],
      aiCommandZone: { commander: { ...cmd }, taxCount: 0, inZone: false },
      commanderDamage: { player: { ai_cmd_1: 11 }, ai: {} }
    });
    // To the command zone (CR 903.9b) …
    const s1 = apply(state, [{ type: 'MOVE_CARD', cardId: 'ai_cmd_1', to: 'commandZone' }], 'ai');
    expect(s1.aiBattlefield).toEqual([]);
    expect(s1.aiCommandZone).toMatchObject({ inZone: true, commander: { instanceId: 'ai_cmd_1' } });
    // … cast again from it (the stack item carries the zone's instance, as the table's cast does) …
    const recast = { ...s1, stack: [{ instanceId: 'stack_c', controller: 'ai', card: s1.aiCommandZone.commander, targetCardId: null, countered: false }] };
    const s2 = apply(recast, [{ type: 'MOVE_CARD', cardId: 'ai_cmd_1', to: 'battlefield' }], 'ai');
    expect(s2.aiBattlefield.map(c => c.instanceId)).toEqual(['ai_cmd_1']);
    // … then stolen.
    const s3 = apply(s2, [{ type: 'GAIN_CONTROL', cardId: 'ai_cmd_1', controller: 'player' }], 'player');
    const stolen = s3.playerBattlefield.find(c => c.isCommander);
    expect(stolen.instanceId).toBe('ai_cmd_1');
    // The row is the object's: ten more from the same commander, whoever swings it, is lethal.
    const hit = { ...s3, commanderDamage: { ...s3.commanderDamage, player: { ...s3.commanderDamage.player, [stolen.instanceId]: s3.commanderDamage.player[stolen.instanceId] + 10 } } };
    expect(hit.commanderDamage.player).toEqual({ ai_cmd_1: 21 });
    expect(lossReasonOf(hit, 'player')).toMatchObject({ reason: 'commander', by: 'ai_cmd_1' });
    expect(checkGameEnd(hit)).toMatchObject({ over: true, winner: 'ai', reason: 'commander' });
  });
});

// ---------------------------------------------------------------------------

describe('2D — simultaneous losers, the last seat standing, the draw', () => {
  it('two of four losing to one Earthquake leave in one sweep, share a place, and the game continues', () => {
    const state = fourSeatState({ ai2Life: 3, ai3Life: 2 });
    const s = apply(state, [
      { type: 'CHANGE_LIFE', target: 'player', amount: -3 }, { type: 'CHANGE_LIFE', target: 'ai', amount: -3 },
      { type: 'CHANGE_LIFE', target: 'ai2', amount: -3 }, { type: 'CHANGE_LIFE', target: 'ai3', amount: -3 }
    ], 'player');
    expect(s.seats.ai2.eliminated).toMatchObject({ reason: 'life', sweep: 1 });
    expect(s.seats.ai3.eliminated).toMatchObject({ reason: 'life', sweep: 1 });
    expect(s.eliminationSweeps).toBe(1);
    expect(liveSeats(s)).toEqual(['player', 'ai']);
    expect(checkGameEnd(s)).toEqual({ over: false });
    expect(log(s)).toContain('=== AI2 leaves the game (life) ===');
    expect(log(s)).toContain('=== AI3 leaves the game (life) ===');
    // When the game later ends, the two share third place.
    const end = checkGameEnd({ ...s, playerLife: 0 });
    expect(end).toMatchObject({ over: true, winner: 'ai', reason: 'life', detail: null });
    expect(end.standings.map(r => [r.seat, r.place, r.sweep])).toEqual([['ai', 1, null], ['player', 2, 2], ['ai2', 3, 1], ['ai3', 3, 1]]);
  });

  it('all three opponents losing at once: nothing is swept, the human wins (CR 104.2a)', () => {
    const state = fourSeatState({ aiLife: 0, ai2Life: 0, ai3Life: 0 });
    const s = runStateBasedActions(state);
    expect(s.seats.ai.eliminated).toBeUndefined();
    expect(s.eliminationSweeps).toBeUndefined();
    const end = checkGameEnd(s);
    expect(end).toMatchObject({ over: true, winner: 'player', reason: 'life', detail: null });
    expect(end.standings.map(r => [r.seat, r.place, r.reason, r.sweep])).toEqual([
      ['player', 1, null, null], ['ai', 2, 'life', 1], ['ai2', 2, 'life', 1], ['ai3', 2, 'life', 1]
    ]);
    expect(end.standings[0]).toMatchObject({ personaId: null, life: 40, turn: turnOrdinal(s) });
    expect(end.standings[1]).toMatchObject({ personaId: 'jace', life: 0 });
  });

  it("all four losing at once is a draw (CR 104.4a); two of four dying together never is", () => {
    const four = checkGameEnd(fourSeatState({ playerLife: 0, aiLife: 0, ai2Life: 0, ai3Life: 0 }));
    expect(four).toMatchObject({ over: true, winner: 'draw', reason: 'life', detail: 'All remaining players lost simultaneously.' });
    expect(four.standings.map(r => [r.seat, r.place])).toEqual([['player', 1], ['ai', 1], ['ai2', 1], ['ai3', 1]]);
    expect(checkGameEnd(fourSeatState({ ai2Life: 0, ai3Life: 0 }))).toEqual({ over: false });
  });

  it('the last seat standing ends the game with the standings in finishing order and the commander in the detail', () => {
    const state = fourSeatState({
      seats: {
        player: { kind: 'human', personaId: null },
        ai: { kind: 'ai', personaId: 'jace' },
        ai2: { kind: 'ai', personaId: 'liliana', eliminated: { reason: 'life', turn: 9, sweep: 1, by: null } },
        ai3: { kind: 'ai', personaId: 'chandra', eliminated: { reason: 'decking', turn: 11, sweep: 2, by: null } }
      },
      eliminationSweeps: 2, ai2Life: 0, ai3Life: 4, ai3DeckedOut: true,
      playerBattlefield: [creature('player_cmd_1', 'player', 'Kefka, Court Mage', { isCommander: true, typeLine: 'Legendary Creature — Human Wizard' })],
      commanderDamage: { player: {}, ai: { player_cmd_1: 21 }, ai2: {}, ai3: {} }
    });
    // The sweep has nothing to do: ai losing leaves one seat.
    expect(runStateBasedActions(state).seats.ai.eliminated).toBeUndefined();
    const end = checkGameEnd(state);
    expect(end).toMatchObject({ over: true, winner: 'player', reason: 'commander', detail: null });
    expect(end.standings.map(r => [r.seat, r.place, r.reason, r.turn, r.sweep])).toEqual([
      ['player', 1, null, turnOrdinal(state), null],
      ['ai', 2, 'commander', turnOrdinal(state), 3],
      ['ai3', 3, 'decking', 11, 2],
      ['ai2', 4, 'life', 9, 1]
    ]);
    expect(end.standings[1].detail).toEqual({ commanderId: 'player_cmd_1', name: 'Kefka, Court Mage', owner: 'player' });
    expect(end.standings[2].detail).toBeNull();
    expect(gameOverLine(end)).toBe('=== GAME OVER: PLAYER wins (commander) ===');
  });

  it('a game already down to one seat is over for that seat, with the last sweep\'s reason', () => {
    const state = fourSeatState({
      seats: {
        player: { kind: 'human', personaId: null, eliminated: { reason: 'life', turn: 8, sweep: 1, by: null } },
        ai: { kind: 'ai', personaId: 'jace', eliminated: { reason: 'concede', turn: 12, sweep: 2, by: null } },
        ai2: { kind: 'ai', personaId: 'liliana' },
        ai3: { kind: 'ai', personaId: 'chandra', eliminated: { reason: 'life', turn: 12, sweep: 2, by: null } }
      },
      eliminationSweeps: 2
    });
    const end = checkGameEnd(state);
    expect(end).toMatchObject({ over: true, winner: 'ai2', reason: 'concede', detail: null });
    expect(end.standings.map(r => [r.seat, r.place])).toEqual([['ai2', 1], ['ai', 2], ['ai3', 2], ['player', 4]]);
    expect(gameOverLine(end)).toBe('=== GAME OVER: AI2 wins (concede) ===');
  });
});

// ---------------------------------------------------------------------------

describe('2D — the two-player game is the special case: nothing is ever swept', () => {
  it('a two-seat lethal state after runStateBasedActions deep-equals the pre-step state', () => {
    const state = twoSeatState({ aiLife: 0, aiBattlefield: [creature('ai_b', 'ai', 'Bear')], logHistory: ['prior line'] });
    const s = runStateBasedActions(state);
    expect(s).toEqual(state);
    expect(s.seats).toBeUndefined();
    expect(s.eliminationSweeps).toBeUndefined();
    // …and the game then ends through the watcher's check, as it always has.
    expect(checkGameEnd(s)).toMatchObject({ over: true, winner: 'player', reason: 'life', detail: null });
    expect(gameOverLine(checkGameEnd(s))).toBe('=== GAME OVER: PLAYER wins (life) ===');
  });

  it('a lethal CHANGE_LIFE through the applier leaves the two-seat state exactly as the old applier did', () => {
    const state = twoSeatState({ playerLife: 3, logHistory: ['prior line'] });
    const s = apply(state, [{ type: 'CHANGE_LIFE', target: 'player', amount: -5 }], 'ai');
    expect(s).toEqual({
      ...state,
      playerLife: -2,
      lifeLostThisTurn: { player: 5, ai: 0 },
      logHistory: ['prior line', 'PLAYER life total changes by -5 (New: -2 HP).']
    });
  });

  it('checkGameEnd at N=2 is the old answer plus standings; rules.js and elimination.js are one function', () => {
    expect(checkGameEnd).toBe(checkGameEndOfTable);
    const state = twoSeatState({ playerLife: 0, aiLife: 0 });
    expect(checkGameEnd(state)).toEqual({
      over: true, winner: 'draw', reason: 'life', detail: 'Both players lost simultaneously.',
      standings: [
        { seat: 'player', personaId: null, place: 1, life: 0, reason: 'life', turn: turnOrdinal(state), sweep: 1, detail: null },
        { seat: 'ai', personaId: null, place: 1, life: 0, reason: 'life', turn: turnOrdinal(state), sweep: 1, detail: null }
      ]
    });
    expect(gameOverLine(checkGameEnd(state))).toBe('=== GAME OVER: Draw (life) ===');
    expect(gameOverLine(checkGameEnd(twoSeatState({ playerLife: 0 })))).toBe('=== GAME OVER: AI wins (life) ===');
  });

  it('concedeSeat at N=2 deep-equals today\'s gameOver plus standings, with today\'s log line', () => {
    const state = twoSeatState({ logHistory: ['prior line'], opponentId: 'jace' });
    const s = concedeSeat(state, 'player');
    expect(s.gameOver).toEqual({
      over: true, winner: 'ai', reason: 'concede', detail: null,
      standings: [
        { seat: 'ai', personaId: 'jace', place: 1, life: 40, reason: null, turn: turnOrdinal(state), sweep: null, detail: null },
        { seat: 'player', personaId: null, place: 2, life: 40, reason: 'concede', turn: turnOrdinal(state), sweep: 1, detail: null }
      ]
    });
    expect(s.logHistory).toEqual(['prior line', '=== GAME OVER: PLAYER scoops ===']);
    expect(s.seats).toBeUndefined();
    // Every other key is untouched.
    expect(Object.keys(s).sort()).toEqual([...Object.keys(state), 'gameOver'].sort());
    Object.keys(state).filter(k => k !== 'logHistory').forEach(k => expect(s[k]).toBe(state[k]));
    // Scooping twice does nothing.
    expect(concedeSeat(s, 'player')).toBe(s);
  });

  it('concedeSeat in a pod: the seat leaves and the table plays on', () => {
    const s = concedeSeat(fourSeatState({ priorityPlayer: 'player', activePlayer: 'player' }), 'player');
    expect(s.gameOver).toBeUndefined();
    expect(s.seats.player.eliminated).toMatchObject({ reason: 'concede', sweep: 1, by: null });
    expect(liveSeats(s)).toEqual(['ai', 'ai2', 'ai3']);
    expect(s.priorityPlayer).toBe('ai');
    expect(s.logHistory.slice(0, 2)).toEqual(['=== PLAYER scoops ===', '=== PLAYER leaves the game (concede) ===']);
    expect(checkGameEnd(s)).toEqual({ over: false });
    // The last opponent scooping to the human ends it as at N=2.
    const t = concedeSeat(fourSeatState({
      seats: {
        player: { kind: 'human', personaId: null },
        ai: { kind: 'ai', personaId: 'jace' },
        ai2: { kind: 'ai', personaId: 'liliana', eliminated: { reason: 'life', turn: 9, sweep: 1, by: null } },
        ai3: { kind: 'ai', personaId: 'chandra', eliminated: { reason: 'life', turn: 9, sweep: 1, by: null } }
      },
      eliminationSweeps: 1
    }), 'ai');
    expect(t.gameOver).toMatchObject({ over: true, winner: 'player', reason: 'concede', detail: null });
    expect(t.gameOver.standings.map(r => [r.seat, r.place, r.sweep])).toEqual([['player', 1, null], ['ai', 2, 2], ['ai2', 3, 1], ['ai3', 3, 1]]);
    expect(t.logHistory).toEqual(['=== GAME OVER: AI scoops ===']);
  });

  it('gameOverLine returns the three N=2 strings and the seat label in a pod', () => {
    expect(gameOverLine({ winner: 'player', reason: 'life' })).toBe('=== GAME OVER: PLAYER wins (life) ===');
    expect(gameOverLine({ winner: 'ai', reason: 'decking' })).toBe('=== GAME OVER: AI wins (decking) ===');
    expect(gameOverLine({ winner: 'draw', reason: 'commander' })).toBe('=== GAME OVER: Draw (commander) ===');
    expect(gameOverLine({ winner: 'ai2', reason: 'life' })).toBe('=== GAME OVER: AI2 wins (life) ===');
  });
});

// ---------------------------------------------------------------------------

describe('2D — control that would return to a departed seat', () => {
  it('revertControlWhere exiles an object whose control would return to a seat that has left', () => {
    const state = fourSeatState({
      seats: {
        player: { kind: 'human', personaId: null },
        ai: { kind: 'ai', personaId: 'jace' },
        ai2: { kind: 'ai', personaId: 'liliana' },
        ai3: { kind: 'ai', personaId: 'chandra', eliminated: { reason: 'life', turn: 9, sweep: 1, by: null } }
      },
      aiBattlefield: [
        creature('ai3_stray', 'ai3', 'Stray', { controlSourceId: 'gone', tapped: true, counters: { '+1/+1': 1 } }),
        creature('ai2_loan', 'ai2', 'Loan', { controlSourceId: 'gone' })
      ]
    });
    const out = revertControlWhere(state, (c) => !!c.controlSourceId);
    expect(out.changed).toBe(true);
    // The live owner's permanent goes home; the departed owner's is exiled.
    expect(out.reverted.map(r => r.card.name)).toEqual(['Loan']);
    expect(out.exiled.map(r => r.card.name)).toEqual(['Stray']);
    expect(out.state.aiBattlefield).toEqual([]);
    expect(names(out.state.ai2Battlefield)).toEqual(['Loan']);
    expect(out.state.ai3Battlefield).toEqual([]);
    // Exiled with its battlefield-only stamps gone: no marker, no tap, no counters.
    expect(out.state.ai3Exile).toEqual([{
      instanceId: 'ai3_stray', owner: 'ai3', name: 'Stray', typeLine: 'Creature — Bear',
      power: '2', toughness: '2', rulesText: '', cmc: 2, manaCost: '{1}{G}'
    }]);
    expect(out.state.logHistory).toEqual(['[Control] "Stray" would return to AI3, who has left the game — it is exiled instead.']);
    // Nothing to exile: the old three-key result shape.
    const plain = revertControlWhere(fourSeatState({ aiBattlefield: [creature('ai2_loan', 'ai2', 'Loan', { controlSourceId: 'gone' })] }), (c) => !!c.controlSourceId);
    expect(Object.keys(plain)).toEqual(['state', 'changed', 'reverted']);
  });
});
