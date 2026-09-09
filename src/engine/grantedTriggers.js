// Granted abilities belong to the affected battlefield object, not to the
// spell that granted them. Damage snapshots capture them before casualties.
export const hasHauntedOneGrant = text => String(text||'').split('\n').some(line =>
 /^Commander creatures you own have ["“]Whenever this creature becomes tapped, it and other creatures you control that share a creature type with it each get \+2\/\+0 and gain undying until end of turn\.["”](?:\s*\([^)]*\))?$/i.test(line.trim()));

export const abilityLossKey = card => `${card.instanceId}:${card.enteredAt ?? ''}`;
export const activeDamageGrants = (card, statics) => {
  if (!card || card.phasedOut) return [];
  const loss = statics?.get(card.instanceId);
  return (card.tempTriggeredAbilities || []).filter(grant => grant.kind === 'damageSacrifice' &&
    (!loss?.losesAbilities || (loss.abilityLossSources?.length > 0 &&
      loss.abilityLossSources.every(id => grant.afterAbilityLossIds?.includes(id)||
        loss.counterAbilityLossSources?.includes(id)&&grant.timestamp>loss.counterAbilityLossAt))));
};

export const damageGrantAbility = (grant, index) => ({
  id: `grantedDamage:${index}`, kind: 'triggered', confidence: 'exact', costs: [],
  trigger: `When this permanent deals damage to the player who cast ${grant.sourceName}`,
  raw: `When this permanent deals damage to the player who cast ${grant.sourceName}, sacrifice this permanent. You lose ${grant.lifeLoss} life.`,
  effects: [{ kind: 'sacrificeSameObject' }, { kind: 'life', amount: -grant.lifeLoss, who: 'you' }]
});
