// EDHREC cluster 254 — surge and spectacle, two more alternative costs with
// a condition, beside prowl and freerunning (engine/prowl.js):
//   "Surge {1}{R} (You may cast this spell for its surge cost if you or a
//    teammate has cast another spell this turn.)" — a Commander game has no
//    teammates, so the caster has cast another spell this turn;
//   "Spectacle {R} (You may cast this spell for its spectacle cost rather
//    than its mana cost if an opponent lost life this turn.)"
// Each is offered while its condition holds, read off the turn's trackers
// (`spellsCastThisTurn`, `lifeLostThisTurn`). A cast that took the cost is
// stamped `surged` / `spectacled`: its "if its surge cost was paid" riders
// read the stamp, and the permanent it becomes keeps it for its entry. A leaf.

import { opponentsOf } from './seats';

const SURGE_LINE = /^surge\s*[—–-]?\s*((?:\{[^}]+\}\s*)+)\.?$/i;
const SPECTACLE_LINE = /^spectacle\s*[—–-]?\s*((?:\{[^}]+\}\s*)+)\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();
const costFrom = (card, re) => {
  for (const line of String(card?.rulesText || '').split('\n')) {
    const m = re.exec(stripReminder(line));
    if (m) return m[1].replace(/\s+/g, '');
  }
  return null;
};

/** Is this printed line a surge / spectacle line (the compiler, the coverage report)? */
export const isSurgeLine = line => SURGE_LINE.test(stripReminder(line));
export const isSpectacleLine = line => SPECTACLE_LINE.test(stripReminder(line));
/** The printed alternative cost, or null. */
export const surgeCostOf = card => costFrom(card, SURGE_LINE);
export const spectacleCostOf = card => costFrom(card, SPECTACLE_LINE);

/** Has `controller` cast another spell this turn (the turn's cast tally, before this one)? */
export const surgeAvailable = (card, state, controller) => !!surgeCostOf(card) &&
  (Number(state?.spellsCastThisTurn?.[controller]?.all) || 0) > 0;

/** Did an opponent of `controller` lose life this turn? */
export const spectacleAvailable = (card, state, controller) => !!spectacleCostOf(card) &&
  opponentsOf(state || {}, controller).some(seat => (Number(state?.lifeLostThisTurn?.[seat]) || 0) > 0);
