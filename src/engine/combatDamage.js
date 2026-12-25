import {noteCreatureDamage} from './damageLedger';
import { emptyManaAtBoundary } from './manaPool';
import { manaRetentionFor } from './manaRetention';
import {observeGraveyardArrivals} from './graveyardArrivals';
import { turnOrdinal } from './phases';
// Damage, triggers and state-based actions for one combat damage step.
// Keeping this outside React lets the same path resume after first strike.
import { resolveCombatDamage } from '../services/combatResolve';
import { emitDamageEvents } from './damageEvents';
import { emitEvent, emitPermanentLeft, asOneDeparture, orderSimultaneousTriggers } from './events';
import { runStateBasedActions } from './sba';
import { allOf, seatsOf, zoneKey,liveSeats,seatIsHuman,findPermanent } from './seats';
import { beginStepPriority } from './priority';
import { hasOpenRequest } from './requests';
import { finishBlockDeclarations } from './combatDeclarations';
import {computeStatics,effectiveStats} from './statics';
import {isLifeLocked} from './playerProtection';
import {getStats,hasKeywordWithStatics} from '../services/rules';
import {effectiveTypeLine} from './replacements';
// EDHREC cluster 399 — the keywords a combat batch trigger may ask its attackers for.
const BATCH_KEYWORDS = ['trample', 'flying', 'deathtouch', 'lifelink', 'menace', 'haste', 'vigilance', 'first strike', 'double strike', 'changeling'];
import {validDamageAssignments,lethalAssignment} from './combatDistribution';
import {combatHasFirstStrike,strikesInCombatStep} from '../services/combat';
import {registerResumer} from './resumers';
import {defenderOf} from './attackers';
import {applyMutations} from './mutations';
import {toMutations} from './abilities';
import {propagateBandBlocks} from './banding';
import {combatHitFacts} from './prowl';
import {oneShieldCounterEach} from './shieldCounters';
import {preventionRewardMutations,preventedEventsOf,consumedShieldsOf,isShieldSpend,spendShields} from './preventionRewards';

registerResumer('combatPreventionOrder',(request,ctx)=>({decide:()=>0,settle:(state,answers)=>{
  const {options,choice}=request.payload,selected=choice.effects[answers.at(-1)?.answer];
  if(!selected)return state;
  const choices=[...(options.damageReplacementChoices||[]).filter(c=>JSON.stringify(c.eventKey)!==JSON.stringify(choice.eventKey)),
    {eventKey:choice.eventKey,order:[...choice.order,selected.id]}];
  return resolveCombatDamageStep(state,{...options,damageReplacementChoices:choices},ctx);
}}));

registerResumer('combatAssignment',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>{
  const {options,cardId}=request.payload;
  return resolveCombatDamageStep(state,{...options,assignmentChoices:[...(options.assignmentChoices||[]),
    {cardId,assignAsUnblocked:answers.at(-1)?.answer===0}]},ctx);
}}));
registerResumer('combatDistribution',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>
  resolveCombatDamageStep(state,{...request.payload.options,damageAssignments:answers.at(-1)?.answer},ctx)
}));

