import {evaluateCondition} from './abilities';
import {effectiveStats} from './statics';
import {opponentsOf} from './seats';
import {spellManaValue} from './delayedMana';
import {isEliminated,seatIsHuman,zoneKey,liveSeats,labelFor,findPermanent} from './seats';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';
import {rankForAi} from './cardPick';

// Targets are mandatory at announcement even when returning the card is
// optional. Celestine's changing limit is read at both rules checkpoints.
export const graveyardReturnShape=ability=>{
 if(!['spell','triggered','activated','loyalty'].includes(ability?.kind))return null;
 // EDHREC cluster 67 — Sevinne's Reclamation: "If this spell was cast from a
 // graveyard, you may copy this spell and may choose a new target for the
 // copy" rides the return it follows; the copy step below serves it.
 const paired=ability.effects||[];
 if(ability.kind==='spell'&&paired.length===2&&paired[0].kind==='graveyardReturn'&&paired[1].kind==='selfCopyRider')
  return {...paired[0],destination:paired[0].destination||'battlefield',selfCopy:paired[1]};
 if(ability.effects?.length!==1)return null;
 const atom=ability.effects[0];
 if(atom.kind==='graveyardReturn')return {...atom,destination:atom.destination||'battlefield'};
 if(ability.kind==='spell')return null;
 if(atom.kind==='reanimate'&&/^return target creature card from your graveyard to the battlefield\.?$/i.test(atom.raw||''))
  return {...atom,filter:'creature',optional:!!atom.optional,destination:'battlefield'};
 if(atom.kind==='gyToHandLesser')return {...atom,destination:'hand',lesser:true};
 // Preserve the distinction between a targeted return and choosing a card
 // during resolution (for example, "a creature card").
 // EDHREC cluster 294 — and "another target …", never the source's own card.
 if(atom.kind==='regrowth'&&/^return (?:another )?target (?:artifact|creature|enchantment|permanent) card (?:with mana value \d+ or less )?from your graveyard to your hand\.?$/i.test(atom.raw||''))
  return {...atom,destination:'hand',...(atom.another?{another:true,source:ability.source??null}:{})};
 return null;
};
// EDHREC cluster 183 — the source's live power (Alesha); gone, nothing qualifies.
const sourcePowerOf=(state,ability)=>{
 const live=state&&ability?.source?findPermanent(state,ability.source)?.card:null;
 return live&&!live.phasedOut?effectiveStats(state,live).power:-1;
};
export const graveyardReturnTargetSpec=(ability,triggerContext=null)=>{
 const shape=graveyardReturnShape(ability);
 if(!shape)return null;
 return {zone:'graveyard',ownSideOnly:!shape.anyGraveyard,graveyardIdentity:true,graveyardReturn:true,hint:`${shape.filter==='card'?'':shape.filter+' '}card in ${shape.anyGraveyard?'a':'your'} graveyard`,
  legal:(card,_statics,state,controller)=>{
   // A death event already snapshots the object as it left. A later visit
   // to the battlefield must never replace that trigger's mana-value limit.
   const subject=triggerContext?.subject||triggerContext?.subjectLastKnown;
   const cap=shape.lesser?(subject?spellManaValue({...subject,xValue:0}):0):
    shape.maxManaValue==='lifeGainedThisTurn'?state?.lifeGainedThisTurn?.[controller]||0:
    // EDHREC cluster 183 — Alesha: the source's power now (none once it has left).
    shape.maxManaValue==='sourcePower'?sourcePowerOf(state,ability):shape.maxManaValue??Infinity;
   const type=shape.filter==='permanent'?/\b(?:creature|land|artifact|enchantment|planeswalker|battle)\b/i:
    new RegExp(`\\b${shape.filter}\\b`,'i');
   const value=spellManaValue({...card,xValue:0});
   if(shape.another&&card?.instanceId&&card.instanceId===shape.source)return false;
   return (shape.filter==='card'||type.test(card?.typeLine||''))&&(shape.lesser?value<cap:value<=cap);
  }};
};
const targetFor=(state,item,ability=item.card.ability)=>{
 const spec=graveyardReturnTargetSpec(ability,item.triggerContext);
 const pool=spec?(spec.ownSideOnly?[item.controller]:liveSeats(state)).flatMap(side=>state[zoneKey(side,'Graveyard')]||[]):[];
 return !isEliminated(state,item.controller)&&spec&&pool.find(card=>
  card.instanceId===item.targetCardId&&!!item.targetGraveyardObjectId&&card.graveyardObjectId===item.targetGraveyardObjectId&&
  spec.legal(card,null,state,item.controller));
};
// EDHREC cluster 67 — Sevinne's Reclamation's copy: the other legal cards in
// the caster's graveyard are the copy's targets (the returned card is leaving
// it, and a copy aimed there would fizzle). A human is asked, none declining;
// a practice seat copies at the most expensive. The copy is minted while the
// original is still on the stack (COPY_SPELL reads it there) and lands
// above it; the return follows, its entry triggers above the copy; then the
// original is disposed of. A copy was never cast, so it never copies again.
const COPY_KEY='graveyardReturnCopy';
const copyCandidates=(state,item,ability,target)=>{
 const spec=graveyardReturnTargetSpec(ability,item.triggerContext);
 return (state[zoneKey(item.controller,'Graveyard')]||[]).filter(c=>c.instanceId!==target.instanceId&&spec.legal(c,null,state,item.controller));
};
const copyRequest=(state,item,candidates,ability)=>({type:'resolutionChoice',kind:'cards',controller:item.controller,who:item.controller,audience:item.controller,
 sourceCardName:item.card.originalCard?.name||item.card.name,cards:candidates,selectableIds:candidates.map(c=>c.instanceId),min:0,max:1,
 prompt:`Cast from a graveyard: you may copy "${item.card.name}" — choose the copy's target, or none to decline.`,
 resumeKey:COPY_KEY,remainingSeats:[],answers:[],payload:{itemId:item.instanceId,ability}});
