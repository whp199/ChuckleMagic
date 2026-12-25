import {canTransform,canFlip} from './transform';
import {departureReturnShape} from './departureReturnShape';
import {applyMutations} from './mutations';
import {isEliminated,findPermanent,seatIsHuman} from './seats';
import {PREDEFINED_TOKENS,toMutations} from './abilities';
import {registerResumer} from './resumers';

export const resolveDepartureReturn=(state,item,ctx={},chosen)=>{
 const shape=item.card.isTrigger&&departureReturnShape(item.card.ability);
 if(!shape)return null;
 const link=item.triggerContext?.payload?.departureReturn;
 // EDHREC cluster 551 — every card a merged permanent was carries the link (engine/mutate.js); the one it began as leads.
 const linked=link?.objectId&&!isEliminated(state,link.owner)?(state[link.zoneKey]||[])
  .filter(c=>!c.isToken&&c.departureReturn?.id===link.objectId&&c.departureReturn.zoneKey===link.zoneKey):[];
 const candidate=linked.find(c=>c.instanceId===link.cardId)||linked[0];
 // EDHREC cluster 546 — a return flipped needs a flip card (Homura).
 const target=candidate&&(!shape.transformed||canTransform(candidate))&&(!shape.flipped||canFlip(candidate))?candidate:null;
 // "You may return that card" (Necroskitter): its controller decides as the
 // trigger resolves (CR 603.5); an engine seat takes the creature.
 if(shape.optional&&target&&chosen===undefined&&seatIsHuman(state,item.controller))
  return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',
   controller:item.controller,who:item.controller,audience:item.controller,sourceCardName:item.card.originalCard?.name||item.card.name,
   labels:[`Return ${target.name}`,'Do not return'],min:1,max:1,resumeKey:'departureReturn',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
 if(shape.optional&&target&&chosen===false)
  return {handled:true,state:{...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId),logHistory:[...state.logHistory,
   `[Trigger] "${item.card.originalCard?.name||item.card.name}": return declined.`]}};
 const next={...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId),logHistory:[...state.logHistory,
  target?`[Return] "${target.name}" returns to ${shape.destination==='hand'?"its owner's hand":'the battlefield'}.`:
   `[Return] "${item.triggerContext?.subjectName||item.card.originalCard?.name}" is no longer the card that left the battlefield.`]};
 // EDHREC cluster 142 — the Treasure is created whether or not the card
 // could return ("… and you create a Treasure token", Fake Your Own Death).
 const treasure=shape.treasure?[{type:'CREATE_TOKEN',controller:item.controller,amount:1,name:'Treasure Token',custom:true,...PREDEFINED_TOKENS.treasure}]:[];
 const after=applyMutations(next,[...(target?[{type:'MOVE_CARD',cardId:target.instanceId,to:shape.destination,
  controller:shape.control==='owner'?link.owner:item.controller,...(shape.tapped?{tapped:true}:{}),...(shape.transformed?{transformed:true}:{}),...(shape.flipped?{flipped:true}:{}),
  ...(shape.entryCounters?{entryCounters:shape.entryCounters}:{})},
  ...linked.filter(c=>c!==target).map(c=>({type:'MOVE_CARD',cardId:c.instanceId,to:shape.destination,controller:shape.control==='owner'?link.owner:item.controller,...(shape.tapped?{tapped:true}:{})}))]:[]),...treasure],item.controller,{...ctx,resolvingCard:null,forceStackTriggers:true});
 // EDHREC cluster 280 — "then create a Wicked Role token attached to it" (Not
 // Dead After All): the Role on the returned creature, once it is back.
 if(!target||!shape.role||!findPermanent(after,target.instanceId))return {handled:true,state:after};
 return {handled:true,state:applyMutations(after,toMutations({effects:[{kind:'roleToken',role:shape.role,attach:'it'}]},
  {controller:item.controller,state:after,targetId:target.instanceId,sourceCard:item.card.originalCard||item.card}),item.controller,{...ctx,resolvingCard:null,forceStackTriggers:true})};
};
registerResumer('departureReturn',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>{
 const item=state.stack?.find(i=>i.instanceId===request.payload?.itemId);
 return item?resolveDepartureReturn(state,item,ctx,answers.at(-1)?.answer===0).state:state;
}}));
