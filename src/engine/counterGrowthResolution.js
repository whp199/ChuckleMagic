import {counterGrowthAbility} from './counterGrowthShape';
import {findPermanent,seatIsHuman} from './seats';
import {normalizeCounters} from '../services/rules';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';

const current=(state,snapshot)=>{
 const found=findPermanent(state,snapshot?.instanceId);
 return found&&!found.card.phasedOut&&(found.card.enteredAt??null)===(snapshot?.enteredAt??null)?found:null;
};
const graftPair=(state,item)=>{
 const source=current(state,item.card.originalCard),subject=current(state,item.triggerContext?.subject);
 return source&&subject&&!item.triggerContext?.sourceLastKnown&&!item.triggerContext?.subjectLastKnown&&
  normalizeCounters(source.card)['+1/+1']>0?{source,subject}:null;
};
const finish=(state,item,mutations,message,ctx)=>applyMutations({
 ...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId),
 logHistory:[...state.logHistory,`[${item.card.ability.keyword}] "${item.card.originalCard.name}" ${message}.`]
},mutations,item.controller,{...ctx,resolvingCard:null,forceStackTriggers:true});
const settleGraft=(state,itemId,accept,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId);
 if(!item||counterGrowthAbility(item.card?.ability)!=='graft')return state;
 const pair=graftPair(state,item);
 if(!accept||!pair)return finish(state,item,[],accept?'cannot move a counter':'leaves its counters in place',ctx);
 return finish(state,item,[
  {type:'REMOVE_COUNTER',cardId:pair.source.card.instanceId,counterType:'+1/+1',amount:1},
  {type:'ADD_COUNTER',cardId:pair.subject.card.instanceId,counterType:'+1/+1',amount:1}
 ],`moves a +1/+1 counter onto "${pair.subject.card.name}"`,ctx);
};
registerResumer('graft',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>
 settleGraft(state,request.payload.itemId,answers.at(-1)?.answer===0,ctx)}));

export const resolveCounterGrowth=(state,item,ctx={})=>{
 if(counterGrowthAbility(item.card.ability)==='evolve'){
  const source=current(state,item.card.originalCard);
  return {handled:true,state:finish(state,item,source&&!item.triggerContext?.sourceLastKnown?
   [{type:'ADD_COUNTER',cardId:source.card.instanceId,counterType:'+1/+1',amount:1}]:[],
   source?'evolves with a +1/+1 counter':'has left the battlefield',ctx)};
 }
 const pair=graftPair(state,item);
 if(!pair||!seatIsHuman(state,item.controller))return {handled:true,state:settleGraft(state,item.instanceId,
  !!pair&&pair.subject.seat===item.controller,ctx)};
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',
  controller:item.controller,who:item.controller,audience:item.controller,sourceCardName:item.card.originalCard.name,
  choiceLabel:'Graft',choiceNote:`Move a +1/+1 counter from ${pair.source.card.name} onto ${pair.subject.card.name}?`,
  labels:['Move a counter','Leave counters'],min:1,max:1,resumeKey:'graft',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
};
