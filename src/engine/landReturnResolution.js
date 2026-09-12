import {landReturnCandidates} from './landReturnShape';
import {seatIsHuman,labelFor} from './seats';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';

const finish=(state,itemId,id,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId);if(!item)return state;
 const chosen=landReturnCandidates(state,item.controller).find(c=>c.instanceId===id);
 return applyMutations({...state,stack:state.stack.filter(i=>i!==item),logHistory:[...state.logHistory,chosen?
  `[Land return] ${labelFor(item.controller)} returns "${chosen.name}" to its owner's hand.`:
  `[Land return] "${item.card.originalCard.name}": no land is available to return.`]},
 chosen?[{type:'MOVE_CARD',cardId:chosen.instanceId,to:'hand'}]:[],item.controller,{...ctx,resolvingCard:null,forceStackTriggers:true});
};
registerResumer('returnControlledLand',(req,ctx)=>({decide:()=>null,settle:(state,answers)=>finish(state,req.payload.itemId,answers.at(-1)?.answer?.[0],ctx)}));
export const resolveLandReturn=(state,item,ctx={})=>{
 const cards=landReturnCandidates(state,item.controller);
 if(!cards.length||!seatIsHuman(state,item.controller)){
  const sourceId=item.card.originalCard.instanceId;
  const best=[...cards].sort((a,b)=>Number(a.instanceId===sourceId)-Number(b.instanceId===sourceId)||Number(b.tapped)-Number(a.tapped));
  return {handled:true,state:finish(state,item.instanceId,best[0]?.instanceId,ctx)};
 }
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',controller:item.controller,
  who:item.controller,audience:item.controller,sourceCardName:item.card.originalCard.name,
  prompt:'Return a land you control to its owner’s hand.',cards,min:1,max:1,resumeKey:'returnControlledLand',
  remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
};
