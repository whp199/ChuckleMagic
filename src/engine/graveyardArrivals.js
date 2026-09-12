import {liveSeats,zoneKey} from './seats';
import {hasSuspendGraveyardObserver,suspendTriggersFor} from './suspend';
import {generateInstanceId} from '../services/gameEngine';
import {orderSimultaneousTriggers} from './simultaneousTriggers';
import {afterStackPush} from './priorityCore';
import {hasGraveyardCollector,collectGraveyardCollectors} from './graveyardCollectors';
import {hasGraveyardTrigger,graveyardTriggersForBatch} from './graveyardTriggers';

// Observe each arrival after its destination is committed, including spells,
// mill, discard, and death. An arrival stamp prevents an enclosing mutation
// from announcing again when a nested mutation already delivered the event.
export const observeGraveyardArrivals = (before,state) => {
 if(!hasSuspendGraveyardObserver(state)&&!hasGraveyardCollector(state)&&!hasGraveyardTrigger(state))return state;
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
   const items=[...collected.items,...collectGraveyardCollectors(before,collected.state,side,subject,generateInstanceId)];
   next=items.length?afterStackPush({...collected.state,stack:[...(collected.state.stack||[]),...items]}):collected.state;
  }
  const items=graveyardTriggersForBatch(before,next,side,stamped,generateInstanceId);
  if(items.length)next=afterStackPush({...next,stack:[...(next.stack||[]),...items],logHistory:[...(next.logHistory||[]),
   ...items.map(item=>`[Trigger] "${item.card.originalCard.name}" observes ${item.triggerContext.subjects.length} card(s) entering ${side.toUpperCase()}'s graveyard.`)]});
 }
 return orderSimultaneousTriggers(next,before.stack||[]);
};
