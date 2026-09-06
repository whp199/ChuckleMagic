import { parseManaCost, solveManaPayment } from '../services/rules';
import { computeStatics } from './statics';
import { zoneKey, seatIsHuman, isEliminated, labelFor } from './seats';
import { payManaPool } from './manaPool';
import { applyMutations, applyTapPlanSacrifices } from './mutations';
import { registerResumer } from './resumers';

const paymentFor = (state, ward) => solveManaPayment(parseManaCost(`{${ward.cost}}`), state[zoneKey(ward.who,'ManaPool')],
  state[zoneKey(ward.who,'Battlefield')] || [], 0, {
    battlefield:state[zoneKey(ward.who,'Battlefield')] || [],staticsMap:computeStatics(state),allowTokenSelfSac:true
  });

const finish = (state, item, pay, ctx) => {
  const ward=item.ward;
  let next={...state,stack:(state.stack || []).filter(i=>i.instanceId!==item.instanceId)};
  const target=next.stack.find(i=>i.instanceId===ward.stackItemId && !i.countered);
  if (!target || isEliminated(state,ward.who)) return next;
  const payment=pay && paymentFor(state,ward);
  if (payment?.ok) {
    const field=zoneKey(ward.who,'Battlefield'),pool=zoneKey(ward.who,'ManaPool');
    const tapped=new Set(payment.tapPlan.map(t=>t.instanceId));
    next=applyTapPlanSacrifices({...next,[pool]:payManaPool(next[pool],payment),
      [field]:(next[field] || []).map(c=>tapped.has(c.instanceId)?{...c,tapped:true,floatingFrom:undefined}:c),
      logHistory:[...next.logHistory,`[Ward] ${labelFor(ward.who)} pays {${ward.cost}} for "${target.card.name}".`]},
    payment.tapPlan,ward.who,{...ctx,deferStateBasedActions:true});
    return applyMutations(next,[],ward.who,ctx);
  }
  return applyMutations({...next,logHistory:[...next.logHistory,
    `[Ward] ${labelFor(ward.who)} does not pay {${ward.cost}} for "${target.card.name}".`]},
  [{type:'COUNTER_STACK_ITEM',stackItemId:ward.stackItemId}],item.controller,ctx);
};

registerResumer('wardPayment',(request,ctx)=>({
  decide:()=>null,
  settle:(state,answers)=>finish(state,request.payload.item,request.payload.canPay && answers.at(-1)?.answer===0,ctx)
}));

export const resolveWard=(state,item,ctx={})=>{
  const ward=item.ward;
  const target=(state.stack || []).find(i=>i.instanceId===ward.stackItemId && !i.countered);
  if (!target || isEliminated(state,ward.who)) return {handled:true,state:finish(state,item,false,ctx)};
  const canPay=paymentFor(state,ward).ok;
  if (!seatIsHuman(state,ward.who)) return {handled:true,state:finish(state,item,canPay,ctx)};
  return {handled:true,requests:[{type:'chooseOne',who:ward.who,audience:ward.who,controller:item.controller,
    sourceCardName:item.card.name,min:1,max:1,
    labels:canPay?[`Pay {${ward.cost}}`,'Do not pay']:[`Do not pay ({${ward.cost}} unavailable)`],
    resumeKey:'wardPayment',remainingSeats:[],answers:[],payload:{item,canPay}}]};
};
