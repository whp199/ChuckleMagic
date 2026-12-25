import {canCastFromTop,withTopPermission} from './libraryCasting';
import { castableFaces, faceForCast } from './castFaces';
import {commanderIdentity,commandersInZone} from './commandZone';
import {suspendActionError,suspendPayment} from './suspendAction';
import {isFaceDownObject} from './faceDown';
import {turnFaceUpError,payableFaceUpOptions} from './faceDownAction';
import {unlockOptions} from './roomAction';
import {foretellActionError,foretellPayment} from './foretell';
import {plotActionError,plotPayment} from './plot';
// Priority — who may act, and what happens when nobody wants to.
//
// 0.4.0 W2. Until now `rules.js` said it outright: "We don't model full
// priority — instants/flash are allowed any time." That was a one-sided
// permission, not an interaction: the player could cast an instant whenever
// they liked, and the AI could only respond if the human clicked a button
// asking it to. 36% of the most-played non-land cards in Commander are
// instants. They were unreachable for one side of every game.
//
// This module is pure. It decides; it never resolves anything and never
// touches React. The caller performs whatever action it returns.

import { stepGrantsPriority } from './phases';
import { canCastAtInstantSpeed, printedCastTimingProblem } from './castingTiming';
import { sneakCostOf, sneakAvailable } from './sneak';
import { offeringAvailable, offeringCandidates } from './offering';
import { webSlingingCostOf, webSlingingAvailable } from './webSlinging';
// 0.6.6 L1 — the pure grant primitives live in a leaf so this module can import
// sba.js without the cycle priority → sba → events → priority. Re-exported below
// so every existing import path keeps working.
import { opponentOf, grantPriority, afterStackPush, activeForPriority } from './priorityCore';
import { runStateBasedActions } from './sba';
import { parseManaCost, solveManaPayment, getCommanderCost } from '../services/rules';
import { activatableAbilities, graveyardActivatableAbilities, handActivatableAbilities, manaCostOf, canCastFree, triggerTargetSpec, pitchOf, pitchAvailable, pitchManaText, castableFromExile, permissionLifeCost } from './abilities';
import { permissionCastCost } from './castPermissionCost';
import { activationLifePaymentContext, validateCosts, manaSourcesFor } from './abilityCosts';
import { effectiveCost, computeStatics } from './statics';
import { spellAimCandidates, spellAimSpec } from './spellAim';
import { legalTargets } from './targeting';
import {zoneTargetCandidates} from './zoneTargets';
import { asSeat, seatsOf, zoneKey, liveSeats, nextSeatAfter, isEliminated, seatIsHuman } from './seats';

/**
 * What `passPriority` decided the caller should do next.
 *
 * N players (the four-seat series, step 2A; CR 117.4): the round settles
 * when every LIVE seat has passed in succession. The representation of
 * "all players passed in succession" is the integer `passedInSuccession`
 * compared against `liveSeats(state).length` at each pass — never a set of
 * who has passed. It is reset to 0 by every grant (a step beginning, a
 * resolution, a settle) and by every stack push, and it is KEPT when a seat
 * leaves the game mid-round. That is exact, because passes are consecutive
 * in turn order by construction: the passes already counted were made with
 * nothing happening in between (117.4's condition — conceding is not an
 * action), and the seats that still owe a pass are exactly the live seats not
 * yet counted. A passes (1), B passes (2), C leaves holding priority → D
 * receives priority with the count kept at 2, live = 3, D passes → 3 ≥ 3 →
 * settle: A, B and D passed in succession. A seat that leaves AFTER its pass
 * was counted only makes the next pass settle sooner (4 ≥ 3); nothing settles
 * without the holder acting or passing. At N=2 this is "two passes".
 */
export const PASS_RESULT = {
  /** Everyone passed and the stack has something on it — resolve its top. */
  RESOLVE: 'RESOLVE',
  /** Everyone passed on an empty stack — the step ends. */
  ADVANCE_STEP: 'ADVANCE_STEP',
  /** One player passed; the next live seat in turn order now has priority. */
  HAND_OVER: 'HAND_OVER',
  /** Nobody held priority to begin with. */
  NONE: 'NONE'
};


