// What a seat was refused in its own window, and what comes of it.
//
// A list whose every play was refused does nothing, and the pass at its end
// used to give the step away all the same: the seat lost its turn to one card
// it could not play. Its window is asked for again instead. A seat without a
// model is told which plays were refused and plans without them, so every ask
// has one play less to choose from and the asking ends. A model reads the
// reasons in its next prompt; it is asked again a set number of times, since
// it may send the same play each time, and then the seat passes.

import { turnKeyOf } from './aiTurnSkip';
import { playKey } from './playRefusal';

/** How often a model is asked again in one window whose lists all came to nothing: with a pass at the end of the list, and without one. */
export const MODEL_ASKS = Object.freeze({ passed: 1, open: 2 });

export const NO_REFUSALS = Object.freeze({ key: null, plays: Object.freeze([]), asks: 0 });

/** The seat's own window: its turn and the step it is in. */
export const ownWindowKey = (state, seat) => `${seat}:${turnKeyOf(state)}:${state?.currentPhase}`;

/** What is on record for this window; nothing once it has passed. */
export const refusalsIn = (record, key) => (record?.key === key ? record : { ...NO_REFUSALS, key });

/**
 * A run of the seat's own list is over: `refused` are the plays of it the
 * table refused, `acted` whether any other did something, `passed` whether the
 * list ended with a pass. Returns the record to keep and whether the seat is
 * asked again rather than passing.
 */
export const afterRun = (record, key, { refused = [], acted = false, passed = false, practice = false } = {}) => {
  const before = refusalsIn(record, key);
  if (!refused.length || acted) return { record: before, again: false };
  const fresh = [...new Set(refused.map(playKey))].filter(k => !before.plays.includes(k));
  const again = practice ? fresh.length > 0 : before.asks < (passed ? MODEL_ASKS.passed : MODEL_ASKS.open);
  return { record: { key, plays: [...before.plays, ...fresh], asks: before.asks + (again ? 1 : 0) }, again };
};
