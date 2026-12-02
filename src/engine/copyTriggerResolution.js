import {targetedCopyShape,targetedCopySpec} from './targetedCopyShape';
import {zoneTargetLegal} from './zoneTargets';
import {commanderIdentity} from './commandZone';
import {parseManaCost,solveManaPayment} from '../services/rules';
import {generateInstanceId} from '../services/gameEngine';
import {computeStatics} from './statics';
import {zoneKey,seatIsHuman,opponentsOf,isEliminated,labelFor,findPermanent} from './seats';
import {payManaPool,applyManaTapPlan} from './manaPool';
import {applyMutations,applyTapPlanSacrifices} from './mutations';
import {registerResumer} from './resumers';
import {stackCopy,copyWorthless} from './stackCopies';
import {copyTargetSlots,copyTargetCandidates,copyTargetName,copyTargetPatch} from './copyTargets';
import {observeTargetEvents} from './targetEvents';
import {compiledSpellEffects} from './abilities';
import {aimedPolarity,POLARITY} from './polarity';
import {rememberGraveyardTarget} from './zoneTargets';
import {emitSpellCopy,orderSimultaneousTriggers} from './events';
import {orderNewControllerTriggers} from './triggerOrder';

const paymentFor=(state,controller,cost)=>solveManaPayment(parseManaCost(cost),state[zoneKey(controller,'ManaPool')],
 state[zoneKey(controller,'Battlefield')]||[],0,{battlefield:state[zoneKey(controller,'Battlefield')]||[],staticsMap:computeStatics(state),allowTokenSelfSac:true,
  commanderIdentity: commanderIdentity(state[zoneKey(controller,'CommandZone')])});
const finish=(state,data,ctx)=>{
 const item=data.item,previous=state.stack.filter(i=>(data.previousStackIds||state.stack.map(i=>i.instanceId)).includes(i.instanceId));
 const done=observeTargetEvents(applyMutations({...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId)},[],item.controller,{...ctx,...(data.targetedCopy?{resolvingCard:item.card}:{})}));
 const ordered=orderSimultaneousTriggers(done,previous);
 return ctx.deferTriggerAnnouncement?ordered:orderNewControllerTriggers(ordered,previous);
};
const ask=(state,data,labels)=>{
 const original=data.original,ability=original.card.ability;
 const effect=original.chosenModes&&ability?.modes?original.chosenModes.map(index=>ability.modes[index]?.text).filter(Boolean).join(' '):
  ability?.raw||original.card.rulesText;
 const assigned=original.damageAssignments?.find(a=>a.targetId===copyTargetSlots(original)[data.index]?.id)?.amount;
 return {...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',
 controller:data.item.controller,who:data.controller,audience:data.controller,sourceCardName:data.item.card.name,
 choiceNote:`${data.remainingCopies?`${({storm:'Storm',gravestorm:'Gravestorm',casualty:'Casualty',conspire:'Conspire',nextCast:'Copy'})[data.item.card.copyInstruction.kind]||'Replicate'}: ${data.remainingCopies} cop${data.remainingCopies===1?'y':'ies'} remaining. `:''}${original.card.originalCard?.name||original.card.name}: ${effect||'Copy the original ability.'}${assigned!=null?` This target keeps ${assigned} damage.`:''}`,
 labels,min:1,max:1,resumeKey:'stackCopyChoice',remainingSeats:[],answers:[],payload:data}};
};

