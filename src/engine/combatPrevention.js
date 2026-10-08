import {findPermanent} from './seats';

// A resolved prevention effect lasts independently of its source. A targeted
// effect follows that battlefield visit through control changes and phasing,
// but cannot protect a later visit of the same physical card.
export const combatPreventionReplacements=state=>(state?.combatPreventionEffects||[]).flatMap(effect=>{
 if(effect.targetCardId){
  const card=findPermanent(state,effect.targetCardId)?.card;
  if(!card||card.phasedOut||(card.enteredAt??null)!==effect.targetEnteredAt)return [];
 }
 // EDHREC cluster 118 — "all damage" rather than combat damage (Obscuring
 // Haze, Riot Control), and a source filter: creatures an opponent controls,
 // or creatures without a subtype (Arachnogenesis, Galadhrim Ambush).
 return [{id:effect.id,source:effect.source,sourceInstanceId:null,side:effect.controller,
  event:'damage',mode:'preventAll',combatOnly:!effect.allDamage,
  // EDHREC cluster 279 — an explicit scope (Comeuppance, Deflecting Palm,
  // Mutational Advantage's shields), a payoff, and a chosen source.
  scope:effect.scope?effect.scope:effect.targetCardId?'fromOrToObject':effect.sourceScope?effect.sourceScope:effect.audience==='you'?'playerOnly':'all',
  ...(effect.reward?{reward:effect.reward}:{}),...(effect.chosenSourceId?{chosenSourceId:effect.chosenSourceId}:{}),
  ...(effect.nonSubtype?{nonSubtype:effect.nonSubtype}:{}),
  // EDHREC cluster 258 — the seat whose creatures are silenced (Encircling Fissure).
  ...(effect.targetSeat?{targetSeat:effect.targetSeat}:{}),
  ...(effect.rewardToken?{rewardToken:effect.rewardToken}:{}),...(effect.sourceColors?{sourceColors:effect.sourceColors}:{}),
  targetCardId:effect.targetCardId,targetEnteredAt:effect.targetEnteredAt}];
});
