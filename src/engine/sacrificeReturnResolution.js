import {applyMutations} from './mutations';
import {isEliminated} from './seats';

export const sacrificedReturnCard=(state,record)=>record?.objectId&&!isEliminated(state,record.owner)&&
 (state[record.zoneKey]||[]).find(c=>c.instanceId===record.cardId&&c.sacrificeReturn?.id===record.objectId&&c.sacrificeReturn.zoneKey===record.zoneKey);
export const resolveSacrificeReturn=(state,item,ctx={})=>{
 const record=item.card.sacrificedReturn,target=sacrificedReturnCard(state,record);
 const next={...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId),logHistory:[...state.logHistory,
  target?`[Sacrifice] Return "${record.cardName}" under ${item.controller.toUpperCase()}'s control.`:
   `[Fizzle] "${record.cardName}" is no longer the sacrificed card in its first graveyard or exile zone.`]};
 return {handled:true,state:applyMutations(next,target?[{type:'MOVE_CARD',cardId:target.instanceId,to:'battlefield',controller:item.controller,
  sacrificeReturn:record}]:[],item.controller,{...ctx,resolvingCard:null,forceStackTriggers:true})};
};
