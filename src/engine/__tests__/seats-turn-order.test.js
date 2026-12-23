// The four-seat series, step 2A — priority around the table, the turn wrap,
// the positional clock, the pass round under elimination, the mulligan
// records and `initializeGameFromSeats`.
//
// Every four-seat assertion below is on APPLIED STATE — the state the
// priority machine or `progressPhase` returns — and every code path has a
// two-seat regression beside it: a state with no `turnOrder` is the game as
// it has always been, and the answer must be the old one.
//
// CR anchors: 117.3a/b (the active player receives priority at a step's
// start and after a resolution), 117.4 (all players pass in succession),
// 800.4a (a departed seat: priority to the next player in turn order, the
// turn continues without an active player), 103.8c (nobody skips the first
// draw in a multiplayer game), 502.4 (the untap step).

import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  passPriority, PASS_RESULT, beginStepPriority, afterResolution, afterStackPush, grantPriority, opponentOf, activeForPriority
} from '../priority';
import {
  turnOrdinal, windowExpiry, endStepKeyOf, permissionLapsed, canDeclareAttackersIn, declarationPending
} from '../phases';
import { turnKeyOf } from '../abilityTriggers';
import { nextSeatAfter, DEFAULT_ORDER } from '../seats';
import { mirrorState } from '../mirror';
import {
  initializeGame, initializeGameFromSeats, progressPhase, drawCards, moveCardBetweenZones,
  createEmptyManaPool, generateInstanceId, shuffle
} from '../../services/gameEngine';

const SEATS = ['player', 'ai', 'ai2', 'ai3'];

const card = (id, name, over = {}) => ({
  instanceId: id, name, owner: id.split('_')[0], typeLine: 'Creature — Bear', rulesText: '',
  power: '2', toughness: '2', counters: 0, tapped: false, summoningSickness: false, ...over
});

// Bender's Waterskin, as printed.
const WATERSKIN = "Untap this artifact during each other player's untap step.\n{T}: Add one mana of any color.";
const waterskin = (seat, over = {}) =>
  card(`${seat}_skin`, "Bender's Waterskin", { typeLine: 'Artifact', rulesText: WATERSKIN, power: undefined, toughness: undefined, tapped: true, ...over });

/** Four seats in the order player → ai → ai2 → ai3, everyone live, player active in main 1. */
const fourSeat = (over = {}) => {
  const s = {
    turnOrder: [...SEATS],
    seats: {
      player: { kind: 'human', personaId: null },
      ai: { kind: 'ai', personaId: 'jace' },
      ai2: { kind: 'ai', personaId: 'liliana' },
      ai3: { kind: 'ai', personaId: 'chandra' }
    },
    currentPhase: 'main1', activePlayer: 'player', priorityPlayer: 'player', passedInSuccession: 0,
    turnNumber: 1, stack: [], logHistory: [], hasPlayedLandThisTurn: false, landsPlayedThisTurn: 0,
    spellsCastThisTurn: {}, lifeLostThisTurn: {}, damageToPlayersThisTurn: {}, tokensCreatedThisTurn: {}, attackedWithThisTurn: {}, commanderDamage: {},
    playerProtection: {}, gameOver: null, mulliganPhase: false
  };
  SEATS.forEach(seat => {
    s[`${seat}Battlefield`] = [];
    s[`${seat}Hand`] = [];
    s[`${seat}Graveyard`] = [];
    s[`${seat}Exile`] = [];
    s[`${seat}Library`] = [];
    s[`${seat}PhasedOut`] = [];
    s[`${seat}Life`] = 40;
    s[`${seat}ManaPool`] = createEmptyManaPool();
    s[`${seat}DeckedOut`] = false;
    s[`${seat}CommandZone`] = { commander: null, taxCount: 0, inZone: true };
  });
  return { ...s, ...over };
};

/** A two-seat state with no `turnOrder` — every fixture, save and scenario ever written. */
const twoSeat = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [], playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  playerManaPool: createEmptyManaPool(), aiManaPool: createEmptyManaPool(),
  currentPhase: 'main1', activePlayer: 'player', priorityPlayer: 'player', passedInSuccession: 0,
  turnNumber: 1, stack: [], logHistory: [], hasPlayedLandThisTurn: false, landsPlayedThisTurn: 0, ...over
});

/** The seat's record marked as departed — what 2D's sweep writes. */
const eliminated = (s, seat, over = {}) => ({
  ...s,
  seats: { ...s.seats, [seat]: { ...s.seats[seat], eliminated: { reason: 'life', turn: turnOrdinal(s), sweep: 1, by: null } } },
  ...over
});


// ---------------------------------------------------------------------------

