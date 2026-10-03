import { computeStatics } from './statics';
import { effectiveTypeLine, extraTriggerTimes } from './replacements';
import { isEliminated, findPermanent } from './seats';
import { grantedAnnihilatorAbility } from './annihilator';

export const grantedAnnihilatorTriggersFor = (state, event, makeItem) => {
 if (event.type !== 'attack' || !event.subject || isEliminated(state, event.controller)) return [];
 const source = event.subject, statics = computeStatics(state), rec = statics.get(source.instanceId);
 if (source.phasedOut || !/\bcreature\b/i.test(effectiveTypeLine(source, statics))) return [];
 // EDHREC cluster 276 — and a temporary grant (GRANT_TEMP's `annihilator`),
 // unless a later loss of all abilities took it away.
 const temporary = ((findPermanent(state, source.instanceId)?.card || source).tempKeywordGrants || []).filter(g => g.keyword === 'annihilator' && g.amount > 0 &&
  (rec?.abilityLossAt == null || g.timestamp > rec.abilityLossAt)).map(g => g.amount);
 return [...(rec?.annihilatorValues || []), ...temporary].flatMap((amount, index) =>
  Array.from({ length: 1 + extraTriggerTimes(state, source, event.controller, event, statics) }, () =>
   makeItem(source, event.controller, event, grantedAnnihilatorAbility(source, amount, index))));
};
