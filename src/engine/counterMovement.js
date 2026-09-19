import {counterMovementShape,counterUtility} from './counterMovementShape';
import {sequencedTargetSpecs} from './abilities';
import {sequencedTargetLegal} from './sequencedTargets';
import {findPermanent,seatIsHuman} from './seats';
import {normalizeCounters} from '../services/rules';
import {computeStatics} from './statics';
import {effectiveTypeLine} from './replacements';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';

const movementTargets=(state,item)=>{
  if(!item||item.countered||!item.card?.isAbility||!counterMovementShape(item.card.ability))return null;
  const specs=sequencedTargetSpecs(item.card.ability),ids=item.targetCardIds;
  if(!specs||ids?.length!==2||ids[0]===ids[1])return null;
  const statics=computeStatics(state),hits=ids.map(id=>findPermanent(state,id));
  if(hits.some((hit,i)=>!hit||hit.card.phasedOut||
    !sequencedTargetLegal(state,specs[i],ids[i],item.card.originalCard,item.controller,statics)||
    item.fixedTargetRefs?.[i]&&(hit.card.enteredAt??null)!==item.fixedTargetRefs[i].enteredAt))return null;
  return hits;
};
const counterKinds=(state,item)=>{
  const hits=movementTargets(state,item);return hits?Object.keys(normalizeCounters(hits[0].card)):[];
};
export const expectedCounterMovementRequest=(state,item)=>{
  const kinds=counterKinds(state,item);if(!kinds.length)return null;
  const [from,to]=movementTargets(state,item),controller=item.controller;
  return {type:'resolutionChoice',kind:'options',controller,who:controller,audience:controller,
    sourceCardName:item.card.originalCard.name,choiceLabel:'counter to move',
    choiceNote:`Move one counter from ${from.card.name} to ${to.card.name}.`,
    labels:kinds.map(kind=>`${kind} counter`),min:1,max:1,resumeKey:'counterMovement',remainingSeats:[],answers:[],
    payload:{itemId:item.instanceId,counterTypes:kinds}};
};
const settle=(state,item,kind,ctx)=>{
  const hits=movementTargets(state,item),valid=hits&&normalizeCounters(hits[0].card)[kind]>0;
  const next={...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId),logHistory:[...state.logHistory,
    valid?`[Counter] ${item.card.originalCard.name} moves one ${kind} counter from ${hits[0].card.name} to ${hits[1].card.name}.`:
      `[Counter] ${item.card.originalCard.name} moves no counter: both targets and a counter must be available.`]};
  return valid?applyMutations(next,[{type:'REMOVE_COUNTER',cardId:hits[0].card.instanceId,counterType:kind,amount:1},
    {type:'ADD_COUNTER',cardId:hits[1].card.instanceId,counterType:kind,amount:1}],item.controller,ctx):next;
};
export const resolveCounterMovement=({state,item,ctx})=>{
  const request=expectedCounterMovementRequest(state,item);
  if(!request)return {handled:true,state:settle(state,item,null,ctx)};
  if(seatIsHuman(state,item.controller))return {handled:true,state:{...state,pendingResolutionChoice:request}};
  const [from,to]=movementTargets(state,item),map=computeStatics(state);
  const score=kind=>(to.seat===item.controller?1:-1)*counterUtility(kind,to.card,effectiveTypeLine(to.card,map))-
    counterUtility(kind,from.card,effectiveTypeLine(from.card,map));
  const kind=[...request.payload.counterTypes].sort((a,b)=>score(b)-score(a))[0];
  return {handled:true,state:settle(state,item,kind,ctx)};
};
registerResumer('counterMovement',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>{
  const item=state.stack.find(i=>i.instanceId===request.payload.itemId);
  if(!item)return state;
  const expected=expectedCounterMovementRequest(state,item);
  const index=answers.at(-1)?.answer,kind=request.payload.counterTypes[index];
  if(expected&&expected.payload.counterTypes[index]!==kind)return state;
  return settle(state,item,kind,ctx);
}}));
