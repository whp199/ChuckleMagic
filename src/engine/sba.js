// State-based actions (0.2.2 Q2). runStateBasedActions(state) is called
// after every mutation application, combat resolution, and counter change.
// It enforces the rules that the game otherwise ignores:
//
//   - Creatures with effective toughness <= 0 die (through MOVE_CARD so the
//     `dies` event fires for Blood Artist-class observers).
//   - Tokens that leave the battlefield cease to exist (already handled at
//     the move site; here as a safety sweep for stray token cards).
//   - Orphaned auras follow their host to the graveyard, and an Aura whose
//     host is no longer something it can enchant goes there too (CR 704.5m,
//     both arms — the 0.2.1 sweepOrphanedAuras; the illegal-object arm is
//     0.8.5 S19, when Oko's +1 turned an enchanted Sol Ring into an Elk and
//     the "Enchant artifact" Aura on it stayed).
//   - An Equipment whose host left, an Equipment that is also a creature, and
//     an attached permanent that is no longer an Aura, Equipment or
//     Fortification become unattached and stay (CR 704.5n, 301.5c, 704.5p —
//     equipment.js `unattachReason`; 0.8.5 S19 for the last two, when Oko's
//     +1 turned an attached Equipment into an Elk that stayed on its host).
//   - The legend rule (CR 704.5j, 0.8.5 S19): a player who controls two or
//     more legendary permanents with the same name keeps one; the rest go to
//     their owners' graveyards (tokens cease to exist). The AI keeps by a
//     stated policy; the human is asked when the duplicates differ.
//
// Returns a new state. Pure; loops until stable (an SBA death can orphan an
// aura, which is itself an SBA).

import { settleMergedPiles } from './mutate';
import { creatureTypeNames } from './creatureTypeEffects';
import { ringLevel, isRingBearer } from './theRing';
import { isInstructionParkKey } from './resumers';
import { updateCityBlessing } from './ascend';
import { updateEnduringStory } from './storied';
import { syncPrepared } from './prepare';
import { canFlip } from './transform';
import { settleDayNight } from './dayNight';
import {settleLinkedControl} from './linkedControl';
import { settleTappedHolds } from './tappedHolds';
import {settleLinkedPhasing} from './phasing';
import { sweepControlAuras, controlAuraLost } from './controlAuras';
import {observeGraveyardArrivals} from './graveyardArrivals';
import {deathDestination,deathExileCard} from './deathDestination';
import { canRegenerate, regenerateCard } from './regeneration';
import { umbraArmorFor, umbraSaved } from './umbraArmor';
import { observeTargetEvents } from './targetEvents';
import { IDENTITY_FIELDS } from './identity';
import { getStats, normalizeCounters, hasKeywordWithStatics } from '../services/rules';
import { computeStatics, staticsFor, legendRuleExemptionOf, hasLostAllAbilities, currentNames } from './statics';
import { effectiveTypeLine } from './replacements';
import { emitPermanentLeft, asOneDeparture, orderSimultaneousTriggers,stackPendingTappedTriggers, emitEvent, EVENT_CATALOG, NON_OWNER_CONTROL_SUFFIX, NO_COUNTERS_SUFFIX, noCountersTriggerType, CONTROL_NONE_SUFFIX, controlNoneOf, FLIP_STATE_SUFFIX, flipStateOf, COUNTER_THRESHOLD_SUFFIX, counterThresholdOf, TYPE_THRESHOLD_SUFFIX, typeThresholdOf, emitUnattached, emitDayNight, printsStateTrigger } from './events';
import {collectTappedTriggers,queueTappedTriggers} from './tappedTriggers';
import { sweepOrphanedAuras } from './auras';
import { sweepOrphanedEquipment } from './equipment';
import { sweepSoulbondPairs } from './soulbond';
import { sweepRedundantRoles } from './roles';
import { sweepSpeed } from './speed';
import { tellUntoldTriggers } from './untoldTriggers';
import { sweepDeadPlaneswalkers } from './planeswalkers';
import { sweepBattles, isSiege, hasKnownDefense, defenseOf, siegeDefeatTrigger } from './battles';
import { generateInstanceId } from '../services/gameEngine';
import { sweepFinishedSagas } from './sagas';
import { sweepCompletedDungeons } from './venture';
import { ownerOf, revertControlWhere } from './ownership';
import { untilLeavesDue } from './linkedExile';
import { returnUntilLeaves } from './mutations';
import { activeForPriority } from './priorityCore';
// Four-seat series, step 1A — every battlefield at the table, through the
// seat vocabulary: the toughness sweep walks `seatsOf`, the control-revert
// predicate asks which SEAT holds a permanent, and "still in play" is a
// question over every field (`allOf`). At N=2 every read is the two-key one.
import { seatsOf, zoneKey, allOf, seatOfPermanent, seatIsAi, labelFor, isSeatId, isEliminated } from './seats';
// 0.8.5 S19 — the legend rule's human choice parks on the card-pick slot with
// a continuation, and is answered through requests.js's one resume channel;
// this module registers the key at load, as resolution.js does for its rungs.
import { registerResumer } from './resumers';
// Four-seat series, step 2D — a seat that loses leaves the game (CR 800.4a)
// as soon as it loses, which is inside this loop: every loser of one check
// in one sweep, and only while at least two seats remain (elimination.js).
import { sweepEliminatedSeats } from './elimination';
import { rememberText } from './rememberedReads';
import { saying } from './fieldTexts';

