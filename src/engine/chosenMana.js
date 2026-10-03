// EDHREC cluster 309 — mana of a chosen colour or split that a spell, a
// trigger or a loyalty ability adds as it resolves: Manamorphose's "two mana
// in any combination of colors", Burnt Offering's X of {B} and/or {R},
// Coalition Relic's "one mana of any color for each charge counter removed",
// Carpet of Flowers' "X mana of any one color". The ADD_CHOSEN_MANA applier
// (mutations.js) offers these options to a human through the
// resolution-choice channel and takes the policy's for an engine seat.
import { manaSplits } from '../services/rules';
import { zoneKey } from './seats';

export const FIVE_COLORS = ['W', 'U', 'B', 'R', 'G'];
const EMPTY = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };

/** Every bundle the choice allows: one colour for all of it, or any split. */
export const chosenManaOptions = (palette, amount, oneColor) => {
  const colors = (Array.isArray(palette) && palette.length ? palette : FIVE_COLORS).filter(c => FIVE_COLORS.includes(c));
  const n = Math.max(0, Math.floor(Number(amount) || 0));
  if (!n || !colors.length) return [];
  return oneColor ? colors.map(c => ({ ...EMPTY, [c]: n })) : manaSplits(colors, n);
};

/** "{U}{U}{R}" — the bundle in WUBRG order. */
export const manaBundleLabel = bundle => FIVE_COLORS.concat('C').map(c => `{${c}}`.repeat(Math.max(0, bundle?.[c] || 0))).join('');

/**
 * An engine seat's split: the one that covers the most coloured pips its
 * hand's nonland cards still ask for, beyond what its pool already holds;
 * ties go to the colour its cards ask for most, then to printed order.
 */
export const chosenManaPolicy = (state, seat, options) => {
  if (!options.length) return null;
  const demand = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  for (const card of state?.[zoneKey(seat, 'Hand')] || []) {
    if (/\bland\b/i.test(card?.typeLine || '')) continue;
    String(card?.manaCost || '').replace(/\{([WUBRG])\}/g, (_, c) => { demand[c] += 1; return ''; });
  }
  const pool = state?.[zoneKey(seat, 'ManaPool')] || {};
  const need = Object.fromEntries(FIVE_COLORS.map(c => [c, Math.max(0, demand[c] - (Number(pool[c]) || 0))]));
  const covers = bundle => FIVE_COLORS.reduce((n, c) => n + Math.min(bundle[c] || 0, need[c]), 0);
  const leaning = bundle => FIVE_COLORS.reduce((n, c) => n + (bundle[c] || 0) * demand[c], 0);
  return options.reduce((best, o) => covers(o) > covers(best) || (covers(o) === covers(best) && leaning(o) > leaning(best)) ? o : best, options[0]);
};
