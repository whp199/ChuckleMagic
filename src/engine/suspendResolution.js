import {suspendedCard,suspended} from './suspend';
import {seatIsHuman} from './seats';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';

const finish=(state,item,accept,ctx)=>{
 const current=state.stack.find(i=>i.instanceId===item.instanceId);
 if(!current)return state;
 const card=suspendedCard(state,current.card.suspend);
 const next={...state,stack:state.stack.filter(i=>i!==current)};
 return applyMutations(next,accept&&card&&suspended(card)?[{type:'REMOVE_COUNTER',cardId:card.instanceId,counterType:'time',amount:1}]:[],item.controller,ctx);
};
registerResumer('suspendCounter',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>finish(state,request.payload.item,answers.at(-1)?.answer===0,ctx)}));
export const resolveSuspendRemoval=(state,item,ctx={})=>{
 const card=suspendedCard(state,item.card.suspend);
 if(!card||!suspended(card)||!seatIsHuman(state,item.controller))return {handled:true,state:finish(state,item,true,ctx)};
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',
  controller:item.controller,who:item.controller,audience:item.controller,sourceCardName:card.name,
  choiceNote:`An opponent put a card into their graveyard. ${card.name} has ${card.counters.time} time counters.`,
  labels:['Remove a time counter','Keep the time counter'],min:1,max:1,resumeKey:'suspendCounter',remainingSeats:[],answers:[],payload:{item}}}};
};