// Defined in engine/phases.js — it is a property of a step, and gameEngine
// needs it without pulling in the ability compiler. Re-exported so callers
// can reach it from whichever module they already import.
export { stepGrantsPriority };
export { opponentOf, grantPriority, afterStackPush, activeForPriority };

export const hasPriority = (state, side) => state?.priorityPlayer === side;

// ---------------------------------------------------------------------------
// The state machine
// ---------------------------------------------------------------------------

/**
 * The active player receives priority at the start of a step (CR 117.3a),
 * except in steps that grant none.
 *
 * 0.6.6 L1 — and CR 704.3: state-based actions are checked whenever a player
 * would receive priority. A step boundary is one of the two moments this engine
 * can reach a new board state without a mutation having run (the other is a
 * resolution settling), which is exactly what 0.6.5 K4 discovered when a
 * finished Saga sat on the battlefield for a whole turn cycle.
 */
export const beginStepPriority = (state) => {
  const checked = runStateBasedActions(state);
  return stepGrantsPriority(state?.currentPhase)
    ? grantPriority(checked, activeForPriority(checked))
    : { ...checked, priorityPlayer: null, passedInSuccession: 0 };
};

/**
 * CR 117.3b — the active player receives priority after an object resolves.
 * "The active player" is read through `activeForPriority` (2A, CR 800.4):
 * the active seat while it is live, else the next live seat — a turn whose
 * active player has left continues without one.
 */
export const afterResolution = (state) => {
  const checked = runStateBasedActions(state);
  return grantPriority(checked, activeForPriority(checked));
};

/**
 * The player with priority passes.
 *
 * Returns `{ state, action }`. The caller does the work: RESOLVE means resolve
 * the top of the stack, ADVANCE_STEP means call progressPhase. In both of
 * those the returned state has already handed priority back to the active
 * player with a clean pass count, because both are things that happen
 * *between* priority rounds.
 */
export const passPriority = (state) => {
  if (state?.mulliganPhase || state?.pendingResolutionChoice || state?.pendingZoneTarget || state?.pendingManaAllocation) return {state,action:PASS_RESULT.NONE};
  const holder = state?.priorityPlayer;
  if (!holder) return { state, action: PASS_RESULT.NONE };

  // A seat that has left the game cannot pass (CR 800.4a hands priority past
  // it; the elimination sweep normally does this before anyone asks). Move
  // priority on with the count KEPT — this is not a pass, and nothing
  // happened in between.
  if (isEliminated(state, holder)) {
    return {
      state: { ...state, priorityPlayer: nextSeatAfter(state, holder) },
      action: PASS_RESULT.HAND_OVER
    };
  }

  const passes = (state.passedInSuccession || 0) + 1;

  // Every live seat has passed in succession (CR 117.4) — the integer against
  // the live count, see PASS_RESULT. Two players, two passes.
  if (passes >= liveSeats(state).length) {
    // 0.6.6 L1 / CR 704.3 — everyone has passed, so the game is about to either
    // resolve the top of the stack or end the step. Both hand priority back
    // to the active player (`activeForPriority`: the next live seat when
    // the active one has left), and this is the check the engine was missing:
    // 0.6.5 K4 measured a Saga that had finished its final chapter sitting on
    // the battlefield through a full turn cycle, because nothing had applied
    // a mutation since the stack emptied and `applyMutations` was the only
    // place SBAs ran.
    const checked = runStateBasedActions(state);
    const settled = grantPriority(checked, activeForPriority(checked));
    return {
      state: settled,
      action: (state.stack || []).length > 0
        ? PASS_RESULT.RESOLVE
        : PASS_RESULT.ADVANCE_STEP
    };
  }

  return {
    state: { ...state, priorityPlayer: nextSeatAfter(state, holder), passedInSuccession: passes },
    action: PASS_RESULT.HAND_OVER
  };
};

