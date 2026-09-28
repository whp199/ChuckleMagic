import { computeStatics } from './statics';
import { effectiveTypeLine, extraTriggerTimes } from './replacements';
import { isEliminated } from './seats';
import { grantedAnnihilatorAbility } from './annihilator';

export const grantedAnnihilatorTriggersFor = (state, event, makeItem) => {
 if (event.type !== 'attack' || !event.subject || isEliminated(state, event.controller)) return [];
 const source = event.subject, statics = computeStatics(state), rec = statics.get(source.instanceId);
 if (source.phasedOut || !/\bcreature\b/i.test(effectiveTypeLine(source, statics))) return [];
 return (rec?.annihilatorValues || []).flatMap((amount, index) =>
  Array.from({ length: 1 + extraTriggerTimes(state, source, event.controller, event, statics) }, () =>
   makeItem(source, event.controller, event, grantedAnnihilatorAbility(source, amount, index))));
};
