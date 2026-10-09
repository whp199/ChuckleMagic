import {drawAfterShape,drawAfterTargetSpec} from './drawAfterShape';
import {zoneTargetLegal} from './zoneTargets';
import {applyMutations} from './mutations';
import {seatIsHuman,zoneKey,labelFor} from './seats';
import {registerResumer} from './resumers';
import {putBackChoice} from './putBackPolicy';

const pop=(state,item)=>({...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId)});
const finishDiscard=(state,itemId,ids,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId),shape=drawAfterShape(item?.card?.ability);
 if(!item||!shape?.target)return state;
 return applyMutations(pop(state,item),[{type:'DISCARD',controller:item.targetCardId,amount:shape.discard,cardIds:ids}],
  item.controller,{...ctx,resolvingCard:null,forceStackTriggers:true});
};
registerResumer('drawAfterDiscard',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>
 finishDiscard(state,request.payload.itemId,answers.at(-1)?.answer||[],ctx)}));

// EDHREC cluster 464 — the cards put back on top, in the order chosen: the
// last one chosen is the top card. The log counts them and never names them.
const finishPutBack=(state,itemId,ids,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId),shape=drawAfterShape(item?.card?.ability);
 if(!item||!shape?.putBack)return state;
 const seat=item.controller,hand=state[zoneKey(seat,'Hand')]||[],chosen=ids.filter(id=>hand.some(c=>c.instanceId===id));
 return applyMutations({...pop(state,item),logHistory:[...state.logHistory,
  `${labelFor(seat)} puts ${chosen.length} card${chosen.length===1?'':'s'} from their hand on top of their library.`]},
  chosen.map(cardId=>({type:'MOVE_CARD',cardId,to:'library',controller:seat,position:'top',unrevealed:true})),seat,{...ctx,resolvingCard:null,forceStackTriggers:true});
};
registerResumer('drawAfterPutBack',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>
 finishPutBack(state,request.payload.itemId,answers.at(-1)?.answer||[],ctx)}));

export const resolveDrawAfter=(state,item,ctx={})=>{
 const shape=drawAfterShape(item.card.ability),target=shape.target?item.targetCardId:item.controller;
 if(shape.target&&!zoneTargetLegal(state,drawAfterTargetSpec(item.card.ability),item.controller,target))return {
  handled:true,state:applyMutations({...pop(state,item),logHistory:[...state.logHistory,
   `[Fizzle] "${item.card.originalCard.name}" has no legal player target.`]},[],item.controller,{...ctx,resolvingCard:null})};
 return {handled:true,state:applyMutations(state,[{type:'DRAW_CARDS',controller:target,amount:shape.draw},
  {type:'FINISH_DRAW_AFTER',stackItemId:item.instanceId}],item.controller,
  {...ctx,resolvingCard:null,deferStateBasedActions:true,deferTriggerAnnouncement:true,forceStackTriggers:true})};
};

// The ordinary draw continuation carries this step across replacement/reveal
// choices. It must not count the hand or ask for discards before drawing ends.
export const finishDrawAfter=(state,item,rawCtx={})=>{
 const shape=drawAfterShape(item?.card?.ability);
 if(!shape)return state;
 const ctx={...rawCtx,deferStateBasedActions:false,deferTriggerAnnouncement:false};
 const next=state,target=shape.target?item.targetCardId:item.controller;
 const hand=next[zoneKey(target,'Hand')]||[];
 if(shape.putBack){
  const count=Math.min(shape.putBack,hand.length);
  if(!seatIsHuman(next,target)||!count)return finishPutBack(next,item.instanceId,putBackChoice(next,target,hand,count).map(c=>c.instanceId),ctx);
  return {...next,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',controller:item.controller,
   who:target,audience:target,sourceCardName:item.card.originalCard.name,cards:hand,min:count,max:count,
   prompt:`Choose ${count} card${count===1?'':'s'} to put on top of your library — the last one chosen is the top card.`,
   resumeKey:'drawAfterPutBack',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}};
 }
 if(shape.handSizeLifeLoss)return applyMutations(pop(next,item),
  [{type:'CHANGE_LIFE',target,amount:-hand.length}],item.controller,{...ctx,resolvingCard:null,forceStackTriggers:true});
 if(!seatIsHuman(next,target)||!hand.length)return finishDiscard(next,item.instanceId,
  [...hand].sort((a,b)=>(b.cmc||0)-(a.cmc||0)).slice(0,shape.discard).map(c=>c.instanceId),ctx);
 return {...next,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',controller:item.controller,
  who:target,audience:target,sourceCardName:item.card.originalCard.name,cards:hand,min:Math.min(shape.discard,hand.length),
  max:Math.min(shape.discard,hand.length),prompt:`Choose ${Math.min(shape.discard,hand.length)} cards to discard.`,
  resumeKey:'drawAfterDiscard',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}};
};
