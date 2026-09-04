// 4C (the four-seat series, wave 4) — the pacing table (plan §10.7, §0.4 P1).
//
// The whole point of the module is that a human never has to sit through a
// pod's three AI turns at the pace one opponent's turn was tuned for, and that
// nothing about a TWO-seat game moves while that becomes true. So the two
// halves pinned here are:
//
//  - 'normal' is exactly the constants that sat inline in Tabletop before 3A.
//    Eight of them are the numbers §10.7 measured (1200/800/800/1000/260/700/
//    800/1500); the other seven are transitions 3A found while routing the
//    component's sleeps through the shim.
//  - 'brisk' is ×0.35 and 'instant' is 0 — except for the measured floor 3A
//    paid for, which is carried here with its reason rather than quietly
//    dropped, and applies to every kind that arms a timer whose callback reads
//    a ref synced after a commit (all of them but `chatReply`).
//
// And the routing rule: a transition the HUMAN is in runs at the human's
// chosen speed at every table size; one strictly between two AI seats runs
// brisk in a POD and today's speed at two seats.

import { describe, it, expect } from 'vitest';
import {
  DELAYS, TRANSITION_KINDS, INSTANT_MS, BRISK_FACTOR, SPEEDS,
  normalizeSpeed, speedFor, delayFor, seatCountOf
} from '../pacing';
import { TABLE_DELAYS, delayForSpeed, tableSpeedOf } from '../tableSeats';

describe("4C — 'normal' is today's game, to the millisecond", () => {
  it('the eight numbers §10.7 measured are the eight numbers in the table', () => {
    expect({
      action: DELAYS.action, stagger: DELAYS.stagger, step: DELAYS.step, endStep: DELAYS.endStep,
      passEmpty: DELAYS.passEmpty, passStack: DELAYS.passStack, queueResume: DELAYS.queueResume,
      chatReply: DELAYS.chatReply
    }).toEqual({
      action: 1200, stagger: 800, step: 800, endStep: 1000,
      passEmpty: 260, passStack: 700, queueResume: 800, chatReply: 1500
    });
  });

  it('the seven transitions 3A added keep the constants that sat at their call sites', () => {
    expect({
      response: DELAYS.response, passPhase: DELAYS.passPhase, mulliganAi: DELAYS.mulliganAi,
      mulliganSeat: DELAYS.mulliganSeat, blocks: DELAYS.blocks, resolveCombat: DELAYS.resolveCombat,
      autoStep: DELAYS.autoStep, autoAnswer: DELAYS.autoAnswer
    }).toEqual({
      response: 500, passPhase: 1000, mulliganAi: 1500, mulliganSeat: 1200,
      blocks: 600, resolveCombat: 900, autoStep: 350, autoAnswer: 350
    });
  });

  it('every kind at normal is its own constant, whatever else the options say', () => {
    for (const [kind, ms] of Object.entries(DELAYS)) {
      expect(delayFor(kind, { speed: 'normal' }), kind).toBe(ms);
      expect(delayFor(kind, { speed: 'normal', involvesHuman: true, liveSeats: 4 }), kind).toBe(ms);
      expect(delayFor(kind), `${kind} with no options`).toBe(ms);
    }
  });

  it('an unknown kind gets the passive-step beat rather than undefined', () => {
    expect(delayFor('noSuchKind', { speed: 'normal' })).toBe(DELAYS.step);
    expect(delayFor(undefined)).toBe(DELAYS.step);
  });
});

