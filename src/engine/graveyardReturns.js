import { hasMutate } from './mutate';
import {evaluateCondition,returnedForLife,toMutations} from './abilities';
import {computeStatics,effectiveStats} from './statics';
import {effectiveTypeLine} from './replacements';
import {opponentsOf} from './seats';
import {spellManaValue} from './delayedMana';
import {isEliminated,seatIsHuman,zoneKey,liveSeats,labelFor,findPermanent} from './seats';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';
import {rankForAi} from './cardPick';
import {playerCountersOf} from './playerCounters';
import {matchesFilter} from './abilityCosts';
import {cardColors} from './colors';
import {applyAfterReturn,entryOverrides,isOfCreatureType,nounAllows} from './returnedCreature';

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
 // EDHREC cluster 326 — a return to the hand with riders that aim at nothing
 // after it (Unnatural Restoration's proliferate, Revive the Shire's Food,
 // Sam's Desperate Rescue's Ring, Spawnbed Protector's Scions): served after
 // the card is returned. A subtype may narrow it ("target Eldrazi creature card").
 const RIDERS=['proliferate','token','ringTempts','draw'];
 const regrown=paired[0]?.kind==='regrowth'&&/^[Rr]eturn (another |up to one )?target (?:([A-Z][\w-]*) )?(artifact|creature|enchantment|permanent|nonland permanent) card from your graveyard to your hand\.?$/.exec(paired[0].raw||'');
 if(['spell','triggered'].includes(ability.kind)&&paired.length>1&&regrown&&paired.slice(1).every(e=>RIDERS.includes(e.kind)&&(e.kind!=='draw'||!e.who||e.who==='you')&&!e.target))
  return {...paired[0],destination:'hand',filter:regrown[3],...(regrown[2]?{subtypes:[regrown[2]]}:{}),
   ...(regrown[1]==='up to one '?{targetMin:0,optional:false}:{}),...(regrown[1]==='another '?{another:true,source:ability.source??null}:{}),riders:paired.slice(1)};
 // EDHREC cluster 326 — Elspeth Conquers Death III: the counter its type takes.
 if(paired.length===2&&paired[0].kind==='graveyardReturn'&&paired[1].kind==='returnedCounterByType'&&ability.kind!=='spell')
  return {...paired[0],destination:paired[0].destination||'battlefield',entryCounterByType:paired[1].byType};
 // EDHREC cluster 465 — Beacon of Unrest: the spell shuffles itself into its
 // owner's library after the return, a rider like the ones above.
 // EDHREC cluster 558 — and Vat Emergence's "Proliferate." after its return
 // from any graveyard: the creature is on the battlefield before the counters
 // are chosen, so it may have one to grow.
 if(ability.kind==='spell'&&paired.length===2&&paired[0].kind==='graveyardReturn'&&['shuffleSelfIntoLibrary','proliferate'].includes(paired[1].kind)&&!paired[1].times)
  return {...paired[0],destination:paired[0].destination||'battlefield',riders:[paired[1]]};
 // "… You lose 2 life." after the return (Junji, the Midnight Sky).
 if(ability.kind!=='spell'&&returnedForLife(paired))return {...paired[0],destination:paired[0].destination||'battlefield',riders:[paired[1]]};
 if(ability.effects?.length!==1)return null;
 const atom=ability.effects[0];
 // EDHREC cluster 326 — "another" is never the source's own card.
 if(atom.kind==='graveyardReturn')return {...atom,destination:atom.destination||'battlefield',...(atom.another?{source:ability.source??null}:{})};
 if(ability.kind==='spell')return null;
 if(atom.kind==='reanimate'&&/^return target creature card from your graveyard to the battlefield\.?$/i.test(atom.raw||''))
  return {...atom,filter:'creature',optional:!!atom.optional,destination:'battlefield'};
 if(atom.kind==='gyToHandLesser')return {...atom,destination:'hand',lesser:true};
 // Preserve the distinction between a targeted return and choosing a card
 // during resolution (for example, "a creature card").
 // EDHREC cluster 294 — and "another target …", never the source's own card.
 // EDHREC cluster 551 — and "with mutate" (Otrimi).
 // … or any card at all, once a price has been paid (Greenwarden of Murasa).
 if(atom.kind==='regrowth'&&ability.reflexive&&/^return target card from your graveyard to your hand\.?$/i.test(atom.raw||''))
  return {...atom,filter:'card',destination:'hand'};
 // An activated ability's "target Aura or Equipment card", "target Bat, Lizard,
 // Rat, or Squirrel card": the target is chosen as it is activated (CR 602.2b);
 // a trigger's as it is put on the stack (CR 603.3d).
 const named=['activated','triggered'].includes(ability.kind)&&atom.kind==='regrowth';
 const upTo=/^return up to one /i.test(atom.raw||'')?{targetMin:0,optional:false}:{};
 const listed=named&&/^return (?:up to one )?(?:another )?target ([a-z]+(?:, [a-z]+)*,? or [a-z]+) card from your graveyard to your hand\.?$/i.exec(atom.raw||'');
 if(listed)return {...atom,filter:listed[1].toLowerCase(),destination:'hand',...upTo,...(atom.another?{another:true,source:ability.source??null}:{})};
 if(atom.kind==='regrowth'&&/^return (?:another )?target (?:artifact|creature|enchantment|permanent|instant or sorcery) card (?:with mana value \d+ or less |with mutate |with infect )?from your graveyard to your hand\.?$/i.test(atom.raw||''))
  return {...atom,destination:'hand',...(atom.another?{another:true,source:ability.source??null}:{})};
 // "Return target card", "target historic card" (Samwise), "target Zombie card",
 // "target basic land card": aimed before the cost is paid, so what pays for it
 // is never the card it returns (Codex Shredder; CR 602.2b, 601.2c, 601.2h).
 const worded=named&&/^return (?:up to one )?(?:another )?target (?:([\w-]+(?: [\w-]+)?) )?card from your graveyard to your hand\.?$/i.exec(atom.raw||'');
 if(worded)return {...atom,filter:'card',...(worded[1]?{words:worded[1]}:{}),destination:'hand',...upTo,...(atom.another?{another:true,source:ability.source??null}:{})};
 return null;
};
// EDHREC cluster 183 — the source's live power (Alesha); gone, nothing qualifies.
const sourcePowerOf=(state,ability,triggerContext)=>{
 const live=state&&ability?.source?findPermanent(state,ability.source)?.card:null;
 // "When this creature dies, you may exile it. When you do, …" (Sandbender
 // Scavengers): what it last had (CR 608.2h).
 const gone=!live&&ability?.reflexive?triggerContext?.subject:null;
 if(gone&&gone.instanceId===ability.source)return Number(gone.lastKnownPower??gone.power)||0;
 return live&&!live.phasedOut?effectiveStats(state,live).power:-1;
};
export const graveyardReturnTargetSpec=(ability,triggerContext=null)=>{
 const shape=graveyardReturnShape(ability);
 if(!shape)return null;
 // EDHREC cluster 326 — a subtype narrows the card, or spares one (Heliod's God).
 const words=`${shape.legendary===true?'legendary ':shape.legendary===false?'nonlegendary ':''}${shape.colors?shape.colors.join(' or ')+' ':''}${shape.alsoType?shape.alsoType+' ':''}${shape.subtypes?shape.subtypes.join(shape.subtypes.length===2?' or ':', ')+' ':''}${shape.words?shape.words+' ':''}${shape.filter==='card'?'':shape.filter+' '}card${shape.withMutate?' with mutate':''}${shape.withInfect?' with infect':''}`;
 const named=(list,card)=>list.some(s=>isOfCreatureType(card,s));
 return {zone:'graveyard',ownSideOnly:!shape.anyGraveyard,graveyardIdentity:true,graveyardReturn:true,
  // EDHREC cluster 424 — Meren: an engine seat aims first at a card its counters return to the battlefield.
  ...(shape.elseHandOverCounters?{elseHandOverCounters:shape.elseHandOverCounters}:{}),
  // EDHREC cluster 326 — "up to one target": none may be chosen; a seat aims at its own card.
  ...(shape.targetMin===0?{min:0,max:1,beneficialTarget:true}:{}),hint:`${words} in ${shape.anyGraveyard?'a':'your'} graveyard`,
  legal:(card,_statics,state,controller)=>{
   // A death event already snapshots the object as it left. A later visit
   // to the battlefield must never replace that trigger's mana-value limit.
   const subject=triggerContext?.subject||triggerContext?.subjectLastKnown;
   const cap=shape.lesser?(subject?spellManaValue({...subject,xValue:0}):0):
    shape.maxManaValue==='lifeGainedThisTurn'?state?.lifeGainedThisTurn?.[controller]||0:
    // EDHREC cluster 183 — Alesha: the source's power now (none once it has left).
    shape.maxManaValue==='sourcePower'?sourcePowerOf(state,ability,triggerContext):shape.maxManaValue??Infinity;
   const type=shape.filter==='permanent'?/\b(?:creature|land|artifact|enchantment|planeswalker|battle)\b/i:
    // EDHREC cluster 326 — "nonland permanent".
    shape.filter==='nonland permanent'?/^(?!.*\bland\b).*\b(?:creature|artifact|enchantment|planeswalker|battle)\b/i:
    // EDHREC cluster 544 — "nonbattle permanent" (Invasion of Tolvada).
    shape.filter==='nonbattle permanent'?/^(?!.*\bbattle\b).*\b(?:creature|land|artifact|enchantment|planeswalker)\b/i:
    // EDHREC cluster 326 — "creature or planeswalker card".
    new RegExp(`\\b(?:${shape.filter.split(/,?\s+or\s+|,\s+/).join('|')})\\b`,'i');
   const value=spellManaValue({...card,xValue:0});
   if(shape.another&&card?.instanceId&&card.instanceId===shape.source)return false;
   if(shape.subtypes&&!named(shape.subtypes,card)||shape.exceptSubtype&&named([shape.exceptSubtype],card))return false;
   if(shape.words&&!matchesFilter(card,shape.words,null)&&!(/^[A-Z][\w-]*$/.test(shape.words)&&named([shape.words],card)))return false;
   if(shape.withMutate&&!hasMutate(card))return false;
   if(!nounAllows(shape,card,cardColors))return false;
   // EDHREC cluster 558 — a card that prints infect (Corpse Cur).
   if(shape.withInfect&&!((card?.keywords||[]).some(k=>/^infect$/i.test(k))||/(?:^|\n)infect\b/i.test(card?.rulesText||'')))return false;
   return (shape.filter==='card'||type.test(card?.typeLine||''))&&(shape.lesser?value<cap:value<=cap);
  }};
};
const targetFor=(state,item,ability=item.card.ability)=>{
 const spec=graveyardReturnTargetSpec(ability,item.triggerContext);
 const pool=spec?(spec.ownSideOnly?[item.controller]:liveSeats(state)).flatMap(side=>state[zoneKey(side,'Graveyard')]||[]):[];
 return !isEliminated(state,item.controller)&&spec&&pool.find(card=>
  // A part spliced onto another spell names a card that was never given an
  // object id: both sides without one are the same visit.
  card.instanceId===item.targetCardId&&(card.graveyardObjectId??null)===(item.targetGraveyardObjectId??null)&&
  spec.legal(card,null,state,item.controller));
};
/** The card a return to the hand still finds, as the move another effect's rung makes after its own. */
export const graveyardReturnMove=(state,item,ability)=>{
 const target=targetFor(state,item,ability);
 return target?[{type:'MOVE_CARD',cardId:target.instanceId,to:'hand',controller:item.controller}]:[];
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
// Emeria Shepherd: with the right land the battlefield is offered instead of
// the hand; the player says which, a seat takes the battlefield.
const battlefieldOffered=(state,item,shape)=>{
 const subject=item.triggerContext?.subject;
 if(!shape?.battlefieldIfSubject||!subject)return false;
 const land=findPermanent(state,subject.instanceId)?.card||subject;
 return new RegExp(`\\b${shape.battlefieldIfSubject}\\b`,'i').test(effectiveTypeLine(land,computeStatics(state)));
};
const finish=(state,item,accept,ctx,ability=item.card.ability,copyId=undefined,toHand=false)=>{
 // A stale answer cannot repeat a resolved trigger or operate on a new item.
 const current=state.stack?.find(i=>i.instanceId===item.instanceId);
 if(!current)return state;
 const target=targetFor(state,current,ability),source=current.card.originalCard?.name||current.card.name;
 const shape=graveyardReturnShape(ability);
 // EDHREC cluster 424 — Meren of Clan Nel Toth: the battlefield while the
 // card's mana value is at most the controller's experience counters, the
 // hand otherwise, read as it resolves.
 const destination=shape.elseHandOverCounters&&target?(spellManaValue({...target,xValue:0})<=
  (Number(playerCountersOf(state,current.controller)[shape.elseHandOverCounters])||0)?'battlefield':'hand'):!toHand&&target&&battlefieldOffered(state,current,shape)?'battlefield':shape.destination;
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
 const label=destination==='hand'?'hand':destination==='library'?"the top of its owner's library":destination==='libraryBottom'?"the bottom of its owner's library":'the battlefield';
 // EDHREC cluster 326 — "up to one" announced with none: nothing to return,
 // nothing fizzles, and the riders still follow.
 const none=shape.targetMin===0&&!current.targetCardId;
 const next={...pre,stack:pre.stack.filter(i=>i.instanceId!==current.instanceId),logHistory:[...pre.logHistory,
  none?`[Resolve] "${source}" has no target and returns nothing.`:
  !target?`[Fizzle] "${source}" no longer has its targeted card in the graveyard.`:
   accept?`[Resolve] "${source}" returns "${target.name}" to ${label} if possible.`:`[Trigger] "${source}": return declined.`]};
 // EDHREC cluster 326 — a counter it returns with (Metamorphosis Fanatic's
 // lifelink, Yuna's finality, the counter Elspeth Conquers Death's type
 // takes), and the riders after it.
 const riders=shape.riders?.length&&(target||none)?toMutations({effects:shape.riders},{controller:current.controller,sourceCard:current.card.originalCard||current.card,state:next}):[];
 const byType=shape.entryCounterByType&&target?(/\bcreature\b/i.test(target.typeLine||'')?shape.entryCounterByType.creature:
  /\bplaneswalker\b/i.test(target.typeLine||'')?shape.entryCounterByType.planeswalker:null):null;
 const counter=destination==='battlefield'?shape.entryCounter||byType:null;
 // EDHREC cluster 384 — the bottom of its owner's library (Barkform Harvester).
 const returned=applyMutations(next,[...(accept&&target?[{type:'MOVE_CARD',cardId:target.instanceId,to:destination==='libraryBottom'?'library':destination,
  controller:shape.ownersControl?target.owner||current.controller:current.controller,...(destination==='battlefield'?entryOverrides(shape,source):{}),
  ...(destination==='library'?{position:'top'}:destination==='libraryBottom'?{position:'bottom'}:{}),...(destination==='battlefield'&&shape.tapped?{tapped:true}:{}),
  ...(destination==='battlefield'&&shape.entersAs?{entryAddedTypes:shape.entersAs.types,...(shape.entersAs.colors?{entryAddedColors:shape.entersAs.colors}:{})}:{})},
  ...(counter?[{type:'ADD_COUNTER',cardId:target.instanceId,counterType:counter,amount:1}]:[])]:[]),...riders],
  current.controller,{...ctx,resolvingCard:current.card,...(!target&&!none?{fizzled:true}:{})});
 if(accept&&target&&shape.gainOf){
  const live=findPermanent(returned,target.instanceId)?.card;
  const stats=effectiveStats(returned,live||{...target,counters:{},tempPower:0,tempToughness:0});
  const amount=Math.max(0,shape.gainOf==='mana value'?spellManaValue({...target,xValue:0}):Number(stats[shape.gainOf])||0);
  return amount?applyMutations(returned,[{type:'CHANGE_LIFE',target:current.controller,amount}],current.controller,{...ctx,resolvingCard:null}):returned;
 }
 // What the card goes on to say of the creature, once it is back.
 if(accept&&target&&destination==='battlefield'&&(shape.after||shape.keywords))
  return applyAfterReturn(returned,shape,target.instanceId,current.controller,current.card.originalCard||current.card,
   {toMutations,applyMutations,card:target,ctx:{...ctx,resolvingCard:null}});
 if(!accept||!target||!shape.returnedPowerDrain||!evaluateCondition(returned,shape.returnedPowerDrain,current.controller,current.card.originalCard))return returned;
 // Characteristics in the new zone; graveyard/battlefield counters and pumps
 // are not part of a card's power in hand. CDAs still apply there.
 const power=Math.max(0,effectiveStats(returned,{...target,counters:{},tempPower:0,tempToughness:0}).power);
 return applyMutations(returned,opponentsOf(returned,current.controller).map(side=>({type:'CHANGE_LIFE',target:side,amount:-power})),
  current.controller,{...ctx,resolvingCard:null});
};
registerResumer('graveyardReturn', (request,ctx)=>({decide:()=>null,settle:(state,answers)=>
 finish(state,request.payload.item,request.payload.places?answers.at(-1)?.answer<2:answers.at(-1)?.answer===0,ctx,undefined,undefined,!!request.payload.places&&answers.at(-1)?.answer===1)}));
registerResumer(COPY_KEY,(request,ctx)=>({decide:()=>null,settle:(state,answers)=>{
 const item=state.stack?.find(i=>i.instanceId===request.payload?.itemId);if(!item)return state;
 const ids=answers.at(-1)?.answer;
 return finish(state,item,true,ctx,request.payload.ability,Array.isArray(ids)&&ids.length?ids[0]:null);
}}));

export const resolveGraveyardReturn=(state,item,ctx={},ability=item.card.ability)=>{
 const target=targetFor(state,item,ability),shape=graveyardReturnShape(ability);
 if(!target||!shape.optional||!seatIsHuman(state,item.controller))return {handled:true,state:finish(state,item,!!target,ctx,ability)};
 const places=battlefieldOffered(state,item,shape);
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',
  controller:item.controller,who:item.controller,audience:item.controller,sourceCardName:item.card.originalCard?.name||item.card.name,
  labels:places?[`Return ${target.name} to the battlefield`,`Return ${target.name} to your hand`,'Do not return']:[`Return ${target.name}`,'Do not return'],min:1,max:1,resumeKey:'graveyardReturn',remainingSeats:[],answers:[],payload:{item,...(places?{places}:{})}}}};
};