/**
 * 6A (the four-seat series; plan §10.6 item 6, §0.4 M25, §5) — a ROUND of
 * passes in one call, for one commit.
 *
 * `passPriority` decides one pass. In a pod the table's loop used to commit
 * every one of them — a render of every lane, a timer, a render, a timer —
 * for three AI seats that each had nothing to do: the round on an empty
 * stack was four commits and four beats of the pacing table (§0.4 P6). This
 * applies the holder's pass and then keeps applying `passPriority` while the
 * NEXT holder's pass may be folded in, and stops:
 *
 *   - before a pass that would SETTLE (`passedInSuccession + 1 >=` the live
 *     count — CR 117.4's condition, the integer against the live count that
 *     `passPriority` itself reads; §0.4 R15): a settle resolves the top of
 *     the stack or ends the step, both of which belong to the caller's beat
 *     and branch. At two seats the second pass is always the settling one,
 *     so a two-seat fold is exactly one `passPriority` — the same state, the
 *     same action;
 *   - at a holder `canPass(state, seat)` refuses — the caller's question,
 *     asked of the state the previous pass produced: the table asks "an AI
 *     seat with no turn-based window and no response it could make"; a human
 *     holder is never folded past (its stops and its click are its own);
 *   - when `holdingPriority` is set — the human asked for the next window;
 *   - at a hand-over to nobody.
 *
 * A seat that has left the game is stepped past the way `passPriority`
 * steps past it — not a pass, not counted, not named. `folded` names every
 * seat whose pass WAS applied, the holder first, in order, so the caller can
 * write the trace, the capture and the log line each of those windows would
 * have produced (§0.4 M25: folding must not collapse the capture the
 * drivers read). `state` and `action` are exactly the last applied pass's,
 * so a caller that branches on `passPriority`'s result branches on this one
 * unchanged.
 *
 * Pure, like everything above it; nothing here reads a view or a queue.
 */
export const foldPasses = (state, { canPass } = {}) => {
  const first = passPriority(state);
  if (first.action === PASS_RESULT.NONE) return { ...first, folded: [] };
  const holder = state.priorityPlayer;
  // The holder's own pass — the caller decided it (a click, the loop's
  // timer, an AI declining its window); a departed holder was stepped past.
  const folded = isEliminated(state, holder) ? [] : [holder];
  if (typeof canPass !== 'function') return { ...first, folded };

  let cur = first;
  // A bound on the walk: every seat at most once past the holder, plus the
  // departed seats a hand-over may step past. The settle check below ends
  // every real round before this does; the bound is for a state that lies.
  let guard = seatsOf(state).length * 2;
  while (cur.action === PASS_RESULT.HAND_OVER && guard-- > 0) {
    const s = cur.state;
    const next = s.priorityPlayer;
    if (!next || s.holdingPriority) break;
    if (isEliminated(s, next)) { cur = passPriority(s); continue; }   // stepped past: not a pass
    if ((s.passedInSuccession || 0) + 1 >= liveSeats(s).length) break;   // the next pass settles
    if (!canPass(s, next)) break;
    cur = passPriority(s);
    folded.push(next);
  }
  return { state: cur.state, action: cur.action, folded };
};

// ---------------------------------------------------------------------------
// canRespond — the primitive that makes real priority affordable
// ---------------------------------------------------------------------------
//
// Real priority means a window after every single object goes on the stack and
// at the start of every step. Consulting an LLM at each of those is both
// unplayable and expensive, and stopping the human at each of them is worse.
//
// So both sides' auto-pass gates on one question: does this side have any
// legal instant-speed play at all? When the answer is no — which is most
// windows in most games — nobody is asked anything.
//
// This is strictly about INSTANT-SPEED capability. It is not "may this side
// act right now": a sorcery in your main phase is a legal play but never a
// response, and playing a land is a special action, not a priority response.

// The four keys `side` acts from — any seat's (the four-seat series, step 1C).
// The fallback bias of the ternary this replaces: an unknown token read as
// the AI's zones.
const zonesFor = (side) => {
  const seat = asSeat(side, 'ai');
  return {
    hand: zoneKey(seat, 'Hand'), field: zoneKey(seat, 'Battlefield'),
    pool: zoneKey(seat, 'ManaPool'), cmd: zoneKey(seat, 'CommandZone')
  };
};

