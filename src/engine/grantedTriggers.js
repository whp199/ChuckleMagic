// Granted abilities belong to the affected battlefield object, not to the
// spell that granted them. Damage snapshots capture them before casualties.
export const hasHauntedOneGrant = text => String(text||'').split('\n').some(line =>
 /^Commander creatures you own have ["“]Whenever this creature becomes tapped, it and other creatures you control that share a creature type with it each get \+2\/\+0 and gain undying until end of turn\.["”](?:\s*\([^)]*\))?$/i.test(line.trim()));

export const abilityLossKey = card => `${card.instanceId}:${card.enteredAt ?? ''}`;
const activeGrants = (card, statics, kind) => {
  if (!card || card.phasedOut) return [];
  const loss = statics?.get(card.instanceId);
  return (card.tempTriggeredAbilities || []).filter(grant => grant.kind === kind &&
    (!loss?.losesAbilities || (loss.abilityLossSources?.length > 0 &&
      loss.abilityLossSources.every(id => loss.printedAbilityLossSources?.includes(id)||grant.afterAbilityLossIds?.includes(id)||
        loss.counterAbilityLossSources?.includes(id)&&grant.timestamp>loss.counterAbilityLossAt))));
};

export const damageGrantAbility = (grant, index) => ({
  id: `grantedDamage:${index}`, kind: 'triggered', confidence: 'exact', costs: [],
  trigger: `When this permanent deals damage to the player who cast ${grant.sourceName}`,
  raw: `When this permanent deals damage to the player who cast ${grant.sourceName}, sacrifice this permanent. You lose ${grant.lifeLoss} life.`,
  effects: [{ kind: 'sacrificeSameObject' }, { kind: 'life', amount: -grant.lifeLoss, who: 'you' }]
});

export const activeDamageGrants = (card, statics) => activeGrants(card, statics, 'damageSacrifice');
// EDHREC cluster 344 — and a manland's own attack trigger while it is a
// creature (Raging Ravine's counter, Den of the Bugbear's Goblin).
// EDHREC cluster 557 — and firebending granted until end of turn (Sozin's Comet).
export const activeAttackGrants = (card, statics) => [...activeGrants(card, statics, 'attackToken'), ...activeGrants(card, statics, 'attackCounter'), ...activeGrants(card, statics, 'attackFirebending')];
export const activeDeathReturnGrants = (card, statics) => activeGrants(card, statics, 'deathReturn');
const titled = role => String(role || '').replace(/\b[a-z]/g, ch => ch.toUpperCase());
export const deathReturnGrantAbility = (grant,index) => ({
 id:`grantedDeathReturn:${index}`,kind:'triggered',confidence:'exact',costs:[],trigger:'When this creature dies',
 raw:`When this creature dies, return it to the battlefield tapped under its owner's control${grant.counters?' with a +1/+1 counter on it':''}${grant.treasure?' and you create a Treasure token':''}${grant.role?`, then create a ${titled(grant.role)} Role token attached to it`:''}. (${grant.sourceName})`,
 // EDHREC cluster 142 — Undying Malice's counter, Fake Your Own Death's Treasure.
 // EDHREC cluster 280 — Not Dead After All's Role, on the creature returned.
 effects:[{kind:'returnDepartedSelf',tapped:true,...(grant.counters?{entryCounters:grant.counters}:{}),...(grant.treasure?{treasure:true}:{}),...(grant.role?{role:grant.role}:{})}]
});
const COLOR_NAMES = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };
export const attackGrantAbility = (grant, index) => grant.kind === 'attackFirebending' ? {
  // EDHREC cluster 557 — "Whenever it attacks, add N {R}. This mana lasts until end of combat."
  id:`grantedAttack:${index}`, kind:'triggered', keyword:'firebending', grantedKeyword:true, confidence:'exact', costs:[], trigger:'Whenever this creature attacks',
  raw:`Firebending ${grant.amount}${grant.sourceName ? ` (${grant.sourceName})` : ''}`, effectText:`add ${'{R}'.repeat(grant.amount)}. This mana lasts until end of combat`,
  effects:[{kind:'mana',produces:'{R}'.repeat(grant.amount),untilEndOfCombat:true,raw:`Firebending ${grant.amount}`}]
} : grant.kind === 'attackCounter' ? {
  id:`grantedAttack:${index}`, kind:'triggered', confidence:'exact', costs:[], trigger:'Whenever this creature attacks',
  raw:`Whenever this creature attacks, put a +1/+1 counter on it. (${grant.sourceName})`,
  effects:[{kind:'counter',amount:1,counterType:'+1/+1',target:'it'}]
} : grant.token ? {
  id:`grantedAttack:${index}`, kind:'triggered', confidence:'exact', costs:[], trigger:'Whenever this creature attacks',
  raw:`Whenever this creature attacks, create a ${grant.token.power}/${grant.token.toughness} ${(grant.token.colors || []).map(c => COLOR_NAMES[c]).join(' and ')} ${grant.token.subtype} creature token that's tapped and attacking. (${grant.sourceName})`,
  effects:[{kind:'token',amount:1,name:`${grant.token.subtype} Token`,subtype:grant.token.subtype,power:grant.token.power,toughness:grant.token.toughness,colors:grant.token.colors || [],tapped:true,attacking:true}]
} : ({
  id:`grantedAttack:${index}`, kind:'triggered', confidence:'exact', costs:[], trigger:'Whenever this creature attacks',
  raw:`Whenever this creature attacks, create a 1/1 white Soldier creature token that's tapped and attacking. (${grant.sourceName})`,
  effects:[{kind:'token',amount:1,name:'Soldier Token',subtype:'Soldier',power:1,toughness:1,colors:['W'],tapped:true,attacking:true}]
});
