import {zoneKey,allOf} from './seats';
import {selfNamesOf} from './cardNames';
import {blockTaxFor} from './blockCosts';
import {attackersAimedAt} from './attackers';
import {computeStatics,hasLostAllAbilities} from './statics';
import {effectiveTypeLine} from './replacements';
import {blockPairError,menaceError,minBlockersFor} from '../services/combat';
import {blockRoomFor,blockRoomError} from './combatLimits';
import {mustBlockEachCombat} from '../services/triggers';

export const blockingContext=(state,defender)=>{
 const map=computeStatics(state),field=state[zoneKey(defender,'Battlefield')]||[];
 const attackers=attackersAimedAt(state,defender).filter(c=>!c.phasedOut);
 const blockers=field.filter(c=>!c.tapped&&!c.phasedOut&&!c.attacking&&/\bcreature\b/i.test(effectiveTypeLine(c,map))&&!/\bbattle\b/i.test(effectiveTypeLine(c,map)));
 const legal=(blocker,attacker)=>!blockPairError(attacker,blocker,map,{defendingField:field});
 return {map,field,attackers,blockers,legal};
};
export const currentBlockPlan=(state,defender)=>blockingContext(state,defender).blockers
 .filter(c=>c.blocking).map(c=>({blockerId:c.instanceId,attackerId:c.blocking}));
// EDHREC cluster 333 — and a printed "blocks each combat if able" (Khârn the
// Betrayer's "attacks or blocks"), while the creature keeps its abilities.
const weight=(card,map)=>Math.max(0,Number(card.mustBlockThisTurn)||0)+(mustBlockEachCombat(card)&&!hasLostAllAbilities(map,card)?1:0);
// EDHREC cluster 153 — "All creatures able to block this creature do so"
// (Breaker of Armies), and an attachment's "… enchanted/equipped creature do
// so" (Lure): each is a requirement on every creature able to block that
// attacker, obeyed only by blocking IT (CR 509.1c) — counted per pair.
const LURE_ATTACHED=/\ball creatures able to block (?:enchanted|equipped) creature do so\b/i;
const lureSelf=card=>{
 const names=selfNamesOf(card).map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
 return new RegExp(`\\ball creatures able to block (?:this creature|~${names.map(n=>`|${n}`).join('')}) do so\\b`,'i').test(card?.rulesText||'');
};
export const lureCount=(state,attacker,map)=>{
 if(!attacker)return 0;
 const own=!hasLostAllAbilities(map,attacker)&&lureSelf(attacker)?1:0;
 const attached=allOf(state,'Battlefield').filter(c=>!c.phasedOut&&c.attachedTo===attacker.instanceId&&LURE_ATTACHED.test(c.rulesText||'')).length;
 return own+attached;
};
const pairScore=(state,map,blocker,attacker)=>weight(blocker,map)+(attacker?lureCount(state,attacker,map):0);
// EDHREC cluster 333 — "must be blocked if able" (CR 509.1c): one requirement
// on the defending player, obeyed by blocking that attacker with any creature.
// Anzrag's activation marks the attacker for the turn; The
// Masamune's "as long as equipped creature is attacking, it … must be
// blocked if able" rides its Equipment.
const MUST_BE_BLOCKED_ATTACHED=/\bas long as equipped creature is attacking, it has [^.\n]*?\bmust be blocked if able\b/i;
export const mustBeBlockedCount=(state,attacker)=>{
 if(!attacker)return 0;
 const attached=allOf(state,'Battlefield').filter(c=>!c.phasedOut&&c.attachedTo===attacker.instanceId&&MUST_BE_BLOCKED_ATTACHED.test(c.rulesText||'')).length;
 return (attacker.mustBeBlockedThisTurn?1:0)+attached;
};
const mustScore=(state,attackers,plan)=>attackers.reduce((n,a)=>n+(plan.some(p=>p.attackerId===a.instanceId)?mustBeBlockedCount(state,a):0),0);

