import {spellManaValue} from './delayedMana';
import {isEliminated,seatIsHuman,zoneKey,liveSeats} from './seats';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';

// Targets are mandatory at announcement even when returning the card is
// optional. Celestine's changing limit is read at both rules checkpoints.
export const graveyardReturnShape=ability=>{
 if(!['triggered','activated','loyalty'].includes(ability?.kind)||ability.effects?.length!==1)return null;
 const atom=ability.effects[0];
 if(atom.kind==='graveyardReturn')return {...atom,destination:atom.destination||'battlefield'};
 if(atom.kind==='reanimate'&&/^return target creature card from your graveyard to the battlefield\.?$/i.test(atom.raw||''))
  return {...atom,filter:'creature',optional:!!atom.optional,destination:'battlefield'};
 if(atom.kind==='gyToHandLesser')return {...atom,destination:'hand',lesser:true};
 // Preserve the distinction between a targeted return and choosing a card
 // during resolution (for example, "a creature card").
 if(atom.kind==='regrowth'&&/^return target (?:artifact|creature|enchantment|permanent) card from your graveyard to your hand\.?$/i.test(atom.raw||''))
  return {...atom,destination:'hand'};
 return null;
};
export const graveyardReturnTargetSpec=(ability,triggerContext=null)=>{
 const shape=graveyardReturnShape(ability);
 if(!shape)return null;
 return {zone:'graveyard',ownSideOnly:!shape.anyGraveyard,graveyardIdentity:true,hint:`${shape.filter} card in ${shape.anyGraveyard?'a':'your'} graveyard`,
  legal:(card,_statics,state,controller)=>{
   // A death event already snapshots the object as it left. A later visit
   // to the battlefield must never replace that trigger's mana-value limit.
   const subject=triggerContext?.subject||triggerContext?.subjectLastKnown;
   const cap=shape.lesser?(subject?spellManaValue({...subject,xValue:0}):0):
    shape.maxManaValue==='lifeGainedThisTurn'?state?.lifeGainedThisTurn?.[controller]||0:shape.maxManaValue??Infinity;
   const type=shape.filter==='permanent'?/\b(?:creature|land|artifact|enchantment|planeswalker|battle)\b/i:
    new RegExp(`\\b${shape.filter}\\b`,'i');
   const value=spellManaValue({...card,xValue:0});
   return type.test(card?.typeLine||'')&&(shape.lesser?value<cap:value<=cap);
  }};
};
const targetFor=(state,item)=>{
 const spec=graveyardReturnTargetSpec(item.card.ability,item.triggerContext);
 const pool=spec?(spec.ownSideOnly?[item.controller]:liveSeats(state)).flatMap(side=>state[zoneKey(side,'Graveyard')]||[]):[];
 return !isEliminated(state,item.controller)&&spec&&pool.find(card=>
  card.instanceId===item.targetCardId&&!!item.targetGraveyardObjectId&&card.graveyardObjectId===item.targetGraveyardObjectId&&
  spec.legal(card,null,state,item.controller));
};
const finish=(state,item,accept,ctx)=>{
 // A stale answer cannot repeat a resolved trigger or operate on a new item.
 const current=state.stack?.find(i=>i.instanceId===item.instanceId);
 if(!current)return state;
 const target=targetFor(state,current),source=current.card.originalCard?.name||current.card.name;
 const destination=graveyardReturnShape(current.card.ability).destination;
 const next={...state,stack:state.stack.filter(i=>i!==current),logHistory:[...state.logHistory,
  !target?`[Fizzle] "${source}" no longer has its targeted card in the graveyard.`:
   accept?`[Trigger] "${source}" returns "${target.name}" to ${destination==='hand'?'hand':'the battlefield'} if possible.`:`[Trigger] "${source}": return declined.`]};
 return applyMutations(next,accept&&target?[{type:'MOVE_CARD',cardId:target.instanceId,to:destination,controller:current.controller}]:[],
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