const assignmentOptions=(state,options,continuation)=>{
  const statics=computeStatics(state);
  const attackers=liveSeats(state).flatMap(controller=>(state[zoneKey(controller,'Battlefield')]||[])
    .filter(card=>card.attacking&&!card.phasedOut&&defenderOf(state,card,controller))
    .map(card=>({card,controller})));
  const blockerIds=new Set(attackers.flatMap(({card})=>card.blockedBy||[]));
  const participants=[...attackers.map(({card})=>card),...allOf(state,'Battlefield').filter(c=>blockerIds.has(c.instanceId)&&!c.phasedOut)];
  const step=continuation?.step||(combatHasFirstStrike(participants,statics)?'first':'normal');
  const eligible=attackers.filter(({card})=>card.blockedBy?.length&&statics.get(card.instanceId)?.assignAsUnblocked&&
    getStats(card,statics.get(card.instanceId)).power>0&&strikesInCombatStep(card,step,statics,continuation?.firstStrikeIds));
  const choices=[...(options.assignmentChoices||[])];
  for(const {card,controller} of eligible){
    if(choices.some(c=>c.cardId===card.instanceId))continue;
    if(seatIsHuman(state,controller))return {request:{type:'resolutionChoice',kind:'options',
      labels:['Assign all damage as though unblocked','Assign damage normally'],controller,who:controller,audience:controller,
      sourceCardName:card.name,choiceLabel:'combat damage assignment',resumeKey:'combatAssignment',remainingSeats:[],answers:[],
      payload:{stage:'combatAssignment',cardId:card.instanceId,index:choices.length,options:{...options,assignmentChoices:choices}}}};
    choices.push({cardId:card.instanceId,assignAsUnblocked:true});
  }
  const assignAsUnblocked=eligible.filter(({card})=>choices.some(c=>c.cardId===card.instanceId&&c.assignAsUnblocked)).map(({card})=>card.instanceId);
  // EDHREC cluster 121 — banding moves who divides: an attacker blocked by a
  // creature with banding has its damage divided by the DEFENDING player, and
  // a blocker of a band has its damage divided by the band's controller.
  const bandingBlockersOf=(card,defender)=>(state[zoneKey(defender,'Battlefield')]||[]).filter(c=>card.blockedBy?.includes(c.instanceId)&&!c.phasedOut&&!(c.regeneratedThisTurn&&!c.blocking));
  const bandingBlocked=({card,controller})=>bandingBlockersOf(card,defenderOf(state,card,controller)).some(c=>hasKeywordWithStatics(c,'banding',statics));
  const rowFor=({card,controller},chooser)=>{
    const defender=defenderOf(state,card,controller),power=Math.max(0,getStats(card,statics.get(card.instanceId)).power);
    const trample=hasKeywordWithStatics(card,'trample',statics),deathtouch=hasKeywordWithStatics(card,'deathtouch',statics);
    const blockers=bandingBlockersOf(card,defender)
      .map(c=>({card:c,lethal:lethalAssignment(getStats(c,statics.get(c.instanceId)).toughness,c.damageMarked||0,deathtouch)}));
    // EDHREC cluster 544 — a battle it attacks may sit on any battlefield.
    const walker=card.attackingWalkerId?findPermanent(state,card.attackingWalkerId)?.card:null;
    return {attacker:card,controller:chooser,defender,defenderName:walker?.name||defender.toUpperCase(),power,trample,blockers,
      ...(chooser!==controller?{note:'Banding: you divide this attacking creature’s damage among your blockers.',protective:true}:{})};
  };
  const rows=[...attackers.filter(({card,controller})=>seatIsHuman(state,controller)&&!assignAsUnblocked.includes(card.instanceId)&&
    !bandingBlocked({card,controller})&&strikesInCombatStep(card,step,statics,continuation?.firstStrikeIds)).map(entry=>rowFor(entry,entry.controller)),
    ...attackers.filter(({card,controller})=>{const defender=defenderOf(state,card,controller);return defender&&seatIsHuman(state,defender)&&
      !assignAsUnblocked.includes(card.instanceId)&&bandingBlocked({card,controller})&&strikesInCombatStep(card,step,statics,continuation?.firstStrikeIds);})
      .map(entry=>rowFor(entry,defenderOf(state,entry.card,entry.controller)))
  ].filter(row=>row.power>0&&row.blockers.length>0&&(row.blockers.length>1||
    (row.trample&&row.power>row.blockers.reduce((n,b)=>n+b.lethal,0))));
  // …and each blocker of a human's band: its damage among the members.
  const bandBlockers=new Map();
  attackers.filter(({card,controller})=>seatIsHuman(state,controller)&&card.bandId).forEach(({card,controller})=>
    (card.blockedBy||[]).forEach(id=>bandBlockers.set(id,{controller,members:[...(bandBlockers.get(id)?.members||[]),card]})));
  for(const [blockerId,{controller,members}] of bandBlockers){
    if(members.length<2)continue;
    const blocker=allOf(state,'Battlefield').find(c=>c.instanceId===blockerId&&!c.phasedOut);
    if(!blocker||!strikesInCombatStep(blocker,step,statics,continuation?.firstStrikeIds))continue;
    const power=Math.max(0,getStats(blocker,statics.get(blocker.instanceId)).power);
    if(power<=0)continue;
    const deathtouch=hasKeywordWithStatics(blocker,'deathtouch',statics);
    rows.push({attacker:blocker,controller,defender:controller,defenderName:controller.toUpperCase(),power,trample:false,
      blockers:members.map(c=>({card:c,lethal:lethalAssignment(getStats(c,statics.get(c.instanceId)).toughness,c.damageMarked||0,deathtouch)})),
      note:'Banding: you divide this blocking creature’s damage among your band.',protective:true});
  }
  if(rows.length&&!validDamageAssignments(rows,options.damageAssignments)){
    const controller=rows[0].controller;
    return {request:{type:'resolutionChoice',kind:'damage',controller,who:controller,audience:controller,
      sourceCardName:'Combat damage',assignments:rows,resumeKey:'combatDistribution',remainingSeats:[],answers:[],
      payload:{stage:'combatDistribution',index:step,options:{...options,assignmentChoices:choices}}}};
  }
  return {assignAsUnblocked};
};

