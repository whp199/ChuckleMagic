import {effectiveTypeLine} from './replacements';

export const grantsImprovise = text => /^nonartifact spells you cast have improvise\.(?:\s*\([^)]*\))?$/i.test(String(text||'').trim());
export const hasImprovise = (card,ctx={}) => !!ctx.improviseGranted ||
 card?.keywords?.some(k=>String(k).toLowerCase()==='improvise') || /(?:^|\n)improvise(?:\s*\([^)]*\))?\.?\s*(?:$|\n)/i.test(card?.rulesText||'') ||
 !!card&&!/\bartifact\b/i.test(card.typeLine||'')&&(ctx.battlefield||[]).some(c=>!c.phasedOut&&!ctx.staticsMap?.get(c.instanceId)?.losesAbilities&&String(c.rulesText||'').split('\n').some(grantsImprovise));
export const improviseCandidates=(field,ctx={})=>(field||[]).filter(c=>!c.tapped&&!c.phasedOut&&
 /\bartifact\b/i.test(effectiveTypeLine(c,ctx.staticsMap))&&!(ctx.reservedTapIds||[]).includes(c.instanceId));
const fail=reason=>({ok:false,reason,tapPlan:[],poolSpend:null,leftover:null});

// Only generic mana is payable by tapping artifacts. Reserve chosen artifacts
// before invoking the mana/convoke solver, so one permanent cannot pay twice.
export const solveImprovisePayment=(cost,pool,sources,xValue,ctx,solve)=>{
 const total=Math.max(0,(cost.generic||0)+(cost.x||0)*xValue),explicit=ctx.improviseIds!==undefined;
 const available=improviseCandidates(ctx.battlefield||sources,ctx),ids=ctx.improviseIds;
 if(explicit&&(!Array.isArray(ids)||new Set(ids).size!==ids.length||ids.length>total||ids.some(id=>!available.some(c=>c.instanceId===id))))
  return fail('Choose distinct untapped artifacts, at most one for each generic mana in the cost.');
 const cards=explicit?ids.map(id=>available.find(c=>c.instanceId===id)):available;
 let budget=12000;
 const attempt=selected=>{
  const payment=solve({...cost,generic:total-selected.length,x:0},pool,sources,0,{...ctx,skipImprovise:true,
   reservedTapIds:[...(ctx.reservedTapIds||[]),...selected.map(c=>c.instanceId)]});
  const taps=new Map((payment.tapPlan||[]).map(t=>[t.instanceId,t]));
  for(const c of selected)taps.set(c.instanceId,{...taps.get(c.instanceId),instanceId:c.instanceId,name:c.name,improvise:true,preFloated:false});
  return payment.ok?{...payment,improvise:selected.map(c=>({instanceId:c.instanceId,name:c.name,enteredAt:c.enteredAt??null})),
   tapPlan:[...taps.values()]}:payment;
 };
 if(explicit)return attempt(cards);
 const direct=attempt([]);if(direct.ok)return direct;
 const relaxed=solve({...cost,generic:Math.max(0,total-cards.length),x:0},pool,sources,0,{...ctx,skipImprovise:true});
 if(!relaxed.ok)return fail(relaxed.reason);
 const visit=(start,selected)=>{
  if(--budget<0)return null;
  if(selected.length){const p=attempt(selected);if(p.ok)return p;}
  if(selected.length>=total)return null;
  for(let i=start;i<cards.length;i++){const result=visit(i+1,[...selected,cards[i]]);if(result)return result;if(budget<0)break;}
  return null;
 };
 return visit(0,[])||fail(budget<0?'Choose the artifacts to improvise this spell manually.':direct.reason);
};
export const improvisePaymentProblem=(card,field,payment,ctx={})=>{
 const plan=payment?.improvise||[];if(!plan.length)return null;
 if(!hasImprovise(card,{...ctx,battlefield:field})||new Set(plan.map(c=>c.instanceId)).size!==plan.length)return 'This spell cannot use that improvise payment.';
 const available=improviseCandidates(field,ctx);
 return plan.some(p=>!available.some(c=>c.instanceId===p.instanceId&&(c.enteredAt??null)===p.enteredAt))?
  'An artifact chosen for improvise is no longer available.':null;
};
