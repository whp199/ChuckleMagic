// Four-seat series, step 3B — the executor and the validator on a VIEW.
//
// Neither module takes a seat parameter. Tabletop hands them
// `viewFor(state, seat)` — the transposition in which the acting seat IS `ai`
// and every other seat keeps its id — and un-swaps the result with
// `fromView`. So what these tests build is the real four-seat state, take
// ai2's view of it, drive the validator and the executor on THAT, and read
// the answer back through `fromView` onto the real `ai2*` keys (plan §8.1).
//
// What is pinned here, on APPLIED state:
//   - DECLARE_ATTACK's `target` resolves to `{ defender, walkerId }` among the
//     LIVE opponents: a seat id, a walker on any opponent's board, the legacy
//     'Player' (→ 'player' while the human is live, else the policy), a bad
//     id (→ the policy, with a note), an explicit seat that is not a live
//     opponent (→ refused); the attack tax is solved for THAT defender;
//   - CHANGE_LIFE emits lowercase seat ids and refuses a seat not at the table;
//   - the enactor whitelists accept every seat at this table and 'all'
//     ('both' kept as the two-seat alias), validate `zone` against the seats
//     that exist, and lowercase the legacy tokens on every seat-bearing verb —
//     NO CAPITALISED TOKEN LEAVES THE VALIDATOR (§0.4 M6, graft 3: the mirror
//     un-swaps a capitalised token only under the (player, ai) pair);
//   - the executor casts from any live opponent's exile, stamps a Curse's
//     player at cast time (§0.4 M16, R17 — self only when no opponent is live),
//     hands the mana solver every opponent's board, and an action list run in
//     the view lands on the real ai2 zones through `fromView`;
//   - and the two-seat game is byte-identical for the same code paths.
//
// Oracle text is real (Maddening Hex, Priest of Titania, Propaganda, Grizzly
// Bears); the one synthetic line is the "Enchant opponent" Aura, because no
// black-border printing in the cache reads so — the engine's `enchantScope`
// grammar accepts the word, and that branch is what the test pins.

import { describe, it, expect } from 'vitest';
import { validateAiAction, validateEnactorMutations } from '../aiValidation';
import { applyAiAction } from '../../engine/aiExecutor';
import { viewFor, fromView, swapLogLine } from '../../engine/mirror';
import { opponentsOf, liveSeats, seatsOf } from '../../engine/seats';
import { chooseOpponent } from '../../engine/threat';
import { createEmptyManaPool } from '../gameEngine';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const MADDENING_HEX = 'Enchant player\nWhenever enchanted player casts a noncreature spell, roll a d6. This Aura deals damage to that player equal to the result. Then attach this Aura to another one of your opponents chosen at random.';
const PROPAGANDA = "Creatures can't attack you unless their controller pays {2} for each creature they control that's attacking you.";

const bear = (id, owner, over = {}) => ({
  instanceId: id, owner, name: 'Grizzly Bears', typeLine: 'Creature — Bear',
  power: 2, toughness: 2, manaCost: '{1}{G}', cmc: 2, rulesText: '',
  tapped: false, summoningSickness: false, counters: {}, ...over
});
const elf = (id, owner) => ({
  instanceId: id, owner, name: 'Llanowar Elves', typeLine: 'Creature — Elf Druid',
  power: 1, toughness: 1, manaCost: '{G}', cmc: 1, rulesText: '{T}: Add {G}.',
  tapped: false, summoningSickness: false, counters: {}
});
const forest = (id, owner) => ({
  instanceId: id, owner, name: 'Forest', typeLine: 'Basic Land — Forest',
  rulesText: '{T}: Add {G}.', tapped: false, counters: {}
});
const priest = (id, owner) => ({
  instanceId: id, owner, name: 'Priest of Titania', typeLine: 'Creature — Elf Druid',
  rulesText: '{T}: Add {G} for each Elf on the battlefield.', power: 1, toughness: 1,
  tapped: false, summoningSickness: false, counters: {}
});
const walker = (id, owner) => ({
  instanceId: id, owner, name: 'Teferi, Hero of Dominaria',
  typeLine: 'Legendary Planeswalker — Teferi', counters: { loyalty: 4 }
});
const hex = (id, owner, rulesText = MADDENING_HEX) => ({
  instanceId: id, owner, name: 'Maddening Hex', typeLine: 'Enchantment — Aura Curse',
  manaCost: '{1}{R}{R}', cmc: 3, rulesText
});
const propaganda = (id, owner) => ({
  instanceId: id, owner, name: 'Propaganda', typeLine: 'Enchantment',
  manaCost: '{2}{U}', cmc: 3, rulesText: PROPAGANDA, counters: {}
});

