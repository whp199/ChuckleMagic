import {effectiveTypeLine} from './replacements';
import {cardColors} from './targeting';

const COLORS={W:'white',U:'blue',B:'black',R:'red',G:'green'};
export const convokeColors=card=>Object.entries(COLORS).filter(([,word])=>cardColors(card).has(word)).map(([color])=>color);
// EDHREC cluster 281 — "Creature spells you cast have convoke." (Dazzling
// Theater), from a permanent the caster controls (`ctx.battlefield`).
// EDHREC cluster 283 — and "[Noncreature] spells you cast from exile have
// convoke." (Hoarding Broodlord, Party Thrasher): the cast's zone is
// `ctx.castFrom` ('hand' | 'exile' | …), which the solve contexts carry.
export const convokeGrantOf=text=>{
 const m=/^(creature |noncreature )?spells you cast( from exile)? have convoke\.(?:\s*\([^)]*\))?$/i.exec(String(text||'').trim());
 return m&&(m[1]||m[2])?{...(m[1]?{type:m[1].trim().toLowerCase()}:{}),...(m[2]?{fromExile:true}:{})}:null;
};
export const grantsConvoke=text=>!!convokeGrantOf(text);
const grantAdmits=(grant,card,ctx)=>(!grant.fromExile||ctx.castFrom==='exile')&&
 (!grant.type||(grant.type==='creature')===/\bcreature\b/i.test(card.typeLine||''));
export const hasConvoke=(card,ctx={})=>card?.keywords?.some(k=>String(k).toLowerCase()==='convoke')||/(?:^|\n)convoke(?:\s*\([^)]*\))?\.?\s*(?:$|\n)/i.test(card?.rulesText||'')||
 !!card&&(ctx.battlefield||[]).some(c=>!c.phasedOut&&!ctx.staticsMap?.get(c.instanceId)?.losesAbilities&&
  String(c.rulesText||'').split('\n').some(line=>{const grant=convokeGrantOf(line);return !!grant&&grantAdmits(grant,card,ctx);}));
export const convokeCandidates=(field,ctx={})=>(field||[]).filter(c=>!c.tapped&&!c.phasedOut&&
 /\bcreature\b/i.test(effectiveTypeLine(c,ctx.staticsMap))&&!(ctx.reservedTapIds||[]).includes(c.instanceId));
const fail=reason=>({ok:false,reason,tapPlan:[],poolSpend:null,leftover:null});
const cloneCost=c=>({...c,pips:{...c.pips},hybrid:[...(c.hybrid||[])],phyrexian:[...(c.phyrexian||[])]});
const optionsFor=(cost,card,choices,indices)=>{
 const colors=cardColors(card),options=[];
 for(const [color,word] of Object.entries(COLORS)){
  if(!colors.has(word))continue;
  if(cost.pips[color]>0){const next=cloneCost(cost);next.pips[color]--;options.push({cost:next,color,indices});}
  const h=cost.hybrid.findIndex(group=>group.includes(color));
  if(h>=0){const next=cloneCost(cost);next.hybrid.splice(h,1);options.push({cost:next,color,indices});}
  const p=cost.phyrexian.findIndex((pip,i)=>(typeof pip==='string'?pip:pip.color)===color&&choices[indices[i]]!=='life');
  if(p>=0){const next=cloneCost(cost);next.phyrexian.splice(p,1);options.push({cost:next,color,indices:indices.filter((_,i)=>i!==p)});}
 }
 if(cost.generic>0){const next=cloneCost(cost);next.generic--;options.push({cost:next,color:'generic',indices});}
 return options;
};

