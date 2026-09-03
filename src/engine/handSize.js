// Maximum hand size and the cleanup discard (CR 514.1). 0.4.4 A2.
//
// Reported live as simply missing: "there is no keeping track of max hand size
// and discarding down to hand size when necessary." It was not a bug — nothing
// in this engine had ever done it, for either side. `phases.js` says so in as
// many words: "there is no cleanup step, deliberately."
//
// WHERE it happens, and why not a real cleanup step: CR 514 puts this in a
// cleanup step after the end step, during which no player receives priority
// unless something triggers. Adding a sixth turn step would mean touching the
// phase ribbon, `progressPhase`, the priority machine and every stop — for a
// step that, in a two-player game with no cleanup triggers, is only ever
// "discard down, untap nothing, move on". So it runs on the way OUT of the end
// step, through the one funnel 0.4.4 A1 built for exactly this kind of
// turn-based action. If cleanup triggers ever matter, that is when the step
// earns its own entry in STEPS.

import { zoneKey, asSeat } from './seats';

export const DEFAULT_MAX_HAND_SIZE = 7;

// "You have no maximum hand size" — Reliquary Tower, Thought Vessel, Spellbook.
// Common enough in Commander that ignoring it would make the new rule feel
// broken to anyone playing the deck that cares. PERMANENTS only: the scan
// reads battlefields, so a resolved sorcery granting it for the rest of the
// game (Praetor's Counsel) is NOT covered — its controller would still be
// forced to discard. A duration effect needs a state flag, not this scan.
const NO_MAXIMUM = /\byou have no maximum hand size\b/i;

// "Your maximum hand size is N" — Null Profusion, Venser's Journal's opposite
// number. Written out as words because oracle text does.
const EXPLICIT_MAX = /\byour maximum hand size is (one|two|three|four|five|six|seven|eight|nine|ten|\d+)\b/i;

const WORD_TO_N = {
  one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10
};

// Any seat's zones (four-seat series, step 1D); an unknown side reads the
// AI's, the bias this file has always had.
const fieldFor = (state, side) => state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || [];

const handFor = (state, side) => state?.[zoneKey(asSeat(side, 'ai'), 'Hand')] || [];

/**
 * A side's maximum hand size — a number, or Infinity for "no maximum".
 *
 * Infinity rather than a large number or a boolean flag: it makes the caller's
 * arithmetic (`hand.length - max`) correct without a special case, and
 * `Number.isFinite` is the honest test for "is there a limit at all".
 *
 * Only the controller's OWN permanents are read. Reliquary Tower does not
 * remove your opponent's maximum.
 */
export const maxHandSizeFor = (state, side) => {
  const field = fieldFor(state, side);
  if (field.some(c => NO_MAXIMUM.test(c?.rulesText || ''))) return Infinity;

  // If several set an explicit maximum, the LAST one to apply wins under CR
  // 613; with no timestamps here, the smallest is the safe read — it can only
  // ever discard more, never let a hand grow past a limit that exists.
  let explicit = null;
  field.forEach(c => {
    const m = String(c?.rulesText || '').match(EXPLICIT_MAX);
    if (!m) return;
    const n = WORD_TO_N[m[1].toLowerCase()] ?? Number(m[1]);
    if (Number.isFinite(n)) explicit = explicit === null ? n : Math.min(explicit, n);
  });
  return explicit === null ? DEFAULT_MAX_HAND_SIZE : explicit;
};

/**
 * How many cards this side must discard at cleanup. 0 when they are at or
 * under their maximum, and 0 when they have no maximum at all.
 */
export const cleanupDiscardCount = (state, side) => {
  const max = maxHandSizeFor(state, side);
  if (!Number.isFinite(max)) return 0;
  return Math.max(0, handFor(state, side).length - max);
};
