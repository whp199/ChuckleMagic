import { rememberRules } from './rememberedReads';

// Apply spending permissions only after nonmana payments (Delve, convoke)
// have been assigned to the actual cost. They cannot pay extra colored pips
// merely because mana could be spent as though it were another color.
export const spendPermittedManaCost = cost => {
  const permission = cost.manaSpendingPermission;
  if (!permission) return cost;
  const allowed = color => color !== 'C' || permission.anyType;
  const next = { ...cost, pips: { ...cost.pips } };
  for (const color of Object.keys(next.pips)) if (allowed(color)) {
    next.generic += next.pips[color];
    next.pips[color] = 0;
  }
  next.hybrid = (cost.hybrid || []).filter(group => {
    if (!group.some(allowed)) return true;
    next.generic++;
    return false;
  });
  next.phyrexian = (cost.phyrexian || []).map(pip => {
    const color = typeof pip === 'string' ? pip : pip.color;
    return allowed(color) ? { color, anyMana: true } : pip;
  });
  delete next.manaSpendingPermission;
  return next;
};

// EDHREC cluster 262 — the standing permissions: "You may spend mana as though
// it were mana of any color." (Chromatic Orrery — its controller's payments)
// and "Players may spend mana as though it were mana of any color." (Mycosynth
// Lattice — every player's). Read off the boards the solver is handed: the
// payer's (`battlefield`) and every other one (`opponentBattlefield(s)`).
const OWN_ANY_COLOR = /^you may spend mana as though it were mana of any color\.?$/i;
const ALL_ANY_COLOR = /^players may spend mana as though it were mana of any color\.?$/i;
const lines = rememberRules(text => text.split('\n').map(l => l.replace(/\s*\([^)]*\)/g, '').trim()));
const works = (card, statics) => card && !card.phasedOut && !statics?.get?.(card.instanceId)?.losesAbilities;
/** Is the line one of the two standing permissions (the compiler, the coverage report)? */
export const anyColorSpendingLine = line => OWN_ANY_COLOR.test(String(line || '').trim()) || ALL_ANY_COLOR.test(String(line || '').trim());
/** Does a standing permission let this payment spend mana as though it were any color? */
export const standingAnyColor = (ctx = {}) => {
  const statics = ctx.staticsMap;
  if ((ctx.battlefield || []).some(c => works(c, statics) && lines(c).some(l => OWN_ANY_COLOR.test(l) || ALL_ANY_COLOR.test(l)))) return true;
  return [...(ctx.opponentBattlefield || []), ...(ctx.opponentBattlefields || []).flat()]
    .some(c => works(c, statics) && lines(c).some(l => ALL_ANY_COLOR.test(l)));
};
