import { parseManaCost, solveManaPayment } from '../services/rules';
import { computeStatics } from './statics';
import { zoneKey, seatIsHuman, isEliminated, labelFor } from './seats';
import { payManaPool, applyManaTapPlan } from './manaPool';
import { applyMutations, applyTapPlanSacrifices } from './mutations';
import { registerResumer } from './resumers';
import {isLifeLocked} from './playerProtection';
import {wardPaymentText,wardPaymentLabels} from './wardShape';
import {matchesFilter} from './abilityCosts';
import {permanentValue} from './sequencedTargets';
import {withWaterbend} from './waterbend';

// EDHREC cluster 126 — what a sacrifice ward may take ("three nonland
// permanents", "a Food", "a creature"), and the cards a discard ward may take.
const sacrificePoolFor = (state, ward) => {
  const statics = computeStatics(state);
  return (state[zoneKey(ward.who, 'Battlefield')] || []).filter(c => !c.phasedOut &&
    (/^permanent$/i.test(ward.sacrifice.filter) || matchesFilter(c, ward.sacrifice.filter, null, statics)));
};
const discardPoolFor = (state, ward) => state[zoneKey(ward.who, 'Hand')] || [];
const pickPoolFor = (state, ward) => ward.sacrifice ? sacrificePoolFor(state, ward) : ward.discard ? discardPoolFor(state, ward) : [];
const pickCountOf = ward => ward.sacrifice?.count ?? ward.discard?.count ?? 0;

// EDHREC cluster 557 — a waterbend ward's payer may tap artifacts and creatures to help.
const manaPaymentFor = (state, ward) => solveManaPayment(withWaterbend(parseManaCost(`{${ward.cost}}`), ward.waterbend), state[zoneKey(ward.who,'ManaPool')],
  state[zoneKey(ward.who,'Battlefield')] || [], 0, {
    battlefield:state[zoneKey(ward.who,'Battlefield')] || [],staticsMap:computeStatics(state),allowTokenSelfSac:true
  });
const lifePayable = (state, ward) => Number.isSafeInteger(ward.lifeCost)&&ward.lifeCost>=0&&state[zoneKey(ward.who,'Life')]>=ward.lifeCost&&
  (!ward.lifeCost||!isLifeLocked(state,ward.who));
const paymentFor = (state, ward) => (ward.sacrifice || ward.discard)
  ? { ok: pickPoolFor(state, ward).length >= pickCountOf(ward) }
  // EDHREC cluster 285 — mana and life together: both, or neither.
  : ward.lifeCost!==undefined&&ward.cost!==undefined
  ? (() => { const mana = manaPaymentFor(state, ward); return { ...mana, ok: !!mana.ok && lifePayable(state, ward) }; })()
  : ward.lifeCost!==undefined
  ?{ok:lifePayable(state,ward)}
  :manaPaymentFor(state, ward);

/**
 * The engine seat's picks for a sacrifice or discard ward: its least valuable
 * permanents (tokens first), or the cheapest cards in its hand. A ward that
 * would take its commander or leave it without a creature it needs is still
 * paid — the seat chose to target — but never with more than the ward asks.
 */
const aiPicks = (state, ward) => {
  const statics = computeStatics(state);
  const pool = pickPoolFor(state, ward);
  const ranked = ward.sacrifice
    ? [...pool].sort((a, b) => Number(!!a.isCommander) - Number(!!b.isCommander) || permanentValue(a, statics) - permanentValue(b, statics))
    : [...pool].sort((a, b) => (Number(a.cmc) || 0) - (Number(b.cmc) || 0));
  return ranked.slice(0, pickCountOf(ward)).map(c => c.instanceId);
};