// 0.7.21 ZH — through the derived line, so a creature a transform Aura turned
// into a land (Imprisoned in the Moon) is not checked for lethal toughness,
// and a 0/1 it made of something IS.
const isCreature = (card, statics = null) => effectiveTypeLine(card, statics).toLowerCase().includes('creature');

// A creature with no printed toughness (test stubs, non-creature shells)
// isn't subject to the toughness SBA — there is no baseline to check.
const hasPrintedToughness = (card) => card.toughness !== null && card.toughness !== undefined;


// ---------------------------------------------------------------------------
// The legend rule — CR 704.5j (0.8.5 S19).
//
// "If a player controls two or more legendary permanents with the same name,
// that player chooses one of them, and the rest are put into their owners'
// graveyards." Reported from a real game: Esix's replacement copied the
// opponent's legendary commander, Parallel Lives doubled it, and both token
// copies stayed on the battlefield — the engine had never had this rule.
//
// What it is and is not. It is a state-based action: no trigger, no stack,
// checked wherever the other SBAs are (this sweep runs inside the same
// fixed-point loop). It is PER PLAYER — two controllers may each keep one.
// Names compare exactly (a token copy carries the copied name). "Legendary"
// is the supertype on the object's own type line: a token copy's line is
// `Token Legendary Creature — …`, an animated permanent keeps its supertypes
// (CR 205.4), and the derived line a transform Aura writes (`effectiveTypeLine`)
// is not consulted — it replaces the whole line and would strip a supertype
// the CR keeps.
//
// THE CHOICE IS THE CONTROLLER'S, made as the action is performed:
//
//   · an AI seat (the opponent, an extra seat, the AI-played human chair —
//     `seatIsAi`, never `=== 'player'`) keeps by the policy in
//     LEGEND_CRITERIA, in that order: the CARD over a token copy (the card
//     comes back — to the graveyard, to the command zone; a token is gone for
//     good), then its OWN card over a stolen one (a steal is often for the
//     turn, and the stolen one binned is the opponent's card in the
//     opponent's graveyard), then the most counters (-1/-1 counted against),
//     then the most attachments (an Aura on it is lost with it), then the
//     untapped one, then the one without summoning sickness, and finally —
//     every criterion tied — the one that entered LAST, by the entry ordinal
//     the applier stamps (`enteredAt`; the newest is the one its player just
//     made). Never the array index: battlefield order is presentation-only
//     (services/reorderBattlefield.js names this rule as the one that must
//     carry its own field); a hand-built board (a scenario spec, a fixture)
//     carries no ordinal and reads its stated order. The log names the
//     criterion that decided.
//   · the HUMAN seat is ASKED when the duplicates differ on any criterion
//     (token vs card, ownership, counters, attachments, tapped, sickness): a
//     card pick over the duplicates, action `keepLegend`, parked on the
//     card-pick slot exactly as a clone's enter-as-copy pick is — with the
//     continuation fields requests.js resumes through, so Tabletop answers it
//     with `resumeRequest` and the engine bins the rest itself. Cancel (an
//     empty answer) keeps the one the policy would have. The one case that
//     is NOT asked: duplicates IDENTICAL in every field but identity (the
//     instance id and the entry ordinal) — two tokens minted at once — where
//     the newest is kept and the log says so; a question whose answers are
//     the same state is not a question. Anything else on the object — marked
//     damage, combat status, a chosen colour, a delayed-trigger stamp —
//     makes them different objects, the policy criteria tied or not, and the
//     controller chooses (the verifier's point: the states differ, so the
//     choice is real). The policy's tie-break keeps the newest for an AI
//     seat, and the log then says just "the newest".
//
// The departure is the one the other SBA deaths take: the pile is written
// here (a token ceases to exist; a card goes to its OWNER's graveyard, CR
// 400.3) and `emitPermanentLeft` announces it, so `dies` / `leaves` listeners
// see a legend-ruled permanent as they see a toughness death.

/** The pick action Tabletop's completion routes to `resumeRequest`. */
export const LEGEND_PICK_ACTION = 'keepLegend';
/** The resumer key the parked request carries. */
export const LEGEND_RESUME_KEY = 'legendRule';

const LEGENDARY_RE = /\blegendary\b/i;

/** Does the object's own type line carry the Legendary supertype? */
export const isLegendaryPermanent = (card) => LEGENDARY_RE.test(String(card?.typeLine || ''));

/**
 * `[{ name, cards }]` — every name under which `field` holds two or more
 * legendary permanents, the cards in battlefield order.
 */
export const legendGroupsOn = (field, isLegend = isLegendaryPermanent, nameOf = card => card.name) => {
  const byName = new Map();
  (field || []).forEach(card => {
    if (!card || !isLegend(card)) return;
    const name = String(nameOf(card) || '');
    if (!name) return;
    if (!byName.has(name)) byName.set(name, []);
    byName.get(name).push(card);
  });
  return [...byName.entries()]
    .filter(([, cards]) => cards.length >= 2)
    .map(([name, cards]) => ({ name, cards }));
};

// Counters as a single number: every kind counts for, -1/-1 against.
const counterValue = (card) => Object.entries(normalizeCounters(card))
  .reduce((n, [kind, v]) => n + (kind === '-1/-1' ? -v : v), 0);

// Auras and Equipment attached to this permanent, on any battlefield.
const attachmentCount = (state, card) =>
  allOf(state, 'Battlefield').filter(c => c && c.attachedTo === card.instanceId).length;

/**
 * The policy, in the order it decides. Each criterion reads a number off a
 * duplicate (`side` is the controller); a HIGHER number is kept. The label
 * is what the log says.
 */
