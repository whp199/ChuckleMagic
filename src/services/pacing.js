// src/services/pacing.js — how long the table waits (four-seat series, wave
// 4, step 4C; plan §10.7, §0.4 P1/P4/P6).
//
// Every fixed sleep the table takes between two AI transitions is a number in
// ONE table here, keyed by KIND × SPEED, and every caller asks for it by kind.
// A fixed sleep written inline anywhere else is a bug (plan §13.3 rule 12);
// the source pin in `__tests__/tabletop-seats-source.test.js` says so for
// Tabletop.jsx, the one component that arms these timers.
//
// WHY THIS EXISTS. At 'normal' the numbers are exactly the constants that sat
// inline in Tabletop before 3A — one AI turn is eight automated step
// transitions, six actions and a dozen passes, roughly 20-30 s with zero model
// latency. That is a fair pace for ONE opponent. In a pod it is three of them
// between the human's turns: 60-90 s of watching cards move before a single
// model call, and every model call adds more. So a transition that does not
// involve the human runs 'brisk' (×0.35, a round of three AI turns ≈ 20-30 s)
// and the human's own transitions keep the speed the human chose. The headless
// drivers run 'instant'.
//
// PURE. No timers, no refs, no DOM, no localStorage — a number in, a number
// out — so the pacing policy is pinned on values by `__tests__/pacing.test.js`
// rather than watched in a browser.
//
// 3A's shim (`services/tableSeats.js`: `TABLE_DELAYS` / `delayForSpeed` /
// `INSTANT_MS`) was a stand-in for THIS module and now delegates to it: the
// numbers live here, tableSeats re-exports the two-speed view Tabletop reads
// today, and 5A wires the full policy (the speed control, `involvesHuman` per
// transition) through `delayFor` directly.

/**
 * The 'instant' floor, carried over from 3A WITH ITS MEASURED REASON — the
 * plan's table says 0, and 0 does not work here yet.
 *
 * The loop's pass, the queue's resume and the auto-answer all read refs that
 * an effect syncs AFTER a commit, so a timer shorter than one commit reads the
 * previous board. Measured at 0 ms: three of the six deterministic scenarios
 * stalled per run, a different three each run. One commit is well under 50 ms
 * on this component (the §10.6 budget is 16 ms). 6A's folded passes are the
 * road to a real 0; until then the floor is the honest number and it is
 * pinned, not silently restored.
 *
 * It applies to every kind that arms one of those timers — every TABLE
 * transition. `chatReply` is the one kind that does not: it only spaces two
 * chat bubbles apart and reads nothing, so at 'instant' it really is 0.
 */
export const INSTANT_MS = 50;

/** 'brisk' is 'normal' × this (plan §10.7: a round of three AI turns ≈ 20-30 s). */
export const BRISK_FACTOR = 0.35;

/** The three table speeds, slowest first — the order the settings control offers them in. */
export const SPEEDS = Object.freeze(['normal', 'brisk', 'instant']);

/**
 * 0.51.0 — what each speed is CALLED, in both places the control appears:
 * the ⋯ table menu read `1× / 3× / ⚡` and Settings & Judge read `normal /
 * brisk / instant` — two vocabularies for one setting. Both now say the
 * multiplier and the word.
 */
export const SPEED_LABELS = Object.freeze({ normal: '1× normal', brisk: '3× brisk', instant: '⚡ instant' });

const SPEED_RANK = Object.freeze({ normal: 0, brisk: 1, instant: 2 });

/**
 * The delay table. The eight kinds the plan names — `action`, `stagger`,
 * `step`, `endStep`, `passEmpty`, `passStack`, `queueResume`, `chatReply` —
 * are the ones §10.7 measured; the other seven are transitions 3A found while
 * routing Tabletop's inline sleeps through the shim, each keeping the constant
 * that sat at its call site. Every number here is what a 0.8.x game ran at.
 */
export const DELAYS = Object.freeze({
  action: 1200,        // per executed AI action
  stagger: 800,        // before an AI decision is requested
  step: 800,           // per automated passive step (untap / upkeep / draw)
  endStep: 1000,       // before an AI's end step advances
  passEmpty: 260,      // a priority pass with an empty stack
  passStack: 700,      // a priority pass with something resolving
  queueResume: 800,    // resuming a parked AI queue after a resolution
  chatReply: 1500,     // before an unprompted table-talk reply is posted (§10.4)
  response: 500,       // before an AI's response window is consulted
  passPhase: 1000,     // the queue's PASS_PHASE beat
  mulliganAi: 1500,    // the opponent's mulligan decision
  mulliganSeat: 1200,  // any other AI seat's mulligan decision
  blocks: 600,         // before an AI seat declares its blocks
  autoStep: 350,       // an empty combat step ticking past
  autoAnswer: 350      // an AI seat answering a prompt opened for its chair
});