const putCopy=(state,data,ctx,keepOriginal=false)=>{
 const copyId=generateInstanceId('copy');
 if(!keepOriginal)for(const [index,slot] of copyTargetSlots(data.original).entries()){
  const id=data.targetCardIds[index];
  if(slot.spec?.graveyardIdentity&&id!==slot.id)state=rememberGraveyardTarget(state,id,copyId).state;
 }
 const targets=keepOriginal?{}:copyTargetPatch(data.original,data.targetCardIds,state);
 const copy=stackCopy(data.original,data.controller,copyId,targets);
 // EDHREC cluster 313 — Double Major's copy isn't legendary.
 if(targetedCopyShape(data.item?.card?.ability)?.notLegendary)copy.card={...copy.card,typeLine:String(copy.card.typeLine||'').replace(/\bLegendary\s+/i,'')};
 if(copy.unannouncedTargetCount){delete copy.unannouncedTargetCount;copy.zoneTargetAnnounced=true;}
 const next=emitSpellCopy({...state,stack:[...state.stack,copy],logHistory:[...state.logHistory,
  `[Copy] ${labelFor(data.controller)} copies "${data.original.card.name}" with "${data.item.card.name}".`]},copy,ctx);
 if(data.remainingCopies>1)return chooseTargets(next,{...data,remainingCopies:data.remainingCopies-1,index:0,targetCardIds:[]},ctx);
 if(data.item.card.copyInstruction?.kind==='demonstrate'&&!data.opponentCopy){
  const opponents=opponentsOf(next,data.item.controller);
  if(!opponents.length)return finish(next,data,ctx);
  if(seatIsHuman(next,data.item.controller))return ask(next,{...data,stage:'opponent',controller:data.item.controller,among:opponents},opponents.map(labelFor));
  return chooseTargets(next,{...data,controller:opponents[0],opponentCopy:true,index:0,targetCardIds:[]},ctx);
 }
 return finish(next,data,ctx);
};

const chooseTargets=(state,data,ctx)=>{
 if(isEliminated(state,data.controller))return finish(state,data,ctx);
 const slots=copyTargetSlots(data.original);
 if(data.index>=slots.length)return putCopy(state,data,ctx);
 const slot=slots[data.index],taken=slot.distinct?data.targetCardIds:
  slot.distinctMode!==undefined?data.targetCardIds.filter((_,i)=>slots[i].mode===slot.distinctMode):[];
 const candidates=copyTargetCandidates(state,data.original,data.controller,slot,{forCopy:true}).filter(c=>!taken.includes(c.instanceId));
 const keepAllowed=!!slot.id&&!taken.includes(slot.id),allOriginalAllowed=slots.every(slot=>!!slot.id);
 if(!keepAllowed&&!candidates.length)return finish(state,data,ctx);
 if(seatIsHuman(state,data.controller)){
  const choices=[...(allOriginalAllowed?[{allOriginal:true}]:[]),...(keepAllowed?[{targetId:slot.id}]:[]),...candidates.filter(c=>c.instanceId!==slot.id).map(c=>({targetId:c.instanceId}))];
  return ask(state,{...data,stage:'target',choices},[
   ...(allOriginalAllowed?['Keep all original targets']:[]),...(keepAllowed?[`Keep target ${data.index+1}: ${copyTargetName(state,slot.id)}`]:[]),
   ...candidates.filter(c=>c.instanceId!==slot.id).map(c=>`Target ${c.name}${c.owner?` (${labelFor(c.owner)})`:''}`)
  ]);
 }
 const effects=data.original.card.ability?.effects||compiledSpellEffects(data.original.card).flatMap(a=>a.effects||[]);
 const gift=aimedPolarity(effects)===POLARITY.GIFT;
 const alreadyAimed=new Set(state.stack.filter(i=>!i.card?.isTrigger).flatMap(i=>[i.targetCardId,...(i.targetCardIds||[])]));
 const ranked=[...candidates].sort((a,b)=>{
  const own=c=>(findPermanent(state,c.instanceId)?.seat||c.owner)===data.controller;
  return (gift?Number(own(b))-Number(own(a)):Number(own(a))-Number(own(b))) ||
   Number(alreadyAimed.has(a.instanceId))-Number(alreadyAimed.has(b.instanceId))||(b.cmc||0)-(a.cmc||0);
 });
 const id=ranked[0]?.instanceId||(keepAllowed?slot.id:null);
 if(!id)return putCopy(state,data,ctx,true);
 return chooseTargets(state,{...data,index:data.index+1,targetCardIds:[...data.targetCardIds,id]},ctx);
};

