import {randomDiscardShape,randomDiscardSpec} from './randomDiscardShape';
import {zoneTargetLegal} from './zoneTargets';
import {seatIsHuman,zoneKey,labelFor} from './seats';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';
const legal=(state,item)=>zoneTargetLegal(state,randomDiscardSpec(item.card.ability),item.controller,item.targetCardId);
const finish=(state,itemId,accept,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId),shape=randomDiscardShape(item?.card.ability);if(!shape)return state;
 const valid=legal(state,item),pool=valid&&accept?[...(state[zoneKey(item.targetCardId,'Hand')]||[])]:[],ids=[];
 for(let i=0;i<shape.amount&&pool.length;i++)ids.push(pool.splice(pool.length===1?0:Math.floor(Math.random()*pool.length),1)[0].instanceId);
 const next={...state,stack:state.stack.filter(i=>i!==item),logHistory:[...state.logHistory,
  `[Random discard] "${item.card.originalCard.name}": ${!valid?'the target is no longer legal':!accept?labelFor(item.controller)+' declines':labelFor(item.targetCardId)+' discards '+ids.length+' card(s) at random'}.`]};
 return applyMutations(next,ids.length?[{type:'DISCARD',controller:item.targetCardId,amount:ids.length,cardIds:ids}]:[],item.controller,
  {...ctx,resolvingCard:null,forceStackTriggers:true});
};
registerResumer('randomDiscard',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>finish(state,request.payload.itemId,answers.at(-1)?.answer===0,ctx)}));
export const resolveRandomDiscard=(state,item,ctx={})=>{
 const shape=randomDiscardShape(item.card.ability),valid=legal(state,item),hand=state[zoneKey(item.targetCardId,'Hand')]||[];
 if(!valid||!hand.length||!shape.optional||!seatIsHuman(state,item.controller))return {handled:true,state:finish(state,item.instanceId,true,ctx)};
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',controller:item.controller,
  who:item.controller,audience:item.controller,sourceCardName:item.card.originalCard.name,choiceLabel:'Random discard',
  choiceNote:`Have ${labelFor(item.targetCardId)} discard ${shape.amount} card(s) at random?`,labels:['Discard at random','Decline'],
  min:1,max:1,resumeKey:'randomDiscard',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
};
