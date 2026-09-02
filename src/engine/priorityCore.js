// The priority PRIMITIVES, split out of engine/priority.js. 0.6.6 L1.
//
// This module imports nothing but the seats leaf (which itself imports
// nothing), and that is its entire job.
//
// `engine/events.js` needs `afterStackPush` to give a player priority back
// after it puts a trigger on the stack. `engine/priority.js` needs
// `runStateBasedActions` (CR 704.3 — state-based actions are checked whenever a
// player would receive priority), and `engine/sba.js` imports `events.js` to
// emit the `dies` event. That is a cycle:
//
//     priority.js → sba.js → events.js → priority.js
//
// Moving the two pure grant functions to a leaf breaks it. `priority.js`
// re-exports them from here, so no existing import path changes.
//
// This is 0.6.3 H1's move one module over: `hasKeywordWithStatics` went from
// statics.js to rules.js for the identical reason, and is re-exported from its
// old path. One tested copy, two import paths.
//
// Four-seat series, step 0A: the turn-order words priority will need —
// `nextSeatAfter`, `liveSeats`, `apnapOrder`, `activeSeatForPriority` — are
// re-exported from engine/seats.js so priority.js and events.js can reach
// them from the path they already import. Re-exports only: `grantPriority`
// and `afterStackPush` are untouched until the rules core generalises them
// (step 2A), and `opponentOf` stays the pure two-seat helper the tests pin.

export { nextSeatAfter, liveSeats, apnapOrder, activeSeatForPriority } from './seats';

/** The other side, or null for anything that is not a side. */
export const opponentOf = (side) =>
  side === 'player' ? 'ai' : side === 'ai' ? 'player' : null;

/**
 * Hand priority to `side` and clear the pass count.
 *
 * Clearing the count is the whole point and the easiest thing to get wrong: a
 * pass only counts toward "all players passed" if the passes are *in
 * succession* (CR 117.4). Anything happening in between — a spell cast, an
 * ability resolving — starts the count over, which is what lets a counter war
 * happen instead of the stack emptying the moment two passes accumulate.
 */
export const grantPriority = (state, side) => ({
  ...state,
  priorityPlayer: side,
  passedInSuccession: 0
});

/**
 * CR 117.3c — a player who puts something on the stack receives priority
 * again, so they may respond to their own spell. This is what makes holding
 * priority (0.4.0 W3) and counter wars possible at all.
 *
 * Deliberately does NOT check state-based actions, unlike the grants in
 * `priority.js`. A stack push is always the tail of a mutation that just ran,
 * and `applyMutations` ends in `runStateBasedActions` — so they have already
 * been checked, and checking again here would be a second sweep per push for
 * no possible change.
 */
export const afterStackPush = (state, controller) =>
  grantPriority(state, controller || state?.activePlayer);