const SEATS = ['player', 'ai', 'ai2', 'ai3'];
const zones = (seat) => ({
  [`${seat}Battlefield`]: [], [`${seat}Hand`]: [], [`${seat}Graveyard`]: [], [`${seat}Exile`]: [],
  [`${seat}Library`]: [], [`${seat}Life`]: 40, [`${seat}ManaPool`]: createEmptyManaPool(),
  [`${seat}CommandZone`]: { commander: null, taxCount: 0, inZone: true },
  [`${seat}DeckedOut`]: false, [`${seat}MulliganCount`]: 0, [`${seat}MulliganState`]: 'kept'
});
const perSeat = (value) => Object.fromEntries(SEATS.map(s => [s, typeof value === 'function' ? value() : value]));

/**
 * The real four-seat table. ai2 is the active seat (main1, empty stack); every
 * seat is live. Lives: player 40, ai 30, ai2 25, ai3 12. ai3 controls a
 * planeswalker and holds, in its exile, a card ai2 may cast for free.
 */
const fourSeatState = (over = {}) => ({
  ...zones('player'), ...zones('ai'), ...zones('ai2'), ...zones('ai3'),
  turnOrder: ['player', 'ai', 'ai2', 'ai3'],
  seats: {
    player: { kind: 'human', personaId: null },
    ai: { kind: 'ai', personaId: 'jace' },
    ai2: { kind: 'ai', personaId: 'liliana' },
    ai3: { kind: 'ai', personaId: 'chandra' }
  },
  activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1', turnNumber: 3,
  passedInSuccession: 0, landsPlayedThisTurn: 0,
  playerLife: 40, aiLife: 30, ai2Life: 25, ai3Life: 12,
  playerBattlefield: [bear('player_bear', 'player')],
  aiBattlefield: [elf('ai_elf', 'ai')],
  ai2Battlefield: [bear('ai2_bear', 'ai2'), forest('ai2_land_1', 'ai2'), forest('ai2_land_2', 'ai2')],
  ai2Hand: [hex('ai2_hex', 'ai2')],
  ai3Battlefield: [walker('ai3_pw_1', 'ai3'), bear('ai3_bear', 'ai3')],
  ai3Exile: [bear('ai3_vw_1', 'ai3', {
    name: 'Villainous Prize', typeLine: 'Creature — Bear',
    castPermission: { by: 'ai2', free: true, maxMv: 3, sourceName: 'Villainous Wealth' }
  })],
  commanderDamage: perSeat(() => ({})),
  lifeLostThisTurn: perSeat(0), damageToPlayersThisTurn: perSeat(0),
  spellsCastThisTurn: perSeat(() => ({ all: 0, noncreature: 0 })),
  startingLife: perSeat(40),
  stack: [], logHistory: [],
  ...over
});

/** The same table with the human eliminated (CR 800.4a: its objects are gone). */
const humanGone = (over = {}) => fourSeatState({
  seats: {
    player: { kind: 'human', personaId: null, eliminated: { reason: 'life', turn: 9, sweep: 1, by: null } },
    ai: { kind: 'ai', personaId: 'jace' },
    ai2: { kind: 'ai', personaId: 'liliana' },
    ai3: { kind: 'ai', personaId: 'chandra' }
  },
  playerBattlefield: [], playerLife: 0, eliminationSweeps: 1,
  ...over
});

/** ai2 alone at the table — every opponent has left. */
const lastSeat = () => fourSeatState({
  seats: {
    player: { kind: 'human', personaId: null, eliminated: { reason: 'life', turn: 9, sweep: 1, by: null } },
    ai: { kind: 'ai', personaId: 'jace', eliminated: { reason: 'life', turn: 10, sweep: 2, by: null } },
    ai2: { kind: 'ai', personaId: 'liliana' },
    ai3: { kind: 'ai', personaId: 'chandra', eliminated: { reason: 'decking', turn: 11, sweep: 3, by: null } }
  },
  playerBattlefield: [], aiBattlefield: [], ai3Battlefield: [], ai3Exile: [],
  playerLife: 0, aiLife: 0, ai3Life: 5
});

/** ai2's view: the acting seat reads as `ai`, the real `ai` as `ai2`, ids `ai2_` ↔ `ai_`. */
const view = (state = fourSeatState()) => viewFor(state, 'ai2');
const inCombat = (state = fourSeatState()) => view({ ...state, currentPhase: 'declareAttackers' });

