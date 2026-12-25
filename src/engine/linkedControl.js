// Control effects in the order they began (CR 613.7): the last one that still
// applies says who controls the permanent, and when it ends the one before it
// does again. A permanent with a single control effect, taken from its owner,
// keeps the short form instead (`controlUntilEndOfTurn`, `controlSourceId`).
// Imports only leaves so cleanup and phasing can use it without cycles.
import {seatsOf,zoneKey,findPermanent,isEliminated,labelFor} from './seats';
import {ownerOf} from './ownership';
import {turnOrdinal} from './phases';

const CONTROL_LINE = /^you control enchanted (creature|permanent|artifact creature|artifact|land|enchantment|equipment|planeswalker)\.?$/i;
/** Is this printed line a control Aura's "You control enchanted …"? */
export const isControlAuraLine = line => CONTROL_LINE.test(String(line || '').replace(/\s*\([^)]*\)/g, '').trim());
/** Does this permanent print "You control enchanted …" (an Aura, or a bestowed creature)? */
export const controlAuraOf = card => !!card && String(card.rulesText || '').split('\n').some(isControlAuraLine);
/** Is the one control effect on this permanent a control Aura's? */
export const heldByAura = (state, card) => !!card?.controlSourceId && controlAuraOf(findPermanent(state, card.controlSourceId)?.card);
/** Does any control effect apply to this permanent, in either form? */
export const underControlEffect = card => !!(card?.controlEffects || card?.controlSourceId || card?.controlUntilEndOfTurn || Number.isFinite(card?.controlUntilOrdinal));

export const linkedControlShape=ability=>ability?.effects?.length===1&&ability.effects[0].kind==='linkedControlLock'?ability.effects[0]:null;
export const hasControlLock=card=>card?.controlEffects?.some(e=>e.lockAbilitiesAndCombat)===true;
export const withPostControlGrants=(card,keywords)=>hasControlLock(card)?{...card,postControlLockGrants:[...(card.postControlLockGrants||[]),
 ...keywords.map(keyword=>({keyword,afterLocks:card.controlEffects.filter(e=>e.lockAbilitiesAndCombat).map(e=>e.id)}))]}:card;
export const grantedAfterControlLock=(card,keyword)=>(card?.postControlLockGrants||[]).some(grant=>grant.keyword===keyword&&
 (card.controlEffects||[]).filter(e=>e.lockAbilitiesAndCombat).every(e=>grant.afterLocks.includes(e.id)));
export const addControlEffect=(state,card,from,owner,effect)=>{
 let effects=card.controlEffects;
 if(!effects){
  effects=[{controller:underControlEffect(card)?owner:from,base:true}];
  if(underControlEffect(card)){
   const source=findPermanent(state,card.controlSourceId)?.card;
   effects.push({controller:from,endOfTurn:!!card.controlUntilEndOfTurn,...(Number.isFinite(card.controlUntilOrdinal)?{untilOrdinal:card.controlUntilOrdinal}:{}),
    ...(card.controlSourceId?{sourceId:card.controlSourceId,sourceEnteredAt:source?.enteredAt,...(heldByAura(state,card)?{aura:true}:{requiresSourceControl:true})}:{})});
  }
 }
 const next={...card,controlEffects:[...effects,effect]};
 delete next.controlSourceId;delete next.controlUntilEndOfTurn;delete next.controlUntilOrdinal;
 return next;
};
/** Does a control effect that begins now join the ordered list? A lasting one simply replaces what came
 * before it, unless an Aura would otherwise take the permanent again; one that ends must leave the
 * permanent to whoever has it now, who need not be its owner. */
export const joinsControlOrder=(state,card,seat,ends)=>!!card.controlEffects||heldByAura(state,card)||
 ends&&(underControlEffect(card)||ownerOf(card,seat)!==seat);

export const settleLinkedControl=(state,{endOfTurn=false,departedSeat=null}={})=>{
 const seats=seatsOf(state),destinations=new Map(),logs=[];
 let changed=false;
 const put=(key,card)=>{if(!destinations.has(key))destinations.set(key,[]);destinations.get(key).push(card);};
 for(const side of seats)for(const zone of ['Battlefield','PhasedOut']){
  const key=zoneKey(side,zone);
  for(const card of state[key]||[]){
   if(!card.controlEffects){put(key,card);continue;}
   let moved=false;
   const effects=card.controlEffects.map(effect=>{
    // An Aura's static ability is whoever controls the Aura's (CR 109.5).
    const holder=effect.aura&&findPermanent(state,effect.sourceId)?.seat;
    if(!holder||holder===effect.controller)return effect;
    moved=true;return {...effect,controller:holder};
   }).filter(effect=>{
    if(effect.base)return true;
    if(effect.controller===departedSeat||isEliminated(state,effect.controller)||endOfTurn&&effect.endOfTurn)return false;
    if(endOfTurn&&Number.isFinite(effect.untilOrdinal)&&turnOrdinal(state)>=effect.untilOrdinal)return false;
    if(effect.aura){
     // It phases out with what it enchants, and is there again with it.
     if(zone==='PhasedOut')return true;
     const aura=findPermanent(state,effect.sourceId)?.card;
     return !!aura&&!aura.phasedOut&&aura.enteredAt===effect.sourceEnteredAt&&aura.attachedTo===card.instanceId;
    }
    if(!effect.sourceId)return true;
    const found=findPermanent(state,effect.sourceId);
    // EDHREC cluster 535 — "for as long as this artifact remains tapped"
    // (Vedalken Shackles): the source untapped ends it, for good.
    return found&&!found.card.phasedOut&&found.card.enteredAt===effect.sourceEnteredAt&&
     (!effect.requiresSourceControl||found.seat===effect.controller)&&(!effect.requiresSourceTapped||!!found.card.tapped);
   });
   // A player who has left the game controls nothing: it is its owner's again.
   const last=effects.at(-1)?.controller||side,controller=isEliminated(state,last)?ownerOf(card,side):last;
   const current=zone==='PhasedOut'?(card.phasedOutFrom||side):side;
   if(!moved&&effects.length===card.controlEffects.length&&controller===current){put(key,card);continue;}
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
