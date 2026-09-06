import {allOf,liveSeats,findPermanent} from './seats';
import {computeStatics} from './statics';
import {effectiveTypeLine} from './replacements';

export const combatDamageRecipients=(state,source)=>[...new Set((state.combatPlayerDamageThisTurn||[])
  .filter(hit=>hit.sourceId===source?.instanceId && hit.enteredAt===source?.enteredAt && hit.amount>0 && liveSeats(state).includes(hit.defender))
  .map(hit=>hit.defender))];
export const damagedPlayerWipeTargets=(state,source,x)=>{
 const sides=combatDamageRecipients(state,source),statics=computeStatics(state);
 return allOf(state,'Battlefield').filter(c=>!c.phasedOut && sides.includes(findPermanent(state,c.instanceId)?.seat) &&
   !/\bland\b/i.test(effectiveTypeLine(c,statics)) && (x==null || Math.max(0,Number(c.cmc)||0)===x));
};