export const LEGEND_CRITERIA = Object.freeze([
  { label: 'the card over the token copy', read: (state, card) => (card.isToken ? 0 : 1) },
  { label: 'its own over a stolen one', read: (state, card, side) => (ownerOf(card, side) === side ? 1 : 0) },
  { label: 'the one with the most counters', read: (state, card) => counterValue(card) },
  { label: 'the one with the most attachments', read: (state, card) => attachmentCount(state, card) },
  { label: 'the untapped one', read: (state, card) => (card.tapped ? 0 : 1) },
  { label: 'the one without summoning sickness', read: (state, card) => (card.summoningSickness ? 0 : 1) }
]);

// The fields that name an object rather than describe it: two tokens of one
// mint differ in exactly these (the applier's id and entry ordinal). Every
// other field is the object's state, and a difference in any of them is a
// difference the controller may care about.
// 0.8.5 — shared with the table's stacking (src/engine/identity.js): the
// legend rule's "indistinguishable" and the stack's "identical" are one notion.


// A canonical serialisation — keys sorted, `undefined` dropped as JSON drops
// it — so two objects built in different key orders compare equal, and a
// field left undefined equals one never written.
const canonical = (value) => {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort()
      .filter(k => value[k] !== undefined)
      .map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  }
  return value === undefined ? 'null' : JSON.stringify(value);
};

/** The object's state with its identity stripped, as one comparable string. */
const stateSignature = (card) => {
  const rest = { ...(card || {}) };
  IDENTITY_FIELDS.forEach(k => { delete rest[k]; });
  return canonical(rest);
};

/**
 * Which duplicate `side` keeps by policy, and why: `{ keep, reason,
 * distinguishable }`. Lexicographic over LEGEND_CRITERIA; a full tie keeps
 * the newest — the highest entry ordinal (`enteredAt`, stamped by the
 * applier), and among unstamped objects (a hand-built board) the last in the
 * board's stated order. `distinguishable` is false exactly when the
 * duplicates are the same object in every field but identity — not merely
 * when every policy criterion tied: a damaged one beside an undamaged one,
 * an attacker beside a bystander, tie on the policy and are still two
 * different things to choose between. The human is not asked only then.
 */
export const legendKeepFor = (state, cards, side) => {
  const scored = (cards || []).map((card, index) => ({
    card, index, values: LEGEND_CRITERIA.map(c => c.read(state, card, side))
  }));
  const best = scored.reduce((a, b) => {
    for (let i = 0; i < LEGEND_CRITERIA.length; i += 1) {
      if (b.values[i] !== a.values[i]) return b.values[i] > a.values[i] ? b : a;
    }
    const byEntry = (b.card.enteredAt || 0) - (a.card.enteredAt || 0);
    if (byEntry !== 0) return byEntry > 0 ? b : a;
    return b.index > a.index ? b : a;
  });
  const decidedBy = LEGEND_CRITERIA.findIndex((_, i) => scored.some(s => s.values[i] !== best.values[i]));
  if (decidedBy < 0) {
    const signature = stateSignature(best.card);
    const identical = scored.every(s => stateSignature(s.card) === signature);
    return identical
      ? { keep: best.card, distinguishable: false, reason: `the newest — the ${scored.length} are indistinguishable` }
      : { keep: best.card, distinguishable: true, reason: 'the newest' };
  }
  return { keep: best.card, distinguishable: true, reason: LEGEND_CRITERIA[decidedBy].label };
};

/**
 * Keep `keep`, bin every other card of `group` off `side`'s battlefield
 * through the SBA departure funnel. Logs the rule's line.
 */
const binLegendDuplicates = (state, side, group, keep, reason, ctx = {}) => {
  const fieldKey = zoneKey(side, 'Battlefield');
  const gone = group.cards.filter(c => c.instanceId !== keep.instanceId);
  const goneIds = new Set(gone.map(c => c.instanceId));
  let updated = {
    ...state,
    [fieldKey]: (state[fieldKey] || []).filter(c => !goneIds.has(c.instanceId)),
    logHistory: [...(state.logHistory || []),
      `[Legend Rule] ${labelFor(side)} keeps "${group.name}" (${reason}) and puts ${gone.length} into the graveyard.`]
  };
  gone.forEach(card => {
    const destination=deathDestination(state,card,side);
    if (card.isToken) {
      updated = { ...updated, logHistory: [...updated.logHistory, `Token "${card.name}" ceases to exist.`] };
    } else {
      // CR 400.3: the OWNER's graveyard, whoever controlled it.
      const graveKey = zoneKey(ownerOf(card, side), destination);
      updated = { ...updated, [graveKey]: [...(updated[graveKey] || []), destination==='Exile'?deathExileCard(state,card,side):card] };
    }
    updated=observeGraveyardArrivals(state,updated,ctx);
    // The one departure funnel — `dies` (tokens touch the yard first) and
    // `leavesBattlefield` name the CONTROLLER, as for a toughness death.
    updated = emitPermanentLeft(updated, card, side, { ...ctx, beforeBattlefieldState: state },{toGraveyard:destination==='Graveyard'}).state;
  });
  return updated;
};

// Is a keep for this seat and name already waiting on the card-pick slot
// (the head or any chained link)? The sweep runs after every mutation batch
// and must not ask twice.
const legendPickPending = (state, side, name) => {
  for (let req = state?.pendingCardPick; req && typeof req === 'object'; req = req.then) {
    if (req.action === LEGEND_PICK_ACTION && req.rider?.seat === side && req.rider?.name === name) return true;
  }
  return false;
};