/**
 * The kinds whose timer callback reads a ref the component syncs after a
 * commit — every TABLE transition, and therefore everything the `INSTANT_MS`
 * floor applies to. `chatReply` is deliberately not one of them (see above),
 * and this list is also the shape `services/tableSeats.js` re-exports as the
 * shim's `TABLE_DELAYS`, so the source pin keeps checking exactly the kinds
 * Tabletop actually arms.
 */
const FLOORLESS_KINDS = new Set(['chatReply']);
export const TRANSITION_KINDS = Object.freeze(Object.keys(DELAYS).filter(k => !FLOORLESS_KINDS.has(k)));

/** A stored or configured speed, normalised; anything unknown is 'normal'. */
export const normalizeSpeed = (stored) => (SPEEDS.includes(stored) ? stored : 'normal');

/**
 * `liveSeats` as a positive count, or NULL when the caller did not actually
 * say. `liveSeats` may be the count or the array `engine/seats.liveSeats`
 * returns.
 *
 * The null matters: `Number(null)` is 0, which is finite and ≤ 2, so a caller
 * that passes an explicit `null`/`undefined`/`NaN`/`0`/`[]` would otherwise
 * read as "a duel" — the one answer that switches every pod rule off. An
 * unknown size is not a duel; it is unknown, and each caller picks its own
 * SAFE default for it (`speedFor` below keeps today's numbers; `tableTalk`'s
 * `talkAllowance` keeps the caps). Exported so there is one parser for both.
 */
export const seatCountOf = (liveSeats) => {
  if (Array.isArray(liveSeats)) return liveSeats.length > 0 ? liveSeats.length : null;
  // FIX ROUND 4. `Number(true)` is 1 — finite, positive, and ≤ 2 — so a
  // boolean read as a ONE-SEAT TABLE and took `talkAllowance`'s duel
  // exemption, without even the console line an unknown size gets, which is
  // the same "a silent guess about the table size" this parser exists to stop.
  // A count is a number or the digits of one; nothing else is a count.
  if (typeof liveSeats !== 'number' && typeof liveSeats !== 'string') return null;
  const n = Number(liveSeats);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/**
 * The speed ONE transition actually runs at (plan §10.7).
 *
 * `speed` is the speed the HUMAN chose (the `tableSpeed` setting, or the
 * driver's `localStorage.table_speed`). `involvesHuman` is true when the human
 * is the active seat, is attacked or targeted by the transition's object, has
 * a response window it can use, or is being asked something — those run at the
 * human's chosen speed, whatever the table size, because they are the moments
 * the human is reading. Everything else — a transition strictly between two AI
 * seats — runs 'brisk' in a POD, because three opponents' turns at 'normal'
 * are a minute of waiting; at two seats it keeps today's speed, so no
 * two-player timing moves (plan §13.3 rule 11).
 *
 * A chosen speed FASTER than 'brisk' always wins: 'instant' means instant.
 * The default `involvesHuman: true` is the conservative one — a caller that
 * has not worked out whether the human is in this transition gets today's
 * numbers rather than a surprise, and an UNKNOWN table size is read as two
 * seats for the same reason: nothing speeds up on a guess.
 */
export const speedFor = ({ speed, involvesHuman = true, liveSeats = 2 } = {}) => {
  const chosen = normalizeSpeed(speed);
  if (involvesHuman) return chosen;
  if ((seatCountOf(liveSeats) ?? 2) <= 2) return chosen;
  return SPEED_RANK[chosen] >= SPEED_RANK.brisk ? chosen : 'brisk';
};

/**
 * How long to wait before one transition of `kind`, in ms.
 *
 * An unknown kind is a caller bug and gets the passive-step beat rather than
 * `undefined` — a `setTimeout(fn, undefined)` fires on the next tick and would
 * turn a mistyped kind into a race instead of a slow beat — and it keeps the
 * 'instant' floor for the same reason: a mistyped kind must not become the one
 * timer that reads the board a commit early.
 */
export const delayFor = (kind, options = {}) => {
  const base = DELAYS[kind] ?? DELAYS.step;
  const speed = speedFor(options);
  if (speed === 'instant') return FLOORLESS_KINDS.has(kind) ? 0 : INSTANT_MS;
  if (speed === 'brisk') return Math.round(base * BRISK_FACTOR);
  return base;
};
