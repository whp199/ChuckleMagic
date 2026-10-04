import {hasSeating,turnOrdinal,extraTurnTag} from './phases';

// A choice is spent at announcement, even if the trigger is countered.
// Keep the history outside the permanent: discard/sacrifice costs can make
// the source leave before its waiting triggers are announced. A new visit
// to the battlefield has a different enteredAt and gets fresh choices.
const turnKey=state=>hasSeating(state)?String(turnOrdinal(state)):`${state.turnNumber}:${state.activePlayer||''}${extraTurnTag(state)}`;
export const triggerModeSource=item=>{
 const source=item.triggerContext?.sourceLastKnown||item.card.originalCard;
 return {sourceId:source.instanceId,enteredAt:source.enteredAt??null,abilityId:item.card.ability.id};
};
const sameSource=(a,b)=>a.sourceId===b.sourceId&&a.enteredAt===b.enteredAt&&a.abilityId===b.abilityId;
// EDHREC cluster 345 — a choice made "that hasn't been chosen" with no "this
// turn" (Silent Hallcreeper) is kept for as long as the object stays; a new
// visit to the battlefield has a different enteredAt and gets fresh choices.
export const usedTriggerModes=(state,source)=>
 (state.chosenTriggerModes||[]).filter(row=>(row.ever||row.turn===turnKey(state))&&sameSource(row,source)).map(row=>row.mode);
export const rememberTriggerMode=(state,item,mode)=>{
 if(!item.card.ability.modeOncePerTurn)return state;
 const turn=turnKey(state),source=triggerModeSource(item);
 return {...state,chosenTriggerModes:[...(state.chosenTriggerModes||[]).filter(row=>row.ever||row.turn===turn),
  {...source,turn,mode,...(item.card.ability.modeOnceEver?{ever:true}:{})}]};
};
