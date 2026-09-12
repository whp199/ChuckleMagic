import {graveyardArrivalEffect} from './graveyardTriggerShape';
import {seatIsHuman,isEliminated} from './seats';
import {applyMutations} from './mutations';
import {isLifeLocked} from './playerProtection';
import {registerResumer} from './resumers';
import {interveningConditionHolds} from './abilityTriggers';

const canDrain=(state,item)=>!isEliminated(state,item.triggerContext.subjectController)&&!isLifeLocked(state,item.triggerContext.subjectController);
const finish=(state,itemId,accept,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId);if(!item)return state;
 const effect=graveyardArrivalEffect(item.card.ability),draw=effect.kind==='graveyardArrivalDraw';
 const valid=interveningConditionHolds(item.card.ability,{state,controller:item.controller,sourceCard:item.card.originalCard,sourceLastKnown:item.triggerContext?.sourceLastKnown});
 const mutations=accept&&valid&&(draw||canDrain(state,item))?(draw?[{type:'DRAW_CARDS',controller:item.controller,amount:effect.amount}]:[
  {type:'CHANGE_LIFE',target:item.triggerContext.subjectController,amount:-effect.amount},
  {type:'CHANGE_LIFE',target:item.controller,amount:effect.gain}]):[];
 return applyMutations({...state,stack:state.stack.filter(i=>i.instanceId!==itemId),logHistory:[...state.logHistory,
  `[Graveyard] "${item.card.originalCard.name}" ${mutations.length?'resolves its graveyard trigger':'declines or no longer meets its condition'}.`]},
 mutations,item.controller,{...ctx,resolvingCard:null,forceStackTriggers:true});
};
registerResumer('graveyardDrain',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>finish(state,request.payload.itemId,answers.at(-1).answer===0,ctx)}));
export const resolveGraveyardTrigger=(state,item,ctx={})=>{
 const effect=graveyardArrivalEffect(item.card.ability);
 if(effect.kind==='graveyardArrivalDraw'||!seatIsHuman(state,item.controller))return {handled:true,state:finish(state,item.instanceId,true,ctx)};
 if(!canDrain(state,item))return {handled:true,state:finish(state,item.instanceId,false,ctx)};
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',controller:item.controller,who:item.controller,audience:item.controller,
  sourceCardName:item.card.originalCard.name,choiceLabel:'Life drain',choiceNote:`Have ${item.triggerContext.subjectController.toUpperCase()} lose ${effect.amount} life and gain ${effect.gain} life?`,
  labels:['Drain life','Decline'],min:1,max:1,resumeKey:'graveyardDrain',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
};
