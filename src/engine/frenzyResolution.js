import {frenzyShape} from './frenzyShape';
import {performRoll,rollLogLines} from './dice';
import {emitEvent} from './events';
import {applyMutations} from './mutations';
import {liveSeats,zoneKey,seatIsHuman,labelFor} from './seats';
import {computeStatics} from './statics';
import {effectiveTypeLine} from './replacements';
import {turnOrdinal} from './phases';
import {registerResumer} from './resumers';

export const frenzyCandidates=state=>{const map=computeStatics(state);return liveSeats(state).flatMap(side=>(state[zoneKey(side,'Battlefield')]||[])
 .filter(c=>!c.phasedOut&&/\bcreature\b/i.test(effectiveTypeLine(c,map))));};
const finish=(state,item,chosen,ctx)=>{
 const live=state.stack.find(i=>i.instanceId===item.instanceId);if(!live)return state;
 let next={...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId)};
 if(live.frenzyRoll.result>=15)next={...next,blockChooser:{controller:item.controller,untilTurn:turnOrdinal(next),sourceName:item.card.name},
  logHistory:[...next.logHistory,`[Combat] ${labelFor(item.controller)} chooses which creatures block and how they block this turn.`]};
 else{
  const ids=new Set(chosen.filter(old=>frenzyCandidates(next).some(c=>c.instanceId===old.instanceId&&c.enteredAt===old.enteredAt)).map(c=>c.instanceId));
  for(const side of liveSeats(next)){const key=zoneKey(side,'Battlefield');next={...next,[key]:(next[key]||[]).map(c=>ids.has(c.instanceId)?{...c,mustBlockThisTurn:(c.mustBlockThisTurn||0)+1}:c)};}
  next={...next,logHistory:[...next.logHistory,`[Combat] ${chosen.filter(c=>ids.has(c.instanceId)).map(c=>`"${c.name}"`).join(', ')||'No creatures'} must block this turn if able.`]};
 }
 return applyMutations(next,[],item.controller,{...ctx,resolvingCard:item.card,exileOnResolve:!!item.exileOnResolve});
};
registerResumer('frenzyRequired',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>
 finish(state,request.payload.item,request.cards.filter(c=>answers.at(-1)?.answer?.includes(c.instanceId)),ctx)}));
export const resolveFrenzy=(state,item,ctx={})=>{
 if(!frenzyShape(item.card))return {handled:false};
 let next=state,current=item;
 if(!current.frenzyRoll){
  const raw=performRoll(next,item.controller,20,2),result=Math.max(...raw.kept),ignore=raw.kept.indexOf(result);
  const roll={...raw,kept:[result],dropped:[...raw.dropped,...raw.kept.filter((_,i)=>i!==ignore)],result};
  current={...item,frenzyRoll:roll};next={...next,stack:next.stack.map(i=>i.instanceId===item.instanceId?current:i),logHistory:[...next.logHistory,
   ...rollLogLines(roll,{controller:item.controller,sides:20,label:item.card.name})]};
  next=emitEvent(next,{type:'diceRolled',controller:item.controller},{...ctx,forceStackTriggers:true,deferStateBasedActions:true,deferTriggerAnnouncement:true}).state;
 }
 const candidates=frenzyCandidates(next);
 if(current.frenzyRoll.result>=15||!seatIsHuman(next,item.controller)||!candidates.length){
  // Practice forces opposing creatures to block; it may still choose none.
  const own=new Set((next[zoneKey(item.controller,'Battlefield')]||[]).map(c=>c.instanceId));
  return {handled:true,state:finish(next,current,candidates.filter(c=>!own.has(c.instanceId)),ctx)};
 }
 return {handled:true,state:{...next,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',cards:candidates,min:0,max:candidates.length,
  controller:item.controller,who:item.controller,audience:item.controller,sourceCardName:item.card.name,
  choiceLabel:`choose creatures that must block this turn if able (rolled ${current.frenzyRoll.result})`,
  resumeKey:'frenzyRequired',remainingSeats:[],answers:[],payload:{item:current}}}};
};
