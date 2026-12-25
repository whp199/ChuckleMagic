import {canCastFromTop,withTopPermission} from '../engine/libraryCasting';
import {hasLandFace,landFaceForPlay} from '../engine/modalFaces';
import {commanderIdentity,commanderEntry,commandersInZone} from '../engine/commandZone';
import { playableExiledLands } from '../engine/abilities';
import { zoneTargetLegal, zoneTargetCandidates, shareCreatureType } from '../engine/zoneTargets';
import { targetedReanimateSpell, reanimateCandidates } from '../engine/effects';
import { canCastAtInstantSpeed,printedCastTimingProblem } from '../engine/castingTiming';
import {suspendActionError} from '../engine/suspendAction';
// Validation layer between LLM output and game state. The model can hallucinate
// illegal moves; everything here re-checks them against the real rules before
// the Tabletop appliers touch state.

import { canDeclareAttacker, getManaProduction, isUsableManaSource, MANA_COLORS, parseManaCost, solveManaPayment, canPlayLandNow, canActivateSorcerySpeed, normalizeCounters, getMultikickerCost } from './rules';
import { loyaltyXAtom } from '../engine/loyaltyX';
import { playerCountersOf, energyXAtom } from '../engine/playerCounters';
import { attackTaxFor, computeStatics, hasLostAllAbilities } from '../engine/statics';
import {activationRestrictionError} from '../engine/namedActivations';
import { attackOptionsFor } from '../engine/attackers';
import { manuallyActivatedAbilities, activationSource, handActivatableAbilities, soleModalClause, modalChoiceRange, modalBudgetLegal, modalTargetSpecs, triggerTargetSpec, GRANTABLE_KEYWORDS, sequencedTargetSpecs, sequencedSpellTargetSpecs, castableFromExile, graveyardVariableSpec, graveyardCastOption, validateAdditionalCastPayment } from '../engine/abilities';
import { modalSelectionLegal } from '../engine/modalTargets';
import { fixedSpellTargetSpec } from '../engine/abilities';
import { fixedTargetSelection, fixedTargetCandidates } from '../engine/fixedTargets';
import { graveyardVariableCandidates, graveyardVariableSelection } from '../engine/graveyardVariable';
import { graveyardXProblem, graveyardXAim } from '../engine/graveyardXReturn';
import {groupedTargetSelection, groupedTargetSpecs, groupTargetsInOrder, missingGroupedTarget} from '../engine/groupedTargets';
import { spellSlots } from '../engine/spellSlots';
import { bestowCard } from '../engine/bestow';
import { bestowCostOf, castExileSelection } from '../engine/abilities';
import { sequencedTargetLegal } from '../engine/sequencedTargets';
import { canTarget } from '../engine/targeting';
import { faceDownCastOf, faceDownObject, faceUpOptions } from '../engine/faceDown';
import { turnFaceUpError } from '../engine/faceDownAction';
import { unlockDoorError } from '../engine/roomAction';
import { foretellActionError } from '../engine/foretell';
import { plotActionError } from '../engine/plot';
import { buybackCostOf } from '../engine/buyback';
import { kickedWithFor, kickedStamps, withoutKick } from '../engine/kicker';
import { compiledSpellTargetSpec, dashCostOf, blitzCostOf, warpCostOf, pitchOf, pitchConditionHolds, pitchDescription, evokeCostOf, canCastFree, manaCostOf, xBoundToTargetMv } from '../engine/abilities';
import { onceFreeCastSource } from '../engine/onceFreeCast';
import { hasUnpayableManaCost } from '../engine/spliceShape';
import { validateAndPlanSplices } from '../engine/splice';
import { giftOf, giftRecipients } from '../engine/gift';
// EDHREC — the fight spell's two announced targets (engine/fight.js).
import { sequencedSpellSelection } from '../engine/fight';
import { graveyardAuraTargetSpec } from '../engine/reanimationAura';
import { resolutionCastAllowed } from '../engine/resolutionCastPermission';
import { isAura, enchantScope, canEnchant } from '../engine/auras';
import { validateCosts, candidatesFor, autoCostChoices, costChoicesForX, countedCostX } from '../engine/abilityCosts';
import { isMainPhase, normalizeStep, labelOf, canDeclareAttackersIn } from '../engine/phases';
import { isPlaneswalker, canActivateLoyalty } from '../engine/planeswalkers';
import { battleAttackTarget, isBattle } from '../engine/battles';
import { pickZonesFor, zoneAllowsAction } from '../engine/cardPick';
import { canPlayLandsFromGraveyard, canPlayLandsFromTop } from './triggers';
import { mayhemLandPlayable } from '../engine/mayhem';
import { prototypeOf, prototypeCard } from '../engine/prototype';
import { cleaveCostOf, cleaveCard } from '../engine/cleave';
import { emergeOf, emergeCandidates } from '../engine/emerge';
import { offeringOf, offeringAvailable } from '../engine/offering';
import { fortifyActivationError } from '../engine/fortify';
import { prowlCostOf, freerunningCostOf, prowlAvailable, freerunningAvailable } from '../engine/prowl';
import { surgeCostOf, spectacleCostOf, surgeAvailable, spectacleAvailable } from '../engine/surge';
import { sneakCostOf, sneakAvailable } from '../engine/sneak';
import { teamworkOf } from '../engine/teamwork';
import { webSlingingCostOf, webSlingingAvailable } from '../engine/webSlinging';
import { awakenCostOf, awakenLandCandidates } from '../engine/awaken';
import { mutateCostOf, mutateHosts } from '../engine/mutate';
import { mtmteAvailable, convertedFaceOf } from '../engine/convert';
import { graveyardLandPermission } from '../engine/graveyardPermissions';
import {
  seatsOf, zoneKey, asSeat, isSeatId, isEliminated, liveSeats, opponentsOf, allOf, findPermanent, labelFor
} from '../engine/seats';
import { chooseOpponent } from '../engine/threat';
// EDHREC clusters 113/114 — a split card is cast as one face.
import { castableFaces, castFaceOf, faceLayoutOf, withoutReturnCastStamps } from '../engine/castFaces';
import { modalLandFaces } from '../engine/modalFaces';
import { aimWithX, spellAimProblem, spellXAimProblem, unnamedSpellTargets } from '../engine/spellAim';
import { noLegalTarget } from '../engine/words';

const VALID_ZONES = new Set(['hand', 'battlefield', 'graveyard', 'exile', 'library']);
// MOVE_ZONE's zone words → the AI's own per-seat key suffixes.
const MOVE_ZONE_SUFFIX = Object.freeze({
  hand: 'Hand', battlefield: 'Battlefield', graveyard: 'Graveyard', exile: 'Exile', library: 'Library'
});
const MAX_LIFE_SWING = 40;
const MAX_COUNTERS = 20;
const MAX_TOKENS = 20;
const MAX_DRAWS = 10;
const MAX_TEMP_PT = 20;

// 0.7.10 Y1/Y2 — the flags an enactor grant may write.
//
// GRANT_TEMP and ANIMATE_PERMANENT both set `card[flag] = true` verbatim, which
// is raw property assignment on a game object. Unfiltered, a model could write
// `tapped`, `owner` or `instanceId` and corrupt state in a way no other
// mutation can. The whitelist is what makes these two verbs bounded rather
// than arbitrary — it is the reason they could be opened at all.
//
// It is engine/abilities' own GRANTABLE_KEYWORDS, not a copy: that set already
// answers "which keywords does hasKeyword actually read, and does the
// end-of-turn cleanup remove them", and a second answer would drift from it.
// Protection is separate because it is a LIST of colours, never a boolean
// (0.3.4 V5) — targeting.js reads lowercase colour WORDS, not mana letters.
const PROTECTION_COLORS = ['white', 'blue', 'black', 'red', 'green'];
const grantableFlags = (flags) => (Array.isArray(flags) ? flags : [])
  .map(f => String(f).toLowerCase())
  .filter(f => GRANTABLE_KEYWORDS.has(f));

// ---------------------------------------------------------------------------
// Seats (four-seat series, step 3B; plan §8.1)
// ---------------------------------------------------------------------------
//
// This validator runs on `viewFor(state, seat)` — the transposition in which
// the acting seat IS `ai` — so every SELF check below (`aiHand`, `aiBattlefield`,
// `found.side !== 'ai'`, "the opponent's turn" as `activePlayer !== 'ai'`) is
// what it always was, and only the OPPONENT reads changed: lookups walk every
// seat (`findAnyZone`; `findOnBattlefield` returns a real seat id), a cast may
// come from any live opponent's exile, an attack's target resolves to
// `{ defender, walkerId }` among the live opponents with the tax solved for
// THAT defender, and every side a mutation names must be a seat at THIS table
// (a hallucinated `ai4Graveyard` is refused exactly as `foo` is).
//
// IT EMITS LOWERCASE SEAT IDS ONLY. This is the one place the two legacy
// capitalised tokens (`'Player'`, `'AI'` — the actor prompt's own vocabulary
// until 3C rewrites it) are still accepted as INPUT, through `asSeat`. The
// mirror un-swaps a lowercase id under any pair of seats and a capitalised one
// only under (player, ai), so a `'Player'` written in ai2's view would land
// on the wrong seat: nothing capitalised may leave here (§0.4 M6, graft 3;
// `seats-ai-validation.test.js` pins it).

/** `token` as a LIVE seat id at this table, else null. Reads the two legacy capitalised tokens. */
const liveSeatToken = (state, token) => {
  const seat = asSeat(token, null);
  return seat && liveSeats(state).includes(seat) ? seat : null;
};

/** A side whitelist value: a live seat id, or `'all'` (`'both'`, the two-seat alias, kept verbatim). */
const sideToken = (state, token) => {
  const lower = String(token || '').toLowerCase();
  if (lower === 'both' || lower === 'all') return lower;
  return liveSeatToken(state, token);
};

/** `mut` with a legacy capitalised token under `field` lowercased; anything else untouched. */
const lowercaseSeatField = (mut, field) => {
  const v = mut[field];
  if (typeof v !== 'string' || isSeatId(v)) return mut;
  const seat = asSeat(v, null);
  return seat ? { ...mut, [field]: seat } : mut;
};

/**
 * Whom an attack aims at (plan §8.1, §6.2): `{ defender, walkerId, note? }`,
 * or `{ reason }` when the model named a seat it cannot attack.
 *
 *   - a planeswalker id on ANY live opponent's field → that walker and its
 *     controller;
 *   - a seat id → that seat, which must be a live opponent — an explicit id
 *     that is not (`'ai9'`, a seat that has left the game, the AI itself) is
 *     refused, because the prompt listed the live opponents and this is a
 *     hallucination, not a stale board;
 *   - the legacy `'Player'` → the human's seat when it is a live opponent,
 *     else the policy (the token means "the human", and the human may have
 *     left);
 *   - nothing, or anything else (0.3.0 R5: a bad id degrades into a legal
 *     attack rather than a rejected action) → `chooseOpponent(purpose:
 *     'attack')`, which at two seats is the sole opponent.
 *
 * `note` says when the policy DECIDED — a named target was unusable, or more
 * than one opponent was live. At two seats with nothing named there is no
 * decision and no note, exactly the silent default there always was.
 */
const resolveAttackTarget = (state, attacker, target) => {
  const opponents = opponentsOf(state, 'ai');
  if (opponents.length === 0) return { reason: `"${attacker.name}" has no opponent to attack.` };
  const policy = (why) => {
    const defender = chooseOpponent(state, 'ai', { purpose: 'attack', candidates: opponents, attacker });
    return (why || opponents.length > 1)
      ? { defender, walkerId: null, note: `${why || 'no target was named'} — attacking ${labelFor(defender)}` }
      : { defender, walkerId: null };
  };
  if (target === undefined || target === null || target === '') return policy(null);
  // EDHREC cluster 544 — a battle on any battlefield, the AI's own included,
  // that it does not protect: the defending player is the battle's protector.
  const battle = battleAttackTarget(state, target, 'ai');
  if (battle) return { defender: battle.protector, walkerId: battle.card.instanceId, battle: true };
  // …and a battle it protects is refused, not turned into an attack on a player.
  if (isBattle(findPermanent(state, target)?.card)) return { reason: `"${attacker.name}" can't attack "${findPermanent(state, target).card.name}" — its protector can never attack it.` };
  const named = asSeat(target, null);
  if (named) {
    if (opponents.includes(named)) return { defender: named, walkerId: null };
    if (!isSeatId(target) && named === 'player') return policy("the human's seat is not a live opponent");
    return {
      reason: `"${attacker.name}" can't attack ${labelFor(named)} — ${isEliminated(state, named) ? 'that player has left the game' : 'not an opponent at this table'}.`
    };
  }
  const walker = findPermanent(state, target);
  if (walker && isPlaneswalker(walker.card) && opponents.includes(walker.seat)) {
    return { defender: walker.seat, walkerId: walker.card.instanceId };
  }
  return policy(`"${target}" is not a planeswalker an opponent controls`);
};

/**
 * CR 307.1 timing, for the AI. Returns a reason string when a cast is at the
 * wrong time, or null when it is fine.
 *
 * The action queue is asynchronous: a decision the model makes about main1 can
 * arrive seconds later, in a step the game has since walked into, and the queue
 * executes it wherever it lands. That is how the reported hang started — a
 * main-phase Lightning Greaves cast during the AI's declare-attackers step. The
 * player is held to real timing rules, and the opponent has to be too.
 *
 * Only enforced when the state actually says what step it is. A fixture with no
 * `currentPhase` is not making a claim about timing, and this must reject only
 * what it can prove illegal.
 */
const castTimingProblem = (state, card) => {
  const printedTiming=printedCastTimingProblem(card,state,'ai');if(printedTiming)return printedTiming;
  if (state?.pendingResolutionChoice) return 'finish the current resolution choice first.';
  if (state?.mulliganPhase) return 'finish opening-hand decisions before casting spells.';
  if (state?.pendingResolutionCast) return resolutionCastAllowed(state, card, 'ai')
    ? null : 'finish the resolving spell or ability before casting another card.';
  if (!state?.currentPhase) return null;
  if (canCastAtInstantSpeed(card, state, 'ai')) return null;

  if ((state.stack || []).length > 0) {
    return 'a sorcery-speed spell cannot be cast with something on the stack.';
  }
  const step = normalizeStep(state.currentPhase);
  if (!isMainPhase(step)) {
    return `a sorcery-speed spell cannot be cast in the ${step} step.`;
  }
  if (state.activePlayer && state.activePlayer !== 'ai') {
    return 'a sorcery-speed spell cannot be cast on the opponent\'s turn.';
  }
  return null;
};

/**
 * 0.7.7 W4 — is this id a real card in ANY zone the enactor may move from?
 *
 * Measured from the user's saved log: handed "return a creature card from
 * your graveyard to your hand", the model emitted MOVE_CARD with an INVENTED
 * id, because the prompt rendered graveyards as bare names with no ids at
 * all. The applier's unknown-id branch console.warns and breaks — no log
 * line — so the player saw only the model's own prose and nothing moved.
 * The prompt now carries ids; this makes a bad one a visible rejection
 * rather than a silent no-op.
 */
// 3B — every seat's five piles (`allOf`), not two seats' ten keys.
const ANY_ZONE_SUFFIXES = ['Battlefield', 'Graveyard', 'Hand', 'Exile', 'Library'];
const findAnyZone = (state, cardId) =>
  ANY_ZONE_SUFFIXES.some(z => allOf(state, z).some(c => c.instanceId === cardId)) ||
  (state.stack || []).some(i => i.card?.instanceId === cardId || i.instanceId === cardId);

// `{ card, side }` with a REAL seat id (3B): the AI's own field first, then
// every other seat's in turn order.
const findOnBattlefield = (state, cardId) => {
  const own = (state[zoneKey('ai', 'Battlefield')] || []).find(c => c.instanceId === cardId);
  if (own) return { card: own, side: 'ai' };
  const hit = findPermanent(state, cardId);
  return hit ? { card: hit.card, side: hit.seat } : null;
};

// Play report 2026-09-22 — a refusal a model can act on names the legal ids.
// "Choose a legal target in the required zone." was refused twice in a row
// while the model's prompt had no graveyard ids to choose from at all.
const idList = (cards, limit = 12) => {
  const list = (cards || []).slice(0, limit).map(c => `${c.instanceId} ("${c.name}")`).join(', ');
  return (cards || []).length > limit ? `${list}, …` : list;
};

/**
 * Validates one AI actor action against the current state.
 * Returns { ok, reason, action } — `action` may be normalized (e.g. corrected
 * addMana color). Affordability of CAST_SPELL is enforced in the applier via
 * solveManaPayment, so it isn't duplicated here.
 */


// EDHREC cluster 139 — fields only the compiler writes on a removal: the
// casualty ledger's key and records, and the wipe riders that count its
// casualties (Deadly Tempest's life, Culling Ritual's mana). A model's
// proposal never carries them; a hallucinated one is dropped, not applied.
const ENGINE_REMOVAL_RIDERS = ['casualtyKey', 'priorCasualties', 'lifePerDestroyed', 'manaPerDestroyed'];
const withoutEngineRiders = (mut) => ENGINE_REMOVAL_RIDERS.some(k => k in (mut || {}))
  ? Object.fromEntries(Object.entries(mut).filter(([k]) => !ENGINE_REMOVAL_RIDERS.includes(k))) : mut;

