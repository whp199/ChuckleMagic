import { applyMutations } from './mutations';
import { zoneKey,seatIsHuman } from './seats';
import {manuallyActivatedAbilities} from './abilities';
import {validateCosts,payNonManaCosts} from './abilityCosts';
import {normalizeCounters,solveManaPayment,formatManaCost} from '../services/rules';
import {payManaPool,applyManaTapPlan} from './manaPool';
import {applyTapPlanSacrifices} from './mutations';
import {counterManaShape,bindCounterManaCosts} from './counterMana';
import {computeStatics,effectiveStats} from './statics';
import {effectiveTypeLine} from './replacements';
import {allocatedManaShape} from './allocatedMana';

export const ALLOCATION_COLORS=['W','U','B','R','G'];
export const validManaAllocation = (amount,mana,colors=ALLOCATION_COLORS) => !!mana &&
  Object.keys(mana).every(c=>colors.includes(c)) &&
  Object.values(mana).every(n=>Number.isSafeInteger(n)&&n>=0) &&
  Object.values(mana).reduce((n,v)=>n+v,0)===amount;

export const manaAllocationYield = (req,mana) => {
  const colors=ALLOCATION_COLORS.filter(c=>mana[c]>0),factor=req.manaMultiplier||1;
  return {colors,scaled:Object.fromEntries(Object.entries(mana).map(([c,n])=>[c,n*factor])),
    bonus:Object.fromEntries([...ALLOCATION_COLORS,'C'].map(c=>[c,(req.manaBonus?.[c]||0)+(colors.includes(c)?req.manaEchoColors?.[c]||0:0)]))};
};

// EDHREC cluster 554 — a storage land's {1}: paid from the pool and the
// controller's other mana as the counters are removed (the land's own
// "{T}: Add {C}" among them), or the activation does not happen.
const activationManaPayment = (state,source,shape,controller) => {
  if(!shape.manaCost)return {ok:true,tapPlan:[]};
  const field=state[zoneKey(controller,'Battlefield')]||[];
  return solveManaPayment(shape.manaCost,state[zoneKey(controller,'ManaPool')],field,0,{battlefield:field,staticsMap:computeStatics(state),abilitySource:source,allowTokenSelfSac:true});
};
export const allocateMana = (state,mana,ctx={}) => {
  const req=state.pendingManaAllocation;
  if(req?.kind==='counterMana'){
    const amount=Object.values(mana||{}).reduce((sum,n)=>sum+n,0);
    if(!validManaAllocation(amount,mana,req.allowedColors||ALLOCATION_COLORS)||amount>req.amount)return state;
    const source=state[zoneKey(req.controller,'Battlefield')]?.find(c=>c.instanceId===req.cardId);
    if(!source||(source.enteredAt??null)!==req.sourceEnteredAt)return state;
    const ability=manuallyActivatedAbilities(source,'battlefield',computeStatics(state)).find(a=>a.id===req.abilityId),shape=counterManaShape(ability);
    if(!shape)return state;
    const rec=computeStatics(state).get(source.instanceId);
    if(source.activationLocked)return state;
    const bound=bindCounterManaCosts(ability,amount),payment=activationManaPayment(state,source,shape,req.controller);
    if(!payment.ok||!validateCosts(bound,source,state,req.controller).ok)return state;
    const field=zoneKey(req.controller,'Battlefield'),pool=zoneKey(req.controller,'ManaPool');
    const spent=shape.manaCost?applyTapPlanSacrifices({...state,[field]:applyManaTapPlan(state[field],payment.tapPlan),[pool]:payManaPool(state[pool],payment)},payment.tapPlan,req.controller,ctx):state;
    const paid=payNonManaCosts({...spent,pendingManaAllocation:null},bound,spent[field].find(c=>c.instanceId===source.instanceId)||source,req.controller);
    const factor=Math.max(1,rec?.manaMultiplier||1),scaled=Object.fromEntries(Object.entries(mana).map(([c,n])=>[c,n*factor]));
    const extra=Object.fromEntries(ALLOCATION_COLORS.map(c=>[c,(rec?.manaBonus?.[c]||0)+((mana[c]||0)>0?(rec?.manaEchoColors?.[c]||0):0)]));
    const next=applyMutations({...paid.state,logHistory:[...spent.logHistory,...paid.logs,
      `[Mana ability] "${source.name}" removes ${amount} ${shape.counterType} counters to produce mana.`]},
    [...paid.mutations,{type:'ADD_MANA',controller:req.controller,mana:scaled,restriction:shape.restriction},
      {type:'ADD_MANA',controller:req.controller,mana:extra}],req.controller,ctx);
    const colors=ALLOCATION_COLORS.filter(c=>mana[c]>0);
    if(!(rec?.manaEcho>0)||!colors.length)return next;
    const bonus={...next,pendingManaAllocation:{controller:req.controller,amount:rec.manaEcho,allowedColors:colors,sourceCardName:`${source.name} — extra mana`}};
    return seatIsHuman(state,req.controller)?bonus:allocateMana(bonus,{[colors[0]]:rec.manaEcho},ctx);
  }
  if(!req||!validManaAllocation(req.amount,mana)||req.allowedColors&&Object.entries(mana).some(([c,n])=>n>0&&!req.allowedColors.includes(c)))return state;
  const {colors,scaled,bonus}=manaAllocationYield(req,mana);
  const next=applyMutations({...state,pendingManaAllocation:null},[{
    type:'ADD_MANA',controller:req.controller,mana:scaled,
    ...(req.restriction?{restriction:req.restriction}:{}),
    ...(req.retainThroughTurn!==undefined?{retainThroughTurn:req.retainThroughTurn}:{})
  },...(Object.values(bonus).some(n=>n>0)?[{type:'ADD_MANA',controller:req.controller,mana:bonus}]:[])],req.controller,ctx);
  if(!(req.manaEcho>0)||!colors.length)return next;
  const extra={...next,pendingManaAllocation:{controller:req.controller,amount:req.manaEcho,allowedColors:colors,sourceCardName:`${req.sourceCardName} — extra mana`}};
  return seatIsHuman(state,req.controller)?extra:allocateMana(extra,{[colors[0]]:req.manaEcho},ctx);
};

