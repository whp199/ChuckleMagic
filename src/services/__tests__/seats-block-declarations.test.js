// 4A (fix pass) — WHO HAS DECLARED BLOCKERS, and when the aggregate flips
// (four-seat series, wave 4; plan §6.3, CR 509.1a / 101.4b, §0.4 R16).
//
// `blockWindowOf` answers "whose window is open"; `recordBlocksDeclared` is
// its dual — one seat's declaration written down, the aggregate recomputed.
// The first cut of 4A shipped the reader without the second writer: an AI
// seat's window closed through `handleAiDeclareBlockers`, the HUMAN's closed
// through nothing at all, so a pod in which the human was one of the attacked
// seats parked `pendingSeat` on the human's own seat forever and disabled the
// only button that advances combat. Tabletop has no DOM runner, so the pair
// is pinned here on APPLIED STATE — a third seat acting, an eliminated seat,
// the human's chair played by an AI — with the two-seat regression beside
// every four-seat case: the value the two-seat game gets is the value the
// single inline exit wrote before the step.

import { describe, it, expect } from 'vitest';
import { blockWindowOf, classicBlockerSeat, recordBlocksDeclared } from '../tableSeats';

const SEATS = ['player', 'ai', 'ai2', 'ai3'];
const card = (seat, id, name, over = {}) => ({
  instanceId: `${seat}_${id}`, owner: seat, name, typeLine: 'Creature — Bear',
  rulesText: '', keywords: [], power: '2', toughness: '2', counters: 0, tapped: false, ...over
});
const attacking = (c, defender) => ({ ...c, attacking: true, tapped: true, ...(defender ? { attackingPlayer: defender } : {}) });

const table = (seats, over = {}) => {
  const s = {
    turnOrder: seats,
    seats: seats.reduce((acc, seat) => ({
      ...acc,
      [seat]: seat === 'player' ? { kind: 'human', personaId: null } : { kind: 'ai', personaId: 'jace' }
    }), {}),
    stack: [], logHistory: [], turnNumber: 5, currentPhase: 'declareBlockers',
    activePlayer: seats[0], priorityPlayer: seats[0], attackersDeclared: true
  };
  seats.forEach(seat => {
    s[`${seat}Battlefield`] = [];
    s[`${seat}Life`] = 40;
  });
  return { ...s, ...over };
};

const fourSeats = (over = {}) => table(SEATS, over);
const twoSeats = (over = {}) => table(['player', 'ai'], over);

/** Apply a declaration the way the two handlers do: spread the two fields. */
const declare = (state, seat) => ({ ...state, ...recordBlocksDeclared(state, seat) });

const eliminate = (state, seat) => ({
  ...state,
  seats: { ...state.seats, [seat]: { ...state.seats[seat], eliminated: { reason: 'life', turn: 5, sweep: 1 } } }
});

