// 0.7.19 — dice: the ONE place a roll is performed for the inline dice shapes.
//
// 0.6.2 G3 gave the engine a roll (services/gameEngine's rollDie/rollDice), an
// outcome TABLE and the `diceRolled` event. What it did not give it was a place
// for the two facts that belong to every roll rather than to one card:
//
//   * a REPLACEMENT may change how many dice are rolled (CR 705, Barbarian
//     Class level 1: "instead roll that many dice plus one and ignore the
//     lowest roll"), and
//   * the roll's RESULT must be logged before anything resolves off it — a
//     number the player cannot check is indistinguishable from cheating when
//     an AI opponent benefits from it.
//
// Both are properties of the ACT of rolling, so every roll site in the engine
// calls `performRoll` and none of them calls rollDice directly. There is still
// exactly one source of randomness underneath (services/gameEngine); this
// module adds the replacement layer in front of it, the same way
// engine/replacements.js sits in front of the counter appliers.
//
// A leaf on purpose, like engine/temporary.js and engine/cardPick.js: the
// compiler, the resolution rung, the battlefield-entry funnel and
// coverage-report all need these answers, and a second copy of any of them is
// how two answers drift.

import { rollDice } from '../services/gameEngine';
import { zoneKey, asSeat, labelFor } from './seats';
import {computeStatics,hasLostAllAbilities} from './statics';

// Barbarian Class, level 1, verbatim. Matched on RAW rules text rather than on
// a compiled atom because a level-1 Class line is a static replacement that is
// live for as long as the permanent is on the battlefield — there is no ability
// to compile and nothing to activate. Closed to this exact printing: a
// replacement this module cannot read must change nothing, and inventing a
// general "roll more dice" parser would let an unread rider quietly alter the
// odds of every roll in the game.
const DICE_PLUS_ONE =
  /if you would roll one or more dice, instead roll that many dice plus one and ignore the lowest roll/i;

/**
 * Does this card carry the plus-one-drop-lowest dice replacement?
 *
 * Exported so coverage-report can ask the module that executes the clause
 * whether the clause is executed, rather than re-deriving the phrasing (the
 * handSize/equipment ask-the-module precedent).
 */
export const ownsDiceModifier = (card) => DICE_PLUS_ONE.test(String(card?.rulesText || ''));

/**
 * How many EXTRA dice this controller's battlefield adds to a roll.
 *
 * Battlefield only: a Class in a graveyard or a hand replaces nothing. Counted
 * rather than boolean because two copies would each add a die (CR 616.1 lets
 * the affected player order them, and the outcome is the same either way when
 * both say "plus one and ignore the lowest").
 */
export const diceModifiersFor = (state, controller) => {
  // Any seat's field; an unknown controller reads the player's, as it always
  // did here (this site's fallback bias, stated in the `asSeat` call).
  const key = zoneKey(asSeat(controller, 'player'), 'Battlefield');
  const statics=computeStatics(state || {});
  return ((state || {})[key] || []).filter(card=>!card.phasedOut && !hasLostAllAbilities(statics,card) && ownsDiceModifier(card)).length;
};

/**
 * Roll `count` dice of `sides` for `controller`, through every replacement that
 * applies.
 *
 * Returns { results, kept, dropped, extra } — `results` in roll order (what was
 * physically rolled, including the extra dice), `kept` the ones the effect
 * reads, `dropped` the lowest `extra` of them. A caller that wants one number
 * reads kept[0].
 *
 * count = 0 rolls NOTHING and returns empty arrays. That is the CR-correct
 * answer for Neverwinter Hydra cast with X=0 — "roll X d6" with X=0 is zero
 * dice, not one — and the replacement does not apply either, because no roll is
 * being made. rollDice() floors its count at 1, so this branch is load-bearing.
 */
export const performRoll = (state, controller, sides, count = 1) => {
  const want = Math.max(0, parseInt(count, 10) || 0);
  if (want === 0) return { results: [], kept: [], dropped: [], extra: 0 };
  const extra = diceModifiersFor(state, controller);
  const results = rollDice(want + extra, sides);
  if (extra === 0) return { results, kept: [...results], dropped: [], extra };
  // "Ignore the lowest roll", `extra` times. Ties break on roll order so the
  // answer is deterministic for a given results array — which is what lets a
  // test stub rollDice and assert on exactly which die was dropped.
  const byValue = results
    .map((value, index) => ({ value, index }))
    .sort((a, b) => a.value - b.value || a.index - b.index);
  const droppedIdx = new Set(byValue.slice(0, extra).map(o => o.index));
  return {
    results,
    kept: results.filter((_, i) => !droppedIdx.has(i)),
    dropped: results.filter((_, i) => droppedIdx.has(i)),
    extra
  };
};

/**
 * The log lines for one roll, in the order they must appear: the numbers
 * BEFORE whatever they decide.
 *
 * Shared so the rung, the entry funnel and the request builders cannot phrase
 * the same roll three ways — the player checks the engine against these lines.
 */
export const rollLogLines = (roll, { controller, sides, label }) => {
  const who = labelFor(controller || 'player');
  const lines = [];
  if (roll.results.length === 0) {
    lines.push(`[Dice] ${who} rolls no dice for "${label}".`);
    return lines;
  }
  lines.push(`[Dice] ${who} rolls ${roll.results.length === 1 ? 'a' : roll.results.length} d${sides} for "${label}": ${roll.results.join(', ')}.`);
  if (roll.dropped.length > 0) {
    lines.push(`[Dice] Ignoring the lowest roll (${roll.dropped.join(', ')}) — keeping ${roll.kept.join(', ')}.`);
  }
  return lines;
};

/**
 * 0.7.19 — Neverwinter Hydra: "As this creature enters, roll X d6. It enters
 * with a number of +1/+1 counters on it equal to the total of those results."
 *
 * A CR 614.1c entry replacement whose count is an X the cast paid for, which is
 * why seedEnterCounters cannot serve it: that seeder reads literal words
 * ("five slumber counters") and has no number here to read at all.
 *
 * Returns { countFrom: 'x' | N, sides } or null. Closed to this exact printing
 * — the corpus has exactly one — because an entry-time roll seeded off a
 * sentence this parser only half understood would put counters on a permanent
 * that never earned them, which is the direction 0.7.7 I1's guard exists to
 * prevent.
 */
const WORD_COUNTS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };

export const diceEntrySeed = (card) => {
  const m = String(card?.rulesText || '').match(
    /as this creature enters, roll (x|one|two|three|four|five|six|\d+) d(\d+)\.\s*it enters with a number of \+1\/\+1 counters on it equal to the total of those results/i);
  if (!m) return null;
  const raw = m[1].toLowerCase();
  const countFrom = raw === 'x' ? 'x' : (WORD_COUNTS[raw] ?? parseInt(raw, 10));
  if (countFrom !== 'x' && !Number.isFinite(countFrom)) return null;
  return { countFrom, sides: parseInt(m[2], 10) };
};
