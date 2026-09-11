import {applyMutations} from './mutations';
import {zoneKey} from './seats';

export const resolveUnearth=(state,item,ctx={})=>{
 const source=item.card.originalCard;
 const card=(state[zoneKey(item.controller,'Graveyard')]||[]).find(c=>c.instanceId===source?.instanceId&&
  !!item.sourceGraveyardObjectId&&c.graveyardObjectId===item.sourceGraveyardObjectId);
 const next={...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId),logHistory:[...state.logHistory,
  card?`[Unearth] ${source.name} returns with haste until its delayed exile.`:
   `[Fizzle] Unearth cannot find the same ${source?.name||'card'} in its controller's graveyard.`]};
 return {handled:true,state:applyMutations(next,card?[{type:'MOVE_CARD',cardId:card.instanceId,to:'battlefield',controller:item.controller,
  unearthed:{id:item.instanceId,sourceName:source.name}}]:[],item.controller,{...ctx,resolvingCard:null})};
};
