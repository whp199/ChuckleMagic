import { applyMutations } from './mutations';
import { zoneKey,seatIsHuman } from './seats';
import {manuallyActivatedAbilities} from './abilities';
import {validateCosts,payNonManaCosts} from './abilityCosts';
import {normalizeCounters} from '../services/rules';
import {counterManaShape,bindCounterManaCosts} from './counterMana';
import {computeStatics} from './statics';

export const ALLOCATION_COLORS=['W','U','B','R','G'];
export const validManaAllocation = (amount,mana) => !!mana &&
  Object.keys(mana).every(c=>ALLOCATION_COLORS.includes(c)) &&
  Object.values(mana).every(n=>Number.isSafeInteger(n)&&n>=0) &&
  Object.values(mana).reduce((n,v)=>n+v,0)===amount;

export const allocateMana = (state,mana,ctx={}) => {
  const req=state.pendingManaAllocation;
  if(req?.kind==='counterMana'){
    const amount=Object.values(mana||{}).reduce((sum,n)=>sum+n,0);
    if(!validManaAllocation(amount,mana)||amount>req.amount)return state;
    const source=state[zoneKey(req.controller,'Battlefield')]?.find(c=>c.instanceId===req.cardId);
    if(!source||(source.enteredAt??null)!==req.sourceEnteredAt)return state;
    const ability=manuallyActivatedAbilities(source).find(a=>a.id===req.abilityId),shape=counterManaShape(ability);
    if(!shape)return state;
    const rec=computeStatics(state).get(source.instanceId);
    if(source.activationLocked||rec?.losesAbilities)return state;
    const bound=bindCounterManaCosts(ability,amount);
    if(!validateCosts(bound,source,state,req.controller).ok)return state;
    const paid=payNonManaCosts({...state,pendingManaAllocation:null},bound,source,req.controller);
    const factor=Math.max(1,rec?.manaMultiplier||1),scaled=Object.fromEntries(Object.entries(mana).map(([c,n])=>[c,n*factor]));
    const extra=Object.fromEntries(ALLOCATION_COLORS.map(c=>[c,(rec?.manaBonus?.[c]||0)+((mana[c]||0)>0?(rec?.manaEchoColors?.[c]||0):0)]));
    const next=applyMutations({...paid.state,logHistory:[...state.logHistory,...paid.logs,
      `[Mana ability] "${source.name}" removes ${amount} ${shape.counterType} counters to produce mana.`]},
    [...paid.mutations,{type:'ADD_MANA',controller:req.controller,mana:scaled,restriction:shape.restriction},
      {type:'ADD_MANA',controller:req.controller,mana:extra}],req.controller,ctx);
    const colors=ALLOCATION_COLORS.filter(c=>mana[c]>0);
    if(!(rec?.manaEcho>0)||!colors.length)return next;
    const bonus={...next,pendingManaAllocation:{controller:req.controller,amount:rec.manaEcho,allowedColors:colors,sourceCardName:`${source.name} — extra mana`}};
    return seatIsHuman(state,req.controller)?bonus:allocateMana(bonus,{[colors[0]]:rec.manaEcho},ctx);
  }
  if(!req||!validManaAllocation(req.amount,mana)||req.allowedColors&&Object.entries(mana).some(([c,n])=>n>0&&!req.allowedColors.includes(c)))return state;
  return applyMutations({...state,pendingManaAllocation:null},[{
    type:'ADD_MANA',controller:req.controller,mana,
    ...(req.restriction?{restriction:req.restriction}:{}),
    ...(req.retainThroughTurn!==undefined?{retainThroughTurn:req.retainThroughTurn}:{})
  }],req.controller,ctx);
};

export const requestCounterMana = (state,source,ability,controller) => {
  const live=state[zoneKey(controller,'Battlefield')]?.find(c=>c.instanceId===source?.instanceId);
  if(!live||(live.enteredAt??null)!==(source.enteredAt??null)||state.pendingZoneTarget||live.activationLocked||computeStatics(state).get(live.instanceId)?.losesAbilities)return state;
  source=live;
  ability=manuallyActivatedAbilities(source).find(a=>a.id===ability?.id);
  const shape=counterManaShape(ability);
  if(!shape||state.pendingManaAllocation||!validateCosts(bindCounterManaCosts(ability,0),source,state,controller).ok)return state;
  return {...state,pendingManaAllocation:{kind:'counterMana',controller,cardId:source.instanceId,
    sourceEnteredAt:source.enteredAt??null,abilityId:ability.id,sourceCardName:source.name,
    amount:normalizeCounters(source)[shape.counterType]||0,counterType:shape.counterType,restriction:shape.restriction}};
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
