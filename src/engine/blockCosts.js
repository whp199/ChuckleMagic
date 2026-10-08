import {turnOrdinal} from './phases';
import {zoneKey,allOf} from './seats';
import {computeStatics} from './statics';
import {blockTaxShape} from './attackTaxShape';
import {parseManaCost,solveManaPayment} from '../services/rules';

// War Cadence changes the rules for the turn, including creatures entering
// later. Its resolved effect survives its source leaving the battlefield.
// EDHREC cluster 391 — and a static's, while its source attacks (Archangel of Tithes).
const staticBlockTax=state=>{
 const sources=allOf(state,'Battlefield').filter(c=>c.attacking&&!c.phasedOut).flatMap(c=>String(c.rulesText||'').split('\n').map(blockTaxShape).filter(Boolean).map(shape=>({c,shape})));
 if(!sources.length)return 0;
 const statics=computeStatics(state);
 return sources.filter(({c})=>!statics.get(c.instanceId)?.losesAbilities).reduce((n,{shape})=>n+shape.amount,0);
};
export const blockTaxFor=state=>(state.blockTaxes||[]).filter(t=>t.untilTurn===turnOrdinal(state))
 .reduce((n,t)=>n+Math.max(0,Number(t.amount)||0),0)+staticBlockTax(state);
export const blockCostForPlan=(state,plan)=>blockTaxFor(state)*plan.length;
export const blockPaymentFor=(state,defender,plan)=>{
 const field=state[zoneKey(defender,'Battlefield')]||[],cost=parseManaCost(`{${blockCostForPlan(state,plan)}}`);
 const ctx={battlefield:field,staticsMap:computeStatics(state),allowTokenSelfSac:true,availableLife:state[zoneKey(defender,'Life')]};
 const solve=reservedTapIds=>solveManaPayment(cost,state[zoneKey(defender,'ManaPool')],field,0,{...ctx,reservedTapIds});
 // Keep every pre-floated source in the solve so its marker is consumed.
 const first=solve(field.filter(c=>/creature/i.test(c.typeLine||'')).map(c=>c.instanceId));
 // CR 509.1g: a creature already chosen to block may tap for mana. It stays
 // blocking; untapped eligibility was checked when the proposal was made.
 return first.ok?first:solve([]);
};