describe('2A — priority passes around the table (CR 117.4)', () => {
  it('four seats pass in order player → ai → ai2 → ai3 and the fourth pass settles', () => {
    const s = fourSeat();
    const p1 = passPriority(s);
    expect(p1.action).toBe(PASS_RESULT.HAND_OVER);
    expect(p1.state).toMatchObject({ priorityPlayer: 'ai', passedInSuccession: 1 });
    const p2 = passPriority(p1.state);
    expect(p2.state).toMatchObject({ priorityPlayer: 'ai2', passedInSuccession: 2 });
    const p3 = passPriority(p2.state);
    expect(p3.action).toBe(PASS_RESULT.HAND_OVER);
    expect(p3.state).toMatchObject({ priorityPlayer: 'ai3', passedInSuccession: 3 });
    const p4 = passPriority(p3.state);
    expect(p4.action).toBe(PASS_RESULT.ADVANCE_STEP);
    // settled: back to the active player with a clean count
    expect(p4.state).toMatchObject({ priorityPlayer: 'player', passedInSuccession: 0 });
  });

  it('with something on the stack the fourth pass resolves it, and never earlier', () => {
    const item = { instanceId: 'stack_1', controller: 'ai2', card: { name: 'Shock' } };
    let s = fourSeat({ stack: [item] });
    for (let i = 0; i < 3; i += 1) {
      const r = passPriority(s);
      expect(r.action).toBe(PASS_RESULT.HAND_OVER);
      s = r.state;
    }
    const r = passPriority(s);
    expect(r.action).toBe(PASS_RESULT.RESOLVE);
    expect(r.state.stack).toEqual([item]);
    expect(r.state).toMatchObject({ priorityPlayer: 'player', passedInSuccession: 0 });
  });

  it('a push resets the count and hands priority to the caster (CR 117.3c)', () => {
    const passed = passPriority(passPriority(fourSeat()).state).state;
    expect(passed.passedInSuccession).toBe(2);
    const pushed = afterStackPush({ ...passed, stack: [{ instanceId: 'x', controller: 'ai2' }] }, 'ai2');
    expect(pushed).toMatchObject({ priorityPlayer: 'ai2', passedInSuccession: 0 });
    // and the round starts over: three more passes are needed, not one
    const again = passPriority(passPriority(passPriority(pushed).state).state);
    expect(again.action).toBe(PASS_RESULT.HAND_OVER);
    expect(passPriority(again.state).action).toBe(PASS_RESULT.RESOLVE);
  });

  it('the pass round under elimination — C leaves holding priority, D receives it with the count KEPT, and D\'s pass settles', () => {
    // A passes (1), B passes (2)
    const afterB = passPriority(passPriority(fourSeat()).state).state;
    expect(afterB).toMatchObject({ priorityPlayer: 'ai2', passedInSuccession: 2 });
    // C concedes holding priority: the sweep (2D) departs it and hands
    // priority to the next live seat WITHOUT touching the count — conceding
    // is not a pass and nothing happened in between.
    const cGone = eliminated(afterB, 'ai2', { priorityPlayer: nextSeatAfter(eliminated(afterB, 'ai2'), 'ai2') });
    expect(cGone.priorityPlayer).toBe('ai3');
    expect(cGone.passedInSuccession).toBe(2);
    // live = 3, D passes → 3 ≥ 3 → settle: A, B and D passed in succession
    const d = passPriority(cGone);
    expect(d.action).toBe(PASS_RESULT.ADVANCE_STEP);
    expect(d.state).toMatchObject({ priorityPlayer: 'player', passedInSuccession: 0 });
  });

  it('the pass round under elimination — a departed seat still named as holder is stepped past with the count kept', () => {
    // The same round, but the sweep has not yet moved priority off C: asking
    // C to pass is not a pass. Priority moves on, the count stays.
    const afterB = passPriority(passPriority(fourSeat()).state).state;
    const stale = eliminated(afterB, 'ai2');
    const moved = passPriority(stale);
    expect(moved.action).toBe(PASS_RESULT.HAND_OVER);
    expect(moved.state).toMatchObject({ priorityPlayer: 'ai3', passedInSuccession: 2 });
    expect(passPriority(moved.state).action).toBe(PASS_RESULT.ADVANCE_STEP);
  });

  it('the pass round under elimination — B is eliminated as it would receive priority: C receives with 1, C and D pass, settle', () => {
    // SBAs run on every grant; B has left before A's pass hands over, so the
    // hand-over skips B entirely.
    const bGone = eliminated(fourSeat(), 'ai');
    const a = passPriority(bGone);
    expect(a.state).toMatchObject({ priorityPlayer: 'ai2', passedInSuccession: 1 });
    const c = passPriority(a.state);
    expect(c.state).toMatchObject({ priorityPlayer: 'ai3', passedInSuccession: 2 });
    const d = passPriority(c.state);
    expect(d.action).toBe(PASS_RESULT.ADVANCE_STEP);
    expect(d.state.priorityPlayer).toBe('player');
  });

  it('a seat that leaves AFTER its pass was counted only makes the next pass settle; nothing settles without the holder', () => {
    // A, B, C pass (count 3), D holds; B scoops.
    let s = fourSeat();
    for (let i = 0; i < 3; i += 1) s = passPriority(s).state;
    expect(s).toMatchObject({ priorityPlayer: 'ai3', passedInSuccession: 3 });
    const bGone = eliminated(s, 'ai');
    // D acts instead: the count resets, and the round needs every live seat again
    const acted = afterStackPush({ ...bGone, stack: [{ instanceId: 'x', controller: 'ai3' }] }, 'ai3');
    expect(acted.passedInSuccession).toBe(0);
    expect(passPriority(acted).action).toBe(PASS_RESULT.HAND_OVER);
    // D passes: 4 ≥ 3 → settle
    const d = passPriority(bGone);
    expect(d.action).toBe(PASS_RESULT.ADVANCE_STEP);
  });

  it('an eliminated seat is skipped by grantPriority, by the push fallback, and by the step and resolution grants', () => {
    const s = eliminated(fourSeat({ activePlayer: 'ai2', priorityPlayer: 'ai2' }), 'ai2');
    expect(grantPriority(s, 'ai2')).toMatchObject({ priorityPlayer: 'ai3', passedInSuccession: 0 });
    expect(grantPriority(s, 'ai3').priorityPlayer).toBe('ai3');
    // a push with no controller: "the active player" is the next live seat
    expect(afterStackPush(s).priorityPlayer).toBe('ai3');
    expect(beginStepPriority(s).priorityPlayer).toBe('ai3');
    expect(afterResolution(s).priorityPlayer).toBe('ai3');
    // the untap step still grants none
    expect(beginStepPriority({ ...s, currentPhase: 'untap' }).priorityPlayer).toBeNull();
  });

  it('a grant to "the active player" is the state\'s activePlayer verbatim unless that seat has left — a probe keeps its undefined', () => {
    // priorityCore.activeForPriority: only the departed case is redirected,
    // so a degenerate two-seat state (no active player; a token that is not
    // a seat id) gets the value every grant gave it before the series.
    expect(activeForPriority({ activePlayer: undefined })).toBeUndefined();
    expect(activeForPriority({ activePlayer: 'Player' })).toBe('Player');
    expect(afterStackPush({ stack: [] }).priorityPlayer).toBeUndefined();
    expect(afterStackPush({ stack: [], activePlayer: 'Player' }).priorityPlayer).toBe('Player');
    expect(afterResolution(twoSeat({ activePlayer: 'ai', priorityPlayer: 'player' })).priorityPlayer).toBe('ai');
    expect(activeForPriority(fourSeat({ activePlayer: 'ai2' }))).toBe('ai2');
    expect(activeForPriority(eliminated(fourSeat({ activePlayer: 'ai2' }), 'ai2'))).toBe('ai3');
  });

  it('two seats (no turnOrder): the second pass settles, exactly as before', () => {
    const s = twoSeat();
    const p1 = passPriority(s);
    expect(p1.action).toBe(PASS_RESULT.HAND_OVER);
    expect(p1.state).toEqual({ ...s, priorityPlayer: 'ai', passedInSuccession: 1 });
    const p2 = passPriority(p1.state);
    expect(p2.action).toBe(PASS_RESULT.ADVANCE_STEP);
    expect(p2.state).toEqual({ ...s, priorityPlayer: 'player', passedInSuccession: 0 });
    // the AI's turn: the pass goes to the player and settles on the AI
    const t = twoSeat({ activePlayer: 'ai', priorityPlayer: 'ai', stack: [{ instanceId: 'x', controller: 'ai', card: { name: 'Shock' } }] });
    expect(passPriority(t).state.priorityPlayer).toBe('player');
    expect(passPriority(passPriority(t).state)).toMatchObject({ action: PASS_RESULT.RESOLVE, state: { priorityPlayer: 'ai' } });
    // the grants at N=2 are the active player, and opponentOf is untouched
    expect(beginStepPriority(s).priorityPlayer).toBe('player');
    expect(afterResolution(t).priorityPlayer).toBe('ai');
    expect(afterStackPush(t).priorityPlayer).toBe('ai');
    expect(opponentOf('player')).toBe('ai');
    expect(opponentOf('ai2')).toBeNull();
  });
});

// ---------------------------------------------------------------------------

