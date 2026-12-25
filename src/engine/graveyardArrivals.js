import {liveSeats,zoneKey} from './seats';
import {hasSuspendGraveyardObserver,suspendTriggersFor} from './suspend';
import {generateInstanceId} from '../services/gameEngine';
import {orderSimultaneousTriggers} from './simultaneousTriggers';
import {afterStackPush} from './priorityCore';
import {hasGraveyardCollector,collectGraveyardCollectors} from './graveyardCollectors';
import {hasGraveyardTrigger,graveyardTriggersForBatch} from './graveyardTriggers';
import {applyGraveyardReplacements,selfArrivalAbility,selfArrivalItem} from './graveyardReplacement';
import {stampArrivalOnce} from './graveyardTriggerShape';
import {noteGraveyardArrivals,noteDescended} from './graveyardArrivalLedger';
import {hasGraveyardCardListener,announceGraveyardCards} from './graveyardCardTriggers';

// Observe each arrival after its destination is committed, including spells,
// mill, discard, and death. An arrival stamp prevents an enclosing mutation
// from announcing again when a nested mutation already delivered the event.
// EDHREC cluster 127 — first the replacements that should have kept a card
// out of the graveyard (Rest in Peace, Blightsteel Colossus…): a card they
// move was never there, so no observer below sees it arrive. Then a card's
// own "When ~ is put into a graveyard from anywhere" trigger (Kozilek).
// EDHREC cluster 533 — and the turn's arrivals are noted for "put there
// this turn" (Abyssal Harvester), after the replacements have had their say.
export const observeGraveyardArrivals = (before,state,ctx={}) => {
 // EDHREC cluster 541 — and whose graveyard a permanent card reached (descend).
 state=noteDescended(before,noteGraveyardArrivals(before,applyGraveyardReplacements(before,state,ctx)));
 const selfWatch=liveSeats(state).some(side=>{const key=zoneKey(side,'Graveyard');if(before?.[key]===state[key])return false;
  const had=new Set((before?.[key]||[]).map(c=>c.instanceId));
  return (state[key]||[]).some(c=>!c.graveyardArrivalId&&!had.has(c.instanceId)&&selfArrivalAbility(c));});
 if(!selfWatch&&!hasSuspendGraveyardObserver(state)&&!hasGraveyardCollector(state)&&!hasGraveyardTrigger(state)&&!hasGraveyardCardListener(state))return state;
 let next=state;
 for(const side of liveSeats(state)){
  const key=zoneKey(side,'Graveyard'),previous=new Set((before[key]||[]).map(c=>c.instanceId));
  const arrivals=(state[key]||[]).filter(c=>!previous.has(c.instanceId)&&!c.isToken&&!c.isCopy&&!c.isAbility&&!c.isTrigger&&!c.graveyardArrivalId);
  const stamped=[];
  for(const card of arrivals){
   const subject={...card,graveyardArrivalId:generateInstanceId('graveyard_arrival')};
   stamped.push(subject);
   next={...next,[key]:next[key].map(c=>c.instanceId===subject.instanceId?subject:c)};
   const collected=suspendTriggersFor(next,{type:'graveyardArrival',controller:side,subject},generateInstanceId);
   const own=selfArrivalAbility(subject);
   const items=[...collected.items,...collectGraveyardCollectors(before,collected.state,side,subject,generateInstanceId),
    ...(own?[selfArrivalItem(subject,side,own,generateInstanceId)]:[])];
   if(own)collected.state={...collected.state,logHistory:[...(collected.state.logHistory||[]),`[Trigger] "${subject.name}" is put into ${side.toUpperCase()}'s graveyard — its trigger goes on the Stack.`]};
   next=items.length?afterStackPush({...collected.state,stack:[...(collected.state.stack||[]),...items]}):collected.state;
  }
  const items=graveyardTriggersForBatch(before,next,side,stamped,generateInstanceId);
  if(items.length)next=afterStackPush({...next,stack:[...(next.stack||[]),...items],logHistory:[...(next.logHistory||[]),
   ...items.map(item=>`[Trigger] "${item.card.originalCard.name}" observes ${item.triggerContext.subjects.length} card(s) entering ${side.toUpperCase()}'s graveyard.`)]});
  // EDHREC cluster 370 — a once-each-turn arrival trigger is spent for the turn.
  for(const item of items)if(item.card.ability?.oncePerTurn)next=stampArrivalOnce(next,item.card.originalCard,item.controller,item.card.ability);
  next=announceGraveyardCards(before,next,side,stamped,ctx);
 }
 return orderSimultaneousTriggers(next,before.stack||[]);
};
