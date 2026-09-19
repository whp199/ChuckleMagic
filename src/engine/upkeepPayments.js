import {UPKEEP_PAYMENT_COST,upkeepPaymentLabels} from './upkeepPaymentShape';
import {findPermanent,isEliminated,labelFor,seatIsHuman,seatsOf,zoneKey} from './seats';
import {parseManaCost,solveManaPayment} from '../services/rules';
import {computeStatics} from './statics';
import {payManaPool,applyManaTapPlan} from './manaPool';
import {applyMutations,applyTapPlanSacrifices} from './mutations';
import {registerResumer} from './resumers';

export const scheduleUpkeepPayment=(state,record)=>!seatsOf(state).includes(record.controller)||isEliminated(state,record.controller)||!UPKEEP_PAYMENT_COST.test(record.manaCost)
 ?state:{...state,upkeepPayments:[...(state.upkeepPayments||[]),record]};
// Consume on the next matching upkeep event, including an extra upkeep in the
// same turn. A payment is independent of the original spell's current zone.
export const upkeepPaymentTriggersFor=(state,event,makeId)=>{
 if(event.type!=='upkeep')return {state,items:[]};
 const live=(state.upkeepPayments||[]).filter(r=>!isEliminated(state,r.controller));
 const due=live.filter(r=>r.controller===event.controller);
 if(!due.length&&live.length===(state.upkeepPayments||[]).length)return {state,items:[]};
 return {state:{...state,upkeepPayments:live.filter(r=>!due.includes(r))},items:due.map(r=>({
  instanceId:makeId('stack'),controller:r.controller,isTrigger:true,countered:false,
  card:{instanceId:makeId('trigger'),owner:r.controller,name:`${r.sourceName} — upkeep payment`,typeLine:'Triggered Ability',isTrigger:true,
   upkeepPayment:{manaCost:r.manaCost,sourceName:r.sourceName},rulesText:`Pay ${r.manaCost}. If you don't, you lose the game.`}
 }))};
};
export const upkeepPaymentPlan=(state,item)=>{
 const side=item.controller,field=state[zoneKey(side,'Battlefield')]||[];
 return solveManaPayment(parseManaCost(item.card.upkeepPayment.manaCost),state[zoneKey(side,'ManaPool')],field,0,
  {battlefield:field,opponentBattlefields:seatsOf(state).filter(s=>s!==side).map(s=>state[zoneKey(s,'Battlefield')]||[]),staticsMap:computeStatics(state),allowTokenSelfSac:true});
};
const finish=(state,itemId,pay,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId);if(!item?.card.upkeepPayment)return state;
 const side=item.controller,{sourceName,manaCost,kind,cardId,enteredAt}=item.card.upkeepPayment;
 const next={...state,stack:state.stack.filter(i=>i.instanceId!==itemId)};
 if(item.countered||isEliminated(state,side))return next;
 const payment=pay&&upkeepPaymentPlan(state,item);
 if(payment?.ok){
  const field=zoneKey(side,'Battlefield'),pool=zoneKey(side,'ManaPool');
  return applyTapPlanSacrifices({...next,[field]:applyManaTapPlan(next[field],payment.tapPlan),[pool]:payManaPool(next[pool],payment),
   logHistory:[...next.logHistory,`[Upkeep payment] ${labelFor(side)} pays ${manaCost} for "${sourceName}".`]},payment.tapPlan,side,{...ctx,resolvingCard:null});
 }
 const found=kind==='echo'?findPermanent(next,cardId):null;
 const consequence=kind==='echo'
  ?found&&found.seat===side&&!found.card.phasedOut&&(found.card.enteredAt??null)===enteredAt
   ?[{type:'MOVE_CARD',cardId,to:'graveyard',sacrifice:true}]:[]
  :[{type:'LOSE_GAME',loser:side,sourceName}];
 return applyMutations({...next,logHistory:[...next.logHistory,`[Upkeep payment] ${labelFor(side)} does not pay ${manaCost} for "${sourceName}".`]},
  consequence,side,{...ctx,resolvingCard:null});
};
registerResumer('upkeepPayment',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>finish(state,request.payload.itemId,answers.at(-1)?.answer===0,ctx)}));
export const resolveUpkeepPayment=(state,item,ctx={})=>{
 if(!seatIsHuman(state,item.controller)||!upkeepPaymentPlan(state,item).ok)return {handled:true,state:finish(state,item.instanceId,true,ctx)};
 const {manaCost,sourceName,kind}=item.card.upkeepPayment;
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',controller:item.controller,who:item.controller,audience:item.controller,
  sourceCardName:sourceName,choiceLabel:kind==='echo'?'Echo payment':'Upkeep payment',
  choiceNote:`Pay ${manaCost} for ${sourceName} or ${kind==='echo'?'sacrifice it':'lose the game'}.`,labels:upkeepPaymentLabels(manaCost,kind),
  min:1,max:1,resumeKey:'upkeepPayment',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
};
