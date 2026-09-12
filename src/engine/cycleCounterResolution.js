import {cycleCounterShape} from './cycleCounterShape';
import {announcedTriggerSpec,zoneTargetLegal} from './zoneTargets';
import {findPermanent,seatIsHuman} from './seats';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';
const targetFor=(state,item)=>{
 const hit=findPermanent(state,item.targetCardId);
 return hit&&(hit.card.enteredAt??null)===item.targetEnteredAt&&
  zoneTargetLegal(state,announcedTriggerSpec(item),item.controller,item.targetCardId)?hit:null;
};
const finish=(state,itemId,accept,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId),shape=cycleCounterShape(item?.card.ability);if(!shape)return state;
 const target=accept&&targetFor(state,item);
 return applyMutations({...state,stack:state.stack.filter(i=>i!==item),logHistory:[...state.logHistory,
  `[Cycle] "${item.card.originalCard.name}" ${target?'puts counters on "'+target.card.name+'"':'resolves without placing counters'}.`]},
  target?[{type:'ADD_COUNTER',cardId:target.card.instanceId,amount:shape.amount,counterType:shape.counterType}]:[],item.controller,
  {...ctx,resolvingCard:null,forceStackTriggers:true});
};
registerResumer('cycleCounters',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>finish(state,request.payload.itemId,answers.at(-1)?.answer===0,ctx)}));
export const resolveCycleCounters=(state,item,ctx={})=>{
 const shape=cycleCounterShape(item.card.ability),target=targetFor(state,item);
 if(!target||!shape.optional||!seatIsHuman(state,item.controller))return {handled:true,state:finish(state,item.instanceId,!shape.optional||target?.seat===item.controller,ctx)};
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',controller:item.controller,
  who:item.controller,audience:item.controller,sourceCardName:item.card.originalCard.name,choiceLabel:'Cycling counters',
  choiceNote:`Put ${shape.amount} ${shape.counterType} counters on ${target.card.name}?`,labels:['Put the counters','Decline'],
  min:1,max:1,resumeKey:'cycleCounters',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
};