describe('2A — the turn continues without an active player (CR 800.4)', () => {
  const pumped = (over = {}) => fourSeat({
    activePlayer: 'ai2', priorityPlayer: 'ai2', turnNumber: 1,
    // ai2 gave ai3's bear +2/+2 until end of turn
    ai3Battlefield: [card('ai3_bear', 'Bear', { power: 4, toughness: 4, originalPower: '2', originalToughness: '2', tempGrants: ['haste'], haste: true })],
    ai2Battlefield: [card('ai2_wolf', 'Wolf')],
    ai2Library: [card('ai2_l1', 'Card 1'), card('ai2_l2', 'Card 2')],
    ai3Library: [card('ai3_l1', 'Card 1'), card('ai3_l2', 'Card 2')],
    ...over
  });

  it('ai2 leaves in its own main phase: priority goes to ai3, every later step opens for ai3, the turn ends, the pump lapses, the next turn is ai3\'s', () => {
    const before = pumped();
    const ordinalBefore = turnOrdinal(before);
    const gone = eliminated(before, 'ai2');
    // the ordinal did not move: activePlayer still names the departed seat
    expect(turnOrdinal(gone)).toBe(ordinalBefore);
    expect(gone.activePlayer).toBe('ai2');
    // the resolution that emptied the stack hands priority to the next live seat
    const granted = afterResolution(gone);
    expect(granted.priorityPlayer).toBe('ai3');
    // through combat, main 2 and the end step: ai2 stays the active player, ai3 holds priority at every step
    let s = granted;
    const seen = [];
    for (let i = 0; i < 7; i += 1) {
      s = progressPhase(s);
      seen.push([s.currentPhase, s.activePlayer, s.priorityPlayer]);
      expect(turnOrdinal(s)).toBe(ordinalBefore);
    }
    expect(seen).toEqual([
      ['beginCombat', 'ai2', 'ai3'], ['declareAttackers', 'ai2', 'ai3'], ['declareBlockers', 'ai2', 'ai3'],
      ['combatDamage', 'ai2', 'ai3'], ['endCombat', 'ai2', 'ai3'], ['main2', 'ai2', 'ai3'], ['end', 'ai2', 'ai3']
    ]);
    // the departed seat owes no declaration
    const atAttackers = { ...s, currentPhase: 'declareAttackers', attackersDeclared: false };
    expect(canDeclareAttackersIn(atAttackers, 'ai2')).toBe(false);
    expect(declarationPending(atAttackers, 'ai2')).toBe(false);
    // the wrap: cleanup strips the pump ai2 gave (800.4a does not end it early), the next turn is ai3's, the round counter holds
    const wrapped = progressPhase(s);
    expect(wrapped).toMatchObject({ currentPhase: 'untap', activePlayer: 'ai3', turnNumber: 1, priorityPlayer: null });
    expect(wrapped.ai3Battlefield[0]).toMatchObject({ power: '2', toughness: '2' });
    expect(wrapped.ai3Battlefield[0].haste).toBeUndefined();
    expect(wrapped.ai3Battlefield[0].tempGrants).toBeUndefined();
    expect(wrapped.logHistory).toContain("--- Turn 1: AI3's Turn ---");
    expect(turnOrdinal(wrapped)).toBe(ordinalBefore + 1);
    // ai3's own turn opens priority for ai3 and draws for ai3
    const upkeep = progressPhase(wrapped);
    expect(upkeep.priorityPlayer).toBe('ai3');
    const draw = progressPhase(upkeep);
    expect(draw.ai3Hand.map(c => c.instanceId)).toEqual(['ai3_l1']);
    expect(draw.pendingTurnDrawEvent).toBe('ai3');
  });

  it('no draw step fires for a departed active seat, and nothing is echoed to the event bus', () => {
    const gone = eliminated(pumped({ currentPhase: 'upkeep', priorityPlayer: 'ai2' }), 'ai2');
    const draw = progressPhase(gone);
    expect(draw.currentPhase).toBe('draw');
    expect(draw.ai2Hand).toEqual([]);
    expect(draw.ai2Library).toHaveLength(2);
    expect(draw.pendingTurnDrawEvent).toBeUndefined();
    expect(draw.priorityPlayer).toBe('ai3');
    expect(draw.logHistory.some(l => /AI2 draws/.test(l))).toBe(false);
  });

  it('the wrap skips a departed seat: ai\'s turn passes to ai3 when ai2 has left, and the round ticks on the wrap past the first seat', () => {
    const s = eliminated(fourSeat({ currentPhase: 'end', activePlayer: 'ai', priorityPlayer: 'ai' }), 'ai2');
    const next = progressPhase(s);
    expect(next).toMatchObject({ activePlayer: 'ai3', turnNumber: 1 });
    const round = progressPhase({ ...next, currentPhase: 'end' });
    expect(round).toMatchObject({ activePlayer: 'player', turnNumber: 2 });
  });
});

// ---------------------------------------------------------------------------

