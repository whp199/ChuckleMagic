import { payManaPool, applyManaTapPlan } from './manaPool';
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
// THE DEFENDING PLAYER IS STORED (four-seat series, step 2C; plan §6.1–§6.2).
// Each attacking creature attacks ONE player or planeswalker, chosen as it is
// declared (CR 508.1b; Commander's attack-multiple-players option, 903.2), and
// the choice is recorded on the creature as `attackingPlayer` (beside the
// existing `attackingWalkerId`). `defenderOf` is the ONLY reader of that
// stamp: an unstamped attacker — every two-seat save, scenario and capture
// made before this — resolves to the sole live opponent, so nothing stored
// needs a migration. `attackersAimedAt(state, seat)` is what a defender's
// blockers window, the priority loop and the damage step ask.
//
// The attack tax is charged PER DEFENDER GROUP (CR 508.1c is per creature,
// and Propaganda taxes creatures attacking ITS controller): the declaration
// solves `attackTaxFor(state, defender)` once per distinct defender and
// charges that group's attackers only. At two seats there is one group and
// the solve is what it always was.
//
// Pure: reads `state`, returns a new one. React and the AI queue stay outside.

import { computeStatics, attackTaxFor, attackTaxSources, hasLostAllAbilities, effectiveStats } from './statics';
import { mustAttackEachCombat, othersMustAttackTypeOf } from '../services/triggers';
import {
  canDeclareAttacker, hasKeywordWithStatics, parseManaCost, solveManaPayment, normalizeCounters
} from '../services/rules';
import { applyTapPlanSacrifices, applyMutations } from './mutations';
import { isModified } from './modified';
import { countedNames } from './countedLines';
import { ownerOf } from './ownership';
import { effectiveTypeLine } from './replacements';
import { cantAttackItsOwner } from './selfRestrictions';
import { emitEvent,stackPendingTappedTriggers } from './events';
import {attackTapRecords,queueTappedTriggers} from './tappedTriggers';
import { isPlaneswalker } from './planeswalkers';
import { isBattle, attackableBattles, battleAttackTarget, protectorOf } from './battles';
import { turnOrdinal } from './phases';
import { creatureTypeNames } from './creatureTypeEffects';
import { chooseOpponent } from './threat';
import { goadersOf } from './goad';
import {attackRequirementsFor} from './attackRequirements';
import { bandProblem } from './banding';
import { liveAttackLimits, attackLimitError } from './combatLimits';
import { aloneRestrictionsOf } from './combatLimitShape';
import {
  zoneKey, asSeat, isSeatId, seatOf, seatIsAi, isEliminated, opponentsOf, liveSeats,
  defaultDefender, nextSeatAfter, findPermanent, seatOfPermanent, labelFor, allOf
} from './seats';

// Any seat's keys (four-seat series, step 1D); an unknown side reads the AI's,
// the bias these helpers have always had.
const fieldKeyFor = (side) => zoneKey(asSeat(side, 'ai'), 'Battlefield');
const poolKeyFor = (side) => zoneKey(asSeat(side, 'ai'), 'ManaPool');

/**
 * The refusal shown to the player who tries to cast or activate in their own
 * declare attackers step before declaring. One string, used by every gate.
 */

// EDHREC cluster 149 — "This creature can only attack alone." (Master of
// Cruelties); a creature that has lost its abilities has lost this too.
const ATTACK_ALONE_LINE = /^(?:this creature|~) can only attack alone\.?$/i;
export const attacksOnlyAlone = (card, statics = null) => !hasLostAllAbilities(statics, card) &&
  String(card?.rulesText || '').split('\n').some(line => ATTACK_ALONE_LINE.test(line.replace(/\([^)]*\)/g, '').trim()));

// EDHREC cluster 535 — "This creature can't attack alone." / "… can't attack
// or block alone." (Loyal Pegasus, Mogg Flunkies, Bonded Construct): it may
// attack only when another creature attacks in the same combat (CR 506.5).
export const cantAttackAlone = (card, statics = null) => !!card && !hasLostAllAbilities(statics, card) && aloneRestrictionsOf(card).some(r => r.attack);

export const DECLARE_FIRST_RULE =
  'Declare your attackers first — nobody receives priority in the declare attackers step until the declaration is made (CR 508.1). ' +
  'To crew a Vehicle or animate a land before attacking, act in the beginning of combat step: the game stops there when you control one, and a stop can be set in the priority settings.';

// ---------------------------------------------------------------------------
// Whom a creature attacks
// ---------------------------------------------------------------------------

/**
 * Can `card` attack `seat` at all? (CR 508.1c — restrictions per defender.)
 *
 * Restrictions live here; goad's requirements are compared separately by
 * attackOptionsFor. Goad can require attacking its own goader when no other
 * player can be attacked, so it must never become an absolute restriction.
 */
