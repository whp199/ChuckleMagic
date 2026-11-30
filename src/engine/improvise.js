import {effectiveTypeLine} from './replacements';

export const grantsImprovise = text => /^nonartifact spells you cast have improvise\.(?:\s*\([^)]*\))?$/i.test(String(text||'').trim());
export const hasImprovise = (card,ctx={}) => !!ctx.improviseGranted ||
 card?.keywords?.some(k=>String(k).toLowerCase()==='improvise') || /(?:^|\n)improvise(?:\s*\([^)]*\))?\.?\s*(?:$|\n)/i.test(card?.rulesText||'') ||
 !!card&&!/\bartifact\b/i.test(card.typeLine||'')&&(ctx.battlefield||[]).some(c=>!c.phasedOut&&!ctx.staticsMap?.get(c.instanceId)?.losesAbilities&&String(c.rulesText||'').split('\n').some(grantsImprovise));
// EDHREC cluster 217 — a waterbend cost ("While paying a waterbend cost, you
// can tap your artifacts and creatures to help. Each one pays for {1}.") is
// improvise over artifacts AND creatures, on the cost's own generic part
// (`waterbendCap` when the cost is added to a spell's). A permanent whose {T}
// is part of the same cost cannot help: the ability's mana sources leave it
// out (abilityCosts.js manaSourcesFor).
export const improviseCandidates=(field,ctx={})=>(field||[]).filter(c=>!c.tapped&&!c.phasedOut&&
 (ctx.waterbend?/\b(?:artifact|creature)\b/i:/\bartifact\b/i).test(effectiveTypeLine(c,ctx.staticsMap))&&!(ctx.reservedTapIds||[]).includes(c.instanceId));
const waterbendField=(ctx,sources)=>(ctx.battlefield||sources||[]).filter(c=>!(ctx.abilitySource&&c.instanceId===ctx.abilitySource.instanceId&&
 (ctx.abilityTapsSource||Array.isArray(sources)&&!sources.some(s=>s.instanceId===c.instanceId))));
const fail=reason=>({ok:false,reason,tapPlan:[],poolSpend:null,leftover:null});

// Only generic mana is payable by tapping artifacts. Reserve chosen artifacts
// before invoking the mana/convoke solver, so one permanent cannot pay twice.
export const solveImprovisePayment=(cost,pool,sources,xValue,ctx,solve)=>{
 const total=Math.max(0,(cost.generic||0)+(cost.x||0)*xValue),explicit=ctx.improviseIds!==undefined;
 const waterbend=!!cost.waterbend,most=Math.min(total,waterbend&&Number.isFinite(cost.waterbendCap)?cost.waterbendCap:Infinity);
 const available=improviseCandidates(waterbend?waterbendField(ctx,sources):ctx.battlefield||sources,{...ctx,waterbend}),ids=ctx.improviseIds;
 if(explicit&&(!Array.isArray(ids)||new Set(ids).size!==ids.length||ids.length>most||ids.some(id=>!available.some(c=>c.instanceId===id))))
  return fail(waterbend?'Choose distinct untapped artifacts and creatures, at most one for each generic mana of the waterbend cost.'
   :'Choose distinct untapped artifacts, at most one for each generic mana in the cost.');
 // A waterbend chosen for a seat taps noncreature artifacts first, then the
 // smallest creatures, and the ability's own source last.
 const helperRank=c=>(ctx.abilitySource&&c.instanceId===ctx.abilitySource.instanceId?1000:0)+
  (/\bcreature\b/i.test(effectiveTypeLine(c,ctx.staticsMap))?1+(Number(c.power)||0):0);
 const cards=explicit?ids.map(id=>available.find(c=>c.instanceId===id)):waterbend?[...available].sort((a,b)=>helperRank(a)-helperRank(b)):available;
 let budget=12000;
 const attempt=selected=>{
  const payment=solve({...cost,generic:total-selected.length,x:0},pool,sources,0,{...ctx,skipImprovise:true,
   reservedTapIds:[...(ctx.reservedTapIds||[]),...selected.map(c=>c.instanceId)]});
  const taps=new Map((payment.tapPlan||[]).map(t=>[t.instanceId,t]));
  for(const c of selected)taps.set(c.instanceId,{...taps.get(c.instanceId),instanceId:c.instanceId,name:c.name,improvise:true,preFloated:false});
  return payment.ok?{...payment,improvise:selected.map(c=>({instanceId:c.instanceId,name:c.name,enteredAt:c.enteredAt??null})),...(waterbend?{waterbent:selected.length}:{}),
   tapPlan:[...taps.values()]}:payment;
 };
 if(explicit)return attempt(cards);
 // EDHREC cluster 557 (review) — a Treasure is eaten only when the cost is
 // otherwise unpayable (0.7.3 S5): the whole search, helpers included, runs
 // strict first, so a free helper (a Treasure tapped as an artifact among
 // them) pays before any token is sacrificed for mana.
 if(ctx.allowTokenSelfSac){const strict=solveImprovisePayment(cost,pool,sources,xValue,{...ctx,allowTokenSelfSac:false},solve);if(strict.ok)return strict;}
 const direct=attempt([]);if(direct.ok)return direct;
 const relaxed=solve({...cost,generic:Math.max(0,total-Math.min(cards.length,most)),x:0},pool,sources,0,{...ctx,skipImprovise:true});
 if(!relaxed.ok)return fail(relaxed.reason);
 const visit=(start,selected)=>{
  if(--budget<0)return null;
  if(selected.length){const p=attempt(selected);if(p.ok)return p;}
  if(selected.length>=most)return null;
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
