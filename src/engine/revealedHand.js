import {revealedHandShape} from './revealedHandShape';
import {legalPlayerTargets} from './playerProtection';
import {seatIsHuman,zoneKey,labelFor} from './seats';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';
import {orderNewControllerTriggers} from './triggerOrder';

// EDHREC cluster 245 — the picks a reveal asks for, in order: one card of the
// printed types (Thoughtseize's kin), or Distended Mindbender's two — "a
// nonland card with mana value 3 or less and a card with mana value 4 or
// greater" — each from what the earlier picks left.
const picksOf=shape=>shape.picks||[{types:shape.types}];
const matchesPick=(c,pick)=>{
 const tl=c.typeLine||'',mv=Number(c.cmc)||0;
 return (!pick.types||pick.types.some(type=>new RegExp(`\\b${type}\\b`,'i').test(tl)))&&(!pick.nonland||!/\bland\b/i.test(tl))&&
  (pick.mvMax==null||mv<=pick.mvMax)&&(pick.mvMin==null||mv>=pick.mvMin);
};
const pickLabel=pick=>pick.types?`a ${pick.types.join(' or ')} card`:
 `a ${pick.nonland?'nonland ':''}card with mana value ${pick.mvMax!=null?`${pick.mvMax} or less`:`${pick.mvMin} or greater`}`;
export const revealedHandCandidates=(state,item,index=0,chosen=[])=>{
 const shape=revealedHandShape(item.card.ability),pick=picksOf(shape)[index];
 return pick?(state[zoneKey(item.targetCardId,'Hand')]||[]).filter(c=>!chosen.includes(c.instanceId)&&matchesPick(c,pick)):[];
};
const finish=(state,itemId,ids,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId);if(!item)return state;
 const hand=state[zoneKey(item.targetCardId,'Hand')]||[];
 const chosen=[...new Set(ids.filter(Boolean))].filter(id=>hand.some(c=>c.instanceId===id));
 const previousStack=state.stack.filter(i=>i!==item);
 const next=applyMutations({...state,stack:previousStack},chosen.length?[{type:'DISCARD',controller:item.targetCardId,amount:chosen.length,cardIds:chosen}]:[],
  item.controller,{...ctx,resolvingCard:item.card,forceStackTriggers:true,deferTriggerAnnouncement:true});
 return orderNewControllerTriggers(next,previousStack);
};
// The engine seat's pick: the costliest card each pick allows.
const autoPicks=(state,item)=>picksOf(revealedHandShape(item.card.ability)).reduce((chosen,_,index)=>{
 const best=[...revealedHandCandidates(state,item,index,chosen)].sort((a,b)=>(b.cmc||0)-(a.cmc||0))[0];
 return best?[...chosen,best.instanceId]:chosen;
},[]);
const askPick=(state,item,index,chosen,description)=>{
 const picks=picksOf(revealedHandShape(item.card.ability));
 for(let i=index;i<picks.length;i++){
  const cards=revealedHandCandidates(state,item,i,chosen);
  if(!cards.length)continue;
  return {...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',controller:item.controller,
   who:item.controller,audience:item.controller,cards,min:1,max:1,sourceCardName:item.card.originalCard?.name||item.card.name,
   prompt:`${labelFor(item.targetCardId)} revealed: ${description}. Choose ${pickLabel(picks[i])} for that opponent to discard.`,
   resumeKey:'revealedHandDiscard',remainingSeats:[],answers:[],payload:{itemId:item.instanceId,index:i,chosen,description}}};
 }
 return null;
};
registerResumer('revealedHandDiscard',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>{
 const {itemId,index=0,chosen=[],description=''}=request.payload||{};
 const picked=[...chosen,...[answers.at(-1)?.answer?.[0]].filter(Boolean)];
 const item=state.stack.find(i=>i.instanceId===itemId);
 const next=item&&askPick(state,item,index+1,picked,description);
 return next||finish(state,itemId,picked,ctx);
}}));

export const resolveRevealedHand=(state,item,ctx={})=>{
 if(item.targetCardId===item.controller||!legalPlayerTargets(state,item.controller,item.card).includes(item.targetCardId))
  return {handled:true,state:applyMutations({...state,stack:state.stack.filter(i=>i!==item),logHistory:[...state.logHistory,
   `[Fizzle] "${item.card.originalCard?.name||item.card.name}" has no legal opponent target.`]},[],item.controller,{...ctx,resolvingCard:item.card,fizzled:true})};
 const hand=state[zoneKey(item.targetCardId,'Hand')]||[];
 const description=hand.length?hand.map(c=>c.name).join(', '):'an empty hand';
 const next={...state,logHistory:[...state.logHistory,`[Reveal] ${labelFor(item.targetCardId)} reveals ${description}.`]};
 if(!seatIsHuman(state,item.controller))return {handled:true,state:finish(next,item.instanceId,autoPicks(next,item),ctx)};
 return {handled:true,state:askPick(next,item,0,[],description)||finish(next,item.instanceId,[],ctx)};
};