const finish = (state, item, pay, ctx, picked = null) => {
  const ward=item.ward;
  let next={...state,stack:(state.stack || []).filter(i=>i.instanceId!==item.instanceId)};
  const target=next.stack.find(i=>i.instanceId===ward.stackItemId && !i.countered);
  if (!target || isEliminated(state,ward.who)) return next;
  const payment=pay && paymentFor(state,ward);
  if (payment?.ok) {
    // EDHREC cluster 126 — the permanents or cards the payer picked: exactly
    // the number the ward names, from the pool it names.
    if (ward.sacrifice || ward.discard) {
      const pool = new Set(pickPoolFor(state, ward).map(c => c.instanceId));
      const ids = [...new Set(Array.isArray(picked) ? picked : [])].filter(id => pool.has(id));
      if (ids.length === pickCountOf(ward)) {
        const names = pickPoolFor(state, ward).filter(c => ids.includes(c.instanceId)).map(c => `"${c.name}"`).join(', ');
        return applyMutations({...next,logHistory:[...next.logHistory,
          `[Ward] ${labelFor(ward.who)} pays ${wardPaymentText(ward)} for "${target.card.name}": ${names}.`]},
          ward.sacrifice ? [{type:'SACRIFICE_ALL',filter:{cardIds:ids}}] : [{type:'DISCARD_SELECTED',subjects:[{controller:ward.who,cardIds:ids}]}],
          ward.who,ctx);
      }
    } else {
    if(ward.lifeCost!==undefined&&ward.cost===undefined)return applyMutations({...next,logHistory:[...next.logHistory,
      `[Ward] ${labelFor(ward.who)} pays ${wardPaymentText(ward)} for "${target.card.name}".`]},
      [{type:'CHANGE_LIFE',target:ward.who,amount:-ward.lifeCost}],ward.who,ctx);
    const field=zoneKey(ward.who,'Battlefield'),pool=zoneKey(ward.who,'ManaPool');
    next=applyTapPlanSacrifices({...next,[pool]:payManaPool(next[pool],payment),
      [field]:applyManaTapPlan(next[field],payment.tapPlan),
      logHistory:[...next.logHistory,`[Ward] ${labelFor(ward.who)} pays ${wardPaymentText(ward)} for "${target.card.name}".`]},
    payment.tapPlan,ward.who,{...ctx,deferStateBasedActions:true});
    // EDHREC cluster 285 — and the life, when the ward asks for both.
    return applyMutations(next,ward.lifeCost!==undefined?[{type:'CHANGE_LIFE',target:ward.who,amount:-ward.lifeCost}]:[],ward.who,ctx);
    }
  }
  return applyMutations({...next,logHistory:[...next.logHistory,
    `[Ward] ${labelFor(ward.who)} does not pay ${wardPaymentText(ward)} for "${target.card.name}".`]},
  [{type:'COUNTER_STACK_ITEM',stackItemId:ward.stackItemId}],item.controller,ctx);
};

registerResumer('wardPayment',(request,ctx)=>({
  decide:()=>null,
  settle:(state,answers)=>finish(state,request.payload.item,request.payload.canPay && answers.at(-1)?.answer===0,ctx)
}));
// EDHREC cluster 126 — the human's pick: exactly the number the ward asks, or none (does not pay).
registerResumer('wardPick',(request,ctx)=>({
  decide:()=>null,
  settle:(state,answers)=>{
    const ids=answers.at(-1)?.answer;
    return finish(state,request.payload.item,Array.isArray(ids)&&ids.length>0,ctx,ids);
  }
}));

export const resolveWard=(state,item,ctx={})=>{
  const ward=item.ward;
  const target=(state.stack || []).find(i=>i.instanceId===ward.stackItemId && !i.countered);
  if (!target || isEliminated(state,ward.who)) return {handled:true,state:finish(state,item,false,ctx)};
  const canPay=paymentFor(state,ward).ok;
  if (ward.sacrifice || ward.discard) {
    if (!seatIsHuman(state,ward.who)) return {handled:true,state:finish(state,item,canPay,ctx,canPay?aiPicks(state,ward):null)};
    if (!canPay) return {handled:true,state:finish(state,item,false,ctx)};
    const n=pickCountOf(ward);
    return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',who:ward.who,audience:ward.who,
      controller:item.controller,sourceCardName:item.card.name,cards:pickPoolFor(state,ward),min:0,max:n,exactOrNone:true,
      prompt:`Ward — ${wardPaymentText(ward)} to keep "${target.card.name}" on the stack, or choose none and it is countered.`,
      resumeKey:'wardPick',remainingSeats:[],answers:[],payload:{item}}}};
  }
  if (!seatIsHuman(state,ward.who)) return {handled:true,state:finish(state,item,canPay&&
    (ward.lifeCost===undefined||state[zoneKey(ward.who,'Life')]>ward.lifeCost),ctx)};
  const request={type:'chooseOne',who:ward.who,audience:ward.who,controller:item.controller,
    sourceCardName:item.card.name,min:1,max:1,
    labels:wardPaymentLabels(ward,canPay),
    resumeKey:'wardPayment',remainingSeats:[],answers:[],payload:{item,canPay}};
  return ward.lifeCost!==undefined?{handled:true,state:{...state,pendingResolutionChoice:{...request,type:'resolutionChoice',kind:'options'}}}
    :{handled:true,requests:[request]};
};
