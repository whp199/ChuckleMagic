import { turnOrdinal } from './phases';
import { hasUnpayableManaCost } from './spliceShape';
import { validateAndPlanSplices, spliceManaCost, spliceCostMutations, stackSplicedRecords } from './splice';
import {canCastFromTop,withTopPermission} from './libraryCasting';
import {delvePaymentMutations} from './delve';
import {hasLandFace,landFaceForPlay} from './modalFaces';
import {drawAfterTargetSpec} from './drawAfterShape';
import {addStriveCost} from './strive';
import {requiredFlashCost} from './castingTiming';
import {resolutionCastCost} from './resolutionCastPermission';
import {replicateTapCost,replicateManaCost} from './replicate';
import {replicateCopiesWanted} from './copyTriggerResolution';
import {suspendFromHand} from './suspendAction';
import {faceDownCastOf,faceDownObject,FACE_DOWN_CAST_COST} from './faceDown';
import {turnFaceUp} from './faceDownAction';
import { unlockDoor } from './roomAction';
import { onceFreeCastSource } from './onceFreeCast';
import {foretellFromHand} from './foretell';
import {plotFromHand} from './plot';
import {buybackCostOf} from './buyback';
import { castBargained, castLandBuyback, castKickerPaid, castWaterbendPaid, castBeheld } from './bargain';
import { kickedWithFor, kickedStamps, withoutKick } from './kicker';
import { stampCastCopies } from './castCopies';
import { prototypeOf, prototypeCard } from './prototype';
import { cleaveCostOf, cleaveCard } from './cleave';
import { emergeOf, emergeCostOf, bestEmergeSacrifice } from './emerge';
import { offeringOf, bestOfferingSacrifice } from './offering';
import { fortifyActivationError } from './fortify';
import { prowlCostOf, freerunningCostOf, prowlAvailable, freerunningAvailable } from './prowl';
import { surgeCostOf, spectacleCostOf, surgeAvailable, spectacleAvailable } from './surge';
import { sneakCostOf, sneakAvailable, bestSneakReturn } from './sneak';
import { teamworkOf } from './teamwork';
import { webSlingingCostOf, webSlingingAvailable, bestWebSlingingReturn } from './webSlinging';
import { awakenCostOf, awakenLandCandidates, bestAwakenLand } from './awaken';
import { mutateCostOf, mutateHosts, bestMutateHost } from './mutate';
import { mtmteCostOf, mtmteAvailable, convertedFaceOf } from './convert';
import { graveyardLandPermission, spendGraveyardPermission } from './graveyardPermissions';
import { colorsSpentBy } from './sunburst';
import { treasureManaSpent } from './treasureMana';
import { collectEvidenceMutations } from './evidence';
import { loyaltyXAtom } from './loyaltyX';
import { playerCountersOf, energyXAtom } from './playerCounters';
import {commanderIdentity,commanderEntry,updateCommander,commandersInZone} from './commandZone';
import { playableExiledLands, compileAbilities } from './abilities';
import { modalSelectionLegal, modalTargetRecords, stampModalTargets } from './modalTargets';
import { payManaPool, applyManaTapPlan, manaSpentFor, spentHasteMana } from './manaPool';
import { castRidersFor } from './castRiders';
import { manaAbilityRider } from './spentMana';
import { rememberAbilityGraveyardTarget, zoneTargetCandidates, zoneTargetLegal, graveyardTargetSpec, playerMillTargetSpec, playerBoardPumpSpec } from './zoneTargets';
import { sacrificePreference } from './sacrificePreference';
import {sequencedTargetSpecs} from './abilities';
import {sequencedTargetLegal} from './sequencedTargets';
import { resolutionCastAllowed, stagedCastFrom } from './resolutionCastPermission';
// 0.3.2 T4 (roadmap R7) — the AI action executor, extracted from Tabletop.jsx.
//
// `executeAiActionList` in the component is ~410 lines, and the switch at its
// centre was already a pure (state, action) → state: it read only `prev`, and
// the two closure values now passed in `ctx`. It just could not be reached
// from a test, which is why not one of the eight action types had one.
//
// Per architecture rule 3, Tabletop's state model and automation effects are
// extracted AROUND, not rewritten. What stays in the component is exactly what
// is not a state transition:
//
//   - the async queue, the timers, and the setIsAiExecuting flags
//   - the undo grouping
//   - PASS_PHASE, which is control flow over the queue, not a mutation
//   - validateAiAction, which runs against the live ref before this is called
//
// Returns { state, shouldPause, toasts, notes }. `toasts` exists because two
// branches need to surface fired trigger names to the UI; the executor stays
// pure by reporting them rather than calling toast() itself. `notes` (0.51.0
// fix pass 2) are the action's refusal lines, kept out of the public log.
//
// FOUR-SEAT SERIES, STEP 3B (plan §8.1). This module keeps thinking as `ai`.
// Tabletop hands it `viewFor(state, seat)` — the transposition in which the
// acting seat IS `ai` and every other seat keeps its id — and un-swaps the
// result with `fromView`. So every SELF read and every `'ai'` stamp below is
// what it always was; only the OPPONENT reads changed, from "the one other
// side" to "every live opponent" (`opponentsOf(view, 'ai')`): the mana
// solver's opponent boards, the castable search over every opponent's exile,
// the modal-target and X-bound lookups over every battlefield (`allOf`), a
// validated seat id wherever a side is named (`asSeat`/`zoneKey`), and a
// Curse's player chosen at CAST time (`chooseOpponent`, §0.4 M16/R17) so the
// resolution rung never has to ask an AI seat. At two seats each of these is
// byte-identical to the two-key expression it replaced. `applyTapPlanSacrifices`
// already takes a side and is passed `'ai'` on the view; mutations.js is not
// touched.

import { createEmptyManaPool, generateInstanceId, moveCardBetweenZones } from '../services/gameEngine';
import {
  parseManaCost, formatManaCost, solveManaPayment,
  getCommanderCost, MANA_COLORS, normalizeCounters, getSquadCost, squadMaxOf, getMultikickerCost, getKickerCost, repeatCost, addCosts,
  getManaProduction, canPlayLandNow, canActivateSorcerySpeed
} from '../services/rules';
import { getExtraLandAllowance, canPlayLandsFromGraveyard, canPlayLandsFromTop } from '../services/triggers';
import { mayhemLandPlayable } from './mayhem';
import { applyMutations, applyTapPlanSacrifices, manaLineAfterMutations, painForFloatedColor, shedForFloatedColor, isPermanentCard } from './mutations';
import { modalTargetSpecs, xBoundToTargetMv, xOfBoundTarget, manaAbilityChoices, manaAbilityRiderMutations, preferredManaColor } from './abilities';
import {counterManaShape} from './counterMana';
import {allocatedManaShape} from './allocatedMana';
import {requestCounterMana,allocateMana,requestAllocatedMana,automaticManaAllocation,validManaAllocation} from './manaAllocation';
import { replaceMutation, effectiveTypeLine } from './replacements';
import { emitEvent, emitActivatedAbility,stackPendingTappedTriggers,orderSimultaneousTriggers } from './events';
import {orderNewControllerTriggers} from './triggerOrder';
import {enterPlayedLand, landPlayedFrom} from './landPlay';
import {printedCastTimingProblem} from './castingTiming';
import {collectTappedTriggers,queueTappedTriggers,manaColorsFromBundle} from './tappedTriggers';
import { pushPaidSpellToStack } from './castPayment';
import { afterStackPush } from './priority';
import { observeTargetEvents } from './targetEvents';
import { effectiveCost, computeStatics, hasLostAllAbilities, equipCostReadsTarget, effectiveStats } from './statics';
import { equipActivationError } from './equipment';
import { canTarget } from './targeting';
import { compiledSpellTargetSpec, compiledSpellEffects } from './abilities';
import { targetedReanimateSpell } from './effects';
import { manuallyActivatedAbilities, activationSource, handActivatableAbilities, manaCostOf, describeCost, validateAdditionalCastPayment, additionalCastManaCost, castDiscardSelection, graveyardCastOption, canCastFree, castableFromExile, castCostUnderPermission, permissionLifeCost } from './abilities';
import { fixedTargetSelection } from './fixedTargets';
import {groupedTargetSpecs, groupedTargetSelection, groupTargetsInOrder} from './groupedTargets';
import { spellSlots } from './spellSlots';
import {triggerTargetSpec} from './abilities';
import {permissionCastCost} from './castPermissionCost';
import { fixedSpellTargetSpec, graveyardVariableSpec } from './abilities';
import { graveyardVariableSelection } from './graveyardVariable';
import { graveyardXProblem, graveyardXAim } from './graveyardXReturn';
import { bestowCard } from './bestow';
import { altCostPaid } from './altCosts';
import { bestowCostOf, castExileSelection, castBeholdSelection } from './abilities';
import { beholdCandidateZone } from './behold';
import { activationLifePaymentContext, payNonManaCosts, validateCosts, autoCostChoices, manaSourcesFor, hasExileBoundX, exileCostX, validExileCostChoices, discardBoundX, bindDiscardX, countedCostX, costChoicesForX } from './abilityCosts';
import { spellManaValue } from './delayedMana';
import {activationRestrictionError} from './namedActivations';
// EDHREC — the fight spell's two announced targets (engine/fight.js).
import { sequencedSpellSelection } from './fight';
import { sequencedSpellTargetSpecs } from './abilities';
import { graveyardAuraTargetSpec } from './reanimationAura';
import { abilityXAimProblem, defaultSpellAim, spellAimProblem, spellXAimProblem } from './spellAim';
import { canActivateLoyalty, markLoyaltyActivated, recordLoyaltyActivation } from './planeswalkers';
import { declareAttackers } from './attackers';
import { isLifeLocked } from './playerProtection';
import { giftOf, giftRecipients } from './gift';
import { dashCostOf, blitzCostOf, warpCostOf, pitchOf, pitchManaText, pitchConditionHolds, evokeCostOf } from './abilities';
import { seatsOf, zoneKey, parseZoneKey, asSeat, isSeatId, opponentsOf, liveSeats, allOf, findPermanent, labelFor } from './seats';
import { legalPlayerTargets } from './playerProtection';
import { chooseOpponent } from './threat';
import { isAura, enchantScope, canEnchant } from './auras';
// EDHREC cluster 113 — a split card with an aftermath half is cast as one face.
import { castFaceOf, castZoneWord, withoutReturnCastStamps } from './castFaces';

// Every live opponent's battlefield, one array per seat — what the mana
// solver counts "for each … on the battlefield" over (rules.js unions the
// arrays). At two seats this is `[playerBattlefield]`, the one board the
// solver was handed before.
const opponentBoards = (state) =>
  opponentsOf(state, 'ai').map(seat => state[zoneKey(seat, 'Battlefield')] || []);

// The zones a cast may come from besides the hand and the command zone, in
// the order they have always been searched: the AI's own exile, every live
// opponent's exile (exile is owner-keyed, and Villainous Wealth exiles THEIR
// cards for the caster to play), then its own graveyard (Emry's window). The
// permission ON the card is the authority, never the zone it sits in.
const castableZoneKeys = (state) => [
  zoneKey('ai', 'Exile'),
  ...opponentsOf(state, 'ai').map(seat => zoneKey(seat, 'Exile')),
  ...seatsOf(state).map(side=>zoneKey(side,'Graveyard'))
];

// The player a Curse names when an AI seat casts it (plan §0.4 M16, R17;
// CR 303.4a — an Aura with "enchant player" targets the player as it is
// cast). Chosen HERE, at cast time, and stamped on the stack item as
// `attachedToPlayer`, which `attachAuraOnResolve` only reads — so the
// resolution rung never has to ask an AI seat. "Enchant opponent" may name a
// live opponent only; "enchant player" may name any live seat, the caster
// included, and the policy prefers an opponent (self is chosen only when no
// opponent is live). At two seats the answer is the sole opponent, exactly the
// default the resolver fell back to. Null when the card is not such an Aura
// or nobody can be named. A seat the action names (`targetCardId`) is that
// player, as long as the Aura may target them.
const auraPlayerFor = (state, card, named = null) => {
  if (!isAura(card) || enchantScope(card) !== 'player') return null;
  const opponentOnly = /\benchant\s+opponent\b/i.test(String(card.rulesText || ''));
  const candidates = opponentOnly ? opponentsOf(state, 'ai') : liveSeats(state);
  if (isSeatId(named) && candidates.includes(named) && legalPlayerTargets(state, 'ai', card).includes(named)) return named;
  return chooseOpponent(state, 'ai', { purpose: 'curse', candidates }) || null;
};

// The life line's label: the two-seat tokens the line has always printed,
// the seat's log label for any other seat.
const LIFE_LABEL = Object.freeze({ player: 'Player', ai: 'AI' });

// MOVE_ZONE's zone words → the AI's own per-seat key suffixes.
const MOVE_ZONE_SUFFIX = Object.freeze({ hand: 'Hand', battlefield: 'Battlefield', graveyard: 'Graveyard', exile: 'Exile' });

// One attack entry for `declareAttackers`. The validator resolved the model's
// `target` to `{ defender, walkerId }` (a seat id, and a planeswalker id or
// null) and set `target` to the walker id when there is one, else the
// defender's seat id — so the queue's batch fold, which carries `target`
// alone, reads the same way. A raw (unvalidated) entry keeps the old shape:
// its `target` is a walker id or the legacy `'Player'`, which the declaration
// resolves to the sole opponent at two seats as it always did.
const attackEntryOf = (a) => ({
  cardId: a.cardId,
  walkerId: a.walkerId || (isSeatId(a.target) ? undefined : (a.target || undefined)),
  defender: isSeatId(a.defender) ? a.defender : (isSeatId(a.target) ? a.target : undefined),
  // EDHREC cluster 121 — the band label, checked whole by declareAttackers.
  ...(a.band != null && a.band !== '' ? { band: String(a.band) } : {})
});

/**
 * Applies one validated AI action to the game state.
 *
 * @param state   current game state
 * @param action  the action AFTER validateAiAction has normalized it — this
 *                function trusts `action.side`, `action.target` and friends to
 *                have been resolved already, exactly as the component did.
 * @param ctx     { tokensData, sandboxMode }
 * @returns { state, shouldPause, toasts: [{ kind, message }], notes: [string] }
 *
 * `shouldPause` means the action put something on the stack, so the queue has
 * to wait for it to resolve before the next action runs.
 */
// 0.51.0 — fix pass 2 (the AI poker face): a REFUSAL is the acting seat's
// business alone. Its lines named cards from the seat's hidden hand ("Blocked
// AI casting \"Counterspell\": …") and appeared only in windows its model had
// been asked in, so the public log told the table — and, through RECENT
// MOVES, every other seat's model — both what it held and that it had tried.
// They are no longer written to the state's log: `applyAiAction` hands them
// back as `notes`, and the table keeps them for the debug capture and for the
// seat's own next prompt (Tabletop's `noteRefusals`).
export const PRIVATE_REFUSAL_RE = /^\[(?:Validator|Rule Violation Blocked)\]/;
export const isPrivateRefusalLine = (line) => PRIVATE_REFUSAL_RE.test(String(line || ''));