// EDHREC cluster 538 — how many replicate copies an engine seat pays for: one
// for each further target it would aim a copy at (an opponent's for a harm,
// its own for a gift), any number for a spell with no target, none for a
// target it cannot judge. `original` is the spell as it will be cast
// ({card, controller, targetCardId}).
export const replicateCopiesWanted=(state,original)=>{
 const slots=copyTargetSlots(original);
 if(!slots.length)return Infinity;
 const effects=compiledSpellEffects(original.card).flatMap(a=>a.effects||[]),polarity=aimedPolarity(effects),gift=polarity===POLARITY.GIFT;
 // A targeted spell it cannot tell a harm from a gift (an Aura's static text) is not paid for twice.
 if(polarity===POLARITY.UNKNOWN)return 0;
 const own=c=>(findPermanent(state,c.instanceId)?.seat||c.owner)===original.controller;
 return Math.min(...slots.map(slot=>copyTargetCandidates(state,original,original.controller,slot,{forCopy:true})
  .filter(c=>c.instanceId!==slot.id&&(gift?own(c):!own(c))).length));
};

const acceptCopy=(state,data,ctx)=>{
 let next=state;
 const cost=data.item.card.copyInstruction.cost;
 if(cost){
  const payment=paymentFor(state,data.controller,cost);
  if(!payment.ok)return finish(state,data,ctx);
  const field=zoneKey(data.controller,'Battlefield'),pool=zoneKey(data.controller,'ManaPool');
  next=applyTapPlanSacrifices({...state,[pool]:payManaPool(state[pool],payment),
   [field]:applyManaTapPlan(state[field],payment.tapPlan)},payment.tapPlan,data.controller,{...ctx,deferStateBasedActions:true});
  next={...next,logHistory:[...next.logHistory,`[Copy] ${labelFor(data.controller)} pays ${cost}.`]};
 }
 return chooseTargets(next,{...data,index:0,targetCardIds:[]},ctx);
};
registerResumer('stackCopyChoice',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>{
 const data=request.payload,answer=answers.at(-1).answer;
 if(data.stage==='accept')return data.canCopy&&answer===0?acceptCopy(state,data,ctx):finish(state,data,ctx);
 if(data.stage==='opponent')return chooseTargets(state,{...data,controller:data.among[answer],opponentCopy:true,index:0,targetCardIds:[]},ctx);
 const choice=data.choices[answer];
 return choice.allOriginal?putCopy(state,data,ctx,true):chooseTargets(state,{...data,index:data.index+1,targetCardIds:[...data.targetCardIds,choice.targetId]},ctx);
}}));

export const resolveCopyInstruction=(state,item,ctx={})=>{
 const instruction=item.card.copyInstruction;
 const original=state.stack.find(i=>i.instanceId===instruction.original.instanceId)||instruction.original;
 const data={item,original,previousStackIds:state.stack.map(i=>i.instanceId),controller:item.controller,stage:'accept',canCopy:!instruction.cost||paymentFor(state,item.controller,instruction.cost).ok};
 if(isEliminated(state,item.controller))return {handled:true,state:finish(state,data,ctx)};
 // EDHREC cluster 243 — casualty's and conspire's copy, the replicate shape (count 1).
 if(['replicate','storm','gravestorm','casualty','conspire','nextCast'].includes(instruction.kind))return {handled:true,state:Number.isSafeInteger(instruction.count)&&instruction.count>0
  ?chooseTargets(state,{...data,remainingCopies:instruction.count,index:0,targetCardIds:[]},ctx):finish(state,data,ctx)};
 // Illusionist's Bracers — the copy is not a "may": only its targets are asked.
 if(instruction.mandatory&&!instruction.cost)return {handled:true,state:acceptCopy(state,data,ctx)};
 // EDHREC cluster 272 — Rings of Brighthearth's engine seat pays for no copy
 // that changes nothing (a second equip, crew or level).
 if(!seatIsHuman(state,item.controller))return {handled:true,state:data.canCopy&&!(instruction.kind==='activationCopy'&&copyWorthless(original))?acceptCopy(state,data,ctx):finish(state,data,ctx)};
 return {handled:true,state:ask(state,data,data.canCopy?[instruction.cost?`Pay ${instruction.cost} and copy the ability`:
  original.card.isTrigger||original.card.isAbility?'Copy this ability':'Copy this spell','Do not copy']:[`Do not copy (${instruction.cost} unavailable)`])};
};


