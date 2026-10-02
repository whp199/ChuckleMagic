// EDHREC cluster 247 — sunburst (CR 702.44): "This creature enters with a
// +1/+1 counter on it for each color of mana spent to cast it" (a noncreature
// permanent: charge counters), and Arcbound Wanderer's "Modular—Sunburst".
//
// The cast paths stamp the spell with the number of colors of mana its
// payment spent (`castColorsSpent`: the floating pool's mana and each tapped
// source's, less what was left floating, white to green; colorless is no
// color, and a creature tapped for convoke or improvise spends no mana). The
// entry seeder reads the stamp for a cast entry only (mutations.js
// seedEnterCounters), the reminder naming the counter. A leaf.

const COLORS = ['W', 'U', 'B', 'R', 'G'];
const SUNBURST_LINE = /^sunburst\.?$/i;
const MODULAR_SUNBURST_LINE = /^modular\s*[—–-]\s*sunburst\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

/** Is this printed line "Sunburst" (the compiler, the coverage report)? */
export const isSunburstLine = line => SUNBURST_LINE.test(stripReminder(line));
/** …or "Modular—Sunburst" (the modular death trigger, sized by sunburst). */
export const isModularSunburstLine = line => MODULAR_SUNBURST_LINE.test(stripReminder(line));

/** How many colors of mana a solved payment spent. */
export const colorsSpentBy = payment => {
  if (!payment) return 0;
  const spent = Object.fromEntries(COLORS.map(c => [c, Number(payment.poolSpend?.[c]) || 0]));
  for (const tap of payment.tapPlan || []) {
    if (tap.preFloated || tap.convoke || tap.improvise || tap.harmonize) continue;
    for (const c of COLORS) spent[c] += Number(tap.produces?.[c]) || 0;
  }
  for (const c of COLORS) spent[c] -= Number(payment.leftover?.[c]) || 0;
  return COLORS.filter(c => spent[c] > 0).length;
};