export const validGraveyardReturnCopyRequest=(state,request)=>{
 const item=state.stack?.find(i=>i.instanceId===request.payload?.itemId),ability=request.payload?.ability,shape=graveyardReturnShape(ability);
 if(!item||!shape?.selfCopy||item.controller!==request.controller||item.castFrom!=='graveyard')return false;
 const target=targetFor(state,item,ability);if(!target)return false;
 const expected=copyRequest(state,item,copyCandidates(state,item,ability,target),ability);
 return ['type','kind','who','audience','min','max','selectableIds','prompt','sourceCardName'].every(k=>JSON.stringify(request[k])===JSON.stringify(expected[k]))&&
  request.cards?.length===expected.cards.length&&request.cards.every((c,i)=>c.instanceId===expected.cards[i].instanceId&&c.name===expected.cards[i].name)&&
  request.remainingSeats?.length===0&&request.answers?.length===0;
};
const stampGraveyardObject=(state,id,tag)=>{
 const key=zoneKey(id.split('_')[0],'Graveyard');
 for(const side of liveSeats(state)){
  const k=zoneKey(side,'Graveyard'),card=state[k]?.find(c=>c.instanceId===id);
  if(!card)continue;
  const objectId=card.graveyardObjectId||`${tag}:graveyard`;
  return {state:card.graveyardObjectId?state:{...state,[k]:state[k].map(c=>c===card?{...c,graveyardObjectId:objectId}:c)},objectId,key:k};
 }
 return {state,objectId:null,key};
};
const finish=(state,item,accept,ctx,ability=item.card.ability,copyId=undefined)=>{
 // A stale answer cannot repeat a resolved trigger or operate on a new item.
 const current=state.stack?.find(i=>i.instanceId===item.instanceId);
 if(!current)return state;
 const target=targetFor(state,current,ability),source=current.card.originalCard?.name||current.card.name;
 const shape=graveyardReturnShape(ability),destination=shape.destination;
 const copyable=!!shape.selfCopy&&accept&&!!target&&current.castFrom==='graveyard'&&!current.card.isCopy;
 const candidates=copyable?copyCandidates(state,current,ability,target):[];
 if(copyable&&candidates.length&&copyId===undefined){
  if(seatIsHuman(state,current.controller))return {...state,pendingResolutionChoice:copyRequest(state,current,candidates,ability)};
  copyId=rankForAi(candidates)[0].instanceId;
 }
 let pre=state;
 if(copyable&&copyId&&candidates.some(c=>c.instanceId===copyId)){
  const stamped=stampGraveyardObject(state,copyId,`${current.instanceId}_copy`);
  pre=applyMutations(stamped.state,[{type:'COPY_SPELL',stackItemId:current.instanceId,controller:current.controller,newTargetId:copyId,
   newTargetZone:'graveyard',newTargetGraveyardObjectId:stamped.objectId,sourceName:source}],current.controller,{...ctx,deferStateBasedActions:true});
 }else if(copyable&&candidates.length){
  pre={...state,logHistory:[...state.logHistory,`[Copy] ${labelFor(current.controller)} does not copy "${source}".`]};
 }
 const label=destination==='hand'?'hand':destination==='library'?"the top of its owner's library":'the battlefield';
 const next={...pre,stack:pre.stack.filter(i=>i.instanceId!==current.instanceId),logHistory:[...pre.logHistory,
  !target?`[Fizzle] "${source}" no longer has its targeted card in the graveyard.`:
   accept?`[Resolve] "${source}" returns "${target.name}" to ${label} if possible.`:`[Trigger] "${source}": return declined.`]};
 const returned=applyMutations(next,accept&&target?[{type:'MOVE_CARD',cardId:target.instanceId,to:destination,controller:current.controller,
  ...(destination==='library'?{position:'top'}:{}),...(destination==='battlefield'&&shape.tapped?{tapped:true}:{})}]:[],
  current.controller,{...ctx,resolvingCard:current.card,...(!target?{fizzled:true}:{})});
 if(!accept||!target||!shape.returnedPowerDrain||!evaluateCondition(returned,shape.returnedPowerDrain,current.controller,current.card.originalCard))return returned;
 // Characteristics in the new zone; graveyard/battlefield counters and pumps
 // are not part of a card's power in hand. CDAs still apply there.
 const power=Math.max(0,effectiveStats(returned,{...target,counters:{},tempPower:0,tempToughness:0}).power);
 return applyMutations(returned,opponentsOf(returned,current.controller).map(side=>({type:'CHANGE_LIFE',target:side,amount:-power})),
  current.controller,{...ctx,resolvingCard:null});
};
registerResumer('graveyardReturn', (request,ctx)=>({decide:()=>null,settle:(state,answers)=>
 finish(state,request.payload.item,answers.at(-1)?.answer===0,ctx)}));
registerResumer(COPY_KEY,(request,ctx)=>({decide:()=>null,settle:(state,answers)=>{
 const item=state.stack?.find(i=>i.instanceId===request.payload?.itemId);if(!item)return state;
 const ids=answers.at(-1)?.answer;
 return finish(state,item,true,ctx,request.payload.ability,Array.isArray(ids)&&ids.length?ids[0]:null);
}}));

export const resolveGraveyardReturn=(state,item,ctx={},ability=item.card.ability)=>{
 const target=targetFor(state,item,ability),shape=graveyardReturnShape(ability);
 if(!target||!shape.optional||!seatIsHuman(state,item.controller))return {handled:true,state:finish(state,item,!!target,ctx,ability)};
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',
  controller:item.controller,who:item.controller,audience:item.controller,sourceCardName:item.card.originalCard?.name||item.card.name,
  labels:[`Return ${target.name}`,'Do not return'],min:1,max:1,resumeKey:'graveyardReturn',remainingSeats:[],answers:[],payload:{item}}}};
};
