// One token-creation event can contain several different token definitions.
// Replacements and entry choices are data until the entire event can commit.
import {generateInstanceId} from '../services/gameEngine';
import {PREDEFINED_TOKENS} from './abilities';
import {auraEntryHostRefs,auraAttachmentFromFields} from './auraEntry';
import {isAura} from './auras';
import {asSeat,allOf,seatsOf,isEliminated,seatIsHuman,zoneKey,labelFor} from './seats';
import {collectReplacements,replaceTokenRecipes,tokenCopyReplacerOf} from './replacements';
import {tokenCopySpec} from './tokens';
import {turnOrdinal,endStepKeyOf,windowExpiry} from './phases';
import {prepareBattlefieldBatch,enterBattlefield,finishEntryEvents,continueEntryInstructions,fireEnteredBatch} from './mutations';
import {registerEntryTransaction,parkEntryTransaction,parkEntryCloneTransaction,entryTransactionContext} from './entryTransactions';
import {registerResumer} from './resumers';
import {emitEvent,orderSimultaneousTriggers} from './events';
import {orderNewControllerTriggers} from './triggerOrder';
import {attackingDefenders,attackingAnswer,validAttackingDefender,defaultAttackingDefender,withAttackingDefender} from './attackingTokens';

const countOf=recipe=>Math.max(0,Math.ceil(Number(recipe.amount??1)||0));
const battlefieldKeys=state=>seatsOf(state).map(side=>zoneKey(side,'Battlefield'));
const riders=['tapped','attacking','defender','chooseDefender','defaultDefender','atNextEndStep','delayedDeparture','grantedKeywords','temporaryKeywords','temporarySize','permanentKeywords','nextTurnKeywords','mustAttackSeat','blockingAttackerId'];
const contextOf=ctx=>({...entryTransactionContext(ctx),castEntry:false});
const transaction=(payload,controller,answerKey,ctx)=>({resumeKey:'tokenEntry',payload,controller,answerKey,
 context:contextOf(ctx),eligibleHosts:payload.eligibleHosts});
const entryBoard=(state,refs)=>{
 const ids=new Map(refs.filter(r=>r.kind==='permanent').map(r=>[r.cardId,r.enteredAt]));
 return {...state,...Object.fromEntries(battlefieldKeys(state).map(key=>[key,(state[key]||[]).filter(c=>
  ids.has(c.instanceId)&&ids.get(c.instanceId)===(c.enteredAt??null))]))};
};

// The draft key identifies an answer, not a minted game object. Actual token
// IDs are generated only after every mandatory choice has been answered.
const draftToken=(recipe,tokensData,key)=>{
 const name=recipe.name||'Token',lower=name.toLowerCase();
 const predefined=PREDEFINED_TOKENS[lower.trim().replace(/\s+token$/,'')];
 let rulesText=recipe.rulesText,typeLine=recipe.typeLine;
 if(predefined&&!rulesText){rulesText=predefined.rulesText;typeLine||=predefined.typeLine;}
 const artKey=!recipe.custom&&['beast','elf','plant','insect','scute','squirrel','saproling','cat'].find(part=>lower.includes(part));
 const base=artKey&&tokensData[artKey];
 const owner=recipe.controller;
 if(base)return {...base,instanceId:key,owner,tapped:!!recipe.tapped,counters:0,summoningSickness:true,isToken:true};
 return {instanceId:key,owner,name,typeLine:typeLine||'Token Creature',power:recipe.power??null,toughness:recipe.toughness??null,
  color:recipe.color||'',manaCost:recipe.manaCost||'',cmc:recipe.cmc??0,imageUrl:recipe.imageUrl||'',
  rulesText:rulesText||`${recipe.power||1}/${recipe.toughness||1} token creature.`,
  ...Object.fromEntries(['colors','keywords','copyAddedAbilities','cardFaces','layout','transformingToken','transformFaceIndex','transformFront','loyalty','bestowed','bestowOriginal','embalmed','exileToHandOnLeave']
   .filter(field=>recipe[field]!==undefined).map(field=>[field,recipe[field]])),
  ...Object.fromEntries((recipe.grantedKeywords||[]).map(k=>[k,true])),
  ...(recipe.temporaryKeywords?.length?{tempGrants:[...recipe.temporaryKeywords]}:{}),...(recipe.temporarySize?{tempPower:recipe.temporarySize[0],tempToughness:recipe.temporarySize[1]}:{}),
  tapped:!!recipe.tapped,counters:0,summoningSickness:true,isToken:true};
};

