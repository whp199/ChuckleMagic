import {applyMutations,continueEntryInstructions} from './mutations';
import {registerResumer} from './resumers';
import {nextDigStage,digRequest,digPolicy,digStillLooked,LIBRARY_DIG_KEY} from './libraryDig';
import {orderNewControllerTriggers} from './triggerOrder';
import {orderSimultaneousTriggers} from './events';

// EDHREC cluster 134 — a human's library dig, one answer per stage: each slot
// that asks, then the bottom order. The last answer runs the finish and then
// the rest of the resolving effect, as the scry park does (lookResolution.js).
const advance=(state,data,ctx)=>{
 // Cards no longer on top: straight to the finish, which says so and moves
 // nothing, rather than a request built from cards that have gone.
 const next=digStillLooked(state,data)?nextDigStage(state,data):{...data,stage:'finish'};
 if(next.stage!=='finish')return {...state,pendingResolutionChoice:digRequest(state,next)};
 const deferred={...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true};
 let after=applyMutations(state,[{type:'FINISH_DIG',data:next}],data.controller,deferred);
 after=continueEntryInstructions(after,data.continuations,{...ctx,forceStackTriggers:true,deferTriggerAnnouncement:true});
 if(after.pendingResolutionChoice||after.pendingAsEntersChoice||after.pendingCardPick)return after;
 if(!data.continuations.at(-1)?.context?.deferStateBasedActions)after=applyMutations(after,[],data.controller,ctx);
 return orderNewControllerTriggers(orderSimultaneousTriggers(after,data.previousStack),data.previousStack);
};
registerResumer(LIBRARY_DIG_KEY,(request,ctx)=>({decide:()=>null,settle:(state,answers)=>{
 const data=request.payload,ids=answers.at(-1)?.answer;
 // No answer: the deciding seat left the game (its request is walked past).
 // The engine's policy finishes the dig, so the rest of the effect still runs.
 if(!Array.isArray(ids))return advance(state,digPolicy(state,data),ctx);
 return advance(state,data.stage==='order'?{...data,restOrder:ids}:{...data,picks:[...data.picks,ids]},ctx);
}}));