// Park the human's keep. A pick already open (another question in the same
// resolution) gets this one CHAINED onto its `then` tail — the enactor's rule
// for a second request in one resolution — never overwritten.
const parkLegendPick = (state, side, group, verdict) => {
  const fieldKey = zoneKey(side, 'Battlefield');
  const n = group.cards.length;
  const others = n - 1;
  const slug = group.name.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const request = {
    type: 'cardPick', zone: fieldKey,
    candidateIds: group.cards.map(c => c.instanceId), count: 1, min: 1,
    action: LEGEND_PICK_ACTION,
    pickId: `legend_${side}_${slug}_${(state.logHistory || []).length}`,
    label: `the legend rule — choose which "${group.name}" to keep; the other ${others === 1 ? 'one goes' : `${others} go`} to the graveyard (Cancel keeps ${verdict.reason})`,
    sourceCardName: group.name,
    who: side,
    rider: { seat: side, name: group.name, keepId: verdict.keep.instanceId },
    // The continuation requests.js resumes through: a walk of ONE seat that
    // has already been asked — nothing remains, no earlier answers.
    audience: side, remainingSeats: [], answers: [], resumeKey: LEGEND_RESUME_KEY, mode: 'simultaneous'
  };
  const updated = {
    ...state,
    logHistory: [...(state.logHistory || []),
      `[Legend Rule] ${labelFor(side)} controls ${n} legendary permanents named "${group.name}" and chooses which to keep.`]
  };
  if (updated.pendingCardPick && typeof updated.pendingCardPick === 'object') {
    const head = { ...updated.pendingCardPick };
    let tail = head;
    while (tail.then) { tail.then = { ...tail.then }; tail = tail.then; }
    tail.then = request;
    return { ...updated, pendingCardPick: head };
  }
  return { ...updated, pendingCardPick: request };
};

/**
 * The legend-rule pass over every seat. Returns `{ state, changed }`;
 * `changed` is true when something LEFT a battlefield (a parked question
 * changes no zone and does not keep the fixed point running).
 */
// EDHREC cluster 138 — "The "legend rule" doesn't apply to permanents you
// control." (Mirror Box, Sakashima): the side is exempt while a live source
// with that line, abilities intact, is on its battlefield. The text is
// scanned before the statics, because SBAs run often.
const exemptsLegends = rememberText(text => text.split('\n').some(legendRuleExemptionOf));
const legendRuleExempt = (state, side) => {
  const field = state?.[zoneKey(side, 'Battlefield')] || [];
  const holders = saying(field, exemptsLegends).filter(c => !c.phasedOut);
  if (!holders.length) return false;
  const statics = computeStatics(state);
  return holders.some(c => !statics.get(c.instanceId)?.losesAbilities);
};

export const sweepLegendRule = (state, ctx = {}) => {
  let updated = state;
  let changed = false;
  seatsOf(state).forEach(side => {
    if (legendRuleExempt(updated, side)) return;
    // EDHREC cluster 131 — a Ring-bearer is legendary too.
    const groups = legendGroupsOn(updated[zoneKey(side, 'Battlefield')], c => isLegendaryPermanent(c) || (ringLevel(updated, side) >= 1 && isRingBearer(c, side)), currentNames(updated));
    groups.forEach(group => {
      const verdict = legendKeepFor(updated, group.cards, side);
      if (seatIsAi(updated, side) || !verdict.distinguishable) {
        updated = binLegendDuplicates(updated, side, group, verdict.keep, verdict.reason, ctx);
        changed = true;
        return;
      }
      if (legendPickPending(updated, side, group.name)) return;
      updated = parkLegendPick(updated, side, group, verdict);
    });
  });
  return { state: updated, changed };
};

// The card-pick slot's chained follow-up (`then` — the enactor's rule for a
// second request in one resolution, and how a second name group parked in
// the same sweep waits its turn). requests.js released the WHOLE slot when
// it resumed the head, chain and all; it goes back before anything else
// happens, so the re-sweep below finds the second group's keep still pending
// and neither asks nor logs it again (the verifier's doubled line). Only
// into an empty slot — never over a request that landed meanwhile.
const restoreChain = (state, request) =>
  (request?.then && typeof request.then === 'object' && !state?.pendingCardPick)
    ? { ...state, pendingCardPick: request.then }
    : state;

/**
 * The human answered (or the request was dropped): keep the chosen duplicate
 * — the policy's when nothing was chosen — and bin the rest, then run the
 * other SBAs (an Aura on a binned legend is now orphaned). The group is
 * re-read LIVE off the battlefield: the request may have crossed a save.
 */
const settleLegendPick = (parked, request, batch, ctx = {}) => {
  const state = restoreChain(parked, request);
  const seat = request?.rider?.seat || request?.audience;
  const side = isSeatId(seat) ? seat : 'player';
  const name = request?.rider?.name || request?.sourceCardName;
  if (legendRuleExempt(state, side)) return state;
  const group = legendGroupsOn(state?.[zoneKey(side, 'Battlefield')], c => isLegendaryPermanent(c) || (ringLevel(state, side) >= 1 && isRingBearer(c, side)), currentNames(state)).find(g => g.name === name);
  if (!group) return state;
  const answered = (batch || []).find(a => a && a.answer !== null && a.answer !== undefined)?.answer;
  const first = Array.isArray(answered) ? answered[0] : answered;
  const chosenId = typeof first === 'string' ? first : first?.instanceId;
  const chosen = group.cards.find(c => c.instanceId === chosenId) || null;
  const verdict = legendKeepFor(state, group.cards, side);
  const keep = chosen || verdict.keep;
  const reason = chosen ? 'the one chosen' : `${verdict.reason} — no choice was made`;
  return runStateBasedActions(binLegendDuplicates(state, side, group, keep, reason, ctx));
};

