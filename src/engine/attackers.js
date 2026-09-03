// Declaring attackers — one turn-based action, not a click per creature.
//
// 0.7.20 ZC / CR 508.1. Until now the Swords button on a creature tapped it,
// charged its attack tax and fired its attack trigger THE MOMENT it was
// clicked, so a board of three attackers was three separate declarations with
// a trigger resolving (and a priority window opening) between each. Reported
// live: "A player should declare ALL of their attackers first before
// confirming, THEN attack triggers, chances to respond to attacks, etc."
//
// The rules: as the declare attackers step begins, the active player chooses
// every attacker at once and taps them all (508.1a–f); only then do "whenever
// … attacks" abilities trigger (508.2), and only then does anyone receive
// priority (508.3). Nothing can be cast or activated in the step before the
// declaration is made — which is why a Vehicle has to be crewed in the
// beginning of combat step (or a main phase) if it is going to attack.
//
// So a creature is first PROPOSED (`proposedAttack`, a visual mark and nothing
// else) and the set is then DECLARED here in one pass: legality, tax, tapping,
// the log line, the attack events in order, and `attackersDeclared` stamped on
// the state so the step knows its turn-based action has happened. The AI's
// executor and the player's handlers both call this, so the two paths cannot
// drift — before this the executor carried its own copy of the tax solve.
//
// Pure: reads `state`, returns a new one. React and the AI queue stay outside.

import { computeStatics, attackTaxFor, attackTaxSources, hasLostAllAbilities } from './statics';
import { mustAttackEachCombat } from '../services/triggers';
import {
  canDeclareAttacker, hasKeywordWithStatics, parseManaCost, solveManaPayment, MANA_COLORS
} from '../services/rules';
import { applyTapPlanSacrifices } from './mutations';
import { emitEvent } from './events';
import { isPlaneswalker } from './planeswalkers';
import { zoneKey, asSeat } from './seats';

// Any seat's keys (four-seat series, step 1D); an unknown side reads the AI's,
// the bias these helpers have always had.
const fieldKeyFor = (side) => zoneKey(asSeat(side, 'ai'), 'Battlefield');
const poolKeyFor = (side) => zoneKey(asSeat(side, 'ai'), 'ManaPool');
const opponentOf = (side) => side === 'player' ? 'ai' : 'player';

/**
 * The refusal shown to the player who tries to cast or activate in their own
 * declare attackers step before declaring. One string, used by every gate.
 */
export const DECLARE_FIRST_RULE =
  'Declare your attackers first — nobody receives priority in the declare attackers step until the declaration is made (CR 508.1). ' +
  'To crew a Vehicle or animate a land before attacking, act in the beginning of combat step: the game stops there when you control one, and a stop can be set in the priority settings.';

/** Creatures marked to attack but not yet declared. */
export const proposedAttackers = (state, side) =>
  (state?.[fieldKeyFor(side)] || []).filter(c => c.proposedAttack && !c.attacking);

/**
 * Mark or unmark one creature as a proposed attacker. No tap, no tax, no
 * trigger — those belong to `declareAttackers`. `walkerId` records what it
 * will attack when the defender controls a planeswalker (CR 508.1c).
 */
export const toggleProposedAttacker = (state, side, cardId, walkerId = undefined) => {
  const fieldKey = fieldKeyFor(side);
  const card = (state[fieldKey] || []).find(c => c.instanceId === cardId);
  if (!card) return state;
  const marking = !card.proposedAttack;
  const defenderField = state[fieldKeyFor(opponentOf(side))] || [];
  const walkerName = marking && walkerId
    ? defenderField.find(c => c.instanceId === walkerId)?.name || null
    : null;
  return {
    ...state,
    [fieldKey]: state[fieldKey].map(c => c.instanceId === cardId
      ? { ...c, proposedAttack: marking, proposedWalkerId: marking ? (walkerId || undefined) : undefined }
      : c),
    logHistory: [...state.logHistory,
      marking
        ? `Combat: ${side.toUpperCase()} marks "${card.name}" to attack${walkerName ? ` "${walkerName}"` : ''}.`
        : `Combat: ${side.toUpperCase()} unmarks "${card.name}".`]
  };
};

