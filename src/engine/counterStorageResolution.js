import {counterStorageShape} from './counterStorageShape';
import {counterUtility} from './counterMovementShape';
import {findPermanent,seatIsHuman} from './seats';
import {normalizeCounters} from '../services/rules';
import {computeStatics} from './statics';
import {effectiveTypeLine} from './replacements';
import {announcedTriggerSpec,zoneTargetLegal} from './zoneTargets';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';
const sourceOf=(state,item)=>{
  const old=item.card.originalCard,hit=findPermanent(state,old.instanceId);
  return hit&&!hit.card.phasedOut&&!item.triggerContext?.sourceLastKnown&&
    (hit.card.enteredAt??null)===(old.enteredAt??null)?hit:null;
};
const transferPair=(state,item)=>{
  const source=sourceOf(state,item),target=findPermanent(state,item.targetCardId);
  return source&&target&&target.card.instanceId!==source.card.instanceId&&
    (target.card.enteredAt??null)===(item.targetEnteredAt??null)&&
    zoneTargetLegal(state,announcedTriggerSpec(item),item.controller,item.targetCardId)?{source,target}:null;
};
const finish=(state,item,mutations,detail,ctx)=>applyMutations({...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId),
  logHistory:[...state.logHistory,`[Counters] ${item.card.originalCard.name} ${detail}.`]},mutations,item.controller,
  {...ctx,resolvingCard:null,forceStackTriggers:true});
export const expectedCounterStorageRequest=(state,item)=>{
  if(!item||item.countered||counterStorageShape(item.card?.ability)?.kind!=='moveSelfCounters')return null;
  const pair=transferPair(state,item);
  if(!pair||!Object.keys(normalizeCounters(pair.source.card)).length)return null;
  const controller=item.controller;
  return {type:'resolutionChoice',kind:'options',controller,who:controller,audience:controller,
    sourceCardName:item.card.originalCard.name,choiceLabel:'move all counters',
    choiceNote:`Move all counters from ${pair.source.card.name} onto ${pair.target.card.name}?`,
    labels:['Move all counters','Leave counters'],min:1,max:1,resumeKey:'counterStorage',remainingSeats:[],answers:[],
    payload:{itemId:item.instanceId}};
};
const settleTransfer=(state,item,accept,ctx)=>{
  const pair=transferPair(state,item),kinds=pair?Object.entries(normalizeCounters(pair.source.card)):[];
  if(!accept||!pair||!kinds.length)return finish(state,item,[],'leaves its counters unchanged',ctx);
  return finish(state,item,[...kinds.map(([counterType,amount])=>({type:'REMOVE_COUNTER',cardId:pair.source.card.instanceId,counterType,amount})),
    ...kinds.map(([counterType,amount])=>({type:'ADD_COUNTER',cardId:pair.target.card.instanceId,counterType,amount}))],
    `moves all its counters onto ${pair.target.card.name}`,ctx);
};
export const resolveCounterStorage=(state,item,ctx={})=>{
  if(counterStorageShape(item.card.ability)?.kind==='storeDepartedCounters'){
    const source=sourceOf(state,item),subject=item.triggerContext?.subjectLastKnown||item.triggerContext?.subject;
    const counters=normalizeCounters(subject);
    return {handled:true,state:finish(state,item,source?Object.entries(counters).map(([counterType,amount])=>
      ({type:'ADD_COUNTER',cardId:source.card.instanceId,counterType,amount})):[],source?'receives the departed creature’s counters':'has left the battlefield',ctx)};
  }
  const request=expectedCounterStorageRequest(state,item);
  if(!request)return {handled:true,state:settleTransfer(state,item,false,ctx)};
  if(seatIsHuman(state,item.controller))return {handled:true,state:{...state,pendingResolutionChoice:request}};
  const pair=transferPair(state,item),map=computeStatics(state),targetType=effectiveTypeLine(pair.target.card,map),sourceType=effectiveTypeLine(pair.source.card,map);
  const score=Object.entries(normalizeCounters(pair.source.card)).reduce((score,[kind,count])=>score+count*(
    (pair.target.seat===item.controller?1:-1)*counterUtility(kind,pair.target.card,targetType)-
    (pair.source.seat===item.controller?1:-1)*counterUtility(kind,pair.source.card,sourceType)),0);
  return {handled:true,state:settleTransfer(state,item,score>0,ctx)};
};
registerResumer('counterStorage',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>{
  const item=state.stack.find(i=>i.instanceId===request.payload.itemId);
  return item&&counterStorageShape(item.card?.ability)?.kind==='moveSelfCounters'?settleTransfer(state,item,answers.at(-1)?.answer===0,ctx):state;
}}));
