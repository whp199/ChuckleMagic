import {librarySelectionShape} from './librarySelectionShape';
import {compiledSpellEffects} from './abilities';
import {zoneKey,seatIsHuman} from './seats';
import {computeStatics} from './statics';
import {effectiveTypeLine} from './replacements';
import {registerResumer} from './resumers';
import {completeLibraryEntry} from './libraryEntry';
import {shuffle} from '../services/gameEngine';

export const selectionShapeForItem=item=>librarySelectionShape(item?.card?.ability)||
 (!item?.card?.isAbility&&!item?.card?.isTrigger&&compiledSpellEffects(item?.card).length===1?librarySelectionShape(compiledSpellEffects(item.card)[0]):null);
export const selectionCandidates=(state,item,shape=selectionShapeForItem(item))=>{
 const statics=computeStatics(state),lands=(state[zoneKey(item.controller,'Battlefield')]||[])
  .filter(c=>!c.phasedOut&&/\bland\b/i.test(effectiveTypeLine(c,statics))).length;
 return (state[zoneKey(item.controller,'Library')]||[]).slice(0,shape.look).filter(c=>
  (!shape.creature||/\bcreature\b/i.test(c.typeLine))&&(!shape.mvFromLands||(Number(c.cmc)||0)<=lands));
};
const requestFor=(state,item,data)=>{
 const shape=selectionShapeForItem(item),library=state[zoneKey(item.controller,'Library')]||[];
 const choosing=data.stage==='choose',ids=choosing?data.lookedIds:data.lookedIds.filter(id=>!data.selectedIds.includes(id));
 const legal=choosing?selectionCandidates(state,item).map(c=>c.instanceId):ids,max=choosing?Math.min(shape.take,legal.length):ids.length;
 return {type:'resolutionChoice',kind:'cards',controller:item.controller,who:item.controller,audience:item.controller,
  sourceCardName:item.card.originalCard?.name||item.card.name,cards:ids.map(id=>library.find(c=>c.instanceId===id)),
  selectableIds:legal,min:choosing&&shape.optional?0:max,max,orderCards:!choosing,
  prompt:choosing?`Look at the top ${data.lookedIds.length}. Choose ${shape.optional?'up to ':''}${max} ${shape.creature?'creature card':'card'}${max===1?'':'s'} for your ${shape.to}.`:undefined,
  choiceDescription:choosing&&shape.mvFromLands?'Choose a creature with mana value no greater than the number of lands you control. Other cards cannot be selected.':undefined,
  orderTitle:`${item.card.originalCard?.name||item.card.name} — Order the Bottom`,
  orderInstruction:'on the bottom of your library — your FIRST pick will be drawn first',
  resumeKey:'librarySelection',remainingSeats:[],answers:[],payload:data};
};
export const validLibrarySelectionRequest=(state,request)=>{
 const data=request.payload,item=state.stack?.find(i=>i.instanceId===data?.itemId),shape=selectionShapeForItem(item);
 if(!shape||item.controller!==request.controller||!['choose','bottom'].includes(data.stage)||
  !Array.isArray(data.lookedIds)||!Array.isArray(data.selectedIds)||new Set(data.selectedIds).size!==data.selectedIds.length||
  data.selectedIds.some(id=>!data.lookedIds.includes(id)))return false;
 const ids=(state[zoneKey(item.controller,'Library')]||[]).slice(0,shape.look).map(c=>c.instanceId);
 if(JSON.stringify(ids)!==JSON.stringify(data.lookedIds)||data.stage==='choose'&&data.selectedIds.length)return false;
 const legal=selectionCandidates(state,item).map(c=>c.instanceId),max=Math.min(shape.take,legal.length);
 if(data.stage==='bottom'&&(shape.order!=='chosen'||data.selectedIds.length>max||
  !shape.optional&&data.selectedIds.length!==max||data.selectedIds.some(id=>!legal.includes(id))))return false;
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
 const shape=selectionShapeForItem(item),library=state[zoneKey(item.controller,'Library')]||[],byId=new Map(library.map(c=>[c.instanceId,c]));
 const remaining=bottomIds.map(id=>byId.get(id)).filter(Boolean),cards=data.selectedIds.map(id=>byId.get(id)).filter(Boolean);
 return completeLibraryEntry(state,{controller:item.controller,overrides:{allAsEntersChoices:true},assignments:{[shape.to]:cards},newLibrary:remaining,
  request:{mode:'lookPick',libraryOwner:item.controller,lookedIds:data.lookedIds,bottomOrder:shape.order,
   privateSelection:!shape.reveal,sourceCardName:item.card.originalCard?.name||item.card.name,reveal:shape.reveal,
   card:item.card,newStack:state.stack.filter(i=>i.instanceId!==item.instanceId),spellController:item.controller,
   slotConfig:[{id:shape.to,tapped:false}]}},{...ctx,forceStackTriggers:true});
};
const afterPick=(state,item,data,ctx)=>{
 const shape=selectionShapeForItem(item),bottom=data.lookedIds.filter(id=>!data.selectedIds.includes(id));
 if(shape.order==='chosen'&&bottom.length>1&&seatIsHuman(state,item.controller))
  return {...state,pendingResolutionChoice:requestFor(state,item,{...data,stage:'bottom'})};
 return finish(state,item,data,shape.order==='random'?shuffle(bottom):bottom,ctx);
};
export const resolveLibrarySelection=(state,item,ctx={})=>{
 const shape=selectionShapeForItem(item),lookedIds=(state[zoneKey(item.controller,'Library')]||[]).slice(0,shape.look).map(c=>c.instanceId);
 const data={itemId:item.instanceId,lookedIds,selectedIds:[],stage:'choose'};
 if(lookedIds.length&&seatIsHuman(state,item.controller))return {handled:true,state:{...state,pendingResolutionChoice:requestFor(state,item,data)}};
 const selectedIds=[...selectionCandidates(state,item)].sort((a,b)=>(b.cmc||0)-(a.cmc||0)).slice(0,shape.take).map(c=>c.instanceId);
 return {handled:true,state:afterPick(state,item,{...data,selectedIds},ctx)};
};
registerResumer('librarySelection',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>{
 const data=request.payload,item=state.stack.find(i=>i.instanceId===data.itemId);if(!item)return state;
 const ids=answers.at(-1).answer;
 return data.stage==='choose'?afterPick(state,item,{...data,selectedIds:ids},ctx):finish(state,item,data,ids,ctx);
}}));
