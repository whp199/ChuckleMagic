import {UPKEEP_PAYMENT_COST,upkeepPaymentLabels,cumulativeUpkeepDue} from './upkeepPaymentShape';
import {findPermanent,isEliminated,labelFor,seatIsHuman,seatsOf,zoneKey} from './seats';
import {parseManaCost,solveManaPayment,normalizeCounters} from '../services/rules';
import {computeStatics} from './statics';
import {payManaPool,applyManaTapPlan} from './manaPool';
import {applyMutations,applyTapPlanSacrifices} from './mutations';
import {registerResumer} from './resumers';
import {isLifeLocked} from './playerProtection';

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
// EDHREC cluster 104 — a life payment (Glacial Chasm's "Pay 2 life" times
// the age counters) is affordable while the seat has that much life and its
// life total is not locked; the mana form goes through the ordinary solver.
const canPay=(state,item)=>{
 const {lifeCost}=item.card.upkeepPayment;
 if(lifeCost!==null&&lifeCost!==undefined){const side=item.controller;return {ok:!isLifeLocked(state,side)&&(state[zoneKey(side,'Life')]||0)>=lifeCost};}
 return upkeepPaymentPlan(state,item);
};
const sameObject=(state,payment,side)=>{
 const found=findPermanent(state,payment.cardId);
 return found&&found.seat===side&&!found.card.phasedOut&&(found.card.enteredAt??null)===payment.enteredAt?found:null;
};
const finish=(state,itemId,pay,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId);if(!item?.card.upkeepPayment)return state;
 const side=item.controller,{sourceName,manaCost,lifeCost,costLabel,kind}=item.card.upkeepPayment;
 const next={...state,stack:state.stack.filter(i=>i.instanceId!==itemId)};
 if(item.countered||isEliminated(state,side))return next;
 const label=costLabel??manaCost;
 if(pay&&lifeCost!==null&&lifeCost!==undefined){
  if(canPay(state,item).ok)return applyMutations({...next,logHistory:[...next.logHistory,`[Upkeep payment] ${labelFor(side)} pays ${label} for "${sourceName}".`]},
   [{type:'CHANGE_LIFE',target:side,amount:-lifeCost,isDamage:false}],side,{...ctx,resolvingCard:null});
 }else{
  const payment=pay&&upkeepPaymentPlan(state,item);
  if(payment?.ok){
   const field=zoneKey(side,'Battlefield'),pool=zoneKey(side,'ManaPool');
   return applyTapPlanSacrifices({...next,[field]:applyManaTapPlan(next[field],payment.tapPlan),[pool]:payManaPool(next[pool],payment),
    logHistory:[...next.logHistory,`[Upkeep payment] ${labelFor(side)} pays ${label} for "${sourceName}".`]},payment.tapPlan,side,{...ctx,resolvingCard:null});
  }
 }
 const sacrifices=kind==='echo'||kind==='cumulativeUpkeep';
 const found=sacrifices?sameObject(next,item.card.upkeepPayment,side):null;
 const consequence=sacrifices
  ?found?[{type:'MOVE_CARD',cardId:item.card.upkeepPayment.cardId,to:'graveyard',sacrifice:true}]:[]
  :[{type:'LOSE_GAME',loser:side,sourceName}];
 return applyMutations({...next,logHistory:[...next.logHistory,`[Upkeep payment] ${labelFor(side)} does not pay ${label} for "${sourceName}".`]},
  consequence,side,{...ctx,resolvingCard:null});
};
registerResumer('upkeepPayment',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>finish(state,request.payload.itemId,answers.at(-1)?.answer===0,ctx)}));

// EDHREC cluster 104 — cumulative upkeep. "Put an age counter on this
// permanent, then sacrifice it unless you pay its upkeep cost for each age
// counter on it." The counter goes on at resolution, on the SAME object the
// trigger came from (a Remora that was bounced and recast is a new object
// with no counters, and nothing to pay for this trigger); the cost is then
// the line's cost times the counters, stamped on the stack item so the
// choice, the capture and the settle all read one number.
const ageAndPrice=(state,item,ctx)=>{
 const payment=item.card.upkeepPayment,side=item.controller;
 const live=sameObject(state,payment,side);
 if(!live)return {state:{...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId),
  logHistory:[...state.logHistory,`[Cumulative upkeep] "${payment.sourceName}" is no longer on the battlefield under ${labelFor(side)}'s control — no age counter, nothing to pay.`]},item:null};
 let next=applyMutations(state,[{type:'ADD_COUNTER',cardId:payment.cardId,counterType:'age',amount:1}],side,{...ctx,resolvingCard:null});
 const age=normalizeCounters(findPermanent(next,payment.cardId)?.card||{}).age||0;
 const due=cumulativeUpkeepDue(payment.cost,age);
 const priced={...item,card:{...item.card,upkeepPayment:{...payment,...due,age}}};
 next={...next,stack:next.stack.map(i=>i.instanceId===item.instanceId?priced:i),
  logHistory:[...next.logHistory,`[Cumulative upkeep] "${payment.sourceName}" has ${age} age counter${age===1?'':'s'}: ${labelFor(side)} pays ${due.costLabel} or sacrifices it.`]};
 return {state:next,item:priced};
};
/**
 * Whether a seat the engine answers for keeps paying. A Remora is worth {1}
 * and {2}; at {3} the card has done its work. A life payment is kept while
 * it is small and the seat stays comfortably above the danger line.
 */
export const cumulativeUpkeepPolicy=(state,item)=>{
 const {manaCost,lifeCost}=item.card.upkeepPayment,side=item.controller;
 if(lifeCost!==null&&lifeCost!==undefined)return lifeCost<=6&&(state[zoneKey(side,'Life')]||0)-lifeCost>=15;
 const cost=parseManaCost(manaCost);
 const total=(cost.generic||0)+Object.values(cost.pips||{}).reduce((n,v)=>n+(v||0),0)+(cost.hybrid?.length||0)+(cost.phyrexian?.length||0);
 return total<=2;
};
export const resolveUpkeepPayment=(state,item,ctx={})=>{
 if(item.card.upkeepPayment.kind==='cumulativeUpkeep'){
  if(item.countered)return {handled:true,state:finish(state,item.instanceId,false,ctx)};
  const aged=ageAndPrice(state,item,ctx);
  if(!aged.item)return {handled:true,state:aged.state};
  state=aged.state;item=aged.item;
  if(!seatIsHuman(state,item.controller))return {handled:true,state:finish(state,item.instanceId,cumulativeUpkeepPolicy(state,item),ctx)};
 }
 if(!seatIsHuman(state,item.controller)||!canPay(state,item).ok)return {handled:true,state:finish(state,item.instanceId,true,ctx)};
 const {manaCost,costLabel,sourceName,kind,age}=item.card.upkeepPayment,label=costLabel??manaCost;
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',controller:item.controller,who:item.controller,audience:item.controller,
  sourceCardName:sourceName,choiceLabel:kind==='echo'?'Echo payment':kind==='cumulativeUpkeep'?'Cumulative upkeep':'Upkeep payment',
  choiceNote:kind==='cumulativeUpkeep'?`${sourceName} has ${age} age counter${age===1?'':'s'}. Pay ${label} or sacrifice it.`
   :`Pay ${label} for ${sourceName} or ${kind==='echo'?'sacrifice it':'lose the game'}.`,labels:upkeepPaymentLabels(label,kind),
  min:1,max:1,resumeKey:'upkeepPayment',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
};