describe("4C — 'brisk' is ×0.35 and 'instant' is 0 above the measured floor", () => {
  it('brisk scales every kind by the one factor', () => {
    expect(BRISK_FACTOR).toBe(0.35);
    for (const [kind, ms] of Object.entries(DELAYS)) {
      expect(delayFor(kind, { speed: 'brisk' }), kind).toBe(Math.round(ms * 0.35));
    }
    // The numbers a reader can check by hand.
    expect(delayFor('action', { speed: 'brisk' })).toBe(420);
    expect(delayFor('passEmpty', { speed: 'brisk' })).toBe(91);
    expect(delayFor('chatReply', { speed: 'brisk' })).toBe(525);
  });

  it('instant is 0 for a chat reply and the 50 ms floor for every TABLE transition', () => {
    // THE FLOOR AND ITS REASON (3A, carried into pacing.js): the loop's pass,
    // the queue's resume and the auto-answer read refs an effect syncs AFTER a
    // commit, so a timer shorter than one commit reads the previous board —
    // measured at 0 ms, three of the six deterministic scenarios stalled per
    // run, a different three each run. Every kind that arms one of those
    // timers keeps the floor until 6A's folded passes remove the need for it.
    expect(INSTANT_MS).toBe(50);
    for (const kind of TRANSITION_KINDS) {
      expect(delayFor(kind, { speed: 'instant' }), kind).toBe(INSTANT_MS);
    }
    // `chatReply` reads no board — it only spaces two bubbles — so it is the
    // one kind where the plan's 0 is the honest number.
    expect(TRANSITION_KINDS).not.toContain('chatReply');
    expect(delayFor('chatReply', { speed: 'instant' })).toBe(0);
    // A mistyped kind keeps the floor: it must not become the one timer that
    // reads the board a commit early.
    expect(delayFor('noSuchKind', { speed: 'instant' })).toBe(INSTANT_MS);
  });

  it('the three speeds are ordered slowest first and anything unknown is normal', () => {
    expect(SPEEDS).toEqual(['normal', 'brisk', 'instant']);
    expect(normalizeSpeed('brisk')).toBe('brisk');
    expect(normalizeSpeed('instant')).toBe('instant');
    for (const junk of [null, undefined, '', 'fast', 'NORMAL', 0]) expect(normalizeSpeed(junk)).toBe('normal');
  });
});

