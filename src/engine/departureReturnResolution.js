import {canTransform,canFlip} from './transform';
import {departureReturnShape} from './departureReturnShape';
import {applyMutations} from './mutations';
import {isEliminated,findPermanent} from './seats';
import {PREDEFINED_TOKENS,toMutations} from './abilities';

export const resolveDepartureReturn=(state,item,ctx={})=>{
 const shape=item.card.isTrigger&&departureReturnShape(item.card.ability);
 if(!shape)return null;
 const link=item.triggerContext?.payload?.departureReturn;
 const candidate=link?.objectId&&!isEliminated(state,link.owner)&&(state[link.zoneKey]||[])
  .find(c=>!c.isToken&&c.instanceId===link.cardId&&c.departureReturn?.id===link.objectId&&c.departureReturn.zoneKey===link.zoneKey);
 // EDHREC cluster 546 — a return flipped needs a flip card (Homura).
 const target=candidate&&(!shape.transformed||canTransform(candidate))&&(!shape.flipped||canFlip(candidate))?candidate:null;
 const next={...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId),logHistory:[...state.logHistory,
  target?`[Return] "${target.name}" returns to ${shape.destination==='hand'?"its owner's hand":'the battlefield'}.`:
   `[Return] "${item.triggerContext?.subjectName||item.card.originalCard?.name}" is no longer the card that left the battlefield.`]};
 // EDHREC cluster 142 — the Treasure is created whether or not the card
 // could return ("… and you create a Treasure token", Fake Your Own Death).
 const treasure=shape.treasure?[{type:'CREATE_TOKEN',controller:item.controller,amount:1,name:'Treasure Token',custom:true,...PREDEFINED_TOKENS.treasure}]:[];
 const after=applyMutations(next,[...(target?[{type:'MOVE_CARD',cardId:target.instanceId,to:shape.destination,
  controller:shape.control==='owner'?link.owner:item.controller,...(shape.tapped?{tapped:true}:{}),...(shape.transformed?{transformed:true}:{}),...(shape.flipped?{flipped:true}:{}),
  ...(shape.entryCounters?{entryCounters:shape.entryCounters}:{})}]:[]),...treasure],item.controller,{...ctx,resolvingCard:null,forceStackTriggers:true});
 // EDHREC cluster 280 — "then create a Wicked Role token attached to it" (Not
 // Dead After All): the Role on the returned creature, once it is back.
 if(!target||!shape.role||!findPermanent(after,target.instanceId))return {handled:true,state:after};
 return {handled:true,state:applyMutations(after,toMutations({effects:[{kind:'roleToken',role:shape.role,attach:'it'}]},
  {controller:item.controller,state:after,targetId:target.instanceId,sourceCard:item.card.originalCard||item.card}),item.controller,{...ctx,resolvingCard:null,forceStackTriggers:true})};
};