// Search only required blockers. Optional blockers are needed only to finish
// a lone menace block; matching those helpers avoids enumerating whole boards.
// Stop as soon as every satisfiable individual requirement is obeyed.
export const requiredBlockPlan=(state,defender)=>{
 const {blockers,attackers,legal,map}=blockingContext(state,defender);
 const {room}=blockRoomFor(state,defender,map);
 // CR 509.1c: no obligation to pay a blocking cost, including for a helper.
 if(blockTaxFor(state)>0)return {score:0,assignments:[]};
 const lures=new Map(attackers.map(a=>[a.instanceId,lureCount(state,a,map)]));
 const lure=a=>lures.get(a.instanceId)||0;
 const eligible=blockers.map(card=>({card,targets:attackers.filter(a=>legal(card,a))}));
 const required=eligible.filter(e=>e.targets.length&&(weight(e.card,map)||e.targets.some(lure))).sort((a,b)=>a.targets.length-b.targets.length||weight(b.card,map)-weight(a.card,map));
 const musts=new Map(attackers.map(a=>[a.instanceId,mustBeBlockedCount(state,a)]));
 const must=a=>musts.get(a.instanceId)||0;
 // EDHREC cluster 333 — what the attackers that must be blocked can add, at most.
 const mustUpper=attackers.filter(a=>must(a)&&eligible.some(e=>e.targets.includes(a))).reduce((n,a)=>n+must(a),0);
 const upper=required.reduce((n,e)=>n+weight(e.card,map)+Math.max(0,...e.targets.map(lure)),0)+mustUpper;let best={score:0,assignments:[]};
 const complete=(plan,remaining=[])=>{
  const used=new Set(plan.map(p=>p.blockerId)),counts=new Map();
  for(const p of plan)counts.set(p.attackerId,(counts.get(p.attackerId)||0)+1);
  // EDHREC cluster 132 — a block that needs N creatures (menace: 2; Pathrazer
  // of Ulamog: 3) short of them asks for one helper per missing slot.
  const single=attackers.flatMap(a=>{const n=counts.get(a.instanceId)||0;return menaceError(a,n,map)?Array(Math.max(0,minBlockersFor(a,map)-n)).fill(a):[];});
  const helpers=eligible.filter(e=>(!weight(e.card,map)||remaining.includes(e))&&!used.has(e.card.instanceId));
  const assigned=new Map();
  const match=(index,seen=new Set())=>{
   for(const e of helpers){const id=e.card.instanceId;if(seen.has(id)||!e.targets.some(a=>a.instanceId===single[index].instanceId))continue;
    seen.add(id);if(!assigned.has(id)||match(assigned.get(id),seen)){assigned.set(id,index);return true;}
   }return false;
  };
  if(single.some((_,index)=>!match(index)))return null;
  const result=[...plan,...[...assigned].map(([blockerId,index])=>({blockerId,attackerId:single[index].instanceId}))];
  // EDHREC cluster 132 — within the combat's block room (Silent Arbiter, Mirri).
  return result.length>room?null:result;
 };
 // EDHREC cluster 333 — then each attacker that must be blocked and is not
 // yet gets free creatures of its own (as many as its menace asks, no more
 // than its cap allows) within the block room; failing that, it goes unmet.
 const extendMusts=result=>{
  let out=result;
  for(const a of attackers.filter(must).sort((x,y)=>must(y)-must(x))){
   if(out.some(p=>p.attackerId===a.instanceId))continue;
   const used=new Set(out.map(p=>p.blockerId));
   const free=eligible.filter(e=>!weight(e.card,map)&&!used.has(e.card.instanceId)&&e.targets.includes(a)).map(e=>e.card);
   const need=Math.max(1,minBlockersFor(a,map));
   if(free.length<need||menaceError(a,need,map)||out.length+need>room)continue;
   out=[...out,...free.slice(0,need).map(c=>({blockerId:c.instanceId,attackerId:a.instanceId}))];
  }
  return out;
 };
 const visit=(index,plan,score)=>{
  if(best.score===upper)return;
  // Even remaining required creatures cannot complete these menace blocks.
  // Prune here instead of exploring every subset of an impossible board.
  if(!complete(plan,required.slice(index)))return;
  if(index===required.length){const base=complete(plan);if(!base)return;const result=extendMusts(base);
   const total=result.reduce((n,p)=>n+weight(blockers.find(c=>c.instanceId===p.blockerId),map)+lure(attackers.find(c=>c.instanceId===p.attackerId)),0)+mustScore(state,attackers,result);
   if(total>best.score)best={score:total,assignments:result};return;
  }
  const remaining=required.slice(index).reduce((n,e)=>n+weight(e.card,map)+Math.max(0,...e.targets.map(lure)),0);
  if(score+remaining+mustUpper<=best.score)return;
  const {card,targets}=required[index];
  for(const attacker of targets)visit(index+1,[...plan,{blockerId:card.instanceId,attackerId:attacker.instanceId}],score+weight(card,map)+lure(attacker));
  visit(index+1,plan,score);
 };
 visit(0,[],0);return best;
};
export const blockPlanProblem=(state,defender,plan)=>{
 const {attackers,blockers,legal,map}=blockingContext(state,defender);
 if(new Set(plan.map(p=>p.blockerId)).size!==plan.length)return 'A creature can block only one attacker.';
 for(const p of plan){const blocker=blockers.find(c=>c.instanceId===p.blockerId),attacker=attackers.find(c=>c.instanceId===p.attackerId);
  if(!blocker||!attacker||!legal(blocker,attacker))return 'Choose only untapped creatures that can legally block an attacker aimed at their controller.';
 }
 {const capped=blockRoomError(state,defender,plan.length);if(capped)return capped;}
 for(const attacker of attackers){const error=menaceError(attacker,plan.filter(p=>p.attackerId===attacker.instanceId).length,map);if(error)return error;}
 const score=plan.reduce((n,p)=>n+pairScore(state,map,blockers.find(c=>c.instanceId===p.blockerId),attackers.find(c=>c.instanceId===p.attackerId)),0)+mustScore(state,attackers,plan);
 const best=requiredBlockPlan(state,defender);
 if(score<best.score){
  // EDHREC cluster 333 — an attacker that must be blocked, which the best
  // plan blocks and this one leaves alone, is named.
  const unmet=attackers.find(a=>mustBeBlockedCount(state,a)>0&&!plan.some(p=>p.attackerId===a.instanceId)&&best.assignments.some(p=>p.attackerId===a.instanceId));
  return unmet?`"${unmet.name}" must be blocked if able. Assign blocks that satisfy as many blocking requirements as possible.`
   :'More creatures are required to block if able. Assign blocks that satisfy as many blocking requirements as possible.';
 }
 return null;
};
export const applyBlockPlan=(state,defender,plan)=>{
 const attackerKey=zoneKey(state.activePlayer,'Battlefield'),fieldKey=zoneKey(defender,'Battlefield');
 const aimed=new Set(attackersAimedAt(state,defender).map(c=>c.instanceId));
 return {...state,[fieldKey]:(state[fieldKey]||[]).map(c=>({...c,blocking:plan.find(p=>p.blockerId===c.instanceId)?.attackerId||null})),
  [attackerKey]:(state[attackerKey]||[]).map(c=>aimed.has(c.instanceId)?{...c,blockedBy:plan.filter(p=>p.attackerId===c.instanceId).map(p=>p.blockerId)}:c)};
};
