import {spellManaValue} from './delayedMana';
import {isEliminated,seatIsHuman,zoneKey} from './seats';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';

// Targets are mandatory at announcement even when returning the card is
// optional. Celestine's changing limit is read at both rules checkpoints.
export const graveyardReturnShape=ability=>ability?.kind==='triggered'&&ability.effects?.length===1&&
 ability.effects[0].kind==='graveyardReturn'?ability.effects[0]:null;
export const graveyardReturnTargetSpec=ability=>{
 const shape=graveyardReturnShape(ability);
 if(!shape)return null;
 return {zone:'graveyard',ownSideOnly:true,graveyardIdentity:true,hint:`${shape.filter} card in your graveyard`,
  legal:(card,_statics,state,controller)=>{
   const cap=shape.maxManaValue==='lifeGainedThisTurn'?state?.lifeGainedThisTurn?.[controller]||0:shape.maxManaValue??Infinity;
   const type=shape.filter==='permanent'?/\b(?:creature|land|artifact|enchantment|planeswalker|battle)\b/i:
    new RegExp(`\\b${shape.filter}\\b`,'i');
   return type.test(card?.typeLine||'')&&spellManaValue({...card,xValue:0})<=cap;
  }};
};
const targetFor=(state,item)=>{
 const spec=graveyardReturnTargetSpec(item.card.ability);
 return !isEliminated(state,item.controller)&&spec&&(state[zoneKey(item.controller,'Graveyard')]||[]).find(card=>
  card.instanceId===item.targetCardId&&!!item.targetGraveyardObjectId&&card.graveyardObjectId===item.targetGraveyardObjectId&&
  spec.legal(card,null,state,item.controller));
};
const finish=(state,item,accept,ctx)=>{
 // A stale answer cannot repeat a resolved trigger or operate on a new item.
 const current=state.stack?.find(i=>i.instanceId===item.instanceId);
 if(!current)return state;
 const target=targetFor(state,current),source=current.card.originalCard?.name||current.card.name;
 const next={...state,stack:state.stack.filter(i=>i!==current),logHistory:[...state.logHistory,
  !target?`[Fizzle] "${source}" no longer has its targeted card in the graveyard.`:
   accept?`[Trigger] "${source}" returns "${target.name}" if it can enter.`:`[Trigger] "${source}": return declined.`]};
 return applyMutations(next,accept&&target?[{type:'MOVE_CARD',cardId:target.instanceId,to:'battlefield',controller:current.controller}]:[],
  current.controller,{...ctx,resolvingCard:current.card});
};
registerResumer('graveyardReturn', (request,ctx)=>({decide:()=>null,settle:(state,answers)=>
 finish(state,request.payload.item,answers.at(-1)?.answer===0,ctx)}));

export const resolveGraveyardReturn=(state,item,ctx={})=>{
 const target=targetFor(state,item),shape=graveyardReturnShape(item.card.ability);
 if(!target||!shape.optional||!seatIsHuman(state,item.controller))return {handled:true,state:finish(state,item,!!target,ctx)};
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',
  controller:item.controller,who:item.controller,audience:item.controller,sourceCardName:item.card.originalCard?.name||item.card.name,
  labels:[`Return ${target.name}`,'Do not return'],min:1,max:1,resumeKey:'graveyardReturn',remainingSeats:[],answers:[],payload:{item}}}};
};
