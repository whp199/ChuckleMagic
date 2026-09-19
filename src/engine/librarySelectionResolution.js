import {librarySelectionShape} from './librarySelectionShape';
import {compiledSpellEffects} from './abilities';
import {zoneKey,seatIsHuman,labelFor} from './seats';
import {computeStatics,devotionOf} from './statics';
import {applyMutations} from './mutations';
import {effectiveTypeLine} from './replacements';
import {registerResumer} from './resumers';
import {completeLibraryEntry} from './libraryEntry';
import {windowExpiry} from './phases';
import {shuffle} from '../services/gameEngine';

export const selectionShapeForItem=item=>librarySelectionShape(item?.card?.ability)||
 (!item?.card?.isAbility&&!item?.card?.isTrigger&&compiledSpellEffects(item?.card).length===1?librarySelectionShape(compiledSpellEffects(item.card)[0]):null);
const selectionLook=(state,item,shape=selectionShapeForItem(item))=>shape.look==='devotion'?devotionOf(state[zoneKey(item.controller,'Battlefield')],shape.color):shape.look;
export const selectionCandidates=(state,item,shape=selectionShapeForItem(item))=>{
 const statics=computeStatics(state),lands=(state[zoneKey(item.controller,'Battlefield')]||[])
  .filter(c=>!c.phasedOut&&/\bland\b/i.test(effectiveTypeLine(c,statics))).length;
 return (state[zoneKey(item.controller,'Library')]||[]).slice(0,selectionLook(state,item,shape)).filter(c=>
  (!shape.creature||/\bcreature\b/i.test(c.typeLine))&&(!shape.mvFromLands||(Number(c.cmc)||0)<=lands));
};
// EDHREC cluster 66 — Expressive Iteration's third stage: of the looked cards
// not taken, one is exiled with a play window (`exileIds`); the rest bottom.
const exileIdsOf=data=>Array.isArray(data.exileIds)?data.exileIds:[];
const isLand=c=>/\bland\b/i.test(c?.typeLine||'');
const requestFor=(state,item,data)=>{
 const shape=selectionShapeForItem(item),library=state[zoneKey(item.controller,'Library')]||[];
 const choosing=data.stage==='choose',exiling=data.stage==='exile';
 const ids=choosing?data.lookedIds:data.lookedIds.filter(id=>!data.selectedIds.includes(id)&&!exileIdsOf(data).includes(id));
 const legal=choosing?selectionCandidates(state,item).map(c=>c.instanceId):ids;
 const max=choosing?Math.min(shape.take,legal.length):exiling?Math.min(shape.exile||0,ids.length):ids.length;
 return {type:'resolutionChoice',kind:'cards',controller:item.controller,who:item.controller,audience:item.controller,
  sourceCardName:item.card.originalCard?.name||item.card.name,cards:ids.map(id=>library.find(c=>c.instanceId===id)),
  selectableIds:legal,min:choosing&&shape.optional?0:max,max,orderCards:!choosing&&!exiling,
  prompt:choosing?`Look at the top ${data.lookedIds.length}. Choose ${shape.optional?'up to ':''}${max} ${shape.creature?'creature card':'card'}${max===1?'':'s'} ${shape.to==='top'?'to put on top of your library':`for your ${shape.to}`}.`
   :exiling?`Choose ${max} of the rest to exile — you may play ${max===1?'it':'them'} this turn. The rest go on the bottom.`:undefined,
  choiceDescription:choosing&&shape.mvFromLands?'Choose a creature with mana value no greater than the number of lands you control. Other cards cannot be selected.':undefined,
  orderTitle:`${item.card.originalCard?.name||item.card.name} — Order the Bottom`,
  orderInstruction:'on the bottom of your library — your FIRST pick will be drawn first',
  resumeKey:'librarySelection',remainingSeats:[],answers:[],payload:data};
};
export const validLibrarySelectionRequest=(state,request)=>{
 const data=request.payload,item=state.stack?.find(i=>i.instanceId===data?.itemId),shape=selectionShapeForItem(item);
 if(!shape||item.controller!==request.controller||!['choose','exile','bottom'].includes(data.stage)||
  !Array.isArray(data.lookedIds)||!Array.isArray(data.selectedIds)||new Set(data.selectedIds).size!==data.selectedIds.length||
  data.selectedIds.some(id=>!data.lookedIds.includes(id)))return false;
 if(data.exileIds!==undefined&&(!shape.exile||!Array.isArray(data.exileIds)||new Set(data.exileIds).size!==data.exileIds.length||
  data.exileIds.some(id=>!data.lookedIds.includes(id)||data.selectedIds.includes(id))))return false;
 if(data.stage==='exile'&&(!shape.exile||data.exileIds!==undefined))return false;
 const ids=(state[zoneKey(item.controller,'Library')]||[]).slice(0,selectionLook(state,item,shape)).map(c=>c.instanceId);
 if(JSON.stringify(ids)!==JSON.stringify(data.lookedIds)||data.stage==='choose'&&(data.selectedIds.length||data.exileIds!==undefined))return false;
 const legal=selectionCandidates(state,item).map(c=>c.instanceId),max=Math.min(shape.take,legal.length);
 if(data.stage!=='choose'&&(data.selectedIds.length>max||!shape.optional&&data.selectedIds.length!==max||data.selectedIds.some(id=>!legal.includes(id))))return false;
 if(data.stage==='bottom'&&(shape.order!=='chosen'||(shape.exile&&exileIdsOf(data).length!==Math.min(shape.exile,data.lookedIds.length-data.selectedIds.length))))return false;
 const expected=requestFor(state,item,data);
 return ['kind','who','audience','min','max','orderCards','selectableIds'].every(k=>JSON.stringify(request[k])===JSON.stringify(expected[k]))&&
  request.cards?.length===expected.cards.length&&request.cards.every((c,i)=>c.instanceId===expected.cards[i].instanceId&&c.name===expected.cards[i].name)&&
  request.remainingSeats?.length===0&&request.answers?.length===0;
};
export const validLibrarySelectionEntry=(state,transaction)=>{
 const data=transaction?.payload,req=data?.request,side=transaction?.controller;
 const item=state.stack?.find(i=>i.controller===side&&i.card.instanceId===req?.card?.instanceId),shape=selectionShapeForItem(item);
 if(transaction?.resumeKey!=='libraryEntry'||!shape||shape.to!=='battlefield'||data.controller!==side||req.libraryOwner!==side||req.mode!=='lookPick'||
  req.bottomOrder!==shape.order||req.reveal!==shape.reveal||req.privateSelection!==!shape.reveal||
  transaction.origin?.zoneKey!==zoneKey(side,'Library')||transaction.origin.cardId!==transaction.answerKey||
  data.assignments?.battlefield?.length!==1||Object.keys(data.assignments).length!==1||
  data.assignments.battlefield[0]?.instanceId!==transaction.answerKey||!selectionCandidates(state,item).some(c=>c.instanceId===transaction.answerKey))return false;
 const looked=(state[zoneKey(side,'Library')]||[]).slice(0,shape.look),bottom=looked.filter(c=>c.instanceId!==transaction.answerKey);
 return JSON.stringify(req.lookedIds)===JSON.stringify(looked.map(c=>c.instanceId))&&
  data.newLibrary?.length===bottom.length&&new Set(data.newLibrary.map(c=>c.instanceId)).size===bottom.length&&
  data.newLibrary.every(c=>bottom.some(b=>b.instanceId===c.instanceId&&b.name===c.name))&&
  JSON.stringify(req.newStack)===JSON.stringify(state.stack.filter(i=>i.instanceId!==item.instanceId));
};
const finish=(state,item,data,bottomIds,ctx)=>{
 const shape=selectionShapeForItem(item),controller=item.controller,library=state[zoneKey(controller,'Library')]||[],byId=new Map(library.map(c=>[c.instanceId,c]));
 const remaining=bottomIds.map(id=>byId.get(id)).filter(Boolean),cards=data.selectedIds.map(id=>byId.get(id)).filter(Boolean);
 const exiled=exileIdsOf(data).map(id=>byId.get(id)).filter(Boolean),name=item.card.originalCard?.name||item.card.name;
 // The exiled card's play window: the same permission the impulse rungs stamp
 // (GRANT_EXILED_CAST), lands included, until this turn ends.
 const grantPermission=shape.exilePlay&&exiled.length?{by:controller,free:false,includeLands:true,anyColor:true,anyType:true,sourceName:name,
  expiresAfterTurn:windowExpiry(state,controller,shape.exilePlay)}:undefined;
 const next=completeLibraryEntry(state,{controller,overrides:{allAsEntersChoices:true},assignments:{[shape.to]:cards,...(exiled.length?{exile:exiled}:{})},newLibrary:remaining,
  request:{mode:'lookPick',libraryOwner:controller,lookedIds:data.lookedIds,bottomOrder:shape.order,
   privateSelection:!shape.reveal,sourceCardName:name,reveal:shape.reveal,
   card:item.card,newStack:state.stack.filter(i=>i.instanceId!==item.instanceId),spellController:controller,
   slotConfig:[{id:shape.to,tapped:false}],...(grantPermission?{grantPermission}:{})}},{...ctx,forceStackTriggers:true});
 if(shape.winIfLibraryAtMostLook&&selectionLook(state,item,shape)>=library.length)return applyMutations(next,
  [{type:'WIN_GAME',winner:controller,sourceName:name}],controller,{...ctx,resolvingCard:null});
 if(!exiled.length)return next;
 return {...next,logHistory:[...next.logHistory,`[Stack Resolve] "${name}": ${labelFor(controller)} exiles ${exiled.map(c=>`"${c.name}"`).join(', ')} and may play ${exiled.length===1?'it':'them'} this turn.`]};
};
// The practice seat's exile: a land while its land drop is still open on its
// own turn, else the cheapest nonland — the card it is likeliest to play.
const exilePolicy=(state,item,restIds)=>{
 const shape=selectionShapeForItem(item),library=state[zoneKey(item.controller,'Library')]||[];
 const rest=restIds.map(id=>library.find(c=>c.instanceId===id)).filter(Boolean);
 const wantsLand=state.activePlayer===item.controller&&(state.landsPlayedThisTurn||0)<1;
 const ranked=[...rest].sort((a,b)=>{const la=isLand(a),lb=isLand(b);if(la!==lb)return (wantsLand?la:lb)?-1:1;return (Number(a.cmc)||0)-(Number(b.cmc)||0);});
 return ranked.slice(0,Math.min(shape.exile||0,rest.length)).map(c=>c.instanceId);
};
const afterPick=(state,item,data,ctx)=>{
 const shape=selectionShapeForItem(item),rest=data.lookedIds.filter(id=>!data.selectedIds.includes(id));
 if(shape.exile&&data.exileIds===undefined&&rest.length){
  if(seatIsHuman(state,item.controller))return {...state,pendingResolutionChoice:requestFor(state,item,{...data,stage:'exile'})};
  return afterPick(state,item,{...data,exileIds:exilePolicy(state,item,rest)},ctx);
 }
 const bottom=rest.filter(id=>!exileIdsOf(data).includes(id));
 if(shape.order==='chosen'&&bottom.length>1&&seatIsHuman(state,item.controller))
  return {...state,pendingResolutionChoice:requestFor(state,item,{...data,stage:'bottom'})};
 return finish(state,item,data,shape.order==='random'?shuffle(bottom):bottom,ctx);
};
export const resolveLibrarySelection=(state,item,ctx={})=>{
 const shape=selectionShapeForItem(item),lookedIds=(state[zoneKey(item.controller,'Library')]||[]).slice(0,selectionLook(state,item,shape)).map(c=>c.instanceId);
 const data={itemId:item.instanceId,lookedIds,selectedIds:[],stage:'choose'};
 if(lookedIds.length&&seatIsHuman(state,item.controller))return {handled:true,state:{...state,pendingResolutionChoice:requestFor(state,item,data)}};
 const selectedIds=[...selectionCandidates(state,item)].sort((a,b)=>(b.cmc||0)-(a.cmc||0)).slice(0,shape.take).map(c=>c.instanceId);
 return {handled:true,state:afterPick(state,item,{...data,selectedIds},ctx)};
};
registerResumer('librarySelection',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>{
 const data=request.payload,item=state.stack.find(i=>i.instanceId===data.itemId);if(!item)return state;
 const ids=answers.at(-1).answer;
 return data.stage==='choose'?afterPick(state,item,{...data,selectedIds:ids},ctx):
  data.stage==='exile'?afterPick(state,item,{...data,exileIds:ids},ctx):finish(state,item,data,ids,ctx);
}}));
