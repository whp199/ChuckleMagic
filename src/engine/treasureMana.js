// EDHREC cluster 392 — "mana from a Treasure was spent to cast it" (Rain of
// Riches, Alchemist's Talent): a cast whose payment used a Treasure's mana.
// The payment solver's tap plan names each source it used; a Treasure's mana
// ability sacrifices it, so a Treasure among them spent its mana on this
// spell. The cast paths stamp the answer on the cast card as
// `castTreasureMana`; the cast event carries it as `treasureManaSpent`.
// Mana floated from a Treasure before the cast is not remembered (its pool
// lot keeps no source) — a known limit. A LEAF: imports nothing.

/** Did `payment` spend a Treasure's mana? `field` is the payer's battlefield. */
export const treasureManaSpent = (payment, field) => {
  const steps = (payment?.tapPlan || []).filter(step => !step.preFloated);
  if (!steps.length) return false;
  const byId = new Map((field || []).map(c => [c.instanceId, c]));
  return steps.some(step => {
    const source = byId.get(step.instanceId);
    return source ? /\btreasure\b/i.test(String(source.typeLine || '')) : !!step.sacrifice && /^treasure$/i.test(String(step.name || ''));
  });
};
