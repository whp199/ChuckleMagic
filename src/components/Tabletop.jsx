import {canCastFromTop} from '../engine/libraryCasting';
import {playerCountersOf,energyXAtom} from '../engine/playerCounters';
import {hasDelve,delvePaymentProblem,delvePaymentMutations} from '../engine/delve';
import {landFaceForPlay} from '../engine/modalFaces';
import {drawAfterTargetSpec} from '../engine/drawAfterShape';
import {chapterLabel} from '../engine/sagaShape';
import {addStriveCost} from '../engine/strive';
import {requiredFlashCost} from '../engine/castingTiming';
import {advancePhaseWithDraws} from '../engine/drawResolution';
import {isDrawRevealed} from '../engine/drawReveals';
import {consumeDrawEvents} from '../engine/events';
import {resolutionCastCost} from '../engine/resolutionCastPermission';
import { madnessLifeOf } from '../engine/madness';
import {replicateTapCost,replicateTapCandidates,replicateManaCost} from '../engine/replicate';
import {activationAbilityExists} from '../engine/borrowedAbilities';
import {commanderIdentity,commanderEntries,commanderEntry,commandersInZone,updateCommander} from '../engine/commandZone';
import ResolutionChoiceModal from './ResolutionChoiceModal';
import { answerResolutionChoice } from '../engine/resolutionChoices';
import {defaultDamageAssignments} from '../engine/combatDistribution';
import { beginOpeningHandActions, advanceOpeningHandActions, chooseOpeningHandAction, openingHandCards, openingHandExile } from '../engine/openingHand';
import { modalSelectionLegal, stampModalTargets, modalTargetQueue, modalQueueSpec } from '../engine/modalTargets';
import ManaAllocationModal from './ManaAllocationModal';
import { allocateMana, automaticManaAllocation, requestCounterMana, requestAllocatedMana } from '../engine/manaAllocation';
import {counterManaShape} from '../engine/counterMana';
import { payManaPool, applyManaTapPlan, manaSpentFor, spentHasteMana } from '../engine/manaPool';
import { castRidersFor } from '../engine/castRiders';
import { manaAbilityRider } from '../engine/spentMana';
import { rememberAbilityGraveyardTarget, graveyardTargetSpec, playerMillTargetSpec, announcedItemSpec, zoneTargetCandidates, zoneTargetLegal, chooseZoneTriggerTarget,chooseDamageDivision, shareCreatureType, sharedTypeTargetSteps } from '../engine/zoneTargets';
import DamageDivisionModal from './DamageDivisionModal';
import {defaultDamageDivision} from '../engine/damageDivision';
import { resolutionCastAllowed } from '../engine/resolutionCastPermission';
import {suspendCost} from '../engine/suspend';
import {observeGraveyardArrivals} from '../engine/graveyardArrivals';
import {suspendFromHand,suspendActionError,suspendPayment,suspendPaymentContext} from '../engine/suspendAction';
import {faceDownCastOf,faceDownObject,faceUpOptions,FACE_DOWN_CAST_COST} from '../engine/faceDown';
import {turnFaceUp,turnFaceUpError,payableFaceUpOptions,turnFaceUpPayment} from '../engine/faceDownAction';
import {unlockDoor,unlockDoorError,unlockDoorPayment,unlockCost} from '../engine/roomAction';
import {onceFreeCastSource} from '../engine/onceFreeCast';
import {doorFace,isRoom} from '../engine/rooms';
import {foretellFromHand,foretellActionError,foretellPayment,FORETELL_ACTION_COST} from '../engine/foretell';
import {permissionCastCost} from '../engine/castPermissionCost';
import {plotFromHand,plotActionError,plotPayment,plotCostFor} from '../engine/plot';
import {buybackCostOf} from '../engine/buyback';
import { castBargained, castLandBuyback, castKickerPaid, castWaterbendPaid, castBeheld } from '../engine/bargain';
import { kickerCostTexts, kickedWithFor, kickedStamps, withoutKick } from '../engine/kicker';
import { stampCastCopies } from '../engine/castCopies';
import { hiddenAwayCard } from '../engine/hideaway';
import { mayhemLandPlayable } from '../engine/mayhem';
import { prototypeOf, prototypeCard } from '../engine/prototype';
import { cleaveCostOf, cleaveCard } from '../engine/cleave';
import { emergeOf, emergeCostOf, bestEmergeSacrifice, emergeReductionOf, exileHandMutations } from '../engine/emerge';
import { offeringOf, offeringAvailable, offeringCandidates, bestOfferingSacrifice } from '../engine/offering';
import { fortifyActivationError } from '../engine/fortify';
import { prowlCostOf, freerunningCostOf, prowlAvailable, freerunningAvailable } from '../engine/prowl';
import { surgeCostOf, spectacleCostOf, surgeAvailable, spectacleAvailable } from '../engine/surge';
import { sneakCostOf, sneakAvailable } from '../engine/sneak';
import { teamworkOf, teamworkCandidates, bestTeamworkTaps } from '../engine/teamwork';
import { webSlingingCostOf, webSlingingAvailable } from '../engine/webSlinging';
import { awakenOf, awakenCostOf, awakenAvailable, awakenLandCandidates } from '../engine/awaken';
import { mutateCostOf, mutateAvailable, mutateHosts } from '../engine/mutate';
import { mtmteCostOf, mtmteAvailable, convertedFaceOf } from '../engine/convert';
import { graveyardLandPermission, spendGraveyardPermission } from '../engine/graveyardPermissions';
import { colorsSpentBy } from '../engine/sunburst';
import { treasureManaSpent } from '../engine/treasureMana';
import { evidenceCandidates, collectEvidenceMutations } from '../engine/evidence';
import { loyaltyXAtom } from '../engine/loyaltyX';
import { speedOf } from '../engine/speed';
import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import { flushSync } from 'react-dom';
import CardWidget from './CardWidget';
import PhaseTracker from './PhaseTracker';
// 0.51.0 — the combat bar (one row, one primary action per combat step) and
// the table's keyboard (Space / Escape), both child components so the new
// hooks live there.
import CombatBar, { CombatStallNudges } from './CombatBar';
import { combatBarModel, attackAllEntries, tableSpaceOf, owedDeclarationOf, owedBlocksSeatOf, blockWaitNoticeOf } from './combatBarModel';
import TableHotkeys from './TableHotkeys';
import TableTalkPanel from './TableTalkPanel';
import PodScoreboard from './PodScoreboard';
import GameLog from './GameLog';
import { initializeGame, initializeGameFromSeats, progressPhase, moveCardBetweenZones, createEmptyManaPool, shuffle, generateInstanceId } from '../services/gameEngine';
import {
  hasKeywordWithStatics, canDeclareAttacker,
  parseManaCost, formatManaCost, formatBundle, solveManaPayment, getManaProduction,
  getCommanderCost, getKickerCost, getMultikickerCost, getSquadCost, squadMaxOf, repeatCost, addCosts, canCastNow, canPlayLandNow, canActivateSorcerySpeed,
  checkGameEnd, MANA_COLORS, normalizeCounters
} from '../services/rules';
import ManaPaymentModal from './ManaPaymentModal';
import GameOverScreen from './GameOverScreen';
import CommanderZoneModal from './CommanderZoneModal';
import TokenCreatorModal from './TokenCreatorModal';
import { validateAiAction, validateEnactorMutations, unappliedClauseNotes } from '../services/aiValidation';
import { blockDeclarationError, blockPairError, menaceError, assignAiBlocks, minBlockersFor } from '../services/combat';
import { blockRoomFor, blockLimitLive, blockRoomError, liveAttackLimits, attackLimitError } from '../engine/combatLimits';
import { resolveCombatDamageStep } from '../engine/combatDamage';
import { finishBlockDeclarations } from '../engine/combatDeclarations';
import { finishResolutionCast } from '../engine/resolutionCast';
import { getExtraLandAllowance, hasRegisteredTrigger, getInterventionByName, compileIntervention, canPlayLandsFromGraveyard, canPlayLandsFromTop } from '../services/triggers';
import { applyMutations, applyTapPlanSacrifices, painForFloatedColor, shedForFloatedColor, fireUpkeepEndTriggers, beginPhaseTriggers, enterBattlefield,completeAsEntersChoice} from '../engine/mutations';
import { emitEvent, emitActivatedAbility,stackPendingTappedTriggers,orderSimultaneousTriggers,emitDiscardBatch } from '../engine/events';
import {orderNewControllerTriggers} from '../engine/triggerOrder';
import {enterPlayedLand} from '../engine/landPlay';
import {blockChooserFor} from '../engine/blockingControl';
import {printedCastTimingProblem} from '../engine/castingTiming';
import {beginChosenBlocks,confirmBlockPlan} from '../engine/blockChoices';
import {hasConvoke,convokePaymentProblem} from '../engine/convoke';
import {hasImprovise,improvisePaymentProblem} from '../engine/improvise';
import { withWaterbend } from '../engine/waterbend';
import {blockTaxFor} from '../engine/blockCosts';
import {blockPlanProblem,currentBlockPlan,requiredBlockPlan} from '../engine/blockRequirements';
import {collectTappedTriggers,queueTappedTriggers,manaByCardIdFromPlan,manaColorsFromBundle} from '../engine/tappedTriggers';
import { computeStatics, effectiveCost, effectiveStats, hasLostAllAbilities, attackTaxFor, equipCostReadsTarget } from '../engine/statics';
import { effectiveTypeLine } from '../engine/replacements';
import { isLifeLocked } from '../engine/playerProtection';
import { runStateBasedActions } from '../engine/sba';
import { legalPlayerTargets, playerProtectionQualities } from '../engine/playerProtection';
import { qualityLabel } from '../engine/protectionTypes';
import { fixedTargetLegal, fixedTargetCandidates, fixedTargetSelection } from '../engine/fixedTargets';
import {groupedTargetSpecs, groupedTargetSelection} from '../engine/groupedTargets';
import { fixedSpellTargetSpec } from '../engine/abilities';
import { bestowCard } from '../engine/bestow';
import { bestowCostOf } from '../engine/abilities';
// EDHREC cluster 113 — a split card with an aftermath half is cast as one face.
import { castFaceOf, needsFaceChoice, faceChoicesOf, faceForCast, castableFaces, resolvedSpellFiling, withoutReturnCastStamps } from '../engine/castFaces';
import SplitFaceModal from './SplitFaceModal';
import { isAura, enchantScope, enchantControllerRestriction, canEnchant } from '../engine/auras';
import { permissionManaLabel, permissionManaNote } from './cardPermissionText';
import { poolFor, pickActionMutations, CHOICE_ACTIONS, rankForAi } from '../engine/cardPick';
import { isEquipment, equipActivationError } from '../engine/equipment';
import { compileAbilities, modalAbilityClause, modalAbilityTargetSpecs, handActivatableAbilities, manaAbilityProduction, manaAbilityChoices, manaAbilityRiderMutations, overloadCost, overloadEffects, manaCostOf, describeCost, compiledSpellTargetSpec, additionalCastCosts, additionalCastManaCost, canCastFree, castableFromExile, castCostUnderPermission, ghostHandEntries, graveyardCastOptions, graveyardCastOption, evokeCostOf, dashCostOf, blitzCostOf, warpCostOf, pitchOf, evokePitchOf, pitchAvailable, pitchDescription, impendingOf, needsVariableTargets, variableTargetSpec, graveyardVariableSpec, soleModalClause, modalMutations, modalChoiceRange, modalTargetSpecs, toMutations, triggerTargetSpec, sacrificePool, splitAtCondition, xBoundToTargetMv, xBoundTargetCard, sequencedTargetSpecs, sequencedSpellTargetSpecs } from '../engine/abilities';
import { graveyardVariableCandidates, graveyardVariableSelection } from '../engine/graveyardVariable';
// EDHREC — the fight spell's two announced targets (engine/fight.js).
import { sequencedSpellSelection } from '../engine/fight';
// EDHREC — the reanimation Aura's graveyard target (engine/reanimationAura.js).
import { graveyardAuraTargetSpec } from '../engine/reanimationAura';
import { castDiscardCandidates, castDiscardSelection, castExileCandidates, castExileSelection, castPitchCandidates, castPitchSelection, castBeholdCandidates, castBeholdSelection } from '../engine/abilities';
import { beholdCandidateZone } from '../engine/behold';
import { parseZoneKey } from '../engine/seats';
import { resolutionCastCandidates, stagedCastFrom } from '../engine/resolutionCastPermission';
import { legalSequencedTargets } from '../engine/sequencedTargets';
import { searchSelectionLegal, activationSource, graveyardActivatableAbilities, manuallyActivatedAbilities } from '../engine/abilities';
import { routeLandFinds } from '../engine/searchPolicy';
import { searchLimitOf, searchableCards, searchLimitLine } from '../engine/searchHosers';
import { activationLifePaymentContext, validateCosts, costNeeds, candidatesFor, payNonManaCosts, manaSourcesFor, matchesFilter, crewPowerOf, hasExileBoundX, exileCostX, validExileCostChoices, discardBoundX, bindDiscardX } from '../engine/abilityCosts';
import { spellManaValue } from '../engine/delayedMana';
import { milledIdsBetween, pickerPool } from '../engine/millPicks';
import AbilityPickerModal from './AbilityPickerModal';
import CostChoiceModal from './CostChoiceModal';
import AdditionalCastCostModal from './AdditionalCastCostModal';
import CardNameChoiceModal from './CardNameChoiceModal';
import { namedActivationLockError, withoutActivationLocks } from '../engine/namedActivations';
import { escalateManaCost, escalateDiscardCost, spreeModalOf, entwineManaCost, modalBudgetLegal, sequencedModeMutations } from '../engine/abilities';
import { additionalCastCostOptions, validateAdditionalCastPayment, additionalCostSpellTargetSpec, castTapSelection, escalateTapCost } from '../engine/abilities';
import { pushPaidSpellToStack } from '../engine/castPayment';
import { meetsDiscardUnless, discardUnlessLabel, discardUnlessAnswerOk } from '../engine/discardUnless';
import { tokenCopySpec } from '../engine/tokens';
import { nextAsEntersChoice } from '../engine/asEnters';
import { giftOf, giftRecipients, giftDescription, isPermanentGiftCard } from '../engine/gift';
import { hasUnpayableManaCost, parseSpliceSpec } from '../engine/spliceShape';
import {
  spliceCandidates, spliceTargetSpec, spliceTargetCandidates,
  spliceManaCost, validateAndPlanSplices, spliceCostMutations, stackSplicedRecords
} from '../engine/splice';
import { advancePendingSplice } from '../engine/resolution';
import { pruneUnspentTaps } from '../engine/tapPlan';
import { attackWantsCombat } from '../engine/attackTiming';
import AttackTargetModal from './AttackTargetModal';
import { canTarget, hasProtectionFromSource, hasShroud, hasHexproof } from '../engine/targeting';
import { observeTargetEvents } from '../engine/targetEvents';
import { ownerOf } from '../engine/ownership';
import { applyAiAction } from '../engine/aiExecutor';
import { turnOrdinal, normalizeStep, isCombatStep, isAutoAdvanceStep, firstStepOfGroup, labelOf, phaseTriggerEventFor, phaseTriggerKey as stepTriggerKey, canDeclareAttackersIn, declarationPending, extraTurnTag, stepsAhead, additionalPhaseOf, groupOf } from '../engine/phases';
import { seatIsAi, seatIsHuman, seatPersonaId, seatOf, seatsOf, liveSeats, isEliminated, opponentsOf, nextSeatAfter, humanSeat, labelFor, asSeat, zoneKey, allOf, findPermanent, findPermanentNamed } from '../engine/seats';
// 0.8.5 S19 — the legend rule's keep is a parked request with a continuation;
// it is answered through the one resume channel and the engine bins the rest.
// 4A (§0.4 M20) — `dropRequestsFor` is how the ONE closer drops the
// state-carried half of a departed seat's open questions. The list itself
// (`PENDING_REQUEST_SLOTS`) stays behind its two readers — `hasPendingSlot`
// and this — and is deliberately not imported here (3A's source pin).
import { resumeRequest, dropRequestsFor, hasOpenRequest } from '../engine/requests';
import {commanderReturnChoices,returnAiCommanders,canRestoreCommanderChoice} from '../engine/commanderReturn';
// Four-seat series, step 3A — the scoop and the watcher's line go through
// elimination.js (2D): today's strings at two seats, the pod's when more.
// The current standings remain available to a human who was eliminated.
import { concedeSeat, gameOverLine, standingsNow } from '../engine/elimination';
// 3A — the practice actor answers a non-active AI seat's response window
// under `responsePolicy: 'practice-for-responses'` (plan §8.5).
import { generateDummyResponse } from '../services/dummyAi';
// 0.51.0 — the windows the table answers without asking a seat's model: its
// idle own-turn windows, a pass-through the seat chose, and the response
// windows that do not concern it (the 'llm-relevant' policy).
import { idleWindowSkip, passThroughRecord, passThroughHonoured, windowThreatensSeat, responseWindowRelevant, responseWindowKey, responseRunHolds, turnKeyOf } from '../services/aiTurnSkip';
// 0.51.0 — …and the poker face over them: a skipped window shows the same
// thinking state, for a pause drawn from the seat's own real decisions,
// whenever the seat publicly could have acted.
import { publiclyCouldAct, pokerFaceDelay, pokerFaceFallback, withThinkTime } from '../services/aiTurnSkip';
// 0.51.0 — fix pass 2: the latencies a pause draws from, pooled (the seat's
// other kind, then the seats running the same model); the window as the
// table sees it; when the queue's wake-up must wait; and refusals kept
// private (the seat's next prompt and the capture, never the public log).
import { pokerFaceHistory, readLatencyBank, writeLatencyBank } from '../services/aiTurnSkip';
import { publicResponseWindow, queueResumeWaits } from '../services/tableSeats';
import { responseDryRun, refusedOnly, refusalNote, droppedTapsNote } from '../engine/tapPlan';
import { readPokerFace, writePokerFace } from './pokerFaceStore';
import PokerFaceSetting from './PokerFaceSetting';
import { chooseOpponent } from '../engine/threat';
import { viewFor, fromView, swapLogLine } from '../engine/mirror';
// 3A — the pure seat-routing decisions this component makes (the delay
// table, the request-slot gate, the transposition write, the loop's response
// window and its rule-11 guards, the blocks window, the mulligan order, the
// auto-answer's addressee), pinned on applied state by their own tests.
import {
  hasPendingSlot, chairUpdate, chairView, aiHasResponseWindow, idleDeclarationWindow,
  passIsStale, stepStillArmed, stepArmedOn, responsePolicyFor, turnSeatOf, blockWindowOf, classicBlockerSeat, recordBlocksDeclared,
  mulliganSeatOf, mulliganBottomCount, answeringSeatOf, undoStepOf, undoHoldKeyOf,
  tagQueue, untagAction, queueSeatOf, queueSeatsOf, queueForSeat, adoptUntagged, parkedQueue, runOwnsQueued,
  flushDepartedSeats, defaultQueueSeat, noteSpellStopSeen
} from '../services/tableSeats';
import { declareAttackers, toggleProposedAttacker, clearProposedAttackers, viableAttackers, proposedAttackers, proposedDeclarationEntries, proposedBandCandidates, bandProposedAttackers, attackersAimedAt, defenderOf, attackOptionsFor, DECLARE_FIRST_RULE } from '../engine/attackers';
import { maxHandSizeFor } from '../engine/handSize';
import {runCleanupStep} from '../engine/cleanupStep';
import { passPriority, foldPasses, PASS_RESULT, afterStackPush, canRespond } from '../engine/priority';
import { shouldStop, normalizeStops, hasTurnBasedAction, STOP_MODES, END_STEP_STOP_POLICIES, SPELL_CAP_AUTO, SPELL_CAP_UNLIMITED, STOP_STEPS, stepStopPending, stopPlayHint } from '../engine/stops';
// 5A (plan §10.7) — the pacing table itself: every fixed AI delay in this
// file is `delayFor(kind, involvesHuman)` below, which reads the human's
// chosen Table Speed and the live seat count and asks `pacing.delayFor`.
import { delayFor as pacedDelay, normalizeSpeed, SPEEDS, SPEED_LABELS } from '../services/pacing';
// 5A (plan §10.4) — one table, four voices: the addressee resolver, the
// per-turn caps and the cooldown, the witness rule for taunts, the reply
// delay. Pure; this file holds the transcripts and the timers.
import { talkAllowance, noteTalkLine, emptyTalkRecord, resolveAddressee, witnessFor, replyDelay, TABLE_LINE_CAP, REPLY_COOLDOWN_MS, talkLevelFrom, nextTalkLevel, playLineAllowed } from '../services/tableTalk';
import { record, recordGameLogs, summarizeState, isDebugCapture, setDebugCapture, initDebugCapture, recordDecks, save as saveDebugLog, snapshot as debugSnapshot } from '../services/debugLog';
import { saveMatch, clearMatch } from '../services/matchPersistence';
import { loadScenario, toScenario } from '../services/scenario';
import { canRestorePendingRequests } from '../services/captureEligibility';
import { completeLibraryEntry, shouldDeferLibraryEntry } from '../engine/libraryEntry';
import AuraAttachmentModal from './AuraAttachmentModal';
import { reorderBattlefield, reorderStack } from '../services/reorderBattlefield';
import {
  canActivateLoyalty, markLoyaltyActivated, recordLoyaltyActivation,
  planeswalkersOn
} from '../engine/planeswalkers';
import { resolveScriptedItem, resolveWithFallback, applyEnactorResolution, resolveAutomaticCastChoice, legalTargetsForSpec, keepSacrificePolicy, completeTwoSeatKeepSacrifice } from '../engine/resolution';
import { getEffectTargetSpec } from '../engine/effects';
import { isAiHandRevealed, isPlayerHandRevealed } from '../engine/visibility';
import { resolveLandChoice } from '../engine/landEntry';
import LandChoiceModal from './LandChoiceModal';
import ScrySurveilModal from './ScrySurveilModal';
import BlockAssignmentLines from './BlockAssignmentLines';
import AttackLines from './AttackLines';
import StackTargetLines from './StackTargetLines';
import { stackTargetsOf } from '../engine/stackTargets';
import CardPreview from './CardPreview';
import { HoverPreviewContext } from './hoverPreview';
import { hoverKeyOf, hoverSourceProps } from './hoverGuard';
import CardHover from './CardHover';
import ChoiceOverlay from './ChoiceOverlay';
import BoardPeek from './BoardPeek';
import { toast, ToastScope } from './Toast';
import { VERSION_LABEL } from '../services/appInfo';
import { queryGeminiAi, queryAiResponse, queryAiEnactor, queryAiChat, practiceTaunt, seatShortOf } from '../services/gemini';
import { chatSituationOf } from '../services/tableSeats';
import { getAiConfig, getSeatAiOverrides, aiModelLabel, enableSessionPracticeMode, clearSessionProvider, isSessionPracticeMode } from '../services/aiConfig';
import { failureLogLine, describeAiFailure, resetAiHealth } from '../services/aiHealth';
import { Eye, Flame, Sparkles, Swords, Shield, Scale, RotateCcw, Settings } from 'lucide-react';
import { fetchCardDetails, fetchTokenDetails } from '../services/scryfall';
import JudgeModal from './JudgeModal';
import LibrarySearchModal from './LibrarySearchModal';
import BrainstormModal from './BrainstormModal';
import ModalChoiceModal from './ModalChoiceModal';
import ZoneBrowserModal from './ZoneBrowserModal';
import SeatLane from './SeatLane';
import { liveViewsForSeat, createLiveViewMemo } from './keywordBadges';
import { getOpponent, DEFAULT_OPPONENT_ID } from '../services/opponents';
import { portraitFor } from '../services/portraits';
import ScenarioPanel from './ScenarioPanel';
import playerAvatar from '../assets/khan_chuckling.jpg';
import { withPlayerProfile } from '../services/preferences';

// Four-seat series, step 3A (plan §10.7, §0.4 P1) — every fixed AI delay in
// this file reads through `delayFor(kind, involvesHuman)`, defined inside the
// component (it reads the Table Speed the human chose and the live seat
// count). 5A replaced 3A's two-speed shim with the pacing table's own policy:
// a transition that INVOLVES the human runs at the chosen speed; one strictly
// between two AI seats runs 'brisk' in a pod (`pacing.speedFor`), and at two
// seats keeps today's numbers. A fixed sleep added elsewhere in this file is a
// bug (rule 12) — the source pin in
// services/__tests__/tabletop-seats-source.test.js says so.
//
// `transitionInvolvesHuman(state)` is the one answer to "is the human in this
// transition?" for the kinds that cannot say more precisely themselves: the
// human is the active seat, holds priority, has a response window it can use
// (`canRespond`), is attacked by a declared attacker, or is the target of the
// object on top of the stack. The combat timers ask `blockWindowOf`'s own
// `humanInvolved` instead, and the mulligan asks whether a human sits at the
// table at all. A state with no human (every headless drive) never involves
// one, which is what lets a four-AI pod run brisk end to end.
const transitionInvolvesHuman = (state) => {
  if (!state) return true;
  const human = humanSeat(state);
  if (!human) return false;
  if (state.activePlayer === human || state.priorityPlayer === human) return true;
  if (attackersAimedAt(state, human).length > 0) return true;
  // Fix round 1 (verifier 2, problem 20a) — the fallback guards BOTH reads:
  // `(state.stack || [])[state.stack.length - 1]` threw on a state with no
  // `stack` (unreachable from `initializeGame`/`loadScenario`, which always
  // write `stack: []`, but an effect that throws is an ErrorBoundary).
  const stack = state.stack || [];
  const top = stack[stack.length - 1];
  if (top && (top.targetSide === human || top.targetPlayer === human)) return true;
  if (top && top.targetCardId && (state[zoneKey(human, 'Battlefield')] || []).some(c => c.instanceId === top.targetCardId)) return true;
  try { return canRespond(state, human); } catch { return true; }
};

// The trace's name for an AI seat (the vocabulary the drivers read since
// 0.8.0): the AI in the player's chair is `player-seat AI`, every other seat
// its id. One helper, because 6A's folded passes write the same lines the
// loop writes (`noteFoldedPasses`), and the two must never disagree.
const traceTagOf = (seat) => (seat === 'player' ? 'player-seat AI' : seat);

// 6A (plan §10.6 item 7) — `window.__chuckle.perf`, the ONE dev counter
// object, with every field it reports guaranteed present: the per-lane
// render counts SeatLane bumps (`rendersByLane`), the commits and the last
// commit's ms the layout effect writes, the model calls `noteLlmCall`
// counts, and — new in 6A — `commitMs` (every commit's ms: count, total,
// max), `passCommitMs` (the same for the commits that were a PRIORITY PASS
// and nothing else — the §10.6 budget's transition, classified by
// `isPassCommit` below) and `passes` (how many priority passes the table
// applied, how many of them were folded into another's commit, and how many
// commits carried a fold). Whoever reaches the object first creates it
// (SeatLane's `devPerf` does the same); this adds what is missing without
// replacing what is there. DEV only at every call site.
const ensurePerf = () => {
  const root = (window.__chuckle = window.__chuckle || {});
  const perf = (root.perf = root.perf || {});
  if (!perf.rendersByLane) perf.rendersByLane = {};
  if (!Number.isFinite(perf.lastCommitMs)) perf.lastCommitMs = 0;
  if (!perf.llmCallsByTurn) perf.llmCallsByTurn = {};
  if (!perf.llmCallsByKind) perf.llmCallsByKind = {};
  if (!perf.llmCallsBySeat) perf.llmCallsBySeat = {};
  if (!perf.commitMs) perf.commitMs = { n: 0, totalMs: 0, maxMs: 0 };
  if (!perf.passCommitMs) perf.passCommitMs = { n: 0, totalMs: 0, maxMs: 0, last: 0 };
  if (!perf.passes) perf.passes = { applied: 0, folded: 0, chains: 0 };
  // 0.51.0 — the AI decision windows answered WITHOUT a model call, by kind
  // ('idle', 'passThrough', 'responsePassThrough', 'responseByRelevance';
  // 'gap' counts a window the idle predicate missed, which was asked) and by
  // seat (`noteAiSkip`).
  if (!perf.aiSkipsByKind) perf.aiSkipsByKind = {};
  if (!perf.aiSkipsBySeat) perf.aiSkipsBySeat = {};
  return perf;
};
const bumpMs = (slot, ms) => {
  slot.n += 1;
  slot.totalMs = Math.round((slot.totalMs + ms) * 100) / 100;
  if (ms > slot.maxMs) slot.maxMs = ms;
};
// A commit that moved priority and NOTHING else the lanes draw: same step,
// same turn, the same stack and every battlefield the same reference. That
// is the transition §10.6 budgets at 16 ms with a hundred permanents on the
// table — the one a pod makes most often, and the one the fold removes.
const isPassCommit = (prev, next) => !!prev && !!next && prev !== next &&
  prev.priorityPlayer !== next.priorityPlayer &&
  prev.currentPhase === next.currentPhase && prev.turnNumber === next.turnNumber &&
  prev.stack === next.stack &&
  seatsOf(next).every(seat => prev[zoneKey(seat, 'Battlefield')] === next[zoneKey(seat, 'Battlefield')]);

// 5A (plan §10.4 item 6, §11.4) — the dev chat audit: how many lines each seat
// posted per turn, by kind, and the reply chain, so a driver (5B's
// `--chat-audit`) or a person at the console can assert the §10.4 caps:
// at most ONE unprompted reply per seat per turn, at most TABLE_LINE_CAP
// reactive lines per turn table-wide. `turns[turn][seat]` is the count the
// plan names; `kinds` and `chain` are the detail behind it. Installed on
// `window.__chuckle.chatAudit` (DEV only) as the SAME object, mutated in
// place, so a reader always sees the live record.
const emptyChatAudit = () => ({
  caps: { perSeatReplies: 1, tableReactive: TABLE_LINE_CAP, cooldownMs: REPLY_COOLDOWN_MS },
  turns: {},        // { [turn]: { [seat]: count } }
  kinds: {},        // { [turn]: { [seat]: { play, reply, taunt, greeting, parting, human } } }
  reactive: {},     // { [turn]: n } — replies + taunts, the lines the table cap governs
  chain: [],        // [{ turn, seat, kind, to, text, at }]
  refused: []       // [{ turn, seat, reason, at }] — a reply the caps or the cooldown refused
});

// 5A — the chair the camera sits at, and a transcript entry's ROLE for it:
// the human's side of the panel (`'player'`) for that chair, `'ai'` for every
// other seat. Named once so neither is a bare two-seat collapse at a call
// site (the seat-ternary tripwire, 0A).
const CAMERA_SEAT = 'player';
const isCameraSeat = (seat) => seat === CAMERA_SEAT;
const CHAT_ROLES = Object.freeze({ [CAMERA_SEAT]: 'player' });
const chatRoleOf = (seat) => CHAT_ROLES[seat] || 'ai';

// 3A — the possessive in "PLAYER looks at the top N card(s) of … library":
// the human's own, the one opponent's as before, a pod seat's by its label.
const whoseLibrary = (owner) => (owner === 'player' ? 'their' : owner === 'ai' ? "the AI's" : `${labelFor(owner)}'s`);

// 0.7.2 — Arena-style dressing for a "ghost" hand card: one castable right
// now from another zone, worn in the fan with that zone's colour and a badge
// naming it. One entry per zone the ENGINE can actually grant
// (ghostHandEntries) — exile today; graveyard (flashback, escape…) plugs in
// here when a mechanic grants it, not as a second surface.
const GHOST_ZONE_CHROME = {
  exile: {
    label: 'Exile',
    border: 'rgba(251, 146, 60, 0.9)',
    glow: 'rgba(251, 146, 60, 0.4)',
    badgeBg: 'rgba(30, 15, 4, 0.95)',
    text: '#fdba74'
  },
  graveyard: {
    label: 'Graveyard',
    border: 'rgba(192, 132, 252, 0.9)',
    glow: 'rgba(192, 132, 252, 0.4)',
    badgeBg: 'rgba(18, 8, 28, 0.95)',
    text: '#d8b4fe'
  }
};

// 0.9.0 W1 1G — the names in the SeatLane handler bag. The bag is built ONCE
// per Tabletop from this list (a stable wrapper per name, calling the
// same-named handler of the latest render through `laneHandlersRef`), so the
// `handlers` prop every lane receives never changes identity and
// `React.memo(SeatLane)` can skip a lane whose seat nothing touched.
// SeatLane.jsx says what each one does; the assignment just before the JSX
// says which handler answers to which name.
const LANE_HANDLER_NAMES = [
  // 5A — the pod lanes' focus: hover previews, click focuses, the pin pins;
  // and the "choose a player" answer the keyboard effect reaches through
  // the ref (fix round 1, problem 20b: every name the assignment carries is
  // in this list, so the bag and the ref never disagree).
  'focusSeat', 'pinSeat', 'hoverSeat', 'choosePlayer',
  'hover', 'targetSelected', 'blockTargetSelected', 'battlefieldCardAction',
  'tapToggle', 'addCounter', 'removeCounter', 'moveToZone', 'activateAbility', 'turnFaceUp', 'unlockDoor',
  'beginCardDrag', 'setFannedHost', 'setFannedStack', 'openZoneBrowser',
  'lifeChange', 'manualDraw', 'manualShuffle', 'toggleLibraryTools',
  'libraryTool', 'castCommander', 'recoverCommander', 'untapAll', 'exitGame', 'openPreferences',
  'acceptPracticeFallback', 'dismissPracticeOffer',
  // 0.28.0 — the card menu's view of the live table (CardWidget, cardMenuModel.js).
  'menuContext'
];

// 5A fix round 2 (verifier problem 8) — WHAT A LANE'S MEMO COMPARES. Every
// object-valued prop `laneProps` hands a pod lane must keep its identity
// while the state it is derived from does, or `React.memo(SeatLane)` meets a
// freshly built array or object on every commit and skips nothing (measured:
// four lanes × every commit of a ten-turn pod, the departed seat's 44px rail
// included). The three derived props that were rebuilt per render — the
// commander-damage popover rows, the "out" rail's view and the choose-player
// prompt — are built ONCE per state object here, keyed by the state itself:
// every input they read is the state (the seats, the commander-damage row,
// the departure record, the parked request), so a state identity is exactly
// the cache key they need, and a state that is no longer referenced takes
// its entry with it. The prompt's `onPick` goes through the stable handler
// bag for the same reason: a fresh closure per render is a fresh prop.
// Below the early return, so no hook; the plan's own shape for this is the
// state-keyed WeakMap `computeStatics` uses (§10.6 item 3).
const laneViewCache = new WeakMap();
const laneViewsFor = (state) => {
  let views = laneViewCache.get(state);
  if (!views) {
    views = { cmdRows: new Map(), eliminated: new Map(), prompt: new Map(), live: new Map(), revealed: new Map() };
    laneViewCache.set(state, views);
  }
  return views;
};
const cachedView = (map, key, build) => {
  if (map.has(key)) return map.get(key);
  const value = build();
  map.set(key, value);
  return value;
};
// 0.51.0 — the creature views a lane draws its keyword strip and live P/T
// from (keywordBadges.js). Two layers keep `React.memo(SeatLane)` skipping:
// the per-state cache above builds a seat's Map once per state object (a
// hover re-render is a lookup), and this content signature hands a lane the
// SAME Map across states whose badges did not change (a priority pass, a
// log line), since statics are derived from the whole state and would
// otherwise be a fresh prop on every commit.
const stableLiveViews = createLiveViewMemo();
// The empty slices a lane falls back to when a seat's zone is absent, ONE
// instance each: a `|| []` written inline is a new array per render.
const EMPTY_LIST = Object.freeze([]);
const EMPTY_COMMAND_ZONE = Object.freeze({ inZone: false, commander: null, taxCount: 0 });
// EDHREC cluster 297 — a seat with no player counters, one instance (the lane memo).
const EMPTY_PLAYER_COUNTERS = Object.freeze({});
// EDHREC cluster 271 — a seat's protection row with Serra's Emissary's card
// types folded in ({ ...row, types: ['creatures'] }), the same object while
// neither changes, so a memoised lane is not re-rendered for nothing.
const protectionTypeCache = new Map();
const protectionWithTypes = (state, seat) => {
  const row = state.playerProtection?.[seat] || null;
  const types = playerProtectionQualities(state, seat).map(qualityLabel);
  if (!types.length) return row;
  const key = types.join('|'), hit = protectionTypeCache.get(seat);
  if (hit && hit.row === row && hit.key === key) return hit.value;
  const value = { ...(row || {}), types };
  protectionTypeCache.set(seat, { row, key, value });
  return value;
};

// Four-seat series, step 4A (plan §7, §0.4 M20) — THE ONE LIST of this
// component's own prompts, the half of "is a decision in flight?" that does
// not live in game state. `PENDING_REQUEST_SLOTS` (engine/requests.js) is the
// other half, and between them they are the whole answer: `pendingDecisionOf`
// (the loop's gate), `isSafeToSave` (the autosave gate) and `closePromptsFor`
// (the eliminated seat's closer) read these two lists and nothing else, which
// is what `__tests__/pending-slots-source.test.js` reads this file to prove.
//
// Before this step the ~17 prompts were spelled out three times in three
// different subsets, and the eliminated human's closer — the one place that
// MUST close all of them, since a pod plays on and a prompt left open parks
// the loop on `pendingDecisionOf` forever — did not exist at all.
//
//   state  — the useState name, which is also the `prompt()` key
//   closed — the value that means "not open" (a plain null for most; the two
//            with an `isOpen` flag keep their whole record's shape)
//   open   — the field that says it is open, when it is not the value itself
//   gates  — this prompt STOPS the priority loop while it is open. The two
//            0.7.3 GATE prompts do: they are questions asked DURING a
//            resolution, so resolving the next stack item under them silently
//            clobbers the first. So does the graveyard pick (play report): the
//            resolution that opened it is not over until it is answered, and
//            an ungated pick let the loop walk an AI's turn on — or park its
//            queue for good — while the human was still choosing. The rest
//            are the human's own turn actions; gating the loop on them would
//            be a two-player behaviour change.
//   answerable — the AI-in-the-human-chair auto-answer (`answerFor`) has an
//            arm for this prompt, so `componentPromptOpen` may report it as
//            the question the table is waiting on. `true`, or the NAME of a
//            game-state flag that must also be set (librarySearch's modal is
//            only the auto-answer's while `isSearchingLibrary`). A prompt with
//            NO arm must not be marked: `openPromptOf` returns the component
//            prompt ahead of every state-carried slot, so marking one the
//            answerer cannot answer would mask a real request behind it.
//            Round 3 of the fix pass (verifier problem 3) turned this flag
//            into the one list's business — it was a fourth hand-written list
//            of prompt names, and round 2 widened the list it belongs to from
//            18 names to 24 without touching it.
const CLOSED_LIBRARY_SEARCH = Object.freeze({
  isOpen: false, card: null, controller: 'player', sourceCardName: '', subtype: '',
  fetchSubtypes: null, basicOnly: false, maxLands: 1, slotConfig: [], rulesText: '',
  resolveItem: null, newStack: null
});
const CLOSED_BRAINSTORM = Object.freeze({
  isOpen: false, card: null, controller: 'player', resolveItem: null, newStack: null
});
const CLOSED_KICKER = Object.freeze({ isOpen: false, card: null, onConfirm: null });
// 0.51.0 — the permanents behind an as-enters choice's options, so its rows
// drive the hover preview (ModalChoiceModal's `modeCards`): devour offers the
// candidates' instanceIds, a token entering attacking offers planeswalkers and
// battles beside the players. Anything else is words, not cards.
const asEntersModeCards = (req, state) => req?.kind === 'devour'
  ? (req.options || []).map(id => findPermanent(state, id)?.card || null)
  : req?.kind === 'amplify'
    ? (req.options || []).map(id => (state?.[`${req.controller}Hand`] || []).find(c => c.instanceId === id) || null)
    : req?.kind === 'attackingDefender'
      ? (req.defenderOptions || []).map(d => (d.cardId ? findPermanent(state, d.cardId)?.card || null : null))
      : null;
const COMPONENT_PROMPTS = Object.freeze([
  { state: 'castCostChoice', closed: null, answerable: true },
  { state: 'abilityCostChoice', closed: null, answerable: true },
  { state: 'zoneTargetChoice', closed: null, gates:true, answerable:true },
  { state: 'targeting', closed: null, answerable: true },
  { state: 'manaPayment', closed: null, answerable: true },
  { state: 'modalChoice', closed: null, answerable: true },
  { state: 'castModalChoice', closed: null, answerable: true },
  { state: 'payGatePrompt', closed: null, gates: true, answerable: true },
  { state: 'mayGatePrompt', closed: null, gates: true, answerable: true },
  { state: 'choicePrompt', closed: null, answerable: true },
  { state: 'manaColorChoice', closed: null, answerable: true },
  { state: 'xLifeChoice', closed: null, answerable: true },
  { state: 'abilityPicker', closed: null, answerable: true },
  { state: 'commanderChoice', closed: null, answerable: true },
  { state: 'reorderTop', closed: null, answerable: true },
  { state: 'brainstormState', closed: CLOSED_BRAINSTORM, open: 'isOpen', answerable: true },
  { state: 'librarySearch', closed: CLOSED_LIBRARY_SEARCH, open: 'isOpen', answerable: 'isSearchingLibrary' },
  { state: 'attackTarget', closed: null },
  // Wave-4 fix pass, round 2 — THE SIX CAST-TIME CHOICES, which round 1 left
  // spelled out in `isSafeToSave` on the reasoning that "nothing addresses
  // them to a seat, so the eliminated seat's closer has nothing to close".
  // That was wrong twice over. They are modals rendered for the human CHAIR,
  // so an eliminated human keeps one on screen over the spectate banner; and
  // because `isSafeToSave` reads them, one left open stops the autosave the
  // pod relies on ("autosave keeps running while `gameOver` is null") for the
  // rest of the game. Neither carries `gates`, so `pendingDecisionOf` — the
  // priority loop's gate — is byte-identical; the only new behaviour is that
  // `closePromptsFor` reaches them, and its one caller fires on the HUMAN's
  // departure with two or more seats still live, i.e. never below three seats
  // at the table (at two, a seat's departure IS the game ending). Round 3
  // (verifier problem 6) says "at the table" where round 2 said "live", which
  // is the same set for this caller and the accurate way to put it.
  //
  // None of the six is `answerable`: `answerFor` has no arm for them, and a
  // prompt the auto-answer cannot answer must not be reported as the open
  // one (see the flag's note above).
  { state: 'kickerPrompt', closed: CLOSED_KICKER, open: 'isOpen' },
  { state: 'squadPrompt', closed: null },
  { state: 'multikickerPrompt', closed: null },
  { state: 'reanimatePick', closed: null, gates: true },
  { state: 'overloadChoice', closed: null },
  { state: 'evokeChoice', closed: null },
  { state: 'giftChoice', closed: null },
  // EDHREC cluster 129 — which face to cast (split, adventure, modal
  // double-faced), a cast-time choice like the six above.
  { state: 'splitFacePrompt', closed: null }
]);
/** Is one COMPONENT_PROMPTS entry open, given its current value? */
const promptIsOpen = (spec, value) => (spec.open ? !!value?.[spec.open] : !!value);

// 4A — the illegal-block message's owner, per attacking seat: "Your …" /
// "AI's …" verbatim (the two-seat strings the log has always carried), and
// the seat's label for everyone else. Same shape as combatResolve.js's
// ledger labels, for the same reason.
const ATTACKER_LABELS = Object.freeze({ player: 'Your', ai: "AI's" });

// 0.28.0 — the ability the card menu listed, found again in the handler's own
// list (rebuilt from the live card): by its id when it has one, else by its
// place. An id that matches nothing is null, and the picker asks instead.
const pickedAbility = (abilities, pick) => {
  if (!pick) return null;
  if (pick.id != null) return abilities.find(a => a.id === pick.id) || null;
  return Number.isInteger(pick.index) ? abilities[pick.index] || null : null;
};

export default function Tabletop({ setupData, initialGameState, apiKey, onExitGame, sandboxMode = false, onToggleSandbox, playerProfile, onOpenPreferences }) {
  // 0.9.0 W1 1G — when this render began, for `__chuckle.perf.lastCommitMs`
  // (the layout effect below the game-state ref). DEV only.
  const renderStartedAt = import.meta.env.DEV ? performance.now() : 0;
  // Master Game State
  const [gameState, rawSetGameState] = useState(null);
  // Four-seat series 3A (§8.3) — the auto-answer's LENS. While a request
  // addressed to an AI seat OTHER than the player's chair is being answered
  // (`answerLensRef.current` names it), every functional update the human
  // chair's handlers make runs on the table with that seat transposed into
  // the player's chair (`chairUpdate(prev, seat, 'player', …)`: its zones
  // read as `player*`, its log lines relabelled on the way back), so the
  // buttons' own handlers answer for any seat and there is never a second
  // way to answer a question. With no lens — every ordinary render — this
  // is `setGameState` exactly; a plain value is never lensed (a handler that
  // assigns a snapshot took it from the real table).
  const answerLensRef = useRef(null);
  const playerProfileRef = useRef(playerProfile);
  playerProfileRef.current = playerProfile;
  const stalePassNotedRef = useRef(null);   // the last stale pass traced (see `noteStalePass`)
  const setGameState = (next) => {
    const seat = answerLensRef.current;
    if (!seat || typeof next !== 'function') return rawSetGameState(prev=>withPlayerProfile(typeof next==='function'?next(prev):next,playerProfileRef.current));
    return rawSetGameState(prev => withPlayerProfile(chairUpdate(prev, seat, 'player', next),playerProfileRef.current));
  };
  useEffect(()=>{rawSetGameState(state=>withPlayerProfile(state,playerProfile));},[playerProfile]);
  const humanPortrait = playerProfile?.portrait || playerAvatar;
  const [stateHistory, setStateHistory] = useState([]);
  const [isJudgeModalOpen, setIsJudgeModalOpen] = useState(false);
  // 0.4.4 A5 — the Judge & Rules Office is a pop-out now, not sidebar furniture.
  const [judgePanelOpen, setJudgePanelOpen] = useState(false);
  const [activeBlockingCreatureId, setActiveBlockingCreatureId] = useState(null);
  const [hoveredCard, setHoveredCard] = useState(null);
  // Which planeswalker the AI plays as (0.6.1). Chosen on the home screen and
  // stored IN gameState, so resuming a saved match faces the same opponent
  // rather than silently reverting to the default.
  const opponentId = gameState?.opponentId || setupData?.opponentId || DEFAULT_OPPONENT_ID;
  const opponent = getOpponent(opponentId);
  const opponentPortraitUrl = portraitFor(opponentId);
  const aiPersonality = opponentId;
  // 0.8.0 S2 — who plays the PLAYER's seat: null for a human, the persona
  // record when an AI has the chair (the AI-vs-AI harness).
  const playerSeatAi = seatIsAi(gameState, 'player');
  const playerPersona = playerSeatAi ? getOpponent(seatPersonaId(gameState, 'player') || opponentId) : null;
  const [isAiThinking, setIsAiThinking] = useState(false);
  // 0.7.16 — { title, detail } while the AI backend is unreachable, else null.
  // React state rather than a read of the module-level health, because the
  // health changes inside an async service call and nothing would re-render.
  const [aiOffline, setAiOffline] = useState({});
  // …and the module-level health has to be cleared with it. This component
  // remounts per match, so `aiOffline` resets by itself — but the health in
  // services/aiHealth.js is a page-lifetime singleton, and a match that ENDED
  // while the backend was down would leave it `down`. The next match's first
  // failure would then read as "still down, same reason", announce nothing, and
  // the badge would never appear for a game that is just as broken.
  useEffect(() => { resetAiHealth(); }, []);
  // Faceoff 2026-09-14 — every model call of this match carries this signal;
  // a new board (the generation bump) or this table unmounting aborts what is
  // still in flight, so a reply from an abandoned match never lands here.
  const matchAbortRef = useRef(new AbortController());
  useEffect(() => () => { matchAbortRef.current.abort(); }, []);
  // …and the session practice override, for the same reason: it is a
  // page-lifetime module variable and this component remounts per match, so a
  // match that ended on the fallback must not silently start the next one on
  // it. Cleared on unmount too, so exiting to the home screen restores the
  // configured provider before the setup wizard can be reached.
  useEffect(() => {
    clearSessionProvider();
    return () => clearSessionProvider();
  }, []);
  // The player answered the offer (either way), so stop asking this match.
  const [aiFallbackAnswered, setAiFallbackAnswered] = useState(false);
  const [isAiExecuting, setIsAiExecuting] = useState(false);
  // Two-way chat (0.2.2 Q6): { role: 'player'|'ai', text } history, flavor only
  const [chatHistory, setChatHistory] = useState([]);
  // 5A (§10.4) — the seats composing a message right now, so a pod's panel
  // can say WHO is typing; `isChatThinking` is the two-seat panel's one bit.
  const [typingSeats, setTypingSeats] = useState([]);
  const isChatThinking = typingSeats.length > 0;
  const setTyping = (seat, on) => setTypingSeats(prev => (on
    ? (prev.includes(seat) ? prev : [...prev, seat])
    : prev.filter(s => s !== seat)));
  // 5A — per-persona mutes (the header portraits) beside the table-wide one;
  // and the address chip (`'table'` or a seat id) the human's message carries.
  const [mutedSeats, setMutedSeats] = useState([]);
  const mutedSeatsRef = useRef(mutedSeats);
  useEffect(() => { mutedSeatsRef.current = mutedSeats; }, [mutedSeats]);
  const [chatAddress, setChatAddress] = useState('table');
  // 5A (§10.7) — TABLE SPEED: the human's chosen pace, read by every
  // `delayFor` below through the ref (timers and async runs never see a
  // stale closure). Stored under the key the headless drivers set.
  const [tableSpeed, setTableSpeedState] = useState(() => {
    try { return normalizeSpeed(localStorage.getItem('table_speed')); } catch { return 'normal'; }
  });
  const tableSpeedRef = useRef(tableSpeed);
  useEffect(() => { tableSpeedRef.current = tableSpeed; }, [tableSpeed]);
  const setTableSpeed = (speed) => {
    const next = normalizeSpeed(speed);
    setTableSpeedState(next);
    try { localStorage.setItem('table_speed', next); } catch { /* full */ }
  };
  // 5A (§10.1) — the focused opponent lane: the pin wins, then a hover
  // preview, then the game's own answer (computed at render); the last
  // computed focus is remembered so the row does not jump between questions.
  const [focusPin, setFocusPin] = useState(null);
  const [focusHover, setFocusHover] = useState(null);
  const lastFocusRef = useRef(null);
  // 5A (§10.2) — WHICH AI seat is deciding or executing, for the per-seat
  // thinking dot; the two booleans below say THAT one is.
  const [thinkingSeat, setThinkingSeat] = useState(null);
  // 5A (§10.1) — the board column's width, for the rail collapse below 1280px.
  const [viewportWidth, setViewportWidth] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1600));
  // 6A (PROJECT_STATE §3 item 24) — and its height, for the pod row's share
  // of a short window (`podRows` below the lanes).
  const [viewportHeight, setViewportHeight] = useState(() => (typeof window !== 'undefined' ? window.innerHeight : 1000));
  useEffect(() => {
    const onResize = () => { setViewportWidth(window.innerWidth); setViewportHeight(window.innerHeight); };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  // Event taunts (0.2.2 Q6): at most one per turn cycle, toggleable in settings
  // 0.7.4 T5 — persisted (the sandbox_mode precedent: '!== false' keeps the
  // default ON), and mirrored into a ref so the async continuations that
  // call sayInChat honor a mute clicked mid-AI-turn, not a stale closure.
  // 0.29.0 — the mute became a LEVEL (services/tableTalk.js): chatty,
  // "only when it matters" (the default) or quiet. `tauntsEnabled` is every
  // level but quiet, so each older gate reads as it did; the old switch's
  // stored 'false' is read as quiet.
  const [talkLevel, setTalkLevel] = useState(() => {
    try { return talkLevelFrom(localStorage.getItem('table_talk_level'), localStorage.getItem('taunts_enabled')); } catch { return talkLevelFrom(null); }
  });
  const tauntsEnabled = talkLevel !== 'quiet';
  const tauntsEnabledRef = useRef(tauntsEnabled);
  const talkLevelRef = useRef(talkLevel);
  useEffect(() => {
    tauntsEnabledRef.current = talkLevel !== 'quiet';
    talkLevelRef.current = talkLevel;
    try {
      localStorage.setItem('table_talk_level', talkLevel);
      localStorage.setItem('taunts_enabled', String(talkLevel !== 'quiet'));
    } catch { /* full */ }
  }, [talkLevel]);
  // Play lines posted per seat this turn, for the selective level's cap.
  const playLinesRef = useRef({ turn: null, bySeat: {} });
  const lastTauntTurnRef = useRef(-1);
  const [aiActionQueue, setAiActionQueue] = useState([]);

  // Library Search Modal state
  const [librarySearch, setLibrarySearch] = useState({
    isOpen: false,
    card: null,
    controller: 'player',
    sourceCardName: '',
    subtype: '',
    fetchSubtypes: null,
    basicOnly: false,
    maxLands: 1,
    slotConfig: [],
    rulesText: '',
    resolveItem: null,
    newStack: null
  });

  // Kicker Choice Overlay state
  // 0.6.2 G5 — Squad: "you may pay {N} any number of times". A count, not a
  // yes/no, so it gets its own prompt rather than riding the kicker's.
  const [squadPrompt, setSquadPrompt] = useState(null);
  // 0.7.19 — how many times to pay Multikicker. Same shape as squadPrompt.
  const [multikickerPrompt, setMultikickerPrompt] = useState(null);
  // The closed record is `CLOSED_KICKER` (module level, beside the list): the
  // shape is written once, so the closer and the initial value cannot drift.
  const [kickerPrompt, setKickerPrompt] = useState(CLOSED_KICKER);
  // EDHREC cluster 114 — which half of a split card the player casts.
  const [splitFacePrompt, setSplitFacePrompt] = useState(null);

  // Manual mana payment overlay (auto-tap fallback / X spells)
  const [manaPayment, setManaPayment] = useState(null); // { card, cost, isKicked, isCommander, reasonHint }

  // Commander died/exiled choice dialog
  const [commanderChoice, setCommanderChoice] = useState(null); // { card, fromZone }

  // Attacking a planeswalker (0.3.0 R5) — and, from 4A, whom to attack at
  // all (§6.4): `rows` is one entry per live opponent the creature may
  // attack, each with that seat's planeswalkers under it.
  const [attackTarget, setAttackTarget] = useState(null); // { cardId, side, attackerName, rows }
  // 4A (§6.4) — the DECLARATION's default defender: the first pick of a
  // combat, remembered while the tick is on, so a five-creature alpha strike
  // at one opponent is five Swords clicks and one question. Stamped with the
  // turn and the declaring seat rather than cleared by an effect: a mark
  // remembered from an earlier combat is exactly the bug that shape avoids.
  const [attackDefault, setAttackDefault] = useState(null); // { turn, side, defender, sticky }

  // Activated abilities (0.3.0 R2)
  const [abilityPicker, setAbilityPicker] = useState(null); // { card, abilities }
  const [zoneTargetChoice, setZoneTargetChoice]=useState(null);
  const [abilityCostChoice, setAbilityCostChoice] = useState(null); // { card, ability, need, needIndex, chosen, candidates }

  // Click-to-target mode for the player's removal spells
  const [targeting, setTargeting] = useState(null); // { card, isKicked } | { resolveItem }
  // Ref mirror so timers/key handlers always call the freshest closure
  const resolveTopStackItemRef = useRef(null);
  const openResolutionRequestRef = useRef(null);
  // E9a review follow-on — double-apply guard for the chooseOne prompt.
  const answeredChoiceRef = useRef(null);
  // 0.4.0 W4 — guards against a second response query for the same window.
  const aiRespondingRef = useRef(false);

  // Manual token creation dialog
  const [tokenCreatorOpen, setTokenCreatorOpen] = useState(false);

  // Zone browser (graveyard/exile inspection). Purely presentational — it
  // reads the live zone arrays off gameState, so it never gates the AI turn.
  const [zoneBrowser, setZoneBrowser] = useState(null); // { side, zoneName }

  // 0.4.0 W3 — stop settings. Which priority windows are worth interrupting
  // for. The policy itself is pure and lives in engine/stops.js; this is just
  // the persisted preference.
  //
  // This replaces the old `auto_resolve_stack` boolean, which was the same
  // idea with one bit of resolution: "resolve my own spells without asking".
  // An existing OFF is carried over as full control, which is what that
  // player was asking for.
  const [stopSettings, setStopSettings] = useState(() => {
    try {
      const stored = localStorage.getItem('priority_stops');
      if (stored) return normalizeStops(JSON.parse(stored));
    } catch { /* fall through to the migration below */ }
    return normalizeStops(localStorage.getItem('auto_resolve_stack') === 'false'
      ? { mode: STOP_MODES.FULL }
      : undefined);
  });

  // 0.51.0 — the write is guarded: a browser with storage blocked threw out
  // of the updater and lost the click. It stays inside the updater because it
  // is idempotent (the StrictMode double-run writes the same blob twice) and
  // `prev` is the only value that is never stale.
  const persistStops = (next) => {
    try { localStorage.setItem('priority_stops', JSON.stringify(next)); } catch { /* storage blocked — the setting still holds for this session */ }
    return next;
  };

  // 0.51.0 — both rows merge: a patch to one nested row used to REPLACE the
  // `opponentSteps` it did not name, and normalizeStops then refilled it from
  // the defaults, losing the player's other choices.
  const updateStops = (patch) => {
    setStopSettings(prev => persistStops(normalizeStops({
      ...prev,
      ...patch,
      steps: { ...prev.steps, ...(patch.steps || {}) },
      opponentSteps: { ...prev.opponentSteps, ...(patch.opponentSteps || {}) }
    })));
  };

  // `row` is 'mine' (your turn, `steps`) or 'theirs' (opponents' turns,
  // `opponentSteps`). Toggled from `prev`, not the render's closure, so two
  // clicks before a render cannot both read the same old value.
  const toggleStepStop = (step, row = 'mine') => {
    const key = row === 'theirs' ? 'opponentSteps' : 'steps';
    setStopSettings(prev => persistStops(normalizeStops({ ...prev, [key]: { ...prev[key], [step]: !prev[key]?.[step] } })));
  };

  // 0.4.0 W4 — a one-shot "stop asking me until this stack is gone".
  const [passUntilEmpty, setPassUntilEmpty] = useState(false);
  // Play report 2026-10-27 — Undo's one-shot hold (`{ key, gen }`, see
  // `undoHoldStands`) and the last block window a refused pass was told
  // about (see `noteBlockWindowPass`).
  const undoHoldRef = useRef(null);
  const blockPassNotedRef = useRef(null);
  // 0.7.21 ZI — which permanent's attachments are fanned out (one at a time).
  const [fannedHostId, setFannedHostId] = useState(null);
  // 0.7.23 ZR — which identical-permanent stack is fanned out into its members
  // (Arena's tap: attack with some, block with some, tap some).
  const [fannedStackId, setFannedStackId] = useState(null);

  // Debug capture. Survives a reload so a bug never has to be reproduced twice.
  const [debugCapture, setDebugCaptureOn] = useState(() => initDebugCapture());

  // Allows "Inspect Board" after the game ends
  const [gameOverDismissed, setGameOverDismissed] = useState(false);

  // Brainstorm Modal state
  const [brainstormState, setBrainstormState] = useState({
    isOpen: false,
    card: null,
    controller: 'player',
    resolveItem: null,
    newStack: null
  });

  // Reanimation pick (0.2.2 Q5): player chooses a creature from their
  // graveyard when a reanimate-class spell resolves.
  const [reanimatePick, setReanimatePick] = useState(null);
  // 0.3.4 V4 — modal spells. resolveScriptedItem hands back the mode list and
  // how many may be chosen; handleCompleteModalChoice services it exactly like
  // the library-search request.
  const [modalChoice, setModalChoice] = useState(null);
  // 0.5.2 — CAST-TIME mode choice for a sole-modal spell (CR 601.2b). The
  // modes are chosen before targeting and before any cost is paid; the chosen
  // indices and per-mode targets then ride the card through the cost/payment
  // walk (the way isKicked rides opts) and land on the stack item.
  const [castModalChoice, setCastModalChoice] = useState(null);
  // 0.6.0 E8 — the controller pay-gate ("you may pay {2}. If you do, …").
  // The pre-atoms are already applied and the stack popped by the time this
  // opens; paying charges the cost and applies the then-atoms.
  const [payGatePrompt, setPayGatePrompt] = useState(null);
  const [mayGatePrompt, setMayGatePrompt] = useState(null);   // 0.7.3 S7
  // 0.7.3 S8 — drag state. HOOKS LIVE HERE, above the early return; the
  // handlers that use them sit with the other handlers far below.
  const dragRef = useRef(null);
  const suppressDragClickRef = useRef(false);
  const [dragUi, setDragUi] = useState(null);   // { from } while a drag is live
  // 0.6.0 E8b — the opponent's keep-sacrifice choice (Archfiend of
  // Depravity) rides GAME state (pendingKeepSacrifice), not component
  // state: the step funnel holds the turn open on it, and an autosave
  // mid-choice resumes into the same question. Found by driving it — as
  // component state the turn rolled straight past the prompt.
  // 0.4.4 A4 — manual library tools. The pile could already be clicked to
  // draw at any time, and that was its only verb; scry, surveil and mill are
  // the same interaction against the same zone, and without them "let me
  // resolve this one myself" is not actually possible for most of the cards
  // that need it.
  //
  // `manualLook` drives the EXISTING ScrySurveilModal, which handles one card
  // at a time — so scry 3 is three decisions in a row, which is also how the
  // card is actually played.
  const [libraryToolsOpen, setLibraryToolsOpen] = useState(false);
  const [manualLook, setManualLook] = useState(null); // { mode, remaining }

  /**
   * 0.4.4 A4 — "I'll resolve this one myself."
   *
   * The user's own framing: it is fine to let the human resolve their own
   * triggers if they need to. That is the sandbox-mode philosophy this project
   * already runs on — rules enforced, with a persistent manual override —
   * applied to the one place it was missing. Until now a trigger the compiler
   * could not read went to the enactor and, if that was unavailable or wrong,
   * there was nothing the player could do but watch.
   *
   * It pops the item and applies the DEFAULT PLACEMENT ONLY, through the same
   * `resolveWithFallback` the enactor's own failure path uses — so the card
   * ends up where the rules say it ends up, and the player applies the effects
   * with the board controls. It deliberately does not guess at the effect:
   * guessing is what the enactor is for.
   */
  const handleResolveManually = () => {
    const live = gameStateRef.current || gameState;
    const stack = live?.stack || [];
    const item = stack[stack.length - 1];
    if (!item) return;
    recordHistory();
    setGameState(prev => {
      const next = resolveWithFallback(prev, item, { tokensData });
      return resumeAiQueueIfIdle({
        ...next,
        logHistory: [...next.logHistory,
          `[Manual] PLAYER resolves "${item.card?.name}" by hand — apply its effects with the board controls.`]
      });
    });
    toast('Resolved by hand — apply the effects yourself.', 'info');
  };

  /**
   * 0.5.0 B2 — the player changes an as-enters choice.
   *
   * Deferred entry requests resume the engine with the confirmed answer.
   * Older entry paths already stamped a default on the permanent; those
   * requests update that permanent and promote the next queued question.
   */
  const handleAsEntersChoice = (answer, cardNameCard = null) => {
    setGameState(prev => {
      const req = prev.pendingAsEntersChoice;
      if (!req) return prev;
      if(req.deferredEntry||req.deferredBatch||req.deferredMutation||req.deferredTransaction)return resumeAiQueueIfIdle(finishSpliceIfIdle(completeAsEntersChoice(prev,answer,{tokensData,cardNameCard})));
      // 0.7.9 — a two-way ternary for a THREE-domain choice. `asEntersChoice`
      // has returned kind 'mode' since 0.6.5 K2 (Outpost Siege, Hollowmurk
      // Siege: "As this enchantment enters, choose Khans or Dragons"), and a
      // mode answer was landing on `chosenColor` while `abilityIsLive` reads
      // `chosenMode` — so the player picked a side and BOTH sides stayed dead.
      // Executed: chosenColor='Dragons' leaves only the as-enters clause live;
      // chosenMode='Dragons' brings the Dragons trigger with it. A shipped
      // feature ignoring the player's answer, because the reducer and the
      // reader were written against different field names and k2-mode-choice
      // only ever tested the engine helper.
      // 0.8.4 S16 — a card type (Reflections of Littjara) lands on the same
      // field a creature type does: "the chosen type" is one phrase.
      const key = ({ creatureType: 'chosenType', cardType: 'chosenType', mode: 'chosenMode' })[req.kind] || 'chosenColor';
      const changed = answer && answer !== req.chosen;
      // 0.9.2 — the seat whose battlefield the answer lands on. The slot has
      // always been the human chair's and that chair is `player`, so this is
      // `playerBattlefield` exactly as it was; the request now STATES the seat
      // (the slot's addressee spec has read `controller` first since wave 1)
      // rather than the handler assuming it, and a saved game from before the
      // stamp reads the same default.
      const fieldKey = zoneKey(asSeat(req.controller, 'player'), 'Battlefield');
      // 0.9.2 — a BATCH: "create two tokens that are copies of Roaming Throne"
      // is two CR 614.12 choices through one slot. The remainder rides on the
      // answered request as `rest`; `nextAsEntersChoice` promotes its head, so
      // the modal reopens for the second token instead of the question being
      // dropped. `null` when there is no remainder — the shape this line has
      // always written.
      return finishSpliceIfIdle({
        ...prev,
        [fieldKey]: (prev[fieldKey] || []).map(c =>
          c.instanceId === req.cardId ? { ...c, [key]: answer || req.chosen } : c),
        pendingAsEntersChoice: nextAsEntersChoice(req),
        logHistory: [...prev.logHistory,
          `[As enters] "${req.cardName}": ${answer || req.chosen}${changed ? '' : ' (kept)'}.`]
      });
    });
  };

  const manualMill = (n) => {
    setGameState(prev => {
      const lib = prev.playerLibrary || [];
      const count = Math.min(n, lib.length);
      if (count === 0) return { ...prev, logHistory: [...prev.logHistory, 'PLAYER has no cards left to mill.'] };
      const milled = lib.slice(0, count);
      return observeGraveyardArrivals(prev,{
        ...prev,
        playerLibrary: lib.slice(count),
        playerGraveyard: [...(prev.playerGraveyard || []), ...milled],
        logHistory: [...prev.logHistory,
          `PLAYER mills ${count} card${count === 1 ? '' : 's'}: ${milled.map(c => `"${c.name}"`).join(', ')}.`]
      });
    });
  };

  const handleManualLookChoice = (answer) => {
    setGameState(prev => {
      const lib = [...(prev.playerLibrary || [])];
      const top = lib.shift();
      if (!top) return prev;
      const next = { ...prev, playerLibrary: lib };
      if (answer === 'bottom') {
        next.playerLibrary = [...lib, top];
        next.logHistory = [...prev.logHistory, 'PLAYER puts a card on the bottom of their library.'];
      } else if (answer === 'graveyard') {
        next.playerGraveyard = [...(prev.playerGraveyard || []), top];
        next.logHistory = [...prev.logHistory, `PLAYER puts "${top.name}" into their graveyard.`];
      } else {
        // Kept on top: put it back where it was, so the NEXT look in the
        // sequence sees the card beneath it rather than this one again.
        next.playerLibrary = [top, ...lib];
        next.logHistory = [...prev.logHistory, 'PLAYER keeps a card on top of their library.'];
      }
      return observeGraveyardArrivals(prev,next);
    });
    setManualLook(prev => {
      if (!prev) return null;
      // A kept card stays on top, so stepping past it means looking deeper —
      // which this modal cannot express. Keeping ends the sequence, which
      // matches how scry is actually played: you stop once you are happy.
      const remaining = answer === 'keep' ? 0 : prev.remaining - 1;
      return remaining > 0 ? { ...prev, remaining } : null;
    });
  };

  // 0.6.0 E5 — a COMPILED scry/surveil (LOOK_TOP). Same card-at-a-time moves
  // as the manual flow, but the sequence lives on GAME state
  // (pendingLookRequest), so an autosave mid-scry resumes into the same
  // question instead of losing the remaining looks.
  const handleCompiledLookChoice = (answer) => {
    setGameState(prev => {
      const req = prev.pendingLookRequest;
      if (!req) return prev;
      // 3A (§9.4) — a look parked by a walk resumes through the one channel.
      if (req.resumeKey) return resumeAiQueueIfIdle(finishSpliceIfIdle(resumeRequest(prev, req, answer, { tokensData }).state));
      const lib = [...(prev.playerLibrary || [])];
      const top = lib.shift();
      if (!top) return resumeAiQueueIfIdle(finishSpliceIfIdle({ ...prev, pendingLookRequest: null }));
      const next = { ...prev, playerLibrary: lib };
      if (answer === 'bottom') {
        next.playerLibrary = [...lib, top];
        next.logHistory = [...prev.logHistory, 'PLAYER puts a card on the bottom of their library.'];
      } else if (answer === 'graveyard') {
        next.playerGraveyard = [...(prev.playerGraveyard || []), top];
        next.logHistory = [...prev.logHistory, `PLAYER surveils "${top.name}" into their graveyard.`];
      } else {
        next.playerLibrary = [top, ...lib];
        next.logHistory = [...prev.logHistory, 'PLAYER keeps a card on top of their library.'];
      }
      // Keeping ends the sequence — the manual flow's rule, same reason.
      const remaining = answer === 'keep' ? 0 : req.remaining - 1;
      next.pendingLookRequest = remaining > 0 && next.playerLibrary.length > 0
        ? { ...req, remaining }
        : null;
      return resumeAiQueueIfIdle(finishSpliceIfIdle(observeGraveyardArrivals(prev,next)));
    });
  };

  // 0.6.2 G4 — the zone the chosen mode is asking about, or 'battlefield'.
  // Read off the same specs the engine used, so the click target and the
  // legality check cannot disagree.
  const modalTargetZoneFor = (item) => {
    // 0.8.4 S16 — a stamped compiled trigger asks its own spec ("copy target
    // instant or sorcery spell" is a stack question, Dualcaster Mage).
    if (!Array.isArray(item?.chosenModes) && item?.card?.ability) {
      const zone = triggerTargetSpec(item.card.ability)?.zone;
      if (zone) return zone;
    }
    if (!Array.isArray(item?.chosenModes) || !item.card?.originalCard) return 'battlefield';
    const abilities = compileAbilities(item.card.originalCard);
    const modal = abilities.map(modalAbilityClause).find(Boolean);
    const specs = modal ? (modalAbilityTargetSpecs(modal) || []) : [];
    const idx = item.chosenModes.find(i => specs[i]);
    return idx === undefined ? 'battlefield' : (specs[idx].zone || 'battlefield');
  };

  // 0.6.2 — scooping. One handler, called from the phase ribbon; it used to be
  // an inline onClick at the bottom of the settings pop-out. Still confirms:
  // it ends the game and nothing undoes it.
  // Four-seat series 3A — through `concedeSeat` (2D, CR 800.4a): at two seats
  // today's `gameOver` plus `standings` and the unchanged log line; in a pod
  // with two or more other seats live the seat leaves and the table plays on.
  const handleScoop = () => {
    // 5A — in a pod you concede to the table and the game goes on without you.
    const podScoop = !!gameState && liveSeats(gameState).length > 2;
    if (!window.confirm(podScoop
      ? 'Scoop — concede and leave the table? The game goes on without you.'
      : `Scoop — concede this game to ${opponent.short}?`)) return;
    setGameState(prev => (prev.gameOver ? prev : concedeSeat(prev, 'player', { tokensData })));
  };

  // 0.4.3 Z5 — a triggered ability offering a choice (Tireless Provisioner's
  // "a Treasure token or a Food token"). Distinct from `modalChoice`, which is
  // a modal SPELL and re-derives its modes from the card.
  const [choicePrompt, setChoicePrompt] = useState(null);
  // 0.4.3 Z3 — Ponder's "put them back in any order". The looked-at cards are
  // already OFF the library when this is set; the completion puts them back.
  const [reorderTop, setReorderTop] = useState(null);
  // 0.4.3 Z2 / CR 510.1c — the attacking player's damage assignment order.
  // Set only when one of the PLAYER's attackers is blocked by more than one
  // creature; null on ordinary combat, which is nearly all of it.

  // 0.3.3 U2b — the discard picker for an ADDITIONAL CAST COST. Distinct from
  // the `pendingDiscardRequest` that rides on game state: that one is a
  // resolution effect, this is a cast-time interruption, and the spell has not
  // been cast yet — nothing should be on the board while it is open.
  const [castCostChoice, setCastCostChoice] = useState(null);

  // 0.4.2 Y1c — "Add one mana of any color" (Lotus Petal, Mana Confluence).
  // The colour is chosen BEFORE any cost is paid, so cancelling costs nothing.
  const [manaColorChoice, setManaColorChoice] = useState(null);

  // 0.4.2 Y7 — Overload (Cyclonic Rift). Offered only when the overloaded
  // form is executable AND affordable; declining casts it normally.
  const [overloadChoice, setOverloadChoice] = useState(null);
  // 0.7.19 — evoke vs the full cost. A real decision: evoking buys the ETB and
  // throws the body away.
  const [evokeChoice, setEvokeChoice] = useState(null);
  // EDHREC cluster 57 — the gift promise, asked before targeting (engine/gift.js).
  const [giftChoice, setGiftChoice] = useState(null);

  // 0.4.2 — "pay X life" as an additional cast cost (Toxic Deluge).
  const [xLifeChoice, setXLifeChoice] = useState(null);

  // 4A (§0.4 M20) — the ONE bag `COMPONENT_PROMPTS` is read through: each
  // entry's current value and its setter, by the name the list uses. Built
  // during render (the values are this render's), so the three predicates and
  // the closer never spell a prompt name out for themselves. A name in the
  // list with no entry here would be a silent hole, so the bag is asserted
  // complete right below it.
  const promptBag = {
    castCostChoice: [castCostChoice, setCastCostChoice],
    abilityCostChoice: [abilityCostChoice, setAbilityCostChoice],
    zoneTargetChoice: [zoneTargetChoice, setZoneTargetChoice],
    targeting: [targeting, setTargeting],
    manaPayment: [manaPayment, setManaPayment],
    modalChoice: [modalChoice, setModalChoice],
    castModalChoice: [castModalChoice, setCastModalChoice],
    payGatePrompt: [payGatePrompt, setPayGatePrompt],
    mayGatePrompt: [mayGatePrompt, setMayGatePrompt],
    choicePrompt: [choicePrompt, setChoicePrompt],
    manaColorChoice: [manaColorChoice, setManaColorChoice],
    xLifeChoice: [xLifeChoice, setXLifeChoice],
    abilityPicker: [abilityPicker, setAbilityPicker],
    commanderChoice: [commanderChoice, setCommanderChoice],
    reorderTop: [reorderTop, setReorderTop],
    brainstormState: [brainstormState, setBrainstormState],
    librarySearch: [librarySearch, setLibrarySearch],
    attackTarget: [attackTarget, setAttackTarget],
    kickerPrompt: [kickerPrompt, setKickerPrompt],
    squadPrompt: [squadPrompt, setSquadPrompt],
    multikickerPrompt: [multikickerPrompt, setMultikickerPrompt],
    reanimatePick: [reanimatePick, setReanimatePick],
    overloadChoice: [overloadChoice, setOverloadChoice],
    evokeChoice: [evokeChoice, setEvokeChoice],
    giftChoice: [giftChoice, setGiftChoice],
    splitFacePrompt: [splitFacePrompt, setSplitFacePrompt]
  };
  /** Is any prompt in `COMPONENT_PROMPTS` open? `only` narrows it (the loop's gates). */
  const anyComponentPrompt = (only = null) => COMPONENT_PROMPTS.some(spec =>
    (!only || only(spec)) && promptIsOpen(spec, promptBag[spec.state]?.[0]));
  const blocksSaving = spec => spec.state!=='commanderChoice'
    || !canRestoreCommanderChoice(gameState,commanderChoice);
  /**
   * Close every open prompt in `COMPONENT_PROMPTS`, each to its own `closed`
   * value. The list's second named reader (`anyComponentPrompt` is the
   * first), and round 3 of the fix pass (verifier problem 3) is why it is a
   * function rather than a loop inside its one caller: the scenario `load`
   * verb had a FIFTH hand-written list of prompt names doing the same job
   * from twelve of the twenty-four, so a Brainstorm, a library search or a
   * kicker question left open by one scenario stayed on screen over the next.
   */
  const closeComponentPrompts = () => COMPONENT_PROMPTS.forEach(spec => {
    const entry = promptBag[spec.state];
    if (entry && promptIsOpen(spec, entry[0])) entry[1](spec.closed);
  });

  const [selectedMulliganCards, setSelectedMulliganCards] = useState([]);

  // AI Resolution Enactor states
  const [isResolvingSpell, setIsResolvingSpell] = useState(false);
  const [resolvingCard, setResolvingCard] = useState(null);
  const [alwaysUseAiEnactor, setAlwaysUseAiEnactor] = useState(() => {
    return localStorage.getItem('always_use_ai_enactor') === 'true';
  });

  const toggleAlwaysUseAiEnactor = () => {
    setAlwaysUseAiEnactor(prev => {
      const next = !prev;
      localStorage.setItem('always_use_ai_enactor', String(next));
      return next;
    });
  };


  // Token Data Cache
  const [tokensData, setTokensData] = useState({
    plant: null,
    insect: null,
    scute: null,
    beast: null,
    elf: null,
    squirrel: null,
    saproling: null,
    cat: null
  });

  useEffect(() => {
    const loadTokens = async () => {
      try {
        // Real token printings from Scryfall's token search; Scute Swarm
        // copies use the actual card. 0.2.2 backfill: squirrel (Deep Forest
        // Hermit), saproling (trigger registry), cat (Felidar Retreat).
        const [plant, insect, beast, elf, scute, squirrel, saproling, cat] = await Promise.all([
          fetchTokenDetails('Plant'),
          fetchTokenDetails('Insect'),
          fetchTokenDetails('Beast'),
          fetchTokenDetails('Elf Warrior'),
          fetchCardDetails('Scute Swarm'),
          fetchTokenDetails('Squirrel'),
          fetchTokenDetails('Saproling'),
          fetchTokenDetails('Cat Beast')
        ]);
        setTokensData({ plant, insect, scute, beast, elf, squirrel, saproling, cat });
      } catch (e) {
        console.error("Failed to pre-fetch token images", e);
      }
    };
    loadTokens();
  }, []);

  // 0.7.3 S6 — art for tokens minted without any: the compiled token atom
  // (custom:true bypasses the table above), copies of artless sources, and
  // enactor mints. EXACT-name token fetch — never the substring matcher, or a
  // token named "Beastmaster" wears Beast art — keyed by the printed name
  // minus a trailing " Token", asked ONCE per name per session so an offline
  // run or a name Scryfall lacks never spins retries. The patch is
  // imageUrl-only, by name+emptiness, inside a functional update, so it can
  // never clobber a concurrent game mutation.
  const tokenArtAttemptedRef = useRef(new Set());
  const tokenArtCacheRef = useRef(new Map());   // bare name → imageUrl
  useEffect(() => {
    const bare = (n) => String(n || '').replace(/\s+tokens?$/i, '').trim();
    const patchName = (n, url) => setGameState(prev => {
      if (!prev) return prev;
      const patch = (field) => (field || []).map(c =>
        c.isToken && !c.imageUrl && bare(c.name) === n ? { ...c, imageUrl: url } : c);
      // 3A — every seat's field (a pod's tokens live on four boards).
      return seatsOf(prev).reduce((acc, seat) => {
        const key = zoneKey(seat, 'Battlefield');
        return prev[key] ? { ...acc, [key]: patch(prev[key]) } : acc;
      }, { ...prev });
    });
    const artless = allOf(gameState, 'Battlefield')
      .filter(c => c.isToken && !c.imageUrl && bare(c.name));
    if (artless.length === 0) return;
    // A name fetched earlier this session patches straight from the cache —
    // a Treasure minted on turn 5 gets the art turn 3's fetch found (review
    // F2), instead of being stranded by the attempted-set.
    const fromCache = [...new Set(artless.map(c => bare(c.name)))]
      .filter(n => tokenArtCacheRef.current.has(n));
    fromCache.forEach(n => patchName(n, tokenArtCacheRef.current.get(n)));
    const names = [...new Set(artless.map(c => bare(c.name)))]
      .filter(n => !tokenArtAttemptedRef.current.has(n));
    if (names.length === 0) return;
    names.forEach(n => tokenArtAttemptedRef.current.add(n));
    (async () => {
      for (const n of names) {
        const art = await fetchTokenDetails(n);
        if (!art?.imageUrl) continue;
        tokenArtCacheRef.current.set(n, art.imageUrl);
        patchName(n, art.imageUrl);
      }
    })();
    // Deliberately NO cleanup cancellation: the first patch re-runs this
    // effect, and a cleanup-cancelled loop stranded every LATER name while
    // the attempted-set blocked its retry (review F1). The functional
    // update is safe whenever it lands. Any seat can mint a token without
    // either of the first two battlefields changing.
  }, [gameState]);

  // Trigger ETB effects for creatures resolving onto the battlefield.
  // Registry-known cards resolve immediately through the shared mutation
  // applier; unknown triggered cards push a generic ability onto the stack
  // for the LLM enactor to interpret.
  // Thin bindings over the pure trigger engine (src/engine/mutations.js)

  // 0.7.9 — `triggerLandfall` is gone. It had one caller, the library-search
  // completion handler, which fired landfall a second time on top of the one
  // `enterBattlefield` already fires internally. Once that handler was routed
  // through the entry funnel the extra call became a DOUBLE trigger, and the
  // binding had no other purpose: its toast is now raised before the updater,
  // from the pre-entry battlefield, exactly as handlePlayerPlayLand does it.

  // Upkeep/end-step triggers (N4a): registry-known auto-apply + toast;
  // unknown matching permanents go to the stack for the enactor. Returns the
  // resulting state so the caller can progress the phase FROM it — the old
  // version called setGameState here and then the caller immediately overwrote
  // it with progressPhase(staleRef), silently discarding pushed triggers.
  const firePhaseTriggers = (state, event, controller) => {
    const { state: after, fired } = fireUpkeepEndTriggers(state, event, controller, { tokensData });
    if (fired.length > 0) {
      const label = event === 'upkeep' ? 'Upkeep' : event === 'endCombat' ? 'End of combat' : event === 'beginCombat' ? 'Beginning of combat' : 'End step';
      toast(`${label}: ${fired.map(n => `"${n}"`).join(', ')} trigger${fired.length > 1 ? 's' : ''} resolve${fired.length > 1 ? '' : 's'}.`, 'trigger');
    }
    return after;
  };

  /**
   * 0.4.4 A1 — THE single way to leave a step.
   *
   * Reported live: "my Cemetery Tampering did not do my upkeep trigger". The
   * card parses correctly and correctly wants to go on the stack; it was never
   * asked. There were TWO paths out of the upkeep step and only one of them
   * fired triggers — the passive-phase automation (an 800ms timer) did, and
   * the priority loop's ADVANCE_STEP called `progressPhase` directly and did
   * not. The loop got there first at ~525ms and upkeep was over.
   *
   * The same hole swallowed the PLAYER's end step entirely: end-step triggers
   * were only ever fired on the branch that handles the AI's.
   *
   * So this is one funnel, not a third list. Architecture rule 10's corollary:
   * two lists that mean the same thing will drift, and the drift is the bug.
   *
   * Two things it must get right beyond firing:
   *   - a trigger that goes ON THE STACK keeps the step open, because the step
   *     is not over until it resolves. The stack draining wakes the loop,
   *     which calls back in here.
   *   - and therefore triggers must fire exactly ONCE per step, or the same
   *     scan re-pushes them on every attempt and the step never ends.
   *     `phaseTriggersFiredFor` is that latch, keyed so it self-invalidates.
   */
  // 0.7.19 — a SECOND end step in the same turn (Y'shtola Rhul) must get a
  // fresh key or its beginning-of-end-step triggers are latched out, which
  // from the table looks identical to never firing. The FIRST instance keeps
  // the legacy key shape on purpose: a save latched mid-end-step under the
  // old format still matches on resume (no double-fire).

  // 0.6.0 E8c review — the game-state decision requests hold MORE than the
  // step funnel: stack resolution, priority passing, the automation effects
  // and the AI queue all pause until the player answers. Without this, a
  // second trigger resolving behind the open modal OVERWRITES the pending
  // request — the first trigger half-resolves with no log and no decline
  // (confirmed with two Oildeep triggers stacked under a doubler), and the
  // punisher's precomputed mill total can drift from the library it milled.
  // One predicate, used by every gate, so the list cannot drift (rule 10).
  // Four-seat series 3A (§0.4 M15) — the list is engine/requests.js's
  // `PENDING_REQUEST_SLOTS`, the ONE list of state-carried request slots: a
  // slot added there (3E's `pendingPlayerChoice`) pauses the loop, the funnel
  // and the queue without a per-kind edit here. The five this used to spell
  // out (discard, look, keep-sacrifice, card pick, and — 0.6.0 E9a review —
  // the land requests a resolution-driven land put can open) are in it; so
  // are the as-enters, tax and ward slots their own handlers answer: a
  // question the table has not answered is a decision in flight whichever
  // slot carries it. `hasPendingSlot` (services/tableSeats.js) reads the
  // list; the autosave gate below reads the same function.
  //
  // Wave-4 fix pass (adversarial review of 3A, problem 4) — this IS a
  // two-player behaviour change, and 3A's four declared deviations did not
  // name it. Reading the list adds four slots the five hand-written checks
  // never gated on: `pendingAsEntersChoice`, `pendingPlayerChoice`,
  // `pendingTaxRequests` and `pendingWardRequests`. So the loop no longer
  // auto-passes while a Rhystic Study tax modal, a ward modal or an as-enters
  // choice is open — where before, the AI's spell could resolve out from
  // under an unanswered Rhystic Study, which is exactly the bug this
  // predicate exists to stop. It is KEPT (the plan sanctions the one list,
  // §0.4 M15) and pinned instead: `table-seats.test.js` asserts
  // `hasPendingSlot` for each of the four on a two-seat AND a four-seat
  // state. None of the seven deterministic scenarios opens a tax, ward or
  // as-enters modal, which is why the log diff stayed empty and no gate
  // caught it.
  const pendingDecisionOf = (s) => !!(s && hasPendingSlot(s))
    // 0.7.3 review — the two GATE prompts are component state, invisible to
    // the state-carried requests above, so the auto-resolve loop kept
    // resolving the NEXT stack item while a question was open — and with two
    // stacked may triggers (Roaming Throne doubling one, or two observers of
    // one event) the second request silently CLOBBERED the first prompt.
    // The loops all consult this one predicate, so the wait lives here.
    // 4A (§0.4 M20) — through `COMPONENT_PROMPTS`' `gates` flag rather than
    // by name: the same two prompts, said once instead of three times.
    || anyComponentPrompt(spec => spec.gates);

  // Resume parked splice continuations once no state-carried request or modal
  // is blocking resolution; leaves `pendingSplice.request` alone for the
  // effect that opens the resumed part's UI modal.
  const finishSpliceIfIdle = (st) =>
    st?.pendingSplice && !st.pendingSplice.request && !hasOpenRequest(st) && !st.isSearchingLibrary && !st.isBrainstorming
      ? advancePendingSplice(st, { tokensData })
      : st;

  // 0.6.0 E9a — one answer for "what can this cardPick choose": a rung may
  // freeze candidateIds (Junker's canTarget pass) or declare a live type
  // FILTER (put-land — the pre-atom draw can add a land the frozen ids
  // would miss). Render, completion, the dev verb and prompt() all read
  // this, so the pools cannot drift.
  // 0.7.10 Y4 — the candidate list moved to engine/cardPick so the enactor's
  // REQUEST_CHOICE, the AI's own answer to it, and this picker all read the
  // same pool. Kept as a local name because ~10 call sites use it.
  const cardPickPool = (s, req) => poolFor(s, req);

  const advanceStepFrom = (live) => {
    if (!live) return live;
    // 0.5.1 review — the funnel owns its second invariant itself: a step
    // cannot end while anything is on the stack (CR 500.2). This used to be
    // delegated to the call sites, and two of them (the AI end-step timer,
    // the ribbon jump's step walk) didn't uphold it — a fired end-step
    // trigger could be force-closed ~1s later, which from the table looks
    // almost the same as never firing. Returning `live` unchanged is safe:
    // timers re-arm off the stack dependency and try again once it drains.
    if ((live.stack || []).length > 0) return live;
    // 0.4.4 A2 — a discard the player has not answered yet holds the turn
    // open. Checked before anything else so it survives repeated attempts
    // from the loop and the timer both. 0.6.0 E5: an unanswered compiled
    // scry/surveil holds it the same way.
    if (live.pendingDiscardRequest) return live;
    if (live.pendingLookRequest) return live;
    if (live.pendingKeepSacrifice) return live;
    if (live.pendingCardPick) return live;

    // 0.6.6 L1 / CR 704.3 — state-based actions at the step boundary.
    //
    // 0.6.5 K4 put a narrow Saga-only sweep here as a workaround. This is the
    // general fix it was standing in for: the FULL loop, so every SBA gets the
    // check the rules ask for and not just the one whose absence was noticed.
    //
    // It lives here rather than in `beginStepPriority` — where it also is, and
    // where it belongs — because `progressPhase` (services/gameEngine.js) does
    // not CALL that funnel. It re-implements the grant inline:
    //     priorityPlayer: stepGrantsPriority(next) ? nextActivePlayer : null
    // which is a one-funnel violation older than this milestone, and one this
    // release cannot fix from here: gameEngine cannot import sba.js, because
    // sba → events → gameEngine is a cycle. Recorded as L3.
    live = runStateBasedActions(live);
    // 0.8.5 S19 — the legend rule (CR 704.5j) is one of those actions, and
    // it can park the human's keep; a step cannot end over an open decision
    // any more than it could over the ones checked above.
    if (live.pendingCardPick) return live;

    // EDHREC cluster 148 (review) — the declaration is the declare-attackers
    // step's turn-based action (CR 508.1). A walk past it undeclared (the
    // ribbon jump, Skip to End) declares none through the engine, which adds
    // every creature a requirement compels; if one attacked or something
    // triggered, the step stays for the table to answer.
    if (!sandboxMode && normalizeStep(live.currentPhase) === 'declareAttackers' && declarationPending(live, live.activePlayer)) {
      const declared = declareAttackers(live, live.activePlayer, [], { tokensData });
      if (declared.declared.length > 0 || (declared.state.stack || []).length > 0) return declared.state;
      live = declared.state;
    }

    // Every defender declares before the response round can end. Damage
    // starts only after that round; a block timer must never skip priority.
    if (normalizeStep(live.currentPhase) === 'declareBlockers') {
      if (blockWindowOf(live).pendingSeat) return live;
      const declared = finishBlockDeclarations({ ...live, blocksDeclared: true }, { tokensData });
      if (!live.blockTriggersFired) return declared;
      return resolveCombatDamageStep(live, {}, {
        tokensData, onTrigger: message => toast(message, 'trigger')
      });
    }

    // Regular damage follows the priority window after first strike.
    if (live.pendingCombatDamage) return resolveCombatDamageStep(live, {}, {
      tokensData, onTrigger: message => toast(message, 'trigger')
    });

    // 0.7.12 Z2 — the turn's own draw reaches the event bus HERE.
    //
    // `progressPhase` performs the draw (services/gameEngine.js) but cannot
    // emit: events.js imports generateInstanceId from gameEngine, so the
    // reverse import is a cycle — the same one L3 records for sba.js. It
    // stamps `pendingTurnDrawEvent` with the side that drew and this funnel
    // consumes it, exactly once, because the stamp is cleared as it is read.
    // A field of its own rather than `phaseTriggersFiredFor`: sharing that key
    // with the Saga sweep below would let whichever ran first suppress the
    // other.
    //
    // Ordered BEFORE the Saga sweep: the draw itself is what triggers, and CR
    // 714.3c's lore counter is the turn-based action that follows the step.
    if (live.pendingTurnDrawEvent) {
      const cleared = live;
      live = consumeDrawEvents(live, {tokensData});
      // Held like a Saga chapter: the draw step is not over until the trigger
      // it put on the stack has resolved.
      if ((live.stack || []).length > (cleared.stack || []).length) return live;
    }

    if(live.currentPhase==='cleanup')return runCleanupStep(live,{tokensData});
    const event = phaseTriggerEventFor(live.currentPhase);
    if (!event) return advancePhaseWithDraws(live, {tokensData});

    const cleanupThenProgress = s => event === 'endStep' && !(s.extraEndSteps || 0)
      ? runCleanupStep(s,{tokensData}) : advancePhaseWithDraws(s,{tokensData});

    const key = stepTriggerKey(live);
    if (live.phaseTriggersFiredFor === key) return cleanupThenProgress(live);

    const fired = firePhaseTriggers(live, event, live.activePlayer);
    const base = { ...fired, phaseTriggersFiredFor: key };
    // Something went on the stack — stay in the step until it resolves.
    if ((base.stack || []).length > (live.stack || []).length) return base;

    return cleanupThenProgress(base);
  };

  // Snapshot Tracker. An "undo group" collapses a multi-step flow (the whole
  // AI turn segment) into a single snapshot so one Undo reverts all of it.
  const undoGroupActive = React.useRef(false);

  const beginUndoGroup = () => {
    if (!undoGroupActive.current) {
      recordHistoryRaw();
      undoGroupActive.current = true;
    }
  };

  const endUndoGroup = () => {
    undoGroupActive.current = false;
  };

  const recordHistoryRaw = (customState = null) => {
    const stateToSave = customState || gameStateRef.current || gameState;
    if (!stateToSave) return;
    setStateHistory(prev => {
      const clone = JSON.parse(JSON.stringify(stateToSave));
      return [...prev.slice(-19), clone]; // store last 20 states
    });
  };

  const recordHistory = (customState = null) => {
    if (undoGroupActive.current) return; // covered by the group's snapshot
    recordHistoryRaw(customState);
  };

  // Play report 2026-10-27 — Undo pressed twelve times never got back past
  // Rhystic Study's tax: the tax handler records BEFORE it answers, so the
  // newest snapshot was the question still open, its modal came back over
  // the Undo button, and answering it recorded the same snapshot again. A
  // restore now walks past every snapshot taken mid-decision
  // (`undoStepOf`), so the question goes back with the action that asked it.
  //
  // That usually lands on the snapshot taken just before the object
  // resolved, with the object back on the stack. "Pass Until Resolved" (set
  // there, or still set when the press came) would pass the human straight
  // back into the same question, and so would an empty stop with nothing in
  // hand to respond with; so the restore clears the one and arms a one-shot
  // hold for the other: the human's first priority window on the restored
  // stack is a stop, until they act or the stack changes (`undoHoldStands`).
  // Not `holdingPriority` on the target — any AI pass clears that.
  const armUndoHold = (target) => {
    const key = undoHoldKeyOf(target);
    undoHoldRef.current = key ? { key, gen: tableGenRef.current } : null;
    blockPassNotedRef.current = null;   // the rolled-back log no longer carries the block window's notice
    // The snapshot may have been taken one pass short of resolving, with an
    // AI the last to pass and priority on it: the restored pass would then
    // resolve the object before the human ever held priority, and the hold
    // never applies. A restored stack starts its round of passes again.
    if (key) setGameState(prev => ((prev?.stack || []).length > 0 && prev.passedInSuccession ? { ...prev, passedInSuccession: 0 } : prev));
  };
  const undoHoldStands = (s) => {
    const hold = undoHoldRef.current;
    const human = humanSeat(s);
    return !!hold && hold.gen === tableGenRef.current && !!human && s.priorityPlayer === human && hold.key === undoHoldKeyOf(s);
  };

  const handleUndoLastAction = () => {
    const step = undoStepOf(stateHistory);
    if (!step) {
      addLog("System: No actions available to undo.");
      return;
    }
    setStateHistory(prev => prev.slice(0, step.remaining.length));
    setGameState(step.target);
    setPassUntilEmpty(false);
    armUndoHold(step.target);
    // 0.51.0 — a rolled-back board is asked again: no seat sits out a turn
    // it decided to sit out on a board that no longer exists.
    aiSkipRef.current.passThrough = {};
    stopPokerFaces();   // 0.51.0 — and no pause runs on for a window that is gone
    addLog(step.rewound > 1
      ? `System: Action undone, with the question it asked (${step.rewound} snapshots). Battlefield rolled back.`
      : "System: Action undone. Battlefield rolled back.");
  };

  // Play report 2026-10-27 — the same walk (`undoStepOf`), the same clear and
  // hold: a rewind that landed on an answered question reopened its modal
  // over the board just as Undo did. Fewer snapshots than `steps` still
  // lands on the oldest, and the log names what was really rewound.
  const handleApplyJudgeCorrection = (steps) => {
    if (steps <= 0) return;
    const step = undoStepOf(stateHistory, steps);
    if (!step) { addLog("System: No actions available to undo."); return; }
    aiSkipRef.current.passThrough = {};   // 0.51.0 — as undo does
    stopPokerFaces();
    setStateHistory(prev => prev.slice(0, step.remaining.length));
    setGameState(step.target);
    setPassUntilEmpty(false);
    armUndoHold(step.target);
    addLog(`System: Applied Judge ruling. Rewound game state by ${step.rewound} actions.`);
  };

  // Manual life adjustment (mana/tax are tracked automatically by the engine).
  // 0.9.0 W1 1G — one adjuster for every seat: the lane's nameplate calls it
  // with its own seat id (it was `handlePlayerLifeChange` and
  // `handleAiLifeChange`, the same two lines each).
  // 0.51.0 — and it is LOGGED: a manual change used to leave no trace, so a
  // life total could move with nothing in the log (or in the AI's reading of
  // it) to say why. A run of clicks on one seat's plate is one line, its
  // start and end ("40 → 35"), not five; a run that nets out removes it.
  const handleLifeChange = (seat, amt) => {
    recordHistory();
    const key = zoneKey(seat, 'Life');
    setGameState(prev => {
      const before = prev[key];
      const next = Math.max(0, before + amt);
      if (next === before) return prev;
      const who = seat === 'player' ? 'their' : `${labelFor(seat)}'s`;
      const last = prev.logHistory[prev.logHistory.length - 1] || '';
      const run = /^PLAYER manually changes (.+) life: (\d+) → (\d+)\.$/.exec(last);
      const continues = !!run && run[1] === who && Number(run[3]) === before;
      const from = continues ? Number(run[2]) : before;
      const kept = continues ? prev.logHistory.slice(0, -1) : prev.logHistory;
      return {
        ...prev,
        [key]: next,
        logHistory: from === next ? kept : [...kept, `PLAYER manually changes ${who} life: ${from} → ${next}.`]
      };
    });
  };

  // Ref to always track the latest game state and prevent stale closures in async callbacks
  const gameStateRef = React.useRef(gameState);
  useEffect(() => {
    gameStateRef.current = gameState;
    // Dev-only state mirror. This project's verification habit is to drive a
    // real game from the browser console (see docs/PROJECT_STATE.md §6), and
    // priority is the first thing here that is invisible in the DOM — a
    // deadlock and a deliberate stop look identical from the outside. Stripped
    // from production builds by the DEV guard.
    // Merged, not replaced — `__chuckle.do` (the 0.4.2 Y2b action API) is
    // installed by its own effect and must survive every state tick.
    // 0.51.0 — refusals left the public log (they named hidden cards); the
    // drivers' "no refusal" checks read this board's private refusal lines
    // off the mirror instead (`devRefusals`, a copy only while there are any,
    // so the mirror keeps the state's identity in the usual case).
    if (import.meta.env.DEV) {
      const refused = aiSkipRef.current?.refusalLog || [];
      window.__chuckle = { ...(window.__chuckle || {}), state: refused.length ? { ...gameState, devRefusals: [...refused] } : gameState };
    }
    // Debug capture: one entry per state transition, plus whatever new game-log
    // lines came with it. Enough to replay a stuck game without the player
    // having to read their own console.
    if (isDebugCapture()) {
      recordGameLogs(gameState?.logHistory || []);
      record('state', { state: summarizeState(gameState) });
    }
  }, [gameState]);

  // The flags the priority loop bails on, mirrored for the same reason: a
  // stuck flag and a deliberate stop are indistinguishable from the DOM.
  //
  // Round 4 of the wave-4 fix pass (verifier problem 2) — `activeBlockingCreatureId`
  // JOINS THEM. It belongs here on the mirror's own terms: it is one of the
  // conditions `isSafeToSave` bails the autosave on, an armed blocker turns
  // every board click into "pick an attacker", and it clears itself on paths
  // (a refusal, a re-click, a completed block) whose only witness was a game-log
  // line. Rounds 2 and 3 both asserted "the armed blocker is cleared after the
  // flush" and neither could read it: a probe on `__chuckleFlags.activeBlockingCreatureId`
  // passed vacuously against `undefined`. It is mirrored as the ID and not a
  // boolean, because the name promises an id and WHICH creature is armed is the
  // question a click-path driver actually has (the aivai snapshot prints truthy
  // keys by name, so its line is unchanged in shape). DEV-only, like the rest
  // of the mirror; no production build sees it.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.__chuckleFlags = { isAiThinking, isAiExecuting, isResolvingSpell,
      manaPayment: !!manaPayment, commanderChoice: !!commanderChoice, targeting: !!targeting,
      activeBlockingCreatureId };
  });

  // The action API's live implementation (0.4.2 Y2b). It is filled in near the
  // bottom of this component, because it closes over handlers defined there —
  // but `window.__chuckle.do` has to be installed from a hook ABOVE the
  // `if (!gameState) return` guard on line ~887, or the hook count changes
  // between renders. The delegating proxy below bridges the two: installed
  // once, always reading the freshest closures.
  const devApiRef = useRef({});
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const delegate = new Proxy({}, {
      get: (_t, key) => devApiRef.current?.[key],
      has: (_t, key) => key in (devApiRef.current || {}),
      ownKeys: () => Reflect.ownKeys(devApiRef.current || {}),
      getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true })
    });
    // 0.9.0 W0 0C — the debug capture, reachable headless. `save` DOWNLOADS
    // in a browser (debugLog.js), which a driver cannot receive; this hands
    // the same snapshot back as an object, and the drivers write it to
    // tmp/drives/<run>/latest.json at GAME OVER (`--capture`). Recording is
    // still gated on the capture toggle (localStorage `debug_capture`), so a
    // driver that wants entries sets that before the app boots.
    const debug = {
      snapshot: (extra = {}) => debugSnapshot({ finalState: summarizeState(gameStateRef.current), ...extra })
    };
    // 0.9.0 W1 1G — the render counter (the plan's §10.6 item 7):
    // `rendersByLane[seatId]` is bumped by each SeatLane after every commit
    // it took part in (a memo-skipped lane never runs that effect), and
    // `lastCommitMs` is written by the layout effect below. StrictMode
    // double-invokes mount effects in dev, so a lane's first count is 2 —
    // compare deltas across transitions, not absolutes.
    // 3A — `llmCallsByTurn` / `llmCallsBySeat`: model calls, counted at the
    // call sites (`noteLlmCall`); the practice actor is free.
    // 6A — `ensurePerf` (above the component) is the one shape; whatever
    // SeatLane or the layout effect created first is kept and completed.
    const perf = ensurePerf();
    // 5A (§10.4) — the chat audit, the SAME object the component mutates.
    window.__chuckle = { ...(window.__chuckle || {}), do: delegate, debug, perf, chatAudit: chatAuditRef.current };
  }, []);

  // `__chuckle.perf.lastCommitMs`: the wall time from the start of this
  // render (the stamp at the top of the component) to the DOM commit it
  // produced — the children render inside the same pass, so this is the
  // whole table's cost per transition. No dependency list: every commit.
  useLayoutEffect(() => {
    if (!import.meta.env.DEV) return;
    const perf = ensurePerf();
    const ms = Math.round((performance.now() - renderStartedAt) * 100) / 100;
    perf.lastCommitMs = ms;
    // 5A fix round 2 (problem 8) — the commits themselves, so a lane's skip
    // rate is a subtraction (`commits - rendersByLane[seat]`) rather than an
    // inference from four equal counts.
    perf.commits = (perf.commits || 0) + 1;
    // 6A (§10.6 item 7) — ms per commit, in aggregate and for the commits
    // that were a priority pass and nothing else. `gameStateRef` is synced
    // by the passive effect above, which runs AFTER this layout effect, so
    // here it still holds the state the previous commit drew: the pair this
    // commit moved between.
    bumpMs(perf.commitMs, ms);
    if (isPassCommit(gameStateRef.current, gameState)) {
      bumpMs(perf.passCommitMs, ms);
      perf.passCommitMs.last = ms;
    }
  });

  // 0.9.0 W1 1G — the SeatLane handler bag: built once (see LANE_HANDLER_NAMES),
  // filled on every render by the assignment just before the JSX.
  const laneHandlersRef = useRef({});
  const laneHandlerBagRef = useRef(null);
  if (!laneHandlerBagRef.current) {
    laneHandlerBagRef.current = Object.fromEntries(LANE_HANDLER_NAMES.map(name =>
      [name, (...args) => laneHandlersRef.current[name]?.(...args)]));
  }
  const laneHandlers = laneHandlerBagRef.current;

  // Every seat's battlefield, in seat order, as `[{ seat, cards }]` — the
  // lanes' attachment map reads every field, because an Aura you put on
  // another seat's permanent sits on YOUR battlefield (0.7.21 ZI). Kept by
  // per-seat identity in a ref rather than through `useMemo`, whose
  // dependency list would have to spell the seats out: the array is reused
  // while no battlefield changed identity, so a transition that touched
  // none (a priority pass) hands every lane the same `fields` prop.
  const laneFieldsRef = useRef([]);
  {
    const prev = laneFieldsRef.current;
    const seats = seatsOf(gameState);
    const stale = seats.length !== prev.length ||
      seats.some((seat, i) => prev[i].seat !== seat || prev[i].cards !== gameState?.[zoneKey(seat, 'Battlefield')]);
    if (stale) laneFieldsRef.current = seats.map(seat => ({ seat, cards: gameState?.[zoneKey(seat, 'Battlefield')] }));
  }
  const laneFields = laneFieldsRef.current;

  const aiActionQueueRef = React.useRef(aiActionQueue);
  useEffect(() => {
    aiActionQueueRef.current = aiActionQueue;
  }, [aiActionQueue]);

  const isAiThinkingRef = React.useRef(isAiThinking);
  useEffect(() => {
    isAiThinkingRef.current = isAiThinking;
  }, [isAiThinking]);

  const isAiExecutingRef = React.useRef(isAiExecuting);
  useEffect(() => {
    isAiExecutingRef.current = isAiExecuting;
  }, [isAiExecuting]);

  // ─── 0.8.0 S2 — the AI in the player's seat ──────────────────────────────
  // Everything that decides FOR an AI (the practice actor, the prompt, the
  // validator, the executor, the resolution's inline answers) reads the `ai*`
  // half of the state and writes `ai` into controllers and stamps. An AI in
  // the PLAYER's seat is served by the mirror (engine/mirror.js): read the
  // state swapped, let the machinery act as "ai", swap the result back. The
  // log lines it appends are re-labelled on the way back, so the game log —
  // and the prompt the OTHER seat reads — say PLAYER did what PLAYER did.
  //
  // Four-seat series, step 3A (plan §8.3) — the mirror is a TRANSPOSITION
  // (engine/mirror.js, 0B): `viewFor(state, seat)` is the game with `seat` in
  // the `ai` chair — the identity for `ai`, the 0.8.0 mirror for `player`, a
  // two-label swap for `ai2`/`ai3` — so the actor, the validator, the executor
  // and every inline rung keep thinking as "ai" whichever chair they decide
  // for, and ONE loop, ONE queue and ONE resolver path serve every AI seat.
  // Log lines a view writes are relabelled on the way back (`swapLogLine`),
  // and labels come from `labelFor` (PLAYER / AI / AI2 / AI3 — stable tokens,
  // never persona names: the log is the verification substrate).
  const aiQueueSeatRef = useRef('ai');          // which seat parked the AI queue
  // Wave-5 fix pass (adversarial review of 5bb24cc, problem 1) — the ONE
  // pending wake-up for a parked queue. `armQueueResume` fills it,
  // `cancelQueueResume` empties it and the timer nulls it as it fires, so a
  // resume can never be scheduled twice (two resolutions in the same beat, a
  // run's exit and a resolution racing).
  const queueResumeRef = useRef(null);
  // SECOND fix pass (problem 4) — and a single slot SWALLOWS the arms that
  // meet it occupied, which is only safe if the pending timer is certain to
  // do the swallowed arm's job. It is not: a timer that fires a couple of
  // milliseconds before the ref sync sees a stack the committed state has
  // already emptied, re-parks, and arms nothing — the swallowed arm was the
  // last one and the table hangs, which is the very shape problem 1 named.
  // So a swallowed arm is REMEMBERED, and a timer that cannot run the queue
  // hands it on instead of dropping it.
  const queueResumeMissedRef = useRef(false);
  // SECOND fix pass (problem 5) — the run in flight, or null. The first pass
  // claimed "`executeAiActionList` cancels on the way in, so a pending
  // wake-up can never fire into a run already going"; the cancel is at ENTRY
  // ONLY, and a run then awaits `delayFor('action')` a dozen times, during
  // which any resolution re-arms through `resumeAiQueueIfIdle`. A RESUMED
  // run does not remove the entries it was handed until it parks, so that
  // timer could start a second run over the first run's own objects. The
  // token carries the run's generation and the list it owns, so the gate is
  // exactly the hazard and nothing wider: a RESPONSE run's list is in no
  // queue, so a resume racing it takes nothing away from it and is not
  // delayed. Cleared by `parkQueueFor`, the one write a run leaves through.
  const aiRunRef = useRef(null);
  const autoAnswerRef = useRef(null);            // answers a prompt open on an AI seat (set below)
  // 3A — the table's GENERATION: bumped by the dev `load` verb when a
  // scenario replaces the whole board. An AI decision, response or queue
  // that was in flight for the previous board (at Table Speed 'instant' the
  // host match is already mid-turn when the driver loads its scenario)
  // finds the generation moved when its await returns and stops, instead of
  // validating the old board's actions against the new one.
  const tableGenRef = useRef(0);
  // Faceoff 2026-09-16 — DEV only: the `holdAi` verb's hold on seat decisions.
  const holdAiDecisionsRef = useRef(false);
  // Round-3 pods (2026-09-16) — how many times the practice actor has been
  // asked in the SAME response window (seat, turn, step, stack). A response
  // the validator refuses leaves the window as it was, so the actor was asked
  // again and answered the same way — a thousand refusals in one turn from
  // one fixed-target instant. The fourth ask of a window is a pass.
  // EDHREC cluster 111 pod — the window is keyed by the ACTIVE seat too:
  // `turnNumber` counts rounds, so a seat attacked in three other seats'
  // combats of one round was asked in three different declare-blockers
  // windows that shared a key, and its fourth (legitimate) ask passed with a
  // "refused 3 times" line that no refusal had earned.
  // 0.51.0 fix pass — what it counts now is the RESPONSES THAT CAME TO
  // NOTHING in the window (`settleResponseRun`), not the asks: a response
  // that put something on the stack was a play, however often the table
  // comes back round to the same stack.
  const practiceResponseAsksRef = useRef({});
  // 0.51.0 — the AI pass-through's bookkeeping (services/aiTurnSkip.js), all
  // of it keyed by REAL seat so no game-state field is added: `passThrough`
  // — a seat's "done for this turn" record (`passThroughRecord`); `counts`
  // — the windows answered without a model call, per turn and kind, for the
  // capture's GAME OVER summary; `noted` — the last response window counted
  // as sat out, so a window the loop re-reads is counted once.
  // 0.51.0 — and the poker face's: `thinkTimes` — per seat and kind
  // ('turn' | 'response'), the last real decision durations, thinking state
  // up to decision applied (`noteThinkTime`); `faceWaits` — the stop of each
  // poker-face pause in flight, by seat, so undo, a judge rewind and a dev
  // load end it at once (`stopPokerFaces`).
  // 0.51.0 — fix pass 2: `refusals` — per seat, its refused actions in its
  // own view's words, waiting for its next prompt (`noteRefusals`,
  // `takeRefusals`); `refusalLog` — every refusal of this board, relabelled
  // for the real table, for the dev `refusals` verb the pod gate reads;
  // `thinker` — the token of the decision that raised the thinking flag
  // (`raiseThinking` / `lowerThinking`); `health` — model-health
  // announcements held for a neutral moment (`queueAiHealth`).
  const aiSkipRef = useRef({ passThrough: {}, counts: {}, noted: null, thinkTimes: {}, faceWaits: {}, refusals: {}, refusalLog: [], thinker: null, health: [] });
  const tableLoadRequestRef = useRef(0);
  const scheduleStackResolution = React.useCallback((options, delay = 0, shouldResolve = () => true) => {
    const generation = tableGenRef.current;
    setTimeout(() => {
      if (tableGenRef.current === generation && shouldResolve()) resolveTopStackItemRef.current?.(options);
    }, delay);
  }, []);
  // 0.8.0 S4 — one transcript per AI seat, keyed by seat id; a pod's extra
  // seats get their keys lazily (§0.4 M13). The reply latch likewise.
  const seatChatRef = useRef({ player: [], ai: [] });
  const lastTableTalkTurnRef = useRef({ player: -1, ai: -1 });
  // 5A (§10.4) — the table-wide caps' record (`talkAllowance`), the dev
  // audit, the seat whose play or attack was most recent (the `@Table`
  // fallback and the "hurt" rung), and the seat the last play HURT.
  const talkRecordRef = useRef(emptyTalkRecord());
  const greetingTimersRef = useRef([]);
  const chatAuditRef = useRef(emptyChatAudit());
  const lastPlaySeatRef = useRef(null);
  const hurtSeatRef = useRef({ turn: -1, seat: null });
  // 5A (§0.4 P3) — the entry ordinal at the moment the human last held
  // priority: a permanent that entered after it is "new" to the human.
  const humanPriorityOrdinalRef = useRef(null);
  // 5A (§10.7) — EVERY fixed AI delay in this file. `involvesHuman` is decided
  // at the call site (the header of this file says how); the human's chosen
  // speed and the table's size are read here, at fire time.
  // Fix round 2 (verifier problem 2) — the size is the table AS SEATED, the
  // same rule the conversation keys on (`isPodTable`, §13.3 rule 11): a
  // four-seat pod worn down to two live seats is still a pod, and its
  // AI-to-AI transitions keep the pod default 'brisk' rather than falling to
  // the human's 'normal' the moment the third seat leaves. The option is
  // named for the live count (pacing.js) because at a table that never
  // shrinks the two are the same number; a duel (seated two) is unchanged.
  const delayFor = (kind, involvesHuman = true) => pacedDelay(kind, {
    speed: tableSpeedRef.current,
    involvesHuman,
    liveSeats: seatsOf(gameStateRef.current || gameState).length
  });
  const humanAtTable = (s = gameStateRef.current || gameState) => !!humanSeat(s);
  const liveFor = (seat) => viewFor(gameStateRef.current || gameState, seat);
  const promptViewOf = (view, seat) => (seat === 'ai' || !view
    ? view
    : { ...view, logHistory: (view.logHistory || []).map(line => swapLogLine(line, seat, 'ai')) });
  const personaFor = (seat) => seatPersonaId(gameStateRef.current || gameState, seat) || aiPersonality;
  // 4A — how a seat is NAMED to the person at the table: "you" for the chair
  // the camera sits at, the persona's short name for everyone else. One
  // helper, so the combat HUD, the block refusal and the standings all say
  // the same thing; and it asks `seatIsHuman`, not "is the id 'player'", so
  // the 0.8.0 harness (an AI in the human's chair) reads as a persona.
  // Wave-4 fix pass (architecture rule 11) — the state-taking form, so a
  // handler naming a seat from INSIDE a `setGameState` updater reads `prev`
  // rather than `gameStateRef.current`, which lags a `setGameState` made in
  // the same tick. 5A — every RENDER-time read takes the rendered state too
  // (the ref lags a commit, so the first render after a scenario load named
  // a pod seat by the previous board); the ref-reading convenience is gone.
  const seatShortIn = (state, seat) => (seatIsHuman(state, seat)
    ? 'you' : getOpponent(seatPersonaId(state, seat) || aiPersonality).short);
  const seatPossessiveIn = (state, seat) => (seatIsHuman(state, seat)
    ? 'Your' : `${getOpponent(seatPersonaId(state, seat) || aiPersonality).short}'s`);
  // Review of the play report 2026-10-27 fix — engine reasons name seats by
  // label ("AI3 attacks you…", "AI2 has not declared blockers yet", "AI's
  // Lavinia…"), the log's vocabulary; on the human's screen (a toast, the
  // ribbon's stop pill) the AI seats are named as the bar names them, by
  // persona. Only the AI labels, and only for those two surfaces: a general
  // notice can quote a control ("AI Declare Blockers") and stays as written.
  const withSeatNames = (state, text) => String(text || '').replace(/\bAI[23]?\b/g, (label) => {
    const seat = label.toLowerCase();
    return seatsOf(state).includes(seat) && !seatIsHuman(state, seat) ? seatShortIn(state, seat) : label;
  });
  // The write: the updater runs on the seat's view and the result is
  // transposed back, its new log lines relabelled (`chairUpdate`, chair 'ai').
  const setSeatState = (seat, updater) => {
    if (seat === 'ai') return setGameState(updater);
    setGameState(prev => chairUpdate(prev, seat, 'ai', updater));
  };
  // 3A (§8.5, §0.4 P6) — how a NON-ACTIVE AI seat's response window is
  // answered: 'llm' asks the model (the two-seat default — today's game);
  // 'practice-for-responses' lets the practice actor answer on the view, so
  // a pod costs one model call per decision cycle and the human's own turn
  // uses heuristic responses unless a seat has its own model choice. Explicit
  // response settings still win (`responsePolicyFor`).
  // 0.51.0 — the model default is 'llm-relevant' now: the model only in the
  // windows that concern the seat, the practice actor in the rest.
  const responsePolicyOf = (s, seat) => responsePolicyFor(s || gameStateRef.current || gameState, stopSettings, {
    seatModel: !!getSeatAiOverrides()[seat] && getAiConfig(seat)?.provider !== 'practice'
  });
  // 3A — model calls per turn, for the perf mirror (`__chuckle.perf.
  // llmCallsByTurn` / `llmCallsByKind` / `llmCallsBySeat`, dev) and the debug
  // capture's session summary at GAME OVER. Counted at EVERY call site in
  // this file, at request time (a call that fails is still a call): the
  // actor (`queryGeminiAi`), the response (`queryAiResponse`), the enactor
  // (`queryAiEnactor`) and the chat (`queryAiChat`, three sites) — the four
  // kinds 6B's per-turn ceiling is stated in (1 actor + 1 enactor +
  // 1 response + 1 chat, §8.5). The practice actor is free.
  const llmCallsRef = useRef({});
  const llmCallsByKindRef = useRef({});
  const noteLlmCall = (seat, kind) => {
    if (getAiConfig(kind === 'enactor' ? null : seat)?.provider === 'practice') return;
    const turn = String((gameStateRef.current || gameState)?.turnNumber ?? 0);
    const calls = llmCallsRef.current;
    calls[turn] = (calls[turn] || 0) + 1;
    const byKind = llmCallsByKindRef.current;
    byKind[turn] = { ...(byKind[turn] || {}), [kind]: ((byKind[turn] || {})[kind] || 0) + 1 };
    if (import.meta.env.DEV && window.__chuckle?.perf) {
      const perf = window.__chuckle.perf;
      perf.llmCallsByTurn = { ...(perf.llmCallsByTurn || {}), [turn]: calls[turn] };
      perf.llmCallsByKind = { ...(perf.llmCallsByKind || {}), [turn]: { ...byKind[turn] } };
      perf.llmCallsBySeat = { ...(perf.llmCallsBySeat || {}), [seat]: ((perf.llmCallsBySeat || {})[seat] || 0) + 1 };
    }
  };
  // 0.51.0 — and the decision windows answered WITHOUT one (the kinds are
  // listed in `ensurePerf`): into the capture as an `ai-skip` entry, into the
  // per-turn tally the GAME OVER summary carries beside the model calls, and
  // into the dev perf mirror by kind and by seat. Outside every updater.
  const noteAiSkip = (seat, kind, detail = {}) => {
    const turn = String((gameStateRef.current || gameState)?.turnNumber ?? 0);
    const counts = aiSkipRef.current.counts;
    counts[turn] = { ...(counts[turn] || {}), [kind]: ((counts[turn] || {})[kind] || 0) + 1 };
    record('ai-skip', { seat, skip: kind, ...detail });   // `kind` is the entry's own key
    if (import.meta.env.DEV) {
      const perf = ensurePerf();
      perf.aiSkipsByKind = { ...perf.aiSkipsByKind, [kind]: (perf.aiSkipsByKind[kind] || 0) + 1 };
      const bySeat = perf.aiSkipsBySeat[seat] || {};
      perf.aiSkipsBySeat = { ...perf.aiSkipsBySeat, [seat]: { ...bySeat, [kind]: (bySeat[kind] || 0) + 1 } };
    }
  };
  // 0.51.0 — the seat said `{"type": "PASS_PHASE", "until": "endOfTurn"}`
  // (from its own turn, or with a response): it sits out the rest of this
  // turn. The record reads the REAL state and seat (`passThroughRecord`).
  // 0.51.0 fix pass — `at`, a record taken when the seat DECIDED
  // (`triggerAiDecision` stamps it on the list's pass-through): the
  // PASS_PHASE runs only after the list's casts resolve, and a hand read
  // then already holds the cards a Divination in that same list drew — which
  // the seat chose to sit out without seeing, and which must re-arm it.
  const notePassThrough = (seat, from, at = null) => {
    const real = gameStateRef.current || gameState;
    const record_ = Array.isArray(at?.handIds) ? at : passThroughRecord(real, seat, tableGenRef.current);
    aiSkipRef.current.passThrough = { ...aiSkipRef.current.passThrough, [seat]: record_ };
    record('ai-skip', { seat, skip: 'passThroughSet', from, step: real?.currentPhase ?? null });
  };
  // 0.51.0 — may the seat's own-turn decision be answered without a model?
  // A pass-through it chose this turn that still stands; else an idle window
  // (`idleWindowSkip` on its view). A 'gap' — the predicate idle, the
  // practice actor acting — is recorded and asked as before.
  const aiDecisionSkipOf = (view, seat) => {
    // 0.51.0 fix pass — its declaration is MADE: the declare attackers step
    // is an ordinary priority round now (CR 508.2), and priority can come
    // back to the attacker after a response resolves. It has nothing left to
    // decide there (a second DECLARE_ATTACK is refused), so it passes.
    if (normalizeStep(view?.currentPhase) === 'declareAttackers' && view?.attackersDeclared) {
      return { kind: 'idle', reason: 'attackers already declared' };
    }
    const standing = aiSkipRef.current.passThrough[seat];
    if (standing) {
      const real = gameStateRef.current || gameState;
      if (passThroughHonoured(standing, real, seat, tableGenRef.current)) {
        return { kind: 'passThrough', reason: 'done for this turn' };
      }
      // Not honoured — a later turn, a new board, or a card the seat did not
      // hold has reached its hand: the seat decides again for the REST of
      // the turn (it can sit out anew), not only while that card is in hand
      // — a land it draws and plays must not hand its next decision back to
      // a record made before it saw the land.
      const rest = { ...aiSkipRef.current.passThrough };
      delete rest[seat];
      aiSkipRef.current.passThrough = rest;
      const why = standing.gen !== tableGenRef.current ? 'a new board'
        : standing.turnKey !== turnKeyOf(real) ? 'a later turn' : 'a new card in hand';
      record('ai-skip', { seat, skip: 'passThroughCleared', step: real?.currentPhase ?? null, reason: why });
    }
    const skip = idleWindowSkip(view);
    if (skip?.kind === 'gap') {
      noteAiSkip(seat, 'gap', { step: view?.currentPhase ?? null, practice: skip.practice });
      return null;
    }
    return skip;
  };

  // 0.51.0 — THE POKER FACE (services/aiTurnSkip.js): a window answered
  // without the seat's model looks like one its model answered. On by
  // default; the Settings & Judge panel's row (`PokerFaceSetting`) and the
  // dev `pokerFace` verb write it (pokerFaceStore.js), and it is read where
  // it is used, so a toggle holds from the next window on. The TIMING half
  // needs someone to bluff: with no human seated (an AI-vs-AI table, or the
  // human has left the game) nobody watches the pauses — no seat's prompt
  // carries timing — so the table keeps its own pace. The log half
  // (`passLineDue`) always holds.
  const pokerFaceTiming = (s = gameStateRef.current || gameState) => humanAtTable(s) && readPokerFace();
  // A seat whose decisions a model makes (the practice actor's are free and immediate).
  const seatHasModel = (seat) => getAiConfig(seat)?.provider !== 'practice';
  // A REAL decision of `kind` took `ms`, thinking state up to decision applied.
  const noteThinkTime = (seat, kind, ms) => {
    const bySeat = aiSkipRef.current.thinkTimes[seat] || {};
    aiSkipRef.current.thinkTimes = { ...aiSkipRef.current.thinkTimes, [seat]: { ...bySeat, [kind]: withThinkTime(bySeat[kind], ms) } };
    // 0.51.0 — remembered across matches too, for the next match's first pauses.
    if (seatHasModel(seat)) writeLatencyBank(localStorage, modelKeyOf(seat), ms);
  };
  // How long a skipped window of `kind` holds the thinking state for `seat`:
  // one of its own real durations, else what its real path would wait.
  // 0.51.0 — fix pass 2: what its real path waits with the thinking state up
  // beyond the model (`realWait`: the own-turn stagger; a response's
  // pre-delay is waited before the flag, by the loop, for both paths alike),
  // plus a latency drawn from the real ones — the seat's own kind, else its
  // other kind, else the seats running the same model (`pokerFaceHistory`),
  // else a model's guess. Recorded latencies exclude those fixed beats
  // (`noteThinkTime`'s callers), so the fake holds exactly what a real ask's
  // thinking state holds, and the two kinds pool.
  const modelKeyOf = (seat) => { const c = getAiConfig(seat) || {}; return `${c.provider || ''}|${c.model || ''}|${c.baseUrl || ''}`; };
  const modelPeersOf = (seat) => {
    const key = modelKeyOf(seat);
    return Object.keys(aiSkipRef.current.thinkTimes || {}).filter(s => s !== seat && modelKeyOf(s) === key);
  };
  // 0.51.0 — before any real decision this match, the model's remembered
  // latencies (`readLatencyBank`), and only then a guess.
  const pokerFaceMs = (seat, kind, { model = seatHasModel(seat), realWait = 0 } = {}) => {
    const seen = pokerFaceHistory(aiSkipRef.current.thinkTimes, seat, kind, modelPeersOf(seat));
    const history = seen.length || !model ? seen : readLatencyBank(localStorage, modelKeyOf(seat));
    return Math.max(0, realWait) + pokerFaceDelay(history, pokerFaceFallback({ model }));
  };
  // 0.51.0 — fix pass 2: THE THINKING FLAG HAS AN OWNER. Every decision that
  // raises it (a response run, a poker-face pause, an own-turn decision)
  // holds the token `raiseThinking` returns, and its stand-down lowers the
  // flag only while that token is still the current one. A pause that ended
  // after its window moved used to clear a flag another decision had raised
  // since, and the phase automation then started a second decision for the
  // same seat. A run (`executeAiActionList`) takes the flag over from the
  // decision that handed it its list, so it drops the token as it starts.
  const raiseThinking = (seat) => {
    const token = { seat };
    aiSkipRef.current.thinker = token;
    setThinkingSeat(seat);
    setIsAiThinking(true);
    return token;
  };
  const lowerThinking = (token) => {
    if (aiSkipRef.current.thinker !== token) return false;
    aiSkipRef.current.thinker = null;
    setIsAiThinking(false);
    return true;
  };
  // 0.51.0 — fix pass 2: A REFUSAL IS PRIVATE. The lines the validator and
  // the executor write when they refuse an AI seat's action (in the seat's
  // VIEW vocabulary, `AI` being itself) never reach the public log: they
  // named cards from its hidden hand, and only appeared in windows its model
  // had been asked in. They are kept for that seat's next prompt alone (the
  // last five; `takeRefusals` hands them over once), recorded in the debug
  // capture as `validator` entries relabelled for the real table, and kept
  // for the board in `refusalLog` (the dev `refusals` verb). Outside every
  // updater.
  const noteRefusals = (seat, lines) => {
    const fresh = (lines || []).map(l => String(l || '')).filter(Boolean);
    if (fresh.length === 0) return;
    const bySeat = aiSkipRef.current.refusals || {};
    aiSkipRef.current.refusals = { ...bySeat, [seat]: [...(bySeat[seat] || []), ...fresh].slice(-5) };
    const real = fresh.map(line => (seat === 'ai' ? line : swapLogLine(line, seat, 'ai')));
    aiSkipRef.current.refusalLog = [...(aiSkipRef.current.refusalLog || []), ...real].slice(-400);
    real.forEach(line => record('validator', { seat, line }));
  };
  const takeRefusals = (seat) => {
    const mine = (aiSkipRef.current.refusals || {})[seat] || [];
    if (mine.length > 0) {
      const rest = { ...aiSkipRef.current.refusals };
      delete rest[seat];
      aiSkipRef.current.refusals = rest;
    }
    return mine;
  };
  // 0.51.0 — fix pass 2: a model-health transition (a seat's provider
  // failing, or answering again) is learnt only inside a REAL ask, so
  // announcing it there marked the window as one the seat was asked in — on
  // another seat's turn, that it held an answer. It is held instead and
  // announced at the next turn change (`flushAiHealth`, from the phase
  // automation), when every seat's windows have closed alike.
  const queueAiHealth = (failure) => {
    if (!failure?.announce) return;
    aiSkipRef.current.health = [...(aiSkipRef.current.health || []), { failure, turn: turnKeyOf(gameStateRef.current || gameState) }];
  };
  const flushAiHealth = (s) => {
    const held = aiSkipRef.current.health || [];
    if (held.length === 0) return;
    const now = turnKeyOf(s);
    const due = held.filter(h => h.turn !== now);
    if (due.length === 0) return;
    aiSkipRef.current.health = held.filter(h => h.turn === now);
    due.forEach(h => announceAiHealth(h.failure));
  };
  // The pause: resolves true once `ms` has passed on the same board, in the
  // same window (`windowOf` the state, taken now and again at the end), with
  // no prompt open and the game not over; false when it was cut short (undo,
  // the judge's rewind, a dev load — `stopPokerFaces`) or the window moved.
  // On false the caller stands down — its flags cleared, nothing applied —
  // and the loop or the phase automation reads the table afresh, so a pause
  // can never hold the table: it is the thinking flag every decision raises,
  // and it always comes down.
  const pokerFaceWait = (seat, ms, windowOf) => new Promise(resolve => {
    const gen = tableGenRef.current;
    const key = windowOf(gameStateRef.current || gameState);
    let timer = null;
    const stop = (ok) => {
      clearTimeout(timer);
      if (aiSkipRef.current.faceWaits[seat] === stop) {
        const rest = { ...aiSkipRef.current.faceWaits };
        delete rest[seat];
        aiSkipRef.current.faceWaits = rest;
      }
      resolve(ok);
    };
    timer = setTimeout(() => {
      const now = gameStateRef.current;
      stop(tableGenRef.current === gen && !!now && !now.gameOver && !pendingDecisionOf(now) && windowOf(now) === key);
    }, ms);
    aiSkipRef.current.faceWaits = { ...aiSkipRef.current.faceWaits, [seat]: stop };
  });
  const stopPokerFaces = () => {
    Object.values(aiSkipRef.current.faceWaits || {}).forEach(stop => stop(false));
    aiSkipRef.current.faceWaits = {};
  };
  // 0.51.0 — LOG PARITY: does this AI seat's pass write "X passes
  // priority."? In every window its model could be asked in
  // (`aiHasResponseWindow`) while it publicly could act — asked or not — so
  // the log never tells a seat holding an answer from one holding none. A
  // window it visibly cannot act in, or one no model is ever asked in, stays
  // silent as before. `s` is the state the pass was decided on.
  // 0.51.0 — fix pass 2: the window as the TABLE sees it
  // (`publicResponseWindow`): on its own declare blockers step the seat's
  // window used to open only when its hidden hand held a ninjutsu it could
  // activate, so the line (and the pause keyed on this) said it had one.
  const passLineDue = (s, seat) => seatIsAi(s, seat) && publicResponseWindow(viewFor(s, seat)) && publiclyCouldAct(s, seat);

  // Initialize game on mount — either fresh from setupData, or resumed from
  // a saved match (0.4.1 X2). App.jsx passes exactly one of the two.
  useEffect(() => {
    if (initialGameState) {
      setGameState(initialGameState);
      recordDecks(initialGameState);
      if (tauntsEnabledRef.current) {
        setChatHistory([{
          role: 'ai',
          text: 'Back where we left off. Take a moment to read the board.'
        }]);
      }
      return;
    }
    if (setupData) {
      // Four-seat series 3A (§0.4 M3) — a pod rides the NEW `setupData.pod`
      // key (3F's programmatic entry, 5B's seat cards): `initializeGameFromSeats`
      // seats it in turn order. `setupData.seats` stays the 0.8.0 OBJECT the
      // two-seat setup and the greeting below read.
      const initial = setupData.pod
        ? initializeGameFromSeats({ pod: setupData.pod, opponentId: setupData.opponentId })
        : initializeGame(
          setupData.playerDeck,
          setupData.aiDeck,
          setupData.playerCommander,
          setupData.aiCommander,
          { startingLife: setupData.startingLife, opponentId: setupData.opponentId, seats: setupData.seats, commanders: {player:setupData.playerCommanders, ai:setupData.aiCommanders} }
        );
      setGameState(initial);
      // Decks recorded once at game start; `summarizeState` never carries the
      // library, so without this a capture cannot say what was in the deck.
      recordDecks(initial);

      // The opponent opens the table talk in character — the only place
      // anything they say appears now that the strategist panel is gone.
      if (tauntsEnabledRef.current) {
        if (setupData.pod) {
          // 5A (§10.4 item 5) — a POD greets in TURN ORDER, one chat beat
          // apart (the `chatReply` beat: 1.5 s at 'normal', brisk ×0.35,
          // exactly 0 at 'instant' — the one kind with no measured floor).
          // Each line is posted once even under StrictMode's double mount:
          // the first replaces, the rest append only if absent, and the
          // timers are cleared by the cleanup below.
          //
          // Fix round 1 (verifier 1, problem 3) — and the AUDIT is reset
          // and deduped the same way. It used to be appended to
          // unconditionally while `setChatHistory` deduped, so StrictMode's
          // second run recorded every greeting twice (eight entries for four
          // seats, `turns['1']` reading 5/6/5/5) and any cap assertion built
          // on turn 1 was wrong. A new table is a new audit — reset IN PLACE
          // (`window.__chuckle.chatAudit` is the same object) — and a
          // greeting already in the chain is not recorded again.
          const order = seatsOf(initial).filter(seat => seatIsAi(initial, seat));
          const gap = pacedDelay('chatReply', { speed: tableSpeedRef.current, involvesHuman: true, liveSeats: order.length });
          Object.assign(chatAuditRef.current, emptyChatAudit());
          const post = (seat) => {
            const p = getOpponent(seatPersonaId(initial, seat) || setupData.opponentId);
            const entry = { seat, role: chatRoleOf(seat), speaker: p.short, to: null, turn: 1, kind: 'greeting', text: p.greeting };
            setChatHistory(prev => (prev.some(m => m.kind === 'greeting' && m.seat === seat) ? prev : [...prev, entry]));
            const audit = chatAuditRef.current;
            if (audit.chain.some(e => e.kind === 'greeting' && e.seat === seat)) return;
            audit.turns['1'] = { ...(audit.turns['1'] || {}), [seat]: ((audit.turns['1'] || {})[seat] || 0) + 1 };
            const kinds = audit.kinds['1'] = audit.kinds['1'] || {};
            kinds[seat] = { ...(kinds[seat] || {}), greeting: ((kinds[seat] || {}).greeting || 0) + 1 };
            audit.chain.push({ turn: 1, seat, kind: 'greeting', to: null, text: p.greeting.slice(0, 120), at: Date.now() });
          };
          setChatHistory([]);
          order.forEach((seat, i) => {
            if (i === 0 || gap <= 0) post(seat);
            else greetingTimersRef.current.push(setTimeout(() => post(seat), gap * i));
          });
        } else {
          const lines = [{ role: 'ai', text: getOpponent(setupData.opponentId).greeting }];
          // 0.8.0 S4 — an AI in the player's seat greets too, in its own voice.
          // 3A — and so does every other AI seat of a pod, in turn order after
          // the host `ai` seat (whose line is today's first line).
          seatsOf(initial).filter(seat => seat !== 'ai' && seatIsAi(initial, seat)).forEach(seat => {
            const p = getOpponent(seatPersonaId(initial, seat) || setupData.opponentId);
            lines.push({ role: seat === 'player' ? 'player' : 'ai', speaker: p.short, text: p.greeting });
          });
          setChatHistory(lines);
        }
      }
    }
    return () => {
      greetingTimersRef.current.forEach(clearTimeout);
      greetingTimersRef.current = [];
    };
  }, [setupData, initialGameState]);

  // Save/resume (0.4.1 X1). Autosave is continuous and silent — the whole
  // complaint this closes is "closing the app loses the match," so there is
  // no "remember to save" step. It only fires at a point where nothing is
  // mid-decision: none of the transient prompt/modal states below live in
  // `gameState`, so resuming while one was open would just drop it, and a
  // half-drained `aiActionQueue` means the queue — not `gameState` alone —
  // is what's currently driving the turn forward (see docs/milestones/save-resume-041.md).
  // Debounced so a burst of committed mutations (e.g. the untap step, or the
  // AI's queue draining) doesn't write on every single one.
  // 4A (§0.4 M20) — the prompts this used to spell out are
  // `COMPONENT_PROMPTS`, the one list `pendingDecisionOf` and
  // `closePromptsFor` read too; the predicate is the same one, prompt for
  // prompt. Component-local choices block saving unless commander recovery can be rebuilt
  // from its current zone. Verified engine-owned
  // requests can now resume from their saved continuations. The wave-4 fix pass moved the last six — the
  // cast-time choices — into the list as well: they are the human chair's
  // modals like the rest, and one left open by a seat that has LEFT the game
  // would stop this autosave for the remainder of the pod. What is still
  // spelled out here is not a prompt at all: a judge panel, a token tool and
  // two in-flight flags, none of which a departure closes.
  const isSafeToSave = Boolean(gameState) && !gameState.gameOver
    && !isAiThinking && !isAiExecuting && aiActionQueue.length === 0
    && !anyComponentPrompt(blocksSaving) && !isJudgeModalOpen
    // The shared eligibility helper checks every registered request slot.
    // New or unverified continuations keep the earlier save until they finish.
    && canRestorePendingRequests(gameState)
    && !activeBlockingCreatureId && !isResolvingSpell && !tokenCreatorOpen;

  useEffect(() => {
    if (!isSafeToSave) return;
    const timer = setTimeout(() => { saveMatch(gameState); }, 500);
    return () => clearTimeout(timer);
  }, [gameState, isSafeToSave]);

  // A finished match has nothing to resume into.
  useEffect(() => {
    if (!gameState?.gameOver) return;
    clearMatch();
    // 3A — the model-call count per turn, into the capture's session summary.
    // 0.51.0 — and the windows answered without one, beside them.
    if (Object.keys(llmCallsRef.current).length > 0 || Object.keys(aiSkipRef.current.counts).length > 0) {
      record('session', { message: 'llm calls by turn', llmCallsByTurn: { ...llmCallsRef.current }, llmCallsByKind: { ...llmCallsByKindRef.current }, aiSkipsByTurn: { ...aiSkipRef.current.counts } });
    }
  }, [gameState?.gameOver]);

  useEffect(() => {
    if (!gameState || gameState.mulliganPhase || gameState.gameOver || pendingDecisionOf(gameState)) return;
    setGameState(prev => finishBlockDeclarations(beginPhaseTriggers(prev, { tokensData }), { tokensData }));
  }, [gameState, tokensData]); // eslint-disable-line react-hooks/exhaustive-deps

  // 0.51.0 — would the live HUMAN seat be stopped in this step once priority
  // reaches it? Every timer that ENDS a step asks this first (engine/stops.js
  // `stepStopPending`): the passive upkeep/draw walk and an AI seat's
  // end-step walk below used to advance on their own clock, so a stop the
  // priority loop announced was walked over a beat later — the 0.50 opponent
  // end-step stop lasted one second (50 ms at 'instant'), and an upkeep stop
  // could not exist at all. Holding the timer is always safe: the priority
  // round ends the step through `passPriorityFor`'s ADVANCE_STEP. AUTO only
  // (FULL keeps its walk — the headless drivers rely on it); null human seat
  // (an AI in the chair, the scenario drives) never holds.
  const humanStepStopPending = (s) => {
    const human = humanSeat(s);
    return !!human && stepStopPending(s, human, stopSettings);
  };
  // EDHREC cluster 554 — and an AI seat's own upkeep while it holds priority
  // there in its PUBLIC window (`passLineDue`: its deck holds a forecast
  // card and it publicly could act), whatever its hand holds — so the hold,
  // the pause and the pass line say nothing about the hand. The priority
  // loop asks it only when it holds a forecast it can use
  // (`aiHasResponseWindow`), and the priority round ends the step.
  const aiStepWindowPending = (s) => {
    const holder = s?.priorityPlayer;
    if (!holder || s.activePlayer !== holder || (s.stack || []).length || normalizeStep(s.currentPhase) !== 'upkeep') return false;
    return passLineDue(s, holder);
  };
  // …and a held walk says so in the capture and the dev trace, in the
  // priority loop's vocabulary, so a held step never reads as a hang.
  const noteWalkHeld = (s) => {
    const at = `${s.currentPhase}/${s.priorityPlayer}/${s.passedInSuccession || 0}`;
    const why = 'step walk held — player stop pending';
    record('priority', { at, decision: why, stack: 0 });
    if (!import.meta.env.DEV) return;
    (window.__chuckleTrace = window.__chuckleTrace || []).push(`${at} ${why}`);
    if (window.__chuckleTrace.length > 60) window.__chuckleTrace.shift();
  };

  // Effect to automate passive phases and trigger AI decisions based on phase/active player
  useEffect(() => {
    // 0.51.0 — fix pass 2: a model-health announcement held from a real ask
    // (`queueAiHealth`) is made once the turn has changed — the one moment
    // that says nothing about which window any seat was asked in.
    if (gameState && !gameState.mulliganPhase) flushAiHealth(gameState);
    if (!gameState || gameState.isSearchingLibrary || gameState.isBrainstorming || gameState.mulliganPhase || pendingDecisionOf(gameState)) return;

    const { currentPhase } = gameState;
    
    // Define passive phases that should auto-progress
    const passivePhases = ['untap', 'upkeep', 'draw'];

    // 0.4.0 W1 note: the self-advancing combat steps are handled by their own
    // effect below rather than here, because they must also wake when the
    // stack drains and this effect deliberately does not depend on the stack.
    // They fall through harmlessly — no combat step is a passive phase.

    if (passivePhases.includes(currentPhase)) {
      // 0.51.0 — a human stop in this upkeep or draw step holds the walk;
      // the priority round ends the step instead (see humanStepStopPending).
      if (humanStepStopPending(gameState)) { noteWalkHeld(gameState); return; }
      // EDHREC cluster 554 — …and an AI seat's own upkeep while it is asked about a forecast.
      if (aiStepWindowPending(gameState)) { noteWalkHeld(gameState); return; }
      // Auto-progress passive phases after a small visual delay so the player can see it tick
      // 3A (rule 11) — the advance is armed for THIS step and applied only
      // to it (`stepStillArmed`): a pass round that has already moved the
      // game on when the timer fires — at three or more seats a round of
      // passes is longer than the step beat — is not advanced a second
      // time. It was a plain snapshot before, which walked a pod past its
      // main phase.
      const armed = stepArmedOn(gameState);
      const timer = setTimeout(() => {
        if (isAiThinkingRef.current || isAiExecutingRef.current) return;
        // 0.4.4 A1 — an upkeep trigger has to be allowed to RESOLVE in its own
        // step. Without this guard the latch lets the very next tick walk
        // straight past it: the trigger fires, goes on the stack, and the step
        // ends a moment later anyway, which from the table looks almost the
        // same as never firing. The priority loop already declines to advance
        // on a non-empty stack (it resolves instead), so this makes the two
        // paths agree rather than adding a rule to one of them.
        const live = gameStateRef.current || gameState;
        if ((live?.stack || []).length > 0) return;
        if (humanStepStopPending(live)) return;
        if (aiStepWindowPending(live)) return;
        setGameState(prev => (stepStillArmed(prev, armed) ? advanceStepFrom(prev) : prev));
      }, delayFor('step', transitionInvolvesHuman(gameState)));
      return () => clearTimeout(timer);
    }

    // 0.8.0 S2 / 3A — which AI, if any, owns this turn's playable windows:
    // the ACTIVE seat when an AI sits there and it is still in the game (a
    // seat that left mid-turn stays named as `activePlayer` for the
    // positional stamps — CR 800.4 — but owes nothing, and the loop hands
    // its windows to the next live seat: `turnSeatOf`). The conditions below
    // are read through that seat's VIEW (engine/mirror.js), so the queue,
    // the model and the validator all keep thinking as "ai" whichever chair
    // they are deciding for.
    const turnSeat = turnSeatOf(gameState);

    if (currentPhase === 'end' && turnSeat) {
      // 0.51.0 — the human's opponents' End stop holds this walk. It used to
      // close that stop a second after the loop announced it, with no pass
      // from the human in between (a reported capture: «player stops: stop
      // set for end», then «AI2 begins cleanup» 1025 ms later).
      if (humanStepStopPending(gameState)) { noteWalkHeld(gameState); return; }
      // Auto-progress an AI seat's end phase to pass the turn along — armed
      // for this end step, applied only to it (rule 11, as above).
      const armed = stepArmedOn(gameState);
      const timer = setTimeout(() => {
        if (isAiThinkingRef.current || isAiExecutingRef.current) return;
        if (humanStepStopPending(gameStateRef.current || gameState)) return;

        setGameState(prev => (stepStillArmed(prev, armed) ? advanceStepFrom(prev) : prev));
      }, delayFor('endStep', transitionInvolvesHuman(gameState)));
      return () => clearTimeout(timer);
    }

    const seatState = turnSeat ? viewFor(gameState, turnSeat) : gameState;
    if (turnSeat) {
      // Trigger AI decision for active playable phases. While AI attackers
      // are pending (waiting for the player to block + resolve), hold off.
      // 0.4.0 W1: the AI's combat decision belongs to the declare-attackers
      // step. `combat` normalizes to it, so a legacy state still lands here.
      const playablePhases = ['main1', 'declareAttackers', 'main2'];
      const awaitingBlockers = isCombatStep(currentPhase) &&
        (seatState.aiBattlefield || []).some(c => c.attacking);
      // 0.4.0: and only in a window the AI actually holds — priority ITS, and
      // nothing on the stack. This is the same condition the priority loop
      // defers on (engine/stops.js `hasTurnBasedAction`), which is the point:
      // the queue must own exactly the windows the loop hands it and no
      // others. Without this the queue ending in PASS_PHASE immediately
      // re-armed this effect — same step, queue empty, not executing — and
      // asked the model for a second decision in a window the AI had just
      // given up. In the reported hang that second answer arrived seven
      // seconds later, two steps downstream, and the queue executed it there:
      // a main-phase Lightning Greaves cast in the declare-attackers step.
      // A decision is stale by the time it lands, so don't ask for one in a
      // window where the answer could not be legal anyway.
      if (playablePhases.includes(normalizeStep(currentPhase)) && !awaitingBlockers &&
          seatState.priorityPlayer === 'ai' && (seatState.stack || []).length === 0 &&
          !isAiThinkingRef.current && !isAiExecutingRef.current && aiActionQueueRef.current?.length === 0 &&
          !holdAiDecisionsRef.current) {
        // 0.3.0 R3: equipping is no longer a free side-effect here. Equip is
        // an ordinary ACTIVATE_ABILITY the AI must choose and pay for, so it
        // goes through the decision loop with every other ability.
        triggerAiDecision(seatState, { seat: turnSeat });
      }
    }
  }, [gameState?.currentPhase, gameState?.upkeepOrdinal, gameState?.activePlayer, gameState?.priorityPlayer, gameState?.stack, isAiThinking, isAiExecuting, aiActionQueue.length, gameState?.isSearchingLibrary, gameState?.isBrainstorming, gameState?.mulliganPhase, gameState?.aiBattlefield, gameState?.playerBattlefield, gameState?.seats, gameState?.pendingResolutionChoice, gameState?.pendingDiscardRequest, gameState?.pendingLookRequest, gameState?.pendingKeepSacrifice, gameState?.pendingCardPick, stopSettings]); // eslint-disable-line react-hooks/exhaustive-deps
  // EDHREC cluster 542 — `upkeepOrdinal` is among the dependencies for an
  // additional upkeep step (Paradox Haze): the step's name does not change
  // as it begins, and its walk must still be armed.
  // EDHREC cluster 535 — `pendingResolutionChoice` is among the dependencies
  // above for the untap step's own question ("You may choose not to untap
  // …"): answered "keep it tapped", nothing else on the board changes, and
  // the step must still move on.

  // 0.4.0 W1: combat steps with no decision in them tick past on their own —
  // begin-combat and end-of-combat always, declare-blockers and combat-damage
  // whenever nothing is attacking. Otherwise the player pays four extra
  // clicks per turn to cross an empty combat, and — the real bug, found by
  // driving a game rather than by the suite — **the AI's own turn hangs at
  // declare-blockers**, because declare-attackers is the only combat step it
  // ever acts in and nothing else was moving the game along.
  //
  // This is a SEPARATE effect from the phase automation above on purpose: it
  // has to wake when the stack drains, and that effect deliberately does not
  // depend on the stack. A combat-damage trigger must finish resolving before
  // we leave combat, or it lands in main2 and reads as noise.
  const anyAttackers = (state) => allOf(state, 'Battlefield').some(c => c.attacking);

  // 0.7.20 ZC — a step the player is STOPPED in is not empty ceremony. The
  // beginning of combat stop (a Vehicle to crew, a land to animate, or the
  // setting itself) was announced by the priority loop and then walked over
  // by this timer 350ms later, in a driven game: the trace read «player
  // stops: "Demonic Junker" can be crewed» followed by «entering
  // DECLAREATTACKERS». Same answer the loop reads, asked here too, and
  // re-asked against live state inside the timer.
  // 3A — "the player" is the live HUMAN seat (`humanSeat`: null when an AI
  // plays the chair, or once the human has left the game), so the stops
  // never park the table on a chair nobody sits in.
  // Play report 2026-10-27 — and Undo's one-shot hold is a stop like any
  // other (`undoHoldStands`), the same answer the priority loop reads.
  const playerStoppedIn = (s) => {
    const human = humanSeat(s);
    return !!human && s?.priorityPlayer === human && !passUntilEmpty && (undoHoldStands(s) || shouldStop(s, human, stopSettings).stop);
  };

  useEffect(() => {
    if (!gameState || gameState.gameOver || gameState.mulliganPhase) return;
    if (gameState.isSearchingLibrary || gameState.isBrainstorming || pendingDecisionOf(gameState)) return;
    if ((gameState.stack || []).length > 0) return;
    if (!isAutoAdvanceStep(gameState.currentPhase, { hasAttackers: anyAttackers(gameState) })) return;
    // 0.51.0 — and a stop still AHEAD of the human in the round holds it as
    // well (`humanStepStopPending`). Asked only once the human held priority,
    // an opponent's beginning of combat — the Beamtown Bullies' window, goad
    // before attackers — was walked before priority reached the human: at
    // 'instant' this timer is registered ahead of the loop's and fires first.
    // `playerStoppedIn` stays for FULL, which the pending check leaves alone.
    if (playerStoppedIn(gameState) || humanStepStopPending(gameState)) return;
    // 3A (rule 11) — armed for this step, applied only to it (`stepStillArmed`).
    const armed = stepArmedOn(gameState);
    const timer = setTimeout(() => {
      if (isAiThinkingRef.current || isAiExecutingRef.current) return;
      const live = gameStateRef.current || gameState;
      if ((live?.stack || []).length > 0) return;
      if (!isAutoAdvanceStep(live?.currentPhase, { hasAttackers: anyAttackers(live) })) return;
      if (playerStoppedIn(live) || humanStepStopPending(live)) return;
      setGameState(prev => (stepStillArmed(prev, armed) ? advanceStepFrom(prev) : prev));
    }, delayFor('autoStep', transitionInvolvesHuman(gameState)));
    return () => clearTimeout(timer);
  }, [gameState?.currentPhase, gameState?.stack, gameState?.gameOver, gameState?.mulliganPhase, gameState?.isSearchingLibrary, gameState?.isBrainstorming, gameState?.playerBattlefield, gameState?.aiBattlefield, gameState?.pendingDiscardRequest, gameState?.pendingLookRequest, gameState?.pendingKeepSacrifice, gameState?.pendingCardPick, gameState?.priorityPlayer, gameState?.holdingPriority, stopSettings, passUntilEmpty]); // eslint-disable-line react-hooks/exhaustive-deps

  // All seats finish mulligans before opening-hand actions. Keeping the
  // setup phase occupied prevents priority and turn timers during the choices.
  useEffect(() => {
    if (!gameState?.mulliganPhase) return;
    setGameState(prev => prev?.mulliganPhase === 'opening'
      ? advanceOpeningHandActions(prev) : beginOpeningHandActions(prev));
  }, [gameState]);

  // AI Mulligan automation. 0.8.0 S2 — the decision is a pure step over the
  // `ai*` half of the state (keep on 2–5 lands or after three mulligans;
  // bottom the highest-cost spells first), so the AI in the player's seat
  // takes the SAME step on the mirror. `label` is who the log says decided.
  const aiMulliganStep = (prev, label) => {
    const updated = { ...prev };
    const logs = [...updated.logHistory];

    const aiHand = updated.aiHand || [];
    const aiLib = updated.aiLibrary || [];
    const mullCount = updated.aiMulliganCount || 0;

    // Score starting hand
    const landCount = aiHand.filter(c => c.typeLine?.toLowerCase().includes('land') || c.type?.toLowerCase().includes('land')).length;
    
    // Decide whether to keep or mulligan
    const wantKeep = (landCount >= 2 && landCount <= 5) || mullCount >= 3;

    if (wantKeep) {
      updated.aiMulliganState = 'kept';
      logs.push(`${label} keeps its starting hand after ${mullCount} mulligans (Lands: ${landCount}).`);
      
      // Put cards on the bottom if needed — `mulliganBottomCount` (the first
      // mulligan is free: CR 103.5c's multiplayer rule, which this table has
      // applied at two players since 0.1 as well; the human's Confirm Keep
      // bottoms the same number).
      const numToBottom = mulliganBottomCount(updated, mullCount);
      if (numToBottom > 0) {
        // Strategy: sort cards to decide what to put on bottom
        // We want to keep: Lands, and lowest CMC spells.
        const lands = aiHand.filter(c => c.typeLine?.toLowerCase().includes('land') || c.type?.toLowerCase().includes('land'));
        const spells = aiHand.filter(c => !(c.typeLine?.toLowerCase().includes('land') || c.type?.toLowerCase().includes('land')));
        
        // Sort spells by CMC descending
        const sortedSpells = [...spells].sort((a, b) => {
          const cmcA = a.cmc || a.manaValue || 0;
          const cmcB = b.cmc || b.manaValue || 0;
          return cmcB - cmcA;
        });
        
        const sortedLands = [...lands];

        const cardsToBottom = [];
        let spellIdx = 0;
        let landIdx = 0;

        for (let i = 0; i < numToBottom; i++) {
          if (lands.length - landIdx > 4 && landIdx < sortedLands.length) {
            cardsToBottom.push(sortedLands[landIdx]);
            landIdx++;
          } else if (spellIdx < sortedSpells.length) {
            cardsToBottom.push(sortedSpells[spellIdx]);
            spellIdx++;
          } else if (landIdx < sortedLands.length) {
            cardsToBottom.push(sortedLands[landIdx]);
            landIdx++;
          }
        }

        const toBottomIds = cardsToBottom.map(c => c.instanceId);
        updated.aiHand = aiHand.filter(c => !toBottomIds.includes(c.instanceId));
        updated.aiLibrary = [...updated.aiLibrary, ...cardsToBottom];
        logs.push(`${label} puts ${numToBottom} card(s) on the bottom of its library.`);
      }

    } else {
      // Mulligan!
      const nextMullCount = mullCount + 1;
      const fullDeck = [...aiHand, ...aiLib];
      const shuffledDeck = shuffle(fullDeck);
      
      updated.aiMulliganCount = nextMullCount;
      updated.aiHand = shuffledDeck.slice(0, 7);
      updated.aiLibrary = shuffledDeck.slice(7);
      
      logs.push(`${label} decides to MULLIGAN (Lands: ${landCount}). Shuffling and drawing a new hand of 7 cards.`);
    }

    updated.logHistory = logs;
    return updated;
  };

  // 3A / CR 103.5 (§0.4 R11) — the AI seats declare in turn order from the
  // seat that takes the first turn (`turnOrder[0]`), one seat per tick on its
  // own view (`mulliganSeatOf`); the human's buttons write their own record
  // at their own pace (its declaration position is an approximation —
  // PROJECT_STATE §3). At two seats this is the two 0.8.0 effects folded
  // into one: the opponent after 1500 ms, the AI in the player's chair after
  // 1200 ms, each on its view.
  const mulliganSeat = mulliganSeatOf(gameState);
  const mulliganCount = mulliganSeat ? gameState[zoneKey(mulliganSeat, 'MulliganCount')] : null;
  useEffect(() => {
    if (!gameState || !gameState.mulliganPhase || !mulliganSeat) return;
    const seat = mulliganSeat;
    const timer = setTimeout(() => {
      setGameState(prev => (mulliganSeatOf(prev) === seat
        ? fromView(aiMulliganStep(viewFor(prev, seat), labelFor(seat)), seat)
        : prev));
    }, delayFor(seat === 'ai' ? 'mulliganAi' : 'mulliganSeat', humanAtTable(gameState))); // Small delay to feel natural
    return () => clearTimeout(timer);
  }, [gameState?.mulliganPhase, mulliganSeat, mulliganCount, gameState?.seats]); // eslint-disable-line react-hooks/exhaustive-deps

  // AI defenders declare in APNAP order. The priority round, including
  // human combat tricks, advances to damage after all declarations finish.
  useEffect(() => {
    if (!gameState || gameState.gameOver || gameState.mulliganPhase || sandboxMode) return;
    if (gameState.isSearchingLibrary || gameState.isBrainstorming || pendingDecisionOf(gameState)) return;
    if (normalizeStep(gameState.currentPhase) !== 'declareBlockers') return;
    const attackerSide = gameState.activePlayer;
    if (!(gameState[zoneKey(attackerSide, 'Battlefield')] || []).some(c => c.attacking)) return;
    const { pendingSeat, humanInvolved } = blockWindowOf(gameState);
    if (pendingSeat && seatIsHuman(gameState, pendingSeat) && blockChooserFor(gameState,pendingSeat)===pendingSeat) return;
    if (!pendingSeat) return;
    const timer = setTimeout(() => {
      if (isAiThinkingRef.current || isAiExecutingRef.current) return;
      const live = gameStateRef.current;
      if (!live || normalizeStep(live.currentPhase) !== 'declareBlockers') return;
      if (blockWindowOf(live).pendingSeat === pendingSeat) handleAiDeclareBlockers({ seat: pendingSeat });
    }, delayFor('blocks', humanInvolved));
    return () => clearTimeout(timer);
    // Wave-4 fix pass (adversarial review of 3A, problem 11) — the effect
    // reads `zoneKey(attackerSide, 'Battlefield')` for ANY seat, so naming
    // `playerBattlefield` and `aiBattlefield` left a pod's fields out of the
    // dependency list; `laneFields` is the per-seat battlefield identity
    // array, which changes identity exactly when some seat's field (or the
    // seat list) does. At two seats it changes on precisely the two arrays it
    // replaces, so the two-player timing is unchanged.
  }, [gameState?.currentPhase, gameState?.stack, laneFields, gameState?.blocksDeclared, gameState?.blocksDeclaredBy, gameState?.priorityPlayer, gameState?.seats, gameState?.pendingDiscardRequest, gameState?.pendingCardPick, isAiThinking, isAiExecuting]); // eslint-disable-line react-hooks/exhaustive-deps

  // 3A (§0.4 R7) — a queue PARKED for a seat that has since left the game
  // (CR 800.4a) is flushed; a running one flushes itself (`runNext`).
  // Wave-4 fix pass (adversarial review of 3A, problem 3) — the seat comes
  // from the queue's TAG, not from `aiQueueSeatRef`: the tag is what a resume
  // reads (`resumeAiQueue`), the ref is only the fallback for a queue built
  // before the tag existed (services/tableSeats.js), and with two seats'
  // entries able to share the queue the two can name different seats — and
  // then the flush tested the wrong seat's elimination. Only the departed
  // seat's entries go; another seat's parked remainder stays, with the
  // executing flag that wakes it. The ref is re-pointed at what is left.
  // SECOND fix pass (problem 2) — EVERY departed seat, not the one tag the
  // queue happens to lead with. `queueSeatOf` reads the FIRST tagged entry
  // and `parkedQueue` deliberately puts the parking seat's own remainder
  // first, so the shape the fix creates hides a departed seat behind a live
  // one; two seats leaving in the same sweep flushed one and left the other,
  // and this effect only re-runs when `seats` changes again. `defaultQueueSeat`
  // replaces the literal `'ai'` the ref was re-pointed at, which can itself
  // name a seat that has left.
  // WAVE-5 fix pass (problem 1) — and the survivor's remainder is ARMED, not
  // just flagged. `setIsAiExecuting(true)` for a queue nothing schedules is
  // the hang this pass exists for: `triggerAiDecision` is gated on that flag,
  // so with the departed seat's entries gone and a live seat's left behind,
  // no seat was asked for a decision until some unrelated resolution happened
  // to run `resumeAiQueueIfIdle`. `armQueueResume` is that schedule.
  useEffect(() => {
    if (!gameState) return;
    const queue = aiActionQueueRef.current || [];
    if (queue.length === 0) return;
    const { queue: rest, departed } = flushDepartedSeats(queue, gameState, aiQueueSeatRef.current);
    if (departed.length === 0) return;
    departed.forEach(seat => record('queue', { note: `${labelFor(seat)} left the game — its parked queue is flushed` }));
    aiActionQueueRef.current = rest;
    aiQueueSeatRef.current = queueSeatOf(rest, defaultQueueSeat(gameState));
    setAiActionQueue(rest);
    setIsAiExecuting(rest.length > 0);
    if (rest.length > 0) armQueueResume(); else cancelQueueResume();
  }, [gameState?.seats]); // eslint-disable-line react-hooks/exhaustive-deps

  // Play report — THE BACKSTOP for a parked queue nobody wakes. A queue parked
  // on a resolution (the busy-stack guard, `shouldPause`) is woken by
  // `resumeAiQueueIfIdle`, which every answering handler is meant to call;
  // the graveyard pick's completion did not, so an AI whose main phase the
  // pick came in stayed flagged executing, the priority loop answered "queue
  // owns it", the phase automation would not ask it for a fresh decision, and
  // the game froze with an empty stack and no question open. So, after every
  // commit: entries parked, no run in flight, no wake-up armed, nothing on
  // the stack and no question open anywhere (state-carried or component) is a
  // queue nothing will ever wake, and it is armed here — through the same
  // single slot, so a handler that already armed makes this a no-op. The
  // flag with an EMPTY queue and no run is cleared the way
  // `resumeAiQueueIfIdle` clears it. Both are recorded in the debug capture.
  const promptOpenNow = anyComponentPrompt();
  useEffect(() => {
    if (!gameState || gameState.gameOver || gameState.mulliganPhase) return;
    if (!isAiExecuting || isAiThinking || aiRunRef.current || queueResumeRef.current) return;
    if ((gameState.stack || []).length > 0) return;
    if (gameState.isSearchingLibrary || gameState.isBrainstorming || pendingDecisionOf(gameState) || promptOpenNow) return;
    if ((aiActionQueueRef.current || []).length === 0) {
      record('queue', { note: 'executing flag with no queue and no run — cleared' });
      setIsAiExecuting(false);
      return;
    }
    record('queue', { note: 'parked queue had no wake-up armed — resuming it' });
    armQueueResume();
  }, [gameState, isAiExecuting, isAiThinking, aiActionQueue, promptOpenNow]); // eslint-disable-line react-hooks/exhaustive-deps

  // 0.8.0 S2 — an AI in the player's seat answers the prompts the resolver
  // still opens for that side (an opponent's choice on the AI's own spell,
  // a look, a tutor, a gate) through the very handlers the buttons call, so
  // there is never a second way to answer a question. The policy is the
  // opponent's: rankForAi, keep the biggest, pay when affordable, first mode.
  //
  // Four-seat series 3A (§8.3) — the prompt's ADDRESSEE decides, not the
  // player's chair: a component prompt is the human chair's, a state-carried
  // request names its seat (`answeringSeatOf` reads the one slot list), and
  // the answer is given when that seat is an AI still in the game — for the
  // player's chair as before, for any other AI seat through the lens
  // (`answerLensRef`: the handlers run with that seat in the player's chair)
  // — EXCEPT the slots whose handlers read the real table outside their
  // functional update (`LENS_REFUSED_SLOTS`: the tax and the ward), which
  // are answered only for the player's chair; for any other seat the request
  // is left open and noted once. Wave-4 fix pass (problem 5) — and left open
  // means the TABLE STOPS: the slot is in `PENDING_REQUEST_SLOTS`, which
  // `pendingDecisionOf` reads, so the loop, the automation and the pass all
  // wait on a question nothing will ever answer. Still unreachable in wave 3
  // (the engine answers an AI payer's tax inline and only the human's own
  // targeting raises a ward), and the invariant and its price are stated in
  // services/tableSeats.js beside `LENS_REFUSED_SLOTS`.
  //
  // Round 3 of the fix pass (verifier problem 3) — THROUGH THE ONE LIST. This
  // was a fourth hand-written list of prompt names, and round 2 widened
  // `COMPONENT_PROMPTS` from 18 to 24 without it: seven names diverged. It is
  // the `answerable` flag now, so the seventeen it reports are exactly the
  // seventeen `answerFor` has an arm for (pinned by
  // `__tests__/pending-slots-source.test.js`), and this reads the same
  // seventeen values it read before — including librarySearch's, which is the
  // auto-answer's only while `isSearchingLibrary` is set.
  const componentPromptOpen = anyComponentPrompt(spec => spec.answerable === true
    || (typeof spec.answerable === 'string' && !!gameState?.[spec.answerable]));
  const answering = gameState ? answeringSeatOf(gameState, { componentPromptOpen }) : null;
  const answeringSeat = answering?.seat || null;
  const lensRefusedNotedRef = useRef(null);
  useEffect(() => {
    if (!gameState) return;
    if (answering?.refused) {
      const key = `${gameState.turnNumber}/${answering.refused}/${answering.key}`;
      if (lensRefusedNotedRef.current !== key) {
        lensRefusedNotedRef.current = key;
        record('seat', { note: `${answering.refused}-seat AI: ${answering.key} is not answered through the lens — left open, and the table is stopped until it is` });
      }
      return;
    }
    if (!answeringSeat || !autoAnswerRef.current) return;
    const timer = setTimeout(() => {
      try {
        const answered = autoAnswerRef.current?.();
        if (answered) record('seat', { note: `${answeringSeat}-seat AI answered ${answered}` });
      } catch (e) {
        console.error(`${answeringSeat}-seat auto-answer failed`, e);
      }
    }, delayFor('autoAnswer', transitionInvolvesHuman(gameState)));
    return () => clearTimeout(timer);
  }, [gameState?.pendingDiscardRequest, gameState?.pendingLookRequest, gameState?.pendingKeepSacrifice, gameState?.pendingCardPick, gameState?.pendingLandRequests, gameState?.pendingTaxRequests, gameState?.pendingWardRequests, gameState?.pendingPlayerChoice, gameState?.pendingSplice?.request, gameState?.isSearchingLibrary, gameState?.isBrainstorming, gameState?.seats, gameState?.pendingResolutionChoice, castCostChoice, abilityCostChoice, targeting, manaPayment, modalChoice, castModalChoice, payGatePrompt, mayGatePrompt, choicePrompt, manaColorChoice, xLifeChoice, abilityPicker, commanderChoice, reorderTop, brainstormState, librarySearch]); // eslint-disable-line react-hooks/exhaustive-deps

  // Event taunts (0.2.2 Q6): watch for big moments — a board wipe (total
  // creature count drops sharply), the AI commander entering, or the
  // player's life falling below 10 — and push a one-liner into the chat.
  // maybeTaunt rate-limits to one per turn cycle.
  // 5A (§10.4 item 4) — the watcher also gathers the FACTS the witness rule
  // reads (who lost the most permanents, whose commander, who dealt the
  // damage) and keeps the "hurt" seat the addressee resolver's second rung
  // asks for: the seat whose life dropped this transition, or the seat the
  // declared attackers are aimed at. At two seats nothing here changes what
  // is said or when.
  const prevBoardRef = useRef({ creatures: 0, aiCmdInZone: true, playerLife: 40, creaturesBySeat: null, cmdInZoneBySeat: null, lifeBySeat: null });
  useEffect(() => {
    if (!gameState || gameState.mulliganPhase) return;
    const seats = seatsOf(gameState);
    const pod = seats.length > 2;   // the table as seated — a pod stays a pod (see `isPodTable`)
    const isCreatureCard = (c) => (c.typeLine || '').toLowerCase().includes('creature');
    const creaturesBySeat = Object.fromEntries(seats.map(s => [s, (gameState[zoneKey(s, 'Battlefield')] || []).filter(isCreatureCard).length]));
    const creatures = allOf(gameState, 'Battlefield').filter(isCreatureCard).length;
    const cmdInZoneBySeat = Object.fromEntries(seats.map(s => [s, !!gameState[zoneKey(s, 'CommandZone')]?.inZone]));
    const lifeBySeat = Object.fromEntries(seats.map(s => [s, gameState[zoneKey(s, 'Life')] ?? 40]));
    const aiCmdInZone = !!gameState.aiCommandZone?.inZone;
    const playerLife = gameState.playerLife ?? 40;
    const prev = prevBoardRef.current;

    // The hurt seat, for the resolver (never the acting seat itself).
    if (prev.lifeBySeat) {
      const dropped = seats
        .filter(s => s !== gameState.activePlayer && lifeBySeat[s] < (prev.lifeBySeat[s] ?? lifeBySeat[s]))
        .sort((a, b) => (prev.lifeBySeat[b] - lifeBySeat[b]) - (prev.lifeBySeat[a] - lifeBySeat[a]));
      if (dropped.length > 0) hurtSeatRef.current = { turn: gameState.turnNumber, seat: dropped[0] };
    }
    const step = normalizeStep(gameState.currentPhase);
    if (step === 'declareAttackers' || step === 'declareBlockers') {
      const attacked = seats.find(s => s !== gameState.activePlayer && attackersAimedAt(gameState, s).length > 0);
      if (attacked) hurtSeatRef.current = { turn: gameState.turnNumber, seat: attacked };
    }

    // Board wipe: creatures on both sides drop by 3+ in one transition
    if (prev.creatures >= 3 && creatures <= prev.creatures - 3) {
      const lostBySeat = Object.fromEntries(seats.map(s => [s, Math.max(0, (prev.creaturesBySeat?.[s] || 0) - creaturesBySeat[s])]));
      // Addressed to the wipe's caster — the active seat, which is who
      // casts a wrath in all but the instant-speed case (fix round 2,
      // problem 3: one addressee per line).
      maybeTaunt('boardWipe', 'a board wipe just cleared the battlefield', { lostBySeat, about: gameState.activePlayer });
    }
    // AI commander entered the battlefield this transition (at two seats the
    // one opponent's, as always; in a pod any AI seat's)
    const casters = pod
      ? seats.filter(s => seatIsAi(gameState, s) && prev.cmdInZoneBySeat?.[s] && !cmdInZoneBySeat[s])
      : (prev.aiCmdInZone && !aiCmdInZone ? ['ai'] : []);
    if (casters.length > 0) {
      const hasLine = Object.fromEntries(seats.map(s => [s, !!(seatIsAi(gameState, s) && getOpponent(personaFor(s)).taunts?.commanderCast)]));
      // Play report 2026-10-27 — this fires as the commander LEAVES the
      // command zone, which is the cast: the seed said it "just entered the
      // battlefield" while the spell was still on the stack (Meren resolved
      // ten seconds after the taunt about it). In a pod the witness is
      // another seat, for whom "the AI commander" read as its own, so the
      // caster is named. A duel's seed changes wording only.
      const seed = pod ? `${seatShortOf(gameState, casters[0])} just cast their commander` : 'the AI commander was just cast';
      maybeTaunt('commanderCast', seed, { caster: casters[0], hasLine, about: casters[0] });
    }
    // Player dropped below 10 life
    if (prev.playerLife >= 10 && playerLife < 10 && playerLife > 0) {
      const dealtBy = gameState.activePlayer !== 'player' && seatIsAi(gameState, gameState.activePlayer) ? gameState.activePlayer : null;
      maybeTaunt('lowLife', "the player's life total dropped below 10", { lowSeat: 'player', dealtBy, lifeBySeat, about: 'player' });
    }

    prevBoardRef.current = { creatures, aiCmdInZone, playerLife, creaturesBySeat, cmdInZoneBySeat, lifeBySeat };
  }, [gameState]); // eslint-disable-line react-hooks/exhaustive-deps

  // 5A (§10.4 item 5) — the PARTING line: an AI seat that has just left the
  // game (CR 800.4a) says its `taunts.eliminated` once and is then silent
  // (`canSpeak` refuses a departed seat everywhere else). A pod only — at two
  // seats a departure is the end of the game, and the game-over screen speaks.
  const partedSeatsRef = useRef(new Set());
  useEffect(() => {
    if (!gameState || seatsOf(gameState).length <= 2) return;
    seatsOf(gameState).forEach(seat => {
      if (!seatIsAi(gameState, seat) || !isEliminated(gameState, seat) || partedSeatsRef.current.has(seat)) return;
      partedSeatsRef.current.add(seat);
      if (!tauntsEnabledRef.current || mutedSeatsRef.current.includes(seat)) return;
      const line = getOpponent(personaFor(seat)).taunts?.eliminated;
      if (!line) return;
      setChatHistory(prev => [...prev, chatEntry(seat, line, { kind: 'parting' })]);
      noteAudit(seat, 'parting', { text: line });
    });
  }, [gameState?.seats]); // eslint-disable-line react-hooks/exhaustive-deps

  // 5A (§10.2, §0.4 P4) — the DIGEST: one toast at the end of every AI turn
  // in a pod, built from that turn's log lines — `Liliana: cast Meren,
  // attacked Chandra for 6, 2 cards in hand`. For the human at the table
  // only (a headless pod has nobody to read it), never at two seats.
  const digestTurnRef = useRef({ seat: null, turn: null, logAt: 0 });
  useEffect(() => {
    if (!gameState || gameState.mulliganPhase) return;
    const cur = digestTurnRef.current;
    const seat = gameState.activePlayer;
    // EDHREC cluster 122 — an extra turn of the same seat is a turn of its own.
    const turn = `${gameState.turnNumber}${extraTurnTag(gameState)}`;
    if (cur.seat === seat && cur.turn === turn) return;
    const logs = gameState.logHistory || [];
    if (cur.seat && cur.seat !== seat && seatsOf(gameState).length > 2 && humanSeat(gameState) && seatIsAi(gameState, cur.seat)) {
      let lines = logs.slice(cur.logAt);
      const brk = lines.map((l, i) => (/^--- /.test(l) ? i : -1)).filter(i => i >= 0).pop();
      if (brk !== undefined && brk > 0) lines = lines.slice(0, brk);
      const label = labelFor(cur.seat);
      const casts = lines.map(l => new RegExp(`^${label} casts "([^"]+)"`).exec(l)?.[1]).filter(Boolean);
      const lands = lines.filter(l => l.startsWith(`${label} plays land:`)).length;
      const shortOfLabel = (who) => {
        if (/^player$/i.test(who)) return 'you';
        const s = seatsOf(gameState).find(id => labelFor(id) === String(who).toUpperCase());
        return s ? seatShortIn(gameState, s) : who;
      };
      const hits = lines.map(l => /^Combat: (\S+) takes (\d+) total damage/.exec(l)).filter(Boolean)
        .map(m => `attacked ${shortOfLabel(m[1])} for ${m[2]}`);
      const parts = [];
      if (casts.length > 0) parts.push(`cast ${casts.slice(0, 3).join(', ')}${casts.length > 3 ? ` +${casts.length - 3}` : ''}`);
      if (hits.length > 0) parts.push(hits.join(', '));
      if (lands > 0 && casts.length === 0) parts.push('played a land');
      if (parts.length === 0) parts.push('nothing much');
      const hand = (gameState[zoneKey(cur.seat, 'Hand')] || []).length;
      parts.push(`${hand} card${hand === 1 ? '' : 's'} in hand`);
      toast(`${seatShortIn(gameState, cur.seat)}: ${parts.join(', ')}`, 'info');
    }
    digestTurnRef.current = { seat, turn, logAt: logs.length };
  }, [gameState?.activePlayer, gameState?.turnNumber, gameState?.currentExtraTurn?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // 5A (§0.4 P3) — "changed since my last priority": the entry ordinal at
  // the moment the human HANDED priority on. Every permanent that entered
  // after it is new to the human when the table comes back round.
  const prevPriorityRef = useRef(null);
  useEffect(() => {
    if (!gameState) return;
    const human = humanSeat(gameState);
    const holder = gameState.priorityPlayer;
    if (human && prevPriorityRef.current === human && holder !== human) {
      humanPriorityOrdinalRef.current = gameState.entryOrdinal || 0;
    }
    prevPriorityRef.current = holder;
  }, [gameState?.priorityPlayer]); // eslint-disable-line react-hooks/exhaustive-deps

  // 5A (§10.3) — keys 1–4 answer a "choose a player" prompt in turn order
  // (only `among` seats are live). The nameplates and the scoreboard rows
  // are the click surfaces for the same answer.
  // 6A (PROJECT_STATE §3 item 26) — the keys are the table's, not a
  // modal's: while any component prompt, the zone browser, the token
  // creator, the judge modal or the Judge & Rules Office pop-out (the
  // settings) is open, a keypress is theirs and answers nothing here. Read
  // through a ref filled every render, so the effect keeps its two deps and
  // never closes over a stale prompt.
  const keyGuardRef = useRef(false);
  keyGuardRef.current = anyComponentPrompt() || judgePanelOpen || isJudgeModalOpen || tokenCreatorOpen || !!zoneBrowser;
  useEffect(() => {
    const req = gameState?.pendingPlayerChoice;
    if (!req || !seatIsHuman(gameState, 'player')) return undefined;
    const onKey = (e) => {
      if (!/^[1-4]$/.test(e.key) || e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA') return;
      if (keyGuardRef.current) return;
      const seat = seatsOf(gameState)[Number(e.key) - 1];
      if (!seat || !(req.among || []).includes(seat)) return;
      e.preventDefault();
      laneHandlersRef.current.choosePlayer?.(seat);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameState?.pendingPlayerChoice, gameState?.seats]); // eslint-disable-line react-hooks/exhaustive-deps

  // EDHREC cluster 559 — when a resumed splice part returns a UI request,
  // `advancePendingSplice` parks it on `pendingSplice.request`. Dispatch it
  // through the shared request opener with host disposal deferred.
  useEffect(() => {
    const ps = gameState?.pendingSplice;
    if (!ps?.request) return;
    const req = ps.request;
    const splicePending = { item: ps.item, nextIndex: ps.nextIndex, controller: ps.controller };
    const item = ps.item;
    const card = item?.card || { name: req.sourceCardName || 'Spell' };
    openResolutionRequestRef.current?.(req, {
      itemToResolve: item,
      card,
      splicePending,
      probeState: null,
      fromPendingSplice: true,
      skipTargeting: false
    });
  }, [gameState?.pendingSplice?.request]); // eslint-disable-line react-hooks/exhaustive-deps

  // 0.4.0 W3 — THE PRIORITY LOOP. This replaces the old auto-resolve effect,
  // which resolved the top of the stack on a timer whenever it belonged to
  // whoever's turn it was. That was not priority: it gave the non-active
  // player a 1.4-second window and no prompt, which is why 40 of the top-200
  // instants were unreachable for the AI and awkward for the player.
  //
  // Now nothing resolves until BOTH sides have passed in succession. The loop
  // auto-passes for whoever holds priority unless engine/stops says to wait.
  //
  // NOTE (load-bearing, carried over): neither side may gate on isAiExecuting.
  // The AI queue's shouldPause is read before React commits the stack push, so
  // the queue can look idle while an AI spell sits on the stack — and that is
  // exactly the state that needs passing through here. Don't "simplify" this
  // by adding an isAiExecuting guard; it deadlocks the AI's turn.
  useEffect(() => {
    // Dev-only decision trace. Priority is invisible in the DOM: a deliberate
    // stop and a deadlock look identical from outside, and this session lost
    // real time to that. `window.__chuckleTrace` distinguishes them —
    // "player stops: your main2" is the game working, "ai auto-pass armed"
    // followed by silence is not. Stripped from production by the DEV guard.
    const trace = (why) => {
      const at = `${gameState?.currentPhase}/${gameState?.priorityPlayer}/${gameState?.passedInSuccession}`;
      // The single most useful line for a stuck game: what the loop decided
      // and why. Goes to the debug capture as well as the dev mirror.
      record('priority', { at, decision: why, stack: (gameState?.stack || []).length });
      if (!import.meta.env.DEV) return;
      (window.__chuckleTrace = window.__chuckleTrace || []).push(`${at} ${why}`);
      if (window.__chuckleTrace.length > 60) window.__chuckleTrace.shift();
    };
    if (!gameState || gameState.gameOver || gameState.mulliganPhase) return trace('no live game');
    if (gameState.isSearchingLibrary || gameState.isBrainstorming || pendingDecisionOf(gameState)) return trace('modal');
    if (isAiThinking || isResolvingSpell || manaPayment || commanderChoice || targeting) return trace('flag');
    if (blockWindowHolds(gameState)) return trace('waiting for blocker declarations');

    const holder = gameState.priorityPlayer;
    if (!holder) return trace('nobody holds priority');
    trace(`loop for ${holder}`);

    // A beat long enough to read the card that is resolving, and brisk when
    // the stack is empty and this is just the turn walking forward. Two
    // passes are needed to resolve anything, so a spell still sits for about
    // the 1400ms the old auto-resolve gave it.
    const delay = delayFor((gameState.stack || []).length > 0 ? 'passStack' : 'passEmpty', transitionInvolvesHuman(gameState));

    // Four-seat series 3A (plan §5, §8.3) — TWO branches, keyed on the KIND of
    // the seat that holds priority, never on its id (PROJECT_STATE §2aj
    // rule 1). An AI in any chair takes the 0.4.0 W4 opponent's branch below
    // on that seat's VIEW (engine/mirror.js: the identity for `ai`, the 0.8.0
    // mirror for the AI in the player's chair, a two-label transposition for
    // `ai2`/`ai3`), with the pass and the response routed to the real seat.
    // The human's stops do not apply to a chair nobody sits in.
    //
    // 0.4.0 W4 — the AI's side. It used to be the player's stop settings
    // applied to the AI, which was both wrong and a latent deadlock: an AI
    // holding an instant with mana up at its own end step would "stop", and
    // nothing would ever un-stop it because the action queue does not run in
    // non-playable steps.
    //
    // The action queue owns the AI's own turn-based windows — its main
    // phases and its declare-attackers step. Auto-passing them here RACES
    // triggerAiDecision (which staggers 800ms) and wins, so the AI's whole
    // turn gets skipped. Caught by driving a game where the AI played zero
    // lands across four turns; it was non-deterministic, because whether the
    // loop or the decision won depended on which timer landed first. The
    // queue ends with PASS_PHASE, which passes priority properly.
    if (seatIsAi(gameState, holder)) {
      const view = viewFor(gameState, holder);
      // The trace vocabulary the drivers read: `ai …` and `player-seat AI …`
      // as before, `ai2 …` / `ai3 …` for the pod's seats.
      const tag = traceTagOf(holder);
      // 0.51.0 — the seat's RESPONSE run is in flight in the window it is
      // answering: neither ask it again nor pass for it. Its first ask used
      // to be followed by a second about 200 ms later, every time — the run
      // clears the thinking flag as it starts, which re-ran this loop while
      // its TAP/CAST still waited out their beat, in an unchanged window with
      // `canRespond` still true. Once its object is on the stack the window
      // is no longer a response window (the seat holds priority over its own
      // object) and the loop passes for it as before; a run that put nothing
      // on the stack settles its own window (`settleResponseRun`). Keyed to
      // the generation, so a run a dev load interrupted cannot block forever.
      // 0.51.0 fix pass — and keyed to the WINDOW the run is answering (its
      // token's `windowKey`: turn, step, stack), not to "still a response
      // window". A response whose cast fires an OPPONENT's cast trigger
      // (Maddening Hex) is a response window again inside the run's own
      // commit; this re-ran there, waited, the run then parked and nothing
      // re-ran the loop — a four-seat pod froze with four objects on the
      // stack and this line last in the trace. A changed stack is a new
      // window, answered like any other.
      if (responseRunHolds(aiRunRef.current, gameState, holder, tableGenRef.current)) {
        return trace(`${tag} response running`);
      }
      // 3A — an AI seat at its own declare-attackers step with the
      // declaration already made and NOTHING deciding, executing or parked
      // for it (a scenario loaded mid-declaration, a save resumed there)
      // holds an ordinary priority window, not the queue's
      // (`idleDeclarationWindow`); with a queue running the answer stays
      // "queue owns it" — rule 10a. Found by the three-seat combat fixture,
      // which parked here forever.
      const queueIdle = { thinking: isAiThinkingRef.current, executing: isAiExecutingRef.current, queued: (aiActionQueueRef.current || []).length };
      if (hasTurnBasedAction(view, 'ai') && !idleDeclarationWindow(view, queueIdle)) return trace(`${tag} turn-based window — queue owns it`);

      // THE GATE: no model call unless the AI could legally do something.
      // Real priority opens a window after every object and at every step
      // start, and a round-trip at each is what would make this
      // unaffordable. In most windows in most games canRespond is false and
      // this costs nothing. (`runAiResponse` applies `responsePolicy`: a
      // non-active seat's window may be answered by the practice actor.)
      //
      // 0.51.0 — …and not while the seat is SITTING OUT the rest of this turn
      // (it said `{"type": "PASS_PHASE", "until": "endOfTurn"}` and no new
      // card has reached its hand), unless the window threatens it: it is
      // targeted, a sweeper would take its permanents, or it is attacked.
      // A sat-out window is counted once and then auto-passed exactly like
      // one with nothing to answer. (`foldablePass` reads no refs, so these
      // seats are not folded — passed one commit at a time, which is correct
      // and only slower.)
      const responseWanted = !aiRespondingRef.current && aiHasResponseWindow(view) && canRespond(view, 'ai');
      const sittingOut = responseWanted &&
        passThroughHonoured(aiSkipRef.current.passThrough[holder], gameState, holder, tableGenRef.current) && !windowThreatensSeat(view);
      if (sittingOut) {
        const windowKey = responseWindowKey(gameState, holder);
        if (aiSkipRef.current.noted !== windowKey) {
          aiSkipRef.current.noted = windowKey;
          noteAiSkip(holder, 'responsePassThrough', { step: gameState.currentPhase });
        }
      }
      if (responseWanted && !sittingOut) {
        const timer = setTimeout(() => runAiResponse({ seat: holder }), delayFor('response', transitionInvolvesHuman(gameState)));
        return () => clearTimeout(timer);
      }

      // 0.51.0 — THE POKER FACE. A window its model could be asked in, in
      // which it publicly could act, but will not be asked — nothing it
      // could cast, or sitting the turn out — is shown as an asked window:
      // the same pre-delay, then `runAiResponse`'s thinking state for a drawn
      // pause and the asked window's pass line. Off (or with no human
      // seated) it is auto-passed as before, and the pass still writes the
      // line (`passLineDue`), so the log reads the same either way.
      if (!aiRespondingRef.current && pokerFaceTiming(gameState) && passLineDue(gameState, holder)) {
        trace(`${tag} poker face armed`);
        const timer = setTimeout(() => runAiResponse({ seat: holder, faceOnly: true }), delayFor('response', transitionInvolvesHuman(gameState)));
        return () => clearTimeout(timer);
      }

      trace(`${tag} auto-pass armed`);
      const timer = setTimeout(() => passPriorityFor(holder, { noteHolder: true }), delay);
      return () => clearTimeout(timer);
    }

    // The human's branch — exactly as it was, for the one human chair.
    // 0.7.20 ZC — a declare attackers step with nothing able to attack owes
    // its turn-based action all the same (CR 508.1); make it "no attackers"
    // rather than stopping on a button the player can only press one way.
    // Re-checked inside the updater against committed state (rule 11).
    if (!sandboxMode && declarationPending(gameState, holder) &&
        viableAttackers(gameState, holder).length === 0 &&
        proposedAttackers(gameState, holder).length === 0) {
      trace('declare attackers: nothing can attack — declaring none');
      const timer = setTimeout(() => setGameState(prev =>
        declarationPending(prev, holder) && viableAttackers(prev, holder).length === 0
          ? declareAttackers(prev, holder, [], { tokensData }).state
          : prev), delay);
      return () => clearTimeout(timer);
    }
    // "Pass until resolved" overrides stops until the stack drains.
    if (!passUntilEmpty) {
      // Play report 2026-10-27 — the restored stack waits for the human once
      // after an Undo or a Judge rewind (`undoHoldStands`), whatever the stops say.
      if (undoHoldStands(gameState)) return trace('player stops: undo — the restored stack waits for you');
      const s = shouldStop(gameState, holder, stopSettings);
      if (s.stop) {
        noteSpellStop(holder);
        return trace(`player stops: ${s.reason}`);
      }
    }
    const timer = setTimeout(() => passPriorityFor(holder), delay);
    return () => clearTimeout(timer);
  }, [gameState?.priorityPlayer, gameState?.passedInSuccession, gameState?.stack, gameState?.currentPhase, gameState?.holdingPriority, gameState?.attackersDeclared, gameState?.blocksDeclared, gameState?.blocksDeclaredBy, gameState?.blockTriggersFired, gameState?.seats, stopSettings, passUntilEmpty, sandboxMode, isAiThinking, isResolvingSpell, manaPayment, commanderChoice, targeting, gameState?.pendingDiscardRequest, gameState?.pendingLookRequest, gameState?.pendingKeepSacrifice, gameState?.pendingCardPick, gameState?.pendingLandRequests, gameState?.pendingPlayerChoice, gameState?.pendingSplice?.request, gameState?.isBrainstorming, gameState?.isSearchingLibrary]); // eslint-disable-line react-hooks/exhaustive-deps

  // 3A (§0.4 M11) — `spellStopsThisTurn`: how many times this turn the human
  // stopped on an OPPONENT's stack object. Counted once per object (the loop
  // re-runs on every commit while the stop stands), reset by the turn wrap
  // (2A), read by the per-turn cap in engine/stops.js (4D), shown by 5A.
  // Wave-4 fix pass (adversarial review of 3A, problem 7) — "once per object"
  // was a SINGLE ref slot holding the last object's id, which is once per
  // consecutive RUN of the same object: stop on the AI's A, it responds with
  // B, stop on B, B resolves, A is on top again — and A is counted twice, so
  // 4D's per-turn cap would trip early. The record is every id seen this
  // turn, cleared by the turn number (`noteSpellStopSeen`, pure and pinned).
  //
  // 4D FOURTH fix pass (problem 1) — that record moved out of a component ref
  // and INTO the state, as `spellStopIds` beside the count, because the cap's
  // reader needs it: `shouldStop` was granting the window and then, on the
  // next re-ask about the same object (a stop toggle clicked, hold-priority
  // flipped — both are deps of the priority effect above), finding the count
  // its own first answer had caused and auto-passing the human off it. One
  // record, written here and read there. It is also read INSIDE the updater
  // now rather than off the effect's snapshot, which is what rule 11 asks
  // for: `prev` is the committed state, so two calls before a render cannot
  // both count the same object.
  const noteSpellStop = (side) => {
    setGameState(prev => {
      const record = { turn: prev.turnNumber ?? null, ids: prev.spellStopIds || [] };
      const { seen, counted } = noteSpellStopSeen(record, prev, side);
      if (!counted) return prev;
      // THE COMMIT-TIME RE-CHECK IS GONE, and its absence is the point.
      //
      // Wave-5 fix pass (adversarial review of 5bb24cc, problem 3) — it could
      // never fail, and it said in a comment that it could. The check read
      // `prev.stack`'s top and compared it against the `instanceId`
      // `noteSpellStopSeen(record, prev, side)` had just computed from
      // `prev.stack`'s top, one line above: `(x ?? null) !== (x ?? null)`.
      // There is only ONE state here to read, so there is nothing to
      // re-check against — 4D's fourth pass moved the read INSIDE the updater
      // (architecture rule 11: `prev` is the committed state), which is what
      // made the guard vacuous, and the previous fix pass then "fixed" its
      // `undefined`/`null` mismatch and pinned the dead branch with tests.
      //
      // What the guard wanted is now structural: the object the stop is
      // counted against and the object the count is attributed to are read
      // from the same committed `prev`, by the same function, in the same
      // tick. Restoring a real two-state comparison would mean reading
      // `gameStateRef.current` here — a render-lagging copy — and dropping
      // counts whenever it lags, which is the false negative rule 11 exists
      // to forbid. The `?? null` normalisation the previous pass added is
      // still doing its job, in the ONE place that owns it
      // (`noteSpellStopSeen`): an unidentifiable stop COUNTS and is not
      // recorded, because it can never be matched again.
      return { ...prev, spellStopsThisTurn: (prev.spellStopsThisTurn || 0) + 1, spellStopIds: seen.ids };
    });
  };

  // "Pass until resolved" is a one-shot: it lapses the moment the stack is
  // empty, so it can never silently disarm the player's stops next turn.
  useEffect(() => {
    if (passUntilEmpty && (gameState?.stack || []).length === 0) setPassUntilEmpty(false);
  }, [passUntilEmpty, gameState?.stack]);
  // Play report 2026-10-27 — Undo's one-shot hold lapses the moment the
  // restored stack changes (a response, a resolution), so the same stack
  // coming back later is not held again.
  useEffect(() => {
    if (undoHoldRef.current && undoHoldRef.current.key !== undoHoldKeyOf(gameState)) undoHoldRef.current = null;
  }, [gameState?.stack]); // eslint-disable-line react-hooks/exhaustive-deps

  // Esc cancels spell-targeting mode. For a resolving trigger, skipping just
  // hands the untargeted trigger to the enactor (it decides or no-ops).
  useEffect(() => {
    if (!targeting) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        const wasResolveItem = !!targeting.resolveItem;
        const keptCopyTargets = !!targeting.copyRetarget;
        setTargeting(null);
        if (wasResolveItem) {
          // 0.8.4 S16 — for the copy's "you may choose new targets", Esc is
          // the answer "keep them": the rung reads skipTargeting as keep.
          toast(keptCopyTargets
            ? 'The copy keeps the original targets.'
            : 'No target chosen — the trigger resolves without one.', 'info');
          scheduleStackResolution({ skipTargeting: true }, 80);
        } else {
          toast('Targeting cancelled — the spell stays in your hand.', 'info');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [targeting, scheduleStackResolution]);

  // Four-seat series, step 4A (plan §7, §0.4 M20) — THE ONE CLOSER.
  //
  // A seat has left the game (CR 800.4a). Every question still on screen for
  // it has to go, and for the HUMAN's seat that is not cosmetic: a pod plays
  // on without it, and a component prompt left open parks the priority loop
  // on `pendingDecisionOf` forever — the table would simply stop. The two
  // halves are the two lists and nothing else: `COMPONENT_PROMPTS` here, and
  // `PENDING_REQUEST_SLOTS` through `dropRequestsFor` (which the elimination
  // sweep already ran — this is the belt to its braces, and the reason a
  // direct caller such as a scenario's `eliminate` verb needs no second
  // step).
  //
  // Only the `player` CHAIR holds component prompts (every one of them is
  // rendered for the human), so another seat's departure closes nothing here
  // — its parked requests are the sweep's business.
  const closePromptsFor = (seat) => {
    if (seat === 'player') {
      closeComponentPrompts();
      setActiveBlockingCreatureId(null);
    }
    setGameState(prev => (prev && hasPendingSlot(prev)
      ? dropRequestsFor(prev, seat, { tokensData })
      : prev));
  };

  // State-based game-over watcher (life, commander damage, decking).
  // Sandbox mode plays on regardless — no hard game over.
  // 3A — the dependencies are every seat's life and decking (one string,
  // built from `seatsOf`) plus the commander-damage table and the seat
  // records (an elimination sweep changes them); the line is `gameOverLine`
  // (2D) — today's three strings at two seats, `AI2 wins` in a pod.
  const seatVitals = gameState
    ? JSON.stringify(seatsOf(gameState).map(s => [gameState[zoneKey(s, 'Life')], !!gameState[zoneKey(s, 'DeckedOut')], playerCountersOf(gameState,s).poison || 0]))
    : '';
  const awaitingRuleChoice = !!(hasOpenRequest(gameState) || gameState?.isBrainstorming);
  useEffect(() => {
    if (!gameState || gameState.gameOver || gameState.mulliganPhase || sandboxMode || awaitingRuleChoice) return;
    // A manual life change, failed draw, or loaded scenario may still need
    // a loss replacement. Settle those before committing final standings.
    const settled = runStateBasedActions(gameState);
    if (settled !== gameState) { setGameState(settled); return; }
    const result = checkGameEnd(gameState);
    if (result.over) {
      setGameState(prev => prev.gameOver ? prev : {
        ...prev,
        gameOver: result,
        logHistory: [...prev.logHistory, gameOverLine(result)]
      });
      return;
    }
  }, [seatVitals, gameState?.commanderDamage, gameState?.seats, awaitingRuleChoice]); // eslint-disable-line react-hooks/exhaustive-deps

  // 4A (§7, §0.4 M20) — THE HUMAN'S SEAT HAS LEFT and the table plays on.
  //
  // Distinct from the watcher above, which answers "is the TABLE over". This
  // one fires exactly once, when `seats.player.eliminated` appears with two
  // or more seats still live: it closes every prompt the human had open (or
  // the loop parks on it forever) and asks the one question worth asking —
  // watch the rest, or end now. The decision is WRITTEN INTO STATE
  // (`seats.player.spectating`) rather than kept in component state, so a
  // resumed save — autosave keeps running while `gameOver` is null — never
  // asks again and the banner is derived, not remembered. No answer within
  // eight seconds defaults to spectating, which is also what an automated
  // table (the AI-vs-AI harness, the drivers) needs: nothing may block on a
  // human who is no longer at the table.
  const playerSeatLeft = !!gameState && !gameState.gameOver
    && seatsOf(gameState).includes('player') && isEliminated(gameState, 'player')
    && liveSeats(gameState).length >= 2;
  // Only a REAL human is asked. With an AI in the human's chair (the 0.8.0
  // harness, every headless drive) there is nobody to answer, so the seat
  // defaults to spectating at once and no overlay is drawn.
  const humanLeftPlaying = playerSeatLeft && seatIsHuman(gameState, 'player');
  const spectating = seatOf(gameState, 'player').spectating;
  useEffect(() => {
    if (!playerSeatLeft) return undefined;
    closePromptsFor('player');
    if (spectating !== undefined) return undefined;
    // The grace period is a HUMAN's, not AI pacing: it is how long a question
    // waits for a person before answering itself, the same kind of number as
    // the autosave debounce, and it does not belong in the delay table.
    const timer = setTimeout(() => setSpectating(true, { auto: true }), humanLeftPlaying ? 8000 : 0);
    return () => clearTimeout(timer);
  }, [playerSeatLeft, humanLeftPlaying, spectating]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Write the human's answer to "watch the rest?" into the seat record. */
  const setSpectating = (value, { auto = false } = {}) => {
    setGameState(prev => {
      if (!prev || prev.gameOver) return prev;
      const record = (prev.seats || {}).player;
      if (!record || record.spectating !== undefined) return prev;
      return {
        ...prev,
        seats: { ...prev.seats, player: { ...record, spectating: value } },
        logHistory: [...prev.logHistory,
          value
            ? `PLAYER stays to watch the rest of the game${auto ? ' (no answer — the table did not wait)' : ''}.`
            : 'PLAYER leaves the table.']
      };
    });
    if (!value) leaveTable();
  };

  /**
   * "Leave the table" — the human's seat is already out of the game (CR
   * 800.4a); this ends the MATCH for the client, with the standings as they
   * stand (`standingsNow`, 2D's table). There is no winner yet: two or more
   * seats are still playing, and the screen says so.
   */
  const leaveTable = () => {
    setGameState(prev => (prev?.gameOver ? prev : {
      ...prev,
      gameOver: { over: true, winner: null, reason: 'concede', detail: null, standings: standingsNow(prev) },
      logHistory: [...prev.logHistory, '=== GAME OVER: PLAYER leaves the table ===']
    }));
  };

  // Commander zone sweep: commanders in graveyard/exile get a return choice
  // (AI auto-returns; player gets a dialog). Sweep-based because deaths happen
  // in many different reducers.
  useEffect(() => {
    const choices=commanderReturnChoices(gameState);
    if(choices.some(c=>seatIsAi(gameState,c.controller))){
      setGameState(returnAiCommanders);
      return;
    }
    if (!commanderChoice) {
      const choice=choices.find(c=>c.controller==='player');
      if(choice)setCommanderChoice(choice);
    }
  }, [gameState,commanderChoice]);

  // --- Revealed hands (Telepathy-style statics) ---
  // "You play with your hand revealed" on YOUR permanents reveals YOUR hand to
  // the AI; "opponents play with their hands revealed" reveals the AI's hand
  // to you. Per-card `revealed` flags (future single-card reveals) render
  // face-up in the AI strip too. Predicates live in src/engine/visibility.js.
  // 3A — "the player's permanents" are every OTHER seat's, and the AI's
  // likewise (`fieldsOfOthers`): a pod's Telepathy on ai2's field reveals
  // `ai`'s hand to the table and the human's to the AI; at two seats each is
  // exactly the one other field, as before (the predicates keep their
  // two-seat signatures; the strip still shows only the `ai` seat's hand —
  // 5A lays out the pod).
  const gsPlayerBf = gameState?.playerBattlefield || [];
  const gsAiHand = gameState?.aiHand || [];
  const fieldsOfOthers = (seat) => (gameState
    ? seatsOf(gameState).filter(s => s !== seat).flatMap(s => gameState[zoneKey(s, 'Battlefield')] || [])
    : []);
  const aiHandRevealed = isAiHandRevealed({ playerBattlefield: fieldsOfOthers('ai'), aiHand: gsAiHand });
  const playerHandRevealed = isPlayerHandRevealed({ playerBattlefield: gsPlayerBf, aiBattlefield: fieldsOfOthers('player') });

  // Toast the first time a reveal static switches on. MUST stay before the
  // !gameState early return (rules of hooks); the log lines are inlined so
  // this doesn't depend on addLog (defined after the return).
  const prevRevealRef = useRef({ ai: false, player: false });
  useEffect(() => {
    if (!gameState) return;
    const prev = prevRevealRef.current;
    const logs = [];
    if (aiHandRevealed && !prev.ai) {
      toast("The AI's hand is revealed to you.", 'info');
      logs.push('Reveal: the AI plays with its hand revealed.');
    }
    if (playerHandRevealed && !prev.player) {
      toast('Your hand is revealed to the AI.', 'warn');
      logs.push('Reveal: you play with your hand revealed.');
    }
    if (logs.length > 0) {
      setGameState(prevState => ({ ...prevState, logHistory: [...prevState.logHistory, ...logs] }));
    }
    prevRevealRef.current = { ai: aiHandRevealed, player: playerHandRevealed };
  }, [aiHandRevealed, playerHandRevealed]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!gameState) return <div style={{ color: '#a78bfa', padding: '40px', textAlign: 'center' }}>Summoning battlefield...</div>;

  const {
    playerLibrary, playerHand, playerBattlefield, playerGraveyard, playerExile, playerCommandZone, playerLife, playerManaPool,
    aiLibrary, aiHand, aiBattlefield, aiGraveyard, aiExile, aiCommandZone, aiLife, aiManaPool,
    currentPhase, activePlayer, turnNumber, logHistory
  } = gameState;

  // 0.7.2 — cards castable from OTHER zones, joining the hand fan as ghosts
  // the way Arena shows them. The engine owns the list; castableFromExile
  // inside it already checks the stamp, the window and the zone, so the fan
  // only ever REFLECTS a permission, never grants one.
  const ghostHand = ghostHandEntries(gameState, 'player');

  // Custom log adder
  // 0.7.16 — one game-log line per TRANSITION, never per failure.
  //
  // The reported outage produced nine identical failures across three turns and
  // the log said only "AI passes priority." nine times. The health reducer in
  // services/aiHealth.js owns the edge detection so this stays a renderer; see
  // its header for why DOWN fires on the first failure rather than the second.
  const announceAiHealth = (failure) => {
    if (!failure?.announce) return;
    const seat = failure.seat || 'ai';
    const label = getOpponent(personaFor(seat)).short;
    if (failure.announce === 'recovered') {
      setAiOffline(prev => { const next = { ...prev }; delete next[seat]; return next; });
      addLog(`[AI ONLINE] ${label}'s model is responding again.`);
      toast(`${label}'s model is responding again.`, 'success');
      return;
    }
    const config = getAiConfig(seat);
    const described = describeAiFailure(failure.kind, config);
    setAiOffline(prev => ({ ...prev, [seat]: described }));
    addLog(`${label} (${aiModelLabel(config)}): ${failureLogLine(failure.kind, config)}`);
    // THREE surfaces, because the failure has three durations. The toast is the
    // INTERRUPT (4.2s, bottom-centre); the chip on the opponent's nameplate is
    // the STATE and stays up; the log lines are the RECORD. One of them alone
    // reproduces the reported miss one layer up — a toast is gone before you
    // look, and the log scrolls.
    toast(`${described.title}. ${described.detail}`, 'warn');
    // Said once more in plain words, because the line above is the WHAT and a
    // player mid-game needs the SO WHAT: its turns are doing nothing.
    addLog(`[AI OFFLINE] ${label} will pass every turn until this is fixed.`);
  };

  // 0.7.16 — the other half of the report: "it simply did not play the game."
  //
  // An announced corpse is still a corpse, and this user playtests decks — an
  // opponent that passes every turn makes the playtest worthless, which is a
  // bigger harm than the missing warning. Practice Mode is a real opponent that
  // needs no backend, and every backend entry point reads `getAiConfig()` per
  // call, so the switch takes effect on the very next decision with no reload.
  //
  // OFFERED, NEVER IMPOSED. A different opponent is a different playtest, and
  // only the player can decide that is acceptable. The chip stays up afterwards
  // saying which opponent is actually playing, because the one thing worse than
  // a silent outage is a silent substitution.
  const acceptPracticeFallback = () => {
    enableSessionPracticeMode();
    setAiFallbackAnswered(true);
    addLog('[AI OFFLINE] All AI seats switched to Practice for this match. Your saved model choices are untouched.');
    toast('All AI seats now use Practice. Your saved model choices are unchanged.', 'info');
  };

  const addLog = (message) => {
    setGameState(prev => ({
      ...prev,
      logHistory: [...prev.logHistory, message]
    }));
  };

  // Rule refusals: logged AND surfaced as a toast so the player sees why
  const notifyRule = (message) => {
    addLog(`Rules: ${message}`);
    toast(message, 'warn');
  };
  // Review of the play report 2026-10-27 fix — a refused cast of a card from
  // the human's HAND names the card in the toast only. The log is public:
  // every AI seat reads it as recent moves, and "Rules: Swords to Plowshares:
  // Declare your blockers first…" told the table what the human was holding
  // before they had decided to cast it (the bluffing rule — no tells).
  const notifyCastRefusal = (card, message) => {
    addLog(`Rules: ${message}`);
    toast(`${card.name}: ${withSeatNames(gameStateRef.current || gameState, message)}`, 'warn');
  };

  // --- Click-to-target: specs come from the scripted-effects registry ---
  // Registry first, then the compiled rung (0.3.2 T3) — same order as
  // resolution, so a card never gets a target picker from one rung and its
  // resolution from another.
  const getTargetSpec = (card) => {
    if (isAura(card) && enchantScope(card) === 'graveyard') return graveyardAuraTargetSpec(card);
    if (isAura(card) && enchantScope(card) !== 'player') return {
      hint: `${enchantScope(card)}${enchantControllerRestriction(card) === 'opponent' ? ' an opponent controls'
        : enchantControllerRestriction(card) === 'own' ? ' you control' : ' it can enchant'}`, zone: 'battlefield',
      legal: (host, statics, state = gameStateRef.current || gameState) =>
        !host.phasedOut && canEnchant(card, host, statics, { state, auraController: 'player' })
    };
    // EDHREC cluster 105 — a kicked cast whose compiled spec changed with the
    // kick (Tear Asunder) takes that spec ahead of the printed-target readers.
    if (card?.isKicked) { const kicked = compiledSpellTargetSpec(card); if (kicked?.kickedTarget) return kicked; }
    return additionalCostSpellTargetSpec(card) || getEffectTargetSpec(card) || compiledSpellTargetSpec(card);
  };

  // Complete a targeting session after every rule check passed (or ward was
  // paid). Drives the three shapes: resolveItem (trigger), equipment, cast.
  const completeTargeting = (t, targetCard) => {
    // 0.6.3 H6 — an activated ability's target. Handled HERE rather than in
    // handleTargetSelected so the ward-paid resume path reaches it too: ward
    // triggers on becoming the target of a spell OR an ability (CR 702.21b),
    // and that path re-enters through this one function.
    if (t.abilityActivation) {
      const { payment, cost, chosen, xValue } = t.abilityActivation;
      // 0.8.4 S16 — an X bound to the target's mana value: nothing was solved
      // before the click, so re-enter the activation with the target known
      // and let it charge X from there.
      if (t.abilityActivation.xFromTarget) {
        beginAbilityActivation(t.card, t.ability, chosen || {}, 0, null, targetCard.instanceId);
        return;
      }
      // 0.8.5 S19 — a SEQUENCED session (Oko's −5: "your artifact or
      // creature", then "their creature with power 3 or less"): one accepted
      // click per spec, the toast naming the next, and every id riding the
      // stack item as `targetCardIds` in spec order once the last is in.
      // Nothing has been spent, so Esc still backs out clean.
      if (t.seq) {
        const collected = [...t.seq.collected, targetCard.instanceId];
        if (collected.length < t.seq.specs.length) {
          const next = t.seq.specs[collected.length];
          setTargeting({ ...t, spec: next, seq: { ...t.seq, collected } });
          toast(`${t.card.name}: choose a target — ${next.label} (${collected.length + 1}/${t.seq.specs.length}).`, 'info', { tag: 'targeting' });
          return;
        }
        finalizeAbilityActivation(t.card, t.ability, {
          payment, cost, chosen, xValue, targetCardIds: collected
        });
        return;
      }
      finalizeAbilityActivation(t.card, t.ability, {
        payment, cost, chosen, xValue, targetCardId: targetCard.instanceId
      });
      return;
    }
    if (t.resolveItem) {
      const itemId = t.resolveItem.instanceId;
      // 0.8.4 S16 — the copy's new target rides the item as copyNewTargetId;
      // the copy rung validates it against the same legal set and emits.
      const stamp = t.copyRetarget
        ? { copyNewTargetId: targetCard.instanceId }
        : { targetCardId: targetCard.instanceId };
      const line = t.copyRetarget
        ? `PLAYER chooses "${targetCard.name}" as the new target for the copy of "${t.copyRetarget.spellName}".`
        : `PLAYER targets "${targetCard.name}" with the triggered ability.`;
      setGameState(prev => ({
        ...prev,
        stack: (prev.stack || []).map(s =>
          s.instanceId === itemId ? { ...s, ...stamp } : s),
        logHistory: [...prev.logHistory, line]
      }));
      scheduleStackResolution(undefined, 80);
      return;
    }
    if (t.modal) {
      advanceModalTargeting(t, targetCard);
      return;
    }
    if (t.multi) {
      advanceMultiTargeting(t, targetCard);
      return;
    }
    const { card, isKicked, addlChoice = null, isOverloaded = false, skipOverload = false } = t;
    executeCastSpell(card, isKicked, targetCard.instanceId, addlChoice, { isOverloaded, skipOverload });
  };

  // 0.5.2 — one accepted target in a multi-target modal session (Casualties
  // of War). Appends {mode, targetId}; either re-arms targeting for the next
  // targeted mode or finishes the cast with the collection riding the card.
  // No mana has been spent yet — Esc still cancels the whole cast cleanly.
  const advanceModalTargeting = (t, targetCard) => {
    const m = t.modal;
    const nextIndex = (m.queueIndex ?? m.collected.length) + 1;
    const modeIndex = m.queue[nextIndex - 1];
    const ids = Array.isArray(targetCard) ? targetCard : [targetCard.instanceId];
    const collected = [...m.collected, ...stampModalTargets(gameStateRef.current, ids.map(targetId => ({mode:modeIndex,targetId})))];
    if (nextIndex < m.queue.length) {
      const nextSpec = modalQueueSpec(m.specs, m.queue, nextIndex);
      if (nextSpec.max !== undefined || ['graveyard','players','damageTargets'].includes(nextSpec.zone) || (nextSpec.zone === 'stack' && nextSpec.counterFilter)) {
        setTargeting(null); setZoneTargetChoice({card:t.card,spec:{...nextSpec,sourceCard:t.card},modalSession:{...t,modal:{...m,collected,queueIndex:nextIndex}}}); return;
      }
      setTargeting({ ...t, modal: { ...m, collected, queueIndex:nextIndex } });
      toast(`${t.card.name}: choose a target — ${nextSpec.hint} (${nextIndex + 1}/${m.queue.length}).`, 'info', { tag: 'targeting' });
      return;
    }
    setTargeting(null);
    const card = { ...t.card, chosenModes: m.chosenModes, modeTargets: collected };
    if (m.pendingCast) castWithPayment(card, m.pendingCast);
    else executeCastSpell(card, t.isKicked);
  };

  const handleTargetSelected = (targetCard, targetSide) => {
    if (!targeting) return;

    // Q4: shroud blocks ALL targeting; protection from <color> blocks sources
    // of that color; hexproof blocks opponent-targeting (existing check below).
    const srcCard = targeting.card || targeting.resolveItem?.card || targeting.equipment || null;
    // 0.6.3 H4 — with the statics map, so an Equipment's or aura's GRANTED
    // shroud/hexproof is a real restriction. Note what this correctly refuses:
    // a creature wearing Lightning Greaves cannot be targeted by its own
    // controller either — no pump, no aura, no SECOND Equipment onto it. It
    // does NOT stop the Greaves moving: equip targets the creature it is
    // moving TO, and that creature has no shroud yet.
    const targetStatics = computeStatics(gameStateRef.current || gameState);
    if (targeting.zone !== 'stack' && hasShroud(targetCard, targetStatics)) {
      notifyRule(`"${targetCard.name}" has shroud and can't be targeted — not even by you.`);
      return;
    }
    if (targeting.zone !== 'stack' && hasProtectionFromSource(targetCard, srcCard, targetStatics, { onStack: !srcCard?.wasCast })) {
      notifyRule(`"${targetCard.name}" has protection from "${srcCard?.name || 'this source'}" and can't be targeted by it.`);
      return;
    }

    if (targeting.zone !== 'stack' && targetSide !== 'player' && hasHexproof(targetCard, targetStatics)) {
      notifyRule(`"${targetCard.name}" has hexproof and can't be targeted by your spells.`);
      return;
    }

    // Spec legality runs BEFORE the ward gate: an illegal-for-the-spell (or
    // illegal-for-this-mode) click must get the same refusal every wrong-type
    // permanent gets — opening the ward prompt instead charges real mana for
    // a target the spell can never use.
    if (targeting.modal) {
      const m = targeting.modal, at = m.queueIndex ?? m.collected.length;
      const spec = modalQueueSpec(m.specs, m.queue, at);
      if (spec && !spec.legal(targetCard, targetStatics, gameStateRef.current || gameState)) {
        notifyRule(`"${targetCard.name}" isn't a legal target — this mode targets ${spec.hint}.`);
        return;
      }
      // EDHREC cluster 509 — a fight mode's slot names a side, and one object
      // is one target of that mode.
      if (m.specs[m.queue[at]]?.slots) {
        if (spec?.ownSideOnly && targetSide !== 'player') { notifyRule(`${targeting.card.name} targets ${spec.hint} — choose one of your own.`); return; }
        if (spec?.opponentOnly && targetSide === 'player') { notifyRule(`${targeting.card.name} targets ${spec.hint} — choose an opponent's creature.`); return; }
        if (m.collected.some(r => r.mode === m.queue[at] && r.targetId === targetCard.instanceId)) { notifyRule(`"${targetCard.name}" is already a target — choose a different creature.`); return; }
      }
    } else if (targeting.multi) {
      if (!targeting.multi.spec.legal(targetCard, targetStatics, gameStateRef.current || gameState)) {
        notifyRule(`"${targetCard.name}" isn't a legal target — ${targeting.card.name} targets ${targeting.multi.spec.hint}s.`);
        return;
      }
      if (targeting.multi.collected.includes(targetCard.instanceId)) {
        notifyRule(`"${targetCard.name}" is already a target — choose a different ${targeting.multi.spec.hint}.`);
        return;
      }
      // EDHREC — the side a sequenced spec names ("creature you control",
      // then "creature you don't control") is a rule, enforced at the click.
      if (targeting.multi.spec.ownSideOnly && targetSide !== 'player') {
        notifyRule(`${targeting.card.name} targets ${targeting.multi.spec.hint} — choose one of your own.`);
        return;
      }
      if (targeting.multi.spec.opponentOnly && targetSide === 'player') {
        notifyRule(`${targeting.card.name} targets ${targeting.multi.spec.hint} — choose an opponent's creature.`);
        return;
      }
      // EDHREC cluster 276 — "for each opponent, … target … that player controls".
      // EDHREC cluster 428 — "controlled by different players" (Run Away Together).
      if (targeting.multi.spec.distinctControllers && targeting.multi.collected.some(id => findPermanent(gameStateRef.current || gameState, id)?.seat === targetSide)) {
        notifyRule(`${targeting.card.name} targets creatures controlled by different players — ${seatShortIn(gameStateRef.current || gameState, targetSide)} already has one chosen.`);
        return;
      }
      if (targeting.multi.spec.perOpponent && targeting.multi.collected.some(id => findPermanent(gameStateRef.current || gameState, id)?.seat === targetSide)) {
        notifyRule(`${targeting.card.name} targets one ${targeting.multi.spec.hint} for each opponent — ${seatShortIn(gameStateRef.current || gameState, targetSide)} already has one chosen.`);
        return;
      }
    } else if (targeting.abilityActivation) {
      // 0.6.3 H6 — the ABILITY's spec, not the source permanent's. Reading
      // getTargetSpec(targeting.card) here would ask what the source would
      // target if it were cast as a spell, which is a different question.
      // 0.8.5 S19 — with the statics map: a spec may carry a power cap
      // ("with power 3 or less"), read as the creature is now.
      // EDHREC cluster 299 — and the game, for a filter that reads the turn
      // ("that entered the battlefield this turn", Octomancer).
      if (targeting.spec && !targeting.spec.legal(targetCard, targetStatics, gameStateRef.current || gameState)) {
        notifyRule(`"${targetCard.name}" isn't a legal target — that ability targets ${targeting.spec.hint}.`);
        return;
      }
      // 0.8.5 S19 — the same permanent can't be both targets of one ability
      // (CR 601.2c, the Casualties of War ruling the modal session applies).
      if (targeting.seq?.collected?.includes(targetCard.instanceId)) {
        notifyRule(`"${targetCard.name}" is already the first target — choose a different permanent.`);
        return;
      }
      // 0.8.4 S16 — and the SIDE the spec names ("target nontoken artifact
      // YOU CONTROL", The Mycosynth Gardens). The activation's own legal-set
      // check (legalTargetsForSpec) and the AI validator have narrowed on
      // these since 0.7.0 P4 / 0.8.4; the click was the one site that read
      // the type alone.
      if (targeting.spec?.ownSideOnly && targetSide !== 'player') {
        notifyRule(`That ability targets ${targeting.spec.hint} — choose one of your own.`);
        return;
      }
      if (targeting.spec?.opponentOnly && targetSide === 'player') {
        notifyRule(`That ability targets ${targeting.spec.hint} — choose one of the opponent's.`);
        return;
      }
    } else if (targeting.card && !targeting.equipment && !targeting.resolveItem) {
      // EDHREC cluster 105 — a kicked cast is judged on its kicked target.
      const spec = getTargetSpec(targeting.isKicked ? { ...targeting.card, isKicked: true } : targeting.card);
      if (spec && !spec.legal(targetCard, targetStatics, gameStateRef.current || gameState)) {
        notifyRule(`"${targetCard.name}" isn't a legal target — ${targeting.card.name} targets ${spec.hint}.`);
        return;
      }
      // 0.7.19 review — the spec's own-side narrowing ("exile target
      // creature YOU CONTROL") is enforced at cast time too, same guard as
      // the resolveItem branch below.
      if ((spec?.side === 'own' || spec?.ownSideOnly) && targetSide !== 'player') {
        notifyRule(`${targeting.card.name} targets ${spec.hint} — choose one of your own.`);
        return;
      }
      if (spec?.opponentOnly && targetSide === 'player') {
        notifyRule(`${targeting.card.name} targets ${spec.hint} — choose an opponent's permanent.`);
        return;
      }
    }

    // 0.6.3 H6 — activation-time targeting for an activated ability. Sits after
    // the ward gate, like every other target, so an ability pays ward too.
    if (targeting.abilityActivation) {
      setTargeting(null);
      completeTargeting(targeting, targetCard);
      return;
    }

    // Resolution-time targeting: a player trigger picked its target — store it
    // on the stack item and resume resolution (the enactor reads it from there)
    if (targeting.resolveItem) {
      // 0.7.19 — validate the click against the entry's own spec (the
      // Y'shtola fix): "exile target creature YOU CONTROL" must refuse an
      // AI permanent. This branch used to store any click unchecked.
      const wrapperCard = targeting.resolveItem.card;
      // 0.8.4 S16 — the copy's new target: the rung computed the legal set
      // (the copied spell's own spec, side and targetability), and the click
      // is checked against exactly that list.
      if (targeting.copyRetarget) {
        if (!targeting.copyRetarget.candidateIds.includes(targetCard.instanceId)) {
          notifyRule(`"${targetCard.name}" isn't a legal target for the copy — it targets ${targeting.copyRetarget.hint}.`);
          return;
        }
        setTargeting(null);
        completeTargeting(targeting, targetCard);
        return;
      }
      // 0.8.4 S16 — a click on the STACK (Dualcaster Mage's "copy target
      // instant or sorcery spell"): the compiled trigger's own spec decides
      // what may be copied; a trigger or ability item is never a spell.
      if (targeting.zone === 'stack') {
        const stackSpec = wrapperCard?.ability ? triggerTargetSpec(wrapperCard.ability) : null;
        // EDHREC cluster 264 — a counter-filter spec (Hydroelectric
        // Specimen's change of target) reads the stack ITEM, not its card.
        const stackNow = gameStateRef.current || gameState;
        const stackEntry = stackSpec?.counterFilter ? (stackNow.stack || []).find(i => i.instanceId === targetCard.instanceId || i.card?.instanceId === targetCard.instanceId) : null;
        const stackLegal = !stackSpec || (stackSpec.counterFilter ? !!stackEntry && stackSpec.legal(stackEntry, null, stackNow, 'player') : stackSpec.legal(targetCard));
        if (targetCard.isTrigger || targetCard.isAbility || !stackLegal) {
          notifyRule(`"${targetCard.name}" isn't a legal target — that ability targets ${stackSpec?.hint || 'a spell'}.`);
          return;
        }
        // …and that is the whole question: the card-level check below would ask it of the card.
        if (stackSpec?.counterFilter) {
          setTargeting(null);
          completeTargeting(targeting, targetCard);
          return;
        }
      }
      // EDHREC cluster 519 — a modal ability's chosen mode is asked of that
      // mode's own spec (Bow of Nylea's "target creature with flying").
      const modal = Array.isArray(targeting.resolveItem.chosenModes) && wrapperCard?.ability ? modalAbilityClause(wrapperCard.ability) : null;
      const modeSpecs = modal ? modalAbilityTargetSpecs(modal) || [] : [];
      const modeIndex = modal ? targeting.resolveItem.chosenModes.find(i => modeSpecs[i]) : undefined;
      const rtSpec = modeIndex !== undefined ? modeSpecs[modeIndex] : wrapperCard ? (wrapperCard.ability &&
        triggerTargetSpec(wrapperCard.ability, wrapperCard.originalCard || wrapperCard)) || getEffectTargetSpec(wrapperCard) : null;
      if (rtSpec) {
        if (rtSpec.targetSeat && targetSide !== rtSpec.targetSeat) {
          // EDHREC cluster 141 — a planeswalker too (Questing Beast), named by its spec.
          const what = String(rtSpec.hint || 'permanent').replace(/^(?:another\s+)?target\s+/i, '');
          notifyRule(`That ability targets ${/^[aeiou]/i.test(what) ? 'an' : 'a'} ${what} controlled by ${getOpponent(personaFor(rtSpec.targetSeat)).short}.`);
          return;
        }
        if (!rtSpec.legal(targetCard, targetStatics, gameStateRef.current || gameState)) {
          notifyRule(`"${targetCard.name}" isn't a legal target — that ability targets ${rtSpec.hint}.`);
          return;
        }
        if ((rtSpec.side === 'own' || rtSpec.ownSideOnly) && targetSide !== 'player') {
          notifyRule(`That ability targets ${rtSpec.hint} — choose one of your own.`);
          return;
        }
      }
      setTargeting(null);
      completeTargeting(targeting, targetCard);
      return;
    }

    // Multi-target modal session: legality and the duplicate-target rule were
    // checked above, ahead of the ward gate — just advance the session.
    if (targeting.modal) {
      advanceModalTargeting(targeting, targetCard);
      return;
    }

    if (targeting.multi) {
      advanceMultiTargeting(targeting, targetCard);
      return;
    }

    if (isAura(targeting.card) && (targetCard.phasedOut || !canEnchant(targeting.card, targetCard, computeStatics(gameStateRef.current || gameState),
      { state: gameStateRef.current || gameState, auraController: 'player', hostController: targetSide }))) {
      notifyRule(`"${targetCard.name}" can't be enchanted — ${targeting.card.name} enchants a ${enchantScope(targeting.card)}.`);
      return;
    }

    const { card, isKicked, addlChoice = null, isOverloaded = false, skipOverload = false } = targeting;
    setTargeting(null);
    executeCastSpell(card, isKicked, targetCard.instanceId, addlChoice, { isOverloaded, skipOverload });
  };

  // Commander recovery: a commander that died/was exiled can return to the command zone
  const isPlayerCommanderCard = (c) => c && (c.isCommander || (c.instanceId || '').startsWith('player_cmd'));
  const playerCommanderRecoverable = sandboxMode && !hasOpenRequest(gameState) &&
    (playerGraveyard.some(isPlayerCommanderCard) || playerExile.some(isPlayerCommanderCard));

  // Manual token creation through the one shared mutation applier
  const handleCreateTokens = ({ side, name, power, toughness, count, rulesText, custom }) => {
    recordHistory();
    setGameState(prev => applyEnactorMutations(prev, [
      { type: 'LOG_MESSAGE', message: `Manual: ${labelFor(side)} creates ${count} "${name}" token(s).` },
      {
        type: 'CREATE_TOKEN',
        controller: side,
        name,
        typeLine: `Token Creature — ${name}`,
        power,
        toughness,
        amount: count,
        rulesText,
        custom
      }
    ], side, null));
  };

  const handleCommanderChoiceReturn = () => {
    const { card, fromZone } = commanderChoice;
    setCommanderChoice(null);
    recordHistory();
    setGameState(prev => ({
      ...prev,
      playerGraveyard: fromZone === 'graveyard' ? prev.playerGraveyard.filter(c => c.instanceId !== card.instanceId) : prev.playerGraveyard,
      playerExile: fromZone === 'exile' ? prev.playerExile.filter(c => c.instanceId !== card.instanceId) : prev.playerExile,
      playerCommandZone: updateCommander(prev.playerCommandZone,card,{inZone:true}),
      logHistory: [...prev.logHistory, `PLAYER returns Commander "${card.name}" to the Command Zone.`]
    }));
  };

  const handleCommanderChoiceLeave = () => {
    const { card, fromZone } = commanderChoice;
    setCommanderChoice(null);
    setGameState(prev => {
      const zoneKey = fromZone === 'graveyard' ? 'playerGraveyard' : 'playerExile';
      return {
        ...prev,
        [zoneKey]: prev[zoneKey].map(c => c.instanceId === card.instanceId ? { ...c, zoneChoiceMade: true } : c),
        logHistory: [...prev.logHistory, `PLAYER leaves Commander "${card.name}" in the ${fromZone === 'graveyard' ? 'Graveyard' : 'Exile zone'}.`]
      };
    });
  };

  const handleReturnCommanderToZone = () => {
    if (!sandboxMode) return;
    recordHistory();
    setGameState(prev => {
      const inGrave = prev.playerGraveyard.find(isPlayerCommanderCard);
      const inExile = inGrave ? null : prev.playerExile.find(isPlayerCommanderCard);
      const found = inGrave || inExile;
      if (!found) return prev;
      return {
        ...prev,
        playerGraveyard: inGrave ? prev.playerGraveyard.filter(c => c.instanceId !== inGrave.instanceId) : prev.playerGraveyard,
        playerExile: inExile ? prev.playerExile.filter(c => c.instanceId !== inExile.instanceId) : prev.playerExile,
        playerCommandZone: updateCommander(prev.playerCommandZone,found,{inZone:true}),
        logHistory: [...prev.logHistory, `PLAYER returns Commander "${found.name}" from the ${inGrave ? 'Graveyard' : 'Exile zone'} to the Command Zone.`]
      };
    });
  };

  // 0.4.0 W3 — one player passes priority. Everything that used to advance
  // the game now goes through here, including the "Next Step" button: a step
  // ends because both players passed on an empty stack, not because someone
  // clicked past it.
  //
  // `manual` distinguishes a click from the loop's auto-pass, and only a
  // click records undo history — a snapshot per auto-passed window would bury
  // every real decision under dozens of empty ones.
  // 6A (plan §10.6 item 6, §0.4 M25, P6) — may the NEXT holder's pass be
  // folded into this commit? The loop's own answer for that seat, asked of
  // the state the previous pass produced (never of a render): an AI seat —
  // never a human, whose stops and whose click are its own — with no
  // turn-based window (the queue owns those) and no response it could make
  // (the model or the practice actor would be asked). Anything else ends
  // the fold and the loop runs for that seat exactly as it does today; the
  // idle-declaration and in-flight-response cases the loop also reads are
  // left to it on purpose — a fold may only take a window the loop would
  // have auto-passed for the plain reason "nothing to do".
  const foldablePass = (s, seat) => {
    if (!seatIsAi(s, seat)) return false;
    const view = viewFor(s, seat);
    if (hasTurnBasedAction(view, 'ai')) return false;
    if (aiHasResponseWindow(view) && canRespond(view, 'ai')) return false;
    // 0.51.0 — nor a seat the poker face shows deciding (the loop arms its
    // pause); with the poker face off the fold takes it, and writes its line.
    if (pokerFaceTiming(s) && passLineDue(s, seat)) return false;
    return true;
  };

  // 6A (§0.4 M25) — a folded seat's window never renders, so the loop never
  // traces it. Its lines are written HERE, in order, exactly as the loop
  // would have written them — `loop for <seat>` then `<tag> auto-pass
  // armed`, at the step/holder/count that window would have shown — into
  // the same two places (the debug capture's `priority` entries and the dev
  // trace), so `latest.json` and the trace the drivers read cannot tell a
  // folded round from an unfolded one. The GAME LOG is untouched: the
  // loop's auto-pass has never written a log line (only an AI declining its
  // response window and the queue's PASS_PHASE say "passes priority"), and
  // a folded one must not start — `drive-scenario` diffs the log byte for
  // byte. `folded[0]` is the holder, whose window DID render and trace.
  // 0.51.0 — the AI poker face's LOG PARITY gave the loop's auto-pass a line
  // where an AI seat that could act declines a window its model could be
  // asked in (`passLineDue`); a folded pass writes that same line, from
  // `passPriorityFor`'s updaters — still nothing from here — so folded and
  // unfolded logs stay byte for byte the same.
  // Written before the commit, outside the updater (updaters double-run
  // under StrictMode); a fold the rule-11 guard then drops is followed by
  // its `stale pass dropped` line like any other pass.
  const noteFoldedPasses = (live, folded) => {
    if (import.meta.env.DEV) {
      const perf = ensurePerf();
      perf.passes.applied += folded.length;
      perf.passes.folded += Math.max(0, folded.length - 1);
      if (folded.length > 1) perf.passes.chains += 1;
    }
    if (folded.length <= 1) return;
    const stack = (live.stack || []).length;
    let passes = live.passedInSuccession || 0;
    folded.slice(1).forEach((seat) => {
      passes += 1;
      const at = `${live.currentPhase}/${seat}/${passes}`;
      const tag = traceTagOf(seat);
      for (const why of [`loop for ${seat}`, `${tag} auto-pass armed`]) {
        record('priority', { at, decision: why, stack });
        if (import.meta.env.DEV) {
          (window.__chuckleTrace = window.__chuckleTrace || []).push(`${at} ${why}`);
          if (window.__chuckleTrace.length > 60) window.__chuckleTrace.shift();
        }
      }
    });
  };

  // 0.51.0 — a response run that ended without putting anything on the stack
  // (every action refused, or only mana tapped) leaves the window exactly as
  // the loop last saw it, and the loop — which neither asks nor passes for a
  // seat whose response run is in flight — has no dependency left to change.
  // The seat has had its answer, so the run passes for it, traced in the
  // loop's vocabulary; `passPriorityFor` keeps its own modal and stale-pass
  // guards.
  // 0.51.0 fix pass — asked at the end of EVERY response run (completion,
  // any park, a step that failed), with the run's own token: it acts only
  // while the window the run answered is still the one on the table
  // (`responseRunHolds`), so a run whose cast changed the stack — the loop
  // already re-ran on that commit — is left alone. And a run that came to
  // nothing is what the per-window cap counts (`practiceResponseAsksRef`):
  // a response that put something on the stack is a play, not a refusal.
  const settleResponseRun = (seat, run) => {
    const live = gameStateRef.current;
    if (!live || live.gameOver || !responseRunHolds(run, live, seat, tableGenRef.current)) return;
    practiceResponseAsksRef.current[run.windowKey] = (practiceResponseAsksRef.current[run.windowKey] || 0) + 1;
    if (live.priorityPlayer !== seat) return;
    const at = `${live.currentPhase}/${seat}/${live.passedInSuccession || 0}`;
    const why = `${traceTagOf(seat)} response done — auto-pass`;
    record('priority', { at, decision: why, stack: (live.stack || []).length });
    if (import.meta.env.DEV) {
      (window.__chuckleTrace = window.__chuckleTrace || []).push(`${at} ${why}`);
      if (window.__chuckleTrace.length > 60) window.__chuckleTrace.shift();
    }
    // 0.51.0 — fix pass 2: with the asked window's own pass line
    // (`passLineDue`), as a pass decided any other way writes it: a run
    // that came to nothing used to pass in silence, after a "responds!",
    // which only a seat whose model had been asked could produce.
    passPriorityFor(seat, { noteHolder: true });
  };

  // CR 509.1 — every defender declares before anyone receives priority in
  // declare blockers: the priority loop and every pass wait on the open
  // window (`blockWindowOf().pendingSeat`). Sandbox keeps the wait while the
  // stack is empty, but not over a stack: nothing declares an AI seat's
  // blocks automatically there and its bar has no Confirm Blocks, so a trick
  // cast before the declaration used to park the table on a stack the passes
  // could not reach (review of the play report 2026-10-27 fix, step 2f). The
  // step funnel (`advanceStepFrom`) keeps its own hold either way.
  const blockWindowHolds = (s) => !!s && normalizeStep(s.currentPhase) === 'declareBlockers' &&
    !!blockWindowOf(s).pendingSeat && !(sandboxMode && (s.stack || []).length > 0);

  // Play report 2026-10-27 — a pass pressed during an open block window is
  // told what the window waits for (`blockWaitNoticeOf`: the human's own
  // Confirm Blocks, or the seat still declaring), once per window — this
  // turn, this combat, that seat — so a run of presses writes one line.
  // Nothing outside an open window.
  const noteBlockWindowPass = (live) => {
    if (!blockWindowHolds(live)) return;
    const notice = blockWaitNoticeOf(live, { sandbox: sandboxMode, shortOf: seat => seatShortIn(live, seat) });
    if (!notice) return;
    const key = `${tableGenRef.current}:${live.turnNumber}:${live.combatOrdinal || 0}:${blockWindowOf(live).pendingSeat}`;
    if (blockPassNotedRef.current === key) return;
    blockPassNotedRef.current = key;
    notifyRule(notice);
  };

  // Play report 2026-10-27 — the table's own pass controls: the ribbon's
  // Next Step / Pass Priority (and Space and the combat bar's passes, which
  // are that button) and the stack panel's Pass Priority. The block window
  // holds every pass, the human's too (`passPriorityFor`'s gate below), but
  // the press used to vanish without a word: nine "passes until the stack
  // resolves" and eight Undos while the table waited on a Confirm Blocks the
  // stack panel had hidden. A press here now says what the window waits
  // for. The loop's timers and the dev verb the drivers poll call
  // `passPriorityFor` itself, and stay silent.
  const passFromTable = () => {
    const live = gameStateRef.current || gameState;
    if (live && !live.gameOver && !pendingDecisionOf(live)) noteBlockWindowPass(live);
    passPriorityFor('player', { manual: true });
  };

  const passPriorityFor = (side, { manual = false, noteHolder = false } = {}) => {
    const live = gameStateRef.current || gameState;
    if (!live || live.gameOver || live.mulliganPhase) return;
    if (live.isSearchingLibrary || live.isBrainstorming || pendingDecisionOf(live)) return;
    // CR 509.1 — every defender declares before anything on the stack
    // resolves: the hold stands for every pass (a table control's press is
    // told why, `passFromTable`).
    if (blockWindowHolds(live)) return;
    if (live.priorityPlayer !== side) return;
    // Play report 2026-10-27 — the human acting ends Undo's one-shot hold.
    if (manual) undoHoldRef.current = null;

    // 6A — ONE COMMIT FOR A ROUND OF PASSES. `foldPasses` applies this
    // seat's pass and then every following AI seat's that `foldablePass`
    // allows, stopping before a settle, at a human, at a responder and at a
    // hold; `state` and `action` are the last applied pass's, so the three
    // branches below are unchanged. At two seats the second pass always
    // settles, so nothing there is ever folded (fold-passes.test.js pins
    // the deep-equality) and no two-player timing moves.
    const { state, action, folded } = foldPasses(
      live.holdingPriority ? { ...live, holdingPriority: false } : live,
      { canPass: foldablePass });
    noteFoldedPasses(live, folded);
    // 0.51.0 — LOG PARITY (`passLineDue`): the pass line of every AI seat
    // this commit passes for in a window its model could be asked in — each
    // folded seat's, and the holder's own when the loop auto-passed it
    // (`noteHolder`; a run that decided for it wrote its own line). Folded or
    // not, the log reads the same. Appended INSIDE the updaters below, so a
    // pass the rule-11 guard drops writes nothing.
    const passLines = folded.filter(seat => (seat !== side || noteHolder) && passLineDue(live, seat))
      .map(seat => `${labelFor(seat)} passes priority.`);
    const withPassLines = (s) => (passLines.length > 0 ? { ...s, logHistory: [...(s.logHistory || []), ...passLines] } : s);

    // Four-seat series 3A (architecture rule 11) — the pass was decided on
    // `live`, the committed state the ref held when the timer fired; the
    // functional update below meets `prev`, which may already carry an
    // update queued in the same tick (a step timer's advance, a push, an
    // earlier pass). If anything the pass was decided on has moved — the
    // holder, the step, the turn, the count of passes, the stack — it is
    // DROPPED, never re-applied (`passIsStale`). The race this closes,
    // found driving the three-seat round: the passive-step timer moved the
    // game to the next step while a pass armed for the previous one was in
    // flight, and that pass then ate the active seat's main phase; at three
    // or more seats a round of passes is longer than the step beat, so it
    // was systematic. The dropped pass is traced, never logged.
    const dropped = (prev) => {
      if (!passIsStale(prev, live, side)) return false;
      noteStalePass(side, live, prev);
      return true;
    };

    if (action === PASS_RESULT.RESOLVE) {
      if (manual) recordHistory();
      // Wave-4 fix pass (adversarial review of 3A, problem 1) — the pass and
      // its CONSEQUENCE are ONE decision. The resolution below used to run
      // unconditionally, OUTSIDE the updater: a stale pass was correctly
      // dropped (priority and `passedInSuccession` left alone) and the top of
      // the stack resolved all the same — an object nobody had passed on.
      // The sharpest case is the one `passIsStale` was written for: a new
      // object was pushed while the pass was in flight, so the item this
      // resolves is not even the one the pass was decided on, and
      // `resolveTopStackItem` guards only on the modals and an empty stack.
      // The flag is written from inside the updater, the only place that sees
      // committed state (rule 11; the same shape as PASS_PHASE's `stackBusy`
      // below) and read when the timer fires — so if the updater has not run
      // by then the resolution still goes ahead, exactly as today: this guard
      // can drop a resolution that should not happen, never strand one.
      //
      // A functional update, so the resolution's own updaters (all seven of
      // them are functional) compose rather than clobber.
      let passApplied = true;
      setGameState(prev => {
        if (dropped(prev)) { passApplied = false; return prev; }
        passApplied = true;
        return withPassLines({
          ...prev,
          priorityPlayer: state.priorityPlayer,
          passedInSuccession: 0,
          holdingPriority: false
        });
      });
      scheduleStackResolution(undefined, 0, () => passApplied);
      return;
    }

    if (action === PASS_RESULT.ADVANCE_STEP) {
      if (manual) recordHistory();
      // Same reason as the RESOLVE branch above: `state` was derived from the
      // ref and is a SNAPSHOT, so assigning it plainly discards any functional
      // update queued in the same tick. Re-apply the pass onto the freshest
      // `prev` and progress from there.
      setGameState(prev => (dropped(prev) ? prev : advanceStepFrom(withPassLines({
        ...prev,
        priorityPlayer: state.priorityPlayer,
        passedInSuccession: state.passedInSuccession,
        holdingPriority: false
      }))));
      return;
    }

    // HAND_OVER. This was `setGameState(state)` — a plain snapshot — and it
    // silently ate every log line written immediately before a pass, because
    // `addLog` is a functional update and a plain assignment replaces rather
    // than composes with it. "AI passes priority." never once appeared in the
    // game log: from the player's side the AI thought for ten seconds and said
    // nothing, which is exactly the invisible-priority problem §6 exists to
    // stop. Architecture rule 11, one branch at a time.
    setGameState(prev => (dropped(prev) ? prev : withPassLines({
      ...prev,
      priorityPlayer: state.priorityPlayer,
      passedInSuccession: state.passedInSuccession,
      holdingPriority: false
    })));
  };

  // 3A — a stale pass, traced once per (turn, step, holder, count) so a
  // StrictMode double-run of the updater is one line (`stalePassNotedRef`,
  // declared with the lens ref above the early return). Dev trace and
  // capture only: the game log never sees a pass that did not happen.
  const noteStalePass = (side, live, prev) => {
    const key = `${live.turnNumber}${extraTurnTag(live)}/${live.currentPhase}/${side}/${live.passedInSuccession || 0}`;
    if (stalePassNotedRef.current === key) return;
    stalePassNotedRef.current = key;
    const at = `${live.currentPhase}/${side}/${live.passedInSuccession || 0}`;
    const why = `stale pass dropped — the table moved to ${prev.currentPhase}/${prev.priorityPlayer}/${prev.passedInSuccession || 0}`;
    record('priority', { at, decision: why, stack: (prev.stack || []).length });
    if (import.meta.env.DEV) {
      (window.__chuckleTrace = window.__chuckleTrace || []).push(`${at} ${why}`);
      if (window.__chuckleTrace.length > 60) window.__chuckleTrace.shift();
    }
  };

  // 0.4.0 W4 — is this a window where consulting the AI is worth a
  // round-trip? Three shapes, and no others:
  //
  //   something the AI does not control is on the stack — the counterspell
  //     and removal window, which is the whole reason 0.4.0 exists
  //   the player is ATTACKING, stack empty — removal before damage and the
  //     combat trick window (0.4.2 Y8)
  //   the player's end step with an empty stack — the classic "hold up mana
  //     all turn, then use it" window, and it costs one call per turn
  //
  // Its OWN turn and its own spells are the action queue's job, not this. If
  // the AI were consulted while holding priority over its own spell it could
  // respond to itself forever.
  //
  // 0.4.2 Y8 — the combat window was MISSING, and had been since 0.4.0.
  // `aiHasResponseWindow` opened an ambient window only at the player's end
  // step, so the AI could never answer an attacker before combat damage: by
  // the time it got a window the damage was already dealt. `dummyAi`'s own
  // reasoning string says "Removing X before damage", which was unreachable,
  // and no combat trick had ever been demonstrated in a driven game
  // (PROJECT_STATE §5, carried from 0.4.1 X4).
  //
  // Gated on creatures ACTUALLY attacking, not merely on the step: an empty
  // declare-attackers step has nothing to respond to, and the whole point of
  // this predicate is that it must not buy a model round-trip for a window
  // where there is nothing to do. `canRespond` still runs after it, so the AI
  // is only asked when it also holds something castable.
  //
  // 3A — the predicate is `aiHasResponseWindow` in services/tableSeats.js:
  // `state` is the deciding seat's VIEW, in which it is `ai`: "its own turn"
  // is `activePlayer === 'ai'`, the combat window is "something is attacking
  // ME" through the stored defender (`attackersAimedAt`; at two seats every
  // attacker on the other field, as before), and the end-step window opens
  // at every OTHER seat's end step (§8.5: the response policy is what keeps
  // a pod's three end steps affordable).

  // The AI holds priority and could act. Replaces the "Ask AI to Respond"
  // button: the AI is asked because it holds priority, not because the human
  // volunteered to be blown out.
  //
  // 0.51.0 — `faceOnly`: the POKER FACE's run (the loop arms it with the
  // same pre-delay as an ask). The seat could have answered this window as
  // far as anyone can see, but its model will not be asked — it holds
  // nothing it could cast, or it is sitting the turn out — so the window is
  // shown as an asked one: this thinking state for a drawn pause, then the
  // asked window's own pass line. One run, one set of flags, one window
  // check: a pause that loses its window stands down like any run.
  const runAiResponse = async ({ seat = 'ai', faceOnly = false } = {}) => {
    // 0.8.0 S2 — `live` is this seat's VIEW: the real state for the opponent,
    // the mirror for an AI in the player's seat, in which it is "ai".
    const real = gameStateRef.current || gameState;
    const live = liveFor(seat);
    if (live?.priorityPlayer !== 'ai') return;
    // 0.51.0 — fix pass 2: the flags this run raises are ITS OWN — the
    // responding flag holds this run's token (still truthy for the loop's
    // gates) and the thinking flag the token `raiseThinking` hands back — and
    // every way out lowers only what it still owns (`standDown`), the
    // responding flag FIRST: a render the thinking flag's fall triggers must
    // never find the flag of a run that is over still held (the loop would
    // auto-pass the window's next AI holder instead of asking it).
    const owner = { seat, faceOnly };
    aiRespondingRef.current = owner;
    const thinker = raiseThinking(seat);
    const gen = tableGenRef.current;
    // 0.51.0 — the poker face's clock: thinking state up → decision applied.
    const thinkFrom = Date.now();
    const standDown = () => {
      if (aiRespondingRef.current === owner) aiRespondingRef.current = false;
      lowerThinking(thinker);
    };
    // The asked window's pass: its line, the flags down, the pass.
    const passAsAsked = () => {
      addLog(`${labelFor(seat)} passes priority.`);
      standDown();
      passPriorityFor(seat);
    };
    try {
      // 3A (§8.5, §0.4 M12) — a non-active seat's window under
      // 'practice-for-responses' is the practice actor's, on the view; every
      // model call carries `{ seat, persona, responsePolicy }` as its options
      // argument (3C reads it into the capture; 4C acts on the policy).
      const persona = personaFor(seat);
      const responsePolicy = responsePolicyOf(real, seat);
      // 0.51.0 — under 'llm-relevant' (the default for a seat with a model) a
      // window that does not concern the seat is the practice actor's too
      // (services/aiTurnSkip.js `responseWindowRelevant`, on the seat's view).
      const irrelevant = responsePolicy === 'llm-relevant' && !responseWindowRelevant(live);
      const byPolicy = (responsePolicy === 'practice-for-responses' && real?.activePlayer !== seat) || irrelevant;
      // 0.51.0 — the poker face. Who decides this KIND of window when the
      // seat really decides it: its model, unless the policy gives every such
      // window to the practice actor (or the seat has no model). The pause a
      // window without that decision is held for (`faceHold`) is the decider's
      // own: a model's latency, drawn from the seat's real asks; a practice
      // seat's, which is next to nothing. A model seat's practice-only window
      // waits nothing beyond the pre-delay, exactly as its real answers do.
      const modelDecides = seatHasModel(seat) && !(responsePolicy === 'practice-for-responses' && real?.activePlayer !== seat);
      const faceHold = async () => {
        if (!pokerFaceTiming(real) || !publiclyCouldAct(real, seat)) return true;
        const ms = modelDecides || !seatHasModel(seat) ? pokerFaceMs(seat, 'response', { model: modelDecides }) : 0;
        record('ai-skip', { seat, skip: 'pokerFace', window: 'response', ms, step: real?.currentPhase ?? null });
        const held = await pokerFaceWait(seat, ms, s => `${responseWindowKey(s, seat)}:${s?.priorityPlayer}`);
        if (tableGenRef.current !== gen) return false;   // the replacement board owns its own flags
        if (!held) standDown();                           // the window moved: the loop reads it afresh
        return held;
      };
      if (faceOnly) {
        if (!(await faceHold())) return;
        passAsAsked();
        return;
      }
      if (!byPolicy) noteLlmCall(seat, 'response');
      else if (irrelevant && getAiConfig(seat)?.provider !== 'practice') noteAiSkip(seat, 'responseByRelevance', { step: real?.currentPhase ?? null });
      const windowKey = responseWindowKey(real, seat);
      // 0.51.0 — the cap binds a model seat too, as a backstop (its own
      // double-ask is fixed: one ask per window, `settleResponseRun`).
      // 0.51.0 fix pass — and it counts the responses that came to NOTHING
      // in this window (`settleResponseRun` adds one when a run ends with
      // the window unchanged), not every ask: an end step in which the seat
      // casts two instants, each resolving back to the same empty stack, is
      // two plays, and the third ask used to be passed with "refused 2
      // times" though nothing had been refused.
      // 0.51.0 — the poker face: the capped pass writes the ORDINARY pass
      // line ("refused N times" told the table the seat had been trying to
      // act); the count and who was refused are the capture's.
      const refused = practiceResponseAsksRef.current[windowKey] || 0;
      if (refused >= (byPolicy ? 3 : 2)) {
        record('ai-skip', { seat, skip: 'refusalCap', refused, by: byPolicy ? 'practice' : 'model', step: real?.currentPhase ?? null });
        // 0.51.0 — fix pass 2: held for the decider's pause first, like every
        // pass the table answers: an instant pass here, on a window the seat
        // had already been asked in twice, said exactly that.
        if (!(await faceHold())) return;
        passAsAsked();
        return;
      }
      // 0.51.0 — the poker face: a window its model WOULD be asked in had it
      // concerned the seat (`irrelevant` — whether it holds an answer is part
      // of that rule, and its hand is nobody's business) is held for a
      // model's pause before the practice actor answers it.
      if (byPolicy && modelDecides && !(await faceHold())) return;
      // A real decision, for the pauses: the model's, or a practice seat's own.
      const decided = !byPolicy || !seatHasModel(seat);
      // 0.51.0 — fix pass 2: its own refused actions go to its model alone
      // (`takeRefusals`), never through the public log.
      const res = byPolicy
        ? generateDummyResponse(liveFor(seat))
        : await queryAiResponse(apiKey, promptViewOf(live, seat), persona, { seat, persona, responsePolicy, talkLevel: talkLevelRef.current, signal: matchAbortRef.current.signal, refusals: seatHasModel(seat) ? takeRefusals(seat) : [] });
      if (tableGenRef.current !== gen) return;   // the replacement board owns its own flags
      let actions = (res.actions || []).filter(Boolean);
      // 0.51.0 — the seat sits out the rest of this turn (its model said so).
      // 0.51.0 fix pass — on ANOTHER seat's turn only. A sit-out recorded on
      // the seat's own turn was honoured by its own declare-attackers and
      // second-main decisions too (`aiDecisionSkipOf`), so a response window
      // in its main phase cost it the attack it had not yet declared; the
      // prompt no longer offers it there (gemini.js), and a model that says
      // it anyway has passed priority, nothing more.
      const sitsOut = res.passThrough === 'endOfTurn' && real?.activePlayer !== seat;
      if (sitsOut) notePassThrough(seat, 'response');
      // 0.51.0 — fix pass 2: A LIST THAT WOULD COME TO NOTHING IS A PASS.
      // Every action refused, or only mana taps that pay for nothing
      // (`responseDryRun`, the run's own steps on the seat's view): run, it
      // wrote "responds!", showed the seat executing and passed with no
      // line — three things only an asked seat that held a castable card
      // could produce. It is answered as the pass it is, its refusals go to
      // the seat alone (`noteRefusals`), and the per-window cap counts it as
      // the run that came to nothing it would have been.
      if (actions.length > 0) {
        const dry = responseDryRun(liveFor(seat), actions, { tokensData, sandboxMode });
        if (!dry.acts) {
          noteRefusals(seat, dry.notes);
          practiceResponseAsksRef.current[windowKey] = (practiceResponseAsksRef.current[windowKey] || 0) + 1;
          record('queue', { note: `${labelFor(seat)}'s response came to nothing — answered as a pass (${dry.notes.length} refusal(s), kept private)` });
          actions = [];
        }
      }
      // 0.51.0 — fix pass 2: a health transition is announced at the next
      // turn change (`queueAiHealth`), never inside the window it was learnt in.
      queueAiHealth(res.failure);
      sayPlayLine(res.dialogue, seat, actions);
      if (decided) noteThinkTime(seat, 'response', Date.now() - thinkFrom);
      if (actions.length > 0) {
        addLog(`${labelFor(seat)} responds!`);
        if (aiRespondingRef.current === owner) aiRespondingRef.current = false;
        executeAiActionList(actions, { isResponse: true, seat });   // takes the thinking flag over
        return;
      }
      // 0.51.0 — the poker face: a sit-out passes with the ordinary line
      // (it is recorded — `passThroughSet` — not announced).
      passAsAsked();
    } catch (e) {
      if (tableGenRef.current !== gen) return;
      console.error(e);
      // 0.51.0 — fix pass 2: the ordinary pass line ("could not decide a
      // response" was written only after a real ask); the error is the
      // capture's.
      record('ai-error', { seat, purpose: 'response', message: String(e?.message || e) });
      passAsAsked();
    } finally {
      if (tableGenRef.current === gen && aiRespondingRef.current === owner) aiRespondingRef.current = false;
    }
  };

  // Phase controller. "Next Step" is a priority pass now — with an empty
  // stack and the opponent passing too, that ends the step exactly as before.
  const handleProgressPhase = () => {
    if (gameState?.isSearchingLibrary || gameState?.isBrainstorming || pendingDecisionOf(gameState)) return;
    const live = gameStateRef.current || gameState;
    // If the PLAYER holds priority, the pass goes through regardless of what
    // the AI is doing — priority is theirs to give up, and refusing here is
    // what turned a stop on the AI's turn into an unrecoverable deadlock.
    if (live?.priorityPlayer !== 'player' &&
        (isAiThinkingRef.current || isAiExecutingRef.current)) return;

    // Untap grants nobody priority, and the passive-phase automation owns it.
    // Without this the button would be dead for a beat at the top of a turn.
    if (!live?.priorityPlayer) {
      recordHistory();
      setGameState(progressPhase(live));
      return;
    }
    // 0.7.20 ZC — "Next Step" in your own undeclared declare attackers step
    // IS the declaration: whatever is marked attacks, and nothing marked is
    // "no attackers". If the declaration stacked triggers the step holds for
    // them (the funnel refuses to leave with a non-empty stack) and the loop
    // takes over; otherwise the pass goes through as it always did.
    if (!sandboxMode && live.priorityPlayer === 'player' && declarationPending(live, 'player')) {
      // 0.51.0 — the shared entries builder, so a banded mark keeps its band
      // here too (this path used to drop `proposedBandId`).
      const result = commitAttackers('player', proposedDeclarationEntries(live, 'player'));
      if ((result?.state?.stack || []).length > 0) return;
    }
    passFromTable();
  };

  // Arena-style "pass priority to a later step": advance one phase at a time
  // up to the clicked step, firing upkeep triggers we pass through and halting
  // early if something lands on the stack. Player's own turn, forward-only.
  // The ribbon hands back a GROUP key ('combat'), not a step — clicking the
  // combat chip means "pass priority up to the start of combat".
  const handleJumpToPhase = (groupKey) => {
    if (gameState?.isSearchingLibrary || gameState?.isBrainstorming || pendingDecisionOf(gameState)) return;
    if (isAiThinkingRef.current || isAiExecutingRef.current) return;
    let state = gameStateRef.current || gameState;
    if (!state || state.activePlayer !== 'player') return;
    const targetKey = firstStepOfGroup(groupKey) || groupKey;
    // EDHREC cluster 542 — the walk follows the turn as it is laid out
    // (engine/phases.js `stepsAhead`): an additional phase puts steps the
    // printed order holds earlier ahead of the one in progress, and the walk
    // ends on the first step of the clicked chip, never past it.
    const distance = stepsAhead(state).indexOf(targetKey) + 1;
    if (distance <= 0) return;
    // A ruling the player trips must land in the game log (0.4.3 rule 3):
    // the funnel refuses to leave a step while the stack is occupied, and a
    // silently dead ribbon click reads as a bug.
    if ((state.stack || []).length > 0) {
      setGameState(prev => ({
        ...prev,
        logHistory: [...prev.logHistory, '[Rules] Cannot skip ahead while something is on the stack — resolve it first.']
      }));
      return;
    }
    // Review of the play report 2026-10-27 fix — the funnel will not leave
    // declare blockers while a defender still owes its declaration, so this
    // click did nothing and left a junk undo snapshot behind. Say what the
    // window waits for instead, as the table's other pass controls do.
    if (blockWindowHolds(state)) { noteBlockWindowPass(state); return; }
    recordHistory();
    // Same funnel as every other step exit (0.4.4 A1) — this used to fire
    // upkeep triggers with its own hand-rolled copy, which is the third list
    // the funnel exists to remove.
    for (let i = 0; i < distance; i++) {
      const before = state;
      state = advanceStepFrom(state);
      if ((state.stack || []).length > 0) break; // needs resolution first
      if (state.activePlayer !== before.activePlayer) break;
      // EDHREC cluster 542 — a question a step parked on the way (the untap
      // step of an additional beginning phase asking which land untaps) is
      // answered before the walk goes any further.
      if (pendingDecisionOf(state)) break;
      // EDHREC cluster 148 (review) — a creature a requirement compels
      // attacked as the walk declared: the combat is the table's to play.
      if (!anyAttackers(before) && anyAttackers(state)) break;
    }
    setGameState(state);
  };

  const handleSkipToEnd = () => handleJumpToPhase('end');

  // Asynchronous Sequential AI Action Runner.
  //
  // `isResponse` marks a priority-window response rather than the AI's own
  // turn. The difference is the stack guard below: on its own turn the queue
  // must WAIT while something resolves, but a response exists precisely
  // because there is something on the stack. Found by driving a game — the
  // AI logged "AI responds!" and then parked its queue forever, because the
  // player's spell it was answering was the thing blocking it.
  // 3A — a queue PARKED on a resolution (a tutor's search, a Brainstorm, a
  // look, a request the funnel answered) resumes for the seat its entries are
  // TAGGED with (`queueSeatOf`) — never for a default, which handed the rest
  // of the AI-played player's queue, or a pod seat's, to the identity view
  // after a tutor. The one resume path; the three resume sites call it.
  const resumeAiQueue = () => {
    const queue = aiActionQueueRef.current || [];
    if (queue.length === 0) return;
    // Wave-4 fix pass (problem 2) — resume the tagged seat's OWN entries;
    // another seat's parked remainder stays in the queue (`parkQueueFor`
    // puts it back after every write) and is resumed on its own turn round
    // the loop. At two seats `queueForSeat` is the whole queue.
    // SECOND fix pass (problem 1) — `adoptUntagged` FIRST, so the entries the
    // run is handed ARE the entries the queue holds: ownership is by identity
    // from here on, and a pre-tag entry cannot be copied into a run that then
    // never consumes the original (the resume would arm itself on it forever).
    const seat = queueSeatOf(queue, aiQueueSeatRef.current);
    const shared = adoptUntagged(queue, seat);
    if (shared !== queue) { aiActionQueueRef.current = shared; setAiActionQueue(shared); }
    executeAiActionList(queueForSeat(shared, seat), { seat });
  };

  // Wave-5 fix pass (adversarial review of 5bb24cc, problem 1) — THE WAKE-UP.
  //
  // The defect: every exit that leaves entries in the shared queue sets
  // `isAiExecuting` from `parkedQueue(...).length > 0` — the flag that says
  // "a queue is parked, do not ask anyone for a fresh decision"
  // (`triggerAiDecision` is gated on it) — and then scheduled NOTHING. The
  // only wake-up in this file was the one `setTimeout` inside
  // `resumeAiQueueIfIdle`, which a RESOLUTION or an answered request reaches.
  // So a run that ended with another seat's remainder parked, and an empty
  // stack, left the table flagged busy with nobody scheduled to run it and
  // nothing due to resolve: no AI seat is asked for a decision until some
  // unrelated resolution happens along. The PASS_PHASE exit is the proof
  // case — its updater returns early whenever the stack is non-empty, so
  // when control reaches that exit the stack is PROVABLY empty, and the note
  // above it has said what that costs since 3A: "Parked with an empty stack,
  // nothing wakes it and the AI's turn hangs — a driven game reproduced that
  // within two turns." Two seats holding queue entries at once is not
  // theoretical: a four-seat pod capture recorded `AI yields the queue —
  // PLAYER still has 1 parked entry` inside a 49-second run. That one
  // self-healed because the stack was busy; the empty-stack variant cannot.
  //
  // Widened, not introduced, by the ownership fix: once a park removes only
  // the RUN's own list, a response run's exit hands the same seat's parked
  // turn queue back instead of destroying it — the right thing to do, and one
  // more shape that needs a wake-up.
  //
  // The slot is single. `resumeAiQueueIfIdle` arms through here too, so a
  // resolution and an exit racing produce ONE resume, not two runs racing
  // over the same entries. What the timer itself does is exactly what the old
  // `setTimeout(resumeAiQueue, …)` did — no new idle test, so the two-player
  // beat is unchanged: a resume that meets a busy stack re-parks and the
  // resolution wakes it, as before.
  //
  // SECOND fix pass (adversarial review of the above) — the single slot came
  // with two holes of its own, and both are the same shape as the hang it
  // closed: a wake-up that is not scheduled, or one that fires into a run.
  //
  //   problem 4 — an arm raised while a timer is pending was DROPPED. The
  //     losing interleaving: an exit arms at t0; a resolution's updater at
  //     t0+790 empties the stack and its `armQueueResume` is swallowed; the
  //     pending timer fires at t0+792, BEFORE the ref-sync effect commits, so
  //     `gameStateRef.current.stack` still reads non-empty; the run re-parks
  //     on the busy-stack guard, which arms nothing; the real stack is empty
  //     and no wake-up is left. Rare — a few milliseconds out of ~800 — and
  //     terminal. A swallowed arm is remembered now, and a timer that would
  //     bail hands it on (`queueResumeMissedRef`).
  //   problem 5 — the cancel in `executeAiActionList` is at ENTRY ONLY, so
  //     the first pass's claim that a wake-up "can never fire into a run
  //     already going" was false: a run awaits `delayFor('action')` between
  //     every pair of entries, and any resolution in that window re-arms.
  //     A resumed run does not remove the entries it was handed until it
  //     parks, so the timer could hand the SAME objects to a second run.
  //     `aiRunOwnsQueued` is that hazard exactly — a run in flight whose own
  //     list is still in the shared queue — and nothing wider.
  const cancelQueueResume = () => {
    queueResumeMissedRef.current = false;
    if (!queueResumeRef.current) return;
    clearTimeout(queueResumeRef.current);
    queueResumeRef.current = null;
  };
  // Is a run in flight over entries this queue still holds? The token is set
  // at `executeAiActionList`'s entry and cleared by `parkQueueFor`; a token
  // left behind by a run the dev `load` verb abandoned is stale by its
  // generation, so it can never gate the next board's queue.
  const aiRunOwnsQueued = () => runOwnsQueued(aiRunRef.current, aiActionQueueRef.current, tableGenRef.current);
  const armQueueResume = () => {
    if (queueResumeRef.current) { queueResumeMissedRef.current = true; return; }
    queueResumeMissedRef.current = false;
    const gen = tableGenRef.current;
    queueResumeRef.current = setTimeout(() => {
      queueResumeRef.current = null;
      // The dev `load` verb replaced the board this queue was decided for.
      if (tableGenRef.current !== gen) return;
      const missed = queueResumeMissedRef.current;
      queueResumeMissedRef.current = false;
      // (problem 5) The run owns these entries; its own exit arms the next
      // wake-up, and this one waits rather than executing them twice.
      if (aiRunOwnsQueued()) { armQueueResume(); return; }
      // 0.51.0 — fix pass 2: …nor while a DECISION holds the table — a
      // response being asked, the thinking flag up, a poker-face pause in
      // flight (`queueResumeWaits`). The resumed run cleared that seat's
      // thinking flag as it started (and re-parked on the busy stack), and
      // the loop then auto-passed the seat — and every AI window after it —
      // while the pause still held the responding flag. A parked remainder
      // loses nothing by waiting the beat out.
      if (queueResumeWaits({ responding: !!aiRespondingRef.current, thinking: isAiThinkingRef.current,
        pauses: Object.keys(aiSkipRef.current.faceWaits || {}).length })) { armQueueResume(); return; }
      // (problem 4) This wake-up cannot run the queue — `runNext`'s
      // busy-stack guard would re-park it at once, arming nothing — and it
      // swallowed another one on the way in. Hand that arm on. Only when an
      // arm was actually swallowed: with no arm to carry, a resume that meets
      // a busy stack goes through and re-parks exactly as it always has, so
      // the ordinary beat is untouched.
      if (missed && (gameStateRef.current?.stack || []).length > 0) { armQueueResume(); return; }
      resumeAiQueue();
    }, delayFor('queueResume', transitionInvolvesHuman(gameStateRef.current)));
  };

  // Wave-4 fix pass (adversarial review of 3A, problem 2) — the ONE write
  // through which a run leaves the shared queue. `rest` is what this seat has
  // left to do (empty when the run is over); every OTHER seat's parked
  // entries are appended back, because a run may consume only what it owns.
  // Before this every exit was `setAiActionQueue([])` and a second seat's
  // response list silently destroyed a first seat's parked remainder — one
  // queue, one loop, N seats, but not one OWNER. Returns the new queue; the
  // ref is synced here as well as by its effect, so this is the ONE place
  // that decides what the queue holds and a park cannot read a value one
  // commit behind its own previous write.
  //
  // This is reachable at TWO seats, not only in a pod, and it is the one
  // visible two-player change of this pass: the AI in the player's chair
  // answering a response window used to wipe the opponent's parked
  // remainder, and the phase automation then asked the opponent for a FRESH
  // decision. `windfall-symmetry` shows it — the game log is byte-identical
  // (the AI plays the same cards either way), the dev trace loses the three
  // lines of that redundant decision cycle and the table-talk panel one
  // flavour line. Measured, not predicted; enumerated in the commit message.
  //
  // SECOND fix pass (problem 1) — and "what it owns" is the RUN's list
  // (`owned`), not everything carrying its TAG. The first pass deleted every
  // entry tagged `seat` that was not in `rest`, so the SAME seat's second run
  // — a response window answered while its turn queue sat parked — wiped that
  // parked queue on the way out. `parkedQueue` now removes `owned` by
  // IDENTITY and leaves the rest of the queue alone whoever it belongs to.
  //
  // WAVE-5 fix pass (nit 4) — `owned` has NO DEFAULT. It used to default to
  // `rest`, which is the OLD, wrong semantics ("I own only what I am
  // parking") — a seventh call site that omitted it would silently
  // re-introduce the defect this function exists to close, with the run's
  // already-consumed entries left in the shared queue forever and `foreign`
  // mis-counting them as somebody else's. There is no way to make a JS
  // argument required at compile time, so an omitted list throws where it
  // happens instead of corrupting the queue quietly; the source pin in
  // services/__tests__/tabletop-seats-source.test.js still counts the call
  // sites, but it is no longer the only thing standing in the way.
  // (Nit 5) — and the note names EVERY seat holding the remainder, not the
  // first tagged one; with a single holder the line is what it always was.
  const parkQueueFor = (seat, rest, owned) => {
    if (!Array.isArray(owned)) throw new TypeError('parkQueueFor: `owned` — the list this run was handed — is required');
    const live = aiActionQueueRef.current || [];
    const parking = Array.isArray(rest) ? rest : [];
    const next = parkedQueue(live, owned, parking);
    const foreign = next.length - parking.length;
    if (foreign > 0) {
      const holders = queueSeatsOf(next.slice(parking.length), seat);
      const who = holders.map(labelFor).join(' and ');
      record('queue', { note: `${labelFor(seat)} yields the queue — ${who} still ${holders.length > 1 ? 'have' : 'has'} ${foreign} parked entr${foreign === 1 ? 'y' : 'ies'}` });
      if (parking.length === 0) aiQueueSeatRef.current = queueSeatOf(next, seat);
    }
    aiActionQueueRef.current = next;
    setAiActionQueue(next);
    // SECOND fix pass (problem 5) — and this is where a run STOPS being in
    // flight. Every exit `runNext` has goes through here (the source pin
    // enumerates them and asserts there is no other), so the one write a run
    // leaves the shared queue through is also the one place the run token is
    // dropped; a new exit that forgets it would have to skip this function,
    // which is the thing this function exists to make impossible. The
    // busy-stack park is why the clear cannot be inferred from the queue's
    // contents: it re-parks the run's OWN remaining objects, so `owned` is
    // still in the queue after the run has stopped.
    aiRunRef.current = null;
    return next;
  };

  // Wave-5 fix pass (problem 1) — a RUN'S EXIT: the park, the flag AND the
  // wake-up, in one place, because the three are one decision. Whatever is
  // left in the shared queue when this run walks away is somebody's work that
  // nothing else is scheduled to do, so the flag that says "a queue is
  // parked" and the timer that runs it are set together or not at all. The
  // four exits that end a run — the completion, the mid-run elimination
  // flush, the declare-attackers hand-over and the PASS_PHASE exit — go
  // through here; the two exits that park ON A RESOLUTION (the busy-stack
  // guard and `shouldPause`) do not, because the resolution they are waiting
  // for is their wake-up and `resumeAiQueueIfIdle` is where it comes from.
  const parkRunExit = (seat, owned, rest = []) => {
    const next = parkQueueFor(seat, rest, owned);
    setIsAiExecuting(next.length > 0);
    if (next.length > 0) armQueueResume(); else cancelQueueResume();
    return next;
  };

  const executeAiActionList = async (actionsList, { isResponse = false, seat = 'ai' } = {}) => {
    // 0.8.0 S2 — `seat` is whose chair this queue plays. Reads go through
    // `liveFor(seat)` and writes through `setSeatState(seat, …)`; between
    // them the action vocabulary is the opponent's, whichever seat it is.
    // 3A — and every entry is tagged with it (`tagQueue`), so a parked
    // remainder knows its seat; the ref is the tag's fallback.
    aiQueueSeatRef.current = seat;
    // Faceoff 2026-09-14 — before anything is applied: mana taps that pay for
    // nothing are dropped (engine/tapPlan.js dry-runs the list on the seat's
    // view). Only a FRESH list, whose entries carry no seat tag yet: a resumed
    // run's entries were pruned when they first arrived, and its identity
    // with the shared queue must not be disturbed.
    // 0.51.0 fix pass — a dry run that fails proves nothing about the taps:
    // the list runs as the model sent it (this sits before the run token and
    // the flags, so a failure here used to leave the thinking flag up).
    if (actionsList.every(entry => untagAction(entry) === entry)) {
      try {
        const { actions: kept, dropped } = pruneUnspentTaps(liveFor(seat), actionsList, { tokensData, sandboxMode });
        if (dropped.length > 0) {
          // 0.51.0 — fix pass 2: the seat's own business (`noteRefusals`).
          noteRefusals(seat, [droppedTapsNote(dropped)]);
          actionsList = kept;
        }
      } catch (error) {
        console.error('pruneUnspentTaps failed — the list runs unpruned', error);
      }
    }
    // SECOND fix pass (problem 1) — the list this run OWNS, tagged once and
    // held for the run's whole life: every `parkQueueFor` below gives back
    // exactly these entries and touches nothing else in the shared queue. A
    // response run's list is in no queue, so it takes nothing away; a resumed
    // run's list IS the queue's own objects (`adoptUntagged` then
    // `queueForSeat`; `tagQueue` returns an already-tagged entry unchanged),
    // so identity removes exactly what it ran.
    const owned = tagQueue(actionsList, seat);
    const gen = tableGenRef.current;
    // Faceoff 2026-09-15 — how many steps an attack declared early has been
    // moved forward (engine/attackTiming.js); bounded so a step that will not
    // advance cannot loop.
    // Wave-5 fix pass (problem 1) — a run is going, so any wake-up armed for
    // the parked queue is CANCELLED: two runs over one queue would execute
    // whatever they share twice. This run's own exit re-arms if it leaves
    // anything behind (`parkRunExit`), so nothing is lost by cancelling.
    // SECOND fix pass (problem 5) — the cancel is the ENTRY half only. A
    // wake-up armed by a resolution DURING this run (there is an await
    // between every pair of entries) is refused by `aiRunOwnsQueued` at the
    // timer instead, which is where the other half had to go.
    cancelQueueResume();
    // 0.51.0 — a RESPONSE run names its seat: while it is in flight the
    // priority loop neither asks that seat again nor auto-passes for it in
    // the window it is answering (the double-ask fix, `settleResponseRun`).
    // 0.51.0 fix pass — and names that WINDOW (`responseRunHolds`): the key
    // of the real table as the run starts, so the loop's wait ends the
    // moment the run changes the stack, whoever's object lands on top.
    const run = { gen, owned, responseSeat: isResponse ? seat : null,
      windowKey: isResponse ? responseWindowKey(gameStateRef.current || gameState, seat) : null };
    aiRunRef.current = run;
    // One undo snapshot covers the whole AI action segment
    beginUndoGroup();
    // 0.51.0 — fix pass 2: the run takes the thinking flag over from the
    // decision that handed it this list, token and all (`raiseThinking`).
    aiSkipRef.current.thinker = null;
    setIsAiThinking(false);
    setThinkingSeat(seat);
    setIsAiExecuting(true);

    // Wave-5 fix pass (the pod drive's flake) — THE REFUSAL LINE NAMES THE
    // SEAT THAT WAS REFUSED, and nothing relabels it afterwards.
    //
    // Two bugs met in one string. (1) The seat token was the literal `AI` for
    // every seat, twelve lines below a correct `labelFor(seat)` in this same
    // function — and the reason beside it is in the SEAT'S VIEW vocabulary
    // anyway (`validateAiAction(liveFor(seat), …)` says "the AI's" whichever
    // chair it validated for), so the whole line is a view's line and wants
    // the view's own relabelling, not a label pasted on the front.
    // (2) `setGameState` here is the auto-answer's LENS (see its definition
    // at the top of this component): a refusal written while a request
    // addressed to seat `ai` was being answered — the answering handlers
    // resume the AI queue inside `autoAnswerRef`'s try/finally, so this runs
    // with the lens set — had `chairUpdate(prev, 'ai', 'player', …)` applied
    // on top, and that LEGACY pair rewrote `AI` to `PLAYER`. Measured: a
    // `Chittering Witch` activation, a card only the `prosper` preset holds
    // and only seat ai2 was dealt, logged `Rejected PLAYER action`.
    //
    // So the write went through `rawSetGameState`: the queue is not a lensed
    // handler, and the ONE transposition the line wants is its own seat's.
    // 0.51.0 — fix pass 2: and now it is not written to the table at all —
    // it is the REFUSED SEAT'S ALONE. The reason named cards from its hidden
    // hand and appeared only in windows its model had been asked in, so it
    // goes to that seat's next prompt and to the capture (`noteRefusals`:
    // kept in the view's vocabulary for the prompt, relabelled there with
    // the seat's own transposition for the capture and the dev verb, never
    // by a lens), never to the public log.
    const noteRejection = (reason) => noteRefusals(seat, [refusalNote(reason)]);

    // The declaration is made: who blocks is told, and (CR 508.2) the seat
    // passes priority in its declare attackers step. The PASS_PHASE that
    // ends a declaring list takes it; so does a list that ends without one
    // (below, at the completion exit).
    const handOverAttack = () => {
      // 0.8.0 S2 — who blocks. A human defender is told; an AI defender
      // (the opponent, or the AI in the player's seat) is handled by the
      // combat effect, which also resolves the damage when both chairs
      // are automated.
      // 3A — "who blocks" is every seat something is AIMED AT (CR 509.1a,
      // the stored defender); the human is told only when one of them is
      // the human.
      const real = gameStateRef.current;
      const attacked = liveSeats(real).filter(s => s !== seat && attackersAimedAt(real, s).length > 0);
      const humanAttacked = attacked.some(s => seatIsHuman(real, s));
      // 0.51.0 — the control's real name: "Resolve Damage & Clash" is
      // the sandbox's; with the rules on the human confirms blocks.
      // Play report 2026-10-27 — and with the rules on, the attacked human
      // is now HELD here in declare attackers whenever they could answer an
      // attacker (engine/stops.js `attackedStop`). Block… and the
      // double-click blocker exist only in declare blockers, and a
      // double-click here taps a mana creature, so the note says what this
      // step is for and leaves the gestures to the combat bar of the next.
      const note = !humanAttacked
        ? `System: ${labelFor(seat)} attackers are declared! The defending AI declares blockers.`
        : sandboxMode
          ? 'System: AI attackers are declared! Declare your blockers (click a creature, then Block…), then press "Resolve Damage & Clash".'
          : 'System: AI attackers are declared! Answer an attacker now if you can — an instant or an ability, before blocks — or pass. When the declare blockers step opens, choose your blockers, then press "Confirm Blocks".';
      // 0.51.0 fix pass — CR 508.2: once attackers are declared the
      // active player gets PRIORITY in the declare attackers step, and
      // the round goes the whole way round the table. This used to call
      // `progressPhase` straight into declare blockers, so after an AI
      // attacked nobody ever held priority here: the human's opponents'
      // Declare Attackers stop fired only after "no attackers" (where it
      // is useless), and an attacked AI seat never had its removal-
      // before-blocks window. The seat PASSES instead, and the round is
      // the priority loop's like any other — the human's stop or pass,
      // an attacked seat's response, and the ADVANCE_STEP into declare
      // blockers once every seat has passed. The attacker is not asked
      // again (`awaitingBlockers` in the phase automation; if priority
      // comes back to it, `idleDeclarationWindow` lets the loop pass for
      // it). Past the step, with a busy stack, or with priority already
      // elsewhere, the round is under way as it stands: just the note.
      setGameState(prev => {
        const noted = (s) => ({ ...s, logHistory: [...s.logHistory, note] });
        if (normalizeStep(prev.currentPhase) !== 'declareAttackers' ||
            (prev.stack || []).length > 0 || prev.priorityPlayer !== seat) return noted(prev);
        const { state, action } = passPriority(prev.holdingPriority ? { ...prev, holdingPriority: false } : prev);
        return noted(action === PASS_RESULT.ADVANCE_STEP ? progressPhase(state) : state);
      });
    };
    // 0.51.0 — fix pass 2: did this run declare attackers? A list that ends
    // with its declaration — no PASS_PHASE after it, which the prompt
    // allows — used to leave the table in declare attackers with priority on
    // the attacker and nothing scheduled to move it.
    let declaredThisRun = false;

    const runNext = async (index, currentQueue) => {
      // 3A — the board this queue was decided for is gone (the dev `load`
      // verb); the verb reset the flags, so this simply stops.
      if (tableGenRef.current !== gen) return;
      if (index >= currentQueue.length) {
        // 0.51.0 — fix pass 2: the run declared attackers and ended there,
        // still holding priority over an empty stack in its declare
        // attackers step: the declaration is complete, and the hand-over a
        // PASS_PHASE would have made is made here.
        const ended = liveFor(seat);
        if (!isResponse && declaredThisRun && normalizeStep(ended?.currentPhase) === 'declareAttackers' &&
            ended?.activePlayer === 'ai' && ended?.priorityPlayer === 'ai' && (ended?.stack || []).length === 0 &&
            (ended?.aiBattlefield || []).some(c => c.attacking)) {
          record('queue', { note: `${labelFor(seat)}'s declaration ended its list — the declare attackers round is handed over` });
          handOverAttack();
        }
        // Wave-4 fix pass (problem 2) — `isAiExecuting` stays TRUE while
        // another seat's remainder is parked: that flag is what
        // `resumeAiQueueIfIdle` reads when the stack next clears, and a queue
        // parked with it false is a queue nothing ever wakes.
        parkRunExit(seat, owned);
        endUndoGroup();
        // 0.51.0 — a response run that put nothing on the stack (every action
        // refused, or only mana tapped) changed nothing the priority loop
        // watches, so the loop will not come back to this window on its own:
        // the run settles it. (One that cast or activated left through the
        // `shouldPause` park, and that stack change re-ran the loop.)
        // 0.51.0 fix pass — the settle is asked once the WHOLE run is over,
        // whichever exit it took (below, after `runNext(0, owned)`).
        return;
      }
      // 3A (§0.4 R7) — a seat that left the game mid-queue (CR 800.4a: its
      // spells ceased, its permanents left) decides nothing more; the rest
      // of its queue is flushed. The parked case is the effect below.
      if (isEliminated(gameStateRef.current, seat)) {
        record('queue', { note: `${labelFor(seat)} left the game — its queue is flushed` });
        parkRunExit(seat, owned);
        endUndoGroup();
        return;
      }

      // Check if stack has items. If so, pause and wait for resolution!
      // A RESPONSE is exempt: it is being cast at the thing on the stack.
      const currentStack = gameStateRef.current?.stack || [];
      if (!isResponse && currentStack.length > 0) {
        parkQueueFor(seat, currentQueue.slice(index), owned);
        return;
      }

      // Validate (and possibly normalize) the raw model action before applying
      // (3A — the entry's seat tag is the queue's bookkeeping, not the model's
      // vocabulary: stripped before the validator reads the action).
      const rawAction = untagAction(currentQueue[index]);
      // Faceoff 2026-09-15 — a DECLARE_ATTACK from the seat's own main phase
      // means "go to combat and attack".
      //
      // Faceoff 2026-09-16 — AT A POD, THE WALK IS THE TABLE'S, NOT THIS
      // RUN'S. The first cut passed priority once and re-entered here after
      // a beat, which advances the step at two seats (one pass ends the
      // step) and does nothing of the kind at four: a pass hands priority to
      // the next seat, the priority loop's auto-passes carry the table to
      // the next step, and by then this run had spent its three re-entries
      // and validated the declaration in Begin Combat — nine refusals in
      // round 2, every attack the models declared from a main phase. So the
      // seat passes priority from its own window (the other seats get the
      // main-phase windows a PASS_PHASE gives them, CR 505.5), parks the
      // declaration and everything after it, and lets the resume timer bring
      // the run back: each wake-up lands here again while the table is
      // still walking (the pass is then a no-op — priority is elsewhere)
      // and parks again, until the declare-attackers step, where
      // `attackWantsCombat` is false and the declaration validates where it
      // belongs. A beginning-of-combat trigger parks on its resolution
      // through the busy-stack guard above like any stack. If the turn has
      // moved past combat the validator says so, as before.
      if (rawAction?.type === 'DECLARE_ATTACK' && attackWantsCombat(liveFor(seat))) {
        setGameState(prev => {
          if ((prev.stack || []).length > 0 || prev.priorityPlayer !== seat || prev.activePlayer !== seat) return prev;
          const { state } = passPriority(prev);
          return normalizeStep(prev.currentPhase) === 'main1'
            ? { ...state, logHistory: [...state.logHistory, `${labelFor(seat)} moves to combat to attack.`] }
            : state;
        });
        parkRunExit(seat, owned, currentQueue.slice(index));
        return;
      }
      const validation = validateAiAction(liveFor(seat), rawAction);
      if (!validation.ok) {
        noteRejection(validation.reason);
        await runNext(index + 1, currentQueue);
        return;
      }
      let action = validation.action;
      // How many queue entries this step consumes. 1 for everything except
      // the attack batch below.
      let consumed = 1;

      // 0.7.20 ZC / CR 508.1 — consecutive DECLARE_ATTACKs are ONE
      // declaration. Gather them, validate each against the same committed
      // state, and apply the batch through the shared declaration so every
      // attack trigger stacks together and the player's response window opens
      // once, after all of them — not between each pair, as the per-action
      // path did (the queue paused on `stackGrew` after every attacker).
      if (action.type === 'DECLARE_ATTACK') {
        const batch = [action];
        let look = index + 1;
        while (look < currentQueue.length && currentQueue[look]?.type === 'DECLARE_ATTACK') {
          const v = validateAiAction(liveFor(seat), untagAction(currentQueue[look]));
          if (v.ok) {
            batch.push(v.action);
          } else {
            noteRejection(v.reason);
          }
          look += 1;
        }
        consumed = look - index;
        // 4A (§6.2) — the fold carries the pair the VALIDATOR resolved
        // (`defender`, `walkerId`; 3B), not just `target`. `target` alone
        // round-trips at two seats — the executor's `attackEntryOf` reads a
        // seat id back out of it — but a walker id says nothing about which
        // seat controls it, so a pod's declaration had to re-derive what the
        // validator had already decided.
        action = {
          type: 'DECLARE_ATTACKERS',
          attackers: batch.map(a => ({
            cardId: a.cardId, target: a.target, defender: a.defender, walkerId: a.walkerId,
            // EDHREC cluster 121 — a band the seat named.
            ...(a.band != null ? { band: a.band } : {})
          }))
        };
      }

      // Decouple PASS_PHASE control flow to progress phase and reset flags simultaneously
      if (action.type === 'PASS_PHASE') {
        // 0.51.0 — "done for the whole turn" (services/aiTurnSkip.js): noted
        // FIRST, before the attackers hand-over below, so a declaration that
        // ends with the pass-through skips the second main phase as well.
        // Outside the updater (StrictMode double-runs updaters).
        const doneForTurn = action.until === 'endOfTurn';
        // 0.51.0 fix pass — with the hand as it stood when the seat decided
        // (the validator keeps only `until`, so the stamp is read off the
        // raw entry; a list nobody stamped reads the hand now, as before).
        if (doneForTurn && !isResponse) notePassThrough(seat, 'turn', rawAction?.passThroughAt);
        // If the AI just declared attackers, hand over so the player can
        // declare blockers and resolve combat damage before play continues.
        //
        // 0.4.0 W1: it now advances into DECLARE BLOCKERS before stopping,
        // rather than parking in a single `combat` phase. That is where the
        // player's decision actually belongs, and it is the step W2 will hang
        // the combat-trick priority window off.
        const liveState = liveFor(seat);
        if (isCombatStep(liveState?.currentPhase) &&
            (liveState?.aiBattlefield || []).some(c => c.attacking)) {
          handOverAttack();
          parkRunExit(seat, owned);
          endUndoGroup();
          return;
        }

        setIsAiExecuting(true);
        await new Promise(resolve => setTimeout(resolve, delayFor('passPhase', transitionInvolvesHuman(gameStateRef.current))));
        if (tableGenRef.current !== gen) return;
        // Set from inside the functional update below, which is the only place
        // that sees committed state (architecture rule 11). Read after it, to
        // record the dropped pass — see the note under the update.
        let stackBusy = false;
        setGameState(prev => {
          // A step cannot end while something is on the stack. The guard at
          // the top of runNext is supposed to catch this, but it reads
          // gameStateRef, and the documented shouldPause race means the ref
          // still shows an empty stack when the spell the AI just cast has
          // not been committed yet. Reading `prev` here reads COMMITTED
          // state, so it cannot be stale.
          //
          // Shipped bug this fixes, live since long before 0.4.0 and only
          // made visible by the priority loop: the AI cast a spell, the phase
          // advanced straight past it, and the spell resolved one or two
          // steps later. In a driven game an AI Brainstorm cast in main2
          // resolved during the PLAYER'S main phase on the following turn.
          // Auto-resolve used to paper over it by resolving on a timer no
          // matter what the phase was.
          if ((prev.stack || []).length > 0) { stackBusy = true; return prev; }

          // 0.4.0 W4: "I'm done with this phase" IS a priority pass. It used
          // to call progressPhase directly, which skipped the player's window
          // on the AI's turn entirely — the one place a Counterspell or a
          // combat trick most wants to be cast.
          //
          // The stack is empty here (guard above), so passPriority can only
          // hand over or end the step, never resolve. That is what keeps this
          // free of the async resolution the shouldPause race would break.
          if (prev.priorityPlayer !== seat) return prev;
          // 0.8.0 S2 — the player's declare-attackers step is turn-based
          // until the declaration is made (0.7.20 ZC); a queue that ends the
          // step without one has declared "no attackers".
          // EDHREC cluster 148 (review) — for every seat: an AI seat that
          // holds its creatures back still declares, so a creature a
          // requirement compels attacks (Dragon's Rage Channeler with
          // delirium, a goaded creature, Toski).
          let base = prev;
          if (!sandboxMode && declarationPending(prev, seat)) {
            base = declareAttackers(prev, seat, [], { tokensData }).state;
            if ((base.stack || []).length > 0) return base;
          }
          const { state, action } = passPriority(base);
          // 0.51.0 — the AI poker face: ONE line for every pass, however it
          // was decided. "(done for this turn)" told every reader — the human
          // and, through the RECENT MOVES log, every other seat's model — that
          // this seat had chosen to sit the turn out; the choice is in the
          // capture (`passThroughSet`), never in the public log.
          if (action === PASS_RESULT.ADVANCE_STEP) {
            const nextState = progressPhase(state);
            return {
              ...nextState,
              logHistory: [...nextState.logHistory, `${labelFor(seat)} passes priority / phase.`]
            };
          }
          return {
            ...state,
            logHistory: [...state.logHistory, `${labelFor(seat)} passes priority.`]
          };
        });
        // When the stack guard above fires, the pass IS dropped — the queue
        // clears below and the AI's "I'm done" is lost. That is deliberate,
        // and re-queueing it here is a trap I walked into and backed out of:
        // a parked queue is only ever resumed by resumeAiQueueIfIdle, which
        // runs on a RESOLUTION, and the resolution that emptied the stack has
        // usually already happened during the second we spent awaiting. Parked
        // with an empty stack, nothing wakes it and the AI's turn hangs — a
        // driven game reproduced that within two turns.
        //
        // Dropping is safe because the priority loop now passes for the AI
        // whenever an object is on the stack (see engine/stops.js), so the
        // stack drains without the queue, and the phase-automation effect
        // re-asks once the AI's window reopens. It costs one extra decision.
        if (stackBusy) record('queue', { note: 'PASS_PHASE dropped — the stack was still busy' });
        parkRunExit(seat, owned);
        endUndoGroup();
        return;
      }

      // 0.51.0 — fix pass 2: an action the executor would only REFUSE
      // (`refusedOnly`: a refusal note, no public line, nothing stacked) is
      // skipped without the action beat, as a validator refusal always was:
      // a refused list then takes no longer than the pass it amounts to,
      // and its refusals go to the seat alone.
      const before = liveFor(seat);
      let dry;
      try { dry = applyAiAction(before, action, { tokensData, sandboxMode }); } catch { dry = null; }
      if (refusedOnly(before, dry)) {
        noteRefusals(seat, dry.notes);
        await runNext(index + consumed, currentQueue);
        return;
      }

      await new Promise(resolve => setTimeout(resolve, delayFor('action', transitionInvolvesHuman(gameStateRef.current))));
      if (tableGenRef.current !== gen) return;

      // 0.3.2 T4: the state transition lives in engine/aiExecutor.js. What
      // stays here is what is not a state transition — the queue, the timers
      // and the executing flags (architecture rule 3: extract AROUND
      // Tabletop's state model, do not rewrite it).
      // 0.6.8 N3 — flushSync, because this decision cannot wait for a lazy
      // commit.
      //
      // `shouldPause` used to be assigned INSIDE the updater and read on the
      // very next line. React runs updaters lazily, so the read usually saw the
      // stale `false` and the queue ran straight on — which is why a landfall
      // trigger could sit unresolved on the stack while the AI tapped lands and
      // paid for spells. The engine has reported the flag correctly since the
      // PLAY_LAND fix; nothing could hear it.
      //
      // flushSync commits the update before returning, so the read below is of
      // a value that actually exists. It is safe here for the reason it is
      // usually unsafe elsewhere: this runs in an async queue callback, never
      // during render, and the queue applies roughly one action per second, so
      // forcing a synchronous commit costs nothing worth measuring.
      //
      // The toasts moved OUT of the updater in the same change. StrictMode
      // double-invokes updaters in development, so firing them in there showed
      // every AI toast twice — harmless, but it is a side effect in what is
      // supposed to be a pure function, and it is the same impurity that made
      // the flag unreadable.
      let res = null;
      flushSync(() => {
        setSeatState(seat, prev => {
          res = applyAiAction(prev, action, { tokensData, sandboxMode });
          return res.state;
        });
      });
      res?.toasts.forEach(t => toast(seat === 'ai' ? t.message : swapLogLine(t.message, seat, 'ai'), t.kind));
      // 0.51.0 — fix pass 2: what it refused is the seat's (`noteRefusals`).
      if (res?.notes?.length) noteRefusals(seat, res.notes);
      if (action.type === 'DECLARE_ATTACKERS') declaredThisRun = true;

      if (res?.shouldPause) {
        parkQueueFor(seat, currentQueue.slice(index + consumed), owned);
        return;
      }

      await runNext(index + consumed, currentQueue);
    };

    // 0.51.0 fix pass — the WHOLE run, awaited: each step awaits the next
    // (the same order as before — nothing ran after a tail call), so this
    // settles once the run has left through whichever exit it took.
    //
    // A step that failed — an action shape the validator or the executor
    // could not handle — used to reject a promise nobody held: the token
    // stayed set (for a response run the loop then neither asked nor passed
    // for the seat, for as long as its window stood) and the flag stayed up.
    // It leaves through the ordinary exit now, with a line in the log; the
    // rest of its list is dropped, as a refusal would drop it.
    try {
      await runNext(0, owned);
    } catch (error) {
      if (tableGenRef.current === gen) {
        console.error(error);
        record('queue', { note: `${labelFor(seat)}'s action list stopped on an error — ${error?.message || error}` });
        rawSetGameState(prev => ({ ...prev, logHistory: [...prev.logHistory, `System: ${labelFor(seat)} could not finish its actions — the rest are dropped.`] }));
        if (aiRunRef.current === run) parkRunExit(seat, owned);
        endUndoGroup();
      }
    }
    // …and a RESPONSE run that left the window it answered still open —
    // everything refused, only mana tapped, a pass, a failed step, a park
    // that changed no stack — settles it (`settleResponseRun`). One whose
    // cast changed the stack is past its window: the loop re-ran on that
    // commit and answers the new one.
    if (isResponse) settleResponseRun(seat, run);
  };

  // Anything the opponent says — the line that comes back with a play, an
  // event taunt, a reply to the player — goes to Table Talk (0.6.1). There is
  // no separate strategist panel any more, so this is the one place the player
  // has to look. Repeats of the last line are dropped: a model that returns
  // the same flourish for three actions in a row should not spam the window.
  //
  // 5A (the four-seat series, plan §10.4, §0.4 P2/M13) — ONE CONVERSATION,
  // EVERY SEAT. 3A's `TABLE_TALK_SEATS` no-op is lifted: a line from any AI
  // seat posts under its own name and is HEARD by every other seat (each in
  // its own transcript); the ADDRESSEE RESOLVER (`services/tableTalk.js`)
  // then picks AT MOST ONE seat to answer it — the persona named, else the
  // seat the play hurt, else the seat whose turn is next, else round-robin;
  // never the speaker, never a departed seat, never one that already replied
  // this turn, never the acting seat — under the per-seat latch, the table
  // cap and the cooldown (`talkAllowance`), which switch themselves off at
  // two live seats. So a duel is exactly 0.8.0 S4's conversation and a pod is
  // a table, not a transcript. Every line is recorded in the dev audit
  // (`window.__chuckle.chatAudit`) by turn, seat and kind.
  const chatTurn = (st) => st?.turnNumber ?? 0;
  // Fix round 1 (verifier 1, problems 2 and 4) — A POD STAYS A POD. Every
  // pod-only rule in this conversation — the witness rule, the resolver for a
  // human's `@Table`, the typing delay, `talkAllowance`'s table cap and
  // cooldown — keys on the table AS SEATED (`seatsOf`), never on the live
  // count. The 0.8.0 duel these rules are switched off for is a game SEATED
  // with two (§13.3 rule 11: a two-player rule gates on `seatsOf(state)
  // .length`, never on who sits where), so nothing two-player moves; and a
  // four-seat table that has shrunk to two live seats keeps the caps the
  // driver's `--chat-audit` (5B) asserts over the WHOLE game. Keying on the
  // live count did two wrong things at once: the caps switched off mid-game
  // (reactive lines 192 ms apart after the second departure) and the
  // two-seat branch of `maybeTaunt` hard-coded the `ai` seat as the speaker
  // — in a shrunken pod a corpse that had already said its parting line.
  const isPodTable = (st) => !!st && seatsOf(st).length > 2;
  // The size `talkAllowance` decides on: the table as seated. Its option is
  // named for the live count because at a table that never shrinks the two
  // are the same number; here the seated count is what keeps a pod's caps
  // binding after a departure (above), and a duel's exemption is unchanged.
  const talkTableSize = (st) => seatsOf(st).length;
  const tableTalkSeats = (st) => seatsOf(st).map(seat => ({ seat, short: seatShortOf(st, seat) }));
  const isMutedSeat = (seat) => mutedSeatsRef.current.includes(seat);
  const canSpeak = (st, seat) => !!st && seatIsAi(st, seat) && !isEliminated(st, seat) && tauntsEnabledRef.current && !isMutedSeat(seat);
  const noteAudit = (seat, kind, { to = null, text = '' } = {}) => {
    const st = gameStateRef.current || gameState;
    const turn = String(chatTurn(st));
    const audit = chatAuditRef.current;
    audit.turns[turn] = { ...(audit.turns[turn] || {}), [seat]: ((audit.turns[turn] || {})[seat] || 0) + 1 };
    const kinds = audit.kinds[turn] = audit.kinds[turn] || {};
    kinds[seat] = { ...(kinds[seat] || {}), [kind]: ((kinds[seat] || {})[kind] || 0) + 1 };
    if (kind === 'reply' || kind === 'taunt') audit.reactive[turn] = (audit.reactive[turn] || 0) + 1;
    audit.chain.push({ turn: Number(turn), seat, kind, to, text: String(text).slice(0, 120), at: Date.now() });
    if (audit.chain.length > 400) audit.chain.splice(0, audit.chain.length - 400);
  };
  const noteRefused = (seat, reason) => {
    const st = gameStateRef.current || gameState;
    const refused = chatAuditRef.current.refused;
    refused.push({ turn: chatTurn(st), seat, reason, at: Date.now() });
    if (refused.length > 400) refused.splice(0, refused.length - 400);
  };
  // One transcript entry (§10.4): `speaker` is left OUT for the human (the
  // panel's fallback names the chair, as it always has) and is the persona's
  // short for an AI seat — the same word the panel used to derive.
  const chatEntry = (seat, text, { kind = 'play', to = null } = {}) => {
    const st = gameStateRef.current || gameState;
    const human = seatIsHuman(st, seat);
    return {
      seat, role: chatRoleOf(seat),
      ...(human ? {} : { speaker: getOpponent(personaFor(seat)).short }),
      to, turn: chatTurn(st), kind, text
    };
  };
  // §8.2 — the one-liners `compileChatPrompt` renders for a pod instead of
  // four boards: who the others are, their life, their board size, their
  // commander.
  const othersFor = (st, seat) => opponentsOf(st, seat).map(s => ({
    short: seatShortOf(st, s),
    life: st[zoneKey(s, 'Life')],
    boardSize: (st[zoneKey(s, 'Battlefield')] || []).length,
    commander: st[zoneKey(s, 'CommanderCard')]?.name || st[zoneKey(s, 'CommandZone')]?.commander?.name || null
  }));
  // Play report 2026-10-27 — and what is going on right now, read off the
  // REAL state (the prompt's own state is a seat view, which swaps the asked
  // seat into the `ai` chair): whose turn it is by name — the view's id
  // printed "Turn: ai" on ai3's own turn — and the public stack and combat
  // lines (`chatSituationOf`): ai3 read "phase: declareBlockers" as blocks
  // skipped while Swords to Plowshares sat on the stack at its Chatterfang
  // and the human's blocks were still to come.
  const tableNowFor = (st, seat) => ({
    turn: st?.activePlayer ? (st.activePlayer === seat ? 'yours' : seatShortOf(st, st.activePlayer)) : null,
    situation: chatSituationOf(st, seat, s => seatShortOf(st, s))
  });

  const sayInChat = (text, seat = 'ai', { kind = 'play', to = null } = {}) => {
    // 0.7.4 T5 — the mute button's actual jurisdiction. It used to gate only
    // the rare event-taunt tributary (maybeTaunt) while every per-play line
    // arrived here ungated — the icon flipped and nothing changed, which is
    // exactly "does not appear to do anything". Flavor only: replies to the
    // player's own messages go through handleChatSend, deliberately ungated.
    if (!tauntsEnabledRef.current) return;
    const st = gameStateRef.current || gameState;
    if (!st || isEliminated(st, seat) || isMutedSeat(seat)) return;
    const line = String(text || '').trim();
    if (!line) return;
    // 0.8.0 S4 — a line from the AI in the player's seat is posted under its
    // own name on the player's side of the panel.
    const entry = chatEntry(seat, line, { kind, to });
    setChatHistory(prev => (prev[prev.length - 1]?.text === line ? prev : [...prev, entry]));
    rememberTableTalk(seat, line);
    noteAudit(seat, kind, { to, text: line });
    lastPlaySeatRef.current = seat;
    // WHO answers (§10.4 item 2): at most one seat. At two live seats the
    // resolver's answer is the one other seat — 0.8.0's reply, pinned.
    const turn = chatTurn(st);
    const target = resolveAddressee(tableTalkSeats(st), line, {
      speaker: seat,
      hurt: hurtSeatRef.current.turn === turn ? hurtSeatRef.current.seat : null,
      nextSeat: nextSeatAfter(st, st.activePlayer),
      repliedThisTurn: seatsOf(st).filter(s => lastTableTalkTurnRef.current[s] === turn),
      eliminated: seatsOf(st).filter(s => isEliminated(st, s)),
      acting: st.activePlayer
    });
    if (target) replyAcrossTable(target, line, { from: seat });
  };

  // 0.29.0 — a remark that rode a decision, posted only if the table-talk
  // level lets it through (every one when chatty; when selective, only one
  // that rode a spell, an ability or an attack, at most
  // SELECTIVE_PLAY_LINES_PER_TURN per seat per turn; none when quiet).
  const sayPlayLine = (text, seat, actions) => {
    if (!String(text || '').trim()) return;
    const st = gameStateRef.current || gameState;
    // A TURN, not the round `chatTurn` counts: each seat's own turn and an
    // extra turn start the tally again.
    const turn = `${st?.turnNumber ?? 0}:${st?.activePlayer ?? ''}${st ? extraTurnTag(st) : ''}`;
    const tally = playLinesRef.current.turn === turn ? playLinesRef.current : (playLinesRef.current = { turn, bySeat: {} });
    if (!playLineAllowed(talkLevelRef.current, { actions, linesThisTurn: tally.bySeat[seat] || 0 })) {
      noteRefused(seat, `table talk ${talkLevelRef.current}: nothing worth a remark`);
      return;
    }
    tally.bySeat[seat] = (tally.bySeat[seat] || 0) + 1;
    sayInChat(text, seat);
  };

  // 0.8.0 S4 — each AI seat keeps its OWN transcript: its lines as `ai`, the
  // other voice as `player`. Two contexts, so neither persona is ever shown
  // the other's instructions or told it said something it did not.
  // 3A — every OTHER seat of the table hears the line (§10.4 item 1), each
  // in its own transcript, keyed by seat id.
  // Play report 2026-10-27 — …stamped with WHO said it (`from`, the seat's
  // short name). A pod transcript holds three other voices, and the prompt
  // printed every one under the human's name, Liliana's "looks lonely
  // without anyone to block" included. At two seats the one other voice is
  // the speaker the prompt already names, so a duel reads as it did.
  const rememberTableTalk = (seat, line) => {
    const ctx = seatChatRef.current;
    const st = gameStateRef.current || gameState;
    const heard = st ? { role: 'player', from: seatShortOf(st, seat), text: line } : { role: 'player', text: line };
    ctx[seat] = [...(ctx[seat] || []), { role: 'ai', text: line }].slice(-16);
    seatsOf(st).filter(s => s !== seat).forEach(other => {
      ctx[other] = [...(ctx[other] || []), heard].slice(-16);
    });
  };

  // Table talk across the table: when one seat speaks, the seat the resolver
  // chose (if an AI) answers in its own persona from its own transcript — at
  // most once per turn, so a chatty model cannot turn a game into a
  // transcript. Flavor only, like every other line in the panel.
  //
  // 5A — in a POD the reply is DELAYED 1.5–4 s with the typing indicator
  // (`replyDelay`: the `chatReply` beat plus a deterministic jitter; 0 at
  // Table Speed 'instant') and counted against the table cap and the 6 s
  // cooldown. At two live seats it posts as soon as it is composed, exactly
  // as 0.8.0 shipped it — the caps never bind there and the deterministic
  // scenario captures are taken at 'normal', so a delayed duel reply would
  // move a chat bubble across the cut.
  const replyAcrossTable = (seat, heard, { from = null } = {}) => {
    const st = gameStateRef.current || gameState;
    if (!st || !canSpeak(st, seat)) return;
    const turn = chatTurn(st);
    if (lastTableTalkTurnRef.current[seat] === turn) return;
    const pod = isPodTable(st);
    const now = Date.now();
    const allowance = talkAllowance(talkRecordRef.current, { turn, now, liveSeats: talkTableSize(st) });
    if (!allowance.ok) { noteRefused(seat, allowance.reason); return; }
    lastTableTalkTurnRef.current[seat] = turn;
    talkRecordRef.current = noteTalkLine(talkRecordRef.current, { turn, now });
    const persona = personaFor(seat);
    const speaker = from ? seatShortOf(st, from) : getOpponent(personaFor(seat === 'player' ? 'ai' : 'player')).short;
    const wait = pod
      ? replyDelay(`${seat}|${turn}|${heard}`, { speed: tableSpeedRef.current, involvesHuman: true, liveSeats: talkTableSize(st) })
      : 0;
    const gen = tableGenRef.current;
    const go = () => {
      if (tableGenRef.current !== gen) return;
      const live = gameStateRef.current || gameState;
      if (!canSpeak(live, seat)) return;
      setTyping(seat, true);
      noteLlmCall(seat, 'chat');
      const options = { ...(pod ? { speaker, others: othersFor(live, seat), seat, persona, ...tableNowFor(live, seat) } : { speaker, seat, persona }), signal: matchAbortRef.current.signal };
      // Play report 2026-10-27 — `sayInChat` has already put the heard line
      // in this transcript, and the prompt prints it again as the line being
      // answered: a pod's reply prompt carried it twice. The last entry is
      // dropped when it IS that line. A duel's prompt is left as it was.
      const transcript = seatChatRef.current[seat] || [];
      const last = transcript[transcript.length - 1];
      const history = pod && last?.role === 'player' && last.text === heard ? transcript.slice(0, -1) : transcript;
      queryAiChat(apiKey, promptViewOf(liveFor(seat), seat), history, heard, persona, options)
        .then(res => {
          const line = String(res?.reply || '').trim();
          if (!line || tableGenRef.current !== gen) return;
          rememberTableTalk(seat, line);
          setChatHistory(prev => [...prev, chatEntry(seat, line, { kind: 'reply', to: from })]);
          noteAudit(seat, 'reply', { to: from, text: line });
        })
        .catch(() => {})
        .finally(() => setTyping(seat, false));
    };
    if (wait > 0) setTimeout(go, wait); else go();
  };

  // AI Connection trigger
  // Two-way chat (0.2.2 Q6): player message → AI reply. Flavor only; the
  // reply string is never routed near the mutation pipeline.
  //
  // 5A (§10.4) — WHOM the human is talking to. The address chip (`to`) or an
  // `@Name` in the text picks one persona; `@Table` hands the resolver the
  // message and it answers with exactly ONE seat — the persona named, else
  // the seat whose play or attack was most recent, else the active AI, else
  // round-robin. A human message never fans out to three model calls. At two
  // seats the one opponent answers, exactly as before.
  const handleChatSend = async (text, { to = null } = {}) => {
    const st = gameStateRef.current || gameState;
    const userMsg = { seat: 'player', role: 'player', to, turn: chatTurn(st), kind: 'human', text };
    setChatHistory(prev => [...prev, userMsg]);
    noteAudit('player', 'human', { to, text });
    const pod = isPodTable(st);
    const addressed = to && seatIsAi(st, to) && !isEliminated(st, to) ? to : null;
    const target = !pod
      ? 'ai'
      : (addressed || resolveAddressee(tableTalkSeats(st), text, {
        speaker: 'player',
        hurt: lastPlaySeatRef.current,
        nextSeat: turnSeatOf(st) || nextSeatAfter(st, st.activePlayer),
        repliedThisTurn: [],
        eliminated: seatsOf(st).filter(s => isEliminated(st, s)),
        acting: null
      }));
    // The human's line is remembered even when nobody answers it (every AI
    // seat muted): a seat unmuted later would otherwise have a hole where the
    // human spoke. Not when an AI sits in the human's chair (the AI-vs-AI
    // harness): the spectator's typing is not that persona's line, and its
    // own transcript would show it as something it said.
    const heardByTable = pod && !seatIsAi(st, 'player');
    if (!target) { if (heardByTable) rememberTableTalk('player', text); return; }
    setTyping(target, true);
    try {
      noteLlmCall(target, 'chat');
      const persona = pod ? personaFor(target) : aiPersonality;
      const args = pod
        ? [promptViewOf(liveFor(target), target), seatChatRef.current[target] || [], text, persona, { others: othersFor(st, target), seat: target, persona, ...tableNowFor(st, target) }]
        : [st, chatHistory, text, persona, { seat: target, persona }];
      // Play report 2026-10-27 — the human's own line never entered a pod
      // transcript: only the reply was remembered, so every other seat heard
      // an answer to nothing, and the human's "I pass priority!" was gone
      // from the next prompt. Remembered HERE, before the wait (a chat reply
      // takes 18–39 s, and a play line remembered meanwhile must land after
      // it, not before). `args` keeps the transcript as it was — the memory
      // builds new arrays — so the line being answered is not printed twice.
      if (heardByTable) rememberTableTalk('player', text);
      const res = await queryAiChat(apiKey, ...args);
      if (pod) rememberTableTalk(target, res.reply);
      setChatHistory(prev => [...prev, chatEntry(target, res.reply, { kind: 'reply', to: 'player' })]);
      noteAudit(target, 'reply', { to: 'player', text: res.reply });
    } catch {
      setChatHistory(prev => [...prev, chatEntry(target, '*the aether crackles* …what was that?', { kind: 'reply', to: 'player' })]);
    } finally {
      setTyping(target, false);
    }
  };

  // Event taunts (0.2.2 Q6): on big moments (board wipe, commander cast,
  // player life < 10) push a one-liner into the chat. Rate-limited to one
  // per turn cycle and toggleable. Practice Mode uses canned pools; a
  // connected provider improvises off the same seed.
  //
  // 5A (§10.4 item 4) — WHO speaks it: the WITNESS (`witnessFor`) — a board
  // wipe: the seat that lost the most; a commander cast: one OTHER seat,
  // preferring a persona with a line for it; low life: the seat that dealt
  // the damage, else the healthiest. Still once per turn table-wide, and
  // counted against the table cap. At two live seats the opponent speaks it,
  // as it always has (a duel's voice is pinned).
  const maybeTaunt = (eventKind, seed, facts = {}) => {
    if (!tauntsEnabled) return;
    const st = gameStateRef.current || gameState;
    const turn = st?.turnNumber ?? 0;
    if (lastTauntTurnRef.current === turn) return;
    const pod = isPodTable(st);
    // Play report 2026-10-27 — a seat that has already answered someone this
    // turn is not the witness too: ai2 replied to "Rise, Meren" and then
    // taunted the same cast 3.7 s later. Another seat speaks, or nobody.
    const speakerSeat = pod
      ? witnessFor(eventKind, {
        ...facts,
        voices: seatsOf(st).filter(s => canSpeak(st, s) && lastTableTalkTurnRef.current[s] !== turn),
        eliminated: seatsOf(st).filter(s => isEliminated(st, s))
      })
      : 'ai';
    // A seat that has left the game never speaks again (§10.4 item 5). The
    // witness rule prunes departed voices and a seated-two table ends on a
    // loss, so this guard sits where the SPEAKER is chosen rather than in
    // the branch that chose it — it was the missing check that let a dead
    // seat taunt twice after its parting line (fix round 1, problem 2).
    if (!speakerSeat || !st || isEliminated(st, speakerSeat)) return;
    if (pod) {
      const now = Date.now();
      const allowance = talkAllowance(talkRecordRef.current, { turn, now, liveSeats: talkTableSize(st) });
      if (!allowance.ok) { noteRefused(speakerSeat, allowance.reason); return; }
      talkRecordRef.current = noteTalkLine(talkRecordRef.current, { turn, now });
    }
    lastTauntTurnRef.current = turn;
    const persona = pod ? personaFor(speakerSeat) : aiPersonality;
    // ONE addressee per line (§10.4, fix round 2 problem 3): the seat the
    // event is about — the wipe's caster, the commander's owner, the seat
    // whose life fell — when it is a seat at this table other than the
    // speaker. A pod only: a duel's entries carry `to: null` as they did.
    const to = pod && facts.about && facts.about !== speakerSeat && seatsOf(st).includes(facts.about) ? facts.about : null;
    if (getAiConfig(speakerSeat)?.provider === 'practice') {
      const line = practiceTaunt(persona, eventKind);
      if (line) {
        setChatHistory(prev => [...prev, chatEntry(speakerSeat, line, { kind: 'taunt', to })]);
        noteAudit(speakerSeat, 'taunt', { to, text: line });
        if (pod) rememberTableTalk(speakerSeat, line);
      }
      return;
    }
    // Connected provider: improvise a short taunt off the event seed
    setTyping(speakerSeat, true);
    noteLlmCall(speakerSeat, 'chat');
    // Play report 2026-10-27 — `trigger: 'event'`: the seed is not a line
    // anyone said, and the prompt printed it under the human's name
    // ("<HUMAN>: [event: …]"), at a duel as much as at a pod.
    const args = pod
      ? [promptViewOf(liveFor(speakerSeat), speakerSeat), seatChatRef.current[speakerSeat] || [], `[event: ${seed || eventKind}]`, persona, { others: othersFor(st, speakerSeat), seat: speakerSeat, persona, trigger: 'event', ...tableNowFor(st, speakerSeat) }]
      : [st, chatHistory, `[event: ${seed || eventKind}]`, persona, { seat: speakerSeat, persona, trigger: 'event' }];
    queryAiChat(apiKey, ...args)
      .then(res => {
        setChatHistory(prev => [...prev, chatEntry(speakerSeat, res.reply, { kind: 'taunt', to })]);
        noteAudit(speakerSeat, 'taunt', { to, text: res.reply });
        if (pod) rememberTableTalk(speakerSeat, res.reply);
      })
      .catch(() => {})
      .finally(() => setTyping(speakerSeat, false));
  };

  const triggerAiDecision = async (currentState = gameState, { seat = 'ai' } = {}) => {
    // 0.51.0 — a window the seat has nothing to do in, or one it already
    // said it is done with this turn, is answered here: no thinking flag, no
    // stagger, no model call. The pass goes through the SAME PASS_PHASE path
    // a model's pass takes — a pending declaration is declared as none, the
    // busy-stack guard and the pass beat apply, the log line is the same —
    // and the run sets `isAiExecuting` synchronously, so the phase effect
    // cannot fire twice. Practice seats take it too: their answer here was
    // always a pass, minus the stagger.
    //
    // 0.51.0 — …unless the POKER FACE is on and the seat publicly could have
    // acted (a card in hand, something untapped, a commander to cast): then
    // the window looks like a decision — the same thinking state, held for a
    // pause drawn from the seat's own real decisions (`pokerFaceMs`) — and
    // only then passes, so how fast it passes never says whether it had a
    // play. A seat with visibly nothing passes at once, as a person would.
    const skip = aiDecisionSkipOf(currentState, seat);
    if (skip) {
      noteAiSkip(seat, skip.kind, { step: currentState?.currentPhase ?? null, reason: skip.reason });
      const real = gameStateRef.current || gameState;
      if (pokerFaceTiming(real) && publiclyCouldAct(real, seat)) {
        // 0.51.0 — fix pass 2: the flag is this pause's own (`raiseThinking`),
        // and its stand-down lowers it only while it still is. The pause is
        // the stagger a real decision waits plus a latency drawn from the
        // real ones (`pokerFaceMs`); `wait` is the stagger part, for the capture.
        const thinker = raiseThinking(seat);
        const faceGen = tableGenRef.current;
        const wait = delayFor('stagger', transitionInvolvesHuman(real));
        const ms = pokerFaceMs(seat, 'turn', { realWait: wait });
        record('ai-skip', { seat, skip: 'pokerFace', window: 'turn', ms, wait, step: currentState?.currentPhase ?? null });
        const held = await pokerFaceWait(seat, ms, s => `${turnKeyOf(s)}:${s?.currentPhase}:${s?.priorityPlayer}:${(s?.stack || []).length}`);
        if (tableGenRef.current !== faceGen) return;   // a new board owns its own flags
        if (!held) { lowerThinking(thinker); return; }   // the window moved: the phase automation asks again
      }
      executeAiActionList([{ type: 'PASS_PHASE' }], { seat });
      return;
    }
    const thinker = raiseThinking(seat);
    const gen = tableGenRef.current;

    // Stagger brief visual wait to make AI feel thoughtful
    await new Promise(resolve => setTimeout(resolve, delayFor('stagger', transitionInvolvesHuman(gameStateRef.current || currentState))));
    if (tableGenRef.current !== gen) return;
    // 0.51.0 — a real decision: how long it held the thinking state is what
    // the poker face draws its pauses from (`noteThinkTime`).
    // 0.51.0 — fix pass 2: from the end of the stagger — the latency the
    // model adds, the one unit both kinds share (`pokerFaceHistory`); a
    // pause waits the stagger itself and then a drawn latency.
    const askFrom = Date.now();

    try {
      // 0.8.0 S2 — `currentState` is already this seat's view; the prompt
      // gets the log re-labelled for it and the persona that sits there.
      // 3A (§0.4 M12) — and the options argument every query takes.
      const persona = personaFor(seat);
      noteLlmCall(seat, 'actor');
      // 0.51.0 fix pass — the seat's hand as it decides, from the REAL state
      // with the real seat: a pass-through in this list stands against THIS
      // hand, not the one its PASS_PHASE finds after the list's own spells
      // have resolved (`notePassThrough`).
      const decided = passThroughRecord(gameStateRef.current || gameState, seat, gen);
      // 0.51.0 — fix pass 2: its own refused actions, to it alone (`takeRefusals`).
      const response = await queryGeminiAi(apiKey, promptViewOf(currentState, seat), persona,
        { seat, persona, responsePolicy: responsePolicyOf(gameStateRef.current || currentState, seat), talkLevel: talkLevelRef.current, signal: matchAbortRef.current.signal, refusals: takeRefusals(seat) });
      if (tableGenRef.current !== gen) return;
      // 0.7.16 — the outage reaches the GAME LOG, which is the surface a player
      // scrolls back through. The toast raised in gemini.js is gone in 4.2s and
      // is `pointerEvents: none`; on its own it is missable, and this failure
      // repeats for as long as the backend is down. Logged on the transition
      // only — `announce` is null for the second and later failures of one
      // outage, so nine failed calls put ONE line in the log, not nine.
      // 0.51.0 — fix pass 2: held for the next turn change (`queueAiHealth`):
      // an own-turn ask happens only in a window with a play in it.
      queueAiHealth(response.failure);
      // 0.51.0 — fix pass 2: a remark rides only a list that will DO
      // something the table sees (a land, a spell, an attack — an attack
      // declared from a main phase moves to combat whatever follows); a list
      // that comes to nothing is a pass, and a remark on it said the seat
      // had been asked, i.e. had a play (`playLineAllowed` drops a pass's).
      const listed = (response.actions || []).filter(Boolean);
      const remarkActs = listed.some(a => a.type === 'DECLARE_ATTACK') ||
        responseDryRun(liveFor(seat), listed, { tokensData, sandboxMode }).acts;
      sayPlayLine(response.dialogue, seat, remarkActs ? listed : []);

      // Execute response list sequentially.
      // Triage pass, 0.9.2 — `.filter(Boolean)`, the guard `runAiResponse`
      // has above and this path did not. A falsy entry in a model's list is
      // refused by the validator ("Malformed action.") but it reaches the
      // shared QUEUE first, and there a non-object entry belongs to nobody
      // and to everybody: `queueForSeat` reads `tagOf(null) ?? seat`, so
      // every seat claims it, and `parkedQueue` removes it by `Set`
      // membership, so one seat's park deletes another seat's copy along
      // with its own. Two seats reach that shape whenever an AI plays the
      // human's chair. One list, one owner: keep the nulls out.
      // 0.51.0 fix pass — every pass-through in it carries `decided`, set
      // here whatever the reply held (a model cannot supply its own).
      noteThinkTime(seat, 'turn', Date.now() - askFrom);
      executeAiActionList((response.actions || [{ "type": "PASS_PHASE" }]).filter(Boolean)
        .map(a => (a?.type === 'PASS_PHASE' && a.until === 'endOfTurn' ? { ...a, passThroughAt: decided } : a)), { seat });
    } catch (e) {
      if (tableGenRef.current !== gen) return;
      console.error(e);
      // 0.51.0 — fix pass 2: the seat passes as a failed model's fallback
      // does (and as an idle window does) — "System Error: AI failed to
      // parse strategic movements." was written only after a real ask, in a
      // window with a play in it, and left the window to be asked again.
      // The error is the capture's.
      record('ai-error', { seat, purpose: 'actor', message: String(e?.message || e) });
      lowerThinking(thinker);
      executeAiActionList([{ type: 'PASS_PHASE' }], { seat });
    }
  };

  const handleCompleteLibrarySearch = ({ assignments: picked, newLibrary, declined = false }) => {
    // EDHREC cluster 314 — Archdruid's Charm: a land find goes to the battlefield, tapped.
    const assignments = routeLandFinds(picked, librarySearch.slotConfig);
    if (!searchSelectionLegal(Object.values(assignments || {}).flat(), librarySearch.cardFilter)) {
      notifyRule('The selected cards do not satisfy this search’s requirements.');
      return;
    }
    recordHistory();
    // EDHREC cluster 315 — another player's library, and a face-down exile, complete through the shared entry path.
    if (librarySearch.afterSearchEffects || (assignments?.battlefield || []).some(shouldDeferLibraryEntry) || librarySearch.libraryOwner || librarySearch.faceDownExile || librarySearch.grantPermission) {
      // EDHREC cluster 532 — and where the cards not taken go (`restTo`, Thief of Sanity).
      const request = Object.fromEntries(['card','newStack','mode','lookedIds','lookLibraryOwner','libraryOwner','faceDownExile','searchedBy','slotConfig',
        'sourceCardName','reveal','hideawayOf','grantPermission','afterSearchEffects','spellController','exileOnResolve','rebound','alsoGraveyard','restTo','targetCardId','targetEnteredAt','deferSpellDisposal'].filter(key => librarySearch[key] !== undefined)
        .map(key => [key, librarySearch[key]]));
      setLibrarySearch(CLOSED_LIBRARY_SEARCH);
      setGameState(prev => {
        const done = completeLibraryEntry(prev,
          { assignments, newLibrary, request: { ...request, declined }, controller: 'player' },
          { tokensData, ...(librarySearch.deferSpellDisposal ? { deferSpellDisposal: true } : {}) });
        return resumeAiQueueIfIdle(finishSpliceIfIdle(done));
      });
      return;
    }
    // 0.7.9 — landfall toast computed BEFORE the updater, from the existing
    // battlefield, because `enterBattlefield` fires landfall internally rather
    // than through the toast-emitting `triggerLandfall` binding. Same idiom as
    // handlePlayerPlayLand, and the reason step 5 below could be deleted
    // without the player losing the notification.
    if ((assignments?.battlefield || []).length > 0) {
      const preField = (gameStateRef.current || gameState)?.playerBattlefield || [];
      const landfallFired = [...new Set(preField.filter(c => hasRegisteredTrigger('landfall', c)).map(c => c.name))];
      if (landfallFired.length > 0) {
        toast(`Landfall: ${landfallFired.map(n => `"${n}"`).join(', ')} trigger${landfallFired.length > 1 ? 's' : ''} resolve${landfallFired.length > 1 ? '' : 's'}.`, 'trigger');
      }
    }
    setGameState(prev => {
      let updated = { ...prev };
      const logs = [...updated.logHistory];
      const card = librarySearch.card;

      if (!card) return prev;
      if (librarySearch.reveal) {
        for (const chosen of Object.values(assignments).flat()) {
          logs.push(`PLAYER reveals "${chosen.name}" from their library.`);
        }
      }

      // 1. Move assigned cards from assignments
      const battlefieldLands = assignments.battlefield || [];
      const handLands = assignments.hand || [];
      // 0.3.4 V1: four of the nine tutors in the top 200 put the card ON TOP
      // of the library rather than in hand — Vampiric, Enlightened, Mystical
      // and Worldly Tutor. The handler knew only battlefield and hand.
      const topCards = assignments.top || [];
      const graveyardCards = assignments.graveyard || [];
      // 0.7.19 — whose library this look-pick read. Only a `lookPick` request
      // can set it, and only Gonti, Lord of Luxury sets it to 'ai'; every tutor
      // and every earlier look-pick leaves it 'player' and takes the identical
      // path it took at 0.7.18.
      // 3A — a seat id (Gonti's opponent may be ai2); absent means the player's.
      const lookLibraryOwner = asSeat(librarySearch.lookLibraryOwner, 'player');

      // Find if battlefield slot is configured as tapped (default to true for basic ramp spells)
      const battlefieldSlot = librarySearch.slotConfig?.find(s => s.id === 'battlefield');
      const enterTapped = battlefieldSlot && battlefieldSlot.tapped !== undefined ? battlefieldSlot.tapped : true;

      // 0.7.9 — through the ENTRY FUNNEL, not a raw array push. This was the
      // one site in the app that put a permanent onto the battlefield without
      // calling `enterBattlefield`, so a fetched land's own entry rules were
      // never read: the reported Flooded Strand fetched a Savai Triome and it
      // arrived UNTAPPED, because tapped-ness came from the FETCHER's slot
      // config instead of the land. It costs more than tapped-ness — a fetched
      // Watery Grave never offered its pay-2-life choice and a fetched
      // Underground Mortuary never surveilled.
      //
      // `enterTapped ? true : undefined` is load-bearing: a hard `false` means
      // "force untapped", and passing it would re-enter the same bug through
      // the guard in enterBattlefield. `undefined` means "I am not forcing
      // tapped — read the land's own text", which is what a fetch does.
      //
      // The log line reads the PLACED card, never `enterTapped` — the request
      // is what we asked for, the card is what happened.
      // 0.8.5 — the stack is settled BEFORE the lands enter. Step 4 below used
      // to overwrite `updated.stack` with the snapshot taken when the search
      // opened (`newStack`, the searching ability already popped) AFTER the
      // entry funnel had run — so every trigger a fetched land pushed (a
      // landfall trigger, a fetched land's own ETB) was wiped off the stack.
      // Reported: Sakura-Tribe Elder fetched an Island, Tireless Provisioner's
      // landfall trigger was logged as pushed and never resolved. Seeding the
      // stack first lets the funnel push on top of it, which is the order the
      // rules give (CR 603.3: triggers are put on the stack the next time a
      // player would receive priority, above what is already there).
      updated = { ...updated, stack: librarySearch.newStack || prev.stack };
      if(librarySearch.mode!=='lookPick'&&!declined){
        updated=applyMutations({...updated,logHistory:logs.splice(0,logs.length)},[{type:'LIBRARY_SEARCHED',controller:'player'}],'player',{tokensData});
        logs.push(...updated.logHistory);updated={...updated,logHistory:[]};
      }
      battlefieldLands.forEach(land => {
        const handoff = logs.splice(0, logs.length);
        updated = enterBattlefield(
          { ...updated, logHistory: handoff }, land, 'player',
          { tokensData }, { tapped: enterTapped ? true : undefined, summoningSickness: false,
            // EDHREC cluster 140 — Neoform's "with an additional +1/+1 counter on it".
            ...(battlefieldSlot?.entryCounters ? { entryCounters: battlefieldSlot.entryCounters } : {}) });
        logs.push(...(updated.logHistory || []));
        updated = { ...updated, logHistory: [] };
        const placed = (updated.playerBattlefield || []).find(c => c.instanceId === land.instanceId);
        logs.push(`PLAYER puts "${land.name}" onto the battlefield ${placed?.tapped ? 'tapped' : 'untapped'}.`);
      });

      handLands.forEach(land => {
        updated.playerHand = [...updated.playerHand, land];
        logs.push(`PLAYER puts "${land.name}" into their hand.`);
      });

      graveyardCards.forEach(c => {
        updated.playerGraveyard = [...updated.playerGraveyard, c];
        logs.push(`PLAYER puts "${c.name}" into their graveyard.`);
      });

      // 0.7.7 W5 — hideaway's destination. Exiled face UP (this engine has
      // no face-down representation and says so at the compiler), tagged
      // with the permanent that hid it so its payoff can find exactly this
      // card. Deliberately NO castPermission: the card becomes playable only
      // when the payoff condition is met, and a permission with no expiry
      // would sit in the ghost hand from the moment it was hidden.
      //
      // 0.7.19 — Gonti, Lord of Luxury DOES stamp here, because the card prints
      // the permission in the same sentence. Exile is owner-keyed (CR 400.3),
      // so the pick goes to the LIBRARY OWNER's pile while the stamp records
      // who may cast it — routinely two different people, which is why
      // `castableFromExile` scans both piles.
      (assignments.exile || []).forEach(c => {
        const exKey = zoneKey(librarySearch.grantPermission ? lookLibraryOwner : 'player', 'Exile');
        updated[exKey] = [...(updated[exKey] || []),
          librarySearch.grantPermission
            // A stamped pick carries NO `hideawayOf`: that tag is the hideaway
            // payoff's key, and a card wearing both would answer a
            // GRANT_HIDEAWAY_CAST it was never hidden by.
            ? { ...c, castPermission: librarySearch.grantPermission }
            // EDHREC cluster 239 — face down, seen only by its hider.
            : hiddenAwayCard(c, librarySearch.hideawayOf || null, 'player')];
        logs.push(librarySearch.grantPermission
          ? `PLAYER exiles "${c.name}" and may cast it for as long as it remains exiled.`
          : librarySearch.hideawayOf ? 'PLAYER hides a card away face down.' : `PLAYER hides "${c.name}" away in exile.`);
      });

      // 0.6.0 E8c-3 — the split search's 'reveal' slot (Burning-Rune
      // Demon): the player found exactly two; the AI — the opponent — now
      // chooses which reaches the hand. Policy: the LOWER mana value goes
      // to the hand, the bigger card is denied it. The modal's `exact`
      // gate guarantees 0 or 2 here; 0 is Fail to Find (still shuffles).
      const revealed = assignments.reveal || [];
      if (revealed.length === 2) {
        const [low, high] = [...revealed].sort((a, b) => (a.cmc || 0) - (b.cmc || 0));
        updated.playerHand = [...updated.playerHand, low];
        updated.playerGraveyard = [...updated.playerGraveyard, high];
        logs.push(`[Trigger] "${librarySearch.sourceCardName}": PLAYER reveals "${revealed[0].name}" and "${revealed[1].name}" — the AI puts "${low.name}" into your hand and "${high.name}" into your graveyard.`);
      } else if ((librarySearch.slotConfig || []).some(s => s.id === 'reveal')) {
        logs.push(`[Trigger] "${librarySearch.sourceCardName}": PLAYER finds nothing — the search whiffs.`);
      }

      // 2. Apply the remaining library.
      //
      // 0.6.2 G2 — a look-pick is NOT a tutor. The modal only ever saw the top
      // N, so `newLibrary` is those N minus the pick, already shuffled by it;
      // they go on the BOTTOM and the rest of the library keeps the order it
      // had. Shuffling the whole library here — what a tutor correctly does —
      // would quietly destroy a scry or an Oracle of Mul Daya setup, and the
      // player would have no way to tell it had happened.
      if (librarySearch.mode === 'lookPick') {
        const lookedIds = new Set(librarySearch.lookedIds || []);
        // 0.7.19 — the leftovers go back to the library they came FROM, which
        // is not always the player's; reading `playerLibrary` here would have
        // moved the opponent's cards into the caster's deck.
        const lookLibKey = zoneKey(lookLibraryOwner, 'Library');
        const untouched = (prev[lookLibKey] || []).filter(c => !lookedIds.has(c.instanceId));
        updated[lookLibKey] = [...untouched, ...newLibrary];
        logs.push(newLibrary.length > 0
          ? `${labelFor(lookLibraryOwner)} puts ${newLibrary.length} card(s) on the bottom of their library in a random order.`
          : `${labelFor(lookLibraryOwner)} keeps nothing back — nothing goes to the bottom.`);
      } else {
        // Cards going ON TOP are placed AFTER the shuffle — that is the whole
        // point of Vampiric Tutor, and shuffling them in would silently turn
        // it into a random draw.
        updated.playerLibrary = newLibrary;
        logs.push(declined ? 'PLAYER declines to search their library.' : 'PLAYER shuffles their library.');
      }
      if (topCards.length > 0) {
        updated.playerLibrary = [...topCards, ...updated.playerLibrary];
        logs.push(`PLAYER puts ${topCards.length} card(s) on top of their library.`);
      }

      // 3. Move the search spell card to the player's graveyard if it's not a virtual ability/trigger
      // 0.8.4 S16 — nor a COPY of a spell, which ceases to exist (CR 707.10a).
      if (!librarySearch.deferSpellDisposal && card && !card.isTrigger && !card.isAbility && !card.isCopy && card.typeLine !== "Triggered Ability" && card.typeLine !== "Activated Ability") {
        // EDHREC cluster 129 — an Adventure (Fertile Footsteps) goes on an adventure.
        const filed = resolvedSpellFiling(card, 'player', { exileOnResolve: !!librarySearch.exileOnResolve });
        const fileKey = filed.zone === 'Exile' ? 'playerExile' : filed.zone === 'Hand' ? 'playerHand' : 'playerGraveyard';
        updated[fileKey] = [...(updated[fileKey] || []), filed.card];
        logs.push(filed.line);
      } else if (card?.isCopy) {
        logs.push(`[Stack Resolve] The copy of "${card.name}" resolves and ceases to exist.`);
      } else {
        logs.push(`[Stack Resolve] "${card.name}" resolves and is removed from the Stack.`);
      }

      // 4. The stack was seeded before the lands entered (above); anything the
      // entry funnel pushed on top of it stays there.

      // 5. Landfall is fired by `enterBattlefield` itself, once per land, now
      // that the placement above goes through the funnel — firing it again
      // here would DOUBLE every landfall trigger on a fetch. The toast is
      // raised before the updater instead, the same way handlePlayerPlayLand
      // has done since it moved to the funnel.

      // 6. Reset searching flag
      updated.isSearchingLibrary = false;

      // 7. If stack is now empty and AI is executing action queue, resume the
      // queue — wave-4 fix pass (adversarial review of 3A, problem 6): through
      // `resumeAiQueueIfIdle`, the ONE resume gate, which reads
      // `isAiExecutingRef` and not the render closure's `isAiExecuting`. This
      // handler's closure copy is from an older render and is routinely false
      // while the queue is genuinely suspended (the reason spelled out over
      // `resumeAiQueueIfIdle`), so a tutor's search — the exact shape 3A's
      // seat-tagged resume is about — could strand a parked queue with
      // `isAiExecuting` stuck true and end nobody's turn. The gate also adds
      // the two checks this copy never had: a modal and `isBrainstorming`.
      updated = finishSpliceIfIdle(observeGraveyardArrivals(prev, { ...updated, logHistory: logs }));
      resumeAiQueueIfIdle(updated);
      return updated;
    });

    // Reset library search modal state
    setLibrarySearch({
      isOpen: false,
      card: null,
      controller: 'player',
      sourceCardName: '',
      subtype: '',
      fetchSubtypes: null,
      basicOnly: false,
      maxLands: 1,
      slotConfig: [],
      rulesText: '',
      resolveItem: null,
      newStack: null
    });
  };

  // 0.3.3 U2. The DISCARD mutation cannot make the player's choice for them,
  // so it leaves `pendingDiscardRequest` on state and this services it — the
  // same shape as landEntry.js's karoo bounce request.
  const pendingDiscard = gameState?.pendingDiscardRequest || null;

  const advanceHumanSpliceDraft = (hostCard, draft, idx, castMeta) => {
    const live = gameStateRef.current || gameState;
    const hand = live.playerHand || [];
    if (idx >= draft.length) {
      executeCastSpell({ ...hostCard, spliced: draft }, castMeta.isKicked, castMeta.explicitTargetId, castMeta.addlChoice,
        { isOverloaded: !!castMeta.isOverloaded, skipOverload: !!castMeta.skipOverload });
      return;
    }
    const entry = draft[idx];
    const spCard = hand.find(c => c.instanceId === entry.cardId);
    if (!spCard) {
      advanceHumanSpliceDraft(hostCard, draft, idx + 1, castMeta);
      return;
    }
    const spec = parseSpliceSpec(spCard);
    const tSpec = spliceTargetSpec(spCard, live, 'player', hostCard);
    if (tSpec && !entry._targetChosen) {
      const pool = spliceTargetCandidates(spCard, live, 'player', hostCard);
      const min = tSpec.min ?? 1, max = tSpec.max ?? 1;
      if (pool.length < min) {
        notifyRule(`"${spCard.name}" needs ${min} legal target(s) when spliced onto "${hostCard.name}".`);
        return;
      }
      setCastCostChoice({
        mode: 'spliceCost',
        card: hostCard,
        ...castMeta,
        spliceState: { draft, idx, step: 'target', tSpec },
        candidates: pool,
        need: {
          atom: { kind: 'target' },
          min,
          count: Math.min(max, pool.length),
          prompt: `${spCard.name} (Splice) — choose ${min === max ? min : `${min}–${max}`} target${max > 1 ? 's' : ''}`
        }
      });
      return;
    }
    const usedSac = new Set([...(castMeta.addlChoice?.sacrificeIds || []), ...draft.flatMap((d, k) => k < idx ? (d.sacrificeIds || []) : [])]);
    const usedRet = new Set(draft.flatMap((d, k) => k < idx ? (d.returnIds || []) : []));
    const usedTap = new Set([...(castMeta.addlChoice?.tapIds || []), ...draft.flatMap((d, k) => k < idx ? (d.tapIds || []) : [])]);
    const usedExile = new Set([...(castMeta.addlChoice?.exileIds || []), ...draft.flatMap((d, k) => k < idx ? (d.exileIds || []) : [])]);
    const usedDiscard = new Set([...(castMeta.addlChoice?.discardIds || []), ...draft.flatMap((d, k) => k < idx ? (d.discardIds || []) : [])]);
    const splicedIds = new Set(draft.map(d => d.cardId));

    for (const atom of spec?.extraCosts || []) {
      if (atom.kind === 'sacrifice' && atom.returnToHand && !entry.returnIds) {
        const count = atom.count ?? 1;
        const pool = candidatesFor(live, 'player', atom, spCard).filter(c => c.instanceId !== hostCard.instanceId && !usedRet.has(c.instanceId) && !usedSac.has(c.instanceId));
        if (pool.length < count) { notifyRule(`"${spCard.name}" splice cost requires ${count} ${atom.filter} to return to hand.`); return; }
        setCastCostChoice({ mode: 'spliceCost', card: hostCard, ...castMeta, spliceState: { draft, idx, step: 'returnToHand' }, candidates: pool,
          need: { atom, count, prompt: `${spCard.name} (Splice) — return ${count} ${atom.filter} to hand` } });
        return;
      }
      if (atom.kind === 'sacrifice' && !atom.returnToHand && !entry.sacrificeIds) {
        const count = atom.count ?? 1;
        const pool = candidatesFor(live, 'player', atom, spCard).filter(c => c.instanceId !== hostCard.instanceId && !usedSac.has(c.instanceId) && !usedRet.has(c.instanceId));
        if (pool.length < count) { notifyRule(`"${spCard.name}" splice cost requires ${count} ${atom.filter} to sacrifice.`); return; }
        setCastCostChoice({ mode: 'spliceCost', card: hostCard, ...castMeta, spliceState: { draft, idx, step: 'sacrifice' }, candidates: pool,
          need: { atom, count, prompt: `${spCard.name} (Splice) — sacrifice ${count} ${atom.filter}` } });
        return;
      }
      if (atom.kind === 'tapOther' && !entry.tapIds) {
        const count = atom.count ?? 1;
        const pool = candidatesFor(live, 'player', atom, spCard).filter(c => c.instanceId !== hostCard.instanceId && !usedTap.has(c.instanceId) && !usedSac.has(c.instanceId) && !usedRet.has(c.instanceId));
        if (pool.length < count) { notifyRule(`"${spCard.name}" splice cost requires ${count} untapped ${atom.filter} to tap.`); return; }
        setCastCostChoice({ mode: 'spliceCost', card: hostCard, ...castMeta, spliceState: { draft, idx, step: 'tap' }, candidates: pool,
          need: { atom, count, prompt: `${spCard.name} (Splice) — tap ${count} ${atom.filter}` } });
        return;
      }
      if (atom.kind === 'exile' && !entry.exileIds) {
        const count = atom.count ?? 1;
        const pool = (live.playerGraveyard || []).filter(c => c.instanceId !== hostCard.instanceId && !usedExile.has(c.instanceId));
        if (pool.length < count) { notifyRule(`"${spCard.name}" splice cost requires ${count} graveyard card(s) to exile.`); return; }
        setCastCostChoice({ mode: 'spliceCost', card: hostCard, ...castMeta, spliceState: { draft, idx, step: 'exile' }, candidates: pool,
          need: { atom, count, prompt: `${spCard.name} (Splice) — exile ${count} card(s) from graveyard` } });
        return;
      }
      if (atom.kind === 'discard' && !entry.discardIds) {
        const count = atom.amount ?? 1;
        const pool = hand.filter(c => c.instanceId !== hostCard.instanceId && !splicedIds.has(c.instanceId) && !usedDiscard.has(c.instanceId) && (!atom.filter || (atom.filter === 'land' && /\bland\b/i.test(c.typeLine || ''))));
        if (pool.length < count) { notifyRule(`"${spCard.name}" splice cost requires ${count} card(s) to discard.`); return; }
        setCastCostChoice({ mode: 'spliceCost', card: hostCard, ...castMeta, spliceState: { draft, idx, step: 'discard' }, candidates: pool,
          need: { atom, count, prompt: `${spCard.name} (Splice) — discard ${count} card(s)` } });
        return;
      }
      if (atom.kind === 'opponentLife' && !entry.chosenPlayer) {
        const liveOpps = opponentsOf(live, 'player').filter(s => !isEliminated(live, s));
        if (!liveOpps.length) { notifyRule(`"${spCard.name}" splice cost requires a live opponent.`); return; }
        if (liveOpps.length === 1) {
          const nextDraft = draft.map((d, k) => k === idx ? { ...d, chosenPlayer: liveOpps[0] } : d);
          advanceHumanSpliceDraft(hostCard, nextDraft, idx + 1, castMeta);
          return;
        }
        setCastCostChoice({
          mode: 'spliceCost', card: hostCard, ...castMeta, spliceState: { draft, idx, step: 'chosenPlayer' },
          candidates: liveOpps.map(s => ({ instanceId: s, name: labelFor(s), isPlayerTarget: true })),
          need: { atom: { kind: 'choice' }, count: 1, prompt: `${spCard.name} (Splice) — choose opponent to gain ${atom.amount} life` }
        });
        return;
      }
    }
    advanceHumanSpliceDraft(hostCard, draft, idx + 1, castMeta);
  };

  const handleCompleteCastCost = ({ selectedInstanceIds }) => {
    const choice = castCostChoice;
    setCastCostChoice(null);
    if (!choice) return;
    const picked = selectedInstanceIds || [];
    if (choice.mode === 'splice') {
      const castOpts = { isOverloaded: !!choice.isOverloaded, skipOverload: !!choice.skipOverload };
      if (!picked.length) {
        executeCastSpell({ ...choice.card, spliced: [] }, choice.isKicked, choice.explicitTargetId, choice.addlChoice, castOpts);
        return;
      }
      advanceHumanSpliceDraft(choice.card, picked.map(cardId => ({ cardId })), 0, {
        isKicked: choice.isKicked, explicitTargetId: choice.explicitTargetId, addlChoice: choice.addlChoice, ...castOpts
      });
      return;
    }
    if (choice.mode === 'spliceCost' && choice.spliceState) {
      const { draft, idx, step } = choice.spliceState;
      const patch = step === 'target' ? { _targetChosen: true, ...(picked.length > 1 || choice.spliceState.tSpec?.kind === 'fixedTargets' ? { targetCardIds: picked, targetCardId: picked[0] ?? null } : { targetCardId: picked[0] ?? null }) }
        : step === 'returnToHand' ? { returnIds: picked }
        : step === 'sacrifice' ? { sacrificeIds: picked }
        : step === 'tap' ? { tapIds: picked }
        : step === 'exile' ? { exileIds: picked }
        : step === 'discard' ? { discardIds: picked }
        : { chosenPlayer: picked[0] };
      const nextDraft = draft.map((d, k) => k === idx ? { ...d, ...patch } : d);
      advanceHumanSpliceDraft(choice.card, nextDraft, step === 'target' ? idx : idx, {
        isKicked: choice.isKicked, explicitTargetId: choice.explicitTargetId, addlChoice: choice.addlChoice,
        isOverloaded: !!choice.isOverloaded, skipOverload: !!choice.skipOverload
      });
      return;
    }
    // EDHREC cluster 258 — awaken's land rides the cast card.
    if (choice.mode === 'awaken') { if (picked[0]) executeCastSpell({ ...choice.card, awakenTargetId: picked[0] }, choice.isKicked, choice.explicitTargetId, choice.addlChoice, { isOverloaded: !!choice.isOverloaded, skipOverload: !!choice.skipOverload }); return; }
    // EDHREC cluster 551 — and mutate's creature.
    if (choice.mode === 'mutate') {
      if (picked[0] && choice.commanderCast) handlePlayerCastCommander(choice.commanderCast.id, choice.commanderCast.face, { mutating: true, mutateTargetId: picked[0] });
      else if (picked[0]) executeCastSpell({ ...choice.card, mutateTargetId: picked[0] }, choice.isKicked, choice.explicitTargetId, choice.addlChoice, { isOverloaded: !!choice.isOverloaded, skipOverload: !!choice.skipOverload });
      return;
    }
    // EDHREC cluster 562 — commander offering sacrifice returns to the command-zone cast path.
    if (choice.mode === 'sacrifice' && choice.commanderCast) {
      if (picked.length) handlePlayerCastCommander(choice.commanderCast.id, choice.commanderCast.face,
        { ...(choice.card?.offered ? { offered: true } : {}) },
        { ...(choice.addlChoice || {}), sacrificeIds: [...(choice.addlChoice?.sacrificeIds || []), ...picked] });
      return;
    }
    executeCastSpell(choice.card, choice.isKicked, choice.explicitTargetId,
      { ...choice.addlChoice, ...(choice.mode === 'sacrifice' ? { sacrificeIds: [...(choice.addlChoice?.sacrificeIds || []), ...picked] } : choice.mode === 'evidence' ? { evidenceIds: picked } : choice.mode === 'exile' ? { exileIds: picked } : choice.mode === 'pitch' ? { pitchIds: picked } : choice.mode === 'tap' ? { tapIds: picked } : choice.mode === 'behold' ? { beholdIds: picked } : { discardIds: picked }) },
      { isOverloaded: !!choice.isOverloaded, skipOverload: !!choice.skipOverload });
  };

  const handleChooseAdditionalCost = (optionIndex) => {
    const choice = castCostChoice;
    if (!['alternative','graveyard'].includes(choice?.mode) || !choice.options.some(o => o.optionIndex === optionIndex && o.available)) return;
    if(choice.mode==='graveyard'){
      const option=choice.options.find(o=>o.optionIndex===optionIndex);
      setCastCostChoice(null);
      executeCastSpell({...choice.card,graveyardMode:option.id},choice.isKicked,choice.explicitTargetId,choice.addlChoice);
      return;
    }
    const additionalCostChoices = [...(choice.addlChoice?.additionalCostChoices || [])];
    additionalCostChoices[choice.choiceIndex] = optionIndex;
    setCastCostChoice(null);
    executeCastSpell(choice.card, choice.isKicked, choice.explicitTargetId,
      { ...choice.addlChoice, additionalCostChoices });
  };

  const handleCompleteDiscard = ({ selectedInstanceIds }) => {
    const chosen = new Set(selectedInstanceIds || []);
    setGameState(prev => {
      const req = prev.pendingDiscardRequest;
      // 3A (§9.4) — a request parked by a multi-audience walk carries
      // `resumeKey`: the answer goes back through `resumeRequest` and the
      // engine's settle applies it (with every other seat's) once.
      if (req?.resumeKey) return resumeAiQueueIfIdle(finishSpliceIfIdle(resumeRequest(prev, req, [...chosen], { tokensData }).state));
      const hand = prev.playerHand || [];
      const discarded = hand.filter(c => chosen.has(c.instanceId));
      // EDHREC cluster 278 — N cards, or one card of the type instead.
      if (req?.unless && !discardUnlessAnswerOk(req.unless, hand, discarded, req.count)) return prev;
      let updated = {
        ...prev,
        playerHand: hand.filter(c => !chosen.has(c.instanceId)),
        pendingDiscardRequest: null
      };
      // 0.7.19 — Fiend of the Shadows: the same request, sent to EXILE with a
      // cast permission instead of to the graveyard. Both fields are absent on
      // every request written before this release, so the default path below is
      // byte-for-byte what it was.
      const toExilePile = req?.destination === 'exile';
      // To the OWNER's graveyard (0.3.2 T2), not simply the player's — and to
      // the owner's EXILE for the same reason (CR 400.3), while the stamp
      // records who may play it, which is the other player.
      discarded.forEach(c => {
        const owner = ownerOf(c, 'player');
        if (toExilePile) {
          const eKey = zoneKey(owner, 'Exile');
          updated[eKey] = [...(updated[eKey] || []),
            req.castPermission ? { ...c, castPermission: req.castPermission } : c];
          return;
        }
        const gKey = zoneKey(owner, 'Graveyard');
        updated[gKey] = [...(updated[gKey] || []), c];
      });
      updated = {
        ...updated,
        logHistory: [...prev.logHistory,
          `PLAYER ${toExilePile ? 'exiles' : 'discards'} ${discarded.length} card(s): ${discarded.map(c => `"${c.name}"`).join(', ')}.`]
      };
      // EDHREC cluster 127 — the cards' arrival, as every other discard's: a
      // replacement keeps one out of the graveyard (Blightsteel Colossus, Rest
      // in Peace) and a card's own "put into a graveyard" trigger (Kozilek)
      // and the graveyard observers see the rest.
      if (!toExilePile) updated = observeGraveyardArrivals(prev, updated, { tokensData });
      // 0.6.2 audit — the player's half of the discard event. The AI's is
      // emitted inside the DISCARD mutation; this path never goes through it,
      // because the player's discard is a request answered here. One event per
      // CARD, carrying the card, so "whenever you discard a CREATURE card"
      // has something to check.
      //
      // 0.7.19 — NOT emitted for an exile destination. Exiling a card from a
      // hand is not discarding it (CR 701.8a), and the same gate sits on the
      // AI's half in the DISCARD applier.
      if (!toExilePile) discarded.forEach(c => {
        updated = emitEvent(updated, { type: 'discard', controller: 'player', subject: c }, { tokensData }).state;
      });
      // EDHREC cluster 295 — and the discard as a whole ("one or more cards").
      if (!toExilePile) updated = emitDiscardBatch(updated, 'player', discarded, { tokensData });
      // 0.6.0 E8 — a pay-gate's payoff, waiting on this discard (Thrilling
      // Discovery's draw three). Applied only now, after the cost is real.
      if (req?.thenEffects) {
        const thenMuts = toMutations({ effects: req.thenEffects },
          { controller: 'player', sourceCard: req.thenSourceCard || null, targetId: null, state: updated, subject: req.thenSubject });
        updated = applyMutations(updated, thenMuts, 'player', { tokensData });
      }
      // 0.7.20 ZB — mutations parked on the request because their amount
      // depended on THIS choice (Kefka's draw-per-card-type). The player's
      // picks join the type lines discarded before the request opened, and
      // the mutation re-enters the one applier with its own controller.
      if (Array.isArray(req?.thenMutations) && req.thenMutations.length > 0) {
        const picked = toExilePile ? [] : discarded.map(c => c.typeLine || c.type || '');
        // EDHREC cluster 400 — and Kroxa's loss, read off the player's own picks.
        const resumed = req.thenMutations.map(m => m.type === 'DRAW_PER_DISCARDED_TYPES' || (m.type === 'LOSE_LIFE_UNLESS_DISCARDED' && m.seat === 'player')
          ? { ...m, priorDiscards: [...(m.priorDiscards || []), ...picked] }
          : m);
        updated = applyMutations(updated, resumed, 'player', { tokensData });
      }
      return resumeAiQueueIfIdle(finishSpliceIfIdle(updated));
    });
  };

  // 0.5.2 — the player picked modes at CAST time. Targeted modes queue up a
  // multi-target click session; untargeted-only picks cast immediately. The
  // chosen indices are stamped on the card so every re-entry into
  // executeCastSpell (costs, X, mana modal) carries them untouched.
  const handleCompleteCastModal = ({ selectedIndices }) => {
    const pending = castModalChoice;
    if (!pending) return;
    if (pending.targetSeats) {
      const side = pending.targetSeats[selectedIndices?.[0]];
      if (!legalPlayerTargets(gameStateRef.current, 'player', pending.card).includes(side)) return;
      setCastModalChoice(null);
      executeCastSpell(pending.card, pending.isKicked, side, pending.addlChoice);
      return;
    }
    // EDHREC cluster 530 — a budget of modes is never overspent.
    if (!modalBudgetLegal(soleModalClause(pending.card), selectedIndices || [])) return;
    setCastModalChoice(null);
    const chosenModes = selectedIndices || [];
    const specs = modalTargetSpecs(pending.card) || [];
    // EDHREC cluster 509 — a fight mode takes one place per target.
    const queue = modalTargetQueue(specs, chosenModes), first = modalQueueSpec(specs, queue, 0);
    if (queue.length === 0 || queue.some(i => specs[i].max === 'X')) {
      executeCastSpell({ ...pending.card, chosenModes, modeTargets: [] }, pending.isKicked);
      return;
    }
    if (first.max !== undefined || ['graveyard','players','damageTargets'].includes(first.zone) || (first.zone === 'stack' && first.counterFilter)) {
      setZoneTargetChoice({card:pending.card,spec:first,modalSession:{card:pending.card,isKicked:pending.isKicked,
        modal:{chosenModes,queue,specs,collected:[]}}}); return;
    }
    setTargeting({
      card: pending.card, isKicked: pending.isKicked,
      modal: { chosenModes, queue, specs, collected: [] }
    });
    toast(`${pending.card.name}: choose a target — ${first.hint} (1/${queue.length}). Esc to cancel.`, 'info', { tag: 'targeting' });
  };

  // 0.7.3 S7 — the player answered a may. Option 0 = take it. The subject
  // and SOURCE CARD travel on the prompt: "put a +1/+1 counter on this
  // creature" reads ctx.sourceCard, and a null there is a counter that lands
  // nowhere.
  const handleCompleteMayGate = ({ selectedIndices }) => {
    const req = mayGatePrompt;
    if (!req) return;
    const take = (selectedIndices || [])[0] === 0;
    setMayGatePrompt(null);
    recordHistory();
    // 0.7.7 O3 — `toMutations` has no case for `regrowth`/`reanimate` and
    // never has; emitting them here would have been the may-gate saying "you
    // may return a card", the player saying yes, and nothing happening. They
    // are served by the graveyard picker, whose pool is already correct: the
    // request's preMutations (Overlord's mill four) landed before the prompt.
    if (take && req.pickerAtom) {
      // EDHREC cluster 327 — the pool the pick reads: the picker's own filter
      // at either destination, its cap and "milled this way" (engine/millPicks.js).
      const candidates = pickerPool({ playerGraveyard }, 'player', req.pickerAtom, req.sourceCard, req.milledIds || []);
      if (candidates.length === 0) {
        setGameState(prev => resumeAiQueueIfIdle(finishSpliceIfIdle({ ...prev, logHistory: [...prev.logHistory,
          `[May] "${req.sourceCardName}": PLAYER takes it — nothing in PLAYER's graveyard matches the clause; nothing to return.`] })));
        return;
      }
      setReanimatePick({
        sourceCardName: req.sourceCardName,
        destination: req.pickerAtom.kind === 'reanimate' ? 'battlefield' : 'hand',
        filter: req.pickerAtom.filter && req.pickerAtom.filter !== 'card' ? req.pickerAtom.filter : null,
        candidates, tapped: req.pickerAtom.kind === 'reanimate' && !!req.pickerAtom.tapped,
        lifePerMv: false, gainPerMv: false, attachSource: false,
        sourceCardId: req.sourceCard?.instanceId || null,
        controller: 'player'
      });
      setGameState(prev => ({
        ...prev,
        logHistory: [...prev.logHistory, `[May] "${req.sourceCardName}": PLAYER takes it — ${req.effectText}`]
      }));
      return;
    }
    // Play report — the gate finishes its resolution here, so a queue parked
    // on that resolution resumes here, as the other answering handlers do.
    const answered = (prev) => {
      if (!take) {
        return {
          ...prev,
          logHistory: [...prev.logHistory, `[May] "${req.sourceCardName}": PLAYER declines — ${req.effectText}`]
        };
      }
      // 0.7.7 H3 — the head lands BEFORE the tail's condition is asked, because
      // a "then if …" reads the state its own siblings just changed (Cemetery
      // Tampering's mill three is what crosses its own twenty-card threshold).
      const { head, tail } = splitAtCondition(req.mayEffects);
      // EDHREC cluster 108 — the event's number ("draw that many cards").
      // EDHREC cluster 141 — every fact of the event (engine/eventAmount.js).
      // EDHREC cluster 253 — and the target an exert trigger announced.
      const ctxFor = (state) => ({ controller: 'player', sourceCard: req.sourceCard, targetId: req.targetId || null, state, subject: req.subject,
        ...(req.eventFacts || {}), ...(Number.isFinite(req.amount) ? { amount: req.amount } : {}) });
      const afterHead = applyMutations(
        { ...prev, logHistory: [...prev.logHistory, `[May] "${req.sourceCardName}": PLAYER takes it — ${req.effectText}`] },
        toMutations({ effects: head }, ctxFor(prev)), 'player', { tokensData });
      if (tail.length === 0) return afterHead;
      return applyMutations(afterHead,
        toMutations({ effects: tail }, ctxFor(afterHead)), 'player', { tokensData });
    };
    setGameState(prev => resumeAiQueueIfIdle(finishSpliceIfIdle(answered(prev))));
  };

  // 0.6.0 E8 — the player answered a pay-gate. Option 0 = pay. The mana
  // charge mirrors handleTaxChoice (the same shape, polarity flipped: here
  // the CONTROLLER pays to get an effect); a discard gate hands the payoff
  // to the discard picker via thenEffects on the pending request.
  const handleCompletePayGate = ({ selectedIndices }) => {
    const req = payGatePrompt;
    if (!req) return;
    const pay = (selectedIndices || [])[0] === 0;
    setPayGatePrompt(null);
    recordHistory();
    // EDHREC cluster 339 — the payoff, then what rides it (a gate's search,
    // Formidable Speaker), once the cost is real.
    const payoff = (updated) => applyMutations(updated, [...toMutations({ effects: req.thenEffects },
      { controller: 'player', sourceCard: req.sourceCard || null, targetId: null, state: updated, subject: req.subject }), ...(req.payoffMutations || [])], 'player', { tokensData });
    // Play report — as the may-gate: the answer resumes a parked queue.
    const paid = (prev) => {
      if (!pay) {
        const declined = { ...prev, logHistory: [...prev.logHistory, `[Pay-gate] "${req.sourceCardName}": PLAYER declines (${req.costLabel}).`] };
        // Deck D — the decline arm (the upkeep ransom sacrifices its source).
        return req.declineMutations?.length ? applyMutations(declined, req.declineMutations, 'player', { tokensData }) : declined;
      }
      if (req.manaCost) {
        // EDHREC cluster 557 — a waterbend gate taps artifacts and creatures to help.
        const cost = withWaterbend(parseManaCost(req.manaCost), req.waterbend);
        const payment = solveManaPayment(cost, prev.playerManaPool, prev.playerBattlefield || [], 0, playerSolveCtx(prev));
        if (!payment.ok) {
          const declined = { ...prev, logHistory: [...prev.logHistory, `[Pay-gate] "${req.sourceCardName}": PLAYER cannot pay — declined.`] };
          // EDHREC cluster 557 — and an unpaid cost is the decline arm (the discard).
          return req.declineMutations?.length ? applyMutations(declined, req.declineMutations, 'player', { tokensData }) : declined;
        }
        const newPool = payManaPool(prev.playerManaPool, payment);
        // EDHREC cluster 342 — a combined cost's discard needs the cards (Conspiracy Theorist).
        if (req.discard && (prev.playerHand || []).length < req.discard) {
          return { ...prev, logHistory: [...prev.logHistory, `[Pay-gate] "${req.sourceCardName}": PLAYER cannot ${req.costLabel} — declined.`] };
        }
        const updated = applyTapPlanSacrifices({
          ...prev,
          playerBattlefield: applyManaTapPlan(prev.playerBattlefield, payment.tapPlan),
          playerManaPool: newPool,
          logHistory: [...prev.logHistory, `[Pay-gate] PLAYER pays ${req.manaCost} for "${req.sourceCardName}".`]
        }, payment.tapPlan, 'player', { tokensData });
        return req.discard ? discardThenPayoff(updated) : payoff(updated);
      }
      // EDHREC cluster 131 — a life gate: payable only while the life total
      // covers it (CR 119.4).
      if (req.life) {
        if ((Number(prev.playerLife) || 0) < req.life) {
          return { ...prev, logHistory: [...prev.logHistory, `[Pay-gate] "${req.sourceCardName}": PLAYER cannot pay ${req.life} life — declined.`] };
        }
        const updated = applyMutations(
          { ...prev, logHistory: [...prev.logHistory, `[Pay-gate] PLAYER pays ${req.life} life for "${req.sourceCardName}".`] },
          [{ type: 'CHANGE_LIFE', target: 'player', amount: -req.life }], 'player', { tokensData });
        return payoff(updated);
      }
      // EDHREC cluster 310 — an energy gate (Lightning Runner's eight {E}).
      if (req.energy) {
        if ((playerCountersOf(prev, 'player').energy || 0) < req.energy) {
          return { ...prev, logHistory: [...prev.logHistory, `[Pay-gate] "${req.sourceCardName}": PLAYER cannot pay ${req.energy} {E} — declined.`] };
        }
        const updated = applyMutations(prev, [{ type: 'PAY_ENERGY', controller: 'player', amount: req.energy }], 'player', { tokensData });
        return payoff(updated);
      }
      // EDHREC cluster 245 — Herigast's "you may exile your hand".
      if (req.exileHand) {
        const updated = applyMutations(
          { ...prev, logHistory: [...prev.logHistory, `[Pay-gate] PLAYER exiles their hand for "${req.sourceCardName}".`] },
          exileHandMutations(prev, 'player'), 'player', { tokensData });
        return payoff(updated);
      }
      // EDHREC cluster 339 — Sauron's whole hand (an empty one discards
      // nothing and still pays).
      if (req.discardHand) {
        const hand = prev.playerHand || [];
        return payoff(applyMutations(
          { ...prev, logHistory: [...prev.logHistory, `[Pay-gate] PLAYER discards their hand for "${req.sourceCardName}".`] },
          hand.length ? [{ type: 'DISCARD', controller: 'player', amount: hand.length }] : [], 'player', { tokensData }));
      }
      // Sanctum of Ugin's land and Ingenious Prodigy's counter: the source
      // pays only while it is still there with what the cost takes.
      if (req.sacrificeSelf || req.removeCounters) {
        const live = (prev.playerBattlefield || []).find(c => c.instanceId === req.sourceCard?.instanceId && !c.phasedOut);
        if (!live || (req.removeCounters && (Number(live.counters?.[req.removeCounters.counterType]) || 0) < req.removeCounters.amount)) {
          return { ...prev, logHistory: [...prev.logHistory, `[Pay-gate] "${req.sourceCardName}": PLAYER cannot ${req.costLabel} — declined.`] };
        }
        return payoff(applyMutations(
          { ...prev, logHistory: [...prev.logHistory, `[Pay-gate] PLAYER pays (${req.costLabel}) for "${req.sourceCardName}".`] },
          [req.sacrificeSelf ? { type: 'MOVE_CARD', cardId: live.instanceId, to: 'graveyard', controller: 'player', sacrifice: true }
            : { type: 'REMOVE_COUNTER', cardId: live.instanceId, counterType: req.removeCounters.counterType, amount: req.removeCounters.amount }],
          'player', { tokensData }));
      }
      return discardThenPayoff(prev);
    };
    // Discard gate. When the hand is not bigger than the cost there is no
    // choice — the DISCARD applier's whole-hand fast path skips the picker
    // (and with it the pending request), so the payoff applies right here.
    const discardThenPayoff = (prev) => {
      const hand = prev.playerHand || [];
      // EDHREC cluster 389 — a ransom's discard (Solitary Confinement) needs
      // the cards: without them the source goes, as declining would.
      if (req.declineMutations?.length && hand.length < req.discard) {
        return applyMutations({ ...prev, logHistory: [...prev.logHistory, `[Pay-gate] "${req.sourceCardName}": PLAYER cannot ${req.costLabel}.`] },
          req.declineMutations, 'player', { tokensData });
      }
      if (hand.length <= req.discard) {
        const afterDiscard = applyMutations(
          { ...prev, logHistory: [...prev.logHistory, `[Pay-gate] PLAYER discards ${req.discard} for "${req.sourceCardName}".`] },
          [{ type: 'DISCARD', controller: 'player', amount: req.discard }], 'player', { tokensData });
        return payoff(afterDiscard);
      }
      // Otherwise the DISCARD mutation opens the picker; the payoff rides
      // the pending request into handleCompleteDiscard.
      return applyMutations(
        { ...prev, logHistory: [...prev.logHistory, `[Pay-gate] PLAYER discards ${req.discard} for "${req.sourceCardName}".`] },
        [{ type: 'DISCARD', controller: 'player', amount: req.discard, thenEffects: req.thenEffects, thenSubject: req.subject, thenSourceCard: req.sourceCard || null },
          // EDHREC cluster 339 — a search payoff waits on the discard, parked on its request.
          ...(req.payoffMutations || []).map(m => ({ ...m, afterDiscardOf: 'player' }))],
        'player', { tokensData });
    };
    setGameState(prev => resumeAiQueueIfIdle(finishSpliceIfIdle(paid(prev))));
  };

  // 0.6.0 E8b — the player chose which creatures to KEEP; the rest are
  // sacrificed through MOVE_CARD, so `dies` fires for every casualty.
  const handleCompleteKeepSacrifice = (selectedInstanceIds) => {
    recordHistory();
    const picked = new Set(selectedInstanceIds || []);
    setGameState(prev => {
      const req = prev.pendingKeepSacrifice;
      if (!req) return prev;
      // 3A (§9.4) — a walk's request (4B): the picks go back through
      // `resumeRequest`; the settle sacrifices for every seat at once.
      if (req.resumeKey) return resumeAiQueueIfIdle(finishSpliceIfIdle(resumeRequest(prev, req, [...picked], { tokensData }).state));
      // EDHREC cluster 136 — the two-seat completion is the engine's, which
      // also applies what rides the request (Kefka's transform).
      return resumeAiQueueIfIdle(finishSpliceIfIdle(completeTwoSeatKeepSacrifice(prev, req, [...picked], { tokensData })));
    });
  };

  // 0.6.0 E8c — the player chose a card from the revealed zone (Oildeep
  // Gearhulk: the AI's hand). The chosen card goes to its owner's graveyard
  // through MOVE_CARD; the payoff draw follows. Called with [] (or via
  // handleDeclineCardPick) when a min-0 pick is declined — a decline is an
  // answer, never silence.
  const handleCompleteCardPick = (selectedInstanceIds) => {
    recordHistory();
    const ids = selectedInstanceIds || [];
    setGameState(prev => {
      const req = prev.pendingCardPick;
      if (!req) return prev;
      // 0.6.0 E8c — a rung may precompute the legal set (Junker's canTarget
      // pass) or declare a live filter; anything outside it is not
      // pickable, dev verb included.
      const pool = cardPickPool(prev, req);
      const picked = pool.filter(c => ids.includes(c.instanceId)).slice(0, req.count);
      // The chained follow-up (Junker's second side) replaces the request;
      // the funnel keeps holding until the chain is drained. A REFLEXIVE
      // chain (Kroxa: "When you do, …") only continues when the gate was
      // actually paid — declining skips the whole reflexive half. A STASH
      // pick (Victimize's chosen two) applies nothing itself: its ids ride
      // the follow-up, whose completion applies both halves.
      const afterReq = req.action === 'stash' && req.then
        ? { ...req.then, rider: { ...(req.then.rider || {}), stashIds: picked.map(c => c.instanceId) } }
        : (req.then || null);
      // 0.8.5 S19 — the legend rule (CR 704.5j): the chosen duplicate stays
      // and the engine puts the rest into their owners' graveyards through
      // the SBA departure funnel — answered through `resumeRequest`, the
      // channel the request was parked for, so the settle is the engine's
      // and this handler decides nothing. An empty answer (Cancel) keeps
      // the one the policy named. A pick chained behind it (the enactor's
      // `then` rule — a second name group asked in the same sweep) is put
      // back by the engine's settle itself, BEFORE its re-sweep, so that
      // group is neither asked nor logged twice; nothing to restore here.
      // Wave-3 3E — ANY pick parked with a `resumeKey` is the engine's to
      // settle (Chaos Defiler's one-pick-per-opponent chain rides
      // `pendingCardPick` this way); the answer is the id, or null.
      if (req.action === 'keepLegend' || typeof req.resumeKey === 'string') {
        return resumeAiQueueIfIdle(finishSpliceIfIdle(resumeRequest(prev, req, picked[0]?.instanceId ?? null, { tokensData }).state));
      }
      // 3A (§9.4) — any other pick parked by a walk resumes the same way,
      // with the picked ids as the answer.
      if (req.resumeKey) {
        return resumeAiQueueIfIdle(finishSpliceIfIdle(resumeRequest(prev, req, picked.map(c => c.instanceId), { tokensData }).state));
      }
      if (picked.length === 0) {
        // 0.7.23 ZO — declining Esix's copy keeps the printed tokens: the
        // original mutation rode the request for exactly this branch.
        if (req.action === 'esixCopy' && req.rider?.original) {
          const printed = applyMutations(
            { ...prev, pendingCardPick: null, logHistory: [...prev.logHistory, `[Replacement] "${req.sourceCardName}": PLAYER keeps the printed tokens.`] },
            [req.rider.original], 'player', { tokensData });
          return resumeAiQueueIfIdle(finishSpliceIfIdle(printed));
        }
        // 0.8.3 S15 — declining a clone's copy: it enters as itself.
        if (req.action === 'enterAsCopy' && req.rider?.card) {
          const asItself = applyMutations({ ...prev, pendingCardPick: null },
            [{ type: 'ENTER_AS_COPY', ...req.rider, copyOfId: null }], req.rider.controller || 'player', { tokensData });
          return resumeAiQueueIfIdle(finishSpliceIfIdle(asItself));
        }
        // EDHREC cluster 546 — what follows a put that was declined still
        // happens (Budoka Gardener's flip at ten lands).
        if (req.action === 'putToBattlefield' && req.afterMutations?.length) {
          return resumeAiQueueIfIdle(finishSpliceIfIdle(applyMutations({ ...prev, pendingCardPick: afterReq,
            logHistory: [...prev.logHistory, `[Trigger] "${req.sourceCardName}": PLAYER declines to choose a card.`] },
            req.afterMutations, 'player', { tokensData })));
        }
        return resumeAiQueueIfIdle(finishSpliceIfIdle({
          ...prev, pendingCardPick: req.thenRequiresPick ? null : afterReq,
          logHistory: [...prev.logHistory, `[Trigger] "${req.sourceCardName}": PLAYER declines to choose a card.`]
        }));
      }
      const muts = [];
      const notes = [];
      if (req.action === 'enterAsCopy') {
        // 0.8.3 S15 — the clone enters as a copy of the pick.
        muts.push({ type: 'ENTER_AS_COPY', ...req.rider, copyOfId: picked[0].instanceId });
        notes.push(`enters as a copy of "${picked[0].name}"`);
      } else if (req.action === 'esixCopy') {
        // 0.7.23 ZO — the chosen creature, copied that many times, in place
        // of the printed tokens. `esixResolved` keeps the layer from asking
        // again on the way back through the applier.
        const original = req.rider?.original || {};
        const n = original.amount !== undefined ? original.amount : 1;
        muts.push({ ...tokenCopySpec(picked[0], { controller: 'player', amount: n }), esixResolved: true });
        notes.push(`copied — ${n} token ${n === 1 ? 'copy' : 'copies'} of "${picked[0].name}" instead of "${original.name || 'Token'}"`);
      } else if (req.action === 'discardThenDraw') {
        picked.forEach(c => muts.push({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard' }));
        if (req.draw > 0) muts.push({ type: 'DRAW_CARDS', controller: 'ai', amount: req.draw });
        notes.push(`discarded${req.draw > 0 ? `; the AI draws ${req.draw === 1 ? 'a card' : `${req.draw} cards`}` : ''}`);
      } else if (req.action === 'putToBattlefield' || req.action === 'putLandRepeat') {
        // 0.6.0 E9a — the land enters; an untapped put leaves `tapped`
        // undefined so the land's own entry rules still evaluate.
        picked.forEach(c => muts.push({
          type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: 'player',
          ...(req.tapped ? { tapped: true } : {}),
          // EDHREC cluster 59 — Sneak Attack's riders ride the entry.
          ...(req.riders ? { putRiders: req.riders } : {})
        }));
        notes.push(`onto the battlefield${req.tapped ? ' tapped' : ''}${req.riders?.haste ? ' with haste' : ''}`);
        // EDHREC cluster 546 — and what follows the put (Budoka Gardener's flip).
        if (req.action === 'putToBattlefield' && req.afterMutations?.length) muts.push(...req.afterMutations);
        if (req.action === 'putLandRepeat') {
          muts.push({ type: 'DRAW_CARDS', controller: 'player', amount: 1 });
          notes.push('draws a card');
        }
      } else if (CHOICE_ACTIONS[req.action] && req.action !== 'destroy') {
        // 0.7.10 Y4 — exileCards / returnToBattlefield / toHand now come from
        // engine/cardPick, because the enactor's REQUEST_CHOICE can raise the
        // same request and the AI answers it in engine/mutations. Two
        // implementations of "what does this pick DO" is exactly the drift
        // 0.7.9 W8 found between freshOnEntry and cleanBattlefield, with the
        // suite green throughout. `destroy` keeps its own arm below: it
        // carries the Demonic Junker counter rider, which is request state
        // this leaf deliberately knows nothing about.
        muts.push(...pickActionMutations(req.action, picked, { controller: 'player', tapped: req.tapped, sourceName: req.sourceCardName || null }));
        notes.push(CHOICE_ACTIONS[req.action].verb + (req.tapped && req.action === 'returnToBattlefield' ? ' tapped' : ''));
      } else if (req.action === 'becomeCopyOf') {
        // 0.8.4 S16 — Shifting Woodland: the land becomes a copy of the
        // chosen graveyard card until end of turn. The land is looked up live
        // by the id the rung put on the rider.
        muts.push({
          type: 'BECOME_COPY', cardId: req.rider?.landId, sourceId: picked[0].instanceId,
          untilEndOfTurn: !!req.rider?.untilEndOfTurn, keepOwnAbilityText: req.rider?.keepOwnAbilityText || null
        });
        notes.push(`"${req.sourceCardName}" becomes a copy of it${req.rider?.untilEndOfTurn ? ' until end of turn' : ''}`);
      } else if (req.action === 'toLibraryTop') {
        picked.forEach(c => muts.push({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'library' }));
        notes.push('put on top of the library');
      } else if (req.action === 'stash') {
        // No mutations yet — the ids already rode onto the follow-up above.
        notes.push('chosen (they return after the sacrifice)');
      } else if (req.action === 'sacrificeThenReturn') {
        picked.forEach(c => muts.push({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', controller: 'player', sacrifice:true }));
        notes.push('sacrificed');
        const backIds = req.rider?.stashIds || [];
        backIds.forEach(id => muts.push({
          type: 'MOVE_CARD', cardId: id, to: 'battlefield', controller: 'player',
          ...(req.tapped ? { tapped: true } : {})
        }));
        if (backIds.length) notes.push(`${backIds.length} chosen card(s) return${req.tapped ? ' tapped' : ''}`);
      } else if (req.action === 'sacrificeForTokens') {
        // 0.7.19 — Entrapment Maneuver: the picked attacker is sacrificed and
        // its TOUGHNESS sizes the caster's Soldier mint. The number was
        // precomputed by the registry entry at resolution (the board cannot
        // change while the funnel holds this pick), so this leaf reads it off
        // the rider instead of re-deriving stats.
        picked.forEach(c => muts.push({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', controller: 'player', sacrifice:true }));
        const tough = Math.max(0, Number(req.rider?.toughnessOf?.[picked[0]?.instanceId]) || 0);
        if (tough > 0) {
          muts.push({
            type: 'CREATE_TOKEN', controller: req.rider?.tokensFor || 'ai',
            name: 'Soldier Token', typeLine: 'Token Creature — Soldier',
            power: 1, toughness: 1, color: 'white', amount: tough,
            rulesText: '1/1 white Soldier creature token.', custom: true
          });
        }
        notes.push(`sacrificed — ${tough} Soldier token(s) for the ${req.rider?.tokensFor === 'player' ? 'player' : 'AI'}`);
      } else if (req.action === 'tapForPump') {
        // 0.7.19 — Myr Battlesphere: tap the chosen Myr, pump the attacker
        // +N/+0, deal N to whatever it is attacking. Damage goes through the
        // compiled emitter's own vocabulary (damage-tagged CHANGE_LIFE /
        // DAMAGE_CREATURE at the walker) so the CR 614.6 layer applies.
        picked.forEach(c => muts.push({ type: 'TAP_UNTAP_CARD', cardId: c.instanceId, tapped: true }));
        const n = picked.length;
        const pump = n * (req.rider?.pumpPer ?? 1);
        const dmg = n * (req.rider?.damagePer ?? 1);
        const attackerAlive = req.rider?.attackerId &&
          !!findPermanent(prev, req.rider.attackerId);
        if (attackerAlive && pump > 0) {
          muts.push({ type: 'GRANT_TEMP', cardIds: [req.rider.attackerId], tempPower: pump, tempToughness: 0 });
        }
        if (dmg > 0) {
          const liveAttacker = findPermanent(prev, req.rider?.attackerId)?.card;
          const srcSnap = { name: req.sourceCardName, typeLine: liveAttacker?.typeLine || '', instanceId: req.rider?.attackerId };
          muts.push(req.rider?.walkerId
            ? { type: 'DAMAGE_CREATURE', cardId: req.rider.walkerId, amount: dmg, sourceName: req.sourceCardName,
                sourceCard: srcSnap, sourceSide: 'player' }
            // Wave-3 3E — the seat it is attacking rides the rider in a pod.
            // 4A — and when it does not (a request parked before the stamp,
            // a save, a scenario), the ATTACKER's own resolved defender is
            // the answer, not "the AI": at two seats `defenderOf` is the sole
            // live opponent, which is the same 'ai' this always wrote.
            : { type: 'CHANGE_LIFE',
                target: req.rider?.defender
                  || (liveAttacker ? defenderOf(prev, liveAttacker, 'player') : null)
                  || 'ai',
                amount: -dmg, isDamage: true,
                sourceCard: srcSnap, sourceSide: 'player' });
        }
        notes.push(`tapped — "${req.sourceCardName}" gets +${pump}/+0 and deals ${dmg} damage`);
      } else if (req.action === 'destroy') {
        // Demonic Junker's rider: a casualty of the controller's OWN side
        // grows the Vehicle. The rider rides the own-side request only —
        // and only while the source is still on a battlefield: logging
        // counters that ADD_COUNTER silently dropped would be a lie.
        const riderPresent = req.rider?.counters > 0 &&
          !!findPermanent(prev, req.rider.sourceId);
        // EDHREC cluster 139 — "If a creature you controlled was destroyed
        // this way": the counters read the casualty ledger, so an
        // indestructible or regenerated pick grows nothing.
        picked.forEach(c => muts.push({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', destroy:true, ...(riderPresent ? { casualtyKey: 'junkerOwn' } : {}) }));
        notes.push('destroyed');
        if (riderPresent) {
          muts.push({ type: 'COUNT_SIZED', controller: 'player', sourceCard: { instanceId: req.rider.sourceId, name: req.sourceCardName },
            xFrom: { kind: 'casualties', key: 'junkerOwn', verb: 'destroy', types: ['creature'] },
            parts: [{ mutation: { type: 'ADD_COUNTER', cardId: req.rider.sourceId, counterType: '+1/+1', amount: req.rider.counters }, scale: { amount: req.rider.counters } }] });
          notes.push(`"${req.sourceCardName}" gets ${req.rider.counters} +1/+1 counters if a creature of yours is destroyed this way`);
        }
      }
      let next = applyMutations(
        { ...prev, pendingCardPick: afterReq,
          logHistory: [...prev.logHistory,
            `[Trigger] "${req.sourceCardName}": PLAYER chooses ${picked.map(c => `"${c.name}"`).join(', ')} — ${notes.join('; ')}.`] },
        muts, 'player', { tokensData });
      // 0.6.0 E9a — Cultivator Colossus repeats: after the put and the
      // draw, a landful hand re-opens the pick with FRESH candidates and a
      // FRESH pickId (the modal must remount per iteration — the E8c-2
      // lesson). A decline (picked empty, handled above) ends the loop.
      if (req.action === 'putLandRepeat' && !afterReq) {
        const landsNow = cardPickPool(next, req);
        if (landsNow.length > 0) {
          const n = (req.iteration || 0) + 1;
          next = {
            ...next,
            pendingCardPick: {
              ...req, iteration: n,
              pickId: `${req.pickId.split('+r')[0]}+r${n}`, then: null
            }
          };
        }
      }
      return resumeAiQueueIfIdle(finishSpliceIfIdle(next));
    });
  };

  const handleCompleteModalChoice = ({ selectedIndices }) => {
    const pending = modalChoice;
    if (!pending) return;
    setModalChoice(null);

    // 0.6.2 G4 — a modal ABILITY: stamp the chosen modes on the stack item and
    // resolve it again. The engine takes it from there, asking for a target
    // through the ordinary ask-flow if the chosen mode needs one. The item was
    // never popped for this path (the request left the stack alone), so there
    // is nothing to put back.
    if (pending.forAbility) {
      // EDHREC cluster 135 — the ref is stamped first, synchronously: the
      // re-resolution below runs on a zero timeout and reads the ref, and the
      // state updater may not have run by then, so the mode was asked a second
      // time (found driving Silverback Elder; Hullbreaker Horror did the same).
      const stampModes = st => ({
        ...st,
        stack: (st.stack || []).map(entry => entry.instanceId === pending.item.instanceId
          ? { ...entry, chosenModes: selectedIndices }
          : entry)
      });
      gameStateRef.current = stampModes(gameStateRef.current);
      setGameState(prev => stampModes(prev));
      // Through the ref, like every other deferred re-entry in this file: the
      // freshest closure, not this render's.
      scheduleStackResolution();
      return;
    }

    setGameState(prev => {
      const modal = soleModalClause(pending.card);
      if (!modal || !modalBudgetLegal(modal, selectedIndices)) return prev;
      // EDHREC cluster 530 — a sequenced modal's modes one after another.
      const mutations = modal.sequence ? sequencedModeMutations(modal, selectedIndices, { controller: 'player', sourceCard: pending.card }) : modalMutations(modal, selectedIndices, {
        controller: 'player', sourceCard: pending.card,
        targetId: pending.item?.targetCardId || null, state: prev
      });
      const chosenText = selectedIndices.map(i => modal.modes[i].text);
      let next = applyMutations(
        { ...prev, stack: pending.newStack, logHistory: [...prev.logHistory,
          `[Modal] "${pending.card.name}": ${chosenText.join(' · ')}`] },
        mutations, 'player', { tokensData, resolvingCard: pending.card, ...(pending.deferSpellDisposal ? { deferSpellDisposal: true } : {}) });
      return resumeAiQueueIfIdle(finishSpliceIfIdle(next));
    });
  };

  /**
   * 0.4.3 Z5 — the player answered a triggered ability's choice.
   *
   * `selectedIndices` may legitimately be EMPTY: "you MAY create…" makes
   * declining a real answer, which is why the request carries min 0 rather
   * than a separate optional flag. Declining still resolves the trigger.
   */
  const handleCompleteChoicePrompt = ({ selectedIndices }) => {
    const req = choicePrompt;
    if (!req) return;
    // E9a review follow-on — two calls in one tick (a fast double-click on
    // Resolve, or a dev-verb race) both read the SAME render's choicePrompt
    // and double-applied the option (two Food tokens from one Provisioner
    // trigger, seen driving). The ref survives the render; the second call
    // sees the request already answered.
    if (answeredChoiceRef.current === req) return;
    answeredChoiceRef.current = req;
    // 0.6.0 E8c review — a MANDATORY choice (min 1, the punisher) cannot
    // resolve as nothing: an under-min or out-of-range answer leaves the
    // question standing instead of evaporating the trigger (rule 9). The
    // UI's Resolve button already enforces the floor; this guards the
    // programmatic path the same way.
    const picked = (selectedIndices || []).filter(i =>
      Number.isInteger(i) && i >= 0 && i < (req.labels || []).length);
    if (picked.length < (req.min ?? 1)) return;
    setChoicePrompt(null);
    recordHistory();
    // 3A (§9.4) — a question parked by a walk (its request rode on the
    // prompt): the chosen index goes back through `resumeRequest`; the
    // engine's resumer applies it and pops the item.
    if (req.resumeKey && req.request) {
      setGameState(prev => resumeAiQueueIfIdle(finishSpliceIfIdle(
        resumeRequest({ ...prev, isBrainstorming: false }, req.request, picked[0] ?? null, { tokensData }).state)));
      return;
    }
    setGameState(prev => {
      const idx = picked[0];
      const mutations = (idx === undefined) ? [] : (req.optionMutations[idx] || []);
      const label = (idx === undefined) ? 'nothing' : (req.labels[idx] || `option ${idx + 1}`);
      const next = applyMutations(
        { ...prev, isBrainstorming: false,
          logHistory: [...prev.logHistory, `${req.isSpell ? '[Spell]' : '[Trigger]'} "${req.sourceCardName}": PLAYER chooses ${label === 'nothing' ? 'nothing' : `“${label}”`}.`] },
        mutations, 'player', { tokensData, resolvingCard: null });
      return resumeAiQueueIfIdle(finishSpliceIfIdle(next));
    });
  };

  /**
   * 0.4.3 Z3 — the player has ordered the top N (or asked to shuffle instead).
   *
   * `selectedInstanceIds` is the order they want to SEE them in, so the first
   * pick is the next card drawn and goes on top. The riders run afterwards,
   * which is the whole reason they were carried on the request rather than
   * applied when it was issued: Ponder's draw has to take the card the player
   * just chose, not the one that was there before they chose.
   */
  const handleCompleteReorderTop = ({ selectedInstanceIds, shuffleInstead }) => {
    const req = reorderTop;
    if (!req) return;
    setReorderTop(null);
    recordHistory();
    setGameState(prev => {
      const looked = req.cards || [];
      // The invariant, enforced rather than assumed: the cards that came OFF
      // the library go back, each exactly once. An answer cannot duplicate a
      // card (a repeated id) and cannot lose one (an incomplete answer keeps
      // the unplaced cards, in their original relative order, behind the ones
      // the player placed). A picker is user input; a library that can grow a
      // second copy of a card is not a bug worth trusting a UI not to cause.
      const byId = new Map(looked.map(c => [c.instanceId, c]));
      const ordered = [];
      if (!shuffleInstead) {
        selectedInstanceIds.forEach(id => {
          const c = byId.get(id);
          if (c) { ordered.push(c); byId.delete(id); }
        });
      }
      looked.forEach(c => {
        if (byId.has(c.instanceId)) { ordered.push(c); byId.delete(c.instanceId); }
      });

      let library = [...ordered, ...(prev.playerLibrary || [])];
      const logs = [...prev.logHistory];
      if (shuffleInstead) {
        library = shuffle(library);
        logs.push(`PLAYER shuffles their library.`);
      } else {
        logs.push(`PLAYER puts ${ordered.length} card${ordered.length === 1 ? '' : 's'} back on top in their chosen order.`);
      }

      let updated = {
        ...prev,
        playerLibrary: library,
        stack: (prev.stack || []).filter(s => s.instanceId !== req.resolveItem?.instanceId),
        isBrainstorming: false,
        logHistory: logs
      };
      // The riders, and then the spell itself to the graveyard — applyMutations
      // with `resolvingCard` handles that placement, which is what it means.
      updated = finishSpliceIfIdle(applyMutations(updated, req.thenMutations || [], 'player', {
        tokensData, resolvingCard: req.card, ...(req.deferSpellDisposal ? { deferSpellDisposal: true } : {})
      }));
      return resumeAiQueueIfIdle(updated);
    });
  };

  const handleCompleteBrainstorm = ({ selectedInstanceIds }) => {
    recordHistory();
    setGameState(prev => {
      let updated = { ...prev };
      const logs = [...updated.logHistory];
      const card = brainstormState.card;

      if (!card) return prev;

      // Move chosen cards from hand to top of library
      const cardsToPutBack = selectedInstanceIds.map(id => updated.playerHand.find(c => c.instanceId === id)).filter(Boolean);
      const finalHand = updated.playerHand.filter(c => !selectedInstanceIds.includes(c.instanceId));

      // The last card chosen is on the very top of the library (drawn first), so reverse selection order
      const putBackReversed = [...cardsToPutBack].reverse();
      updated.playerLibrary = [...putBackReversed, ...updated.playerLibrary];
      updated.playerHand = finalHand;

      // EDHREC cluster 464 — counted, never named: the log feeds every seat.
      if (cardsToPutBack.length) logs.push(`PLAYER puts ${cardsToPutBack.length} card${cardsToPutBack.length === 1 ? '' : 's'} from hand on top of their library.`);

      // Move Brainstorm to graveyard — 0.8.4 S16: unless it is a COPY, which
      // ceases to exist (CR 707.10a), or disposal is deferred for pending splice.
      if (!brainstormState.deferSpellDisposal) {
        if (card.isCopy) {
          logs.push(`[Stack Resolve] The copy of "${card.name}" resolves and ceases to exist.`);
        } else {
          const filed = resolvedSpellFiling(card, 'player', { exileOnResolve: !!brainstormState?.resolveItem?.exileOnResolve });
          const fileKey = filed.zone === 'Exile' ? 'playerExile' : filed.zone === 'Hand' ? 'playerHand' : 'playerGraveyard';
          updated[fileKey] = [...(updated[fileKey] || []), filed.card];
          logs.push(filed.line);
        }
      }

      // Update stack
      updated.stack = brainstormState.newStack || prev.stack;

      // Reset brainstorming flag
      updated.isBrainstorming = false;

      // EDHREC cluster 127 — the resolved Brainstorm's arrival (Rest in Peace exiles it).
      updated = finishSpliceIfIdle(observeGraveyardArrivals(prev, {
        ...updated,
        logHistory: logs
      }));
      // Resume AI execution if queue exists and stack is empty — wave-4 fix
      // pass (problem 6), through the one gate for the same reason as the
      // library search above: this closure's `isAiExecuting` is an older
      // render's and a Brainstorm parked mid-queue could strand it.
      resumeAiQueueIfIdle(updated);
      return updated;
    });

    // Reset brainstorm state
    setBrainstormState({
      isOpen: false,
      card: null,
      controller: 'player',
      resolveItem: null,
      newStack: null
    });
  };

  // MANUAL SANDBOX CONTROLS (PLAYER ACTIONS)
  const handlePlayerPlayLand = (card,faceIndex) => {
    const chosen=landFaceForPlay(card,faceIndex);
    if(!chosen){notifyRule('Choose a playable land face.');return;}
    // 0.7.14 — THE LIVE STATE, not the render's closure over it.
    //
    // Found by driving a real game: the player played TWO lands on one turn.
    // `gameState` is this render's snapshot, and two plays dispatched before
    // React re-renders both read the SAME pre-play `landsPlayedThisTurn`, so
    // the second sails through a gate that is doing its job perfectly against
    // stale data. A fast double-click is the human version of the same thing.
    //
    // `gameStateRef.current` is the value the rest of this handler already
    // trusts — the landfall read eight lines below has used it since 0.6.2.
    // The gate was the one part still reading the closure.
    const live = gameStateRef.current || gameState;
    if(!sandboxMode&&!canPlayLandNow(live,'player').ok){notifyRule(canPlayLandNow(live,'player').reason);return;}
    // 0.7.20 ZD — plus this turn's one-shot allowance (Explore's EXTRA_LAND_DROP).
    const maxLands = 1 + getExtraLandAllowance(live.playerBattlefield || playerBattlefield, live) + (live.extraLandDrops?.player || 0);
    const currentPlayed = live.landsPlayedThisTurn || (live.hasPlayedLandThisTurn ? 1 : 0);
    const liveActive = live.activePlayer ?? activePlayer;

    if (!sandboxMode && liveActive === 'player' && currentPlayed >= maxLands) {
      notifyRule(`You can only play ${maxLands} land${maxLands > 1 ? 's' : ''} per turn.`);
      return;
    }
    if (!sandboxMode && liveActive !== 'player') {
      notifyRule('You can only play lands during your own turn.');
      return;
    }
    // Landfall toast computed before the updater (from existing battlefield),
    // since enterBattlefield fires landfall internally rather than through the
    // toast-emitting triggerLandfall binding.
    const preField = (gameStateRef.current || gameState)?.playerBattlefield || [];
    const landfallFired = [...new Set(preField.filter(c => hasRegisteredTrigger('landfall', c)).map(c => c.name))];
    if (landfallFired.length > 0) {
      toast(`Landfall: ${landfallFired.map(n => `"${n}"`).join(', ')} trigger${landfallFired.length > 1 ? 's' : ''} resolve${landfallFired.length > 1 ? '' : 's'}.`, 'trigger');
    }

    recordHistory();

    setGameState(prev => {
      if(!sandboxMode&&(!canPlayLandNow(prev,'player').ok||
        (prev.landsPlayedThisTurn||(prev.hasPlayedLandThisTurn?1:0))>=1+getExtraLandAllowance(prev.playerBattlefield, prev)+(prev.extraLandDrops?.player||0)))return prev;
      const physical=[...prev.playerHand,...(prev.playerGraveyard||[]),...(prev.playerLibrary||[]).slice(0,1),
        ...seatsOf(prev).flatMap(side=>prev[zoneKey(side,'Exile')]||[])].find(c=>c.instanceId===chosen.instanceId);
      const card=landFaceForPlay(physical,chosen.modalFaceIndex??faceIndex);
      if(!card)return prev;
      const nextPlayed = (prev.landsPlayedThisTurn || 0) + 1;
      // 0.6.2 G1 — "you may PLAY those cards" covers playing a land, and an
      // impulse-exiled land is played from EXILE. instanceIds are unique, so
      // filtering both piles removes it from wherever it actually is rather
      // than assuming the hand.
      const fromExile = seatsOf(prev).flatMap(side=>prev[zoneKey(side,'Exile')] || [])
        .some(c => c.instanceId === card.instanceId);
      if (fromExile && !sandboxMode && (!card.castPermission?.includeLands || !castableFromExile(card,prev,'player') ||
        !canPlayLandNow(prev,'player').ok)) return prev;
      // 0.7.22 ZM — a land played from the GRAVEYARD leaves it, and only while
      // a permanent grants that (re-read here, at removal, the 0.7.2 R1 rule).
      const fromGraveyard = (prev.playerGraveyard || []).some(c => c.instanceId === card.instanceId);
      // EDHREC cluster 242 — or a land discarded this turn, by its mayhem (Oscorp Industries).
      // EDHREC cluster 261 — or Muldrotha's one land a turn, spent as it is played.
      const muldrothaLand = fromGraveyard && !canPlayLandsFromGraveyard(prev.playerBattlefield) && !mayhemLandPlayable(prev, card, 'player')
        ? graveyardLandPermission(prev, 'player', source => !hasLostAllAbilities(computeStatics(prev), source)) : null;
      if (fromGraveyard && !sandboxMode && !canPlayLandsFromGraveyard(prev.playerBattlefield) && !mayhemLandPlayable(prev, card, 'player') && !muldrothaLand) {
        return {
          ...prev,
          logHistory: [...prev.logHistory, `[Rules] "${card.name}" cannot be played from your graveyard — nothing you control allows it.`]
        };
      }
      if (muldrothaLand) prev = spendGraveyardPermission(prev, muldrothaLand.useKey);
      // 0.8.0 S6 — a land played from the TOP OF THE LIBRARY (Oracle of Mul
      // Daya, Courser of Kruphix): only the top card, only under the grant.
      const fromTop = (prev.playerLibrary || [])[0]?.instanceId === card.instanceId;
      if (fromTop && !sandboxMode && !canPlayLandsFromTop(prev.playerBattlefield, card, { state: prev, controller: 'player' })) {
        return {
          ...prev,
          logHistory: [...prev.logHistory, `[Rules] "${card.name}" cannot be played from the top of your library — nothing you control allows it.`]
        };
      }
      let updated = {
        ...prev,
        playerHand: prev.playerHand.filter(c => c.instanceId !== card.instanceId),
        playerExile: (prev.playerExile || []).filter(c => c.instanceId !== card.instanceId),
        ...Object.fromEntries(seatsOf(prev).map(side=>[zoneKey(side,'Exile'),(prev[zoneKey(side,'Exile')] || []).filter(c=>c.instanceId!==card.instanceId)])),
        playerGraveyard: (prev.playerGraveyard || []).filter(c => c.instanceId !== card.instanceId),
        playerLibrary: fromTop ? (prev.playerLibrary || []).filter(c => c.instanceId !== card.instanceId) : prev.playerLibrary,
        landsPlayedThisTurn: activePlayer === 'player' ? nextPlayed : (prev.landsPlayedThisTurn || 0),
        hasPlayedLandThisTurn: activePlayer === 'player' ? true : prev.hasPlayedLandThisTurn,
        logHistory: [...prev.logHistory, `PLAYER plays land: "${card.name}"`]
      };
      // The single battlefield-entry path: fires special-land behavior (Temple
      // scry, shock, karoo bounce, check/reveal-tapped) + landfall + ETB. Land
      // enters untapped unless evaluateLandEntry decides otherwise.
      updated = enterPlayedLand(updated, card, 'player', fromExile, { tokensData });
      return updated;
    });
  };

  // EDHREC cluster 129 — where the human's cast comes from, as the one word
  // the face rules read ('graveyard', 'exile', 'library', 'hand').
  const castZoneOf = (live, physicalCard) => {
    const id = physicalCard?.instanceId;
    if (!live || !id) return 'hand';
    const has = key => (live[key] || []).some(c => c.instanceId === id);
    if (has('playerGraveyard')) return 'graveyard';
    if (seatsOf(live).some(seat => has(zoneKey(seat, 'Exile')))) return 'exile';
    if (has('playerLibrary')) return 'library';
    return 'hand';
  };

  const handlePlayerCastSpell = (physicalCard) => {
    // EDHREC cluster 113 — a split card with an aftermath half is cast as ONE
    // face: the aftermath half from the graveyard, the front from anywhere
    // else (engine/splitFaces.js). Everything below — timing, cost, targets,
    // the stack item — reads the face.
    // EDHREC cluster 114 — a split card with two castable halves asks which
    // one first; the answer rides the card back through this same entry.
    // EDHREC cluster 129 — and an adventurer (the permanent or its Adventure)
    // or a modal double-faced card with a nonland back face. The zone decides
    // what may be cast: an adventurer exiled ON AN ADVENTURE is only ever its
    // permanent face, so an exile cast must be seen as one.
    const castZone = castZoneOf(gameStateRef.current, physicalCard);
    if (needsFaceChoice(physicalCard, castZone) && physicalCard.chosenHalf == null) {
      setSplitFacePrompt({ card: physicalCard, zone: castZone,
        onChoose: (index) => { setSplitFacePrompt(null); handlePlayerCastSpell({ ...physicalCard, chosenHalf: index }); } });
      return;
    }
    // EDHREC cluster 552 — a new cast asks sneak, web-slinging and teamwork again.
    const card = withoutReturnCastStamps(castFaceOf(physicalCard, castZone));
    // Play report 2026-10-27 — through notifyRule (toast + log), not the log
    // alone: a double-click on a hand card and a drag to the lane end here,
    // and a refusal only the log knew about read as a click that did
    // nothing. The one that matters most is the block window's ("Declare
    // your blockers first — click Confirm Blocks", engine/declarationWindow.js).
    const timing = !sandboxMode && printedCastTimingProblem(card, gameStateRef.current, 'player');
    if (timing) {
      notifyCastRefusal(card, timing);
      return;
    }
    // The shared target session handles recognized any-number spells.
    // Keep the explicit refusal for variable shapes it cannot execute.
    if (needsVariableTargets(card) && !fixedSpellTargetSpec(card, gameStateRef.current || gameState, 'player')) {
      notifyRule(`"${card.name}" targets any number of creatures — this engine can't ask for that yet, so the card stays in your hand.`);
      return;
    }
    // The kicker question, first — before targets, because a kicked spell
    // can aim differently (EDHREC cluster 105, Tear Asunder's "If this spell
    // was kicked, exile target nonland permanent instead"). This used to be
    // asked for Grow from the Ashes alone, by name; every printed Kicker line
    // gets the question now, with its own cost and its own kicked sentence.
    if (getKickerCost(card) && !card.chosenModes) {
      setKickerPrompt({
        isOpen: true,
        card: card,
        // EDHREC cluster 537 — the answer is no kick, the one printed kicker
        // (`true`), or the printed kickers paid of "Kicker {A} and/or {B}"
        // (their indexes). The kick rides the card from here (engine/kicker.js),
        // so every reader on the way to the stack sees the kicked spell.
        onConfirm: (kicked) => {
          setKickerPrompt(CLOSED_KICKER);
          const kickedWith = kickedWithFor(card, kicked);
          executeCastSpell(kickedWith ? { ...card, ...kickedStamps(card, kickedWith) } : withoutKick(card), !!kickedWith);
        }
      });
      return;
    }
    executeCastSpell(withoutKick(card), false);
  };

  // EDHREC cluster 209 — cast face down (morph, megamorph, disguise): a 2/2
  // creature spell with no text for {3}, from the hand. The face-down object
  // walks the ordinary cast path: its own timing (no flash), no targets, the
  // {3} the cost chain charges for `castFaceDown`.
  const handlePlayerCastFaceDown = (physicalCard) => {
    const live = gameStateRef.current || gameState;
    const printed = faceDownCastOf(physicalCard);
    if (!printed || !(live.playerHand || []).some(c => c.instanceId === physicalCard.instanceId)) {
      notifyRule(`"${physicalCard.name}" can be cast face down only from your hand, and only with morph, megamorph or disguise.`);
      return;
    }
    const card = { ...faceDownObject(physicalCard, printed.keyword), castFaceDown: true };
    const timing = !sandboxMode && printedCastTimingProblem(card, live, 'player');
    if (timing) { notifyRule(`Face-down creature: ${timing}`); return; }
    executeCastSpell(card, false);
  };
  // EDHREC cluster 209 — turn a face-down permanent face up: a special action
  // (no stack), paid from the pool and lands like suspend; the manual payment
  // modal resumes here with the chosen sources.
  const handlePlayerTurnFaceUp = (card, manualPayment = null, kind = null) => {
    const live = gameStateRef.current || gameState;
    const reason = turnFaceUpError(live, card, 'player', { sandbox: sandboxMode });
    if (reason) { notifyRule(reason); return; }
    const option = (kind && faceUpOptions(card).find(o => o.kind === kind)) || payableFaceUpOptions(live, card, 'player')[0] || faceUpOptions(card)[0];
    const payment = manualPayment || turnFaceUpPayment(live, card, 'player', option);
    if (!payment?.ok) { setManaPayment({ card, cost: parseManaCost(option.cost), faceUp: option.kind, reasonHint: payment?.reason }); return; }
    recordHistory();
    setGameState(prev => {
      const result = turnFaceUp(prev, card.instanceId, 'player', { payment, kind: option.kind, tokensData });
      return result.ok ? result.state : { ...prev, logHistory: [...prev.logHistory, `[Rules] ${result.reason}`] };
    });
  };

  // EDHREC cluster 281 — unlock a Room's locked door: a special action (no
  // stack) as a sorcery, paid as turning face up is; the manual payment modal
  // resumes here with the chosen sources.
  const handlePlayerUnlockDoor = (card, door, manualPayment = null) => {
    const live = gameStateRef.current || gameState;
    const reason = unlockDoorError(live, card, 'player', door);
    if (reason) { notifyRule(reason); return; }
    const payment = manualPayment || unlockDoorPayment(live, card, 'player', door);
    if (!payment?.ok) { setManaPayment({ card, cost: unlockCost(live, card, 'player', door), unlockDoor: door, reasonHint: payment?.reason }); return; }
    recordHistory();
    setGameState(prev => {
      const result = unlockDoor(prev, card.instanceId, 'player', { door, payment, tokensData });
      return result.ok ? result.state : { ...prev, logHistory: [...prev.logHistory, `[Rules] ${result.reason}`] };
    });
  };

  const handleResolutionCastChoice = ({ selectedIndices }) => {
    const live = gameStateRef.current;
    const request = live?.pendingResolutionCast;
    if (!request || request.controller !== 'player') return;
    const candidates = resolutionCastCandidates(live);
    const candidate = candidates[selectedIndices[0]];
    // EDHREC cluster 531 — a commander offered from the command zone (Geode
    // Golem) is cast by the commander's own path, for its tax alone.
    if (candidate && request.sourceZone === 'Command') handlePlayerCastCommander(candidate.instanceId);
    else if (candidate) handlePlayerCastSpell(candidate);
    // EDHREC cluster 145 (review) — a declined window (discover's "put it
    // into your hand") ends a resolution: a paused AI queue resumes, as it
    // does after every other request.
    else setGameState(prev => resumeAiQueueIfIdle(finishSpliceIfIdle(finishResolutionCast(prev, null, { tokensData }))));
  };

  /**
   * Shared cast path for hand spells and the commander. When `payment` is
   * present its tapPlan/poolSpend are applied atomically with the cast; in
   * sandbox mode payment is null and the spell is free (old behavior).
   */
  const castWithPayment = (card, opts = {}) => {
    const {
      isKicked = false, isCommander = false, payment = null, cost = null,
      xValue = 0, explicitTargetId = null, addlChoice = null,
      freeCast = false, isOverloaded = false, exileOnResolve = false
    } = opts;
    // Play report 2026-10-27 — the timing re-check with the chosen X (below,
    // inside the updater) can only write a log line there; asked first here
    // against the live state, its refusal reaches the toast as well, before
    // an undo point is taken for a cast that never happens.
    const xTiming = !sandboxMode && printedCastTimingProblem({ ...card, xValue, xChosen: true }, gameStateRef.current, 'player');
    if (xTiming) { notifyCastRefusal(card, xTiming); return; }
    recordHistory();

    // 0.5.2 — cast-time modal choice riding the card (Casualties of War).
    // Its targets are PER MODE; the stack item carries the plural array so
    // the fizzle gate and canRespond read every target, and the legacy
    // scalar stays the first id for old readers.
    const chosenModes = !isCommander ? (card.chosenModes || null) : null;
    const modeTargets = chosenModes ? (card.modeTargets || []) : null;
    // 0.8.1 — X targets collected after payment (Curse of the Swine).
    const multiTargets = Array.isArray(card.multiTargets) ? card.multiTargets : null;
    const targetGroups = Array.isArray(card.targetGroups) ? card.targetGroups : null;

    // Explicit battlefield target (click-to-target removal) wins; otherwise
    // instants may target the top item of the stack (counterspell support).
    // A modal cast never defaults to the stack top — its targets are its own.
    const currentStack = gameStateRef.current?.stack || [];
    let targetCardId = explicitTargetId;
    if (!targetCardId && !isCommander && !chosenModes && /\b(?:instant|sorcery)\b/i.test(card.typeLine || '') && /\bcounter target\b[^.]*\bspell\b/i.test(card.rulesText || '')) {
      targetCardId = [...currentStack].reverse().find(i => !i.card?.isAbility && !i.card?.isTrigger)?.instanceId || null;
    }

    // The mode stamps must NOT survive on the card object itself: the choice
    // lives on the stack item, and the card goes on to the graveyard, where a
    // stale truthy `chosenModes` would make a recast (Eternal Witness,
    // Regrowth) skip the mode prompt and auto-aim at the old, dead targets.
    // EDHREC cluster 247 — and the colors it spent (sunburst).
    const castCard = { ...card, castManaSpent:payment?.manaSpentAmount||0, castColorsSpent:colorsSpentBy(payment) };
    delete castCard.castManaHasteTurn; delete castCard.drawnAtTurn;
    if (!freeCast && spentHasteMana(payment, card)) castCard.castManaHasteTurn = turnOrdinal(gameStateRef.current);
    // EDHREC cluster 392 — whether a Treasure's mana paid for it (Rain of Riches).
    delete castCard.castTreasureMana; if (!freeCast && treasureManaSpent(payment, gameStateRef.current?.playerBattlefield)) castCard.castTreasureMana = true;
    // EDHREC cluster 274 — the spent-mana riders this spell meets (engine/castRiders.js).
    delete castCard.castManaRiders;
    { const riders = freeCast ? [] : castRidersFor(payment, card, gameStateRef.current, 'player'); if (riders.length) castCard.castManaRiders = riders; }
    delete castCard.chosenModes;
    delete castCard.modeTargets;
    delete castCard.multiTargets;
    delete castCard.targetGroups;
    delete castCard.bestowChosen;
    // 0.6.0 E12a review — the permission is SPENT by this cast. Dropping
    // it here is what keeps the resolved (or countered, or later dead)
    // card from carrying a free-cast stamp into the graveyard, where the
    // review drove an unlimited re-cast loop off exactly that.
    delete castCard.castPermission; delete castCard.zoneChoiceMade;
    // EDHREC cluster 212 — a foretold card is cast face up (a face-down SPELL keeps its front hidden).
    if (!castCard.faceDownFront) delete castCard.faceDown;
    // EDHREC cluster 239 — a hidden-away card is face up once cast.
    delete castCard.hideawayOf; delete castCard.hiddenBy;
    // EDHREC cluster 212 — "if this spell was cast from exile / was foretold",
    // read off the spell at resolution; restoreCastFace strips both.
    delete castCard.castFromExile; delete castCard.foretold;
    // EDHREC cluster 214 — the buyback paid for THIS cast rides the spell.
    // EDHREC cluster 520 — a land sacrificed for it too (Constant Mists).
    delete castCard.castBuyback; if (card.buyback || castLandBuyback(card, gameStateRef.current, 'player', addlChoice?.additionalCostChoices)) castCard.castBuyback = true; delete castCard.buyback;
    // EDHREC cluster 227 — the bargain branch this cast took.
    delete castCard.bargained; if (castBargained(card, gameStateRef.current, 'player', addlChoice?.additionalCostChoices)) castCard.bargained = true;
    // EDHREC cluster 537 — and a "Kicker—<cost>" this cast paid (a sacrifice, life, a tap).
    if (castKickerPaid(card, gameStateRef.current, 'player', addlChoice?.additionalCostChoices)) castCard.isKicked = true;
    // EDHREC cluster 557 — and the optional waterbend it paid ("if this spell's additional cost was paid").
    delete castCard.additionalCostPaid; if (castWaterbendPaid(card, gameStateRef.current, 'player', addlChoice?.additionalCostChoices)) castCard.additionalCostPaid = true;
    // EDHREC cluster 563 — behold stamp ("If a Dragon was beheld" / "If this spell's additional cost was paid").
    delete castCard.beheld; delete castCard.beheldSubtype;
    const beheldInfo = castBeheld(card, gameStateRef.current, 'player', addlChoice?.additionalCostChoices, addlChoice || {});
    if (beheldInfo) { castCard.beheld = true; if (beheldInfo.subtype) castCard.beheldSubtype = beheldInfo.subtype; castCard.additionalCostPaid = true; }
    // EDHREC cluster 243 — casualty and conspire paid: pushSpellToStack copies the spell.
    stampCastCopies(castCard, card, gameStateRef.current, 'player', addlChoice?.additionalCostChoices);
    // EDHREC cluster 538 — the replicate count is the cast's (the stack item's), never the card's.
    delete castCard.replicateTimes;
    // EDHREC cluster 559 — splice choices belong to THIS cast, never the card.
    delete castCard.spliced;
    // EDHREC cluster 238 — "if evidence was collected": the cards the picker exiled.
    delete castCard.evidenceCollected; if ((addlChoice?.evidenceIds || []).length) castCard.evidenceCollected = true;
    // EDHREC cluster 531 — a card a resolution window only holds in exile is cast from where it was found.
    if (!stagedCastFrom(card) && seatsOf(gameStateRef.current).some(s => (gameStateRef.current[zoneKey(s, 'Exile')] || []).some(c => c.instanceId === card.instanceId))) castCard.castFromExile = true;
    if (card.castPermission?.foretell) castCard.foretold = true;
    // EDHREC cluster 129 — the face question's answer rode the card in; the
    // spell on the stack is the face itself.
    delete castCard.chosenHalf;
    delete castCard.linkedExile;
    // 0.7.19 — and the same for evoke: the decision belongs to THIS cast, so it
    // travels on the stack item below and never on the card. See the note at
    // the entry site in resolution.js.
    const wasEvoked = !!card.evoked;
    delete castCard.evoked;
    // Deck D — impending, on the same terms.
    const wasImpended = !!card.impended;
    delete castCard.impended;
    // 0.7.19 — WHERE this cast came from, as a fact about ONE cast, riding the
    // STACK ITEM beside `exileOnResolve` and `evoked` rather than the card.
    // Apex of Power's "if this spell was cast from your hand" is the only
    // reader today; a stamp on the card would survive into the graveyard and
    // answer for a later cast that came from somewhere else.
    //
    // Derived rather than passed in: the four zones are already distinguishable
    // here, and `castableFromExile` is asked rather than `card.castPermission`
    // because that is the ONE answer to "is this really an exile cast" — a
    // stale stamp on a card that has since reached a hand must not read as one.
    const castFrom = isCommander ? 'command' : stagedCastFrom(card) ? stagedCastFrom(card)
      : seatsOf(gameStateRef.current).some(side=>(gameStateRef.current[zoneKey(side,'Graveyard')]||[]).some(c=>c.instanceId===card.instanceId)) ? 'graveyard'
        : gameStateRef.current.playerLibrary?.[0]?.instanceId===card.instanceId ? 'library'
        : castableFromExile(card, gameStateRef.current, 'player') ? 'exile'
          : 'hand';
    if (castFrom === 'graveyard' && graveyardCastOption(card,gameStateRef.current,'player')?.keyword === 'escape') castCard.escaped = true;
    else delete castCard.escaped;
    const stackItem = {
      instanceId: generateInstanceId('stack'),
      // `isOverloaded` rides on the card the way `isKicked` does, so
      // resolution reads the mode off the stack item rather than guessing.
      card: isCommander ? { ...castCard, xValue } : { ...castCard, isKicked: isKicked || castCard.isKicked === true, xValue, ...(isOverloaded ? { isOverloaded: true } : {}) },
      controller: 'player',
      ...(replicateTapCost(card)?{replicateCount:addlChoice?.tapIds?.length||0}:replicateManaCost(card)?{replicateCount:card.replicateTimes||0}:{}),
      targetCardId: chosenModes ? (modeTargets[0]?.targetId ?? null) : (multiTargets ? (multiTargets[0] ?? null) : targetCardId),
      ...(chosenModes ? {
        chosenModes,
        modeTargets,
        targetCardIds: modeTargets.map(t => t.targetId).filter(Boolean)
      } : {}),
      ...(multiTargets ? { targetCardIds: multiTargets } : {}),
      ...(targetGroups ? {targetGroups, targetCardIds:targetGroups.map(g=>g.targetId), targetCardId:targetGroups[0]?.targetId??null} : {}),
      // EDHREC cluster 65 — every cast records whether it happened in its
      // controller's main phase (an addendum reads it at resolution).
      castDuringOwnMain: gameStateRef.current.activePlayer==='player' && ['main1','main2'].includes(gameStateRef.current.currentPhase),
      countered: false,
      // EDHREC — whether this cast moved any mana (Boromir's "if no mana was
      // spent to cast it"); null in sandbox mode, where nothing is paid and
      // the listeners read unknown.
      manaSpent: manaSpentFor(payment, freeCast),
      // 0.7.9 X6 — flashback exiles the card on resolution (CR 702.34a). The
      // marker rides the STACK ITEM and never the card object, which is the
      // whole lesson of `delete castCard.castPermission` a few lines up: a
      // stamp that outlives its zone drove an unlimited re-cast loop. This one
      // is consumed by disposal and dies with the item.
      ...((exileOnResolve || card.castPermission?.exileOnResolve) ? { exileOnResolve: true } : {}),
      // EDHREC cluster 133 — the creatures sacrificed to cast it (Dread
      // Return's flashback): chosen after its target, never its target.
      ...(addlChoice?.sacrificeIds?.length ? { costSacrificedIds: [...addlChoice.sacrificeIds] } : {}),
      // EDHREC cluster 133 — Dire Fleet Daredevil's exile replaces only the graveyard.
      ...(!exileOnResolve && card.castPermission?.exileOnResolve && card.castPermission.exileScope ? { exileScope: card.castPermission.exileScope } : {}),
      ...(wasEvoked ? { evoked: true } : {}),
      ...(wasImpended ? { impended: true } : {}),
      // EDHREC cluster 109 — a cast through Conduit of Worlds' window locks
      // the seat out of further casts this turn (the funnel stamps the lock).
      ...(card.castPermission?.lockAfter ? { castLockAfter: card.castPermission.sourceName || true } : {}),
      // 0.8.4 S16 — copy's id was handled at stack entry.
      castFrom,
      ...(isCommander ? { isCommander: true } : {})
    };

    setGameState(prev => {
      let updated = { ...prev };
      const logs = [...prev.logHistory];
      let sacrificeMutations = [];

      if (compiledSpellTargetSpec(card)?.zone === 'players' && !zoneTargetLegal(prev,compiledSpellTargetSpec(card),'player',stackItem.targetCardId)) return prev;
      if (!fixedTargetSelection(prev, stackItem.card, 'player', stackItem.targetCardIds)) return prev;
      if (!sequencedSpellSelection(prev, card, 'player', stackItem.targetCardIds)) return prev;
      if (!groupedTargetSelection(prev,card,'player',stackItem.targetGroups)) return prev;
      const zoneSpec=compiledSpellTargetSpec(card);
      if(zoneSpec?.battlefieldIdentity&&!zoneTargetLegal(prev,{...zoneSpec,zone:'battlefield',sourceCard:card},'player',stackItem.targetCardId)) return prev;
      if(['graveyard','damageTargets'].includes(zoneSpec?.zone)&&!zoneTargetLegal(prev,zoneSpec,'player',stackItem.targetCardId)) return prev;
      const modeSpecs = modalTargetSpecs(card);
      if ((chosenModes || modeSpecs?.some(spec => ['graveyard','players','damageTargets'].includes(spec?.zone) || spec?.counterFilter)) &&
          !modalSelectionLegal(prev, card, 'player', chosenModes, (modeTargets || []).map(t => t.targetId), {xValue,modeTargets})) return prev;
      if (isAura(card) && enchantScope(card) === 'graveyard') {
        if (!zoneTargetLegal(prev, graveyardAuraTargetSpec(card), 'player', stackItem.targetCardId)) return prev;
      } else if (isAura(card) && enchantScope(card) !== 'player') {
        const host = findPermanent(prev, stackItem.targetCardId), statics = computeStatics(prev);
        if (!host || host.card.phasedOut || !canEnchant(card, host.card, statics, { state: prev, auraController: 'player', hostController: host.seat }) || !canTarget(card, 'player', host.card, host.seat, statics, 'spell')) return prev;
      }

      const convokeProblem=convokePaymentProblem(card,prev.playerBattlefield,payment,playerSolveCtx(prev,card,null,addlChoice));
      if(convokeProblem)return {...prev,logHistory:[...prev.logHistory,`[Rules] ${card.name}: ${convokeProblem}`]};
      // EDHREC cluster 557 — a spell's waterbend part may be paid with creatures too.
      const improviseProblem=improvisePaymentProblem(card,prev.playerBattlefield,payment,{...playerSolveCtx(prev,card,null,addlChoice),improviseGranted:!!prev.nextSpellImprovise?.player||!!cost?.waterbend,waterbend:!!cost?.waterbend});
      if(improviseProblem)return {...prev,logHistory:[...prev.logHistory,`[Rules] ${card.name}: ${improviseProblem}`]};
      stackItem.card={...stackItem.card};delete stackItem.card.convokedBy;
      if(payment?.convoke?.length)stackItem.card={...stackItem.card,convokedBy:payment.convoke};
      const additionalPayment = validateAdditionalCastPayment(card, prev, 'player',
        { ...addlChoice, chosenModes, targetCardId: stackItem.targetCardId, targetCardIds: stackItem.targetCardIds }, { payment, checkTarget: true });
      if (!additionalPayment.ok) return { ...prev, logHistory: [...prev.logHistory,
        `[Rules] ${card.name}: ${additionalPayment.reason}`] };
      // EDHREC cluster 132 — with the chosen X (Void Winnower's even mana value).
      // The guard on committed state; the toast was raised at the top (2026-10-27).
      if(!sandboxMode&&printedCastTimingProblem({...card,xValue,xChosen:true},prev,'player')){const why=printedCastTimingProblem({...card,xValue,xChosen:true},prev,'player');return { ...prev, logHistory: [...prev.logHistory, `[Rules] ${why}`] };}
      const discardChoice = castDiscardSelection(card, prev, 'player', addlChoice?.discardIds || [], addlChoice?.additionalCostChoices);
      const exileChoice = castExileSelection(card, prev, 'player', addlChoice?.exileIds || [], addlChoice?.additionalCostChoices);
      const beholdChoice = castBeholdSelection(card, prev, 'player', addlChoice?.beholdIds || null, addlChoice?.additionalCostChoices, addlChoice || {});
      const exileCostLink=((exileChoice.linked && exileChoice.ids.length) || (beholdChoice.linkedToSource && beholdChoice.exileIds.length)) ? stackItem.instanceId : null;
      stackItem.card={...stackItem.card};delete stackItem.card.castCostExile;delete stackItem.card.exileCostLink;
      if(exileCostLink)stackItem.card.exileCostLink=exileCostLink;
      if (!exileChoice.ok) return { ...prev, logHistory: [...prev.logHistory,
        `[Rules] "${card.name}" needs ${exileChoice.count} other graveyard cards exiled as its cost.`] };
      if (!beholdChoice.ok) return { ...prev, logHistory: [...prev.logHistory,
        `[Rules] "${card.name}" needs ${beholdChoice.count} eligible card(s) beheld as its cost.`] };
      if (!discardChoice.ok) {
        return { ...prev, logHistory: [...prev.logHistory,
          `[Rules] "${card.name}" needs ${discardChoice.count} eligible card(s) discarded as its additional cost.`] };
      }
      const hostLifeCost = (additionalPayment.costs || [])
        .filter(atom => atom.kind === 'life')
        .reduce((sum, atom) => sum + (Number.isFinite(atom.amount) ? atom.amount : Number(addlChoice?.xLife) || 0), 0);
      const spReserved = {
        sacrificeIds: additionalPayment.sacrificeIds || [],
        returnIds: additionalPayment.returnIds || [],
        tapIds: additionalPayment.tapIds || [],
        exileIds: [...(exileChoice.ids || []), ...(beholdChoice.exileIds || []), ...(additionalPayment.evidenceIds || []), ...(additionalPayment.pitchIds || [])],
        discardIds: discardChoice.ids || [],
        lifeCost: hostLifeCost
      };
      const spPlan = card.spliced?.length ? validateAndPlanSplices(card, prev, 'player', { splices: card.spliced }, { payment, autoFill: false, reserved: spReserved }) : null;
      if (spPlan && !spPlan.ok) return { ...prev, logHistory: [...prev.logHistory, `[Rules] ${card.name}: ${spPlan.reason}`] };
      if (spPlan?.entries?.length) {
        stackItem.spliced = stackSplicedRecords(prev, card, 'player', spPlan.entries);
        sacrificeMutations.push(...spliceCostMutations(prev, 'player', spPlan.entries, card));
      }

      const delveProblem=delvePaymentProblem(card,payment,{graveyard:prev.playerGraveyard,reservedExileIds:[...exileChoice.ids,...(spPlan?.reservedExileIds||[])]});
      if(delveProblem)return {...prev,logHistory:[...prev.logHistory,`[Rules] ${card.name}: ${delveProblem}`]};
      if (payment) {
        sacrificeMutations.push(...delvePaymentMutations(payment));
        updated.playerBattlefield = applyManaTapPlan(prev.playerBattlefield, payment.tapPlan);
        updated=queueTappedTriggers(updated,collectTappedTriggers(prev,updated,{forMana:true,manaByCardId:manaByCardIdFromPlan(payment.tapPlan)}));
        const newPool = payManaPool(prev.playerManaPool, payment);
        updated.playerManaPool = newPool;
        const newTaps = payment.tapPlan.filter(t => !t.preFloated && !t.noTap);
        if (newTaps.length > 0) {
          logs.push(`[Mana] PLAYER taps ${newTaps.map(t => `"${t.name}"`).join(', ')} to pay ${cost ? formatManaCost(cost) : ''}${cost?.x ? ` (X=${xValue})` : ''}.`);
        }
        // 0.7.3 S5 — solver-consumed sources (a Treasure's self-sacrifice)
        // join the additional-cost sacrifices below: through the one applier,
        // AFTER the stack push, so their dies triggers sit above the spell
        // (CR 601.2h) — the exact reasoning the Y1b comment gives.
        const consumed = payment.tapPlan.filter(t => t.sacrifice);
        if (consumed.length > 0) {
          logs.push(`[Mana] PLAYER sacrifices ${consumed.map(t => `"${t.name}"`).join(', ')} for mana.`);
          sacrificeMutations.push(...consumed.map(t =>
            ({ type: 'MOVE_CARD', cardId: t.instanceId, to: 'graveyard', controller: 'player', sacrifice:true })));
        }
        // 0.8.1 — the pain riders (a Talisman tapped for a colour, a pain
        // land): dealt through the same applier as any damage.
        payment.tapPlan.filter(t => t.pain > 0).forEach(t => {
          logs.push(`[Mana] "${t.name}" deals ${t.pain} damage to PLAYER.`);
          sacrificeMutations.push({ type: 'CHANGE_LIFE', target: 'player', amount: -t.pain, isDamage: true,
            sourceCard: { name: t.name, typeLine: '', instanceId: t.instanceId }, sourceSide: 'player' });
        });
        // EDHREC cluster 547 — and the counter a mana ability removes from
        // its source (Temple of Cyclical Time), with the mana it made.
        payment.tapPlan.filter(t => t.shed).forEach(t => {
          sacrificeMutations.push({ type: 'REMOVE_COUNTER', cardId: t.instanceId, counterType: t.shed, amount: 1 });
        });
        // 0.8.2 S14 — life paid for Phyrexian mana (paid, not damage).
        if (payment.lifePaid > 0) {
          logs.push(`[Mana] PLAYER pays ${payment.lifePaid} life for Phyrexian mana.`);
          sacrificeMutations.push({ type: 'CHANGE_LIFE', target: 'player', amount: -payment.lifePaid });
          // EDHREC cluster 473 — the symbols paid with life ride the card (compleated).
          stackItem.card = { ...stackItem.card, phyrexianLifePaid: payment.lifePaid / 2 };
        }
      }

      if (isCommander) {
        const entry=commanderEntry(prev.playerCommandZone,card);
        if(!entry?.inZone)return prev;
        updated.playerCommandZone = updateCommander(prev.playerCommandZone,card,{inZone:false,taxCount:entry.taxCount+1});
        logs.push(`PLAYER casts Commander "${card.name}" from Command Zone onto the Stack.`);
      } else {
        // 0.6.0 E12a — a spell leaves the zone it was CAST FROM. Hand is
        // the overwhelming case; a card carrying a cast permission
        // (Villainous Wealth's impulse exile) leaves the exile it was
        // stamped in — which is its OWNER's, routinely the opponent's, so
        // both piles are searched.
        //
        // E12a review — an origin that cannot be found REFUSES the cast.
        // The old `|| 'playerHand'` fallback made the removal a silent
        // no-op: the card stayed put while a copy reached the stack, so a
        // stamped card in any other zone could be cast again and again,
        // duplicating its instanceId in place (driven: two identical ids
        // in one graveyard, React key collisions, every lookup ambiguous).
        // 0.7.9 X6 — `playerGraveyard` joins the list so a flashback cast
        // actually LEAVES the graveyard. Without it the card stays put while a
        // copy reaches the stack, which is the duplicate-instanceId failure
        // this block was written for — and for flashback specifically it is an
        // unbounded loop, since the card would still be there to cast again.
        const originKey = ['playerHand', 'playerLibrary', ...seatsOf(prev).flatMap(side => [zoneKey(side,'Exile'),zoneKey(side,'Graveyard')])]
          .find(k => (prev[k] || []).some(c => c.instanceId === card.instanceId));
        if (!originKey) {
          return {
            ...prev,
            logHistory: [...prev.logHistory,
              `[Rules] "${card.name}" is not in a zone it can be cast from — the cast is refused.`]
          };
        }
        // 0.7.2 R1 review — for an exile origin, the permission is re-read at
        // the moment of REMOVAL, not only at the click: a payment modal can
        // sit open across the turn boundary that lapses the stamp (the G1
        // sweep), and no click-time gate can see that. Same single authority,
        // freshest state. Sandbox stays anything-goes, like the rest of it.
        if (!sandboxMode && parseZoneKey(originKey)?.zone === 'Exile'
            && !castableFromExile(card, prev, 'player')) {
          return {
            ...prev,
            logHistory: [...prev.logHistory,
              `[Rules] "${card.name}" can no longer be cast from exile — the permission's window has closed.`]
          };
        }
        // 0.7.9 X6 — the same re-read for a graveyard origin, and the same
        // reason: the option is re-derived from the card at the moment of
        // removal rather than trusted from wherever the click came from.
        // 0.7.21 ZJ — or a graveyard card wearing a cast WINDOW (Emry's stamp),
        // asked of the same single authority the exile arm above asks.
        if (!sandboxMode && originKey.endsWith('Graveyard') && !(originKey==='playerGraveyard'&&graveyardCastOption(card,prev,'player'))
            && !resolutionCastAllowed(prev,card,'player') && !castableFromExile(card, prev, 'player')) {
          return {
            ...prev,
            logHistory: [...prev.logHistory,
              `[Rules] "${card.name}" cannot be cast from your graveyard.`]
          };
        }
        if(originKey==='playerLibrary'&&!canCastFromTop(prev,card,'player'))return {...prev,logHistory:[...prev.logHistory,`[Rules] "${card.name}" cannot be cast from the top of your library now.`]};
        updated[originKey] = (prev[originKey] || []).filter(c => c.instanceId !== card.instanceId);
        // 0.6.2 audit — "whenever you PLAY a card from exile" (Prosper's Pact
        // Boon). 0.6.0 E12a and 0.6.2 G1 built casting from exile; nothing was
        // watching it happen, so Planar Portal's entire Treasure plan had
        // never once fired. Emitted at the removal, which is the moment the
        // card is played from that zone.
        if (parseZoneKey(originKey)?.zone === 'Exile' && !stagedCastFrom(card)) {
          updated.logHistory = [...(updated.logHistory || prev.logHistory)];
          const evX = emitEvent({ ...updated, logHistory: [] },
            { type: 'playFromExile', controller: 'player', subject: card }, { tokensData });
          const evLogs = evX.state.logHistory || [];
          Object.assign(updated, evX.state);
          updated.logHistory = [...(prev.logHistory || []), ...evLogs];
        }
        // The target is looked up by its OWN id. This used to read the top of
        // the stack instead, which is the object BENEATH this spell — right
        // only for a counterspell, and for anything aimed at a permanent the
        // stack is empty, so every removal spell in the game logged
        // `Targeting "Unknown"`. Worse than cosmetic: with a spell on the
        // stack it confidently named the wrong card, in the log this project
        // reads bug reports out of. Found by driving the 0.4.3 Z1 scenario.
        // 3A — over every seat's field (a pod's target may sit on ai2's).
        const nameOf = (id) =>
          (liveSeats(prev).includes(id) ? seatShortIn(prev, id) : null)
          || findPermanent(prev, id)?.card?.name
          || currentStack.find(s => s.instanceId === id || s.card?.instanceId === id)?.card?.name
          || 'Unknown';
        // A modal cast names EVERY target — the singular line hid the fact
        // that Casualties of War was only ever aimed at one thing.
        const targetName = chosenModes
          ? ((modeTargets || []).map(t => `"${nameOf(t.targetId)}"`).join(', ') || null)
          : (targetCardId ? `"${nameOf(targetCardId)}"` : null);
        logs.push(`PLAYER casts "${card.name}" onto the Stack${isKicked || castCard.isKicked === true ? ' [Kicked]' : ''}${card.dashed ? ' [Dash]' : ''}${card.blitzed ? ' [Blitz]' : ''}${card.buyback ? ' [Buyback]' : ''}${card.warped ? ' [Warp]' : ''}${card.pitched ? ' [Alternative cost]' : ''}${card.emerged ? ' [Emerge]' : ''}${card.offered ? ' [Offering]' : ''}${card.prowled ? ' [Prowl]' : ''}${card.freerun ? ' [Freerunning]' : ''}${card.surged ? ' [Surge]' : ''}${card.spectacled ? ' [Spectacle]' : ''}${card.sneaked ? ' [Sneak]' : ''}${card.webSlung ? ' [Web-slinging]' : ''}${card.teamworked ? ' [Teamwork]' : ''}${card.awakened ? ' [Awaken]' : ''}${card.mutating ? ' [Mutate]' : ''}${card.castConverted ? ' [Converted]' : ''}${card.cleaved ? ' [Cleave]' : ''}${targetName ? ` (Targeting ${targetName})` : ''}.`);
        const flash=requiredFlashCost(card,prev,'player');
        if(flash)logs.push(`[Cost] "${card.name}" includes ${flash} more for flash.`);
      }

      // Additional cast costs (0.3.3 U2b), charged now that the spell has left
      // the hand — so it can't be chosen to pay for itself. The chosen cards go
      // to their OWNER's graveyard via the normal applier, which means a
      // discarded creature still fires anything watching the graveyard.
      if (additionalPayment.costs.length > 0) {
        sacrificeMutations.push(...(additionalPayment.tapIds || []).map(cardId => ({ type: 'TAP_UNTAP_CARD', cardId, tapped: true })));
        additionalPayment.costs.forEach(atom => {
          if (atom.kind === 'life') {
            // A variable amount ("pay X life") arrives as the STRING "X" and
            // the chosen number rides on the choice. Guarded rather than
            // trusted: `life - "X"` is NaN, and a NaN life total corrupts the
            // game beyond recovery — it shipped that way from 0.3.3 until
            // 0.4.2.
            const amt = Number.isFinite(atom.amount) ? atom.amount : Number(addlChoice?.xLife);
            if (!Number.isFinite(amt) || amt < 0) return;
            sacrificeMutations.push({ type: 'CHANGE_LIFE', target: 'player', amount: -amt });
            logs.push(`[Cost] PLAYER pays ${amt} life as an additional cost.`);
          }
        });
        if (discardChoice.count > 0) {
          sacrificeMutations.push({ type: 'DISCARD', controller: 'player', amount: discardChoice.count, cardIds: discardChoice.ids });
        }
        // EDHREC cluster 120 — a pitch exiles its cards from the hand (an
        // exile, not a discard: no discard trigger sees it).
        const pitchIds = additionalPayment.pitchIds || [];
        if (pitchIds.length > 0) {
          sacrificeMutations.push(...pitchIds.map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'exile' })));
          logs.push(`[Cost] PLAYER exiles ${pitchIds.map(id => `"${prev.playerHand.find(c => c.instanceId === id)?.name || id}"`).join(', ')} from hand to cast "${card.name}".`);
        }
        sacrificeMutations.push(...exileChoice.ids.map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'exile',...(exileCostLink?{castCostExile:exileCostLink}:{}) })));
        if (beholdChoice.exileIds.length) {
          sacrificeMutations.push(...beholdChoice.exileIds.map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'exile', ...(exileCostLink ? { castCostExile: exileCostLink } : {}) })));
        }
        beholdChoice.ids.filter(id => !beholdChoice.exileIds.includes(id)).forEach(id => {
          const zone = beholdCandidateZone(prev, 'player', id);
          const picked = (zone === 'hand' ? prev.playerHand : prev.playerBattlefield).find(c => c.instanceId === id);
          if (picked) logs.push(`[Cost] PLAYER beholds "${picked.name}" (${zone === 'hand' ? 'revealed from hand' : 'chosen on battlefield'}) to cast "${card.name}".`);
        });
        // EDHREC cluster 238 — collected evidence (engine/evidence.js).
        if ((additionalPayment.evidenceIds || []).length) {
          const amount = additionalPayment.costs.filter(atom => atom.kind === 'collectEvidence').reduce((n, atom) => n + atom.amount, 0);
          sacrificeMutations.push(...collectEvidenceMutations('player', additionalPayment.evidenceIds, amount));
          logs.push(`[Cost] PLAYER collects evidence ${amount}, exiling ${additionalPayment.evidenceIds.map(id => `"${prev.playerGraveyard.find(c => c.instanceId === id)?.name || id}"`).join(', ')} from their graveyard.`);
        }
        // 0.4.2 Y1b — a sacrificed cost goes through the one applier, never
        // spliced out of the array by hand, so `dies` fires and Blood Artist
        // drains. Collected here and applied after the stack push below: the
        // spell is fully cast before the death trigger goes on the stack, so
        // the trigger sits ABOVE it and resolves first, which is what CR
        // 601.2h/603.3 produce.
        // EDHREC cluster 537 — a kicker's return of a permanent to its owner's hand.
        if ((additionalPayment.returnIds || []).length) {
          sacrificeMutations.push(...additionalPayment.returnIds.map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'hand' })));
          logs.push(`[Cost] PLAYER returns ${additionalPayment.returnIds.map(id => `"${prev.playerBattlefield.find(c => c.instanceId === id)?.name || id}"`).join(', ')} to its owner's hand to ${(additionalPayment.costs || []).some(atom => atom.returnToHand && (atom.sneak || atom.webSlinging || atom.beamMeUp)) ? 'cast' : 'kick'} "${card.name}".`);
        }
        const sacIds = new Set(additionalPayment.sacrificeIds);
        if (sacIds.size > 0) {
          sacrificeMutations.push({ type: 'SACRIFICE_ALL', filter: { side: 'player', cardIds: [...sacIds] } });
        }
      }

      if (freeCast) {
        logs.push(`[Alt cost] PLAYER casts "${card.name}" without paying its mana cost.`);
      }

      // Single stack-push path: emits the 'cast' event (Rhystic-class
      // observers stack their triggers on top of the spell)
      const castRes = pushPaidSpellToStack({ ...updated, stack: prev.stack, logHistory: logs }, stackItem,
        { tokensData, costMutations: sacrificeMutations });
      castRes.fired.forEach(n => toast(`Cast trigger: "${n}" resolves.`, 'trigger'));
      return castRes.state;
    });
  };

  const executeCastSpell = (card, isKicked = false, explicitTargetId = null, addlChoice = null, { isOverloaded = false, skipOverload = false } = {}) => {
    const castState = gameStateRef.current || gameState;
    // EDHREC cluster 133 — a resolution cast from the graveyard (Torrential
    // Gearhulk's free cast) is its own permission: no flashback route.
    const fromGraveyard=castState.playerGraveyard?.some(c=>c.instanceId===card.instanceId)&&!resolutionCastAllowed(castState,card,'player');
    const graveRoutes=fromGraveyard?graveyardCastOptions(card,castState,'player'):[];
    // EDHREC cluster 133 — every additional cost said (Deep Analysis's life, Dread Return's sacrifice).
    const routeCost=c=>c.kind==='exile'?` + exile ${c.count} ${c.other?'other ':''}graveyard card${c.count===1?'':'s'}`:
      c.kind==='discard'?` + discard ${c.amount||1} ${c.filter||'card'}${(c.amount||1)===1?'':'s'}`:c.kind==='life'?` + pay ${c.amount} life`:
      c.kind==='sacrifice'?` + ${c.returnToHand?'return':'sacrifice'} ${c.count||1} ${c.filter||'permanent'}${c.returnToHand?' you control to its owner\'s hand':''}`:'';
    if(fromGraveyard&&!card.graveyardMode&&graveRoutes.length>1){
      setCastCostChoice({mode:'graveyard',card,isKicked,explicitTargetId,addlChoice,
        options:graveRoutes.map((option,optionIndex)=>({ ...option,optionIndex,available:true,
          label:`${option.id.startsWith('granted-')?'Granted ':''}${option.keyword}: ${formatManaCost(option.cost)}${option.additionalCosts?.map(routeCost).join('')||''}` }))});
      return;
    }
    if(fromGraveyard&&!card.graveyardMode&&graveRoutes.length===1)card={...card,graveyardMode:graveRoutes[0].id};
    const selectedGrave=fromGraveyard?graveyardCastOption(card,castState,'player'):null;
    if(card.graveyardMode&&(!fromGraveyard||!selectedGrave)){
      notifyRule(`${card.name}: the selected graveyard casting permission is no longer available.`);return;
    }
    const graveAlternative=!!selectedGrave?.alternative;
    // EDHREC cluster 209 — casting face down IS the alternative cost ({3}); no free permission joins it.
    const freeOtherwise = !graveAlternative && !card.bestowed && !card.castFaceDown && (canCastFree(card, castState, 'player') ||
      (castableFromExile(card, castState, 'player') && !!card.castPermission.free));
    // EDHREC cluster 283 — a once-each-turn {0} (As Foretold, Darksteel
    // Monolith, Warped Space, One with the Multiverse) is a real decision: it
    // can be saved for a dearer spell. Asked, and the answer rides the card as
    // `onceFree` (the source's id, or false); spent as the spell goes on the
    // stack (events.js pushSpellToStack).
    const onceSource = !freeOtherwise && !graveAlternative && !card.bestowed && !card.castFaceDown && !resolutionCastAllowed(castState, card, 'player')
      ? onceFreeCastSource(castState, 'player', card) : null;
    if (onceSource && card.onceFree === undefined && !sandboxMode) {
      setEvokeChoice({ keyword: 'onceFree', card, isKicked, explicitTargetId, addlChoice, sourceId: onceSource.instanceId, sourceName: onceSource.name });
      return;
    }
    if (card.onceFree && card.onceFree !== onceSource?.instanceId) card = { ...card, onceFree: false };
    const freeOption = freeOtherwise || !!card.onceFree;
    if (!sandboxMode && hasUnpayableManaCost(card) && !freeOption && !resolutionCastCost(castState, card, 'player') &&
        !graveAlternative && !permissionCastCost(card) && !card.castFaceDown && !card.bestowed &&
        !card.dashed && !card.blitzed && !card.warped && !card.pitched && !card.emerged && !card.cleaved &&
        !card.prowled && !card.freerun && !card.surged && !card.spectacled && !card.sneaked &&
        !card.webSlung && !card.awakened && !card.mutating && !card.castConverted && !card.evoked) {
      notifyRule(`"${card.name}" has no mana cost and cannot be cast normally (only spliced onto another spell or cast via a free/alternative effect).`);
      return;
    }
    // 0.4.2 Y7 — Overload is asked FIRST, ahead of targeting: an overloaded
    // spell has no targets at all ("each" replaced every instance of
    // "target"), so prompting for one before offering the choice asks the
    // player to pick something the overloaded mode will then discard.
    //
    // Unlike a free cast this is NOT taken automatically — it costs more and
    // hits a different set of permanents, so it is a real decision. Offered
    // only when the engine can actually EXECUTE the overloaded form and the
    // player can afford it: an eight-mana Cyclonic Rift that silently bounced
    // one creature would be unrecoverable.
    {
      const ovCost = overloadCost(card);
      if (!graveAlternative && !freeOption && ovCost && !isOverloaded && !skipOverload && overloadEffects(card)) {
        const live = gameStateRef.current || gameState;
        // EDHREC cluster 518 — overloaded, it targets nothing (no Killian discount).
        const ovPayment = solveManaPayment(effectiveCost(card, ovCost, live, 'player', { isOverloaded: true }),
          live.playerManaPool, live.playerBattlefield, 0, playerSolveCtx(live, card));
        if (ovPayment.ok) {
          setOverloadChoice({ card, isKicked, explicitTargetId, addlChoice, cost: ovCost });
          return;
        }
      }
    }

    // 0.7.19 — Evoke, asked alongside overload and for the same reasons: it
    // replaces the printed cost outright, and it is a REAL decision rather than
    // an automatic upside — evoking buys the ETB and throws the body away, so
    // taking it silently would be strictly worse than printed for a player who
    // wanted the 2/2 flier. Offered only when the evoke payment actually
    // solves, so the prompt never offers a cost that then fails to pay.
    //
    // The answer rides the CARD as `evoked` (true or false), never as a call
    // option: the rest of the walk — targeting, modes, X — re-enters
    // executeCastSpell without forwarding its options, so an option-shaped
    // "already asked" would be dropped and the prompt would re-open on every
    // pass. `squadCount` rides the card for exactly this reason.
    {
      const evCost = evokeCostOf(card);
      if (!graveAlternative && !freeOption && evCost && card.evoked === undefined && !isOverloaded) {
        const live = gameStateRef.current || gameState;
        const evPayment = solveManaPayment(effectiveCost(card, evCost, live, 'player'),
          live.playerManaPool, live.playerBattlefield, 0, playerSolveCtx(live, card));
        // EDHREC cluster 120 — an evoke paid by pitching (Solitude) is offered
        // only with a card of the colour to exile.
        const evokePitch = evokePitchOf(card);
        const pitchPayable = !evokePitch || validateAdditionalCastPayment({ ...card, evoked: true }, live, 'player', {}).ok;
        if (evPayment.ok && pitchPayable) {
          setEvokeChoice({ card, isKicked, explicitTargetId, addlChoice, cost: evCost,
            ...(evokePitch ? { pitchText: pitchDescription({ costs: evokePitch }) } : {}) });
          return;
        }
      }
    }

    // EDHREC cluster 58 — dash (Ragavan): the evoke shape once more. A real
    // decision in both directions — haste now against the creature leaving at
    // the end step — so it is asked, and only when the dash payment solves.
    {
      const dashCost = dashCostOf(card);
      if (!graveAlternative && !freeOption && dashCost && card.dashed === undefined && !isOverloaded) {
        const live = gameStateRef.current || gameState;
        const dashPayment = solveManaPayment(effectiveCost(card, dashCost, live, 'player'),
          live.playerManaPool, live.playerBattlefield, 0, playerSolveCtx(live, card));
        if (dashPayment.ok) {
          setEvokeChoice({ keyword: 'dash', card, isKicked, explicitTargetId, addlChoice, cost: dashCost });
          return;
        }
      }
    }

    // EDHREC cluster 218 — blitz: the dash shape (engine/blitz.js).
    {
      const blitzCost = blitzCostOf(card);
      if (!graveAlternative && !freeOption && blitzCost && card.blitzed === undefined && !card.dashed && !isOverloaded) {
        const live = gameStateRef.current || gameState;
        const blitzPayment = solveManaPayment(effectiveCost(card, blitzCost, live, 'player'),
          live.playerManaPool, live.playerBattlefield, 0, playerSolveCtx(live, card));
        if (blitzPayment.ok) {
          setEvokeChoice({ keyword: 'blitz', card, isKicked, explicitTargetId, addlChoice, cost: blitzCost });
          return;
        }
      }
    }

    // EDHREC cluster 244 — prototype: the card's smaller, cheaper, colored
    // version (engine/prototype.js), offered while that cost can be paid.
    {
      const proto = prototypeOf(card);
      if (proto && !graveAlternative && !freeOption && card.prototyped === undefined && !card.dashed && !card.blitzed && !card.warped && !isOverloaded && !card.castFaceDown) {
        const live = gameStateRef.current || gameState;
        const protoCost = parseManaCost(proto.cost);
        const protoPayment = solveManaPayment(effectiveCost(prototypeCard(card), protoCost, live, 'player'),
          live.playerManaPool, live.playerBattlefield, 0, playerSolveCtx(live, card));
        if (protoPayment.ok || sandboxMode) {
          setEvokeChoice({ keyword: 'prototype', card, isKicked, explicitTargetId, addlChoice, cost: protoCost, size: `${proto.power}/${proto.toughness}` });
          return;
        }
      }
    }

    // EDHREC cluster 248 — cleave (engine/cleave.js): the spell without its
    // bracketed words, offered while that cost can be paid; asked before the
    // targets, which the cleaved text may widen.
    {
      const printed = cleaveCostOf(card);
      if (printed && !graveAlternative && !freeOption && card.cleaved === undefined && !card.dashed && !card.blitzed && !card.warped && !card.pitched && !card.evoked && !card.prototyped && !isOverloaded && !card.castFaceDown) {
        const live = gameStateRef.current || gameState;
        const altCost = parseManaCost(printed);
        const altPayment = solveManaPayment(effectiveCost(card, altCost, live, 'player'), live.playerManaPool, live.playerBattlefield, 0, playerSolveCtx(live, card));
        if (altPayment.ok || sandboxMode) {
          setEvokeChoice({ keyword: 'cleave', card, isKicked, explicitTargetId, addlChoice, cost: altCost });
          return;
        }
      }
    }

    // EDHREC cluster 245 — emerge (engine/emerge.js): offered while a
    // creature (an artifact, for Crabomination) can be sacrificed and the
    // emerge cost, less the best one's mana value, can be paid. The
    // sacrifice is picked with the other cast costs below.
    {
      const live = gameStateRef.current || gameState;
      const emerge = emergeOf(card, live, 'player');
      if (emerge && !graveAlternative && !freeOption && card.emerged === undefined && !card.dashed && !card.blitzed && !card.warped && !card.pitched && !card.evoked && !card.prototyped && !card.bestowed && !isOverloaded && !card.castFaceDown) {
        const best = bestEmergeSacrifice(card, live, 'player');
        const emergeCost = parseManaCost(emerge.cost);
        const reduced = best ? { ...emergeCost, generic: Math.max(0, emergeCost.generic - emergeReductionOf(live, best.instanceId)) } : null;
        const emergePayment = reduced && solveManaPayment(effectiveCost(card, reduced, live, 'player'),
          live.playerManaPool, live.playerBattlefield, 0, { ...playerSolveCtx(live, card), reservedSacrificeIds: [best.instanceId] });
        if (best && (emergePayment?.ok || sandboxMode)) {
          setEvokeChoice({ keyword: 'emerge', card, isKicked, explicitTargetId, addlChoice, cost: emergeCost, from: emerge.from });
          return;
        }
      }
    }

    // EDHREC cluster 562 — offering (engine/offering.js): cast as though it
    // had flash by sacrificing a matching permanent and subtracting its cost.
    {
      const live = gameStateRef.current || gameState;
      const offering = offeringOf(card);
      if (offering && !graveAlternative && !freeOption && card.offered === undefined && !card.emerged && !card.dashed && !card.blitzed && !card.warped && !card.pitched && !card.evoked && !card.prototyped && !card.bestowed && !isOverloaded && !card.castFaceDown && offeringAvailable(card, live, 'player')) {
        const baseCost = parseManaCost(card.manaCost);
        const canOfferPay = sac => solveManaPayment(
          effectiveCost({ ...card, offered: true }, baseCost, live, 'player', { sacrificeIds: [sac.instanceId] }),
          live.playerManaPool, live.playerBattlefield, 0,
          { ...playerSolveCtx(live, card), reservedSacrificeIds: [sac.instanceId] }
        ).ok;
        if (offeringCandidates(card, live, 'player').some(canOfferPay) || sandboxMode) {
          if (!canCastNow({ ...card, offered: false }, live, 'player').ok) {
            executeCastSpell({ ...card, offered: true }, isKicked, explicitTargetId, addlChoice);
            return;
          }
          const best = bestOfferingSacrifice(card, live, 'player', baseCost) || offeringCandidates(card, live, 'player')[0];
          const previewCost = best ? effectiveCost({ ...card, offered: true }, baseCost, live, 'player', { sacrificeIds: [best.instanceId] }) : baseCost;
          setEvokeChoice({ keyword: 'offering', card, isKicked, explicitTargetId, addlChoice, cost: previewCost, from: offering.type });
          return;
        }
      }
    }

    // EDHREC cluster 246 — prowl and freerunning (engine/prowl.js): offered
    // while a source the player controlled dealt combat damage to a player
    // this turn with one of the spell's creature types (prowl) or as an
    // Assassin or a commander (freerunning), and the cost can be paid.
    // EDHREC cluster 254 — and surge (another spell cast this turn) and
    // spectacle (an opponent lost life this turn), engine/surge.js.
    // EDHREC cluster 258 — and awaken (engine/awaken.js), while the player has a land to target.
    const awakenTargetable = (live, c, seat) => canTarget(card, 'player', c, seat || 'player', computeStatics(live));
    for (const [keyword, costOf, available, stamp] of [['prowl', prowlCostOf, prowlAvailable, 'prowled'], ['freerunning', freerunningCostOf, freerunningAvailable, 'freerun'],
      ['surge', surgeCostOf, surgeAvailable, 'surged'], ['spectacle', spectacleCostOf, spectacleAvailable, 'spectacled'],
      ['awaken', awakenCostOf, (c, live, seat) => awakenAvailable(c, live, seat, land => awakenTargetable(live, land, seat)), 'awakened'],
      // EDHREC cluster 551 — mutate (engine/mutate.js), while the player owns a non-Human creature to target.
      ['mutate', mutateCostOf, (c, live, seat) => mutateAvailable(c, live, seat), 'mutating'],
      // EDHREC cluster 260 — More Than Meets the Eye: the converted face, from the hand.
      ['moreThanMeetsTheEye', mtmteCostOf, c => mtmteAvailable(c) && (castState.playerHand || []).some(h => h.instanceId === c.instanceId), 'castConverted'],
      // EDHREC cluster 552 — web-slinging (engine/webSlinging.js), while a tapped creature can return; it is picked with the other cast costs.
      ['webSlinging', c => webSlingingCostOf(c, gameStateRef.current || gameState, 'player'), webSlingingAvailable, 'webSlung']]) {
      const live = gameStateRef.current || gameState;
      const printed = costOf(card);
      if (!printed || card[stamp] !== undefined || graveAlternative || freeOption || card.dashed || card.blitzed || card.warped || card.pitched || card.evoked || card.prototyped || card.emerged || card.sneaked || isOverloaded || card.castFaceDown) continue;
      if (!available(card, live, 'player')) continue;
      const altCost = parseManaCost(printed);
      const altPayment = solveManaPayment(effectiveCost(card, altCost, live, 'player'), live.playerManaPool, live.playerBattlefield, 0, playerSolveCtx(live, card));
      if (altPayment.ok || sandboxMode) {
        setEvokeChoice({ keyword, card, isKicked, explicitTargetId, addlChoice, cost: altCost });
        return;
      }
    }

    // EDHREC cluster 552 — sneak (engine/sneak.js): offered in the player's
    // declare blockers step while an unblocked attacker can return and the
    // sneak cost can be paid; the attacker is picked with the other cast
    // costs below. Sneak is also the cast's timing permission, so a card the
    // step allows no other way (a sorcery, a creature) takes it unasked.
    {
      const live = gameStateRef.current || gameState;
      const printed = sneakCostOf(card);
      const fromHand = (castState.playerHand || []).some(c => c.instanceId === card.instanceId);
      if (printed && fromHand && card.sneaked === undefined && !card.webSlung && !graveAlternative && !freeOption && !card.dashed && !card.blitzed && !card.warped && !card.pitched && !card.evoked && !card.prototyped && !card.emerged && !isOverloaded && sneakAvailable(card, live, 'player')) {
        const altCost = parseManaCost(printed);
        const altPayment = solveManaPayment(effectiveCost(card, altCost, live, 'player'), live.playerManaPool, live.playerBattlefield, 0, playerSolveCtx(live, card));
        if (altPayment.ok || sandboxMode) {
          if (!canCastNow({ ...card, sneaked: false }, live, 'player').ok) { executeCastSpell({ ...card, sneaked: true }, isKicked, explicitTargetId, addlChoice); return; }
          setEvokeChoice({ keyword: 'sneak', card, isKicked, explicitTargetId, addlChoice, cost: altCost });
          return;
        }
      }
    }

    // EDHREC cluster 119 — warp: the dash shape once more, from the HAND only
    // (a warped card cast from exile later pays its mana cost).
    {
      const warpCost = warpCostOf(card);
      const fromHand = (castState.playerHand || []).some(c => c.instanceId === card.instanceId);
      if (fromHand && !graveAlternative && !freeOption && warpCost && card.warped === undefined && !card.dashed && !card.blitzed && !isOverloaded) {
        const live = gameStateRef.current || gameState;
        const warpPayment = solveManaPayment(effectiveCost(card, warpCost, live, 'player'),
          live.playerManaPool, live.playerBattlefield, 0, playerSolveCtx(live, card));
        if (warpPayment.ok) {
          setEvokeChoice({ keyword: 'warp', card, isKicked, explicitTargetId, addlChoice, cost: warpCost });
          return;
        }
      }
    }

    // EDHREC cluster 120 — a pitch cost (Force of Will): offered while its
    // condition holds and its payments can be made; the card to exile is
    // picked with the other cast costs below.
    {
      const pitch = pitchOf(card);
      if (!graveAlternative && !freeOption && pitch && card.pitched === undefined && !isOverloaded && !card.evoked && !card.dashed && !card.blitzed && !card.warped) {
        const live = gameStateRef.current || gameState;
        const manaOk = !pitch.mana || solveManaPayment(effectiveCost(card, pitch.mana, live, 'player'),
          live.playerManaPool, live.playerBattlefield, 0, playerSolveCtx(live, card)).ok;
        if (manaOk && pitchAvailable(card, live, 'player')) {
          setEvokeChoice({ keyword: 'pitch', card, isKicked, explicitTargetId, addlChoice, cost: pitch.mana || parseManaCost(''), pitchText: pitchDescription(pitch) });
          return;
        }
      }
    }

    // Deck D — impending (Overlord of the Balemurk): the evoke shape, in the
    // same direction — cheaper, and the permanent is not a creature until its
    // time counters are gone. Offered only when the impending cost solves.
    {
      const imp = impendingOf(card);
      if (!graveAlternative && !freeOption && imp && card.impended === undefined && !isOverloaded) {
        const live = gameStateRef.current || gameState;
        const impPayment = solveManaPayment(effectiveCost(card, imp.cost, live, 'player'),
          live.playerManaPool, live.playerBattlefield, 0, playerSolveCtx(live, card));
        if (impPayment.ok) {
          setEvokeChoice({ keyword: 'impending', card, isKicked, explicitTargetId, addlChoice, cost: imp.cost, count: imp.count });
          return;
        }
      }
    }

    // EDHREC cluster 214 — buyback: an additional cost, asked like kicker and
    // only when the spell and the buyback together can be paid.
    {
      const bb = buybackCostOf(card);
      if (!graveAlternative && bb && card.buyback === undefined && !isOverloaded && !card.castFaceDown) {
        const live = gameStateRef.current || gameState;
        const both = solveManaPayment(effectiveCost(card, addCosts(freeOption ? parseManaCost('') : parseManaCost(card.manaCost), parseManaCost(bb)), live, 'player'),
          live.playerManaPool, live.playerBattlefield, 0, playerSolveCtx(live, card));
        if (both.ok) { setEvokeChoice({ keyword: 'buyback', card, isKicked, explicitTargetId, addlChoice, cost: parseManaCost(bb) }); return; }
      }
    }

    {
      const spCand = !graveAlternative && card.spliced === undefined && !isOverloaded && !card.castFaceDown
        ? spliceCandidates(card, gameStateRef.current || gameState, 'player') : [];
      if (spCand.length > 0) {
        setCastCostChoice({
          mode: 'splice', card, isKicked, explicitTargetId, addlChoice, isOverloaded, skipOverload, candidates: spCand,
          need: {
            atom: { kind: 'choice' }, min: 0, count: spCand.length,
            prompt: `Splice onto ${card.name} — choose any number of cards`,
            description: spCand.map(c => `${c.name}: ${parseSpliceSpec(c)?.rawCost || ''}`).join(' · ')
          }
        });
        return;
      }
      // EDHREC cluster 552 — teamwork (engine/teamwork.js): an additional cost
      // announced before the modes and targets it may change, asked while the
      // player's untapped creatures can reach its total power; the creatures
      // are picked with the other cast costs below.
      const n = teamworkOf(card);
      if (n && card.teamworked === undefined && !card.castFaceDown && bestTeamworkTaps({ ...card, teamworked: true }, gameStateRef.current || gameState, 'player')) {
        setEvokeChoice({ keyword: 'teamwork', card, isKicked, explicitTargetId, addlChoice, count: n });
        return;
      }
    }

    // EDHREC cluster 57 — gift (CR 702.174): "You may promise an opponent a
    // gift as you cast this spell." Asked before targeting, because the
    // promised form of a spell may aim elsewhere (Into the Flood Maw). The
    // answer rides the card as `giftPromised` — a seat, or false — and the
    // compiled spell reads it from there; nothing is asked twice.
    {
      const gift = giftOf(card);
      if (gift && card.giftPromised === undefined) {
        const recipients = giftRecipients(castState, 'player');
        if (recipients.length > 0) {
          setGiftChoice({ card, isKicked, explicitTargetId, addlChoice, gift, recipients });
          return;
        }
      }
    }

    // Bestow is chosen before targets and priced as an Aura spell.
    if (!graveAlternative && card.bestowChosen === undefined && bestowCostOf(card) &&
        !(castableFromExile(card, castState, 'player') && card.castPermission?.free)) {
      const aura = bestowCard(card), statics = computeStatics(castState), cost = bestowCostOf(card);
      const hasHost = liveSeats(castState).some(seat => (castState[zoneKey(seat, 'Battlefield')] || []).some(host =>
        !host.phasedOut && canEnchant(aura, host, statics, { state: castState, auraController: 'player', hostController: seat }) && canTarget(aura, 'player', host, seat, statics, 'spell')));
      if (hasHost && (sandboxMode || solveManaPayment(effectiveCost(aura, cost, castState, 'player'),
        castState.playerManaPool, castState.playerBattlefield, 0, playerSolveCtx(castState, aura)).ok)) {
        setEvokeChoice({ keyword: 'bestow', card, isKicked, explicitTargetId, addlChoice, cost });
        return;
      }
    }
    if (isAura(card) && enchantScope(card) !== 'player' && enchantScope(card) !== 'graveyard' && explicitTargetId) {
      const host = findPermanent(castState, explicitTargetId), statics = computeStatics(castState);
      if (!host || host.card.phasedOut || !canEnchant(card, host.card, statics, { state: castState, auraController: 'player', hostController: host.seat }) || !canTarget(card, 'player', host.card, host.seat, statics, 'spell')) {
        toast(`${card.name}: choose a legal ${enchantScope(card)} to enchant.`, 'warning');
        return;
      }
    }

    // 0.6.2 G5 — Squad, asked before the modal/target walk for the same reason
    // overload is: it changes what the spell COSTS, and a player who cannot
    // afford the squad payments should find that out before picking targets.
    // `squadCount` rides the card through the rest of the walk, exactly as
    // `chosenModes` does, so re-entry never re-asks.
    if (!isOverloaded && card.squadCount === undefined) {
      const squad = getSquadCost(card);
      if (squad) {
        const live = gameStateRef.current || gameState;
        const base = effectiveCost(card, freeOption ? parseManaCost('') : parseManaCost(resolutionCastCost(live, card, 'player') || card.manaCost), live, 'player');
        // How many extra payments are affordable, probed one at a time against
        // the real solver rather than by counting lands — the same question
        // the payment step will ask, so the prompt cannot offer a count that
        // then fails to pay.
        let max = 0;
        // EDHREC cluster 171 — Offspring is paid at most once.
        while (max < squadMaxOf(card)) {
          const probe = solveManaPayment(addCosts(base, repeatCost(squad, max + 1)),
            live.playerManaPool, live.playerBattlefield, 0, playerSolveCtx(live, card));
          if (!probe.ok) break;
          max += 1;
        }
        if (max === 0) {
          // Nothing to decide: cast it with no squad payments and say why, so
          // a keyword silently doing nothing is not mistaken for a bug.
          executeCastSpell({ ...card, squadCount: 0 }, isKicked, explicitTargetId, addlChoice, { isOverloaded, skipOverload });
          return;
        }
        setSquadPrompt({
          card, isKicked, explicitTargetId, addlChoice, isOverloaded, skipOverload, max,
          costLabel: formatManaCost(squad)
        });
        return;
      }
    }

    // 0.7.19 — Multikicker, asked here for the reason squad above is: it
    // changes what the spell COSTS. `timesKicked` rides the card through the
    // rest of the walk exactly as `squadCount` does, so re-entry never re-asks
    // and the overload -> squad -> multikicker -> modal -> target -> X walk
    // cannot loop.
    if (!isOverloaded && card.timesKicked === undefined) {
      const mk = getMultikickerCost(card);
      if (mk) {
        const live = gameStateRef.current || gameState;
        const base = effectiveCost(card, freeOption ? parseManaCost('') : parseManaCost(resolutionCastCost(live, card, 'player') || card.manaCost), live, 'player');
        // Probed one payment at a time against the real solver, the same
        // question the payment step will ask, so the prompt cannot offer a
        // count that then fails to pay.
        let max = 0;
        while (max < 12) {
          const probe = solveManaPayment(addCosts(base, repeatCost(mk, max + 1)),
            live.playerManaPool, live.playerBattlefield, 0, playerSolveCtx(live, card));
          if (!probe.ok) break;
          max += 1;
        }
        if (max === 0) {
          executeCastSpell({ ...card, timesKicked: 0 }, isKicked, explicitTargetId, addlChoice, { isOverloaded, skipOverload });
          return;
        }
        setMultikickerPrompt({
          card, isKicked, explicitTargetId, addlChoice, isOverloaded, skipOverload, max,
          costLabel: formatManaCost(mk)
        });
        return;
      }
    }

    // EDHREC cluster 538 — Replicate {cost} (CR 702.56), asked like multikicker
    // above and for its reason: how many times the cost is paid changes what
    // the spell costs. `replicateTimes` rides the card through the walk and
    // leaves it as the stack item's `replicateCount`.
    if (!isOverloaded && card.replicateTimes === undefined) {
      const rc = replicateManaCost(card);
      if (rc) {
        const live = gameStateRef.current || gameState;
        const base = effectiveCost(card, freeOption ? parseManaCost('') : parseManaCost(resolutionCastCost(live, card, 'player') || card.manaCost), live, 'player');
        let max = 0;
        while (max < 12) {
          const probe = solveManaPayment(addCosts(base, repeatCost(parseManaCost(rc), max + 1)),
            live.playerManaPool, live.playerBattlefield, 0, playerSolveCtx(live, card));
          if (!probe.ok) break;
          max += 1;
        }
        if (max === 0) {
          executeCastSpell({ ...card, replicateTimes: 0 }, isKicked, explicitTargetId, addlChoice, { isOverloaded, skipOverload });
          return;
        }
        setMultikickerPrompt({
          card, isKicked, explicitTargetId, addlChoice, isOverloaded, skipOverload, max,
          costLabel: formatManaCost(parseManaCost(rc)), replicate: true
        });
        return;
      }
    }

    const groupedSpecs=groupedTargetSpecs(card);
    if (groupedSpecs && !Array.isArray(card.targetGroups)) {
      setZoneTargetChoice({card,spec:groupedSpecs[0],groupIndex:0,targetGroups:[],isKicked,addlChoice,isOverloaded,skipOverload});
      return;
    }
    // EDHREC — a fight spell (Bridgeworks Battle, Prey Upon): two announced
    // targets with DIFFERENT specs, gathered one click at a time through the
    // multi session, the second "up to one" finished with Finish Targets.
    // Each required spec must have a legal target BEFORE anything is spent
    // (CR 601.2c); nothing has been charged yet, so Esc still backs out clean.
    const seqSpell = sequencedSpellTargetSpecs(card);
    if (seqSpell && !Array.isArray(card.multiTargets)) {
      const required = seqSpell.filter(spec => spec.min !== 0).length;
      const short = seqSpell.find((spec, i) => i < required && legalSequencedTargets(castState, spec, card, 'player').length === 0);
      if (short) { notifyRule(`${card.name}: there is no legal target — it needs ${short.label}.`); return; }
      setTargeting({card,isKicked,multi:{count:seqSpell.length,min:required,collected:[],spec:seqSpell[0],specs:seqSpell,
        pendingExecute:{isKicked,addlChoice}}});
      toast(`${card.name}: choose a target — ${seqSpell[0].label} (1/${seqSpell.length}).`, 'info', { tag: 'targeting' });
      return;
    }
    const fixedTargets = fixedSpellTargetSpec(card, castState, 'player');
    // EDHREC cluster 277 — an X count is asked once X is paid (below, after the payment).
    if (fixedTargets && fixedTargets.max !== 'X' && !Array.isArray(card.multiTargets)) {
      const available = fixedTargetCandidates(castState,card,'player');
      if (available.length < fixedTargets.min) { notifyRule(`${card.name} needs ${fixedTargets.min} distinct legal targets.`); return; }
      if (!available.length && fixedTargets.min === 0) { executeCastSpell({...card,multiTargets:[]},isKicked,null,addlChoice,{isOverloaded,skipOverload}); return; }
      const spec = {hint:fixedTargets.types.join(' or '),legal:c=>fixedTargetLegal(gameStateRef.current,card,'player',c.instanceId),
        ...(fixedTargets.perOpponent ? {perOpponent:true} : {}), ...(fixedTargets.distinctControllers ? {distinctControllers:true} : {})};
      // EDHREC cluster 428 — "controlled by different players": as many controllers as targets.
      if (fixedTargets.distinctControllers && new Set(available.map(c => findPermanent(castState,c.instanceId)?.seat)).size < fixedTargets.min) {
        notifyRule(`${card.name} needs ${fixedTargets.min} target creatures controlled by different players.`); return; }
      // EDHREC cluster 276 — one target for each opponent who controls one
      // (all of them for a required target, Blatant Thievery's).
      const seats = fixedTargets.perOpponent ? new Set(available.map(c => findPermanent(castState,c.instanceId)?.seat)).size : null;
      const count = Math.min(fixedTargets.max,seats ?? available.length), min = fixedTargets.eachRequired ? count : fixedTargets.min;
      // EDHREC cluster 346 — several target players (Singularity Rupture,
      // Call the Coppercoats' opponents): the players' picker asks.
      if (fixedTargets.playersOnly) {
        setZoneTargetChoice({ card, spec: { zone: 'players', min: fixedTargets.min, max: count, hint: fixedTargets.hint, sourceCard: card, legal: () => false,
          ...(fixedTargets.opponentOnly ? { opponentOnly: true } : {}) }, fixedSession: { isKicked, addlChoice, isOverloaded, skipOverload } });
        return;
      }
      // EDHREC cluster 321 — "each of up to three targets" (Jaya's Immolating
      // Inferno): a player may be one, so the picker asks, as the X session's does.
      if (fixedTargets.anyTarget) {
        setZoneTargetChoice({ card, spec: { zone: 'damageTargets', min, max: count, hint: `up to ${count} targets`, sourceCard: card, legal: () => false },
          fixedSession: { isKicked, addlChoice, isOverloaded, skipOverload } });
        return;
      }
      // EDHREC cluster 521 — "target spell or nonland permanent" (Commit): the
      // stack's spells and the board's permanents in one picker.
      if (fixedTargets.spells) {
        setZoneTargetChoice({ card, spec: { zone: 'spellOrPermanent', min, max: count, types: fixedTargets.types, hint: `spell or ${fixedTargets.types.join(' or ')}`, sourceCard: card },
          fixedSession: { isKicked, addlChoice, isOverloaded, skipOverload } });
        return;
      }
      setTargeting({card,isKicked,...(fixedTargets.zone ? {zone:fixedTargets.zone} : {}),multi:{count,min,collected:[],spec,
        pendingExecute:{isKicked,addlChoice}}});
      toast(`${card.name}: choose ${fixedTargets.eachRequired || fixedTargets.min === count ? count : `${fixedTargets.min}–${count}`} targets${seats !== null ? ', one for each opponent' : ''}.`, 'info', { tag: 'targeting' });
      return;
    }

    // A sole-modal spell chooses its modes AT CAST TIME (CR 601.2b), then one
    // target per targeted mode — the single-target gate below must never see
    // it (its fallback spec used to be the FIRST bullet only, so Casualties
    // of War could target nothing but an artifact). Skipped on re-entry: the
    // chosen modes ride the card through the cost/payment walk.
    if (!isOverloaded && !card.chosenModes) {
      const modal = soleModalClause(card);
      if (modal) {
        const live = gameStateRef.current || gameState;
        const { min, max } = modalChoiceRange(modal, live, 'player');
        if (max > 0) {
          setCastModalChoice({
            card, isKicked,
            modes: modal.modes.map(m => m.text), min, max,
            // EDHREC cluster 530 — a Season's budget of modes: each entry's
            // price in {P} and the printed mode it is a copy of.
            ...(modal.budget ? { budget: { total: modal.budget, prices: modal.modes.map(m => m.price), groups: modal.modes.map(m => m.repeatOf) } } : {}),
            sourceCardName: card.name
          });
          return;
        }
      }
    }

    // 0.8.4 S16 — a spell whose target is on the STACK ("copy target instant
    // or sorcery spell", Twincast): the click flow is a board session and
    // cannot ask it, so the topmost legal spell is the target — the 0.3.3 U3
    // default counterspells take — and a stack with none refuses the cast
    // rather than binning the spell at resolution.
    const castSpec = !card.chosenModes && !groupedSpecs && !fixedTargets && !seqSpell && !isOverloaded && !explicitTargetId ? getTargetSpec(isKicked ? { ...card, isKicked: true } : card) : null;
    if(castSpec?.zone==='graveyard'){
      const candidates=zoneTargetCandidates(castState,castSpec,'player');
      if(!candidates.length){notifyRule(`${card.name}: no legal graveyard target.`);return;}
      setZoneTargetChoice({card,spec:castSpec,isKicked,addlChoice,isOverloaded,skipOverload});return;
    }
    if (castSpec?.zone === 'players') {
      const targetSeats = zoneTargetCandidates(castState,castSpec,'player').map(c=>c.instanceId);
      if (!targetSeats.length) { notifyRule(`${card.name} has no legal player target.`); return; }
      setCastModalChoice({ card, isKicked, addlChoice, targetSeats,
        modes: targetSeats.map(side => `Target ${seatShortIn(castState, side)}`),
        min: 1, max: 1, sourceCardName: card.name });
      return;
    }
    if(castSpec?.zone==='damageTargets'){
      if(!zoneTargetCandidates(castState,castSpec,'player').length){notifyRule(`${card.name}: no legal damage target.`);return;}
      setZoneTargetChoice({card,spec:castSpec,isKicked,addlChoice,isOverloaded,skipOverload});return;
    }
    // EDHREC — a stack spec with a filter (a counterspell, a change-the-target
    // spell) is judged on the stack ITEM, abilities included when it admits
    // them, and with more than one legal object the human picks through the
    // zone picker graveyard targets already use; one legal object is taken.
    if (castSpec?.zone === 'stack' && castSpec.counterFilter) {
      const candidates = zoneTargetCandidates(castState, castSpec, 'player');
      if (!candidates.length) { notifyRule(`${card.name} targets ${castSpec.hint} — there is none on the stack.`); return; }
      if (candidates.length === 1) { executeCastSpell(card, isKicked, candidates[0].instanceId, addlChoice, { isOverloaded, skipOverload }); return; }
      setZoneTargetChoice({ card, spec: castSpec, isKicked, addlChoice, isOverloaded, skipOverload }); return;
    }
    if (castSpec?.zone === 'stack') {
      const legalOnStack = ((gameStateRef.current || gameState).stack || [])
        .filter(s => s.card && !s.card.isTrigger && !s.card.isAbility && !s.isTrigger && castSpec.legal(s.card));
      if (legalOnStack.length === 0) {
        notifyRule(`${card.name} targets ${castSpec.hint} — there is none on the stack.`);
        return;
      }
      executeCastSpell(card, isKicked, legalOnStack[legalOnStack.length - 1].instanceId, addlChoice, { isOverloaded, skipOverload });
      return;
    }

    // Targeted removal without a chosen target: enter click-to-target mode.
    if (castSpec) {
      setTargeting({ card, isKicked, addlChoice, isOverloaded, skipOverload });
      toast(`Choose a target for ${card.name} — click a permanent (Esc to cancel).`, 'info', { tag: 'targeting' });
      return;
    }

    // Auras pick their host at cast time (Curses auto-attach to the opponent
    // on resolution, so they skip targeting)
    if (!explicitTargetId && isAura(card) && enchantScope(card) !== 'player' && enchantScope(card) !== 'graveyard') {
      setTargeting({ card, isKicked, addlChoice, isOverloaded, skipOverload });
      toast(`${card.name}: choose what to enchant — click a ${enchantScope(card)} (Esc to cancel).`, 'info', { tag: 'targeting' });
      return;
    }

    // Additional cast costs (0.3.3 U2b). Charged on the way to the stack, so
    // this sits ahead of the mana solve AND ahead of the sandbox shortcut —
    // sandbox forgives mana, not the card's own printed cost. Skipping it
    // would hand the player Tormenting Voice as a free "draw two".
    const costGroups = additionalCastCostOptions(card, castState, 'player');
    const unresolvedGroup = costGroups.find(group => !group.options.some(option =>
      option.optionIndex === addlChoice?.additionalCostChoices?.[group.choiceIndex]));
    if (unresolvedGroup) {
      setCastCostChoice({ mode: 'alternative', card, isKicked, explicitTargetId, addlChoice,
        choiceIndex: unresolvedGroup.choiceIndex, options: unresolvedGroup.options });
      return;
    }
    if(replicateTapCost(card)&&addlChoice?.tapIds==null){
      const candidates=replicateTapCandidates(card,castState,'player');
      setCastCostChoice({mode:'tap',card,isKicked,explicitTargetId,addlChoice,candidates,
        need:{atom:{kind:'tapOther'},variable:true,min:0,count:candidates.length,prompt:'Tap Horrors to replicate',
          description:'Choose any number of untapped Horrors you control. Each one pays for a copy of this spell. You may choose new targets for each copy. Horrors that entered this turn can pay this cost. Choose none to cast without replicating.'}});
      return;
    }
    if (explicitTargetId) addlChoice = { ...addlChoice, targetCardId: explicitTargetId };
    // EDHREC cluster 551 — mutate's creature, chosen as the spell is cast (engine/mutate.js).
    if (card.mutating && !card.mutateTargetId) {
      const live = gameStateRef.current || gameState;
      const hosts = mutateHosts(live, card, 'player').map(h => h.card);
      if (!hosts.length) { notifyRule(`${card.name}: mutate needs a non-Human creature you own to target.`); return; }
      setCastCostChoice({ mode: 'mutate', card, isKicked, explicitTargetId, addlChoice, candidates: hosts,
        need: { atom: { kind: 'mutateTarget' }, count: 1, prompt: 'Mutate: choose target non-Human creature you own',
          description: 'As it resolves you put it on top of that creature or under it: they become one creature with the top card\'s name, power and toughness and every ability of both, keeping the creature\'s counters and status.' } });
      return;
    }
    // EDHREC cluster 258 — awaken's land, chosen as the spell is cast (engine/awaken.js).
    if (card.awakened && !card.awakenTargetId) {
      const live = gameStateRef.current || gameState;
      const lands = awakenLandCandidates(live, 'player', c => canTarget(card, 'player', c, 'player', computeStatics(live)));
      if (!lands.length) { notifyRule(`${card.name}: awaken needs a land you control to target.`); return; }
      const n = awakenOf(card)?.count ?? 0;
      setCastCostChoice({ mode: 'awaken', card, isKicked, explicitTargetId, addlChoice, candidates: lands,
        need: { atom: { kind: 'awakenTarget' }, count: 1, prompt: `Awaken ${n}: choose target land you control`,
          description: `It gets ${n} +1/+1 counter${n === 1 ? '' : 's'} and becomes a 0/0 Elemental creature with haste that's still a land, after the spell's other instructions.` } });
      return;
    }
    const addlCosts = additionalCastCosts(card, castState, 'player', addlChoice?.additionalCostChoices, { ...addlChoice, chosenModes: card.chosenModes, targetCardId: explicitTargetId });
    if (addlCosts.length > 0) {
      const live = gameStateRef.current || gameState;
      const splicedEntries = Array.isArray(card.spliced) ? card.spliced : [];
      const spUsedPerm = new Set(splicedEntries.flatMap(e => [...(e.sacrificeIds || []), ...(e.returnIds || [])]));
      const spUsedTap = new Set([...spUsedPerm, ...splicedEntries.flatMap(e => e.tapIds || [])]);
      const spUsedExile = new Set(splicedEntries.flatMap(e => e.exileIds || []));
      const spUsedDiscard = new Set([...splicedEntries.flatMap(e => e.discardIds || []), ...splicedEntries.map(e => e.cardId)]);
      // EDHREC cluster 552 — teamwork's creatures, any number, by total power.
      if (card.teamworked && !addlChoice?.tapIds) {
        const n = teamworkOf(card);
        setCastCostChoice({ mode: 'tap', card, isKicked, explicitTargetId, addlChoice, isOverloaded, skipOverload, candidates: teamworkCandidates(card, live, 'player').filter(c => !spUsedTap.has(c.instanceId)),
          need: { atom: { kind: 'tapOther' }, metric: 'power', threshold: n, prompt: `Teamwork ${n} — tap creatures with total power ${n} or more`,
            description: 'Tap any number of untapped creatures you control with total power ' + n + ' or more. Creatures that entered this turn can pay this cost.' } });
        return;
      }
      const tap = castTapSelection(card, live, 'player', addlChoice?.tapIds ?? null,
        addlChoice?.additionalCostChoices, { ...addlChoice, chosenModes: card.chosenModes });
      if (tap.count > 0 && !addlChoice?.tapIds) {
        // EDHREC cluster 537 — and a kicker's tap ("Kicker—Tap an untapped Vampire you control").
        const kickerTap = castKickerPaid(card, live, 'player', addlChoice?.additionalCostChoices);
        const tapCands = (tap.candidates || []).filter(c => !spUsedTap.has(c.instanceId));
        if (!tap.ok || tapCands.length < tap.count) { notifyRule(`${card.name}: tap ${tap.count} untapped ${kickerTap ? 'permanent(s) you control to pay its kicker' : 'creature(s) you control to pay Escalate'}.`); return; }
        setCastCostChoice({ mode: 'tap', card, isKicked, explicitTargetId, addlChoice, isOverloaded, skipOverload,
          need: { atom: { kind: 'tapOther' }, count: tap.count,
            prompt: kickerTap ? `Tap ${tap.count} for the kicker` : `Tap ${tap.count} creature${tap.count === 1 ? '' : 's'} for Escalate`,
            description: kickerTap ? 'Tap the untapped permanent the kicker cost names. One that entered this turn can pay this cost.'
              : 'Tap one untapped creature you control for each mode beyond the first. Creatures that entered this turn can pay this cost.' },
          candidates: tapCands });
        return;
      }
      // EDHREC cluster 238 — the collect-evidence branch: the graveyard cards,
      // picked by total mana value (engine/evidence.js).
      const evidenceAmount = addlCosts.filter(atom => atom.kind === 'collectEvidence').reduce((n, atom) => n + atom.amount, 0);
      if (evidenceAmount > 0 && !addlChoice?.evidenceIds) {
        setCastCostChoice({ mode: 'evidence', card, isKicked, explicitTargetId, addlChoice, isOverloaded, skipOverload, costs: addlCosts,
          need: { atom: { kind: 'collectEvidence', amount: evidenceAmount }, metric: 'manaValue', threshold: evidenceAmount },
          candidates: evidenceCandidates(live, 'player', card.instanceId).filter(c => !spUsedExile.has(c.instanceId)) });
        return;
      }
      const exile = castExileSelection(card, live, 'player', null, addlChoice?.additionalCostChoices);
      const exileCands = castExileCandidates(card, live, 'player').filter(c => !spUsedExile.has(c.instanceId));
      if (!addlChoice?.exileIds && exile.count > 0 && (!exile.optional || exileCands.length > 0)) {
        if (!exile.ok || (!exile.optional && exileCands.length < exile.count)) {
          notifyRule(`You can't cast ${card.name} — exile ${exile.count} other cards from your graveyard to pay its cost.`);
          return;
        }
        setCastCostChoice({ mode: 'exile', card, isKicked, explicitTargetId, addlChoice, isOverloaded, skipOverload, costs: addlCosts,
          need: exile.count, optional:exile.optional, candidates: exileCands });
        return;
      }
      // EDHREC cluster 120 — the card(s) a pitch exiles from the hand.
      const pitchSel = castPitchSelection(card, live, 'player', null);
      if (pitchSel.count > 0 && !addlChoice?.pitchIds) {
        const pitchCandidates = castPitchCandidates(card, live, 'player').filter(c => !spUsedDiscard.has(c.instanceId));
        if (pitchCandidates.length < pitchSel.count) {
          notifyRule(`You can't cast ${card.name} that way — exile ${pitchSel.count} card(s) of its colour from your hand, other than itself.`);
          return;
        }
        setCastCostChoice({ mode: 'pitch', card, isKicked, explicitTargetId, addlChoice, isOverloaded, skipOverload, costs: addlCosts, need: pitchSel.count, candidates: pitchCandidates });
        return;
      }
      // EDHREC cluster 563 — behold cost (from battlefield or hand).
      const beholdAtoms = addlCosts.filter(c => c.kind === 'behold');
      if (beholdAtoms.length && !addlChoice?.beholdIds) {
        const beholdSel = castBeholdSelection(card, live, 'player', null, addlChoice?.additionalCostChoices, addlChoice || {});
        const beholdCandidates = castBeholdCandidates(card, live, 'player', addlChoice?.additionalCostChoices, addlChoice || {});
        if (!beholdSel.ok) {
          notifyRule(`You can't cast ${card.name} — no eligible ${beholdAtoms[0]?.label || 'card'} on your battlefield or in your hand to behold.`);
          return;
        }
        setCastCostChoice({ mode: 'behold', card, isKicked, explicitTargetId, addlChoice, isOverloaded, skipOverload, costs: addlCosts,
          need: { atom: { kind: 'behold' }, count: beholdSel.count, prompt: `Choose ${beholdAtoms[0]?.label || 'card'} to behold${beholdSel.exile ? ' and exile' : ''} (from battlefield or hand)`, emptyText: 'No eligible cards.' },
          candidates: beholdCandidates });
        return;
      }
      const discardNeed = addlCosts
        .filter(c => c.kind === 'discard')
        .reduce((n, c) => n + (c.amount === 'hand' ? 0 : c.amount), 0);
      // The spell itself is still in hand and cannot pay for its own cast.
      const candidates = castDiscardCandidates(card, live, 'player', addlChoice?.additionalCostChoices).filter(c => !spUsedDiscard.has(c.instanceId));
      if (candidates.length < discardNeed) {
        notifyRule(`You can't cast ${card.name} — its additional cost is to discard ${discardNeed} card(s) and you have ${candidates.length}.`);
        return;
      }
      // 0.4.2 — "As an additional cost to cast this spell, pay X life."
      // (Toxic Deluge). `parseCostAtoms` returns the amount as the STRING "X",
      // and the charge below did `playerLife - "X"`, which is NaN: casting it
      // set the player's life total to NaN and corrupted the game. The X is in
      // the LIFE cost, not the mana cost, so `cost.x` is 0 and the ordinary
      // X-spell prompt never opened to catch it.
      //
      // The same X feeds the spell's own effect (-X/-X), so it is asked once
      // here and travels as `xValue`.
      const xLifeAtom = addlCosts.find(c => c.kind === 'life' && !Number.isFinite(c.amount));
      if (xLifeAtom && !Number.isFinite(addlChoice?.xLife)) {
        const live = gameStateRef.current || gameState;
        setXLifeChoice({ card, isKicked, explicitTargetId, addlChoice, costs: addlCosts, maxLife: Math.max(0, (live.playerLife || 1) - 1) });
        return;
      }

      if (discardNeed > 0 && !addlChoice?.discardIds) {
        setCastCostChoice({ mode: 'discard', card, isKicked, explicitTargetId, addlChoice, isOverloaded, skipOverload, costs: addlCosts, need: discardNeed, candidates });
        return;
      }

      // 0.4.2 Y1b — "sacrifice a creature" as an additional cost. Reuses the
      // activated-ability cost picker rather than a second selection UI, and
      // candidatesFor applies the printed filter ("an artifact or creature"),
      // so the engine never offers an illegal sacrifice.
      // EDHREC cluster 552 — two such costs (a sacrifice and beam me up's
      // return) are asked one after the other, in printed order; the picks
      // so far ride `sacrificeIds` and are not offered again.
      const picked = addlChoice?.sacrificeIds || [];
      let sacAtom = null, sacNeed = 0, upTo = 0;
      for (const atom of addlCosts.filter(c => c.kind === 'sacrifice' && !c.self)) {
        upTo += atom.count ?? 1;
        if (picked.length < upTo) { sacAtom = atom; sacNeed = upTo - picked.length; break; }
      }
      if (sacAtom) {
        const live = gameStateRef.current || gameState;
        const sacCandidates = candidatesFor(live, 'player', sacAtom, card).filter(c => !picked.includes(c.instanceId) && !spUsedPerm.has(c.instanceId));
        if (sacCandidates.length < sacNeed) {
          notifyRule(`You can't cast ${card.name} — its additional cost is to ${sacAtom.returnToHand ? 'return' : 'sacrifice'} ${sacNeed} ${sacAtom.filter || 'permanent'} and you control ${sacCandidates.length}.`);
          return;
        }
        setCastCostChoice({
          mode: 'sacrifice', card, isKicked, explicitTargetId, addlChoice, isOverloaded, skipOverload, costs: addlCosts,
          // EDHREC cluster 245 — emerge's sacrifice says what it takes off.
          need: { atom: sacAtom, count: sacNeed, source: card,
            // EDHREC cluster 537 — a kicker's return says so: nothing is sacrificed.
            ...(sacAtom.returnToHand ? { prompt: `Kicker — return ${/^[aeiou]/i.test(sacAtom.filter) ? 'an' : 'a'} ${sacAtom.filter} you control to its owner's hand`,
              description: 'The permanent you choose returns to its owner\'s hand as the spell is cast. You may tap it for mana first.' } : {}),
            // EDHREC cluster 552 — beam me up's return of a creature.
            ...(sacAtom.beamMeUp ? { prompt: 'Beam me up — return a creature you control to its owner\'s hand',
              description: 'The creature you choose returns to its owner\'s hand as the spell is cast from your graveyard; the spell is exiled afterwards.' } : {}),
            // EDHREC cluster 552 — web-slinging's return of a tapped creature.
            ...(sacAtom.webSlinging ? { prompt: 'Web-slinging — return a tapped creature you control to its owner\'s hand',
              description: `Pay ${formatManaCost(parseManaCost(webSlingingCostOf(card, live, 'player') || ''))} and return the tapped creature you choose to its owner's hand.` } : {}),
            // EDHREC cluster 552 — sneak's return of an unblocked attacker.
            ...(sacAtom.sneak ? { prompt: 'Sneak — return an unblocked attacker you control to hand',
              description: `Pay ${formatManaCost(parseManaCost(sneakCostOf(card) || ''))} and return the attacker you choose to its owner's hand.${/\bcreature\b/i.test(card.typeLine || '') ? ` ${card.name} enters tapped and attacking whom it attacked.` : ''}` } : {}),
            ...(sacAtom.emerge ? { prompt: `Emerge — sacrifice ${sacAtom.filter === 'artifact' ? 'an artifact' : 'a creature'}`,
            description: `The emerge cost ${formatManaCost(emergeCostOf(card, live, 'player') || parseManaCost(''))} is reduced by the sacrificed ${sacAtom.filter}'s mana value.` } : {}),
            ...(sacAtom.offering ? { prompt: `Offering — sacrifice ${/^[aeiou]/i.test(sacAtom.filter) ? 'an' : 'a'} ${sacAtom.filter}`,
            description: 'Sacrifice it as you cast this spell; its mana cost is subtracted from this spell\'s mana cost.' } : {}) },
          candidates: sacCandidates
        });
        return;
      }

      const checked = validateAdditionalCastPayment(card, live, 'player', { ...addlChoice, chosenModes: card.chosenModes, targetCardId: explicitTargetId });
      if (!checked.ok) { notifyRule(`${card.name}: ${checked.reason}`); return; }
    }

    if (sandboxMode) {
      castWithPayment(card, { isKicked, explicitTargetId, addlCosts, addlChoice });
      return;
    }

    const state = gameStateRef.current || gameState;
    // 0.7.20 ZC / CR 508.1 — no priority in your own declare attackers step
    // until the declaration is made; instants included.
    if (!sandboxMode && declarationPending(state, 'player')) {
      notifyRule(DECLARE_FIRST_RULE);
      return;
    }
    const timing = canCastNow(card, state, 'player');
    if (!timing.ok) {
      notifyRule(timing.reason);
      return;
    }
    // EDHREC cluster 552 — a step that allows only a cast by sneak, with the sneak cost out of reach.
    if (timing.sneakOnly) {
      notifyRule(`${card.name} can be cast now only for its sneak cost ${sneakCostOf(card)}, which you can't pay.`);
      return;
    }
    if (timing.offeringOnly) {
      notifyRule(`${card.name} can be cast at instant speed only by offering.`);
      return;
    }

    // 0.3.4 V2 — free cast ("If you control a commander, you may cast this
    // spell without paying its mana cost"). Taken automatically: free is
    // strictly better than paying and there is no reason to decline, which is
    // the same reasoning U4 uses for optional upside effects. The additional
    // costs above are still charged — those are not waived by an alternative
    // cost, only the mana is.
    // 0.6.0 E12a — a permission stamped on the card itself (Villainous
    // Wealth's impulse exile). The permission is the authority, so it is
    // re-read here rather than trusted from wherever the click came from
    // — and castableFromExile also requires the card to still BE in an
    // exile pile, because the stamp outlives the zone (E12a review).

    // 0.7.9 X6 — flashback. The SECOND alternative cost this flow knows, and
    // like overload it REPLACES the printed cost rather than adding to it. The
    // option is re-derived from the card here rather than trusted from the
    // click (the 0.7.2 R1 precedent), and it only applies while the card is
    // actually still in the graveyard — a card that reached the stack must not
    // keep paying its flashback cost.
    const graveOption = (state.playerGraveyard || []).some(c => c.instanceId === card.instanceId)
      ? graveyardCastOption(card,state,'player')
      : null;

    // Overload replaces the printed cost outright — it is an alternative
    // cost, not an addition, so the kicker branch below is skipped with it.
    // 0.7.19 — evoke REPLACES the printed cost, like overload, so the kicker
    // and multikicker additions below are skipped with it for the same reason.
    let cost = card.castFaceDown ? parseManaCost(FACE_DOWN_CAST_COST)
      : resolutionCastCost(state, card, 'player') ? parseManaCost(resolutionCastCost(state, card, 'player')) : freeOption ? parseManaCost('') : isOverloaded ? overloadCost(card)
      : card.bestowed ? bestowCostOf(card)
        : card.evoked ? (evokeCostOf(card) || parseManaCost(card.manaCost))
        : card.dashed ? (dashCostOf(card) || parseManaCost(card.manaCost))
        : card.blitzed ? (blitzCostOf(card) || parseManaCost(card.manaCost))
        : card.warped ? (warpCostOf(card) || parseManaCost(card.manaCost))
        : card.pitched ? (pitchOf(card)?.mana || parseManaCost(''))
        // EDHREC cluster 245 — the emerge cost; the sacrifice's mana value
        // comes off with the additional mana below.
        : card.emerged ? (emergeCostOf(card, state, 'player') || parseManaCost(card.manaCost))
        // EDHREC cluster 248 — cleave's.
        : card.cleaved ? parseManaCost(cleaveCostOf(card) || card.manaCost)
        // EDHREC cluster 246 — prowl's and freerunning's costs.
        : card.prowled ? parseManaCost(prowlCostOf(card) || card.manaCost)
        : card.freerun ? parseManaCost(freerunningCostOf(card) || card.manaCost)
        // EDHREC cluster 254 — surge's and spectacle's.
        : card.surged ? parseManaCost(surgeCostOf(card) || card.manaCost)
        : card.spectacled ? parseManaCost(spectacleCostOf(card) || card.manaCost)
        // EDHREC cluster 552 — sneak's.
        : card.sneaked ? parseManaCost(sneakCostOf(card) || card.manaCost)
        : card.webSlung ? parseManaCost(webSlingingCostOf(card, state, 'player') || card.manaCost)
        // EDHREC cluster 258 — awaken's.
        : card.awakened ? parseManaCost(awakenCostOf(card) || card.manaCost)
        // EDHREC cluster 551 — mutate's.
        : card.mutating ? parseManaCost(mutateCostOf(card) || card.manaCost)
        // EDHREC cluster 260 — More Than Meets the Eye's.
        : card.castConverted ? parseManaCost(mtmteCostOf(card) || card.manaCost)
        : card.impended ? (impendingOf(card)?.cost || parseManaCost(card.manaCost))
        : graveOption ? graveOption.cost
          // EDHREC cluster 212 — a foretold card cast from exile pays its foretell
          // cost; cluster 216 — an airbended one pays {2}.
          : permissionCastCost(card) ? parseManaCost(permissionCastCost(card))
          : parseManaCost(card.manaCost);
    if (graveOption) {
      toast(`${card.name} is cast from your graveyard using ${graveOption.keyword}.`, 'info');
    }
    if (isKicked && !isOverloaded) {
      const kicker = getKickerCost(card);
      if (kicker) cost = addCosts(cost, kicker);
    }
    // EDHREC cluster 214 — buyback is additional, like kicker.
    if (card.buyback && buybackCostOf(card)) cost = addCosts(cost, parseManaCost(buybackCostOf(card)));
    // 0.6.2 G5 — squad payments are ADDITIONAL, like kicker, so they are added
    // before the cost reducers below discount the whole thing.
    // 0.7.19 — multikicker payments are additional in exactly the same way,
    // and are added in the same place for the same reason.
    if (!isOverloaded && card.timesKicked > 0) {
      const mk = getMultikickerCost(card);
      if (mk) cost = addCosts(cost, repeatCost(mk, card.timesKicked));
    }
    // EDHREC cluster 538 — and replicate's payments.
    if (!isOverloaded && card.replicateTimes > 0 && replicateManaCost(card)) {
      cost = addCosts(cost, repeatCost(parseManaCost(replicateManaCost(card)), card.replicateTimes));
    }
    if (!isOverloaded && card.squadCount > 0) {
      const squad = getSquadCost(card);
      if (squad) cost = addCosts(cost, repeatCost(squad, card.squadCount));
    }
    // EDHREC — the mana branch of a printed additional cost ("pay 5 life or
    // pay {2}", Redirect Lightning) is MORE mana on top of the spell's cost,
    // added here before the reducers exactly as kicker is (CR 601.2f) — and
    // unlike kicker never skipped: an alternative cost waives the printed
    // mana, not an additional cost.
    const addlMana = additionalCastManaCost(card, state, 'player', addlChoice?.additionalCostChoices, { ...addlChoice, chosenModes: card.chosenModes });
    if (addlMana) cost = addCosts(cost, addlMana);
    if (card.spliced?.length) {
      const hostLifeCost = addlCosts
        .filter(atom => atom.kind === 'life')
        .reduce((sum, atom) => sum + (Number.isFinite(atom.amount) ? atom.amount : Number(addlChoice?.xLife) || 0), 0);
      const hostExileIds = [
        ...(castExileSelection(card, state, 'player', addlChoice?.exileIds || [], addlChoice?.additionalCostChoices).ids || []),
        ...(castBeholdSelection(card, state, 'player', addlChoice?.beholdIds || null, addlChoice?.additionalCostChoices, addlChoice || {}).exileIds || []),
        ...(addlChoice?.evidenceIds || []),
        ...(addlChoice?.pitchIds || [])
      ];
      const hostReserved = {
        sacrificeIds: addlChoice?.sacrificeIds || [],
        returnIds: addlChoice?.returnIds || [],
        tapIds: addlChoice?.tapIds || [],
        exileIds: hostExileIds,
        discardIds: addlChoice?.discardIds || [],
        lifeCost: hostLifeCost
      };
      const spPlan = validateAndPlanSplices(card, state, 'player', { splices: card.spliced }, { autoFill: false, reserved: hostReserved });
      if (!spPlan.ok) { notifyRule(`${card.name}: ${spPlan.reason}`); return; }
      const spMana = spliceManaCost(spPlan.entries);
      if (spMana) cost = addCosts(cost, spMana);
    }
    // Cost reducers / taxers on either board (0.3.1 S4). Applied after the
    // kicker so "cost {1} less" discounts the whole cost, as printed.
    cost = addStriveCost(card, cost, card.multiTargets);
    // EDHREC cluster 518 — with the targets chosen above, so a discount for
    // targeting a creature (Killian, Ink Duelist) is taken (CR 601.2f).
    cost = effectiveCost(card, cost, state, 'player', { targetCardId: explicitTargetId, isOverloaded, ...(addlChoice?.sacrificeIds ? { sacrificeIds: addlChoice.sacrificeIds } : {}) });
    // 0.7.19 — "mana of any type can be spent to cast that spell" (Gonti),
    // "you may spend mana as though it were mana of any color" (Brainstealer
    // Dragon). LAST, so the discounts above are applied to the printed pips
    // first and the fold cannot change what a reducer sees. Gated inside on
    // `castableFromExile`, so it is inert for every card without the stamp.
    cost = castCostUnderPermission(card, state, 'player', cost);

    // X and Phyrexian symbols require the player's payment choice.
    if (cost.x > 0 || cost.phyrexian?.length || hasConvoke(card,playerSolveCtx(state,card,null,addlChoice)) || hasDelve(card) || hasImprovise(card,{...playerSolveCtx(state,card,null,addlChoice),improviseGranted:cost.improvise})) {
      setManaPayment({ card, cost, isKicked, isCommander: false, reasonHint: null, explicitTargetId,
        addlCosts, addlChoice, isOverloaded, freeCast: freeOption, exileOnResolve: !!graveOption?.exileOnResolve });
      return;
    }

    const untapped = state.playerBattlefield || [];
    let payment = solveManaPayment(cost, state.playerManaPool, untapped, 0, playerSolveCtx(state, card, null, addlChoice));
    // EDHREC cluster 258 — the awakened land is spared when the rest can pay,
    // so its haste can attack this turn.
    if (payment.ok && card.awakenTargetId) {
      const spared = solveManaPayment(cost, state.playerManaPool, untapped, 0,
        { ...playerSolveCtx(state, card, null, addlChoice), reservedTapIds: [...(addlChoice?.tapIds || []), card.awakenTargetId] });
      if (spared.ok) payment = spared;
    }
    if (!payment.ok) {
      // 0.7.9 X6 — the flashback marker rides the payment request too, or a
      // cast that opens the payment modal loses it and the card would go to
      // the graveyard instead of exile — castable again, forever.
      setManaPayment({ card, cost, isKicked, isCommander: false, reasonHint: payment.reason, explicitTargetId,
        addlCosts, addlChoice, isOverloaded, freeCast: freeOption, exileOnResolve: !!graveOption?.exileOnResolve });
      return;
    }
    // A life-X cost feeds the spell's own effect too (Toxic Deluge's -X/-X),
    // so the chosen number travels as xValue exactly like a mana X.
    castWithPayment(card, {
      isKicked, payment, cost, explicitTargetId, addlCosts, addlChoice, isOverloaded, freeCast: freeOption,
      exileOnResolve: !!graveOption?.exileOnResolve,
      xValue: Number.isFinite(Number(addlChoice?.xLife)) ? Number(addlChoice.xLife) : 0
    });
  };

  // Context the mana engine needs for dynamic producers ("for each Elf"),
  // and identity-restricted any-color rocks
  // 0.5.0 B3 — `spell` is what a "spend this mana only to cast …" restriction
  // is checked against. Omitting it makes restricted mana unusable rather than
  // unrestricted, which is the safe direction, so every caster that CAN name
  // its spell should.
  const playerSolveCtx = (state = gameStateRef.current || gameState, spell = null, abilitySource = null, additionalChoice = null, ability = null) => ({
    battlefield: state?.playerBattlefield || [],
    // EDHREC cluster 283 — where the spell is cast from (Hoarding Broodlord's exile convoke).
    castFrom: spell && state ? castZoneOf(state, spell) : null,
    graveyard:state?.playerGraveyard||[],reservedExileIds:[...(spell?castExileSelection(spell,state,'player',additionalChoice?.exileIds,additionalChoice?.additionalCostChoices).ids:[]),...(spell?.spliced?.flatMap(s=>s.exileIds||[])||[])],
    opponentBattlefield: state?.aiBattlefield || [],
    // EDHREC cluster 262 — every opponent's board (Mycosynth Lattice binds them all).
    opponentBattlefields: state ? opponentsOf(state, 'player').map(seat => state[zoneKey(seat, 'Battlefield')] || []) : [],
    // Automatic payments avoid lethal life payments; an explicit choice may pay the last life.
    life: state?.playerLife - (spell ? additionalCastCosts(spell, state, 'player', additionalChoice?.additionalCostChoices, { ...additionalChoice, chosenModes: spell.chosenModes })
      .filter(atom => atom.kind === 'life').reduce((sum, atom) => sum + (Number.isFinite(atom.amount) ? atom.amount : Number(additionalChoice?.xLife) || 0), 0) : 0),
    ...(ability ? activationLifePaymentContext(state,'player',ability) : {}),
    reservedSacrificeIds: [...(additionalChoice?.sacrificeIds || []), ...(spell?.spliced?.flatMap(s => [...(s.sacrificeIds || []), ...(s.returnIds || [])]) || [])],
    reservedTapIds: [...(additionalChoice?.tapIds || []), ...(spell?.spliced?.flatMap(s => s.tapIds || []) || [])],
    // 0.8.4 S18 — and never while the life total can't change.
    lifeLocked: isLifeLocked(state, 'player'),
    commanderIdentity: commanderIdentity(state?.playerCommandZone),
    // 0.6.3 — isUsableManaSource consults this for GRANTED haste, so a dork
    // wearing Lightning Greaves is a source the solver may tap.
    staticsMap: computeStatics(state),
    // 0.7.3 S5 — the solver may CONSUME a token self-sac source (Treasure),
    // but only in its second pass, after a strict pass proves the cost is
    // otherwise unpayable. Every applier below routes stamped entries
    // through applyTapPlanSacrifices.
    allowTokenSelfSac: true,
    spell, abilitySource,
    // EDHREC cluster 217 — a {T} ability's source cannot help pay its waterbend.
    ...(ability && abilitySource && (ability.costs || []).some(c => c.kind === 'tap' || c.kind === 'untap') ? { abilityTapsSource: true } : {})
  });

  const handlePlayerCastCommander = (cardId, face = null, stamp = null, addlChoice = null) => {
    if (gameState?.isSearchingLibrary) return;
    const state = gameStateRef.current || gameState;
    const entry = cardId ? commanderEntry(state.playerCommandZone,cardId) : commandersInZone(state.playerCommandZone)[0];
    if (!entry?.inZone) return;
    // EDHREC cluster 124 — commander ninjutsu (Yuriko): once blockers are
    // declared the command zone button activates it rather than casting.
    const ninjutsu = !sandboxMode && handActivatableAbilities(entry.commander).find(a => a.commanderNinjutsu && validateCosts(a, entry.commander, state, 'player').ok);
    if (ninjutsu) { beginAbilityActivation(entry.commander, ninjutsu); return; }
    // EDHREC cluster 129 — a modal double-faced commander (Esika, Birgi,
    // Halvar) or an adventurer may be cast as either face from the command
    // zone; the tax is on the chosen face's cost (CR 903.8).
    if (face == null && needsFaceChoice(entry.commander, 'command')) {
      setSplitFacePrompt({ card: entry.commander, zone: 'command',
        onChoose: (index) => { setSplitFacePrompt(null); handlePlayerCastCommander(entry.commander.instanceId, index); } });
      return;
    }
    const cmd = { ...castFaceOf(entry.commander, 'command', face), ...(stamp || {}) };

    if (sandboxMode) {
      castWithPayment(cmd, { isCommander: true });
      return;
    }

    if (!sandboxMode && declarationPending(state, 'player')) {
      notifyRule(DECLARE_FIRST_RULE);
      return;
    }
    const timing = canCastNow(cmd, state, 'player');
    if (!timing.ok) {
      notifyRule(timing.reason);
      return;
    }
    if (timing.sneakOnly) {
      notifyRule(`${cmd.name} can be cast now only for its sneak cost ${sneakCostOf(cmd)} from hand.`);
      return;
    }
    // EDHREC cluster 531 — cast without paying its mana cost while an ability
    // resolves (Geode Golem), a commander still pays its tax (CR 903.8).
    const baseCmdCost = getCommanderCost(resolutionCastAllowed(state, cmd, 'player') && canCastFree(cmd, state, 'player') ? { ...cmd, manaCost: '' }
      : cmd.mutating ? { ...cmd, manaCost: mutateCostOf(cmd) || cmd.manaCost } : cmd, entry.taxCount);
    const commanderCast = { id: entry.commander.instanceId, face };
    // EDHREC cluster 562 — offering commanders (Kamigawa Patrons) may be cast
    // from the command zone via offering, including at instant speed; the
    // sacrificed creature's cost subtracts from the taxed total cost (CR 702.48a).
    const offering = offeringOf(cmd);
    if (offering && cmd.offered === undefined && !cmd.mutating && offeringAvailable(cmd, state, 'player')) {
      const offerCands = offeringCandidates(cmd, state, 'player');
      const canOfferPay = sac => solveManaPayment(
        effectiveCost({ ...cmd, offered: true }, baseCmdCost, state, 'player', { sacrificeIds: [sac.instanceId] }),
        state.playerManaPool, state.playerBattlefield, 0,
        { ...playerSolveCtx(state, cmd), reservedSacrificeIds: [sac.instanceId] }
      ).ok;
      if (offerCands.some(canOfferPay)) {
        if (timing.offeringOnly || !canCastNow({ ...cmd, offered: false }, state, 'player').ok) {
          handlePlayerCastCommander(entry.commander.instanceId, face, { ...(stamp || {}), offered: true }, addlChoice);
          return;
        }
        const best = bestOfferingSacrifice(cmd, state, 'player', baseCmdCost) || offerCands[0];
        const previewCost = best ? effectiveCost({ ...cmd, offered: true }, baseCmdCost, state, 'player', { sacrificeIds: [best.instanceId] }) : baseCmdCost;
        setEvokeChoice({ keyword: 'offering', card: cmd, cost: previewCost, from: offering.type, commanderCast });
        return;
      }
    }
    if (timing.offeringOnly) {
      notifyRule(`${cmd.name} can be cast at instant speed only by offering.`);
      return;
    }
    if (cmd.offered && !(addlChoice?.sacrificeIds?.length)) {
      const sacAtom = { kind: 'sacrifice', filter: offering?.type || 'creature', count: 1, offering: true };
      const sacCandidates = offeringCandidates(cmd, state, 'player');
      if (!sacCandidates.length) {
        notifyRule(`${cmd.name}: offering requires a ${sacAtom.filter} you control to sacrifice.`);
        return;
      }
      setCastCostChoice({
        mode: 'sacrifice', card: cmd, commanderCast, addlChoice,
        candidates: sacCandidates,
        need: {
          atom: sacAtom, count: 1, source: cmd,
          prompt: `Offering — sacrifice ${/^[aeiou]/i.test(sacAtom.filter) ? 'an' : 'a'} ${sacAtom.filter}`,
          description: "Sacrifice it as you cast this spell; its mana cost is subtracted from this spell's mana cost."
        }
      });
      return;
    }
    // EDHREC cluster 551 — a mutate commander is offered mutate as a card in
    // hand is (engine/mutate.js); its creature is picked next, and the tax
    // is added to the mutate cost.
    if (!stamp && mutateAvailable(cmd, state, 'player')) {
      setEvokeChoice({ keyword: 'mutate', card: cmd, cost: parseManaCost(mutateCostOf(cmd)), commanderCast });
      return;
    }
    if (cmd.mutating && !cmd.mutateTargetId) {
      const hosts = mutateHosts(state, cmd, 'player').map(h => h.card);
      if (!hosts.length) { notifyRule(`${cmd.name}: mutate needs a non-Human creature you own to target.`); return; }
      setCastCostChoice({ mode: 'mutate', card: cmd, commanderCast, candidates: hosts,
        need: { atom: { kind: 'mutateTarget' }, count: 1, prompt: 'Mutate: choose target non-Human creature you own',
          description: 'As it resolves you put it on top of that creature or under it: they become one creature with the top card\'s name, power and toughness and every ability of both, keeping the creature\'s counters and status.' } });
      return;
    }

    const cost = effectiveCost(cmd, baseCmdCost, state, 'player', addlChoice?.sacrificeIds ? { sacrificeIds: addlChoice.sacrificeIds } : null);
    const solveCtx = playerSolveCtx(state, cmd, null, addlChoice);
    const untapped = state.playerBattlefield || [];
    const payment = solveManaPayment(cost, state.playerManaPool, untapped, 0, solveCtx);
    if (cost.x > 0 || !payment.ok || cost.phyrexian?.length || hasConvoke(cmd, solveCtx) || hasDelve(cmd) || hasImprovise(cmd, { ...solveCtx, improviseGranted: cost.improvise })) {
      setManaPayment({ card: cmd, cost, isKicked: false, isCommander: true, addlChoice, reasonHint: cost.x > 0 ? null : payment.reason });
      return;
    }
    castWithPayment(cmd, { isCommander: true, payment, cost, addlChoice });
  };

  const handleManaPaymentConfirm = (paymentSolution, xValue) => {
    const { card, cost, isKicked, isCommander, explicitTargetId, ability, chosen, isOverloaded = false } = manaPayment;
    setManaPayment(null);
    if(manaPayment.suspend){handlePlayerSuspend(card,paymentSolution);return;}
    if(manaPayment.faceUp){handlePlayerTurnFaceUp(card,paymentSolution,manaPayment.faceUp);return;}
    if(manaPayment.unlockDoor!=null){handlePlayerUnlockDoor(card,manaPayment.unlockDoor,paymentSolution);return;}
    if(manaPayment.foretell){handlePlayerForetell(card,paymentSolution);return;}
    if(manaPayment.plot){handlePlayerPlot(card,paymentSolution);return;}
    // The modal serves both casting and ability activation (0.3.0 R2); an
    // `ability` on the request means the mana is paying an activation cost.
    if (ability) {
      // Resume the cost-choice walk with the mana already settled.
      beginAbilityActivation(card, ability, chosen || {}, manaPayment.needIndex || 0,
        {...paymentSolution,xValue:manaPayment.boundXValue ?? (cost?.x > 0 ? Math.max(0, Number(xValue) || 0) : 0)}, manaPayment.targetCardId);
      return;
    }
    // Only {X} mana costs take X from ManaPaymentModal; life-X spells (Toxic
    // Deluge) keep their chosen xLife and non-X spells stay at 0.
    const resolvedX = cost?.x > 0
      ? Math.max(0, Number(xValue) || 0)
      : (Number.isFinite(Number(manaPayment.addlChoice?.xLife)) ? Number(manaPayment.addlChoice.xLife) : 0);
    // 0.8.1 — "Exile X target creatures" (Curse of the Swine): X is known
    // only now, so the targets are collected here, X of them, and the cast
    // completes with the payment still unapplied (Esc cancels cleanly).
    const modalSpecs = !isCommander && card.chosenModes ? modalTargetSpecs(card) : null;
    if (card.chosenModes?.some(i => modalSpecs?.[i]?.max === 'X')) {
      const pendingCast = {isKicked,isCommander,payment:paymentSolution,cost,xValue:resolvedX,explicitTargetId,isOverloaded,
        addlCosts:manaPayment.addlCosts,addlChoice:manaPayment.addlChoice,
        freeCast:!!manaPayment.freeCast,exileOnResolve:!!manaPayment.exileOnResolve};
      // EDHREC cluster 277 — and exactly X (Heliod's Intervention).
      const specs = modalSpecs.map(spec => spec?.max === 'X' ? {...spec,max:resolvedX,...(spec.min === 'X' ? {min:resolvedX} : {}),
        hint:`${spec.min === 'X' ? '' : 'up to '}${resolvedX} artifacts and/or enchantments`,sourceCard:card} : spec);
      const queue = modalTargetQueue(specs, card.chosenModes).filter(i => specs[i].max !== 0);
      if (!queue.length) {castWithPayment({...card,modeTargets:[]},pendingCast);return;}
      setZoneTargetChoice({card,spec:{...modalQueueSpec(specs, queue, 0),sourceCard:card},modalSession:{card,isKicked,
        modal:{chosenModes:card.chosenModes,queue,specs,collected:[],queueIndex:0,pendingCast}}});
      return;
    }
    // EDHREC cluster 109 — the graveyard X session (Agadeem's Awakening): X
    // is known now; up to X+1 creature cards of distinct mana values from the
    // caster's graveyard through the zone-target choice, none included.
    const graveVar = !isCommander ? graveyardVariableSpec(card) : null;
    if (graveVar) {
      const x = resolvedX;
      const pendingCast = { isKicked, isCommander, payment: paymentSolution, cost, xValue: resolvedX, isOverloaded,
        addlCosts: manaPayment.addlCosts, addlChoice: manaPayment.addlChoice,
        freeCast: !!manaPayment.freeCast, exileOnResolve: !!manaPayment.exileOnResolve };
      const candidates = graveyardVariableCandidates(gameStateRef.current || gameState, card, 'player', x);
      if (!candidates.length) { castWithPayment({ ...card, multiTargets: [] }, pendingCast); return; }
      const legalIds = new Set(candidates.map(c => c.instanceId));
      setZoneTargetChoice({ card, spec: { zone: 'graveyard', ownSideOnly: true, min: 0, max: Math.min(x + 1, candidates.length),
        hint: `${graveVar.types.join(' or ')} cards with different mana values ${x} or less`, legal: (c) => legalIds.has(c.instanceId) },
      variableSession: { pendingCast, xValue: x } });
      return;
    }
    // EDHREC cluster 277 — X-count targets on the fixed-target session: X is
    // known now. Board clicks collect them, or the picker when a player may
    // be one (Crackle with Power's "each of up to X targets").
    const fixedX = !isCommander && !card.chosenModes && !Array.isArray(card.multiTargets)
      ? fixedSpellTargetSpec({ ...card, xValue: resolvedX }, gameStateRef.current || gameState, 'player') : null;
    if (fixedX?.xCount) {
      const live = gameStateRef.current || gameState, xCard = { ...card, xValue: resolvedX };
      const pendingCast = { isKicked, isCommander, payment: paymentSolution, cost, xValue: resolvedX, isOverloaded,
        addlCosts: manaPayment.addlCosts, addlChoice: manaPayment.addlChoice,
        freeCast: !!manaPayment.freeCast, exileOnResolve: !!manaPayment.exileOnResolve };
      const available = fixedTargetCandidates(live, xCard, 'player');
      if (available.length < fixedX.min) { notifyRule(`${card.name} needs ${fixedX.min} distinct legal targets for X=${resolvedX}.`); return; }
      const count = Math.min(fixedX.max, available.length);
      if (count === 0) { castWithPayment({ ...card, multiTargets: [] }, pendingCast); return; }
      if (fixedX.anyTarget) {
        setZoneTargetChoice({ card, spec: { zone: 'damageTargets', min: fixedX.min, max: count, hint: `up to ${count} targets`, sourceCard: card,
          legal: () => false }, fixedXSession: { pendingCast, xValue: resolvedX } });
        return;
      }
      const spec = { hint: fixedX.types.join(' or '), legal: c => fixedTargetLegal(gameStateRef.current, xCard, 'player', c.instanceId) };
      setTargeting({ card, isKicked, multi: { count, min: fixedX.min, collected: [], spec, pendingCast } });
      toast(`${card.name}: choose ${fixedX.min === count ? count : `up to ${count}`} target${count === 1 ? '' : 's'} — ${spec.hint}.`, 'info', { tag: 'targeting' });
      return;
    }
    const multi = !isCommander ? variableTargetSpec(card) : null;
    if (multi) {
      const count = resolvedX;
      const pendingCast = { isKicked, isCommander, payment: paymentSolution, cost, xValue: resolvedX, isOverloaded,
        addlCosts: manaPayment.addlCosts, addlChoice: manaPayment.addlChoice,
        freeCast: !!manaPayment.freeCast, exileOnResolve: !!manaPayment.exileOnResolve };
      if (count === 0) {
        castWithPayment({ ...card, multiTargets: [] }, pendingCast);
        return;
      }
      const spec = multiTargetSpecFor(multi.filter);
      setTargeting({ card, isKicked, multi: { count, collected: [], spec, pendingCast } });
      toast(`${card.name}: choose ${count} ${spec.hint}${count === 1 ? '' : 's'} — click them one at a time (1/${count}).`, 'info');
      return;
    }
    castWithPayment(card, { isKicked, isCommander, payment: paymentSolution, cost, xValue: resolvedX, explicitTargetId, isOverloaded,
      addlCosts: manaPayment.addlCosts, addlChoice: manaPayment.addlChoice,
      freeCast: !!manaPayment.freeCast, exileOnResolve: !!manaPayment.exileOnResolve });
  };

  // 0.8.1 — the legality of one click in an X-target session, by the printed
  // noun. Read through the derived type line, so a Vehicle crewed into a
  // creature counts and an Imprisoned land does not.
  const multiTargetSpecFor = (filter) => {
    const f = String(filter || 'permanent').toLowerCase();
    const has = (c, word) => new RegExp(`\\b${word}\\b`, 'i').test(effectiveTypeLine(c, computeStatics(gameStateRef.current || gameState)));
    const legal = f === 'nonland permanent' ? (c) => !has(c, 'land')
      : f === 'permanent' ? () => true
        : (c) => has(c, f);
    return { hint: f, legal };
  };

  // One accepted target in an X-target session (Curse of the Swine). Appends
  // the id; either re-arms for the next or finishes the cast with every
  // target riding the card into the stack item's `targetCardIds`.
  const advanceMultiTargeting = (t, targetCard) => {
    const m = t.multi;
    const collected = [...m.collected, targetCard.instanceId];
    if (collected.length < m.count) {
      // EDHREC — a sequenced spell session switches to the next spec.
      const nextSpec = m.specs?.[collected.length] || m.spec;
      // EDHREC cluster 511 — "any target" (Soul's Fire): a face is a target
      // too, so the zone picker asks it, the creature already chosen kept.
      if (nextSpec.zone === 'damageTargets' && m.pendingExecute) {
        setTargeting(null);
        // EDHREC cluster 554 (review) — "any other target" offers not the creature already chosen.
        setZoneTargetChoice({ card: t.card, spec: { ...nextSpec, sourceCard: t.card, hint: `${nextSpec.hint} (${collected.length + 1}/${m.count})`, ...(nextSpec.other ? { excludeIds: collected } : {}) },
          seqCast: { collected, ...m.pendingExecute } });
        return;
      }
      setTargeting({ ...t, multi: { ...m, collected, spec: nextSpec } });
      const noun = nextSpec.label || nextSpec.hint;
      toast(`${t.card.name}: choose ${/^[aeiou]/i.test(noun) ? 'an' : 'a'} ${noun} (${collected.length + 1}/${m.count}).`, 'info', { tag: 'targeting' });
      return;
    }
    setTargeting(null);
    if (m.pendingExecute) executeCastSpell({...t.card,multiTargets:collected},m.pendingExecute.isKicked,null,m.pendingExecute.addlChoice);
    else castWithPayment({ ...t.card, multiTargets: collected }, m.pendingCast);
  };

  const finishOptionalTargets = () => {
    const t = targeting, m = t?.multi;
    if (!(m?.pendingExecute || m?.pendingCast) || m.collected.length < (m.min ?? m.count)) return;
    setTargeting(null);
    // EDHREC cluster 277 — an X-count session finishes the paid cast.
    if (m.pendingCast) { castWithPayment({ ...t.card, multiTargets: m.collected }, m.pendingCast); return; }
    executeCastSpell({...t.card,multiTargets:m.collected},m.pendingExecute.isKicked,null,m.pendingExecute.addlChoice);
  };

  // --- Activated abilities (0.3.0 R2) -------------------------------------
  // Everything routes through the ability compiler: the cost paid is the cost
  // printed on the clause the player chose. The substring-matching handler
  // this replaced read the whole card, so it taxed cards for words that
  // appeared anywhere in their text.

  // 0.28.0 — `pick` ({ index, id }) is the ability the card menu listed;
  // without one, several abilities open the picker as before.
  const handlePlayerActivateAbility = (card, pick = null) => {
    const found = activationSource(gameStateRef.current || gameState, 'player', card?.instanceId);
    if (!found) { notifyRule('That card is no longer in a zone where you can activate it.'); return; }
    card = found.card;
    const namedLock = namedActivationLockError(card, computeStatics(gameStateRef.current || gameState));
    if (namedLock) { notifyRule(namedLock); return; }
    // 0.7.21 ZH — a permanent under a transform Aura (Imprisoned in the Moon,
    // Darksteel Mutation) has no abilities to activate; its granted tap, if
    // any, goes through the mana path like any land's.
    if (!sandboxMode && found.zone === 'battlefield' && hasLostAllAbilities(computeStatics(gameStateRef.current || gameState), card) && !manuallyActivatedAbilities(card, found.zone, computeStatics(gameStateRef.current || gameState)).length) {
      notifyRule(`"${card.name}" has lost all its abilities.`);
      return;
    }
    // 0.8.1 — "its activated abilities can't be activated this turn" (Koma).
    if (!sandboxMode && found.zone === 'battlefield' && card.activationLocked) {
      notifyRule(`"${card.name}"'s activated abilities can't be activated this turn.`);
      return;
    }
    // 0.4.2 Y1c — orphaned mana abilities are offered here and ONLY here.
    // They stay out of `activatableAbilities` because `canRespond` reads that
    // list and a mana ability is not a response (CR 605.3), and out of
    // `getManaProduction` because the solver must never sacrifice a creature
    // on its own initiative to pay for a spell.
    const abilities = manuallyActivatedAbilities(card, found.zone, computeStatics(gameStateRef.current || gameState));
    if (abilities.length === 0) {
      notifyRule(`"${card.name}" has no activated ability we can read.`);
      return;
    }
    const picked = pickedAbility(abilities, pick);
    if (picked) { beginAbilityActivation(card, picked); return; }
    // EDHREC cluster 143 (review) — a pick whose ability is gone (its grant's
    // source left since the menu opened) asks rather than running the one
    // that remains.
    if (abilities.length > 1 || pick?.id != null) {
      setAbilityPicker({ card, abilities });
      return;
    }
    beginAbilityActivation(card, abilities[0]);
  };

  /**
   * 0.7.19 — cycling and typecycling, activated FROM HAND.
   *
   * Routed through `beginAbilityActivation` rather than a second cast path:
   * the whole cost/validate/pay/stack walk already works for this shape
   * (verified line by line — no tap cost, no loyalty, no equip, targetSpec
   * null; the mana solve and the manual-payment fallback both apply, and the
   * ManaPaymentModal resume path re-enters with the same ability).
   *
   * NOT gated on `canActivateSorcerySpeed`: cycling is an instant-speed
   * activated ability, and adding a sorcery-speed stop would refuse a play the
   * rules allow. `beginAbilityActivation` reads `ability.timing` for that, and
   * the compile arm sets it to 'instant'.
   */
  const handlePlayerSuspend = (card,manualPayment=null) => {
    const live=gameStateRef.current||gameState;
    const reason=suspendActionError(live,card,'player');
    if(reason){notifyRule(reason);return;}
    const payment=manualPayment||suspendPayment(live,card,'player');
    if(!payment?.ok){setManaPayment({card,cost:parseManaCost(suspendCost(card).manaCost),suspend:true,reasonHint:payment?.reason});return;}
    recordHistory();
    setGameState(prev=>{
      const result=suspendFromHand(prev,card.instanceId,'player',{payment,tokensData});
      return result.ok?result.state:{...prev,logHistory:[...prev.logHistory,`[Rules] ${result.reason}`]};
    });
  };
  // EDHREC cluster 212 — foretell: the suspend shape (a special action paid
  // from the pool and lands; the manual payment modal resumes here).
  const handlePlayerForetell = (card, manualPayment = null) => {
    const live = gameStateRef.current || gameState;
    const reason = foretellActionError(live, card, 'player', { sandbox: sandboxMode });
    if (reason) { notifyRule(reason); return; }
    const payment = manualPayment || foretellPayment(live, card, 'player');
    if (!payment?.ok) { setManaPayment({ card, cost: parseManaCost(FORETELL_ACTION_COST), foretell: true, reasonHint: payment?.reason }); return; }
    recordHistory();
    setGameState(prev => {
      const result = foretellFromHand(prev, card.instanceId, 'player', { payment, tokensData });
      return result.ok ? result.state : { ...prev, logHistory: [...prev.logHistory, `[Rules] ${result.reason}`] };
    });
  };
  // EDHREC cluster 213 — plot: the suspend shape at the plot cost.
  const handlePlayerPlot = (card, manualPayment = null) => {
    const live = gameStateRef.current || gameState;
    const reason = plotActionError(live, card, 'player');
    if (reason) { notifyRule(reason); return; }
    const payment = manualPayment || plotPayment(live, card, 'player');
    if (!payment?.ok) { setManaPayment({ card, cost: plotCostFor(live, card, 'player'), plot: true, reasonHint: payment?.reason }); return; }
    recordHistory();
    setGameState(prev => {
      const result = plotFromHand(prev, card.instanceId, 'player', { payment, tokensData });
      return result.ok ? result.state : { ...prev, logHistory: [...prev.logHistory, `[Rules] ${result.reason}`] };
    });
  };
  const handlePlayerCycle = (card, pick = null) => {
    const abilities = handActivatableAbilities(card);
    if (abilities.length === 0) return;
    const picked = pickedAbility(abilities, pick);
    if (picked) { beginAbilityActivation(card, picked); return; }
    if (abilities.length > 1) {
      setAbilityPicker({ card, abilities });
      return;
    }
    beginAbilityActivation(card, abilities[0]);
  };

  // Timing + cost gathering. Walks any choice-requiring cost atoms through
  // CostChoiceModal, then hands off to finalizeAbilityActivation.
  // `manualPayment` is set when the player already settled the mana in
  // ManaPaymentModal, so we resume the needs walk instead of re-solving.
  const beginAbilityActivation = (card, ability, chosen = {}, needIndex = 0, manualPayment = null, targetCardId = null) => {
    setAbilityPicker(null);
    const state = gameStateRef.current || gameState;
    const namedLock = namedActivationLockError(card, computeStatics(state), ability);
    if (namedLock) { notifyRule(namedLock); return; }
    if(counterManaShape(ability)){
      setGameState(prev=>requestCounterMana(prev,card,ability,'player'));return;
    }
    if(!sandboxMode){const check=validateCosts(ability,card,state,'player');if(!check.ok){notifyRule(check.reason);return;}}

    // 0.7.20 ZC / CR 508.1 — crew, animate, pump: none of it in the declare
    // attackers step before the declaration. The beginning of combat step is
    // the window, and stops.js pauses there when a Vehicle or a manland could
    // use it. Mana abilities never reach here (activatableAbilities excludes
    // them), so tapping a land is unaffected.
    if (!sandboxMode && declarationPending(state, 'player')) {
      notifyRule(DECLARE_FIRST_RULE);
      return;
    }

    // Loyalty: one per walker per turn, on top of the sorcery-speed rule
    if (!sandboxMode && ability.kind === 'loyalty') {
      const limit = canActivateLoyalty(card, state);
      if (!limit.ok) {
        notifyRule(limit.reason);
        return;
      }
    }
    // EDHREC cluster 229 — "−X": X is chosen first, up to the walker's loyalty.
    if (loyaltyXAtom(ability) && chosen.loyaltyX == null) {
      setXLifeChoice({ mode: 'loyalty', card, ability, chosen, needIndex,
        maxLife: loyaltyXAtom(ability).x < 0 ? (normalizeCounters(card).loyalty || 0) : 20 });
      return;
    }
    // EDHREC cluster 556 — "Pay X {E}": X is chosen first, up to the energy you have.
    if (energyXAtom(ability) && chosen.energyX == null) {
      setXLifeChoice({ mode: 'energy', card, ability, chosen, needIndex, maxLife: playerCountersOf(state, 'player').energy || 0 });
      return;
    }

    // Sorcery-speed abilities (equip, loyalty, "only as a sorcery")
    if (!sandboxMode && ability.timing === 'sorcery') {
      const timing = canActivateSorcerySpeed(state, 'player');
      if (!timing.ok) {
        notifyRule(`${card.name}'s ability is sorcery-speed — ${timing.reason.replace(/^You can only do that/, 'use it only')}`);
        return;
      }
    }

    // EDHREC cluster 528 — Kozilek, the Great Distortion: the target spell
    // is chosen first (CR 602.2b), among those whose mana value a card in
    // hand matches; the click comes back here with the discard bound to that
    // mana value (bindDiscardX), so the cost pick offers only those cards.
    if (discardBoundX(ability) && !targetCardId) {
      const spec = triggerTargetSpec(ability, card);
      if (!spec || !zoneTargetCandidates(state, spec, 'player').length) {
        notifyRule(`"${card.name}": no spell on the stack has the mana value of a card in your hand.`);
        return;
      }
      setZoneTargetChoice({ card, ability, spec, chosen, discardX: true });
      return;
    }

    // Mana: solved with the same engine casting uses; unsolvable costs fall
    // back to the manual payment modal rather than silently failing.
    // EDHREC — with the board and the side, Channel's legendary discount applies.
    // EDHREC cluster 359 — a cost that reads its target (Dragonfire Blade's
    // equip, {1} less per colour of the creature): the target is asked first,
    // below, and the cost read once it is known.
    // EDHREC cluster 540 — and an equip under a discount for one creature (Strong Back).
    const costFromTarget = ability.activationReduction?.per === 'targetColors' || (ability.keyword === 'equip' && equipCostReadsTarget(state, 'player'));
    const cost = manaCostOf(ability, state, 'player', costFromTarget && targetCardId ? findPermanent(state, targetCardId)?.card : null);
    // 0.8.4 S16 — an {X} BOUND to the target's mana value ("… target nontoken
    // artifact you control with mana value X", The Mycosynth Gardens). The
    // printed sentence allows exactly one X per target, so the target is
    // asked FIRST — before anything is solved or spent — and X is charged from
    // it when the click comes back through completeTargeting. The standing
    // X = 0 solve below would otherwise activate the ability for free with an
    // X nobody chose.
    const xFromTarget = !!cost?.x && xBoundToTargetMv(ability);
    const xFromExile = !!cost?.x && hasExileBoundX(ability);
    let xValue = xFromExile ? exileCostX(state, ability, card, 'player', chosen) : cost?.x>0 ? manualPayment?.xValue??null : null;
    if (loyaltyXAtom(ability)) xValue = chosen.loyaltyX;
    if (energyXAtom(ability)) xValue = chosen.energyX;
    if (discardBoundX(ability) && targetCardId) xValue = ability.costs.find(c => c.kind === 'discard' && c.manaValueX)?.mvExact ?? null;
    if(cost?.x>0 && !xFromTarget && !xFromExile && xValue===null){
      setManaPayment({card,cost,ability,chosen,needIndex});return;
    }
    if (costFromTarget && !targetCardId) {
      const spec = triggerTargetSpec(ability, card);
      const legal = spec ? legalTargetsForSpec(state, spec, card, 'player') : [];
      if (legal.length === 0) {
        notifyRule(`"${card.name}": there is no legal target for that ability.`);
        return;
      }
      setTargeting({ card, ability, abilityActivation: { payment: null, cost, chosen, xFromTarget: true }, spec });
      toast(`${card.name}: choose a target — ${spec.hint} (${ability.activationReduction?.per === 'targetColors' ? 'it costs less for each of its colors' : 'its cost depends on the creature'}).`, 'info', { tag: 'targeting' });
      return;
    }
    if (xFromTarget) {
      if (!targetCardId) {
        const spec = triggerTargetSpec(ability);
        // EDHREC cluster 533 — a card in a graveyard (Lazotep Quarry) is
        // picked from the zone picker, and comes back here as the Kozilek
        // spell does.
        if (spec?.zone === 'graveyard') {
          if (!zoneTargetCandidates(state, spec, 'player').length) { notifyRule(`"${card.name}": there is no legal target for that ability.`); return; }
          setZoneTargetChoice({ card, ability, spec, chosen, xFromTarget: true });
          return;
        }
        const legal = spec ? legalTargetsForSpec(state, spec, card, 'player') : [];
        if (legal.length === 0) {
          notifyRule(`"${card.name}": there is no legal target for that ability.`);
          return;
        }
        setTargeting({ card, ability, abilityActivation: { payment: null, cost, chosen, xFromTarget: true }, spec });
        toast(`${card.name}: choose a target — ${spec.hint} (X will be its mana value).`, 'info', { tag: 'targeting' });
        return;
      }
      const bound = xBoundTargetCard(state, ability, targetCardId);
      xValue = Math.max(0, Number(bound?.cmc) || 0);
    }
    // Recompute after the graveyard choice: the earlier plan was for X=0.
    const usableManualPayment = (xFromExile || xFromTarget) && manualPayment?.xValue !== xValue ? null : manualPayment;
    if (cost?.phyrexian?.length && !usableManualPayment && !sandboxMode) {
      const paymentCost = xFromTarget || xFromExile
        ? { ...cost, generic: cost.generic + cost.x * (xValue ?? 0), x: 0 } : cost;
      setManaPayment({ card, cost: paymentCost, ability, chosen, needIndex, targetCardId,
        ...(xFromTarget || xFromExile ? { boundXValue: xValue } : {}) });
      return;
    }
    // EDHREC cluster 217 — a waterbend the mana alone cannot pay asks which
    // artifacts and creatures help, rather than tapping attackers unasked.
    if (cost?.waterbend && !usableManualPayment && !sandboxMode &&
        !solveManaPayment(cost, state.playerManaPool, manaSourcesFor(state.playerBattlefield, ability, card), xValue ?? 0,
          { ...playerSolveCtx(state, null, card, null, ability), skipImprovise: true }).ok) {
      setManaPayment({ card, cost, ability, chosen, needIndex, targetCardId });
      return;
    }
    let payment = usableManualPayment;
    if (cost && !sandboxMode && !payment) {
      // A permanent that taps as part of the cost can't also be tapped for mana
      payment = solveManaPayment(cost, state.playerManaPool,
        manaSourcesFor(state.playerBattlefield, ability, card), xValue ?? 0, playerSolveCtx(state,null,card,null,ability));
    }

    if (!sandboxMode) {
      const check = validateCosts(ability, card, state, 'player', { energyX: chosen.energyX ?? null,
        manaSolvable: !cost || !!payment?.ok,
        manaReason: payment?.reason
      });
      if (!check.ok) {
        // An unaffordable mana cost is worth a manual attempt (pre-floated
        // mana, X choices); anything else is a hard stop.
        if (cost && !payment?.ok) {
          // 0.8.4 S16 — a bound X is not the player's to choose, so the modal's
          // X input would be a lie here; say what X is and stop.
          if (xFromTarget || (xFromExile && xValue !== null)) {
            notifyRule(`"${card.name}": X is that target's mana value (${xValue}) — ${payment?.reason || 'not enough mana'}.`);
            return;
          }
          setManaPayment({ card, cost, isKicked: false, isCommander: false, reasonHint: payment?.reason, ability, chosen, needIndex });
          return;
        }
        notifyRule(check.reason);
        return;
      }
    }

    // Costs that need the player to pick cards, one modal at a time.
    const needs = costNeeds(ability, card);
    if (needIndex < needs.length) {
      const need = needs[needIndex];
      // EDHREC cluster 545 — a permanent the mana payment sacrifices (a
      // Treasure) is gone before craft's materials are exiled: it is not offered as one.
      const spent = need.atom.kind === 'craft' ? (payment?.tapPlan || []).filter(tap => tap.sacrifice).map(tap => tap.instanceId) : [];
      setAbilityCostChoice({
        card, ability, need, needIndex, chosen, payment, targetCardId,
        candidates: candidatesFor(state, 'player', need.atom, card).filter(c => !spent.includes(c.instanceId))
      });
      return;
    }
    if (xFromExile && xValue === null) {
      notifyRule(`"${card.name}": choose an artifact from your graveyard to set X.`);
      return;
    }

    // 0.6.3 H6 — an activated ability that TARGETS asks for its target here,
    // where a spell asks for one: when the ability goes on the stack, before a
    // cost is paid (CR 601.2c via 602.2b). Nothing above this line has spent
    // anything — the mana `payment` is a plan and the cost modals only record
    // choices — so Esc backs out clean. Until this existed the ability went
    // straight to the stack with targetCardId: null and either did nothing or,
    // worse, aimed at its own source.
    // 0.8.5 S19 — an ability naming two targets with DIFFERENT specs (Oko's
    // −5) opens the sequenced session: each spec must have a legal target
    // BEFORE anything is charged (CR 601.2c), then the clicks come one spec
    // at a time through completeTargeting, the toast naming which.
    const seqSpecs = sequencedTargetSpecs(ability);
    if (seqSpecs && !targetCardId) {
      if(seqSpecs.every(spec=>spec.zone==='players')){
        if(zoneTargetCandidates(state,seqSpecs[0],'player').length<seqSpecs.length){notifyRule('This ability needs two different legal player targets.');return;}
        setZoneTargetChoice({card,ability,spec:seqSpecs[0],seqSpecs,seqIds:[],payment,cost,chosen,xValue});return;
      }
      const short = seqSpecs.find(spec => legalSequencedTargets(state, spec, card, 'player').length === 0);
      if (short) {
        notifyRule(`"${card.name}": there is no legal target for that ability — it needs ${short.label}.`);
        return;
      }
      setTargeting({ card, ability, abilityActivation: { payment, cost, chosen, xValue }, spec: seqSpecs[0], seq: { specs: seqSpecs, collected: [] } });
      toast(`${card.name}: choose a target — ${seqSpecs[0].label} (1/${seqSpecs.length}).`, 'info', { tag: 'targeting' });
      return;
    }

    // EDHREC — with the SOURCE, so "another target creature" (Brash Taunter's
    // fight) never offers or accepts the source itself.
    const abilitySpec = triggerTargetSpec(ability, card);
    if(abilitySpec?.zone==='damageTargets'&&!targetCardId){
      const spec={...abilitySpec,sourceCard:card};
      if(!zoneTargetCandidates(state,spec,'player').length){notifyRule('There is no legal damage target.');return;}
      setZoneTargetChoice({card,ability,spec,payment,cost,chosen,xValue});return;
    }
    if (abilitySpec?.min===0 && !targetCardId) {
      setZoneTargetChoice({card,ability,spec:{...abilitySpec,sourceCard:card},payment,cost,chosen,xValue});return;
    }
    // EDHREC cluster 512 — Secret Tunnel's two creatures that share a creature
    // type, picked one at a time: the second is offered only beside the first.
    if (abilitySpec?.sharedCreatureType && !targetCardId) {
      const steps=sharedTypeTargetSteps({...abilitySpec,sourceCard:card});
      if(!zoneTargetCandidates(state,steps[0],'player').length){notifyRule(`"${card.name}": there is no legal target for that ability — it needs ${abilitySpec.hint}.`);return;}
      setZoneTargetChoice({card,ability,spec:steps[0],seqSpecs:steps,seqIds:[],payment,cost,chosen,xValue});return;
    }
    // EDHREC cluster 108 — an ability that takes SEVERAL targets of one spec
    // ("one or two target creatures you control", The Earth Crystal): the
    // zone-target choice collects them; the activation carries the list.
    if (abilitySpec?.max > 1 && !targetCardId) {
      const spec={...abilitySpec,sourceCard:card};
      if(zoneTargetCandidates(state,spec,'player').length<(abilitySpec.min??1)){notifyRule(`"${card.name}": there is no legal target for that ability.`);return;}
      setZoneTargetChoice({card,ability,spec,payment,cost,chosen,xValue});return;
    }
    if (abilitySpec && !targetCardId) {
      // CR 601.2c: an ability with no legal target cannot be activated at all,
      // so refuse BEFORE charging anything rather than after.
      const legal = abilitySpec.zone==='stack'?zoneTargetCandidates(state,abilitySpec,'player'):legalTargetsForSpec(state, abilitySpec, card, 'player');
      if (legal.length === 0) {
        if (!abilitySpec.optional) {
          notifyRule(`"${card.name}": there is no legal target for that ability.`);
          return;
        }
      } else {
        if(['graveyard','players','stack'].includes(abilitySpec.zone)){setZoneTargetChoice({card,ability,spec:abilitySpec,payment,cost,chosen,xValue});return;}
        setTargeting({ card, ability, abilityActivation: { payment, cost, chosen, xValue }, spec: abilitySpec });
        toast(`${card.name}: choose a target — ${abilitySpec.hint}.`, 'info', { tag: 'targeting' });
        return;
      }
    }

    finalizeAbilityActivation(card, ability, { payment, cost, chosen, targetCardId, xValue });
  };

  const zoneTargetPrompt = (s=gameState) => {
    if(zoneTargetChoice)return {...zoneTargetChoice,candidates:zoneTargetCandidates(s,zoneTargetChoice.spec,'player')};
    const req=s?.pendingZoneTarget;
    if(!req||req.controller!=='player')return null;
    const item=s.stack.find(i=>i.instanceId===req.stackItemId);
    if(!item)return null;
    // EDHREC cluster 413 — or a divided-damage spell's announced session.
    const spec=announcedItemSpec(item);
    return {stackItemId:item.instanceId,card:item.card.originalCard||item.card,spec,candidates:zoneTargetCandidates(s,spec,'player')};
  };
  // EDHREC cluster 276 — a per-opponent session asks one target per seat
  // (CostChoiceModal's `groupBy`), as many as the seats that have one.
  const zoneTargetNeed = prompt => {
    const seats = prompt.spec.perOpponent ? new Set(prompt.candidates.map(c => c.owner)).size : null;
    // EDHREC cluster 343 — "any number of target players" offers the players at the table.
    // EDHREC cluster 540 — and "any number of target … cards" (Mantle of the Ancients) offers as many as there are.
    const most = prompt.spec.zone === 'players' || prompt.spec.max === Number.MAX_SAFE_INTEGER ? Math.min(prompt.spec.max ?? 1, prompt.candidates.length) : prompt.spec.max ?? 1;
    // EDHREC cluster 529 — any number of targets under a total mana value cap (Ancient Brass Dragon).
    if (Number.isFinite(prompt.spec.totalManaValueMax)) return {atom:{kind:'target'},count:prompt.candidates.length,min:0,totalManaValueMax:prompt.spec.totalManaValueMax};
    return {atom:{kind:prompt.spec.zone==='modes'?'mode':'target'},count:seats ?? most,
      min:prompt.spec.eachRequired ? seats : prompt.spec.min ?? 1,...(seats !== null ? {groupBy:'owner'} : {})};
  };
  const handleZoneTargetChosen = ids => {
    const choice=zoneTargetPrompt(gameStateRef.current),id=ids[0];if(!choice)return;
    if(choice.stackItemId){setGameState(prev=>chooseZoneTriggerTarget(prev,ids));return;}
    if (choice.groupIndex != null) {
      if (ids.length>1 || (ids.length && !zoneTargetLegal(gameStateRef.current,choice.spec,'player',id))) return;
      const targetGroups=[...choice.targetGroups,...(ids.length?[{group:choice.groupIndex,targetId:id}]:[])];
      const specs=groupedTargetSpecs(choice.card), groupIndex=choice.groupIndex+1;
      // EDHREC cluster 109 — distinct groups (Life from the Loam) offer a card once.
      if (groupIndex<specs.length) setZoneTargetChoice({...choice,groupIndex,spec:{...specs[groupIndex],...(specs[groupIndex].distinct?{excludeIds:targetGroups.map(g=>g.targetId)}:{})},targetGroups});
      else {
        setZoneTargetChoice(null);
        executeCastSpell({...choice.card,targetGroups},choice.isKicked,null,choice.addlChoice,{isOverloaded:choice.isOverloaded,skipOverload:choice.skipOverload});
      }
      return;
    }
    if(ids.length>(choice.spec.max??1) || ids.length<(choice.spec.min??1) ||
        !ids.every(id=>zoneTargetLegal(gameStateRef.current,choice.spec,'player',id)))return;
    // EDHREC cluster 109 — the graveyard X session (Agadeem's Awakening): the
    // picks must be distinct in mana value when the spec says so; the cast
    // completes with them as its targets.
    // EDHREC cluster 277 — the any-target X session completes the paid cast.
    if(choice.fixedXSession){
      setZoneTargetChoice(null);
      castWithPayment({...choice.card,multiTargets:ids},choice.fixedXSession.pendingCast);
      return;
    }
    // EDHREC cluster 321 — the any-target fixed session continues to the payment.
    if(choice.fixedSession){
      const {isKicked,addlChoice,isOverloaded,skipOverload}=choice.fixedSession;
      setZoneTargetChoice(null);
      executeCastSpell({...choice.card,multiTargets:ids},isKicked,null,addlChoice,{isOverloaded,skipOverload});
      return;
    }
    if(choice.variableSession){
      if(!graveyardVariableSelection(gameStateRef.current,choice.card,'player',ids,choice.variableSession.xValue)){notifyRule('Choose creature cards with different mana values, each X or less.');return;}
      setZoneTargetChoice(null);
      castWithPayment({...choice.card,multiTargets:ids},choice.variableSession.pendingCast);
      return;
    }
    // EDHREC cluster 511 — Soul's Fire's second target ends the sequenced cast session.
    if(choice.seqCast){
      setZoneTargetChoice(null);
      executeCastSpell({...choice.card,multiTargets:[...choice.seqCast.collected,id]},choice.seqCast.isKicked,null,choice.seqCast.addlChoice);
      return;
    }
    if(choice.seqSpecs){
      const seqIds=[...choice.seqIds,id];
      if(seqIds.length<choice.seqSpecs.length){
        setZoneTargetChoice({...choice,seqIds,spec:{...choice.seqSpecs[seqIds.length],excludeIds:seqIds}});return;
      }
      setZoneTargetChoice(null);finalizeAbilityActivation(choice.card,choice.ability,{...choice,targetCardIds:seqIds});return;
    }
    setZoneTargetChoice(null);
    if(choice.modalSession){advanceModalTargeting(choice.modalSession,ids);return;}
    // EDHREC cluster 528 — Kozilek's spell, then the discard of its mana value.
    if(choice.discardX){const item=(gameStateRef.current?.stack||[]).find(i=>i.instanceId===id);
      if(item)beginAbilityActivation(choice.card,bindDiscardX(choice.ability,spellManaValue(item.card)),choice.chosen||{},0,null,id);return;}
    // EDHREC cluster 533 — Lazotep Quarry's card, then the {X} it sets.
    if(choice.xFromTarget){beginAbilityActivation(choice.card,choice.ability,choice.chosen||{},0,null,id);return;}
    if(choice.ability)finalizeAbilityActivation(choice.card,choice.ability,{...choice,targetCardId:id,...(choice.spec.max>1?{targetCardIds:ids}:{})});
    else executeCastSpell(choice.card,choice.isKicked,id,choice.addlChoice,{isOverloaded:choice.isOverloaded,skipOverload:choice.skipOverload});
  };

  const handleAbilityCostChosen = (picked) => {
    const { card, ability, needIndex, chosen, payment, targetCardId } = abilityCostChoice;
    setAbilityCostChoice(null);
    beginAbilityActivation(card, ability, { ...chosen, [needIndex]: picked }, needIndex + 1, payment, targetCardId ?? null);
  };

  // Pay everything, then put the ability on the stack. Card-moving costs go
  // through applyMutations so a sacrificed creature fires the `dies` event and
  // state-based actions run.
  /**
   * 0.4.2 Y1c — pay a mana ability's cost and put its mana in the pool, with
   * no stack push (CR 605.3: a mana ability doesn't use the stack and can't be
   * responded to).
   *
   * Mana is conserved (architecture rule 6a): the cost is charged through the
   * one applier so a sacrifice fires `dies`, and the production goes in as a
   * single ADD_MANA. Nothing here ever reaches `solveManaPayment` — the whole
   * point of the orphan set is that the solver must not spend these on its own.
   */
  const finalizeManaAbility = (card, ability, { payment = null, cost = null, chosen = {}, mana, restriction, allocation = false }) => {
    recordHistory();
    setGameState(prev => {
      if (!activationAbilityExists(card,ability,computeStatics(prev),prev)) return {...prev,logHistory:[...prev.logHistory,'[Rules] That permanent no longer has the selected ability.']};
      const namedLock = namedActivationLockError(card, computeStatics(prev), ability);
      if (namedLock) return { ...prev, logHistory: [...prev.logHistory, `[Rules] ${namedLock}`] };
      let updated = { ...prev };
      const logs = [...prev.logHistory];

      // A mana component in the cost (e.g. "{2}, Sacrifice…") spends exactly
      // as it does for any other ability.
      if (payment?.ok) {
        updated.playerBattlefield = applyManaTapPlan(prev.playerBattlefield, payment.tapPlan);
        const newPool = payManaPool(prev.playerManaPool, payment);
        updated.playerManaPool = newPool;
        if ((payment.tapPlan || []).length > 0) {
          logs.push(`[Mana] PLAYER taps ${payment.tapPlan.map(t => `"${t.name}"`).join(', ')} to pay ${cost ? formatManaCost(cost) : ''}.`);
        }
        updated = applyTapPlanSacrifices({ ...updated, logHistory: [] }, payment.tapPlan, 'player', { tokensData, lifePaid: payment.lifePaid, deferTappedTriggers:true });
        logs.push(...updated.logHistory);
        updated.logHistory = prev.logHistory;
      }

      const paid = payNonManaCosts({ ...updated, logHistory: logs }, ability, card, 'player', chosen);
      updated = paid.state;
      paid.logs.forEach(l => logs.push(l));
      logs.push(`[Mana ability] PLAYER activates "${card.name}" — ${describeCost(ability) || 'no cost'}.`);
      updated.logHistory = logs;

      // Cost mutations (the sacrifice) and the production together, through
      // the one applier. NO `resolvingCard` — nothing is resolving; this is a
      // cost being paid, and passing it would drop the source in the graveyard
      // exactly as it did in Y1b.
      const result = applyMutations(
        updated,
        [...paid.mutations, ...(!allocation?[{ type: 'ADD_MANA', controller: 'player', mana, ...(ability.effects?.some(e => e.spellHaste) ? { spellHaste: true } : {}), ...(restriction?{restriction}:{}),
          ...(manaAbilityRider(ability, card) ? { spentRider: manaAbilityRider(ability, card), riderSource: card.name } : {}) }]:[]),
          ...manaAbilityRiderMutations(ability,card,'player',updated)],
        'player',
        { tokensData }
      );
      return allocation?requestAllocatedMana(result,card,ability,'player'):result;
    });
  };

  const finalizeAbilityActivation = (card, ability, { payment = null, cost = null, chosen = {}, manaColor = null, targetCardId = null, targetCardIds = null, xValue = null } = {}) => {
    const namedLock = namedActivationLockError(card, computeStatics(gameStateRef.current || gameState), ability);
    if (namedLock) { notifyRule(namedLock); return; }
    if(ability.keyword==='equip'){
      const reason=equipActivationError(gameStateRef.current,card,'player',targetCardId,{ignoreTiming:sandboxMode,ability});
      if(reason){notifyRule(reason);return;}
    }
    if(ability.keyword==='fortify'){
      const reason=fortifyActivationError(gameStateRef.current,card,'player',targetCardId,{ignoreTiming:sandboxMode,ability});
      if(reason){notifyRule(reason);return;}
    }
    const playerSpecs=sequencedTargetSpecs(ability);
    if(playerSpecs?.every(spec=>spec.zone==='players') && (!Array.isArray(targetCardIds) || targetCardIds.length!==playerSpecs.length ||
      new Set(targetCardIds).size!==targetCardIds.length || !targetCardIds.every((id,i)=>zoneTargetLegal(gameStateRef.current,playerSpecs[i],'player',id)))){
      notifyRule('Choose two different legal player targets.');return;
    }
    const optionalSpec=triggerTargetSpec(ability);
    if(['damageTargets','stack'].includes(optionalSpec?.zone)&&!zoneTargetLegal(gameStateRef.current,{...optionalSpec,sourceCard:card},'player',targetCardId)){
      notifyRule('Choose a legal target.');return;
    }
    if(optionalSpec?.sharedCreatureType&&(!Array.isArray(targetCardIds)||targetCardIds.length!==optionalSpec.max||new Set(targetCardIds).size!==targetCardIds.length||
      !targetCardIds.every(id=>zoneTargetLegal(gameStateRef.current,{...optionalSpec,sourceCard:card},'player',id))||!shareCreatureType(gameStateRef.current,targetCardIds))){
      notifyRule(`Choose ${optionalSpec.hint}.`);return;
    }
    if (optionalSpec?.min===0 && targetCardId && !zoneTargetLegal(gameStateRef.current,{...optionalSpec,sourceCard:card},'player',targetCardId)) {
      notifyRule('The selected creature is no longer a legal target.');return;
    }
    if (!sandboxMode) {
      const live = gameStateRef.current;
      const source = activationSource(live, 'player', card.instanceId)?.card || card;
      const check = validateCosts(ability, source, live, 'player');
      if (!check.ok) { notifyRule(check.reason); return; }
    }
    if (ability.activationZone === 'graveyard' && !(gameStateRef.current?.playerGraveyard || [])
      .some(c => c.instanceId === card.instanceId)) {
      notifyRule('The card is no longer in your graveyard.');
      return;
    }
    const zoneSpec=graveyardTargetSpec(ability)||playerMillTargetSpec(ability)||drawAfterTargetSpec(ability);
    if(zoneSpec&&!zoneTargetLegal(gameStateRef.current,zoneSpec,'player',targetCardId)){notifyRule('Choose a legal target.');return;}
    if (!validExileCostChoices(gameStateRef.current, ability, card, 'player', chosen)) {
      notifyRule(ability.keyword === 'craft' ? 'The chosen materials no longer pay the craft.' : 'The chosen graveyard card is no longer available.');
      return;
    }
    // 0.4.2 Y1c — a mana ability uses no stack and resolves immediately
    // (CR 605.3). "Add one mana of any color" needs the colour picked before
    // anything is paid: guessing it would be a confident wrong answer, and
    // charging a sacrifice and THEN discovering we cannot read the production
    // would be worse.
    if (ability.kind === 'mana') {
      const productionContext={source:card,state:gameStateRef.current || gameState,side:'player'};
      const produced = manaAbilityProduction(ability,productionContext);
      if (!produced) {
        notifyRule(`"${card.name}": this engine can't read how much mana that makes.`);
        return;
      }
      if(produced.allocation){finalizeManaAbility(card,ability,{payment,cost,chosen,allocation:true});return;}
      if (produced.anyColor && !manaColor) {
        setManaColorChoice({ card, ability, payment, cost, chosen, options: manaAbilityChoices(ability,productionContext) });
        return;
      }
      const selected = produced.anyColor ? manaAbilityChoices(ability,productionContext).find(c => c.key === manaColor) : produced;
      const mana = selected?.mana;
      if (!mana) { notifyRule('Choose a legal mana combination for this ability.'); return; }
      finalizeManaAbility(card, ability, { payment, cost, chosen, mana, restriction:selected.restriction });
      return;
    }
    recordHistory();

    setGameState(prev => {
      if (!activationAbilityExists(card,ability,computeStatics(prev),prev)) return {...prev,logHistory:[...prev.logHistory,'[Rules] That permanent no longer has the selected ability.']};
      const namedLock = namedActivationLockError(card, computeStatics(prev), ability);
      if (namedLock) return { ...prev, logHistory: [...prev.logHistory, `[Rules] ${namedLock}`] };
      let updated = { ...prev };
      const logs = [...prev.logHistory];

      // Mana, mirroring castWithPayment's spend
      if (payment?.ok) {
        updated.playerBattlefield = applyManaTapPlan(prev.playerBattlefield, payment.tapPlan);
        const newPool = payManaPool(prev.playerManaPool, payment);
        updated.playerManaPool = newPool;
        if ((payment.tapPlan || []).length > 0) {
          logs.push(`[Mana] PLAYER taps ${payment.tapPlan.map(t => `"${t.name}"`).join(', ')} to pay ${cost ? formatManaCost(cost) : ''}${cost?.x && xValue !== null ? ` (X=${xValue})` : ''}.`);
        }
        updated = applyTapPlanSacrifices({ ...updated, logHistory: [] }, payment.tapPlan, 'player', { tokensData, lifePaid: payment.lifePaid, deferTappedTriggers:true });
        logs.push(...updated.logHistory);
        updated.logHistory = prev.logHistory;
      }

      // Non-mana costs
      const paid = payNonManaCosts({ ...updated, logHistory: logs }, ability, card, 'player', chosen);
      updated = paid.state;
      paid.logs.forEach(l => logs.push(l));

      // Spend the walker's once-per-turn activation
      if (ability.kind === 'loyalty') {
        updated.playerBattlefield = (updated.playerBattlefield || []).map(c =>
          c.instanceId === card.instanceId ? markLoyaltyActivated(c) : c);
        // EDHREC cluster 284 — and the seat's count for the turn (The Chain Veil).
        updated = recordLoyaltyActivation(updated, 'player');
      }

      let abilityStackItem = {
        instanceId: generateInstanceId('ability'),
        card: {
          name: `${card.name} Ability`,
          typeLine: 'Activated Ability',
          manaCost: '',
          cmc: 0,
          // The chosen clause's effect, not the whole card — this is what the
          // enactor reads when the effect wasn't parsed.
          rulesText: ability.effectText || ability.raw || card.rulesText || `Activated ability of ${card.name}.`,
          instanceId: `${card.instanceId}_ability_${ability.id}`,
          isAbility: true,
          originalCard: card,
          ability
        },
        controller: 'player',
        // 0.6.4 J3b — what the cost consumed, for an effect sized by the
        // payment rather than by the board (Bosh, Iron Golem). Recorded at the
        // only moment it is knowable; by resolution the artifact is a graveyard
        // card and no scan can find it.
        costPaid: paid.paid,
        ...(ability.keyword==='equip'||ability.keyword==='fortify'?{equipTargetEnteredAt:findPermanent(prev,targetCardId)?.card.enteredAt??null}:{}),
          // EDHREC cluster 512 — and Secret Tunnel's pair, each followed by its entry.
          ...(ability.effects?.some(e=>e.kind==='moveCounter'||e.sharedCreatureType) && Array.isArray(targetCardIds)
            ? {fixedTargetRefs:targetCardIds.map(cardId=>({cardId,enteredAt:findPermanent(prev,cardId)?.card.enteredAt??null}))}:{}),
        ...(ability.effects?.some(e=>['targetGrant','targetTypeGrant','targetAnimation','combatShield','fight'].includes(e.kind)) && targetCardId
          ? {targetEnteredAt:findPermanent(prev,targetCardId)?.card.enteredAt??null} : {}),
        // 0.6.3 H6 — chosen at activation, above, and read back by the compiled
        // ability rung (resolution.js) and by allTargetsInvalid's fizzle check.
        targetCardId,
        ...(optionalSpec?.zone==='damageTargets'?{announcedDamageTarget:true}:{}),
        // 0.8.5 S19 — every target of a sequenced session, in spec order.
        ...(Array.isArray(targetCardIds) && targetCardIds.length > 0 ? { targetCardIds } : {}),
        // 0.8.4 S16 — the X charged, where the activation recorded one (The
        // Mycosynth Gardens binds it to the target's mana value); the compiled
        // ability rung hands it to the emitter.
        ...(xValue !== null && xValue !== undefined ? { xValue } : {}),
        countered: false,
        isAbility: true
      };

      // 0.4.0 W3 / CR 117.3c — activating is a stack push like any other, so
      // the activator gets priority back and the pass count restarts. This
      // does not go through pushSpellToStack (an ability is not "cast"), so
      // the reset has to be explicit here.
      const remembered=rememberAbilityGraveyardTarget(updated,abilityStackItem);
      updated=remembered.state;abilityStackItem=remembered.item;
      updated = afterStackPush({ ...updated, stack: [...(updated.stack || []), abilityStackItem] }, 'player');
      logs.push(`[Ability] PLAYER activates "${card.name}" — ${describeCost(ability) || 'no cost'}: ${ability.effectText || ability.raw}`);
      updated.logHistory = logs;

      // Sacrifices/discards run through the one applier so `dies` fires and
      // state-based actions settle the board.
      //
      // 0.6.4 J3b2 — NO `resolvingCard`, for the reason the mana-ability path
      // above already states: nothing is RESOLVING here, a cost is being PAID.
      // applyMutations ends with a "resolving spell the mutations didn't move"
      // fallback, and the source permanent is neither a trigger nor an ability
      // nor moved by its own sacrifice cost — so it took the isPermanentCard
      // branch and ENTERED THE BATTLEFIELD A SECOND TIME. Measured: activating
      // Bosh, Iron Golem left two Bosh entries sharing one instanceId, logging
      // «"Bosh, Iron Golem" resolves and enters the Battlefield».
      //
      // 0.4.2 Y1b found this exact class and fixed the mana-ability sibling.
      // These two — the non-mana path here and the AI path in aiExecutor — were
      // left behind, so the rule bound one of three call sites.
      if (paid.mutations.length > 0 || ability.kind==='loyalty') {
        updated = applyMutations(updated, paid.mutations, 'player', { tokensData, deferStateBasedActions:true, deferTappedTriggers:true,
          deferTriggerAnnouncement:true });
      }
      updated=applyMutations(emitActivatedAbility(updated,abilityStackItem),[],'player',{tokensData,deferTriggerAnnouncement:true});
      updated=orderNewControllerTriggers(orderSimultaneousTriggers(updated,prev.stack),prev.stack);

      // 0.7.19 — the CYCLE event. Emitted here, after the discard-self cost has
      // been applied through the one applier, so the cycled card is already in
      // the graveyard when its own trigger reads it — which is what the
      // 'subject' catalog row expects and what CR says happened.
      //
      // ONE emission point serves both entry paths, because the direct click
      // and the ManaPaymentModal resume both re-enter through this function.
      // Fractured Sanity's mill applies inline; Decree of Savagery's targeted
      // trigger cannot emit without a target, so it stacks a wrapper and the
      // existing stacked-trigger target request asks for the creature.
      if (ability.keyword === 'cycling' || ability.keyword === 'landcycling') {
        updated = emitEvent(updated, {
          type: 'cycle', controller: 'player', subject: card
        }, { tokensData }).state;
      }
      return observeTargetEvents(updated);
    });
  };

  // Thin binding over the pure engine (kept so existing call sites don't churn)
  const applyEnactorMutations = (currentState, mutations, controller, resolvingCard) =>
    applyMutations(currentState, mutations, controller, { tokensData, resolvingCard });

  // After any resolution: hand control back to a suspended AI action queue
  // once the stack is clear and no modal is gathering input.
  //
  // Reads isAiExecutingRef, NOT the isAiExecuting state value. This runs
  // inside a setGameState updater, called from an async resolution — the
  // closure's copy of the state is from an older render and is routinely
  // false while the queue is genuinely suspended. When that happened the
  // queue was stranded with isAiExecuting stuck true, so the AI's turn never
  // ended and the board sat on "AI Deciding…" forever. Every other async
  // reader in this file uses the ref for exactly this reason.
  //
  // Wave-5 fix pass (problem 1) — no longer the ONLY wake-up in the file, and
  // it schedules through the same single slot every other arming site uses
  // (`armQueueResume`), so a resolution and a run's exit racing in the same
  // beat produce ONE resume. This is also a functional update's body and
  // React may double-invoke it, which used to mean two timers and two runs
  // over the same entries; the slot makes it idempotent.
  const resumeAiQueueIfIdle = (nextState) => {
    if (!nextState.isSearchingLibrary && !nextState.isBrainstorming &&
        !pendingDecisionOf(nextState) &&
        (nextState.stack || []).length === 0 && isAiExecutingRef.current) {
      if (aiActionQueueRef.current?.length > 0) {
        armQueueResume();
      } else {
        setIsAiExecuting(false);
        cancelQueueResume();
      }
    }
    return nextState;
  };

  const openResolutionRequest = (initialRequest, {
    itemToResolve, card, splicePending = null, probeState = null,
    fromPendingSplice = false, skipTargeting = false
  }) => {
    const resolvedItem = itemToResolve || {};
    itemToResolve = resolvedItem;
    const stillValid = (st) => fromPendingSplice
      ? st?.pendingSplice?.request === initialRequest
      : (st?.stack || []).some(s => s.instanceId === itemToResolve.instanceId);
    const prepareState = (prev) => {
      if (fromPendingSplice) {
        return { start: { ...prev, pendingSplice: splicePending }, activeReq: initialRequest, activeSplicePending: splicePending };
      }
      const liveProbe = probeState
        ? resolveScriptedItem(prev, (prev.stack || []).find(i => i.instanceId === itemToResolve.instanceId), { tokensData, skipTargeting })
        : null;
      return {
        start: liveProbe?.state || probeState || prev,
        activeReq: liveProbe?.requests?.[0] || initialRequest,
        activeSplicePending: liveProbe?.splicePending || splicePending
      };
    };

    if (initialRequest.type === 'modal') {
      // EDHREC cluster 135 — the choice is opened here rather than inside
      // the state updater below: a state updater must stay free of side
      // effects (React may run one more than once).
      const live = gameStateRef.current;
      if (!stillValid(live)) return;
      const liveStack = ((probeState?.stack || live?.stack) || []).filter(s => s.instanceId !== itemToResolve.instanceId);
      setModalChoice({
        card, item: itemToResolve, newStack: liveStack,
        modes: initialRequest.modes, min: initialRequest.min, max: initialRequest.max,
        // EDHREC cluster 530 — a budget of modes, asked as it resolves
        // only when the spell reached the stack without them.
        ...(initialRequest.budget ? { budget: initialRequest.budget } : {}),
        // 0.6.2 G4 — a modal ABILITY answers back onto the STACK ITEM and
        // re-resolves, because a chosen mode may still need a target and
        // the ask-flow owns that question. A modal SPELL applies straight
        // away, as it always has: its targets were chosen at cast time.
        forAbility: !!initialRequest.forAbility,
        sourceCardName: initialRequest.sourceCardName || card.name,
        deferSpellDisposal: !!splicePending
      });
      setGameState(prev => {
        if (!stillValid(prev)) return prev;
        const { start, activeReq, activeSplicePending } = prepareState(prev);
        // 0.7.19 — a rung that has already produced a RANDOM result stamps
        // it on the retained item and logs it here, before the question is
        // asked. Reckless Endeavor rolls two dice and then asks which one
        // to use: re-deriving on re-entry would show the player one pair of
        // numbers and resolve a different pair, and a result they never saw
        // logged is indistinguishable from the engine choosing for them.
        // Both fields are absent on every request written before this
        // release, so every existing modal takes the untouched path.
        if (activeReq.forAbility && (activeReq.stampOnItem || (activeReq.logs || []).length > 0)) {
          return {
            ...start,
            ...(activeSplicePending ? { pendingSplice: activeSplicePending } : {}),
            stack: (start.stack || []).map(s => s.instanceId === itemToResolve?.instanceId
              ? { ...s, ...(activeReq.stampOnItem || {}) } : s),
            logHistory: [...start.logHistory, ...(activeReq.logs || [])]
          };
        }
        return activeSplicePending || fromPendingSplice || probeState
          ? { ...start, ...(activeSplicePending ? { pendingSplice: activeSplicePending } : {}) }
          : prev;
      });
      return;
    }
    // 0.6.0 E8b — the opponent's keep-sacrifice choice aimed at the
    // PLAYER. Pops the stack and leaves the request on GAME state, so
    // the step funnel holds the turn and a save resumes into it.
    if (initialRequest.type === 'keepSacrifice') {
      setGameState(prev => {
        if (!stillValid(prev)) return prev;
        const { start, activeReq, activeSplicePending } = prepareState(prev);
        const deferDisposal = !!activeSplicePending;
        const popped = { ...start, stack: (start.stack || []).filter(s => s.instanceId !== itemToResolve?.instanceId) };
        // 0.6.7 M2 — the shared pool answer, and the filter travels: it is
        // not always `creature`.
        const ksFilter = activeReq.filter || 'creature';
        const pool = sacrificePool(popped.playerBattlefield, ksFilter, { nontoken: !!activeReq.nontoken, exceptId: activeReq.exceptId || null, staticsMap:computeStatics(popped), greatest: activeReq.greatest, state: popped });
        const keepResolvingCard = !deferDisposal ? activeReq.payload?.resolvingCard : null;
        return {
          ...popped,
          ...(activeSplicePending ? { pendingSplice: activeSplicePending } : {}),
          pendingKeepSacrifice: {
            sourceCardName: activeReq.sourceCardName,
            filter: ksFilter,
            // EDHREC — the nontoken pool (Accursed Marauder) and the parked
            // SPELL to file (Blasphemous Edict) travel with the request.
            ...(activeReq.nontoken ? { nontoken: true } : {}),
            // EDHREC cluster 316 — the riders the asked seat receives (Vraska's Fall, Ob Nixilis).
            ...(activeReq.poison > 0 ? { poison: activeReq.poison } : {}),
            ...(activeReq.lifeLoss > 0 ? { lifeLoss: activeReq.lifeLoss } : {}),
            ...((keepResolvingCard || activeReq.payload?.after?.length) ? { payload: {
              ...(keepResolvingCard ? { resolvingCard: keepResolvingCard } : {}),
              // EDHREC cluster 136 — Kefka's transform after the sacrifice.
              ...(activeReq.payload.after?.length ? { after: activeReq.payload.after } : {}) } } : {}),
            keep: Number.isFinite(activeReq.keep) ? Math.min(activeReq.keep, pool.length) : null,
            sacrifice: Number.isFinite(activeReq.sacrifice) ? Math.min(activeReq.sacrifice, pool.length) : null
          },
          logHistory: [...popped.logHistory,
            Number.isFinite(activeReq.sacrifice)
              ? `[Ability/Trigger] "${itemToResolve?.card?.name || card.name}" resolves — choose ${Math.min(activeReq.sacrifice, pool.length)} ${ksFilter}(s) to SACRIFICE.`
              : `[Ability/Trigger] "${itemToResolve?.card?.name || card.name}" resolves — choose ${Math.min(activeReq.keep, pool.length)} ${ksFilter}(s) to KEEP; the rest are sacrificed.`]
        };
      });
      return;
    }
    // 0.6.0 E8c — a pick from a revealed zone (Oildeep Gearhulk: the
    // AI's hand). Pops the stack and leaves the request on GAME state —
    // the twice-learned rule: a decision the step funnel cannot see is
    // a decision the game walks over.
    if (initialRequest.type === 'cardPick') {
      setGameState(prev => {
        if (!stillValid(prev)) return prev;
        const { start, activeReq, activeSplicePending } = prepareState(prev);
        const deferDisposal = !!activeSplicePending;
        const popped = { ...start, stack: (start.stack || []).filter(s => s.instanceId !== itemToResolve?.instanceId) };
        // 0.6.0 E9a — pre-atoms land BEFORE the question opens (the
        // pay-gate pattern): Growth Spiral's draw happens and the spell
        // reaches its graveyard, then the land pick asks.
        const base = (activeReq.preMutations && activeReq.preMutations.length > 0) || (!deferDisposal && !itemToResolve?.card?.isTrigger)
          ? applyMutations(popped, activeReq.preMutations || [], 'player',
              { tokensData, ...(!deferDisposal ? { resolvingCard: itemToResolve?.card } : {}) })
          : popped;
        // pickId is the modal's React key: each request in a chain must
        // REMOUNT CostChoiceModal, or its internal `picked` state leaks
        // from request A into request B — B becomes unselectable and
        // Confirm submits A's stale id, logged as a decline (found by
        // the E8c-2 review, reproduced clicking the real modal).
        const strip = (r, depth = 0) => r && {
          zone: r.zone, count: r.count, min: r.min ?? r.count,
          action: r.action, draw: r.draw || 0,
          tapped: !!r.tapped,
          candidateIds: r.candidateIds || null,
          filterTypes: r.filterTypes || null,
          rider: r.rider || null,
          // EDHREC cluster 59 — the put riders (haste, the end-step departure).
          riders: r.riders || null,
          // EDHREC cluster 546 — what follows a put, taken or declined (Budoka Gardener's flip).
          afterMutations: r.afterMutations || null,
          label: r.label || null,
          autoPick: r.autoPick || null,
          thenRequiresPick: !!r.thenRequiresPick,
          sourceCardName: r.sourceCardName,
          pickId: `${itemToResolve?.instanceId || 'splice'}:${activeSplicePending?.nextIndex ?? 0}:${depth}`,
          then: strip(r.then, depth + 1) || null
        };
        const req = strip(activeReq);
        return {
          ...base,
          ...(activeSplicePending ? { pendingSplice: activeSplicePending } : {}),
          pendingCardPick: req,
          logHistory: [...base.logHistory,
            `[Ability/Trigger] "${itemToResolve?.card?.name || card.name}" resolves — ${req.label || `look at the AI's hand and choose ${req.count} card(s)`}${req.min === 0 ? ' (or decline)' : ''}.`]
        };
      });
      return;
    }
    // 0.6.0 E8 — the pay-gate. The stack pops and the pre-atoms apply
    // NOW (the spell reaches its graveyard, the gain-2 lands), then the
    // question opens. A mana gate the player cannot afford auto-declines
    // with a log line — a modal whose only legal answer is "no" is noise.
    if (initialRequest.type === 'payGate') {
      setGameState(prev => {
        if (!stillValid(prev)) return prev;
        const { start, activeReq, activeSplicePending } = prepareState(prev);
        const deferDisposal = !!activeSplicePending;
        const popped = { ...start, stack: (start.stack || []).filter(s => s.instanceId !== itemToResolve?.instanceId) };
        const base = {
          ...applyMutations(popped, activeReq.preMutations || [], 'player',
            { tokensData, ...(!deferDisposal ? { resolvingCard: itemToResolve?.card } : {}) }),
          ...(activeSplicePending ? { pendingSplice: activeSplicePending } : {})
        };
        if (activeReq.manaCost) {
          // EDHREC cluster 557 — a waterbend gate counts the artifacts and creatures that can help.
          const cost = withWaterbend(parseManaCost(activeReq.manaCost), activeReq.waterbend);
          const payment = solveManaPayment(cost, base.playerManaPool, base.playerBattlefield || [], 0, playerSolveCtx(base));
          if (!payment.ok) {
            const declined = {
              ...base,
              logHistory: [...base.logHistory,
                `[Pay-gate] "${activeReq.sourceCardName}": PLAYER cannot ${activeReq.costLabel} — declined.`]
            };
            // Deck D — a gate with a DECLINE arm (the upkeep ransom's
            // sacrifice): unaffordable is declined, and declined lands.
            // EDHREC cluster 557 — the spell already reached its graveyard with the pre-atoms above.
            const resolved = activeReq.declineMutations?.length
              ? applyMutations(declined, activeReq.declineMutations, 'player', { tokensData, ...(!deferDisposal && (itemToResolve?.card?.isTrigger || itemToResolve?.card?.isAbility) ? { resolvingCard: itemToResolve.card } : {}) })
              : declined;
            return resumeAiQueueIfIdle(finishSpliceIfIdle(resolved));
          }
        }
        // EDHREC cluster 131 — a life gate the life total can't cover.
        // EDHREC cluster 310 — and an energy gate the counters can't.
        if ((activeReq.life && (Number(base.playerLife) || 0) < activeReq.life) ||
            (activeReq.energy && (playerCountersOf(base, 'player').energy || 0) < activeReq.energy)) {
          return resumeAiQueueIfIdle(finishSpliceIfIdle({ ...base, logHistory: [...base.logHistory,
            `[Pay-gate] "${activeReq.sourceCardName}": PLAYER cannot ${activeReq.costLabel} — declined.`] }));
        }
        setPayGatePrompt({
          sourceCardName: activeReq.sourceCardName,
          sourceCard: activeReq.sourceCard || null,   // 0.7.4 review
          manaCost: activeReq.manaCost, discard: activeReq.discard, life: activeReq.life || null,
          exileHand: activeReq.exileHand || null, energy: activeReq.energy || null,
          discardHand: activeReq.discardHand || null, sacrificeSelf: activeReq.sacrificeSelf || null, removeCounters: activeReq.removeCounters || null,
          costLabel: activeReq.costLabel,
          thenEffects: activeReq.thenEffects || [],
          payoffMutations: activeReq.payoffMutations || [],
          subject: activeReq.subject || null,
          declineMutations: activeReq.declineMutations || null,
          declineLabel: activeReq.declineLabel || null,
          // EDHREC cluster 557 — a waterbend gate's helpers.
          waterbend: !!activeReq.waterbend
        });
        return base;
      });
      return;
    }
    // 0.7.3 S7 — the may-gate: pre-atoms land, the yes/no opens. No
    // affordability auto-answer exists here — a may with no cost always
    // has both answers legal.
    if (initialRequest.type === 'mayGate') {
      setGameState(prev => {
        if (!stillValid(prev)) return prev;
        const { start, activeReq, activeSplicePending } = prepareState(prev);
        const deferDisposal = !!activeSplicePending;
        const popped = { ...start, stack: (start.stack || []).filter(st => st.instanceId !== itemToResolve?.instanceId) };
        const base = {
          ...applyMutations(popped, activeReq.preMutations || [], 'player',
            { tokensData, ...(!deferDisposal ? { resolvingCard: itemToResolve?.card } : {}) }),
          ...(activeSplicePending ? { pendingSplice: activeSplicePending } : {})
        };
        // Deck D — a MANDATORY pick (Incarnation Technique, Tomb Fortress):
        // no yes/no; the picker opens on the pool the pre-atoms just made,
        // and an empty pool is a line rather than an empty modal.
        // EDHREC cluster 327 — the cards this mill put in the graveyard,
        // for "milled this way" (engine/millPicks.js).
        const milledIds = activeReq.pickerAtom ? milledIdsBetween(popped, base, 'player', [itemToResolve?.card?.instanceId, activeReq.sourceCard?.instanceId].filter(Boolean)) : [];
        if (activeReq.mandatory && activeReq.pickerAtom) {
          const want = activeReq.pickerAtom.filter && activeReq.pickerAtom.filter !== 'card' ? activeReq.pickerAtom.filter : null;
          const pool = pickerPool(base, 'player', activeReq.pickerAtom, activeReq.sourceCard, milledIds);
          if (pool.length === 0) {
            return resumeAiQueueIfIdle(finishSpliceIfIdle({ ...base, logHistory: [...base.logHistory,
              `"${activeReq.sourceCardName}": nothing in PLAYER's graveyard matches ${want || 'the clause'} — nothing to return.`] }));
          }
          setReanimatePick({
            sourceCardName: activeReq.sourceCardName,
            destination: activeReq.pickerAtom.kind === 'reanimate' ? 'battlefield' : 'hand',
            filter: want, candidates: pool, tapped: activeReq.pickerAtom.kind === 'reanimate' && !!activeReq.pickerAtom.tapped,
            lifePerMv: false, gainPerMv: false, attachSource: false,
            sourceCardId: activeReq.sourceCard?.instanceId || null, controller: 'player'
          });
          return base;
        }
        setMayGatePrompt({
          sourceCardName: activeReq.sourceCardName,
          sourceCard: activeReq.sourceCard || null,
          effectText: activeReq.effectText,
          mayEffects: activeReq.mayEffects || [],
          // 0.7.7 O3 — a may whose payoff is a graveyard recursion opens
          // the picker instead of emitting. It rides here because the pool
          // it picks from must be read AFTER `base` above: Overlord of the
          // Balemurk mills four first, and those four are legal choices.
          pickerAtom: activeReq.pickerAtom || null,
          milledIds,
          subject: activeReq.subject || null,
          // EDHREC cluster 141 — the event's facts ("that many": the
          // counters Terrasymbiosis saw, the damage Cold-Eyed Selkie dealt).
          ...(activeReq.eventFacts ? { eventFacts: activeReq.eventFacts } : {}),
          ...(Number.isFinite(activeReq.amount) ? { amount: activeReq.amount } : {})
        });
        return base;
      });
      return;
    }
    // 0.6.2 G2 — look at the top N, take at most one, bottom the rest.
    // Rides the tutor picker deliberately: the same modal, handed ONLY the
    // cards that were looked at, so a player cannot be offered the 40 cards
    // under them. The completion handler puts the leftovers back.
    if (initialRequest.type === 'lookPick') {
      setGameState(prev => {
        if (!stillValid(prev)) return prev;
        const { start, activeReq: request, activeSplicePending } = prepareState(prev);
        const deferDisposal = !!activeSplicePending;
        const newStack = (start.stack || []).filter(s => s.instanceId !== itemToResolve.instanceId);
        // 0.7.19 — WHOSE library. Absent on every request written before
        // this release, and absent means the player's own, so Harald,
        // Elvish Rejuvenator, Belisarius Cawl and hideaway take the exact
        // path they took at 0.7.18. Gonti, Lord of Luxury is the first
        // request that looks at the opponent's.
        // 3A — any seat's library (the rung stamps a seat id; wave-1 1E):
        // absent still means the player's own.
        const lookOwner = asSeat(request.libraryOwner, 'player');
        const lookLibKey = zoneKey(lookOwner, 'Library');
        const looked = (start[lookLibKey] || []).slice(0, request.amount);
        if (looked.length === 0) {
          return resumeAiQueueIfIdle(finishSpliceIfIdle({
            ...start, stack: newStack,
            ...(activeSplicePending ? { pendingSplice: activeSplicePending } : {}),
            logHistory: [...start.logHistory,
              `[Trigger] "${request.sourceCardName}": ${labelFor(lookOwner)}'s library is empty — nothing to look at.`]
          }));
        }
        setLibrarySearch({
          isOpen: true,
          card,
          controller: 'player',
          mode: 'lookPick',
          lookedIds: looked.map(c => c.instanceId),
          lookedCards: looked,
          sourceCardName: `${request.sourceCardName} — top ${looked.length}`,
          subtype: '',
          fetchSubtypes: null,
          basicOnly: false,
          cardFilter: request.cardFilter || null,
          reveal:!!request.reveal,
          afterSearchEffects:request.afterSearchEffects,spellController:request.spellController,
          exileOnResolve:request.exileOnResolve,rebound:request.rebound,
          slotConfig: [{
            id: request.destination,
            label: request.destination === 'battlefield'
              ? `Onto the Battlefield${request.tapped ? ' (Tapped)' : ''}`
              : request.destination === 'exile'
                // EDHREC cluster 532 — Thief of Sanity's pick is face down, the rest to that graveyard.
                ? (request.grantPermission ? (request.restTo === 'graveyard' ? 'Exile face down (you may cast it) — the rest go to their graveyard' : 'Exile (you may cast it)') : 'Hide Away (Exile)')
                : 'To Hand',
            count: 1,
            tapped: request.tapped
          }],
          hideawayOf: request.hideawayOf || null,   // 0.7.7 W5
          // 0.7.19 — Gonti, Lord of Luxury. Both fields absent on every
          // existing request; the completion handler falls through to the
          // player's own library and an unstamped exile without them.
          lookLibraryOwner: lookOwner,
          grantPermission: request.grantPermission || null,
          ...(request.restTo ? { restTo: request.restTo } : {}),
          resolveItem: itemToResolve,
          newStack,
          deferSpellDisposal: deferDisposal
        });
        return {
          ...start,
          stack: newStack,
          ...(activeSplicePending ? { pendingSplice: activeSplicePending } : {}),
          isSearchingLibrary: true,
          logHistory: [...start.logHistory,
            `[Trigger] "${request.sourceCardName}": PLAYER looks at the top ${looked.length} card(s) of ${whoseLibrary(lookOwner)} library...`]
        };
      });
      return;
    }
    if (initialRequest.type === 'search' || initialRequest.type === 'fetchSearch') {
      setGameState(prev => {
        if (!stillValid(prev)) return prev;
        const { start, activeReq, activeSplicePending } = prepareState(prev);
        const deferDisposal = !!activeSplicePending;
        // 0.4.3 Z1 — riders that must land BEFORE the question is asked.
        // Path to Exile exiles the creature and only then does its
        // controller go looking for a land, so the player answers against
        // a board where the removal has already happened. No
        // `resolvingCard`: the spell has not finished (0.4.2 Y1b), the
        // search-completion handler places it.
        let base = (activeReq.preMutations && activeReq.preMutations.length > 0)
          ? applyMutations(start, activeReq.preMutations, itemToResolve?.controller || 'player', { tokensData })
          : start;
        // 0.7.19 — the surviving stack is derived from the board the riders
        // MADE, not from the one they were handed. `newStack` is restored
        // verbatim by handleCompleteLibrarySearch, so a snapshot taken
        // before the riders ran silently DELETES anything they stacked:
        // Path to Exile's exile fires `leavesBattlefield`, and Wild
        // Endeavor's riders announce a die roll, both of which can put a
        // trigger on the stack. Same list either way when they stack
        // nothing, which is every request written before this release.
        // True fetches pay 1 life on activation
        const lifeCost = activeReq.lifeCost || 0;
        if (lifeCost > 0) base = applyMutations(base,
          [{ type: 'CHANGE_LIFE', target: 'player', amount: -lifeCost }], itemToResolve?.controller || 'player', { tokensData });
        const newStack = (base.stack || []).filter(s => s.instanceId !== itemToResolve?.instanceId);
        // EDHREC cluster 316 — Aven Mindcensor's top four, Ashiok's lock.
        const searchOwner = asSeat(activeReq.libraryOwner || 'player', 'player');
        const searchCauser = asSeat(activeReq.spellController || itemToResolve?.controller || 'player', 'player');
        // EDHREC cluster 319 — under the player's Opposition Agent the
        // searching player is the library's owner, whom the limit binds.
        const searchingSeat = asSeat(activeReq.searchedBy || 'player', 'player');
        const limit = searchLimitOf(base, searchingSeat, searchOwner, searchCauser);
        setLibrarySearch({
          isOpen: true,
          card,
          controller: 'player',
          ...(limit ? { searchableIds: searchableCards(base, searchingSeat, searchOwner, searchCauser).map(c => c.instanceId) } : {}),
          sourceCardName: activeReq.sourceCardName || card.name,
          subtype: activeReq.subtype || '',
          fetchSubtypes: activeReq.fetchSubtypes || null,
          basicOnly: activeReq.basicOnly || false,
          optional: !!activeReq.optional,
          reveal: !!activeReq.reveal,
          // 0.3.4 V1: explicit filter from the compiled search rung
          cardFilter: activeReq.cardFilter || null,
          afterSearchEffects:activeReq.afterSearchEffects,spellController:activeReq.spellController,
          exileOnResolve:activeReq.exileOnResolve,rebound:activeReq.rebound,
          // EDHREC cluster 107 — Finale of Devastation offers the player's
          // graveyard beside the library; the completion lifts a pick out
          // of whichever zone held it.
          ...(activeReq.alsoGraveyard ? { alsoGraveyard: true, extraCards: base.playerGraveyard || [] } : {}),
          // EDHREC cluster 315 — another player's library (Bribery), and a
          // find exiled face down that the player may play (Praetor's Grasp).
          ...(activeReq.libraryOwner ? { libraryOwner: activeReq.libraryOwner } : {}),
          ...(activeReq.grantPermission ? { grantPermission: activeReq.grantPermission } : {}),
          ...(activeReq.searchedBy ? { searchedBy: activeReq.searchedBy } : {}),
          ...(activeReq.faceDownExile ? { faceDownExile: true, hideawayOf: activeReq.hideawayOf || null } : {}),
          slotConfig: activeReq.slotConfig,
          resolveItem: itemToResolve,
          newStack,
          deferSpellDisposal: deferDisposal
        });
        return {
          ...base,
          stack: newStack,
          ...(activeSplicePending ? { pendingSplice: activeSplicePending } : {}),
          isSearchingLibrary: true,
          logHistory: [...base.logHistory, `[Stack Resolve] "${card.name}" starts resolving. PLAYER searches ${activeReq.libraryOwner ? `${labelFor(activeReq.libraryOwner)}'s library` : 'their library'}${activeReq.alsoGraveyard ? ' and graveyard' : ''}...${lifeCost > 0 ? ` (pays ${lifeCost} life)` : ''}`,
            ...(limit ? [searchLimitLine(limit, 'PLAYER')] : [])]
        };
      });
    } else if (initialRequest.type === 'graveyardPick') {
      // 0.2.2 Q5, generalised in 0.3.1 S3: the player picks a card from
      // their graveyard to return, either to the battlefield (reanimation)
      // or to hand (Regrowth-class). Pop the resolving spell; the pick
      // completion applies the move (+ optional life cost).
      setGameState(prev => {
        if (!stillValid(prev)) return prev;
        const { start, activeReq, activeSplicePending } = prepareState(prev);
        const deferDisposal = !!activeSplicePending;
        const newStack = (start.stack || []).filter(s => s.instanceId !== itemToResolve?.instanceId);
        const graveKey = 'playerGraveyard';
        setReanimatePick({
          sourceCardName: activeReq.sourceCardName,
          destination: activeReq.destination || 'battlefield',
          filter: activeReq.filter || null,
          lifePerMv: !!activeReq.lifePerMv,
          gainPerMv: !!activeReq.gainPerMv,   // 0.7.4 T2
          attachSource: !!activeReq.attachSource,   // 0.7.7 W3
          suspectIt: !!activeReq.suspectIt,   // EDHREC cluster 237
          riders: activeReq.riders || null,
          // EDHREC cluster 555 — From the Catacombs' corpse counter, exile replacement and initiative.
          entryCounter: activeReq.entryCounter || null, takesInitiative: !!activeReq.takesInitiative, leavesToExile: !!activeReq.leavesToExile,
          // 0.7.9 X3 — the rung's own candidate list rides through. It is
          // the only thing that knows a card reading "from A graveyard"
          // may reach the opponent's pile, and the modal used to re-derive
          // from `playerGraveyard` and lose it.
          candidates: activeReq.candidates || null,
          sourceCardId: card?.originalCard?.instanceId || null,
          resolvingCard: card,
          controller: itemToResolve?.controller || 'player'
        });
        // 0.7.4 T1 — only a real SPELL finishes in the graveyard. This
        // push predates 0.6.0 E2 opening the registry entries to trigger
        // WRAPPERS, and a wrapper pushed here is a phantom card in the
        // pile (reported live: "Sister Hospitaller ETB Trigger" sitting
        // in the graveyard). Same guard handleCompleteLibrarySearch has
        // carried since it met the same class.
        // 0.8.4 S16 — and a COPY of a spell is no more a card than a
        // wrapper is: it ceases to exist (CR 707.10a).
        const wrapper = card.isTrigger || card.isAbility;
        // EDHREC cluster 129 — an Adventure goes on an adventure instead.
        const filed = wrapper || card.isCopy || deferDisposal ? null : resolvedSpellFiling(card, itemToResolve?.controller || 'player', { exileOnResolve: !!itemToResolve?.exileOnResolve });
        const fileKey = filed?.zone === 'Exile' ? graveKey.replace(/Graveyard$/, 'Exile') : filed?.zone === 'Hand' ? graveKey.replace(/Graveyard$/, 'Hand') : graveKey;
        return {
          ...start,
          stack: newStack,
          ...(activeSplicePending ? { pendingSplice: activeSplicePending } : {}),
          [graveKey]: start[graveKey] || [],
          ...(filed ? { [fileKey]: [...(start[fileKey] || []), filed.card] } : {}),
          logHistory: [...start.logHistory,
            ...(wrapper ? [`[Ability/Trigger] "${card.name}" resolves and is removed from the Stack.`] : []),
            ...(!wrapper && card.isCopy ? [`[Stack Resolve] The copy of "${card.name}" resolves and ceases to exist.`] : []),
            `[Stack Resolve] "${activeReq.sourceCardName}" resolves. PLAYER chooses a ${activeReq.filter || 'card'} to return to ${activeReq.destination === 'hand' ? 'hand' : 'the battlefield'}...`]
        };
      });
    } else if (initialRequest.type === 'choosePlayer') {
      // Four-seat series 3A (§9.3) — "choose a player": the rung's request
      // parks in the ONE slot (`pendingPlayerChoice`, the same shape 3E's
      // applier parks) and the item stays on the stack; the answer goes
      // back through `resumeRequest` and the rung's resumer re-enters
      // with `chosenSeat`. Rendered as a chooseOne over the `among` seats
      // until 5A's nameplate surface replaces it.
      setGameState(prev => {
        if (!stillValid(prev)) return prev;
        const { start, activeReq, activeSplicePending } = prepareState(prev);
        return {
          ...start,
          ...(activeSplicePending ? { pendingSplice: activeSplicePending } : {}),
          pendingPlayerChoice: { ...activeReq, who: 'player', sourceCardName: activeReq.sourceCardName || card.name },
          logHistory: [...start.logHistory,
            `[${card.isTrigger || card.isAbility ? 'Trigger' : 'Spell'}] "${activeReq.sourceCardName || card.name}": PLAYER chooses a player...`]
        };
      });
    } else if (initialRequest.type === 'chooseOne' && initialRequest.resumeKey) {
      // 3A (§9.4) — a chooseOne parked by a walk (4B's villainous choice):
      // the item stays on the stack for the resumer to pop; the request
      // rides on the prompt so the answer can find its way back.
      setGameState(prev => {
        if (!stillValid(prev)) return prev;
        // A probe can precede the final priority-pass commit. Reapply any
        // pre-choice effects to the current state so its old priority and
        // pass count cannot overwrite the active player's new priority.
        const { start: pendingState, activeReq: pendingRequest, activeSplicePending } = prepareState(prev);
        setChoicePrompt({
          sourceCardName: pendingRequest.sourceCardName || card.name,
          labels: pendingRequest.labels || [],
          choiceKind: pendingRequest.choiceKind,
          optionMutations: [],
          min: pendingRequest.min ?? 1,
          max: pendingRequest.max ?? 1,
          isSpell: !(card.isTrigger || card.isAbility),
          newStack: pendingState.stack,
          resumeKey: pendingRequest.resumeKey,
          request: pendingRequest
        });
        return {
          ...pendingState,
          ...(activeSplicePending ? { pendingSplice: activeSplicePending } : {}),
          isBrainstorming: true,
          logHistory: [...pendingState.logHistory,
            `${card.isTrigger || card.isAbility ? '[Trigger]' : '[Spell]'} "${pendingRequest.sourceCardName || card.name}" resolves. PLAYER chooses...`]
        };
      });
    } else if (initialRequest.type === 'chooseOne') {
      // 0.4.3 Z5 — a TRIGGER asking a question. The mutations for each
      // option are computed by the rung and travel on the request, so the
      // completion applies one of them and never re-derives anything.
      setGameState(prev => {
        if (!stillValid(prev)) return prev;
        const { start, activeReq, activeSplicePending } = prepareState(prev);
        const deferDisposal = !!activeSplicePending;
        const newStack = (start.stack || []).filter(s => s.instanceId !== itemToResolve?.instanceId);
        setChoicePrompt({
          sourceCardName: activeReq.sourceCardName || card.name,
          labels: activeReq.labels || [],
          optionMutations: activeReq.optionMutations || [],
          choiceKind: activeReq.choiceKind,
          min: activeReq.min ?? 1,
          max: activeReq.max ?? 1,
          // 0.7.20 ZG — a SPELL reaches this channel now (Lightning Bolt);
          // its completion log line should not call it a trigger.
          isSpell: !(card.isTrigger || card.isAbility),
          newStack
        });
        // Pop the trigger and raise the "a picker is open" flag in the same
        // commit. Leaving the item on the stack spins the priority loop —
        // it re-armed the AI's auto-pass on every tick while the prompt sat
        // there waiting, which is what the first version of this did.
        // `isBrainstorming` is the flag the loop, the resolver and the AI
        // decision already bail on; reusing it beats a seventh one that
        // would have to be added to all three.
        // 0.7.19 — a REAL SPELL asking this question finishes in the
        // graveyard. Until Apex of Power only trigger and ability WRAPPERS
        // reached this handler, so popping the item was the whole disposal
        // and a real card would simply have vanished off the stack. Same
        // rule the neighbouring intakes state (0.7.4 T1) and the same
        // one-line guard: wrappers are not cards and must not be pushed.
        // 0.8.4 S16 (verifier) — and a COPY of a spell is no more a card
        // than a wrapper is: it ceases to exist (CR 707.10a). A copied
        // Lightning Bolt reaches THIS channel (the 0.7.20 ZG any-target
        // question) and its completion applies the option with no
        // resolving card, so this intake was the copy's only disposal —
        // and it pushed a phantom Bolt into the graveyard. Same guard the
        // graveyardPick intake carries, missed here.
        const wrapper = card.isTrigger || card.isAbility;
        const binned = !wrapper && !card.isCopy && !deferDisposal;
        // 3A — the controller's own pile, whichever seat (an ai2 item that
        // falls through to this path used to be binned in `ai`'s).
        const chooseGraveKey = zoneKey(asSeat(itemToResolve.controller, 'ai'), 'Graveyard');
        // 0.7.19 — riders that must land BEFORE the question opens, the same
        // field cardPick / payGate / search already carry and for the same
        // reason. Ebony Fly's rung has ALREADY ROLLED by the time it asks,
        // and the number has to be in the log before the player answers —
        // an outcome they cannot check is the one thing this engine's dice
        // rules refuse. Absent on every request written before this release.
        const chooseBase = (activeReq.preMutations && activeReq.preMutations.length > 0)
          ? applyMutations({ ...start, stack: newStack }, activeReq.preMutations,
            itemToResolve?.controller || 'player', { tokensData })
          : { ...start, stack: newStack };
        // EDHREC cluster 129 — an Adventure goes on an adventure instead.
        const chooseFiled = binned ? resolvedSpellFiling(card, itemToResolve?.controller || 'player', { exileOnResolve: !!itemToResolve?.exileOnResolve }) : null;
        const chooseFileKey = chooseFiled?.zone === 'Exile' ? chooseGraveKey.replace(/Graveyard$/, 'Exile') : chooseFiled?.zone === 'Hand' ? chooseGraveKey.replace(/Graveyard$/, 'Hand') : chooseGraveKey;
        return {
          ...chooseBase,
          ...(activeSplicePending ? { pendingSplice: activeSplicePending } : {}),
          isBrainstorming: true,
          ...(binned ? { [chooseFileKey]: [...(chooseBase[chooseFileKey] || []), chooseFiled.card] } : {}),
          logHistory: [...chooseBase.logHistory,
            `${wrapper ? '[Trigger]' : '[Spell]'} "${activeReq.sourceCardName || card.name}" resolves. PLAYER chooses...`,
            ...(binned ? [chooseFiled.zone === 'Exile' ? chooseFiled.line : `[Stack Resolve] "${card.name}" moves to Graveyard.`]
              : card.isCopy ? [`[Stack Resolve] The copy of "${card.name}" resolves and ceases to exist.`] : [])]
        };
      });
    } else if (initialRequest.type === 'reorderTop') {
      // 0.4.3 Z3 — Ponder. The top N come off the library and into the
      // picker; the chosen order goes back on top, then the riders (the
      // optional shuffle and the draw) run. Ordering matters: the draw
      // must happen AFTER, or Ponder draws the card just buried.
      setGameState(prev => {
        if (!stillValid(prev)) return prev;
        const { start, activeReq, activeSplicePending } = prepareState(prev);
        const deferDisposal = !!activeSplicePending;
        const newStack = (start.stack || []).filter(s => s.instanceId !== itemToResolve?.instanceId);
        const library = start.playerLibrary || [];
        const looked = library.slice(0, Math.min(activeReq.count, library.length));
        setReorderTop({
          card,
          cards: looked,
          mayShuffle: !!activeReq.mayShuffle,
          thenMutations: activeReq.thenMutations || [],
          sourceCardName: activeReq.sourceCardName || card.name,
          resolveItem: itemToResolve,
          deferSpellDisposal: deferDisposal
        });
        return {
          ...start,
          stack: newStack,
          ...(activeSplicePending ? { pendingSplice: activeSplicePending } : {}),
          playerLibrary: library.slice(looked.length),
          isBrainstorming: true,   // reuses the "a picker is open" gate
          logHistory: [...start.logHistory,
            `[Stack Resolve] "${card.name}" resolves. PLAYER looks at the top ${looked.length} card${looked.length === 1 ? '' : 's'}...`]
        };
      });
    } else if (initialRequest.type === 'brainstorm') {
      setGameState(prev => {
        if (!stillValid(prev)) return prev;
        const { start, activeReq, activeSplicePending } = prepareState(prev);
        const deferDisposal = !!activeSplicePending;
        const newStack = (start.stack || []).filter(s => s.instanceId !== itemToResolve?.instanceId);
        const library = start.playerLibrary || [];
        // EDHREC cluster 266 — Brainsurge draws four.
        const drawCount = Math.min(activeReq.draw ?? 3, library.length);
        setBrainstormState({ isOpen: true, card, controller: 'player', resolveItem: itemToResolve, newStack, deferSpellDisposal: deferDisposal });
        return {
          ...start,
          stack: newStack,
          ...(activeSplicePending ? { pendingSplice: activeSplicePending } : {}),
          playerLibrary: library.slice(drawCount),
          playerHand: [...start.playerHand, ...library.slice(0, drawCount)],
          isBrainstorming: true,
          logHistory: [...start.logHistory, `[Stack Resolve] PLAYER's "${card.name}" resolves. Drawing ${drawCount} cards...`]
        };
      });
    }
  };
  openResolutionRequestRef.current = openResolutionRequest;

  const resolveTopStackItem = async ({ skipTargeting = false } = {}) => {
    if (gameStateRef.current?.isSearchingLibrary || gameStateRef.current?.isBrainstorming ||
        pendingDecisionOf(gameStateRef.current)) return;

    const currentStack = gameStateRef.current?.stack || [];
    if (currentStack.length === 0) return;

    const itemToResolve = currentStack[currentStack.length - 1];
    const card = itemToResolve.card;

    // 0.8.0 S2 — an item controlled by the AI in the PLAYER's seat resolves
    // on the mirror, where its controller is "ai" and every choose/may/pay/
    // pick rung answers inline the way it does for the opponent — no prompt
    // opens for a chair nobody sits in. Only when the mirrored resolution is
    // clean: a rung that still asks (an opponent's choice, a look) falls
    // through to the ordinary path, where the seat's auto-answer takes it.
    // 3A — any AI-controlled item that is not the `ai` seat's resolves on its
    // controller's view (the identity view needs no detour).
    const itemSeat = itemToResolve.controller;
    const seatAuto = !sandboxMode && itemSeat !== 'ai' && seatIsAi(gameStateRef.current, itemSeat);
    if (seatAuto && (!alwaysUseAiEnactor || itemToResolve.countered)) {
      const view = viewFor(gameStateRef.current, itemSeat);
      const mirroredItem = (view.stack || [])[view.stack.length - 1];
      const probe = resolveScriptedItem(view, mirroredItem, { tokensData, skipTargeting: true });
      if (probe.handled && !probe.requests) {
        recordHistory();
        setSeatState(itemSeat, prev => {
          if (prev.isSearchingLibrary || prev.isBrainstorming) return prev;
          const top = (prev.stack || [])[(prev.stack || []).length - 1];
          if (!top || top.instanceId !== mirroredItem.instanceId) return prev;
          const result = resolveScriptedItem(prev, top, { tokensData, skipTargeting: true });
          if (!result.handled || !result.state) return prev;
          return resumeAiQueueIfIdle(result.state);
        });
        return;
      }
    }

    // Scripted engine handles countered items, registry effects, and plain
    // permanents. The always-use-enactor toggle routes everything except
    // countered items to the LLM instead.
    let probeRetarget = null;
    if (!alwaysUseAiEnactor || itemToResolve.countered) {
      const probe = resolveScriptedItem(gameStateRef.current, itemToResolve, { tokensData, skipTargeting });
      probeRetarget = probe.copyRetarget || null;

      if (probe.handled && probe.requests) {
        // A UI interaction gathers input first; the modal completion handlers
        // finish the resolution (existing librarySearch/brainstorm plumbing)
        const request = probe.requests[0];
        recordHistory();
        openResolutionRequest(request, {
          itemToResolve,
          card,
          splicePending: probe.splicePending || null,
          probeState: probe.state || null,
          fromPendingSplice: false,
          skipTargeting
        });
        return;
      }

      if (probe.handled) {
        recordHistory();
        setGameState(prev => {
          if (prev.isSearchingLibrary || prev.isBrainstorming) return prev;
          if (!(prev.stack || []).some(s => s.instanceId === itemToResolve.instanceId)) return prev;
          const result = resolveScriptedItem(prev, itemToResolve, { tokensData, skipTargeting });
          if (!result.handled || !result.state) return prev;
          return resumeAiQueueIfIdle(result.state);
        });
        return;
      }
    }

    // 0.8.4 S16 — "You may choose new targets for the copy." The copy rung
    // has the spell and asks the copier: the ordinary click-to-target session
    // opens on the board with the original target named, a click stamps
    // copyNewTargetId on the item and re-enters, and Esc keeps the original
    // targets (it arrives as skipTargeting, which the rung reads as "keep").
    if (!skipTargeting && !seatAuto && probeRetarget && itemToResolve.controller === 'player') {
      const rt = probeRetarget;
      setTargeting({ resolveItem: itemToResolve, zone: 'battlefield', copyRetarget: rt });
      toast(`Copy of ${rt.spellName}: choose a new target — click a ${rt.hint} (Esc keeps ${rt.originalTargetName ? `"${rt.originalTargetName}"` : 'the original target'}).`, 'info', { tag: 'targeting' });
      return;
    }

    // Player-controlled triggers that target ("exile/destroy/return target
    // creature…", Hostage Taker-class) let the PLAYER pick the target through
    // the click-to-target flow before the enactor resolves — the chosen
    // targetCardId rides on the stack item into the enactor prompt.
    if (!skipTargeting && !seatAuto && (itemToResolve.isTrigger || (itemToResolve.isAbility && Array.isArray(itemToResolve.chosenModes))) &&
        itemToResolve.controller === 'player' && !itemToResolve.targetCardId &&
        // 0.6.2 G4 — a modal ability whose chosen mode targets. The engine
        // already decided that by returning `handled: false`; the text scan
        // below cannot see it, because the mode lives in a bullet and may
        // name a SPELL rather than a permanent type.
        (Array.isArray(itemToResolve.chosenModes) ||
        // 0.8.4 S16 — a stamped compiled trigger asks its own spec, so a
        // stack-targeting trigger (Dualcaster Mage) reaches the click flow
        // without the text scan below having to know its verb.
        (card.ability && triggerTargetSpec(card.ability, card.originalCard || card)) ||
        // The ORIGINAL card's text — an ETB wrapper's own rulesText is the
        // placeholder "Enters the battlefield ability of X", which can never
        // match, so targeted ETB triggers (Noxious Gearhulk) skipped straight
        // to the enactor untargeted. 0.6.0 E7.
        /\b(exile|destroy|return|tap|gain control of)\s+(up to one\s+)?(another\s+)?target\s+(artifact or creature|creature|artifact|enchantment|permanent|nonland permanent)/i.test(card.originalCard?.rulesText || card.rulesText || ''))) {
      // 0.6.2 G4 — which zone to click in. A spell-targeting mode wants the
      // STACK, and telling the player to "click a permanent" for it would be
      // an instruction that cannot be followed.
      const zone = modalTargetZoneFor(itemToResolve);
      setTargeting({ resolveItem: itemToResolve, zone });
      // EDHREC cluster 323 — tagged, so the hint leaves with the targeting
      // (ToastScope) instead of lingering into the next prompts.
      toast(zone === 'stack'
        ? `${card.name}: choose a target — click a spell on the stack (Esc to skip).`
        : `${card.name}: choose a target — click a permanent (Esc to skip).`, 'info', { tag: 'targeting' });
      return;
    }

    // LLM enactor route: unknown spells, triggers, abilities — or everything
    // when the always-use toggle is on
    recordHistory();
    setIsResolvingSpell(true);
    setResolvingCard(card);
    const resolutionGeneration = tableGenRef.current;

    try {
      noteLlmCall(asSeat(itemToResolve.controller, 'player'), 'enactor');
      const response = await queryAiEnactor(apiKey, gameStateRef.current || gameState, itemToResolve, {
        seat: itemToResolve.controller,
        persona: seatPersonaId(gameStateRef.current || gameState, itemToResolve.controller) || null,
        signal: matchAbortRef.current.signal
      });
      if (tableGenRef.current !== resolutionGeneration) return;

      const { accepted, rejected } = validateEnactorMutations(gameStateRef.current || gameState, response.mutations);
      if (accepted.length === 0 && rejected.length > 0) {
        throw new Error(`the validator rejected all ${rejected.length} proposed mutations`);
      }

      setGameState(prev => {
        if (!(prev.stack || []).some(s => s.instanceId === itemToResolve.instanceId)) return prev;
        // EDHREC cluster 133 — the engine helper, which honours exile-on-resolve.
        let nextState = applyEnactorResolution(prev, itemToResolve, accepted, { tokensData });
        rejected.forEach(r => {
          nextState = { ...nextState, logHistory: [...nextState.logHistory, `[Validator] Rejected enactor mutation: ${r.reason}`] };
        });
        // 0.7.9 X5 — halves the enactor described but did not perform. The
        // prompt's own contract forbids that and nothing checked it; reported
        // live with Breach the Multiverse, whose mills landed for real and
        // whose reanimation existed only in a LOG_MESSAGE. These lines go in
        // BEFORE the Judge's prose, so the correction is read before the claim.
        unappliedClauseNotes(card, accepted).forEach(note => {
          nextState = { ...nextState, logHistory: [...nextState.logHistory, note] };
        });
        if (response.dialogue) {
          nextState = { ...nextState, logHistory: [...nextState.logHistory, `Judge: "${response.dialogue}"`] };
        }
        return resumeAiQueueIfIdle(nextState);
      });
    } catch (err) {
      if (tableGenRef.current !== resolutionGeneration) return;
      console.error('AI Resolution Enactor failed:', err);
      setGameState(prev => {
        if (!(prev.stack || []).some(s => s.instanceId === itemToResolve.instanceId)) return prev;
        const withLog = {
          ...prev,
          logHistory: [...prev.logHistory, `[Enactor] Could not resolve "${card.name}" dynamically (${err.message}). Running standard resolution.`]
        };
        return resumeAiQueueIfIdle(resolveWithFallback(withLog, itemToResolve, { tokensData }));
      });
    } finally {
      if (tableGenRef.current === resolutionGeneration) {
        setIsResolvingSpell(false);
        setResolvingCard(null);
      }
    }
  };
  resolveTopStackItemRef.current = resolveTopStackItem;

  // 0.4.0 W4 — "Pass until resolved". This used to be resolveAllStack, which
  // resolved the whole stack directly and therefore skipped the opponent's
  // window on every object in it. Harmless while the AI never responded;
  // a rules hole the moment it does. Now it just suppresses the player's own
  // stops until the stack drains, and the AI still gets every window it is
  // entitled to.
  //
  // Play report 2026-10-27 — not while the human owes its own blocks
  // (`owedBlocksSeatOf`): the block window holds every pass until they are
  // confirmed, so the line "passes until the stack resolves" was logged nine
  // times in the reported game with nothing resolving. Say what the window
  // waits for instead. Any other window (an AI seat still declaring, or the
  // declare attackers step) passes as before, and so does sandbox, whose
  // bar owes no Confirm Blocks.
  const passUntilResolved = () => {
    const live = gameStateRef.current || gameState;
    if ((live?.stack || []).length === 0) return;
    if (!sandboxMode && owedBlocksSeatOf(live)) { noteBlockWindowPass(live); return; }
    undoHoldRef.current = null;   // the human acting ends Undo's one-shot hold
    setPassUntilEmpty(true);
    setGameState(prev => ({
      ...prev,
      holdingPriority: false,
      logHistory: [...prev.logHistory, 'System: PLAYER passes until the stack resolves.']
    }));
  };

  const namedManaTapLock = (state, card, side) => {
    const staticsMap = computeStatics(state);
    const error = namedActivationLockError(card, staticsMap);
    if (!error) return null;
    const unlocked = withoutActivationLocks(staticsMap, card.instanceId);
    const production = getManaProduction(card, { battlefield: state[`${side}Battlefield`],
      opponentBattlefields:opponentsOf(state,side).map(seat=>state[zoneKey(seat,'Battlefield')]||[]),
      commanderIdentity: commanderIdentity(state[`${side}CommandZone`]),
      staticsMap: unlocked });
    const sick = production && !production.usableWhileSick && card.summoningSickness &&
      !hasKeywordWithStatics(card, 'haste', unlocked);
    return production && !sick && production.options.some(option => option.cost === 0) ? error : null;
  };

  // 2026-09-20 — `color` is the answer to the multi-colour prompt below,
  // handed back by the mana-colour modal (or the `chooseColor` dev verb).
  const handleCardTapToggle = (cardId, side, { color = null } = {}) => {
    // 0.28.0 — the seat's own field: a pod seat's permanent was looked for on `ai`'s.
    const fieldKey = zoneKey(side, 'Battlefield');
    const current = gameStateRef.current || gameState;
    const currentCard = current?.[fieldKey]?.find(c => c.instanceId === cardId);
    if (!currentCard) return;
    const willTap = !currentCard.tapped;
    if (willTap && side === 'player') {
      const namedLock = namedManaTapLock(current, currentCard, side);
      if (namedLock) { notifyRule(namedLock); return; }
    }

    // Resolve the multi-color choice BEFORE the state updater: the choice is
    // a side effect, and React can invoke an updater more than once
    // (StrictMode does so in dev). Compute the chosen color once here and
    // hand it to the pure updater.
    //
    // 2026-09-20 — reported from the packaged app: "I could not manually tap
    // non-basic lands, the button did nothing." The choice was a
    // `window.prompt`, which Electron does not implement (it throws
    // "prompt() is and will not be supported"), so every dual land's tap
    // died in the click handler — in the dev browser, where prompt exists,
    // the same tap worked. The choice now goes through the mana-colour modal
    // the "add one mana of any color" activations already use, and comes
    // back here as `color`.
    let chosenColor = null;
    if (willTap && side === 'player') {
      const tapCtx = {
        battlefield: current[fieldKey],
        opponentBattlefields:opponentsOf(current,side).map(seat=>current[zoneKey(seat,'Battlefield')]||[]),
        commanderIdentity: commanderIdentity(current[`${side}CommandZone`]),
        staticsMap: computeStatics(current)
      };
      const production = getManaProduction(currentCard, tapCtx);
      const sick = production && !production.usableWhileSick && currentCard.summoningSickness &&
        !hasKeywordWithStatics(currentCard, 'haste', tapCtx.staticsMap);
      const freeOptions = production ? production.options.filter(o => o.cost === 0) : [];
      if (production && !sick && freeOptions.length > 1) {
        const producible = MANA_COLORS.filter(color => freeOptions.some(o => (o.bundle[color] || 0) > 0));
        chosenColor = producible[0];
        if (producible.length > 1) {
          if (color && producible.includes(String(color).toUpperCase())) {
            chosenColor = String(color).toUpperCase();
          } else {
            setManaColorChoice({
              kind: 'tap', card: currentCard, cardId, side,
              note: 'Float which colour? You can convert it to any of this land\'s colours when paying a cost.',
              options: producible.map(sym => ({ key: sym, mana: { [sym]: 1 } }))
            });
            return;
          }
        }
      }
    }

    recordHistory();
    setGameState(prev => {
      const card = prev[fieldKey].find(c => c.instanceId === cardId);
      if (!card) return prev;
      const isNowTapped = !card.tapped;
      const namedLock = isNowTapped && side === 'player' && namedManaTapLock(prev, card, side);
      if (namedLock) return { ...prev, logHistory: [...prev.logHistory, `[Rules] ${namedLock}`] };

      // Tapping a mana source floats its mana, tagged to the source
      // (card.floatingFrom) so the payment solver can re-assign it later.
      // Costed activations (Signets) and summoning-sick dorks don't float.
      const newManaPool = { ...prev[`${side}ManaPool`] };
      let manaNote = '';
      let newFloatingFrom = card.floatingFrom || null;
      const tapCtx = {
        battlefield: prev[fieldKey],
        opponentBattlefields:opponentsOf(prev,side).map(seat=>prev[zoneKey(seat,'Battlefield')]||[]),
        commanderIdentity: commanderIdentity(prev[`${side}CommandZone`]),
        staticsMap: computeStatics(prev)
      };
      const production = isNowTapped ? getManaProduction(card, tapCtx) : null;
      if (production) {
        const sick = !production.usableWhileSick && card.summoningSickness &&
          !hasKeywordWithStatics(card, 'haste', tapCtx.staticsMap);
        const freeOptions = production.options.filter(o => o.cost === 0);
        if (sick) {
          manaNote = ' (summoning sickness — it cannot produce mana yet)';
        } else if (freeOptions.length === 1) {
          const bundle = freeOptions[0].bundle;
          MANA_COLORS.forEach(color => {
            newManaPool[color] = (newManaPool[color] || 0) + (bundle[color] || 0);
          });
          newFloatingFrom = { ...createEmptyManaPool(), ...bundle };
          manaNote = ` and floats ${formatBundle(bundle)}`;
        } else if (freeOptions.length > 1) {
          // One mana of a color the player picked (pre-resolved above); the
          // solver may still convert it to another of this land's colors.
          const producible = MANA_COLORS.filter(color => freeOptions.some(o => (o.bundle[color] || 0) > 0));
          const chosen = (chosenColor && producible.includes(chosenColor)) ? chosenColor : producible[0];
          // 0.8.5 S19 — the WHOLE bundle of the option that makes the most of
          // the chosen colour, not a hardcoded 1: a dual under Nyxbloom
          // Ancient floats {G}{G}{G}. The solver re-assigns a pre-float to any
          // bundle the source can produce, so the conversion note still holds.
          const bundle = freeOptions
            .filter(o => (o.bundle[chosen] || 0) > 0)
            .sort((a, b) => (b.bundle[chosen] || 0) - (a.bundle[chosen] || 0))[0]?.bundle || { [chosen]: 1 };
          MANA_COLORS.forEach(color => {
            newManaPool[color] = (newManaPool[color] || 0) + (bundle[color] || 0);
          });
          newFloatingFrom = { ...createEmptyManaPool(), ...bundle };
          manaNote = ` and floats ${formatBundle(bundle)} (multi-color — convertible when paying)`;
        } else {
          manaNote = ' (activation cost — used automatically when paying a cost)';
        }
      }

      // Untapping refunds any mana this source floated and clears the tag
      if (!isNowTapped && card.floatingFrom) {
        MANA_COLORS.forEach(color => {
          newManaPool[color] = Math.max(0, (newManaPool[color] || 0) - (card.floatingFrom[color] || 0));
        });
        newFloatingFrom = null;
        manaNote = ' (refunded its floated mana)';
      }

      // EDHREC cluster 547 — the counter a floated colour's mana ability
      // removes from its source ("{T}: Add {U}. Remove a time counter from
      // this land.", Temple of Cyclical Time): removed at the tap, stamped on
      // the float, and put back when the tap is taken back with its mana.
      const floatedNow = newFloatingFrom && isNowTapped ? MANA_COLORS.find(color => (newFloatingFrom[color] || 0) > 0) : null;
      const shedKind = floatedNow ? shedForFloatedColor(production?.options, floatedNow) : null;
      const shedNow = shedKind && (normalizeCounters(card)[shedKind] || 0) > 0 ? shedKind : null;
      const shedBack = !isNowTapped && card.floatingFrom && card.floatingShed ? card.floatingShed : null;
      if (shedBack) manaNote += ` (its ${shedBack} counter is put back)`;

      const updatedField = prev[fieldKey].map(c =>
        c.instanceId === cardId ? { ...c, tapped: isNowTapped, floatingFrom: newFloatingFrom || undefined,
          ...(shedBack ? { counters: { ...normalizeCounters(c), [shedBack]: (normalizeCounters(c)[shedBack] || 0) + 1 } } : {}),
          floatingShed: shedNow || undefined } : c
      );

      let next = {
        ...prev,
        [fieldKey]: updatedField,
        [`${side}ManaPool`]: newManaPool,
        logHistory: [...prev.logHistory, `${side.toUpperCase()} ${isNowTapped ? 'taps' : 'untaps'} "${card.name}"${manaNote}`]
      };
      next=queueTappedTriggers(next,collectTappedTriggers(prev,next,{forMana:!!newFloatingFrom&&isNowTapped,manaByCardId:newFloatingFrom&&isNowTapped?{[cardId]:manaColorsFromBundle(newFloatingFrom)}:null}));
      // 0.8.1 — a floated colour only a painful option produces (a Talisman's
      // {G}, Yavimaya Coast's {U}) costs the damage at the tap.
      const floated = newFloatingFrom && isNowTapped
        ? MANA_COLORS.find(color => (newFloatingFrom[color] || 0) > 0) : null;
      const pain = floated ? painForFloatedColor(production?.options, floated) : 0;
      if (pain > 0) {
        return applyMutations(
          { ...next, logHistory: [...next.logHistory, `[Mana] "${card.name}" deals ${pain} damage to ${side.toUpperCase()}.`] },
          [{ type: 'CHANGE_LIFE', target: side, amount: -pain, isDamage: true,
            sourceCard: { name: card.name, typeLine: card.typeLine || '', instanceId: card.instanceId }, sourceSide: side }],
          side, { tokensData });
      }
      if (shedNow) return stackPendingTappedTriggers(applyMutations(next,
        [{ type: 'REMOVE_COUNTER', cardId: card.instanceId, counterType: shedNow, amount: 1 }], side, { tokensData }));
      return stackPendingTappedTriggers(next);
    });
  };

  const handleCardAddCounter = (cardId, side) => {
    recordHistory();
    const fieldKey = zoneKey(side, 'Battlefield');
    setGameState(prev => ({
      ...prev,
      [fieldKey]: prev[fieldKey].map(c => {
        if (c.instanceId !== cardId) return c;
        const counters = { ...normalizeCounters(c) };
        counters['+1/+1'] = (counters['+1/+1'] || 0) + 1;
        return { ...c, counters };
      })
    }));
  };

  const handleCardRemoveCounter = (cardId, side) => {
    recordHistory();
    const fieldKey = zoneKey(side, 'Battlefield');
    setGameState(prev => ({
      ...prev,
      [fieldKey]: prev[fieldKey].map(c => {
        if (c.instanceId !== cardId) return c;
        const counters = { ...normalizeCounters(c) };
        counters['+1/+1'] = Math.max(0, (counters['+1/+1'] || 0) - 1);
        if (counters['+1/+1'] === 0) delete counters['+1/+1'];
        return { ...c, counters };
      })
    }));
  };

  // 0.7.3 S8 — pointer-event drag: arrange your own battlefield rows, and
  // play/cast from the hand fan by dropping onto the battlefield lane, the
  // way Arena does it. No dependency, no HTML5 draggable (its native events
  // cannot be synthesized in tests and it bypasses pointer capture). The
  // drag STARTS only after ~6px of movement, so CardWidget's click-menu and
  // dblclick survive untouched; a completed drag swallows the click that
  // follows it (suppressDragClickRef, read by the wrappers' onClickCapture).
  // Drops resolve through the SAME handlers every other surface uses —
  // handlePlayerPlayLand / handlePlayerCastSpell — never a second cast path,
  // and reordering writes through reorderBattlefield, whose file carries the
  // "array order is presentation-only" invariant. Not a game action: no
  // recordHistory.
  const handleReorderBattlefield = (draggedId, beforeId, memberIds = null) => {
    setGameState(prev => ({
      ...prev,
      // 0.7.13 — a collapsed token stack drags as one unit. Its members are not
      // contiguous in the array, so moving only the representative would tear
      // the group apart on a purely cosmetic gesture.
      playerBattlefield: memberIds && memberIds.length > 1
        ? reorderStack(prev.playerBattlefield, memberIds, beforeId)
        : reorderBattlefield(prev.playerBattlefield, draggedId, beforeId)
    }));
  };

  const beginCardDrag = (e, card, from, stackMemberIds = null) => {
    if (e.button !== 0) return;
    if (targeting || activeBlockingCreatureId) return;
    if (e.target.closest && e.target.closest('button')) return;
    if (dragRef.current) return;   // one drag at a time
    const start = { x: e.clientX, y: e.clientY };
    const drag = { card, from, active: false, ghost: null, stackMemberIds };
    dragRef.current = drag;
    // A cancelled pointer (touch turned into a scroll) never fires pointerup;
    // without this the stale listeners ride the next gesture.
    const onCancel = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      dragRef.current = null;
      drag.ghost?.remove();
      setDragUi(null);
      suppressDragClickRef.current = false;
    };
    drag.cancel = onCancel;

    const makeGhost = () => {
      const ghost = document.createElement('div');
      ghost.style.cssText = 'position:fixed;z-index:5000;pointer-events:none;width:96px;height:134px;border-radius:8px;overflow:hidden;box-shadow:0 12px 30px rgba(0,0,0,0.6);opacity:0.9;transform:translate(-50%,-55%);';
      if (card.imageUrl) {
        const img = document.createElement('img');
        img.src = card.imageUrl;
        img.style.cssText = 'width:100%;height:100%;object-fit:fill;';
        ghost.appendChild(img);
      } else {
        ghost.textContent = card.name || '';
        ghost.style.cssText += 'background:#1e293b;color:#e2e8f0;font-size:10px;display:flex;align-items:center;justify-content:center;padding:4px;text-align:center;';
      }
      document.body.appendChild(ghost);
      return ghost;
    };

    const onMove = (ev) => {
      if (!drag.active) {
        if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return;
        drag.active = true;
        drag.ghost = makeGhost();
        suppressDragClickRef.current = true;
        setHoveredCard(null);
        setDragUi({ from });
      }
      drag.ghost.style.left = `${ev.clientX}px`;
      drag.ghost.style.top = `${ev.clientY}px`;
    };

    const onUp = (ev) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      dragRef.current = null;
      if (!drag.active) return;
      drag.ghost?.remove();
      setDragUi(null);
      // The click that follows a cross-element drag fires on the common
      // ANCESTOR, where no card wrapper's onClickCapture can consume the
      // suppress flag — leaving it armed to eat the player's NEXT click.
      // A once-capture window listener swallows exactly that one click,
      // wherever it lands — and when NO click follows at all (a touch drag,
      // a release off-window), a short timer disarms the trap so it can
      // never eat a later, unrelated click.
      const swallow = (ce) => {
        if (suppressDragClickRef.current) {
          suppressDragClickRef.current = false;
          ce.stopPropagation();
        }
      };
      window.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => {
        suppressDragClickRef.current = false;
        window.removeEventListener('click', swallow, { capture: true });
      }, 250);
      const under = document.elementFromPoint(ev.clientX, ev.clientY);
      const lane = under?.closest?.('[data-cm-lane]')?.getAttribute('data-cm-lane') || null;
      const overCardId = under?.closest?.('[data-cm-card]')?.getAttribute('data-cm-card') || null;
      // 5A (§10.3, §6.4) — DRAG-TO-LANE attack marking: one of my creatures
      // dropped on an opponent's lane (or nameplate) is marked to attack
      // THAT seat, through the same handler the Swords button uses — so the
      // step gate, the once-per-combat rule and the legality checks all
      // still apply and refuse out loud. At two seats no defender is
      // stamped (the mark is byte-identical to a Swords click).
      const dropSeat = under?.closest?.('[data-cm-seat-lane]')?.getAttribute('data-cm-seat-lane')
        || under?.closest?.('[data-cm-seat]')?.getAttribute('data-cm-seat') || null;
      if (from === 'nonland' && dropSeat && dropSeat !== 'player') {
        const live = gameStateRef.current || gameState;
        const targets = opponentsOf(live, 'player');
        if (targets.includes(dropSeat)) {
          handleDeclareAttacker(card.instanceId, 'player', null, targets.length > 1 ? dropSeat : undefined);
          return;
        }
      }
      if (from === 'hand') {
        if (lane === 'nonland' || lane === 'land') {
          if ((card.typeLine || '').toLowerCase().includes('land')) handlePlayerPlayLand(card);
          else handlePlayerCastSpell(card);
        }
        return;
      }
      // Reordering stays within the row the card renders in — the
      // lands/non-lands split is render-side, so permuting one subset never
      // disturbs the other.
      if (lane === from && overCardId !== card.instanceId) {
        // Dropping back on itself is an aborted drag, not a move-to-end;
        // a null overCardId (empty lane space) still means "to the end".
        // 0.7.13 — `stackMemberIds` is stamped by the render site when the
        // dragged card represents a collapsed stack; it moves as one unit.
        handleReorderBattlefield(card.instanceId, overCardId, drag.stackMemberIds);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  };

  const handleMoveToZone = (cardId, from, to, side) => {
    recordHistory();
    setGameState(prev => {
      const fromZoneKey = zoneKey(side,from === 'battlefield' ? 'Battlefield' : 'Hand');
        
      const card = prev[fromZoneKey]?.find(c => c.instanceId === cardId);
      if (!card) return prev;

      // Player zone controls use the same departure rules as spells: owner
      // destinations, death replacements, triggers, and new-object cleanup.
      if(from==='battlefield'&&to!=='battlefield')return applyMutations(prev,
        [{type:'MOVE_CARD',cardId,to,destroy:to==='graveyard'}],side,{forceStackTriggers:true});

      const updatedState = moveCardBetweenZones(prev, cardId, from, to, side);
      // A dissolving token already logged its own "ceases to exist" line; don't
      // append a misleading "moves to GRAVEYARD" on top of it.
      if (card.isToken && from === 'battlefield' && to !== 'battlefield') {
        return updatedState;
      }
      return {
        ...updatedState,
        logHistory: [...updatedState.logHistory, `${side.toUpperCase()} moves "${card.name}" from ${from.toUpperCase()} to ${to.toUpperCase()}.`]
      };
    });
  };

  // --- Zone browser (graveyard/exile inspection) ---
  const openZoneBrowser = (side, zoneName) => setZoneBrowser({ side, zoneName });

  // --- Special-land choice servicing (N5) ---
  // The active request is the head of pendingLandRequests (shock/karoo/
  // scry-surveil). resolveLandChoice applies the answer and pops it.
  const activeLandRequest = (gameState?.pendingLandRequests || [])[0] || null;
  const handleLandChoice = (answer) => {
    if (!activeLandRequest) return;
    recordHistory();
    setGameState(prev => resumeAiQueueIfIdle(finishSpliceIfIdle(resolveLandChoice(prev, (prev.pendingLandRequests || [])[0], answer))));
  };

  // Intervention taxes ("unless you pay") aimed at the player — Rhystic-class.
  // The request stores only names/costs; the registry entry is looked back up
  // here so undo's JSON snapshots stay function-free.
  const activeTaxRequest = (gameState?.pendingTaxRequests || [])[0] || null;
  const handleTaxChoice = (answer) => {
    if (!activeTaxRequest) return;
    // Play report 2026-09-22 — a registry entry first (the same ladder
    // events.js climbs), else the intervention COMPILED from the listener's
    // own text. Before this a compiled tax (Esper Sentinel) found no entry
    // and the request was simply cleared: neither answer did anything.
    const entry = getInterventionByName(activeTaxRequest.cardName) || (() => {
      const live = gameStateRef.current || gameState;
      const listener = findPermanent(live, activeTaxRequest.listenerId)?.card ||
        (live[zoneKey(activeTaxRequest.listenerController, 'Graveyard')] || []).find(c => c.instanceId === activeTaxRequest.listenerId) ||
        findPermanentNamed(live, activeTaxRequest.cardName, { onlySeat: activeTaxRequest.listenerController })?.card;
      return listener ? compileIntervention(listener) : null;
    })();
    if (!entry) { // registry drifted — just clear the request
      setGameState(prev => ({ ...prev, pendingTaxRequests: (prev.pendingTaxRequests || []).slice(1) }));
      return;
    }
    const iv = entry.intervention;
    const beneficiary = activeTaxRequest.listenerController;
    // EDHREC cluster 272 — the taxed spell, for an answer that acts on it.
    const taxSubject = activeTaxRequest.subjectId ? { instanceId: activeTaxRequest.subjectId, name: activeTaxRequest.subjectName } : null;

    if (answer === 'pay') {
      const state = gameStateRef.current || gameState;
      const payment = solveManaPayment(iv.cost, state.playerManaPool, state.playerBattlefield || [], 0, playerSolveCtx(state));
      if (!payment.ok) {
        notifyRule(`You can't pay {${iv.cost.generic}} right now — ${payment.reason || 'not enough mana'}.`);
        return; // modal stays open; the player can still Decline
      }
      recordHistory();
      setGameState(prev => {
        let updated = { ...prev, pendingTaxRequests: (prev.pendingTaxRequests || []).slice(1) };
        updated.playerBattlefield = applyManaTapPlan(prev.playerBattlefield, payment.tapPlan);
        const newPool = payManaPool(prev.playerManaPool, payment);
        updated.playerManaPool = newPool;
        updated.logHistory = [...updated.logHistory, `PLAYER pays {${iv.cost.generic}} for "${activeTaxRequest.cardName}".`];
        updated = applyTapPlanSacrifices(updated, payment.tapPlan, 'player', { tokensData });
        return applyEnactorMutations(updated, iv.onPay({ controller: beneficiary, subject: taxSubject }), beneficiary, null);
      });
    } else {
      recordHistory();
      setGameState(prev => {
        const updated = {
          ...prev,
          pendingTaxRequests: (prev.pendingTaxRequests || []).slice(1),
          logHistory: [...prev.logHistory, `PLAYER declines to pay for "${activeTaxRequest.cardName}".`]
        };
        return applyEnactorMutations(updated, iv.onDecline({ controller: beneficiary, subject: taxSubject }), beneficiary, null);
      });
    }
  };

  // Ward {N} (0.2.2 Q4): the player targeted a warded permanent — pay the
  // ward cost and the target lands as if clicked; decline and the spell
  // fizzles (never reaches the stack). The stashed target + targeting shape
  // ride on the request so undo snapshots stay serializable-by-card.
  const activeWardRequest = (gameState?.pendingWardRequests || [])[0] || null;
  const handleWardChoice = (answer) => {
    if (!activeWardRequest) return;
    const { cost, sourceName, targetCard, pendingTargeting } = activeWardRequest;
    const clearRequest = (prev) => ({
      ...prev,
      pendingWardRequests: (prev.pendingWardRequests || []).slice(1)
    });

    if (answer === 'pay') {
      const state = gameStateRef.current || gameState;
      const payment = solveManaPayment(cost, state.playerManaPool, state.playerBattlefield || [], 0, playerSolveCtx(state));
      if (!payment.ok) {
        notifyRule(`You can't pay {${cost.generic}} for the Ward right now — ${payment.reason || 'not enough mana'}.`);
        return; // modal stays open; Decline still available
      }
      recordHistory();
      setGameState(prev => {
        let updated = clearRequest(prev);
        updated.playerBattlefield = applyManaTapPlan(prev.playerBattlefield, payment.tapPlan);
        const newPool = payManaPool(prev.playerManaPool, payment);
        updated.playerManaPool = newPool;
        updated.logHistory = [...updated.logHistory, `PLAYER pays Ward {${cost.generic}} — ${sourceName} may target "${activeWardRequest.cardName}".`];
        return applyTapPlanSacrifices(updated, payment.tapPlan, 'player', { tokensData });
      });
      // Complete the targeting now that ward is paid
      completeTargeting(pendingTargeting, targetCard);
      return;
    }

    // Decline: the spell/ability is countered by the ward
    recordHistory();
    setGameState(prev => ({
      ...clearRequest(prev),
      logHistory: [...prev.logHistory, `[Ward] PLAYER declines to pay {${cost.generic}} — ${sourceName} is countered by "${activeWardRequest.cardName}"'s Ward.`]
    }));
  };
  const handleZoneReturn = (card, to) => {
    if (!zoneBrowser || !sandboxMode || zoneBrowser.side !== 'player') return;
    recordHistory();
    setGameState(prev => {
      const moved = moveCardBetweenZones(prev, card.instanceId, zoneBrowser.zoneName, to, 'player');
      if (moved === prev) return prev;
      const dest = to === 'hand' ? 'Hand' : 'Battlefield';
      return {
        ...moved,
        logHistory: [...moved.logHistory, `Sandbox: PLAYER returns "${card.name}" from the ${zoneBrowser.zoneName} to the ${dest}.`]
      };
    });
  };

  // Graveyard pick completion (0.2.2 Q5; generalised 0.3.1 S3). The chosen
  // card returns to the battlefield or to hand; Reanimate's life cost applies
  // where printed.
  //
  // Play report — and the resolution this pick finishes ends HERE, so a queue
  // parked on it resumes here (`resumeAiQueueIfIdle`), as every other
  // answering handler does. Without it an AI whose turn the pick came in (The
  // Beamtown Bullies, activated in that AI's main phase) stayed parked on
  // "queue owns it" with nothing scheduled to wake it, and the game froze.
  const handleReanimatePickComplete = (pickedCard) => {
    if (!reanimatePick) return;
    const { sourceCardName, lifePerMv, gainPerMv, attachSource, suspectIt, sourceCardId, destination = 'battlefield', tapped = false,
      entryCounter = null, takesInitiative = false, leavesToExile = false } = reanimatePick;
    recordHistory();
    setReanimatePick(null);
    const pickResult = (prev) => {
      const lifeCost = lifePerMv ? (pickedCard.cmc || 0) : 0;
      // 0.7.4 T2 — the gain twin, computed from the PICK the same way the
      // cost is: Sister Hospitaller returning a mana-value-3 creature gains 3.
      const lifeGain = gainPerMv ? (pickedCard.cmc || 0) : 0;
      const mutations = [
        { type: 'LOG_MESSAGE', message: `"${sourceCardName}": PLAYER returns "${pickedCard.name}" from their graveyard to ${destination === 'hand' ? 'their hand' : 'the battlefield'}.` },
        // EDHREC cluster 327 — "… to the battlefield tapped" (Blossoming Tortoise).
        { type: 'MOVE_CARD', cardId: pickedCard.instanceId, to: destination, controller: 'player', ...(tapped && destination === 'battlefield' ? { tapped: true } : {}),
          ...(reanimatePick.riders && destination === 'battlefield' ? { putRiders: reanimatePick.riders } : {}),
          // EDHREC cluster 555 — From the Catacombs' corpse counter and exile replacement.
          ...(entryCounter && destination === 'battlefield' ? { entryCounters: { [entryCounter]: 1 } } : {}),
          ...(leavesToExile && destination === 'battlefield' ? { leavesToExile: { sourceName: sourceCardName } } : {}) }
      ];
      if (lifeCost > 0) {
        mutations.push({ type: 'CHANGE_LIFE', target: 'Player', amount: -lifeCost });
      }
      if (lifeGain > 0) {
        mutations.push(
          { type: 'CHANGE_LIFE', target: 'Player', amount: lifeGain },
          { type: 'LOG_MESSAGE', message: `"${sourceCardName}": PLAYER gains ${lifeGain} life.` });
      }
      // EDHREC cluster 555 — "You take the initiative." (From the Catacombs), once it has returned.
      if (takesInitiative) mutations.push({ type: 'TAKE_INITIATIVE', controller: 'player' });
      const moved = applyEnactorMutations(prev, mutations, 'player', null);
      // EDHREC cluster 237 — "Suspect it." (It Doesn't Add Up): the engine's
      // own verb, applied to the returned creature once it is on the battlefield.
      const applied = suspectIt ? applyMutations(moved, [{ type: 'SUSPECT', cardId: pickedCard.instanceId, sourceName: sourceCardName }], 'player') : moved;
      // 0.7.7 W3 — Necromancy attaches ITSELF to the creature it just
      // returned. Done after the move so the host is on the battlefield to
      // attach to, and stamped the way every other attach is
      // (attachedTo + attachedToName), so the orphan sweep and every
      // host-bound trigger read it correctly.
      if (!attachSource || !sourceCardId) return applied;
      const host = (applied.playerBattlefield || []).find(c => c.instanceId === pickedCard.instanceId);
      if (!host) return applied;
      return {
        ...applied,
        playerBattlefield: (applied.playerBattlefield || []).map(c =>
          c.instanceId === sourceCardId
            ? { ...c, attachedTo: host.instanceId, attachedToName: host.name }
            : c),
        logHistory: [...applied.logHistory,
          `[Aura] "${sourceCardName}" attaches to "${host.name}".`]
      };
    };
    setGameState(prev => {
      const done = pickResult(prev);
      return resumeAiQueueIfIdle(finishSpliceIfIdle(done));
    });
  };
  // Closing the picker without a pick finishes the resolution with nothing
  // returned — and wakes a parked queue the same way.
  const handleReanimatePickClose = () => {
    if (!reanimatePick) return;
    const { sourceCardName } = reanimatePick;
    setReanimatePick(null);
    setGameState(prev => {
      const done = { ...prev, logHistory: [...prev.logHistory, `"${sourceCardName}": PLAYER returns nothing.`] };
      return resumeAiQueueIfIdle(finishSpliceIfIdle(done));
    });
  };

  // --- PREMIUM MTG COMBAT CORE HANDLERS ---

  // 0.7.20 ZC / CR 508.1 — attackers are declared as ONE turn-based action.
  //
  // The Swords button now MARKS a creature (`proposedAttack`) and nothing
  // else: no tap, no attack tax, no trigger. "Confirm Attackers" (or Next
  // Step, or Attack with Everything) turns the marked set into the
  // declaration through engine/attackers.js — legality, tax, tapping, the
  // attack events in order — and stamps `attackersDeclared`, after which the
  // step is an ordinary priority window and the marks can no longer change.
  //
  // Before this a three-creature attack was three declarations, each firing
  // its trigger and opening a priority window before the next was made.
  // Reported live (debug-2026-09-01T14-17-56, entries 1423–1439): Kefka's
  // attack trigger resolved, and the player discarded to it, before the
  // Thopter beside it had even been declared.
  const declareSolveCtxFor = (side) => side === 'player' ? (st) => playerSolveCtx(st) : null;

  /**
   * Declare `entries` for `side` now, through the shared engine function.
   * flushSync so the result (refusals, fired triggers, the new stack) is
   * readable by the caller in the same tick — the 0.6.8 N3 reason; toasts
   * fire outside the updater because StrictMode double-invokes it.
   */
  const commitAttackers = (side, entries) => {
    recordHistory();
    let result = null;
    flushSync(() => {
      setGameState(prev => {
        // 4A (§6.2, CR 508.1d) — the declaration's default defender is handed
        // to the engine so a COMPELLED creature ("attacks each combat if
        // able") that nobody marked joins the swing at the seat the human
        // aimed the rest of the declaration at, rather than at whichever seat
        // comes first in turn order. Undefined at two seats, where there is
        // one. Read from `prev` INSIDE the updater, never from
        // `gameStateRef.current`: the ref lags a `setGameState` in the same
        // tick (architecture rule 11), and this handler is called twice in a
        // row by the "Next Step" path.
        result = declareAttackers(prev, side, entries, {
          tokensData, solveCtxFor: declareSolveCtxFor(side), sandbox: sandboxMode,
          defaultDefender: declarationDefaultFor(prev, side)
        });
        return result.state;
      });
    });
    result?.refused.forEach(r => toast(r.reason, 'warn'));
    result?.fired.forEach(n => toast(`Attack trigger: "${n}" resolves.`, 'trigger'));
    // The declaration is over: the remembered default belongs to it.
    setAttackDefault(null);
    return result;
  };

  // ── Whom does it attack? (§6.4, CR 508.1b / 903.2) ────────────────────────

  // Commander damage rows are keyed by the commander OBJECT's instance id,
  // whose prefix is its owner's seat WITH the underscore (`ai_cmd_…` never
  // matches `ai2_…`) — the same convention engine/threat.js reads.
  const commanderDamageOn = (state, seat, from) => Math.max(0, ...Object.entries(state?.commanderDamage?.[seat] || {})
    .filter(([id, n]) => Number.isFinite(n) && String(id).startsWith(`${from}_`))
    .map(([, n]) => n), 0);

  /**
   * The attack modal's rows: one per LIVE opponent this creature may attack
   * (`canAttackSeat` — CR 508.1c's restrictions through the one predicate),
   * that opponent's planeswalkers indented under it.
   *
   * At two seats the row keeps the string it has always had ("The opponent /
   * Damage hits their life total"), so the 0.3.0 R5 walker prompt is the one
   * the player already knows. From three up it says what a pod player needs
   * to choose between: who they are, their life, what could block, how close
   * your commander is to twenty-one, and what that seat charges to attack.
   */
  const attackTargetRows = (state, side, card) => {
    const statics = computeStatics(state);
    const opponents = opponentsOf(state, side);
    const solo = opponents.length === 1;
    const options = attackOptionsFor(state, side, card, statics);
    return opponents.filter(seat => options.some(o => o.defender === seat)).map(seat => {
      const field = state[zoneKey(seat, 'Battlefield')] || [];
      const untapped = field.filter(c => !c.tapped && !c.attacking
        && effectiveTypeLine(c, statics).toLowerCase().includes('creature')).length;
      const cmd = commanderDamageOn(state, seat, side);
      const tax = attackTaxFor(state, seat);
      const parts = [
        `${state[zoneKey(seat, 'Life')] ?? '?'} life`,
        `${untapped} untapped blocker${untapped === 1 ? '' : 's'}`
      ];
      if (cmd > 0) parts.push(`cmdr ${cmd}/21 from you`);
      if (tax > 0) parts.push(`attacking costs {${tax}}`);
      return {
        seat,
        name: solo ? 'The opponent' : getOpponent(personaFor(seat)).short,
        sub: solo ? `Damage hits their life total${tax > 0 ? ` · attacking costs {${tax}}` : ''}` : parts.join(' · '),
        walkerTax: attackTaxFor(state,seat,true),
        canAttackPlayer: options.some(o => o.defender === seat && !o.walkerId),
        walkers: planeswalkersOn(field).filter(w => options.some(o => o.walkerId === w.instanceId)),
        // EDHREC cluster 544 — the battles this seat protects, on whichever
        // battlefield they are (the attacker's own Siege among them).
        battles: options.filter(o => o.battle && o.defender === seat).map(o => findPermanent(state, o.walkerId)).filter(Boolean)
          .map(hit => ({ card: hit.card, whose: hit.seat === side ? (side === 'player' ? 'yours' : 'its own') : `${seatShortIn(state, hit.seat)}'s` }))
      };
    });
  };

  /** How many things the modal would offer: a seat is a row, and so is each walker. */
  const attackRowCount = (rows) => rows.reduce((n, r) => n + (r.canAttackPlayer === false ? 0 : 1) + (r.walkers || []).length + (r.battles || []).length, 0);

  /**
   * The remembered default defender for THIS combat and THIS seat, or
   * undefined. Stale the moment the turn or the declaring seat changes —
   * a mark carried over from an earlier combat would aim a swing at a seat
   * the player never picked this turn.
   */
  const declarationDefaultFor = (state, side) => {
    const d = attackDefault;
    if (!d || d.side !== side || d.turn !== (state?.turnNumber ?? null)) return undefined;
    if (!opponentsOf(state, side).includes(d.defender)) return undefined;
    return d.defender;
  };

  /** The step and the once-per-combat rule, shared by every declaring surface. */
  const declarationRefusal = (live, side) => {
    if (sandboxMode) return null;
    if (!canDeclareAttackersIn(live, side)) {
      return `Attackers are declared in the declare attackers step — this is ${labelOf(live?.currentPhase)}.`;
    }
    if (live?.attackersDeclared) return 'Attackers have already been declared for this combat.';
    return null;
  };

  const handleDeclareAttacker = (cardId, side, walkerId = undefined, defender = undefined) => {
    const fieldKey = zoneKey(asSeat(side, 'ai'), 'Battlefield');
    const live = gameStateRef.current || gameState;
    const currentCard = live?.[fieldKey]?.find(c => c.instanceId === cardId);
    if (!currentCard) return;

    // A creature already DECLARED cannot be taken back — the declaration was
    // one action (CR 508.1) and its tax and triggers have happened. Sandbox
    // keeps the old untap-and-clear so a misclick there stays recoverable.
    if (currentCard.attacking) {
      if (!sandboxMode) {
        notifyRule(`"${currentCard.name}" is already attacking — attackers were declared for this combat.`);
        return;
      }
      recordHistory();
      setGameState(prev => {
        const st = computeStatics(prev);
        return {
          ...prev,
          [fieldKey]: prev[fieldKey].map(c => c.instanceId === cardId
            ? { ...c, attacking: false, attackingWalkerId: undefined, attackingPlayer: undefined, tapped: hasKeywordWithStatics(c, 'vigilance', st) ? c.tapped : false, blocking: null, blockedBy: [] }
            : c),
          logHistory: [...prev.logHistory, `Combat: ${side.toUpperCase()} cancels attack of "${currentCard.name}" (sandbox).`]
        };
      });
      return;
    }

    // Marking a proposal: the step, the once-per-combat rule, then the
    // creature. Unmarking is always allowed.
    if (!currentCard.proposedAttack) {
      const refusal = declarationRefusal(live, side);
      if (refusal) {
        notifyRule(refusal);
        return;
      }
      if (!sandboxMode) {
        // 0.6.3 — with the statics map, so an Equipment's granted haste counts.
        const legality = canDeclareAttacker(currentCard, computeStatics(live));
        if (!legality.ok) {
          notifyRule(legality.reason);
          return;
        }
        // EDHREC cluster 132 — a cap on the whole combat (Silent Arbiter)
        // refuses the mark; a cap on one target is checked as it is declared.
        const capped = attackLimitError(liveAttackLimits(live).filter(l => l.scope === 'all'),
          (live[fieldKey] || []).filter(c => c.proposedAttack).map(() => ({ defender: null, walkerId: null })), { defender: null, walkerId: null });
        if (capped) {
          notifyRule(capped);
          return;
        }
      }
      // 0.3.0 R5 / 4A §6.4 — WHAT is it attacking? One question, asked
      // whenever there is more than one answer: a planeswalker on the sole
      // opponent's board (0.3.0's case, unchanged), or — from three seats up
      // — which opponent at all (CR 508.1b: each attacking creature attacks
      // one player or planeswalker, chosen as it is declared).
      //
      // At two seats with no walker the list is one row and nothing opens:
      // today's flow, click for click.
      if (walkerId === undefined && defender === undefined) {
        const rows = attackTargetRows(live, side, currentCard);
        if (rows.length === 0) {
          notifyRule(`"${currentCard.name}" has no opponent it can attack.`);
          return;
        }
        // The declaration's remembered default (the modal's tick): later
        // Swords clicks take it silently. Never at two seats — there the
        // tick is not offered, and the walker prompt must still open.
        const remembered = rows.length > 1 && attackDefault?.sticky
          ? declarationDefaultFor(live, side) : undefined;
        if (remembered && rows.some(r => r.seat === remembered && r.canAttackPlayer !== false)) {
          defender = remembered;
        } else if (attackRowCount(rows) > 1) {
          setAttackTarget({ cardId, side, attackerName: currentCard.name, rows });
          return;
        } else if (rows[0].canAttackPlayer === false) {
          defender = rows[0].seat;
          walkerId = (rows[0].walkers[0] || rows[0].battles[0].card).instanceId;
        } else if (opponentsOf(live, side).length > 1) {
          // One attackable seat out of several (a restriction ruled the
          // others out): nothing to ask, but the choice is still recorded.
          // At TWO seats nothing is stamped — `defenderOf` reads the sole
          // live opponent and the mark is byte-identical to what it was.
          defender = rows[0].seat;
        }
      }
    }

    recordHistory();
    setGameState(prev => toggleProposedAttacker(prev, side, cardId, { walkerId, defender }));
  };

  /** The marked set becomes the declaration — with nothing marked, "no attackers". */
  const handleConfirmAttackers = (side) => {
    const live = gameStateRef.current || gameState;
    const refusal = declarationRefusal(live, side);
    if (refusal) {
      notifyRule(refusal);
      return;
    }
    // 4A — the mark carries BOTH halves of "what is it attacking": the walker
    // (0.3.0 R5) and, from three seats up, the seat (§6.4's modal answer);
    // EDHREC cluster 121 — and the band the marked creature was put in.
    // 0.51.0 — built by engine/attackers.js, the one builder "Next Step"
    // shares.
    // EDHREC cluster 535 — a creature that can't attack alone (Loyal Pegasus,
    // Toby's Beast), marked with nothing to attack beside it: the press is
    // refused with the reason and the marks stay, so the declaration is not
    // spent on an attack that cannot be made (CR 508.1c).
    if (!sandboxMode) {
      const dry = declareAttackers(live, side, proposedDeclarationEntries(live, side), {
        tokensData, solveCtxFor: declareSolveCtxFor(side), defaultDefender: declarationDefaultFor(live, side)
      });
      const lone = dry.declared.length === 0 && dry.refused.find(r => /can't attack alone\.$/.test(r.reason));
      if (lone) { notifyRule(lone.reason); return; }
    }
    commitAttackers(side, proposedDeclarationEntries(live, side));
  };

  // EDHREC cluster 121 — "Band" bands the marked attackers not yet in a band.
  const handleBandAttackers = (side) => {
    const live = gameStateRef.current || gameState;
    const { problem } = proposedBandCandidates(live, side);
    if (problem) { notifyRule(`No band — ${problem}.`); return; }
    recordHistory();
    setGameState(prev => bandProposedAttackers(prev, side));
  };

  const handleBlockAttacker = (blockerId, attackerId) => {
    recordHistory();
    // Wave-4 fix pass, round 2 — the refusal is COMPUTED inside the updater
    // (against the freshest `prev`), TOASTED outside it, and the updater is
    // FLUSHED so that "outside it" still means "in this tick".
    //
    // Round 1 moved the toast out and left the flush behind, which silently
    // deleted it: `recordHistory()` above has already scheduled an update on
    // this fiber, so React skips its eager-state path and runs this updater
    // during the LATER render — `refusal` was still null on the line that
    // reads it, and a refused block reached the game log and nothing else.
    // `flushSync` is what `commitAttackers` uses for exactly this shape and
    // exactly this reason. Toasting outside the updater is also what keeps
    // StrictMode's double-invoke from showing every refusal twice, which is
    // why `declErr` — the illegal-block message, which DID double — is
    // hoisted the same way rather than fired in there.
    let refusal = null;
    flushSync(() => {
      setGameState(prev => {
        // 4A — both cards through `findPermanent` rather than "is it on the
        // player's field, then the other one is on the AI's": at a pod the
        // attacker may be on a third seat's board and the pair of fields is
        // not a two-way choice.
        const blockerAt = findPermanent(prev, blockerId);
        const attackerAt = findPermanent(prev, attackerId);
        if (!blockerAt || !attackerAt || blockerAt.seat === attackerAt.seat) return prev;
        const blockerFieldKey = zoneKey(blockerAt.seat, 'Battlefield');
        const attackerFieldKey = zoneKey(attackerAt.seat, 'Battlefield');

        const blocker = blockerAt.card;
        const attacker = attackerAt.card;
        if(blockChooserFor(prev,blockerAt.seat)!==blockerAt.seat){
          refusal=`${labelFor(blockChooserFor(prev,blockerAt.seat))} chooses these blockers with Berserker's Frenzy.`;return prev;
        }

        // CR 509.1a — ONLY THE ATTACKED PLAYER'S CREATURES MAY BLOCK. At two
        // seats this cannot fire: the sole opponent is the defender of every
        // attacker. At a pod it is the commonest mistake there is — the swing
        // aimed at Liliana looks exactly like the swing aimed at you.
        const aimedAt = defenderOf(prev, attacker, attackerAt.seat);
        if (aimedAt !== blockerAt.seat) {
          refusal = `"${attacker.name}" is attacking ${seatShortIn(prev, aimedAt)}, not ${seatShortIn(prev, blockerAt.seat)}.`;
          return {
            ...prev,
            logHistory: [...prev.logHistory, `Combat: illegal block refused — ${refusal}`]
          };
        }

        // CR 101.4b (§6.3, §0.4 R16) — and only IN ITS OWN WINDOW. Several
        // defenders declare in APNAP order and a later one is entitled to see
        // the earlier declarations, so a seat whose window has not opened yet
        // may not assign. A pod-only refusal: at two seats there is one window
        // and `pendingSeat` is the blocker's own seat throughout it, so this
        // cannot fire — the two-seat click path is untouched. Blocks are still
        // editable after the window closes (`pendingSeat` null), which is what
        // two seats have always allowed.
        if (liveSeats(prev).length > 2) {
          const win = blockWindowOf(prev);
          if (win.pendingSeat && win.pendingSeat !== blockerAt.seat) {
            const who = seatShortIn(prev, win.pendingSeat);
            refusal = `Blocks are declared in turn — ${who === 'you' ? 'you have' : `${who} has`} not declared yet.`;
            return {
              ...prev,
              logHistory: [...prev.logHistory, `Combat: block refused out of turn — ${refusal}`]
            };
          }
        }

        // Refuse an illegal block HERE, where the player is making it — not
        // three clicks later at "Resolve Damage & Clash". Reported live: a
        // single creature was allowed to block a menace attacker, logged as a
        // successful block, and only rejected at damage time by an alert() that
        // never reached the game log. Sits inside handleBlockAttacker rather
        // than the click handler so the scripted path gets it too.
        const declErr = blockDeclarationError(attacker, blocker, {
          currentBlockerIds: attacker.blockedBy || [],
          sideCreatures: prev[blockerFieldKey],
          // 0.6.0 E6 — a statics-granted "can't be blocked" (Aqueous Form on
          // the attacker) must refuse the block at declaration too.
          staticsMap: computeStatics(prev),
          // 0.7.1 Q6 — landwalk is not a property of the two creatures alone.
          // The BLOCKER's own battlefield is the defending player's board.
          defendingField: prev[blockerFieldKey]
        });
        if (declErr) {
          refusal = declErr;
          return {
            ...prev,
            logHistory: [...prev.logHistory, `Combat: illegal block refused — ${declErr}`]
          };
        }
        // EDHREC cluster 132 — the combat's block room (Silent Arbiter,
        // Mirri): a NEW blocker past it is refused; moving one is not.
        if (!blocker.blocking) {
          const mine = (prev[blockerFieldKey] || []).filter(c => c.blocking).length;
          let capped = blockRoomError(prev, blockerAt.seat, mine + 1);
          // A block that needs N creatures (menace, Pathrazer of Ulamog) the
          // room can never complete is refused at its first blocker.
          if (!capped) {
            const { room, name } = blockRoomFor(prev, blockerAt.seat);
            const need = minBlockersFor(attacker, computeStatics(prev)) - (attacker.blockedBy || []).length;
            if (Number.isFinite(room) && need > room - mine)
              capped = `"${attacker.name}" needs ${need} more blocker${need === 1 ? '' : 's'}, and "${name}" leaves room for ${Math.max(0, room - mine)} this combat.`;
          }
          if (capped) {
            refusal = capped;
            return { ...prev, logHistory: [...prev.logHistory, `Combat: illegal block refused — ${capped}`] };
          }
        }

        // Update blocker
        const updatedBlockers = prev[blockerFieldKey].map(c => {
          if (c.instanceId === blockerId) {
            return { ...c, blocking: attackerId };
          }
          return c;
        });

        // Update attacker
        const updatedAttackers = prev[attackerFieldKey].map(c => {
          if (c.instanceId === attackerId) {
            const blockedBy = c.blockedBy || [];
            if (!blockedBy.includes(blockerId)) {
              return { ...c, blockedBy: [...blockedBy, blockerId] };
            }
          }
          return c;
        });

        return {
          ...prev,
          [blockerFieldKey]: updatedBlockers,
          [attackerFieldKey]: updatedAttackers,
          logHistory: [...prev.logHistory, `Combat: "${blocker.name}" blocks "${attacker.name}"`]
        };
      });
    });
    if (refusal) toast(refusal, 'error');
  };

  /**
   * The HUMAN's block window closes (§6.3, CR 509.1a / 101.4b, §0.4 R16).
   *
   * Wave-4 fix pass — the missing half of §6.3. An AI seat's declaration is
   * stamped by `handleAiDeclareBlockers`; the human's was stamped by nothing
   * at all, so in a pod where the human was one of the attacked seats
   * `blockWindowOf(state).pendingSeat` named the human's own seat forever,
   * the aggregate never flipped, and "Resolve Damage & Clash" — the only
   * control that advances combat — stayed disabled. This is the press.
   *
   * Play report 2026-10-27 — not pod-only any more (the note said it was):
   * the combat bar draws "Confirm Blocks" for the human's window at two
   * seats as well, and so does the stack panel while a stack hides the bar
   * (`owedDeclarationOf`). It is the ONLY way a human's own window closes;
   * the AI block timer leaves it alone.
   */
  const handleConfirmBlocks = (seat) => {
    const live=gameStateRef.current||gameState;
    if(blockChooserFor(live,seat)!==seat){setGameState(prev=>beginChosenBlocks(prev,seat,{tokensData}));return;}
    const problem=blockPlanProblem(live,seat,currentBlockPlan(live,seat));
    if(problem){notifyRule(problem);return;}
    setGameState(prev => {
      if (blockWindowOf(prev).pendingSeat !== seat) return prev;
      if(blockPlanProblem(prev,seat,currentBlockPlan(prev,seat)))return prev;
      return confirmBlockPlan(prev,seat,currentBlockPlan(prev,seat),seat,{tokensData});
    });
  };

  const handleCancelBlock = (blockerId) => {
    recordHistory();
    setGameState(prev => {
      // 4A — the same `findPermanent` pair: the attacker this blocker was
      // assigned to may sit on any seat's board.
      const blockerAt = findPermanent(prev, blockerId);
      if (!blockerAt?.card?.blocking) return prev;
      const blockerFieldKey = zoneKey(blockerAt.seat, 'Battlefield');
      const blocker = blockerAt.card;

      const attackerId = blocker.blocking;
      const attackerAt = findPermanent(prev, attackerId);
      const attacker = attackerAt?.card || null;

      const updatedBlockers = prev[blockerFieldKey].map(c => {
        if (c.instanceId === blockerId) {
          return { ...c, blocking: null };
        }
        return c;
      });

      const attackerName = attacker ? attacker.name : 'Unknown';

      const next = {
        ...prev,
        [blockerFieldKey]: updatedBlockers,
        logHistory: [...prev.logHistory, `Combat: "${blocker.name}" stops blocking "${attackerName}"`]
      };
      // The attacker is gone (it died to a trick, or the blocker was pointed
      // at something that has left): the blocker is still released, and
      // nothing else needs touching. Before 4A the field it would have been
      // on was guessed as "the other side", which is not a question with an
      // answer at a pod.
      if (attackerAt) {
        next[zoneKey(attackerAt.seat, 'Battlefield')] = prev[zoneKey(attackerAt.seat, 'Battlefield')].map(c =>
          (c.instanceId === attackerId
            ? { ...c, blockedBy: (c.blockedBy || []).filter(id => id !== blockerId) }
            : c));
      }
      return next;
    });
  };

  const handleBlockTargetSelected = (targetAttackerId) => {
    if (!activeBlockingCreatureId) return;
    // Clicking the armed blocker again backs out of the pick, which is the
    // only way to change your mind without assigning something first.
    if (targetAttackerId === activeBlockingCreatureId) {
      setActiveBlockingCreatureId(null);
      return;
    }

    // 4A — the armed blocker's own seat through `findPermanent`; "the enemy
    // field" is every OTHER seat's board, not the one other side.
    const armedAt = findPermanent(gameState, activeBlockingCreatureId);
    if (!armedAt) return;
    const ownField = gameState[zoneKey(armedAt.seat, 'Battlefield')] || [];
    const clickedAt = findPermanent(gameState, targetAttackerId);
    const clicked = clickedAt?.card;
    if (!clicked) return;

    // SAME SIDE. Reported live: with a blocker pending, every click on the
    // board was read as choosing an attacker, so clicking one of your OWN
    // creatures answered "You can only block creatures that are currently
    // attacking!" — an error about the wrong thing entirely, and the message
    // that made the original Harald report so confusing to read back.
    //
    // Clicking your own creature is not a mistake worth an error: it is what
    // you do when you meant to assign a different blocker. So switch to it,
    // the way Arena does, and only say something when it cannot block at all.
    if (ownField.some(c => c.instanceId === targetAttackerId)) {
      // 0.7.12 Z7 — through the statics map: a permanent that a static has
      // stopped being a creature is a land or a rock for this purpose.
      const isCreature = effectiveTypeLine(clicked, computeStatics(gameState))
        .toLowerCase().includes('creature');
      if (!isCreature) return;      // a land or rock: just ignore the click
      if (clicked.blocking) {
        handleCancelBlock(targetAttackerId);
        setActiveBlockingCreatureId(null);
        return;
      }
      setActiveBlockingCreatureId(targetAttackerId);
      addLog(`System: Select an attacking creature for "${clicked.name}" to block.`);
      return;
    }

    // Opposing side: it has to actually be attacking.
    if (!clicked.attacking) {
      const blockerName = ownField.find(c => c.instanceId === activeBlockingCreatureId)?.name || 'That creature';
      addLog(`System: "${clicked.name}" is not attacking, so "${blockerName}" cannot block it.`);
      toast(`"${clicked.name}" is not attacking.`, 'info');
      return;   // keep the blocker armed rather than silently dropping the pick
    }

    handleBlockAttacker(activeBlockingCreatureId, targetAttackerId);
    setActiveBlockingCreatureId(null);
  };

  // 0.51.0 — returns false when refused, true when the seat's declaration was
  // made (or handed to whoever chooses its blockers).
  const handleAiDeclareBlockers = ({ seat = 'ai' } = {}) => {
    const live=gameStateRef.current||gameState;
    // 0.51.0 — CR 509.1a: a seat declares blockers in the declare blockers
    // step, in its turn of the APNAP order, and at no other moment. The old
    // dashboard offered "AI Declare Blockers" in every combat step of the
    // human's turn, and a press before the declaration stamped the seat's
    // blocks as declared with nothing to block (`recordBlocksDeclared` over
    // no attackers), so when the attack came its window never opened and the
    // AI never blocked. The automatic declaration already asks exactly this,
    // so its path is unchanged; sandbox keeps the any-time tool.
    if (!sandboxMode && (normalizeStep(live?.currentPhase) !== 'declareBlockers' || blockWindowOf(live).pendingSeat !== seat)) return false;
    if(blockTaxFor(live)>0||blockChooserFor(live,seat)!==seat){setGameState(prev=>beginChosenBlocks(prev,seat,{tokensData}));return true;}
    recordHistory();
    // 0.8.0 S2 — on the mirror when the defending AI sits in the player's
    // seat; the assignment below then reads its creatures as the "ai" side.
    // Every exit stamps `blocksDeclared`, so the combat effect asks once.
    setSeatState(seat, prev => {
      // 3A / CR 509.1a (§6.3) — on the view the defending seat is `ai`; the
      // creatures it may block are the ACTIVE seat's attackers AIMED AT it
      // (`attackersAimedAt`, the stored defender — at two seats every attacker
      // on the player's field, as before). Its declaration is recorded in
      // `blocksDeclaredBy` (the view's `ai`, the real seat on the way back),
      // and `blocksDeclared` — the aggregate — when every attacked seat has
      // declared; at two seats both flags in the same exit.
      const attackerSeat = prev.activePlayer;
      const attackerKey = zoneKey(attackerSeat, 'Battlefield');
      const aimedAtMe = new Set(attackersAimedAt(prev, 'ai').map(c => c.instanceId));
      // Wave-4 fix pass — the same pure dual the human's "Confirm Blocks"
      // press uses (`recordBlocksDeclared`, services/tableSeats.js), so the
      // two writers cannot drift; the numbers it returns here are exactly
      // the ones this updater computed inline before.
      const declared = recordBlocksDeclared(prev, 'ai');
      let updatedAiBattlefield = prev.aiBattlefield.map(c => ({ ...c }));
      let updatedPlayerBattlefield = (prev[attackerKey] || []).map(c => ({ ...c, blockedBy: c.blockedBy || [] }));
      const logs = [...prev.logHistory, "AI is declaring blockers..."];

      // 0.7.12 Z7 — creature-ness read through the statics map, so a permanent
      // a static has stopped BEING a creature is not offered as a blocker.
      // Reported live: Arixmethes, Slumbering Isle — "isn't a creature as long
      // as it has a slumber counter on it" — blocked a Fyndhorn Elves as a
      // 12/12. The map is computed once here and handed to assignAiBlocks
      // below, which was already building its own.
      const blockStatics = computeStatics(prev);
      const potentialBlockers = updatedAiBattlefield.filter(c => 
        !c.tapped && 
        effectiveTypeLine(c, blockStatics).toLowerCase().includes('creature') && 
        !c.attacking && 
        !c.blocking
      );

      const playerAttackers = updatedPlayerBattlefield.filter(c => c.attacking && aimedAtMe.has(c.instanceId));

      if (playerAttackers.length === 0) {
        logs.push("AI: No attackers declared by player to block.");
        return { ...prev, ...declared, logHistory: logs };
      }

      if (potentialBlockers.length === 0) {
        logs.push("AI: No untapped creatures available to block.");
        return { ...prev, ...declared, logHistory: logs };
      }

      // 0.6.3 H5 — the assignment lives in services/combat.js now, behind the
      // same predicates the damage step re-checks it with. It used to decide
      // legality here with `rulesText.includes('flying'|'reach'|'menace')`,
      // which 0.6.3 H1 turned into a hard stall: under Eldrazi Monument the AI
      // blocked two fliers with ground Bears and the damage step then refused
      // blocks the PLAYER never made.
      let { assignments: attackerBlockers, logs: blockLogs } = assignAiBlocks({
        attackers: playerAttackers,
        blockers: potentialBlockers,
        aiLife: prev.aiLife,
        staticsMap: blockStatics,
        // 0.7.1 Q6 — the AI is the defending player here, so landwalk reads its
        // WHOLE battlefield and not just the creatures it could block with.
        // `potentialBlockers` is filtered to untapped creatures; a Swamp is
        // neither, and swampwalk is about the Swamp.
        defendingField: prev.aiBattlefield,
        // EDHREC cluster 132 — Silent Arbiter, Mirri: the combat's block room.
        maxBlockers: blockRoomFor(prev, 'ai', blockStatics).room
      });
      logs.push(...blockLogs);
      // EDHREC cluster 535 — every declaration is held to the requirements
      // and restrictions (a printed "must be blocked if able", a lure for the
      // turn, "can't block alone"), not only a creature told to block.
      {
        const plan=Object.entries(attackerBlockers).flatMap(([attackerId,ids])=>ids.map(blockerId=>({blockerId,attackerId})));
        if(blockPlanProblem(prev,'ai',plan)){
          attackerBlockers={};for(const pair of requiredBlockPlan(prev,'ai').assignments)(attackerBlockers[pair.attackerId]||=[]).push(pair.blockerId);
          logs.push('[Combat] AI obeys its creatures’ blocking requirements.');
        }
      }

      // Update AI battlefield blockers list
      updatedAiBattlefield = updatedAiBattlefield.map(c => {
        let blockingAttackerId = null;
        for (const [attackerId, blockerIds] of Object.entries(attackerBlockers)) {
          if (blockerIds.includes(c.instanceId)) {
            blockingAttackerId = attackerId;
            break;
          }
        }
        return { ...c, blocking: blockingAttackerId };
      });

      // Update the attacking field's blockedBy lists — only for the attackers
      // aimed at THIS seat; an earlier defender's blocks (CR 101.4b) stay.
      updatedPlayerBattlefield = updatedPlayerBattlefield.map(c => {
        if (!aimedAtMe.has(c.instanceId)) return c;
        const blockers = attackerBlockers[c.instanceId] || [];
        return { ...c, blockedBy: blockers };
      });

      return {
        ...prev,
        ...declared,
        aiBattlefield: updatedAiBattlefield,
        [attackerKey]: updatedPlayerBattlefield,
        logHistory: logs
      };
    });
    return true;
  };

  // Four-seat series 3A (§9.3) — the answer to a `choosePlayer` request (a
  // rung's, parked by the funnel above, or 3E's applier's): the chosen seat
  // goes back through `resumeRequest`; the resumer re-enters the rung with
  // `chosenSeat` (or applies the parked batch's rest) and pops the item.
  const handlePlayerChoice = (seatId) => {
    recordHistory();
    setGameState(prev => {
      const req = prev.pendingPlayerChoice;
      if (!req) return prev;
      const among = Array.isArray(req.among) ? req.among : [];
      const chosen = among.includes(seatId) ? seatId : (among[0] ?? null);
      return resumeAiQueueIfIdle(finishSpliceIfIdle(resumeRequest({
        ...prev,
        logHistory: [...prev.logHistory, `"${req.sourceCardName || 'Choose a player'}": PLAYER chooses ${chosen === 'player' ? 'themselves' : labelFor(chosen)}.`]
      }, req, chosen, { tokensData }).state));
    });
  };

  // Legacy callers may supply an order preference. The engine now asks for
  // explicit damage amounts; React click events are never option objects.
  const handleResolveCombatDamage = (maybeOrder = null) => {
    const live=gameStateRef.current||gameState;
    if (!sandboxMode) {
      const pendingSeat = blockWindowOf(live).pendingSeat;
      if (pendingSeat) {
        if (seatIsHuman(live, blockChooserFor(live, pendingSeat))) handleConfirmBlocks(pendingSeat);
        return;
      }
      passPriorityFor('player');
      return;
    }

    for(const seat of blockWindowOf(live).attacked){
      if(!(live[zoneKey(seat,'Battlefield')]||[]).some(c=>c.mustBlockThisTurn)&&!blockLimitLive(live,seat))continue;
      const problem=blockPlanProblem(live,seat,currentBlockPlan(live,seat));
      if(problem&&!live.blocksDeclared){notifyRule(problem);return;}
    }
    const unpaid=blockWindowOf(live).pendingSeat;
    if(unpaid&&blockTaxFor(live)>0){handleConfirmBlocks(unpaid);return;}
    const damageOrder = (maybeOrder && typeof maybeOrder === 'object' && !maybeOrder.nativeEvent && !maybeOrder.target)
      ? maybeOrder
      : null;
    // Validate blocks before resolving combat damage!
    // 4A (§6.5) — ONE PAIR AT A TIME. A block is legal or not against the
    // board of the seat that DECLARED it (landwalk, menace, "can't be
    // blocked"), and at a pod that is not "the other side": every (attacking
    // seat, attacked seat) pair is checked against the attacked seat's own
    // field. At two seats the pairs are (player → ai) and (ai → player) in
    // that order, so the errors and their labels are what they were.
    const combatPairs = [];
    seatsOf(gameState).forEach(attackerSeat => {
      const attacking = (gameState[zoneKey(attackerSeat, 'Battlefield')] || []).filter(c => c.attacking);
      if (attacking.length === 0) return;
      liveSeats(gameState).forEach(defenderSeat => {
        if (defenderSeat === attackerSeat) return;
        const aimed = attacking.filter(c => defenderOf(gameState, c, attackerSeat) === defenderSeat);
        if (aimed.length > 0) combatPairs.push({ attackerSeat, defenderSeat, attackers: aimed });
      });
    });
    /** "Your" / "AI's" / "AI2's" — the two-seat strings, verbatim. */
    const attackerLabel = (seat) => ATTACKER_LABELS[seat] || `${labelFor(seat)}'s`;

    // The same predicates the DECLARATION check uses (services/combat.js), so
    // the two can never disagree about what is legal. They also replace a raw
    // `rulesText.includes('menace')`, which fired on any card that merely
    // mentions the word.
    const blockErrors = [];
    const resolveStatics = computeStatics(gameState);   // E6: granted evasion
    const checkSide = (attackers, blockerField, label) => {
      attackers.forEach(attacker => {
        const blockerIds = attacker.blockedBy || [];
        const menace = menaceError(attacker, blockerIds.length, resolveStatics);
        if (menace) blockErrors.push(`${label} ${menace}`);
        blockerIds.forEach(blockerId => {
          const blocker = blockerField.find(c => c.instanceId === blockerId);
          if (!blocker) return;
          const pair = blockPairError(attacker, blocker, resolveStatics, { defendingField: blockerField, atDamage: true });
          if (pair) blockErrors.push(`${label} ${pair}`);
        });
      });
    };
    combatPairs.forEach(({ attackerSeat, defenderSeat, attackers }) =>
      checkSide(attackers, gameState[zoneKey(defenderSeat, 'Battlefield')] || [], attackerLabel(attackerSeat)));

    if (blockErrors.length > 0) {
      // Into the GAME LOG as well as the alert. The alert was the only place
      // this reason ever appeared, so it was absent from every debug capture —
      // which is precisely why the Harald report could not be diagnosed from
      // the log the player saved.
      setGameState(prev => ({
        ...prev,
        logHistory: [...prev.logHistory,
          ...blockErrors.map(e => `Combat: illegal block — ${e}`),
          'Combat: damage not resolved. Correct the blocks and try again.']
      }));
      toast(blockErrors[0], 'error');
      // 0.8.0 S2 — a modal alert would freeze an automated table; the log
      // and the toast already carry the reason.
      if (!seatIsAi(gameState, 'player')) {
        alert(`Illegal Blocks Declared:\n\n${blockErrors.join('\n')}\n\nPlease correct the blocks before resolving combat damage.`);
      }
      return;
    }

    // The engine gathers damage allocations after any as-unblocked choice.
    recordHistory();
    // 2C — the damage step itself is `services/combatResolve.js`: one
    // `resolveCombatSide` call per (attacking seat, attacked seat) pair,
    // merged per seat, one batch per CR 510 damage step. What follows is the
    // trigger tail — it toasts, so it stays here — run once per batch, per
    // pair, in the order the inline block ran it.
    setGameState(prev => resolveCombatDamageStep(prev, { damageOrder }, {
      tokensData, onTrigger: message => toast(message, 'trigger')
    }));

    setActiveBlockingCreatureId(null);
  };

  // "Attack with everything": every creature that could legally attack,
  // declared in one action. A walker on the other side is not aimed at from
  // here — mark creatures individually to attack a planeswalker.
  const handleDeclareAllAttackers = (side, defender = undefined) => {
    const live = gameStateRef.current || gameState;
    const refusal = declarationRefusal(live, side);
    if (refusal) {
      notifyRule(refusal);
      return;
    }
    // 0.6.3 — say what actually happened rather than declaring nothing with
    // a confident line: a board with nothing able to swing is a refusal, not
    // a declaration of no attackers.
    const viable = viableAttackers(live, side);
    // 0.51.0 — each mark keeps its band (`attackAllEntries`): a band formed
    // with "Band (n)" was dropped when "Attack with all" declared.
    const entries = attackAllEntries(live, side, viable);
    if (entries.length === 0) {
      notifyRule(`${side === 'player' ? 'You have' : 'The AI has'} no creature able to attack right now.`);
      return;
    }
    // 4A (§6.4) — "everything" at a pod is one question, ONCE, in bulk: which
    // opponent does the whole swing go at? Asked only when some creature has
    // no answer yet (a marked one carries its own, and the tick's default
    // answers for the rest), and never at two seats, where there is nothing
    // to choose. A walker is not offered here — the bulk button never aimed
    // at one, and "mark it individually" is still how you do that.
    if (defender === undefined && opponentsOf(live, side).length > 1) {
      const remembered = attackDefault?.sticky ? declarationDefaultFor(live, side) : undefined;
      const unanswered = viable.filter(c => !c.proposedDefender && !c.proposedWalkerId);
      if (unanswered.length > 0 && !remembered) {
        const rows = attackTargetRows(live, side, unanswered[0]).map(r => ({ ...r, walkers: [], battles: [] })).filter(r => r.canAttackPlayer !== false);
        if (rows.length > 1) {
          setAttackTarget({
            cardId: null, side, bulk: true,
            attackerName: `${unanswered.length} attacker${unanswered.length === 1 ? '' : 's'}`,
            rows
          });
          return;
        }
        defender = rows[0]?.seat;
      } else {
        defender = remembered;
      }
    }
    if (defender) {
      entries.forEach(e => { if (!e.defender && !e.walkerId) e.defender = defender; });
    }
    commitAttackers(side, entries);
  };

  const handleClearAttackers = (side) => {
    const live = gameStateRef.current || gameState;
    if (live?.attackersDeclared && !sandboxMode) {
      notifyRule('Attackers have already been declared for this combat — a declaration cannot be withdrawn.');
      return;
    }
    recordHistory();
    setGameState(prev => {
      const next = clearProposedAttackers(prev, side);
      if (!sandboxMode) return next;
      // Sandbox: declared attackers come back too, untapping the non-vigilant
      // (0.6.3 — vigilance through statics, the same answer the declare path
      // uses).
      // 0.51.0 — the seat's own field: the bar's "Clear AI Attackers" now
      // acts for whichever AI seat is attacking, and at a pod that is not
      // always `ai`.
      const fieldKey = zoneKey(side, 'Battlefield');
      if (!(next[fieldKey] || []).some(c => c.attacking)) return next;
      const clearStatics = computeStatics(next);
      return {
        ...next,
        [fieldKey]: next[fieldKey].map(c => c.attacking
          ? {
            ...c, attacking: false, attackingWalkerId: undefined, attackingPlayer: undefined,
            tapped: hasKeywordWithStatics(c, 'vigilance', clearStatics) ? c.tapped : false,
            blocking: null, blockedBy: []
          }
          : c),
        logHistory: [...next.logHistory, `Combat: ${side.toUpperCase()} clears all declared attackers (sandbox).`]
      };
    });
  };

  const handleBattlefieldCardAction = (card, actionType, side) => {
    if (gameState?.isSearchingLibrary) return;
    const { instanceId } = card;

    if (actionType === 'attack') {
      handleDeclareAttacker(instanceId, side);
    } else if (actionType === 'block') {
      if (card.blocking) {
        // Undo: an assignment is cancelled by clicking its blocker again, and
        // the line disappears with it. Blocks stay editable right up until
        // damage is resolved.
        handleCancelBlock(instanceId);
      } else if (activeBlockingCreatureId === instanceId) {
        // Clicking the pending blocker again backs out of choosing a target,
        // rather than re-arming the same pick and looking like nothing
        // happened.
        setActiveBlockingCreatureId(null);
        addLog(`System: "${card.name}" is no longer being assigned to block.`);
      } else {
        setActiveBlockingCreatureId(instanceId);
        addLog(`System: Select an attacking creature for "${card.name}" to block.`);
      }
    }
  };

  // --- Aura grouping (0.2.1 P4) ---
  // Auras attached to a host permanent render nested beneath it, not as
  // standalone cards. Curses (attachedToPlayer) stay in the top-level list on
  // their controller's side (they sit on the battlefield per the real rule).
  // 0.9.0 W1 1G — the lanes' own copy of this split (the land/non-land
  // filter, the attachment map across every field, the side of a permanent)
  // lives in SeatLane.jsx; this one feeds the block-assignment lines below.
  const isAttachedAura = (c) => isAura(c) && !!c.attachedTo;
  // Attached equipment nests under its host exactly like an aura
  const isAttachedEquipment = (c) => isEquipment(c) && !!c.attachedTo;
  // Top-level permanents = everything EXCEPT auras/equipment attached to a host
  const topLevel = (cards) => (cards || []).filter(c => !isAttachedAura(c) && !isAttachedEquipment(c));

  // 0.4.3 — every declared block, as blocker → attacker, for the assignment
  // lines. Read from BOTH battlefields because either side can be blocking.
  // Derived during render rather than stored: `blocking` is already the single
  // source of truth and a second copy would drift out of sync with cancels.
  const blockAssignmentPairs = [
    ...topLevel(playerBattlefield || []),
    ...topLevel(aiBattlefield || [])
  ]
    .filter(c => c.blocking)
    .map(c => ({ blockerId: c.instanceId, attackerId: c.blocking }));

  // ── 4A: the combat HUD's reads (§6.3, §6.4, §0.4 M21) ────────────────────
  //
  // All derived during render from the board, like the block lines above: the
  // stored defender (`defenderOf`) is the single source of truth for "whom is
  // this attacking", and nothing here decides anything.
  const podTable = !!gameState && liveSeats(gameState).length > 2;
  const combatWindow = gameState ? blockWindowOf(gameState) : { attackerSeat: null, attacked: [], pendingSeat: null, humanInvolved: false };
  // Confirm owed blocks, then pass through the ordinary response round.
  // Review of the play report 2026-10-27 fix — `blockWindowOf` does not read
  // the step: once attackers are declared at the human its pendingSeat is
  // 'player' in declare attackers already, where the ribbon said "Waiting for
  // your blocks" over the new stop that asks the human to answer an attacker
  // first. The window is the declare blockers step's.
  const podBlockWindow = !sandboxMode && normalizeStep(currentPhase) === 'declareBlockers' && !!combatWindow.pendingSeat ? combatWindow.pendingSeat : null;
  const blockConfirmSeat = podBlockWindow && seatIsHuman(gameState, podBlockWindow) ? podBlockWindow : null;
  // Round 3 of the fix pass (verifier problem 2) — "AI Declare Blockers"
  // falls back to `'ai'` only at the CLASSIC two-seat table, and the test for
  // that is the table's SIZE, not its live-seat count: `classicBlockerSeat`
  // (services/tableSeats.js) says why, and is pinned there on both shapes.
  // At two seats it is `'ai'`, as it has always been — nothing in the
  // two-player render or click changes.
  const classicAiBlockerSeat = classicBlockerSeat(gameState);
  // 0.51.0 — the combat bar (combatBarModel.js): whose attack, what is
  // happening, and one primary action per step. It names the defenders only
  // when a third seat makes "who is being attacked" a question (§0.4 M21) —
  // the old banner's rule — and reads the RENDERED state for the names (5A:
  // the ref lags a commit). Null outside combat.
  // 0.51.0 — a combat step that will walk itself (the 0.4.0 W1 timer above,
  // asked its own questions: empty stack, no decision, an automatic step,
  // nothing stopping the human) offers no pass to press.
  const combatStepWalks = (s) => !!s && !(s.stack || []).length && !pendingDecisionOf(s) &&
    !s.isSearchingLibrary && !s.isBrainstorming &&
    isAutoAdvanceStep(s.currentPhase, { hasAttackers: anyAttackers(s) }) &&
    !playerStoppedIn(s) && !humanStepStopPending(s);
  const combatBar = isCombatStep(currentPhase) ? combatBarModel(gameState, {
    sandbox: sandboxMode,
    viewer: humanSeat(gameState),
    armedBlockerId: activeBlockingCreatureId,
    retarget: podTable && attackDefault?.sticky ? { seat: attackDefault.defender } : null,
    thinkingSeat: (isAiThinking || isAiExecuting) ? thinkingSeat : null,
    walking: combatStepWalks(gameState),
    shortOf: seat => seatShortIn(gameState, seat),
    possessiveOf: seat => seatPossessiveIn(gameState, seat)
  }) : null;
  // Play report 2026-10-27 — the declaration a stack waits on: the stack
  // panel is drawn in place of the bar, so it draws the human's owed
  // "Confirm Blocks" in place of its passes (combatBarModel.js
  // `owedDeclarationOf`). The reported game hid it, and the table waited on
  // a press nobody could see.
  const owedBlocks = (gameState.stack || []).length > 0 ? owedDeclarationOf(combatBar) : null;
  // The press behind the bar's "AI Declare Blockers" — in sandbox at any
  // time, with the rules on only as the stalled automatic declaration's
  // escape hatch. 4A (§6.3, CR 509.1a): the AI seat whose blocks window is
  // open, in APNAP order (`blockWindowOf`); away from the classic two-seat
  // table the fallback is a no-op rather than a hard-coded `ai`
  // (`classicAiBlockerSeat`, whose round-3 correction is written out above).
  const handleAiBlockersPress = () => {
    const seat = combatWindow.pendingSeat && seatIsAi(gameState, combatWindow.pendingSeat)
      ? combatWindow.pendingSeat
      : classicAiBlockerSeat;
    if (!seat) { toast('No AI seat has blockers to declare right now.', 'info'); return; }
    if (handleAiDeclareBlockers({ seat }) === false) {
      notifyRule(`${seatShortIn(gameState, seat)} declares blockers in the declare blockers step, in its turn.`);
    }
  };
  // One action of the bar, by key. With the rules on every pass is
  // `handleProgressPhase` — exactly the ribbon's Next Step / Pass Priority.
  const handleCombatBarAction = (action) => {
    switch (action?.key) {
      case 'confirmAttackers': return handleConfirmAttackers(action.seat);
      case 'attackAll': case 'aiAttackAll': return handleDeclareAllAttackers(action.seat);
      case 'band': return handleBandAttackers(action.seat);
      case 'clearMarks': case 'aiClearAttackers': return handleClearAttackers(action.seat);
      case 'retarget': return setAttackDefault(prev => (prev ? { ...prev, sticky: false } : prev));
      // A blocker still waiting for its attacker is not a block: confirming
      // drops the pick, so the crosshair does not outlive the window.
      case 'confirmBlocks': setActiveBlockingCreatureId(null); return handleConfirmBlocks(action.seat);
      case 'pass': case 'passToDamage': return handleProgressPhase();
      case 'resolveDamage': return handleResolveCombatDamage();
      case 'aiBlocks': return handleAiBlockersPress();
      default: return undefined;
    }
  };
  // 0.51.0 — the table's keys (TableHotkeys.jsx). Space presses the combat
  // bar's primary while the bar is on screen; while the stack panel replaces
  // it, the owed Confirm Blocks that panel draws (play report 2026-10-27),
  // else does what the ribbon's main button does whenever that button is
  // live — your turn, or you hold priority. Nothing while a prompt, a
  // decision, the mulligan or the end of the game owns the table, or while a
  // blocker waits for its attacker (Escape cancels that first).
  // 0.51.0 — and only ever for the live HUMAN seat (`tableSpaceOf`): an AI in
  // the chair was passed for, or declared "no attackers" for. The press runs
  // only what the table drew: when the live state has already moved on to a
  // different action (the ref is newer than the screen), it is dropped rather
  // than run as something the player never saw.
  const tableSpace = tableSpaceOf(gameState, combatBar);
  const tableKeysBlocked = anyComponentPrompt() || isJudgeModalOpen || tokenCreatorOpen ||
    !!gameState.mulliganPhase || !!gameState.gameOver || !!pendingDecisionOf(gameState) ||
    !!gameState.isSearchingLibrary || !!gameState.isBrainstorming;
  const handleTableSpace = (!tableSpace || judgePanelOpen || zoneBrowser || activeBlockingCreatureId) ? null : () => {
    const live = gameStateRef.current || gameState;
    if (live !== gameState) {
      const liveBar = isCombatStep(live?.currentPhase)
        ? combatBarModel(live, { sandbox: sandboxMode, viewer: humanSeat(live), armedBlockerId: activeBlockingCreatureId, walking: combatStepWalks(live) })
        : null;
      if (tableSpaceOf(live, liveBar)?.key !== tableSpace.key) return;
    }
    if (tableSpace.action) handleCombatBarAction(tableSpace.action); else handleProgressPhase();
  };
  // …and what it does now, by name: TableHotkeys holds a press that lands
  // just after this changes, so a Space aimed at one label never runs the
  // next one.
  const tableSpaceKey = handleTableSpace ? tableSpace.key : null;
  const handleTableEscape = () => {
    if (activeBlockingCreatureId) { setActiveBlockingCreatureId(null); return true; }
    if (zoneBrowser) { setZoneBrowser(null); return true; }
    if (judgePanelOpen) { setJudgePanelOpen(false); return true; }
    return false;
  };
  // The overlay's lines: every declared attacker, and every marked one, from
  // any seat. Empty at two seats — see AttackLines.jsx for why.
  const attackLineList = (() => {
    if (!podTable) return [];
    const step = normalizeStep(gameState.currentPhase);
    if (step !== 'declareAttackers' && step !== 'declareBlockers') return [];
    const out = [];
    seatsOf(gameState).forEach(seat => {
      (gameState[zoneKey(seat, 'Battlefield')] || []).forEach(c => {
        const proposed = !c.attacking && !!c.proposedAttack;
        if (!c.attacking && !proposed) return;
        // A marked creature reads its PROPOSAL through the same resolver the
        // declaration will use, so the line drawn is the attack that happens.
        const asDeclared = c.attacking
          ? c
          : { attackingPlayer: c.proposedDefender, attackingWalkerId: c.proposedWalkerId };
        const defenderSeat = defenderOf(gameState, asDeclared, seat);
        if (!defenderSeat) return;
        out.push({
          attackerId: c.instanceId,
          defenderSeat,
          walkerId: (c.attacking ? c.attackingWalkerId : c.proposedWalkerId) || null,
          label: `→ ${seatShortIn(gameState, defenderSeat)}`,
          proposed
        });
      });
    });
    return out;
  })();

  // ── 5A: the seat views, the lanes' focus, the prompts (§10.1–§10.3) ──────
  //
  // `seatViewOf` is the one description of a seat the HUD components read
  // (§10.2): persona, accent, portrait, life, tax, commander damage and its
  // rows, hand size, priority, thinking, eliminated. Cyan is reserved for the
  // human's chair. Built during render from `gameState` like every other
  // derived read here; nothing below decides anything.
  const podSized = seatsOf(gameState).length > 2;      // the TABLE is a pod (an eliminated seat keeps its place)
  const ownerOfCommanderId = (id) => seatsOf(gameState).find(seat => String(id).startsWith(`${seat}_`)) || null;
  const commanderNameOf = (id) => {
    const owner = ownerOfCommanderId(id);
    const zone = owner ? commanderEntry(gameState[zoneKey(owner, 'CommandZone')],id)?.commander : null;
    if (zone?.instanceId === id) return zone.name;
    return findPermanent(gameState, id)?.card?.name || zone?.name || null;
  };
  // Fix round 2 (problem 8) — the views a lane's memo compares, built once
  // per state object (`laneViewsFor`, above the component): the popover
  // rows, the "out" rail's view, the choose-player prompt.
  const laneViews = laneViewsFor(gameState);
  // The popover rows: one per attacking commander, a departed owner's hidden
  // (§0.4 R14). Read from the state alone, so cached by it.
  const cmdRowsOf = (seatId) => cachedView(laneViews.cmdRows, seatId, () => {
    const cmdRow = gameState.commanderDamage?.[seatId] || {};
    const rows = Object.entries(cmdRow)
      .filter(([id, n]) => Number.isFinite(n) && n > 0 && !(ownerOfCommanderId(id) && isEliminated(gameState, ownerOfCommanderId(id))))
      .map(([id, n]) => ({ commanderId: id, name: commanderNameOf(id), ownerShort: ownerOfCommanderId(id) ? seatShortIn(gameState, ownerOfCommanderId(id)) : null, amount: n }));
    return rows.length > 0 ? rows : EMPTY_LIST;
  });
  // 0.51.0 — the seat's creature views (keyword strip, live P/T): built once
  // per state against its statics (memoised per state too), then stabilised
  // by content, so a lane whose badges did not change keeps its Map.
  const liveViewsOf = (seatId) => cachedView(laneViews.live, seatId, () => stableLiveViews(seatId, liveViewsForSeat(gameState, computeStatics(gameState), seatId)));
  // 0.51.0 — the draw-revealed cards in a seat's hand, by id. Built inline
  // with `.filter().map()` it was a fresh array on every Tabletop render, a
  // hover included, so every opponent lane's memo met a changed prop and
  // never skipped; cached per state, and the one empty list when none is.
  const revealedIdsOf = (seatId) => cachedView(laneViews.revealed, seatId, () => {
    const ids = (gameState[zoneKey(seatId, 'Hand')] || []).filter(c => isDrawRevealed(gameState, c)).map(c => c.instanceId);
    return ids.length ? ids : EMPTY_LIST;
  });
  const seatViewOf = (seatId) => {
    const human = seatIsHuman(gameState, seatId);
    const mine = isCameraSeat(seatId);
    const personaId = seatPersonaId(gameState, seatId) || opponentId;
    const persona = human ? null : getOpponent(personaId);
    const cmdRow = gameState.commanderDamage?.[seatId] || {};
    const record = seatOf(gameState, seatId);
    return {
      id: seatId,
      isMine: mine,
      isHuman: human,
      short: human ? (playerProfile?.name || 'You') : (persona ? persona.short : labelFor(seatId)),
      title: human ? (playerProfile?.title || '') : (persona?.title || ''),
      accent: mine ? '#38bdf8' : (persona ? persona.accent : '#c084fc'),
      portraitUrl: human ? humanPortrait : (persona ? portraitFor(personaId) : null),
      persona,
      life: gameState[zoneKey(seatId, 'Life')],
      tax: gameState[zoneKey(seatId, 'CommandZone')]?.taxCount || 0,
      cmdDamage: Math.max(0, ...Object.values(cmdRow), 0),
      poison: playerCountersOf(gameState,seatId).poison || 0,
      cmdRows: cmdRowsOf(seatId),
      hand: (gameState[zoneKey(seatId, 'Hand')] || []).length,
      thinking: (isAiThinking || isAiExecuting) && thinkingSeat === seatId,
      hasPriority: !gameState.mulliganPhase && !gameState.gameOver && gameState.priorityPlayer === seatId,
      eliminated: record.eliminated || null,
      spectating: record.spectating,
      stackCount: (gameState.stack || []).filter(item => item?.controller === seatId).length
    };
  };
  // The top row: every OTHER seat in turn order after me — left = next,
  // middle = next+1, right = the seat before me: a clockwise table from
  // above. A UI order, NOT APNAP (§10.1, §0.4 R4). Eliminated seats keep
  // their place as 44px rails.
  const tableAfterMe = (() => {
    const seats = seatsOf(gameState);
    const i = seats.indexOf('player');
    return [...seats.slice(i + 1), ...seats.slice(0, Math.max(0, i))].filter(seat => seat !== 'player');
  })();
  const liveTop = tableAfterMe.filter(seat => !isEliminated(gameState, seat));
  const podLanes = tableAfterMe.length > 1;              // the lane layout; one opponent = today's column
  // "Choose a player" (§10.3): the request the HUMAN must answer, its live
  // seats as buttons on the nameplates and the scoreboard rows, keys 1–4 in
  // turn order. An AI in the chair is answered by the auto-answer, as before.
  const playerPrompt = gameState.pendingPlayerChoice && seatIsHuman(gameState, 'player') && !isEliminated(gameState, 'player')
    ? gameState.pendingPlayerChoice : null;
  // Cached per state (problem 8): the request is the state's, and `onPick`
  // reaches the latest `handlePlayerChoice` through the stable handler bag
  // rather than closing over this render's.
  const promptFor = (seatId) => cachedView(laneViews.prompt, seatId, () => (playerPrompt && (playerPrompt.among || []).includes(seatId)
    ? {
      hotkey: String(seatsOf(gameState).indexOf(seatId) + 1),
      onPick: () => laneHandlers.choosePlayer(seatId),
      label: `"${playerPrompt.sourceCardName || 'Choose a player'}" — choose ${isCameraSeat(seatId) ? 'yourself' : seatShortIn(gameState, seatId)} (key ${seatsOf(gameState).indexOf(seatId) + 1})`
    }
    : null));
  const promptHotkeys = playerPrompt
    ? Object.fromEntries((playerPrompt.among || []).map(seat => [seat, String(seatsOf(gameState).indexOf(seat) + 1)]))
    : {};
  // FOCUS (§10.1): the active opponent; else the seat being asked about (the
  // defender of my declaration, the seat whose blocks window is open, the
  // 2026-09-19 — stack object → target arrows, one per target of every
  // object on the stack, in the caster's colour (cyan is the human's; a pod
  // seat's accent; the two-seat opponent's violet). A card in a graveyard or
  // a hand gets no arrow — there is no one element to point at — and keeps
  // its name in the cascade strip; a target that left gets none either.
  const stackTargetLineList = (() => {
    const stack = gameState.stack || [];
    const out = [];
    stack.forEach((item, index) => {
      const ctl = asSeat(item.controller, 'ai');
      const color = ctl === 'player' ? '#22d3ee' : (podSized ? (seatViewOf(ctl).accent || '#a78bfa') : '#a78bfa');
      stackTargetsOf(item, gameState).forEach(t => {
        const to = t.kind === 'permanent' ? { toCardId: t.id }
          : t.kind === 'stack' ? { toStackId: t.stackId }
            : t.kind === 'seat' ? { toSeat: t.id } : null;
        if (!to) return;
        out.push({
          fromStackId: item.instanceId, ...to, color, top: index === stack.length - 1,
          label: t.kind === 'seat' ? `${t.verb} ${seatShortIn(gameState, t.id)}` : t.verb
        });
      });
    });
    return out;
  })();

  // controller of the top of the stack, the one seat a player prompt points
  // at); else the last focus. The pin wins over all of it, a hover previews.
  const gameFocus = (() => {
    if (!podLanes) return null;
    if (liveTop.includes(activePlayer)) return activePlayer;
    if (activePlayer === 'player' && normalizeStep(currentPhase) === 'declareAttackers' && attackDefault?.defender && liveTop.includes(attackDefault.defender)) return attackDefault.defender;
    if (combatWindow.pendingSeat && liveTop.includes(combatWindow.pendingSeat)) return combatWindow.pendingSeat;
    const stack = gameState.stack || [];
    const top = stack[stack.length - 1];
    if (top && liveTop.includes(top.controller)) return top.controller;
    if (playerPrompt && (playerPrompt.among || []).filter(seat => liveTop.includes(seat)).length === 1) return playerPrompt.among.find(seat => liveTop.includes(seat));
    return null;
  })();
  const focusSeat = podLanes
    ? ((focusPin && liveTop.includes(focusPin)) ? focusPin
      : (focusHover && liveTop.includes(focusHover)) ? focusHover
        : (gameFocus || (liveTop.includes(lastFocusRef.current) ? lastFocusRef.current : (liveTop[0] || null))))
    : null;
  if (podLanes && (gameFocus || focusSeat)) lastFocusRef.current = gameFocus || focusSeat;
  // 0.51.0 — the sidebar narrows with the window: a fixed 420px left the
  // board column too narrow for the turn controls, and the header clipped
  // "Next Step" / "Pass Priority" under the sidebar at 1600px and hid every
  // turn control at 1366. 1760px and up is unchanged.
  const SIDEBAR_W = viewportWidth >= 1760 ? 420 : viewportWidth >= 1440 ? 360 : 320;
  // The COLLAPSE (§10.1): below a 1280px board column the unfocused lanes
  // are 64px rails. The board column is the window less the sidebar
  // (SIDEBAR_W) and the 24px of padding. §10.1's 1280 is for THREE
  // opponents; with two (a three-seat table) two lanes are readable down to
  // 900px, so that is the threshold there — a deliberate reading of the
  // number, not a change to the rail itself.
  const boardNarrow = viewportWidth - SIDEBAR_W - 24 < (liveTop.length >= 3 ? 1280 : 900);
  const laneLayoutOf = (seatId) => {
    if (isEliminated(gameState, seatId)) return 'out';
    if (!podLanes) return 'column';
    if (seatId === focusSeat) return 'lane';
    return boardNarrow ? 'rail' : 'lane';
  };
  const laneColumns = tableAfterMe.map(seatId => {
    const layout = laneLayoutOf(seatId);
    if (layout === 'out') return '44px';
    if (layout === 'rail') return '64px';
    if (!podLanes) return '1fr';
    return seatId === focusSeat ? (liveTop.length === 2 ? '1.4fr' : '1.6fr') : '1fr';
  }).join(' ');
  // Crosshair mode (§10.3): the legal-target count per lane, so a lane with
  // nothing to click can dim. Only the plain single-target shapes are counted
  // (the spec's own filter through `legalTargetsForSpec`); anything else
  // reads as "unknown" and the count is not shown.
  const targetCountOf = (seatId) => {
    if (!targeting || !podLanes) return null;
    const spec = targeting.spec || (targeting.card ? getTargetSpec(targeting.isKicked ? { ...targeting.card, isKicked: true } : targeting.card) : null);
    if (!spec) return null;
    try {
      const source = targeting.card || targeting.resolveItem?.card || targeting.equipment || null;
      const legal = legalTargetsForSpec(gameState, spec, source, 'player') || [];
      const field = gameState[zoneKey(seatId, 'Battlefield')] || [];
      return legal.filter(c => field.some(f => f.instanceId === (c.instanceId || c))).length;
    } catch { return null; }
  };
  // The GAME turn a seat left on, for a person to read (fix round 1, problem
  // 7): the record's `turn` is the positional `turnOrdinal` — round × N + the
  // active seat's index (phases.js), N the seats as seated, departed ones
  // keeping their index — so the round is its integer part: ordinal 34 at a
  // four-seat table is turn 8, which is what the PhaseTracker showed then.
  const eliminatedTurnOf = (rec) => (rec && Number.isFinite(rec.turn)
    ? Math.floor(rec.turn / Math.max(1, seatsOf(gameState).length))
    : null);
  const eliminatedLabelOf = (seatId) => {
    const rec = seatOf(gameState, seatId).eliminated;
    if (!rec) return null;
    if (rec.reason === 'commander') {
      const owner = rec.by ? ownerOfCommanderId(rec.by) : null;
      return owner ? `${seatShortIn(gameState, owner)}'s commander` : 'commander damage';
    }
    if (rec.reason === 'life') return '0 life';
    if (rec.reason === 'effect') return 'an effect';
    return rec.reason === 'decking' ? 'decked' : rec.reason === 'concede' ? 'conceded' : rec.reason || null;
  };
  // 6A (PROJECT_STATE §3 item 31) — whose face the game-over card wears in
  // a POD: the seat that took the table when an AI seat won; when the game
  // goes on without you (you left), the seat whose commander took you out;
  // otherwise nobody — `GameOverScreen` then shows your own face, as it
  // does for a win or a draw. At a duel the card keeps `opponent`, the one
  // AI seat, which IS the winner or the loser there (the DOM gate's screen).
  const gameOverFace = (() => {
    const over = gameState.gameOver;
    if (!over || !podSized) return null;
    const winner = over.winner && over.winner !== 'draw' ? over.winner : null;
    let seat = winner && seatIsAi(gameState, winner) ? winner : null;
    if (!seat && !winner) {
      const rec = seatOf(gameState, 'player').eliminated;
      const owner = rec?.by ? ownerOfCommanderId(rec.by) : null;
      seat = owner && seatIsAi(gameState, owner) ? owner : null;
    }
    return seat ? getOpponent(personaFor(seat)) : null;
  })();
  // Cached per state (problem 8): an "out" rail that was handed a fresh
  // `{ turn, reason, label }` every render re-rendered on every commit for
  // the rest of the game, the one lane with nothing left to draw.
  const eliminatedViewOf = (seatId, rec) => cachedView(laneViews.eliminated, seatId, () => (rec
    ? { turn: eliminatedTurnOf(rec), reason: rec.reason, label: eliminatedLabelOf(seatId) }
    : null));
  // Every prop one opponent lane takes (the `ai` lane at two seats is spelled
  // out in the JSX below, exactly as it was, so the N=2 DOM is untouched).
  const laneProps = (seatId) => {
    const view = seatViewOf(seatId);
    const layout = laneLayoutOf(seatId);
    return {
      seatId,
      variant: 'opponent',
      isActive: activePlayer === seatId,
      persona: view.persona,
      portraitUrl: view.portraitUrl,
      life: view.life,
      protection: protectionWithTypes(gameState, seatId),
      phasedOutCount: (gameState[zoneKey(seatId, 'PhasedOut')] || []).length,
      // The fallbacks are the module's one instance each (problem 8): the
      // slices are the state's own references, so a lane whose seat nothing
      // touched sees the same props and the memo skips it.
      commandZone: gameState[zoneKey(seatId, 'CommandZone')] || EMPTY_COMMAND_ZONE,
      cmdDamage: view.cmdDamage,
      poison: view.poison,
      playerCounters: gameState.playerCounters?.[seatId] || EMPTY_PLAYER_COUNTERS,
      manaPool: gameState[zoneKey(seatId, 'ManaPool')],
      library: gameState[zoneKey(seatId, 'Library')] || EMPTY_LIST,
      graveyard: gameState[zoneKey(seatId, 'Graveyard')] || EMPTY_LIST,
      exile: gameState[zoneKey(seatId, 'Exile')] || EMPTY_LIST,
      hand: gameState[zoneKey(seatId, 'Hand')] || EMPTY_LIST,
      revealedHandIds: revealedIdsOf(seatId),
      handRevealed: seatId === 'ai' ? aiHandRevealed : isAiHandRevealed({ playerBattlefield: fieldsOfOthers(seatId), aiHand: gameState[zoneKey(seatId, 'Hand')] || [] }),
      field: gameState[zoneKey(seatId, 'Battlefield')] || EMPTY_LIST,
      fields: laneFields,
      liveViews: liveViewsOf(seatId),
      targeting,
      activeBlockingCreatureId,
      fannedStackId,
      fannedHostId,
      thinking: view.thinking,
      offline: aiOffline[seatId] || null,
      modelLabel: aiModelLabel(getAiConfig(seatId)),
      fallbackAnswered: aiFallbackAnswered,
      fallbackOpponent: isSessionPracticeMode(),
      handlers: laneHandlers,
      layout,
      focused: seatId === focusSeat,
      pinned: focusPin === seatId,
      hasPriority: view.hasPriority,
      stackCount: view.stackCount,
      targetCount: targetCountOf(seatId),
      eliminated: eliminatedViewOf(seatId, view.eliminated),
      newSince: humanPriorityOrdinalRef.current,
      cmdRows: view.cmdRows,
      prompt: promptFor(seatId),
      dropSeat: true,
      sandbox: sandboxMode
    };
  };
  const activeSeatView = seatViewOf(activePlayer);
  // EDHREC cluster 542 — the ribbon chips the turn still holds ahead of the
  // step in progress (engine/phases.js `stepsAhead`).
  const ribbonAheadGroups = [...new Set(stepsAhead(gameState).map(groupOf))];
  // The PASS-ORDER strip (§10.2): live seats from the active seat, the ones
  // that have passed in succession filled (the `passedInSuccession` integer
  // counts back from the holder — §5's argument that this is exact).
  const passOrderStrip = (() => {
    if (!podSized) return null;
    const seats = seatsOf(gameState);
    const i = Math.max(0, seats.indexOf(activePlayer));
    const order = [...seats.slice(i), ...seats.slice(0, i)];
    const live = order.filter(seat => !isEliminated(gameState, seat));
    const holder = live.indexOf(gameState.priorityPlayer);
    const passed = new Set();
    const n = Math.min(gameState.passedInSuccession || 0, live.length);
    for (let k = 1; k <= n && holder >= 0; k += 1) passed.add(live[(holder - k + live.length) % live.length]);
    return order.map(seat => {
      const v = seatViewOf(seat);
      return { id: seat, short: v.short, accent: v.accent, portraitUrl: v.portraitUrl, isMine: seat === 'player', passed: passed.has(seat), hasPriority: v.hasPriority, thinking: v.thinking, eliminated: !!v.eliminated };
    });
  })();
  const thinkingLine = (() => {
    if (!podSized || !thinkingSeat || !(isAiThinking || isAiExecuting) || seatIsHuman(gameState, thinkingSeat)) return null;
    const who = seatShortIn(gameState, thinkingSeat);
    if (thinkingSeat === activePlayer) return `${who} is taking ${isAiExecuting ? 'their turn' : 'a moment'}…`;
    return `${who} is considering a response…`;
  })();
  // 0.51.0 — WHY the table is waiting on an opponent's turn: the human holds
  // priority in another seat's empty-stack step because one of their stops
  // fired. The ribbon shows it as the "Your stop" pill, with the play that
  // made it worth stopping for; until now the reason reached only the trace,
  // and a pause on an AI's turn looked like the AI thinking. Costs a
  // `shouldStop` only while the human holds priority in such a step.
  const humanNow = humanSeat(gameState);
  const humanStop = humanNow && activePlayer !== humanNow && gameState.priorityPlayer === humanNow &&
    !(gameState.stack || []).length && !passUntilEmpty
    ? shouldStop(gameState, humanNow, stopSettings) : null;
  const stoppedAt = humanStop?.stop
    ? { step: normalizeStep(currentPhase), reason: withSeatNames(gameState, humanStop.reason), hint: stopPlayHint(gameState, humanNow) }
    : null;
  // The SCOREBOARD's rows (§10.2): the two-seat rows exactly as the sidebar
  // built them; a pod's in turn order with the curse search across every
  // other seat's field.
  const scoreRows = podSized
    ? seatsOf(gameState).map(seat => {
      const v = seatViewOf(seat);
      return {
        id: seat, model: seatIsAi(gameState, seat) ? aiModelLabel(getAiConfig(seat)) : null, monarch: gameState.monarch === seat, initiative: gameState.initiative === seat, dungeon: gameState.dungeons?.[seat] || null, cityBlessing:!!gameState.cityBlessing?.[seat], enduringStory:!!gameState.enduringStory?.[seat], speed: speedOf(gameState, seat), emblems:(gameState.emblems||[]).filter(e=>e.controller===seat),
        label: v.isMine && playerPersona ? `${playerPersona.short} · your seat` : v.short,
        color: v.accent, life: v.life, active: activePlayer === seat, hasPriority: v.hasPriority,
        eliminated: eliminatedViewOf(seat, v.eliminated), isMine: v.isMine,
        curses: fieldsOfOthers(seat).filter(c => c.attachedToPlayer === seat)
      };
    })
    : [
      { id: 'player', model: playerPersona ? aiModelLabel(getAiConfig('player')) : null, emblems:(gameState.emblems||[]).filter(e=>e.controller==='player'), monarch: gameState.monarch === 'player', initiative: gameState.initiative === 'player', dungeon: gameState.dungeons?.player || null, cityBlessing:!!gameState.cityBlessing?.player, enduringStory:!!gameState.enduringStory?.player, speed: speedOf(gameState, 'player'), label: playerPersona ? `${playerPersona.short} · your seat` : (playerProfile?.name || 'You'), color: '#38bdf8', life: playerLife, active: activePlayer === 'player', curses: (aiBattlefield || []).filter(c => c.attachedToPlayer === 'player') },
      { id: 'ai', model: aiModelLabel(getAiConfig('ai')), emblems:(gameState.emblems||[]).filter(e=>e.controller==='ai'), monarch: gameState.monarch === 'ai', initiative: gameState.initiative === 'ai', dungeon: gameState.dungeons?.ai || null, cityBlessing:!!gameState.cityBlessing?.ai, enduringStory:!!gameState.enduringStory?.ai, speed: speedOf(gameState, 'ai'), label: opponent.short, color: opponent.accent, life: aiLife, active: activePlayer === 'ai', curses: (playerBattlefield || []).filter(c => c.attachedToPlayer === 'ai') }
    ];
  const commanderMatrix = podSized
    ? {
      columns: liveSeats(gameState).flatMap(seat => {
        const zone = gameState[zoneKey(seat, 'CommandZone')];
        const v = seatViewOf(seat);
        return commanderEntries(zone).map(({commander:card})=>({ commanderId: card.instanceId, seat, name: card.name, imageUrl: card.imageUrl, color: v.accent, short: v.short, card }));
      }).filter(Boolean),
      cells: gameState.commanderDamage || {}
    }
    : null;
  // The table-talk panel's seats (§10.4): every AI opponent in turn order
  // after me, departed ones greyed, with their mute; null at two seats.
  const talkTable = podSized
    ? tableAfterMe.filter(seat => seatIsAi(gameState, seat)).map(seat => {
      const v = seatViewOf(seat);
      return { id: seat, short: v.short, name: v.persona?.name || v.short, accent: v.accent, portraitUrl: v.portraitUrl, persona: v.persona, eliminated: !!v.eliminated, muted: mutedSeats.includes(seat) };
    })
    : null;
  const toggleMute = (seat) => setMutedSeats(prev => (prev.includes(seat) ? prev.filter(s => s !== seat) : [...prev, seat]));
  const logAccents = podSized
    ? Object.fromEntries(seatsOf(gameState).filter(seat => /^ai\d+$/.test(seat)).map(seat => [labelFor(seat), seatViewOf(seat).accent]))
    : null;
  // 0.51.0 — the names the log DRAWS a seat label as (GameLog / logFormat.js:
  // "Chandra · Declare Attackers" for "AI entering DECLAREATTACKERS Phase.").
  // Display only; the log's lines, which the AI prompts read, are untouched.
  const logNames = Object.fromEntries(seatsOf(gameState).map(seat => [labelFor(seat),
    seatIsHuman(gameState, seat) ? 'You' : seatShortIn(gameState, seat)]));
  const seatSides = podSized
    ? seatsOf(gameState).filter(seat => !isEliminated(gameState, seat)).map(seat => ({ id: seat, label: isCameraSeat(seat) ? 'For You' : `For ${seatShortIn(gameState, seat)}`, accent: seatViewOf(seat).accent }))
    : null;

  // --- The action API (0.4.2 Y2b) -----------------------------------------
  //
  // A dev-only remote control so a scenario can be PLAYED without clicking.
  // Setting up a board was only half the friction; casting, passing priority,
  // paying a sacrifice and picking a target were all clicks too, and clicking
  // from a harness meant dispatched MouseEvents, walking three DOM ancestors
  // to find a card root, and disambiguating the same card name on the
  // battlefield from the one inside a modal by z-index.
  //
  // THE RULE: every call here goes through the handler the UI already calls.
  // This is a remote control, never a second implementation. A parallel cast
  // path would verify code no player ever runs — and 0.4.2 Y1b found a bug
  // that lived ONLY in this cast flow and that every unit test missed.
  //
  // Cards are addressed by NAME because that is how a scenario is written and
  // how a person thinks; the first match in the named zone wins.
  //
  // Assigned during render rather than in an effect: the effect that publishes
  // it to `window` lives above this component's early return (see devApiRef),
  // and this is the standard latest-ref pattern the rest of this file already
  // leans on for the same reason.
  // 0.8.0 S2 — the answers an AI in the player's seat gives to prompts the
  // resolver still opens for that side. Assigned during render like the dev
  // API below, for the same reason: it closes over every handler, and the
  // effect that calls it lives above this component's early return.
  // 3A — for ANY AI seat: the prompt's addressee (`answeringSeatOf`) is the
  // seat answered for; the player's chair reads the real table, any other
  // seat reads the table with itself transposed into that chair
  // (`chairUpdate`'s lens, held in `answerLensRef` while the handlers run,
  // so every functional update they make is applied on the same lens and
  // transposed back with its log lines relabelled).
  autoAnswerRef.current = () => {
    const real = gameStateRef.current || gameState;
    // `answeringSeatOf` is null for a slot the lens may not answer for a seat
    // other than the player's chair (the tax and the ward — their handlers
    // read the real table before their update; services/tableSeats.js).
    const seat = real ? (answeringSeatOf(real, { componentPromptOpen })?.seat || null) : null;
    if (!seat) return null;
    const s = chairView(real, seat, 'player');
    answerLensRef.current = seat === 'player' ? null : seat;
    try {
      return answerFor(s);
    } finally {
      answerLensRef.current = null;
    }
  };
  const answerFor = (s) => {
    if (s.pendingResolutionChoice) {
      const req=s.pendingResolutionChoice;
      const candidates=(req.cards||[]).filter(c=>!req.selectableIds||req.selectableIds.includes(c.instanceId));
      const count=req.orderCards||req.exactOrNone?req.max:Math.min(req.max??candidates.length,Math.max(req.min??0,Math.ceil(candidates.length/2)));
      const answer=req.kind==='damage' ? defaultDamageAssignments(req.assignments) : req.kind==='cards' ? candidates.slice(0,count).map(c=>c.instanceId) : 0;
      setGameState(prev=>resumeAiQueueIfIdle(answerResolutionChoice(prev,answer,{tokensData})));
      return 'resolutionChoice';
    }
    const best = (pool, n) => rankForAi(pool || []).slice(0, Math.max(0, n)).map(c => c.instanceId);
    const worst = (pool, n) => (n > 0 ? rankForAi(pool || []).slice(-n) : []).map(c => c.instanceId);
    if (castCostChoice) {
      if (['alternative','graveyard'].includes(castCostChoice.mode)) {
        const option = [...castCostChoice.options].reverse().find(o => o.available);
        if (option) handleChooseAdditionalCost(option.optionIndex);
        else setCastCostChoice(null);
      } else handleCompleteCastCost({ selectedInstanceIds: worst(castCostChoice.candidates,
        castCostChoice.need?.count ?? castCostChoice.need ?? castCostChoice.count ?? 1) });
      return 'castCost';
    }
    if (abilityCostChoice) {
      handleAbilityCostChosen(worst(abilityCostChoice.candidates, abilityCostChoice.need ?? abilityCostChoice.count ?? 1));
      return 'abilityCost';
    }
    if (targeting) {
      const wasResolveItem = !!targeting.resolveItem;
      setTargeting(null);
      if (wasResolveItem) scheduleStackResolution({ skipTargeting: true }, 80);
      return 'targeting';
    }
    if (manaPayment) { setManaPayment(null); return 'manaPayment'; }
    if (modalChoice) {
      const n = Math.max(1, modalChoice.min ?? 1);
      handleCompleteModalChoice({ selectedIndices: Array.from({ length: n }, (_, i) => i) });
      return 'modal';
    }
    if (castModalChoice) { handleCompleteCastModal({ selectedIndices: [0] }); return 'castModal'; }
    if (payGatePrompt) { handleCompletePayGate({ selectedIndices: [0] }); return 'payGate'; }
    if (mayGatePrompt) { handleCompleteMayGate({ selectedIndices: [0] }); return 'mayGate'; }
    if (choicePrompt) { handleCompleteChoicePrompt({ selectedIndices: [0] }); return 'chooseOne'; }
    if (reorderTop) {
      handleCompleteReorderTop({ selectedInstanceIds: (reorderTop.cards || []).map(c => c.instanceId), shuffleInstead: false });
      return 'reorderTop';
    }
    if (brainstormState?.isOpen) {
      handleCompleteBrainstorm({ selectedInstanceIds: worst(s.playerHand, brainstormState.count ?? brainstormState.putBack ?? 2) });
      return 'brainstorm';
    }
    if (commanderChoice) { handleCommanderChoiceReturn(); return 'commanderChoice'; }
    if (manaColorChoice) {
      const c = manaColorChoice;
      setManaColorChoice(null);
      const pick = c.options.find(o => o.mana.G)?.key || c.options[0].key;
      if (c.kind === 'tap') handleCardTapToggle(c.cardId, c.side, { color: pick });
      else finalizeAbilityActivation(c.card, c.ability, { payment: c.payment, cost: c.cost, chosen: c.chosen, manaColor: pick });
      return 'manaColor';
    }
    if (xLifeChoice) {
      const c = xLifeChoice;
      setXLifeChoice(null);
      if (c.mode !== 'loyalty' && c.mode !== 'energy') executeCastSpell(c.card, c.isKicked, c.explicitTargetId, { ...c.addlChoice, xLife: 0 });
      return 'xLife';
    }
    if (abilityPicker) {
      const ab = (abilityPicker.abilities || [])[0];
      setAbilityPicker(null);
      if (ab) beginAbilityActivation(abilityPicker.card, ab);
      return 'abilityPicker';
    }
    if(zoneTargetChoice||s.pendingZoneTarget){const prompt=zoneTargetPrompt();
      if(prompt?.spec.zone==='damageDivision')setGameState(prev=>chooseDamageDivision(prev,defaultDamageDivision(prompt.spec.targets,prompt.spec.amount)));
      else if(prompt?.candidates[0])handleZoneTargetChosen([prompt.candidates[0].instanceId]);return 'zoneTarget';}
    if(s.pendingManaAllocation){setGameState(prev=>allocateMana(prev,automaticManaAllocation(prev,s.pendingManaAllocation.controller,s.pendingManaAllocation.amount,s.pendingManaAllocation.allowedColors),{tokensData}));return 'manaAllocation';}
    if (s.pendingResolutionCast) {
      setGameState(prev => resumeAiQueueIfIdle(resolveAutomaticCastChoice(prev, { tokensData })));
      return 'resolutionCast';
    }
    if (s.pendingKeepSacrifice) {
      const req = s.pendingKeepSacrifice;
      const pool = sacrificePool(s.playerBattlefield, req.filter || 'creature', { nontoken: !!req.nontoken, exceptId: req.exceptId || null, staticsMap:computeStatics(s), greatest: req.greatest, state: s });
      // FIRST fix pass, 0.9.2 — through the ENGINE's `keepSacrificePolicy`,
      // the third and last hand-rolled copy of this answer. It was neither
      // wrong-sized nor wrong-meaning (unlike the Cancel copy the triage pass
      // removed, which sliced `req.keep` and on the SACRIFICE printing gave
      // up nothing), but it ranked by `rankForAi` — CMC descending — while
      // every AI seat the ENGINE answers for ranks by POWER descending. This
      // arm is reached only when an AI plays the human's chair, so the same
      // model answering the same request gave up a different creature here
      // than in any other chair. One policy, one metric, one reading.
      handleCompleteKeepSacrifice(keepSacrificePolicy(pool, req));
      return 'keepSacrifice';
    }
    if (s.pendingCardPick) {
      const cp = s.pendingCardPick;
      const pool = cardPickPool(s, cp);
      const n = Math.min(cp.count ?? 1, pool.length);
      handleCompleteCardPick(cp.autoPick === 'smallest' ? worst(pool, n) : best(pool, n));
      return 'cardPick';
    }
    if (s.pendingLookRequest) { handleCompiledLookChoice('keep'); return 'look'; }
    if (s.pendingPlayerChoice) {
      // 3A — the policy's pick (engine/threat.js), the first candidate when
      // it has none to offer.
      const req = s.pendingPlayerChoice;
      const among = Array.isArray(req.among) ? req.among : [];
      handlePlayerChoice(chooseOpponent(s, 'player', { purpose: req.purpose, candidates: among }) || among[0] || null);
      return 'playerChoice';
    }
    if (s.pendingDiscardRequest) {
      const hand = s.playerHand || [];
      handleCompleteDiscard({ selectedInstanceIds: worst(hand, Math.min(s.pendingDiscardRequest.count ?? 1, hand.length)) });
      return 'discard';
    }
    if (s.isSearchingLibrary && librarySearch?.isOpen) {
      // A look-pick bottoms what it looked at; a search fails to find. Both
      // are the modal's own decline paths — nothing the opponent would not do.
      const looked = librarySearch.lookedCards || [];
      const lookedIds = new Set(looked.map(c => c.instanceId));
      const lib = s.playerLibrary || [];
      const newLibrary = librarySearch.mode === 'lookPick'
        ? [...lib.filter(c => !lookedIds.has(c.instanceId)), ...looked]
        : shuffle(lib);
      handleCompleteLibrarySearch({ assignments: {}, newLibrary });
      return 'librarySearch';
    }
    if ((s.pendingLandRequests || []).length > 0) {
      const req = s.pendingLandRequests[0];
      if (req.type === 'karooBounce') {
        const other = (s.playerBattlefield || []).find(c => c.instanceId !== req.instanceId && /\bland\b/i.test(c.typeLine || ''));
        handleLandChoice(other ? other.instanceId : req.instanceId);
      } else if (req.type === 'shockChoice') {
        handleLandChoice((s.playerLife ?? 40) > 6 ? 'pay' : 'tapped');
      } else {
        handleLandChoice('keep');
      }
      return 'landChoice';
    }
    if ((s.pendingTaxRequests || []).length > 0) { handleTaxChoice('pay'); return 'taxChoice'; }
    if ((s.pendingWardRequests || []).length > 0) { handleWardChoice('pay'); return 'wardChoice'; }
    return null;
  };

  if (import.meta.env.DEV) {
    const live = () => gameStateRef.current || gameState;
    const find = (name, zone) => {
      const hay = live()?.[zone] || [];
      const hit = hay.find(c => c.name?.toLowerCase() === String(name).toLowerCase());
      if (!hit) throw new Error(`No "${name}" in ${zone}. Present: ${hay.map(c => c.name).join(', ') || '(empty)'}`);
      return hit;
    };
    // 4A (§0.4 M27) — a permanent by NAME over every seat's battlefield.
    // `find(name, 'aiBattlefield')` is still there and still means that one
    // zone; this is for the verbs that cannot know which board a card is on
    // (`block`, at a pod).
    //
    // Wave-4 fix pass, round 2 — the search is RANKED, not "the first seat
    // holding one". Every board this playtester ships plays a MIRROR, so a
    // bare name matches on both sides: the round-1 first-hit search resolved
    // `block`'s ATTACKER to the caller's OWN copy at two seats, whereupon
    // `handleBlockAttacker` saw one seat for both cards and returned `prev`
    // — no block, no log line, no error, on the table shape 0.1 has always
    // driven. `findPermanentNamed` (engine/seats.js) takes the knobs that
    // decide it, and is pinned there on applied state — round 3 adds the
    // third, `onlySeat`, because a RANK cannot say "on this board and no
    // other" and round 2 used one where it meant that.
    const findAnywhere = (name, opts = undefined) => {
      const state = live();
      const hit = findPermanentNamed(state, name, opts);
      if (!hit) {
        // Round 3 — a MISS on `onlySeat` says which board it looked at and
        // lists it, which is the message `find(name, 'playerBattlefield')`
        // raised before 4A, word for word: a scenario script that asked for
        // a blocker the human does not have gets its old error back.
        if (opts?.onlySeat) {
          const key = zoneKey(opts.onlySeat, 'Battlefield');
          const board = state?.[key] || [];
          throw new Error(`No "${name}" in ${key}. Present: ${board.map(c => c.name).join(', ') || '(empty)'}`);
        }
        const scope = opts?.exceptSeat ? ` outside ${opts.exceptSeat}` : '';
        throw new Error(`No "${name}" on any battlefield${scope}. Present: ${allOf(state, 'Battlefield').map(c => c.name).join(', ') || '(empty)'}`);
      }
      return hit;
    };
    /** Is this trailing argument a seat id rather than a card name? */
    const isSeatIdArg = (state, v) => typeof v === 'string' && seatsOf(state).includes(v);
    // 0.7.2 R1 — a ghost (castable from another zone) must be playable by
    // name too, or the harness cannot drive the new surface. Hand first, so
    // a same-name hand copy keeps winning; the ghost is the fallback.
    const findPlayable = (name) => {
      const hand = live()?.playerHand || [];
      const wanted = String(name).toLowerCase();
      const hit = hand.find(c => c.name?.toLowerCase() === wanted);
      if (hit) return hit;
      const ghost = ghostHandEntries(live(), 'player')
        .find(g => g.card.name?.toLowerCase() === wanted);
      if (ghost) return ghost.card;
      // EDHREC cluster 129 — a face's own name finds its card, with the face
      // chosen: cast('Stomp') is Bonecrusher Giant cast as its Adventure.
      for (const c of [...hand, ...ghostHandEntries(live(), 'player').map(g => g.card)]) {
        const face = (c.cardFaces || []).findIndex(f => f?.name?.toLowerCase() === wanted);
        if (face >= 0) return { ...c, chosenHalf: face };
      }
      throw new Error(`No "${name}" in hand or castable from another zone. Holding: ${hand.map(c => c.name).join(', ') || '(empty)'}`);
    };
    const api = {
      // — playing from hand, or a ghost castable from another zone —
      // EDHREC cluster 129 — `face` names the face to cast (no question asked).
      cast: (name, face = null) => { const c = findPlayable(name); handlePlayerCastSpell(face == null ? c : { ...c, chosenHalf: face }); },
      // EDHREC cluster 131 — the open Ring-bearer question, answered by name;
      // and a seat's Ring (tempted count, level, bearer name).
      chooseRingBearer: (name) => {
        const req = live()?.pendingResolutionChoice;
        if (req?.resumeKey !== 'ringBearer') throw new Error('No Ring-bearer choice is open.');
        const hit = (req.cards || []).find(c => c.name?.toLowerCase() === String(name).toLowerCase());
        if (!hit) throw new Error(`"${name}" is not offered as a Ring-bearer: ${(req.cards || []).map(c => c.name).join(', ')}`);
        setGameState(prev => resumeAiQueueIfIdle(answerResolutionChoice(prev, [hit.instanceId], { tokensData })));
      },
      ring: (seat = 'player') => {
        const state = live(), e = (state?.emblems || []).find(x => x.kind === 'theRing' && x.controller === seat);
        const bearer = (state?.[zoneKey(seat, 'Battlefield')] || []).find(c => c.ringBearer?.controller === seat && !c.phasedOut);
        return { tempted: e?.tempted || 0, level: Math.min(4, e?.tempted || 0), bearer: bearer?.name || null };
      },
      // The open face question (split, adventure, modal double-faced), answered by face index.
      chooseFace: (index) => {
        if (!splitFacePrompt) throw new Error('No face choice is open.');
        splitFacePrompt.onChoose(index);
      },
      resolutionChoice: answer => setGameState(prev=>resumeAiQueueIfIdle(answerResolutionChoice(prev,answer,{tokensData}))),
      chooseAttachment: attachment => {
        if (live()?.pendingAsEntersChoice?.kind !== 'auraAttachment') throw new Error('No Aura attachment choice is open.');
        handleAsEntersChoice(attachment);
      },
      playLand: (name,faceIndex) => handlePlayerPlayLand(findPlayable(name),faceIndex),
      // 0.7.3 S8 — the drag-to-arrange write, by NAME, through the same
      // handler the pointer drop calls. beforeName null moves to the end.
      reorder: (name, beforeName = null) => {
        const bf = live()?.playerBattlefield || [];
        const dragged = bf.find(c => c.name?.toLowerCase() === String(name).toLowerCase());
        if (!dragged) throw new Error(`No "${name}" on your battlefield.`);
        let beforeId = null;
        if (beforeName != null) {
          const before = bf.find(c => c.name?.toLowerCase() === String(beforeName).toLowerCase());
          if (!before) throw new Error(`No "${beforeName}" on your battlefield.`);
          beforeId = before.instanceId;
        }
        handleReorderBattlefield(dragged.instanceId, beforeId);
      },
      castCommander: (name, face = null) => handlePlayerCastCommander(name ? commanderEntries(gameStateRef.current.playerCommandZone).find(e=>e.commander.name===name||e.commander.instanceId===name)?.commander.instanceId || name : undefined, face),
      // 0.7.19 — cycling/typecycling, by name, through the same handler the
      // hand card's Cycle button calls. The 0.7.2 R1 note above applies: a
      // harness that cannot reach a new surface cannot test it.
      cycle: (name) => handlePlayerCycle(find(name, 'playerHand')),
      suspend: (name) => handlePlayerSuspend(find(name,'playerHand')),
      // EDHREC cluster 209 — cast face down by the card's real name; turn face
      // up by its real name (the face-down object's front) or its id.
      castFaceDown: (name) => handlePlayerCastFaceDown(find(name,'playerHand')),
      // EDHREC cluster 212 — foretell by name, through the Foretell item's handler.
      foretell: (name) => handlePlayerForetell(find(name,'playerHand')),
      plot: (name) => handlePlayerPlot(find(name,'playerHand')),
      turnFaceUp: (name, kind = null) => {
        const field = gameStateRef.current?.playerBattlefield || [];
        const hit = field.find(c => c.instanceId === name || c.faceDownFront?.name?.toLowerCase() === String(name).toLowerCase());
        if (!hit) throw new Error(`No face-down "${name}" on your battlefield.`);
        handlePlayerTurnFaceUp(hit, null, kind);
      },
      // EDHREC cluster 281 — unlock a Room's door by the Room's name (any of
      // its door names) or id, and the door's index or name.
      unlockDoor: (name, door) => {
        const field = gameStateRef.current?.playerBattlefield || [];
        const named = n => String(n || '').toLowerCase() === String(name).toLowerCase();
        const hit = field.find(c => isRoom(c) && (c.instanceId === name || named(c.name) || [0, 1].some(i => named(doorFace(c, i)?.name))));
        if (!hit) throw new Error(`No Room "${name}" on your battlefield.`);
        const index = typeof door === 'number' ? door : [0, 1].find(i => doorFace(hit, i)?.name?.toLowerCase() === String(door).toLowerCase());
        handlePlayerUnlockDoor(hit, index);
      },
      // — the board —
      activate: (name, zone = 'battlefield') => handlePlayerActivateAbility(find(name, zone === 'graveyard' ? 'playerGraveyard' : 'playerBattlefield')),
      // Faceoff 2026-09-16 — run an AI seat's action list as if a model had
      // replied it (the seat's own vocabulary: `ai` ids and seat targets), so a
      // drive can put the queue in front of a shape only a model produces —
      // the attack declared from a main phase at a four-seat table.
      aiActions: (seat, actions) => {
        // The seat's own decision may be pending its stagger; a new table
        // generation retires it (the guard every decision and resume checks),
        // so the fed list is the only one that runs.
        tableGenRef.current += 1;
        // 0.51.0 — fix pass 2: and the flags the retired decision held — the
        // responding flag (a response run's `finally` skips a retired
        // generation, so it was left up for good and every AI response
        // window after it auto-passed) and the thinking flag's token.
        aiRespondingRef.current = false;
        aiSkipRef.current.thinker = null;
        setIsAiThinking(false);
        stopPokerFaces();   // 0.51.0 — a poker-face pause belongs to the retired generation too
        // 0.51.0 fix pass — settled as the run STARTS, as it always was: the
        // run's own promise now settles only once the whole list is over,
        // and a drive that awaits this verb before releasing its `holdAi`
        // must not release it after the run has already ended.
        executeAiActionList(actions, { seat });
        return Promise.resolve();
      },
      // …and the hold a drive sets around a load so no seat decides before
      // the list is fed: the decision effect asks nothing while it is on.
      holdAi: (on) => { holdAiDecisionsRef.current = !!on; },
      openZone: (zone = 'graveyard', seat = 'player') => openZoneBrowser(seat, zone),
      tap: (name) => handleCardTapToggle(find(name, 'playerBattlefield').instanceId, 'player'),
      // 0.7.20 ZC — `attack` declares the named creatures as ONE declaration
      // (what a driver means by it); `mark` is the Swords button, and
      // `confirmAttackers` the panel's confirm.
      // 4A (§0.4 M27) — the OLD SIGNATURES ARE THE TWO-SEAT DEFAULTS: every
      // one of these still means exactly what it meant, and the seat is an
      // OPTIONAL extra argument. `attack('Grizzly Bears')` is the swing it
      // always was; `attack('Grizzly Bears', 'ai2')` says at whom.
      attack: (...args) => {
        const live = gameStateRef.current || gameState;
        // The last argument is a seat id when it names a live opponent —
        // no card is called `ai2`, so this cannot swallow a creature's name.
        const defender = isSeatIdArg(live, args[args.length - 1]) ? args.pop() : undefined;
        const refusal = declarationRefusal(live, 'player');
        if (refusal) { notifyRule(refusal); return; }
        commitAttackers('player', args.map(n => ({
          cardId: find(n, 'playerBattlefield').instanceId, defender
        })));
      },
      mark: (name, defender = undefined) =>
        handleDeclareAttacker(find(name, 'playerBattlefield').instanceId, 'player',
          defender === undefined ? undefined : null, defender),
      confirmAttackers: () => handleConfirmAttackers('player'),
      band: () => handleBandAttackers('player'),
      // 0.51.0 — the combat bar's presses, so a driver never matches button
      // text: `confirmBlocks` is "Confirm Blocks" for the human's seat;
      // `aiBlocks` is the AI seat's declaration (the open window's seat by
      // default; false when refused); `combat` presses whatever the bar's
      // primary is right now — what Space does — and returns its key.
      confirmBlocks: () => handleCombatBarAction({ key: 'confirmBlocks', seat: humanSeat(live()) || 'player' }),
      aiBlocks: (seat) => handleAiDeclareBlockers({ seat: seat || blockWindowOf(live()).pendingSeat || undefined }),
      combat: () => {
        const s = live();
        const m = combatBarModel(s, { sandbox: sandboxMode, viewer: humanSeat(s), armedBlockerId: activeBlockingCreatureId,
          shortOf: seat => seatShortIn(s, seat), possessiveOf: seat => seatPossessiveIn(s, seat) });
        const action = m.actions.find(a => a.key === m.primaryKey);
        if (!action) throw new Error(`No combat action right now (${m.step}): ${m.hint || 'not in combat'}`);
        handleCombatBarAction(action);
        return action.key;
      },
      // The blocker is YOURS and the attacker is somebody else's — the
      // two-seat meaning this verb has always had, and the only reading that
      // makes sense at a pod either. So the two halves are searched
      // DIFFERENTLY, and round 3 of the wave-4 fix pass is the difference:
      //
      //   blocker  — `onlySeat: 'player'`, a FILTER. This API drives the
      //              human's chair and blocks are declared by the defending
      //              player; a name that is not on your board is a MISS with
      //              the pre-4A error, never somebody else's copy.
      //   attacker — every OTHER seat's board (at a pod it may be a third
      //              seat's), ranked so a creature that is actually attacking
      //              beats an idle mirror copy of the same name.
      //
      // Round 2 asked for the blocker with `prefer: h => h.seat === 'player'`,
      // which is a rank and not a filter: `d.block('Swamp','Grizzly Bears')`
      // on a mirror board fell through to the OPPONENT's Swamp, whereupon
      // the attacker — searched `exceptSeat: 'ai'` — resolved to the human's
      // own Grizzly Bears, and a land "blocked" a creature that was not
      // attacking. Log line, no throw, no toast, no refusal.
      block: (blocker, attacker) => {
        const b = findAnywhere(blocker, { onlySeat: 'player' });
        const a = findAnywhere(attacker, { exceptSeat: b.seat, prefer: h => !!h.card.attacking });
        return handleBlockAttacker(b.card.instanceId, a.card.instanceId);
      },
      // — priority and phases —
      pass: () => passPriorityFor('player', { manual: true }),
      passUntilResolved: () => passUntilResolved(),
      nextStep: () => handleProgressPhase(),
      // 0.51.0 — the stop settings, read and written through the table's own
      // setters (persisted as the panel persists them). `toggleStop` defaults
      // to the opponents' row, the one a drive is usually about.
      stops: () => stopSettings,
      setStops: (patch) => updateStops(patch),
      // 0.51.0 — the AI poker face: `pokerFace()` reads it, `pokerFace(on)`
      // sets it (stored as the panel's row stores it; an open panel follows).
      pokerFace: (on) => (on === undefined ? readPokerFace() : writePokerFace(on)),
      // …and the real decision durations its pauses are drawn from, per seat and kind.
      thinkTimes: () => JSON.parse(JSON.stringify(aiSkipRef.current.thinkTimes || {})),
      // 0.51.0 — fix pass 2: every AI refusal of this board, relabelled for
      // the real table (they are no longer game-log lines — `noteRefusals`):
      // what the pod gate and the "no refusal" checks read now.
      refusals: () => [...(aiSkipRef.current.refusalLog || [])],
      // …the refusals waiting for each seat's next prompt (`takeRefusals`), read without taking them.
      pendingRefusals: () => JSON.parse(JSON.stringify(aiSkipRef.current.refusals || {})),
      // …and the parked queue's wake-up, armed where a run's exit would arm
      // it (`armQueueResume`), so a drive can put one inside a decision.
      wakeQueue: () => { armQueueResume(); return true; },
      toggleStop: (step, row = 'theirs') => toggleStepStop(step, row),
      // — servicing whatever prompt is open —
      // 4A (§0.4 M27) — `side` defaults to 'ai' as it always has, and now
      // accepts ANY seat id; an unknown one still reads the player's board,
      // the bias this verb has had since 0.4.2.
      target: (name, side = 'ai') => {
        const seat = seatsOf(live()).includes(side) ? side : 'player';
        handleTargetSelected(find(name, zoneKey(seat, 'Battlefield')), seat);
      },
      // Services whichever cost picker is open — a spell's additional cost
      // (Y1b) or an activated/mana ability's (R2, Y1c). They are different
      // prompts with different handlers, and a harness should not have to know
      // which one it tripped.
      allocateMana:mana=>setGameState(prev=>allocateMana(prev,mana,{tokensData})),
      zoneTarget:(name,side=null)=>{const prompt=zoneTargetPrompt();const target=prompt?.candidates.find(c=>c.name===name&&(!side||c.owner===side));if(!target)throw new Error('No legal zone target '+name);handleZoneTargetChosen([target.instanceId]);},
      zoneTargets:(...names)=>{const prompt=zoneTargetPrompt();if(!prompt)throw new Error('No zone target choice');const ids=names.map(name=>{const c=prompt.candidates.find(c=>c.name===name);if(!c)throw new Error('No legal zone target '+name);return c.instanceId;});handleZoneTargetChosen(ids);},
      payCost: (...names) => {
        const choice = castCostChoice || abilityCostChoice;
        if (!choice) throw new Error('No cost prompt is open.');
        const pool = choice.candidates || [];
        // EDHREC cluster 545 — a name given twice picks two objects of that
        // name (craft's two creatures, one on the battlefield and one in the graveyard).
        const ids = [];
        names.forEach(n => {
          const hit = pool.find(c => c.name?.toLowerCase() === String(n).toLowerCase() && !ids.includes(c.instanceId));
          if (!hit) throw new Error(`"${n}" is not a legal choice. Offered: ${pool.map(c => c.name).join(', ') || '(none)'}`);
          ids.push(hit.instanceId);
        });
        if (castCostChoice) handleCompleteCastCost({ selectedInstanceIds: ids });
        else handleAbilityCostChosen(ids);
      },
      // Services whichever modal prompt is open — the cast-time choice
      // (0.5.2, before targeting) or the legacy resolution-time one.
      finishTargets: () => finishOptionalTargets(),
      chooseModes: (...indices) => {
        if (['alternative','graveyard'].includes(castCostChoice?.mode)) return handleChooseAdditionalCost(indices[0]);
        // EDHREC cluster 57 — the gift promise: 0 declines, n promises to the nth recipient.
        if (giftChoice) {
          const c = giftChoice; setGiftChoice(null);
          const to = indices[0] > 0 ? (c.recipients[indices[0] - 1] || false) : false;
          return executeCastSpell({ ...c.card, giftPromised: to }, c.isKicked, c.explicitTargetId, c.addlChoice);
        }
        if (evokeChoice) {
          const c = evokeChoice; setEvokeChoice(null);
          const chosen = indices[0] === 0;
          // EDHREC cluster 551 / 562 — a commander's mutate or offering, back through the command-zone cast.
          if (c.commanderCast) return handlePlayerCastCommander(c.commanderCast.id, c.commanderCast.face, c.keyword === 'offering' ? { offered: chosen } : { mutating: chosen });
          return executeCastSpell(c.keyword === 'bestow'
            ? (chosen ? bestowCard({ ...c.card, bestowChosen: true }) : { ...c.card, bestowChosen: false })
            : c.keyword === 'impending' ? { ...c.card, impended: chosen }
            : c.keyword === 'dash' ? { ...c.card, dashed: chosen }
            : c.keyword === 'blitz' ? { ...c.card, blitzed: chosen }
            : c.keyword === 'warp' ? { ...c.card, warped: chosen }
            // EDHREC cluster 244 — prototype: the prototyped card, or the printed one.
            : c.keyword === 'prototype' ? (chosen ? prototypeCard(c.card) : { ...c.card, prototyped: false })
            // EDHREC cluster 245 — emerge: the sacrifice is picked next.
            : c.keyword === 'emerge' ? { ...c.card, emerged: chosen }
            : c.keyword === 'offering' ? { ...c.card, offered: chosen }
            // EDHREC cluster 246 — prowl and freerunning.
            : c.keyword === 'cleave' ? (chosen ? cleaveCard(c.card) : { ...c.card, cleaved: false })
            : c.keyword === 'prowl' ? { ...c.card, prowled: chosen }
            : c.keyword === 'freerunning' ? { ...c.card, freerun: chosen }
            // EDHREC cluster 254 — surge and spectacle.
            : c.keyword === 'surge' ? { ...c.card, surged: chosen }
            : c.keyword === 'spectacle' ? { ...c.card, spectacled: chosen }
            // EDHREC cluster 552 — sneak: its attacker is picked next.
            : c.keyword === 'sneak' ? { ...c.card, sneaked: chosen }
            : c.keyword === 'teamwork' ? { ...c.card, teamworked: chosen }
            : c.keyword === 'webSlinging' ? { ...c.card, webSlung: chosen }
            // EDHREC cluster 258 — awaken: its land is picked next.
            : c.keyword === 'awaken' ? { ...c.card, awakened: chosen }
            // EDHREC cluster 551 — mutate: its creature is picked next.
            : c.keyword === 'mutate' ? { ...c.card, mutating: chosen }
            // EDHREC cluster 260 — More Than Meets the Eye: the converted face.
            : c.keyword === 'moreThanMeetsTheEye' ? (chosen ? convertedFaceOf(c.card) : { ...c.card, castConverted: false })
            : c.keyword === 'pitch' ? { ...c.card, pitched: chosen }
            : { ...c.card, evoked: chosen }, c.isKicked, c.explicitTargetId, c.addlChoice);
        }
        if (payGatePrompt) return handleCompletePayGate({ selectedIndices: indices });
        if (mayGatePrompt) return handleCompleteMayGate({ selectedIndices: indices });
        if (castModalChoice) return handleCompleteCastModal({ selectedIndices: indices });
        if (gameStateRef.current?.pendingResolutionCast) return handleResolutionCastChoice({ selectedIndices: indices });
        return handleCompleteModalChoice({ selectedIndices: indices });
      },
      // 0.6.0 E5 — answer a compiled scry/surveil: 'keep' | 'bottom' | 'graveyard'.
      answerLook: (answer) => handleCompiledLookChoice(answer),
      // 0.6.0 E8b — answer the keep-sacrifice choice by NAME.
      keepCreatures: (...names) => {
        const field = (gameStateRef.current || gameState)?.playerBattlefield || [];
        const ids = names.map(n => {
          const hit = field.find(c => c.name?.toLowerCase() === String(n).toLowerCase());
          if (!hit) throw new Error(`"${n}" is not on your battlefield.`);
          return hit.instanceId;
        });
        handleCompleteKeepSacrifice(ids);
      },
      // 0.6.0 E8c — answer a card-pick (Oildeep's peek at the AI's hand) by
      // NAME; pickCards() with no names (or declinePick) declines a min-0 pick.
      pickCards: (...names) => {
        const req = live()?.pendingCardPick;
        if (!req) throw new Error('No card-pick prompt is open.');
        if (names.length > req.count) throw new Error(`This pick allows at most ${req.count} card(s).`);
        const pool = cardPickPool(live(), req);
        const used = new Set();
        const ids = names.map(n => {
          const hit = pool.find(c => !used.has(c.instanceId) && c.name?.toLowerCase() === String(n).toLowerCase());
          if (!hit) throw new Error(`"${n}" is not a legal pick in ${req.zone} (legal: ${pool.map(c => c.name).join(', ') || 'nothing'}).`);
          used.add(hit.instanceId);
          return hit.instanceId;
        });
        handleCompleteCardPick(ids);
      },
      declinePick: () => {
        const req = live()?.pendingCardPick;
        if (!req) throw new Error('No card-pick prompt is open.');
        if ((req.min ?? 0) > 0) throw new Error('This pick is mandatory — pickCards(...) a card (the UI Cancel auto-picks the biggest).');
        handleCompleteCardPick([]);
      },
      // 0.6.0 E8c — answer a chooseOne trigger prompt (Z5/E7b/punisher) by
      // option index; choose() with no index declines a min-0 choice. A
      // mandatory choice (min 1, the punisher) refuses an empty or
      // out-of-range answer the way pickCards refuses an unknown name —
      // the UI's Resolve button enforces the same floor.
      choose: (...indices) => {
        if (!choicePrompt) throw new Error('No chooseOne prompt is open.');
        const lo = choicePrompt.min ?? 1;
        const labels = choicePrompt.labels || [];
        if (indices.length < lo) throw new Error(`This choice requires at least ${lo} option(s): ${labels.join(' | ')}`);
        if (indices.some(i => !Number.isInteger(i) || i < 0 || i >= labels.length)) {
          throw new Error(`Option index out of range (0..${labels.length - 1}).`);
        }
        return handleCompleteChoicePrompt({ selectedIndices: indices });
      },
      // 0.6.0 E12a — answer the mana-payment modal, choosing X. Mirrors
      // exactly what the modal's Confirm does (solve against every source,
      // then the same handler), so the harness drives an X spell the way a
      // player does rather than through a second implementation.
      // 5A fix round 2 (problem 5) — answer a parked "choose a player" the way
      // a nameplate click or a number key does; refuses a seat the request
      // did not offer, the way `pickCards` refuses an unknown name.
      choosePlayer: (seat) => {
        const req = live()?.pendingPlayerChoice;
        if (!req) throw new Error('No choose-a-player prompt is open.');
        const among = Array.isArray(req.among) ? req.among : [];
        if (!among.includes(seat)) throw new Error(`"${seat}" is not offered by "${req.sourceCardName || 'Choose a player'}". Offered: ${among.join(', ') || '(none)'}`);
        return handlePlayerChoice(seat);
      },
      payX: (x = 0) => {
        const req = manaPayment;
        if (!req) throw new Error('No mana-payment prompt is open.');
        const live = gameStateRef.current || gameState;
        const attempt = solveManaPayment(req.cost, live.playerManaPool,
          live.playerBattlefield || [], req.cost.x > 0 ? x : 0,
          playerSolveCtx(live, req.ability?null:req.card,req.ability?req.card:null,req.addlChoice,req.ability));
        if (!attempt.ok) throw new Error(`Cannot pay ${req.card?.name} with X=${x}.`);
        handleManaPaymentConfirm(attempt, req.cost.x > 0 ? x : 0);
      },
      payXLife: (n) => {
        const c = xLifeChoice;
        if (!c) throw new Error('No "pay X life" prompt is open.');
        const x = Math.max(0, Math.min(c.maxLife, Number(n) || 0));
        setXLifeChoice(null);
        if (c.mode === 'loyalty') beginAbilityActivation(c.card, c.ability, { ...c.chosen, loyaltyX: x }, c.needIndex);
        else if (c.mode === 'energy') beginAbilityActivation(c.card, c.ability, { ...c.chosen, energyX: x }, c.needIndex);
        else executeCastSpell(c.card, c.isKicked, c.explicitTargetId, { ...c.addlChoice, xLife: x });
      },
      chooseColor: (sym) => {
        const c = manaColorChoice;
        if (!c) throw new Error('No mana-colour prompt is open.');
        setManaColorChoice(null);
        if (c.kind === 'tap') { handleCardTapToggle(c.cardId, c.side, { color: String(sym).toUpperCase() }); return; }
        finalizeAbilityActivation(c.card, c.ability, {
          payment: c.payment, cost: c.cost, chosen: c.chosen, manaColor: String(sym).toUpperCase()
        });
      },
      // — waiting —
      // A scenario usually starts with priority on the AI, so a script that
      // acts immediately acts too early and its call is silently dropped by
      // `passPriorityFor`'s `priorityPlayer !== side` guard. These make the
      // wait explicit instead of leaving every caller to invent a sleep.
      until: (predicate, timeoutMs = 30000) => new Promise((resolve, reject) => {
        const started = Date.now();
        const check = () => {
          try {
            if (predicate(live())) return resolve(true);
          } catch (e) { return reject(e); }
          if (Date.now() - started > timeoutMs) {
            return reject(new Error(`until(): timed out after ${timeoutMs}ms`));
          }
          setTimeout(check, 50);
        };
        check();
      }),
      waitForPriority: (side = 'player', timeoutMs = 30000) =>
        api.until(s => s?.priorityPlayer === side, timeoutMs),
      waitForStack: (length = 0, timeoutMs = 30000) =>
        api.until(s => (s?.stack || []).length === length, timeoutMs),

      // — inspection, so a harness can assert without scraping the DOM —
      hand: () => (live()?.playerHand || []).map(c => c.name),
      // 4A (§0.4 M27) — `board()` is still your own board; `board('ai')` is
      // still the opponent's; `board('ai2')` is the pod's third seat. An
      // attacking creature says whom it attacks, but only when there is more
      // than one answer — the two-seat string is unchanged.
      board: (side = 'player') => {
        const state = live();
        const seat = seatsOf(state).includes(side) ? side : 'player';
        const many = opponentsOf(state, seat).length > 1;
        return (state?.[zoneKey(seat, 'Battlefield')] || []).map(c => {
          const aim = c.attacking && many ? ` → ${labelFor(defenderOf(state, c, seat))}` : '';
          return `${c.name}${c.tapped ? ' (tapped)' : ''}${c.attacking ? ` (attacking${aim})` : ''}`;
        });
      },
      stack: () => (live()?.stack || []).map(i => `${i.card?.name} [${i.controller}]`),
      log: (n = 12) => (live()?.logHistory || []).slice(-n),
      // Which prompt is currently blocking, if any — the harness's version of
      // "look at the screen".
      prompt: () => {
        if (live()?.pendingAsEntersChoice?.kind === 'auraAttachment') return {
          kind: 'auraAttachment', source: live().pendingAsEntersChoice.cardName,
          options: live().pendingAsEntersChoice.options
        };
        if(live()?.pendingResolutionChoice)return {...live().pendingResolutionChoice,kind:'resolutionChoice',choiceKind:live().pendingResolutionChoice.kind};
        if (giftChoice) return { kind: 'giftChoice', source: giftChoice.card.name, gift: giftChoice.gift.label, recipients: giftChoice.recipients };
        if (splitFacePrompt) return { kind: 'faceChoice', card: splitFacePrompt.card.name,
          faces: faceChoicesOf(splitFacePrompt.card, splitFacePrompt.zone).map(f => ({ index: f.index, name: f.name, adventure: f.adventure })) };
        if (evokeChoice) return { kind: evokeChoice.keyword === 'bestow' ? 'bestowChoice' : 'evokeChoice', source: evokeChoice.card.name, keyword: evokeChoice.keyword || 'evoke' };
        if (castCostChoice) return { kind: 'castCost', mode: castCostChoice.mode,
          options: castCostChoice.options?.map(({ optionIndex, label, available }) => ({ optionIndex, label, available })),
          candidates: (castCostChoice.candidates || []).map(c => c.name) };
        if(zoneTargetPrompt())return {kind:'zoneTarget',card:zoneTargetPrompt().card.name,candidates:zoneTargetPrompt().candidates.map(c=>c.name)};
        if (abilityCostChoice) return { kind: 'abilityCost', card: abilityCostChoice.card?.name, candidates: (abilityCostChoice.candidates || []).map(c => c.name) };
        if (targeting) return { kind: 'targeting', card: targeting.card?.name, ...(targeting.multi ? {selected:targeting.multi.collected.length,count:targeting.multi.count,min:targeting.multi.min} : {}) };
        if(live()?.pendingManaAllocation)return {kind:'manaAllocation',...live().pendingManaAllocation};
        if (live()?.pendingResolutionCast && !anyComponentPrompt()) return { kind: 'resolutionCast',
          source: live().pendingResolutionCast.sourceCardName,
          cards: resolutionCastCandidates(live()).map(c => c.name) };
        if (manaPayment) return { kind: 'manaPayment', card: manaPayment.card?.name };
        if (modalChoice) return { kind: 'modalChoice' };
        // Play report — the graveyard pick (a resolution's question since it gates the loop).
        if (reanimatePick) return { kind: 'graveyardPick', source: reanimatePick.sourceCardName, destination: reanimatePick.destination || 'battlefield' };
        if (castModalChoice) return { kind: 'castModalChoice', card: castModalChoice.card?.name };
        if (payGatePrompt) return { kind: 'payGate', source: payGatePrompt.sourceCardName, cost: payGatePrompt.costLabel };
        if (mayGatePrompt) return { kind: 'mayGate', source: mayGatePrompt.sourceCardName, effect: mayGatePrompt.effectText };
        if (choicePrompt) return { kind: 'chooseOne', source: choicePrompt.sourceCardName, labels: choicePrompt.labels };
        if (live()?.pendingKeepSacrifice) return { kind: 'keepSacrifice', source: live().pendingKeepSacrifice.sourceCardName, keep: live().pendingKeepSacrifice.keep };
        if (live()?.pendingCardPick) {
          const cp = live().pendingCardPick;
          return { kind: 'cardPick', source: cp.sourceCardName, zone: cp.zone, count: cp.count, min: cp.min, action: cp.action, label: cp.label, chained: !!cp.then, candidates: cardPickPool(live(), cp).map(c => c.name) };
        }
        // 5A fix round 2 (verifier problem 5) — the ONE request this step
        // made answerable on the nameplates was invisible here: a driver saw
        // `null` while the loop was parked on it. Same shape as the other
        // state-carried requests below.
        if (live()?.pendingPlayerChoice) {
          const pc = live().pendingPlayerChoice;
          return { kind: 'playerChoice', source: pc.sourceCardName, purpose: pc.purpose || null, who: pc.who || null, among: pc.among || [], prompt: pc.prompt || null };
        }
        if (manaColorChoice) return { kind: 'manaColor', card: manaColorChoice.card?.name };
        if (xLifeChoice) return { kind: xLifeChoice.mode === 'loyalty' ? 'loyaltyX' : xLifeChoice.mode === 'energy' ? 'energyX' : 'xLife', card: xLifeChoice.card?.name, max: xLifeChoice.maxLife };
        if (abilityPicker) return { kind: 'abilityPicker', card: abilityPicker.card?.name };
        if (commanderChoice) return { kind: 'commanderChoice' };
        if (live()?.mulliganPhase === 'opening') return { kind: 'openingHand', cards: openingHandCards(live()).map(c => c.name) };
        if (gameState?.mulliganPhase) return { kind: 'mulligan' };
        // Requests that ride on GAME STATE rather than component state — the
        // harness has to see these too, or a resolution that is merely
        // waiting looks like one that silently did nothing.
        if (live()?.pendingLookRequest) {
          return { kind: 'look', mode: live().pendingLookRequest.mode, remaining: live().pendingLookRequest.remaining };
        }
        if (live()?.pendingDiscardRequest) {
          return { kind: 'discard', count: live().pendingDiscardRequest.count };
        }
        if (live()?.isSearchingLibrary) return { kind: 'librarySearch' };
        if ((live()?.pendingLandRequests || []).length > 0) return { kind: 'landChoice' };
        if ((live()?.pendingTaxRequests || []).length > 0) return { kind: 'taxChoice' };
        if ((live()?.pendingWardRequests || []).length > 0) return { kind: 'wardChoice' };
        return null;
      },
      discard: (...names) => {
        const req = live()?.pendingDiscardRequest;
        if (!req) throw new Error('No discard prompt is open.');
        const hand = live()?.playerHand || [];
        // Each name claims a DISTINCT card, or discard('Forest','Forest')
        // silently resolves to the same instance twice and sheds one card.
        const used = new Set();
        const ids = names.map(n => {
          const hit = hand.find(c => !used.has(c.instanceId) && c.name?.toLowerCase() === String(n).toLowerCase());
          if (!hit) throw new Error(`"${n}" is not in hand (or already picked). Holding: ${hand.map(c => c.name).join(', ') || '(empty)'}`);
          used.add(hit.instanceId);
          return hit.instanceId;
        });
        handleCompleteDiscard({ selectedInstanceIds: ids });
      },
      // — scenarios (Y2a) —
      // Loading replaces the whole board, so it also clears every open prompt:
      // a targeting session left over from the previous scenario would attach
      // itself to a card that no longer exists.
      load: async (spec) => {
        const loadRequest = ++tableLoadRequestRef.current;
        let result;
        try { result = await loadScenario(spec); }
        catch (error) {
          if (tableLoadRequestRef.current !== loadRequest) return { ok: false, superseded: true };
          throw error;
        }
        const { state: loaded, warnings, exactCapture } = result;
        if (tableLoadRequestRef.current !== loadRequest) return { ok: false, superseded: true };
        if (exactCapture && !canRestorePendingRequests(loaded)) {
          throw new Error('This capture contains an unfinished choice that cannot be restored yet.');
        }
        // 0.9.0 W0 0C — who sits at the table belongs to the SESSION (the
        // home screen's "Let an AI play my seat"), not to the board a
        // scenario describes: a spec with no seat records keeps the running
        // game's. Without this the scenario driver's AI-played player seat
        // turned back into a human the moment a board loaded, and the loop
        // parked on that human's first stop.
        // 3A — and a POD spec that does not name the player's seat keeps the
        // session's record for it too (an AI-played chair stays AI-played
        // when the three-seat fixture loads), the spec's other seats as read.
        // 5A fix round 2 (verifier problem 5) — WHO sits is the session's;
        // HOW they left is the previous board's. A record kept from the
        // session carries that game's `eliminated` and `spectating` stamps,
        // and a human who lost the last game stayed a spectator in every
        // scenario loaded after it. The kept records are reseated: kind and
        // persona stay, the departure does not.
        const reseat = (rec) => {
          if (!rec || typeof rec !== 'object') return rec;
          const kept = { ...rec };
          delete kept.eliminated;
          delete kept.spectating;
          return kept;
        };
        const reseatAll = (recs) => Object.fromEntries(Object.entries(recs).map(([id, rec]) => [id, reseat(rec)]));
        const seated = live()?.seats;
        const namesPlayer = Array.isArray(spec?.seats) && spec.seats.some(e => e?.id === 'player');
        const state = exactCapture || !seated ? loaded
          : !loaded.seats ? { ...loaded, seats: reseatAll(seated) }
            : (!namesPlayer && seated.player) ? { ...loaded, seats: { ...loaded.seats, player: reseat(seated.player) } }
              : loaded;
        // Round 3 of the wave-4 fix pass (verifier problem 3) — THROUGH THE
        // ONE LIST. This was a hand-written list of TWELVE prompt names (round
        // 3 wrote "eleven", and round 4's verifier counted the `setX(null)`
        // calls: twelve named, twelve unnamed, and `COMPONENT_PROMPTS` holds
        // exactly those twenty-four). The reason the list existed is stated
        // right above ("a targeting session left over from the previous
        // scenario would attach itself to a card that no longer exists") —
        // which is exactly as true of the twelve it did NOT name, among them a
        // Brainstorm, a library search and five of the six cast-time choices
        // (it named `reanimatePick`, the sixth). 0.7.3 had already had to add
        // two of them by hand. `closeComponentPrompts` is the list's reader,
        // so a prompt added to `COMPONENT_PROMPTS` is cleared here from the
        // day it is born.
        closeComponentPrompts();
        dragRef.current?.cancel?.();
        setIsJudgeModalOpen(false); setTokenCreatorOpen(false); setManualLook(null);
        setSelectedMulliganCards([]);
        setActiveBlockingCreatureId(null); setAiActionQueue([]);
        // 3A — a decision, response or queue in flight for the OLD board
        // (at Table Speed 'instant' the host match is mid-turn by the time a
        // driver loads) stops at its next await (`tableGenRef`); the flags
        // it would have cleared are cleared here, so the loaded board is
        // never parked on "AI Deciding…" for a chair that decided nothing.
        tableGenRef.current += 1;
        matchAbortRef.current.abort(); matchAbortRef.current = new AbortController();
        setIsAiThinking(false); setIsAiExecuting(false); aiRespondingRef.current = false;
        // 0.51.0 — and the pass-through bookkeeping: a new board, a new tally.
        // The poker face's pauses end first, and its durations start over.
        stopPokerFaces();
        aiSkipRef.current = { passThrough: {}, counts: {}, noted: null, thinkTimes: {}, faceWaits: {}, refusals: {}, refusalLog: [], thinker: null, health: [] };
        setIsResolvingSpell(false); setResolvingCard(null); setPassUntilEmpty(false);
        undoGroupActive.current = false;
        setStateHistory([]);
        setGameState(state);
        // The decks describe THIS board, not the one before it. A capture that
        // carried the previous scenario's library would be worse than one that
        // carried none — it reads as fact.
        recordDecks(state);
        // `await load(...)` must mean "the board is ready", or every harness
        // script needs a manual sleep after it — which is the stale-read
        // friction this whole milestone exists to remove. React commits on a
        // later tick, so wait for the ref mirror to actually carry the new
        // state before resolving. Bounded, so a scenario that is immediately
        // replaced by the priority loop can never hang the caller.
        // setTimeout, NOT requestAnimationFrame: rAF is paused entirely in a
        // hidden or backgrounded tab, and the harness that uses this often
        // drives a pane that is not on screen — the wait would never resolve.
        await new Promise(resolve => {
          let tries = 0;
          const check = () => {
            if (gameStateRef.current === state || tries++ > 60) return resolve();
            setTimeout(check, 16);
          };
          check();
        });
        return warnings.length > 0 ? { ok: true, warnings } : { ok: true };
      },
      save: (name = 'captured', note = '') => toScenario(live(), { name, note }),
      capture: (name = 'captured', note = '') => {
        if (anyComponentPrompt(blocksSaving) || activeBlockingCreatureId || isJudgeModalOpen || tokenCreatorOpen || manualLook || dragRef.current || selectedMulliganCards.length) {
          throw new Error('Finish or cancel the current choice before capturing the game.');
        }
        if (isAiThinking || isAiExecuting || isResolvingSpell || aiActionQueue.length) {
          throw new Error('Wait for the current action to finish before capturing the game.');
        }
        if (!canRestorePendingRequests(live())) {
          throw new Error('Finish the current card effect before capturing the game. This choice cannot be restored yet.');
        }
        return toScenario(live(), { mode: 'capture', name, note });
      }
    };
    devApiRef.current = api;
  }

  // 0.9.0 W1 1G — the player lane's library and sandbox verbs, lifted out of
  // the row's JSX unchanged so the lane can call them through the bag.
  const libraryBusy = () => !!(gameState?.isSearchingLibrary || gameState?.isBrainstorming);
  const handleManualDraw = () => {
    if (libraryBusy()) return;
    // Manual Draw helper
    if (playerLibrary.length > 0) {
      setGameState(prev => {
        const drawn = prev.playerLibrary[0];
        return {
          ...prev,
          playerLibrary: prev.playerLibrary.slice(1),
          playerHand: [...prev.playerHand, drawn],
          logHistory: [...prev.logHistory, `PLAYER draws manual card.`]
        };
      });
    }
  };
  const handleManualShuffle = () => {
    if (libraryBusy()) return;
    setGameState(prev => ({
      ...prev,
      playerLibrary: shuffle(prev.playerLibrary),
      logHistory: [...prev.logHistory, `PLAYER shuffles their library.`]
    }));
  };
  // 0.4.4 A4 — scry / surveil / mill by hand, from the library tools popover.
  const handleLibraryTool = (kind, n) => {
    setLibraryToolsOpen(false);
    if (kind === 'mill') manualMill(n);
    else setManualLook({ mode: kind, remaining: n });
  };
  const handleManualUntapAll = () => {
    if (libraryBusy()) return;
    // Sandbox Untap All helper
    setGameState(prev => ({
      ...prev,
      playerBattlefield: prev.playerBattlefield.map(c => ({ ...c, tapped: false })),
      playerManaPool: createEmptyManaPool(),
      logHistory: [...prev.logHistory, "PLAYER manual untapped all permanents."]
    }));
  };

  // The SeatLane handler bag's targets for THIS render. `laneHandlers` (the
  // ref-held object of stable wrappers, built above the early return) is what
  // the lanes receive; this assignment is what the wrappers call through, so
  // a lane always reaches the closures of the latest render — the
  // `devApiRef` pattern two lines up — while `React.memo(SeatLane)` sees the
  // same `handlers` prop every time. Every name here is in LANE_HANDLER_NAMES.
  laneHandlersRef.current = {
    // 5A — the pod lanes' focus, and the keyboard's way to answer a player prompt.
    focusSeat: (seat) => { setFocusPin(null); lastFocusRef.current = seat; setFocusHover(seat); },
    pinSeat: setFocusPin,
    hoverSeat: setFocusHover,
    choosePlayer: handlePlayerChoice,
    hover: setHoveredCard,
    targetSelected: handleTargetSelected,
    blockTargetSelected: handleBlockTargetSelected,
    battlefieldCardAction: handleBattlefieldCardAction,
    tapToggle: handleCardTapToggle,
    addCounter: handleCardAddCounter,
    removeCounter: handleCardRemoveCounter,
    moveToZone: handleMoveToZone,
    activateAbility: handlePlayerActivateAbility,
    turnFaceUp: (card, kind) => handlePlayerTurnFaceUp(card, null, kind),
    unlockDoor: (card, door) => handlePlayerUnlockDoor(card, door),
    beginCardDrag,
    setFannedHost: setFannedHostId,
    setFannedStack: setFannedStackId,
    openZoneBrowser,
    lifeChange: handleLifeChange,
    manualDraw: handleManualDraw,
    manualShuffle: handleManualShuffle,
    toggleLibraryTools: () => setLibraryToolsOpen(o => !o),
    libraryTool: handleLibraryTool,
    castCommander: handlePlayerCastCommander,
    recoverCommander: handleReturnCommanderToZone,
    untapAll: handleManualUntapAll,
    exitGame: onExitGame,
    openPreferences: onOpenPreferences,
    acceptPracticeFallback,
    dismissPracticeOffer: () => setAiFallbackAnswered(true),
    menuContext: () => {
      const live = gameStateRef.current || gameState;
      return { state: live, sandbox: sandboxMode, armedBlockerId: activeBlockingCreatureId, nameOf: (seat) => seatShortIn(live, seat) };
    }
  };

  return (
    <HoverPreviewContext value={setHoveredCard}>
    <div style={{
      display: 'grid',
      gridTemplateColumns: `minmax(0, 1fr) ${SIDEBAR_W}px`,
      height: '100vh',
      backgroundColor: 'var(--table-bg)',
      overflow: 'hidden'
    }}>
      
      {/* Visual Arena Board — 0.51.0 (fix pass): border-box, so the 100vh
          column's padding is inside the window (it ran 24px past the bottom
          edge and cut the hand tray's cards off). */}
      <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', boxSizing: 'border-box', overflow: 'hidden', padding: '12px' }}>

        {/* 0.51.0 — Space and Escape for the whole table (renders nothing) */}
        <TableHotkeys blocked={tableKeysBlocked} onSpace={handleTableSpace} onEscape={handleTableEscape} spaceKey={tableSpaceKey} />

        {/* Floating steps bar */}
        <PhaseTracker
          currentPhase={currentPhase}
          activePlayer={activePlayer}
          playerProfile={playerProfile}
          /* 5A — the ACTIVE seat's persona (at two seats the one opponent) */
          opponent={activePlayer !== 'player' && activeSeatView.persona ? activeSeatView.persona : opponent}
          passOrder={passOrderStrip}
          // 6A (§3 item 32) — while the table waits on YOUR blocks the
          // button says so, whoever holds priority (declare blockers only).
          waitingLabel={blockConfirmSeat ? 'Waiting for your blocks' : null}
          thinkingLine={thinkingLine}
          tableSpeed={tableSpeed}
          onTableSpeed={setTableSpeed}
          speeds={SPEEDS}
          onScoop={handleScoop}
          // 0.51.0 — the ⋯ table menu: speed, settings, appearance, leave
          // and concede, out of the strip so the turn controls always fit.
          onOpenSettings={() => setJudgePanelOpen(true)}
          onOpenPreferences={onOpenPreferences}
          onExitGame={onExitGame}
          // 0.51.0 — stops on opponents' turns: the chips' stop marks and
          // toggles (AUTO only — FULL stops everywhere and the rows are
          // ignored), the Stops panel, and the "Your stop" pill.
          stopRows={stopSettings.mode === STOP_MODES.AUTO ? { mine: stopSettings.steps, theirs: stopSettings.opponentSteps } : null}
          stopMode={stopSettings.mode}
          onToggleStop={toggleStepStop}
          stoppedAt={stoppedAt}
          turnNumber={turnNumber}
          extraTurn={!!gameState.currentExtraTurn}
          // EDHREC cluster 542 — an additional beginning phase or upkeep step
          // in progress, and the chips the turn still holds (an additional
          // phase puts steps the ribbon prints earlier ahead of it again).
          additionalPhase={additionalPhaseOf(gameState)}
          aheadGroups={ribbonAheadGroups}
          dayNight={gameState.dayNight || null}
          onNextPhase={handleProgressPhase}
          onJumpToPhase={handleJumpToPhase}
          onSkipToEnd={handleSkipToEnd}
          playerHasPriority={gameState.priorityPlayer === 'player'}
          holdingPriority={!!gameState.holdingPriority}
          onToggleHoldPriority={() => setGameState(prev => ({
            ...prev,
            holdingPriority: !prev.holdingPriority,
            logHistory: [...prev.logHistory,
              prev.holdingPriority
                ? 'System: PLAYER releases priority.'
                : 'System: PLAYER holds priority — the game will wait at your next window.']
          }))}
        />

        {/* Cinematic battlefield zones grid */}
        <div style={{
          flex: 1,
          display: 'grid',
          // 6A (PROJECT_STATE §3 item 24) — a POD on a short window gives
          // the top row the larger share: three lanes stacked header over
          // battlefield need ~300px before the focused lane shows one full
          // card row and its lands without scrolling, and at 900px tall an
          // even split left it ~230px. The duel keeps the even split — its
          // DOM is the gate — and so does a tall window.
          // 0.51.0 (fix pass) — the pod lanes fit their boards now
          // (laneDensity.js POD_DENSITY), so the top row needs no 300px
          // floor; that floor, with a spell on the stack at 1366x768, left MY
          // lane 12px tall. Mine keeps 150px: its plate and its piles.
          gridTemplateRows: podLanes && viewportHeight <= 900 ? 'minmax(0, 1.5fr) auto minmax(150px, 1fr)' : '1fr auto 1fr',
          gap: '8px',
          overflow: 'hidden',
          marginBottom: '8px'
        }}>
          
          {/* AI OPPONENT ROW — 0.9.0 W1 1G: one SeatLane per seat (SeatLane.jsx);
              the two-player table is the same component twice. Every prop is
              the state's own slice or a plain scalar, so React.memo can skip
              a lane whose seat nothing touched.
              5A (§10.1) — THREE LANES ACROSS THE TABLE: every other seat in
              turn order after me, the focused one at 1.6fr (1.4fr at three
              seats), the rest at 1fr, 64px rails below a 1280px board, a
              44px rail for a seat that has left. A pod of two is the ONE
              lane below, spelled out exactly as it always was. */}
          {podLanes ? (
            <div
              data-cm-pod-row={tableAfterMe.length}
              style={{
                display: 'grid',
                gridTemplateColumns: laneColumns,
                gap: '8px',
                minHeight: 0,
                overflow: 'hidden',
                transition: 'grid-template-columns 0.4s cubic-bezier(0.16, 1, 0.3, 1)'
              }}
            >
              {tableAfterMe.map(seatId => <SeatLane key={seatId} {...laneProps(seatId)} />)}
            </div>
          ) : (
          <SeatLane
            seatId="ai"
            variant="opponent"
            isActive={activePlayer === 'ai'}
            persona={opponent}
            portraitUrl={opponentPortraitUrl}
            life={aiLife}
            protection={protectionWithTypes(gameState, 'ai')}
            poison={playerCountersOf(gameState,'ai').poison || 0}
            playerCounters={gameState.playerCounters?.ai || EMPTY_PLAYER_COUNTERS}
            phasedOutCount={(gameState.aiPhasedOut || []).length}
            commandZone={aiCommandZone}
            cmdDamage={Math.max(0, ...Object.values(gameState.commanderDamage?.ai || {}), 0)}
            manaPool={aiManaPool}
            library={aiLibrary}
            graveyard={aiGraveyard}
            exile={aiExile}
            hand={aiHand}
            handRevealed={aiHandRevealed}
            revealedHandIds={revealedIdsOf('ai')}
            field={aiBattlefield}
            fields={laneFields}
            liveViews={liveViewsOf('ai')}
            targeting={targeting}
            activeBlockingCreatureId={activeBlockingCreatureId}
            fannedStackId={fannedStackId}
            fannedHostId={fannedHostId}
            thinking={(isAiThinking || isAiExecuting) && thinkingSeat === 'ai'}
            offline={aiOffline.ai}
            modelLabel={aiModelLabel(getAiConfig('ai'))}
            fallbackAnswered={aiFallbackAnswered}
            fallbackOpponent={isSessionPracticeMode()}
            handlers={laneHandlers}
            hasPriority={!gameState.mulliganPhase && !gameState.gameOver && gameState.priorityPlayer === 'ai'}
            prompt={promptFor('ai')}
            sandbox={sandboxMode}
          />
          )}

          {/* Interactive Stack Visualizer / Divider */}
          {gameState.stack && gameState.stack.length > 0 ? (
            <div style={{
              margin: '6px 0',
              padding: '12px 16px',
              border: '1.5px solid rgba(139, 92, 246, 0.4)',
              borderRadius: '16px',
              background: 'rgba(15, 10, 25, 0.75)',
              backdropFilter: 'blur(16px)',
              boxShadow: '0 0 30px rgba(139, 92, 246, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
              display: 'grid',
              gridTemplateColumns: '1fr 240px',
              gap: '16px',
              alignItems: 'center'
            }}>
              {/* Left Side: Overlapping/Cascading Stack Items */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0',
                overflowX: 'auto',
                padding: '4px 12px',
                minHeight: '120px'
              }}>
                {gameState.stack.map((item, index) => {
                  const isTop = index === gameState.stack.length - 1;
                  const isPlayer = item.controller === 'player';
                  // 5A (§10.1) — the badge takes the item's SEAT view: at two
                  // seats the opponent's portrait, accent and short as before;
                  // in a pod whichever seat cast it.
                  const ctl = seatViewOf(asSeat(item.controller, 'ai'));
                  const seatTint = podSized && !isPlayer ? ctl.accent : null;
                  const card = item.card;
                  const isCountered = item.countered;
                  
                  // 2026-09-19 — every target the item carries, wherever it
                  // is (engine/stackTargets.js): a pod seat's permanent, a
                  // player, another stack object, a fight spell's second
                  // target. The strip below names them; the arrows the
                  // overlay draws (`stackTargetLineList`) point at them.
                  const targets = stackTargetsOf(item, gameState);
                  const targetName = targets.length
                    ? targets.map(t => t.kind === 'seat' ? seatShortIn(gameState, t.id) : (t.name || 'a target that left')).join(', ')
                    : null;
                  const targetKind = targets[0]?.verb ?? null;
                  // 0.51.0 — a trigger or an ability is not a card and has no
                  // art of its own; it shows its SOURCE's (the wrapper carries
                  // it as `originalCard`), with a chip saying what it is.
                  const art = card.imageUrl || card.originalCard?.imageUrl;
                  const kindChip = (item.isTrigger || card.isTrigger) ? 'Trigger' : (item.isAbility || card.isAbility) ? 'Ability' : null;

                  return (
                    <div
                      key={item.instanceId}
                      className="stack-cascade-item"
                      data-cm-stack-item={item.instanceId}
                      // 0.51.0 — the stack item had an enter and no leave, so
                      // its preview stayed up until another card was hovered
                      // and left. Tagged (hoverGuard.js) so the preview also
                      // clears when the item resolves under the pointer.
                      {...hoverSourceProps(card)}
                      onMouseEnter={() => setHoveredCard(card)}
                      onMouseLeave={() => setHoveredCard(null)}
                      onClick={() => {
                        // 0.6.2 G4 — targeting a SPELL. Only live while the
                        // ask-flow is pointed at the stack, so an ordinary
                        // click on the stack still does nothing.
                        if (targeting?.zone !== 'stack' || !(targeting.resolveItem || targeting.multi)) return;
                        handleTargetSelected({...card,instanceId:item.instanceId}, item.controller);
                      }}
                      style={{
                        width: '90px',
                        height: '126px',
                        borderRadius: '8px',
                        position: 'relative',
                        flexShrink: 0,
                        // 0.51.0 — the tiles overlap only on a tall stack; a
                        // short one spaces them (the fixed -24px truncated
                        // names on a nearly empty panel).
                        marginLeft: index === 0 ? 0 : (gameState.stack.length > 6 ? '-24px' : '8px'),
                        zIndex: index,
                        backgroundColor: '#110d18',
                        border: isPlayer ? '1.5px solid #06b6d4' : `1.5px solid ${seatTint || '#8b5cf6'}`,
                        boxShadow: isPlayer
                          ? `0 0 12px rgba(6, 182, 212, ${isTop ? 0.6 : 0.2})`
                          : (seatTint ? `0 0 12px ${seatTint}${isTop ? '99' : '33'}` : `0 0 12px rgba(139, 92, 246, ${isTop ? 0.6 : 0.2})`),
                        display: 'flex',
                        flexDirection: 'column',
                        overflow: 'hidden',
                        cursor: 'pointer',
                        transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                        transform: isTop ? 'scale(1.03)' : 'scale(1)'
                      }}
                    >
                      {/* Controller Badge: avatar + side */}
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                        background: isPlayer ? 'rgba(6, 182, 212, 0.15)' : (seatTint ? `${seatTint}26` : 'rgba(139, 92, 246, 0.15)'),
                        color: isPlayer ? '#22d3ee' : (seatTint || '#c084fc'),
                        padding: '2px 4px',
                        borderBottom: '1px solid rgba(255,255,255,0.05)'
                      }}>
                        <img
                          src={isPlayer ? humanPortrait : (ctl.portraitUrl || playerAvatar)}
                          alt={isPlayer ? (playerPersona?.short || 'You') : ctl.short}
                          style={{
                            width: '11px', height: '11px', borderRadius: '50%', flexShrink: 0,
                            objectFit: 'cover', border: '1px solid rgba(255,255,255,0.35)',
                            display: (isPlayer || ctl.portraitUrl) ? 'block' : 'none'
                          }}
                        />
                        {!isPlayer && !ctl.portraitUrl && (
                          <span style={{
                            width: '11px', height: '11px', borderRadius: '50%', flexShrink: 0,
                            background: `radial-gradient(circle at 50% 35%, ${ctl.accent}, rgba(8,5,14,0.9))`,
                            border: '1px solid rgba(255,255,255,0.35)'
                          }} />
                        )}
                        <span style={{
                          fontSize: '0.56rem', fontWeight: 800,
                          textTransform: 'uppercase', letterSpacing: '0.05em',
                          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
                        }}>
                          {isPlayer ? (playerPersona?.short || 'You') : ctl.short}
                        </span>
                      </div>

                      {/* 0.8.4 S16 — a copy of a spell (Dualcaster Mage,
                          Reflections of Littjara) is a stack object that is
                          not a card; say so where the player is deciding
                          what to respond to. */}
                      {item.isCopy && (
                        <div style={{
                          position: 'absolute', top: '15px', right: '4px',
                          background: 'rgba(250, 204, 21, 0.85)', color: '#1a1400',
                          fontSize: '0.56rem', fontWeight: 800, padding: '1px 3px',
                          borderRadius: '3px', zIndex: 2
                        }}>
                          COPY
                        </div>
                      )}

                      {/* Card Visual Body — 0.51.0: `minHeight: 0`, so the art
                          is cut to the tile instead of growing the body past
                          it (which hid everything pinned to the body's
                          bottom: the target strip, the chips); the art keeps
                          its top, the card's name and picture. */}
                      <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', position: 'relative', display: 'flex', flexDirection: 'column' }}>
                        {art ? (
                          <img 
                            src={art} 
                            style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top' }} 
                            alt={card.name} 
                          />
                        ) : (
                          <div style={{ padding: '6px', fontSize: '0.58rem', color: 'var(--text-soft)', fontWeight: 600, textAlign: 'center' }}>
                            {card.name}
                          </div>
                        )}

                        {kindChip && (
                          <div data-cm-stack-kind={kindChip.toLowerCase()} title={card.name} style={{
                            position: 'absolute', left: '3px', bottom: targetName ? '18px' : '3px',
                            background: 'rgba(15, 10, 25, 0.9)', color: '#fcd34d',
                            border: '1px solid rgba(252, 211, 77, 0.5)', borderRadius: '4px',
                            fontSize: '0.56rem', fontWeight: 800, padding: '0 4px', lineHeight: 1.5,
                            textTransform: 'uppercase', letterSpacing: '0.05em', pointerEvents: 'none'
                          }}>
                            {kindChip}
                          </div>
                        )}

                        {/* Position / Resolves Badge — 0.51.0: bottom-right,
                            beside the kind chip (at the top-left it covered
                            the card's name). */}
                        <div style={{
                          position: 'absolute',
                          bottom: targetName ? '18px' : '3px',
                          right: '3px',
                          // 0.51.0 — a shade deeper: white on the brighter
                          // cyan-to-violet read at about 3.7:1
                          background: isTop ? 'linear-gradient(135deg, #0e7490, #6d28d9)' : 'rgba(0,0,0,0.75)',
                          color: 'white',
                          fontSize: '0.56rem',
                          fontWeight: 800,
                          padding: '0 4px',
                          lineHeight: 1.5,
                          borderRadius: '4px',
                          zIndex: 2
                        }}>
                          {isTop ? 'TOP' : `#${index + 1}`}
                        </div>

                        {/* Target line overlay */}
                        {targetName && (
                          <div style={{
                            position: 'absolute',
                            bottom: '0',
                            left: '0',
                            right: '0',
                            background: 'rgba(0, 0, 0, 0.85)',
                            color: '#f59e0b',
                            fontSize: '0.56rem',
                            fontWeight: 700,
                            padding: '2px 3px',
                            textAlign: 'center',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }} title={`${targetKind}: ${targetName}`}>
                            🎯 {targetKind}: {targetName}
                          </div>
                        )}
                      </div>

                      {/* Countered / Negated Overlay */}
                      {isCountered && (
                        <div style={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          right: 0,
                          bottom: 0,
                          background: 'rgba(239, 68, 68, 0.75)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          zIndex: 5
                        }}>
                          <span style={{
                            color: 'white',
                            fontWeight: 900,
                            fontSize: '0.56rem',
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            transform: 'rotate(-25deg)',
                            border: '1px solid white',
                            padding: '1px 3px',
                            borderRadius: '3px',
                            background: '#ef4444',
                            boxShadow: '0 0 6px rgba(0,0,0,0.5)'
                          }}>
                            Countered
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Right Side: Priority Resolution Controls */}
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                borderLeft: '1px solid rgba(255,255,255,0.08)',
                paddingLeft: '16px',
                height: '100%'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                  <Sparkles size={10} style={{ color: '#a78bfa' }} />
                  <span style={{
                    fontSize: '0.62rem',
                    fontWeight: 800,
                    color: 'white',
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    fontFamily: 'Outfit'
                  }}>
                    Stack ({gameState.stack.length})
                  </span>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {/* Play report 2026-10-27 — the human's owed block
                      declaration, in place of the two passes: the window
                      holds every pass until it is confirmed (CR 509.1), and
                      the stack resolves after it. The reported game drew the
                      passes here and the table waited forever. innerText is
                      exactly 'Confirm Blocks' (the drivers match it), and it
                      is never disabled on priority: the declaration is not
                      priority's to give. */}
                  {owedBlocks ? (
                  <button
                    data-cm-stack-confirm-blocks="1"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleCombatBarAction(owedBlocks)}
                    title={`${owedBlocks.title} The stack resolves once every defender has declared. (Space)`}
                    aria-keyshortcuts="Space"
                    className="btn-primary"
                    style={{
                      fontSize: '0.62rem',
                      padding: '4px 10px',
                      width: '100%',
                      justifyContent: 'center',
                      background: 'linear-gradient(135deg, #06b6d4, #0891b2)',
                      color: '#04161c',
                      fontWeight: 700,
                      border: 'none',
                      boxShadow: '0 0 8px rgba(6, 182, 212, 0.25)',
                      height: '24px',
                      display: 'flex',
                      alignItems: 'center',
                      cursor: 'pointer'
                    }}
                  >
                    Confirm Blocks
                  </button>
                  ) : (<>
                  {/* 0.4.0 W3: passing is what resolves things now. The top
                      of the stack goes away when BOTH sides have passed, so
                      this button no longer skips the opponent's window. */}
                  <button
                    onClick={() => passFromTable()}
                    disabled={gameState?.isSearchingLibrary || gameState?.isBrainstorming || gameState?.priorityPlayer !== 'player'}
                    title={gameState?.priorityPlayer === 'player'
                      ? 'Pass priority. The top of the stack resolves once the AI passes too.'
                      : 'The AI holds priority right now.'}
                    className="btn-primary"
                    style={{
                      fontSize: '0.62rem',
                      padding: '4px 10px',
                      width: '100%',
                      justifyContent: 'center',
                      background: (gameState?.isSearchingLibrary || gameState?.isBrainstorming) ? 'rgba(255, 255, 255, 0.05)' : 'linear-gradient(135deg, #06b6d4, #0891b2)',
                      // 0.51.0 — dark text on the cyan (white read at 2.4:1)
                      color: (gameState?.isSearchingLibrary || gameState?.isBrainstorming) ? 'var(--text-secondary)' : '#04161c',
                      fontWeight: 700,
                      border: (gameState?.isSearchingLibrary || gameState?.isBrainstorming) ? '1px solid rgba(255, 255, 255, 0.1)' : 'none',
                      boxShadow: (gameState?.isSearchingLibrary || gameState?.isBrainstorming) ? 'none' : '0 0 8px rgba(6, 182, 212, 0.25)',
                      height: '24px',
                      display: 'flex',
                      alignItems: 'center',
                      opacity: (gameState?.isSearchingLibrary || gameState?.isBrainstorming) ? 0.5 : 1,
                      cursor: (gameState?.isSearchingLibrary || gameState?.isBrainstorming) ? 'not-allowed' : 'pointer'
                    }}
                  >
                    {gameState?.priorityPlayer === 'player' ? 'Pass Priority' : 'AI has priority'}
                  </button>
                  
                  <button
                    onClick={passUntilResolved}
                    disabled={gameState?.isSearchingLibrary || gameState?.isBrainstorming || gameState?.priorityPlayer !== 'player'}
                    title="Keep passing until the stack is empty. The AI still gets its window on every object."
                    className="btn-secondary"
                    style={{
                      fontSize: '0.62rem',
                      padding: '4px 10px',
                      width: '100%',
                      justifyContent: 'center',
                      border: '1px solid rgba(139, 92, 246, 0.4)',
                      color: '#c084fc',
                      height: '24px',
                      display: 'flex',
                      alignItems: 'center',
                      opacity: (gameState?.isSearchingLibrary || gameState?.isBrainstorming) ? 0.5 : 1,
                      cursor: (gameState?.isSearchingLibrary || gameState?.isBrainstorming) ? 'not-allowed' : 'pointer'
                    }}
                  >
                    Pass Until Resolved
                  </button>
                  </>)}

                  {/* Play report 2026-10-27 — while an AI seat's blocks are
                      awaited, the bar's "AI Declare Blockers" escape hatch,
                      after the same stall (CombatBar.jsx): the stack panel
                      replaces the bar, so a stalled declaration under a stack
                      had nothing on screen to end it. */}
                  {combatBar?.waitSeat && (
                    <CombatStallNudges
                      model={combatBar}
                      onAction={handleCombatBarAction}
                      style={{
                        background: 'none', border: '1px solid rgba(139, 92, 246, 0.4)', borderRadius: '6px',
                        color: '#c084fc', fontSize: '0.62rem', fontWeight: 700, fontFamily: 'Outfit',
                        padding: '4px 10px', width: '100%', height: '24px', cursor: 'pointer'
                      }}
                    />
                  )}

                  {/* 0.4.4 A4 — the escape hatch. Applies the default
                      placement only; the effects are yours to apply.
                      0.51.0 — demoted to a quiet text button under the
                      passes (it sat between them, a full-weight peer of Pass
                      Priority), and with the rules on it asks first. */}
                  <button
                    data-cm-resolve-manually="1"
                    onClick={() => {
                      const top = gameState.stack[gameState.stack.length - 1]?.card?.name || 'the top object';
                      if (!sandboxMode && !window.confirm(`Take "${top}" off the stack and apply its effects yourself?`)) return;
                      handleResolveManually();
                    }}
                    disabled={gameState?.isSearchingLibrary || gameState?.isBrainstorming}
                    title={`Take "${gameState.stack[gameState.stack.length - 1]?.card?.name || 'the top object'}" off the stack and apply its effects yourself with the board controls. For anything the engine reads wrongly, or cannot read at all.`}
                    style={{
                      background: 'none', border: 'none', padding: '2px 0', alignSelf: 'center',
                      color: '#fbbf24', fontSize: '0.6rem', fontWeight: 700, fontFamily: 'Outfit',
                      textDecoration: 'underline', textUnderlineOffset: '2px', textDecorationColor: 'rgba(251, 191, 36, 0.4)',
                      cursor: (gameState?.isSearchingLibrary || gameState?.isBrainstorming) ? 'not-allowed' : 'pointer',
                      opacity: (gameState?.isSearchingLibrary || gameState?.isBrainstorming) ? 0.5 : 0.85
                    }}
                  >
                    Resolve manually…
                  </button>

                  {/* 0.4.0 W4: "Ask AI to Respond" is gone. The AI is asked
                      because it holds priority, not because the human
                      volunteered to be blown out. This is what it looks like
                      while that is happening. */}
                  {isAiThinking && (
                    <div style={{
                      fontSize: '0.62rem', fontWeight: 700, fontFamily: 'Outfit',
                      color: '#22d3ee', height: '24px', display: 'flex',
                      alignItems: 'center', justifyContent: 'center', gap: '6px',
                      border: '1px solid rgba(6, 182, 212, 0.3)', borderRadius: '6px'
                    }}>
                      <Sparkles size={10} />
                      AI considering a response…
                    </div>
                  )}

                </div>

                {/* 0.51.0 — a calm line saying who is deciding (it was a
                    pulsing, glowing call to cast instants, at 0.52rem). */}
                <div
                  data-cm-stack-hint="1"
                  style={{
                    marginTop: '6px',
                    fontSize: '0.62rem',
                    color: 'var(--text-secondary)',
                    textAlign: 'center',
                    lineHeight: '1.3'
                  }}
                >
                  {/* Play report 2026-10-27 — an open block window first:
                      nothing here resolves until every defender has declared. */}
                  {owedBlocks
                    ? `${owedBlocksSeatOf(gameState) ? 'Declare your blockers first' : 'Blockers first'}: the stack resolves after. ${combatBar.hint}`
                    : combatBar?.waitSeat && humanSeat(gameState)
                      ? `${combatBar.hint} The stack resolves after.`
                      : gameState.priorityPlayer === 'player'
                        ? 'Your priority: respond with an instant or ability, or pass.'
                        : gameState.priorityPlayer
                          ? `${seatShortIn(gameState, gameState.priorityPlayer)} is deciding…`
                          : 'Resolving…'}
                </div>
              </div>
            </div>
          ) : isCombatStep(currentPhase) ? (
            /* 0.51.0 — the combat bar: one 40px row in every combat step
               (combatBarModel.js / CombatBar.jsx). It replaced the two-column
               combat dashboard, whose height made the lanes jump at every
               combat and which offered every control in every step. */
            <CombatBar model={combatBar} onAction={handleCombatBarAction} />
          ) : (
            /* Standard Battlefield Holographic Divider */
            <div style={{
              height: '2px',
              background: 'linear-gradient(90deg, transparent 0%, rgba(6, 182, 212, 0.35) 30%, rgba(139, 92, 246, 0.35) 70%, transparent 100%)',
              position: 'relative',
              margin: '2px 0'
            }}>
              <div style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                background: 'var(--table-bg)',
                border: '1.5px solid rgba(139, 92, 246, 0.35)',
                borderRadius: '10px',
                padding: '2px 12px',
                fontSize: '0.58rem',
                fontWeight: 800,
                color: '#a78bfa',
                textTransform: 'uppercase',
                letterSpacing: '0.15em',
                boxShadow: '0 0 12px rgba(139, 92, 246, 0.25)',
                fontFamily: 'Outfit',
                whiteSpace: 'nowrap',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}>
                <Sparkles size={8} style={{ color: '#06b6d4' }} />
                Battlefield
                <Sparkles size={8} style={{ color: '#9061f9' }} />
              </div>
            </div>
          )}

          {/* PLAYER ROW — the same SeatLane, variant "mine": the nameplate at
              the bottom, my library's draw/shuffle/tools, the sandbox column. */}
          <SeatLane
            seatId="player"
            variant="mine"
            isActive={activePlayer === 'player'}
            portraitUrl={playerPersona ? portraitFor(playerPersona.id) : humanPortrait}
            modelLabel={playerPersona ? aiModelLabel(getAiConfig('player')) : ''}
            offline={aiOffline.player}
            playerProfile={playerPersona ? {name:playerPersona.short,title:playerPersona.title} : playerProfile}
            life={playerLife}
            protection={protectionWithTypes(gameState, 'player')}
            poison={playerCountersOf(gameState,'player').poison || 0}
            playerCounters={gameState.playerCounters?.player || EMPTY_PLAYER_COUNTERS}
            phasedOutCount={(gameState.playerPhasedOut || []).length}
            commandZone={playerCommandZone}
            cmdDamage={Math.max(0, ...Object.values(gameState.commanderDamage?.player || {}), 0)}
            manaPool={playerManaPool}
            library={playerLibrary}
            graveyard={playerGraveyard}
            exile={playerExile}
            field={playerBattlefield}
            fields={laneFields}
            liveViews={liveViewsOf('player')}
            targeting={targeting}
            activeBlockingCreatureId={activeBlockingCreatureId}
            fannedStackId={fannedStackId}
            fannedHostId={fannedHostId}
            dragUi={dragUi}
            libraryToolsOpen={libraryToolsOpen}
            libraryLocked={!!(gameState.isSearchingLibrary || gameState.isBrainstorming)}
            commanderRecoverable={playerCommanderRecoverable}
            suppressDragClickRef={suppressDragClickRef}
            handlers={laneHandlers}
            hasPriority={!gameState.mulliganPhase && !gameState.gameOver && gameState.priorityPlayer === 'player'}
            prompt={promptFor('player')}
            newSince={podSized ? humanPriorityOrdinalRef.current : null}
            cmdRows={podSized ? cmdRowsOf('player') : null}
            targetCount={podSized ? targetCountOf('player') : null}
            sandbox={sandboxMode}
          />
        </div>

        {/* 5A (§10.3) — the "choose a player" banner: who is asking, what for,
            and that the nameplates, the scoreboard rows and keys 1–4 answer.
            Fixed over the board, so the grid it sits on is untouched. */}
        {playerPrompt && (
          <div
            data-cm-choose-player={playerPrompt.sourceCardName || 'choose'}
            style={{
              position: 'fixed', top: '64px', left: '50%', transform: 'translateX(-50%)', zIndex: 1300,
              display: 'flex', alignItems: 'center', gap: '10px',
              padding: '8px 14px', borderRadius: '12px', fontFamily: 'Outfit',
              background: 'rgba(30, 24, 8, 0.94)', border: '1px solid rgba(253, 230, 138, 0.6)',
              boxShadow: '0 8px 30px rgba(0,0,0,0.6), 0 0 22px rgba(253, 230, 138, 0.25)',
              color: '#fde68a', fontSize: '0.78rem', fontWeight: 800, pointerEvents: 'none'
            }}
          >
            {/* The request's `prompt` already carries the quoted card name
                (`"Curse of Opulence" — choose the player it enchants`), so it
                is shown as written; the name is added only when there is no
                prompt text (fix round 1, problem 8). */}
            <span>{playerPrompt.prompt || `“${playerPrompt.sourceCardName || 'Choose a player'}” — choose a player`}</span>
            <span style={{ color: '#a16207', fontWeight: 700, fontSize: '0.66rem' }}>
              click a nameplate or a scoreboard row · keys {(playerPrompt.among || []).map(seat => promptHotkeys[seat]).join(' / ')}
            </span>
          </div>
        )}

        {/* PLAYER HAND AREA (Vibrant, hovering tray at bottom)
            0.51.0 (fix pass) — its height and card scale step down on a short
            window, and it folds to a strip while a board peek is up
            (`.cm-hand-tray`, index.css). */}
        <div className="glass-panel cm-hand-tray" style={{
          display: 'flex',
          alignItems: 'stretch',
          overflow: 'hidden',
          padding: '0 20px 8px',
          border: '1.5px solid rgba(6, 182, 212, 0.25)',
          boxShadow: '0 12px 40px rgba(0, 0, 0, 0.65), 0 0 25px rgba(6, 182, 212, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
          backgroundColor: 'rgba(8, 5, 12, 0.85)',
          borderRadius: '16px',
          position: 'relative'
        }}>
          <span className="cm-hand-tray__peek" data-cm-hand-peek-note="1">
            Your hand · {playerHand.length} — folded while you view the battlefield
          </span>
          {playerHandRevealed && (
            <div style={{
              position: 'absolute', top: '4px', right: '10px', zIndex: 5,
              display: 'flex', alignItems: 'center', gap: '4px',
              fontSize: '0.52rem', fontWeight: 800, color: '#fbbf24',
              textTransform: 'uppercase', letterSpacing: '0.08em',
              background: 'rgba(251, 191, 36, 0.1)', border: '1px solid rgba(251, 191, 36, 0.35)',
              padding: '2px 7px', borderRadius: '6px'
            }}>
              <Eye size={10} /> Your hand is revealed
            </div>
          )}
          {/* 0.4.4 A2 — the count, shown only once it MATTERS. A rule the
              player cannot see coming is one that feels like the game taking
              cards away at end of turn; a rule that nags from card one is
              clutter. So it appears at the maximum, not before. */}
          {(() => {
            const max = maxHandSizeFor(gameState, 'player');
            if (!Number.isFinite(max) || playerHand.length < max) return null;
            const over = playerHand.length > max;
            return (
              <div style={{
                position: 'absolute', top: '4px', left: '10px', zIndex: 5,
                fontSize: '0.52rem', fontWeight: 800,
                color: over ? '#f87171' : 'var(--text-secondary)',
                textTransform: 'uppercase', letterSpacing: '0.08em',
                background: over ? 'rgba(239, 68, 68, 0.12)' : 'rgba(148, 163, 184, 0.1)',
                border: `1px solid ${over ? 'rgba(239, 68, 68, 0.4)' : 'rgba(148, 163, 184, 0.28)'}`,
                padding: '2px 7px', borderRadius: '6px'
              }}
                title={over
                  ? `You will discard ${playerHand.length - max} at end of turn (CR 514.1).`
                  : 'At your maximum hand size.'}
              >
                Hand {playerHand.length}/{max}
              </div>
            );
          })()}
          {(() => {
            // 0.7.2 — the fan holds the hand plus every GHOST: a card
            // castable right now from another zone, wearing that zone's
            // chrome the way Arena presents it. Ghosts fan, hover and cast
            // exactly like hand cards — the same handlers, which already
            // remove a cast card from whichever zone it really occupies —
            // but they offer no Discard (they are not in the hand to
            // discard) and never count against hand size.
            const fanEntries = [
              ...playerHand.map(card => ({ card, ghostZone: null })),
              ...ghostHand.map(({ card, zone, landPlay, option, permission }) => ({ card, ghostZone: zone, landPlayOnly:landPlay&&!option&&!permission, option }))
            ];
            if (fanEntries.length === 0) {
              return (
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', margin: 'auto' }}>
                  Your Hand is Empty
                </span>
              );
            }
            return (
              <div className="hand-fan" style={{ flex: 1, minWidth: 0, gap: fanEntries.length > 8 ? '2px' : '6px' }}>
                {fanEntries.map(({ card, ghostZone, landPlayOnly, option }, i) => {
                  // Gentle Arena arc: middle card upright, edges fan out + dip.
                  const n = fanEntries.length;
                  const center = (n - 1) / 2;
                  const offset = i - center;
                  const step = Math.min(5, 34 / Math.max(n, 1)); // deg/card, flatter as the hand grows
                  const rot = offset * step;
                  const lift = Math.pow(Math.abs(offset), 1.35) * 3; // px, edges settle lower
                  const chrome = ghostZone ? GHOST_ZONE_CHROME[ghostZone] : null;
                  return (
                    <div
                      key={card.instanceId}
                      className="hand-fan-card"
                      onPointerDown={(e) => beginCardDrag(e, card, 'hand')}
                      onClickCapture={(e) => {
                        if (suppressDragClickRef.current) {
                          suppressDragClickRef.current = false;
                          e.stopPropagation();
                        }
                      }}
                      style={{ '--rot': `${rot}deg`, '--lift': `${lift}px`, zIndex: i }}
                    >
                      <div
                        style={chrome ? {
                          position: 'relative',
                          borderRadius: '10px',
                          border: `2px solid ${chrome.border}`,
                          boxShadow: `0 0 14px ${chrome.glow}, inset 0 0 10px ${chrome.glow}`
                        } : undefined}
                        title={chrome
                          ? `From ${chrome.label.toLowerCase()} — ${card.castPermission?.sourceName
                            ? `${card.castPermission.sourceName} allows casting it from here`
                            : (landPlayOnly
                              ? `a permanent you control lets you play a land from your ${ghostZone}`
                              : 'it may be cast from there')}. ${permissionManaNote(card.castPermission)} Normal timing rules apply, as with a card in hand.`
                          : undefined}
                      >
                        {chrome && (
                          <div style={{
                            position: 'absolute', top: '-7px', left: '50%', transform: 'translateX(-50%)',
                            zIndex: 30, pointerEvents: 'none',
                            background: chrome.badgeBg, border: `1px solid ${chrome.border}`,
                            color: chrome.text, borderRadius: '7px', padding: '1px 7px',
                            fontSize: '0.5rem', fontWeight: 800, textTransform: 'uppercase',
                            letterSpacing: '0.08em', fontFamily: 'Outfit', whiteSpace: 'nowrap'
                          }}>
                            {chrome.label}{permissionManaLabel(card.castPermission) ? ` · ${permissionManaLabel(card.castPermission)}`
                              // EDHREC cluster 222 — a graveyard cast names its way and cost ("Disturb {1}{W}").
                              : ghostZone === 'graveyard' && option?.keyword && option.cost ? ` · ${option.keyword} ${formatManaCost(option.cost)}` : ''}
                          </div>
                        )}
                        <CardWidget
                          card={card}
                          landPlayOnly={landPlayOnly}
                          canPlayLand={!ghostZone||landPlayOnly||!!card.castPermission?.includeLands}
                          onHover={setHoveredCard}
                          onClick={(c, action, item) => {
                            // EDHREC cluster 129 — a face picked in the menu is
                            // cast as that face, before the land check (a Town's
                            // Adventure is a spell).
                            if (action === 'cast_face') {
                              handlePlayerCastSpell({ ...c, chosenHalf: item?.index });
                            } else if (action === 'cast_face_down') {
                              handlePlayerCastFaceDown(c);
                            } else if (action === 'play_land_back' || action === 'play_land' || (c.typeLine || '').toLowerCase().includes('land')) {
                              handlePlayerPlayLand(c,action==='play_land_back'?1:undefined);
                            } else {
                              handlePlayerCastSpell(c);
                            }
                          }}
                          onMoveToZone={ghostZone ? undefined : ((id, from, to) => handleMoveToZone(id, from, to, 'player'))}
                          // 0.7.19 — a GHOST (a graveyard/exile card shown in
                          // the fan under a cast permission) is not in hand, so
                          // it cannot pay a discard-this-card cost. No handler,
                          // no button — the zone check that costs nothing.
                          onCycle={ghostZone ? undefined : handlePlayerCycle}
                          onSuspend={ghostZone ? undefined : handlePlayerSuspend}
                          onForetell={ghostZone ? undefined : handlePlayerForetell}
                          onPlot={ghostZone ? undefined : handlePlayerPlot}
                          zone="hand"
                          seat="player"
                          menuContext={laneHandlers.menuContext}
                          ghostZone={ghostZone || null}
                          sandbox={sandboxMode}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      </div>

      {/* RIGHT UTILITIES SIDEBAR */}
      <div style={{
        backgroundColor: 'var(--panel-bg)',
        background: 'var(--panel-bg)',
        borderLeft: '1px solid rgba(255,255,255,0.06)',
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        overflowY: 'auto',
        padding: '20px',
        boxSizing: 'border-box',
        gap: '16px'
      }}>
        
        {/* 0.4.4 A6 — the card examiner is a cursor-following popup now
            (CardPreview), not a fixed sidebar slot. Locked to this spot, the
            readable copy of a card was unreachable exactly when it was most
            wanted — browsing a graveyard, picking from a tutor — because a
            full-screen picker covers the sidebar. Removing it also gives the
            board back the ~48vh this panel was holding. */}

        {/* 0.4.4 A5 — the Judge & Rules Office moved to a POP-OUT.
            Reported live: "the interface is getting a bit cramped again."
            This panel is ~290 lines of controls that are reached rarely and
            read carefully when they are — undo, judge rulings, the settings
            toggles, debug capture — which is exactly the profile that should
            not hold permanent board space. */}
        <button
          onClick={() => setJudgePanelOpen(true)}
          // 0.51.0 — the drivers' handle on it: the label and title are copy.
          data-cm-settings-button="1"
          className="glass-panel"
          style={{
            padding: '8px 12px', border: '1px solid rgba(245, 158, 11, 0.25)',
            background: 'linear-gradient(135deg, rgba(22, 14, 30, 0.6) 0%, rgba(12, 8, 18, 0.8) 100%)',
            display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer',
            color: '#fbbf24', fontSize: '0.68rem', fontWeight: 800,
            textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: 'Outfit'
          }}
          title="Table settings, undo, the judge and manual tools"
        >
          {/* 0.51.0 — named for what most people open it for: the table's
              settings (it read "Judge & Rules Office"). */}
          <Settings size={12} style={{ color: '#fbbf24', filter: 'drop-shadow(0 0 4px rgba(245, 158, 11, 0.4))' }} />
          Settings &amp; Judge
          <span style={{ marginLeft: 'auto', color: 'var(--text-muted)', fontWeight: 700 }}>&#8599;</span>
        </button>

        {judgePanelOpen && (
        <div
          onClick={() => setJudgePanelOpen(false)}
          style={{
            position: 'fixed', inset: 0, zIndex: 2350,
            backgroundColor: 'rgba(7, 5, 12, 0.72)', backdropFilter: 'blur(6px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px'
          }}
        >
        <div className="glass-panel" onClick={(e) => e.stopPropagation()} style={{
          width: 'min(560px, 94vw)',
          maxHeight: '86vh',
          overflowY: 'auto',
          padding: '14px',
          border: '1px solid rgba(245, 158, 11, 0.25)',
          backgroundColor: 'rgba(18, 12, 28, 0.65)',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          boxShadow: 'inset 0 1px 0 rgba(245, 158, 11, 0.05), 0 8px 24px rgba(0, 0, 0, 0.3)',
          background: 'linear-gradient(135deg, rgba(22, 14, 30, 0.6) 0%, rgba(12, 8, 18, 0.8) 100%)'
        }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ 
              fontSize: '0.68rem', 
              fontWeight: 800, 
              color: '#fbbf24', 
              textTransform: 'uppercase', 
              letterSpacing: '0.06em',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: 'rgba(245, 158, 11, 0.08)',
              padding: '4px 10px',
              borderRadius: '20px',
              border: '1px solid rgba(245, 158, 11, 0.15)'
            }}>
              <Settings size={12} style={{ color: '#fbbf24', filter: 'drop-shadow(0 0 4px rgba(245, 158, 11, 0.4))' }} />
              Settings &amp; Judge
              <button
                onClick={() => setJudgePanelOpen(false)}
                style={{
                  marginLeft: 'auto', background: 'none', border: 'none', color: 'var(--text-secondary)',
                  cursor: 'pointer', fontSize: '0.85rem', fontWeight: 800, lineHeight: 1, padding: '0 2px'
                }}
                title="Close (or click outside)"
              >
                ×
              </button>
            </div>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 500, paddingLeft: '2px' }}>
              Undo, call a judge, table settings and manual tools.
            </span>
          </div>
          
          <div style={{ display: 'flex', gap: '10px' }}>
            {/* Undo Button */}
            <button
              onClick={handleUndoLastAction}
              disabled={stateHistory.length === 0}
              style={{
                flex: 1,
                backgroundColor: stateHistory.length === 0 ? 'rgba(255, 255, 255, 0.01)' : 'rgba(245, 158, 11, 0.06)',
                border: '1.5px solid ' + (stateHistory.length === 0 ? 'rgba(255, 255, 255, 0.03)' : 'rgba(245, 158, 11, 0.25)'),
                borderRadius: '8px',
                padding: '9px 12px',
                color: stateHistory.length === 0 ? 'var(--text-subtle)' : '#fbbf24',
                fontSize: '0.75rem',
                fontWeight: 700,
                cursor: stateHistory.length === 0 ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                transition: 'all 0.2s',
                fontFamily: 'Outfit'
              }}
              onMouseEnter={(e) => {
                if (stateHistory.length > 0) {
                  e.currentTarget.style.backgroundColor = 'rgba(245, 158, 11, 0.12)';
                  e.currentTarget.style.borderColor = 'rgba(245, 158, 11, 0.4)';
                }
              }}
              onMouseLeave={(e) => {
                if (stateHistory.length > 0) {
                  e.currentTarget.style.backgroundColor = 'rgba(245, 158, 11, 0.06)';
                  e.currentTarget.style.borderColor = 'rgba(245, 158, 11, 0.25)';
                }
              }}
            >
              <RotateCcw size={13} />
              Undo ({stateHistory.length})
            </button>

            {/* Call Judge Button */}
            <button
              onClick={() => setIsJudgeModalOpen(true)}
              style={{
                flex: 1,
                background: 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)',
                border: 'none',
                borderRadius: '8px',
                padding: '9px 12px',
                color: '#050307',
                fontSize: '0.75rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                transition: 'all 0.25s',
                boxShadow: '0 4px 12px rgba(245, 158, 11, 0.25)',
                fontFamily: 'Outfit'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.filter = 'brightness(1.15)';
                e.currentTarget.style.boxShadow = '0 6px 16px rgba(245, 158, 11, 0.4)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.filter = 'none';
                e.currentTarget.style.boxShadow = '0 4px 12px rgba(245, 158, 11, 0.25)';
              }}
            >
              <Scale size={13} />
              Call Judge
            </button>
          </div>

          {/* Sandbox mode toggle: relaxes mana payment / timing / win-loss enforcement.
              0.51.0 — turning the rules OFF asks first (it flipped on one
              click, mid-game); turning them back on needs no confirm. */}
          <button
            onClick={() => {
              if (!sandboxMode && !window.confirm('Turn rules enforcement off for this game? Sandbox mode lets you move anything anywhere, skips mana and timing checks, and disables game over.')) return;
              onToggleSandbox();
            }}
            title={sandboxMode
              ? 'Sandbox mode: rules are NOT enforced (free casting, no game over). Click to enforce rules.'
              : 'Rules enforced: mana costs, timing and win/loss are checked. Click for free-form sandbox.'}
            style={{
              width: '100%',
              marginTop: '10px',
              background: sandboxMode ? 'rgba(244, 63, 94, 0.1)' : 'rgba(52, 211, 153, 0.08)',
              border: sandboxMode ? '1px solid rgba(244, 63, 94, 0.35)' : '1px solid rgba(52, 211, 153, 0.3)',
              borderRadius: '8px',
              padding: '8px 12px',
              color: sandboxMode ? '#fb7185' : '#34d399',
              fontSize: '0.72rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              fontFamily: 'Outfit',
              letterSpacing: '0.03em'
            }}
          >
            <Shield size={13} />
            {sandboxMode ? 'SANDBOX MODE — RULES OFF' : 'RULES ENFORCED'}
          </button>

          {/* Table settings */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '10px' }}>
            {[
              {
                label: 'Full control',
                title: 'Stop at EVERY priority window, whether or not you have a legal play. Off = the game passes for you unless you could actually respond.',
                value: stopSettings.mode === STOP_MODES.FULL,
                onToggle: () => updateStops({
                  mode: stopSettings.mode === STOP_MODES.FULL ? STOP_MODES.AUTO : STOP_MODES.FULL
                })
              },
              {
                label: 'Debug capture',
                title: 'Record state transitions, priority decisions and AI requests/responses to a file for bug reports. Never records your API key.',
                value: debugCapture,
                onToggle: () => {
                  const next = !debugCapture;
                  setDebugCapture(next);
                  setDebugCaptureOn(next);
                  // Capture is usually switched on mid-game, once something
                  // has already gone wrong, so the decks are recorded here as
                  // well as at game start.
                  if (next) recordDecks(gameStateRef.current || gameState);
                  addLog(next
                    ? 'System: debug capture ON — reproduce the problem, then "Save debug log".'
                    : 'System: debug capture off.');
                }
              },
              {
                label: 'Stop for opponent spells',
                title: 'Pause when the AI puts something on the stack and you hold an instant you could answer it with.',
                value: stopSettings.opponentSpell,
                onToggle: () => updateStops({ opponentSpell: !stopSettings.opponentSpell })
              },
              {
                // 0.7.9 — the old copy described a feature with an off switch,
                // and this has never had one. The enactor is the BOTTOM RUNG of
                // the ladder: a card the engine cannot read goes to the model
                // whether this is on or off. Reported by a user who had it off
                // and found LLM Judge lines in their log — three enactor calls
                // in one session, exactly as the code says. All this toggle
                // decides is whether the model ALSO replaces the rungs above it.
                label: 'Always use AI for resolution',
                title: 'Cards the engine cannot read always go to your connected AI model — that is the bottom rung, and it runs whether this is on or off. Turn this ON to send EVERY spell and ability to the model instead, including the ones the engine already resolves itself (countered spells still fizzle normally). If the model is unavailable or its answer is rejected, the card simply enters the battlefield / goes to the graveyard.',
                value: alwaysUseAiEnactor,
                onToggle: toggleAlwaysUseAiEnactor
              }
            ].map(setting => (
              <button
                key={setting.label}
                onClick={setting.onToggle}
                title={setting.title}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)',
                  borderRadius: '8px', padding: '7px 10px', cursor: 'pointer',
                  color: 'var(--text-soft)', fontSize: '0.66rem', fontWeight: 700, fontFamily: 'Outfit'
                }}
              >
                {setting.label}
                <span style={{
                  width: '26px', height: '13px', borderRadius: '10px', position: 'relative',
                  background: setting.value ? 'linear-gradient(135deg, #a78bfa, #8b5cf6)' : 'rgba(255,255,255,0.12)',
                  transition: 'background 0.25s'
                }}>
                  <span style={{
                    position: 'absolute', top: '2px', left: setting.value ? '15px' : '2px',
                    width: '9px', height: '9px', borderRadius: '50%', background: 'white',
                    transition: 'left 0.25s'
                  }} />
                </span>
              </button>
            ))}

            {/* 0.4.0 W3 — per-step stops. Only consulted in AUTO mode, and
                only once you actually have something to do at that step, so
                switching one on never produces an empty prompt.
                0.51.0 — two rows, Arena's: your turn (`steps`) and every
                opponent's turn (`opponentSteps`), each over all ten steps
                that grant priority (untap grants none, CR 117.5). Upkeep and
                draw used to be absent because the passive-phase walk ended
                those steps on a timer whatever the stop said; every
                step-walking timer now asks the stop policy first, so a stop
                there really waits. The ribbon's chips toggle the same rows. */}
            {stopSettings.mode !== STOP_MODES.FULL && (
              <div data-cm-stop-settings="1" style={{
                background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)',
                borderRadius: '8px', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '6px'
              }}>
                <div style={{
                  fontSize: '0.6rem', fontWeight: 800, color: 'var(--text-secondary)', fontFamily: 'Outfit',
                  textTransform: 'uppercase', letterSpacing: '0.07em'
                }}>
                  Stop at step
                </div>
                {[
                  { row: 'mine', label: 'Your turn', values: stopSettings.steps,
                    titleOf: (step) => `Pause at ${labelOf(step)} whenever you have a legal play. Off, your own turn still waits while you have a land to play, a spell you can cast or creatures that can attack — the toggle governs windows with nothing to do.` },
                  { row: 'theirs', label: "Opponents' turns", values: stopSettings.opponentSteps,
                    // Play report 2026-10-27 — being attacked waits in both
                    // declare steps whatever this row says (engine/stops.js
                    // `attackedStop`); the two titles say so.
                    titleOf: (step) => `Pause at ${labelOf(step)} on every opponent's turn whenever you have an instant-speed play — an instant, a flash card, or an ability such as a commander's {T}. Hand abilities like cycling do not count; full control stops everywhere.${step === 'end' ? " Which opponents' end steps: 'Wait at end step of'." : ''}${step === 'declareAttackers' || step === 'declareBlockers' ? ` Off, an opponent attacking YOU still always waits here while you could act — ${step === 'declareAttackers' ? 'once attackers are declared, the last window before blocks' : 'after your blocks, the last window before combat damage'}; only auto-pass everything turns that off.` : ''}` }
                ].map(({ row, label, values, titleOf }) => (
                  <div key={row} data-cm-stop-row={row} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <span style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-soft)', fontFamily: 'Outfit' }}>{label}</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                      {STOP_STEPS.map(step => (
                        <button
                          key={step}
                          data-cm-stop-step={step}
                          aria-pressed={!!values[step]}
                          onClick={() => toggleStepStop(step, row)}
                          title={titleOf(step)}
                          style={{
                            fontSize: '0.6rem', fontWeight: 700, fontFamily: 'Outfit',
                            padding: '3px 7px', borderRadius: '6px', cursor: 'pointer',
                            background: values[step] ? 'rgba(167, 139, 250, 0.18)' : 'rgba(255,255,255,0.03)',
                            border: values[step] ? '1px solid rgba(167, 139, 250, 0.5)' : '1px solid rgba(255,255,255,0.08)',
                            color: values[step] ? '#c4b5fd' : 'var(--text-muted)'
                          }}
                        >
                          {labelOf(step)}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 5A (§10.7, §0.4 M11, 4D) — THE TABLE: speed, the pod's stops
                and the response policy. Every one is honoured by a module
                that already existed (pacing.js, engine/stops.js,
                tableSeats.responsePolicyFor) and was unreachable from the
                UI until now. */}
            <div data-cm-table-settings="1" style={{
              background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)',
              borderRadius: '8px', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '8px'
            }}>
              <div style={{
                fontSize: '0.6rem', fontWeight: 800, color: 'var(--text-secondary)', fontFamily: 'Outfit',
                textTransform: 'uppercase', letterSpacing: '0.07em'
              }}>
                The table
              </div>
              {[
                {
                  key: 'tableSpeed', label: 'Table speed',
                  title: 'How long the table waits between AI transitions. In a pod, transitions between two AI seats already run brisk on their own.',
                  // 0.51.0 — the ⋯ menu's labels too (`1× normal`): one vocabulary for one setting.
                  value: tableSpeed, options: SPEEDS.map(v => ({ value: v, label: SPEED_LABELS[v] || v })),
                  onPick: setTableSpeed
                },
                {
                  key: 'endStepStopPolicy', label: 'Wait at end step of',
                  title: "Which opponents' end steps the Opponents' turns End stop waits at: 'last' — the seat whose turn is followed by yours (one wait per round); 'every' — every opponent's, as a two-player game does; 'none' — none of them (your own End and the stack are untouched).",
                  value: stopSettings.endStepStopPolicy, options: END_STEP_STOP_POLICIES.map(v => ({ value: v, label: v })),
                  onPick: (v) => updateStops({ endStepStopPolicy: v })
                },
                {
                  key: 'opponentSpellCapPerTurn', label: 'Opponent-spell stops per turn',
                  title: "How many times in ONE opponent's turn the game stops for an opponent's spell on the stack: 'auto' is unlimited at two seats and one in a pod.",
                  value: stopSettings.opponentSpellCapPerTurn,
                  options: [SPELL_CAP_AUTO, 1, 2, 3, SPELL_CAP_UNLIMITED].map(v => ({ value: v, label: String(v) })),
                  onPick: (v) => updateStops({ opponentSpellCapPerTurn: v })
                },
                {
                  key: 'responsePolicy', label: 'Response windows',
                  // 0.51.0 — 'when relevant' is the model seats' default (services/aiTurnSkip.js).
                  title: "How an AI seat's response windows are answered. 'auto': at two seats, and for a seat with its own model choice, the model is asked only when a window matters to that seat — it is attacked or targeted, a sweeper is coming, it holds a counterspell, or it is the end step before its turn — and Practice answers the rest; other pod seats use Practice responses. 'when relevant' applies that rule to every seat; 'every window' asks the model in every window (the most tokens); 'practice' never asks it.",
                  value: stopSettings.responsePolicy || 'auto',
                  options: [{ value: 'auto', label: 'auto' }, { value: 'llm-relevant', label: 'when relevant' }, { value: 'llm', label: 'every window' }, { value: 'practice-for-responses', label: 'practice' }],
                  onPick: (v) => updateStops({ responsePolicy: v === 'auto' ? undefined : v })
                }
              ].map(row => (
                <div key={row.key} data-cm-setting={row.key} title={row.title} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  <span style={{ color: 'var(--text-soft)', fontSize: '0.64rem', fontWeight: 700, fontFamily: 'Outfit' }}>{row.label}</span>
                  <div style={{ display: 'flex', gap: '3px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    {row.options.map(opt => {
                      const on = String(opt.value) === String(row.value);
                      return (
                        <button
                          key={String(opt.value)}
                          onClick={() => row.onPick(opt.value)}
                          style={{
                            fontSize: '0.58rem', fontWeight: 700, fontFamily: 'Outfit',
                            padding: '3px 7px', borderRadius: '6px', cursor: 'pointer',
                            background: on ? 'rgba(167, 139, 250, 0.18)' : 'rgba(255,255,255,0.03)',
                            border: on ? '1px solid rgba(167, 139, 250, 0.5)' : '1px solid rgba(255,255,255,0.08)',
                            color: on ? '#c4b5fd' : 'var(--text-muted)'
                          }}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              {/* 0.51.0 — the AI poker face, beside the response windows it
                  governs (pokerFaceStore.js; services/aiTurnSkip.js). */}
              <PokerFaceSetting />
            </div>

            {debugCapture && (
              <button
                onClick={async () => {
                  const res = await saveDebugLog({ finalState: summarizeState(gameStateRef.current || gameState) });
                  addLog(res?.ok
                    ? `System: debug log written to ${res.path}`
                    : `System: could not save debug log — ${res?.error || 'unknown error'}`);
                  if (res?.ok) toast('Debug log saved — the path is in the game log.', 'info');
                }}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                  background: 'rgba(251, 191, 36, 0.1)', border: '1px solid rgba(251, 191, 36, 0.4)',
                  borderRadius: '8px', padding: '7px 10px', cursor: 'pointer',
                  color: '#fbbf24', fontSize: '0.66rem', fontWeight: 800, fontFamily: 'Outfit'
                }}
              >
                Save Debug Log
              </button>
            )}

            <button
              onClick={() => setTokenCreatorOpen(true)}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)',
                borderRadius: '8px', padding: '7px 10px', cursor: 'pointer',
                color: 'var(--text-soft)', fontSize: '0.66rem', fontWeight: 700, fontFamily: 'Outfit'
              }}
            >
              <Sparkles size={12} style={{ color: '#c084fc' }} />
              Create Token…
            </button>

          </div>
        </div>
        </div>
        )}

        {/* MATCH SCOREBOARD — slim life readout; life controls, tax, commander
            damage and floating mana now live on the on-board nameplates.
            5A (§10.2) — `PodScoreboard`: the two rows exactly as before at
            two seats; one row per seat and the commander-damage matrix in a
            pod; the rows answer a "choose a player" prompt. */}
        <PodScoreboard
          rows={scoreRows}
          pod={podSized}
          matrix={commanderMatrix}
          prompt={playerPrompt ? { among: playerPrompt.among || [], hotkeys: promptHotkeys, onPick: handlePlayerChoice } : null}
        />

        {/* Table Talk (0.2.2 Q6, rebuilt 0.6.1) — the opponent's voice. Flavor
            only, zero rules authority. It inherits the space the "strategist
            core" panel used to take: everything the planeswalker says, whether
            it came with a play or with a message from the player, lands here. */}
        {/* 0.51.0 — an empty table talk (a practice game, a quiet table)
            gives the game log the room: it took 1.35 of the column to the
            log's 1 whatever it held. */}
        <div style={{ flex: chatHistory.length ? '1.35 1 0' : '0.6 1 0', minHeight: chatHistory.length ? '220px' : '150px', overflow: 'hidden' }}>
          <TableTalkPanel
            history={chatHistory}
            opponent={opponent}
            playerPersona={playerPersona}
            playerProfile={playerProfile}
            isThinking={isChatThinking}
            isPlaying={isAiThinking}
            onSend={handleChatSend}
            tauntsEnabled={tauntsEnabled}
            talkLevel={talkLevel}
            onToggleTaunts={() => setTalkLevel(level => nextTalkLevel(level))}
            table={talkTable}
            typingSeats={typingSeats}
            onToggleMute={podSized ? toggleMute : null}
            address={chatAddress}
            onAddress={setChatAddress}
          />
        </div>

        {/* GAME LOG */}
        <div style={{ flex: '1 1 0', minHeight: '150px' }}>
          <GameLog logHistory={logHistory} accents={logAccents} names={logNames} />
        </div>

        {/* Build info footer */}
        <div style={{
          flexShrink: 0, textAlign: 'center', fontSize: '0.6rem', color: '#334155',
          fontWeight: 600, fontFamily: 'Outfit', paddingTop: '2px'
        }}>
          ChuckleMagic {VERSION_LABEL}
        </div>

      </div>

      {/* Judge Modal Overlay */}
      <JudgeModal key={tableGenRef.current}
        isOpen={isJudgeModalOpen} 
        onClose={() => setIsJudgeModalOpen(false)} 
        gameState={gameState} 
        apiKey={apiKey} 
        onApplyCorrection={handleApplyJudgeCorrection}
      />

      {/* Library Search Modal — mounted only while open so hooks re-initialize per search */}
      {librarySearch.isOpen && (
        <LibrarySearchModal
          isOpen={librarySearch.isOpen}
          onClose={() => setLibrarySearch(prev => ({ ...prev, isOpen: false }))}
          /* 0.6.2 G2 — a look-pick sees ONLY the cards it looked at, and says
             so: it is not a search, it never shuffles, and the decline path
             bottoms the cards rather than failing to find them. */
          library={librarySearch.mode === 'lookPick' ? (librarySearch.lookedCards || [])
            : librarySearch.libraryOwner ? (gameState[zoneKey(librarySearch.libraryOwner, 'Library')] || []) : playerLibrary}
          /* 0.7.19 — WHOSE library. Gonti, Lord of Luxury looks at the
             opponent's, and the fixed title was then a lie about the board.
             Found driving the real app; the suite cannot load this file. */
          title={librarySearch.mode === 'lookPick'
            ? (asSeat(librarySearch.lookLibraryOwner, 'player') !== 'player'
              ? "Looking at the Top of the Opponent's Library"
              : 'Looking at the Top of Your Library')
            : librarySearch.libraryOwner ? `Searching ${labelFor(librarySearch.libraryOwner)}'s Library` : 'Searching Library'}
          declineLabel={librarySearch.mode === 'lookPick'
            ? 'Take Nothing (All to the Bottom)'
            : 'Fail to Find (Shuffle Only)'}
          sourceCardName={librarySearch.sourceCardName}
          subtype={librarySearch.subtype}
          fetchSubtypes={librarySearch.fetchSubtypes}
          basicOnly={librarySearch.basicOnly}
          optional={librarySearch.optional}
          cardFilter={librarySearch.cardFilter}
          extraCards={librarySearch.extraCards || []}
          searchableIds={librarySearch.searchableIds || null}
          statics={computeStatics(gameState)}
          slotConfig={librarySearch.slotConfig}
          rulesText={librarySearch.rulesText}
          onHover={setHoveredCard}
          onComplete={handleCompleteLibrarySearch}
        />
      )}

      {modalChoice && (
        <ModalChoiceModal
          isOpen={!!modalChoice}
          sourceCardName={modalChoice.sourceCardName}
          modes={modalChoice.modes}
          min={modalChoice.min}
          max={modalChoice.max}
          budget={modalChoice.budget || null}
          onComplete={handleCompleteModalChoice}
        />
      )}

      {/* 0.5.2 — cast-time mode choice (CR 601.2b). Same component, different
          completion: the answer starts targeting instead of resolving. */}
      {castModalChoice && (
        <ModalChoiceModal
          isOpen={!!castModalChoice}
          sourceCardName={castModalChoice.sourceCardName}
          choiceLabel={castModalChoice.targetSeats ? 'target' : 'mode'}
          modes={castModalChoice.modes}
          min={castModalChoice.min}
          max={castModalChoice.max}
          onComplete={handleCompleteCastModal}
          onCancel={() => setCastModalChoice(null)}
          budget={castModalChoice.budget || null}
          confirmLabel="Continue"
          choiceNote={escalateTapCost(castModalChoice.card) ? 'Escalate: Tap one untapped creature you control for each mode beyond the first.'
            // EDHREC cluster 115 — the mana escalate and the spree's per-mode costs.
            : escalateManaCost(castModalChoice.card) ? `Escalate: ${formatManaCost(escalateManaCost(castModalChoice.card))} more for each mode beyond the first.`
            // EDHREC cluster 257 — the discard escalate.
            : escalateDiscardCost(castModalChoice.card) ? 'Escalate: Discard a card for each mode beyond the first.'
            // EDHREC cluster 135 — Tiered: one mode, and it adds its cost.
            : spreeModalOf(castModalChoice.card)?.tiered ? `Tiered: choose one; it adds its cost — ${spreeModalOf(castModalChoice.card).modeCosts.map((c, i) => `mode ${i + 1} ${c}`).join(', ')}.`
            : spreeModalOf(castModalChoice.card) ? `Spree: each chosen mode adds its own cost — ${spreeModalOf(castModalChoice.card).modeCosts.map((c, i) => `mode ${i + 1} ${c}`).join(', ')}.`
            // EDHREC cluster 130 — entwine's cost for every mode.
            : entwineManaCost(castModalChoice.card) ? `Entwine: choose every mode for ${formatManaCost(entwineManaCost(castModalChoice.card))} more.` : null}
        />
      )}

      {/* Arena-style block assignment lines (0.4.3). A pure read of the board:
          every creature with `blocking` set gets a line to the attacker it is
          assigned to, so several attackers coming in are tellable apart before
          damage. Clicking an assigned blocker again cancels it. */}
      <BlockAssignmentLines
        pairs={blockAssignmentPairs}
        activeBlockerId={activeBlockingCreatureId}
      />

      {/* 4A (§6.4) — the same idea one step earlier: attacker → defender,
          with the defender's name at the far end. Renders NOTHING at two
          seats (the list is empty there), which is what keeps this step's
          DOM delta to `data-cm-seat` and this overlay's root. */}
      <AttackLines lines={attackLineList} enabled={podTable} />

      {/* 2026-09-19 — stack object → target, at any table size. A pure read
          of the stack (engine/stackTargets.js); the cascade items carry
          `data-cm-stack-item`, the battlefield cards and nameplates the
          anchors the two overlays above already use. */}
      <StackTargetLines lines={stackTargetLineList} />

      {/* 0.4.4 A6 — the hovered card, large, following the cursor. Rendered
          here at the top level so it sits ABOVE the zone browser and the
          search modal, which is the case the sidebar version could not serve. */}
      {/* EDHREC cluster 209 — the human may look at their own face-down permanents (CR 708.5). */}
      <CardPreview card={hoveredCard?.faceDown && hoveredCard.faceDownFront && (gameState.playerBattlefield || []).some(c => c.instanceId === hoveredCard.instanceId)
        ? { ...hoveredCard, ...hoveredCard.faceDownFront, power: hoveredCard.power, toughness: hoveredCard.toughness, faceDownPeek: true } : hoveredCard} statics={hoveredCard ? computeStatics(gameState) : null}
        sourceKey={hoverKeyOf(hoveredCard)} setHovered={setHoveredCard} />
      {/* 0.51.0 — "View battlefield": look past any open choice at the board
          (BoardPeek.jsx). Every choice overlay below renders through
          ChoiceOverlay, which hides while the player looks. */}
      <BoardPeek />

      {gameState.pendingResolutionChoice && <ResolutionChoiceModal
        key={[tableGenRef.current,gameState.pendingResolutionChoice.payload.item?.instanceId||gameState.pendingResolutionChoice.resumeKey,gameState.pendingResolutionChoice.payload.stage,
          gameState.pendingResolutionChoice.who,gameState.pendingResolutionChoice.payload.index,gameState.pendingResolutionChoice.payload.cloneCardId].join(':')}
        request={gameState.pendingResolutionChoice}
        onAnswer={answer=>setGameState(prev=>resumeAiQueueIfIdle(answerResolutionChoice(prev,answer,{tokensData})))} />}

      {/* 0.6.0 E8b — pick which creatures SURVIVE Archfiend of Depravity.
          Cancel is not an escape (the sacrifice is mandatory): it answers with
          the same policy the AI uses. Candidates are read LIVE so a resumed
          save shows the current board.
          Triage pass, 0.9.2 — through the ENGINE's `keepSacrificePolicy`, not
          a second copy of it. The copy that used to live here sliced
          `ksReq.keep`, and the request sets `keep` to NULL on the "sacrifices
          N of their choice" printing (engine/resolution.js
          `keepSacrificeDecide`): `slice(0, null)` is `[]`, the completion
          handler read the empty answer as "nothing was chosen to go", and
          cancelling Birth of the Imperium's chapter II — two seats, a real
          human, a shipped preset deck — sacrificed nothing at all. The keep
          printing is unmoved: the policy keeps the same `ksCount` biggest the
          slice did. */}
      {gameState?.pendingKeepSacrifice && (() => {
        const ksReq = gameState.pendingKeepSacrifice;
        const ksCandidates = sacrificePool(gameState.playerBattlefield, ksReq.filter || 'creature', { nontoken: !!ksReq.nontoken, exceptId: ksReq.exceptId || null, staticsMap:computeStatics(gameState), greatest: ksReq.greatest, state: gameState });
        const ksSacrificing = Number.isFinite(ksReq.sacrifice);
        const ksCount = Math.min(ksSacrificing ? ksReq.sacrifice : ksReq.keep, ksCandidates.length);
        return (
          <CostChoiceModal
            need={{ atom: { kind: ksSacrificing ? 'sacrifice' : 'keep' }, count: ksCount }}
            candidates={ksCandidates}
            sourceName={`${ksReq.sourceCardName} — choose ${ksCount} to ${ksSacrificing ? 'SACRIFICE' : ksReq.payload?.shape?.counter ? `put a ${ksReq.payload.shape.counter} counter on; the rest are sacrificed` : 'KEEP'}`}
            onConfirm={handleCompleteKeepSacrifice}
            onCancel={() => handleCompleteKeepSacrifice(keepSacrificePolicy(
              ksCandidates, ksSacrificing ? { sacrifice: ksCount } : { keep: ksCount }))}
          />
        );
      })()}

      {/* 0.6.0 E8c — the card-pick request (Oildeep's hand peek, Chaos
          Defiler's choose-and-destroy, Demonic Junker's per-side targets).
          Candidates read LIVE, narrowed to the rung's precomputed legal set
          when one rides the request. Cancel: a min-0 pick declines honestly;
          a MANDATORY pick (Defiler) auto-picks the biggest mana value — the
          same policy the AI uses, mirroring keep-sacrifice's cancel. */}
      {gameState?.pendingCardPick && (() => {
        const cpReq = gameState.pendingCardPick;
        const cpCandidates = cardPickPool(gameState, cpReq);
        const cpCount = Math.min(cpReq.count, cpCandidates.length);
        return (
          <CostChoiceModal
            key={`${tableGenRef.current}:${cpReq.pickId || cpReq.label || 'cardPick'}`}
            need={{ atom: { kind: 'cardPick' }, count: cpCount, min: cpReq.min }}
            candidates={cpCandidates}
            sourceName={`${cpReq.sourceCardName} — ${cpReq.label || `choose ${cpCount} card(s) from the AI's hand`}`}
            onConfirm={handleCompleteCardPick}
            onCancel={() => {
              if (cpReq.action === 'keepLegend') {
                // 0.8.5 S19 — Cancel on the legend rule's keep is an empty
                // answer: the engine keeps the one its policy named.
                handleCompleteCardPick([]);
              } else if ((cpReq.min ?? 0) > 0 && cpCandidates.length > 0) {
                // 0.6.0 E11b review — WHICH way the auto-pick leans is the
                // request's to say. Biggest-first is right when the pick
                // costs the OPPONENT something (Chaos Defiler's destroy);
                // on your OWN board a mandatory sacrifice must give up the
                // least, or Cancel would eat your best creature.
                const smallestFirst = cpReq.autoPick === 'smallest';
                const auto = [...cpCandidates]
                  .sort((a, b) => smallestFirst
                    ? (a.cmc || 0) - (b.cmc || 0)
                    : (b.cmc || 0) - (a.cmc || 0))
                  .slice(0, cpCount)
                  .map(c => c.instanceId);
                handleCompleteCardPick(auto);
              } else {
                handleCompleteCardPick([]);
              }
            }}
          />
        );
      })()}

      {/* 0.6.0 E8 — the controller pay-gate. Two options, the same modal.
          0.51.0 — the cost label is already a verb phrase ("pay {W/B}",
          "discard 1 card(s)"), so the option is that phrase capitalised (it
          read "Pay: pay {W/B}"), and the prompt says "option", not "mode". */}
      {payGatePrompt && (
        <ModalChoiceModal
          isOpen
          sourceCardName={payGatePrompt.sourceCardName}
          choiceLabel="option"
          modes={[
            `${payGatePrompt.costLabel.charAt(0).toUpperCase()}${payGatePrompt.costLabel.slice(1)}`,
            payGatePrompt.declineLabel || 'Decline'
          ]}
          min={1}
          max={1}
          onComplete={handleCompletePayGate}
        />
      )}

      {/* 0.7.3 S7 — the may-gate. The label IS the oracle wording, same as
          every reused ModalChoiceModal above. */}
      {gameState?.pendingManaAllocation?.controller==='player'&&<ManaAllocationModal
        key={`${tableGenRef.current}:${gameState.turnNumber}:${gameState.pendingManaAllocation.sourceCardName}:${gameState.pendingManaAllocation.amount}`}
        request={gameState.pendingManaAllocation} onConfirm={mana=>setGameState(prev=>resumeAiQueueIfIdle(finishSpliceIfIdle(allocateMana(prev,mana,{tokensData}))))}
        onCancel={()=>setGameState(prev=>prev.pendingManaAllocation?.kind==='counterMana'?resumeAiQueueIfIdle(finishSpliceIfIdle({...prev,pendingManaAllocation:null})):prev)} />}
      {gameState?.pendingResolutionCast?.controller === 'player' && !anyComponentPrompt() && (() => {
        const req = gameState.pendingResolutionCast;
        const candidates = resolutionCastCandidates(gameState);
        return <ModalChoiceModal
          key={`${req.sourceItemId}:${req.cardIds.join(',')}`}
          isOpen
          sourceCardName={req.sourceCardName}
          // EDHREC cluster 481 — and the life a madness cost adds (Shadowgrange Archfiend's 8).
          modes={[...candidates.map(c => req.alternativeCost ? `Cast ${c.name} for ${req.alternativeCost}${req.cleanup === 'madness' && madnessLifeOf(c) ? ` and ${madnessLifeOf(c)} life` : ''}`
              // EDHREC cluster 323 — a window at the card's own cost (Chandra, Torch of Defiance).
              // EDHREC cluster 532 — or a graveyard card's, with mana of any type (Tinybones, the Pickpocket).
              : c.castPermission?.free === false || req.ownCost ? `Cast ${c.name} for ${c.manaCost || 'its mana cost'}${req.anyType ? ' (mana of any type)' : ''}`
              // EDHREC cluster 544 — a defeated Siege is cast transformed: the spell is its back face.
              : c.castPermission?.transformed ? `Cast ${castFaceOf(c, 'exile').name} (the other face of ${String(c.name).split(' // ')[0]}) without paying its mana cost`
              : `Cast ${c.name} without paying its mana cost`),
            // EDHREC cluster 145 — discover: the card not cast goes to the hand.
            req.multiple ? 'Finish casting' : req.discover?.candidateName ? `Put ${req.discover.candidateName} into your hand`
              // EDHREC cluster 211 — madness: the card not cast goes to the graveyard.
              : req.cleanup === 'madness' ? 'Put it into your graveyard'
              // EDHREC cluster 323 — Chandra's "If you don't, … deals 2 damage to each opponent".
              : req.uncastBurn ? `Decline — ${req.sourceCardName} deals ${req.uncastBurn.amount} damage to each opponent` : 'Decline']}
          modeCards={[...candidates.map(c => (c.castPermission?.transformed ? castFaceOf(c, 'exile') : c)), null]}
          min={1} max={1}
          onComplete={handleResolutionCastChoice}
        />;
      })()}
      {mayGatePrompt && (
        <ModalChoiceModal
          isOpen
          sourceCardName={mayGatePrompt.sourceCardName}
          choiceLabel="option"
          modes={[
            mayGatePrompt.effectText,
            'Decline'
          ]}
          min={1}
          max={1}
          onComplete={handleCompleteMayGate}
        />
      )}

      {gameState?.mulliganPhase === 'opening' && openingHandCards(gameState).length > 0 && (
        <ModalChoiceModal
          key={`${openingHandExile(gameState) || 'begin'}:${openingHandCards(gameState).map(c => c.instanceId).join('|')}`}
          isOpen sourceCardName={openingHandExile(gameState) || 'Before the first turn'} choiceLabel="action"
          modes={openingHandExile(gameState) ? openingHandCards(gameState).map(c => `Exile ${c.name} from your hand`) :
            [...openingHandCards(gameState).map(c => `Begin with ${c.name} on the battlefield`), 'Keep the remaining cards in hand']}
          modeCards={openingHandExile(gameState) ? openingHandCards(gameState) : [...openingHandCards(gameState), null]}
          min={1} max={1}
          onComplete={({ selectedIndices }) => setGameState(prev =>
            chooseOpeningHandAction(prev, openingHandCards(prev)[selectedIndices[0]]?.instanceId ?? null))}
        />
      )}

      {/* Entry choices share the engine request slot. Names and Aura
          attachments are answered before the permanent enters; the older
          color/type choices retain their existing default-and-correct flow. */}
      {gameState?.pendingAsEntersChoice?.kind === 'cardName' && (
        <CardNameChoiceModal key={`${tableGenRef.current}:${gameState.pendingAsEntersChoice.cardId}`}
          sourceName={gameState.pendingAsEntersChoice.cardName}
          options={gameState.pendingAsEntersChoice.options} nonland={gameState.pendingAsEntersChoice.nonland}
          onChoose={handleAsEntersChoice} />
      )}
      {gameState?.pendingAsEntersChoice?.kind === 'auraAttachment' && (
        <AuraAttachmentModal key={`${tableGenRef.current}:${gameState.pendingAsEntersChoice.cardId}`}
          request={gameState.pendingAsEntersChoice} state={gameState}
          seatLabel={seat => seatShortIn(gameState, seat)} onChoose={handleAsEntersChoice} />
      )}
      {gameState?.pendingAsEntersChoice && !['cardName','auraAttachment'].includes(gameState.pendingAsEntersChoice.kind) && (
        <ModalChoiceModal
          /* 0.9.2 — keyed on the permanent being asked about, so a BATCH (two
             token copies of one mint) remounts the modal for the second: the
             component keeps its selection in local state, and without this the
             next question would open with the previous answer highlighted. */
          key={`${tableGenRef.current}:${gameState.pendingAsEntersChoice.cardId}`}
          isOpen
          sourceCardName={`${gameState.pendingAsEntersChoice.cardName} — ${
            /* EDHREC cluster 253 — a request may name itself (unleash rides riot's). */
            gameState.pendingAsEntersChoice.heading || ({ creatureType: 'choose a creature type', cardType: 'choose a card type',
              discardEntry:'discard a land or decline entry', riot:'choose riot counters or haste',
              devour:`devour: sacrifice any number (${gameState.pendingAsEntersChoice.devourAmount} +1/+1 counters each)`,
              amplify:`amplify: reveal any number (${gameState.pendingAsEntersChoice.amplifyAmount} +1/+1 counters each)`, chapter: 'choose a starting chapter', player: 'choose a player', number: 'choose a number', attackingDefender:'choose whom the token attacks', mode: 'choose a mode', color: 'choose a color' })[gameState.pendingAsEntersChoice.kind]}${
            /* Only when there IS a remainder — one choice reads exactly as it
               always has. */
            (gameState.pendingAsEntersChoice.rest || []).length > 0
              ? ` (${(gameState.pendingAsEntersChoice.rest || []).length} more to choose)` : ''}`}
          modes={gameState.pendingAsEntersChoice.optionLabels || (gameState.pendingAsEntersChoice.kind==='chapter'?gameState.pendingAsEntersChoice.options.map(n=>chapterLabel(gameState.pendingAsEntersChoice.choiceCard,n)):
            gameState.pendingAsEntersChoice.kind==='attackingDefender'?gameState.pendingAsEntersChoice.defenderOptions.map(d=>d.cardId?`${d.name} (${seatShortIn(gameState,d.controller)})`:seatShortIn(gameState,d.controller)):
            // EDHREC cluster 257 — tribute's opponent pick names seats too.
            gameState.pendingAsEntersChoice.kind==='player'||gameState.pendingAsEntersChoice.tributeOpponents?gameState.pendingAsEntersChoice.playerOptions.map(side=>seatShortIn(gameState,side)):gameState.pendingAsEntersChoice.options)}
          modeCards={asEntersModeCards(gameState.pendingAsEntersChoice, gameState)}
          searchable={gameState.pendingAsEntersChoice.kind === 'creatureType'}
          choiceLabel={gameState.pendingAsEntersChoice.kind === 'creatureType' ? 'creature type' : gameState.pendingAsEntersChoice.kind === 'devour' ? 'permanent' : gameState.pendingAsEntersChoice.kind === 'amplify' ? 'card' : 'option'}
          // EDHREC cluster 221 — devour picks any number, none included; amplify too.
          min={['devour', 'amplify'].includes(gameState.pendingAsEntersChoice.kind) ? 0 : 1}
          confirmLabel={gameState.pendingAsEntersChoice.kind === 'devour' ? 'Devour' : gameState.pendingAsEntersChoice.kind === 'amplify' ? 'Reveal' : undefined}
          max={['devour', 'amplify'].includes(gameState.pendingAsEntersChoice.kind) ? gameState.pendingAsEntersChoice.options.length : 1}
          onComplete={({ selectedIndices }) =>
            handleAsEntersChoice(['devour', 'amplify'].includes(gameState.pendingAsEntersChoice.kind)?(selectedIndices||[]).map(i=>gameState.pendingAsEntersChoice.options[i]):
              gameState.pendingAsEntersChoice.kind==='attackingDefender'?selectedIndices?.[0]:
              (gameState.pendingAsEntersChoice.playerOptions||gameState.pendingAsEntersChoice.options)[selectedIndices?.[0]])}
        />
      )}

      {/* A triggered ability's choice (0.4.3 Z5). ModalChoiceModal already
          renders "pick from these options", so it is reused rather than a
          fifteenth modal being written; the labels ARE the oracle wording. */}
      {choicePrompt && (
        <ModalChoiceModal
          isOpen
          sourceCardName={choicePrompt.sourceCardName}
          modes={choicePrompt.labels}
          searchable={choicePrompt.choiceKind === 'creatureType'}
          choiceLabel={choicePrompt.choiceKind === 'creatureType' ? 'creature type' : 'mode'}
          min={choicePrompt.min}
          max={choicePrompt.max}
          onComplete={handleCompleteChoicePrompt}
        />
      )}

      {/* Four-seat series 3A (§9.3) — "choose a player". 5A (§10.3) moved
          the answer onto the table: the nameplates and the scoreboard rows of
          the `among` seats are the buttons, keys 1–4 answer in turn order,
          and the banner over the board says what is asking. The chooseOne
          modal that stood in until then is gone. */}

      {/* Ponder's reorder (0.4.3 Z3). The same select-in-order interaction as
          Brainstorm with the cards coming from the top of the library, so it
          is the same component rather than a fourteenth modal. */}
      {reorderTop && (
        <BrainstormModal
          isOpen
          hand={reorderTop.cards}
          count={reorderTop.cards.length}
          onHover={setHoveredCard}
          title={`${reorderTop.sourceCardName} — Put Back in Any Order`}
          instruction="back on top of your library — your FIRST pick is the next card you draw"
          confirmLabel="Confirm Order"
          secondaryLabel={reorderTop.mayShuffle ? 'Shuffle Instead' : null}
          onSecondary={reorderTop.mayShuffle
            ? () => handleCompleteReorderTop({ selectedInstanceIds: [], shuffleInstead: true })
            : null}
          onComplete={({ selectedInstanceIds }) =>
            handleCompleteReorderTop({ selectedInstanceIds, shuffleInstead: false })}
        />
      )}

      {/* Brainstorm Modal — mounted only while open */}
      {brainstormState.isOpen && (
        <BrainstormModal
          isOpen={brainstormState.isOpen}
          hand={playerHand}
          onHover={setHoveredCard}
          onComplete={handleCompleteBrainstorm}
          confirmLabel="Confirm Put Back"
          orderHint="Your last pick will be the next card you draw. Select a card again to remove it."
        />
      )}

      {/* Discard selection (0.3.3 U2). Same hand-select interaction as
          Brainstorm, so it is the same component with different words —
          `pendingDiscardRequest` is put on state by the DISCARD mutation. */}
      {pendingDiscard && (
        <BrainstormModal
          isOpen={!!pendingDiscard}
          hand={playerHand}
          onHover={setHoveredCard}
          count={pendingDiscard.count}
          title={pendingDiscard.sourceName ? `${pendingDiscard.sourceName} — Discard` : 'Discard'}
          instruction="from hand to discard"
          altSingle={pendingDiscard.unless ? { label: discardUnlessLabel(pendingDiscard.unless), test: c => meetsDiscardUnless(pendingDiscard.unless, c) } : null}
          confirmLabel="Discard"
          onComplete={handleCompleteDiscard}
        />
      )}

      {/* Additional cast cost (0.3.3 U2b). `candidates` excludes the spell
          being cast — it cannot pay for itself. A sacrifice cost (0.4.2 Y1b)
          picks off the battlefield instead of the hand, so it uses the same
          picker activated abilities already use rather than a second UI. */}
      {/* "Pay X life" as an additional cast cost (0.4.2 — Toxic Deluge).
          Asked BEFORE the spell reaches the stack, because the same X is both
          the cost and the effect's size. Capped one below the player's life:
          paying your whole total to cast a spell loses the game on the next
          state-based check, which nobody means to do. */}
      {xLifeChoice && (
        <ChoiceOverlay label={xLifeChoice.card.name} style={{
          position: 'fixed', inset: 0, zIndex: 2500,
          background: 'rgba(7,5,12,0.9)', backdropFilter: 'blur(10px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Outfit'
        }}>
          <div className="glass-panel" style={{ padding: '26px 30px', textAlign: 'center', border: '1px solid rgba(244,63,94,0.3)' }}>
            <div style={{ fontSize: '1rem', fontWeight: 800, color: 'white', marginBottom: '4px' }}>
              <CardHover card={xLifeChoice.card} className="cm-hover-name" />
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
              {xLifeChoice.mode === 'loyalty'
                ? `Choose X — remove X loyalty (0–${xLifeChoice.maxLife})`
                : xLifeChoice.mode === 'energy' ? `Choose X — pay X {E} (0–${xLifeChoice.maxLife})`
                : `Pay how much life? (0–${xLifeChoice.maxLife})`}
            </div>
            <input
              type="number" min={0} max={xLifeChoice.maxLife} defaultValue={0}
              id="x-life-input"
              style={{
                width: '110px', textAlign: 'center', fontSize: '1.1rem', fontWeight: 800,
                padding: '8px', borderRadius: '8px', fontFamily: 'Outfit',
                background: 'rgba(0,0,0,0.45)', color: 'white',
                border: '1px solid rgba(255,255,255,0.15)'
              }}
            />
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', marginTop: '16px' }}>
              <button
                className="btn-primary"
                style={{ fontSize: '0.72rem', padding: '7px 16px' }}
                onClick={() => {
                  const el = document.getElementById('x-life-input');
                  const raw = parseInt(el?.value, 10);
                  const x = Math.max(0, Math.min(xLifeChoice.maxLife, Number.isFinite(raw) ? raw : 0));
                  const c = xLifeChoice;
                  setXLifeChoice(null);
                  if (c.mode === 'loyalty') beginAbilityActivation(c.card, c.ability, { ...c.chosen, loyaltyX: x }, c.needIndex);
                  else if (c.mode === 'energy') beginAbilityActivation(c.card, c.ability, { ...c.chosen, energyX: x }, c.needIndex);
                  else executeCastSpell(c.card, c.isKicked, c.explicitTargetId, { ...c.addlChoice, xLife: x });
                }}
              >
                {['loyalty', 'energy'].includes(xLifeChoice.mode) ? 'Activate' : 'Pay'}
              </button>
              <button
                className="btn-secondary"
                style={{ fontSize: '0.72rem', padding: '7px 16px' }}
                onClick={() => setXLifeChoice(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </ChoiceOverlay>
      )}

      {/* Overload (0.4.2 Y7). A real decision, unlike a free cast: it costs
          more and hits a different set of permanents. */}
      {overloadChoice && (
        <ChoiceOverlay label={overloadChoice.card.name} style={{
          position: 'fixed', inset: 0, zIndex: 2500,
          background: 'rgba(7,5,12,0.9)', backdropFilter: 'blur(10px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Outfit'
        }}>
          <div className="glass-panel" style={{ padding: '26px 30px', textAlign: 'center', maxWidth: '420px', border: '1px solid rgba(56,189,248,0.3)' }}>
            <div style={{ fontSize: '1rem', fontWeight: 800, color: 'white', marginBottom: '6px' }}>
              <CardHover card={overloadChoice.card} className="cm-hover-name" />
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginBottom: '18px', lineHeight: 1.5 }}>
              Cast it normally for {formatManaCost(parseManaCost(overloadChoice.card.manaCost))},
              or <strong style={{ color: '#38bdf8' }}>overload</strong> it for {formatManaCost(overloadChoice.cost)} —
              every “target” becomes “each”.
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
              <button
                className="btn-primary"
                style={{ fontSize: '0.72rem', padding: '8px 16px' }}
                onClick={() => {
                  const c = overloadChoice;
                  setOverloadChoice(null);
                  executeCastSpell(c.card, c.isKicked, c.explicitTargetId, c.addlChoice, { isOverloaded: true });
                }}
              >
                Overload {formatManaCost(overloadChoice.cost)}
              </button>
              <button
                className="btn-secondary"
                style={{ fontSize: '0.72rem', padding: '8px 16px' }}
                onClick={() => {
                  const c = overloadChoice;
                  setOverloadChoice(null);
                  executeCastSpell(c.card, c.isKicked, c.explicitTargetId, c.addlChoice, { skipOverload: true });
                }}
              >
                Cast normally
              </button>
              <button className="btn-secondary" onClick={() => setOverloadChoice(null)}>Cancel Cast</button>
            </div>
          </div>
        </ChoiceOverlay>
      )}

      {/* Evoke (0.7.19). A real decision like overload above, and in the same
          direction: cheaper, but the permanent is sacrificed the moment it
          enters, so all you keep is the enters-the-battlefield ability. */}
      {/* EDHREC cluster 57 — the gift promise (engine/gift.js), asked before targeting. */}
      {giftChoice && (
        <ChoiceOverlay label={giftChoice.card.name} style={{
          position: 'fixed', inset: 0, zIndex: 2500,
          background: 'rgba(7,5,12,0.9)', backdropFilter: 'blur(10px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Outfit'
        }}>
          <div className="glass-panel" style={{ padding: '26px 30px', textAlign: 'center', maxWidth: '440px', border: '1px solid rgba(56,189,248,0.3)' }}>
            <div style={{ fontSize: '1rem', fontWeight: 800, color: 'white', marginBottom: '6px' }}>
              <CardHover card={giftChoice.card} className="cm-hover-name" />
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginBottom: '18px', lineHeight: 1.5 }}>
              <strong style={{ color: '#38bdf8' }}>Gift {giftChoice.gift.label}</strong> — you may promise an opponent a gift as you cast this.
              {/* EDHREC cluster 240 — a permanent's gift arrives as it enters. */}
              If you do, they {giftDescription(giftChoice.gift)} {isPermanentGiftCard(giftChoice.card) ? 'when it enters, and its promised text applies' : "before the spell's other effects, and the spell's promised text applies"}.
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
              {giftChoice.recipients.map(seat => (
                <button
                  key={seat}
                  className="btn-primary"
                  style={{ fontSize: '0.72rem', padding: '8px 16px' }}
                  onClick={() => {
                    const c = giftChoice;
                    setGiftChoice(null);
                    executeCastSpell({ ...c.card, giftPromised: seat }, c.isKicked, c.explicitTargetId, c.addlChoice);
                  }}
                >
                  Promise to {labelFor(seat)}
                </button>
              ))}
              <button
                className="btn-secondary"
                style={{ fontSize: '0.72rem', padding: '8px 16px' }}
                onClick={() => {
                  const c = giftChoice;
                  setGiftChoice(null);
                  executeCastSpell({ ...c.card, giftPromised: false }, c.isKicked, c.explicitTargetId, c.addlChoice);
                }}
              >
                No gift
              </button>
            </div>
          </div>
        </ChoiceOverlay>
      )}

      {/* EDHREC cluster 214 — buyback, an additional cost (not an alternative one). */}
      {evokeChoice?.keyword === 'buyback' && (
        <ChoiceOverlay label={evokeChoice.card.name} style={{ position: 'fixed', inset: 0, zIndex: 2500, background: 'rgba(7,5,12,0.9)', backdropFilter: 'blur(10px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Outfit' }}>
          <div className="glass-panel" style={{ padding: '26px 30px', textAlign: 'center', maxWidth: '420px', border: '1px solid rgba(56,189,248,0.3)' }}>
            <div style={{ fontSize: '1rem', fontWeight: 800, color: 'white', marginBottom: '6px' }}><CardHover card={evokeChoice.card} className="cm-hover-name" /></div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginBottom: '18px', lineHeight: 1.5 }}>
              Pay <strong style={{ color: '#38bdf8' }}>buyback {formatManaCost(evokeChoice.cost)}</strong> as well? If you do, it returns to your hand as it resolves.
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
              <button id="btn-buyback-pay" className="btn-primary" style={{ fontSize: '0.72rem', padding: '8px 16px' }}
                onClick={() => { const c = evokeChoice; setEvokeChoice(null); executeCastSpell({ ...c.card, buyback: true }, c.isKicked, c.explicitTargetId, c.addlChoice); }}>
                Pay buyback
              </button>
              <button id="btn-buyback-skip" className="btn-secondary" style={{ fontSize: '0.72rem', padding: '8px 16px' }}
                onClick={() => { const c = evokeChoice; setEvokeChoice(null); executeCastSpell({ ...c.card, buyback: false }, c.isKicked, c.explicitTargetId, c.addlChoice); }}>
                Cast without buyback
              </button>
            </div>
          </div>
        </ChoiceOverlay>
      )}
      {/* EDHREC cluster 283 — a once-each-turn {0}: asked, never taken silently. */}
      {evokeChoice?.keyword === 'onceFree' && (
        <ChoiceOverlay label={evokeChoice.card.name} style={{
          position: 'fixed', inset: 0, zIndex: 2500,
          background: 'rgba(7,5,12,0.9)', backdropFilter: 'blur(10px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Outfit'
        }}>
          <div className="glass-panel" style={{ padding: '26px 30px', textAlign: 'center', maxWidth: '420px', border: '1px solid rgba(56,189,248,0.3)' }}>
            <div style={{ fontSize: '1rem', fontWeight: 800, color: 'white', marginBottom: '6px' }}>
              <CardHover card={evokeChoice.card} className="cm-hover-name" />
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginBottom: '18px', lineHeight: 1.5 }}>
              Cast it for {formatManaCost(parseManaCost(evokeChoice.card.manaCost))}, or <strong style={{ color: '#38bdf8' }}>without paying its mana cost</strong> with {evokeChoice.sourceName}. That works once each turn.
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
              <button id="btn-once-free" className="btn-primary" style={{ fontSize: '0.72rem', padding: '8px 16px' }}
                onClick={() => { const c = evokeChoice; setEvokeChoice(null); executeCastSpell({ ...c.card, onceFree: c.sourceId }, c.isKicked, c.explicitTargetId, c.addlChoice); }}>
                Cast free
              </button>
              <button id="btn-once-free-decline" className="btn-secondary" style={{ fontSize: '0.72rem', padding: '8px 16px' }}
                onClick={() => { const c = evokeChoice; setEvokeChoice(null); executeCastSpell({ ...c.card, onceFree: false }, c.isKicked, c.explicitTargetId, c.addlChoice); }}>
                Pay its mana cost
              </button>
            </div>
          </div>
        </ChoiceOverlay>
      )}

      {/* EDHREC cluster 552 — teamwork, an additional cost asked before the modes. */}
      {evokeChoice?.keyword === 'teamwork' && (
        <ChoiceOverlay label={evokeChoice.card.name} style={{ position: 'fixed', inset: 0, zIndex: 2500, background: 'rgba(7,5,12,0.9)', backdropFilter: 'blur(10px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Outfit' }}>
          <div className="glass-panel" style={{ padding: '26px 30px', textAlign: 'center', maxWidth: '420px', border: '1px solid rgba(56,189,248,0.3)' }}>
            <div style={{ fontSize: '1rem', fontWeight: 800, color: 'white', marginBottom: '6px' }}><CardHover card={evokeChoice.card} className="cm-hover-name" /></div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginBottom: '18px', lineHeight: 1.5 }}>
              Cast it using <strong style={{ color: '#38bdf8' }}>teamwork {evokeChoice.count}</strong>? Tap any number of untapped creatures you control with total power {evokeChoice.count} or more as you cast it.
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
              <button id="btn-teamwork-pay" className="btn-primary" style={{ fontSize: '0.72rem', padding: '8px 16px' }}
                onClick={() => { const c = evokeChoice; setEvokeChoice(null); executeCastSpell({ ...c.card, teamworked: true }, c.isKicked, c.explicitTargetId, c.addlChoice); }}>
                Teamwork {evokeChoice.count}
              </button>
              <button id="btn-teamwork-skip" className="btn-secondary" style={{ fontSize: '0.72rem', padding: '8px 16px' }}
                onClick={() => { const c = evokeChoice; setEvokeChoice(null); executeCastSpell({ ...c.card, teamworked: false }, c.isKicked, c.explicitTargetId, c.addlChoice); }}>
                Cast without teamwork
              </button>
            </div>
          </div>
        </ChoiceOverlay>
      )}

      {evokeChoice && !['buyback', 'onceFree', 'teamwork'].includes(evokeChoice.keyword) && (
        <ChoiceOverlay label={evokeChoice.card.name} style={{
          position: 'fixed', inset: 0, zIndex: 2500,
          background: 'rgba(7,5,12,0.9)', backdropFilter: 'blur(10px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Outfit'
        }}>
          <div className="glass-panel" style={{ padding: '26px 30px', textAlign: 'center', maxWidth: '420px', border: '1px solid rgba(56,189,248,0.3)' }}>
            <div style={{ fontSize: '1rem', fontWeight: 800, color: 'white', marginBottom: '6px' }}>
              <CardHover card={evokeChoice.card} className="cm-hover-name" />
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginBottom: '18px', lineHeight: 1.5 }}>
              Cast it normally for {formatManaCost(parseManaCost(evokeChoice.card.manaCost))},
              or <strong style={{ color: '#38bdf8' }}>{evokeChoice.keyword === 'bestow' ? 'bestow' : evokeChoice.keyword === 'impending' ? 'cast it for impending' : evokeChoice.keyword === 'dash' ? 'dash' : evokeChoice.keyword === 'blitz' ? 'blitz' : evokeChoice.keyword === 'warp' ? 'warp' : evokeChoice.keyword === 'prototype' ? 'cast it prototyped' : evokeChoice.keyword === 'emerge' ? 'emerge' : evokeChoice.keyword === 'offering' ? 'cast via offering' : evokeChoice.keyword === 'prowl' ? 'prowl' : evokeChoice.keyword === 'surge' ? 'surge' : evokeChoice.keyword === 'spectacle' ? 'spectacle' : evokeChoice.keyword === 'sneak' ? 'sneak' : evokeChoice.keyword === 'webSlinging' ? 'web-sling' : evokeChoice.keyword === 'awaken' ? 'awaken' : evokeChoice.keyword === 'mutate' ? 'mutate' : evokeChoice.keyword === 'moreThanMeetsTheEye' ? 'cast' : evokeChoice.keyword === 'freerunning' ? 'freerun' : evokeChoice.keyword === 'cleave' ? 'cleave' : evokeChoice.keyword === 'pitch' ? 'pay its alternative cost' : 'evoke'}</strong>{evokeChoice.pitchText ? `: ${evokeChoice.pitchText}` : <> {evokeChoice.keyword === 'impending' ? 'at' : evokeChoice.keyword === 'moreThanMeetsTheEye' ? 'it converted for' : 'it for'} {formatManaCost(evokeChoice.cost)}</>}.
              {evokeChoice.keyword === 'bestow' ? ' It enchants a creature, then becomes a creature itself when it is no longer attached.'
                : evokeChoice.keyword === 'impending' ? ` It enters with ${evokeChoice.count} time counters and is not a creature until the last one is removed at your end steps; its other abilities work meanwhile.`
                : evokeChoice.keyword === 'dash' ? ' It gains haste and returns to your hand at the beginning of the next end step.'
                : evokeChoice.keyword === 'blitz' ? ' It gains haste and "When this creature dies, draw a card," and it is sacrificed at the beginning of the next end step.'
                : evokeChoice.keyword === 'warp' ? ' It is exiled at the beginning of the next end step; from your next turn on you may cast it from exile for its mana cost.'
                : evokeChoice.keyword === 'prototype' ? ` It is a ${evokeChoice.size} of that cost's color, and keeps its abilities and types.`
                : evokeChoice.keyword === 'emerge' ? ` Sacrifice ${evokeChoice.from === 'artifact' ? 'an artifact' : 'a creature'} as you cast it; the cost is reduced by its mana value.`
                : evokeChoice.keyword === 'offering' ? ` Sacrifice ${/^[aeiou]/i.test(evokeChoice.from || '') ? 'an' : 'a'} ${evokeChoice.from} as you cast it; its mana cost is subtracted from this spell's mana cost.`
                : evokeChoice.keyword === 'cleave' ? ' The words in square brackets are removed from it.'
                : evokeChoice.keyword === 'prowl' ? ' You dealt combat damage to a player this turn with a creature of one of its types.'
                : evokeChoice.keyword === 'freerunning' ? ' You dealt combat damage to a player this turn with an Assassin or a commander.'
                : evokeChoice.keyword === 'surge' ? ' You cast another spell this turn.'
                : evokeChoice.keyword === 'spectacle' ? ' An opponent lost life this turn.'
                : evokeChoice.keyword === 'webSlinging' ? ' Also return a tapped creature you control to its owner\'s hand.'
                : evokeChoice.keyword === 'sneak' ? ` Also return an unblocked attacker you control to hand.${/\bcreature\b/i.test(evokeChoice.card.typeLine || '') ? ' It enters tapped and attacking.' : ''}`
                : evokeChoice.keyword === 'moreThanMeetsTheEye' ? ' It is cast as its converted face and enters converted.'
                : evokeChoice.keyword === 'awaken' ? ` Also put ${awakenOf(evokeChoice.card)?.count ?? 0} +1/+1 counters on target land you control; it becomes a 0/0 Elemental creature with haste that's still a land.`
                : evokeChoice.keyword === 'mutate' ? ' Aim it at a non-Human creature you own; as it resolves, put it on top of that creature or under it. They become one creature with the top card\'s name, power and toughness and every ability of both, and it can attack if that creature could.'
                : evokeChoice.keyword === 'pitch' ? ' Instead of its mana cost.'
                : ' Its enters ability still happens, then it is sacrificed.'}
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
              <button
                className="btn-primary"
                style={{ fontSize: '0.72rem', padding: '8px 16px' }}
                onClick={() => {
                  const c = evokeChoice;
                  setEvokeChoice(null);
                  if (c.commanderCast) { handlePlayerCastCommander(c.commanderCast.id, c.commanderCast.face, c.keyword === 'offering' ? { offered: true } : { mutating: true }); return; }
                  executeCastSpell(c.keyword === 'bestow' ? bestowCard({ ...c.card, bestowChosen: true }) : c.keyword === 'impending' ? { ...c.card, impended: true } : c.keyword === 'dash' ? { ...c.card, dashed: true } : c.keyword === 'blitz' ? { ...c.card, blitzed: true } : c.keyword === 'warp' ? { ...c.card, warped: true } : c.keyword === 'prototype' ? prototypeCard(c.card) : c.keyword === 'emerge' ? { ...c.card, emerged: true } : c.keyword === 'offering' ? { ...c.card, offered: true } : c.keyword === 'prowl' ? { ...c.card, prowled: true } : c.keyword === 'surge' ? { ...c.card, surged: true } : c.keyword === 'spectacle' ? { ...c.card, spectacled: true } : c.keyword === 'sneak' ? { ...c.card, sneaked: true } : c.keyword === 'webSlinging' ? { ...c.card, webSlung: true } : c.keyword === 'awaken' ? { ...c.card, awakened: true } : c.keyword === 'mutate' ? { ...c.card, mutating: true } : c.keyword === 'moreThanMeetsTheEye' ? convertedFaceOf(c.card) : c.keyword === 'freerunning' ? { ...c.card, freerun: true } : c.keyword === 'cleave' ? cleaveCard(c.card) : c.keyword === 'pitch' ? { ...c.card, pitched: true } : { ...c.card, evoked: true }, c.isKicked, c.explicitTargetId, c.addlChoice);
                }}
              >
                {evokeChoice.keyword === 'pitch' ? 'Pay alternative cost' : <>{evokeChoice.keyword === 'bestow' ? 'Bestow' : evokeChoice.keyword === 'impending' ? 'Impending' : evokeChoice.keyword === 'dash' ? 'Dash' : evokeChoice.keyword === 'blitz' ? 'Blitz' : evokeChoice.keyword === 'warp' ? 'Warp' : evokeChoice.keyword === 'prototype' ? 'Prototype' : evokeChoice.keyword === 'emerge' ? 'Emerge' : evokeChoice.keyword === 'offering' ? 'Offering' : evokeChoice.keyword === 'prowl' ? 'Prowl' : evokeChoice.keyword === 'surge' ? 'Surge' : evokeChoice.keyword === 'spectacle' ? 'Spectacle' : evokeChoice.keyword === 'sneak' ? 'Sneak' : evokeChoice.keyword === 'webSlinging' ? 'Web-slinging' : evokeChoice.keyword === 'awaken' ? `Awaken ${awakenOf(evokeChoice.card)?.count ?? ''}` : evokeChoice.keyword === 'mutate' ? 'Mutate' : evokeChoice.keyword === 'moreThanMeetsTheEye' ? 'More Than Meets the Eye' : evokeChoice.keyword === 'freerunning' ? 'Freerunning' : evokeChoice.keyword === 'cleave' ? 'Cleave' : 'Evoke'} {evokeChoice.pitchText ? '(exile a card)' : formatManaCost(evokeChoice.cost)}</>}
              </button>
              <button
                className="btn-secondary"
                style={{ fontSize: '0.72rem', padding: '8px 16px' }}
                onClick={() => {
                  const c = evokeChoice;
                  setEvokeChoice(null);
                  if (c.commanderCast) { handlePlayerCastCommander(c.commanderCast.id, c.commanderCast.face, c.keyword === 'offering' ? { offered: false } : { mutating: false }); return; }
                  executeCastSpell({ ...c.card, ...(c.keyword === 'bestow' ? { bestowChosen: false } : c.keyword === 'impending' ? { impended: false } : c.keyword === 'dash' ? { dashed: false } : c.keyword === 'blitz' ? { blitzed: false } : c.keyword === 'warp' ? { warped: false } : c.keyword === 'prototype' ? { prototyped: false } : c.keyword === 'emerge' ? { emerged: false } : c.keyword === 'offering' ? { offered: false } : c.keyword === 'prowl' ? { prowled: false } : c.keyword === 'freerunning' ? { freerun: false } : c.keyword === 'surge' ? { surged: false } : c.keyword === 'spectacle' ? { spectacled: false } : c.keyword === 'sneak' ? { sneaked: false } : c.keyword === 'webSlinging' ? { webSlung: false } : c.keyword === 'awaken' ? { awakened: false } : c.keyword === 'mutate' ? { mutating: false } : c.keyword === 'moreThanMeetsTheEye' ? { castConverted: false } : c.keyword === 'cleave' ? { cleaved: false } : c.keyword === 'pitch' ? { pitched: false } : { evoked: false }) }, c.isKicked, c.explicitTargetId, c.addlChoice);
                }}
              >
                Cast normally
              </button>
            </div>
          </div>
        </ChoiceOverlay>
      )}

      {/* "Add one mana of any color" (0.4.2 Y1c). Chosen before the cost is
          charged, so cancelling is free. */}
      {manaColorChoice && (
        <ChoiceOverlay label={manaColorChoice.card.name} style={{
          position: 'fixed', inset: 0, zIndex: 2500,
          background: 'rgba(7,5,12,0.9)', backdropFilter: 'blur(10px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: 'Outfit'
        }}>
          <div className="glass-panel" style={{ padding: '26px 30px', textAlign: 'center', border: '1px solid rgba(139,92,246,0.3)' }}>
            <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'white', marginBottom: '4px' }}>
              <CardHover card={manaColorChoice.card} className="cm-hover-name" />
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginBottom: '18px', maxWidth: '310px' }}>
              {manaColorChoice.note || 'Choose mana to add'}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', maxWidth: '310px', gap: '10px', justifyContent: 'center' }}>
              {manaColorChoice.options.map(({ key: sym, mana }) => {
                const bg = { W: '#f8f4e3', U: '#3b82f6', B: '#4b3a63', R: '#ef4444', G: '#22c55e' }[sym[0]];
                const label = Object.entries(mana).map(([color, amount]) => `${amount} {${color}}`).join(' + ');
                return (
                <button
                  key={sym}
                  title={label}
                  onClick={() => {
                    const c = manaColorChoice;
                    setManaColorChoice(null);
                    if (c.kind === 'tap') { handleCardTapToggle(c.cardId, c.side, { color: sym }); return; }
                    finalizeAbilityActivation(c.card, c.ability, {
                      payment: c.payment, cost: c.cost, chosen: c.chosen, manaColor: sym
                    });
                  }}
                  style={{
                    width: '46px', height: '46px', borderRadius: '50%',
                    background: bg, color: sym === 'W' ? '#3b2f1e' : 'white',
                    border: '2px solid rgba(255,255,255,0.25)', cursor: 'pointer',
                    fontWeight: 800, fontSize: '1rem', fontFamily: 'Outfit'
                  }}
                >
                  {sym}
                </button>
              ); })}
            </div>
            <button
              onClick={() => setManaColorChoice(null)}
              className="btn-secondary"
              style={{ marginTop: '16px', fontSize: '0.65rem', padding: '5px 14px' }}
            >
              Cancel
            </button>
          </div>
        </ChoiceOverlay>
      )}

      {/* Scenario panel (0.4.2 Y2c) — dev only, and the DEV guard is what
          keeps both it and the scenario loader out of the shipped bundle. */}
      {import.meta.env.DEV && (
        <ScenarioPanel
          onLoad={(spec) => devApiRef.current.load(spec)}
          onCapture={() => devApiRef.current.capture('captured', '')}
        />
      )}

      {['alternative','graveyard'].includes(castCostChoice?.mode) && (
        <AdditionalCastCostModal sourceName={castCostChoice.card.name} options={castCostChoice.options} graveyard={castCostChoice.mode==='graveyard'}
          onChoose={handleChooseAdditionalCost} onCancel={() => setCastCostChoice(null)} />
      )}
      {castCostChoice && ['sacrifice', 'tap', 'evidence', 'awaken', 'mutate', 'splice', 'spliceCost', 'behold'].includes(castCostChoice.mode) && (
        <CostChoiceModal
          key={`${tableGenRef.current}:${castCostChoice.mode}:${castCostChoice.card?.instanceId || ''}:${castCostChoice.spliceState?.idx ?? ''}:${castCostChoice.spliceState?.step ?? ''}:${castCostChoice.addlChoice?.sacrificeIds?.length ?? 0}:${castCostChoice.need?.atom?.kind || ''}:${castCostChoice.need?.prompt || ''}`}
          need={castCostChoice.need}
          candidates={castCostChoice.candidates}
          sourceName={castCostChoice.card.name}
          powerOf={(c) => effectiveStats(gameStateRef.current || gameState, c).power}
          onConfirm={(ids) => handleCompleteCastCost({ selectedInstanceIds: ids })}
          onCancel={() => setCastCostChoice(null)}
        />
      )}
      {castCostChoice && ['discard', 'exile', 'pitch'].includes(castCostChoice.mode) && (
        <BrainstormModal
          isOpen={!!castCostChoice}
          hand={castCostChoice.candidates}
          onHover={setHoveredCard}
          count={castCostChoice.need}
          title={`${castCostChoice.card.name} — Additional Cost`}
          instruction={castCostChoice.mode === 'exile' ? 'from your graveyard to exile to cast this spell' : castCostChoice.mode === 'pitch' ? 'from your hand to exile to cast this spell' : 'from hand to discard to cast this spell'}
          confirmLabel="Pay Cost"
          secondaryLabel="Cancel Cast"
          onSecondary={() => setCastCostChoice(null)}
          skipLabel={castCostChoice.optional ? 'Cast without exiling' : null}
          onSkip={castCostChoice.optional ? ()=>handleCompleteCastCost({selectedInstanceIds:[]}) : null}
          onComplete={handleCompleteCastCost}
        />
      )}

      {/* Manual mana payment (auto-tap fallback / X spells) */}
      {manaPayment && (
        <ManaPaymentModal
          card={manaPayment.card}
          actionLabel={manaPayment.suspend?'Suspend':manaPayment.foretell?'Foretell':manaPayment.plot?'Plot':manaPayment.faceUp?'Turn face up':manaPayment.unlockDoor!=null?'Unlock':manaPayment.ability ? 'Activate' : 'Cast'}
          baseCost={manaPayment.cost}
          pool={playerManaPool}
          sources={manaPayment.ability?manaSourcesFor(playerBattlefield,manaPayment.ability,manaPayment.card):playerBattlefield}
          solveCtx={manaPayment.suspend||manaPayment.faceUp||manaPayment.unlockDoor!=null||manaPayment.foretell||manaPayment.plot?suspendPaymentContext(gameState,'player'):playerSolveCtx(undefined, manaPayment?.ability?null:manaPayment?.card,manaPayment?.ability?manaPayment.card:null,manaPayment.addlChoice,manaPayment.ability)}
          reasonHint={manaPayment.reasonHint}
          onConfirm={handleManaPaymentConfirm}
          onCancel={() => setManaPayment(null)}
        />
      )}

      {/* What is this creature attacking — which opponent, or one of their
          planeswalkers? (CR 508.1b; §6.4.) At two seats with no walker on the
          board this never opens: one row is not a question. */}
      {attackTarget && (
        <AttackTargetModal
          attackerName={attackTarget.attackerName}
          rows={attackTarget.rows}
          sticky={!!attackDefault?.sticky}
          onSticky={(v) => setAttackDefault(prev => ({ ...(prev || {}), sticky: v }))}
          onChoose={({ defender, walkerId }) => {
            const { cardId, side, bulk, rows } = attackTarget;
            const multi = (rows || []).length > 1;
            setAttackTarget(null);
            // The first pick of a declaration is its DEFAULT defender; the
            // tick decides whether the next Swords click asks again.
            if (multi) {
              setAttackDefault(prev => ({
                turn: (gameStateRef.current || gameState)?.turnNumber ?? null,
                side, defender, sticky: !!prev?.sticky
              }));
            }
            // `walkerId` is null (not undefined) for a seat row — the signal
            // that the question HAS been answered, which is what stops
            // `handleDeclareAttacker` re-opening this modal. At two seats
            // `defender` is left out entirely, so the mark is byte-identical
            // to the one 0.3.0 R5 wrote.
            if (bulk) handleDeclareAllAttackers(side, defender);
            else handleDeclareAttacker(cardId, side, walkerId, multi ? defender : undefined);
          }}
          onCancel={() => setAttackTarget(null)}
        />
      )}

      {/* Activated-ability picker (more than one readable ability) */}
      {abilityPicker && (
        <AbilityPickerModal
          card={abilityPicker.card}
          abilities={abilityPicker.abilities}
          onChoose={(ability) => beginAbilityActivation(abilityPicker.card, ability)}
          onCancel={() => setAbilityPicker(null)}
        />
      )}

      {zoneTargetPrompt()?.spec.zone==='damageDivision' && <DamageDivisionModal
        key={`${tableGenRef.current}:${zoneTargetPrompt().stackItemId}`} sourceName={zoneTargetPrompt().card.name}
        targets={zoneTargetPrompt().spec.targets.map(t=>({...t,name:t.isPlayerTarget?seatShortIn(gameState,t.controller):`${t.name} (${seatShortIn(gameState,t.controller)})`,
          card:t.isPlayerTarget?null:findPermanent(gameState,t.targetId)?.card||null}))}
        amount={zoneTargetPrompt().spec.amount} noun={zoneTargetPrompt().spec.noun||'damage'} atMost={!!zoneTargetPrompt().spec.atMost}
        onComplete={answers=>setGameState(prev=>chooseDamageDivision(prev,answers))} />}
      {zoneTargetPrompt() && zoneTargetPrompt().spec.zone!=='damageDivision' && <CostChoiceModal
        key={`${tableGenRef.current}:${zoneTargetPrompt().stackItemId||zoneTargetPrompt().card.instanceId}:${zoneTargetPrompt().spec.zone}:${zoneTargetPrompt().groupIndex??zoneTargetPrompt().seqIds?.length??zoneTargetPrompt().modalSession?.modal.queueIndex??''}`}
        need={zoneTargetNeed(zoneTargetPrompt())} candidates={zoneTargetPrompt().candidates.map(c=>({...c,targetZoneLabel:c.isPlayerTarget?`${seatShortIn(gameState,c.owner)} · ${gameState[zoneKey(c.owner,'Life')]} life`:zoneTargetPrompt().spec.zone==='modes'?'Choose before players respond':zoneTargetPrompt().spec.zone==='stack'||c.onStack?`On the stack · ${seatShortIn(gameState,c.owner)}`:['damageTargets','battlefield','spellOrPermanent'].includes(zoneTargetPrompt().spec.zone)?`${seatPossessiveIn(gameState,c.owner)} battlefield`:`${seatPossessiveIn(gameState,c.owner)} graveyard`}))}
        sourceName={`${zoneTargetPrompt().card.name} — ${zoneTargetPrompt().spec.hint}`}
        onConfirm={handleZoneTargetChosen}
        onCancel={zoneTargetChoice?()=>setZoneTargetChoice(null):null} />}

      {/* Choosing the cards that pay a sacrifice/discard/tap cost */}
      {abilityCostChoice && (
        <CostChoiceModal
          key={`${tableGenRef.current}:${abilityCostChoice.card?.instanceId || ''}:${abilityCostChoice.needIndex ?? 0}:${abilityCostChoice.need?.atom?.kind || ''}`}
          need={abilityCostChoice.need}
          candidates={abilityCostChoice.candidates}
          sourceName={abilityCostChoice.card.name}
          powerOf={(c) => crewPowerOf(gameState, c, abilityCostChoice.need?.atom)}
          onConfirm={handleAbilityCostChosen}
          onCancel={() => setAbilityCostChoice(null)}
        />
      )}

      {/* Manual token creation */}
      {tokenCreatorOpen && (
        <TokenCreatorModal
          onCreate={handleCreateTokens}
          onClose={() => setTokenCreatorOpen(false)}
          /* 5A — one button per live seat in a pod, labelled by persona */
          {...(seatSides ? { sides: seatSides } : {})}
        />
      )}

      {/* Commander died/exiled: return-to-zone choice */}
      {commanderChoice && (
        <CommanderZoneModal
          card={commanderChoice.card}
          fromZone={commanderChoice.fromZone}
          onReturn={handleCommanderChoiceReturn}
          onLeave={handleCommanderChoiceLeave}
        />
      )}

      {/* Zone browser: graveyard/exile inspection (reads live gameState) */}
      {zoneBrowser && (
        <ZoneBrowserModal
          isOpen={!!zoneBrowser}
          /* 5A — the seat's own persona names the pile; a pod's browser
             carries a seat picker so every seat's pile is one click away */
          title={`${zoneBrowser.side === 'player' ? 'Your' : `${seatShortIn(gameState, zoneBrowser.side)}'s`} ${zoneBrowser.zoneName}`}
          cards={gameState[zoneKey(zoneBrowser.side, zoneBrowser.zoneName === 'graveyard' ? 'Graveyard' : 'Exile')] || []}
          side={zoneBrowser.side}
          zoneName={zoneBrowser.zoneName}
          activationMode={zoneBrowser.zoneName === 'graveyard' && zoneBrowser.side === 'player' ? {
            canActivate: c => graveyardActivatableAbilities(c).length > 0,
            onActivate: c => { setZoneBrowser(null); handlePlayerActivateAbility(c); }
          } : null}
          seatPicker={podSized ? {
            options: seatsOf(gameState).map(seat => ({ id: seat, label: isCameraSeat(seat) ? 'You' : seatShortIn(gameState, seat), accent: seatViewOf(seat).accent })),
            onPick: (seat) => setZoneBrowser(prev => (prev ? { ...prev, side: seat } : prev))
          } : null}
          sandboxMode={sandboxMode}
          /* 0.6.0 E12a — cards an impulse exile left castable. The
             permission lives on the card, so it survives a save and does
             not care which pile it is browsed from; timing is the same
             canCastNow every hand cast answers to. */
          castMode={zoneBrowser.zoneName === 'exile' ? {
            canCast: (c) => {
              const live = gameStateRef.current || gameState;
              if (!castableFromExile(c, live, 'player')) return false;
              if (!sandboxMode && declarationPending(live, 'player')) return false;
              // 0.6.2 G1 — a land is PLAYED, never cast, so canCastNow is the
              // wrong question for it. The land-drop limit and the whose-turn
              // rule are handlePlayerPlayLand's to enforce, and it refuses out
              // loud (notifyRule) rather than silently — which is why this
              // offers the land and lets that handler have the last word.
              if (/land/i.test(c.typeLine || '')) return true;
              // EDHREC cluster 129 — any castable face will do (the entry asks
              // which); an adventurer on an adventure is only its permanent.
              const faces = castableFaces(c, 'exile');
              return faces.length ? faces.some(i => canCastNow(faceForCast(c, i), live, 'player').ok) : canCastNow(c, live, 'player').ok;
            },
            onCast: (c) => {
              setZoneBrowser(null);
              if (/land/i.test(c.typeLine || '')) handlePlayerPlayLand(c);
              else handlePlayerCastSpell(c);
            }
          } : null}
          onHover={setHoveredCard}
          onReturnToHand={(card) => handleZoneReturn(card, 'hand')}
          onReturnToBattlefield={(card) => handleZoneReturn(card, 'battlefield')}
          onClose={() => setZoneBrowser(null)}
        />
      )}

      {/* Graveyard pick (0.2.2 Q5; both destinations since 0.3.1 S3) */}
      {reanimatePick && (
        <ZoneBrowserModal
          isOpen={!!reanimatePick}
          title={reanimatePick.sourceCardName}
          // 0.7.9 X3 — the CANDIDATES the rung computed, when it sent any. The
          // rung knows whose graveyards the card may reach ("from A graveyard"
          // is either one; "from YOUR graveyard" is not), and re-deriving here
          // from `playerGraveyard` threw that away — which is how Reanimate
          // could never take the opponent's creature. Falling back to the old
          // local derivation keeps every caller that sends no candidate list
          // (the to-hand pickers) working unchanged.
          cards={reanimatePick.candidates?.length
            ? reanimatePick.candidates
            : (playerGraveyard || []).filter(c => {
              // Reanimation is creatures-only; to-hand honours the printed
              // filter. 0.7.15 ZI — `destination` is used here as a PROXY for
              // "this request came from the reanimate entry", and since
              // Threshold that implication no longer holds: `recursion-to-hand`
              // now sends destination 'battlefield' while carrying its own
              // printed filter. This branch is unreachable today (that entry
              // always ships `candidates`, and only requests at all when the
              // match list is non-empty), so nothing changed — but trim a
              // candidate list anywhere and this silently swaps the printed
              // filter for 'creature'. Prefer `reanimatePick.filter ?? 'creature'`
              // the moment a caller reaches it.
              const want = reanimatePick.destination === 'hand' ? reanimatePick.filter : 'creature';
              // 0.7.7 O1 — `matchesFilter`, not a substring test: a filter can be
              // a disjunction with a negated half ("non-Avatar creature or
              // planeswalker"), and no typeLine contains that as a substring, so
              // the picker would have offered an empty graveyard.
              return !want || matchesFilter(c, want);
            })}
          side="player"
          zoneName="graveyard"
          pickMode={{
            sourceCardName: reanimatePick.sourceCardName,
            destination: reanimatePick.destination || 'battlefield',
            onPick: handleReanimatePickComplete
          }}
          onHover={setHoveredCard}
          onClose={handleReanimatePickClose}
        />
      )}

      {/* Special-land choices (N5): shock pay-2-life, karoo bounce */}
      {activeLandRequest && (activeLandRequest.type === 'shockChoice' || activeLandRequest.type === 'karooBounce') && (
        <LandChoiceModal
          isOpen={!!activeLandRequest}
          request={activeLandRequest}
          playerLands={
            activeLandRequest.type === 'karooBounce'
              ? playerBattlefield.filter(c =>
                  (c.typeLine || '').toLowerCase().includes('land') &&
                  c.instanceId !== activeLandRequest.instanceId)
              : []
          }
          onHover={setHoveredCard}
          onResolve={handleLandChoice}
        />
      )}

      {/* Intervention taxes (Rhystic-class): pay or accept the effect. Rendered
          above land requests — a cast tax should interrupt immediately. */}
      {activeTaxRequest && (
        <LandChoiceModal
          isOpen={!!activeTaxRequest}
          request={activeTaxRequest}
          onHover={setHoveredCard}
          onResolve={handleTaxChoice}
        />
      )}

      {/* Ward {N}: the player targeted a warded permanent — pay or the spell
          is countered. */}
      {activeWardRequest && (
        <LandChoiceModal
          isOpen={!!activeWardRequest}
          request={{ type: 'taxChoice', cardName: activeWardRequest.cardName, cost: activeWardRequest.cost }}
          onHover={setHoveredCard}
          onResolve={handleWardChoice}
        />
      )}

      {/* Special-land choices (N5): temple scry / surveil */}
      {activeLandRequest && activeLandRequest.type === 'scrySurveil' && (
        <ScrySurveilModal
          isOpen={!!activeLandRequest}
          mode={activeLandRequest.mode}
          topCard={playerLibrary[0] || null}
          sourceCardName={activeLandRequest.cardName}
          onHover={setHoveredCard}
          onChoose={handleLandChoice}
        />
      )}

      {/* 0.4.4 A4 — the same modal, driven by hand rather than by a card.
          Mounted separately from the land request so neither can close the
          other's sequence out from under it. */}
      {manualLook && playerLibrary.length > 0 && (
        <ScrySurveilModal
          isOpen
          mode={manualLook.mode}
          topCard={playerLibrary[0]}
          sourceCardName={`manual — ${manualLook.remaining} to go`}
          onHover={setHoveredCard}
          onChoose={handleManualLookChoice}
        />
      )}

      {/* 0.6.0 E5 — the same modal again, driven by a COMPILED scry/surveil
          (LOOK_TOP left the request on game state, so it survives a save). */}
      {gameState?.pendingLookRequest?.side === 'player' && playerLibrary.length > 0 && (
        <ScrySurveilModal
          isOpen
          mode={gameState.pendingLookRequest.mode}
          topCard={playerLibrary[0]}
          sourceCardName={`${gameState.pendingLookRequest.sourceName} — ${gameState.pendingLookRequest.remaining} to go`}
          onHover={setHoveredCard}
          onChoose={handleCompiledLookChoice}
        />
      )}

      {/* 0.51.0 — the targeting hint toast ("choose a target — …") goes
          when the targeting does — chosen or cancelled (Toast.jsx). */}
      <ToastScope tag="targeting" active={!!targeting} />
      {/* Targeting mode banner */}
      {targeting && (
        <div style={{
          position: 'fixed', top: '18px', left: '50%', transform: 'translateX(-50%)',
          zIndex: 320, display: 'flex', alignItems: 'center', gap: '12px',
          padding: '10px 20px', borderRadius: '12px',
          backgroundColor: 'rgba(10, 6, 18, 0.96)', backdropFilter: 'blur(10px)',
          border: '1.5px solid rgba(251, 191, 36, 0.5)',
          color: '#fbbf24', fontSize: '0.82rem', fontWeight: 700, fontFamily: 'Outfit',
          boxShadow: '0 8px 30px rgba(0,0,0,0.6), 0 0 25px rgba(251, 191, 36, 0.15)'
        }}>
          <Swords size={15} />
          Targeting with {targeting.card?.name || targeting.resolveItem?.card?.name || 'ability'} — click {targeting.zone === 'stack' ? 'a spell on the stack' : 'a permanent'}
          {targeting.multi && <span>{targeting.multi.collected.length}/{targeting.multi.count} chosen</span>}
          {(targeting.multi?.pendingExecute || (targeting.multi?.pendingCast && targeting.multi.min != null)) && targeting.multi.collected.length >= targeting.multi.min &&
            <button className="btn-primary" onClick={finishOptionalTargets}>Finish Targets</button>}
          <button
            onClick={() => setTargeting(null)}
            className="btn-secondary"
            style={{ padding: '4px 10px', fontSize: '0.68rem' }}
          >
            Cancel (Esc)
          </button>
        </div>
      )}

      {/* 4A (§7, §0.4 M20) — YOUR SEAT HAS LEFT THE GAME and the table plays
          on. Asked once, and only while `seats.player.spectating` is
          undefined; eight seconds of silence is "watch" (nothing at this
          table may wait on a player who is no longer in it). The answer goes
          into STATE, so a resumed save never asks again. */}
      {humanLeftPlaying && spectating === undefined && (
        <div
          data-cm-spectate-prompt="1"
          style={{
            position: 'fixed', inset: 0, zIndex: 390,
            backgroundColor: 'rgba(7, 5, 12, 0.86)', backdropFilter: 'blur(10px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}
        >
          <div className="glass-panel" style={{
            width: 'min(440px, 92vw)', padding: '30px', borderRadius: '16px', textAlign: 'center',
            border: '1.5px solid rgba(244, 63, 94, 0.35)'
          }}>
            <h2 style={{ margin: '0 0 8px 0', fontSize: '1.4rem', fontWeight: 800, color: '#fda4af' }}>
              You are out of the game
            </h2>
            <p style={{ color: 'var(--text-soft)', fontSize: '0.85rem', lineHeight: 1.6, margin: '0 0 22px 0' }}>
              {liveSeats(gameState).length} players are still in it. Watch the rest, or end here?
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button id="btn-spectate" className="btn-premium" style={{ padding: '10px 20px', fontSize: '0.85rem' }}
                onClick={() => setSpectating(true)}>
                Watch the rest
              </button>
              <button id="btn-leave-table" className="btn-secondary" style={{ padding: '10px 20px', fontSize: '0.85rem' }}
                onClick={() => setSpectating(false)}>
                End now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* The spectate banner — DERIVED FROM STATE, never remembered here. */}
      {humanLeftPlaying && spectating === true && (
        <div
          data-cm-spectating="1"
          style={{
            position: 'fixed', top: '10px', left: '50%', transform: 'translateX(-50%)',
            zIndex: 380, display: 'flex', alignItems: 'center', gap: '12px',
            background: 'rgba(15, 12, 24, 0.94)', border: '1px solid rgba(244, 63, 94, 0.35)',
            borderRadius: '10px', padding: '7px 14px', fontFamily: 'Outfit, Inter, sans-serif'
          }}
        >
          <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#fda4af', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            Eliminated — spectating
          </span>
          <button id="btn-leave-table" className="btn-secondary" style={{ padding: '4px 12px', fontSize: '0.68rem' }}
            onClick={leaveTable}>
            Leave the table
          </button>
        </div>
      )}

      {/* Game over overlay (dismissible to inspect the final board) */}
      {gameState.gameOver && !gameOverDismissed && (
        <GameOverScreen
          gameOver={gameState.gameOver}
          turnNumber={turnNumber}
          playerLife={playerLife}
          aiLife={aiLife}
          // 6A (§3 item 31) — the face that gets the last word: a pod's
          // winner (or the seat that took you out), the duel's one opponent.
          opponent={podSized ? gameOverFace : opponent}
          onNewGame={onExitGame}
          onDismiss={() => setGameOverDismissed(true)}
          // 4A (§7) — how a standings row names its seat. Unused at two
          // seats, where the screen is the one it has always been.
          seatLabel={(seat) => (seatIsHuman(gameState, seat) ? 'You' : getOpponent(personaFor(seat)).short)}
          // The chair the camera sits at, which decides the highlighted row
          // and the Victory/Defeat key. It is `'player'` at every table size
          // — the seat ids are fixed and the camera never moves — and is
          // passed rather than left to the component's default so the screen
          // does not carry a hard-coded seat id of its own.
          mySeat="player"
        />
      )}

      {/* Kicker Prompt Modal */}
      {/* 0.6.2 G5 — how many times to pay Squad. A count, so the prompt offers
          every affordable number rather than a yes/no; 0 is always legal and
          is what the Escape-shaped "no thanks" button means. */}
      {squadPrompt && (
        <ChoiceOverlay label={squadPrompt.card?.name} style={{
          position: 'fixed', inset: 0, zIndex: 470,
          background: 'rgba(6, 4, 11, 0.9)', backdropFilter: 'blur(10px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px'
        }}>
          <div className="glass-panel" style={{
            width: 'min(520px, 94vw)', padding: '26px', borderRadius: '16px',
            border: '1px solid rgba(139, 92, 246, 0.35)', textAlign: 'center'
          }}>
            <h2 style={{ margin: '0 0 8px 0', fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-heading)' }}>
              Squad {squadPrompt.costLabel}
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: '0 0 20px 0', lineHeight: 1.55 }}>
              Casting <strong style={{ color: 'var(--text-primary)' }}><CardHover card={squadPrompt.card} className="cm-hover-name" /></strong>. Pay{' '}
              {squadPrompt.costLabel} any number of times — each payment makes one token copy
              when it enters.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' }}>
              {Array.from({ length: squadPrompt.max + 1 }, (_, n) => (
                <button
                  key={n}
                  onClick={() => {
                    const p = squadPrompt;
                    setSquadPrompt(null);
                    executeCastSpell({ ...p.card, squadCount: n }, p.isKicked, p.explicitTargetId,
                      p.addlChoice, { isOverloaded: p.isOverloaded, skipOverload: p.skipOverload });
                  }}
                  className={n === 0 ? 'btn-secondary' : 'btn-premium'}
                  style={{ padding: '10px 16px', fontSize: '0.85rem', fontWeight: 800, minWidth: '86px', justifyContent: 'center' }}
                >
                  {n === 0 ? 'No squad' : `×${n}`}
                </button>
              ))}
            </div>
            <button
              onClick={() => setSquadPrompt(null)}
              className="btn-secondary"
              style={{ marginTop: '18px', padding: '8px 16px', fontSize: '0.75rem' }}
            >
              Cancel the cast
            </button>
          </div>
        </ChoiceOverlay>
      )}

      {/* 0.7.19 — how many times to pay Multikicker. Same count-not-yes/no
          shape as Squad above; 0 is always legal and is what "No kicks" means. */}
      {multikickerPrompt && (
        <ChoiceOverlay label={multikickerPrompt.card?.name} style={{
          position: 'fixed', inset: 0, zIndex: 470,
          background: 'rgba(6, 4, 11, 0.9)', backdropFilter: 'blur(10px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px'
        }}>
          <div className="glass-panel" style={{
            width: 'min(520px, 94vw)', padding: '26px', borderRadius: '16px',
            border: '1px solid rgba(139, 92, 246, 0.35)', textAlign: 'center'
          }}>
            <h2 style={{ margin: '0 0 8px 0', fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-heading)' }}>
              {multikickerPrompt.replicate ? 'Replicate' : 'Multikicker'} {multikickerPrompt.costLabel}
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: '0 0 20px 0', lineHeight: 1.55 }}>
              Casting <strong style={{ color: 'var(--text-primary)' }}><CardHover card={multikickerPrompt.card} className="cm-hover-name" /></strong>. Pay{' '}
              {multikickerPrompt.costLabel} any number of times.{' '}
              {/* EDHREC cluster 537 — the card's own sentence about its kicks (Comet Storm's targets, Wolfbriar Elemental's Wolves). */}
              {/* EDHREC cluster 538 — replicate: the copies it makes. */}
              {multikickerPrompt.replicate
                ? 'When you cast it, copy it for each time you paid; you may choose new targets for the copies.'
                : (String(multikickerPrompt.card?.rulesText || '').replace(/\s*\([^)]*\)/g, '').split(/(?<=\.)\s+|\n/).find(t => /\bkicked\b/i.test(t)) || 'It enters with one counter for each time it was kicked.')}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' }}>
              {Array.from({ length: multikickerPrompt.max + 1 }, (_, n) => (
                <button
                  key={n}
                  onClick={() => {
                    const p = multikickerPrompt;
                    setMultikickerPrompt(null);
                    executeCastSpell({ ...p.card, ...(p.replicate ? { replicateTimes: n } : { timesKicked: n }) }, p.isKicked, p.explicitTargetId,
                      p.addlChoice, { isOverloaded: p.isOverloaded, skipOverload: p.skipOverload });
                  }}
                  className={n === 0 ? 'btn-secondary' : 'btn-premium'}
                  style={{ padding: '10px 16px', fontSize: '0.85rem', fontWeight: 800, minWidth: '86px', justifyContent: 'center' }}
                >
                  {n === 0 ? (multikickerPrompt.replicate ? 'No copies' : 'No kicks') : `×${n}`}
                </button>
              ))}
            </div>
            <button
              onClick={() => setMultikickerPrompt(null)}
              className="btn-secondary"
              style={{ marginTop: '18px', padding: '8px 16px', fontSize: '0.75rem' }}
            >
              Cancel the cast
            </button>
          </div>
        </ChoiceOverlay>
      )}

      {splitFacePrompt && (
        <SplitFaceModal card={splitFacePrompt.card} faces={faceChoicesOf(splitFacePrompt.card, splitFacePrompt.zone).map(face => ({
            ...face, reason: sandboxMode ? null : splitFacePrompt.zone === 'library' && !canCastFromTop(gameStateRef.current || gameState, faceForCast(splitFacePrompt.card, face.index), 'player')
              ? 'Casting from the top of your library does not cover this face.'
              : printedCastTimingProblem(faceForCast(splitFacePrompt.card, face.index), gameStateRef.current || gameState, 'player') || null }))}
          onChoose={splitFacePrompt.onChoose} onCancel={() => setSplitFacePrompt(null)} />
      )}
      {kickerPrompt.isOpen && (
        <ChoiceOverlay label={kickerPrompt.card?.name} style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(7, 5, 12, 0.85)',
          backdropFilter: 'blur(12px)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 3000,
          fontFamily: 'Outfit, Inter, sans-serif'
        }}>
          <div style={{
            background: 'linear-gradient(135deg, rgba(30, 20, 50, 0.9), rgba(15, 10, 30, 0.95))',
            border: '2px solid rgba(139, 92, 246, 0.45)',
            borderRadius: '16px',
            padding: '32px',
            maxWidth: '440px',
            width: '100%',
            textAlign: 'center',
            boxShadow: '0 10px 40px rgba(139, 92, 246, 0.3), inset 0 0 20px rgba(139, 92, 246, 0.1)',
            color: 'var(--text-heading)',
            transform: 'scale(1)',
            animation: 'fadeInScale 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)'
          }}>
            <div style={{
              background: 'linear-gradient(135deg, #d946ef, #8b5cf6)',
              borderRadius: '12px',
              padding: '12px',
              width: 'max-content',
              margin: '0 auto 20px auto',
              boxShadow: '0 0 20px rgba(139, 92, 246, 0.6)'
            }}>
              <Flame size={28} style={{ color: '#ffffff' }} />
            </div>
            
            <h3 style={{
              fontSize: '1.5rem',
              fontWeight: 800,
              margin: '0 0 8px 0',
              background: 'linear-gradient(to right, #ffffff, #d946ef)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              letterSpacing: '0.01em'
            }}>
              Pay Kicker Cost?
            </h3>
            
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', margin: '0 0 24px 0', lineHeight: '1.5' }}>
              You are casting <strong style={{ color: 'var(--text-primary)' }}><CardHover card={kickerPrompt.card} className="cm-hover-name" /></strong>.<br />
              {/* EDHREC cluster 537 — "Kicker {A} and/or {B}": either, both or neither. */}
              {kickerCostTexts(kickerPrompt.card).length > 1
                ? <>Pay either or both of its kicker costs, <strong style={{ color: '#c084fc' }}>{kickerCostTexts(kickerPrompt.card).join(' and/or ')}</strong>, on top of its mana cost?</>
                : <>Pay the kicker cost of <strong style={{ color: '#c084fc' }}>{formatManaCost(getKickerCost(kickerPrompt.card) || parseManaCost(''))}</strong> on top of its mana cost?</>}
              {/* EDHREC cluster 105 — the card's own kicked sentence, so the
                  question says what kicking buys (Tear Asunder: "exile target
                  nonland permanent instead"). */}
              {(() => {
                const lines = String(kickerPrompt.card?.rulesText || '').split(/(?<=\.)\s+|\n/).filter(t => /\bkicked\b/i.test(t) && !/^kicker\b/i.test(t.trim()));
                return lines.slice(0, kickerCostTexts(kickerPrompt.card).length > 1 ? 2 : 1).map((line, i) => <React.Fragment key={i}><br /><span style={{ color: '#a78bfa' }}>{line.trim()}</span></React.Fragment>);
              })()}
            </p>

            <div style={{ display: 'flex', gap: '16px', justifyContent: 'center' }}>
              <button
                onClick={() => kickerPrompt.onConfirm(false)}
                style={{
                  flex: 1,
                  padding: '12px 20px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: 'var(--text-primary)',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.1)';
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.2)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)';
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
                }}
              >
                No Kicker
              </button>
              
              <button
                onClick={() => kickerPrompt.onConfirm(true)}
                style={{
                  flex: 1,
                  padding: '12px 20px',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, #8b5cf6, #d946ef)',
                  border: 'none',
                  color: '#ffffff',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: '0 0 15px rgba(139, 92, 246, 0.4)',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'translateY(-1px)';
                  e.currentTarget.style.boxShadow = '0 0 25px rgba(139, 92, 246, 0.7)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'none';
                  e.currentTarget.style.boxShadow = '0 0 15px rgba(139, 92, 246, 0.4)';
                }}
              >
                {kickerCostTexts(kickerPrompt.card).length > 1 ? `Pay both (${kickerCostTexts(kickerPrompt.card).join(' + ')})` : `Pay Kicker (${formatManaCost(getKickerCost(kickerPrompt.card) || parseManaCost(''))})`}
              </button>
            </div>
            {/* EDHREC cluster 537 — one printed kicker alone, by its cost. */}
            {kickerCostTexts(kickerPrompt.card).length > 1 && (
              <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', marginTop: '12px' }}>
                {kickerCostTexts(kickerPrompt.card).map((cost, index) => (
                  <button key={cost} onClick={() => kickerPrompt.onConfirm([index])}
                    style={{ flex: 1, padding: '12px 20px', borderRadius: '10px', background: 'rgba(139, 92, 246, 0.25)', border: '1px solid rgba(139, 92, 246, 0.6)',
                      color: '#ffffff', fontSize: '0.85rem', fontWeight: 700, cursor: 'pointer' }}>
                    Pay {cost} only
                  </button>
                ))}
              </div>
            )}
          </div>
        </ChoiceOverlay>
      )}

      {/* Starting Mulligan Phase Overlay */}
      {gameState?.mulliganPhase && gameState.mulliganPhase !== 'opening' && (
        <ChoiceOverlay label="Mulligan" style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(7, 5, 12, 0.88)',
          backdropFilter: 'blur(16px)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 4000,
          fontFamily: 'Outfit, Inter, sans-serif'
        }}>
          <div className="glass-panel" style={{
            background: 'linear-gradient(135deg, rgba(20, 15, 35, 0.92), rgba(10, 5, 20, 0.96))',
            border: '1.5px solid rgba(139, 92, 246, 0.35)',
            borderRadius: '20px',
            padding: '40px',
            maxWidth: '1100px',
            width: '95%',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            gap: '24px',
            boxShadow: '0 25px 60px rgba(139, 92, 246, 0.2), inset 0 0 30px rgba(139, 92, 246, 0.05)',
            color: 'var(--text-heading)',
            overflow: 'auto'
          }}>
            {/* Header */}
            <div style={{ textAlign: 'center' }}>
              <div style={{
                display: 'inline-flex',
                backgroundColor: 'rgba(139, 92, 246, 0.15)',
                border: '1px solid rgba(139, 92, 246, 0.3)',
                borderRadius: '50%',
                padding: '12px',
                marginBottom: '16px',
                color: '#c084fc',
                boxShadow: '0 0 20px rgba(139, 92, 246, 0.3)'
              }}>
                <Swords size={28} />
              </div>
              <h2 style={{
                fontSize: '2rem',
                fontWeight: 800,
                letterSpacing: '-0.03em',
                margin: '0 0 6px 0',
                background: 'linear-gradient(to right, #ffffff, #c084fc, #818cf8)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent'
              }}>
                Mulligan Decisions
              </h2>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0, maxWidth: '600px', marginLeft: 'auto', marginRight: 'auto' }}>
                {/* 0.51.0 — the rule in one sentence. */}
                First mulligan is free; after that, draw seven and put one card on the bottom for each extra mulligan.
              </p>
            </div>

            {/* Layout Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '30px', flex: 1, minHeight: 0 }}>
              
              {/* Hand Section */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                    {gameState.playerMulliganState === 'putting_back' 
                      ? `Select cards to put on the bottom (${selectedMulliganCards.length} of ${mulliganBottomCount(gameState, gameState.playerMulliganCount)} selected)`
                      : "Your Starting Hand"}
                  </h3>
                  {/* 0.51.0 — the count a keep decision starts from. */}
                  {gameState.playerMulliganState !== 'putting_back' && (() => {
                    const lands = gameState.playerHand.filter(c => /\bland\b/i.test(c.typeLine || '')).length;
                    const spells = gameState.playerHand.length - lands;
                    return (
                      <span data-cm-mulligan-count="1" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600, marginLeft: '12px' }}>
                        {lands} land{lands === 1 ? '' : 's'} · {spells} spell{spells === 1 ? '' : 's'}
                      </span>
                    );
                  })()}
                  {gameState.playerMulliganState === 'putting_back' && (
                    <span style={{ fontSize: '0.75rem', color: '#c084fc', fontWeight: 600, animation: 'pulse 1.5s infinite' }}>
                      Click on cards to select/deselect them
                    </span>
                  )}
                </div>

                {/* Hand Cards */}
                <div style={{ 
                  display: 'flex', 
                  flexWrap: 'wrap', 
                  gap: '12px', 
                  backgroundColor: 'rgba(0,0,0,0.2)', 
                  border: '1px solid rgba(255,255,255,0.03)', 
                  borderRadius: '12px', 
                  padding: '20px', 
                  flex: 1, 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  minHeight: '260px' 
                }}>
                  {gameState.playerHand.map(card => {
                    const isSelected = selectedMulliganCards.some(c => c.instanceId === card.instanceId);
                    return (
                      <div 
                        key={card.instanceId}
                        onClick={() => {
                          if (gameState.playerMulliganState !== 'putting_back') return;
                          
                          setSelectedMulliganCards(prev => {
                            const exists = prev.some(c => c.instanceId === card.instanceId);
                            if (exists) {
                              return prev.filter(c => c.instanceId !== card.instanceId);
                            } else {
                              // Wave-4 fix pass (adversarial review of 3A,
                              // problem 9) — every "how many go to the
                              // bottom" in this modal is `mulliganBottomCount`
                              // now, the same function the two commit paths
                              // call. Seven of the ten sites still spelled
                              // `playerMulliganCount - 1` inline; they agree
                              // today only because the function IS that
                              // expression, and the moment the plan's
                              // per-table-size rule lands (§13.3 rule 11) the
                              // Confirm button's enable condition and the
                              // prose would disagree with what is bottomed.
                              const needed = mulliganBottomCount(gameState, gameState.playerMulliganCount);
                              if (prev.length >= needed) {
                                return prev;
                              }
                              return [...prev, card];
                            }
                          });
                        }}
                        style={{
                          transform: isSelected ? 'translateY(-15px) scale(1.02)' : 'none',
                          border: isSelected ? '2.5px solid #d946ef' : '1px solid rgba(255,255,255,0.08)',
                          borderRadius: '8px',
                          boxShadow: isSelected ? '0 8px 25px rgba(217, 70, 239, 0.4)' : 'none',
                          cursor: gameState.playerMulliganState === 'putting_back' ? 'pointer' : 'default',
                          transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                          position: 'relative'
                        }}
                      >
                        <div style={{ width: '130px', height: '182px', overflow: 'hidden', borderRadius: '8px' }}>
                          <CardWidget 
                            card={card}
                            onHover={setHoveredCard}
                            canInteract={false}
                            showActionsMenu={false}
                          />
                        </div>
                        {isSelected && (
                          <div style={{
                            position: 'absolute',
                            top: '-8px',
                            right: '-8px',
                            background: 'linear-gradient(135deg, #d946ef, #8b5cf6)',
                            border: '1.5px solid white',
                            color: 'white',
                            fontSize: '0.65rem',
                            fontWeight: 800,
                            borderRadius: '50%',
                            width: '20px',
                            height: '20px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            boxShadow: '0 0 10px rgba(0,0,0,0.5)'
                          }}>
                            ✓
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Status and Action Sidebar */}
              <div style={{ 
                display: 'flex', 
                flexDirection: 'column', 
                gap: '20px',
                borderLeft: '1px solid rgba(255,255,255,0.06)',
                paddingLeft: '24px'
              }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: '0 0 4px 0', color: 'var(--text-primary)' }}>Status & Stats</h3>
                
                {/* Stats Panel */}
                <div style={{ 
                  backgroundColor: 'rgba(255,255,255,0.02)', 
                  border: '1px solid rgba(255,255,255,0.04)', 
                  borderRadius: '10px', 
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Your Mulligans Taken:</span>
                    <span style={{ color: '#fff', fontWeight: 700 }}>{gameState.playerMulliganCount}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>AI Mulligans Taken:</span>
                    <span style={{ color: '#fff', fontWeight: 700 }}>{gameState.aiMulliganCount}</span>
                  </div>
                  <div style={{ borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', paddingTop: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>AI State:</span>
                    <span style={{ 
                      color: gameState.aiMulliganState === 'kept' ? '#34d399' : '#f59e0b', 
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}>
                      <span style={{ 
                        width: '6px', 
                        height: '6px', 
                        backgroundColor: gameState.aiMulliganState === 'kept' ? '#34d399' : '#f59e0b', 
                        borderRadius: '50%',
                        display: 'inline-block' 
                      }} />
                      {/* 0.7.15 ZN — say WHAT the AI decided, not just that it
                          finished. The user asked "does the AI actually get to
                          decide? I've never seen it take a single mulligan" —
                          it does, and it had: 2 mulligans across the 11 games
                          on disk, against an exact hypergeometric 19.6% for a
                          37-land Commander deck. Both were invisible. This pill
                          read "Deciding..." straight through the mulligan and
                          flipped to "Kept hand"; the count below ticked 0 to 1
                          with nothing saying when; and the log line went behind
                          this very full-screen overlay. */}
                      {gameState.aiMulliganState === 'kept'
                        ? (gameState.aiMulliganCount > 0
                          ? `Kept after ${gameState.aiMulliganCount} mulligan${gameState.aiMulliganCount === 1 ? '' : 's'}`
                          : 'Kept opening hand')
                        : (gameState.aiMulliganCount > 0
                          ? `Mulliganed to ${7 - mulliganBottomCount(gameState, gameState.aiMulliganCount)} — deciding…`
                          : 'Deciding…')}
                    </span>
                  </div>
                </div>

                {/* Instructions */}
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  {gameState.playerMulliganState === 'deciding' && (
                    <div style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.82rem', lineHeight: '1.5' }}>
                      {/* 0.51.0 — what keeping costs NOW. It read "This
                          mulligan is free (1st mulligan)" after every
                          mulligan, the second and third included. */}
                      <p style={{ color: '#c084fc', fontWeight: 600 }}>
                        {(() => {
                          const bottom = mulliganBottomCount(gameState, gameState.playerMulliganCount);
                          if (gameState.playerMulliganCount === 0) return 'Keep these seven, or mulligan once for free.';
                          if (bottom === 0) return 'Your mulligan was free: keeping keeps all seven.';
                          return `Keeping puts ${bottom} card${bottom === 1 ? '' : 's'} on the bottom.`;
                        })()}
                      </p>
                    </div>
                  )}
                  {gameState.playerMulliganState === 'putting_back' && (
                    <div style={{ textAlign: 'center', color: 'var(--text-soft)', fontSize: '0.82rem', lineHeight: '1.5' }}>
                      <p style={{ color: '#fbbf24', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>London Mulligan Placement</p>
                      <p>Since you took {gameState.playerMulliganCount} mulligan(s), you must put <strong>{mulliganBottomCount(gameState, gameState.playerMulliganCount)}</strong> card(s) onto the bottom of your library.</p>
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Select {mulliganBottomCount(gameState, gameState.playerMulliganCount)} card(s) from your hand above to continue.</p>
                    </div>
                  )}
                  {gameState.playerMulliganState === 'kept' && (
                    <div style={{ textAlign: 'center', color: '#34d399', fontSize: '0.85rem', fontWeight: 600 }}>
                      <p>✓ You have kept your starting hand!</p>
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', fontWeight: 400 }}>Waiting for the AI opponent to make its final mulligan decisions...</p>
                    </div>
                  )}
                </div>

                {/* Buttons */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {gameState.playerMulliganState === 'deciding' && (
                    <>
                      <button
                        onClick={() => {
                          const mullCount = gameState.playerMulliganCount || 0;
                          if (mulliganBottomCount(gameState, mullCount) === 0) {
                            // Keep all 7 cards
                            setGameState(prev => {
                              const updated = { ...prev };
                              updated.playerMulliganState = 'kept';
                              const logs = [...updated.logHistory];
                              logs.push(`PLAYER keeps their starting hand after ${mullCount} mulligans.`);
                              updated.logHistory = logs;
                              return updated;
                            });
                          } else {
                            // Move to putting_back state
                            setGameState(prev => ({
                              ...prev,
                              playerMulliganState: 'putting_back'
                            }));
                            setSelectedMulliganCards([]);
                          }
                        }}
                        className="btn-premium"
                        style={{ padding: '14px', borderRadius: '10px', fontWeight: 700, width: '100%', justifyContent: 'center' }}
                      >
                        Keep Hand
                      </button>

                      <button
                        onClick={() => {
                          setGameState(prev => {
                            const updated = { ...prev };
                            const logs = [...updated.logHistory];
                            
                            const mullCount = updated.playerMulliganCount || 0;
                            const nextMullCount = mullCount + 1;
                            
                            // Shuffle hand back
                            const fullDeck = [...updated.playerHand, ...updated.playerLibrary];
                            const shuffledDeck = shuffle(fullDeck);
                            
                            updated.playerMulliganCount = nextMullCount;
                            updated.playerHand = shuffledDeck.slice(0, 7);
                            updated.playerLibrary = shuffledDeck.slice(7);
                            updated.playerMulliganState = 'deciding';
                            
                            logs.push(`PLAYER decides to MULLIGAN. Shuffling and drawing a new hand of 7 cards.`);
                            updated.logHistory = logs;
                            return updated;
                          });
                          setSelectedMulliganCards([]);
                        }}
                        style={{
                          padding: '12px',
                          borderRadius: '10px',
                          backgroundColor: 'rgba(255, 255, 255, 0.04)',
                          border: '1.5px dashed rgba(255, 255, 255, 0.1)',
                          color: '#fff',
                          fontWeight: 700,
                          fontSize: '0.85rem',
                          cursor: 'pointer',
                          transition: 'all 0.2s'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.08)'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.04)'}
                      >
                        Mulligan Hand
                      </button>
                    </>
                  )}

                  {gameState.playerMulliganState === 'putting_back' && (
                    <>
                      <button
                        onClick={() => {
                          const mullCount = gameState.playerMulliganCount || 0;
                          const numToBottom = mulliganBottomCount(gameState, mullCount);
                          if (selectedMulliganCards.length !== numToBottom) return;

                          setGameState(prev => {
                            const updated = { ...prev };
                            const logs = [...updated.logHistory];
                            
                            const selectedIds = selectedMulliganCards.map(c => c.instanceId);
                            
                            // Filter hand
                            const keptHand = updated.playerHand.filter(c => !selectedIds.includes(c.instanceId));
                            // Put selected cards on bottom of library (push to the end of array)
                            const newLibrary = [...updated.playerLibrary, ...selectedMulliganCards];
                            
                            updated.playerHand = keptHand;
                            updated.playerLibrary = newLibrary;
                            updated.playerMulliganState = 'kept';
                            
                            logs.push(`PLAYER keeps their starting hand after ${mullCount} mulligans, putting ${numToBottom} card(s) on the bottom of their library.`);
                            
                            updated.logHistory = logs;
                            return updated;
                          });
                          setSelectedMulliganCards([]);
                        }}
                        disabled={selectedMulliganCards.length !== mulliganBottomCount(gameState, gameState.playerMulliganCount)}
                        className="btn-premium"
                        style={{ 
                          padding: '14px', 
                          borderRadius: '10px', 
                          fontWeight: 700, 
                          width: '100%', 
                          justifyContent: 'center',
                          opacity: selectedMulliganCards.length === mulliganBottomCount(gameState, gameState.playerMulliganCount) ? 1 : 0.45,
                          cursor: selectedMulliganCards.length === mulliganBottomCount(gameState, gameState.playerMulliganCount) ? 'pointer' : 'not-allowed'
                        }}
                      >
                        Confirm Keep
                      </button>

                      <button
                        onClick={() => {
                          setGameState(prev => ({
                            ...prev,
                            playerMulliganState: 'deciding'
                          }));
                          setSelectedMulliganCards([]);
                        }}
                        style={{
                          padding: '10px',
                          borderRadius: '8px',
                          backgroundColor: 'transparent',
                          border: '1px solid rgba(255, 255, 255, 0.1)',
                          color: 'var(--text-secondary)',
                          fontWeight: 600,
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                          transition: 'all 0.2s'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.color = '#fff'}
                        onMouseLeave={(e) => e.currentTarget.style.color = '#94a3b8'}
                      >
                        Go Back
                      </button>
                    </>
                  )}
                </div>

              </div>

            </div>

          </div>
        </ChoiceOverlay>
      )}

      {/* AI Resolution Portal Overlay */}
      {isResolvingSpell && resolvingCard && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(7, 5, 12, 0.92)',
          backdropFilter: 'blur(20px)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 5000,
          fontFamily: 'Outfit, Inter, sans-serif'
        }}>
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '30px',
            maxWidth: '500px',
            width: '90%',
            textAlign: 'center'
          }}>
            <div style={{
              position: 'relative',
              width: '260px',
              height: '370px',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center'
            }}>
              {/* Outer spinning glow ring */}
              <div 
                className="glowing-spinner"
                style={{
                  position: 'absolute',
                  width: '320px',
                  height: '320px',
                  borderRadius: '50%',
                  border: '3px solid transparent',
                  borderTopColor: '#c084fc',
                  borderBottomColor: '#22d3ee',
                  boxShadow: '0 0 40px rgba(192, 132, 252, 0.4), inset 0 0 40px rgba(34, 211, 238, 0.2)',
                  animation: 'spin 3s linear infinite'
                }} 
              />
              <div style={{
                position: 'absolute',
                width: '340px',
                height: '340px',
                borderRadius: '50%',
                border: '1.5px dashed rgba(167, 139, 250, 0.3)',
                animation: 'spin 12s linear infinite reverse'
              }} />
              <div style={{
                zIndex: 10,
                transform: 'scale(1.05)',
                boxShadow: '0 20px 50px rgba(0,0,0,0.6)'
              }}>
                {/* 0.51.0 — canInteract/showActionsMenu: the hideActions and
                    interactive props this passed never existed on CardWidget,
                    so the card was clickable with a live menu. Hover comes
                    from the table's context. */}
                <CardWidget card={resolvingCard} canInteract={false} showActionsMenu={false} />
              </div>
            </div>

            {/* Officiating Console */}
            <div className="glass-panel" style={{
              width: '100%',
              padding: '20px',
              borderRadius: '16px',
              background: 'rgba(15, 10, 25, 0.8)',
              border: '1px solid rgba(192, 132, 252, 0.25)',
              boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5)'
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                color: '#c084fc',
                fontSize: '0.9rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.15em',
                marginBottom: '14px'
              }}>
                <Scale size={18} style={{ animation: 'bounce 2s infinite' }} />
                AI Resolution
              </div>
              <div style={{
                fontSize: '0.78rem',
                color: 'var(--text-primary)',
                fontFamily: 'monospace',
                textAlign: 'left',
                backgroundColor: 'rgba(0, 0, 0, 0.4)',
                padding: '12px',
                borderRadius: '8px',
                border: '1px solid rgba(255, 255, 255, 0.05)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                maxHeight: '120px',
                overflowY: 'auto'
              }}>
                <div style={{ color: '#8b5cf6' }}>&gt; Initializing Level 3 Rules Judge...</div>
                <div style={{ color: '#22d3ee' }}>&gt; Reading Oracle Text for "{resolvingCard.name}"...</div>
                <div style={{ color: '#a78bfa' }}>&gt; Assessing battlefield state & targets...</div>
                <div className="blink-text" style={{ color: '#c084fc' }}>&gt; Officiating dynamic card resolution...</div>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
    </HoverPreviewContext>
  );
}