const normalizeCreation=(state,data,ctx)=>{
 let next=state,recipes=data.recipes,processed=[...(data.replacedControllers||[])];
 for(const controller of [...new Set(recipes.map(recipe=>recipe.controller))]){
  if(processed.includes(controller))continue;
  const original=recipes.filter(recipe=>recipe.controller===controller&&!recipe.notCreated&&!recipe.esixResolved&&countOf(recipe)>0);
  const esix=original.length&&tokenCopyReplacerOf(next,controller);
  processed.push(controller);
  if(!esix)continue;
  const field=zoneKey(controller,'Battlefield');
  next={...next,[field]:next[field].map(c=>c.instanceId===esix.instanceId?{...c,esixUsedTurn:turnOrdinal(next)}:c)};
  const candidates=allOf(entryBoard(next,data.eligibleHosts),'Battlefield').filter(c=>c.instanceId!==esix.instanceId&&!c.phasedOut&&/\bcreature\b/i.test(c.typeLine||''));
  const payload={...data,recipes,replacedControllers:processed,replacement:{controller,sourceName:esix.name,
   recipeIndexes:recipes.map((recipe,i)=>original.includes(recipe)?i:-1).filter(i=>i>=0)}};
  if(candidates.length&&seatIsHuman(next,controller)){
   const total=original.reduce((n,recipe)=>n+countOf(recipe),0);
   return {state:{...next,pendingCardPick:{type:'cardPick',zone:field,zones:battlefieldKeys(next),controller,
    candidateIds:candidates.map(c=>c.instanceId),count:1,min:0,action:'esixCopy',pickId:generateInstanceId('esix'),
    sourceCardName:esix.name,label:`choose a creature to copy for ${total} tokens, or keep the printed tokens`,
    resumeKey:'tokenCreationReplacement',audience:controller,
    rider:{original:{...original[0],esixResolved:true},entryTransaction:transaction(payload,controller,controller,ctx)}}},pending:true};
  }
  const chosen=[...candidates].sort((a,b)=>(Number(b.power)||0)-(Number(a.power)||0)||(b.cmc||0)-(a.cmc||0))[0];
  if(chosen){const total=original.reduce((n,recipe)=>n+countOf(recipe),0);next={...next,logHistory:[...next.logHistory,
   `[Replacement] "${esix.name}": ${labelFor(controller)} creates ${total} token ${total===1?'copy':'copies'} of "${chosen.name}" instead of ${original.map(recipe=>`${countOf(recipe)} "${recipe.name||'Token'}"`).join(' and ')}.`]};}
  recipes=replaceDefinitions(payload,chosen);
 }
 // EDHREC — the whole batch through the token replacements at once: the
 // amount arm per recipe, and the list-changing shapes (one of each; an
 // additional Food beside them) that a per-recipe map could not express.
 const replaced=replaceTokenRecipes(next,recipes.map(recipe=>({...recipe,esixResolved:true})),collectReplacements(next));
 recipes=replaced.recipes;const notes=replaced.notes;
 const occupied=new Set(allOf(next,'Battlefield').map(card=>card.instanceId));
 const groups=recipes.map((recipe,index)=>({recipe,tokens:Array.from({length:countOf(recipe)},(_,i)=>{
  let key=`token_entry_${index}_${i}`;while(occupied.has(key))key+='_draft';occupied.add(key);
  return draftToken(recipe,ctx.tokensData||{},key);
 })}));
 return {state:{...next,logHistory:[...next.logHistory,...notes]},data:{...data,recipes,groups,normalized:true}};
};

const replaceDefinitions=(data,chosen)=>data.recipes.map((recipe,index)=>!data.replacement.recipeIndexes.includes(index)?recipe:
 chosen?{...tokenCopySpec(chosen,{controller:recipe.controller,amount:countOf(recipe)}),esixResolved:true,
  ...Object.fromEntries(riders.filter(key=>recipe[key]!==undefined).map(key=>[key,recipe[key]]))}:{...recipe,esixResolved:true});