/** Every seat's battlefield, keyed by seat — the `fields` a target walk reads. */
const fieldsOf = (state) => Object.fromEntries(
  seatsOf(state).map(seat => [seat, state?.[zoneKey(seat, 'Battlefield')] || []]));

/**
 * Can `side` pay `cost` from its pool plus its untapped permanents?
 *
 * X is solved at zero: an X spell is castable for X=0, so treating it as
 * unaffordable would hide real responses. There is exactly one affordability
 * path in this codebase (architecture rule 2) and this defers to it.
 */
// 0.5.0 B3 — `spell` lets a "spend this mana only to cast …" restriction be
// checked. Without it the solver treats restricted mana as unusable, which is
// the safe direction but would make the AI wrongly believe it cannot respond.
const canPay = (state, side, cost, sources, spell = null, ability = null, source = null) => {
  const z = zonesFor(side);
  const payment = solveManaPayment(cost, state[z.pool], sources, 0, {
    graveyard:state[side+'Graveyard'],
    battlefield: state[z.field] || [],
    ...activationLifePaymentContext(state,side,ability),
    // Availability includes an explicit human payment of the last life.
    // Automatic payment paths still decline it by default.
    allowLethalLifePayment: seatIsHuman(state,side),
    abilitySource: source, ability, payer: side,
    commanderIdentity: commanderIdentity(state[z.cmd]),
    staticsMap: computeStatics(state),
    // 0.7.3 review — the same answer the cast path gives: a Counterspell
    // payable only by eating a Treasure IS payable, and auto-pass skipping
    // that stop would deny a response the player actually has.
    allowTokenSelfSac: true,
    spell
  });
  return payment.ok;
};

/**
 * 0.51.0 — `canPay` for a caller outside this module: `side`'s pool plus its
 * untapped permanents (and a tapped one whose mana was pre-floated, the same
 * list `respondableOptions` builds), narrowed for an ability that taps its
 * own source. Still the ONE affordability path (architecture rule 2) — the
 * solver reads convoke, delve and improvise when it is handed the spell.
 * engine/turnIdle.js prices the plays `respondableOptions` does not walk
 * (an exile or graveyard cast, a cycling cost, an evoke cost) through it.
 */
export const seatCanPay = (state, side, cost, spell = null, ability = null, source = null) => {
  const field = state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || [];
  const untapped = field.filter(c => !c.tapped || Object.values(c.floatingFrom || {}).some(v => v > 0));
  return canPay(state, side, cost, ability ? manaSourcesFor(untapped, ability, source) : untapped, spell, ability, source);
};

/**
 * 0.4.1 X3 — does this card have a KNOWN target description that no object
 * answers right now (CR 601.2c)? A description that can't be read returns null
 * and is left alone here exactly as it is everywhere else in this engine — an
 * unknown one is not evidence of "no target," it's evidence of nothing, and
 * canRespond must never turn silence into a false negative. This only narrows
 * a spell already ruled dead, never widens what counts as a response. A
 * kicked cast may have a target the plain one lacks (Tear Asunder). What
 * waits on the stack is not judged here: a seat holds its mana, and a player
 * their stops, for a counterspell with nothing to counter yet.
 */
const ruledOutByTargeting = (card, state, side) => {
  const dead = form => { const spec = spellAimSpec(form); return !!spec && spec.zone !== 'stack' && spec.min !== 0 && !spec.optional && spellAimCandidates(state, form, side, spec)?.length === 0; };
  return dead(card) && (!/\bkicker\b/i.test(card.rulesText || '') || dead({ ...card, isKicked: true }));
};

/**
 * Every instant-speed play `side` could legally make right now.
 * `{ spells: [{ card, free }], abilities: [{ card, ability }] }`.
 *
 * Pass `{ firstOnly: true }` to stop at the first one found — `canRespond`
 * does, because compiling a battlefield's oracle text on every priority window
 * is the one thing here that is not cheap.
 */