describe('4C — whom the transition involves decides the speed', () => {
  const pod = { liveSeats: 4 };

  it('a transition involving the human runs at the human\'s chosen speed, at any table size', () => {
    for (const speed of SPEEDS) {
      expect(speedFor({ speed, involvesHuman: true, liveSeats: 4 })).toBe(speed);
      expect(speedFor({ speed, involvesHuman: true, liveSeats: 2 })).toBe(speed);
    }
    // The human chose 'normal': three AI seats at the table do not speed up
    // the beat before the spell aimed at the human resolves.
    expect(delayFor('passStack', { speed: 'normal', involvesHuman: true, ...pod })).toBe(700);
  });

  it('a transition between two AI seats runs brisk in a pod', () => {
    expect(speedFor({ speed: 'normal', involvesHuman: false, ...pod })).toBe('brisk');
    expect(delayFor('action', { speed: 'normal', involvesHuman: false, ...pod })).toBe(420);
    expect(delayFor('step', { speed: 'normal', involvesHuman: false, ...pod })).toBe(280);
  });

  it('a chosen speed FASTER than brisk always wins — instant means instant', () => {
    expect(speedFor({ speed: 'instant', involvesHuman: false, ...pod })).toBe('instant');
    expect(delayFor('action', { speed: 'instant', involvesHuman: false, ...pod })).toBe(INSTANT_MS);
    expect(speedFor({ speed: 'brisk', involvesHuman: false, ...pod })).toBe('brisk');
  });

  it('at TWO seats nothing speeds up on its own — today\'s timings, whoever is in the transition', () => {
    for (const involvesHuman of [true, false]) {
      expect(speedFor({ speed: 'normal', involvesHuman, liveSeats: 2 })).toBe('normal');
      expect(delayFor('action', { speed: 'normal', involvesHuman, liveSeats: 2 })).toBe(1200);
    }
    // …including the 0.8.0 harness, where BOTH seats are AIs and no human is
    // in any transition at all.
    expect(delayFor('passEmpty', { speed: 'normal', involvesHuman: false, liveSeats: 2 })).toBe(260);
  });

  it('`liveSeats` may be the count or the array engine/seats.liveSeats returns', () => {
    expect(speedFor({ speed: 'normal', involvesHuman: false, liveSeats: ['player', 'ai', 'ai2'] })).toBe('brisk');
    expect(speedFor({ speed: 'normal', involvesHuman: false, liveSeats: ['player', 'ai'] })).toBe('normal');
    expect(speedFor({ speed: 'normal', involvesHuman: false, liveSeats: undefined })).toBe('normal');
  });

  // FIX ROUND 1. `seatCountOf` is the one parser both this module and
  // `tableTalk` read, so it says "I do not know" rather than guessing: a bare
  // `Number(null)` is 0 — finite and ≤ 2 — which would silently mean "duel".
  // Here an unknown size keeps today's numbers (nothing speeds up on a guess);
  // `tableTalk` reads the same null as a pod and keeps its caps.
  it('an unknown table size is unknown, and nothing speeds up on a guess', () => {
    for (const liveSeats of [null, NaN, 0, [], 'four']) {
      expect(seatCountOf(liveSeats), String(liveSeats)).toBeNull();
      expect(speedFor({ speed: 'normal', involvesHuman: false, liveSeats }), String(liveSeats)).toBe('normal');
      expect(delayFor('action', { speed: 'normal', involvesHuman: false, liveSeats }), String(liveSeats)).toBe(1200);
    }
    expect(seatCountOf(4)).toBe(4);
    expect(seatCountOf(['player', 'ai', 'ai2'])).toBe(3);
  });

  // FIX ROUND 4. Found by widening `tableTalk`'s "you did not name a size"
  // test past `undefined`: `Number(true)` is 1, so a boolean was a ONE-SEAT
  // table — finite, positive and ≤ 2, which is `talkAllowance`'s duel
  // exemption, taken silently because the value parsed. A count is a number
  // or the digits of one; a boolean, an object and a boxed number are not.
  it('a boolean is not a table size, however cheerfully Number() converts it', () => {
    for (const junk of [true, false, {}, { length: 4 }, () => 4]) {
      expect(seatCountOf(junk), String(junk)).toBeNull();
      expect(speedFor({ speed: 'normal', involvesHuman: false, liveSeats: junk }), String(junk)).toBe('normal');
    }
    // The numeric spellings a real caller uses are untouched.
    expect(seatCountOf('4')).toBe(4);
    expect(seatCountOf(2)).toBe(2);
  });

  it('the default is the conservative one: a caller that has not worked out the flag gets today\'s numbers', () => {
    expect(speedFor({ speed: 'normal', liveSeats: 4 })).toBe('normal');
    expect(delayFor('action', { speed: 'normal', liveSeats: 4 })).toBe(1200);
    expect(speedFor({})).toBe('normal');
  });
});

describe('4C — 3A\'s shim still speaks for Tabletop, now over this table', () => {
  it('tableSeats re-exports exactly the TRANSITION kinds, at the same numbers', () => {
    expect(Object.keys(TABLE_DELAYS).sort()).toEqual([...TRANSITION_KINDS].sort());
    for (const kind of TRANSITION_KINDS) expect(TABLE_DELAYS[kind], kind).toBe(DELAYS[kind]);
    // `chatReply` is a pacing kind but not a transition Tabletop arms, and the
    // source pin asserts every key of TABLE_DELAYS appears in the component.
    expect(TABLE_DELAYS.chatReply).toBeUndefined();
  });

  it('the shim keeps its two speeds and never speeds a transition up on its own', () => {
    expect(tableSpeedOf('brisk')).toBe('normal');         // until 5A ships the control
    for (const [kind, ms] of Object.entries(TABLE_DELAYS)) {
      expect(delayForSpeed(kind, 'normal'), kind).toBe(ms);
      expect(delayForSpeed(kind, 'brisk'), kind).toBe(ms);
      expect(delayForSpeed(kind, 'instant'), kind).toBe(INSTANT_MS);
    }
    expect(delayForSpeed('noSuchKind', 'normal')).toBe(DELAYS.step);
  });
});