// The normal mana solver is passed in to keep one implementation of mana,
// activation sequencing, restrictions and surplus. Convoke assigns cost pips
// before asking it to pay the remainder; no creature produces mana this way.
export const solveConvokePayment=(cost,pool,sources,xValue,ctx,solve)=>{
 const original=cloneCost(cost);original.generic+=original.x*xValue;original.x=0;
 const choices=ctx.phyrexianChoices??original.phyrexian.map(()=>'auto');
 if(!Array.isArray(choices)||choices.length!==original.phyrexian.length||choices.some(c=>!['auto','mana','life'].includes(c)))
  return fail('Choose mana, life, or automatic payment for each Phyrexian symbol.');
 const explicit=ctx.convokeIds!==undefined,ids=ctx.convokeIds;
 const available=convokeCandidates(ctx.battlefield||sources,ctx);
 if(explicit&&(!Array.isArray(ids)||new Set(ids).size!==ids.length||ids.some(id=>!available.some(c=>c.instanceId===id))))
  return fail('Choose distinct untapped creatures you control to convoke.');
 const candidates=explicit?ids.map(id=>available.find(c=>c.instanceId===id)):available;
 const indices=original.phyrexian.map((_,i)=>i),initialReserved=ctx.reservedTapIds||[];
 // An optimistic relaxation lets each creature pay every matching color,
 // generic cost, and still activate for mana. If even that cannot pay, no
 // subset search can succeed (large token armies with a missing color).
 const optimistic=cloneCost(original),possible=color=>candidates.some(c=>cardColors(c).has(COLORS[color]));
 for(const [color,word] of Object.entries(COLORS))optimistic.pips[color]=Math.max(0,optimistic.pips[color]-candidates.filter(c=>cardColors(c).has(word)).length);
 optimistic.generic=Math.max(0,optimistic.generic-candidates.length);
 optimistic.hybrid=optimistic.hybrid.filter(group=>!group.some(possible));
 const optimisticIndices=indices.filter(i=>choices[i]==='life'||!possible(typeof original.phyrexian[i]==='string'?original.phyrexian[i]:original.phyrexian[i].color));
 optimistic.phyrexian=optimisticIndices.map(i=>original.phyrexian[i]);
 const possiblePayment=solve(optimistic,pool,sources,0,{...ctx,skipConvoke:true,phyrexianChoices:optimisticIndices.map(i=>choices[i])});
 if(!possiblePayment.ok)return fail(explicit?'The selected mana sources and creatures cannot pay this spell’s cost.':'The available mana and creature colors cannot pay this spell’s cost.');
 let manaOnly=true;
 let budget=12000,lastReason='The selected creatures cannot pay this spell’s cost.';
 const memo=new Set();
 const visit=(index,remaining,selected,phyIndices)=>{
  if(--budget<0)return null;
  const key=JSON.stringify([index,remaining,selected.map(p=>p.instanceId),phyIndices]);if(memo.has(key))return null;memo.add(key);
  if(!explicit||index===candidates.length){
   const payment=solve(remaining,pool,sources,0,{...ctx,skipConvoke:true,
    reservedTapIds:[...initialReserved,...selected.map(p=>p.instanceId)],phyrexianChoices:phyIndices.map(i=>manaOnly&&choices[i]==='auto'?'mana':choices[i])});
   if(payment.ok){
    const taps=new Map(payment.tapPlan.map(t=>[t.instanceId,t]));
    for(const p of selected)taps.set(p.instanceId,{...taps.get(p.instanceId),instanceId:p.instanceId,name:p.name,convoke:true,preFloated:false});
    return {...payment,tapPlan:[...taps.values()],convoke:selected};
   }lastReason=payment.reason;
  }
  if(index>=candidates.length)return null;
  const card=candidates[index];
  for(const option of optionsFor(remaining,card,choices,phyIndices)){
   const result=visit(index+1,option.cost,[...selected,{instanceId:card.instanceId,name:card.name,enteredAt:card.enteredAt??null,color:option.color}],option.indices);
   if(result)return result;
  }
  return explicit?null:visit(index+1,remaining,selected,phyIndices);
 };
 let result=visit(0,original,[],indices);
 if(!result&&choices.includes('auto')&&budget>0){manaOnly=false;memo.clear();result=visit(0,original,[],indices);}
 return result||fail(budget<0?'Choose the creatures to convoke this spell manually.':lastReason);
};

export const convokePaymentProblem=(card,field,payment,ctx={})=>{
 const plan=payment?.convoke||[];if(!plan.length)return null;
 if(!hasConvoke(card,{...ctx,battlefield:field})||new Set(plan.map(p=>p.instanceId)).size!==plan.length)return 'This spell cannot use that convoke payment.';
 const available=convokeCandidates(field,ctx);
 for(const p of plan){const c=available.find(c=>c.instanceId===p.instanceId);
  if(!c||(c.enteredAt??null)!==p.enteredAt||p.color!=='generic'&&!cardColors(c).has(COLORS[p.color]))
   return 'A creature chosen to convoke is no longer available with the required color.';
 }
 return null;
};