describe('2A — the round counter and the positional clock', () => {
  it('turnNumber increments once per ROUND — on the wrap past index 0 of the turn order', () => {
    let s = fourSeat({ currentPhase: 'end', priorityPlayer: 'player' });
    const seen = [];
    for (let i = 0; i < 4; i += 1) {
      s = progressPhase({ ...s, currentPhase: 'end' });
      seen.push([s.activePlayer, s.turnNumber]);
    }
    expect(seen).toEqual([['ai', 1], ['ai2', 1], ['ai3', 1], ['player', 2]]);
    // a table led by ai2: the round ticks when the wrap returns to ai2, not to player
    let t = fourSeat({ currentPhase: 'end', turnOrder: ['ai2', 'ai3', 'player', 'ai'], activePlayer: 'ai2', priorityPlayer: 'ai2' });
    const led = [];
    for (let i = 0; i < 4; i += 1) {
      t = progressPhase({ ...t, currentPhase: 'end' });
      led.push([t.activePlayer, t.turnNumber]);
    }
    expect(led).toEqual([['ai3', 1], ['player', 1], ['ai', 1], ['ai2', 2]]);
  });

  it('the ordinal table: N=2 keeps the old values, N=4 counts four to the round, and an elimination between moves nothing', () => {
    const at2 = (turnNumber, activePlayer) => turnOrdinal({ turnNumber, activePlayer });
    expect([at2(1, 'player'), at2(1, 'ai'), at2(2, 'player'), at2(2, 'ai'), at2(3, 'player')]).toEqual([2, 3, 4, 5, 6]);
    const at4 = (turnNumber, activePlayer, over = {}) => turnOrdinal(fourSeat({ turnNumber, activePlayer, ...over }));
    expect([at4(1, 'player'), at4(1, 'ai'), at4(1, 'ai2'), at4(1, 'ai3'), at4(2, 'player')]).toEqual([4, 5, 6, 7, 8]);
    // ai2 has left: player, ai, ai3, player keep 4, 5, 7, 8 — 6 is a skipped ordinal
    const gone = eliminated(fourSeat(), 'ai2');
    const at4gone = (turnNumber, activePlayer) => turnOrdinal({ ...gone, turnNumber, activePlayer });
    expect([at4gone(1, 'player'), at4gone(1, 'ai'), at4gone(1, 'ai3'), at4gone(2, 'player')]).toEqual([4, 5, 7, 8]);
    // and driven through the wrap the ordinals the game visits are exactly those
    let s = eliminated(fourSeat({ currentPhase: 'end', priorityPlayer: 'player' }), 'ai2');
    const visited = [turnOrdinal(s)];
    for (let i = 0; i < 3; i += 1) { s = progressPhase({ ...s, currentPhase: 'end' }); visited.push(turnOrdinal(s)); }
    expect(visited).toEqual([4, 5, 7, 8]);
  });

  it('windowExpiry from each seat\'s perspective: N when the controller is active, the forward distance otherwise; 2/1 at N=2', () => {
    const s = fourSeat({ activePlayer: 'ai', turnNumber: 1 }); // ordinal 5
    expect(windowExpiry(s, 'ai', 'endOfNextTurn')).toBe(5 + 4);
    expect(windowExpiry(s, 'ai2', 'endOfNextTurn')).toBe(5 + 1);
    expect(windowExpiry(s, 'ai3', 'endOfNextTurn')).toBe(5 + 2);
    expect(windowExpiry(s, 'player', 'endOfNextTurn')).toBe(5 + 3);
    SEATS.forEach(seat => expect(windowExpiry(s, seat, 'endOfTurn')).toBe(5));
    // two seats, as always
    expect(windowExpiry(twoSeat({ turnNumber: 1, activePlayer: 'player' }), 'player', 'endOfNextTurn')).toBe(4);
    expect(windowExpiry(twoSeat({ turnNumber: 1, activePlayer: 'player' }), 'ai', 'endOfNextTurn')).toBe(3);
    expect(windowExpiry(twoSeat({ turnNumber: 1, activePlayer: 'ai' }), 'player', 'endOfNextTurn')).toBe(4);
    expect(windowExpiry(twoSeat({ turnNumber: 1, activePlayer: 'ai' }), 'ai', 'endOfNextTurn')).toBe(5);
  });

  it('an "end of your next turn" window for a seat two positions away still closes at the right ordinal after the seat between is eliminated', () => {
    // ai's turn (ordinal 5); ai3 exiled a card with "until the end of your next turn" → ordinal 7
    const opened = fourSeat({ activePlayer: 'ai', priorityPlayer: 'ai', turnNumber: 1, currentPhase: 'main1' });
    const until = windowExpiry(opened, 'ai3', 'endOfNextTurn');
    expect(until).toBe(7);
    const exiled = card('ai3_imp', 'Impulse', { typeLine: 'Instant', castPermission: { by: 'ai3', expiresAfterTurn: until, sourceName: 'Light Up the Stage' } });
    let s = eliminated({ ...opened, currentPhase: 'end', ai3Exile: [exiled] }, 'ai2');
    // the wrap skips ai2: ai → ai3 (ordinal 7) — the window is still open on ai3's own turn
    s = progressPhase(s);
    expect(s.activePlayer).toBe('ai3');
    expect(turnOrdinal(s)).toBe(7);
    expect(permissionLapsed(s.ai3Exile[0].castPermission, s)).toBe(false);
    expect(s.ai3Exile[0].castPermission).toBeDefined();
    // the wrap into player's turn (ordinal 8) closes it, with the log line
    s = progressPhase({ ...s, currentPhase: 'end' });
    expect(s.activePlayer).toBe('player');
    expect(turnOrdinal(s)).toBe(8);
    expect(s.ai3Exile[0].castPermission).toBeUndefined();
    expect(s.logHistory.some(l => /"Impulse" can no longer be played from exile — Light Up the Stage's window has closed/.test(l))).toBe(true);
  });

  it('turnKeyOf and endStepKeyOf are positional, unique per turn in a pod, and the same from every chair', () => {
    const atEnd = (activePlayer) => fourSeat({ currentPhase: 'end', activePlayer, turnNumber: 1 });
    // ai's and ai2's end steps of one round used to read alike from ai3's chair (`1:1:opp`)
    expect(endStepKeyOf(atEnd('ai'), 'ai3')).toBe('5:1');
    expect(endStepKeyOf(atEnd('ai2'), 'ai3')).toBe('6:1');
    // the owner argument is ignored — the step is named by its position
    expect(endStepKeyOf(atEnd('ai2'), 'ai2')).toBe(endStepKeyOf(atEnd('ai2'), 'player'));
    expect(endStepKeyOf({ ...atEnd('ai2'), endStepOrdinal: 2 }, 'ai2')).toBe('6:2');
    expect(endStepKeyOf(fourSeat({ currentPhase: 'main1' }), 'player')).toBeNull();
    expect(turnKeyOf(atEnd('ai3'))).toBe('7');
    // seat-invariant under the transposition: the mirror swaps activePlayer and turnOrder together
    const mirrored = mirrorState(atEnd('ai'));
    expect(mirrored.activePlayer).toBe('player');
    expect(mirrored.turnOrder).toEqual(['ai', 'player', 'ai2', 'ai3']);
    expect(endStepKeyOf(mirrored, 'ai3')).toBe('5:1');
    expect(turnKeyOf(mirrored)).toBe(turnKeyOf(atEnd('ai')));
  });

  it('a seatless two-seat state keeps the pre-series spellings byte for byte, and the relative end-step key survives the mirror', () => {
    // No `turnOrder`: every two-seat game, save, scenario and fixture. The
    // end-step key is the 0.8.4 `${turnNumber}:${ordinal}:own|opp` and the
    // once-per-turn key the 0.7.20 `${turnNumber}:${activePlayer}`.
    const two = twoSeat({ currentPhase: 'end', turnNumber: 4 });
    expect(endStepKeyOf(two, 'player')).toBe('4:1:own');
    expect(endStepKeyOf(two, 'ai')).toBe('4:1:opp');
    expect(endStepKeyOf({ ...two, endStepOrdinal: 2 }, 'player')).toBe('4:2:own');
    expect(turnKeyOf(twoSeat({ turnNumber: 4, activePlayer: 'ai' }))).toBe('4:ai');
    expect(turnKeyOf(twoSeat({ turnNumber: 4, activePlayer: 'player' }))).toBe('4:player');
    // the relative key reads the same from the mirrored chair (the mirror
    // swaps activePlayer and owner together) — the bare ordinal would not:
    // the mirror cannot rotate a seating it is not given, so the view's
    // ordinal is one ahead, as it always has been for the impulse windows
    const view = mirrorState(two);
    expect(view.activePlayer).toBe('ai');
    expect('turnOrder' in view).toBe(false);
    expect(endStepKeyOf(view, 'ai')).toBe(endStepKeyOf(two, 'player'));
    expect(endStepKeyOf(view, 'player')).toBe(endStepKeyOf(two, 'ai'));
    expect(turnOrdinal(view)).toBe(turnOrdinal(two) + 1);
    // a two-seat state that CARRIES its seating is positional, and invariant
    const seated = twoSeat({ currentPhase: 'end', turnNumber: 4, turnOrder: ['player', 'ai'] });
    expect(endStepKeyOf(seated, 'player')).toBe('8:1');
    expect(endStepKeyOf(seated, 'ai')).toBe('8:1');
    expect(endStepKeyOf(mirrorState(seated), 'ai')).toBe('8:1');
    expect(turnKeyOf(seated)).toBe('8');
    expect(turnKeyOf(mirrorState(seated))).toBe('8');
    expect(turnOrdinal(mirrorState(seated))).toBe(turnOrdinal(seated));
  });
});

// ---------------------------------------------------------------------------

describe('2A — the untap step, the sweeps and the identity guards', () => {
  it("untaps a Bender's Waterskin on EVERY other live seat's field at ai2's untap step, and the departed seat's is left alone", () => {
    const s = eliminated(fourSeat({
      currentPhase: 'end', activePlayer: 'ai', priorityPlayer: 'ai',
      playerBattlefield: [waterskin('player'), card('player_rock', 'Mind Stone', { typeLine: 'Artifact', rulesText: '{T}: Add {C}.', tapped: true })],
      aiBattlefield: [waterskin('ai')],
      ai2Battlefield: [waterskin('ai2')],
      ai3Battlefield: [waterskin('ai3')]
    }), 'ai3');
    const next = progressPhase(s); // ai2's untap step (ai3 has left)
    expect(next).toMatchObject({ currentPhase: 'untap', activePlayer: 'ai2' });
    expect(next.playerBattlefield.map(c => [c.name, c.tapped])).toEqual([["Bender's Waterskin", false], ['Mind Stone', true]]);
    expect(next.aiBattlefield[0].tapped).toBe(false);
    expect(next.ai2Battlefield[0].tapped).toBe(false); // the active seat's own untap
    expect(next.ai3Battlefield[0].tapped).toBe(true);  // not a player any more
    expect(next.ai2ManaPool).toEqual(createEmptyManaPool());
    expect(next.logHistory).toContain('System: Completed the untap step for AI2 and cleared mana pool.');
  });

  it('two seats: the Waterskin on the other side untaps, exactly as before', () => {
    const s = twoSeat({ currentPhase: 'end', aiBattlefield: [waterskin('ai')] });
    const next = progressPhase(progressPhase(s)); // ai's untap, then upkeep — wait for player's untap below
    expect(next.currentPhase).toBe('upkeep');
    const back = progressPhase({ ...next, currentPhase: 'end', aiBattlefield: [waterskin('ai')] }); // player's untap step
    expect(back.activePlayer).toBe('player');
    expect(back.aiBattlefield[0].tapped).toBe(false);
  });

  it('the end-of-turn sweep keeps an untouched pile\'s array identity, and rebuilds one that carried residue', () => {
    const quiet = [card('ai2_bear', 'Bear')];
    const quietGrave = [card('ai2_dead', 'Dead Bear')];
    const buffed = [card('ai3_bear', 'Bear', { power: 4, originalPower: '2', tempPower: 2 })];
    const s = fourSeat({ currentPhase: 'end', priorityPlayer: 'player', ai2Battlefield: quiet, ai2Graveyard: quietGrave, ai3Battlefield: buffed });
    const next = progressPhase(s);
    expect(next.ai2Battlefield).toBe(quiet);
    expect(next.ai2Graveyard).toBe(quietGrave);
    expect(next.ai3Battlefield).not.toBe(buffed);
    expect(next.ai3Battlefield[0]).toMatchObject({ power: '2' });
    expect(next.ai3Battlefield[0].tempPower).toBeUndefined();
    // the every-step pool strip keeps an untagged field too
    const mid = progressPhase(fourSeat({ currentPhase: 'main1', ai2Battlefield: quiet }));
    expect(mid.currentPhase).toBe('beginCombat');
    const main2 = progressPhase({ ...mid, currentPhase: 'endCombat', ai2Battlefield: quiet });
    expect(main2.ai2Battlefield).toBe(quiet);
    SEATS.forEach(seat => expect(main2[`${seat}ManaPool`]).toEqual(createEmptyManaPool()));
  });

  it('two seats: the wrap still strips residue from both battlefields and every zone at rest', () => {
    const s = twoSeat({
      currentPhase: 'end',
      playerBattlefield: [card('player_bear', 'Bear', { power: 4, originalPower: '2', tempGrants: ['flying'], flying: true })],
      aiGraveyard: [card('ai_dead', 'Dead Bear', { power: 6, originalPower: '2' })]
    });
    const next = progressPhase(s);
    expect(next.playerBattlefield[0]).toMatchObject({ power: '2' });
    expect(next.playerBattlefield[0].flying).toBeUndefined();
    expect(next.aiGraveyard[0]).toMatchObject({ power: '2' });
    expect(next.aiGraveyard[0].originalPower).toBeUndefined();
    expect(next).toMatchObject({ activePlayer: 'ai', turnNumber: 1, currentPhase: 'untap' });
  });

  it('the wrap seeds every seat\'s per-turn trackers and resets spellStopsThisTurn; a step inside the turn keeps them', () => {
    const s = fourSeat({ currentPhase: 'end', priorityPlayer: 'player', spellStopsThisTurn: 3, spellStopIds: ['ai2_a', 'ai3_b'], lifeLostThisTurn: { player: 5, ai3: 2 } });
    const inside = progressPhase({ ...s, currentPhase: 'main1' });
    expect(inside.spellStopsThisTurn).toBe(3);
    // 4D fourth fix pass — the ids the count counted are half of one record
    // and are cleared in the same breath; a stale id would hand the next turn
    // a free stop it never paid for.
    expect(inside.spellStopIds).toEqual(['ai2_a', 'ai3_b']);
    expect(inside.lifeLostThisTurn).toEqual({ player: 5, ai3: 2 });
    const next = progressPhase(s);
    expect(next.spellStopsThisTurn).toBe(0);
    expect(next.spellStopIds).toEqual([]);
    expect(next.lifeLostThisTurn).toEqual({ player: 0, ai: 0, ai2: 0, ai3: 0 });
    expect(next.damageToPlayersThisTurn).toEqual({ player: 0, ai: 0, ai2: 0, ai3: 0 });
    expect(next.spellsCastThisTurn).toEqual({
      player: { all: 0, noncreature: 0 }, ai: { all: 0, noncreature: 0 }, ai2: { all: 0, noncreature: 0 }, ai3: { all: 0, noncreature: 0 }
    });
    // two seats: the two entries, as always — and the counter is never
    // minted by the wrap (a two-seat save keeps its key set); one the table
    // minted on an increment is reset like any other
    const two = progressPhase(twoSeat({ currentPhase: 'end' }));
    expect(two.lifeLostThisTurn).toEqual({ player: 0, ai: 0 });
    expect(two.spellsCastThisTurn).toEqual({ player: { all: 0, noncreature: 0 }, ai: { all: 0, noncreature: 0 } });
    expect('spellStopsThisTurn' in two).toBe(false);
    expect('spellStopIds' in two).toBe(false);
    const minted = progressPhase(twoSeat({ currentPhase: 'end', spellStopsThisTurn: 2, spellStopIds: ['ai_a'] }));
    expect([minted.spellStopsThisTurn, minted.spellStopIds]).toEqual([0, []]);
  });

  it('beginCombat resets every seat\'s field, including the stored defender of an attack and a proposal', () => {
    const s = fourSeat({
      currentPhase: 'main1',
      playerBattlefield: [card('player_bear', 'Bear', { attacking: true, attackingPlayer: 'ai2', proposedAttack: true, proposedDefender: 'ai3', blockedBy: ['ai2_x'] })],
      ai2Battlefield: [card('ai2_x', 'Blocker', { blocking: 'player_bear' })],
      blocksDeclaredBy: { ai2: true }, blocksDeclared: true, attackersDeclared: true
    });
    const next = progressPhase(s);
    expect(next.currentPhase).toBe('beginCombat');
    expect(next.playerBattlefield[0]).toMatchObject({ attacking: false, proposedAttack: false, blocking: null, blockedBy: [] });
    expect(next.playerBattlefield[0].attackingPlayer).toBeUndefined();
    expect(next.playerBattlefield[0].proposedDefender).toBeUndefined();
    expect(next.ai2Battlefield[0].blocking).toBeNull();
    expect(next).toMatchObject({ attackersDeclared: false, blocksDeclared: false, blocksDeclaredBy: {} });
    expect('attackingPlayer' in next.playerBattlefield[0]).toBe(false);
    expect('proposedDefender' in next.playerBattlefield[0]).toBe(false);
    // a two-seat state never gains the per-defender record, and a two-seat
    // card gains no key: the reset's key set is exactly the pre-series one
    // (`proposedWalkerId: undefined` included — it always wrote that)
    const plain = progressPhase(twoSeat({ currentPhase: 'main1', playerBattlefield: [card('player_bear', 'Bear')] }));
    expect('blocksDeclaredBy' in plain).toBe(false);
    expect(Object.keys(plain.playerBattlefield[0]).sort()).toEqual(
      [...Object.keys(card('player_bear', 'Bear')), 'attacking', 'proposedAttack', 'proposedWalkerId', 'blocking', 'blockedBy'].sort());
  });

  it('drawCards and moveCardBetweenZones reach a third seat\'s zones', () => {
    const s = fourSeat({
      ai2Library: [card('ai2_l1', 'One'), card('ai2_l2', 'Two'), card('ai2_l3', 'Three')],
      ai3Battlefield: [card('ai3_bear', 'Bear', { tapped: true, counters: 2 })]
    });
    const drew = drawCards(s, 'ai2', 2);
    expect(drew.ai2Hand.map(c => c.name)).toEqual(['One', 'Two']);
    expect(drew.ai2Library.map(c => c.name)).toEqual(['Three']);
    expect(drew.ai2DeckedOut).toBe(false);
    expect(drew.logHistory.at(-1)).toBe('AI2 draws 2 cards.');
    const decked = drawCards(s, 'ai3', 1);
    expect(decked.ai3DeckedOut).toBe(true);
    expect(decked.logHistory.at(-1)).toMatch(/^System: AI3 attempts to draw from an empty library/);
    const moved = moveCardBetweenZones(s, 'ai3_bear', 'battlefield', 'graveyard', 'ai3');
    expect(moved.ai3Battlefield).toEqual([]);
    expect(moved.ai3Graveyard).toEqual([expect.objectContaining({ instanceId: 'ai3_bear', tapped: false, counters: 0, summoningSickness: true })]);
  });

  it('a capitalised side token reads as the player\'s seat and an unknown token as the AI\'s — the seat vocabulary\'s reading, pinned', () => {
    // 2A replaced `side === 'player' ? 'playerX' : 'aiX'` in `drawCards` and
    // `moveCardBetweenZones` with `zoneKey(asSeat(side, 'ai'), 'X')` — the
    // plan's one sanctioned pattern (§3). The old ternary routed a
    // capitalised 'Player' to the AI's zones; `asSeat` reads it as the
    // player's, the way every other reader of the legacy tokens does. No
    // caller passes a capitalised token to either helper — this pin makes the
    // reading a decision rather than an accident. An unknown token keeps the
    // AI bias the ternary had.
    const s = fourSeat({
      playerLibrary: [card('player_l1', 'Mine')], aiLibrary: [card('ai_l1', 'Theirs')],
      playerBattlefield: [card('player_bear', 'Bear')]
    });
    expect(drawCards(s, 'Player', 1).playerHand.map(c => c.name)).toEqual(['Mine']);
    expect(drawCards(s, 'PLAYER', 1).playerHand.map(c => c.name)).toEqual(['Mine']);
    expect(drawCards(s, 'AI', 1).aiHand.map(c => c.name)).toEqual(['Theirs']);
    expect(drawCards(s, 'bogus', 1).aiHand.map(c => c.name)).toEqual(['Theirs']);
    const moved = moveCardBetweenZones(s, 'player_bear', 'battlefield', 'graveyard', 'Player');
    expect(moved.playerBattlefield).toEqual([]);
    expect(moved.playerGraveyard.map(c => c.instanceId)).toEqual(['player_bear']);
    // lowercase ids, the callers' spelling, unchanged
    expect(moveCardBetweenZones(s, 'player_bear', 'battlefield', 'graveyard', 'player')).toEqual(moved);
  });
});

// ---------------------------------------------------------------------------

describe('2A — initializeGameFromSeats: a game seated from a pod', () => {
  const deck = (prefix, n = 40) => Array.from({ length: n }, (_, i) => ({
    name: `${prefix} Card ${i}`, typeLine: 'Creature — Bear', manaCost: '{1}{G}', cmc: 2, power: '2', toughness: '2', rulesText: '', imageUrl: ''
  }));
  const commander = (name) => ({ name, typeLine: 'Legendary Creature — Elf', manaCost: '{2}{G}', cmc: 3, rulesText: '' });
  const podOf = (over = {}) => ({
    seats: [
      { id: 'player', kind: 'human', personaId: null, deck: [...deck('P'), commander('Kefka')], commander: commander('Kefka'), startingLife: 40 },
      { id: 'ai', kind: 'ai', personaId: 'jace', deck: deck('A'), commander: commander('Atraxa'), startingLife: 40 },
      { id: 'ai2', kind: 'ai', personaId: 'liliana', deck: deck('B'), commander: commander('Meren'), startingLife: 30 },
      { id: 'ai3', kind: 'ai', personaId: 'chandra', deck: deck('C'), commander: commander('Krenko') }
    ],
    ...over
  });
  const PER_SEAT = ['Library', 'Hand', 'Battlefield', 'Graveyard', 'Exile', 'CommandZone', 'Life', 'ManaPool', 'PhasedOut', 'DeckedOut', 'MulliganCount', 'MulliganState'];

  it('four seats: four of every per-seat key, four records, the seating, seven cards each, ids by seat, every seat deciding', () => {
    const s = initializeGameFromSeats({ pod: podOf(), opponentId: 'jace' });
    SEATS.forEach(seat => PER_SEAT.forEach(suffix => expect(s, `${seat}${suffix}`).toHaveProperty(`${seat}${suffix}`)));
    expect(s.turnOrder).toEqual(SEATS);
    expect(s.activePlayer).toBe('player');
    expect(s.seats).toEqual({
      player: { kind: 'human', personaId: null }, ai: { kind: 'ai', personaId: 'jace' },
      ai2: { kind: 'ai', personaId: 'liliana' }, ai3: { kind: 'ai', personaId: 'chandra' }
    });
    SEATS.forEach(seat => {
      expect(s[`${seat}Hand`]).toHaveLength(7);
      expect(s[`${seat}Library`]).toHaveLength(33);
      expect([...s[`${seat}Hand`], ...s[`${seat}Library`]].every(c => c.instanceId.startsWith(`${seat}_`) && c.owner === seat)).toBe(true);
      expect(s[`${seat}CommandZone`].commander.instanceId.startsWith(`${seat}_cmd_`)).toBe(true);
      expect(s[`${seat}CommandZone`]).toMatchObject({ taxCount: 0, inZone: true, commander: { owner: seat, isCommander: true } });
      expect(s[`${seat}MulliganState`]).toBe('deciding');
      expect(s[`${seat}MulliganCount`]).toBe(0);
      expect(s[`${seat}DeckedOut`]).toBe(false);
      expect(s[`${seat}ManaPool`]).toEqual(createEmptyManaPool());
    });
    // the commander is not in its library
    expect(s.playerLibrary.concat(s.playerHand).some(c => c.name === 'Kefka')).toBe(false);
    // ai2's ids never read as ai's
    expect(s.ai2Library.every(c => !c.instanceId.startsWith('ai_'))).toBe(true);
    expect(s.ai2CommandZone.commander.instanceId).toMatch(/^ai2_cmd_/);
    // life per seat, 40 by default
    expect([s.playerLife, s.aiLife, s.ai2Life, s.ai3Life]).toEqual([40, 40, 30, 40]);
    // the four side-keyed maps per seat, the pod's counters, the mulligan phase
    expect(Object.keys(s.commanderDamage)).toEqual(SEATS);
    expect(s.lifeLostThisTurn).toEqual({ player: 0, ai: 0, ai2: 0, ai3: 0 });
    expect(s.damageToPlayersThisTurn).toEqual({ player: 0, ai: 0, ai2: 0, ai3: 0 });
    expect(Object.keys(s.spellsCastThisTurn)).toEqual(SEATS);
    expect(s).toMatchObject({ spellStopsThisTurn: 0, eliminationSweeps: 0, mulliganPhase: true, priorityPlayer: null, passedInSuccession: 0, turnNumber: 1, currentPhase: 'untap', opponentId: 'jace' });
    expect(s.logHistory).toEqual([
      'Game Started!',
      'Player designated Commander: Kefka',
      'AI designated Commander: Atraxa',
      'AI2 designated Commander: Meren',
      'AI3 designated Commander: Krenko',
      'All players draw 7 cards.'
    ]);
  });

  it('firstSeat rotates the seating so the first seat leads; opponentId falls back to the ai seat\'s persona', () => {
    const s = initializeGameFromSeats({ pod: podOf({ firstSeat: 'ai2' }) });
    expect(s.turnOrder).toEqual(['ai2', 'ai3', 'player', 'ai']);
    expect(s.activePlayer).toBe('ai2');
    expect(s.opponentId).toBe('jace');
    // an unknown firstSeat: the list's first seat leads
    expect(initializeGameFromSeats({ pod: podOf({ firstSeat: 'ai9' }) }).turnOrder).toEqual(SEATS);
    // the pod must seat the two default seats
    expect(() => initializeGameFromSeats({ pod: { seats: podOf().seats.filter(e => e.id !== 'ai') } })).toThrow(/must seat "player" and "ai"/);
  });

  it('the first seat of a four-seat table draws on turn 1 (CR 103.8c — nobody skips in a multiplayer game)', () => {
    let s = { ...initializeGameFromSeats({ pod: podOf({ firstSeat: 'ai2' }) }), mulliganPhase: false };
    expect(s.ai2Hand).toHaveLength(7);
    s = progressPhase(s); // untap → upkeep
    expect(s).toMatchObject({ currentPhase: 'upkeep', activePlayer: 'ai2', priorityPlayer: 'ai2' });
    s = progressPhase(s); // upkeep → draw
    expect(s.currentPhase).toBe('draw');
    expect(s.ai2Hand).toHaveLength(8);
    expect(s.pendingTurnDrawEvent).toBe('ai2');
    expect(s.logHistory.at(-1)).toBe('AI2 draws a card.');
    // and the round counter never ticks mid-round: ai2 → ai3 → player → ai stay turn 1
    let t = s;
    const turns = [];
    for (let i = 0; i < 3; i += 1) { t = progressPhase({ ...t, currentPhase: 'end' }); turns.push([t.activePlayer, t.turnNumber]); }
    expect(turns).toEqual([['ai3', 1], ['player', 1], ['ai', 1]]);
  });

  describe('the positional initializeGame is the two-seat pod, byte for byte', () => {
    // The pre-step `initializeGame`, verbatim, so the pin is against what the
    // function USED to return and not against a description of it. Ids are
    // minted through the module's own `generateInstanceId`, whose counter
    // cannot be reset, so both outputs are compared with every instance id
    // reduced to its prefix; Math.random and the clock are pinned so the
    // shuffles and the id suffixes agree.
    const legacyInitializeGame = (playerDeckList, aiDeckList, playerCommanderCard, aiCommanderCard, options = {}) => {
      const playerStartLife = Math.max(1, parseInt(options.startingLife?.player, 10) || 40);
      const aiStartLife = Math.max(1, parseInt(options.startingLife?.ai, 10) || 40);
      const logMessages = [];
      const prepareLibrary = (deckList, ownerPrefix) => deckList
        .filter(c => {
          if (playerCommanderCard && ownerPrefix === 'player' && c.name === playerCommanderCard.name) return false;
          if (aiCommanderCard && ownerPrefix === 'ai' && c.name === aiCommanderCard.name) return false;
          return true;
        })
        .map(c => ({ ...c, instanceId: generateInstanceId(ownerPrefix), owner: ownerPrefix, tapped: false, counters: 0, summoningSickness: true }));
      let playerLib = shuffle(prepareLibrary(playerDeckList, 'player'));
      let aiLib = shuffle(prepareLibrary(aiDeckList, 'ai'));
      const playerHand = playerLib.slice(0, 7);
      playerLib = playerLib.slice(7);
      const aiHand = aiLib.slice(0, 7);
      aiLib = aiLib.slice(7);
      logMessages.push('Game Started!');
      if (playerCommanderCard) logMessages.push(`Player designated Commander: ${playerCommanderCard.name}`);
      if (aiCommanderCard) logMessages.push(`AI designated Commander: ${aiCommanderCard.name}`);
      logMessages.push('Both players draw 7 cards.');
      const playerCmdInstance = playerCommanderCard ? { ...playerCommanderCard, instanceId: generateInstanceId('player_cmd'), owner: 'player', isCommander: true, tapped: false, counters: 0, summoningSickness: true } : null;
      const aiCmdInstance = aiCommanderCard ? { ...aiCommanderCard, instanceId: generateInstanceId('ai_cmd'), owner: 'ai', isCommander: true, tapped: false, counters: 0, summoningSickness: true } : null;
      const seats = {
        player: options.seats?.player?.kind === 'ai' ? { kind: 'ai', personaId: options.seats.player.personaId || null } : { kind: 'human', personaId: null },
        ai: { kind: 'ai', personaId: options.seats?.ai?.personaId || options.opponentId || null }
      };
      return {
        playerLibrary: playerLib, playerHand, playerBattlefield: [], playerGraveyard: [], playerExile: [],
        playerCommandZone: { commander: playerCmdInstance, taxCount: 0, inZone: true },
        playerLife: playerStartLife, playerManaPool: createEmptyManaPool(),
        aiLibrary: aiLib, aiHand, aiBattlefield: [], aiGraveyard: [], aiExile: [],
        aiCommandZone: { commander: aiCmdInstance, taxCount: 0, inZone: true },
        aiLife: aiStartLife, aiManaPool: createEmptyManaPool(),
        playerPhasedOut: [], aiPhasedOut: [], playerProtection: {},
        stack: [], monarch: null, currentPhase: 'untap', activePlayer: 'player', priorityPlayer: null, passedInSuccession: 0,
        turnNumber: 1, hasPlayedLandThisTurn: false, landsPlayedThisTurn: 0,
        spellsCastThisTurn: { player: { all: 0, noncreature: 0 }, ai: { all: 0, noncreature: 0 } },
        lifeLostThisTurn: { player: 0, ai: 0 }, lifeGainedThisTurn: { player: 0, ai: 0 }, damageToPlayersThisTurn: { player: 0, ai: 0 },
        // EDHREC — the turn's tokens and attackers (Idol of Oblivion, Minas Tirith), seeded beside the trackers above.
        tokensCreatedThisTurn: { player: 0, ai: 0 }, attackedWithThisTurn: { player: 0, ai: 0 },
        commanderDamage: { player: {}, ai: {} }, playerDeckedOut: false, aiDeckedOut: false, gameOver: null,
        opponentId: options.opponentId || 'jace', seats, mulliganPhase: true,
        playerMulliganCount: 0, aiMulliganCount: 0, playerMulliganState: 'deciding', aiMulliganState: 'deciding',
        logHistory: logMessages
      };
    };

    const withPrefixIds = (node) => {
      if (Array.isArray(node)) return node.map(withPrefixIds);
      if (node && typeof node === 'object') {
        return Object.fromEntries(Object.entries(node).map(([k, v]) =>
          [k, k === 'instanceId' && typeof v === 'string' ? v.replace(/_[0-9a-z]+_[0-9a-z]*$/, '') : withPrefixIds(v)]));
      }
      return node;
    };

    afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

    const pinned = (args) => {
      vi.spyOn(Math, 'random').mockReturnValue(0);
      vi.useFakeTimers({ now: 1_700_000_000_000 });
      const before = withPrefixIds(legacyInitializeGame(...args));
      // EDHREC cluster 144 — the one key the seated path adds: each seat's
      // opening life ("your starting life total"), checked on its own below.
      // 0.101.0 — and the two-player game's opening rules, which the old
      // setup did not have (engine/twoPlayerOpening.js).
      const { startingLife, twoPlayerOpening, ...after } = withPrefixIds(initializeGame(...args));
      expect(twoPlayerOpening).toBe(true);
      return { before, after, startingLife };
    };

    it('with commanders, personas and starting life: the same key set, in the same order, with the same values', () => {
      const { before, after, startingLife } = pinned([
        [...deck('P', 20), commander('Kefka')], [...deck('A', 20), commander('Atraxa')], commander('Kefka'), commander('Atraxa'),
        { startingLife: { player: 30, ai: 50 }, opponentId: 'liliana', seats: { player: { kind: 'ai', personaId: 'vraska' }, ai: { kind: 'ai', personaId: 'liliana' } } }
      ]);
      expect(startingLife).toEqual({ player: 30, ai: 50 });
      expect(Object.keys(after)).toEqual(Object.keys(before));
      expect(after).toEqual(before);
      expect(after.seats).toEqual({ player: { kind: 'ai', personaId: 'vraska' }, ai: { kind: 'ai', personaId: 'liliana' } });
      expect(after.playerCommandZone.commander.instanceId).toBe('player_cmd');
      expect(after.aiCommandZone.commander.instanceId).toBe('ai_cmd');
      expect(after.logHistory).toEqual(['Game Started!', 'Player designated Commander: Kefka', 'AI designated Commander: Atraxa', 'Both players draw 7 cards.']);
    });

    it('with nothing but decks: no turnOrder, no counters, the two-seat opening lines, jace by default', () => {
      const { before, after } = pinned([deck('P', 12), deck('A', 12), null, null]);
      expect(Object.keys(after)).toEqual(Object.keys(before));
      expect(after).toEqual(before);
      expect('turnOrder' in after).toBe(false);
      expect('spellStopsThisTurn' in after).toBe(false);
      expect('eliminationSweeps' in after).toBe(false);
      expect(after.opponentId).toBe('jace');
      expect(after.seats).toEqual({ player: { kind: 'human', personaId: null }, ai: { kind: 'ai', personaId: null } });
      expect(after.logHistory).toEqual(['Game Started!', 'Both players draw 7 cards.']);
    });

    it('the ai seat\'s persona with NO opponentId: the adapter keeps jace, byte for byte (the verifier\'s corner)', () => {
      // The pre-series `initializeGame` wrote `options.opponentId || 'jace'`
      // and never read the seat records for it. The pod's persona fallback is
      // therefore gated on three seats or more, so the adapter is
      // byte-identical for EVERY input — including this one, which the app
      // never sends (HomeScreen always passes `opponentId` = the ai seat's
      // persona) and the two pins above did not cover.
      const { before, after } = pinned([deck('P', 12), deck('A', 12), null, null, { seats: { ai: { personaId: 'liliana' } } }]);
      expect(Object.keys(after)).toEqual(Object.keys(before));
      expect(after).toEqual(before);
      expect(after.opponentId).toBe('jace');
      expect(after.seats).toEqual({ player: { kind: 'human', personaId: null }, ai: { kind: 'ai', personaId: 'liliana' } });
    });

    it('the AI-in-the-human-seat harness with NO opponentId: jace as well, byte for byte', () => {
      const { before, after } = pinned([deck('P', 12), deck('A', 12), null, null,
        { seats: { player: { kind: 'ai', personaId: 'vraska' }, ai: { kind: 'ai', personaId: 'liliana' } } }]);
      expect(after).toEqual(before);
      expect(after.opponentId).toBe('jace');
      expect(after.seats).toEqual({ player: { kind: 'ai', personaId: 'vraska' }, ai: { kind: 'ai', personaId: 'liliana' } });
    });

    it('the persona fallback is the POD\'s: a two-seat pod led by ai keeps jace, a pod of four takes the ai seat\'s persona, an explicit opponentId wins', () => {
      const withLiliana = (seats) => seats.map(e => (e.id === 'ai' ? { ...e, personaId: 'liliana' } : e));
      const twoLedByAi = initializeGameFromSeats({ pod: { seats: withLiliana(podOf().seats.slice(0, 2)), firstSeat: 'ai' } });
      expect(twoLedByAi.opponentId).toBe('jace');
      expect(twoLedByAi.seats.ai.personaId).toBe('liliana');
      const four = initializeGameFromSeats({ pod: { seats: withLiliana(podOf().seats) } });
      expect(four.opponentId).toBe('liliana');
      expect(initializeGameFromSeats({ pod: { seats: withLiliana(podOf().seats) }, opponentId: 'chandra' }).opponentId).toBe('chandra');
    });

    it('a two-seat pod led by ai carries its rotated seating — the one two-seat shape that needs turnOrder', () => {
      const s = initializeGameFromSeats({ pod: { seats: podOf().seats.slice(0, 2), firstSeat: 'ai' }, opponentId: 'jace' });
      expect(s.turnOrder).toEqual(['ai', 'player']);
      expect(s.activePlayer).toBe('ai');
      expect('spellStopsThisTurn' in s).toBe(false);
      expect(s.logHistory.at(-1)).toBe('Both players draw 7 cards.');
      // led by player it is the default seating and carries none
      const led = initializeGameFromSeats({ pod: { seats: podOf().seats.slice(0, 2), firstSeat: 'player' }, opponentId: 'jace' });
      expect('turnOrder' in led).toBe(false);
      expect(DEFAULT_ORDER).toEqual(['player', 'ai']);
    });
  });
});
