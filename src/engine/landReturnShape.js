import {zoneKey} from './seats';
import {computeStatics} from './statics';
import {effectiveTypeLine} from './replacements';

export const landReturnShape=ability=>ability?.kind==='triggered'&&ability.effects?.length===1&&
 ability.effects[0].kind==='returnControlledLand'?ability.effects[0]:null;
export const landReturnCandidates=(state,controller)=>{
 const statics=computeStatics(state);
 return (state[zoneKey(controller,'Battlefield')]||[]).filter(c=>!c.phasedOut&&/\bland\b/i.test(effectiveTypeLine(c,statics)));
};