export const validateAiAction = (state, action) => {
  if(state.pendingZoneTarget||state.pendingManaAllocation)return {ok:false,action,reason:'Finish announcing trigger targets before priority.'};
  if (!action || typeof action !== 'object' || !action.type) {
    return { ok: false, reason: 'Malformed action.', action };
  }

  switch (action.type) {
    // 0.51.0 — the pass-through: `"until": "endOfTurn"` sits the seat out for
    // the rest of the turn (services/aiTurnSkip.js). It is the ONE extra
    // field kept; any other `until`, and anything else a model attaches to a
    // pass, is dropped here rather than carried into the executor.
    case 'PASS_PHASE':
      return { ok: true, action: action.until === 'endOfTurn' ? { type: 'PASS_PHASE', until: 'endOfTurn' } : { type: 'PASS_PHASE' } };

    case 'TAP_CARD': {
      const found = findOnBattlefield(state, action.cardId);
      if (!found || found.side !== 'ai') {
        // Faceoff 2026-09-14 — Nemotron tapped lands still in its hand, twice a
        // turn, and the line above told it nothing it could act on. The next
        // prompt shows this line, so it says what to do instead.
        const inHand = (state.aiHand || []).find(c => c.instanceId === action.cardId);
        if (inHand) return { ok: false, reason: `TAP_CARD: "${inHand.name}" is in your HAND, not on the battlefield — it cannot be tapped. ${/\bland\b/i.test(inHand.typeLine || '') ? 'Play it first with PLAY_LAND (one land per turn), then tap it later in the same action list.' : 'Cast it first.'}`, action };
        return { ok: false, reason: `TAP_CARD: card ${action.cardId} is not on the AI battlefield or in its graveyard.`, action };
      }
      if (found.card.tapped) {
        return { ok: false, reason: `TAP_CARD: "${found.card.name}" is already tapped.`, action };
      }
      // Normalize the claimed mana to what the permanent can actually
      // produce right now (bundle model: colors = union of free options).
      // Summoning-sick dorks can't tap for mana.
      // 0.6.3 — with the same context the PROPOSERS now use. Without it the
      // two halves disagree: gemini.js advertises a Greaves-wearing dork as a
      // usable source and the solver spends its mana, then this validator
      // silently strips `addMana` and the AI taps it for nothing.
      const manaCtx = {
        battlefield: state.aiBattlefield || [],
        opponentBattlefields:opponentsOf(state,'ai').map(side=>state[zoneKey(side,'Battlefield')]||[]),
        commanderIdentity: commanderIdentity(state.aiCommandZone),
        staticsMap: computeStatics(state)
      };
      const production = getManaProduction(found.card, manaCtx);
      const restriction = action.addMana && activationRestrictionError(found.card, manaCtx.staticsMap);
      if (restriction) return {ok:false,action,reason:`TAP_CARD: ${restriction}`};
      let addMana = action.addMana;
      if (addMana && (!production || !isUsableManaSource(found.card, manaCtx))) {
        addMana = undefined;
      } else if (production && addMana) {
        const producible = MANA_COLORS.filter(color =>
          production.options.some(o => o.cost === 0 && !o.restriction && !o.sacrifice && (o.bundle[color] || 0) > 0));
        if (!producible.includes(addMana)) addMana = producible[0];
      }
      return { ok: true, action: { ...action, addMana } };
    }

    case 'CAST_SPELL': {
      const fromHand = (state.aiHand || []).find(c => c.instanceId === action.cardId);
      const commandEntry = commanderEntry(state.aiCommandZone, action.cardId);
      const isCommander = !!commandEntry?.inZone;
      // 0.6.0 E12a — a card an impulse exile left castable. Re-derived from
      // the permission ON the card, never trusted from the action (rule 4):
      // the model may name any id it likes, and only a stamped card passes.
      // 0.7.21 ZJ — and its OWN graveyard, for a card Emry's window stamped:
      // the stamp is the authority there too, and it is re-checked for its
      // turn window by castTimingProblem's caller path (castableFromExile).
      // 3B — its own exile, every LIVE opponent's exile, its own graveyard.
      const fromExile = (!fromHand && !isCommander)
        ? [
          ...(state.aiExile || []),
          ...opponentsOf(state, 'ai').flatMap(seat => state[zoneKey(seat, 'Exile')] || []),
          ...seatsOf(state).flatMap(side=>state[zoneKey(side,'Graveyard')]||[])
        ].find(c => c.instanceId === action.cardId && (resolutionCastAllowed(state,c,'ai') || castableFromExile(c, state, 'ai') ||
          ((state.aiGraveyard || []).includes(c) && graveyardCastOption(c,state,'ai'))))
        : null;
      const fromLibrary=state.aiLibrary?.[0]?.instanceId===action.cardId&&canCastFromTop(state,state.aiLibrary[0],'ai')?state.aiLibrary[0]:null;
      if (!fromHand && !isCommander && !fromExile && !fromLibrary) {
        return { ok: false, reason: `CAST_SPELL: card ${action.cardId} is not in the AI's hand, castable command zone, or exiled with a cast permission.`, action };
      }
      let card = fromHand || fromExile || fromLibrary || commandEntry?.commander;
      if(action.graveyardMode!=null){
        card={...card,graveyardMode:action.graveyardMode};
        if(!(state.aiGraveyard||[]).some(c=>c.instanceId===card.instanceId)||!graveyardCastOption(card,state,'ai'))
          return {ok:false,action,reason:'CAST_SPELL: choose a currently available graveyard casting cost.'};
      }
      if((state.aiGraveyard||[]).some(c=>c.instanceId===card.instanceId)&&graveyardCastOption(card,state,'ai')?.alternative&&
        (action.dashed||action.blitzed||action.warped||action.pitched||action.bestow||action.evoked||action.isOverloaded||action.impended))
        return {ok:false,action,reason:'CAST_SPELL: alternative casting costs cannot be combined.'};
      // EDHREC clusters 113/114 — a split card is cast as ONE face: the half the
      // action names when the card offers a choice (`castFace`, a half it
      // cannot be cast as from there is refused), else the one half its zone
      // allows. Swapped in before the targets and the cost are read, so both
      // are the face's.
      // EDHREC cluster 129 — and an adventurer (the permanent, or its Adventure;
      // only the permanent once it is exiled on an adventure) or a modal
      // double-faced card's nonland face. `faceIndex` — the land play's word —
      // is read as the same thing.
      {
        const zone = fromHand ? 'hand' : isCommander ? 'command' : fromLibrary ? 'library'
          : (state.aiGraveyard || []).some(c => c.instanceId === card.instanceId) ? 'graveyard' : 'exile';
        const named = action.castFace ?? action.faceIndex;
        const faces = castableFaces(card, zone);
        if (named != null && !(faces.length ? faces : [0]).includes(Number(named))) {
          const why = card.castPermission?.adventure && zone === 'exile'
            ? `it is on an adventure — only its permanent face may be cast from exile; omit castFace`
            : modalLandFaces(card).some(face => face.index === Number(named))
              ? `face ${named} is a land — play it with PLAY_LAND and faceIndex ${named}`
              : `castFace names one of ${JSON.stringify(faces.length ? faces : [0])} for this ${faceLayoutOf(card) || 'card'} from there`;
          return { ok: false, action, reason: `CAST_SPELL: "${card.name}" cannot be cast as ${faceLayoutOf(card) === 'split' ? 'half' : 'face'} ${named} — ${why}.` };
        }
        card = castFaceOf(card, zone, named);
        // A top-of-library permission is read for the FACE cast.
        if (fromLibrary && !canCastFromTop(state, card, 'ai'))
          return { ok: false, action, reason: `CAST_SPELL: "${card.name}" cannot be cast from the top of your library — the permission does not cover it.` };
        if (fromLibrary) card = withTopPermission(state, card, 'ai');
        // CR 118.9a — paid for with life, it takes no second alternative cost.
        if (card.castPermission?.zone === 'library' && (action.isOverloaded || action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.bestow || action.impended ||
          action.mutated || action.emerged || action.prowled || action.surged || action.spectacled || action.awakened || action.cleaved || action.prototyped))
          return { ok: false, action, reason: 'CAST_SPELL: alternative casting costs cannot be combined.' };
      }
      // EDHREC cluster 209 — cast face down (morph, megamorph, disguise): only
      // a card that prints it, only from the hand, never with another
      // alternative cost. Swapped in before timing and targets are read: the
      // face-down spell is a 2/2 creature with no text (no flash, no targets).
      if (action.faceDown) {
        const printed = faceDownCastOf(card);
        if (!printed) return { ok: false, reason: `CAST_SPELL: "${card.name}" has no morph, megamorph or disguise cost — it cannot be cast face down.`, action };
        if (!fromHand) return { ok: false, reason: `CAST_SPELL: "${card.name}" can be cast face down only from your hand.`, action };
        if (action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.bestow || action.impended || action.giftPromised !== undefined)
          return { ok: false, reason: 'CAST_SPELL: alternative casting costs cannot be combined.', action };
        card = { ...faceDownObject(card, printed.keyword), castFaceDown: true };
        const timing = castTimingProblem(state, card);
        if (timing) return { ok: false, reason: `CAST_SPELL: ${timing}`, action };
        return { ok: true, action: { type: 'CAST_SPELL', cardId: action.cardId, faceDown: true, ...(action.convokeIds ? { convokeIds: action.convokeIds } : {}), ...(action.improviseIds ? { improviseIds: action.improviseIds } : {}) } };
      }
      // EDHREC cluster 57 — the gift promise: only a gift spell, only to a
      // live opponent (or false for none); stamped before the target spec is
      // read, since the promised form may aim elsewhere.
      if (action.giftPromised !== undefined) {
        if (!giftOf(card)) return { ok: false, reason: `CAST_SPELL: "${card.name}" has no gift to promise.`, action };
        if (action.giftPromised !== false && !giftRecipients(state, 'ai').includes(action.giftPromised))
          return { ok: false, reason: `CAST_SPELL: a gift can only be promised to a live opponent (${giftRecipients(state, 'ai').join(', ')}).`, action };
        card = { ...card, giftPromised: action.giftPromised };
      }
      // EDHREC cluster 214 — buyback: only a card that prints a mana buyback cost.
      if (action.buyback) {
        if (!buybackCostOf(card)) return { ok: false, reason: `CAST_SPELL: "${card.name}" has no buyback cost.`, action };
        card = { ...card, buyback: true };
      }
      // EDHREC cluster 516 — kicker: only a card that prints a one-shot Kicker
      // cost; stamped before the target spec is read (the kicked form may aim elsewhere).
      // EDHREC cluster 537 — a multikicker count the action names (Comet Storm's targets are counted by it).
      if (Number.isInteger(action.timesKicked) && action.timesKicked > 0) {
        if (!getMultikickerCost(card) || action.timesKicked > 12) return { ok: false, reason: `CAST_SPELL: "${card.name}" has no multikicker cost to pay that many times.`, action };
        card = { ...card, timesKicked: action.timesKicked };
      }
      // EDHREC cluster 537 — or the indexes of the kickers paid ("Kicker {A} and/or {B}").
      if (action.kicked) {
        const kickedWith = kickedWithFor(card, action.kicked);
        if (!kickedWith) return { ok: false, reason: `CAST_SPELL: "${card.name}" has no kicker cost.`, action };
        card = { ...card, ...kickedStamps(card, kickedWith) };
      } else card = withoutKick(card);
      // EDHREC cluster 58 — dash: only a card that prints it, never over a free
      // permission; the stamp rides the card so the applier charges the dash cost.
      if (action.dashed) {
        if (!dashCostOf(card) || (fromExile && card.castPermission?.free)) return { ok: false, reason: `CAST_SPELL: "${card.name}" has no dash cost to pay.`, action };
        card = { ...card, dashed: true };
      }
      // EDHREC cluster 218 — blitz: the dash rule, and never both.
      if (action.blitzed) {
        if (!blitzCostOf(card) || (fromExile && card.castPermission?.free)) return { ok: false, reason: `CAST_SPELL: "${card.name}" has no blitz cost to pay.`, action };
        if (action.dashed) return { ok: false, reason: 'CAST_SPELL: alternative casting costs cannot be combined.', action };
        card = { ...card, blitzed: true };
      }
      // EDHREC cluster 120 — a pitch cost while its condition holds (the
      // payments are checked with the other cast costs); an evoke from the hand.
      if (action.pitched) {
        const pitch = pitchOf(card);
        if (!pitch) return { ok: false, reason: `CAST_SPELL: "${card.name}" has no alternative cost to pay.`, action };
        if (action.dashed || action.blitzed || action.warped || action.evoked) return { ok: false, reason: 'CAST_SPELL: alternative casting costs cannot be combined.', action };
        if (!pitchConditionHolds(state, pitch.condition, 'ai', card)) return { ok: false, reason: `CAST_SPELL: "${card.name}"'s alternative cost is not available now (${pitchDescription(pitch)} only when its condition holds).`, action };
        card = { ...card, pitched: true };
        const pitchCheck = validateAdditionalCastPayment(card, state, 'ai', action);
        if (!pitchCheck.ok) return { ok: false, reason: `CAST_SPELL: ${pitchCheck.reason}`, action };
      }
      if (action.evoked) {
        if (!evokeCostOf(card) || !fromHand) return { ok: false, reason: `CAST_SPELL: "${card.name}" can be evoked only from your hand.`, action };
        if (action.dashed || action.blitzed || action.warped) return { ok: false, reason: 'CAST_SPELL: alternative casting costs cannot be combined.', action };
        card = { ...card, evoked: true };
      }
      // EDHREC cluster 119 — warp: only a card that prints it, only from the
      // hand, and never with dash.
      if (action.warped) {
        if (!warpCostOf(card)) return { ok: false, reason: `CAST_SPELL: "${card.name}" has no warp cost.`, action };
        if (!fromHand || action.dashed || action.blitzed) return { ok: false, reason: `CAST_SPELL: "${card.name}" can be cast for its warp cost only from your hand.`, action };
        card = { ...card, warped: true };
      }
      // EDHREC cluster 244 — prototype: a card that prints it, never with another alternative cost.
      if (action.prototyped) {
        if (!prototypeOf(card)) return { ok: false, reason: `CAST_SPELL: "${card.name}" has no prototype.`, action };
        if (action.dashed || action.blitzed || action.warped || action.evoked || action.faceDown || action.bestow) return { ok: false, reason: 'CAST_SPELL: alternative casting costs cannot be combined.', action };
        card = prototypeCard(card);
      }
      // EDHREC cluster 248 — cleave: the card without its bracketed words,
      // swapped in before its targets are checked.
      if (action.cleaved) {
        if (!cleaveCostOf(card)) return { ok: false, reason: `CAST_SPELL: "${card.name}" has no cleave cost.`, action };
        if (action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.prototyped || action.emerged || action.faceDown || action.bestow || action.isOverloaded)
          return { ok: false, reason: 'CAST_SPELL: alternative casting costs cannot be combined.', action };
        card = cleaveCard(card);
      }
      // EDHREC cluster 245 — emerge: a card that has it (printed, or Herigast's
      // grant), never with another alternative cost; the sacrifice
      // (sacrificeIds, else the one taking the most off) is checked with the
      // other cast costs below.
      if (action.emerged) {
        const emerge = emergeOf(card, state, 'ai');
        if (!emerge) return { ok: false, reason: `CAST_SPELL: "${card.name}" has no emerge.`, action };
        if (action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.prototyped || action.faceDown || action.bestow || action.impended || action.isOverloaded)
          return { ok: false, reason: 'CAST_SPELL: alternative casting costs cannot be combined.', action };
        card = { ...card, emerged: true };
        if (!emergeCandidates(card, state, 'ai', emerge).length)
          return { ok: false, reason: `CAST_SPELL: "${card.name}" emerges by sacrificing ${emerge.from === 'artifact' ? 'an artifact' : 'a creature'} you control, and you control none.`, action };
      }
      // EDHREC cluster 246 — prowl and freerunning, while the turn's combat damage allows them.
      if (action.prowled || action.freerunning) {
        const keyword = action.prowled ? 'prowl' : 'freerunning';
        if (!(action.prowled ? prowlCostOf(card) : freerunningCostOf(card))) return { ok: false, reason: `CAST_SPELL: "${card.name}" has no ${keyword} cost.`, action };
        if (action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.prototyped || action.emerged || action.faceDown || action.bestow || action.impended || action.isOverloaded || (action.prowled && action.freerunning))
          return { ok: false, reason: 'CAST_SPELL: alternative casting costs cannot be combined.', action };
        if (!(action.prowled ? prowlAvailable(card, state, 'ai') : freerunningAvailable(card, state, 'ai')))
          return { ok: false, reason: `CAST_SPELL: "${card.name}"'s ${keyword} cost is available only after you dealt combat damage to a player this turn with ${action.prowled ? 'a creature sharing one of its creature types' : 'an Assassin or a commander'}.`, action };
        card = { ...card, ...(action.prowled ? { prowled: true } : { freerun: true }) };
      }
      // EDHREC cluster 254 — surge and spectacle, while their condition holds.
      if (action.surged || action.spectacled) {
        const keyword = action.surged ? 'surge' : 'spectacle';
        if (!(action.surged ? surgeCostOf(card) : spectacleCostOf(card))) return { ok: false, reason: `CAST_SPELL: "${card.name}" has no ${keyword} cost.`, action };
        if (action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.prototyped || action.emerged || action.faceDown || action.bestow || action.impended || action.isOverloaded || action.prowled || action.freerunning || (action.surged && action.spectacled))
          return { ok: false, reason: 'CAST_SPELL: alternative casting costs cannot be combined.', action };
        if (!(action.surged ? surgeAvailable(card, state, 'ai') : spectacleAvailable(card, state, 'ai')))
          return { ok: false, reason: `CAST_SPELL: "${card.name}"'s ${keyword} cost is available only ${action.surged ? 'after you cast another spell this turn' : 'after an opponent lost life this turn'}.`, action };
        card = { ...card, ...(action.surged ? { surged: true } : { spectacled: true }) };
      }
      // EDHREC cluster 552 — teamwork: only a card that prints it; the
      // creatures it taps (tapIds, else the policy's) are checked with the
      // other cast costs below, their total power at least N.
      card = withoutReturnCastStamps(card);
      if (action.teamwork) {
        if (!teamworkOf(card)) return { ok: false, reason: `CAST_SPELL: "${card.name}" has no teamwork cost.`, action };
        card = { ...card, teamworked: true };
      }
      // EDHREC cluster 552 — sneak, from the hand in this seat's declare
      // blockers step; the returned attacker (sacrificeIds, else the least
      // valuable) is checked with the other cast costs below.
      if (action.sneaked) {
        if (!sneakCostOf(card)) return { ok: false, reason: `CAST_SPELL: "${card.name}" has no sneak cost.`, action };
        if (action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.prototyped || action.emerged || action.faceDown || action.bestow || action.impended || action.isOverloaded || action.prowled || action.freerunning || action.surged || action.spectacled || action.awakened || action.castConverted || action.cleaved)
          return { ok: false, reason: 'CAST_SPELL: alternative casting costs cannot be combined.', action };
        if (!fromHand || !sneakAvailable(card, state, 'ai'))
          return { ok: false, reason: `CAST_SPELL: "${card.name}"'s sneak cost is available only from your hand during your declare blockers step, returning an unblocked attacker you control.`, action };
        card = { ...card, sneaked: true };
      }
      // EDHREC cluster 552 — web-slinging, from the hand; the returned tapped
      // creature (sacrificeIds, else the least valuable) is checked with the
      // other cast costs below.
      if (action.webSlinging) {
        if (!webSlingingCostOf(card, state, 'ai')) return { ok: false, reason: `CAST_SPELL: "${card.name}" has no web-slinging cost.`, action };
        if (action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.prototyped || action.emerged || action.faceDown || action.bestow || action.impended || action.isOverloaded || action.prowled || action.freerunning || action.surged || action.spectacled || action.awakened || action.castConverted || action.cleaved || action.sneaked)
          return { ok: false, reason: 'CAST_SPELL: alternative casting costs cannot be combined.', action };
        if (!fromHand || !webSlingingAvailable(card, state, 'ai'))
          return { ok: false, reason: `CAST_SPELL: "${card.name}"'s web-slinging cost is available only from your hand, returning a tapped creature you control.`, action };
        card = { ...card, webSlung: true };
      }
      if (action.offered) {
        const offering = offeringOf(card);
        if (!offering) return { ok: false, reason: `CAST_SPELL: "${card.name}" has no offering.`, action };
        if (action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.prototyped || action.emerged || action.faceDown || action.bestow || action.impended || action.isOverloaded || action.prowled || action.freerunning || action.surged || action.spectacled || action.sneaked || action.webSlinging || action.awakened || action.mutated || action.castConverted || action.cleaved)
          return { ok: false, reason: 'CAST_SPELL: offering cannot be combined with alternative casting costs.', action };
        if (!offeringAvailable(card, state, 'ai'))
          return { ok: false, reason: `CAST_SPELL: "${card.name}" needs a ${offering.type} you control to sacrifice for offering, and you control none.`, action };
        card = { ...card, offered: true };
      }
      // EDHREC cluster 260 — More Than Meets the Eye: the converted face, from the hand.
      if (action.castConverted) {
        if (!mtmteAvailable(card)) return { ok: false, reason: `CAST_SPELL: "${card.name}" can't be cast converted.`, action };
        if (!fromHand) return { ok: false, reason: `CAST_SPELL: "${card.name}" is cast converted from your hand only.`, action };
        if (action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.prototyped || action.emerged || action.faceDown || action.bestow || action.impended || action.isOverloaded || action.prowled || action.freerunning || action.surged || action.spectacled || action.awakened)
          return { ok: false, reason: 'CAST_SPELL: alternative casting costs cannot be combined.', action };
        card = convertedFaceOf(card);
      }
      // EDHREC cluster 258 — awaken: its cost and a land you control to target.
      if (action.awakened) {
        if (!awakenCostOf(card)) return { ok: false, reason: `CAST_SPELL: "${card.name}" has no awaken cost.`, action };
        if (action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.prototyped || action.emerged || action.faceDown || action.bestow || action.impended || action.isOverloaded || action.prowled || action.freerunning || action.surged || action.spectacled)
          return { ok: false, reason: 'CAST_SPELL: alternative casting costs cannot be combined.', action };
        const awakenStatics = computeStatics(state);
        const lands = awakenLandCandidates(state, 'ai', c => canTarget(card, 'ai', c, 'ai', awakenStatics));
        if (!lands.length || (action.awakenTargetId && !lands.some(c => c.instanceId === action.awakenTargetId)))
          return { ok: false, reason: `CAST_SPELL: awaken needs "awakenTargetId", a land you control: ${JSON.stringify(lands.map(c => c.instanceId))}.`, action };
        card = { ...card, awakened: true };
      }
      // EDHREC cluster 551 — mutate: its cost, and a non-Human creature you own to target.
      if (action.mutated) {
        if (!mutateCostOf(card)) return { ok: false, reason: `CAST_SPELL: "${card.name}" has no mutate cost.`, action };
        if (action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.prototyped || action.emerged || action.faceDown || action.bestow || action.impended || action.isOverloaded || action.prowled || action.freerunning || action.surged || action.spectacled || action.awakened || action.castConverted)
          return { ok: false, reason: 'CAST_SPELL: alternative casting costs cannot be combined.', action };
        const hosts = mutateHosts(state, card, 'ai').map(h => h.card.instanceId);
        if (!hosts.length || (action.mutateTargetId && !hosts.includes(action.mutateTargetId)))
          return { ok: false, reason: `CAST_SPELL: mutate needs "mutateTargetId", a non-Human creature you own: ${JSON.stringify(hosts)}.`, action };
        card = { ...card, mutating: true };
      }
      { // Ids in printed order name their places themselves; and each needed target has to exist (CR 601.2c).
        const named = !action.targetGroups && spellSlots(card) ? groupTargetsInOrder(state, card, 'ai', action.targetCardIds || [action.targetCardId].filter(Boolean)) : null;
        if (named) action = { ...action, targetGroups: named };
        const missing = missingGroupedTarget(state, card, 'ai');
        if (missing) return { ok: false, action, reason: `CAST_SPELL: ${noLegalTarget(`"${card.name}"`, missing)}` };
        if (spellSlots(card) && !groupedTargetSelection(state, card, 'ai', action.targetGroups)) return { ok: false, action,
          reason: `CAST_SPELL: "${card.name}" has several targets — pass targetGroups [{group, targetId}] with ${groupedTargetSpecs(card).map((spec, i) => `${i}=${spec.hint}${spec.min === 0 ? ' (may be left out)' : ''}`).join(', ')}.` }; }
      if (!groupedTargetSelection(state,card,'ai',action.targetGroups)) return {ok:false,action,reason:'CAST_SPELL: provide targetGroups [{group: zero-based printed category, targetId: graveyard card id}]; each category is optional and may occur once.'};
      const asCast = c => (action.isOverloaded ? { ...c, isOverloaded: true } : c);
      // A list of one id where one target is asked for names that target.
      if (!action.targetCardId && Array.isArray(action.targetCardIds) && action.targetCardIds.length === 1 && unnamedSpellTargets(state, asCast(card), 'ai')) action = { ...action, targetCardId: action.targetCardIds[0] };
      const zoneSpec=compiledSpellTargetSpec(card);
      if(zoneSpec && (!zoneSpec.zone || zoneSpec.zone==='battlefield') && action.targetCardId &&
          !zoneTargetLegal(state,{...zoneSpec,zone:'battlefield',sourceCard:card},'ai',action.targetCardId))
        return {ok:false,action,reason:`CAST_SPELL requires a legal ${zoneSpec.hint || 'permanent'} target.`};
      if(['graveyard','damageTargets'].includes(zoneSpec?.zone)&&(action.targetCardId||!zoneSpec.printed&&zoneSpec.min!==0)&&!targetedReanimateSpell(card)&&!zoneTargetLegal(state,zoneSpec,'ai',action.targetCardId))return {ok:false,action,reason:`CAST_SPELL requires a legal ${zoneSpec.hint} target.`};
      // EDHREC — a STACK target named by the action (a change-the-target spell,
      // a counterspell) must be one the spec admits; an action naming none is
      // left to the executor's top-of-stack pick, as it always was.
      if(zoneSpec?.zone==='stack'&&zoneSpec.counterFilter&&action.targetCardId&&!zoneTargetLegal(state,{...zoneSpec,sourceCard:card},'ai',action.targetCardId))return {ok:false,action,reason:`CAST_SPELL: "${card.name}" targets ${zoneSpec.hint}, and that object on the stack is not one.`};
      if(zoneSpec?.battlefieldIdentity&&!zoneTargetLegal(state,{...zoneSpec,zone:'battlefield',sourceCard:card},'ai',action.targetCardId))return {ok:false,action,reason:'CAST_SPELL requires a legal creature target.'};
      // Play report 2026-09-22 — a targeted reanimation spell (Zombify,
      // Unburial Rites): the target is a creature card in the pile the spell
      // reaches, named by its ID. None named leaves the pick to the rung at
      // resolution; a card NAME ("Archon of Cruelty") or a card outside the
      // pool is refused with the legal ids, and with no creature card to
      // target the spell cannot be cast at all (CR 601.2c).
      if (targetedReanimateSpell(card) && !/\u2022/.test(card.rulesText || '') && !graveyardVariableSpec(card)) {
        const pool = reanimateCandidates(state, card, 'ai');
        if (!pool.length) return { ok: false, action, reason: `CAST_SPELL: "${card.name}" needs a target creature card in a graveyard it can reach, and there is none.` };
        if (action.targetCardId && !pool.some(c => c.instanceId === action.targetCardId))
          return { ok: false, action, reason: `CAST_SPELL: "${card.name}" targets a creature card in a graveyard — pass targetCardId as one of these graveyard ids: ${idList(pool)}.` };
      }
      // CR 601.2b–c — X is announced before the targets are chosen, so "X target
      // creatures" counts them by the X of this very action.
      const aimedX = /\{X\}/i.test(card.manaCost || '') ? { ...card, xValue: Math.max(0, parseInt(action.xValue, 10) || 0) } : card;
      const several = fixedSpellTargetSpec(aimedX, state, 'ai');
      // One id named alone is a choice of one target (Unsubstantiate, Relic Crush's first).
      if (several && action.targetCardId && !Array.isArray(action.targetCardIds)) action = { ...action, targetCardIds: [action.targetCardId] };
      if (several?.min > 0 && several.types?.length && !fixedTargetCandidates(state, aimedX, 'ai').length)
        return {ok:false,reason:`CAST_SPELL: ${noLegalTarget(`"${card.name}"`)}`,action};
      if (!fixedTargetSelection(state, aimedX, 'ai', action.targetCardIds)) return {ok:false,reason:'CAST_SPELL: choose the required number of distinct legal targets.',action};
      // EDHREC cluster 109 — the graveyard X session (Agadeem's Awakening).
      if (graveyardVariableSpec(card) && !graveyardVariableSelection(state, card, 'ai', action.targetCardIds || [], Math.max(0, parseInt(action.xValue, 10) || 0)))
        return {ok:false,reason:graveyardVariableSpec(card).counted
          ? `CAST_SPELL: "${card.name}" targets ${graveyardVariableSpec(card).count === 'X' ? 'exactly X' : graveyardVariableSpec(card).count} different ${graveyardVariableSpec(card).hint} — pass targetCardIds${graveyardVariableSpec(card).count === 'X' ? ' and xValue' : ''} from: ${idList(graveyardVariableCandidates(state, card, 'ai')) || 'none'}.`
          : `CAST_SPELL: "${card.name}" returns creature cards from your graveyard with different mana values, each X or less — pass targetCardIds (any number, none included) and xValue.`,action};
      // EDHREC cluster 125 — the bite's second target may be a planeswalker; the message names both specs.
      if (!sequencedSpellSelection(state, card, 'ai', action.targetCardIds)) { const labels=(sequencedSpellTargetSpecs(card)||[]).map(s=>s.label||s.hint); return {ok:false,reason:`CAST_SPELL: "${card.name}" targets ${labels[0]||'your creature'}, then ${labels[1]||"a creature you don't control"} — pass targetCardIds in that order (the second may be omitted only when printed "up to one").`,action}; }
      if (action.bestow) {
        if (!bestowCostOf(card) || (fromExile && card.castPermission?.free)) {
          return { ok: false, reason: 'CAST_SPELL: bestow needs its own alternative cost and a legal casting permission.', action };
        }
        card = bestowCard(card);
      }
      if (compiledSpellTargetSpec(card)?.zone === 'players' && (action.targetCardId || !compiledSpellTargetSpec(card).printed) && !zoneTargetLegal(state,compiledSpellTargetSpec(card),'ai',action.targetCardId)) {
        return { ok: false, reason: `CAST_SPELL: "${card.name}" requires a legal player target.`, action };
      }
      // CR 601.2c — the one question the player's picker and the applier ask
      // too: something to aim at, and the named target one of them.
      const aimProblem = spellAimProblem(state, asCast(card), 'ai', action.targetCardId);
      if (aimProblem) return { ok: false, action, reason: `CAST_SPELL: ${aimProblem}` };
      // A target left out is asked for, with what it may be: a spell without
      // one would be lost for nothing (Beast Within).
      const unnamed = unnamedSpellTargets(state, asCast(card), 'ai', action.targetCardId);
      if (unnamed) return { ok: false, action, reason: `CAST_SPELL: "${card.name}" needs a target and none was named. Pass targetCardId as one of: ${idList(unnamed)}.` };
      const castPayment = validateAdditionalCastPayment(card, state, 'ai', action, { checkTarget: true });
      if (!castPayment.ok) {
        return { ok: false, reason: `CAST_SPELL: "${card.name}": ${castPayment.reason}`, action };
      }
      {
        const hasAltCost = !!(action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.bestow || action.faceDown || action.castConverted || action.awakened || action.mutated || action.emerged || action.prowled || action.freerunning || action.surged || action.spectacled || action.sneaked || action.webSlinging || action.graveyardMode != null || card.castPermission?.free || card.castPermission?.cost || resolutionCastAllowed(state, card, 'ai') || canCastFree(card, state, 'ai') || onceFreeCastSource(state, 'ai', card, fromHand ? 'hand' : 'exile'));
        if (hasUnpayableManaCost(card) && !hasAltCost) {
          return { ok: false, reason: `CAST_SPELL: "${card.name}" has no mana cost and cannot be cast normally.`, action };
        }
      }
      const exileChoice = castExileSelection(card, state, 'ai', action.exileIds, action.additionalCostChoices);
      if (!exileChoice.ok) {
        return { ok: false, reason: `CAST_SPELL: "${card.name}" requires other graveyard cards to exile as an additional cost.`, action };
      }
      if (action.splices !== undefined || action.spliceIds !== undefined) {
        const spliceReserved = {
          sacrificeIds: [...(castPayment.sacrificeIds || []), ...(castPayment.beholdExileIds || [])],
          returnIds: castPayment.returnIds || [],
          tapIds: castPayment.tapIds || [],
          discardIds: [...(castPayment.discardIds || []), ...(castPayment.pitchIds || []), ...(castPayment.beholdExileIds || [])],
          exileIds: [...(exileChoice.ids || []), ...(castPayment.evidenceIds || []), ...(castPayment.beholdExileIds || [])],
          lifeCost: castPayment.lifeCost || 0
        };
        const sp = validateAndPlanSplices(card, state, 'ai', action, { reserved: spliceReserved });
        if (!sp.ok) return { ok: false, reason: `CAST_SPELL: ${sp.reason}`, action };
      }
      const timing = castTimingProblem(state, card);
      if (timing) {
        return { ok: false, reason: `CAST_SPELL: ${timing}`, action };
      }
      // EDHREC cluster 132 — Void Winnower asks again with the declared X.
      if (/\{X\}/i.test(card.manaCost || '')) {
        const withX = Number.isFinite(Number(action.xValue)) ? printedCastTimingProblem({ ...card, xValue: Number(action.xValue), xChosen: true }, state, 'ai') : null;
        // An X left out is 0, as the cast itself takes it.
        const xAim = withX || spellXAimProblem(state, asCast(card), 'ai', action.targetCardId, Number(action.xValue) || 0);
        if (xAim) return { ok: false, reason: `CAST_SPELL: ${xAim}`, action };
      }
      // 0.5.2 — a modal cast. The model only CHOOSES (rule 4): the modal
      // shape, the choice range and every per-mode target spec are re-derived
      // from the card's own text, and a bad choice is rejected, not repaired.
      if (modalTargetSpecs(card)?.some(spec => spec?.max !== undefined || ['graveyard', 'players', 'damageTargets', 'spellOrPermanent'].includes(spec?.zone) || spec?.counterFilter) &&
          (!Array.isArray(action.chosenModes) || !action.chosenModes.length))
        return {ok:false,action,reason:'CAST_SPELL requires modes and targets to be announced before payment.'};
      if (Array.isArray(action.chosenModes) && action.chosenModes.length > 0) {
        const modal = soleModalClause(card);
        if (!modal) {
          return { ok: false, reason: `CAST_SPELL: "${card.name}" is not a modal spell — chosenModes does not apply.`, action };
        }
        const modes = action.chosenModes;
        if (new Set(modes).size !== modes.length ||
            modes.some(i => !Number.isInteger(i) || i < 0 || i >= modal.modes.length)) {
          return { ok: false, reason: `CAST_SPELL: chosenModes must be distinct mode indices 0–${modal.modes.length - 1}.`, action };
        }
        const { min, max } = modalChoiceRange(modal, state, 'ai');
        if (modes.length < min || modes.length > max) {
          return { ok: false, reason: `CAST_SPELL: "${card.name}" allows ${min}–${max} mode(s), got ${modes.length}.`, action };
        }
        // EDHREC cluster 530 — a budget of modes (the Seasons' five {P}).
        if (!modalBudgetLegal(modal, modes)) {
          return { ok: false, reason: `CAST_SPELL: "${card.name}" allows modes worth at most ${modal.budget} {P} in all.`, action };
        }
        const specs = modalTargetSpecs(card) || [];
        if (specs.some(spec => spec?.max !== undefined)) {
          if (!Number.isInteger(action.xValue ?? 0) || (action.xValue ?? 0) < 0 ||
              !modalSelectionLegal(state, card, 'ai', modes, action.targetCardIds || [], action))
            return {ok:false,action,reason:'CAST_SPELL requires legal targets within each selected mode’s target limits.'};
          return {ok:true,action:{...action,targetCardId:null}};
        }
        const targeted = modes.filter(i => specs[i]);
        const ids = action.targetCardIds || [];
        if (ids.length !== targeted.length) {
          return { ok: false, reason: `CAST_SPELL: ${targeted.length} chosen mode(s) of "${card.name}" need a target, got ${ids.length} targetCardIds.`, action };
        }
        for (let k = 0; k < targeted.length; k++) {
          const spec = specs[targeted[k]];
          if (['graveyard','players','damageTargets','spellOrPermanent'].includes(spec.zone) || (spec.zone === 'stack' && spec.counterFilter)) {
            if (!zoneTargetLegal(state, spec, 'ai', ids[k])) return {ok:false,action,reason:`CAST_SPELL requires a legal ${spec.zone} target for the selected mode.`};
            continue;
          }
          const found = findOnBattlefield(state, ids[k]);
          if (!found || !spec.legal(found.card, computeStatics(state), state, 'ai', card)) {
            return { ok: false, reason: `CAST_SPELL: ${ids[k]} is not a legal target for mode "${modal.modes[targeted[k]].text}".`, action };
          }
          if (!canTarget(card, 'ai', found.card, found.side, computeStatics(state))) {
            return { ok: false, reason: `CAST_SPELL: "${found.card.name}" can't be targeted by the AI's "${card.name}".`, action };
          }
        }
        // A stray scalar targetCardId on a modal cast must never reach the
        // stack item — an untargeted-mode cast (Farewell) carrying one would
        // hand allTargetsInvalid a target the spell does not have, and one
        // sacrifice would fizzle a board wipe.
        return { ok: true, action: { ...action, targetCardId: null } };
      }
      // 0.7.0 P3 — an AURA must be cast AT something. `attachAuraOnResolve`
      // falls through to `return card; // no/vanished target: enters
      // unattached` without one, and `sweepOrphanedAuras` filters on
      // `attachedTo` being SET — so an Aura that was never attached is not
      // orphaned by that test and is never swept. It stays on the battlefield
      // for the rest of the game, granting nothing and impossible to remove.
      // The rule "the AI may only choose, never describe" means the validator
      // has to refuse it rather than pick for it.
      // EDHREC — a reanimation Aura (Animate Dead) targets a creature card in a graveyard.
      if (isAura(card) && enchantScope(card) === 'graveyard') {
        if (!zoneTargetLegal(state, graveyardAuraTargetSpec(card), 'ai', action.targetCardId)) return { ok: false, reason: `CAST_SPELL: "${card.name}" needs a targetCardId naming a creature card in a graveyard.`, action };
      } else if (isAura(card) && enchantScope(card) !== 'player') {
        const host = action.targetCardId ? findOnBattlefield(state, action.targetCardId) : null;
        if (!host) {
          return { ok: false, reason: `CAST_SPELL: "${card.name}" is an Aura and needs a targetCardId to enchant.`, action };
        }
        if (host.card.phasedOut || !canEnchant(card, host.card, computeStatics(state),{state,auraController:'ai',hostController:host.side})) {
          return { ok: false, reason: `CAST_SPELL: "${host.card.name}" is not a legal host for "${card.name}".`, action };
        }
        if (!canTarget(card, 'ai', host.card, host.side, computeStatics(state), 'spell')) {
          return { ok: false, reason: `CAST_SPELL: "${host.card.name}" can't be targeted by the AI's "${card.name}".`, action };
        }
      }
      return { ok: true, action };
    }

    case 'PLAY_LAND': {
      // 0.7.22 ZM — a land in the AI's graveyard is playable only while a
      // permanent grants it; re-derived from the board, never from the action.
      if(!canPlayLandNow(state,'ai').ok)return {ok:false,action,reason:canPlayLandNow(state,'ai').reason};
      const libraryTop = (state.aiLibrary || [])[0];
      const fromExile = playableExiledLands(state,'ai').find(c=>c.instanceId===action.cardId);
      if (fromExile && !canPlayLandNow(state,'ai').ok) return {ok:false,action,reason:canPlayLandNow(state,'ai').reason};
      const candidate = fromExile || (state.aiHand || []).find(c => c.instanceId === action.cardId) ||
        // EDHREC cluster 261 — or Muldrotha's one land a turn.
        (canPlayLandsFromGraveyard(state.aiBattlefield) || graveyardLandPermission(state, 'ai', source => !hasLostAllAbilities(computeStatics(state), source))
          ? (state.aiGraveyard || []).find(c => c.instanceId === action.cardId && hasLandFace(c))
          : null) ||
        // EDHREC cluster 242 — a land discarded this turn, by its mayhem.
        (state.aiGraveyard || []).find(c => c.instanceId === action.cardId && mayhemLandPlayable(state, c, 'ai')) ||
        // 0.8.0 S6 — the top of the library under Oracle of Mul Daya's grant.
        (canPlayLandsFromTop(state.aiBattlefield, libraryTop, { state, controller: 'ai' }) && libraryTop?.instanceId === action.cardId &&
          hasLandFace(libraryTop) ? libraryTop : null);
      if (!candidate) {
        return { ok: false, reason: `PLAY_LAND: card ${action.cardId} is not in the AI's hand (or playable from exile, its graveyard, or the top of its library).`, action };
      }
      const land=landFaceForPlay(candidate,action.faceIndex);
      if (!land) {
        return { ok: false, reason: `PLAY_LAND: "${candidate.name}" is not a land.`, action };
      }
      // Per-turn count is enforced in the applier (it owns landsPlayedThisTurn)
      return { ok: true, action };
    }

    case 'DECLARE_ATTACK': {
      const found = findOnBattlefield(state, action.cardId);
      if (!found || found.side !== 'ai') {
        return { ok: false, reason: `DECLARE_ATTACK: card ${action.cardId} is not on the AI battlefield or in its graveyard.`, action };
      }
      // 0.7.15 ZK / CR 508.1 — the AI half of the same rule. The model is asked
      // for actions in main1 and main2 as well as combat, and nothing here
      // asked about the STEP: a DECLARE_ATTACK from a main phase was accepted,
      // tapped the creature, and was then discarded at beginCombat without
      // untapping — the AI cheating itself out of an attacker.
      if (!canDeclareAttackersIn(state, 'ai')) {
        return {
          ok: false,
          reason: `DECLARE_ATTACK: attackers are declared in the declare attackers step, not ${labelOf(state.currentPhase)}.`,
          action
        };
      }
      // 0.6.3 — statics-aware, so the AI is bound by the same granted haste
      // the player is: an Equipment's haste is a real attacker legality input.
      const legality = canDeclareAttacker(found.card, computeStatics(state));
      if (!legality.ok) {
        return { ok: false, reason: `DECLARE_ATTACK: ${legality.reason}`, action };
      }
      // 3B — WHOM it attacks, resolved before the tax (see `resolveAttackTarget`):
      // a walker on any live opponent's field, a live opponent's seat id, the
      // legacy 'Player', or the policy's pick. 0.3.0 R5's posture stands — a
      // bad id degrades into a legal attack rather than a rejected action;
      // only an explicit seat id that is not a live opponent is refused.
      const aim = resolveAttackTarget(state, found.card, action.target);
      if (!aim.reason && !attackOptionsFor(state, 'ai', found.card).some(o =>
        o.defender === aim.defender && o.walkerId === (aim.walkerId || null))) {
        return { ok: false, reason: `DECLARE_ATTACK: "${found.card.name}" must attack a destination satisfying its restrictions and goad requirements.`, action };
      }
      if (aim.reason) {
        return { ok: false, reason: `DECLARE_ATTACK: ${aim.reason}`, action };
      }
      // 0.4.2 Y4 — attack taxes bind the AI exactly as they bind the player
      // (Propaganda, Ghostly Prison). Refused here rather than silently
      // executed for free: the whole point of the card is that attacking
      // costs mana, and an AI that ignores it is cheating. Per DEFENDER
      // (§0.4 R9): Propaganda taxes creatures attacking ITS controller.
      {
        const tax = aim.battle ? 0 : attackTaxFor(state, aim.defender, !!aim.walkerId);
        if (tax > 0) {
          const sources = (state.aiBattlefield || []).filter(c => c.instanceId !== action.cardId);
          // EDHREC cluster 132 — with the statics, so a locked mana source (Cursed Totem) pays nothing here either.
          const pay = solveManaPayment(parseManaCost(`{${tax}}`), state.aiManaPool, sources, 0,
            { battlefield: state.aiBattlefield || [], staticsMap: computeStatics(state) });
          if (!pay.ok) {
            return { ok: false, reason: `DECLARE_ATTACK: an attack tax of {${tax}} applies and the AI can't pay it.`, action };
          }
        }
      }
      // `target` is the walker id when there is one, else the defender's seat
      // id — the one field the queue's batch fold carries (Tabletop) — beside
      // the resolved pair the executor reads. Never a capitalised token.
      return {
        ok: true,
        action: {
          ...action,
          target: aim.walkerId || aim.defender,
          defender: aim.defender,
          walkerId: aim.walkerId,
          ...(aim.note ? { note: aim.note } : {})
        }
      };
    }

    case 'CHANGE_LIFE': {
      const amount = parseInt(action.amount, 10);
      if (Number.isNaN(amount) || amount === 0) {
        return { ok: false, reason: 'CHANGE_LIFE: missing or zero amount.', action };
      }
      const bounded = Math.max(-MAX_LIFE_SWING, Math.min(MAX_LIFE_SWING, amount));
      // 3B — any live seat, EMITTED lowercase. The legacy 'Player'/'AI' tokens
      // are read here and nowhere downstream (see the seats note above); an
      // unreadable target is refused rather than silently charged to the AI,
      // as it used to be.
      const target = liveSeatToken(state, action.target);
      if (!target) {
        return { ok: false, reason: `CHANGE_LIFE: "${action.target}" is not a player at this table.`, action };
      }
      return { ok: true, action: { ...action, amount: bounded, target } };
    }

    case 'ADD_COUNTER': {
      const found = findOnBattlefield(state, action.cardId);
      if (!found) {
        return { ok: false, reason: `ADD_COUNTER: card ${action.cardId} is not on any battlefield.`, action };
      }
      const amount = Math.max(-MAX_COUNTERS, Math.min(MAX_COUNTERS, parseInt(action.amount, 10) || 1));
      // `side` tells the applier which battlefield to touch (fixes both-sides bug)
      return { ok: true, action: { ...action, amount, side: found.side } };
    }

    case 'REMOVE_COUNTER': {
      const found = findOnBattlefield(state, action.cardId);
      if (!found) {
        return { ok: false, reason: `REMOVE_COUNTER: card ${action.cardId} is not on any battlefield.`, action };
      }
      const amount = Math.max(1, Math.min(MAX_COUNTERS, parseInt(action.amount, 10) || 1));
      return { ok: true, action: { ...action, amount, side: found.side } };
    }

    case 'ACTIVATE_ABILITY': {
      // Play report 2026-11-29 — the prompt's own capitalised seat tokens
      // ('Player', 'AI') named as an ability's target are read as the live
      // seat they mean; a "Player" aimed at Theater of Horrors fizzled.
      if (typeof action.targetCardId === 'string' && !isSeatId(action.targetCardId) && !findOnBattlefield(state, action.targetCardId)) {
        const seat = liveSeatToken(state, action.targetCardId);
        if (seat) action = { ...action, targetCardId: seat };
      }
      if(action.xValue!=null && (!Number.isSafeInteger(action.xValue)||action.xValue<0))return {ok:false,action,reason:'ACTIVATE_ABILITY: X must be a nonnegative integer.'};
      const found = activationSource(state, 'ai', action.cardId);
      if (!found || found.side !== 'ai') {
        return { ok: false, reason: `ACTIVATE_ABILITY: card ${action.cardId} is not on the AI battlefield or in its graveyard.`, action };
      }

      // 0.7.21 ZH — a permanent under a transform Aura has no abilities left.
      if (found.zone === 'battlefield' && hasLostAllAbilities(computeStatics(state), found.card) && !manuallyActivatedAbilities(found.card, found.zone, computeStatics(state)).length) {
        return { ok: false, reason: `ACTIVATE_ABILITY: "${found.card.name}" has lost all its abilities.`, action };
      }
      // 0.8.1 — "its activated abilities can't be activated this turn".
      if (found.zone === 'battlefield' && found.card.activationLocked) {
        return { ok: false, reason: `ACTIVATE_ABILITY: "${found.card.name}"'s activated abilities can't be activated this turn.`, action };
      }
      // The anti-cheat property: the ability is re-derived from the card's own
      // oracle text. The model picks an id from that list — it can never
      // describe an ability, a cost, or an effect of its own invention.
      const abilities = manuallyActivatedAbilities(found.card, found.zone, computeStatics(state));
      if (abilities.length === 0) {
        return { ok: false, reason: `ACTIVATE_ABILITY: "${found.card.name}" has no activatable ability.`, action };
      }
      let ability = abilities.find(a => a.id === action.abilityId);
      if (!ability) {
        // Unambiguous cards are forgiving; ambiguous ones are not, because
        // guessing would let a bad id pick the wrong ability.
        if (abilities.length === 1 && (found.zone !== 'graveyard' || !action.abilityId) &&
            // EDHREC cluster 143 (review) — nor a granted ability's id: its
            // grant is gone, and the one that remains is not what was asked.
            (!action.abilityId || !/\bClass\b/i.test(found.card.typeLine||'')&&!/#(?:equipGrant|granted|attached)\./.test(String(action.abilityId)))) {
          ability = abilities[0];
        } else {
          return {
            ok: false,
            reason: `ACTIVATE_ABILITY: "${found.card.name}" has ${abilities.length} abilities and "${action.abilityId}" matches none of them.`,
            action
          };
        }
      }

      // A planeswalker gets one loyalty ability per turn (0.3.0 R5)
      if (ability.kind === 'loyalty') {
        const limit = canActivateLoyalty(found.card, state);
        if (!limit.ok) {
          return { ok: false, reason: `ACTIVATE_ABILITY: ${limit.reason}`, action };
        }
        // EDHREC cluster 229 — "−X": a whole X from 0 to the walker's loyalty.
        if (loyaltyXAtom(ability)) {
          const x = Number(action.xValue ?? 0), have = normalizeCounters(found.card).loyalty || 0;
          if (!Number.isInteger(x) || x < 0 || (loyaltyXAtom(ability).x < 0 && x > have))
            return { ok: false, reason: `ACTIVATE_ABILITY: choose X from 0 to ${have} (the loyalty on "${found.card.name}").`, action };
        }
      }

      // EDHREC cluster 556 — "Pay X {E}": a whole X up to the energy the seat has.
      if (energyXAtom(ability)) {
        const x = Number(action.xValue ?? 0), have = playerCountersOf(state, 'ai').energy || 0;
        if (!Number.isInteger(x) || x < 0 || x > have) return { ok: false, reason: `ACTIVATE_ABILITY: choose X from 0 to ${have} (the {E} you have).`, action };
      }

      // Mana affordability is enforced in the applier via solveManaPayment,
      // mirroring CAST_SPELL; everything else is checked here.
      if (ability.timing === 'sorcery') {
        const timing = canActivateSorcerySpeed(state, 'ai');
        if (!timing.ok) return { ok: false, reason: `ACTIVATE_ABILITY: ${timing.reason}`, action };
      }
      const check = validateCosts(ability, found.card, state, 'ai', { manaSolvable: true });
      if (!check.ok) {
        return { ok: false, reason: `ACTIVATE_ABILITY: ${check.reason}`, action };
      }

      // 0.6.3 H6 — an ability that TARGETS is bound by the same rules the
      // player's activation is bound by: the target must satisfy the spec and
      // survive canTarget (shroud, hexproof, protection). aiExecutor stamps
      // action.targetCardId onto the stack item and nothing checked it. An
      // ability with a spec and NO target is refused outright — CR 601.2c, and
      // it is also what stops the AI paying a cost for nothing.
      // 0.8.5 S19 — an ability naming two targets with DIFFERENT specs (Oko's
      // −5): `targetCardIds` in printed order, each checked against ITS spec,
      // the side it names and canTarget through the one question every
      // surface asks (engine/sequencedTargets.js), and distinct (CR 601.2c).
      // A sequenced ability with the wrong count is refused outright, so the
      // AI never pays loyalty for an exchange the rung will not make.
      const seqSpecs = sequencedTargetSpecs(ability);
      if (seqSpecs) {
        const ids = Array.isArray(action.targetCardIds) ? action.targetCardIds : [];
        const want = seqSpecs.map(s => s.label).join(', then ');
        if (ids.length !== seqSpecs.length) {
          return {
            ok: false,
            reason: `ACTIVATE_ABILITY: "${found.card.name}"'s ability targets ${want} — pass targetCardIds with ${seqSpecs.length} ${seqSpecs.every(s=>s.zone==='players')?'player seat ids':'battlefield instance ids'} in that order.`,
            action
          };
        }
        if (new Set(ids).size !== ids.length) {
          return { ok: false, reason: `ACTIVATE_ABILITY: "${found.card.name}"'s targets must be different ${seqSpecs.every(s=>s.zone==='players')?'players':'permanents'}.`, action };
        }
        const seqStatics = computeStatics(state);
        for (let i = 0; i < ids.length; i += 1) {
          if (!sequencedTargetLegal(state, seqSpecs[i], ids[i], found.card, 'ai', seqStatics)) {
            const hit = findOnBattlefield(state, ids[i]);
            return {
              ok: false,
              reason: `ACTIVATE_ABILITY: "${found.card.name}"'s target ${i + 1} must be ${seqSpecs[i].label}, and ${hit ? `"${hit.card.name}"` : ids[i]} is not one (or can't be targeted).`,
              action
            };
          }
        }
        return { ok: true, action: { ...action, abilityId: ability.id, targetCardIds: ids } };
      }

      // EDHREC — with the SOURCE, so "another target creature" (Brash Taunter's
      // fight) refuses the source itself, as the player's picker does.
      // "Sacrifice X Treasures": as many as X names, and the target that X allows (CR 601.2b, 601.2c).
      let paidChoices = autoCostChoices(state, ability, found.card, 'ai', action.costChoices || {});
      if (!action.costChoices && action.xValue) paidChoices = costChoicesForX(ability, found.card, paidChoices, Number(action.xValue));
      if (!paidChoices) return { ok: false, action, reason: `ACTIVATE_ABILITY: "${found.card.name}": X can't be ${action.xValue}, there is not that much to pay with.` };
      const abilitySpec = aimWithX(triggerTargetSpec(ability, found.card), found.card,
        countedCostX(ability, found.card, paidChoices) ?? (action.xValue != null && !xBoundToTargetMv(ability) && manaCostOf(ability)?.x > 0 ? Number(action.xValue) : null));
      // EDHREC cluster 543 — "up to N" with no target named; a list of targets
      // passed alone (Tamiyo, Field Researcher's two creatures) is checked below.
      if (abilitySpec?.min===0 && !action.targetCardId && !(abilitySpec.max > 1 && Array.isArray(action.targetCardIds) && action.targetCardIds.length)) return {ok:true,action:{...action,abilityId:ability.id}};
      // EDHREC cluster 108 — several targets of one spec ("one or two target
      // creatures you control", The Earth Crystal): `targetCardIds`, sized to
      // the printed range, distinct, each legal on the named side.
      if (abilitySpec?.max > 1) {
        const ids = Array.isArray(action.targetCardIds) && action.targetCardIds.length ? action.targetCardIds : (action.targetCardId ? [action.targetCardId] : []);
        const min = abilitySpec.min ?? 1;
        if (ids.length < min || ids.length > abilitySpec.max) {
          return { ok: false, reason: `ACTIVATE_ABILITY: "${found.card.name}"'s ability targets ${abilitySpec.hint} — pass targetCardIds with ${min === abilitySpec.max ? min : `${min} to ${abilitySpec.max}`} battlefield instance ids.`, action };
        }
        if (new Set(ids).size !== ids.length) return { ok: false, reason: `ACTIVATE_ABILITY: "${found.card.name}"'s targets must be different permanents.`, action };
        const bad = ids.find(id => !zoneTargetLegal(state, { ...abilitySpec, sourceCard: found.card }, 'ai', id));
        if (bad) {
          const hit = findOnBattlefield(state, bad);
          return { ok: false, reason: `ACTIVATE_ABILITY: "${found.card.name}"'s ability targets ${abilitySpec.hint}, and ${hit ? `"${hit.card.name}"` : bad} is not one (or can't be targeted).`, action };
        }
        // EDHREC cluster 512 — and one creature type the targets share (Secret Tunnel).
        if (abilitySpec.sharedCreatureType && !shareCreatureType(state, ids)) return { ok: false, reason: `ACTIVATE_ABILITY: "${found.card.name}"'s targets must share a creature type.`, action };
        return { ok: true, action: { ...action, abilityId: ability.id, targetCardIds: ids, targetCardId: action.targetCardId || ids[0] } };
      }
      // A target read from its printed words alone, left unnamed, is chosen as it resolves: it has to be there (CR 602.2b).
      if (abilitySpec?.printed && !action.targetCardId && ['graveyard','players'].includes(abilitySpec.zone) && zoneTargetCandidates(state,{...abilitySpec,sourceCard:found.card},'ai').length)
        return {ok:true,action:{...action,abilityId:ability.id}};
      if (['graveyard','players','damageTargets','stack'].includes(abilitySpec?.zone)) return zoneTargetLegal(state,{...abilitySpec,sourceCard:found.card},'ai',action.targetCardId)
        ? {ok:true,action:{...action,abilityId:ability.id}} : {ok:false,action,reason:`ACTIVATE_ABILITY: "${found.card.name}"'s ability targets ${abilitySpec.hint || `something in the ${abilitySpec.zone} zone`} — pass targetCardId as one of: ${idList(zoneTargetCandidates(state,{...abilitySpec,sourceCard:found.card},'ai')) || 'none is legal right now'}.`};
      if (abilitySpec) {
        const tid = action.targetCardId || null;
        const hit = tid ? findOnBattlefield(state, tid) : null;
        const wrongSide = hit && ((abilitySpec.ownSideOnly && hit.side !== 'ai') || (abilitySpec.opponentOnly && hit.side === 'ai'));
        // 0.8.5 S19 — with the statics map: a spec may carry a power cap.
        // EDHREC cluster 331 — the state too, for a target that entered this turn (Forge of Heroes).
        if (!hit || !wrongSide && !abilitySpec.legal(hit.card, computeStatics(state), state, 'ai', found.card)) {
          return {
            ok: false,
            reason: `ACTIVATE_ABILITY: "${found.card.name}"'s ability targets ${abilitySpec.hint}, and ${tid ? `"${hit?.card?.name || tid}" is not one` : 'no target was named'}.`,
            action
          };
        }
        // 0.8.4 S16 — and the SIDE the spec names ("target creature you
        // control", The Fire Crystal; "you don't control"). The player's
        // picker has narrowed on these since 0.7.0 P4 (legalTargetsForSpec);
        // the AI's activation was checked for type and targetability only,
        // so the rule bound one side.
        if (wrongSide) {
          return {
            ok: false,
            reason: `ACTIVATE_ABILITY: "${found.card.name}"'s ability targets ${abilitySpec.hint}, and "${hit.card.name}" is on the wrong side.`,
            action
          };
        }
        if (!canTarget(found.card, 'ai', hit.card, hit.side, computeStatics(state))) {
          return {
            ok: false,
            reason: `ACTIVATE_ABILITY: "${hit.card.name}" can't be targeted by the AI's "${found.card.name}".`,
            action
          };
        }
      }
      if (ability.keyword === 'fortify') {
        const reason = fortifyActivationError(state, found.card, 'ai', action.targetCardId, { ability });
        if (reason) return { ok: false, reason: `ACTIVATE_ABILITY: ${reason}`, action };
      }

      return { ok: true, action: { ...action, abilityId: ability.id } };
    }

    case 'MOVE_ZONE': {
      const from = action.from || 'hand';
      const to = action.to || 'graveyard';
      if (!VALID_ZONES.has(from) || !VALID_ZONES.has(to)) {
        return { ok: false, reason: `MOVE_ZONE: invalid zone "${from}" → "${to}".`, action };
      }
      const fromKey = zoneKey('ai', MOVE_ZONE_SUFFIX[from]);
      const exists = (state[fromKey] || []).some(c => c.instanceId === action.cardId);
      if (!exists) {
        return { ok: false, reason: `MOVE_ZONE: card ${action.cardId} is not in the AI's ${from}.`, action };
      }
      return { ok: true, action: { ...action, from, to } };
    }

    // 0.7.19 — cycling / typecycling, activated from HAND.
    //
    // The anti-cheat property is the one ACTIVATE_ABILITY states: the ability is
    // re-derived from the card's own oracle text, so the model names a CARD and
    // never a cost or an effect of its own invention. `handActivatableAbilities`
    // is the same list the prompt was built from and the same one the executor
    // will re-derive, so the three cannot drift.
    //
    // Hand membership is re-checked HERE, at validation, and again in the
    // executor when it looks the card up — a proposal made against a stale
    // board is the known LLM failure, and this action moves a card out of the
    // hand outside CAST_SPELL for the first time.
    //
    // Mana affordability is deliberately NOT checked, mirroring CAST_SPELL and
    // ACTIVATE_ABILITY: the applier enforces it with the real solver.
    case 'SUSPEND_CARD': {
      const card=(state.aiHand||[]).find(c=>c.instanceId===action.cardId);
      const reason=suspendActionError(state,card,'ai');
      return reason?{ok:false,action,reason:`SUSPEND_CARD: ${reason}`}:{ok:true,action:{type:'SUSPEND_CARD',cardId:card.instanceId}};
    }
    // EDHREC cluster 212 — foretell a card from the AI's hand (its turn only);
    // mana is enforced by the applier, as for SUSPEND_CARD.
    // EDHREC cluster 213 — plot a card from the AI's hand (sorcery speed).
    case 'PLOT_CARD': {
      const card=(state.aiHand||[]).find(c=>c.instanceId===action.cardId);
      const reason=plotActionError(state,card,'ai');
      return reason?{ok:false,action,reason:`PLOT_CARD: ${reason}`}:{ok:true,action:{type:'PLOT_CARD',cardId:card.instanceId}};
    }
    case 'FORETELL_CARD': {
      const card=(state.aiHand||[]).find(c=>c.instanceId===action.cardId);
      const reason=foretellActionError(state,card,'ai');
      return reason?{ok:false,action,reason:`FORETELL_CARD: ${reason}`}:{ok:true,action:{type:'FORETELL_CARD',cardId:card.instanceId}};
    }
    // EDHREC cluster 281 — unlock a locked door of a Room the AI controls, as
    // a sorcery; mana is enforced by the applier, as for TURN_FACE_UP.
    case 'UNLOCK_DOOR': {
      const card=(state.aiBattlefield||[]).find(c=>c.instanceId===action.cardId);
      const door=Number(action.door);
      if(!Number.isInteger(door))return {ok:false,action,reason:'UNLOCK_DOOR: "door" must be 0 or 1.'};
      const reason=unlockDoorError(state,card,'ai',door);
      return reason?{ok:false,action,reason:`UNLOCK_DOOR: ${reason}`}:{ok:true,action:{type:'UNLOCK_DOOR',cardId:card.instanceId,door}};
    }
    // EDHREC cluster 209 — turn a face-down permanent the AI controls face
    // up; `kind` names the way when it has two (a manifested morph creature).
    // Mana is enforced by the applier, as for SUSPEND_CARD.
    case 'TURN_FACE_UP': {
      const card=(state.aiBattlefield||[]).find(c=>c.instanceId===action.cardId);
      const reason=turnFaceUpError(state,card,'ai');
      if(reason)return {ok:false,action,reason:`TURN_FACE_UP: ${reason}`};
      if(action.kind!=null&&!faceUpOptions(card).some(o=>o.kind===action.kind))
        return {ok:false,action,reason:`TURN_FACE_UP: "kind" must be one of ${faceUpOptions(card).map(o=>`"${o.kind}"`).join(', ')}.`};
      return {ok:true,action:{type:'TURN_FACE_UP',cardId:card.instanceId,...(action.kind!=null?{kind:action.kind}:{})}};
    }
    case 'CYCLE_CARD': {
      // EDHREC cluster 124 — commander ninjutsu is activated from the command
      // zone as well as the hand.
      const handCard = (state.aiHand || []).find(c => c.instanceId === action.cardId);
      const card = handCard || commandersInZone(state.aiCommandZone).map(e => e.commander)
        .find(c => c.instanceId === action.cardId && handActivatableAbilities(c).some(a => a.commanderNinjutsu));
      if (!card) {
        return { ok: false, reason: `CYCLE_CARD: card ${action.cardId} is not in the AI's hand.`, action };
      }
      const abilities = handActivatableAbilities(card).filter(a => handCard || a.commanderNinjutsu);
      if (abilities.length === 0) {
        return { ok: false, reason: `CYCLE_CARD: "${card.name}" has no cycling ability this engine can read.`, action };
      }
      const ability = abilities.find(a => a.id === action.abilityId) || abilities[0];
      if(ability.timing==='sorcery'){
        const timing=canActivateSorcerySpeed(state,'ai');
        if(!timing.ok)return {ok:false,reason:`CYCLE_CARD: ${timing.reason}`,action};
      }
      // EDHREC — a MANA ability paid from the hand (the Spirit Guides) never
      // uses the stack; the cycle executor is a stack path, so it is refused
      // here with the reason rather than charged and lost.
      if (ability.kind === 'mana') {
        return { ok: false, reason: `CYCLE_CARD: "${card.name}" is a mana ability from hand — not an AI action yet.`, action };
      }
      const check = validateCosts(ability, card, state, 'ai', { manaSolvable: true });
      if (!check.ok) return { ok: false, reason: `CYCLE_CARD: ${check.reason}`, action };
      // EDHREC cluster 124 — a named returned attacker must be one of this
      // seat's unblocked attackers; unnamed, the least valuable is returned.
      if (ability.keyword === 'ninjutsu' && action.returnCardId) {
        const atom = ability.costs.find(c => c.kind === 'returnToHand');
        if (!candidatesFor(state, 'ai', atom, card).some(c => c.instanceId === action.returnCardId)) {
          return { ok: false, reason: `CYCLE_CARD: "${card.name}"'s ninjutsu returns an unblocked attacking creature you control — ${action.returnCardId} is not one.`, action };
        }
      }
      // EDHREC — a Channel ability that TARGETS (Boseiju, Otawara, Eiganjo)
      // is bound by the same rule as an activation: the id must satisfy the
      // ability's spec, be on the right side and be targetable; a spec with
      // no target is refused outright (CR 601.2c).
      const cycleX = Math.max(0, parseInt(action.xValue, 10) || 0), cycleAim = graveyardXProblem(state, ability, 'ai', graveyardXAim(state, ability, 'ai', action, cycleX), cycleX);
      if (cycleAim) return { ok: false, action, reason: `CYCLE_CARD: "${card.name}" returns X cards — pass xValue and that many targetCardIds; ${cycleAim}.` };
      const cycleSpec = triggerTargetSpec(ability);
      if (cycleSpec?.min === 0 && !action.targetCardId) return { ok: true, action: { ...action, abilityId: ability.id } };
      if (['graveyard', 'players', 'damageTargets', 'stack'].includes(cycleSpec?.zone)) {
        return zoneTargetLegal(state, { ...cycleSpec, sourceCard: card }, 'ai', action.targetCardId)
          ? { ok: true, action: { ...action, abilityId: ability.id } }
          : { ok: false, action, reason: 'CYCLE_CARD: choose a legal target in the required zone.' };
      }
      if (cycleSpec) {
        const tid = action.targetCardId || null;
        const hit = tid ? findOnBattlefield(state, tid) : null;
        const statics = computeStatics(state);
        if (!hit || !cycleSpec.legal(hit.card, statics, state)) {
          return { ok: false, reason: `CYCLE_CARD: "${card.name}"'s ability targets ${cycleSpec.hint}, and ${tid ? `"${hit?.card?.name || tid}" is not one` : 'no target was named'}.`, action };
        }
        if ((cycleSpec.ownSideOnly && hit.side !== 'ai') || (cycleSpec.opponentOnly && hit.side === 'ai')) {
          return { ok: false, reason: `CYCLE_CARD: "${card.name}"'s ability targets ${cycleSpec.hint}, and "${hit.card.name}" is on the wrong side.`, action };
        }
        if (!canTarget(card, 'ai', hit.card, hit.side, statics)) {
          return { ok: false, reason: `CYCLE_CARD: "${hit.card.name}" can't be targeted by "${card.name}".`, action };
        }
      }
      return { ok: true, action: { ...action, abilityId: ability.id } };
    }

    default:
      return { ok: false, reason: `Unknown action type "${action.type}".`, action };
  }
};

/**
 * Validates enactor mutations. Returns { accepted, rejected } where rejected
 * entries carry a human-readable reason for the game log.
 */
export const validateEnactorMutations = (state, mutations) => {
  const accepted = [];
  const rejected = [];

  (Array.isArray(mutations) ? mutations : []).forEach(mut => {
    if (!mut || typeof mut !== 'object' || !mut.type) {
      rejected.push({ mutation: mut, reason: 'Malformed mutation.' });
      return;
    }

    switch (mut.type) {
      case 'LOG_MESSAGE':
        accepted.push(mut);
        break;

      // 3B — the verbs that pass through verbatim still lowercase a legacy
      // capitalised side, so nothing capitalised leaves the validator.
      case 'SHUFFLE_LIBRARY':
        accepted.push(lowercaseSeatField(mut, 'controller'));
        break;

      case 'MOVE_CARD': {
        if (!mut.cardId) {
          rejected.push({ mutation: mut, reason: 'MOVE_CARD without cardId.' });
          break;
        }
        // 0.7.7 W4 — an id that exists nowhere is a hallucination, and the
        // applier would drop it in silence. Refuse it here so the rejection
        // is visible in the log the player reads bug reports out of.
        if (!findAnyZone(state, mut.cardId)) {
          rejected.push({ mutation: mut, reason: `MOVE_CARD: no card with id ${mut.cardId} exists in any zone.` });
          break;
        }
        if (mut.to && !VALID_ZONES.has(String(mut.to).toLowerCase().replace('command', 'exile'))) {
          // 'command' handled by applier; anything else unknown is rejected
          if (String(mut.to).toLowerCase() !== 'command') {
            rejected.push({ mutation: mut, reason: `MOVE_CARD to unknown zone "${mut.to}".` });
            break;
          }
        }
        accepted.push(lowercaseSeatField(withoutEngineRiders(mut), 'controller'));
        break;
      }

      case 'CREATE_TOKEN': {
        const count = parseInt(mut.count ?? mut.amount ?? 1, 10) || 1;
        if (count < 1) {
          rejected.push({ mutation: mut, reason: 'CREATE_TOKEN with non-positive count.' });
          break;
        }
        // The applier reads `amount`; keep both fields consistent
        accepted.push({ ...lowercaseSeatField(mut, 'controller'), amount: Math.min(count, MAX_TOKENS), count: Math.min(count, MAX_TOKENS) });
        break;
      }

      case 'CHANGE_LIFE': {
        const amount = parseInt(mut.amount, 10);
        if (Number.isNaN(amount) || amount === 0) {
          rejected.push({ mutation: mut, reason: 'CHANGE_LIFE with missing/zero amount.' });
          break;
        }
        // 3B — a named target must be a live seat and leaves lowercase; an
        // unnamed one keeps the applier's own default.
        const named = mut.target !== undefined && mut.target !== null;
        const target = named ? liveSeatToken(state, mut.target) : null;
        if (named && !target) {
          rejected.push({ mutation: mut, reason: `CHANGE_LIFE: "${mut.target}" is not a player at this table.` });
          break;
        }
        accepted.push({
          ...mut,
          ...(named ? { target } : {}),
          amount: Math.max(-MAX_LIFE_SWING, Math.min(MAX_LIFE_SWING, amount))
        });
        break;
      }

      case 'ADD_COUNTER': {
        if (!mut.cardId || !findOnBattlefield(state, mut.cardId)) {
          rejected.push({ mutation: mut, reason: `ADD_COUNTER: card ${mut.cardId} is not on any battlefield.` });
          break;
        }
        const amount = Math.max(-MAX_COUNTERS, Math.min(MAX_COUNTERS, parseInt(mut.amount, 10) || 1));
        accepted.push({ ...mut, amount });
        break;
      }

      case 'REMOVE_COUNTER': {
        if (!mut.cardId || !findOnBattlefield(state, mut.cardId)) {
          rejected.push({ mutation: mut, reason: `REMOVE_COUNTER: card ${mut.cardId} is not on any battlefield.` });
          break;
        }
        const amount = Math.max(1, Math.min(MAX_COUNTERS, parseInt(mut.amount, 10) || 1));
        accepted.push({ ...mut, amount });
        break;
      }

      // 0.3.3 U2. Bounded like DRAW_CARDS. The applier decides HOW: the AI
      // picks heuristically, the player gets a picker — the model never names
      // which cards, so it cannot make the player pitch their best card.
      case 'DISCARD': {
        const amount = parseInt(mut.amount ?? 1, 10) || 1;
        if (amount < 1) {
          rejected.push({ mutation: mut, reason: 'DISCARD with non-positive amount.' });
          break;
        }
        // 3B — a named controller must be a live seat at this table; an
        // unnamed one keeps the applier's default (the resolving controller).
        const named = mut.controller !== undefined && mut.controller !== null;
        const controller = named ? liveSeatToken(state, mut.controller) : null;
        if (named && !controller) {
          rejected.push({ mutation: mut, reason: `DISCARD: "${mut.controller}" is not a player at this table.` });
          break;
        }
        accepted.push({ ...mut, ...(named ? { controller } : {}), amount: Math.min(amount, MAX_DRAWS) });
        break;
      }

      case 'DRAW_CARDS': {
        const amount = parseInt(mut.amount ?? 1, 10) || 1;
        if (amount < 1) {
          rejected.push({ mutation: mut, reason: 'DRAW_CARDS with non-positive amount.' });
          break;
        }
        accepted.push({ ...lowercaseSeatField(mut, 'controller'), amount: Math.min(amount, MAX_DRAWS) });
        break;
      }

      case 'TAP_UNTAP_CARD': {
        if (!mut.cardId || !findOnBattlefield(state, mut.cardId)) {
          rejected.push({ mutation: mut, reason: `TAP_UNTAP_CARD: card ${mut.cardId} is not on any battlefield.` });
          break;
        }
        accepted.push(mut);
        break;
      }

      // 0.7.7 W0 — MILL. The engine has had this applier since 0.2.x and the
      // enactor was never told about it, so every card whose text says "mill
      // N cards" and falls to this rung produced a Judge line describing a
      // mill that never happened. Measured from the user's saved log: five
      // narrated mills across Cemetery Tampering and Overlord of the
      // Balemurk, and the library count never moved once.
      case 'MILL': {
        // 3B — any live seat at this table (the legacy tokens read through asSeat).
        const side = liveSeatToken(state, mut.controller);
        if (!side) {
          rejected.push({ mutation: mut, reason: 'MILL without a valid controller.' });
          break;
        }
        const n = parseInt(mut.amount, 10);
        if (Number.isNaN(n) || n <= 0) {
          rejected.push({ mutation: mut, reason: 'MILL with a non-positive amount.' });
          break;
        }
        // Bounded like every other count here: a hallucinated 999 must not
        // deck a player out. The applier already stops at an empty library.
        accepted.push({ type: 'MILL', controller: side, amount: Math.min(20, n) });
        break;
      }

      // 0.7.7 W1 — three more the engine has always had and the enactor was
      // never told about. Each is bounded the way its neighbours are: a real
      // target, a sane count, a whitelisted side.
      //
      // ADD_COUNTER_TO_PLAYER_CREATURES is emitted only by the compiled
      // player-target counter effect after modal target validation. Keeping
      // that staged operation internal preserves the order of earlier modes;
      // the enactor can already use validated ADD_COUNTER for individual cards.
      // DELIBERATELY still withheld, with reasons, so the next reader does
      // DESTROY_AND_LOSE_STATS — the compiled Phthisis effect owns the
      //   target incarnation and last-known power/toughness sequence.
      // not "finish the list". CORRECTED by the 0.7.7 review, which enumerated
      // appliers-minus-validator and found this list two short of the truth —
      // a list whose whole purpose is completeness, incomplete.
      //
      // 0.7.10 Y1/Y2 REVISED IT AGAIN, and two of the reasons below were wrong
      // rather than merely conservative:
      //
      //   GRANT_TEMP was "documented scripted-only". Nothing was enforcing
      //   that, and it is the single most common shape in Magic — "+N/+N and
      //   gains trample until end of turn" is 40 of the 761 cached cards. It
      //   is bounded exactly like ADD_COUNTER: real ids, clamped numbers, a
      //   keyword whitelist. Opened, with those bounds, in Y2 below.
      //
      //   BECOME_CREATURE was "needs card-specific state the model cannot
      //   see", filed alongside LEVEL_UP and PUT_FROM_HAND. That was true of
      //   the VERB and not of the effect: BECOME_CREATURE is crew, and crew is
      //   the one animation whose P/T the model genuinely cannot supply. Y1
      //   adds ANIMATE_PERMANENT, which carries its own base P/T and needs no
      //   hidden state, and opens THAT. BECOME_CREATURE itself stays withheld
      //   for the original reason, now stated accurately.
      //
      // Still withheld, all nine (verified by the x7 test, which computes
      // appliers-minus-validator rather than trusting this list — the 0.7.7
      // review had to correct it by hand once already):
      //
      //   ADD_MANA           mana is conserved (architecture rule 6a); a model
      //                      minting it breaks the invariant the solver needs
      //   LOOK_TOP           opens a player REQUEST the enactor cannot answer
      //   FINISH_LOOK        applies an ordered, private library choice owned by the engine
      //   LIBRARY_DIG        opens a private player REQUEST the enactor cannot answer
      //   EXPLORE            reveals and may open a player REQUEST (the explored card's choice)
      //   BOLSTER            may open a player REQUEST (a tie for the least toughness)
      //   EMPOWER            empower (EDHREC cluster 553): creates a Jace token and
      //                      may open a player REQUEST (two Jace tokens)
      //   VENTURE            venture into the dungeon (EDHREC cluster 555): moves a
      //                      seat's venture marker, stacks a room ability and may open
      //                      a player REQUEST (the dungeon, or the room at a fork)
      //   TAKE_INITIATIVE    the initiative (EDHREC cluster 555): a designation whose
      //                      venture trigger the engine stacks
      //   UNTAP_CHOSEN       "untap a creature you control" (EDHREC cluster 555): may
      //                      open a player REQUEST (two or more tapped creatures)
      //   BECOME_RENOWNED    renown's stamp, set by its own combat-damage trigger
      //   CLASH              reveals two libraries' top cards and may open a player REQUEST
      //   COIN_FLIP          coin flips (EDHREC cluster 287): the randomness
      //                      is the engine's, flipped and logged before use
      //   RETURN_STACK_ITEM_TO_HAND the cast spell a trigger names (Krark):
      //                      the stack id is the event's, not the model's
      //   STAMP_STACK_ENTRY_COUNTERS the cast spell a trigger names (Communal
      //                      Brewing, EDHREC cluster 346): the same event's id
      //   PUT_COMMANDER_ONTO_BATTLEFIELD a commander from the command zone (Hellkite
      //                      Courser, EDHREC cluster 353): which one is a choice
      //                      the engine asks of the human
      //   ADD_COUNTER_OF_KIND another counter of a kind already there (Ichormoon
      //                      Gauntlet, EDHREC cluster 352): the kind may be a
      //                      choice the engine asks of the human
      //   POPULATE           populate (EDHREC cluster 291): the token copied
      //                      is a choice the engine asks of the human
      //   TOKENS_BECOME_COPY Brudiclad's "each other token you control becomes a
      //                      copy of that token" (EDHREC cluster 533): the token
      //                      is a choice the engine asks of the human
      //   TOKEN_COPY_OF_ONE  Twilight Diviner's "a copy of one of them" (EDHREC
      //                      cluster 533): the creatures are the entry batch's
      //                      own, and which one is asked of the human
      //   IF_NEW_TOKEN       Yenna's "if the token is an Aura" (EDHREC cluster
      //                      533): a fact about the token the engine just made
      //   MONARCH_COPY_OFFER Court of Vantress's copy (EDHREC cluster 533): the
      //                      monarchy decides which, and the "may" is asked of
      //                      the human
      //   HOLD_WHILE_TAPPED  an effect that lasts "for as long as this artifact
      //                      remains tapped" (EDHREC cluster 535): bound to the
      //                      source object the engine's own activation tapped
      //   BIND_BLOCK         "target creature blocks / can't block this creature
      //                      this turn" (EDHREC cluster 535): an edge to the
      //                      ability's own source, stamped by its resolution
      //   ADD_CHOSEN_MANA    mana of a chosen colour (EDHREC cluster 309): mana
      //                      is conserved, as ADD_MANA's is, and the split is a
      //                      choice the engine asks of the human
      //   CLEAR_PLAYER_COUNTERS  Final Act's "each opponent loses all counters" (EDHREC cluster 317)
      //   AGENT_EXILE        a find Opposition Agent exiles (EDHREC cluster 319): the
      //                      search is the engine's, and so is what it found
      //   FIGHT              a fight sized as it applies (EDHREC cluster 320): the
      //                      fight spell's own rung emits it, after what came first
      //   GRANT_MANA_RETENTION  a spell's kept mana for the turn (EDHREC cluster
      //                      320): The Last Agni Kai's resolution says it
      //   PAY_ENERGY         an energy gate's payment (EDHREC cluster 310): the
      //                      counters are the engine's, paid only as a gate is
      //   OFFER_DRAW         an offered draw (EDHREC cluster 313): the choice is
      //                      the offered player's, asked of a human
      //   LEARN              learn's optional discard to draw (EDHREC cluster
      //                      554): the card is a choice asked of the human
      //   CONTINUE_RESUMER   a rung's next step behind a parked choice (EDHREC
      //                      cluster 556's energy payment): engine bookkeeping
      //   STACK_REFLEXIVE    a reflexive ability (EDHREC cluster 294): it
      //                      triggers only once its gate was done, a fact
      //                      about a payment no model may assert
      //   RAD_MILL           rad counters (EDHREC cluster 297): the game's own
      //                      trigger, sized by the counters as it resolves
      //   COMBAT_MONARCH_THIS_TURN Forth Eorlingas!'s delayed trigger (EDHREC
      //                      cluster 298): the engine's, for this turn
      //   TURN_UNTAP_RIDER   Full Throttle's and All-Out Assault's untaps for
      //                      the turn (EDHREC cluster 301): the engine's own
      //   RETURN_RESOLVING_SPELL_TO_HAND marks the engine's own resolving spell
      //   FINISH_DIG         applies an engine-owned private library choice
      //   GRANT_PERMANENT_ABILITIES carries parsed, timestamped abilities supplied by a resolving engine effect
      //   REVEAL_TOP_ROUTE   same
      //   LEVEL_UP           needs card-specific state the model cannot see
      //   BECOME_PREPARED    a prepare card's own ability (EDHREC cluster 380):
      //                      the compiled rung names the creature it prepares
      //   BECOME_CREATURE    crew: the Vehicle prints the P/T, and which
      //                      Vehicle was crewed is a fact about a COST that was
      //                      paid, which no resolution snapshot records
      //   SADDLE             saddle (EDHREC cluster 236), for the same reason:
      //                      which creatures saddled the Mount is the cost's
      //   SUSPECT            suspect (EDHREC cluster 237): the compiled
      //                      emitter names the creature, a target or the event's
      //   UNSUSPECT_ALL      subject; the enactor has no reading of either
      //   COLLECT_EVIDENCE   collect evidence (EDHREC cluster 238): the event of
      //                      a paid cost, raised by the cost's payment only
      //   HIDEAWAY_TO_HAND   hideaway (EDHREC cluster 239): which card a
      //                      permanent hid face down is engine-owned and private
      //   PUT_FROM_HAND      needs card-specific state the model cannot see
      //   SCHEDULE_UPKEEP_DRAW delayed timing and trigger ownership are engine-owned
      //   SCHEDULE_UPKEEP_PAYMENT delayed timing and loss conditions are engine-owned
      //   SCHEDULE_DELAYED_DEPARTURE delayed timing and the same-object record are engine-owned
      //   WATCH_DEATH_LOSS   The Deck of Many Things' "When that creature dies, its owner loses
      //                      the game" (EDHREC cluster 529): the same-object watch and the
      //                      delayed trigger's controller are engine-owned
      //   EMIT_ATOMS_LIVE    a compiled ability's own atoms, re-read after its token (EDHREC cluster 168)
      //   CHOSEN_MODE        a chosen mode of a sequenced modal spell, read as its turn comes (EDHREC cluster 530)
      //   MODE_PICK          a mode's choice of cards or of a permanent (EDHREC cluster 530): the engine asks the human
      //   MODE_MILL_PICK     a mode's mill and its pick among the milled cards (EDHREC cluster 530)
      //   MODE_TYPE_DESTROY  a mode's chosen card type and its sweep (EDHREC cluster 530): the engine asks the human
      //   MODE_EACH_SACRIFICE a mode's sacrifice by each player (EDHREC cluster 530): each choice is its player's
      //   ATTACH_TO_NEWEST_TOKEN living weapon's attachment to the Germ it just made (EDHREC cluster 171)
      //   GRANT_UNCOUNTERABLE_THIS_TURN a compiled atom's turn shield (EDHREC cluster 174)
      //   GRANT_TOKEN_MULTIPLIER_THIS_TURN a compiled atom's turn doubler (EDHREC cluster 385)
      //   EXCHANGE_LIFE_TOUGHNESS a compiled atom's life and toughness exchange (EDHREC cluster 389)
      //   MUST_BLOCK_THIS_TURN a compiled atom's block requirement (EDHREC cluster 391)
      //   GRANT_TURN_SPELL_COPIES a compiled atom's copies for the turn (EDHREC cluster 396)
      //   LOSE_LIFE_UNLESS_DISCARDED a compiled atom's loss read off the batch's discards (EDHREC cluster 400)
      //   GRANT_COUNTER_TYPE a compiled atom's land type while a counter is on it (EDHREC cluster 406)
      //   COUNTER_STACK_ITEM documented scripted-only
      //   BOUNCE_ALL         a board-wide bounce with no filter the validator
      //                      could bound; DESTROY_ALL's filter has no twin here
      //   GRANT_HIDEAWAY_CAST  added by 0.7.7 H2, and the ONE thing the prompt
      //                      already tells the model it may never do — grant
      //                      permission to play an exiled card
      //   AMASS                          Orcish Bowmasters' amass is the compiled
      //                                  trigger's, never a claim of the model.
      //   GRANT_NEXT_SPELL_UNCOUNTERABLE  Mistrise Village's one-shot is the compiled
      //                      atom's own emission (EDHREC): a per-seat flag the cast
      //                      funnel consumes, not a thing an enactor may invent.
      //   GRANT_NEXT_SPELL_IMPROVISE  Archway's compiled instruction owns the one-shot casting permission.
      //   GRANT_FLASH_THIS_TURN  Borne Upon a Wind's permission for the turn, on
      //                      the same terms (EDHREC): the cast-timing check reads
      //                      the flag the compiled atom set.
      //   FORBID_OPPONENT_CASTS_THIS_TURN  Silence's lock on the other seats for
      //                      the turn, on the same terms (EDHREC).
      //   ADD_CAST_LOCK      Single Combat's lock on every player until the end
      //                      of its caster's next turn (EDHREC cluster 155), the
      //                      compiled atom's emission on the same terms.
      //   FORBID_ATTACKS_THIS_TURN  Orim's Chant kicked: no creature attacks
      //                      this turn (EDHREC cluster 177), the compiled atom's
      //                      emission on the same terms.
      //   STRIP_OPPONENTS_HEXPROOF  Arcane Lighthouse: the opponents'
      //                      creatures lose hexproof and shroud for the turn
      //                      (EDHREC cluster 182), the compiled atom's emission.
      //   SCHEDULE_DELAYED_RETURN  Nezahal's return at the next end step
      //                      (EDHREC cluster 182), the compiled atom's emission.
      //   LOCK_OPPONENTS_LIFE_GAIN  Roiling Vortex: the opponents can't gain
      //                      life this turn (EDHREC cluster 186).
      //   LOCK_GAME_RESULT_THIS_TURN  Angel's Grace: its controller can't lose
      //                      and their opponents can't win this turn (EDHREC
      //                      cluster 527), the compiled atom's emission.
      //   FLOOR_DAMAGE_LIFE_THIS_TURN  Angel's Grace: damage stops that
      //                      player's life total at 1 this turn, the same.
      //   ADD_END_STEP       turn structure is the engine's alone (0.7.19,
      //                      Y'shtola's named registry entry emits it); a
      //                      model minting extra steps would let one bad
      //                      resolution rewrite the turn
      //   SET_NO_MAX_HAND_SIZE
      //                      EDHREC cluster 66: Sea Gate Restoration's "no
      //                      maximum hand size for the rest of the game" is
      //                      the compiled atom's emission; a model granting
      //                      itself one would skip every cleanup discard.
      //   ADD_COMBAT_PHASE   EDHREC cluster 61: the additional combat phase is
      //                      the compiled atom's emission (Aggravated Assault,
      //                      Aurelia, Moraug …), withheld on ADD_END_STEP's
      //                      reasoning — turn structure is the engine's alone.
      //   GRANT_UNTIL_NEXT_TURN
      //                      EDHREC cluster 110: Elspeth, Storm Slayer's
      //                      "gain flying until your next turn" — a grant
      //                      that outlives the turn, the compiled atom's
      //                      emission; a model minting one would keep a
      //                      keyword past the sweep that ends every other.
      //   RETURN_GRAVEYARD_TO_HAND
      //                      EDHREC cluster 113: Dawn's "return all creature
      //                      cards with power 2 or less from your graveyard to
      //                      your hand" is the compiled atom's emission; a
      //                      model minting one would refill its hand at will.
      //   ADD_PERMANENT_TYPES
      //                      EDHREC cluster 112: Breach the Multiverse's "each
      //                      creature you control becomes a Phyrexian" is the
      //                      rung's emission; a model minting one would hand
      //                      any creature any type for good.
      //   LOCK_ATTACKS_WHILE_COUNTERED
      //                      EDHREC cluster 111: Promise of Loyalty's "can't
      //                      attack you … for as long as it has a vow counter"
      //                      is the keep-sacrifice settle's emission; a model
      //                      minting one would lock any creature out of
      //                      attacking it.
      //   NINJUTSU_ENTER     EDHREC cluster 124: ninjutsu's entry, tapped and
      //                      attacking, is the compiled ability's emission after
      //                      its cost returned an unblocked attacker; a model
      //                      minting one would put any hand card into combat.
      //   END_TURN           EDHREC cluster 542: "End the turn" (Sundial of
      //                      the Infinite, CR 723) exiles the whole stack and
      //                      skips to cleanup; the compiled atom's emission
      //                      alone — a model naming it would end any turn.
      //   REMOVE_ATTACKERS_FROM_COMBAT  EDHREC cluster 542: Illusionist's
      //                      Gambit's removal, which the additional combat's
      //                      rules then name; the compiled spell's emission.
      //   ADD_PHASE          EDHREC cluster 542: the additional beginning
      //                      phase (Sphinx of the Second Sun) and the additional
      //                      upkeep step (Paradox Haze) are the compiled
      //                      trigger's emission, withheld on ADD_END_STEP's
      //                      reasoning — turn structure is the engine's alone.
      //   ADD_EXTRA_TURN     EDHREC cluster 122: "take an extra turn after
      //                      this one" is the compiled atom's emission (Time
      //                      Warp, Nexus of Fate, Final Fortune …), withheld
      //                      on ADD_END_STEP's reasoning — turn structure is
      //                      the engine's alone, and a model minting one would
      //                      take every turn of the game.
      //   GRAVEYARD_TO_LIBRARY_BOTTOM
      //                      EDHREC cluster 120: Endurance's "up to one target
      //                      player puts all the cards from their graveyard on
      //                      the bottom of their library" is the compiled
      //                      trigger's emission; a model minting one would
      //                      empty any graveyard it liked.
      //   SHUFFLE_ZONES_INTO_LIBRARY
      //                      EDHREC cluster 108: Midnight Clock's twelfth hour
      //                      shuffles a hand and a graveyard into a library —
      //                      the compiled trigger's emission; a model minting
      //                      one would reset any zone it liked.
      //   SEARCH_LIBRARY_POLICY
      //                      EDHREC cluster 107: a seat the engine answers for
      //                      searches its own library by the search rung's
      //                      policy (Field of Ruin's "each player searches"),
      //                      as a pre-atom of the human's request. A model
      //                      minting one would tutor a card onto the
      //                      battlefield with a filter it wrote itself.
      //   EXERT_CARD         EDHREC cluster 61: Combat Celebrant's exert is the
      //                      resolution rung's answer to its own may; a model
      //                      exerting on its own would lock an untap step it
      //                      never paid for.
      //   EXILE_UNTIL        added by 0.7.19 for Chaos Wand, and withheld on
      //                      GRANT_HIDEAWAY_CAST's exact reasoning: it grants
      //                      permission to CAST an exiled card for free, which
      //                      is the one thing the prompt already forbids. It
      //                      also digs an unbounded number of cards out of a
      //                      library, and the validator has no way to bound
      //                      "until" against a state it cannot look ahead in.
      //   REVEAL_UNTIL_MV    added by 0.7.19 for Bag of Tricks, and withheld on
      //                      REVEAL_TOP_ROUTE's reasoning one step further: it
      //                      walks a library of unknown depth and PUTS A CARD
      //                      ONTO THE BATTLEFIELD for free, with the mana value
      //                      it hunts for supplied as a bare number. A model
      //                      that picked the number picks the permanent.
      //   DRAW_PER_DISCARDED_TYPES  added by 0.7.20 ZB for Kefka, Court Mage.
      //                      Its count is not a number anyone supplies: the
      //                      applier reads the cards the SAME mutation batch
      //                      discarded, or parks itself on the player's open
      //                      discard request. Handed to a model it would be a
      //                      draw of unknowable size, and the compiled rung
      //                      already serves every printing of the clause.
      //   ENTER_AS_COPY      added by 0.8.3 S15 for clones. The entry funnel's
      //   RETURN_AS_ENCHANTMENT  own hand-off (the entering card rides the
      //                      request) and the Enduring cycle's return; a model
      //                      naming either would be minting permanents.
      //   BECOME_COPY        added by 0.8.4 S16 for Thespian's Stage, The
      //                      Mycosynth Gardens and Shifting Woodland. It
      //                      rewrites a permanent's copiable values in place,
      //                      and the compiled rung serves every printing of the
      //                      sentence; a model naming it would be turning any
      //                      permanent into any other, permanently.
      //   CHOOSE_PLAYER      added by the four-seat series (wave 3, 3E) as the
      //                      compiler's "a player must be chosen" carrier: it
      //                      opens a player REQUEST (LOOK_TOP's reasoning) and
      //                      carries a resumer key the engine registers, which
      //                      no model can name.
      //   COPY_SPELL         added by 0.8.4 S16 for Dualcaster Mage, Reflections
      //                      of Littjara, Twincast and Narset's Reversal. The
      //                      copy rung in resolution.js serves every printing
      //                      the compiler reads, and it owns the copier's "you
      //                      may choose new targets" decision (a player ask);
      //                      a model naming it would mint a copy of whatever
      //                      stack id it guessed, with no one asked.
      // ADD_PLAYER_COUNTER is emitted by combat poison and proliferate; its recipient
      // and amount come from the resolving effect, not a free-form enactor action.
      //   PROLIFERATE        added by 0.8.1 (Karn's Bastion, Cankerbloom). The
      //   PROLIFERATE_PICKED  compiled atom's own hand-off: the applier asks the
      //                      player or applies the AI's policy; a model naming
      //                      either would be growing any counter it liked.
      //   LOCK_ACTIVATIONS   added by 0.8.1 for Koma, Cosmos Serpent's first
      //                      mode. A restriction the compiled mode places on
      //                      the permanent it just tapped; a model naming it
      //                      would be shutting off any permanent it liked.
      //   FINISH_COMBAT_PREVENTION completes damage after prevention's token
      //                      entry choices, before the next priority window.
      //   PREVENT_COMBAT_DAMAGE stores the compiled spell or ability's
      //                      durational prevention, never an enactor-selected shield.
      //   UNLOCK_DOOR        EDHREC cluster 281: a Room's door, applied by the
      //                      unlock special action after its payment; the
      //                      action UNLOCK_DOOR is the model's way in.
      //   GRANT_TEXT_UNTIL_EOT EDHREC cluster 280: a compiled quoted grant's
      //                      text until end of turn; a model naming it would
      //                      be writing abilities onto permanents.
      //   PREVENTION_REWARDS EDHREC cluster 279: the replacement layer's own
      //                      wrapper for a prevention with a payoff; a model
      //                      naming it would be inventing counters and mills.
      //   FINISH_LAND_PLAY notifies land-play observers after actual entry;
      //                      only the legal land-play action can issue this event.
      //   DRAW_FOR_OPPONENTS_WHO_DREW finishes a compiled draw sequence.
      //   EXILE_STACK_SPELLS removes the explicitly selected spell objects;
      //     only a compiled stack-exile instruction can propose this list.
      //   ANNOUNCE_UNTAP_COST announces actual untaps observed during payment
      //     after the activated ability is on the stack; its snapshots are internal.
      //   DRAW_THEN_PUT_CHOICE offers the hand after a compiled ability's draw;
      //     it carries an engine-owned stack item and cannot be proposed.
      //   FINISH_DRAW_PUT completes that ability after the chosen entry,
      //     checking the actual entering permanent before its conditional reward.
      //   FINISH_DRAW_RETURN completes the engine-owned draw-and-return choice.
      //   FIND_CAST_DISCARD  EDHREC cluster 531: Malcolm's discard after its counter
      //                      and its draw; it names an engine-owned stack item
      //                      and cannot be proposed.
      //   FINISH_DRAW_AFTER resumes a compiled draw ability after its draw
      //                      replacement choices; the owning stack item alone supplies the effect.
      //   DRAW_PER_COUNTER   added by 0.8.0 S10 for The One Ring, on
      //                      DRAW_PER_DISCARDED_TYPES' reasoning: its count is
      //                      a tally the applier reads off the live permanent,
      //                      never a number a model supplies.
      //   CREATE_TOKEN_BATCH scripted simultaneous token definitions; the
      //                      ordinary enactor token verb remains CREATE_TOKEN.
      //   ESIX_REPLACE       added by 0.7.23 ZO. The replacement layer's own
      //                      hand-off for Esix's choice; the layer emits it,
      //                      nobody else may — a model naming it would be
      //                      replacing tokens with copies of anything it liked.
      //   GRANT_CAST_WINDOW  added by 0.7.21 ZJ for Emry, Lurker of the Loch,
      //                      and withheld on GRANT_HIDEAWAY_CAST's exact
      //                      reasoning: it grants permission to cast a card
      //                      from a zone it cannot normally be cast from.
      //   EXTRA_LAND_DROP    added by 0.7.20 ZD for Explore. A land allowance
      //                      is permission the RULES grant; a model minting
      //                      one for itself would be the cheapest cheat on the
      //                      list, and the compiled rung serves every printing.
      //   BLOCK_TAX          only a compiled blocking-cost effect may impose the tax;
      //   BLOCK_LIMIT        EDHREC cluster 132: Mirri's attack trigger only; a model minting it would cap the defenders' blocks at will.
      //   GOAD               only compiled goad effects may impose the status;
      //                      the engine derives its controller and duration.
      //   BECOME_MONARCH     the designation changes through printed effects
      //                      and its inherent triggers, never actor narration.
      //   RING_TEMPTS        EDHREC cluster 131: emitted only by the compiled atom; a model minting one would level its own Ring and pick any bearer.
      //   ADD_QUOTED_EMBLEM  EDHREC cluster 143: emitted only by the compiled "You get an emblem with" atom; a model minting one would write itself any lasting ability.
      //   NTH_RESOLUTION_STAMP  EDHREC cluster 146: the counting rung's record of "the Nth time this ability has resolved this turn"; a model minting one would skip to any branch.
      //   REMEMBER_ENTRY_LIFE_LOSS  EDHREC cluster 149: Soulgorger Orgg's entry only; a model minting one would bank any life total for the leaves-the-battlefield gain.
      //   NO_COMBAT_DAMAGE   EDHREC cluster 149: Master of Cruelties' rider only; a model minting one would switch off any creature's combat damage.
      //   REVEAL_UNTIL_COUNT EDHREC cluster 151: Old Stickfingers' cast trigger only; a model minting one would mill a library at will.
      //   SKIP_TURNS         EDHREC cluster 153: Eater of Days' entry only; a model minting one would take a seat's turns away.
      //   GRANT_FLASH_UNTIL_NEXT_TURN  EDHREC cluster 132: Teferi's +1 only; a model minting it would cast sorceries at instant speed for free.
      //   FORBID_OPPONENT_CASTS_OUTSIDE_HAND  EDHREC cluster 557: Avatar's Wrath's restriction only; a model minting it would lock every opponent's commander in the command zone.
      //   GRANT_FLASHBACK    EDHREC cluster 133: Snapcaster Mage, Flashback and Past in Flames only; a model minting it would recast its graveyard.
      //   BECOME_MONSTROUS   EDHREC cluster 215: monstrosity's own designation, after its counters; a model minting it would fire "becomes monstrous" triggers at will.
      //   GRANT_BACKUP       EDHREC cluster 225: backup's grant of the source's printed lines to its target, emitted by the compiled trigger; a model minting it could hand any creature any text.
      //   MARK_EXILE_IF_DIES EDHREC cluster 228: "if that creature would die this turn, exile it instead", emitted ahead of the ability's own damage; a model minting it would exile any creature's death.
      //   DIE_EXILE_THIS_TURN  EDHREC cluster 228: Malicious Malfunction's turn-long replacement; a model minting it would exile every death this turn.
      //   DIE_EXILE_DAMAGED  EDHREC cluster 228: a spell's own "dealt damage by ~" paragraph, read by the spell rung; it does nothing on its own.
      //   UNATTACH_EQUIPMENT EDHREC cluster 219: reconfigure's unattach, emitted by the compiled ability for its own source; a model minting it would unequip any creature's Equipment.
      //   EARTHBEND          EDHREC cluster 216: the earthbend keyword action's stamp, emitted by the compiled ability with its counters; a model minting it would animate lands with a free return.
      //   NEXT_CAST_DELAYED  EDHREC cluster 270: a "when you next cast" record, emitted by its compiled ability; a model minting it would copy any spell.
      //   STACK_SPELL_COPY  EDHREC cluster 272: Wandering Archaic's declined tax puts a copy trigger for a spell on the stack; a model minting it would copy any spell.
      //   GAIN_SELF_ABILITY  EDHREC cluster 273: a permanent keeps a quoted ability (Summon: Primal Odin), emitted by its compiled chapter; a model minting it would write rules text.
      //   TEMP_ATTACK_TAX  EDHREC cluster 273: Summon: Yojimbo's attack tax until its controller's next turn, emitted by its compiled chapter; a model minting it would tax any attack.
      //   TEMP_SPELL_TAX  EDHREC cluster 328: Elspeth Conquers Death's spell tax until its controller's next turn, emitted by its compiled chapter; a model minting it would tax any spell.
      //   HARNESS            EDHREC cluster 269: an Infinity Stone's harness, emitted by its compiled ability; a model minting it would wake any ∞ ability for free.
      //   HALF_COPIES_IF_DIED EDHREC cluster 264: Saw in Half's copies, read off its own destroy's ledger; a model minting it would copy any creature.
      //   TURN_GRAVEYARD_EXILE EDHREC cluster 263: Yawgmoth's Will's exile for the turn, emitted by its compiled spell.
      //   ATTACH_TO_TARGET   EDHREC cluster 263: Codsworth's and Brass Squire's attachment, emitted by the compiled ability with its two targets.
      //   GRANT_GRAVEYARD_PERMISSION EDHREC cluster 261: Chainer's turn permission, emitted by its compiled ability; a model minting it would cast from its graveyard for free.
      //   AWAKEN             EDHREC cluster 258: awaken's stamp, emitted as an awakened spell finishes resolving; a model minting it would animate lands for free.
      //   MUTATE_MERGE       EDHREC cluster 551: a mutating spell's merge, emitted as it resolves (engine/mutate.js); a model minting it would merge any card onto any creature.
      //   ANIMATE_ARTIFACT   EDHREC cluster 543: an artifact made a creature for good (Tezzeret's Robot and 4/4), emitted by the compiled ability with its target; a model minting it would animate artifacts for free.
      //   GRANT_LOYALTY_ACTIVATIONS EDHREC cluster 543: The Chain Veil's extra loyalty activation, emitted by its compiled ability; a model minting it would activate its planeswalkers without limit.
      //   PUT_ALL_COMMANDERS EDHREC cluster 543: Tevesh Szat's −10, emitted by its compiled ability; a model minting it would take every commander from the command zones.
      //   GRANT_EXILED_CAST  printed exile-and-cast effects own the target,
      //                     controller, mana permission, and expiry window.
      //   EXILE_TOP_CHOOSE   added by cluster 532 for Party Thrasher: the exile,
      //                      the choice among those cards and the one stamp
      //                      are one resolution's — withheld like EXILE_UNTIL.
      //   BECOME_DAY_NIGHT   added by cluster 534: "it becomes day/night" —
      //                      the designation, the daybound permanents it turns
      //                      and its triggers are the engine's (dayNight.js);
      //                      a model minting it would turn every Werewolf.
      //   TRANSFORM_ANY      added by cluster 534 for Tovolar, Dire Overlord:
      //                      which Human Werewolves transform is a choice the
      //                      engine asks of the human — withheld like TRANSFORM.
      //   FLIP               added by cluster 546 for the Kamigawa flip cards:
      //                      a permanent flips once, for good, and only its own
      //                      ability says when — withheld like TRANSFORM.
      //   WATCH_COMBAT_HIT   added by cluster 546 for Stensian Sanguinist: the
      //                      delayed trigger its own attack trigger leaves on the
      //                      creature it targeted — withheld like WATCH_DEATH_LOSS.
      //   ATTACH_ONE_OF      added by cluster 540 for Zack Fair: one of the
      //                      Equipment that were on a sacrificed source onto its
      //                      target, emitted by the compiled ability with what
      //                      the cost recorded; which one is a choice the engine
      //                      asks of the human — withheld like ATTACH_TO_TARGET.
      //   DICE_ROLLED        the roll itself is the engine's (services/gameEngine
      //                      is the one source of randomness, engine/dice the one
      //                      place replacements are applied). This verb only
      //                      ANNOUNCES a roll that already happened, so a model
      //                      emitting it would be claiming an event with no die
      //                      behind it — and "whenever you roll one or more
      //                      dice" payoffs would fire for free.
      //   WIN_GAME           added by 0.8.4 S18 for Mechanized Production,
      //   LOSE_GAME          Hellkite Tyrant and Biovisionary. The game's end
      //                      is the one verb no model may speak: the compiled
      //                      rung serves every printing, and a narrated win
      //                      would end a match on a hallucination.
      //   GRANT_PLAYER_PROTECTION  added by 0.8.4 S18 for The One Ring and
      //                      Teferi's Protection. A shield against every
      //                      target and all damage, until the player's next
      //                      turn — a model granting it to itself would be
      //                      the cheapest defence on the list.
      //   GRANT_PLAYER_HEXPROOF  added by EDHREC cluster 57 for Dawn's Truce's
      //                      "You and permanents you control gain hexproof":
      //                      the caster's own hexproof until end of turn,
      //                      emitted only by the compiled mass grant.
      //   PHASE_OUT          added by 0.8.4 S18 (Teferi's Protection, Slip
      //                      Out the Back, Talon Gates of Madara). Removal
      //                      from every scan with a guaranteed return; the
      //                      compiled rung serves the corpus's printings.
      //   EXILE_RESOLVING_SPELL  added by 0.8.4 S18 for "Exile Teferi's
      //                      Protection": a disposal instruction to the
      //                      applier about the spell it is resolving, which
      //                      only the compiled spell rung is resolving.
      //   CONDITIONAL        added by 0.8.4 S18: the emitter's hand-off of a
      //                      same-ability conditional printed after a token
      //                      mint, carrying pre-built consequence mutations.
      //                      The layer emits it, nobody else may — a model
      //                      naming it would be smuggling any mutation list
      //                      past this validator inside `then`.
      //   SET_TEMP_CHARACTERISTICS  compiled-only type/base changes with an
      //                      announced target or a resolution-time creature
      //                      group. The compiler binds paid X and the applier
      //                      supplies the timestamp; the enactor cannot set it.
      //   LIBRARY_SEARCHED  engine search completion emits this event; an
      //                      enactor cannot invent a search to trigger observers.
      //   REQUIRE_ATTACKS    compiled combat requirements own their audience
      //                      and duration; the enactor cannot impose them.
      //   BECOME_VANILLA_CREATURE  added by 0.8.5 S19 for Oko, Thief of
      //                      Crowns' +1. It rewrites a permanent's type line,
      //                      colour, base P/T and abilities in place, for good
      //                      (engine/vanilla.js); the compiled rung serves the
      //                      printing, and a model naming it would be turning
      //   ATTACH_FORTIFICATION  EDHREC cluster 562: Fortify attachments move
      //                      through ACTIVATE_ABILITY with target land validation.
      //   TIME_TRAVEL        EDHREC cluster 563: Time Travel counter adjustments
      //                      are resolved by compiled spells/abilities and choices.
      //   EXILE_UNTIL_NONLAND_SUSPEND  EDHREC cluster 563: The Tenth Doctor's
      //                      Allons-y! exile-and-suspend is owned by the trigger.
      //   EXILE_TOP_MV_SUSPEND  EDHREC cluster 563: The Parting of the Ways's
      //                      Chapter I exile-and-suspend is owned by the Saga.
      //   DETAIN             EDHREC cluster 563: Detain stamps until the
      //                      detainer's next turn are emitted by compiled abilities.
      //                      any permanent into a 3/3 with no abilities.
      //   BECOME_TREASURE    added by EDHREC cluster 474 for Vraska, Betrayal's
      //                      Sting's −2: the same permanent stamp, a creature
      //                      made a Treasure for good; a model naming it would
      //                      be turning any creature into a mana rock.
      //   ADD_NAME_CAST_LOCK added by EDHREC cluster 505 for Reflector Mage: a
      //                      player's cast lock by a card name until a seat's
      //                      next turn; a model naming it would forbid any
      //                      card it liked to any player.
      //   CANT_BLOCK_WHILE   added by EDHREC cluster 476 for There and Back
      //                      Again's chapter I: a block lock tied to a source
      //                      the statics watch; a model naming it would lock
      //                      any creature for as long as anything stays.
      //   EXCHANGE_CONTROL   added by 0.8.5 S19 for Oko's −5. A two-way
      //                      control change the sequenced target session aims
      //                      and the compiled rung re-checks per target (CR
      //                      701.10b); a model naming it would be swapping any
      //                      two permanents it liked.

      // 0.7.10 Y1 — ANIMATE_PERMANENT. Bounded the way DAMAGE_CREATURE below
      // is: every id must be a real permanent on a real battlefield, and the
      // stats are clamped. An id that is not there is DROPPED rather than
      // failing the whole mutation — "each noncreature artifact you control"
      // is a list the model builds by reading the board, and one stale entry
      // must not cost the other three.
      case 'ANIMATE_PERMANENT': {
        // findAnyZone, NOT findOnBattlefield — the snapshot problem again.
        // This validator runs against the PRE-resolution state, and the review
        // executed the legitimate combo it was rejecting: [MOVE_CARD from
        // graveyard to battlefield, ANIMATE that card] had its animation
        // refused because the card was not on a battlefield YET. Existence
        // anywhere is the hallucination check; battlefield-ness at apply time
        // is the applier's, whose idSet simply skips a card that is not there.
        const ids = (Array.isArray(mut.cardIds) ? mut.cardIds : [])
          .filter(id => findAnyZone(state, id));
        if (ids.length === 0) {
          rejected.push({ mutation: mut, reason: 'ANIMATE_PERMANENT: none of those ids name a real card.' });
          break;
        }
        const p = parseInt(mut.power, 10);
        const t = parseInt(mut.toughness, 10);
        if (Number.isNaN(p) || Number.isNaN(t) || p < 0 || t < 1) {
          rejected.push({ mutation: mut, reason: 'ANIMATE_PERMANENT needs a base power and a toughness of at least 1.' });
          break;
        }
        accepted.push({
          type: 'ANIMATE_PERMANENT', cardIds: ids,
          power: Math.min(20, p), toughness: Math.min(20, t),
          flags: grantableFlags(mut.flags),
          ...(Array.isArray(mut.colors) ? {colors:[...new Set(mut.colors.filter(c=>['W','U','B','R','G'].includes(c)))]} : {}),
          ...(Array.isArray(mut.cardTypes) ? {cardTypes:mut.cardTypes.filter(t=>t==='Artifact')} : {}),
          // Subtypes affect tribal interactions; retain the existing bounded
          // vocabulary check while placing them after the type-line separator.
          subtypes: (Array.isArray(mut.subtypes) ? mut.subtypes : [])
            .filter(s => typeof s === 'string' && /^[A-Za-z' -]{2,20}$/.test(s)).slice(0, 3)
        });
        break;
      }

      // 0.7.10 Y4 — REQUEST_CHOICE, the verb for handing a decision back.
      //
      // Bounded differently from its neighbours, and the difference matters:
      // the others are checked because a model can hallucinate a VALUE, this
      // one because a model can hallucinate a QUESTION. A malformed request
      // does not merely fail — it would set `pendingCardPick`, which the step
      // funnel holds on, so an unanswerable one stops the turn.
      //
      // SHAPE IS CHECKED HERE; LIVENESS IS NOT, AND THAT IS DELIBERATE. This
      // whole function runs ONCE, against the state as it was BEFORE the
      // resolution — the snapshot problem 0.7.9 X5 recorded. Breach the
      // Multiverse is the motivating card and the proof: it mills ten, THEN
      // chooses from the graveyards the mill just filled. Checking the pool
      // from here would reject the very request this verb exists to make,
      // because at validation time those cards are still in the libraries.
      //
      // So the empty-pool answer belongs to the applier, which sees live
      // state — and it already refuses to open a picker over nothing.
      case 'REQUEST_CHOICE': {
        // 3B — any seat's pick zone at THIS table (`pickZonesFor` walks
        // `seatsOf`; `ai4Graveyard` at a four-seat table is refused as `foo` is).
        if (!pickZonesFor(state).includes(mut.zone)) {
          rejected.push({ mutation: mut, reason: `REQUEST_CHOICE: "${mut.zone}" is not a zone that can be picked from.` });
          break;
        }
        if (!zoneAllowsAction(mut.zone, mut.action, state)) {
          rejected.push({ mutation: mut, reason: `REQUEST_CHOICE: "${mut.action}" cannot be done to a card in ${mut.zone}.` });
          break;
        }
        const count = Math.max(1, Math.min(5, parseInt(mut.count, 10) || 1));
        accepted.push({
          type: 'REQUEST_CHOICE',
          // Only an EXPLICIT controller passes through. Stamping 'player' for
          // an omitted one (the first cut here did) re-routed an AI-cast
          // Zombify's pick to the human, who then GAINED the reanimated card
          // — the applier's fallback to the resolving item's controller is
          // the right default, and it can only fire if this stays undefined.
          // 3B — any live seat at this table.
          controller: liveSeatToken(state, mut.controller) || undefined,
          zone: mut.zone, action: mut.action, count,
          min: Math.max(0, Math.min(parseInt(mut.min, 10) || 0, count)),
          filterTypes: Array.isArray(mut.filterTypes)
            ? mut.filterTypes.filter(t => typeof t === 'string').slice(0, 4) : null,
          // Not intersected with a pool here for the same snapshot reason;
          // `poolFor` filters the live zone, so a stale id simply never
          // appears as a candidate.
          candidateIds: Array.isArray(mut.candidateIds)
            ? mut.candidateIds.filter(id => typeof id === 'string') : null,
          sourceName: typeof mut.sourceName === 'string' ? mut.sourceName.slice(0, 60) : null,
          prompt: typeof mut.prompt === 'string' ? mut.prompt.slice(0, 120) : null,
          tapped: !!mut.tapped
        });
        break;
      }

      // 0.7.10 Y2 — GRANT_TEMP, the highest-frequency shape in the game.
      // Same bounds as ADD_COUNTER (real ids, clamped numbers) plus a keyword
      // WHITELIST, which is the part that matters: `flags` are written onto the
      // card as raw boolean properties, so an unfiltered list lets the model
      // invent `card.indestructible` — or, worse, overwrite a field the engine
      // owns like `tapped` or `owner`. The whitelist is what makes this
      // bounded rather than arbitrary state assignment.
      case 'GRANT_TEMP': {
        // findAnyZone for the same reason as ANIMATE_PERMANENT directly
        // above: "reanimate it, then it gains haste" is one batch, and the
        // pre-resolution snapshot has the creature in the graveyard.
        const ids = (Array.isArray(mut.cardIds) ? mut.cardIds : [])
          .filter(id => findAnyZone(state, id));
        if (ids.length === 0) {
          rejected.push({ mutation: mut, reason: 'GRANT_TEMP: none of those ids name a real card.' });
          break;
        }
        const flags = grantableFlags(mut.flags);
        const tp = Math.max(-MAX_TEMP_PT, Math.min(MAX_TEMP_PT, parseInt(mut.tempPower, 10) || 0));
        const tt = Math.max(-MAX_TEMP_PT, Math.min(MAX_TEMP_PT, parseInt(mut.tempToughness, 10) || 0));
        const protection = (Array.isArray(mut.protection) ? mut.protection : [])
          .map(c => String(c).toLowerCase()).filter(c => PROTECTION_COLORS.includes(c));
        if (tp === 0 && tt === 0 && flags.length === 0 && protection.length === 0) {
          rejected.push({ mutation: mut, reason: 'GRANT_TEMP that grants nothing the engine can apply.' });
          break;
        }
        accepted.push({ type: 'GRANT_TEMP', cardIds: ids, tempPower: tp, tempToughness: tt, flags, protection });
        break;
      }

      case 'DAMAGE_CREATURE': {
        if (!mut.cardId || !findOnBattlefield(state, mut.cardId)) {
          rejected.push({ mutation: mut, reason: `DAMAGE_CREATURE: card ${mut.cardId} is not on any battlefield.` });
          break;
        }
        const n = parseInt(mut.amount, 10);
        if (Number.isNaN(n) || n <= 0) {
          rejected.push({ mutation: mut, reason: 'DAMAGE_CREATURE with a non-positive amount.' });
          break;
        }
        accepted.push({ type: 'DAMAGE_CREATURE', cardId: mut.cardId, amount: Math.min(99, n) });
        break;
      }

      case 'EXILE_TOP': {
        // 3B — any live seat at this table.
        const from = liveSeatToken(state, mut.from || mut.controller);
        if (!from) {
          rejected.push({ mutation: mut, reason: 'EXILE_TOP without a valid side.' });
          break;
        }
        const n = parseInt(mut.amount, 10);
        if (Number.isNaN(n) || n <= 0) {
          rejected.push({ mutation: mut, reason: 'EXILE_TOP with a non-positive amount.' });
          break;
        }
        // castPermission is NEVER accepted from the model: it grants free
        // casts, and the impulse rungs that stamp it own the window's
        // expiry. Rebuilt field by field so a hallucinated one cannot ride.
        accepted.push({ type: 'EXILE_TOP', from, amount: Math.min(20, n) });
        break;
      }

      case 'EXILE_ZONE': {
        if (String(mut.zone || 'graveyard').toLowerCase() !== 'graveyard') {
          rejected.push({ mutation: mut, reason: 'EXILE_ZONE: only graveyards can be exiled this way.' });
          break;
        }
        // 3B — a live seat, or 'all' ('both' the two-seat alias the applier keeps).
        const side = sideToken(state, mut.side || 'both');
        if (!side) {
          rejected.push({ mutation: mut, reason: 'EXILE_ZONE without a valid side.' });
          break;
        }
        accepted.push({ type: 'EXILE_ZONE', zone: 'graveyard', side });
        break;
      }

      case 'DESTROY_ALL': {
        // Board wipe. Validate the filter shape; bound it so a hallucinated
        // filter can't do something the UI can't represent.
        const filter = mut.filter && typeof mut.filter === 'object' ? mut.filter : {};
        const clean = {};
        if (Array.isArray(filter.types) && filter.types.length > 0) {
          clean.types = filter.types.map(t => String(t).toLowerCase()).slice(0, 4);
        }
        // 3B — a live seat, or 'all' ('both' kept); anything else is dropped
        // from the filter, as an unreadable side always was.
        if (filter.side) {
          const side = sideToken(state, filter.side);
          if (side) clean.side = side;
        }
        if (filter.mvMax !== undefined) {
          const n = parseInt(filter.mvMax, 10);
          if (!Number.isNaN(n)) clean.mvMax = Math.max(0, Math.min(20, n));
        }
        if (filter.mvMin !== undefined) {
          const n = parseInt(filter.mvMin, 10);
          if (!Number.isNaN(n)) clean.mvMin = Math.max(0, Math.min(20, n));
        }
        if (filter.toughnessMax !== undefined) {
          const n = parseInt(filter.toughnessMax, 10);
          if (!Number.isNaN(n)) clean.toughnessMax = Math.max(0, Math.min(20, n));
        }
        clean.excludeIndestructible = filter.excludeIndestructible !== false;
        accepted.push({ ...withoutEngineRiders(mut), filter: clean });
        break;
      }

      // 0.3.2 T3. Bounded hard: the permanent must actually be in play, and
      // the new controller must be a real side. `duration` is whitelisted to
      // 'endOfTurn' so a hallucinated value cannot produce a marker that no
      // sweep knows how to clear — which would strand the permanent.
      case 'GAIN_CONTROL': {
        if (!mut.cardId || !findOnBattlefield(state, mut.cardId)) {
          rejected.push({ mutation: mut, reason: `GAIN_CONTROL: card ${mut.cardId} is not on any battlefield.` });
          break;
        }
        // 3B — any LIVE seat at this table: a permanent never changes hands
        // to a seat that has left the game (CR 800.4a).
        const controller = liveSeatToken(state, mut.controller);
        if (!controller) {
          rejected.push({ mutation: mut, reason: 'GAIN_CONTROL without a valid controller.' });
          break;
        }
        accepted.push({
          type: 'GAIN_CONTROL',
          cardId: mut.cardId,
          controller,
          untap: mut.untap === true,
          haste: mut.haste === true,
          duration: mut.duration === 'endOfTurn' ? 'endOfTurn' : undefined
        });
        break;
      }

      default:
        rejected.push({ mutation: mut, reason: `Unknown mutation type "${mut.type}".` });
    }
  });

  return { accepted, rejected };
};

/**
 * 0.7.9 X5 — clauses the enactor DESCRIBED but did not perform.
 *
 * The enactor prompt ends with a contract: "Never describe an effect as though
 * it happened when you did not emit a mutation for it." Nothing checked it, and
 * the failure it allows is the worst kind this project has — not silence, but a
 * confident false claim.
 *
 * Reported live with Breach the Multiverse ("Each player mills ten cards. For
 * each player, choose a creature or planeswalker card in that player's
 * graveyard. Put those cards onto the battlefield under your control."). The
 * model emitted both MILLs correctly — verified against the state entries,
 * −10 from each library — and then wrote the reanimation into a LOG_MESSAGE:
 * "A creature or planeswalker from each graveyard is returned to the
 * battlefield under Player's control." Both battlefields were unchanged. The
 * player read that line and reasonably believed the card had worked.
 *
 * It could not have done better: the prompt is a single PRE-resolution snapshot
 * whose graveyard listing predates the mill, the opponent's library is not in
 * it at all, and there is no verb for handing a choice back to the human. So
 * the model obeyed "emit the part you CAN" and narrated the rest.
 *
 * This does not fix the card. It stops the engine asserting something false,
 * which is the reported harm and is worth closing on its own.
 *
 * DELIBERATELY NARROW. Each entry pairs a clause shape that is unambiguous in
 * oracle text with the mutation that would have to exist for it to have
 * happened. A shape that could be served some other way does not belong here —
 * a false "not applied" line is the same class of lie in the other direction.
 */
const UNAPPLIED_CHECKS = [
  {
    // "put ... onto the battlefield under your control" / "return ... to the
    // battlefield" — a body has to arrive somewhere.
    clause: /(?:put|return)s?\b[^.]{0,80}\bonto the battlefield|return[^.]{0,60}\bto the battlefield/i,
    // 0.7.10 Y4 — ASKING counts. Once REQUEST_CHOICE exists, the correct
    // resolution of Breach the Multiverse emits no MOVE_CARD at all: it opens
    // a picker and the body arrives when the player answers. Without this arm
    // the new verb would earn a "[Not applied]" line on the exact card it was
    // built for — the false accusation in the other direction, self-inflicted.
    satisfied: (muts) => muts.some(m =>
      (m.type === 'MOVE_CARD' && m.to === 'battlefield') || m.type === 'CREATE_TOKEN' ||
      (m.type === 'REQUEST_CHOICE' && m.action === 'returnToBattlefield')),
    note: 'no card was put onto the battlefield'
  },
  {
    clause: /\bcreate[s]?\b[^.]{0,60}\btoken/i,
    satisfied: (muts) => muts.some(m => m.type === 'CREATE_TOKEN'),
    note: 'no token was created'
  },
  {
    clause: /\bmill(?:s)?\s+(?:\w+|\d+)\s+cards?/i,
    satisfied: (muts) => muts.some(m => m.type === 'MILL'),
    note: 'nothing was milled'
  },
  // 0.7.10 Y3 — the two shapes Y1/Y2 just gave the enactor verbs for.
  //
  // These are here for the reason the list exists at all: Cyberdrive Awakener
  // slipped through every check above. Its resolution described four
  // permanents becoming 4/4 creatures, applied nothing, and this function
  // returned [] — so the failure reached the table as a confident Judge line
  // and was found by the player, not the engine. A verb without its check just
  // moves where the next silence happens.
  {
    clause: /\bbecomes?\s+an?\b[^.]{0,70}?\b\d+\/\d+\b[^.]{0,50}?\bcreature\b/i,
    // A manland prints this same clause INSIDE an activated ability
    // ("{1}{U}{B}: Until end of turn, this land becomes a 3/2 … Elemental").
    //
    // 0.7.12 Z8 CORRECTS THIS COMMENT, which was false on both halves: the
    // ability rung did NOT serve it (nothing compiled emitted an animation
    // until Z8's template), and the enactor DID see it — every manland
    // activation reached the enactor precisely because the compiled rung
    // emitted nothing. The tag still belongs here, for the reason the OTHER
    // half of the sentence gives: on a SPELL or TRIGGER wrapper carrying the
    // whole card's text, an activation line is a clause the enactor was never
    // handed. `unappliedClauseNotes` now exempts ability wrappers, where the
    // text IS the one clause under test.
    outsideActivations: true,
    satisfied: (muts) => muts.some(m =>
      m.type === 'ANIMATE_PERMANENT' || m.type === 'BECOME_CREATURE'),
    note: 'no permanent was animated'
  },
  {
    // Only the UNTIL-END-OF-TURN form. A bare "creatures you control get
    // +1/+1" is an anthem the statics layer owns continuously, with no
    // mutation to emit and nothing to report.
    clause: /\bgets?\s+[+-]\d+\/[+-]\d+\b[^.]{0,70}?\buntil end of turn\b/i,
    outsideActivations: true,
    satisfied: (muts) => muts.some(m => m.type === 'GRANT_TEMP'),
    note: 'no creature got the temporary bonus'
  }
];

/**
 * Oracle text reduced to the clauses the enactor was UNCONDITIONALLY asked to
 * perform. Everything the checks tagged `outsideActivations` reads goes
 * through here first, because each of the removed shapes produced a real
 * false accusation in the pre-tag review:
 *
 *   - ACTIVATED-ability lines ("{T}: …", "{1}{U}{B}: …") — a clause the
 *     enactor was not handed WHEN THE WRAPPER CARRIES THE WHOLE CARD, which is
 *     a spell or a trigger. A COST SYMBOL before the colon is the marker, not
 *     the colon alone: "choose one:" is a trigger's colon and must survive.
 *     0.7.12 Z8: this used to say "served by the ability rung; the enactor is
 *     never handed them", which was simply untrue — an activated ability whose
 *     effect the compiler cannot read goes straight to the enactor. Callers
 *     resolving an ABILITY wrapper skip this function entirely, because there
 *     the activation line is the clause under test.
 *   - LOYALTY lines ("+1: …", "−3: …", "0: …") — same reason, different cost
 *     syntax. A wrapper resolving Tasha's +1 carries the WHOLE card's text,
 *     and an until-end-of-turn clause in her −3 read as an unkept promise.
 *     Oracle prints the minus as U+2212, so both minus characters match.
 *   - MODAL bullets ("• …") — the enactor may have resolved a DIFFERENT mode;
 *     this function cannot know which, and the charter says anything
 *     uncertain must produce nothing.
 *   - QUOTED text ('… gains "When this creature attacks, …"') — a granted
 *     ability's words are not a claim that the effect happened now.
 *
 * KNOWN AND DELIBERATE: an activation whose cost has no symbol at all
 * ("Sacrifice a creature: draw a card") is not recognised. That errs toward
 * over-reporting rather than under-reporting, which is the wrong direction —
 * but the alternative is a prefix heuristic that eats trigger lines. Narrow
 * beats clever.
 */
const ACTIVATION_LINE = /^[^:.\n]*\{[^}]*\}[^:.\n]*:/;
const LOYALTY_LINE = /^[+−-]?(?:\d+|X)\s*:/;
const MODAL_BULLET = /^[•●]/;
const unconditionalClauseText = (text) => String(text)
  .replace(/"[^"]*"/g, '')
  .split('\n')
  .filter(line => {
    const t = line.trim();
    return !ACTIVATION_LINE.test(t) && !LOYALTY_LINE.test(t) && !MODAL_BULLET.test(t);
  })
  .join('\n');

/**
 * Log lines for the halves an enactor resolution left undone, or [] when it
 * covered everything it claimed. `text` is the resolving card's oracle text.
 */
export const unappliedClauseNotes = (card, accepted) => {
  // 0.7.12 Z8 — an ACTIVATED-ABILITY wrapper was being read as its whole card,
  // and that was wrong in BOTH directions on the same line.
  //
  // The wrapper's own `rulesText` is exactly the one clause the enactor was
  // handed (`ability.effectText`, components/Tabletop.jsx). Preferring
  // `originalCard.rulesText` over it, and then running the whole card through
  // `unconditionalClauseText`, produced:
  //
  //   FALSE NEGATIVE — the clause under test is itself an activation line, so
  //   the strip DELETED it. An enactor that resolved a manland's animation with
  //   nothing but a LOG_MESSAGE got no "[Not applied]" line at all: mana spent,
  //   land unchanged, confident Judge dialogue, guard silent. That is the exact
  //   Cyberdrive failure Y3 was written to end, surviving inside Y3.
  //
  //   FALSE POSITIVE, and this is the more damaging half because it needs no
  //   LLM misbehaviour at all — the checks NOT tagged `outsideActivations` read
  //   the whole card, so they accused over clauses the enactor was never given.
  //   Den of the Bugbear, animated PERFECTLY, still earned
  //   '[Not applied] … no token was created' off its unrelated attack trigger.
  //
  // One clause in, one clause tested. For a wrapper `text` and `bare` are the
  // same string, which is what closes both directions at once.
  // 0.7.15 ZM — …and `isTrigger` is the other half of "wrapper". This read
  // `isAbility` alone, so a TRIGGER wrapper — which events.js stamps
  // `{isAbility: false, isTrigger: true}` — fell straight through to
  // `originalCard.rulesText` and was graded against the WHOLE card. Reported by
  // a log sweep, not by a player: Out of the Tombs' upkeep trigger was resolved
  // perfectly by the enactor (counters + mill, confirmed against the library
  // and graveyard deltas) and accused three times over its UNRELATED static
  // replacement sentence. That is the false-positive class the comment above
  // calls "the more damaging half", reproduced inside the fix written to end
  // it — because events.js narrows the wrapper's text for exactly this reason
  // and this line did not know that kind of wrapper existed.
  const wrapperText = (card?.isAbility || card?.isTrigger) ? String(card?.rulesText || '') : '';
  // "One clause in, one clause tested" is only true when we HAVE the one
  // clause. A wrapper with no text of its own falls back to the whole card, and
  // there the strip is still load-bearing — without it a planeswalker whose
  // resolved loyalty line drew a card is accused over the PUMP in a different
  // loyalty line it was never asked to perform.
  const usedWrapperText = wrapperText.length > 0;
  const text = usedWrapperText
    ? wrapperText
    : String(card?.originalCard?.rulesText || card?.rulesText || '');
  if (!text) return [];
  const muts = accepted || [];
  // A judge that says a trigger nobody could read did not trigger has left nothing undone.
  if (card?.ability?.unreadTrigger && muts.every(m => m?.type === 'LOG_MESSAGE')) return [];
  // The strip removes clauses the enactor was NEVER handed. A wrapper carrying
  // its own narrowed text has none.
  const bare = usedWrapperText ? text : unconditionalClauseText(text);
  return UNAPPLIED_CHECKS
    .filter(c => c.clause.test(c.outsideActivations ? bare : text) && !c.satisfied(muts))
    .map(c => `[Not applied] "${card?.name || 'This card'}": ${c.note} — this engine cannot fully resolve that part yet.`);
};

// RETURN_ALL_GRAVEYARD is emitted only by the printed mass-return effect; it coordinates simultaneous entries and clone choices.
// SACRIFICE_ALL is emitted by the ordered sacrifice/roll effect after every seat has chosen; it applies one simultaneous sacrifice batch.
// REMOVE_KEYWORDS_TEMP is emitted only by parsed keyword removal; arbitrary ability removal is not an enactor action.

// ADD_REGENERATION_SHIELD comes only from a parsed regeneration ability and replaces destruction through the shared rules.
// DISCARD_HANDS is built from the collected APNAP choices of a scripted hand-redraw ability; the enactor cannot choose those answers.
// REVEAL_CREATURE_TYPES requires the scripted choice or the dead creature's recorded types; the enactor cannot supply either.
// GRANT_ATTACKING follows a scripted token-entry continuation and reads the completed attacking-creature set; the enactor cannot bypass that choice.
// REMOVE_FROM_COMBAT is emitted only by a parsed "remove target attacking creature from combat" ability (Reconnaissance); leaving combat is not an enactor action.
// LIVING_DEATH is the compiled three-step swap of Living Death; the enactor sacrifices and returns through MOVE_CARD, one object at a time.
// LIVING_DEATH_RETURN is the swap's own return step, parked and resumed by the entry questions; nothing but LIVING_DEATH emits it.
// ADD_TEMPORARY_MANA_BONUS is emitted by the compiled turn-wide mana trigger; its duration and mana calculation are engine-owned.

// TRANSFORM requires the announced source incarnation and transformation count; only compiled abilities emit it.
// EXILE_RETURN_SELF exiles and returns the announced source incarnation; only compiled abilities emit it.
// CRAFT_RETURN returns the card a paid craft cost exiled, transformed; only the compiled craft ability emits it.
// COUNT_SIZED sizes a compiled effect by a count read as it applies; only compiled abilities emit it, and its parts would smuggle any mutation.
// RETURN_CASUALTY returns a card the same batch's tagged removal put into a graveyard; only compiled abilities emit it and the ledger it reads is engine-owned.
// ATTACH_EQUIPMENT resolves a paid, announced Equip ability; the enactor cannot attach Equipment directly.
// ATTACH_AURA is the reanimation registry's own attach (Necromancy); the enactor cannot attach an Aura directly.
// DISCARD_SELECTED applies choices already validated by the ordered opponent effect; the model cannot choose another player's discard.
// GRANT_SPELL_REBOUND stamps the spell a compiled cast trigger heard with rebound for that one cast (Ojer Pakpatiq); only compiled abilities emit it.
// WATCH_DEATH_RETURN_TRANSFORMED is the delayed trigger a resolving fight creates on its own source (Golden Guardian); only that rung emits it.
