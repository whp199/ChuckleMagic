import {applyMutations} from './mutations';
import {registerResumer} from './resumers';
import {liveSeats,seatIsHuman,zoneKey,labelFor} from './seats';

const finish=(state,item,id,ctx)=>{
 const eligible=liveSeats(state).flatMap(side=>state[zoneKey(side,'Graveyard')]||[])
  .some(c=>c.instanceId===id&&/\bcreature\b/i.test(c.typeLine||''));
 const popped={...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId)};
 return applyMutations(popped,eligible?[{type:'MOVE_CARD',cardId:id,to:'battlefield',controller:item.controller}]:[],item.controller,{...ctx,resolvingCard:item.card});
};
registerResumer('millReanimate',(request,ctx)=>({decide:()=>null,
 settle:(state,answers)=>finish(state,request.payload.item,answers.at(-1)?.answer?.[0],ctx)}));

export const resolveMillReanimate=(state,item,shape,ctx={})=>{
 const milled=applyMutations(state,liveSeats(state).map(controller=>({type:'MILL',controller,amount:shape.amount})),item.controller,
  {...ctx,resolvingCard:null,deferStateBasedActions:true});
 const cards=liveSeats(milled).flatMap(side=>(milled[zoneKey(side,'Graveyard')]||[])
  .filter(c=>/\bcreature\b/i.test(c.typeLine||'')).map(c=>({...c,targetZoneLabel:`${labelFor(side)}'s graveyard`})));
 if(!cards.length)return {handled:true,state:finish(milled,item,null,ctx)};
 if(!seatIsHuman(milled,item.controller)){
  const best=[...cards].sort((a,b)=>(b.cmc||0)-(a.cmc||0))[0];
  return {handled:true,state:finish(milled,item,best.instanceId,ctx)};
 }
 return {handled:true,state:{...milled,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',cards,min:1,max:1,
  controller:item.controller,who:item.controller,audience:item.controller,sourceCardName:item.card.name,choiceLabel:'return a creature under your control',
  resumeKey:'millReanimate',remainingSeats:[],answers:[],payload:{item}}}};
};
