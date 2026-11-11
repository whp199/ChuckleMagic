// Ordered control effects for source-bound theft. A later takeover changes
// control without erasing an earlier effect's separate ability/combat limits.
// Imports only seat helpers so cleanup and phasing can use it without cycles.
import {seatsOf,zoneKey,findPermanent,isEliminated,labelFor} from './seats';

export const linkedControlShape=ability=>ability?.effects?.length===1&&ability.effects[0].kind==='linkedControlLock'?ability.effects[0]:null;
export const hasControlLock=card=>card?.controlEffects?.some(e=>e.lockAbilitiesAndCombat)===true;
export const withPostControlGrants=(card,keywords)=>hasControlLock(card)?{...card,postControlLockGrants:[...(card.postControlLockGrants||[]),
 ...keywords.map(keyword=>({keyword,afterLocks:card.controlEffects.filter(e=>e.lockAbilitiesAndCombat).map(e=>e.id)}))]}:card;
export const grantedAfterControlLock=(card,keyword)=>(card?.postControlLockGrants||[]).some(grant=>grant.keyword===keyword&&
 (card.controlEffects||[]).filter(e=>e.lockAbilitiesAndCombat).every(e=>grant.afterLocks.includes(e.id)));
export const addControlEffect=(state,card,from,owner,effect)=>{
 let effects=card.controlEffects;
 if(!effects){
  effects=[{controller:card.controlSourceId||card.controlUntilEndOfTurn?owner:from,base:true}];
  if(card.controlSourceId||card.controlUntilEndOfTurn){
   const source=findPermanent(state,card.controlSourceId)?.card;
   effects.push({controller:from,endOfTurn:!!card.controlUntilEndOfTurn,
    ...(card.controlSourceId?{sourceId:card.controlSourceId,sourceEnteredAt:source?.enteredAt,requiresSourceControl:true}:{})});
  }
 }
 const next={...card,controlEffects:[...effects,effect]};
 delete next.controlSourceId;delete next.controlUntilEndOfTurn;
 return next;
};

export const settleLinkedControl=(state,{endOfTurn=false,departedSeat=null}={})=>{
 const seats=seatsOf(state),destinations=new Map(),logs=[];
 let changed=false;
 const put=(key,card)=>{if(!destinations.has(key))destinations.set(key,[]);destinations.get(key).push(card);};
 for(const side of seats)for(const zone of ['Battlefield','PhasedOut']){
  const key=zoneKey(side,zone);
  for(const card of state[key]||[]){
   if(!card.controlEffects){put(key,card);continue;}
   const effects=card.controlEffects.filter(effect=>{
    if(effect.base)return true;
    if(effect.controller===departedSeat||isEliminated(state,effect.controller)||endOfTurn&&effect.endOfTurn)return false;
    if(!effect.sourceId)return true;
    const found=findPermanent(state,effect.sourceId);
    // EDHREC cluster 535 — "for as long as this artifact remains tapped"
    // (Vedalken Shackles): the source untapped ends it, for good.
    return found&&!found.card.phasedOut&&found.card.enteredAt===effect.sourceEnteredAt&&
     (!effect.requiresSourceControl||found.seat===effect.controller)&&(!effect.requiresSourceTapped||!!found.card.tapped);
   });
   const controller=effects.at(-1)?.controller||side;
   const current=zone==='PhasedOut'?(card.phasedOutFrom||side):side;
   if(effects.length===card.controlEffects.length&&controller===current){put(key,card);continue;}
   changed=true;
   const next={...card,controlEffects:effects};
   if(effects.length===1)delete next.controlEffects;
   if(controller!==current&&seats.includes(controller)&&!isEliminated(state,controller)){
    delete next.suspendHaste;delete next.ringBearer;
    Object.assign(next,{summoningSickness:true,attacking:false,blocking:null,blockedBy:[]});
    next.controlledSinceUpkeep=state.upkeepsBegun?.[controller]||0;
    delete next.attackingWalkerId;delete next.attackingPlayer;
    if(zone==='PhasedOut')next.phasedOutFrom=controller;
    put(zone==='PhasedOut'?key:zoneKey(controller,'Battlefield'),next);
    logs.push(`[Control] "${card.name}" returns to ${labelFor(controller)} as a control effect ends.`);
   }else put(key,next);
  }
 }
 if(!changed)return state;
 const next={...state,logHistory:[...(state.logHistory||[]),...logs]};
 for(const side of seats)for(const zone of ['Battlefield','PhasedOut']){
  const key=zoneKey(side,zone);if(state[key]||destinations.has(key))next[key]=destinations.get(key)||[];
 }
 return next;
};