/** Drop every proposal on `side` without declaring anything. */
export const clearProposedAttackers = (state, side) => {
  const fieldKey = fieldKeyFor(side);
  if (!(state[fieldKey] || []).some(c => c.proposedAttack)) return state;
  return {
    ...state,
    [fieldKey]: state[fieldKey].map(c => c.proposedAttack
      ? { ...c, proposedAttack: false, proposedWalkerId: undefined } : c),
    logHistory: [...state.logHistory, `Combat: ${side.toUpperCase()} clears the marked attackers.`]
  };
};

/**
 * Every creature `side` could legally declare right now — the "attack with
 * everything" set. Statics count, so granted haste and a crewed Vehicle are
 * in and a granted defender is out.
 */
export const viableAttackers = (state, side, staticsMap = computeStatics(state)) =>
  (state?.[fieldKeyFor(side)] || []).filter(c => !c.attacking && canDeclareAttacker(c, staticsMap).ok);

/**
 * Declare `entries` ([{ cardId, walkerId }]) as attackers for `side`, as one
 * turn-based action. Returns { state, declared, refused, fired }:
 *
 *   declared — the cards now attacking, in declaration order
 *   refused  — [{ card, reason }] for entries that could not be declared
 *              (not a creature, tapped, summoning sick, defender, or an attack
 *              tax nobody can pay). Nothing is charged for a refused entry.
 *   fired    — registry-known cards whose attack triggers applied inline
 *              (callers toast these); stacked triggers ride on state.stack.
 *
 * The attack tax (Propaganda, Ghostly Prison) is solved per attacker, from
 * sources that are not themselves about to attack, non-creature sources
 * first; `solveCtxFor(state)` supplies the player's solver context (Treasure
 * self-sacrifice and the like), and the AI's default is the plain board.
 *
 * Attack events fire AFTER every attacker is marked and tapped, in order,
 * each carrying `batchIndex`/`batchSize` so a "whenever one or more creatures
 * attack" listener fires once for the whole declaration (events.js).
 *
 * `sandbox` skips legality and the tax, as the old per-card path did.
 */
