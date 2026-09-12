import {zoneKey} from './seats';
import {computeStatics} from './statics';
import {effectiveTypeLine} from './replacements';

export const upkeepSacrificeShape=ability=>ability?.kind==='triggered'&&ability.effects?.length===1&&
 ability.effects[0].kind==='sacrificeUnlessPermanent'?ability.effects[0]:null;
export const upkeepSacrificeCandidates=(state,item)=>{
 const shape=upkeepSacrificeShape(item.card.ability),statics=computeStatics(state);
 return (state[zoneKey(item.controller,'Battlefield')]||[]).filter(c=>!c.phasedOut&&new RegExp(`\\b${shape.cardType}\\b`,'i').test(effectiveTypeLine(c,statics)));
};
