import {zoneKey,allOf,seatOfPermanent} from './seats';
import {selfNamesOf} from './cardNames';
import {blockTaxFor} from './blockCosts';
import {attackersAimedAt} from './attackers';
import {computeStatics,hasLostAllAbilities,hostIsOf} from './statics';
import {readStaticCondition,staticConditionHolds} from './staticConditions';
import {effectiveTypeLine} from './replacements';
import {blockPairError,maxBlockersFor,menaceError,minBlockersFor} from '../services/combat';
import {blockRoomFor,blockRoomError} from './combatLimits';
import {mustBeBlockedOf,aloneRestrictionsOf} from './combatLimitShape';
import {seatsOf} from './seats';
import {mustBlockEachCombat} from '../services/triggers';
import {turnOrdinal} from './phases';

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
// EDHREC cluster 535 — a bestow creature's "All creatures able to block this
// creature or enchanted creature do so." (Noble Quarry) is the creature's own
// lure, and its host's while it is an Aura.
const LURE_ATTACHED=/\ball creatures able to block (?:this creature or )?(?:enchanted|equipped) creature do so\b/i;
// "Threshold — As long as there are seven or more cards in your graveyard, all
// creatures able to block enchanted creature do so." (Seton's Desire) and "As
// long as enchanted creature is green, it gets +1/+1 and all creatures able to
// block it do so." (Gift of the Deity): only while that is so. Read once per text.
const ATTACHED_LURES=new Map();
const attachedLures=text=>{
 if(!/\ball creatures able to block\b/i.test(text||''))return [];
 if(!ATTACHED_LURES.has(text)){
  if(ATTACHED_LURES.size>2000)ATTACHED_LURES.clear();
  ATTACHED_LURES.set(text,text.replace(/\([^)]*\)/g,'').split('\n').flatMap(line=>{
   const held=line.match(/(?:^|— )as long as (.+?), (.+)$/i);
   if(!held)return LURE_ATTACHED.test(line)?[()=>true]:[];
   const is=hostIsOf(held[1].match(/^(?:enchanted|equipped) creature is ([a-z]+)$/i)?.[1]||'');
   if(is)return LURE_ATTACHED.test(held[2])||/\ball creatures able to block it do so\b/i.test(held[2])?[(state,source,host,map)=>is(host,map)]:[];
   const condition=LURE_ATTACHED.test(held[2])?readStaticCondition(held[1]):null;
   return condition?[(state,source)=>staticConditionHolds(condition,state,seatOfPermanent(state,source.instanceId),source)]:[];
  }));
 }
 return ATTACHED_LURES.get(text);
};
const lureSelf=card=>{
 const names=selfNamesOf(card).map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
 return new RegExp(`\\ball creatures able to block (?:this creature|~${names.map(n=>`|${n}`).join('')})(?: or enchanted creature)? do so\\b`,'i').test(card?.rulesText||'');
};
export const lureCount=(state,attacker,map)=>{
 if(!attacker)return 0;
 const own=!hasLostAllAbilities(map,attacker)&&lureSelf(attacker)?1:0;
 const attached=allOf(state,'Battlefield').filter(c=>!c.phasedOut&&c.attachedTo===attacker.instanceId).reduce((n,c)=>n+attachedLures(c.rulesText||'').filter(is=>is(state,c,attacker,map)).length,0);
 // EDHREC cluster 535 — and a lure made for the turn ("All creatures able to
 // block target creature this turn do so", Roar of Challenge).
 return own+attached+(attacker.lureThisTurn?1:0);
};
// EDHREC cluster 535 — "Target creature blocks this creature this turn if
// able." (Torchling, Tangle Angler): a requirement on that one creature,
// obeyed only by blocking the creature it was bound to (CR 509.1c) — once
// for each time it was bound.
const boundTo=(blocker,attacker,state)=>(blocker?.mustBlockIdsThisTurn||[]).filter(id=>id===attacker?.instanceId).length+
  (blocker?.mustBlockCombatBindings||[]).filter(b=>b.attackerId===attacker?.instanceId&&(!state||(b.turn===turnOrdinal(state)&&b.combat===(state.combatOrdinal||1)))).length;
