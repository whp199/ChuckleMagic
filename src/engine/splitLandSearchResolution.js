import {splitLandSearchShape,splitLandSearchLimit,splitLandSearchCandidates} from './splitLandSearchShape';
import {zoneKey,seatIsHuman} from './seats';
import {registerResumer} from './resumers';
import {completeLibraryEntry} from './libraryEntry';
import {entryTransactionContext} from './entryTransactions';
import {orderNewControllerTriggers} from './triggerOrder';
import {shuffle} from '../services/gameEngine';

const finish=(state,item,ids,battlefieldId,ctx)=>{
 const key=zoneKey(item.controller,'Library'),library=state[key]||[],cards=splitLandSearchCandidates(state,item.controller).filter(c=>ids.includes(c.instanceId));
 const field=cards.find(c=>c.instanceId===battlefieldId)||cards[0],hand=cards.filter(c=>c!==field),selected=new Set(cards.map(c=>c.instanceId)),stack=state.stack.filter(i=>i!==item);
 const next=completeLibraryEntry(state,{controller:item.controller,assignments:{battlefield:field?[field]:[],hand},
  newLibrary:shuffle(library.filter(c=>!selected.has(c.instanceId))),request:{card:item.card,newStack:stack,reveal:true,
   sourceCardName:item.card.name,slotConfig:[{id:'battlefield',count:1,tapped:true},{id:'hand',count:2}],
   exileOnResolve:ctx.exileOnResolve,rebound:ctx.rebound}}, {...ctx,forceStackTriggers:true,deferTriggerAnnouncement:true});
 return orderNewControllerTriggers(next,stack);
};
const request=(state,item,cards,max,stage,chosenIds,ctx)=>({...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',
 controller:item.controller,who:item.controller,audience:item.controller,sourceCardName:item.card.name,cards,min:stage==='battlefield'?1:0,
 max:stage==='battlefield'?1:Math.min(max,cards.length),prompt:stage==='battlefield'?'Choose one Forest to enter tapped. Put the rest into your hand.':`Search for up to ${max} basic Forest cards. You may choose none.`,
 resumeKey:'splitLandSearch',remainingSeats:[],answers:[],payload:{itemId:item.instanceId,max,stage,chosenIds,context:entryTransactionContext(ctx)}}});
registerResumer('splitLandSearch',(req,ctx)=>({decide:()=>null,settle:(state,answers)=>{
 const data=req.payload,item=state.stack.find(i=>i.instanceId===data.itemId);if(!item)return state;
 const ids=answers.at(-1).answer,context={...ctx,...data.context};
 if(data.stage==='battlefield')return finish(state,item,data.chosenIds,ids[0],context);
 if(ids.length<=1)return finish(state,item,ids,ids[0],context);
 return request(state,item,splitLandSearchCandidates(state,item.controller).filter(c=>ids.includes(c.instanceId)),data.max,'battlefield',ids,context);
}}));
export const resolveSplitLandSearch=(state,item,ctx={})=>{
 const spec=splitLandSearchShape(item.card),max=splitLandSearchLimit(state,item.controller,spec),cards=splitLandSearchCandidates(state,item.controller);
 if(!cards.length||!seatIsHuman(state,item.controller)){
  const ids=cards.slice(0,max).map(c=>c.instanceId);return {handled:true,state:finish(state,item,ids,ids[0],ctx)};
 }
 return {handled:true,state:request(state,item,cards,max,'search',[],ctx)};
};