describe('4A — the human declares blockers too (CR 509.1a / 101.4b, §0.4 R16)', () => {
  // ai2 swings at ai3 and at the human. APNAP from the attacker: ai3 first,
  // then the human, then ai (which nothing is aimed at).
  const podCombat = (over = {}) => fourSeats({
    activePlayer: 'ai2', priorityPlayer: 'ai2',
    ai2Battlefield: [
      attacking(card('ai2', 'a1', 'Grizzly Bears'), 'ai3'),
      attacking(card('ai2', 'a2', 'Deathrite Shaman'), 'player')
    ],
    playerBattlefield: [card('player', 'w1', 'Wall of Omens')],
    ai3Battlefield: [card('ai3', 'e1', 'Llanowar Elves')],
    ...over
  });

  it('the windows close in APNAP order with the human at its own position, and the aggregate flips on the last one', () => {
    const open = podCombat();
    expect(blockWindowOf(open).attacked).toEqual(['ai3', 'player']);
    expect(blockWindowOf(open).pendingSeat).toBe('ai3');
    expect(blockWindowOf(open).humanInvolved).toBe(true);

    // ai3 declares (the AI path, `handleAiDeclareBlockers`).
    const afterAi3 = declare(open, 'ai3');
    expect(afterAi3.blocksDeclared).toBe(false);
    expect(afterAi3.blocksDeclaredBy).toEqual({ ai3: true });
    expect(blockWindowOf(afterAi3).pendingSeat).toBe('player');

    // The human declares (the "Confirm Blocks" press). THIS is the writer the
    // first cut of the step left out; without it `pendingSeat` stays 'player'
    // and `blocksDeclared` never becomes true.
    const afterHuman = declare(afterAi3, 'player');
    expect(afterHuman.blocksDeclared).toBe(true);
    expect(afterHuman.blocksDeclaredBy).toEqual({ ai3: true, player: true });
    expect(blockWindowOf(afterHuman).pendingSeat).toBeNull();
  });

  it('the human first when APNAP puts it first, and a seat nothing is aimed at never gates the aggregate', () => {
    // ai attacks: APNAP from ai is ai2, ai3, player — ai2 and the human are hit.
    const open = fourSeats({
      activePlayer: 'ai', priorityPlayer: 'ai',
      aiBattlefield: [attacking(card('ai', 'a1', 'Bear'), 'ai2'), attacking(card('ai', 'a2', 'Bear'), 'player')]
    });
    expect(blockWindowOf(open).attacked).toEqual(['ai2', 'player']);
    const done = declare(declare(open, 'ai2'), 'player');
    expect(done.blocksDeclared).toBe(true);
    // ai3 was never attacked, never declared, and never held the window up.
    expect(done.blocksDeclaredBy.ai3).toBeUndefined();
    expect(blockWindowOf(done).pendingSeat).toBeNull();
  });

  it('a seat that leaves the game mid-combat stops gating: the human alone closes the window', () => {
    const open = podCombat();
    const gone = eliminate(open, 'ai3');
    expect(blockWindowOf(gone).attacked).toEqual(['player']);
    const done = declare(gone, 'player');
    expect(done.blocksDeclared).toBe(true);
    expect(blockWindowOf(done).pendingSeat).toBeNull();
  });

  it('the human chair played by an AI is stamped by the same call, and other seats keep their flags', () => {
    const aiInTheChair = podCombat({
      seats: { ...podCombat().seats, player: { kind: 'ai', personaId: 'nissa' } }
    });
    expect(blockWindowOf(aiInTheChair).humanInvolved).toBe(false);
    const done = declare(declare(aiInTheChair, 'ai3'), 'player');
    expect(done.blocksDeclaredBy).toEqual({ ai3: true, player: true });
    expect(done.blocksDeclared).toBe(true);
    // Declaring twice is the same value — the press is idempotent.
    expect(recordBlocksDeclared(done, 'player')).toEqual({ blocksDeclared: true, blocksDeclaredBy: { ai3: true, player: true } });
  });

  it('TWO SEATS: the single exit writes exactly what it wrote inline before the step', () => {
    // The human attacks; `ai` blocks. This is the value the inline updater in
    // `handleAiDeclareBlockers` built, deep-equal.
    const humanAttacks = twoSeats({ playerBattlefield: [attacking(card('player', 'a1', 'Bear'))] });
    expect(blockWindowOf(humanAttacks).attacked).toEqual(['ai']);
    expect(recordBlocksDeclared(humanAttacks, 'ai')).toEqual({ blocksDeclared: true, blocksDeclaredBy: { ai: true } });
    expect(blockWindowOf(declare(humanAttacks, 'ai')).pendingSeat).toBeNull();

    // The AI attacks; the human is the attacked seat. Nothing in the two-seat
    // game calls the new writer — the Resolve button resolves with no flag,
    // as it always has — but the value it would write is the same shape.
    const aiAttacks = twoSeats({
      activePlayer: 'ai', priorityPlayer: 'ai',
      aiBattlefield: [attacking(card('ai', 'a1', 'Bear'))]
    });
    expect(blockWindowOf(aiAttacks)).toEqual({ attackerSeat: 'ai', attacked: ['player'], pendingSeat: 'player', humanInvolved: true });
    expect(recordBlocksDeclared(aiAttacks, 'player')).toEqual({ blocksDeclared: true, blocksDeclaredBy: { player: true } });
  });

  it('nothing attacking: the aggregate is vacuously true and no window is ever open', () => {
    const quiet = fourSeats();
    expect(blockWindowOf(quiet).attacked).toEqual([]);
    expect(blockWindowOf(quiet).pendingSeat).toBeNull();
    expect(recordBlocksDeclared(quiet, 'ai')).toEqual({ blocksDeclared: true, blocksDeclaredBy: { ai: true } });
  });
});

