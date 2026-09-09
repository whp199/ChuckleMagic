import {liveSeats,zoneKey,seatIsAi,seatIsHuman,labelFor} from './seats';
import {hasOpenRequest} from './requests';
import {updateCommander} from './commandZone';

// Commander recovery is a state-based choice, never an interruption of a
// resolving spell's sacrifices, milling, or return/entry choices (CR 903.9a).
export const commanderReturnChoices=state=>!state||state.mulliganPhase||hasOpenRequest(state)?[]:
 liveSeats(state).flatMap(controller=>['Graveyard','Exile'].flatMap(zone=>
  (state[zoneKey(controller,zone)]||[]).filter(c=>c.isCommander&&!c.zoneChoiceMade)
   .map(card=>({controller,card,fromZone:zone.toLowerCase()}))));

// This dialog has no unpaid costs or closure to serialize. The zone sweep
// reconstructs the same unanswered choice from the saved card on restoration.
export const canRestoreCommanderChoice=(state,choice)=>!!choice&&seatIsHuman(state,choice.controller)
 && commanderReturnChoices(state).some(current=>current.controller===choice.controller&&current.fromZone===choice.fromZone
  && current.card.instanceId===choice.card?.instanceId&&current.card.graveyardObjectId===choice.card?.graveyardObjectId);

export const returnAiCommanders=state=>{
 let next=state;
 for(const choice of commanderReturnChoices(state).filter(c=>seatIsAi(state,c.controller))){
  const {controller,card,fromZone}=choice,key=zoneKey(controller,fromZone==='graveyard'?'Graveyard':'Exile'),cz=zoneKey(controller,'CommandZone');
  next={...next,[key]:next[key].filter(c=>c.instanceId!==card.instanceId),[cz]:updateCommander(next[cz],card,{inZone:true}),
   logHistory:[...next.logHistory,`${labelFor(controller)} returns Commander "${card.name}" to the Command Zone.`]};
 }
 return next;
};
