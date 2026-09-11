import {isEliminated,seatIsHuman,zoneKey,labelFor} from './seats';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';

// Keep the entire looked-at group in place until both piles have an order.
// Every choice is private and serializable; no priority occurs between them.
const finish=(state,data,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===data.itemId);if(!item)return state;
 const key=zoneKey(item.controller,'Library'),library=state[key]||[];
 const same=data.lookedIds.every((id,i)=>library[i]?.instanceId===id);
 const byId=new Map(library.map(card=>[card.instanceId,card]));
 const next={...state,stack:state.stack.filter(i=>i!==item),
  ...(same&&!isEliminated(state,item.controller)?{[key]:[
   ...data.topOrder.map(id=>byId.get(id)),...library.slice(data.lookedIds.length),...data.bottomOrder.map(id=>byId.get(id))]}:{}),
  logHistory:[...state.logHistory,`[Scry] ${labelFor(item.controller)} finishes looking at ${data.lookedIds.length} card(s).`]};
 return applyMutations(next,[],item.controller,{...ctx,resolvingCard:item.card});
};
const nextChoice=(state,data,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===data.itemId);if(!item)return state;
 if(isEliminated(state,item.controller))return finish(state,data,ctx);
 const library=state[zoneKey(item.controller,'Library')]||[];
 if(!data.lookedIds.every((id,i)=>library[i]?.instanceId===id))return finish(state,data,ctx);
 if(data.stage==='top'){
  const remaining=data.lookedIds.filter(id=>!data.bottomIds.includes(id)&&!data.topOrder.includes(id));
  if(remaining.length<=1)return nextChoice(state,{...data,stage:'bottom',topOrder:[...data.topOrder,...remaining]},ctx);
 }
 if(data.stage==='bottom'){
  const remaining=data.bottomIds.filter(id=>!data.bottomOrder.includes(id));
  if(remaining.length<=1)return finish(state,{...data,bottomOrder:[...data.bottomOrder,...remaining]},ctx);
 }
 const ids=data.stage==='choose'?data.lookedIds:data.stage==='top'?
  data.lookedIds.filter(id=>!data.bottomIds.includes(id)&&!data.topOrder.includes(id)):
  data.bottomIds.filter(id=>!data.bottomOrder.includes(id));
 const cards=ids.map(id=>library.find(c=>c.instanceId===id));
 return {...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',controller:item.controller,
  who:item.controller,audience:item.controller,sourceCardName:item.card.originalCard?.name||item.card.name,
  cards,min:data.stage==='choose'?0:1,max:data.stage==='choose'?cards.length:1,
  prompt:data.stage==='choose'?'Choose any cards to put on the bottom. The others stay on top.':
   `Choose the next card for the ${data.stage}. First chosen will be drawn first.`,
  resumeKey:'scryOrder',remainingSeats:[],answers:[],payload:data}};
};
registerResumer('scryOrder',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>{
 const data=request.payload,answer=answers.at(-1)?.answer;
 if(!Array.isArray(answer))return state;
 return nextChoice(state,data.stage==='choose'?{...data,stage:'top',bottomIds:answer}:
  {...data,[data.stage==='top'?'topOrder':'bottomOrder']:[...data[data.stage==='top'?'topOrder':'bottomOrder'],...answer]},ctx);
}}));

export const resolveScry=(state,item,amount,ctx={})=>{
 const library=state[zoneKey(item.controller,'Library')]||[],looked=library.slice(0,amount);
 const data={itemId:item.instanceId,lookedIds:looked.map(c=>c.instanceId),stage:'choose',bottomIds:[],topOrder:[],bottomOrder:[]};
 if(!looked.length)return finish(state,data,ctx);
 if(!seatIsHuman(state,item.controller)){
  const hasLands=(state[zoneKey(item.controller,'Battlefield')]||[]).filter(c=>!c.phasedOut&&/\bland\b/i.test(c.typeLine)).length>=4;
  const bottom=looked.filter(c=>hasLands&&/\bland\b/i.test(c.typeLine)).map(c=>c.instanceId);
  return finish(state,{...data,topOrder:data.lookedIds.filter(id=>!bottom.includes(id)),bottomOrder:bottom},ctx);
 }
 return nextChoice(state,data,ctx);
};