export const applyCombatDamageBatch = (batch, ctx = {}) => {
  // EDHREC cluster 525 — what this step's damage spent of a "prevent the next
  // N" shield (Eiganjo Castle) is no payoff: spent from the state, the step
  // goes on as any other.
  if(batch.preventionRewards?.some(isShieldSpend))batch={...batch,state:{...batch.state,combatPreventionEffects:spendShields(batch.state.combatPreventionEffects,batch.preventionRewards)},
    preventionRewards:batch.preventionRewards.filter(reward=>!isShieldSpend(reward))};
  if(batch.preventionRewards?.length){
    const deferred={...ctx,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true};
    // Damage has happened, but lethal creatures remain until the prevention
    // payoff enters. Token replacements may ask a question before SBAs.
    let observed=applyCombatDamageBatch({...batch,preventionRewards:[]},deferred);
    const tokens=batch.preventionRewards.filter(reward=>reward.token).flatMap(reward=>toMutations({effects:[{...reward.token,amount:reward.amount}]},
      {state:observed,controller:reward.controller,sourceCard:{name:reward.source}}));
    // EDHREC cluster 279 — the other payoffs (engine/preventionRewards.js),
    // the one-shot shields they use up, and the prevented-damage events.
    const consumed=consumedShieldsOf(batch.preventionRewards);
    if(consumed.length)observed={...observed,combatPreventionEffects:(observed.combatPreventionEffects||[]).filter(e=>!consumed.includes(e.id))};
    const payoffs=oneShieldCounterEach(batch.preventionRewards).filter(reward=>reward.reward).flatMap(reward=>preventionRewardMutations(observed,reward));
    for(const ev of preventedEventsOf(batch.preventionRewards))observed=emitEvent(observed,{type:'damagePrevented',controller:ev.seat,payload:{amount:ev.amount}},deferred).state;
    return applyMutations(observed,[...tokens,...payoffs,{type:'FINISH_COMBAT_PREVENTION'}],observed.activePlayer,deferred);
  }
  const { tokensData } = ctx;
  // EDHREC cluster 246 — each hit also says who controlled the source and
  // what it was as it dealt the damage (prowl's creature types, freerunning's
  // Assassin or commander).
  const hitStatics=batch.playerDamageByAttacker.some(hit=>hit.amount>0)?computeStatics(batch.beforeBattlefieldState||batch.state):null;
  const recorded={...batch.state,combatPlayerDamageThisTurn:[...(batch.state.combatPlayerDamageThisTurn||[]),
    ...batch.playerDamageByAttacker.filter(hit=>hit.amount>0).map(({attacker,attackerSeat,defenderSeat,amount})=>({sourceId:attacker.instanceId,enteredAt:attacker.enteredAt,defender:defenderSeat,amount,
      ...combatHitFacts(attacker,attackerSeat,hitStatics)}))]};
  // EDHREC cluster 546 — and which creature dealt damage to which (engine/damageLedger.js).
  { const noted=noteCreatureDamage(recorded.creatureDamageThisTurn,batch.damageHits); if(noted!==recorded.creatureDamageThisTurn)recorded.creatureDamageThisTurn=noted; }
  let next = emitDamageEvents(observeGraveyardArrivals(batch.beforeBattlefieldState||batch.state,recorded), batch.damageHits, { ...ctx,tokensData, beforeBattlefieldState:batch.beforeBattlefieldState,eventBattlefieldState:batch.beforeBattlefieldState });
  // All damage in this step happens together, causing one life-loss event
  // for each player. Separate first-strike and regular steps stay separate.
  const losses = new Map();
  // EDHREC — the ledger's figure when it carries one (Bloodletter's doubling
  // makes the life lost differ from the damage dealt); the hits otherwise.
  if (batch.lifeLossBySeat) {
    for (const [side, amount] of Object.entries(batch.lifeLossBySeat)) if (amount > 0) losses.set(side, amount);
  } else {
    for (const hit of batch.damageHits || []) if (hit.targetKind === 'player' && hit.amount > 0 && !isLifeLocked(batch.beforeBattlefieldState||recorded,hit.targetSide)) {
      losses.set(hit.targetSide, (losses.get(hit.targetSide) || 0) + hit.amount);
    }
  }
  for (const [side, amount] of losses) next = emitEvent(next, {
    type: 'lifeLost', controller: side, payload: { lifeLost: amount, affectedPlayer: side }
  }, ctx).state;
  // EDHREC — the third life writer: this step's lifelink, one gain event per
  // seat that actually gained (the ledger has already applied the
  // prohibition, the doubling and the lock), beside the loss events above.
  for (const [side, amount] of Object.entries(batch.lifeGainBySeat || {})) if (amount > 0) next = emitEvent(next, {
    type: 'lifeGained', controller: side, payload: { lifeGained: amount, affectedPlayer: side }
  }, ctx).state;
  // 0.7.6 V2 — state-based actions run AFTER the casualty events below,
  // not here. Every other death site in the engine emits first and sweeps
  // second (sba.js, and all three MOVE_CARD/damage/wipe appliers); combat
  // was the one outlier, and the sweep it ran early DETACHES equipment —
  // so by the time `dies` fired, Skullclamp had already lost the
  // attachedTo that says whose death it watches. A leaves-the-battlefield
  // trigger looks back at the board as it was (CR 603.10a), which is
  // exactly what emitting first restores. Without this, V2a's host arm
  // would turn Skullclamp's over-fire into permanent silence.

  // "Deals combat damage to a player" triggers (e.g. Lathril's Elf Warriors).
  // Registry-known cards resolve immediately; unknown cards with matching
  // oracle text push a generic trigger onto the stack for the enactor.
  // The payload names the DEFENDER (2C): what Kotis, Fiend of the Shadows,
  // Myr Battlesphere and the "defending player" scopes read in a pod.
  batch.playerDamageByAttacker.forEach(({ attackerSeat, defenderSeat, attacker, amount }) => {
    // Unified event bus: registry-known → scripted mutations + toast;
    // oracle-matched unknown → generic stack trigger for the enactor
    const res = emitEvent(next, {
      type: 'combatDamageToPlayer', controller: attackerSeat, subject: attacker,
      payload: { damage: amount, defender: defenderSeat }
    }, { ...ctx,tokensData,eventBattlefieldState:batch.beforeBattlefieldState });
    next = res.state;
    res.fired.forEach(n => ctx.onTrigger?.(`Combat damage: "${n}" trigger resolves.`));
  });

  // 0.6.2 audit — the BATCH trigger: "whenever ONE OR MORE creatures you
  // control deal combat damage to a player" (Grim Hireling, Grazilaxx).
  // Fired once per pair that connected, after the per-attacker loop above,
  // because that loop fires per creature and no number of those makes one
  // batch trigger. Three attackers connecting is one Treasure pair, not
  // three.
  batch.batches.forEach(({ attackerSeat, defenderSeat }) => {
    // The damage event occurs before lethal creatures leave. An observer
    // dying in this same damage step still sees its creatures connect.
    // EDHREC cluster 210 — the attackers that connected, for a qualified
    // batch trigger ("one or more face-down creatures you control", Yarus).
    // EDHREC cluster 301 — with each one's power as it dealt the damage (Tifa's "power 7 or greater").
    const powerState = batch.beforeBattlefieldState || batch.state;
    // EDHREC cluster 399 — and each one's combat keywords ("… with trample",
    // Quartzwood Crasher), and the damage they dealt that player together.
    const keywordMap = computeStatics(powerState);
    const hits = batch.playerDamageByAttacker.filter(p => p.attackerSeat === attackerSeat && p.defenderSeat === defenderSeat);
    // … and its types as it dealt it, one it was given or a changeling's all of them (CR 702.73a).
    const attackers = hits.map(p => ({ ...p.attacker, combatPower: effectiveStats(powerState, p.attacker).power, combatTypeLine: effectiveTypeLine(p.attacker, keywordMap),
      combatKeywords: BATCH_KEYWORDS.filter(k => hasKeywordWithStatics(p.attacker, k, keywordMap)), combatDamage: Math.max(0, Number(p.amount) || 0) }));
    const amount = hits.reduce((n, p) => n + Math.max(0, Number(p.amount) || 0), 0);
    const res = emitEvent(next, { type: 'combatDamageBatch', controller: attackerSeat, defender: defenderSeat, payload: { defender: defenderSeat, attackers, amount } },
      { ...ctx,tokensData, eventBattlefieldState:batch.beforeBattlefieldState });
    next = res.state;
    res.fired.forEach(n => ctx.onTrigger?.(`Combat damage: "${n}" trigger resolves.`));
    // EDHREC cluster 558 — and the same batch heard by the player it hit (Norn's Decree).
    const hit = emitEvent(next, { type: 'combatDamagedYou', controller: attackerSeat, defender: defenderSeat, payload: { defender: defenderSeat, amount } },
      { ...ctx,tokensData, eventBattlefieldState:batch.beforeBattlefieldState });
    next = hit.state;
    hit.fired.forEach(n => ctx.onTrigger?.(`Combat damage: "${n}" trigger resolves.`));
  });
  // EDHREC cluster 386 — "… deal combat damage to one or more players"
  // (Contaminant Grafter): once per attacking seat, however many players its
  // creatures connected with.
  [...new Set(batch.batches.map(b => b.attackerSeat))].forEach(attackerSeat => {
    const powerState = batch.beforeBattlefieldState || batch.state;
    const hits = batch.playerDamageByAttacker.filter(p => p.attackerSeat === attackerSeat);
    const attackers = hits.map(p => ({ ...p.attacker, combatPower: effectiveStats(powerState, p.attacker).power }));
    const res = emitEvent(next, { type: 'combatDamageBatchAll', controller: attackerSeat, payload: { defenders: [...new Set(hits.map(p => p.defenderSeat))], attackers } },
      { ...ctx, tokensData, eventBattlefieldState: batch.beforeBattlefieldState });
    next = res.state;
    res.fired.forEach(n => ctx.onTrigger?.(`Combat damage: "${n}" trigger resolves.`));
  });

  // 'dies' events for every combat casualty (Blood Artist-class observers,
  // "when ~ dies" self-triggers) — after the post-combat board settles.
  //
  // 0.7.6 V2 review — every casualty in one combat dies SIMULTANEOUSLY,
  // and a leaves-the-battlefield trigger looks back at the board as it
  // was (CR 603.10a). Emitting first is not enough on its own: the first
  // casualty whose trigger applies mutations re-enters applyMutations,
  // which ends in runStateBasedActions, whose orphan sweep DETACHES the
  // equipment — so whether Skullclamp saw its own host die came down to
  // which casualty happened to be processed first. The attachment map is
  // snapshotted before the loop and restored before each emission, so
  // every casualty's triggers read the same pre-combat bindings.
  const attachSnapshot = new Map();
  allOf(next, 'Battlefield').forEach(c => {
    if (c.attachedTo) attachSnapshot.set(c.instanceId, { attachedTo: c.attachedTo, attachedToName: c.attachedToName });
  });
  const restoreAttachments = (st) => {
    if (attachSnapshot.size === 0) return st;
    const patch = (field) => (field || []).map(c => {
      const snap = attachSnapshot.get(c.instanceId);
      return (snap && !c.attachedTo) ? { ...c, ...snap } : c;
    });
    const out = { ...st };
    seatsOf(st).forEach(seat => { out[zoneKey(seat, 'Battlefield')] = patch(st[zoneKey(seat, 'Battlefield')]); });
    return out;
  };
  next = asOneDeparture(next, { ...ctx, tokensData }, open => { next = open; batch.casualties.forEach(({ card: dead, seat, toGraveyard=true }) => {
    // 0.6.6 L2 — through the one departure funnel: a combat casualty left the
    // battlefield as well as died, and both halves have the same six sites.
    const res = emitPermanentLeft(restoreAttachments(next), dead, seat, { ...ctx,tokensData, beforeBattlefieldState: batch.beforeBattlefieldState || batch.state },{toGraveyard});
    next = res.state;
    res.fired.forEach(n => ctx.onTrigger?.(`Death trigger: "${n}" resolves.`));
  }); return next; });

  // 0.7.6 V2 — NOW the board settles: state-based actions (which subsume
  // the aura/equipment sweep and loop to a fixed point) run once the
  // casualties' triggers have seen the board they died on.
  const ordered=orderSimultaneousTriggers(next, batch.beforeBattlefieldState?.stack || batch.state.stack);
  return ctx.deferStateBasedActions?ordered:runStateBasedActions(ordered);
};

