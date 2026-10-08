import {zoneKey} from './seats';
import {computeStatics} from './statics';
import {effectiveTypeLine} from './replacements';

export const landReturnShape=ability=>ability?.kind==='triggered'&&ability.effects?.length===1&&
 ability.effects[0].kind==='returnControlledLand'?ability.effects[0]:null;
// EDHREC cluster 375 — and a creature (Whitemane Lion, Shrieking Drake) or
// any permanent (Kor Skyfisher) its controller controls, itself included.
export const landReturnCandidates=(state,controller,cardType='land')=>{
 const statics=computeStatics(state);
 return (state[zoneKey(controller,'Battlefield')]||[]).filter(c=>!c.phasedOut&&
  (cardType==='permanent'||new RegExp(`\\b${cardType}\\b`,'i').test(effectiveTypeLine(c,statics))));
};
