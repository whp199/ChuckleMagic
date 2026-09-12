import {findPermanent} from './seats';

// A resolved prevention effect lasts independently of its source. A targeted
// effect follows that battlefield visit through control changes and phasing,
// but cannot protect a later visit of the same physical card.
export const combatPreventionReplacements=state=>(state?.combatPreventionEffects||[]).flatMap(effect=>{
 if(effect.targetCardId){
  const card=findPermanent(state,effect.targetCardId)?.card;
  if(!card||card.phasedOut||(card.enteredAt??null)!==effect.targetEnteredAt)return [];
 }
 return [{id:effect.id,source:effect.source,sourceInstanceId:null,side:effect.controller,
  event:'damage',mode:'preventAll',combatOnly:true,scope:effect.targetCardId?'fromOrToObject':effect.audience==='you'?'playerOnly':'all',
  ...(effect.rewardToken?{rewardToken:effect.rewardToken}:{}),
  targetCardId:effect.targetCardId,targetEnteredAt:effect.targetEnteredAt}];
});