registerResumer(LEGEND_RESUME_KEY, (request, ctx) => ({
  // Never asked: the walk this request parked has no seat left to decide.
  decide: () => null,
  settle: (state, batch) => settleLegendPick(state, request, batch, ctx)
}));

/**
 * One SBA pass. Returns { state, changed }.
 */
const sbaPass = (state,ctx={}) => {
  let updated = state;
  let changed = false;

  // Stats read THROUGH the statics layer. The fixed-point loop below has
  // always promised "an SBA death can drop an anthem's power, flipping
  // another creature to lethal" — but this read never consulted statics, so
  // anthem toughness was invisible here, and a star P/T creature
  // (toNumber('*') → 0) died the instant it entered, its CDA never
  // consulted. computeStatics owns both answers now; a star whose CDA is
  // unreadable carries no base and getStats' 0/1-style fallback keeps it
  // alive rather than letting the engine destroy it over an invented 0.
  const statics = computeStatics(state);
  const statsOf = (card) => getStats(card, staticsFor(statics, card));
  const deaths = [];
  const umbraUnattach = [];

  seatsOf(state).forEach(side => {
    const fieldKey = zoneKey(side, 'Battlefield');
    const field = updated[fieldKey] || [];
    const dying = [];
    const staying = [];
    field.forEach(card => {
      const toughness = statsOf(card).toughness;
      const lethalDamage = ((card.damageMarked > 0 && card.damageMarked >= toughness) || card.damageDeathtouch) &&
        !hasKeywordWithStatics(card, 'indestructible', statics);
      if (!card.phasedOut && isCreature(card, statics) && (hasPrintedToughness(card)||Number.isFinite(statics.get(card.instanceId)?.baseToughness)) && (toughness <= 0 || lethalDamage)) {
        if (toughness > 0 && lethalDamage && canRegenerate(card)) {
          staying.push(regenerateCard(card));changed=true;
          updated={...updated,logHistory:[...updated.logHistory,`[SBA] "${card.name}" regenerates instead of dying from lethal damage.`]};
        } else if (toughness > 0 && lethalDamage && umbraArmorFor(updated, card)) {
          // EDHREC cluster 171 — umbra armor: the damage is removed and the
          // Aura, unattached here, goes to the graveyard on the next pass.
          const umbra = umbraArmorFor(updated, card);
          staying.push(umbraSaved(card)); changed = true;
          umbraUnattach.push(umbra.instanceId);
          updated={...updated,logHistory:[...updated.logHistory,`[Umbra armor] "${umbra.name}" is destroyed instead of "${card.name}".`]};
        } else dying.push(card);
      } else {
        staying.push(card);
      }
    });
    if (dying.length === 0) {
      if (staying.some((c,i)=>c!==field[i])) updated={...updated,[fieldKey]:staying};
      return;
    }

    changed = true;
    updated = { ...updated, [fieldKey]: staying };
    dying.forEach(card => {
      const destination=deathDestination(state,card,side);
      updated = {
        ...updated,
        logHistory: [...updated.logHistory, statsOf(card).toughness <= 0
          ? `[SBA] "${card.name}" has toughness ${statsOf(card).toughness} and dies.`
          : `[SBA] "${card.name}" has lethal damage marked and dies.`]
      };
      if (card.isToken) {
        updated = {
          ...updated,
          logHistory: [...updated.logHistory, `Token "${card.name}" ceases to exist.`]
        };
      } else {
        // 0.3.2 T2 / CR 400.3: to its OWNER's graveyard, not the graveyard of
        // whoever happened to control it when it died.
        const graveKey = zoneKey(ownerOf(card, side), destination);
        updated[graveKey] = [...(updated[graveKey] || []), destination==='Exile'?deathExileCard(state,card,side):card];
      }
      // The `dies` event still names the CONTROLLER — Blood Artist watches the
      // side that lost the creature, not the side that owns the cardboard.
      // 0.6.6 L2 — through the one departure funnel, so a creature swept by an
      // SBA announces its leaving as well as its death.
      if(destination==='Exile')updated={...updated,logHistory:[...updated.logHistory,`[Replacement] "${card.name}" is exiled instead of dying.`]};
      deaths.push({ card, side, destination });
    });
  });

  // EDHREC cluster 171 — the umbra Auras that took a lethal-damage death.
  if (umbraUnattach.length) seatsOf(updated).forEach(seat => {
    const k = zoneKey(seat, 'Battlefield');
    if ((updated[k] || []).some(a => umbraUnattach.includes(a.instanceId)))
      updated = { ...updated, [k]: updated[k].map(a => umbraUnattach.includes(a.instanceId) ? { ...a, attachedTo: null } : a) };
  });
  updated=observeGraveyardArrivals(state,updated,ctx);
  for (const { card, side, destination } of deaths) {
    updated = emitPermanentLeft(updated, card, side, { ...ctx,beforeBattlefieldState: state },{toGraveyard:destination==='Graveyard'}).state;
  }
  updated = orderSimultaneousTriggers(updated, state.stack);
  updated = queueTappedTriggers(updated,collectTappedTriggers(state,updated));
  return { state: updated, changed };
};

/**
 * Run state-based actions to a fixed point. Call after anything that can
 * change stats or attachments: applyMutations, combat damage, counter
 * changes, statics sources entering/leaving.
 */
