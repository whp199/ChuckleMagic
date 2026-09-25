import {zoneKey,allOf} from './seats';
import {selfNamesOf} from './cardNames';
import {blockTaxFor} from './blockCosts';
import {attackersAimedAt} from './attackers';
import {computeStatics,hasLostAllAbilities} from './statics';
import {effectiveTypeLine} from './replacements';
import {blockPairError,menaceError,minBlockersFor} from '../services/combat';
import {blockRoomFor,blockRoomError} from './combatLimits';

export const blockingContext=(state,defender)=>{
 const map=computeStatics(state),field=state[zoneKey(defender,'Battlefield')]||[];
 const attackers=attackersAimedAt(state,defender).filter(c=>!c.phasedOut);
 const blockers=field.filter(c=>!c.tapped&&!c.phasedOut&&!c.attacking&&/\bcreature\b/i.test(effectiveTypeLine(c,map))&&!/\bbattle\b/i.test(effectiveTypeLine(c,map)));
 const legal=(blocker,attacker)=>!blockPairError(attacker,blocker,map,{defendingField:field});
 return {map,field,attackers,blockers,legal};
};
export const currentBlockPlan=(state,defender)=>blockingContext(state,defender).blockers
 .filter(c=>c.blocking).map(c=>({blockerId:c.instanceId,attackerId:c.blocking}));
const weight=card=>Math.max(0,Number(card.mustBlockThisTurn)||0);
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
const pairScore=(state,map,blocker,attacker)=>weight(blocker)+(attacker?lureCount(state,attacker,map):0);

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
 const required=eligible.filter(e=>e.targets.length&&(weight(e.card)||e.targets.some(lure))).sort((a,b)=>a.targets.length-b.targets.length||weight(b.card)-weight(a.card));
 const upper=required.reduce((n,e)=>n+weight(e.card)+Math.max(0,...e.targets.map(lure)),0);let best={score:0,assignments:[]};
 const complete=(plan,remaining=[])=>{
  const used=new Set(plan.map(p=>p.blockerId)),counts=new Map();
  for(const p of plan)counts.set(p.attackerId,(counts.get(p.attackerId)||0)+1);
  // EDHREC cluster 132 — a block that needs N creatures (menace: 2; Pathrazer
  // of Ulamog: 3) short of them asks for one helper per missing slot.
  const single=attackers.flatMap(a=>{const n=counts.get(a.instanceId)||0;return menaceError(a,n,map)?Array(Math.max(0,minBlockersFor(a,map)-n)).fill(a):[];});
  const helpers=eligible.filter(e=>(!weight(e.card)||remaining.includes(e))&&!used.has(e.card.instanceId));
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
 const visit=(index,plan,score)=>{
  if(best.score===upper)return;
  // Even remaining required creatures cannot complete these menace blocks.
  // Prune here instead of exploring every subset of an impossible board.
  if(!complete(plan,required.slice(index)))return;
  if(index===required.length){const result=complete(plan);if(!result)return;
   const total=result.reduce((n,p)=>n+weight(blockers.find(c=>c.instanceId===p.blockerId))+lure(attackers.find(c=>c.instanceId===p.attackerId)),0);
   if(total>best.score)best={score:total,assignments:result};return;
  }
  const remaining=required.slice(index).reduce((n,e)=>n+weight(e.card)+Math.max(0,...e.targets.map(lure)),0);
  if(score+remaining<=best.score)return;
  const {card,targets}=required[index];
  for(const attacker of targets)visit(index+1,[...plan,{blockerId:card.instanceId,attackerId:attacker.instanceId}],score+weight(card)+lure(attacker));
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
 const score=plan.reduce((n,p)=>n+pairScore(state,map,blockers.find(c=>c.instanceId===p.blockerId),attackers.find(c=>c.instanceId===p.attackerId)),0);
 if(score<requiredBlockPlan(state,defender).score)return 'More creatures are required to block if able. Assign blocks that satisfy as many blocking requirements as possible.';
 return null;
};
export const applyBlockPlan=(state,defender,plan)=>{
 const attackerKey=zoneKey(state.activePlayer,'Battlefield'),fieldKey=zoneKey(defender,'Battlefield');
 const aimed=new Set(attackersAimedAt(state,defender).map(c=>c.instanceId));
 return {...state,[fieldKey]:(state[fieldKey]||[]).map(c=>({...c,blocking:plan.find(p=>p.blockerId===c.instanceId)?.attackerId||null})),
  [attackerKey]:(state[attackerKey]||[]).map(c=>aimed.has(c.instanceId)?{...c,blockedBy:plan.filter(p=>p.attackerId===c.instanceId).map(p=>p.blockerId)}:c)};
};
