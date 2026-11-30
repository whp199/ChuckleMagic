import {UPKEEP_PAYMENT_COST,upkeepPaymentLabels,cumulativeUpkeepDue} from './upkeepPaymentShape';
import {findPermanent,isEliminated,labelFor,seatIsHuman,seatsOf,zoneKey} from './seats';
import {parseManaCost,solveManaPayment,normalizeCounters} from '../services/rules';
import {computeStatics} from './statics';
import {payManaPool,applyManaTapPlan} from './manaPool';
import {applyMutations,applyTapPlanSacrifices} from './mutations';
import {registerResumer} from './resumers';
import {isLifeLocked} from './playerProtection';
import {cumulativeActionCandidates,cumulativeActionMode,cumulativeActionPayable,cumulativeActionLabel,cumulativeActionMutations,cumulativeActionPolicy} from './cumulativeUpkeep';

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
// EDHREC cluster 554 — "Pay {B} and 1 life" needs both; an action, that it can be done (cumulativeUpkeep.js).
const canPay=(state,item)=>{
 const {lifeCost,manaCost,cost}=item.card.upkeepPayment;
 if(cost?.kind==='action')return {ok:cumulativeActionPayable(state,item)};
 if(lifeCost!==null&&lifeCost!==undefined){const side=item.controller,life=!isLifeLocked(state,side)&&(state[zoneKey(side,'Life')]||0)>=lifeCost;
  return manaCost&&life?upkeepPaymentPlan(state,item):{ok:life};}
 return upkeepPaymentPlan(state,item);
};
const sameObject=(state,payment,side)=>{
 const found=findPermanent(state,payment.cardId);
 return found&&found.seat===side&&!found.card.phasedOut&&(found.card.enteredAt??null)===payment.enteredAt?found:null;
};
const finish=(state,itemId,pay,ctx,picks=[])=>{
 const item=state.stack.find(i=>i.instanceId===itemId);if(!item?.card.upkeepPayment)return state;
 const side=item.controller,{sourceName,manaCost,lifeCost,costLabel,kind,cost}=item.card.upkeepPayment;
 const next={...state,stack:state.stack.filter(i=>i.instanceId!==itemId)};
 if(item.countered||isEliminated(state,side))return next;
 const label=costLabel??manaCost;
 if(pay&&cost?.kind==='action'){
  if(canPay(state,item).ok)return applyMutations({...next,logHistory:[...next.logHistory,`[Upkeep payment] ${labelFor(side)} pays ${label} for "${sourceName}".`]},
   cumulativeActionMutations(state,item,picks),side,{...ctx,resolvingCard:null,forceStackTriggers:true});
 }else if(pay&&lifeCost!==null&&lifeCost!==undefined&&!manaCost){
  if(canPay(state,item).ok)return applyMutations({...next,logHistory:[...next.logHistory,`[Upkeep payment] ${labelFor(side)} pays ${label} for "${sourceName}".`]},
   [{type:'CHANGE_LIFE',target:side,amount:-lifeCost,isDamage:false}],side,{...ctx,resolvingCard:null});
 }else{
  const payment=pay&&upkeepPaymentPlan(state,item);
  if(payment?.ok&&canPay(state,item).ok){
   const field=zoneKey(side,'Battlefield'),pool=zoneKey(side,'ManaPool');
   const paid=applyTapPlanSacrifices({...next,[field]:applyManaTapPlan(next[field],payment.tapPlan),[pool]:payManaPool(next[pool],payment),
    logHistory:[...next.logHistory,`[Upkeep payment] ${labelFor(side)} pays ${label} for "${sourceName}".`]},payment.tapPlan,side,{...ctx,resolvingCard:null});
   return lifeCost?applyMutations(paid,[{type:'CHANGE_LIFE',target:side,amount:-lifeCost,isDamage:false}],side,{...ctx,resolvingCard:null}):paid;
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
// EDHREC cluster 554 — the human's action payment. Cards: exactly N, or none
// to let it go. Each: one pick per age counter, the first prompt also
// offering not to pay; a pick that is no longer there asks again.
registerResumer('cumulativeUpkeepCards',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>{
 const ids=answers.at(-1)?.answer||[],item=state.stack.find(i=>i.instanceId===request.payload.itemId);
 return finish(state,request.payload.itemId,!!item&&ids.length>0&&ids.every(id=>cumulativeActionCandidates(state,item).some(c=>c.instanceId===id)),ctx,ids);
}}));
registerResumer('cumulativeUpkeepPick',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>{
 const index=answers.at(-1)?.answer,{itemId,picks,candidateIds}=request.payload,item=state.stack.find(i=>i.instanceId===itemId);
 if(!item)return state;
 if(!picks.length&&index===candidateIds.length)return finish(state,itemId,false,ctx);
 const live=cumulativeActionCandidates(state,item),key=c=>typeof c==='string'?c:c.instanceId;
 const pick=live.find(c=>key(c)===candidateIds[index]);
 if(!pick)return {...state,pendingResolutionChoice:pickRequest(state,item,picks)};
 const chosen=[...picks,key(pick)];
 return chosen.length<item.card.upkeepPayment.age?{...state,pendingResolutionChoice:pickRequest(state,item,chosen)}:finish(state,itemId,true,ctx,chosen);
}}));
/** EDHREC cluster 554 — the human's action-payment request, rebuilt from the priced item (and the picks so far): the capture check reads it. */
export const expectedCumulativeUpkeepRequest=(state,item,resumeKey,picks=[])=>{
 const payment=item?.card?.upkeepPayment;
 if(!item?.card?.isTrigger||item.countered||payment?.kind!=='cumulativeUpkeep'||payment.cost?.kind!=='action'||!seatIsHuman(state,item.controller)||
  !Number.isInteger(payment.age)||payment.age<1||!canPay(state,item).ok)return null;
 const mode=cumulativeActionMode(payment.cost);
 if(resumeKey==='cumulativeUpkeepCards')return mode==='cards'?cardsRequest(state,item):null;
 if(resumeKey!=='cumulativeUpkeepPick'||mode!=='each'||!Array.isArray(picks)||picks.length>=payment.age)return null;
 const live=cumulativeActionCandidates(state,item).map(c=>typeof c==='string'?c:c.instanceId);
 return picks.every(p=>live.includes(p))?pickRequest(state,item,picks):null;
};
const cardsRequest=(state,item)=>{
 const {sourceName,age,costLabel}=item.card.upkeepPayment,cards=cumulativeActionCandidates(state,item);
 return {type:'resolutionChoice',kind:'cards',controller:item.controller,who:item.controller,audience:item.controller,
  sourceCardName:sourceName,cards,min:0,max:age,exactOrNone:true,
  prompt:`${sourceName} has ${age} age counter${age===1?'':'s'}. Pay ${costLabel}: choose ${age} card${age===1?'':'s'}, or none to sacrifice ${sourceName}.`,
  resumeKey:'cumulativeUpkeepCards',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}};
};
const pickRequest=(state,item,picks)=>{
 const {sourceName,age,costLabel}=item.card.upkeepPayment,live=cumulativeActionCandidates(state,item);
 return {type:'resolutionChoice',kind:'options',controller:item.controller,who:item.controller,audience:item.controller,sourceCardName:sourceName,
  choiceLabel:'Cumulative upkeep',choiceNote:picks.length?`Payment ${picks.length+1} of ${age} for ${sourceName}.`
   :`${sourceName} has ${age} age counter${age===1?'':'s'}. Pay ${costLabel} or sacrifice it.${age>1?` Payment 1 of ${age}.`:''}`,
  labels:[...live.map(c=>cumulativeActionLabel(state,item,c)),...(picks.length?[]:['Do not pay — sacrifice it'])],min:1,max:1,
  resumeKey:'cumulativeUpkeepPick',remainingSeats:[],answers:[],payload:{itemId:item.instanceId,picks,candidateIds:live.map(c=>typeof c==='string'?c:c.instanceId)}};
};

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
 if(lifeCost!==null&&lifeCost!==undefined&&!(lifeCost<=6&&(state[zoneKey(side,'Life')]||0)-lifeCost>=15))return false;
 if(!manaCost)return true;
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
  const {cost}=item.card.upkeepPayment;
  if(cost?.kind==='action'&&!seatIsHuman(state,item.controller)){const picks=cumulativeActionPolicy(state,item);return {handled:true,state:finish(state,item.instanceId,!!picks,ctx,picks||[])};}
  if(!seatIsHuman(state,item.controller))return {handled:true,state:finish(state,item.instanceId,cumulativeUpkeepPolicy(state,item),ctx)};
  if(cost?.kind==='action'&&canPay(state,item).ok&&cumulativeActionMode(cost)==='each')return {handled:true,state:{...state,pendingResolutionChoice:pickRequest(state,item,[])}};
  if(cost?.kind==='action'&&canPay(state,item).ok&&cumulativeActionMode(cost)==='cards')return {handled:true,state:{...state,pendingResolutionChoice:cardsRequest(state,item)}};
 }
 if(!seatIsHuman(state,item.controller)||!canPay(state,item).ok)return {handled:true,state:finish(state,item.instanceId,true,ctx)};
 const {manaCost,costLabel,sourceName,kind,age}=item.card.upkeepPayment,label=costLabel??manaCost;
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',controller:item.controller,who:item.controller,audience:item.controller,
  sourceCardName:sourceName,choiceLabel:kind==='echo'?'Echo payment':kind==='cumulativeUpkeep'?'Cumulative upkeep':'Upkeep payment',
  choiceNote:kind==='cumulativeUpkeep'?`${sourceName} has ${age} age counter${age===1?'':'s'}. Pay ${label} or sacrifice it.`
   :`Pay ${label} for ${sourceName} or ${kind==='echo'?'sacrifice it':'lose the game'}.`,labels:upkeepPaymentLabels(label,kind),
  min:1,max:1,resumeKey:'upkeepPayment',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
};
