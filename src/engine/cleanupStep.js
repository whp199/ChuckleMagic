import {clearCleanupEffects} from '../services/gameEngine';
import {cleanupDiscardCount} from './handSize';
import {seatIsHuman,zoneKey,labelFor} from './seats';
import {grantPriority,activeForPriority} from './priorityCore';
import {applyMutations} from './mutations';
import {runStateBasedActions} from './sba';
import {advancePhaseWithDraws} from './drawResolution';
import {registerResumer} from './resumers';
import {announceZoneTargets} from './zoneTargets';
import {orderNewControllerTriggers} from './triggerOrder';
import {cleanupDepartureTriggersFor} from './delayedDepartures';
import {generateInstanceId} from '../services/gameEngine';

const finishCleanup=(state,ctx)=>{
 const cleared=clearCleanupEffects(state);let sbaPerformed=false;
 const checked=runStateBasedActions(cleared,{...ctx,forceStackTriggers:true,deferTriggerAnnouncement:true,onStateBasedAction:()=>{sbaPerformed=true;}});
 const announced=orderNewControllerTriggers(announceZoneTargets(checked),[]);
 // CR 514.3a: any SBA or waiting trigger opens priority. Passing on the
 // empty stack then starts another cleanup, with no repeated end-step event.
 if(sbaPerformed||announced.stack.length||announced.pendingCardPick||announced.pendingResolutionChoice||announced.pendingZoneTarget)
  return grantPriority(announced,activeForPriority(announced));
 return advancePhaseWithDraws(announced,ctx);
};

const discardSelected=(state,ids,ctx)=>finishCleanup(applyMutations(state,
 [{type:'DISCARD_SELECTED',subjects:[{controller:state.activePlayer,cardIds:ids}]}],state.activePlayer,
 {...ctx,forceStackTriggers:true,deferStateBasedActions:true,deferTriggerAnnouncement:true}),ctx);

registerResumer('cleanupDiscard',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>
 discardSelected(state,answers.at(-1).answer,ctx)}));

export const runCleanupStep=(state,ctx={})=>{
 if(state.stack.length||state.pendingResolutionChoice||state.pendingDiscardRequest||state.pendingCardPick||state.pendingZoneTarget)return state;
 const controller=state.activePlayer,count=cleanupDiscardCount(state,controller);
 const next={...state,currentPhase:'cleanup',priorityPlayer:null,passedInSuccession:0,
  logHistory:[...state.logHistory,`[Cleanup] ${labelFor(controller)} begins cleanup${count?` and must discard ${count} card(s)`:''}.`]};
 // EDHREC — a delayed trigger due "at the beginning of the next cleanup step"
 // (Necromancy's instant-timing sacrifice) goes on the stack now; CR 514.3a
 // then gives priority, and a fresh cleanup follows once the stack is empty.
 const departures=cleanupDepartureTriggersFor(next,generateInstanceId);
 if(departures.items.length){
  const stacked=orderNewControllerTriggers(announceZoneTargets({...departures.state,stack:[...(departures.state.stack||[]),...departures.items],
   logHistory:[...departures.state.logHistory,`[Trigger] ${departures.items.map(i=>`"${i.card.name}"`).join(', ')} go(es) on the Stack at the beginning of cleanup.`]}),[]);
  return grantPriority(stacked,activeForPriority(stacked));
 }
 if(count>0&&seatIsHuman(state,controller))return {...next,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',
  controller,who:controller,audience:controller,sourceCardName:'Cleanup',prompt:`Discard ${count} card(s) to your maximum hand size.`,
  cards:state[zoneKey(controller,'Hand')],min:count,max:count,resumeKey:'cleanupDiscard',remainingSeats:[],answers:[],payload:{}}};
 if(count>0)return finishCleanup(applyMutations(next,[{type:'DISCARD',controller,amount:count}],controller,
  {...ctx,forceStackTriggers:true,deferStateBasedActions:true,deferTriggerAnnouncement:true}),ctx);
 return finishCleanup(next,ctx);
};