/** Called after payment. The immutable request needs no live source to finish. */
export const requestAllocatedMana = (state,source,ability,controller) => {
  if(!allocatedManaShape(ability))return state;
  const statics=computeStatics(state),rec=statics.get(source.instanceId)||{};
  const amount=Math.max(0,...(state[zoneKey(controller,'Battlefield')]||[])
    .filter(c=>!c.phasedOut&&/\bcreature\b/i.test(effectiveTypeLine(c,statics))).map(c=>effectiveStats(state,c).power));
  if(!amount)return state;
  return {...state,pendingManaAllocation:{controller,sourceCardName:source.name,amount,
    ...(rec.manaMultiplier>1?{manaMultiplier:rec.manaMultiplier}:{}),
    ...(rec.manaBonus?{manaBonus:rec.manaBonus}:{}),...(rec.manaEchoColors?{manaEchoColors:rec.manaEchoColors}:{}),
    ...(rec.manaEcho>0?{manaEcho:rec.manaEcho}:{})}};
};

export const requestCounterMana = (state,source,ability,controller) => {
  const live=state[zoneKey(controller,'Battlefield')]?.find(c=>c.instanceId===source?.instanceId);
  if(!live||(live.enteredAt??null)!==(source.enteredAt??null)||state.pendingZoneTarget||live.activationLocked)return state;
  source=live;
  ability=manuallyActivatedAbilities(source,'battlefield',computeStatics(state)).find(a=>a.id===ability?.id);
  const shape=counterManaShape(ability);
  if(!shape||state.pendingManaAllocation||!validateCosts(bindCounterManaCosts(ability,0),source,state,controller).ok||!activationManaPayment(state,source,shape,controller).ok)return state;
  return {...state,pendingManaAllocation:{kind:'counterMana',controller,cardId:source.instanceId,
    sourceEnteredAt:source.enteredAt??null,abilityId:ability.id,sourceCardName:source.name,
    amount:normalizeCounters(source)[shape.counterType]||0,counterType:shape.counterType,restriction:shape.restriction,
    ...(shape.palette?{allowedColors:shape.palette}:{}),...(shape.manaCost?{activationCost:formatManaCost(shape.manaCost)}:{})}};
};

export const automaticManaAllocation = (state,side,amount,allowedColors=ALLOCATION_COLORS) => {
  const mana={};let remaining=amount;
  const cards=[...(state[zoneKey(side,'Hand')]||[])].sort((a,b)=>(b.cmc||0)-(a.cmc||0));
  for(const card of cards)for(const color of (card.manaCost||'').match(/[WUBRG]/g)||[]) {
    if(!allowedColors.includes(color))continue;
    if(remaining<=0)break;mana[color]=(mana[color]||0)+1;remaining--;
  }
  if(remaining>0){const color=Object.keys(mana)[0]||(allowedColors.includes('G')?'G':allowedColors[0]);mana[color]=(mana[color]||0)+remaining;}
  return mana;
};