// EDHREC cluster 396 — Increasing Vengeance: twice when it was cast from a graveyard.
const targetedCopyCount=(shape,item)=>shape?.fromGraveyardTimes&&item?.castFrom==='graveyard'?shape.fromGraveyardTimes:1;
export const resolveTargetedStackCopy = (state,item,ctx={}) => {
 const shape=targetedCopyShape(item.card.ability),spec=targetedCopySpec(item.card.ability,item.instanceId);
 const original=state.stack.find(i=>i.instanceId===item.targetCardId);
 const copies=targetedCopyCount(shape,item);
 const data={item,original,controller:item.controller,previousStackIds:state.stack.map(i=>i.instanceId),
   targetedCopy:true,canCopy:true,index:0,targetCardIds:[],...(copies>1?{remainingCopies:copies}:{})};
 if(!shape||!original||!zoneTargetLegal(state,spec,item.controller,original.instanceId))return {handled:true,
   state:finish({...state,logHistory:[...state.logHistory,`[Fizzle] "${item.card.name}" has no legal stack target to copy.`]},data,ctx)};
 return {handled:true,state:shape.mayRetarget?chooseTargets(state,data,ctx):putCopy(state,data,ctx,true)};
};

// Rebuild a parked target picker from the live stack. Payloads are saved data,
// so neither the original ability nor a forged prior target may be trusted.
export const validTargetedCopyRequest = (state,request) => {
 const data=request?.payload,item=state.stack?.find(i=>i.instanceId===data?.item?.instanceId);
 const shape=targetedCopyShape(item?.card?.ability),original=state.stack?.find(i=>i.instanceId===item?.targetCardId);
 if(!shape?.mayRetarget||!original||!seatIsHuman(state,item.controller)||data.targetedCopy!==true||
   data.controller!==item.controller||data.canCopy!==true||data.stage!=='target'||
   (data.remainingCopies!==undefined&&!(Number.isInteger(data.remainingCopies)&&data.remainingCopies>=1&&data.remainingCopies<=targetedCopyCount(shape,item)))||data.opponentCopy!==undefined||
   JSON.stringify(data.item)!==JSON.stringify(item)||JSON.stringify(data.original)!==JSON.stringify(original)||
   !zoneTargetLegal(state,targetedCopySpec(item.card.ability,item.instanceId),item.controller,original.instanceId))return false;
 const slots=copyTargetSlots(original);
 if(!Number.isInteger(data.index)||data.index<0||data.index>=slots.length||!Array.isArray(data.targetCardIds)||data.targetCardIds.length!==data.index||
   !data.targetCardIds.every((id,index)=>id===slots[index].id||copyTargetCandidates(state,original,item.controller,slots[index],{forCopy:true}).some(c=>c.instanceId===id))||
   JSON.stringify(data.previousStackIds)!==JSON.stringify(state.stack.map(i=>i.instanceId)))return false;
 const expected=chooseTargets(state,data,{}).pendingResolutionChoice;
 return !!expected&&JSON.stringify(request)===JSON.stringify(expected);
};
