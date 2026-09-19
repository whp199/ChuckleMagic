import { parseManaCost, solveManaPayment } from '../services/rules';
import { computeStatics } from './statics';
import { zoneKey, seatIsHuman, isEliminated, labelFor } from './seats';
import { payManaPool, applyManaTapPlan } from './manaPool';
import { applyMutations, applyTapPlanSacrifices } from './mutations';
import { registerResumer } from './resumers';
import {isLifeLocked} from './playerProtection';
import {wardPaymentText,wardPaymentLabels} from './wardShape';

const paymentFor = (state, ward) => ward.lifeCost!==undefined
  ?{ok:Number.isSafeInteger(ward.lifeCost)&&ward.lifeCost>=0&&state[zoneKey(ward.who,'Life')]>=ward.lifeCost&&
    (!ward.lifeCost||!isLifeLocked(state,ward.who))}
  :solveManaPayment(parseManaCost(`{${ward.cost}}`), state[zoneKey(ward.who,'ManaPool')],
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
    if(ward.lifeCost!==undefined)return applyMutations({...next,logHistory:[...next.logHistory,
      `[Ward] ${labelFor(ward.who)} pays ${wardPaymentText(ward)} for "${target.card.name}".`]},
      [{type:'CHANGE_LIFE',target:ward.who,amount:-ward.lifeCost}],ward.who,ctx);
    const field=zoneKey(ward.who,'Battlefield'),pool=zoneKey(ward.who,'ManaPool');
    next=applyTapPlanSacrifices({...next,[pool]:payManaPool(next[pool],payment),
      [field]:applyManaTapPlan(next[field],payment.tapPlan),
      logHistory:[...next.logHistory,`[Ward] ${labelFor(ward.who)} pays {${ward.cost}} for "${target.card.name}".`]},
    payment.tapPlan,ward.who,{...ctx,deferStateBasedActions:true});
    return applyMutations(next,[],ward.who,ctx);
  }
  return applyMutations({...next,logHistory:[...next.logHistory,
    `[Ward] ${labelFor(ward.who)} does not pay ${wardPaymentText(ward)} for "${target.card.name}".`]},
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
  if (!seatIsHuman(state,ward.who)) return {handled:true,state:finish(state,item,canPay&&
    (ward.lifeCost===undefined||state[zoneKey(ward.who,'Life')]>ward.lifeCost),ctx)};
  const request={type:'chooseOne',who:ward.who,audience:ward.who,controller:item.controller,
    sourceCardName:item.card.name,min:1,max:1,
    labels:wardPaymentLabels(ward,canPay),
    resumeKey:'wardPayment',remainingSeats:[],answers:[],payload:{item,canPay}};
  return ward.lifeCost!==undefined?{handled:true,state:{...state,pendingResolutionChoice:{...request,type:'resolutionChoice',kind:'options'}}}
    :{handled:true,requests:[request]};
};
