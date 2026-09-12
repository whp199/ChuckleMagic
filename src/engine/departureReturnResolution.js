import {canTransform} from './transform';
import {departureReturnShape} from './departureReturnShape';
import {applyMutations} from './mutations';
import {isEliminated} from './seats';

export const resolveDepartureReturn=(state,item,ctx={})=>{
 const shape=item.card.isTrigger&&departureReturnShape(item.card.ability);
 if(!shape)return null;
 const link=item.triggerContext?.payload?.departureReturn;
 const candidate=link?.objectId&&!isEliminated(state,link.owner)&&(state[link.zoneKey]||[])
  .find(c=>!c.isToken&&c.instanceId===link.cardId&&c.departureReturn?.id===link.objectId&&c.departureReturn.zoneKey===link.zoneKey);
 const target=candidate&&(!shape.transformed||canTransform(candidate))?candidate:null;
 const next={...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId),logHistory:[...state.logHistory,
  target?`[Return] "${target.name}" returns to ${shape.destination==='hand'?"its owner's hand":'the battlefield'}.`:
   `[Return] "${item.triggerContext?.subjectName||item.card.originalCard?.name}" is no longer the card that left the battlefield.`]};
 return {handled:true,state:applyMutations(next,target?[{type:'MOVE_CARD',cardId:target.instanceId,to:shape.destination,
  controller:shape.control==='owner'?link.owner:item.controller,...(shape.tapped?{tapped:true}:{}),...(shape.transformed?{transformed:true}:{})}]:[],item.controller,{...ctx,resolvingCard:null,forceStackTriggers:true})};
};
