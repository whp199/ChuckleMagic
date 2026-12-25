import {seatIsHuman,zoneKey,labelFor} from './seats';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';
import {onceNotDone} from './abilityTriggers';

export const discardDrawShape=ability=>{
 const [cost,gate]=ability?.effects||[],draw=gate?.then?.[0];
 return ability?.effects?.length===2&&cost.kind==='payGate'&&cost.discard===1&&!cost.manaCost&&
  gate.kind==='ifYouDo'&&gate.then.length===1&&draw.kind==='draw'&&draw.who==='you'&&Number.isFinite(draw.amount)?draw:null;
};
const finish=(state,itemId,ids,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId);if(!item)return state;
 const shape=discardDrawShape(item.card.ability),hand=state[zoneKey(item.controller,'Hand')]||[];
 const paid=ids.length===1&&hand.some(c=>c.instanceId===ids[0]);
 const next={...state,stack:state.stack.filter(i=>i!==item),logHistory:[...state.logHistory,
  `[Choice] ${labelFor(item.controller)} ${paid?'discards for':'declines'} "${item.card.originalCard.name}".`]};
 return applyMutations(paid?next:onceNotDone(next,item.card.originalCard.instanceId,item.card.ability),paid?[{type:'DISCARD',controller:item.controller,amount:1,cardIds:ids},
  {type:'DRAW_CARDS',controller:item.controller,amount:shape.amount}]:[],item.controller,{...ctx,resolvingCard:item.card,forceStackTriggers:true});
};
registerResumer('discardDraw',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>
 finish(state,request.payload.itemId,answers.at(-1)?.answer||[],ctx)}));
export const resolveDiscardDraw=(state,item,ctx={})=>{
 const cards=state[zoneKey(item.controller,'Hand')]||[],shape=discardDrawShape(item.card.ability);
 if(!cards.length||!seatIsHuman(state,item.controller)){
  const selected=[...cards].sort((a,b)=>(b.cmc||0)-(a.cmc||0)).slice(0,1).map(c=>c.instanceId);
  return {handled:true,state:finish(state,item.instanceId,selected,ctx)};
 }
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',controller:item.controller,
  who:item.controller,audience:item.controller,cards,min:0,max:1,sourceCardName:item.card.originalCard.name,
  prompt:`You may discard a card to draw ${shape.amount}. Choose none to decline.`,resumeKey:'discardDraw',
  remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
};