export const beginTokenCreation=(state,recipes,controller,ctx={})=>{
 const normalized=recipes.map(recipe=>({...recipe,controller:asSeat(recipe.controller||controller,'ai'),
  ...(recipe.delayedDeparture?.group?{delayedDeparture:{...recipe.delayedDeparture,groupId:recipe.delayedDeparture.groupId||generateInstanceId('departure')}}:{})}));
 const departed=normalized.filter(recipe=>isEliminated(state,recipe.controller));
 const before={...state,logHistory:[...state.logHistory,...departed.map(recipe=>
  `${labelFor(recipe.controller)} has left the game — no "${recipe.name||'Token'}" token is created.`)]};
 return completeTokenCreation(before,{recipes:normalized.filter(recipe=>!isEliminated(state,recipe.controller)),
  eligibleHosts:auraEntryHostRefs(ctx.entryReplacementState||state),controller},ctx);
};

export const completeTokenCreation=(state,data,ctx={})=>{
 if(!data.normalized){
  const normalized=normalizeCreation(state,data,ctx);
  if(normalized.pending)return normalized.state;
  state=normalized.state;data=normalized.data;
 }
 const board=entryBoard(state,data.eligibleHosts),entries=[];
 for(const group of data.groups){
  const {recipe,tokens}=group,controller=recipe.controller;
  if(isEliminated(state,controller))continue;
  const spellAura=recipe.auraSpellEntry??(!!recipe.notCreated&&isAura(tokens[0]));
  let attachment=Object.hasOwn(recipe,'auraAttachment')?recipe.auraAttachment:auraAttachmentFromFields(recipe,board);
  if(spellAura&&attachment===undefined)attachment=null;
  const overrides={...data.overrides,eligibleHosts:data.eligibleHosts,allAsEntersChoices:true,
   auraAttachments:data.auraAttachments,asEntersAnswers:data.asEntersAnswers,tapped:recipe.tapped||undefined,
   // EDHREC cluster 229 — "Put X +1/+1 counters on it" (Kasmina's −X): the token enters with them.
   ...(recipe.entryCounters?{entryCounters:recipe.entryCounters}:{}),
   ...(attachment!==undefined?{auraAttachment:attachment}:{})};
  const plan=prepareBattlefieldBatch(state,tokens,controller,{...ctx,castEntry:false,
   auraSpellEntry:false,entryReplacementState:board},overrides);
  if(plan.choice||plan.cloneChoice){
   const choice=plan.choice||plan.cloneChoice,key=choice.deferredBatch?.answerKey??choice.rider?.card?.instanceId;
   return (plan.choice?parkEntryTransaction:parkEntryCloneTransaction)(state,choice,transaction(data,controller,key,ctx));
  }
  for(const entry of plan.entries){
   const defenders=recipe.attacking&&/\bcreature\b/i.test(entry.card.typeLine||'')?attackingDefenders(board,controller)
    .filter(d=>!recipe.chooseDefender||d.controller===recipe.defender):[];
   let defender=attackingAnswer(data.attackingAnswers,entry.sourceId);
   // EDHREC cluster 63 — a recipe that names the defender outright (Adeline's
   // "attacking that player") skips the question; one that only carries the
   // trigger's own defender (Hero of Bladehold's Soldiers) leaves a human
   // controller the choice and hands a practice seat that defender.
   const seatOpen=seat=>!!seat&&defenders.some(d=>!d.cardId&&d.controller===seat);
   if(defenders.length&&seatOpen(recipe.defender)&&!recipe.chooseDefender)defender={controller:recipe.defender,cardId:null};
   if(defenders.length&&(!validAttackingDefender(state,controller,defender)||recipe.chooseDefender&&defender.controller!==recipe.defender)){
    if(seatIsHuman(state,controller))return parkEntryTransaction(state,{cardId:generateInstanceId('attacking_entry'),
     cardName:entry.card.name,controller,kind:'attackingDefender',defenderOptions:defenders},transaction(data,controller,entry.sourceId,ctx));
    defender=recipe.chooseDefender?defenders.find(d=>!d.cardId):seatOpen(recipe.defaultDefender)?{controller:recipe.defaultDefender,cardId:null}:defaultAttackingDefender(state,controller);
   }
   entries.push({...entry,recipe,controller,defender});
  }
  if(plan.blockedIds.length)entries.push({blocked:plan.blockedIds.length,recipe,controller});
 }
 let next=state;const arrivals=[],previousStack=state.stack||[];
 for(const entry of entries){
  if(entry.blocked){next={...next,logHistory:[...next.logHistory,entry.blocked===countOf(entry.recipe)
   ?`[Aura] No "${entry.recipe.name||'Aura'}" token enters: no legal attachment.`
   :`[Aura] ${entry.blocked} "${entry.recipe.name||'Aura'}" token(s) are not created: no legal attachment.`]};continue;}
  const id=generateInstanceId(`token_${(entry.card.name||'token').toLowerCase().replace(/[^a-z0-9]/g,'')}`);
  const card={...entry.card,instanceId:id,isToken:true,owner:entry.controller};
  next=enterBattlefield(next,card,entry.controller,{...ctx,castEntry:false,entryReplacementState:board,
   deferEntryEvents:event=>arrivals.push({...event,recipe:entry.recipe,defender:entry.defender})},entry.overrides);
 }
 // Printed creation riders apply after the copy replacement and before any
 // observer sees the token. Every successful token is already on the table.
 const departureGroups=new Map();
 for(const arrival of arrivals){
  const recipe=arrival.recipe,field=zoneKey(arrival.controller,'Battlefield');
  let card=arrival.card;
  if(recipe.attacking)card=withAttackingDefender(next,card,arrival.controller,arrival.defender);
  // EDHREC cluster 63 — "attacks this combat if able" (Legion Warboss's token).
  if(recipe.mustAttackThisCombat)card={...card,mustAttackThisTurn:true};
  // EDHREC cluster 478 — a token that enters blocking (Brimaz): it blocks the
  // attacker if that creature is still attacking, never declared as a blocker
  // (no block trigger, CR 509.1), last in the attacker's damage order.
  if(recipe.blockingAttackerId&&/\bcreature\b/i.test(card.typeLine||'')){
   const attacker=allOf(next,'Battlefield').find(c=>c.instanceId===recipe.blockingAttackerId&&c.attacking&&!c.phasedOut);
   if(attacker){
    card={...card,blocking:attacker.instanceId};
    for(const seat of seatsOf(next)){const k=zoneKey(seat,'Battlefield');
     if((next[k]||[]).some(c=>c.instanceId===attacker.instanceId))next={...next,[k]:next[k].map(c=>c.instanceId===attacker.instanceId?{...c,blockedBy:[...(c.blockedBy||[]),card.instanceId]}:c)};}
   }
  }
  // EDHREC cluster 218 — encore's "attacks that opponent this turn if able".
  if(recipe.mustAttackSeat)card={...card,mustAttackThisTurn:true,mustAttackSeat:recipe.mustAttackSeat};
  card={...card,counters:Object.keys(card.counters||{}).length?card.counters:0,
   ...Object.fromEntries((recipe.grantedKeywords||[]).map(k=>[k,true])),
   ...(recipe.temporaryKeywords?.length?{tempGrants:[...recipe.temporaryKeywords]}:{}),...(recipe.temporarySize?{tempPower:recipe.temporarySize[0],tempToughness:recipe.temporarySize[1]}:{}),
   ...(recipe.permanentKeywords?.length?{permanentKeywords:[...recipe.permanentKeywords]}:{}),
   // "It gains haste until your next turn": as GRANT_UNTIL_NEXT_TURN says it, on a token that is only now there.
   ...(recipe.nextTurnKeywords?.length?{nextTurnGrants:recipe.nextTurnKeywords.map(keyword=>({keyword,seat:arrival.controller,expiresAtTurn:windowExpiry(next,arrival.controller,'endOfNextTurn')}))}:{})};
  if(['sacrifice','exile'].includes(recipe.atNextEndStep))card={...card,atNextEndStep:{action:recipe.atNextEndStep,after:endStepKeyOf(next,arrival.controller)}};
  if(recipe.delayedDeparture?.group){
   const rider=recipe.delayedDeparture,key=rider.groupId+':'+arrival.controller;
   const group=departureGroups.get(key)||{controller:arrival.controller,action:rider.action,sourceName:rider.sourceName,
    after:endStepKeyOf(next,arrival.controller),...(rider.at?{at:rider.at,turn:rider.turn}:{}),objects:[]};
   group.objects.push({cardId:card.instanceId,enteredAt:card.enteredAt??null});departureGroups.set(key,group);
  }else if(recipe.delayedDeparture)next={...next,delayedDepartures:[...(next.delayedDepartures||[]),{
   controller:arrival.controller,cardId:card.instanceId,...recipe.delayedDeparture,after:endStepKeyOf(next,arrival.controller)}]};
  next={...next,[field]:next[field].map(c=>c.instanceId===card.instanceId?card:c)};arrival.card=card;
 }
 if(departureGroups.size)next={...next,delayedDepartures:[...(next.delayedDepartures||[]),...departureGroups.values()]};
 for(const group of data.groups){
  const created=arrivals.filter(a=>a.recipe===group.recipe);
  if(created.length&&!group.recipe.notCreated)next={...next,logHistory:[...next.logHistory,
   `${labelFor(group.recipe.controller)} creates ${created.length} "${group.recipe.name||'Token'}" token(s) on the Battlefield.${
    group.recipe.atNextEndStep==='sacrifice'?' Sacrificed at the beginning of the next end step.':
     group.recipe.atNextEndStep==='exile'?' Exiled at the beginning of the next end step.':''}`]};
 }
 for(const controller of [...new Set(arrivals.map(a=>a.controller))]){
  const tokens=arrivals.filter(a=>a.controller===controller);
  // EDHREC — "you created a token this turn" (Idol of Oblivion): counted per
  // seat where tokens are minted, cleared with the turn (gameEngine.js).
  const created=tokens.filter(a=>!a.recipe.notCreated);
  next={...next,tokensCreatedThisTurn:{...(next.tokensCreatedThisTurn||{}),[controller]:(next.tokensCreatedThisTurn?.[controller]||0)+created.length}};
  // EDHREC cluster 378 — the first creature token of the batch is marked, for
  // "whenever you create one or more creature tokens" (Staff of the Storyteller).
  const firstCreature=created.find(a=>/\bcreature\b/i.test(a.card?.typeLine||''));
  for(const token of created)next=emitEvent(next,{type:'tokenCreated',controller,subject:token.card,
    ...(token===firstCreature?{payload:{firstCreatureOfBatch:true}}:{})},{...ctx,forceStackTriggers:true,deferTriggerAnnouncement:true}).state;
  if(tokens.some(a=>a.entryRolled>0))next=emitEvent(next,{type:'diceRolled',controller},ctx).state;
  // EDHREC cluster 422 — the batch's tokens, for "for each of them" (Kambal).
  next=emitEvent(next,{type:'tokenEnters',controller,subject:tokens[0].card,payload:{tokens:tokens.map(a=>a.card)}},ctx).state;
 }
 const depth=ctx.tokenEtbDepth||0;
 if(depth<4)for(const arrival of arrivals)next=finishEntryEvents(next,arrival.card,arrival.controller,0,arrival.evoked,{...ctx,tokenEtbDepth:depth+1,deferTriggerAnnouncement:true});
 else if(arrivals.length)next={...next,logHistory:[...next.logHistory,'[Trigger] Token enters-triggers stop here — nesting limit reached.']};
 // EDHREC cluster 409 — the tokens entered together: one entry batch.
 next=fireEnteredBatch(next,arrivals,{...ctx,deferTriggerAnnouncement:true});
 const ordered=orderSimultaneousTriggers(next,previousStack);
 return ctx.deferTriggerAnnouncement?ordered:orderNewControllerTriggers(ordered,previousStack);
};

registerEntryTransaction('tokenEntry',completeTokenCreation);
registerResumer('tokenCreationReplacement',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>{
 const prior=request.rider.entryTransaction,data=prior.payload;
 const answer=answers.find(a=>a.seat===(request.audience||request.controller))?.answer??null;
 const chosen=answer&&allOf(entryBoard(state,data.eligibleHosts),'Battlefield').find(c=>c.instanceId===answer&&request.candidateIds.includes(answer)&&!c.phasedOut);
 if(answer&&!chosen)return {...state,pendingCardPick:request};
 const payload={...data,recipes:replaceDefinitions(data,chosen)};delete payload.replacement;
 const next=completeTokenCreation({...state,pendingCardPick:null},payload,{...ctx,...prior.context});
 return continueEntryInstructions(next,request.rider.entryContinuations||[],ctx);
}}));
