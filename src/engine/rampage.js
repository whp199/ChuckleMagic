// EDHREC cluster 560 — Rampage N (CR 702.23): "Whenever this creature
// becomes blocked, it gets +N/+N until end of turn for each creature blocking
// it beyond the first."
//
// Printed rampage compiles via `abilities.js`; granted rampage (Rapid Fire's
// "until end of turn", Gabriel Angelfire's "until your next upkeep", or a
// static grant) triggers on `becomesBlocked` through `grantedRampageTriggersFor`,
// with each instance triggering separately (CR 702.23b).

import { computeStatics } from './statics';
import { effectiveTypeLine, extraTriggerTimes } from './replacements';
import { isEliminated } from './seats';

export const grantedRampageAbility = (card, amount, index = 0) => ({
  id: `${card.instanceId}#rampageGrant.${index}`,
  kind: 'triggered',
  timing: 'triggered',
  keyword: 'rampage',
  grantedKeyword: true,
  trigger: 'Whenever this creature becomes blocked',
  raw: `Rampage ${amount}`,
  effectText: `This creature gets +${amount}/+${amount} until end of turn for each creature blocking it beyond the first.`,
  costs: [],
  effects: [{ kind: 'rampagePump', amount }],
  confidence: 'exact'
});

export const grantedRampageValues = (card, statics = null) => {
  if (!card || card.phasedOut) return [];
  const rec = statics?.get?.(card.instanceId);
  const staticVals = rec?.rampageValues || [];
  const tempVals = (card.tempKeywordGrants || [])
    .filter(g => g.keyword === 'rampage' && Number(g.amount) > 0 && (rec?.abilityLossAt == null || g.timestamp > rec.abilityLossAt))
    .map(g => Number(g.amount));
  const nextTurnVals = (card.nextTurnGrants || [])
    .filter(g => g.keyword === 'rampage' && Number(g.amount) > 0 &&
      (rec?.abilityLossAt == null || (g.timestamp != null && g.timestamp > rec.abilityLossAt)))
    .map(g => Number(g.amount));
  return [...staticVals, ...tempVals, ...nextTurnVals];
};

export const grantedRampageTriggersFor = (state, event, makeItem) => {
  if (!event || event.type !== 'becomesBlocked' || !event.subject || isEliminated(state, event.controller)) return [];
  const statics = computeStatics(state);
  const card = event.subject;
  if (card.phasedOut || !/\bcreature\b/i.test(effectiveTypeLine(card, statics))) return [];
  const values = grantedRampageValues(card, statics);
  if (!values.length) return [];
  const copies = Math.max(0, 1 + extraTriggerTimes(state, card, event.controller, event, statics));
  return values.flatMap((amount, index) =>
    Array.from({ length: copies }, () => makeItem(card, event.controller, event, grantedRampageAbility(card, amount, index)))
  );
};