/** The two-seat fixture t4-ai-executor builds. */
const twoSeatState = (over = {}) => ({
  ...zones('player'), ...zones('ai'),
  stack: [], logHistory: [],
  currentPhase: 'main1', activePlayer: 'ai', turnNumber: 1, landsPlayedThisTurn: 0,
  ...over
});

const CAPITALISED = /^(Player|PLAYER|AI)$/;
const SEAT_FIELDS = ['target', 'controller', 'from', 'side'];
const seatTokensOf = (mut) => [
  ...SEAT_FIELDS.map(f => mut?.[f]),
  mut?.filter?.side
].filter(v => typeof v === 'string');

// ---------------------------------------------------------------------------
// The view itself, so the assertions below read right
// ---------------------------------------------------------------------------

describe('3B — ai2\'s view of the table', () => {
  it('seats ai2 in the AI chair and keeps every other seat\'s id', () => {
    const v = view();
    expect(v.activePlayer).toBe('ai');
    expect(v.turnOrder).toEqual(['player', 'ai2', 'ai', 'ai3']);
    expect(v.aiLife).toBe(25);                 // the real ai2
    expect(v.ai2Life).toBe(30);                // the real ai
    expect(v.aiBattlefield.map(c => c.instanceId)).toEqual(['ai_bear', 'ai_land_1', 'ai_land_2']);
    expect(v.aiHand[0].instanceId).toBe('ai_hex');
    expect(v.ai3Exile[0].castPermission.by).toBe('ai');
    expect(opponentsOf(v, 'ai')).toEqual(['ai3', 'player', 'ai2']);
  });
});

// ---------------------------------------------------------------------------
// The validator — DECLARE_ATTACK
// ---------------------------------------------------------------------------

