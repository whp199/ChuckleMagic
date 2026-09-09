import {liveSeats,zoneKey} from './seats';
import {sharedExileKey} from './sharedExileShape';
import {applyMutations} from './mutations';

export const resolveSharedExile=(state,item,ctx={})=>{
 const source=item.card.originalCard;
 const spec=item.card.sharedExileTop||{key:sharedExileKey(source),sourceName:source.name,affected:'all'};
 const sides=spec.affected==='all'?liveSeats(state):liveSeats(state).filter(side=>side===spec.affected);
 const mutations=sides.flatMap(side=>{
  const card=state[zoneKey(side,'Library')]?.[0];
  return card?[{type:'MOVE_CARD',cardId:card.instanceId,to:'exile',sharedExileLink:{sharedSource:spec.key,sourceName:spec.sourceName}}]:[];
 });
 return {handled:true,state:applyMutations({...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId)},mutations,item.controller,ctx)};
};
