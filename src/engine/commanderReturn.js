import {liveSeats,zoneKey,seatIsAi,labelFor} from './seats';
import {hasOpenRequest} from './requests';

// Commander recovery is a state-based choice, never an interruption of a
// resolving spell's sacrifices, milling, or return/entry choices (CR 903.9a).
export const commanderReturnChoices=state=>!state||state.mulliganPhase||hasOpenRequest(state)?[]:
 liveSeats(state).flatMap(controller=>['Graveyard','Exile'].flatMap(zone=>
  (state[zoneKey(controller,zone)]||[]).filter(c=>c.isCommander&&!c.zoneChoiceMade)
   .map(card=>({controller,card,fromZone:zone.toLowerCase()}))));

export const returnAiCommanders=state=>{
 let next=state;
 for(const choice of commanderReturnChoices(state).filter(c=>seatIsAi(state,c.controller))){
  const {controller,card,fromZone}=choice,key=zoneKey(controller,fromZone==='graveyard'?'Graveyard':'Exile'),cz=zoneKey(controller,'CommandZone');
  next={...next,[key]:next[key].filter(c=>c.instanceId!==card.instanceId),[cz]:{...next[cz],inZone:true},
   logHistory:[...next.logHistory,`${labelFor(controller)} returns Commander "${card.name}" to the Command Zone.`]};
 }
 return next;
};
