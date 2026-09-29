import {revealedHandShape} from './revealedHandShape';
import {legalPlayerTargets} from './playerProtection';
import {seatIsHuman,zoneKey,labelFor} from './seats';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';
import {orderNewControllerTriggers} from './triggerOrder';

export const revealedHandCandidates=(state,item)=>{
 const shape=revealedHandShape(item.card.ability);
 return (state[zoneKey(item.targetCardId,'Hand')]||[]).filter(c=>shape.types.some(type=>new RegExp(`\\b${type}\\b`,'i').test(c.typeLine||'')));
};
const finish=(state,itemId,id,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId);if(!item)return state;
 const chosen=revealedHandCandidates(state,item).find(c=>c.instanceId===id);
 const previousStack=state.stack.filter(i=>i!==item);
 const next=applyMutations({...state,stack:previousStack},chosen?[{type:'DISCARD',controller:item.targetCardId,amount:1,cardIds:[id]}]:[],
  item.controller,{...ctx,resolvingCard:item.card,forceStackTriggers:true,deferTriggerAnnouncement:true});
 return orderNewControllerTriggers(next,previousStack);
};
registerResumer('revealedHandDiscard',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>
 finish(state,request.payload.itemId,answers.at(-1)?.answer?.[0],ctx)}));

export const resolveRevealedHand=(state,item,ctx={})=>{
 if(item.targetCardId===item.controller||!legalPlayerTargets(state,item.controller,item.card).includes(item.targetCardId))
  return {handled:true,state:applyMutations({...state,stack:state.stack.filter(i=>i!==item),logHistory:[...state.logHistory,
   `[Fizzle] "${item.card.originalCard?.name||item.card.name}" has no legal opponent target.`]},[],item.controller,{...ctx,resolvingCard:item.card,fizzled:true})};
 const hand=state[zoneKey(item.targetCardId,'Hand')]||[],cards=revealedHandCandidates(state,item);
 const description=hand.length?hand.map(c=>c.name).join(', '):'an empty hand';
 const next={...state,logHistory:[...state.logHistory,`[Reveal] ${labelFor(item.targetCardId)} reveals ${description}.`]};
 if(!cards.length||!seatIsHuman(state,item.controller))return {handled:true,state:finish(next,item.instanceId,
  [...cards].sort((a,b)=>(b.cmc||0)-(a.cmc||0))[0]?.instanceId,ctx)};
 return {handled:true,state:{...next,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',controller:item.controller,
  who:item.controller,audience:item.controller,cards,min:1,max:1,sourceCardName:item.card.originalCard?.name||item.card.name,
  prompt:`${labelFor(item.targetCardId)} revealed: ${description}. Choose a creature or planeswalker card for that opponent to discard.`,
  resumeKey:'revealedHandDiscard',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
};
