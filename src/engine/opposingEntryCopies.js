import {hasOpposingEntryCopy} from './stackCopies';
import {liveSeats,zoneKey} from './seats';
import {computeStatics,hasLostAllAbilities} from './statics';
import {effectiveTypeLine,extraTriggerTimes} from './replacements';
import {generateInstanceId} from '../services/gameEngine';

export const opposingEntryCopyListeners=(state,event)=>{
 if(event.type!=='etb'||!event.subject?.instanceId)return [];
 const statics=computeStatics(state);
 if(!/\bcreature\b/i.test(effectiveTypeLine(event.subject,statics)))return [];
 return liveSeats(state).filter(side=>side!==event.controller).flatMap(controller=>
  (state[zoneKey(controller,'Battlefield')]||[]).filter(card=>!card.phasedOut&&!hasLostAllAbilities(statics,card)&&
   hasOpposingEntryCopy(card.rulesText)).map(card=>({card,controller})));
};

export const opposingEntryCopyTriggers=(before,after,event,listeners,observerState=before)=>{
 if(!listeners.length)return [];
 const old=new Set((before.stack||[]).map(item=>item.instanceId));
 const originals=(after.stack||[]).filter(item=>!old.has(item.instanceId)&&item.card?.isTrigger&&!item.isCopy&&!item.card.isCopy&&
  item.triggerContext?.eventType==='etb'&&item.card.originalCard?.instanceId===event.subject?.instanceId&&
  (item.card.originalCard.enteredAt??null)===(event.subject.enteredAt??null));
 return originals.flatMap(original=>listeners.flatMap(({card,controller})=>{
  const cause={type:'abilityTriggered',controller:original.controller,subject:event.subject};
  return Array.from({length:1+extraTriggerTimes(observerState,card,controller,cause)},()=>({
   instanceId:generateInstanceId('trigger'),controller,isTrigger:true,triggeredByAbility:true,
   card:{instanceId:generateInstanceId('trigger_card'),name:`${card.name} Trigger`,typeLine:'Triggered Ability',isTrigger:true,
    originalCard:card,copyInstruction:{kind:'opposingEntry',original},
    rulesText:'You may copy that ability. You may choose new targets for the copy.'}
  }));
 }));
};
