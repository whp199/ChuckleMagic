import { applyMutations } from './mutations';
import { zoneKey } from './seats';

export const ALLOCATION_COLORS=['W','U','B','R','G'];
export const validManaAllocation = (amount,mana) => !!mana &&
  Object.keys(mana).every(c=>ALLOCATION_COLORS.includes(c)) &&
  Object.values(mana).every(n=>Number.isSafeInteger(n)&&n>=0) &&
  Object.values(mana).reduce((n,v)=>n+v,0)===amount;

export const allocateMana = (state,mana,ctx={}) => {
  const req=state.pendingManaAllocation;
  if(!req||!validManaAllocation(req.amount,mana))return state;
  return applyMutations({...state,pendingManaAllocation:null},[{
    type:'ADD_MANA',controller:req.controller,mana,
    ...(req.restriction?{restriction:req.restriction}:{}),
    ...(req.retainThroughTurn!==undefined?{retainThroughTurn:req.retainThroughTurn}:{})
  }],req.controller,ctx);
};

export const automaticManaAllocation = (state,side,amount) => {
  const mana={};let remaining=amount;
  const cards=[...(state[zoneKey(side,'Hand')]||[])].sort((a,b)=>(b.cmc||0)-(a.cmc||0));
  for(const card of cards)for(const color of (card.manaCost||'').match(/[WUBRG]/g)||[]) {
    if(remaining<=0)break;mana[color]=(mana[color]||0)+1;remaining--;
  }
  if(remaining>0){const color=Object.keys(mana)[0]||'G';mana[color]=(mana[color]||0)+remaining;}
  return mana;
};
