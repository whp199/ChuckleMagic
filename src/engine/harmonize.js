// EDHREC cluster 242 — harmonize: "Harmonize {cost} (You may cast this card
// from your graveyard for its harmonize cost. You may tap a creature you
// control to reduce that cost by an amount of generic mana equal to its
// power. Then exile this spell.)"
//
// The graveyard cast is graveyardCastOptions' `printed-harmonize` route
// (exiled as it leaves the stack, like flashback). Its cost carries the
// `harmonize` flag, which the mana solver (rules.js) reads: the cost is paid
// with mana alone when it can be; otherwise ONE untapped creature the caster
// controls is tapped to cut the generic part — X included — by its power,
// the smallest that makes the payment work. The tap is part of the payment
// (its tap plan entry carries `harmonize`), so it happens as the spell is
// cast, and the creature produces no mana. The improvise.js precedent; the
// solver branch lives in rules.js (solveHarmonizePayment), beside getStats.
// A leaf: no imports.

const HARMONIZE_LINE = /^harmonize\s*[—–-]?\s*((?:\{[^}]+\}\s*)+)\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

/** The printed harmonize cost (a cost string), or null. */
export const harmonizeCostOf = card => {
  if (!card || card.isToken) return null;
  for (const line of String(card.rulesText || '').split('\n')) {
    const m = HARMONIZE_LINE.exec(stripReminder(line));
    if (m) return m[1].replace(/\s+/g, '');
  }
  return null;
};