const pairScore=(state,map,blocker,attacker)=>weight(blocker,map)+(attacker?lureCount(state,attacker,map)+boundTo(blocker,attacker,state):0);
// EDHREC cluster 333 — "must be blocked if able" (CR 509.1c): one requirement
// on the defending player, obeyed by blocking that attacker with any creature.
// Anzrag's activation marks the attacker for the turn; The
// Masamune's "as long as equipped creature is attacking, it … must be
// blocked if able" rides its Equipment.
// "Enchanted creature gets +3/+3, must be blocked if able, and is goaded." (Predatory Impetus)
const MUST_BE_BLOCKED_ATTACHED=/\bas long as equipped creature is attacking, it has [^.\n]*?\bmust be blocked if able\b|^(?:equipped|enchanted) creature [^."\n]*?\bmust be blocked if able\b/im;
// EDHREC cluster 535 — and the creature's own printed line: "This creature
// must be blocked if able." (The Foretold Soldier, Maarika), Frodo Baggins
// while he is his controller's Ring-bearer, Enkira while she is equipped —
// while it keeps its abilities.
const printedMustBeBlocked=(state,attacker)=>{
 if(!/\bmust be blocked if able\b/i.test(attacker.rulesText||'')||hasLostAllAbilities(computeStatics(state),attacker))return 0;
 return String(attacker.rulesText||'').split('\n').map(line=>mustBeBlockedOf(line,attacker)).filter(Boolean).filter(must=>!must.when||
  (must.when==='ringBearer'?attacker.ringBearer?.controller===seatOfPermanent(state,attacker.instanceId)
   :allOf(state,'Battlefield').some(c=>!c.phasedOut&&c.attachedTo===attacker.instanceId&&/\bequipment\b/i.test(c.typeLine||'')))).length;
};
export const mustBeBlockedCount=(state,attacker)=>{
 if(!attacker)return 0;
 const attached=allOf(state,'Battlefield').filter(c=>!c.phasedOut&&c.attachedTo===attacker.instanceId&&MUST_BE_BLOCKED_ATTACHED.test(c.rulesText||'')).length;
 return (attacker.mustBeBlockedThisTurn?1:0)+attached+printedMustBeBlocked(state,attacker);
};
// EDHREC cluster 535 — "This creature can't block alone." / "… can't attack
// or block alone." (Loyal Pegasus, Mogg Flunkies, Craven Hulk): it may block
// only when another creature blocks this combat (CR 506.5) — one of this
// declaration's, or one another defending player has already declared.
export const cantBlockAlone=(card,map)=>!!card&&!hasLostAllAbilities(map,card)&&aloneRestrictionsOf(card).some(r=>r.block);
const blocksElsewhere=(state,defender)=>seatsOf(state).some(seat=>seat!==defender&&(state[zoneKey(seat,'Battlefield')]||[]).some(c=>c.blocking&&!c.phasedOut));
// The lone blocker of `plan` that can't block alone, or null.
const loneShyBlocker=(state,defender,plan,blockers,map)=>{
 const ids=[...new Set(plan.map(p=>p.blockerId))];
 if(ids.length!==1||blocksElsewhere(state,defender))return null;
 const card=blockers.find(c=>c.instanceId===ids[0]);
 return cantBlockAlone(card,map)?card:null;
};
const mustScore=(state,attackers,plan)=>attackers.reduce((n,a)=>n+(plan.some(p=>p.attackerId===a.instanceId)?mustBeBlockedCount(state,a):0),0);

// Search only required blockers. Optional blockers are needed only to finish
// a lone menace block; matching those helpers avoids enumerating whole boards.
// Stop as soon as every satisfiable individual requirement is obeyed.
const VISITS=500;
export const requiredBlockPlan=(state,defender)=>{
 const {blockers,attackers,legal,map}=blockingContext(state,defender);
 const {room}=blockRoomFor(state,defender,map);
 // CR 509.1c: no obligation to pay a blocking cost, including for a helper.
 if(blockTaxFor(state)>0)return {score:0,assignments:[]};
 const lures=new Map(attackers.map(a=>[a.instanceId,lureCount(state,a,map)]));
 const lure=a=>lures.get(a.instanceId)||0;
 // What blocking `a` with `card` obeys beyond the creature's own "must block": the attacker's lures and the turn's bind.
 const pull=(card,a)=>lure(a)+boundTo(card,a,state);
 // 0.101 — the attacker that asks for this creature is tried first: with a
 // lure among twenty attackers the first plan is then the best one, where
 // attacker order went through most of the others before it. Sorted here, once:
 // `complete` tells a creature still to be placed by its entry in this list.
 // An attacker that asks for more blockers than may block it (Hungering Hydra
 // given menace) can't be blocked at all, so nothing requires it to be.
 const blockable=attackers.filter(a=>minBlockersFor(a,map)<=maxBlockersFor(a,map));
 const eligible=blockers.map(card=>({card,targets:blockable.filter(a=>legal(card,a)).sort((a,b)=>pull(card,b)-pull(card,a))}));
 const required=eligible.filter(e=>e.targets.length&&(weight(e.card,map)||e.targets.some(a=>pull(e.card,a))))
  .sort((a,b)=>a.targets.length-b.targets.length||weight(b.card,map)-weight(a.card,map));
 const musts=new Map(attackers.map(a=>[a.instanceId,mustBeBlockedCount(state,a)]));
 const must=a=>musts.get(a.instanceId)||0;
 // EDHREC cluster 333 — what the attackers that must be blocked can add, at most.
 const mustUpper=attackers.filter(a=>must(a)&&eligible.some(e=>e.targets.includes(a))).reduce((n,a)=>n+must(a),0);
 const upper=required.reduce((n,e)=>n+weight(e.card,map)+Math.max(0,...e.targets.map(a=>pull(e.card,a))),0)+mustUpper;let best={score:0,assignments:[]};
 const complete=(plan,remaining=[])=>{
  const used=new Set(plan.map(p=>p.blockerId)),counts=new Map();
  for(const p of plan)counts.set(p.attackerId,(counts.get(p.attackerId)||0)+1);
  // 0.101 — more creatures than may block this attacker (Charging Rhino) is no
  // block at all: a requirement is obeyed only as far as the restrictions
  // allow (CR 509.1c), or no declaration would ever be accepted.
  if(attackers.some(a=>(counts.get(a.instanceId)||0)>maxBlockersFor(a,map)))return null;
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
 // EDHREC cluster 535 — a lone blocker that can't block alone takes a free
 // creature with it (any legal block within the caps); with none, that plan
 // is no plan — a requirement never forces an illegal block (CR 509.1c).
 const accompanied=result=>{
  const lone=loneShyBlocker(state,defender,result,blockers,map);
  if(!lone)return result;
  for(const e of eligible){
   if(e.card.instanceId===lone.instanceId)continue;
   for(const a of e.targets){
    const next=[...result,{blockerId:e.card.instanceId,attackerId:a.instanceId}];
    if(next.length>room||attackers.some(x=>menaceError(x,next.filter(p=>p.attackerId===x.instanceId).length,map)))continue;
    return next;
   }
  }
  return null;
 };
 // 0.101 — and no more than VISITS steps of it. Several lures beside menace can
 // ask for more than any plan can obey, so the search never met `upper` and
 // went through every plan: half a minute with twelve against twelve. The
 // best plan is among the first ones tried (the lures come first), and a
 // count, not a clock, keeps the answer the same on every machine.
 let visits=0;
 const visit=(index,plan,score)=>{
  if(best.score===upper||++visits>VISITS)return;
  // Even remaining required creatures cannot complete these menace blocks.
  // Prune here instead of exploring every subset of an impossible board.
  if(!complete(plan,required.slice(index)))return;
  if(index===required.length){const base=complete(plan);if(!base)return;const result=accompanied(extendMusts(base));if(!result)return;
   const total=result.reduce((n,p)=>{const card=blockers.find(c=>c.instanceId===p.blockerId);return n+weight(card,map)+pull(card,attackers.find(c=>c.instanceId===p.attackerId));},0)+mustScore(state,attackers,result);
   if(total>best.score)best={score:total,assignments:result};return;
  }
  const remaining=required.slice(index).reduce((n,e)=>n+weight(e.card,map)+Math.max(0,...e.targets.map(a=>pull(e.card,a))),0);
  if(score+remaining+mustUpper<=best.score)return;
  const {card,targets}=required[index];
  for(const attacker of targets)visit(index+1,[...plan,{blockerId:card.instanceId,attackerId:attacker.instanceId}],score+weight(card,map)+pull(card,attacker));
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
 {const lone=loneShyBlocker(state,defender,plan,blockers,map);if(lone)return `"${lone.name}" can't block alone.`;}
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
// 0.101 — the same requirements as numbers, for the built-in block choice
// (blockPlanner.js), so the plan it makes already obeys them. Before this a
// plan that missed one was thrown away whole for `requiredBlockPlan`'s, which
// satisfies the lure and lets everything else through. `requirements` is null
// when nothing on the table requires a block.
export const blockRequirementsFor=(state,defender)=>{
 const companyElsewhere=blocksElsewhere(state,defender),best=requiredBlockPlan(state,defender);
 if(!(best.score>0))return {companyElsewhere,requirements:null};
 const {blockers,attackers,map}=blockingContext(state,defender);
 const attacking=new Map(attackers.map(a=>[a.instanceId,{card:a,lure:lureCount(state,a,map),must:mustBeBlockedCount(state,a)}]));
 const weights=new Map(blockers.map(c=>[c.instanceId,{card:c,weight:weight(c,map)}]));
 return {companyElsewhere,requirements:{needed:best.score,assignments:best.assignments,
  pairPoints:(blockerId,attackerId)=>{const b=weights.get(blockerId),a=attacking.get(attackerId);return b&&a?b.weight+a.lure+boundTo(b.card,a.card,state):0;},
  mustPoints:attackerId=>attacking.get(attackerId)?.must||0,
  // What a requirement says about this one creature, for telling two alike apart.
  keyOf:id=>{const a=attacking.get(id);return a?[a.lure,a.must]:weights.get(id)?.weight||0;}}};
};
export const applyBlockPlan=(state,defender,plan)=>{
 const attackerKey=zoneKey(state.activePlayer,'Battlefield'),fieldKey=zoneKey(defender,'Battlefield');
 const aimed=new Set(attackersAimedAt(state,defender).map(c=>c.instanceId));
 return {...state,[fieldKey]:(state[fieldKey]||[]).map(c=>({...c,blocking:plan.find(p=>p.blockerId===c.instanceId)?.attackerId||null})),
  [attackerKey]:(state[attackerKey]||[]).map(c=>aimed.has(c.instanceId)?{...c,blockedBy:plan.filter(p=>p.attackerId===c.instanceId).map(p=>p.blockerId)}:c)};
};