export const resolveCombatDamageStep = (state, options = {}, ctx = {}) => {
  if (state.combatDamageComplete || state.stack?.length || hasOpenRequest(state)) return state;
  state = finishBlockDeclarations(state, ctx);
  if (state.stack?.length || hasOpenRequest(state)) return state;
  // EDHREC cluster 121 — a band is blocked as a group however its blocks were
  // reached (a loaded board, a step walked past the declarations): idempotent.
  if (!state.pendingCombatDamage) state = propagateBandBlocks(state);
  const continuation = state.pendingCombatDamage || null;
  const assignment=assignmentOptions(state,options,continuation);
  if(assignment.request)return {...state,pendingResolutionChoice:assignment.request};
  // EDHREC cluster 146 (review) — the step between the two damage steps keeps a seat's retained mana too.
  if(continuation){state={...state};for(const side of seatsOf(state))state[zoneKey(side,'ManaPool')]=emptyManaAtBoundary(state[zoneKey(side,'ManaPool')],turnOrdinal(state),manaRetentionFor(state,side),'combatDamage');}
  // Damage persists until cleanup, including damage dealt before combat and
  // changes made in the priority window between the two damage steps.
  const priorMarked = allOf(state, 'Battlefield').filter(c => c.damageMarked > 0 || c.damageDeathtouch)
    .map(c => ({ instanceId: c.instanceId, total: c.damageMarked||0, deathtouch: !!c.damageDeathtouch }));
  const hasReward=state.combatPreventionEffects?.some(effect=>effect.rewardToken);
  const res = resolveCombatDamage(state, { ...options, ...continuation,assignAsUnblocked:assignment.assignAsUnblocked, priorMarked, separateSteps: true, preserveCombat: true,deferCasualties:hasReward });
  const batch = res.steps[0];
  if(batch.replacementChoices?.length){
    const choice=batch.replacementChoices[0];
    return {...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',controller:choice.controller,who:choice.controller,audience:choice.controller,
      sourceCardName:choice.sourceName,choiceLabel:`Choose which effect applies next to ${choice.amount} combat damage`,labels:choice.effects.map(e=>e.label),
      min:1,max:1,resumeKey:'combatPreventionOrder',remainingSeats:[],answers:[],payload:{options,choice}}};
  }
  const marks = new Map();
  for (const pair of batch.pairs) for (const mark of pair.combat.marked || []) {
    const old = marks.get(mark.instanceId);
    if (!old || mark.total > old.total) marks.set(mark.instanceId, mark);
  }
  const markedState = { ...batch.state };
  for (const seat of seatsOf(markedState)) markedState[zoneKey(seat, 'Battlefield')] =
    (markedState[zoneKey(seat, 'Battlefield')] || []).map(c => {
      const mark = marks.get(c.instanceId);
      return mark ? { ...c, damageMarked: mark.total, damageDeathtouch: mark.deathtouch } : c;
    });
  const next = applyCombatDamageBatch({ ...batch, state:{...markedState,
    combatDamageComplete:!res.next,pendingCombatDamage:res.next?{...res.next}:null} }, ctx);
  if(hasOpenRequest(next))return next;
  return beginStepPriority({ ...next,
    combatDamageComplete: !res.next,
    pendingCombatDamage: res.next ? { ...res.next } : null
  });
};