export const applyAiAction = (state, action, ctx = {}) => {
  if(state.pendingZoneTarget||state.pendingManaAllocation)return {state,shouldPause:true,toasts:[],notes:[]};
  const { tokensData = {}, sandboxMode = false } = ctx;
  let updated = { ...state };
  const logs = [...updated.logHistory];
  const toasts = [];
  let shouldPause = false;

  switch (action.type) {
    case 'TAP_CARD': {
      const cardId = action.cardId;
      const land = updated.aiBattlefield.find(c => c.instanceId === cardId);

      if (land) {
        if (action.addMana && activationRestrictionError(land, computeStatics(updated))) break;
        // 0.7.15 ZM — how much this source actually MAKES. Both the float and
        // the pool bump were hardcoded to 1, so every AI tap of Sol Ring
        // produced {C} and the log said so: measured across four taps in one
        // game, the pool never once reached C:2. It does not break payment
        // today only because the solver re-derives production when it pays —
        // but the floated total is what `shouldHoldUp` and every prompt
        // builder read, so the AI has been under-counting its own mana.
        //
        // Only an UNCONDITIONAL option counts: one with no activation cost, no
        // sacrifice and no restriction. Anything else is mana the AI has not
        // actually paid for, and 1 stays the answer when we cannot tell.
        const production = getManaProduction(land, {
          battlefield: updated.aiBattlefield,
          commanderIdentity: commanderIdentity(updated.aiCommandZone),
          opponentBattlefields: opponentBoards(updated),
          // 0.8.5 S19 — so a tap under the AI's own Nyxbloom Ancient floats
          // the tripled amount the solver will later count on.
          staticsMap: computeStatics(updated)
        });
        const free = (production?.options || []).filter(o =>
          !o.cost && !o.sacrifice && !o.restriction);
        const option=action.addMana&&free.filter(o=>(o.bundle[action.addMana]||0)>0)
          .sort((a,b)=>(b.bundle[action.addMana]||0)-(a.bundle[action.addMana]||0))[0];
        const bundle=option?.bundle||null;
        const beforeTap={...updated};
        updated.aiBattlefield = updated.aiBattlefield.map(c =>
          c.instanceId === cardId
            ? {
              ...c,
              tapped: true,
              floatingFrom: bundle
                ? { ...createEmptyManaPool(), ...bundle }
                : c.floatingFrom
            }
            : c
        );
        updated=queueTappedTriggers(updated,collectTappedTriggers(beforeTap,updated,{forMana:!!bundle,manaByCardId:bundle?{[cardId]:manaColorsFromBundle(bundle)}:null}));

        if (bundle) {
          updated.aiManaPool = Object.fromEntries(MANA_COLORS.map(color=>[color,(updated.aiManaPool[color]||0)+(bundle[color]||0)]));
          if(beforeTap.aiManaPool.lots)updated.aiManaPool.lots=beforeTap.aiManaPool.lots;
          logs.push(`AI taps "${land.name}" and floats ${MANA_COLORS.map(color=>`{${color}}`.repeat(bundle[color]||0)).join('')} mana.`);
          // 0.8.1 — a colour only a painful option produces costs the damage now.
          const pain = painForFloatedColor(production?.options, action.addMana);
          if (pain > 0) {
            const currentLogs = logs.splice(0, logs.length);
            updated = applyMutations({ ...updated, logHistory: [...currentLogs, `[Mana] "${land.name}" deals ${pain} damage to AI.`] },
              [{ type: 'CHANGE_LIFE', target: 'ai', amount: -pain, isDamage: true, sourceCard: { name: land.name, typeLine: land.typeLine || '', instanceId: land.instanceId }, sourceSide: 'ai' }],
              'ai', { tokensData });
            logs.push(...updated.logHistory);
            updated.logHistory = [];
          }
          // EDHREC cluster 547 — and the counter the mana ability removes (Temple of Cyclical Time).
          const shed = shedForFloatedColor(production?.options, action.addMana);
          if (shed) {
            updated = applyMutations({ ...updated, logHistory: logs.splice(0, logs.length) },
              [{ type: 'REMOVE_COUNTER', cardId: land.instanceId, counterType: shed, amount: 1 }], 'ai', { tokensData });
            logs.push(...updated.logHistory);
            updated.logHistory = [];
          }
          // And what else the ability does (The Great Henge's 2 life).
          if (option.after) {
            updated = applyMutations({ ...updated, logHistory: logs.splice(0, logs.length) }, manaLineAfterMutations(updated, { ...option, instanceId: land.instanceId, name: land.name }, 'ai'), 'ai', { tokensData });
            logs.push(...updated.logHistory);
            updated.logHistory = [];
          }
        } else {
          logs.push(`AI taps "${land.name}".`);
        }
        updated=stackPendingTappedTriggers({...updated,logHistory:logs.splice(0,logs.length)});
        logs.push(...updated.logHistory);updated.logHistory=[];
      }
      break;
    }

    case 'SUSPEND_CARD': {
      const result=suspendFromHand({...updated,logHistory:[]},action.cardId,'ai',{tokensData});
      if(result.ok){updated=result.state;logs.push(...updated.logHistory);}
      else logs.push(`[Validator] Blocked AI suspend: ${result.reason}`);
      break;
    }
    // EDHREC cluster 212 — foretell (engine/foretell.js).
    // EDHREC cluster 213 — plot (engine/plot.js).
    case 'PLOT_CARD': {
      const result=plotFromHand({...updated,logHistory:[]},action.cardId,'ai',{tokensData});
      if(result.ok){updated=result.state;logs.push(...updated.logHistory);}
      else logs.push(`[Validator] Blocked AI plot: ${result.reason}`);
      break;
    }
    case 'FORETELL_CARD': {
      const result=foretellFromHand({...updated,logHistory:[]},action.cardId,'ai',{tokensData});
      if(result.ok){updated=result.state;logs.push(...updated.logHistory);}
      else logs.push(`[Validator] Blocked AI foretell: ${result.reason}`);
      break;
    }
    // EDHREC cluster 281 — a Room's door unlocked as a sorcery (engine/roomAction.js).
    case 'UNLOCK_DOOR': {
      const result=unlockDoor({...updated,logHistory:[]},action.cardId,'ai',{door:action.door,tokensData});
      if(result.ok){updated=result.state;logs.push(...updated.logHistory);}
      else logs.push(`[Validator] Blocked AI unlocking a door: ${result.reason}`);
      break;
    }
    // EDHREC cluster 209 — the face-up special action (engine/faceDownAction.js).
    case 'TURN_FACE_UP': {
      const result=turnFaceUp({...updated,logHistory:[]},action.cardId,'ai',{kind:action.kind??null,tokensData});
      if(result.ok){updated=result.state;logs.push(...updated.logHistory);}
      else logs.push(`[Validator] Blocked AI turning a permanent face up: ${result.reason}`);
      break;
    }
    case 'CAST_SPELL': {
      let pendingCostSacrifices = [];
      const pendingLifeCosts = [];
      // EDHREC cluster 473 — the Phyrexian symbols this cast paid with life (compleated).
      let castPhyrexianLife = 0;
      const pendingDiscards = [];
      const cardId = action.cardId;
      let card = updated.aiHand.find(c => c.instanceId === cardId);
      let fromZone = 'aiHand';

      const commandEntry = commanderEntry(updated.aiCommandZone, cardId);
      if (!card && commandEntry?.inZone) {
        card = commandEntry.commander;
        fromZone = 'aiCommandZone';
      }

      // 0.6.0 E12a — a card an impulse exile left castable. The PERMISSION
      // on the card is the authority (not the zone it sits in), and exile
      // is owner-keyed, so the opponent's pile is searched too: Villainous
      // Wealth exiles THEIR cards for the caster to play.
      // 0.7.21 ZJ — and the AI's own graveyard, for Emry's cast window.
      // 3B — every live opponent's exile, not the one other side's.
      if (!card) {
        for (const key of castableZoneKeys(updated)) {
          const hit = (updated[key] || []).find(c =>
            c.instanceId === cardId && (resolutionCastAllowed(updated,c,'ai') || castableFromExile(c, updated, 'ai') ||
              (key === 'aiGraveyard' && graveyardCastOption(c,updated,'ai'))));
          if (hit) { card = hit; fromZone = key; break; }
        }
      }

      if (!card && updated.aiLibrary?.[0]?.instanceId===cardId && canCastFromTop(updated,updated.aiLibrary[0],'ai')) {
        card=updated.aiLibrary[0];fromZone='aiLibrary';
      }
      if (card) {
        // EDHREC cluster 113 — a split card with an aftermath half is cast as
        // ONE face: the aftermath half from the graveyard, the front from
        // anywhere else (engine/splitFaces.js), exactly as the player's path.
        // EDHREC cluster 114 — and a split card without aftermath is the half
        // the action names (`castFace`), the front when it names none.
        // EDHREC cluster 129 — an adventurer or a modal double-faced card too
        // (castFaces.js); the zone KEY reads as its zone ('aiCommandZone' is
        // the command zone), and `faceIndex` is the same word as `castFace`.
        card = castFaceOf(card, fromZone, action.castFace ?? action.faceIndex);
        // EDHREC cluster 209 — cast face down (morph, megamorph, disguise): a
        // 2/2 creature spell with no text for {3}, from the hand only, never
        // with another alternative cost (engine/faceDown.js).
        if (action.faceDown) {
          const printed = faceDownCastOf(card);
          if (!printed || fromZone !== 'aiHand' || action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.bestow || action.impended) {
            logs.push(`[Validator] Blocked "${card.name}": it can be cast face down only from your hand, for {3}.`); break;
          }
          card = { ...faceDownObject(card, printed.keyword), castFaceDown: true };
        }
        if (fromZone === 'aiLibrary' && !canCastFromTop(updated, card, 'ai')) {
          logs.push(`[Validator] Blocked "${card.name}": the top-of-library permission does not cover that face.`);break;
        }
        if (fromZone === 'aiLibrary') card = withTopPermission(updated, card, 'ai');
        if(action.graveyardMode!=null){
          card={...card,graveyardMode:action.graveyardMode};
          if(fromZone!=='aiGraveyard'||!graveyardCastOption(card,updated,'ai')){
            logs.push(`[Validator] Blocked "${card.name}": choose a currently available graveyard casting cost.`);break;
          }
        }
        // A cast that names no way of its own uses the first one there is, and spends a permission given once a turn (Lurrus).
        if(fromZone==='aiGraveyard'&&action.graveyardMode==null&&!resolutionCastAllowed(updated,card,'ai')){
          const way=graveyardCastOption(card,updated,'ai');
          if(way?.permission)card={...card,graveyardMode:way.id};
        }
        if(fromZone==='aiGraveyard'&&graveyardCastOption(card,updated,'ai')?.alternative&&
          (action.dashed||action.blitzed||action.warped||action.pitched||action.bestow||action.evoked||action.isOverloaded||action.impended)){
          logs.push(`[Validator] Blocked "${card.name}": alternative casting costs cannot be combined.`);break;
        }

        // EDHREC cluster 552 — teamwork (engine/teamwork.js), announced before
        // the modes it may double: the creatures it taps are the ones the
        // action names (`tapIds`), else the ones its policy values least.
        // EDHREC cluster 552 — and a stale sneak or web-slinging stamp is
        // cleared: the cast is the one this action asks for (castFaces.js).
        card = withoutReturnCastStamps(card);
        if (action.teamwork) {
          if (!teamworkOf(card) || card.castFaceDown) { logs.push(`[Validator] Blocked "${card.name}": it has no teamwork cost to pay.`); break; }
          card = { ...card, teamworked: true };
        }
        const timing=printedCastTimingProblem(card,updated,'ai');
        if(timing&&!sandboxMode){logs.push(`[Validator] Blocked "${card.name}": ${timing}`);break;}
        if (!action.targetGroups && spellSlots(card)) action.targetGroups = groupTargetsInOrder(updated, card, 'ai', action.targetCardIds || [action.targetCardId].filter(Boolean)) || undefined;
        if (!groupedTargetSelection(updated,card,'ai',action.targetGroups)) {
          logs.push(`[Validator] Blocked "${card.name}": choose up to one legal graveyard target for each printed category.`); break;
        }
        const modeSpecs = modalTargetSpecs(card);
        if (action.chosenModes || modeSpecs?.some(spec => spec?.max !== undefined || ['graveyard','players','damageTargets','spellOrPermanent'].includes(spec?.zone) || spec?.counterFilter)) {
          if (!modalSelectionLegal(updated, card, 'ai', action.chosenModes, action.targetCardIds || [], action)) {
            logs.push(`[Validator] Blocked "${card.name}": choose legal modes and targets before payment.`); break;
          }
        }
        // EDHREC cluster 58 — dash (engine/abilities.js dashCostOf): the stamp
        // rides the card; the cost chain below charges the dash cost for it.
        if (action.dashed) {
          if (!dashCostOf(card) || (fromZone !== 'aiHand' && card.castPermission?.free)) { logs.push(`[Validator] Blocked "${card.name}": it has no dash cost to pay.`); break; }
          card = { ...card, dashed: true };
        }
        // EDHREC cluster 218 — blitz: dash's shape, never with dash.
        if (action.blitzed) {
          if (!blitzCostOf(card) || action.dashed || (fromZone !== 'aiHand' && card.castPermission?.free)) { logs.push(`[Validator] Blocked "${card.name}": it has no blitz cost to pay.`); break; }
          card = { ...card, blitzed: true };
        }
        // EDHREC cluster 120 — a pitch cost (Force of Will) while its condition
        // holds, or an evoke (Solitude's is paid by pitching a card); one
        // alternative cost per cast.
        if (action.pitched) {
          const pitch = pitchOf(card);
          if (!pitch || action.dashed || action.blitzed || action.warped || action.evoked || !pitchConditionHolds(updated, pitch.condition, 'ai', card)) {
            logs.push(`[Validator] Blocked "${card.name}": ${pitch ? 'its alternative cost is not available now' : 'it has no alternative cost to pay'}.`); break;
          }
          card = { ...card, pitched: true };
        }
        if (action.evoked) {
          if (!evokeCostOf(card) || fromZone !== 'aiHand' || action.dashed || action.blitzed || action.warped) { logs.push(`[Validator] Blocked "${card.name}": it can be evoked only from your hand.`); break; }
          card = { ...card, evoked: true };
        }
        // EDHREC cluster 119 — warp: from the HAND only, never with dash.
        if (action.warped) {
          if (!warpCostOf(card) || fromZone !== 'aiHand' || action.dashed || action.blitzed) { logs.push(`[Validator] Blocked "${card.name}": it can be cast for its warp cost only from your hand.`); break; }
          card = { ...card, warped: true };
        }
        // EDHREC cluster 244 — prototype: the card swapped for its prototyped form.
        if (action.prototyped) {
          if (!prototypeOf(card) || action.dashed || action.blitzed || action.warped || action.evoked || action.faceDown || action.bestow) { logs.push(`[Validator] Blocked "${card.name}": it cannot be cast prototyped that way.`); break; }
          card = prototypeCard(card);
        }
        // EDHREC cluster 248 — cleave: the card without its bracketed words,
        // swapped in before its targets are read.
        if (action.cleaved) {
          if (!cleaveCostOf(card) || action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.prototyped || action.emerged || action.faceDown || action.bestow || action.isOverloaded) { logs.push(`[Validator] Blocked "${card.name}": it cannot be cast for its cleave cost that way.`); break; }
          card = cleaveCard(card);
        }
        // EDHREC cluster 245 — emerge: the emerge cost, a sacrifice, and its
        // mana value off; a seat that names no sacrifice pays with the one
        // that takes the most off (engine/emerge.js).
        if (action.emerged) {
          if (!emergeOf(card, updated, 'ai') || action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.prototyped || action.faceDown || action.bestow || action.impended || action.isOverloaded) { logs.push(`[Validator] Blocked "${card.name}": it cannot be cast by emerge that way.`); break; }
          card = { ...card, emerged: true };
          if (!action.sacrificeIds?.length) {
            const pick = bestEmergeSacrifice(card, updated, 'ai');
            if (pick) action = { ...action, sacrificeIds: [pick.instanceId] };
          }
        }
        // EDHREC cluster 562 — offering (engine/offering.js): flash timing +
        // sacrificing a matching permanent to subtract its mana cost.
        if (action.offered) {
          const other = action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.prototyped || action.emerged || action.faceDown || action.bestow || action.impended || action.isOverloaded || action.prowled || action.freerunning || action.surged || action.spectacled || action.sneaked || action.webSlinging || action.awakened || action.mutated || action.castConverted || action.cleaved;
          if (!offeringOf(card) || other) { logs.push(`[Validator] Blocked "${card.name}": it cannot be cast by offering that way.`); break; }
          card = { ...card, offered: true };
          if (!action.sacrificeIds?.length) {
            const pick = bestOfferingSacrifice(card, updated, 'ai');
            if (pick) action = { ...action, sacrificeIds: [pick.instanceId] };
          }
        }
        // EDHREC cluster 246 — prowl and freerunning: only while the turn's
        // combat damage allows them, never with another alternative cost.
        if (action.prowled || action.freerunning) {
          const other = action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.prototyped || action.emerged || action.faceDown || action.bestow || action.impended || action.isOverloaded || (action.prowled && action.freerunning);
          const ok = action.prowled ? prowlAvailable(card, updated, 'ai') : freerunningAvailable(card, updated, 'ai');
          if (other || !ok) { logs.push(`[Validator] Blocked "${card.name}": its ${action.prowled ? 'prowl' : 'freerunning'} cost is not available now.`); break; }
          card = { ...card, ...(action.prowled ? { prowled: true } : { freerun: true }) };
        }
        // EDHREC cluster 254 — surge and spectacle, the same way: only while
        // their condition holds, never with another alternative cost.
        if (action.surged || action.spectacled) {
          const other = action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.prototyped || action.emerged || action.faceDown || action.bestow || action.impended || action.isOverloaded || action.prowled || action.freerunning || (action.surged && action.spectacled);
          const ok = action.surged ? surgeAvailable(card, updated, 'ai') : spectacleAvailable(card, updated, 'ai');
          if (other || !ok) { logs.push(`[Validator] Blocked "${card.name}": its ${action.surged ? 'surge' : 'spectacle'} cost is not available now.`); break; }
          card = { ...card, ...(action.surged ? { surged: true } : { spectacled: true }) };
        }
        // EDHREC cluster 552 — sneak (engine/sneak.js): in this seat's declare
        // blockers step, never with another alternative cost, returning the
        // unblocked attacker it names or the one its policy values least.
        if (action.sneaked) {
          const other = action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.prototyped || action.emerged || action.faceDown || action.bestow || action.impended || action.isOverloaded || action.prowled || action.freerunning || action.surged || action.spectacled || action.awakened || action.castConverted || action.cleaved;
          if (other || fromZone !== 'aiHand' || !sneakAvailable(card, updated, 'ai')) { logs.push(`[Validator] Blocked "${card.name}": its sneak cost is not available now.`); break; }
          card = { ...card, sneaked: true };
          if (!action.sacrificeIds?.length) {
            const pick = bestSneakReturn(card, updated, 'ai');
            if (pick) action = { ...action, sacrificeIds: [pick.instanceId] };
          }
        }
        // EDHREC cluster 552 — web-slinging (engine/webSlinging.js): from the
        // hand, never with another alternative cost, returning the tapped
        // creature it names or the one its policy values least.
        if (action.webSlinging) {
          const other = action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.prototyped || action.emerged || action.faceDown || action.bestow || action.impended || action.isOverloaded || action.prowled || action.freerunning || action.surged || action.spectacled || action.awakened || action.castConverted || action.cleaved || action.sneaked;
          if (other || fromZone !== 'aiHand' || !webSlingingAvailable(card, updated, 'ai')) { logs.push(`[Validator] Blocked "${card.name}": its web-slinging cost is not available now.`); break; }
          card = { ...card, webSlung: true };
          if (!action.sacrificeIds?.length) {
            const pick = bestWebSlingingReturn(card, updated, 'ai');
            if (pick) action = { ...action, sacrificeIds: [pick.instanceId] };
          }
        }
        // EDHREC cluster 258 — awaken (engine/awaken.js): its cost, never with
        // another alternative cost, and a land this seat controls to target —
        // the one it names, or the one its policy picks.
        if (action.awakened) {
          const other = action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.prototyped || action.emerged || action.faceDown || action.bestow || action.impended || action.isOverloaded || action.prowled || action.freerunning || action.surged || action.spectacled;
          const awakenStatics = computeStatics(updated), targetable = c => canTarget(card, 'ai', c, 'ai', awakenStatics);
          const land = action.awakenTargetId ? awakenLandCandidates(updated, 'ai', targetable).find(c => c.instanceId === action.awakenTargetId) : bestAwakenLand(updated, 'ai', targetable);
          if (other || !awakenCostOf(card) || !land) { logs.push(`[Validator] Blocked "${card.name}": ${land ? 'it cannot be cast by awaken that way' : 'awaken needs a land you control to target'}.`); break; }
          card = { ...card, awakened: true, awakenTargetId: land.instanceId };
        }
        // EDHREC cluster 260 — More Than Meets the Eye: the converted face,
        // from the hand, never with another alternative cost.
        if (action.castConverted) {
          const other = action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.prototyped || action.emerged || action.faceDown || action.bestow || action.impended || action.isOverloaded || action.prowled || action.freerunning || action.surged || action.spectacled || action.awakened;
          if (other || fromZone !== 'aiHand' || !mtmteAvailable(card)) { logs.push(`[Validator] Blocked "${card.name}": it cannot be cast converted that way.`); break; }
          card = convertedFaceOf(card);
        }
        // EDHREC cluster 551 — mutate (engine/mutate.js): its cost, never with
        // another alternative cost, aimed at a non-Human creature this seat
        // owns — the one it names, or its greatest.
        if (action.mutated) {
          const other = action.dashed || action.blitzed || action.warped || action.evoked || action.pitched || action.prototyped || action.emerged || action.faceDown || action.bestow || action.impended || action.isOverloaded || action.prowled || action.freerunning || action.surged || action.spectacled || action.awakened || action.castConverted;
          const host = action.mutateTargetId ? mutateHosts(updated, card, 'ai').find(h => h.card.instanceId === action.mutateTargetId)?.card
            : bestMutateHost(updated, card, 'ai', c => effectiveStats(updated, c));
          if (other || !mutateCostOf(card) || !host) { logs.push(`[Validator] Blocked "${card.name}": ${host ? 'it cannot be cast for its mutate cost that way' : 'mutate needs a non-Human creature you own to target'}.`); break; }
          card = { ...card, mutating: true, mutateTargetId: host.instanceId };
        }
        // EDHREC cluster 214 — buyback: an additional cost, never on a face-down cast.
        if (action.buyback) {
          if (!buybackCostOf(card) || card.castFaceDown) { logs.push(`[Validator] Blocked "${card.name}": it has no buyback cost to pay.`); break; }
          card = { ...card, buyback: true };
        }
        // EDHREC cluster 516 — kicker, the same way: stamped before the target
        // spec is read, since a kicked spell may aim elsewhere (Galadriel's Dismissal).
        // EDHREC cluster 537 — `kicked` is every printed kicker, or the
        // indexes of the ones paid ("Kicker {A} and/or {B}"); any other cast
        // is unkicked (engine/kicker.js).
        if (action.kicked) {
          const kickedWith = kickedWithFor(card, action.kicked);
          if (!kickedWith || card.castFaceDown) { logs.push(`[Validator] Blocked "${card.name}": it has no kicker cost to pay.`); break; }
          card = { ...card, ...kickedStamps(card, kickedWith) };
        } else card = withoutKick(card);
        // EDHREC cluster 537 — a multikicker count the action names (Comet
        // Storm's targets are counted by it): stamped before the targets are
        // read, charged with the cost below in place of the greedy count.
        if (Number.isInteger(action.timesKicked) && action.timesKicked > 0) {
          if (!getMultikickerCost(card) || card.castFaceDown || action.timesKicked > 12) { logs.push(`[Validator] Blocked "${card.name}": it has no multikicker cost to pay that many times.`); break; }
          card = { ...card, timesKicked: action.timesKicked };
        }
        // EDHREC cluster 57 — the gift promise rides the card (engine/gift.js).
        if (action.giftPromised !== undefined) {
          if (!giftOf(card) || (action.giftPromised !== false && !giftRecipients(updated, 'ai').includes(action.giftPromised))) {
            logs.push(`[Validator] Blocked "${card.name}": a gift can only be promised to a live opponent.`); break;
          }
          card = { ...card, giftPromised: action.giftPromised };
        }
        const zoneSpec=compiledSpellTargetSpec(card);
        if(zoneSpec && (!zoneSpec.zone || zoneSpec.zone==='battlefield') && action.targetCardId &&
            !zoneTargetLegal(updated,{...zoneSpec,zone:'battlefield',sourceCard:card},'ai',action.targetCardId)) {
          logs.push(`[Validator] Blocked "${card.name}": choose a legal ${zoneSpec.hint || 'permanent'} target.`); break;
        }
        if(['graveyard','damageTargets'].includes(zoneSpec?.zone)&&(action.targetCardId||!zoneSpec.printed&&zoneSpec.min!==0)&&!targetedReanimateSpell(card)&&!zoneTargetLegal(updated,zoneSpec,'ai',action.targetCardId)) break;
        if(zoneSpec?.battlefieldIdentity&&!zoneTargetLegal(updated,{...zoneSpec,zone:'battlefield',sourceCard:card},'ai',action.targetCardId))break;
        // EDHREC cluster 277 — an X count is the cast's X.
        if (!fixedTargetSelection(updated, { ...card, xValue: action.xValue }, 'ai', action.targetCardIds)) {
          logs.push(`[Validator] Blocked "${card.name}": choose its required number of distinct legal targets.`);
          break;
        }
        if (!sequencedSpellSelection(updated, card, 'ai', action.targetCardIds)) {
          logs.push(`[Validator] Blocked "${card.name}": choose its fight targets, your creature first, then a legal creature to fight.`);
          break;
        }
        // EDHREC cluster 109 — the graveyard X session (Agadeem's Awakening):
        // the named cards, at the X the action claims (clamped below like
        // every X), must be distinct legal picks.
        if (graveyardVariableSpec(card) && !graveyardVariableSelection(updated, card, 'ai', action.targetCardIds || [], Math.max(0, parseInt(action.xValue, 10) || 0))) {
          logs.push(`[Validator] Blocked "${card.name}": ${graveyardVariableSpec(card).counted ? 'choose the number of cards in its graveyard that the spell asks for' : "choose creature cards in the AI's graveyard with different mana values, each X or less"}.`);
          break;
        }
        if (action.bestow) {
          const host = findPermanent(updated, action.targetCardId);
          const aura = bestowCard(card), statics = computeStatics(updated);
          if (!bestowCostOf(card) || (fromZone.endsWith('Exile') && card.castPermission?.free) ||
              !host || host.card.phasedOut || !canEnchant(aura, host.card, statics,{state:updated,auraController:'ai',hostController:host.seat}) || !canTarget(aura, 'ai', host.card, host.seat, statics, 'spell')) {
            logs.push(`[Validator] Blocked bestow for "${card.name}": its cost or target is unavailable.`);
            break;
          }
          card = aura;
        }
        if(isAura(card)&&enchantScope(card)==='graveyard'){
          if(!zoneTargetLegal(updated,graveyardAuraTargetSpec(card),'ai',action.targetCardId)){logs.push(`[Validator] Blocked AI casting "${card.name}": choose a creature card in a graveyard.`);break;}
        } else if(isAura(card)&&enchantScope(card)!=='player'){
          const host=findPermanent(updated,action.targetCardId),statics=computeStatics(updated);
          if(!host||host.card.phasedOut||!canEnchant(card,host.card,statics,{state:updated,auraController:'ai',hostController:host.seat})||
            !canTarget(card,'ai',host.card,host.seat,statics,'spell')){
            logs.push(`[Validator] Blocked AI casting "${card.name}": choose a legal creature or permanent to enchant.`);break;
          }
        }
        if (compiledSpellTargetSpec(card)?.zone === 'players' && (action.targetCardId || !compiledSpellTargetSpec(card).printed) && !zoneTargetLegal(updated,compiledSpellTargetSpec(card),'ai',action.targetCardId)) {
          toasts.push({ type: 'warning', message: `${card.name} requires a legal player target.` });
          break;
        }
        // CR 601.2c — as the player's picker and the validator ask it. A
        // target on the stack is chosen now, the topmost one it may have.
        const aimed = action.isOverloaded ? { ...card, isOverloaded: true } : card, aimProblem = spellAimProblem(updated, aimed, 'ai', action.targetCardId);
        if (aimProblem) { logs.push(`[Validator] Blocked ${aimProblem}`); break; }
        if (!action.targetCardId) { const top = defaultSpellAim(updated, aimed, 'ai'); if (top) action = { ...action, targetCardId: top }; }
        // Validate every selected cost before mana payment or the sandbox
        // shortcut. Sandbox forgives mana, never the printed additional cost.
        // EDHREC cluster 140 — a model that names no creature for an
        // additional sacrifice the spell reads (Fling) pays with the one the
        // practice seat would choose, never simply the smallest.
        if (!action.sacrificeIds?.length && !action.additionalCostChoices?.length) {
          const prefer = sacrificePreference(compiledSpellEffects(card).flatMap(a => a.effects || []), updated, 'ai');
          const plain = prefer && compileAbilities(card).filter(a => a.kind === 'additionalCost').flatMap(a => a.costs || [])
            .find(c => c.kind === 'sacrifice' && !c.self && (c.count ?? 1) === 1);
          if (plain) {
            const type = String(plain.filter || 'creature').toLowerCase().replace(/s$/, '');
            const pick = (updated.aiBattlefield || []).filter(c => c.instanceId !== card.instanceId && !c.phasedOut &&
              (type === 'permanent' || effectiveTypeLine(c, computeStatics(updated)).toLowerCase().includes(type))).sort(prefer)[0];
            if (pick) action = { ...action, sacrificeIds: [pick.instanceId] };
          }
        }
        const castPayment = validateAdditionalCastPayment(card, updated, 'ai', action, { checkTarget: true });
        if (!castPayment.ok) {
          logs.push(`[Validator] Blocked AI casting "${card.name}": ${castPayment.reason}`);
          break;
        }
        const addlCosts = castPayment.costs;
        const discardChoice = castDiscardSelection(card, updated, 'ai', castPayment.discardIds, action.additionalCostChoices);
        const exileChoice = castExileSelection(card, updated, 'ai', action.exileIds, action.additionalCostChoices);
        const beholdChoice = castBeholdSelection(card, updated, 'ai', castPayment.beholdIds, action.additionalCostChoices, action);
        const exileCostLink=((exileChoice.linked && exileChoice.ids.length) || (beholdChoice.linkedToSource && beholdChoice.exileIds.length)) ? generateInstanceId('cast_exile') : null;
        if (!exileChoice.ok) {
          logs.push(`[Validator] Blocked AI casting "${card.name}": exile ${exileChoice.count} other cards from its graveyard as a cost.`);
          break;
        }
        if (!discardChoice.ok) {
          logs.push(`[Validator] Blocked AI casting "${card.name}": additional cost is to discard ${discardChoice.count} eligible card(s).`);
          break;
        }
        const spliceReserved = {
          sacrificeIds: [...(castPayment.sacrificeIds || []), ...(beholdChoice.exileIds || [])],
          returnIds: castPayment.returnIds || [],
          tapIds: castPayment.tapIds || [],
          discardIds: [...(discardChoice.ids || []), ...(castPayment.pitchIds || []), ...(beholdChoice.exileIds || [])],
          exileIds: [...(exileChoice.ids || []), ...(castPayment.evidenceIds || []), ...(beholdChoice.exileIds || [])],
          lifeCost: castPayment.lifeCost || 0
        };
        const splicePlan = validateAndPlanSplices(card, updated, 'ai', action, { reserved: spliceReserved });
        if (!splicePlan.ok) {
          logs.push(`[Validator] Blocked AI casting "${card.name}": ${splicePlan.reason}`);
          break;
        }
        let finalSplice = null;
        // EDHREC cluster 133 — a resolution cast from the graveyard (Torrential
        // Gearhulk's free cast) is its own permission: no flashback route.
        const graveOption = fromZone === 'aiGraveyard' && !resolutionCastAllowed(updated, card, 'ai') ? graveyardCastOption(card,updated,'ai') : null;


        // 0.3.4 V2 — free cast. The AI gets the same discount the player does,
        // on the same reasoning: free is strictly better than paying, so it is
        // taken automatically rather than being a decision the model makes.
        // Additional costs above are still charged.
        // 0.6.0 E12a — X on an AI cast. The model declares it; the value
        // is CLAMPED to what the AI can actually pay below, the way every
        // other AI claim is re-derived rather than trusted (rule 4).
        let xValue = Math.max(0, parseInt(action.xValue, 10) || 0);
        // 0.6.2 G5 — how many times squad was paid, decided during the
        // payment solve below and spent by enterBattlefield.
        let squadCount = 0;
      // 0.7.19 — how many times Multikicker was paid, stamped on the cast card
      // below so `seedEnterCounters` can read it on entry.
      let timesKicked = 0;
      // EDHREC cluster 538 — how many times a replicate cost was paid; it rides the stack item.
      let replicateTimes = 0;
        const freeOtherwise = !graveOption?.alternative && !card.bestowed && !card.castFaceDown && (canCastFree(card, updated, 'ai') ||
          // A permission that says "without paying their mana costs" is an
          // alternative cost like any other — and it must still be live:
          // the stamp outlives the exile pile it was granted in.
          //
          // The `.free` half is load-bearing and was missing until 0.7.19.
          // `castableFromExile` answers "may this card be cast from where it
          // sits", NOT "is it free": the two playExiledWindow templates
          // (abilities.js) both build `free: false`, because "until end of
          // turn, you may PLAY those cards" — Light Up the Stage, Ignite the
          // Future, Prosper, Laelia — grants permission and waives nothing.
          // Without this check the AI cast those for no mana while the
          // player's own path (Tabletop.jsx, which does test `.free`) charged
          // the player in full.
          (castableFromExile(card, updated, 'ai') && !!card.castPermission?.free));
        // EDHREC cluster 283 — a once-each-turn {0} (As Foretold, Darksteel
        // Monolith, Warped Space, One with the Multiverse), taken when nothing
        // else makes the cast free; spent as the spell goes on the stack.
        const onceSource = !freeOtherwise && !graveOption?.alternative && !card.bestowed && !card.castFaceDown && !resolutionCastAllowed(updated, card, 'ai')
          ? onceFreeCastSource(updated, 'ai', card, castZoneWord(fromZone)) : null;
        if (onceSource) card = { ...card, onceFree: onceSource.instanceId };
        const castsFree = freeOtherwise || !!onceSource;
        if (castsFree) {
          xValue = 0;
          // EDHREC cluster 532 — Nashi, Moon Sage's Scion: life in place of mana.
          logs.push(permissionLifeCost(card, updated, 'ai') ? `[Alt cost] AI casts "${card.name}" for life equal to its mana value rather than its mana cost.`
            : `[Alt cost] AI casts "${card.name}" without paying its mana cost.`);
        }

        if (hasUnpayableManaCost(card) && !castsFree && !graveOption?.cost && !resolutionCastAllowed(updated, card, 'ai') &&
            !permissionCastCost(card) && !card.castFaceDown && !card.bestowed && !card.dashed && !card.blitzed &&
            !card.warped && !card.emerged && !card.cleaved && !card.prowled && !card.freerun && !card.surged &&
            !card.spectacled && !card.sneaked && !card.webSlung && !card.awakened && !card.mutating &&
            !card.castConverted && !card.pitched && !card.evoked) {
          logs.push(`[Validator] Blocked AI casting "${card.name}": nonexistent mana cost cannot be paid without a free/alternative permission.`);
          break;
        }
        // EDHREC — the same stamp the player's path writes (Boromir's "if
        // no mana was spent"): unknown until a payment is solved below.
        let manaSpent = castsFree ? false : null;
        card={...card,castManaSpent:0};
        // Real affordability: solve payment from pool + untapped sources,
        // tapping them for real (the model's payMana claim is ignored).
        if (!sandboxMode) {
          const isCmd = fromZone === 'aiCommandZone';
          // 0.7.19 — the any-type/any-colour fold rides on the exile permission
          // and is applied AFTER the reducers, exactly as on the player's path,
          // so both sides charge the same number. Inert for every card without
          // the stamp (it asks `castableFromExile` itself).
          // EDHREC — the mana branch of a printed additional cost ("pay 5 life
          // or pay {2}", Redirect Lightning): added to the base BEFORE the
          // reducers, as the player's path adds it (CR 601.2f), and never
          // waived by a free cast — an alternative cost replaces the printed
          // mana only. The choice itself was validated with castPayment above.
          const withAddlMana = base => { const extra = additionalCastManaCost(card, updated, 'ai', action.additionalCostChoices, action);
            // EDHREC cluster 214 — buyback is additional mana, like kicker.
            const withBuyback = card.buyback ? addCosts(base, parseManaCost(buybackCostOf(card))) : base;
            // EDHREC cluster 516 — and the kicker.
            const withKicker = card.isKicked && getKickerCost(card) ? addCosts(withBuyback, getKickerCost(card)) : withBuyback;
            const spMana = spliceManaCost(splicePlan.entries);
            const withSplice = spMana ? addCosts(withKicker, spMana) : withKicker;
            return extra ? addCosts(withSplice, extra) : withSplice; };
          // EDHREC cluster 531 — a commander cast from the command zone for
          // free still pays its tax, an additional cost (CR 903.8; Geode Golem).
          let cost = castCostUnderPermission(card, updated, 'ai', effectiveCost(card, addStriveCost(card, withAddlMana(castsFree ? (isCmd ? getCommanderCost({ ...card, manaCost: '' }, commandEntry.taxCount) : parseManaCost('')) : isCmd
            ? getCommanderCost(card.emerged ? { ...card, manaCost: emergeOf(card, updated, 'ai')?.cost || card.manaCost } : card.mutating ? { ...card, manaCost: mutateCostOf(card) || card.manaCost } : card.pitched ? { ...card, manaCost: pitchManaText(pitchOf(card)) } : card, commandEntry.taxCount)
            : (resolutionCastCost(updated, card, 'ai') ? parseManaCost(resolutionCastCost(updated, card, 'ai')) : (card.castFaceDown ? parseManaCost(FACE_DOWN_CAST_COST) : card.bestowed ? bestowCostOf(card) : card.dashed ? dashCostOf(card) : card.blitzed ? blitzCostOf(card) : card.warped ? warpCostOf(card) : card.emerged ? emergeCostOf(card, updated, 'ai') : card.cleaved ? parseManaCost(cleaveCostOf(card)) : card.prowled ? parseManaCost(prowlCostOf(card)) : card.freerun ? parseManaCost(freerunningCostOf(card)) : card.surged ? parseManaCost(surgeCostOf(card)) : card.spectacled ? parseManaCost(spectacleCostOf(card)) : card.sneaked ? parseManaCost(sneakCostOf(card)) : card.webSlung ? parseManaCost(webSlingingCostOf(card, updated, 'ai')) : card.awakened ? parseManaCost(awakenCostOf(card)) : card.mutating ? parseManaCost(mutateCostOf(card)) : card.castConverted ? parseManaCost(mtmteCostOf(card)) : card.pitched ? (pitchOf(card)?.mana || parseManaCost('')) : card.evoked ? evokeCostOf(card) : graveOption?.cost || (permissionCastCost(card) ? parseManaCost(permissionCastCost(card)) : null))) || parseManaCost(card.manaCost)), action.targetCardIds), updated, 'ai',
            // EDHREC cluster 518 — the action's targets, as the human's path passes its own (Killian, Ink Duelist).
            action));
          const solveCtx = {
            battlefield: updated.aiBattlefield,
            // EDHREC cluster 283 — where the spell is cast from (exile convoke grants).
            castFrom: castZoneWord(fromZone),
            graveyard:updated.aiGraveyard,reservedExileIds:[...exileChoice.ids,...splicePlan.reservedExileIds],
            ...(action.delveIds!==undefined?{delveIds:action.delveIds}:{}),
            opponentBattlefields: opponentBoards(updated),
            // 0.8.2 S14 — so a Phyrexian pip may be paid with life, and never
            // with the last of it.
            life: updated.aiLife - castPayment.lifeCost - splicePlan.lifeCost,
            reservedSacrificeIds: [...castPayment.sacrificeIds, ...splicePlan.reservedSacrificeIds, ...splicePlan.reservedReturnIds],
            reservedTapIds: [...castPayment.tapIds, ...splicePlan.reservedTapIds],
            // 0.8.4 S18 — and never while the AI's life total can't change.
            lifeLocked: isLifeLocked(updated, 'ai'),
            commanderIdentity: commanderIdentity(updated.aiCommandZone),
            staticsMap: computeStatics(updated),
            // 0.7.3 S5 — the AI eats a Treasure exactly when the player's
            // solver would: second pass only, when otherwise unpayable.
            allowTokenSelfSac: true,
            // 0.5.0 B3 — so a "spend this mana only to cast …" source can pay
            // for a spell it is allowed to pay for. Omitting it would make the
            // AI think it cannot afford its own Cavern-cast creatures.
            spell: card, payer: 'ai',
            ...(action.convokeIds!==undefined?{convokeIds:action.convokeIds}:{}),
            ...(action.improviseIds!==undefined?{improviseIds:action.improviseIds}:{})
          };
          // 0.6.2 G5 — Squad. Not a decision the model makes: more bodies for
          // mana it would otherwise not spend is strictly better, so the AI
          // takes the most it can afford, probed one payment at a time against
          // the same solver that is about to charge it. Same posture as the
          // free-cast branch above — an obvious upside is taken, not asked.
          const squad = getSquadCost(card);
          if (squad && cost.x === 0) {
            while (squadCount < squadMaxOf(card)) {
              const probe = solveManaPayment(castCostUnderPermission(card, updated, 'ai', addCosts(cost, repeatCost(squad, squadCount + 1))),
                updated.aiManaPool, updated.aiBattlefield, 0, solveCtx);
              if (!probe.ok) break;
              squadCount += 1;
            }
            if (squadCount > 0) {
              cost = castCostUnderPermission(card, updated, 'ai', addCosts(cost, repeatCost(squad, squadCount)));
              logs.push(`[Squad] AI pays ${formatManaCost(squad)} ${squadCount} extra time(s) for "${card.name}".`);
            }
          }

          // 0.7.19 — Multikicker, on squad's terms exactly. Both corpus cards
          // (Everflowing Chalice, Joraga Warcaller) convert each payment into a
          // counter that is pure upside, so greedy-max is the right policy and
          // there is nothing for the model to decide. `cost.x === 0` for the
          // same reason squad carries it: the X clamp below would fight a
          // greedy loop that had already spent the pool.
          const multikicker = getMultikickerCost(card);
          if (multikicker && Number.isInteger(action.timesKicked) && action.timesKicked > 0) {
            // EDHREC cluster 537 — the count the action named.
            timesKicked = action.timesKicked;
            cost = castCostUnderPermission(card, updated, 'ai', addCosts(cost, repeatCost(multikicker, timesKicked)));
            logs.push(`[Multikicker] AI pays ${formatManaCost(multikicker)} ${timesKicked} extra time(s) for "${card.name}".`);
          } else if (multikicker && cost.x === 0) {
            while (timesKicked < 12) {
              const probe = solveManaPayment(castCostUnderPermission(card, updated, 'ai', addCosts(cost, repeatCost(multikicker, timesKicked + 1))),
                updated.aiManaPool, updated.aiBattlefield, 0, solveCtx);
              if (!probe.ok) break;
              timesKicked += 1;
            }
            if (timesKicked > 0) {
              cost = castCostUnderPermission(card, updated, 'ai', addCosts(cost, repeatCost(multikicker, timesKicked)));
              logs.push(`[Multikicker] AI pays ${formatManaCost(multikicker)} ${timesKicked} extra time(s) for "${card.name}".`);
            }
          }

          // EDHREC cluster 538 — Replicate {cost}, on multikicker's terms: paid
          // while it can be, once for each copy the seat has a further target
          // for (copyTriggerResolution.js replicateCopiesWanted).
          const replicate = replicateManaCost(card);
          if (replicate && cost.x === 0) {
            const wanted = Math.min(12, replicateCopiesWanted(updated, { instanceId: 'replicate_probe', card, controller: 'ai', targetCardId: action.targetCardId || null,
              ...(Array.isArray(action.targetCardIds) ? { targetCardIds: action.targetCardIds } : {}) }));
            while (replicateTimes < wanted) {
              const probe = solveManaPayment(castCostUnderPermission(card, updated, 'ai', addCosts(cost, repeatCost(parseManaCost(replicate), replicateTimes + 1))),
                updated.aiManaPool, updated.aiBattlefield, 0, solveCtx);
              if (!probe.ok) break;
              replicateTimes += 1;
            }
            if (replicateTimes > 0) {
              cost = castCostUnderPermission(card, updated, 'ai', addCosts(cost, repeatCost(parseManaCost(replicate), replicateTimes)));
              logs.push(`[Replicate] AI pays ${replicate} ${replicateTimes} extra time(s) for "${card.name}".`);
            }
          }

          // 0.6.0 E12a — an X the AI cannot afford is CLAMPED down rather
          // than refused: an overreaching claim should cost the model the
          // difference, not the whole spell.
          let payment = solveManaPayment(cost, updated.aiManaPool, updated.aiBattlefield, cost.x > 0 ? xValue : 0, solveCtx);
          // EDHREC cluster 258 — the awakened land is spared when the rest
          // can pay, so its haste can attack this turn.
          if (payment.ok && card.awakenTargetId) {
            const spared = solveManaPayment(cost, updated.aiManaPool, updated.aiBattlefield, cost.x > 0 ? xValue : 0,
              { ...solveCtx, reservedTapIds: [...(solveCtx.reservedTapIds || []), card.awakenTargetId] });
            if (spared.ok) payment = spared;
          }
          // And the sources the seat keeps for an instant it holds (engine/manaHold.js).
          if (payment.ok && Array.isArray(action.spareIds) && action.spareIds.length) {
            const spared = solveManaPayment(cost, updated.aiManaPool, updated.aiBattlefield, cost.x > 0 ? xValue : 0,
              { ...solveCtx, reservedTapIds: [...(solveCtx.reservedTapIds || []), ...(card.awakenTargetId ? [card.awakenTargetId] : []), ...action.spareIds] });
            if (spared.ok) payment = spared;
          }
          // From an X far past what it can pay ("X = 1000000") by halves first, then one at a time.
          while (!payment.ok && cost.x > 0 && xValue > 1 && !solveManaPayment(cost, updated.aiManaPool, updated.aiBattlefield, Math.floor(xValue / 2), solveCtx).ok) xValue = Math.floor(xValue / 2);
          while (!payment.ok && cost.x > 0 && xValue > 0) {
            xValue -= 1;
            payment = solveManaPayment(cost, updated.aiManaPool, updated.aiBattlefield, xValue, solveCtx);
            if (payment.ok) logs.push(`[Cost] AI casts "${card.name}" with X reduced to ${xValue}.`);
          }
          if (!payment.ok) {
            logs.push(`[Validator] Blocked AI casting "${card.name}": ${payment.reason}`);
            break;
          }
          // EDHREC cluster 132 — the final X (Void Winnower's even mana
          // value), keyed on the printed {X} so a free cast at X=0 is asked
          // too; a paid X steps down while that pays, as the clamp does.
          // EDHREC cluster 522 — and Lavinia's lands, as far down as it takes.
          if (/\{X\}/i.test(card.manaCost || '') && !sandboxMode) {
            const refusedAt = x => printedCastTimingProblem({ ...card, xValue: x, xChosen: true }, updated, 'ai') || spellXAimProblem(updated, card, 'ai', action.targetCardId, x);
            let withX = refusedAt(xValue);
            const even = /even mana value/.test(withX || '');
            while (withX && cost.x > 0 && xValue > 0) {
              const retry = solveManaPayment(cost, updated.aiManaPool, updated.aiBattlefield, xValue - 1, solveCtx);
              if (!retry.ok) break;
              xValue -= 1;
              payment = retry;
              withX = refusedAt(xValue);
              if (!withX) logs.push(`[Cost] AI casts "${card.name}" with X reduced to ${xValue} (${even ? 'an odd mana value' : 'a mana value it may cast'}).`);
            }
            if (withX) { logs.push(`[Validator] Blocked "${card.name}": ${withX}`); break; }
          }
          // X may have come down to what can be paid: as many targets as it names still have to be one of its choices.
          if (/\{X\}/i.test(card.manaCost || '') && action.targetCardIds?.length && !fixedTargetSelection(updated, { ...card, xValue }, 'ai', action.targetCardIds)) {
            logs.push(`[Validator] Blocked AI casting "${card.name}": chosen targets exceed the payable X.`);
            break;
          }
          if (modeSpecs?.some(spec => spec?.max === 'X') &&
              !modalSelectionLegal(updated, card, 'ai', action.chosenModes, action.targetCardIds || [], {...action,xValue})) {
            logs.push(`[Validator] Blocked AI casting "${card.name}": chosen targets exceed the payable X.`);
            break;
          }
          // "X target creatures" at an X it cannot pay: the targets were counted
          // by the X it asked for (CR 601.2b–c).
          if (action.targetCardIds?.length && /\{X\}/i.test(card.manaCost || '') && !fixedTargetSelection(updated, { ...card, xValue }, 'ai', action.targetCardIds)) {
            logs.push(`[Validator] Blocked AI casting "${card.name}": chosen targets exceed the payable X.`);
            break;
          }
          const finalCosts = validateAdditionalCastPayment(card, updated, 'ai', {
            ...action, discardIds: castPayment.discardIds, sacrificeIds: [...castPayment.sacrificeIds, ...(castPayment.returnIds || [])], tapIds: castPayment.tapIds
          }, { payment, checkTarget: true });
          if (!finalCosts.ok) {
            logs.push(`[Validator] Blocked AI casting "${card.name}": ${finalCosts.reason}`);
            break;
          }
          finalSplice = validateAndPlanSplices(card, updated, 'ai', action, { payment, reserved: spliceReserved });
          if (!finalSplice.ok) {
            logs.push(`[Validator] Blocked AI casting "${card.name}": ${finalSplice.reason}`);
            break;
          }
          pendingDiscards.push(...delvePaymentMutations(payment));
          card={...card};delete card.convokedBy;
          if(payment.convoke?.length)card={...card,convokedBy:payment.convoke};
          manaSpent = manaSpentFor(payment, castsFree);
          card.castManaSpent=payment.manaSpentAmount||0;
          // EDHREC cluster 247 — and the colors it spent (sunburst).
          card.castColorsSpent=colorsSpentBy(payment);
          // EDHREC cluster 392 — whether a Treasure's mana paid for it (Rain of Riches).
          delete card.castTreasureMana; if (treasureManaSpent(payment, updated.aiBattlefield)) card.castTreasureMana = true;
          delete card.castManaHasteTurn; delete card.drawnAtTurn;
          if (spentHasteMana(payment, card)) card.castManaHasteTurn = turnOrdinal(updated);
          // EDHREC cluster 274 — the spent-mana riders this spell meets (engine/castRiders.js).
          delete card.castManaRiders;
          { const riders = castRidersFor(payment, card, updated, 'ai'); if (riders.length) card.castManaRiders = riders; }
          updated.aiBattlefield = applyManaTapPlan(updated.aiBattlefield,payment.tapPlan);
          const newPool = payManaPool(updated.aiManaPool, payment);
          updated.aiManaPool = newPool;
          if (payment.tapPlan.length > 0) {
            logs.push(`[Mana] AI ${payment.tapPlan.some(t => t.noTap) ? 'uses' : 'taps'} ${payment.tapPlan.map(t => `"${t.name}"`).join(', ')} to pay ${formatManaCost(cost)}.`);
          }
          // 0.8.2 S14 — life paid for Phyrexian mana, applied with the taps.
          if (payment.lifePaid > 0) {
            logs.push(`[Mana] AI pays ${payment.lifePaid} life for Phyrexian mana.`);
            pendingLifeCosts.push({ type: 'CHANGE_LIFE', target: 'ai', amount: -payment.lifePaid });
            castPhyrexianLife = payment.lifePaid / 2;
          }
          // 0.7.3 review — consumed sources are NOT sacrificed here: they
          // wait for the stack push below, so their dies triggers sit ABOVE
          // the spell (CR 601.2h) — the exact ordering the player's
          // castWithPayment already keeps.
          // 0.8.1 — and the pain riders; the applier handles both.
          pendingCostSacrifices = payment.tapPlan;
        }

        if (fromZone === 'aiHand') {
          updated.aiHand = updated.aiHand.filter(c => c.instanceId !== cardId);
        } else if (fromZone === 'aiCommandZone') {
          updated.aiCommandZone = updateCommander(updated.aiCommandZone, card, entry => ({inZone:false,taxCount:entry.taxCount+1}));
        } else {
          // 0.6.0 E12a — an exile origin. Stated explicitly because this
          // branch used to be an unconditional command-zone bump: a third
          // zone arriving here would have left the card in place AND
          // charged commander tax for it.
          updated[fromZone] = (updated[fromZone] || []).filter(c => c.instanceId !== cardId);
          // 0.6.2 audit — the AI's half of "whenever you play a card from
          // exile" (Prosper's Pact Boon). The player's is emitted at the same
          // moment in castWithPayment.
          // EDHREC cluster 531 — not a card a resolution window only holds there.
          if (parseZoneKey(fromZone)?.zone === 'Exile' && !stagedCastFrom(card)) {
            updated = emitEvent({ ...updated, logHistory: [...logs.splice(0, logs.length)] },
              { type: 'playFromExile', controller: 'ai', subject: card }, { tokensData }).state;
            logs.push(...updated.logHistory);
            updated = { ...updated, logHistory: [] };
          }
        }

        // Additional cast costs are charged once the spell has LEFT its
        // zone (it cannot be discarded to pay for itself) — and they are
        // charged whatever that zone was. 0.6.0 E12a review: this used to
        // sit inside the hand branch, so a cast from exile skipped its
        // printed additional costs entirely. An alternative cost waives
        // the MANA, never the rest of the card.
        if (addlCosts.length > 0) {
          // What only an alternative cost pays (engine/altCosts.js): life for others, a hand shown.
          const altPaid = altCostPaid(updated, 'ai', addlCosts);
          pendingDiscards.push(...altPaid.mutations);
          logs.push(...altPaid.lines);
          pendingDiscards.push(...castPayment.tapIds.map(cardId=>({type:'TAP_UNTAP_CARD',cardId,tapped:true})));
          if (castPayment.lifeCost > 0) {
            pendingLifeCosts.push({ type: 'CHANGE_LIFE', target: 'ai', amount: -castPayment.lifeCost });
            logs.push(`[Cost] AI pays ${castPayment.lifeCost} life as an additional cost.`);
          }
          // EDHREC cluster 537 — a kicker's return of a permanent to its owner's hand.
          if ((castPayment.returnIds || []).length) {
            pendingDiscards.push(...castPayment.returnIds.map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'hand' })));
            logs.push(`[Cost] AI returns ${castPayment.returnIds.map(id => `"${(updated.aiBattlefield || []).find(c => c.instanceId === id)?.name || id}"`).join(', ')} to its owner's hand to ${(castPayment.costs || []).some(atom => atom.returnToHand && (atom.sneak || atom.webSlinging || atom.beamMeUp || atom.altCost)) ? 'cast' : 'kick'} "${card.name}".`);
          }
          if (castPayment.sacrificeIds.length) pendingDiscards.push({
            type: 'SACRIFICE_ALL', filter: { side: 'ai', cardIds: castPayment.sacrificeIds }
          });
          if (discardChoice.count > 0) {
            pendingDiscards.push({ type: 'DISCARD', controller: 'ai', amount: discardChoice.count, cardIds: discardChoice.ids });
          }
          pendingDiscards.push(...exileChoice.ids.map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'exile',...(exileCostLink?{castCostExile:exileCostLink}:{}) })));
          if (beholdChoice.exileIds.length) {
            pendingDiscards.push(...beholdChoice.exileIds.map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'exile', ...(exileCostLink ? { castCostExile: exileCostLink } : {}) })));
          }
          beholdChoice.ids.filter(id => !beholdChoice.exileIds.includes(id)).forEach(id => {
            const zone = beholdCandidateZone(updated, 'ai', id);
            const picked = (zone === 'hand' ? updated.aiHand : updated.aiBattlefield).find(c => c.instanceId === id);
            if (picked) logs.push(`[Cost] AI beholds "${picked.name}" (${zone === 'hand' ? 'revealed from hand' : 'chosen on battlefield'}) to cast "${card.name}".`);
          });
          // EDHREC cluster 238 — collected evidence (engine/evidence.js).
          if ((castPayment.evidenceIds || []).length) {
            const amount = castPayment.costs.filter(atom => atom.kind === 'collectEvidence').reduce((n, atom) => n + atom.amount, 0);
            pendingDiscards.push(...collectEvidenceMutations('ai', castPayment.evidenceIds, amount));
            logs.push(`[Cost] AI collects evidence ${amount}, exiling ${castPayment.evidenceIds.map(id => `"${(updated.aiGraveyard || []).find(c => c.instanceId === id)?.name || id}"`).join(', ')} from its graveyard.`);
          }
          // EDHREC cluster 120 — the cards a pitch exiles from the hand.
          if ((castPayment.pitchIds || []).length) {
            pendingDiscards.push(...castPayment.pitchIds.map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'exile' })));
            logs.push(`[Cost] AI exiles ${castPayment.pitchIds.map(id => `"${(updated.aiHand || []).find(c => c.instanceId === id)?.name || id}"`).join(', ')} from hand to cast "${card.name}".`);
          }
        }
        const paidSplices = finalSplice || splicePlan;
        if (paidSplices.entries.length) {
          pendingDiscards.push(...spliceCostMutations(updated, 'ai', paidSplices.entries, card));
        }

        // 0.5.2 — a validated modal cast carries chosenModes + targetCardIds
        // (one id per TARGETED chosen mode, in order). Align them into the
        // {mode, targetId} pairs resolution reads; untargeted modes consume
        // no id. aiValidation has already checked count and legality.
        let modalFields = {};
        if (Array.isArray(action.chosenModes) && action.chosenModes.length > 0) {
          const modeTargets = stampModalTargets(updated,
            modalTargetRecords(card, action.chosenModes, action.targetCardIds || [], action.modeTargets ?? null));
          modalFields = {
            chosenModes: action.chosenModes,
            modeTargets,
            targetCardIds: modeTargets.map(t => t.targetId).filter(Boolean)
          };
        }

        const isModalCast = Array.isArray(action.chosenModes) && action.chosenModes.length > 0;
        // Round-3 game (2026-09-18) — a model seat cast Angel of Finality with
        // `targetCardId: "ai3"`, the player whose graveyard its ENTRY trigger
        // exiles; stamped on the creature spell, the id made the spell itself
        // fizzle into the graveyard. A permanent spell with no cast-time target
        // of its own keeps such an id as a hint the entry trigger's target
        // choice prefers when it is legal, and casts untargeted.
        const strayEntryTarget = !isModalCast && !!action.targetCardId && !Array.isArray(action.targetCardIds) && isPermanentCard(card) && !isAura(card) &&
          !compiledSpellTargetSpec(card) && !fixedSpellTargetSpec(card, updated, 'ai') && !sequencedSpellTargetSpecs(card) &&
          !compileAbilities(card).some(a => a.keyword === 'exploit');
        if (strayEntryTarget) logs.push(`[Validator] "${card.name}" is cast without a target — "${action.targetCardId}" is kept for its entry trigger.`);
        // 0.6.0 E12a — X rides the stack item the way the player's does
        // (resolution reads `card.xValue`), and the exile permission is
        // SPENT by this cast, so it does not travel on to the graveyard.
        const castCard = { ...card, ...(xValue > 0 || /\{X\}/i.test(card.manaCost || '') ? { xValue } : {}), ...(squadCount > 0 ? { squadCount } : {}), ...(timesKicked > 0 ? { timesKicked } : {}),
          ...(strayEntryTarget ? { entryTargetHint: action.targetCardId } : {}) };
        delete castCard.castCostExile;
        delete castCard.exileCostLink;
        if(exileCostLink)castCard.exileCostLink=exileCostLink;
        delete castCard.castPermission; delete castCard.zoneChoiceMade;
    // EDHREC cluster 212 — a foretold card is cast face up (a face-down SPELL keeps its front hidden).
    if (!castCard.faceDownFront) delete castCard.faceDown;
    // EDHREC cluster 239 — a hidden-away card is face up once cast.
    delete castCard.hideawayOf; delete castCard.hiddenBy;
    // EDHREC cluster 212 — "if this spell was cast from exile / was foretold".
    delete castCard.castFromExile; delete castCard.foretold;
    // EDHREC cluster 214 — the buyback paid for this cast rides the spell.
    // EDHREC cluster 520 — a land sacrificed for it too (Constant Mists).
    delete castCard.castBuyback; if (card.buyback || castLandBuyback(card, updated, 'ai', action.additionalCostChoices)) castCard.castBuyback = true; delete castCard.buyback;
    // EDHREC cluster 227 — the bargain branch this cast took.
    delete castCard.bargained; if (castBargained(card, updated, 'ai', action.additionalCostChoices)) castCard.bargained = true;
    // EDHREC cluster 537 — and a "Kicker—<cost>" this cast paid (a sacrifice, life, a tap).
    if (castKickerPaid(card, updated, 'ai', action.additionalCostChoices)) castCard.isKicked = true;
    // EDHREC cluster 557 — and the optional waterbend it paid ("if this spell's additional cost was paid").
    delete castCard.additionalCostPaid; if (castWaterbendPaid(card, updated, 'ai', action.additionalCostChoices)) castCard.additionalCostPaid = true;
    // EDHREC cluster 563 — behold stamp ("If a Dragon was beheld" / "If this spell's additional cost was paid").
    delete castCard.beheld; delete castCard.beheldSubtype;
    const beheldInfo = castBeheld(card, updated, 'ai', action.additionalCostChoices, action);
    if (beheldInfo) { castCard.beheld = true; if (beheldInfo.subtype) castCard.beheldSubtype = beheldInfo.subtype; castCard.additionalCostPaid = true; }
    // EDHREC cluster 243 — casualty and conspire paid: pushSpellToStack copies the spell.
    stampCastCopies(castCard, card, updated, 'ai', action.additionalCostChoices);
    // EDHREC cluster 238 — "if evidence was collected" reads this cast's stamp.
    delete castCard.evidenceCollected; if ((castPayment.evidenceIds || []).length) castCard.evidenceCollected = true;
    delete castCard.phyrexianLifePaid; if (castPhyrexianLife > 0) castCard.phyrexianLifePaid = castPhyrexianLife;
    if (parseZoneKey(fromZone)?.zone === 'Exile' && !stagedCastFrom(card)) castCard.castFromExile = true;
    if (card.castPermission?.foretell) castCard.foretold = true;
        delete castCard.linkedExile;
        if (graveOption?.keyword === 'escape') castCard.escaped = true;
        else delete castCard.escaped;
        const stackItem = {
          instanceId: generateInstanceId('stack'),
          card: castCard,
          controller: 'ai',
          ...(replicateTapCost(card)?{replicateCount:castPayment.tapIds.length}:replicateTimes>0?{replicateCount:replicateTimes}:{}),
          // A modal cast's target comes ONLY from its mode targets — falling
          // back to the model's stray scalar would give an untargeted-mode
          // cast (Farewell) a target it does not have, and one sacrifice in
          // response would fizzle the whole board wipe.
          targetCardId: isModalCast
            ? (modalFields.targetCardIds?.[0] ?? null)
            : compileAbilities(card).some(a=>a.keyword==='exploit') || strayEntryTarget ? null : (action.targetCardId || null),
          ...modalFields,
          ...(groupedTargetSpecs(card)?{targetGroups:action.targetGroups.map(g=>({...g})),targetCardIds:action.targetGroups.map(g=>g.targetId),targetCardId:action.targetGroups[0]?.targetId??null}:{}),
          ...(fixedSpellTargetSpec(card, updated, 'ai') ? {targetCardIds:[...action.targetCardIds],targetCardId:action.targetCardIds[0]} : {}),
          // EDHREC cluster 109 — the graveyard X session's picks ride the item.
          ...(graveyardVariableSpec(card) ? {targetCardIds:[...(action.targetCardIds||[])],targetCardId:(action.targetCardIds||[])[0]??null} : {}),
          // EDHREC cluster 65 — every cast records whether it happened in its
          // controller's main phase (an addendum reads it at resolution).
          castDuringOwnMain: updated.activePlayer === 'ai' && ['main1','main2'].includes(updated.currentPhase),
          // EDHREC — a fight spell's targets in spec order, the first also the
          // item's single target so every identity stamp and fizzle check reads it.
          ...(sequencedSpellTargetSpecs(card) && Array.isArray(action.targetCardIds) && action.targetCardIds.length
            ? {targetCardIds:[...action.targetCardIds],targetCardId:action.targetCardIds[0]} : {}),
          countered: false,
          manaSpent,
          // 0.7.19 — the same cast-zone fact the player's path stamps, from the
          // `fromZone` this branch already tracked. Apex of Power's "if this
          // spell was cast from your hand" reads it off the stack item, so both
          // sides answer that question the same way or the AI silently gets a
          // different card.
          // 3B — ANY seat's exile reads as `'exile'` (`parseZoneKey`).
          // EDHREC cluster 531 — a card a resolution window found elsewhere is cast from there.
          castFrom: fromZone === 'aiCommandZone' ? 'command' : stagedCastFrom(card) ? stagedCastFrom(card)
            : parseZoneKey(fromZone)?.zone === 'Exile' ? 'exile'
              : fromZone.endsWith('Graveyard') ? 'graveyard' : fromZone==='aiLibrary' ? 'library' : 'hand',
          ...((graveOption?.exileOnResolve || card.castPermission?.exileOnResolve) ? { exileOnResolve: true } : {}),
          ...(!graveOption?.exileOnResolve && card.castPermission?.exileOnResolve && card.castPermission.exileScope ? { exileScope: card.castPermission.exileScope } : {}),
          ...(castPayment?.sacrificeIds?.length ? { costSacrificedIds: [...castPayment.sacrificeIds] } : {}),
          ...(paidSplices.entries.length ? { spliced: stackSplicedRecords(updated, card, 'ai', paidSplices.entries) } : {}),
          // EDHREC cluster 109 — Conduit of Worlds' window locks the seat's casts.
          ...(card.castPermission?.lockAfter ? { castLockAfter: card.castPermission.sourceName || true } : {}),
          isCommander: fromZone === 'aiCommandZone'
        };
        // 3B — a Curse names its player as it is cast (see `auraPlayerFor`).
        // The stamp rides the stack item only for such an Aura, so every
        // other item's shape is untouched.
        const cursed = auraPlayerFor(updated, castCard, stackItem.targetCardId);
        if (cursed) { stackItem.attachedToPlayer = cursed; if (isSeatId(stackItem.targetCardId)) stackItem.targetCardId = null; }

        // Single stack-push path: emits the 'cast' event so the
        // PLAYER's Rhystic-class permanents trigger on AI casts too
        {
          const currentLogs = logs.splice(0, logs.length);
          const castRes = pushPaidSpellToStack({ ...updated, logHistory: currentLogs }, stackItem, {
            tokensData, costMutations: [...pendingLifeCosts, ...pendingDiscards], manaTapPlan: pendingCostSacrifices
          });
          updated = castRes.state;
          logs.push(...updated.logHistory);
          updated.logHistory = [];
          castRes.fired.forEach(n => toasts.push({ kind: 'trigger', message: `Cast trigger: "${n}" resolves.` }));
        }
        // The cast line names what the ITEM actually targets — reading the
        // raw action here let a stray model field print while the real modal
        // targets went unlogged, and the log is what bug reports are read
        // out of (0.4.4 rule 4).
        if (isModalCast) {
          const everywhere = allOf(updated, 'Battlefield');
          const names = (modalFields.modeTargets || [])
            .filter(t => t.targetId)
            .map(t => `"${everywhere.find(c => c.instanceId === t.targetId)?.name || t.targetId}"`);
          logs.push(`AI casts "${card.name}" onto the Stack (Modes: ${action.chosenModes.map(i => i + 1).join(', ')}${names.length > 0 ? `; Targeting ${names.join(', ')}` : ''}).`);
        } else {
          logs.push(`AI casts "${card.name}" onto the Stack${castCard.isKicked ? ' [Kicked]' : ''}${card.emerged ? ' [Emerge]' : ''}${card.offered ? ' [Offering]' : ''}${card.prowled ? ' [Prowl]' : ''}${card.freerun ? ' [Freerunning]' : ''}${card.surged ? ' [Surge]' : ''}${card.spectacled ? ' [Spectacle]' : ''}${card.sneaked ? ' [Sneak]' : ''}${card.webSlung ? ' [Web-slinging]' : ''}${card.teamworked ? ' [Teamwork]' : ''}${card.awakened ? ' [Awaken]' : ''}${card.mutating ? ' [Mutate]' : ''}${card.castConverted ? ' [Converted]' : ''}${card.cleaved ? ' [Cleave]' : ''}.${stackItem.targetCardId ? ` (Targeting spell ID: ${stackItem.targetCardId})` : ''}`);
          const flash=requiredFlashCost(card,state,'ai');
          if(flash)logs.push(`[Cost] "${card.name}" includes ${flash} more for flash.`);
        }
        shouldPause = true;
      }
      break;
    }

    case 'PLAY_LAND': {
      const cardId = action.cardId;
      if(!ctx.sandboxMode&&!canPlayLandNow(updated,'ai').ok)break;
      // 0.7.22 ZM — or a land in the AI's graveyard while a permanent grants
      // "you may play lands from your graveyard" (the validator re-derived
      // the grant; it is re-read here at removal all the same).
      // EDHREC cluster 261 — or Muldrotha's one land a turn (engine/graveyardPermissions.js).
      const muldrothaLand = !updated.aiHand.some(c => c.instanceId === cardId) && !canPlayLandsFromGraveyard(updated.aiBattlefield)
        ? graveyardLandPermission(updated, 'ai', source => !hasLostAllAbilities(computeStatics(updated), source)) : null;
      const fromGraveyard = !updated.aiHand.some(c => c.instanceId === cardId) &&
        (canPlayLandsFromGraveyard(updated.aiBattlefield) || muldrothaLand)
        ? (updated.aiGraveyard || []).find(c => c.instanceId === cardId && hasLandFace(c))
        // EDHREC cluster 242 — or a land discarded this turn, by its mayhem.
        : !updated.aiHand.some(c => c.instanceId === cardId)
          ? (updated.aiGraveyard || []).find(c => c.instanceId === cardId && mayhemLandPlayable(updated, c, 'ai')) || null : null;
      // 0.8.0 S6 — or the top card of the library, under Oracle of Mul Daya's
      // grant. Only the top card; re-derived at removal like the graveyard one.
      const libraryTop = (updated.aiLibrary || [])[0];
      const fromTop = !updated.aiHand.some(c => c.instanceId === cardId) && !fromGraveyard &&
        canPlayLandsFromTop(updated.aiBattlefield, libraryTop, { state: updated, controller: 'ai' }) && libraryTop?.instanceId === cardId &&
        hasLandFace(libraryTop)
        ? libraryTop : null;
      const fromExile = playableExiledLands(updated,'ai').find(c=>c.instanceId===cardId);
      if (fromExile && !canPlayLandNow(updated,'ai').ok) break;
      const candidate = updated.aiHand.find(c => c.instanceId === cardId) || fromGraveyard || fromTop || fromExile;
      const land=landFaceForPlay(candidate,action.faceIndex);
      if (land) {
        // 0.7.20 ZD — plus this turn's one-shot allowance, the same sum the player's gate reads.
        const maxLands = 1 + getExtraLandAllowance(updated.aiBattlefield, updated) + (updated.extraLandDrops?.ai || 0);
        const currentPlayed = updated.landsPlayedThisTurn || (updated.hasPlayedLandThisTurn ? 1 : 0);

        if (currentPlayed >= maxLands) {
          logs.push(`[Rule Violation Blocked] AI attempted to play an illegal land: "${land.name}". Action ignored.`);
          console.warn(`AI attempted to play an illegal land: ${land.name}`);
        } else {
          const enteredFrom = landPlayedFrom(updated, cardId);
          updated.aiHand = updated.aiHand.filter(c => c.instanceId !== cardId);
          if (fromGraveyard) updated.aiGraveyard = (updated.aiGraveyard || []).filter(c => c.instanceId !== cardId);
          if (fromGraveyard && muldrothaLand) updated = spendGraveyardPermission(updated, muldrothaLand.useKey);
          if (fromTop) updated.aiLibrary = (updated.aiLibrary || []).filter(c => c.instanceId !== cardId);
          if (fromExile) for (const side of seatsOf(updated)) updated[zoneKey(side,'Exile')] = (updated[zoneKey(side,'Exile')] || []).filter(c=>c.instanceId!==cardId);
          // Route through the engine's single battlefield-entry path so AI
          // special lands run their auto-behavior (shock auto-pay, scry/
          // surveil, karoo bounce, tapped) + landfall/ETB. Splice logs in
          // and back out so nothing is lost when logHistory is reassigned.
          const currentLogs = logs.splice(0, logs.length);
          updated = enterPlayedLand({ ...updated, logHistory: currentLogs }, land, 'ai', fromExile, { tokensData, enteredFrom });
          logs.push(...updated.logHistory);
          updated.logHistory = [];
          updated.landsPlayedThisTurn = (updated.landsPlayedThisTurn || 0) + 1;
          updated.hasPlayedLandThisTurn = true;
          logs.push(`AI plays land: "${land.name}".`);
        }
      }
      break;
    }

    // 0.7.20 ZC — one declaration, one or many attackers (CR 508.1). The
    // per-creature path used to carry its own copy of the attack-tax solve and
    // fired each attacker's trigger as it went, so the player's response
    // window opened between the AI's own attackers. Both halves now live in
    // engine/attackers.js, shared with the player's handlers. `DECLARE_ATTACK`
    // stays the model's verb; Tabletop's queue folds consecutive ones into a
    // `DECLARE_ATTACKERS` batch before it reaches here.
    // 3B — the validator resolved whom each creature attacks (`defender`,
    // `walkerId`); the entries carry both through to the declaration, which
    // stamps `attackingPlayer` (plan §6.2). See `attackEntryOf`.
    case 'DECLARE_ATTACK':
    case 'DECLARE_ATTACKERS': {
      const entries = action.type === 'DECLARE_ATTACKERS'
        ? (action.attackers || []).map(attackEntryOf)
        : [attackEntryOf(action)];
      const currentLogs = logs.splice(0, logs.length);
      const res = declareAttackers({ ...updated, logHistory: currentLogs }, 'ai', entries, { tokensData });
      updated = res.state;
      logs.push(...updated.logHistory);
      updated.logHistory = [];
      if (res.declared.length > 0) logs.push('AI attacks! Declare blockers, then resolve combat damage.');
      res.fired.forEach(n => toasts.push({ kind: 'trigger', message: `Attack trigger: "${n}" resolves.` }));
      break;
    }

    case 'CHANGE_LIFE': {
      const amount = action.amount;
      // 3B — any seat. The validator emits a lowercase seat id; the two
      // legacy capitalised tokens are still read (`asSeat`), and an
      // unreadable one charges the human, the applier's own bias.
      const seat = asSeat(action.target, 'player');
      const lifeKey = zoneKey(seat, 'Life');
      updated[lifeKey] = Math.max(0, (updated[lifeKey] || 0) + amount);
      logs.push(`AI action damages/heals ${LIFE_LABEL[seat] || labelFor(seat)} life by ${amount}. Total: ${updated[lifeKey]} HP`);
      break;
    }

    case 'ADD_COUNTER': {
      const cardId = action.cardId;
      // Validator resolved which battlefield the card is on (action.side) —
      // any seat's, since 3B; an unreadable side reads as the AI's own, the
      // bias this key ternary always had.
      const counterFieldKey = zoneKey(asSeat(action.side, 'ai'), 'Battlefield');
      const counterType = action.counterType || '+1/+1';
      // 0.5.1: this inline applier predates the CR 614 layer, which sits in
      // front of applyMutations' switch and therefore never saw this verb —
      // the AI's counters skipped Doubling Season and Hardened Scales in
      // live games only (dummyAi never emits the verb). Ask the layer
      // directly; it returns the mutation unchanged on the common board.
      const { mutation: replaced, notes: replacementNotes } = replaceMutation(
        updated, { type: 'ADD_COUNTER', cardId, counterType, amount: action.amount || 1 }, 'ai');
      const counterAmount = replaced.amount;
      let counteredName = cardId;
      updated[counterFieldKey] = (updated[counterFieldKey] || []).map(c => {
        if (c.instanceId === cardId) {
          counteredName = c.name;
          const counters = { ...normalizeCounters(c) };
          counters[counterType] = (counters[counterType] || 0) + counterAmount;
          return { ...c, counters };
        }
        return c;
      });
      logs.push(...replacementNotes);
      logs.push(`AI adds ${counterAmount} ${counterType} counter(s) to "${counteredName}".`);
      break;
    }

    // 0.3.0 R3: the AI can finally use its own board. The ability is
    // re-derived from the card here too — the action carries only an id.
    case 'ACTIVATE_ABILITY': {
      const activationStart={...updated},activationLogs=[...logs];
      const found = activationSource(updated, 'ai', action.cardId);
      const source = found?.card;
      if (!source) break;
      if (activationRestrictionError(source, computeStatics(updated))) break;
      const abilities = manuallyActivatedAbilities(source, found.zone, computeStatics(updated));
      let ability = abilities.find(a => a.id === action.abilityId) ||
        (abilities.length === 1 && (found.zone !== 'graveyard' || !action.abilityId) &&
          (!action.abilityId || !/\bClass\b/i.test(source.typeLine||'')&&!/#(?:equipGrant|granted|attached)\./.test(String(action.abilityId))) ? abilities[0] : null);
      if (!ability) break;
      // EDHREC cluster 528 — Kozilek's X is its target spell's mana value,
      // bound into the discard before the cost is chosen (CR 602.2b) and
      // stamped on the stack item below.
      let discardX = null;
      if (discardBoundX(ability)) {
        const aimed = (updated.stack || []).find(item => item.instanceId === action.targetCardId);
        if (!aimed) break;
        discardX = spellManaValue(aimed.card);
        ability = bindDiscardX(ability, discardX);
      }
      if(!sandboxMode&&ability.kind==='loyalty'&&!canActivateLoyalty(source,updated).ok)break;
      if (!sandboxMode && ability.timing === 'sorcery' && !canActivateSorcerySpeed(updated, 'ai').ok) break;
      if(counterManaShape(ability)){
        const pending=requestCounterMana(updated,source,ability,'ai'),req=pending.pendingManaAllocation;
        if(!req)break;
        const amount=action.xValue??req.amount;
        if(!Number.isSafeInteger(amount)||amount<0||amount>req.amount)break;
        // EDHREC cluster 554 — a storage land's mana is its printed colours only.
        const palette=req.allowedColors||['W','U','B','R','G'],preferred=preferredManaColor(updated,'ai');
        const colors=action.manaColors??(palette.includes(preferred)?preferred:palette[0]).repeat(amount);
        const symbols=Array.isArray(colors)?colors:String(colors).split('');
        if(symbols.length!==amount||symbols.some(c=>!palette.includes(c)))break;
        const mana=symbols.reduce((out,color)=>({...out,[color]:(out[color]||0)+1}),{});
        const next=allocateMana(pending,mana,{tokensData});
        if(next.pendingManaAllocation)break;
        updated={...next,logHistory:[]};logs.splice(0,logs.length,...next.logHistory);break;
      }
      const seqSpecs=sequencedTargetSpecs(ability);
      if(seqSpecs && (!Array.isArray(action.targetCardIds) || action.targetCardIds.length!==seqSpecs.length ||
        new Set(action.targetCardIds).size!==action.targetCardIds.length ||
        !action.targetCardIds.every((id,i)=>sequencedTargetLegal(updated,seqSpecs[i],id,source,'ai'))))break;
      if(ability.keyword==='equip'){
        const reason=equipActivationError(updated,source,'ai',action.targetCardId,{ignoreTiming:sandboxMode,ability});
        if(reason){logs.push(`[Validator] Blocked AI equip: ${reason}`);break;}
      }
      if(ability.keyword==='fortify'){
        const reason=fortifyActivationError(updated,source,'ai',action.targetCardId,{ignoreTiming:sandboxMode,ability});
        if(reason){logs.push(`[Validator] Blocked AI fortify: ${reason}`);break;}
      }
      const optionalSpec=triggerTargetSpec(ability, source);
      // EDHREC cluster 108 — several targets of one spec (The Earth Crystal):
      // the list is checked as a whole — its size within the printed range,
      // distinct, each a legal choice — and stamped on the item below.
      if(optionalSpec?.max>1){
        const ids=Array.isArray(action.targetCardIds)&&action.targetCardIds.length?action.targetCardIds:(action.targetCardId?[action.targetCardId]:[]);
        if(ids.length<(optionalSpec.min??1)||ids.length>optionalSpec.max||new Set(ids).size!==ids.length||
          !ids.every(id=>zoneTargetLegal(updated,{...optionalSpec,sourceCard:source},'ai',id))){logs.push(`[Validator] Blocked AI activation of "${source.name}": choose ${optionalSpec.hint}.`);break;}
        action={...action,targetCardIds:ids,targetCardId:action.targetCardId||ids[0]||null};
      } else {
      if(optionalSpec?.ownSideOnly && action.targetCardId &&
        (!optionalSpec.zone || optionalSpec.zone==='battlefield') && findPermanent(updated,action.targetCardId)?.seat!=='ai')break;
      if(optionalSpec && (!optionalSpec.zone || optionalSpec.zone==='battlefield') &&
        (optionalSpec.min!==0 || action.targetCardId) &&
        !zoneTargetLegal(updated,{...optionalSpec,zone:'battlefield',sourceCard:source},'ai',action.targetCardId))break;
      if(['damageTargets','stack'].includes(optionalSpec?.zone)&&!zoneTargetLegal(updated,{...optionalSpec,sourceCard:source},'ai',action.targetCardId))break;
      if (optionalSpec?.min===0 && action.targetCardId &&
          !zoneTargetLegal(updated,{...optionalSpec,sourceCard:source},'ai',action.targetCardId)) break;
      // CR 602.2b — a target it needs has to be there, and one that was named has to be legal.
      if (optionalSpec?.printed && ['graveyard','players'].includes(optionalSpec.zone) && (action.targetCardId ? !zoneTargetLegal(updated,{...optionalSpec,sourceCard:source},'ai',action.targetCardId)
        : optionalSpec.min!==0 && !optionalSpec.optional && !zoneTargetCandidates(updated,{...optionalSpec,sourceCard:source},'ai').length)) { logs.push(`[Validator] Blocked AI activation of "${source.name}": no legal ${optionalSpec.hint}.`); break; }
      }
      if (!sandboxMode && !validateCosts(ability, source, updated, 'ai', { manaSolvable: true }).ok) break;
      let producedMana = null, producedRestriction = null;
      const allocation=allocatedManaShape(ability);
      if (ability.kind === 'mana') {
        if (!validateCosts(ability, source, updated, 'ai', { manaSolvable: true }).ok) break;
        if(allocation)producedMana={};
        else {
        const choices = manaAbilityChoices(ability,{source,state:updated,side:'ai',chosen:autoCostChoices(updated,ability,source,'ai',action.costChoices||{})});
        const requested = Array.isArray(action.manaColors) ? action.manaColors.join('') : action.manaColors;
        const key = requested ? String(requested).toUpperCase().split('').sort((a, b) => MANA_COLORS.indexOf(a) - MANA_COLORS.indexOf(b)).join('') : null;
        const preferred = preferredManaColor(updated, 'ai');
        const choice = key ? choices.find(c => c.key === key) : choices.find(c => c.mana[preferred]) || choices[0];
        if (!choice) break;
        producedMana = choice.mana;
        producedRestriction = choice.restriction;
        }
      }

      // Mana, solved for real against untapped sources (the model's
      // claim is ignored), exactly as CAST_SPELL does.
      const zoneSpec=graveyardTargetSpec(ability)||playerMillTargetSpec(ability)||playerBoardPumpSpec(ability)||drawAfterTargetSpec(ability);
      if(zoneSpec&&!zoneTargetLegal(updated,zoneSpec,'ai',action.targetCardId)) break;
      // EDHREC cluster 359 — a cost that reads the target (Dragonfire Blade's equip).
      // EDHREC cluster 540 — and an equip under a discount for one creature (Strong Back).
      const abilityCost = manaCostOf(ability, updated, 'ai', ability.activationReduction?.per === 'targetColors' || (ability.keyword === 'equip' && equipCostReadsTarget(updated, 'ai'))
        ? findPermanent(updated, action.targetCardId)?.card : null);
      let abilityPayment;
      let abilityChoices = autoCostChoices(updated, ability, source, 'ai', action.costChoices || {});
      // "Sacrifice X Treasures" for the X the seat named, and the target that X allows (CR 601.2b, 601.2c).
      if (!action.costChoices && action.xValue) abilityChoices = costChoicesForX(ability, source, abilityChoices, Number(action.xValue)) || abilityChoices;
      { const paidX = countedCostX(ability, source, abilityChoices);
        if (paidX !== null && abilityXAimProblem(updated, ability, source, 'ai', action.targetCardId, paidX)) {
          logs.push(`[Validator] Blocked AI activating "${source.name}": X is ${paidX}, and its target must fit it.`);
          break;
        } }
      if (!validExileCostChoices(updated, ability, source, 'ai', abilityChoices)) {
        logs.push(`[Validator] Blocked AI activating "${source.name}": no legal graveyard card to exile.`);
        break;
      }
      // 0.8.4 S16 — an {X} bound to the target's mana value (The Mycosynth
      // Gardens) is charged from the named target, the same way the player's
      // activation charges it; the number rides the stack item as `xValue`.
      // An unbound {X} keeps the standing X = 0.
      // EDHREC cluster 556 — "Pay X {E}" pays the X the seat named, which its energy must cover.
      const energyX = energyXAtom(ability) ? Math.max(0, parseInt(action.xValue, 10) || 0) : null;
      if (energyX !== null && !validateCosts(ability, source, updated, 'ai', { energyX }).ok) {
        logs.push(`[Validator] Blocked AI activating "${source.name}": X is ${energyX} and it has ${playerCountersOf(updated, 'ai').energy || 0} {E}.`);
        break;
      }
      let abilityX = abilityCost?.x>0 ? action.xValue??0 : 0;
      if(!Number.isSafeInteger(abilityX)||abilityX<0)break;
      if (abilityCost?.x > 0 && hasExileBoundX(ability)) {
        abilityX = exileCostX(updated, ability, source, 'ai', abilityChoices);
        if (abilityX === null) break;
      }
      if (abilityCost?.x > 0 && xBoundToTargetMv(ability)) {
        // EDHREC cluster 533 — or a card in a graveyard (Lazotep Quarry).
        const boundX = xOfBoundTarget(updated, ability, action.targetCardId);
        if (boundX === null) {
          logs.push(`[Validator] Blocked AI activating "${source.name}": its X is the target's mana value and no target was named.`);
          break;
        }
        abilityX = boundX;
      }
      if (abilityCost && !sandboxMode) {
        abilityPayment = solveManaPayment(abilityCost, updated.aiManaPool,
          manaSourcesFor(updated.aiBattlefield, ability, source), abilityX, {
          battlefield: updated.aiBattlefield,
          abilitySource: source, ability,
          ...activationLifePaymentContext(updated,'ai',ability),
          opponentBattlefields: opponentBoards(updated),
          commanderIdentity: commanderIdentity(updated.aiCommandZone),
          staticsMap: computeStatics(updated),
          allowTokenSelfSac: true   // 0.7.3 S5 — second pass only, like the player
        });
        if (!abilityPayment.ok) {
          logs.push(`[Validator] Blocked AI activating "${source.name}": ${abilityPayment.reason}`);
          break;
        }
        updated.aiBattlefield = applyManaTapPlan(updated.aiBattlefield,abilityPayment.tapPlan);
        const newPool = payManaPool(updated.aiManaPool, abilityPayment);
        updated.aiManaPool = newPool;
        if (abilityPayment.tapPlan.length > 0) {
          logs.push(`[Mana] AI ${abilityPayment.tapPlan.some(t => t.noTap) ? 'uses' : 'taps'} ${abilityPayment.tapPlan.map(t => `"${t.name}"`).join(', ')} to pay ${formatManaCost(abilityCost)}${abilityCost.x ? ` (X=${abilityX})` : ''}.`);
        }
        updated = applyTapPlanSacrifices({ ...updated, logHistory: [] }, abilityPayment.tapPlan, 'ai', { tokensData, lifePaid: abilityPayment.lifePaid, deferTappedTriggers:true });
        logs.push(...updated.logHistory);
        updated.logHistory = state.logHistory;
      }

      // EDHREC cluster 545 — craft's materials are read again once the mana
      // is paid: a Treasure sacrificed for it is no material, and with none
      // left to exile the activation is taken back whole.
      if (ability.keyword === 'craft') {
        abilityChoices = autoCostChoices(updated, ability, source, 'ai', abilityChoices);
        if (!validExileCostChoices(updated, ability, source, 'ai', abilityChoices)) {
          updated = activationStart;
          logs.splice(0, logs.length, ...activationLogs, `[Validator] Blocked AI crafting "${source.name}": its mana payment took the materials.`);
          break;
        }
      }
      // EDHREC cluster 229 — an X loyalty cost removes the X the seat named (validated ≤ loyalty).
      const loyaltyX = loyaltyXAtom(ability) ? Math.max(0, parseInt(action.xValue, 10) || 0) : null;
      const abilityPaid = payNonManaCosts(updated, ability, source, 'ai', loyaltyX === null ? energyX === null ? abilityChoices : { ...abilityChoices, energyX } : { ...abilityChoices, loyaltyX });
      updated = abilityPaid.state;
      abilityPaid.logs.forEach(l => logs.push(l));

      // Spend the walker's once-per-turn activation (0.3.0 R5)
      if (ability.kind === 'loyalty') {
        updated.aiBattlefield = (updated.aiBattlefield || []).map(c =>
          c.instanceId === source.instanceId ? markLoyaltyActivated(c) : c);
        // EDHREC cluster 284 — and the seat's count for the turn (The Chain Veil).
        updated = recordLoyaltyActivation(updated, 'ai');
      }

      if (producedMana) {
        // Mana abilities resolve immediately after their costs, without the stack.
      } else {
        updated.stack = [...(updated.stack || []), {
          instanceId: generateInstanceId('ability'),
          card: {
            name: `${source.name} Ability`,
            typeLine: 'Activated Ability',
            manaCost: '',
            cmc: 0,
            rulesText: ability.effectText || ability.raw,
            instanceId: `${source.instanceId}_ability_${ability.id}`,
            isAbility: true,
            originalCard: source,
            ability
          },
          controller: 'ai',
          // 0.6.4 J3b — same stamp as the player's path in Tabletop, and it has
          // to be BOTH: an ability whose amount comes from its cost must work
          // for whichever side activated it, or the rule binds one side only.
          costPaid: abilityPaid.paid,
          ...(ability.keyword==='equip'||ability.keyword==='fortify'?{equipTargetEnteredAt:findPermanent(updated,action.targetCardId)?.card.enteredAt??null}:{}),
          // EDHREC cluster 512 — and Secret Tunnel's pair, each followed by its entry.
          ...(ability.effects?.some(e=>e.kind==='moveCounter'||e.sharedCreatureType) && Array.isArray(action.targetCardIds)
            ? {fixedTargetRefs:action.targetCardIds.map(cardId=>({cardId,enteredAt:findPermanent(updated,cardId)?.card.enteredAt??null}))}:{}),
          targetCardId: action.targetCardId || null,
          ...(ability.effects?.some(e=>['targetGrant','targetTypeGrant','targetAnimation','combatShield','fight'].includes(e.kind)) && action.targetCardId
            ? {targetEnteredAt:findPermanent(updated,action.targetCardId)?.card.enteredAt??null} : {}),
          ...(optionalSpec?.zone==='damageTargets'?{announcedDamageTarget:true}:{}),
          // 0.8.5 S19 — every target of a sequenced session (Oko's −5), in
          // spec order, as the validator accepted them.
          ...(Array.isArray(action.targetCardIds) && action.targetCardIds.length > 0
            ? { targetCardIds: action.targetCardIds } : {}),
          // 0.8.4 S16 — the X charged, for an effect that reads it back.
          ...(abilityCost?.x > 0 ? { xValue: abilityX } : {}),
          ...(loyaltyX !== null ? { xValue: loyaltyX } : {}),
          ...(energyX !== null ? { xValue: energyX } : {}),
          ...(discardX !== null ? { xValue: discardX } : {}),
          countered: false,
          isAbility: true
        }];
        const remembered=rememberAbilityGraveyardTarget(updated,updated.stack.at(-1));
        updated={...remembered.state,stack:[...updated.stack.slice(0,-1),remembered.item]};
        // 0.4.0 W3 / CR 117.3c — same reset as the player's activation path.
        // An ability is not "cast", so it never reaches pushSpellToStack.
        updated = afterStackPush(updated, 'ai');
        shouldPause = true;
      }
      logs.push(`AI activates "${source.name}" — ${describeCost(ability) || 'no cost'}: ${ability.effectText || ability.raw}`);

      if (abilityPaid.mutations.length > 0 || producedMana || ability.kind==='loyalty') {
        // 0.6.4 J3b2 — NO `resolvingCard`; see the note on the player's path in
        // Tabletop. A cost is being PAID, nothing is resolving, and passing the
        // source made applyMutations' resolving-spell fallback put the source
        // permanent onto the battlefield a SECOND time. 0.4.2 Y1b fixed the
        // mana-ability sibling and left this one.
        updated = applyMutations({ ...updated, logHistory: logs.splice(0, logs.length) },
          [...abilityPaid.mutations, ...(producedMana ? [{ type: 'ADD_MANA', controller: 'ai', mana: producedMana, ...(ability.effects?.some(e => e.spellHaste) ? { spellHaste: true } : {}),
            ...(manaAbilityRider(ability, source) ? { spentRider: manaAbilityRider(ability, source), riderSource: source.name } : {}), ...(producedRestriction?{restriction:producedRestriction}:{}) },
            ...manaAbilityRiderMutations(ability,source,'ai',updated)] : [])], 'ai', { tokensData, deferStateBasedActions:!producedMana, deferTappedTriggers:!producedMana,
            deferTriggerAnnouncement:!producedMana||!!updated.pendingTappedTriggers?.length });
        logs.push(...updated.logHistory);
        updated.logHistory = [];
      }
      if(!producedMana){
        const item=updated.stack.findLast(i=>i.card?.originalCard?.instanceId===source.instanceId&&i.card.ability?.id===ability.id&&!i.isCopy);
        updated=applyMutations(emitActivatedAbility({...updated,logHistory:[]},item),[],'ai',{tokensData,deferTriggerAnnouncement:true});
        updated=orderNewControllerTriggers(orderSimultaneousTriggers(updated,state.stack),state.stack);
        logs.push(...updated.logHistory);updated.logHistory=[];
      }
      if(allocation){
        const pending=requestAllocatedMana(updated,source,ability,'ai'),req=pending.pendingManaAllocation,amount=req?.amount||0;
        const symbols=action.manaColors===undefined?null:Array.isArray(action.manaColors)?action.manaColors:String(action.manaColors).split('');
        const mana=action.manaAllocation??(symbols?symbols.reduce((out,c)=>({...out,[c]:(out[c]||0)+1}),{}):automaticManaAllocation(pending,'ai',amount));
        if(action.manaAllocation!==undefined&&symbols || !validManaAllocation(amount,mana)){updated=activationStart;logs.splice(0,logs.length,...activationLogs);break;}
        updated=amount?allocateMana(pending,mana,{tokensData}):pending;
        logs.push(...updated.logHistory);updated.logHistory=[];
      }
      break;
    }

    // 0.7.19 — cycling / typecycling from HAND. Mirrors ACTIVATE_ABILITY above
    // step for step; the only differences are the zone the source is looked up
    // in and the cycle event emitted at the end.
    case 'CYCLE_CARD': {
      // Re-read from the LIVE hand, not the state the proposal was made
      // against: this is the first action that moves a card out of aiHand
      // outside CAST_SPELL, and a stale-state proposal is the known LLM
      // failure. The validator asked the same question; this asks it again at
      // the moment of payment, which is where it actually binds.
      // EDHREC cluster 124 — commander ninjutsu is activated from the
      // command zone as well as the hand.
      const handSource = (updated.aiHand || []).find(c => c.instanceId === action.cardId);
      const source = handSource || commandersInZone(updated.aiCommandZone).map(e => e.commander)
        .find(c => c.instanceId === action.cardId && handActivatableAbilities(c).some(a => a.commanderNinjutsu));
      if (!source) break;
      const abilities = handActivatableAbilities(source).filter(a => handSource || a.commanderNinjutsu);
      const ability = abilities.find(a => a.id === action.abilityId) ||
        (abilities.length === 1 ? abilities[0] : null);
      if (!ability) break;
      if(!sandboxMode&&ability.timing==='sorcery'&&!canActivateSorcerySpeed(updated,'ai').ok)break;
      if (!validateCosts(ability, source, updated, 'ai').ok) break;
      // EDHREC cluster 554 — a forecast that targets is not put on the stack aimed at nothing.
      if (ability.keyword === 'forecast' && triggerTargetSpec(ability, source) && !action.targetCardId) {
        logs.push(`[Validator] Blocked AI forecast "${source.name}": its ability needs a target.`);
        break;
      }

      // Mana, solved for real against untapped sources, exactly as
      // ACTIVATE_ABILITY does. The model's claim is ignored.
      // EDHREC — Channel's legendary discount, read off the live board.
      const cycleCost = manaCostOf(ability, updated, 'ai');
      // An {X} in it is the X the seat named (CR 601.2b).
      const cycleX = cycleCost?.x > 0 ? Math.max(0, parseInt(action.xValue, 10) || 0) : null;
      const cycleTargets = graveyardXAim(updated, ability, 'ai', action, cycleX);
      const cycleAim = graveyardXProblem(updated, ability, 'ai', cycleTargets, cycleX);
      if (cycleAim) { logs.push(`[Validator] Blocked AI channel "${source.name}": ${cycleAim}.`); break; }
      if (cycleCost && !sandboxMode) {
        const cyclePayment = solveManaPayment(cycleCost, updated.aiManaPool,
          manaSourcesFor(updated.aiBattlefield, ability, source), cycleX ?? 0, {
            battlefield: updated.aiBattlefield,
            abilitySource: source, ability,
            opponentBattlefields: opponentBoards(updated),
            commanderIdentity: commanderIdentity(updated.aiCommandZone),
            staticsMap: computeStatics(updated),
            allowTokenSelfSac: true
          });
        if (!cyclePayment.ok) {
          logs.push(`[Validator] Blocked AI cycling "${source.name}": ${cyclePayment.reason}`);
          break;
        }
        updated.aiBattlefield = applyManaTapPlan(updated.aiBattlefield,cyclePayment.tapPlan);
        const newPool = payManaPool(updated.aiManaPool, cyclePayment);
        updated.aiManaPool = newPool;
        if (cyclePayment.tapPlan.length > 0) {
          logs.push(`[Mana] AI ${cyclePayment.tapPlan.some(t => t.noTap) ? 'uses' : 'taps'} ${cyclePayment.tapPlan.map(t => `"${t.name}"`).join(', ')} to pay ${formatManaCost(cycleCost)}.`);
        }
        updated = applyTapPlanSacrifices({ ...updated, logHistory: [] }, cyclePayment.tapPlan, 'ai', { tokensData, lifePaid: cyclePayment.lifePaid, deferTappedTriggers:true });
        logs.push(...updated.logHistory);
        updated.logHistory = state.logHistory;
      }

      // The discard-self cost. `payNonManaCosts` returns it as a MOVE_CARD, so
      // the card reaches the graveyard through the one applier and a discard
      // watcher (Nath, Wharf Infiltrator) actually sees it.
      // EDHREC cluster 124 — ninjutsu's returned attacker, when the action names one.
      const cyclePaid = payNonManaCosts(updated, ability, source, 'ai',
        autoCostChoices(updated, ability, source, 'ai', action.returnCardId ? { 0: [action.returnCardId] } : {}));
      updated = cyclePaid.state;
      cyclePaid.logs.forEach(l => logs.push(l));

      updated.stack = [...(updated.stack || []), {
        instanceId: generateInstanceId('ability'),
        card: {
          name: `${source.name} Ability`,
          typeLine: 'Activated Ability',
          manaCost: '',
          cmc: 0,
          rulesText: ability.effectText || ability.raw,
          instanceId: `${source.instanceId}_ability_${ability.id}`,
          isAbility: true,
          originalCard: source,
          ability
        },
        controller: 'ai',
        costPaid: cyclePaid.paid,
        // EDHREC — a Channel ability targets (Boseiju, Otawara); the validator
        // has checked the id against the ability's spec.
        targetCardId: action.targetCardId || cycleTargets?.[0] || null,
        // Chosen as it is activated, not again as it resolves (CR 602.2b; Twinshot Sniper).
        ...(action.targetCardId && triggerTargetSpec(ability, source)?.zone === 'damageTargets' ? { announcedDamageTarget: true } : {}),
        ...(cycleX !== null ? { xValue: cycleX, ...(Array.isArray(cycleTargets) ? { targetCardIds: cycleTargets } : {}) } : {}),
        countered: false,
        isAbility: true
      }];
      // A graveyard card it aims at is followed as the same card (Colossal Skyturtle).
      { const remembered = rememberAbilityGraveyardTarget(updated, updated.stack.at(-1));
        updated = { ...remembered.state, stack: [...remembered.state.stack.slice(0, -1), remembered.item] }; }
      updated = afterStackPush(updated, 'ai');
      logs.push(`AI ${ability.keyword === 'transmute' ? 'transmutes' : ability.keyword === 'channel' ? 'channels' : ability.keyword === 'ninjutsu' ? 'activates ninjutsu of' : ability.keyword === 'forecast' ? 'forecasts with' : 'cycles'} "${source.name}" — ${describeCost(ability) || 'no cost'}: ${ability.effectText || ability.raw}`);

      if (cyclePaid.mutations.length > 0) {
        // 0.6.4 J3b2 — NO `resolvingCard`; a cost is being PAID, nothing is
        // resolving. See the note on ACTIVATE_ABILITY above.
        updated = applyMutations({ ...updated, logHistory: logs.splice(0, logs.length) },
          cyclePaid.mutations, 'ai', { tokensData });
        logs.push(...updated.logHistory);
        updated.logHistory = [];
      }

      // The cycle event, AFTER the discard has been applied — the card is in
      // the graveyard when its own trigger reads it, exactly as on the player's
      // path in Tabletop.
      // EDHREC cluster 355 — a hand activation is an activation too (Satoru
      // Umezawa's ninjutsu watch; Rings of Brighthearth), as on the player's path.
      {
        const item=updated.stack.findLast(i=>i.card?.originalCard?.instanceId===source.instanceId&&i.card.ability?.id===ability.id&&!i.isCopy);
        updated=applyMutations(emitActivatedAbility({...updated,logHistory:[]},item),[],'ai',{tokensData,deferTriggerAnnouncement:true});
        updated=orderSimultaneousTriggers(updated,state.stack);
        logs.push(...updated.logHistory);updated.logHistory=[];
      }
      if(['cycling','landcycling'].includes(ability.keyword)){
        const ev = emitEvent({ ...updated, logHistory: [] },
          { type: 'cycle', controller: 'ai', subject: source }, { tokensData });
        updated = ev.state;
        logs.push(...updated.logHistory);
        updated.logHistory = [];
      }
      break;
    }

    case 'MOVE_ZONE': {
      const cardId = action.cardId;
      const from = action.from || 'hand';
      const to = action.to || 'graveyard';

      // The AI's own zones, through the seat vocabulary (3B).
      const fromKey = MOVE_ZONE_SUFFIX[from] ? zoneKey('ai', MOVE_ZONE_SUFFIX[from]) : null;
      const cardObj = fromKey ? updated[fromKey]?.find(c => c.instanceId === cardId) : null;
      const cardName = cardObj ? `"${cardObj.name}"` : 'a card';

      updated = moveCardBetweenZones(updated, cardId, from, to, 'ai');
      logs.push(`AI moves ${cardName} from ${from.toUpperCase()} to ${to.toUpperCase()}.`);
      break;
    }

    default:
      console.warn('Unrecognized AI action type:', action.type);
  }

  // 0.6.8 N1 — the funnel owns its own invariant.
  //
  // This function's contract, stated above since it was written: "shouldPause
  // means the action put something on the stack, so the queue has to wait for it
  // to resolve before the next action runs." That was maintained BY HAND at two
  // branches — CAST_SPELL and ACTIVATE_ABILITY — and every other action that can
  // stack something quietly violated it.
  //
  // PLAY_LAND is the one that showed. It routes through `enterBattlefield`, which
  // fires ETB and LANDFALL, and a landfall trigger goes on the STACK: measured,
  // Lotus Cobra returns `fired=[] stacked=["Lotus Cobra"]` and the mana pool is
  // untouched at that moment. Without a pause the queue ran straight on, so the
  // AI tapped lands and paid for spells while its own mana trigger sat
  // unresolved — the mana arrived after everything was already paid for, and
  // emptied at end of phase. From the table that looks exactly like an AI too
  // stupid to sequence its Lotus Cobra.
  //
  // Asked of the STACK rather than added to a third branch, because "which
  // actions can stack something" is not a list anyone can keep correct —
  // DECLARE_ATTACK fires attack triggers too, and the next action added would
  // have had the same hole. Explicit branches still win: `||` only ever adds a
  // pause, never removes one.
  const stackGrew = (updated.stack || []).length > (state.stack || []).length;
  // 0.51.0 — fix pass 2: this action's refusal lines leave the log for
  // `notes` (above `PRIVATE_REFUSAL_RE`); every other line stays where it was.
  const base = (state.logHistory || []).length;
  const notes = logs.slice(base).filter(isPrivateRefusalLine);
  const publicLogs = notes.length > 0 ? [...logs.slice(0, base), ...logs.slice(base).filter(l => !isPrivateRefusalLine(l))] : logs;
  return {
    state: observeTargetEvents({ ...updated, logHistory: publicLogs }),
    shouldPause: shouldPause || stackGrew,
    toasts,
    notes
  };
};
