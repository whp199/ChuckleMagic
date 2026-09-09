import {applyMutations} from './mutations';
import {zoneKey,seatIsHuman,isEliminated} from './seats';
import {archiveKey} from './sacrificeArchiveShape';
import {archivedCards} from './sacrificeArchive';
import {registerResumer} from './resumers';
import {performRoll,rollLogLines} from './dice';
import {emitEvent} from './events';

export const resolveArchivedSacrifice=(state,item,ctx={})=>{
 const record=item.card.archivedSacrifice;
 const target=record.objectId&&!isEliminated(state,record.owner)&&(state[zoneKey(record.owner,'Graveyard')]||[])
  .find(c=>c.instanceId===record.cardId&&c.graveyardObjectId===record.objectId);
 const next={...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId)};
 return {handled:true,state:applyMutations(next,target?[{type:'MOVE_CARD',cardId:target.instanceId,to:'exile',
  archiveLink:{key:record.key,sourceName:item.card.originalCard.name}}]:[],item.controller,ctx)};
};
const finish=(state,item,selected,ctx)=>{
 const current=state.stack.find(i=>i.instanceId===item.instanceId);
 if(!current)return state;
 const cards=archivedCards(state,archiveKey(current.card.originalCard));
 const wanted=selected.filter(old=>cards.some(c=>c.instanceId===old.instanceId&&c.sacrificeArchive.exileId===old.sacrificeArchive?.exileId))
  .slice(0,current.archiveRoll.result);
 return applyMutations({...state,stack:state.stack.filter(i=>i!==current)},wanted.map(c=>({type:'MOVE_CARD',cardId:c.instanceId,to:'hand'})),
  current.controller,{...ctx,resolvingCard:null});
};
registerResumer('archiveReturn',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>
 finish(state,request.payload.item,request.cards.filter(c=>answers.at(-1)?.answer?.includes(c.instanceId)),ctx)}));
export const resolveArchiveReturn=(state,item,ctx={})=>{
 let next=state,current=item;
 if(!current.archiveRoll){
  const roll=performRoll(next,item.controller,10);
  current={...item,archiveRoll:{...roll,result:roll.kept[0]}};
  next={...next,stack:next.stack.map(i=>i.instanceId===item.instanceId?current:i),logHistory:[...next.logHistory,
   ...rollLogLines(roll,{controller:item.controller,sides:10,label:item.card.originalCard.name})]};
  next=emitEvent(next,{type:'diceRolled',controller:item.controller},{...ctx,deferStateBasedActions:true,deferTriggerAnnouncement:true,forceStackTriggers:true}).state;
 }
 const cards=archivedCards(next,archiveKey(current.card.originalCard));
 if(!seatIsHuman(next,current.controller)||!cards.length)return {handled:true,state:finish(next,current,
  cards.filter(c=>c.owner===current.controller).sort((a,b)=>(b.cmc||0)-(a.cmc||0)).slice(0,current.archiveRoll.result),ctx)};
 return {handled:true,state:{...next,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',cards,min:0,max:Math.min(cards.length,current.archiveRoll.result),
  controller:current.controller,who:current.controller,audience:current.controller,sourceCardName:current.card.originalCard.name,
  choiceLabel:`return up to ${current.archiveRoll.result} cards to their owners' hands (rolled ${current.archiveRoll.result})`,
  resumeKey:'archiveReturn',remainingSeats:[],answers:[],payload:{item:current}}}};
};