// 0.7.22 ZN — `anySpeed` widens the walk to sorcery-speed plays (every spell
// in hand, equip, loyalty, "activate only as a sorcery"): the question
// stops.js asks about your OWN main phase is "is there anything to do", not
// "is there a response". The instant-speed walk is untouched.
export const respondableOptions = (state, side, { firstOnly = false, anySpeed = false } = {}) => {
  const found = { spells: [], abilities: [] };
  if (!state || state.gameOver || state.mulliganPhase) return found;

  const z = zonesFor(side);
  const battlefield = state[z.field] || [];
  // 0.5.1 review — a TAPPED source whose mana was pre-floated must be in the
  // solver's list, or its float is neither reserved nor restriction-checked
  // and counts as anonymous pool mana for any instant: Cavern of Souls
  // floated for a creature made canRespond over-claim a counterspell.
  const untapped = battlefield.filter(c =>
    !c.tapped || Object.values(c.floatingFrom || {}).some(v => v > 0));

  // Instants and flash cards in hand, plus the commander if it somehow has
  // flash. Free casts (Force of Will, Fierce Guardianship) count regardless of
  // available mana — they are exactly the top-200 responses this release is
  // about, and their whole point is being castable with lands tapped out.
  const top=state[zoneKey(side,'Library')]?.[0];
  const castable = [...(state[z.hand] || []), ...(top&&canCastFromTop(state,top,side)?[top]:[])];
  for(const card of castable){
    if(!suspendActionError(state,card,side)&&suspendPayment(state,card,side)?.ok){
      (found.specialActions||=[]).push({type:'SUSPEND_CARD',card});
      if(firstOnly)return found;
    }
  }
  // EDHREC cluster 213 — plotting a card from the hand, at sorcery speed.
  for(const card of state[z.hand]||[]){
    if(!plotActionError(state,card,side)&&plotPayment(state,card,side)?.ok){
      (found.specialActions||=[]).push({type:'PLOT_CARD',card});
      if(firstOnly)return found;
    }
  }
  // EDHREC cluster 212 — foretelling a card from the hand, during its turn.
  for(const card of state[z.hand]||[]){
    if(!foretellActionError(state,card,side)&&foretellPayment(state,card,side)?.ok){
      (found.specialActions||=[]).push({type:'FORETELL_CARD',card});
      if(firstOnly)return found;
    }
  }
  // EDHREC cluster 209 — turning a face-down permanent face up, any time its
  // controller has priority and can pay.
  for(const card of battlefield){
    if(isFaceDownObject(card)&&!turnFaceUpError(state,card,side)&&payableFaceUpOptions(state,card,side).length){
      (found.specialActions||=[]).push({type:'TURN_FACE_UP',card});
      if(firstOnly)return found;
    }
  }
  // EDHREC cluster 281 — unlocking a Room's door, as a sorcery.
  for(const option of unlockOptions(state,side)){
    if(!option.payable)continue;
    (found.specialActions||=[]).push({type:'UNLOCK_DOOR',card:battlefield.find(c=>c.instanceId===option.cardId),door:option.door});
    if(firstOnly)return found;
  }

  // EDHREC cluster 129 — per castable FACE: an instant Adventure (Stomp,
  // Petty Theft) or a modal back face is a response of its own while its
  // creature is not. A face carries `castFace` for whoever casts it.
  const castableFacesOf = (card, zone) => { const faces = castableFaces(card, zone); return faces.length ? faces.map(i => faceForCast(card, i)) : [card]; };
  // A top-of-library permission is re-read per face: "creature spells" does
  // not reach an instant Adventure or a noncreature back face.
  const castFaces = [...castable.flatMap(card => card === top
    ? castableFacesOf(card, 'library').filter(face => canCastFromTop(state, face, side)).map(face => withTopPermission(state, face, side))
    : castableFacesOf(card, 'hand')),
    // EDHREC cluster 212 — a foretold card its owner may cast now (Saw It Coming);
    // cluster 216 — or an airbended one, for {2}.
    ...seatsOf(state).flatMap(seat => state[zoneKey(seat, 'Exile')] || []).filter(c => permissionCastCost(c) && castableFromExile(c, state, side))];
  for (const card of castFaces) {
    // EDHREC cluster 552 — a card cast by sneak in its caster's declare
    // blockers step, whatever its type (engine/sneak.js): a play there.
    if (!anySpeed && sneakAvailable(card, state, side) && (state[z.hand] || []).some(c => c.instanceId === card.instanceId) && !printedCastTimingProblem({ ...card, sneaked: true }, state, side, 'hand') &&
        !ruledOutByTargeting(card, state, side) && canPay(state, side, effectiveCost(card, parseManaCost(sneakCostOf(card)), state, side), untapped, card)) {
      found.spells.push({ card, free: false, sneaked: true });
      if (firstOnly) return found;
      continue;
    }
    if (!anySpeed && offeringAvailable(card, state, side) && !printedCastTimingProblem({ ...card, offered: true }, state, side, 'hand') &&
        !ruledOutByTargeting(card, state, side) &&
        offeringCandidates(card, state, side).some(sac =>
          canPay(state, side, effectiveCost({ ...card, offered: true }, parseManaCost(permissionCastCost(card) || card.manaCost), state, side, { sacrificeIds: [sac.instanceId] }), untapped, card))) {
      found.spells.push({ card, free: false, offered: true });
      if (firstOnly) return found;
      continue;
    }
    if (!anySpeed && !canCastAtInstantSpeed(card, state, side)) continue;
    if (anySpeed && /\bland\b/i.test(String(card?.typeLine || ''))) continue;   // played, not cast
    // EDHREC cluster 132 — the printed cast limits and locks (Archon of
    // Emeria, Teferi, Void Winnower; Silence, Kutzil, Drannith too).
    if (printedCastTimingProblem(card, state, side, top && card.instanceId === top.instanceId ? 'library' : 'hand')) continue;
    if (ruledOutByTargeting(card, state, side)) continue;
    if ((canCastFree(card, state, side) || card.castPermission?.zone === 'library' && (Number(state[zoneKey(side,'Life')]) || 0) >= permissionLifeCost(card, state, side)) &&
        canPay(state,side,effectiveCost(card,parseManaCost(''),state,side),untapped,card)) {
      found.spells.push({ card, free: true });
      if (firstOnly) return found;
      continue;
    }
    if (card.castPermission?.zone !== 'library' && canPay(state, side, effectiveCost(card, parseManaCost(permissionCastCost(card) || card.manaCost), state, side), untapped, card)) {
      found.spells.push({ card, free: false });
      if (firstOnly) return found;
      continue;
    }
    // EDHREC cluster 552 — or for its web-slinging cost, a tapped creature to return.
    if (webSlingingAvailable(card, state, side) && canPay(state, side, effectiveCost(card, parseManaCost(webSlingingCostOf(card, state, side)), state, side), untapped, card)) {
      found.spells.push({ card, free: false, webSlung: true });
      if (firstOnly) return found;
      continue;
    }
    // EDHREC cluster 120 — or for its pitch cost (Force of Will with the
    // lands tapped out): its condition, its payments, and any mana it names.
    const pitch = pitchOf(card);
    if (pitch && pitchAvailable(card, state, side) &&
        canPay(state, side, effectiveCost(card, pitch.mana || parseManaCost(''), state, side), untapped, card)) {
      found.spells.push({ card, free: false, pitched: true });
      if (firstOnly) return found;
    }
  }

  for (const {commander:physicalCommander,taxCount} of commandersInZone(state[z.cmd])) for (const commander of castableFacesOf(physicalCommander, 'command')) {
    if ((!anySpeed && !canCastAtInstantSpeed(commander, state, side)) || ruledOutByTargeting(commander, state, side) ||
      printedCastTimingProblem(commander, state, side, 'command')) continue;
    const cost = effectiveCost(commander,
      getCommanderCost(commander, taxCount), state, side);
    if (canPay(state, side, cost, untapped, commander)) {
      found.spells.push({ card: commander, free: false });
      if (firstOnly) return found;
      continue;
    }
    // Its alternative cost, and the tax on top of it (CR 118.9d, 903.8 — Sephara).
    const pitch = pitchOf(commander);
    if (pitch && pitchAvailable(commander, state, side) &&
        canPay(state, side, effectiveCost(commander, getCommanderCost({ ...commander, manaCost: pitchManaText(pitch) }, taxCount), state, side), untapped, commander)) {
      found.spells.push({ card: commander, free: false, pitched: true });
      if (firstOnly) return found;
    }
  }

  // Activated abilities. Mana abilities are already excluded by
  // activatableAbilities — they resolve immediately and never use the stack,
  // so tapping a land is not a response. Sorcery-speed abilities (equip,
  // loyalty, "activate only as a sorcery") are not responses either.
  // 0.7.21 ZH — one map for the walk: the targets below read it, and a
  // permanent that lost all its abilities has nothing to activate.
  const respStatics = computeStatics(state);
  const abilitySources = [...battlefield.map(card => ({ card, zone: 'battlefield', abilities: activatableAbilities(card, respStatics) })),
    ...(state[zoneKey(side, 'Graveyard')] || []).map(card => ({ card, abilities: graveyardActivatableAbilities(card).filter(a => a.kind !== 'mana') })),
    // EDHREC cluster 124 — ninjutsu from the hand (commander ninjutsu: the
    // command zone). Only ninjutsu: cycling and channel are not the plays a
    // stop waits for, and counting them would stop the table everywhere.
    // EDHREC cluster 554 — and forecast, which can be activated only in its
    // owner's upkeep (validateCosts reads that), so it opens no other window.
    ...(state[z.hand] || []).map(card => ({ card, zone: 'hand', abilities: handActivatableAbilities(card).filter(a => a.keyword === 'ninjutsu' || a.keyword === 'forecast') })),
    ...commandersInZone(state[z.cmd]).map(({ commander }) => ({ card: commander, zone: 'command', abilities: handActivatableAbilities(commander).filter(a => a.keyword === 'ninjutsu' && a.commanderNinjutsu) }))];
  for (const { card, zone, abilities } of abilitySources) {
    if (zone === 'battlefield' && (card.activationLocked)) continue;
    for (const ability of abilities) {
      if (!anySpeed && ability.timing === 'sorcery') continue;
      if (banksMana(ability)) continue;
      if (!validateCosts(ability, card, state, side, { manaSolvable: true }).ok) continue;
      // 0.6.3 H6b — an ability with a READABLE target spec and no legal target
      // cannot be activated at all (CR 601.2c), so it is not a response. The
      // spell walk has narrowed this way since 0.5.x (ruledOutByTargeting);
      // this loop never did, so priority offered a stop for a play that then
      // dead-ended on H6's refusal. An UNREADABLE spec is not evidence of "no
      // target" — only a spec we can read may narrow.
      // EDHREC cluster 517 — with the source, which Tinder Wall's "creature
      // it's blocking" is read from.
      const abilitySpec = triggerTargetSpec(ability, card);
      const zoneTarget=['damageTargets','players','graveyard','stack'].includes(abilitySpec?.zone);
      if(zoneTarget && abilitySpec.min!==0 && !zoneTargetCandidates(state,{...abilitySpec,sourceCard:card},side).length)continue;
      if (abilitySpec && !zoneTarget && abilitySpec.zone !== 'stack') {
        const { legalIds } = legalTargets({
          spec: abilitySpec, source: card, sourceController: side,
          fields: fieldsOf(state),
          staticsMap: computeStatics(state)
        });
        if (legalIds.size === 0) continue;
      }
      const cost = manaCostOf(ability, state, side);
      if (cost && !canPay(state, side, cost, manaSourcesFor(untapped, ability, card),null,ability,card)) continue;
      found.abilities.push({ card, ability });
      if (firstOnly) return found;
    }
  }

  return found;
};

// EDHREC cluster 143 (review) — a {T} ability whose only effect is a Treasure
// (Bootleggers' Stash's lands) banks mana as a mana ability does; counting it
// as a response would stop the table on every land.
const banksMana = ability => (ability.costs || []).length === 1 && ability.costs[0].kind === 'tap' &&
  (ability.effects || []).length > 0 && ability.effects.every(e => e.kind === 'token' && /\btreasure\b/i.test(e.subtype || ''));

/** Does `side` have any legal instant-speed play right now? */
export const canRespond = (state, side) => {
  const found = respondableOptions(state, side, { firstOnly: true });
  return found.spells.length > 0 || found.abilities.length > 0 || (found.specialActions?.length||0) > 0;
};
