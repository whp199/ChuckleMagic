import {suspendCost} from './suspend';
import {canCastNow,parseManaCost,solveManaPayment,formatManaCost} from '../services/rules';
import {zoneKey,opponentsOf,liveSeats,labelFor} from './seats';
import {computeStatics} from './statics';
import {commanderIdentity} from './commandZone';
import {isLifeLocked} from './playerProtection';
import {declarationPending} from './phases';
import {applyManaTapPlan,payManaPool} from './manaPool';
import {applyMutations,applyTapPlanSacrifices} from './mutations';
import {generateInstanceId} from '../services/gameEngine';
import {grantPriority} from './priorityCore';
import {orderNewControllerTriggers} from './triggerOrder';
import {PENDING_REQUEST_SLOTS} from './requests';

export const suspendActionError = (state,card,side) => {
 if(!card||!(state[zoneKey(side,'Hand')]||[]).some(c=>c.instanceId===card.instanceId))return 'Suspend requires a card in your hand.';
 if(!suspendCost(card))return 'This card has no supported suspend cost.';
 if(state.gameOver||!liveSeats(state).includes(side))return 'This player cannot act.';
 if(state.priorityPlayer!==side||declarationPending(state,side))return 'Wait until you have priority to suspend a card.';
 if(state.mulliganPhase||PENDING_REQUEST_SLOTS.some(slot=>slot.list?(state[slot.key]||[]).length>0:!!state[slot.key]))return 'Finish the current choice before suspending a card.';
 // CR 702.62c — whether the card could be cast now ignores what it costs, so
 // a card without a mana cost (Ancestral Vision) can be suspended.
 const timing=canCastNow({...card,manaCost:card.manaCost||'{0}'},state,side);
 return timing.ok?null:timing.reason;
};
export const suspendPaymentContext = (state,side) => ({
 battlefield:state[zoneKey(side,'Battlefield')]||[],staticsMap:computeStatics(state),
 commanderIdentity:commanderIdentity(state[zoneKey(side,'CommandZone')]),
 opponentBattlefields:opponentsOf(state,side).map(s=>state[zoneKey(s,'Battlefield')]||[]),
 allowTokenSelfSac:true,life:state[zoneKey(side,'Life')],lifeLocked:isLifeLocked(state,side)
});
export const suspendPayment = (state,card,side,sourceIds=null) => {
 const spec=suspendCost(card);
 const field=state[zoneKey(side,'Battlefield')]||[];
 const sources=sourceIds?field.filter(c=>sourceIds.has(c.instanceId)||Object.values(c.floatingFrom||{}).some(n=>n>0)):field;
 return spec?solveManaPayment(parseManaCost(spec.manaCost),state[zoneKey(side,'ManaPool')],
  sources,0,suspendPaymentContext(state,side)):null;
};
export const suspendFromHand = (state,cardId,side,{payment=null,...ctx}={}) => {
 const card=(state[zoneKey(side,'Hand')]||[]).find(c=>c.instanceId===cardId);
 const reason=suspendActionError(state,card,side);
 if(reason)return {ok:false,state,reason};
 // Re-solve selected sources against the current pool and board. A stale
 // modal answer cannot spend mana twice or tap a source that has left.
 const spec=suspendCost(card),paid=suspendPayment(state,card,side,payment?new Set((payment.tapPlan||[]).map(t=>t.instanceId)):null);
 if(!paid?.ok)return {ok:false,state,reason:paid?.reason||'Not enough mana to suspend this card.'};
 const prior=state.stack||[],deferred={...ctx,resolvingCard:null,deferStateBasedActions:true,deferTriggerAnnouncement:true,forceStackTriggers:true};
 let next={...state,[zoneKey(side,'Battlefield')]:applyManaTapPlan(state[zoneKey(side,'Battlefield')],paid.tapPlan),
  [zoneKey(side,'ManaPool')]:payManaPool(state[zoneKey(side,'ManaPool')],paid)};
 next=applyTapPlanSacrifices(next,paid.tapPlan,side,{...deferred,lifePaid:paid.lifePaid});
 next=applyMutations(next,[{type:'MOVE_CARD',cardId,to:'exile',suspend:{count:spec.count,id:generateInstanceId('suspend')}}],side,deferred);
 next=applyMutations(next,[],side,{...ctx,resolvingCard:null,deferTriggerAnnouncement:true,forceStackTriggers:true});
 next=orderNewControllerTriggers(next,prior);
 return {ok:true,state:grantPriority({...next,logHistory:[...next.logHistory,
  `[Suspend] ${labelFor(side)} pays ${formatManaCost(parseManaCost(spec.manaCost))} and exiles "${card.name}" with ${spec.count} time counters.`]},side)};
};