describe('3B — validateAiAction DECLARE_ATTACK resolves whom the creature attacks', () => {
  const attack = (target, state = inCombat()) =>
    validateAiAction(state, { type: 'DECLARE_ATTACK', cardId: 'ai_bear', ...(target === undefined ? {} : { target }) });

  it("a live opponent's seat id becomes { defender }", () => {
    const res = attack('ai3');
    expect(res.ok).toBe(true);
    expect(res.action).toEqual({ type: 'DECLARE_ATTACK', cardId: 'ai_bear', target: 'ai3', defender: 'ai3', walkerId: null });
  });

  it("the real ai (ai2 in the view) is a seat id too", () => {
    const res = attack('ai2');
    expect(res.ok).toBe(true);
    expect(res.action).toMatchObject({ defender: 'ai2', walkerId: null, target: 'ai2' });
  });

  it("a planeswalker on ai3's board resolves to its controller", () => {
    const res = attack('ai3_pw_1');
    expect(res.ok).toBe(true);
    expect(res.action).toMatchObject({ defender: 'ai3', walkerId: 'ai3_pw_1', target: 'ai3_pw_1' });
    expect(res.action.note).toBeUndefined();
  });

  it("the legacy 'Player' is the human's seat while the human is live — lowercase", () => {
    const res = attack('Player');
    expect(res.ok).toBe(true);
    expect(res.action).toMatchObject({ defender: 'player', walkerId: null, target: 'player' });
    expect(res.action.note).toBeUndefined();
  });

  it("…and the policy's pick, with a note, once the human has left the game", () => {
    const v = inCombat(humanGone());
    const res = attack('Player', v);
    expect(res.ok).toBe(true);
    const attacker = v.aiBattlefield.find(c => c.instanceId === 'ai_bear');
    const expected = chooseOpponent(v, 'ai', { purpose: 'attack', candidates: opponentsOf(v, 'ai'), attacker });
    expect(expected).not.toBe('player');
    expect(res.action.defender).toBe(expected);
    expect(res.action.target).toBe(expected);
    expect(opponentsOf(v, 'ai')).toContain(res.action.defender);
    expect(res.action.note).toMatch(/not a live opponent/);
  });

  it("refuses 'ai9', the AI's own seat, and a seat that has left", () => {
    const nine = attack('ai9');
    expect(nine.ok).toBe(false);
    expect(nine.reason).toMatch(/can't attack AI9 — not an opponent at this table/);
    const self = attack('ai');
    expect(self.ok).toBe(false);
    expect(self.reason).toMatch(/can't attack AI/);
    const gone = attack('player', inCombat(humanGone()));
    expect(gone.ok).toBe(false);
    expect(gone.reason).toMatch(/PLAYER — that player has left the game/);
  });

  it('no target, three live opponents: the policy decides and says so', () => {
    const v = inCombat();
    const res = attack(undefined, v);
    expect(res.ok).toBe(true);
    expect(opponentsOf(v, 'ai')).toContain(res.action.defender);
    expect(res.action.walkerId).toBeNull();
    expect(res.action.note).toMatch(/no target was named — attacking AI/);
  });

  it('a bad id degrades into a legal attack (0.3.0 R5) with a note, never a capitalised token', () => {
    const res = attack('nope');
    expect(res.ok).toBe(true);
    expect(res.action.target).toMatch(/^(player|ai\d*)$/);
    expect(res.action.note).toMatch(/"nope" is not a planeswalker an opponent controls/);
  });

  it("the attack tax is solved for the DEFENDER: ai3's Propaganda taxes an attack on ai3 only", () => {
    // ai2's two Forests are tapped, so {2} cannot be paid.
    const state = fourSeatState({
      ai3Battlefield: [walker('ai3_pw_1', 'ai3'), bear('ai3_bear', 'ai3'), propaganda('ai3_prop', 'ai3')],
      ai2Battlefield: [bear('ai2_bear', 'ai2'), { ...forest('ai2_land_1', 'ai2'), tapped: true }, { ...forest('ai2_land_2', 'ai2'), tapped: true }]
    });
    const v = inCombat(state);
    const taxed = attack('ai3', v);
    expect(taxed.ok).toBe(false);
    expect(taxed.reason).toMatch(/attack tax of \{2\}/);
    const free = attack('player', v);
    expect(free.ok).toBe(true);
    expect(free.action.defender).toBe('player');
  });
});

// ---------------------------------------------------------------------------
// The validator — CHANGE_LIFE
// ---------------------------------------------------------------------------

describe('3B — validateAiAction CHANGE_LIFE emits lowercase seat ids', () => {
  const life = (target, state = view()) => validateAiAction(state, { type: 'CHANGE_LIFE', target, amount: -3 });

  it("'AI' becomes 'ai' and 'Player' becomes 'player'", () => {
    expect(life('AI').action.target).toBe('ai');
    expect(life('Player').action.target).toBe('player');
    expect(life('PLAYER').action.target).toBe('player');
  });

  it('any live seat at the table is accepted as itself', () => {
    expect(life('ai3').action).toEqual({ type: 'CHANGE_LIFE', target: 'ai3', amount: -3 });
    expect(life('ai2').action.target).toBe('ai2');
    expect(life('ai').action.target).toBe('ai');
  });

  it('refuses a seat that is not at the table or has left it', () => {
    expect(life('ai9').ok).toBe(false);
    expect(life('ai9').reason).toMatch(/"ai9" is not a player at this table/);
    expect(life(undefined).ok).toBe(false);
    expect(life('Player', view(humanGone())).ok).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// The validator — the enactor whitelists
// ---------------------------------------------------------------------------

describe('3B — validateEnactorMutations accepts every seat at this table', () => {
  const run = (muts, state = view()) => validateEnactorMutations(state, muts);

  it("REQUEST_CHOICE over ai3's graveyard, for ai3, is accepted; ai4Graveyard is not a zone", () => {
    const ok = run([{ type: 'REQUEST_CHOICE', controller: 'ai3', zone: 'ai3Graveyard', action: 'toHand', count: 1 }]);
    expect(ok.rejected).toHaveLength(0);
    expect(ok.accepted[0]).toMatchObject({ type: 'REQUEST_CHOICE', controller: 'ai3', zone: 'ai3Graveyard', action: 'toHand' });
    const bad = run([{ type: 'REQUEST_CHOICE', controller: 'ai3', zone: 'ai4Graveyard', action: 'toHand', count: 1 }]);
    expect(bad.accepted).toHaveLength(0);
    expect(bad.rejected[0].reason).toMatch(/"ai4Graveyard" is not a zone that can be picked from/);
  });

  it("MILL, EXILE_TOP and GAIN_CONTROL take 'ai3'; a seat that is not at the table is refused", () => {
    const ok = run([
      { type: 'MILL', controller: 'ai3', amount: 3 },
      { type: 'EXILE_TOP', from: 'ai3', amount: 2 },
      { type: 'GAIN_CONTROL', cardId: 'player_bear', controller: 'ai3' }
    ]);
    expect(ok.rejected).toHaveLength(0);
    expect(ok.accepted).toEqual([
      { type: 'MILL', controller: 'ai3', amount: 3 },
      { type: 'EXILE_TOP', from: 'ai3', amount: 2 },
      { type: 'GAIN_CONTROL', cardId: 'player_bear', controller: 'ai3', untap: false, haste: false, duration: undefined }
    ]);
    const bad = run([
      { type: 'MILL', controller: 'ai9', amount: 3 },
      { type: 'EXILE_TOP', from: 'ai9', amount: 2 },
      { type: 'GAIN_CONTROL', cardId: 'player_bear', controller: 'ai9' }
    ]);
    expect(bad.accepted).toHaveLength(0);
    expect(bad.rejected).toHaveLength(3);
  });

  it('GAIN_CONTROL never hands a permanent to a seat that has left the game', () => {
    const res = run([{ type: 'GAIN_CONTROL', cardId: 'ai3_bear', controller: 'player' }], view(humanGone()));
    expect(res.accepted).toHaveLength(0);
    expect(res.rejected[0].reason).toMatch(/GAIN_CONTROL without a valid controller/);
  });

  it("EXILE_ZONE and DESTROY_ALL take a seat id or 'all'; 'both' stays the two-seat alias", () => {
    const res = run([
      { type: 'EXILE_ZONE', zone: 'graveyard', side: 'all' },
      { type: 'EXILE_ZONE', zone: 'graveyard', side: 'ai3' },
      { type: 'EXILE_ZONE', zone: 'graveyard', side: 'both' },
      { type: 'EXILE_ZONE', zone: 'graveyard', side: 'ai4' },
      { type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'ai3' } },
      { type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'all' } }
    ]);
    expect(res.rejected).toHaveLength(1);
    expect(res.rejected[0].mutation.side).toBe('ai4');
    expect(res.accepted.map(m => m.side ?? m.filter.side)).toEqual(['all', 'ai3', 'both', 'ai3', 'all']);
  });

  it('a DISCARD for a seat that is not at the table is refused; an unnamed controller passes through', () => {
    const res = run([
      { type: 'DISCARD', controller: 'ai3', amount: 1 },
      { type: 'DISCARD', amount: 1 },
      { type: 'DISCARD', controller: 'ai9', amount: 1 }
    ]);
    expect(res.accepted).toEqual([{ type: 'DISCARD', controller: 'ai3', amount: 1 }, { type: 'DISCARD', amount: 1 }]);
    expect(res.rejected).toHaveLength(1);
  });

  it('NO CAPITALISED TOKEN LEAVES THE VALIDATOR (graft 3) — every seat-bearing verb', () => {
    const res = run([
      { type: 'CHANGE_LIFE', target: 'Player', amount: -2 },
      { type: 'CHANGE_LIFE', target: 'AI', amount: 2 },
      { type: 'DISCARD', controller: 'Player', amount: 1 },
      { type: 'DRAW_CARDS', controller: 'AI', amount: 1 },
      { type: 'CREATE_TOKEN', controller: 'Player', name: 'Plant', typeLine: 'Token Creature — Plant', power: 0, toughness: 1, count: 1 },
      { type: 'MOVE_CARD', cardId: 'player_bear', from: 'battlefield', to: 'graveyard', controller: 'AI' },
      { type: 'SHUFFLE_LIBRARY', controller: 'PLAYER' },
      { type: 'MILL', controller: 'Player', amount: 1 },
      { type: 'EXILE_TOP', from: 'AI', amount: 1 },
      { type: 'EXILE_ZONE', zone: 'graveyard', side: 'Player' },
      { type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'AI' } },
      { type: 'GAIN_CONTROL', cardId: 'player_bear', controller: 'AI' },
      { type: 'REQUEST_CHOICE', controller: 'Player', zone: 'playerGraveyard', action: 'toHand', count: 1 }
    ]);
    expect(res.rejected).toHaveLength(0);
    expect(res.accepted).toHaveLength(13);
    res.accepted.forEach(m => seatTokensOf(m).forEach(token => expect(token, JSON.stringify(m)).not.toMatch(CAPITALISED)));
    expect(res.accepted.map(m => seatTokensOf(m)[0])).toEqual([
      'player', 'ai', 'player', 'ai', 'player', 'ai', 'player', 'player', 'ai', 'player', 'ai', 'ai', 'player'
    ]);
  });

  it('…and none leaves validateAiAction either', () => {
    const v = inCombat();
    const accepted = [
      validateAiAction(v, { type: 'DECLARE_ATTACK', cardId: 'ai_bear', target: 'Player' }),
      validateAiAction(v, { type: 'DECLARE_ATTACK', cardId: 'ai_bear', target: 'nope' }),
      validateAiAction(v, { type: 'CHANGE_LIFE', target: 'Player', amount: -1 }),
      validateAiAction(v, { type: 'CHANGE_LIFE', target: 'AI', amount: 1 })
    ];
    accepted.forEach(res => {
      expect(res.ok).toBe(true);
      seatTokensOf(res.action).forEach(token => expect(token).not.toMatch(CAPITALISED));
      if (res.action.defender) expect(res.action.defender).not.toMatch(CAPITALISED);
    });
  });
});

// ---------------------------------------------------------------------------
// The executor on the view
// ---------------------------------------------------------------------------

describe('3B — applyAiAction on ai2\'s view', () => {
  it("casts a card from ai3's exile that ai2 has permission for, and the cast lands on the real ai2", () => {
    const v = view();
    const validated = validateAiAction(v, { type: 'CAST_SPELL', cardId: 'ai3_vw_1' });
    expect(validated.ok).toBe(true);
    const res = applyAiAction(v, validated.action, {});
    expect(res.state.stack).toHaveLength(1);
    expect(res.state.stack[0]).toMatchObject({ controller: 'ai', castFrom: 'exile', isCommander: false });
    expect(res.state.stack[0].card.instanceId).toBe('ai3_vw_1');
    expect(res.state.stack[0].card.castPermission).toBeUndefined();
    expect(res.state.ai3Exile).toHaveLength(0);
    expect(res.state.logHistory.some(l => /\[Alt cost\] AI casts "Villainous Prize" without paying its mana cost/.test(l))).toBe(true);
    const real = fromView(res.state, 'ai2');
    expect(real.stack[0].controller).toBe('ai2');
    expect(real.ai3Exile).toHaveLength(0);
    expect(real.ai2Battlefield.every(c => !c.tapped)).toBe(true);   // free: nothing tapped
  });

  it('a Curse cast by ai2 names a live opponent at cast time, never itself', () => {
    const v = view();
    const res = applyAiAction(v, { type: 'CAST_SPELL', cardId: 'ai_hex' }, { sandboxMode: true });
    expect(res.state.stack).toHaveLength(1);
    const item = res.state.stack[0];
    expect(item.card.name).toBe('Maddening Hex');
    expect(opponentsOf(v, 'ai')).toContain(item.attachedToPlayer);
    expect(item.attachedToPlayer).not.toBe('ai');
    expect(item.attachedToPlayer).toBe(chooseOpponent(v, 'ai', { purpose: 'curse', candidates: liveSeats(v) }));
    // Un-swapped, the stamp names a real seat other than ai2.
    const real = fromView(res.state, 'ai2');
    expect(['player', 'ai', 'ai3']).toContain(real.stack[0].attachedToPlayer);
    expect(real.stack[0].controller).toBe('ai2');
  });

  it('an "enchant player" Aura may name self ONLY when no opponent is live', () => {
    const v = view(lastSeat());
    expect(opponentsOf(v, 'ai')).toEqual([]);
    const res = applyAiAction(v, { type: 'CAST_SPELL', cardId: 'ai_hex' }, { sandboxMode: true });
    expect(res.state.stack[0].attachedToPlayer).toBe('ai');
    expect(fromView(res.state, 'ai2').stack[0].attachedToPlayer).toBe('ai2');
  });

  it('an "enchant opponent" Aura never names self: with no opponent live nothing is stamped', () => {
    const opponentOnly = (state) => ({
      ...state,
      ai2Hand: [hex('ai2_hex', 'ai2', 'Enchant opponent\nEnchanted player loses 1 life at the beginning of their upkeep.')]
    });
    const alone = applyAiAction(view(opponentOnly(lastSeat())), { type: 'CAST_SPELL', cardId: 'ai_hex' }, { sandboxMode: true });
    expect(alone.state.stack[0].attachedToPlayer).toBeUndefined();
    const v = view(opponentOnly(fourSeatState()));
    const crowded = applyAiAction(v, { type: 'CAST_SPELL', cardId: 'ai_hex' }, { sandboxMode: true });
    expect(opponentsOf(v, 'ai')).toContain(crowded.state.stack[0].attachedToPlayer);
  });

  it('a non-Aura cast carries no stamp at all', () => {
    const v = view(fourSeatState({ ai2Hand: [bear('ai2_bear_2', 'ai2')] }));
    const res = applyAiAction(v, { type: 'CAST_SPELL', cardId: 'ai_bear_2' }, { sandboxMode: true });
    expect('attachedToPlayer' in res.state.stack[0]).toBe(false);
  });

  it('the mana solver sees every opponent\'s board: Priest of Titania counts three opponents\' Elves', () => {
    const v = view(fourSeatState({
      ai2Battlefield: [priest('ai2_priest', 'ai2')],
      playerBattlefield: [elf('player_elf', 'player')],
      aiBattlefield: [elf('ai_elf', 'ai')],
      ai3Battlefield: [elf('ai3_elf', 'ai3')]
    }));
    const res = applyAiAction(v, { type: 'TAP_CARD', cardId: 'ai_priest', addMana: 'G' }, {});
    // Herself plus three Elves across three opponent boards — not one.
    expect(res.state.aiManaPool.G).toBe(4);
    expect(fromView(res.state, 'ai2').ai2ManaPool.G).toBe(4);
  });

  it('an action list validated and executed in the view lands on the real ai2 zones through fromView', () => {
    let v = inCombat();
    const run = (raw) => {
      const validated = validateAiAction(v, raw);
      expect(validated.ok, validated.reason).toBe(true);
      v = applyAiAction(v, validated.action, {}).state;
    };
    run({ type: 'TAP_CARD', cardId: 'ai_land_1', addMana: 'G' });
    run({ type: 'CHANGE_LIFE', target: 'ai3', amount: -3 });
    run({ type: 'CHANGE_LIFE', target: 'AI', amount: 2 });
    run({ type: 'CHANGE_LIFE', target: 'ai2', amount: -1 });     // the real ai
    run({ type: 'DECLARE_ATTACK', cardId: 'ai_bear', target: 'ai3' });

    const real = fromView(v, 'ai2');
    expect(real.ai2Battlefield.find(c => c.instanceId === 'ai2_land_1').tapped).toBe(true);
    expect(real.ai2ManaPool.G).toBe(1);
    expect(real.ai3Life).toBe(9);
    expect(real.ai2Life).toBe(27);
    expect(real.aiLife).toBe(29);
    expect(real.playerLife).toBe(40);
    const attacker = real.ai2Battlefield.find(c => c.instanceId === 'ai2_bear');
    expect(attacker).toMatchObject({ attacking: true, attackingPlayer: 'ai3', tapped: true });
    expect(real.seats.ai3.lastAttackedBy.seat).toBe('ai2');
    expect(real.seats.ai.lastAttackedBy).toBeUndefined();
    // The view's log, relabelled the way Tabletop relabels it.
    const lines = v.logHistory.map(l => swapLogLine(l, 'ai2', 'ai'));
    expect(lines).toContain('Combat: AI2 declares attackers: "Grizzly Bears" → attacking AI3.');
    expect(lines).toContain('AI2 action damages/heals AI3 life by -3. Total: 9 HP');
    expect(lines).toContain('AI2 action damages/heals AI2 life by 2. Total: 27 HP');
  });

  it("an attack on the real ai (ai2 in the view) un-swaps to attackingPlayer 'ai'", () => {
    const v = inCombat();
    const validated = validateAiAction(v, { type: 'DECLARE_ATTACK', cardId: 'ai_bear', target: 'ai2' });
    const real = fromView(applyAiAction(v, validated.action, {}).state, 'ai2');
    expect(real.ai2Battlefield.find(c => c.instanceId === 'ai2_bear').attackingPlayer).toBe('ai');
  });

  it("ADD_COUNTER on ai3's creature reaches ai3's field through the validator's side", () => {
    const v = view();
    const validated = validateAiAction(v, { type: 'ADD_COUNTER', cardId: 'ai3_bear', amount: 2 });
    expect(validated.action.side).toBe('ai3');
    const real = fromView(applyAiAction(v, validated.action, {}).state, 'ai2');
    expect(real.ai3Battlefield.find(c => c.instanceId === 'ai3_bear').counters['+1/+1']).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// Two seats: the same code paths, byte-identical
// ---------------------------------------------------------------------------

describe('3B — two-seat regression', () => {
  const twoSeatCombat = (over = {}) => twoSeatState({
    currentPhase: 'declareAttackers',
    aiBattlefield: [bear('ai_bear', 'ai')],
    playerBattlefield: [walker('player_pw_1', 'player'), bear('player_bear', 'player')],
    ...over
  });

  it('DECLARE_ATTACK resolves to the sole opponent, silently, with the walker when named', () => {
    const s = twoSeatCombat();
    expect(validateAiAction(s, { type: 'DECLARE_ATTACK', cardId: 'ai_bear' }).action)
      .toEqual({ type: 'DECLARE_ATTACK', cardId: 'ai_bear', target: 'player', defender: 'player', walkerId: null });
    expect(validateAiAction(s, { type: 'DECLARE_ATTACK', cardId: 'ai_bear', target: 'Player' }).action)
      .toEqual({ type: 'DECLARE_ATTACK', cardId: 'ai_bear', target: 'player', defender: 'player', walkerId: null });
    expect(validateAiAction(s, { type: 'DECLARE_ATTACK', cardId: 'ai_bear', target: 'player_pw_1' }).action)
      .toEqual({ type: 'DECLARE_ATTACK', cardId: 'ai_bear', target: 'player_pw_1', defender: 'player', walkerId: 'player_pw_1' });
    // A bad id still degrades into an attack on the player (0.3.0 R5).
    const bad = validateAiAction(s, { type: 'DECLARE_ATTACK', cardId: 'ai_bear', target: 'player_bear' }).action;
    expect(bad).toMatchObject({ target: 'player', defender: 'player', walkerId: null });
  });

  it('the executor declares the same attack from the validated shape, the raw shape and the legacy token', () => {
    const s = twoSeatCombat();
    const validated = applyAiAction(s, { type: 'DECLARE_ATTACK', cardId: 'ai_bear', target: 'player', defender: 'player', walkerId: null }, {});
    const raw = applyAiAction(s, { type: 'DECLARE_ATTACK', cardId: 'ai_bear' }, {});
    const legacy = applyAiAction(s, { type: 'DECLARE_ATTACK', cardId: 'ai_bear', target: 'Player' }, {});
    expect(validated.state).toEqual(raw.state);
    expect(legacy.state).toEqual(raw.state);
    expect(raw.state.aiBattlefield[0]).toMatchObject({ attacking: true, attackingPlayer: 'player' });
    expect(raw.state.logHistory).toContain('Combat: AI declares attackers: "Grizzly Bears".');
    // …and the batch the queue folds carries `target` alone.
    const folded = applyAiAction(s, { type: 'DECLARE_ATTACKERS', attackers: [{ cardId: 'ai_bear', target: 'player' }] }, {});
    expect(folded.state).toEqual(raw.state);
  });

  it('CHANGE_LIFE charges the same seat for the lowercase id and the legacy token', () => {
    const s = twoSeatState({ playerLife: 40, aiLife: 20 });
    expect(applyAiAction(s, { type: 'CHANGE_LIFE', target: 'player', amount: -5 }, {}).state)
      .toEqual(applyAiAction(s, { type: 'CHANGE_LIFE', target: 'Player', amount: -5 }, {}).state);
    expect(applyAiAction(s, { type: 'CHANGE_LIFE', target: 'ai', amount: 6 }, {}).state)
      .toEqual(applyAiAction(s, { type: 'CHANGE_LIFE', target: 'AI', amount: 6 }, {}).state);
    const res = applyAiAction(s, { type: 'CHANGE_LIFE', target: 'player', amount: -5 }, {});
    expect(res.state.playerLife).toBe(35);
    expect(res.state.logHistory).toEqual(['AI action damages/heals Player life by -5. Total: 35 HP']);
    expect(validateAiAction(s, { type: 'CHANGE_LIFE', target: 'Player', amount: -5 }).action.target).toBe('player');
    expect(validateAiAction(s, { type: 'CHANGE_LIFE', target: 'AI', amount: 5 }).action.target).toBe('ai');
  });

  it('a Curse cast at two seats names the sole opponent, the default the resolver always took', () => {
    const s = twoSeatState({ aiHand: [hex('ai_hex', 'ai')] });
    const res = applyAiAction(s, { type: 'CAST_SPELL', cardId: 'ai_hex' }, { sandboxMode: true });
    expect(res.state.stack[0].attachedToPlayer).toBe('player');
  });

  it("the enactor whitelists at two seats: 'both' verbatim, the two seats' zones only", () => {
    const s = twoSeatState({ playerBattlefield: [bear('player_bear', 'player')] });
    const res = validateEnactorMutations(s, [
      { type: 'MILL', controller: 'player', amount: 4 },
      { type: 'EXILE_ZONE', zone: 'graveyard', side: 'both' },
      { type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'both' } },
      { type: 'GAIN_CONTROL', cardId: 'player_bear', controller: 'ai' },
      { type: 'REQUEST_CHOICE', controller: 'ai', zone: 'playerGraveyard', action: 'toHand', count: 1 },
      { type: 'REQUEST_CHOICE', controller: 'ai', zone: 'ai2Graveyard', action: 'toHand', count: 1 },
      { type: 'MILL', controller: 'ai2', amount: 4 }
    ]);
    expect(res.accepted.map(m => m.type)).toEqual(['MILL', 'EXILE_ZONE', 'DESTROY_ALL', 'GAIN_CONTROL', 'REQUEST_CHOICE']);
    expect(res.accepted[0]).toEqual({ type: 'MILL', controller: 'player', amount: 4 });
    expect(res.accepted[1]).toEqual({ type: 'EXILE_ZONE', zone: 'graveyard', side: 'both' });
    expect(res.accepted[2].filter.side).toBe('both');
    expect(res.rejected).toHaveLength(2);
    expect(seatsOf(s)).toEqual(['player', 'ai']);
  });
});
