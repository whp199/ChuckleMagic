// EDHREC cluster 560 — Poisonous N (CR 702.70): "Whenever this creature
// deals combat damage to a player, that player gets N poison counters."
//
// Unlike toxic (CR 702.180, static replacement/addition beside combat damage),
// poisonous is a triggered ability that uses the stack and stacks per
// instance (CR 702.70b). Printed poisonous compiles via `abilities.js`;
// granted poisonous (Virulent Sliver's "All Sliver creatures have poisonous 1.",
// Snake Cult Initiation's "Enchanted creature has poisonous 3.") emits one
// stack trigger per instance on `combatDamageToPlayer`.

import { computeStatics } from './statics';
import { effectiveTypeLine, extraTriggerTimes } from './replacements';
import { isEliminated } from './seats';

export const grantedPoisonousAbility = (card, amount, index = 0) => ({
  id: `${card.instanceId}#poisonousGrant.${index}`,
  kind: 'triggered',
  timing: 'triggered',
  keyword: 'poisonous',
  grantedKeyword: true,
  trigger: 'Whenever this creature deals combat damage to a player',
  raw: `Poisonous ${amount}`,
  effectText: `That player gets ${amount} poison counter${amount === 1 ? '' : 's'}.`,
  costs: [],
  effects: [{
    kind: 'poison',
    amount,
    who: 'opponent',
    scope: 'damaged',
    raw: `that player gets ${amount} poison counter${amount === 1 ? '' : 's'}`
  }],
  confidence: 'exact'
});

export const grantedPoisonousValues = (card, statics = null) => {
  if (!card || card.phasedOut) return [];
  const rec = statics?.get?.(card.instanceId);
  const staticVals = rec?.poisonousValues || [];
  const tempVals = (card.tempKeywordGrants || [])
    .filter(g => g.keyword === 'poisonous' && Number(g.amount) > 0 && (rec?.abilityLossAt == null || g.timestamp > rec.abilityLossAt))
    .map(g => Number(g.amount));
  const nextTurnVals = (card.nextTurnGrants || [])
    .filter(g => g.keyword === 'poisonous' && Number(g.amount) > 0 &&
      (rec?.abilityLossAt == null || (g.timestamp != null && g.timestamp > rec.abilityLossAt)))
    .map(g => Number(g.amount));
  return [...staticVals, ...tempVals, ...nextTurnVals];
};

export const grantedPoisonousTriggersFor = (state, event, makeItem) => {
  if (!event || event.type !== 'combatDamageToPlayer' || !event.subject ||
      !(Number(event.payload?.damage) > 0) || isEliminated(state, event.controller)) return [];
  const statics = computeStatics(state);
  const card = event.subject;
  if (card.phasedOut || !/\bcreature\b/i.test(effectiveTypeLine(card, statics))) return [];
  const values = grantedPoisonousValues(card, statics);
  if (!values.length) return [];
  const copies = Math.max(0, 1 + extraTriggerTimes(state, card, event.controller, event, statics));
  return values.flatMap((amount, index) =>
    Array.from({ length: copies }, () => makeItem(card, event.controller, event, grantedPoisonousAbility(card, amount, index)))
  );
};
