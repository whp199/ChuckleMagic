import {enterBattlefield,applyMutations} from './mutations';
import {emitEvent,orderSimultaneousTriggers} from './events';
import {orderNewControllerTriggers} from './triggerOrder';

// Playing a shared land is one action. Its entry triggers and the shared
// refill are announced together only after entry and state actions finish.
export const enterPlayedLand=(state,card,controller,fromExile,ctx={})=>{
 const shared=fromExile&&card.castPermission?.sharedSource;
 const entryCtx=shared?{...ctx,forceStackTriggers:true,deferTriggerAnnouncement:true}:ctx;
 const entering={...card};delete entering.castPermission;
 let next=enterBattlefield(state,entering,controller,entryCtx);
 if(fromExile)next=emitEvent(next,{type:'playFromExile',controller,subject:card},entryCtx).state;
 if(!shared)return next;
 next=applyMutations(next,[],controller,entryCtx);
 return orderNewControllerTriggers(orderSimultaneousTriggers(next,state.stack),state.stack);
};
