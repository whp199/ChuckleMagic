import {applyMutations} from './mutations';
import {imprintKey} from './imprint';
import {seatsOf,zoneKey,seatIsHuman} from './seats';
import {registerResumer} from './resumers';

const finish=(state,item,exile,ctx)=>{
 let next={...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId)};
 if(exile){
  next=applyMutations(next,[{type:'MOVE_CARD',cardId:item.targetCardId,to:'exile'}],item.controller,{...ctx,deferStateBasedActions:true});
  const ordinal=1+Math.max(0,...seatsOf(next).flatMap(side=>next[zoneKey(side,'Exile')]||[]).map(c=>c.imprintOrdinal||0));
  for(const side of seatsOf(next))next[zoneKey(side,'Exile')]=(next[zoneKey(side,'Exile')]||[]).map(c=>c.instanceId===item.targetCardId
   ? {...c,imprintedBy:imprintKey(item.card.originalCard),imprintOrdinal:ordinal}:c);
 }
 return applyMutations(next,[],item.controller,{...ctx,resolvingCard:item.card});
};
registerResumer('imprintExile',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>finish(state,request.payload.item,answers.at(-1)?.answer===0,ctx)}));
export const resolveImprint=(state,item,ctx={})=>{
 if(!seatIsHuman(state,item.controller))return finish(state,item,true,ctx);
 return {...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',sourceCardName:item.card.originalCard.name,
  controller:item.controller,who:item.controller,audience:item.controller,labels:['Exile the target creature','Decline'],choiceLabel:'imprint',
  resumeKey:'imprintExile',remainingSeats:[],answers:[],payload:{item}}};
};