export const declareAttackers = (state, side, entries, { tokensData = {}, solveCtxFor = null, sandbox = false } = {}) => {
  const fieldKey = fieldKeyFor(side);
  const poolKey = poolKeyFor(side);
  const defender = opponentOf(side);
  const label = side.toUpperCase();
  const statics = computeStatics(state);
  const defenderField = state[fieldKeyFor(defender)] || [];
  const wanted = [];
  const seen = new Set();
  (entries || []).forEach(e => {
    if (!e || !e.cardId || seen.has(e.cardId)) return;
    seen.add(e.cardId);
    wanted.push(e);
  });
  // 0.8.0 S11 — "attacks each combat if able" (CR 508.1d): an able creature
  // with that text is part of the declaration whether or not it was named,
  // for either seat. Not in sandbox, and not once it has lost its abilities.
  const compelled = sandbox ? [] : (state[fieldKey] || []).filter(c =>
    !c.attacking && !seen.has(c.instanceId) && mustAttackEachCombat(c) &&
    !hasLostAllAbilities(statics, c) && canDeclareAttacker(c, statics).ok);
  compelled.forEach(c => { seen.add(c.instanceId); wanted.push({ cardId: c.instanceId }); });

  // Proposals are consumed whether or not they were in `entries`: the
  // declaration is the whole answer for this combat.
  let field = (state[fieldKey] || []).map(c => c.proposedAttack
    ? { ...c, proposedAttack: false, proposedWalkerId: undefined } : c);
  let pool = state[poolKey] || {};
  let working = { ...state, [fieldKey]: field };
  const logs = [];
  const declared = [];
  const refused = [];

  const tax = sandbox ? 0 : attackTaxFor(state, defender);
  const taxNames = tax > 0
    ? attackTaxSources(state, defender).map(c => `"${c.name}"`).join(', ')
    : '';
  const attackerIds = new Set(wanted.map(e => e.cardId));

  wanted.forEach(({ cardId, walkerId }) => {
    const card = field.find(c => c.instanceId === cardId);
    if (!card || card.attacking) return;
    if (!sandbox) {
      const legality = canDeclareAttacker(card, statics);
      if (!legality.ok) {
        refused.push({ card, reason: legality.reason });
        return;
      }
    }

    if (tax > 0) {
      const cost = parseManaCost(`{${tax}}`);
      // The attackers themselves are about to tap; none may pay for its own
      // or a sibling's attack, the same reasoning manaSourcesFor applies.
      const sources = field.filter(c => !attackerIds.has(c.instanceId));
      const ctx = solveCtxFor
        ? solveCtxFor({ ...working, [fieldKey]: field, [poolKey]: pool })
        : { battlefield: field, staticsMap: statics };
      // Non-creature sources first: the solver is indifferent between a
      // Forest and a mana dork, but tapping the dork silently removes a
      // blocker for the crack-back. Falls back to everything.
      const nonCreature = sources.filter(c => !/creature/i.test(c.typeLine || ''));
      let payment = solveManaPayment(cost, pool, nonCreature, 0, ctx);
      if (!payment.ok) payment = solveManaPayment(cost, pool, sources, 0, ctx);
      if (!payment.ok) {
        refused.push({ card, reason: `"${card.name}" can't attack — ${taxNames} taxes each attacker {${tax}}, and ${label} can't pay it.` });
        return;
      }
      // Mana is conserved (rule 6a): sources tapped, pool debited by
      // poolSpend, leftover returned — both halves of the solver's answer.
      const tappedIds = new Set((payment.tapPlan || []).map(t => t.instanceId));
      field = field.map(c => tappedIds.has(c.instanceId) ? { ...c, tapped: true, floatingFrom: undefined } : c);
      const nextPool = { ...pool };
      MANA_COLORS.forEach(color => {
        nextPool[color] = Math.max(0, (nextPool[color] || 0) - (payment.poolSpend?.[color] || 0)) + (payment.leftover?.[color] || 0);
      });
      pool = nextPool;
      logs.push((payment.tapPlan || []).length > 0
        ? `[Attack tax] ${label} taps ${payment.tapPlan.map(t => `"${t.name}"`).join(', ')} to attack with "${card.name}".`
        : `[Attack tax] ${label} pays {${tax}} to attack with "${card.name}".`);
      // A stamped Treasure in the plan is consumed here, the 0.7.3-review
      // applier discipline: a solve that may sacrifice must be followed by the
      // sacrifice, or the tax is free every combat.
      working = applyTapPlanSacrifices(
        { ...working, [fieldKey]: field, [poolKey]: pool, logHistory: [] },
        payment.tapPlan, side, { tokensData });
      logs.push(...(working.logHistory || []));
      field = working[fieldKey];
      pool = working[poolKey];
    }

    const walker = walkerId
      ? defenderField.find(c => c.instanceId === walkerId && isPlaneswalker(c)) || null
      : null;
    // Vigilance through statics: the creature an Equipment just granted it
    // to stays untapped too.
    const vigilance = hasKeywordWithStatics(card, 'vigilance', statics);
    field = field.map(c => c.instanceId === cardId
      ? {
        ...c,
        attacking: true,
        attackingWalkerId: walker ? walker.instanceId : undefined,
        tapped: vigilance ? c.tapped : true,
        blocking: null,
        blockedBy: [],
        proposedAttack: false,
        proposedWalkerId: undefined
      }
      : c);
    declared.push({ card: field.find(c => c.instanceId === cardId), walker });
  });

  refused.forEach(r => logs.push(`Combat: ${r.reason}`));
  logs.push(declared.length > 0
    ? `Combat: ${label} declares attackers: ${declared.map(d =>
      `"${d.card.name}"${d.walker ? ` → attacking "${d.walker.name}"` : ''}`).join(', ')}.`
    : `Combat: ${label} declares no attackers.`);

  let next = {
    ...working,
    [fieldKey]: field,
    [poolKey]: pool,
    attackersDeclared: true,
    logHistory: [...(state.logHistory || []), ...logs]
  };

  // CR 508.2 — the triggers, after the whole declaration and in its order.
  const fired = [];
  declared.forEach(({ card }, i) => {
    const attacker = (next[fieldKey] || []).find(c => c.instanceId === card.instanceId);
    if (!attacker) return;
    const res = emitEvent(next,
      { type: 'attack', controller: side, subject: attacker, batchIndex: i, batchSize: declared.length },
      { tokensData });
    next = res.state;
    fired.push(...res.fired);
  });

  return { state: next, declared: declared.map(d => d.card), refused, fired };
};
