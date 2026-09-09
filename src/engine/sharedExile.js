import {sharedExileAbility,sharedPlayAbility,sharedExileKey} from './sharedExileShape';
import {liveSeats,zoneKey,isEliminated,labelFor} from './seats';
import {computeStatics,hasLostAllAbilities} from './statics';
import {extraTriggerTimes,effectiveTypeLine} from './replacements';
import {turnOrdinal} from './phases';
import {afterStackPush} from './priorityCore';
import {orderSimultaneousTriggers} from './simultaneousTriggers';
import {orderNewControllerTriggers} from './triggerOrder';

const sources=state=>{
 const map=computeStatics(state);
 return liveSeats(state).flatMap(controller=>(state[zoneKey(controller,'Battlefield')]||[])
  .filter(card=>!card.phasedOut&&!hasLostAllAbilities(map,card)).map(card=>({card,controller})));
};
const permissionSource=(state,permission,controller)=>{
 if(!permission?.sharedSource||isEliminated(state,controller)||state.activePlayer!==controller)return null;
 return sources(state).find(({card})=>sharedExileKey(card)===permission.sharedSource&&sharedPlayAbility(card)&&card.sharedExilePlayedTurn!==turnOrdinal(state))||null;
};
export const sharedExilePlayable=(card,state,controller)=>{
 const permission=card?.castPermission;
 if(!permissionSource(state,permission,controller))return false;
 return liveSeats(state).some(side=>(state[zoneKey(side,'Exile')]||[]).some(c=>c.instanceId===card.instanceId&&
  c.castPermission?.sharedSource===permission.sharedSource&&c.castPermission?.exileId===permission.exileId));
};
const stackItems=(state,source,controller,affected,makeId,event)=>{
 const fieldKey=zoneKey(controller,'Battlefield'),map=computeStatics(state);
 const eligible=(state[fieldKey]||[]).filter(c=>!c.phasedOut&&!hasLostAllAbilities(map,c));
 return Array.from({length:1+extraTriggerTimes({...state,[fieldKey]:eligible},{...source,typeLine:effectiveTypeLine(source,map)},controller,event)},()=>({
  instanceId:makeId('trigger'),controller,isTrigger:true,card:{instanceId:makeId('trigger_card'),isTrigger:true,typeLine:'Triggered Ability',
   name:`${source.name} — Exile top card${affected==='all'?'s':''}`,originalCard:source,
   rulesText:affected==='all'?"Exile the top card of each player's library.":`Exile the top card of ${labelFor(affected)}'s library.`,
   sharedExileTop:{key:sharedExileKey(source),sourceName:source.name,affected}}}));
};
// The permission is used once, even if the cast is countered or the source is
// sacrificed to pay for that spell. Its reflexive trigger waits above the cast.
export const consumeSharedExilePlay=(state,event,makeId)=>{
 const source=permissionSource(state,event.subject?.castPermission,event.controller);
 if(!source)return state;
 const {card,controller}=source,key=zoneKey(controller,'Battlefield');
 const items=stackItems(state,card,controller,event.controller,makeId,{type:'sharedExilePlay',controller:event.controller,subject:event.subject});
 const next={...state,[key]:state[key].map(c=>c.instanceId===card.instanceId?{...c,sharedExilePlayedTurn:turnOrdinal(state)}:c),
  logHistory:[...(state.logHistory||[]),`[Permission] ${labelFor(event.controller)} uses this turn's play from "${card.name}" to play "${event.subject.name}".`]};
 if(/\bland\b/i.test(event.subject.typeLine||''))return afterStackPush({...next,stack:[...(next.stack||[]),...items],
  logHistory:[...next.logHistory,...items.map(i=>`[Trigger] ${labelFor(i.controller)} puts "${i.card.name}" on the stack.`)]});
 return {...next,pendingSharedExilePlays:[...(next.pendingSharedExilePlays||[]),...items.map(item=>({cardId:event.subject.instanceId,item}))]};
};
export const stackSharedExilePlay=(state,cardId)=>{
 const pending=state.pendingSharedExilePlays||[],items=pending.filter(p=>p.cardId===cardId).map(p=>p.item).filter(i=>!isEliminated(state,i.controller));
 if(!pending.length)return state;
 const next={...state,stack:[...(state.stack||[]),...items],logHistory:[...(state.logHistory||[]),
  ...items.map(i=>`[Trigger] ${labelFor(i.controller)} puts "${i.card.name}" on the stack.`)]};
 const rest=pending.filter(p=>p.cardId!==cardId);if(rest.length)next.pendingSharedExilePlays=rest;else delete next.pendingSharedExilePlays;
 return next;
};
export const sharedExileLossTriggers=(state,losers,makeId,ctx={})=>{
 const items=sources(state).flatMap(({card,controller})=>sharedExileAbility(card)?losers.filter(side=>side!==controller)
  .flatMap(side=>stackItems(state,card,controller,'all',makeId,{type:'playerLost',controller:side})):[]);
 if(!items.length)return state;
 const next=orderSimultaneousTriggers(afterStackPush({...state,stack:[...(state.stack||[]),...items],logHistory:[...(state.logHistory||[]),
  ...items.map(i=>`[Trigger] ${labelFor(i.controller)} puts "${i.card.name}" on the stack after an opponent loses.`)]}),state.stack);
 return ctx.deferTriggerAnnouncement?next:orderNewControllerTriggers(next,state.stack);
};
