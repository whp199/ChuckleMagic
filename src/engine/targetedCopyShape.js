// A targeted copy must still find its original on resolution; untargeted
// copy triggers may instead use last known information.
export const targetedCopyShape = ability => ability?.effects?.length === 1 && ability.effects[0].kind === 'targetedStackCopy'
  ? ability.effects[0] : null;

export const targetedCopySpec = (ability, excludeStackId = null) => {
  const shape = targetedCopyShape(ability);
  if (!shape) return null;
  return {
    zone: 'stack', hint: shape.target, excludeStackId,
    counterFilter: { any: true, allowAbilities: true }, ownSideOnly: shape.ownOnly,
    legal: item => {
      if (!item?.card || item.countered || item.instanceId === excludeStackId) return false;
      const trigger = !!(item.isTrigger || item.card.isTrigger || /^Triggered Ability$/i.test(item.card.typeLine));
      const ability = trigger || !!(item.isAbility || item.card.isAbility || /^Activated Ability$/i.test(item.card.typeLine));
      // EDHREC cluster 163 — "from an enchantment source" (Weaver of Harmony):
      // an ability whose source is of that type; a source nobody recorded is
      // not one.
      if (shape.sourceType && (!ability || !new RegExp(`\\b${shape.sourceType}\\b`, 'i').test(String(item.card.originalCard?.typeLine || '')))) return false;
      if (shape.types.includes('triggered') && trigger) return true;
      if (shape.types.includes('activated') && ability && !trigger) return true;
      // EDHREC cluster 313 — a creature spell (Double Major).
      if (shape.types.includes('creatureSpell')) return !ability && /\bcreature\b/i.test(item.card.typeLine);
      return !ability && (shape.types.includes('instantSorcery') && /\b(?:instant|sorcery)\b/i.test(item.card.typeLine) ||
        shape.types.includes('permanent') && /\b(?:artifact|creature|enchantment|planeswalker|battle)\b/i.test(item.card.typeLine));
    }
  };
};
