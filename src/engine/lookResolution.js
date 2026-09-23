import {applyMutations,continueEntryInstructions} from './mutations';
import {registerResumer} from './resumers';
import {lookChoice,aiLookOrder} from './lookTop';
import {orderNewControllerTriggers} from './triggerOrder';
import {orderSimultaneousTriggers} from './events';

const advance=(state,data,ctx)=>{
 const kept=data.lookedIds.filter(id=>!data.movedIds.includes(id));
 if(data.stage==='top'&&kept.length<=1)return advance(state,{...data,topOrder:kept,stage:'moved'},ctx);
 if(data.stage==='moved'&&data.movedIds.length<=1)return advance(state,{...data,movedOrder:data.movedIds,stage:'finish'},ctx);
 if(data.stage!=='finish')return lookChoice(state,data);
 const deferred={...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true};
 let next=applyMutations(state,[{type:'FINISH_LOOK',data}],data.controller,deferred);
 next=continueEntryInstructions(next,data.continuations,{...ctx,forceStackTriggers:true,deferTriggerAnnouncement:true});
 if(next.pendingResolutionChoice||next.pendingAsEntersChoice||next.pendingCardPick)return next;
 if(!data.continuations.at(-1)?.context?.deferStateBasedActions)next=applyMutations(next,[],data.controller,ctx);
 return orderNewControllerTriggers(orderSimultaneousTriggers(next,data.previousStack),data.previousStack);
};
registerResumer('lookOrder',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>{
 const data=request.payload,ids=answers.at(-1)?.answer;
 // No answer: the deciding seat left the game; the engine's order finishes it.
 if(!Array.isArray(ids))return advance(state,{...aiLookOrder(state,{...data,movedIds:[],topOrder:[],movedOrder:[]}),stage:'finish'},ctx);
 return advance(state,data.stage==='choose'?{...data,movedIds:ids,stage:'top'}:
  data.stage==='top'?{...data,topOrder:ids,stage:'moved'}:{...data,movedOrder:ids,stage:'finish'},ctx);
}}));