// EDHREC cluster 152 — the state triggers (CR 603.8): Bronze Bombshell's
// "When a player other than this creature's owner controls it", checked with
// the state-based actions whatever put the permanent under that control (a
// put under an opponent's control, a steal, an exchange). One waiting on the
// stack is not raised again; none is raised while a resolution waits on a
// question — the next check, once it has finished, raises it.
const saysStateTrigger = rememberText(text => printsStateTrigger(text));
const raiseStateTriggers = (state, ctx) => {
  if (state.pendingResolutionChoice) return state;
  let next = state;
  for (const seat of seatsOf(state)) {
    if (isEliminated(state, seat)) continue;
    for (const card of state[zoneKey(seat, 'Battlefield')] || []) {
      // EDHREC cluster 523 — an Equipment that became unattached
      // (equipment.js noteUnattach): its trigger, once for each permanent it left.
      if (card.unattachedFrom?.length) {
        const key = zoneKey(seat, 'Battlefield'), cleared = c => { const clean = { ...c }; delete clean.unattachedFrom; return clean; };
        next = { ...next, [key]: (next[key] || []).map(c => c.instanceId === card.instanceId ? cleared(c) : c) };
        if (!card.phasedOut) next = emitUnattached(next, cleared(card), seat, card.unattachedFrom, ctx);
      }
      // EDHREC cluster 544 — a Siege whose last defense counter is gone
      // (CR 310.11b): its defeat trigger, once for this object.
      if (!card.phasedOut && isSiege(card) && !card.defeated && hasKnownDefense(card) && defenseOf(card) <= 0 &&
        !staticsFor(computeStatics(next), card).losesAbilities) {
        const key = zoneKey(seat, 'Battlefield'), defeated = { ...card, defeated: true };
        next = { ...next, [key]: (next[key] || []).map(c => c.instanceId === card.instanceId ? defeated : c),
          stack: [...(next.stack || []), siegeDefeatTrigger(defeated, seat, generateInstanceId)],
          logHistory: [...next.logHistory, `[Battle] "${card.name}" is defeated — its last defense counter is removed.`] };
      }
      // EDHREC cluster 179 — Dark Depths with no ice counters left.
      const watches = !card.phasedOut && saysStateTrigger(card.rulesText || '');
      const kind = watches && noCountersTriggerType(card);
      if (kind && !(normalizeCounters(card)[kind] > 0) && !(next.stack || []).some(i => i.card?.instanceId === `${card.instanceId}${NO_COUNTERS_SUFFIX}`) &&
        !staticsFor(computeStatics(next), card).losesAbilities)
        next = emitEvent(next, { type: 'noCounters', controller: seat, subject: card }, { ...ctx, forceStackTriggers: true }).state;
      // EDHREC cluster 445 — Darksteel Reactor with twenty or more charge counters.
      const threshold = watches && counterThresholdOf(card);
      if (threshold && (normalizeCounters(card)[threshold.type] || 0) >= threshold.n &&
        !(next.stack || []).some(i => i.card?.instanceId === `${card.instanceId}${COUNTER_THRESHOLD_SUFFIX}`) &&
        !staticsFor(computeStatics(next), card).losesAbilities)
        next = emitEvent(next, { type: 'counterThreshold', controller: seat, subject: card }, { ...ctx, forceStackTriggers: true }).state;
      // EDHREC cluster 501 — Endrek Sahr with seven or more Thrulls beside it.
      const typed = watches && typeThresholdOf(card);
      if (typed && !(next.stack || []).some(i => i.card?.instanceId === `${card.instanceId}${TYPE_THRESHOLD_SUFFIX}`)) {
        const statics = computeStatics(next);
        const count = (next[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && creatureTypeNames(c, statics).includes(typed.subtype)).length;
        if (count >= typed.n && !staticsFor(statics, card).losesAbilities)
          next = emitEvent(next, { type: 'typeThreshold', controller: seat, subject: card }, { ...ctx, forceStackTriggers: true }).state;
      }
      // EDHREC cluster 535 — "When you control no Islands" (Dandân, Pirate
      // Ship): its controller's permanents as they are now, itself included.
      const none = watches && controlNoneOf(card);
      if (none && !(next.stack || []).some(i => i.card?.instanceId === `${card.instanceId}${CONTROL_NONE_SUFFIX}`)) {
        const statics = computeStatics(next);
        const has = (next[zoneKey(seat, 'Battlefield')] || []).some(c => !c.phasedOut && none.words.every(word => new RegExp(`\\b${word}\\b`, 'i').test(effectiveTypeLine(c, statics))));
        if (!has && !staticsFor(statics, card).losesAbilities)
          next = emitEvent(next, { type: 'controlNone', controller: seat, subject: card }, { ...ctx, forceStackTriggers: true }).state;
      }
      // EDHREC cluster 546 — a flip card's state trigger: its controller's
      // life total, or its own flying, as they are now (Rune-Tail, Student of
      // Elements). A permanent that cannot flip raises nothing.
      const watch = watches && canFlip(card) && flipStateOf(card);
      if (watch && !(next.stack || []).some(i => i.card?.instanceId === `${card.instanceId}${FLIP_STATE_SUFFIX}`)) {
        const statics = computeStatics(next);
        const holds = watch.kind === 'life' ? (Number(next[zoneKey(seat, 'Life')]) || 0) >= watch.min : hasKeywordWithStatics(card, watch.keyword, statics);
        if (holds && !staticsFor(statics, card).losesAbilities)
          next = emitEvent(next, { type: 'flipState', controller: seat, subject: card }, { ...ctx, forceStackTriggers: true }).state;
      }
      if (card.phasedOut || ownerOf(card, seat) === seat || !EVENT_CATALOG.nonOwnerControl.selfMatches(card)) continue;
      if ((next.stack || []).some(i => i.card?.instanceId === `${card.instanceId}${NON_OWNER_CONTROL_SUFFIX}`)) continue;
      next = emitEvent(next, { type: 'nonOwnerControl', controller: seat, subject: card }, { ...ctx, forceStackTriggers: true }).state;
    }
  }
  return next === state ? state : orderSimultaneousTriggers(next, state.stack);
};

// CR 704.5q — a permanent with +1/+1 and -1/-1 counters loses as many of each
// as it has of the fewer.
const withoutOpposedCounters = (state) => {
  let next = state;
  seatsOf(state).forEach(seat => {
    const key = zoneKey(seat, 'Battlefield'), logs = [];
    const field = (state[key] || []).map(c => {
      const held = c.counters && !c.phasedOut ? normalizeCounters(c) : null, n = held ? Math.min(Number(held['+1/+1']) || 0, Number(held['-1/-1']) || 0) : 0;
      if (n <= 0) return c;
      const counters = { ...held };
      ['+1/+1', '-1/-1'].forEach(kind => { if (counters[kind] > n) counters[kind] -= n; else delete counters[kind]; });
      logs.push(`"${c.name}": ${n} +1/+1 and ${n} -1/-1 counter(s) are removed from it together.`);
      return { ...c, counters };
    });
    if (logs.length) next = { ...next, [key]: field, logHistory: [...(next.logHistory || []), ...logs] };
  });
  return next;
};

// CR 610.3a — what an object just swept away held in exile "until it leaves
// the battlefield" returns right after it (Banisher Priest killed by damage).
const withUntilReturns = (swept,ctx) => untilLeavesDue(swept).length ? returnUntilLeaves(swept, activeForPriority(swept), ctx) : swept;
export const runStateBasedActions = (state,ctx={}) => isInstructionParkKey(state.pendingResolutionChoice?.resumeKey) ? state
  : withUntilReturns(asOneDeparture(state,ctx,open => sweepStateBasedActions(open,ctx)),ctx);
const sweepStateBasedActions = (state,ctx) => {
  let updated = state;
  // Fixed-point: an SBA death can drop an anthem's power, flipping another
  // creature to lethal. Cap iterations to avoid pathological loops.
  for (let i = 0; i < 8; i++) {
    // EDHREC cluster 551 — a merged permanent that left is its cards (CR 725.3, engine/mutate.js).
    updated = settleMergedPiles(updated);
    updated = settleLinkedControl(updated);
    // EDHREC cluster 535 — a hold whose source has untapped or left (engine/tappedHolds.js).
    updated = settleTappedHolds(updated);
    // EDHREC cluster 394 — a permanent held out until its source leaves (Oubliette).
    updated = settleLinkedPhasing(updated);
    updated = updateCityBlessing(updated);
    // EDHREC cluster 553 — an enduring story (engine/storied.js).
    updated = updateEnduringStory(updated);
    // EDHREC cluster 380 — prepared permanents and their castable copies (engine/prepare.js).
    updated = syncPrepared(updated);
    // EDHREC cluster 534 — day and night (engine/dayNight.js): a daybound
    // permanent makes it day while it is neither, and every daybound or
    // nightbound permanent shows the face the designation asks (CR 702.145c–g:
    // immediate, not a state-based action — settled here, before anyone acts).
    let lostMap = null;
    const dayNight = settleDayNight(updated, { hasAbilities: c => !hasLostAllAbilities(lostMap ||= computeStatics(updated), c) });
    if (dayNight.state !== updated) updated = orderSimultaneousTriggers(emitDayNight(dayNight.state, dayNight, { ...ctx, forceStackTriggers: true, deferTriggerAnnouncement: true }), updated.stack);
    const pass = sbaPass(updated,ctx);
    updated = withoutOpposedCounters(pass.state);
    // 0.3.2 T3: control granted by a permanent ends when that permanent leaves
    // the battlefield — Mind Control's aura being destroyed hands the creature
    // back. This is an SBA rather than a trigger, which is also why it belongs
    // inside the fixed-point loop: the aura may itself have died this pass.
    const control = revertControlWhere(updated, (card) => {
      if (!card.controlSourceId) return false;
      const stillInPlay = allOf(updated, 'Battlefield').some(c => c.instanceId === card.controlSourceId);
      if (!stillInPlay) return true;
      // EDHREC cluster 241 — a control Aura that no longer enchants it.
      if (controlAuraLost(updated, card)) return true;
      // 0.7.4 T3 — the "you control this creature" half of the condition:
      // presence in play is not enough — the SOURCE must still sit on the
      // same battlefield side as the permanent it took. If Mind Flayer is
      // itself stolen, its dominated creature goes home. Both are the SEAT
      // whose battlefield holds the object (the taken permanent is on a
      // field by construction; the source is, `stillInPlay` just said so).
      const takenSide = seatOfPermanent(updated, card.instanceId);
      const sourceSide = seatOfPermanent(updated, card.controlSourceId);
      return takenSide !== sourceSide;
    });
    if (control.changed) {
      updated = {
        ...control.state,
        logHistory: [
          ...control.state.logHistory,
          // 0.7.4 review — say WHY it went home. The T3 side-check also
          // reverts when the source is still in play but changed sides
          // (Mind Flayer itself stolen), and the old single message claimed
          // a departure that visibly had not happened — in the project
          // whose log is the verification substrate.
          ...control.reverted.map(({ card }) => {
            const sourceStillInPlay = allOf(control.state, 'Battlefield')
              .some(c => c.instanceId === card.controlSourceId);
            return sourceStillInPlay
              ? `[Control] "${card.name}" returns to its owner — the permanent controlling it changed sides.`
              : `[Control] "${card.name}" returns to its owner — the permanent controlling it left the battlefield.`;
          })
        ]
      };
    }
    // EDHREC cluster 241 — the control Auras' static (engine/controlAuras.js),
    // after the reverts so a permanent going home is free to be taken again.
    updated = sweepControlAuras(updated, { lostAbilities: c => hasLostAllAbilities(computeStatics(updated), c) });
    // Announce zero-loyalty departures while their attachments and observers
    // are still known. Creature-only death observers filter the subject type.
    const beforeWalkers=updated;
    const walkers = sweepDeadPlaneswalkers(updated);
    updated = walkers.state;
    if(walkers.changed){
      updated=observeGraveyardArrivals(beforeWalkers,updated,ctx);
      for(const {card,side,destination} of walkers.departures)updated=emitPermanentLeft(updated,card,side,
        {...ctx,beforeBattlefieldState:beforeWalkers},{toGraveyard:destination==='Graveyard'}).state;
      updated=orderSimultaneousTriggers(updated,beforeWalkers.stack);
    }
    // EDHREC cluster 544 — battles (engine/battles.js): a protector who may no
    // longer protect is replaced, and a battle with no defense counters that
    // is not waiting on its own trigger goes to its owner's graveyard
    // (CR 310.7). A Siege that still has its defeat trigger to raise waits
    // for it (`raiseStateTriggers` below).
    const beforeBattles = updated;
    let battleStatics = null;
    const battles = sweepBattles(updated, { triggers: c => isSiege(c) && !c.defeated && !hasLostAllAbilities(battleStatics ||= computeStatics(beforeBattles), c) });
    updated = battles.state;
    if (battles.departures.length) {
      updated = observeGraveyardArrivals(beforeBattles, updated, ctx);
      for (const { card, side } of battles.departures) updated = emitPermanentLeft(updated, card, side,
        { ...ctx, beforeBattlefieldState: beforeBattles }, { toGraveyard: true }).state;
      updated = orderSimultaneousTriggers(updated, beforeBattles.stack);
    }
    // 0.8.5 S19 / CR 704.5j — the legend rule, before the attachment sweeps
    // so an Aura on a binned legend is orphaned in the same iteration.
    const legends = sweepLegendRule(updated,ctx);
    updated = legends.state;
    // 0.6.5 K4 — CR 714.4: a Saga past its final chapter is sacrificed, but
    // only once that chapter has left the stack. `sweepFinishedSagas` takes the
    // stack for exactly that reason — sacrificing it while chapter III is still
    // waiting is how a Saga's last chapter silently does nothing.
    const sagas = sweepFinishedSagas(updated,ctx);
    updated = sagas.state;
    // EDHREC cluster 555 — CR 309.7 (704.5t): a venture marker on a dungeon's
    // bottommost room, its ability gone from the stack, completes the dungeon.
    const dungeons = sweepCompletedDungeons(updated);
    updated = dungeons.state;
    for (const done of dungeons.completed) updated = emitEvent(updated, { type: 'completedDungeon', controller: done.seat, payload: { dungeon: done.dungeon } }, { ...ctx, forceStackTriggers: true }).state;
    // EDHREC cluster 230 — CR 704.5y: a player's older Roles on a permanent go.
    const roles = sweepRedundantRoles(updated,ctx);
    updated = roles.state;
    // EDHREC cluster 232 — start your engines!, and the turn's speed increase.
    const speed = sweepSpeed(updated, c => !hasLostAllAbilities(computeStatics(updated), c));
    updated = speed.state;
    const aurasSwept = sweepOrphanedAuras(updated,ctx);
    const equipSwept = sweepOrphanedEquipment(aurasSwept);
    // EDHREC cluster 223 — a soulbond pair that no longer holds is unpaired.
    const pairsSwept = sweepSoulbondPairs(equipSwept);
    const attachmentsChanged = aurasSwept !== updated || equipSwept !== aurasSwept || pairsSwept !== equipSwept;
    updated = pairsSwept;
    // 2D / CR 800.4a — the loss check and the departure it entails, after
    // the other state-based actions of this pass (CR 704.3: they happen
    // together; leaving follows losing). A departure empties fields and
    // orphans attachments, so it keeps the fixed point running. A no-op at
    // two players: the game then ends through `checkGameEnd`, not here.
    const departed = sweepEliminatedSeats(updated,ctx);
    updated = departed.state;
    // A reverted permanent can orphan an aura in the same way a death can, so
    // it has to keep the fixed point running.
    if(pass.changed||walkers.changed||battles.changed||legends.changed||sagas.changed||dungeons.changed||roles.changed||speed.changed||attachmentsChanged||control.changed||departed.changed)ctx.onStateBasedAction?.();
    if (!pass.changed && !walkers.changed && !battles.changed && !legends.changed && !sagas.changed && !dungeons.changed && !roles.changed && !speed.changed &&
        !attachmentsChanged && !control.changed && !departed.changed && !dayNight.transformed.length) break;
  }
  return tellUntoldTriggers(raiseStateTriggers(observeTargetEvents(stackPendingTappedTriggers(observeGraveyardArrivals(state,updated,ctx),ctx,state.stack)),ctx));
};
