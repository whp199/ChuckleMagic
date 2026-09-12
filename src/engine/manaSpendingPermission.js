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
