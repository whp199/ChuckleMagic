// 0.101.0 — the two rules a game of exactly two players opens with, and a
// larger table does not:
//
//   - CR 103.8a: the player who plays first skips the draw step of their
//     first turn (in a multiplayer game nobody does, 103.8c);
//   - CR 103.5c: the free first mulligan belongs to multiplayer games, so
//     here every mulligan costs a card.
//
// Both hang on ONE flag on the state, `twoPlayerOpening: true`, which
// `initializeGameFromSeats` writes when it seats two and nothing else ever
// writes. A flag and not "two seats and turn 1", because a state is not
// always a match this version started: a match saved by an older version
// keeps the rules it was dealt under, and a scenario or a test board that
// happens to say turn 1 is not the opening of a game. Two SEATED, not two
// left: a pod down to its last two players keeps the pod's rules.
//
// The flag is a boolean and names no seat, so the seat mirror
// (engine/mirror.js) carries it through untouched.
//
// Imports nothing: engine/phases.js, a leaf, reads it.

/** Is this the opening of a two-player match (from the deal to the end of its first turn)? */
export const isTwoPlayerOpening = (state) => state?.twoPlayerOpening === true;

/**
 * Will the next draw step be skipped because the starting player is on their
 * first turn? The flag is spent on that step and dropped at the end of the
 * turn at the latest (`progressPhase`), so there is never a second one.
 */
export const skipsOpeningDraw = isTwoPlayerOpening;

/** Mulligans that cost nothing: one at a table of three or more, none in a two-player game. */
export const freeMulligans = (state) => (isTwoPlayerOpening(state) ? 0 : 1);

/** The log's line for the skipped step. `label` is the seat as the log names it. */
export const openingDrawSkipLine = (label) =>
  `${label} skips the draw step: in a two-player game, the player who goes first does not draw on their first turn.`;
