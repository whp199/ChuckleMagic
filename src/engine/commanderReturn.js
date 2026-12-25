import {liveSeats,zoneKey,seatIsAi,seatIsHuman,labelFor} from './seats';
import {hasOpenRequest} from './requests';
import {commanderEntry,updateCommander} from './commandZone';
import {commanderHomePolicy,markCommanderHome} from './commanderHome';

// Commander recovery is a state-based choice, never an interruption of a
// resolving spell's sacrifices, milling, or return/entry choices (CR 903.9a).
//
// A commander in a hand or a library is there because its owner let it (CR
// 903.9b, engine/commanderHome.js asks as the card moves) or because it came by
// a way that does not ask by itself: a draw, a cost, a search. The choice made
// is on the card (`zoneChoiceMade`: true, or the hidden zone it was made for).
const HIDDEN=['Hand','Library'];
const choiceMade=(card,zone)=>HIDDEN.includes(zone)?card.zoneChoiceMade===zone.toLowerCase():card.zoneChoiceMade===true;
export const commanderReturnChoices=state=>!state||state.mulliganPhase||hasOpenRequest(state)?[]:
 liveSeats(state).flatMap(controller=>['Graveyard','Exile',...HIDDEN].flatMap(zone=>
  (state[zoneKey(controller,zone)]||[]).filter(c=>c.isCommander&&!c.faceDown&&!choiceMade(c,zone)&&
    (!HIDDEN.includes(zone)||commanderEntry(state[zoneKey(controller,'CommandZone')],c)))
   .map(card=>({controller,card,fromZone:zone.toLowerCase()}))));

// This dialog has no unpaid costs or closure to serialize. The zone sweep
// reconstructs the same unanswered choice from the saved card on restoration.
export const canRestoreCommanderChoice=(state,choice)=>!!choice&&seatIsHuman(state,choice.controller)
 && commanderReturnChoices(state).some(current=>current.controller===choice.controller&&current.fromZone===choice.fromZone
  && current.card.instanceId===choice.card?.instanceId&&current.card.graveyardObjectId===choice.card?.graveyardObjectId);

const zoneOf=fromZone=>fromZone[0].toUpperCase()+fromZone.slice(1);

/** The owner takes the commander from where it is into the command zone. */
export const takeCommanderHome=(state,{controller,card,fromZone})=>{
 const key=zoneKey(controller,zoneOf(fromZone)),cz=zoneKey(controller,'CommandZone');
 return {...state,[key]:(state[key]||[]).filter(c=>c.instanceId!==card.instanceId),[cz]:updateCommander(state[cz],card,{inZone:true}),
  logHistory:[...state.logHistory,`${labelFor(controller)} returns Commander "${card.name}" to the Command Zone.`]};
};

/**
 * The owner leaves it there. The log names a commander left in a graveyard or in
 * exile; one drawn or put back into a library is no news for the table.
 */
export const leaveCommander=(state,{controller,card,fromZone})=>{
 const zone=zoneOf(fromZone),key=zoneKey(controller,zone),hidden=HIDDEN.includes(zone);
 return {...state,[key]:(state[key]||[]).map(c=>c.instanceId!==card.instanceId?c:hidden?markCommanderHome(c,fromZone):{...c,zoneChoiceMade:true}),
  ...(hidden?{}:{logHistory:[...state.logHistory,`${labelFor(controller)} leaves Commander "${card.name}" in the ${zone==='Exile'?'Exile zone':'Graveyard'}.`]})};
};

export const returnAiCommanders=state=>{
 let next=state;
 // EDHREC cluster 129 — an adventurer commander exiled ON AN ADVENTURE stays:
 // casting it from exile is the point of the Adventure, and pays no tax. The
 // choice is made (so no other seat's return waits behind it).
 const stays=c=>c.fromZone==='exile'?!!c.card.castPermission?.adventure:c.fromZone==='hand'&&commanderHomePolicy(c.card,'hand')==='hand';
 const choices=commanderReturnChoices(state).filter(c=>seatIsAi(state,c.controller));
 for(const choice of choices.filter(stays)){
  const key=zoneKey(choice.controller,zoneOf(choice.fromZone));
  next={...next,[key]:(next[key]||[]).map(c=>c.instanceId!==choice.card.instanceId?c:choice.fromZone==='hand'?markCommanderHome(c,'hand'):{...c,zoneChoiceMade:true})};
 }
 for(const choice of choices.filter(c=>!stays(c)))next=takeCommanderHome(next,choice);
 return next;
};
