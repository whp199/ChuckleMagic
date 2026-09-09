import {compiledSpellEffects} from './abilities';
import {aimedPolarity,POLARITY} from './polarity';
import {targetRedirectionShape} from './targetRedirectionSpec';
import {copyTargetSlots,copyTargetCandidates,copyTargetPatch,copyTargetName} from './copyTargets';
import {findPermanent,seatIsHuman} from './seats';
import {applyMutations} from './mutations';
import {observeTargetEvents} from './targetEvents';
import {registerResumer} from './resumers';

const sourceFor=(state,item)=>{
 const original=item.card.originalCard,found=findPermanent(state,original?.instanceId);
 return found&&!found.card.phasedOut&&(found.card.enteredAt??null)===(original?.enteredAt??null)?found:null;
};

// Each entry is one occurrence of the word target. Only its replacement
// must be legal; unrelated targets may already have become illegal (115.7d).
export const singleTargetChanges=(state,original,source)=>{
 const slots=copyTargetSlots(original);
 if(slots.some(slot=>!slot.spec))return null;
 return slots.flatMap((slot,index)=>{
  if(slot.id===source.instanceId||!copyTargetCandidates(state,original,original.controller,slot)
   .some(c=>c.instanceId===source.instanceId))return [];
  const collision=slots.some((other,j)=>j!==index&&other.id===source.instanceId&&
   (slot.distinct||slot.distinctMode!==undefined&&other.mode===slot.distinctMode));
  return collision?[]:[{index,targetId:slot.id,...(slot.mode!==undefined?{mode:slot.mode}:{})}];
 });
};
export const protectiveRedirection=(state,original,source,controller)=>{
 if(!original||original.countered||original.controller===controller||original.chosenModes)return null;
 const effects=original.card.ability?.effects||compiledSpellEffects(original.card).flatMap(a=>a.effects||[]);
 if(aimedPolarity(effects)!==POLARITY.HARM&&!effects.some(e=>['damage','dividedDamage'].includes(e.kind)))return null;
 return (singleTargetChanges(state,original,source)||[]).filter(option=>findPermanent(state,option.targetId)?.seat===controller)
  .sort((a,b)=>(findPermanent(state,b.targetId)?.card.cmc||0)-(findPermanent(state,a.targetId)?.card.cmc||0))[0]||null;
};
const finish=(state,item,ctx,message)=>observeTargetEvents(applyMutations({
 ...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId),
 logHistory:[...state.logHistory,`[Redirect] "${item.card.originalCard?.name||item.card.name}" ${message}.`]
},[],item.controller,ctx));

const settle=(state,itemId,index,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId);
 if(!item||!targetRedirectionShape(item.card?.ability))return state;
 const original=state.stack.find(i=>i.instanceId===item.targetCardId),source=sourceFor(state,item);
 const options=original&&source&&!original.countered?singleTargetChanges(state,original,source.card):[];
 if(!options?.some(option=>option.index===index))return finish(state,item,ctx,'cannot change a target');
 const ids=copyTargetSlots(original).map((slot,i)=>i===index?source.card.instanceId:slot.id);
 const changed={...original,...copyTargetPatch(original,ids,state)};
 return finish({...state,stack:state.stack.map(i=>i===original?changed:i)},item,ctx,
  `changes target ${index+1} of "${original.card.name}" to "${source.card.name}"`);
};
registerResumer('targetRedirection',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>
 settle(state,request.payload.itemId,request.payload.indices[answers.at(-1)?.answer],ctx)}));

export const resolveTargetRedirection=(state,item,ctx={})=>{
 const original=state.stack.find(i=>i.instanceId===item.targetCardId),source=sourceFor(state,item);
 const options=original&&source&&!original.countered?singleTargetChanges(state,original,source.card):[];
 // An unreadable target structure belongs to manual resolution, not a
 // successful no-op. Known targetless objects simply have no occurrences.
 if(options===null)return {handled:false};
 if(options.length<2||!seatIsHuman(state,item.controller))return {handled:true,
  state:settle(state,item.instanceId,(original&&source&&protectiveRedirection(state,original,source.card,item.controller)||options[0])?.index,ctx)};
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',
  controller:item.controller,who:item.controller,audience:item.controller,sourceCardName:item.card.originalCard.name,
  choiceLabel:'target',choiceNote:`Change one target of ${original.card.name} to ${source.card.name}.`,
  labels:options.map(option=>{
   const damage=original.damageAssignments?.find(a=>a.targetId===option.targetId)?.amount;
   return `Target ${option.index+1}${option.mode!==undefined?` (mode ${option.mode+1})`:''}: ${copyTargetName(state,option.targetId)}${damage!==undefined?` — ${damage} damage`:''}`;
  }),
  min:1,max:1,resumeKey:'targetRedirection',remainingSeats:[],answers:[],
  payload:{itemId:item.instanceId,indices:options.map(option=>option.index)}}}};
};