// Round 3 of the fix pass (the adversarial verifier's problem 2) — THE
// FALLBACK SEAT OF "AI DECLARE BLOCKERS".
//
// The button answers `blockWindowOf().pendingSeat` when a window is open and
// falls back to the hard-coded `'ai'` otherwise, which is what that button
// has meant at a two-seat table since 0.1. The guard on the fallback used to
// be "are there more than two LIVE seats" — and a four-seat pod worn down to
// two survivors satisfies it: the press then ran `handleAiDeclareBlockers`
// on `'ai'` even when that seat had left the game, writing
// `blocksDeclaredBy.ai` and an `AI is declaring blockers...` line for a seat
// that is not at the table any more, where the intended no-op toast never
// fired. The table's SIZE is the right question and it never shrinks.
describe('the fallback seat of "AI Declare Blockers" (verifier problem 2)', () => {
  it('TWO SEATS: it is `ai`, exactly as it has been since 0.1', () => {
    expect(classicBlockerSeat(twoSeats())).toBe('ai');
    // Mid-combat, no window open (the aggregate already set) — still `ai`:
    // this is the press that has always re-run the opponent's assignment at
    // a classic table, and nothing about that changes.
    const declared = twoSeats({
      playerBattlefield: [attacking(card('player', 'a1', 'Bear'))],
      blocksDeclared: true, blocksDeclaredBy: { ai: true }
    });
    expect(blockWindowOf(declared).pendingSeat).toBeNull();
    expect(classicBlockerSeat(declared)).toBe('ai');
  });

  it('FOUR SEATS: null, whether three are live or only two', () => {
    expect(classicBlockerSeat(fourSeats())).toBeNull();
    // THE BUG. Two of the four have left, so `liveSeats(...).length > 2` is
    // false and the old guard called this a two-seat table again.
    const worn = eliminate(eliminate(fourSeats(), 'ai2'), 'ai3');
    expect(worn.turnOrder).toHaveLength(4);
    expect(classicBlockerSeat(worn)).toBeNull();
  });

  it('FOUR SEATS: null even when `ai` itself is the seat that left', () => {
    // The verifier's drive: `ai` and `ai2` eliminated, the human active. The
    // old guard returned `'ai'` — a departed seat — from this state.
    const worn = eliminate(eliminate(fourSeats(), 'ai'), 'ai2');
    expect(classicBlockerSeat(worn)).toBeNull();
  });

  it('TWO SEATS with `ai` gone: null, never a departed seat', () => {
    // Unreachable while the game plays on (at two seats a departure IS the
    // game ending), but the predicate says the true thing anyway rather than
    // relying on a caller's timing.
    expect(classicBlockerSeat(eliminate(twoSeats(), 'ai'))).toBeNull();
  });

  it('a human in the `ai` chair, and a missing state: null', () => {
    const hotSeat = twoSeats();
    expect(classicBlockerSeat({ ...hotSeat, seats: { ...hotSeat.seats, ai: { kind: 'human', personaId: null } } })).toBeNull();
    expect(classicBlockerSeat(null)).toBeNull();
    expect(classicBlockerSeat(undefined)).toBeNull();
  });
});
