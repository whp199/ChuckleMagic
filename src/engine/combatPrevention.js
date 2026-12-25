import {turnBeginsFor} from './phases';
import {findPermanent,liveSeats} from './seats';

// A resolved prevention effect lasts independently of its source. A targeted
// effect follows that battlefield visit through control changes and phasing,
// but cannot protect a later visit of the same physical card.
// EDHREC cluster 536 — a shield "until your next turn" (Kiora, the Crashing
// Wave; Morningtide's Light) outlasts the turn it was made in: what is left of
// the turn's prevention effects as the turn `upcoming` begins (phases.js).
export const lastingPreventions=(effects,upcoming)=>(effects||[]).filter(effect=>effect.until&&!turnBeginsFor(upcoming,effect.until));

export const combatPreventionReplacements=state=>(state?.combatPreventionEffects||[]).flatMap(effect=>{
 // EDHREC cluster 536 — a shield read as printed (engine/shieldShape.js): the
 // damage layer asks each event against its groups and the objects it names.
 if(effect.shield)return [{id:effect.id,source:effect.source,sourceInstanceId:null,side:effect.controller,event:'damage',mode:'preventAll',
  combatOnly:!effect.allDamage,scope:'shield',shield:effect.shield,refs:effect.refs||{}}];
 if(effect.targetCardId){
  const card=findPermanent(state,effect.targetCardId)?.card;
  if(!card||card.phasedOut||(card.enteredAt??null)!==effect.targetEnteredAt)return [];
 }
 // EDHREC cluster 525 — a shield of the next N damage (Eiganjo Castle): its
 // own ledger, fresh with each collection, so the simultaneous damage of one
 // batch shares what is left; each use is reported to be spent from the state.
 if(effect.remaining!=null&&!(effect.remaining>0))return [];
 // EDHREC cluster 536 — a redirection shield (CR 614.9): while the permanent
 // or player the damage goes to is still there, the next N is dealt to it
 // instead (preventionRewards.js `redirect`); gone, the shield does nothing.
 if(effect.redirect){
  const to=effect.redirect.cardId?findPermanent(state,effect.redirect.cardId)?.card:null;
  if(effect.redirect.cardId?!to||to.phasedOut||(to.enteredAt??null)!==effect.redirect.enteredAt:!liveSeats(state).includes(effect.redirect.seat))return [];
  return [{id:effect.id,source:effect.source,sourceInstanceId:null,side:effect.controller,event:'damage',mode:'redirectNext',combatOnly:false,scope:'toObject',
   targetCardId:effect.targetCardId,targetEnteredAt:effect.targetEnteredAt,shield:{left:effect.remaining},reward:{kind:'redirect',...effect.redirect}}];
 }
 const next=effect.remaining>0?{shield:{left:effect.remaining},reward:{kind:'spendShield'}}:{};
 // EDHREC cluster 118 — "all damage" rather than combat damage (Obscuring
 // Haze, Riot Control), and a source filter: creatures an opponent controls,
 // or creatures without a subtype (Arachnogenesis, Galadhrim Ambush).
 return [{id:effect.id,source:effect.source,sourceInstanceId:null,side:effect.controller,
  event:'damage',mode:next.shield?'preventNext':'preventAll',combatOnly:!effect.allDamage,
  // EDHREC cluster 279 — an explicit scope (Comeuppance, Deflecting Palm,
  // Mutational Advantage's shields), a payoff, and a chosen source.
  scope:effect.scope?effect.scope:effect.targetCardId?'fromOrToObject':effect.sourceScope?effect.sourceScope:effect.audience==='you'?'playerOnly':'all',
  ...(effect.reward?{reward:effect.reward}:{}),...(effect.chosenSourceId?{chosenSourceId:effect.chosenSourceId}:{}),
  ...(effect.nonSubtype?{nonSubtype:effect.nonSubtype}:{}),
  // EDHREC cluster 258 — the seat whose creatures are silenced (Encircling Fissure).
  ...(effect.targetSeat?{targetSeat:effect.targetSeat}:{}),
  ...(effect.rewardToken?{rewardToken:effect.rewardToken}:{}),...(effect.sourceColors?{sourceColors:effect.sourceColors}:{}),
  targetCardId:effect.targetCardId,targetEnteredAt:effect.targetEnteredAt,...next}];
});