export const canAttackSeat = (card, seat, statics = null, { walker = false } = {}) => {
  if (!card || !isSeatId(seat)) return false;
  // EDHREC cluster 152 — Alexios "can't attack its owner": the PLAYER; the
  // owner's planeswalkers stay attackable.
  if (!walker && cantAttackItsOwner(card) && ownerOf(card, null) === seat) return false;
  if (card.cantAttackSeats?.includes(seat)) return false;
  // EDHREC cluster 111 — Promise of Loyalty: locked out of a seat for as long
  // as the creature keeps the counter the lock names.
  if (card.counterAttackLocks?.some(l => l.seat === seat && (normalizeCounters(card)[l.counterType] || 0) > 0)) return false;
  // EDHREC cluster 61 — Port Razer: "This creature can't attack a player it
  // has already attacked this turn." The declaration stamps whom it attacked.
  if (card.attackedSeatsThisTurn?.includes(seat) && /can['’]t attack a player it has already attacked this turn/i.test(card.rulesText || '')) return false;
  const rec = statics && typeof statics.get === 'function' ? statics.get(card.instanceId) : null;
  if (Array.isArray(rec?.cantAttackSeats) && rec.cantAttackSeats.includes(seat)) return false;
  return true;
};

/** Legal destinations satisfying the most goad requirements (CR 508.1d).
 * A player may decline paying an attack tax. Free destinations determine the
 * mandatory score; a voluntarily paid destination must still meet that score.
 * A planeswalker satisfies "attacks" but no "attacks another player" clause.
 */
export const attackOptionsFor = (state, side, card, statics = computeStatics(state)) => {
  const goaders = [...goadersOf(state, card, statics),...attackRequirementsFor(state,side).filter(r=>r.otherPlayer).map(r=>r.controller)];
  const options = [...opponentsOf(state, side).flatMap(defender => [
    ...(canAttackSeat(card, defender, statics) ? [{ defender, walkerId: null, tax: attackTaxFor(state, defender),
      score: goaders.filter(g => g !== defender).length }] : []),
    ...(canAttackSeat(card, defender, statics, { walker: true }) ? (state[zoneKey(defender, 'Battlefield')] || []).filter(c => !c.phasedOut && isPlaneswalker(c))
      .map(c => ({ defender, walkerId: c.instanceId, tax: attackTaxFor(state,defender,true), score: 0 })) : [])
  ]),
  // EDHREC cluster 544 — every battle this seat does not protect, its own
  // included (CR 310.8b, 508.1b). The defending player is the battle's
  // protector (CR 506.4d); a tax on attacking a player or their
  // planeswalkers does not reach it, and it is no "other player" for goad.
  ...attackableBattles(state, side).map(({ card: battle }) => ({ defender: protectorOf(battle), walkerId: battle.instanceId, battle: true, tax: 0, score: 0 }))];
  if (!goaders.length) return options;
  const required = Math.max(0, ...options.filter(o => o.tax === 0).map(o => o.score));
  return options.filter(o => o.score >= required);
};

/**
 * The seat an attacking creature attacks (plan §6.1) — the ONLY reader of
 * the `attackingPlayer` stamp:
 *
 *   1. `attackingPlayer` when stamped — kept even when that seat has since
 *      left the game (the creature stays attacking a departed player; damage
 *      to it is simply not dealt);
 *   2. else the controller of `attackingWalkerId`, searched on every seat's
 *      battlefield;
 *   3. else the sole live opponent — where every pre-pod save, scenario and
 *      capture lands at two seats, which is why none of them needs a stamp;
 *   4. else (a pod with an unstamped attacker: a scenario or save error) the
 *      next live seat after the attacker's — `defenderFallbackNote` is the
 *      one log line a state-producing caller writes for it.
 *
 * Null only when nothing at all can be attacked (no other live seat).
 */
export const defenderOf = (state, attacker, attackerSeat) => {
  if (!attacker) return null;
  if (isSeatId(attacker.attackingPlayer)) return attacker.attackingPlayer;
  if (attacker.attackingWalkerId) {
    const seat = seatOfPermanent(state, attacker.attackingWalkerId);
    if (seat && seat !== attackerSeat) return seat;
  }
  return defaultDefender(state, attackerSeat) || nextSeatAfter(state, attackerSeat);
};

/**
 * The log line for an attacker `defenderOf` had to guess a defender for
 * (rule 4 above), or null when it did not have to. Pure; the caller that
 * writes state (the damage resolver) logs it once per such attacker.
 */
export const defenderFallbackNote = (state, attacker, attackerSeat) => {
  if (!attacker || isSeatId(attacker.attackingPlayer)) return null;
  if (attacker.attackingWalkerId) {
    const seat = seatOfPermanent(state, attacker.attackingWalkerId);
    if (seat && seat !== attackerSeat) return null;
  }
  if (defaultDefender(state, attackerSeat)) return null;
  const guessed = nextSeatAfter(state, attackerSeat);
  if (!guessed) return null;
  return `Combat: "${attacker.name}" carries no defending player — read as attacking ${labelFor(guessed)} (scenario/save error).`;
};

/**
 * Every attacking creature, on every live seat's battlefield, whose defender
 * is `defenderSeat` — the creatures that seat may block (CR 509.1a) and the
 * reason its blockers window opens. At two seats: the active player's
 * attackers when `defenderSeat` is the other side, else none.
 */
export const attackersAimedAt = (state, defenderSeat) =>
  liveSeats(state).flatMap(seat =>
    (state?.[zoneKey(seat, 'Battlefield')] || []).filter(c => c?.attacking && defenderOf(state, c, seat) === defenderSeat));

// ---------------------------------------------------------------------------
// Proposals
// ---------------------------------------------------------------------------

/** Creatures marked to attack but not yet declared. */
export const proposedAttackers = (state, side) =>
  (state?.[fieldKeyFor(side)] || []).filter(c => c.proposedAttack && !c.attacking);

/**
 * 0.51.0 — the marked set as `declareAttackers` entries: what each mark is
 * attacking (the walker, CR 508.1c, and from three seats up the seat) and the
 * band it was put in (EDHREC cluster 121). One builder for every confirm
 * path: "Next Step" built its own copy without `band`, so a banded mark lost
 * its band when the declaration went through the ribbon instead of the
 * Confirm button — the engine reads bands only from the entries.
 */
export const proposedDeclarationEntries = (state, side) =>
  proposedAttackers(state, side).map(c => ({
    cardId: c.instanceId, walkerId: c.proposedWalkerId, defender: c.proposedDefender,
    ...(c.proposedBandId ? { band: c.proposedBandId } : {})
  }));

/** A planeswalker `walkerId` names on one of `seats`' battlefields, as `{ card, seat }`, or null. */
const walkerOn = (state, walkerId, seats) => {
  if (!walkerId) return null;
  const hit = findPermanent(state, walkerId);
  if (!hit || !isPlaneswalker(hit.card) || !seats.includes(hit.seat)) return null;
  return hit;
};

/**
 * Mark or unmark one creature as a proposed attacker. No tap, no tax, no
 * trigger — those belong to `declareAttackers`. `walkerId` records what it
 * will attack when the defender controls a planeswalker (CR 508.1c), and
 * `defender` the seat it will attack when there is more than one to choose
 * from (§6.4: the modal's answer); either may be passed positionally or as
 * `{ walkerId, defender }`. The mark is stored as `proposedWalkerId` /
 * `proposedDefender` and consumed by the declaration.
 */
export const toggleProposedAttacker = (state, side, cardId, walkerIdOrTarget = undefined, defender = undefined) => {
  const target = walkerIdOrTarget && typeof walkerIdOrTarget === 'object'
    ? walkerIdOrTarget
    : { walkerId: walkerIdOrTarget, defender };
  const fieldKey = fieldKeyFor(side);
  const card = (state[fieldKey] || []).find(c => c.instanceId === cardId);
  if (!card) return state;
  const marking = !card.proposedAttack;
  const opponents = opponentsOf(state, side);
  // EDHREC cluster 544 — or a battle, on any battlefield, this seat does not protect.
  const battle = marking ? battleAttackTarget(state, target.walkerId, side) : null;
  const walker = battle || (marking ? walkerOn(state, target.walkerId, opponents) : null);
  const walkerName = walker ? walker.card.name : null;
  const wantedDefender = battle ? battle.protector : (marking && isSeatId(target.defender) ? target.defender : undefined);
  // The seat suffix only when there is a choice to record — never at two seats.
  const aimed = walkerName
    ? ` "${walkerName}"`
    : (wantedDefender && opponents.length > 1 ? ` ${labelFor(wantedDefender)}` : '');
  return {
    ...state,
    [fieldKey]: state[fieldKey].map(c => {
      if (c.instanceId !== cardId) return c;
      const next = {
        ...c,
        proposedAttack: marking,
        proposedWalkerId: marking ? (target.walkerId || undefined) : undefined,
        proposedDefender: wantedDefender
      };
      // EDHREC cluster 121 — an unmarked creature leaves its proposed band.
      if (!marking) delete next.proposedBandId;
      return next;
    }),
    logHistory: [...state.logHistory,
      marking
        ? `Combat: ${labelFor(side)} marks "${card.name}" to attack${aimed}.`
        : `Combat: ${labelFor(side)} unmarks "${card.name}".`]
  };
};

/**
 * EDHREC cluster 121 — the marked attackers not yet in a band, as a proposed
 * band, when they may be one (`bandProblem`): `{ ids, problem }`.
 */
export const proposedBandCandidates = (state, side) => {
  const marked = proposedAttackers(state, side).filter(c => !c.proposedBandId);
  const statics = computeStatics(state);
  const problem = bandProblem(marked.map(c => ({ card: c, defender: c.proposedDefender || null, walkerId: c.proposedWalkerId || null })), statics);
  return { ids: marked.map(c => c.instanceId), problem };
};

/** Band the marked attackers not yet in a band; the band is formed when they are declared. */
export const bandProposedAttackers = (state, side) => {
  const { ids, problem } = proposedBandCandidates(state, side);
  if (problem) return { ...state, logHistory: [...state.logHistory, `Combat: no band — ${problem}.`] };
  const fieldKey = fieldKeyFor(side);
  const label = String(1 + new Set((state[fieldKey] || []).map(c => c.proposedBandId).filter(Boolean)).size);
  const names = (state[fieldKey] || []).filter(c => ids.includes(c.instanceId)).map(c => `"${c.name}"`);
  return {
    ...state,
    [fieldKey]: state[fieldKey].map(c => ids.includes(c.instanceId) ? { ...c, proposedBandId: label } : c),
    logHistory: [...state.logHistory, `Combat: ${labelFor(side)} bands ${names.join(', ')} to attack together.`]
  };
};

/** Drop every proposal on `side` without declaring anything. */
export const clearProposedAttackers = (state, side) => {
  const fieldKey = fieldKeyFor(side);
  if (!(state[fieldKey] || []).some(c => c.proposedAttack)) return state;
  return {
    ...state,
    [fieldKey]: state[fieldKey].map(c => {
      if (!c.proposedAttack) return c;
      const next = { ...c, proposedAttack: false, proposedWalkerId: undefined, proposedDefender: undefined };
      delete next.proposedBandId;
      return next;
    }),
    logHistory: [...state.logHistory, `Combat: ${labelFor(side)} clears the marked attackers.`]
  };
};

/**
 * Every creature `side` could legally declare right now — the "attack with
 * everything" set. Statics count, so granted haste and a crewed Vehicle are
 * in and a granted defender is out.
 */
export const viableAttackers = (state, side, staticsMap = computeStatics(state)) =>
  (state?.[fieldKeyFor(side)] || []).filter(c => !c.attacking && canDeclareAttacker(c, staticsMap).ok);

// ---------------------------------------------------------------------------
// The declaration
// ---------------------------------------------------------------------------

/**
 * Declare `entries` ([{ cardId, walkerId?, defender? }]) as attackers for
 * `side`, as one turn-based action. Returns { state, declared, refused, fired }:
 *
 *   declared — the cards now attacking, in declaration order
 *   refused  — [{ card, reason }] for entries that could not be declared
 *              (not a creature, tapped, summoning sick, defender, no defender
 *              named where one had to be, or an attack tax nobody can pay).
 *              Nothing is charged for a refused entry.
 *   fired    — registry-known cards whose attack triggers applied inline
 *              (callers toast these); stacked triggers ride on state.stack.
 *
 * WHOM EACH ENTRY ATTACKS (plan §6.2), in this order: `defender` when given
 * (or the card's own `proposedDefender`) — it must be a live opponent the
 * creature can attack, else the entry is refused with the reason; else the
 * controller of `walkerId`, searched on every live opponent's battlefield;
 * else the sole live opponent; else — two or more live opponents and neither
 * named — REFUSED: `"X" — declare whom it attacks (AI2, AI3).` The creature is
 * stamped `attacking`, `attackingPlayer` and `attackingWalkerId` (CR 508.1b:
 * the choice is recorded at declaration).
 *
 * "Attacks each combat if able" creatures (0.8.0 S11, CR 508.1d) are part of
 * the declaration whether or not they were named, and attack a seat they CAN
 * attack (`canAttackSeat`): an AI seat's pick is `chooseOpponent`'s, the
 * human's is `opts.defaultDefender` when attackable, else the first attackable
 * seat in turn order (with a log line), and only when no seat is attackable is
 * the creature refused. With one attackable seat nothing is chosen or logged.
 *
 * The attack tax (Propaganda, Ghostly Prison) is solved per DEFENDER GROUP —
 * `attackTaxFor(state, defender)` once per distinct defender, charged to that
 * group's attackers only — from sources that are not themselves about to
 * attack, non-creature sources first; `solveCtxFor(state)` supplies the
 * player's solver context (Treasure self-sacrifice and the like), and the AI's
 * default is the plain board.
 *
 * Attack events fire AFTER every attacker is marked and tapped, in order,
 * each carrying `defender` and `walkerId` (what "attacks you" observers and
 * "defending player" abilities read) and `batchIndex`/`batchSize` so a
 * "whenever one or more creatures attack" listener fires once for the whole
 * declaration (events.js). Every attacked seat's record gains
 * `lastAttackedBy: { seat, turn }` for the practice actor's grudge knob.
 *
 * The log names the defender per creature (` → attacking AI2`) ONLY when the
 * declaring seat has more than one live opponent: at two seats the line is
 * byte-identical to what it was.
 *
 * `sandbox` skips legality and the tax, as the old per-card path did.
 * `staticsMap` is the statics map to read (legality, vigilance, restrictions),
 * computed here when absent.
 */
export const declareAttackers = (state, side, entries, { tokensData = {}, solveCtxFor = null, sandbox = false, defaultDefender: declaredDefault = undefined, staticsMap = null } = {}) => {
  const fieldKey = fieldKeyFor(side);
  const poolKey = poolKeyFor(side);
  const label = labelFor(side);
  const statics = staticsMap || computeStatics(state);
  const opponents = opponentsOf(state, side);
  const multi = opponents.length > 1;
  const wanted = [];
  const seen = new Set();
  // EDHREC cluster 218 — encore's token "attacks that opponent this turn if
  // able": a named entry aimed elsewhere is aimed at that seat while it can be
  // attacked for free (CR 508.1d — no requirement obliges paying).
  const seatBound = (c) => c?.mustAttackSeat && opponents.includes(c.mustAttackSeat) && canAttackSeat(c, c.mustAttackSeat, statics) &&
    attackTaxFor(state, c.mustAttackSeat) === 0 ? c.mustAttackSeat : null;
  const boundLogs = [];
  (entries || []).forEach(e => {
    if (!e || !e.cardId || seen.has(e.cardId)) return;
    seen.add(e.cardId);
    const card = (state[fieldKey] || []).find(c => c.instanceId === e.cardId);
    const bound = seatBound(card);
    if (bound && (e.defender !== bound || e.walkerId)) {
      boundLogs.push(`Combat: "${card.name}" must attack ${labelFor(bound)} this turn.`);
      wanted.push({ ...e, defender: bound, walkerId: undefined });
      return;
    }
    wanted.push(e);
  });
  const logs = [...boundLogs];
  const declared = [];
  const together = new Set(); // "one or more … become tapped" (tappedTriggers.js)
  const refused = [];

  // 0.8.0 S11 — "attacks each combat if able" (CR 508.1d): an able creature
  // with that text is part of the declaration whether or not it was named,
  // for either seat. Not in sandbox, and not once it has lost its abilities.
  // Requirements are obeyed as a whole: it attacks a seat it CAN attack.
  // EDHREC cluster 63 — a creature another permanent compels ("Other Goblin
  // creatures you control attack each combat if able", Goblin Rabblemaster)
  // and a token minted to attack this combat (Legion Warboss's stamp).
  const othersCompel = (c) => (state[fieldKey] || []).some(src => src.instanceId !== c.instanceId && !src.phasedOut &&
    !hasLostAllAbilities(statics, src) && othersMustAttackTypeOf(src) && creatureTypeNames(c, statics).includes(othersMustAttackTypeOf(src)));
  const effectRequirements=attackRequirementsFor(state,side);
  const playerRequirement=c=>goadersOf(state,c,statics).length>0||effectRequirements.some(r=>r.otherPlayer);
  // Under a requirement (CR 508.1d) — named in the entries or not.
  // EDHREC cluster 148 — and one a condition grants (Dragon's Rage Channeler's delirium).
  const underRequirement = c => (mustAttackEachCombat(c) && !hasLostAllAbilities(statics, c)) || !!statics?.get?.(c.instanceId)?.mustAttack || !!c.mustAttackThisTurn || othersCompel(c) ||
    effectRequirements.length>0 || goadersOf(state, c, statics).length > 0;
  const compelled = sandbox ? [] : (state[fieldKey] || []).filter(c =>
    !c.attacking && !seen.has(c.instanceId) && underRequirement(c) && canDeclareAttacker(c, statics).ok);
  compelled.forEach(c => {
    seen.add(c.instanceId);
    const bound = seatBound(c);
    if (bound) {
      wanted.push({ cardId: c.instanceId, defender: bound });
      logs.push(`Combat: "${c.name}" must attack ${labelFor(bound)} this turn.`);
      return;
    }
    if (goadersOf(state, c, statics).length||effectRequirements.length) {
      const options = attackOptionsFor(state, side, c, statics).filter(o => o.tax === 0);
      if (!options.length) return; // No obligation to pay for attacking.
      const chosen = options.find(o => o.defender === declaredDefault && !o.walkerId) || options[0];
      wanted.push({ cardId: c.instanceId, ...chosen });
      logs.push(`Combat: "${c.name}" ${goadersOf(state,c,statics).length?'is goaded and must attack':'must attack if able'}.`);
      return;
    }
    // A requirement never obliges paying to attack (CR 508.1d): a seat behind
    // a Propaganda is not one it must attack, and with only such seats it
    // stays home, as the goad branch above already does.
    const attackable = opponents.filter(s => canAttackSeat(c, s, statics));
    const candidates = attackable.filter(s => attackTaxFor(state, s) === 0);
    if (attackable.length && !candidates.length) return;
    let defender = null;
    if (candidates.length === 1) {
      defender = candidates[0];
    } else if (candidates.length > 1) {
      if (seatIsAi(state, side)) {
        defender = chooseOpponent(state, side, { purpose: 'attack', candidates, attacker: c, staticsMap: statics });
      } else if (isSeatId(declaredDefault) && candidates.includes(declaredDefault)) {
        defender = declaredDefault;
      } else {
        defender = candidates[0];
        logs.push(`Combat: "${c.name}" attacks each combat if able — it attacks ${labelFor(defender)}.`);
      }
    }
    if (!defender) {
      refused.push({ card: c, reason: `"${c.name}" attacks each combat if able but can attack none of ${opponents.map(labelFor).join(', ') || 'the table'}.` });
      return;
    }
    // EDHREC cluster 148 (review) — a requirement that comes and goes with
    // its condition (Dragon's Rage Channeler's delirium) is said at every
    // table size, so the log shows why the creature joined the attack.
    if (statics?.get?.(c.instanceId)?.mustAttack && !mustAttackEachCombat(c) &&
      !logs.some(line => line.startsWith(`Combat: "${c.name}" attacks each combat if able`)))
      logs.push(`Combat: "${c.name}" attacks each combat if able.`);
    wanted.push({ cardId: c.instanceId, defender });
  });

  // Proposals are consumed whether or not they were in `entries`: the
  // declaration is the whole answer for this combat. The card's own
  // `proposedDefender` is read below before the mark is cleared.
  const marks = new Map((state[fieldKey] || []).filter(c => c.proposedAttack).map(c => [c.instanceId, c.proposedDefender]));
  let field = (state[fieldKey] || []).map(c => c.proposedAttack
    ? { ...c, proposedAttack: false, proposedWalkerId: undefined, proposedDefender: undefined } : c);
  let pool = state[poolKey] || {};
  let working = { ...state, [fieldKey]: field };

  /** Whom `card` attacks for `entry`: `{ defender, walker }` or `{ reason }`. */
  const resolveTarget = (card, entry) => {
    // EDHREC cluster 544 — a battle: any player but its protector may attack
    // it (CR 310.8b), and its protector is the defending player.
    const aimed = entry.walkerId ? findPermanent(state, entry.walkerId) : null;
    if (aimed && isBattle(aimed.card)) {
      const battle = battleAttackTarget(state, entry.walkerId, side);
      if (!battle) return { reason: `"${card.name}" can't attack "${aimed.card.name}" — ${protectorOf(aimed.card) === side ? 'its protector can never attack it' : 'nobody protects it'}.` };
      return { defender: battle.protector, walker: battle.card };
    }
    const named = isSeatId(entry.defender) ? entry.defender
      : (isSeatId(marks.get(card.instanceId)) ? marks.get(card.instanceId) : null);
    if (named) {
      if (!opponents.includes(named)) {
        return { reason: `"${card.name}" can't attack ${labelFor(named)} — ${isEliminated(state, named) ? 'that player has left the game' : 'not an opponent at this table'}.` };
      }
      const walker = walkerOn(state, entry.walkerId, [named]);
      if (!canAttackSeat(card, named, statics, { walker: !!walker })) return { reason: `"${card.name}" can't attack ${labelFor(named)}.` };
      return { defender: named, walker: walker ? walker.card : null };
    }
    const walker = walkerOn(state, entry.walkerId, opponents);
    if (walker) {
      if (!canAttackSeat(card, walker.seat, statics, { walker: true })) return { reason: `"${card.name}" can't attack ${labelFor(walker.seat)}.` };
      return { defender: walker.seat, walker: walker.card };
    }
    const sole = defaultDefender(state, side);
    if (sole) {
      if (!canAttackSeat(card, sole, statics)) return { reason: `"${card.name}" can't attack ${labelFor(sole)}.` };
      return { defender: sole, walker: null };
    }
    return { reason: `"${card.name}" — declare whom it attacks (${opponents.map(labelFor).join(', ')}).` };
  };

  // The tax per defender GROUP: solved once per distinct defender (§0.4 R9).
  const taxes = new Map();
  const taxFor = (defender, planeswalker=false) => {
    const key=defender+':'+planeswalker;
    if (!taxes.has(key)) {
      const tax = sandbox ? 0 : attackTaxFor(state, defender, planeswalker);
      taxes.set(key, {
        tax,
        taxNames: tax > 0 ? attackTaxSources(state, defender, planeswalker).map(c => `"${c.name}"`).join(', ') : ''
      });
    }
    return taxes.get(key);
  };
  // EDHREC cluster 149 — "This creature can only attack alone" (Master of
  // Cruelties): in a declaration of more than one attacker it is refused,
  // and the rest of the declaration stands.
  if (!sandbox && wanted.length > 1) {
    for (let i = wanted.length - 1; i >= 0 && wanted.length > 1; i--) {
      const card = (state[fieldKey] || []).find(c => c.instanceId === wanted[i].cardId);
      if (card && attacksOnlyAlone(card, statics)) {
        refused.push({ card, reason: `"${card.name}" can only attack alone.` });
        wanted.splice(i, 1);
      }
    }
  }
  const attackerIds = new Set(wanted.map(e => e.cardId));
  // EDHREC cluster 132 — the attack caps (Silent Arbiter, Crawlspace, The
  // Eternal Wanderer, a tapped Mirri): a creature required to attack takes
  // a slot first (CR 508.1d, requirements obeyed within the restrictions);
  // an overflow is refused before anything is taxed or tapped.
  const limits = sandbox ? [] : liveAttackLimits(state, statics);
  // A creature already attacking this combat holds its slot (a second
  // declaration by a seat whose actions arrive in two batches).
  const placed = limits.length ? (state[fieldKey] || []).filter(c => c.attacking)
    .map(c => ({ defender: defenderOf(state, c, side), walkerId: c.attackingWalkerId || null })) : [];
  if (limits.length) {
    const required = new Set((state[fieldKey] || []).filter(c => wanted.some(e => e.cardId === c.instanceId) && underRequirement(c)).map(c => c.instanceId));
    wanted.sort((a, b) => Number(required.has(b.cardId)) - Number(required.has(a.cardId)));
  }
  // EDHREC cluster 535 — "can't attack alone" is checked against the whole
  // declaration (CR 506.5, 508.1c): such a creature is declared after the
  // others, and refused when no other creature attacks this combat — nothing
  // declared before it, already attacking, or still able to be declared
  // after it. A requirement to attack does not lift the restriction.
  const shy = (id) => cantAttackAlone((state[fieldKey] || []).find(c => c.instanceId === id), statics);
  const anyShy = !sandbox && wanted.some(e => shy(e.cardId));
  if (anyShy) wanted.sort((a, b) => Number(shy(a.cardId)) - Number(shy(b.cardId)));
  const alreadyAttacking = (state[fieldKey] || []).some(c => c.attacking && !c.phasedOut);

  // The attackers tap together (CR 508.1f): the table is asked once what hears
  // it, each in the order declared, and before the mana paid for a next one.
  const tapping = [];
  const noteTaps = () => {
    if (tapping.length) working = queueTappedTriggers(working, attackTapRecords({ ...working, [fieldKey]: field }, tapping.splice(0), together));
  };
  wanted.forEach((entry, index) => {
    const { cardId } = entry;
    const card = field.find(c => c.instanceId === cardId);
    if (!card || card.attacking) return;
    if (!sandbox) {
      const legality = canDeclareAttacker(card, statics);
      if (!legality.ok) {
        refused.push({ card, reason: legality.reason });
        return;
      }
    }
    if (anyShy && shy(cardId) && !alreadyAttacking && declared.length === 0 && !wanted.slice(index + 1).some(e => {
      const other = field.find(c => c.instanceId === e.cardId);
      return !!other && !other.attacking && canDeclareAttacker(other, statics).ok;
    })) {
      refused.push({ card, reason: `"${card.name}" can't attack alone.` });
      return;
    }
    let target = resolveTarget(card, entry);
    if (target.reason && !sandbox && playerRequirement(card)) {
      const fallback = attackOptionsFor(state, side, card, statics).find(o => o.tax === 0);
      if (fallback) target = { defender: fallback.defender,
        walker: fallback.walkerId ? findPermanent(state, fallback.walkerId)?.card : null };
    }
    if (target.reason) {
      refused.push({ card, reason: target.reason });
      return;
    }
    let { defender, walker } = target;
    if (!sandbox && playerRequirement(card)) {
      const options = attackOptionsFor(state, side, card, statics);
      if (!options.some(o => o.defender === defender && o.walkerId === (walker?.instanceId || null))) {
        const chosen = options.find(o => o.tax === 0);
        if (!chosen) { refused.push({ card, reason: `"${card.name}" has no legal attack satisfying its requirements.` }); return; }
        defender = chosen.defender;
        walker = chosen.walkerId ? findPermanent(state, chosen.walkerId)?.card : null;
        logs.push(`Combat: "${card.name}" must satisfy its attack requirements — its attack is redirected to ${walker ? `"${walker.name}"` : labelFor(defender)}.`);
      }
    }

    let aim = { defender, walkerId: walker ? walker.instanceId : null };
    let capped = attackLimitError(limits, placed, aim);
    // A creature under a requirement that meets a full target goes where a
    // slot is left (CR 508.1d: requirements obeyed within the restrictions).
    if (capped && !sandbox && underRequirement(card)) {
      const open = attackOptionsFor(state, side, card, statics)
        .find(o => o.tax === 0 && !attackLimitError(limits, placed, { defender: o.defender, walkerId: o.walkerId || null }));
      if (open) {
        defender = open.defender;
        walker = open.walkerId ? findPermanent(state, open.walkerId)?.card || null : null;
        aim = { defender, walkerId: walker ? walker.instanceId : null };
        capped = null;
        logs.push(`Combat: "${card.name}" must attack — ${walker ? `"${walker.name}"` : labelFor(defender)} has room under the attack limits.`);
      }
    }
    if (capped) { refused.push({ card, reason: capped }); return; }

    // EDHREC cluster 544 — no tax on attacking a player reaches a battle.
    const { tax, taxNames } = walker && isBattle(walker) ? { tax: 0, taxNames: '' } : taxFor(defender,!!walker);
    if (tax > 0) {
      noteTaps();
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
      field = applyManaTapPlan(field,payment.tapPlan);
      const nextPool = payManaPool(pool, payment);
      pool = nextPool;
      logs.push((payment.tapPlan || []).length > 0
        ? `[Attack tax] ${label} ${payment.tapPlan.some(t => t.noTap) ? 'uses' : 'taps'} ${payment.tapPlan.map(t => `"${t.name}"`).join(', ')} to attack with "${card.name}".`
        : `[Attack tax] ${label} pays {${tax}} to attack with "${card.name}".`);
      // A stamped Treasure in the plan is consumed here, the 0.7.3-review
      // applier discipline: a solve that may sacrifice must be followed by the
      // sacrifice, or the tax is free every combat.
      working = applyTapPlanSacrifices(
        { ...working, [fieldKey]: field, [poolKey]: pool, logHistory: [] },
        payment.tapPlan, side, { tokensData, deferTappedTriggers:true });
      logs.push(...(working.logHistory || []));
      field = working[fieldKey];
      pool = working[poolKey];
    }

    placed.push(aim);

    // Vigilance through statics: the creature an Equipment just granted it
    // to stays untapped too.
    const vigilance = hasKeywordWithStatics(card, 'vigilance', statics);
    if (!vigilance && !card.tapped && !card.phasedOut) tapping.push(cardId);
    field = field.map(c => c.instanceId === cardId
      ? {
        ...c,
        attacking: true,
        attackingPlayer: defender,
        attackingWalkerId: walker ? walker.instanceId : undefined,
        attackingWalkerEnteredAt: walker ? walker.enteredAt??null : undefined,
        tapped: vigilance ? c.tapped : true,
        blocking: null,
        blockedBy: [],
        proposedAttack: false,
        proposedWalkerId: undefined,
        proposedDefender: undefined,
        // EDHREC cluster 61 — this object's declarations this turn (Moraug's
        // anthem) and whom it attacked (Port Razer's restriction); the turn
        // wrap and CR 400.7 clear both.
        attacksThisTurn: (c.attacksThisTurn || 0) + 1,
        attackedSeatsThisTurn: [...new Set([...(c.attackedSeatsThisTurn || []), defender])],
        // EDHREC cluster 144 — the PLAYERS it attacked (Angel of Destiny's
        // "each player this creature attacked this turn"): attacking a
        // planeswalker is not attacking its controller.
        attackedPlayersThisTurn: walker ? (c.attackedPlayersThisTurn || []) : [...new Set([...(c.attackedPlayersThisTurn || []), defender])]
      }
      : c);
    declared.push({ card: field.find(c => c.instanceId === cardId), walker, defender });
  });
  noteTaps();

  // EDHREC cluster 121 — bands (CR 702.22c): the declaration's `band` labels,
  // each checked whole; a band that is not legal attacks unbanded.
  const bandLabels = new Map(wanted.filter(e => e.band != null && e.band !== '').map(e => [e.cardId, String(e.band)]));
  if (bandLabels.size) {
    const groups = new Map();
    declared.forEach(d => {
      const label = bandLabels.get(d.card.instanceId);
      if (label) groups.set(label, [...(groups.get(label) || []), d]);
    });
    for (const [label, members] of groups) {
      const problem = bandProblem(members.map(m => ({ card: m.card, defender: m.defender, walkerId: m.walker?.instanceId || null })), statics);
      if (problem) { logs.push(`Combat: no band formed — ${problem}.`); continue; }
      const bandId = `band_${side}_${turnOrdinal(state)}_${label}`;
      const ids = new Set(members.map(m => m.card.instanceId));
      field = field.map(c => ids.has(c.instanceId) ? { ...c, bandId } : c);
      members.forEach(m => { m.card = { ...m.card, bandId }; });
      logs.push(`[Banding] ${members.map(m => `"${m.card.name}"`).join(', ')} attack as a band.`);
    }
  }

  refused.forEach(r => logs.push(`Combat: ${r.reason}`));
  logs.push(declared.length > 0
    ? `Combat: ${label} declares attackers: ${countedNames(declared.map(d => {
      if (d.walker) return `"${d.card.name}" → attacking "${d.walker.name}"${multi ? ` (${labelFor(d.defender)})` : ''}`;
      return `"${d.card.name}"${multi ? ` → attacking ${labelFor(d.defender)}` : ''}`;
    })).join(', ')}.`
    : `Combat: ${label} declares no attackers.`);

  const previousAttackers=working.attackedCreatureRefsThisTurn || [];
  const attackedBefore=new Map();
  for(const r of previousAttackers)if(r.controller===side)attackedBefore.set(r.cardId,[...(attackedBefore.get(r.cardId)||[]),r.enteredAt]);
  const newlyAttacked=declared.filter(d=>!attackedBefore.get(d.card.instanceId)?.includes(d.card.enteredAt??null))
    .map(d=>({controller:side,cardId:d.card.instanceId,enteredAt:d.card.enteredAt??null}));
  // EDHREC cluster 61 — "attacks for the first time each turn" (Aurelia,
  // Godo, Scourge of the Throne) is a fact of THIS declaration, stamped on
  // each attack event below.
  const firstTimeIds = new Set(newlyAttacked.map(r => r.cardId));
  let next = {
    ...working,
    ...(newlyAttacked.length?{attackedCreatureRefsThisTurn:[...previousAttackers,...newlyAttacked]}:{}),
    // EDHREC cluster 547 — and the creatures that attacked in THIS combat
    // (Kytheon, Hero of Akros: "if Kytheon and at least two other creatures
    // attacked this combat"), kept by the combat's ordinal, so an additional
    // combat starts its own list; gone with the turn.
    ...(declared.length?{attackedThisCombat:{ordinal:working.combatOrdinal||1,refs:[
      ...(working.attackedThisCombat?.ordinal===(working.combatOrdinal||1)?working.attackedThisCombat.refs:[]),
      ...declared.map(d=>({cardId:d.card.instanceId,enteredAt:d.card.enteredAt??null}))]}}:{}),
    // EDHREC cluster 550 (review) — who was attacked in this declare attackers
    // step (Heavy Fog: "only if you've been attacked this step"): each player
    // attacked, and the controller of each planeswalker attacked — not a
    // battle's protector (CR 506.3). Kept by turn and combat, so an additional
    // combat asks afresh, and it stays true after the attacker leaves combat.
    // The list is `attackedSeats`, a name the seat mirror swaps (mirror.js), so
    // an engine seat reading its own view finds itself in it.
    ...(declared.length?{attackedThisStep:(()=>{
      const key={turn:turnOrdinal(state),ordinal:working.combatOrdinal||1};
      const held=working.attackedThisStep?.turn===key.turn&&working.attackedThisStep?.ordinal===key.ordinal?working.attackedThisStep.attackedSeats:[];
      const hit=declared.filter(d=>!d.walker||/\bplaneswalker\b/i.test(d.walker.typeLine||'')).map(d=>d.defender).filter(Boolean);
      return {...key,attackedSeats:[...new Set([...held,...hit])]};
    })()}:{}),
    [fieldKey]: field,
    [poolKey]: pool,
    attackersDeclared: true,
    // EDHREC — "you attacked with two or more creatures this turn" (Minas
    // Tirith): the declared count per seat, cleared with the turn.
    attackedWithThisTurn: { ...(working.attackedWithThisTurn || {}), [side]: (working.attackedWithThisTurn?.[side] || 0) + newlyAttacked.length },
    logHistory: [...(state.logHistory || []), ...logs]
  };

  // Who attacked whom, for the grudge knob (threat.js): one record per
  // attacked seat, on the seat map (a fresh object — DEFAULT_SEATS is frozen).
  if (declared.length > 0) {
    const turn = turnOrdinal(state);
    const seats = { ...(state.seats || {}) };
    new Set(declared.map(d => d.defender)).forEach(defender => {
      seats[defender] = { ...seatOf(state, defender), lastAttackedBy: { seat: side, turn } };
    });
    next = { ...next, seats };
  }

  // EDHREC cluster 284 — decayed (CR 702.147a): "When this creature attacks,
  // sacrifice it at end of combat" — recorded as its end-of-combat departure
  // as it attacks (engine/delayedDepartures.js).
  {
    const decayedStatics = computeStatics(next);
    const decaying = declared.map(d => (next[fieldKey] || []).find(c => c.instanceId === d.card.instanceId))
      .filter(c => c && hasKeywordWithStatics(c, 'decayed', decayedStatics));
    if (decaying.length) next = { ...next, delayedDepartures: [...(next.delayedDepartures || []), ...decaying.map(c => ({
      controller: side, cardId: c.instanceId, enteredAt: c.enteredAt ?? null, action: 'sacrifice', at: 'endCombat', turn: turnOrdinal(next), sourceName: c.name }))] };
  }

  // CR 508.2 — the triggers, after the whole declaration and in its order.
  const fired = [];
  const triggerCtx={tokensData,...(next.pendingTappedTriggers?.length?{deferTriggerAnnouncement:true,forceStackTriggers:true}:{})};
  const opponentsAttacked = new Set(declared.filter(d => !d.walker).map(d => d.defender)).size;
  const declaredIds = declared.map(d => d.card.instanceId), batchSubjects = declared.map(d => d.card);
  declared.forEach(({ card, defender }, i) => {
    const attacker = (next[fieldKey] || []).find(c => c.instanceId === card.instanceId);
    if (!attacker) return;
    const res = emitEvent(next,
      {
        type: 'attack', controller: side, subject: attacker,
        defender, walkerId: attacker.attackingWalkerId || null,
        payload: { wasGoaded: goadersOf(next, attacker, statics).length > 0,
          opponentsAttacked,
          firstAttackThisTurn: firstTimeIds.has(attacker.instanceId), defender,
          declaredIds },
        batchIndex: i, batchSize: declared.length, batchSubjects
      },
      triggerCtx);
    next = res.state;
    fired.push(...res.fired);
  });

  // EDHREC cluster 61 — one "whenever you attack" event per declaration.
  // EDHREC cluster 166 — and each attack's facts as declared, for the
  // qualified declarations (the attackers' creature types, power, whom they
  // attack, whether equipped or a commander), carried on the payload so a
  // stacked or saved trigger still knows them.
  const declaredStatics = computeStatics(next);
  const equippedIds = new Set(allOf(next, 'Battlefield').filter(c => c.attachedTo && /\bequipment\b/i.test(c.typeLine || '')).map(c => c.attachedTo));
  const attackFacts = declared.map(d => {
    const live = (next[fieldKey] || []).find(c => c.instanceId === d.card.instanceId) || d.card;
    // The printed subtypes too: a crewed Vehicle attacks as a Vehicle (CR 205.3g, Prodigy's Prototype).
    const printed = (effectiveTypeLine(live, declaredStatics).split(/\s[—–-]\s|—/)[1] || '').split(/\s+/).filter(Boolean);
    return { cardId: d.card.instanceId, defender: d.defender, walker: !!d.walker,
      subtypes: [...new Set([...creatureTypeNames(live, declaredStatics), ...printed].map(t => String(t).toLowerCase()))],
      power: effectiveStats(next, live).power, equipped: equippedIds.has(d.card.instanceId), isCommander: !!live.isCommander,
      // EDHREC cluster 362 — legendary, for Merry, Esquire of Rohan.
      legendary: /\blegendary\b/i.test(effectiveTypeLine(live, declaredStatics)),
      // EDHREC cluster 301 — modified (CR 700.9), for Akki Battle Squad.
      modified: isModified(next, live, side) };
  });
  // Grouped attack triggers still have creatures attacking as their cause.
  // Isshin/Wulfgar add one instance per trigger, not one per attacker.
  const attackCauses = declared.map(d => ({ type: 'attack', controller: side,
    subject: { ...d.card, typeLine: effectiveTypeLine(d.card, declaredStatics) },
    payload: { defender: d.defender, walker: !!d.walker } }));
  // EDHREC cluster 301 — "When you next attack this turn, untap each creature
  // you control" (All-Out Assault): this declaration is that attack.
  const nextAttack = declared.length > 0 ? (next.turnUntapRiders || []).filter(r => r.when === 'nextAttack' && r.controller === side && r.turn === turnOrdinal(next)) : [];
  if (nextAttack.length) {
    const untapped = (next[fieldKey] || []).filter(c => c.tapped && !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, declaredStatics)));
    next = applyMutations({ ...next, turnUntapRiders: next.turnUntapRiders.filter(r => !nextAttack.includes(r)),
      logHistory: [...next.logHistory, `[Turn] ${labelFor(side)} attacks — each creature they control untaps ("${nextAttack[0].source || 'an effect'}").`] },
    untapped.map(c => ({ type: 'TAP_UNTAP_CARD', cardId: c.instanceId, tapped: false })), side, triggerCtx);
  }
  if (declared.length > 0) {
    const res = emitEvent(next, { type: 'attackDeclared', controller: side, causes: attackCauses,
      payload: { attackers: declared.map(d => d.card.instanceId), defenders: [...new Set(declared.map(d => d.defender))], attacks: attackFacts } }, triggerCtx);
    next = res.state; fired.push(...res.fired);
  }
  for (const defender of new Set(declared.filter(d => !d.walker).map(d => d.defender))) {
    // EDHREC cluster 122 — how many creatures attack that player (Trouble in Pairs' "two or more").
    const attackerCount = declared.filter(d => !d.walker && d.defender === defender).length;
    // EDHREC cluster 166 — whether one of them is equipped (Akiri).
    const equippedAttacker = attackFacts.some(a => !a.walker && a.defender === defender && a.equipped);
    const res = emitEvent(next, { type: 'playerAttack', controller: side,
      causes: attackCauses.filter(c => !c.payload.walker && c.payload.defender === defender),
      // EDHREC cluster 362 — and those attacks' facts (Bitter Work's power 4 or greater).
      payload: { defender, attackerCount, equippedAttacker, attacks: attackFacts.filter(a => !a.walker && a.defender === defender) } }, triggerCtx);
    next = res.state; fired.push(...res.fired);
  }
  return { state: stackPendingTappedTriggers(next,{},state.stack), declared: declared.map(d => d.card), refused, fired };
};
