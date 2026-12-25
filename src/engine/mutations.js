import {selfManaTapToken} from './tappedTriggerShape';
import {KEYWORD_COUNTERS} from './counterKeywords';
import {entryRiotCount,entryChoiceOf,humanEntryChoice} from './riot';
import {printedTribute,tributeChoiceOf,tributeChoices,tributePays} from './tribute';
import {awakenOf,awakenLandNow} from './awaken';
import {mergeOnto,mutateHostNow,mutateOnTop,splitMerged,mergedSplitNote,mergedCardIds,mutateTokenOf} from './mutate';
import {printedCipher,cipherHostCandidates,bestCipherHost,encodeOn} from './cipher';
import {permissionTurn} from './graveyardPermissions';
import {riotChoices,riotAnswerCount,printedUnleash,UNLEASH_CHOICES} from './riotShape';
import {chosenTypeEntryCounterOf} from './counterAnthemShape';
export {chosenTypeEntryCounterOf} from './counterAnthemShape';
import {proliferateCandidates} from './proliferate';
import {timeTravelCandidates, aiTimeTravelDecisions, timeTravelDecisionPlan, expectedTimeTravelRequest, makeSuspendedExileCard} from './timeTravel';
import {expectedBeholdGateRequest, qualityArticleLabel, beholdCandidateZone} from './behold';
import {addPlayerCounter,playerCountersOf,playerCounterChoices,spendEnergy,clearPlayerCounters} from './playerCounters';
import {energyGainedFor} from './energyBonus';
import {transformPermanent,transformFace,canTransform,flipPermanent,flipFace,transformEmblemOf} from './transform';
import {noteCreatureDamage} from './damageLedger';
import {quotedEmblemGrant} from './quotedEmblem';
import { dayboundEntryFace, isDayNightBound, becomeDayNight, becomesDayOnEntry } from './dayNight';
import {clearMovedDepartureLinks} from './departureReturnShape';
import {restoreModalZoneFaces} from './modalFaces';
import {finishDrawAfter} from './drawAfterResolution';
import {beginDrawPutChoice, finishDrawPut} from './drawThenPut';
import { continueDiscardCast } from './freeCastResolution';
import {beginStepPriority} from './priority';
import {graftCount} from './counterGrowthShape';
import {sagaTurn,finalChapter} from './sagaShape';
import {clearMovedSacrificeLinks} from './sacrificeReturnShape';
import {answerAiDrawPark} from './drawResolution';
import {runCleanupStep} from './cleanupStep';
import {activeForPriority} from './priorityCore';
import {isDrawParkKey,isInstructionParkKey} from './resumers';
import { askForPlayer } from './requests';
import {attachDugEquipment,attachOneOf} from './attachMoves';
import {chosenManaOptions,chosenManaPolicy,manaBundleLabel} from './chosenMana';
import {lookData,lookChoice,aiLookOrder,commitLookOrder} from './lookTop';
import {exploreAiOrder} from './explore';
import {clashOpponentOf,clashValueOf,clashKeepsOnTop} from './clash';
import { performFlips, flipLogLine } from './coins';
import {bloodthirstCounters} from './bloodthirst';
import {bolsterCandidates,bestBolsterTarget} from './bolster';
import {JACE_TOKEN,empowerCandidates,bestEmpowerTarget} from './empower';
import {hasParadigm,exileForParadigm} from './paradigm';
import { hasHaunt, makeHauntExileTrigger } from './haunt';
import { hasEpic, recordEpicSpell } from './epic';
import './lookResolution';
import './libraryDigResolution';
import {digLookedIds,digStillLooked,digCardMatches,nextDigStage,digPolicy,digRequest,validDigSpec} from './libraryDig';
import {consumeDrawEvents} from './events';
import {updateCommander, commanderEntry, commandersInZone} from './commandZone';
import { commanderDestination, commanderHomeLine, markCommanderHome } from './commanderHome';
import {resolveEquipAttachment, attachEquipment, detachEquipment, canAttachEquipment} from './equipment';
import {resolveFortifyAttachment} from './fortify';
import {beginTokenCreation} from './tokenEntry';
import {resumeEntryTransaction} from './entryTransactions';
import { updateCityBlessing } from './ascend';
import { updateEnduringStory } from './storied';
import {validAttackingDefender} from './attackingTokens';
import {attemptUntap,collectUntapTriggers} from './untap';
import {neverUntaps} from './hostLocks';
import {addControlEffect,joinsControlOrder,underControlEffect,withPostControlGrants} from './linkedControl';
import {stackPendingUntapTriggers,stackPendingTappedTriggers} from './events';
import {collectTappedTriggers,tappedTriggerRecords,queueTappedTriggers,rememberTappedSource,manaByCardIdFromPlan} from './tappedTriggers';
import {rememberCopiedStackItem} from './stackCopies';
import {classLevelOf,isClass,migrateClassLevels} from './classLevels';
import { putTypeMatches } from './handPuts';
// Pure mutation engine: the ONE place game state changes in response to
// resolved effects — scripted registry entries, trigger registry emissions,
// and validated LLM-enactor output all funnel through applyMutations.
//
// Everything here is (state, ..., ctx) → newState. ctx carries the bits that
// used to be React closures: { tokensData, resolvingCard }.

import { drawCards, shuffle, generateInstanceId } from '../services/gameEngine';
import { finishDrawReturn } from './sylvanLibrary';
import { matchesCounterFilter } from './counterTargets';
import { cardColors, COLOR_LETTERS } from './colors';
import { spellManaValue } from './delayedMana';
import { isOfCreatureType } from './returnedCreature';
import { GRAVEYARD_CARD_LISTENER } from './graveyardCardTriggers';
import { casualtyRecord, casualtiesFor } from './lastKnown';
import { scheduleUpkeepDraw } from './delayedDraw';
import {scheduleUpkeepPayment} from './upkeepPayments';
import { exileForRebound } from './rebound';
import {hasSuspend,suspendTrigger} from './suspend';
import {observeGraveyardArrivals} from './graveyardArrivals';
import {setGraveyardReplacementApplier} from './graveyardReplacement';
import { escapeCostOf, impendingOf, kickerChoiceOf, kickedEntryRead, manaLineRiderMutations, manaLineRiderServed } from './abilities';
import { manaRiderText } from './manaLine';
import { hasKeywordWithStatics, normalizeCounters, isOffspring } from '../services/rules';
import { computeStatics, effectiveStats, hasLostAllAbilities, opponentEntersTappedSource, opponentLandEntersTappedSource, landsEnterUntappedSource, graveyardLibraryEntryLock } from './statics';
import {enteringCreatureTypeLine} from './continuousTypes';
import { lifeGainBlockers, replaceLifeGain, replaceLifeLoss, cantGainLife, floorDamageLoss } from './lifeGain';
import { creatureCardHasType, creatureTypeNames } from './creatureTypeEffects';
import { evaluateLandEntry } from './landEntry';
import { emitEvent, emitPermanentLeft, orderSimultaneousTriggers, emitSpellCopy, reflexiveStackItem, emitDiscardBatch, emitDayNight, transformHeard, asOneDeparture } from './events';
import { entryBatchItem, entryBatchListened } from './battlefieldBatch';
import { interveningConditionHolds } from './abilityTriggers';
import { stackRadTrigger, radCountersOf } from './radCounters';
import { cantBeSacrificed } from './selfRestrictions';
import { spellCantBeCountered } from './uncounterable';
import {orderNewControllerTriggers} from './triggerOrder';
import { aimAfterSpell } from './zoneTargets';
import { runStateBasedActions } from './sba';
import { imprintHandKey } from './imprint';
// 2D — "you win the game" / "loses the game" at a table of N seats (the
// import is reachable through sba.js already; the cycle is function-body only).
import { resolveGameEffect } from './elimination';
import { withStartingLoyalty, damagePlaneswalker, isPlaneswalker, loyaltyOf, grantVeilActivations } from './planeswalkers';
import { withStartingDefense, damageBattle, isBattle, defenseOf, protectorCandidates } from './battles';
import { emitDamageEvents } from './damageEvents';
import {activeDamageGrants} from './grantedTriggers';
import { ownerOf } from './ownership';
import { untilLeavesDue } from './linkedExile';
import { releaseFormerObject } from './formerObject';
import { meetsDiscardUnless, discardUnlessLabel } from './discardUnless';
import { preventionRewardMutations, preventedEventsOf, consumedShieldsOf, spendShields } from './preventionRewards';
import { shieldNames } from './shieldShape';
import { isRoom, roomOnEntry, lockedDoors, unlockedDoors, doorFace, roomWithDoors } from './rooms';
import { printedExileSelfCast } from './graveyardCasting';
// Four-seat series, step 1A — every zone is reached through the seat
// vocabulary: `zoneKey(seat, Suffix)` for a key, `allOf` for "every
// battlefield", `seatsOf` for "each player", `asSeat(token, bias)` to read a
// side argument with the bias each site always had (the zone helpers this
// replaced read anything that was not 'player' as the AI's), `seatIsAi` /
// `seatIsHuman` for "who decides" (PROJECT_STATE §2aj rule 1 — never
// `=== 'player'`), `labelFor` for the log token (the same string).
import { seatsOf, seatIsAi, seatIsHuman, asSeat, isSeatId, zoneKey, parseZoneKey, allOf, findPermanent, labelFor, opponentsOf, isEliminated, liveSeats, staleAnswerReason, apnapOrder } from './seats';
import { hiddenAwayCard, hiddenCardsOf } from './hideaway';
import { shedOrder } from './shedOrder';
// Wave-3 3E (§9.3, §0.4 M18) — "the opponent" here is a SET (`opponentsOf`:
// proliferate's "their" permanents, a wipe's `'opponents'`) or a CHOICE:
// `chooseOpponent` for an AI seat, a `choosePlayer` request parked in
// `pendingPlayerChoice` for the human and answered through `resumeRequest`
// — the `CHOOSE_PLAYER` pseudo-mutation the compiler emits (3D) and Forbidden
// Orchard's payment-time Spirit both ride it.
import { chooseOpponent } from './threat';
import { registerResumer, resumerFor } from './resumers';
// The pure two-seat helper, kept only as the fallback of the two "the one
// opponent" rows below until wave 3 replaces them with a chooser.
import { isAura, canEnchant, canEnchantPlayer, BECOMES_AURA } from './auras';
import {auraEntryPlan,auraEntryHostRefs,auraAttachmentFromFields,sameAuraAttachment,defaultAuraAttachment} from './auraEntry';
import { canTarget } from './targeting';
import { canRegenerate, regenerateCard } from './regeneration';
import { shieldCountersOn, spendShieldCounter, oneShieldCounterEach } from './shieldCounters';
import { umbraArmorFor, umbraSaved } from './umbraArmor';
import { endBestow } from './bestow';
import {deathDestination,deathExileCard} from './deathDestination';
import { tokenCopySpec, addTypesToLine } from './tokens';
import { compileAbilities, parseTokenSpec, cloneShapeOf, evaluateCondition, conditionDescription, matchesSearchFilter, resolveXAmount, parseXDescriptor, toCount, toMutations, GRANTABLE_KEYWORDS, modalMutations, sacrificePool } from './abilities';
import { commanderCastCount } from './nextCast';
import { modePickPool, modePickLegal, modePickPolicy, modePickNone, modePickPrompt, modeTypePolicy, modeSacrificePolicy } from './modeSteps';
import { policySearchPicks, searchPlacementOf } from './searchPolicy';
import { searchLimitOf, searchableCards, searchLimitLine, searchAgentOf, agentPermission, agentExileLine, agentDeclineLine } from './searchHosers';
import { stripUntilEndOfTurn, TEMPORARY_COPY_PAIRS } from './temporary';
// 0.8.5 S19 — the permanent "loses all abilities and becomes a … creature"
// stamp (Oko's +1) and its restore; imports only seats.js.
import { applyVanillaCreature, applyBecomeTreasure, restorePrinted, withoutCreatureType } from './vanilla';
import { applyEarthbend, restoreEarthbent } from './earthbend';
import { restoreReconfigured } from './reconfigure';
import { devourOf, devourCandidates, aiDevourPick } from './devour';
import { amplifyOf, amplifyCandidates, aiAmplifyPick } from './amplify';
import { AIRBEND_COST } from './castPermissionCost';
import { distinctCardTypes } from './cardTypes';
// 0.7.10 Y4 — a leaf like temporary.js, so the applier's AI half and the
// component's player half share ONE definition of what a pick does.
import { poolFor, rankForAi, pickActionMutations, defaultPickLabel, CHOICE_ACTIONS } from './cardPick';
import { withFirstLoreCounter, withNextLoreCounter, isSaga, loreOf } from './sagas';
import { collectReplacements, replaceMutation, replaceCounterAmount, effectiveTypeLine, entryCounterGrantOf, replaceMillAmount, proliferateTimes, twinningExtraCopies } from './replacements';
// 0.8.4 S18 — a player's protection from everything / a locked life total,
// and phasing's holding zones.
import { isLifeLocked, stampPlayerProtection, playerProtectionFor, protectionLogLine } from './playerProtection';
import { playerCounterLock, permanentCounterLock } from './counterLocks';
import { gainText, restoreGainedText } from './gainedText';
import { kickedEntriesOf, kickedEntryApplies, kickerCostTexts, kickCountOf } from './kicker';
import { webSlingingEntryCounters, isWebSlingingEntryLine } from './webSlinging';
import { phaseOutPermanents, phaseOutAllOf } from './phasing';
// EDHREC cluster 113 — a split card's face leaving the stack is the whole card again.
import { restoreCastFace, isAdventureSpell, isOmenSpell, adventureExileCard, withinManaValueCap, castExileFor } from './castFaces';
import { faceDownObject } from './faceDown';
import { returnsByBuyback } from './buyback';
import { temptRing, RING_ABILITY_TEXT } from './theRing';
import { ringBearerCandidates } from './ringPolicy';
import { asEntersChoice, defaultAsEntersAnswer, withAsEntersChoice, chosenValueOf, creatureTypeOptions, cardNameOptions, queueAsEntersChoices, nextAsEntersChoice, COLORS, CARD_TYPES } from './asEnters';
import { hasDiscardEntry, discardEntryCards, discardEntryAnswer, discardEntryRequest } from './discardEntry';
export { discardEntryShape } from './discardEntry';
import { cardNameChoicesForCard, normalizeCardName } from './cardNames';
import { goadStamp } from './goad';
import { detainStamp } from './detain';
import {nextEffectTimestamp} from './effectTimestamps';
import {entersPrepared,isPrepareCard} from './prepare';
import { becomeMonarch } from './monarch';
import { takeInitiative } from './initiative';
import { ventureStep, ventureQuestion, engineVentureChoice, ventureLimitOf, countVenture } from './venture';
import { leaveGraveyard } from './graveyardObject';
// 0.7.19 — MILL stamps the turn it moved a card, which is the only memory this
// engine has of "put there from their library this turn" (Captain N'ghathrod).
import { turnOrdinal, windowExpiry, endStepKeyOf, phaseTriggerEventFor, phaseTriggerKey, normalizeStep, COMBAT_STEPS } from './phases';
// 0.7.19 — the entry-time roll (Neverwinter Hydra) is a roll like any other and
// must go through the one roll function, so a dice replacement on the same
// battlefield applies to it. engine/dice imports only services/gameEngine.
import { diceEntrySeed, performRoll, rollLogLines } from './dice';
import { applyNthResolutionStamp, nthResolutionLine } from './nthResolution';
import { counted } from './words';

/**
 * Wave-3 3E — the `resumeKey` a parked CHOOSE_PLAYER carries: the APPLIER's
 * own, whose resumer (registered beside the Orchard one at the foot of this
 * file) runs the compiler's resumer for the atom and then applies
 * `payload.rest` itself. Exported for the table and the tests; the
 * compiler's key travels as `payload.innerResumeKey`.
 */
export const CHOOSE_PLAYER_KEY = 'choosePlayerBatch';

export const isPermanentCard = (card) => {
  const typeLower = (card?.typeLine || '').toLowerCase();
  return typeLower.includes('creature') ||
    typeLower.includes('land') ||
    typeLower.includes('artifact') ||
    typeLower.includes('enchantment') ||
    typeLower.includes('planeswalker') ||
    // EDHREC cluster 544 — a battle is a permanent (CR 110.4, 310.2).
    /\bbattle\b/.test(typeLower);
};

/** Every seat's battlefield key, in seat order — the loops that used to spell out the two. */
const battlefieldKeys = (state) => seatsOf(state).map(s => zoneKey(s, 'Battlefield'));
// EDHREC cluster 363 — the piles a clone's pick shows: the graveyards for Echoing Deeps.
const cloneZonesFor = (state, shape) => shape?.scope === 'graveyard' ? seatsOf(state).map(s => zoneKey(s, 'Graveyard')) : battlefieldKeys(state);
/** Every seat's graveyard key, in seat order. */
const graveyardKeys = (state) => seatsOf(state).map(s => zoneKey(s, 'Graveyard'));
/**
 * The seats a `filter.side` names: a seat id, an ARRAY of seat ids, `'all'`
 * (`'both'` kept as the two-seat alias), or nothing — every seat. An unknown
 * token, or a seat that is not at this table, names no seat rather than a
 * key nobody reads.
 */
const seatsNamedBy = (state, side, controller = null) => {
  const seats = seatsOf(state);
  if (side === undefined || side === null || side === 'all' || side === 'both') return [...seats];
  // wave-3 3E — `'opponents'`: every LIVE seat but the batch's controller
  // ("creatures you don't control"); the one other seat at two players.
  if (side === 'opponents') return opponentsOf(state, asSeat(controller, 'player'));
  // Only seats AT THIS TABLE: a seat id with no zones here names nothing,
  // so a wipe never writes a phantom `ai2Battlefield: []` into a two-seat game.
  return (Array.isArray(side) ? side : [side]).map(s => asSeat(s, null)).filter(s => s && seats.includes(s));
};
/**
 * Is this seat at the table? "Any seat id" means any seat AT THIS TABLE: a
 * writer handed a seat with no zones here (an 'ai2' reaching a two-seat
 * game) declines out loud rather than minting a phantom `ai2Life` /
 * `ai2Battlefield` — the shape drift the transposition's structural test
 * exists to catch.
 */
const atTable = (state, seat) => seatsOf(state).includes(seat);

/**
 * Does a stack item satisfy a counterspell's printed restriction? (0.3.3 U3)
 * Filters are the serialisable descriptors abilities.js COUNTER_FILTERS emits:
 *   { any } | { include: [types] } | { exclude: [types] } | { abilityOnly }
 */

/**
 * ETB triggers for a card that just entered the battlefield.
 * Thin binding over the unified event bus (engine/events.js).
 */
// Deck D — the etb event names WHERE the permanent came from (`from`: the
// zone and its seat), stamped by the MOVE_CARD applier and the cast entry for
// THIS card only (`cardId` — a token minted by the arriving creature's own
// entry trigger inherits the context but did not come from anywhere).
// Flayer of the Hatebound's "enters from your graveyard" reads it.
export const fireEtb = (state, card, controller, ctx = {}) =>
  emitEvent(state, { type: 'etb', controller, subject: card,
    payload: { from: enteredFromOf(ctx, card),
      ...(ctx?.entryTargetHint ? { entryTargetHint: ctx.entryTargetHint } : {}) } }, ctx).state;

/**
 * 0.7.6 V1 — one or more cards were put into EXILE from `side`'s library or
 * graveyard (CR 400.7-ish bookkeeping; Laelia, the Blade Reforged watches it).
 * BATCH: called once per applier action, never once per card, because every
 * printed listener says "one or more cards".
 *
 * Called at the appliers rather than at any one rung on purpose: 32 corpus
 * cards exile from those zones — impulse rungs, Osgir's activation, graveyard
 * hate — and a listener has to see all of them, not only its own card's.
 */
export const fireCardsExiled = (state, side, ctx = {}) =>
  emitEvent(state, { type: 'cardsExiled', controller: side }, ctx).state;

/**
 * EDHREC cluster 409 — one or more permanents entered TOGETHER: a single
 * entry, a simultaneous batch, a token creation. One `enteredBatch` per
 * controller, after every entrant's own entry events, for "Whenever one or
 * more artifacts you control enter" (Ingenious Artillerist). Each entrant as
 * it is now, with where it came from (Celes, Rune Knight reads it).
 */
export const fireEnteredBatch = (state, arrivals, ctx = {}) => {
  if (!arrivals.length || !entryBatchListened(state)) return state;
  const statics = computeStatics(state);
  let next = state;
  for (const seat of [...new Set(arrivals.map(a => a.controller))]) {
    const entered = arrivals.filter(a => a.controller === seat).map(a => {
      const live = (next[zoneKey(seat, 'Battlefield')] || []).find(c => c.instanceId === a.card.instanceId) || a.card;
      return entryBatchItem(live, effectiveTypeLine(live, statics), a.from ?? null, live.wasCast ? (live.castFromZone ?? 'hand') : null);
    });
    next = emitEvent(next, { type: 'enteredBatch', controller: seat, payload: { entered } }, { ...ctx, forceStackTriggers: true }).state;
  }
  return next;
};
// EDHREC cluster 533 — a simultaneous batch names each entrant's zone by id
// (`enteredFromById`: a mass return from graveyards, for Twilight Diviner and
// Celes, Rune Knight); a single entry names its one card.
function enteredFromOf(ctx, card) {
  const batch = ctx?.enteredFromById?.[card?.instanceId];
  if (batch) return { zone: batch.zone, seat: batch.seat ?? null };
  return ctx?.enteredFrom?.cardId === card?.instanceId ? { zone: ctx.enteredFrom.zone, seat: ctx.enteredFrom.seat ?? null, ...(ctx.enteredFrom.played ? { played: true } : {}) } : null;
}

// A counter event carries its previous total so a multi-counter instruction
// can trigger every crossed chapter. Announcement waits for the whole group.
export const fireSagaChapter = (state, card, controller, ctx = {}, previousLore = Math.max(0,loreOf(card)-1)) =>
  emitEvent(state, { type: 'sagaChapter', controller, subject: card, payload:{previousLore} }, {...ctx,deferTriggerAnnouncement:true}).state;

/**
 * 0.6.5 K4 — CR 714.3c: every Saga its controller controls gets a lore
 * counter and fires the chapter that counter reached as that player's
 * precombat main phase begins, before priority.
 *
 * Every counter goes on BEFORE any chapter is emitted. Firing as we walk would
 * let chapter I of one Saga resolve — and change the board — while a second
 * Saga still had not advanced, which makes the outcome depend on battlefield
 * order. A turn-based action affects all of them at once.
 */
export const advanceSagas = (state, side, ctx = {}) => {
  const key = zoneKey(asSeat(side, 'ai'), 'Battlefield');
  const statics=computeStatics(state);
  const advances=c=>isSaga(c)&&finalChapter(c)>0&&!c.phasedOut&&!hasLostAllAbilities(statics,c);
  const before = (state[key] || []).filter(advances);
  if (before.length === 0) return state;

  let updated = {
    ...state,
    [key]: (state[key] || []).map(c => (advances(c) ? withNextLoreCounter(c) : c))
  };
  const logs = before.map(saga => {
    const now = (updated[key] || []).find(c => c.instanceId === saga.instanceId);
    return now ? `[Saga] "${now.name}" gets a lore counter — chapter ${loreOf(now)}.` : null;
  }).filter(Boolean);
  updated = { ...updated, logHistory: [...(updated.logHistory || []), ...logs] };

  before.forEach(saga => {
    const now = (updated[key] || []).find(c => c.instanceId === saga.instanceId);
    if (now) updated = fireSagaChapter(updated, now, side, ctx,loreOf(saga));
  });
  return ctx.deferTriggerAnnouncement?updated:orderNewControllerTriggers(updated,state.stack);
};

/** Landfall triggers for the controller whose land just entered.
 * Thin binding over the unified event bus (engine/events.js). */
// EDHREC cluster 426 — and the turn's land entries per seat (Smuggler's
// Share), cleared with the turn (gameEngine.js).
export const fireLandfall = (state, controller, ctx = {}, subject = null) =>
  emitEvent({ ...state, landsEnteredThisTurn: { ...(state.landsEnteredThisTurn || {}), [controller]: (Number(state.landsEnteredThisTurn?.[controller]) || 0) + 1 } },
    { type: 'landfall', controller, subject, payload: { from: subject ? enteredFromOf(ctx, subject) : null } }, ctx).state;

/**
 * Upkeep/end-step triggers for the active player.
 * Thin binding over the unified event bus (engine/events.js).
 * Returns { state, fired: [names], stacked: [names] }.
 */
export const fireUpkeepEndTriggers = (state, event, controller, ctx = {}) =>
  emitEvent(state, { type: event, controller }, ctx);

// The desktop phase effect calls this as the step begins. The existing exit
// funnel reads the same latch, so timers, passes and reloads cannot fire twice.
// Draw-step actions still belong to the draw/Saga path in the step funnel.
const raiseUntapStepUntaps = (state, ctx) => {
  const { seat, count } = state.untapStepUntaps;
  const cleared = { ...state };
  delete cleared.untapStepUntaps;
  if (!(count > 0) || isEliminated(cleared, seat)) return cleared;
  return emitEvent(cleared, { type: 'untapStepUntaps', controller: seat, payload: { count } }, { ...ctx, forceStackTriggers: true }).state;
};

export const beginPhaseTriggers = (state, ctx = {}) => {
  if (!state || state.gameOver || state.mulliganPhase) return state;
  const event = phaseTriggerEventFor(state.currentPhase);
  // EDHREC cluster 290 — and the postcombat main phase (Frontier Siege).
  if (!['upkeep', 'beginCombat', 'endStep', 'firstMain', 'secondMain', 'endCombat'].includes(event)) return state;
  const key = phaseTriggerKey(state);
  if (state.phaseTriggersFiredFor === key) return state;
  const latched = { ...state, phaseTriggersFiredFor: key };
  const withUntapped=['upkeep','beginCombat'].includes(event)?stackPendingUntapTriggers(latched):latched;
  // EDHREC cluster 542 — "Whenever you untap one or more permanents during
  // your untap step" (The Millennium Calendar): the step's tally becomes its
  // trigger as the upkeep begins, with the step's other waiting triggers.
  const withUntaps=event==='upkeep'&&withUntapped.untapStepUntaps?raiseUntapStepUntaps(withUntapped,ctx):withUntapped;
  const base = event === 'firstMain' ? advanceSagas(withUntaps, state.activePlayer, ctx) : withUntaps;
  // EDHREC cluster 297 — the active player's rad counters trigger as the
  // precombat main phase begins, with the phase's other triggers.
  const fired = emitEvent(base, { type: event, controller: state.activePlayer }, ctx).state;
  return orderSimultaneousTriggers(event === 'firstMain' ? stackRadTrigger(fired, state.activePlayer) : fired, state.stack);
};

/**
 * 0.8.4 S16 — the delayed triggers due at the beginning of THIS end step:
 * every permanent on either battlefield stamped `atNextEndStep` (The Fire
 * Crystal's token: "Sacrifice it at the beginning of the next end step"),
 * except one whose stamp names the end step being begun — it was minted
 * during this very step, after its beginning, and "next" is the following
 * one. Both battlefields, whoever's turn it is: the trigger belongs to the
 * permanent, not to the active player.
 *
 * Called by the end-step event (events.js emitEvent) AFTER the printed
 * end-step triggers have fired — the token's own trigger, if the creature
 * it copies has one, is resolved while the token is still there to have it
 * (CR 603.3b, the controller's ordering; the note at the call site) — so it
 * runs on every path that fires them — the step funnel, a scenario, a test
 * — and never twice per step (the funnel latches the event). Through the
 * one applier so a sacrificed token dissolves, `dies` fires and state-based
 * actions settle.
 * Returns { state, names }.
 */
export const sweepAtNextEndStep = (state, ctx = {}) => {
  const due = [];
  seatsOf(state).forEach(side => {
    (state[zoneKey(side, 'Battlefield')] || []).forEach(card => {
      const stamp = card.atNextEndStep;
      if (!stamp || typeof stamp !== 'object' || !stamp.action) return;
      if (stamp.after && stamp.after === endStepKeyOf(state, card.owner || side)) return;
      due.push({ card, side, action: stamp.action });
    });
  });
  if (due.length === 0) return { state, names: [] };
  let updated = state;
  due.forEach(({ card, side, action }) => {
    const verb = action === 'exile' ? 'exiled' : 'sacrificed';
    updated = applyMutations(
      { ...updated, logHistory: [...(updated.logHistory || []), `[Delayed] "${card.name}" is ${verb} at the beginning of the end step.`] },
      [{ type: 'MOVE_CARD', cardId: card.instanceId, to: action === 'exile' ? 'exile' : 'graveyard', controller: side, sacrifice:action!=='exile' }],
      side, ctx);
  });
  return { state: updated, names: due.map(d => d.card.name) };
};

/**
 * Seed "enters with N <type> counters" onto a card arriving on the
 * battlefield (vanishing/fading time counters, charge-counter artifacts…).
 * Returns a possibly-updated card; counters merge into the typed map.
 */
/**
 * 0.7.0 P7 — "Artifact — Vehicle" -> "Artifact Creature — Vehicle".
 *
 * Pure string surgery on the half BEFORE the em dash, so the Vehicle keeps its
 * subtypes and its supertypes ("Legendary Artifact — Vehicle" stays legendary).
 * A type line with no dash simply gains the word.
 */
export const addCreatureType = (typeLine) => addTypesToLine(typeLine, ['Creature']);

export const seedEnterCounters = (card) => {
  if(chosenTypeEntryCounterOf(card))return card;
  const graft=graftCount(card);
  if(graft!==null)return {...card,counters:{...normalizeCounters(card),'+1/+1':(normalizeCounters(card)['+1/+1']||0)+graft}};
  const text = (card.rulesText || '').replace(/\bamplify \d+\s*\([^)]*\)/gi, '');
  const name = card.name || 'This permanent';
  // 0.7.12 Z7 — a CLOSED set of adverbs between "enters" and "with". Arixmethes,
  // Slumbering Isle prints "Arixmethes enters TAPPED with five slumber counters
  // on it", and both alternatives below required `with` to follow `enters`
  // immediately, so the five counters it needs to not be a creature never
  // landed. Closed rather than `\w+` on purpose: anything else between the two
  // words is a clause this seeder cannot read, and reading it wrong seeds
  // counters a permanent never earned — the same failure 0.7.7 I1's `if` guard
  // below exists to prevent.
  const ENTERS = String.raw`enters(?:\s+the\s+battlefield)?(?:\s+tapped(?:\s+and\s+attacking)?)?`;

  // EDHREC cluster 247 — sunburst: "… enters with a +1/+1 counter (a charge
  // counter) on it for each color of mana spent to cast it". The cast's
  // colors (`castColorsSpent`) are handed in for a cast entry only; any other
  // entry spent no mana and gets none. Read before the generic forms below,
  // which took the article "a" for one counter on every entry.
  // EDHREC cluster 255 — and converge's "two +1/+1 counters on it for each
  // color" (Glinting Creeper), which the generic form below read as a flat two.
  const sunburst = text.match(new RegExp(
    `${ENTERS}\\s+with\\s+(an?|one|two|three)\\s+([\\w+/\\-']+?)\\s+counters?\\s+on\\s+(?:it|~|this)\\s+for\\s+each\\s+color\\s+of\\s+mana\\s+spent\\s+to\\s+cast\\s+it`, 'i'));
  if (sunburst) {
    const per = { a: 1, an: 1, one: 1, two: 2, three: 3 }[sunburst[1].toLowerCase()] || 1;
    const n = Math.max(0, parseInt(card.castColorsSpent, 10) || 0) * per;
    if (n === 0) return card;
    const counters = { ...normalizeCounters(card) };
    counters[sunburst[2]] = (counters[sunburst[2]] || 0) + n;
    return { ...card, counters };
  }

  // 0.7.19 — "enters with a +1/+1 counter on it FOR EACH TIME IT WAS KICKED".
  // Tested BEFORE the generic forms below, which read the leading article "a"
  // as the number one and silently dropped the qualifier: measured live,
  // Joraga Warcaller and Everflowing Chalice both arrived with one counter
  // having never been kicked at all — a widening, and the direction the 0.7.7 I1
  // `if` guard right below exists to prevent for the conditional sibling.
  //
  // `timesKicked` is a cast-time fact stamped on the card by the cast flow, the
  // same shape squad's count rides on, and freshOnEntry keeps it for exactly
  // this read. Absent or zero means the spell was never kicked, which is a real
  // answer (no counters) rather than a refusal.
  const kicked = text.match(new RegExp(
    `${ENTERS}\\s+with\\s+(an?|two|three)\\s+([\\w+/\\-']+?)\\s+counters?\\s+on\\s+(?:it|~|this)\\s+for\\s+each\\s+time\\s+it\\s+was\\s+kicked`, 'i'));
  if (kicked) {
    const n = Math.max(0, parseInt(card.timesKicked, 10) || 0) * ({ two: 2, three: 3 }[kicked[1].toLowerCase()] || 1);
    if (n === 0) return card;
    const counters = { ...normalizeCounters(card) };
    counters[kicked[2]] = (counters[kicked[2]] || 0) + n;
    return { ...card, counters };
  }

  const m = text.match(new RegExp(`${ENTERS}\\s+with\\s+(\\w+)\\s+([\\w+/\\-']+?)\\s+counters?\\s+on\\s+(?:it|~|this)`, 'i')) ||
    // The same clause in the post-2024 templating, "As ~ enters, put five
    // slumber counters on it". Both are live on Scryfall depending on printing,
    // and 0.3.1 S1 is the standing record of what oracle-wording drift costs
    // when only one form is matched.
    text.match(/\bas\s+[^.]{0,60}?\benters\b[^.]{0,20}?,\s*put\s+(\w+)\s+([\w+/\-']+?)\s+counters?\s+on\s+(?:it|~|this)/i) ||
    text.match(new RegExp(`${ENTERS}\\s+with\\s+(\\w+)\\s+([\\w+/\\-']+?)\\s+counters?`, 'i'));
  // The keyword without its reminder (Power Depot's "Modular 1"; CR 702.43a,
  // 702.63a, 702.32a).
  const keyword = !m && text.match(/^(modular|vanishing|fading) (\d+)$/im);
  if (keyword) {
    const type = { modular: '+1/+1', vanishing: 'time', fading: 'fade' }[keyword[1].toLowerCase()], counters = { ...normalizeCounters(card) };
    return { ...card, counters: { ...counters, [type]: (counters[type] || 0) + Number(keyword[2]) } };
  }
  if (!m) return card;
  // 0.7.7 I1 — this seeder reads RAW oracle text on purpose: Vanishing and
  // Fading state their counter counts only inside reminder text, so stripping
  // reminders here would silently stop every vanishing permanent counting
  // down. But a reminder can also state the counters CONDITIONALLY —
  // impending's is "If you cast this spell for its impending cost, it enters
  // with five time counters" — and whether that condition held is a fact about
  // how the spell was cast, which this seeder cannot see. Architecture rule 9:
  // refuse the clause rather than guess. Without this, a normally-cast Overlord
  // of the Balemurk arrived with five time counters it had never earned, and
  // then re-earned five more on every subsequent entry.
  const beforeMatch = text.slice(0, m.index);
  const sentence = beforeMatch.slice(Math.max(
    beforeMatch.lastIndexOf('.'), beforeMatch.lastIndexOf('('), beforeMatch.lastIndexOf('\n')
  ) + 1);
  if (/\bif\b/i.test(sentence)) return card;
  // "… a +1/+1 counter on it FOR EACH creature card in your graveyard" is a
  // number the board gives (seedEnterCountersX, entryCountOf), or none at all
  // when the count is not read: never the one its article spells.
  if (/^\s+(?:on (?:him|her|them) )?(?:plus an additional [^ ]+ counter on it )?for\s+each\b/i.test(text.slice(m.index + m[0].length))) return card;
  // "… on it IF a creature died this turn": asked of the table as it enters
  // (seedEnterCountersX, entryIfOf), and none at all when it is not read.
  if (/^\s+(?:on (?:him|her|them) )?(?:if|unless)\b/i.test(text.slice(m.index + m[0].length))) return card;
  const NUMS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
  const rawN = m[1].toLowerCase();
  const n = /^\d+$/.test(rawN) ? parseInt(rawN, 10) : NUMS[rawN];
  if (!n) return card;
  // A leading "time/fade/charge/+1/+1" phrase is the counter TYPE; the card
  // name or "charge" artifacts follow the same phrasing. Guard against the
  // pattern swallowing the card's own name ("enters with NAME …" is not a
  // counter clause) — counter types are short lowercase-ish tokens or ±N/N.
  const type = m[2].trim();
  if (type.length > 12 && !/^[+-]?\d+\/\d+$/.test(type)) return card;
  // EDHREC cluster 107 — the name guard compares the type to the name's FIRST
  // WORD, not to its prefix: "Wishclaw Talisman enters with three wish
  // counters on it" was refused because "wish" begins "wishclaw".
  if (name.toLowerCase().split(/\s+/)[0] === type.toLowerCase()) return card;
  const counters = { ...normalizeCounters(card) };
  counters[type] = (counters[type] || 0) + n;
  return { ...card, counters };
};

/**
 * The card's own "enters with …" line whose number is counted: "a +1/+1
 * counter on it for each creature card in your graveyard" (Golgari
 * Grave-Troll), "a number of +1/+1 counters on it equal to …", "X +1/+1
 * counters on it, where X is …". `{ type, per, xFrom }`, or null when the card
 * prints none or the count is one nobody reads.
 */
const ENTRY_COUNT_RE = /^(?:[^—]{1,40} — )?(.{1,80}?) enters(?: the battlefield)?(?: tapped)? with (?:(an?|one|two|three)(?: additional)? ([\w+/\-']+) counters? on (?:it|him|her|them)( plus an additional \3 counter on it)? for each (.+?)|a number of(?: additional)? ([\w+/\-']+) counters on (?:it|him|her|them) equal to (.+?)|x(?: additional)? ([\w+/\-']+) counters? on (?:it|him|her|them), where x is (.+?))\.?$/i;
// Counts only an entering permanent asks for, beside the shared vocabulary.
const ENTRY_COUNTS = [[/^(?:the amount of )?mana spent to cast it$/i, { kind: 'selfManaSpent' }], [/^creature that convoked it$/i, { kind: 'entryConvoked' }],
  [/^time you['’]ve cast your commander from the command zone this game$/i, { kind: 'entryCommanderCasts' }],
  [/^\+1\/\+1 counter among other creatures you control$/i, { kind: 'entryCountersAmong', type: '+1/+1' }],
  [/^other creature you control with a \+1\/\+1 counter on it$/i, { kind: 'creaturesWithCounter', counterType: '+1/+1' }]];
const entryXOf = phrase => ENTRY_COUNTS.find(([re]) => re.test(phrase))?.[1] || parseXDescriptor(phrase);
const entryNumber = (xFrom, state, seat, card, convoked) => (xFrom.kind === 'entryConvoked' ? convoked
  : xFrom.kind === 'entryCommanderCasts' ? commanderCastCount(state, seat)
    : xFrom.kind === 'entryCountersAmong' ? (state?.[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, computeStatics(state))))
      .reduce((n, c) => n + (normalizeCounters(c)[xFrom.type] || 0), 0)
      : Number(resolveXAmount(xFrom, { state, controller: seat, sourceCard: card })) || 0);
export const entryCountOf = (card) => {
  const own = [String(card?.name || ''), String(card?.name || '').split(',')[0]].map(n => n.toLowerCase()).filter(Boolean);
  for (const line of String(card?.rulesText || '').replace(/\([^)]*\)/g, '').split(/\n|(?<=\.)\s+/)) {
    const m = ENTRY_COUNT_RE.exec(line.trim());
    if (!m || !(/^this [a-z]+$/i.test(m[1]) || own.includes(m[1].toLowerCase()))) continue;
    const type = m[3] || m[6] || m[8];
    // "… for each other red creature you control and a +1/+1 counter on it for
    // each other green creature you control" (Ulasht): two counts, one sum.
    const counts = String(m[5] || m[7] || m[9]).split(` and a ${type} counter on it for each `).map(entryXOf);
    // Kicks and colors of mana are the cast's, seeded by seedEnterCounters.
    return type !== 'loyalty' && counts.every(x => x && !['timesKicked', 'colorsSpent'].includes(x.kind)) ? { type, per: m[2] ? toCount(m[2]) || 1 : 1, ...(m[4] ? { base: 1 } : {}), counts } : null;
  }
  return null;
};

/**
 * "This creature enters with two +1/+1 counters on it if a creature died this
 * turn" (CR 614.1c, 614.12): the condition of the card's own entry line, as the
 * triggers read theirs, or one of the few only an entering permanent asks.
 * `{ type, n, when }`, or null when the card prints none or it is not read.
 */
const ENTRY_IF_RE = /^(?:[^—]{1,40} — )?(.{1,80}?) enters(?: the battlefield)?(?: tapped)? with (an?|one|two|three|four|five|six|seven|eight) ([\w+/\-']+) counters? on (?:it|him|her) (if|unless) ([^.]+)\.?$/i;
const fromHandCast = card => !!card.wasCast && (card.castFromZone ?? 'hand') === 'hand';
const ENTRY_IFS = [[/^you cast it$/i, card => !!card.wasCast], [/^you cast it from your hand$/i, fromHandCast], [/^you didn['’]t cast it from your hand$/i, card => !fromHandCast(card)],
  [/^it wasn['’]t cast or no mana was spent to cast it$/i, card => !card.wasCast || Number(card.entryManaSpent) === 0],
  [/^an opponent lost life this turn$/i, (card, state, seat) => opponentsOf(state, seat).some(s => Number(state?.lifeLostThisTurn?.[s]) > 0)],
  [/^you['’]ve cast two or more spells this turn$/i, (card, state, seat) => Number(state?.spellsCastThisTurn?.[seat]?.all) >= 2],
  // "Another": than this one, if it was cast itself (Hotheaded Giant).
  [/^you['’]ve cast another (white|blue|black|red|green) spell this turn$/i, (card, state, seat, m) => (state?.spellsCastThisTurn?.[seat]?.cards || [])
    .filter(c => cardColors(c).has(m[1].toLowerCase())).length > (card.wasCast && cardColors(card).has(m[1].toLowerCase()) ? 1 : 0)],
  [/^it['’]s not your turn$/i, (card, state, seat) => !!state?.activePlayer && state.activePlayer !== seat],
  [/^two or more colors of mana were spent to cast it$/i, card => !!card.wasCast && Number(card.castColorsSpent) >= 2]];
const entryIfs = new Map();
const entryIfReader = words => {
  if (!entryIfs.has(words)) {
    const [re, asked] = ENTRY_IFS.find(([shape]) => shape.test(words)) || [], own = asked && ((card, state, seat) => asked(card, state, seat, re.exec(words)));
    const [ability, more] = own ? [] : compileAbilities({ name: 'Entry', typeLine: 'Creature', rulesText: `When this creature enters, if ${words}, draw a card.` });
    const [effect, second] = ability?.effects || [];
    entryIfs.set(words, own || (!ability || more || second ? null
      : ability.interveningIf && effect?.kind === 'draw' ? (card, state, seat) => interveningConditionHolds(ability, { state, controller: seat, subjectController: seat, subject: card, sourceCard: card })
        : !ability.interveningIf && effect?.kind === 'conditional' && !effect.else && effect.then?.length === 1 && effect.then[0].kind === 'draw' ? (card, state, seat) => evaluateCondition(state, effect.condition, seat, card) : null));
  }
  return entryIfs.get(words);
};
export const entryIfOf = (card) => {
  const own = [String(card?.name || ''), String(card?.name || '').split(',')[0]].map(n => n.toLowerCase()).filter(Boolean);
  for (const line of String(card?.rulesText || '').replace(/\([^)]*\)/g, '').split('\n')) {
    const m = ENTRY_IF_RE.exec(line.trim());
    if (!m || !(/^this [a-z]+$/i.test(m[1]) || own.includes(m[1].toLowerCase()))) continue;
    const held = entryIfReader(m[5]), when = held && /^unless$/i.test(m[4]) ? (...asked) => !held(...asked) : held;
    return when && { type: m[3], n: toCount(m[2]) || ({ four: 4, five: 5, six: 6, seven: 7, eight: 8 })[m[2].toLowerCase()], when };
  }
  return null;
};

/**
 * 0.7.19 — the STATE-AWARE sibling of seedEnterCounters, for an X the board
 * defines: "enters with X <type> counters on it, where X is the greatest power
 * among other creatures you control" (Prime Speaker Zegana). seedEnterCounters
 * cannot serve it — 'x' is not in its NUMS table, and an X seeded without the
 * definition would be an invented number. CLOSED to exactly this phrasing;
 * anything else seeds nothing and the clause stays honestly unread.
 *
 * Runs in the entry chain BEFORE the CR 614.1c replacement pass (a Doubling
 * Season must see these counters) and before ETB triggers fire, so "draw cards
 * equal to its power" reads the seeded copy. Power is the LIVE effectiveStats
 * read — counters and anthems on the other creatures count, as printed. An
 * empty board is X=0, a real answer, not a refusal.
 */
export const seedEnterCountersX = (card, state, side, { from = null, convoked = 0 } = {}) => {
  const chosenCounter=chosenTypeEntryCounterOf(card);
  if(chosenCounter){
    const statics=computeStatics(state),field=state[zoneKey(side,'Battlefield')]||[];
    const amount=card.chosenType?field.filter(c=>!c.phasedOut&&c.instanceId!==card.instanceId&&/\bcreature\b/i.test(effectiveTypeLine(c,statics))&&
      creatureTypeNames(c,statics).some(t=>t.toLowerCase()===card.chosenType.toLowerCase())).length:0;
    return {...card,counters:{...normalizeCounters(card),[chosenCounter]:(normalizeCounters(card)[chosenCounter]||0)+amount}};
  }
  // EDHREC — the plain "enters with X <type> counters on it" (Walking
  // Ballista, Hangarback Walker): X is the CAST's X, stamped on the arriving
  // card as `entryX` (0 for an entry that was not a cast — a blinked Ballista
  // comes back empty, CR 107.3), read here and nowhere else.
  // EDHREC cluster 233 — Ravenous: X +1/+1 counters, the cast's X (its
  // reminder runs on past "on it", so the plain reader below misses it).
  if (/^ravenous\b/im.test(String(card.rulesText || ''))) {
    const x = Number.isSafeInteger(card.entryX) ? Math.max(0, card.entryX) : 0;
    return x > 0 ? { ...card, counters: { ...normalizeCounters(card), '+1/+1': (normalizeCounters(card)['+1/+1'] || 0) + x } } : card;
  }
  // EDHREC cluster 381 — and "twice X" (Banquet Guests).
  const plain = String(card.rulesText || '').match(/enters(?:\s+the\s+battlefield)?\s+with\s+(twice\s+)?x\s+([\w+/\-']+?)\s+counters?\s+on\s+it\.?(?:\n|$)/i);
  if (plain) {
    const x = (Number.isSafeInteger(card.entryX) ? Math.max(0, card.entryX) : 0) * (plain[1] ? 2 : 1);
    if (x <= 0) return card;
    const counters = { ...normalizeCounters(card) };
    counters[plain[2]] = (counters[plain[2]] || 0) + x;
    return { ...card, counters };
  }
  // EDHREC cluster 128 — "Ulamog enters with a number of +1/+1 counters on it
  // equal to the greatest mana value among cards in exile" (Ulamog, the
  // Defiler): every exile, as it enters. The line is answered even at 0.
  const exiled = String(card.rulesText || '').match(/enters with a number of ([\w+/\-']+?) counters on it equal to the greatest mana value among cards in exile/i);
  if (exiled) {
    const x = Object.keys(state || {}).filter(k => k.endsWith('Exile')).flatMap(k => state[k] || [])
      .reduce((best, c) => Math.max(best, Number(c.cmc ?? c.manaValue) || 0), 0);
    const counters = { ...normalizeCounters(card) };
    if (x > 0) counters[exiled[1]] = (counters[exiled[1]] || 0) + x;
    return { ...card, counters };
  }
  // EDHREC cluster 360 — Towering Titan: "… where X is the total toughness of
  // other creatures you control", read live as it enters.
  const total = String(card.rulesText || '').match(/enters with x ([\w+/\-']+?) counters? on it, where x is the total toughness of other creatures you control/i);
  if (total) {
    const statics = computeStatics(state);
    const x = ((state || {})[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || []).filter(c => !c.phasedOut && c.instanceId !== card.instanceId &&
      /\bcreature\b/i.test(effectiveTypeLine(c, statics))).reduce((n, c) => n + Math.max(0, effectiveStats(state, c).toughness), 0);
    return x > 0 ? { ...card, counters: { ...normalizeCounters(card), [total[1]]: (normalizeCounters(card)[total[1]] || 0) + x } } : card;
  }
  const m = String(card.rulesText || '').match(
    /enters(?:\s+the\s+battlefield)?\s+with\s+x\s+([\w+/\-']+?)\s+counters?\s+on\s+it,\s+where\s+x\s+is\s+the\s+greatest\s+power\s+among\s+other\s+creatures\s+you\s+control/i);
  if (!m) {
    const entry = entryCountOf(card);
    if (!entry) {
      const given = entryIfOf(card);
      return given && state && given.when(card, state, asSeat(side, 'ai')) ? { ...card, counters: { ...normalizeCounters(card), [given.type]: (normalizeCounters(card)[given.type] || 0) + given.n } } : card;
    }
    // CR 614.12 — counted before it enters: a card that comes from the
    // graveyard still lies there and counts itself.
    const pile = from?.zone === 'Graveyard' && from.seat ? zoneKey(from.seat, 'Graveyard') : null;
    const before = pile && !(state?.[pile] || []).some(c => c.instanceId === card.instanceId) ? { ...state, [pile]: [...(state[pile] || []), card] } : state;
    const n = (entry.base || 0) + entry.per * entry.counts.reduce((sum, x) => sum + entryNumber(x, before, asSeat(side, 'ai'), card, convoked), 0);
    return n > 0 ? { ...card, counters: { ...normalizeCounters(card), [entry.type]: (normalizeCounters(card)[entry.type] || 0) + n } } : card;
  }
  const type = m[1];
  const fieldKey = zoneKey(asSeat(side, 'ai'), 'Battlefield');
  const x = ((state || {})[fieldKey] || [])
    .filter(c => c.instanceId !== card.instanceId &&
      /\bcreature\b/i.test(String(c.typeLine || '')))
    .reduce((best, c) => {
      const p = effectiveStats(state, c).power;
      return Number.isFinite(p) ? Math.max(best, p) : best;
    }, 0);
  if (x <= 0) return card;
  const counters = { ...normalizeCounters(card) };
  counters[type] = (counters[type] || 0) + x;
  return { ...card, counters };
};

/**
 * EDHREC cluster 537 — "If this creature was kicked, it enters with two
 * +1/+1 counters on it and with haste." (engine/kicker.js; CR 614.1c): each
 * such line whose kick the entering cast paid — any kick, or the kicker the
 * line names ("with its {1}{G} kicker", read off `kickedWith`) — seeds its
 * counters, grants its keywords for this stay (`permanentKeywords`) and adds
 * its quoted ability to the permanent's text (engine/gainedText.js). The
 * stamps are a cast entry's (enterBattlefield), so any other entry — a blink,
 * a reanimation, a token copy — seeds nothing. In the seeding chain, so the
 * CR 614.1c pass still sees the counters. A line whose quoted ability is not
 * read (abilities.js kickedEntryRead) seeds nothing at all.
 */
/** The report's question of one such line (`lineCard` wears only it): the entry it seeds on a cast that paid a kicker `card` prints, or null. */
export const kickedEntryServed = (lineCard, card) => {
  const [entry] = kickedEntriesOf(lineCard);
  if (!entry || !kickedEntryRead(card, entry)) return null;
  return (entry.with ? kickerCostTexts(card).includes(entry.with) : kickerCostTexts(card).length > 0 || !!kickerChoiceOf(card)) ? entry : null;
};
export const seedKickedEntry = (card, state, side) => {
  const entries = kickedEntriesOf(card).filter(entry => kickedEntryApplies(card, entry) && kickedEntryRead(card, entry));
  if (!entries.length) return card;
  let next = card;
  for (const entry of entries) {
    // "for each nonbasic land your opponents control" (Myriad Construct), read as it enters.
    const statics = entry.perEach && state ? computeStatics(state) : null;
    const times = !entry.perEach ? 1 : !state ? 0 : opponentsOf(state, asSeat(side, 'ai')).flatMap(seat => state[zoneKey(seat, 'Battlefield')] || [])
      .filter(c => !c.phasedOut && /\bland\b/i.test(effectiveTypeLine(c, statics)) && !/\bbasic\b/i.test(effectiveTypeLine(c, statics))).length;
    const counters = { ...normalizeCounters(next) };
    for (const [type, n] of Object.entries(entry.counters)) if (n * times > 0) counters[type] = (counters[type] || 0) + n * times;
    next = { ...next, counters, ...(entry.keywords.length ? { permanentKeywords: [...new Set([...(next.permanentKeywords || []), ...entry.keywords])] } : {}) };
    for (const quoted of entry.quoted) next = gainText(next, quoted);
  }
  return next;
};

// EDHREC cluster 552 — Scarlet Spider, Ben Reilly: "If Scarlet Spider was cast
// using web-slinging, he enters with X +1/+1 counters on him, where X is the
// mana value of the returned creature." (CR 614.1c), read off the record the
// cast carried (engine/webSlinging.js); any other entry has none.
/** The report's question of one such line: is it the entry the seeder reads? */
export const webSlingingEntryOf = card => String(card?.rulesText || '').split('\n').some(isWebSlingingEntryLine);
const seedWebSlingEntry = (card) => {
  const n = webSlingingEntryCounters(card);
  return n > 0 ? { ...card, counters: { ...normalizeCounters(card), '+1/+1': (normalizeCounters(card)['+1/+1'] || 0) + n } } : card;
};

/**
 * EDHREC cluster 547 — Ral, Leyline Prodigy: "Ral enters with an additional
 * loyalty counter on him for each instant and sorcery spell you've cast this
 * turn." (CR 614.1c): on top of his starting loyalty, read off the turn's
 * cast ledger of the player he enters under — the spell whose cast flipped
 * him counted. In the seeding chain, so the CR 614.1c pass still sees them.
 */
const SPELL_LOYALTY_ENTRY_RE = /^.+? enters with an additional loyalty counter on (?:him|her|it|them) for each instant and sorcery spell you['’]ve cast this turn\.?$/i;
/** The report's question of one such line: is it the entry the seeder reads? */
export const spellLoyaltyEntryOf = card => /\bplaneswalker\b/i.test(String(card?.typeLine || '')) &&
  String(card?.rulesText || '').split('\n').some(line => SPELL_LOYALTY_ENTRY_RE.test(line.trim()));
export const seedSpellLoyalty = (card, state, side) => {
  if (!spellLoyaltyEntryOf(card)) return card;
  const n = Number(state?.spellsCastThisTurn?.[asSeat(side, 'ai')]?.instantSorcery) || 0;
  if (n <= 0) return card;
  return { ...card, counters: { ...normalizeCounters(card), loyalty: (normalizeCounters(card).loyalty || 0) + n } };
};

// EDHREC cluster 250 — bloodthirst (engine/bloodthirst.js): its counters as
// it enters, off the turn's damage ledger; a granted one (Bloodlord of
// Vaasgoth's stamp on the spell) is spent by this entry (stampEntering).
export const seedBloodthirst = (card, state, side) => {
  const n = bloodthirstCounters(card, state, asSeat(side, 'ai'));
  if (n <= 0) return card;
  return { ...card, counters: { ...normalizeCounters(card), '+1/+1': (normalizeCounters(card)['+1/+1'] || 0) + n } };
};

/**
 * EDHREC — Metallic Mimic: "Each other creature you control of the chosen
 * type enters with an additional +1/+1 counter on it." A CR 614.1c entry
 * replacement printed on ANOTHER permanent, read off the controller's
 * battlefield as the creature enters: one counter per such source whose
 * chosen type the entering creature has (a changeling has every type). A
 * source with no chosen type, or one that lost its abilities, grants nothing
 * — the over-claim direction. Sits in the seeding chain so the CR 614.1c
 * pass below still sees what it seeded.
 */
export const seedEnterCountersFromBoard = (card, state, side) => {
  if (!card || !/\bcreature\b/i.test(String(card.typeLine || ''))) return card;
  const field = (state || {})[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || [];
  const statics = field.length ? computeStatics(state) : null;
  const names = creatureTypeNames({...card,typeLine:enteringCreatureTypeLine(card,field,statics)}).map(t => String(t).toLowerCase());
  // EDHREC cluster 159 — every shape entryCounterGrantOf reads: a type or
  // "non-" type subject, "for each <type> you already control" (the permanents
  // on the battlefield before this one), "equal to <source>'s toughness".
  const others = field.filter(c => c.instanceId !== card.instanceId && !c.phasedOut);
  const extra = others.reduce((sum, source) => {
    if (hasLostAllAbilities(statics, source)) return sum;
    return String(source.rulesText || '').split('\n').map(entryCounterGrantOf).filter(Boolean).reduce((n, grant) => {
      if (grant.nontoken && card.isToken) return n;
      if (grant.chosenType) { if (!source.chosenType || !names.includes(String(source.chosenType).toLowerCase())) return n; }
      else if (grant.type && names.includes(grant.type) === grant.nonType) return n;
      if (grant.perType) return n + others.filter(c => /\bcreature\b/i.test(effectiveTypeLine(c, statics)) &&
        creatureTypeNames(c, statics).map(t => String(t).toLowerCase()).includes(grant.perType)).length;
      if (grant.stat) { const v = Number(effectiveStats(state, source)?.[grant.stat]); return n + (Number.isFinite(v) ? Math.max(0, v) : 0); }
      return n + 1;
    }, sum);
  }, 0);
  if (extra <= 0) return card;
  const counters = { ...normalizeCounters(card) };
  counters['+1/+1'] = (counters['+1/+1'] || 0) + extra;
  return { ...card, counters };
};

/**
 * THE single battlefield-entry path (hand plays, AI plays, MOVE_CARD,
 * search results, resolution fallbacks). Inserts the card and fires
 * landfall + ETB triggers. Land special-behaviors (tapped/shock/karoo/...)
 * attach here in a later milestone.
 */
/**
 * 0.7.7 W2 — CR 400.7: a card that changes zones becomes a NEW OBJECT.
 *
 * Reported live: "when Sheoldred reanimated Overlord it seems to have kept
 * its counters and came back with 8." Reproduced, and it was worse than
 * reported — a creature died carrying counters, marked damage, until-end-of-
 * turn buffs and `attacking: true`, sat in the graveyard with all of it, and
 * came back to the battlefield still carrying every field.
 *
 * Scrubbed on ENTRY rather than on departure, deliberately: a leave-the-
 * battlefield trigger looks back at the object as it was (CR 603.10a), and
 * Chasm Skulker counts the +1/+1 counters it had WHEN it died. The departing
 * copy is that historical record and must keep its state; the returning one
 * is a different object and must not.
 *
 * `castPermission` is NOT scrubbed here: the impulse rungs own it and
 * `castableFromExile` already requires the card to be sitting in an exile
 * pile, so a stamp cannot outlive its zone anyway.
 */
const freshOnEntry = (card) => {
  // 0.7.8 W8 — THE SAME teardown the end-of-turn sweep does, from the one
  // shared list, because these two used to be separate and drifted for six
  // fields. Runs FIRST so a crewed Vehicle's printed type line is restored
  // before the entry stamps below read `typeLine`.
  // 0.8.5 S19 — and a vanilla-creature stamp (Oko's +1) ends with the zone
  // change too (CR 400.7). The departure funnel restores it where the card
  // landed; this is the belt for any path that skipped the funnel.
  // EDHREC cluster 216 — and an earthbent land's stamp, restored before the
  // until-end-of-turn sweep reads the type line it rewrote.
  const clean = restorePrinted(stripUntilEndOfTurn(restoreEarthbent(restoreReconfigured(restoreGainedText(card)))));

  // ONLY battlefield residue. Deliberately NOT scrubbed, each with a reason
  // the suite proved: `squadCount` and `xValue` are CAST-time
  // facts the entry itself reads (squad mints its copies inside this very
  // function); `chosenType`/`chosenColor`/`chosenMode` because a re-entering
  // permanent gets a FRESH as-enters choice that DEFAULTS to its previous
  // answer (CR 614.12, 0.5.0 B2), so the old answer has to survive to be
  // offered.
  //
  // `attachedTo`/`attachedToName` are the one exclusion an unconditional
  // delete genuinely breaks, and not for the reason the old comment gave.
  // They are the only excluded fields handed INTO entry by the CALLER rather
  // than being residue on the card: resolution.js computes
  // `attachAuraOnResolve(card, item, popped)` and passes the result straight
  // to `enterBattlefield`, so for an Aura cast at a target this is not a
  // memory of a previous life — it is the attachment THIS entry is making,
  // and deleting it destroys the stamp one line before it lands. Measured:
  // adding them drops the suite to a FAILING p4-auras, the aura grants +0/+0,
  // and `sweepOrphanedAuras` (CR 704.5m) bins it on resolution — every Aura
  // cast at a target would die entering. `attachedToName` is worse still: the
  // aura path is its only writer, nothing re-stamps it, and all three LLM
  // prompt builders read it to tell the model what a permanent is attached to.
  //
  // `originalTypeLine`/`crewedThisTurn` must NEVER be added to this list.
  // They are a restore-then-delete PAIR handled inside `stripUntilEndOfTurn`;
  // a bare delete here strands the Vehicle as an artifact creature forever,
  // and the suite stays green while it does. See that function's header.
  //
  // Everything below must SURVIVE end of turn and must NOT survive a zone
  // change, which is exactly why it is here and not in the shared list.
  ['attacksThisTurn', 'attackedLastTurn', 'attackedSeatsThisTurn', 'attackedPlayersThisTurn', 'discoveredTurn', 'nthResolutions', 'exertedThisTurn', 'entryTargetHint', 'mustAttackThisTurn', 'mustAttackSeat', 'counters', 'counterTimestamps', 'escaped', 'graveyardMode', 'permanentActivatedAbilities',
    // EDHREC cluster 110 — a grant that lasts until its controller's next turn ends with the zone change too (CR 400.7).
    'nextTurnGrants',
    // EDHREC cluster 563 — detain lasts until the detainer's next turn on this battlefield object.
    'detains',
    // EDHREC cluster 476 — and a block lock tied to a source (There and Back Again).
    'cantBlockWhile',
    // EDHREC cluster 380 — a new object is not prepared (engine/prepare.js).
    'prepared', 'preparedSerial',
    // EDHREC cluster 389 — nor carries an exchanged toughness (the Trees).
    'exchangedToughness',
    // EDHREC cluster 111 — a lock that lasts as long as a counter goes with the counters (Promise of Loyalty).
    'counterAttackLocks',
    // Combat. `attackingWalkerId` travels with `attacking` — without it a
    // reanimated creature comes back still pointing at a planeswalker, and
    // nothing repairs it: neither begin-combat reset nor GAIN_CONTROL clears
    // the id when it clears `attacking`.
    'attacking', 'blocking', 'blockedBy', 'attackingWalkerId', 'attackingWalkerEnteredAt',
    // EDHREC cluster 121 — a band belongs to the object that attacked in it.
    'bandId', 'proposedBandId',
    // EDHREC cluster 62 — the defender a blinked attacker was declared against (CR 400.7).
    'attackingPlayer', 'proposedDefender',
    // Borrowed control, and mana provenance.
    'controlSourceId', 'controlUntilEndOfTurn', 'controlUntilOrdinal', 'controlEffects', 'controlledSinceUpkeep', 'floatingFrom',
    // EDHREC cluster 535 — a hold "for as long as … remains tapped" is on that object.
    'tappedHolds',
    // Per-turn locks. Both are cleared by a LATER step than end of turn —
    // `skipNextUntap` has to reach the next untap step or the lock never
    // fires, and `loyaltyActivatedThisTurn` is cleared at untap — so neither
    // can live in the shared list. CR 400.7 still makes them a new object's
    // problem: a blinked walker may tick again, and a blinked permanent is no
    // longer locked.
    'skipNextUntap', 'loyaltyActivatedThisTurn',
    // 0.7.20 ZE — "triggers only once each turn" is a fact about THIS object;
    // a blinked Morbid Opportunist is a new one and may trigger again.
    'oncePerTurnFired',
    // EDHREC cluster 209 — `faceDown` is a face-down EXILE mark (Necropotence);
    // a face-down spell entering (its `faceDownFront` kept) stays face down.
    'activationLimits', 'boastUses', 'faceDown', 'exileReturnId',
    // EDHREC cluster 239 — a hidden-away card's exile marks (a land played from hiding).
    'hideawayOf', 'hiddenBy',
    // EDHREC cluster 240 — a gift promise is the cast's; enterBattlefield re-stamps it for a cast entry.
    'giftPromised',
    // EDHREC cluster 245 — and so is emerge, with its sacrifice's record.
    'emerged', 'emergeSacrificed', 'offered',
    // EDHREC cluster 246 — and so are prowl and freerunning.
    'prowled', 'freerun',
    // EDHREC cluster 269 — harnessed is a designation of this object.
    'harnessed',
    // EDHREC cluster 270 — the next-cast counter rode the spell, not the permanent.
    'nextCastCounters', 'castManaRiders',
    // EDHREC cluster 541 — "for as long as you control this Saga" ends with the object.
    'noMaxHandFor',
    // EDHREC cluster 254 — and surge and spectacle.
    'surged', 'spectacled',
    // EDHREC cluster 552 — and sneak, with whom its returned attacker attacked.
    'sneaked', 'sneakDefender',
    // EDHREC cluster 552 — and web-slinging, with the returned creature's record.
    'webSlung', 'webSlingReturned',
    // EDHREC cluster 255 — and converge's colors.
    'convergeColors',
    // EDHREC cluster 257 — a tribute is paid (or not) as this object enters.
    'tributePaid',
    // EDHREC cluster 242 — mayhem's discard stamp (a land played from the graveyard).
    'discardedTurn',
    // EDHREC cluster 231 — a spent exhaust ability is this object's.
    'exhaustedAbilities',
    // EDHREC cluster 236 — saddled, and by whom, is this object's (CR 702.171b).
    'saddledTurn', 'saddledBy', 'crewedTurn', 'crewedBy',
    // EDHREC cluster 237 — and so is suspected (CR 701.60d).
    'suspected',
    // EDHREC cluster 252 — and renowned.
    'renowned',
    // EDHREC cluster 133 — the stack's exile mark (a spell that became a permanent).
    'castExile',
    // EDHREC — a hand imprint's stamps (Chrome Mox's colours) belong to the object
    // that exiled the card; a re-entering artifact has nothing imprinted (CR 400.7).
    'imprintedColors', 'imprintedName', 'imprintedTypes',
    // EDHREC cluster 406 — a land's type while a counter is on it is this object's (Eluge, Ultima).
    'counterTypeGrants',
    // EDHREC — the cast-timing fact a self-flash permanent carries to its entry
    // (Necromancy); read there, never a second life's.
    'instantTimingCast',
    // 0.7.23 ZO — Esix's "first time each turn" is this object's.
    'esixUsedTurn',
    // 0.7.19 — `timesKicked` is CONSUMED by this entry and must not outlive
    // it. enterBattlefield reads it off the card before this scrub runs and
    // hands it to seedEnterCounters explicitly, which is the only reader.
    //
    // It is scrubbed rather than exempted like `squadCount` because CR 400.7 is
    // the rule this list exists to enforce and a blink is the case that proves
    // it: measured, an Everflowing Chalice kicked three times and then blinked
    // came back with three MORE charge counters, having been cast once. "For
    // each time it was kicked" is a fact about a CAST, and a permanent that
    // re-enters was not cast at all.
    'timesKicked', 'castManaSpent', 'castManaHasteTurn', 'drawnAtTurn',
    // EDHREC cluster 247 — sunburst's colors, handed to the seeder for a cast entry only.
    'castColorsSpent',
    // EDHREC cluster 250 — and a bloodthirst granted to the spell.
    'grantedBloodthirst',
    // EDHREC cluster 150 — a put's `putBy` belongs to the visit it stamped.
    'putBy',
    // EDHREC cluster 58 — `dashed` is consumed by the entry it rides in on;
    // `dashHaste` and `dashId` are THIS object's (CR 400.7): a dashed Ragavan
    // that returned to hand and was cast again normally has neither.
    'dashed', 'dashHaste', 'dashId',
    // EDHREC cluster 218 — blitz, the same way.
    'blitzed', 'blitzHaste', 'blitzDraw', 'blitzId',
    // EDHREC cluster 221 — what this object devoured.
    'devoured',
    // EDHREC cluster 222 — a disturb cast's stamp belongs to the spell.
    'castDisturbed',
    // EDHREC cluster 544 — and a transformed cast's; a battle's protector and
    // its defeat are this object's (CR 400.7).
    'castTransformed', 'protector', 'defeated',
    // EDHREC cluster 223 — a pair is this object's.
    'pairedWith',
    // EDHREC cluster 119 — warp, the same way: `warped` is the cast's fact,
    // `warpId` names THIS object for its end-step exile.
    'warped', 'warpId',
    // EDHREC cluster 59 — the put riders are THIS object's the same way.
    'putHaste', 'putId',
    // 0.7.19 — `evoked` is a CAST-time fact like squadCount above, but unlike
    // squadCount it must NOT survive the entry that consumes it. Evoke
    // sacrifices the permanent when it enters; if the flag rode along, the
    // Mulldrifter someone later reanimated out of the graveyard would sacrifice
    // itself again the moment it arrived, forever, and the body it was
    // reanimated FOR would never exist. Consumed by enterBattlefield, which
    // reads it off the card before this scrub runs.
    'evoked',
    // Deck D — `impended` is the same kind of cast-time fact: the time counters
    // it seeds are the permanent's; the flag must not follow it anywhere.
    'impended',
    // 0.7.19 — `milledTurn` records a LIBRARY→GRAVEYARD move. A permanent that
    // reaches the battlefield is a new object (CR 400.7) and was not put
    // anywhere from a library, so the stamp must not ride along: without this a
    // creature Captain N'ghathrod stole, then lost, would be stealable again
    // out of the graveyard it died into.
    'milledTurn',
    // 0.8.4 S16 — "sacrifice it at the beginning of the next end step" is a
    // delayed trigger about THIS object (CR 400.7 again): a permanent that
    // leaves and returns is a new one the trigger does not know.
    'atNextEndStep',
    // 0.8.4 S18 — "if you cast it" (The One Ring) is a fact about ONE
    // entry, re-stamped by enterBattlefield from the entry's own context; a
    // reanimated Ring was not cast (CR 400.7).
    'wasCast', 'castFromZone', 'riotHaste', 'goads', 'detains', 'permanentKeywords', 'permanentAddedTypes', 'permanentAddedColors', 'sacrificeArchive', 'sharedExilePlayedTurn', 'graveyardObjectId','graveyardArrivalId','graveyardFromBattlefieldTurn','livingDeathExile', 'zoneChoiceMade', 'classLevel', 'attachedAt', 'chosenCardName','suspendId','suspendHaste','sagaEnteredTurn','unearthed','leavesToExile','sacrificeReturn','departureReturn','ringBearer',
    // EDHREC cluster 149 — facts about ONE visit: the life Soulgorger Orgg's
    // entry took, and a combat this creature assigns no damage in.
    'entryLifeLost', 'noCombatDamage',
    // EDHREC cluster 212 — a cast's origin stamps (foretell).
    'castFromExile', 'foretold',
    // EDHREC cluster 215 — monstrous is THIS object's designation (CR 400.7).
    'monstrous',
    // EDHREC cluster 227 — bargain is the cast's; enterBattlefield re-stamps it for a cast entry.
    'bargained',
    // EDHREC cluster 537 — and so is the kick, with the kickers it paid: a
    // permanent that entered without being cast was not kicked (CR 702.33d).
    'isKicked', 'kickedWith', 'kickCount',
    // EDHREC cluster 238 — and so is collected evidence.
    'evidenceCollected',
    // EDHREC cluster 563 — and behold cast stamps.
    'beheld', 'beheldSubtype',
    // EDHREC cluster 557 — and the optional waterbend paid (Katara, Seeking
    // Revenge), and the mana its cast spent (Toph, Greatest Earthbender).
    'additionalCostPaid', 'entryManaSpent',
    // EDHREC cluster 150 — which source's put brought THIS visit (Kodama).
    'putBy',
    // EDHREC cluster 549 — a ward this object gained (Tasha, Unholy Archmage's −2).
    'gainedWard'
  ].forEach(f => { if (f !== 'faceDown' || !clean.faceDownFront) delete clean[f]; });
  if(isClass(clean))clean.classLevel=1;
  return clean;
};

/**
 * 0.8.3 S15 — the permanents a clone may enter as a copy of, by its shape.
 * Both battlefields unless the card says "you control"; never itself.
 */
export const cloneCandidates = (state, card, controller, shape, ctx={}) => {
  const statics=computeStatics(state);
  const own = state?.[zoneKey(asSeat(controller, 'ai'), 'Battlefield')] || [];
  // EDHREC cluster 162 — "a creature an opponent controls" (Imposter Mech).
  // EDHREC cluster 363 — "any land card in a graveyard" (Echoing Deeps).
  const pool = shape.scope === 'graveyard' ? allOf(state, 'Graveyard') : shape.scope === 'own' ? own : shape.scope === 'opponent'
    ? opponentsOf(state, asSeat(controller, 'ai')).flatMap(seat => state?.[zoneKey(seat, 'Battlefield')] || []) : allOf(state, 'Battlefield');
  const typeOk = (c) => {
    const tl = effectiveTypeLine(c,statics).toLowerCase();
    if (shape.filter.includes('artifact or creature')) return /\bartifact\b|\bcreature\b/.test(tl);
    if (shape.filter === 'artifact or enchantment') return /\bartifact\b|\benchantment\b/.test(tl);
    if (shape.filter === 'equipment') return /\bequipment\b/.test(tl);
    if (shape.filter.includes('creature or planeswalker')) return /\bcreature\b|\bplaneswalker\b/.test(tl);
    if (/^artifact$/.test(shape.filter)) return /\bartifact\b/.test(tl);
    if (shape.filter==='land' || shape.filter==='land card') return /\bland\b/.test(tl);
    // EDHREC cluster 117 — Clever Impersonator: any nonland permanent.
    if (shape.filter==='nonland permanent') return !/\bland\b/.test(tl);
    if (shape.filter==='enchantment') return /\benchantment\b/.test(tl);
    if (shape.filter.includes('nontoken') && c.isToken) return false;
    if (/legendary/.test(shape.filter) && /\blegendary\b/.test(tl)) return false;
    return /\bcreature\b/.test(tl);
  };
  return pool.filter(c => !c.phasedOut && c.instanceId !== card.instanceId && typeOk(c) &&
    (!shape.flyingOnly || hasKeywordWithStatics(c,'flying',statics)) &&
    (!shape.minPower || (Number(effectiveStats(state, c).power) || 0) >= shape.minPower) &&
    (!shape.maxManaSpent || spellManaValue({...c,xValue:0}) <= (ctx.castEntry&&!card.isCopy ? Math.max(0,Number(card.castManaSpent)||0) : 0)));
};

/**
 * The clone's copiable values taken from `source` (CR 707.2), riders applied.
 *
 * 0.8.4 S16 — a source that is itself an until-end-of-turn copy (a Cursed
 * Mirror being Grave Titan) is copied AS what it is: a copy effect is part of
 * the copiable values (CR 707.3), where crew and animation — the other
 * writers of `original*` stamps — are not. `temporaryCopy` is the discriminator,
 * here and in tokenCopySpec.
 */
export const applyCloneOnto = (card, source, shape) => {
  const printedCard = stripUntilEndOfTurn(card);
  const printedType = String(source.temporaryCopy ? source.typeLine : (source.originalTypeLine ?? source.typeLine ?? '')).replace(/^token\s+/i, '');
  let typeLine = printedType;
  if (shape?.nonLegendary) typeLine = typeLine.replace(/\bLegendary\s+/i, '');
  const CARD_TYPES = /^(artifact|creature|enchantment|land|planeswalker|battle)$/i;
  (shape?.addTypes || []).forEach(t => {
    if (new RegExp(`\\b${t}\\b`, 'i').test(typeLine)) return;
    const dash = typeLine.indexOf('—');
    if (CARD_TYPES.test(t)) {
      // a card type joins the head, before "Creature" ("Artifact Creature")
      const head = (dash === -1 ? typeLine : typeLine.slice(0, dash)).trim().split(/\s+/).filter(Boolean);
      const at = head.findIndex(w => /^creature$/i.test(w));
      head.splice(at === -1 ? head.length : at, 0, t);
      typeLine = `${head.join(' ')}${dash === -1 ? '' : ` ${typeLine.slice(dash)}`}`.trim();
    } else {
      // a subtype ("an Assassin", "a Bird") joins the tail
      typeLine = dash === -1 ? `${typeLine} — ${t}` : `${typeLine} ${t}`;
    }
  });
  // EDHREC cluster 162 — "it's legendary in addition to its other types"
  // (Sakashima the Impostor), and Imposter Mech's "it's a Vehicle artifact
  // with crew 3 and it loses all other card types" (its supertypes stay).
  if (shape?.legendary && !/\blegendary\b/i.test(typeLine)) typeLine = `Legendary ${typeLine}`;
  if (shape?.vehicleCrew) {
    const supertypes = (typeLine.split('—')[0].match(/\b(Legendary|Snow|World|Basic)\b/gi) || []);
    typeLine = [...supertypes, 'Artifact'].join(' ') + ' — Vehicle';
  }
  // EDHREC cluster 332 — Machine God's Effigy: an artifact, not a creature.
  if (shape?.artifactOnly) {
    const supertypes = (typeLine.split('—')[0].match(/\b(Legendary|Snow|World|Basic)\b/gi) || []);
    typeLine = [...supertypes, 'Artifact'].join(' ');
  }
  const printedPower = source.temporaryCopy || source.originalPower === undefined ? source.power : source.originalPower;
  const printedToughness = source.temporaryCopy || source.originalToughness === undefined ? source.toughness : source.originalToughness;
  const copied = {
    ...card,
    ...(!shape?.untilEndOfTurn ? {copyOriginal:card.copyOriginal || Object.fromEntries(
      ['name','typeLine','power','toughness','loyalty','color','colors','manaCost','cmc','rulesText','imageUrl','keywords','cardFaces','layout']
        .map(field=>[field,printedCard[field] ?? null]))} : {}),
    name: source.name,
    typeLine,
    power: printedPower,
    toughness: printedToughness,
    loyalty: source.loyalty,
    color: source.color, colors: source.colors,
    manaCost: source.manaCost, cmc: source.transformFaceIndex===1?0:source.cmc,
    rulesText: source.rulesText || '',
    imageUrl: source.imageUrl || card.imageUrl || '',
    keywords: source.keywords,
    cardFaces: source.cardFaces,
    layout: source.layout,
    copyAddedAbilities: [...(source.copyAddedAbilities||[]),...(shape?.addedAbilities||[])],
    cloneOf: source.name,
    printedName: card.printedName || card.name
  };
  // Dominion Saboteur: it enters with the counters of what it copies too (enterBattlefield).
  if (shape?.copyCounters) copied.entryCopyCounters = normalizeCounters(source);
  if(shape?.addedAbilities?.length)copied.rulesText=[copied.rulesText,...shape.addedAbilities].filter(Boolean).join('\n');
  // EDHREC cluster 332 — Flesh Duplicate: vanishing N when the copied
  // creature has none, its time counters with it.
  if (shape?.vanishingIfAbsent && !/\bvanishing\b/i.test(String(source.rulesText || ''))) {
    const n = shape.vanishingIfAbsent, words = ['zero','one','two','three','four','five','six','seven','eight','nine','ten'];
    const line = `Vanishing ${n} (This permanent enters with ${words[n] || n} time counters on it. At the beginning of your upkeep, remove a time counter from it. When the last is removed, sacrifice it.)`;
    copied.rulesText = [copied.rulesText, line].filter(Boolean).join('\n');
    copied.copyAddedAbilities = [...copied.copyAddedAbilities, line];
    copied.counters = { ...normalizeCounters(copied), time: Math.max(Number(normalizeCounters(copied).time) || 0, n) };
  }
  // EDHREC cluster 162 — the clone's own name (Chameleon; Sakashima the
  // Impostor), its own other abilities (Sakashima of a Thousand Faces: every
  // printed line but the copy line), and Imposter Mech's crew.
  if (shape?.keepName) copied.name = printedCard.printedName || printedCard.name;
  if (shape?.keepOtherAbilities) {
    const own = String(printedCard.rulesText || '').split('\n').map(line => line.trim())
      .filter(line => line && !/\benter(?: the battlefield)?(?: tapped)? as a copy of\b/i.test(line));
    copied.rulesText = [String(copied.rulesText || '').trim(), ...own].filter(Boolean).join('\n');
    copied.copyAddedAbilities = [...copied.copyAddedAbilities, ...own];
  }
  if (shape?.vehicleCrew) copied.rulesText = [String(copied.rulesText || '').trim(), `Crew ${shape.vehicleCrew}`].filter(Boolean).join('\n');
  // EDHREC cluster 363 — Vizier of Many Faces' embalmed token keeps the embalm
  // exceptions over the copy: no mana cost, white, a Zombie.
  if (shape?.embalmedRider && card.embalmed) {
    Object.assign(copied, { manaCost: '', cmc: 0, colors: ['W'], color: 'white' });
    if (!/\bZombie\b/.test(copied.typeLine.split('—')[1] || '')) copied.typeLine = copied.typeLine.includes('—') ? `${copied.typeLine} Zombie` : `${copied.typeLine} — Zombie`;
  }
  // 0.8.4 S16 — "except it has haste": written into the copy's text, and into
  // its keyword array when the source carries one (hasKeyword reads the array
  // FIRST and an array's presence ends the search — a fixture source with no
  // array keeps the text fallback, which the text now satisfies).
  if (shape?.keywords?.length) {
    const add = shape.keywords.map(k => k.charAt(0).toUpperCase() + k.slice(1));
    // EDHREC cluster 533 — a keyword the source already lists is not written twice.
    const unlisted = add.filter(k => !(Array.isArray(source.keywords) && source.keywords.some(have => String(have).toLowerCase() === k.toLowerCase())));
    copied.rulesText = [String(copied.rulesText || '').trim(), unlisted.join(', ')].filter(Boolean).join('\n');
    if (Array.isArray(source.keywords)) copied.keywords = [...new Set([...source.keywords, ...add])];
    else delete copied.keywords;
  }
  // 0.8.4 S16 — until end of turn: the printed values ride as `original*`
  // stamps for stripUntilEndOfTurn to restore, on the Y1 convention (null =
  // "no printed value; delete the field"): the mirror has no power, and a
  // copy that left a 6/6 artifact behind at cleanup would be the strand this
  // engine's temporary.js header warns about.
  if (shape?.untilEndOfTurn) {
    const stamp = (v) => (v === undefined ? null : v);
    // 0.8.4 S16 — a stamp already on the card WINS. A permanent that is
    // already an until-end-of-turn copy and becomes another one (Shifting
    // Woodland activated twice in a turn), or one crewed or animated this
    // turn, carries stamps that name the PRINTED values; stamping the current
    // values over them would make cleanup restore the first copy (or the
    // animated type line) forever — the strand temporary.js's header warns
    // about. An entering clone (Cursed Mirror) has none: freshOnEntry
    // scrubbed them, so every stamp below is its own.
    const keep = (field, v) => (card[field] !== undefined ? card[field] : v);
    Object.assign(copied, {
      originalName: keep('originalName', stamp(card.name)),
      originalLoyalty: keep('originalLoyalty', stamp(card.loyalty)),
      originalCloneOf: keep('originalCloneOf', stamp(card.cloneOf)),
      originalCopyAddedAbilities: keep('originalCopyAddedAbilities', stamp(card.copyAddedAbilities)),
      originalTypeLine: keep('originalTypeLine', String(card.typeLine || '')),
      originalPower: keep('originalPower', stamp(card.power)),
      originalToughness: keep('originalToughness', stamp(card.toughness)),
      originalRulesText: keep('originalRulesText', stamp(card.rulesText)),
      originalManaCost: keep('originalManaCost', stamp(card.manaCost)),
      originalCmc: keep('originalCmc', stamp(card.cmc)),
      originalColor: keep('originalColor', stamp(card.color)),
      originalColors: keep('originalColors', stamp(card.colors)),
      originalImageUrl: keep('originalImageUrl', stamp(card.imageUrl)),
      originalKeywords: keep('originalKeywords', stamp(card.keywords)),
      originalCardFaces: keep('originalCardFaces', stamp(card.cardFaces)),
      originalLayout: keep('originalLayout', stamp(card.layout)),
      temporaryCopy: true
    });
  }
  return copied;
};

/**
 * EDHREC cluster 533 — the engine seat's token for Brudiclad: the one whose
 * printed power and toughness, taken by every other token, adds the most to
 * the board (a noncreature token counts as nothing, and becomes that
 * creature); the newest of a tie. Null — no token chosen — when no choice
 * would make its tokens bigger in total.
 */
export const tokenLikenessPick = (state, tokens) => {
  const size = c => (/\bcreature\b/i.test(String(c.temporaryCopy ? c.typeLine : c.originalTypeLine ?? c.typeLine ?? ''))
    ? (Number(c.temporaryCopy || c.originalPower === undefined ? c.power : c.originalPower) || 0) + (Number(c.temporaryCopy || c.originalToughness === undefined ? c.toughness : c.originalToughness) || 0) : 0);
  const gain = t => tokens.reduce((n, o) => n + (o.instanceId === t.instanceId ? 0 : size(t) - size(o)), 0);
  const best = [...tokens].sort((a, b) => gain(b) - gain(a) || (b.enteredAt ?? 0) - (a.enteredAt ?? 0))[0];
  return best && gain(best) > 0 ? best : null;
};

/** The counters a copy enters with on top of its own, as entry overrides (Spark Double, Altered Ego). */
const copyCounterOverrides = shape => ({
  ...(shape?.extraCounter ? { extraCopyCounter: shape.extraCounter, ...(shape.extraCounterX ? { extraCopyCounterX: true } : {}), ...(shape.extraCounterIfCreature ? { extraCopyCounterIfCreature: true } : {}) } : {}),
  ...(shape?.extraLoyalty ? { extraCopyLoyalty: shape.extraLoyalty } : {})
});
const bestCloneTarget = (candidates) => [...candidates].sort((a, b) =>
  ((Number(b.power) || 0) + (b.cmc || 0)) - ((Number(a.power) || 0) + (a.cmc || 0)))[0];

/**
 * 0.9.2 — THE ENTRY STAMPING CHAIN. One function; both entry paths call it.
 *
 * THE PROJECT'S OWN RULE, and this is the evidence for it: a funnel must own
 * its invariant, not delegate it to call sites. `enterBattlefield` was "THE
 * single battlefield-entry path" in its own docstring and in name only —
 * `CREATE_TOKEN` appended straight to the battlefield array — so every duty of
 * entering was re-implemented inside the token block ONE AT A TIME, each after
 * its own live bug report: `seedEnterCounters` (0.7.23 ZO), the `tokenEnters`
 * event (0.6.2) and then the per-token `etb` (0.7.6 V4), the entry ordinal
 * (0.8.5 S19), the delayed sacrifice stamp (0.8.4 S16). Four patches across
 * four releases, and the fifth arrived from a real game on 0.9.1: two token
 * copies of Roaming Throne were never asked to choose a creature type
 * (CR 614.12) and were inert as Thrones for the rest of the game. Delegation
 * does not hold. So the chain is written once, here, and a duty added to it is
 * added to both paths forever.
 *
 * NOTHING IS OMITTED FOR A TOKEN, and no caller judges what applies: every
 * helper below is its own discriminator. `withStartingLoyalty` returns the
 * card untouched when there is no printed loyalty — a token has none unless it
 * copied a planeswalker, and `tokenCopySpec` now carries `loyalty` when it
 * did; `withFirstLoreCounter` when it is not a Saga; `seedEnterCountersX` and
 * `diceEntrySeed` when the text prints no such clause; the CR 614.1c
 * replacement pass when the board holds no replacement.
 *
 * The two things that genuinely DIFFER are the callers' and are stated at both
 * call sites rather than silently dropped here:
 *  · the ETB. `enterBattlefield` fires one `etb` for the card it inserted;
 *    `CREATE_TOKEN` fires one `tokenEnters` per BATCH ("one or more tokens")
 *    and one `etb` per TOKEN, under a nesting cap. This function fires none,
 *    so neither path can fire twice.
 *  · `freshOnEntry`. A card arriving from another zone is a new object and
 *    must lose its previous life (CR 400.7); a token is minted new and has no
 *    previous life to scrub. That scrub therefore stays in `enterBattlefield`,
 *    above the shaping literal it belongs to.
 *
 * `card` is already SHAPED by its caller — counters/tapped/summoningSickness
 * decided, `wasCast` stamped, `timesKicked` handed in for this entry only.
 *
 * Returns `{ card, logs, choice, entryOrdinal, rolled }`:
 *   card         the stamped card, ready to push onto the battlefield
 *   logs         this entry's lines, in the order they must appear
 *   choice       a `pendingAsEntersChoice` for a human seat, else null. The
 *                caller parks it with `queueAsEntersChoices`, which is what
 *                lets a BATCH of choices survive a single slot
 *   entryOrdinal the ordinal this card took (0.8.5 S19); the caller writes it
 *                back to `state.entryOrdinal`, threading `ordinal` for a batch
 *   rolled       how many dice the entry roll rolled, so the caller can emit
 *                `diceRolled` once the permanent is actually on the battlefield
 */
export const stampEntering = (state, card, controller, {
  // A pre-entry continuation supplies the confirmed answer here. The entry
  // chain stamps it before observers run and does not open the question again.
  // Legacy entry paths without a continuation still choose their default.
  asEntersAnswer = undefined,
  riotAnswer = undefined,
  // Where the card came from (`{ zone, seat }`) and how many creatures convoked
  // it, for the counts that ask (`entryCountOf`).
  from = null, convoked = 0,
  // Loyalty counters beyond a planeswalker's own (Spark Double): with the
  // starting loyalty, so before the counter replacements (CR 614.1c).
  extraLoyalty = 0,
  // The running entry ordinal, for a BATCH: each token of one mint takes its
  // own, in mint order, so the last minted is the newest. Defaults to the
  // state's counter, which is the single-entry case.
  ordinal = undefined
} = {}) => {
  const seat = asSeat(controller, 'ai');
  const logs = [];
  // EDHREC cluster 534 — daybound (CR 702.145b): while it's night, the
  // permanent enters transformed (its back face's loyalty and seeds below).
  {
    const night = dayboundEntryFace(state, card);
    if (night !== card) { logs.push(`"${String(card.name).split(' // ')[0]}" enters transformed as "${night.name}" — it is night.`); card = night; }
  }
  // 0.7.19 — seedEnterCountersX reads the PRE-entry battlefield (the entering
  // card is excluded by id anyway) and sits inside this chain so the CR 614.1c
  // replacement pass below still sees what it seeded.
  const entryChoice=asEntersChoice(card);
  // A chosen type that sizes entry counters must be fixed before the counter
  // replacement pass. Humans reach this point through the pre-entry choice.
  if(chosenTypeEntryCounterOf(card)){
    asEntersAnswer=asEntersAnswer||defaultAsEntersAnswer(state,seat,entryChoice);
    card={...card,chosenType:asEntersAnswer};
  }
  const first=entryChoice?.kind==='chapter'?Number(asEntersAnswer||defaultAsEntersAnswer(state,controller,entryChoice)):1;
  // EDHREC cluster 544 — and a battle with its printed defense (CR 310.4b).
  // EDHREC cluster 547 — …and the loyalty a planeswalker's own entry line adds
  // to its starting loyalty (Ral, Leyline Prodigy), once that is on it.
  const freshLoyalty = card?.counters?.loyalty === undefined;
  let cardToInsert = withFirstLoreCounter(withStartingDefense(withStartingLoyalty(
    seedEnterCountersFromBoard(seedBloodthirst(seedEnterCountersX(seedWebSlingEntry(seedKickedEntry(seedEnterCounters(card), state, controller)), state, controller, { from, convoked }), state, controller), state, controller))),first);
  if (freshLoyalty) cardToInsert = seedSpellLoyalty(cardToInsert, state, controller);
  if (extraLoyalty && isPlaneswalker(cardToInsert)) cardToInsert = { ...cardToInsert, counters: { ...normalizeCounters(cardToInsert), loyalty: loyaltyOf(cardToInsert) + extraLoyalty } };
  // EDHREC cluster 389 — Solemnity: an artifact, creature, enchantment or land
  // enters with no counters (a planeswalker keeps its loyalty).
  if (Object.values(normalizeCounters(cardToInsert)).some(n => Number(n) > 0) && permanentCounterLock(state, cardToInsert)) {
    logs.push(`"${cardToInsert.name}" enters with no counters ("${permanentCounterLock(state, cardToInsert).name}").`);
    cardToInsert = { ...cardToInsert, counters: {} };
  }
  if(isSaga(cardToInsert))cardToInsert={...cardToInsert,sagaEnteredTurn:sagaTurn(state)};
  // EDHREC cluster 380 — "This creature enters prepared." (engine/prepare.js).
  if(entersPrepared(cardToInsert)){cardToInsert={...cardToInsert,prepared:true,preparedSerial:1};
    logs.push(`"${cardToInsert.name}" enters prepared: its controller may cast a copy of "${cardToInsert.cardFaces[1].name}".`);}
  // The seeder has spent it; the permanent that stays on the battlefield must
  // not carry it, or the next entry would seed a second helping.
  if (cardToInsert.timesKicked !== undefined) {
    cardToInsert = { ...cardToInsert };
    delete cardToInsert.timesKicked;
  }
  // EDHREC cluster 247 — and sunburst's colors.
  if (cardToInsert.castColorsSpent !== undefined) {
    cardToInsert = { ...cardToInsert };
    delete cardToInsert.castColorsSpent;
  }
  // EDHREC cluster 250 — and a granted bloodthirst.
  if (cardToInsert.grantedBloodthirst !== undefined) {
    cardToInsert = { ...cardToInsert };
    delete cardToInsert.grantedBloodthirst;
  }

  // 0.7.19 — Neverwinter Hydra: "As this creature enters, roll X d6. It enters
  // with a number of +1/+1 counters on it equal to the total of those results."
  //
  // A CR 614.1c entry replacement like seedEnterCounters right above, and it
  // sits in the same chain for the same reason: the counters must exist before
  // the replacement pass below, or a Doubling Season would not see them.
  //
  // X is the cast's X, which freshOnEntry deliberately preserves. X = 0 rolls
  // NOTHING (CR: zero dice), seeds nothing, emits no event and — since 0.9.2's
  // third fix pass — SAYS nothing either: an honest zero, not a refusal. A
  // token copy has no X at all, so it is that honest zero (CR 707.2: a copy of
  // a permanent copies no X), which is why this belongs in the shared chain
  // rather than behind a "cards only" gate.
  //
  // The silence is the fix for what that chain made visible. 2d51bcd claimed
  // this roll "seeds nothing and emits no event" for a token, and both halves
  // were true — but it still pushed TWO lines the token path had never
  // written, `[Dice] AI rolls no dice for "…"` and `[Dice] "…": the results
  // total 0 …`, on every token copy of a card that prints an entry roll (the
  // corpus has one, and an Esix-style copy reaches it at TWO seats). Nothing
  // happened, so nothing is reported. A line that narrates a non-event is the
  // same defect as a line that contradicts the next one, which is why the
  // totals line below is worded the way it is.
  //
  // `performRoll` is what makes a Barbarian Class on the same battlefield
  // apply here too, which is the whole point of routing every roll site
  // through one function.
  const entrySeed = diceEntrySeed(cardToInsert);
  let rolled = 0;
  if (entrySeed) {
    const count = entrySeed.countFrom === 'x'
      ? Math.max(0, parseInt(cardToInsert.xValue, 10) || 0)
      : entrySeed.countFrom;
    const roll = performRoll(state, controller, entrySeed.sides, count);
    rolled = roll.results.length;
    if (rolled > 0) {
      logs.push(...rollLogLines(roll, {
        controller, sides: entrySeed.sides, label: cardToInsert.name
      }));
    }
    const total = roll.kept.reduce((n, v) => n + v, 0);
    if (total > 0) {
      const counters = { ...normalizeCounters(cardToInsert) };
      counters['+1/+1'] = (counters['+1/+1'] || 0) + total;
      cardToInsert = { ...cardToInsert, counters };
    }
    // States what the ROLL produced, not what finally lands: the CR 614.1c
    // replacement pass a few lines below may double it, and it logs its own
    // note when it does. A line that can be contradicted by the next one is
    // worse than no line at all.
    if (rolled > 0) {
      logs.push(`[Dice] "${cardToInsert.name}": the results total ${total} — that many +1/+1 counters as it enters.`);
    }
  }

  const riots=entryRiotCount(state,cardToInsert,controller);
  if(riots){
    const count=riotAnswerCount(riotAnswer,riots),counters={...normalizeCounters(cardToInsert)};
    if(count)counters['+1/+1']=(counters['+1/+1']||0)+count;
    cardToInsert={...cardToInsert,counters,...(count<riots?{riotHaste:true}:{})};
    logs.push(`[Riot] "${cardToInsert.name}": ${riotChoices(riots)[riots-count]}.`);
  }
  // EDHREC cluster 253 — unleash: the counter unless declined (an engine
  // seat unleashes; the human answered the entry choice).
  else if(printedUnleash(cardToInsert)){
    const unleashed=riotAnswer!==UNLEASH_CHOICES[1];
    if(unleashed)cardToInsert={...cardToInsert,counters:{...normalizeCounters(cardToInsert),'+1/+1':(normalizeCounters(cardToInsert)['+1/+1']||0)+1}};
    logs.push(`[Unleash] "${cardToInsert.name}": ${unleashed?'unleashed — it enters with a +1/+1 counter and can\'t block while it has one':'not unleashed'}.`);
  }
  // EDHREC cluster 257 — tribute (engine/tribute.js): the named opponent
  // pays or declines; an engine seat by its policy, a human by the answer.
  const tribute=printedTribute(cardToInsert);
  if(tribute){
    const choice=tributeChoiceOf(state,cardToInsert,seat);
    const opponent=choice?.kind==='opponent'?(choice.options.includes(riotAnswer)?riotAnswer:choice.options[0]):choice?.opponent||null;
    const answered=tributeChoices(tribute).includes(riotAnswer)&&choice?.kind==='pay';
    const paid=!!opponent&&(answered?riotAnswer===tributeChoices(tribute)[0]:tributePays(cardToInsert,tribute));
    cardToInsert={...cardToInsert,tributePaid:paid,...(paid?{counters:{...normalizeCounters(cardToInsert),'+1/+1':(normalizeCounters(cardToInsert)['+1/+1']||0)+tribute}}:{})};
    logs.push(opponent?`[Tribute] "${cardToInsert.name}": ${labelFor(opponent)} ${paid?`pays the tribute — ${tribute} +1/+1 counter${tribute===1?'':'s'} on it`:'doesn\'t pay the tribute'}.`
      :`[Tribute] "${cardToInsert.name}": no opponent can pay the tribute.`);
  }

  // 0.5.1 — CR 614.1c meets the replacement layer: counters a permanent
  // ENTERS with (and a planeswalker's starting loyalty — the canonical
  // Doubling Season ruling) are counters being PUT on it, but they are
  // stamped on the card object above and never exist as an ADD_COUNTER
  // mutation, so the layer in front of applyMutations' switch never saw
  // them. Ask it directly, with the side given explicitly; the entering
  // card itself is not yet in `state`, so its own text cannot replace its
  // own entry, which is CR-correct.
  //
  // 0.9.2 — and a TOKEN entering with counters is the same ruling: a Scute
  // Swarm copy or a Hydra token under a Doubling Season enters doubled. The
  // token path never ran this pass, which is why it did not.
  {
    const enterReplacements = collectReplacements(state);
    if (enterReplacements.length > 0) {
      const seeded = normalizeCounters(cardToInsert);
      const grown = { ...seeded };
      const notes = [];
      Object.keys(seeded).forEach(type => {
        // EDHREC cluster 159 — the entering permanent's controller is who puts
        // them (the Vorinclex ruling: a planeswalker's starting loyalty
        // doubles for its controller and halves for that player's opponent).
        const res = replaceCounterAmount(state, controller, cardToInsert, type, seeded[type], enterReplacements, controller);
        grown[type] = res.amount;
        notes.push(...res.notes);
      });
      if (notes.length > 0) {
        cardToInsert = { ...cardToInsert, counters: grown };
        logs.push(...notes);
      }
    }
  }

  // 0.7.9 X2 — a choice the engine cannot OFFER should be visible, not silent.
  //
  // Reported live: "Serra's Emissary did ETB with no option to pick what card
  // type I and my creatures gain protection from." It is a real CR 614.12
  // choice, but `asEntersChoice` only serves domains with working readers.
  // Serra's Emissary still falls outside because protection from a chosen
  // card type is unserved. The player and nonland-card-name domains now have
  // complete readers and wait for a real answer before the permanent enters.
  //
  // WHY A LOG LINE AND NOT THE CHOICE. Offering it would be worse. Serra's
  // payoff is "protection from the chosen card type", and protection is
  // implemented for COLOURS only: `protectionFrom` returns [] even with the
  // type stamped, `hasKeyword(card,'protection')` is false because Scryfall
  // gives the card keywords ["Flying"], and statics.js has no channel for
  // granting protection to "creatures you control" at all. A modal that
  // changes nothing is the rule-9 half-resolve this project fears most — and
  // the coverage report scores an as-enters clause served on nothing more than
  // `asEntersChoice() != null`, so shipping the prompt alone would BUY a
  // coverage point for a field no code reads and hide the card from the
  // roadmap that would remind anyone to finish it.
  //
  // So: claim nothing, and say so out loud. One line, no coverage movement.
  const entersChoice = asEntersChoice(cardToInsert);
  let choice = null;
  if (!entersChoice && /\bas\s+(this|[^,.]{0,40})\s*\w*\s*enters[^.]*,\s*choose\b/i.test(cardToInsert.rulesText || '')) {
    logs.push(`"${cardToInsert.name}" asks you to choose as it enters — the engine cannot make that choice yet, so it has no effect.`);
  }
  // 0.5.0 B2 / CR 614.12 — "As ~ enters, choose …" is a REPLACEMENT, applied
  // as the permanent enters, so it is stamped BEFORE the card reaches the
  // battlefield array. A trigger would use the stack and leave a window in
  // which Cavern of Souls is in play with no chosen type; there is no such
  // window here. Sits beside seedEnterCounters, which is CR 614.1c and has
  // been doing exactly this since 0.2.x.
  if (entersChoice) {
    // CR 614.12 grants the choice on EVERY entry — a card returning from a
    // blink or reanimation is a new object. (0.5.1 review: the old
    // `!chosenValueOf` guard made the choice once per LIFETIME, silently
    // keeping the stale answer and never reopening the prompt.) The
    // previous life's answer survives only as the DEFAULT for the fresh
    // choice, so the player's prompt reopens pre-filled with what they
    // picked last time rather than the engine's guess.
    const previous = chosenValueOf(cardToInsert);
    const fresh = { ...cardToInsert };
    delete fresh.chosenType;
    delete fresh.chosenColor;
    delete fresh.chosenMode;               // 0.6.5 K2 — same per-ENTRY rule
    delete fresh.chosenPlayer;
    delete fresh.chosenCardName;
    delete fresh.protector;                // EDHREC cluster 544 — a Siege's protector, per entry
    const answer = asEntersAnswer || (['player','cardName','chapter'].includes(entersChoice.kind)?null:previous)
      || defaultAsEntersAnswer(state, controller, entersChoice);
    cardToInsert = withAsEntersChoice(fresh, entersChoice.kind, answer);
    // The player gets to change it. The card is already stamped, so the game
    // is never in a state where the choice is missing — a default that can be
    // corrected is a different thing from the engine quietly deciding.
    // Asked of the SEAT the entry writes (see the clone gate in
    // enterBattlefield), and ONLY of a human seat: `pendingAsEntersChoice` is
    // the one member of PENDING_REQUEST_SLOTS with no entry in
    // ANSWER_SLOT_ORDER, so parking it for an AI seat would stop the table
    // (services/tableSeats.js states that invariant and pins it).
    // EDHREC cluster 544 — a Siege's protector is named before it enters (a
    // human with two or more opponents is asked then); with one opponent
    // there is nothing to choose, and nothing to change afterwards.
    if (entersChoice.protector) {
      logs.push(`[Battle] "${cardToInsert.name}" enters with ${defenseOf(cardToInsert)} defense — ${answer ? `${labelFor(answer)} protects it` : 'nobody is left to protect it'}.`);
    } else if (seatIsHuman(state, seat) && !asEntersAnswer) {
      choice = {
        cardId: cardToInsert.instanceId,
        cardName: cardToInsert.name,
        kind: entersChoice.kind,
        chosen: answer,
        // 0.9.2 — the seat whose battlefield the answer is written back to.
        // The slot's addressee spec has read `controller` first since wave 1;
        // it was simply never stamped, and the component's handler hardcoded
        // `playerBattlefield`.
        controller: seat,
        ...(entersChoice.nonland?{nonland:true}:{}),
        options: entersChoice.kind === 'cardName' ? cardNameOptions(state,controller,entersChoice) : entersChoice.kind === 'player' ? liveSeats(state) : entersChoice.kind === 'creatureType'
          ? creatureTypeOptions(state, controller, { complete: true })
          // 0.6.5 K2 — a named mode's options come off the card itself.
          : ['mode','chapter'].includes(entersChoice.kind)
            ? entersChoice.options
            // 0.8.4 S16 — a card type (Reflections of Littjara); EDHREC — or
            // the printed LIST of types (Cloud Key), when the card names them.
            : entersChoice.kind === 'cardType'
              ? (entersChoice.options || CARD_TYPES)
              : (entersChoice.options || COLORS)
      };
    } else {
      // 0.9.2 — SAY WHAT WAS CHOSEN, for every seat. An answer stamped by
      // `defaultAsEntersAnswer` logged nothing, so the reported game's log had
      // zero `[As enters]` lines against seven token mints and two Roaming
      // Throne casts, and read as "no trigger at all for either side" when the
      // opponent's Throne had in fact chosen. Which type an opponent's Throne
      // named is exactly the fact a player needs to know which triggers
      // double. The human's own line (`[As enters] "X": Elf.`, Tabletop's
      // handler) keeps its wording; this is its automatic sibling and names
      // the seat, because in a pod there are three of them.
      logs.push(`[As enters] "${cardToInsert.name}": ${answer} — ${labelFor(seat)} chooses.`);
    }
  }

  // 0.8.5 S19 — the ENTRY ORDINAL, the legend rule's own ordering field
  // (CR 704.5j's last tie-break keeps the newest duplicate). Battlefield
  // ARRAY ORDER is presentation-only — services/reorderBattlefield.js states
  // the invariant and names this rule as the one that must carry its own
  // field — so "which entered last" is stamped on the object from a counter
  // the state carries, never read off an index a cosmetic drag can change.
  // Stamped fresh on every entry (a returning card is a new object).
  const enteredAt = Math.max(ordinal ?? state.entryOrdinal ?? 0, nextEffectTimestamp(state)-1, card.enteredAt??0) + 1;
  cardToInsert = { ...cardToInsert, enteredAt, enteredTurn:turnOrdinal(state),controlledSinceUpkeep:state.upkeepsBegun?.[seat]||0 };

  return { card: cardToInsert, logs, choice, entryOrdinal: enteredAt, rolled };
};

// "This creature enters tapped if it's not your turn." (Eddymurk Crab): only then.
export const selfEntersTapped = (card, state = null, seat = null) => {
  const esc = value => String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const names = [card?.name, String(card?.name || '').split(',')[0]].filter(Boolean).map(esc);
  const self = [...names, 'this (?:creature|permanent|artifact|enchantment|land)'].join('|');
  const m = new RegExp(`(?:^|[.\\n]\\s*)(?:${self})\\s+enters(?:\\s+the\\s+battlefield)?\\s+tapped\\b(?!\\s+unless)(?: if ([^.\\n]+))?`, 'i').exec(String(card?.rulesText || ''));
  const when = m?.[1] && state && entryIfReader(m[1]);
  return !!m && (!when || !!when(card, state, seat));
};

const entryContext = ctx => Object.fromEntries(['castEntry','entryCastFrom','auraSpellEntry','entryCastCard','autoClone','exileOnResolve','rebound','deferStateBasedActions','forceStackTriggers','deferTriggerAnnouncement','tokenEtbDepth','enteredFrom','enteredFromById'].filter(key=>ctx[key]!==undefined).map(key=>[key,ctx[key]]));
const deferredEntryChoice = req => !!(req?.deferredEntry||req?.deferredBatch||req?.deferredMutation||req?.deferredTransaction);
const entryAnswer = (answers,key) => {const answer=answers?.find(a=>a.cardId===key);return answer?.chosenPlayer||answer?.chosenCardName||answer?.value;};
const addEntryAnswer = (answers,key,answer,kind) => [...(answers||[]).filter(a=>a.cardId!==key),
  {...(answers||[]).find(a=>a.cardId===key),cardId:key,[kind==='discardEntry'?'chosenDiscard':kind==='amplify'?'chosenAmplify':kind==='riot'?'chosenRiot':kind==='cardName'?'chosenCardName':kind==='player'?'chosenPlayer':'value']:answer}];
const amplifyAnswerFor = (answers, key) => answers?.find(a => a.cardId === key)?.chosenAmplify;
const riotAnswerFor=(answers,key)=>answers?.find(a=>a.cardId===key)?.chosenRiot;
const riotRequest=(state,card,controller,payload,choiceCard=card)=>{
 // EDHREC cluster 253 — unleash rides the same request, with its own heading.
 // EDHREC cluster 257 — and tribute, answered by the seat the choice names.
 const {seat,options,heading,playerOptions,tributeOpponents}=entryChoiceOf(state,choiceCard,controller)||{seat:controller,options:[]};
 return {kind:'riot',cardId:generateInstanceId('riot_choice'),cardName:choiceCard.name,choiceCard,controller,
   chosen:null,options,...(heading?{heading}:{}),...(playerOptions?{playerOptions,tributeOpponents}:{}),...(seat!==controller?{audience:seat}:{}),...payload};
};
// EDHREC cluster 544 — a Siege's protector among one opponent is no question (`state` and `seat` say how many there are).
const mustChooseBeforeEntry = (card,state=null,seat=null) => !!chosenTypeEntryCounterOf(card)||(['player','cardName','chapter','number'].includes(asEntersChoice(card)?.kind)&&
  !(asEntersChoice(card).protector&&state&&protectorCandidates(state,seat).length<2));
const deferredEntryRequest = (state,card,controller,payload,choiceCard=card) => {
  const choice=asEntersChoice(choiceCard);
  return {cardId:generateInstanceId('entry_choice'),cardName:choiceCard.name,controller,...choice,chosen:null,
    ...(choice.kind==='chapter'||chosenTypeEntryCounterOf(choiceCard)?{choiceCard}:{}),
    ...(choice.kind==='cardName'?{options:[...new Set([...cardNameOptions(state,controller,choice),
      ...cardNameChoicesForCard(choiceCard,choice)])]}:choice.kind==='player'?{playerOptions:choice.protector?protectorCandidates(state,controller):liveSeats(state)}:
      {options:choice.kind==='creatureType'?creatureTypeOptions(state,controller,{complete:true}):
        choice.kind==='cardType'?(choice.options||CARD_TYPES):choice.kind==='color'?(choice.options||COLORS):choice.options||[]}),...payload};
};
export const auraAttachmentAnswer = (answers,key) => answers?.find(answer=>answer.entryKey===key)?.attachment;
const addAuraAttachmentAnswer = (answers,key,attachment) => [
  ...(answers||[]).filter(answer=>answer.entryKey!==key),{entryKey:key,attachment}
];

/** A deferred move may claim only the same object in its original zone. */
export const entryOriginOf = (state,card,zone=null) => {
  const zoneKey=zone||['Hand','Battlefield','Graveyard','Exile','Library']
    .flatMap(suffix=>seatsOf(state).map(side=>`${side}${suffix}`))
    .find(key=>(state[key]||[]).some(candidate=>candidate.instanceId===card.instanceId));
  return zoneKey?{zoneKey,cardId:card.instanceId,
    ...(card.graveyardObjectId?{graveyardObjectId:card.graveyardObjectId}:{}),
    ...(card.graveyardArrivalId?{graveyardArrivalId:card.graveyardArrivalId}:{}),
    ...(card.sacrificeReturn?{sacrificeReturnId:card.sacrificeReturn.id}:{}),
    ...(card.departureReturn?{departureReturnId:card.departureReturn.id}:{}),
    ...(card.enteredAt!==undefined?{enteredAt:card.enteredAt}:{})}:null;
};
export const entryOriginStillPresent = (state,origin) => {
  if(!origin)return true;
  const card=(state[origin.zoneKey]||[]).find(candidate=>candidate.instanceId===origin.cardId);
  return !!card&&(!origin.graveyardObjectId||card.graveyardObjectId===origin.graveyardObjectId)&&
    (!origin.graveyardArrivalId||card.graveyardArrivalId===origin.graveyardArrivalId)&&
    (!origin.sacrificeReturnId||card.sacrificeReturn?.id===origin.sacrificeReturnId)&&
    (!origin.departureReturnId||card.departureReturn?.id===origin.departureReturnId)&&
    (origin.enteredAt===undefined||card.enteredAt===origin.enteredAt);
};

export const deferAuraEntryMutation = (state,card,auraController,mutation,effectController,ctx,
  {answerKey,options,eligibleHosts,origin}={}) => queueAsEntersChoices(state,[{
    cardId:generateInstanceId('aura_entry_choice'),cardName:card.name,choiceCard:card,
    controller:auraController,kind:'auraAttachment',chosen:null,options,
    deferredMutation:{mutation,controller:effectController,context:entryContext(ctx),answerKey,eligibleHosts,origin}
  }]);

// Decide every required entry choice before any source in this mutation is
// removed. The stored identities keep a resumed batch from acquiring new cards
// or a creature that entered while its choices were parked.
const preflightMutationEntries = (state,entries,mutation,effectController,ctx) => {
  const origins=mutation.entrySources||entries.map(entry=>entry.origin||entryOriginOf(state,entry.card)).filter(Boolean);
  const eligibleHosts=mutation.entryEligibleHosts||auraEntryHostRefs(ctx.entryReplacementState||state);
  let preparedMutation={...mutation,entrySources:origins,entryEligibleHosts:eligibleHosts};
  const ready=[],blocked=[];
  for(const entry of entries){
    const key=entry.key??entry.card.instanceId;
    const origin=origins.find(source=>source.cardId===entry.card.instanceId);
    if(mutation.entrySources?.length&&(!origin||!entryOriginStillPresent(state,origin)))continue;
    const side=entry.controller;
    let own=entry.overrides||{},arriving=entry.card;
    const shape=!own.copyResolved&&cloneShapeOf(entry.card);
    if(shape){
      const candidates=cloneCandidates(state,entry.card,side,shape,ctx).filter(candidate=>shape.scope==='graveyard'||eligibleHosts.some(ref=>
        ref.kind==='permanent'&&ref.cardId===candidate.instanceId&&(ref.enteredAt??null)===(candidate.enteredAt??null)));
      const chosen=preparedMutation.cloneChoices?.[key];
      if(chosen===undefined&&candidates.length&&seatIsHuman(state,side))return {
        state:{...state,pendingCardPick:{type:'cardPick',zone:zoneKey(side,'Battlefield'),zones:cloneZonesFor(state,shape),
          candidateIds:candidates.map(candidate=>candidate.instanceId),count:1,min:0,action:'enterAsCopy',
          pickId:generateInstanceId('entry_clone'),sourceCardName:entry.card.name,
          label:`choose what "${entry.card.name}" enters as (Cancel enters it as itself)`,
          rider:{card:entry.card,controller:side,shape,batchReturn:preparedMutation,entryDeferred:true,entryContinuations:[]}}},
        pending:true,ready,blocked
      };
      const source=chosen===undefined?bestCloneTarget(candidates):candidates.find(candidate=>candidate.instanceId===chosen);
      const temp=!!(source&&shape.untilEndOfTurn);
      if(source&&!temp)arriving=applyCloneOnto(entry.card,source,shape);
      own={...own,copyResolved:true,tapped:!!(source&&shape.tapped)||own.tapped,
        ...(source?copyCounterOverrides(shape):{}),
        ...(temp?{copyUntilEndOfTurn:{source,shape}}:{})};
    }
    const card=entry.preparedCard||(own.copyUntilEndOfTurn?
      applyCloneOnto(freshOnEntry(arriving),own.copyUntilEndOfTurn.source,own.copyUntilEndOfTurn.shape):freshOnEntry(arriving));
    if (hasDiscardEntry(card)) {
      const reserved = ready.map(e => e.overrides?.discardEntryAnswer).filter(Boolean);
      const lands = discardEntryCards(state, card, side, reserved);
      const answer = discardEntryAnswer(preparedMutation.asEntersAnswers, key);
      if (answer === undefined && lands.length && seatIsHuman(state, side)) return {
        state: queueAsEntersChoices(state, [discardEntryRequest(state, entry.card, side, {
          deferredMutation: { mutation: preparedMutation, controller: effectController, context: entryContext(ctx), answerKey: key, origin }
        }, card, reserved)]), pending: true, ready, blocked
      };
      own = { ...own, discardEntryAnswer: answer ?? lands[0]?.instanceId ?? 'decline' };
    }
    const mutAmplify = amplifyOf(card);
    if (mutAmplify && own.amplifyAnswer === undefined) {
      const ampStatics = computeStatics(ctx.entryReplacementState || state);
      const candidates = amplifyCandidates(state[zoneKey(side, 'Hand')] || [], card, c => creatureTypeNames(c, ampStatics), c => creatureTypeNames(c, ampStatics));
      const answer = amplifyAnswerFor(preparedMutation.asEntersAnswers, key);
      if (answer === undefined && candidates.length && seatIsHuman(state, side)) return {
        state: queueAsEntersChoices(state, [{ kind: 'amplify', cardId: generateInstanceId('amplify_choice'), cardName: card.name,
          choiceCard: card, controller: side, chosen: null, options: candidates.map(c => c.instanceId), optionLabels: candidates.map(c => c.name),
          amplifyAmount: mutAmplify.amount,
          deferredMutation: { mutation: preparedMutation, controller: effectController, context: entryContext(ctx), answerKey: key, origin } }]),
        pending: true, ready, blocked
      };
      if (answer !== undefined) own = { ...own, amplifyAnswer: answer };
    }
    if(mustChooseBeforeEntry(card,state,side)&&seatIsHuman(state,side)&&!entryAnswer(preparedMutation.asEntersAnswers,key)){
      return {state:queueAsEntersChoices(state,[deferredEntryRequest(state,entry.card,side,{
        deferredMutation:{mutation:preparedMutation,controller:effectController,context:entryContext(ctx),answerKey:key,origin}
      },card)]),pending:true,ready,blocked};
    }
    own={...own,riotAnswer:riotAnswerFor(preparedMutation.asEntersAnswers,key)};
    if(humanEntryChoice(ctx.entryReplacementState||state,card,side,state)&&!own.riotAnswer)return {
      state:queueAsEntersChoices(state,[riotRequest(ctx.entryReplacementState||state,entry.card,side,{
        deferredMutation:{mutation:preparedMutation,controller:effectController,context:entryContext(ctx),answerKey:key,origin}
      },card)]),pending:true,ready,blocked};
    if(!isAura(card)){ready.push({...entry,card:arriving,overrides:{...own,asEntersAnswer:entryAnswer(preparedMutation.asEntersAnswers,key)}});continue;}
    const stored=auraAttachmentAnswer(preparedMutation.auraAttachments,key);
    const explicit=Object.hasOwn(own,'auraAttachment')?own.auraAttachment:
      Object.hasOwn(preparedMutation,'auraAttachment')?preparedMutation.auraAttachment:auraAttachmentFromFields(preparedMutation,state);
    let plan=auraEntryPlan(state,card,side,{attachment:stored===undefined?explicit:stored,eligibleHosts,mode:entry.mode||'effect'});
    if(plan.status==='choice'&&seatIsAi(state,side)){
      const attachment=defaultAuraAttachment(state,card,side,plan.options);
      preparedMutation={...preparedMutation,auraAttachments:addAuraAttachmentAnswer(preparedMutation.auraAttachments,key,attachment)};
      plan=auraEntryPlan(state,card,side,{attachment,eligibleHosts});
    }
    if(plan.status==='choice')return {state:deferAuraEntryMutation(state,card,side,preparedMutation,effectController,ctx,
      {answerKey:key,options:plan.options,eligibleHosts,origin}),pending:true,ready,blocked};
    if(plan.status==='blocked'){blocked.push(entry);continue;}
    ready.push({...entry,card:arriving,overrides:{...own,auraAttachment:plan.attachment,
      asEntersAnswer:entryAnswer(preparedMutation.asEntersAnswers,key)}});
  }
  return {state,ready,blocked,mutation:preparedMutation,pending:false};
};
// EDHREC cluster 134 — a library dig's finish. Its data names every pick, so a
// replay after an as-enters choice or an Aura's host choice (both park before
// anything moves) is this same finish. The picks go to the battlefield
// together — one entry batch, so "one or more" and landfall triggers see them
// as simultaneous — and to hand; the rest go where the card says.
const finishDig = (state, mut, controller, ctx) => {
  // EDHREC cluster 549 — the library read may be an opponent's (spec.from):
  // what enters is the controller's to control, the rest stays its owner's.
  const data = mut.data, side = data.controller, spec = data.spec, libKey = zoneKey(spec?.from || side, 'Library'), label = labelFor(side);
  const say = (s, line) => ({ ...s, logHistory: [...(s.logHistory || []), line] });
  if (!validDigSpec(spec) || !Array.isArray(data.picks) || !digStillLooked(state, data))
    return say(state, `"${data.sourceName}": the looked-at cards are no longer on top of the library — nothing moves.`);
  const library = state[libKey] || [], byId = new Map(library.map(c => [c.instanceId, c])), statics = computeStatics(state);
  const seen = new Set();
  const picked = spec.slots.flatMap((slot, i) => (data.picks[i] || []).filter(id => {
    const card = byId.get(id);
    if (seen.has(id) || !data.lookedIds.includes(id) || !card || !digCardMatches(card, slot, statics)) return false;
    seen.add(id);
    return true;
  }).map(id => ({ card: byId.get(id), slot })));
  const toField = picked.filter(p => p.slot.to === 'battlefield'), toHand = picked.filter(p => p.slot.to === 'hand');
  let entering = [], entryOverrides = { summoningSickness: true };
  let next = state;
  if (toField.length) {
    const entries = toField.map(({ card, slot }) => ({ card, controller: side, origin: entryOriginOf(state, card, libKey),
      overrides: { summoningSickness: true, ...(slot.tapped ? { tapped: true } : {}),
        // EDHREC cluster 349 — Winota's Human enters attacking the player the trigger's attacker attacks.
        ...(slot.attacking && slot.defender ? { enterAttacking: { defender: slot.defender } } : {}),
        ...(slot.entryCounters && (slot.entryCounters.mvMax === undefined || (Number(card.cmc) || 0) <= slot.entryCounters.mvMax) ? { entryCounters: { '+1/+1': slot.entryCounters.amount } } : {}) } }));
    const prep = preflightMutationEntries(state, entries, mut, controller, ctx);
    if (prep.pending) return prep.state;
    entering = prep.ready.map(entry => entry.card);
    for (const entry of prep.blocked) next = say(next, `[Aura] "${entry.card.name}" stays with the rest — it cannot enter attached.`);
    entryOverrides = { ...entryOverrides, auraAttachments: prep.mutation.auraAttachments, asEntersAnswers: prep.mutation.asEntersAnswers,
      eligibleHosts: prep.mutation.entryEligibleHosts,
      preparedEntries: prep.ready.map(entry => ({ ...entry, overrides: { ...entry.overrides, summoningSickness: true } })) };
  }
  const enteringIds = new Set(entering.map(c => c.instanceId)), handIds = new Set(toHand.map(p => p.card.instanceId));
  const rest = data.lookedIds.filter(id => !enteringIds.has(id) && !handIds.has(id)).map(id => byId.get(id));
  const restToHand = spec.rest.to === 'hand' ? rest : [];
  const restStays = rest.filter(c => !restToHand.includes(c));
  const bottom = spec.rest.to === 'bottom' ? restStays : [];
  const bottomIds = new Set(bottom.map(c => c.instanceId));
  const ordered = spec.rest.order === 'random' ? shuffle(bottom) :
    Array.isArray(data.restOrder) && data.restOrder.length === bottom.length && data.restOrder.every(id => bottomIds.has(id)) &&
      new Set(data.restOrder).size === bottom.length ? data.restOrder.map(id => byId.get(id)) : bottom;
  const leaving = new Set([...enteringIds, ...handIds, ...restToHand.map(c => c.instanceId), ...bottomIds]);
  next = { ...next, [libKey]: [...(next[libKey] || []).filter(c => !leaving.has(c.instanceId)), ...ordered] };
  // The hand: the picks, then whatever the rest clause sends there.
  const handCards = [...toHand.map(p => p.card), ...restToHand];
  for (const card of handCards) {
    const key = zoneKey(ownerOf(card, side), 'Hand');
    next = { ...next, [key]: [...(next[key] || []), card] };
  }
  if (toHand.length) next = say(next, spec.reveal === 'none'
    ? `${label} puts ${toHand.length} card${toHand.length === 1 ? '' : 's'} into their hand ("${data.sourceName}").`
    : `${label} puts ${toHand.map(p => `"${p.card.name}"`).join(', ')} into their hand ("${data.sourceName}").`);
  if (restToHand.length) next = say(next, `${label} puts ${restToHand.length === 1 ? 'the other card' : `${restToHand.length} other cards`} into their hand.`);
  if (!picked.length) next = say(next, `${label} takes nothing ("${data.sourceName}").`);
  if (entering.length) {
    next = say(next, `${label} puts ${entering.map(c => `"${c.name}"`).join(', ')} onto the battlefield ("${data.sourceName}").`);
    // What the entries wake waits until the rest has gone too (CR 603.3b): a card
    // drawn in between would be one of the rest, and leave the hand with it.
    next = enterBattlefieldBatch(next, entering, side, restStays.length && !bottom.length || spec.rest.to === 'shuffle' ? { ...ctx, forceStackTriggers: true } : ctx, entryOverrides);
  }
  if (bottom.length) next = say(next, `${bottom.length} card${bottom.length === 1 ? '' : 's'} go${bottom.length === 1 ? 'es' : ''} to the bottom of ${label}'s library${spec.rest.order === 'random' ? ' in a random order' : ''}.`);
  // The graveyard through MOVE_CARD, so Rest in Peace and the graveyard
  // observers see each card arrive. Putting cards there is not milling.
  const toGraveyard = spec.rest.to === 'graveyard' ? restStays : [];
  if (toGraveyard.length) next = applyMutations(next, toGraveyard.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', controller: side })),
    controller, { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true });
  // EDHREC cluster 543 — Dihada, Binder of Wills' −3: a Treasure for each
  // card of the rest that is in a graveyard now (one a replacement sent
  // elsewhere was not put there).
  if (spec.rest.perGraveyardToken === 'Treasure') {
    const arrived = toGraveyard.filter(c => (next[zoneKey(ownerOf(c, side), 'Graveyard')] || []).some(g => g.instanceId === c.instanceId)).length;
    if (arrived > 0) next = applyMutations(next, [{ type: 'EMIT_ATOMS_LIVE', controller: side, effects: [{ kind: 'token', amount: arrived, subtype: 'Treasure',
      typeLine: 'Token Artifact — Treasure', color: null, power: null, toughness: null, rulesText: '{T}, Sacrifice this token: Add one mana of any color.' }] }],
    controller, { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true });
  }
  // EDHREC cluster 543 — Tezzeret, Master of the Bridge's −8: the cards not
  // put onto the battlefield stay exiled.
  const toExile = spec.rest.to === 'exile' ? restStays : [];
  if (toExile.length) next = applyMutations(next, toExile.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'exile', controller: side })),
    controller, { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true });
  // EDHREC cluster 349 — what the slot put onto the battlefield gains until
  // end of turn (Winota's indestructible), and ", then shuffle" (Famished
  // Worldsire: the rest stayed in the library).
  const granted = picked.filter(p => p.slot.grant?.length && enteringIds.has(p.card.instanceId));
  // EDHREC cluster 555 — or until the dig's controller's next turn (Throne of the Dead Three).
  for (const p of granted) next = applyMutations(next, [p.slot.grantUntilNextTurn
    ? { type: 'GRANT_UNTIL_NEXT_TURN', cardIds: [p.card.instanceId], flags: p.slot.grant, controller: side, sourceName: data.sourceName }
    : { type: 'GRANT_TEMP', cardIds: [p.card.instanceId], flags: p.slot.grant }], controller,
    { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true });
  if (spec.rest.to === 'shuffle') next = say({ ...next, [libKey]: shuffle(next[libKey] || []) }, `${label} shuffles their library ("${data.sourceName}").`);
  // EDHREC cluster 540 — an Equipment put onto the battlefield this way may be
  // attached to a creature (Armored Skyhunter), or a reflexive ability
  // attaches one of them (Gilgamesh, Master-at-Arms): engine/attachMoves.js.
  if (data.attach && entering.length) next = attachDugEquipment(next, data, entering.map(c => c.instanceId), ctx);
  return next;
};
const hasDeferredClone = state => {const rider=state?.pendingCardPick?.rider;return !!(rider?.entryDeferred||rider?.entryTransaction||rider?.batchEntry);};
const hasDeferredEntry = state => deferredEntryChoice(state?.pendingAsEntersChoice)||hasDeferredClone(state);
const appendEntryContinuations = (state,continuations) => hasDeferredClone(state)?
  {...state,pendingCardPick:{...state.pendingCardPick,rider:{...state.pendingCardPick.rider,
    entryContinuations:[...(state.pendingCardPick.rider.entryContinuations||[]),...continuations]}}}:
  ({...state,pendingAsEntersChoice:{...state.pendingAsEntersChoice,
    continuations:[...(state.pendingAsEntersChoice?.continuations||[]),...continuations]}});
export const continueEntryInstructions = (state,continuations,ctx) => {
  let next=state;
  for(let i=0;i<continuations.length;i++){
    if(hasDeferredEntry(next))return appendEntryContinuations(next,continuations.slice(i));
    if(isInstructionParkKey(next.pendingResolutionChoice?.resumeKey)){
      const req=next.pendingResolutionChoice;
      return {...next,pendingResolutionChoice:{...req,payload:{...req.payload,continuations:[...(req.payload?.continuations||[]),...continuations.slice(i)]}}};
    }
    const step=continuations[i];next=applyMutations(next,step.mutations,step.controller,{...ctx,...step.context});
  }
  return next;
};

// Choices that determine an entering creature's size, name prohibition, or defender happen
// before entry or its observers. Continuations retain the rest of the resolving
// effect, so a later instruction cannot see a guessed choice.
export const completeAsEntersChoice = (state,answer,ctx={}) => {
  const req=state.pendingAsEntersChoice;
  if(!deferredEntryChoice(req))return state;
  const defender=req.kind==='attackingDefender'?req.defenderOptions?.[answer]:null;
  let originMissing=false;
  if(req.kind==='auraAttachment'){
    const deferred=req.deferredMutation||req.deferredTransaction||req.deferredEntry||req.deferredBatch;
    originMissing=!entryOriginStillPresent(state,deferred?.origin);
    const plan=auraEntryPlan(state,req.choiceCard||req.preparedAura,req.controller,{attachment:undefined,
      eligibleHosts:deferred?.eligibleHosts||deferred?.payload?.eligibleHosts||deferred?.overrides?.eligibleHosts});
    if(!originMissing&&plan.status==='choice'){
      const canonical=plan.options.find(option=>sameAuraAttachment(option,answer));
      if(!canonical)return JSON.stringify(req.options)===JSON.stringify(plan.options)?state:
        {...state,pendingAsEntersChoice:{...req,options:plan.options}};
      answer=canonical;
    }else answer=null;
  }else if(req.kind==='attackingDefender'){
    if(!Number.isInteger(answer)||!validAttackingDefender(state,req.controller,defender))return state;
  }else if(req.kind==='cardName'){
    const names=[...(req.options||[]),...cardNameChoicesForCard(ctx.cardNameCard,{nonland:req.nonland})];
    const canonical=names.find(name=>normalizeCardName(name)===normalizeCardName(answer));
    if(!canonical)return state;
    answer=canonical;
  }else if(req.kind==='player'){
    if(!req.playerOptions.includes(answer)||!liveSeats(state).includes(answer))return state;
  // EDHREC cluster 221 — devour: any subset of the offered permanents.
  // EDHREC cluster 560 — amplify: any subset of the matching cards in hand.
  }else if(req.kind==='devour'||req.kind==='amplify'){
    if(!Array.isArray(answer)||new Set(answer).size!==answer.length||answer.some(id=>!req.options?.includes(id)))return state;
  }else if(!req.options?.includes(answer))return state;
  let next={...state,pendingAsEntersChoice:nextAsEntersChoice(req),logHistory:[...state.logHistory,
    defender?`[Combat] "${req.cardName}" will enter attacking ${defender.cardId?`"${defender.name}"`:labelFor(defender.controller)}.`:
      req.kind==='auraAttachment'?`[Aura] "${req.cardName}": ${originMissing?'the original card is no longer in its source zone':answer?'attachment chosen':'no legal attachment remains'}.`:
        `[As enters] "${req.cardName}": ${req.kind==='player'?labelFor(answer):req.kind==='discardEntry'?req.optionLabels[req.options.indexOf(answer)]:
          req.kind==='devour'?(answer.length?`devours ${answer.map(id=>`"${req.optionLabels[req.options.indexOf(id)]}"`).join(', ')}`:'devours nothing'):
          req.kind==='amplify'?(answer.length?`reveals ${answer.map(id=>`"${req.optionLabels[req.options.indexOf(id)]}"`).join(', ')}`:'reveals nothing'):answer}.`]};
  if(req.deferredEntry){
    const {card,controller,context,overrides}=req.deferredEntry;
    next=enterBattlefield(next,card,controller,{...ctx,...context},{...overrides,
      ...(req.kind==='discardEntry'?{discardEntryAnswer:answer}:req.kind==='auraAttachment'?{auraAttachment:answer}:req.kind==='riot'?{riotAnswer:answer}:
        req.kind==='devour'?{devourAnswer:answer}:req.kind==='amplify'?{amplifyAnswer:answer}:{asEntersAnswer:answer})});
  }else if(req.deferredBatch){
    const {cards,controller,context,overrides,answerKey}=req.deferredBatch;
    next=enterBattlefieldBatch(next,cards,controller,{...ctx,...context},{...overrides,
      ...(req.kind==='auraAttachment'?{auraAttachments:addAuraAttachmentAnswer(overrides.auraAttachments,answerKey,answer)}:
        {asEntersAnswers:addEntryAnswer(overrides.asEntersAnswers,answerKey,answer,req.kind)})});
  }else if(req.deferredMutation){
    const {mutation,controller,context,answerKey}=req.deferredMutation;
    const answers=req.kind==='auraAttachment'?{auraAttachments:addAuraAttachmentAnswer(mutation.auraAttachments,answerKey,answer)}:
      defender?{attackingAnswers:[...(mutation.attackingAnswers||[]).filter(a=>a.cardId!==answerKey),{cardId:answerKey,defender}]}:
      {asEntersAnswers:addEntryAnswer(mutation.asEntersAnswers,answerKey,answer,req.kind)};
    next=applyMutations(next,[{...mutation,...answers}],controller,
      {...ctx,...context,resolvingCard:null,deferStateBasedActions:true});
  }else{
    const transaction=req.deferredTransaction;
    const payload=transaction.payload||{};
    const answers=req.kind==='auraAttachment'?{auraAttachments:addAuraAttachmentAnswer(payload.auraAttachments,transaction.answerKey,answer)}:
      defender?{attackingAnswers:[...(payload.attackingAnswers||[]).filter(a=>a.cardId!==transaction.answerKey),{cardId:transaction.answerKey,defender}]}:
      {asEntersAnswers:addEntryAnswer(payload.asEntersAnswers,transaction.answerKey,answer,req.kind)};
    next=resumeEntryTransaction(next,{...transaction,payload:{...payload,...answers}},ctx);
  }
  next=continueEntryInstructions(next,req.continuations||[],ctx);
  return hasDeferredEntry(next)?next:runStateBasedActions(next);
};

export const enterBattlefield = (state, card, controller, ctx = {}, overrides = {}) => {
  if(card?.layout==='modal_dfc'&&!card.modalFront&&!isPermanentCard(card))return state;
  // EDHREC cluster 281 — a Room enters with its cast door unlocked, or with
  // both locked when it was not cast (engine/rooms.js).
  card = roomOnEntry(card);
  // Round-3 game (2026-09-18) — a cast-time target the executor set aside for
  // the entry trigger rides the etb event's payload (read before the entry
  // scrub takes it off the object).
  if (card?.entryTargetHint && !ctx.entryTargetHint) ctx = { ...ctx, entryTargetHint: card.entryTargetHint };
  // Resolving a non-Aura spell as a copy of an Aura still chooses a host.
  // Record the original spell shape before the clone branch changes it.
  ctx={...ctx,auraSpellEntry:overrides.auraSpellEntry??ctx.auraSpellEntry??(!!ctx.castEntry&&isAura(card)),
    ...(ctx.castEntry?{entryCastCard:overrides.entryCastCard||ctx.entryCastCard||card}:{})};
  // The seat whose zones this entry writes; the bias is the zone helper's.
  const seat = asSeat(controller, 'ai');
  const fieldKey = zoneKey(seat, 'Battlefield');
  // 0.8.3 S15 — a clone decides what it is BEFORE it arrives. The AI takes
  // the best candidate; the player is asked through the card-pick channel,
  // the entering card riding the request until the answer comes back
  // (ENTER_AS_COPY). A pick already open falls back to the AI's policy,
  // the Esix rule; no candidate at all enters as itself.
  if (!overrides.copyResolved) {
    const shape = cloneShapeOf(card);
    if (shape) {
      const candidates = cloneCandidates(ctx.entryReplacementState || state, card, controller, shape,ctx);
      if (candidates.length > 0) {
        // 0.8.4 S16 — Cursed Mirror's copy lasts until end of turn, so it is
        // applied AFTER freshOnEntry's scrub (which restores original*
        // stamps, and would undo a copy applied here) — through the
        // `copyUntilEndOfTurn` override the entry below reads.
        const temp = !!shape.untilEndOfTurn;
        const untilNote = temp ? ' until end of turn' : '';
        // The fork asks the SEAT whose zones this entry writes — the token
        // the field key came from — so a non-seat controller (a legacy
        // 'AI', nothing at all) takes the AI arm exactly as the old
        // `controller === 'player'` read did, never a prompt for a card
        // whose zones are the AI's.
        if (seatIsAi(state, seat) || state.pendingCardPick || ctx.autoClone) {
          const best = bestCloneTarget(candidates);
          const entered = enterBattlefield(
            { ...state, logHistory: [...(state.logHistory || []), `"${card.name}" enters as a copy of "${best.name}"${untilNote}.`] },
            temp ? card : applyCloneOnto(card, best, shape), controller, ctx,
            { ...overrides, copyResolved: true, tapped: shape.tapped || overrides.tapped,
              ...copyCounterOverrides(shape),
              ...(temp ? { copyUntilEndOfTurn: { source: best, shape } } : {}) });
          return entered;
        }
        return {
          ...state,
          pendingCardPick: {
            type: 'cardPick', zone: fieldKey, zones: cloneZonesFor(state, shape),
            candidateIds: candidates.map(c => c.instanceId), count: 1, min: 0,
            action: 'enterAsCopy', pickId: generateInstanceId('clone'),
            label: temp
              ? `choose what "${card.name}" becomes a copy of until end of turn (Cancel enters it as itself)`
              : `choose what "${card.name}" enters as a copy of (Cancel enters it as itself)`,
            sourceCardName: card.name,
            rider: { card, controller, shape, overrides,context:entryContext(ctx) }
          },
          logHistory: [...(state.logHistory || []), `"${card.name}": PLAYER may have it enter as a copy of a permanent${untilNote}.`]
        };
      }
    }
  }
  // EDHREC — read before the residue scrub: a self-flash permanent cast at
  // instant timing (Necromancy) records its cleanup-step sacrifice below.
  const instantTimingCast = card?.instantTimingCast === true;
  const prepared=overrides.copyUntilEndOfTurn
    ?applyCloneOnto(freshOnEntry(card),overrides.copyUntilEndOfTurn.source,overrides.copyUntilEndOfTurn.shape)
    :freshOnEntry(card);
  if (hasDiscardEntry(prepared) && !overrides.discardEntryPaid) {
    const lands = discardEntryCards(state, prepared, seat);
    let answer = overrides.discardEntryAnswer;
    if (answer === undefined && lands.length && seatIsHuman(state, seat)) return queueAsEntersChoices(state, [
      discardEntryRequest(state, card, seat, { deferredEntry: { card, controller, context: entryContext(ctx), overrides } }, prepared)
    ]);
    answer ??= lands[0]?.instanceId ?? 'decline';
    const land = lands.find(c => c.instanceId === answer);
    const deferred = { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true };
    if (!land) {
      const refused = applyMutations(state, [{ type: 'MOVE_CARD', cardId: card.instanceId, to: 'graveyard' }], seat,
        { ...deferred, resolvingCard: card });
      return { ...refused, logHistory: [...(refused.logHistory || []), `"${prepared.name}" never enters: no land was discarded.`] };
    }
    const paid = applyMutations(state, [{ type: 'MOVE_CARD', cardId: land.instanceId, to: 'graveyard', discarded: true }], seat, deferred);
    return enterBattlefield(paid, card, controller, ctx, { ...overrides, copyResolved: true, discardEntryPaid: true });
  }
  let auraPlan=null;
  // Cast Auras already passed their spell's targeting/fizzle path. Every
  // effect entry makes a fresh attachment choice, independent of old stamps.
  if(isAura(prepared)&&!ctx.auraSpellEntry){
    const domain=overrides.eligibleHosts||overrides.entryEligibleHosts||auraEntryHostRefs(ctx.entryReplacementState||state);
    auraPlan=auraEntryPlan(ctx.entryReplacementState||state,prepared,seat,{attachment:overrides.auraAttachment,eligibleHosts:domain});
    if(auraPlan.status==='choice'&&seatIsAi(state,seat))auraPlan=auraEntryPlan(ctx.entryReplacementState||state,prepared,seat,
      {attachment:defaultAuraAttachment(state,prepared,seat,auraPlan.options),eligibleHosts:domain});
    if(auraPlan.status==='blocked'){
      const refused={...state,logHistory:[...(state.logHistory||[]),`[Aura] "${prepared.name}" cannot enter: no legal attachment.`]};
      return ctx.castEntry?applyMutations(refused,[{type:'MOVE_CARD',cardId:ctx.entryCastCard.instanceId,to:'graveyard'}],seat,
        {...ctx,resolvingCard:ctx.entryCastCard}):refused;
    }
    if(auraPlan.status==='choice')return queueAsEntersChoices(state,[{
      kind:'auraAttachment',cardId:generateInstanceId('aura_entry_choice'),cardName:prepared.name,choiceCard:prepared,
      controller:seat,chosen:null,options:auraPlan.options,
      deferredEntry:{card,controller,context:entryContext(ctx),overrides:{...overrides,eligibleHosts:domain}}
    }]);
  }
  const choiceCard=overrides.copyUntilEndOfTurn?.source||card;
  if((mustChooseBeforeEntry(choiceCard,state,seat)||overrides.allAsEntersChoices&&asEntersChoice(choiceCard)&&!asEntersChoice(choiceCard).protector)&&seatIsHuman(state,seat)&&!overrides.asEntersAnswer){
    return queueAsEntersChoices(state,[deferredEntryRequest(state,card,seat,{deferredEntry:{card,controller,
      context:entryContext(ctx),overrides}},choiceCard)]);
  }
  if(humanEntryChoice(ctx.entryReplacementState||state,prepared,seat,state)&&!overrides.riotAnswer){
    return queueAsEntersChoices(state,[riotRequest(ctx.entryReplacementState||state,card,seat,{deferredEntry:{card,controller,
      context:entryContext(ctx),overrides}},prepared)]);
  }
  // EDHREC cluster 221 — devour (engine/devour.js): "As this enters, you may
  // sacrifice any number of creatures." The human is asked; an engine seat
  // devours its small tokens. What actually left the battlefield is counted.
  const devour = devourOf(prepared);
  let devouredCount = 0;
  if (devour) {
    const devourStatics = computeStatics(state);
    const candidates = devourCandidates(state[fieldKey] || [], card, devour, c => effectiveTypeLine(c, devourStatics));
    let answer = overrides.devourAnswer;
    if (answer === undefined && candidates.length) {
      if (seatIsHuman(state, seat)) return queueAsEntersChoices(state, [{ kind: 'devour', cardId: generateInstanceId('devour_choice'), cardName: prepared.name,
        choiceCard: prepared, controller: seat, chosen: null, options: candidates.map(c => c.instanceId), optionLabels: candidates.map(c => c.name),
        devourAmount: devour.amount, devourFilter: devour.filter, deferredEntry: { card, controller, context: entryContext(ctx), overrides } }]);
      answer = aiDevourPick(candidates, devour, c => effectiveStats(state, c).power);
    }
    const ids = (Array.isArray(answer) ? answer : []).filter(id => candidates.some(c => c.instanceId === id));
    if (ids.length) {
      state = applyMutations(state, ids.map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'graveyard', sacrifice: true })), seat, { ...ctx, resolvingCard: null });
      devouredCount = ids.filter(id => !(state[fieldKey] || []).some(c => c.instanceId === id)).length;
      state = { ...state, logHistory: [...(state.logHistory || []), `[Devour] "${prepared.name}" devours ${devouredCount} ${devour.filter === 'creature' ? 'creature' : devour.filter}${devouredCount === 1 ? '' : 's'}.`] };
    }
  }
  // EDHREC cluster 560 — amplify N (engine/amplify.js): "As this object
  // enters, you may reveal any number of cards from your hand that share a
  // creature type with it." Human is asked; AI reveals matching cards.
  const amplify = amplifyOf(prepared);
  let amplifiedCount = 0;
  if (amplify) {
    const ampStatics = computeStatics(ctx.entryReplacementState || state);
    const candidates = amplifyCandidates(state[zoneKey(seat, 'Hand')] || [], prepared, c => creatureTypeNames(c, ampStatics), c => creatureTypeNames(c, ampStatics));
    let answer = overrides.amplifyAnswer;
    if (answer === undefined && candidates.length) {
      if (seatIsHuman(state, seat)) return queueAsEntersChoices(state, [{ kind: 'amplify', cardId: generateInstanceId('amplify_choice'), cardName: prepared.name,
        choiceCard: prepared, controller: seat, chosen: null, options: candidates.map(c => c.instanceId), optionLabels: candidates.map(c => c.name),
        amplifyAmount: amplify.amount, deferredEntry: { card, controller, context: entryContext(ctx), overrides } }]);
      answer = aiAmplifyPick(state, seat, prepared, candidates, amplify);
    }
    const revealed = [...new Set(Array.isArray(answer) ? answer : [])].map(id => candidates.find(c => c.instanceId === id)).filter(Boolean);
    amplifiedCount = revealed.length;
    if (amplifiedCount > 0) {
      state = { ...state, logHistory: [...(state.logHistory || []), `[Amplify] "${prepared.name}" reveals ${revealed.map(c => `"${c.name}"`).join(', ')} from hand and enters with ${amplify.amount * amplifiedCount} +1/+1 counter${amplify.amount * amplifiedCount === 1 ? '' : 's'}.`] };
    }
  }
  // A planeswalker arrives with its printed loyalty (0.3.0 R5); loyalty is
  // just another entry in the typed counters map.
  // 0.6.5 K4 — CR 714.3a: a Saga arrives with its first lore counter already on
  // it (the intrinsic "This Saga enters with a lore counter on it", a CR 614.1c
  // replacement), so chapter I is live the moment it is on the battlefield and the
  // chapter event (emitted by the caller, after entry) finds exactly one live
  // chapter. Stamped here rather than as an ADD_COUNTER mutation for the same
  // reason a planeswalker's starting loyalty is: it is part of ENTERING.
  // 0.7.7 W2 — the entering object starts clean, THEN takes the counters
  // entering itself puts on it (starting loyalty, a Saga's first lore
  // counter, an as-enters seed) — never the ones its previous life left.
  // 0.7.19 — read BEFORE freshOnEntry scrubs them (see that function's notes).
  // Both are facts about the CAST that is entering right now, and neither may
  // survive to a later entry of the same object.
  const evoked = !!card.evoked;
  // EDHREC cluster 58 — dash is the same kind of cast-time fact: read here,
  // consumed by this entry (haste and the end-step return), never a later life's.
  const dashed = !!card.dashed;
  // EDHREC cluster 218 — blitz, the same kind of fact (engine/blitz.js).
  const blitzed = !!card.blitzed;
  // EDHREC cluster 119 — warp: the same kind of fact, and only a cast that
  // resolves into this entry carries it (a warped spell countered into the
  // graveyard and reanimated is not warped).
  const warped = !!card.warped && !!ctx.castEntry;
  const timesKicked = card.timesKicked;
  // EDHREC cluster 247 — the colors of mana the cast spent (sunburst), this entry's only.
  const castColorsSpent = ctx.castEntry && !card.isCopy ? card.castColorsSpent : undefined;
  // EDHREC cluster 250 — a bloodthirst granted to the spell (Bloodlord of Vaasgoth), this entry's only.
  const grantedBloodthirst = ctx.castEntry && !card.isCopy ? card.grantedBloodthirst : undefined;
  // EDHREC cluster 255 — converge: the colors the cast spent, kept on the
  // permanent for its entry triggers ("X is the number of colors of mana
  // spent to cast this creature"); 0 for any other entry.
  const convergeColors = ctx.castEntry && !card.isCopy ? Number(card.castColorsSpent) || 0 : undefined;
  // 0.8.4 S16 — an until-end-of-turn copy (Cursed Mirror) is applied onto the
  // SCRUBBED card, so its original* stamps are this entry's own and the
  // entering object is the copy from here down: its enters-with seeds and its
  // ETB are the copied creature's (CR 707.4).
  const scrubbed = auraPlan?.card||prepared;
  // 0.8.4 S18 — did this permanent enter by RESOLVING AS A SPELL? The three
  // stack-resolution entry sites pass `castEntry: true`; every other route
  // (reanimation, "put onto the battlefield", a search, a token mint) does
  // not, and the stamp is written fresh on every entry so nothing earlier
  // can leak through. "When The One Ring enters, if you cast it" reads it.
  const escapeCounters = ctx.castEntry && card.escaped ? escapeCostOf(card)?.counters || 0 : 0;
  // Deck D — impending: cast for its impending cost (a cast-time fact read off
  // the entering card here, like `evoked`, and scrubbed with it), the
  // permanent enters with its time counters; the statics scan reads them as
  // "not a creature" and the end step's countdown removes one at a time.
  const impendingCounters = card.impended ? impendingOf(card)?.count || 0 : 0;
  // EDHREC — "Creatures your opponents control enter tapped." (Authority of
  // the Consuls, Blind Obedience, Kismet, Urabrask): an opponent's static
  // decides the arriving permanent's tapped state (CR 614.1c). Lands keep
  // their own entry path and are not read here.
  const tappedBy = opponentEntersTappedSource(ctx.entryReplacementState || state, seat, scrubbed);
  // EDHREC cluster 167 — and from which zone (Chainer's "if you didn't cast it from your hand").
  // EDHREC cluster 179 — and whether that cast was an escape (Uro's "unless it escaped").
  const arriving = { ...scrubbed, wasCast: !!ctx.castEntry, ...(ctx.castEntry && ctx.entryCastFrom ? { castFromZone: ctx.entryCastFrom } : {}), ...(ctx.castEntry && card.escaped ? { escaped: true } : {}), ...(ctx.castEntry && card.bargained ? { bargained: true } : {}), ...(ctx.castEntry && card.isKicked ? { isKicked: true, ...(Array.isArray(card.kickedWith) ? { kickedWith: [...card.kickedWith] } : {}) } : {}), ...(ctx.castEntry && kickCountOf(card) > 0 ? { kickCount: kickCountOf(card) } : {}), ...(ctx.castEntry && card.giftPromised ? { giftPromised: card.giftPromised } : {}), ...(ctx.castEntry && card.emerged ? { emerged: true, ...(card.emergeSacrificed ? { emergeSacrificed: card.emergeSacrificed } : {}) } : {}), ...(ctx.castEntry && card.offered ? { offered: true } : {}), ...(ctx.castEntry && card.prowled ? { prowled: true } : {}), ...(ctx.castEntry && card.freerun ? { freerun: true } : {}), ...(convergeColors !== undefined ? { convergeColors } : {}), ...(ctx.castEntry && card.surged ? { surged: true } : {}), ...(ctx.castEntry && card.spectacled ? { spectacled: true } : {}), ...(ctx.castEntry && card.sneaked ? { sneaked: true } : {}), ...(ctx.castEntry && card.webSlung ? { webSlung: true, ...(card.webSlingReturned ? { webSlingReturned: card.webSlingReturned } : {}) } : {}), ...(ctx.castEntry && card.evidenceCollected ? { evidenceCollected: true } : {}), ...(ctx.castEntry && card.beheld ? { beheld: true, ...(card.beheldSubtype ? { beheldSubtype: card.beheldSubtype } : {}) } : {}), ...(ctx.castEntry && card.additionalCostPaid ? { additionalCostPaid: true } : {}), ...(ctx.castEntry && !card.isCopy && Number(card.castManaSpent) > 0 ? { entryManaSpent: Number(card.castManaSpent) } : {}), ...(tappedBy ? { tapped: true } : {}),
    ...(overrides.entryAddedTypes?{permanentAddedTypes:[...overrides.entryAddedTypes]}:{}),
    ...(overrides.entryAddedColors?{permanentAddedColors:[...overrides.entryAddedColors]}:{}),
    // The printed line of a card that entered as something less, for the zone it leaves to (vanilla.js restorePrinted).
    ...(overrides.typeLineSetFrom?{typeLineSetFrom:overrides.typeLineSetFrom}:{}),
    ...(overrides.unearthed?{unearthed:{...overrides.unearthed},permanentKeywords:['haste']}:{}),
    // EDHREC cluster 555 — "If that creature would leave the battlefield, exile
    // it instead of putting it anywhere else." (From the Catacombs): unearth's
    // replacement alone, on this object.
    ...(overrides.leavesToExile?{leavesToExile:{...overrides.leavesToExile}}:{}),
    ...(ctx.castEntry && !card.isCopy && card.castManaHasteTurn === turnOrdinal(state) ? { haste: true } : {}),
    ...(ctx.castEntry&&card.suspendHaste?.controller===seat?{suspendHaste:card.suspendHaste}:{}),
    ...('exileCostLink' in scrubbed ? {exileCostLink:ctx.castEntry ? scrubbed.exileCostLink : null} : {}),
    ...(/\{X\}/i.test(scrubbed.manaCost||'') ? {entryX:ctx.castEntry ? Math.max(0,Number(card.xValue)||0) : 0} : {}),
    ...(escapeCounters || impendingCounters ? { counters: { ...(escapeCounters ? { '+1/+1': escapeCounters } : {}), ...(impendingCounters ? { time: impendingCounters } : {}) } } : {}) };
  // 0.9.2 — THE ONE CHAIN (see `stampEntering` above). Everything from the
  // counter seeds through the CR 614.1c replacement pass, the as-enters choice
  // and the entry ordinal is stated there, once, and the token minter calls
  // exactly the same function. What stays here is what genuinely belongs to a
  // CARD arriving from another zone: the shaping literal (this entry's tapped/
  // sickness overrides, the kicker count handed to the seeder for this entry
  // only) and, above it, freshOnEntry's CR 400.7 scrub.
  const entryCounters={...normalizeCounters(arriving)};
  for(const [name,count] of Object.entries(overrides.entryCounters||{}))entryCounters[name]=(entryCounters[name]||0)+count;
  // "If it enters as a creature, it enters with an additional +1/+1 counter on it." (Teferi's Time Twist)
  if(overrides.creatureCounters&&/\bcreature\b/i.test(String(arriving.typeLine||'')))for(const [name,count] of Object.entries(overrides.creatureCounters))entryCounters[name]=(entryCounters[name]||0)+count;
  // EDHREC cluster 391 — a put's counters on an artifact (Oviya, Automech Artisan).
  if(overrides.putRiders?.artifactCounters&&/\bartifact\b/i.test(String(arriving.typeLine||'')))entryCounters['+1/+1']=(entryCounters['+1/+1']||0)+overrides.putRiders.artifactCounters;
  // EDHREC cluster 270 — Summon: Fenrir's "that creature enters with an
  // additional +1/+1 counter on it": the stamp its cast took (engine/nextCast.js).
  if(ctx.castEntry)for(const [name,count] of Object.entries(card.nextCastCounters||{}))entryCounters[name]=(entryCounters[name]||0)+(Number(count)||0);
  // EDHREC cluster 363 — Altered Ego's X additional counters: the X its cast paid.
  if(overrides.extraCopyCounter&&(!overrides.extraCopyCounterIfCreature||/\bcreature\b/i.test(String(arriving.typeLine||''))))entryCounters[overrides.extraCopyCounter]=(entryCounters[overrides.extraCopyCounter]||0)+
    (overrides.extraCopyCounterX?(ctx.castEntry?Math.max(0,Number(card.xValue)||0):0):1);
  for(const [name,count] of Object.entries(card.entryCopyCounters||{}))entryCounters[name]=(entryCounters[name]||0)+(Number(count)||0);
  // EDHREC cluster 221 — devour's counters, before the CR 614.1c pass.
  if (devouredCount > 0) entryCounters['+1/+1'] = (entryCounters['+1/+1'] || 0) + devour.amount * devouredCount;
  // EDHREC cluster 560 — amplify's counters, before the CR 614.1c pass.
  if (amplifiedCount > 0) entryCounters['+1/+1'] = (entryCounters['+1/+1'] || 0) + amplify.amount * amplifiedCount;
  const stamped = stampEntering(ctx.entryReplacementState || state, {
    ...arriving,
    ...(devour ? { devoured: devouredCount } : {}),
    // 0.7.19 — handed to the seeder for this entry only, then dropped inside.
    ...(timesKicked !== undefined ? { timesKicked } : {}),
    ...(castColorsSpent !== undefined ? { castColorsSpent } : {}),
    ...(grantedBloodthirst !== undefined ? { grantedBloodthirst } : {}),
    counters: entryCounters, ...(card.entryCopyCounters ? { entryCopyCounters: undefined } : {}),
    // EDHREC — an opponent's enters-tapped static wins over the fresh default.
    tapped: overrides.tapped !== undefined ? overrides.tapped : !!tappedBy,
    summoningSickness: overrides.summoningSickness !== undefined ? overrides.summoningSickness : true
  }, controller, { asEntersAnswer: overrides.asEntersAnswer,riotAnswer:overrides.riotAnswer, extraLoyalty: overrides.extraCopyLoyalty || 0, ordinal: state.entryOrdinal, from: enteredFromOf(ctx, card), convoked: ctx.castEntry ? (card.convokedBy || []).length : 0 });
  let cardToInsert = stamped.card;
  const entryRolled = stamped.rolled;
  const dashId = dashed ? generateInstanceId('dash') : null;
  if (dashed) cardToInsert = { ...cardToInsert, dashHaste: true, dashId };
  const blitzId = blitzed ? generateInstanceId('blitz') : null;
  if (blitzed) cardToInsert = { ...cardToInsert, blitzHaste: true, blitzDraw: true, blitzId };
  const warpId = warped ? generateInstanceId('warp') : null;
  if (warpId) cardToInsert = { ...cardToInsert, warpId };
  // EDHREC cluster 59 — a hand-to-battlefield put's riders (Sneak Attack,
  // Through the Breach): haste while THIS object stays (`putHaste`, read by
  // hasKeyword like the dash stamp) and a departure at the beginning of the
  // next end step through the same records dash and unearth use, keyed by
  // `putId` so a creature that left and came back (a new object, CR 400.7)
  // is not the one the record names. Elvish Piper's put carries neither.
  const putRiders = overrides.putRiders || null;
  const putId = putRiders?.departure ? generateInstanceId('put') : null;
  if (putRiders?.haste) cardToInsert = { ...cardToInsert, putHaste: true };
  if (putRiders?.hasteThisTurn) cardToInsert = { ...cardToInsert, haste: true, tempGrants: [...new Set([...(cardToInsert.tempGrants || []), 'haste'])] };
  if (putRiders?.putBy) cardToInsert = { ...cardToInsert, putBy: putRiders.putBy };
  if (putId) cardToInsert = { ...cardToInsert, putId };
  // EDHREC cluster 124 — ninjutsu: the card enters attacking whom the
  // returned creature attacked, and unblocked — it was never declared as an
  // attacker, so no attack trigger fires (CR 506.3, 702.49c).
  // EDHREC cluster 350 — a put "tapped and attacking" (Ilharg): the player the put's trigger attacker attacks.
  if (putRiders?.attackingDefender) cardToInsert = { ...cardToInsert, tapped: true, attacking: true, attackingPlayer: putRiders.attackingDefender, blockedBy: [] };
  // EDHREC cluster 552 — a permanent spell cast by sneak enters tapped and
  // attacking whom its returned attacker attacked, unblocked (engine/sneak.js).
  if (ctx.castEntry && card.sneaked && card.sneakDefender?.defender && /\bcreature\b/i.test(cardToInsert.typeLine || ''))
    cardToInsert = { ...cardToInsert, tapped: true, attacking: true, attackingPlayer: card.sneakDefender.defender,
      ...(card.sneakDefender.walkerId ? { attackingWalkerId: card.sneakDefender.walkerId } : {}), blockedBy: [] };
  if (overrides.enterAttacking?.defender) cardToInsert = { ...cardToInsert, attacking: true, attackingPlayer: overrides.enterAttacking.defender,
    ...(overrides.enterAttacking.walkerId ? { attackingWalkerId: overrides.enterAttacking.walkerId } : {}), blockedBy: [] };
  // CR 400.7 — what is still attached to, blocking, blocked by or aimed at the
  // earlier existence of this card has nothing to do with the object entering now.
  const released = releaseFormerObject(state, cardToInsert.instanceId);
  let updated = {
    ...released,
    entryOrdinal: stamped.entryOrdinal,
    [fieldKey]: [...(released[fieldKey] || []), cardToInsert]
  };
  // EDHREC cluster 534 — "If it's neither day nor night, it becomes day as
  // this creature enters." (The Celestus, Vadrik): part of entering, so no
  // event — day did not become night (engine/dayNight.js).
  if (!updated.dayNight && becomesDayOnEntry(cardToInsert)) updated = { ...updated, dayNight: 'day',
    logHistory: [...updated.logHistory, `[Day/Night] It becomes day as "${cardToInsert.name}" enters.`] };
  if (dashed) updated = { ...updated, delayedDepartures: [...(updated.delayedDepartures || []), {
    controller: seat, cardId: cardToInsert.instanceId, dashId, enteredAt: cardToInsert.enteredAt ?? null, action: 'hand',
    sourceName: cardToInsert.name, after: endStepKeyOf(state, seat) }],
    logHistory: [...updated.logHistory, `[Dash] "${cardToInsert.name}" was cast for its dash cost — it has haste and returns to its owner's hand at the beginning of the next end step.`] };
  if (blitzed) updated = { ...updated, delayedDepartures: [...(updated.delayedDepartures || []), {
    controller: seat, cardId: cardToInsert.instanceId, blitzId, enteredAt: cardToInsert.enteredAt ?? null, action: 'sacrifice',
    sourceName: cardToInsert.name, after: endStepKeyOf(state, seat) }],
    logHistory: [...updated.logHistory, `[Blitz] "${cardToInsert.name}" was cast for its blitz cost — it has haste and "When this creature dies, draw a card," and it is sacrificed at the beginning of the next end step.`] };
  // EDHREC cluster 119 — "Exile this creature at the beginning of the next
  // end step, then you may cast it from exile on a later turn." The record
  // names this object; its resolution grants the owner the later cast.
  if (warpId) updated = { ...updated, delayedDepartures: [...(updated.delayedDepartures || []), {
    controller: seat, cardId: cardToInsert.instanceId, warpId, enteredAt: cardToInsert.enteredAt ?? null, action: 'exile',
    sourceName: cardToInsert.name, after: endStepKeyOf(state, seat) }],
    logHistory: [...updated.logHistory, `[Warp] "${cardToInsert.name}" was cast for its warp cost — it is exiled at the beginning of the next end step, and its owner may cast it from exile on a later turn.`] };
  if(overrides.unearthed)updated={...updated,delayedDepartures:[...(updated.delayedDepartures||[]),{
    controller:seat,cardId:cardToInsert.instanceId,unearthId:overrides.unearthed.id,action:'exile',
    sourceName:overrides.unearthed.sourceName,after:endStepKeyOf(state,seat)}]};
  if (putId) updated = { ...updated, delayedDepartures: [...(updated.delayedDepartures || []), {
    controller: seat, cardId: cardToInsert.instanceId, putId, enteredAt: cardToInsert.enteredAt ?? null, action: putRiders.departure,
    sourceName: putRiders.sourceName || cardToInsert.name, after: endStepKeyOf(state, seat) }],
    logHistory: [...updated.logHistory, `[Put] "${cardToInsert.name}" was put onto the battlefield by "${putRiders.sourceName || cardToInsert.name}" — ${putRiders.haste ? 'it has haste and ' : ''}${putRiders.departure === 'commandZone' ? 'it returns to the command zone' : putRiders.departure === 'hand' ? 'it returns to its owner\'s hand' : `its controller ${putRiders.departure === 'exile' ? 'exiles' : 'sacrifices'} it`} at the beginning of the next end step.`] };
  else if (putRiders?.haste) updated = { ...updated, logHistory: [...updated.logHistory, `[Put] "${cardToInsert.name}" was put onto the battlefield by "${putRiders.sourceName || cardToInsert.name}" — it has haste.`] };
  if(instantTimingCast)updated={...updated,delayedDepartures:[...(updated.delayedDepartures||[]),{
    controller:seat,cardId:cardToInsert.instanceId,enteredAt:cardToInsert.enteredAt??null,action:'sacrifice',at:'cleanup',sourceName:cardToInsert.name}],
    logHistory:[...updated.logHistory,`"${cardToInsert.name}" was cast at instant timing — its controller sacrifices it at the beginning of the next cleanup step.`]};
  // 0.9.2 — JOINS whatever is already open rather than replacing it (the
  // 0.6.0 E8c overwrite); `queueAsEntersChoices` documents the queue shape.
  if (stamped.choice) updated = queueAsEntersChoices(updated, [stamped.choice]);
  // The roll's numbers go in FIRST, before the counters they produced are
  // reported anywhere: a result the player cannot check is the one thing this
  // engine's dice rules refuse to allow. `stampEntering` returns them in that
  // order, with the CR 614.1c replacement notes and the unserved-choice line
  // behind them, exactly as this block appended them.
  if (stamped.logs.length > 0) {
    updated.logHistory = [...(updated.logHistory || []), ...stamped.logs];
  }
  if (impendingCounters) {
    updated.logHistory = [...(updated.logHistory || []), `[Impending] "${card.name}" enters with ${impendingCounters} time counters and is not a creature until the last is removed.`];
  }
  if (tappedBy) {
    updated.logHistory = [...(updated.logHistory || []), `[Static] "${card.name}" enters tapped ("${tappedBy}").`];
  }

  // 0.7.12 Z7 — a NON-LAND permanent that says it enters tapped.
  //
  // Every enters-tapped path in the engine sat behind the land gate below, so
  // Arixmethes, Slumbering Isle — "Arixmethes enters tapped with five slumber
  // counters on it" — came down UNTAPPED, which is what made it available as a
  // blocker on the turn it landed.
  //
  // The self-reference guard is the whole content of this check, and it is not
  // optional: "Artifacts and creatures your opponents control enter tapped"
  // (Kismet, Blind Obedience, Frozen Aether) is a sentence about OTHER
  // permanents, and matching the bare phrase would tap the enchantment itself.
  // So the clause must open its sentence with this card's own name, its short
  // name, or a self-pronoun — the same discriminator abilityTriggers.js uses to
  // decide a trigger is about its own source.
  if (!cardToInsert.tapped && !(card.typeLine || '').toLowerCase().includes('land')) {
    if (selfEntersTapped(cardToInsert, state, seat)) {
      cardToInsert = { ...cardToInsert, tapped: true };
      updated = { ...updated, [fieldKey]: (updated[fieldKey] || []).map(c =>
        c.instanceId === cardToInsert.instanceId ? cardToInsert : c) };
    }
  }

  if ((card.typeLine || '').toLowerCase().includes('land')) {
    // N5 special-land entry behaviors (shock/check/reveal/karoo/temple/
    // surveil/fetch/generic-tapped). 0.6.0 E9a review: a caller FORCING
    // tapped (Colossus' put, search spells) still evaluates — the karoo's
    // mandatory bounce and a surveil land's surveil fire however the land
    // entered, and nothing else serves them; only the tapped-ness
    // DECISIONS (shock/check/reveal) evaporate under the force.
    //
    // 0.7.9 — `tapped: false` is NOT "force untapped". It means the effect
    // did not say "tapped", so the LAND'S OWN replacement still applies.
    // Reported live: a Flooded Strand fetched a Savai Triome and it "came in
    // untapped" — a Triome enters tapped, unconditionally. The old guard read
    // a hard `false` as a force and skipped the whole evaluation, which cost
    // far more than tapped-ness: executed on the real cards, Watery Grave lost
    // its pay-2-life CHOICE entirely and Underground Mortuary lost its
    // surveil. Nothing in the corpus needs the force-untapped meaning —
    // measured, 0 of 761 cached cards read "onto the battlefield untapped".
    // Only `tapped: true` is a force, so 0.6.0 E9a's behaviour is unchanged.
    {
      // EDHREC cluster 132 — an opponent's Archon of Emeria / Kismet taps it.
      const landTappedBy = overrides.tapped === true ? null : opponentLandEntersTappedSource(updated, seat, cardToInsert);
      if (landTappedBy) updated.logHistory = [...(updated.logHistory || []), `"${cardToInsert.name}" enters tapped ("${landTappedBy}").`];
      let evaluation = evaluateLandEntry(updated, cardToInsert, controller, overrides.tapped === true || !!landTappedBy, ctx.entryReplacementState || updated);
      // EDHREC cluster 170 — Spelunking: the land enters untapped whatever
      // said otherwise, and a shock land's life payment is never asked.
      const untappedBy = landsEnterUntappedSource(updated, seat, cardToInsert);
      if (untappedBy && (evaluation.tapped || evaluation.lifeDelta || evaluation.request)) evaluation = { tapped: false, log: `"${cardToInsert.name}" enters untapped ("${untappedBy}").` };
      // Apply tapped state + any life delta / AI auto-behavior
      if (evaluation.tapped !== cardToInsert.tapped) {
        cardToInsert = { ...cardToInsert, tapped: evaluation.tapped };
        updated[fieldKey] = updated[fieldKey].map(c =>
          c.instanceId === cardToInsert.instanceId ? cardToInsert : c);
      }
      if (evaluation.lifeDelta) {
        updated = applyMutations(updated, [{ type: 'CHANGE_LIFE', target: seat, amount: evaluation.lifeDelta }], seat, { ...ctx, resolvingCard: null });
      }
      if (evaluation.log) {
        updated.logHistory = [...updated.logHistory, evaluation.log];
      }
      // Player-interactive request rides on state for Tabletop to service
      if (evaluation.request) {
        updated.pendingLandRequests = [...(updated.pendingLandRequests || []), evaluation.request];
      }
    }
  }
  updated = updateEnduringStory(updateCityBlessing(updated));
  if (ctx.deferEntryEvents) {
    ctx.deferEntryEvents({ card: cardToInsert, controller, entryRolled, evoked, from: enteredFromOf(ctx, cardToInsert) });
    return updated;
  }
  // EDHREC cluster 409 — a single entry is a batch of one.
  return fireEnteredBatch(finishEntryEvents(updated, cardToInsert, controller, entryRolled, evoked, ctx),
    [{ card: cardToInsert, controller, from: enteredFromOf(ctx, cardToInsert) }], ctx);
};

export const finishEntryEvents = (state, cardToInsert, controller, entryRolled, evoked, ctx) => {
  let updated = state;
  if (/\bland\b/i.test(effectiveTypeLine(cardToInsert,computeStatics(updated)))) updated = fireLandfall(updated, controller, ctx, cardToInsert);
  // The door a Room was cast by is unlocked as it enters, and "When you unlock
  // this door" triggers for that too (CR 709.5d, 709.5h).
  if (isRoom(cardToInsert)) unlockedDoors(cardToInsert).forEach(door => {
    updated = emitEvent(updated, { type: 'doorUnlocked', controller, subject: cardToInsert, payload: { door, doorText: doorFace(cardToInsert, door)?.rulesText || '' } }, ctx).state; });
  // 0.7.19 — the entry roll is a ROLL, and "whenever you roll one or more dice"
  // watches it (Barbarian Class, Vrondiss). Emitted here rather than beside the
  // seeding above because the permanent has to be on the battlefield before any
  // trigger reads the board, which is the same ordering fireLandfall keeps. Zero
  // dice emit nothing: no roll happened.
  if (entryRolled > 0) {
    updated = emitEvent(updated, { type: 'diceRolled', controller }, ctx).state;
  }

  updated = fireEtb(updated, cardToInsert, controller, ctx);
  // 0.6.2 G5 — Squad. The keyword's ETB ("create that many tokens that are
  // copies of it") has no printed clause to compile: it lives entirely in
  // reminder text, which the compiler strips. The count was chosen and PAID
  // FOR at cast time and rides on the card, so this is the one place that can
  // spend it — the permanent is on the battlefield and the ETB has not fired.
  //
  // The copies deliberately carry no `squadCount`: a copy was never cast, so
  // it made no squad payments and creates nothing itself. Without that strip a
  // single Space Marine Devastator would fill the board.
  //
  // KNOWN LIMIT, and it is CREATE_TOKEN's rather than squad's: tokens made
  // this way do not fire their own ETB, so a copy of a creature with a
  // separate enters trigger (Devastator's "destroy up to one artifact") does
  // not repeat it. Squad is not the place to change how every token in the
  // engine enters.
  //
  // After the permanent's own entry was announced (CR 702.157a, 702.175a: the
  // copies come from a trigger): made before it, a copy of "Whenever another
  // creature you control enters" heard the very creature it is a copy of.
  const squadCount = Math.max(0, parseInt(cardToInsert.squadCount, 10) || 0);
  if (squadCount > 0) {
    const copyBase = { ...cardToInsert };
    delete copyBase.squadCount;
    // 0.7.1 Q1 — through the shared minter.
    // EDHREC cluster 171 — Offspring's copy is a 1/1.
    const spec = tokenCopySpec(copyBase, { controller, amount: squadCount });
    // The triggers waiting were aimed before the copies came (CR 603.3d):
    // Splash Lasher's tap cannot be meant for its own offspring.
    updated.stack = (updated.stack || []).map(i => i.card?.isTrigger && i.card.ability && i.card.ability.aimedUpTo === undefined
      ? { ...i, card: { ...i.card, ability: { ...i.card.ability, aimedUpTo: updated.entryOrdinal || 0 } } } : i);
    updated = applyMutations(updated,
      [isOffspring(cardToInsert) ? { ...spec, power: '1', toughness: '1', offspringCopy: true } : spec], controller, ctx);
    updated.logHistory = [...updated.logHistory,
      `[Squad] "${copyBase.name}" enters with ${squadCount} squad payment(s) — ${squadCount} token copy(ies) created.`];
  }
  const entryCounters = normalizeCounters(cardToInsert)['+1/+1'] || 0;
  if(entryCounters>0)updated=emitEvent(updated,{type:'countersPlaced',subject:cardToInsert,controller,
    payload:{counterType:'+1/+1',amount:entryCounters,by:asSeat(controller,'ai')}},{...ctx,deferTriggerAnnouncement:true}).state;
  // 0.6.5 K4 — CR 714.2b. The first lore counter was stamped on above, so
  // chapter I is already the live one; this is the event that puts it on the
  // stack. AFTER fireEtb, because a Saga's own ETB and its chapter I are
  // different triggers and the chapter is the later of the two.
  if (isSaga(cardToInsert)) {
    updated = fireSagaChapter(updated, cardToInsert, controller, ctx,0);
    if(!ctx.deferTriggerAnnouncement)updated=orderNewControllerTriggers(updated,state.stack);
  }

  // 0.7.19 — Evoke: "If you do, it's sacrificed when it enters."
  //
  // AFTER fireEtb, which is both CR-correct and the ordering every player
  // chooses: the ETB is why the spell was evoked at all, and Mulldrifter drawn
  // for {2}{U} that draws nothing would be a strictly worse card than printed.
  //
  // Routed through applyMutations rather than splicing the battlefield here, so
  // the sacrifice fires `dies` and settles state-based actions like every other
  // permanent leaving play — an evoked creature is a real death that Blood
  // Artist must see.
  if (evoked) {
    updated = applyMutations(updated, [{
      type: 'MOVE_CARD', cardId: cardToInsert.instanceId, to: 'graveyard', controller, sacrifice:true
    }], controller, ctx);
    updated.logHistory = [...updated.logHistory,
      `[Evoke] "${cardToInsert.name}" is sacrificed as it enters.`];
  }
  return updated;
};

/** Prepare a simultaneous entry before callers remove any source cards. The
 * result carries recipes, blocked source IDs, or a serializable human choice.
 * No entry ordinals, token identities, zones or events change during planning. */
export const prepareBattlefieldBatch = (state,cards,controller,ctx={},overrides={}) => {
  const eligibleHosts=overrides.eligibleHosts||overrides.entryEligibleHosts||auraEntryHostRefs(ctx.entryReplacementState||state);
  const savedOverrides={...overrides,eligibleHosts};
  delete savedOverrides.preparedEntries;
  const entries=[],blockedIds=[];
  for(const original of cards){
    let card=original,own={...savedOverrides,asEntersAnswer:entryAnswer(overrides.asEntersAnswers,original.instanceId),riotAnswer:riotAnswerFor(overrides.asEntersAnswers,original.instanceId),
      amplifyAnswer:overrides.amplifyAnswer??amplifyAnswerFor(overrides.asEntersAnswers,original.instanceId),
      auraSpellEntry:ctx.auraSpellEntry??(!!ctx.castEntry&&isAura(original)),
      ...(ctx.castEntry?{entryCastCard:ctx.entryCastCard||original}:{})};
    const shape=!overrides.copyResolved&&cloneShapeOf(original);
    if(shape){
      let choice=overrides.cloneChoices?.[original.instanceId];
      const candidates=cloneCandidates(ctx.entryReplacementState||state,original,controller,shape,ctx);
      if(choice===undefined&&candidates.length){
        if(seatIsAi(state,controller)||ctx.autoClone)choice=bestCloneTarget(candidates).instanceId;
        else return {entries,blockedIds,choice:null,cloneChoice:{
          type:'cardPick',zone:zoneKey(controller,'Battlefield'),zones:cloneZonesFor(state,shape),
          candidateIds:candidates.map(c=>c.instanceId),count:1,min:0,action:'enterAsCopy',
          pickId:generateInstanceId('batch_clone'),label:`choose what "${original.name}" enters as a copy of`,
          sourceCardName:original.name,rider:{card:original,controller,shape,
            batchEntry:{cards,controller,context:entryContext(ctx),overrides:savedOverrides}}
        }};
      }
      const source=choice?candidates.find(c=>c.instanceId===choice):null;
      const temporary=!!(source&&shape.untilEndOfTurn);
      if(source&&!temporary)card=applyCloneOnto(original,source,shape);
      own={...own,copyResolved:true,tapped:source&&shape.tapped?true:own.tapped,
        ...(source?copyCounterOverrides(shape):{}),
        ...(temporary?{copyUntilEndOfTurn:{source,shape}}:{})};
    }
    const prepared=own.copyUntilEndOfTurn
      ?applyCloneOnto(freshOnEntry(card),own.copyUntilEndOfTurn.source,own.copyUntilEndOfTurn.shape):freshOnEntry(card);
    const deferredBatch={cards,controller,context:entryContext(ctx),overrides:savedOverrides,answerKey:original.instanceId};
    if (hasDiscardEntry(prepared)) {
      const reserved = entries.map(e => e.overrides?.discardEntryAnswer).filter(Boolean);
      const lands = discardEntryCards(state, card, controller, reserved);
      const answer = discardEntryAnswer(overrides.asEntersAnswers, original.instanceId);
      if (answer === undefined && lands.length && seatIsHuman(state, controller)) return {
        entries, blockedIds, choice: discardEntryRequest(state, original, controller, { deferredBatch }, prepared, reserved)
      };
      own = { ...own, discardEntryAnswer: answer ?? lands[0]?.instanceId ?? 'decline' };
    }
    const batchAmplify = amplifyOf(prepared);
    if (batchAmplify && own.amplifyAnswer === undefined) {
      const ampStatics = computeStatics(ctx.entryReplacementState || state);
      const candidates = amplifyCandidates(state[zoneKey(controller, 'Hand')] || [], prepared, c => creatureTypeNames(c, ampStatics), c => creatureTypeNames(c, ampStatics));
      if (candidates.length && seatIsHuman(state, controller)) return {
        entries, blockedIds, choice: {
          kind: 'amplify', cardId: generateInstanceId('amplify_choice'), cardName: prepared.name,
          choiceCard: prepared, controller, chosen: null, options: candidates.map(c => c.instanceId), optionLabels: candidates.map(c => c.name),
          amplifyAmount: batchAmplify.amount, deferredBatch
        }
      };
    }
    if((mustChooseBeforeEntry(prepared,state,controller)||overrides.allAsEntersChoices&&asEntersChoice(prepared)&&!asEntersChoice(prepared).protector)&&seatIsHuman(state,controller)&&!own.asEntersAnswer)return {
      entries,blockedIds,choice:deferredEntryRequest(state,original,controller,{deferredBatch},prepared)
    };
    if(humanEntryChoice(ctx.entryReplacementState||state,prepared,controller,state)&&!own.riotAnswer)return {
      entries,blockedIds,choice:riotRequest(ctx.entryReplacementState||state,original,controller,{deferredBatch},prepared)
    };
    if(isAura(prepared)&&!own.auraSpellEntry){
      const stored=auraAttachmentAnswer(overrides.auraAttachments,original.instanceId);
      let attachment=stored===undefined?overrides.auraAttachment:stored;
      let plan=auraEntryPlan(ctx.entryReplacementState||state,prepared,controller,{attachment,eligibleHosts});
      if(plan.status==='choice'&&seatIsAi(state,controller)){
        attachment=defaultAuraAttachment(state,prepared,controller,plan.options);
        plan=auraEntryPlan(ctx.entryReplacementState||state,prepared,controller,{attachment,eligibleHosts});
      }
      if(plan.status==='blocked'){
        if(ctx.castEntry)entries.push({card,overrides:{...own,auraAttachment:null},sourceId:original.instanceId});
        else blockedIds.push(original.instanceId);
        continue;
      }
      if(plan.status==='choice')return {entries,blockedIds,choice:{
        kind:'auraAttachment',cardId:generateInstanceId('aura_entry_choice'),cardName:prepared.name,choiceCard:prepared,
        controller,chosen:null,options:plan.options,deferredBatch
      }};
      own={...own,auraAttachment:plan.attachment};
    }
    entries.push({card,overrides:own,sourceId:original.instanceId});
  }
  return {entries,blockedIds,choice:null};
};

/** Simultaneous entry: replacements see the old battlefield; triggers see all arrivals. */
export const enterBattlefieldBatch = (state,cards,controller,ctx={},overrides={}) => {
  const planned=overrides.preparedEntries?{entries:overrides.preparedEntries,blockedIds:[],choice:null}:
    prepareBattlefieldBatch(state,cards,controller,ctx,overrides);
  if(planned.choice)return queueAsEntersChoices(state,[planned.choice]);
  if(planned.cloneChoice)return {...state,pendingCardPick:planned.cloneChoice};
  const events=[],previousStack=state.stack||[];
  const batchCtx={...ctx,entryReplacementState:state,deferEntryEvents:e=>events.push(e)};
  let updated=state;
  for(const entry of planned.entries)updated=enterBattlefield(updated,entry.card,controller,batchCtx,entry.overrides);
  for(const e of events)updated=finishEntryEvents(updated,e.card,e.controller,e.entryRolled,e.evoked,{...ctx,deferTriggerAnnouncement:true});
  updated=fireEnteredBatch(updated,events,{...ctx,deferTriggerAnnouncement:true});
  const ordered=orderSimultaneousTriggers(updated,previousStack);
  return ctx.deferTriggerAnnouncement?ordered:orderNewControllerTriggers(ordered,previousStack);
};

/**
 * Applies a mutation list. The vocabulary SHARED with the enactor schema and
 * aiValidation is 16 wide — corrected by the 0.7.7 review, which measured the
 * intersection and found this header claiming 9: MOVE_CARD, GAIN_CONTROL,
 * DISCARD, CREATE_TOKEN, CHANGE_LIFE, ADD_COUNTER, REMOVE_COUNTER, DRAW_CARDS,
 * MILL, DAMAGE_CREATURE, EXILE_TOP, EXILE_ZONE, SHUFFLE_LIBRARY,
 * TAP_UNTAP_CARD, DESTROY_ALL, LOG_MESSAGE.
 * (0.7.7 W0 added MILL — it had existed here for six releases while the
 * enactor's schema never mentioned it, so an unparsed "mill four cards" could
 * only ever be narrated — and W1 added the next three. The stale list above
 * was edited in the SAME commit that added MILL and still went out of date one
 * commit later, which is the argument for `aiValidation`'s switch being the
 * authority and this being a signpost to it.)
 * Everything else here is scripted-effect-only and never emitted by the LLM;
 * aiValidation carries the enumerated list and the reason for each.
 *
 * ctx: { tokensData, resolvingCard } — when resolvingCard is a spell that the
 * mutations didn't move themselves, the standard fallback applies (permanent
 * enters the battlefield / spell goes to its controller's graveyard).
 * REMOVE_COUNTER joins the LLM-visible vocabulary in 0.2.2 (counterType
 * honored on both ADD/REMOVE; validator bounds amounts).
 */
/**
 * 0.7.20 ZB — the distinct CARD TYPES (CR 205.2a) among a list of type
 * lines; Kefka's "a card for each card type among cards discarded this way"
 * reads this. 0.8.4 S16 moved the body to engine/cardTypes.js (a leaf) so the
 * activation gate in engine/abilityCosts.js can count Shifting Woodland's
 * delirium without importing the applier; re-exported here unchanged.
 */
export { distinctCardTypes } from './cardTypes';

// EDHREC cluster 127 — graveyardReplacement.js applies its life gain and its
// shuffles through this applier; handed over here rather than imported there.
setGraveyardReplacementApplier((state, mutations, controller, ctx) => applyMutations(state, mutations, controller, ctx));

// EDHREC cluster 139 — a wipe's filter as one predicate: the DESTROY_ALL /
// SACRIFICE_ALL applier's own, shared with `wipeTakes` so a planner reads
// exactly what the applier will take.
const wipeFilterMatcher = (state, filter, statics) => (c) => {
  if (c.phasedOut) return false;
  if (filter.cardIds && !filter.cardIds.includes(c.instanceId)) return false;
  // EDHREC cluster 374 — "all other …" (the sweep's source) and the colour counts.
  if (filter.excludeIds && filter.excludeIds.includes(c.instanceId)) return false;
  if (filter.multicolored && cardColors(c, statics).size < 2) return false;
  if (filter.monocolored && cardColors(c, statics).size !== 1) return false;
  if (filter.ofColor && !cardColors(c, statics).has(filter.ofColor)) return false;
  if (filter.notColor && cardColors(c, statics).has(filter.notColor)) return false;
  if (filter.nontoken && c.isToken) return false;
  if (filter.types && filter.types.length > 0) {
    const tl = effectiveTypeLine(c, statics).toLowerCase();
    // 'permanent' matches anything on a battlefield — no type line
    // carries the word (0.6.0 E4, Ruinous Ultimatum).
    if (!filter.types.some(t => String(t).toLowerCase() === 'permanent' ||
      tl.includes(String(t).toLowerCase()))) return false;
  }
  // 0.6.0 E4 — type EXCLUSIONS ("nonartifact creatures", "nonland
  // permanents"). The absence of this field is what made the wipe
  // template refuse those wordings since 0.3.2.
  if (filter.notTypes && filter.notTypes.length > 0) {
    const tl = effectiveTypeLine(c, statics).toLowerCase();
    if (filter.notTypes.some(t => tl.includes(String(t).toLowerCase()))) return false;
  }
  // Deck D — a creature SUBTYPE exclusion ("non-Zombie creatures"),
  // read with the board's statics so a changeling is every type.
  if (filter.notSubtypes && filter.notSubtypes.length > 0) {
    const names = creatureTypeNames(c, statics).map(t => String(t).toLowerCase());
    if (filter.notSubtypes.some(t => names.includes(String(t).toLowerCase()))) return false;
  }
  // EDHREC cluster 130 — "Dragon creatures" (Crux of Fate) and
  // "tapped / untapped creatures" (Split Up).
  if (filter.subtypes && filter.subtypes.length > 0) {
    const names = creatureTypeNames(c, statics).map(t => String(t).toLowerCase());
    if (!filter.subtypes.some(t => names.includes(String(t).toLowerCase()))) return false;
  }
  if (filter.tapped !== undefined && !!c.tapped !== filter.tapped) return false;
  // EDHREC cluster 139 — "all attacking creatures" (Settle the Wreckage).
  if (filter.attacking && !c.attacking) return false;
  // EDHREC cluster 156 — "with no counters on them", "that aren't enchanted",
  // "that entered this turn", "that aren't legendary".
  if (filter.noCounters && Object.values(normalizeCounters(c)).some(n => Number(n) > 0)) return false;
  if (filter.notEnchanted && allOf(state, 'Battlefield').some(a => a.attachedTo === c.instanceId && !a.phasedOut &&
    /\baura\b/i.test(effectiveTypeLine(a, statics)))) return false;
  if (filter.enteredThisTurn && c.enteredTurn !== turnOrdinal(state)) return false;
  if (filter.nonlegendary && /\blegendary\b/i.test(effectiveTypeLine(c, statics))) return false;
  // EDHREC cluster 544 — and the supertype asked for (Invasion of Fiora's "all legendary creatures").
  if (filter.legendary && !/\blegendary\b/i.test(effectiveTypeLine(c, statics))) return false;
  if (filter.mvMax !== undefined && spellManaValue({ ...c, xValue: 0 }) > filter.mvMax) return false;
  // EDHREC cluster 398 — an exact mana value (Dauntless Dismantler).
  if (filter.mvExact !== undefined && spellManaValue({ ...c, xValue: 0 }) !== filter.mvExact) return false;
  // EDHREC cluster 65 — All Is Dust: "permanents … that are one or more colors".
  if (filter.colored && cardColors(c, statics).size === 0) return false;
  if (filter.mvMin !== undefined && spellManaValue({ ...c, xValue: 0 }) < filter.mvMin) return false;
  if (filter.toughnessMax !== undefined) {
    const t = effectiveStats(state, c).toughness;
    if (Number.isNaN(t) || t > filter.toughnessMax) return false;
  }
  // 0.7.5 U3 — Fell the Mighty: only power STRICTLY greater dies.
  // LIVE power (counters and anthems folded in), paired with the
  // emitter's live threshold read — change both or neither. A
  // non-finite power (star-P/T) survives, consistent with the
  // Cultivator Colossus containment; so do the target itself and
  // its equals, matching the oracle.
  if (filter.powerGt !== undefined) {
    const pw = effectiveStats(state, c).power;
    if (!Number.isFinite(pw) || pw <= filter.powerGt) return false;
  }
  return true;
};
// Indestructible saves a permanent from DESTRUCTION, never from exile —
// which is exactly why Farewell is played over a Wrath.
const wipeSurvivor = (c, mut, statics) => (mut.type === 'SACRIFICE_ALL' && cantBeSacrificed(c)) || (mut.type !== 'SACRIFICE_ALL' && mut.exile !== true &&
  ((mut.filter || {}).excludeIndestructible !== false) && hasKeywordWithStatics(c, 'indestructible', statics));

/**
 * EDHREC cluster 139 — what a DESTROY_ALL / SACRIFICE_ALL would take, read
 * without moving anything: `[{card, side}]`, each permanent the applier's
 * own filter admits that no indestructibility or regeneration shield saves.
 * The practice seat weighs a sweep with it (a whole resolution per decision
 * was too slow on a busy board).
 */
export const wipeTakes = (state, mut, controller) => {
  if (!mut || !['DESTROY_ALL', 'SACRIFICE_ALL'].includes(mut.type)) return [];
  const statics = computeStatics(state), filter = mut.filter || {};
  const matches = wipeFilterMatcher(state, filter, statics);
  const regenerates = c => mut.type !== 'SACRIFICE_ALL' && !mut.exile && (canRegenerate(c, mut.noRegeneration) || shieldCountersOn(c) > 0);
  return seatsNamedBy(state, filter.side, controller).flatMap(side => (state[zoneKey(side, 'Battlefield')] || [])
    .filter(c => matches(c) && !wipeSurvivor(c, mut, statics) && !regenerates(c)).map(card => ({ card, side })));
};

// EDHREC cluster 139 — a rest deferred past a pause (a draw's reveal, an
// entry choice, a player choice) keeps the casualties it reads: the records
// of its own key ride the mutation, as `priorDiscards` do.
const casualtyKeyRead = m => m?.xFrom?.key || m?.casualtyKeyRead || null;
const PERMANENT_CARD_TYPES = ['artifact', 'creature', 'enchantment', 'land', 'planeswalker', 'battle'];
const casualtyWord = xFrom => xFrom?.zone === 'graveyard' ? 'put into a graveyard'
  : ({ destroy: 'destroyed', exile: 'exiled', sacrifice: 'sacrificed' })[xFrom?.verb] || 'removed';
const carryCasualties = (rest, records) => (!records.length ? rest : (rest || []).map(m => {
  const key = casualtyKeyRead(m);
  const mine = key ? records.filter(r => r.key === key) : [];
  return mine.length ? { ...m, priorCasualties: [...(m.priorCasualties || []), ...mine] } : m;
}));

// EDHREC cluster 168 — "Whenever one or more cards leave your graveyard"
// (Teval, Insidious Roots). Cards leave graveyards through a dozen appliers
// (a return, a reanimation, an exile, a shuffle, a cost), so the OUTERMOST
// batch compares each seat's graveyard before and after and announces one
// event per seat that lost cards; a nested batch is inside the outer one's
// comparison and announces nothing. Watched only while a permanent listens.
let graveyardWatch = false;
const graveyardLeaveListened = state => allOf(state, 'Battlefield').some(c => !c.phasedOut &&
  (/\bleave your graveyard\b/i.test(c.rulesText || '') || GRAVEYARD_CARD_LISTENER.test(c.rulesText || '')));
export const announceGraveyardLeft = (before, after, ctx = {}) => {
  let next = after;
  for (const seat of seatsOf(before)) {
    const now = new Set((after?.[zoneKey(seat, 'Graveyard')] || []).map(c => c.instanceId));
    const gone = (before[zoneKey(seat, 'Graveyard')] || []).filter(c => !now.has(c.instanceId));
    for (const card of gone) next = emitEvent(next, { type: 'graveyardCardLeft', controller: seat, subject: card, payload: {} }, { ...ctx, forceStackTriggers: true }).state;
    if (gone.length) next = emitEvent(next, { type: 'graveyardLeft', controller: seat,
      payload: { count: gone.length, creatureCount: gone.filter(c => /\bcreature\b/i.test(c.typeLine || '')).length,
        // EDHREC cluster 446 — and the artifact cards (Imotekh the Stormlord).
        artifactCount: gone.filter(c => /\bartifact\b/i.test(c.typeLine || '')).length } }, { ...ctx, forceStackTriggers: true }).state;
  }
  return next;
};
// EDHREC cluster 409 — "Whenever one or more other creatures you control
// leave the battlefield without dying" (Dour Port-Mage, Aang): the OUTERMOST
// batch opens a departure ledger on the state, emitPermanentLeft (the one
// departure funnel) writes each permanent that left and whether it died, and
// the batch announces one leftBatch per controller. A nested batch writes to
// the open ledger. Opened only while a permanent listens.
export const applyMutations = (state, mutations, controller, ctx = {}) => {
  return aimAfterSpell(state, ctx.deferSpellDisposal ? null : ctx.resolvingCard, from => asOneDeparture(from, ctx, open => applyGraveyardWatched(open, mutations, controller, ctx)),
    { defer: !!ctx.deferTriggerAnnouncement });
};
const applyGraveyardWatched = (state, mutations, controller, ctx = {}) => {
  if (graveyardWatch || !state || !graveyardLeaveListened(state)) return applyMutationsInner(state, mutations, controller, ctx);
  graveyardWatch = true;
  let out;
  try { out = applyMutationsInner(state, mutations, controller, ctx); } finally { graveyardWatch = false; }
  return announceGraveyardLeft(state, out, ctx);
};
const applyMutationsInner = (state, mutations, controller, ctx = {}) => {
  if (isInstructionParkKey(state.pendingResolutionChoice?.resumeKey)) {
    const req = state.pendingResolutionChoice;
    return {...state, pendingResolutionChoice:{...req, payload:{...req.payload,
      continuations:[...(req.payload?.continuations||[]), {mutations, controller, context:{...entryContext(ctx), resolvingCard:ctx.resolvingCard || null}}]}}};
  }
  state=migrateClassLevels(state);
  // EDHREC cluster 160 — Tekuthal, Inquiry Dominus: a printed proliferate is
  // replaced by 2^n of them (n Tekuthals its controller controls), marked so
  // a rest resumed after a proliferate choice is not expanded again.
  if (Array.isArray(mutations) && mutations.some(m => m?.type === 'PROLIFERATE' && !m.proliferateReplaced)) {
    mutations = mutations.flatMap(m => {
      if (m?.type !== 'PROLIFERATE' || m.proliferateReplaced) return [m];
      const who = asSeat(m.controller || controller, 'ai');
      const { times, sources } = proliferateTimes(state, who);
      const one = { ...m, proliferateReplaced: true };
      if (times <= 1) return [one];
      return [{ type: 'LOG_MESSAGE', message: `[Replacement] ${sources.map(n => `"${n}"`).join(' then ')}: ${labelFor(who)} proliferates ${times} times instead of once.` },
        ...Array.from({ length: times }, () => one)];
    });
  }
  const { resolvingCard = null } = ctx;
  let updated = updateEnduringStory(updateCityBlessing({ ...state },resolvingCard,controller));
  const logs = [...updated.logHistory];
  // "Put a +1/+1 counter on each creature you control" with hundreds of them:
  // from the tenth in a row on, one line that names their number.
  // What is said before each of them (a replacement: "1 becomes 2") is there once.
  let row = null;
  // A card lying face down in exile is not named.
  const inLog = c => c.faceDown && !c.faceDownFront ? 'a face-down card' : `"${c.name}"`;
  const notePlaced = (words, card) => {
    const between = row ? logs.slice(row.end) : [];
    const goesOn = row?.words === words && logs[row.at] === row.first && logs[row.end - 1] === row.last &&
      between.every((line, i) => String(line).startsWith('[Replacement]') && line === logs[row.at - between.length + i]);
    if (!goesOn) row = { words, count: 0, at: logs.length };
    row.count++;
    if (row.count >= 10) logs.splice(row.at);
    logs.push(row.count >= 10 ? `${words} ${row.count} cards.` : `${words} ${inLog(card)}.`);
    Object.assign(row, { first: logs[row.at], last: logs[logs.length - 1], end: logs.length });
  };
  const movedCardIds = new Set();
  // 0.8.4 S18 — "Exile Teferi's Protection": the resolving spell asked to be
  // exiled instead of binned; read by the disposal fallback below.
  let exileResolvingSpell = false, exileResolvingTime = 0;
  // EDHREC cluster 542 — this batch ended the turn (END_TURN, CR 723).
  let turnEnded = false;
  // …and the creatures it removed from combat ("those creatures", Illusionist's Gambit).
  let removedAttackerIds = null;
  // 0.7.20 ZB — the cards actually discarded by THIS batch (the AI's
  // heuristic picks and the player's whole-hand fast path). A later
  // DRAW_PER_DISCARDED_TYPES in the same list counts types among them; the
  // player's picker discards are added by the completion handler instead.
  const batchDiscards = [];
  // EDHREC cluster 400 — and by seat, for "each opponent who didn't discard
  // a nonland card this way" (Kroxa's LOSE_LIFE_UNLESS_DISCARDED).
  const batchDiscardsBySeat = {};
  const noteDiscards = (side, cards) => { batchDiscardsBySeat[side] = [...(batchDiscardsBySeat[side] || []), ...cards]; };
  // EDHREC cluster 139 — the casualty ledger: the permanents THIS batch's own
  // tagged removals took (`casualtyKey`), each as it last existed. Read by
  // "for each creature destroyed this way" (COUNT_SIZED) and the other
  // readers bound to the same key. Local to this call, never on `ctx`: a
  // nested call (a death trigger, state-based actions, a COUNT_SIZED part)
  // starts its own, so nothing it removes is counted here. A rest deferred
  // past a pause carries the records it reads (`priorCasualties`).
  const batchCasualties = [];
  const withPriorCasualties = rest => carryCasualties(rest, batchCasualties);
  // One event per exile instruction. Consecutive individual MOVE_CARDs
  // represent one bulk choice/cost; EXILE_TOP and EXILE_ZONE each stand alone.
  const exiledFromZones = [];
  const flushExileEvents=()=>{
    for(const side of new Set(exiledFromZones.splice(0))){
      updated=fireCardsExiled({...updated,logHistory:logs.splice(0)},side,{...ctx,deferTriggerAnnouncement:true,forceStackTriggers:true});
      logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
    }
  };
  // CR 903.9b — `cards` on their way to a hand or a library: the commanders
  // among them that go to the command zone instead are sent there, the rest
  // come back (one whose owner has chosen, with that choice). Of a merged
  // permanent only the commander card may go there (CR 725.3); its other
  // cards come back too.
  const pastCommandZone = (cards, to, hint) => cards.filter(Boolean).flatMap(card => {
    const home = commanderDestination(updated, card, to, hint);
    if (home.to === to && !home.settled) return [card];
    const pieces = splitMerged(card);
    if (home.to === to) return pieces.map(piece => markCommanderHome(piece, to));
    const going = pieces.find(piece => piece.isCommander) || card, key = zoneKey(ownerOf(going, hint), 'CommandZone');
    updated[key] = updateCommander(updated[key], going, { inZone: true });
    logs.push(commanderHomeLine(going, to));
    return pieces.filter(piece => piece !== going);
  });
  const damageHits = [];
  const damageSource = mut => {
    const snapshot = mut.sourceCard || resolvingCard?.originalCard || resolvingCard || null;
    const sameObject=c=>c.instanceId===snapshot?.instanceId&&(!Object.hasOwn(snapshot,'enteredAt')||
      (c.enteredAt??null)===(snapshot.enteredAt??null));
    const live = allOf(updated, 'Battlefield').find(sameObject);
    const original = allOf(state, 'Battlefield').find(sameObject);
    const source = live || original || snapshot;
    if (!source) return null;
    if (!live && !original && source.lastKnownDamageKeywords) return {...source,...source.lastKnownDamageKeywords,damageGrantedAbilities:[]};
    const statics = computeStatics(live ? updated : state);
    return { ...source, damageGrantedAbilities:live?activeDamageGrants(live,statics):[], lifelink: hasKeywordWithStatics(source, 'lifelink', statics),
      infect:hasKeywordWithStatics(source,'infect',statics),wither:hasKeywordWithStatics(source,'wither',statics),
      deathtouch: hasKeywordWithStatics(source, 'deathtouch', statics) };
  };
  const recordDamageHit = hit => {
    damageHits.push(hit);
    // EDHREC cluster 546 — which creature dealt damage to which this turn
    // ("a creature dealt damage by this creature this turn dies": Bushi
    // Tenderfoot, Sengir Vampire); combat's hits are noted by combatDamage.js.
    { const noted = noteCreatureDamage(updated.creatureDamageThisTurn, [hit]); if (noted !== updated.creatureDamageThisTurn) updated.creatureDamageThisTurn = noted; }
    // EDHREC cluster 541 — the noncombat damage each seat's sources dealt this
    // turn, by the source's colours ("red sources you controlled dealt 4 or
    // more noncombat damage this turn", Temple of Power). Combat damage never
    // passes this applier; a hit naming no source card says no colour.
    if (hit.amount > 0 && hit.source && hit.sourceSide) {
      const colors = [...cardColors(hit.source.originalCard || hit.source)];
      if (colors.length) {
        const mine = updated.noncombatDamageByColorThisTurn?.[hit.sourceSide] || {};
        updated.noncombatDamageByColorThisTurn = { ...(updated.noncombatDamageByColorThisTurn || {}),
          [hit.sourceSide]: { ...mine, ...Object.fromEntries(colors.map(c => [c, (Number(mine[c]) || 0) + hit.amount])) } };
      }
    }
    if (!(hit.amount > 0) || !hit.source?.lifelink || isLifeLocked(updated, hit.sourceSide) ||
        isEliminated(updated, hit.sourceSide)) return;
    // Deck D — "can't gain life" reaches lifelink too (CR 702.15b): the
    // damage is dealt, the gain does not happen, and the log says which
    // permanent forbade it.
    {
      const blockers = lifeGainBlockers(updated, hit.sourceSide);
      if (blockers.length > 0) {
        logs.push(`${labelFor(hit.sourceSide)} can't gain life ("${blockers[0].name}") — "${hit.source.name}"'s lifelink gains nothing.`);
        return;
      }
    }
    // Deck D — Phial's doubling reaches lifelink too (CR 614.5, once per source).
    const doubled = replaceLifeGain(updated, hit.sourceSide, hit.amount);
    const key = zoneKey(hit.sourceSide, 'Life');
    updated[key] = (updated[key] || 0) + doubled.amount;
    updated.lifeGainedThisTurn = { ...(updated.lifeGainedThisTurn || {}),
      [hit.sourceSide]: (updated.lifeGainedThisTurn?.[hit.sourceSide] || 0) + doubled.amount };
    logs.push(...doubled.lines);
    logs.push(`${labelFor(hit.sourceSide)} gains ${doubled.amount} life from "${hit.source.name}"'s lifelink.`);
    // EDHREC — the second life writer emits the gain's event too (CR
    // 702.15b: lifelink is a gain like any other), with what landed.
    if (doubled.amount > 0) {
      updated = emitEvent({ ...updated, logHistory: logs.splice(0, logs.length) }, {
        type: 'lifeGained', controller: hit.sourceSide, payload: { lifeGained: doubled.amount, affectedPlayer: hit.sourceSide }
      }, ctx).state;
      logs.push(...updated.logHistory);
      updated = { ...updated, logHistory: [] };
    }
  };

  // 0.5.0 B1 — replacement effects (CR 614) sit in FRONT of the switch, so
  // every rung that reaches this applier gets them: the named registry, the
  // compiled IR and the LLM enactor alike. Collected once per batch rather
  // than per mutation, since the board cannot change mid-batch in a way that
  // adds a replacement effect.
  const replacements = collectReplacements(updated);
  // Wave-3 3E — a CHOOSE_PLAYER that parks the human (or answers inline
  // through its resumer) takes the REST of the batch with it as the
  // continuation's `payload.rest`; nothing after it is applied here.
  let halted = false;
  let entryRest=null;
  let drawRest=null;
  const draw = (side, count) => {
    const beforeStack = state.stack || [];
    const drawn = drawCards({...updated, logHistory:logs.splice(0)}, side, count);
    const reveal = drawn.pendingResolutionChoice?.resumeKey === 'firstDrawReveal' || drawn.stack?.some(i=>i.card.drawReveal && !beforeStack.some(old=>old.instanceId===i.instanceId));
    updated = consumeDrawEvents(drawn, reveal ? {...ctx, forceStackTriggers:true, deferTriggerAnnouncement:true} : ctx);
    const req = updated.pendingResolutionChoice;
    if (isDrawParkKey(req?.resumeKey)) updated = {...updated, pendingResolutionChoice:{...req,
      payload:{...req.payload, previousStack:beforeStack}}};
    // Deck D — an AI seat's empty-library replacement is answered here and
    // now (the resumer settles it and draws what was still owed); a human's
    // stays parked and halts this batch below, exactly like the reveal.
    updated = answerAiDrawPark(updated, {...ctx, midResolution:true});
    logs.push(...updated.logHistory); updated = {...updated, logHistory:[]};
  };

  if (mutations && Array.isArray(mutations)) {
    mutations.forEach((rawMut, mutIndex) => {
      if (halted) return;
      const previous=mutations[mutIndex-1];
      if(!(previous?.type==='MOVE_CARD'&&previous.to==='exile'&&rawMut.type==='MOVE_CARD'&&rawMut.to==='exile'))flushExileEvents();
      if (isInstructionParkKey(updated.pendingResolutionChoice?.resumeKey)) {
        drawRest = withPriorCasualties(mutations.slice(mutIndex)); halted = true; return;
      }
      if(['CREATE_TOKEN','CREATE_TOKEN_BATCH'].includes(rawMut.type)&&hasDeferredEntry(updated)){
        entryRest=withPriorCasualties(mutations.slice(mutIndex));halted=true;return;
      }
      // EDHREC cluster 146 — what a rummage says after its discard ("…, then
      // draw a card", and Ashling's branches) waits for the discard the player
      // is choosing; the completion handler applies it in order.
      if (rawMut.afterDiscardOf && updated.pendingDiscardRequest?.side === rawMut.afterDiscardOf) {
        const { afterDiscardOf, ...parked } = rawMut, req = updated.pendingDiscardRequest;
        if (!(req.thenMutations || []).length) logs.push(`${labelFor(afterDiscardOf)} will finish "${resolvingCard?.name || ctx.resolvingCard?.name || 'the ability'}" once the discard is chosen.`);
        updated.pendingDiscardRequest = { ...req, thenMutations: [...(req.thenMutations || []), parked] };
        return;
      }
      // EDHREC cluster 287 — "for each flip you won": the flip this ability
      // just made decides how many. A numbered mutation is scaled (one event:
      // "put a +1/+1 counter … for each flip you won" is one counter event);
      // any other is applied once per won flip (Mirror March's copies).
      if (rawMut.perFlipWon) {
        const plain = { ...rawMut }, wins = updated.lastCoinFlip?.wins || 0;
        delete plain.perFlipWon;
        if (!wins) { logs.push(`${resolvingCard?.name || ctx.resolvingCard?.name || 'This ability'}: no flip was won — no effect.`); return; }
        const sized = Number.isFinite(plain.amount) ? [{ ...plain, amount: plain.amount * wins }] : Array.from({ length: wins }, () => plain);
        updated = applyMutations({ ...updated, logHistory: logs.splice(0, logs.length) }, sized, controller, { ...ctx, resolvingCard: null });
        logs.push(...(updated.logHistory || [])); updated = { ...updated, logHistory: [] };
        return;
      }
      const withSource = rawMut.type === 'DAMAGE_CREATURE' || (rawMut.type === 'CHANGE_LIFE' && rawMut.isDamage)
        ? { ...rawMut, sourceCard: damageSource(rawMut) } : rawMut;
      const replaced = replacements.length > 0 && !['CREATE_TOKEN','CREATE_TOKEN_BATCH'].includes(rawMut.type)
        ? replaceMutation(updated, withSource, controller, replacements)
        : { mutation: withSource, notes: [] };
      const mut = replaced.mutation;
      // EDHREC cluster 525 — what a "prevent the next N" shield prevented of
      // this damage is spent from it (CR 615.7).
      if (replaced.spentShields) updated = { ...updated, combatPreventionEffects: spendShields(updated.combatPreventionEffects, replaced.spentShields) };
      const beforeGraveyard={...updated};
      const beforeLore=mut.type==='ADD_COUNTER'?allOf(updated,'Battlefield').filter(isSaga):[];
      const beforeUntap=['TAP_UNTAP_CARD','GAIN_CONTROL'].includes(mut.type)?{...updated}:null;
      const beforeTapped=['TAP_UNTAP_CARD','MOVE_CARD','DAMAGE_CREATURE','DESTROY_ALL'].includes(mut.type)?{...updated}:null;
      replaced.notes.forEach(n => logs.push(n));

      switch (mut.type) {
        // EDHREC — a reanimation Aura attaching itself to the creature it just
        // returned (the registry's Necromancy arm; the human path stamps the
        // same two fields): both permanents must be on a battlefield now.
        case 'ATTACH_AURA': {
          const host=findPermanent(updated,mut.hostId)?.card,aura=findPermanent(updated,mut.auraId);
          if(!host||!aura||host.phasedOut){logs.push(`"${mut.sourceName||'The Aura'}" has nothing to attach to.`);break;}
          const auraKey=zoneKey(aura.seat,'Battlefield');
          updated[auraKey]=(updated[auraKey]||[]).map(c=>{if(c.instanceId!==mut.auraId)return c;const attached={...c,attachedTo:host.instanceId,attachedToName:host.name};delete attached.attachedToPlayer;delete attached.attachRefused;
            // "It becomes an Aura with …" (Necromancy): from here on it has the subtype (CR 205.1b).
            if(BECOMES_AURA.test(String(c.rulesText||'').toLowerCase())&&!(c.permanentAddedTypes||[]).includes('Aura'))attached.permanentAddedTypes=[...(c.permanentAddedTypes||[]),'Aura'];
            return attached;});
          logs.push(`"${aura.card.name}" is attached to "${host.name}".`);
          break;
        }
        // EDHREC cluster 225 — backup's grant: keyword lines as until-end-of-
        // turn keyword grants, the rest appended to the rules text under the
        // `originalRulesText` stamp the cleanup step restores.
        case 'GRANT_BACKUP': {
          const hit = findPermanent(updated, mut.cardId);
          if (!hit || hit.card.phasedOut) break;
          const keywordsOf = line => { const parts = line.replace(/\.$/, '').split(/,\s*|\s+and\s+/).map(p => p.trim().toLowerCase()).filter(Boolean);
            return parts.length && parts.every(p => GRANTABLE_KEYWORDS.has(p)) ? parts : null; };
          const flags = [], texts = [];
          for (const line of mut.lines || []) { const k = keywordsOf(line); if (k) flags.push(...k); else texts.push(line); }
          const timestamp = flags.length ? nextEffectTimestamp(updated) : null;
          if (timestamp !== null) updated.entryOrdinal = timestamp;
          const key = zoneKey(hit.seat, 'Battlefield');
          updated[key] = (updated[key] || []).map(c => {
            if (c.instanceId !== mut.cardId) return c;
            const next = { ...c };
            // The keyword flags GRANT_TEMP writes, recorded for the cleanup's removal.
            if (flags.length) {
              next.tempGrants = [...new Set([...(c.tempGrants || []), ...flags])];
              next.tempKeywordGrants = [...(c.tempKeywordGrants || []), ...flags.map(keyword => ({ keyword, timestamp }))];
              flags.forEach(flag => { next[flag] = true; });
            }
            if (texts.length) {
              if (c.originalRulesText === undefined) next.originalRulesText = c.rulesText ?? null;
              next.rulesText = [c.rulesText, ...texts].filter(Boolean).join('\n');
            }
            return next;
          });
          logs.push(`[Backup] "${hit.card.name}" gains ${mut.sourceName ? `"${mut.sourceName}"'s` : 'the'} other abilities until end of turn.`);
          break;
        }
        // EDHREC cluster 280 — a quoted ability (and keywords) until end of
        // turn: the text appended under the `originalRulesText` stamp the
        // cleanup step restores, as backup's is (Herd Heirloom, Vorpal Sword,
        // Hunter's Insight).
        case 'GRANT_TEXT_UNTIL_EOT': {
          const hit = findPermanent(updated, mut.cardId);
          if (!hit || hit.card.phasedOut) break;
          const flags = (mut.flags || []).filter(f => GRANTABLE_KEYWORDS.has(f)), texts = mut.lines || [];
          const timestamp = flags.length ? nextEffectTimestamp(updated) : null;
          if (timestamp !== null) updated.entryOrdinal = timestamp;
          const key = zoneKey(hit.seat, 'Battlefield');
          updated[key] = (updated[key] || []).map(c => {
            if (c.instanceId !== mut.cardId) return c;
            const next = { ...c };
            if (flags.length) {
              next.tempGrants = [...new Set([...(c.tempGrants || []), ...flags])];
              next.tempKeywordGrants = [...(c.tempKeywordGrants || []), ...flags.map(keyword => ({ keyword, timestamp }))];
              flags.forEach(flag => { next[flag] = true; });
            }
            if (texts.length) {
              if (c.originalRulesText === undefined) next.originalRulesText = c.rulesText ?? null;
              next.rulesText = [c.rulesText, ...texts].filter(Boolean).join('\n');
            }
            return next;
          });
          logs.push(`"${hit.card.name}" gains ${[...flags, ...texts.map(t => `"${t}"`)].join(' and ')} until end of turn${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }
        // EDHREC cluster 219 — reconfigure's "Unattach this permanent": the
        // same object only, and only while it is attached.
        case 'UNATTACH_EQUIPMENT': {
          const hit = findPermanent(updated, mut.cardId);
          if (!hit || hit.card.phasedOut || !hit.card.attachedTo || (mut.enteredAt !== undefined && (hit.card.enteredAt ?? null) !== mut.enteredAt)) break;
          const key = zoneKey(hit.seat, 'Battlefield');
          updated[key] = updated[key].map(c => c.instanceId === mut.cardId ? detachEquipment(c, findPermanent(updated, c.attachedTo)?.card) : c);
          logs.push(`[Equipment] "${hit.card.name}" becomes unattached${hit.card.reconfiguredOf ? ' and is a creature again' : ''}.`);
          break;
        }
        case 'ATTACH_EQUIPMENT': {
          const result=resolveEquipAttachment(updated,mut.sourceCard,mut.targetId,controller,mut.targetEnteredAt,{opponentsCreature:!!mut.opponentsCreature});
          updated=result.state;logs.push(`[Equip] ${result.message}`);break;
        }
        case 'ATTACH_FORTIFICATION': {
          const result=resolveFortifyAttachment(updated,mut.sourceCard,mut.targetId,controller,mut.targetEnteredAt);
          updated=result.state;logs.push(`[Fortify] ${result.message}`);break;
        }
        case 'ADD_REGENERATION_SHIELD': {
          const source=findPermanent(updated,mut.cardId)?.card;
          if (!source || source.phasedOut) break;
          for (const key of battlefieldKeys(updated)) updated[key]=(updated[key]||[]).map(c=>c.instanceId===mut.cardId
            ? {...c,regenerationShields:(c.regenerationShields||0)+1}:c);
          logs.push(`"${source.name}" gains a regeneration shield until end of turn.`);
          break;
        }
        // EDHREC cluster 136 — "Exile Urabrask, then return it to the
        // battlefield transformed" (Sheoldred, Fable chapter III). Only the
        // object the ability named: gone, phased out or a new object, nothing
        // happens. The two moves run with state-based actions and trigger
        // announcements deferred, so no commander choice or other check lands
        // between the exile and the return; a card that did not reach exile
        // (a token ceased to exist, a replacement sent it elsewhere) stays
        // where it went.
        case 'EXILE_RETURN_SELF': {
          const hit=findPermanent(updated,mut.cardId);
          if(!hit||hit.card.phasedOut||(hit.card.enteredAt??null)!==(mut.enteredAt??null)){
            logs.push(`[Return] "${hit?.card.name||'That permanent'}" is no longer the same object — nothing is exiled.`);break;
          }
          // EDHREC cluster 547 — "you may exile Ral. If you do, return him …
          // transformed" (Ral, Monsoon Mage, once the flip is won): a human
          // answers (the 'acceptOffer' resumer, the rest of the batch parked
          // behind it); an engine seat takes it.
          const offered=asSeat(controller,'ai');
          if(mut.optional&&mut.accepted===undefined&&seatIsHuman(updated,offered)&&!updated.pendingCardPick&&!updated.pendingResolutionChoice&&!updated.pendingAsEntersChoice){
            const front=String(hit.card.name).split(' // ')[0],other=mut.transformed?transformFace(hit.card,1):null;
            updated.pendingResolutionChoice={type:'resolutionChoice',kind:'options',controller:offered,who:offered,audience:offered,sourceCardName:hit.card.name,
              choiceLabel:'Exile and return?',choiceNote:`"${front}": you may exile it, then return it to the battlefield${other?` transformed into "${other.name}"`:''}.`,
              labels:[other?`Return as ${other.name}`:'Exile and return it','Leave it'],min:1,max:1,resumeKey:'acceptOffer',remainingSeats:[],answers:[],
              payload:{controller:offered,mutation:{...mut},continuations:[],previousStack:state.stack||[],sourceName:hit.card.name}};
            break;
          }
          if(mut.accepted===false){logs.push(`"${hit.card.name}" stays on the battlefield.`);break;}
          // Both moves hold their triggers back, so the leave and the entry
          // (a Saga's chapter I) are ordered and announced together after.
          const deferred={...ctx,resolvingCard:null,deferStateBasedActions:true,deferTriggerAnnouncement:true,forceStackTriggers:true};
          const before=updated.stack||[];
          // EDHREC cluster 551 — a merged permanent is exiled as its cards,
          // and "return that card" finds each: they return as permanents of
          // their own (CR 725.3, engine/mutate.js).
          const returning=mergedCardIds(hit.card);
          let next=applyMutations({...updated,logHistory:logs.splice(0)},[{type:'MOVE_CARD',cardId:mut.cardId,to:'exile'}],controller,deferred);
          const exiled=new Set(seatsOf(next).flatMap(seat=>(next[zoneKey(seat,'Exile')]||[]).map(c=>c.instanceId)));
          const landed=returning.some(id=>exiled.has(id));
          if(landed)next=applyMutations(next,returning.filter(id=>exiled.has(id)).map(id=>({type:'MOVE_CARD',cardId:id,to:'battlefield',transformed:!!mut.transformed&&id===mut.cardId,
            ...(mut.controller?{controller:mut.controller}:{})})),controller,deferred);
          // EDHREC cluster 547 — "If you do, …" (Liliana, Heretical Healer's
          // Zombie): only once the card is back on the battlefield.
          if(mut.then?.length&&landed&&findPermanent(next,mut.cardId))next=applyMutations(next,mut.then,controller,deferred);
          const ordered=orderSimultaneousTriggers(next,before);
          next=ctx.deferTriggerAnnouncement?ordered:orderNewControllerTriggers(ordered,before);
          logs.push(...next.logHistory);updated={...next,logHistory:[]};break;
        }
        // EDHREC cluster 545 — craft (CR 702.167a): "Return this card to the
        // battlefield transformed under its owner's control", from the exile
        // its cost put it in. Gone from there (a token, a commander moved to
        // the command zone) nothing returns; a card with no other face (a
        // copy that crafted) stays exiled. It enters carrying the craft's
        // key, which its materials were exiled under (engine/craft.js).
        case 'CRAFT_RETURN': {
          const exiled=seatsOf(updated).flatMap(seat=>updated[zoneKey(seat,'Exile')]||[]).find(c=>c.instanceId===mut.cardId);
          if(!exiled||!canTransform(exiled)){
            logs.push(exiled?`[Craft] "${exiled.name}" has no other face — it stays in exile.`:`[Craft] "${mut.name||'That card'}" is no longer in exile — nothing returns.`);break;
          }
          const next=applyMutations({...updated,logHistory:logs.splice(0)},[{type:'MOVE_CARD',cardId:mut.cardId,to:'battlefield',transformed:true,
            ...(mut.craftKey?{craftedWith:mut.craftKey}:{})}],controller,{...ctx,resolvingCard:null});
          logs.push(...next.logHistory);updated={...next,logHistory:[]};break;
        }
        case 'DESTROY_AND_LOSE_STATS': {
          const hit=findPermanent(updated,mut.cardId);
          if(!hit)break;
          const lastStats=effectiveStats(updated,hit.card);
          const deferred={...ctx,resolvingCard:null,deferStateBasedActions:true,deferTriggerAnnouncement:true,forceStackTriggers:true};
          const before=updated.stack||[];
          let next=applyMutations({...updated,logHistory:logs.splice(0)},[{type:'MOVE_CARD',cardId:mut.cardId,to:'graveyard',destroy:true}],controller,deferred);
          const remaining=findPermanent(next,mut.cardId);
          const same=remaining&&(remaining.card.enteredAt??null)===(hit.card.enteredAt??null);
          const stats=same?effectiveStats(next,remaining.card):lastStats;
          const loss=Math.max(0,stats.power+stats.toughness);
          next=applyMutations(next,[{type:'CHANGE_LIFE',target:same?remaining.seat:hit.seat,amount:-loss}],controller,deferred);
          const ordered=orderSimultaneousTriggers(next,before);
          next=ctx.deferTriggerAnnouncement?ordered:orderNewControllerTriggers(ordered,before);
          logs.push(...next.logHistory);updated={...next,logHistory:[]};break;
        }
        case 'MOVE_CARD': {
          const { cardId, controller: destControllerOverride, tapped, summoningSickness, position } = mut;
          let to=mut.to;
          if (!cardId) break;
          const beforeMove = { ...updated };

          // Locate the card in any zone (or the stack, or the resolving card)
          let foundCard = null;
          let foundZone = null;
          let foundIndex = -1;
          let deathMarks = null;
          // Zone-major, then seat order — the search order the two-seat list
          // had, for every seat at the table.
          const zones = ['Hand', 'Battlefield', 'Graveyard', 'Exile', 'Library']
            .flatMap(z => seatsOf(updated).map(s => zoneKey(s, z)));
          for (const zone of zones) {
            const idx = (updated[zone] || []).findIndex(c => c.instanceId === cardId);
            if (idx !== -1) {
              foundCard = updated[zone][idx];
              foundZone = zone;
              foundIndex = idx;
              break;
            }
          }
          if (!foundCard && updated.stack) {
            const idx = updated.stack.findIndex(item => item.card?.instanceId === cardId || item.instanceId === cardId);
            if (idx !== -1) {
              foundCard = updated.stack[idx].card;
              foundZone = 'stack';
              foundIndex = idx;
            }
          }
          if (!foundCard && resolvingCard && resolvingCard.instanceId === cardId) {
            foundCard = resolvingCard;
            foundZone = 'resolving';
          }
          if (!foundCard) {
            console.warn(`Mutations: MOVE_CARD target "${cardId}" not found in any zone.`);
            break;
          }
          if(to==='battlefield'&&mut.transformed){
            const back=transformFace(foundCard,1);
            if(!back){logs.push(`[Return] "${foundCard.name}" cannot enter transformed.`);break;}
            // EDHREC cluster 545 — a crafted card remembers its craft (CR 702.167c).
            foundCard={...back,transformCount:0,...(mut.craftedWith?{craftedWith:mut.craftedWith}:{})};
          }
          // EDHREC cluster 546 — "return it to the battlefield flipped" (Homura,
          // Human Ascendant; CR 710): the card enters as its other half.
          if(to==='battlefield'&&mut.flipped){
            const turned=flipFace(foundCard);
            if(!turned){logs.push(`[Return] "${foundCard.name}" cannot enter flipped.`);break;}
            foundCard=turned;
          }
          // EDHREC cluster 210 — manifest / cloak (CR 701.40a, 701.58a): the
          // card enters as a face-down 2/2 (cloak: with ward {2}); its front
          // is kept hidden for the turn-face-up special action.
          if(to==='battlefield'&&(mut.manifest==='manifest'||mut.manifest==='cloak')&&!foundCard.isToken&&
            ['Library','Hand','Graveyard','Exile'].includes(parseZoneKey(foundZone)?.zone))
            foundCard=faceDownObject(foundCard,mut.manifest);
          const fromZone = parseZoneKey(foundZone);
          // EDHREC cluster 152 — a permanent that "can't be sacrificed"
          // (Alexios) stays where it is; the choice pools never offer it, so
          // this is the backstop for a sacrifice named by id.
          if (mut.sacrifice && fromZone?.zone === 'Battlefield' && cantBeSacrificed(foundCard)) {
            logs.push(`[Rules] "${foundCard.name}" can't be sacrificed — it stays on the battlefield.`);
            break;
          }
          // EDHREC cluster 184 — Grafdigger's Cage: a creature card in a
          // graveyard or library can't enter the battlefield.
          if (to === 'battlefield' && ['Graveyard', 'Library'].includes(fromZone?.zone) && /\bcreature\b/i.test(String(foundCard.typeLine || ''))) {
            const cage = graveyardLibraryEntryLock(updated);
            if (cage) { logs.push(`[Rules] "${foundCard.name}" can't enter the battlefield from a ${fromZone.zone.toLowerCase()} ("${cage}").`); break; }
          }
          // An effect puts a modal card onto the battlefield front face up.
          // An instant/sorcery front cannot enter, even after its land was blinked.
          if(to==='battlefield'&&foundCard.layout==='modal_dfc'&&!foundCard.modalFront&&!isPermanentCard(foundCard)){
            logs.push(`[Rules] "${foundCard.name}" cannot enter the battlefield with its nonpermanent front face.`);
            break;
          }
          const zoneSide = fromZone ? fromZone.seat : null;
          const ownerHint = destControllerOverride || zoneSide || controller;
          const override = destControllerOverride ? asSeat(destControllerOverride, 'ai') : null;
          const destController = to === 'battlefield'
            ? (override || ownerOf(foundCard, ownerHint))
            : ownerOf(foundCard, ownerHint);
          let entryOverrides={tapped,summoningSickness,...(mut.entryCounters?{entryCounters:mut.entryCounters}:{}),...(mut.creatureCounters?{creatureCounters:mut.creatureCounters}:{}),
            // EDHREC cluster 59 — the human's put pick arrives as a MOVE_CARD
            // carrying the put riders (Sneak Attack's haste and end-step sacrifice).
            ...(mut.putRiders?{putRiders:mut.putRiders}:{}),
            ...(mut.entryAddedTypes?{entryAddedTypes:mut.entryAddedTypes}:{}),...(mut.entryAddedColors?{entryAddedColors:mut.entryAddedColors}:{}),...(mut.unearthed?{unearthed:mut.unearthed}:{}),
            ...(mut.leavesToExile?{leavesToExile:mut.leavesToExile}:{})};
          if(to==='battlefield'){
            const resolving=foundZone==='stack'||foundZone==='resolving';
            const prep=preflightMutationEntries(updated,[{card:foundCard,controller:destController,
              origin:resolving?null:entryOriginOf(updated,foundCard,foundZone),
              ...(resolving?{mode:'spell',overrides:{auraAttachment:auraAttachmentFromFields(foundCard,updated)}}:{})
            }],mut,controller,ctx);
            if(prep.pending){updated=prep.state;break;}
            if(!prep.ready.length){
              logs.push(`[Aura] "${foundCard.name}" cannot enter — no legal attachment was chosen.`);
              // Resolving Aura spells are disposed rather than offered a new
              // host. Effect entries from real zones stay exactly where found.
              if(resolving){
                if(foundZone==='stack')updated.stack=updated.stack.filter((_,idx)=>idx!==foundIndex);
                if(!foundCard.isCopy&&!foundCard.isToken){const key=zoneKey(ownerOf(foundCard,ownerHint),'Graveyard');
                  updated[key]=[...(updated[key]||[]),restoreCastFace(foundCard)];}
                movedCardIds.add(cardId);
              }
              break;
            }
            entryOverrides={...entryOverrides,...prep.ready[0].overrides};
            foundCard=prep.ready[0].card;
            // Preflight entry choices before committing this atomic payment
            // and entry. A zero-life payer must not lose while an as-enters
            // choice is still completing the same resolving ability.
            if(mut.entryLifePayment!==undefined){
              const cost=mut.entryLifePayment;
              if(!Number.isInteger(cost)||cost<0||isEliminated(updated,destController)||
                cost>0&&(isLifeLocked(updated,destController)||updated[zoneKey(destController,'Life')]<cost))break;
              const paid=applyMutations({...updated,logHistory:logs.splice(0)},[{type:'CHANGE_LIFE',target:destController,amount:-cost}],destController,
                {...ctx,resolvingCard:null,deferStateBasedActions:true,deferTriggerAnnouncement:true,forceStackTriggers:true});
              updated={...paid,logHistory:[]};logs.push(...paid.logHistory);
            }
          }
          if (foundZone?.endsWith('Hand')) {foundCard={...foundCard};delete foundCard.drawObjectId;delete foundCard.drawRevealIds;delete foundCard.drawnAtTurn;}
          if (foundZone?.endsWith('Library') && to === 'graveyard') foundCard={...foundCard,milledTurn:turnOrdinal(updated)};
          else if (foundZone?.endsWith('Graveyard') && to !== 'graveyard' && foundCard.milledTurn != null) {
            foundCard={...foundCard};delete foundCard.milledTurn;
          }
          // EDHREC — a hand imprint leaving exile un-imprints its artifact: Chrome
          // Mox's stamped colours go with the card (engine/imprintHand.js).
          const departingImprint = foundZone?.endsWith('Exile') && typeof foundCard.imprintedBy === 'string' && foundCard.imprintedBy.endsWith(':imprintHand') ? foundCard.imprintedBy : null;
          if (departingImprint) for (const key of battlefieldKeys(updated)) updated[key] = (updated[key] || []).map(c => {
            if (imprintHandKey(c) !== departingImprint) return c;
            const stripped = { ...c }; delete stripped.imprintedColors; delete stripped.imprintedName; delete stripped.imprintedTypes; return stripped;
          });
          if (foundZone?.endsWith('Exile')) {foundCard={...foundCard};if(!foundCard.faceDownFront)delete foundCard.faceDown;delete foundCard.hideawayOf;delete foundCard.hiddenBy;delete foundCard.exileReturnId;delete foundCard.exiledBy;delete foundCard.replacementCounters;delete foundCard.exiledWith;delete foundCard.exiledWithName;delete foundCard.livingDeathExile;delete foundCard.linkedExile;delete foundCard.sacrificeArchive;delete foundCard.castPermission;delete foundCard.imprintedBy;delete foundCard.imprintOrdinal;delete foundCard.castCostExile;delete foundCard.suspendId;delete foundCard.gainedSuspend;delete foundCard.counters;}
          if (foundZone?.endsWith('Graveyard')) foundCard=leaveGraveyard(foundCard);
          // EDHREC cluster 133 — read the stack card's exile mark before the filing strips it.
          const stackCastExile = (foundZone === 'stack' || foundZone === 'resolving') && !foundCard.isCopy ? foundCard.castExile : undefined;
          if (to !== 'battlefield' && (foundZone === 'stack' || foundZone === 'resolving')) foundCard = restoreCastFace(endBestow(foundCard));
          if (foundZone?.endsWith('Exile') && foundCard.reboundId) {
            foundCard = { ...foundCard }; delete foundCard.reboundId;
          }

          // Triggers/abilities have no physical card — they never move to a
          // zone. Pull them off the stack and stop; placing one in a graveyard
          // or exile is always a bug (e.g. an enactor emitting MOVE_CARD for a
          // resolving combat trigger).
          if (foundCard.isTrigger || foundCard.isAbility) {
            if (foundZone === 'stack') {
              updated.stack = updated.stack.filter((_, idx) => idx !== foundIndex);
            }
            movedCardIds.add(cardId);
            logs.push(`[Ability/Trigger] "${foundCard.name}" finishes resolving and leaves the Stack.`);
            break;
          }

          // EDHREC cluster 130 — a destroy acts only on a permanent (CR 400.7):
          // the second of two destroy modes aimed at one Sol Ring finds it in
          // the graveyard and does nothing.
          if (mut.destroy && foundZone && !foundZone.endsWith('Battlefield') && foundZone !== 'stack' && foundZone !== 'resolving') {
            logs.push(`"${foundCard.name}" is no longer on the battlefield — it is not destroyed again.`); break;
          }
          if (foundZone?.endsWith('Battlefield') && mut.destroy && to==='graveyard') {
            if (hasKeywordWithStatics(foundCard,'indestructible',computeStatics(updated))) {
              logs.push(`"${foundCard.name}" is indestructible and is not destroyed.`); break;
            }
            if (canRegenerate(foundCard,mut.noRegeneration)) {
              updated[foundZone]=updated[foundZone].map(c=>c.instanceId===foundCard.instanceId?regenerateCard(c):c);
              logs.push(`"${foundCard.name}" regenerates instead of being destroyed.`); break;
            }
            if (shieldCountersOn(foundCard) > 0) {
              updated[foundZone]=updated[foundZone].map(c=>c.instanceId===foundCard.instanceId?spendShieldCounter(c):c);
              logs.push(`A shield counter is removed from "${foundCard.name}" instead of it being destroyed.`); break;
            }
            // EDHREC cluster 171 — umbra armor: the Aura is destroyed instead.
            const umbra = umbraArmorFor(updated, foundCard);
            if (umbra) {
              updated[foundZone] = updated[foundZone].map(c => c.instanceId === foundCard.instanceId ? umbraSaved(c) : c);
              logs.push(`[Umbra armor] "${umbra.name}" is destroyed instead of "${foundCard.name}".`);
              updated = applyMutations({ ...updated, logHistory: logs.splice(0, logs.length) },
                [{ type: 'MOVE_CARD', cardId: umbra.instanceId, to: 'graveyard', destroy: true }], controller, { ...ctx, resolvingCard: null });
              logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
              break;
            }
          }

          if(foundZone?.endsWith('Battlefield')&&foundCard.unearthed?.id&&to!=='exile'&&to!=='battlefield'){
            to='exile';logs.push(`[Unearth] "${foundCard.name}" is exiled instead of leaving for another zone.`);
          }else if(foundZone?.endsWith('Battlefield')&&foundCard.leavesToExile&&to!=='exile'&&to!=='battlefield'){
            // EDHREC cluster 555 — From the Catacombs' replacement (unearth's, alone).
            to='exile';logs.push(`"${foundCard.name}" is exiled instead of leaving for another zone ("${foundCard.leavesToExile.sourceName||'replacement'}").`);
          }
          // Flashback replaces every departure from the stack, including a
          // spell's own instruction to return or shuffle itself elsewhere.
          // EDHREC cluster 133 — Torrential Gearhulk's exile replaces only the
          // graveyard (`exileScope: 'graveyard'`): its spell bounced goes home.
          const onlyGraveyard = (ctx.exileScope === 'graveyard' && resolvingCard?.instanceId === foundCard.instanceId) ||
            (foundZone === 'stack' && updated.stack[foundIndex]?.exileScope === 'graveyard');
          const markExile = stackCastExile && (stackCastExile === 'any' ? to !== 'exile' : to === 'graveyard');
          if ((foundZone === 'stack' || foundZone === 'resolving') && !foundCard.isCopy && (markExile ||
            (((ctx.exileOnResolve && resolvingCard?.instanceId === foundCard.instanceId) ||
              (foundZone === 'stack' && updated.stack[foundIndex]?.exileOnResolve)) && to !== 'exile' && (!onlyGraveyard || to === 'graveyard')))) {
            to='exile';logs.push(`"${foundCard.name}" is exiled by its casting permission instead of leaving for another zone.`);
          }
          if(foundZone?.endsWith('Battlefield')&&to==='graveyard'&&deathDestination(updated,foundCard,zoneSide)==='Exile'){
            to='exile';logs.push(`[Replacement] "${foundCard.name}" is exiled instead of dying.`);
            // EDHREC cluster 127 — the replacement's own marks on the card it
            // exiles, read now while the permanent is still on the field; put
            // on the exiled card only, never on the departure snapshot.
            deathMarks=deathExileCard(updated,foundCard,zoneSide);
          }
          // CR 903.9b — its owner may put a commander into the command zone
          // instead (engine/commanderHome.js), before anything has moved.
          let insteadOf=mut.insteadOf;
          const home=fromZone?.zone.toLowerCase()===to?{to,settled:false}:commanderDestination(updated,foundCard,to,ownerHint);
          const replaced=home.to!==to; // then one line says where it went, not two
          if(replaced){logs.push(commanderHomeLine(foundCard,to));insteadOf=to;to=home.to;}
          if (foundZone && foundZone !== 'resolving') {
            if (foundZone === 'stack') {
              updated.stack = updated.stack.filter((_, idx) => idx !== foundIndex);
            } else {
              updated[foundZone] = updated[foundZone].filter((_, idx) => idx !== foundIndex);
            }
          }

          // 0.3.2 T2 / CR 400.3. A card leaving the battlefield or the stack
          // goes to its OWNER's hand, library, graveyard or exile — only the
          // battlefield has a controller, so only the battlefield honors an
          // explicit `controller` override. Stealing a creature and killing it
          // used to put it in the thief's graveyard, permanently out of its
          // owner's deck.
          //
          // The override still acts as a HINT when ownership is genuinely
          // unknown (unprefixed test stubs, hand-built fixtures): ownerOf
          // reads `card.owner`, then the instanceId prefix, and only then
          // falls back to it. Real cards always answer before that.
          if (to === 'commandZone') {
            // 0.6.0 E9b review / CR 903.9b — a commander bound for the
            // library, hand, graveyard or exile may go to the command zone
            // instead; the zone holds its own commander instance, so the
            // battlefield copy simply leaves and the flag flips.
            const czKey = zoneKey(destController, 'CommandZone');
            // EDHREC cluster 551 — a merged permanent's commander card alone
            // goes home (CR 725.3); its other cards go where the effect sent
            // the permanent (`insteadOf`, the zone the command zone replaced).
            if (fromZone?.zone === 'Battlefield' && foundCard.mergedCards) {
              const elsewhere = ['library', 'hand', 'exile'].includes(insteadOf) ? insteadOf : 'graveyard';
              for (const piece of splitMerged(foundCard)) {
                const owner = ownerOf(piece, destController);
                if (piece.isCommander) {
                  const ownCz = zoneKey(owner, 'CommandZone');
                  updated[ownCz] = updateCommander(updated[ownCz], piece, { inZone: true });
                  if (!replaced) logs.push(`Commander "${piece.name}" returns to ${labelFor(owner)}'s Command Zone.`);
                  continue;
                }
                const key = zoneKey(owner, elsewhere[0].toUpperCase() + elsewhere.slice(1)), pile = updated[key] || [];
                const at = elsewhere !== 'library' ? pile.length : Number.isFinite(position) ? Math.max(0, Math.min(Math.floor(position), pile.length)) : 0;
                updated[key] = [...pile.slice(0, at), piece, ...pile.slice(at)];
                logs.push(elsewhere === 'library' ? `[Mutate] A card of "${foundCard.name}" is put into ${labelFor(owner)}'s library.` : `[Mutate] "${piece.name}", a card of "${foundCard.name}", moves to ${labelFor(owner)}'s ${elsewhere}.`);
              }
            } else {
              updated[czKey] = updateCommander(updated[czKey],foundCard,{inZone:true});
              if (!replaced) logs.push(`Commander "${foundCard.name}" returns to ${labelFor(destController)}'s Command Zone.`);
            }
          } else if (to === 'battlefield') {
            const currentLogs = logs.splice(0, logs.length); // hand logs to enterBattlefield chain
            const enteredFrom = fromZone ? { zone: fromZone.zone, seat: fromZone.seat, cardId: foundCard.instanceId } : { zone: 'Stack', seat: null, cardId: foundCard.instanceId };
            updated = enterBattlefield({ ...updated, logHistory: currentLogs }, foundCard, destController, { ...ctx, enteredFrom }, entryOverrides);
            logs.push(...updated.logHistory);
            updated.logHistory = [];
            logs.push(deferredEntryChoice(updated.pendingAsEntersChoice)?`"${foundCard.name}" awaits its entry choice.`:
              (updated[zoneKey(destController, 'Battlefield')] || []).some(c => c.instanceId === foundCard.instanceId) ? `"${foundCard.name}" enters the Battlefield under ${labelFor(destController)}'s control.` : `"${foundCard.name}" does not enter the battlefield.`);
          } else if (foundCard.isCopy) {
            // 0.8.4 S16 — a COPY of a spell leaving the stack ceases to exist
            // (CR 707.10a): it is not a card and reaches no hand, library,
            // graveyard or exile. The enactor's MOVE_CARD and Narset's
            // "return it to its owner's hand" both land here.
            logs.push(`The copy of "${foundCard.name}" leaves the Stack and ceases to exist.`);
          } else if (foundCard.isToken) {
            logs.push(`Token "${foundCard.name}" leaves the battlefield/stack and dissolves.`);
            // EDHREC cluster 472 — an exiled token still owes the replacement's token (Nemata).
            if (deathMarks?.replacementToken) updated.pendingReplacementTokens = [...(updated.pendingReplacementTokens || []), deathMarks.replacementToken];
          } else {
            let destKey = '';
            if (to === 'hand') { foundCard = { ...foundCard }; delete foundCard.drawnAtTurn; }
            if (to === 'hand') destKey = zoneKey(destController, 'Hand');
            else if (to === 'graveyard') destKey = zoneKey(destController, 'Graveyard');
            else if (to === 'exile') {
              destKey = zoneKey(destController, 'Exile');
              if(mut.suspend)foundCard={...foundCard,suspendId:mut.suspend.id,counters:{time:mut.suspend.count}};
              if(mut.castCostExile)foundCard={...foundCard,castCostExile:mut.castCostExile};
              if(mut.sharedExileLink)foundCard={...foundCard,castPermission:{...mut.sharedExileLink,includeLands:true,anyColor:true,exileId:generateInstanceId('shared_exile')}};
              if(mut.archiveLink)foundCard={...foundCard,sacrificeArchive:{...mut.archiveLink,exileId:generateInstanceId('archive_exile')}};
              // 0.7.6 V1 — Laelia watches cards put into exile FROM A LIBRARY
              // OR GRAVEYARD (Osgir's activation, graveyard hate). A permanent
              // exiled off the battlefield is not that event, so the source
              // zone decides, not the destination.
              if (fromZone && (fromZone.zone === 'Graveyard' || fromZone.zone === 'Library')) exiledFromZones.push(fromZone.seat);
            }
            else if (to === 'library') destKey = zoneKey(destController, 'Library');

            if (destKey) {
              // EDHREC — a permanent leaving the battlefield sheds its OBJECT
              // attachment in its new zone (a recast Necromancy must not read as
              // an Aura attached to its old host); a Curse's player stamp stays,
              // as the enters-line refusal path expects, and the departure
              // snapshot `foundCard`, emitted below, keeps everything for its
              // leave triggers.
              let unattached = fromZone?.zone === 'Battlefield' && (foundCard.attachedTo || foundCard.attachedToGraveyardCardId)
                ? (() => { const bare = { ...foundCard }; delete bare.attachedTo; delete bare.attachedToGraveyardCardId; if (!bare.attachedToPlayer) delete bare.attachedToName; return bare; })()
                : foundCard;
              // EDHREC cluster 131 — a new object is no Ring-bearer (CR 400.7).
              if (fromZone?.zone === 'Battlefield' && unattached.ringBearer) { unattached = { ...unattached }; delete unattached.ringBearer; }
              const markedCard = deathMarks && to === 'exile'
                ? { ...unattached, ...Object.fromEntries(['counters', 'replacementCounters', 'exiledWith', 'exiledWithName', 'castPermission', 'replacementGain', 'replacementToken'].filter(k => k in deathMarks).map(k => [k, deathMarks[k]])) }
                : unattached;
              // EDHREC cluster 188 — Squee, the Immortal: "You may cast this card
              // … from exile" — its owner's standing permission, stamped as it lands.
              const printedPlaced = to === 'exile' && !markedCard.castPermission && printedExileSelfCast(markedCard)
                ? { ...markedCard, castPermission: { by: ownerOf(markedCard, destController), printed: true } }
                : markedCard;
              // EDHREC cluster 267 — the exiling object, for "until ~ leaves
              // the battlefield" and "the exiled card" (engine/linkedExile.js).
              const linkedPlaced = to === 'exile' && mut.exiledBy ? { ...printedPlaced, exiledBy: mut.exiledBy } : printedPlaced;
              // EDHREC cluster 532 — "exile it … with a stash counter on it"
              // (Tinybones, Bauble Burglar): the counters it is exiled with.
              const countedCard = to === 'exile' && mut.exileCounters ? { ...linkedPlaced, counters: { ...mut.exileCounters } } : linkedPlaced;
              // "Exile it face down": the table sees that a card went, not which (enactorSight.js).
              const placedCard = to === 'exile' && mut.hiddenAway ? hiddenAwayCard(countedCard, mut.hiddenAway.sourceId, mut.hiddenAway.by) : countedCard;
              // EDHREC cluster 551 — a merged permanent is its cards in the new
              // zone at once, each on its own (CR 725.3, engine/mutate.js).
              const placedCards = (fromZone?.zone === 'Battlefield' && placedCard.mergedCards ? splitMerged(placedCard) : [placedCard])
                .map(c => (home.settled ? markCommanderHome(c, to) : c));
              const splitLine = mergedSplitNote(placedCard, placedCards, to);
              // 0.7.19 — a NUMERIC position is a depth: "just beneath the top N
              // cards of that library" (Underdark Rift). Read here rather than
              // in a second mover so the tuck inherits everything this case
              // already answers — CR 400.3 ownership, `leavesBattlefield` below,
              // the token-dissolves branch above. A depth past the end is the
              // bottom, which is what the card says happens.
              if (to === 'library' && Number.isFinite(position)) {
                const lib = updated[destKey] || [];
                const at = Math.max(0, Math.min(Math.floor(position), lib.length));
                updated[destKey] = [...lib.slice(0, at), ...placedCards, ...lib.slice(at)];
                logs.push(`${mut.unrevealed ? 'A card' : `"${foundCard.name}"`} is put into ${labelFor(destController)}'s library beneath the top ${at} card(s).`);
              } else if (to === 'library' && position !== 'bottom') {
                updated[destKey] = [...placedCards, ...(updated[destKey] || [])];
                // EDHREC cluster 464 — a hidden card put back (Brainstorm's,
                // Brainstone's) is not named: the log feeds every seat.
                logs.push(mut.unrevealed ? `A card moves to top of ${labelFor(destController)}'s library.` : `"${foundCard.name}" moves to top of ${labelFor(destController)}'s library.`);
              } else if (to === 'library') {
                updated[destKey] = [...(updated[destKey] || []), ...placedCards];
                logs.push(mut.unrevealed ? `A card moves to bottom of ${labelFor(destController)}'s library.` : `"${foundCard.name}" moves to bottom of ${labelFor(destController)}'s library.`);
              } else {
                updated[destKey] = [...(updated[destKey] || []), ...placedCards];
                logs.push(mut.unrevealed&&fromZone?.zone==='Library'&&to==='hand'
                  // 'unsearched': from a look at the top, or by its place in the library.
                  ?`${labelFor(destController)} puts a ${mut.unrevealed==='unsearched'?'card from their library':'searched card'} into their hand.`
                  :mut.unrevealed&&fromZone?.zone==='Exile'&&to==='hand'
                    ?`${labelFor(destController)} puts a face-down exiled card into their hand.`
                  :`${mut.unrevealed ? 'A card' : `"${foundCard.name}"`} moves to ${labelFor(destController)}'s ${to}${mut.hiddenAway ? ' face down' : ''}.`);
              }
              if (splitLine) logs.push(splitLine);
            }
          }

          movedCardIds.add(cardId);
          // EDHREC cluster 139 — a tagged removal writes what it actually
          // took, after every break above (indestructible, regeneration, a
          // replacement's new destination), as it last existed.
          if (mut.casualtyKey && fromZone?.zone === 'Battlefield') batchCasualties.push(casualtyRecord(beforeMove, foundCard, fromZone.seat,
            { key: mut.casualtyKey, verb: mut.destroy ? 'destroy' : mut.sacrifice ? 'sacrifice' : to === 'exile' ? 'exile' : to, to }));

          // 'dies' event: a PERMANENT moving battlefield → graveyard (tokens
          // included — they touch the yard before dissolving). Bounces and
          // exiles are not deaths.
          //
          // 0.6.0 E11b review — the creature gate here was an inconsistency,
          // not a rule: DESTROY_ALL already fires this event for every
          // casualty whatever its type, so "another artifact you control is
          // put into a graveyard from the battlefield" (Scrap Trawler) was
          // deliverable through a wipe and silent through a sacrifice. The
          // bus now reports the zone change for all permanents and the
          // CONSUMERS gate on type — observesDies below, the registry's
          // creature-death entries, and subjectTypeOf for compiled triggers.
          {
            // EDHREC cluster 127 — the arrival's replacement and trigger lines
            // land in this loop's buffer, not in a logHistory the next step resets.
            {const kept=updated.logHistory||[];updated=observeGraveyardArrivals(beforeGraveyard,updated,ctx);
              logs.push(...(updated.logHistory||[]).slice(kept.length));updated={...updated,logHistory:kept};}
            const fromBattlefield = fromZone?.zone === 'Battlefield';
            // EDHREC cluster 64 — Thrilling Encore reads "put there from the
            // battlefield this turn" off the card: the turn it arrived,
            // scrubbed when it leaves the graveyard.
            if (fromBattlefield && to === 'graveyard') {
              const arrivedTurn = turnOrdinal(updated);
              for (const seat of seatsOf(updated)) { const key = zoneKey(seat, 'Graveyard');
                if ((updated[key] || []).some(c => c.instanceId === cardId)) updated[key] = updated[key].map(c => c.instanceId === cardId ? { ...c, graveyardFromBattlefieldTurn: arrivedTurn } : c); }
            }
            // 0.6.6 L2 — this is the ONE departure site whose destination is not
            // always a graveyard, so it is the one that made `leavesBattlefield`
            // a different question from `dies`. Exiled, bounced and shuffled-away
            // permanents left too.
            if (fromBattlefield) {
              const diedController = fromZone.seat;
              const currentLogs = logs.splice(0, logs.length);
              updated = emitPermanentLeft(
                { ...updated, logHistory: currentLogs },
                foundCard, diedController, { ...ctx, beforeBattlefieldState: beforeMove }, { toGraveyard: to === 'graveyard', destination:to, sacrificed:mut.sacrifice===true }).state;
              logs.push(...updated.logHistory);
              updated = { ...updated, logHistory: [] };
            }
            // EDHREC cluster 165 — a discard paid as a COST (cycling, "Discard
            // a card: …") is a discard: announced as every other discard is.
            if (mut.discarded && fromZone?.zone === 'Hand' && to === 'graveyard') {
              const currentLogs = logs.splice(0, logs.length);
              updated = emitEvent({ ...updated, logHistory: currentLogs }, { type: 'discard', controller: fromZone.seat, subject: foundCard }, ctx).state;
              // EDHREC cluster 295 — and the discard as a whole.
              updated = emitDiscardBatch(updated, fromZone.seat, [foundCard], ctx);
              logs.push(...updated.logHistory);
              updated = { ...updated, logHistory: [] };
            }
          }
          break;
        }

        case 'CREATE_TOKEN':
        case 'CREATE_TOKEN_BATCH': {
          // EDHREC cluster 292 — an Incubator's counters (`incubate`) are entry counters.
          const recipes=(mut.type==='CREATE_TOKEN_BATCH'?mut.tokens:[mut]).map(r=>Number.isFinite(r.incubate)&&r.incubate>0
            ?{...r,entryCounters:{...(r.entryCounters||{}),'+1/+1':r.incubate}}:r);
          updated=beginTokenCreation({...updated,logHistory:logs.splice(0,logs.length)},recipes,controller,ctx);
          logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          break;
        }

        // EDHREC — Amass (CR 701.47): put N +1/+1 counters on an Army the
        // controller controls, minting a 0/0 black Army token of the amassed
        // type first when there is none ("amass Orcs 1" an Orc Army, CR
        // 701.47a); the Army becomes the amassed type too. The
        // counters go through the CR 614.1c layer (a Doubling Season doubles
        // them) exactly as an ADD_COUNTER would.
        case 'AMASS': {
          const seat = asSeat(mut.controller || controller, 'ai');
          const fKey = zoneKey(seat, 'Battlefield');
          const n = Math.max(0, Math.floor(Number(mut.amount) || 0));
          const word = String(mut.subtype || '').replace(/s$/i, '');
          const isArmy = c => !c.phasedOut && /\bArmy\b/i.test(String(c.typeLine || ''));
          let army = (updated[fKey] || []).find(isArmy);
          if (!army) {
            // The token is of the amassed subtype (CR 701.47a): "Amass Orcs"
            // makes an Orc Army, never a Zombie one.
            const kin = word ? word[0].toUpperCase() + word.slice(1).toLowerCase() : 'Zombie';
            updated = beginTokenCreation({ ...updated, logHistory: logs.splice(0, logs.length) },
              [{ type: 'CREATE_TOKEN', controller: seat, amount: 1, name: `${kin} Army Token`, typeLine: `Token Creature — ${kin} Army`, power: '0', toughness: '0', color: 'black' }], seat, ctx);
            logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
            army = [...(updated[fKey] || [])].reverse().find(c => c.isToken && isArmy(c));
          }
          if (!army) { logs.push(`[Amass] ${labelFor(seat)} has no Army to amass.`); break; }
          const grown = n > 0 ? replaceCounterAmount(updated, seat, army, '+1/+1', n, collectReplacements(updated)) : { amount: 0, notes: [] };
          (grown.notes || []).forEach(note => logs.push(note));
          const counters = { ...normalizeCounters(army) };
          counters['+1/+1'] = (counters['+1/+1'] || 0) + grown.amount;
          const typeLine = word && !new RegExp(`\\b${word}\\b`, 'i').test(String(army.typeLine || ''))
            ? String(army.typeLine || '').replace(/\bArmy\b/, `${word} Army`) : army.typeLine;
          updated[fKey] = (updated[fKey] || []).map(c => c.instanceId === army.instanceId ? { ...c, counters, typeLine } : c);
          logs.push(`[Amass] ${labelFor(seat)} amasses ${mut.subtype || 'an Army'} ${n}: "${army.name}" gets ${grown.amount} +1/+1 counter(s)${typeLine !== army.typeLine ? ` and is ${/^[aeiou]/i.test(word) ? 'an' : 'a'} ${word} Army` : ''}.`);
          break;
        }
        // EDHREC cluster 553 — empower (engine/empower.js): N loyalty counters
        // on a Jace token, a blue Jace planeswalker token created first when
        // the controller has none; a choice among two or more.
        case 'EMPOWER': {
          const seat=asSeat(mut.controller||controller,'ai'),amount=Math.max(0,Math.floor(Number(mut.amount)||0));
          const name=mut.sourceName||resolvingCard?.name||'Empower';
          if(!liveSeats(updated).includes(seat))break;
          let cands=empowerCandidates(updated,seat);
          if(!cands.length){
            logs.push(`[Empower] "${name}": ${labelFor(seat)} controls no Jace token and creates one.`);
            updated=beginTokenCreation({...updated,logHistory:logs.splice(0,logs.length)},[{type:'CREATE_TOKEN',controller:seat,amount:1,...JACE_TOKEN}],seat,ctx);
            logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
            cands=empowerCandidates(updated,seat);
            if(!cands.length){logs.push(`[Empower] "${name}": ${labelFor(seat)} has no Jace token to empower.`);break;}
          }
          let pick=mut.chosenId?cands.find(c=>c.instanceId===mut.chosenId)||null:null;
          if(!pick&&cands.length>1&&seatIsHuman(updated,seat)&&!updated.pendingCardPick&&!updated.pendingResolutionChoice&&!updated.pendingAsEntersChoice){
            updated.pendingResolutionChoice={type:'resolutionChoice',kind:'cards',controller:seat,who:seat,audience:seat,sourceCardName:name,
              cards:cands,min:1,max:1,choiceLabel:'Empower',resumeKey:'empower',remainingSeats:[],answers:[],
              prompt:`Empower Jace ${amount}: choose the Jace token to put ${amount} loyalty counter${amount===1?'':'s'} on.`,
              payload:{controller:seat,amount,candidateIds:cands.map(c=>c.instanceId),candidateEnteredAt:Object.fromEntries(cands.map(c=>[c.instanceId,c.enteredAt??null])),
                continuations:[],previousStack:state.stack||[],sourceName:name}};
            logs.push(`[Empower] "${name}": ${labelFor(seat)} chooses which Jace token to empower.`);
            break;
          }
          pick=pick||bestEmpowerTarget(cands);
          logs.push(`[Empower] "${name}": ${labelFor(seat)} empowers Jace ${amount} — "${pick.name}" gets ${amount} loyalty counter${amount===1?'':'s'}.`);
          updated=applyMutations({...updated,logHistory:logs.splice(0)},[{type:'ADD_COUNTER',cardId:pick.instanceId,counterType:'loyalty',amount}],seat,
            {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true});
          logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          break;
        }

        // EDHREC — Mistrise Village: "The next spell you cast this turn can't be
        // countered." A per-seat one-shot on state; the cast funnel stamps the
        // next spell that seat casts and clears it, the turn change clears it.
        // EDHREC cluster 174 — the seat's spells (of these types) can't be
        // countered for the rest of the turn (Domri, Veil of Summer).
        case 'GRANT_UNCOUNTERABLE_THIS_TURN': {
          const seat = asSeat(mut.controller || controller, 'ai');
          updated.uncounterableThisTurn = { ...(updated.uncounterableThisTurn || {}), [seat]: [...(updated.uncounterableThisTurn?.[seat] || []), { types: mut.types || null, source: mut.sourceName || null }] };
          logs.push(`${labelFor(seat)}'s ${mut.types ? mut.types.join(' and ') + ' ' : ''}spells can't be countered this turn${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }
        // EDHREC cluster 385 — Kaya, Geist Hunter's −2: the seat's token
        // doubler until the turn ends (replacements.js collects it).
        case 'GRANT_TOKEN_MULTIPLIER_THIS_TURN': {
          const seat = asSeat(mut.controller || controller, 'ai');
          updated.tokenMultipliersThisTurn = { ...(updated.tokenMultipliersThisTurn || {}), [seat]: [...(updated.tokenMultipliersThisTurn?.[seat] || []), { factor: Number(mut.factor) || 2, source: mut.sourceName || null }] };
          logs.push(`Until end of turn, ${labelFor(seat)}'s tokens are created ${Number(mut.factor) === 3 ? 'three times' : 'twice'} over${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }
        case 'GRANT_NEXT_SPELL_UNCOUNTERABLE': {
          const seat = asSeat(mut.controller || controller, 'player');
          // EDHREC cluster 397 — Overmaster's names the instant or sorcery spells only.
          updated.nextSpellUncounterable = { ...(updated.nextSpellUncounterable || {}), [seat]: mut.instantSorcery ? { sourceName: mut.sourceName || null, instantSorcery: true } : (mut.sourceName || true) };
          logs.push(`${labelFor(seat)}'s next ${mut.instantSorcery ? 'instant or sorcery ' : ''}spell this turn can't be countered${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }
        case 'GRANT_NEXT_SPELL_IMPROVISE': {
          const seat=asSeat(mut.controller||controller,'player');
          updated.nextSpellImprovise={...(updated.nextSpellImprovise||{}),[seat]:mut.sourceName||true};
          logs.push(`${labelFor(seat)}'s next spell this turn has improvise.`);
          break;
        }

        // EDHREC — Borne Upon a Wind / Emergence Zone: "You may cast spells
        // this turn as though they had flash." A per-seat flag for the turn,
        // read by hasInstantTimingPermission; the turn change clears it.
        // EDHREC cluster 132 — Teferi, Time Raveler's +1: the seat casts
        // sorceries as though they had flash until its next turn begins.
        case 'GRANT_FLASH_UNTIL_NEXT_TURN': {
          const seat = asSeat(mut.controller || controller, 'player');
          updated.flashUntilNextTurn = [...(updated.flashUntilNextTurn || []), { seat, scope: mut.scope || 'spells', source: mut.sourceName || null }];
          logs.push(`${labelFor(seat)} may cast ${mut.scope === 'sorcery' ? 'sorcery ' : ''}spells as though they had flash until ${labelFor(seat)}'s next turn${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }
        case 'GRANT_FLASH_THIS_TURN': {
          const seat = asSeat(mut.controller || controller, 'player');
          updated.flashThisTurn = { ...(updated.flashThisTurn || {}), [seat]: mut.sourceName || true };
          logs.push(`${labelFor(seat)} may cast spells this turn as though they had flash${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }

        // EDHREC — Silence / Ranger-Captain of Eos: "Your opponents can't cast
        // [noncreature] spells this turn." A lock record for the turn — the
        // seat that resolved it, the scope, the source — read by
        // castForbiddenBySource for every other seat; the turn change clears
        // the list.
        // EDHREC cluster 110 — "gain flying until your next turn" (Elspeth,
        // Storm Slayer's 0): a keyword grant that outlives the turn. It rides
        // `nextTurnGrants` on the card — read by hasKeyword, torn down by the
        // turn wrap when the controller's next turn begins (the recorded
        // ordinal) and by a zone change — never by the end-of-turn sweep.
        case 'GRANT_UNTIL_NEXT_TURN': {
          const seat = asSeat(mut.controller || controller, 'ai');
          // EDHREC cluster 345 — "tokens you control", read as it applies, so
          // the copies the same spell just made are among them (For the Common Good).
          const ids = new Set(mut.tokensOfSeat ? (updated[zoneKey(seat, 'Battlefield')] || []).filter(c => c.isToken && !c.phasedOut).map(c => c.instanceId) : (mut.cardIds || []));
          const flags = (mut.flags || []).map(k => String(k).toLowerCase());
          const rampage = Number(mut.rampage) > 0 ? Number(mut.rampage) : 0;
          // EDHREC cluster 379 — or a quoted ability (Song of Freyalise's mana):
          // a permanent grant that carries its expiry, dropped as that turn begins.
          const acts = Array.isArray(mut.activatedAbilities) ? mut.activatedAbilities : [];
          if (!ids.size || (!flags.length && !acts.length && !rampage)) break;
          const expiresAtTurn = windowExpiry(updated, seat, 'endOfNextTurn');
          const timestamp = (acts.length || rampage) ? nextEffectTimestamp(updated) : null, grantStatics = acts.length ? computeStatics(updated) : null;
          if (acts.length || rampage) updated = { ...updated, entryOrdinal: timestamp };
          const granted = [];
          for (const key of battlefieldKeys(updated)) {
            updated[key] = (updated[key] || []).map(c => {
              if (!ids.has(c.instanceId) || c.phasedOut) return c;
              granted.push(c.name);
              return { ...c, ...((flags.length || rampage) ? { nextTurnGrants: [...(c.nextTurnGrants || []), ...flags.map(keyword => ({ keyword, seat, expiresAtTurn })), ...(rampage ? [{ keyword: 'rampage', amount: rampage, seat, expiresAtTurn, timestamp }] : [])] } : {}),
                ...(acts.length ? { permanentActivatedAbilities: [...(c.permanentActivatedAbilities || []), ...acts.map((grant, index) => ({ ...grant, index, timestamp,
                  seat, expiresAtTurn, afterAbilityLossIds: grantStatics.get(c.instanceId)?.abilityLossSources || [] }))] } : {}) };
            });
          }
          const what = [...flags, ...(rampage ? [`rampage ${rampage}`] : []), ...acts.map(g => `"${String(g.ability?.raw || '').replace(/\.$/, '')}"`)].join(', ');
          // EDHREC cluster 555 — an attack ban reads as one (Twisted Caverns).
          if (granted.length && flags.length === 1 && flags[0] === 'cantattack' && !acts.length) logs.push(`${granted.map(n => `"${n}"`).join(', ')} can't attack until ${labelFor(seat)}'s next turn${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          else if (granted.length) logs.push(`${granted.map(n => `"${n}"`).join(', ')} gain${granted.length === 1 ? 's' : ''} ${what} until ${labelFor(seat)}'s next turn${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }
        // EDHREC cluster 113 — Dawn: "Return all creature cards with power 2
        // or less from your graveyard to your hand." Every matching card in
        // the controller's graveyard, read live; the power ceiling reads the
        // printed power (a card's * is 0 there).
        case 'RETURN_GRAVEYARD_TO_HAND': {
          const seat = asSeat(mut.controller || controller, 'player');
          const graveKey = zoneKey(seat, 'Graveyard'), handKey = zoneKey(seat, 'Hand');
          // EDHREC cluster 371 — or any of a list ("instant and sorcery cards").
          const typeWords = mut.cardTypes || (mut.cardType ? [mut.cardType] : []);
          const wanted = c => (!typeWords.length || typeWords.some(t => new RegExp(`\\b${t}\\b`, 'i').test(String(c.typeLine || '')))) &&
            (mut.powerMax == null || (parseInt(c.power, 10) || 0) <= mut.powerMax);
          const returning = (updated[graveKey] || []).filter(wanted);
          const ids = new Set(returning.map(c => c.instanceId));
          updated[graveKey] = (updated[graveKey] || []).filter(c => !ids.has(c.instanceId));
          updated[handKey] = [...(updated[handKey] || []), ...pastCommandZone(returning.map(leaveGraveyard), 'hand', seat)];
          const name = mut.sourceName ? `"${mut.sourceName}": ` : '';
          logs.push(returning.length
            ? `${name}${labelFor(seat)} returns ${returning.map(c => `"${c.name}"`).join(', ')} from their graveyard to their hand.`
            : `${name}no ${typeWords.join(' or ')} card${mut.powerMax != null ? ` with power ${mut.powerMax} or less` : ''} in ${labelFor(seat)}'s graveyard to return.`);
          break;
        }
        // EDHREC cluster 112 — Breach the Multiverse: "each creature you
        // control becomes a Phyrexian in addition to its other types" — a
        // type added for good, on the stamp effectiveTypeLine already reads
        // (permanentAddedTypes, the Warlock entry rider's field) and a zone
        // change already clears.
        case 'ADD_PERMANENT_TYPES': {
          const seat = asSeat(mut.controller || controller, 'player');
          const types = (mut.types || []).map(t => String(t)).filter(Boolean);
          if (!types.length) break;
          const map = computeStatics(updated);
          const key = zoneKey(seat, 'Battlefield');
          const only = mut.cardIds ? new Set(mut.cardIds) : null;
          const changed = [];
          updated[key] = (updated[key] || []).map(c => {
            if (c.phasedOut || (only && !only.has(c.instanceId))) return c;
            if (mut.scope === 'creatures' && !/\bcreature\b/i.test(effectiveTypeLine(c, map))) return c;
            const have = c.permanentAddedTypes || [];
            const add = types.filter(t => !have.some(h => h.toLowerCase() === t.toLowerCase()) && !new RegExp(`\\b${t}\\b`, 'i').test(effectiveTypeLine(c, map)));
            if (!add.length) return c;
            changed.push(c.name);
            return { ...c, permanentAddedTypes: [...have, ...add] };
          });
          if (changed.length) logs.push(`${mut.sourceName ? `"${mut.sourceName}": ` : ''}${changed.map(n => `"${n}"`).join(', ')} ${changed.length === 1 ? 'becomes' : 'become'} ${types.join(' ')} in addition to ${changed.length === 1 ? 'its' : 'their'} other types.`);
          else logs.push(`${mut.sourceName ? `"${mut.sourceName}": ` : ''}no creature to make ${types.join(' ')}.`);
          break;
        }
        // EDHREC cluster 111 — Promise of Loyalty: "can't attack you or
        // planeswalkers you control for as long as it has a vow counter on
        // it". A lock on the creature keyed to the counter — canAttackSeat
        // (attackers.js) refuses the seat while the counter is there, the
        // record leaves with the counters on a zone change, and the
        // end-of-turn sweep never touches it.
        case 'LOCK_ATTACKS_WHILE_COUNTERED': {
          const ids = new Set(mut.cardIds || []);
          const seat = asSeat(mut.seat, 'player');
          const counterType = String(mut.counterType || '').toLowerCase();
          if (!ids.size || !counterType) break;
          const lock = { counterType, seat, ...(mut.sourceName ? { sourceName: mut.sourceName } : {}) };
          const locked = [];
          for (const key of battlefieldKeys(updated)) {
            updated[key] = (updated[key] || []).map(c => {
              if (!ids.has(c.instanceId) || c.phasedOut) return c;
              if ((c.counterAttackLocks || []).some(l => l.counterType === counterType && l.seat === seat)) return c;
              locked.push(c.name);
              return { ...c, counterAttackLocks: [...(c.counterAttackLocks || []), lock] };
            });
          }
          if (locked.length) logs.push(`${mut.sourceName ? `"${mut.sourceName}": ` : ''}${locked.map(n => `"${n}"`).join(', ')} can't attack ${labelFor(seat)} or their planeswalkers for as long as ${locked.length === 1 ? 'it has' : 'they have'} a ${counterType} counter.`);
          break;
        }
        // EDHREC cluster 155 — Single Combat: no player may cast spells of
        // those types until the end of the caster's next turn (the first turn
        // of theirs to begin after this one; statics.js expireCastLocks).
        // EDHREC cluster 505 — Reflector Mage: a player can't cast spells with
        // a name until a seat's next turn begins (gameEngine.js clears it).
        case 'ADD_NAME_CAST_LOCK': {
          if (!isSeatId(mut.seat) || !isSeatId(mut.until) || !mut.name) break;
          updated.nameCastLocks = [...(updated.nameCastLocks || []), { seat: mut.seat, name: String(mut.name), until: mut.until, source: mut.sourceName || null }];
          logs.push(`${labelFor(mut.seat)} can't cast spells named "${mut.name}" until ${labelFor(mut.until)}'s next turn${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }
        case 'ADD_CAST_LOCK': {
          const seat = asSeat(mut.controller || controller, 'player');
          const types = (Array.isArray(mut.types) ? mut.types : []).filter(t => ['creature', 'planeswalker', 'noncreature', 'artifact', 'enchantment', 'instant', 'sorcery'].includes(t));
          if (!types.length) break;
          updated.castLocksUntil = [...(updated.castLocksUntil || []), { seat, types, since: turnOrdinal(updated), source: mut.sourceName || null }];
          logs.push(`Players can't cast ${types.join(' or ')} spells until the end of ${labelFor(seat)}'s next turn${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }

        // EDHREC cluster 557 — Avatar's Wrath: "Until your next turn, your
        // opponents can't cast spells from anywhere other than their hands."
        // Kept until that seat's next turn begins (gameEngine.js), read by
        // castForbiddenBySource as Drannith Magistrate's static is.
        case 'FORBID_OPPONENT_CASTS_OUTSIDE_HAND': {
          const seat = asSeat(mut.controller || controller, 'player');
          updated.handOnlyCastLocks = [...(updated.handOnlyCastLocks || []), { seat, source: mut.sourceName || null }];
          logs.push(`Until ${labelFor(seat)}'s next turn, their opponents can't cast spells from anywhere other than their hands${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }
        case 'FORBID_OPPONENT_CASTS_THIS_TURN': {
          const seat = asSeat(mut.controller || controller, 'player');
          const scope = ['noncreature', 'creature'].includes(mut.scope) ? mut.scope : 'spells';
          // EDHREC cluster 240 — Bilbo's Gambit: every player (the seat's own lock and its opponents').
          if (mut.everyone) {
            updated.castLockThisTurn = [...(updated.castLockThisTurn || []), { seat, scope, source: mut.sourceName || null },
              { seat, self: true, scope, source: mut.sourceName || null }];
            logs.push(`Players can't cast spells this turn${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
            break;
          }
          // EDHREC cluster 177 — Orim's Chant locks ONE player: a self lock on that seat.
          if (mut.lockedSeat) {
            updated.castLockThisTurn = [...(updated.castLockThisTurn || []), { seat: mut.lockedSeat, self: true, scope, source: mut.sourceName || null }];
            logs.push(`${labelFor(mut.lockedSeat)} can't cast spells this turn${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
            break;
          }
          updated.castLockThisTurn = [...(updated.castLockThisTurn || []), { seat, scope, source: mut.sourceName || null }];
          logs.push(`${labelFor(seat)}'s opponents can't cast ${scope === 'spells' ? '' : `${scope} `}spells this turn${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }

        // EDHREC cluster 186 — Roiling Vortex: the controller's opponents can't
        // gain life until the turn changes (lifeGain.js reads the record).
        case 'LOCK_OPPONENTS_LIFE_GAIN': {
          const seat = asSeat(mut.controller || controller, 'player');
          updated.lifeGainLocksThisTurn = [...(updated.lifeGainLocksThisTurn || []), { seat, source: mut.sourceName || null }];
          logs.push(`${labelFor(seat)}'s opponents can't gain life this turn${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }
        // EDHREC cluster 527 — Angel's Grace: its controller can't lose and
        // their opponents can't win until the turn ends (winLossPrevention.js
        // reads the record), and damage that would take that player's life
        // total below 1 takes it to 1 (lifeGain.js floorDamageLoss).
        case 'LOCK_GAME_RESULT_THIS_TURN': {
          const seat = asSeat(mut.controller || controller, 'player');
          updated.gameResultLocksThisTurn = [...(updated.gameResultLocksThisTurn || []), { seat, source: mut.sourceName || null }];
          logs.push(`${labelFor(seat)} can't lose the game and ${labelFor(seat)}'s opponents can't win the game this turn${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }
        case 'FLOOR_DAMAGE_LIFE_THIS_TURN': {
          const seat = asSeat(mut.controller || controller, 'player');
          updated.lifeFloorsThisTurn = [...(updated.lifeFloorsThisTurn || []), { seat, source: mut.sourceName || null }];
          logs.push(`Until end of turn, damage can't reduce ${labelFor(seat)}'s life total below 1${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }
        // EDHREC cluster 182 — Nezahal: "Return it to the battlefield tapped
        // under its owner's control at the beginning of the next end step" —
        // the delayed-departure record the end step raises (returnFromExile).
        case 'SCHEDULE_DELAYED_RETURN': {
          const seat = asSeat(mut.controller || controller, 'player');
          // EDHREC cluster 240 — an owner not known at emission is read at the return.
          updated.delayedDepartures = [...(updated.delayedDepartures || []), { controller: seat, cardId: mut.cardId, ...(mut.owner ? { owner: mut.owner } : {}),
            // EDHREC cluster 288 — or from a graveyard (Resurrection Orb's creature that died), the same object only.
            action: mut.from === 'graveyard' ? 'returnFromGraveyard' : 'returnFromExile',
            ...(mut.from === 'graveyard' && mut.graveyardObjectId != null ? { graveyardObjectId: mut.graveyardObjectId } : {}),
            sourceName: mut.sourceName || 'Delayed return', after: endStepKeyOf(updated, seat), ...(mut.tapped ? { tapped: true } : {}),
            // EDHREC cluster 240 — Parting Gust's +1/+1 counter on the return.
            ...(mut.entryCounters ? { entryCounters: { ...mut.entryCounters } } : {}), ...(mut.creatureCounters ? { creatureCounters: { ...mut.creatureCounters } } : {}),
            // "at the beginning of that player's next end step" (The Eternal Wanderer): the owner's.
            ...(mut.ownersEnd && mut.owner ? { endOf: mut.owner } : {}),
            // EDHREC cluster 312 — Gift of Immortality's Aura, attached to its creature.
            ...(mut.attachedTo ? { attachedTo: mut.attachedTo } : {}),
            // EDHREC cluster 367 — Marchesa's "under your control".
            ...(mut.underYourControl ? { underYourControl: true } : {}),
            // EDHREC cluster 547 — with its back face up (Loyal Cathar, Biolume Egg).
            ...(mut.transformed ? { transformed: true } : {}),
            // EDHREC cluster 400 — Phelia's counter when the card comes back under its controller.
            ...(mut.sourceCounters ? { sourceCounters: { ...mut.sourceCounters } } : {}) }];
          logs.push(`${mut.sourceName ? `"${mut.sourceName}"` : 'It'} returns at the beginning of ${mut.ownersEnd ? "its owner's" : 'the'} next end step.`);
          break;
        }
        // EDHREC cluster 182 — Arcane Lighthouse: until the turn changes, the
        // controller's opponents' creatures lose hexproof and shroud
        // (computeStatics stamps the loss; gameEngine clears the list).
        case 'STRIP_OPPONENTS_HEXPROOF': {
          const seat = asSeat(mut.controller || controller, 'player');
          updated.hexproofStrippedBy = [...new Set([...(updated.hexproofStrippedBy || []), seat])];
          logs.push(`Until end of turn, creatures ${labelFor(seat)}'s opponents control lose hexproof and shroud${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }
        // EDHREC cluster 177 — Orim's Chant kicked: no creature attacks this
        // turn (computeStatics marks every creature; the turn change clears it).
        case 'FORBID_ATTACKS_THIS_TURN':
          updated.noAttacksThisTurn = { source: mut.sourceName || null };
          logs.push(`Creatures can't attack this turn${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;

        case 'ADD_COMBAT_PHASE': {
          // EDHREC cluster 61 — "after this phase / this main phase / the
          // second main phase this turn, there is an additional combat phase
          // (followed by an additional main phase)". A grant on state keyed
          // to the phase GROUP it follows; progressPhase consumes it as that
          // group ends. Granted outside a main or combat phase there is no
          // "this phase" the sentence can mean, and it is refused with a
          // line; and a turn holds at most eight combats, so a trigger that
          // grants one every combat (Port Razer connecting each time) ends.
          const step = normalizeStep(updated.currentPhase);
          const group = step === 'main1' ? 'main1' : step === 'main2' ? 'main2' : COMBAT_STEPS.includes(step) ? 'combat' : null;
          const after = mut.after === 'secondMain' ? 'main2'
            : mut.after === 'mainPhase' ? (group === 'main1' || group === 'main2' ? group : null)
              : group;
          const who = mut.sourceName ? `"${mut.sourceName}"` : 'An effect';
          if (!after) { logs.push(`[Turn] ${who}: no additional combat phase — this is not a main or combat phase.`); break; }
          if ((updated.combatOrdinal || 0) + (updated.extraCombats || []).reduce((n, g) => n + (g.count || 1), 0) >= 8) {
            logs.push(`[Turn] ${who}: no further additional combat phase this turn (the table's limit).`);
            break;
          }
          // EDHREC cluster 301 — Full Throttle's two, one after the other.
          const count = Math.min(Number.isSafeInteger(mut.count) && mut.count > 1 ? mut.count : 1, 8 - (updated.combatOrdinal || 0) - (updated.extraCombats || []).reduce((n, g) => n + (g.count || 1), 0));
          updated.extraCombats = [...(updated.extraCombats || []), {
            after, main: !!mut.main, untapAtCombat: mut.untapAtCombat || null,
            ...(count > 1 ? { count } : {}),
            // EDHREC cluster 542 — the rules that combat is played under
            // (`combatRules` once it begins; statics.js reads them). "Those
            // creatures" are the ones this batch removed from combat: each
            // attacks that combat if able, and none may attack `seat`.
            ...(mut.rules?.attackOnly ? { rules: { attackOnly: mut.rules.attackOnly } } : {}),
            ...(mut.rules?.those?.length ? { rules: {
              ...(mut.rules.those.includes('mustAttack') ? { mustAttackIds: [...(removedAttackerIds || [])] } : {}),
              ...(mut.rules.those.includes('cantAttackYou') ? { cantAttack: { ids: [...(removedAttackerIds || [])], seat: asSeat(mut.controller || controller, 'ai') } } : {}) } } : {}),
            source: mut.sourceName || null, controller: asSeat(mut.controller || controller, 'ai')
          }];
          logs.push(`[Turn] ${count > 1 ? `${count === 2 ? 'Two' : count} additional combat phases are` : `An additional combat phase${mut.main ? ' followed by an additional main phase' : ''} is`} created after this ${after === 'combat' ? 'combat phase' : 'main phase'}${mut.sourceName ? ` (${who})` : ''}.`);
          break;
        }

        // EDHREC cluster 542 — "there is an additional beginning phase after
        // this phase" (Sphinx of the Second Sun, Shadow of the Second Sun) and
        // "that player gets an additional upkeep step after this step"
        // (Paradox Haze). A grant on state keyed, like an additional combat's,
        // to the phase GROUP — or, for the upkeep, the step — it is resolved
        // in; progressPhase takes it as that group ends, the most recently
        // created first (CR 500.8, 500.9). `olderCombats` says an additional
        // combat after the same phase was already waiting, and so comes
        // later. Resolved anywhere else there is no "this phase" the sentence
        // can mean and it is refused with a line; a turn holds at most eight.
        case 'ADD_PHASE': {
          const step = normalizeStep(updated.currentPhase);
          const upkeep = mut.phase === 'upkeep';
          const after = upkeep ? (step === 'upkeep' ? 'upkeep' : null)
            : step === 'main1' ? 'main1' : step === 'main2' ? 'main2' : COMBAT_STEPS.includes(step) ? 'combat' : null;
          const who = mut.sourceName ? `"${mut.sourceName}"` : 'An effect';
          const what = upkeep ? 'upkeep step' : 'beginning phase';
          if (!after) { logs.push(`[Turn] ${who}: no additional ${what} — this is not ${upkeep ? 'an upkeep step' : 'a main or combat phase'}.`); break; }
          if ((updated.beginningOrdinal || 1) + (updated.upkeepOrdinal || 1) - 2 + (updated.extraPhases || []).length >= 8) {
            logs.push(`[Turn] ${who}: no further additional ${what} this turn (the table's limit).`);
            break;
          }
          const olderCombats = (updated.extraCombats || []).filter(g => g.after === after).length;
          updated.extraPhases = [...(updated.extraPhases || []), {
            phase: upkeep ? 'upkeep' : 'beginning', after, ...(olderCombats ? { olderCombats } : {}),
            source: mut.sourceName || null, controller: asSeat(mut.controller || controller, 'ai')
          }];
          logs.push(`[Turn] An additional ${what} is created after this ${upkeep ? 'step' : after === 'combat' ? 'combat phase' : 'main phase'}${mut.sourceName ? ` (${who})` : ''}.`);
          break;
        }

        // EDHREC cluster 301 — the turn's untap riders: "At the beginning of
        // each combat this turn, untap all creatures that attacked this turn"
        // (Full Throttle), read as each combat begins (gameEngine.js), and
        // "When you next attack this turn, untap each creature you control"
        // (All-Out Assault), read as that player's attackers are declared
        // (attackers.js). Both end with the turn.
        case 'TURN_UNTAP_RIDER': {
          const seat = asSeat(mut.controller || controller, 'ai');
          updated.turnUntapRiders = [...(updated.turnUntapRiders || []), { controller: seat, when: mut.when === 'nextAttack' ? 'nextAttack' : 'eachCombat',
            filter: mut.filter === 'attacked' ? 'attacked' : 'creatures', source: mut.sourceName || null, turn: turnOrdinal(updated) }];
          logs.push(mut.when === 'nextAttack'
            ? `[Turn] ${labelFor(seat)} untaps each creature they control when they next attack this turn${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`
            : `[Turn] At the beginning of each combat this turn, ${labelFor(seat)} untaps the creatures that attacked this turn${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }

        case 'NINJUTSU_ENTER': {
          // EDHREC cluster 124 — the ninja from its owner's hand (commander
          // ninjutsu: or the command zone, without commander tax), tapped
          // and attacking. Gone from there (discarded in response, cast),
          // nothing happens. A defender who has left the game, or a
          // planeswalker that is gone, leaves the ninja on the battlefield
          // tapped and attacking nobody it could — it enters, not attacking.
          const seat = asSeat(mut.controller || controller, 'ai');
          const handKey = zoneKey(seat, 'Hand');
          const inHand = (updated[handKey] || []).find(c => c.instanceId === mut.cardId);
          const czKey = zoneKey(seat, 'CommandZone');
          const czEntry = !inHand && mut.commanderNinjutsu ? commanderEntry(updated[czKey], mut.cardId) : null;
          const ninja = inHand || (czEntry?.inZone ? czEntry.commander : null);
          if (!ninja) { logs.push(`[Ninjutsu] "${mut.sourceName || 'The ninja'}" is no longer in hand — nothing enters.`); break; }
          if (inHand) updated[handKey] = (updated[handKey] || []).filter(c => c.instanceId !== ninja.instanceId);
          else updated[czKey] = updateCommander(updated[czKey], ninja.instanceId, { inZone: false });
          const walkerLive = mut.walkerId ? findPermanent(updated, mut.walkerId) : null;
          const defender = mut.defender && seatsOf(updated).includes(mut.defender) && !isEliminated(updated, mut.defender) ? mut.defender : null;
          const currentLogs = logs.splice(0, logs.length);
          // EDHREC cluster 533 — and the entry says where it came from
          // ("enters from your hand", Thousand-Faced Shadow).
          updated = enterBattlefield({ ...updated, logHistory: currentLogs }, ninja, seat,
            { ...ctx, enteredFrom: { zone: inHand ? 'Hand' : 'CommandZone', seat, cardId: ninja.instanceId } },
            { tapped: true, summoningSickness: true, ...(defender ? { enterAttacking: { defender, walkerId: walkerLive ? mut.walkerId : null } } : {}) });
          logs.push(...updated.logHistory);
          updated.logHistory = [];
          logs.push(defender
            ? `[Ninjutsu] "${ninja.name}" enters the Battlefield tapped and attacking ${walkerLive ? `"${walkerLive.card.name}"` : labelFor(defender)}.`
            : `[Ninjutsu] "${ninja.name}" enters the Battlefield tapped — the player it would attack has left the game.`);
          break;
        }

        case 'ADD_EXTRA_TURN': {
          // EDHREC cluster 122 — "Take an extra turn after this one" /
          // "Target player takes two extra turns after this one" (CR 500.7).
          // Queued at the FRONT: the turn created most recently is taken
          // first, directly after the turn in progress; the turn wrap
          // (services/gameEngine.js `upcomingTurn`) begins it. Riders ride the
          // record: the loss at that turn's end step (Final Fortune, whose
          // "you" is the caster) and the skipped untap step (Savor the Moment).
          const seat = asSeat(mut.seat || controller, 'ai');
          const who = mut.sourceName ? ` ("${mut.sourceName}")` : '';
          if (!seatsOf(updated).includes(seat) || isEliminated(updated, seat)) {
            logs.push(`[Turn] No extra turn${who} — that player is not in the game.`);
            break;
          }
          const count = Math.max(1, Math.min(10, Number(mut.count) || 1));
          if ((updated.extraTurns || []).length + count > 64) {
            logs.push(`[Turn] No further extra turns${who} — the table's limit of waiting turns is reached.`);
            break;
          }
          const by = asSeat(mut.controller || controller, 'ai');
          const records = Array.from({ length: count }, () => ({
            id: generateInstanceId('xturn'), seat, by, source: mut.sourceName || null,
            ...(mut.loseAtEndStep ? { loseAtEndStep: true, loser: by } : {}),
            ...(mut.skipUntap ? { skipUntap: true } : {})
          }));
          updated.extraTurns = [...records, ...(updated.extraTurns || [])];
          logs.push(`[Turn] ${labelFor(seat)} will take ${count === 1 ? 'an extra turn' : `${count} extra turns`} after this one${who}${mut.loseAtEndStep ? ` — and ${labelFor(by)} loses the game at the beginning of that turn's end step` : ''}.`);
          break;
        }

        case 'REMOVE_FROM_COMBAT': {
          // EDHREC cluster 63 — Reconnaissance: the creature is no longer
          // attacking (CR 506.4); blockers that were blocking it stay blocking.
          if (!mut.cardId) break;
          let removed = '';
          for (const zone of battlefieldKeys(updated)) {
            updated[zone] = (updated[zone] || []).map(c => {
              if (c.instanceId !== mut.cardId || !c.attacking) return c;
              removed = c.name;
              const next = { ...c, attacking: false, blockedBy: [] };
              delete next.attackingPlayer; delete next.attackingWalkerId; delete next.attackingWalkerEnteredAt;
              return next;
            });
          }
          if (removed) logs.push(`"${removed}" is removed from combat.`);
          break;
        }

        // EDHREC cluster 542 — "Remove all attacking creatures from combat and
        // untap them." (Illusionist's Gambit, CR 506.4): none is attacking any
        // more, what blocked them blocks nothing, and each untaps. The batch
        // remembers them for the sentence that speaks of "those creatures".
        case 'REMOVE_ATTACKERS_FROM_COMBAT': {
          const removed = battlefieldKeys(updated).flatMap(zone => (updated[zone] || []).filter(c => c.attacking && !c.phasedOut));
          removedAttackerIds = removed.map(c => c.instanceId);
          if (!removed.length) { logs.push(`${mut.sourceName ? `"${mut.sourceName}"` : 'The effect'}: no creature is attacking.`); break; }
          for (const zone of battlefieldKeys(updated)) {
            if ((updated[zone] || []).some(c => c.blocking)) updated[zone] = updated[zone].map(c => (c.blocking ? { ...c, blocking: null } : c));
          }
          // Each through the one removal and the one untap (its "becomes untapped" observers included).
          const inner = applyMutations({ ...updated, logHistory: logs.splice(0, logs.length) },
            removed.flatMap(c => [{ type: 'REMOVE_FROM_COMBAT', cardId: c.instanceId }, ...(mut.untap ? [{ type: 'TAP_UNTAP_CARD', cardId: c.instanceId, tapped: false }] : [])]),
            controller, { ...ctx, resolvingCard: null, deferStateBasedActions: true });
          logs.push(...inner.logHistory);
          updated = { ...inner, logHistory: [] };
          break;
        }

        case 'EXERT_CARD': {
          // EDHREC cluster 61 — exert (Combat Celebrant): the object skips its
          // controller's next untap step and is spent for the turn.
          if (!mut.cardId) break;
          let exerted = '';
          for (const zone of battlefieldKeys(updated)) {
            updated[zone] = (updated[zone] || []).map(c => {
              if (c.instanceId !== mut.cardId) return c;
              exerted = c.name;
              return { ...c, skipNextUntap: true, exertedThisTurn: true };
            });
          }
          if (exerted) logs.push(`[Exert] "${exerted}" is exerted — it won't untap during its controller's next untap step.`);
          // EDHREC cluster 253 — "Whenever you exert a creature" (Trueheart Twins, Vizier of the True).
          const exertedCard = exerted ? findPermanent(updated, mut.cardId) : null;
          if (exertedCard) {
            const fired = emitEvent({ ...updated, logHistory: logs.splice(0) }, { type: 'exerted', controller: exertedCard.seat, subject: exertedCard.card },
              { ...ctx, deferTriggerAnnouncement: true });
            logs.push(...fired.state.logHistory); updated = { ...fired.state, logHistory: [] };
          }
          break;
        }

        case 'ADD_END_STEP': {
          // 0.7.19 — Y'shtola Rhul: "there is an additional end step after
          // this step." A pending count on state; progressPhase consumes it
          // instead of wrapping the turn. Routed through the one applier so
          // it sits behind the CR 614 layer like every other mutation.
          updated.extraEndSteps = (updated.extraEndSteps || 0) + 1;
          logs.push('[Turn] An additional end step is created after this one.');
          break;
        }

        case 'CHANGE_LIFE': {
          const { target } = mut;
          // EDHREC cluster 345 — a count read as it applies (For the Common Good).
          const live = mut.liveCount ? resolveXAmount(mut.liveCount.xFrom, { state: updated, controller: mut.liveCount.controller }) : null;
          const amount = mut.liveCount ? (Number.isFinite(live) ? mut.liveCount.sign * mut.liveCount.per * live + 0 : 0) : mut.amount;
          if (!target || !amount) break;
          // ANY seat id charges that seat; the legacy capitalised tokens
          // ('Player', 'AI') still read, and anything else is the player's —
          // the bias this arm always had.
          const side = asSeat(target, 'player');
          const lifeKey = zoneKey(side, 'Life');
          if (!atTable(updated, side)) {
            logs.push(`${labelFor(side)} is not at this table — ${amount > 0 ? '+' : ''}${amount} life does not happen.`);
            break;
          }
          // Damage still happens when life is locked. Prevention already ran
          // in the replacement layer; lifelink and damage triggers read the
          // actual hit independently of its life-loss result.
          if(amount<0&&mut.isDamage===true){
            recordDamageHit({source:mut.sourceCard,sourceSide:mut.sourceSide||controller,
              targetKind:'player',targetSide:side,amount:-amount});
            updated.damageToPlayersThisTurn={...(updated.damageToPlayersThisTurn||Object.fromEntries(seatsOf(updated).map(s=>[s,0]))),
              [side]:(updated.damageToPlayersThisTurn?.[side]||0)-amount};
            if(mut.sourceCard?.infect){
              updated=addPlayerCounter(updated,side,'poison',-amount);
              logs.push(`"${mut.sourceName||mut.sourceCard.name}" deals ${-amount} damage to ${labelFor(side)} as poison (${playerCountersOf(updated,side).poison} total).`);
              break;
            }
          }
          if (isLifeLocked(updated, side)) {
            logs.push(`${labelFor(side)}'s life total can't change — ${amount > 0 ? '+' : ''}${amount} life does not happen.`);
            break;
          }
          // Deck D — "Your opponents can't gain life." (Archfiend of Despair):
          // a GAIN for a forbidden seat does not happen and says so; a loss
          // is untouched, so the tracker below still counts it.
          let applied = amount;
          if (amount > 0) {
            const blockers = lifeGainBlockers(updated, side);
            if (blockers.length > 0) {
              logs.push(`${labelFor(side)} can't gain life ("${blockers[0].name}") — +${amount} life does not happen.`);
              break;
            }
            // Deck D — Phial of Galadriel: twice as much at 5 or less life.
            const doubled = replaceLifeGain(updated, side, amount);
            applied = doubled.amount;
            logs.push(...doubled.lines);
          }
          // EDHREC — Bloodletter of Aclazotz: an opponent's loss on its
          // controller's turn is doubled, damage's loss and a plain loss
          // alike; the damage hit recorded above is unchanged.
          if (amount < 0) {
            const doubledLoss = replaceLifeLoss(updated, side, -amount);
            applied = -doubledLoss.amount;
            logs.push(...doubledLoss.lines);
            // EDHREC cluster 527 — damage's loss stops at 1 (Angel's Grace);
            // the hit recorded above is the damage dealt, unchanged.
            if (mut.isDamage === true) {
              const floored = floorDamageLoss(updated, side, -applied);
              applied = -floored.amount;
              logs.push(...floored.lines);
            }
          }
          updated[lifeKey] = (updated[lifeKey] || 0) + applied;
          // 0.6.7 M3 — how much life each side has LOST this turn.
          //
          // 0.7.17 — this comment used to say "tracked here because this is the
          // one applier every life change goes through (combat damage included
          // — the damage step emits CHANGE_LIFE)". THAT WAS FALSE. The combat
          // block writes playerLife/aiLife directly and never emitted
          // CHANGE_LIFE, so the tracker sat at ZERO through any amount of
          // combat and Davros made no Dalek after a connecting attacker.
          // Combat has its own writer now — `withCombatLifeLost` in
          // services/combat.js, which states the same only-loss-counts rule
          // this arm does. Two writers, cross-referenced, because routing
          // combat through here would emit a duplicate life line per side on
          // top of the combat ledger.
          // Counted per side and cleared with the turn, exactly like
          // `spellsCastThisTurn`, which 0.4.2 Y5 added for the same reason.
          //
          // Only LOSS counts, and life GAIN does not cancel it: "the life they
          // lost this turn" is a running total of losses, not a net change. A
          // player who loses 3 and gains 3 has still lost 3.
          if (amount < 0) {
            // A missing tracker is seeded with a zero per seat (the two-seat
            // `{ player: 0, ai: 0 }` at N=2); a seat with no row reads 0.
            const zeroes = () => Object.fromEntries(seatsOf(updated).map(s => [s, 0]));
            const lost = { ...(updated.lifeLostThisTurn || zeroes()) };
            lost[side] = (lost[side] || 0) + Math.abs(applied);
            updated.lifeLostThisTurn = lost;
            // Observe the loss now: a later instruction can remove the
            // listener, but cannot erase a trigger that already happened.
            updated = emitEvent({ ...updated, logHistory: logs.splice(0, logs.length) }, {
              type: 'lifeLost', controller: side, payload: { lifeLost: -applied, affectedPlayer: side }
            }, ctx).state;
            logs.push(...updated.logHistory);
            updated = { ...updated, logHistory: [] };
          }
          if (amount > 0) updated.lifeGainedThisTurn = { ...(updated.lifeGainedThisTurn || {}),
            [side]: (updated.lifeGainedThisTurn?.[side] || 0) + applied };
          // EDHREC — the gain's event, lifeLost's mirror above: what LANDED,
          // after the prohibition (which broke out before this line) and the
          // doubling. "Whenever you gain life" (Sanguine Bond) reads the
          // amount off the payload as "that much".
          if (applied > 0) {
            updated = emitEvent({ ...updated, logHistory: logs.splice(0, logs.length) }, {
              type: 'lifeGained', controller: side, payload: { lifeGained: applied, affectedPlayer: side }
            }, ctx).state;
            logs.push(...updated.logHistory);
            updated = { ...updated, logHistory: [] };
          }
          logs.push(`${labelFor(side)} life total changes by ${applied > 0 ? '+' : ''}${applied} (New: ${updated[lifeKey]} HP).`);
          break;
        }

        // 0.8.4 S18 — a conditional the emitter deferred to this applier
        // because it follows a token mint in the same ability (Mechanized
        // Production's "Then if you control eight or more…"): evaluated
        // against the board AS IT STANDS NOW, mint included, and the
        // consequence applied through this same applier. The source is
        // re-read live where it still sits, so a self-condition reads the
        // permanent, not a snapshot.
        // EDHREC cluster 171 — living weapon: the Equipment onto the newest
        // token of that name its controller controls (the one just made).
        case 'ATTACH_TO_NEWEST_TOKEN': {
          const who = asSeat(mut.controller || controller, 'ai'), fieldKey = zoneKey(who, 'Battlefield');
          const token = (updated[fieldKey] || []).filter(c => c.isToken && c.name === mut.tokenName && !c.phasedOut)
            .reduce((best, c) => (!best || (c.enteredAt ?? 0) > (best.enteredAt ?? 0) ? c : best), null);
          const found = findPermanent(updated, mut.equipmentId);
          if (!token || !found || found.card.phasedOut) break;
          // EDHREC cluster 352 — "You may attach this Equipment to it" (Cori-Steel
          // Cutter): a human is asked (the 'acceptOffer' resumer, the rest of
          // the batch parked behind it); an engine seat attaches an unattached
          // Equipment, or moves it in its own first main phase, when the new
          // token can use the haste.
          if (mut.optional && mut.accepted === undefined) {
            const name = mut.sourceName || found.card.name;
            if (seatIsHuman(updated, who) && !updated.pendingCardPick && !updated.pendingResolutionChoice && !updated.pendingAsEntersChoice) {
              updated.pendingResolutionChoice = { type: 'resolutionChoice', kind: 'options', controller: who, who, audience: who, sourceCardName: name,
                choiceLabel: 'Attach?', choiceNote: `"${name}": you may attach it to the new "${token.name}".`, labels: [`Attach to ${token.name}`, 'Leave it'],
                min: 1, max: 1, resumeKey: 'acceptOffer', remainingSeats: [], answers: [],
                payload: { controller: who, mutation: { ...mut }, continuations: [], previousStack: state.stack || [], sourceName: name } };
              break;
            }
            const host = found.card.attachedTo ? findPermanent(updated, found.card.attachedTo) : null;
            // EDHREC cluster 388 — an engine seat leaves an attached Aura where it was cast.
            if (host && (mut.aura || !(updated.activePlayer === who && updated.currentPhase === 'main1'))) { logs.push(`"${found.card.name}" stays on "${host.card.name}".`); break; }
          }
          if (mut.accepted === false) { logs.push(`"${found.card.name}" stays where it is.`); break; }
          // EDHREC cluster 388 — an Aura moves onto the token only where it could enchant it (Ajani's Chosen).
          if (mut.aura) {
            if (!canEnchant(found.card, token, computeStatics(updated), { state: updated, auraController: found.seat, hostController: who })) { logs.push(`"${found.card.name}" can't enchant "${token.name}".`); break; }
            updated = { ...updated, [zoneKey(found.seat, 'Battlefield')]: updated[zoneKey(found.seat, 'Battlefield')].map(c => {
              if (c.instanceId !== found.card.instanceId) return c;
              const moved = { ...c, attachedTo: token.instanceId, attachedToName: token.name }; delete moved.attachedToPlayer; return moved; }) };
            logs.push(`"${found.card.name}" is attached to "${token.name}".`);
            break;
          }
          updated = { ...updated, [zoneKey(found.seat, 'Battlefield')]: updated[zoneKey(found.seat, 'Battlefield')].map(c =>
            c.instanceId === found.card.instanceId ? attachEquipment(c, token, updated) : c) };
          logs.push(`"${found.card.name}" attaches to "${token.name}".`);
          break;
        }
        // EDHREC cluster 168 — an atom that reads the board AFTER a token the
        // same ability just made ("create a 0/1 Plant token, then put a +1/+1
        // counter on each Plant you control", Insidious Roots), emitted live.
        case 'EMIT_ATOMS_LIVE': {
          const who = mut.controller || controller;
          const live = toMutations({ effects: mut.effects || [] }, { controller: who, sourceCard: mut.sourceCard || null, state: updated, ...(mut.targetId ? { targetId: mut.targetId } : {}) });
          if (!live.length) break;
          const withLogs = { ...updated, logHistory: logs.splice(0, logs.length) };
          updated = applyMutations(withLogs, live, who, { ...ctx, resolvingCard: null });
          logs.push(...(updated.logHistory || []));
          updated = { ...updated, logHistory: [] };
          break;
        }
        // EDHREC cluster 530 — a chosen mode of a sequenced modal spell, carried
        // out in its turn (CR 700.2, 608.2c): its atoms are read against the
        // board as the modes before it left it and applied through this same
        // applier, so a step that asks parks the modes after it — and the
        // spell's own disposal — behind its question (the 'modeStep' resumer).
        case 'CHOSEN_MODE': {
          const who = mut.controller || controller, aimed = mut.targetCardIds ?? mut.targetId;
          const live = modalMutations({ kind: 'modal', sequence: true, modes: [{ effects: mut.effects || [], text: mut.text || '' }] }, [0],
            { controller: who, sourceCard: mut.sourceCard || null, state: updated, policySearch: true, askSearch: true,
              ...(mut.searchPolicyFilter ? { searchPolicyFilter: mut.searchPolicyFilter } : {}) },
            aimed != null ? { 0: aimed } : null);
          if (!live.length) break;
          const withLogs = { ...updated, logHistory: logs.splice(0, logs.length) };
          updated = applyMutations(withLogs, live, who, { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true });
          logs.push(...(updated.logHistory || []));
          updated = { ...updated, logHistory: [] };
          break;
        }
        // EDHREC cluster 530 — a mode's choice of cards (engine/modeSteps.js):
        // up to N from its controller's hand or graveyard, put where the mode
        // says, or one of its permanents, which the mode's effects then apply
        // to. A human with a choice to make is asked (the 'modeStep' resumer,
        // the rest of the batch parked behind the question); an engine seat
        // picks by policy. Nothing to choose from is said and is no question.
        case 'MODE_PICK': {
          const who = asSeat(mut.controller || controller, 'ai'), name = mut.sourceName || resolvingCard?.name || 'Effect';
          const pool = modePickPool(updated, who, mut);
          if (!pool.length) { logs.push(`"${name}": ${labelFor(who)} has ${modePickNone(mut)}.`); break; }
          const answered = Array.isArray(mut.chosenIds) ? pool.filter(c => mut.chosenIds.includes(c.instanceId)) : null;
          let picks = answered && answered.length === mut.chosenIds.length && modePickLegal(answered, mut, pool.length) ? answered : null;
          // One permanent to choose and one that fits: no choice to ask about.
          const forced = (mut.min || 0) >= 1 && pool.length <= (mut.min || 0);
          if (!picks && !forced && !mut.byPolicy && !ctx.answerByPolicy && seatIsHuman(updated, who) && !updated.pendingCardPick && !updated.pendingResolutionChoice && !updated.pendingAsEntersChoice) {
            const max = Math.min(mut.max, pool.length);
            updated.pendingResolutionChoice = { type: 'resolutionChoice', kind: 'cards', cards: pool, min: Math.min(mut.min || 0, pool.length), max,
              controller: who, who, audience: who, sourceCardName: name, choiceLabel: mut.from === 'battlefield' ? 'choose a permanent' : 'choose cards',
              prompt: modePickPrompt(name, mut, max), resumeKey: 'modeStep', remainingSeats: [], answers: [],
              payload: { controller: who, mutation: { ...mut }, stage: generateInstanceId('modeStep'), continuations: [], previousStack: state.stack || [], sourceName: name } };
            break;
          }
          if (!picks) picks = forced ? pool : modePickPolicy(updated, who, pool, mut);
          const deferred = { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true };
          if (!picks.length) { logs.push(`"${name}": ${labelFor(who)} chooses no card.`); break; }
          // The moves say where each card goes; a chosen permanent is named here.
          if (mut.from === 'battlefield') logs.push(`"${name}": ${labelFor(who)} chooses ${picks.map(c => `"${c.name}"`).join(' and ')}.`);
          const then = mut.from === 'battlefield'
            ? picks.flatMap(c => toMutations({ effects: mut.effects || [] }, { controller: who, sourceCard: mut.sourceCard || null, state: updated, targetId: c.instanceId, subject: c }))
            : picks.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: mut.to, controller: who, ...(mut.tapped ? { tapped: true } : {}) }));
          updated = applyMutations({ ...updated, logHistory: logs.splice(0, logs.length) }, then, who, deferred);
          logs.push(...(updated.logHistory || []));
          updated = { ...updated, logHistory: [] };
          break;
        }
        // EDHREC cluster 530 — "Mill four cards. You may put up to two creature
        // and/or land cards from among the milled cards into your hand."
        // (Smuggler's Surprise): the cards this mill put into the graveyard are
        // the ones the pick may take.
        case 'MODE_MILL_PICK': {
          const who = asSeat(mut.controller || controller, 'ai'), graveKey = zoneKey(who, 'Graveyard');
          const had = new Set((updated[graveKey] || []).map(c => c.instanceId));
          const deferred = { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true };
          updated = applyMutations({ ...updated, logHistory: logs.splice(0, logs.length) }, [{ type: 'MILL', controller: who, amount: mut.amount }], who, deferred);
          const milled = (updated[graveKey] || []).filter(c => !had.has(c.instanceId)).map(c => c.instanceId);
          updated = applyMutations(updated, [{ type: 'MODE_PICK', controller: who, from: 'graveyard', to: 'hand', types: mut.types, min: 0, max: mut.max, among: milled,
            sourceName: mut.sourceName || resolvingCard?.name || null }], who, deferred);
          logs.push(...(updated.logHistory || []));
          updated = { ...updated, logHistory: [] };
          break;
        }
        // EDHREC cluster 530 — "Choose artifact or enchantment. Destroy all
        // permanents of the chosen type." (Season of Gathering): a human names
        // the type, an engine seat the one that costs its opponents most.
        case 'MODE_TYPE_DESTROY': {
          const who = asSeat(mut.controller || controller, 'ai'), name = mut.sourceName || resolvingCard?.name || 'Effect';
          const options = mut.options || [];
          let type = options.includes(mut.chosenType) ? mut.chosenType : null;
          if (!type && !mut.byPolicy && !ctx.answerByPolicy && seatIsHuman(updated, who) && !updated.pendingCardPick && !updated.pendingResolutionChoice && !updated.pendingAsEntersChoice) {
            updated.pendingResolutionChoice = { type: 'resolutionChoice', kind: 'options', controller: who, who, audience: who, sourceCardName: name,
              choiceLabel: 'card type', choiceNote: `"${name}": destroy all permanents of the chosen type.`,
              labels: options.map(t => `${t[0].toUpperCase()}${t.slice(1)}`), min: 1, max: 1, resumeKey: 'modeStep', remainingSeats: [], answers: [],
              payload: { controller: who, mutation: { ...mut }, stage: generateInstanceId('modeStep'), continuations: [], previousStack: state.stack || [], sourceName: name } };
            break;
          }
          if (!type) type = modeTypePolicy(updated, who, options);
          if (!type) break;
          logs.push(`"${name}": ${labelFor(who)} chooses ${type}.`);
          updated = applyMutations({ ...updated, logHistory: logs.splice(0, logs.length) }, [{ type: 'DESTROY_ALL', filter: { types: [type], side: 'both' }, exile: false }], who,
            { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true });
          logs.push(...(updated.logHistory || []));
          updated = { ...updated, logHistory: [] };
          break;
        }
        // EDHREC cluster 530 — "Each player sacrifices a creature of their
        // choice." (Season of Loss) as one step of several: the players choose
        // in turn order (CR 101.4) — a human with more than one creature is
        // asked, the picks made so far riding the question — and the chosen
        // creatures are sacrificed at once.
        case 'MODE_EACH_SACRIFICE': {
          const who = asSeat(mut.controller || controller, 'ai'), name = mut.sourceName || resolvingCard?.name || 'Effect';
          const statics = computeStatics(updated), picks = [...(mut.picks || [])];
          let asked = false;
          for (const seat of apnapOrder(updated)) {
            if (picks.some(p => p.seat === seat) || mut.seats && !mut.seats.includes(seat)) continue;
            const pool = sacrificePool(updated[zoneKey(seat, 'Battlefield')], mut.filter || 'creature', { staticsMap: statics, greatest: mut.greatest || null, state: updated });
            if (!pool.length) continue;
            if (pool.length > 1 && !ctx.answerByPolicy && seatIsHuman(updated, seat) && !updated.pendingCardPick && !updated.pendingResolutionChoice && !updated.pendingAsEntersChoice) {
              updated.pendingResolutionChoice = { type: 'resolutionChoice', kind: 'cards', cards: pool, min: 1, max: 1,
                controller: seat, who: seat, audience: seat, sourceCardName: name, choiceLabel: 'sacrifice a creature',
                prompt: `"${name}": ${mut.greatest ? 'you sacrifice a creature with the greatest power among those you control' : 'each player sacrifices a creature of their choice'} — choose yours.`, resumeKey: 'modeStep', remainingSeats: [], answers: [],
                payload: { controller: seat, mutation: { ...mut, picks }, stage: generateInstanceId('modeStep'), continuations: [], previousStack: state.stack || [], sourceName: name } };
              asked = true;
              break;
            }
            picks.push({ seat, cardId: (pool.length === 1 ? pool[0] : modeSacrificePolicy(updated, pool)).instanceId });
          }
          if (asked) break;
          const going = picks.filter(p => (updated[zoneKey(p.seat, 'Battlefield')] || []).some(c => c.instanceId === p.cardId));
          if (!going.length) { logs.push(`"${name}": no player has a creature to sacrifice.`); break; }
          updated = applyMutations({ ...updated, logHistory: logs.splice(0, logs.length) }, going.map(p => ({ type: 'MOVE_CARD', cardId: p.cardId, to: 'graveyard', sacrifice: true })), who,
            { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true });
          logs.push(...(updated.logHistory || []));
          updated = { ...updated, logHistory: [] };
          break;
        }
        case 'CONDITIONAL': {
          const who = mut.controller || controller;
          const live = allOf(updated, 'Battlefield').find(c => c.instanceId === mut.sourceCardId) ||
            { instanceId: mut.sourceCardId, name: mut.sourceName };
          const met = evaluateCondition(updated, mut.condition, who, live);
          // EDHREC cluster 281 — an "Otherwise, …" branch applies when it fails.
          if (!met && !mut.otherwise?.length) {
            logs.push(`${mut.sourceName || 'This ability'}: condition not met (${conditionDescription(mut.condition)}) — no effect.`);
            break;
          }
          const withLogs = { ...updated, logHistory: logs.splice(0, logs.length) };
          updated = applyMutations(withLogs, (met ? mut.then : mut.otherwise) || [], who, { ...ctx, resolvingCard: null });
          logs.push(...(updated.logHistory || []));
          updated = { ...updated, logHistory: [] };
          break;
        }

        // EDHREC cluster 137 — an effect sized by a count read NOW (CR
        // 608.2h): the parts were emitted at a unit X, and each listed field
        // is scaled by the count on the board as it stands, after the
        // ability's earlier instructions (Assemble the Legion's new muster
        // counter, The Battle of Bywater's wipe, Fists of Flame's draw).
        // Zero is a deliberate nothing, logged; an unreadable count applies
        // nothing.
        case 'COUNT_SIZED': {
          const who = mut.controller || controller;
          const name = mut.sourceCard?.name || 'This ability';
          const casualties = [...(mut.priorCasualties || []), ...batchCasualties];
          // EDHREC cluster 139 — "its controller creates …" per casualty: the
          // parts apply once per seat that lost something, sized by that
          // seat's own count and made under its control (Terastodon).
          if (mut.perSeat) {
            const bySeat = new Map();
            casualtiesFor(casualties, mut.xFrom).forEach(r => bySeat.set(r.controller, (bySeat.get(r.controller) || 0) + 1));
            if (!bySeat.size) { logs.push(`${name}: nothing was ${casualtyWord(mut.xFrom)} this way — no effect.`); break; }
            for (const [seat, n] of bySeat) {
              if (isEliminated(updated, seat)) continue;
              const sized = (mut.parts || []).filter(p => p?.mutation && p.mutation.type !== 'COUNT_SIZED').map(p => ({ ...p.mutation, controller: seat,
                ...Object.fromEntries(Object.entries(p.scale || {}).map(([field, unit]) => [field, unit * n + 0])) }));
              updated = applyMutations({ ...updated, logHistory: logs.splice(0, logs.length) }, sized, seat, { ...ctx, resolvingCard: null });
              logs.push(...(updated.logHistory || []));
              updated = { ...updated, logHistory: [] };
            }
            break;
          }
          const x = resolveXAmount(mut.xFrom, { state: updated, controller: who, sourceCard: mut.sourceCard || null,
            targetId: mut.targetId ?? null, subjectSide: mut.subjectSide ?? null, casualties });
          if (!Number.isFinite(x)) { logs.push(`${name}: its count cannot be read — no effect.`); break; }
          const parts = (mut.parts || []).filter(p => p?.mutation && p.mutation.type !== 'COUNT_SIZED');
          // At zero, only what X does not size still happens: Fists of
          // Flame's trample at +0/+0, a fixed half of a pump.
          // EDHREC cluster 553 — and an empower, whose token is created at zero.
          const kept = x > 0 ? parts : parts.filter(p => p.mutation.type === 'EMPOWER' || p.mutation.type === 'GRANT_TEMP' &&
            ((p.mutation.flags || []).length || (p.mutation.protection || []).length ||
              ['tempPower', 'tempToughness'].some(f => !(f in (p.scale || {})) && Number(p.mutation[f]))));
          if (x <= 0) logs.push(['casualties', 'casualtyStat'].includes(mut.xFrom?.kind) && !casualtiesFor(casualties, mut.xFrom).length
            ? `${name}: nothing was ${casualtyWord(mut.xFrom)} this way${kept.length ? '.' : ' — no effect.'}`
            : `${name}: X=0${kept.length ? '.' : ' — no effect.'}`);
          if (!kept.length) break;
          // A player still to be chosen ("deals damage equal to its power to
          // target opponent", Caldera Pyremaw): the effect waits in the
          // question and takes the count with it.
          const count = Math.max(0, x), counted = a => (a?.xUnit
            ? { ...a, xUnit: false, xFrom: null, ...Object.fromEntries(['amount', 'power', 'toughness'].filter(f => a[f] === 'X').map(f => [f, count])) } : a);
          const sized = kept.map(p => ({ ...p.mutation, ...Object.fromEntries(Object.entries(p.scale || {}).map(([field, unit]) => [field, unit * count + 0])),
            ...(p.mutation.type === 'CHOOSE_PLAYER' && p.mutation.payload?.atoms ? { payload: { ...p.mutation.payload, atom: counted(p.mutation.payload.atom), atoms: p.mutation.payload.atoms.map(counted) } } : {}) }));
          const withLogs = { ...updated, logHistory: logs.splice(0, logs.length) };
          updated = applyMutations(withLogs, sized, who, { ...ctx, resolvingCard: null });
          logs.push(...(updated.logHistory || []));
          updated = { ...updated, logHistory: [] };
          break;
        }

        // 0.8.4 S18 — "you win the game" / "you lose the game" (Mechanized
        // Production, Hellkite Tyrant, Biovisionary). The same record
        // checkGameEnd produces for life, decking and commander damage, so the
        // GameOverScreen, the save guard, the AI loops and the stop machinery
        // all read it without a second shape; `reason: 'effect'` and the
        // detail name the card. A game already over stays as it ended.
        case 'WIN_GAME':
        case 'LOSE_GAME': {
          if (updated.gameOver) break;
          // 2D — a win ends the game for the table (CR 104.1); a seat that
          // loses LEAVES the game (CR 800.4a) and the game ends only when one
          // seat remains. elimination.js writes the record (today's shape
          // plus `standings`) or the departure, and the two lines — at two
          // players byte-identical to S18's; the named seat is read through
          // the vocabulary here, as every other mutation reads its seat.
          const named = asSeat((mut.type === 'WIN_GAME' ? mut.winner : mut.loser) || controller, 'player');
          const currentLogs = logs.splice(0, logs.length);
          updated = resolveGameEffect({ ...updated, logHistory: currentLogs },
            { type: mut.type, seat: named, sourceName: mut.sourceName }, ctx);
          logs.push(...updated.logHistory);
          updated = { ...updated, logHistory: [] };
          break;
        }

        // 0.8.4 S18 — "you gain protection from everything until your next
        // turn" (The One Ring), with Teferi's Protection's "your life total
        // can't change" riding the same stamp. Cleared by the turn advance
        // when that player's next turn begins.
        // EDHREC cluster 57 — the caster's own hexproof until end of turn
        // ("You and permanents you control gain hexproof", Dawn's Truce).
        case 'GRANT_PLAYER_HEXPROOF': {
          const side = asSeat(mut.side || controller, 'player');
          updated = stampPlayerProtection(updated, side, { hexproof: !mut.colors?.length, hexproofColors: mut.colors || [], source: mut.sourceName || null });
          logs.push(protectionLogLine(side, playerProtectionFor(updated, side)));
          break;
        }
        case 'GRANT_PLAYER_PROTECTION': {
          // Any seat's own row — playerProtection.js keys it by seat id (the
          // legacy 'AI' token and the 'player' bias read as they always did).
          const side = asSeat(mut.side || controller, 'player');
          updated = stampPlayerProtection(updated, side, {
            everything: mut.everything !== false,
            lifeLock: !!mut.lifeLock,
            // EDHREC cluster 65 — the turn-long life lock's clock.
            ...(mut.until ? { until: mut.until } : {}),
            source: mut.sourceName || null
          });
          logs.push(protectionLogLine(side, playerProtectionFor(updated, side)));
          break;
        }

        // 0.8.4 S18 — phasing. `all` names the SEAT whose every permanent
        // phases out (Teferi's Protection — any seat id; phasing.js holds
        // them in that seat's own zone); `cardIds` names the permanents
        // (Slip Out the Back's "It phases out", Talon Gates' target). A
        // permanent that is not on a battlefield phases nothing, logged.
        case 'PHASE_OUT': {
          const withLogs = { ...updated, logHistory: logs.splice(0, logs.length) };
          const res = mut.all
            ? phaseOutAllOf(withLogs, asSeat(mut.all, 'player'))
            : phaseOutPermanents(withLogs, mut.cardIds || (mut.cardId ? [mut.cardId] : []), mut.until ? { until: mut.until } : undefined);
          updated = res.state;
          const map=computeStatics(withLogs);
          for(const source of allOf(withLogs,'Battlefield').filter(c=>!findPermanent(updated,c.instanceId))){
            updated=rememberTappedSource(updated,{...source,lastKnownTypeLine:effectiveTypeLine(source,map),
              lastKnownChangeling:hasKeywordWithStatics(source,'changeling',map)},{left:false});
          }
          logs.push(...(updated.logHistory || []));
          updated = { ...updated, logHistory: [] };
          if (res.phased.length === 0) {
            logs.push(`${mut.sourceName ? `"${mut.sourceName}"` : 'Phasing'}: nothing to phase out.`);
          }
          break;
        }

        // 0.8.4 S18 — "Exile Teferi's Protection": the resolving spell goes
        // to exile rather than the graveyard when the fallback disposes of it.
        case 'EXILE_RESOLVING_SPELL':
          exileResolvingSpell = true;
          // EDHREC cluster 308 — "Exile Rousing Refrain with three time counters on it."
          if (Number(mut.timeCounters) > 0) exileResolvingTime = Number(mut.timeCounters);
          break;

        case 'ADD_COUNTER_TO_PLAYER_CREATURES': {
          // The affected set is read when this instruction executes. Earlier
          // modes may have removed an animation effect or returned a creature.
          // Those changes must precede the third mode of Collective Effort.
          if(!liveSeats(updated).includes(mut.controller))break;
          const statics=computeStatics(updated);
          // EDHREC cluster 250 — "… with a +1/+1 counter on it" (Scale Blessing), counted now.
          const recipients=(updated[zoneKey(mut.controller,'Battlefield')]||[])
            .filter(c=>!c.phasedOut&&/\bcreature\b/i.test(effectiveTypeLine(c,statics))&&(!mut.withCounter||(normalizeCounters(c)[mut.withCounter]||0)>0));
          const placements=recipients.map(c=>({type:'ADD_COUNTER',cardId:c.instanceId,
            counterType:mut.counterType,amount:mut.amount}));
          // The nested batch collects replacements from the current board and
          // keeps state actions deferred until the whole spell finishes.
          const placed=applyMutations({...updated,logHistory:logs.splice(0)},placements,controller,
            {...ctx,resolvingCard:null,deferStateBasedActions:true});
          logs.push(...placed.logHistory);updated={...placed,logHistory:[]};
          break;
        }
        case 'ADD_COUNTER': {
          const { cardId, counterType, amount } = mut;
          if (!cardId) break;
          const type = counterType || '+1/+1';
          const countAmt = amount !== undefined ? amount : 1;
          // EDHREC cluster 389 — "Counters can't be put on artifacts, creatures,
          // enchantments, or lands." (Solemnity).
          { const onField = countAmt > 0 ? findPermanent(updated, cardId) : null;
            const lock = onField ? permanentCounterLock(updated, onField.card) : null;
            if (lock) { logs.push(`Counters can't be put on "${onField.card.name}" ("${lock.name}").`); break; } }
          const timestamp=countAmt>0&&KEYWORD_COUNTERS.has(type)?nextEffectTimestamp(updated):null;
          if(timestamp)updated.entryOrdinal=timestamp;
          let hit = null;
          for (const zone of [...battlefieldKeys(updated),...liveSeats(updated).map(s=>zoneKey(s,'Exile'))]) {
            updated[zone] = (updated[zone] || []).map(c => {
              if (c.instanceId === cardId) {
                hit = c;
                const counters = { ...normalizeCounters(c) };
                counters[type] = (counters[type] || 0) + countAmt;
                return { ...c, counters, ...(timestamp?{counterTimestamps:{...c.counterTimestamps,[type]:timestamp}}:{}) };
              }
              return c;
            });
          }
          if (hit && !mut.cost) notePlaced(`Placed ${counted(countAmt, `${type} counter`)} on`, hit);
          const permanent = countAmt > 0 && findPermanent(updated,cardId);
          // EDHREC cluster 108 — every counter kind is an event now (Midnight
          // Clock counts hour counters); the matchers decide who cares. The
          // payload names the total after placement and the seat whose batch
          // placed them ("whenever YOU put …").
          if(permanent && !permanent.card.phasedOut){
            updated=emitEvent({...updated,logHistory:logs.splice(0)},
              {type:'countersPlaced',subject:permanent.card,controller:permanent.seat,
                payload:{counterType:type,amount:countAmt,total:normalizeCounters(permanent.card)[type]||0,by:asSeat(controller,null)}},
              {...ctx,deferTriggerAnnouncement:true}).state;
            logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          }
          break;
        }
        // EDHREC cluster 108 — Midnight Clock's twelfth hour: every card of the
        // named zones goes into its owner's library, which is then shuffled.
        // EDHREC cluster 120 — Endurance: a player's whole graveyard onto the
        // bottom of their library in a random order.
        case 'GRAVEYARD_TO_LIBRARY_BOTTOM': {
          const seat = asSeat(mut.controller || controller, 'ai');
          const gyKey = zoneKey(seat, 'Graveyard'), libKey = zoneKey(seat, 'Library');
          const cards = pastCommandZone(shuffle(updated[gyKey] || []).map(c => {
            const clean = leaveGraveyard(c); delete clean.milledTurn; delete clean.castPermission;
            return clean;
          }), 'library', seat);
          updated[gyKey] = [];
          updated[libKey] = [...(updated[libKey] || []), ...cards];
          logs.push(`${labelFor(seat)} puts ${cards.length === 1 ? 'the one card' : `all ${cards.length} cards`} from their graveyard on the bottom of their library in a random order${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }
        case 'SHUFFLE_ZONES_INTO_LIBRARY': {
          const seat = asSeat(mut.controller || controller, 'ai');
          const zones = Array.isArray(mut.zones) ? mut.zones : ['hand', 'graveyard'];
          const libKey = zoneKey(seat, 'Library');
          let moved = 0;
          for (const zone of zones) {
            const key = zoneKey(seat, zone === 'hand' ? 'Hand' : zone === 'graveyard' ? 'Graveyard' : 'Exile');
            const cards = pastCommandZone(updated[key] || [], 'library', seat);
            updated[key] = [];
            if (!cards.length) continue;
            moved += cards.length;
            updated[libKey] = [...(updated[libKey] || []), ...cards.map(c => ({ ...(zone === 'graveyard' ? leaveGraveyard(c) : c), tapped: false }))];
          }
          updated[libKey] = shuffle(updated[libKey] || []);
          logs.push(`${labelFor(seat)} shuffles their ${zones.join(' and ')} into their library (${moved} card${moved === 1 ? '' : 's'})${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }

        case 'REMOVE_COUNTER': {
          const { cardId, counterType, amount } = mut;
          if (!cardId) break;
          const type = counterType || '+1/+1';
          // EDHREC cluster 183 — 'all' (Replicating Ring's "remove all of them").
          const countAmt = amount === 'all' ? Infinity : amount !== undefined ? amount : 1;
          let hit = null;
          const suspendCasts=[];
          for (const zone of [...battlefieldKeys(updated),...liveSeats(updated).map(s=>zoneKey(s,'Exile'))]) {
            updated[zone] = (updated[zone] || []).map(c => {
              if (c.instanceId === cardId) {
                hit = c;
                const counters = { ...normalizeCounters(c) };
                const before=counters[type]||0;
                counters[type] = Math.max(0, before - countAmt);
                if(type==='time'&&before>0&&counters[type]===0&&zone.endsWith('Exile')&&hasSuspend(c)){
                  const ready={...c,suspendId:c.suspendId||generateInstanceId('suspend')};
                  suspendCasts.push(suspendTrigger(ready,parseZoneKey(zone).seat,'cast',generateInstanceId));
                  c=ready;
                }
                if (counters[type] === 0 && type !== 'loyalty') delete counters[type];
                return { ...c, counters };
              }
              return c;
            });
          }
          if (hit) logs.push(`Removed ${countAmt === Infinity ? `all ${type} counters` : counted(countAmt, `${type} counter`)} from ${inLog(hit)}.`);
          if(suspendCasts.length)updated={...updated,stack:[...updated.stack,...suspendCasts]};
          break;
        }

        // EDHREC cluster 281 — a Room's locked door unlocked (roomAction.js
        // pays for it): the Room takes that door's characteristics too, and
        // "When you unlock this door" triggers for that door only.
        case 'UNLOCK_DOOR': {
          const hit = findPermanent(updated, mut.cardId);
          if (!hit || !lockedDoors(hit.card).includes(mut.door)) break;
          const key = zoneKey(hit.seat, 'Battlefield'), door = doorFace(hit.card, mut.door);
          const opened = roomWithDoors(hit.card, [...unlockedDoors(hit.card), mut.door]);
          updated[key] = (updated[key] || []).map(c => c.instanceId === mut.cardId ? opened : c);
          logs.push(`"${door.name}" is unlocked.`);
          const announced = emitEvent({ ...updated, logHistory: logs.splice(0) }, { type: 'doorUnlocked', controller: hit.seat, subject: opened,
            payload: { door: mut.door, doorText: door.rulesText || '' } }, ctx).state;
          const whole = lockedDoors(opened).length ? announced
            : emitEvent(announced, { type: 'roomUnlocked', controller: hit.seat, subject: opened }, ctx).state;
          logs.push(...(whole.logHistory || [])); updated = { ...whole, logHistory: [] };
          break;
        }
        // EDHREC cluster 279 — a prevention's payoff (engine/preventionRewards.js):
        // what is left of the damage, the shield a one-shot payoff uses up,
        // the payoffs, and the prevented-damage events for the watchers.
        case 'PREVENTION_REWARDS': {
          let next = { ...updated, logHistory: logs.splice(0) };
          if (mut.damage) next = applyMutations(next, [mut.damage], controller, { ...ctx, resolvingCard: null });
          const consumed = consumedShieldsOf(mut.rewards);
          if (consumed.length) next = { ...next, combatPreventionEffects: (next.combatPreventionEffects || []).filter(e => !consumed.includes(e.id)) };
          // EDHREC cluster 525 — and what it spent of a "prevent the next N" shield.
          if ((mut.rewards || []).some(r => r.reward?.kind === 'spendShield')) next = { ...next, combatPreventionEffects: spendShields(next.combatPreventionEffects, mut.rewards) };
          const payoff = oneShieldCounterEach(mut.rewards).flatMap(r => preventionRewardMutations(next, r));
          if (payoff.length) next = applyMutations(next, payoff, controller, { ...ctx, resolvingCard: null });
          for (const ev of preventedEventsOf(mut.rewards)) next = emitEvent(next, { type: 'damagePrevented', controller: ev.seat, payload: { amount: ev.amount } }, ctx).state;
          logs.push(...(next.logHistory || [])); updated = { ...next, logHistory: [] };
          break;
        }
        case 'FINISH_COMBAT_PREVENTION': {
          const settled=runStateBasedActions({...updated,logHistory:logs.splice(0)});
          updated=beginStepPriority(orderNewControllerTriggers(orderSimultaneousTriggers(settled,[]),[]));
          logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          break;
        }
        case 'PREVENT_COMBAT_DAMAGE': {
          // EDHREC cluster 536 — a shield read as printed (engine/shieldShape.js):
          // each object it names is followed by its entry, and one that is
          // gone as it resolves leaves no shield (CR 608.2b); "until your
          // next turn" outlasts the turn (combatPrevention.js lastingPreventions).
          if(mut.shield){
            const refs=Object.fromEntries(Object.entries(mut.refs||{}).filter(([ref])=>shieldNames(mut.shield,ref)).map(([ref,r])=>[ref,findPermanent(updated,r.id)?.card])
              .filter(([,c])=>c&&!c.phasedOut).map(([ref,c])=>[ref,{id:c.instanceId,enteredAt:c.enteredAt??null}]));
            if(['target','self','it'].some(ref=>shieldNames(mut.shield,ref)&&!refs[ref]))break;
            updated={...updated,combatPreventionEffects:[...(updated.combatPreventionEffects||[]),{id:generateInstanceId('prevention'),controller:mut.controller||controller,
              source:mut.source,targetCardId:null,targetEnteredAt:null,shield:mut.shield,refs,...(mut.allDamage?{allDamage:true}:{}),
              ...(mut.untilNextTurn?{until:mut.controller||controller}:{})}]};
            logs.push(`[Prevention] "${mut.source}": ${String(mut.text||'damage is prevented').replace(/\.$/,'')}.`);
            break;
          }
          const target=mut.cardId?findPermanent(updated,mut.cardId)?.card:null;
          if(mut.cardId&&!target)break;
          // EDHREC cluster 536 — a redirection shield (CR 614.9): where the
          // damage goes instead — a player, or a permanent followed by its
          // entry; with none there as it resolves, no shield.
          const redirectTo=mut.redirect?.cardId?findPermanent(updated,mut.redirect.cardId)?.card:null;
          if(mut.redirect&&!(mut.redirect.seat||redirectTo))break;
          updated={...updated,combatPreventionEffects:[...(updated.combatPreventionEffects||[]),{
            id:generateInstanceId('prevention'),controller:mut.controller||controller,source:mut.source,
            targetCardId:target?.instanceId||null,targetEnteredAt:target?.enteredAt??null,
            ...(mut.audience?{audience:mut.audience}:{}),...(mut.rewardToken?{rewardToken:mut.rewardToken}:{}),
            // EDHREC cluster 279 — a scope, a payoff, a chosen source.
            ...(mut.scope?{scope:mut.scope}:{}),...(mut.reward?{reward:mut.reward}:{}),...(mut.chosenSourceId?{chosenSourceId:mut.chosenSourceId}:{}),
            // EDHREC cluster 118 — the prevention family's filters.
            ...(mut.allDamage?{allDamage:true}:{}),...(mut.sourceScope?{sourceScope:mut.sourceScope}:{}),...(mut.nonSubtype?{nonSubtype:mut.nonSubtype}:{}),
            ...(mut.targetSeat?{targetSeat:mut.targetSeat}:{}),...(mut.sourceColors?{sourceColors:mut.sourceColors}:{}),
            // EDHREC cluster 525 — what is left of a shield of the next N damage.
            ...(mut.next>0?{remaining:mut.next}:{}),
            ...(mut.redirect?{redirect:redirectTo?{cardId:redirectTo.instanceId,enteredAt:redirectTo.enteredAt??null,name:redirectTo.name}:{seat:mut.redirect.seat,name:labelFor(mut.redirect.seat)}}:{})
          }]};
          if(mut.redirect&&target){logs.push(`[Redirection] "${mut.source}": the next ${mut.next} damage that would be dealt to "${target.name}" this turn is dealt to ${redirectTo?`"${redirectTo.name}"`:labelFor(mut.redirect.seat)} instead.`);break;}
          if(mut.next>0&&target){logs.push(`[Prevention] "${mut.source}": the next ${mut.next} damage that would be dealt to "${target.name}" this turn is prevented.`);break;}
          // EDHREC cluster 536 — the same shield on a player.
          if(mut.next>0&&mut.scope==='toSeat'){logs.push(`[Prevention] "${mut.source}": the next ${mut.next} damage that would be dealt to ${labelFor(mut.targetSeat)} this turn is prevented.`);break;}
          const what=mut.allDamage?'damage':'combat damage';
          const from=mut.sourceScope==='fromOpponentCreatures'?` from creatures ${labelFor(mut.controller||controller)}'s opponents control`:
            mut.sourceScope==='fromCreaturesNotOfSubtype'?` from non-${mut.nonSubtype} creatures`:
            mut.sourceScope==='fromTargetPlayerCreatures'?` from creatures ${labelFor(mut.targetSeat)} controls`:'';
          // EDHREC cluster 390 — the shields' own scopes, said as printed.
          const scoped=mut.scope==='fromObject'&&target?`dealt by "${target.name}" `:mut.scope==='toYouAndPlaneswalkers'?`to ${labelFor(mut.controller||controller)} and their planeswalkers `:
            mut.scope==='toOwnCreaturesFromColors'?`from ${(mut.sourceColors||[]).join(' and/or ')} sources to ${labelFor(mut.controller||controller)}'s creatures `:null;
          logs.push(`[Prevention] "${mut.source}": ${what} ${scoped||(target?`to and from "${target.name}" `:mut.audience==='you'?`to ${labelFor(mut.controller||controller)} `:'')}${!scoped&&from ? `${from.trim()} ` : ''}is prevented this turn.`);
          break;
        }
        case 'FINISH_LAND_PLAY': {
          const eventCtx={...ctx,forceStackTriggers:true,deferTriggerAnnouncement:true};
          updated=emitEvent({...updated,logHistory:logs.splice(0)},{type:'landPlayed',controller,subject:mut.card,...(mut.from?{payload:{from:mut.from}}:{})},eventCtx).state;
          if(mut.fromExile)updated=emitEvent(updated,{type:'playFromExile',controller,subject:mut.card},eventCtx).state;
          logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          break;
        }
        case 'FINISH_DRAW_RETURN': {
          updated = finishDrawReturn({ ...updated, logHistory: logs.splice(0) }, { itemId: mut.itemId, controller: mut.controller }, ctx);
          logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
          break;
        }
        case 'FINISH_DRAW_AFTER': {
          const item=updated.stack?.find(i=>i.instanceId===mut.stackItemId);
          updated=finishDrawAfter({...updated,logHistory:logs.splice(0)},item,ctx);
          logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          break;
        }
        // EDHREC cluster 531 — Malcolm's discard, after its counter and its
        // draw (engine/freeCastResolution.js).
        case 'FIND_CAST_DISCARD': {
          updated = continueDiscardCast({ ...updated, logHistory: logs.splice(0) }, mut.itemId, ctx);
          logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
          break;
        }
        case 'DRAW_THEN_PUT_CHOICE':
        case 'FINISH_DRAW_PUT': {
          const run = mut.type === 'DRAW_THEN_PUT_CHOICE' ? beginDrawPutChoice : finishDrawPut;
          const data = { item: mut.item, put: mut.put, bonus: mut.bonus, ...(mut.cardId ? { cardId: mut.cardId } : {}) };
          updated = run({ ...updated, logHistory: logs.splice(0) }, data, ctx);
          logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
          break;
        }
        case 'DRAW_FOR_OPPONENTS_WHO_DREW': {
          const count=mut.subjects.filter(row=>(updated.drawsThisTurn?.[row.controller]||0)>row.draws).length;
          if(count>0)draw(mut.controller||controller,count);
          break;
        }
        // EDHREC cluster 146 — a resolution's count, carried by a question's
        // answers (engine/nthResolution.js).
        case 'NTH_RESOLUTION_STAMP': {
          updated = applyNthResolutionStamp(updated, mut);
          logs.push(nthResolutionLine(mut));
          break;
        }
        case 'DRAW_CARDS': {
          const { controller: drawController, amount } = mut;
          const destController = drawController || controller;
          const count = amount !== undefined ? amount : 1;
          draw(destController, count);
          break;
        }

        // 0.3.3 U2. Discarding is a CHOICE, and the two sides make it very
        // differently: the AI picks with a heuristic right here, the player
        // needs a picker. Rather than invent a second resolution path, the
        // player's half rides on state as a request — the same mechanism
        // landEntry.js already uses for karoo bounce (`pendingLandRequests`)
        // — and Tabletop services it with the hand-select modal.
        case 'DISCARD_SELECTED':
        case 'DISCARD_HANDS': {
          const sides = [...new Set((mut.subjects || []).map(r => r.controller))].filter(s => liveSeats(updated).includes(s));
          // Every chosen card leaves its hand before any discard observer
          // runs. A multi-opponent discard is one simultaneous instruction.
          const discarded = sides.flatMap(side => (updated[zoneKey(side, 'Hand')] || [])
            .filter(card=>mut.type==='DISCARD_HANDS'||mut.subjects.some(r=>r.controller===side&&r.cardIds?.includes(card.instanceId)))
            .map(card => ({ card, side })));
          const discardedIds=new Set(discarded.map(r=>r.card.instanceId));
          for (const side of sides) updated[zoneKey(side, 'Hand')] = (updated[zoneKey(side,'Hand')]||[]).filter(c=>!discardedIds.has(c.instanceId));
          for (const { card, side } of discarded) {
            const key = zoneKey(ownerOf(card, side), 'Graveyard');
            updated[key] = [...(updated[key] || []), card];
            batchDiscards.push(card);
            noteDiscards(side, [card]);
          }
          for (const side of sides) {
            const cards=discarded.filter(r=>r.side===side).map(r=>r.card);
            logs.push(mut.type==='DISCARD_HANDS'?`${labelFor(side)} discards their hand (${cards.length} cards).`:
              `${labelFor(side)} discards ${cards.length} card(s): ${cards.map(c=>`"${c.name}"`).join(', ')}.`);
          }
          let announced = { ...updated, logHistory:logs.splice(0, logs.length) };
          const previousStack = announced.stack || [];
          for (const { card, side } of discarded) announced = emitEvent(announced, { type:'discard', controller:side, subject:card }, ctx).state;
          // EDHREC cluster 295 — each player's discard as a whole.
          for (const side of sides) announced = emitDiscardBatch(announced, side, discarded.filter(r=>r.side===side).map(r=>r.card), ctx);
          updated = orderSimultaneousTriggers(announced, previousStack);
          logs.push(...updated.logHistory); updated = { ...updated, logHistory:[] };
          break;
        }
        case 'DISCARD': {
          const { controller: discardController, amount } = mut;
          const side = asSeat(discardController || controller, 'ai');
          const count = Math.max(0, amount === undefined ? 1 : amount);
          if (count === 0) break;

          const handKey = zoneKey(side, 'Hand');
          const hand = updated[handKey] || [];
          if (hand.length === 0) {
            logs.push(`${labelFor(side)} has no cards to discard.`);
            break;
          }
          const n = Math.min(count, hand.length);

          // 0.7.19 — Fiend of the Shadows: "that player EXILES a card from their
          // hand. You may play that card for as long as it remains exiled."
          //
          // Routed through this applier rather than through a new one because
          // the question "which card leaves the hand" already has exactly two
          // answers here — the AI's shed heuristic and the player's picker — and
          // a third implementation of a choice is the drift this project keeps
          // finding. Both fields are ABSENT on every existing DISCARD, and their
          // absence means "to the graveyard, unstamped", so nothing changes for
          // any caller that came before.
          const toExilePile = mut.destination === 'exile';
          const shedPermission = toExilePile ? (mut.castPermission || null) : null;
          const shedVerb = toExilePile ? 'exiles' : 'discards';
          const placeShed = (c, owner) => {
            c={...c}; delete c.drawObjectId; delete c.drawRevealIds; delete c.drawnAtTurn;
            if (!toExilePile) {
              const gKey = zoneKey(owner, 'Graveyard');
              updated[gKey] = [...(updated[gKey] || []), c];
              return;
            }
            // Exile is owner-keyed (CR 400.3) exactly like the graveyard; the
            // stamp records who may play it, which is the OTHER player.
            const eKey = zoneKey(owner, 'Exile');
            updated[eKey] = [...(updated[eKey] || []),
              shedPermission ? { ...c, castPermission: shedPermission } : c];
          };

          // Who decides is the seat RECORD's kind (PROJECT_STATE §2aj rule 1),
          // never the id: ai2 and ai3 shed inline, and so does a `player` seat
          // played by an AI — the 0.8.0 harness's AI-played chair, and the
          // real ai seat when it sits at `player` inside that chair's mirrored
          // resolution. Before wave 1 those two took the human's arm below
          // (the whole-hand fast path, or a request Tabletop auto-answered);
          // the one line this moves in the deterministic two-AI scenarios is
          // enumerated in the wave-1 step record. A human at the keyboard
          // sees no change.
          if (Array.isArray(mut.cardIds) || seatIsAi(updated, side)) {
            // Heuristic: shed the least useful first (engine/shedOrder.js) —
            // surplus lands once it has enough, then the most expensive spells.
            const ranked = shedOrder(updated, side, hand);
            // EDHREC cluster 278 — "… unless you discard a <type> card": an
            // engine seat holding one discards that one card instead.
            const instead = !Array.isArray(mut.cardIds) && mut.unless && n > 1 ? ranked.find(c => meetsDiscardUnless(mut.unless, c)) : null;
            const chosen = Array.isArray(mut.cardIds)
              ? hand.filter(c => mut.cardIds.includes(c.instanceId)).slice(0, n)
              : instead ? [instead] : ranked.slice(0, n);
            if (instead) logs.push(`${labelFor(side)} discards ${discardUnlessLabel(mut.unless)} instead of ${n} cards.`);
            const chosenIds = new Set(chosen.map(c => c.instanceId));
            updated[handKey] = hand.filter(c => !chosenIds.has(c.instanceId));
            if (!toExilePile) { batchDiscards.push(...chosen); noteDiscards(side, chosen); }
            // To the OWNER's graveyard (0.3.2 T2) — the AI may be holding a
            // card it does not own once cards change hands.
            chosen.forEach(c => placeShed(c, ownerOf(c, side)));
            logs.push(`${labelFor(side)} ${shedVerb} ${n} card(s): ${chosen.map(c => `"${c.name}"`).join(', ')}.`);
            // 0.6.2 audit — one discard event per CARD, carrying the card as
            // subject: "whenever you discard a CREATURE card" (Wharf
            // Infiltrator) is a real restriction and needs something to check.
            // 'observed', so Nath of the Gilt-Leaf on the other battlefield
            // sees an opponent's discard too.
            //
            // 0.7.19 — NOT emitted when the destination is exile. Exiling a card
            // from a hand is not discarding it (CR 701.8a), and "whenever you
            // discard a card" must not fire off Fiend of the Shadows.
            if (!toExilePile) {
              const discardLogs = logs.splice(0, logs.length);
              let discardState = { ...updated, logHistory: discardLogs };
              chosen.forEach(c => {
                discardState = emitEvent(discardState,
                  { type: 'discard', controller: side, subject: c }, ctx).state;
              });
              // EDHREC cluster 295 — and the discard as a whole.
              discardState = emitDiscardBatch(discardState, side, chosen, ctx);
              updated = discardState;
              logs.push(...updated.logHistory);
              updated = { ...updated, logHistory: [] };
            }
          } else if (n >= hand.length && !(mut.unless && n > 1 && hand.some(c => meetsDiscardUnless(mut.unless, c)))) {
            // 0.4.2 Y6 — no choice to make, so don't ask. Windfall discards
            // the WHOLE hand; prompting the player to "choose" every card
            // they hold is a click for nothing, and worse, it leaves a
            // pending request the rest of the resolution has to route around.
            // Found driving Windfall: the player's hand ended one card too
            // large because the request was still open.
            updated[handKey] = [];
            hand.forEach(c => placeShed(c, ownerOf(c, side)));
            if (!toExilePile) { batchDiscards.push(...hand); noteDiscards(side, hand); }
            logs.push(`PLAYER ${shedVerb} their hand (${hand.length} card${hand.length === 1 ? '' : 's'}).`);
            if (!toExilePile) {
              let announced = { ...updated, logHistory:logs.splice(0, logs.length) };
              for (const card of hand) announced = emitEvent(announced, { type:'discard', controller:side, subject:card }, ctx).state;
              announced = emitDiscardBatch(announced, side, hand, ctx);
              updated = announced; logs.push(...updated.logHistory); updated = { ...updated, logHistory:[] };
            }
          } else {
            updated.pendingDiscardRequest = {
              side, count: n,
              // EDHREC cluster 278 — or one card of this type instead.
              ...(mut.unless && n > 1 ? { unless: mut.unless } : {}),
              sourceName: resolvingCard?.name || ctx.resolvingCard?.name || null,
              // 0.7.19 — Fiend of the Shadows. Both fields absent on every
              // request written before this release; the completion handler
              // reads `destination` and falls through to the graveyard without
              // it, so no existing prompt changes.
              ...(toExilePile ? { destination: 'exile', castPermission: shedPermission } : {}),
              // 0.6.0 E8 — a pay-gate's payoff waits for the discard to
              // complete; the atoms ride the request and the completion
              // handler applies them (Thrilling Discovery's draw three).
              ...(mut.thenEffects ? { thenEffects: mut.thenEffects, thenSubject: mut.thenSubject || null, thenSourceCard: mut.thenSourceCard || null } : {})
            };
            logs.push(toExilePile
              ? `PLAYER must exile ${n} card(s) from their hand.`
              : `PLAYER must discard ${n} card(s)${mut.unless && n > 1 ? ` unless they discard ${discardUnlessLabel(mut.unless)}` : ''}.`);
          }
          break;
        }

        // 0.7.20 ZB — "you draw a card for each card type among cards
        // discarded this way" (Kefka, Court Mage). Two situations:
        //
        //   · every discard in the batch has already happened (the AI chose,
        //     or the player's whole hand went without a choice) — count the
        //     types among `batchDiscards` and draw now;
        //   · the PLAYER's discard is an open `pendingDiscardRequest` — the
        //     count cannot exist yet. The mutation is parked on the request as
        //     `thenMutations`, carrying the type lines discarded so far, and
        //     the completion handler (Tabletop's handleCompleteDiscard) adds
        //     the player's picks and re-applies it through this same case.
        //
        // `priorDiscards` is a list of TYPE LINES, not cards: the deferred copy
        // rides on game state and must survive a save. The controller is
        // stamped explicitly so an AI-controlled Kefka waiting on the player's
        // discard still draws for the AI when the request completes.
        // 0.7.20 ZD — "You may play an additional land this turn." Raises the
        // active side's allowance for the rest of the turn; both land-play
        // gates (Tabletop's handlePlayerPlayLand, the executor's PLAY_LAND)
        // add it to 1 + getExtraLandAllowance. Cleared with the turn.
        // EDHREC cluster 66 — "You have no maximum hand size for the rest of
        // the game" (Sea Gate Restoration): a seat flag, keyed lazily (the
        // key-set pins forbid seeding it at game start), read by
        // engine/handSize.js beside its battlefield scan, mirrored
        // (SIDE_KEYED_MAPS) and saved with a scenario.
        case 'SET_NO_MAX_HAND_SIZE': {
          const who = mut.controller || controller;
          // EDHREC cluster 541 — "for as long as you control this Saga" (The
          // Great Synthesis): stamped on that object under that controller,
          // and gone with it (the zone-change scrub; handSize.js asks who
          // controls it now).
          if (mut.whileControlling) {
            const held = findPermanent(updated, mut.whileControlling);
            if (!held || held.seat !== who || held.card.phasedOut || (Object.hasOwn(mut, 'enteredAt') && (held.card.enteredAt ?? null) !== mut.enteredAt)) break;
            const key = zoneKey(who, 'Battlefield');
            updated[key] = updated[key].map(c => c.instanceId === mut.whileControlling ? { ...c, noMaxHandFor: who } : c);
            logs.push(`${labelFor(who)} has no maximum hand size for as long as they control "${held.card.name}".`);
            break;
          }
          if (updated.noMaximumHandSize?.[who]) break;
          updated.noMaximumHandSize = { ...(updated.noMaximumHandSize || {}), [who]: true };
          logs.push(`${labelFor(who)} has no maximum hand size for the rest of the game.`);
          break;
        }

        case 'EXTRA_LAND_DROP': {
          const who = mut.controller || controller;
          const amount = Math.max(0, Number(mut.amount) || 0);
          if (amount === 0) break;
          updated.extraLandDrops = { ...(updated.extraLandDrops || {}), [who]: (updated.extraLandDrops?.[who] || 0) + amount };
          logs.push(`${labelFor(who)} may play ${amount === 1 ? 'an additional land' : `${amount} additional lands`} this turn.`);
          break;
        }

        // 0.7.23 ZO — Esix, Fractal Bloom's replacement, handed over by
        // replaceMutation with the ORIGINAL token mutation riding along. The
        // first time has happened whichever way the choice goes, so Esix is
        // stamped used for the turn first. The AI copies its best creature;
        // the player is asked through the card-pick channel (both battlefields
        // — "a creature other than Esix" is anyone's), and declining creates
        // the printed tokens. A busy channel creates the printed tokens too,
        // and says so: a replacement that cannot ask must not silently choose.
        case 'ESIX_REPLACE': {
          const who = asSeat(mut.controller || controller, 'ai');
          const fKey = zoneKey(who, 'Battlefield');
          const key = turnOrdinal(updated);
          updated[fKey] = (updated[fKey] || []).map(c => c.instanceId === mut.esixId ? { ...c, esixUsedTurn: key } : c);
          const esix = (updated[fKey] || []).find(c => c.instanceId === mut.esixId);
          const original = mut.original;
          const count = original?.amount !== undefined ? original.amount : 1;
          const candidates = allOf(updated, 'Battlefield')
            .filter(c => c.instanceId !== mut.esixId && /creature/i.test(String(c.typeLine || '')));
          const applyInner = (m) => {
            const inner = applyMutations({ ...updated, logHistory: logs.splice(0, logs.length) }, [m], who, { ...ctx, resolvingCard: null });
            updated = inner;
            logs.push(...updated.logHistory);
            updated = { ...updated, logHistory: [] };
          };
          const plural = count === 1 ? 'copy' : 'copies';
          if (!esix || candidates.length === 0) {
            applyInner(original);
            break;
          }
          if (seatIsAi(updated, who)) {
            const best = [...candidates].sort((a, b) =>
              (Number(b.power) || 0) - (Number(a.power) || 0) ||
              (a.isToken ? 1 : 0) - (b.isToken ? 1 : 0) ||
              (b.cmc || 0) - (a.cmc || 0))[0];
            logs.push(`[Replacement] "${esix.name}": ${labelFor(who)} creates ${count} token ${plural} of "${best.name}" instead of ${count} "${original.name || 'Token'}".`);
            applyInner({ ...tokenCopySpec(best, { controller: who, amount: count }), esixResolved: true });
            break;
          }
          if (updated.pendingCardPick) {
            logs.push(`[Replacement] "${esix.name}": another choice is already open — the ${count} "${original.name || 'Token'}" token(s) are created as printed.`);
            applyInner(original);
            break;
          }
          updated.pendingCardPick = {
            type: 'cardPick', zone: fKey, zones: battlefieldKeys(updated),
            candidateIds: candidates.map(c => c.instanceId), count: 1, min: 0,
            action: 'esixCopy', pickId: generateInstanceId('esix'),
            // 0.8.3 — said in the prompt because it was asked: this is a
            // CHOICE, not a target (CR 702.21a), so ward is never owed here.
            label: `choose a creature to copy — ${count} token ${plural} of it instead of ${count} "${original.name || 'Token'}" (a choice, not a target: ward does not apply; Cancel keeps the printed tokens)`,
            sourceCardName: esix.name,
            rider: { original }
          };
          logs.push(`[Replacement] "${esix.name}": PLAYER may create ${count} token ${plural} of a creature instead of ${count} "${original.name || 'Token'}".`);
          break;
        }

        // 0.7.21 ZJ — stamp a graveyard card castable by `controller` until
        // this turn ends (Emry, Lurker of the Loch). The permission travels on
        // the CARD (the E12a rule) and every read site asks castableFromExile,
        // which reads the stamp and its window, never the pile it sits in.
        // EDHREC cluster 133 — "gains flashback until end of turn. The
        // flashback cost is equal to its mana cost." (Snapcaster Mage,
        // Flashback, Past in Flames with `all`: every instant and sorcery
        // card in the controller's graveyard as it applies). The stamp names
        // the graveyard object, so the card leaving and coming back is new.
        case 'GRANT_FLASHBACK': {
          const who = mut.controller || controller;
          const expiresAfterTurn = windowExpiry(updated, who, 'endOfTurn');
          const ids = new Set(mut.cardIds || []);
          const granted = [];
          for (const gyKey of graveyardKeys(updated)) {
            if (mut.all && gyKey !== zoneKey(who, 'Graveyard')) continue;
            updated[gyKey] = (updated[gyKey] || []).map(c => {
              if (mut.all ? !/\b(?:instant|sorcery)\b/i.test(c.typeLine || '') : !ids.has(c.instanceId)) return c;
              const objectId = c.graveyardObjectId || generateInstanceId('graveyard');
              granted.push(c.name);
              return { ...c, graveyardObjectId: objectId, flashbackGrant: { by: who, objectId, expiresAfterTurn, sourceName: mut.sourceName || resolvingCard?.name || null } };
            });
          }
          logs.push(granted.length
            ? `${mut.sourceName ? `"${mut.sourceName}": ` : ''}${granted.map(n => `"${n}"`).join(', ')} gain${granted.length === 1 ? 's' : ''} flashback until end of turn (${labelFor(who)}).`
            : `${mut.sourceName ? `"${mut.sourceName}": ` : ''}no instant or sorcery card in ${labelFor(who)}'s graveyard gains flashback.`);
          break;
        }
        case 'GRANT_CAST_WINDOW': {
          const who = mut.controller || controller;
          const gyKey = graveyardKeys(updated).find(k => (updated[k] || []).some(c => c.instanceId === mut.cardId));
          if (!gyKey) break;
          const permission = {
            by: who, zone: 'graveyard',
            expiresAfterTurn: windowExpiry(updated, who, 'endOfTurn'),
            sourceName: mut.sourceName || resolvingCard?.name || null,
            // EDHREC cluster 323 — "you may PLAY that card" (Tablet of Discovery).
            ...(mut.includeLands ? { includeLands: true } : {}),
            // EDHREC cluster 109 — Conduit of Worlds' two riders on the stamp.
            ...(mut.onlyIfNoSpellsCastThisTurn ? { onlyIfNoSpellsCastThisTurn: true } : {}),
            ...(mut.lockAfter ? { lockAfter: true } : {})
          };
          let stampedName = null;
          updated[gyKey] = updated[gyKey].map(c => {
            if (c.instanceId !== mut.cardId) return c;
            stampedName = c.name;
            return { ...c, castPermission: permission };
          });
          if (stampedName) logs.push(`${labelFor(who)} may cast "${stampedName}" from the graveyard this turn${mut.lockAfter ? ', as the only spell they cast this turn' : ''}.`);
          break;
        }

        // EDHREC cluster 238 — evidence was collected (engine/evidence.js): the
        // cards are already exiled; this is the event "Whenever you collect
        // evidence" watches.
        case 'COLLECT_EVIDENCE': {
          const seat = asSeat(mut.controller || controller, 'ai');
          const currentLogs = logs.splice(0, logs.length);
          updated = emitEvent({ ...updated, logHistory: currentLogs }, { type: 'collectEvidence', controller: seat,
            payload: { amount: mut.amount, cardIds: mut.cardIds || [] } }, ctx).state;
          logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
          break;
        }

        // EDHREC cluster 534 — "it becomes day" / "it becomes night" (CR
        // 730.1): the designation, the daybound and nightbound permanents it
        // turns over, and "whenever day becomes night or night becomes day"
        // (engine/dayNight.js). `to: 'other'` is The Celestus's switch: day
        // if it's night, otherwise night.
        case 'BECOME_DAY_NIGHT': {
          const to = mut.to === 'other' ? (updated.dayNight === 'night' ? 'day' : 'night') : mut.to;
          if (!['day', 'night'].includes(to)) break;
          if (updated.dayNight === to) { logs.push(`[Day/Night] It is already ${to}.`); break; }
          let lostMap = null;
          const result = becomeDayNight({ ...updated, logHistory: logs.splice(0) }, to,
            { hasAbilities: c => !hasLostAllAbilities(lostMap ||= computeStatics(updated), c) });
          updated = emitDayNight(result.state, result, { ...ctx, forceStackTriggers: true, deferTriggerAnnouncement: true });
          logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
          break;
        }
        // EDHREC cluster 534 — Tovolar, Dire Overlord: "transform any number
        // of Human Werewolves you control" — the permanents its controller
        // controls that are every named type and can transform this way (a
        // daybound one can't, CR 702.145b). A human chooses which (the
        // 'transformAny' resumer, the rest of the batch parked behind it);
        // an engine seat transforms them all — every one shows its Human face.
        case 'TRANSFORM_ANY': {
          const seat = asSeat(mut.controller || controller, 'ai'), name = String(mut.sourceName || resolvingCard?.name || 'The ability').split(' // ')[0];
          if (!liveSeats(updated).includes(seat)) break;
          const statics = computeStatics(updated);
          const cands = (updated[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && canTransform(c) &&
            (!isDayNightBound(c) || hasLostAllAbilities(statics, c)) &&
            (mut.subtypes || []).every(t => creatureTypeNames(c, statics).includes(t)));
          if (!cands.length) break;
          let chosen = Array.isArray(mut.chosenIds) ? cands.filter(c => mut.chosenIds.includes(c.instanceId)) : null;
          if (!chosen && seatIsHuman(updated, seat) && !updated.pendingCardPick && !updated.pendingResolutionChoice && !updated.pendingAsEntersChoice) {
            updated.pendingResolutionChoice = { type: 'resolutionChoice', kind: 'cards', controller: seat, who: seat, audience: seat, sourceCardName: name,
              cards: cands, selectableIds: cands.map(c => c.instanceId), min: 0, max: cands.length, choiceLabel: 'Transform which?',
              resumeKey: 'transformAny', remainingSeats: [], answers: [],
              prompt: `"${name}": transform any number of ${(mut.subtypes || []).join(' ')} permanents you control. Choose none to leave them as they are.`,
              payload: { controller: seat, mutation: { ...mut, controller: seat }, candidateIds: cands.map(c => c.instanceId), continuations: [], previousStack: state.stack || [], sourceName: name } };
            logs.push(`"${name}": ${labelFor(seat)} chooses which permanents to transform.`);
            break;
          }
          chosen ||= cands;
          if (!chosen.length) { logs.push(`"${name}": ${labelFor(seat)} transforms nothing.`); break; }
          updated = applyMutations({ ...updated, logHistory: logs.splice(0) },
            chosen.map(c => ({ type: 'TRANSFORM', cardId: c.instanceId, enteredAt: c.enteredAt ?? null, count: c.transformCount || 0 })), seat, { ...ctx, resolvingCard: null });
          logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
          break;
        }
        // EDHREC cluster 551 — a mutating creature spell merges with its
        // creature, on top or underneath (CR 702.140c, engine/mutate.js): the
        // same permanent, mutated once more, and its "whenever this creature
        // mutates" triggers (702.140d).
        case 'MUTATE_MERGE': {
          const hit = findPermanent(updated, mut.hostId);
          if (!hit || !mut.card) break;
          const key = zoneKey(hit.seat, 'Battlefield');
          const merged = mergeOnto(hit.card, mut.card, !!mut.onTop);
          updated[key] = updated[key].map(c => c.instanceId === mut.hostId ? merged : c);
          logs.push(`[Mutate] "${mut.card.name}" merges with "${hit.card.name}", ${mut.onTop ? 'on top' : 'underneath'} — "${merged.name}" is ${merged.mergedCards.length} cards and has mutated ${merged.mutateCount === 1 ? 'once' : `${merged.mutateCount} times`}.`);
          const fired = emitEvent({ ...updated, logHistory: logs.splice(0) }, { type: 'mutated', controller: hit.seat,
            subject: merged, payload: { mutatedCardId: mut.card.instanceId } }, { ...ctx, deferTriggerAnnouncement: false });
          logs.push(...fired.state.logHistory); updated = { ...fired.state, logHistory: [] };
          break;
        }
        // EDHREC cluster 215 — the monstrous designation (CR 701.37b) and its trigger.
        case 'BECOME_MONSTROUS': {
          const hit = findPermanent(updated, mut.cardId);
          if (!hit || hit.card.monstrous) break;
          const key = zoneKey(hit.seat, 'Battlefield');
          updated[key] = updated[key].map(c => c.instanceId === mut.cardId ? { ...c, monstrous: true } : c);
          logs.push(`"${hit.card.name}" becomes monstrous.`);
          const currentLogs = logs.splice(0, logs.length);
          updated = emitEvent({ ...updated, logHistory: currentLogs }, { type: 'becameMonstrous', controller: hit.seat,
            subject: updated[key].find(c => c.instanceId === mut.cardId), payload: { amount: mut.amount } }, ctx).state;
          logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
          break;
        }
        // EDHREC cluster 532 — "exile the top two cards of your library, then
        // choose one of them. You may play that card this turn." (Party
        // Thrasher). The cards are exiled first; then a human chooses among
        // them (the 'exiledPick' resumer, the rest of the batch parked behind
        // it) and an engine seat takes the one it can best use this turn
        // (exiledPickPolicy). Only the chosen card is stamped.
        case 'EXILE_TOP_CHOOSE': {
          const seat = asSeat(mut.controller || controller, 'ai');
          const libKey = zoneKey(seat, 'Library'), exKey = zoneKey(seat, 'Exile');
          const name = mut.sourceName || resolvingCard?.name || 'The ability';
          let ids = mut.exiledIds;
          if (!ids) {
            const taken = (updated[libKey] || []).slice(0, Math.max(0, Number(mut.amount) || 0));
            if (!taken.length) { logs.push(`${labelFor(seat)} exiles nothing — the library is empty.`); break; }
            updated[libKey] = updated[libKey].slice(taken.length);
            updated[exKey] = [...(updated[exKey] || []), ...taken];
            logs.push(`${labelFor(seat)} exiles ${taken.length} card(s) from the top of their library: ${taken.map(c => `"${c.name}"`).join(', ')}.`);
            exiledFromZones.push(seat);
            ids = taken.map(c => c.instanceId);
          }
          const pool = (updated[exKey] || []).filter(c => ids.includes(c.instanceId));
          if (!pool.length) break;
          if (!mut.chosenId && pool.length > 1 && seatIsHuman(updated, seat) && !updated.pendingCardPick && !updated.pendingResolutionChoice && !updated.pendingAsEntersChoice) {
            updated.pendingResolutionChoice = { type: 'resolutionChoice', kind: 'cards', cards: pool, min: 1, max: 1, controller: seat, who: seat, audience: seat, sourceCardName: name,
              choiceLabel: 'Choose a card', prompt: `"${name}": choose one of the exiled cards. You may ${mut.includeLands ? 'play' : 'cast'} it this turn.`,
              resumeKey: 'exiledPick', remainingSeats: [], answers: [],
              payload: { controller: seat, mutation: { ...mut, exiledIds: ids }, candidateIds: ids, continuations: [], previousStack: state.stack || [], sourceName: name } };
            break;
          }
          const pick = pool.find(c => c.instanceId === mut.chosenId) || exiledPickPolicy(updated, seat, pool, !!mut.includeLands);
          const permission = { by: seat, maxMv: null, free: false, includeLands: !!mut.includeLands, sourceName: name,
            expiresAfterTurn: windowExpiry(updated, seat, mut.duration || 'endOfTurn') };
          updated[exKey] = updated[exKey].map(c => c.instanceId === pick.instanceId ? { ...c, castPermission: permission } : c);
          logs.push(`${labelFor(seat)} chooses "${pick.name}" and may ${mut.includeLands ? 'play' : 'cast'} it this turn.`);
          break;
        }
        case 'GRANT_EXILED_CAST': {
          const side = mut.controller || controller;
          const key = seatsOf(updated).map(s => zoneKey(s, 'Exile'))
            .find(k => (updated[k] || []).some(c => c.instanceId === mut.cardId));
          if (!key) break;
          // EDHREC cluster 213 — "It becomes plotted" (Aven Interrupter): its
          // OWNER may cast it free, as a sorcery, on a later turn.
          if (mut.plotted) {
            const owner = parseZoneKey(key).seat;
            // The permission engine/plot.js stamps (plottedPermission), written here
            // to keep mutations.js free of that module.
            updated[key] = updated[key].map(c => c.instanceId === mut.cardId ? { ...c, castPermission: { by: owner, free: true, plotted: true, sorceryOnly: true,
              notBeforeTurn: turnOrdinal(updated) + 1, sourceName: 'Plot' } } : c);
            logs.push(`The exiled card becomes plotted: ${labelFor(owner)} may cast it without paying its mana cost, as a sorcery, on a later turn.`);
            break;
          }
          // EDHREC cluster 216 — airbend: "While it's exiled, its owner may cast
          // it for {2} rather than its mana cost." Normal timing, no expiry.
          if (mut.airbend) {
            const owner = parseZoneKey(key).seat;
            updated[key] = updated[key].map(c => c.instanceId === mut.cardId ? { ...c, castPermission: { by: owner, free: false,
              altCost: AIRBEND_COST, airbend: true, sourceName: 'Airbend' } } : c);
            logs.push(`The card is airbended: ${labelFor(owner)} may cast it for ${AIRBEND_COST} rather than its mana cost while it stays exiled.`);
            break;
          }
          // EDHREC cluster 119 — warp's permission: for as long as the card
          // stays exiled, from the NEXT turn on ("on a later turn").
          const whileExiled = mut.duration === 'whileExiled';
          const permission = { by: side, free: !!mut.free, includeLands: !!mut.includeLands,
            anyColor: !!mut.anyColor, anyType: !!mut.anyType, sourceName: mut.sourceName,
            // EDHREC cluster 532 — Tinybones, Bauble Burglar's stash permission:
            // its holder's own turns only, while the static that grants it
            // lasts (castableFromExile reads `stash`).
            ...(mut.stash ? { stash: true, duringTurnOf: side } : {}),
            ...(whileExiled ? {} : { expiresAfterTurn: windowExpiry(updated, side, mut.duration || 'endOfTurn') }),
            ...(mut.duration === 'untilNextEndStep' ? { closesAtEndStep: true } : {}),
            ...(mut.laterTurn ? { notBeforeTurn: turnOrdinal(updated) + 1 } : {}) };
          updated[key] = updated[key].map(c => c.instanceId === mut.cardId ? { ...c, castPermission: permission } : c);
          logs.push(mut.stash ? `${labelFor(side)} may play it during their turn while they control "${mut.sourceName || 'the permanent that stashed it'}".`
            : whileExiled ? `${labelFor(side)} may cast the exiled card${mut.laterTurn ? ' on a later turn' : ''} for as long as it remains exiled.`
            : `${labelFor(side)} may cast the exiled card until the end of ${mut.duration === 'endOfNextTurn' ? 'their next' : 'this'} turn.`);
          break;
        }

        // 0.8.0 S10 — "draw a card for each burden counter on The One Ring":
        // the tally is read HERE, after the ADD_COUNTER the same ability
        // emitted just before it has been applied.
        // 0.8.1 — "Its activated abilities can't be activated this turn"
        // (Koma, Cosmos Serpent's first mode). A flag every activation gate
        // reads — activatableAbilities, the mana solver, the validator — and
        // the cleanup step strips (UNTIL_EOT_FLAGS).
        // 0.8.1 — proliferate. The AI's policy: every permanent it controls
        // that has counters, and every opponent's permanent whose counters
        // are all the kind that hurts (-1/-1, stun, finality). The player is
        // asked through the card-pick channel, min 0, over every permanent
        // with counters on either battlefield; a pick already open falls
        // back to the policy rather than clobbering it (the Esix rule).
        // Wave-3 3E (§9.3, §0.4 M18) — the compiler's "a player must be
        // chosen" carrier: `{ type: 'CHOOSE_PLAYER', controller, purpose,
        // among, resumeKey, payload: { atom, rest } }`, emitted (3D) for a
        // human controller with several candidates and no chosen seat. Here:
        //   · the rest of THIS batch becomes `payload.rest` and nothing after
        //     this mutation is applied in this call; the parked request's
        //     `resumeKey` is the APPLIER's own (`CHOOSE_PLAYER_KEY`), whose
        //     resumer runs the compiler's (`payload.innerResumeKey` — the
        //     mutation's `resumeKey`, 'compiledAudience') for the atom and
        //     then applies `rest` ITSELF, exactly once — see the registration
        //     below the applier;
        //   · a human controller with ≥2 live candidates PARKS the request in
        //     `pendingPlayerChoice` (the item's card is disposed of by this
        //     call's tail as usual); Tabletop answers it through
        //     `resumeRequest(state, request, seatId)`;
        //   · an AI controller, or a single candidate, is answered INLINE —
        //     `chooseOpponent(purpose, candidates: among)` — and the same
        //     resumer settles here, so it never parks;
        //   · no live candidate, or no registered inner resumer, logs and
        //     applies `rest` here so the batch is not lost (the atom itself
        //     declines);
        //   · a CHOOSER that has itself left the game is not asked at all —
        //     nobody chooses and `rest` goes with it, the same answer the
        //     resumer's arm gives.
        // A second question waits behind the open one (`askForPlayer`): one is
        // open at a time, and the human answers every one of them.
        case 'CHOOSE_PLAYER': {
          const chooser = asSeat(mut.controller, asSeat(controller, 'player'));
          const live = liveSeats(updated);
          const among = [...new Set(Array.isArray(mut.among) ? mut.among : [])].filter(s => isSeatId(s) && live.includes(s));
          const rest = withPriorCasualties(mutations.slice(mutIndex + 1));
          const sourceName = mut.sourceCardName || resolvingCard?.name || ctx.resolvingCard?.name || 'An effect';
          const request = {
            type: 'choosePlayer', who: chooser, controller: chooser, purpose: mut.purpose || 'target',
            among, sourceCardName: sourceName, prompt: mut.prompt || null,
            resumeKey: CHOOSE_PLAYER_KEY,
            payload: { ...(mut.payload || {}), rest, innerResumeKey: mut.resumeKey },
            audience: chooser, remainingSeats: [], answers: [], mode: 'simultaneous'
          };
          halted = true;
          const nested = (fn) => {
            const inner = fn({ ...updated, logHistory: logs.splice(0, logs.length) });
            updated = inner;
            logs.push(...updated.logHistory);
            updated = { ...updated, logHistory: [] };
          };
          const applyRest = () => {
            if (rest.length > 0) nested(s => applyMutations(s, rest, controller, { ...ctx, resolvingCard: null }));
          };
          // Wave-4 fix pass (verifier P3) — THE RULE at this arm too, and it
          // is the arm the rule was DIAGNOSED from: the park below reads
          // `seatIsHuman(updated, chooser)`, the seat's KIND and never its
          // `eliminated` stamp, so a batch applied for a seat that has left
          // the game opened a fresh question addressed to a corpse. Measured
          // through the resumer's tail before that tail was removed: a second
          // `CHOOSE_PLAYER` in `payload.rest` re-parked
          // `pendingPlayerChoice {who:'player'}` on a departed seat and, where
          // the caller runs no second sweep (`dropRequestsFor`), LEAKED it.
          // The compiler emits at most one CHOOSE_PLAYER per list
          // (abilities.js `if (parked) break;`), so no compiled batch reaches
          // it today; a hand-written or enactor-supplied one does. Nobody who
          // has left chooses, and the tail of their effect goes with them —
          // the same answer, and the same line, as the resumer's arm.
          if (isEliminated(updated, chooser)) {
            logs.push(`[Request] "${sourceName}": ${labelFor(chooser)} has left the game — no player is chosen; ${rest.length > 0 ? 'the rest of the effect goes with it.' : 'the effect does nothing.'}`);
            break;
          }
          if (among.length === 0) {
            logs.push(`"${sourceName}": there is no legal player to choose — the effect does nothing.`);
            applyRest();
            break;
          }
          if (!resumerFor(mut.resumeKey)) {
            logs.push(`[Request] no resumer for ${mut.resumeKey} — the choice is discarded.`);
            applyRest();
            break;
          }
          if (seatIsHuman(updated, chooser) && among.length > 1) {
            nested(s => askForPlayer(s, request));
            break;
          }
          const chosen = among.length === 1 ? among[0]
            : chooseOpponent(updated, chooser, { purpose: request.purpose, candidates: among }) || among[0];
          const answers = [{ seat: chooser, answer: chosen }];
          const built = resumerFor(CHOOSE_PLAYER_KEY)(request, ctx);
          nested(s => built.settle(s, answers, { mode: 'simultaneous', complete: true, answers }));
          break;
        }

        // EDHREC cluster 391 — "blocks this turn if able" (Culling Mark): one
        // more requirement on the creature, cleared with the turn's other flags.
        case 'MUST_BLOCK_THIS_TURN': {
          const hit = findPermanent(updated, mut.cardId);
          if (!hit || hit.card.phasedOut) break;
          const key = zoneKey(hit.seat, 'Battlefield');
          updated[key] = updated[key].map(c => c.instanceId === mut.cardId ? { ...c, mustBlockThisTurn: (Number(c.mustBlockThisTurn) || 0) + 1 } : c);
          logs.push(`"${hit.card.name}" blocks this turn if able${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }
        // EDHREC cluster 389 — the Trees' exchange (CR 701.10): the player's
        // life becomes the creature's toughness, and the creature's toughness
        // becomes the old life total for as long as it stays on the battlefield
        // (a toughness set, stamped like any other). A life total that can't
        // change, or a gain its player can't take, exchanges nothing.
        case 'EXCHANGE_LIFE_TOUGHNESS': {
          const hit = findPermanent(updated, mut.cardId), seat = asSeat(mut.seat, null);
          if (!hit || hit.card.phasedOut || !liveSeats(updated).includes(seat)) break;
          const life = Number(updated[zoneKey(seat, 'Life')]) || 0;
          const toughness = Math.max(0, Number(effectiveStats(updated, hit.card).toughness) || 0);
          if (isLifeLocked(updated, seat) || (toughness > life && cantGainLife(updated, seat))) {
            logs.push(`${labelFor(seat)}'s life total can't become ${toughness} — "${hit.card.name}" exchanges nothing.`); break; }
          const timestamp = nextEffectTimestamp(updated); updated.entryOrdinal = timestamp;
          const key = zoneKey(hit.seat, 'Battlefield');
          updated[key] = updated[key].map(c => c.instanceId === hit.card.instanceId ? { ...c, exchangedToughness: { toughness: life, timestamp } } : c);
          logs.push(`[Exchange] ${labelFor(seat)}'s life total (${life}) and "${hit.card.name}"'s toughness (${toughness}) are exchanged.`);
          if (toughness !== life) {
            updated = applyMutations({ ...updated, logHistory: logs.splice(0) }, [{ type: 'CHANGE_LIFE', target: seat, amount: toughness - life }], controller,
              { ...ctx, resolvingCard: null, deferStateBasedActions: true });
            logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
          }
          break;
        }
        case 'ADD_PLAYER_COUNTER': {
          const side = asSeat(mut.target, null), kind = mut.counterType;
          // EDHREC cluster 389 — "Players can't get counters." (Solemnity).
          { const lock = (mut.amount ?? 1) > 0 ? playerCounterLock(updated) : null;
            if (lock) { logs.push(`${labelFor(side)} can't get counters ("${lock.name}").`); break; } }
          // EDHREC cluster 310 — Izzet Generatorium: one more {E} for each.
          // EDHREC cluster 556 — and Aether Refinery's doubling (energyBonus.js).
          const base = mut.amount ?? 1;
          const amount = kind === 'energy' && base > 0 && liveSeats(updated).includes(side) ? energyGainedFor(updated, side, base) : base;
          const bonus = amount - base;
          const next = addPlayerCounter(updated, side, kind, amount);
          if (next !== updated) {
            updated = next;
            logs.push(`${labelFor(side)} gets ${amount} ${kind} counter(s)${bonus ? ` (${bonus} more from its replacement effects)` : ''} (${playerCountersOf(updated, side)[kind]} total).`);
            // EDHREC cluster 429 — counters put on a player are an event (All Will Be One).
            if (amount > 0) {
              updated = emitEvent({ ...updated, logHistory: logs.splice(0) }, { type: 'playerCountersPlaced', controller: side,
                payload: { counterType: kind, amount, by: asSeat(controller, null) } }, { ...ctx, deferTriggerAnnouncement: true }).state;
              logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
            }
          }
          break;
        }

        // EDHREC cluster 319 — a find Opposition Agent exiles from its owner's
        // library, playable by the Agent's controller (the registry's searches).
        case 'AGENT_EXILE': {
          const owner = asSeat(mut.owner, null), libKey = zoneKey(owner, 'Library');
          const pick = (updated[libKey] || []).find(c => c.instanceId === mut.cardId);
          if (!pick || !mut.agent) break;
          updated[libKey] = updated[libKey].filter(c => c.instanceId !== mut.cardId);
          const exKey = zoneKey(owner, 'Exile');
          updated[exKey] = [...(updated[exKey] || []), { ...pick, castPermission: agentPermission(mut.agent) }];
          logs.push(agentExileLine(mut.agent, owner, pick));
          break;
        }

        // EDHREC cluster 320 — a fight sized as it applies, after what its
        // spell did first (Smell Fear's proliferate, a human's choice
        // included): each creature deals damage equal to its power to the
        // other at once (one way for a bite); a fighter gone, phased out, a
        // new object or no longer a creature means no damage (CR 701.12b).
        case 'FIGHT': {
          const statics = computeStatics(updated);
          const live = (id, at, kinds = /\bcreature\b/i) => {
            const found = findPermanent(updated, id);
            return found && !found.card.phasedOut && (at == null || (found.card.enteredAt ?? null) === at) &&
              kinds.test(effectiveTypeLine(found.card, statics)) ? found : null;
          };
          // One creature's damage to "target creature or planeswalker" is no fight.
          const a = live(mut.firstId, mut.firstEnteredAt), b = live(mut.secondId, mut.secondEnteredAt, mut.oneSided ? /\b(?:creature|planeswalker)\b/i : undefined);
          if (!a || !b) { logs.push(`"${mut.sourceName || 'The fight'}": a fighter is gone — no damage is dealt.`); break; }
          const snapshot = c => ({ instanceId: c.instanceId, enteredAt: c.enteredAt ?? null, name: c.name, typeLine: c.typeLine || '', manaCost: c.manaCost || '', colors: c.colors || [] });
          const hit = (from, to) => ({ type: 'DAMAGE_CREATURE', cardId: to.card.instanceId, amount: Math.max(0, effectiveStats(updated, from.card).power),
            sourceCard: snapshot(from.card), sourceSide: from.seat, sourceName: from.card.name });
          const hits = [hit(a, b), ...(mut.oneSided ? [] : [hit(b, a)])].filter(h => h.amount > 0);
          if (!hits.length) break;
          const fought = applyMutations({ ...updated, logHistory: logs.splice(0, logs.length) }, hits, controller,
            { ...ctx, resolvingCard: null, simultaneousDamage: true, deferStateBasedActions: true });
          logs.push(...fought.logHistory);
          updated = { ...fought, logHistory: [] };
          break;
        }

        // EDHREC cluster 320 — "Until end of turn, you don't lose unspent red
        // mana as steps and phases end." (The Last Agni Kai): read where a
        // pool empties, for this turn only (engine/manaRetention.js).
        case 'GRANT_MANA_RETENTION': {
          const seat = asSeat(mut.controller || controller, 'ai'), turn = turnOrdinal(updated);
          updated.manaRetentionsEOT = [...(updated.manaRetentionsEOT || []).filter(r => r.turn === turn), { seat, turn, ...(mut.retention || {}) }];
          logs.push(`${labelFor(seat)} keeps unspent ${mut.retention?.all ? '' : (mut.retention?.colors || []).map(c => `{${c}}`).join(' ') + ' '}mana this turn ("${mut.sourceName || 'the spell'}").`.replace(/\s+/g, ' '));
          break;
        }

        // EDHREC cluster 317 — "Each opponent loses all counters" (Final Act).
        case 'CLEAR_PLAYER_COUNTERS': {
          const side = asSeat(mut.target, null), had = playerCountersOf(updated, side);
          const next = clearPlayerCounters(updated, side);
          if (next !== updated) {
            updated = next;
            logs.push(`${labelFor(side)} loses all counters (${Object.entries(had).map(([k, n]) => `${n} ${k}`).join(', ')}).`);
          }
          break;
        }

        // EDHREC cluster 556 — a rung's next step, run as a parked
        // instruction's continuation once that choice settles (an energy
        // payment behind a draw's dredge offer: engine/energyPayment.js).
        case 'CONTINUE_RESUMER': {
          const factory = resumerFor(mut.resumeKey);
          if (!factory) break;
          updated = factory({ resumeKey: mut.resumeKey, payload: mut.payload || {} }, ctx).settle({ ...updated, logHistory: logs.splice(0) }, []);
          logs.push(...(updated.logHistory || [])); updated = { ...updated, logHistory: [] };
          break;
        }

        // EDHREC cluster 310 — energy a gate pays ("you may pay eight {E}. If
        // you pay, …", Lightning Runner), onto the turn's tally.
        case 'PAY_ENERGY': {
          const side = asSeat(mut.controller || controller, 'ai');
          const before = playerCountersOf(updated, side).energy || 0;
          updated = spendEnergy(updated, side, mut.amount);
          logs.push(`${labelFor(side)} pays ${before - (playerCountersOf(updated, side).energy || 0)} {E} (${playerCountersOf(updated, side).energy || 0} left).`);
          break;
        }

        case 'PROLIFERATE': {
          const who = asSeat(mut.controller || controller, 'ai');
          const name = mut.sourceName || resolvingCard?.name || 'Proliferate';
          // EDHREC cluster 378 — "whenever you proliferate" (Ezuri): the act,
          // whatever it is applied to; its trigger waits for the stack.
          updated = emitEvent({ ...updated, logHistory: logs.splice(0, logs.length) }, { type: 'proliferated', controller: who }, { ...ctx, deferTriggerAnnouncement: true }).state;
          logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
          const hasCounters = (c) => !c.phasedOut && Object.values(normalizeCounters(c)).some(n => n > 0);
          const own = (updated[zoneKey(who, 'Battlefield')] || []).filter(hasCounters);
          // wave-3 3E — "their" permanents are EVERY live opponent's, in turn
          // order after the chooser (the one other field at two players).
          const theirs = opponentsOf(updated, who)
            .flatMap(seat => (updated[zoneKey(seat, 'Battlefield')] || []).filter(hasCounters));
          const harmful = (c) => Object.entries(normalizeCounters(c)).every(([k, n]) => n === 0 || /^-\d+\/-\d+$|^(stun|finality|shield-breaking)$/i.test(k));
          const players = playerCounterChoices(updated);
          // EDHREC cluster 324 — an opponent's rad counters hurt them too (Vexing Radgull).
          const playerPolicy = players.filter(c => c.owner === who
            ? !playerCountersOf(updated, who).poison && !playerCountersOf(updated, who).rad
            : playerCountersOf(updated, c.owner).poison > 0 || playerCountersOf(updated, c.owner).rad > 0);
          const policy = [...own, ...theirs.filter(harmful), ...playerPolicy].map(c => c.instanceId);
          const proliferateIds = (ids) => {
            const inner = applyMutations({ ...updated, logHistory: logs.splice(0, logs.length) },
              [{ type: 'PROLIFERATE_PICKED', cardIds: ids, sourceName: name }], who, { ...ctx, resolvingCard: null, deferStateBasedActions:true });
            updated = inner;
            logs.push(...updated.logHistory);
            updated = { ...updated, logHistory: [] };
          };
          // EDHREC cluster 111 — Ripples of Potential's second half: the
          // chooser's own permanents the proliferate grew may phase out. An
          // engine seat hides them all when it proliferated in response to
          // something another seat holds on the stack — what the card is cast
          // for — and otherwise leaves them where they are (phased out on its
          // own turn they would only miss the table until its next one).
          const phaseOutProliferatedByPolicy = (ids) => {
            const own = (updated[zoneKey(who, 'Battlefield')] || []).filter(c => ids.includes(c.instanceId) && !c.phasedOut);
            if (own.length === 0) { logs.push(`"${name}": no permanent ${labelFor(who)} controls had a counter put on it — nothing phases out.`); return; }
            const inResponse = (updated.stack || []).some(i => !i.countered && i.controller !== who);
            if (!inResponse) { logs.push(`"${name}": ${labelFor(who)} leaves ${own.map(c => `"${c.name}"`).join(', ')} on the battlefield.`); return; }
            const inner = applyMutations({ ...updated, logHistory: logs.splice(0, logs.length) },
              [{ type: 'PHASE_OUT', cardIds: own.map(c => c.instanceId), sourceName: name }], who, { ...ctx, resolvingCard: null, deferStateBasedActions: true });
            logs.push(...inner.logHistory);
            updated = { ...inner, logHistory: [] };
          };
          if (own.length + theirs.length + players.length === 0) {
            logs.push(`"${name}": no permanent or player has counters — proliferate does nothing.`);
            break;
          }
          if (seatIsAi(updated, who) || updated.pendingCardPick) {
            if (policy.length === 0) { logs.push(`"${name}": ${labelFor(who)} proliferates nothing.`); break; }
            proliferateIds(policy);
            if (mut.phaseOutProliferated) phaseOutProliferatedByPolicy(policy);
            break;
          }
          const candidates = proliferateCandidates(updated, who);
          updated.pendingResolutionChoice = {
            type:'resolutionChoice', kind:'cards', controller:who, who, audience:who,
            sourceCardName:name, cards:candidates, min:0, max:candidates.length,
            prompt:'Choose any number of permanents and players. Each gets another counter of every kind it already has.',
            resumeKey:'proliferate', remainingSeats:[], answers:[],
            payload:{controller:who, index:generateInstanceId('proliferate'), candidateIds:candidates.map(c=>c.instanceId), continuations:[], previousStack:state.stack||[],
              ...(mut.phaseOutProliferated ? {phaseOutProliferated:true} : {})}
          };
          logs.push(`"${name}": ${labelFor(who)} chooses what to proliferate.`);
          break;
        }

        case 'PROLIFERATE_PICKED': {
          const ids = new Set(mut.cardIds || []);
          if (ids.size === 0) break;
          const grown = [];
          const placements = [];
          for (const zone of battlefieldKeys(updated)) {
            for (const c of updated[zone] || []) {
              if (!ids.has(c.instanceId) || c.phasedOut) continue;
              const counters = { ...normalizeCounters(c) };
              const kinds = Object.keys(counters).filter(k => counters[k] > 0);
              if (kinds.length === 0) continue;
              kinds.forEach(counterType => placements.push({type:'ADD_COUNTER',cardId:c.instanceId,counterType,amount:1}));
              grown.push(`"${c.name}" (${kinds.join(', ')})`);
            }
          }
          for (const side of liveSeats(updated)) {
            if (!ids.has(side+'_player_counters')) continue;
            const kinds = Object.keys(playerCountersOf(updated, side));
            kinds.forEach(counterType => placements.push({type:'ADD_PLAYER_COUNTER', target:side, counterType, amount:1}));
            if (kinds.length) grown.push(`${labelFor(side)} (${kinds.join(', ')})`);
          }
          updated=applyMutations({...updated,logHistory:logs.splice(0)},placements,controller,
            {...ctx,resolvingCard:null,deferStateBasedActions:true,deferTriggerAnnouncement:true});
          logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          if (grown.length > 0) logs.push(`${mut.sourceName ? `"${mut.sourceName}": ` : ''}proliferate — ${grown.join(', ')}.`);
          break;
        }

        // EDHREC cluster 563 — time travel (CR 701.54): sequential choice per object.
        case 'TIME_TRAVEL': {
          const who = asSeat(mut.controller || controller, 'ai');
          const name = mut.sourceName || 'Time Travel';
          const candidates = timeTravelCandidates(updated, who);
          if (!candidates.length) {
            logs.push(`[Time Travel] "${name}": ${labelFor(who)} has no suspended cards or permanents with time counters.`);
            break;
          }
          if (seatIsAi(updated, who) || updated.pendingCardPick) {
            const decisions = aiTimeTravelDecisions(updated, who);
            const plan = timeTravelDecisionPlan(updated, who, decisions, name);
            if (plan.mutations.length) {
              updated = applyMutations({ ...updated, logHistory: logs.splice(0) }, plan.mutations, who,
                { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true });
              logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
            }
            logs.push(plan.summary);
            break;
          }
          const candidateIds = candidates.map(c => c.instanceId);
          updated.pendingResolutionChoice = expectedTimeTravelRequest(updated, {
            controller: who,
            index: generateInstanceId('timeTravel'),
            sourceName: name,
            candidateIds,
            remainingIds: candidateIds,
            decisions: [],
            continuations: [],
            previousStack: state.stack || []
          });
          logs.push(`[Time Travel] "${name}": ${labelFor(who)} chooses how to adjust time counters.`);
          break;
        }

        case 'EXILE_UNTIL_NONLAND_SUSPEND': {
          const who = asSeat(mut.controller || controller, 'ai');
          const libKey = zoneKey(who, 'Library'), exKey = zoneKey(who, 'Exile');
          const lib = updated[libKey] || [];
          const hitIndex = lib.findIndex(c => !/\bland\b/i.test(String(c.typeLine || '')));
          const taken = hitIndex >= 0 ? lib.slice(0, hitIndex + 1) : [...lib];
          if (!taken.length) {
            logs.push(`"${mut.sourceName || 'Effect'}": ${labelFor(who)}'s library is empty — nothing is exiled.`);
            break;
          }
          updated[libKey] = lib.slice(taken.length);
          const exiled = taken.map((c, i) => i === hitIndex ? makeSuspendedExileCard(c, mut.count, generateInstanceId) : c);
          updated[exKey] = [...(updated[exKey] || []), ...exiled];
          if (hitIndex >= 0) {
            logs.push(`"${mut.sourceName || 'Effect'}": ${labelFor(who)} exiles ${taken.length} card(s) and suspends "${exiled[hitIndex].name}" with ${mut.count} time counters.`);
          } else {
            logs.push(`"${mut.sourceName || 'Effect'}": ${labelFor(who)} exiles ${taken.length} land card(s) — no nonland card found.`);
          }
          exiledFromZones.push(who);
          break;
        }

        case 'EXILE_TOP_MV_SUSPEND': {
          const who = asSeat(mut.controller || controller, 'ai');
          const libKey = zoneKey(who, 'Library'), exKey = zoneKey(who, 'Exile');
          const lib = updated[libKey] || [];
          const taken = lib.slice(0, Math.max(0, Number(mut.count) || 0));
          if (!taken.length) {
            logs.push(`"${mut.sourceName || 'Effect'}": ${labelFor(who)}'s library is empty — nothing is exiled.`);
            break;
          }
          updated[libKey] = lib.slice(taken.length);
          const exiled = taken.map(c => !/\bland\b/i.test(String(c.typeLine || ''))
            ? makeSuspendedExileCard(c, spellManaValue({ ...c, xValue: 0 }), generateInstanceId) : c);
          updated[exKey] = [...(updated[exKey] || []), ...exiled];
          const suspendedNames = exiled.filter(c => (normalizeCounters(c).time || 0) > 0).map(c => `"${c.name}" (${normalizeCounters(c).time})`);
          logs.push(`"${mut.sourceName || 'Effect'}": ${labelFor(who)} exiles top ${taken.length} card(s)${suspendedNames.length ? `, suspending ${suspendedNames.join(', ')}` : ''}.`);
          exiledFromZones.push(who);
          break;
        }

        // 0.8.3 S15 — the clone's answer (the player's pick, or Cancel).
        case 'ENTER_AS_COPY': {
          if(mut.entryTransaction){
            const transaction=mut.entryTransaction,payload=transaction.payload||{};
            const currentLogs=logs.splice(0,logs.length);
            updated=resumeEntryTransaction({...updated,logHistory:currentLogs},{...transaction,payload:{...payload,
              overrides:{...payload.overrides,cloneChoices:{...payload.overrides?.cloneChoices,[transaction.answerKey]:mut.copyOfId||null}}}},ctx);
            updated=continueEntryInstructions(updated,mut.entryContinuations||[],ctx);
            logs.push(...updated.logHistory);updated={...updated,logHistory:[]};break;
          }
          if(mut.batchEntry){
            const {cards,controller:who,context,overrides}=mut.batchEntry;
            const currentLogs=logs.splice(0,logs.length);
            updated=enterBattlefieldBatch({...updated,logHistory:currentLogs},cards,who,{...ctx,...context},
              {...overrides,cloneChoices:{...overrides.cloneChoices,[mut.card.instanceId]:mut.copyOfId||null}});
            updated=continueEntryInstructions(updated,mut.entryContinuations||[],ctx);
            logs.push(...updated.logHistory);updated={...updated,logHistory:[]};break;
          }
          if (mut.batchReturn) {
            const currentLogs = logs.splice(0, logs.length);
            updated = applyMutations({ ...updated, logHistory: currentLogs }, [{ ...mut.batchReturn,
              cloneChoices: { ...(mut.batchReturn.cloneChoices || {}), [mut.card.instanceId]: mut.copyOfId || null }
            }], mut.controller || controller, { ...ctx, resolvingCard: null });
            updated=continueEntryInstructions(updated,mut.entryContinuations||[],ctx);
            logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
            break;
          }
          const { card: entering, controller: who, shape, overrides: entryOverrides } = mut;
          if (!entering) break;
          const copyCtx={...ctx,...mut.context};
          const source = mut.copyOfId && shape
            ? cloneCandidates(updated,entering,who,shape,copyCtx).find(c => c.instanceId === mut.copyOfId)
            : null;
          // 0.8.4 S16 — the until-end-of-turn form (Cursed Mirror) is applied
          // inside entry, after the scrub; see the clone hook in enterBattlefield.
          const temp = !!(source && shape?.untilEndOfTurn);
          const arriving = source && !temp ? applyCloneOnto(entering, source, shape) : entering;
          const origin=mut.entryOrigin||entryOverrides?.entryOrigin||entryOriginOf(updated,entering);
          if(origin&&!entryOriginStillPresent(updated,origin))break;
          const overrides={...(entryOverrides||{}),copyResolved:true,tapped:(source&&shape?.tapped)||entryOverrides?.tapped,
            ...(source?copyCounterOverrides(shape):{}),
            ...(temp?{copyUntilEndOfTurn:{source,shape}}:{})};
          const prepared=temp?applyCloneOnto(freshOnEntry(entering),source,shape):freshOnEntry(arriving);
          const prep=preflightMutationEntries(updated,[{card:entering,preparedCard:prepared,controller:who,origin,overrides}],
            {...mut,...(origin?{entrySources:[origin]}:{})},controller,copyCtx);
          if(prep.pending){updated=prep.state;break;}
          if(!prep.ready.length&&!copyCtx.castEntry){logs.push(`[Aura] "${prepared.name}" cannot enter attached.`);break;}
          if(origin&&prep.ready.length)updated[origin.zoneKey]=updated[origin.zoneKey].filter(c=>c.instanceId!==origin.cardId);
          logs.push(source
            ? `"${entering.name}" enters as a copy of "${source.name}"${temp ? ' until end of turn' : ''}.`
            : `"${entering.name}" enters as itself.`);
          const currentLogs = logs.splice(0, logs.length);
          let entered = enterBattlefield({ ...updated, logHistory: currentLogs }, arriving, who, copyCtx,
            prep.ready[0]?.overrides||{...overrides,auraAttachment:null});
          entered=continueEntryInstructions(entered,mut.entryContinuations||[],ctx);
          logs.push(...(entered.logHistory || []));
          updated = { ...entered, logHistory: [] };
          break;
        }

        // 0.8.3 S15 — the Enduring cycle: back from the graveyard as an
        // enchantment that is no longer a creature. The type line loses its
        // creature half; the card keeps everything else it prints.
        case 'RETURN_AS_ENCHANTMENT': {
          const gyKey = graveyardKeys(updated).find(k => (updated[k] || []).some(c => c.instanceId === mut.cardId));
          if (!gyKey) break;
          const who = mut.controller || parseZoneKey(gyKey).seat;
          const found = updated[gyKey].find(c => c.instanceId === mut.cardId);
          // "It's an enchantment": the other card types go, and with the creature
          // type every creature subtype, Glimmer among them (CR 205.1a).
          const printedLine = String(found.typeLine || '');
          const asEnchantment = { ...found, typeLine: withoutCreatureType(printedLine), originalTypeLine: undefined };
          const prep=preflightMutationEntries(updated,[{card:found,preparedCard:asEnchantment,controller:who,
            origin:entryOriginOf(updated,found,gyKey)}],mut,controller,ctx);
          if(prep.pending){updated=prep.state;break;}
          if(!prep.ready.length){logs.push(`[Aura] "${found.name}" remains in the graveyard — it cannot enter attached.`);break;}
          updated[gyKey] = updated[gyKey].filter(c => c.instanceId !== mut.cardId);
          logs.push(`"${found.name}" returns to the battlefield as an enchantment (no longer a creature).`);
          const currentLogs = logs.splice(0, logs.length);
          const entered = enterBattlefield({ ...updated, logHistory: currentLogs }, asEnchantment, who, ctx,
            {...prep.ready[0].overrides,copyResolved: true,typeLineSetFrom: printedLine});
          logs.push(...(entered.logHistory || []));
          updated = { ...entered, logHistory: [] };
          break;
        }

        // 0.8.4 S16 — a permanent that BECOMES a copy of another object
        // (Thespian's Stage: "This land becomes a copy of target land, except
        // it has this ability"; The Mycosynth Gardens: "… target nontoken
        // artifact you control with mana value X"; Shifting Woodland: "…
        // target permanent card in your graveyard until end of turn"). The
        // same copiable values a clone takes (applyCloneOnto, CR 707.2), taken
        // IN PLACE: it stays on the battlefield, tapped as it was, with the
        // counters it had (CR 707.10 — a copy effect changes none of that).
        //
        // `sourceId` may name a graveyard card (Shifting Woodland); the
        // battlefield is searched first so an id that is somehow on both
        // reads the live permanent. `keepOwnAbilityText` is the "except it
        // has this ability" rider: the activated line is written back onto
        // the copy's text (CR 707.9b), so the Stage-as-Forest still offers it.
        case 'BECOME_COPY': {
          const { cardId, sourceId } = mut;
          if (!cardId || !sourceId) break;
          const selfZone = battlefieldKeys(updated)
            .find(k => (updated[k] || []).some(c => c.instanceId === cardId));
          const srcZone = [...battlefieldKeys(updated), ...graveyardKeys(updated)]
            .find(k => (updated[k] || []).some(c => c.instanceId === sourceId));
          if (!selfZone || !srcZone) break;
          const self = updated[selfZone].find(c => c.instanceId === cardId);
          const source = updated[srcZone].find(c => c.instanceId === sourceId);
          const temp = !!mut.untilEndOfTurn;
          // EDHREC cluster 332 — Sarkhan keeps its name and is legendary.
          const copied = applyCloneOnto(self, source, { untilEndOfTurn: temp, ...(mut.shape || {}) });
          if (!temp) {
            // A PERMANENT copy supersedes an until-end-of-turn one that was
            // sitting on the same object (CR 613.2: the later copy effect
            // wins, and it does not end when the earlier one does), so the
            // earlier copy's restore stamps go — left in place, cleanup would
            // strand the permanent as the card it was printed as.
            if (self.temporaryCopy) {
              TEMPORARY_COPY_PAIRS.forEach(([stamp]) => { delete copied[stamp]; });
              delete copied.temporaryCopy;
              delete copied.originalPower;
              delete copied.originalToughness;
              delete copied.originalTypeLine;
            } else if (self.originalTypeLine !== undefined) {
              // Crewed or animated until end of turn: the stamps now name the
              // COPY's printed values, so the animation wears off to what the
              // permanent has become rather than to what it was printed as.
              // (The animation's own type change is not re-applied over the
              // copy — a rules layering this engine does not model; noted,
              // not hidden.)
              copied.originalTypeLine = copied.typeLine;
              if (self.originalPower !== undefined) copied.originalPower = copied.power === undefined ? null : copied.power;
              if (self.originalToughness !== undefined) copied.originalToughness = copied.toughness === undefined ? null : copied.toughness;
            }
          }
          if (mut.keepOwnAbilityText) {
            copied.rulesText = [String(copied.rulesText || '').trim(), String(mut.keepOwnAbilityText).trim()]
              .filter(Boolean).join('\n');
          }
          // EDHREC cluster 533 — a token that becomes a copy is still a
          // token (Brudiclad), and its line says so as a minted copy's does.
          if (self.isToken && !/^token\b/i.test(String(copied.typeLine || ''))) copied.typeLine = `Token ${copied.typeLine || ''}`.trim();
          updated[selfZone] = updated[selfZone].map(c => c.instanceId === cardId ? copied : c);
          logs.push(`"${self.name}" becomes a copy of "${source.name}"${temp ? ' until end of turn' : ''}${mut.keepOwnAbilityText ? ', keeping its own ability' : ''}.`);
          break;
        }

        case 'LOCK_ACTIVATIONS': {
          if (!mut.cardId) break;
          let hitName = null;
          for (const zone of battlefieldKeys(updated)) {
            updated[zone] = (updated[zone] || []).map(c => {
              if (c.instanceId !== mut.cardId) return c;
              hitName = c.name;
              return { ...c, activationLocked: true };
            });
          }
          if (hitName) logs.push(`"${hitName}"'s activated abilities can't be activated this turn.`);
          break;
        }

        case 'DRAW_PER_COUNTER': {
          const who = mut.controller || controller;
          const name = mut.sourceName || resolvingCard?.name || 'This ability';
          const live = allOf(updated, 'Battlefield').find(c => c.instanceId === mut.cardId);
          const tally = live ? (normalizeCounters(live)[mut.counterType || '+1/+1'] || 0) : mut.lastKnown || 0;
          const n = tally * (mut.per ?? 1);
          logs.push(n > 0
            ? `"${name}": ${tally} ${mut.counterType} counter(s) — ${labelFor(who)} draws ${n}.`
            : `"${name}": no ${mut.counterType} counters, so ${labelFor(who)} draws nothing.`);
          if (n === 0) break;
          draw(who, n);
          break;
        }

        case 'DRAW_PER_DISCARDED_TYPES': {
          const who = mut.controller || controller;
          const name = mut.sourceName || resolvingCard?.name || 'This ability';
          const typeLines = [...(mut.priorDiscards || []), ...batchDiscards.map(c => c.typeLine || c.type || '')];
          if (updated.pendingDiscardRequest) {
            const req = updated.pendingDiscardRequest;
            updated.pendingDiscardRequest = {
              ...req,
              thenMutations: [...(req.thenMutations || []),
                { type: 'DRAW_PER_DISCARDED_TYPES', controller: who, sourceName: name, priorDiscards: typeLines }]
            };
            logs.push(`"${name}": ${labelFor(who)} will draw a card for each card type among the discarded cards once PLAYER has chosen.`);
            break;
          }
          const types = distinctCardTypes(typeLines);
          const pretty = types.map(t => t.charAt(0).toUpperCase() + t.slice(1)).join(', ');
          logs.push(types.length > 0
            ? `"${name}": ${types.length} card type${types.length === 1 ? '' : 's'} among the discarded cards (${pretty}) — ${labelFor(who)} draws ${types.length}.`
            : `"${name}": no cards were discarded, so ${labelFor(who)} draws nothing.`);
          if (types.length === 0) break;
          draw(who, types.length);
          break;
        }

        // EDHREC cluster 406 — a land's type for as long as a counter is on it
        // (Eluge's flood, Ultima's blight), read by computeStatics.
        case 'GRANT_COUNTER_TYPE': {
          const hit = findPermanent(updated, mut.cardId);
          if (!hit || !mut.counter || !mut.grant) break;
          const key = zoneKey(hit.seat, 'Battlefield');
          updated[key] = (updated[key] || []).map(c => c.instanceId === mut.cardId ? { ...c, counterTypeGrants: { ...(c.counterTypeGrants || {}), [mut.counter]: { ...mut.grant } } } : c);
          logs.push(mut.grant.blight ? `"${hit.card.name}" loses its land types and abilities for as long as it has a ${mut.counter} counter on it.`
            : `"${hit.card.name}" is ${/^[AEIOU]/.test(mut.grant.addType) ? 'an' : 'a'} ${mut.grant.addType} in addition to its other types for as long as it has a ${mut.counter} counter on it.`);
          break;
        }

        // EDHREC cluster 400 — Kroxa: a seat that didn't discard a nonland
        // card this way loses the life. Its discards are this list's (an
        // engine seat's pick, or a hand taken whole), else the human's picks,
        // which the discard completion hands back as `priorDiscards`.
        case 'LOSE_LIFE_UNLESS_DISCARDED': {
          const side = mut.seat;
          if (!side || !liveSeats(updated).includes(side)) break;
          const typeLines = Array.isArray(mut.priorDiscards) ? mut.priorDiscards : (batchDiscardsBySeat[side] || []).map(c => c.typeLine || c.type || '');
          const source = mut.sourceName ? ` ("${mut.sourceName}")` : '';
          if (typeLines.some(line => !/\bland\b/i.test(line))) { logs.push(`${labelFor(side)} discarded a nonland card — no life lost${source}.`); break; }
          logs.push(`${labelFor(side)} didn't discard a nonland card — loses ${mut.life} life${source}.`);
          updated = applyMutations({ ...updated, logHistory: logs.splice(0, logs.length) },
            [{ type: 'CHANGE_LIFE', target: side, amount: -mut.life }], controller, { ...ctx, resolvingCard: null });
          logs.push(...updated.logHistory);
          updated = { ...updated, logHistory: [] };
          break;
        }

        // 0.6.0 E7b — non-combat damage to a creature (Terror of the Peaks,
        // Flayer of the Hatebound). Damage MARKS (CR 120.3) and wears off at
        // end of turn; lethality is marked-total vs effective toughness, with
        // deathtouch making any amount lethal. Documented limit: COMBAT
        // damage computes its own lethality and does not mark, so a
        // non-combat hit and a combat hit in the same turn do not stack.
        case 'DAMAGE_CREATURE': {
          const targetInfo = battlefieldKeys(updated)
            .flatMap(k => (updated[k] || []).map(c => ({ c, k })))
            .find(x => x.c.instanceId === mut.cardId);
          if (!targetInfo || !(mut.amount > 0)) break;
          // EDHREC cluster 228 — "if a creature dealt damage this way would die
          // this turn, exile it instead": marked as it is dealt the damage.
          if (mut.exileIfDies && !targetInfo.c.exileIfDies) {
            targetInfo.c = { ...targetInfo.c, exileIfDies: true };
            updated[targetInfo.k] = updated[targetInfo.k].map(c => c.instanceId === mut.cardId ? targetInfo.c : c);
          }
          const { c: victim, k: vKey } = targetInfo;
          // 0.6.3 H7a — DAMAGE_CREATURE finds its victim by a bare instanceId
          // scan with no type check, and getStats returns toughness 0 for any
          // card with no printed P/T, so `marked >= tough` was `N >= 0` — ALWAYS
          // TRUE. One damage destroyed a planeswalker or an artifact outright:
          //   "Rip Apart" deals 1 damage to "Chandra, Torch of Defiance".
          //   "Chandra, Torch of Defiance" dies and moves to AI's Graveyard.
          //   "Sol Ring" dies and moves to AI's Graveyard.
          // Latent for as long as this mutation existed; 0.6.3 H7 made it
          // reachable by letting a damage atom aim at "target creature or
          // planeswalker". Damage to a non-creature permanent does nothing
          // here — a planeswalker loses loyalty (CR 306.8) and that path lives
          // in combat.js's walkerDamage, which this rung does not reach.
          // 0.6.4 J2 — CR 306.8: damage to a planeswalker removes that many
          // loyalty counters. H7a stopped this rung DESTROYING a walker, which
          // was the urgent half; this is the other half. The machinery already
          // existed and was simply out of reach — `damagePlaneswalker` was
          // called from exactly one place, `applyWalkerDamage` in Tabletop,
          // which only the combat damage step reaches. So a walker could be
          // hit by an attacker and not by Shivan Hellkite, for the same
          // damage, by the same rule.
          //
          // The mutation is still called DAMAGE_CREATURE. The name is now a
          // misnomer and is kept because renaming it would touch every emitter;
          // what matters is that ONE mutation answers "damage to a permanent"
          // and the permanent's type decides what that means, rather than every
          // caller having to know the type before it can aim. That is 0.6.3's
          // rule — ask the layer that owns the answer — applied here.
          //
          // Death at 0 is NOT done here: `sweepDeadPlaneswalkers` owns it as a
          // state-based action, the same as creature death, and runs at the
          // next SBA sweep.
          if (isPlaneswalker(victim)) {
            recordDamageHit({ source: mut.sourceCard, sourceSide: mut.sourceSide || controller,
              targetKind: 'permanent', target: victim, targetSide: parseZoneKey(vKey).seat, amount: mut.amount });
            updated[vKey] = updated[vKey].map(c =>
              c.instanceId === victim.instanceId ? damagePlaneswalker(c, mut.amount) : c);
            const left = loyaltyOf(updated[vKey].find(c => c.instanceId === victim.instanceId));
            logs.push(`"${mut.sourceName || 'An effect'}" deals ${mut.amount} damage to "${victim.name}" — it loses ${mut.amount} loyalty (${left} remaining).`);
            break;
          }
          // EDHREC cluster 544 — CR 310.6: damage to a battle removes that many
          // defense counters; the state-based actions raise a Siege's defeat.
          if (isBattle(victim)) {
            recordDamageHit({ source: mut.sourceCard, sourceSide: mut.sourceSide || controller,
              targetKind: 'permanent', target: victim, targetSide: parseZoneKey(vKey).seat, amount: mut.amount });
            updated[vKey] = updated[vKey].map(c => c.instanceId === victim.instanceId ? damageBattle(c, mut.amount) : c);
            const left = defenseOf(updated[vKey].find(c => c.instanceId === victim.instanceId));
            logs.push(`"${mut.sourceName || 'An effect'}" deals ${mut.amount} damage to "${victim.name}" — it loses ${Math.min(mut.amount, defenseOf(victim))} defense (${left} remaining).`);
            break;
          }
          if (!String(victim.typeLine || '').toLowerCase().includes('creature')) {
            logs.push(`"${mut.sourceName || 'An effect'}" deals ${mut.amount} damage to "${victim.name}" — it is not a creature, and this engine deals no damage to it.`);
            break;
          }
          const marked = (victim.damageMarked || 0) + mut.amount;
          const damageStatics = computeStatics(updated);
          recordDamageHit({ source: mut.sourceCard, sourceSide: mut.sourceSide || controller,
            targetKind: 'permanent', target: { ...victim,
              lifelink: hasKeywordWithStatics(victim, 'lifelink', damageStatics),
              deathtouch: hasKeywordWithStatics(victim, 'deathtouch', damageStatics) },
            targetPower: effectiveStats(updated, victim).power,
            targetSide: parseZoneKey(vKey).seat, amount: mut.amount });
          const deathtouch = !!mut.deathtouch || !!mut.sourceCard?.deathtouch;
          logs.push(`"${mut.sourceName || 'An effect'}" deals ${mut.amount} damage to "${victim.name}".`);
          if(mut.sourceCard?.infect || mut.sourceCard?.wither){
            const placed=replaceCounterAmount(updated,parseZoneKey(vKey).seat,victim,'-1/-1',mut.amount);
            updated[vKey]=updated[vKey].map(c=>c.instanceId===victim.instanceId?{...c,
              counters:{...normalizeCounters(c),'-1/-1':(normalizeCounters(c)['-1/-1']||0)+placed.amount},
              damageDeathtouch:!!(c.damageDeathtouch||deathtouch)}:c);
            logs.push(...placed.notes,`"${victim.name}" gets ${placed.amount} -1/-1 counter(s) from damage.`);
            break;
          }
          // CR 704.3 — nothing dies while an effect is still being carried out:
          // the damage is marked, and the state-based actions put everything
          // with lethal damage into the graveyard together once it is done, so
          // each of them sees the others die (CR 603.10a). Regeneration, umbra
          // armor and "exile it instead" are read there too.
          if (hasKeywordWithStatics(victim, 'indestructible', damageStatics) && (deathtouch || marked >= effectiveStats(updated, victim).toughness))
            logs.push(`"${victim.name}" is indestructible and survives.`);
          updated[vKey]=updated[vKey].map(c=>c.instanceId===victim.instanceId?{
            ...c,damageMarked:marked,damageDeathtouch:!!(victim.damageDeathtouch||deathtouch)
          }:c);
          break;
        }

        // 0.6.0 E5 — mill. Pure state, no decision: the top N cards are
        // public the moment they hit the graveyard, so the log names them.
        case 'MILL': {
          const side = asSeat(mut.controller || controller, 'ai');
          let n = Math.max(0, mut.amount ?? 1);
          // Deck D — Out of the Tombs: sized by the source's counters as they
          // stand NOW, after the sibling ADD_COUNTER (and Doubling Season)
          // landed; a source that already left reads its last known count.
          if (mut.amountFromCounters) {
            const { cardId, counterType, lastKnown = 0 } = mut.amountFromCounters;
            const live = allOf(updated, 'Battlefield').find(c => c.instanceId === cardId);
            n = Math.max(0, live ? (normalizeCounters(live)[counterType] || 0) : lastKnown);
          }
          // EDHREC cluster 160 — an opponent's Bruvac or Water Crystal.
          const millReplaced = replaceMillAmount(updated, side, n);
          n = millReplaced.amount;
          logs.push(...millReplaced.notes);
          const libKey = zoneKey(side, 'Library');
          const lib = updated[libKey] || [];
          const milled = lib.slice(0, n);
          if (milled.length === 0) {
            logs.push(`${labelFor(side)} mills nothing — the library is empty.`);
            break;
          }
          updated[libKey] = lib.slice(milled.length);
          // 0.7.19 — the turn this card was put into a graveyard FROM A LIBRARY.
          // Captain N'ghathrod's end step asks exactly that question and nothing
          // in this engine could answer it; stamped at the one applier every
          // mill goes through, so combat mill (`millDamagedPlayer`, which emits
          // this same mutation) is covered without a second writer.
          //
          // DECLARED LIMIT: a milled card that LEAVES the graveyard and returns
          // to it by another route inside the same turn still wears the stamp.
          // The turn ordinal bounds that to one turn, and the direction is a
          // slightly over-generous target list rather than a wrong zone move.
          // `freshOnEntry` scrubs it on the way to the battlefield, which is the
          // path that would otherwise make it permanent.
          const ord = turnOrdinal(updated);
          // To each card's OWNER's graveyard (CR 400.3), like every other move.
          milled.forEach(c => {
            const gKey = zoneKey(ownerOf(c, side), 'Graveyard');
            updated[gKey] = [...(updated[gKey] || []), { ...c, milledTurn: ord }];
          });
          logs.push(`${labelFor(side)} mills ${milled.length} card(s): ${milled.map(c => `"${c.name}"`).join(', ')}.`);
          updated = emitEvent({...updated,logHistory:logs.splice(0,logs.length)},
            {type:'milled',controller:side,payload:{milledCards:milled}},ctx).state;
          logs.push(...updated.logHistory);
          updated = {...updated,logHistory:[]};
          // "… and that player loses life equal to the total mana value of
          // those cards": the cards this mill took, once a scry before it is done.
          const lost = isSeatId(mut.manaValueLost?.seat) ? milled.reduce((sum, c) => sum + (Number(c.cmc) || 0), 0) : 0;
          if (lost > 0) {
            updated = applyMutations(updated, [{ type: 'CHANGE_LIFE', target: mut.manaValueLost.seat, amount: -lost }], controller,
              { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true });
            logs.push(...updated.logHistory);
            updated = { ...updated, logHistory: [] };
          }
          break;
        }

        // 0.6.0 E5 — compiled scry/surveil. A DECISION, so the player gets a
        // 0.6.0 E12a — exile the top N of a player's library and stamp a
        // CAST PERMISSION on each card. Exile is owner-keyed (CR 400.3),
        // so the cards land in the owner's exile while `castPermission.by`
        // records who may cast them — the two are routinely different
        // (Villainous Wealth exiles THEIR cards for YOU to cast).
        // EDHREC cluster 153 — "you skip your next two turns" (Eater of Days):
        // counted per seat, spent where a turn would begin (engine/phases.js).
        case 'SKIP_TURNS': {
          const seat = asSeat(mut.controller || controller, 'ai');
          const n = Math.max(0, Number(mut.amount) || 0);
          if (n === 0 || !atTable(updated, seat)) break;
          updated.turnSkips = { ...(updated.turnSkips || {}), [seat]: (Number(updated.turnSkips?.[seat]) || 0) + n };
          logs.push(`${labelFor(seat)} will skip their next ${n === 1 ? 'turn' : `${n} turns`}${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }
        case 'EXILE_TOP': {
          const from = asSeat(mut.from || controller, 'ai');
          const libKey = zoneKey(from, 'Library');
          const exKey = zoneKey(from, 'Exile');
          const lib = updated[libKey] || [];
          // EDHREC cluster 153 — the whole library (Leveler), face down when
          // printed (Inverter of Truth).
          const n = mut.all ? lib.length : Math.max(0, mut.amount ?? 0);
          if (n === 0 || lib.length === 0) {
            logs.push(`${labelFor(from)} exiles nothing${lib.length === 0 ? ' — the library is empty' : ''}.`);
            break;
          }
          const taken = lib.slice(0, n).map(c => ({ ...c, ...(mut.faceDown ? { faceDown: true } : {}), ...(mut.returnAtOwnEnd ? { exileReturnId: generateInstanceId('exile_return') } : {}),
            ...(mut.exiledWith ? { exiledWith: mut.exiledWith } : {}) }));
          if (mut.returnAtOwnEnd) updated.delayedDepartures = [...(updated.delayedDepartures || []), ...taken.map(c => ({
            action: 'handFromExile', ownEnd: true, controller: from, cardId: c.instanceId, exileReturnId: c.exileReturnId,
            sourceName: mut.sourceName || 'Delayed return', after: endStepKeyOf(updated, from)
          }))];
          updated[libKey] = lib.slice(taken.length);
          const permission = mut.castPermission
            ? { ...mut.castPermission, maxMv: mut.castPermission.maxMv ?? null }
            : null;
          // EDHREC cluster 310 — Unstable Amulet: the card it exiled before
          // may no longer be played once it exiles another.
          if (permission?.lapsesWithSource) for (const seat of seatsOf(updated)) {
            const key = zoneKey(seat, 'Exile');
            if ((updated[key] || []).some(c => c.castPermission?.lapsesWithSource === permission.lapsesWithSource)) {
              updated[key] = updated[key].map(c => { if (c.castPermission?.lapsesWithSource !== permission.lapsesWithSource) return c;
                const clean = { ...c }; delete clean.castPermission; logs.push(`"${c.name}" may no longer be played.`); return clean; });
            }
          }
          updated[exKey] = [
            ...(updated[exKey] || []),
            // 0.6.2 G1 — `includeLands` is the play/cast distinction. E12a's
            // shape says CAST (Villainous Wealth), so a land it exiles can
            // never be used and is left unstamped; the G1 shape mostly says
            // PLAY, which does cover playing a land. Defaulting to the old
            // behaviour keeps every E12a call site unchanged.
            ...taken.map(c => (permission &&
              // EDHREC cluster 129 — a card any of whose faces is within the cap.
              (permission.maxMv === null || withinManaValueCap(c, permission.maxMv)) &&
              (permission.includeLands || !(c.typeLine || '').toLowerCase().includes('land')))
              ? { ...c, castPermission: permission }
              : c)
          ];
          logs.push(mut.all
            ? `${labelFor(from)} exiles their library (${taken.length} card${taken.length === 1 ? '' : 's'})${mut.faceDown ? ' face down' : ''}.`
            : `${labelFor(from)} exiles ${taken.length} card(s) from the top of their library${mut.faceDown ? ' face down' : `: ${taken.map(c => `"${c.name}"`).join(', ')}`}.`);
          exiledFromZones.push(from);   // 0.7.6 V1 — batched, fired below
          if (permission) {
            const castable = updated[exKey].filter(c => c.castPermission === permission).map(c => c.name);
            // EDHREC cluster 532 — "pay life equal to its mana value rather
            // than paying its mana cost" (Nashi, Moon Sage's Scion) is not free.
            // … and a card exiled face down is never named (Gonti, Night Minister).
            logs.push(castable.length === 0 ? `Nothing exiled this way may be cast.`
              : mut.faceDown ? `${labelFor(permission.by)} may ${permission.includeLands ? 'play' : 'cast'} ${castable.length === 1 ? 'it' : 'them'} from exile.`
              : permission.lifeForMana ? `${labelFor(permission.by)} may play ${castable.map(n2 => `"${n2}"`).join(', ')} from exile, a spell for life equal to its mana value rather than its mana cost.`
              : `${labelFor(permission.by)} may cast ${castable.map(n2 => `"${n2}"`).join(', ')} from exile${permission.free ? ' without paying mana costs' : ''}.`);
          }
          break;
        }

        // 0.7.19 — Chaos Wand: dig down a library until a card of the named
        // types turns up, exile THAT one with a cast permission, and put
        // everything the dig passed over on the bottom in a random order.
        //
        // A mutation rather than a rung-internal walk because applyMutations is
        // the one state applier, and this moves cards between three zones.
        //
        // VISIBLE SIMPLIFICATION, logged: printed, every dug card is exiled and
        // the uncast ones go back afterwards. Here the passed-over cards go
        // straight to the bottom. The end state is identical unless something
        // watches cards being exiled from a library mid-resolution, and the
        // `exiledFromLibrary` event is emitted for the dig either way.
        case 'EXILE_UNTIL': {
          const from = asSeat(mut.from || controller, 'ai');
          const libKey = zoneKey(from, 'Library');
          const exKey = zoneKey(from, 'Exile');
          const lib = updated[libKey] || [];
          const wanted = (mut.matchTypes || []).map(t => String(t).toLowerCase());
          const isHit = (c) => wanted.some(t => String(c.typeLine || '').toLowerCase().includes(t));
          if (lib.length === 0) {
            logs.push(`${labelFor(from)} has no library to dig through — nothing is exiled.`);
            break;
          }
          let hitIndex = lib.findIndex(isHit);
          // No hit anywhere: the whole library is turned over and goes back to
          // the bottom in a random order. Printed, and it matters — a deck with
          // no instants or sorceries left is shuffled, not destroyed.
          const dug = hitIndex === -1 ? lib.slice() : lib.slice(0, hitIndex + 1);
          const rest = hitIndex === -1 ? [] : lib.slice(hitIndex + 1);
          const hit = hitIndex === -1 ? null : dug[dug.length - 1];
          const passed = hitIndex === -1 ? dug : dug.slice(0, -1);
          // EDHREC cluster 529 — "then shuffles the rest into their library"
          // (Wand of Wonder): the cards passed over go back and the library
          // is shuffled, where Chaos Wand bottoms them.
          updated[libKey] = mut.shuffleRest ? shuffle([...rest, ...passed]) : [...rest, ...shuffle(passed)];
          if (hit) {
            const permission = mut.castPermission
              ? { ...mut.castPermission, maxMv: mut.castPermission.maxMv ?? null }
              : null;
            updated[exKey] = [...(updated[exKey] || []),
              permission ? { ...hit, castPermission: permission } : hit];
            logs.push(`${labelFor(from)} exiles ${dug.length} card(s) from the top of their library and stops on "${hit.name}"; the other ${passed.length} ${mut.shuffleRest ? 'are shuffled into their library' : 'go to the bottom in a random order'}.`);
            if (permission) {
              logs.push(`${labelFor(permission.by)} may cast "${hit.name}" from exile${permission.free ? ' without paying its mana cost' : ''}.`);
            }
          } else {
            logs.push(`${labelFor(from)} turns over their whole library (${dug.length} card(s)) and finds nothing matching; all ${mut.shuffleRest ? 'are shuffled back into it' : 'go back on the bottom in a random order'}.`);
          }
          exiledFromZones.push(from);   // 0.7.6 V1 — batched, fired below
          break;
        }

        // 0.7.7 H2 — hideaway's payoff: stamp the free cast permission on the
        // ONE exiled card this permanent hid away. Keyed by the `hideawayOf`
        // tag W5 writes at exile time, and searched in BOTH exile zones
        // because exile is owner-keyed (CR 400.3) while the permission records
        // who may play it — a hidden card whose owner is the other player is
        // rare but not impossible, and inferring the zone from the controller
        // would silently find nothing.
        case 'GRANT_HIDEAWAY_CAST': {
          const side = asSeat(mut.controller || controller, 'ai');
          const permission = {
            by: side,
            maxMv: null,
            free: mut.free !== false,
            includeLands: true,   // "PLAY the exiled card" covers playing a land
            sourceName: mut.sourceName || 'Hideaway',
            expiresAfterTurn: mut.expiresAfterTurn
          };
          let stamped = null;
          // EDHREC cluster 239 — "play ONE of them" (Evercoat Ursine, which
          // hides two): every card this permanent hid, one play between them
          // (castableFromExile reads `oneOf`).
          const group = mut.oneOf ? hiddenCardsOf(updated, mut.sourceId) : null;
          if (group?.length) {
            const ids = new Set(group.map(c => c.instanceId));
            seatsOf(updated).map(s => zoneKey(s, 'Exile')).forEach(exKey => {
              if ((updated[exKey] || []).some(c => ids.has(c.instanceId)))
                updated[exKey] = updated[exKey].map(c => ids.has(c.instanceId) ? { ...c, castPermission: { ...permission, oneOf: [...ids] } } : c);
            });
            stamped = group.at(-1);
          }
          if (!group) seatsOf(updated).map(s => zoneKey(s, 'Exile')).forEach(exKey => {
            if (stamped) return;
            // 0.7.7 review — the LAST match, not the first. `instanceId` is
            // stable across zone changes (that stability is why W2's scrub has
            // to exist), so a hideaway permanent that leaves and re-enters
            // tags a SECOND exiled card with the same sourceId. The permission
            // belongs to the card this object hid away most recently; taking
            // the first match would hand it the one the previous object hid.
            const hits = (updated[exKey] || []).filter(c => c.hideawayOf === mut.sourceId);
            const hit = hits[hits.length - 1];
            if (!hit) return;
            stamped = hit;
            updated[exKey] = updated[exKey].map(c =>
              c.instanceId === hit.instanceId ? { ...c, castPermission: permission } : c);
          });
          // EDHREC cluster 239 — a face-down card is not named until it is played.
          logs.push(stamped
            ? `${labelFor(side)} may play ${group?.length > 1 ? `one of the cards "${mut.sourceName}" hid away` : stamped.faceDown ? `the card "${mut.sourceName}" hid away` : `"${stamped.name}"`} from exile${permission.free ? ' without paying its mana cost' : ''} this turn.`
            : `"${mut.sourceName || 'Hideaway'}" has no card hidden away to play.`);
          break;
        }

        // EDHREC cluster 239 — Watcher for Tomorrow: "put the exiled card into
        // its owner's hand". The card this object hid most recently; the move
        // is private (the table never saw the card), so the log names no card.
        case 'HIDEAWAY_TO_HAND': {
          const hit = hiddenCardsOf(updated, mut.sourceId).at(-1);
          if (!hit) { logs.push(`"${mut.sourceName || 'Hideaway'}" has no card hidden away.`); break; }
          const owner = asSeat(hit.owner || mut.controller || controller, 'ai');
          const exKey = seatsOf(updated).map(s => zoneKey(s, 'Exile')).find(k => (updated[k] || []).some(c => c.instanceId === hit.instanceId));
          const card = { ...hit };
          delete card.faceDown; delete card.hideawayOf; delete card.hiddenBy; delete card.castPermission;
          updated[exKey] = updated[exKey].filter(c => c.instanceId !== hit.instanceId);
          updated[zoneKey(owner, 'Hand')] = [...(updated[zoneKey(owner, 'Hand')] || []), card];
          logs.push(`${labelFor(owner)} puts the card "${mut.sourceName || 'Hideaway'}" hid away into their hand.`);
          break;
        }

        // 0.6.0 E10a review — put a typed card from hand onto the
        // battlefield, resolved against the LIVE hand at apply time: the
        // pre-draw riding the same option list may have just drawn the
        // card being put (a rung-time precompute deployed against a hand
        // that no longer existed). AI policy: the biggest matching card.
        case 'PUT_FROM_HAND': {
          const side = asSeat(mut.controller || controller, 'ai');
          const handKey = zoneKey(side, 'Hand');
          const hand = updated[handKey] || [];
          const types = (mut.types || []).map(t => String(t).toLowerCase());
          const legal = types.length ? hand.filter(c => putTypeMatches(c, types)) : hand;
          if (legal.length === 0) {
            logs.push(`${labelFor(side)} has nothing matching to put onto the battlefield.`);
            break;
          }
          // EDHREC cluster 59 — a NAMED card (the put rung's pick, the human's
          // or the policy's) and the riders the entry stamps (haste, the
          // end-step departure); the villainous choice keeps its policy pick.
          const pick = mut.cardId ? legal.find(c => c.instanceId === mut.cardId) :
            mut.entrySources?legal.find(c=>c.instanceId===mut.entrySources[0]?.cardId):
            [...legal].sort((a, b) => (b.cmc || 0) - (a.cmc || 0))[0];
          if(!pick)break;
          const prep=preflightMutationEntries(updated,[{card:pick,controller:side,origin:entryOriginOf(updated,pick,handKey)}],mut,controller,ctx);
          if(prep.pending){updated=prep.state;break;}
          if(!prep.ready.length){logs.push(`[Aura] "${pick.name}" stays in hand — it cannot enter attached.`);break;}
          updated[handKey] = hand.filter(c => c.instanceId !== pick.instanceId);
          const currentLogs = logs.splice(0, logs.length);
          updated = enterBattlefield({ ...updated, logHistory: currentLogs }, prep.ready[0].card, side, ctx,
            { ...prep.ready[0].overrides,...(mut.tapped ? { tapped: true } : {}), summoningSickness: true,
              ...(mut.putRiders ? { putRiders: mut.putRiders } : {}) });
          logs.push(...updated.logHistory);
          updated.logHistory = [];
          logs.push(`"${pick.name}" enters the Battlefield under ${labelFor(side)}'s control.`);
          break;
        }

        // 0.6.0 E9b — reveal the top card and route it by TYPE: Coiling
        // Oracle (land → battlefield, else → hand) and Chaos Warp's
        // post-tuck reveal (permanent → battlefield, else stays on top).
        // Deterministic once revealed — no decision, either side, inline.
        // A battlefield entry goes through enterBattlefield, so landfall,
        // ETB triggers and land-entry rules all fire.
        case 'REVEAL_TOP_ROUTE': {
          const side = asSeat(mut.controller || controller, 'ai');
          const libKey = zoneKey(side, 'Library');
          const lib = updated[libKey] || [];
          if (lib.length === 0) {
            logs.push(`${labelFor(side)} reveals nothing — the library is empty.`);
            break;
          }
          const top = lib[0];
          // EDHREC cluster 352 — the answer to "may it go to the bottom?"
          // (Lurking Predators): the card asked about, if it is still on top.
          if (mut.accepted !== undefined) {
            if (top.instanceId !== mut.revealedId) break;
            // EDHREC cluster 414 — or into the graveyard (Nylea, Keen-Eyed).
            if (mut.accepted && mut.otherTo === 'mayGraveyard') { updated[libKey] = lib.slice(1); updated[zoneKey(side, 'Graveyard')] = [...(updated[zoneKey(side, 'Graveyard')] || []), top]; logs.push(`"${top.name}" goes to ${labelFor(side)}'s graveyard.`); }
            else if (mut.accepted) { updated[libKey] = [...lib.slice(1), top]; logs.push(`"${top.name}" goes to the bottom of ${labelFor(side)}'s library.`); }
            else logs.push(`"${top.name}" stays on top of the library.`);
            break;
          }
          const tl = (top.typeLine || '').toLowerCase();
          const isMatch = mut.match === 'permanent'
            ? ['creature', 'artifact', 'enchantment', 'planeswalker', 'land', 'battle'].some(t => tl.includes(t))
            : tl.includes(mut.match || 'land');
          if (isMatch && mut.matchTo === 'battlefield') {
            const prep=preflightMutationEntries(updated,[{card:top,controller:side,origin:entryOriginOf(updated,top,libKey)}],mut,controller,ctx);
            if(prep.pending){updated=prep.state;break;}
            logs.push(`${labelFor(side)} reveals "${top.name}" from the top of the library.`);
            if(!prep.ready.length){logs.push(`"${top.name}" stays on top of the library — it cannot enter attached.`);break;}
            updated[libKey] = lib.slice(1);
            const currentLogs = logs.splice(0, logs.length);
            updated = enterBattlefield({ ...updated, logHistory: currentLogs }, prep.ready[0].card, side, ctx,
              {...prep.ready[0].overrides,summoningSickness: true,...(mut.tapped?{tapped:true}:{})});
            logs.push(...updated.logHistory);
            updated.logHistory = [];
            logs.push(`"${top.name}" enters the Battlefield under ${labelFor(side)}'s control.`);
          } else if (isMatch && mut.matchTo === 'hand') {
            // EDHREC cluster 414 — Nylea, Keen-Eyed's creature card into the hand.
            logs.push(`${labelFor(side)} reveals "${top.name}" from the top of the library.`);
            updated[libKey] = lib.slice(1);
            updated[zoneKey(side, 'Hand')] = [...(updated[zoneKey(side, 'Hand')] || []), top];
            logs.push(`"${top.name}" goes to ${labelFor(side)}'s hand.`);
          } else if (!isMatch && mut.otherTo === 'draw') {
            // EDHREC cluster 414 — Thrasios, Triton Hero: "Otherwise, draw a card" draws the revealed card.
            logs.push(`${labelFor(side)} reveals "${top.name}" from the top of the library.`);
            const currentLogs = logs.splice(0, logs.length);
            updated = applyMutations({ ...updated, logHistory: currentLogs }, [{ type: 'DRAW_CARDS', controller: side, amount: 1 }], side, { ...ctx, resolvingCard: null });
            logs.push(...updated.logHistory);
            updated.logHistory = [];
          } else if (!isMatch && mut.otherTo === 'hand') {
            logs.push(`${labelFor(side)} reveals "${top.name}" from the top of the library.`);
            const handKey = zoneKey(side, 'Hand');
            updated[libKey] = lib.slice(1);
            updated[handKey] = [...(updated[handKey] || []), top];
            logs.push(`"${top.name}" goes to ${labelFor(side)}'s hand.`);
          } else if (!isMatch && (mut.otherTo === 'mayBottom' || mut.otherTo === 'mayGraveyard')) {
            logs.push(`${labelFor(side)} reveals "${top.name}" from the top of the library.`);
            const name = mut.sourceName || resolvingCard?.name || 'Reveal';
            const toYard = mut.otherTo === 'mayGraveyard';
            if (seatIsHuman(updated, side) && !updated.pendingCardPick && !updated.pendingResolutionChoice && !updated.pendingAsEntersChoice) {
              updated.pendingResolutionChoice = { type: 'resolutionChoice', kind: 'options', controller: side, who: side, audience: side, sourceCardName: name,
                choiceLabel: toYard ? 'Graveyard?' : 'Bottom?', choiceNote: toYard ? `"${name}": you may put "${top.name}" into your graveyard.` : `"${name}": you may put "${top.name}" on the bottom of your library.`,
                labels: toYard ? ['Put it into your graveyard', 'Leave it on top'] : ['Put it on the bottom', 'Leave it on top'],
                min: 1, max: 1, resumeKey: 'acceptOffer', remainingSeats: [], answers: [],
                payload: { controller: side, mutation: { ...mut, revealedId: top.instanceId }, continuations: [], previousStack: state.stack || [], sourceName: name } };
              break;
            }
            // An engine seat clears it out of the way of the next reveal.
            if (toYard) { updated[libKey] = lib.slice(1); updated[zoneKey(side, 'Graveyard')] = [...(updated[zoneKey(side, 'Graveyard')] || []), top]; logs.push(`"${top.name}" goes to ${labelFor(side)}'s graveyard.`); }
            else { updated[libKey] = [...lib.slice(1), top]; logs.push(`"${top.name}" goes to the bottom of ${labelFor(side)}'s library.`); }
          } else {
            logs.push(`${labelFor(side)} reveals "${top.name}" from the top of the library.`);
            logs.push(`"${top.name}" stays on top of the library.`);
          }
          break;
        }

        // 0.7.19 — Bag of Tricks: "Reveal cards from the top of your library
        // until you reveal a creature card with mana value equal to the result.
        // Put that card onto the battlefield and the rest on the bottom of your
        // library in a random order."
        //
        // Deterministic end to end — no decision, so it is a mutation rather
        // than a rung request. The MANA VALUE comes off the die and rides here;
        // nothing in this case knows or cares that a die produced it.
        //
        // NO HIT IS A REAL OUTCOME. A d8 that rolls 7 against a library with no
        // 7-drop reveals the whole library and bottoms it, and the log says so:
        // a silent nothing here would be indistinguishable from the mutation
        // never having run.
        case 'REVEAL_CREATURE_TYPES': {
          const side = mut.controller || controller;
          const libKey = zoneKey(side, 'Library');
          const library = updated[libKey] || [];
          const amount = Math.max(0, mut.amount || 0);
          const found = [], revealed = [];
          for (const card of library) {
            if(mut.entryRevealedIds){
              if(mut.entryRevealedIds.includes(card.instanceId))revealed.push(card);
              if(mut.entrySelectedIds.includes(card.instanceId))found.push(card);
            }else{
              if (found.length >= amount) break;
              revealed.push(card);
              if (creatureCardHasType(card, mut.creatureTypes || [],computeStatics(updated))) found.push(card);
            }
          }
          const selected = new Set(found.map(c => c.instanceId));
          const rest = revealed.filter(c => !selected.has(c.instanceId));
          let entering=found,entryOverrides={summoningSickness:true};
          if(mut.to==='battlefield'){
            const prep=preflightMutationEntries(updated,found.map(card=>({card,controller:side,origin:entryOriginOf(updated,card,libKey)})),
              {...mut,entryRevealedIds:mut.entryRevealedIds||revealed.map(c=>c.instanceId),
                entrySelectedIds:mut.entrySelectedIds||found.map(c=>c.instanceId)},controller,ctx);
            if(prep.pending){updated=prep.state;break;}
            entering=prep.ready.map(entry=>entry.card);
            entryOverrides={...entryOverrides,auraAttachments:prep.mutation.auraAttachments,
              asEntersAnswers:prep.mutation.asEntersAnswers,eligibleHosts:prep.mutation.entryEligibleHosts,
              preparedEntries:prep.ready.map(entry=>({...entry,overrides:{...entry.overrides,summoningSickness:true}}))};
            for(const entry of prep.blocked)logs.push(`[Aura] "${entry.card.name}" stays in the library — it cannot enter attached.`);
          }
          const leaving = new Set(entering.map(c=>c.instanceId)),bottomIds=new Set(rest.map(c=>c.instanceId));
          const remaining = library.filter(c=>!leaving.has(c.instanceId)&&!bottomIds.has(c.instanceId));
          logs.push(`${labelFor(side)} reveals ${revealed.length ? revealed.map(c => `"${c.name}"`).join(', ') : 'no cards'}.`);
          updated[libKey] = [...remaining, ...rest];
          if (mut.to === 'battlefield') {
            const currentLogs = logs.splice(0, logs.length);
            updated = enterBattlefieldBatch({...updated, logHistory:currentLogs}, entering, side, ctx, entryOverrides);
            logs.push(...updated.logHistory);
            updated = {...updated, logHistory:[]};
          } else {
            for (const card of found) {
              const key = zoneKey(ownerOf(card, side), 'Hand');
              updated[key] = [...(updated[key] || []), card];
              logs.push(`"${card.name}" goes to ${labelFor(ownerOf(card, side))}'s hand.`);
            }
          }
          if (mut.shuffleLibrary) {
            updated[libKey] = shuffle(updated[libKey]);
            logs.push(`${labelFor(side)} shuffles their library.`);
          } else {
            const liveLibrary=updated[libKey]||[];
            updated[libKey] = [...liveLibrary.filter(c=>!bottomIds.has(c.instanceId)),
              ...shuffle(liveLibrary.filter(c=>bottomIds.has(c.instanceId)))];
            logs.push(`${rest.length} revealed card(s) go to the bottom in a random order.`);
          }
          break;
        }

        // EDHREC cluster 151 — Old Stickfingers: reveal from the top until N
        // cards of a type are revealed (or the library runs out); those go to
        // the graveyard, the rest of the REVEALED cards to the bottom in a
        // random order (the unseen cards keep theirs).
        case 'REVEAL_UNTIL_COUNT': {
          const side = asSeat(mut.controller || controller, 'ai');
          const libKey = zoneKey(side, 'Library');
          const lib = updated[libKey] || [];
          const want = Math.max(0, parseInt(mut.amount, 10) || 0);
          const type = String(mut.matchType || 'creature').toLowerCase();
          const isHit = c => String(c.typeLine || '').toLowerCase().split(/[\s—–-]+/).includes(type);
          if (want === 0 || lib.length === 0) { logs.push(`${labelFor(side)} reveals nothing.`); break; }
          let hits = 0, cut = lib.length;
          for (let i = 0; i < lib.length; i++) { if (isHit(lib[i]) && ++hits === want) { cut = i + 1; break; } }
          const revealed = lib.slice(0, cut);
          const matched = revealed.filter(isHit), rest = shuffle(revealed.filter(c => !isHit(c)));
          logs.push(`${labelFor(side)} reveals ${revealed.map(c => `"${c.name}"`).join(', ')}${hits < want ? ` — only ${hits} ${type} card${hits === 1 ? '' : 's'} in the whole library` : ''}.`);
          // The matched cards move as cards do (a library-to-graveyard
          // watcher sees them); then the rest go under what was never seen.
          if (matched.length) {
            const moved = applyMutations({ ...updated, logHistory: logs.splice(0) },
              matched.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard' })), side, { ...ctx, resolvingCard: null });
            updated = { ...moved, logHistory: [] };
            logs.push(...moved.logHistory);
          }
          const restIds = new Set(rest.map(c => c.instanceId));
          updated[libKey] = [...(updated[libKey] || []).filter(c => !restIds.has(c.instanceId)), ...rest];
          if (rest.length) logs.push(`The other ${rest.length} revealed card${rest.length === 1 ? '' : 's'} go${rest.length === 1 ? 'es' : ''} to the bottom of ${labelFor(side)}'s library in a random order.`);
          break;
        }
        case 'REVEAL_UNTIL_MV': {
          const side = asSeat(mut.controller || controller, 'ai');
          const libKey = zoneKey(side, 'Library');
          const lib = updated[libKey] || [];
          if (lib.length === 0) {
            logs.push(`${labelFor(side)} reveals nothing — the library is empty.`);
            break;
          }
          const want = Math.max(0, parseInt(mut.cmc, 10) || 0);
          const type = String(mut.matchType || 'creature').toLowerCase();
          const hitIndex = mut.entrySources?lib.findIndex(c=>c.instanceId===mut.entrySources[0]?.cardId):lib.findIndex(c =>
            String(c.typeLine || '').toLowerCase().includes(type) && (Number(c.cmc) || 0) === want);
          if(mut.entrySources&&hitIndex<0)break;
          const revealed = mut.entryRevealedIds?lib.filter(c=>mut.entryRevealedIds.includes(c.instanceId)):
            hitIndex === -1 ? lib : lib.slice(0, hitIndex + 1);
          if (hitIndex === -1) {
            logs.push(`${labelFor(side)} reveals ${revealed.map(c => `"${c.name}"`).join(', ')}.`);
            updated[libKey] = shuffle(lib);
            logs.push(`No ${type} card with mana value ${want} — the whole library is revealed and shuffled back in a random order.`);
            break;
          }
          const hit = lib[hitIndex];
          const prep=preflightMutationEntries(updated,[{card:hit,controller:side,origin:entryOriginOf(updated,hit,libKey)}],
            {...mut,entryRevealedIds:mut.entryRevealedIds||revealed.map(c=>c.instanceId)},controller,ctx);
          if(prep.pending){updated=prep.state;break;}
          logs.push(`${labelFor(side)} reveals ${revealed.map(c => `"${c.name}"`).join(', ')}.`);
          // The rest is everything else revealed plus everything still unseen;
          // only the REVEALED leftovers are randomised (CR: the cards you never
          // looked at keep their order, and shuffling them would quietly
          // destroy a scry or an Oracle of Mul Daya set-up).
          const bottomed = shuffle(revealed.filter(c=>c.instanceId!==hit.instanceId));
          const bottomIds=new Set(bottomed.map(c=>c.instanceId));
          updated[libKey] = [...lib.filter(c=>!bottomIds.has(c.instanceId)&&(!prep.ready.length||c.instanceId!==hit.instanceId)), ...bottomed];
          if(prep.ready.length){
            const currentLogs = logs.splice(0, logs.length);
            updated = enterBattlefield({ ...updated, logHistory: currentLogs }, prep.ready[0].card, side, ctx,
              {...prep.ready[0].overrides,summoningSickness: true});
            logs.push(...updated.logHistory);
            updated.logHistory = [];
          }
          logs.push(prep.ready.length?`"${hit.name}" enters the Battlefield under ${labelFor(side)}'s control.`:
            `[Aura] "${hit.name}" stays in the library — it cannot enter attached.`);
          if (bottomed.length > 0) {
            logs.push(`${bottomed.length} revealed card(s) go to the bottom of ${labelFor(side)}'s library in a random order.`);
          }
          break;
        }

        // 0.7.19 — "you rolled one or more dice" as a MUTATION.
        //
        // The event itself is old (0.6.2 G3, events.js `diceRolled`); what is
        // new is that a roll may now happen inside a rung that hands a REQUEST
        // back to the UI, and the state a request-returning rung computes is
        // discarded by design — only the request survives. So the emission has
        // to travel with the request, and the only channel a request has for
        // "do this to the game" is a mutation list.
        //
        // Routed through emitEvent exactly like the etb/landfall/draw arms
        // above, so Barbarian Class's level-2 trigger and Vrondiss see a
        // request-served roll and a directly-served roll identically.
        case 'DICE_ROLLED': {
          const side = mut.controller || controller;
          const currentLogs = logs.splice(0, logs.length);
          updated = emitEvent({ ...updated, logHistory: currentLogs },
            { type: 'diceRolled', controller: side }, ctx).state;
          logs.push(...updated.logHistory);
          updated = { ...updated, logHistory: [] };
          break;
        }

        // pending request on state (the DISCARD precedent: this applier must
        // not choose for them); the AI resolves per card with the policy the
        // scry lands already use — keep a land on top while short, otherwise
        // bottom (scry) / bin (surveil).
        // 0.6.5 K3 — a Class gains a level. CR 716.2c is enforced at ACTIVATION
        // (canLevelUp), so by the time this runs the step is legal; this only
        // has to be monotonic, because a level is never lost and an out-of-order
        // mutation must not walk one backwards.
        case 'GRANT_PERMANENT_ABILITIES': {
          const hit=findPermanent(updated,mut.cardId);
          if(!hit||hit.card.phasedOut||(hit.card.enteredAt??null)!==mut.sourceEnteredAt)break;
          const timestamp=nextEffectTimestamp(updated),statics=computeStatics(updated),source=hit.card;
          updated={...updated,entryOrdinal:timestamp,[zoneKey(hit.seat,'Battlefield')]:updated[zoneKey(hit.seat,'Battlefield')].map(c=>c!==source?c:
            {...c,permanentActivatedAbilities:[...(c.permanentActivatedAbilities||[]),...mut.abilities.map((ability,index)=>({ability,index,timestamp,
              donorName:c.name,controller:hit.seat,afterAbilityLossIds:statics.get(c.instanceId)?.abilityLossSources||[]}))]})};
          logs.push(`"${source.name}" gains ${mut.abilities.length} activated ability(s).`);
          break;
        }
        // EDHREC cluster 380 — "this creature becomes prepared" (engine/prepare.js):
        // the same object only, once until its copy is cast.
        case 'BECOME_PREPARED': {
          const hit=findPermanent(updated,mut.cardId);
          if(!hit||hit.card.phasedOut||('sourceEnteredAt' in mut&&(hit.card.enteredAt??null)!==mut.sourceEnteredAt))break;
          if(!isPrepareCard(hit.card)){logs.push(`"${hit.card.name}" has no spell to prepare.`);break;}
          if(hit.card.prepared){logs.push(`"${hit.card.name}" is already prepared.`);break;}
          const key=zoneKey(hit.seat,'Battlefield');
          updated={...updated,[key]:updated[key].map(c=>c.instanceId!==hit.card.instanceId?c:{...c,prepared:true,preparedSerial:(c.preparedSerial||0)+1})};
          logs.push(`"${hit.card.name}" becomes prepared: ${labelFor(hit.seat)} may cast a copy of "${hit.card.cardFaces[1].name}".`);
          break;
        }
        case 'LEVEL_UP': {
          const leveled=[];
          battlefieldKeys(updated).forEach(key => {
            updated[key] = (updated[key] || []).map(c => {
              if (c.instanceId !== mut.cardId) return c;
              if('sourceEnteredAt' in mut&&(c.enteredAt??null)!==mut.sourceEnteredAt)return c;
              const now = Math.max(classLevelOf(c), mut.to || 1);
              if (now === classLevelOf(c)) return c;
              logs.push(`"${c.name}" is now level ${now}.`);
              const card={...c,classLevel:now};leveled.push({card,controller:parseZoneKey(key).seat});return card;
            });
          });
          for(const entry of leveled){
            updated=emitEvent({...updated,logHistory:logs.splice(0,logs.length)},
              {type:'classLevel',controller:entry.controller,subject:entry.card,payload:{level:entry.card.classLevel}},ctx).state;
            logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          }
          break;
        }

        // EDHREC cluster 249 — one explore (engine/explore.js): the reveal,
        // the land to the hand or the +1/+1 counter, the nonland card's choice
        // (a human is asked as a surveil 1 is), then the `explored` event.
        // EDHREC cluster 250 — bolster (engine/bolster.js): the least-toughness
        // creature its controller controls gets the counters. A tie is the
        // controller's: a human is asked, and the rest of the batch parks on
        // the answer; none, nothing happens.
        // EDHREC cluster 291 — populate (CR 701.30): a copy of a creature token
        // its controller controls. A human with several is asked which (the
        // 'populate' resumer below); an engine seat copies its biggest, the
        // newest of a tie. Riders stamped on the POPULATE ("The token created
        // this way gains haste", "Sacrifice it at the beginning of the next end
        // step") ride the copy.
        // EDHREC cluster 533 — Court of Vantress: "If you're the monarch, you
        // may create a token that's a copy of it. If you're not the monarch,
        // you may have this enchantment become a copy of it, except it has
        // this ability." Asked as it resolves: the monarch is offered the
        // token; any other controller the copy the Court itself becomes, for
        // good, keeping the ability that made it (CR 707.9b). A human answers
        // yes or no (the 'acceptOffer' resumer). An engine seat takes the
        // token, and becomes a copy of a permanent that costs more than what
        // its Court is now — never an Aura, which would fall off, and never a
        // copy the legend rule would cost it.
        case 'MONARCH_COPY_OFFER': {
          const seat=asSeat(mut.controller||controller,'ai'),name=mut.sourceName||resolvingCard?.name||'The ability';
          if(!liveSeats(updated).includes(seat))break;
          const hit=findPermanent(updated,mut.targetId),target=hit&&!hit.card.phasedOut?hit.card:null;
          if(!target){logs.push(`"${name}": the chosen permanent is gone — nothing is copied.`);break;}
          const monarch=updated.monarch===seat,self=findPermanent(updated,mut.sourceId);
          const court=self&&self.seat===seat&&!self.card.phasedOut&&(self.card.enteredAt??null)===(mut.sourceEnteredAt??null)?self.card:null;
          if(!monarch&&!court){logs.push(`"${name}" has left the battlefield — nothing becomes a copy of "${target.name}".`);break;}
          if(mut.accepted===undefined&&seatIsHuman(updated,seat)&&!updated.pendingCardPick&&!updated.pendingResolutionChoice&&!updated.pendingAsEntersChoice){
            updated.pendingResolutionChoice={type:'resolutionChoice',kind:'options',controller:seat,who:seat,audience:seat,sourceCardName:name,
              choiceLabel:monarch?'Create the token?':'Become a copy?',
              choiceNote:monarch?`"${name}": you are the monarch — you may create a token that's a copy of "${target.name}".`
                :`"${name}": you are not the monarch — you may have it become a copy of "${target.name}", except it has this ability.`,
              labels:[monarch?`Create a token copy of ${target.name}`:`Become a copy of ${target.name}`,'Decline'],min:1,max:1,resumeKey:'acceptOffer',remainingSeats:[],answers:[],
              payload:{controller:seat,mutation:{...mut,controller:seat},continuations:[],previousStack:state.stack||[],sourceName:name}};
            logs.push(`"${name}": ${labelFor(seat)} may ${monarch?'create a token that\'s a copy of':'have it become a copy of'} "${target.name}".`);
            break;
          }
          const ownLegend=hit.seat===seat&&/\blegendary\b/i.test(String(target.typeLine||''));
          const take=mut.accepted??(monarch?!ownLegend:!ownLegend&&!/\bAura\b/.test(String(target.typeLine||'').split('—')[1]||'')&&(Number(target.cmc)||0)>(Number(court.cmc)||0));
          if(!take){logs.push(`"${name}": ${labelFor(seat)} declines to copy "${target.name}".`);break;}
          const copy=monarch?tokenCopySpec(target,{controller:seat,amount:1})
            :{type:'BECOME_COPY',cardId:court.instanceId,sourceId:target.instanceId,untilEndOfTurn:false,keepOwnAbilityText:mut.abilityText||null};
          if(!copy)break;
          if(monarch)logs.push(`"${name}": ${labelFor(seat)} is the monarch and creates a token that's a copy of "${target.name}".`);
          updated=applyMutations({...updated,logHistory:logs.splice(0)},[copy],seat,{...ctx,resolvingCard:null});
          logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          break;
        }
        // EDHREC cluster 533 — Yenna, Redtooth Regent: what follows "if the
        // token is an Aura" happens only once the token the mutation before
        // this made is on the battlefield — a new token of that name its
        // controller did not have before (an Aura with nothing to enchant is
        // not created, CR 303.4g). Parked with the rest of the batch while a
        // human chooses what the Aura enchants.
        case 'IF_NEW_TOKEN': {
          const seat=asSeat(mut.controller||controller,'ai'),known=new Set(mut.knownIds||[]);
          const made=(updated[zoneKey(seat,'Battlefield')]||[]).some(c=>c.isToken&&c.name===mut.name&&!known.has(c.instanceId));
          if(!made){logs.push(`"${mut.sourceName||'The ability'}": no "${mut.name}" token was created — nothing more happens.`);break;}
          updated=applyMutations({...updated,logHistory:logs.splice(0)},mut.then||[],seat,{...ctx,resolvingCard:null});
          logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          break;
        }
        // EDHREC cluster 533 — Twilight Diviner: "create a token that's a
        // copy of one of them" — the named permanents, each as it is now or,
        // gone from the battlefield, as the card it is wherever it went (its
        // last known values). One candidate is copied; of several a human
        // chooses (the 'tokenCopyOfOne' resumer) and an engine seat copies
        // the biggest, the costliest of a tie.
        case 'TOKEN_COPY_OF_ONE': {
          const seat=asSeat(mut.controller||controller,'ai'),name=mut.sourceName||resolvingCard?.name||'The ability';
          if(!liveSeats(updated).includes(seat))break;
          const elsewhere=id=>['Graveyard','Exile','Hand'].flatMap(zone=>allOf(updated,zone)).find(c=>c.instanceId===id)||null;
          const cands=(mut.candidateIds||[]).map(id=>{const live=findPermanent(updated,id)?.card;return live&&!live.phasedOut?live:elsewhere(id);}).filter(Boolean);
          if(!cands.length){logs.push(`"${name}": none of those creatures can be found — no token is created.`);break;}
          let pick=mut.chosenId?cands.find(c=>c.instanceId===mut.chosenId)||null:null;
          if(!pick&&cands.length>1&&seatIsHuman(updated,seat)&&!updated.pendingCardPick&&!updated.pendingResolutionChoice&&!updated.pendingAsEntersChoice){
            updated.pendingResolutionChoice={type:'resolutionChoice',kind:'cards',controller:seat,who:seat,audience:seat,sourceCardName:name,
              cards:cands,selectableIds:cands.map(c=>c.instanceId),min:1,max:1,choiceLabel:'Copy which?',resumeKey:'tokenCopyOfOne',remainingSeats:[],answers:[],
              prompt:`"${name}": choose one of them — you create a token that's a copy of it.`,
              payload:{controller:seat,mutation:{...mut,controller:seat},candidateIds:cands.map(c=>c.instanceId),continuations:[],previousStack:state.stack||[],sourceName:name}};
            logs.push(`"${name}": ${labelFor(seat)} chooses which creature to copy.`);
            break;
          }
          if(!pick){const size=c=>(Number(c.power)||0)+(Number(c.toughness)||0);
            pick=[...cands].sort((a,b)=>size(b)-size(a)||(Number(b.cmc)||0)-(Number(a.cmc)||0))[0];}
          const spec=tokenCopySpec(pick,{controller:seat,amount:1});
          if(!spec)break;
          logs.push(`"${name}": ${labelFor(seat)} creates a token that's a copy of "${pick.name}".`);
          updated=applyMutations({...updated,logHistory:logs.splice(0)},[spec],seat,{...ctx,resolvingCard:null});
          logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          break;
        }
        // EDHREC cluster 533 — Brudiclad, Telchor Engineer: "you may choose
        // a token you control. If you do, each other token you control
        // becomes a copy of that token." Chosen as this resolves, among the
        // tokens the seat controls now (the one made a moment ago included):
        // a human is asked (the 'tokensBecomeCopy' resumer, none declines); an
        // engine seat takes `tokenLikenessPick`'s. Every other token takes the
        // chosen one's copiable values at once (CR 707.2) and for good,
        // keeping its counters, damage and tapped state.
        case 'TOKENS_BECOME_COPY': {
          const seat=asSeat(mut.controller||controller,'ai'),name=mut.sourceName||resolvingCard?.name||'The ability';
          if(!liveSeats(updated).includes(seat))break;
          const tokens=(updated[zoneKey(seat,'Battlefield')]||[]).filter(c=>c.isToken&&!c.phasedOut);
          if(tokens.length<2){logs.push(`"${name}": ${labelFor(seat)} controls ${tokens.length?'one token':'no token'} — no other token becomes a copy.`);break;}
          let pick=typeof mut.chosenId==='string'?tokens.find(c=>c.instanceId===mut.chosenId&&(c.enteredAt??null)===(mut.chosenEnteredAt??c.enteredAt??null))||undefined:mut.chosenId;
          if(pick===undefined&&seatIsHuman(updated,seat)&&!updated.pendingCardPick&&!updated.pendingResolutionChoice&&!updated.pendingAsEntersChoice){
            updated.pendingResolutionChoice={type:'resolutionChoice',kind:'cards',controller:seat,who:seat,audience:seat,sourceCardName:name,
              cards:tokens,selectableIds:tokens.map(c=>c.instanceId),min:0,max:1,choiceLabel:'Choose a token',resumeKey:'tokensBecomeCopy',remainingSeats:[],answers:[],
              prompt:`"${name}": you may choose a token you control — each other token you control becomes a copy of it. Choose none to leave them as they are.`,
              payload:{controller:seat,mutation:{...mut,controller:seat},candidateIds:tokens.map(c=>c.instanceId),
                candidateEnteredAt:Object.fromEntries(tokens.map(c=>[c.instanceId,c.enteredAt??null])),continuations:[],previousStack:state.stack||[],sourceName:name}};
            logs.push(`"${name}": ${labelFor(seat)} may choose a token.`);
            break;
          }
          if(pick===undefined)pick=tokenLikenessPick(updated,tokens);
          if(!pick){logs.push(`"${name}": ${labelFor(seat)} chooses no token.`);break;}
          const others=tokens.filter(c=>c.instanceId!==pick.instanceId);
          logs.push(`"${name}": ${labelFor(seat)} chooses "${pick.name}" — each other token ${labelFor(seat)} controls becomes a copy of it.`);
          updated=applyMutations({...updated,logHistory:logs.splice(0)},others.map(c=>({type:'BECOME_COPY',cardId:c.instanceId,sourceId:pick.instanceId})),seat,{...ctx,resolvingCard:null});
          logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          break;
        }
        case 'POPULATE': {
          const seat=asSeat(mut.controller||controller,'ai'),name=mut.sourceName||resolvingCard?.name||'Populate';
          if(!liveSeats(updated).includes(seat))break;
          const statics=computeStatics(updated);
          const cands=(updated[zoneKey(seat,'Battlefield')]||[]).filter(c=>c.isToken&&!c.phasedOut&&/\bcreature\b/i.test(effectiveTypeLine(c,statics)));
          if(!cands.length){logs.push(`[Populate] "${name}": ${labelFor(seat)} controls no creature token to copy.`);break;}
          let pick=mut.chosenId?cands.find(c=>c.instanceId===mut.chosenId)||null:null;
          if(!pick&&cands.length>1&&seatIsHuman(updated,seat)&&!updated.pendingCardPick&&!updated.pendingResolutionChoice&&!updated.pendingAsEntersChoice){
            const riders=Object.fromEntries(['grantedKeywords','temporaryKeywords','permanentKeywords','atNextEndStep'].filter(k=>mut[k]!==undefined).map(k=>[k,mut[k]]));
            updated.pendingResolutionChoice={type:'resolutionChoice',kind:'cards',controller:seat,who:seat,audience:seat,sourceCardName:name,
              cards:cands,min:1,max:1,choiceLabel:'Populate',resumeKey:'populate',remainingSeats:[],answers:[],
              prompt:'Populate: choose a creature token you control to copy.',
              payload:{controller:seat,riders,candidateIds:cands.map(c=>c.instanceId),candidateEnteredAt:Object.fromEntries(cands.map(c=>[c.instanceId,c.enteredAt??null])),
                continuations:[],previousStack:state.stack||[],sourceName:name}};
            logs.push(`[Populate] "${name}": ${labelFor(seat)} chooses which creature token to copy.`);
            break;
          }
          if(!pick){const size=c=>{const s=effectiveStats(updated,c);return (Number(s.power)||0)+(Number(s.toughness)||0);};
            pick=[...cands].sort((a,b)=>size(b)-size(a)||(b.enteredAt??0)-(a.enteredAt??0))[0];}
          const spec=tokenCopySpec(pick,{controller:seat,amount:1});
          if(!spec)break;
          for(const k of ['grantedKeywords','temporaryKeywords','permanentKeywords','atNextEndStep'])if(mut[k]!==undefined)spec[k]=mut[k];
          logs.push(`[Populate] "${name}": ${labelFor(seat)} creates a token that's a copy of "${pick.name}".`);
          updated=applyMutations({...updated,logHistory:logs.splice(0)},[spec],seat,{...ctx,resolvingCard:null});
          logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          break;
        }
        case 'BOLSTER': {
          const seat=asSeat(mut.controller||controller,'ai'),amount=Math.max(0,Math.floor(Number(mut.amount)||0));
          const name=mut.sourceName||resolvingCard?.name||'Bolster';
          if(!amount||!liveSeats(updated).includes(seat))break;
          const among=Array.isArray(mut.among)?mut.among.map(String):null,kind=mut.counterType||'+1/+1',said=among?.join(' ');
          const cands=bolsterCandidates(updated,seat,among);
          if(!cands.length){logs.push(among?`"${name}": ${labelFor(seat)} controls no ${said}.`:`[Bolster] "${name}": ${labelFor(seat)} controls no creature to bolster.`);break;}
          let pick=mut.chosenId?cands.find(c=>c.instanceId===mut.chosenId)||null:null;
          const counters=amount===1?`${/^[aeiou]/i.test(kind)?'an':'a'} ${kind} counter`:`${amount} ${kind} counters`;
          if(!pick&&cands.length>1&&seatIsHuman(updated,seat)&&!updated.pendingCardPick&&!updated.pendingResolutionChoice&&!updated.pendingAsEntersChoice){
            updated.pendingResolutionChoice={type:'resolutionChoice',kind:'cards',controller:seat,who:seat,audience:seat,sourceCardName:name,
              cards:cands,min:1,max:1,choiceLabel:among?'Choose':'Bolster',resumeKey:'bolster',remainingSeats:[],answers:[],
              prompt:among?`Choose a ${said} you control to put ${counters} on.`:`Bolster ${amount}: choose one of your creatures with the least toughness to put ${counters} on.`,
              payload:{controller:seat,amount,...(among?{among,counterType:kind}:{}),candidateIds:cands.map(c=>c.instanceId),candidateEnteredAt:Object.fromEntries(cands.map(c=>[c.instanceId,c.enteredAt??null])),
                continuations:[],previousStack:state.stack||[],sourceName:name}};
            logs.push(among?`"${name}": ${labelFor(seat)} chooses a ${said}.`:`[Bolster] "${name}": ${labelFor(seat)} chooses which of their least-toughness creatures to bolster.`);
            break;
          }
          pick=pick||bestBolsterTarget(updated,cands);
          logs.push(among?`"${name}": "${pick.name}" gets ${counters}.`:`[Bolster] "${name}": ${labelFor(seat)} bolsters ${amount} — "${pick.name}" gets ${counters}.`);
          updated=applyMutations({...updated,logHistory:logs.splice(0)},[{type:'ADD_COUNTER',cardId:pick.instanceId,counterType:kind,amount}],seat,
            {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true});
          logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          break;
        }
        // EDHREC cluster 256 — clash (engine/clash.js): both top cards revealed,
        // the controller wins with the higher mana value, each player keeps or
        // bottoms their card (a human is asked; the rest of the batch waits),
        // and `lastClash` is what "If you win" reads.
        case 'CLASH': {
          const me=asSeat(mut.controller||controller,'ai'),name=mut.sourceName||resolvingCard?.name||'Clash';
          if(!liveSeats(updated).includes(me))break;
          const foe=clashOpponentOf(updated,me,mut.opponent||null);
          if(!foe){updated.lastClash={controller:me,won:false};logs.push(`[Clash] "${name}": ${labelFor(me)} has no opponent to clash with.`);break;}
          const mine=(updated[zoneKey(me,'Library')]||[])[0]||null,theirs=(updated[zoneKey(foe,'Library')]||[])[0]||null;
          const won=!!mine&&clashValueOf(mine)>clashValueOf(theirs);
          const shown=c=>c?`"${c.name}" (mana value ${clashValueOf(c)})`:'nothing';
          logs.push(`[Clash] "${name}": ${labelFor(me)} clashes with ${labelFor(foe)} — ${labelFor(me)} reveals ${shown(mine)}, ${labelFor(foe)} reveals ${shown(theirs)}. ${won?`${labelFor(me)} wins the clash.`:`${labelFor(me)} doesn't win.`}`);
          updated.lastClash={controller:me,opponent:foe,won,turn:turnOrdinal(updated)};
          const revealed=[[me,mine],[foe,theirs]].filter(([,c])=>c);
          for(const [seat,c] of revealed.filter(([s])=>!seatIsHuman(updated,s))){
            const key=zoneKey(seat,'Library');
            if(clashKeepsOnTop(updated,seat,c)){logs.push(`[Clash] ${labelFor(seat)} keeps "${c.name}" on top of their library.`);continue;}
            updated[key]=[...(updated[key]||[]).filter(x=>x.instanceId!==c.instanceId),c];
            logs.push(`[Clash] ${labelFor(seat)} puts "${c.name}" on the bottom of their library.`);
          }
          if(won){
            const fired=emitEvent({...updated,logHistory:logs.splice(0)},{type:'clashWon',controller:me,subject:null},{...ctx,deferTriggerAnnouncement:true});
            logs.push(...fired.state.logHistory);updated={...fired.state,logHistory:[]};
          }
          const ask=revealed.find(([s])=>seatIsHuman(updated,s));
          if(ask&&!updated.pendingResolutionChoice&&!updated.pendingCardPick&&!updated.pendingAsEntersChoice){
            const [seat,c]=ask;
            updated.pendingResolutionChoice={type:'resolutionChoice',kind:'options',controller:seat,who:seat,audience:seat,sourceCardName:name,
              choiceLabel:'Clash',choiceNote:`Clash: keep "${c.name}" on top of your library, or put it on the bottom?`,
              labels:['Keep it on top','Put it on the bottom'],min:1,max:1,resumeKey:'clash',remainingSeats:[],answers:[],
              payload:{seat,cardId:c.instanceId,continuations:[],previousStack:state.stack||[],sourceName:name}};
          }
          break;
        }
        // EDHREC cluster 287 — coin flips (engine/coins.js): flipped through
        // every Krark's Thumb and logged first; `lastCoinFlip` is what "If you
        // win the flip" and "for each flip you won" read, and each won flip is
        // a `coinFlipWon` event. A coin that only comes up heads wins nothing.
        case 'COIN_FLIP': {
          const me=asSeat(mut.controller||controller,'ai'),name=mut.sourceName||resolvingCard?.name||'Coin flip';
          // No flip, no result: neither branch reads an older one.
          if(!liveSeats(updated).includes(me)){delete updated.lastCoinFlip;break;}
          const result=performFlips(updated,me,{count:mut.count??1,untilLose:!!mut.untilLose});
          logs.push(flipLogLine(result,{controller:me,label:name,untilLose:!!mut.untilLose,heads:!!mut.heads}));
          updated.lastCoinFlip={controller:me,won:result.won,wins:result.wins,losses:result.losses,turn:turnOrdinal(updated)};
          if(!mut.heads)for(let i=0;i<result.wins;i+=1){
            const fired=emitEvent({...updated,logHistory:logs.splice(0)},{type:'coinFlipWon',controller:me,subject:null},{...ctx,deferTriggerAnnouncement:true});
            logs.push(...fired.state.logHistory);updated={...fired.state,logHistory:[]};
          }
          break;
        }
        // EDHREC cluster 298 — "Whenever one or more creatures you control deal
        // combat damage to one or more players this turn, you become the
        // monarch" (Forth Eorlingas!): the delayed trigger, for this turn.
        case 'COMBAT_MONARCH_THIS_TURN': {
          const seat=asSeat(mut.controller||controller,'ai');
          if(!liveSeats(updated).includes(seat))break;
          updated.combatMonarchThisTurn={...(updated.combatMonarchThisTurn||{}),[seat]:{turn:turnOrdinal(updated),sourceName:mut.sourceName||null}};
          logs.push(`[Monarch] This turn, combat damage to a player by ${labelFor(seat)}'s creatures makes ${labelFor(seat)} the monarch.`);
          break;
        }
        // EDHREC cluster 297 — the rad counters' trigger resolving: mill as many
        // cards as the player has rad counters (now), then for each nonland
        // card milled, 1 life and a rad counter.
        case 'RAD_MILL': {
          const seat=asSeat(mut.controller||controller,'ai'),rad=radCountersOf(updated,seat);
          if(!rad||!liveSeats(updated).includes(seat)){logs.push(`[Rad] ${labelFor(seat)} has no rad counters.`);break;}
          const libKey=zoneKey(seat,'Library'),library=updated[libKey]||[];
          updated=applyMutations({...updated,logHistory:logs.splice(0)},[{type:'MILL',controller:seat,amount:rad}],seat,{...ctx,resolvingCard:null});
          logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          const milled=library.slice(0,library.length-(updated[libKey]||[]).length);
          const nonland=milled.filter(c=>!/\bland\b/i.test(c.typeLine||'')).length;
          logs.push(`[Rad] ${labelFor(seat)} mills ${milled.length} for ${rad} rad counter(s): ${nonland} nonland — ${nonland} life and ${nonland} rad counter(s) lost.`);
          if(nonland>0){
            const counters=playerCountersOf(updated,seat),left=Math.max(0,(counters.rad||0)-nonland);
            const rest={...counters};delete rest.rad;
            updated.playerCounters={...(updated.playerCounters||{}),[seat]:left>0?{...rest,rad:left}:rest};
            updated=applyMutations({...updated,logHistory:logs.splice(0)},[{type:'CHANGE_LIFE',target:seat,amount:-nonland}],seat,{...ctx,resolvingCard:null});
            logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          }
          break;
        }
        // EDHREC cluster 294 — "When you do, …" (CR 603.12): the gate above was
        // done, so its reflexive ability triggers, with the gate's source and
        // controller; it goes on the stack with the triggers this resolution
        // caused, and its targets are announced there. A sacrificed creature
        // rides along for "that creature's power".
        case 'STACK_REFLEXIVE': {
          const seat=asSeat(mut.controller||controller,'ai'),source=mut.sourceCard||resolvingCard?.originalCard||resolvingCard;
          if(!source||!mut.ability||!liveSeats(updated).includes(seat))break;
          // EDHREC cluster 296 — an intervening "if" is checked as it triggers,
          // after the instruction before it ("if it has four or more quest counters").
          if(mut.ability.interveningIf&&!interveningConditionHolds(mut.ability,{state:updated,controller:seat,sourceCard:source})){
            logs.push(`[Trigger] "${source.name}": its reflexive ability does not trigger — its condition is false.`);break;}
          updated.stack=[...(updated.stack||[]),reflexiveStackItem(source,seat,mut.ability,mut.costPaid?{costPaid:mut.costPaid}:{},
            Number.isFinite(mut.paid)?{paid:mut.paid}:null,mut.subject||source)];
          logs.push(`[Trigger] "${source.name}": its reflexive ability goes on the stack.`);
          break;
        }
        // EDHREC cluster 287 — "return that spell to its owner's hand" (Krark,
        // the Thumbless's lost flip): the spell leaves the stack for its
        // owner's hand, as a countered one leaves for the graveyard; a copy
        // ceases to exist.
        // EDHREC cluster 346 — Communal Brewing: a creature spell still on
        // the stack will enter with more counters (its cast entry reads them).
        case 'STAMP_STACK_ENTRY_COUNTERS': {
          const target=(updated.stack||[]).find(s=>s.instanceId===mut.stackItemId||s.card?.instanceId===mut.stackItemId);
          if(!target||target.isAbility||target.isTrigger||target.card?.isAbility||target.card?.isTrigger){logs.push('The spell was no longer on the stack.');break;}
          const amount=Math.max(0,Number(mut.amount)||0);
          if(!amount)break;
          updated.stack=(updated.stack||[]).map(s=>s.instanceId!==target.instanceId?s:{...s,card:{...s.card,
            nextCastCounters:{...(s.card.nextCastCounters||{}),[mut.counterType]:(Number(s.card.nextCastCounters?.[mut.counterType])||0)+amount}}});
          logs.push(`${mut.sourceName?`"${mut.sourceName}": `:''}"${target.card?.name}" will enter with ${amount} additional ${mut.counterType} counter${amount===1?'':'s'}.`);
          break;
        }
        case 'RETURN_STACK_ITEM_TO_HAND': {
          const target=(updated.stack||[]).find(s=>s.instanceId===mut.stackItemId||s.card?.instanceId===mut.stackItemId);
          if(!target){logs.push('The spell was no longer on the stack.');break;}
          updated=rememberCopiedStackItem(updated,target);
          updated.stack=(updated.stack||[]).filter(item=>item.instanceId!==target.instanceId);
          const card=target.card;
          const isCard=card&&!target.isAbility&&!target.isTrigger&&!target.isCopy&&!card.isAbility&&!card.isTrigger&&!card.isCopy;
          if(isCard){
            const owner=ownerOf(card,target.controller);
            if(!isEliminated(updated,owner)){const hand=zoneKey(owner,'Hand'),back=pastCommandZone([restoreCastFace(endBestow(card))],'hand',target.controller);
              updated[hand]=[...(updated[hand]||[]),...back];if(!back.length)break;}
            logs.push(`"${card.name}" leaves the stack and returns to its owner's hand.`);
          }else logs.push(`"${card?.name||'The copy'}" leaves the stack and ceases to exist.`);
          break;
        }
        // EDHREC cluster 256 — "return <this spell> to its owner's hand" (a
        // clash's win): the resolving spell's disposal reads the mark.
        case 'RETURN_RESOLVING_SPELL_TO_HAND':
          if(mut.cardId)updated.returnSpellToHand=mut.cardId;
          break;
        case 'EXPLORE': {
          const side=asSeat(mut.controller||controller,'ai'),libKey=zoneKey(side,'Library');
          const top=(updated[libKey]||[])[0]||null;
          const hit=mut.cardId?findPermanent(updated,mut.cardId):null;
          const explorer=hit&&!hit.card.phasedOut?hit.card:null;
          const who=explorer?.name||mut.explorerName||'The creature',source=mut.sourceName||resolvingCard?.name||'Explore';
          const land=!!top&&/\bland\b/i.test(top.typeLine||'');
          logs.push(top?`[Explore] "${who}" explores: ${labelFor(side)} reveals "${top.name}"${land?' and puts it into their hand':''}.`
            :`[Explore] "${who}" explores: ${labelFor(side)}'s library is empty.`);
          const step=land?[{type:'MOVE_CARD',cardId:top.instanceId,to:'hand',controller:side}]
            :explorer?[{type:'ADD_COUNTER',cardId:explorer.instanceId,counterType:'+1/+1',amount:1}]:[];
          if(step.length){
            updated=applyMutations({...updated,logHistory:logs.splice(0)},step,side,{...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true});
            logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          }
          if(top&&!land){
            const data={...lookData(updated,side,'surveil',1,source),label:'Explore'};
            if(seatIsHuman(updated,side))updated=lookChoice(updated,data);
            else{updated=commitLookOrder({...updated,logHistory:logs.splice(0)},exploreAiOrder(updated,data));logs.push(...updated.logHistory);updated={...updated,logHistory:[]};}
          }
          const explored=emitEvent({...updated,logHistory:[]},{type:'explored',controller:side,subject:explorer,payload:{land}},ctx).state;
          logs.push(...explored.logHistory);updated={...explored,logHistory:updated.logHistory};
          break;
        }
        case 'LOOK_TOP': {
          const side=asSeat(mut.controller||controller,'ai'),amount=Math.max(0,Math.floor(mut.amount??1));
          if(!amount)break;
          const data=lookData(updated,side,mut.mode,amount,mut.sourceName||resolvingCard?.name||'Effect');
          if(!data.lookedIds.length)break;
          if(seatIsHuman(updated,side))updated=lookChoice(updated,data);
          else {
            updated=commitLookOrder({...updated,logHistory:logs.splice(0)},aiLookOrder(updated,data));
            // EDHREC cluster 378 — the scry or surveil happened (Matoya).
            updated=emitEvent(updated,{type:'lookedTop',controller:side,payload:{mode:data.mode}},{...ctx,deferTriggerAnnouncement:true}).state;
            logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          }
          break;
        }
        // EDHREC cluster 134 — look at or reveal the top cards and pick
        // (libraryDig.js). A human parks on each choice the dig asks; an
        // engine seat decides by policy and finishes here.
        case 'LIBRARY_DIG': {
          const side=asSeat(mut.controller||controller,'ai'),spec=mut.spec;
          if(!validDigSpec(spec))break;
          // EDHREC cluster 549 — the library may be an opponent's (spec.from): they reveal, the controller takes.
          const libSeat=spec.from||side,sourceName=mut.sourceName||resolvingCard?.name||'Effect',libKey=zoneKey(libSeat,'Library');
          if(spec.from&&(spec.from===side||!liveSeats(updated).includes(spec.from)))break;
          const lookedIds=digLookedIds(updated,side,spec);
          if(!lookedIds.length){logs.push(`${labelFor(libSeat)} has no cards in their library ("${sourceName}").`);break;}
          const looked=lookedIds.map(id=>(updated[libKey]||[]).find(c=>c.instanceId===id));
          // EDHREC cluster 543 — a dig that exiles its cards says so (Tezzeret, Master of the Bridge).
          logs.push(spec.rest.to==='exile'?`${labelFor(side)} exiles ${looked.map(c=>`"${c.name}"`).join(', ')} from the top of their library ("${sourceName}").`:
            spec.reveal==='all'?`${labelFor(libSeat)} reveals ${looked.map(c=>`"${c.name}"`).join(', ')} ("${sourceName}").`:
            `${labelFor(side)} looks at the top ${looked.length} card${looked.length===1?'':'s'} of their library ("${sourceName}").`);
          const data=nextDigStage(updated,{controller:side,sourceName,spec,lookedIds,picks:[],restOrder:null,stage:null,continuations:[],previousStack:updated.stack||[],
            // EDHREC cluster 540 — what follows an Equipment the dig puts onto the battlefield.
            ...(mut.attach?{attach:mut.attach}:{})});
          const human=seatIsHuman(updated,side);
          if(human&&data.stage!=='finish'){updated={...updated,pendingResolutionChoice:digRequest(updated,data)};break;}
          updated=finishDig({...updated,logHistory:logs.splice(0)},{type:'FINISH_DIG',data:human?data:digPolicy(updated,data)},controller,ctx);
          logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          break;
        }
        // EDHREC cluster 540 — one of several Equipment onto a creature
        // (Zack Fair's hand-off): a human is asked which, the rest of the
        // effect parked behind the answer (engine/attachMoves.js).
        case 'ATTACH_ONE_OF': {
          const side=asSeat(mut.controller||controller,'ai'),before={...updated,logHistory:logs.splice(0)};
          updated=mut.foundId?attachDugEquipment(before,{controller:side,attach:{must:true},sourceName:mut.sourceName,previousStack:before.stack},[mut.foundId],ctx):attachOneOf(before,mut,side,ctx);
          logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          break;
        }
        case 'FINISH_DIG': {
          updated=finishDig({...updated,logHistory:logs.splice(0)},mut,controller,ctx);
          logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          break;
        }
        case 'FINISH_LOOK': {
          updated=commitLookOrder({...updated,logHistory:logs.splice(0)},mut.data);
          // EDHREC cluster 378 — a human's scry or surveil (not an explore's look).
          if(mut.data?.label!=='Explore'&&['scry','surveil'].includes(mut.data?.mode))
            updated=emitEvent(updated,{type:'lookedTop',controller:asSeat(mut.data.controller,'ai'),payload:{mode:mut.data.mode}},{...ctx,deferTriggerAnnouncement:true}).state;
          logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          break;
        }

        // 0.3.4 V2 — ritual mana. Dark Ritual and friends add mana from a
        // RESOLVING SPELL rather than by tapping a source, which is a path the
        // engine had no verb for at all: every drop of mana until now came
        // through getManaProduction and the tap flow.
        //
        // The pool is emptied as phases change (gameEngine.progressPhase), so
        // this needs no expiry of its own.
        case 'ADD_TEMPORARY_MANA_BONUS': {
          if(!['island','swamp','forest','mountain','plains','land','permanent'].includes(mut.subject)||
            !Object.keys(mut.bonus||{}).length||Object.entries(mut.bonus).some(([c,n])=>!['W','U','B','R','G','C'].includes(c)||!Number.isSafeInteger(n)||n<=0))break;
          updated={...updated,temporaryManaBonuses:[...(updated.temporaryManaBonuses||[]).filter(b=>b.untilTurn===turnOrdinal(updated)),
            {subject:mut.subject,bonus:mut.bonus,untilTurn:turnOrdinal(updated),sourceName:mut.sourceName}]};
          logs.push(`${mut.sourceName||'Mana effect'} adds extra mana when any player's ${mut.subject} is tapped for mana this turn.`);
          break;
        }
        case 'ADD_MANA': {
          const { controller: manaController, mana } = mut;
          const side = asSeat(manaController || controller, 'ai');
          const poolKey = zoneKey(side, 'ManaPool');
          const pool = { ...(updated[poolKey] || {}) };
          const added = [];
          Object.entries(mana || {}).forEach(([color, amount]) => {
            const n = Math.max(0, parseInt(amount, 10) || 0);
            if (n === 0) return;
            pool[color] = (pool[color] || 0) + n;
            added.push(`${n}×{${color}}`);
          });
          if (added.length === 0) break;
          if(mut.restriction || mut.spellHaste || mut.spentRider || mut.retainThroughTurn!==undefined || mut.untilEndOfCombat) pool.lots=[...(pool.lots||[]),{
            id:generateInstanceId('mana'),mana:{...mana}, ...(mut.spellHaste ? { spellHaste: true } : {}),
            // EDHREC cluster 274 — the spent-mana rider rides the floating lot.
            ...(mut.spentRider ? { spentRider: mut.spentRider, riderSource: mut.riderSource || null } : {}),
            ...(mut.restriction?{restriction:mut.restriction}:{}),
            // EDHREC cluster 217 — firebending: kept by the combat step boundaries.
            ...(mut.untilEndOfCombat?{untilEndOfCombat:true}:{}),
            ...(mut.retainThroughTurn!==undefined?{retainThroughTurn:mut.retainThroughTurn}:{})
          }];
          updated[poolKey] = pool;
          logs.push(`${labelFor(side)} adds ${added.join(', ')} to their mana pool.`);
          break;
        }

        // EDHREC cluster 353 — Hellkite Courser: "you may put a commander you
        // own from the command zone onto the battlefield. It gains haste.
        // Return it to the command zone at the beginning of the next end
        // step." A human picks which (or none; the 'commanderPut' resumer);
        // an engine seat puts its costliest. The put riders give the haste
        // and the end-step return (resolution.js, the 'commandZone' record).
        case 'PUT_COMMANDER_ONTO_BATTLEFIELD': {
          const who = asSeat(mut.controller || controller, 'ai'), czKey = zoneKey(who, 'CommandZone');
          const name = mut.sourceName || resolvingCard?.name || 'Commander';
          const present = commandersInZone(updated[czKey]).map(e => e.commander);
          if (!present.length) { logs.push(`"${name}": ${labelFor(who)} has no commander in the command zone.`); break; }
          if (mut.declined) { logs.push(`"${name}": ${labelFor(who)} leaves their commander in the command zone.`); break; }
          let pick = mut.chosenId ? present.find(c => c.instanceId === mut.chosenId) : null;
          if (!pick && seatIsHuman(updated, who) && !updated.pendingCardPick && !updated.pendingResolutionChoice && !updated.pendingAsEntersChoice) {
            updated.pendingResolutionChoice = { type: 'resolutionChoice', kind: 'options', controller: who, who, audience: who, sourceCardName: name,
              choiceLabel: 'Commander?', choiceNote: `"${name}": you may put a commander from the command zone onto the battlefield until the next end step.`,
              labels: [...present.map(c => `Put "${c.name}" onto the battlefield`), 'Leave it in the command zone'], min: 1, max: 1, resumeKey: 'commanderPut', remainingSeats: [], answers: [],
              payload: { controller: who, mutation: { ...mut }, ids: present.map(c => c.instanceId), continuations: [], previousStack: state.stack || [], sourceName: name } };
            break;
          }
          if (!pick) pick = present.reduce((best, c) => ((Number(c.cmc) || 0) > (Number(best.cmc) || 0) ? c : best));
          updated[czKey] = updateCommander(updated[czKey], pick, { inZone: false });
          logs.push(`"${name}": ${labelFor(who)} puts "${pick.name}" onto the battlefield from the command zone.`);
          const withLogs = { ...updated, logHistory: logs.splice(0, logs.length) };
          updated = enterBattlefield(withLogs, { ...pick, owner: pick.owner || who, isCommander: true }, who, ctx,
            { summoningSickness: true, putRiders: { haste: !!mut.haste, ...(mut.returnAtEndStep ? { departure: 'commandZone' } : {}), sourceName: name } });
          logs.push(...(updated.logHistory || []));
          updated = { ...updated, logHistory: [] };
          break;
        }
        // EDHREC cluster 543 — Tevesh Szat, Doom of Fools' −10: "Put all
        // commanders from the command zone onto the battlefield under your
        // control." Every live player's, this player's own included; each
        // stays its owner's card and is still that player's commander.
        case 'PUT_ALL_COMMANDERS': {
          const who = asSeat(mut.controller || controller, 'ai'), name = mut.sourceName || resolvingCard?.name || 'Effect';
          const waiting = liveSeats(updated).flatMap(seat => commandersInZone(updated[zoneKey(seat, 'CommandZone')]).map(e => ({ seat, commander: e.commander })));
          if (!waiting.length) { logs.push(`"${name}": no commander is in a command zone.`); break; }
          for (const { seat, commander } of waiting) {
            updated[zoneKey(seat, 'CommandZone')] = updateCommander(updated[zoneKey(seat, 'CommandZone')], commander, { inZone: false });
            logs.push(`"${name}": ${labelFor(who)} puts "${commander.name}" onto the battlefield from ${seat === who ? 'their' : `${labelFor(seat)}'s`} command zone.`);
            const withLogs = { ...updated, logHistory: logs.splice(0, logs.length) };
            updated = enterBattlefield(withLogs, { ...commander, owner: commander.owner || seat, isCommander: true }, who, ctx, { summoningSickness: true });
            logs.push(...(updated.logHistory || []));
            updated = { ...updated, logHistory: [] };
          }
          break;
        }
        // EDHREC cluster 352 — Ichormoon Gauntlet: "choose a counter on target
        // permanent. Put an additional counter of that kind on that permanent."
        // One kind is no choice; of several, a human picks (the 'counterKind'
        // resumer) and an engine seat takes the best for whoever controls it.
        case 'ADD_COUNTER_OF_KIND': {
          const who = asSeat(mut.controller || controller, 'ai'), hit = findPermanent(updated, mut.cardId);
          const name = mut.sourceName || resolvingCard?.name || 'Counter';
          if (!hit || hit.card.phasedOut) break;
          const counters = normalizeCounters(hit.card), kinds = Object.keys(counters);
          if (!kinds.length) { logs.push(`"${name}": "${hit.card.name}" has no counters on it.`); break; }
          let kind = kinds.includes(mut.chosenKind) ? mut.chosenKind : kinds.length === 1 ? kinds[0] : null;
          if (!kind && seatIsHuman(updated, who) && !updated.pendingCardPick && !updated.pendingResolutionChoice && !updated.pendingAsEntersChoice) {
            updated.pendingResolutionChoice = { type: 'resolutionChoice', kind: 'options', controller: who, who, audience: who, sourceCardName: name,
              choiceLabel: 'Which counter?', choiceNote: `"${name}": put another counter of one kind on "${hit.card.name}".`,
              labels: kinds.map(k => `${k} (${counters[k]})`), min: 1, max: 1, resumeKey: 'counterKind', remainingSeats: [], answers: [],
              payload: { controller: who, mutation: { ...mut }, kinds, continuations: [], previousStack: state.stack || [], sourceName: name } };
            break;
          }
          if (!kind) {
            const own = hit.seat === who, harmful = k => /^(?:-1\/-1|stun|bounty|doom|rust)$/i.test(k);
            kind = (own ? ['loyalty', '+1/+1'].find(k => kinds.includes(k)) || kinds.find(k => !harmful(k))
              : ['-1/-1', 'stun'].find(k => kinds.includes(k))) || kinds[0];
          }
          const withLogs = { ...updated, logHistory: logs.splice(0, logs.length) };
          updated = applyMutations(withLogs, [{ type: 'ADD_COUNTER', cardId: hit.card.instanceId, counterType: kind, amount: 1 }], who, { ...ctx, resolvingCard: null });
          logs.push(...(updated.logHistory || []), `"${name}": another ${kind} counter on "${hit.card.name}".`);
          updated = { ...updated, logHistory: [] };
          break;
        }
        // EDHREC cluster 554 — learn (CR 701.48a), read as "you may discard a
        // card; if you do, draw a card" (no card outside a Commander game to
        // fetch). A human picks the card or none (the 'learn' resumer, the rest
        // of the batch parked behind it); an engine seat sheds a card it has
        // no use for: a land once it has five out, or one it can't cast soon.
        case 'LEARN': {
          const seat = asSeat(mut.controller || controller, 'ai'), name = mut.sourceName || resolvingCard?.name || 'Learn';
          if (!liveSeats(updated).includes(seat)) break;
          const hand = updated[zoneKey(seat, 'Hand')] || [];
          if (!hand.length) { logs.push(`[Learn] ${labelFor(seat)} has no card to discard for "${name}".`); break; }
          if (mut.discardId === undefined && seatIsHuman(updated, seat) && !updated.pendingCardPick && !updated.pendingResolutionChoice && !updated.pendingAsEntersChoice) {
            updated.pendingResolutionChoice = { type: 'resolutionChoice', kind: 'cards', controller: seat, who: seat, audience: seat, sourceCardName: name,
              cards: hand, min: 0, max: 1, prompt: `Learn: you may discard a card. If you do, draw a card. Choose none to decline.`,
              resumeKey: 'learn', remainingSeats: [], answers: [],
              payload: { controller: seat, mutation: { ...mut }, candidateIds: hand.map(c => c.instanceId), continuations: [], previousStack: state.stack || [], sourceName: name } };
            break;
          }
          const statics = computeStatics(updated), isLand = c => /\bland\b/i.test(c.typeLine || '');
          const out = (updated[zoneKey(seat, 'Battlefield')] || []).filter(c => /\bland\b/i.test(effectiveTypeLine(c, statics))).length;
          const shed = mut.discardId !== undefined ? hand.find(c => c.instanceId === mut.discardId)
            : (out >= 5 && hand.find(isLand)) || [...hand].filter(c => !isLand(c) && (c.cmc || 0) > out + 2).sort((a, b) => (b.cmc || 0) - (a.cmc || 0))[0];
          if (!shed) { logs.push(`[Learn] ${labelFor(seat)} discards nothing for "${name}".`); break; }
          updated = applyMutations({ ...updated, logHistory: logs.splice(0) }, [{ type: 'DISCARD', controller: seat, amount: 1, cardIds: [shed.instanceId] },
            { type: 'DRAW_CARDS', controller: seat, amount: 1 }], seat, { ...ctx, resolvingCard: null });
          logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
          break;
        }
        // EDHREC cluster 313 — Tataru Taru: "target opponent may draw a card".
        // A human is asked (the 'offeredDraw' resumer, the rest of the batch
        // parked behind it); an engine seat draws unless its library would run out.
        case 'OFFER_DRAW': {
          const seat = mut.seat, name = mut.sourceName || resolvingCard?.name || 'Draw';
          if (!liveSeats(updated).includes(seat)) break;
          const amount = Math.max(1, Number(mut.amount) || 1);
          // EDHREC cluster 355 — Gix, Yawgmoth Praetor: "may pay N life. If
          // they do, they draw" — a life total below the cost cannot pay it.
          const lifeCost = Math.max(0, Number(mut.lifeCost) || 0), life = Number(updated[zoneKey(seat, 'Life')]) || 0;
          if (lifeCost > life) { logs.push(`"${name}": ${labelFor(seat)} can't pay ${lifeCost} life.`); break; }
          const pay = lifeCost ? `pay ${lifeCost} life and ` : '';
          if (mut.accepted === undefined && seatIsHuman(updated, seat) && !updated.pendingCardPick && !updated.pendingResolutionChoice && !updated.pendingAsEntersChoice) {
            updated.pendingResolutionChoice = { type: 'resolutionChoice', kind: 'options', controller: seat, who: seat, audience: seat, sourceCardName: name,
              choiceLabel: 'Draw?', choiceNote: `"${name}": you may ${pay}draw ${amount === 1 ? 'a card' : `${amount} cards`}.`, labels: [lifeCost ? `Pay ${lifeCost} life and draw` : amount === 1 ? 'Draw a card' : `Draw ${amount} cards`, 'Decline'],
              min: 1, max: 1, resumeKey: 'offeredDraw', remainingSeats: [], answers: [],
              payload: { controller: seat, mutation: { ...mut }, continuations: [], previousStack: state.stack || [], sourceName: name } };
            logs.push(`"${name}": ${labelFor(seat)} may draw ${amount === 1 ? 'a card' : `${amount} cards`}.`);
            break;
          }
          // An engine seat pays life for a card while it keeps 10 or more.
          const take = mut.accepted ?? ((updated[zoneKey(seat, 'Library')] || []).length > amount && (!lifeCost || life - lifeCost >= 10));
          if (!take) { logs.push(`"${name}": ${labelFor(seat)} declines to draw.`); break; }
          updated = applyMutations({ ...updated, logHistory: logs.splice(0) }, [...(lifeCost ? [{ type: 'CHANGE_LIFE', target: seat, amount: -lifeCost }] : []),
            { type: 'DRAW_CARDS', controller: seat, amount }], seat, { ...ctx, resolvingCard: null });
          logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
          break;
        }
        // EDHREC cluster 309 — mana of a chosen colour or split (engine/
        // chosenMana.js): a human picks the bundle (the 'chosenMana' resumer
        // below, the rest of the batch parked behind it); an engine seat takes
        // the policy's. `optional` offers "Add nothing" too (Carpet of
        // Flowers' "you may"), and `markSourceId` stamps the turn its source
        // added mana ("if you haven't added mana with this ability this turn").
        case 'ADD_CHOSEN_MANA': {
          const seat=asSeat(mut.controller||controller,'ai'),name=mut.sourceName||resolvingCard?.name||'Mana';
          if(!liveSeats(updated).includes(seat))break;
          const options=chosenManaOptions(mut.palette,mut.amount,mut.oneColor),answered=Number.isInteger(mut.chosenIndex);
          if(!options.length||(answered&&mut.chosenIndex===options.length)){logs.push(`"${name}": ${labelFor(seat)} adds no mana.`);break;}
          let pick=answered?options[mut.chosenIndex]||null:null;
          if(!pick&&seatIsHuman(updated,seat)&&(options.length>1||mut.optional)&&!updated.pendingCardPick&&!updated.pendingResolutionChoice&&!updated.pendingAsEntersChoice){
            updated.pendingResolutionChoice={type:'resolutionChoice',kind:'options',controller:seat,who:seat,audience:seat,sourceCardName:name,
              choiceLabel:'Add mana',choiceNote:`"${name}": choose the mana to add.`,labels:[...options.map(manaBundleLabel),...(mut.optional?['Add nothing']:[])],
              min:1,max:1,resumeKey:'chosenMana',remainingSeats:[],answers:[],
              payload:{controller:seat,mutation:{...mut,controller:seat},continuations:[],previousStack:state.stack||[],sourceName:name}};
            logs.push(`"${name}": ${labelFor(seat)} chooses the mana to add.`);
            break;
          }
          if(!pick)pick=chosenManaPolicy(updated,seat,options);
          const riders=Object.fromEntries(['restriction','retainThroughTurn','spellHaste','spentRider','riderSource','untilEndOfCombat'].filter(k=>mut[k]!==undefined).map(k=>[k,mut[k]]));
          updated=applyMutations({...updated,logHistory:logs.splice(0)},[{...riders,type:'ADD_MANA',controller:seat,mana:pick}],seat,{...ctx,resolvingCard:null});
          logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          const marked=mut.markSourceId;
          if(marked){const turn=turnOrdinal(updated);for(const side of seatsOf(updated)){const key=zoneKey(side,'Battlefield');
            if((updated[key]||[]).some(c=>c.instanceId===marked))updated[key]=updated[key].map(c=>c.instanceId===marked?{...c,manaAddedTurn:turn}:c);}}
          break;
        }

        // 0.3.4 V5 — "Exile all graveyards" (Farewell). A ZONE operation, not
        // a permanent wipe: every card leaves the graveyard for its OWNER's
        // exile, per CR 400.3.
        case 'EXILE_ZONE': {
          const { zone = 'graveyard', side = 'both' } = mut;
          if (zone !== 'graveyard') break;
          // `side`: a seat id, a list of seat ids, or 'all' ('both') — every seat.
          const sides = seatsNamedBy(updated, side, controller);
          let moved = 0;
          const movedSides = [];   // 0.7.6 review — per side, not a total
          const castable = [];
          sides.forEach(s => {
            const gKey = zoneKey(s, 'Graveyard');
            const cards = updated[gKey] || [];
            if (cards.length === 0) return;
            movedSides.push(s);
            cards.forEach(c => {
              const exKey = zoneKey(ownerOf(c, s), 'Exile');
              // EDHREC cluster 532 — Mnemonic Betrayal: each card linked to
              // the spell that exiled it, and each spell among them stamped
              // for its caster ("cast spells": a land is never stamped).
              const stamped = mut.castPermission && !/\bland\b/i.test(c.typeLine || '');
              if (stamped) castable.push(c.name);
              updated[exKey] = [...(updated[exKey] || []), mut.exiledWith || stamped
                ? { ...c, ...(mut.exiledWith ? { exiledWith: mut.exiledWith } : {}), ...(stamped ? { castPermission: { ...mut.castPermission } } : {}) } : c];
              moved += 1;
            });
            updated[gKey] = [];
          });
          logs.push(moved > 0
            ? `${moved} card(s) are exiled from graveyards.`
            : 'No cards in any graveyard to exile.');
          if (mut.castPermission && moved > 0) logs.push(castable.length
            ? `${labelFor(mut.castPermission.by)} may cast ${castable.map(n2 => `"${n2}"`).join(', ')} from exile this turn.`
            : 'Nothing exiled this way may be cast.');
          // 0.7.6 V1, narrowed by review — Laelia reads "from YOUR library
          // and/or YOUR graveyard", so only a side that actually lost cards
          // gets the event. `moved` is a running total across both
          // graveyards; crediting every side off it gave the AI's Laelia a
          // counter for cards exiled from the PLAYER's graveyard.
          movedSides.forEach(s2 => exiledFromZones.push(s2));
          break;
        }

        // Engine-only notification: shuffling by itself is never a search.
        case 'LIBRARY_SEARCHED': {
          const next=emitEvent({...updated,logHistory:[]},{type:'librarySearched',controller:asSeat(mut.controller||controller,'ai')},ctx).state;
          logs.push(...next.logHistory);updated={...next,logHistory:updated.logHistory};
          break;
        }
        // EDHREC cluster 107 — a seat the engine answers for searches its own
        // library by policy, as a MUTATION so it can ride a human's search
        // request as a pre-atom ("each player searches", Field of Ruin) or
        // resolve inline at a table with no human. The pick is
        // engine/searchPolicy.js's — the same one the search rung's inline AI
        // search makes — and the destinations mirror that rung's.
        case 'SEARCH_LIBRARY_POLICY': {
          const seat = asSeat(mut.controller || controller, 'ai');
          const libKey = zoneKey(seat, 'Library');
          const library = updated[libKey] || [];
          // EDHREC cluster 319 — under an opponent's Opposition Agent every
          // find is exiled for its controller, and a "may search" is declined.
          const agent = searchAgentOf(updated, seat);
          if (agent && mut.optional) { logs.push(agentDeclineLine(agent, seat)); break; }
          // EDHREC cluster 316 — Aven Mindcensor's top four, Ashiok's lock.
          const limit = searchLimitOf(updated, seat, seat, asSeat(controller, 'ai'));
          if (limit) logs.push(searchLimitLine(limit, labelFor(seat)));
          const legal = searchableCards(updated, seat, seat, asSeat(controller, 'ai')).filter(c => matchesSearchFilter(c, mut.filter, computeStatics(updated)));
          // EDHREC cluster 339 — a gate's search payoff (Formidable Speaker,
          // Sanctum of Ugin): a human chooses among the legal cards, or none
          // (the 'librarySearchChoice' resumer, the rest of the batch parked
          // behind it); an engine seat picks by policy.
          const amount = Math.max(1, Number(mut.amount) || 1);
          if (mut.ask && !mut.chosenIds && !agent && legal.length && seatIsHuman(updated, seat) && !ctx.answerByPolicy &&
              !updated.pendingCardPick && !updated.pendingResolutionChoice && !updated.pendingAsEntersChoice) {
            const name = mut.sourceName || resolvingCard?.name || 'Search';
            // EDHREC cluster 346 — "a card", with no quality to miss, must be found (CR 701.19b; Scheming Symmetry).
            updated.pendingResolutionChoice = { type: 'resolutionChoice', kind: 'cards', cards: legal, min: mut.mustFind ? Math.min(amount, legal.length) : 0, max: Math.min(amount, legal.length),
              controller: seat, who: seat, audience: seat, sourceCardName: name,
              choiceLabel: amount === 1 ? 'Find a card' : `Find up to ${amount} cards`,
              prompt: `"${name}": search your library for ${amount === 1 ? 'a card' : `up to ${amount} cards`} ${SEARCH_DESTINATION_WORDS[mut.destination] || 'to take'}, then shuffle.`,
              resumeKey: 'librarySearchChoice', remainingSeats: [], answers: [],
              payload: { controller: seat, mutation: { ...mut }, candidateIds: legal.map(c => c.instanceId), continuations: [], previousStack: state.stack || [], sourceName: name } };
            logs.push(`${labelFor(seat)} looks through their library ("${name}").`);
            break;
          }
          // EDHREC cluster 530 — an engine seat's find for a later mode of the
          // same spell (Lively Dirge: a creature card its return can bring back).
          const wanted = mut.policyFilter ? legal.filter(c => matchesSearchFilter(c, mut.policyFilter, computeStatics(updated))) : [];
          const picks = mut.chosenIds ? legal.filter(c => mut.chosenIds.includes(c.instanceId)).slice(0, amount) : policySearchPicks(updated, seat, wanted.length ? wanted : legal, mut);
          const pickedIds = new Set(picks.map(c => c.instanceId));
          const name = mut.sourceName ? `"${mut.sourceName}"` : 'the search';
          const searched = emitEvent({ ...updated, logHistory: [] }, { type: 'librarySearched', controller: seat }, ctx).state;
          logs.push(...searched.logHistory); updated = { ...searched, logHistory: updated.logHistory };
          updated[libKey] = shuffle(library.filter(c => !pickedIds.has(c.instanceId)));
          if (picks.length === 0) {
            logs.push(`${labelFor(seat)} searches their library for ${name} and finds nothing, then shuffles.`);
            break;
          }
          for (const pick of picks) {
            if (mut.reveal) logs.push(`${labelFor(seat)} reveals "${pick.name}" from their library.`);
            if (agent) {
              const exKey = zoneKey(seat, 'Exile');
              updated[exKey] = [...(updated[exKey] || []), { ...pick, castPermission: agentPermission(agent) }];
              logs.push(agentExileLine(agent, seat, pick));
              continue;
            }
            // EDHREC cluster 314 — a land find may have a destination of its own.
            const { destination, tapped } = searchPlacementOf(mut, pick);
            if (destination === 'battlefield') {
              const currentLogs = logs.splice(0, logs.length);
              updated = enterBattlefield({ ...updated, logHistory: currentLogs }, pick, seat, ctx, { tapped, summoningSickness: true });
              logs.push(...updated.logHistory);
              updated.logHistory = [];
              logs.push(`${labelFor(seat)} searches their library and puts "${pick.name}" onto the battlefield${tapped ? ' tapped' : ''} (${name}).`);
            } else if (destination === 'hand') {
              const handKey = zoneKey(seat, 'Hand');
              updated[handKey] = [...(updated[handKey] || []), pick];
              logs.push(`${labelFor(seat)} searches their library and puts a card into their hand (${name}).`);
            } else if (destination === 'top') {
              updated[libKey] = [pick, ...updated[libKey]];
              logs.push(`${labelFor(seat)} searches their library and puts a card on top (${name}).`);
            } else if (destination === 'graveyard') {
              const graveKey = zoneKey(seat, 'Graveyard');
              updated[graveKey] = [...(updated[graveKey] || []), pick];
              logs.push(`${labelFor(seat)} searches their library and puts "${pick.name}" into their graveyard (${name}).`);
            }
          }
          logs.push(`${labelFor(seat)} shuffles their library.`);
          break;
        }
        case 'SHUFFLE_LIBRARY': {
          const { controller: shuffleController } = mut;
          const destController = asSeat(shuffleController || controller, 'ai');
          const libKey = zoneKey(destController, 'Library');
          updated[libKey] = shuffle(updated[libKey] || []);
          logs.push(`${labelFor(destController)} shuffles their Library.`);
          break;
        }

        // EDHREC cluster 131 — "the Ring tempts you" (CR 701.54): the seat
        // chooses a creature it controls as its Ring-bearer (a human with two
        // or more is asked; an engine or model seat, or one already mid-choice,
        // takes the policy's pick), the Ring's level rises even with no
        // creature, and "whenever the Ring tempts you" listeners hear it.
        // EDHREC cluster 139 — "return a creature card put into your
        // graveyard this way to the battlefield under your control" (Starfall
        // Invocation): the caster's OWN cards the bound removal put into their
        // graveyard (a token is no card; a card exiled instead by Rest in
        // Peace was never put there), still there. An engine seat takes the
        // biggest; a human with a choice is asked, and the batch waits.
        // EDHREC cluster 270 — "When you next cast …": the one-shot record
        // the next matching cast this turn consumes (engine/nextCast.js).
        // EDHREC cluster 273 — "This creature gains "<ability>"" (Summon:
        // Primal Odin): kept while it remains this object (engine/gainedText.js).
        case 'GAIN_SELF_ABILITY': {
          const hit = findPermanent(updated, mut.cardId);
          if (!hit || hit.card.phasedOut) break;
          const key = zoneKey(hit.seat, 'Battlefield');
          updated[key] = updated[key].map(c => c.instanceId === mut.cardId ? gainText(c, mut.text) : c);
          logs.push(`"${hit.card.name}" gains "${mut.text}"`);
          break;
        }
        // EDHREC cluster 273 — Summon: Yojimbo: "Until your next turn,
        // creatures can't attack you unless their controller pays {2} for each
        // of those creatures." Read by statics.js attackTaxes; lapses as its
        // controller's next turn begins (services/gameEngine.js).
        case 'TEMP_ATTACK_TAX': {
          const seat = asSeat(mut.controller || controller, 'player');
          updated.temporaryAttackTaxes = [...(updated.temporaryAttackTaxes || []), { seat, amount: Number(mut.amount) || 0, sourceName: mut.sourceName }];
          logs.push(`"${mut.sourceName}": until ${labelFor(seat)}'s next turn, creatures can't attack ${labelFor(seat)} unless their controller pays {${mut.amount}} for each.`);
          break;
        }
        // EDHREC cluster 328 — Elspeth Conquers Death II: "Noncreature spells
        // your opponents cast cost {2} more to cast until your next turn."
        // Read by statics.js costAdjustmentFor; lapses as its controller's
        // next turn begins (services/gameEngine.js).
        case 'TEMP_SPELL_TAX': {
          const seat = asSeat(mut.controller || controller, 'player');
          if (!mut.clause) break;
          updated.temporarySpellTaxes = [...(updated.temporarySpellTaxes || []), { seat, clause: mut.clause, sourceName: mut.sourceName }];
          logs.push(`"${mut.sourceName}": until ${labelFor(seat)}'s next turn, ${mut.text || 'spells cost more to cast'}.`);
          break;
        }
        case 'NEXT_CAST_DELAYED': {
          const seat = asSeat(mut.controller || controller, 'player');
          updated.nextCastDelayed = [...(updated.nextCastDelayed || []), { controller: seat, filter: mut.filter, effect: mut.effect,
            times: mut.times ?? 1, mayRetarget: !!mut.mayRetarget, sourceName: mut.sourceName, turn: turnOrdinal(updated) }];
          logs.push(`"${mut.sourceName}": the next ${mut.filter === 'creature' ? 'creature' : 'instant or sorcery'} spell ${labelFor(seat)} casts this turn ${mut.effect === 'copy' ? `is copied${Number(mut.times) > 1 ? ` ${mut.times} times` : ''}` : mut.effect === 'haste' ? 'gains haste' : 'enters with an additional +1/+1 counter'}.`);
          break;
        }
        // EDHREC cluster 269 — harness: the permanent's ∞ abilities are active
        // from now on (engine/harness.js); a new object starts unharnessed.
        case 'HARNESS': {
          const hit = findPermanent(updated, mut.cardId);
          if (!hit || hit.card.harnessed) break;
          const key = zoneKey(hit.seat, 'Battlefield');
          updated[key] = updated[key].map(c => c.instanceId === mut.cardId ? { ...c, harnessed: true } : c);
          logs.push(`[Harness] "${hit.card.name}" is harnessed — its ∞ ability is active.`);
          break;
        }
        // EDHREC cluster 264 — Saw in Half: if its destroy put the creature
        // into a graveyard, the controller it had then creates the copies,
        // each with half its last-known power and toughness, rounded up.
        case 'HALF_COPIES_IF_DIED': {
          const name = mut.sourceName || resolvingCard?.name || 'Effect';
          const [record] = casualtiesFor([...(mut.priorCasualties || []), ...batchCasualties], { key: mut.casualtyKeyRead, zone: 'graveyard' });
          if (!record || !mut.token) { logs.push(`"${name}": the creature did not die — no copies.`); break; }
          const seat = asSeat(record.controller, 'player');
          if (!seatsOf(updated).includes(seat) || isEliminated(updated, seat)) break;
          const half = n => Math.ceil((Number(n) || 0) / 2) + 0;
          const token = { ...mut.token, controller: seat, power: half(record.power), toughness: half(record.toughness) };
          updated = applyMutations({ ...updated, logHistory: logs.splice(0, logs.length) }, [token], seat, { ...ctx, resolvingCard: null });
          logs.push(...(updated.logHistory || []));
          updated = { ...updated, logHistory: [] };
          break;
        }
        case 'RETURN_CASUALTY': {
          const seat = asSeat(mut.controller || controller, 'player');
          if (!seatsOf(updated).includes(seat) || isEliminated(updated, seat)) break;
          const name = mut.sourceName || resolvingCard?.name || 'Effect';
          // Card-type words only: a saved request's types build this pattern.
          const types = (Array.isArray(mut.types) ? mut.types : ['creature']).filter(t => t === 'permanent' || PERMANENT_CARD_TYPES.includes(t));
          if (!types.length) break;
          const typeRe = new RegExp(`\\b(?:${types.flatMap(t => t === 'permanent' ? PERMANENT_CARD_TYPES : [t]).join('|')})\\b`, 'i');
          const gKey = zoneKey(seat, 'Graveyard');
          const optional = !!mut.optional;
          let ids = Array.isArray(mut.candidateIds) ? mut.candidateIds : null;
          // Exhume: any such card of their graveyard, not only this spell's casualties.
          const any = mut.mode === 'any';
          if (!ids && any) ids = (updated[gKey] || []).map(c => c.instanceId);
          if (!ids) {
            const records = casualtiesFor([...(mut.priorCasualties || []), ...batchCasualties], { key: mut.casualtyKeyRead });
            if (mut.mode === 'another') {
              // Rise of the Witch-king: "If you sacrificed a creature this
              // way, you may return ANOTHER permanent card from your graveyard".
              const mine = records.filter(r => r.controller === seat && /\bcreature\b/i.test(r.typeLine || ''));
              if (!mine.length) { logs.push(`"${name}": ${labelFor(seat)} sacrificed no creature this way — nothing returns.`); break; }
              const sacrificed = new Set(mine.map(r => r.instanceId));
              ids = (updated[gKey] || []).filter(c => !sacrificed.has(c.instanceId)).map(c => c.instanceId);
            } else {
              ids = casualtiesFor(records, { zone: 'graveyard' }).filter(r => !r.isToken && r.owner === seat).map(r => r.instanceId);
            }
          }
          // Best first — a creature before any other permanent, an Aura last
          // (with nothing to enchant it cannot enter), then mana value and
          // power — so an engine seat and any first-pick answer take the same.
          const rank = c => [Number(!/\bcreature\b/i.test(c.typeLine || '')), Number(/\baura\b/i.test(c.typeLine || '')),
            -spellManaValue({ ...c, xValue: 0 }), -(Number(c.power) || 0)];
          const byRank = (a, b) => { const x = rank(a), y = rank(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
          const cands = (updated[gKey] || []).filter(c => ids.includes(c.instanceId) && typeRe.test(c.typeLine || '')).sort(byRank);
          const what = `${types.join(' or ')} card`;
          if (!cands.length) { logs.push(`"${name}": ${labelFor(seat)} has no ${mut.mode === 'another' ? `other ${what}` : any ? `${what} in their graveyard` : `${what} put into their graveyard this way`} to return.`); break; }
          if (mut.declined) { logs.push(`"${name}": ${labelFor(seat)} returns nothing.`); break; }
          let pick = mut.chosenId ? cands.find(c => c.instanceId === mut.chosenId) || null : null;
          if (!pick && (cands.length > 1 || optional) && seatIsHuman(updated, seat) &&
              !updated.pendingCardPick && !updated.pendingResolutionChoice && !updated.pendingAsEntersChoice) {
            updated.pendingResolutionChoice = {
              type: 'resolutionChoice', kind: 'cards', controller: seat, who: seat, audience: seat, sourceCardName: name,
              cards: cands.map(c => ({ ...c, targetZoneLabel: `${labelFor(seat)}'s graveyard` })), min: optional ? 0 : 1, max: 1,
              resumeKey: 'casualtyReturn', remainingSeats: [], answers: [],
              prompt: mut.mode === 'another'
                ? `You may return another ${what} from your graveyard to the battlefield.`
                : any ? `${optional ? 'You may return' : 'Return'} a ${what} from your graveyard to the battlefield.`
                : `Return a ${what} put into your graveyard this way to the battlefield under your control.`,
              payload: { controller: seat, index: generateInstanceId('casualtyReturn'), candidateIds: cands.map(c => c.instanceId), types,
                optional, ...(['another', 'any'].includes(mut.mode) ? { mode: mut.mode } : {}), continuations: [], previousStack: state.stack || [], sourceName: name }
            };
            logs.push(`"${name}": ${labelFor(seat)} chooses ${optional ? 'whether to return a' : 'a'} ${what}${optional ? '' : ' to return'}.`);
            break;
          }
          pick = pick || cands[0];
          logs.push(`"${name}": ${labelFor(seat)} returns "${pick.name}" to the battlefield.`);
          updated = applyMutations({ ...updated, logHistory: logs.splice(0, logs.length) },
            [{ type: 'MOVE_CARD', cardId: pick.instanceId, to: 'battlefield', controller: seat }], seat, { ...ctx, resolvingCard: null });
          logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
          break;
        }

        case 'RING_TEMPTS': {
          const seat = asSeat(mut.controller || controller, 'player');
          if (!seatsOf(updated).includes(seat) || isEliminated(updated, seat)) break;
          const name = mut.sourceName || resolvingCard?.name || 'The Ring';
          const cands = ringBearerCandidates(updated, seat, computeStatics(updated));
          let bearerId = cands.some(c => c.instanceId === mut.bearerId) ? mut.bearerId : null;
          if (!bearerId && cands.length > 1 && seatIsHuman(updated, seat) &&
              !updated.pendingCardPick && !updated.pendingResolutionChoice && !updated.pendingAsEntersChoice) {
            updated.pendingResolutionChoice = {
              type: 'resolutionChoice', kind: 'cards', controller: seat, who: seat, audience: seat,
              sourceCardName: name, cards: cands, min: 1, max: 1, resumeKey: 'ringBearer', remainingSeats: [], answers: [],
              prompt: 'The Ring tempts you. Choose a creature you control as your Ring-bearer.',
              payload: { controller: seat, index: generateInstanceId('ringBearer'), candidateIds: cands.map(c => c.instanceId),
                candidateEnteredAt: Object.fromEntries(cands.map(c => [c.instanceId, c.enteredAt ?? null])),
                continuations: [], previousStack: state.stack || [], sourceName: name }
            };
            logs.push(`"${name}": the Ring tempts ${labelFor(seat)} — ${labelFor(seat)} chooses a Ring-bearer.`);
            break;
          }
          bearerId = bearerId || cands[0]?.instanceId || null;
          const res = temptRing({ ...updated, logHistory: [] }, seat, bearerId, generateInstanceId);
          const bearer = bearerId ? (res.state[zoneKey(seat, 'Battlefield')] || []).find(c => c.instanceId === bearerId) : null;
          logs.push(`[Ring] The Ring tempts ${labelFor(seat)} ("${name}") — level ${res.level}: ${RING_ABILITY_TEXT[res.level]}${
            bearer ? ` "${bearer.name}" is ${labelFor(seat)}'s Ring-bearer.` : ` ${labelFor(seat)} controls no creature.`}`);
          let tempted = { ...res.state, logHistory: [] };
          const payload = { chosenId: bearerId, previousBearerId: res.previousBearerId, tempted: res.tempted, level: res.level };
          if (bearerId) tempted = emitEvent(tempted, { type: 'ringBearerChosen', controller: seat, subject: null, payload }, ctx).state;
          tempted = emitEvent(tempted, { type: 'ringTempts', controller: seat, subject: null, payload }, ctx).state;
          logs.push(...tempted.logHistory); updated = { ...tempted, logHistory: updated.logHistory };
          break;
        }
        // EDHREC cluster 143 — an emblem with a quoted ability (quotedEmblem.js).
        case 'ADD_QUOTED_EMBLEM': {
          const seat = asSeat(mut.controller || controller, 'player'), text = String(mut.text || '').trim();
          if (!text || !seatsOf(updated).includes(seat) || isEliminated(updated, seat)) break;
          const timestamp = nextEffectTimestamp(updated), name = mut.name || 'Emblem';
          updated = { ...updated, entryOrdinal: timestamp,
            emblems: [...(updated.emblems || []), { id: generateInstanceId('emblem'), controller: seat, kind: 'quoted', name, text, enteredAt: timestamp,
              // EDHREC cluster 462 — a delayed trigger for this turn (gameEngine clears it as the turn ends).
              ...(mut.thisTurn ? { thisTurn: true } : {}),
              // Made in an end step for "the next end step": it stays a turn longer (CR 603.7b).
              ...(mut.skipsEnd ? { skipsEnd: true } : {}),
              // EDHREC cluster 530 — the one player whose combat damage it watches (Great Train Heist).
              ...(isSeatId(mut.targetSeat) ? { targetSeat: mut.targetSeat } : {}),
              // EDHREC cluster 543 — a watch on chosen creatures, until its controller's
              // next turn begins (Tamiyo, Field Researcher's +1; gameEngine ends it).
              ...(Array.isArray(mut.watch) && mut.watch.length ? { watch: mut.watch.map(w => ({ cardId: w.cardId, enteredAt: w.enteredAt ?? null })) } : {}),
              // EDHREC cluster 549 — the planeswalker an "until your next turn" trigger names (Tasha, Unholy Archmage).
              ...(mut.guard?.cardId ? { guard: { cardId: mut.guard.cardId, enteredAt: mut.guard.enteredAt ?? null } } : {}),
              ...(isSeatId(mut.until) ? { until: asSeat(mut.until, 'player') } : {}) }] };
          logs.push(isSeatId(mut.targetSeat) ? `${labelFor(seat)} gets an emblem (${name}), for damage to ${labelFor(mut.targetSeat)}: "${text}"`
            : Array.isArray(mut.watch) && mut.watch.length ? `${labelFor(seat)} gets an emblem (${name}), for ${mut.watch.map(w => `"${findPermanent(updated, w.cardId)?.card.name || 'a creature'}"`).join(' and ')}: "${text}"`
            : `${labelFor(seat)} gets an emblem (${name}): "${text}"`);
          break;
        }
        // EDHREC cluster 252 — renown: the permanent becomes renowned (its own
        // stamp, gone when it leaves) and "becomes renowned" triggers.
        case 'BECOME_RENOWNED': {
          const hit = mut.cardId ? findPermanent(updated, mut.cardId) : null;
          if (!hit || hit.card.phasedOut || hit.card.renowned) break;
          const key = zoneKey(hit.seat, 'Battlefield');
          updated = { ...updated, [key]: (updated[key] || []).map(c => c.instanceId === mut.cardId ? { ...c, renowned: true } : c) };
          logs.push(`[Renown] "${hit.card.name}" becomes renowned.`);
          const fired = emitEvent({ ...updated, logHistory: logs.splice(0) }, { type: 'becameRenowned', controller: hit.seat,
            subject: { ...hit.card, renowned: true } }, { ...ctx, deferTriggerAnnouncement: true });
          logs.push(...fired.state.logHistory); updated = { ...fired.state, logHistory: [] };
          break;
        }
        case 'BECOME_MONARCH': {
          const changed = becomeMonarch({ ...updated, logHistory: [] }, mut.controller || controller);
          logs.push(...changed.logHistory); updated = { ...changed, logHistory: updated.logHistory };
          break;
        }
        // EDHREC cluster 555 — "untap a creature you control" (White Plume
        // Adventurer): a human chooses among two or more tapped creatures, an
        // engine seat untaps the one of the highest mana value (the earliest
        // on a tie); untapping an untapped one would do nothing, so only
        // tapped ones are offered.
        case 'UNTAP_CHOSEN': {
          const seat = asSeat(mut.controller || controller, 'ai'), name = mut.sourceName || resolvingCard?.name || 'Untap';
          // "Untap up to two lands" (Snap): any number of tapped lands up to that.
          const lands = Number(mut.upToLands) || 0, statics = computeStatics(updated);
          const cands = (updated[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && c.tapped && (lands ? /\bland\b/i : /\bcreature\b/i).test(effectiveTypeLine(c, statics)));
          if (!cands.length) { logs.push(`"${name}": ${labelFor(seat)} has no tapped ${lands ? 'land' : 'creature'} to untap.`); break; }
          let pick = mut.chosenId ? cands.find(c => c.instanceId === mut.chosenId) || null : null;
          if (!pick && !mut.chosenIds && cands.length > (lands || 1) && seatIsHuman(updated, seat) && !updated.pendingCardPick && !updated.pendingResolutionChoice && !updated.pendingAsEntersChoice) {
            updated.pendingResolutionChoice = { type: 'resolutionChoice', kind: 'cards', controller: seat, who: seat, audience: seat, sourceCardName: name,
              cards: cands, min: lands ? 0 : 1, max: lands || 1, choiceLabel: 'Untap', resumeKey: 'untapChosen', remainingSeats: [], answers: [],
              prompt: lands ? `"${name}": choose up to ${lands} ${lands === 1 ? 'land' : 'lands'} you control to untap.` : `"${name}": choose a creature you control to untap.`,
              payload: { controller: seat, candidateIds: cands.map(c => c.instanceId), continuations: [], previousStack: state.stack || [], sourceName: name, ...(lands ? { upToLands: lands } : {}) } };
            break;
          }
          const picks = lands ? (mut.chosenIds ? cands.filter(c => mut.chosenIds.includes(c.instanceId)) : cands).slice(0, lands) : null;
          if (picks && !picks.length) { logs.push(`"${name}": ${labelFor(seat)} untaps no land.`); break; }
          pick = pick || [...cands].sort((a, b) => (Number(b.cmc) || 0) - (Number(a.cmc) || 0) || (Number(a.enteredAt) || 0) - (Number(b.enteredAt) || 0))[0];
          updated = applyMutations({ ...updated, logHistory: logs.splice(0) }, (picks || [pick]).map(c => ({ type: 'TAP_UNTAP_CARD', cardId: c.instanceId, tapped: false })), seat,
            { ...ctx, resolvingCard: null, deferStateBasedActions: true, forceStackTriggers: true, deferTriggerAnnouncement: true });
          logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
          break;
        }
        // EDHREC cluster 555 — the initiative (engine/initiative.js): taken,
        // and its venture into Undercity on the stack (CR 725.2, 725.3).
        case 'TAKE_INITIATIVE': {
          const changed = takeInitiative({ ...updated, logHistory: [] }, asSeat(mut.controller || controller, 'ai'));
          logs.push(...changed.logHistory); updated = { ...changed, logHistory: updated.logHistory };
          break;
        }
        // EDHREC cluster 555 — one venture (CR 701.49, engine/venture.js): a
        // human asked the dungeon or the fork (the rest of the batch waits).
        case 'VENTURE': {
          const seat = asSeat(mut.controller || controller, 'ai'), name = mut.sourceName || resolvingCard?.name || 'Venture';
          if (!liveSeats(updated).includes(seat)) break;
          // Keen-Eared Sentry: once each turn for its opponents (engine/venture.js).
          const sentry = mut.into !== 'undercity' ? ventureLimitOf(updated, seat) : null;
          if (sentry) { logs.push(`"${name}": ${labelFor(seat)} can't venture into the dungeon more than once each turn ("${sentry.name}").`); break; }
          let step = ventureStep(updated, seat, { into: mut.into, choice: mut.choice ?? null });
          // A question already open elsewhere: the engine's choice stands in.
          if (step.ask && (updated.pendingCardPick || updated.pendingResolutionChoice || updated.pendingAsEntersChoice))
            step = ventureStep(updated, seat, { into: mut.into, choice: engineVentureChoice(step.state, seat, step.ask) });
          updated = step.state; logs.push(...step.logs);
          if (!step.ask && mut.into !== 'undercity') updated = countVenture(updated, seat);
          // CR 701.49c — a dungeon completed by venturing from its last room.
          if (step.completed) {
            const fired = emitEvent({ ...updated, logHistory: logs.splice(0) }, { type: 'completedDungeon', controller: seat, payload: { dungeon: step.completed } },
              { ...ctx, deferTriggerAnnouncement: true, forceStackTriggers: true });
            logs.push(...fired.state.logHistory); updated = { ...fired.state, logHistory: [] };
          }
          if (step.ask) {
            updated.pendingResolutionChoice = ventureQuestion(state, seat, step.ask, mut, name);
            logs.push(`[Dungeon] "${name}": ${labelFor(seat)} chooses ${step.ask.kind === 'dungeon' ? 'a dungeon to venture into' : `the next room of ${step.ask.dungeon}`}.`);
          }
          break;
        }
        case 'BLOCK_TAX': {
          if(Number.isSafeInteger(mut.amount)&&mut.amount>=0)updated={...updated,
            blockTaxes:[...(updated.blockTaxes||[]).filter(t=>t.untilTurn===turnOrdinal(updated)),
              {amount:mut.amount,controller:mut.controller||controller,sourceName:mut.sourceName||'Blocking cost',untilTurn:turnOrdinal(updated)}]};
          break;
        }
        // EDHREC cluster 132 — Mirri: "each opponent can't block with more
        // than one creature this combat", read by combatLimits.blockRoomFor.
        case 'BLOCK_LIMIT': {
          if(!Number.isSafeInteger(mut.max)||mut.max<0)break;
          const ctl=mut.controller||controller;
          updated={...updated,blockLimits:[...(updated.blockLimits||[]),
            {controller:ctl,max:mut.max,combat:updated.combatOrdinal||1,sourceName:mut.sourceName||null}]};
          logs.push(`[Combat] ${mut.sourceName?`"${mut.sourceName}": `:''}each opponent of ${labelFor(ctl)} can't block with more than ${mut.max} creature${mut.max===1?'':'s'} this combat.`);
          break;
        }
        case 'REQUIRE_ATTACKS': {
          if(!['thisTurn','untilNextTurn'].includes(mut.duration))break;
          const sourceController=mut.controller||controller;
          updated.attackRequirements=[...(updated.attackRequirements||[]),{controller:sourceController,duration:mut.duration,otherPlayer:!!mut.otherPlayer}];
          logs.push(`[Combat] ${mut.sourceName||labelFor(sourceController)}: opponents' creatures must attack if able${mut.otherPlayer?' and attack another player if able':''} ${mut.duration==='thisTurn'?'this turn':'until '+labelFor(sourceController)+"'s next turn"}.`);
          break;
        }
        // EDHREC cluster 149 — Soulgorger Orgg: the life lost as it entered,
        // remembered on THAT object (enteredAt) for its leaves-the-battlefield
        // half; a creature that has already left (or come back as a new
        // object) is not stamped, and its departure gained nothing.
        case 'REMEMBER_ENTRY_LIFE_LOSS': {
          const found = findPermanent(updated, mut.cardId);
          if (!found || (found.card.enteredAt ?? null) !== (mut.enteredAt ?? null)) break;
          const key = zoneKey(found.seat, 'Battlefield');
          updated[key] = updated[key].map(c => c.instanceId === mut.cardId ? { ...c, entryLifeLost: Math.max(0, Number(mut.amount) || 0) } : c);
          break;
        }
        // Master of Cruelties — the source assigns no combat damage in THIS
        // combat (services/combatResolve.js reads the combat it names).
        case 'NO_COMBAT_DAMAGE': {
          const found = findPermanent(updated, mut.cardId);
          if (!found || (found.card.enteredAt ?? null) !== (mut.enteredAt ?? null)) break;
          const key = zoneKey(found.seat, 'Battlefield');
          const combat = { turn: turnOrdinal(updated), combat: updated.combatOrdinal || 1 };
          updated[key] = updated[key].map(c => c.instanceId === mut.cardId ? { ...c, noCombatDamage: combat } : c);
          logs.push(`[Combat] "${found.card.name}" assigns no combat damage this combat.`);
          break;
        }
        case 'GOAD': {
          const ids = new Set(mut.cardIds || []);
          const goader = mut.controller || controller;
          const stamp = goadStamp(updated, goader);
          for (const key of battlefieldKeys(updated)) updated[key] = (updated[key] || []).map(c => {
            if (!ids.has(c.instanceId) || c.phasedOut || !/\bcreature\b/i.test(c.typeLine || '')) return c;
            logs.push(`[Goad] "${c.name}" is goaded by ${labelFor(goader)} until that player's next turn.`);
            return { ...c, goads: [...(c.goads || []).filter(g => g.controller !== goader), stamp] };
          });
          break;
        }
        // EDHREC cluster 563 — detain (CR 701.29): until detainer's next turn.
        case 'DETAIN': {
          const ids = new Set(mut.cardIds || (mut.cardId ? [mut.cardId] : []));
          const detainer = asSeat(mut.controller || controller, 'ai');
          const stamp = detainStamp(updated, detainer, mut.sourceId || mut.sourceName ? { instanceId: mut.sourceId, name: mut.sourceName } : null);
          for (const key of battlefieldKeys(updated)) updated[key] = (updated[key] || []).map(c => {
            if (!ids.has(c.instanceId) || c.phasedOut) return c;
            logs.push(`[Detain] "${c.name}" is detained by ${labelFor(detainer)} until ${labelFor(detainer)}'s next turn${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
            return { ...c, detains: [...(c.detains || []).filter(d => d.controller !== detainer), stamp] };
          });
          break;
        }
        case 'TRANSFORM': {
          const found=findPermanent(updated,mut.cardId);
          if(!found)break;
          // EDHREC cluster 534 — a daybound or nightbound permanent transforms
          // only as day and night change (CR 702.145b/e; engine/dayNight.js).
          if(isDayNightBound(found.card)&&!hasLostAllAbilities(computeStatics(updated),found.card)){
            if(!found.card.phasedOut)logs.push(`"${found.card.name}" can't transform — only day and night turn it.`);
            break;
          }
          const changed=transformPermanent(found.card,mut);
          if(changed===found.card)break;
          // EDHREC cluster 483 — "you may transform" asked as it applies (Search
          // for Azcanta, once its graveyard holds seven): a human answers (the
          // 'acceptOffer' resumer, the rest of the batch parked behind it); an
          // engine seat transforms.
          if(mut.optional&&mut.accepted===undefined&&seatIsHuman(updated,found.seat)&&!updated.pendingCardPick&&!updated.pendingResolutionChoice&&!updated.pendingAsEntersChoice){
            const name=mut.sourceName||found.card.name;
            updated.pendingResolutionChoice={type:'resolutionChoice',kind:'options',controller:found.seat,who:found.seat,audience:found.seat,sourceCardName:name,
              choiceLabel:'Transform?',choiceNote:`"${String(found.card.name).split(' // ')[0]}": you may transform it into "${changed.name}".`,labels:[`Transform into ${changed.name}`,'Leave it'],
              min:1,max:1,resumeKey:'acceptOffer',remainingSeats:[],answers:[],
              payload:{controller:found.seat,mutation:{...mut},continuations:[],previousStack:state.stack||[],sourceName:name}};
            break;
          }
          if(mut.accepted===false){logs.push(`"${found.card.name}" does not transform.`);break;}
          updated[zoneKey(found.seat,'Battlefield')]=updated[zoneKey(found.seat,'Battlefield')].map(c=>c===found.card?changed:c);
          logs.push(`[Transform] "${found.card.name}" transforms into "${changed.name}".`);
          // EDHREC cluster 548 — "As this creature transforms into …, you get
          // an emblem with "…"" (Sephiroth, One-Winged Angel): its controller's,
          // as it turns over — no trigger, nothing to respond to.
          { const grant=quotedEmblemGrant(transformEmblemOf(changed));
            if(grant?.who==='you'){
              updated=applyMutations({...updated,logHistory:logs.splice(0)},[{type:'ADD_QUOTED_EMBLEM',controller:found.seat,text:grant.text,name:`${changed.name} Emblem`}],found.seat,{...ctx,resolvingCard:null});
              logs.push(...(updated.logHistory||[]));updated={...updated,logHistory:[]};
            } }
          // EDHREC cluster 534 — "Whenever this creature transforms into …" (Ravager of the Fells).
          // EDHREC cluster 548 — or an Equipment on it hears it (Neglected Heirloom).
          if(transformHeard(updated,changed)){
            updated=emitDayNight({...updated,logHistory:logs.splice(0)},{transformed:[changed.instanceId]},{...ctx,deferTriggerAnnouncement:true});
            logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          }
          break;
        }
        // EDHREC cluster 546 — "flip this creature" (CR 710): the permanent the
        // ability named turns upside down, the same object with its counters,
        // damage and attachments; one already flipped, gone or a new object
        // stays as it is.
        case 'FLIP': {
          const found=findPermanent(updated,mut.cardId);
          if(!found)break;
          const changed=flipPermanent(found.card,Object.hasOwn(mut,'enteredAt')?{enteredAt:mut.enteredAt}:{});
          if(changed===found.card)break;
          updated[zoneKey(found.seat,'Battlefield')]=updated[zoneKey(found.seat,'Battlefield')].map(c=>c===found.card?changed:c);
          logs.push(`[Flip] "${String(found.card.name).split(' // ')[0]}" flips into "${changed.name}".`);
          break;
        }
        case 'ANNOUNCE_UNTAP_COST': {
          updated = stackPendingUntapTriggers({ ...updated, logHistory: logs.splice(0),
            pendingUntapTriggers: [...(updated.pendingUntapTriggers || []), ...mut.triggers] });
          logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
          break;
        }
        case 'TAP_UNTAP_CARD': {
          const { cardId, tapped } = mut;
          if (!cardId) break;
          let hitName = '', nowTapped = false, replaced = false;
          for (const zone of battlefieldKeys(updated)) {
            updated[zone] = (updated[zone] || []).map(c => {
              // EDHREC cluster 136 — with `enteredAt`, only that object
              // (Westvale's untap never reaches a blinked Abbey's new object).
              if (!c.phasedOut && c.instanceId === cardId && (!Object.hasOwn(mut, 'enteredAt') || (c.enteredAt ?? null) === mut.enteredAt)) {
                hitName = c.name;
                const shouldTap = mut.asItIs ? c.tapped : tapped !== undefined ? tapped : !c.tapped;
                const next = mut.asItIs || !shouldTap && c.tapped && neverUntaps(updated, c) ? c : shouldTap ? { ...c, tapped: true } : attemptUntap(c, logs);
                nowTapped = next.tapped; replaced = !shouldTap && nowTapped;
                return {
                  ...next,
                  // 0.6.7 M4 — "they don't untap during their controller's NEXT
                  // untap step". The flag rides the tap that caused it, so the
                  // two halves of the sentence cannot be applied separately.
                  ...(mut.skipNextUntap ? { skipNextUntap: true } : {})
                };
              }
              return c;
            });
          }
          if (hitName && mut.asItIs) logs.push(`"${hitName}" won't untap during its controller's next untap step.`);
          else if (hitName && !replaced) logs.push(`"${hitName}" is ${nowTapped ? 'tapped' : 'untapped'}.`);
          break;
        }

        case 'LOG_MESSAGE': {
          if (mut.message) logs.push(mut.message);
          break;
        }

        // --- Scripted-effect-only mutations (not in the LLM schema) ---

        // EDHREC cluster 161 — a delayed "at the beginning of the next end
        // step" record written by an effect (The Scarab God's return to hand).
        // EDHREC cluster 529 — "When that creature dies, its owner loses the
        // game." (The Deck of Many Things' 20): the watch on the creature its
        // ability just put onto the battlefield, while it is that object
        // (events.js stacks the delayed trigger when it dies and drops the
        // stamp when it leaves).
        // EDHREC cluster 546 — "Whenever that creature deals combat damage to a
        // player this combat, this creature becomes prepared." (Stensian
        // Sanguinist): the watch on the creature its ability targeted, while it
        // is that object and for this combat only (events.js stacks the
        // delayed trigger; the stamp goes with the turn or the object).
        case 'WATCH_COMBAT_HIT': {
          const hit = findPermanent(updated, mut.cardId);
          if (!hit || hit.card.phasedOut || (hit.card.enteredAt ?? null) !== (mut.enteredAt ?? null)) break;
          const key = zoneKey(hit.seat, 'Battlefield');
          const watch = { controller: asSeat(mut.controller || controller, 'ai'), sourceId: mut.sourceId, sourceEnteredAt: mut.sourceEnteredAt ?? null,
            sourceName: mut.sourceName || 'The ability', turn: turnOrdinal(updated), combat: updated.combatOrdinal || 0 };
          updated = { ...updated, [key]: updated[key].map(c => c !== hit.card ? c : { ...c, combatHitPrepares: [...(c.combatHitPrepares || []), watch] }) };
          logs.push(`"${hit.card.name}": whenever it deals combat damage to a player this combat, "${String(watch.sourceName).split(' // ')[0]}" becomes prepared.`);
          break;
        }
        // EDHREC cluster 547 — "When this creature dies this turn, return it
        // to the battlefield transformed under your control." (Golden
        // Guardian): the watch on that object for this turn (events.js stacks
        // the delayed trigger when it dies and drops the stamp when it leaves).
        case 'WATCH_DEATH_RETURN_TRANSFORMED': {
          const hit = findPermanent(updated, mut.cardId);
          if (!hit || hit.card.phasedOut || (hit.card.enteredAt ?? null) !== (mut.enteredAt ?? null)) break;
          const key = zoneKey(hit.seat, 'Battlefield');
          updated = { ...updated, [key]: updated[key].map(c => c !== hit.card ? c
            : { ...c, diesReturnsTransformed: { controller: asSeat(mut.controller || controller, 'ai'), turn: turnOrdinal(updated), sourceName: mut.sourceName || 'The ability' } }) };
          logs.push(`"${hit.card.name}": when it dies this turn, it returns transformed${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }
        case 'WATCH_DEATH_LOSS': {
          const hit = findPermanent(updated, mut.cardId);
          if (!hit || hit.card.phasedOut) break;
          const key = zoneKey(hit.seat, 'Battlefield'), owner = ownerOf(hit.card, hit.seat);
          updated = { ...updated, [key]: updated[key].map(c => c !== hit.card ? c
            : { ...c, diesOwnerLoses: { controller: asSeat(mut.controller || controller, 'ai'), owner, sourceName: mut.sourceName || 'The ability' } }) };
          logs.push(`"${hit.card.name}": when it dies, ${labelFor(owner)} loses the game${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }
        // EDHREC cluster 547 — "it gains rebound" (Ojer Pakpatiq, Deepest
        // Epoch): the spell on the stack is stamped for THIS cast; it is exiled
        // as it resolves and its controller may cast it at their next upkeep
        // (engine/rebound.js). A spell that has left the stack gains nothing.
        case 'GRANT_SPELL_REBOUND': {
          const at = (updated.stack || []).findIndex(i => i.instanceId === mut.stackId && !i.card?.isCopy);
          if (at === -1) break;
          const item = updated.stack[at];
          updated = { ...updated, stack: updated.stack.map((i, idx) => idx === at ? { ...i, card: { ...i.card, grantedReboundCast: i.instanceId } } : i) };
          logs.push(`"${item.card.name}" gains rebound${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }
        case 'SCHEDULE_DELAYED_DEPARTURE': {
          // EDHREC cluster 323 — or a sweep of what a source exiled (Glimpse the Impossible).
          // EDHREC cluster 334 — or an untap of lands, which names no card (Teferi, Hero of Dominaria).
          if (!mut.record?.cardId && !mut.record?.exiledWith && mut.record?.action !== 'untapLands') break;
          // EDHREC cluster 548 — a transform at the next upkeep waits for the next turn's (`since`).
          updated = { ...updated, delayedDepartures: [...(updated.delayedDepartures || []), { ...mut.record, controller: asSeat(mut.record.controller || controller, 'ai'),
            ...(mut.record.action === 'transform' ? { since: turnOrdinal(updated) } : {}) }] };
          logs.push(mut.record.action === 'transform'
            ? `[Delayed] "${mut.record.sourceName || 'The permanent'}" transforms at the beginning of the next upkeep.`
            : mut.record.action === 'untapLands'
            ? `[Delayed] "${mut.record.sourceName}": at the beginning of the next end step, up to ${mut.record.amount} lands untap.`
            : mut.record.action === 'exiledWithToGraveyardTokens'
            ? `[Delayed] "${mut.record.sourceName || 'The spell'}": at the beginning of the next end step, the cards still exiled go to the graveyard.`
            // EDHREC cluster 532 — Mnemonic Betrayal.
            : mut.record.action === 'exiledWithToGraveyards'
            ? `[Delayed] "${mut.record.sourceName}": at the beginning of the next end step, the cards still exiled return to their owners' graveyards.`
            // EDHREC cluster 532 — Dragonhawk, Fate's Tempest.
            : mut.record.action === 'exiledWithBurn'
            ? `[Delayed] "${mut.record.sourceName}": at the beginning of ${labelFor(asSeat(mut.record.controller || controller, 'ai'))}'s next end step, it deals ${mut.record.amount} damage to each opponent for each of those cards still exiled.`
            // EDHREC cluster 547 — Conqueror's Galleon.
            : mut.record.action === 'exileReturnTransformed'
            ? `[Delayed] "${mut.record.sourceName}" will be exiled at end of combat, then return transformed.`
            // The permanent an instruction named (In Thrall to the Pit, Dragon Mask).
            : mut.record.targetName
            ? `[Delayed] "${mut.record.targetName}" ${mut.record.action === 'hand' ? "returns to its owner's hand" : mut.record.action === 'exile' ? 'is exiled' : 'is sacrificed'} at the beginning of the next end step ("${mut.record.sourceName}").`
            : `[Delayed] "${mut.record.sourceName || 'The card'}" returns to its owner's hand at the beginning of the next end step.`);
          break;
        }
        case 'SCHEDULE_UPKEEP_PAYMENT':
          updated=scheduleUpkeepPayment(updated,{controller:mut.controller||controller,manaCost:mut.manaCost,sourceName:mut.sourceName});
          break;

        case 'SCHEDULE_UPKEEP_DRAW':
          updated = scheduleUpkeepDraw(updated, { controller: mut.controller || controller,
            who: mut.who || controller, amount: mut.amount, sourceName: mut.sourceName, optional: !!mut.optional });
          break;
        // EDHREC cluster 542 — "End the turn." (Sundial of the Infinite, CR
        // 723.1). Every object on the stack is exiled — a spell's card to its
        // owner's exile, an ability or a copy ceases to exist, and the
        // resolving spell itself is exiled by the disposal below; every
        // creature is removed from combat; the abilities that had triggered
        // but were not yet on the stack are gone; and the phases and steps
        // the turn still held are skipped. The batch then goes straight to
        // the cleanup step (after the loop): nobody receives priority, the
        // end step never begins — so nothing triggers "at the beginning of
        // the end step" this turn, and what waits for the next end step keeps
        // waiting — the active player discards to hand size, and damage and
        // "until end of turn" effects end.
        case 'END_TURN': {
          const exiledNames = [];
          for (const item of [...(updated.stack || [])]) {
            updated = rememberCopiedStackItem(updated, item);
            const spell = item.card, owner = ownerOf(spell, item.controller);
            const isCard = !!spell && !item.isCopy && !item.isTrigger && !item.isAbility && !spell.isCopy && !spell.isToken && !spell.isAbility && !spell.isTrigger &&
              spell.typeLine !== 'Activated Ability' && spell.typeLine !== 'Triggered Ability';
            if (isCard && !isEliminated(updated, owner)) {
              const key = zoneKey(owner, 'Exile');
              updated[key] = [...(updated[key] || []), restoreCastFace(endBestow(spell))];
              exiledNames.push(spell.name);
            }
          }
          updated.stack = [];
          exileResolvingSpell = true;
          for (const zone of battlefieldKeys(updated)) {
            updated[zone] = (updated[zone] || []).map(c => {
              if (!c.attacking && !c.blocking && !c.blockedBy?.length && !c.proposedAttack && !c.attackingPlayer && !c.attackingWalkerId && !c.bandId) return c;
              const next = { ...c, attacking: false, proposedAttack: false, blocking: null, blockedBy: [] };
              delete next.attackingPlayer; delete next.attackingWalkerId; delete next.attackingWalkerEnteredAt; delete next.proposedDefender; delete next.proposedWalkerId;
              delete next.bandId; delete next.proposedBandId;
              return next;
            });
          }
          updated.phaseQueue = [];
          updated.extraCombats = [];
          delete updated.extraPhases;
          updated.extraEndSteps = 0;
          updated.pendingCombatDamage = null;
          updated.pendingCombatUntap = null;
          delete updated.pendingCombatRules;
          delete updated.combatRules;
          delete updated.pendingUntapTriggers;
          delete updated.pendingTappedTriggers;
          logs.push(`[Turn] ${mut.sourceName ? `"${mut.sourceName}"` : 'An effect'} ends the turn${exiledNames.length ? ` — ${exiledNames.map(n => `"${n}"`).join(', ')} ${exiledNames.length > 1 ? 'are' : 'is'} exiled from the stack` : ''}.`);
          turnEnded = true;
          break;
        }
        case 'EXILE_STACK_SPELLS': {
          const ids = new Set(mut.stackItemIds || []);
          const targets = (updated.stack || []).filter(item => ids.has(item.instanceId) && matchesCounterFilter(item, { any: true }));
          for (const target of targets) {
            updated = rememberCopiedStackItem(updated, target);
            updated.stack = updated.stack.filter(i => i.instanceId !== target.instanceId);
            const card = target.card, owner = ownerOf(card, target.controller);
            if (!target.isCopy && !card.isCopy && !card.isToken && !isEliminated(updated, owner)) {
              const key = zoneKey(owner, 'Exile');
              updated[key] = [...(updated[key] || []), restoreCastFace(endBestow(card))];
            }
            logs.push(`[Exile] "${card.name}" is exiled from the stack${target.isCopy || card.isCopy ? '; its copy ceases to exist' : ''}.`);
          }
          if (!targets.length) logs.push('[Exile] No spells are exiled from the stack.');
          break;
        }
        case 'COUNTER_STACK_ITEM': {
          const { stackItemId, filter, filterText } = mut;
          const stack = updated.stack || [];

          // 0.3.3 U3: a compiled counterspell may arrive with no target id.
          // By the time mutations apply, the counterspell itself has already
          // been popped, so the top of the stack is the default target.
          let target = null;
          if (stackItemId) {
            target = stack.find(s => s.instanceId === stackItemId || s.card?.instanceId === stackItemId) || null;
          }
          if (!target && !stackItemId) target = stack[stack.length - 1] || null;

          if (!target) {
            logs.push('The targeted spell was no longer on the stack.');
            break;
          }

          // Restriction check. A counter that cannot legally hit what it is
          // pointed at does nothing — countering the WRONG spell is worse than
          // countering none, and much harder to spot in a log.
          if (filter && !matchesCounterFilter(target, filter, updated, asSeat(controller, 'player'))) {
            logs.push(`"${target.card?.name || 'The spell'}" is not a legal target for this counter (${filterText || 'restricted'}); nothing is countered.`);
            break;
          }
          if(mut.ifTargetColor && !cardColors(target.card).has(mut.ifTargetColor)) {
            logs.push(`"${target.card?.name || 'The spell'}" is not ${mut.ifTargetColor}; nothing is countered.`);
            break;
          }
          // An uncounterable spell is still a legal target. Mana Drain's
          // delayed effect happens even when the counter cannot (CR 609.3).
          // EDHREC cluster 311 — Mana Sculpt's mana only with a Wizard.
          const manaGate = !mut.manaIfSubtype || (updated[zoneKey(asSeat(controller, 'ai'), 'Battlefield')] || []).some(c => !c.phasedOut &&
            new RegExp(`\\b${mut.manaIfSubtype}\\b`, 'i').test(c.typeLine || ''));
          if (mut.manaAtNextMain && manaGate && !target.countered) {
            const amount = spellManaValue(target.card);
            updated.delayedMana = [...(updated.delayedMana || []), {
              controller, sourceName: mut.sourceName, amount
            }];
            logs.push(`[Delayed mana] "${mut.sourceName}": ${labelFor(controller)} will get ${amount}×{C} at the beginning of their next main phase ("${target.card?.name}", mana value ${amount}).`);
          }
          if (mut.drawAtNextUpkeep && !target.countered) updated = scheduleUpkeepDraw(updated, {
            controller, who: target.controller, amount: mut.drawAtNextUpkeep, optional: true, sourceName: mut.sourceName });
          const applyLifeRider = () => {
            if (!mut.lifeLossCreatures || target.countered) return;
            const map = computeStatics(updated);
            const amount = (updated[zoneKey(controller, 'Battlefield')] || []).filter(c =>
              !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, map))).length;
            updated = applyMutations({ ...updated, logHistory: [] },
              [{ type: 'CHANGE_LIFE', target: target.controller, amount: -amount }], controller, { ...ctx, resolvingCard: null, deferStateBasedActions: true });
            logs.push(...updated.logHistory); updated.logHistory = [];
          };
          const applySplicedDiscard = () => {
            if (!mut.discardSpliced || target.countered || isEliminated(updated, target.controller)) return;
            const splicedNames = new Set((target.spliced || []).map(s => String(s.name || '').toLowerCase()).filter(Boolean));
            const oppSeat = target.controller;
            const hand = updated[zoneKey(oppSeat, 'Hand')] || [];
            logs.push(`[Reveal] ${labelFor(oppSeat)} reveals their hand (${hand.length ? hand.map(c => `"${c.name}"`).join(', ') : 'empty'}).`);
            const matching = splicedNames.size ? hand.filter(c => splicedNames.has(String(c.name || '').toLowerCase())) : [];
            if (!matching.length) {
              logs.push(`${labelFor(oppSeat)} discards no cards (no spliced card name matches).`);
              return;
            }
            updated = applyMutations({ ...updated, logHistory: [] },
              [{ type: 'DISCARD_SELECTED', subjects: [{ controller: oppSeat, cardIds: matching.map(c => c.instanceId) }] }],
              controller, { ...ctx, resolvingCard: null, deferStateBasedActions: true });
            logs.push(...updated.logHistory);
            updated = { ...updated, logHistory: [] };
          };
          // EDHREC — the shield is read by engine/uncounterable.js: the printed
          // property, Mistrise Village's one-shot stamp, or a static its
          // controller controls (Rhythm of the Wild, Chimil, Destiny Spinner).
          // The old whole-text regex here also shielded a PERMANENT spell whose
          // text grants the shield to OTHER spells — Rhythm of the Wild itself
          // could not be countered — and that over-claim is gone with it.
          {
            const shield = spellCantBeCountered(updated, target);
            if (shield) {
              logs.push(`"${target.card?.name}" can't be countered${shield.source ? ` ("${shield.source}")` : ''}!`);
              applyLifeRider();
              applySplicedDiscard();
              break;
            }
          }

          // Countering removes the object immediately (CR 701.5). Keeping a
          // marked object until its former resolution turn lets later effects
          // target a nonexistent spell and hides the card from its graveyard.
          updated = rememberCopiedStackItem(updated,target);
          updated.stack = (updated.stack || []).filter(item => item.instanceId !== target.instanceId);
          const card = target.card;
          const isCard = card && !target.isAbility && !target.isTrigger && !target.isCopy &&
            !card.isAbility && !card.isTrigger && !card.isCopy &&
            !/^(?:Activated|Triggered) Ability$/i.test(card.typeLine || '');
          if (isCard) {
            const owner = ownerOf(card, target.controller);
            if (!isEliminated(updated, owner)) {
              // EDHREC — Force of Negation's rider exiles the countered spell.
              const toExile = target.exileOnResolve || castExileFor(target.card) || mut.exileInstead === true || Number(mut.suspendInstead) > 0;
              // EDHREC cluster 311 — Remand's hand and Memory Lapse's library
              // top (an exile the spell's own cast imposes still wins).
              const elsewhere = !toExile && (mut.handInstead ? 'Hand' : mut.libraryTopInstead ? 'Library' : null);
              const destination = zoneKey(owner, toExile ? 'Exile' : elsewhere || 'Graveyard');
              const filed = restoreCastFace(endBestow(card));
              // EDHREC cluster 270 — Delay: exiled with time counters, and it
              // gains suspend if it has none (engine/suspend.js takes it on).
              const suspendedCard = Number(mut.suspendInstead) > 0 ? { ...filed, counters: { ...normalizeCounters(filed), time: Number(mut.suspendInstead) },
                ...(hasSuspend(filed) ? {} : { keywords: [...(filed.keywords || []), 'Suspend'] }) } : filed;
              const placed = elsewhere ? pastCommandZone([suspendedCard], elsewhere.toLowerCase(), target.controller) : [suspendedCard];
              updated[destination] = elsewhere === 'Library' ? [...placed, ...(updated[destination] || [])] : [...(updated[destination] || []), ...placed];
            }
          }
          const counteredTo = Number(mut.suspendInstead) > 0 ? ` for exile with ${mut.suspendInstead} time counters on it` : (target.exileOnResolve || mut.exileInstead === true || castExileFor(target.card)) ? ' for exile'
            : mut.handInstead ? ' for its owner’s hand' : mut.libraryTopInstead ? ' for the top of its owner’s library' : ' for its owner’s graveyard';
          logs.push(`"${card?.name}" is countered and leaves the stack${isCard ? counteredTo : ''}.`);
          // EDHREC cluster 311 — Render Silent: its controller can't cast spells this turn.
          if (mut.castLockThisTurn && !isEliminated(updated, target.controller)) {
            updated.castLockThisTurn = [...(updated.castLockThisTurn || []), { seat: target.controller, self: true, scope: 'spells', source: mut.sourceName || null }];
            logs.push(`${labelFor(target.controller)} can't cast spells this turn${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          }
          applyLifeRider();
          applySplicedDiscard();
          // EDHREC cluster 178 — "Whenever a spell or ability you control
          // counters a spell" (Baral): a spell, not an ability, was countered.
          if (!target.isAbility && !target.isTrigger && !card?.isAbility && !card?.isTrigger) {
            // "If a creature spell you cast this turn was countered by a spell or ability an opponent controlled".
            if (target.castBy && target.castBy !== asSeat(controller, 'ai') && /\bcreature\b/i.test(card?.typeLine || ''))
              updated.creatureSpellCounteredThisTurn = { ...(updated.creatureSpellCounteredThisTurn || {}), [target.castBy]: true };
            const eventCtx = { ...ctx, forceStackTriggers: true, deferTriggerAnnouncement: true };
            updated = emitEvent({ ...updated, logHistory: logs.splice(0) }, { type: 'spellCountered', controller, subject: card }, eventCtx).state;
            logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
          }
          break;
        }

        // 0.8.4 S16 — a COPY of a spell on the stack (CR 707.10). Dualcaster
        // Mage, Reflections of Littjara, Twincast, Narset's Reversal. The copy
        // is a fresh stack object under the COPIER's control: the same card
        // data marked `isCopy`, a fresh id on both the item and its card (so
        // a counterspell or a MOVE_CARD naming the original cannot find the
        // copy, and vice versa), the original's targets and cast choices
        // (modes, X, kicker — CR 707.10) unless `newTargetId` replaces the
        // ONE target, and none of the original's cast facts (flashback's
        // exile, the zone it was cast from, evoke): a copy was never cast.
        // It lands ON TOP, above the original, so it resolves first. Every
        // disposal site reads `isCopy` and drops the copy instead of binning
        // it — see the applier's own fallback below and resolution.js.
        //
        // `returnToHand` is Narset's Reversal's rider: the ORIGINAL leaves the
        // stack for its owner's hand once the copy exists. An original that
        // is itself a copy ceases to exist instead (it has no hand to go to).
        // EDHREC cluster 272 — Wandering Archaic's declined tax: a copy
        // trigger for the spell above it; its controller may copy the spell
        // (copyTriggerResolution.js, kind 'mayCopy').
        case 'STACK_SPELL_COPY': {
          const copier = mut.controller || controller;
          const original = (updated.stack || []).find(i => i.card?.instanceId === mut.spellId && !i.isTrigger && !i.isAbility && !i.card?.isTrigger && !i.card?.isAbility);
          if (!original || original.countered || isEliminated(updated, copier)) {
            logs.push(`"${mut.sourceName}": the spell is no longer on the stack — nothing to copy.`);
            break;
          }
          const source = (mut.sourceId && findPermanent(updated, mut.sourceId)?.card) || { name: mut.sourceName };
          updated = { ...updated, stack: [...updated.stack, { instanceId: generateInstanceId('trigger'), controller: copier, isTrigger: true,
            card: { instanceId: generateInstanceId('trigger_card'), name: `${mut.sourceName} Trigger`, typeLine: 'Triggered Ability', isTrigger: true,
              originalCard: source, copyInstruction: { kind: 'mayCopy', original },
              rulesText: 'You may copy the spell. You may choose new targets for the copy.' } }] };
          logs.push(`[Trigger] "${mut.sourceName}": ${labelFor(copier)} may copy "${original.card.name}".`);
          break;
        }
        // EDHREC cluster 396 — Bonus Round: until end of turn, each instant or
        // sorcery spell a player casts is copied by that player (events.js).
        case 'GRANT_TURN_SPELL_COPIES': {
          updated.turnSpellCopies = [...(updated.turnSpellCopies || []).filter(g => g.turn === turnOrdinal(updated)),
            { turn: turnOrdinal(updated), sourceName: mut.sourceName || null }];
          logs.push(`Until end of turn, each player copies each instant and sorcery spell they cast${mut.sourceName ? ` ("${mut.sourceName}")` : ''}.`);
          break;
        }
        case 'COPY_SPELL': {
          const stack = updated.stack || [];
          const copier = mut.controller || controller;
          const src = mut.stackItemId
            ? stack.find(s => s.instanceId === mut.stackItemId || s.card?.instanceId === mut.stackItemId)
            : null;
          if (!src || !src.card || src.card.isTrigger || src.card.isAbility || src.isTrigger || src.isAbility) {
            logs.push('The spell to copy was no longer on the stack — nothing is copied.');
            break;
          }
          // EDHREC cluster 163 — a copy count (Thousand-Year Storm) and Twinning
          // Staff's "that many times plus an additional time", once per copy
          // event; every copy takes the same new target, if any.
          // `returnOnly`: the copies were already made one by one, each with its
          // own targets (copyTriggerResolution.js); only the return is left.
          const staffs = mut.returnOnly ? { count: 0 } : twinningExtraCopies(updated, copier);
          const times = mut.returnOnly ? 0 : Math.max(1, Number(mut.times) || 1) + staffs.count;
          if (staffs.count) logs.push(`[Replacement] ${staffs.names.map(n => `"${n}"`).join(', ')}: ${times - staffs.count} cop${times - staffs.count === 1 ? 'y' : 'ies'} of "${src.card.name}" become${times - staffs.count === 1 ? 's' : ''} ${times}.`);
          const everywhere = allOf(updated, 'Battlefield');
          let nextStack = [...stack];
          for (let copyIndex = 0; copyIndex < times; copyIndex++) {
            const copyId = generateInstanceId('copy');
            const copyCard = { ...src.card, instanceId: `${copyId}_card`, isCopy: true, owner: copier,
              // EDHREC cluster 396 — Fork: "except that the copy is red".
              ...(Array.isArray(mut.copyColors) ? { colors: [...mut.copyColors] } : {}),
              // EDHREC cluster 313 — "except the copy isn't legendary" (Storm of Saruman).
              ...(mut.notLegendary ? { typeLine: String(src.card.typeLine || '').replace(/\bLegendary\s+/i, '') } : {}),
              // EDHREC cluster 272 — Nalfeshnee: a permanent spell's copy
              // gains haste and is sacrificed at the next end step.
              ...(mut.permanentRider && isPermanentCard(src.card) ? { copyTokenRider: true } : {}) };
            delete copyCard.castPermission;
            delete copyCard.suspendHaste;
            const singleTarget = !src.chosenModes && !src.targetGroups &&
              !(src.spliced?.some(sp => sp.targetCardId || sp.targetCardIds?.length || sp.modeTargets?.length)) &&
              (!Array.isArray(src.targetCardIds) || src.targetCardIds.length <= 1);
            let newTarget = mut.newTargetId && singleTarget
              ? everywhere.find(c => c.instanceId === mut.newTargetId) || null : null;
            // EDHREC cluster 67 — a new target in a GRAVEYARD (Sevinne's
            // Reclamation's copy): the card's graveyard identity rides the copy
            // so the return rung follows that exact visit to the zone.
            const graveyardTarget = mut.newTargetId && singleTarget && mut.newTargetZone === 'graveyard'
              ? seatsOf(updated).flatMap(s => updated[zoneKey(s, 'Graveyard')] || []).find(c => c.instanceId === mut.newTargetId) || null : null;
            if(newTarget&&isAura(copyCard)){
              const hostController=findPermanent(updated,newTarget.instanceId)?.seat,statics=computeStatics(updated);
              if(newTarget.phasedOut||!canEnchant(copyCard,newTarget,statics,{state:updated,auraController:copier,hostController})||
                !canTarget(copyCard,copier,newTarget,hostController,statics))newTarget=null;
            }
            const copy = {
              ...src,
              instanceId: copyId,
              card: copyCard,
              controller: copier,
              countered: false,
              isCopy: true,
              targetCardId: newTarget ? newTarget.instanceId : graveyardTarget ? graveyardTarget.instanceId : (src.targetCardId ?? null),
              ...(src.spliced?.length ? { spliced: src.spliced.map(sp => ({ ...sp })) } : {}),
              ...(newTarget && Array.isArray(src.targetCardIds) ? { targetCardIds: [newTarget.instanceId] } : {}),
              // The new target is followed through ITS visit to the battlefield, not the old one's: every such copy fizzled.
              ...(newTarget ? Object.fromEntries(['spellTargetEnteredAt', 'targetEnteredAt'].filter(k => src[k] !== undefined).map(k => [k, newTarget.enteredAt ?? null])) : {}),
              ...(graveyardTarget ? { targetGraveyardObjectId: mut.newTargetGraveyardObjectId ?? graveyardTarget.graveyardObjectId ?? null } : {})
            };
            ['exileOnResolve', 'castFrom', 'castBy', 'evoked', 'isCommander', 'copyNewTargetId', 'observedTargets']
              .forEach(k => { delete copy[k]; });
            nextStack = [...nextStack, copy];
            logs.push(`[Copy] ${labelFor(copier)} copies "${src.card.name}"${mut.sourceName ? ` with "${mut.sourceName}"` : ''}` +
              `${newTarget || graveyardTarget ? ` — the copy targets "${(newTarget || graveyardTarget).name}"` : ''}. The copy is on top of the Stack.`);
            updated=emitSpellCopy({...updated,stack:nextStack,logHistory:[]},copy,ctx);
            logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
            nextStack = updated.stack || nextStack;
          }
          if (mut.returnToHand) {
            nextStack = nextStack.filter(s => s.instanceId !== src.instanceId);
            if (src.isCopy) {
              logs.push(`The original "${src.card.name}" was itself a copy and ceases to exist.`);
            } else {
              const owner = ownerOf(src.card, src.controller);
              const handKey = zoneKey(owner, 'Hand');
              // The cast's stamps stay on the stack it left: a card back in a
              // hand is not kicked, has no X and is not overloaded.
              const back = { ...restoreCastFace(endBestow(src.card)) };
              ['xValue', 'isKicked', 'isOverloaded', 'timesKicked', 'squadCount'].forEach(k => { delete back[k]; });
              // EDHREC cluster 133 — a spell cast by flashback that would
              // leave the stack goes to exile instead (CR 702.34a).
              if ((src.exileOnResolve && src.exileScope !== 'graveyard') || castExileFor(src.card, 'hand')) {
                const exKey = zoneKey(owner, 'Exile');
                updated[exKey] = [...(updated[exKey] || []), back];
                logs.push(`"${src.card.name}" would leave the stack — it is exiled instead (its casting permission).`);
              } else {
                const kept = pastCommandZone([back], 'hand', src.controller);
                updated[handKey] = [...(updated[handKey] || []), ...kept];
                if (kept.length) logs.push(`"${src.card.name}" is returned to ${labelFor(owner)}'s hand.`);
              }
            }
          }
          updated={...updated,stack:nextStack};
          break;
        }

        // 0.7.0 P7 — a crewed Vehicle becomes an artifact creature until end of
        // turn (CR 702.122b). One write site; `cleanBattlefield` is the one
        // restore. Idempotent: crewing an already-crewed Vehicle is legal and
        // must not stack a second "Creature" onto its type line, and must not
        // overwrite the ORIGINAL line with the crewed one.
        // EDHREC cluster 236 — saddle: the Mount becomes saddled until end of
        // turn (engine/saddle.js), adding the creatures that saddled it. The
        // object that activated it only: a Mount that left and came back is
        // a new object (CR 400.7).
        // EDHREC cluster 237 — suspect (engine/suspect.js): a creature on the
        // battlefield becomes suspected; UNSUSPECT_ALL ends every suspicion.
        case 'SUSPECT': {
          const found = findPermanent(updated, mut.cardId);
          if (!found || found.card.phasedOut || !/\bcreature\b/i.test(effectiveTypeLine(found.card, computeStatics(updated)))) {
            logs.push(`${mut.sourceName ? `"${mut.sourceName}"` : 'The effect'} suspects nothing: that creature is no longer on the battlefield.`);
            break;
          }
          const key = zoneKey(found.seat, 'Battlefield');
          if (!found.card.suspected) updated[key] = updated[key].map(c => c.instanceId === mut.cardId ? { ...c, suspected: true } : c);
          logs.push(`[Suspect] "${found.card.name}" is suspected: it has menace and can't block.`);
          break;
        }
        case 'UNSUSPECT_ALL': {
          const cleared = [];
          for (const zone of battlefieldKeys(updated)) updated[zone] = (updated[zone] || []).map(c => {
            if (!c.suspected) return c;
            cleared.push(c.name);
            const rest = { ...c };
            delete rest.suspected;
            return rest;
          });
          logs.push(cleared.length ? `[Suspect] ${cleared.map(n => `"${n}"`).join(', ')} ${cleared.length === 1 ? 'is' : 'are'} no longer suspected.` : '[Suspect] No creature was suspected.');
          break;
        }
        case 'SADDLE': {
          const ordinal = turnOrdinal(updated);
          let saddled = false;
          for (const zone of battlefieldKeys(updated)) {
            updated[zone] = (updated[zone] || []).map(c => {
              if (c.instanceId !== mut.cardId || (mut.enteredAt != null && c.enteredAt != null && c.enteredAt !== mut.enteredAt)) return c;
              saddled = true;
              const before = c.saddledTurn === ordinal ? c.saddledBy || [] : [];
              return { ...c, saddledTurn: ordinal, saddledBy: [...new Set([...before, ...(mut.by || [])])] };
            });
          }
          logs.push(saddled ? `"${mut.sourceName || 'A Mount'}" becomes saddled until end of turn.`
            : `"${mut.sourceName || 'A Mount'}" is no longer on the battlefield and does not become saddled.`);
          break;
        }

        case 'BECOME_CREATURE': {
          const idSet = new Set(mut.cardIds || []);
          for (const zone of battlefieldKeys(updated)) {
            updated[zone] = (updated[zone] || []).map(c => {
              if (!idSet.has(c.instanceId)) return c;
              if (/\bcreature\b/i.test(c.typeLine || '') && /\bartifact\b/i.test(c.typeLine || '')) {
                return { ...c, crewedThisTurn: true };
              }
              return {
                ...c,
                originalTypeLine: c.originalTypeLine ?? c.typeLine,
                typeLine: addTypesToLine(c.typeLine, ['Artifact','Creature']),
                crewedThisTurn: true
              };
            });
          }
          // EDHREC cluster 388 — or animated with no one crewing it (Mech Hangar).
          logs.push(`"${mut.sourceName || 'A Vehicle'}" ${mut.notCrewed ? 'becomes' : 'is crewed and becomes'} an artifact creature until end of turn.`);
          break;
        }

        // 0.7.10 Y1 — ANIMATION: the verb `BECOME_CREATURE` looks like and is
        // not.
        //
        // Reported live: Cyberdrive Awakener's ETB resolved, named the right
        // four artifacts, and left every one of them a noncreature — "did not
        // let me attack with my mana rocks". The enactor's own reasoning was
        // exactly right ("Each becomes a 4/4 artifact creature until end of
        // turn (and gains flying from Cyberdrive Awakener's static ability)"),
        // and it emitted one LOG_MESSAGE because no verb existed. It even said
        // why it thought that was fine: "Continuous animation effects are
        // tracked by the game engine's layer system." They were not.
        //
        // BECOME_CREATURE could not have served it. That case is CREW
        // (CR 702.122b): it hardcodes a crew log line, stamps `crewedThisTurn`,
        // and never touches power or toughness — a Vehicle prints its own.
        // Animation SETS a base P/T the permanent does not have, which is the
        // whole difference and the reason this is a second case rather than a
        // widened first one.
        //
        // The teardown already existed. `stripUntilEndOfTurn` has restored
        // originalTypeLine/originalPower/originalToughness since 0.7.9 W8 — the
        // undo was written for crew and the do was never written for anything
        // else. Nothing new is needed at end of turn.
        case 'SET_TEMP_CHARACTERISTICS': {
          const ids=new Set(mut.cardIds||[]),timestamp=nextEffectTimestamp(updated);
          // EDHREC cluster 338 — until its controller's next turn: kept by the end-of-turn sweep.
          const effect={timestamp,...(mut.untilNextTurn?{expiresAtTurn:windowExpiry(updated,asSeat(mut.controller||controller,'ai'),'endOfNextTurn'),seat:asSeat(mut.controller||controller,'ai')}:{}),
            ...(Array.isArray(mut.addTypes)?{addTypes:mut.addTypes}:{}),
            ...(Array.isArray(mut.addCreatureSubtypes)?{addCreatureSubtypes:mut.addCreatureSubtypes}:{}),
            ...(mut.allCreatureTypes?{allCreatureTypes:true}:{}),
            // EDHREC cluster 348 — all abilities lost, maybe a colour and a creature type set (statics reads them).
            ...(mut.loseAbilities?{loseAbilities:true}:{}),
            ...(Array.isArray(mut.colorOverride)?{colorOverride:mut.colorOverride}:{}),
            ...(Array.isArray(mut.setSubtypes)?{setSubtypes:mut.setSubtypes}:{}),
            ...(Number.isFinite(mut.power)&&Number.isFinite(mut.toughness)?{power:mut.power,toughness:mut.toughness}:{}),
            // EDHREC cluster 555 — a P/T change (statics reads it; Fungi Cavern's -4/-0).
            ...(Number.isFinite(mut.powerDelta)||Number.isFinite(mut.toughnessDelta)?{powerDelta:Number(mut.powerDelta)||0,toughnessDelta:Number(mut.toughnessDelta)||0}:{})};
          updated.entryOrdinal=timestamp;
          for(const key of battlefieldKeys(updated))updated[key]=(updated[key]||[]).map(c=>ids.has(c.instanceId)&&!c.phasedOut?
            {...c,tempCharacteristics:[...(c.tempCharacteristics||[]),effect]}:c);
          const until=mut.untilNextTurn?`${labelFor(asSeat(mut.controller||controller,'ai'))}'s next turn`:'end of turn';
          const sign=(n,lead)=>`${n<0||(n===0&&lead<0)?'-':'+'}${Math.abs(n)}`;
          const delta=Number.isFinite(effect.powerDelta)?`${sign(effect.powerDelta,0)}/${sign(effect.toughnessDelta,effect.powerDelta)}`:null;
          logs.push(delta?`${battlefieldKeys(updated).flatMap(k=>updated[k]||[]).filter(c=>ids.has(c.instanceId)&&!c.phasedOut).map(c=>`"${c.name}"`).join(', ')||'Nothing'} gets ${delta} until ${until}.`
            :`Temporary characteristics apply to ${ids.size} permanent(s) until ${until}.`);
          break;
        }

        // EDHREC cluster 216 — earthbend: the land becomes a 0/0 creature with
        // haste that's still a land, for as long as it stays (engine/earthbend.js).
        // The ability's ADD_COUNTER follows; its return rides the land.
        case 'EARTHBEND': {
          const timestamp = nextEffectTimestamp(updated); updated.entryOrdinal = timestamp;
          let named = null;
          for (const zone of battlefieldKeys(updated)) {
            updated[zone] = (updated[zone] || []).map(c => {
              if (c.instanceId !== mut.cardId || c.phasedOut || !/\bland\b/i.test(c.typeLine || '')) return c;
              named = c.name;
              return applyEarthbend(c, timestamp);
            });
          }
          if (named) logs.push(`"${named}" is earthbent: it becomes a 0/0 creature with haste that's still a land` +
            `${Number(mut.amount) > 0 ? ` and gets ${mut.amount} +1/+1 counter${Number(mut.amount) === 1 ? '' : 's'}` : ''}; when it dies or is exiled, it returns to the battlefield tapped.`);
          break;
        }

        // EDHREC cluster 261 — the turn's graveyard permission (Chainer): one
        // creature spell from its controller's graveyard, this turn only.
        case 'GRANT_GRAVEYARD_PERMISSION': {
          const seat = asSeat(mut.seat || controller, 'ai');
          updated.graveyardTurnPermissions = [...(updated.graveyardTurnPermissions || []).filter(g => g.turn === permissionTurn(updated)),
            { id: generateInstanceId('gy_permission'), seat, turn: permissionTurn(updated), ...(mut.creature ? { creature: true } : {}),
              ...(mut.unlimited ? { unlimited: true } : {}), ...(mut.lands ? { lands: true } : {}), sourceName: mut.sourceName }];
          logs.push(mut.unlimited ? `[Permission] ${labelFor(seat)} may play lands and cast spells from their graveyard this turn ("${mut.sourceName}").`
            : `[Permission] ${labelFor(seat)} may cast ${mut.creature ? 'a creature spell' : 'a spell'} from their graveyard this turn ("${mut.sourceName}").`);
          break;
        }
        // EDHREC cluster 263 — Yawgmoth's Will: this turn, a card that would go
        // to the seat's graveyard is exiled instead (graveyardReplacementCore.js).
        case 'TURN_GRAVEYARD_EXILE': {
          const seat = asSeat(mut.seat || controller, 'ai');
          updated.turnGraveyardExiles = [...(updated.turnGraveyardExiles || []).filter(g => g.turn === permissionTurn(updated)),
            { id: generateInstanceId('gy_exile'), seat, turn: permissionTurn(updated), sourceName: mut.sourceName }];
          logs.push(`[Replacement] This turn, cards that would be put into ${labelFor(seat)}'s graveyard are exiled instead ("${mut.sourceName}").`);
          break;
        }
        // EDHREC cluster 263 — "Attach target Aura or Equipment you control to
        // target creature you control" (Codsworth, Brass Squire).
        // EDHREC cluster 540 — the family that moves them: `anyHost` lets the
        // host be a permanent its controller does not control (Ardenn's
        // "target permanent"), `playerId` names a player for an Aura with
        // enchant player, and a permanent already on its host stays as it is
        // (CR 701.3b). An illegal attach does not happen (CR 701.3a).
        case 'ATTACH_TO_TARGET': {
          const piece = findPermanent(updated, mut.attachmentId), host = mut.playerId ? null : findPermanent(updated, mut.hostId);
          const statics = computeStatics(updated);
          if (mut.playerId) {
            if (!piece || piece.card.phasedOut || piece.seat !== controller || !/\baura\b/i.test(effectiveTypeLine(piece.card, statics)) ||
                !canEnchantPlayer(piece.card, mut.playerId, updated, piece.seat, statics)) { logs.push(`"${piece?.card.name || mut.sourceName || 'The ability'}" can't be attached to ${labelFor(mut.playerId)}.`); break; }
            if (piece.card.attachedToPlayer === mut.playerId) break;
            const fieldKey = zoneKey(piece.seat, 'Battlefield');
            updated[fieldKey] = updated[fieldKey].map(c => { if (c.instanceId !== piece.card.instanceId) return c; const moved = { ...c, attachedToPlayer: mut.playerId, attachedToName: labelFor(mut.playerId) }; delete moved.attachedTo; delete moved.attachRefused; return moved; });
            logs.push(`"${piece.card.name}" is attached to ${labelFor(mut.playerId)}.`);
            break;
          }
          if (!piece || !host || piece.card.phasedOut || host.card.phasedOut || piece.seat !== controller || (!mut.anyHost && host.seat !== controller)) { logs.push(`"${mut.sourceName || 'The ability'}": nothing is attached.`); break; }
          if (piece.card.attachedTo === host.card.instanceId) break;
          const key = zoneKey(piece.seat, 'Battlefield');
          if (/\bequipment\b/i.test(piece.card.typeLine || '')) {
            if (!canAttachEquipment(piece.card, host.card, statics)) { logs.push(`"${piece.card.name}" can't be attached to "${host.card.name}".`); break; }
            const attached = attachEquipment(piece.card, host.card, updated);
            updated[key] = updated[key].map(c => c.instanceId === attached.instanceId ? attached : c);
            if (attached.attachedAt != null) updated.entryOrdinal = attached.attachedAt;
          } else if (/\baura\b/i.test(piece.card.typeLine || '')) {
            if (!canEnchant(piece.card, host.card, statics, { state: updated, auraController: piece.seat, hostController: host.seat })) { logs.push(`"${piece.card.name}" can't enchant "${host.card.name}".`); break; }
            updated[key] = updated[key].map(c => { if (c.instanceId !== piece.card.instanceId) return c; const moved = { ...c, attachedTo: host.card.instanceId, attachedToName: host.card.name }; delete moved.attachedToPlayer; return moved; });
          } else break;
          logs.push(`"${piece.card.name}" is attached to "${host.card.name}".`);
          break;
        }
        // EDHREC cluster 258 — awaken (engine/awaken.js): earthbend's
        // becoming with no return, the land an Elemental. Its counters follow.
        case 'AWAKEN': {
          const timestamp = nextEffectTimestamp(updated); updated.entryOrdinal = timestamp;
          let named = null;
          for (const zone of battlefieldKeys(updated)) {
            updated[zone] = (updated[zone] || []).map(c => {
              if (c.instanceId !== mut.cardId || c.phasedOut || !/\bland\b/i.test(c.typeLine || '')) return c;
              named = c.name;
              const awakened = applyEarthbend(c, timestamp, { returns: 0, subtypes: mut.subtypes || ['Elemental'], awaken: true, size: mut.size || null, colors: mut.colors || null });
              // EDHREC cluster 435 — "with vigilance and haste" (Nissa, Who Shakes the World).
              return mut.extraKeywords?.length ? { ...awakened, permanentKeywords: [...new Set([...(awakened.permanentKeywords || []), ...mut.extraKeywords])] } : awakened;
            });
          }
          if (named) logs.push(`[Awaken] "${named}" becomes a ${(mut.size || [0, 0]).join('/')} ${(mut.subtypes || ['Elemental']).join(' ')} creature with haste that's still a land` +
            `${Number(mut.amount) > 0 ? ` and gets ${mut.amount} +1/+1 counter${Number(mut.amount) === 1 ? '' : 's'}` : ''}.`);
          break;
        }
        // EDHREC cluster 543 — The Chain Veil: for each planeswalker its
        // controller has as this resolves, one more loyalty activation this
        // turn (planeswalkers.js grantVeilActivations; cleared as a turn begins).
        case 'GRANT_LOYALTY_ACTIVATIONS': {
          const seat = asSeat(mut.controller || controller, 'ai'), veilStatics = computeStatics(updated);
          const walkers = (updated[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bplaneswalker\b/i.test(effectiveTypeLine(c, veilStatics)));
          updated.loyaltyVeilGrants = grantVeilActivations(updated, walkers).loyaltyVeilGrants;
          logs.push(walkers.length ? `${labelFor(seat)} may activate a loyalty ability of ${walkers.map(c => `"${c.name}"`).join(', ')} once more this turn.`
            : `${labelFor(seat)} controls no planeswalker.`);
          break;
        }
        // EDHREC cluster 543 — an artifact's becoming with no duration
        // (Tezzeret, Cruel Captain's emblem; Tezzeret, Betrayer of Flesh's −2):
        // the same stamp with no haste and no return. `stats` is its base
        // power and toughness, absent where it keeps its own (a Vehicle).
        case 'ANIMATE_ARTIFACT': {
          const timestamp = nextEffectTimestamp(updated); updated.entryOrdinal = timestamp;
          const subtypes = Array.isArray(mut.subtypes) ? mut.subtypes : [], stats = Array.isArray(mut.stats) ? mut.stats.map(Number) : null;
          let named = null;
          for (const zone of battlefieldKeys(updated)) {
            updated[zone] = (updated[zone] || []).map(c => {
              if (c.instanceId !== mut.cardId || c.phasedOut) return c;
              named = c.name;
              return applyEarthbend(c, timestamp, { returns: 0, subtypes, awaken: true, animated: { subtypes, stats } });
            });
          }
          if (named) logs.push(`"${named}" becomes ${stats ? `a ${stats[0]}/${stats[1]} ${subtypes.length ? `${subtypes.join(' ')} ` : ''}` : 'an '}artifact creature.`);
          break;
        }

        case 'ANIMATE_PERMANENT': {
          const timestamp=nextEffectTimestamp(updated);updated.entryOrdinal=timestamp;
          const idSet = new Set(mut.cardIds || []);
          const power = Number(mut.power);
          const toughness = Number(mut.toughness);
          const flags = Array.isArray(mut.flags) ? mut.flags : [];
          const subtypes = Array.isArray(mut.subtypes) ? mut.subtypes : [];
          const cardTypes = (mut.cardTypes || []).filter(t=>t==='Artifact');
          const named = [];
          for (const zone of battlefieldKeys(updated)) {
            updated[zone] = (updated[zone] || []).map(c => {
              if (!idSet.has(c.instanceId)) return c;
              named.push(c.name);
              const next = {
                ...c,
                // Recorded ONCE, the way the crew case records its type line: a
                // second animation in the same turn must not overwrite the
                // PRINTED values with the first animation's, or end of turn
                // hands back a permanent that was never printed.
                originalTypeLine: c.originalTypeLine ?? c.typeLine,
                // Two traps, one line each, both caught by y1-animate:
                //
                // `?? null` rather than `?? c.power` — a Sol Ring has NO
                // printed power, and stamping undefined makes the end-of-turn
                // restore skip the field and strand the rock a 4/4 for good.
                // null is the stamp meaning "delete it", and unlike a falsy
                // check it still tells a missing value from a printed 0.
                //
                // `in` rather than `??` for the record-once half — `??` treats
                // the null stamp as absent, so a SECOND animation in the same
                // turn overwrote it with the FIRST animation's 4 and end of
                // turn handed back a 4/4 Sol Ring.
                originalPower: 'originalPower' in c ? c.originalPower : (c.power ?? null),
                originalToughness: 'originalToughness' in c ? c.originalToughness : (c.toughness ?? null),
                typeLine: addTypesToLine(c.typeLine, [...cardTypes, 'Creature']),
                power, toughness,
                tempCharacteristics:[...(c.tempCharacteristics||[]),{timestamp,power,toughness}]
              };
              if (subtypes.length) {
                const [head,tail=''] = next.typeLine.split('—');
                // EDHREC cluster 507 — "becomes a Dragon": the creature types replaced, not added to (Nogi).
                next.typeLine = `${head.trim()} — ${[...new Set([...(mut.replaceSubtypes ? [] : tail.trim().split(/\s+/).filter(Boolean)),...subtypes])].join(' ')}`;
              }
              if (Array.isArray(mut.colors)) next.tempColors = mut.colors.filter(c=>['W','U','B','R','G'].includes(c));
              if (mut.hexproofColors?.length) next.tempHexproofColors = [...(c.tempHexproofColors || []), ...mut.hexproofColors.map(color => ({ color, timestamp }))];
              // EDHREC cluster 344 — the animation's quoted attack trigger (Raging Ravine, Den of the Bugbear), until end of turn.
              if (mut.triggeredAbilities?.length) next.tempTriggeredAbilities = [...(c.tempTriggeredAbilities || []), ...mut.triggeredAbilities.map(grant => ({ ...grant, timestamp }))];
              if (flags.length > 0) {
                // Same record-what-was-granted contract as GRANT_TEMP below
                // (0.3.4 V4), so the cleanup removes exactly what was given.
                next.tempGrants = [...new Set([...(c.tempGrants || []), ...flags])];
                flags.forEach(flag => { next[flag] = true; });
              if (next.tempLostKeywords) next.tempLostKeywords = next.tempLostKeywords.filter(k => !flags.includes(k));
              }
              return next;
            });
          }
          // Silence when nothing matched: a log line naming an animation that
          // touched no permanent is the false-claim failure this verb exists to
          // end. The unapplied-clause check reports the miss instead.
          if (named.length > 0) {
            logs.push(`${named.map(n => `"${n}"`).join(', ')} ` +
              `${named.length === 1 ? 'becomes a' : 'become'} ${power}/${toughness} ` +
              `${[...subtypes, 'creature'].join(' ').toLowerCase()}${named.length === 1 ? '' : 's'}` +
              `${flags.length > 0 ? ` with ${flags.join(' and ')}` : ''} until end of turn.`);
          }
          break;
        }

        // 0.7.10 Y4 — HANDING A CHOICE BACK. The enactor's structural ceiling,
        // and the one no bigger model could have climbed.
        //
        // Reported live with Breach the Multiverse (0.7.9): both mills landed,
        // and "a creature or planeswalker from each graveyard is returned to
        // the battlefield under Player's control" was prose over an unchanged
        // board. The model had no verb for asking. It has one now.
        //
        // Two-sided exactly like DISCARD above, for the reason stated there:
        // the player needs a picker and the AI needs a heuristic, and rather
        // than invent a second resolution path the player's half rides on
        // state as a request Tabletop already services. What is NEW is that
        // both halves now compute the pool and the resulting moves through
        // engine/cardPick, so the two answers cannot drift apart.
        case 'REQUEST_CHOICE': {
          // Who chooses. An OMITTED controller falls back to the RESOLUTION's
          // controller, exactly like every other two-sided applier here
          // (`mut.controller || controller` in DISCARD/MILL). The pre-tag
          // review executed the alternative: an AI-cast Zombify whose model
          // omitted the field handed the PICKER to the human and put the
          // reanimated Archon under player control — wrong chooser AND wrong
          // controller, from one missing property.
          // Any seat id (the capitalised legacy tokens included); the bias
          // of both reads is the player's, as it always was.
          const side = asSeat(mut.controller, asSeat(controller, 'player'));
          const pool = poolFor(updated, mut);
          const n = Math.max(1, Math.min(mut.count || 1, pool.length));
          if (pool.length === 0) {
            // Honest and silent about the effect: nothing was there to choose.
            // A hand is worded as a choice: "no legal card" would say what is in it.
            const hidden = parseZoneKey(mut.zone)?.zone === 'Hand' ? parseZoneKey(mut.zone).seat : null;
            logs.push(`"${mut.sourceName || 'That effect'}": ${hidden ? `no card is chosen from ${labelFor(hidden)}'s hand.` : 'no legal card to choose in that zone.'}`);
            break;
          }
          if (seatIsAi(updated, side)) {
            // WHICH way the pick leans is the request's to say (0.6.0 E11b):
            // a destructive action on the chooser's OWN pile is a cost, and a
            // cost gives up the least. The review's repro: an AI answering
            // "each player sacrifices" fed its Archon to rankForAi's
            // biggest-first and destroyed its best permanent.
            const destructive = mut.action === 'destroy' || mut.action === 'exileCards';
            const ownPile = parseZoneKey(mut.zone)?.seat === side;
            const ranked = rankForAi(pool);
            const chosen = (destructive && ownPile ? ranked.reverse() : ranked).slice(0, n);
            const moves = pickActionMutations(mut.action, chosen, { controller: side, tapped: !!mut.tapped, sourceName: mut.sourceCardName || null });
            if (moves.length === 0) break;
            logs.push(`"${mut.sourceName || 'An effect'}": ${labelFor(side)} chooses ` +
              `${chosen.map(c => `"${c.name}"`).join(', ')} — ${CHOICE_ACTIONS[mut.action]?.verb || 'resolved'}.`);
            // Same re-entry shape the DISCARD case uses for its events: hand
            // the accumulated logs down, take back what the nested apply wrote.
            //
            // resolvingCard is NULLED for the nested call, and this is the
            // fix the 0.7.9 X6 comment at the disposal fallback predicted
            // ("a nested applyMutations would run this same disposal fallback
            // a second time"): the pre-tag review executed the Breach shape
            // and got THREE graveyard copies of the sorcery sharing one
            // instanceId — once per nested apply, once in the outer tail.
            // Disposal belongs to the OUTER call alone.
            const pickLogs = logs.splice(0, logs.length);
            updated = applyMutations({ ...updated, logHistory: pickLogs }, moves, side,
              { ...ctx, resolvingCard: null });
            logs.push(...updated.logHistory);
            updated = { ...updated, logHistory: [] };
          } else {
            const req = {
              zone: mut.zone,
              action: mut.action,
              count: n,
              min: Math.max(0, Math.min(mut.min ?? 0, n)),
              filterTypes: mut.filterTypes || null,
              candidateIds: mut.candidateIds || null,
              sourceCardName: mut.sourceName || resolvingCard?.name || ctx.resolvingCard?.name || 'An effect',
              // Never null: the modal's own fallback names the AI's HAND, so
              // an omitted prompt would caption a graveyard picker wrongly.
              // wave-3 3E — captioned for the VIEWER at this table: "your"
              // pile, "the opponent's" at two seats, `AI2's` beyond.
              label: mut.prompt || defaultPickLabel(mut.zone, mut.action, n, { state: updated, viewer: side }),
              tapped: !!mut.tapped
            };
            // A second request in the same resolution CHAINS onto the first's
            // `then` tail — the mechanism handleCompleteCardPick has serviced
            // since 0.6.0 E8c — rather than overwriting the slot. The prompt
            // itself instructs "for each player, choose…" as TWO mutations,
            // one per zone, so the clobber was reachable by following the
            // release's own instructions: the review ran the Breach batch and
            // the playerGraveyard pick vanished with no log and no decline.
            if (updated.pendingCardPick) {
              const head = { ...updated.pendingCardPick };
              let tail = head, depth = 1;
              while (tail.then) { tail.then = { ...tail.then }; tail = tail.then; depth++; }
              // The pickId must differ per link or a same-zone chain remounts
              // nothing (E8c-2) — depth is what tells two links apart.
              tail.then = { ...req, pickId: `enactor_${mut.zone}_c${depth}_${(updated.logHistory || []).length}` };
              updated.pendingCardPick = head;
            } else {
              updated.pendingCardPick = {
                ...req,
                // The modal must remount per request or a second pick in the
                // same resolution reuses the first one's selection state (the
                // 0.6.0 E8c-2 lesson); the id is what forces that.
                pickId: `enactor_${mut.zone}_${(updated.logHistory || []).length}`
              };
            }
          }
          break;
        }

        case 'RETURN_ALL_GRAVEYARD': {
          const side = asSeat(mut.controller, controller);
          // EDHREC cluster 64 — "each player returns …" is every live seat's
          // own pile under its own control (Twilight's Call, Balthor); a
          // colour list, a mana-value cap (Rally the Ancestors' X) and "put
          // there from the battlefield this turn" (Thrilling Encore) narrow
          // the pile; a departure rider records one delayed exile per
          // returned object at the controller's next upkeep.
          const owners = mut.each ? apnapOrder(updated).filter(s => !isEliminated(updated, s)) : [side];
          const piles = mut.from === 'all' ? liveSeats(updated) : owners;
          const now = turnOrdinal(updated);
          // EDHREC cluster 156 — several types, "permanent" (any permanent
          // card), "legendary", or the chosen cards by id (Bloodline Bidding).
          const PERMANENT_WORDS = ['artifact', 'battle', 'creature', 'enchantment', 'land', 'planeswalker'];
          const typeWords = (Array.isArray(mut.cardType) ? mut.cardType : [mut.cardType || 'artifact']).flatMap(t => t === 'permanent' ? PERMANENT_WORDS : [t]);
          const wanted = c => typeWords.some(t => new RegExp(`\\b${t}\\b`).test(String(c.typeLine || '').toLowerCase()))
            && (!mut.legendary || /\blegendary\b/i.test(c.typeLine || ''))
            && (!mut.subtype || isOfCreatureType(c, mut.subtype))
            && (!mut.cardIds || mut.cardIds.includes(c.instanceId))
            && (!mut.colors || mut.colors.some(letter => cardColors(c).has(COLOR_LETTERS[letter] || letter)))
            && (mut.maxManaValue === undefined || spellManaValue({ ...c, xValue: 0 }) <= mut.maxManaValue)
            && (!mut.diedThisTurn || c.graveyardFromBattlefieldTurn === now);
          // EDHREC cluster 235 — "Return all permanent cards from your graveyard
          // to your hand" (Wrenn and Seven's −8): each card moves as a single
          // regrowth moves one.
          if (mut.to === 'hand') {
            const moving = piles.flatMap(owner => (updated[zoneKey(owner, 'Graveyard')] || []).filter(wanted));
            if (moving.length) {
              const currentLogs = logs.splice(0, logs.length);
              updated = applyMutations({ ...updated, logHistory: currentLogs }, moving.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, from: 'graveyard', to: 'hand', controller: side })), side, { ...ctx, resolvingCard: null });
              logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
            }
            break;
          }
          const keys = piles.map(owner => zoneKey(owner, 'Graveyard'));
          const entries = piles.flatMap(owner => (updated[zoneKey(owner, 'Graveyard')] || []).filter(wanted)
            .map(card => ({ card, controller: mut.each ? owner : side, origin: entryOriginOf(updated, card), overrides: { tapped: !!mut.tapped, ...(mut.entryCounters ? { entryCounters: mut.entryCounters } : {}) } })));
          const prep=preflightMutationEntries(updated,entries,mut,controller,ctx);
          if(prep.pending){updated=prep.state;break;}
          const ids = new Set(prep.ready.map(entry => entry.card.instanceId));
          for(const key of keys)updated[key] = (updated[key] || []).filter(c => !ids.has(c.instanceId));
          const groups = mut.each ? owners.map(owner => [owner, prep.ready.filter(entry => entry.controller === owner)]) : [[side, prep.ready]];
          for (const [owner, group] of groups) {
            const entering = group.map(entry => entry.card), groupIds = entering.map(c => c.instanceId);
            if (entering.length) {
              const currentLogs = logs.splice(0, logs.length);
              // EDHREC cluster 533 — each returned card enters from the graveyard it was in.
              const enteredFromById = Object.fromEntries(group.map(entry => [entry.card.instanceId,
                { zone: 'Graveyard', seat: parseZoneKey(entry.origin?.zoneKey)?.seat ?? owner }]));
              updated = enterBattlefieldBatch({ ...updated, logHistory: currentLogs }, entering, owner,
                { ...ctx, resolvingCard: null, enteredFromById }, {preparedEntries:group});
              logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
            }
            if (mut.haste && entering.length) {
              updated = applyMutations(updated, [{type:'GRANT_TEMP',cardIds:groupIds,flags:['haste']}], owner, { ...ctx, resolvingCard: null });
              logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
            }
            if (mut.departure && entering.length) {
              const field = updated[zoneKey(owner, 'Battlefield')] || [];
              const records = groupIds.map(id => field.find(c => c.instanceId === id)).filter(Boolean).map(c => ({
                controller: owner, cardId: c.instanceId, enteredAt: c.enteredAt ?? null, action: mut.departure.action, at: mut.departure.at,
                since: now, sourceName: mut.sourceName || 'the spell' }));
              updated = { ...updated, delayedDepartures: [...(updated.delayedDepartures || []), ...records] };
              if (records.length) logs.push(`[Return] ${records.length} creature(s) will be ${mut.departure.action === 'exile' ? 'exiled' : 'sacrificed'} at the beginning of ${labelFor(owner)}'s next upkeep ("${mut.sourceName}").`);
            }
            const typeWord = `${mut.legendary ? 'legendary ' : ''}${Array.isArray(mut.cardType) ? mut.cardType.join(' and ') : (mut.cardType || 'artifact')}`;
            logs.push(`${labelFor(owner)} returns ${entering.length} ${typeWord} card(s) from the graveyard${mut.haste ? ' with haste until end of turn' : ''}.`);
          }
          for(const entry of prep.blocked)logs.push(`[Aura] "${entry.card.name}" remains in the graveyard — it cannot enter attached.`);
          break;
        }
        // EDHREC cluster 64 — Living Death: every seat exiles the creature cards
        // in its graveyard, then every creature on the battlefield is
        // sacrificed by its controller (tokens cease to exist), then the exiled
        // cards return under their owners' control, each a new object. The
        // return is its own applier so an entry question parks only that step.
        case 'LIVING_DEATH': {
          const order = apnapOrder(updated).filter(s => !isEliminated(updated, s));
          const stamp = generateInstanceId('living_death');
          for (const seat of order) {
            const creatures = (updated[zoneKey(seat, 'Graveyard')] || []).filter(c => /\bcreature\b/i.test(c.typeLine || ''));
            if (!creatures.length) continue;
            const currentLogs = logs.splice(0, logs.length);
            updated = applyMutations({ ...updated, logHistory: currentLogs }, creatures.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'exile' })), seat,
              { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true });
            logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
            const exileKey = zoneKey(seat, 'Exile'), exiledIds = new Set(creatures.map(c => c.instanceId));
            updated[exileKey] = (updated[exileKey] || []).map(c => exiledIds.has(c.instanceId) ? { ...c, livingDeathExile: stamp } : c);
            logs.push(`${labelFor(seat)} exiles ${creatures.length} creature card(s) from the graveyard ("${mut.sourceName}").`);
          }
          // One simultaneous sacrifice across the table (the wipe applier's
          // look-back lets a creature see the others die beside it).
          const map = computeStatics(updated);
          const doomed = order.reduce((n, seat) => n + (updated[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, map))).length, 0);
          if (doomed) {
            const currentLogs = logs.splice(0, logs.length);
            updated = applyMutations({ ...updated, logHistory: currentLogs }, [{ type: 'SACRIFICE_ALL', filter: { side: 'all', types: ['creature'] } }], controller,
              { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true });
            logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
            logs.push(`"${mut.sourceName}": ${doomed} creature(s) are sacrificed.`);
          }
          const currentLogs = logs.splice(0, logs.length);
          updated = applyMutations({ ...updated, logHistory: currentLogs }, [{ type: 'LIVING_DEATH_RETURN', stamp, sourceName: mut.sourceName }], controller,
            { ...ctx, resolvingCard: null, deferStateBasedActions: true });
          logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
          break;
        }
        case 'LIVING_DEATH_RETURN': {
          const order = apnapOrder(updated).filter(s => !isEliminated(updated, s));
          const entries = order.flatMap(seat => (updated[zoneKey(seat, 'Exile')] || []).filter(c => c.livingDeathExile === mut.stamp)
            .map(card => ({ card, controller: seat, origin: entryOriginOf(updated, card), overrides: {} })));
          const prep = preflightMutationEntries(updated, entries, mut, controller, ctx);
          if (prep.pending) { updated = prep.state; break; }
          const ids = new Set(prep.ready.map(entry => entry.card.instanceId));
          for (const seat of order) { const key = zoneKey(seat, 'Exile'); updated[key] = (updated[key] || []).filter(c => !ids.has(c.instanceId)); }
          for (const seat of order) {
            const group = prep.ready.filter(entry => entry.controller === seat);
            if (!group.length) continue;
            const currentLogs = logs.splice(0, logs.length);
            updated = enterBattlefieldBatch({ ...updated, logHistory: currentLogs }, group.map(entry => entry.card), seat, { ...ctx, resolvingCard: null }, { preparedEntries: group });
            logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
            logs.push(`${labelFor(seat)} puts ${group.length} exiled creature card(s) onto the battlefield ("${mut.sourceName}").`);
          }
          if (!prep.ready.length) logs.push(`"${mut.sourceName}": no exiled creature cards return.`);
          break;
        }
        case 'REMOVE_KEYWORDS_TEMP': {
          const ids = new Set(mut.cardIds || []), keywords = mut.keywords || [];
          const timestamp=nextEffectTimestamp(updated);updated.entryOrdinal=timestamp;
          for (const key of battlefieldKeys(updated)) updated[key] = (updated[key] || []).map(c => ids.has(c.instanceId)
            ? { ...c, tempLostKeywords: [...new Set([...(c.tempLostKeywords || []), ...keywords])],
              tempKeywordLosses:[...(c.tempKeywordLosses || []).filter(g=>!keywords.includes(g.keyword)),...keywords.map(keyword=>({keyword,timestamp}))] } : c);
          break;
        }

        case 'GRANT_ATTACKING': {
          const statics=computeStatics(updated);
          const ids=allOf(updated,'Battlefield').filter(c=>!c.phasedOut && c.attacking && /\bcreature\b/i.test(effectiveTypeLine(c,statics))).map(c=>c.instanceId);
          const granted=applyMutations({...updated,logHistory:[]},[{type:'GRANT_TEMP',cardIds:ids,flags:mut.flags}],controller,
            {...ctx,resolvingCard:null,deferStateBasedActions:true});
          logs.push(...granted.logHistory);updated={...granted,logHistory:[]};
          break;
        }
        // EDHREC cluster 228 — "If that creature would die this turn, exile it
        // instead": the mark on the ability's targets (engine/dieExile.js).
        case 'MARK_EXILE_IF_DIES': {
          const ids = new Set(mut.cardIds || []);
          for (const k of battlefieldKeys(updated)) if ((updated[k] || []).some(c => ids.has(c.instanceId)))
            updated[k] = updated[k].map(c => ids.has(c.instanceId) ? { ...c, exileIfDies: true } : c);
          break;
        }
        // "If a creature [an opponent controls] would die this turn, exile it instead."
        case 'DIE_EXILE_THIS_TURN': {
          const turn = turnOrdinal(updated);
          updated.dieExileEffects = [...(updated.dieExileEffects || []).filter(e => e.turn === turn),
            { turn, controller: asSeat(mut.controller || controller, 'player'), scope: mut.scope }];
          logs.push(`"${mut.sourceName || 'An effect'}": ${mut.scope === 'opponents' ? 'a creature an opponent controls' : 'a creature'} that would die this turn is exiled instead.`);
          break;
        }
        // The spell rung already flagged the spell's damage (flagSpellDamage).
        case 'DIE_EXILE_DAMAGED':
          break;
        case 'GRANT_TEMP': {
          // Until-end-of-turn buffs/flags for a set of battlefield cards
          const { cardIds, tempPower = 0, tempToughness = 0, flags = [], protection = [] } = mut;
          // EDHREC cluster 187 — Crimson Wisps: "becomes red" until end of turn (temporary.js clears it).
          const idSet = new Set(cardIds || []);
          const grantStatics=mut.triggeredAbilities?.length||mut.activatedAbilities?.length?computeStatics(updated):null;
          const timestamp=flags.length||protection.length||mut.hexproofColors?.length||mut.triggeredAbilities?.length||mut.activatedAbilities?.length||mut.annihilator||mut.toxic?nextEffectTimestamp(updated):null;
          if(timestamp!==null)updated.entryOrdinal=timestamp;
          for (const zone of battlefieldKeys(updated)) {
            updated[zone] = (updated[zone] || []).map(c => {
              if (!idSet.has(c.instanceId)) return c;
              const next = {
                ...c,
                tempPower: (c.tempPower || 0) + tempPower,
                tempToughness: (c.tempToughness || 0) + tempToughness
              };
              // 0.3.4 V4: record WHAT was granted so the end-of-turn cleanup
              // can remove exactly that. It used to delete a hardcoded list
              // (hexproof, indestructible, haste…), so a granted `flying` or
              // `double strike` would have stuck to the creature permanently.
              if (mut.hexproofColors?.length) next.tempHexproofColors = [...(c.tempHexproofColors || []), ...mut.hexproofColors.map(color => ({ color, timestamp }))];
              if (flags.length > 0) {
                next.tempGrants = [...new Set([...(c.tempGrants || []), ...flags])];
              }
              if(flags.length||protection.length)next.tempKeywordGrants=[...(c.tempKeywordGrants||[]),
                ...[...flags,...protection.map(color=>'protection:'+String(color).toLowerCase())].map(keyword=>({keyword,timestamp}))];
              // EDHREC cluster 276 — "annihilator 1" until end of turn (Hideous
              // Taskmaster's steals): its trigger is annihilatorGrants.js's.
              if(mut.annihilator>0)next.tempKeywordGrants=[...(next.tempKeywordGrants||[]),{keyword:'annihilator',amount:mut.annihilator,timestamp}];
              // EDHREC cluster 558 — "gains toxic 1 until end of turn" (Skrelv,
              // Defector Mite; Aspirant's Ascent): engine/toxic.js adds it.
              if(mut.toxic>0)next.tempKeywordGrants=[...(next.tempKeywordGrants||[]),{keyword:'toxic',amount:mut.toxic,timestamp}];
              if(mut.rampage>0)next.tempKeywordGrants=[...(next.tempKeywordGrants||[]),{keyword:'rampage',amount:mut.rampage,timestamp}];
              flags.forEach(flag => { next[flag] = true; });
              // EDHREC cluster 533 — "attack this turn if able" (Gogo, Mysterious Mime): the turn's stamp.
              if (mut.mustAttackThisTurn) next.mustAttackThisTurn = true;
              // EDHREC cluster 333 — the seats whose creatures can't block it this turn (The Black Gate).
              if (Array.isArray(mut.unblockableBySeats) && mut.unblockableBySeats.length) next.unblockableBySeats = [...new Set([...(c.unblockableBySeats || []), ...mut.unblockableBySeats])];
              // EDHREC cluster 558 — "can't be blocked by creatures of that color this turn" (Skrelv, Defector Mite).
              if (Array.isArray(mut.unblockableByColors) && mut.unblockableByColors.length) next.unblockableByColors = [...new Set([...(c.unblockableByColors || []), ...mut.unblockableByColors])];
              if (Array.isArray(mut.colors) && mut.colors.length) next.tempColors = mut.colors.filter(c => ['W','U','B','R','G'].includes(c));
              if (next.tempLostKeywords) next.tempLostKeywords = next.tempLostKeywords.filter(k => !flags.includes(k));
              // 0.3.4 V5: protection is a LIST of colours, not a boolean —
              // targeting.js reads the colours, so a flag would grant nothing.
              if (protection.length > 0) {
                next.tempProtection = [...new Set([...(c.tempProtection || []), ...protection])];
              }
              if(mut.activatedAbilities?.length)next.tempActivatedAbilities=[...(c.tempActivatedAbilities||[]),
                ...mut.activatedAbilities.map((grant,index)=>({...grant,index,timestamp,afterAbilityLossIds:grantStatics.get(c.instanceId)?.abilityLossSources||[]}))];
              if(mut.triggeredAbilities?.length)next.tempTriggeredAbilities=[...(c.tempTriggeredAbilities||[]),
                ...mut.triggeredAbilities.map(grant=>({...grant,timestamp,afterAbilityLossIds:grantStatics.get(c.instanceId)?.abilityLossSources||[]}))];
              if(mut.triggeredAbilities?.some(grant=>grant.kind==='attackToken')) logs.push(`"${c.name}" gains an ability until end of turn: whenever it attacks, create a tapped and attacking 1/1 white Soldier creature token.`);
              return withPostControlGrants(next,[...flags,...(mut.hexproofColors||[]).map(color=>'hexproof:'+color),...protection.map(color=>'protection:'+String(color).toLowerCase())]);
            });
          }
          // EDHREC cluster 234 — "it gains haste until end of turn" said of a
          // SPELL (Tyvar Kell's emblem, on the Elf spell cast): the creature it
          // becomes has haste this turn, through the cast-haste stamp the entry reads.
          if (flags.includes('haste') && (updated.stack || []).some(i => idSet.has(i.card?.instanceId)))
            updated.stack = updated.stack.map(i => idSet.has(i.card?.instanceId) ? { ...i, card: { ...i.card, castManaHasteTurn: turnOrdinal(updated) } } : i);
          // EDHREC cluster 250 — "it gains bloodthirst 3" said of a spell
          // (Bloodlord of Vaasgoth): the stamp its entry reads (engine/bloodthirst.js).
          if (mut.bloodthirst > 0 && (updated.stack || []).some(i => idSet.has(i.card?.instanceId))) {
            updated.stack = updated.stack.map(i => idSet.has(i.card?.instanceId) ? { ...i, card: { ...i.card, grantedBloodthirst: (Number(i.card.grantedBloodthirst) || 0) + mut.bloodthirst } } : i);
            logs.push(`"${updated.stack.find(i => idSet.has(i.card?.instanceId))?.card?.name}" gains bloodthirst ${mut.bloodthirst}.`);
          }
          break;
        }

        // 0.3.2 T3 — control change. The permanent moves between the two
        // battlefield arrays; its `owner` does not move with it, which is the
        // whole reason T1 and T2 came first.
        //
        //   duration: 'endOfTurn'  → progressPhase's cleanup hands it back
        //   sourceId: <instanceId> → SBA hands it back when that source leaves
        //                            the battlefield (Mind Control's aura dying)
        //
        // Both markers are inert on their own: nothing here schedules the
        // reversion, the existing sweeps notice the marker and act.
        // 0.8.5 S19 — Oko, Thief of Crowns' +1: the permanent loses all
        // abilities and becomes a <colour> <Type> creature with base P/T N/N,
        // for good. engine/vanilla.js owns the stamp and the reasons a stamp
        // (not a statics record) is the mechanism. Found on whichever seat's
        // field holds it; a permanent not in play is silence.
        // EDHREC cluster 476 — a creature that can't block while its source's
        // controller keeps the source (There and Back Again); the statics read the link.
        case 'CANT_BLOCK_WHILE': {
          const found = findPermanent(updated, mut.cardId);
          if (!found || !mut.sourceId) break;
          const key = zoneKey(found.seat, 'Battlefield');
          updated[key] = updated[key].map(c => c.instanceId === mut.cardId ? { ...c, cantBlockWhile: [...(c.cantBlockWhile || []), { sourceId: mut.sourceId, controller: mut.controller }] } : c);
          logs.push(`"${found.card.name}" can't block for as long as ${labelFor(mut.controller)} controls "${mut.sourceName || 'its source'}".`);
          break;
        }
        // EDHREC cluster 474 — a creature becomes a Treasure (Vraska, Betrayal's Sting's −2).
        case 'BECOME_TREASURE': {
          const found = findPermanent(updated, mut.cardId);
          if (!found) break;
          const key = zoneKey(found.seat, 'Battlefield');
          const timestamp = nextEffectTimestamp(updated); updated.entryOrdinal = timestamp;
          updated[key] = updated[key].map(c => {
            if (c.instanceId !== mut.cardId) return c;
            const next = applyBecomeTreasure(c);
            return { ...next, vanillaOf: { ...next.vanillaOf, abilityLossAt: timestamp } };
          });
          logs.push(`"${found.card.name}" becomes a Treasure artifact and loses all other card types and abilities.`);
          break;
        }
        case 'BECOME_VANILLA_CREATURE': {
          const found = findPermanent(updated, mut.cardId);
          if (!found) break;
          const key = zoneKey(found.seat, 'Battlefield');
          const shape = { color: mut.color, subtype: mut.subtype, power: mut.power, toughness: mut.toughness };
          const timestamp=nextEffectTimestamp(updated);updated.entryOrdinal=timestamp;
          updated[key] = updated[key].map(c => {
            if(c.instanceId!==mut.cardId)return c;
            const next=applyVanillaCreature(c,shape);
            return {...next,vanillaOf:{...next.vanillaOf,abilityLossAt:timestamp}};
          });
          logs.push(`"${found.card.name}" loses all abilities and becomes a ${mut.color} ${mut.subtype} creature with base power and toughness ${mut.power}/${mut.toughness}.`);
          break;
        }

        // 0.8.5 S19 — Oko's −5 (CR 701.10b): both permanents change hands at
        // once, each with the stamp GAIN_CONTROL gives a taken permanent —
        // summoning sick under its new controller (CR 302.6), out of combat,
        // tapped state, counters and attachments kept, the old control
        // markers cleared (this is a new, permanent control effect). If
        // either is gone, or both sit under one seat, nothing moves: an
        // exchange is atomic or it is not an exchange.
        case 'EXCHANGE_CONTROL': {
          const [idA, idB] = Array.isArray(mut.cardIds) ? mut.cardIds : [];
          const a = findPermanent(updated, idA);
          const b = findPermanent(updated, idB);
          if (!a || !b) {
            const stays = a || b;
            logs.push(stays
              ? `[Control] No exchange — "${stays.card.name}" has no counterpart on the battlefield.`
              : '[Control] No exchange — neither permanent is on the battlefield.');
            break;
          }
          if (a.seat === b.seat) {
            logs.push(`[Control] No exchange — "${a.card.name}" and "${b.card.name}" are controlled by the same player.`);
            break;
          }
          const handedOver = (c, from, to) => {
            const next = { ...(joinsControlOrder(updated,c,from,false)?addControlEffect(updated,c,from,ownerOf(c,from),{controller:to}):c), controlledSinceUpkeep:updated.upkeepsBegun?.[to]||0, summoningSickness: true, attacking: false, blocking: null, blockedBy: [] };
            delete next.controlUntilEndOfTurn;
            delete next.controlSourceId;
            delete next.controlUntilOrdinal;
            delete next.attackingWalkerId;
            delete next.suspendHaste;
            delete next.ringBearer;
            return next;
          };
          const keyA = zoneKey(a.seat, 'Battlefield');
          const keyB = zoneKey(b.seat, 'Battlefield');
          updated[keyA] = [...updated[keyA].filter(c => c.instanceId !== idA), handedOver(b.card,b.seat,a.seat)];
          updated[keyB] = [...updated[keyB].filter(c => c.instanceId !== idB), handedOver(a.card,a.seat,b.seat)];
          logs.push(`${labelFor(a.seat)} and ${labelFor(b.seat)} exchange control of "${a.card.name}" and "${b.card.name}".`);
          break;
        }

        case 'GAIN_CONTROL': {
          const { cardId, controller: newController, untap, haste, duration, sourceId } = mut;
          const taker = asSeat(newController, null);
          if (!cardId || !taker) break;

          // The permanent is found on WHICHEVER seat's field holds it — a
          // steal between two AI seats is the same move as any other.
          const found = findPermanent(updated, cardId);
          if (!found) break;
          // EDHREC cluster 535 — "for as long as this artifact remains tapped"
          // (Vedalken Shackles): a source already untapped, or gone, ended
          // the duration before it began (CR 611.2b) — nothing changes hands.
          if (mut.whileSourceTapped) {
            const source = findPermanent(updated, sourceId);
            if (!source || !source.card.tapped || (source.card.enteredAt ?? null) !== (mut.sourceEnteredAt ?? null) ||
                (mut.requiresSourceControl && source.seat !== taker)) {
              logs.push(`"${mut.sourceName || source?.card.name || 'The source'}" is no longer tapped — control of "${found.card.name}" does not change.`);
              break;
            }
          }
          if (found.seat === taker && !underControlEffect(found.card) && !mut.whileSourcePresent && !mut.whileSourceTapped) {
            // EDHREC cluster 152 — no control changes hands, but the riders
            // still happen: Zealous Conscripts on its controller's own
            // permanent untaps it and gives it haste; Alexios at its
            // controller's upkeep untaps.
            if (untap || haste) {
              const key = zoneKey(found.seat, 'Battlefield');
              updated[key] = updated[key].map(c => c.instanceId !== cardId ? c : { ...(untap && !(c.tapped && neverUntaps(updated, c)) ? attemptUntap(c, logs) : c), ...(haste ? { haste: true } : {}) });
            }
            break;
          }
          if (!atTable(updated, taker)) {
            logs.push(`${labelFor(taker)} is not at this table — "${found.card.name}" stays with ${labelFor(found.seat)}.`);
            break;
          }
          const fromKey = zoneKey(found.seat, 'Battlefield');
          const toKey = zoneKey(taker, 'Battlefield');
          const idx = updated[fromKey].findIndex(c => c.instanceId === cardId);

          const card = updated[fromKey][idx];
          let taken = { ...card };
          // A later indefinite control effect outlasts an earlier temporary
          // theft; that old expiry must not give this permanent back.
          if (!duration && !sourceId) {
            delete taken.controlUntilEndOfTurn;
            delete taken.controlSourceId;
            delete taken.controlUntilOrdinal;
          }
          // hasKeyword reads `card[kw] === true` before falling back to oracle
          // text, so this genuinely grants haste for the attack check.
          if (haste) taken.haste = true;
          // A permanent that changes control has summoning sickness under its
          // new controller unless it was granted haste (CR 302.6).
          taken.summoningSickness = haste ? false : found.seat !== taker || !!card.summoningSickness;
          if (duration === 'endOfTurn') taken.controlUntilEndOfTurn = true;
          // EDHREC cluster 433 — until the end of the taker's next turn (Treasure Nabber).
          if (duration === 'endOfYourNextTurn' && Number.isFinite(mut.untilOrdinal)) taken.controlUntilOrdinal = mut.untilOrdinal;
          if (sourceId) taken.controlSourceId = sourceId;
          if(mut.whileSourcePresent||mut.whileSourceTapped||joinsControlOrder(updated,card,found.seat,!!(duration||sourceId))){
            const source=findPermanent(updated,sourceId)?.card;
            const timestamp=mut.lockAbilitiesAndCombat?nextEffectTimestamp(updated):null;
            if(timestamp!==null)updated.entryOrdinal=timestamp;
            taken=addControlEffect(updated,card,found.seat,ownerOf(card,found.seat),{controller:taker,
              ...(duration==='endOfTurn'?{endOfTurn:true}:{}),
              ...(duration==='endOfYourNextTurn'&&Number.isFinite(mut.untilOrdinal)?{untilOrdinal:mut.untilOrdinal}:{}),
              ...(sourceId?{sourceId,sourceEnteredAt:mut.sourceEnteredAt??source?.enteredAt,requiresSourceControl:mut.whileSourceTapped?!!mut.requiresSourceControl:!mut.whileSourcePresent}:{}),
              ...(mut.whileSourceTapped?{requiresSourceTapped:true}:{}),
              ...(mut.lockAbilitiesAndCombat?{lockAbilitiesAndCombat:true,id:generateInstanceId('control'),timestamp}:{})});
            if(haste)taken.haste=true;
            if(haste)taken=withPostControlGrants(taken,['haste']);
            taken.summoningSickness=found.seat!==taker?(haste?false:true):card.summoningSickness;
          }
          if (untap && !(taken.tapped && neverUntaps(updated, taken))) taken = attemptUntap(taken, logs);
          // Combat flags do not survive a change of controller.
          if(found.seat!==taker){
            // EDHREC cluster 131 — another player gaining control of a Ring-bearer ends it.
            delete taken.suspendHaste;delete taken.ringBearer;
            taken.controlledSinceUpkeep=updated.upkeepsBegun?.[taker]||0;
            Object.assign(taken,{attacking:false,blocking:null,blockedBy:[]});
            delete taken.attackingWalkerId;delete taken.attackingPlayer;
          }

          updated[fromKey] = updated[fromKey].filter((_, i) => i !== idx);
          updated[toKey] = [...(updated[toKey] || []), taken];
          logs.push(`${labelFor(taker)} gains control of "${card.name}"${duration === 'endOfTurn' ? ' until end of turn' : mut.whileSourceTapped ? ` for as long as "${mut.sourceName || 'its source'}" remains tapped` : ''}.`);
          break;
        }

        // EDHREC cluster 535 — "Target creature blocks this creature this
        // turn if able." (Torchling) / "… can't block this creature this
        // turn." (Kozilek's Pathfinder): the edge is stamped on the target
        // for the turn (temporary.js clears it). A source that has left the
        // battlefield is no longer "this creature": nothing is bound.
        case 'BIND_BLOCK': {
          const target = findPermanent(updated, mut.cardId), source = findPermanent(updated, mut.attackerId);
          if (!target) break;
          if (!source || (source.card.enteredAt ?? null) !== (mut.attackerEnteredAt ?? null)) {
            logs.push(`"${mut.attackerName || 'The source'}" has left the battlefield — "${target.card.name}" is not bound.`);
            break;
          }
          const key = zoneKey(target.seat, 'Battlefield');
          if (mut.must && mut.combatOnly) {
            const binding = { attackerId: mut.attackerId, turn: turnOrdinal(updated), combat: updated.combatOrdinal || 1 };
            updated[key] = updated[key].map(c => c.instanceId === mut.cardId ? { ...c, mustBlockCombatBindings: [...(c.mustBlockCombatBindings || []), binding] } : c);
            logs.push(`"${target.card.name}" blocks "${source.card.name}" this combat if able.`);
          } else {
            const field = mut.must ? 'mustBlockIdsThisTurn' : 'cantBlockIdsThisTurn';
            updated[key] = updated[key].map(c => c.instanceId === mut.cardId ? { ...c, [field]: [...(c[field] || []), mut.attackerId] } : c);
            logs.push(mut.must ? `"${target.card.name}" blocks "${source.card.name}" this turn if able.` : `"${target.card.name}" can't block "${source.card.name}" this turn.`);
          }
          break;
        }

        // EDHREC cluster 535 — an effect that lasts "for as long as this
        // artifact remains tapped" (Zelyon Sword's +2/+0, Amber Prison's
        // "doesn't untap during its controller's untap step", a Courier's
        // +2/+2 and keyword): stamped on each permanent it affects and read
        // by the statics scan while the source is that object and tapped
        // (engine/tappedHolds.js). A source already untapped ended it before
        // it began (CR 611.2b).
        case 'HOLD_WHILE_TAPPED': {
          const source = findPermanent(updated, mut.sourceId);
          const ids = (mut.cardIds || []).filter(id => findPermanent(updated, id));
          if (!ids.length) break;
          if (!source || !source.card.tapped || (source.card.enteredAt ?? null) !== (mut.sourceEnteredAt ?? null)) {
            logs.push(`"${mut.sourceName || source?.card.name || 'The source'}" is no longer tapped — its effect does not begin.`);
            break;
          }
          const hold = { sourceId: mut.sourceId, sourceEnteredAt: mut.sourceEnteredAt ?? null, sourceName: source.card.name,
            ...(mut.power ? { power: mut.power } : {}), ...(mut.toughness ? { toughness: mut.toughness } : {}),
            ...(mut.keywords?.length ? { keywords: [...mut.keywords] } : {}), ...(mut.freeze ? { freeze: true } : {}) };
          const names = [];
          for (const zone of battlefieldKeys(updated)) updated[zone] = (updated[zone] || []).map(c => {
            if (!ids.includes(c.instanceId) || c.phasedOut) return c;
            names.push(c.name);
            return { ...c, tappedHolds: [...(c.tappedHolds || []), hold] };
          });
          if (!names.length) break;
          const pt = hold.power || hold.toughness ? `get${names.length === 1 ? 's' : ''} ${hold.power >= 0 || !hold.power ? '+' : ''}${hold.power || 0}/${hold.toughness >= 0 || !hold.toughness ? '+' : ''}${hold.toughness || 0}` : '';
          const kw = hold.keywords?.length ? `ha${names.length === 1 ? 's' : 've'} ${hold.keywords.join(', ')}` : '';
          const what = hold.freeze ? `do${names.length === 1 ? 'es' : ''}n't untap during ${names.length === 1 ? "its controller's" : "their controllers'"} untap step` : [pt, kw].filter(Boolean).join(' and ');
          logs.push(`${names.map(n => `"${n}"`).join(', ')} ${what} for as long as "${source.card.name}" remains tapped.`);
          break;
        }

        // 0.4.2 Y7 — mass bounce (overloaded Cyclonic Rift).
        // filter: { side?: seatId | seatId[] | 'all' ('both'), nonland?: true, types?: [...] }
        //
        // To each card's OWNER's hand, not its controller's (CR 400.3, rule 8)
        // — overloading a Rift must not launder a permanent you stole. A token
        // that leaves the battlefield ceases to exist, exactly as in a wipe.
        case 'BOUNCE_ALL': {
          const beforeBounce={...updated},departures=[];
          const filter = mut.filter || {};
          const sides = seatsNamedBy(updated, filter.side, controller);
          const exceptStatics = filter.exceptSubtype ? computeStatics(updated) : null;
          // EDHREC cluster 325 — a list of subtypes spared (Summon: Leviathan).
          const exceptTypes = filter.exceptSubtype ? [].concat(filter.exceptSubtype) : [];
          const matches = (c) => {
            if(c.phasedOut)return false;
            // EDHREC — a bounce named by id (a chosen-type sweep's "all
            // creatures that aren't of the chosen type", Raise the Palisade).
            if (filter.cardIds && !filter.cardIds.includes(c.instanceId)) return false;
            // EDHREC cluster 556 — "all other creatures" (Aethersquall Ancient): its source stays.
            if (filter.exceptIds?.includes(c.instanceId)) return false;
            const tl = (c.typeLine || '').toLowerCase();
            if (filter.nonland && /\bland\b/.test(tl)) return false;
            if (filter.types && filter.types.length > 0 &&
                !filter.types.some(t => tl.includes(String(t).toLowerCase()))) return false;
            if (filter.attacking && !c.attacking) return false;
            if (filter.tokensOnly && !c.isToken) return false;
            if (filter.nontoken && c.isToken) return false;
            // EDHREC cluster 156 — Wave Goodbye, Desynchronization, Scourge of Fleets.
            if (filter.withoutCounter && (normalizeCounters(c)[filter.withoutCounter] || 0) > 0) return false;
            if (filter.notHistoric && /\b(?:artifact|legendary|saga)\b/.test(tl)) return false;
            // EDHREC cluster 245 — "each non-Dinosaur creature" (a changeling is one).
            if (exceptTypes.length && creatureCardHasType(c, exceptTypes, exceptStatics)) return false;
            if (filter.toughnessMax !== undefined) {
              const t = effectiveStats(updated, c).toughness;
              if (!Number.isFinite(filter.toughnessMax) || !Number.isFinite(t) || t > filter.toughnessMax) return false;
            }
            return true;
          };
          let moved = 0;
          sides.forEach(side => {
            const fKey = zoneKey(side, 'Battlefield');
            const keep = [];
            (updated[fKey] || []).forEach(c => {
              if (!matches(c)) { keep.push(c); return; }
              moved += 1;
              departures.push({card:c,side});
              const exiling=!!c.unearthed?.id||!!c.leavesToExile;
              if (c.isToken) {
                logs.push(`Token "${c.name}" is ${exiling?'exiled':'returned to hand'} and ceases to exist.`);
                return;
              }
              const owner = ownerOf(c, side);
              const destKey = zoneKey(owner, exiling?'Exile':'Hand');
              // Strip battlefield-only state so it returns as a fresh card —
              // a bounced creature must not come back still tapped, still
              // attacking, or still carrying its +1/+1 counters.
              const clean = { ...c };
              ['tapped', 'attacking', 'attackingWalkerId', 'blocking', 'blockedBy',
                'counters', 'attachedTo', 'summoningSickness', 'controller',
                'controlUntilEndOfTurn', 'controlSourceId', 'controlUntilOrdinal', 'controlEffects', 'floatingFrom']
                .forEach(k => delete clean[k]);
              const placed = exiling ? [clean] : pastCommandZone([clean], 'hand', side);
              if (!placed.length) { departures.at(-1).home = true; return; }
              updated[destKey] = [...(updated[destKey] || []), ...placed];
              placed.forEach(p => logs.push(exiling?`"${p.name}" is exiled instead of returning to hand.`:`"${p.name}" is returned to ${labelFor(owner)}'s hand.`));
            });
            updated[fKey] = keep;
          });
          if (moved === 0) logs.push('No permanents matched — nothing is returned.');
          // As with a wipe, observers see all departures together and use
          // the battlefield before the move, including leaving observers.
          for(const {card,side,home} of departures){
            updated=emitPermanentLeft({...updated,logHistory:logs.splice(0)},card,side,
              {...ctx,beforeBattlefieldState:beforeBounce},{toGraveyard:false,destination:card.unearthed?.id||card.leavesToExile?'exile':home?'commandZone':'hand'}).state;
            logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          }
          updated=orderSimultaneousTriggers(updated,beforeBounce.stack);
          break;
        }

        case 'SACRIFICE_ALL':
        case 'DESTROY_ALL': {
          const beforeWipe = { ...updated };
          const sacrificing=mut.type==='SACRIFICE_ALL';
          // Board wipe. filter: { types?: ['creature'...], side?: seatId | seatId[] | 'all' ('both'),
          //   mvMax?, mvMin?, toughnessMax?, excludeIndestructible?: true }
          // Indestructible permanents survive; tokens cease to exist (no graveyard).
          // EDHREC cluster 139 — the filter and the survivors are wipeTakes'
          // own (below the applier), so what a planner reads is what lands.
          const filter = mut.filter || {};
          const sides = seatsNamedBy(updated, filter.side, controller);
          const wipeStatics = computeStatics(updated);
          const matchesFilter = wipeFilterMatcher(updated, filter, wipeStatics);
          const survivors = (c) => wipeSurvivor(c, mut, wipeStatics);

          const casualties = [];
          const umbraAuras = [];
          sides.forEach(side => {
            const fKey = zoneKey(side, 'Battlefield');
            const keep = [];
            (updated[fKey] || []).forEach(c => {
              if (!matchesFilter(c) || survivors(c)) { keep.push(c); return; }
              if (!sacrificing && !mut.exile && canRegenerate(c,mut.noRegeneration)) {
                keep.push(regenerateCard(c));logs.push(`"${c.name}" regenerates instead of being destroyed.`);return;
              }
              if (!sacrificing && !mut.exile && shieldCountersOn(c) > 0) {
                keep.push(spendShieldCounter(c));logs.push(`A shield counter is removed from "${c.name}" instead of it being destroyed.`);return;
              }
              // EDHREC cluster 171 — umbra armor: the creature stays, its Aura goes.
              const umbra = !sacrificing && !mut.exile ? umbraArmorFor(beforeWipe, c) : null;
              if (umbra) { keep.push(umbraSaved(c)); umbraAuras.push(umbra.instanceId); logs.push(`[Umbra armor] "${umbra.name}" is destroyed instead of "${c.name}".`); return; }
              const exiling=mut.exile===true||deathDestination(beforeWipe,c,side)==='Exile';
              if (c.isToken) {
                logs.push(`Token "${c.name}" is ${sacrificing?'sacrificed':'destroyed'} and ceases to exist.`);
                // EDHREC cluster 472 — exiled instead, it still owes the replacement's token (Nemata).
                const owed = exiling && mut.exile !== true ? deathExileCard(beforeWipe, c, side).replacementToken : null;
                if (owed) updated.pendingReplacementTokens = [...(updated.pendingReplacementTokens || []), owed];
              } else {
                // 0.3.2 T2 / CR 400.3: a wipe sends each permanent to ITS
                // OWNER's zone, so a Wrath does not launder stolen cards.
                // 0.3.4 V4: `exile` sends it to exile instead — Farewell.
                const owner = ownerOf(c, side);
                const destKey = zoneKey(owner, exiling ? 'Exile' : 'Graveyard');
                // EDHREC cluster 64 — the turn it reached the graveyard from the battlefield (Thrilling Encore).
                // EDHREC cluster 153 — an exile linked to its source (Worldgorger
                // Dragon), which the source's return reads.
                const exiled = exiling ? (mut.exile === true ? c : deathExileCard(beforeWipe, c, side)) : null;
                updated[destKey] = [...(updated[destKey] || []), exiling ? (mut.linkedExile ? { ...exiled, linkedExile: mut.linkedExile } : exiled) : { ...c, graveyardFromBattlefieldTurn: turnOrdinal(beforeWipe) }];
                logs.push(`"${c.name}" is ${exiling ? 'exiled' : sacrificing?'sacrificed and moves':'destroyed and moves'} to ${labelFor(owner)}'s ${exiling ? 'Exile' : 'Graveyard'}.`);
              }
              casualties.push({ card: c, side, exiling });
            });
            updated[fKey] = keep;
          });
          // EDHREC cluster 171 — an umbra Aura the wipe left standing is unattached; the
          // state-based actions put it into its owner's graveyard.
          if (umbraAuras.length) seatsOf(updated).forEach(seat => {
            const k = zoneKey(seat, 'Battlefield');
            if ((updated[k] || []).some(a => umbraAuras.includes(a.instanceId)))
              updated[k] = updated[k].map(a => umbraAuras.includes(a.instanceId) ? { ...a, attachedTo: null } : a);
          });
          if (mut.casualtyKey) batchCasualties.push(...casualties.map(({ card: c, side, exiling }) => casualtyRecord(beforeWipe, c, side,
            { key: mut.casualtyKey, verb: sacrificing ? 'sacrifice' : mut.exile === true ? 'exile' : 'destroy', to: exiling ? 'exile' : 'graveyard' }, wipeStatics)));
          // 0.6.0 E4 — Deadly Tempest's rider: "Each player loses life equal
          // to the number of creatures they controlled that were destroyed
          // this way." The count is knowable only HERE, so the rider rides
          // the mutation rather than a second atom guessing it.
          if (mut.lifePerDestroyed) {
            seatsOf(updated).forEach(side => {
              const n = casualties.filter(x => x.side === side && /\bcreature\b/i.test(effectiveTypeLine(x.card, wipeStatics))).length;
              if (n <= 0) return;
              updated = applyMutations({ ...updated, logHistory: logs.splice(0, logs.length) },
                [{ type: 'CHANGE_LIFE', target: side, amount: -n }], controller, { ...ctx, resolvingCard: null });
              logs.push(...updated.logHistory);
              updated = { ...updated, logHistory: [] };
            });
          }
          // Report every departure after the simultaneous move. Death
          // observers use the battlefield immediately before the wipe;
          // exiled permanents left but did not die.
          // EDHREC cluster 65 — Culling Ritual's "Add {B} or {G} for each
          // permanent destroyed this way": one colour adds outright; a choice
          // parks the allocation the table asks (or answers for a practice seat).
          if (mut.manaPerDestroyed?.length && casualties.length) {
            const who = asSeat(controller, 'player'), colors = mut.manaPerDestroyed;
            if (colors.length === 1) {
              const currentLogs = logs.splice(0, logs.length);
              updated = applyMutations({ ...updated, logHistory: currentLogs }, [{ type: 'ADD_MANA', controller: who, mana: { [colors[0]]: casualties.length } }], controller, { ...ctx, resolvingCard: null });
              logs.push(...updated.logHistory); updated = { ...updated, logHistory: [] };
            } else {
              updated = { ...updated, pendingManaAllocation: { controller: who, amount: casualties.length, allowedColors: colors, sourceCardName: mut.sourceName || 'the sweep' } };
              logs.push(`[Mana] ${labelFor(who)} adds ${casualties.length} mana among ${colors.map(c => `{${c}}`).join(' or ')} ("${mut.sourceName || 'the sweep'}").`);
            }
          }
          {const kept=updated.logHistory||[];updated=observeGraveyardArrivals(beforeWipe,updated,ctx);
            logs.push(...(updated.logHistory||[]).slice(kept.length));updated={...updated,logHistory:kept};}
          casualties.forEach(({ card: dead, side, exiling }) => {
            const currentLogs = logs.splice(0, logs.length);
            updated = emitPermanentLeft({ ...updated, logHistory: currentLogs },
              dead, side, { ...ctx, beforeBattlefieldState: beforeWipe }, { toGraveyard: !exiling, sacrificed:sacrificing }).state;
            logs.push(...updated.logHistory);
            updated = { ...updated, logHistory: [] };
          });
          updated = orderSimultaneousTriggers(updated, beforeWipe.stack);
          break;
        }

        default:
          console.warn(`Mutations: unknown mutation type: ${mut.type}`);
      }
      updated=restoreModalZoneFaces(clearMovedDepartureLinks(clearMovedSacrificeLinks(updated)));
      if(beforeLore.length){
        for(const saga of beforeLore){
          const hit=findPermanent(updated,saga.instanceId),now=hit?.card;
          if(now&&loreOf(now)>loreOf(saga)){
            updated=fireSagaChapter({...updated,logHistory:logs.splice(0)},now,hit.seat,{...ctx,deferTriggerAnnouncement:true},loreOf(saga));
            logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
          }
        }
      }
      if(beforeUntap){
        const triggers=collectUntapTriggers(beforeUntap,updated,c=>!hasLostAllAbilities(computeStatics(updated),c));
        if(triggers.length){
          updated=stackPendingUntapTriggers({...updated,logHistory:logs.splice(0,logs.length),pendingUntapTriggers:[...(updated.pendingUntapTriggers||[]),...triggers]});
          logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
        }
      }
      {const kept=updated.logHistory||[];updated=observeGraveyardArrivals(beforeGraveyard,updated,ctx);
        logs.push(...(updated.logHistory||[]).slice(kept.length));updated={...updated,logHistory:kept};}
      if(beforeTapped)updated=queueTappedTriggers(updated,collectTappedTriggers(beforeTapped,updated));
      if(hasDeferredEntry(updated)&&(updated.pendingAsEntersChoice!==state.pendingAsEntersChoice||
        updated.pendingCardPick!==state.pendingCardPick)){
        entryRest=withPriorCasualties(mutations.slice(mutIndex+1));halted=true;
      }
      // EDHREC cluster 553 — and an enduring story, gained the same way.
      const blessed = updateEnduringStory(updateCityBlessing(updated));
      if (blessed !== updated) {
        logs.push(...blessed.logHistory.slice((updated.logHistory || []).length));
        updated = {...blessed,logHistory:updated.logHistory};
      }
    });
  }

  flushExileEvents();

  if (isInstructionParkKey(updated.pendingResolutionChoice?.resumeKey)) {
    const req = updated.pendingResolutionChoice;
    const context = {...entryContext(ctx), resolvingCard:movedCardIds.has(resolvingCard?.instanceId) ? null : resolvingCard};
    return emitDamageEvents({...updated, logHistory:logs, pendingResolutionChoice:{...req, payload:{...req.payload,
      continuations:[...(req.payload?.continuations||[]), {mutations:drawRest || [], controller, context}]}}}, damageHits, {...ctx, deferTriggerAnnouncement:true, forceStackTriggers:true});
  }
  if(entryRest!==null){
    const context={...entryContext(ctx),resolvingCard:movedCardIds.has(resolvingCard?.instanceId)?null:resolvingCard};
    const paused=appendEntryContinuations({...updated,logHistory:logs},[{mutations:entryRest,controller,context}]);
    return emitDamageEvents(paused,damageHits,ctx);
  }
  // Standard fallback: a resolving spell the mutations didn't move goes to
  // the battlefield (permanents) or its controller's graveyard
  let hauntTriggered = false;
  if (resolvingCard && (resolvingCard.isTrigger || resolvingCard.isAbility)) {
    logs.push(`[Ability/Trigger] "${resolvingCard.name}" resolves and is removed from the Stack.`);
  } else if (resolvingCard && resolvingCard.isCopy && !movedCardIds.has(resolvingCard.instanceId)) {
    // 0.8.4 S16 — a COPY of a spell is not a card: an instant or sorcery
    // copy ceases to exist as it finishes resolving (CR 707.10a), and a
    // permanent-spell copy becomes a TOKEN as it resolves (CR 111.13) —
    // Reflections of Littjara copying a creature spell. Checked ahead of the
    // permanent branch, which would enter the copy as a nontoken card, and
    // ahead of the graveyard branch, which would bin a phantom. This is one
    // of the disposal sites the 0.7.9 X6 comment names; every other one
    // reads `isCopy` the same way.
    // 2D — a copy whose controller left the game mid-resolution ceases to
    // exist (CR 800.4a: its non-card stack objects cease; the 800.4 sub-rule
    // on objects: nothing is created for a departed player).
    // EDHREC cluster 551 — a copy of a mutating creature spell is mutating
    // too (CR 707.10): while its target is legal it merges, as a token.
    const copyCaster = asSeat(controller, 'player');
    // The copy is its controller's (CR 707.10), so it merges only with a creature that player owns.
    const copyHost = resolvingCard.mutating && isPermanentCard(resolvingCard) && !isEliminated(updated, copyCaster) ? mutateHostNow(updated, { ...resolvingCard, owner: copyCaster }, copyCaster) : null;
    const asToken = !copyHost && isPermanentCard(resolvingCard) && !isEliminated(updated, asSeat(controller, 'player'))
      ? tokenCopySpec(resolvingCard, { controller, amount: 1, copyingSpell: true }) : null;
    if (copyHost) {
      logs.push(`The copy of "${resolvingCard.name}" resolves and mutates as a token.`);
      updated = mergeOnResolve(updated, logs, mutateTokenOf({ ...restoreCastFace(resolvingCard), owner: copyCaster }), copyHost, copyCaster, ctx);
    } else if (asToken) {
      // An AURA copy's attachment — stamped by attachAuraOnResolve in the
      // rung, off the copy's own stack target — rides the mint (CR 111.13,
      // 303.4): the token enters attached to its host, or to its player for
      // "Enchant player". tokenCopySpec drops it on purpose (a copy of a
      // PERMANENT is unattached); this is a copy of a SPELL resolving.
      const attach = resolvingCard.attachedTo
        ? { attachedTo: resolvingCard.attachedTo, attachedToName: resolvingCard.attachedToName }
        : resolvingCard.attachedToPlayer
          ? { attachedToPlayer: resolvingCard.attachedToPlayer, attachedToName: resolvingCard.attachedToName }
          : null;
      // Said BEFORE the mint, so the token's own enters-triggers read below
      // what they belong to.
      logs.push(`The copy of "${resolvingCard.name}" resolves and becomes a token${
        attach ? ` attached to "${resolvingCard.attachedToName}"` : ''}.`);
      // (verifier) CR 111.13 — the token is NOT "created": `notCreated`
      // carries the mint past replaceMutation's token arms (Doubling Season
      // was doubling the copy; Esix's once-per-turn was being spent on it)
      // and past the applier's "creates N token(s)" line. It still ENTERS —
      // the tokenEnters and etb events below are the token's own (a "whenever
      // one or more tokens enter" trigger sees it; "would create" does not).
      const withLogs = { ...updated, logHistory: logs.splice(0, logs.length) };
      updated = applyMutations(withLogs, [{ ...asToken, ...(attach || {}), notCreated: true,
        ...(resolvingCard.copyTokenRider ? { permanentKeywords: ['haste'], atNextEndStep: 'sacrifice' } : {}) }], controller, { ...ctx, resolvingCard: null });
      logs.push(...updated.logHistory);
      updated = { ...updated, logHistory: [] };
    } else {
      logs.push(`The copy of "${resolvingCard.name}" resolves and ceases to exist.`);
      if (!ctx.fizzled && !isPermanentCard(resolvingCard) && hasEpic(resolvingCard)) {
        updated = recordEpicSpell({ ...updated, logHistory: logs.splice(0, logs.length) }, restoreCastFace(resolvingCard), controller, generateInstanceId,
          { targetCardId: ctx.targetCardId ?? ctx.targetId, targetEnteredAt: ctx.targetEnteredAt });
        logs.push(...(updated.logHistory || []));
        updated = { ...updated, logHistory: [] };
      }
    }
  } else if (resolvingCard && !movedCardIds.has(resolvingCard.instanceId) && !ctx.deferSpellDisposal) {
    // EDHREC cluster 258 — awaken: "also put N +1/+1 counters on target land
    // you control and it becomes a 0/0 Elemental creature with haste", after
    // the spell's own instructions, while the land is still a legal target.
    if (resolvingCard.awakened && !ctx.fizzled && !isPermanentCard(resolvingCard) && !isEliminated(updated, asSeat(controller, 'player'))) {
      const caster = asSeat(controller, 'player'), statics = computeStatics(updated);
      const land = awakenLandNow(updated, resolvingCard, caster, (c, seat) => canTarget(resolvingCard, caster, c, seat, statics));
      const n = awakenOf(resolvingCard)?.count || 0;
      const withLogs = { ...updated, logHistory: logs.splice(0, logs.length) };
      updated = applyMutations(withLogs, land
        ? [{ type: 'AWAKEN', cardId: land.card.instanceId, amount: n }, ...(n > 0 ? [{ type: 'ADD_COUNTER', cardId: land.card.instanceId, counterType: '+1/+1', amount: n }] : [])]
        : [{ type: 'LOG_MESSAGE', message: `[Awaken] "${resolvingCard.name}": its land is no longer a legal target — nothing is awakened.` }],
        caster, { ...ctx, resolvingCard: null });
      logs.push(...updated.logHistory);
      updated = { ...updated, logHistory: [] };
    }
    // 2D / CR 800.4a — a seat that LEFT THE GAME while this spell resolved
    // (its own "you lose the game", a "target player loses the game" aimed
    // at the card's owner) took its cards with it, and a spell it controlled
    // but did not own is exiled to that owner (elimination.js, clause 4).
    // The card is not on the stack any more when the departure runs — the
    // applier holds it here — so the departure cannot reach it and this
    // disposal reads the record instead: nothing is put into a departed
    // seat's zones and nothing enters a battlefield for it (the verifier's
    // find: a Glorious End of the loser's landed back in its graveyard, a
    // Demonic Pact entered under it). No `cardsExiled` event, as the
    // departure's own exiles fire none.
    const owner = ownerOf(resolvingCard, controller);
    const caster = asSeat(controller, 'player');
    if (!ctx.fizzled && !isPermanentCard(resolvingCard) && hasEpic(resolvingCard)) {
      updated = recordEpicSpell({ ...updated, logHistory: logs.splice(0, logs.length) }, restoreCastFace(resolvingCard), caster, generateInstanceId,
        { targetCardId: ctx.targetCardId ?? ctx.targetId, targetEnteredAt: ctx.targetEnteredAt });
      logs.push(...(updated.logHistory || []));
      updated = { ...updated, logHistory: [] };
    }
    // EDHREC cluster 259 — cipher (engine/cipher.js): the card may be exiled
    // encoded on a creature its controller controls instead.
    const cipherStatics = printedCipher(resolvingCard) && !ctx.fizzled && !isPermanentCard(resolvingCard) &&
      !isEliminated(updated, owner) && !isEliminated(updated, caster) && !ctx.exileOnResolve && !ctx.rebound && !castExileFor(resolvingCard) ? computeStatics(updated) : null;
    const cipherTypeLine = c => effectiveTypeLine(c, cipherStatics);
    const cipherHosts = cipherStatics ? cipherHostCandidates(updated, caster, cipherTypeLine) : [];
    if (cipherHosts.length && seatIsHuman(updated, caster)) {
      // Asked: the card waits with the question and goes where the answer says.
      updated.pendingResolutionChoice = { type: 'resolutionChoice', kind: 'cards', cards: cipherHosts, min: 0, max: 1,
        controller: caster, who: caster, audience: caster, sourceCardName: resolvingCard.name, choiceLabel: 'encode on a creature',
        prompt: `Cipher: you may exile "${resolvingCard.name}" encoded on a creature you control. Whenever that creature deals combat damage to a player, you may cast a copy of it without paying its mana cost.`,
        resumeKey: 'cipherEncode', remainingSeats: [], answers: [], payload: { card: restoreCastFace(resolvingCard), controller: caster, owner } };
      logs.push(`"${resolvingCard.name}" resolves; ${labelFor(caster)} may encode it on a creature.`);
    } else if (cipherHosts.length) {
      const host = bestCipherHost(updated, caster, cipherTypeLine, c => effectiveStats(updated, c).power);
      const exKey = zoneKey(owner, 'Exile');
      updated[exKey] = [...(updated[exKey] || []), encodeOn(restoreCastFace(resolvingCard), host)];
      logs.push(`[Cipher] "${resolvingCard.name}" resolves and is exiled encoded on "${host.name}".`);
    } else if (isEliminated(updated, owner)) {
      logs.push(`"${resolvingCard.name}" leaves the game with ${labelFor(owner)} — it is put nowhere.`);
    } else if (isEliminated(updated, caster)) {
      const exKey = zoneKey(owner, 'Exile');
      const exiled = { ...restoreCastFace(resolvingCard) };
      delete exiled.castPermission;
      updated[exKey] = [...(updated[exKey] || []), exiled];
      logs.push(`"${resolvingCard.name}" is exiled to ${labelFor(owner)}'s exile — ${labelFor(caster)} controlled it and has left the game.`);
    } else if (isPermanentCard(resolvingCard) && resolvingCard.mutating && mutateHostNow(updated, resolvingCard, caster)) {
      // EDHREC cluster 551 — a mutating creature spell whose target is still
      // legal does not enter: it merges (CR 702.140c, engine/mutate.js).
      updated = mergeOnResolve(updated, logs, restoreCastFace(resolvingCard), mutateHostNow(updated, resolvingCard, caster), caster, ctx);
    } else if (isPermanentCard(resolvingCard)) {
      // EDHREC cluster 551 — a mutating spell whose target is gone or no
      // longer legal is a creature spell again and enters (CR 702.140b).
      const entering = resolvingCard.mutating ? { ...resolvingCard } : resolvingCard;
      if (resolvingCard.mutating) {
        logs.push(`[Mutate] "${resolvingCard.name}": its target is no longer legal — it enters the battlefield as a creature.`);
        delete entering.mutating; delete entering.mutateTargetId;
      }
      const withLogs = { ...updated, logHistory: logs.splice(0, logs.length) };
      // 0.8.4 S18 — a permanent spell resolving IS a cast permanent entering.
      updated = enterBattlefield(withLogs, entering, controller, { ...ctx, castEntry: true, enteredFrom: { zone: 'Stack', seat: null, cardId: resolvingCard.instanceId } });
      logs.push(...updated.logHistory);
      updated = { ...updated, logHistory: [] };
      logs.push(deferredEntryChoice(updated.pendingAsEntersChoice)?`"${resolvingCard.name}" awaits its entry choice.`:
        (updated[zoneKey(caster, 'Battlefield')] || []).some(c => c.instanceId === resolvingCard.instanceId) ? `"${resolvingCard.name}" resolves and enters the Battlefield.` : `"${resolvingCard.name}" finishes resolving without entering the battlefield.`);
    } else if (isAdventureSpell(resolvingCard) && !ctx.fizzled) {
      // EDHREC cluster 129 — CR 715.4: an Adventure that resolves is exiled
      // instead of going to a graveyard, and its controller may cast the
      // permanent face from exile for as long as it stays there. Read off the
      // card (its cast face), never a stack flag: a countered or fizzled
      // Adventure goes to the graveyard (`ctx.fizzled` from the fizzle paths),
      // and the human intakes rebuild ctx without item fields. A copy never
      // reaches here — the copy branch above ends it.
      const owner = ownerOf(resolvingCard, controller);
      const exKey = zoneKey(owner, 'Exile');
      updated[exKey] = [...(updated[exKey] || []), adventureExileCard(resolvingCard, asSeat(controller, 'player'))];
      logs.push(`"${resolvingCard.name}" resolves and goes on an adventure — ${labelFor(asSeat(controller, 'player'))} may cast ${JSON.stringify(restoreCastFace(resolvingCard).cardFaces?.[0]?.name || restoreCastFace(resolvingCard).name)} from exile.`);
      updated = fireCardsExiled({ ...updated, logHistory: [] }, owner, ctx);
      logs.push(...(updated.logHistory || []));
      updated = { ...updated, logHistory: [] };
    } else if (isOmenSpell(resolvingCard) && !ctx.fizzled) {
      // CR 720 — an Omen that resolves is shuffled into its owner's library
      // instead of going to a graveyard; countered, it goes to the graveyard.
      const libKey = zoneKey(owner, 'Library');
      updated[libKey] = shuffle([...(updated[libKey] || []), restoreCastFace(resolvingCard)]);
      logs.push(`"${resolvingCard.name}" resolves — ${JSON.stringify(restoreCastFace(resolvingCard).cardFaces?.[0]?.name || restoreCastFace(resolvingCard).name)} is shuffled into ${labelFor(owner)}'s library.`);
    } else if (hasParadigm(resolvingCard) && !ctx.fizzled) {
      // EDHREC cluster 553 — paradigm (engine/paradigm.js): "Then exile this
      // spell", and the first spell of its name its controller resolves is
      // the card a copy is cast from at their precombat main phases.
      updated = exileForParadigm({ ...updated, logHistory: [] }, restoreCastFace(resolvingCard), caster);
      updated = fireCardsExiled(updated, owner, ctx);
      logs.push(...updated.logHistory);
      updated = { ...updated, logHistory: [] };
    } else if (ctx.rebound && !ctx.exileOnResolve && !exileResolvingSpell && !castExileFor(resolvingCard)) {
      updated = exileForRebound({ ...updated, logHistory: [] }, resolvingCard, controller, generateInstanceId);
      updated = fireCardsExiled(updated, owner, ctx);
      logs.push(...updated.logHistory);
      updated = { ...updated, logHistory: [] };
    } else if (ctx.exileOnResolve || exileResolvingSpell || castExileFor(resolvingCard)) {
      // 0.7.9 X6 — CR 702.34a: a spell cast for its flashback cost is EXILED
      // instead of going to the graveyard. This is the LOOP GUARD, not a
      // flourish — without it the card lands back in the graveyard castable
      // again, and Faithless Looting draws the deck.
      //
      // Written into the pile directly, exactly as the graveyard branch below
      // does, rather than recursing through MOVE_CARD: that applier finds a
      // resolving card only via `ctx.resolvingCard`, and a nested
      // applyMutations would run this same disposal fallback a second time.
      // Exile is owner-keyed (CR 400.3), so it goes to the OWNER's pile.
      const owner = ownerOf(resolvingCard, controller);
      const exKey = zoneKey(owner, 'Exile');
      // EDHREC cluster 308 — with time counters, suspended (engine/suspend.js
      // takes it on; a card without suspend gains it, as Delay's does).
      const filed = restoreCastFace(resolvingCard), timed = exileResolvingTime > 0 && !ctx.exileOnResolve;
      updated[exKey] = [...(updated[exKey] || []), timed ? { ...filed, counters: { ...normalizeCounters(filed), time: exileResolvingTime },
        ...(hasSuspend(filed) ? {} : { keywords: [...(filed.keywords || []), 'Suspend'] }) } : filed];
      logs.push(`"${resolvingCard.name}" resolves and is exiled${ctx.exileOnResolve ? ' by its casting permission' : timed ? ` with ${exileResolvingTime} time counters on it` : ' — its own text says so'}.`);
      // 0.7.6 V1 — something did just leave for exile, and the listeners for
      // that are on the bus, not in this branch.
      updated = fireCardsExiled({ ...updated, logHistory: [] }, owner, ctx);
      logs.push(...(updated.logHistory || []));
      updated = { ...updated, logHistory: [] };
    } else if (updated.returnSpellToHand === resolvingCard.instanceId && !ctx.fizzled) {
      // EDHREC cluster 256 — "If you win, return Research the Deep to its owner's hand."
      const handKey = zoneKey(ownerOf(resolvingCard, controller), 'Hand');
      updated[handKey] = [...(updated[handKey] || []), restoreCastFace(resolvingCard)];
      delete updated.returnSpellToHand;
      logs.push(`"${resolvingCard.name}" resolves and returns to its owner's hand.`);
    } else if (returnsByBuyback(resolvingCard, { fizzled: !!ctx.fizzled })) {
      // EDHREC cluster 214 — buyback: the spell returns to its owner's hand.
      const handKey = zoneKey(ownerOf(resolvingCard, controller), 'Hand');
      updated[handKey] = [...(updated[handKey] || []), restoreCastFace(resolvingCard)];
      logs.push(`[Buyback] "${resolvingCard.name}" resolves and returns to its owner's hand.`);
    } else {
      const graveKey = zoneKey(ownerOf(resolvingCard, controller), 'Graveyard');
      const filed = restoreCastFace(resolvingCard);
      updated[graveKey] = [...(updated[graveKey] || []), filed];
      logs.push(`"${resolvingCard.name}" resolves and moves to Graveyard.`);
      if (!ctx.fizzled && !isPermanentCard(resolvingCard) && hasHaunt(filed) && !isEliminated(updated, owner) && !isEliminated(updated, caster)) {
        updated.stack = [...(updated.stack || []), makeHauntExileTrigger(filed, caster, generateInstanceId)];
        hauntTriggered = true;
        logs.push(`[Haunt] "${filed.name}" is put into ${labelFor(owner)}'s graveyard — Haunt triggers.`);
      }
    }
  }

  // EDHREC cluster 542 — "End the turn" (CR 723.1c–d): state-based actions
  // are checked, then the game skips straight to the cleanup step
  // (engine/cleanupStep.js), which moves on to the next turn unless a
  // discard is the human's to choose or something triggers during it.
  // An ability that triggered during the process waits on the stack in that
  // cleanup step, where the active player receives priority (CR 723.2); the
  // pass that empties it begins the cleanup again.
  if (turnEnded) {
    const checked = runStateBasedActions({ ...updated, currentPhase: 'cleanup', priorityPlayer: null, passedInSuccession: 0, logHistory: logs.splice(0, logs.length) },
      { ...ctx, resolvingCard: null, forceStackTriggers: true });
    const held = checked.stack.length || checked.pendingResolutionChoice || checked.pendingDiscardRequest || checked.pendingCardPick || checked.pendingZoneTarget;
    const ended = held ? { ...checked, priorityPlayer: activeForPriority(checked) } : runCleanupStep(checked, ctx.tokensData ? { tokensData: ctx.tokensData } : {});
    logs.push(...ended.logHistory);
    updated = { ...ended, logHistory: [] };
  }

  // State-based: auras whose host left the battlefield follow it to the
  // grave; creatures at 0 toughness die (through MOVE_CARD → `dies` fires).
  // runStateBasedActions subsumes the aura sweep and loops to a fixed point.
  const arrivals=observeGraveyardArrivals(state,{...updated,logHistory:logs},ctx);
  const completed = emitDamageEvents({
    ...arrivals
  }, damageHits, ctx);
  const orderedDamage = damageHits.length || mutations.some(m => m.type === 'MILL') ? orderSimultaneousTriggers(completed, state.stack) : completed;
  // EDHREC cluster 267 — "exile … until this leaves the battlefield": a card
  // whose exiling object has left returns under its owner's control as the
  // batch closes (CR 610.3a; no trigger, no stack).
  const ordered = untilLeavesDue(orderedDamage).length ? returnUntilLeaves(orderedDamage, controller, ctx) : orderedDamage;
  const settled=ctx.deferStateBasedActions?ordered:runStateBasedActions(ordered,{...ctx,deferTappedTriggers:true});
  const tapped=stackPendingTappedTriggers(settled,ctx,state.stack);
  const sacrificed=mutations.some(m=>m.sacrifice===true||m.type==='SACRIFICE_ALL');
  const landPlay=mutations.find(m=>m.type==='FINISH_LAND_PLAY');
  if(landPlay){
    const previous=(state.stack||[]).filter(item=>landPlay.previousStackIds.includes(item.instanceId));
    const ordered=orderSimultaneousTriggers(tapped,previous);
    return ctx.deferTriggerAnnouncement?ordered:orderNewControllerTriggers(ordered,previous);
  }
  const copied=mutations.some(m=>m.type==='COPY_SPELL');
  // EDHREC cluster 294 — a reflexive ability is ordered and aimed with the
  // triggers its batch caused.
  const reflexive=mutations.some(m=>m.type==='STACK_REFLEXIVE');
  const final=ctx.simultaneousDamage||sacrificed||copied||reflexive?orderSimultaneousTriggers(tapped,state.stack):tapped;
  return (copied||sacrificed||reflexive||hauntTriggered||mutations?.some(m=>['ADD_COUNTER','PROLIFERATE_PICKED','TRANSFORM'].includes(m.type)))&&!ctx.deferTriggerAnnouncement?orderNewControllerTriggers(final,state.stack):final;
};

// EDHREC cluster 267 — the returns of "until ~ leaves the battlefield".
export const returnUntilLeaves = (state, controller, ctx) => {
  const due = untilLeavesDue(state);
  const lines = due.map(({ card }) => `"${card.name}" returns to the battlefield — "${card.exiledBy.name}" left the battlefield.`);
  return applyMutations({ ...state, logHistory: [...(state.logHistory || []), ...lines] },
    due.map(({ card, owner }) => ({ type: 'MOVE_CARD', cardId: card.instanceId, to: 'battlefield', controller: owner, summoningSickness: true })),
    controller, { ...ctx, resolvingCard: null, beforeBattlefieldState: undefined });
};

/**
 * What a mana ability does besides its mana (CR 605.3b: all of it as it
 * resolves, at once): the riders of the tapped source's line, or a line in
 * the log that says what is left to do by hand.
 */
export const manaLineAfterMutations = (state, { instanceId, name, after }, side) => {
  const source = after && findPermanent(state, instanceId)?.card;
  if (!source) return [];
  return manaLineRiderServed(after) ? manaLineRiderMutations(after, source, side, state)
    : [{ type: 'LOG_MESSAGE', message: `[Rules] "${name || source.name}": the game can't read the rest of this mana ability: "${manaRiderText(after.slice(after.indexOf(':') + 1).trim())}". Do it by hand.` }];
};

/**
 * 0.7.3 S5 — consume the tapPlan entries the solver stamped `sacrifice: true`
 * (a Treasure's self-sacrifice). Routed through the ONE applier so `dies`
 * fires, observers see it, and the token dissolves under state-based actions
 * — the same reasoning the ability-cost path documents. A plan with no
 * stamped entries returns the state untouched, so every applier site can
 * call this unconditionally after its tap-marking.
 */
export const applyTapPlanSacrifices = (state, tapPlan, side, ctx = {}) => {
  state=queueTappedTriggers(state,tappedTriggerRecords(state,(tapPlan||[]).filter(t=>!t.preFloated&&!t.noTap).map(t=>t.instanceId),{forMana:true,manaByCardId:manaByCardIdFromPlan(tapPlan)}));
  const sacs = (tapPlan || []).filter(t => t.sacrifice);
  // 0.8.1 — and the PAIN riders (Talismans, pain lands): one damage per
  // tapped source whose chosen option carries it, through CHANGE_LIFE so the
  // damage-replacement layer sees it like any other damage.
  const pains = (tapPlan || []).filter(t => t.pain > 0);
  // EDHREC cluster 547 — and the counter a mana ability removes from its own
  // source as it resolves ("{T}: Add {U}. Remove a time counter from this
  // land.", Temple of Cyclical Time): one per tapped source whose option carries it.
  const sheds = (tapPlan || []).filter(t => t.shed);
  // And whatever else the ability does (The Great Henge's 2 life).
  const afters = (tapPlan || []).filter(t => t.after).flatMap(t => manaLineAfterMutations(state, t, side));
  // Resume legacy serialized opponent-token riders. Newly produced mana
  // plans use the targeted tap trigger queued above.
  const opponents = opponentsOf(state, side);
  const riderMuts = [];
  (tapPlan || []).forEach(t => (t.riders || []).forEach(r => {
    // Compatibility for old serialized rider payloads. A live source uses
    // its new stack trigger and must never create a second, immediate token.
    const source=findPermanent(state,t.instanceId)?.card;
    if (r.kind === 'opponentToken' && !source?.phasedOut && !(source&&compileAbilities(source).some(selfManaTapToken))) {
      const spec = parseTokenSpec(`create a ${r.text}`);
      if (!spec || spec.kind === 'unparsed') return;
      riderMuts.push({
        type: 'CREATE_TOKEN', controller: null,
        name: spec.name || `${spec.subtype} Token`, typeLine: spec.typeLine || `Token Creature — ${spec.subtype}`,
        power: spec.power, toughness: spec.toughness, color: spec.color, amount: 1,
        rulesText: spec.rulesText || `${spec.power}/${spec.toughness} ${spec.color || ''} ${spec.subtype} creature token.`.replace(/\s+/g, ' '),
        custom: true, riderSource: t.name
      });
    }
  }));
  // 0.8.2 S14 — life paid for Phyrexian mana rides the payment, not the tap
  // plan; the caller hands it over on the context. Life PAID, not damage.
  const lifePaid = Number(ctx.lifePaid) || 0;
  if (sacs.length === 0 && pains.length === 0 && sheds.length === 0 && afters.length === 0 && riderMuts.length === 0 && lifePaid === 0) return stackPendingTappedTriggers(state,ctx);
  const logs = [...(state.logHistory || [])];
  if (lifePaid > 0) logs.push(`[Mana] ${labelFor(side)} pays ${lifePaid} life for Phyrexian mana.`);
  if (sacs.length > 0) logs.push(`[Mana] ${labelFor(side)} sacrifices ${sacs.map(t => `"${t.name}"`).join(', ')} for mana.`);
  pains.forEach(t => logs.push(`[Mana] "${t.name}" deals ${t.pain} damage to ${labelFor(side)}.`));
  let opp = null;
  let parked = null;
  if (riderMuts.length > 0) {
    if (opponents.length === 0) {
      logs.push(`[Mana] "${riderMuts[0].riderSource}": no opponent to create the token — nothing is created.`);
      riderMuts.length = 0;
    } else if (opponents.length === 1 || seatIsAi(state, side) || state.pendingPlayerChoice) {
      opp = opponents.length === 1 ? opponents[0]
        : (chooseOpponent(state, side, { purpose: 'damage', candidates: opponents }) || opponents[0]);
      riderMuts.forEach(m => { m.controller = opp; });
      riderMuts.forEach(m => logs.push(`[Mana] "${m.riderSource}": ${labelFor(opp)} creates a ${m.name}.`));
    } else {
      parked = {
        type: 'choosePlayer', who: side, controller: side, purpose: 'damage', among: opponents,
        sourceCardName: riderMuts[0].riderSource,
        prompt: `"${riderMuts[0].riderSource}" — choose the opponent who creates the token`,
        resumeKey: ORCHARD_KEY, payload: { mutations: riderMuts.map(m => ({ ...m })) },
        audience: side, remainingSeats: [], answers: [], mode: 'simultaneous'
      };
      logs.push(`[Mana] "${riderMuts[0].riderSource}": ${labelFor(side)} chooses an opponent.`);
      riderMuts.length = 0;
    }
  }
  const applied = applyMutations({ ...state, logHistory: logs }, [
    ...sacs.map(t => ({ type: 'MOVE_CARD', cardId: t.instanceId, to: 'graveyard', controller: side, sacrifice:true })),
    ...pains.map(t => ({ type: 'CHANGE_LIFE', target: side, amount: -t.pain, isDamage: true,
      sourceCard: { name: t.name, typeLine: '', instanceId: t.instanceId }, sourceSide: side })),
    ...sheds.map(t => ({ type: 'REMOVE_COUNTER', cardId: t.instanceId, counterType: t.shed, amount: 1 })),
    ...afters,
    ...riderMuts,
    ...(lifePaid > 0 ? [{ type: 'CHANGE_LIFE', target: side, amount: -lifePaid }] : [])
  ], side, ctx);
  return parked ? { ...applied, pendingPlayerChoice: parked } : applied;
};

// Legacy saved-choice resumer: the chosen opponent
// creates the parked token(s).
//
// The candidates are read LIVE at answer time (§0.4 R14), and a stale answer
// — a seat that left while the choice was open, or one that was never among
// the candidates — is NOT honoured and never falls to the policy for the
// human: this is the THIRD arm of the rule the rung resumer (resolution.js)
// and the applier's `CHOOSE_PLAYER` resumer state, and the wave-4 verifier's
// find is that it alone still policy-picked. Two or more live candidates
// RE-PARK the human's request over the live list, the sole one is taken with
// a line, none creates nothing. A PAYER that has itself left the game
// (wave-4) creates nothing and is not asked again — its rider ceased to exist
// with it (CR 800.4a). An AI payer (a pod seat, the human chair
// AI-played) decides by policy as it always did — its answer never came
// from a surface that could go stale.
const ORCHARD_KEY = 'orchardSpirit';
registerResumer(ORCHARD_KEY, (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const withLine = (s, line) => ({ ...s, logHistory: [...(s.logHistory || []), line] });
    const among = (Array.isArray(request.among) ? request.among : []).filter(s => liveSeats(state).includes(s));
    const answered = asSeat(answers.find(a => a?.seat === request.audience)?.answer, null);
    const name = request.sourceCardName || 'Forbidden Orchard';
    const controller = asSeat(request.controller, 'player');
    let chosen = answered && among.includes(answered) ? answered : null;
    let next = state;
    if (!chosen) {
      const why = staleAnswerReason(state, answered);
      // Wave-4 fix (verifier PROBLEM 1) — the PAYER has left the game. The
      // rider is an ability of a seat no longer at the table (CR 800.4a: its
      // abilities cease to exist with it), so no opponent is chosen for it
      // and no token is created — and, above all, the departed seat is not
      // asked to choose again. `seatIsHuman` reads the seat's KIND and never
      // its `eliminated` stamp, so the re-park below used to fire for a
      // corpse. DECLARED pod-only behaviour change: before this fix the
      // Spirit was created for `chooseOpponent`'s pick when the payer left
      // mid-choice; now nothing is created and the log says why.
      // `isEliminated`, not `!liveSeats().includes(…)` (wave-4 fix pass,
      // verifier P5): every arm of this rule reads HAS LEFT the same way, and
      // an id the state does not seat at all is not a corpse.
      if (isEliminated(state, controller)) {
        return withLine(state, `[Mana] "${name}": ${labelFor(controller)} has left the game — no opponent is chosen; nothing is created.`);
      }
      if (among.length === 0) return withLine(state, `[Mana] "${name}": ${why} — no opponent is left to create the token; nothing is created.`);
      if (among.length > 1 && seatIsHuman(state, controller)) {
        return { ...withLine(state, `[Mana] "${name}": ${why} — ${labelFor(controller)} chooses again.`), pendingPlayerChoice: { ...request, among } };
      }
      chosen = among.length === 1 ? among[0]
        : (chooseOpponent(state, controller, { purpose: 'damage', candidates: among }) || among[0]);
      next = withLine(state, `[Mana] "${name}": ${why} — ${among.length === 1 ? `${labelFor(chosen)} is the only opponent left` : `${labelFor(controller)} chooses ${labelFor(chosen)}`}.`);
    }
    const muts = (request.payload?.mutations || []).map(m => ({ ...m, controller: chosen }));
    const lines = muts.map(m => `[Mana] "${m.riderSource || name}": ${labelFor(chosen)} creates a ${m.name}.`);
    return applyMutations({ ...next, logHistory: [...(next.logHistory || []), ...lines] }, muts, controller, { ...(ctx || {}), resolvingCard: null });
  }
}));

// The resumer for a CHOOSE_PLAYER the applier parked or answered inline
// (§9.3, §0.4 M18): the compiler's resumer (`payload.innerResumeKey` —
// 'compiledAudience', registered by abilityTriggers.js) re-runs the atom for
// the chosen seat; THIS one applies `payload.rest` — the mutations of the
// batch the choice halted — AFTER it, exactly once. The inner resumer is
// handed a request whose `payload.rest` is EMPTY, so whether it applies
// `payload.rest` (the plan's §9.3 wording) or only the atom (3D's step text)
// the rest of the batch is neither lost nor applied twice: the contract is
// the applier's, not a promise the compiler's resumer has to keep. No inner
// resumer (a module graph reset, an unregistered key) discards the choice
// with the same line the applier logs and still applies `rest`.
// The candidates are read LIVE at answer time (§0.4 R14): an answer naming
// a seat that left while the choice was open is not honoured — the sole
// live candidate is taken, two or more RE-PARK the human's request over the
// live list (the same request, `rest` and all; never the policy for the
// human's choice), none applies `rest` alone with a line. A CHOOSER that has
// itself left the game (wave-4) is never asked again: nobody chooses, the
// atom declines, and `rest` — the tail of THAT seat's effect — goes with it
// rather than being applied with a corpse as its controller (the fix pass's
// P2; the arm below carries the measurement).
registerResumer(CHOOSE_PLAYER_KEY, (request, ctx) => ({
  decide: () => null,
  settle: (state, answers, meta) => {
    const innerKey = request?.payload?.innerResumeKey;
    const rest = Array.isArray(request?.payload?.rest) ? request.payload.rest : [];
    const controller = asSeat(request?.controller, 'player');
    const withLine = (s, line) => ({ ...s, logHistory: [...(s.logHistory || []), line] });
    const applyRest = (s) => (rest.length > 0 ? applyMutations(s, rest, controller, { ...(ctx || {}), resolvingCard: null }) : s);
    const live = liveSeats(state);
    const among = [...new Set(Array.isArray(request?.among) ? request.among : [])].filter(s => live.includes(s));
    const answered = asSeat((Array.isArray(answers) ? answers : []).find(a => a?.seat === request?.audience)?.answer, null);
    let settledAnswers = answers;
    // Wave-4 fix (verifier PROBLEMS 1 and 2) — the CHOOSER has left the game.
    // It is not asked again (`seatIsHuman` reads the seat's kind, not its
    // `eliminated` stamp, so the re-park below used to fire for a corpse and
    // `settleDepartedSeat`'s second sweep then nulled the slot, taking
    // `payload.rest` with it and losing every mutation after the choice in
    // silence). The atom declines — nobody chose.
    //
    // Wave-4 fix pass (verifier P2) — and `payload.rest` GOES WITH IT, with a
    // line. The first fix applied the tail, which meant re-entering
    // `applyMutations` with the DEPARTED seat as its controller: every
    // mutation of a compiled batch defaults its controller and most default
    // their target to it, so the tail wrote into a seat CR 800.4a clause 1
    // had already emptied. Measured: a `CHANGE_LIFE {target:'player',-50}`
    // tail took a departed seat's life 40 → -10 AFTER `=== PLAYER leaves the
    // game (life) ===`, and `standingsFor` reads `state[zoneKey(seat,
    // 'Life')]` LIVE at game-over time, so the final standings — and wave 5's
    // scoreboard matrix — printed a life total that seat never had; a
    // `DRAW_CARDS {controller:'player'}` tail stamped `playerDeckedOut` and
    // logged `PLAYER attempts to draw from an empty library — that's a game
    // loss!` about a seat already stamped `eliminated`. That is exactly the
    // wrong-status-line class this whole fix is named after. There is no live
    // seat to attribute the tail to (it is ONE effect with ONE controller,
    // and that controller is gone), and "apply the parts that do not name the
    // corpse" is the per-mutation seat-guessing that produced the bug: the
    // rest of the effect goes with the player whose effect it was, and the
    // log says so.
    //
    // Wave-4 fix pass 2 (verifier P2) — and the arm is HOISTED above the
    // stale-answer branch it used to sit inside. Inside it, a VALID answer
    // for a corpse skipped the guard entirely and `rest` was applied with the
    // departed seat as its controller — the exact write this arm exists to
    // remove, reached by the one route that does not go through "the answer
    // is stale". Measured before the hoist: a four-seat `CHOOSE_PLAYER among
    // ai,ai2,ai3` + `CHANGE_LIFE {target:'ai3',-7}` batch with `player`
    // stamped eliminated, resumed with the perfectly legal answer `'ai2'`,
    // took ai3 40 → 33 and logged no departure line at all. The rule is the
    // ARM's, not the route's: the other three seat-departure arms
    // (resolution.js's Defiler settle and rung resumer, the applier's own
    // park) guard at the top of settle, and this one now agrees. No
    // production route reaches the difference — `dropRequestsFor` nulls the
    // slot before anything can answer, and `Tabletop`'s `handlePlayerChoice`
    // reads the now-null slot — so this makes a rule total rather than fixing
    // a live bug.
    if (isEliminated(state, controller)) {
      const name = request?.sourceCardName || 'An effect';
      const tail = rest.length > 0 ? ' the rest of the effect goes with it.' : ' the effect does nothing.';
      return withLine(state, `[Request] "${name}": ${labelFor(controller)} has left the game — no player is chosen;${tail}`);
    }
    if (!(answered && among.includes(answered))) {
      const name = request?.sourceCardName || 'An effect';
      // Wave-4 fix — liveness, not candidacy (see `staleAnswerReason`).
      const why = staleAnswerReason(state, answered);
      if (among.length === 0) return applyRest(withLine(state, `"${name}": ${why} — there is no legal player to choose; the effect does nothing.`));
      if (among.length > 1 && seatIsHuman(state, controller)) {
        return { ...withLine(state, `[Request] "${name}": ${why} — ${labelFor(controller)} chooses again.`), pendingPlayerChoice: { ...request, among } };
      }
      const chosen = among.length === 1 ? among[0]
        : (chooseOpponent(state, controller, { purpose: request?.purpose || 'target', candidates: among }) || among[0]);
      settledAnswers = [{ seat: request?.audience, answer: chosen }];
    }
    const factory = resumerFor(innerKey);
    const innerRequest = { ...request, resumeKey: innerKey, payload: { ...(request?.payload || {}), rest: [] } };
    delete innerRequest.payload.innerResumeKey;
    const built = factory ? factory(innerRequest, ctx) : null;
    const settled = built && typeof built.settle === 'function'
      ? built.settle(state, settledAnswers, meta)
      : withLine(state, `[Request] no resumer for ${innerKey} — the choice is discarded.`);
    return applyRest(settled);
  }
}));

/**
 * 0.8.1 — the pain a floated colour costs: the smallest pain among the free
 * options that produce it, or 0 when a painless option does. Shared by the
 * AI's TAP_CARD float and the player's click-to-tap.
 */
export const painForFloatedColor = (options, color) => {
  const producing = (options || []).filter(o => !o.cost && !o.sacrifice && (o.bundle?.[color] || 0) > 0);
  if (producing.length === 0 || producing.some(o => !o.pain)) return 0;
  return Math.min(...producing.map(o => o.pain));
};
/**
 * EDHREC cluster 547 — the counter a floated colour's mana ability removes
 * from its source (Temple of Cyclical Time's time counter), or null when an
 * option without the rider produces that colour. The floats' twin of the tap
 * plan's `shed`.
 */
export const shedForFloatedColor = (options, color) => {
  const producing = (options || []).filter(o => !o.cost && !o.sacrifice && (o.bundle?.[color] || 0) > 0);
  if (producing.length === 0 || producing.some(o => !o.shed)) return null;
  return producing[0].shed;
};


// The tail every proliferate choice shares once its picks have landed: the
// parked continuations, then the state-based sweep the last of them may have
// deferred, then the triggers the whole thing raised, in order.
const finishProliferateChoice = (state, request, data, ctx) => {
  let next = continueEntryInstructions(state,data.continuations,{...ctx,forceStackTriggers:true,deferTriggerAnnouncement:true});
  if (next.pendingResolutionChoice || next.pendingAsEntersChoice || next.pendingCardPick) return next;
  if (!data.continuations.at(-1)?.context?.deferStateBasedActions) next = applyMutations(next,[],request.controller,ctx);
  return orderNewControllerTriggers(orderSimultaneousTriggers(next,data.previousStack),data.previousStack);
};
const validChoiceIds = (ids, data) => Array.isArray(ids) && new Set(ids).size === ids.length && ids.every(id=>data.candidateIds.includes(id));
// EDHREC cluster 131 — the human's Ring-bearer: the chosen creature, still
// the same object; a stale or invalid answer asks again with the same
// continuations.
registerResumer('ringBearer', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const ids = answers.at(-1)?.answer, data = request.payload, seat = request.controller;
  if (!Array.isArray(ids) || ids.length !== 1 || !data.candidateIds.includes(ids[0])) return {...state,pendingResolutionChoice:request};
  const live = (state[zoneKey(seat,'Battlefield')]||[]).find(c => c.instanceId === ids[0] && !c.phasedOut);
  if (!live || (live.enteredAt ?? null) !== (data.candidateEnteredAt?.[ids[0]] ?? null)) {
    const cands = ringBearerCandidates(state, seat, computeStatics(state));
    if (cands.length > 1) return {...state,pendingResolutionChoice:{...request, cards:cands, answers:[],
      payload:{...data, candidateIds:cands.map(c=>c.instanceId), candidateEnteredAt:Object.fromEntries(cands.map(c=>[c.instanceId,c.enteredAt??null]))}}};
  }
  const deferred = {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true};
  const next = applyMutations(state,[{type:'RING_TEMPTS',controller:seat,bearerId:live?ids[0]:null,sourceName:data.sourceName}],seat,deferred);
  return finishProliferateChoice(next, request, data, ctx);
}}));
// EDHREC cluster 256 — a human's clash card: kept on top, or put on the
// bottom if it is still the top card; then what the effect does next.
// EDHREC cluster 259 — cipher's encoding: the creature the human picked, or
// none (the card goes to its owner's graveyard, as it would have).
registerResumer('cipherEncode', (request, ctx) => ({ decide: () => null, settle: (state, answers) => {
  const { card, controller: seat, owner } = request.payload || {};
  if (!card) return state;
  const id = answers.at(-1)?.answer?.[0] || null;
  const host = id && (state[zoneKey(seat, 'Battlefield')] || []).find(c => c.instanceId === id && !c.phasedOut);
  const key = zoneKey(owner, host ? 'Exile' : 'Graveyard');
  const next = { ...state, [key]: [...(state[key] || []), host ? encodeOn(card, host) : card],
    logHistory: [...(state.logHistory || []), host ? `[Cipher] "${card.name}" is exiled encoded on "${host.name}".` : `"${card.name}" is not encoded and moves to Graveyard.`] };
  return applyMutations(next, [], seat, { ...ctx, resolvingCard: null });
} }));

// EDHREC cluster 551 — a resolving mutating spell (or its copy, as a token)
// merging with its creature: its controller puts it on top or underneath —
// the human asked ('mutateOrder'), an engine seat on top when the card's
// printed power is greater (engine/mutate.js). Writes the disposal's logs.
const mergeOnResolve = (updated, logs, spell, host, caster, ctx) => {
  if (seatIsHuman(updated, caster)) {
    logs.push(`"${spell.name}" resolves; ${labelFor(caster)} puts it on top of or under "${host.card.name}".`);
    return { ...updated, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'options', controller: caster, who: caster, audience: caster,
      sourceCardName: spell.name, choiceLabel: 'Mutate',
      choiceNote: `Mutate: put "${spell.name}" on top of "${host.card.name}" (the creature becomes ${spell.name}, ${spell.power ?? '?'}/${spell.toughness ?? '?'}) or underneath it (it stays ${host.card.name}). Either way it has the abilities of both, and keeps its counters, damage and status.`,
      labels: ['Put it on top', 'Put it underneath'], min: 1, max: 1, resumeKey: 'mutateOrder', remainingSeats: [], answers: [],
      payload: { card: spell, hostId: host.card.instanceId, controller: caster, castFrom: ctx.entryCastFrom ?? null } } };
  }
  const merged = applyMutations({ ...updated, logHistory: logs.splice(0, logs.length) },
    [{ type: 'MUTATE_MERGE', card: spell, hostId: host.card.instanceId, onTop: mutateOnTop(spell, host.card) }],
    caster, { ...ctx, resolvingCard: null, deferStateBasedActions: true });
  logs.push(...merged.logHistory);
  return { ...merged, logHistory: [] };
};
// EDHREC cluster 551 — the human's mutate order: on top (0) or underneath
// (1); a creature gone meanwhile makes the card enter as a creature.
registerResumer('mutateOrder', (request, ctx) => ({ decide: () => 0, settle: (state, answers) => {
  const { card, hostId, controller: seat, castFrom = null } = request.payload || {};
  if (!card) return state;
  if (!mutateHostNow(state, { ...card, mutateTargetId: hostId }, seat)) {
    const logged = { ...state, logHistory: [...(state.logHistory || []), `[Mutate] "${card.name}": its target is no longer legal — it enters the battlefield as a creature.`] };
    return applyMutations(enterBattlefield(logged, card, seat, { ...ctx, castEntry: true, entryCastFrom: castFrom, enteredFrom: { zone: 'Stack', seat: null, cardId: card.instanceId } }), [], seat, { ...ctx, resolvingCard: null });
  }
  return applyMutations(state, [{ type: 'MUTATE_MERGE', card, hostId, onTop: answers.at(-1)?.answer !== 1 }], seat, { ...ctx, resolvingCard: null });
} }));
registerResumer('clash', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const data = request.payload, seat = request.controller, key = zoneKey(seat, 'Library'), lib = state[key] || [];
  const bottom = answers.at(-1)?.answer === 1 && lib[0]?.instanceId === data.cardId;
  const next = bottom
    ? { ...state, [key]: [...lib.slice(1), lib[0]], logHistory: [...state.logHistory, `[Clash] ${labelFor(seat)} puts "${lib[0].name}" on the bottom of their library.`] }
    : { ...state, logHistory: [...state.logHistory, `[Clash] ${labelFor(seat)} keeps their revealed card on top.`] };
  return finishProliferateChoice(next, request, data, ctx);
}}));
// EDHREC cluster 250 — bolster's tie: the chosen creature, still one of the
// creatures tied for the least toughness; a stale answer asks again over the
// creatures tied now, with the same continuations.
// EDHREC cluster 291 — the human's populate pick: one of the offered tokens,
// still the same object; anything else asks again.
// EDHREC cluster 313 — the human's answer to an offered draw.
const SEARCH_DESTINATION_WORDS = { hand: 'to put into your hand', battlefield: 'to put onto the battlefield', top: 'to put on top of your library', graveyard: 'to put into your graveyard' };
// EDHREC cluster 339 — the human's find for a gate's search payoff: the
// chosen legal cards (none is a legal answer); anything else asks again.
registerResumer('librarySearchChoice', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const ids = answers.at(-1)?.answer, data = request.payload, seat = request.controller;
  if (!Array.isArray(ids) || ids.length > (request.max ?? 1) || ids.length < (request.min ?? 0) || !validChoiceIds(ids, data)) return {...state,pendingResolutionChoice:request};
  const next = applyMutations({...state,pendingResolutionChoice:null},[{...data.mutation,chosenIds:ids}],seat,
    {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true});
  return finishProliferateChoice(next, request, data, ctx);
}}));
// EDHREC cluster 530 — the human's answer to a mode's step (the MODE_*
// appliers): the cards picked, the type named, or the creature given up rides
// the parked mutation back into the applier, which carries the step out — or
// asks again when the answer is not one the mode allows — and the modes after
// it follow. A seat that has left the game is answered for by policy.
registerResumer('modeStep', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const answer = answers.at(-1)?.answer, data = request.payload, seat = request.controller, mut = data.mutation || {};
  const merged = isEliminated(state, seat) ? {...mut, byPolicy:true}
    : mut.type === 'MODE_TYPE_DESTROY' ? (Number.isInteger(answer) && (mut.options || [])[answer] ? {...mut, chosenType:mut.options[answer]} : null)
    : !Array.isArray(answer) ? null
    : mut.type === 'MODE_EACH_SACRIFICE' ? (answer.length === 1 ? {...mut, picks:[...(mut.picks || []), {seat, cardId:answer[0]}]} : null)
    : {...mut, chosenIds:answer};
  if (!merged) return {...state,pendingResolutionChoice:request};
  const next = applyMutations({...state,pendingResolutionChoice:null},[merged],mut.controller || seat,
    {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true});
  return finishProliferateChoice(next, request, data, ctx);
}}));
// EDHREC cluster 532 — the human's card among those just exiled (Party
// Thrasher): the parked mutation again, with the chosen card.
registerResumer('exiledPick', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const ids = answers.at(-1)?.answer, data = request.payload, seat = request.controller;
  if (!Array.isArray(ids) || ids.length !== 1 || !validChoiceIds(ids, data)) return {...state,pendingResolutionChoice:request};
  const next = applyMutations({...state,pendingResolutionChoice:null},[{...data.mutation,chosenId:ids[0]}],seat,
    {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true});
  return finishProliferateChoice(next, request, data, ctx);
}}));
/**
 * EDHREC cluster 532 — the card an engine seat keeps of those it exiled to
 * play this turn: the most expensive spell its lands can pay for (one more
 * with its land drop still to make), else a land while that drop is open,
 * else the most expensive card.
 */
const exiledPickPolicy = (state, seat, pool, includeLands) => {
  const isLand = c => /\bland\b/i.test(c.typeLine || '');
  const landDrop = includeLands && (Number(state.landsPlayedThisTurn) || 0) < 1 && state.activePlayer === seat;
  const mana = (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && isLand(c)).length + (landDrop ? 1 : 0);
  const byCost = [...pool].sort((a, b) => (Number(b.cmc) || 0) - (Number(a.cmc) || 0));
  return byCost.find(c => !isLand(c) && (Number(c.cmc) || 0) <= mana) || (landDrop ? byCost.find(isLand) : null) || byCost[0];
};
// EDHREC cluster 353 — the human's commander for Hellkite Courser, or none.
registerResumer('commanderPut', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const index = answers.at(-1)?.answer, data = request.payload, seat = request.controller;
  if (!Number.isInteger(index) || index < 0 || index > (data.ids || []).length) return {...state,pendingResolutionChoice:request};
  const answer = index < data.ids.length ? { chosenId: data.ids[index] } : { declined: true };
  const next = applyMutations({...state,pendingResolutionChoice:null},[{...data.mutation,...answer}],seat,
    {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true});
  return finishProliferateChoice(next, request, data, ctx);
}}));
// EDHREC cluster 352 — the human's kind of counter (Ichormoon Gauntlet).
registerResumer('counterKind', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const index = answers.at(-1)?.answer, data = request.payload, seat = request.controller;
  if (!Number.isInteger(index) || index < 0 || index >= (data.kinds || []).length) return {...state,pendingResolutionChoice:request};
  const next = applyMutations({...state,pendingResolutionChoice:null},[{...data.mutation,chosenKind:data.kinds[index]}],seat,
    {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true});
  return finishProliferateChoice(next, request, data, ctx);
}}));
// EDHREC cluster 352 — a "you may" the human answers yes or no (Cori-Steel
// Cutter's attach, Lurking Predators' bottom): the parked mutation again,
// accepted or not.
registerResumer('acceptOffer', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const index = answers.at(-1)?.answer, data = request.payload, seat = request.controller;
  if (index !== 0 && index !== 1) return {...state,pendingResolutionChoice:request};
  const next = applyMutations({...state,pendingResolutionChoice:null},[{...data.mutation,accepted:index===0}],seat,
    {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true});
  return finishProliferateChoice(next, request, data, ctx);
}}));
// EDHREC cluster 554 — the human's learn: the card still in hand, or none.
registerResumer('learn', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const ids = answers.at(-1)?.answer, data = request.payload, seat = request.controller;
  if (!Array.isArray(ids) || ids.length > 1 || !validChoiceIds(ids, data)) return {...state,pendingResolutionChoice:request};
  const held = ids.length && (state[zoneKey(seat,'Hand')]||[]).some(c => c.instanceId === ids[0]);
  const next = applyMutations({...state,pendingResolutionChoice:null},[{...data.mutation,discardId:held?ids[0]:null}],seat,
    {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true});
  return finishProliferateChoice(next, request, data, ctx);
}}));
registerResumer('offeredDraw', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const index = answers.at(-1)?.answer, data = request.payload, seat = request.controller;
  if (index !== 0 && index !== 1) return {...state,pendingResolutionChoice:request};
  const next = applyMutations({...state,pendingResolutionChoice:null},[{...data.mutation,accepted:index===0}],seat,
    {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true});
  return finishProliferateChoice(next, request, data, ctx);
}}));
// EDHREC cluster 309 — the human's mana: one of the offered bundles (or
// "Add nothing" past the last); anything else asks again.
registerResumer('chosenMana', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const index = answers.at(-1)?.answer, data = request.payload, seat = request.controller;
  if (!Number.isInteger(index) || index < 0 || index >= (request.labels || []).length) return {...state,pendingResolutionChoice:request};
  const next = applyMutations({...state,pendingResolutionChoice:null},[{...data.mutation,chosenIndex:index}],seat,
    {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true});
  return finishProliferateChoice(next, request, data, ctx);
}}));
// EDHREC cluster 533 — the human's token for Brudiclad, or none: one of the
// offered tokens, still the same object; anything else asks again.
registerResumer('tokensBecomeCopy', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const ids = answers.at(-1)?.answer, data = request.payload, seat = request.controller;
  if (!Array.isArray(ids) || ids.length > 1 || !validChoiceIds(ids, data)) return {...state,pendingResolutionChoice:request};
  const next = applyMutations({...state,pendingResolutionChoice:null},
    [{...data.mutation,chosenId:ids[0]||null,...(ids[0]?{chosenEnteredAt:data.candidateEnteredAt?.[ids[0]]??null}:{})}],seat,
    {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true});
  return finishProliferateChoice(next, request, data, ctx);
}}));
// EDHREC cluster 534 — the human's Human Werewolves for Tovolar: any of the
// offered ones, or none; anything else asks again.
registerResumer('transformAny', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const ids = answers.at(-1)?.answer, data = request.payload, seat = request.controller;
  if (!validChoiceIds(ids, data)) return {...state,pendingResolutionChoice:request};
  const next = applyMutations({...state,pendingResolutionChoice:null},[{...data.mutation,chosenIds:ids}],seat,
    {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true});
  return finishProliferateChoice(next, request, data, ctx);
}}));
// EDHREC cluster 533 — the human's creature for Twilight Diviner: one of the
// offered ones; anything else asks again.
registerResumer('tokenCopyOfOne', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const ids = answers.at(-1)?.answer, data = request.payload, seat = request.controller;
  if (!Array.isArray(ids) || ids.length !== 1 || !validChoiceIds(ids, data)) return {...state,pendingResolutionChoice:request};
  const next = applyMutations({...state,pendingResolutionChoice:null},[{...data.mutation,chosenId:ids[0]}],seat,
    {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true});
  return finishProliferateChoice(next, request, data, ctx);
}}));
registerResumer('populate', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const ids = answers.at(-1)?.answer, data = request.payload, seat = request.controller;
  if (!Array.isArray(ids) || ids.length !== 1 || !data.candidateIds.includes(ids[0])) return {...state,pendingResolutionChoice:request};
  const live = (state[zoneKey(seat,'Battlefield')]||[]).find(c => c.instanceId === ids[0] && !c.phasedOut);
  const stale = !live || (live.enteredAt ?? null) !== (data.candidateEnteredAt?.[ids[0]] ?? null);
  const next = applyMutations({...state,pendingResolutionChoice:null},[{type:'POPULATE',controller:seat,chosenId:stale?null:ids[0],sourceName:data.sourceName,...(data.riders||{})}],seat,
    {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true});
  return finishProliferateChoice(next, request, data, ctx);
}}));
registerResumer('bolster', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const ids = answers.at(-1)?.answer, data = request.payload, seat = request.controller;
  if (!Array.isArray(ids) || ids.length !== 1 || !data.candidateIds.includes(ids[0])) return {...state,pendingResolutionChoice:request};
  const live = (state[zoneKey(seat,'Battlefield')]||[]).find(c => c.instanceId === ids[0] && !c.phasedOut);
  const among = Array.isArray(data.among) ? { among: data.among.map(String), counterType: String(data.counterType || '+1/+1') } : {};
  const cands = bolsterCandidates(state, seat, among.among || null);
  const stale = !live || (live.enteredAt ?? null) !== (data.candidateEnteredAt?.[ids[0]] ?? null) || !cands.some(c => c.instanceId === ids[0]);
  if (stale && cands.length > 1) return {...state,pendingResolutionChoice:{...request, cards:cands, answers:[],
    payload:{...data, candidateIds:cands.map(c=>c.instanceId), candidateEnteredAt:Object.fromEntries(cands.map(c=>[c.instanceId,c.enteredAt??null]))}}};
  const deferred = {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true};
  const next = applyMutations(state,[{type:'BOLSTER',controller:seat,amount:data.amount,chosenId:stale?null:ids[0],sourceName:data.sourceName,...among}],seat,deferred);
  return finishProliferateChoice(next, request, data, ctx);
}}));
// EDHREC cluster 553 — the human's Jace token for an empower: still one of
// their Jace tokens and the same object; a stale answer asks again.
registerResumer('empower', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const ids = answers.at(-1)?.answer, data = request.payload, seat = request.controller;
  if (!Array.isArray(ids) || ids.length !== 1 || !data.candidateIds.includes(ids[0])) return {...state,pendingResolutionChoice:request};
  const cands = empowerCandidates(state, seat), live = cands.find(c => c.instanceId === ids[0]);
  const stale = !live || (live.enteredAt ?? null) !== (data.candidateEnteredAt?.[ids[0]] ?? null);
  if (stale && cands.length > 1) return {...state,pendingResolutionChoice:{...request, cards:cands, answers:[],
    payload:{...data, candidateIds:cands.map(c=>c.instanceId), candidateEnteredAt:Object.fromEntries(cands.map(c=>[c.instanceId,c.enteredAt??null]))}}};
  const deferred = {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true};
  const next = applyMutations(state,[{type:'EMPOWER',controller:seat,amount:data.amount,chosenId:stale?null:ids[0],sourceName:data.sourceName}],seat,deferred);
  return finishProliferateChoice(next, request, data, ctx);
}}));
// EDHREC cluster 555 — the human's creature to untap: one of those offered, still tapped; else asked again.
registerResumer('untapChosen', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const ids = answers.at(-1)?.answer, data = request.payload, seat = request.controller;
  const lands = data.upToLands;
  if (!Array.isArray(ids) || (lands ? ids.length > lands || new Set(ids).size !== ids.length : ids.length !== 1) || !ids.every(id => data.candidateIds.includes(id))) return {...state,pendingResolutionChoice:request};
  const next = applyMutations({...state,pendingResolutionChoice:null},[{type:'UNTAP_CHOSEN',controller:seat,...(lands ? {upToLands:lands,chosenIds:ids} : {chosenId:ids[0]}),sourceName:data.sourceName}],seat,
    {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true});
  return finishProliferateChoice(next, request, data, ctx);
}}));
// EDHREC cluster 555 — the human's dungeon or room for a venture: one of
// the options offered; anything else asks again.
registerResumer('venture', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const index = answers.at(-1)?.answer, data = request.payload, seat = request.controller;
  if (!Number.isInteger(index) || !data.options[index]) return {...state,pendingResolutionChoice:request};
  const next = applyMutations({...state,pendingResolutionChoice:null},[{...data.mutation,choice:data.options[index]}],seat,
    {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true});
  return finishProliferateChoice(next, request, data, ctx);
}}));
// EDHREC cluster 139 — Starfall Invocation's pick: one of the offered
// cards, still in the graveyard it was offered from; anything else asks again.
registerResumer('casualtyReturn', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const ids = answers.at(-1)?.answer, data = request.payload, seat = request.controller;
  const declined = !!data.optional && Array.isArray(ids) && ids.length === 0;
  if (!declined && (!Array.isArray(ids) || ids.length !== 1 || !data.candidateIds.includes(ids[0]))) return {...state,pendingResolutionChoice:request};
  const deferred = {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true};
  const next = applyMutations(state,[{type:'RETURN_CASUALTY',controller:seat,candidateIds:data.candidateIds,chosenId:declined?null:ids[0],declined,
    optional:!!data.optional,...(['another','any'].includes(data.mode)?{mode:data.mode}:{}),types:data.types,sourceName:data.sourceName}],seat,deferred);
  return finishProliferateChoice(next, request, data, ctx);
}}));
registerResumer('proliferate', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const ids = answers.at(-1)?.answer, data = request.payload;
  if (!validChoiceIds(ids, data)) return {...state,pendingResolutionChoice:request};
  const deferred = {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true};
  let next = applyMutations(state,[{type:'PROLIFERATE_PICKED',cardIds:ids,sourceName:request.sourceCardName}],request.controller,deferred);
  // EDHREC cluster 111 — Ripples of Potential: the chooser's own permanents
  // this proliferate grew may now phase out — a second choice over exactly
  // those, parked on the same continuations; none grown, nothing to choose.
  if (data.phaseOutProliferated) {
    const who = request.controller;
    const grown = (next[zoneKey(who,'Battlefield')]||[]).filter(c=>ids.includes(c.instanceId)&&!c.phasedOut);
    if (grown.length > 0) {
      return {...next, pendingResolutionChoice:{
        type:'resolutionChoice', kind:'cards', controller:who, who, audience:who,
        sourceCardName:request.sourceCardName, cards:grown, min:0, max:grown.length,
        prompt:'Choose any number of these permanents. They phase out.',
        resumeKey:'phaseOutProliferated', remainingSeats:[], answers:[],
        payload:{controller:who, index:generateInstanceId('phaseOutProliferated'), candidateIds:grown.map(c=>c.instanceId), continuations:data.continuations, previousStack:data.previousStack}
      }, logHistory:[...next.logHistory, `"${request.sourceCardName}": ${labelFor(who)} chooses which of ${grown.map(c=>`"${c.name}"`).join(', ')} phase out.`]};
    }
    next = {...next, logHistory:[...next.logHistory, `"${request.sourceCardName}": no permanent ${labelFor(who)} controls had a counter put on it — nothing phases out.`]};
  }
  return finishProliferateChoice(next, request, data, ctx);
}}));
registerResumer('phaseOutProliferated', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const ids = answers.at(-1)?.answer, data = request.payload, who = request.controller;
  if (!validChoiceIds(ids, data)) return {...state,pendingResolutionChoice:request};
  const deferred = {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true};
  const next = ids.length > 0
    ? applyMutations(state,[{type:'PHASE_OUT',cardIds:ids,sourceName:request.sourceCardName}],who,deferred)
    : {...state, logHistory:[...state.logHistory, `"${request.sourceCardName}": ${labelFor(who)} phases nothing out.`]};
  return finishProliferateChoice(next, request, data, ctx);
}}));
// EDHREC cluster 563 — time travel (CR 701.54): one object choice at a time,
// then apply all time-counter changes for this step and resume continuations.
registerResumer('timeTravel', (request, ctx) => ({decide:()=>2, settle:(state, answers)=>{
  const answer = answers.at(-1)?.answer, data = request.payload;
  const expected = expectedTimeTravelRequest(state, data);
  if (!expected || ![0, 1, 2].includes(answer)) return expected ? {...state, pendingResolutionChoice:expected} : state;
  const delta = answer === 0 ? 1 : answer === 1 ? -1 : 0;
  const nextDecisions = [...data.decisions, { cardId: data.remainingIds[0], delta }];
  const nextRemaining = data.remainingIds.slice(1);
  if (nextRemaining.length > 0) {
    const nextReq = expectedTimeTravelRequest(state, { ...data, remainingIds: nextRemaining, decisions: nextDecisions });
    if (nextReq) return { ...state, pendingResolutionChoice: nextReq };
  }
  const deferred = {...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true};
  const plan = timeTravelDecisionPlan(state, data.controller, nextDecisions, data.sourceName);
  let next = plan.mutations.length ? applyMutations(state, plan.mutations, data.controller, deferred) : state;
  next = { ...next, logHistory: [...(next.logHistory || []), plan.summary] };
  return finishProliferateChoice(next, request, data, ctx);
}}));
// EDHREC cluster 563 — behold gate ("You may behold a <subtype>. If you do, ...").
registerResumer('beholdGate', (request, ctx) => ({decide:()=>[], settle:(state, answers)=>{
  const ids = answers.at(-1)?.answer, data = request.payload, seat = request.controller;
  const expected = expectedBeholdGateRequest(state, data, { statics: computeStatics(state) });
  const declined = Array.isArray(ids) && ids.length === 0;
  if (!expected || (!declined && (!Array.isArray(ids) || ids.length !== 1 || !data.candidateIds.includes(ids[0])))) {
    return expected ? {...state, pendingResolutionChoice: expected} : state;
  }
  const cleared = { ...state, pendingResolutionChoice: null };
  if (declined) {
    const next = applyMutations({ ...cleared, logHistory: [...(cleared.logHistory || []), `[Ability] "${data.sourceName}": ${labelFor(seat)} declines to behold.`] },
      [], seat, { ...ctx, resolvingCard: data.resolvingCard || null, deferStateBasedActions: true, forceStackTriggers: true, deferTriggerAnnouncement: true });
    return finishProliferateChoice(next, request, data, ctx);
  }
  const pickedCard = (expected.cards || []).find(c => c.instanceId === ids[0]);
  const zone = beholdCandidateZone(cleared, seat, ids[0]);
  const verb = zone === 'hand' ? `reveals "${pickedCard?.name || ids[0]}" from hand` : `chooses "${pickedCard?.name || ids[0]}"`;
  const next = applyMutations({ ...cleared, logHistory: [...(cleared.logHistory || []), `[Ability] "${data.sourceName}": ${labelFor(seat)} beholds ${qualityArticleLabel(data.quality)} (${verb}).`] },
    data.thenMutations || [], seat, { ...ctx, resolvingCard: data.resolvingCard || null, deferStateBasedActions: true, forceStackTriggers: true, deferTriggerAnnouncement: true });
  return finishProliferateChoice(next, request, data, ctx);
}}));
