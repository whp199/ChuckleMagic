// Delve pays generic mana with graveyard cards. It produces no mana and is
// applied after the complete cost, including taxes and reductions, is known.
export const hasDelve=card=>card?.keywords?.some(k=>String(k).toLowerCase()==='delve')||/(?:^|\n)delve(?:\s*\([^)]*\))?\.?\s*(?:$|\n)/i.test(card?.rulesText||'');
export const delveCandidates=ctx=>(ctx.graveyard||[]).filter(c=>c.instanceId!==ctx.spell?.instanceId&&!(ctx.reservedExileIds||[]).includes(c.instanceId));
const fail=reason=>({ok:false,reason,tapPlan:[],poolSpend:null,leftover:null});
export const solveDelvePayment=(cost,pool,sources,xValue,ctx,solve)=>{
 const total=Math.max(0,(cost.generic||0)+(cost.x||0)*xValue),available=delveCandidates(ctx),explicit=ctx.delveIds!==undefined;
 if(explicit&&(!Array.isArray(ctx.delveIds)||new Set(ctx.delveIds).size!==ctx.delveIds.length||
  ctx.delveIds.length>total||ctx.delveIds.some(id=>!available.some(c=>c.instanceId===id))))
  return fail('Choose distinct available graveyard cards, at most one for each generic mana in the cost.');
 const cards=explicit?ctx.delveIds.map(id=>available.find(c=>c.instanceId===id)):[...available].sort((a,b)=>(a.cmc||0)-(b.cmc||0));
 let last;
 for(let n=explicit?cards.length:0;n<=Math.min(total,cards.length);n++){
  last=solve({...cost,generic:total-n,x:0},pool,sources,0,{...ctx,skipDelve:true});
  if(last.ok)return {...last,delve:cards.slice(0,n).map(c=>({instanceId:c.instanceId,name:c.name,graveyardObjectId:c.graveyardObjectId??null}))};
  if(explicit)break;
 }
 return last||fail('The selected graveyard cards and mana cannot pay this cost.');
};
export const delvePaymentProblem=(card,payment,ctx={})=>{
 const plan=payment?.delve||[];if(!plan.length)return null;
 const available=delveCandidates({...ctx,spell:card});
 if(!hasDelve(card)||new Set(plan.map(c=>c.instanceId)).size!==plan.length)return 'This spell cannot use that delve payment.';
 return plan.some(p=>!available.some(c=>c.instanceId===p.instanceId&&(c.graveyardObjectId??null)===p.graveyardObjectId))?
  'A card chosen for delve is no longer available in your graveyard.':null;
};
export const delvePaymentMutations=payment=>(payment?.delve||[]).map(c=>({type:'MOVE_CARD',cardId:c.instanceId,to:'exile'}));
