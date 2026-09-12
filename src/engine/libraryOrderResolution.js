import {zoneKey,seatIsHuman,labelFor} from './seats';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';
import {triggeredLibraryOrder} from './libraryOrderShape';

const finish=(state,item,ordered,ctx)=>{
 const key=zoneKey(item.controller,'Library'),library=state[key]||[];
 const next={...state,[key]:[...ordered,...library.slice(ordered.length)],
  stack:state.stack.filter(i=>i.instanceId!==item.instanceId),
  logHistory:[...state.logHistory,`[Library] ${labelFor(item.controller)} looks at the top ${ordered.length} card(s) and puts them back in the chosen order.`]};
 return applyMutations(next,[],item.controller,{...ctx,resolvingCard:null});
};

export const resolveLibraryOrder=(state,item,ctx={})=>{
 const shape=triggeredLibraryOrder(item.card.ability);
 const cards=(state[zoneKey(item.controller,'Library')]||[]).slice(0,shape.count);
 if(!cards.length||!seatIsHuman(state,item.controller))return {handled:true,state:finish(state,item,cards,ctx)};
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',orderCards:true,
  cards,min:cards.length,max:cards.length,controller:item.controller,who:item.controller,audience:item.controller,
  sourceCardName:item.card.originalCard?.name||item.card.name,resumeKey:'libraryOrder',remainingSeats:[],answers:[],payload:{item}}}};
};

registerResumer('libraryOrder',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>{
 const item=request.payload.item,ids=answers.at(-1).answer;
 const current=(state[zoneKey(item.controller,'Library')]||[]).slice(0,request.cards.length);
 if(current.length!==ids.length||current.some(c=>!ids.includes(c.instanceId)))return resolveLibraryOrder(state,item,ctx).state;
 const byId=new Map(current.map(c=>[c.instanceId,c]));return finish(state,item,ids.map(id=>byId.get(id)),ctx);
}}));
