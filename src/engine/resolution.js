import { sylvanLibraryShape } from './sylvanLibraryShape';
import { rememberRules } from './rememberedReads';
import { resolveRipple } from './ripple';
import { resolveAuraSwap } from './auraSwap';
import { eventFactsOf, eventAmountOf, readsEventAmount } from './eventAmount';
import {counterStorageShape} from './counterStorageShape';
import {resolveCounterStorage} from './counterStorageResolution';
import {resolveCounterMovement} from './counterMovement';
import {counterMovementShape} from './counterMovementShape';
import {millSelectionShape} from './millSelectionShape';
import {resolveMillSelection} from './millSelectionResolution';
import {anthemEmblemShape,addAnthemEmblem} from './anthemEmblem';
import { soleDiscover, discoverAmount, beginDiscoverResolution, discoverOnceSpent, spendDiscoverOnce, largerDiscoverWaits, discoverMayRequest } from './discover';
import { nthResolutionStamp, applyNthResolutionStamp, nthResolutionAbility, nthResolutionLine, carryNthResolutionStamp, countedOutsideRungs } from './nthResolution';
import { resolvePunisher, punisherDeferred } from './punisher';
import { sacrificeEachShape, resolveSacrificeEach } from './sacrificeEach';
import { resolveZonePut, zonePutPool } from './zonePut';
import { conditionHolds, conditionBranchAbility } from './conditionBranches';
import {consultationForItem,resolveConsultation} from './consultationResolution';
import {extraVillainousChoices,resolveRepeatedVillainous} from './villainousRepeat';
import {targetedCopyShape} from './targetedCopyShape';
import {combatPoisonShape,playerCountersOf} from './playerCounters';
import {energyGainedFor} from './energyBonus';
import {selectionShapeForItem,resolveLibrarySelection} from './librarySelectionResolution';
// EDHREC cluster 66 — the card-selection spells (Valakut Awakening's hand choice, Gitaxian Probe's look).
import {handBottomDrawForItem,resolveHandBottomDraw,lookHandRequest,finishLookHand} from './cardSelectionResolution';
// EDHREC cluster 67 — Chain of Vapor's chain (engine/copyRiders.js).
import {chainForItem,resolveChainCopySpell} from './copyRiders';
import {randomDiscardShape} from './randomDiscardShape';
import {resolveRandomDiscard} from './randomDiscardResolution';
import {splitLandSearchShape} from './splitLandSearchShape';
import {resolveSplitLandSearch} from './splitLandSearchResolution';
import {landReturnShape} from './landReturnShape';
import {resolveLandReturn} from './landReturnResolution';
import {canChooseDraw} from './drawLimits';
import {powerTriggerShape} from './powerTriggerShape';
import {resolvePowerTrigger} from './powerTriggerResolution';
import {counterChoiceShape} from './counterChoiceShape';
import {resolveCounterChoice} from './counterChoiceResolution';
import {selfTapDamage,selfTapAbility,selfManaTapAbility,observedTapType,manaTapWatcher,emblemTapType,attachedTapType,attachedManaTapType} from './tappedTriggerShape';
import {drawAfterShape} from './drawAfterShape';
import {resolveDrawAfter} from './drawAfterResolution';
import {resolveDrawThenPut} from './drawThenPut';
import { findCastShape } from './freeCastShape';
import { resolveAttachMove, attachMoveShape } from './attachMoves';
import { resolveFindCast } from './freeCastResolution';
import {counterGrowthAbility} from './counterGrowthShape';
import {resolveCounterGrowth} from './counterGrowthResolution';
import { soleBeholdGate, beholdGateRequest, aiBeholdGatePick, qualityArticleLabel, beholdCandidateZone, beholdCandidates } from './behold';
import {resolveGraveyardPile} from './graveyardPileResolution';
import { protectionColorOptions } from './protectionColor';
import { cardColors } from './colors';
import {sameDrawnCard} from './drawReveals';
import {resolveSharedExile} from './sharedExileResolution';
import {frenzyShape} from './frenzyShape';
import {resolveFrenzy} from './frenzyResolution';
import {borrowedArtifactSpec} from './borrowedAbilities';
import {resolveBorrowedAbilities} from './borrowedAbilityResolution';
import {targetRedirectionShape} from './targetRedirectionSpec';
import {resolveTargetRedirection} from './targetRedirection';
import { resolveChangeTarget,changeTargetForItem,resolveTriggerChangeTarget } from './changeTarget';
import { soleChangeTarget } from './changeTargetSpec';
import { spellExchangeShape, resolveSpellExchange } from './spellExchange';
import { soleTrickery, trickeryAmount, beginTrickery } from './trickery';
import { soleBeseech } from './beseechShape';
import { beseechRequest, beseechPolicyPick, finishBeseech } from './beseech';
import { peekTopShape, resolvePeekTop } from './peekTop';
import { bestBlinkTarget, chooseBlinkTarget } from './blinkChoice';
import { soleTimeWipe } from './timeWipeShape';
import { timeWipeRequest, timeWipeKeeper, finishTimeWipe } from './timeWipe';
import {cycleCounterShape} from './cycleCounterShape';
import {resolveCycleCounters} from './cycleCounterResolution';
import { resolveCounterUnlessPay, soleCounterUnlessPay } from './counterTax';
import { soleRevealPiles,soleRollTokensPass,soleMillReanimate,soleTemptingOffer,soleVoidPlay } from './abilities';
import {resolveMillReanimate} from './millReanimate';
import {sacrificeGateOf,resolveSacrificeGate} from './sacrificeGate';
import { resolveAmountGate } from './amountGate';
import { resolveNumberThenDraw } from './numberThenDraw';
import {reflexivePaysOff} from './reflexive';
import {reflexivePaymentShape,resolveReflexivePayment} from './reflexivePayment';
import {resolveTemptingOffer} from './temptingOffer';
import {graveyardReturnMove,graveyardReturnShape,resolveGraveyardReturn} from './graveyardReturns';
import {graveyardXShape,resolveGraveyardX} from './graveyardXReturn';
import {resolveGraveyardExileGate} from './graveyardExileGate';
import {resolveRevealedHand} from './revealedHand';
import {revealedHandShape} from './revealedHandShape';
import {resolveScry} from './scryResolution';
import {millDamageChoiceShape} from './punisherShape';
import {resolveMillDamageChoice} from './punisherResolution';
import {resolveTapAttack} from './tapAttackResolution';
import {sharedDrawShape,sharedDrawTargetSpec} from './sharedDrawShape';
import {discardDrawShape,resolveDiscardDraw} from './discardDraw';
import {apnapSort} from './seats';
import { aimSeats, aimedPolarity, POLARITY } from './polarity';
import {milledIdsBetween,pickerPool,pickerMove} from './millPicks';
import {resolveUndying} from './undying';
import {resolveEarthbendReturn} from './earthbendReturn';
import {resolveBlitzDraw} from './blitz';
import {resolveSoulbond} from './soulbond';
import {graveyardVariableCandidates} from './graveyardVariable';
import {effectiveTypeLine,twinningExtraCopies} from './replacements';
import {defenderOf} from './attackers';
import {hauntedOneMutations} from './tappedTriggers';
import {resolveLookChooseGraveyard} from './lookChooseGraveyard';
import {resolveManifestDread} from './manifest';
import {beginMadnessCast} from './madness';
import {returnsByBuyback} from './buyback';
import {resolveSacrificeRoll} from './sacrificeRoll';
import { stagedRollTable, resolveRollTable, resolveDeathLoss } from './rollTable';
import { combatHitPrepareMutations } from './delayedDepartures';
import {resolveArchivedSacrifice,resolveArchiveReturn} from './archiveResolution';
import {resolveGraveyardCollection} from './graveyardCollection';
import {resolveExploit} from './exploit';
import {resolveOpponentSequence} from './opponentSequence';
import {resolveRevealEntry} from './revealEntry';
import {completeLibraryEntry, shouldDeferLibraryEntry, finishSearchSpell} from './libraryEntry';
import {policySearchPicks, policySearchMutation, searchPlacementOf} from './searchPolicy';
import { resolveRevealPickDiscard } from './handPick';
import {auraEntryPlan} from './auraEntry';
import {resolveImprint} from './imprintResolution';
import {linkedControlShape} from './linkedControl';
import {loyaltyChoiceShape,resolveLoyaltyChoice} from './loyaltyChoices';
import {addArtifactReturnEmblem} from './artifactEmblem';
import {resolveCopyInstruction,resolveTargetedStackCopy} from './copyTriggerResolution';
import {copyTargetSlots} from './copyTargets';
import {resolveTemptingOfferEffects} from './temptingOffers';
import {damagedPlayerWipeTargets} from './combatHistory';
import {groupedSpellTargets, groupedTargetSpecs, groupedTargetLegal} from './groupedTargets';
import { spellSlots, slotMutations, toHand } from './spellSlots';
import { aimWithX } from './spellAim';
import { paidCostX } from './abilityCosts';
import {conditionalRemovalTarget,playerTokenTarget,playerTokenRider,sameNameTargetSpec,triggeredFlatDamageTargetSpec,triggeredWalkerDamageSpec,walkerDamageTargetSpec} from './zoneTargets';
import { aimAfterSpell, playerMillTargetSpec, playerBoardPumpSpec, entryDamageTargetSpec, fixedAbilityTargets, announcedTriggerSpec, shareCreatureType } from './zoneTargets';
import {dividedDamageShape,dividedCountersShape,validDamageDivision} from './damageDivision';
import { resolvePurification } from './purification';
import { resolveSacrificeOrDamage } from './sacrificeOrDamage';
import { resolveCreatureDig } from './creatureDig';
import { resolveRevealPiles } from './revealPiles';
import { resolvePermanentPiles } from './permanentPiles';
import { permanentPilesShape, returnShuffleShape } from './permanentPilesShape';
import { resolveReturnShuffle } from './returnShuffle';
import { soleGraveyardGift } from './graveyardGiftShape';
import { resolveGraveyardGift } from './graveyardGift';
import { resolveOpponentImpulseChoice } from './impulseChoice';
import { resolveTectonicGiant } from './tectonicGiant';
import { resolveWard } from './ward';
import { resolveDelayedDraw } from './delayedDraw';
import {resolveUpkeepPayment} from './upkeepPayments';
import {kinshipShape,resolveKinship} from './kinship';
import {energyPaymentAbilityOf,resolveEnergyPayment} from './energyPayment';
import { allocateMana, automaticManaAllocation } from './manaAllocation';
import { payManaPool, applyManaTapPlan } from './manaPool';
import { graveyardSpellShape, graveyardCopyShape, graveyardTargetSpec, graveyardExileRiderShape, spellOrPermanentBounceSpec, zoneTargetCandidates, zoneTargetLegal, linkedExileKey, announcedGraveCard, announcedSeat } from './zoneTargets';
import { solePutFromHandShape, drawThenPutShape, drawThenPutOneShape } from './abilities';
import { putCandidates, putRidersOf, aiPutPick, handPutWalkShape } from './handPuts';
import { resolveHandPutWalk } from './handPutWalk';
import { resolveSplitSearch } from './splitSearch';
import { searchMustFind } from './mustChoose';
import { staticConditionHolds } from './staticConditions';
import { searchLimitOf, searchableCards, searchLimitLine, searchAgentOf, agentSearchSpec, agentPermission, agentExileLine, agentDeclineLine } from './searchHosers';
import { xUnpreventable } from './uncounterableShape';
import { soleOpponentReanimate } from './opponentReanimationShape';
import { resolveOpponentReanimate } from './opponentReanimation';
import { tokenCopySpec, addTypesToLine, graveyardTokenCopySpec } from './tokens';
import { resolveMyriad } from './myriad';
import { resolveEnlist } from './enlist';
import { resolveChampion } from './champion';
import {graveyardTokenCopyShape,encoreTokenRecipes} from './graveyardTokenCopy';
import { resolveHandRenewal } from './handRenewal';
import { resolveDefenderExile } from './defenderExile';
import { resolveEvidenceGate } from './evidenceGate';
import { soleEvidenceGate } from './evidence';
import { resolveSurvivorWipe } from './survivorWipe';
import { resolveConnive } from './connive';
import { counterTargetSpec } from './counterTargets';
import { isProvokeAbility, resolveProvoke } from './provoke';
// Stack resolution engine (pure part). The component layer calls
// resolveScriptedItem for the top stack item:
//
//   { handled: false }                → not scripted; caller routes to the
//                                       LLM enactor (async) or its fallback
//   { handled: true, requests: [...] }→ a UI interaction is needed first
//                                       (search modal / brainstorm); nothing
//                                       was mutated — service the request,
//                                       then complete via the existing modal
//                                       completion handlers
//   { handled: true, state }          → fully resolved: item popped, effect
//                                       mutations applied, spell placed
//                                       (graveyard/battlefield fallback)

import { restoreCastFace, isAdventureSpell, isOmenSpell } from './castFaces';
import { flagSpellDamage } from './dieExile';
import { applyMutations, applyTapPlanSacrifices, continueEntryInstructions, enterBattlefield, isPermanentCard } from './mutations';
import { resolveDrawReturn } from './sylvanLibrary';
import { resolveSharedSacrifice } from './sharedSacrifice';
import { sharedSacrificeShape } from './sharedSacrificeShape';
import {commanderHandShape} from './commanderHandShape';
import {resolveCommanderToHand} from './commanderHandResolution';
import {resolveDepartureReturn} from './departureReturnResolution';
import { canTransform } from './transform';
import {triggeredLibraryOrder} from './libraryOrderShape';
import {resolveLibraryOrder} from './libraryOrderResolution';
import {entryAttachmentShape} from './entryAttachmentShape';
import {resolveEntryAttachment} from './entryAttachmentResolution';
import {graveyardArrivalEffect} from './graveyardTriggerShape';
import {resolveGraveyardTrigger} from './graveyardTriggerResolution';
import {resolveSelfArrival} from './graveyardReplacement';
import {resolveVoidPlay} from './voidPlay';
import {upkeepSacrificeShape} from './sacrificeUpkeepShape';
import {resolveUpkeepSacrifice} from './sacrificeUpkeep';
import {searchThenLifeShape,resolveSearchThenLife} from './searchThenLife';
import {isUnearthAbility} from './unearthShape';
import {resolveUnearth} from './unearthResolution';
import {annihilatorCount} from './annihilator';
import {resolveAnnihilator} from './annihilatorResolution';
import {resolveSacrificeReturn} from './sacrificeReturnResolution';
import { rankForAi } from './cardPick';
import { spellManaValue } from './delayedMana';
import { beginCascadeResolution, beginLookCastResolution, beginExiledResolutionCast, beginHandResolutionCast, beginGraveyardResolutionCast, finishResolutionCast, beginCastTopOrBurn, beginDrawnResolutionCast } from './resolutionCast';
import { resolutionCastCandidates } from './resolutionCastPermission';
import { awakenLandNow } from './awaken';
import { mutateCountOf } from './mutate';
import { hiddenAwayCard, hideawayLog, hiddenCardsOf } from './hideaway';
import { soleAttachMoveSpell, counterThenDread, handResolutionCastShape, soleOpponentNonlandCast, soleSacrificeGain, stackedEffectRequired, optionalLootShape, soleConnive, keepSacrificeRiderShape, isEdictRider, edictThenReturnShape, carriedReturn, payGateAim, subjectBackReference } from './abilities';
import { giftMutations } from './gift';
import { fixedTargetLegal } from './fixedTargets';
import { exiledByStamp, exilingObjectPresent, cardsExiledBy } from './linkedExile';
import { resolvePerOpponentGraveyard } from './perOpponentGraveyard';
import { resolveChosenSourceShield } from './chosenSourceShield';
import { soleChosenSourceShield, anyTargetShieldSpec, soleEachOpponentTapGoad } from './abilities';
import {
  resolveSpliceItem, resumePendingSplice, registerSpliceRuntime,
  spliceColorChoiceRequest, resolveEachOpponentTapGoad
} from './splice';
import { registerSpliceAdvancer } from './resumers';
import { exileHandMutations } from './emerge';
import { modalRecordLegal } from './modalTargets';
import { fixedSpellTargetSpec, compileAbilities, sharedTypeGrantSpec } from './abilities';
import { endBestow } from './bestow';
import { resolveSacrificeGain } from './sacrificeGain';
import { reboundsOnResolution, reboundCard } from './rebound';
import { printedCipher } from './cipher';
import { hasEpic } from './epic';
import { paradigmCard } from './paradigm';
import { resolveHauntExile } from './haunt';
import { resolveRecover } from './recover';
import { resolveEpicTrigger, resolveUndyingFlames } from './epic';
import {suspendedCard,suspended} from './suspend';
import {resolveSuspendRemoval} from './suspendResolution';
import {observeGraveyardArrivals} from './graveyardArrivals';
import { mintsToken, soleCreatureTypePump, soleChooseTypeEffect } from './abilities';
import { creatureTypePumpOptions, creatureTypeEffectOptions, creatureTypeDrawLoseOptions, creatureTypeNames } from './creatureTypeEffects';
import { grantsArtifactTypeWithCounters } from './statics';
import { applyAiAction } from './aiExecutor';
import { generateDummyActions } from '../services/dummyAi';
import { noteUnresolved } from './unreadNotices';
import { validateAiAction } from '../services/aiValidation';
import { viewFor, fromView, swapLogLine } from './mirror';
import { matchEffect, getEffectTargetSpec, targetedReanimateSpell, reanimateCandidates } from './effects';
import {
  toMutations, evaluateCondition, resolveXAmount, enchantedAttackReward, soleAmountGate, soleTargetPlayersEach, spellTargetPlayersEach, soleNumberThenDraw, modeNumberThenDraw, compiledSpellEffects, spellHasNoResolutionEffects, soleSearchSpec, searchFollowUp, searchRiderMayIdle, matchesSearchFilter, modeSearchSpec, distributeCountersShape, graveyardVariableSpec,
  soleModalClause, modalChoiceRange, modalMutations, modalTargetSpecs, modeSlotSpec, sequencedModeMutations, modalBudgetLegal,
  overloadEffects, soleReorderSpec, soleChosenColorProtection, chosenColorProtectionWithRiders, soleMassChosenColorProtection, soleHandRenewal,
  soleChoiceAtom, choiceOptionMutations, triggerTargetSpec, solePayGateShape, unservedGate, soleMayGateShape, soleSacrificeUnlessPay, soleMillThenPick,
  soleKeepSacrifice, ownSacrificeThenDrawShape, castBranchEdict, edictAfterEffectsShape, edictThenDiscardShape, edictThenTokenShape, survivorWipeShape, decisionServedTrigger, soleHandPeekPick, solePunisher, hellcarverShape, soleDefenderExile,
  soleChooseDestroy, soleDestroyPerPlayer, soleSearchSplit,
  solePutLandShape, soleLandRepeat, soleVillainous,
  soleGraveyardGate, soleTapGate, soleGraveyardReturn, parseEffectAtoms, soleGyToHandLesser, soleImpulseExile, soleExileTop, soleSelfImpulse, spellSelfImpulse, soleHostDeathImpulse, soleDamagedPlayerImpulse, soleAttackerImpulse,
  soleLookPick, diceTable, diceRowFor, modalAbilityClause, modalAbilityTargetSpecs, modeRungAbility,
  soleAnyTargetDamage, offeredWalkerDamage, soleTargetPlayerDrawLose, drawLoseAmountsFor, soleSplitSearch, soleGraveyardCastWindow, soleFightPumpAbility, predationShape, countXPermanents, sacrificePool, sacrificeCountFor,
  soleAnyColorMana, preferredManaColor, MAY_GATE_PICKER_KINDS, splitAtCondition, leadingAnyColorMana, punisherShape, zonePutShape,
  soleTapXPump, soleDamageScryX,
  // 0.7.19 — the impulse-exile cluster's shapes. Every one of them is the SAME
  // answer `decisionServedTrigger` / `decisionServedActivated` and
  // coverage-report read, so a rung here and the report there cannot drift.
  soleEachImpulse, soleOpponentImpulse, soleThief, soleLinkedImpulse,
  soleStealMilled, soleOpponentLookSteal, soleDamagedLookSteal, soleChaosDig, soleApexShape,
  decisionServedActivated,
  // 0.7.19 — the INLINE dice shapes, beside diceTable rather than in front of
  // it: the table is asked first and only a card with none reaches these.
  soleInlineDiceShape, soleRollTwoChoose, soleBecomeCopyFromGraveyard, rolledPayoffAtoms, reflexivePayoffAbility,
  // 0.8.4 S16 — the copy-a-spell shapes and the spell spec the retarget ask
  // is validated against.
  spreeInSteps, soleCopySpell, soleCopyThatSpell, compiledSpellTargetSpec, soleTemptingOfferEffects, solePoll, soleExchangeReturn,
  // EDHREC cluster 66 — Gitaxian Probe's look (engine/cardSelectionShape.js).
  lookHandSpellShape, soleRevealPickDiscard,
  // 0.8.5 S19 — an ability naming two targets with different specs (Oko's −5).
  sequencedTargetSpecs } from './abilities';
import { solveManaPayment, parseManaCost, MANA_COLORS, formatManaCost, normalizeCounters } from '../services/rules';
// EDHREC cluster 557 — a gate's waterbend.
import { withWaterbend } from './waterbend';
import { audienceFor } from './decisions';
import { matchTriggeredAbilities, matchTriggeredAbilities as heardAbilities, compiledTriggerMutations, interveningConditionHolds, leadingIfHolds, triggerEventsOf, stampOncePerTurn, onceNotDone } from './abilityTriggers';
// EDHREC — the fight family and the target-power sweep (engine/fight.js).
import { soleFight, fightSpellShape, targetPowerSweepShape, soleImprintFromHand, soleImprintCopyCast, spellDivisionShape, spellDivisionAmount, sequencedSpellTargetSpecs } from './abilities';
import { resolveFightAbility, resolveFightSpell, resolveTargetPowerSweep, resolvePredation } from './fight';
import { selfImpulseMutation } from './selfImpulse';
// EDHREC — imprint from hand (Chrome Mox, Isochron Scepter; engine/imprintHand.js).
import { resolveImprintFromHand, beginImprintCopyCast } from './imprintHand';
// EDHREC — the reanimation Auras (Animate Dead, Necromancy; engine/reanimationAura.js).
import { resolveGraveyardAuraSpell, resolveGraveyardAuraReturn, graveyardCardOf } from './reanimationAura';
import { soleGraveyardAuraReturn } from './abilities';
import { emitEvent, EVENT_CATALOG, orderSimultaneousTriggers, stackReflexiveAbility } from './events';
import { linksExile } from './borrowedActivations';
import { numberWipeShape, resolveNumberWipe } from './numberChoice';
import { adNauseamShape, resolveAdNauseam } from './adNauseam';
import { resolveEachPlayerCounters } from './eachPlayerCounters';
import { resolveTypeBidding } from './typeBidding';
import { resolvePoll } from './polls';
import { resolveCardOrDoor } from './cardOrDoor';
import { soleCardOrDoor } from './rooms';
import { resolveDistinctReturn } from './distinctReturn';
import { resolveGraveyardShuffle, graveyardShuffleSpec } from './graveyardShuffle';
import { landSacrificeChoice } from './landSacrificeSearch';
import { resolveExchangeReturn } from './exchangeReturn';
import { resolveTapOrSacrifice } from './tapOrSacrifice';
import { resolveTapGate } from './tapGate';
import { keywordChoiceShape, keywordChoiceRecipients, policyKeyword, keywordGrantMutations } from './keywordChoice';
import {orderNewControllerTriggers} from './triggerOrder';
import { shuffle,generateInstanceId } from '../services/gameEngine';
// 0.7.19 — EVERY roll site in this file goes through performRoll, the table
// path included: that is where the dice replacements live (Barbarian Class
// level 1), and a rung that honoured "if you would roll one or more dice" for
// the inline shapes and not for Component Pouch would be claiming a clause it
// only half executes. `rollDice` is no longer imported here for the same
// reason — one roll function, one place replacements apply.
import { performRoll, rollLogLines } from './dice';
import { attachAuraOnResolve, isAura, enchantScope, canEnchant, enchantAudience } from './auras';
import { canTarget, wardCost } from './targeting';
// 0.8.5 S19 — the sequenced (two-spec) target session's one legality question
// and the AI's policy for it.
import { sequencedTargetLegal, aiSequencedTargets } from './sequencedTargets';
import { legalPlayerTargets } from './playerProtection';
// 0.3.2 T2 / CR 400.3. A cast spell's controller IS its owner today — you
// cannot yet cast another player's card — but routing through ownerOf keeps
// this correct when 0.4.0 adds cast-from-exile and cast-from-opponent's-deck.
import { ownerOf } from './ownership';
// Wave-1 1E — the seat vocabulary. Every zone key here is `zoneKey(seat, …)`,
// every "is this the human?" fork is `seatIsHuman(state, controller)` (the
// human is always `player`, but a `player` seat an AI plays takes the policy
// arm — PROJECT_STATE §2aj rule 1), every AI arm reads the CONTROLLER's zones
// rather than `ai*`, and every log label is `labelFor(seat)` (`'AI'` for
// `ai`, so the two-seat log is byte-identical). The opponent expressions
// marked `// 3E` and `// 4B` are the one-opponent collapse kept ON PURPOSE
// until those steps replace them with a set, a choice, or the defender.
import {
  seatsOf, liveSeats, isEliminated, seatIsHuman, seatIsAi, zoneKey, allOf, findPermanent, seatOfPermanent,
  labelFor, asSeat, isSeatId, opponentsOf, apnapOrder, defaultDefender, seatPersonaId, staleAnswerReason
} from './seats';
import { computeStatics, effectiveStats, countMatching, evaluateCount } from './statics';
import { windowExpiry, turnOrdinal,endStepKeyOf } from './phases';
// Wave-3 3E — "the opponent" is a SET (`opponentsOf`), a CHOICE (`chooseOpponent`
// for an AI controller, a `choosePlayer` request parked in `pendingPlayerChoice`
// for the human) or the DEFENDER (the combat payload's `defender`, else
// `audiencesFor`'s attacked-seat rule) — plan §9.3, §0.4 R2/R10/R14/M14/M16.
// Every rung below that used to collapse "the opponent" to the one other seat
// now asks or decides per seat; at two seats every answer is the one opponent
// and every string is today's — the new strings are gated on `inPod`.
import { chooseOpponent } from './threat';
import { registerResumer } from './resumers';
// Wave-4 4B — the collecting multi-audience walk (§9.4): `askEachSeat` sorts
// the audience through `apnapSort` itself, asks each seat, collects the
// answers and applies NOTHING until the walk completes; `ask` is how a
// `decide` parks on the seat it cannot answer for; `hasContinuation` is how
// the rung tells a parked POD walk (which it parks itself, with the item
// popped) from the single-audience two-player request the table still parks.
import { askEachSeat, ask, hasContinuation, hasOpenRequest, resumeRequest } from './requests';
import { askAboutCommanders, commanderHomeRequest, withCommanderAnswer } from './commanderHome';
import { audiencesFor } from './decisions';
import { getOpponent } from '../services/opponents';

/**
 * 0.6.2 G1 — one builder for the self-impulse stamp, shared by the spell rung
 * and the trigger rung. Two call sites emitting the same mutation by hand is
 * how the two halves of a shape drift apart (the E12b review's finding), and
 * the expiry in particular is the part nobody would notice going wrong.
 */
// EDHREC cluster 135 — the builder moved to engine/selfImpulse.js (a leaf), so
// the modal spell adapter in abilities.js can emit it too.

/**
 * 0.6.2 G2 — resolve a look-pick for a side with no picker.
 *
 * Deterministic and stated plainly, like resolveAiSearch above it: take the
 * legal card with the highest mana value, except among lands, where a name not
 * already on the battlefield beats a duplicate. Not clever; never illegal.
 *
 * The leftovers go to the BOTTOM in a random order — the printed wording, and
 * load-bearing. A deterministic bottom is a stacked deck the opponent could
 * read off later, and shuffling the whole library instead (what the tutor rung
 * does) would destroy any order a scry had just set up.
 */
// EDHREC cluster 315 — the stamp on a card a search exiles for its searcher
// to play while it stays exiled (Praetor's Grasp). EDHREC cluster 543 — or to
// cast this turn without paying its mana cost (Ugin, Eye of the Storms' −11).
const searchExilePermission = (state, spec, seat, sourceName) => spec.freeThisTurn
  ? { by: seat, free: true, includeLands: false, sourceName, expiresAfterTurn: windowExpiry(state, seat, 'endOfTurn') }
  : { by: seat, free: false, includeLands: true, sourceName };
// The human's search request, shared by the search rung and (EDHREC cluster
// 135) a modal spell's search mode, whose later modes ride afterSearchEffects.
const humanSearchRequest = ({ spec, seat, controller, sourceName, ctx, state, preMutations, afterSearchEffects, libraryOwner = null, sourceId = null }) => ({
  type: 'search',
  who: 'player',
  sourceCardName: sourceName,
  cardFilter: spec.filter,
  // EDHREC cluster 315 — another player's library (Bribery), and a find
  // exiled face down that its searcher may play (Praetor's Grasp).
  ...(libraryOwner && libraryOwner !== seat ? { libraryOwner } : {}),
  ...(spec.destination === 'exile' ? { faceDownExile: !!spec.faceDown, ...(spec.faceDown ? { hideawayOf: sourceId } : {}),
    ...(spec.agent ? { grantPermission: agentPermission(spec.agent), searchedBy: libraryOwner || seat }
      : spec.exilePlay ? { grantPermission: searchExilePermission(state, spec, seat, sourceName) } : {}) } : {}),
  afterSearchEffects,
  spellController:controller,exileOnResolve:ctx.exileOnResolve,rebound:ctx.rebound,
  targetCardId:ctx.targetCardId,targetEnteredAt:ctx.targetEnteredAt,
  // 0.4.2 Y3 — a tutor's life rider ("You lose 2 life") rides the
  // same field fetch lands already use, so no second mechanism.
  lifeCost: spec.lifeCost || 0,
  // 0.4.3 Z1 — applied by the component layer as it pops the stack,
  // because the request has to be answered against a board where
  // the removal has already happened.
  preMutations,
  optional: !!spec.optional,
  ...(searchMustFind(spec) ? { mustFind: true } : {}),
  reveal: !!spec.reveal,
  // EDHREC cluster 107 — the searcher's graveyard is offered beside the library.
  ...((spec.zones || []).includes('graveyard') ? { alsoGraveyard: true } : {}),
  slotConfig: [{
    id: spec.destination,
    label: spec.agent ? `Exile ("${spec.agent.name}": you may play it)`
      : spec.landDestination ? `${SEARCH_SLOT_LABELS[spec.destination] || 'Chosen'} (a land onto the battlefield${spec.landTapped ? ' tapped' : ''})` : SEARCH_SLOT_LABELS[spec.destination] || 'Chosen',
    // EDHREC cluster 314 — Archdruid's Charm: a land find is moved to the
    // battlefield as the search completes (searchPolicy.js routeLandFinds).
    ...(spec.landDestination ? { landTo: spec.landDestination } : {}),
    // The slot's size: "any number" is every legal card in the library
    // (at least one slot, so an empty search still opens honestly).
    count: spec.amount === 'any'
      ? Math.max(1, (state[zoneKey(libraryOwner || seat, 'Library')] || []).filter(c => matchesSearchFilter(c, spec.filter, computeStatics(state))).length)
      : (spec.amount || 1),
    tapped: spec.tapped,
    // EDHREC cluster 140 — Neoform's "with an additional +1/+1 counter on it".
    ...(spec.entryCounters ? { entryCounters: spec.entryCounters } : {})
  }]
});

// EDHREC cluster 135 — the abilities a trigger item resolves: a collapsed
// modal mode (its `modeSlice`) is the item's own ability; any other trigger
// is matched against its printed text again, as it always was.
const triggerAbilitiesFor = (card, item, ctxForMatch) => {
  if (card.ability?.modeSlice) return [card.ability];
  // EDHREC cluster 354 — a GRANTED prowess or mobilize (grantedKeywordTriggers.js)
  // is not printed on the card: the stamped ability is the one to resolve.
  if (card.ability?.grantedKeyword) return [card.ability];
  // EDHREC cluster 555 — nor is a dungeon's room ability (engine/venture.js): no event names it.
  if (card.dungeonRoom && card.ability) return [card.ability];
  // EDHREC cluster 561 — linked haunt dies trigger carries its own compiled ability.
  if (card.ability?.hauntedDies && card.ability) return [card.ability];
  // Nor does an event name a reflexive ability (CR 603.12): it is on its item.
  if (card.ability?.reflexive) return [card.ability];
  // What the event carried is asked again only where nothing matches without it
  // ("your second card each turn", On the Trail).
  const { eventType, payload } = item.triggerContext, bare = matchTriggeredAbilities(card.originalCard, eventType, ctxForMatch);
  const matched = bare.length || !payload || ctxForMatch.payload ? bare : matchTriggeredAbilities(card.originalCard, eventType, { ...ctxForMatch, payload });
  // EDHREC cluster 179 — a wrapper stamped with ONE of several abilities the
  // event matched resolves that one: Uro's "sacrifice it unless it escaped"
  // was resolved as its other entry trigger's draw and land.
  return ownOf(card, matched);
};
const ownOf = (card, matched) => {
  const own = card?.isTrigger && card.ability && matched.length > 1 ? matched.filter(a => a === card.ability || (a.raw && a.raw === card.ability.raw)) : [];
  return own.length ? own : matched;
};

const resolveLookPick = (state, shape, side, sourceName) => {
  const Z = { lib: zoneKey(side, 'Library'), hand: zoneKey(side, 'Hand'), field: zoneKey(side, 'Battlefield'), label: labelFor(side) };
  // 0.7.19 — WHOSE library is looked at. Absent (`libraryOwner` undefined) means
  // the controller's own, which is every request written before this release —
  // so Harald, Elvish Rejuvenator, Belisarius Cawl and hideaway all take the
  // identical path they took at 0.7.18. Gonti, Lord of Luxury is the first
  // shape that looks at somebody else's.
  // Wave-1 1E — any seat's library: the owner is a seat id, never a side.
  const owner = asSeat(shape.libraryOwner, side);
  const L = { lib: zoneKey(owner, 'Library'), exile: zoneKey(owner, 'Exile'), label: labelFor(owner) };
  const library = [...(state[L.lib] || [])];
  const looked = library.slice(0, shape.amount);
  const rest = library.slice(looked.length);
  const logs = [...state.logHistory,
    `${Z.label} looks at the top ${looked.length} card(s) of ${owner === side ? 'their' : `${L.label}'s`} library ("${sourceName}").`];

  const isLand = (c) => String(c.typeLine || '').toLowerCase().includes('land');
  const legal = looked.filter(c => matchesSearchFilter(c, shape.filter,computeStatics(state)) &&
    (shape.to !== 'battlefield' || !isAura(c) || auraEntryPlan(state, c, side).status !== 'blocked'));
  let pick = null;
  if (legal.length > 0) {
    if (legal.every(isLand)) {
      const onField = new Set((state[Z.field] || []).filter(isLand).map(c => c.name));
      pick = legal.find(c => !onField.has(c.name)) || legal[0];
    } else {
      pick = [...legal].sort((a, b) => (b.cmc || 0) - (a.cmc || 0))[0];
    }
  }

  // EDHREC cluster 532 — "then put the rest into their graveyard" (Thief of
  // Sanity): the cards not taken go to the library owner's graveyard, as a
  // move every graveyard watcher sees, rather than to the bottom.
  const toGraveyard = shape.restTo === 'graveyard';
  const leftovers = toGraveyard ? looked.filter(c => c.instanceId !== pick?.instanceId) : shuffle(looked.filter(c => c.instanceId !== pick?.instanceId));
  const buryRest = from => toGraveyard && leftovers.length
    ? applyMutations(from, leftovers.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard' })), side, {}) : from;
  if (pick && shape.to === 'battlefield' && shouldDeferLibraryEntry(pick)) {
    return completeLibraryEntry({...state, logHistory: logs}, {
      controller: side, assignments: {battlefield: [pick]}, newLibrary: leftovers,
      request: {mode: 'lookPick', libraryOwner: owner, lookedIds: looked.map(card => card.instanceId),
        sourceCardName: sourceName, slotConfig: [{id: 'battlefield', tapped: !!shape.tapped}]}
    });
  }
  // The leftovers go back to the bottom of the library they came from, which is
  // not always the controller's — reading `Z` here would have moved the
  // opponent's cards into the caster's deck.
  let next = { ...state, [L.lib]: toGraveyard ? [...leftovers, ...rest] : [...rest, ...leftovers] };

  if (!pick) {
    logs.push(toGraveyard ? `${Z.label} finds nothing to take.` : `${Z.label} finds nothing to take; all ${looked.length} go to the bottom in a random order.`);
    return buryRest({ ...next, logHistory: logs });
  }

  if (shape.to === 'battlefield') {
    logs.push(`${Z.label} puts "${pick.name}" onto the battlefield${shape.tapped ? ' tapped' : ''}; the rest go to the bottom in a random order.`);
    // The `tapped` OVERRIDE, not a field on the card: enterBattlefield
    // recomputes tapped-ness for lands (evaluateLandEntry owns shock/check/
    // karoo), so a flag set on the object is discarded. "Onto the battlefield
    // tapped" is printed on the card and has to win.
    next = enterBattlefield({ ...next, logHistory: logs }, pick, side, {}, { tapped: !!shape.tapped });
    return next;
  }
  if (shape.to === 'exile') {
    // 0.7.7 W5 — hideaway. Exiled face UP (a declared limit: this engine has
    // no face-down representation), tagged with the permanent that hid it so
    // the payoff can find exactly this card. NO castPermission is stamped
    // here: the card becomes playable only when the payoff condition is met,
    // and a permission with no expiry would sit in the ghost hand forever.
    //
    // 0.7.19 — Gonti, Lord of Luxury is the one shape that DOES stamp here,
    // and it stamps because the card prints the permission in the same
    // sentence. Exile is OWNER-keyed (CR 400.3), so the card lands in the
    // library owner's pile while the stamp records who may cast it — routinely
    // two different people, which is exactly why `castableFromExile` scans both
    // piles rather than inferring one from the controller.
    const exKey = shape.grantPermission ? L.exile : zoneKey(side, 'Exile');
    // EDHREC cluster 239 — face down now (engine/hideaway.js): the log never
    // names the hidden card, and only its hider may look at it.
    // EDHREC cluster 532 — a pick exiled face down for its taker alone
    // (Thief of Sanity; the stamp's `faceDown`): never named.
    const concealed = !!shape.grantPermission?.faceDown;
    logs.push(concealed
      ? `${Z.label} exiles one of them face down and may cast it for as long as it remains exiled; the rest go ${toGraveyard ? `into ${L.label}'s graveyard` : 'to the bottom in a random order'}.`
      : shape.grantPermission
      ? `${Z.label} exiles "${pick.name}" from ${L.label}'s library and may cast it for as long as it remains exiled; the rest go to the bottom in a random order.`
      : hideawayLog(Z.label, sourceName));
    return buryRest({
      ...next,
      [exKey]: [...(next[exKey] || []), shape.grantPermission
        // A stamped pick carries NO `hideawayOf`: that tag is the hideaway
        // payoff's key, and a card wearing both would answer a
        // GRANT_HIDEAWAY_CAST it was never hidden by.
        ? { ...pick, ...(concealed ? { faceDown: true } : {}), castPermission: shape.grantPermission }
        : hiddenAwayCard(pick, shape.sourceId || null, side)],
      logHistory: logs
    });
  }
  if(shape.reveal)logs.push(`${Z.label} reveals "${pick.name}" from their library.`);
  // Looked at, not revealed: the table learns that a card was taken, not which.
  logs.push(`${Z.label} puts ${shape.reveal ? `"${pick.name}"` : 'a card'} into their hand; the rest go to the bottom in a random order.`);
  return { ...next, [Z.hand]: [...(next[Z.hand] || []), pick], logHistory: logs };
};

/**
 * 0.6.2 G4 — legal targets for one mode's spec, in the ZONE the spec names.
 *
 * "Target spell you don't control" is a stack object, not a permanent; the
 * spec carries which zone it means, and reading it is what stops a
 * spell-targeting mode from offering the whole battlefield.
 */
// The spell a counterspell cast in a resolution window would counter — the
// one its action names, else the topmost spell (the executor's pick) — is the
// caster's own, or there is none. `view` seats the caster at 'ai'.
const freeCounterMisses = (view, candidateId, planned) => {
  const card = resolutionCastCandidates(view).find(c => c.instanceId === candidateId);
  if (!card || !compiledSpellEffects(card).some(a => (a.effects || []).some(e => e.kind === 'counterSpell' || e.kind === 'counterUnlessPay'))) return false;
  const spells = (view.stack || []).filter(i => i.card && !i.card.isAbility && !i.card.isTrigger);
  const aimed = planned.targetCardId ? spells.find(i => i.instanceId === planned.targetCardId || i.card.instanceId === planned.targetCardId) : spells.at(-1);
  return !aimed || aimed.controller === 'ai';
};

export const resolveAutomaticCastChoice = (state, ctx = {}) => {
  let next = state;
  while (next.pendingResolutionCast) {
    const request = next.pendingResolutionCast;
    const view = viewFor(next, request.controller);
    let progressed = false;
    for (const candidateId of view.pendingResolutionCast.cardIds) {
      const planned = generateDummyActions(view, { resolutionCardId: candidateId }).actions
        .find(a => a.type === 'CAST_SPELL' && a.cardId === candidateId);
      if (!planned) continue;
      // EDHREC cluster 531 — a counterspell is cast for free only at an
      // opponent's spell: with no spell on the stack it has no target
      // (CR 601.2c), and the seat's own spell it lets resolve.
      if (freeCounterMisses(view, candidateId, planned)) continue;
      const checked = validateAiAction(view, planned);
      if (!checked.ok) continue;
      const applied = applyAiAction(view, checked.action, ctx).state, told = (view.logHistory || []).length;
      // The view's log calls the caster "AI": the table reads its own name. What
      // the request itself has to say (`findCast`) was written at the table.
      const said = Object.values(request.findCast || {});
      const logHistory = (applied.logHistory || []).map((line, i) => (i < told || said.includes(line) ? line : swapLogLine(line, request.controller, 'ai')));
      const cast = fromView({ ...applied, logHistory }, request.controller);
      if (!cast.pendingResolutionCast || cast.pendingResolutionCast.cardIds.length < request.cardIds.length) {
        next = cast; progressed = true; break;
      }
    }
    if (!progressed) return finishResolutionCast(next, null, ctx);
  }
  return next;
};

export const legalTargetsForSpec = (state, spec, source, controller) => {
  if (!spec) return [];
  if (['graveyard','players','damageTargets','spellOrPermanent'].includes(spec.zone)) return zoneTargetCandidates(state,spec,controller);
  if (spec.zone === 'stack' && spec.counterFilter) return zoneTargetCandidates(state,spec,controller);
  if (spec.zone === 'stack') {
    return (state.stack || [])
      .filter(entry => entry.card && !entry.card.isAbility && !entry.card.isTrigger)
      .filter(entry => (!spec.opponentOnly || entry.controller !== controller) &&
        (!spec.ownSideOnly || entry.controller === controller))
      .map(entry => entry.card);
  }
  // 0.7.0 P4 — `ownSideOnly` is the narrowing sibling of `opponentOnly`.
  // Without it "target creature you control" offered both battlefields, which
  // is the only place in the targeting vocabulary that WIDENED rather than
  // narrowed — and 0.5.0's rule is that an unread qualifier must never widen.
  // 3E — "an opponent's" is every LIVE opponent's field (the one other seat
  // at two players).
  const sides = spec.targetSeat ? [spec.targetSeat] : spec.opponentOnly ? opponentsOf(state, controller)
    : spec.ownSideOnly ? [controller]
    : seatsOf(state);
  // 0.6.3 H4 — with the statics map, so granted shroud/hexproof is a real
  // targeting restriction and not just a printed one.
  const statics = computeStatics(state);
  return sides.flatMap(side => (state[zoneKey(side, 'Battlefield')] || [])
    .filter(c => spec.legal(c, statics, state, controller, source) && canTarget(source, controller, c, side, statics)));
};

/**
 * CR 601.2b, 603.3c, 700.2a — the modes that can't be chosen, because a target
 * they need is not there (Ravenous Sailback with no artifact or enchantment
 * anywhere, Rakdos Charm with no artifact). Asked of permanents, graveyard
 * cards and spells (Fangkeeper's Familiar): "any target" is a player too.
 */
export const modesWithoutTarget = (state, modes, specs, source, controller) => modes.flatMap((m, i) => {
  if (/\bany target\b|\btarget (?:player|opponent)\b|\bup to\b/i.test(m.text)) return [];
  return (specs?.[i]?.slots || [specs?.[i]]).some(spec => spec && !spec.optional && spec.min !== 0 && spec.max !== 'X' &&
    (['battlefield', 'graveyard'].includes(spec.zone || 'battlefield') || spec.zone === 'stack' && spec.counterFilter) &&
    legalTargetsForSpec(state, spec, source, controller).length < (Number(spec.min) || 1)) ? [i] : [];
});

/**
 * EDHREC cluster 519 — an engine seat aims a modal ability's mode by the aim
 * policy (polarity.js): a gift at its own permanents only, harm at an
 * opponent's only (its own artifact is never destroyed for a mode it can
 * skip), anything else an opponent's first. Other zones take the first legal.
 */
const modeAim = (state, spec, effects, source, controller) => {
  const legal = legalTargetsForSpec(state, spec, source, controller);
  if ((spec.zone || 'battlefield') !== 'battlefield') return legal[0] || null;
  const polarity = aimedPolarity(effects);
  const seats = aimSeats(spec, effects, controller, state)
    .filter(seat => polarity === POLARITY.GIFT ? seat === controller : polarity !== POLARITY.HARM || seat !== controller);
  for (const seat of seats) {
    const pick = legal.find(c => seatOfPermanent(state, c.instanceId) === seat);
    if (pick) return pick;
  }
  return null;
};

/** Applies a modal ability's chosen modes; one place, both sides. */
// EDHREC cluster 289 — a modal trigger's modes see their event: "Untap that
// land" (Tiller Engine), "It gains double strike" (The Spear of Leonidas),
// "that player" of a combat-damage trigger.
const modalEventCtx = item => {
  const trigger = item?.triggerContext;
  if (!trigger) return {};
  const payload = trigger.payload || {};
  return { ...payload, subject: trigger.subject || null, subjectController: trigger.subjectController || null,
    damaged: payload.affectedPlayer ?? payload.defender ?? null };
};
const applyModalAbility = (state, modal, chosen, targetsByMode, original, controller, ctx, card, popStack, eventCtx = {}) => {
  const mutations = modalMutations(modal, chosen,
    { ...eventCtx, controller, sourceCard: original, state }, targetsByMode);
  const popped = popStack(state);
  const chosenText = chosen.map(i => modal.modes[i]?.text).filter(Boolean);
  return applyMutations(
    { ...popped, logHistory: [...popped.logHistory, `[Modal] "${original.name}": ${chosenText.join(' · ')}`] },
    mutations, controller, { ...ctx, resolvingCard: card });
};

// 0.7.19 — "ten mana of any one COLOR" (Apex of Power). Colourless is not a
// colour, so {C} is not an option; MANA_COLORS carries it for cost arithmetic
// and this list is the five the card actually offers.
const APEX_COLORS = MANA_COLORS.filter(c => c !== 'C');

registerResumer('apexMana',(request,ctx)=>({
  decide:()=>null,
  settle:(state,answers)=>{
    const {item,amount}=request.payload;
    const color=APEX_COLORS[answers.at(-1)?.answer];
    return applyMutations({...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId)},
      color?[{type:'ADD_MANA',controller:item.controller,mana:{[color]:amount}}]:[],item.controller,
      {...ctx,resolvingCard:item.card,exileOnResolve:item.exileOnResolve,rebound:reboundsOnResolution(item)});
  }
}));

/**
 * Wave-1 1E — prose that names a seat. The (player, ai) pair keeps its
 * two-seat phrasing so every existing log line and label is byte-identical;
 * any other seat reads by its stable log token (`AI2`), which `swapLogLine`
 * handles exactly as it handles `PLAYER`. Not a two-seat collapse: a third
 * seat gets its own name, never one of the two.
 */
const theSeat = (seat) => seat === 'player' ? 'the player' : seat === 'ai' ? 'the AI' : labelFor(seat);
const possessive = (seat) => `${theSeat(seat)}'s`;

// ── Wave-3 3E — the opponent as a set, a choice, or the defender ───────────

/**
 * More than one live opponent. EVERY new string this step adds — a
 * persona-labelled face, a `(policy)` suffix, a seat named in a pick label —
 * is gated on this, so a two-seat state (seated or seatless) reads today's
 * strings byte for byte (§0.4 M14).
 */
const inPod = (state, controller) => opponentsOf(state, controller).length > 1;

/**
 * A face's label in the human's chooser: the seat's persona SHORT when it has
 * one, else its log token. Only the chooser reads it — log lines keep the
 * stable tokens (`labelFor`), never a persona name (§0.3).
 */
const faceLabel = (state, seat) => {
  const personaId = seatPersonaId(state, seat);
  const persona = personaId ? getOpponent(personaId) : null;
  return persona && persona.id === personaId && persona.short ? persona.short : labelFor(seat);
};

/**
 * The live opponents with the one `chooseOpponent` prefers for `purpose`
 * FIRST — the order an AI arm scans opponents' fields in. At one opponent the
 * list is that opponent and the policy is never consulted.
 */
const opponentsByPreference = (state, controller, purpose) => {
  const opponents = opponentsOf(state, controller);
  if (opponents.length <= 1) return opponents;
  const first = chooseOpponent(state, controller, { purpose, candidates: opponents });
  return first ? [first, ...opponents.filter(s => s !== first)] : opponents;
};

/** One of `list`, uniformly at random; a list of one consumes no randomness. */
const pickRandom = (list) => (list.length <= 1 ? list[0] : list[Math.floor(Math.random() * list.length)]);

const withLine = (state, line) => ({ ...state, logHistory: [...(state.logHistory || []), line] });

/**
 * Chaos Defiler in a pod (§0.4 R2): ONE chooser, N picks, ONE destroy. The
 * human controller's picks are one `cardPick` per live opponent's field in
 * APNAP order, parked straight in `pendingCardPick` and chained through a
 * continuation (`resumeKey: 'chaosDefiler'`, the picks accumulating in
 * `payload.chosen`) — never a request addressed to the picked seat. The last
 * answer destroys one of the choices at random and the log names them all.
 * A field with nothing legal is skipped; a seat that left is skipped; a
 * chosen card that has since left the battlefield is not destroyed. The
 * two-seat game never reaches this: one field is today's single request.
 */
const DEFILER_KEY = 'chaosDefiler';
const defilerLegal = (filter) => {
  const want = String(filter || '').toLowerCase();
  const typeWord = ['creature', 'artifact', 'enchantment', 'planeswalker'].find(t => want.includes(t));
  return (c) => {
    const tl = String(c.typeLine || '').toLowerCase();
    if (want.includes('nonland') && tl.includes('land')) return false;
    return typeWord ? tl.includes(typeWord) : true;
  };
};
const nextDefilerPick = (state, { sourceName, controller, fields, chosen, filter }) => {
  const legal = defilerLegal(filter);
  const live = liveSeats(state);
  const rest = [...fields];
  while (rest.length > 0) {
    const seat = rest.shift();
    if (!live.includes(seat)) continue;
    const candidates = (state[zoneKey(seat, 'Battlefield')] || []).filter(legal);
    if (candidates.length === 0) continue;
    return {
      type: 'cardPick', zone: zoneKey(seat, 'Battlefield'),
      candidateIds: candidates.map(c => c.instanceId),
      // `stash` applies nothing on its own — the continuation below is what
      // consumes the pick.
      count: 1, min: 1, action: 'stash',
      label: `choose a ${filter} ${labelFor(seat)} controls — one of your choices is destroyed at random`,
      sourceCardName: sourceName, pickId: `${sourceName}:defiler:${seat}`,
      resumeKey: DEFILER_KEY, audience: controller, controller, remainingSeats: [], answers: [], mode: 'simultaneous',
      // `among` — the seats still to pick among — is a REGISTERED seat-valued
      // key (mirror.js), so the parked chain survives the transposition.
      payload: { among: rest, chosen, filter }
    };
  }
  return null;
};
const settleDefiler = (state, { sourceName, controller, chosen }, ctx) => {
  const alive = chosen.filter(id => findPermanent(state, id));
  if (alive.length === 0) return withLine(state, `[Trigger] "${sourceName}": nothing chosen is still on the battlefield — nothing to destroy.`);
  const victimId = pickRandom(alive);
  const named = alive.map(id => { const f = findPermanent(state, id); return `"${f.card.name}" (${labelFor(f.seat)})`; });
  const victim = findPermanent(state, victimId).card;
  return applyMutations(
    withLine(state, `[Trigger] "${sourceName}": ${labelFor(controller)} chose ${named.join(', ')} — "${victim.name}" is destroyed at random.`),
    [{ type: 'MOVE_CARD', cardId: victimId, to: 'graveyard', destroy: true }], controller, { ...(ctx || {}), resolvingCard: null });
};
registerResumer(DEFILER_KEY, (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    // Wave-4 fix pass (verifier P4, and NEXT_SESSION §N4 — now closed). THE
    // RULE at the FOURTH arm: nobody who has left the game chooses. This
    // resumer chains one `cardPick` per opponent's field, and
    // `dropRequestsFor`'s addressee arm settles the open one with no answers
    // — so a controller that had just left was handed the NEXT field's pick,
    // re-parked on a corpse, and the log gained `[Trigger] "Chaos Defiler":
    // choose a nonland permanent AI3 controls…` AFTER `=== PLAYER leaves the
    // game ===`. (Through `eliminateSeat` the second sweep nulled the slot,
    // so nothing leaked, but the wrong-status line survived; through
    // `dropRequestsFor`, which has no second sweep, the slot leaked too.) The
    // ability ceased to exist with its controller (CR 800.4a): nothing more
    // is chosen and nothing already chosen is destroyed. Two seats never
    // reach this — that rung returns a single `cardPick` with no `resumeKey`,
    // so there is no chain and no resumer.
    const chooser = asSeat(request.controller, 'player');
    if (isEliminated(state, chooser)) {
      return withLine(state, `[Trigger] "${request.sourceCardName}": ${labelFor(chooser)} has left the game — nothing more is chosen and nothing is destroyed.`);
    }
    const answer = answers.find(a => a?.seat === request.audience)?.answer;
    const id = typeof answer === 'string' ? answer : (Array.isArray(answer) ? answer[0] : null);
    const chosen = [...(request.payload?.chosen || []), ...(id ? [id] : [])];
    const sourceName = request.sourceCardName;
    const next = nextDefilerPick(state, {
      sourceName, controller: request.controller, fields: request.payload?.among || [], chosen, filter: request.payload?.filter
    });
    if (next) return { ...withLine(state, `[Trigger] "${sourceName}": ${next.label}.`), pendingCardPick: next };
    return settleDefiler(state, { sourceName, controller: request.controller, chosen }, ctx);
  }
}));

/**
 * The rung-carried `choosePlayer` request (§9.3, Appendix C). It parks in
 * `pendingPlayerChoice` with the item STILL ON THE STACK; the answer comes
 * back through `resumeRequest(state, request, seatId)`, whose resumer (below)
 * stamps the chosen seat on the item under `payload.stamp` and re-resolves
 * it. `audience` is the controller — the choice is the controller's, never
 * a request addressed to the seat it names.
 */
const RUNG_CHOICE_KEY = 'rungChosenSeat';
const playerChoiceRequest = (item, controller, { purpose, among, sourceCardName, prompt, stamp = 'chosenSeat' }) => ({
  type: 'choosePlayer', who: controller, controller, purpose, among, sourceCardName, prompt,
  resumeKey: RUNG_CHOICE_KEY, payload: { itemId: item.instanceId, stamp },
  audience: controller, remainingSeats: [], answers: [], mode: 'simultaneous'
});

/**
 * The seat a rung's "target opponent / player" resolves to. Returns exactly one of
 *   { seat }      — decided: the re-entry stamp, the sole candidate, or the
 *                   AI controller's `chooseOpponent(purpose)`;
 *   { state }     — PARKED: the human must choose among ≥2 candidates; the
 *                   returned state carries `pendingPlayerChoice` and the item
 *                   stays on the stack for the resumer's re-entry;
 *   { refused }   — a stamped seat that has left the game (§0.4 R14), a
 *                   CONTROLLER that has left, or no live candidate at all —
 *                   the rung declines with the line. A refusal caused by a
 *                   DEPARTURE also carries `departed: <that seat>`, so a
 *                   caller that has to stamp the reason on a card (the Aura
 *                   rung's `attachRefused`) does not re-derive it from the
 *                   prose.
 * `among` is the caller's candidate list (live seats only are kept). A
 * re-entry while THIS item's own choice is still open (a caller that did
 * not park on the slot) decides nothing and consumes nothing: the same
 * parked state comes back and the request stays open for its answer. A
 * second open `pendingPlayerChoice` for ANOTHER item falls back to the
 * policy rather than clobbering it (the Esix rule), which is also what
 * keeps "at most one open human request" true.
 */
const openChoiceIsFor = (state, item) => {
  const open = state?.pendingPlayerChoice;
  return !!open && open.resumeKey === RUNG_CHOICE_KEY && !!item?.instanceId && open.payload?.itemId === item.instanceId;
};
const chosenSeatFor = (state, item, controller, { purpose, among, sourceCardName, prompt, stamp = 'chosenSeat' }) => {
  const stamped = item?.[stamp];
  if (isSeatId(stamped)) {
    if (isEliminated(state, stamped)) return { refused: `${labelFor(stamped)} has left the game`, departed: stamped };
    return { seat: stamped };
  }
  // The player it was aimed at as it was cast or activated (CR 601.2c, 602.2b).
  const aimed = stamp === 'chosenSeat' ? announcedSeat(state, item) : null;
  if (aimed) return { seat: aimed };
  if (openChoiceIsFor(state, item)) return { state };
  const live = liveSeats(state);
  // Wave-4 fix (§0.4 R14) — the CHOOSER's own liveness, not only the chosen
  // seat's. A human controller that has left the game was still handed the
  // request: `seatIsHuman` reads the seat's KIND and never its `eliminated`
  // stamp, so the park below re-opened a question for a seat no longer at the
  // table (the wave-4 verifier's PROBLEM 1). Nobody who has left makes a
  // choice; the rung declines with the line, exactly as it does for a stamped
  // seat that left.
  //
  // Wave-4 fix pass (verifier P5) — HAS LEFT is `isEliminated`, never
  // `!liveSeats().includes(…)`, in BOTH arms above and here. The two read the
  // same for every seat the state actually seats and differ for an id it does
  // not: `liveSeats` filters `seatsOf`, so a valid-looking seat id that is not
  // at this table (`'ai2'` on the seatless two-key state the coverage report
  // and a hundred rung fixtures use) counted as "not live" and the rung began
  // declining with `AI2 has left the game` — a line that is false (AI2 never
  // was at that table) and a behaviour change for a shape that used to decide
  // by policy. `isEliminated` reads the seat's own `eliminated` stamp, so an
  // unseated id reads exactly as it always has, and this half now agrees with
  // `auras.js`, which chose that rule for the same reason.
  if (isSeatId(controller) && isEliminated(state, controller)) return { refused: `${labelFor(controller)} has left the game`, departed: controller };
  const candidates = [...new Set(among)].filter(s => live.includes(s));
  if (candidates.length === 0) return { refused: 'there is no legal player to choose' };
  if (candidates.length === 1) return { seat: candidates[0] };
  if (seatIsAi(state, controller) || state.pendingPlayerChoice) {
    const pick = chooseOpponent(state, controller, { purpose, candidates });
    return pick ? { seat: pick } : { refused: 'there is no legal player to choose' };
  }
  const request = playerChoiceRequest(item, controller, { purpose, among: candidates, sourceCardName, prompt, stamp });
  return {
    state: {
      ...state,
      pendingPlayerChoice: request,
      logHistory: [...(state.logHistory || []), `"${sourceCardName}": ${labelFor(controller)} chooses a player.`]
    }
  };
};

/**
 * The player an unread card is aimed at, settled before a model resolves it.
 * services/enactorSight.js reads who may be chosen and what for; the choice
 * itself is the one every rung makes (`chosenSeatFor`). Returns
 *   { state, item } — settled: `item` carries the seat under `stamp` and is
 *                     already the one on `state`'s stack;
 *   { state }       — the human is being asked, or nobody can be targeted and
 *                     the item has left the stack.
 */
export const settlePlayerTarget = (state, item, { among, purpose, prompt, stamp = 'targetCardId' }, ctx = {}) => {
  const controller = item.controller, name = item.card?.originalCard?.name || item.card?.name;
  const choice = chosenSeatFor(state, item, controller, { purpose, among, sourceCardName: name, prompt, stamp });
  if (choice.state) {
    const open = choice.state.pendingPlayerChoice;
    // The answer is only recorded: whether the engine or the model resolves
    // the item is the table's decision, on its next pass.
    return { state: choice.state === state ? state : { ...choice.state, pendingPlayerChoice: { ...open, payload: { ...open.payload, recordOnly: true } } } };
  }
  if (choice.refused) {
    return { state: applyMutations({ ...state, stack: (state.stack || []).filter(s => s.instanceId !== item.instanceId) },
      [{ type: 'LOG_MESSAGE', message: `[Fizzle] "${name}" resolves with no legal targets and does nothing.` }], controller,
      { ...ctx, resolvingCard: item.card, fizzled: true, ...(item.exileOnResolve ? { exileOnResolve: true } : {}), ...(item.exileScope ? { exileScope: item.exileScope } : {}) }) };
  }
  const aimed = { ...item, [stamp]: choice.seat };
  return {
    item: aimed,
    state: withLine({ ...state, stack: (state.stack || []).map(s => (s.instanceId === item.instanceId ? aimed : s)) },
      `[Target] ${labelFor(controller)} targets ${labelFor(choice.seat)} with "${name}".`)
  };
};

// EDHREC cluster 144 (review) — events whose player is not the "that player"
// of their triggers: the targeted, damaged, attacking or blocking side is the
// listener's own or the other one is named elsewhere in the payload.
const OTHER_PLAYER_EVENTS = new Set(['becameTarget', 'damageReceived', 'damageDealt', 'combatDamageToPlayer', 'attack', 'becomesBlocked', 'blocks']);

/**
 * "The defending / damaged player" for a combat trigger (§9.2, §0.4 R10):
 * the payload's `defender` (2C's resolver writes it per pair) — a departed
 * seat refuses; absent → the sole live opponent (every two-seat trigger,
 * every pre-pod save); absent at several opponents → the attacked seats on
 * the board: one → it; several → the controller's choice (`chooseOpponent`
 * `defender` for an AI, the parked `choosePlayer` for the human); none →
 * refused, "there is no defending player". Same three-way result as
 * `chosenSeatFor`.
 */
const defendingSeatFor = (state, item, controller, { scope = 'damaged', sourceCardName, prompt }) => {
  if (isSeatId(item?.chosenSeat)) return chosenSeatFor(state, item, controller, { purpose: 'defender', among: [], sourceCardName, prompt });
  const payload = item?.triggerContext?.payload || null;
  const stamped = asSeat(payload?.defender ?? payload?.damaged, null);
  if (!stamped) {
    const sole = defaultDefender(state, controller);
    if (sole) return { seat: sole };
  }
  const aud = audiencesFor({ who: 'opponent', scope }, { controller, state, defender: stamped });
  if (aud.needsChoice) return chosenSeatFor(state, item, controller, { purpose: 'defender', among: aud.among, sourceCardName, prompt });
  if (aud.seats.length === 1) return { seat: aud.seats[0] };
  return { refused: aud.reason || 'there is no defending player' };
};

// The resumer for `playerChoiceRequest`: stamp the answer on the item and
// resolve it again. A re-resolution that completes returns its state; one
// that asks something further (Gonti's look, Oildeep's pick) leaves the
// STAMPED item on the stack and says so in the log — a resumer's settle
// returns a state, and the nested request's slot may be component state
// (`lookPick`, `chooseOne`, `search`) that only the table's intake can
// open. THE TABLE'S CONTRACT (3A): after `resumeRequest` answers a
// `pendingPlayerChoice`, if the item is still on the stack and no request
// is open, run the top-of-stack resolver again — the stamp is read on
// re-entry, the nested request comes out through the ordinary intake, and
// no die or random pick is made twice (the rung settles the seat BEFORE it
// rolls or asks). `resolveScriptedItem` is hoisted by call time; the
// registry only holds the factory.
registerResumer(RUNG_CHOICE_KEY, (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const itemId = request?.payload?.itemId;
    const idx = (state.stack || []).findIndex(s => s.instanceId === itemId);
    const name = request?.sourceCardName || 'request';
    if (idx < 0) {
      return { ...state, logHistory: [...(state.logHistory || []), `[Request] "${name}": the item is no longer on the stack — the choice is discarded.`] };
    }
    // The candidates are read LIVE at answer time (§0.4 R14): a seat that
    // left while the choice was open is no longer one, so an answer naming
    // it — a surface that still listed it, a stale slot — is not honoured.
    // The choice is then made again over the live list: the sole live
    // candidate is taken by the rung on re-entry, two or more re-park the
    // human's request HERE (wave-4 — a re-resolution would ask a second time
    // in the log), none refuses through the rung's own arm. Never the policy
    // for the human's choice, and never a question for a chooser that has
    // itself left the game.
    const live = liveSeats(state);
    const among = (Array.isArray(request.among) ? request.among : []).filter(s => live.includes(s));
    const answered = asSeat(answers.find(a => a?.seat === request.audience)?.answer, null);
    const controller = asSeat(request?.controller, 'player');
    // Wave-4 fix (verifier PROBLEM 1) — the seat that must CHOOSE has itself
    // left the game. `dropRequestsFor`'s addressee arm settles a parked walk
    // with no answers, and this arm used to read that as "the human answered
    // nothing" and re-open the question for a seat no longer at the table.
    // Nobody who has left chooses: the item resolves unstamped and the rung
    // refuses through `chosenSeatFor`'s controller-liveness arm. In the
    // elimination sweep this is unreachable — CR 800.4a clause 1 takes the
    // departed seat's spells off the stack before clause 7 settles its
    // requests, so `idx < 0` above fires — but `dropRequestsFor` is a public
    // entry point and used to walk straight back into a re-park for a corpse.
    // Wave-4 fix pass (verifier P5) — HAS LEFT is `isEliminated`, the one
    // rule every arm of this fix now reads; an id this state does not seat is
    // not a corpse (see `chosenSeatFor`).
    const chooserLeft = isEliminated(state, controller);
    const chosen = chooserLeft ? null
      : answered && among.includes(answered) ? answered : (among.length === 1 ? among[0] : null);
    const stamp = request?.payload?.stamp || 'chosenSeat';
    const item = chosen ? { ...state.stack[idx], [stamp]: chosen } : state.stack[idx];
    let stamped = chosen ? { ...state, stack: state.stack.map((s, i) => (i === idx ? item : s)) } : state;
    if (!chosen || answered !== chosen) {
      // Wave-4 fix — the reason reads LIVENESS, never "not a candidate":
      // an answer naming a live seat that was never among the candidates
      // (a direct `resumeRequest` from the harness or a test — Tabletop's
      // `handlePlayerChoice` clamps to `among`) is not a departure.
      const why = chooserLeft ? `${labelFor(controller)} has left the game` : staleAnswerReason(state, answered);
      const then = chooserLeft ? 'the choice is not made'
        : among.length === 0 ? 'no player is left to choose'
          : among.length === 1 ? `${labelFor(among[0])} is the only player left` : 'the choice is open again';
      stamped = withLine(stamped, `[Request] "${name}": ${why} — ${then}.`);
      // Wave-4 fix (verifier PROBLEM 6) — the human is re-parked HERE rather
      // than by a re-resolution that re-enters `chosenSeatFor` and appends a
      // SECOND `"…": PLAYER chooses a player.` line for the one open
      // question. The three stale-answer arms now park identically and one
      // round of the loop adds exactly one line. `among` is the request's own
      // list pruned to the live seats — the same set the rung recomputes,
      // since no seat ever becomes live again — and the request keeps its
      // `payload.itemId`/`stamp`, so the re-entry after the next answer is
      // the one it always was. An AI controller falls through to the
      // re-resolution, where the policy picks.
      if (!chosen && !chooserLeft && among.length > 1 && seatIsHuman(state, controller)) {
        return { ...stamped, pendingPlayerChoice: { ...request, among } };
      }
    }
    if (request?.payload?.recordOnly && chosen) return stamped;
    const result = resolveScriptedItem(stamped, item, ctx || {});
    if (result.handled && result.state) return result.state;
    const nested = Array.isArray(result.requests) && result.requests.length > 0
      ? ` — it asks ${labelFor(request.controller)} something further (${result.requests.map(r => r.type).join(', ')}) and resolves on the table's next pass`
      : '';
    return withLine(stamped, `[Request] "${name}": ${labelFor(request.controller)} chose ${labelFor(chosen)}${nested}.`);
  }
}));

// ---------------------------------------------------------------------------
// 0.6.0 E8b / wave-4 4B — the keep-sacrifice WALK (§9.4, §0.4 R1/R3/R4/M26)
// ---------------------------------------------------------------------------
//
// "Each opponent sacrifices a creature of their choice" is ONE question asked
// of several seats. CR 101.4 (and 608.2e): the CHOICES are made in APNAP
// order, then the ACTIONS happen SIMULTANEOUSLY. So the rung hands the
// audience to `askEachSeat`, which sorts it itself, asks each seat in turn and
// COLLECTS the answers — applying nothing — and the settle below builds ONE
// batch out of all of them: one `applyMutations`, one dies batch, one APNAP
// placement of whatever those deaths trigger, and one log event naming the
// seats in the order they answered. Applying each answer as it arrived would
// split one event into N, and would open a modal in the middle of a
// resolution; because nothing is applied mid-walk, no nested request can open
// mid-walk either, and the invariant "at most one OPEN human request" holds
// (M26).
//
// WHOSE choice it is, is read from the PRINTED SUBJECT of the atom:
//
//   "each opponent sacrifices …"  → every live opponent of the controller
//   "each player sacrifices …"    → every live seat, the controller included
//   "that player …"               → ONE seat: the step owner (Archfiend of
//                                   Depravity, Sheoldred) — never a walk (R1)
//   "target opponent …"           → ONE seat (see the note in the rung)
//
// WHY the printed subject rather than the atom's audience tag alone: the tag
// is read FIRST (`who: 'each'` / `scope: 'all' | 'each'`), but no
// `keepSacrifice` atom carries one — abilities.js:1986 compiles all three
// subjects into the same atom and 3D's `who`/`scope` pair never reached this
// shape — so the printed subject is what is actually there to read. And
// `triggerContext.subjectController` cannot discriminate on its own, because
// events.js:1228 stamps it on EVERY trigger item (`event.controller || null`),
// so its mere presence says nothing. The stamp is still what ANSWERS "that
// player": on an "each opponent's upkeep/end step" cross-pass item
// (events.js:1717) it is the step owner, which is exactly the one seat
// Archfiend addresses. Deviation from the plan text recorded in the report.
const KEEP_SACRIFICE_KEY = 'keepSacrifice';

// The sentence a keep-sacrifice trigger says when it resolves with nobody to
// give anything up. ONE string for one meaning: the rung's entry guard writes
// it when every printed audience has already left, and the SETTLE writes it
// when a walk that had an audience runs out of one (fix round 2, P1) — the
// two cases are the same event and used to read differently, because the
// settle had no guard at all and joined an empty clause list into a line that
// ended at the colon.
const NO_SACRIFICER_LINE = 'there is no player to sacrifice anything.';

/**
 * The keep/sacrifice shape carried by a request (the resumer's rebuild).
 * `payload.shape` is the printed shape; the request's own `keep`/`sacrifice`
 * are CLAMPED to the parked seat's pool for the modal, and reading those for
 * the seats still to answer would size their loss by somebody else's board.
 */
const keepSacrificeShapeOf = (request) => {
  const printed = request?.payload?.shape;
  const src = (printed && typeof printed === 'object') ? printed : request;
  return {
    filter: src?.filter || request?.filter || 'creature',
    // EDHREC — "a nontoken creature of their choice" (Accursed Marauder).
    ...((src?.nontoken || request?.nontoken) ? { nontoken: true } : {}),
    // EDHREC cluster 111 — the counter the kept creature gets and the attack
    // lock that rides it (Promise of Loyalty) travel with the printed shape.
    ...(src?.counter ? { counter: String(src.counter), ...(src.attackLock ? { attackLock: true } : {}) } : {}),
    // EDHREC cluster 123 — Vraska's Fall's poison rider.
    ...(Number(src?.poison) > 0 ? { poison: Number(src.poison) } : {}),
    // EDHREC cluster 316 — Ob Nixilis, Unshackled's life loss.
    ...(Number(src?.lifeLoss) > 0 ? { lifeLoss: Number(src.lifeLoss) } : {}),
    // EDHREC cluster 155 — "with the greatest power / mana value" (Crackling Doom).
    ...(['power', 'manaValue'].includes(src?.greatest || request?.greatest) ? { greatest: src?.greatest || request?.greatest } : {}),
    ...(Number.isFinite(src?.sacrifice) ? { sacrifice: src.sacrifice } : { keep: src?.keep ?? 0 }),
    // EDHREC cluster 136 — Kefka's transform after the edict: TRANSFORM
    // riders only, at most four; anything else a request carries is dropped.
    ...(Array.isArray(src?.after) && src.after.length <= 4 && src.after.every(isEdictRider) ? { after: src.after } : {}),
    // EDHREC cluster 139 — Rise of the Witch-king's return after the edict.
    ...(validReturnAfter(src?.returnAfter) ? { returnAfter: validReturnAfter(src.returnAfter) } : {}),
    // EDHREC cluster 480 — Shadowgrange Archfiend's life, for a seat at the table.
    ...(src?.gainGreatestPower === true && isSeatId(src?.controller) ? { gainGreatestPower: true, controller: src.controller } : {})
  };
};
// EDHREC cluster 139 — the only return an edict may carry: "you may return
// another permanent card from your graveyard to the battlefield", its card
// types a short list of words. A save cannot smuggle anything else in.
const RETURN_AFTER_TYPES = ['permanent', 'creature', 'artifact', 'enchantment', 'land', 'planeswalker'];
const validReturnAfter = r => r && typeof r === 'object' && Array.isArray(r.types) && r.types.length >= 1 && r.types.length <= 3 &&
  r.types.every(t => RETURN_AFTER_TYPES.includes(t)) ? { types: [...r.types], another: true, optional: true } : null;
// The edict's sacrifice, tagged for the ledger, and the return that reads it.
const edictWithReturn = (muts, shape, controller, sourceCardName) => {
  const returnAfter = validReturnAfter(shape.returnAfter);
  const key = returnAfter ? `edict:${sourceCardName}` : null;
  return [
    ...(muts.length ? [{ type: 'SACRIFICE_ALL', filter: { cardIds: muts.map(m => m.cardId) }, ...(key ? { casualtyKey: key } : {}) }] : []),
    ...(shape.after || []),
    ...(returnAfter ? [{ type: 'RETURN_CASUALTY', controller, casualtyKeyRead: key, mode: 'another', types: returnAfter.types, optional: true, sourceName: sourceCardName }] : [])
  ];
};

/**
 * EDHREC cluster 136 — the two-seat keep-sacrifice completion (a request with
 * no walk continuation): what the picks mean follows the printing, the
 * sacrifice lands, then whatever rides the request (Kefka's transform — TRANSFORM
 * riders only). Extracted from the table so the engine and its tests share it.
 */
export const completeTwoSeatKeepSacrifice = (state, req, pickedIds, ctx = {}) => {
  const picked = new Set(pickedIds || []);
  const pool = sacrificePool(state.playerBattlefield, req.filter || 'creature', { nontoken: !!req.nontoken, exceptId: req.exceptId || null, staticsMap: computeStatics(state), greatest: req.greatest, state });
  // 0.6.7 M2 — Archfiend's picks what stays; "sacrifices a creature of their
  // choice" picks what goes, and reading one as the other sacrifices the board.
  const doomed = Number.isFinite(req.sacrifice) ? pool.filter(c => picked.has(c.instanceId)) : pool.filter(c => !picked.has(c.instanceId));
  const after = Array.isArray(req.payload?.after) && req.payload.after.length <= 4 && req.payload.after.every(isEdictRider) ? req.payload.after : [];
  // EDHREC cluster 139 — the return after the edict reads what its controller sacrificed.
  const spellController = isSeatId(req.payload?.controller) ? req.payload.controller : 'player';
  const muts = [...(doomed.length ? edictWithReturn(doomed.map(c => ({ cardId: c.instanceId })), { after, returnAfter: req.payload?.returnAfter }, spellController, req.sourceCardName)
    .map(m => m.type === 'SACRIFICE_ALL' ? { ...m, filter: { ...m.filter, side: 'player' } } : m)
    : edictWithReturn([], { after, returnAfter: req.payload?.returnAfter }, spellController, req.sourceCardName))];
  // EDHREC cluster 316 — the riders every seat asked receives.
  const poison = Number(req.poison) > 0 ? Number(req.poison) : 0, lifeLoss = Number(req.lifeLoss) > 0 ? Number(req.lifeLoss) : 0;
  // EDHREC cluster 480 — Shadowgrange Archfiend's controller gains the greatest power the human gave up.
  const gained = req.gainGreatestPower === true && isSeatId(req.gainController) && req.gainController !== 'player' && doomed.length
    ? Math.max(0, ...doomed.map(c => Number(effectiveStats(state, c).power) || 0)) : 0;
  const riders = [...(poison ? [{ type: 'ADD_PLAYER_COUNTER', target: 'player', counterType: 'poison', amount: poison }] : []),
    ...(lifeLoss ? [{ type: 'CHANGE_LIFE', target: 'player', amount: -lifeLoss }] : []),
    ...(gained > 0 ? [{ type: 'CHANGE_LIFE', target: req.gainController, amount: gained }] : [])];
  const riderText = [poison ? ` PLAYER gets ${poison} poison counter(s).` : '', lifeLoss ? ` PLAYER loses ${lifeLoss} life.` : ''].join('');
  return applyMutations(
    { ...state, pendingKeepSacrifice: null,
      logHistory: [...state.logHistory, `[Trigger] "${req.sourceCardName}": PLAYER sacrifices ${doomed.length} ${req.filter || 'creature'}(s).${riderText}`] },
    [...muts, ...riders], 'player', { ...ctx, resolvingCard: req.payload?.resolvingCard || null });
};

/** What a seat may give up, and how many of them go. */
const keepSacrificeFor = (state, seat, shape) => {
  const pool = sacrificePool(state[zoneKey(seat, 'Battlefield')] || [], shape.filter, { nontoken: !!shape.nontoken, exceptId: shape.exceptId || null, staticsMap:computeStatics(state), greatest: shape.greatest, state });
  return { pool, going: sacrificeCountFor(shape, pool.length) };
};

/**
 * Biggest first. The AI keeps its best, which for the "sacrifices N of their
 * choice" printing means giving up its WEAKEST — the same policy read from the
 * other end — and it is also the order the log names the casualties in.
 */
const byPowerDesc = (a, b) => (parseInt(b.power, 10) || 0) - (parseInt(a.power, 10) || 0);

/**
 * ONE reading of an answer, whichever printing asked and whoever answered:
 * the ids the answerer SELECTED in the modal's sense — what STAYS for
 * Archfiend's "chooses up to two … then sacrifices the rest", what GOES for
 * "sacrifices a creature of their choice". Reading one as the other sacrifices
 * the board, which is why the two printings share this one function and the
 * AI's policy below speaks the same language as the modal.
 */
const keepSacrificeDoomed = (pool, shape, answer) => {
  const picked = new Set(Array.isArray(answer) ? answer : (answer == null ? [] : [answer]));
  if (sacrificeCountFor(shape, pool.length) <= 0) return [];
  return pool
    .filter(c => (Number.isFinite(shape.sacrifice) ? picked.has(c.instanceId) : !picked.has(c.instanceId)))
    .sort(byPowerDesc);
};

/**
 * The AI's answer, in the modal's language: the ids it selects.
 *
 * Triage pass, 0.9.2 — EXPORTED, because the human's modal needs the same
 * answer when it is CANCELLED. "That player sacrifices …" is an instruction,
 * not a may (CR 701, Sacrifice — cited by name; the number moves between
 * editions), so Cancel is not an escape: it answers with this policy, which
 * is the sentence the modal's own comment has always made. The hand-rolled
 * copy in the component read `req.keep`, which the request sets to `null` on
 * a "sacrifices N of their choice" printing — `slice(0, null)` is `[]` — so
 * cancelling Birth of the Imperium's chapter II sacrificed NOTHING at two
 * seats. One policy, one reading of the answer.
 */
export const keepSacrificePolicy = (pool, shape) => {
  const going = sacrificeCountFor(shape, pool.length);
  const ranked = [...pool].sort(byPowerDesc);
  const doomed = ranked.slice(pool.length - going);
  return Number.isFinite(shape.sacrifice)
    ? doomed.map(c => c.instanceId)
    : ranked.slice(0, pool.length - going).map(c => c.instanceId);
};

/**
 * `decide` for the walk: a seat with nothing to give up answers NOTHING
 * inline (it is never asked — today's `going <= 0` arm, which never opened a
 * modal either); a seat played by an AI answers by policy; the human parks.
 * The parked request is the two-player request BYTE FOR BYTE — `askEachSeat`
 * stamps the continuation only when there is something to continue, so a walk
 * of one audience returns exactly the object this builds.
 */
const keepSacrificeDecide = (shape, sourceCardName) => (state, seat) => {
  const { pool, going } = keepSacrificeFor(state, seat, shape);
  if (going <= 0) return [];
  if (seatIsAi(state, seat)) return keepSacrificePolicy(pool, shape);
  return ask({
    type: 'keepSacrifice',
    // Both printings travel, so the modal can ask the question the CARD
    // asks — "choose one to sacrifice" reads nothing like "choose four
    // to keep", even when they are the same decision.
    keep: Number.isFinite(shape.sacrifice) ? null : shape.keep,
    sacrifice: Number.isFinite(shape.sacrifice) ? shape.sacrifice : null,
    filter: shape.filter,
    ...(shape.nontoken ? { nontoken: true } : {}),
    ...(shape.greatest ? { greatest: shape.greatest } : {}),
    ...(shape.exceptId ? { exceptId: shape.exceptId } : {}),
    // EDHREC cluster 316 — what every seat asked receives whatever it gave
    // up (Vraska's Fall's poison counter, Ob Nixilis, Unshackled's 10 life),
    // for the table's two-seat completion too.
    ...(shape.poison > 0 ? { poison: shape.poison } : {}),
    ...(shape.lifeLoss > 0 ? { lifeLoss: shape.lifeLoss } : {}),
    // EDHREC cluster 480 — and the life its controller gains from what was sacrificed.
    ...(shape.gainGreatestPower && isSeatId(shape.controller) ? { gainGreatestPower: true, gainController: shape.controller } : {}),
    // EDHREC cluster 136 — what runs after the sacrifice (Kefka's transform),
    // for the table's two-seat completion.
    ...(shape.after?.length || shape.returnAfter ? { payload: { ...(shape.after?.length ? { after: shape.after } : {}),
      // EDHREC cluster 139 — and the return after it (Rise of the Witch-king).
      ...(shape.returnAfter ? { returnAfter: shape.returnAfter, controller: shape.controller } : {}) } } : {}),
    sourceCardName
  });
};

/**
 * `settle` for the walk: ONE batch, ONE `applyMutations`, ONE log event. At a
 * single audience every string here is the two-player string, byte for byte —
 * the clause per seat is today's whole line after the source name, and one
 * clause joined is itself.
 */
const keepSacrificeSettle = ({ shape, sourceCardName, controller, ctx, pop }) => (state, answers) => {
  const clauses = [];
  const muts = [];
  // EDHREC cluster 111 — what the kept creatures receive, applied before the
  // sacrifice in the same batch.
  const extras = [];
  const sacrificedPowers = [];
  for (const { seat, answer } of answers) {
    // A seat that has left the game between answering and the settle is
    // neither named nor acted on (CR 800.4a), the same filter the villainous
    // settle carries and for the same reason: this is also the RESUMER's
    // settle, rebuilt from a request that outlived the state it was parked
    // in, so it filters rather than trusting the answers it was handed.
    //
    // FIX ROUND 4 — THIS LINE IS A LIVE FIX ON A REACHABLE POD PATH. Rounds 2
    // and 3 both filed it as unobserved ("`dropRequestsFor` prunes the answers
    // on the one path that runs today, which is why nothing was observed")
    // and then as merely plan-mandated. Both readings were wrong, and the
    // shape that breaks them is a MULTI-LOSER SWEEP. `sweepEliminatedSeats`
    // (elimination.js) stamps EVERY loser eliminated, departs them all and
    // announces, and only THEN runs `settleDepartedSeat` per loser — so the
    // first loser's `dropRequestsFor` → `continuePast` settles this batch
    // while its CO-LOSER is already stamped eliminated and still standing in
    // `answers`, which only the departing seat's own entry was pruned from.
    // Measured on the shipped API: four seats, `activePlayer: 'ai2'`, Birth of
    // the Imperium chapter II controlled by ai3 → audience `['ai2','player',
    // 'ai']`; ai2 answers by policy, the human parks with
    // `answers: [{ seat: 'ai2', … }]` and `remainingSeats: ['ai']`; then
    // `sweepEliminatedSeats({ …parked, playerLife: 0, ai2Life: 0 })` is
    // ALLOWED (live 4 − losers 2 = 2) and departs `['player','ai2']`. With
    // this line the log reads `… AI sacrifices "AI Beast 1".`; delete it and
    // the same call reads `… AI2 controls 0 creature(s) — nothing is
    // sacrificed. AI sacrifices "AI Beast 1".` — naming a seat that has left
    // the game. Pinned below (`seats-multi-audience.test.js`, the fix-round-4
    // block), and the pin fails if this line is reverted.
    //
    // It is ALSO plan-mandated — the plan's 4B test list asks for "an
    // eliminated seat mid-walk is skipped by `dropRequestsFor` AND THE SETTLE
    // EXCLUDES IT", and the step shipped only the first half — but the mandate
    // is the smaller half of the reason, not the whole of it.
    if (isEliminated(state, seat)) continue;
    const { pool } = keepSacrificeFor(state, seat, shape);
    let doomed = keepSacrificeDoomed(pool, shape, answer);
    // EDHREC cluster 123 — "… and gets a poison counter": every seat asked,
    // whether or not it had anything to sacrifice.
    if (shape.poison > 0) {
      extras.push({ type: 'ADD_PLAYER_COUNTER', target: seat, counterType: 'poison', amount: shape.poison });
      clauses.push(`${labelFor(seat)} gets ${shape.poison} poison counter(s).`);
    }
    // EDHREC cluster 316 — "… and loses 10 life" (Ob Nixilis, Unshackled), every seat asked.
    if (shape.lifeLoss > 0) {
      extras.push({ type: 'CHANGE_LIFE', target: seat, amount: -shape.lifeLoss });
      clauses.push(`${labelFor(seat)} loses ${shape.lifeLoss} life.`);
    }
    // EDHREC cluster 111 — Promise of Loyalty: the creature that STAYS gets
    // the counter the card names, and the lock on attacking the caster that
    // lasts as long as the counter. "Puts a vow counter on a creature they
    // control" is an instruction, so an answer that keeps nothing while the
    // seat has creatures is read by the policy, as the modal's Cancel is.
    let kept = shape.counter ? pool.filter(c => !doomed.some(d => d.instanceId === c.instanceId)) : [];
    if (shape.counter && kept.length === 0 && pool.length > 0) {
      const policy = new Set(keepSacrificePolicy(pool, shape));
      kept = pool.filter(c => policy.has(c.instanceId));
      doomed = pool.filter(c => !policy.has(c.instanceId)).sort(byPowerDesc);
    }
    if (kept.length > 0) {
      clauses.push(`${labelFor(seat)} puts a ${shape.counter} counter on ${kept.map(c => `"${c.name}"`).join(', ')}.`);
      kept.forEach(c => extras.push({ type: 'ADD_COUNTER', cardId: c.instanceId, counterType: shape.counter, amount: 1 }));
      if (shape.attackLock) extras.push({ type: 'LOCK_ATTACKS_WHILE_COUNTERED', cardIds: kept.map(c => c.instanceId), counterType: shape.counter, seat: controller, sourceName: sourceCardName });
    }
    if (doomed.length === 0) {
      clauses.push(`${labelFor(seat)} controls ${pool.length} ${shape.filter}(s) — nothing is sacrificed.`);
      continue;
    }
    clauses.push(`${labelFor(seat)} sacrifices ${doomed.map(c => `"${c.name}"`).join(', ')}.`);
    doomed.forEach(c => muts.push({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', controller: seat }));
    // EDHREC cluster 480 — each sacrificed creature's power as it was.
    if (shape.gainGreatestPower) doomed.forEach(c => sacrificedPowers.push(Math.max(0, Number(effectiveStats(state, c).power) || 0)));
  }
  // EDHREC cluster 480 — Shadowgrange Archfiend: the edict's controller gains the greatest of them.
  if (shape.gainGreatestPower && sacrificedPowers.length && Math.max(...sacrificedPowers) > 0) {
    extras.push({ type: 'CHANGE_LIFE', target: controller, amount: Math.max(...sacrificedPowers) });
    clauses.push(`${labelFor(controller)} gains ${Math.max(...sacrificedPowers)} life.`);
  }
  const popped = pop(state);
  // Fix round 2, P1 — an EMPTY batch is not "nobody sacrificed anything", it
  // is no sentence at all: `clauses.join(' ')` was the empty string and the
  // line ended at the colon. In simultaneous mode `walk` ALWAYS settles when
  // the order runs out, with zero answers or not, so the rung's entry guard
  // cannot close this and the guard belongs here. The item still pops and the
  // empty batch still runs, so a state-based action or a placement the caller
  // was owed is not skipped.
  //
  // Fix round 3, the record correction. Fix round 2's message justified this
  // guard with an ELIMINATION story — the walk parking on the human, then its
  // whole audience and then the human leaving. That story is wrong: nothing
  // takes the table below two live seats, so a walk whose audience is the
  // controller's opponents can never lose all of them through
  // `dropRequestsFor` (see the block comment in
  // `__tests__/seats-multi-audience.test.js`, which carries the measurement).
  // The shape that DOES arrive here with an empty batch needs no elimination
  // at all: an audience seat that passes this rung's `isSeatId && !isEliminated`
  // filter but is absent from `turnOrder`, which `apnapSort` drops on the way
  // into the walk — `subjectController` is read unvalidated. Unreachable in
  // the shipped build (events.js stamps `event.controller`), pinned at two and
  // four seats, and the reason this line stays.
  //
  // Fix round 4 adds the caveat round 3 left implicit: that unreachability
  // rests entirely on CALLER DISCIPLINE. `eliminateSeat` is exported and
  // carries no live-seat-count guard of its own — only its two non-test
  // callers do (`concedeSeat` and `resolveGameEffect`, both gated on
  // `others.length >= 2`), plus `sweepEliminatedSeats`'s own
  // `live.length - losers.length < 2`. Calling `eliminateSeat` directly on a
  // parked four-seat walk, three seats in a row, DOES land here with an empty
  // batch (measured: the log reads the constant below). A future third caller
  // that forgets the count is what this line covers.
  const line = clauses.length ? clauses.join(' ') : NO_SACRIFICER_LINE;
  return applyMutations(
    { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${sourceCardName}": ${line}`] },
    [...extras, ...edictWithReturn(muts, shape, controller, sourceCardName)], controller, ctx);
};

// The item is ALREADY off the stack by the time a resumer runs: a walk only
// parks a continuation in a pod, and the rung pops when it parks (the two-seat
// request, which the table pops for, never carries one). So the resumer's
// settle pops nothing, and `resolvingCard` is null — the batch is MOVE_CARDs
// of other seats' permanents, which read neither.
/**
 * EDHREC — the ONE walk every keep-sacrifice printing takes once its audience
 * is known: a trigger (the arm below), a spell (Blasphemous Edict) or a
 * loyalty ability (Liliana, Dreadhorde General's −4). Nobody to ask resolves
 * with the purpose-built line; one audience hands the rung's request back
 * untouched (the two-seat game); a pod walk that parks mid-way is parked by
 * the rung itself with the counts clamped to the parked seat's pool and the
 * PRINTED shape riding `payload` for the seats still to answer.
 */
const walkKeepSacrifice = ({ state, card, controller, ctx, shape, sourceCardName, audiences, popStack, label, emptyLabel = label, begun = false }) => {
  if (audiences.length === 0) {
    const popped = popStack(state);
    return {
      handled: true,
      state: applyMutations(
        { ...popped, logHistory: [...popped.logHistory, `[${emptyLabel}] "${sourceCardName}": ${NO_SACRIFICER_LINE}`] },
        shape.after || [], controller, { ...ctx, resolvingCard: card })
    };
  }
  const walked = askEachSeat(state, audiences, {
    decide: keepSacrificeDecide(shape, sourceCardName),
    settle: keepSacrificeSettle({ shape, sourceCardName, controller, ctx: { ...ctx, resolvingCard: card }, pop: popStack }),
    resumeKey: KEEP_SACRIFICE_KEY,
    controller,
    mode: 'simultaneous'
  });
  if (!walked.request) return { handled: true, state: walked.state };
  // EDHREC — a SPELL that parks (Blasphemous Edict) has a card to file when
  // the walk settles, and the settle runs from the request's resumer with no
  // item on the stack: the card rides the request's payload so the resumer
  // (and the table's own completion, at two seats) can hand it to the
  // applier as `resolvingCard`. A trigger or ability carries none.
  const spell = (!card.isAbility && !card.isTrigger) ? card : null;
  const payload = { shape, ...(spell ? { resolvingCard: spell } : {}) };
  if (!hasContinuation(walked.request) && !begun) {
    // A trigger's two-seat request stays byte for byte what it always was.
    return { handled: true, requests: [spell ? { ...walked.request, payload: { ...(walked.request.payload || {}), ...payload } } : walked.request] };
  }
  const asked = walked.request;
  const seat = asked.audience ?? audiences.find(one => seatIsHuman(walked.state, one));
  const { pool } = keepSacrificeFor(walked.state, seat, shape);
  const keep = Number.isFinite(asked.sacrifice) ? null : Math.min(asked.keep ?? 0, pool.length);
  const sacrifice = Number.isFinite(asked.sacrifice) ? Math.min(asked.sacrifice, pool.length) : null;
  const popped = popStack(walked.state);
  return {
    handled: true,
    state: {
      ...popped,
      // `begun`: part of the resolution has already happened (the life those players
      // lost), so the request waits on that state and never on the one before it.
      pendingKeepSacrifice: { ...asked, ...(begun && seat ? { who: seat } : {}), keep, sacrifice, payload: spell || begun ? { ...(asked.payload || {}), ...payload } : { shape } },
      logHistory: [...popped.logHistory,
        Number.isFinite(sacrifice)
          ? `[${label}] "${card.name}" resolves — choose ${sacrifice} ${shape.filter}(s) to SACRIFICE.`
          : `[${label}] "${card.name}" resolves — choose ${keep} ${shape.filter}(s) to KEEP; the rest are sacrificed.`]
    }
  };
};

registerResumer(KEEP_SACRIFICE_KEY, (request, ctx) => {
  const shape = keepSacrificeShapeOf(request);
  const sourceCardName = request?.sourceCardName || 'request';
  return {
    decide: keepSacrificeDecide(shape, sourceCardName),
    settle: keepSacrificeSettle({
      shape,
      sourceCardName,
      controller: asSeat(request?.controller, 'player'),
      // EDHREC — the parked SPELL (Blasphemous Edict) is filed by this settle.
      ctx: { ...(ctx || {}), resolvingCard: request?.payload?.resolvingCard || null },
      pop: (state) => state
    })
  };
});

// ---------------------------------------------------------------------------
// 0.6.0 E10a / wave-4 4B — the villainous choice, one opponent at a time
// ---------------------------------------------------------------------------
//
// THE ORDER, READ FROM THE CURRENT RULES. "Face a Villainous Choice" is
// CR 701.55 in the current Comprehensive Rules (the number has moved between
// editions — this file used to cite 701.39, and 701.40 is another edition's;
// the rule is cited by NAME here and the number is the one that was current
// when this was written). 701.55d: "If more than one player is instructed to
// face a villainous choice, the entire process described in rule 701.55a is
// performed for each of those players one at a time in APNAP order. This is an
// exception to rule 608.2e." So this walk is `mode: 'sequential'` — each
// opponent's chosen option is CARRIED OUT before the next opponent chooses —
// and NOT the collect-then-settle-once shape the keep-sacrifice walk uses
// (that one is plain 608.2e/101.4). The exception is the whole point: a first
// opponent's discard is already in the graveyard when the second one weighs
// "that player discards a card" against the alternative.
const VILLAINOUS_KEY = 'villainousChoice';

/**
 * ONE option's mutations for ONE facing seat, or null when this rung cannot
 * serve the combination (a choice the opponent cannot make both halves of is
 * no choice at all — the whole trigger then falls through to the enactor).
 *
 * Wave-4 4B: the put-from-hand arm reads `seatIsAi`, not `side === 'ai'`. It
 * is the CONTROLLER's put ("you may put a Construct card from your hand onto
 * the battlefield"), resolved at APPLY time against the live hand because the
 * pre-draw may draw the very card that gets put — and any AI-played seat can
 * make that decision by policy, `ai2` and `ai3` included. A HUMAN controller
 * still refuses: choosing which card to put is a picker this rung has never
 * had, and inventing one for it would be the confident wrong answer.
 */
const villainousCompileOption = (state, atoms, { facing, controller }) => {
  const out = [];
  for (const a of atoms) {
    const side = a.who === 'facingOpponent' ? facing : controller;
    if (a.kind === 'discard') out.push({ type: 'DISCARD', controller: side, amount: a.amount || 1 });
    else if (a.kind === 'draw') out.push({ type: 'DRAW_CARDS', controller: side, amount: a.amount || 1 });
    else if (a.kind === 'life') out.push({ type: 'CHANGE_LIFE', target: side, amount: a.amount });   // 1E: lowercase (§0.4 M6)
    else if (a.kind === 'putFromHand' && seatIsAi(state, side)) {
      out.push({ type: 'PUT_FROM_HAND', controller: side, types: a.types || [], ...(a.tapped ? { tapped: true } : {}) });
    } else return null; // a combination this rung cannot serve — refuse whole
  }
  return out;
};

/**
 * 0.7.13 — SAY WHOSE "you" EACH OPTION MEANS.
 *
 * A villainous choice is printed in the CONTROLLER's second person, and the
 * player facing it is the one reading. "You may put a Construct card from your
 * hand onto the battlefield" is the villain's hand. Nothing on screen said so:
 * `ModalChoiceModal` shows labels verbatim (ModalChoiceModal.jsx:8), which is
 * right for a modal SPELL — where "you" IS the reader — and exactly inverted
 * here.
 *
 * Reported from a live game, and it cost the player that game: shown "That
 * player discards a card" against "you may put a … from your hand onto the
 * battlefield", they took the second one twice, handing the AI a free Demonic
 * Junker and a free 10/10 Metalwork Colossus. The AI board reached 18
 * permanents; the player went 30 -> 18 life.
 *
 * The actor is already known — `parseVillainousOption` tags the facing
 * opponent's atoms `facingOpponent` — so nothing is re-derived, and the raw
 * sentence is still shown beside the tag. It is PREFIXED rather than rewritten
 * because arbitrary oracle text cannot be re-pronouned mechanically.
 *
 * Wave-4 4B: in a POD the villain's half is named by PERSONA, because at three
 * opponents "the AI" identifies nobody. `faceLabel` is the chooser's
 * vocabulary everywhere else in this file, and the new string is gated on
 * `inPod` so the two-seat label is the printed one, byte for byte (§0.4 M14);
 * log lines keep `labelFor`'s stable tokens.
 */
const villainousLabels = (state, shape, controller) => {
  const villain = inPod(state, controller) ? faceLabel(state, controller).toUpperCase() : 'THE AI';
  const actorOf = (atoms) => (atoms.some(a => a.who === 'facingOpponent') ? 'YOU' : villain);
  return [`[${actorOf(shape.optA)}] ${shape.rawA}`, `[${actorOf(shape.optB)}] ${shape.rawB}`];
};

/**
 * Can this rung serve the choice THIS seat faces? A human facing needs BOTH
 * halves readable — a choice whose other half is "chaos ensues" is no choice
 * at all (Missy). An AI facing needs only A, which preserves the invariant
 * that a "you may put" B (the VILLAIN's benefit) is never handed over by
 * default. Asked of every audience seat BEFORE the walk starts, so an
 * unreadable option refuses the WHOLE trigger to the enactor exactly as it
 * did at two seats, rather than stranding a walk half-way.
 */
const villainousServesSeat = (state, shape, controller, seat) =>
  !!villainousCompileOption(state, shape.optA, { facing: seat, controller }) &&
  (!seatIsHuman(state, seat) || !!villainousCompileOption(state, shape.optB, { facing: seat, controller }));

// An option that is impossible can't be chosen (CR 608.2d): a counter is not
// taken off a permanent that has none.
const possibleOptions = (choice, state, source) => {
  const none = atom => atom.kind === 'removeOwnCounter' && !((normalizeCounters(findPermanent(state, source?.instanceId)?.card)[atom.counterType] || 0) > 0);
  const open = choice.options.map((_, i) => i).filter(i => !choice.options[i].some(none));
  return open.length === choice.options.length || !open.length ? choice
    : { ...choice, options: open.map(i => choice.options[i]), ...(choice.labels ? { labels: open.map(i => choice.labels[i]) } : {}) };
};

/**
 * The walk's two callbacks, shared by the rung and the resumer.
 *
 * The villain's own sentence before the choice (Dr. Eggman's "draw a card")
 * happens ONCE however many opponents then choose, and it has two carriers,
 * because the request the table already knows how to answer cannot grow a key:
 *
 *   `optionPre` — at ONE facing seat the pre-mutations ride INSIDE both option
 *     lists, exactly as they always have. That IS the two-player request, and
 *     the table's ordinary chooseOne branch applies the list it is handed —
 *     the engine's settle below never runs for it.
 *   `settlePre` — the settle's own copy, applied on the FIRST settle
 *     (`answers.length === batch.length` — nothing has been settled before
 *     this call), so it lands exactly once whichever seat answers first and
 *     whether or not a human parked the walk before it.
 */
const villainousWalk = ({ shape, sourceCardName, controller, optionPre = [], settlePre = [], ctx, pop }) => ({
  decide: (state, seat) => {
    const optA = villainousCompileOption(state, shape.optA, { facing: seat, controller }) || [];
    const optB = villainousCompileOption(state, shape.optB, { facing: seat, controller }) || [];
    if (seatIsHuman(state, seat)) {
      // chooseOne raised only from a trigger rung (E10a) — the disposal
      // question `impulse-exile-cluster.test.js` guards is settled by the
      // rung's own `card.isTrigger && card.originalCard` gate.
      return ask({
        type: 'chooseOne', who: 'player', sourceCardName,
        labels: villainousLabels(state, shape, controller),
        min: 1, max: 1,
        optionMutations: [[...optionPre, ...optA], [...optionPre, ...optB]]
      });
    }
    // 0.7.12 Z5 — the AI facing picks the cheaper option BY WHAT IT DOES, not
    // by the printed order: Davros prints the villain's benefit first, and an
    // AI that always took A handed its opponent a card every time.
    const takeB = !!villainousCompileOption(state, shape.optB, { facing: seat, controller }) &&
      villainousCostToFacing(shape.optB, seat, state) < villainousCostToFacing(shape.optA, seat, state);
    return takeB ? 1 : 0;
  },
  settle: (state, batch, { complete, answers } = {}) => {
    const first = (answers || batch || []).length === (batch || []).length;
    let cur = state;
    // Fix round 1, P1 — the seat is named by `theSeat`, NOT by `the ` +
    // `labelFor`. The rung runs inside `viewFor(state, seat)` whenever an AI
    // plays the human's chair (tableSeats.js `chairUpdate`), and every line it
    // writes there comes back through `swapLogLine`. That function's legacy
    // (player, ai) branch swaps the TOKENS first and the PROSE second, so a
    // line carrying `the PLAYER` is swapped TWICE and arrives inverted —
    // `davros-villainous-ai-facing` logged "the player faces …" one line above
    // "AI discards 1 card(s)". `theSeat` emits the two-seat prose
    // (`the player` / `the AI`) that the prose pass alone touches, and falls
    // back to the bare label for ai2/ai3, which the token pass alone touches.
    // Either way the line survives exactly one swap. §0.4 M14: the two-seat
    // string is `the AI faces …`, which is what this writes.
    //
    // Fix round 1, P4 — a seat that has left the game between answering and
    // the settle is neither named nor acted on (CR 800.4a). Unreachable while
    // the walk applies nothing with a prompt open, but the settle is also the
    // resumer's, and a resumed batch is rebuilt from a request that outlived
    // the state it was parked in.
    let once = first ? settlePre : [];
    batch.forEach(({ seat, answer }) => {
      if (isEliminated(cur, seat)) return;
      const takeB = answer === 1;
      const muts = villainousCompileOption(cur, takeB ? shape.optB : shape.optA, { facing: seat, controller }) || [];
      const raw = takeB ? shape.rawB : shape.rawA;
      cur = applyMutations(
        { ...cur, logHistory: [...(cur.logHistory || []), `[Trigger] "${sourceCardName}": ${theSeat(seat)} faces the villainous choice and takes "${raw}".`] },
        [...once, ...muts], controller, ctx);
      once = [];
    });
    // The villain's own sentence is the villain's, not the chooser's: it still
    // happens when every seat that was to choose has left.
    if (once.length) cur = applyMutations(cur, once, controller, ctx);
    return complete ? pop(cur) : cur;
  }
});

// The parked request carries the SHAPE, not the callbacks: a `resumeKey` is a
// string because the request lives in game state and has to survive JSON. Only
// a POD walk ever parks with a continuation, and a pod walk keeps its pre in
// `settlePre`; the item is still on the stack for the final settle to pop
// (3A's `chooseOne` + `resumeKey` intake leaves it there on purpose).
registerResumer(VILLAINOUS_KEY, (request, ctx) => villainousWalk({
  shape: request?.payload?.shape || { optA: [], optB: [], rawA: '', rawB: '' },
  sourceCardName: request?.sourceCardName || 'request',
  controller: asSeat(request?.controller, 'player'),
  settlePre: Array.isArray(request?.payload?.pre) ? request.payload.pre : [],
  ctx: { ...(ctx || {}), resolvingCard: null },
  pop: (state) => ({ ...state, stack: (state.stack || []).filter(s => s.instanceId !== request?.payload?.itemId) })
}));

/** The player-facing half of the same thing: what the window actually is. */
const selfImpulseLog = (shape, amount) => {
  const until = shape.duration === 'endOfNextTurn' ? 'the end of their next turn' : shape.duration === 'untilNextEndStep' ? 'their next end step' : 'the end of this turn';
  const verb = shape.verb === 'play' ? 'played' : 'cast';
  // EDHREC cluster 555 — no window (Runestone Caverns' "You may play them").
  if (shape.duration === 'unbounded') return `exiles the top ${amount} of their library; those cards may be ${verb} for as long as they remain exiled.`;
  return `exiles the top ${amount} of their library; those cards may be ${verb} until ${until}.`;
};

// "You may exile that many cards from the top of your library" (Virtue of
// Courage; Harnesser of Storms): a person is asked before any card is seen.
const asksImpulse = (ability, state, controller, amount) => amount > 0 && seatIsHuman(state, controller) &&
  !!ability.effects.find(e => e.kind === 'exileTopSelf')?.optional;
const impulseQuestion = (original, amount, mutations) => ({ handled: true, requests: [{ type: 'chooseOne', who: 'player', sourceCardName: original.name,
  labels: [`Exile the top ${amount === 1 ? 'card' : `${amount} cards`} of your library`, 'Exile nothing'], min: 1, max: 1, optionMutations: [mutations, []] }] });

const SEARCH_SLOT_LABELS = {
  battlefield: 'To Battlefield',
  hand: 'To Hand',
  top: 'On Top of Library',
  graveyard: 'To Graveyard',
  // EDHREC cluster 315 — Praetor's Grasp and Hoarding Broodlord.
  exile: 'Exile Face Down (you may play it)'
};

/**
 * The AI's tutor (0.3.4 V1). It has no picker, so it chooses here.
 *
 * Heuristic, stated plainly because a tutor that picks badly is worse than one
 * that picks predictably: for a LAND search take a basic it is missing from
 * its commander's colours, else any legal land; for anything else take the
 * highest mana value it can find, on the theory that a tutor is spent on the
 * biggest thing available. It is not clever, but it is deterministic and it
 * never picks an illegal card.
 */
// 0.4.3 Z1 — the SEARCHER is now a parameter rather than "the AI, because the
// AI controls this spell". Path to Exile's search is performed by whoever
// controlled the exiled creature, which is not in general the caster, so the
// zone keys have to follow the searcher while the spell itself still goes to
// its own owner's graveyard (`finishAiSearch` already routes through ownerOf).
// EDHREC cluster 315 — `owner`, whose library is searched: the searcher's
// own, or the target opponent's (Bribery). A search of another player's
// library is not that player searching theirs, so only the searcher's own
// search is recorded (LIBRARY_SEARCHED).
// EDHREC cluster 323 — an impulse's tokens for the kinds of card it exiles
// (Bonehoard Dracosaur), read off the library's top before it is exiled.
const exiledTailFor = (state, controller, shape) => {
  const top = (state[zoneKey(controller, 'Library')] || []).slice(0, Number(shape.amount) || 0);
  return (shape.tail || []).filter(t => !t.ifExiled || top.some(c => (t.ifExiled === 'land') === /\bland\b/i.test(c.typeLine || '')));
};

const resolveAiSearch = (state, item, spec, ctx = {}, searcher = 'ai', owner = searcher) => {
  const card = item.card;
  const Z = {
    library: zoneKey(owner, 'Library'), hand: zoneKey(searcher, 'Hand'), graveyard: zoneKey(searcher, 'Graveyard'),
    battlefield: zoneKey(searcher, 'Battlefield'), life: zoneKey(searcher, 'Life'), label: labelFor(searcher),
    exile: zoneKey(owner, 'Exile'), whose: owner === searcher ? 'their' : `${labelFor(owner)}'s`
  };
  // EDHREC cluster 319 — under Opposition Agent the searching player is the
  // library's owner and its controller only chooses.
  const searched = owner === searcher || spec.agent ? [{type:'LIBRARY_SEARCHED',controller:owner}] : [];
  const searchingSeat = spec.agent ? owner : searcher;
  let popped = { ...state, stack: (state.stack || []).filter(s => s.instanceId !== item.instanceId) };
  const library = popped[Z.library] || [];
  const admits = (c) => matchesSearchFilter(c, spec.filter,computeStatics(state)) &&
    (spec.destination !== 'battlefield' || !isAura(c) || auraEntryPlan(state, c, searcher).status !== 'blocked');
  // EDHREC cluster 107 — "library and/or graveyard" (Finale of Devastation):
  // the searcher's graveyard is a second pool for the same pick.
  const fromGraveyard = (spec.zones || []).includes('graveyard') ? (popped[Z.graveyard] || []).filter(admits) : [];
  // EDHREC cluster 316 — Aven Mindcensor's top four, Ashiok's lock (engine/searchHosers.js).
  const limit = searchLimitOf(popped, searchingSeat, owner, item.controller);
  const legal = [...searchableCards(popped, searchingSeat, owner, item.controller).filter(admits), ...fromGraveyard];
  const logs = [...popped.logHistory, ...(limit ? [searchLimitLine(limit, labelFor(searchingSeat))] : [])];

  // The life-loss instruction still happens when no card can be found.
  if (spec.lifeCost > 0) {
    popped = applyMutations({ ...popped, logHistory: logs.splice(0, logs.length) },
      [{ type: 'CHANGE_LIFE', target: searcher, amount: -spec.lifeCost }], item.controller, ctx);
    logs.push(...popped.logHistory);
  }

  if (legal.length === 0) {
    logs.push(`"${card.name}" resolves, but ${possessive(owner)} library has no legal card to find.`);
    logs.push(`${labelFor(owner)} shuffles their library.`);
    popped=applyMutations({...popped,logHistory:logs.splice(0,logs.length)},searched,searcher,ctx);logs.push(...popped.logHistory);
    return finishAiSearch({ ...popped, [Z.library]: shuffle(library) }, item, logs, ctx, spec.afterSearchEffects);
  }

  // 0.6.0 E4 — "up to N" (Buried Alive): pick up to spec.amount with the same
  // heuristic per pick — lands prefer a name not already on the field,
  // anything else takes the biggest mana value first. EDHREC cluster 107 —
  // the policy lives in engine/searchPolicy.js, shared with the applier that
  // performs a seat's search as a pre-atom; "any number" takes every legal card.
  const picks = policySearchPicks(popped, searcher, legal, spec);

  const pickedIds = new Set(picks.map(c => c.instanceId));
  const graveyardPicks = picks.filter(c => fromGraveyard.some(g => g.instanceId === c.instanceId));
  if (spec.destination === 'battlefield' && picks.some(shouldDeferLibraryEntry)) {
    // The entry funnel lifts a graveyard pick out of the graveyard itself
    // (`alsoGraveyard`), so the pile is handed over intact.
    return completeLibraryEntry({...popped, logHistory: logs}, {
      controller: searcher, assignments: {battlefield: picks},
      newLibrary: shuffle(library.filter(card => !pickedIds.has(card.instanceId))),
      request: {card, newStack: popped.stack, reveal: spec.reveal, afterSearchEffects:spec.afterSearchEffects, libraryOwner: owner,
        spellController:item.controller,exileOnResolve:ctx.exileOnResolve,rebound:ctx.rebound,
        targetCardId:ctx.targetCardId,targetEnteredAt:ctx.targetEnteredAt,
        ...(graveyardPicks.length ? {alsoGraveyard: true} : {}),
        slotConfig: [{id: 'battlefield', tapped: !!spec.tapped}]}
    }, ctx);
  }
  // A pick from the graveyard leaves it here; the library shuffle below never sees it.
  if (graveyardPicks.length > 0) {
    popped = { ...popped, [Z.graveyard]: (popped[Z.graveyard] || []).filter(c => !pickedIds.has(c.instanceId)) };
    graveyardPicks.forEach(c => logs.push(`${Z.label} takes "${c.name}" from their graveyard.`));
  }
  popped=applyMutations({...popped,logHistory:logs.splice(0,logs.length)},searched,searcher,ctx);logs.push(...popped.logHistory);
  let updated = { ...popped, [Z.library]: shuffle(library.filter(c => !pickedIds.has(c.instanceId))) };

  for (const pick of picks) {
    if (spec.reveal) logs.push(`${Z.label} reveals "${pick.name}" from their library.`);
    // EDHREC cluster 314 — a land find may have a destination of its own.
    const placed = searchPlacementOf(spec, pick);
    if (placed.destination === 'battlefield') {
      // 6A (found by the wave-6 pod probe, a pre-existing defect) — the
      // entry funnel gets the lines so far HANDED OFF (`logs.splice`, the
      // pattern every mutations.js site uses), not a state still carrying
      // the WHOLE game log: on the first pick `updated` was `popped` with
      // its full `logHistory`, `enterBattlefield` appended to that, and the
      // push below copied the entire history into `logs` a second time —
      // every AI-resolved search-to-battlefield (Farseek, Rampant Growth,
      // Cultivate…) doubled the game log, and for a chair the copy came
      // back RELABELLED through `chairUpdate`. Pinned in
      // `__tests__/ai-search-log.test.js`; no deterministic scenario
      // reaches this rung, so the seven baseline logs are unchanged.
      updated = enterBattlefield({ ...updated, logHistory: logs.splice(0, logs.length) }, pick, searcher, ctx, { tapped: placed.tapped, summoningSickness: true,
        ...(spec.entryCounters ? { entryCounters: spec.entryCounters } : {}) });
      logs.push(...(updated.logHistory || []));
      updated = { ...updated, logHistory: [] };
      logs.push(`${Z.label} searches ${Z.whose} library and puts "${pick.name}" onto the battlefield${placed.tapped ? ' tapped' : ''}.`);
    } else if (placed.destination === 'exile') {
      // EDHREC cluster 315 — face down in its owner's exile, seen by its
      // searcher only (engine/hideaway.js), and playable by them while it
      // stays exiled; the log never names it.
      const source = card.originalCard || card, sourceName = source.name;
      // EDHREC cluster 319 — Opposition Agent's exile: face up, playable by its controller.
      updated[Z.exile] = [...(updated[Z.exile] || []), { ...(spec.faceDown ? hiddenAwayCard(pick, source.instanceId, searcher) : pick),
        ...(spec.agent ? { castPermission: agentPermission(spec.agent) } : spec.exilePlay ? { castPermission: searchExilePermission(state, spec, searcher, sourceName) } : {}) }];
      // EDHREC cluster 543 — a card exiled face up is named (Ugin, Eye of the Storms).
      logs.push(spec.agent ? agentExileLine(spec.agent, owner, pick) : spec.freeThisTurn ? `${Z.label} searches ${Z.whose} library and exiles "${pick.name}" ("${sourceName}").`
        : `${Z.label} searches ${Z.whose} library and exiles a card${spec.faceDown ? ' face down' : ''} ("${sourceName}").`);
    } else if (placed.destination === 'hand') {
      updated[Z.hand] = [...(updated[Z.hand] || []), pick];
      logs.push(`${Z.label} searches their library and puts a card into their hand.`);
    } else if (placed.destination === 'top') {
      updated[Z.library] = [pick, ...updated[Z.library]];
      logs.push(`${Z.label} searches their library and puts a card on top.`);
    } else if (placed.destination === 'graveyard') {
      updated[Z.graveyard] = [...(updated[Z.graveyard] || []), pick];
      logs.push(`${Z.label} searches their library and puts "${pick.name}" into their graveyard.`);
    }
  }
  logs.push(`${labelFor(owner)} shuffles their library.`);
  return finishAiSearch(updated, item, logs, { ...ctx, ...(picks.length === 1 ? { foundId: picks[0].instanceId } : {}) }, spec.afterSearchEffects);
};

/** The searching card itself then goes where a resolved spell normally goes. */
const finishAiSearch = (state, item, logs, ctx, afterSearchEffects) =>
  finishSearchSpell({...state,logHistory:logs},item.card,item.controller,afterSearchEffects,ctx);

// Fizzle rule (0.2.2 Q4): a targeted spell whose chosen targets are ALL gone
// or illegal when it resolves is countered by the game rules — it goes to the
// graveyard with a log line instead of letting the enactor guess. Checks both
// the single-target legacy field and the Q4 multi-target array.
/**
 * 0.7.12 Z5 — what one villainous-choice OPTION costs the player FACING it.
 *
 * The facing side picks the option that hurts it least, and until now the AI
 * "picked" by taking whichever was printed first. That happened to be right for
 * Dr. Eggman and is wrong for Davros, Dalek Creator, whose options are printed
 * in the opposite order — so the AI kept choosing "you draw a card" and handing
 * its opponent free cards.
 *
 * Scored in cards, over the closed set of atoms `compileOption` can serve
 * (discard / draw / life / putFromHand) — anything wider is refused a rung
 * earlier, so there is no unknown atom to guess at here. Deliberately crude:
 * this is a tie-breaker between two printed options, not an evaluation
 * function, and the one judgement it encodes is the one every player makes —
 * discarding from an EMPTY hand is free, so take it.
 */
const villainousCostToFacing = (atoms, facing, state) => {
  const handKey = zoneKey(facing, 'Hand');
  const handSize = (state?.[handKey] || []).length;
  return (atoms || []).reduce((cost, a) => {
    const onFacing = a.who === 'facingOpponent';
    const amount = a.amount ?? 1;
    // Discarding is card-for-card with letting the villain draw, so the two
    // tie on a naive count — and Davros is exactly that tie. Broken toward the
    // discard, because the two cards are not worth the same: the facing player
    // CHOOSES which of its own to pitch (its worst), while the card the villain
    // draws is one it did not have. An empty hand still scores zero, which is
    // the case that actually matters.
    if (a.kind === 'discard') return cost + (onFacing ? Math.min(amount, handSize) * 0.75 : -amount);
    if (a.kind === 'draw') return cost + (onFacing ? -amount : amount);
    // "Lose 3 life" is a real cost but not a card; a life point is worth well
    // under a card, and rating them equal would make any life clause dominate.
    if (a.kind === 'life') return cost + (onFacing ? Math.max(0, -amount) * 0.25 : 0);
    // The villain deploying a permanent for free is the worst outcome on offer,
    // which is the judgement the original "never grant it" comment encoded.
    if (a.kind === 'putFromHand') return cost + (onFacing ? 0 : 3);
    return cost;
  }, 0);
};

const playerTargetText = (item) => String(item?.card?.ability?.raw || item?.card?.rulesText || item?.card?.originalCard?.rulesText || '');
/** Is this an item whose text can aim at a player, with no target reader of the engine's own? */
const unreadPlayerTarget = (item) => {
  const card = item?.card;
  if (!card || !/\btarget (?:player|opponent)\b|\bany (?:other )?target\b|\btarget\b[^.]*\bor (?:player|opponent)\b/i.test(playerTargetText(item))) return false;
  return card.isAbility || card.isTrigger ? !card.ability
    : !compiledSpellTargetSpec(card) && !sequencedSpellTargetSpecs(card);
};

const allTargetsInvalid = (state, item) => {
  if (Array.isArray(item.chosenModes)) {
    const specs = modalTargetSpecs(item.card) || [];
    const targets = (item.modeTargets || []).filter(t => item.chosenModes.includes(t.mode) && specs[t.mode]);
    // EDHREC cluster 509 — a slotted mode's record by its place in that mode.
    return targets.length > 0 && targets.every(t => !modalRecordLegal(state,
      modeSlotSpec(specs[t.mode], targets.filter(o => o.mode === t.mode).indexOf(t)), item.card, item.controller, t));
  }
  if (Array.isArray(item.targetGroups) && !item.card?.isAbility && !item.card?.isTrigger && spellSlots(item.card)) {
    const specs = groupedTargetSpecs(item.card);
    return item.targetGroups.length > 0 && !item.targetGroups.some(g => groupedTargetLegal(state, specs, item.controller, item.targetGroups, g));
  }
  const ids = item.targetCardIds && item.targetCardIds.length > 0
    ? item.targetCardIds
    : (item.targetCardId ? [item.targetCardId] : []);
  // A counted number of graveyard cards was looked at where it is read (Victimize).
  if (!item.card?.isAbility && !item.card?.isTrigger && graveyardVariableSpec(item.card)?.counted) return false;
  if (ids.length === 0) return isAura(item.card) && !item.card.isAbility && !item.card.isTrigger && enchantScope(item.card) !== 'player';
  // EDHREC cluster 152 — Gilded Drake's "This ability still resolves if its
  // target becomes illegal": its own arm resolves it either way.
  if (item.card?.ability?.effects?.some(e => e.kind === 'exchangeSelfWithTarget')) return false;
  // Round-3 game (2026-09-18) — a PERMANENT spell with no cast-time target of
  // its own (Angel of Finality: "When this creature enters, exile all cards
  // from target player's graveyard") carrying an id a model seat meant for its
  // entry trigger: the creature itself fizzled into the graveyard. The
  // executor keeps such an id as an entry hint now; a stray one that still
  // arrives here never fizzles the permanent.
  if (!item.card?.isAbility && !item.card?.isTrigger && isPermanentCard(item.card) && !isAura(item.card) &&
      !compiledSpellTargetSpec(item.card) && !fixedSpellTargetSpec(item.card, state, item.controller)) return false;
  // Play report 2026-09-22 — a targeted reanimation SPELL (Zombify, Unburial
  // Rites) names a card in a GRAVEYARD. The battlefield search below cannot
  // find one, so every such target read as gone and a model seat's Zombify
  // fizzled with its Archon of Cruelty still in the pile. The target is
  // illegal only when it is no longer in the pool the spell reaches.
  if (targetedReanimateSpell(item.card)) {
    const pool = reanimateCandidates(state, item.card, item.controller);
    return !ids.some(id => pool.some(c => c.instanceId === id));
  }
  const onStack = (id) =>
    (state.stack || []).some(s => s.instanceId !== item.instanceId &&
      (s.instanceId === id || s.card?.instanceId === id));
  return ids.every(id => {
    if (onStack(id)) return false; // counterspell targets live on the stack
    if (carriedReturn(item.card?.ability)) return false; // a graveyard card: its rung looks
    { const seats = compiledSpellTargetSpec(item.card);
      if (seats?.zone === 'players') return !legalPlayerTargets(state, item.controller, item.card).includes(id) || (!!seats.opponentOnly && id === item.controller); }
    // EDHREC cluster 266 — a spell's damage aimed at any target
    // (Electrodominance's creature, planeswalker or player): legal while the
    // damage zone still offers it to its controller.
    const damageSpec = !item.card?.isAbility && !item.card?.isTrigger ? compiledSpellTargetSpec(item.card) : null;
    const cardSpec = damageSpec || (item.card?.isAbility && item.card.ability ? triggerTargetSpec(item.card.ability, item.card.originalCard || null) : null);
    if (cardSpec?.zone === 'graveyard') return !zoneTargetLegal(state, { ...cardSpec, sourceCard: item.card.originalCard || item.card }, item.controller, id);
    if (cardSpec?.zone === 'damageTargets') return !zoneTargetLegal(state, { ...cardSpec, sourceCard: item.card.originalCard || item.card }, item.controller, id);
    // EDHREC cluster 120 — a trigger or ability aimed at a PLAYER (Endurance's
    // "up to one target player") names a seat, never a permanent: legal while
    // that seat may still be targeted.
    if (isSeatId(id) && (item.card?.isTrigger || item.card?.isAbility) &&
        (item.card.ability ? triggerTargetSpec(item.card.ability) : null)?.zone === 'players') return !legalPlayerTargets(state, item.controller, item.card).includes(id);
    // Play report 2026-11-29 — a model seat that names a PLAYER for an ability
    // whose player target its own rung reads as it resolves (Chaos Wand's
    // "Target opponent exiles cards …"): a seat does not leave the way a
    // permanent does, so the id is no reason to fizzle — only a player who
    // has left the game, can't be targeted now, or is the controller of a
    // "target opponent" ability is.
    { const text = String(item.card?.ability?.raw || item.card?.rulesText || '');
      const own = isSeatId(id) && (item.card?.isTrigger || item.card?.isAbility) && item.card.ability ? triggerTargetSpec(item.card.ability, item.card.originalCard || null) : null;
      // …and a face aimed at by an ability whose spec is the damage zone, on
      // an item that carries no announcement (one put on the stack by an
      // older build): legal while that zone still offers the seat.
      if (own?.zone === 'damageTargets') return !zoneTargetLegal(state, { ...own, sourceCard: item.card.originalCard || item.card }, item.controller, id);
      if (isSeatId(id) && (item.card?.isTrigger || item.card?.isAbility) && item.card.ability && !own &&
          /\btarget (?:player|opponent)\b/i.test(text))
        return isEliminated(state, id) || !legalPlayerTargets(state, item.controller, item.card).includes(id) ||
          (!/\btarget player\b/i.test(text) && id === item.controller); }
    // A card no reader above can read, aimed at a player ("target opponent
    // reveals their hand", "3 damage to any target"): the search below looks
    // for a permanent, so it called every such player gone and the card did
    // nothing. Legal while that player may be targeted.
    if (isSeatId(id) && unreadPlayerTarget(item)) {
      const text = playerTargetText(item);
      return isEliminated(state, id) || !legalPlayerTargets(state, item.controller, item.card?.originalCard || item.card).includes(id) ||
        (id === item.controller && !/\btarget player\b|\bany (?:other )?target\b|\bor player\b/i.test(text));
    }
    // EDHREC cluster 511 — Soul's Fire's "any target" aimed at a player: legal
    // while the damage zone still offers that seat (CR 608.2b reads each target).
    { const anySpec = isSeatId(id) && !item.card?.isAbility && !item.card?.isTrigger ? sequencedSpellTargetSpecs(item.card)?.find(s => s.zone === 'damageTargets') : null;
      if (anySpec) return !sequencedTargetLegal(state, anySpec, id, item.card, item.controller); }
    // Wave-1 1E — on ANY seat's battlefield, with the seat that holds it.
    const found = findPermanent(state, id);
    if (!found) return true;
    if (item.spellTargetEnteredAt !== undefined && (found.card.enteredAt ?? null) !== item.spellTargetEnteredAt) return true;
    if(item.card?.ability?.effects?.some(e=>['targetGrant','targetTypeGrant','targetAnimation','combatShield','fight'].includes(e.kind)) && Object.hasOwn(item,'targetEnteredAt') &&
      (found.card.enteredAt??null)!==item.targetEnteredAt)return true;
    if(item.zoneTargetAnnounced&&announcedTriggerSpec(item)?.entryIdentity&&Object.hasOwn(item,'targetEnteredAt')&&
      (found.card.enteredAt??null)!==item.targetEnteredAt)return true;
    // Illegal-now (hexproof/shroud granted since cast, protection) also fizzles.
    // 0.6.3 H4 — computed from the board AS IT IS NOW, which is the whole point
    // of this check: an Equipment bolted onto the target in response is exactly
    // the case "granted since cast" was written for, and until the map was
    // threaded it was the one case it could not see.
    // 0.6.3 H6b — the SOURCE, not the stack item's card. For an ability the
    // item wraps a synthetic "<source> Ability" with `manaCost: ''`, so
    // cardColors() reads [] and protection from a colour never bit at
    // resolution — the activation gate refused a target that this then let
    // through. Measured: AI Piper of the Swarm ({1}{B}, black) took control of
    // Chameleon Colossus, which has protection from black. CR 608.2b: this is
    // exactly where protection GRANTED after activation has to fizzle it.
    const originalSource = item.card?.originalCard || item.card;
    const currentSource = item.card?.ability?.keyword==='equip' && findPermanent(state,originalSource.instanceId)?.card;
    const source = currentSource && (currentSource.enteredAt??null)===(originalSource.enteredAt??null) ? currentSource : originalSource;
    if(item.card?.ability?.keyword==='equip' && item.equipTargetEnteredAt!==undefined &&
      (found.card.enteredAt??null)!==item.equipTargetEnteredAt)return true;
    const statics = computeStatics(state);
    if(isAura(item.card)&&!item.card.isAbility&&!item.card.isTrigger&&enchantScope(item.card)!=='player'&&
      (found.card.phasedOut||!canEnchant(item.card,found.card,statics,{state,auraController:item.controller,hostController:found.seat})))return true;
    // … with the X it was cast or activated for ("with mana value X", CR 608.2b).
    const spec = item.card?.ability && !sequencedTargetSpecs(item.card.ability)
      ? item.card.isAbility ? aimWithX(triggerTargetSpec(item.card.ability, source), source, item.xValue ?? paidCostX(item.card.ability, item.costPaid)) : triggerTargetSpec(item.card.ability, source)
      : !item.card?.isAbility && !item.card?.isTrigger && !item.chosenModes
        ? aimWithX(compiledSpellTargetSpec(item.card) || getEffectTargetSpec(item.card), source, item.card?.xValue) : null;
    if (spec && spec.zone !== 'stack' && (!spec.legal(found.card, statics, state, item.controller, source) ||
        ((spec.ownSideOnly || spec.side === 'own') && found.seat !== item.controller) ||
        (spec.opponentOnly && found.seat === item.controller) ||
        (spec.targetSeat && found.seat !== spec.targetSeat))) return true;
    return !canTarget(source, item.controller, found.card, found.seat, statics);
  });
};

/**
 * 0.6.4 J1/J3 — "any target" is one question, so it gets one answer.
 *
 * CR 115.4: "any target" means a creature, a planeswalker, or a player. Every
 * rung that can deliver damage to it now builds its option list here, because
 * the alternative is what 0.6.0 E7b left behind — one rung that knew the shape
 * and six cards that could not reach it.
 *
 * The permanents are filtered by `canTarget`. Before 0.6.4 this list was every
 * creature on both battlefields with no legality call at all, which made it the
 * only targeting site in the engine that did not ask the layer 0.6.3 H4 built:
 * measured, Warstorm Surge offered shroud and hexproof creatures and offered no
 * planeswalker at all.
 *
 * `source` is the permanent DEALING the damage, which is not always the card
 * that triggered — Warstorm Surge says "IT deals damage equal to its power",
 * meaning the creature that entered. Protection from a colour is measured
 * against that, and 0.6.3 H6b is the reason it is a parameter: the stack item
 * wraps a synthetic ability card with `manaCost: ''`, so reading colours off the
 * item lets every protection through.
 */
// "Counter target spell. Create X …, where X is that spell's mana value": the
// spell aimed at is what X is read from (CR 608.2h).
const sizedByCounteredSpell = (state, ability, targetId) => {
  const effects = ability?.effects || [];
  if (!effects.some(e => e.kind === 'counterSpell') || !effects.some(e => e.xFrom?.kind === 'subjectMv')) return {};
  const aimed = (state.stack || []).find(i => i.instanceId === targetId)?.card;
  return aimed ? { subject: aimed } : {};
};

/**
 * 0.6.4 J3b — how much damage a served "any target" clause actually deals.
 *
 * A flat amount is itself. A counted X is evaluated against the CONTROLLER's
 * battlefield at resolution, which is when the count is real — Scourge of
 * Valkas is "X is the number of Dragons you control", and a Dragon that died in
 * response has to be gone from that number.
 *
 * Returns null when the shape carries neither, so a caller cannot accidentally
 * deal NaN — 0.6.2 already paid for that mistake once, when a non-finite amount
 * became a mutation the applier's own guard silently swallowed and the card
 * reported success while doing nothing.
 */
const anyTargetDamageAmount = (shape, state, controller, item = null) => {
  if (!shape) return null;
  // EDHREC cluster 385 — metalcraft's larger amount (Galvanic Blast), read as it resolves.
  if (Number.isFinite(shape.amount)) return shape.insteadIf && evaluateCondition(state, shape.insteadIf, controller, item?.card?.originalCard || item?.card) ? shape.insteadAmount : shape.amount;
  if (shape.xCount) {
    const field = state[zoneKey(controller, 'Battlefield')];
    return countXPermanents(shape.xCount, field || []);
  }
  // 0.6.4 J3b — sized by what the COST consumed (Bosh, Iron Golem). The stack
  // item carries it because by now the artifact is a graveyard card and no
  // board scan can answer. No record means no number: refuse rather than
  // invent one, which is the whole reason the amount travels at all.
  if (shape.fromCost === 'sacrificedMv') {
    const sacrificed = item?.costPaid?.sacrificed || [];
    if (sacrificed.length === 0) return null;
    return sacrificed.reduce((best, c) => Math.max(best, Number(c.manaValue ?? c.cmc) || 0), 0);
  }
  // EDHREC cluster 547 — the life its controller gained this turn (Sorin,
  // Ravenous Neonate's −1), read off the turn's ledger as it resolves.
  if (shape.lifeGained) return Math.max(0, Number(state.lifeGainedThisTurn?.[controller]) || 0);
  // EDHREC cluster 551 — the times the ability's source has mutated, as it is now (engine/mutate.js).
  if (shape.timesMutated) {
    const source = item?.card?.originalCard || null;
    return mutateCountOf((source && findPermanent(state, source.instanceId)?.card) || source);
  }
  // EDHREC cluster 266 — a spell's own X (Blaze), as it was cast.
  if (shape.spellX) {
    const x = Number(item?.card?.xValue);
    return Number.isFinite(x) ? Math.max(0, x) : null;
  }
  // EDHREC cluster 141 — "that much" (Wrathful Red Dragon): the number the
  // trigger's event carried; a trigger with no event has none.
  if (shape.eventAmount) {
    const trigger = item?.triggerContext;
    const n = trigger ? eventAmountOf(trigger.eventType, trigger.payload, item.card?.ability) : null;
    return Number.isFinite(n) ? n : null;
  }
  // EDHREC cluster 158 — Kaervek: the mana value of the spell whose cast
  // fired the trigger (its X included).
  if (shape.subjectMv) {
    const subject = item?.triggerContext?.subject;
    return subject ? Math.max(0, (Number(subject.cmc) || 0) + (Number(subject.xValue) || 0)) : null;
  }
  // EDHREC cluster 140 — Fling and Kazuul's Fury: "damage equal to the
  // sacrificed creature's power", as it was at payment.
  if (shape.fromCost === 'sacrificedPower' || shape.fromCost === 'sacrificedToughness') {
    const sacrificed = item?.costPaid?.sacrificed || [];
    const stat = shape.fromCost === 'sacrificedPower' ? 'power' : 'toughness';
    if (sacrificed.length === 0 || sacrificed.some(c => !Number.isFinite(c[stat]))) return null;
    return Math.max(0, sacrificed.reduce((n, c) => n + c[stat], 0));
  }
  return null;
};

// CR 601.2c — the target was named as the spell was cast: the option that deals
// the damage to it, so nobody is asked again.
const announcedOption = (options, item) => item.targetCardId
  ? options.find(o => o.muts.some(m => (m.type === 'DAMAGE_CREATURE' ? m.cardId : m.type === 'CHANGE_LIFE' && m.isDamage ? m.target : null) === item.targetCardId)) || null : null;

const anyTargetDamageOptions = (state, { source, controller, amount, targetingSource = source, playersAndWalkers = false, sourceSide = controller, excludeType = null, opponentsOnly = false, excludeId = null, opponentFaces = false }) => {
  // 3E — every LIVE opponent's face leads the menu, in turn order after the
  // controller; in a pod each face is labelled by its persona short and its
  // log name is the seat's token. At one opponent the label, the `who` and
  // the order are today's exactly.
  const opponents = opponentsOf(state, controller);
  const pod = opponents.length > 1;
  const statics = computeStatics(state);
  // 0.8.4 S18 — a player with protection from everything can't be targeted
  // (CR 702.16h): that face is not on the menu, for the human's chooser
  // and the AI's policy alike. Each option is tagged with what it is so
  // `aiAnyTargetPick` can prefer the face, then a permanent, and only then
  // the AI's own face — never "itself" merely because it came first.
  const faceOk = (side) => legalPlayerTargets(state, controller, targetingSource).includes(side);
  const sideOf = (c) => seatOfPermanent(state, c.instanceId);
  // The two-seat menu listed the AI's board before the player's, and the
  // option labels are pinned in that order — so the `player` seat's board is
  // walked LAST and every other seat's in seat order. Keyed on the seat ID,
  // not on `turnOrder`'s direction or the seat's kind: a two-seat state that
  // carries `turnOrder: ['ai','player']`, or an AI in the human's chair,
  // still lists the AI's board first. 3E re-orders the menu per seat.
  const seated = seatsOf(state);
  const menuOrder = [...seated.filter(s => s !== 'player'), ...seated.filter(s => s === 'player')];
  const permanents = menuOrder
    .flatMap(seat => state[zoneKey(seat, 'Battlefield')] || [])
    .filter(c => {
    const type = String(c.typeLine || '').toLowerCase();
    if (playersAndWalkers && !type.includes('planeswalker')) return false;
    if (!type.includes('creature') && !type.includes('planeswalker')) return false;
    // EDHREC cluster 141 — "any target that isn't a Dragon".
    if (excludeType && creatureTypeNames(c, statics).some(t => t.toLowerCase() === String(excludeType).toLowerCase())) return false;
    // EDHREC cluster 429 — "a creature an opponent controls, or planeswalker an opponent controls" (All Will Be One).
    if (opponentsOnly && sideOf(c) === controller) return false;
    // EDHREC cluster 489 — "any other target": never the creature dealing it (Pain for All).
    if (excludeId && c.instanceId === excludeId) return false;
    return canTarget(targetingSource, controller, c, sideOf(c), statics);
  });
  // All three options are DAMAGE (the clause says "deals N damage"), so each
  // is tagged for the CR 614.6 damage-replacement layer.
  const srcSnap = source
    ? { ...source }
    : null;
  return [
    ...opponents.filter(faceOk).map(seat => ({
      label: `Deal ${amount} to ${pod ? faceLabel(state, seat) : theSeat(seat)}`,
      face: 'opponent', seat, who: pod ? theSeat(seat) : 'the player',
      // Wave-1 1E — a LOWERCASE seat id (§0.4 M6): the capitalised token in a
      // third seat's view charged the human.
      muts: [{ type: 'CHANGE_LIFE', target: seat, amount: -amount,
        isDamage: true, sourceCard: srcSnap, sourceSide }]
    })),
    // ONE mutation for both permanent types: DAMAGE_CREATURE dispatches on the
    // victim's type and takes loyalty off a walker per CR 306.8 (0.6.4 J2).
    ...permanents.map(c => ({
      label: `Deal ${amount} to "${c.name}"`,
      permanent: true, own: sideOf(c) === controller, who: `"${c.name}"`,
      muts: [{ type: 'DAMAGE_CREATURE', cardId: c.instanceId, amount, sourceName: source?.name,
        sourceCard: srcSnap, sourceSide }]
    })),
    ...(faceOk(controller) && !opponentsOnly && !opponentFaces ? [{
      label: `Deal ${amount} to yourself`,
      face: 'self', who: 'itself',
      muts: [{ type: 'CHANGE_LIFE', target: controller, amount: -amount,
        isDamage: true, sourceCard: srcSnap, sourceSide }]
    }] : [])
  ];
};

/**
 * 0.8.4 S18 — the AI's any-target policy, stated once: the opponent's face
 * when it may be targeted, otherwise one of the OPPONENT's permanents (the
 * menu lists the AI's own first, which never mattered while the face led
 * it), otherwise its own, otherwise its own face (the one legal target left). With NO option at all the ability has no
 * legal target and resolves doing nothing — `null`, which every site logs.
 *
 * 3E — with several opponents' faces on the menu the one `chooseOpponent`
 * names for `damage` is taken (lowest life); with one face it is that face,
 * as it always was, and the policy is not consulted.
 */
const aiAnyTargetPick = (options, state = null, controller = null) => {
  const faces = options.filter(o => o.face === 'opponent');
  const preferred = faces.length > 1 && state
    ? chooseOpponent(state, controller, { purpose: 'damage', candidates: faces.map(o => o.seat) })
    : null;
  return (preferred && faces.find(o => o.seat === preferred)) ||
    faces[0] ||
    options.find(o => o.permanent && !o.own) ||
    options.find(o => o.permanent) ||
    options[options.length - 1] || null;
};

/**
 * 0.8.4 S16 — copying a spell on the stack: Dualcaster Mage's trigger,
 * Reflections of Littjara's cast trigger, Twincast and Narset's Reversal.
 *
 * One rung for the three arms (a targeted trigger, a subject trigger, a
 * spell), because the decision is the same in each: WHICH spell (the target,
 * the cast event's own id, or the top of the stack), then "you may choose new
 * targets for the copy". The AI's policy is deterministic and stated: it keeps
 * the original targets unless the spell is harmful removal aimed at the
 * copier's own permanent, in which case the copy is aimed at the opponent's
 * most expensive legal target. The player is asked through the ordinary
 * click-to-target session (the `copyRetarget` answer below); Esc keeps the
 * original targets. A spell with several targets, a modal spell or a spell
 * whose target is another stack object keeps its targets — one click cannot
 * re-express those, and keeping is always a legal answer to "may".
 */
const findStackSpell = (state, id, excludeId = null) => {
  if (!id) return null;
  return (state.stack || []).find(s => s.instanceId !== excludeId &&
    (s.instanceId === id || s.card?.instanceId === id)) || null;
};
const isSpellEntry = (s) => !!s?.card && !s.card.isTrigger && !s.card.isAbility && !s.isTrigger && !s.isAbility;
/** Stack entries `spec` accepts, bottom to top, never the copying item itself. */
const stackSpellCandidates = (state, spec, excludeId) =>
  (state.stack || []).filter(s => s.instanceId !== excludeId && isSpellEntry(s) &&
    (!spec || spec.legal(s.card)));

/**
 * The paragraphs of a spell in the order written (CR 608.2c): what follows a
 * discard waits while its player still chooses the card ("Target player
 * discards a card. / Draw a card.", Unhinge aimed at oneself). Only a person
 * is asked; for a computer seat the discard is done by then.
 */
const afterDiscard = paragraphs => {
  let waits = null;
  return paragraphs.flatMap(mutations => {
    const out = waits ? mutations.map(m => ({ afterDiscardOf: waits, ...m })) : mutations;
    const seats = [...new Set(mutations.filter(m => m.type === 'DISCARD').map(m => m.controller))];
    if (!waits && seats.length === 1) [waits] = seats;
    return out;
  });
};

/** The one-click retarget plan for a copy of `spellItem`, or null. */
const copyRetargetPlan = (state, spellItem, copier) => {
  const card = spellItem?.card;
  if (!card || spellItem.chosenModes) return null;
  if (Array.isArray(spellItem.targetCardIds) && spellItem.targetCardIds.length > 1) return null;
  const originalTargetId = spellItem.targetCardIds?.[0] || spellItem.targetCardId || null;
  if (!originalTargetId) return null;
  // The original target must be a permanent: a spell aimed at another stack
  // object (a counterspell) is not re-aimed by a click on the board.
  const everywhere = allOf(state, 'Battlefield');
  if (!everywhere.some(c => c.instanceId === originalTargetId) &&
      (state.stack || []).some(s => s.instanceId === originalTargetId || s.card?.instanceId === originalTargetId)) return null;
  // An AURA spell's target is its host, which no compiled or registry spec
  // names (an Aura is aimed by `enchantScope` at cast time): "you may choose
  // new targets" for a copied Pacifism means any legal host for its scope,
  // under the same targeting rules. An "Enchant player" Aura has no
  // permanent to click and keeps its player.
  const auraScope = isAura(card) ? enchantScope(card) : null;
  const auraSpec = auraScope && auraScope !== 'player'
    ? { legal: (c,statics) => canEnchant(card,c,statics,{state,auraController:copier,hostController:findPermanent(state,c.instanceId)?.seat}), hint: auraScope, zone: 'battlefield', ownSideOnly: false, opponentOnly: false }
    : null;
  const compiled = auraSpec || compiledSpellTargetSpec(card);
  const registry = compiled ? null : getEffectTargetSpec(card);
  const spec = compiled || (registry ? {
    legal: registry.legal, hint: registry.hint, zone: 'battlefield',
    ownSideOnly: registry.side === 'own' || !!registry.ownSideOnly, opponentOnly: !!registry.opponentOnly
  } : null);
  if (!spec || spec.zone !== 'battlefield') return null;
  const statics = computeStatics(state);
  const sideOf = (id) => seatOfPermanent(state, id) || 'ai';
  const candidates = everywhere.filter(c => !c.phasedOut && spec.legal(c, computeStatics(state), state, copier, card) &&
    !(spec.ownSideOnly && sideOf(c.instanceId) !== copier) &&
    !(spec.opponentOnly && sideOf(c.instanceId) === copier) &&
    canTarget(card, copier, c, sideOf(c.instanceId), statics));
  if (candidates.length === 0) return null;
  return { spec, originalTargetId, candidates, sideOf };
};

const HARMFUL_TARGET_KINDS = ['destroy', 'exileTarget', 'bounce', 'tapTarget', 'tuckTarget'];
/** The AI's new target for the copy, or null to keep the original's. */
const aiCopyNewTarget = (state, spellItem, copier, plan) => {
  if (!plan) return null;
  const harmful = compiledSpellEffects(spellItem.card)
    .some(a => (a.effects || []).some(e => HARMFUL_TARGET_KINDS.includes(e.kind) && e.target));
  if (!harmful) return null;
  const onCopier = state[zoneKey(copier, 'Battlefield')] || [];
  if (!onCopier.some(c => c.instanceId === plan.originalTargetId)) return null;
  const theirs = rankForAi(plan.candidates.filter(c => plan.sideOf(c.instanceId) !== copier));
  return theirs[0]?.instanceId || null;
};

const resolveCopySpell = ({ state, item, ability, spellItem, controller, ctx, popStack, card, sourceCard, label }) => {
  const plan = copyRetargetPlan(state, spellItem, controller);
  const atom = soleCopySpell(ability);
  // Each copy may be aimed at something else (CR 707.10c): more than one (Thousand-Year Storm, the additional
  // copy of Twinning Staff) are aimed one after the other, by the copy rung below.
  const made = atom?.mayRetarget && isSpellEntry(spellItem) ? toMutations(ability, { controller, sourceCard, state, targetId: spellItem.instanceId,
    copyStackItemId: spellItem.instanceId, eventPayload: item.triggerContext?.payload }).find(m => m.type === 'COPY_SPELL') : null;
  const several = !!plan && !!made && (Number(made.times) || 1) + twinningExtraCopies(state, controller).count > 1;
  // "You MAY copy that spell. You may choose new targets for the copy." (Swarm
  // Intelligence): the person is asked both at once, or to decline; an engine
  // seat copies.
  if (atom?.optional && card?.isTrigger && !item.copyAccepted && seatIsHuman(state, controller)) {
    const others = atom.mayRetarget && plan && !several ? plan.candidates.filter(c => c.instanceId !== plan.originalTargetId) : [];
    const spellName = spellItem.card.name;
    const labels = [others.length ? `Copy "${spellName}" and keep its target` : `Copy "${spellName}"`,
      ...others.map(c => `Copy "${spellName}" with "${c.name}" (${labelFor(seatOfPermanent(state, c.instanceId) || controller)}) as its new target`), 'Decline'];
    return { handled: true, state: { ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'options',
      controller, who: controller, audience: controller, sourceCardName: sourceCard.name, choiceLabel: 'copy',
      choiceNote: String(ability.effectText || ability.raw || '').replace(/^./, c => c.toUpperCase()),
      labels, min: 1, max: 1, resumeKey: 'mayCopySpell', remainingSeats: [], answers: [],
      payload: { itemId: item.instanceId, sourceName: sourceCard.name, targetIds: [null, ...others.map(c => c.instanceId)] } } } };
  }
  // EDHREC cluster 272 — a copy whose new target the one-click board plan
  // cannot express (an "any target" spell such as Nalfeshnee's copied
  // Lightning Bolt, a player among the answers) is put by the copy rung
  // instead (copyTriggerResolution.js): the human is asked each copy's
  // targets, an engine seat aims them by its policy, and Twinning Staff's
  // extra copies are counted as COPY_SPELL counts them.
  // CR 707.10c — the same holds for a copy a spell or an activated ability
  // makes (Reverberate, Narset's Reversal, Fork) and for a counted one
  // (Thousand-Year Storm): how many, the copy's colour and the return of the
  // original are read from the mutation those make without the question.
  // A computer seat aims the copy of a spell anew only when the original is
  // aimed at itself or something it controls, the policy of `aiCopyNewTarget`.
  // Several copies it aims by the same policy, when it can tell a harm from a gift.
  const slots = made && (several || !plan && !isPermanentCard(spellItem.card)) ? copyTargetSlots(spellItem) : [];
  const aimed = several ? seatIsHuman(state, controller) || aimedPolarity(compiledSpellEffects(spellItem.card).flatMap(a => a.effects || [])) !== POLARITY.UNKNOWN
    : card?.isTrigger && !atom?.times || seatIsHuman(state, controller) || slots.some(({ id }) => id === controller || seatOfPermanent(state, id) === controller);
  if (slots.length > 0 && aimed) {
    const stamped = { ...item, card: { ...item.card, copyInstruction: { kind: 'nextCast', count: made.times || 1, original: spellItem,
      ...Object.fromEntries(['copyColors', 'returnToHand', 'notLegendary', 'permanentRider'].filter(k => made[k]).map(k => [k, made[k]])) } } };
    return resolveCopyInstruction({ ...state, stack: state.stack.map(i => i.instanceId === item.instanceId ? stamped : i),
      logHistory: [...state.logHistory, label] }, stamped, ctx);
  }
  let newTargetId = null;
  if (atom?.mayRetarget && plan) {
    if (item.copyNewTargetId) {
      newTargetId = plan.candidates.some(c => c.instanceId === item.copyNewTargetId) ? item.copyNewTargetId : null;
    } else if (seatIsAi(state, controller)) {
      newTargetId = aiCopyNewTarget(state, spellItem, controller, plan);
    } else if (!ctx.skipTargeting) {
      // The Tabletop ask-flow opens click-to-target on the board with the
      // original target named; a click stamps copyNewTargetId on the item and
      // re-enters, Esc arrives as ctx.skipTargeting and keeps the targets.
      const everywhere = allOf(state, 'Battlefield');
      return {
        handled: false,
        copyRetarget: {
          spellItemId: spellItem.instanceId,
          spellName: spellItem.card.name,
          hint: plan.spec.hint,
          originalTargetId: plan.originalTargetId,
          originalTargetName: everywhere.find(c => c.instanceId === plan.originalTargetId)?.name || null,
          candidateIds: plan.candidates.map(c => c.instanceId)
        }
      };
    }
  }
  const muts = toMutations(ability, {
    controller, sourceCard, state,
    targetId: spellItem.instanceId, copyStackItemId: spellItem.instanceId,
    ...(newTargetId ? { copyNewTargetId: newTargetId } : {}),
    ...(item.triggerContext?.payload ? { eventPayload: item.triggerContext.payload } : {})
  });
  if (muts.length === 0) return { handled: false };
  const popped = popStack(state);
  const next = applyMutations(
    { ...popped, logHistory: [...popped.logHistory, label] },
    muts, controller, { ...ctx, resolvingCard: card });
  return { handled: true, state: next };
};

registerResumer('mayCopySpell', (request, ctx) => ({ decide: () => null,
  settle: (state, answers) => {
    const index = answers.at(-1)?.answer, { itemId, sourceName, targetIds = [] } = request.payload || {};
    if (!Number.isInteger(index) || index < 0 || index > targetIds.length) return { ...state, pendingResolutionChoice: request };
    const item = (state.stack || []).find(i => i.instanceId === itemId);
    if (!item) return state;
    if (index === targetIds.length) return onceNotDone({ ...state, stack: state.stack.filter(i => i.instanceId !== itemId),
      logHistory: [...state.logHistory, `[Trigger] "${sourceName}": ${labelFor(item.controller)} makes no copy.`] },
    item.card.originalCard?.instanceId, item.card.ability);
    const accepted = { ...item, copyAccepted: true, ...(targetIds[index] ? { copyNewTargetId: targetIds[index] } : {}) };
    return resolveScriptedItem({ ...state, stack: state.stack.map(i => i.instanceId === itemId ? accepted : i) }, accepted,
      { ...ctx, skipTargeting: true }).state || state;
  } }));

const resolveEachImpulse = (state, item, shape, ctx) => {
  const controller = item.controller;
  const selections = liveSeats(state).map(side => {
    const library = state[zoneKey(side, 'Library')] || [];
    const firstNonland = shape.untilNonland ? library.findIndex(c => !/\bland\b/i.test(c.typeLine || '')) : -1;
    const amount = shape.untilNonland ? (firstNonland < 0 ? library.length : firstNonland + 1) : shape.amount;
    return { side, cards: library.slice(0, amount) };
  });
  const taken = selections.flatMap(selection => selection.cards);
  const exiled = applyMutations(state,
    selections.map(({ side, cards }) => ({ type: 'EXILE_TOP', from: side, amount: cards.length })), controller, ctx);
  const next = beginExiledResolutionCast(exiled, item, taken, { multiple: true });
  return { handled: true, state: seatIsAi(next, controller) ? resolveAutomaticCastChoice(next, ctx) : next };
};

// "… exiles the top X cards of their library. You may cast any number of
// spells with mana value X or less from among them without paying their mana
// costs" (Villainous Wealth; Kotis): cast as this resolves (CR 608.2g); what
// is not cast stays in exile.
const castFreeFromTop = (state, item, from, x, line, ctx) => {
  const { controller } = item;
  const top = (state[zoneKey(from, 'Library')] || []).slice(0, x).map(c => c.instanceId);
  const exiled = applyMutations({ ...state, logHistory: [...state.logHistory, line] }, [{ type: 'EXILE_TOP', from, amount: x }], controller, ctx);
  const taken = seatsOf(exiled).flatMap(seat => exiled[zoneKey(seat, 'Exile')] || []).filter(c => top.includes(c.instanceId));
  const next = beginExiledResolutionCast(exiled, item, taken, { multiple: true, maxManaValueExclusive: x + 1 });
  return { handled: true, state: seatIsAi(next, controller) ? resolveAutomaticCastChoice(next, ctx) : next };
};

// The printed-audience edict ("Each player / Each opponent sacrifices …") of a
// spell, an activated ability or one chosen MODE (EDHREC cluster 130), walked
// seat by seat; null when the printing names no such audience.
const keepSacrificeSpellArm = ({ state, card, controller, ctx, popStack, ksAbility, after = [], item = null, begun = false }) => {
  const ks = soleKeepSacrifice(ksAbility);
  if (!ks) return null;
  const printed = String(ks.raw || ksAbility.effectText || '').trim().toLowerCase();
  // EDHREC cluster 155 — "Target player sacrifices …": the seat the spell or
  // ability was aimed at, and nobody when that player has gone.
  const targetSeat = ks.targetPlayer ? asSeat(item?.targetCardId, null) : null;
  const printedAudience = ks.targetPlayer ? (targetSeat ? [targetSeat] : [])
    : /^each player\b/.test(printed) ? apnapOrder(state)
      : /^each opponent\b/.test(printed) ? opponentsOf(state, controller) : null;
  if (!printedAudience) return null;
  return walkKeepSacrifice({
    state, card, controller, ctx, shape: { ...ks, filter: ks.filter || 'creature', ...(after.length ? { after } : {}), ...(ks.returnAfter ? { controller } : {}),
      // "Sacrifices X lands": the X the spell or ability was paid with (CR 107.3a, Tectonic Break).
      ...(ks.sacrificeFrom === 'entryX' ? { sacrifice: Math.max(0, Number(card.isAbility ? item?.xValue : card.xValue) || 0) } : {}) },
    sourceCardName: (card.originalCard || card).name, popStack,
    label: card.isAbility ? 'Ability/Trigger' : 'Spell', begun,
    audiences: printedAudience.filter(s => isSeatId(s) && !isEliminated(state, s))
  });
};

// EDHREC cluster 139 — what an exile rider will take, per seat, read by
// applying it to a copy that is then thrown away: triggers only go to that
// copy's stack and state-based actions wait, so nothing else leaves.
const exileDryRunCounts = (state, mutations, controller, ctx) => {
  const before = new Map();
  seatsOf(state).forEach(seat => (state[zoneKey(seat, 'Battlefield')] || []).forEach(c => before.set(c.instanceId, seat)));
  const after = applyMutations(state, mutations, controller, { ...ctx, resolvingCard: null,
    deferTriggerAnnouncement: true, forceStackTriggers: true, deferStateBasedActions: true });
  const still = new Set(seatsOf(after).flatMap(seat => (after[zoneKey(seat, 'Battlefield')] || []).map(c => c.instanceId)));
  const counts = new Map();
  for (const [id, seat] of before) if (!still.has(id)) counts.set(seat, (counts.get(seat) || 0) + 1);
  return counts;
};

const resolveScriptedNow = (state, item, rawCtx) => {
  let result = null;
  const settled = aimAfterSpell(state, item.card, open => {
    result = resolveItemNow(open, item, rawCtx);
    return result.state || open;
  });
  return result.state ? { ...result, state: settled } : result;
};
// CR 903.9b — where this would put a person's commander into a hand or a
// library, they are asked first; the item waits on the stack for the answer
// (engine/commanderHome.js).
export const resolveScriptedItem = (state, item, rawCtx = {}) => {
  const { commanderAnswers = [], ...ctx } = rawCtx;
  return askAboutCommanders(commanderAnswers, () => resolveScriptedNow(state, item, ctx), (asked, result) =>
    !result?.handled || !result.state || result.requests || result.splicePending || hasOpenRequest(state) ||
      !(state.stack || []).some(i => i.instanceId === item.instanceId) ? null
      : { handled: true, state: { ...state, pendingResolutionChoice: commanderHomeRequest(asked, item.controller, (item.card?.originalCard || item.card)?.name,
        { itemId: item.instanceId, skipTargeting: !!ctx.skipTargeting, known: commanderAnswers }) } });
};
// The answer: the item resolves once more, now knowing it — an engine seat's
// on that seat's own view, as the table resolves it.
registerResumer('commanderHome', (request, ctx) => ({ decide: () => 1, settle: (state, answers) => {
  // Without an answer its owner has left the game: a commander that is gone keeps nobody waiting.
  const data = request.payload, given = answers.at(-1), known = given ? withCommanderAnswer(data, given.answer) : data.known || [];
  if (!known) return { ...state, pendingResolutionChoice: request };
  if (data.asked) {
    const { slotKey, request: asked, answer } = data.asked;
    const resumed = resumeRequest({ ...state, [slotKey]: asked }, asked, answer, { ...ctx, commanderAnswers: known });
    return resumed.request ? { ...resumed.state, [slotKey]: resumed.request } : resumed.state;
  }
  const seat = (state.stack || []).find(i => i.instanceId === data.itemId)?.controller;
  if (!seat) return state;
  const onView = seat !== 'ai' && seatIsAi(state, seat), table = onView ? viewFor(state, seat) : state;
  const result = resolveScriptedItem(table, table.stack.find(i => i.instanceId === data.itemId), { ...ctx, skipTargeting: data.skipTargeting, commanderAnswers: known });
  if (!result.handled || !result.state || result.requests) return state;
  if (!onView) return result.state;
  // The view's log calls its seat "AI": the table reads its own name.
  const told = (table.logHistory || []).length, logHistory = (result.state.logHistory || []).map((line, i) => (i < told ? line : swapLogLine(line, seat, 'ai')));
  return fromView({ ...result.state, logHistory }, seat);
} }));
const rollsDice = rememberRules(text => parseEffectAtoms(text).some(e => e.kind === 'rollDice'));
const resolveItemNow = (state, item, rawCtx = {}) => {
  if(state.pendingZoneTarget||state.pendingManaAllocation)return {handled:true,state};
  const popStack = (fromState) => ({
    ...fromState,
    stack: (fromState.stack || []).filter(s => s.instanceId !== item.instanceId)
  });
  const controller = item.controller;
  const card = item.card;
  // Every rung below asks the card which abilities the event matched; of
  // several, this item is the ONE it is stamped with (CR 603.3): Phlage's
  // "sacrifice it unless it escaped" dealt the damage of its other ability.
  const matchTriggeredAbilities = (...asked) => ownOf(card, heardAbilities(...asked));
  // 0.7.9 X6 — flashback's exile-on-resolution rides the STACK ITEM (never the
  // card object, which is how a stamp outlives its zone and becomes a re-cast
  // loop). Folding it into ctx here means every `applyMutations` call below
  // carries it without each one having to remember, and the disposal fallback
  // in mutations.js is the single place that reads it.
  const ctx = { ...rawCtx, ...(item.exileOnResolve ? { exileOnResolve: true } : {}), ...(item.exileScope ? { exileScope: item.exileScope } : {}),
    ...(reboundsOnResolution(item) ? { rebound: true } : {}),
    ...(item.targetCardId !== undefined ? { targetCardId: item.targetCardId } : {}),
    ...(item.targetEnteredAt !== undefined ? { targetEnteredAt: item.targetEnteredAt } : {}) };

  // 0.6.3 H5 — an ability on the stack is not a CARD. Its stack item wraps a
  // synthetic "<source> Ability" with typeLine 'Activated Ability', and putting
  // that in a graveyard leaves a phantom that inflates the count and becomes the
  // zone widget's preview card. Tabletop.jsx:2052 has had this guard on its own
  // resolution path all along; these two branches never got it, and 0.6.3 H4
  // made the fizzle branch newly reachable — an AI ability aimed at a creature
  // that has since put on Lightning Greaves now fizzles rather than resolving.
  // 0.8.4 S16 — and a COPY of a spell is not a card either (CR 707.10a): a
  // countered or fizzled copy ceases to exist rather than reaching a pile.
  const isRealCard = !!card && !card.isAbility && !card.isTrigger && !card.isCopy &&
    card.typeLine !== 'Activated Ability' && card.typeLine !== 'Triggered Ability';
  const toGrave = (popped) => {
    if (!isRealCard) return {};
    // 0.7.9 X6 — CR 702.34a replaces the destination WHEREVER the card would
    // go, counter and fizzle included. This is the site a reviewer finds and
    // the one that looks least like the others: a countered flashback spell
    // returning to the graveyard is castable again, which is the same
    // unbounded loop by a quieter route.
    const owner = ownerOf(card, controller);
    // EDHREC cluster 129 — a split half, an Adventure or a modal back face is
    // the whole card again once it leaves the stack.
    if (item.exileOnResolve) {
      const exKey = zoneKey(owner, 'Exile');
      return { [exKey]: [...(popped[exKey] || []), restoreCastFace(endBestow(card))] };
    }
    const graveKey = zoneKey(owner, 'Graveyard');
    return observeGraveyardArrivals(popped,{...popped,[graveKey]: [...(popped[graveKey] || []), restoreCastFace(endBestow(card))]},ctx);
  };
  const graveNote = card?.isCopy ? ' The copy ceases to exist.'
    : isRealCard ? (item.exileOnResolve ? ' Is exiled by its casting permission.' : ' Moves to Graveyard.') : '';
  // 3E — a rung that declines WHOLE with one line: pop, log, dispose of the card.
  // EDHREC cluster 129 — a decline that is a FIZZLE (CR 608.2b: no legal
  // target left) says so, and the disposal then files an Adventure in its
  // owner's graveyard instead of sending it on an adventure.
  const declineWith = (line) => {
    const popped = popStack(state);
    const fizzled = /\[Fizzle\]|does not resolve|no legal\b[^.]*\btargets?\b/i.test(line);
    return {
      handled: true,
      state: applyMutations({ ...popped, logHistory: [...popped.logHistory, line] }, [], controller, { ...ctx, resolvingCard: isRealCard ? card : null, ...(fizzled ? { fizzled: true } : {}) })
    };
  };
  if (!item.countered && card?.isTrigger && card.ability?.interveningIf && !interveningConditionHolds(card.ability, {
    sourceCard:card.originalCard,
    sourceLastKnown:item.triggerContext?.sourceLastKnown,
    subject:item.triggerContext?.subject,subjectLastKnown:item.triggerContext?.subjectLastKnown,
    // EDHREC — the event's own facts (Boromir's manaSpent) ride the
    // trigger's payload; a re-check that could not see them declined every
    // such trigger as "no longer true".
    ...(item.triggerContext?.payload || {}),
    state, controller, subjectController: item.triggerContext?.subjectController
  })) return declineWith(`[Trigger] "${card.originalCard?.name || card.name}": its condition is no longer true — nothing happens.`);
  // The same of a condition that is read with its effect, asked before any
  // rung or script carries the effect out (CR 603.4).
  if (!item.countered && card?.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    const heard = card.ability ? [card.ability] : compileAbilities(card.originalCard).filter(a => a.kind === 'triggered' && triggerEventsOf(a.trigger).includes(item.triggerContext.eventType));
    if (heard.length && heard.every(a => !leadingIfHolds(a, card.originalCard, state, controller)))
      return declineWith(`[Trigger] "${card.originalCard.name}": its condition is no longer true — nothing happens.`);
  }

  // Countered spells fizzle straight to the graveyard
  if (item.countered) {
    const popped = popStack(state);
    return {
      handled: true,
      state: applyMutations({
        ...popped,
        ...toGrave(popped),
        logHistory: [...popped.logHistory, `"${card.name}" (on the Stack) is countered and does not resolve.${graveNote}`]
      },[],controller,{...ctx,resolvingCard:null})
    };
  }

  // A trigger whose phrase nobody reads whole: whether it triggered at all is
  // the judge's to say, or the player's by hand. No rung below may take its
  // effect for a yes.
  if (card?.ability?.unreadTrigger) return { handled: false, state };

  // EDHREC cluster 559 — Splice (CR 702.47): resolve host effects then each
  // spliced card's effects in order, with combined CR 608.2b fizzle checks and
  // single disposal of the host spell.
  if (item.spliced?.length) {
    return resolveSpliceItem(state, item, rawCtx, spliceOps);
  }

  // EDHREC cluster 146 — "If this is the second time this ability has
  // resolved this turn, …" (engine/nthResolution.js): count this resolution,
  // then resolve the ability as it is this time through the rungs below. A
  // resolution the rungs hand back (a target still to choose) or that fizzles
  // is not counted.
  // EDHREC cluster 147 — "If you're the monarch, … instead" (the Courts,
  // engine/conditionBranches.js): asked as the ability resolves; the ability
  // resolves as it is this time through the rungs below.
  if (card.isTrigger && card.ability?.conditionBranches?.length) {
    const holds = card.ability.conditionBranches.every(b => conditionHolds(state, controller, b.condition));
    const chosenItem = { ...item, card: { ...card, ability: conditionBranchAbility(card.ability, holds),
      ...(card.originalCard ? { originalCard: { ...card.originalCard, conditionHolds: holds } } : {}) } };
    return resolveScriptedItem({ ...state, stack: (state.stack || []).map(i => i.instanceId === item.instanceId ? chosenItem : i) }, chosenItem, rawCtx);
  }
  // EDHREC cluster 343 — several target players, each the same effect (Court
  // of Cunning's mill, ten cards for the monarch; Priest of Forgotten Gods'
  // life and edict, then its controller's mana and card; Gleaming Splendor's
  // draws): the announced players still legal, in turn order. With none of
  // them left it does nothing (CR 608.2b).
  // EDHREC cluster 346 — a spell's as well, its untargeted effects first
  // (Singularity Rupture's wipe), and the wider "each": half a library or a
  // graveyard's worth milled, a discard each player chooses (a human's
  // through the discard prompt), a card each finds for the top of their
  // library (a human's through the card picker), each graveyard exiled;
  // Communal Brewing's counters for the cards drawn this way, and Call the
  // Coppercoats' tokens for the creatures those opponents control.
  { const isSpell = !card.isTrigger && !card.isAbility;
    const many = isSpell ? spellTargetPlayersEach(card) : soleTargetPlayersEach(card.ability);
    if (many) {
      const source = card.originalCard || card, name = source.name;
      const announced = (item.targetCardIds || []).filter(isSeatId), legal = legalPlayerTargets(state, controller, source);
      const seats = apnapOrder(state).filter(s => announced.includes(s) && legal.includes(s) && (!many.opponentOnly || s !== controller));
      if (announced.length && !seats.length) return declineWith(`[Fizzle] "${name}": its target players can no longer be targeted.`);
      const resolving = isSpell && isRealCard ? card : null;
      const mill = many.monarchMill && state.monarch === controller ? many.monarchMill : null;
      const milled = (seat, e) => mill ?? (e.half ? Math.floor((state[zoneKey(seat, 'Library')] || []).length / 2)
        : e.ownGraveyard ? (state[zoneKey(seat, 'Graveyard')] || []).length : e.amount);
      const pre = many.pre?.length ? toMutations({ effects: many.pre }, { controller, sourceCard: source, state }) : [];
      const per = seats.flatMap(seat => many.each.flatMap(e => e.kind === 'mill' ? [{ type: 'MILL', controller: seat, amount: milled(seat, e) }]
        : e.kind === 'loseLife' ? [{ type: 'CHANGE_LIFE', target: seat, amount: -e.amount }]
        : e.kind === 'draw' ? [{ type: 'DRAW_CARDS', controller: seat, amount: e.amount }]
        : e.kind === 'discard' ? [{ type: 'DISCARD', controller: seat, amount: e.amount }]
        : e.kind === 'tutorTop' ? [{ ...policySearchMutation(seat, { filter: null, destination: 'top', amount: 1 }, name), ask: true, mustFind: true }]
        : e.kind === 'exileGraveyard' ? [{ type: 'EXILE_ZONE', zone: 'graveyard', side: seat }] : []));
      const statics = many.creatureTokens ? computeStatics(state) : null;
      const creatures = many.creatureTokens ? seats.reduce((n, seat) => n + (state[zoneKey(seat, 'Battlefield')] || [])
        .filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, statics))).length, 0) : 0;
      const tokens = creatures > 0 ? toMutations({ effects: [{ ...many.creatureTokens, amount: creatures }] }, { controller, sourceCard: source, state }) : [];
      const after = many.then?.length ? toMutations({ effects: many.then }, { controller, sourceCard: source, state }) : [];
      const line = `[${isSpell ? 'Spell' : card.isTrigger ? 'Trigger' : 'Ability'}] "${name}": ${seats.length ? seats.map(labelFor).join(', ') : 'no players'}${mill ? ` (each mills ${mill} for the monarch)` : ''}${many.creatureTokens ? ` — ${creatures} creature${creatures === 1 ? '' : 's'}` : ''}.`;
      if (seats.length && many.each.some(e => e.kind === 'sacrifice')) {
        const struck = applyMutations({ ...state, logHistory: [...state.logHistory, line] }, [...pre, ...per], controller, { ...ctx, resolvingCard: null });
        return walkKeepSacrifice({ state: struck, card, controller, ctx, shape: { kind: 'keepSacrifice', sacrifice: 1, filter: 'creature', ...(many.each.find(e => e.greatest) ? { greatest: 'power' } : {}), after, raw: many.raw },
          sourceCardName: name, audiences: seats, popStack, label: 'Ability/Trigger', begun: true });
      }
      if (many.drawnCounters) {
        // A counter, then one for each card those players drew this way (the turn's draw ledger).
        const before = Object.fromEntries(seats.map(seat => [seat, Number(state.drawsThisTurn?.[seat]) || 0]));
        const drew = applyMutations({ ...popStack(state), logHistory: [...state.logHistory, line] }, [...pre, ...per], controller, { ...ctx, resolvingCard: null });
        const drawn = seats.reduce((n, seat) => n + Math.max(0, (Number(drew.drawsThisTurn?.[seat]) || 0) - before[seat]), 0);
        const host = findPermanent(drew, source.instanceId);
        return { handled: true, state: applyMutations(drew, [...(host ? [{ type: 'ADD_COUNTER', cardId: source.instanceId, amount: 1 + drawn, counterType: many.drawnCounters }] : []), ...after],
          controller, { ...ctx, resolvingCard: resolving }) };
      }
      return { handled: true, state: applyMutations({ ...popStack(state), logHistory: [...state.logHistory, line] }, [...pre, ...per, ...tokens, ...after], controller, { ...ctx, resolvingCard: resolving }) };
    } }
  if ((card.isTrigger || card.isAbility) && card.ability?.nthResolution?.length) {
    const { ordinal, mutation } = nthResolutionStamp(state, item);
    const chosenItem = { ...item, card: { ...card, ability: nthResolutionAbility(card.ability, ordinal),
      ...(card.originalCard ? { originalCard: { ...card.originalCard, nthOrdinal: ordinal } } : {}) } };
    const swapIn = (from, it) => ({ ...from, stack: (from.stack || []).map(i => i.instanceId === item.instanceId ? it : i) });
    const next = swapIn(applyNthResolutionStamp(state, mutation), chosenItem);
    if (!chosenItem.card.ability.effects.length) return { handled: true, state: applyMutations({ ...popStack(next), logHistory: [...next.logHistory, nthResolutionLine(mutation)] }, [], controller,
      { ...rawCtx, resolvingCard: { ...card, controller, controllerSide: controller } }) };
    const result = resolveScriptedItem({ ...next, logHistory: [...next.logHistory, nthResolutionLine(mutation)] }, chosenItem, rawCtx);
    // A question asked first (the human's colour) carries the count with its answers.
    if (result.handled && !result.state && result.requests) return { ...result, requests: result.requests.map(r => carryNthResolutionStamp(r, mutation)) };
    // (the whole ability's fizzle — not one modal mode losing its target)
    const fizzled = result.handled && result.state && result.state.logHistory.slice(next.logHistory.length)
      .some(l => /^\[Fizzle\]/.test(l) && !/\bmode “.*” loses its target and is skipped\.$/.test(l));
    if (!fizzled) return result;
    const first = { ...item, card: { ...card, ability: nthResolutionAbility(card.ability, 1),
      ...(card.originalCard ? { originalCard: { ...card.originalCard, nthOrdinal: 1 } } : {}) } };
    return resolveScriptedItem(swapIn(state, first), first, rawCtx);
  }

  const topExileAbility=card.ability || (isRealCard&&compiledSpellEffects(card).length===1?compiledSpellEffects(card)[0]:null);
  const topExile=soleExileTop(topExileAbility);
  if(topExile)return {handled:true,state:applyMutations(popStack(state),(state[zoneKey(controller,'Library')]||[]).slice(0,topExile.amount).map(c=>({type:'MOVE_CARD',cardId:c.instanceId,to:'exile'})),controller,{...ctx,resolvingCard:isRealCard?card:null})};

  if(card.isTrigger&&card.upkeepPayment)return resolveUpkeepPayment(state,item,ctx);
  if(card.isTrigger&&kinshipShape(card.ability))return resolveKinship(state,item,ctx);
  if(millSelectionShape(item.card?.ability))return resolveMillSelection(state,item,ctx);
  if(selectionShapeForItem(item))return resolveLibrarySelection(state,item,ctx);
  if(handBottomDrawForItem(item))return resolveHandBottomDraw(state,item,ctx);
  if(chainForItem(item))return resolveChainCopySpell(state,item,ctx);
  if(card.isTrigger&&landReturnShape(card.ability))return resolveLandReturn(state,item,ctx);
  if(splitLandSearchShape(card))return resolveSplitLandSearch(state,item,ctx);
  const departureReturn=resolveDepartureReturn(state,item,ctx);
  if(departureReturn)return departureReturn;
  if(card.isAbility&&commanderHandShape(card.ability))return resolveCommanderToHand(state,item);
  if(card.isTrigger&&upkeepSacrificeShape(card.ability))return resolveUpkeepSacrifice(state,item,ctx);
  if(card.isTrigger&&graveyardArrivalEffect(card.ability))return resolveGraveyardTrigger(state,item,ctx);
  // EDHREC cluster 563 — behold gate ("You may behold a Dragon. If you do, ...")
  {
    const beholdGate = soleBeholdGate(card.ability) || (!card.isAbility && !card.isTrigger && soleBeholdGate(compiledSpellEffects(card)[0]));
    if (beholdGate) {
      const source = card.originalCard || card;
      const statics = computeStatics(state);
      const resolvingCard = isRealCard && !card.isAbility && !card.isTrigger ? card : null;
      const excludeCardId = !card.isAbility && !card.isTrigger ? source.instanceId : null;
      const cands = beholdCandidates(state, controller, beholdGate.quality, { excludeCardId, statics }).all;
      if (!cands.length) {
        return {
          handled: true,
          state: applyMutations({ ...popStack(state), logHistory: [...state.logHistory, `[Ability] "${source.name}": no ${qualityArticleLabel(beholdGate.quality)} to behold.`] },
            [], controller, { ...ctx, resolvingCard })
        };
      }
      const thenMutations = toMutations({ effects: beholdGate.then }, { controller, sourceCard: source, state });
      if (seatIsHuman(state, controller)) {
        const popped = popStack(state);
        const req = beholdGateRequest(popped, {
          controller,
          sourceId: source.instanceId ?? null,
          sourceEnteredAt: source.enteredAt ?? null,
          abilityId: card.ability?.id ?? null,
          sourceName: source.name,
          quality: beholdGate.quality,
          thenMutations,
          effectText: beholdGate.effectText,
          excludeCardId,
          resolvingCard,
          continuations: [],
          previousStack: popped.stack || [],
        }, { statics });
        return {
          handled: true,
          state: {
            ...popped,
            pendingResolutionChoice: req,
            logHistory: [...popped.logHistory, `[Ability] "${source.name}": choose ${qualityArticleLabel(beholdGate.quality)} to behold (or decline).`],
          },
        };
      }
      const pick = aiBeholdGatePick(state, controller, beholdGate.quality, { excludeCardId, statics });
      if (!pick) {
        return {
          handled: true,
          state: applyMutations({ ...popStack(state), logHistory: [...state.logHistory, `[Ability] "${source.name}": ${labelFor(controller)} declines to behold.`] },
            [], controller, { ...ctx, resolvingCard })
        };
      }
      const zone = beholdCandidateZone(state, controller, pick.instanceId);
      const verb = zone === 'hand' ? `reveals "${pick.name}" from hand` : `chooses "${pick.name}"`;
      return {
        handled: true,
        state: applyMutations({ ...popStack(state), logHistory: [...state.logHistory, `[Ability] "${source.name}": ${labelFor(controller)} beholds ${qualityArticleLabel(beholdGate.quality)} (${verb}).`] },
          thenMutations, controller, { ...ctx, resolvingCard })
      };
    }
  }
  // EDHREC cluster 127 — a card's own "put into a graveyard from anywhere"
  // shuffle (Kozilek, Vigor), and Dauthi Voidwalker's void-counter play.
  if(card.isTrigger&&card.ability?.selfGraveyardArrival)return resolveSelfArrival(state,item,ctx);
  if(card.isAbility&&soleVoidPlay(card.ability))return resolveVoidPlay(state,item,soleVoidPlay(card.ability));
  if(card.isTrigger&&entryAttachmentShape(card.ability))return resolveEntryAttachment(state,item,ctx);
  if(card.isTrigger&&card.ability?.keyword==='myriad')return resolveMyriad(state,item,ctx);
  // EDHREC cluster 538 — enlist's tap and pump (engine/enlist.js).
  if(card.isTrigger&&card.ability?.keyword==='enlist')return resolveEnlist(state,item,ctx);
  // EDHREC cluster 538 — champion's exile or sacrifice (engine/champion.js).
  if(card.isTrigger&&card.ability?.effects?.[0]?.kind==='champion')return resolveChampion(state,item,ctx);
  if(card.isTrigger&&triggeredLibraryOrder(card.ability))return resolveLibraryOrder(state,item,ctx);
  if(card.isTrigger&&card.ability?.effects?.length===1&&['attackAlonePump','meleePump'].includes(card.ability.effects[0].kind)){
    const melee=card.ability.effects[0].kind==='meleePump',amount=melee?Number(item.triggerContext?.payload?.opponentsAttacked)||0:1;
    const subject=item.triggerContext?.subject,found=findPermanent(state,subject?.instanceId)?.card;
    const live=found&&!found.phasedOut&&(found.enteredAt??null)===(subject?.enteredAt??null)?found:null;
    return {handled:true,state:applyMutations(popStack(state),live&&amount?[{type:'GRANT_TEMP',cardIds:[live.instanceId],tempPower:amount,tempToughness:amount}]:[
      {type:'LOG_MESSAGE',message:`[${melee?'Melee':'Exalted'}] "${card.originalCard?.name}": ${live?'no opponents were attacked':'the original attacker is gone'}.`}],controller,{...ctx,resolvingCard:null})};
  }
  // EDHREC cluster 560 — provoke's optional untap and forced block.
  if (card.isTrigger && isProvokeAbility(card.ability)) return resolveProvoke(state, item, ctx);
  // EDHREC cluster 538 — rampage N (CR 702.23b): +N/+N for each creature
  // blocking it beyond the first, counted once as the trigger resolves.
  if(card.isTrigger&&card.ability?.effects?.length===1&&card.ability.effects[0].kind==='rampagePump'){
    const source=card.originalCard,found=findPermanent(state,source?.instanceId)?.card;
    const live=found&&!found.phasedOut&&(found.enteredAt??null)===(source?.enteredAt??null)?found:null;
    const blockers=live?(live.blockedBy||[]).filter(id=>{const b=findPermanent(state,id)?.card;return b&&!b.phasedOut&&b.blocking===live.instanceId;}).length:0,bonus=card.ability.effects[0].amount*Math.max(0,blockers-1);
    return {handled:true,state:applyMutations(popStack(state),bonus>0?[{type:'GRANT_TEMP',cardIds:[live.instanceId],tempPower:bonus,tempToughness:bonus},
      {type:'LOG_MESSAGE',message:`[Rampage] "${source?.name}" is blocked by ${blockers} creatures and gets +${bonus}/+${bonus} until end of turn.`}]:[
      {type:'LOG_MESSAGE',message:`[Rampage] "${source?.name}": ${live?'no creature blocks it beyond the first':'it is no longer on the battlefield'}.`}],controller,{...ctx,resolvingCard:null})};
  }
  // EDHREC cluster 63 — battle cry and the attacking-count pumps (Goblin
  // Rabblemaster, Shared Animosity) resolve against the board as it stands:
  // the other attackers are counted on resolution, and a pump whose subject
  // has left combat or the battlefield has nothing to grow.
  if(card.isTrigger&&card.ability?.effects?.length===1&&['battleCryPump','attackingCountPump'].includes(card.ability.effects[0].kind)){
    const subject=item.triggerContext?.subject,found=findPermanent(state,subject?.instanceId)?.card;
    const live=found&&!found.phasedOut&&(found.enteredAt??null)===(subject?.enteredAt??null)?found:null;
    const counting=card.ability.effects[0].kind==='attackingCountPump';
    const muts=counting&&!(live?.attacking)?[{type:'LOG_MESSAGE',message:`[Trigger] "${card.originalCard?.name}": "${subject?.name||'the attacker'}" is no longer attacking.`}]
      :toMutations(card.ability,{state,controller,sourceCard:card.originalCard,subject:live||subject});
    return {handled:true,state:applyMutations(popStack(state),muts.length?muts:[{type:'LOG_MESSAGE',message:`[Trigger] "${card.originalCard?.name}": no other attacking creature to pump.`}],controller,{...ctx,resolvingCard:null})};
  }
  if(card.isTrigger&&(selfTapDamage(card.ability)||selfTapAbility(card.ability,card.originalCard)||selfManaTapAbility(card.ability)))return {handled:true,state:applyMutations(popStack(state),
    toMutations(card.ability,{state,controller,sourceCard:card.originalCard}),controller,{...ctx,resolvingCard:null})};
  // EDHREC cluster 178 — Magda's watcher: the ability on the watching source.
  // EDHREC cluster 185 — and Manabarbs: "that player" is the land's controller.
  // EDHREC cluster 433 — and "that land" / "that artifact": the tapped permanent, while it is the same object.
  // EDHREC cluster 543 — and an emblem's watcher of its controller's artifacts (Tezzeret, Betrayer of Flesh).
  // EDHREC cluster 558 — and an Aura's watcher of what it enchants (Relic Putrescence).
  // "You may put a quest counter on this enchantment" (Quest for Renewal) is
  // asked below, as for any other trigger.
  if(card.isTrigger&&item.tappedName&&!item.triggerContext&&!counterChoiceShape(card.ability)&&(observedTapType(card.ability)||manaTapWatcher(card.ability)||emblemTapType(card.ability)||attachedTapType(card.ability)||attachedManaTapType(card.ability))){
    const tapped=item.tappedSubjectId?findPermanent(state,item.tappedSubjectId)?.card:null;
    const subject=tapped&&(tapped.enteredAt??null)===(item.tappedSubjectEnteredAt??null)?tapped:null;
    // "You may gain 1 life" (Judge of Currents): its controller is asked.
    const may=seatIsHuman(state,controller)&&soleMayGateShape(card.ability);
    if(may)return {handled:true,requests:[{type:'mayGate',sourceCardName:card.originalCard.name,sourceCard:card.originalCard,effectText:card.ability.effectText||card.ability.raw||'',
      preMutations:toMutations({effects:may.pre},{state,controller,sourceCard:card.originalCard,...(subject?{subject}:{})}),mayEffects:may.may,subject}]};
    const spec=triggerTargetSpec(card.ability,card.originalCard);
    let targetId=item.targetCardIds?.[0]||item.targetCardId||null;
    if(spec){
      const legal=legalTargetsForSpec(state,spec,card.originalCard||card,controller);
      if(targetId&&!legal.some(c=>c.instanceId===targetId))return {handled:true,state:applyMutations({...popStack(state),logHistory:[...(state.logHistory||[]),`[Fizzle] "${card.originalCard?.name||card.name}": its chosen target is no longer legal.`]},[],controller,{...ctx,resolvingCard:null})};
      if(!targetId){
        if(!legal.length)return {handled:true,state:applyMutations({...popStack(state),logHistory:[...(state.logHistory||[]),`[Trigger] "${card.originalCard?.name||card.name}": no legal target remains.`]},[],controller,{...ctx,resolvingCard:null})};
        if(seatIsHuman(state,controller)&&!ctx.skipTargeting)return {handled:false};
        const manaWords=(item.manaProducedColors||[]).map(c=>({W:'white',U:'blue',B:'black',R:'red',G:'green'})[c]).filter(Boolean);
        const statics=computeStatics(state);
        const preferred=[...legal].sort((a,b)=>{
          const aShare=manaWords.some(w=>cardColors(a,statics).has(w))?1:0;
          const bShare=manaWords.some(w=>cardColors(b,statics).has(w))?1:0;
          if(bShare!==aShare)return bShare-aShare;
          const aOwn=seatOfPermanent(state,a.instanceId)===controller?1:0;
          const bOwn=seatOfPermanent(state,b.instanceId)===controller?1:0;
          return bOwn-aOwn;
        })[0];
        targetId=preferred?.instanceId||null;
      }
    }
    return {handled:true,state:applyMutations(popStack(state),
    toMutations(card.ability,{state,controller,sourceCard:card.originalCard,targetId,...(item.tappedSubjectController?{subjectController:item.tappedSubjectController}:{}),...(subject?{subject}:{}),...(item.manaProducedColors?.length?{manaProducedColors:item.manaProducedColors}:{})}),controller,{...ctx,resolvingCard:null})};}
  if (card.isTrigger && sharedSacrificeShape(card.ability)) return resolveSharedSacrifice(state, item, ctx);
  if (card.isTrigger && sylvanLibraryShape(card.ability)) return resolveDrawReturn(state, item, ctx);
  if((card.isAbility||card.isTrigger)&&drawAfterShape(card.ability))return resolveDrawAfter(state,item,ctx);
  if(card.isTrigger&&powerTriggerShape(card.ability))return resolvePowerTrigger(state,item,ctx);
  if(card.isTrigger&&counterChoiceShape(card.ability))return resolveCounterChoice(state,item,ctx);
  if(card.isTrigger&&!card.ability&&card.originalCard){
    const matches=matchTriggeredAbilities(card.originalCard,item.triggerContext?.eventType,{
      state,controller,subjectController:item.triggerContext?.subjectController,subject:item.triggerContext?.subject,
      ...(item.triggerContext?.payload||{})});
    if(matches.length===1&&counterChoiceShape(matches[0])){
      const stamped={...item,card:{...card,ability:matches[0]}};
      return resolveCounterChoice({...state,stack:state.stack.map(i=>i.instanceId===item.instanceId?stamped:i)},stamped,ctx);
    }
  }
  if(card.isTrigger&&counterStorageShape(card.ability))return resolveCounterStorage(state,item,ctx);
  if(card.isTrigger&&counterGrowthAbility(card.ability))return resolveCounterGrowth(state,item,ctx);
  if(card.isAbility&&isUnearthAbility(card.ability))return resolveUnearth(state,item,ctx);
  // EDHREC cluster 218 — encore: a hasty copy for each opponent, attacking that opponent.
  if(card.isAbility&&graveyardTokenCopyShape(card.ability)?.encore){
    const opponents=opponentsOf(state,controller);
    const recipes=encoreTokenRecipes(tokenCopySpec(card.originalCard,{controller}),opponents,card.originalCard?.name||card.name);
    const popped=popStack(state);
    return {handled:true,state:applyMutations({...popped,logHistory:[...popped.logHistory,
      `[Encore] "${card.originalCard?.name||card.name}": a token copy for each opponent (${opponents.map(labelFor).join(', ')||'none'}), each with haste, attacking that opponent this turn if able; they are sacrificed at the beginning of the next end step.`]},
      recipes,controller,{...ctx,resolvingCard:null})};
  }
  if(card.isAbility&&graveyardTokenCopyShape(card.ability)){
    const copy=graveyardTokenCopySpec(card.originalCard,controller,graveyardTokenCopyShape(card.ability));
    return {handled:true,state:applyMutations(popStack(state),copy?[copy]:[],controller,{...ctx,resolvingCard:null})};
  }
  if (card.isTrigger && enchantedAttackReward(card.ability)) {
    const defender = item.triggerContext?.payload?.defender;
    const statics = computeStatics(state);
    const recipients = [controller, ...opponentsOf(state, controller).filter(side =>
      (state[zoneKey(side, 'Battlefield')] || []).some(c => !c.phasedOut && c.attacking &&
        defenderOf(state, c, side) === defender && !c.attackingWalkerId && /\bcreature\b/i.test(effectiveTypeLine(c, statics))))];
    const mutations = recipients.flatMap(side => toMutations({ effects: enchantedAttackReward(card.ability) },
      { state, controller: side, sourceCard: card.originalCard }));
    return { handled: true, state: applyMutations(popStack(state), mutations, controller, { ...ctx, resolvingCard: null }) };
  }
  if(card.isTrigger&&annihilatorCount(card.ability)!==null)return resolveAnnihilator(state,item,ctx);
  if(card.isTrigger&&card.sacrificedReturn)return resolveSacrificeReturn(state,item,ctx);
  if(card.isTrigger&&searchThenLifeShape(card.ability))return resolveSearchThenLife(state,item,ctx);
  if (item.ward) return resolveWard(state,item,ctx);
  if(isRealCard&&frenzyShape(card))return resolveFrenzy(state,item,ctx);
  if(card.isTrigger&&(card.sharedExileTop||card.ability?.sharedExileTop))return resolveSharedExile(state,item,ctx);
  if(card.isTrigger&&card.archivedSacrifice)return resolveArchivedSacrifice(state,item,ctx);
  if(card.ability?.effects?.length===1&&card.ability.effects[0].kind==='rollArchiveReturn')return resolveArchiveReturn(state,item,ctx);
  if (card.isTrigger&&card.ability?.keyword==='exploit') return resolveExploit(state,item,ctx);
  const opponentSequence=(card.ability?[card.ability]:compiledSpellEffects(card)).find(a=>a.effects?.length===1&&a.effects[0].kind==='opponentSequence')?.effects[0];
  if(opponentSequence)return resolveOpponentSequence(state,item,opponentSequence,ctx);
  if (consultationForItem(item)) return resolveConsultation(state,item,ctx);
  // EDHREC cluster 275 — a tempting offer of plain effects (engine/temptingOffers.js).
  if (!card.isAbility && !card.isTrigger) { const offer = soleTemptingOfferEffects(compiledSpellEffects(card)); if (offer) return resolveTemptingOfferEffects(state, item, offer, ctx); }
  if (card.copyInstruction) return resolveCopyInstruction(state,item,ctx);
  if (targetedCopyShape(card.ability)) return resolveTargetedStackCopy(state,item,ctx);
  // EDHREC cluster 272 — a SPELL whose one effect copies a target activated or
  // triggered ability (Vantress Visions) resolves through the same rung.
  if (!card.isAbility && !card.isTrigger) {
    const copySpells = compiledSpellEffects(card);
    if (copySpells.length === 1 && targetedCopyShape(copySpells[0])) return resolveTargetedStackCopy(state, { ...item, card: { ...card, ability: copySpells[0] } }, ctx);
  }
  // EDHREC cluster 115 — a modal spell whose one chosen mode copies a target
  // stack object (Return the Favor's spree) resolves through the copy rung as
  // if that mode were its ability; the mode's target is the item's first.
  // Several modes of a spree with such a mode, one after another (spreeInSteps).
  if (!card.isAbility && !card.isTrigger && item.chosenModes?.length > 1) {
    const modal = soleModalClause(card), steps = spreeInSteps(modal), aimOf = i => (item.modeTargets || []).find(t => t.mode === i)?.targetId ?? null;
    if (steps === 'copyAndChange') {
      const aimed = { ...item, targetCardId: aimOf(1) };
      return resolveChangeTarget({ state: { ...state, stack: state.stack.map(i => i === item || i.instanceId === item.instanceId ? aimed : i) },
        item: aimed, card, controller, ctx, popStack, shape: changeTargetForItem(aimed) });
    }
    const last = modal ? modal.modes.length - 1 : -1;
    if (steps === 'thenTax' && item.chosenModes.includes(last)) {
      const rest = item.chosenModes.filter(i => i !== last).sort((a, b) => a - b);
      return resolveCounterUnlessPay({ state, item: { ...item, targetCardId: aimOf(last) }, card, controller, ctx, popStack, tax: soleCounterUnlessPay([modal.modes[last]]),
        before: modalMutations(modal, rest, { controller, sourceCard: card, state }, Object.fromEntries(rest.map(i => [i, aimOf(i)]))) });
    }
  }
  {
    const modal = !card.isAbility && !card.isTrigger && item.chosenModes?.length === 1 ? soleModalClause(card) : null;
    const mode = modal?.modes?.[item.chosenModes[0]];
    if (mode && targetedCopyShape(mode)) {
      return resolveTargetedStackCopy(state, { ...item, targetCardId: item.targetCardIds?.[0] || item.targetCardId || null, card: { ...card, ability: mode } }, ctx);
    }
    // EDHREC cluster 130 — a counter-unless-pay mode (Izzet Charm) asks its
    // payer through the tax rung; a keep-sacrifice mode (Sheoldred's Edict)
    // walks its printed audience through the edict rung.
    if (mode) {
      const modeTarget = (item.modeTargets || []).find(t => t.mode === item.chosenModes[0])?.targetId ?? item.targetCardIds?.[0] ?? item.targetCardId ?? null;
      const tax = soleCounterUnlessPay([mode]);
      if (tax) return resolveCounterUnlessPay({ state, item: { ...item, targetCardId: modeTarget }, card, controller, ctx, popStack, tax });
      if (soleKeepSacrifice(mode)) {
        const walked = keepSacrificeSpellArm({ state, card, controller, ctx, popStack, ksAbility: { ...mode, effectText: mode.text }, item: { ...item, targetCardId: modeTarget } });
        if (walked) return walked;
      }
      // EDHREC cluster 339 — a sacrifice-gate mode (Witherbloom Charm) asks
      // or picks through the gate's own rung.
      const modeGate = sacrificeGateOf(mode);
      if (modeGate && !modeGate.reflexive) return resolveSacrificeGate(state, item, modeGate, ctx);
      // EDHREC cluster 341 — and "any number, then that many" (Cathartic Pyre).
      const modeShed = modeNumberThenDraw(mode);
      if (modeShed) return resolveNumberThenDraw(state, item, modeShed, ctx);
    }
  }
  // EDHREC cluster 423 — a hand renewal printed as the first mode (Will of the
  // Jeskai): its rung asks each player, and the later chosen modes resolve
  // with the renewal (handRenewal.js `thenModes`).
  {
    const modal = !card.isAbility && !card.isTrigger && item.chosenModes?.length ? soleModalClause(card) : null;
    const renewal = modal && Math.min(...item.chosenModes) === 0 && modal.modes[0]?.effects?.length === 1 && modal.modes[0].effects[0].kind === 'handRenewal'
      ? modal.modes[0].effects[0] : null;
    if (renewal) return resolveHandRenewal(state, item, { ...renewal, thenModes: [...new Set(item.chosenModes)].filter(i => i !== 0).sort((a, b) => a - b) }, ctx);
  }
  if(card.isTrigger&&['undying','persist'].includes(card.keywordReturn?.kind))return resolveUndying(state,item,ctx);
  if(card.isTrigger&&card.keywordReturn?.kind==='earthbend')return resolveEarthbendReturn(state,item,ctx);
  if(card.isTrigger&&card.blitzDraw)return resolveBlitzDraw(state,item,ctx);
  // EDHREC cluster 223 — soulbond's pairing.
  if(card.isTrigger&&card.ability?.effects?.length===1&&card.ability.effects[0].kind==='soulbondPair')return resolveSoulbond(state,item,ctx);
  if(card.isTrigger&&card.grantedTap?.kind==='hauntedOne')return {handled:true,
    state:applyMutations({...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId),
      logHistory:[...state.logHistory,`[Trigger] "${card.name}" grants +2/+0 and undying until end of turn.`]},hauntedOneMutations(state,item),item.controller,ctx)};
  if (borrowedArtifactSpec(card.ability)) return resolveBorrowedAbilities(state,item,ctx);
  if (targetRedirectionShape(card.ability)) return resolveTargetRedirection(state,item,ctx);
  const lookChoose=(card.ability?[card.ability]:compiledSpellEffects(card)).find(a=>a.effects?.length===1&&a.effects[0].kind==='lookChooseGraveyard')?.effects[0];
  if(lookChoose)return resolveLookChooseGraveyard(state,item,lookChoose,ctx);
  // EDHREC cluster 210 — manifest dread's look-and-choose (engine/manifest.js).
  const dread=(card.ability?[card.ability]:compiledSpellEffects(card)).find(a=>a.effects?.length===1&&a.effects[0].kind==='manifestDread')?.effects[0];
  if(dread)return resolveManifestDread(state,item,dread,ctx);
  // "Counter target spell. Its controller manifests dread." (Fear of Impostors): whose spell it was looks and chooses, countered or not.
  if(counterThenDread(card.ability)){
    const theirs=(state.stack||[]).find(i=>i.instanceId===item.targetCardId)?.controller;
    const countered=applyMutations(state,toMutations({...card.ability,effects:[card.ability.effects[0]]},{controller:item.controller,sourceCard:card.originalCard||card,targetId:item.targetCardId,state}),item.controller,{...ctx,resolvingCard:card});
    if(theirs)return resolveManifestDread(countered,{...item,controller:theirs},{times:1},ctx);
  }
  const millReanimate=soleMillReanimate(card.ability?[card.ability]:compiledSpellEffects(card));
  if(millReanimate)return resolveMillReanimate(state,item,millReanimate,ctx);
  // EDHREC cluster 549 — the target opponent's creature card of their choice,
  // under the controller's control (Visions of Dread; Tasha's −2).
  const gift=soleGraveyardGift(card.ability?[card.ability]:compiledSpellEffects(card));
  if(gift)return {handled:true,state:resolveGraveyardGift(state,item,gift,item.targetCardId,ctx)};
  // EDHREC cluster 140 — the resolution-time sacrifice gate (the Disciples).
  // EDHREC cluster 294 — and the reflexive gate on an activation (Grist's −2).
  // EDHREC cluster 312 — and a spell's (Midgar's Reactor Raid).
  const spellGates=card.isTrigger||card.isAbility?[]:compileAbilities(card).filter(a=>a.kind==='spell');
  const sacrificeGate=card.isTrigger||card.isAbility?sacrificeGateOf(card.ability)
    :(spellGates.length===1?sacrificeGateOf(spellGates[0]):null);
  if(sacrificeGate)return resolveSacrificeGate(state,item,sacrificeGate,ctx);
  const sacrificeRoll=(card.ability?[card.ability]:compiledSpellEffects(card)).find(a=>a.effects?.length===1&&a.effects[0].kind==='sacrificeRollReanimate')?.effects[0];
  if(sacrificeRoll)return resolveSacrificeRoll(state,item,sacrificeRoll,ctx);
  // EDHREC cluster 529 — a d20 table whose roll line chooses something first
  // or reads an X its rows define, whose result is changed before the table
  // is read, or whose rows are decisions (Delina, Wild Mage; Wand of Wonder;
  // Lae'zel's Acrobatics; The Deck of Many Things; Treasure Chest):
  // engine/rollTable.js.
  // Above the generic fizzle and every targeted rung, which would roll nothing.
  // The Deck of Many Things' "When that creature dies, its owner loses the game."
  if (card.isTrigger && card.deathLoss) return resolveDeathLoss(state, item, ctx);
  // EDHREC cluster 546 — Stensian Sanguinist's delayed trigger (engine/delayedDepartures.js).
  if (card.isTrigger && card.combatHitPrepare) {
    const popped = popStack(state);
    return { handled: true, state: applyMutations({ ...popped, logHistory: [...popped.logHistory,
      `[Trigger] "${String(card.combatHitPrepare.sourceName).split(' // ')[0]}": "${card.combatHitPrepare.cardName}" dealt combat damage to a player.`] },
      combatHitPrepareMutations(item), controller, { ...ctx, resolvingCard: null }) };
  }
  // EDHREC cluster 547 — Golden Guardian's "When this creature dies this turn,
  // return it to the battlefield transformed under your control.": the card
  // from the graveyard it was put into, with its back face up; gone from
  // there, or with no back face, nothing returns (CR 701.28).
  if (card.isTrigger && card.deathReturnTransformed) {
    const { cardId, cardName } = card.deathReturnTransformed;
    const inYard = allOf(state, 'Graveyard').find(c => c.instanceId === cardId && !c.isToken && canTransform(c));
    const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId), logHistory: [...state.logHistory, inYard
      ? `[Return] "${cardName}" returns to the battlefield transformed under ${labelFor(controller)}'s control.`
      : `[Return] "${cardName}" is no longer in the graveyard it was put into — nothing returns.`] };
    return { handled: true, state: applyMutations(popped, inYard ? [{ type: 'MOVE_CARD', cardId, to: 'battlefield', controller, transformed: true }] : [], controller, { ...ctx, resolvingCard: null }) };
  }
  // Wand of Wonder's free casts are made as it resolves: an engine seat's
  // window is answered here, as every other window is.
  { const rolled = stagedRollTable(item);
    if (rolled) {
      const result = resolveRollTable(state, item, rolled, ctx);
      return result.state?.pendingResolutionCast && seatIsAi(result.state, controller) ? { ...result, state: resolveAutomaticCastChoice(result.state, ctx) } : result;
    } }
  const emblem=anthemEmblemShape(card.ability);
  if(emblem&&(card.isAbility||card.isTrigger))return {handled:true,state:applyMutations(addAnthemEmblem(popStack(state),controller,emblem,card.originalCard,generateInstanceId),[],controller,ctx)};
  // The Beamtown Bullies — the opponent whose turn it is takes the targeted
  // card, hasty and goaded, until the next end step exiles it. Above the
  // registry: its reanimation entry reads the same sentence as the
  // activator's own return and would drop every rider.
  const opponentReanimate=(card.isAbility||card.isTrigger)&&soleOpponentReanimate(card.ability);
  if(opponentReanimate)return resolveOpponentReanimate(state,item,opponentReanimate,ctx);
  // EDHREC cluster 543 — Liliana of the Veil's −6: the target player's
  // permanents in two piles (engine/permanentPiles.js).
  if((card.isAbility||card.isTrigger)&&permanentPilesShape(card.ability))return {handled:true,state:resolvePermanentPiles(state,item,item.targetCardId,ctx)};
  // EDHREC cluster 543 — Teferi, Temporal Pilgrim's −12 (engine/returnShuffle.js).
  if((card.isAbility||card.isTrigger)&&returnShuffleShape(card.ability))return {handled:true,state:resolveReturnShuffle(state,item,item.targetCardId,ctx)};
  const loyaltyChoice=loyaltyChoiceShape(card.ability);
  if(loyaltyChoice){
    if(loyaltyChoice.kind==='artifactReturnEmblem')return {handled:true,state:applyMutations(addArtifactReturnEmblem(popStack(state),controller,generateInstanceId),[],controller,ctx)};
    if(loyaltyChoice.kind==='sacrificeReanimate'&&!zoneTargetLegal(state,graveyardTargetSpec(card.ability),controller,item.targetCardId))return declineWith(`[Fizzle] "${card.name}" has no legal graveyard target; no artifact is sacrificed.`);
    return {handled:true,state:resolveLoyaltyChoice(state,item,loyaltyChoice,ctx)};
  }
  // EDHREC cluster 131 — the Ring's third ability: the creature that blocked
  // the Ring-bearer is sacrificed at end of combat by its controller then.
  if(card.isTrigger&&card.ringBlockSacrifice){
    const r=card.ringBlockSacrifice;
    return {handled:true,state:{...popStack(state),
      delayedDepartures:[...(state.delayedDepartures||[]),{controller,cardId:r.cardId,enteredAt:r.enteredAt,action:'sacrifice',at:'endCombat',turn:turnOrdinal(state),sourceName:'The Ring'}],
      logHistory:[...state.logHistory,`[Ring] "${r.blockerName}" blocked the Ring-bearer — its controller sacrifices it at end of combat.`]}};
  }
  if(card.isTrigger&&card.artifactEmblemReturn)return {handled:true,state:{...popStack(state),
    delayedDepartures:[...(state.delayedDepartures||[]),{...card.artifactEmblemReturn,action:'return',after:endStepKeyOf(state,controller)}]}};
  if (card.isTrigger && card.delayedDraw) return resolveDelayedDraw(state, item, ctx);
  // EDHREC cluster 122 — Final Fortune's delayed loss.
  if (card.isTrigger && card.extraTurnLoss) {
    const { loser, sourceName } = card.extraTurnLoss;
    const popped = popStack(state);
    return { handled: true, state: applyMutations({ ...popped, logHistory: [...popped.logHistory, `[Stack Resolve] "${card.name}": the extra turn from "${sourceName}" is ending — ${labelFor(loser)} loses the game.`] },
      [{ type: 'LOSE_GAME', loser, sourceName }], loser, { ...ctx, resolvingCard: card }) };
  }
  if (card.isTrigger && card.ability?.attackOrOpponentSpellTargeted) return resolveTectonicGiant(state,item,ctx);
  if (card.isTrigger && card.ability?.dragonTargeted) {
    const snapshot=item.triggerContext?.sourceLastKnown||card.originalCard;
    const source=findPermanent(state,snapshot?.instanceId);
    return {handled:true,state:applyMutations(popStack(state),[{
      type:'CHANGE_LIFE',target:item.triggerContext?.payload?.sourceSide,amount:-3,isDamage:true,
      sourceCard:source?.card||snapshot,sourceSide:source?.seat||snapshot?.controller||controller
    }],controller,ctx)};
  }

  if(card.ability?.effects?.length===1&&card.ability.effects[0].kind==='attackersMana'){
    const amount=Math.max(0,allOf(state,'Battlefield').filter(c=>c.attacking&&!c.phasedOut)
      .reduce((n,c)=>n+effectiveStats(state,c).power,0));
    if(!amount)return declineWith(`"${card.originalCard?.name||card.name}" adds no mana because the attackers' total power is zero.`);
    const next={...popStack(state),pendingManaAllocation:{controller,amount,sourceCardName:card.originalCard?.name||card.name,
      restriction:{spellOnly:true},retainThroughTurn:turnOrdinal(state)}};
    return {handled:true,state:seatIsAi(state,controller)?allocateMana(next,automaticManaAllocation(next,controller,amount),rawCtx):next};
  }
  const zoneAbility = card.ability || compiledSpellEffects(card)[0];
  if (card.isTrigger && combatPoisonShape(zoneAbility)) {
    const {damage, defender} = item.triggerContext?.payload || {};
    const amount = Math.max(0, Number(damage) || 0);
    return {handled:true, state:applyMutations(popStack(state),
      liveSeats(state).includes(defender) && amount > 0 ?
        [{type:'ADD_PLAYER_COUNTER', target:defender, counterType:'poison', amount}] :
        [{type:'LOG_MESSAGE', message:`"${card.name}": no player remains to receive poison counters.`}],
      controller, {...ctx, resolvingCard:null})};
  }
  if (card.isTrigger && soleEachImpulse(zoneAbility)) return resolveEachImpulse(state, item, soleEachImpulse(zoneAbility), ctx);
  if(card.isTrigger&&item.triggerContext?.eventType==='cardsExiled'&&zoneAbility?.effects?.length===1){
    const effect=zoneAbility.effects[0],source=card.originalCard;
    if(effect.kind==='counter'&&(effect.target==='this creature'||source?.name?.startsWith(effect.target))){
      const live=findPermanent(state,source.instanceId)?.card;
      if(!live||live.phasedOut||(live.enteredAt??null)!==(source.enteredAt??null))return declineWith(`"${card.name}" cannot put counters on its former source.`);
      return {handled:true,state:applyMutations(popStack(state),[{type:'ADD_COUNTER',cardId:live.instanceId,
        counterType:effect.counterType,amount:effect.amount}],controller,ctx)};
    }
  }
  if(sharedDrawShape(zoneAbility)){
    if(!zoneTargetLegal(state,sharedDrawTargetSpec(zoneAbility),controller,item.targetCardId))
      return declineWith(`[Fizzle] "${card.name}" has no legal opponent target; no player draws.`);
    const mutations=apnapSort(state,[controller,item.targetCardId]).map(side=>({type:'DRAW_CARDS',controller:side,amount:sharedDrawShape(zoneAbility).amount}));
    return {handled:true,state:applyMutations(popStack(state),mutations,controller,{...ctx,resolvingCard:card})};
  }
  if(millDamageChoiceShape(card.ability))return resolveMillDamageChoice(state,item,ctx);
  if(card.isTrigger&&randomDiscardShape(card.ability))return resolveRandomDiscard(state,item,ctx);
  if(card.isTrigger&&discardDrawShape(card.ability))return resolveDiscardDraw(state,item,ctx);
  if(card.isTrigger&&soleTapXPump(card.ability))return resolveTapAttack(state,item,ctx);
  if(card.isTrigger&&soleGraveyardGate(card.ability))return resolveGraveyardExileGate(state,item,ctx);
  // EDHREC cluster 541 — a tap cost paid as the trigger resolves (Thousand Moons Smithy).
  if(card.isTrigger&&soleTapGate(card.ability))return resolveTapGate(state,item,ctx);
  if(revealedHandShape(card.ability))return resolveRevealedHand(state,item,ctx);
  if(card.isAbility&&graveyardXShape(card.ability))return resolveGraveyardX(state,item,ctx);
  if(graveyardReturnShape(zoneAbility)&&((card.isTrigger||card.isAbility)||compiledSpellEffects(card).length===1))
    return resolveGraveyardReturn(state,item,ctx,zoneAbility);
  if(card.isTrigger&&soleDamageScryX(card.ability)){
    const snapshot=item.triggerContext?.sourceLastKnown||card.originalCard,live=findPermanent(state,snapshot?.instanceId);
    const same=live&&(live.card.enteredAt??null)===(snapshot?.enteredAt??null);
    const source=same?live.card:snapshot,sourceSide=same?live.seat:snapshot?.controller||controller;
    const target=findPermanent(state,item.targetCardId),spec={zone:'damageTargets',sourceCard:source};
    if(!zoneTargetLegal(state,spec,controller,item.targetCardId)||target&&
      (target.card.enteredAt??null)!==item.targetEnteredAt)
      return declineWith(`"${card.name}" has no legal damage target and does not resolve.`);
    // Both instructions use the same X, determined now, including current
    // type changes and excluding phased-out permanents.
    const x=countMatching((state[zoneKey(controller,'Battlefield')]||[]).filter(c=>!c.phasedOut),
      soleDamageScryX(card.ability).xCount,computeStatics(state));
    const damage=target?{type:'DAMAGE_CREATURE',cardId:item.targetCardId,amount:x,sourceCard:source,sourceSide}:
      {type:'CHANGE_LIFE',target:item.targetCardId,amount:-x,isDamage:true,sourceCard:source,sourceSide};
    const damaged=applyMutations(state,x>0?[damage]:[],controller,{...ctx,resolvingCard:card,
      deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true});
    return {handled:true,state:resolveScry(damaged,item,x,ctx)};
  }
  // EDHREC cluster 110 — Forgotten Ancient's counter division: the announced
  // shares move from the source to each target still a creature on a
  // battlefield, capped by what the source carries now; no share, or a
  // source that has no counters (or left), moves nothing and is not a refusal.
  if(card.isTrigger&&dividedCountersShape(zoneAbility)){
    const shape=dividedCountersShape(zoneAbility),targets=item.damageTargets||[],answers=item.damageAssignments||[];
    const snapshot=item.triggerContext?.sourceLastKnown||card.originalCard,live=findPermanent(state,snapshot?.instanceId);
    const same=live&&(live.card.enteredAt??null)===(snapshot?.enteredAt??null);
    const name=snapshot?.name||card.name;
    let remaining=same?(normalizeCounters(live.card)[shape.counterType]||0):0;
    const moves=[];
    for(const answer of answers){
      const target=targets.find(t=>t.targetId===answer.targetId),hit=findPermanent(state,answer.targetId);
      if(!target||!hit||hit.card.phasedOut||(hit.card.enteredAt??null)!==target.targetEnteredAt||!/\bcreature\b/i.test(effectiveTypeLine(hit.card,computeStatics(state))))continue;
      const amount=Math.min(Math.max(0,Number(answer.amount)||0),remaining);
      if(amount<=0)continue;
      remaining-=amount;
      moves.push({targetId:answer.targetId,name:hit.card.name,amount});
    }
    const mutations=moves.flatMap(m=>[{type:'REMOVE_COUNTER',cardId:snapshot.instanceId,counterType:shape.counterType,amount:m.amount},
      {type:'ADD_COUNTER',cardId:m.targetId,counterType:shape.counterType,amount:m.amount}]);
    const line=moves.length?`"${name}": moves ${moves.map(m=>`${m.amount} ${shape.counterType} counter${m.amount===1?'':'s'} onto "${m.name}"`).join(', ')}.`
      :`"${name}": no counters move.`;
    return {handled:true,state:applyMutations({...popStack(state),logHistory:[...state.logHistory,line]},mutations,controller,{...ctx,resolvingCard:card})};
  }
  // EDHREC cluster 417 — Expel the Interlopers: a number chosen as it resolves.
  const numberWipe = !card.isTrigger && !card.isAbility ? numberWipeShape(card) : null;
  if (numberWipe) return { handled: true, state: resolveNumberWipe(state, item, numberWipe, ctx) };
  // EDHREC cluster 427 — each player's counters (Agitator Ant, Orzhov Advokist).
  if (card.isTrigger && card.ability?.effects?.length === 1 && card.ability.effects[0].kind === 'eachPlayerCounters')
    return resolveEachPlayerCounters(state, item, card.ability.effects[0], ctx);
  // EDHREC cluster 432 — Eerie Ultimatum: the cards with different names, chosen as it resolves.
  if (!card.isTrigger && !card.isAbility && compiledSpellEffects(card).length === 1 && compiledSpellEffects(card)[0].effects?.[0]?.kind === 'distinctReturn')
    return resolveDistinctReturn(state, item, ctx);
  // Lich-Knights' Conquest: the sacrifice, then as many cards back.
  { const back = !card.isTrigger && !card.isAbility && compiledSpellEffects(card).length === 1 ? soleExchangeReturn(compiledSpellEffects(card)[0]) : null;
    if (back) return resolveExchangeReturn(state, item, back, ctx); }
  { const either = card.isTrigger ? soleCardOrDoor(card.ability) : null; if (either) return resolveCardOrDoor(state, item, either, ctx); }
  // EDHREC cluster 539 — votes, and choices every player makes (engine/polls.js):
  // a spell's poll, or a trigger's (Master of Ceremonies, Tivit).
  { const spells = !card.isTrigger && !card.isAbility ? compiledSpellEffects(card) : [];
    const poll = solePoll(card.isTrigger ? card.ability : spells.length === 1 ? spells[0] : null);
    if (poll) return { handled: true, state: resolvePoll(state, item, poll, ctx) };
    if (!card.isTrigger && !card.isAbility && spells.length === 1 && soleEachOpponentTapGoad(spells[0])) {
      return resolveEachOpponentTapGoad(state, item, ctx, { applyMutations, popStack });
    } }
  // EDHREC cluster 431 — Patriarch's Bidding: every player's type, then the returns.
  if (!card.isTrigger && !card.isAbility && compiledSpellEffects(card).length === 1 && compiledSpellEffects(card)[0].effects?.[0]?.kind === 'typeBidding')
    return resolveTypeBidding(state, item, ctx);
  // EDHREC cluster 420 — Ad Nauseam: a round at a time, repeated by choice.
  if (!card.isTrigger && !card.isAbility && adNauseamShape(card)) return { handled: true, state: resolveAdNauseam(state, item, ctx) };
  // EDHREC cluster 413 — and a divided-damage spell's announced division
  // (Forked Bolt, Fire Covenant), then its draw (Electrolyze).
  const spellDivision=!card.isTrigger&&!card.isAbility?spellDivisionShape(card):null;
  if(card.isTrigger&&dividedDamageShape(zoneAbility)||spellDivision&&item.zoneTargetAnnounced){
    const shape=spellDivision?{amount:spellDivisionAmount(spellDivision,card)}:dividedDamageShape(zoneAbility),targets=item.damageTargets||[],answers=item.damageAssignments;
    if(!validDamageDivision(targets,shape.amount,answers))return {handled:false};
    const snapshot=spellDivision?card:item.triggerContext?.sourceLastKnown||card.originalCard,live=spellDivision?null:findPermanent(state,snapshot?.instanceId);
    const same=live&&(live.card.enteredAt??null)===(snapshot?.enteredAt??null),source=same?live.card:snapshot,sourceSide=same?live.seat:controller;
    const spec={zone:'damageTargets',sourceCard:source},mutations=answers.flatMap(answer=>{
      const target=targets.find(t=>t.targetId===answer.targetId),hit=findPermanent(state,answer.targetId);
      if(!zoneTargetLegal(state,spec,controller,answer.targetId)||!target.isPlayerTarget&&(!hit||(hit.card.enteredAt??null)!==target.targetEnteredAt))return [];
      return [target.isPlayerTarget?{type:'CHANGE_LIFE',target:answer.targetId,amount:-answer.amount,isDamage:true,sourceCard:source,sourceSide}:
        {type:'DAMAGE_CREATURE',cardId:answer.targetId,amount:answer.amount,sourceCard:source,sourceSide,sourceName:source?.name}];
    });
    if(answers.length&&!mutations.length)return declineWith(`"${card.name}" has no legal damage targets and does not resolve.`);
    const rest=spellDivision?.rest?.length?toMutations({effects:spellDivision.rest},{controller,sourceCard:card,state}):[];
    return {handled:true,state:applyMutations(popStack(state),[...mutations,...rest],controller,{...ctx,resolvingCard:card,simultaneousDamage:true})};
  }
  // EDHREC cluster 536 — a shield aimed at any target by an ability or a
  // trigger (Barrenton Medic, Dawnfluke): the creature, planeswalker or
  // player it was aimed at takes the shield while the any-target zone still
  // offers it — the same object as when it was chosen (CR 608.2b).
  if((card.isAbility||card.isTrigger)&&anyTargetShieldSpec(zoneAbility)){
    const source=card.originalCard||card,target=findPermanent(state,item.targetCardId);
    if(!zoneTargetLegal(state,anyTargetShieldSpec(zoneAbility,source),controller,item.targetCardId)||target&&Object.hasOwn(item,'targetEnteredAt')&&
      (target.card.enteredAt??null)!==item.targetEnteredAt)return declineWith(`[Fizzle] "${card.name}" resolves with no legal targets and does nothing.`);
    const popped=popStack(state);
    return {handled:true,state:applyMutations({...popped,logHistory:[...popped.logHistory,`[${card.isTrigger?'Trigger':'Ability'}] "${source.name}": ${zoneAbility.effectText||zoneAbility.raw}`]},
      toMutations(zoneAbility,{controller,sourceCard:source,targetId:item.targetCardId,state,costPaid:item.costPaid||null}),controller,{...ctx,resolvingCard:card})};
  }
  // EDHREC cluster 561 — Undying Flames (exile top until nonland, deal MV damage to any target):
  if (!card.isAbility && !card.isTrigger && compiledSpellEffects(card).some(a => a.effects?.length === 1 && a.effects[0].kind === 'undyingFlamesDamage')) {
    return resolveUndyingFlames(state, item, ctx);
  }
  // A trigger's "target player or planeswalker", aimed as it went on the stack.
  const walkerAim=card.isTrigger&&item.zoneTargetAnnounced&&triggeredWalkerDamageSpec(zoneAbility,card.originalCard);
  if(walkerAim){
    const target=findPermanent(state,item.targetCardId);
    if(!zoneTargetLegal(state,walkerAim,controller,item.targetCardId)||target&&Object.hasOwn(item,'targetEnteredAt')&&(target.card.enteredAt??null)!==item.targetEnteredAt)
      return declineWith(`"${card.name}" has no legal damage target and does not resolve.`);
    return {handled:true,state:applyMutations(popStack(state),toMutations(zoneAbility,{controller,targetId:item.targetCardId,sourceCard:card.originalCard||card,subject:item.triggerContext?.subjectLastKnown||item.triggerContext?.subject||null,state}),controller,{...ctx,resolvingCard:card})};
  }
  if(card.isAbility&&item.announcedDamageTarget&&!triggerTargetSpec(zoneAbility)?.printed||card.isTrigger&&item.zoneTargetAnnounced&&triggeredFlatDamageTargetSpec(zoneAbility)||
    // What a further paragraph does ("Zap deals 1 damage to any target. / Draw a card.") is done in the order
    // written (CR 608.2c): the compiled spell rung takes both. Only "Learn." is asked here.
    !card.isAbility&&!card.isTrigger&&item.targetCardId&&compiledSpellTargetSpec(card)?.spellDamageTarget&&
      compiledSpellEffects(card).slice(1).every(a=>a.effects?.length===1&&a.effects[0].kind==='learn')){
    const live=findPermanent(state,card.originalCard?.instanceId);
    const sameObject=live&&live.card.enteredAt===card.originalCard?.enteredAt;
    const source=sameObject?live.card:card.originalCard||card,sourceSide=sameObject?live.seat:controller;
    // Play report 2026-11-29 — "target opponent or planeswalker" (Theater of
    // Horrors): checked against its own narrower spec, a printed amount.
    const walker=card.isAbility&&!soleAnyTargetDamage(zoneAbility)?walkerDamageTargetSpec(zoneAbility,source):null;
    const spec=walker?{...walker,sourceCard:source}:{zone:'damageTargets',sourceCard:source};
    const target=findPermanent(state,item.targetCardId);
    if(!zoneTargetLegal(state,spec,controller,item.targetCardId)||target&&Object.hasOwn(item,'targetEnteredAt')&&
      (target.card.enteredAt??null)!==item.targetEnteredAt)return declineWith(`"${card.name}" has no legal damage target and does not resolve.`);
    const shape=walker?{amount:Number(zoneAbility.effects[0].amount),riders:[]}:soleAnyTargetDamage(zoneAbility);
    if(shape?.before)state=applyMutations(state,toMutations({effects:shape.before},{controller,sourceCard:source,state}),controller,{...ctx,resolvingCard:null});
    const amount=anyTargetDamageAmount(shape,state,controller,item);
    if(amount===null)return {handled:false};
    const hit=findPermanent(state,item.targetCardId);
    // EDHREC cluster 321 — Banefire's damage can't be prevented for X of 5 or more.
    const unpreventable=!card.isAbility&&!card.isTrigger&&xUnpreventable(card)?{unpreventable:true}:{};
    const damage=hit?{type:'DAMAGE_CREATURE',cardId:item.targetCardId,amount,sourceCard:source,sourceSide,sourceName:source?.name,...unpreventable}:
      {type:'CHANGE_LIFE',target:item.targetCardId,amount:-amount,isDamage:true,sourceCard:source,sourceSide,...unpreventable};
    // EDHREC — the amass riders (Orcish Bowmasters) follow the announced damage.
    // EDHREC cluster 294 — a reflexive payoff's riders read the sacrificed creature.
    const riders=shape?.riders?.length?toMutations({effects:shape.riders},{controller,sourceCard:source,state,costPaid:item.costPaid||null}):[];
    // EDHREC cluster 329 — Bottle-Cap Blast's Treasures for the excess dealt
    // to a permanent: beyond lethal damage (a creature) or its loyalty (a
    // planeswalker), read before the damage lands.
    let excessTokens=[];
    if(shape?.excessTokens&&hit&&amount>0){
      const statics=computeStatics(state),creature=/\bcreature\b/i.test(effectiveTypeLine(hit.card,statics));
      const room=creature?Math.max(0,effectiveStats(state,hit.card).toughness-(Number(hit.card.damageMarked)||0)):
        /\bplaneswalker\b/i.test(effectiveTypeLine(hit.card,statics))?Math.max(0,Number(normalizeCounters(hit.card).loyalty)||0):amount;
      const excess=Math.max(0,amount-room);
      if(excess>0)excessTokens=toMutations({effects:[{...shape.excessTokens,amount:excess}]},{controller,sourceCard:source,state});
    }
    // EDHREC cluster 554 — and a spell's further paragraphs ("Learn.", Igneous
    // Inspiration; "Draw a card.", Zap), after the damage (CR 608.2c).
    const after=!card.isAbility&&!card.isTrigger?compiledSpellEffects(card).slice(1).flatMap(a=>toMutations(a,{controller,sourceCard:source,state,targetId:item.targetCardId,costPaid:item.costPaid||null,xValue:card.xValue})):[];
    return {handled:true,state:applyMutations(popStack(state),[...(amount>0?[damage,...riders,...excessTokens]:[]),...after],controller,{...ctx,resolvingCard:card})};
  }
  const entryDamage = entryDamageTargetSpec(zoneAbility,item.triggerContext?.sourceLastKnown||card.originalCard);
  if (card.isTrigger && entryDamage) {
    if (!zoneTargetLegal(state,entryDamage,controller,item.targetCardId)) return declineWith(`"${card.name}" has no legal target and does not resolve.`);
    const subject = item.triggerContext?.subjectLastKnown || item.triggerContext?.subject;
    const live = findPermanent(state,subject?.instanceId);
    const damageSource = live?.card || subject;
    const sourceSide = live?.seat || subject?.controller || item.triggerContext?.subjectController || controller;
    const statics = computeStatics(state);
    const amount = (state[zoneKey(controller,'Battlefield')]||[]).filter(c=>!c.phasedOut &&
      creatureTypeNames(c,statics).includes(zoneAbility.entrySelfOrType)).length;
    const hit = findPermanent(state,item.targetCardId);
    const mutation = hit ? {type:'DAMAGE_CREATURE',cardId:item.targetCardId,amount,sourceCard:damageSource,sourceSide} :
      {type:'CHANGE_LIFE',target:item.targetCardId,amount:-amount,isDamage:true,sourceCard:damageSource,sourceSide};
    return {handled:true,state:applyMutations(popStack(state),amount>0?[mutation]:[],controller,ctx)};
  }
  if (zoneAbility?.effects?.length===1 && ['lookTopChosenCreature','revealSharedCreatureType','kindredSummons'].includes(zoneAbility.effects[0].kind))
    return resolveCreatureDig(state,item,zoneAbility.effects[0].kind,ctx);
  if (card.isTrigger && zoneAbility?.effects?.length===1 && zoneAbility.effects[0].kind==='damageUnlessSacrifice')
    return resolveSacrificeOrDamage(state,item,zoneAbility,ctx);
  if (card.isTrigger && zoneAbility?.effects?.length===1 && zoneAbility.effects[0].kind==='purification')
    return resolvePurification(state,item,ctx);
  // A spell that does something else in a further paragraph ("Target player
  // mills two cards. / Draw a card.") is the compiled spell rung's, which does
  // both in the order written (CR 608.2c).
  const playerMillSpec = !card.ability && compiledSpellEffects(card).length > 1 ? null
    : playerMillTargetSpec(zoneAbility) || playerBoardPumpSpec(zoneAbility);
  if (playerMillSpec) {
    if (!zoneTargetLegal(state, playerMillSpec, controller, item.targetCardId)) return declineWith(`"${card.name}" has no legal player target and does not resolve.`);
    // EDHREC — the paid record rides along (Altar of Dementia's "cards equal
    // to the sacrificed creature's power"), as the compiled-ability rung's does.
    // EDHREC cluster 229 — and the X an activation chose (Jace, the Perfected Mind's −X).
    return {handled:true,state:applyMutations(popStack(state),toMutations(zoneAbility,{
      controller,targetId:item.targetCardId,sourceCard:card.originalCard || card,state,costPaid:item.costPaid||null,
      ...(item.xValue !== undefined && item.xValue !== null ? { xValue: item.xValue } : {})
    }),controller,{...ctx,resolvingCard:card})};
  }
  const stackSpec = card.isTrigger && !zoneAbility?.effects?.some(e => e.kind === 'unparsed') && counterTargetSpec(zoneAbility, item.instanceId);
  if (stackSpec) {
    if (!zoneTargetLegal(state, stackSpec, controller, item.targetCardId)) return declineWith(`"${card.name}" has no legal stack target and does not resolve.`);
    return { handled:true, state:applyMutations(popStack(state), toMutations(zoneAbility, {
      controller, targetId:item.targetCardId, sourceCard:card.originalCard, state, ...sizedByCounteredSpell(state, zoneAbility, item.targetCardId)
    }), controller, { ...ctx, resolvingCard:card }) };
  }
  const loot = card.isTrigger && optionalLootShape(zoneAbility);
  // EDHREC cluster 534 — a loot behind a life gain (The Celestus) still gains the life.
  if(loot&&loot.gainFirst&&!canChooseDraw(state,controller,loot.draw))return {handled:true,state:applyMutations({...popStack(state),logHistory:[...state.logHistory,
    `[Draw limit] "${card.originalCard?.name}": the optional draw cannot be chosen.`]},[{type:'CHANGE_LIFE',target:controller,amount:loot.gainFirst}],controller,{...ctx,resolvingCard:null})};
  if(loot&&!canChooseDraw(state,controller,loot.draw))return declineWith(`[Draw limit] "${card.originalCard?.name}": the optional draw cannot be chosen.`);
  if (loot) return resolveHandRenewal(state, item, loot, ctx);
  // EDHREC — connive (Ledger Shredder): draw, the discard pick, the counter.
  // EDHREC cluster 386 — and an activated ability's connive N on a target.
  // A trigger's conniving target with none announced (Raffine) is picked as
  // it resolves: an engine seat takes its own most powerful legal creature
  // (the draw and the counter are its own); a human is asked through the
  // click flow, as the targeted-trigger rung below asks.
  if ((card.isTrigger || card.isAbility) && soleConnive(zoneAbility)) {
    const atom = soleConnive(zoneAbility);
    if (atom.target && card.isTrigger && !item.targetCardId) {
      const spec = triggerTargetSpec(zoneAbility, card.originalCard);
      const legal = spec ? legalTargetsForSpec(state, spec, card.originalCard, controller) : [];
      if (!legal.length) return declineWith(`[Trigger] "${card.originalCard?.name || card.name}": no legal target remains.`);
      if (seatIsHuman(state, controller) && !ctx.skipTargeting) return { handled: false };
      if (seatIsAi(state, controller)) {
        const own = legal.filter(c => findPermanent(state, c.instanceId)?.seat === controller);
        const pick = [...(own.length ? own : legal)].sort((a, b) => (Number(effectiveStats(state, b).power) || 0) - (Number(effectiveStats(state, a).power) || 0))[0];
        return resolveConnive(state, { ...item, targetCardId: pick.instanceId }, ctx, atom);
      }
    }
    return resolveConnive(state, item, ctx, atom);
  }
  // EDHREC cluster 153 — and an activated ability's (Magus of the Wheel).
  if ((card.isTrigger || card.isAbility) && zoneAbility?.effects?.length === 1 && zoneAbility.effects[0].kind === 'handRenewal') {
    return resolveHandRenewal(state, item, zoneAbility.effects[0], ctx);
  }
  if(card.isTrigger&&zoneAbility?.effects?.length===1&&zoneAbility.effects[0].kind==='exileGraveyardCopySelf'){
    const spec=graveyardTargetSpec(zoneAbility);
    if(!item.targetCardId)return {handled:true,state:popStack(state)};
    const victim=zoneTargetCandidates(state,spec,controller).find(c=>c.instanceId===item.targetCardId&&c.graveyardObjectId===item.targetGraveyardObjectId);
    if(!victim)return declineWith(`[Fizzle] "${card.name}" no longer has its targeted creature card in the graveyard.`);
    const snapshot=item.triggerContext?.sourceLastKnown||card.originalCard,live=findPermanent(state,snapshot.instanceId)?.card;
    const source=live&&live.enteredAt===snapshot.enteredAt?live:snapshot;
    let next=applyMutations(popStack(state),[{type:'MOVE_CARD',cardId:victim.instanceId,to:'exile'}],controller,ctx);
    if(allOf(next,'Exile').some(c=>c.instanceId===victim.instanceId))next=applyMutations(next,[tokenCopySpec(source,{controller})],controller,ctx);
    return {handled:true,state:next};
  }
  const graveyardCopy = graveyardCopyShape(zoneAbility);
  if (graveyardCopy) {
    const spec = graveyardTargetSpec(zoneAbility);
    if (!zoneTargetLegal(state, spec, controller, item.targetCardId)) return declineWith(`"${card.name}" has no legal graveyard target and does not resolve.`);
    const target = zoneTargetCandidates(state, spec, controller).find(c => c.instanceId === item.targetCardId);
    const copy = tokenCopySpec(target, { controller });
    if (graveyardCopy.artifact) copy.typeLine = addTypesToLine(copy.typeLine, ['Artifact']);
    if (graveyardCopy.haste) copy.permanentKeywords = ['haste'];
    copy.delayedDeparture = { action: graveyardCopy.delayedAction, sourceName: card.originalCard?.name || card.name };
    return { handled: true, state: applyMutations(popStack(state), [copy], controller, { ...ctx, resolvingCard: card }) };
  }
  // EDHREC cluster 533 — Likeness Looter: the card was announced with the
  // activation and its mana value is the X paid; both are checked again as
  // it resolves (CR 608.2b), and only the permanent that activated it
  // becomes the copy — for good, with flying and this ability among its
  // copiable values (CR 707.9b), its counters, damage and tapped state as
  // they were (CR 707.2).
  const likeness = card.isAbility && zoneAbility ? soleBecomeCopyFromGraveyard(zoneAbility) : null;
  if (likeness?.mvX) {
    const source = card.originalCard || card, spec = graveyardTargetSpec(zoneAbility);
    const target = zoneTargetLegal(state, spec, controller, item.targetCardId)
      ? zoneTargetCandidates(state, spec, controller).find(c => c.instanceId === item.targetCardId) : null;
    if (!target) return declineWith(`[Fizzle] "${source.name}" no longer has a legal ${likeness.filter} card in its controller's graveyard to copy.`);
    if (spellManaValue({ ...target, xValue: 0 }) !== Number(item.xValue ?? NaN)) return declineWith(`[Fizzle] "${source.name}": "${target.name}" is not a card with mana value ${item.xValue ?? 'X'}.`);
    const live = findPermanent(state, source.instanceId)?.card;
    const popped = popStack(state);
    if (!live || (live.enteredAt ?? null) !== (source.enteredAt ?? null)) return { handled: true, state: applyMutations(
      { ...popped, logHistory: [...popped.logHistory, `[Ability] "${source.name}" has left the battlefield — nothing becomes a copy of "${target.name}".`] }, [], controller, { ...ctx, resolvingCard: card }) };
    return { handled: true, state: applyMutations(popped,
      [{ type: 'BECOME_COPY', cardId: live.instanceId, sourceId: target.instanceId, untilEndOfTurn: false, keepOwnAbilityText: zoneAbility.raw || null,
        ...(likeness.keywords.length ? { shape: { keywords: likeness.keywords } } : {}) }], controller, { ...ctx, resolvingCard: card }) };
  }
  // EDHREC cluster 60 — the typed graveyard exile with riders (Deathrite
  // Shaman's three abilities, Scavenging Ooze). The announced target is
  // re-checked against the typed spec (CR 608.2b), the card leaves for exile,
  // and the riders settle on THIS resolution: a life change, a fixed mana add,
  // a conditional on the exiled card's type (the counter lands only while the
  // source is still the same object), and "add one mana of any color" — the
  // colour is the controller's question, asked of the human through the
  // chooseOne channel with the exile already applied, answered for a practice
  // seat by the colour its own cards want most.
  // "Return target spell or permanent to its owner's hand" (Venser, Shaper
  // Savant): the object announced, while it still is one (CR 608.2b). A copy
  // of a spell ceases to exist (CR 707.10a).
  const eitherBack = card.isTrigger ? spellOrPermanentBounceSpec(zoneAbility, item.instanceId, card.originalCard) : null;
  if (eitherBack) {
    const target = zoneTargetCandidates(state, eitherBack, controller).find(c => c.instanceId === item.targetCardId);
    if (!target) return declineWith(`[Fizzle] "${card.originalCard?.name || card.name}": its chosen target is no longer legal.`);
    return { handled: true, state: applyMutations(popStack(state), [target.onStack ? { type: 'RETURN_STACK_ITEM_TO_HAND', stackItemId: target.instanceId }
      : { type: 'MOVE_CARD', cardId: target.instanceId, to: 'hand' }], controller, { ...ctx, resolvingCard: card }) };
  }
  const graveyardExile = graveyardExileRiderShape(zoneAbility);
  if (graveyardExile && (card.isAbility || card.isTrigger || (isRealCard && compiledSpellEffects(card).length === 1))) {
    const spec = graveyardTargetSpec(zoneAbility);
    const original = card.originalCard || card;
    // EDHREC cluster 400 — "up to one" with none chosen: the riders that do
    // not read the exiled card still happen (Hazel's Brewmaster's Food).
    const unread = [...graveyardExile.before, ...graveyardExile.riders.filter(r => r.kind === 'token' || r.kind === 'life' || r.kind === 'counter')];
    if (!item.targetCardId && spec.min === 0 && unread.length) {
      const popped = popStack(state);
      return { handled: true, state: applyMutations({ ...popped, logHistory: [...popped.logHistory, `[Resolve] "${original.name}": no card chosen — nothing is exiled.`] },
        toMutations({ effects: unread }, { controller, sourceCard: original, state, targetId: null }), controller, { ...ctx, resolvingCard: isRealCard ? card : null }) };
    }
    if (!item.targetCardId && spec.min === 0) return declineWith(`[Trigger] "${original.name}": no card chosen — nothing is exiled.`);
    if (!zoneTargetLegal(state, spec, controller, item.targetCardId)) {
      return declineWith(`[Fizzle] "${original.name}" no longer has a legal ${spec.hint} to exile.${graveNote}`);
    }
    const victim = zoneTargetCandidates(state, spec, controller).find(c => c.instanceId === item.targetCardId);
    // EDHREC cluster 533 — "with mana value X" (Lazotep Quarry): the X paid is
    // the card's mana value, checked again as it resolves (CR 608.2b).
    if (graveyardExile.exile.mvX && spellManaValue({ ...victim, xValue: 0 }) !== Number(item.xValue ?? NaN)) {
      return declineWith(`[Fizzle] "${original.name}": "${victim.name}" is not a card with mana value ${item.xValue ?? 'X'}.${graveNote}`);
    }
    const victimSeat = seatsOf(state).find(side => (state[zoneKey(side, 'Graveyard')] || []).some(c => c.instanceId === victim.instanceId)) || controller;
    const snapshot = item.triggerContext?.sourceLastKnown || card.originalCard || card;
    const live = (card.isAbility || card.isTrigger) ? findPermanent(state, snapshot?.instanceId)?.card : null;
    const sameObject = !!live && (live.enteredAt ?? null) === (snapshot?.enteredAt ?? null);
    const mctx = { controller, sourceCard: sameObject ? live : snapshot, state, targetId: null, subjectController: victimSeat };
    // EDHREC cluster 416 — a source that reads the cards "exiled with" it links
    // this exile to itself (Hazel's Brewmaster, Agatha's Soul Cauldron).
    const linked = sameObject && linksExile(live) ? { exiledBy: exiledByStamp(live) } : {};
    const reflexives = [];
    const muts = [...(graveyardExile.before.length ? toMutations({ effects: graveyardExile.before }, mctx) : []), { type: 'MOVE_CARD', cardId: victim.instanceId, to: 'exile', ...linked },
      // EDHREC cluster 323 — "You may play that card for as long as it remains exiled" (Savvy Trader).
      ...(graveyardExile.exile.castWindow ? [{ type: 'GRANT_EXILED_CAST', cardId: victim.instanceId, controller, sourceName: original.name, ...graveyardExile.exile.castWindow }] : [])];
    const lines = [`[Resolve] "${original.name}": ${labelFor(controller)} exiles "${victim.name}" from ${possessive(victimSeat)} graveyard.`];
    let anyColor = 0, colors = null, oneHeld = false;
    for (const rider of graveyardExile.riders) {
      if (rider.kind === 'mana' && rider.anyColor) { anyColor += Number(rider.anyColor) || 1; continue; }
      // EDHREC cluster 546 — "If no cards are in that graveyard, flip this
      // creature." (Nezumi Graverobber): the graveyard the card left, read by
      // the applier once the exile has happened; a source that is no longer
      // the same object flips nothing.
      if (rider.kind === 'conditional' && rider.condition.kind === 'thatGraveyardEmpty') {
        if (sameObject) muts.push({ type: 'CONDITIONAL', condition: { kind: 'seatGraveyardEmpty', seat: victimSeat }, controller,
          sourceCardId: live.instanceId, sourceName: original.name, then: toMutations({ effects: rider.then }, mctx) });
        continue;
      }
      if (rider.kind === 'conditional') {
        // "Permanent card" is no word of the type line (CR 110.4a): Lion Sash.
        const holds = rider.condition.type === 'permanent' ? isPermanentCard(victim) : new RegExp(`\\b${rider.condition.type}\\b`, 'i').test(victim.typeLine || '');
        // "Otherwise" is neither this nor any type asked before it (Misfortune Teller).
        const branch = holds ? rider.then : !oneHeld && rider.otherwise || [];
        oneHeld ||= holds;
        if (!branch.length) { lines.push(`[Resolve] "${original.name}": "${victim.name}" was not a ${rider.condition.type} card — nothing more happens.`); continue; }
        // EDHREC cluster 416 — a reflexive trigger: on the stack after the exile, its target announced.
        if (rider.reflexive) { reflexives.push(rider); continue; }
        // "Add {R} or {G}" (Klothys, God of Destiny): one of those, its controller's choice.
        const mana = branch.find(t => t.kind === 'mana');
        if (mana) { anyColor += 1; colors = mana.choice.map(c => c[1]); }
        const thenEffects = branch.filter(t => t !== mana && (t.kind !== 'counter' || sameObject || !(card.isAbility || card.isTrigger)));
        muts.push(...toMutations({ effects: thenEffects }, mctx));
        continue;
      }
      // "It gains haste until your next turn" behind a copy is the token (Offspring's Revenge), not the exiled card.
      if (rider.kind === 'grantItUntilNextTurn') {
        const made = muts.at(-1);
        if (made?.type === 'CREATE_TOKEN') made.nextTurnKeywords = rider.keywords;
        continue;
      }
      // EDHREC cluster 533 — "Then exile all other Nightmare tokens" (Abyssal Harvester) is read behind its copy.
      muts.push(...toMutations({ effects: [rider] }, rider.kind === 'tokenCopyOfSubject' ? { ...mctx, subject: victim } : rider.kind === 'exileOtherTokens' ? { ...mctx, behindCopy: true } : mctx));
    }
    if (anyColor > 0) {
      const COLOR_NAMES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
      const options = Object.entries(COLOR_NAMES).filter(([sym]) => !colors || colors.includes(sym)).map(([sym, name]) => ({
        label: `Add ${anyColor}×{${sym}} (${name})`, muts: [{ type: 'ADD_MANA', controller, mana: { [sym]: anyColor } }] }));
      if (seatIsHuman(state, controller)) {
        // chooseOne raised only from a trigger rung or an ability wrapper,
        // never for a real card: the shape refuses the any-colour rider on a
        // spell (zoneTargets.js graveyardExileRiderShape), so the intake's
        // disposal question never arises here.
        return { handled: true, requests: [{
          type: 'chooseOne', who: 'player', sourceCardName: original.name,
          labels: options.map(o => o.label), min: 1, max: 1, optionMutations: options.map(o => o.muts),
          preMutations: [{ type: 'LOG_MESSAGE', message: lines[0] }, ...muts]
        }] };
      }
      const wanted = preferredManaColor(state, controller), pick = !colors || colors.includes(wanted) ? wanted : colors[0];
      muts.push({ type: 'ADD_MANA', controller, mana: { [pick]: anyColor } });
      lines.push(`[Resolve] "${original.name}": ${labelFor(controller)} adds ${anyColor}×{${pick}}.`);
    }
    const popped = popStack(state);
    let resolved = applyMutations({ ...popped, logHistory: [...popped.logHistory, ...lines] }, muts, controller,
      { ...ctx, resolvingCard: isRealCard ? card : null });
    for (const rider of reflexives) resolved = stackReflexiveAbility(resolved, mctx.sourceCard, controller, {
      kind: 'triggered', timing: 'triggered', trigger: rider.raw.split(',')[0], effects: rider.then, raw: rider.raw, effectText: rider.raw,
      id: `${mctx.sourceCard?.instanceId}#reflexive.exiled`, costs: [], confidence: 'parsed' });
    return { handled: true, state: resolved };
  }
  // EDHREC cluster 395 — the plain trigger "exile (up to one) target card from
  // a graveyard" (Veteran Survivor; Soul-Guide Lantern's entry): the announced
  // card, re-checked (CR 608.2b), leaves for exile; "up to one" with no card
  // chosen does nothing.
  { const plain = card.isTrigger && zoneAbility?.effects?.length === 1 ? zoneAbility.effects[0] : null;
    if (plain?.kind === 'exileTarget' && plain.zone === 'graveyard' && !plain.cardTypes?.length && !plain.audience) {
      const spec = graveyardTargetSpec(zoneAbility), original = card.originalCard || card;
      if (!item.targetCardId) return declineWith(`[Trigger] "${original.name}": no card chosen — nothing is exiled.`);
      if (!zoneTargetLegal(state, spec, controller, item.targetCardId)) return declineWith(`[Fizzle] "${original.name}" no longer has its targeted card in a graveyard.${graveNote}`);
      const victim = zoneTargetCandidates(state, spec, controller).find(c => c.instanceId === item.targetCardId);
      const victimSeat = seatsOf(state).find(side => (state[zoneKey(side, 'Graveyard')] || []).some(c => c.instanceId === victim.instanceId)) || controller;
      const popped = popStack(state);
      return { handled: true, state: applyMutations({ ...popped, logHistory: [...popped.logHistory,
        `[Resolve] "${original.name}": ${labelFor(controller)} exiles "${victim.name}" from ${possessive(victimSeat)} graveyard.`] },
        [{ type: 'MOVE_CARD', cardId: victim.instanceId, to: 'exile' }], controller, ctx) };
    } }
  // EDHREC cluster 59 — the hand-to-battlefield put (Sneak Attack, Elvish
  // Piper, Quicksilver Amulet; Through the Breach as a spell). WHICH card is
  // the decision: the human picks through the hand pick (declining is an
  // answer when the text says "may"), the practice seat takes the costliest
  // card. The put is the applier's PUT_FROM_HAND with the pick named and the
  // riders (haste, the end-step departure) handed to the entry path.
  // EDHREC cluster 106 — Last March of the Ents: the draw lands first (it is
  // what fills the hand), then any number of creature cards from that hand.
  // A human picks through the hand pick, the draw as the request's pre-atoms
  // so the pick opens over the drawn hand; a seat the engine answers for puts
  // every creature card it holds, which is what the card is cast to do.
  const march = drawThenPutShape(zoneAbility);
  if (march && isRealCard && compiledSpellEffects(card).length === 1) {
    const original = card.originalCard || card;
    const handKey = zoneKey(controller, 'Hand');
    const drawMutations = toMutations({ effects: [march.draw] }, { controller, sourceCard: card, targetId: null, state });
    const drawn = drawMutations.length ? applyMutations(state, drawMutations, controller, { ...ctx, resolvingCard: null }) : state;
    const legal = putCandidates(drawn, controller, march.put);
    const drewNote = drawMutations.length ? `draws ${drawMutations[0].amount} card${drawMutations[0].amount === 1 ? '' : 's'}` : 'draws nothing (no creature with toughness)';
    if (seatIsHuman(state, controller) && legal.length > 0) {
      return { handled: true, requests: [{
        type: 'cardPick', zone: handKey, filterTypes: ['creature'], count: legal.length, min: 0,
        action: 'putToBattlefield', tapped: false, preMutations: drawMutations,
        label: `put any number of creature cards from your hand onto the battlefield`,
        sourceCardName: original.name
      }] };
    }
    const popped = popStack(drawn);
    const puts = seatIsHuman(state, controller) ? [] : legal;
    return { handled: true, state: applyMutations(
      { ...popped, logHistory: [...popped.logHistory, `[Resolve] "${original.name}": ${labelFor(controller)} ${drewNote}${puts.length ? ` and puts ${puts.map(c => `"${c.name}"`).join(', ')} from hand onto the battlefield` : ' — no creature card in hand to put onto the battlefield'}.`] },
      puts.map(c => ({ type: 'PUT_FROM_HAND', controller, cardId: c.instanceId, types: ['creature'] })),
      controller, { ...ctx, resolvingCard: card }) };
  }
  // EDHREC cluster 119 — Anticausal Vestige's leave trigger: the draw lands
  // first (it is what may bring the card), then ONE permanent card from the
  // drawn hand, its mana value capped by the controller's lands, may go onto
  // the battlefield tapped. A human picks among exactly the legal cards
  // (`candidateIds`, read off the drawn hand), or declines.
  const drawPut = drawThenPutOneShape(zoneAbility);
  if (drawPut && (card.isAbility || card.isTrigger || (isRealCard && compiledSpellEffects(card).length === 1)))
    return resolveDrawThenPut(state, item, drawPut, ctx);
  // EDHREC cluster 151 — the split searches (engine/splitSearch.js).
  const splitSearch = soleSplitSearch(zoneAbility);
  // EDHREC cluster 314 — Cultivate's own text keeps its registry entry
  // (effects.js 'ramp-search'); the template serves the same split under
  // other names (Flare of Cultivation, Navigation Orb).
  if (splitSearch && !(splitSearch.cultivate && matchEffect(card)) && (card.isAbility || card.isTrigger || (isRealCard && compiledSpellEffects(card).length === 1))) return resolveSplitSearch(state, item, splitSearch, ctx);
  // EDHREC cluster 150 — several cards, or several putters (Ghalta, Wrenn and
  // Seven, Ugin's −10, Tempting Wurm, Hunted Wumpus): engine/handPutWalk.js.
  const handPutWalk = handPutWalkShape(zoneAbility);
  if (handPutWalk && (card.isAbility || card.isTrigger || (isRealCard && compiledSpellEffects(card).length === 1))) return resolveHandPutWalk(state, item, handPutWalk, ctx);
  const printedPut = solePutFromHandShape(zoneAbility);
  if (printedPut && (card.isAbility || card.isTrigger || (isRealCard && compiledSpellEffects(card).length === 1))) {
    const original = card.originalCard || card;
    const handKey = zoneKey(controller, 'Hand');
    // EDHREC cluster 150 — Kodama of the East Tree: capped by the mana value
    // of the permanent whose entry fired it (its object as it entered).
    const subject = item.triggerContext?.subject || item.triggerContext?.subjectLastKnown;
    // EDHREC cluster 399 — Broodcaller Scourge: no costlier than the damage that fired it.
    const putShape = printedPut.mvMax === 'eventAmount'
      ? { ...printedPut, mvCap: Math.max(0, Number(eventAmountOf(item.triggerContext?.eventType, item.triggerContext?.payload, card.ability)) || 0) }
      : printedPut.mvMax === 'subjectMv'
      ? { ...printedPut, mvCap: Math.max(0, Number(subject?.cmc) || 0) } : printedPut;
    const types = (putShape.types || []).map(t => String(t).toLowerCase());
    const legal = putCandidates(state, controller, putShape);
    // EDHREC cluster 350 — a put "tapped and attacking" attacks whom the triggering attacker attacks (Ilharg).
    const attackedSeat = item.triggerContext?.payload?.defender;
    const printedRiders = putRidersOf(putShape, original.name, original.instanceId);
    const riders = printedRiders?.attacking && isSeatId(attackedSeat) ? { ...printedRiders, attackingDefender: attackedSeat } : printedRiders;
    const typeWords = types.join(' or ');
    if (legal.length === 0) return declineWith(`[Resolve] "${original.name}": no ${typeWords} card in hand to put onto the battlefield.${graveNote}`);
    if (seatIsHuman(state, controller)) {
      return { handled: true, requests: [{
        // EDHREC cluster 543 — a type of several words ("Vampire creature") is no type-line filter: the legal cards are named.
        type: 'cardPick', zone: handKey, ...(Number.isFinite(putShape.mvCap) || types.some(t => /\s/.test(t)) ? { candidateIds: legal.map(c => c.instanceId) } : { filterTypes: types }),
        count: 1, min: putShape.optional ? 0 : 1,
        action: 'putToBattlefield', tapped: !!putShape.tapped, ...(riders ? { riders } : {}),
        label: `put a ${typeWords} card from your hand onto the battlefield${putShape.tapped ? ' tapped' : ''}${putShape.haste ? ' with haste' : ''}${putShape.departure ? ` — ${putShape.departure} it at the beginning of the next end step` : ''}${putShape.artifactCounters ? ` — an artifact gets ${putShape.artifactCounters} +1/+1 counter${putShape.artifactCounters === 1 ? '' : 's'}` : ''}`,
        sourceCardName: original.name
      }] };
    }
    const pick = aiPutPick(legal);
    const popped = popStack(state);
    return { handled: true, state: applyMutations(
      { ...popped, logHistory: [...popped.logHistory, `[Resolve] "${original.name}": ${labelFor(controller)} puts "${pick.name}" from hand onto the battlefield.`] },
      [{ type: 'PUT_FROM_HAND', controller, cardId: pick.instanceId, types, ...(putShape.tapped ? { tapped: true } : {}), ...(riders ? { putRiders: riders } : {}) }],
      controller, { ...ctx, resolvingCard: isRealCard ? card : null }) };
  }
  if (card.isTrigger && card.delayedDeparture) {
    const record = card.delayedDeparture;
    if(['sacrifice','exile'].includes(record.action)&&Array.isArray(record.objects)){
      const ids=new Map(record.objects.map(o=>[o.cardId,o.enteredAt]));
      const targets=(record.action==='exile'?allOf(state,'Battlefield'):state[zoneKey(controller,'Battlefield')]||[])
        .filter(c=>!c.phasedOut&&ids.has(c.instanceId)&&ids.get(c.instanceId)===(c.enteredAt??null));
      return {handled:true,state:applyMutations({...popStack(state),logHistory:[...state.logHistory,
        `[Delayed] ${labelFor(controller)} ${record.action==='exile'?'exiles':'sacrifices'} ${targets.length} token(s) created by "${record.sourceName}".`]},
        targets.map(c=>({type:'MOVE_CARD',cardId:c.instanceId,to:record.action==='exile'?'exile':'graveyard',...(record.action==='sacrifice'?{sacrifice:true}:{})})),controller,ctx)};
    }
    // EDHREC cluster 547 — Conqueror's Galleon: the same object, exiled at end
    // of combat and returned to the battlefield with its back face up.
    if(record.action==='exileReturnTransformed'){
      const hit=findPermanent(state,record.cardId),live=hit&&(hit.card.enteredAt??null)===(record.enteredAt??null)&&!hit.card.phasedOut?hit.card:null;
      if(!live)return declineWith(`"${card.name}": that permanent is no longer on the battlefield.`);
      return {handled:true,state:applyMutations({...popStack(state),logHistory:[...state.logHistory,
        `[Delayed] "${live.name}" is exiled at end of combat, then returns transformed.`]},
        [{type:'EXILE_RETURN_SELF',cardId:live.instanceId,enteredAt:live.enteredAt??null,transformed:true,...(record.underYourControl?{controller}:{})}],controller,ctx)};
    }
    // EDHREC cluster 548 — "transform it at the beginning of the next upkeep"
    // (Archangel Avacyn; Aang, at the Crossroads): the same object, and only
    // if it has not transformed since the trigger was created (CR 701.28g).
    if(record.action==='transform'){
      const hit=findPermanent(state,record.cardId),live=hit&&(hit.card.enteredAt??null)===(record.enteredAt??null)&&!hit.card.phasedOut?hit.card:null;
      if(!live||(live.transformCount||0)!==(record.count||0))return {handled:true,state:applyMutations({...popStack(state),logHistory:[...state.logHistory,
        `[Delayed] "${record.sourceName}" ${live?'has transformed since':'is no longer on the battlefield'} — it does not transform.`]},[],controller,ctx)};
      return {handled:true,state:applyMutations(popStack(state),[{type:'TRANSFORM',cardId:live.instanceId,enteredAt:record.enteredAt??null,count:record.count||0}],controller,ctx)};
    }
    // EDHREC cluster 382 — Berserk: the same creature, destroyed if it attacked this turn.
    if(record.action==='destroyIfAttacked'){
      const hit=findPermanent(state,record.cardId),live=hit&&(hit.card.enteredAt??null)===(record.enteredAt??null)&&!hit.card.phasedOut?hit.card:null;
      if(!live)return declineWith(`"${card.name}": that creature is no longer on the battlefield.`);
      if(!((live.attacksThisTurn||0)>0))return {handled:true,state:applyMutations({...popStack(state),logHistory:[...state.logHistory,
        `[Delayed] "${live.name}" did not attack this turn, so "${record.sourceName}" does not destroy it.`]},[],controller,ctx)};
      return {handled:true,state:applyMutations({...popStack(state),logHistory:[...state.logHistory,
        `[Delayed] "${record.sourceName}" destroys "${live.name}", which attacked this turn.`]},[{type:'DESTROY_ALL',filter:{cardIds:[live.instanceId]}}],controller,ctx)};
    }
    // EDHREC cluster 334 — Teferi, Hero of Dominaria: up to N of its controller's lands.
    if(record.action==='untapLands'){
      const muts=toMutations({effects:[{kind:'untapLands',amount:record.amount}]},{controller,state,sourceCard:{name:record.sourceName}});
      return {handled:true,state:applyMutations({...popStack(state),logHistory:[...state.logHistory,
        `[Delayed] "${record.sourceName}": ${labelFor(controller)} untaps up to ${record.amount} lands.`]},muts,controller,ctx)};
    }
    if(record.action==='return'){
      const target=(state[zoneKey(controller,'Graveyard')]||[]).find(c=>c.instanceId===record.cardId&&c.graveyardObjectId===record.graveyardObjectId);
      if(!target)return declineWith(`"${card.name}" cannot find the same card in its owner's graveyard.`);
      return {handled:true,state:applyMutations(popStack(state),[{type:'MOVE_CARD',cardId:target.instanceId,to:'battlefield',controller}],controller,ctx)};
    }
    // EDHREC cluster 161 — The Scarab God: the same card, still in a graveyard,
    // to its owner's hand.
    if(record.action==='handFromGraveyard'){
      const seat=seatsOf(state).find(s=>(state[zoneKey(s,'Graveyard')]||[]).some(c=>c.instanceId===record.cardId&&(record.graveyardObjectId==null||c.graveyardObjectId===record.graveyardObjectId)));
      if(!seat)return declineWith(`"${card.name}" cannot find that card in a graveyard — it already left.`);
      return {handled:true,state:applyMutations({...popStack(state),logHistory:[...state.logHistory,
        `[Delayed] "${state[zoneKey(seat,'Graveyard')].find(c=>c.instanceId===record.cardId).name}" returns to its owner's hand at the beginning of the end step.`]},
        [{type:'MOVE_CARD',cardId:record.cardId,to:'hand'}],controller,ctx)};
    }
    // EDHREC cluster 62 — Eerie Interlude's return: the card still in exile
    // (any seat's pile; a card that left exile in between is a new object
    // the record no longer names) comes back under its owner's control.
    if (record.action === 'handFromExile') {
      const target = allOf(state, 'Exile').find(c => c.instanceId === record.cardId && c.exileReturnId === record.exileReturnId);
      if (!target) return declineWith(`"${card.name}" cannot find the same card in exile.`);
      return { handled: true, state: applyMutations(popStack(state), [{ type: 'MOVE_CARD', cardId: target.instanceId, to: 'hand', unrevealed: true }], controller, ctx) };
    }
    // EDHREC cluster 323 — Glimpse the Impossible: the cards still exiled with
    // it go to their owners' graveyards, and a token for each.
    if (record.action === 'exiledWithToGraveyardTokens') {
      const exiled = seatsOf(state).flatMap(s => (state[zoneKey(s, 'Exile')] || []).filter(c => c.exiledWith === record.exiledWith));
      const muts = [...exiled.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard' })),
        ...(exiled.length ? toMutations({ effects: [{ ...record.token, amount: exiled.length }] }, { controller, state }) : [])];
      return { handled: true, state: applyMutations({ ...popStack(state), logHistory: [...state.logHistory,
        `[Delayed] "${record.sourceName}": ${exiled.length} card(s) still exiled go to the graveyard${exiled.length ? `, and ${exiled.length} token(s) are created` : ''}.`] },
        muts, controller, ctx) };
    }
    // EDHREC cluster 532 — Mnemonic Betrayal: the cards it exiled that are
    // still exiled return to their owners' graveyards.
    if (record.action === 'exiledWithToGraveyards') {
      const exiled = seatsOf(state).flatMap(s => (state[zoneKey(s, 'Exile')] || []).filter(c => c.exiledWith === record.exiledWith));
      return { handled: true, state: applyMutations({ ...popStack(state), logHistory: [...state.logHistory,
        `[Delayed] "${record.sourceName}": ${exiled.length} card(s) still exiled return to their owners' graveyards.`] },
        exiled.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard' })), controller, ctx) };
    }
    // EDHREC cluster 532 — Dragonhawk, Fate's Tempest: damage to each opponent
    // for each card of that resolution still exiled; the cards stay exiled.
    // Dragonhawk as it is, or as it last existed (CR 608.2h).
    if (record.action === 'exiledWithBurn') {
      const exiled = seatsOf(state).flatMap(s => (state[zoneKey(s, 'Exile')] || []).filter(c => c.exiledWith === record.exiledWith));
      const hit = findPermanent(state, record.source?.instanceId);
      const live = hit && (hit.card.enteredAt ?? null) === (record.source?.enteredAt ?? null) ? hit : null;
      const total = exiled.length * (Number(record.amount) || 0);
      return { handled: true, state: applyMutations({ ...popStack(state), logHistory: [...state.logHistory,
        `[Delayed] "${record.sourceName}": ${exiled.length} of those cards ${exiled.length === 1 ? 'is' : 'are'} still exiled${total ? ` — it deals ${total} damage to each opponent` : ''}.`] },
        total ? opponentsOf(state, controller).map(target => ({ type: 'CHANGE_LIFE', target, amount: -total, isDamage: true,
          sourceCard: live?.card || record.source?.snapshot || { name: record.sourceName, typeLine: '' }, sourceSide: live?.seat || controller })) : [], controller, ctx) };
    }
    // EDHREC cluster 288 — Resurrection Orb: the creature that died, still the
    // same card in its graveyard, comes back under its owner's control.
    if(record.action==='returnFromGraveyard'){
      const seat=seatsOf(state).find(s=>(state[zoneKey(s,'Graveyard')]||[]).some(c=>c.instanceId===record.cardId&&(record.graveyardObjectId==null||c.graveyardObjectId===record.graveyardObjectId)));
      if(!seat)return declineWith(`"${card.name}" cannot find that card in a graveyard — it already left.`);
      const target=(state[zoneKey(seat,'Graveyard')]||[]).find(c=>c.instanceId===record.cardId);
      // EDHREC cluster 367 — "under your control" (Marchesa): the record's controller.
      const owner=record.underYourControl?record.controller:record.owner||ownerOf(target,seat);
      return {handled:true,state:applyMutations({...popStack(state),logHistory:[...state.logHistory,
        `[Delayed] "${target.name}" returns to the battlefield under ${labelFor(owner)}'s control at the beginning of the end step ("${record.sourceName}").`]},
        // EDHREC cluster 312 — an Aura returned attached to the creature it names, while that creature is still there.
        // EDHREC cluster 547 — or with its back face up (Loyal Cathar, Biolume Egg); a card with no back face stays (CR 701.28).
        [{type:'MOVE_CARD',cardId:target.instanceId,to:'battlefield',controller:owner,...(record.transformed?{transformed:true}:{}),
          ...(record.attachedTo&&findPermanent(state,record.attachedTo)?{attachedTo:record.attachedTo}:{})}],owner,ctx)};
    }
    if(record.action==='returnFromExile'){
      const seat=seatsOf(state).find(s=>(state[zoneKey(s,'Exile')]||[]).some(c=>c.instanceId===record.cardId));
      const target=seat?(state[zoneKey(seat,'Exile')]||[]).find(c=>c.instanceId===record.cardId):null;
      if(!target)return declineWith(`"${card.name}" cannot find that card in exile — it already left.`);
      const owner=record.underYourControl?record.controller:record.owner||ownerOf(target,seat);
      const returned=applyMutations({...popStack(state),logHistory:[...state.logHistory,
        `[Blink] "${target.name}" returns to the battlefield under ${labelFor(owner)}'s control at the beginning of the end step ("${record.sourceName}").`]},
        [{type:'MOVE_CARD',cardId:target.instanceId,to:'battlefield',controller:owner,...(record.tapped?{tapped:true}:{}),
          // EDHREC cluster 240 — Parting Gust returns it with a +1/+1 counter.
          ...(record.entryCounters?{entryCounters:{...record.entryCounters}}:{}),...(record.creatureCounters?{creatureCounters:record.creatureCounters}:{})}],owner,ctx);
      // EDHREC cluster 400 — Phelia: "If it entered under your control, put a
      // +1/+1 counter on Phelia" — the same Phelia, still on the battlefield.
      const counted=record.sourceCounters;
      if(!counted||findPermanent(returned,target.instanceId)?.seat!==record.controller)return {handled:true,state:returned};
      const host=findPermanent(returned,counted.sourceId)?.card;
      if(!host||(host.enteredAt??null)!==counted.sourceEnteredAt)return {handled:true,state:{...returned,logHistory:[...returned.logHistory,
        `[Delayed] "${record.sourceName}" has left the battlefield — no counter is put on it.`]}};
      return {handled:true,state:applyMutations(returned,Object.entries(counted.counters).map(([counterType,amount])=>({type:'ADD_COUNTER',cardId:host.instanceId,counterType,amount})),record.controller,ctx)};
    }
    const target = allOf(state, 'Battlefield').find(c => c.instanceId === record.cardId && !c.phasedOut&&(!record.unearthId||c.unearthed?.id===record.unearthId)&&
      (!record.dashId||c.dashId===record.dashId)&&(!record.blitzId||c.blitzId===record.blitzId)&&(!record.putId||c.putId===record.putId)&&(!record.warpId||c.warpId===record.warpId)&&
      (record.enteredAt===undefined||(c.enteredAt??null)===record.enteredAt));
    // EDHREC cluster 58 — dash: "it's returned from the battlefield to its
    // owner's hand at the beginning of the next end step." The same object
    // only (the dash stamp and entry ordinal): a Ragavan that left and came
    // back is a new object the record no longer names.
    if (record.action === 'hand') {
      if (!target) return declineWith(`"${card.name}" has no matching permanent to return — it already left the battlefield.`);
      return { handled: true, state: applyMutations({ ...popStack(state), logHistory: [...state.logHistory,
        `[${record.dashId ? 'Dash' : 'Return'}] "${target.name}" returns to its owner's hand at the beginning of the end step.`] },
        [{ type: 'MOVE_CARD', cardId: target.instanceId, to: 'hand' }], controller, ctx) };
    }
    // EDHREC cluster 353 — Hellkite Courser's commander goes back to its
    // owner's command zone at the beginning of the next end step.
    if (record.action === 'commandZone') {
      if (!target) return declineWith(`"${card.name}" has no matching permanent to return — it already left the battlefield.`);
      return { handled: true, state: applyMutations({ ...popStack(state), logHistory: [...state.logHistory,
        `[Return] "${target.name}" returns to the command zone at the beginning of the end step.`] },
        [{ type: 'MOVE_CARD', cardId: target.instanceId, to: 'commandZone' }], controller, ctx) };
    }
    // EDHREC cluster 119 — warp: the same object is exiled, and its OWNER may
    // cast it from exile on a later turn for as long as it stays there.
    if (record.warpId) {
      if (!target) return declineWith(`"${card.name}" has no matching permanent to exile — it already left the battlefield.`);
      const owner = ownerOf(target, seatOfPermanent(state, target.instanceId) || controller);
      return { handled: true, state: applyMutations({ ...popStack(state), logHistory: [...state.logHistory,
        `[Warp] "${target.name}" is exiled at the beginning of the end step — ${labelFor(owner)} may cast it from exile on a later turn.`] },
        [{ type: 'MOVE_CARD', cardId: target.instanceId, to: 'exile' },
          { type: 'GRANT_EXILED_CAST', cardId: target.instanceId, controller: owner, duration: 'whileExiled', laterTurn: true, sourceName: target.name }],
        controller, ctx) };
    }
    // EDHREC — Necromancy's cleanup sacrifice names the permanent's CURRENT
    // controller (the record carries no unearth id); a token record keeps its own.
    const sacrificer = record.action === 'sacrifice' && (record.at === 'cleanup' || record.at === 'endCombat') && target ? seatOfPermanent(state, target.instanceId) : controller;
    if (!target || (record.action === 'sacrifice' && !(state[zoneKey(sacrificer, 'Battlefield')] || []).includes(target))) {
      return declineWith(`"${card.name}" has no matching permanent its controller can ${record.action}.`);
    }
    // EDHREC cluster 59 — a put rider's departure (Sneak Attack) says so in
    // the log, as the dash return does; a token's sweep stays as it was.
    const popped = record.putId ? { ...popStack(state), logHistory: [...state.logHistory,
      `[Put] "${target.name}" is ${record.action === 'exile' ? 'exiled' : 'sacrificed'} at the beginning of the end step — "${record.sourceName}" put it onto the battlefield.`] }
      // EDHREC cluster 64 — Rally the Ancestors' upkeep exile says so.
      : record.at === 'upkeep' ? { ...popStack(state), logHistory: [...state.logHistory,
      `[Return] "${target.name}" is ${record.action === 'exile' ? 'exiled' : 'sacrificed'} at the beginning of the upkeep — "${record.sourceName}" returned it.`] }
      : record.at === 'endCombat' ? { ...popStack(state), logHistory: [...state.logHistory,
      `[Ring] "${target.name}" is sacrificed at end of combat — it blocked the Ring-bearer.`] } : popStack(state);
    return { handled: true, state: applyMutations(popped, [{ type:'MOVE_CARD', cardId:target.instanceId,
      to:record.action === 'exile' ? 'exile' : 'graveyard', ...(record.action === 'sacrifice' ? { sacrifice: true } : {}) }], sacrificer, ctx) };
  }
  // EDHREC — a reanimation Aura (Animate Dead) resolving onto its graveyard
  // target, and its entry trigger returning that card (engine/reanimationAura.js).
  if (isRealCard && isAura(card) && enchantScope(card) === 'graveyard') {
    // A target that left its graveyard fizzles the Aura SPELL — the generic
    // fizzle disposal, never declineWith, which would enter the permanent.
    if (!graveyardCardOf(state, item.targetCardId) || !/\bcreature\b/i.test(graveyardCardOf(state, item.targetCardId).card.typeLine || '')) {
      const popped = popStack(state);
      return { handled: true, state: { ...popped, ...toGrave(popped),
        logHistory: [...popped.logHistory, `[Fizzle] "${card.name}" no longer has a creature card in a graveyard to enchant.${graveNote}`] } };
    }
    return resolveGraveyardAuraSpell({ state, item, card, controller, ctx });
  }
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    const returnAbility = (card.ability ? [card.ability] : matchTriggeredAbilities(card.originalCard, item.triggerContext.eventType, {
      controller, subjectController: item.triggerContext.subjectController || controller,
      subject: item.triggerContext.subject || card.originalCard, state, ...(item.triggerContext.payload || {}) })).find(a => soleGraveyardAuraReturn(a));
    if (returnAbility) return resolveGraveyardAuraReturn({ state, item, card, controller, ctx });
  }
  const graveyardShape = graveyardSpellShape(zoneAbility);
  if (graveyardShape) {
    const spec=graveyardTargetSpec(zoneAbility);
    // EDHREC cluster 67 — Mizzix's Mastery overloaded: "each" instant or
    // sorcery card in the caster's graveyard is exiled and copied, every copy
    // offered in one cast window; the spell exiles itself either way.
    if (graveyardShape.action==='copyCast' && card.isOverloaded && overloadEffects(card)?.[0]?.effects?.[0]?.each) {
      const exileSelf=!!graveyardShape.exileSelf||compiledSpellEffects(card).some(a=>a.effects?.some(e=>e.kind==='exileSelfSpell'));
      const targets=zoneTargetCandidates(state,spec,controller);
      if(!targets.length){
        const popped=popStack(state);
        return {handled:true,state:applyMutations({...popped,logHistory:[...popped.logHistory,`[Spell] "${card.name}" (overloaded): no instant or sorcery card in ${labelFor(controller)}'s graveyard — nothing to copy.`]},[],controller,
          {...ctx,resolvingCard:card,exileOnResolve:ctx.exileOnResolve||exileSelf})};
      }
      let next=applyMutations(state,targets.map(t=>({type:'MOVE_CARD',cardId:t.instanceId,to:'exile'})),controller,
        {...ctx,deferStateBasedActions:true,deferTriggerAnnouncement:true});
      const copies=targets.map(t=>{const c={...t,instanceId:generateInstanceId('card_copy'),owner:controller,isCopy:true};delete c.graveyardObjectId;delete c.castPermission;return c;});
      next={...next,[zoneKey(controller,'Exile')]:[...(next[zoneKey(controller,'Exile')]||[]),...copies],
        logHistory:[...next.logHistory,`[Spell] "${card.name}" (overloaded): ${labelFor(controller)} exiles ${targets.length} card(s) from their graveyard and may cast the copies without paying their mana costs.`]};
      next=beginExiledResolutionCast(next,{...item,exileOnResolve:item.exileOnResolve||exileSelf},copies,{multiple:true,cleanup:'removeCopies'});
      return {handled:true,state:seatIsAi(next,controller)?resolveAutomaticCastChoice(next,ctx):next};
    }
    if (!zoneTargetLegal(state,spec,controller,item.targetCardId)) return declineWith(`"${card.name}" has no legal graveyard target and does not resolve.`);
    const target=zoneTargetCandidates(state,spec,controller).find(c=>c.instanceId===item.targetCardId);
    if(spec.graveyardIdentity&&target.graveyardObjectId!==item.targetGraveyardObjectId)return declineWith(`[Fizzle] "${card.name}" cannot find the same card in the graveyard.`);
    if (graveyardShape.action==='copyCast') {
      let next=applyMutations(state,[{type:'MOVE_CARD',cardId:target.instanceId,to:'exile'}],controller,
        {...ctx,deferStateBasedActions:true,deferTriggerAnnouncement:true});
      const copy={...target,instanceId:generateInstanceId('card_copy'),owner:controller,isCopy:true};
      delete copy.graveyardObjectId;delete copy.castPermission;
      next={...next,[zoneKey(controller,'Exile')]:[...(next[zoneKey(controller,'Exile')]||[]),copy]};
      // EDHREC cluster 67 — Mizzix's Mastery's self-exile rides its own atom.
      const exileSelf=!!graveyardShape.exileSelf||compiledSpellEffects(card).some(a=>a.effects?.some(e=>e.kind==='exileSelfSpell'));
      next=beginExiledResolutionCast(next,{...item,exileOnResolve:item.exileOnResolve||exileSelf},[copy],{cleanup:'removeCopies'});
      return {handled:true,state:seatIsAi(next,controller)?resolveAutomaticCastChoice(next,ctx):next};
    }
    // EDHREC cluster 133 — Snapcaster Mage / Flashback: the target gains
    // flashback until end of turn (a stamp keyed to its graveyard object).
    if (graveyardShape.action==='grantFlashback') return {handled:true,state:applyMutations(popStack(state),
      [{type:'GRANT_FLASHBACK',cardIds:[target.instanceId],controller,sourceName:card.originalCard?.name||card.name}],controller,{...ctx,resolvingCard:card})};
    if (graveyardShape.action==='cast') {
      // EDHREC cluster 532 — Tinybones, the Pickpocket: at the card's own cost, with mana of any type.
      const begun=beginGraveyardResolutionCast(state,item,[target],{exileCast:!!graveyardShape.exileIfGraveyard,ownCost:!!graveyardShape.ownCost,anyType:!!graveyardShape.anyType});
      return {handled:true,state:seatIsAi(state,controller)?resolveAutomaticCastChoice(begun,ctx):begun};
    }
    let next=applyMutations(popStack(state),[{type:'MOVE_CARD',cardId:target.instanceId,to:'exile'}],controller,{...ctx,resolvingCard:card});
    for(const side of seatsOf(next)) next[zoneKey(side,'Exile')]=(next[zoneKey(side,'Exile')]||[]).map(c=>c.instanceId!==target.instanceId?c:
      graveyardShape.action==='linkedExile'?{...c,linkedExile:linkedExileKey(card.originalCard||card)}:
      {...c,castPermission:{by:controller,free:false,anyColor:true,anyType:true,expiresAfterTurn:windowExpiry(state,controller,'endOfTurn'),
        // EDHREC cluster 133 — "if that spell would be put into a graveyard, exile it instead": the graveyard only.
        exileOnResolve:true,exileScope:'graveyard',sourceName:card.originalCard?.name||card.name}});
    return {handled:true,state:next};
  }
  if (card.ability?.effects?.length===1 && card.ability.effects[0].kind==='castLinkedExile') {
    const key=linkedExileKey(card.originalCard);
    const cards=seatsOf(state).flatMap(side=>(state[zoneKey(side,'Exile')]||[]).filter(c=>c.linkedExile===key));
    return {handled:true,state:(seatIsAi(state,controller)?resolveAutomaticCastChoice(beginExiledResolutionCast(state,item,cards,{multiple:true}),ctx):beginExiledResolutionCast(state,item,cards,{multiple:true}))};
  }

  if(card.isTrigger && item.zoneTargetAnnounced && cycleCounterShape(card.ability))return resolveCycleCounters(state,item,ctx);
  if (card.isTrigger && card.ability?.optionalOtherCounter) {
    const target=findPermanent(state,item.targetCardId)?.card;
    if(item.targetCardId&&(!target||(target.enteredAt??null)!==item.targetEnteredAt||
      !zoneTargetLegal(state,announcedTriggerSpec(item),controller,item.targetCardId)))return declineWith(`[Fizzle] "${card.name}" has no legal target.`);
    return {handled:true,state:applyMutations(popStack(state),item.targetCardId?toMutations(card.ability,{
      state,controller,sourceCard:card.originalCard,targetId:item.targetCardId
    }):[],controller,{...ctx,resolvingCard:card})};
  }
  // A collapsed modal (collapseModes) never reaches this arm with chosenModes:
  // its mode replaces the ability in the same step the mode is chosen.
  if (card.isTrigger && card.ability?.announcedModes) {
    const mode=card.ability.modes[item.chosenModes?.[0]], spec=announcedTriggerSpec(item);
    if (!mode || spec && !zoneTargetLegal(state,spec,controller,item.targetCardId)) return declineWith(`[Fizzle] "${card.name}" has no legal target.`);
    return {handled:true,state:applyMutations(popStack(state),toMutations(mode,{
      state,controller,sourceCard:card.originalCard,targetId:item.targetCardId
    }),controller,{...ctx,resolvingCard:card})};
  }

  if (card.isAbility && card.ability?.effects?.length===1 && card.ability.effects[0].targetMin===0) {
    const spec={...triggerTargetSpec(card.ability),sourceCard:card.originalCard};
    if (item.targetCardId && !zoneTargetLegal(state,spec,controller,item.targetCardId)) return declineWith(`[Fizzle] "${card.name}" has no legal target.`);
    return {handled:true,state:applyMutations(popStack(state),item.targetCardId?toMutations(card.ability,{
      state,controller,sourceCard:card.originalCard,targetId:item.targetCardId
    }):[],controller,{...ctx,resolvingCard:card})};
  }
  // EDHREC cluster 439 — Perpetual Timepiece: the graveyard cards picked as it resolves.
  // EDHREC cluster 508 — and a trigger's (The Bath Song's chapter III).
  if ((card.isAbility || card.isTrigger) && graveyardShuffleSpec(card.ability)) return { handled: true, state: resolveGraveyardShuffle(state, item, graveyardShuffleSpec(card.ability), ctx) };
  if(card.isAbility && card.ability?.effects?.length===1 && card.ability.effects[0].kind==='revealEntrySelfDamage')
    return {handled:true,state:resolveRevealEntry(state,item,card.ability.effects[0],ctx)};
  if(card.isTrigger && card.ability?.imprintCharacteristics){
    if(!zoneTargetLegal(state,announcedTriggerSpec(item),controller,item.targetCardId))return declineWith(`[Fizzle] "${card.name}" has no legal nontoken creature target.`);
    return {handled:true,state:resolveImprint(state,item,ctx)};
  }
  if(card.isTrigger&&linkedControlShape(card.ability)){
    if(!zoneTargetLegal(state,announcedTriggerSpec(item),controller,item.targetCardId))return declineWith(`[Fizzle] "${card.name}" has no legal opponent's permanent target.`);
    const original=card.originalCard,source=findPermanent(state,original.instanceId)?.card;
    if(!source||source.phasedOut||source.enteredAt!==original.enteredAt)return declineWith(`"${card.name}" has no effect because its source already left the battlefield.`);
    return {handled:true,state:applyMutations(popStack(state),[{type:'GAIN_CONTROL',cardId:item.targetCardId,controller,
      sourceId:source.instanceId,sourceEnteredAt:source.enteredAt,whileSourcePresent:true,lockAbilitiesAndCombat:true}],controller,ctx)};
  }
  if(card.isAbility && card.ability?.effects?.length===1 && card.ability.effects[0].kind==='damagedPlayerWipe'){
    const targets=damagedPlayerWipeTargets(state,card.originalCard,item.xValue??0);
    return {handled:true,state:applyMutations(popStack(state),targets.map(c=>({type:'MOVE_CARD',cardId:c.instanceId,to:'graveyard',destroy:true})),controller,{...ctx,resolvingCard:card})};
  }
  if(card.isAbility && card.ability?.effects?.length===1 && card.ability.effects[0].kind==='playerSequence'){
    const steps=card.ability.effects[0].steps,ids=item.targetCardIds;
    if(!Array.isArray(ids) || ids.length!==steps.length || new Set(ids).size!==ids.length)return declineWith(`[Fizzle] "${card.name}" has invalid player targets.`);
    const legal=legalPlayerTargets(state,item.controller,item.card),mutations=steps.flatMap((step,i)=>legal.includes(ids[i])
      ? toMutations({effects:[step]},{state,controller:ids[i],sourceCard:card.originalCard}) : []);
    if(!ids.some(id=>legal.includes(id)))return declineWith(`[Fizzle] "${card.name}" has no legal player targets.`);
    return {handled:true,state:applyMutations(popStack(state),mutations,controller,{...ctx,resolvingCard:card})};
  }
  const tokenTarget=card.isTrigger && playerTokenTarget(card.ability);
  if(tokenTarget){
    if(!zoneTargetLegal(state,tokenTarget,controller,item.targetCardId))return declineWith(`[Fizzle] "${card.name}" has no legal player target.`);
    const given=card.ability.effects[0];
    const mutations=given.kind==='tokenCopyOfSelf' ? toMutations({effects:[given]},{state,controller,targetId:item.targetCardId,sourceCard:card.originalCard,sourceLastKnown:item.triggerContext?.sourceLastKnown})
      : toMutations({effects:[given.token]},{state,controller:item.targetCardId,sourceCard:card.originalCard});
    // EDHREC cluster 546 — and what follows the tokens for the trigger's own
    // controller (Emeritus of Truce's count, read once they are made).
    const rider=playerTokenRider(card.ability);
    if(rider)mutations.push(...toMutations({effects:[rider]},{state,controller,sourceCard:findPermanent(state,card.originalCard?.instanceId)?.card||card.originalCard}));
    return {handled:true,state:applyMutations(popStack(state),mutations,controller,{...ctx,resolvingCard:card})};
  }
  const passRoll=card.isAbility && soleRollTokensPass(card.ability);
  if(passRoll){
    const source=card.originalCard,roll=performRoll(state,controller,passRoll.sides,1);
    const order=liveSeats(state),index=order.indexOf(controller);
    const recipient=index<0?null:order[(index+(passRoll.direction==='right'?order.length-1:1))%order.length];
    const mutations=toMutations({effects:[{...passRoll.token,amount:roll.kept[0]}]},{state,controller,sourceCard:source});
    const current=findPermanent(state,source.instanceId);
    if(recipient && current && !current.card.phasedOut && current.card.enteredAt===source.enteredAt)
      mutations.push({type:'GAIN_CONTROL',cardId:source.instanceId,controller:recipient});
    mutations.push({type:'DICE_ROLLED',controller});
    const popped=popStack(state);
    return {handled:true,state:applyMutations({...popped,logHistory:[...popped.logHistory,
      ...rollLogLines(roll,{controller,sides:passRoll.sides,label:source.name})]},mutations,controller,{...ctx,resolvingCard:card})};
  }
  const sameName=card.isTrigger && sameNameTargetSpec(card.ability,item.triggerContext?.sourceLastKnown||card.originalCard);
  if(sameName){
    if(item.targetCardId&&(!zoneTargetLegal(state,sameName,controller,item.targetCardId)||
      (findPermanent(state,item.targetCardId)?.card.enteredAt??null)!==(item.targetEnteredAt??null)))return declineWith(`[Fizzle] "${card.name}" has no legal same-name creature target.`);
    return {handled:true,state:applyMutations(popStack(state),item.targetCardId?[{type:'MOVE_CARD',cardId:item.targetCardId,to:'graveyard',destroy:true}]:[],controller,{...ctx,resolvingCard:card})};
  }
  const conditionalRemoval=card.isTrigger && conditionalRemovalTarget(card.ability,card.originalCard);
  if (conditionalRemoval) {
    if (!zoneTargetLegal(state,conditionalRemoval,controller,item.targetCardId)) return declineWith(`[Fizzle] "${card.name}" has no legal attacking creature target.`);
    return {handled:true,state:applyMutations(popStack(state),toMutations(card.ability,{
      state,controller,sourceCard:card.originalCard,targetId:item.targetCardId
    }),controller,{...ctx,resolvingCard:card})};
  }
  const groupedReturn = groupedSpellTargets(card);
  if (groupedReturn) {
    const groups=item.targetGroups;
    if (!Array.isArray(groups)) return declineWith(`[Fizzle] "${card.name}" has no announced target selection.`);
    const specs=groupedTargetSpecs(card);
    const ids=[...new Set(groups.filter(g=>specs[g.group] && zoneTargetLegal(state,specs[g.group],controller,g.targetId)).map(g=>g.targetId))];
    if (groups.length && !ids.length) return {handled:true,state:applyMutations({...popStack(state),
      logHistory:[...state.logHistory,`[Fizzle] "${card.name}" has no legal targets and does not resolve.`]},[],controller,{
      ...ctx,rebound:false,resolvingCard:card
    })};
    return {handled:true,state:applyMutations(popStack(state),[
      ...ids.map(cardId=>({type:'MOVE_CARD',cardId,to:'hand'})),
      ...(groupedReturn.exileSelf?[{type:'EXILE_RESOLVING_SPELL'}]:[])
    ],controller,{...ctx,resolvingCard:card})};
  }

  // Several targets, each its own printed "target" (spellSlots.js): what the
  // spell does to each of those that are still legal, in the printed order.
  { const slots = !card.isTrigger && !card.isAbility ? spellSlots(card) : null;
    if (slots) {
      const groups = item.targetGroups;
      if (!Array.isArray(groups)) return declineWith(`[Fizzle] "${card.name}" has no announced target selection.`);
      const specs = groupedTargetSpecs(card);
      const targets = specs.map((_, k) => groups.find(g => g.group === k && groupedTargetLegal(state, specs, controller, groups, g))?.targetId ?? null);
      const gift = giftMutations(state, card, controller);
      const mutations = flagSpellDamage([...gift.mutations, ...slotMutations(slots, targets, { controller, sourceCard: card, state, costPaid: item.costPaid || null,
        castFrom: item.castFrom ?? null, castDuringOwnMain: !!item.castDuringOwnMain })], card.instanceId);
      const next = applyMutations({ ...popStack(state), logHistory: [...state.logHistory, ...gift.logs] }, mutations, controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: { ...next, logHistory: [...next.logHistory, `[Spell] "${card.name}" resolves from its own text.`] } };
    } }

  // EDHREC cluster 279 — Deflecting Palm's source of its controller's choice.
  { const shield = !card.isTrigger && !card.isAbility && soleChosenSourceShield(compiledSpellEffects(card));
    if (shield) return resolveChosenSourceShield(state, item, shield, ctx); }
  // EDHREC cluster 407 — Baral's Expertise's bounce is the hand-cast rung's (below).
  // EDHREC cluster 512 — and Secret Tunnel's activation, its pair of targets.
  const fixedTargets = ((card.isTrigger || (card.isAbility && sharedTypeGrantSpec(card.ability))) && fixedAbilityTargets(card.ability)) ||
    [fixedSpellTargetSpec(card, state, controller, item)].find(spec => spec && !spec.handCastAfter) || null;
  // EDHREC cluster 276 — per-opponent targets in graveyards (Sepulchral Primordial).
  if (fixedTargets?.zone === 'graveyard') return resolvePerOpponentGraveyard(state, item, fixedTargets, ctx);
  if (fixedTargets) {
    const chosenIds=item.targetCardIds || (item.targetCardId ? [item.targetCardId] : []);
    // EDHREC cluster 276 — a per-opponent target is still controlled by the
    // opponent it was chosen for ("that player controls"), or it is illegal.
    // EDHREC cluster 400 — a player is the same player still (Drakuseth's
    // any target): the refs follow permanents.
    const legalIds = chosenIds.filter(id => fixedTargetLegal(state, card.originalCard || card, controller, id, fixedTargets) &&
      (!item.fixedTargetRefs || (fixedTargets.anyTarget && liveSeats(state).includes(id)) || item.fixedTargetRefs.some(ref => ref.cardId === id && (findPermanent(state,id)?.card.enteredAt ?? null) === ref.enteredAt &&
        (!ref.seat || findPermanent(state,id)?.seat === ref.seat))));
    // EDHREC cluster 512 — each of Secret Tunnel's targets is checked alone
    // (CR 608.2b: one gone, the other is still made unblockable), and two that
    // no longer share a creature type are both illegal.
    const ids = fixedTargets.sharedCreatureType && legalIds.length > 1 && !shareCreatureType(state, legalIds) ? [] : legalIds;
    if (!ids.length && (chosenIds.length || fixedTargets.min > 0)) return declineWith(`[Fizzle] "${card.name}" has no legal targets.`);
    // EDHREC cluster 524 — a promised gift is delivered before the spell's
    // other effects (engine/gift.js), here as on the spell rung: Wear Down's
    // promised form is this session's. Every outcome below applies through it;
    // a spell whose targets are all gone does not resolve, so gives nothing.
    const gift = card.isAbility || card.isTrigger ? { mutations: [], logs: [] } : giftMutations(state, card, controller);
    const applyGifted = (s, mutations, ...more) => applyMutations(gift.logs.length ? { ...s, logHistory: [...s.logHistory, ...gift.logs] } : s, [...gift.mutations, ...mutations], ...more);
    if (fixedTargets.action === 'exileStack') return { handled: true, state: applyGifted(popStack(state),
      [{ type: 'EXILE_STACK_SPELLS', stackItemIds: ids }], controller, { ...ctx, resolvingCard: card }) };
    // EDHREC cluster 62 — the multi-target blink: every target leaves, then
    // every one returns (under the caster for Ghostly Flicker, its owner for
    // Displace and Brago), each a new object whose entry triggers fire; the
    // end-step form (Eerie Interlude) exiles them and records one delayed
    // return per card, keyed to the object in exile; the phase-out (Clever
    // Concealment, Guardian of Faith) phases them out together.
    if (['blink', 'blinkEndStep', 'phaseOut'].includes(fixedTargets.action)) {
      const sourceName = card.originalCard?.name || card.name;
      const popped = popStack(state);
      const named = ids.map(id => ({ id, card: findPermanent(state, id)?.card, seat: seatOfPermanent(state, id) }));
      const ownerFor = (t) => ownerOf(t.card, t.seat || controller);
      const list = named.map(t => `"${t.card?.name}"`).join(', ');
      if (fixedTargets.action === 'phaseOut') return { handled: true, state: applyGifted(popped,
        ids.length ? [{ type: 'PHASE_OUT', cardIds: ids, sourceName }] : [{ type: 'LOG_MESSAGE', message: `"${sourceName}" resolves with nothing to phase out.` }],
        controller, { ...ctx, resolvingCard: card }) };
      if (fixedTargets.action === 'blink') return { handled: true, state: applyGifted(popped, ids.length ? [
        { type: 'LOG_MESSAGE', message: `"${sourceName}" blinks ${list} — they leave and return.` },
        ...named.map(t => ({ type: 'MOVE_CARD', cardId: t.id, to: 'exile', controller: ownerFor(t) })),
        ...named.map(t => ({ type: 'MOVE_CARD', cardId: t.id, to: 'battlefield', controller: fixedTargets.returnControl === 'you' ? controller : ownerFor(t), summoningSickness: true }))
      ] : [{ type: 'LOG_MESSAGE', message: `"${sourceName}" resolves with nothing to blink.` }], controller, { ...ctx, resolvingCard: card }) };
      const records = named.map(t => ({ controller, cardId: t.id, owner: ownerFor(t), action: 'returnFromExile', sourceName, after: endStepKeyOf(state, controller) }));
      return { handled: true, state: applyGifted(
        { ...popped, delayedDepartures: [...(popped.delayedDepartures || []), ...records] },
        ids.length ? [
          { type: 'LOG_MESSAGE', message: `"${sourceName}" exiles ${list} — they return at the beginning of the next end step.` },
          ...named.map(t => ({ type: 'MOVE_CARD', cardId: t.id, to: 'exile', controller: ownerFor(t) }))
        ] : [{ type: 'LOG_MESSAGE', message: `"${sourceName}" resolves with nothing to exile.` }],
        controller, { ...ctx, resolvingCard: card }) };
    }
    // EDHREC cluster 139 — Terastodon: the destroy writes the casualty
    // ledger, and each controller whose permanent was put into a graveyard
    // this way makes that many tokens (an indestructible or regenerated
    // target is not; a destroyed token was; Rest in Peace's exile was not).
    // Curse of the Swine exiles instead, and counts what reached exile.
    if (['destroy', 'exile'].includes(fixedTargets.action) && fixedTargets.perCasualtyToken) {
      const exiling = fixedTargets.action === 'exile';
      const source = card.originalCard || card, key = `${card.instanceId || source.instanceId}:casualties`;
      const unit = toMutations({ effects: [{ ...fixedTargets.perCasualtyToken, amount: 1 }] }, { controller, sourceCard: source, state });
      return { handled: true, state: applyGifted(popStack(state), ids.length ? [
        ...(exiling ? ids.map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'exile', casualtyKey: key })) : [{ type: 'DESTROY_ALL', filter: { cardIds: ids }, casualtyKey: key }]),
        { type: 'COUNT_SIZED', perSeat: true, controller, sourceCard: { instanceId: source.instanceId, name: source.name },
          xFrom: { kind: 'casualties', key, zone: exiling ? 'exile' : 'graveyard', types: ['permanent'] },
          parts: unit.map(mutation => ({ mutation, scale: { amount: 1 } })) }
      ] : [{ type: 'LOG_MESSAGE', message: `"${source.name}" resolves with no targets — nothing is ${exiling ? 'exiled' : 'destroyed'}.` }], controller, { ...ctx, resolvingCard: card }) };
    }
    // EDHREC cluster 250 — a support spell's untargeted rest, read as it happens (after the counters).
    // EDHREC cluster 276 — and a per-opponent steal's ("The Ring tempts you.").
    // EDHREC cluster 277 — the spell's X rides along (Pest Infestation's "twice X" Pests).
    const rest = fixedTargets.rest ? [{ type: 'EMIT_ATOMS_LIVE', effects: fixedTargets.rest, controller,
      sourceCard: { instanceId: (card.originalCard || card).instanceId, name: (card.originalCard || card).name,
        ...(card.xValue != null ? { xValue: card.xValue, manaCost: card.manaCost, typeLine: card.typeLine } : {}) } }] : [];
    if (rest.length && fixedTargets.action === 'counter') return { handled: true, state: applyGifted(popStack(state), [
      ...ids.map(cardId => ({ type: 'ADD_COUNTER', cardId, amount: fixedTargets.amount, counterType: fixedTargets.counterType })), ...rest],
      controller, { ...ctx, resolvingCard: card }) };
    // EDHREC cluster 276 — the per-opponent actions. "Until this enchantment
    // leaves the battlefield" (Grasp of Fate, Bronzebeak Foragers) links each
    // exile to the source, and nothing is exiled once it has left (CR
    // 610.3c); "third from the top" (Riptide Gearhulk) is a depth in each
    // owner's library; a steal (Blatant Thievery; until end of turn, untapped
    // and with the riders, In the Darkness Bind Them and Hideous Taskmaster).
    // EDHREC cluster 277 — the X-count actions: X token copies of each target
    // (Doppelgang), and "five times X damage to each of up to X targets"
    // (Crackle with Power), a player's face as well as a permanent.
    if (['copyTokens', 'damage'].includes(fixedTargets.action)) {
      const source = card.originalCard || card, x = Math.max(0, Number(card.xValue) || 0);
      const done = mutations => ({ handled: true, state: applyGifted(popStack(state), [...mutations, ...rest], controller, { ...ctx, resolvingCard: card }) });
      if (!ids.length) return done([{ type: 'LOG_MESSAGE', message: `"${source.name}" resolves with no targets.` }]);
      // EDHREC cluster 300 — a fixed count with the copy's exceptions and departure (Twinflame).
      const copies = Number.isSafeInteger(fixedTargets.copies) ? fixedTargets.copies : x;
      const { exceptKeywords, atNextEndStep } = fixedTargets;
      if (fixedTargets.action === 'copyTokens') return done(copies > 0
        ? ids.flatMap(targetId => toMutations({ effects: [{ kind: 'tokenCopyOfTarget', amount: copies, ...(exceptKeywords ? { exceptKeywords } : {}), ...(atNextEndStep ? { atNextEndStep } : {}) }] }, { controller, sourceCard: source, state, targetId }))
        : [{ type: 'LOG_MESSAGE', message: `"${source.name}": X is 0 — no tokens are created.` }]);
      // EDHREC cluster 400 — Drakuseth: each target its printed amount, by the
      // order it was chosen in (the first "any target", then the "other" ones).
      if (fixedTargets.amounts) return done(ids.map(id => {
        const amount = fixedTargets.amounts[chosenIds.indexOf(id)] ?? fixedTargets.amounts.at(-1);
        return liveSeats(state).includes(id)
          ? { type: 'CHANGE_LIFE', target: id, amount: -amount, isDamage: true, sourceCard: { ...source }, sourceSide: controller }
          : { type: 'DAMAGE_CREATURE', cardId: id, amount, sourceName: source.name, sourceCard: { ...source }, sourceSide: controller };
      }));
      // EDHREC cluster 307 — Fireball: X divided evenly among the targets, rounded down.
      const amount = fixedTargets.evenly ? Math.floor(x / ids.length) : (fixedTargets.per || 1) * x;
      if (amount <= 0) return done([{ type: 'LOG_MESSAGE', message: `"${source.name}" deals no damage — X is 0.` }]);
      return done(ids.map(id => liveSeats(state).includes(id)
        ? { type: 'CHANGE_LIFE', target: id, amount: -amount, isDamage: true, sourceCard: { ...source }, sourceSide: controller }
        : { type: 'DAMAGE_CREATURE', cardId: id, amount, sourceName: source.name, sourceCard: { ...source }, sourceSide: controller }));
    }
    if (['exileUntilLeaves', 'tuck', 'gainControl', 'exchangeControl'].includes(fixedTargets.action)) {
      // EDHREC cluster 521 — a target may be a spell on the stack (Commit).
      const spellOf = id => (state.stack || []).find(i => i.instanceId === id);
      const source = card.originalCard || card, named = ids.map(id => `"${findPermanent(state, id)?.card.name ?? spellOf(id)?.card?.name}"`).join(', ');
      const done = mutations => ({ handled: true, state: applyGifted(popStack(state), [...mutations, ...rest], controller, { ...ctx, resolvingCard: card }) });
      if (!ids.length) return done([{ type: 'LOG_MESSAGE', message: `"${source.name}" resolves with no targets.` }]);
      if (fixedTargets.action === 'exchangeControl') {
        return done(ids.length === 2
          ? [{ type: 'EXCHANGE_CONTROL', cardIds: [ids[0], ids[1]], sourceName: source.name }]
          : [{ type: 'LOG_MESSAGE', message: `"${source.name}" resolves without two legal targets — no exchange.` }]);
      }
      if (fixedTargets.action === 'exileUntilLeaves') {
        if (!exilingObjectPresent(state, exiledByStamp(source))) return done([{ type: 'LOG_MESSAGE', message: `"${source.name}" has already left the battlefield — nothing is exiled.` }]);
        const stamp = exiledByStamp(findPermanent(state, source.instanceId).card, { untilLeaves: true });
        return done(ids.map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'exile', exiledBy: stamp })));
      }
      // EDHREC cluster 521 — a spell leaves the stack without being countered
      // (its copy ceases to exist, CR 707.10a), for its owner's library — the
      // spell's controller is only the hint ownerOf falls back on; a token
      // reaches the library and ceases to exist (CR 111.7).
      if (fixedTargets.action === 'tuck') return done([{ type: 'LOG_MESSAGE', message: `"${source.name}" puts ${named} into ${ids.length === 1 ? 'its owner\'s library' : 'their owners\' libraries'} ${['', 'on top', 'second from the top', 'third from the top', 'fourth from the top', 'fifth from the top'][fixedTargets.depth] || 'from the top'}.` },
        ...ids.map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'library', position: fixedTargets.depth - 1, ...(spellOf(cardId) ? { controller: spellOf(cardId).controller } : {}) }))]);
      const haste = (fixedTargets.keywords || []).includes('haste'), others = (fixedTargets.keywords || []).filter(k => k !== 'haste');
      return done([
        ...ids.map(cardId => ({ type: 'GAIN_CONTROL', cardId, controller, ...(fixedTargets.duration ? { duration: fixedTargets.duration } : {}),
          ...(fixedTargets.untap ? { untap: true } : {}), ...(haste ? { haste: true } : {}) })),
        ...(others.length || fixedTargets.annihilator ? [{ type: 'GRANT_TEMP', cardIds: ids, flags: others, ...(fixedTargets.annihilator ? { annihilator: fixedTargets.annihilator } : {}) }] : [])
      ]);
    }
    return { handled: true, state: applyGifted(popStack(state), [...(ids.length ? fixedTargets.action==='counter'
      // EDHREC cluster 537 — "Put X +1/+1 counters on each of them" (Strength of the Tajuru): the spell's X.
      ? (fixedTargets.amount==='X'&&!(Number(card.xValue)>0) ? [{type:'LOG_MESSAGE',message:`"${(card.originalCard||card).name}": X is 0 — no counters are put.`}]
        : ids.map(cardId=>({type:'ADD_COUNTER',cardId,amount:fixedTargets.amount==='X'?Number(card.xValue):fixedTargets.amount,counterType:fixedTargets.counterType})))
      : fixedTargets.action==='grantKeywords' ? [{type:'GRANT_TEMP',cardIds:ids,flags:fixedTargets.keywords}]
      : fixedTargets.action==='grantAttackToken' ? [{type:'GRANT_TEMP',cardIds:ids,triggeredAbilities:[{kind:'attackToken',sourceName:card.name}]}]
      // EDHREC cluster 181 — Step Through: each to its owner's hand.
      : fixedTargets.action==='bounce' ? ids.map(cardId=>toHand(state,cardId))
      // EDHREC cluster 245 — Elder Deep-Fiend taps them; Twisted Riddlekeeper
      // puts a stun counter on each as well.
      // EDHREC cluster 334 — an untap of several targets.
      : fixedTargets.action==='untap' ? ids.map(cardId=>({type:'TAP_UNTAP_CARD',cardId,tapped:false}))
      // EDHREC cluster 454 — and kept tapped through the next untap step (Tamiyo's −2).
      : fixedTargets.action==='tap' ? ids.flatMap(cardId=>[{type:'TAP_UNTAP_CARD',cardId,tapped:true,...(fixedTargets.skipNextUntap?{skipNextUntap:true}:{})},
        ...(fixedTargets.stun?[{type:'ADD_COUNTER',cardId,amount:fixedTargets.stun,counterType:'stun'}]:[])])
      // EDHREC cluster 563 — detain up to two targets (Azorius Justiciar, Archon of the Triumvirate, Lyev Decree).
      : fixedTargets.action==='detain' ? [{type:'DETAIN',cardIds:ids,controller,sourceId:(card.originalCard||card).instanceId,sourceName:(card.originalCard||card).name}]
      // EDHREC cluster 331 — Deepglow Skate: each kind of counter on each target, doubled.
      : fixedTargets.action==='doubleCounters' ? ids.flatMap(cardId=>Object.entries(normalizeCounters(findPermanent(state,cardId)?.card||{}))
        .filter(([,n])=>n>0).map(([counterType,n])=>({type:'ADD_COUNTER',cardId,counterType,amount:n})))
      : [{type:'DESTROY_ALL',filter:{cardIds:ids},exile:fixedTargets.action==='exile'},
        // EDHREC cluster 557 — airbent (Appa): each owner may cast its card for {2}; a token is gone.
        ...(fixedTargets.airbend?ids.filter(cardId=>!findPermanent(state,cardId)?.card.isToken).map(cardId=>({type:'GRANT_EXILED_CAST',cardId,controller,sourceName:(card.originalCard||card).name,airbend:true})):[])] : []),
      // EDHREC cluster 277 — and the untargeted rest after (Pest Infestation's Pests).
      ...(fixedTargets.action === 'counter' ? [] : rest)],
      controller, { ...ctx, resolvingCard: card }) };
  }

  // EDHREC cluster 109 — the graveyard X session's return (Agadeem's
  // Awakening): the announced cards still in the caster's graveyard, still
  // within X and still of distinct mana values, enter under the caster.
  // "Any number" includes none, so an empty return is not a fizzle — which
  // is why this sits ABOVE the generic fizzle check: its targets are
  // graveyard cards that check would read as all gone.
  // An exact number of them, X or printed (Death Denied): those still there
  // go where the text says; with none left the spell does nothing (CR 608.2b).
  { const counted = isRealCard ? graveyardVariableSpec(card) : null;
    if (counted?.counted) {
      const announced = [...new Set(item.targetCardIds || [])], here = graveyardVariableCandidates(state, card, controller).map(c => c.instanceId);
      const ids = announced.filter(id => here.includes(id));
      if (!ids.length && (announced.length || counted.count !== 'X')) return declineWith(`[Fizzle] "${card.name}" resolves with no legal targets and does nothing.`);
      if (counted.destination) {
        const departure = /^Sacrifice those creatures at the beginning of the next end step\.?$/i.test(counted.rest) ? { putRiders: { departure: 'sacrifice', sourceName: card.name } } : {};
        const gift = giftMutations(state, card, controller);
        return { handled: true, state: applyMutations({ ...popStack(state), logHistory: [...state.logHistory, ...gift.logs] }, [...gift.mutations,
          { type: 'LOG_MESSAGE', message: `"${card.name}": ${labelFor(controller)} returns ${ids.map(id => `"${(state[zoneKey(controller, 'Graveyard')] || []).find(c => c.instanceId === id)?.name}"`).join(', ') || 'nothing'} from their graveyard.` },
          ...ids.map(cardId => ({ type: 'MOVE_CARD', cardId, to: counted.destination, controller, ...(counted.tapped ? { tapped: true } : {}), ...departure })),
          ...(departure.putRiders || !counted.rest ? [] : compileAbilities(card).filter(a => a.kind === 'spell').flatMap(a => a.effects.filter(e => counted.rest.includes(String(e.raw || '').replace(/\.$/, '')))
            .flatMap(e => toMutations({ kind: 'spell', effects: [e], raw: e.raw }, { controller, sourceCard: card, state, xValue: card.xValue }))))
        ], controller, { ...ctx, resolvingCard: card }) };
      }
      item = { ...item, targetCardIds: ids, targetCardId: ids[0] };
    } }
  if (isRealCard && graveyardVariableSpec(card) && !graveyardVariableSpec(card).counted) {
    const x = Math.max(0, Number(card.xValue) || 0);
    const announced = [...new Set(item.targetCardIds?.length ? item.targetCardIds : (item.targetCardId ? [item.targetCardId] : []))];
    const candidates = graveyardVariableCandidates(state, card, controller, x);
    const seen = new Set();
    const live = announced.filter(id => {
      const found = candidates.find(c => c.instanceId === id);
      if (!found) return false;
      const mv = spellManaValue({ ...found, xValue: 0 });
      if (graveyardVariableSpec(card).distinctManaValues && seen.has(mv)) return false;
      seen.add(mv);
      return true;
    });
    const popped = popStack(state);
    const names = live.map(id => `"${candidates.find(c => c.instanceId === id).name}"`).join(', ');
    return { handled: true, state: applyMutations(
      { ...popped, logHistory: [...popped.logHistory, live.length
        ? `"${card.name}" (X=${x}): ${labelFor(controller)} returns ${names} from their graveyard to the battlefield.`
        : `"${card.name}" (X=${x}): nothing to return.`] },
      live.map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'battlefield', controller })),
      controller, { ...ctx, resolvingCard: card }) };
  }
  // EDHREC cluster 540 — Auras and Equipment that move (engine/attachMoves.js):
  // the attachments are chosen as the ability resolves, onto a target that
  // may be a player (so asked before the permanents-only check below).
  const attachMove = card.isTrigger || card.isAbility ? (card.ability ? attachMoveShape(card.ability) : null) : soleAttachMoveSpell(card);
  if (attachMove) return resolveAttachMove(state, item, attachMove, ctx);
  // Fizzle: every chosen target is gone/illegal → spell does nothing
  if (card?.bestowed) {
    const host = findPermanent(state, item.targetCardId);
    if (!host || !canEnchant(card, host.card, computeStatics(state),{state,auraController:controller,hostController:host.seat}) || allTargetsInvalid(state, item)) {
      const creatureItem = { ...item, card: endBestow(card), targetCardId: null, targetCardIds: [] };
      return resolveScriptedItem({ ...state,
        stack: state.stack.map(s => s.instanceId === item.instanceId ? creatureItem : s),
        logHistory: [...state.logHistory, `[Bestow] "${card.name}" has no legal enchant target and resolves as a creature.`]
      }, creatureItem, rawCtx);
    }
  }
  // EDHREC cluster 258 — awaken's land is one of the spell's targets (CR
  // 608.2b): while it is legal the spell resolves, its other targets gone or
  // not, and a spell whose only target was the land is countered without it.
  const awakening = !!card?.awakened && !card.isAbility && !card.isTrigger;
  const awakenLegal = awakening && !!awakenLandNow(state, card, controller, (c, seat) => canTarget(card, controller, c, seat, computeStatics(state)));
  const ownTargets = !!(item.targetCardId || item.targetCardIds?.length || item.modeTargets?.length);
  if (allTargetsInvalid(state, item) || (awakening && !awakenLegal && !ownTargets)) {
    if (awakenLegal) return { handled: true, state: applyMutations(popStack(state),
      [{ type: 'LOG_MESSAGE', message: `"${card.name}": its other targets are gone — it still awakens its land.` }], controller, { ...ctx, resolvingCard: card }) };
    const popped = popStack(state);
    return {
      handled: true,
      state: {
        ...popped,
        ...toGrave(popped),
        logHistory: [...popped.logHistory, `[Fizzle] "${card.name}" resolves with no legal targets and does nothing.${graveNote}`]
      }
    };
  }

  // EDHREC — the fight family and the target-power sweep (engine/fight.js):
  // the activated fight (Brash Taunter), the fight spell with its two
  // announced targets (Bridgeworks Battle, Prey Upon) and Chandra's Ignition.
  // Below the fizzle check above — every target gone is the generic fizzle —
  // and above every generic rung, which would emit nothing for these kinds.
  // EDHREC cluster 125 — a fight TRIGGER too (Kogla, Apex Altisaur: "it
  // fights up to one target creature you don't control"), and the two-target
  // fight or bite on an activated or loyalty ability (Domri's −2, Ulvenwald
  // Tracker), which the fight spell's resolver serves with the ability's specs.
  if ((card.isAbility || card.isTrigger) && card.ability && soleFight(card.ability)) {
    return resolveFightAbility({ state, item, card, controller, ctx });
  }
  if (card.isAbility && card.ability && soleFightPumpAbility(card.ability)) {
    return resolveFightSpell({ state, item, card, controller, ctx });
  }
  // EDHREC cluster 108 — The Earth Crystal's "Distribute two +1/+1 counters
  // among one or two target creatures you control": the announced targets
  // decide the split — both counters on a lone target, one each on two. A
  // target that left or stopped being the controller's creature is skipped;
  // its share is not redistributed (CR 601.2d: the division was fixed at
  // activation); none left fizzles the ability.
  // EDHREC cluster 298 — and a trigger's (Court of Garenbrig): anyone's
  // creatures when it says so, none chosen allowed ("up to two"), then what
  // follows it in the ability, read after the counters are placed.
  if ((card.isAbility || card.isTrigger) && card.ability && distributeCountersShape(card.ability)) {
    const shape = distributeCountersShape(card.ability);
    const announced = [...new Set(item.targetCardIds?.length ? item.targetCardIds : (item.targetCardId ? [item.targetCardId] : []))];
    const statics = computeStatics(state);
    const live = announced.filter(id => {
      const found = findPermanent(state, id);
      return found && !found.card.phasedOut && (shape.target === 'creature' || found.seat === controller) && /\bcreature\b/i.test(effectiveTypeLine(found.card, statics));
    });
    if (!live.length && (announced.length || shape.min !== 0)) return declineWith(`[Fizzle] "${card.name}" has no legal targets.`);
    const each = Math.max(1, Math.floor(shape.amount / Math.max(1, announced.length)));
    const name = card.originalCard?.name || card.name;
    const placed = applyMutations({ ...popStack(state),
      logHistory: [...state.logHistory, live.length ? `"${name}": ${live.map(id => `${each} ${shape.counterType} counter${each === 1 ? '' : 's'} on "${findPermanent(state, id).card.name}"`).join(', ')}.`
        : `"${name}": no creature chosen — no counters.`] },
    live.map(cardId => ({ type: 'ADD_COUNTER', cardId, counterType: shape.counterType, amount: each })),
    controller, { ...ctx, resolvingCard: shape.after?.length ? null : card });
    if (!shape.after?.length) return { handled: true, state: placed };
    const after = toMutations({ effects: shape.after }, { controller, sourceCard: card.originalCard || card, state: placed });
    return { handled: true, state: applyMutations(placed, after, controller, { ...ctx, resolvingCard: card }) };
  }
  if (isRealCard && !card.isOverloaded) {
    const fightSpells = compiledSpellEffects(card);
    if (fightSpellShape(fightSpells)) return resolveFightSpell({ state, item, card, controller, ctx });
    if (targetPowerSweepShape(fightSpells)) return resolveTargetPowerSweep({ state, item, card, controller, ctx });
    // EDHREC cluster 125 — Ezuri's Predation.
    if (predationShape(fightSpells)) return resolvePredation({ state, item, card, controller, ctx });
  }
  // EDHREC — imprint from hand (engine/imprintHand.js): the entry trigger asks
  // the human for the card (the practice seat answers by policy); the Scepter's
  // activation mints the copy and opens the resolution-cast window on it.
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    const imprintAbility = (card.ability ? [card.ability] : matchTriggeredAbilities(card.originalCard, item.triggerContext.eventType, {
      controller, subjectController: item.triggerContext.subjectController || controller,
      subject: item.triggerContext.subject || card.originalCard, state, ...(item.triggerContext.payload || {}) })).find(a => soleImprintFromHand(a));
    if (imprintAbility) return { handled: true, state: resolveImprintFromHand(state, item, soleImprintFromHand(imprintAbility), ctx) };
  }
  if (card.isAbility && card.ability && soleImprintCopyCast(card.ability)) {
    const opened = beginImprintCopyCast(state, item, ctx);
    return { handled: true, state: opened.window && seatIsAi(opened.state, controller) ? resolveAutomaticCastChoice(opened.state, ctx) : opened.state };
  }
  // EDHREC cluster 259 — cipher's trigger (engine/cipher.js): a copy of the
  // encoded card, cast for free through the resolution-cast window, as
  // Isochron Scepter's copy is.
  if (card.isTrigger && card.cipherCast) {
    const encoded = seatsOf(state).flatMap(seat => state[zoneKey(seat, 'Exile')] || []).find(c => c.instanceId === card.cipherCast.cardId);
    const host = card.originalCard?.name || 'The creature';
    if (!encoded) return { handled: true, state: applyMutations({ ...popStack(state), logHistory: [...state.logHistory,
      `[Cipher] "${host}": "${card.cipherCast.name}" is no longer exiled — there is nothing to copy.`] }, [], controller, { ...ctx, resolvingCard: card }) };
    const copy = { ...encoded, instanceId: generateInstanceId('card_copy'), owner: controller, isCopy: true };
    delete copy.encodedOn; delete copy.castPermission;
    const key = zoneKey(controller, 'Exile');
    const next = { ...state, [key]: [...(state[key] || []), copy],
      logHistory: [...state.logHistory, `[Cipher] "${host}": ${labelFor(controller)} may cast a copy of "${encoded.name}" without paying its mana cost.`] };
    const opened = beginExiledResolutionCast(next, item, [copy], { cleanup: 'removeCopies' });
    return { handled: true, state: seatIsAi(opened, controller) ? resolveAutomaticCastChoice(opened, ctx) : opened };
  }

  // EDHREC cluster 553 — paradigm's trigger (engine/paradigm.js): a copy of
  // the exiled card, cast for free through the same window cipher's is.
  if (card.isTrigger && card.paradigmCast) {
    const exiled = paradigmCard(state, card.paradigmCast);
    if (!exiled) return { handled: true, state: applyMutations({ ...popStack(state), logHistory: [...state.logHistory,
      `[Paradigm] "${card.paradigmCast.name}" is no longer exiled — there is nothing to copy.`] }, [], controller, { ...ctx, resolvingCard: card }) };
    const copy = { ...exiled, instanceId: generateInstanceId('card_copy'), owner: controller, isCopy: true };
    delete copy.castPermission;
    const key = zoneKey(controller, 'Exile');
    const next = { ...state, [key]: [...(state[key] || []), copy],
      logHistory: [...state.logHistory, `[Paradigm] ${labelFor(controller)} may cast a copy of "${exiled.name}" without paying its mana cost.`] };
    const opened = beginExiledResolutionCast(next, item, [copy], { cleanup: 'removeCopies' });
    return { handled: true, state: seatIsAi(opened, controller) ? resolveAutomaticCastChoice(opened, ctx) : opened };
  }

  // EDHREC cluster 561 — haunt exile trigger (CR 702.55):
  if (card.hauntTrigger) {
    return resolveHauntExile(state, item, ctx);
  }

  // EDHREC cluster 561 — recover triggered ability (CR 702.59):
  if (card.recover) {
    return resolveRecover(state, item, ctx);
  }

  // EDHREC cluster 561 — epic upkeep copy trigger (CR 702.50):
  if (card.epicTrigger) {
    return resolveEpicTrigger(state, item, ctx);
  }

  // EDHREC cluster 555 — the initiative's inherent triggers (engine/initiative.js):
  // the dealer takes it, or the holder ventures into Undercity.
  if (card.isTrigger && card.initiativeAction) {
    const { kind, targetSeat } = card.initiativeAction;
    const muts = [kind === 'take' ? { type: 'TAKE_INITIATIVE', controller: targetSeat }
      : { type: 'VENTURE', controller: targetSeat, into: 'undercity', sourceName: 'The Initiative' }];
    return { handled: true, state: applyMutations(popStack(state), muts, controller, { ...ctx, resolvingCard: card }) };
  }
  if (card.isTrigger && card.monarchAction) {
    const { kind, targetSeat } = card.monarchAction;
    const muts = [{ type: kind === 'draw' ? 'DRAW_CARDS' : 'BECOME_MONARCH', controller: targetSeat, amount: 1 }];
    return { handled: true, state: applyMutations(popStack(state), muts, controller, { ...ctx, resolvingCard: card }) };
  }
  if (card.isTrigger && card.graveyardPile) return resolveGraveyardPile(state,item,ctx);
  if (card.isTrigger && card.drawReveal) {
    const record = card.drawReveal;
    if (record.kind === 'eisenhorn') return {handled:true, state:applyMutations(popStack(state), [{type:'CREATE_TOKEN',
      controller, amount:1, name:'Cherubael', typeLine:'Legendary Token Creature — Demon', power:4, toughness:4,
      colors:['B'], keywords:['Flying'], rulesText:'Flying'}], controller, ctx)};
    if (!sameDrawnCard(state, controller, record)) return {handled:true, state:popStack(state)};
    const next = {...state, pendingResolutionCast:{controller, sourceItemId:item.instanceId, sourceCardName:card.name,
      sourceZone:'Hand', cardIds:[record.cardId], exiledIds:[], cleanup:'stay', alternativeCost:record.cost, drawReveal:record}};
    return {handled:true, state:seatIsAi(next, controller) ? resolveAutomaticCastChoice(next, ctx) : next};
  }
  if (card.isTrigger && card.cascade) {
    const next = beginCascadeResolution(state, item);
    const request = next.pendingResolutionCast;
    if (!request || seatIsHuman(next, controller)) return { handled: true, state: next };
    return { handled: true, state: resolveAutomaticCastChoice(next, ctx) };
  }
  if (card.isTrigger && card.ripple) {
    const res = resolveRipple(state, item, ctx);
    const request = res.state?.pendingResolutionCast;
    return request && seatIsAi(res.state, controller)
      ? { handled: true, state: resolveAutomaticCastChoice(res.state, ctx) }
      : res;
  }
  if (card.isAbility && card.ability?.keyword === 'auraSwap') return resolveAuraSwap(state, item, ctx);
  // EDHREC cluster 531 — the free casts off a search (engine/freeCastResolution.js):
  // the card found is cast while this trigger resolves, through the same window.
  // EDHREC cluster 540 — and the search of an activated ability (Sunforger).
  const findCast = card.isTrigger || card.isAbility ? findCastShape(card.ability) : null;
  if (findCast) {
    const next = resolveFindCast(state, item, findCast, ctx);
    return { handled: true, state: next.pendingResolutionCast && seatIsAi(next, controller) ? resolveAutomaticCastChoice(next, ctx) : next };
  }
  // EDHREC cluster 310 — Aetherworks Marvel: look at the top N, cast one of
  // them free, the rest to the bottom (engine/resolutionCast.js).
  if ((card.isAbility || card.isTrigger) && card.ability?.effects?.length === 1 && card.ability.effects[0].kind === 'lookCastFree') {
    const next = beginLookCastResolution(state, item, card.ability.effects[0].amount);
    if (!next.pendingResolutionCast || seatIsHuman(next, controller)) return { handled: true, state: next };
    return { handled: true, state: resolveAutomaticCastChoice(next, ctx) };
  }
  // EDHREC cluster 555 — Oubliette: a card and one permanent of each type (engine/sacrificeEach.js).
  if ((card.isAbility || card.isTrigger) && sacrificeEachShape(card.ability)) return resolveSacrificeEach(state, item, sacrificeEachShape(card.ability), ctx);
  // EDHREC cluster 555 — Mad Wizard's Lair: draw, reveal the cards drawn,
  // and cast one of them free (engine/resolutionCast.js).
  if ((card.isAbility || card.isTrigger) && card.ability?.effects?.length === 1 && card.ability.effects[0].kind === 'drawRevealCastFree') {
    if (state.pendingResolutionCast?.sourceItemId === item.instanceId) return { handled: true, state };
    const handKey = zoneKey(controller, 'Hand'), before = new Set((state[handKey] || []).map(c => c.instanceId));
    const drawn = applyMutations(state, [{ type: 'DRAW_CARDS', controller, amount: card.ability.effects[0].amount }], controller,
      { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true });
    const cards = (drawn[handKey] || []).filter(c => !before.has(c.instanceId));
    const said = { ...drawn, logHistory: [...drawn.logHistory, `[Reveal] ${labelFor(controller)} reveals ${cards.map(c => `"${c.name}"`).join(', ') || 'no cards'} ("${card.originalCard?.name || card.name}").`] };
    const next = beginDrawnResolutionCast(said, item, cards.map(c => c.instanceId));
    return { handled: true, state: next.pendingResolutionCast && seatIsAi(next, controller) ? resolveAutomaticCastChoice(next, ctx) : next };
  }
  // EDHREC cluster 323 — Chandra, Torch of Defiance's +1: cast the exiled
  // card at its own cost, or its source deals the damage.
  if ((card.isTrigger || card.isAbility) && card.ability?.effects?.length === 1 && card.ability.effects[0].kind === 'castTopOrBurn') {
    const next = beginCastTopOrBurn(state, item, card.ability.effects[0]);
    if (!next.pendingResolutionCast || seatIsHuman(next, controller)) return { handled: true, state: next };
    return { handled: true, state: resolveAutomaticCastChoice(next, ctx) };
  }
  // EDHREC cluster 145 — discover (engine/discover.js): a trigger's, an
  // activated ability's (Quintorius Kand's −3) or a spell's one effect,
  // cascade's window with the limit inclusive.
  const discoverAtom = card.isTrigger || card.isAbility ? soleDiscover(card.ability)
    // (a copy too: it discovers, and ceases to exist when the window closes)
    : (compiledSpellEffects(card).length === 1 ? soleDiscover(compiledSpellEffects(card)[0]) : null);
  if (discoverAtom) {
    const amount = discoverAmount(discoverAtom, item, state);
    if (!Number.isSafeInteger(amount) || amount < 0) {
      const popped = popStack(state);
      return { handled: true, state: applyMutations({ ...popped, logHistory: [...popped.logHistory,
        `[Discover] "${card.originalCard?.name || card.name}": no number to discover — nothing happens.`] }, [], controller, { ...ctx, resolvingCard: card }) };
    }
    // EDHREC cluster 145 (review) — Pantlaza: its once a turn is the
    // discover's; the human is asked the may, the practice seat takes it
    // unless a larger discover from the same source still waits below.
    const sourceName = card.originalCard?.name || card.name;
    if (discoverOnceSpent(state, item, discoverAtom)) {
      const popped = popStack(state);
      return { handled: true, state: applyMutations({ ...popped, logHistory: [...popped.logHistory,
        `[Discover] "${sourceName}": already discovered this turn — nothing happens.`] }, [], controller, { ...ctx, resolvingCard: card }) };
    }
    if (discoverAtom.optional) {
      if (seatIsHuman(state, controller)) return { handled: true, state: { ...state, pendingResolutionChoice: discoverMayRequest(item, amount) } };
      if (largerDiscoverWaits(state, item, amount)) {
        const popped = popStack(state);
        return { handled: true, state: applyMutations({ ...popped, logHistory: [...popped.logHistory,
          `[May] "${sourceName}": ${labelFor(controller)} declines — a larger discover waits.`] }, [], controller, { ...ctx, resolvingCard: card }) };
      }
    }
    const next = beginDiscoverResolution(spendDiscoverOnce(state, item, discoverAtom), item, amount, { rider: discoverAtom.rider || null });
    if (!next.pendingResolutionCast || seatIsHuman(next, controller)) return { handled: true, state: next };
    return { handled: true, state: resolveAutomaticCastChoice(next, ctx) };
  }
  // EDHREC cluster 147 — the punishers (engine/punisher.js): the effects
  // printed before it first (Rottenmouth Viper's blight counter), then each
  // player facing it chooses, round by round.
  // (a trigger the curse scan stacks carries no ability — Torment of
  // Scarabs' "enchanted player's upkeep" — and is re-matched off its card)
  const punisherAbility = card.isTrigger ? (card.ability || (card.originalCard && item.triggerContext?.eventType
      ? matchTriggeredAbilities(card.originalCard, item.triggerContext.eventType, { controller, state,
        subjectController: item.triggerContext.subjectController || controller, subject: item.triggerContext.subject || null,
        ...(item.triggerContext.payload || {}) }).find(a => punisherShape(a)) : null))
    : card.isAbility ? card.ability
    : (compiledSpellEffects(card).length === 1 ? compiledSpellEffects(card)[0] : null);
  const punisher = punisherAbility ? punisherShape(punisherAbility) : null;
  if (punisher) {
    const source = card.originalCard || card;
    // Rottenmouth Viper's "put a blight counter on it": on the object that
    // triggered, not on a new one that left and came back (CR 400.7).
    const live = findPermanent(state, source.instanceId)?.card;
    const sameObject = !!live && (live.enteredAt ?? null) === (source.enteredAt ?? null);
    const preAtoms = punisher.pre.filter(e => sameObject || e.kind !== 'counter');
    const pre = preAtoms.length ? toMutations({ effects: preAtoms }, { controller, sourceCard: source, targetId: null, state,
      subject: item.triggerContext?.subject || null, subjectController: item.triggerContext?.subjectController || null }) : [];
    const next = pre.length ? applyMutations(state, pre, controller, punisherDeferred(ctx)) : state;
    return resolvePunisher(next, item, punisher.atom, ctx);
  }
  // EDHREC cluster 401 — a put from a hand or graveyard (engine/zonePut.js):
  // the instructions printed before it first (Bonny Pall's draw), then the
  // card to put, or "If you don't, …" (Hakbal of the Surging Soul).
  const zonePut = card.isTrigger && card.ability ? zonePutShape(card.ability) : null;
  if (zonePut) {
    const source = card.originalCard || card;
    const pre = zonePut.pre.length ? toMutations({ effects: zonePut.pre }, { controller, sourceCard: source, targetId: null, state }) : [];
    const next = pre.length ? applyMutations(state, pre, controller, punisherDeferred(ctx)) : state;
    const otherwise = zonePut.atom.otherwise?.length ? toMutations({ effects: zonePut.atom.otherwise }, { controller, sourceCard: source, targetId: null, state: next }) : [];
    return resolveZonePut(next, item, zonePut.atom, { otherwise, ctx });
  }
  // EDHREC cluster 239 — Smuggler's Buggy: the card it hid away is CAST while
  // this trigger resolves (a land cannot be cast); "if you do", the Vehicle
  // returns to its owner's hand (finishResolutionCast's `ifCastReturn`).
  const hiddenCast = (card.isTrigger || card.isAbility) && (card.ability?.effects || []).length === 1 && card.ability.effects[0].kind === 'castHidden'
    ? card.ability.effects[0] : null;
  if (hiddenCast) {
    const source = card.originalCard || card;
    const hidden = hiddenCardsOf(state, source.instanceId).at(-1);
    let next = beginExiledResolutionCast(state, item, hidden && !/\bland\b/i.test(hidden.typeLine || '') ? [hidden] : []);
    if (next.pendingResolutionCast && hiddenCast.returnSource) next = { ...next, pendingResolutionCast: { ...next.pendingResolutionCast, ifCastReturn: source.instanceId } };
    return { handled: true, state: next.pendingResolutionCast && seatIsAi(next, controller) ? resolveAutomaticCastChoice(next, ctx) : next };
  }
  // EDHREC cluster 544 — a Siege's defeat (CR 310.11b): "exile it, then you
  // may cast it transformed without paying its mana cost." The same object
  // only (CR 400.7); a token ceases to exist in exile, and a card that went
  // anywhere else is not cast. The cast is the resolution-cast window's, the
  // spell its back face (engine/castFaces.js).
  if (card.isTrigger && card.siegeDefeat) {
    const { cardId, enteredAt } = card.siegeDefeat, name = card.originalCard?.name || card.name;
    const hit = findPermanent(state, cardId);
    if (!hit || (hit.card.enteredAt ?? null) !== enteredAt) {
      const popped = popStack(state);
      return { handled: true, state: { ...popped, logHistory: [...popped.logHistory, `[Battle] "${name}" is no longer on the battlefield — it is not exiled.`] } };
    }
    let next = applyMutations(state, [{ type: 'MOVE_CARD', cardId, to: 'exile' }], controller, punisherDeferred(ctx));
    const exiled = seatsOf(next).flatMap(seat => next[zoneKey(seat, 'Exile')] || []).find(c => c.instanceId === cardId);
    next = { ...next, logHistory: [...next.logHistory, `[Battle] "${name}" is exiled${exiled && canTransform(exiled) ? ` — ${labelFor(controller)} may cast it transformed without paying its mana cost` : ''}.`] };
    next = beginExiledResolutionCast(next, item, exiled && canTransform(exiled) ? [exiled] : []);
    if (next.pendingResolutionCast) {
      const key = seatsOf(next).map(seat => zoneKey(seat, 'Exile')).find(k => (next[k] || []).some(c => c.instanceId === cardId));
      next = { ...next, [key]: next[key].map(c => c.instanceId === cardId ? { ...c, castPermission: { ...c.castPermission, transformed: true } } : c),
        pendingResolutionCast: { ...next.pendingResolutionCast, siegeDefeat: true } };
    }
    return { handled: true, state: next.pendingResolutionCast && seatIsAi(next, controller) ? resolveAutomaticCastChoice(next, ctx) : next };
  }
  if (card.isTrigger && card.rebound) {
    const candidate = reboundCard(state, card.rebound);
    const next = beginExiledResolutionCast(state, item, candidate ? [candidate] : []);
    return { handled: true, state: seatIsAi(next, controller) ? resolveAutomaticCastChoice(next, ctx) : next };
  }
  if(card.isTrigger&&card.suspend){
    if(card.suspend.action==='graveyard')return resolveSuspendRemoval(state,item,ctx);
    const candidate=suspendedCard(state,card.suspend);
    if(card.suspend.action==='tick')return {handled:true,state:applyMutations(popStack(state),
      candidate&&suspended(candidate)?[{type:'REMOVE_COUNTER',cardId:candidate.instanceId,counterType:'time',amount:1}]:[],controller,ctx)};
    if(card.suspend.action==='cast'){
      let next=beginExiledResolutionCast(state,item,candidate?[candidate]:[]);
      if(next.pendingResolutionCast)next={...next,pendingResolutionCast:{...next.pendingResolutionCast,suspendHaste:true}};
      return {handled:true,state:seatIsAi(next,controller)?resolveAutomaticCastChoice(next,ctx):next};
    }
  }
  // EDHREC cluster 211 — madness: cast it for its madness cost, or it goes to the graveyard.
  if(card.isTrigger&&card.madness){
    const next=beginMadnessCast(state,item);
    if(!next.pendingResolutionCast.cardIds.length)return {handled:true,state:finishResolutionCast(next,null,ctx)};
    return {handled:true,state:seatIsAi(next,controller)?resolveAutomaticCastChoice(next,ctx):next};
  }
  if(card.isTrigger&&card.graveyardCollection)return resolveGraveyardCollection(state,item,ctx);
  const pileSpell=soleRevealPiles(compiledSpellEffects(card));
  if (pileSpell) return resolveRevealPiles(state,item,pileSpell.amount,ctx);
  if (soleSacrificeGain(compiledSpellEffects(card))) {
    if (!legalPlayerTargets(state, item.controller, item.card).includes(item.targetCardId)) return { handled: false };
    return { handled: true, state: resolveSacrificeGain(state, item, ctx) };
  }
  if (soleOpponentNonlandCast(compiledSpellEffects(card))) {
    let next = state;
    const candidates = [];
    for (const side of opponentsOf(state, controller)) {
      const library = next[zoneKey(side, 'Library')] || [];
      const index = library.findIndex(c => !/\bland\b/i.test(c.typeLine || ''));
      const amount = index < 0 ? library.length : index + 1;
      if (index >= 0) candidates.push(library[index]);
      next = applyMutations(next, [{ type: 'EXILE_TOP', from: side, amount }], controller, rawCtx);
    }
    next = beginExiledResolutionCast(next, item, candidates, { multiple: true });
    return { handled: true, state: seatIsAi(next, controller) ? resolveAutomaticCastChoice(next, rawCtx) : next };
  }
  const handCast = handResolutionCastShape(card.ability ? [card.ability] : compiledSpellEffects(card));
  if (handCast) {
    // EDHREC cluster 266 — Electrodominance: X damage to the target announced
    // at cast (a creature, planeswalker or player), then the cast window.
    let pre = handCast.targeted ? [] : toMutations({ effects: handCast.pre }, { state, controller, sourceCard: card.originalCard || card });
    // EDHREC cluster 407 — Kari Zev's Expertise's target, re-checked (CR 608.2b), then stolen.
    if (handCast.targeted === 'single') {
      const spec = compiledSpellTargetSpec(card), statics = computeStatics(state);
      const hit = item.targetCardId ? findPermanent(state, item.targetCardId) : null;
      if (!hit || !spec?.legal(hit.card, statics, state) || !canTarget(card, controller, hit.card, hit.seat, statics))
        return declineWith(`[Fizzle] "${card.name}" has no legal target and does not resolve.`);
      pre = toMutations({ effects: handCast.pre }, { state, controller, sourceCard: card.originalCard || card, targetId: item.targetCardId });
    }
    // EDHREC cluster 407 — Baral's Expertise: each target still legal goes to its owner's hand.
    if (handCast.targeted === 'fixed') {
      const spec = fixedSpellTargetSpec(card, state, controller, item);
      const chosenIds = item.targetCardIds || (item.targetCardId ? [item.targetCardId] : []);
      const ids = chosenIds.filter(id => spec && fixedTargetLegal(state, card, controller, id, spec));
      if (chosenIds.length && !ids.length) return declineWith(`[Fizzle] "${card.name}" has no legal targets.`);
      pre = ids.map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'hand' }));
    }
    if (handCast.damage) {
      const spec = { zone: 'damageTargets', sourceCard: card };
      const hit = item.targetCardId ? findPermanent(state, item.targetCardId) : null;
      if (!item.targetCardId || !zoneTargetLegal(state, spec, controller, item.targetCardId) ||
          (hit && Object.hasOwn(item, 'targetEnteredAt') && (hit.card.enteredAt ?? null) !== item.targetEnteredAt))
        return declineWith(`[Fizzle] "${card.name}" has no legal damage target and does not resolve.`);
      const amount = Math.max(0, Number(card.xValue) || 0);
      pre = amount > 0 ? [hit ? { type: 'DAMAGE_CREATURE', cardId: item.targetCardId, amount, sourceCard: card, sourceSide: controller, sourceName: card.name }
        : { type: 'CHANGE_LIFE', target: item.targetCardId, amount: -amount, isDamage: true, sourceCard: card, sourceSide: controller }] : [];
    }
    const drawn = pre.length ? applyMutations(state, pre, controller, ctx) : state;
    if (handCast.handAtLeast && (drawn[zoneKey(controller, 'Hand')] || []).length < handCast.handAtLeast)
      return { handled: true, state: applyMutations(popStack(drawn), [], controller, { ...ctx, resolvingCard: card }) };
    // EDHREC cluster 264 — Buster Sword's "less than or equal to that
    // damage": the firing event's amount.
    const limit = handCast.maxManaValue === 'attackers'
      ? allOf(drawn, 'Battlefield').filter(c => c.attacking && !c.phasedOut).length
      : handCast.maxManaValue === 'X' ? Math.max(0, Number(card.xValue) || 0)
      : handCast.maxManaValue === 'eventAmount'
        ? Math.max(0, eventAmountOf(item.triggerContext?.eventType, item.triggerContext?.payload, card.ability) || 0)
        : handCast.maxManaValue;
    // EDHREC cluster 541 — any number of spells (The Great Synthesis), and
    // what the ability does once the window closes (its Saga's exile and return).
    const after = handCast.after ? toMutations({ effects: handCast.after }, { state: drawn, controller, sourceCard: card.originalCard || card }) : [];
    const next = beginHandResolutionCast(drawn, item, limit, handCast.types, { multiple: !!handCast.multiple, after });
    return { handled: true, state: seatIsAi(next, controller) ? resolveAutomaticCastChoice(next, ctx) : next };
  }
  // EDHREC — the hand-renewal SPELL (Wheel of Fortune): the same walk the
  // trigger form takes, every seat discarding and drawing, the spell filed.
  if (isRealCard && !card.isTrigger && !card.isAbility) {
    const renewal = soleHandRenewal(compiledSpellEffects(card));
    if (renewal) return resolveHandRenewal(state, item, renewal, ctx);
  }
  // EDHREC cluster 488 — and on a trigger (Selfless Safewright's entry).
  const typePump = soleCreatureTypePump(compiledSpellEffects(card)) || (card.isTrigger && card.ability ? soleCreatureTypePump([card.ability]) : null);
  // EDHREC — the same question ahead of a mass effect (Kindred Dominance,
  // Raise the Palisade, Distant Melody): the same request, the same AI policy.
  const typeEffect = typePump ? null : soleChooseTypeEffect(compiledSpellEffects(card));
  if (typePump || typeEffect) {
    const typeSource = card.originalCard?.name || card.name;
    const options = typePump ? creatureTypePumpOptions(state, controller, typePump, { sourceId: card.originalCard?.instanceId ?? null }) : creatureTypeEffectOptions(state, controller, typeEffect);
    if (seatIsHuman(state, controller)) return { handled: true, requests: [{ type: 'chooseOne', who: 'player',
      sourceCardName: typeSource, choiceKind: 'creatureType', labels: options.map(o => o.type),
      min: 1, max: 1, optionMutations: options.map(o => o.mutations) }] };
    return { handled: true, state: applyMutations({ ...popStack(state),
      logHistory: [...state.logHistory, `${labelFor(controller)} chooses ${options[0].type} for "${typeSource}".`] },
    options[0].mutations, controller, { ...ctx, resolvingCard: card }) };
  }
  if (isRealCard && !isPermanentCard(card) && spellHasNoResolutionEffects(card)) {
    return { handled: true, state: applyMutations(popStack(state), [], controller, { ...ctx, resolvingCard: card }) };
  }
  if (card.isTrigger && card.ability?.effects?.length === 1 && card.ability.effects[0].kind === 'combatRollRestrictions') {
    const original = card.originalCard;
    const rolls = apnapOrder(state).map(side => ({ side, roll: performRoll(state, side, 20, 1) }));
    const highest = Math.max(...rolls.map(r => r.roll.kept[0]));
    const forbidden = rolls.filter(r => r.side !== controller && r.roll.kept[0] === highest).map(r => r.side);
    let next = popStack(state);
    const found = findPermanent(next, original.instanceId);
    if (found && forbidden.length) {
      const key = zoneKey(found.seat, 'Battlefield');
      next = { ...next, [key]: next[key].map(c => c.instanceId === original.instanceId
        ? { ...c, cantAttackSeats: [...new Set([...(c.cantAttackSeats || []), ...forbidden])] } : c) };
    }
    next = { ...next, logHistory: [...next.logHistory,
      ...rolls.flatMap(r => rollLogLines(r.roll, { controller: r.side, sides: 20, label: original.name })),
      `[Combat] "${original.name}": ${forbidden.length ? `cannot attack ${forbidden.map(labelFor).join(', ')} or their planeswalkers this combat` : 'this roll adds no attack restrictions'}.`] };
    // All players finish rolling and the restriction is set before the
    // resulting roll triggers are put on the stack.
    for (const { side } of rolls) next = emitEvent(next, { type: 'diceRolled', controller: side }, ctx).state;
    return { handled: true, state: next };
  }
  if (card.isTrigger && (card.ability?.interveningIf?.kind === 'isMonarch' ||
      (card.ability?.effects?.length === 1 && card.ability.effects[0].kind === 'becomeMonarch'))) {
    const muts = toMutations(card.ability, { state, controller, sourceCard: card.originalCard });
    // One that asks for something first is a choice below (Grave Venerations: "return up to one target creature card").
    if (muts.length || !soleMayGateShape(card.ability)) return { handled: true, state: applyMutations(popStack(state), muts, controller, { ...ctx, resolvingCard: card }) };
  }
  if (card.isTrigger && (card.ability?.goadedAttack || card.ability?.playerAttack === 'opponent')) {
    const trigger = item.triggerContext;
    const muts = toMutations(card.ability, { state, controller, sourceCard: card.originalCard,
      subject: trigger.subject, subjectController: trigger.subjectController });
    return { handled: true, state: applyMutations(popStack(state), muts, controller, { ...ctx, resolvingCard: card }) };
  }

  // A graveyard ability still resolves when its source was removed in response;
  // returning that card simply becomes impossible.
  if (card.isAbility && card.ability?.effects?.length === 1 &&
      card.ability.effects[0].kind === 'returnSelfFromGraveyard') {
    const mutations = toMutations(card.ability, { controller, sourceCard: card.originalCard, state });
    return { handled: true, state: applyMutations(popStack(state), mutations, controller, { ...ctx, resolvingCard: card }) };
  }

  // A delayed mana trigger has captured its amount already. Resolving it
  // needs neither the original spell nor its former target to still exist.
  if (card.isTrigger && card.delayedMana) {
    const next = applyMutations(popStack(state), [{ type: 'ADD_MANA', controller, mana: card.delayedMana }], controller, ctx);
    return { handled: true, state: { ...next, logHistory: [...next.logHistory, `[Trigger] "${card.name}" resolves.`] } };
  }

  // Scripted effect?
  // EDHREC cluster 139 — an OVERLOADED spell is its mass form, which only
  // the compiled spell rung below reads (overloadEffects): a named entry
  // matched on the printed "destroy target …" (generic-removal) destroyed ONE
  // permanent of an overloaded Damn or Vandalblast.
  const entry = card.isOverloaded && overloadEffects(card) ? null : matchEffect(card);
  if (entry) {
    // Probe without mutating: requests mean the UI must gather input first
    const result = entry.resolve({ state, item, controller, ctx });
    if (result.requests && result.requests.length > 0) {
      return { handled: true, requests: result.requests };
    }
    const popped = popStack(state);
    // A promised gift comes before the spell's other effects (CR 702.174).
    const gift = card.isTrigger || card.isAbility ? { mutations: [], logs: [] } : giftMutations(state, card, controller);
    const next = applyMutations({ ...popped, logHistory: [...popped.logHistory, ...gift.logs] }, [...gift.mutations, ...(result.mutations || [])], controller, {
      ...ctx,
      resolvingCard: card
    });
    return { handled: true, state: next };
  }

  // EDHREC cluster 155 — the survivor wipes (engine/survivorWipe.js): a spell
  // (Single Combat, Tragic Arrogance), a loyalty or activated ability
  // (Liliana, Dreadhorde General; The Eternal Wanderer; Mount Doom) or a
  // trigger (Cataclysmic Gearhulk). Single Combat's cast lock rides the settle.
  {
    const spells = !card.isTrigger && !card.isAbility ? compiledSpellEffects(card) : [];
    const wipe = survivorWipeShape(card.isTrigger || card.isAbility ? card.ability : (spells.length === 1 ? spells[0] : null));
    if (wipe) {
      const after = toMutations({ effects: wipe.after }, { controller, sourceCard: card.originalCard || card, state });
      return { handled: true, state: resolveSurvivorWipe(state, item, wipe.atom, ctx, after) };
    }
  }
  // EDHREC cluster 153 — Hellcarver Demon: everything else sacrificed and the
  // hand discarded, the top N exiled, then any number of those cast free.
  if (card.isTrigger && hellcarverShape(card.ability)) {
    const { pre, exile } = hellcarverShape(card.ability);
    const original = card.originalCard || card;
    const exiledIds = (state[zoneKey(controller, 'Library')] || []).slice(0, exile.amount).map(c => c.instanceId);
    const muts = [...toMutations({ effects: [pre] }, { controller, sourceCard: original, state }), { type: 'EXILE_TOP', from: controller, amount: exile.amount }];
    const applied = applyMutations(state, muts, controller, { ...ctx, resolvingCard: null, deferTriggerAnnouncement: true, forceStackTriggers: true });
    const cards = allOf(applied, 'Exile').filter(c => exiledIds.includes(c.instanceId));
    const begun = beginExiledResolutionCast(applied, item, cards, { multiple: true });
    return { handled: true, state: seatIsAi(applied, controller) ? resolveAutomaticCastChoice(begun, ctx) : begun };
  }
  // …and Bane of Bala Ged: the defending player exiles permanents of their choice.
  if (card.isTrigger && soleDefenderExile(card.ability)) {
    return { handled: true, state: resolveDefenderExile(state, item, soleDefenderExile(card.ability), ctx) };
  }
  // EDHREC cluster 238 — "You may collect evidence N. If you do, …" (engine/evidenceGate.js).
  if ((card.isTrigger || card.isAbility) && soleEvidenceGate(card.ability)) {
    return { handled: true, state: resolveEvidenceGate(state, item, soleEvidenceGate(card.ability), ctx) };
  }

  // Play report 2026-11-29 — Perplexing Chimera: the exchange with the spell
  // whose cast fired it, then its new targets (engine/spellExchange.js).
  if (card.isTrigger && spellExchangeShape(card.ability)) return { handled: true, state: resolveSpellExchange(state, item, ctx) };
  // EDHREC cluster 152 — Gilded Drake: "exchange control of this creature and
  // up to one target creature an opponent controls. If you don't or can't
  // make an exchange, sacrifice this creature. This ability still resolves if
  // its target becomes illegal." No fizzle: a target gone illegal, or none,
  // is no exchange, and the Drake is sacrificed (the emitter decides which).
  // An engine seat takes the opponent's creature of the highest mana value.
  if (card.isTrigger && card.ability?.effects?.length === 1 && card.ability.effects[0].kind === 'exchangeSelfWithTarget') {
    const original = card.originalCard || card;
    const spec = triggerTargetSpec(card.ability, original);
    const legal = legalTargetsForSpec(state, spec, original, controller);
    let targetId = item.targetCardIds?.[0] || item.targetCardId || null;
    if (!targetId && seatIsAi(state, controller) && legal.length)
      targetId = [...legal].sort((a, b) => spellManaValue({ ...b, xValue: 0 }) - spellManaValue({ ...a, xValue: 0 }) ||
        (Number(effectiveStats(state, b).power) || 0) - (Number(effectiveStats(state, a).power) || 0))[0].instanceId;
    if (!targetId && seatIsHuman(state, controller) && !ctx.skipTargeting && legal.length) return { handled: false };
    if (targetId && !legal.some(c => c.instanceId === targetId)) targetId = null;
    const muts = toMutations(card.ability, { controller, sourceCard: original, targetId, state });
    const popped = popStack(state);
    return { handled: true, state: applyMutations({ ...popped, logHistory: [...popped.logHistory,
      `[Trigger] "${original.name}": ${targetId ? 'the exchange is made' : 'no creature is chosen for the exchange'}.`] },
      muts, controller, { ...ctx, resolvingCard: card }) };
  }

  // 0.6.0 E7 — a compiled TRIGGER that targets (Noxious Gearhulk). It was
  // stacked because inline emission cannot ask for a target; here the target
  // rides the item (the player picked through the existing click flow) or,
  // for the AI, is chosen now — first legal on the opponent's side. Only the
  // sole-targeted-atom, fully-readable shape: like search and modal, a
  // clause this rung cannot faithfully order stays on the enactor.
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    const original = card.originalCard;
    const abilities = card.ability ? [card.ability] : matchTriggeredAbilities(original, item.triggerContext.eventType, {
      controller, subjectController: item.triggerContext.subjectController || controller,
      subject: item.triggerContext.subject?.instanceId ? item.triggerContext.subject : original,
      ...item.triggerContext.payload, state
    });
    // EDHREC cluster 264 — a search whose rider is the target (Sword of
    // Hearth and Home's blink) is the search rung's, below.
    // EDHREC cluster 534 — a targeted edict ("target opponent sacrifices three
    // creatures of their choice", Abolisher of Bloodlines; Shrike Harpy;
    // Custodi Lich) is the edict walk's below, which reads the trigger's
    // player: this rung's emitter has no mutation for it, so the trigger
    // resolved and nobody sacrificed. An engine seat names the opponent it
    // would sweep; with no legal player the refusals here still speak.
    const edictSeat = (() => {
      const edict = abilities.map(a => soleKeepSacrifice(a)).find(k => k?.targetPlayer);
      if (!edict) return null;
      const legal = legalPlayerTargets(state, controller, card).filter(seat => !edict.opponentOnly || seat !== controller);
      const named = item.targetCardIds?.[0] || item.targetCardId || null;
      return legal.includes(named) ? named : !named && seatIsAi(state, controller) ? opponentsByPreference(state, controller, 'wipe').find(seat => legal.includes(seat)) || null : null;
    })();
    if (edictSeat && !item.targetCardId) item = { ...item, targetCardId: edictSeat };
    const targetedAbility = edictSeat ? null : abilities.find(a => triggerTargetSpec(a) && !carriedReturn(a) && !payGateAim(a) &&
      !(a.effects || []).some(e => e.kind === 'unparsed' || e.kind === 'chooseOne') &&
      !(soleSearchSpec([a])?.riderEffects || []).some(e => e.kind === 'blinkOwned') &&
      // EDHREC cluster 550 — "target player may put <name> into their hand
      // from their library" ("Partner with"): that player's own search, below.
      soleSearchSpec([a])?.who !== 'targetPlayer');
    if (targetedAbility) {
      const spec = triggerTargetSpec(targetedAbility, original);
      let targetId = item.targetCardIds?.[0] || item.targetCardId || null;
      // EDHREC cluster 264 — Hydroelectric Specimen: "you may change the
      // target of target instant or sorcery spell with a single target to
      // this creature" — the change-the-target rung (engine/changeTarget.js).
      if (spec.zone === 'stack' && spec.counterFilter && targetedAbility.effects?.length === 1 && targetedAbility.effects[0].toSelf) {
        const candidates = zoneTargetCandidates(state, { ...spec, excludeStackId: item.instanceId }, controller)
          .map(c => (state.stack || []).find(i => i.instanceId === c.instanceId)).filter(Boolean);
        const resolved = resolveTriggerChangeTarget({ state, item, card, controller, ctx, popStack,
          shape: soleChangeTarget([targetedAbility]), candidates, chosenId: targetId });
        if (resolved) return resolved;
        if (!targetId && seatIsHuman(state, controller) && !ctx.skipTargeting && candidates.length > 0) return { handled: false };
        return declineWith(targetId ? `[Fizzle] "${original.name}": its target is no longer on the stack.`
          : `[Trigger] "${original.name}": no ${spec.hint} ${candidates.length > 0 ? 'chosen' : 'on the stack'} — it does nothing.`);
      }
      // 0.8.4 S16 — a target on the STACK ("copy target instant or sorcery
      // spell", Dualcaster Mage). The click flow stamps the clicked spell's
      // CARD id; the AI takes the topmost legal spell, the one it is most
      // likely answering. Nothing to copy is an honest nothing, logged and
      // popped rather than handed to the enactor. The only stack-targeting
      // kind today is the copy, so anything else declines whole.
      if (spec.zone === 'stack') {
        let spellItem = targetId ? findStackSpell(state, targetId, item.instanceId) : null;
        if (spellItem && (!isSpellEntry(spellItem) || !spec.legal(spellItem.card))) spellItem = null;
        const candidates = stackSpellCandidates(state, spec, item.instanceId);
        if (!spellItem && seatIsAi(state, controller)) spellItem = candidates[candidates.length - 1] || null;
        if (!spellItem && seatIsHuman(state, controller) && !targetId && !ctx.skipTargeting && candidates.length > 0) {
          return { handled: false };
        }
        if (!spellItem) {
          const popped = popStack(state);
          return {
            handled: true,
            state: {
              ...popped,
              logHistory: [...popped.logHistory,
                `[Trigger] "${original.name}": no ${spec.hint} ${candidates.length > 0 ? 'chosen' : 'on the stack'} — it does nothing.`]
            }
          };
        }
        // EDHREC cluster 213 — Aven Interrupter: exile target spell; it becomes plotted.
        if (targetedAbility.effects?.length === 1 && targetedAbility.effects[0].kind === 'exileTarget' && targetedAbility.effects[0].plotted) {
          const muts = toMutations(targetedAbility, { controller, sourceCard: original, targetId: spellItem.instanceId, state });
          const popped = popStack(state);
          return { handled: true, state: applyMutations({ ...popped, logHistory: [...popped.logHistory,
            `[Trigger] "${original.name}" exiles "${spellItem.card.name}"; it becomes plotted.`] }, muts, controller, { ...ctx, resolvingCard: card }) };
        }
        if (!soleCopySpell(targetedAbility)) return { handled: false };
        return resolveCopySpell({
          state, item, ability: targetedAbility, spellItem, controller, ctx, popStack, card, sourceCard: original,
          label: `[Trigger] "${original.name}": ${targetedAbility.effectText || targetedAbility.raw}`
        });
      }
      // EDHREC cluster 120 — a PLAYER target (Endurance's "up to one target
      // player"): a seat that may still be targeted, or — up to one — none.
      if (spec.zone === 'players') {
        if (!targetId) return declineWith(`[Trigger] "${original.name}": no player chosen — it does nothing.`);
        if (!legalPlayerTargets(state, controller, card).includes(targetId) || (spec.opponentOnly && targetId === controller) || (spec.ownSideOnly && targetId !== controller))
          return declineWith(`[Fizzle] "${original.name}": its chosen target is no longer legal.`);
      } else if (targetId) {
        const everywhere = allOf(state, 'Battlefield');
        const target = everywhere.find(c => c.instanceId === targetId);
        const tSide = seatOfPermanent(state, targetId) || 'ai';
        if (!target || !spec.legal(target, computeStatics(state), state, controller, original) || (spec.targetSeat && spec.targetSeat !== tSide) ||
            (spec.ownSideOnly && tSide !== controller) || (spec.opponentOnly && tSide === controller) ||
            !canTarget(original, controller, target, tSide, computeStatics(state))) {
          return declineWith(`[Fizzle] "${original.name}": its chosen target is no longer legal.`);
        }
      }
      if (!targetId && seatIsAi(state, controller)) {
        // 0.7.19 — WHICH SIDE the AI looks at. This scanned the player's
        // battlefield unconditionally, which is right for "destroy target
        // creature" and exactly wrong for "target creature YOU CONTROL":
        // Barbarian Class's level-2 trigger would have hunted for a legal pump
        // among the opponent's creatures, found none that `spec.legal` accepts
        // on a board where the filter says "you control", and declined a
        // trigger it can always take. `ownSideOnly` is the spec field 0.7.0 P4
        // added for precisely this narrowing; the same choice `legalTargetsForSpec`
        // and the E7b rung already make.
        // 3E — every live opponent's field, the one `chooseOpponent` names
        // for a wipe-shaped purpose (largest board) scanned first.
        // EDHREC cluster 220 — a gift of counters (modular) is only ever the seat's own.
        // A gift ("target Spirit gains hexproof", Rattlechains; "target creature
        // gets +2/+2") goes to the seat's own first and anything else to an
        // opponent's; a target that must be chosen (CR 603.3d) is found on the
        // other side when the preferred one has none.
        const foes = opponentsByPreference(state, controller, 'wipe'), mustAim = !spec.optional && spec.min !== 0;
        const pickSides = spec.targetSeat ? [spec.targetSeat] : spec.ownSideOnly || spec.prefersOwn ? [controller]
          : spec.opponentOnly ? foes
          : /attacking/.test(spec.hint || '') || aimedPolarity(targetedAbility.effects) === POLARITY.GIFT ? [controller, ...(mustAim || /attacking/.test(spec.hint || '') ? foes : [])]
            : [...foes, ...(mustAim ? [controller] : [])];
        const trigStatics = computeStatics(state);
        // EDHREC cluster 141 — damage aimed by the policy (Chandra's
        // Incinerator's "that much"): the most valuable permanent it kills on
        // the side it looks at, else the most valuable; not the first found.
        const dmgAtom = (targetedAbility.effects || []).find(e => e.kind === 'damage');
        const dmgAmount = !dmgAtom ? null : Number.isFinite(dmgAtom.amount) ? dmgAtom.amount
          : dmgAtom.amount === 'thatMuch' ? eventAmountOf(item.triggerContext.eventType, item.triggerContext.payload, targetedAbility) : null;
        const kills = c => {
          if (/\bplaneswalker\b/i.test(effectiveTypeLine(c, trigStatics))) return (Number(c.counters?.loyalty ?? c.loyalty) || 0) <= dmgAmount;
          return (Number(effectiveStats(state, c).toughness) || 0) - (Number(c.damageMarked) || 0) <= dmgAmount;
        };
        // EDHREC cluster 299 — a token copy is its controller's wherever the
        // original is (Octomancer copies the Octopus it gifted): the most
        // valuable legal permanent on any side, one copied twice (Hazel of the
        // Rootbloom's Squirrel) counted twice.
        if (spec.copyAnywhere) {
          const twice = (targetedAbility.effects || []).find(e => e.ifSubtype)?.ifSubtype;
          const worth = c => { const st = effectiveStats(state, c);
            return (twice && new RegExp(`\\b${twice.subtype}\\b`, 'i').test(String(effectiveTypeLine(c, trigStatics).split('—')[1] || '')) ? twice.amount : 1) *
              (spellManaValue({ ...c, xValue: 0 }) * 2 + (Number(st.power) || 0) + (Number(st.toughness) || 0)); };
          targetId = [...legalTargetsForSpec(state, spec, original, controller)].sort((a, b) => worth(b) - worth(a))[0]?.instanceId || null;
        }
        // EDHREC cluster 266 — a blink (Thassa, Deep-Dwelling) takes the
        // creature whose entry fires again, or none (engine/blinkChoice.js).
        const blinks = (targetedAbility.effects || []).some(e => e.kind === 'blinkTarget');
        if (blinks) {
          const legal = legalTargetsForSpec(state, spec, original, controller), mine = c => seatOfPermanent(state, c.instanceId) === controller;
          targetId = chooseBlinkTarget({ own: legal.filter(mine), theirs: legal.filter(c => !mine(c)), mustChoose: !spec.optional && spec.min !== 0 })?.instanceId || null;
        }
        for (const pickSide of spec.copyAnywhere || blinks ? [] : pickSides) {
          const pickField = state[zoneKey(pickSide, 'Battlefield')] || [];
          const legal = pickField.filter(c => spec.legal(c, trigStatics, state, controller, original) && canTarget(original, controller, c, pickSide, trigStatics));
          // EDHREC cluster 146 — an ability that may double its target's
          // counters (Scythecat Cub) grows the creature carrying the most.
          // EDHREC cluster 237 — and one that doubles them outright (Ornery Tumblewagg).
          const doubles = (targetedAbility.nthBranches || []).some(b => (b.effects || []).some(e => e.kind === 'doubleCounters' && e.scope === 'thatTarget')) ||
            (targetedAbility.effects || []).some(e => e.kind === 'doubleCounters' && e.target);
          const plus = c => normalizeCounters(c)['+1/+1'] || 0;
          // EDHREC cluster 301 — an untap takes a tapped creature (Fear of Missing Out).
          if ((targetedAbility.effects || []).some(e => e.kind === 'tapTarget' && e.untap)) { targetId = (legal.find(c => c.tapped) || legal[0])?.instanceId || null; break; }
          // EDHREC cluster 546 — Stensian Sanguinist: the seat's attacking
          // creature of the greatest power, the one whose hit prepares it.
          if ((targetedAbility.effects || []).some(e => e.kind === 'prepareOnCombatHit')) {
            targetId = [...legal].sort((a, b) => Number(!!b.attacking) - Number(!!a.attacking) ||
              (Number(effectiveStats(state, b).power) || 0) - (Number(effectiveStats(state, a).power) || 0))[0]?.instanceId || null;
            break;
          }
          // EDHREC cluster 543 — Tezzeret, Cruel Captain's emblem: an artifact
          // creature takes the counters before a noncreature artifact becomes
          // the Robot, and an attached one (an Equipment would fall off) last.
          if ((targetedAbility.effects || []).some(e => e.kind === 'animateArtifact' && e.unlessCreature) && legal.length) {
            const rank = c => /\bcreature\b/i.test(effectiveTypeLine(c, trigStatics)) ? 0 : c.attachedTo ? 2 : 1;
            targetId = [...legal].sort((a, b) => rank(a) - rank(b))[0].instanceId; break;
          }
          const pick = Number.isFinite(dmgAmount) && legal.length > 1
            ? [...legal].sort((a, b) => Number(kills(b)) - Number(kills(a)) || spellManaValue({ ...b, xValue: 0 }) - spellManaValue({ ...a, xValue: 0 }))[0]
            : doubles && legal.length > 1 ? [...legal].sort((a, b) => plus(b) - plus(a))[0]
            : spec.prefers && legal.find(spec.prefers) || legal[0];
          if (pick) { targetId = pick.instanceId; break; }
        }
      }
      // A target that is no choice (CR 603.3d): with nothing on the side the
      // seat wants, it is the cheapest legal one elsewhere — Thickest in the
      // Thicket's counters land on an opponent's creature when no other is there.
      if (!targetId && seatIsAi(state, controller) && !spec.optional && spec.min !== 0 && (spec.zone || 'battlefield') === 'battlefield' &&
          !/\b(?:may|up to)\b/i.test(targetedAbility.effectText || targetedAbility.raw || ''))
        targetId = [...legalTargetsForSpec(state, spec, original, controller)].sort((a, b) => spellManaValue({ ...a, xValue: 0 }) - spellManaValue({ ...b, xValue: 0 }))[0]?.instanceId || null;
      // EDHREC cluster 548 — "up to one target" with nothing to target still
      // resolves its other instructions (Dowsing Device's transform): no
      // target is chosen, and nobody is asked for one.
      const noneLegal = !targetId && legalTargetsForSpec(state, spec, original, controller).length === 0;
      const restResolves = noneLegal && spec.min === 0 && (targetedAbility.effects || []).length > 1;
      if (noneLegal && !restResolves) {
        return declineWith(`[Trigger] "${original.name}": no legal target remains.`);
      }
      if (!targetId && !restResolves && seatIsHuman(state, controller) && !ctx.skipTargeting) {
        // The Tabletop ask-flow owns the question — it enters click-to-target
        // and re-resolves with targetCardId on the item (Esc arrives here as
        // ctx.skipTargeting, which for an optional target means declined).
        return { handled: false };
      }
      // "Destroy target land. Its controller may search …" (Sandworm), "Earthbend 2.
      // Then search your library …" (Earthbender Ascension): the
      // aimed trigger is the search rung's, below, which takes its target.
      const thenSearches = targetId && soleSearchSpec([targetedAbility]);
      if (thenSearches) item = { ...item, targetCardId: targetId };
      // EDHREC cluster 266 — "up to one" (min 0) resolves with no target too.
      else if (targetId || spec.optional || spec.min === 0) {
        // 0.7.19 — costPaid rides along for symmetry with the compiled-ability
        // rung below; a trigger item carries none today (harmless null).
        // EDHREC cluster 141 — and the event's facts ("that much damage to
        // target planeswalker that player controls").
        const muts = toMutations(targetedAbility,
          { controller, sourceCard: original, targetId, ...(isSeatId(targetId) ? { chosenSeat: targetId } : {}), state, costPaid: item.costPaid || null,
            subject: item.triggerContext.subject || null, subjectController: item.triggerContext.subjectController || null,
            ...eventFactsOf(item.triggerContext, targetedAbility) });
        const popped = popStack(state);
        const line = targetId
          ? `[Trigger] "${original.name}": ${targetedAbility.effectText || targetedAbility.raw}`
          : restResolves ? `[Trigger] "${original.name}": no legal target — ${targetedAbility.effectText || targetedAbility.raw}`
          : spec.min === 0 && targetedAbility.effects.length > 1 ? `[Trigger] "${original.name}": no target chosen — ${targetedAbility.effectText || targetedAbility.raw}`
          : `[Trigger] "${original.name}": no target chosen — the optional effect is declined.`;
        const next = applyMutations(
          { ...popped, logHistory: [...popped.logHistory, line] },
          muts, controller, { ...ctx, resolvingCard: card });
        return { handled: true, state: next };
      } else return { handled: false };
    }
  }

  // 0.8.4 S16 — "Whenever you cast a spell of the chosen type, copy that
  // spell" (Reflections of Littjara). The spell is the one whose cast fired
  // the trigger: its stack id rides the trigger item's payload, stamped by
  // pushSpellToStack. Re-matched here with the event's subject snapshot, so
  // the chosen-type gate reads the cast spell's type line, not the
  // enchantment's. A spell that has already left the stack (countered in
  // response, or resolved) is an honest nothing.
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType === 'cast') {
    const original = card.originalCard;
    const copyAbility = matchTriggeredAbilities(original, 'cast', {
      controller, subjectController: item.triggerContext.subjectController || controller,
      subject: item.triggerContext.subject || null, state, payload: item.triggerContext.payload || null
    }).find(a => soleCopyThatSpell(a));
    if (copyAbility) {
      const spellItem = findStackSpell(state, item.triggerContext.payload?.stackInstanceId, item.instanceId);
      if (!spellItem || !isSpellEntry(spellItem)) {
        const popped = popStack(state);
        return {
          handled: true,
          state: {
            ...popped,
            logHistory: [...popped.logHistory,
              `[Trigger] "${original.name}": the spell it would copy is no longer on the stack — it does nothing.`]
          }
        };
      }
      return resolveCopySpell({
        state, item, ability: copyAbility, spellItem, controller, ctx, popStack, card, sourceCard: original,
        label: `[Trigger] "${original.name}": ${copyAbility.effectText || copyAbility.raw}`
      });
    }
  }

  // EDHREC cluster 287 — a cast trigger that flips a coin and acts on the
  // cast spell in its branches: Krark, the Thumbless returns it to its
  // owner's hand or copies it (the copy keeps its targets), Planar Chaos has
  // its caster flip and counters it. The spell is the one whose cast fired
  // the trigger, by the stack id its payload carries.
  // An ability with a clause it cannot read is not this rung's (Ral, Monsoon
  // Mage's return transformed): it falls through to be reported, not run in part.
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType === 'cast' &&
      (card.ability?.effects || []).some(e => e.kind === 'coinFlip') && !(card.ability.effects || []).some(e => e.kind === 'unparsed')) {
    const spellItem = findStackSpell(state, item.triggerContext.payload?.stackInstanceId, item.instanceId);
    const live = spellItem && isSpellEntry(spellItem) ? spellItem.instanceId : null;
    const muts = toMutations(card.ability, { state, controller, sourceCard: card.originalCard,
      subject: item.triggerContext.subject || null, subjectController: item.triggerContext.subjectController || null,
      ...(live ? { stackInstanceId: live, copyStackItemId: live } : {}) });
    if (muts.length) return { handled: true, state: applyMutations({ ...popStack(state) }, muts, controller, { ...ctx, resolvingCard: card }) };
  }

  // 0.7.20 ZG — two SPELL shapes the decision channel already served for
  // triggers and activated abilities, and no spell could reach:
  //   · flat damage to "any target" (Lightning Bolt) — the activated block
  //     below (0.6.4 J3) raised exactly this request for Shivan Hellkite;
  //   · "target player draws N cards and loses N life" (Sign in Blood) —
  //     the trigger block (0.6.0 E7b) for Bloodgift Demon.
  // Same request, same AI policy (the face; itself for the draw), same
  // disposal: the chooseOne request path pops the item and bins the spell.
  if (!card.isAbility && !card.isTrigger && (state.stack || []).some(s => s.instanceId === item.instanceId)) {
    const spells = compiledSpellEffects(card);
    const spell = spells.length === 1 ? spells[0] : null;
    const anyShape = spell ? soleAnyTargetDamage(spell) : null;
    const anyAmount = anyShape ? anyTargetDamageAmount(anyShape, state, controller, item) : null;
    if (anyShape && anyAmount > 0) {
      // EDHREC cluster 321 — Banefire's damage can't be prevented for X of 5 or more.
      const unpreventable = xUnpreventable(card);
      const options = anyTargetDamageOptions(state, { source: card, controller, amount: anyAmount }).map(o => !unpreventable ? o
        : { ...o, muts: o.muts.map(m => m.type === 'DAMAGE_CREATURE' || (m.type === 'CHANGE_LIFE' && m.isDamage) ? { ...m, unpreventable: true } : m) });
      const aimed = announcedOption(options, item);
      if (!aimed && seatIsHuman(state, controller)) {
        return {
          handled: true,
          requests: [{
            type: 'chooseOne', who: 'player', sourceCardName: card.name,
            labels: options.map(o => o.label), min: 1, max: 1,
            optionMutations: options.map(o => o.muts)
          }]
        };
      }
      const popped = popStack(state);
      const anyPick = aimed || aiAnyTargetPick(options, state, controller);
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, anyPick
          ? `[Stack Resolve] "${card.name}": ${labelFor(controller)} deals ${anyAmount} to ${anyPick.who}.`
          : `[Stack Resolve] "${card.name}": no legal target — no damage is dealt.`] },
        anyPick?.muts || [], controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }
    const drawLose = spell ? soleTargetPlayerDrawLose(spell) : null;
    // EDHREC cluster 526 — Pact of the Serpent: the type is chosen as the
    // spell resolves (CR 608.2c) and X counts the TARGET's creatures of it
    // then. The player named as it was cast is the target (an item without
    // one, its controller); a human picks the type from every type, the
    // target's most numerous first; an engine seat takes the options' pick.
    if (drawLose?.draw === 'chosenType') {
      const target = item.targetCardId && legalPlayerTargets(state, controller, card).includes(item.targetCardId) ? item.targetCardId : controller;
      const { options, pick } = creatureTypeDrawLoseOptions(state, controller, target);
      if (seatIsHuman(state, controller)) return { handled: true, requests: [{ type: 'chooseOne', who: 'player', sourceCardName: card.name,
        choiceKind: 'creatureType', labels: options.map(o => o.type), min: 1, max: 1, optionMutations: options.map(o => o.mutations) }] };
      const popped = popStack(state);
      return { handled: true, state: applyMutations({ ...popped, logHistory: [...popped.logHistory,
        `[Stack Resolve] "${card.name}": ${labelFor(controller)} chooses ${pick.type} — ${labelFor(target)} draws ${pick.x} and loses ${pick.x} life.`] },
      pick.mutations, controller, { ...ctx, resolvingCard: card }) };
    }
    if (drawLose) {
      // EDHREC cluster 149 — the amounts are the chosen player's own when the
      // card halves them (Peer into the Abyss), read before anything is drawn.
      const amountsOf = (side) => drawLoseAmountsFor(state, drawLose, side, card.xValue);
      const drawLoseFor = (side) => [
        { type: 'DRAW_CARDS', controller: side, amount: amountsOf(side).draw },
        { type: 'CHANGE_LIFE', target: side, amount: -amountsOf(side).lose }
      ];
      // EDHREC cluster 149 — a player the human TARGETED when casting (the
      // cast-time player choice) is the target: asked once, not again here.
      const castTarget = item.targetCardId && legalPlayerTargets(state, controller, card).includes(item.targetCardId) ? item.targetCardId : null;
      if (seatIsHuman(state, controller) && !castTarget) {
        // 3E — "target player" is ONE chooser and ONE answer: every live
        // seat, the controller first (Sign in Blood may target yourself).
        const seats = [controller, ...opponentsOf(state, controller)];
        const pod = inPod(state, controller);
        return {
          handled: true,
          requests: [{
            type: 'chooseOne', who: 'player', sourceCardName: card.name,
            labels: seats.map(side => side === controller
              ? `You draw ${amountsOf(side).draw} and lose ${amountsOf(side).lose} life`
              : `${pod ? faceLabel(state, side) : 'The AI'} draws ${amountsOf(side).draw} and loses ${amountsOf(side).lose} life`),
            min: 1, max: 1,
            optionMutations: seats.map(side => drawLoseFor(side))
          }]
        };
      }
      // Round-3 game (2026-09-18) — the seat the caster NAMED (a model seat
      // aims Sign in Blood at a rival), when it is a legal player target now;
      // the practice policy's own answer — itself — otherwise.
      const named = item.targetCardId && legalPlayerTargets(state, controller, card).includes(item.targetCardId) ? item.targetCardId : controller;
      const popped = popStack(state);
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, named === controller
          ? `[Stack Resolve] "${card.name}": ${labelFor(controller)} targets itself.`
          : `[Stack Resolve] "${card.name}": ${labelFor(controller)} targets ${labelFor(named)} — ${labelFor(named)} draws ${amountsOf(named).draw} and loses ${amountsOf(named).lose} life.`] },
        drawLoseFor(named), controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }
    // EDHREC cluster 66 — "Look at target player's hand. Draw a card."
    // (Gitaxian Probe). The player is the same choice Sign in Blood makes
    // above and Oildeep Gearhulk's trigger makes: the seat a practice or
    // model seat NAMED when it is a legal player target now, else the
    // fullest opposing hand by policy; a human chooses among the live
    // opponents. Then the look: a human sees that hand in the picker with
    // nothing to pick and confirms into the draw; the log records the look
    // by COUNT, so an opposing hand is never spelled out to the table.
    // A stamped seat that has left the game is an illegal target and the
    // spell does nothing (CR 608.2b).
    const lookHand = spells.length ? lookHandSpellShape(spells) : null;
    if (lookHand) {
      const named = item.targetCardId && legalPlayerTargets(state, controller, card).includes(item.targetCardId) ? item.targetCardId : null;
      const peek = named ? { seat: named } : chosenSeatFor(state, item, controller, {
        purpose: 'handPeek', among: opponentsOf(state, controller), sourceCardName: card.name,
        prompt: `"${card.name}" — choose a player whose hand to look at`
      });
      if (peek.state) return { handled: true, state: peek.state };
      if (peek.refused) return declineWith(`[Stack Resolve] "${card.name}": ${peek.refused} — no legal target, nothing happens.`);
      const theirs = state[zoneKey(peek.seat, 'Hand')] || [];
      if (seatIsHuman(state, controller) && theirs.length) {
        return { handled: true, state: { ...state, pendingResolutionChoice: lookHandRequest(state, item, peek.seat) } };
      }
      return { handled: true, state: finishLookHand(state, item, peek.seat, ctx) };
    }
    // EDHREC cluster 347 — Duress and Thoughtseize (engine/handPick.js): the
    // player the spell was cast at; without one (a model seat that named
    // none), the fullest opposing hand by policy, or the human's choice.
    const seize = spell ? soleRevealPickDiscard(spell) : null;
    if (seize) {
      const named = isSeatId(item.targetCardId) ? item.targetCardId : null;
      const aim = named ? { seat: named } : chosenSeatFor(state, item, controller, {
        purpose: 'handPeek', among: opponentsOf(state, controller), sourceCardName: card.name,
        prompt: `"${card.name}" — choose a player whose hand is revealed`
      });
      if (aim.state) return { handled: true, state: aim.state };
      if (aim.refused) return declineWith(`[Stack Resolve] "${card.name}": ${aim.refused} — no legal target, nothing happens.`);
      return resolveRevealPickDiscard(state, item, seize, aim.seat, ctx, declineWith);
    }
  }

  // Deck D — the MANDATORY mill-then-choose ("Mill five cards, then return a
  // creature card from your graveyard to the battlefield": Incarnation
  // Technique and its demonstrate copy, Tomb Fortress's activation). The
  // may-gate rung below serves the OPTIONAL sibling (Overlord of the
  // Balemurk); this is its mandatory twin: the pre-atoms (the mill) land
  // first, then the pick is made from the graveyard AS IT STANDS — the milled
  // cards are legal choices (CR 608.2c, instructions in order). A human gets
  // the graveyard picker straight away (the may-gate request with
  // `mandatory`, which the table opens without a yes/no); an AI seat takes
  // the highest mana value. Nothing to choose is the mill and a line.
  {
    let gateAbility = null;
    if (!card.isAbility && !card.isTrigger) {
      const spells = compiledSpellEffects(card);
      if (spells.length === 1 && soleMillThenPick(spells[0])) gateAbility = spells[0];
    } else if (card.ability && soleMillThenPick(card.ability)) {
      gateAbility = card.ability;
    }
    const shape = gateAbility ? soleMillThenPick(gateAbility) : null;
    if (shape) {
      const sourceCard = card.originalCard || card;
      const mctx = { controller, sourceCard, targetId: null, state };
      const preMutations = toMutations({ effects: shape.pre }, mctx);
      const effectText = gateAbility.effectText || gateAbility.raw || '';
      if (seatIsHuman(state, controller)) {
        return {
          handled: true,
          // EDHREC cluster 268 — a "you may" pick (Grapple with the Past) asks first.
          requests: [{ type: 'mayGate', mandatory: !shape.picker.optional, sourceCardName: sourceCard.name, sourceCard, effectText,
            preMutations, mayEffects: [shape.picker], pickerAtom: shape.picker, subject: null }]
        };
      }
      const popped = popStack(state);
      const milled = applyMutations(popped, preMutations, controller, { ...ctx, resolvingCard: card });
      const filter = shape.picker.filter && shape.picker.filter !== 'card' ? shape.picker.filter : null;
      // EDHREC cluster 327 — the cap, "milled this way" (engine/millPicks.js).
      const pool = pickerPool(milled, controller, shape.picker, sourceCard,
        milledIdsBetween(popped, milled, controller, [card.instanceId, sourceCard.instanceId]));
      if (pool.length === 0) {
        return { handled: true, state: { ...milled, logHistory: [...milled.logHistory,
          `"${sourceCard.name}": nothing in ${labelFor(controller)}'s graveyard matches ${filter || 'the clause'} — nothing to return.`] } };
      }
      const best = [...pool].sort((a, b) => (b.cmc || 0) - (a.cmc || 0))[0];
      const toBattlefield = shape.picker.kind === 'reanimate';
      return {
        handled: true,
        state: applyMutations(
          { ...milled, logHistory: [...milled.logHistory,
            `"${sourceCard.name}": ${labelFor(controller)} returns "${best.name}" from its graveyard to ${toBattlefield ? 'the battlefield' : 'its hand'}.`] },
          // The spell already reached its graveyard with the pre-atoms above; a
          // second `resolvingCard` here would file it there twice.
          [pickerMove(best, shape.picker, controller)],
          controller, ctx)
      };
    }
  }

  // Deck D — the upkeep RANSOM ("sacrifice Piru unless you pay {R}{W}{B}",
  // Piru, the Volatile). The pay-gate's mirror image: paying keeps the
  // permanent and nothing else happens; declining, or being unable to pay,
  // sacrifices it through MOVE_CARD so `dies` fires and the death trigger
  // stacks. The player gets the ordinary pay-gate request with the
  // sacrifice as its DECLINE arm (`declineMutations`, applied by the table
  // when the answer is no or the cost is unaffordable); an AI seat pays
  // whenever it can — a 7/7 flying lifelink is why the card is printed. The
  // sacrifice is aimed at the SAME object under THIS controller: a source
  // that left, or that changed hands, before resolution is nothing to
  // sacrifice, and the ability resolves doing nothing and says so.
  // EDHREC cluster 457 — the ransom paid by tapping a permanent (Command Bridge).
  if (card.isTrigger && card.ability && soleSacrificeUnlessPay(card.ability)?.tapPermanent) return { handled: true, state: resolveTapOrSacrifice(state, item, ctx) };
  if (card.isTrigger && card.ability && soleSacrificeUnlessPay(card.ability)) {
    const shape = soleSacrificeUnlessPay(card.ability);
    const sourceCard = card.originalCard || card;
    const popped = popStack(state);
    const fieldKey = zoneKey(controller, 'Battlefield');
    const live = (popped[fieldKey] || []).find(c => c.instanceId === sourceCard.instanceId &&
      (sourceCard.enteredAt == null || (c.enteredAt ?? null) === (sourceCard.enteredAt ?? null)));
    // EDHREC cluster 389 — or a discard (Solitary Confinement).
    const costLabel = shape.discard ? `discard ${shape.discard === 1 ? 'a card' : `${shape.discard} cards`}` : shape.energy ? `pay ${shape.energy} {E}` : `pay ${shape.manaCost}`;
    if (!live) {
      return { handled: true, state: { ...popped, logHistory: [...popped.logHistory,
        `[Upkeep] "${sourceCard.name}": no longer on the battlefield under ${labelFor(controller)}'s control — nothing to sacrifice, nothing to pay.`] } };
    }
    const sacrifice = [{ type: 'MOVE_CARD', cardId: live.instanceId, to: 'graveyard', controller, sacrifice: true }];
    if (seatIsHuman(state, controller)) {
      return {
        handled: true,
        requests: [{
          type: 'payGate', sourceCardName: sourceCard.name, sourceCard,
          manaCost: shape.manaCost || null, discard: shape.discard || null, energy: shape.energy || null, costLabel,
          preMutations: [], thenEffects: [], subject: null,
          declineMutations: sacrifice, declineLabel: `Sacrifice ${sourceCard.name}`
        }]
      };
    }
    // An engine seat pays the energy it has, as it pays the mana below.
    if (shape.energy) {
      const pays = (playerCountersOf(state, controller).energy || 0) >= shape.energy;
      return { handled: true, state: applyMutations(
        { ...popped, logHistory: [...popped.logHistory, `[Upkeep] "${sourceCard.name}": ${labelFor(controller)} ${pays ? `pays ${shape.energy} {E} — it stays` : `cannot ${costLabel} — sacrificed`}.`] },
        pays ? [{ type: 'PAY_ENERGY', controller, amount: shape.energy }] : sacrifice, controller, { ...ctx, resolvingCard: card }) };
    }
    // An engine seat discards while it has the cards (the enchantment is why it is in play).
    if (shape.discard) {
      if ((state[zoneKey(controller, 'Hand')] || []).length >= shape.discard) return { handled: true, state: applyMutations(
        { ...popped, logHistory: [...popped.logHistory, `[Upkeep] "${sourceCard.name}": ${labelFor(controller)} discards to keep it.`] },
        [{ type: 'DISCARD', controller, amount: shape.discard }], controller, { ...ctx, resolvingCard: card }) };
      return { handled: true, state: applyMutations(
        { ...popped, logHistory: [...popped.logHistory, `[Upkeep] "${sourceCard.name}": ${labelFor(controller)} cannot ${costLabel} — sacrificed.`] },
        sacrifice, controller, { ...ctx, resolvingCard: card }) };
    }
    const poolKey = zoneKey(controller, 'ManaPool');
    const gateCost = parseManaCost(shape.manaCost);
    const payment = solveManaPayment(gateCost, state[poolKey], state[fieldKey] || [], 0,
      { battlefield: state[fieldKey] || [], staticsMap: computeStatics(state), allowTokenSelfSac: true });
    if (payment.ok) {
      const paid = applyTapPlanSacrifices({
        ...popped,
        [fieldKey]: applyManaTapPlan(popped[fieldKey], payment.tapPlan),
        [poolKey]: payManaPool(popped[poolKey], payment),
        logHistory: [...popped.logHistory, `[Upkeep] "${sourceCard.name}": ${labelFor(controller)} pays ${shape.manaCost} — it stays.`]
      }, payment.tapPlan, controller, ctx);
      return { handled: true, state: applyMutations(paid, [], controller, { ...ctx, resolvingCard: card }) };
    }
    const next = applyMutations(
      { ...popped, logHistory: [...popped.logHistory, `[Upkeep] "${sourceCard.name}": ${labelFor(controller)} cannot ${costLabel} — sacrificed.`] },
      sacrifice, controller, { ...ctx, resolvingCard: card });
    return { handled: true, state: next };
  }

  // EDHREC cluster 269 — Springheart Nantuko's landfall: "you may pay {1}{G}
  // if this permanent is attached to a creature you control. If you do,
  // create a token that's a copy of that creature. If you didn't create a
  // token this way, create a 1/1 green Insect creature token." The pay is
  // offered only while it is attached to its controller's creature; a human
  // answers the pay-gate (its decline arm is the Insect), an engine seat pays
  // whenever it can.
  if (card.isTrigger && card.ability?.effects?.length === 1 && card.ability.effects[0].kind === 'attachedPayCopyElseToken') {
    const atom = card.ability.effects[0], original = card.originalCard || card;
    const live = findPermanent(state, original.instanceId);
    const self = live && (live.card.enteredAt ?? null) === (original.enteredAt ?? null) ? live.card : null;
    const host = self?.attachedTo ? findPermanent(state, self.attachedTo) : null;
    const attached = !!host && host.seat === controller && /\bcreature\b/i.test(effectiveTypeLine(host.card, computeStatics(state)));
    const insect = toMutations({ effects: [atom.fallback] }, { controller, sourceCard: self || original, state });
    if (!attached) return { handled: true, state: applyMutations({ ...popStack(state), logHistory: [...state.logHistory,
      `"${original.name}" is not attached to a creature its controller controls — ${labelFor(controller)} creates the Insect.`] }, insect, controller, { ...ctx, resolvingCard: card }) };
    if (seatIsHuman(state, controller)) return { handled: true, requests: [{ type: 'payGate', sourceCardName: original.name, sourceCard: self,
      manaCost: atom.manaCost, discard: null, costLabel: `pay ${atom.manaCost}`, preMutations: [], thenEffects: [{ kind: 'tokenCopyOfHost' }],
      subject: null, declineMutations: insect, declineLabel: 'Create the 1/1 Insect' }] };
    const poolKey = zoneKey(controller, 'ManaPool'), fieldKey = zoneKey(controller, 'Battlefield');
    const payment = solveManaPayment(parseManaCost(atom.manaCost), state[poolKey], state[fieldKey] || [], 0,
      { battlefield: state[fieldKey] || [], staticsMap: computeStatics(state), allowTokenSelfSac: true });
    const popped = popStack(state);
    if (!payment.ok) return { handled: true, state: applyMutations({ ...popped, logHistory: [...popped.logHistory,
      `[Pay-gate] "${original.name}": ${labelFor(controller)} cannot pay ${atom.manaCost} — the Insect instead.`] }, insect, controller, { ...ctx, resolvingCard: card }) };
    const paid = applyTapPlanSacrifices({ ...popped, [fieldKey]: applyManaTapPlan(popped[fieldKey], payment.tapPlan),
      [poolKey]: payManaPool(popped[poolKey], payment),
      logHistory: [...popped.logHistory, `[Pay-gate] "${original.name}": ${labelFor(controller)} pays ${atom.manaCost} for a copy of "${host.card.name}".`] },
      payment.tapPlan, controller, ctx);
    return { handled: true, state: applyMutations(paid, toMutations({ effects: [{ kind: 'tokenCopyOfHost' }] }, { controller, sourceCard: self, state: paid }), controller, { ...ctx, resolvingCard: card }) };
  }
  // EDHREC cluster 296 — a reflexive ability's payment its payer sizes ({X},
  // "any amount of {R}") or pays in energy (engine/reflexivePayment.js).
  if ((card.isTrigger || card.isAbility) && card.ability && reflexivePaymentShape(card.ability)) return resolveReflexivePayment(state, item, ctx);
  // EDHREC cluster 556 — energy paid by an amount as it resolves (engine/energyPayment.js).
  { const paying = energyPaymentAbilityOf(card); if (paying) return resolveEnergyPayment(state, item, paying, ctx); }
  // EDHREC cluster 340 — a gate paid in an amount, then that many cards drawn (engine/amountGate.js).
  if (card.isTrigger && soleAmountGate(card.ability)) return resolveAmountGate(state, item, ctx);
  // EDHREC cluster 341 — any number, then that many (engine/numberThenDraw.js): a trigger's or a spell's.
  { const spells = card.isTrigger || card.isAbility ? null : compiledSpellEffects(card);
    const shed = card.isTrigger ? soleNumberThenDraw(card.ability) : spells?.length === 1 ? soleNumberThenDraw(spells[0]) : null;
    if (shed) return resolveNumberThenDraw(state, item, shed, ctx); }
  // 0.6.0 E8 — the controller pay-gate ("you may pay {2} / discard two.
  // If you do, <effect>"), for SPELLS (Thrilling Discovery) and stacked
  // TRIGGERS (Mirrorworks) alike. The player gets a request; the AI pays
  // whenever it can (the payoff is why the card is printed). Declining
  // applies the pre-atoms only and says so — a decline is an answer, never
  // silence.
  {
    let gateAbility = null;
    let subject = null;
    if (!card.isAbility && !card.isTrigger) {
      const spells = compiledSpellEffects(card);
      if (spells.length === 1 && solePayGateShape(spells[0])) gateAbility = spells[0];
    } else if (card.isTrigger && card.ability && solePayGateShape(card.ability)) {
      gateAbility = card.ability;
      subject=item.triggerContext?.subject || null;
    } else if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
      subject = item.triggerContext.subject || null;
      // The TRIGGERING card is the subject — not the listener: an "another
      // artifact you control enters" trigger correctly excludes itself, so
      // passing the listener as its own subject would refuse the match. The
      // snapshot has no instanceId; give it a synthetic one so the
      // excludesSelf check compares against something that is never equal.
      const pseudoSubject = subject
        ? { ...subject, instanceId: '__pay_gate_subject__' }
        : card.originalCard;
      // The stamped subjectController, not the trigger's own controller: an
      // "opponent draws" trigger (Mind's Eye) matches only when the re-match
      // knows the drawer was the opponent — passing `controller` for both
      // starved this rung and dropped the whole decision to the enactor,
      // which then paid the {1} on the player's behalf. Same class as the
      // E11b Scrap Trawler fix; the gyToHandLesser rung already reads the
      // stamp.
      const abilities = matchTriggeredAbilities(card.originalCard, item.triggerContext.eventType, {
        controller,
        subjectController: item.triggerContext.subjectController || controller,
        subject: pseudoSubject, state
      });
      gateAbility = abilities.find(a => solePayGateShape(a)) || null;
    }
    if (gateAbility) {
      const shape = solePayGateShape(gateAbility);
      const sourceCard = card.originalCard || card;
      // The payoff's target, chosen as the trigger was put on the stack (payGateAim).
      const aim = payGateAim(gateAbility), aimedAt = aim ? item.targetCardIds?.[0] || item.targetCardId || null : null;
      const aimSpec = aim ? { zone: 'battlefield', ...triggerTargetSpec(gateAbility, sourceCard), sourceCard } : null;
      if (aim && !aimedAt && aimSpec?.min !== 0) return declineWith(`[Trigger] "${sourceCard.name}": no target was chosen — it does nothing.`);
      // It may still be hexproof, gone, or another object by now: then nothing is paid (CR 608.2b).
      if (aimedAt && (!zoneTargetLegal(state, aimSpec, controller, aimedAt) ||
        aimSpec.zone !== 'players' && Object.hasOwn(item, 'targetEnteredAt') && (findPermanent(state, aimedAt)?.card.enteredAt ?? null) !== (item.targetEnteredAt ?? null)))
        return declineWith(`[Fizzle] "${card.name}" has no legal target.`);
      const mctx = { controller, sourceCard, targetId: aimedAt, ...(isSeatId(aimedAt) ? { chosenSeat: aimedAt } : {}), state, subject };
      // What the spell does to its target comes before the question (Vengeful Possession).
      const preMutations = shape.pre.length > 0 ? toMutations({ effects: shape.pre }, shape.preAim ? { ...mctx, targetId: item.targetCardId || null } : mctx) : [];

      // EDHREC cluster 557 — a waterbend gate's artifacts and creatures may help pay.
      const gateCost = shape.gate.manaCost ? withWaterbend(parseManaCost(shape.gate.manaCost), shape.gate.waterbend) : null;
      // EDHREC cluster 557 — the decline arm ("discard a card unless you waterbend {2}").
      const otherwiseMutations = shape.otherwise ? toMutations({ effects: shape.otherwise }, mctx) : [];
      // EDHREC cluster 339 — the source itself (Sanctum of Ugin) or its own
      // counters (Ingenious Prodigy) pay only while it is the same object.
      const live = findPermanent(state, sourceCard.instanceId);
      const liveSource = live && !live.card.phasedOut && (live.card.enteredAt ?? null) === (sourceCard.enteredAt ?? null) ? live.card : null;
      const removal = shape.gate.removeCounters || null;
      const costLabel = shape.gate.manaCost
        ? `${shape.gate.waterbend ? 'waterbend' : 'pay'} ${shape.gate.manaCost}${shape.gate.discard ? ` and discard ${shape.gate.discard} card(s)` : ''}`
        // EDHREC cluster 310 — energy by count (Lightning Runner).
        : shape.gate.energy ? `pay ${shape.gate.energy} {E}`
        : shape.gate.life ? `pay ${shape.gate.life} life`
        : shape.gate.exileHand ? 'exile your hand'
        : shape.gate.discardHand ? 'discard your hand'
        : shape.gate.sacrificeSelf ? `sacrifice this ${shape.gate.sacrificeSelf}`
        : removal ? `remove ${removal.amount === 1 ? `a ${removal.counterType} counter` : `${removal.amount} ${removal.counterType} counters`} from it`
        : `discard ${shape.gate.discard} card(s)`;
      // EDHREC cluster 339 — a search payoff (Formidable Speaker): the
      // controller's own choice once the cost is paid, a policy pick for an
      // engine seat (SEARCH_LIBRARY_POLICY's `ask`).
      const returned = shape.thenReturn ? graveyardReturnMove(state, item, shape.thenReturn) : [];
      // CR 608.2b — its one target has left the graveyard: nothing is paid.
      if (shape.thenReturn && !returned.length) return declineWith(`[Fizzle] "${card.name}" has no legal target.`);
      const payoffMutations = aim ? toMutations({ ...aim }, mctx) : shape.thenReturn ? returned : shape.thenSearch ? [{ ...policySearchMutation(controller, shape.thenSearch, sourceCard.name), ask: true }] : [];
      const searchFinds = () => !shape.thenSearch || (state[zoneKey(controller, 'Library')] || [])
        .some(c => matchesSearchFilter(c, shape.thenSearch.filter, computeStatics(state)));
      // A source that has left, or lacks the counters, cannot pay: no question.
      // Nor can a hand with too few cards for the discard (CR 608.2d), unless
      // what comes first may still fill it.
      const unpayable = (shape.gate.discard && !preMutations.length && (state[zoneKey(controller, 'Hand')] || []).length < shape.gate.discard) ||
        (shape.gate.sacrificeSelf && !liveSource) || (removal && !(liveSource && (Number(liveSource.counters?.[removal.counterType]) || 0) >= removal.amount));

      if (seatIsHuman(state, controller) && !unpayable) {
        return {
          handled: true,
          requests: [{
            type: 'payGate',
            sourceCardName: sourceCard.name,
            // 0.7.4 review — the payoff's SELF references (grantKeywordsSelf,
            // counters on "this creature") resolve through ctx.sourceCard; a
            // null there is a paid cost with a vanished payoff. The mayGate
            // request has carried this since it was built.
            sourceCard,
            manaCost: shape.gate.manaCost || null,
            discard: shape.gate.discard || null,
            life: shape.gate.life || null,
            exileHand: shape.gate.exileHand || null,
            energy: shape.gate.energy || null,
            discardHand: shape.gate.discardHand || null,
            sacrificeSelf: shape.gate.sacrificeSelf || null,
            removeCounters: removal,
            costLabel,
            preMutations,
            thenEffects: aim ? [] : shape.then,
            payoffMutations,
            subject,
            // EDHREC cluster 557 — a waterbend gate and its decline arm.
            ...(shape.gate.waterbend ? { waterbend: true } : {}),
            ...(shape.otherwise ? { declineMutations: otherwiseMutations, declineLabel: shape.otherwise.map(e => e.raw).filter(Boolean).join(', ') || 'Decline' } : {})
          }]
        };
      }

      // AI: pay when it can. Mana comes from pool + untapped sources; the
      // taps land directly, the way every mana payment outside a cast does.
      // Wave-1 1E — the CONTROLLER's pool, board and hand, whichever seat it is.
      const popped = popStack(state);
      const poolKey = zoneKey(controller, 'ManaPool');
      const fieldKey = zoneKey(controller, 'Battlefield');
      let updated = popped;
      let paid = false;
      // An engine seat pays for nothing that would hit its own side, or help another's.
      const aimedSeat = aimedAt && (isSeatId(aimedAt) ? aimedAt : seatOfPermanent(state, aimedAt)), leaning = aim ? aimedPolarity(aim.effects) : null;
      const giftToAnother = !aim && (item.triggerContext?.subjectController || controller) !== controller &&
        shape.then?.length > 0 && shape.then.every(e => e.kind === 'tokenCopyOfSubject' && e.who === 'subjectController');
      const backfires = giftToAnother || !!aimedSeat && (aimedSeat === controller ? leaning === POLARITY.HARM : leaning === POLARITY.GIFT);
      if (backfires) paid = false;
      else if (gateCost) {
        const payment = solveManaPayment(gateCost, state[poolKey], state[fieldKey] || [], 0,
          { battlefield: state[fieldKey] || [], staticsMap: computeStatics(state),
            allowTokenSelfSac: true });   // 0.7.3 S5 — second pass only
        // EDHREC cluster 342 — and the cards a combined cost discards (Conspiracy Theorist).
        if (payment.ok && (state[zoneKey(controller, 'Hand')] || []).length >= (shape.gate.discard || 0)) {
          paid = true;
          const newPool = payManaPool(popped[poolKey], payment);
          updated = applyTapPlanSacrifices({
            ...popped,
            [fieldKey]: applyManaTapPlan(popped[fieldKey],payment.tapPlan),
            [poolKey]: newPool,
            logHistory: [...popped.logHistory, `${labelFor(controller)} pays ${formatManaCost(gateCost)} for "${sourceCard.name}".`]
          }, payment.tapPlan, controller, ctx);
        }
      } else if (shape.gate.discard) {
        // EDHREC cluster 294 — a reflexive payoff is paid for only when it
        // would find something to aim at (Inti's attacker, Eiganjo's card).
        // EDHREC cluster 532 — nor for an exile off an empty library (Party Thrasher).
        paid = (state[zoneKey(controller, 'Hand')] || []).length >= shape.gate.discard &&
          (!shape.reflexive || reflexivePaysOff(state, controller, shape.then[0].effects, sourceCard)) && searchFinds() &&
          (!shape.then.some(e => e.kind === 'exileTopChoose') || (state[zoneKey(controller, 'Library')] || []).length > 0);
      } else if (shape.gate.life) {
        // EDHREC cluster 131 — a life payment: the seat pays while it keeps
        // a cushion of 10 life after paying.
        paid = (Number(state[zoneKey(controller, 'Life')]) || 0) - shape.gate.life >= 10;
      } else if (shape.gate.exileHand) {
        // EDHREC cluster 245 — Herigast: the seat trades a hand of two or
        // fewer cards for the three the payoff draws.
        paid = (state[zoneKey(controller, 'Hand')] || []).length <= 2;
      } else if (shape.gate.energy) {
        // EDHREC cluster 310 — the seat pays when its energy, with what the
        // effect gave just before the gate, covers it.
        const gained = shape.pre.filter(e => e.kind === 'playerCounter' && e.counterType === 'energy')
          .reduce((n, e) => n + energyGainedFor(state, controller, e.amount), 0);
        paid = (playerCountersOf(state, controller).energy || 0) + gained >= shape.gate.energy;
      } else if (shape.gate.discardHand) {
        // EDHREC cluster 339 — Sauron: a hand smaller than what the payoff
        // draws, from a library that covers the draw.
        const draws = shape.then.filter(e => e.kind === 'draw' && (!e.who || e.who === 'you') && Number.isFinite(e.amount)).reduce((n, e) => n + e.amount, 0);
        paid = (state[zoneKey(controller, 'Hand')] || []).length < draws && (state[zoneKey(controller, 'Library')] || []).length > draws;
      } else if (shape.gate.sacrificeSelf) {
        // Sanctum of Ugin: the land goes only for a find.
        // Wasp of the Bitter End: for an opponent's creature worth as much.
        const prey = aim && aimedAt ? findPermanent(state, aimedAt) : null;
        paid = !!liveSource && (prey ? prey.seat !== controller && (Number(prey.card.cmc) || 0) >= (Number(liveSource.cmc) || 0) : !!shape.thenSearch && searchFinds());
      } else if (removal) {
        // Ingenious Prodigy: the counters it has, never its last toughness.
        paid = !!liveSource && (Number(liveSource.counters?.[removal.counterType]) || 0) >= removal.amount &&
          (removal.counterType !== '+1/+1' || (Number(effectiveStats(state, liveSource).toughness) || 0) - removal.amount >= 1);
      }
      const muts = [...preMutations];
      if (paid && shape.gate.discard) {
        muts.push({ type: 'DISCARD', controller, amount: shape.gate.discard });
      }
      if (paid && shape.gate.life) muts.push({ type: 'CHANGE_LIFE', target: controller, amount: -shape.gate.life });
      if (paid && shape.gate.energy) muts.push({ type: 'PAY_ENERGY', controller, amount: shape.gate.energy });
      if (paid && shape.gate.exileHand) muts.push(...exileHandMutations(state, controller));
      const hand = state[zoneKey(controller, 'Hand')] || [];
      if (paid && shape.gate.discardHand && hand.length) muts.push({ type: 'DISCARD', controller, amount: hand.length });
      if (paid && shape.gate.sacrificeSelf) muts.push({ type: 'MOVE_CARD', cardId: liveSource.instanceId, to: 'graveyard', controller, sacrifice: true });
      if (paid && removal) muts.push({ type: 'REMOVE_COUNTER', cardId: liveSource.instanceId, counterType: removal.counterType, amount: removal.amount });
      if (paid) muts.push(...(aim ? [] : toMutations({ effects: shape.then }, mctx)), ...payoffMutations);
      else muts.push(...otherwiseMutations);
      const line = paid
        ? `[Pay-gate] "${sourceCard.name}": ${labelFor(controller)} pays (${costLabel}).`
        : `[Pay-gate] "${sourceCard.name}": ${labelFor(controller)} declines (${costLabel}).`;
      const next = applyMutations(
        { ...updated, logHistory: [...updated.logHistory, line] },
        muts, controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }
  }

  // EDHREC cluster 61 — Combat Celebrant's exert: the attack trigger whose
  // cost is the exert. The human is asked as a may (the Tabletop's mayGate
  // answer applies the exert atom and the payoff together); the practice
  // seat exerts when another creature of its is attacking — the untap is the
  // payoff — and an already-exerted object never reached the stack.
  if (card.isTrigger && card.ability?.exertGate) {
    const original = card.originalCard || card;
    const live = findPermanent(state, original.instanceId);
    const effectText = card.ability.effectText || card.ability.raw || '';
    const popped = popStack(state);
    if (!live || live.card.phasedOut || (live.card.enteredAt ?? null) !== (original.enteredAt ?? null)) {
      return { handled: true, state: { ...popped, logHistory: [...popped.logHistory, `[Exert] "${original.name}" is no longer on the battlefield — nothing to exert.`] } };
    }
    const mayEffects = [{ kind: 'exertSelf', raw: 'exert it' }, ...(card.ability.effects || [])];
    // EDHREC cluster 253 — "it" in the payoff is the exerted creature, and a
    // target is the one the trigger announced.
    if (seatIsHuman(state, controller)) {
      return { handled: true, requests: [{ type: 'mayGate', sourceCardName: original.name, sourceCard: live.card,
        effectText: `Exert it: ${effectText}`, preMutations: [], mayEffects, subject: live.card, ...(item.targetCardId ? { targetId: item.targetCardId } : {}) }] };
    }
    const othersAttacking = (state[zoneKey(controller, 'Battlefield')] || [])
      .filter(c => c.instanceId !== original.instanceId && !c.phasedOut && c.attacking);
    // The practice seat's exert: Combat Celebrant's untap is worth it only
    // with another attacker to untap; a payoff of its own is taken; a bare
    // exert only for a "whenever you exert a creature" payoff it controls.
    const payoffs = card.ability.effects || [];
    const exertWatcher = (state[zoneKey(controller, 'Battlefield')] || []).some(c => !c.phasedOut &&
      compileAbilities(c).some(a => a.kind === 'triggered' && /^whenever you exert a creature$/i.test(a.trigger || '')));
    const declineWhy = payoffs.some(e => e.kind === 'untapAll') ? (othersAttacking.length === 0 ? 'no other creature is attacking' : null)
      : payoffs.length === 0 && !exertWatcher ? 'nothing pays it off' : null;
    if (declineWhy) {
      return { handled: true, state: { ...popped, logHistory: [...popped.logHistory, `[Exert] ${labelFor(controller)} doesn't exert "${original.name}" — ${declineWhy}.`] } };
    }
    const mctx = { controller, sourceCard: live.card, subject: live.card, targetId: item.targetCardId || null, state: popped };
    return { handled: true, state: applyMutations(
      { ...popped, logHistory: [...popped.logHistory, `[Exert] ${labelFor(controller)} exerts "${original.name}" — ${effectText}`] },
      toMutations({ effects: mayEffects }, mctx), controller, { ...ctx, resolvingCard: card }) };
  }

  // 0.7.3 S7 — the may-gate ("you may <effect>", no payment), the payGate's
  // free sibling, for stacked TRIGGERS. The funnel refuses optional atoms
  // inline, so every compiled may arrives here; the player gets a real
  // yes/no, and the AI judges the ACTUAL emitted board change rather than
  // the text — accept by default (the payoff is why the card is printed),
  // decline when the mutations land on its own side, which is exactly the
  // two measured violations (Vrondiss's self-damage; Frilled Mystic
  // countering the AI's own spell).
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    const original = card.originalCard;
    const subject0 = item.triggerContext.subject || null;
    const pseudoSubject = subject0
      ? { ...subject0, instanceId: '__may_gate_subject__' }
      : original;
    // Two subject framings, because the snapshot cannot serve both scopes:
    // a SELF trigger (Frilled Mystic's ETB) matches only when the subject IS
    // the original card, while an observer trigger's excludesSelf needs a
    // subject whose instanceId is never the listener's. Try the original
    // first, the pseudo second — no card in the corpus carries both shapes
    // on one event. The REAL subject sits between them: an attachment's
    // "enchanted creature deals damage … you may draw" (Curiosity) matches
    // only when the subject's instanceId is the one the Aura is attached to,
    // which neither framing above carries — measured in the four-seat
    // practice game, where the trigger stacked and then fell to the enactor.
    let mgAbility = null;
    for (const subj of [original, ...(subject0 ? [subject0] : []), pseudoSubject]) {
      const matched = matchTriggeredAbilities(original, item.triggerContext.eventType, {
        controller,
        // Stamped drawer/actor, same reason as the pay-gate rung above: an
        // opponent-scoped free may would otherwise never match here and the
        // enactor would decide it.
        subjectController: item.triggerContext.subjectController || controller,
        subject: subj, state,
        // EDHREC cluster 108 — the event's facts, as every other match site
        // spreads them: the counters-placed matcher reads the kind, the
        // amount and the putter (Terrasymbiosis).
        ...(item.triggerContext.payload || {})
      });
      mgAbility = matched.find(a => soleMayGateShape(a)) || null;
      if (mgAbility) break;
    }
    if (mgAbility) {
      const shape = soleMayGateShape(mgAbility);
      // EDHREC cluster 141 — every fact of the event, its amount first
      // ("draw that many cards": Cold-Eyed Selkie's damage, Terrasymbiosis's
      // counters; engine/eventAmount.js).
      // EDHREC cluster 144 — and the event's actor, for "that player" on a
      // trigger that is not combat's (Kederekt Parasite's drawer); a combat
      // event names its hit player in the payload, which the audience reads.
      const tc = item.triggerContext;
      // "Whenever a Sliver deals combat damage to a player, its controller may …" (Synapse Sliver, Edric, Spymaster of
      // Trest; Fecundity): that player gets it and is the one who decides (CR 608.2d).
      const theirs = liveSeats(state).includes(tc?.subjectController) && (shape.may.length > 0 && shape.may.every(e => e.who === 'subjectController' && !e.dealtPlayer) ||
        /^(?:its|that (?:creature|permanent)['’]s) controller may\b/i.test(mgAbility.effectText || ''));
      const decider = theirs ? tc.subjectController : controller;
      // "… have this creature deal 1 damage to that source's controller" (Flameblade Angel): who controls what dealt the damage.
      const ofSource = shape.may.some(e => /^that source['’]s controller$/i.test(e.target || ''));
      const actor = tc?.subjectController && (theirs || ofSource || !OTHER_PLAYER_EVENTS.has(tc.eventType) && tc.payload?.defender == null && tc.payload?.damaged == null)
        ? { subjectController: tc.subjectController } : {};
      const mctx = { controller, sourceCard: original, targetId: null, state,
        subject: subject0, ...eventFactsOf(item.triggerContext, mgAbility), ...actor };
      const preMutations = shape.pre.length > 0 ? toMutations({ effects: shape.pre }, mctx) : [];
      // EDHREC cluster 141 — the event's number is a draw amount like any other.
      if(shape.may.some(e=>e.kind==='draw'&&(Number.isFinite(e.amount)?!canChooseDraw(state,decider,e.amount):
        e.amount==='thatMany'&&Number.isFinite(mctx.eventAmount)&&!canChooseDraw(state,decider,mctx.eventAmount))))
        return {handled:true,state:applyMutations({...popStack(state),logHistory:[...state.logHistory,
          `[Draw limit] "${original.name}": the optional draw cannot be chosen.`]},preMutations,controller,{...ctx,resolvingCard:card})};
      // EDHREC cluster 482 — a may that is all "then if …" (Primal Amulet's
      // transform at four charge counters) is asked only when it is due: its
      // condition read after what comes before it, and not asked otherwise.
      if (shape.may.every(e => e.kind === 'conditional' && e.live)) {
        const preState = applyMutations(state, preMutations, controller, { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true });
        if (!shape.may.some(e => evaluateCondition(preState, e.condition, controller, findPermanent(preState, original.instanceId)?.card || original)))
          return { handled: true, state: applyMutations(popStack(state), preMutations, controller, { ...ctx, resolvingCard: card }) };
      }
      // EDHREC cluster 141 — the number an event-sized may reads, shown with it.
      const effectText = `${mgAbility.effectText || mgAbility.raw || ''}${readsEventAmount(mgAbility) && Number.isFinite(mctx.eventAmount) ? ` (that many: ${mctx.eventAmount})` : ''}${
        // EDHREC cluster 144 (review) — and who "that player" is, in a pod.
        actor.subjectController && /\bthat player\b/i.test(mgAbility.effectText || mgAbility.raw || '') ? ` (that player: ${labelFor(actor.subjectController)})` : ''}`;
      // 0.7.7 O3 — a may whose payoff is a graveyard recursion is served by
      // opening the existing picker, not by emitting: `toMutations` has never
      // had a case for `regrowth`/`reanimate` and returns [] for them, which
      // is why the may had to be marked rung-only. The atom rides the request
      // and the completion handler opens the pick — the 0.7.4 T2 rider shape.
      const pickerAtom = shape.may.find(e => MAY_GATE_PICKER_KINDS.includes(e.kind)) || null;

      if (seatIsHuman(state, decider)) {
        return {
          handled: true,
          requests: [{
            type: 'mayGate',
            sourceCardName: original.name,
            sourceCard: original,
            effectText,
            preMutations,
            mayEffects: shape.may,
            ...(mgAbility.onceDone ? { onceAbility: { id: mgAbility.id, onceDone: true } } : {}),
            ...(pickerAtom ? { pickerAtom } : {}),
            subject: subject0,
            // EDHREC cluster 108/141 — the event's facts, for "that many": the
            // prompt is component state, so the number rides the request
            // (cluster 144 — and the event's actor, for "that player").
            eventFacts: { ...eventFactsOf(item.triggerContext, mgAbility), ...actor }
          }]
        };
      }

      // The AI's half of the same payoff. Its pool must be read AFTER
      // `preMutations` land — Overlord's own mill four is what puts four new
      // legal choices in the graveyard, and a pool built from the pre-mill
      // state offers the wrong cards (CR: the mill resolves first).
      if (pickerAtom) {
        const popped = popStack(state);
        const milled = applyMutations(popped, preMutations, controller, { ...ctx, resolvingCard: card });
        const filter = pickerAtom.filter && pickerAtom.filter !== 'card' ? pickerAtom.filter : null;
        // EDHREC cluster 327 — the cap, "milled this way" (engine/millPicks.js).
        const pool = pickerPool(milled, controller, pickerAtom, original, milledIdsBetween(popped, milled, controller, [card.instanceId, original.instanceId]));
        if (pool.length === 0) {
          return { handled: true, state: { ...milled, logHistory: [...milled.logHistory,
            `[May] "${original.name}": ${labelFor(controller)} declines — nothing in its graveyard matches ${filter || 'the clause'}.`] } };
        }
        const best = [...pool].sort((a, b) => (b.cmc || 0) - (a.cmc || 0))[0];
        const toBattlefield = pickerAtom.kind === 'reanimate';
        return {
          handled: true,
          state: applyMutations(
            { ...milled, logHistory: [...milled.logHistory,
              `[May] "${original.name}": ${labelFor(controller)} takes it — returns "${best.name}" from its graveyard to its ${toBattlefield ? 'battlefield' : 'hand'}.`] },
            [pickerMove(best, pickerAtom, controller)],
            controller, { ...ctx, resolvingCard: card })
        };
      }

      // 0.7.7 H3 — the same two-step the player path takes: a "then if …" tail
      // is judged against the state its own siblings just made, not the state
      // the rung started in. `harmsSelf` reads the HEAD's mutations, which is
      // the right pool for it — a conditional payoff the AI cannot evaluate
      // yet is not what makes taking a may a blunder.
      const { head: mayHead, tail: mayTail } = splitAtCondition(shape.may);
      const muts = toMutations({ effects: mayHead }, mctx);
      const itemBelow = (state.stack || []).filter(si => si.instanceId !== item.instanceId).slice(-1)[0] || null;
      // Damage to its own creature is USUALLY the blunder (the measured
      // violation) — EXCEPT when the damaged creature's own text pays for
      // being dealt damage (Vrondiss's enrage feeds his Dragon Spirits;
      // declining would be the AI refusing its own commander's engine).
      // Wave-1 1E — "its own side" is the CONTROLLER's board and life, whichever
      // seat that is; a legacy capitalised life target still reads as its seat
      // ('AI' → 'ai', 'Player' → 'player'). Until the compiler lowercases its
      // self-targets (step 1B) a THIRD seat's own life loss still arrives as
      // 'AI' and is not read as self here — correct at N=2, healed at the
      // wave-1 merge, never by a second collapse in this file.
      const ownField = state[zoneKey(decider, 'Battlefield')] || [];
      const enragePays = (m) => m.type === 'DAMAGE_CREATURE' &&
        ownField.some(c => c.instanceId === m.cardId &&
          /when(?:ever)?\s.{0,40}(?:is\s)?dealt\s\S{0,10}\s?damage/i.test(c.rulesText || ''));
      const harmsSelf = muts.some(m =>
        (m.type === 'DAMAGE_CREATURE' && !enragePays(m) && ownField.some(c => c.instanceId === m.cardId)) ||
        (m.type === 'CHANGE_LIFE' && asSeat(m.target, null) === decider && (m.amount || 0) < 0) ||
        // EDHREC cluster 141 — a draw its library cannot pay decks it
        // (Starwinder's "that many" off a big hit).
        (m.type === 'DRAW_CARDS' && asSeat(m.controller, controller) === decider &&
          (m.amount || 0) > (state[zoneKey(decider, 'Library')] || []).length) ||
        // an untargeted counter counters the item below this trigger; with
        // nothing below, or the AI's own spell below, taking it is a blunder
        (m.type === 'COUNTER_STACK_ITEM' && !m.stackItemId && (!itemBelow || itemBelow.controller === controller)));
      // EDHREC cluster 300 — Mimic Vat: an imprint that trades the card held
      // for a cheaper one is declined.
      const dying = item.triggerContext?.subject;
      const swapsDown = mayHead.some(e => e.kind === 'imprintDyingCard') && !!dying &&
        cardsExiledBy(state, original).some(({ card: held }) => spellManaValue({ ...held, xValue: 0 }) > spellManaValue({ ...dying, xValue: 0 }));
      // EDHREC cluster 557 — Monk Gyatso airbends its own creature away from
      // an opponent's spell or ability only: never from its own.
      const ownAirbend = mayHead.some(e => e.castWindow?.airbend) && asSeat(item.triggerContext?.payload?.sourceSide, null) === controller;
      const declined = harmsSelf || swapsDown || ownAirbend;
      const popped = popStack(state);
      const line = declined
        ? `[May] "${original.name}": ${labelFor(decider)} declines — ${effectText}`
        : `[May] "${original.name}": ${labelFor(decider)} takes it — ${effectText}`;
      const next = applyMutations(
        { ...(declined ? onceNotDone(popped, original.instanceId, mgAbility) : popped), logHistory: [...popped.logHistory, line] },
        declined ? preMutations : [...preMutations, ...muts],
        controller, { ...ctx, resolvingCard: card });
      if (declined || mayTail.length === 0) return { handled: true, state: next };
      return {
        handled: true,
        state: applyMutations(next,
          toMutations({ effects: mayTail }, { ...mctx, state: next }),
          controller, { ...ctx, resolvingCard: card })
      };
    }
  }

  // 0.6.0 E8b — the keep-sacrifice choice (Archfiend of Depravity: "that
  // player chooses up to two creatures they control, then sacrifices the
  // rest"; Birth of the Imperium's chapter II: "each opponent sacrifices a
  // creature of their choice"). An AI audience keeps its biggest; the human
  // gets the picker. Sacrifices go through MOVE_CARD, so `dies` fires for
  // every casualty (architecture rule 2).
  //
  // Wave-4 4B (§9.4) — the audience is a LIST, and the seats in it answer in
  // APNAP order before anything is applied. The machinery, the policy and the
  // one-batch settle are above `KEEP_SACRIFICE_KEY`; this rung only works out
  // WHO is in the list. At two seats the list is one seat and every string,
  // request and mutation below is the two-player one, byte for byte.
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    // Which seat "that player" is. On an "each opponent's upkeep/end step"
    // cross-pass item (events.js:1717) it is the STEP OWNER, stamped as
    // `subjectController`; the same stamp on a self-ETB or a Saga chapter
    // names the controller, which is not a step owner at all, and there the
    // sole opponent is the only reading a two-seat printing ever had.
    const stamped = asSeat(item.triggerContext.subjectController, null);
    const opponents = opponentsOf(state, controller);
    // After "deals combat damage to a player" it is the player who was dealt
    // the damage (Demon of Loathing), any seat of the table.
    const hit = item.triggerContext.eventType === 'combatDamageToPlayer' ? asSeat(item.triggerContext.payload?.defender, null) : null;
    const stepOwner = hit || ((stamped && stamped !== controller) ? stamped : (opponents[0] || null));
    const abilities = card.ability ? [card.ability] : matchTriggeredAbilities(card.originalCard, item.triggerContext.eventType, {
      controller, subjectController:item.triggerContext.subjectController,
      subject:item.triggerContext.subject || card.originalCard, state, ...item.triggerContext.payload
    });
    // EDHREC cluster 475 — or its own sacrifice, then a draw (Thalia and The Gitrog Monster).
    const thenDraw = abilities.map(a => ownSacrificeThenDrawShape(a)).find(Boolean) || null;
    const thenReturn = abilities.map(edictThenReturnShape).find(Boolean) || null;
    const ksAbility = abilities.find(a => soleKeepSacrifice(a)) || (thenDraw ? { ...abilities.find(a => ownSacrificeThenDrawShape(a)), effects: [thenDraw.ks] } : null) ||
      (thenReturn ? { ...thenReturn.back, effects: [thenReturn.ks] } : null);
    if (ksAbility) {
      // CR 608.2b — its one target has left the graveyard: nobody sacrifices.
      if (thenReturn && item.targetCardId && !graveyardReturnMove(state, item, thenReturn.back).length) return declineWith(`[Fizzle] "${card.name}" has no legal target.`);
      // EDHREC cluster 153 — "sacrifice that many permanents" (Phyrexian
      // Negator): the number the event carried (the damage it was dealt).
      const printedKs = soleKeepSacrifice(ksAbility);
      // EDHREC cluster 351 — "X creatures" on an entry: the X it was cast with (Meathook Massacre II).
      const ks = printedKs.sacrificeFrom === 'eventAmount'
        ? { ...printedKs, sacrifice: Math.max(0, eventAmountOf(item.triggerContext.eventType, item.triggerContext.payload, ksAbility) || 0) }
        : printedKs.sacrificeFrom === 'entryX'
          ? { ...printedKs, sacrifice: Math.max(0, Number(card.originalCard?.entryX ?? item.triggerContext.subject?.entryX) || 0) }
          : printedKs;
      // 0.6.7 M2 — the shared pool answer, and the filter is not always
      // `creature`: Earth-Cult Elemental says `permanent`.
      const shape = { ...ks, filter: ks.filter || 'creature', ...(ks.another && card.originalCard?.instanceId ? { exceptId: card.originalCard.instanceId } : {}),
        ...(thenDraw && !abilities.some(a => soleKeepSacrifice(a)) ? { after: toMutations({ effects: thenDraw.post }, { controller, sourceCard: card.originalCard, state }) } : {}),
        ...(thenReturn && !abilities.some(a => soleKeepSacrifice(a)) ? { after: graveyardReturnMove(state, item, thenReturn.back) } : {}),
        // EDHREC cluster 480 — whose life the sacrificed power is.
        ...(ks.gainGreatestPower ? { controller } : {}) };
      const sourceCardName = card.originalCard.name;
      // The PRINTED SUBJECT decides who answers — see the note above
      // `KEEP_SACRIFICE_KEY` for why it is read here and not off the atom's
      // audience tag or off `subjectController`.
      const printed = String(ks.raw || ksAbility.effectText || '').trim().toLowerCase();
      // "each PLAYER sacrifices a permanent of their choice" (Earth-Cult
      // Elemental's 1—9 row) takes the controller's own side too — CR "each
      // player". Nothing in the corpus reaches this arm today: abilities.js
      // refuses that printing on purpose (the comment on its `keepSacrifice`
      // template says why), and the one card that prints it prints it in a
      // dice row, which refuses as well. The arm is one expression and it is
      // the difference between "every seat" and "the step owner" the day the
      // parser learns the printing — 3D's `who`/`scope` pair is read first for
      // the same reason, so a tagged atom needs no edit here.
      // EDHREC cluster 155 — a targeted edict's player is the trigger's target.
      // EDHREC cluster 430 — the damage source's controller (Phyrexian
      // Obliterator): a damage event's subject is the source, its controller
      // the event's; a received-damage event names the source's side.
      const sourceSeat = asSeat(item.triggerContext.payload?.sourceSide, null) ||
        (item.triggerContext.eventType === 'damageDealt' ? asSeat(item.triggerContext.subjectController, null) : null);
      const printedAudience = ks.audience === 'damageSourceController' ? (sourceSeat && liveSeats(state).includes(sourceSeat) ? [sourceSeat] : [])
        : ks.targetPlayer ? (asSeat(item.targetCardId, null) ? [asSeat(item.targetCardId, null)] : [])
        : ks.scope==='own' ? [controller] : (ks.who === 'each' || ks.scope === 'all' || /^each player\b/.test(printed))
        ? apnapOrder(state)
        // "each OPPONENT sacrifices …" — every live opponent answers.
        : (ks.scope === 'each' || /^each (?:opponent|other player)\b/.test(printed))
          ? opponents
          // "that player" (Archfiend, Sheoldred — R1: a step-owner trigger is
          // ONE trigger per opponent's step with ONE audience, never a walk)
          // and "target opponent" (whose chooser is §9.3's `choosePlayer`,
          // not this rung's; at more than two seats it takes the first
          // opponent in turn order and the limit is recorded in the report).
          // EDHREC cluster 351 — on "each player's" step that player may be its
          // controller (Braids, Cabal Minion's own upkeep).
          : /^at the beginning of each player['’]s\b/i.test(ksAbility.trigger || '') && stamped ? [stamped]
            : (stepOwner ? [stepOwner] : []);
      // Fix round 1, P3 — the same DEPARTURE filter `askEachSeat` applies,
      // applied here too, so the empty-audience guard below sees what the walk
      // would see. `stepOwner` comes off a `subjectController` stamp, which
      // can name a seat that has since left the game (`opponentsOf` and
      // `apnapOrder` already drop them; the `[stepOwner]` arm did not), and
      // the walk then dropped it, settled a batch of nothing and wrote
      // `[Trigger] "Archfiend of Depravity": ` — a line that ends at the
      // colon. The purpose-built line exists for exactly that case and is now
      // the one that runs. ORDER is deliberately left alone: R4 says the
      // caller's order is never trusted, and `askEachSeat` still sorts what it
      // is handed (the pin above hands it turn order and gets APNAP back).
      //
      // Fix round 3 — this filter and `apnapSort`'s are NOT the same set, and
      // the difference is deliberate rather than overlooked. `isEliminated`
      // reads `seatOf`, which falls back to a default record for an id it has
      // never heard of, so a stamp naming a seat that is not at this table
      // passes here and is dropped inside the walk, which then settles an
      // empty batch — the surface `keepSacrificeSettle`'s guard stands over,
      // pinned at two and four seats in `seats-multi-audience.test.js`.
      // Narrowing it to `apnapOrder` membership would write the same line from
      // the arm below instead; it is left alone because events.js stamps
      // `event.controller`, so no shipped path produces such an id, and
      // because the guard is the one that must hold for the RESUMER too.
      // The walk itself is shared with the spell and loyalty arms below; the
      // departure filter here is the same one `askEachSeat` applies (fix
      // round 1, P3 — see the note on NO_SACRIFICER_LINE).
      return walkKeepSacrifice({
        state, card, controller, ctx, shape, sourceCardName, popStack, label: 'Ability/Trigger', emptyLabel: 'Trigger',
        audiences: printedAudience.filter(s => isSeatId(s) && !isEliminated(state, s))
      });
    }
  }

  // EDHREC — the same shape as a SPELL (Blasphemous Edict: "Each player
  // sacrifices thirteen creatures of their choice") or an activated/loyalty
  // ability (Liliana, Dreadhorde General's −4: "Each player sacrifices two
  // creatures of their choice"). The printed subject decides the audience
  // exactly as above; the "that player" and "target opponent" printings stay
  // with the trigger arm, which has a step owner to read.
  {
    let ksAbility = null;
    let edictState = state;
    if (!card.isAbility && !card.isTrigger) {
      const spells = compiledSpellEffects(card);
      if (spells.length === 1 && soleKeepSacrifice(spells[0])) ksAbility = spells[0];
      // EDHREC cluster 238 — the edict the cast's stamp chose (Extract a Confession).
      else if (spells.length === 1 && castBranchEdict(spells[0], card)) ksAbility = { ...spells[0], effects: [castBranchEdict(spells[0], card)] };
      // EDHREC cluster 155 — Crackling Doom: the damage every opponent takes
      // first (state-based actions wait for the resolution to end), then the edict.
      const preEdict = spells.length === 1 && !ksAbility ? edictAfterEffectsShape(spells[0]) : null;
      if (preEdict) {
        ksAbility = { ...spells[0], effects: [preEdict.edict] };
        edictState = applyMutations(state, toMutations({ effects: preEdict.pre }, { controller, sourceCard: card, state }), controller,
          { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true });
      }
    } else if (card.isAbility && card.ability && soleKeepSacrifice(card.ability)) {
      ksAbility = card.ability;
    }
    // EDHREC cluster 136 — Kefka: the edict walks, the transform rides it,
    // built from the activation's snapshot (a Kefka blinked in response is a
    // new object and does not transform).
    let after = [];
    const rider = !ksAbility && card.isAbility ? keepSacrificeRiderShape(card.ability) : null;
    if (rider) {
      ksAbility = { ...card.ability, effects: [rider.edict] };
      after = toMutations({ effects: rider.after }, { controller, sourceCard: card.originalCard || card, state });
    }
    // EDHREC cluster 461 — Liliana's Triumph: the edict, then the discard.
    const thenDiscard = !ksAbility && !card.isAbility && !card.isTrigger && compiledSpellEffects(card).length === 1 ? edictThenDiscardShape(compiledSpellEffects(card)[0]) : null;
    if (thenDiscard) {
      ksAbility = { ...compiledSpellEffects(card)[0], effects: [thenDiscard.edict] };
      after = toMutations({ effects: thenDiscard.post }, { controller, sourceCard: card, state });
    }
    // EDHREC cluster 515 — Cornered by Black Mages: the target opponent's
    // sacrifice, then its caster's Wizard, made with or without a casualty.
    // An illegal target has already countered the whole spell (CR 608.2b).
    const thenToken = !ksAbility && !card.isAbility && !card.isTrigger && compiledSpellEffects(card).length === 1 ? edictThenTokenShape(compiledSpellEffects(card)[0]) : null;
    if (thenToken) {
      ksAbility = { ...compiledSpellEffects(card)[0], effects: [thenToken.edict] };
      after = toMutations({ effects: thenToken.post }, { controller, sourceCard: card, state });
    }
    const walked = ksAbility ? keepSacrificeSpellArm({ state: edictState, card, controller, ctx, popStack, ksAbility, after, item, begun: edictState !== state }) : null;
    if (walked) return walked;
  }

  // EDHREC cluster 112 — the tempting offer (Tempt with Discovery): its own
  // rung (engine/temptingOffer.js) before the generic spell path.
  if (!card.isAbility && !card.isTrigger) {
    const offer = soleTemptingOffer(compiledSpellEffects(card));
    if (offer) return resolveTemptingOffer({ state, item, card, controller, ctx, popStack, shape: offer });
  }

  // EDHREC cluster 268 — Liliana of the Dark Realms' −3: "+X/+X or -X/-X".
  // The human picks the sign (a chooseOne, as the protection colour is
  // asked); an engine seat grows its own creature and shrinks anyone else's.
  if (card.isAbility && card.ability?.effects?.length === 1 && card.ability.effects[0].kind === 'pumpOrShrinkX') {
    const atom = card.ability.effects[0], source = card.originalCard || card;
    const found = item.targetCardId ? findPermanent(state, item.targetCardId) : null;
    if (!found || found.card.phasedOut) return declineWith(`[Fizzle] "${source.name}": its target is gone.`);
    const sized = sign => toMutations({ effects: [{ kind: 'pumpX', target: atom.target, sign, xFrom: atom.xFrom }] }, { controller, sourceCard: source, targetId: found.card.instanceId, state });
    const x = Math.abs(Number(sized(1)[0]?.tempPower) || 0);
    if (seatIsHuman(state, controller)) return { handled: true, requests: [{ type: 'chooseOne', who: 'player', sourceCardName: source.name,
      labels: [`+${x}/+${x}`, `-${x}/-${x}`], min: 1, max: 1, optionMutations: [sized(1), sized(-1)] }] };
    const grow = found.seat === controller;
    return { handled: true, state: applyMutations({ ...popStack(state), logHistory: [...state.logHistory,
      `${labelFor(controller)} chooses ${grow ? `+${x}/+${x}` : `-${x}/-${x}`} for "${found.card.name}".`] }, sized(grow ? 1 : -1), controller, { ...ctx, resolvingCard: card }) };
  }
  // EDHREC cluster 266 — Mishra's Bauble: the activator's look at the top of
  // a player's library, then its delayed draw (engine/peekTop.js).
  if (card.isAbility && peekTopShape(card.ability)) {
    const next = resolvePeekTop(state, item, ctx, { seatIsHuman });
    return next ? { handled: true, state: next } : declineWith(`[Fizzle] "${card.originalCard?.name || card.name}": its player is no longer a legal target.`);
  }
  // EDHREC — the change-the-target SPELL (Bolt Bend, Redirect Lightning,
  // Imp's Mischief, Deflecting Swat): its own rung, before the generic spell
  // path, which would emit nothing for a rung-only atom.
  // EDHREC cluster 311 — an activated counter-unless-pay (Malevolent Hermit,
  // Vodalian Hexcatcher, Frontline Medic): the same rung as the spells'.
  if (card.isAbility && card.ability?.effects?.length === 1 && card.ability.effects[0].kind === 'counterUnlessPay')
    return resolveCounterUnlessPay({ state, item, card, controller, ctx, popStack, tax: card.ability.effects[0] });
  if (!card.isAbility && !card.isTrigger) {
    const shape = changeTargetForItem(item);
    if (shape) return resolveChangeTarget({ state, item, card, controller, ctx, popStack, shape });
    // EDHREC — the counter-unless-pay tax (Spell Pierce, Flusterstorm, Mana
    // Leak): the target's controller decides, through its own rung.
    const tax = soleCounterUnlessPay(compiledSpellEffects(card));
    if (tax) return resolveCounterUnlessPay({ state, item, card, controller, ctx, popStack, tax });
    // EDHREC cluster 265 — Tibalt's Trickery (engine/trickery.js): the
    // counter, 1–3 cards milled at random, then the countered spell's
    // controller's free-cast window over the first nonland card with another
    // name; the Trickery waits on the stack until that window closes.
    if (soleTrickery(compiledSpellEffects(card))) {
      const target = (state.stack || []).find(i => i.instanceId === item.targetCardId && i.instanceId !== item.instanceId);
      if (!target) return declineWith(`[Fizzle] "${card.name}" — its target is no longer on the stack.`);
      const victim = target.controller, spellName = target.card?.name || '';
      const countered = applyMutations(state, toMutations({ effects: [{ kind: 'counterSpell', filter: { any: true }, filterText: 'spell' }] },
        { controller, sourceCard: card, targetId: target.instanceId, state }), controller, { ...ctx, resolvingCard: null });
      const amount = trickeryAmount();
      const milled = applyMutations({ ...countered, logHistory: [...countered.logHistory, `[Trickery] "${card.name}": ${amount} is chosen at random.`] },
        [{ type: 'MILL', controller: victim, amount }], controller, { ...ctx, resolvingCard: null });
      const next = beginTrickery(milled, item, victim, spellName);
      return { handled: true, state: next.pendingResolutionCast && !seatIsHuman(next, victim) ? resolveAutomaticCastChoice(next, ctx) : next };
    }
    // EDHREC cluster 265 — Beseech the Mirror (engine/beseech.js): the human
    // picks with the spell on the stack; an engine seat picks by policy.
    const beseech = soleBeseech(compiledSpellEffects(card));
    if (beseech) {
      if (seatIsHuman(state, controller)) return { handled: true, state: { ...state, pendingResolutionChoice: beseechRequest(state, item) } };
      const pick = beseechPolicyPick(state[zoneKey(controller, 'Library')], !!card.bargained, beseech.mvMax);
      const next = finishBeseech(state, item, pick?.instanceId || null, ctx);
      return { handled: true, state: next.pendingResolutionCast ? resolveAutomaticCastChoice(next, ctx) : next };
    }
    // EDHREC cluster 268 — Time Wipe (engine/timeWipe.js): the creature to
    // keep is chosen with the spell on the stack, then the wipe.
    if (soleTimeWipe(compiledSpellEffects(card))) {
      const request = timeWipeRequest(state, item);
      if (seatIsHuman(state, controller) && request.cards.length) return { handled: true, state: { ...state, pendingResolutionChoice: request } };
      return { handled: true, state: finishTimeWipe(state, item, timeWipeKeeper(state, controller)?.instanceId || null, ctx) };
    }
  }

  // EDHREC cluster 146 — "add one mana of any color. Then …" (Nissa's second
  // landfall): the colour asked of the human (the chooseOne channel, as Lotus
  // Cobra's below) or chosen by policy, and the rest applied with it.
  if (card.isTrigger && card.ability && leadingAnyColorMana(card.ability)) {
    const { amount, rest } = leadingAnyColorMana(card.ability);
    const original = card.originalCard || card;
    const restMutations = toMutations({ effects: rest }, { controller, sourceCard: original, targetId: null, state,
      subject: item.triggerContext?.subject || null, subjectController: item.triggerContext?.subjectController || null });
    if (restMutations.length) {
      const COLOR_NAMES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
      const withColor = sym => [{ type: 'ADD_MANA', controller, mana: { [sym]: amount } }, ...restMutations];
      if (seatIsHuman(state, controller)) return { handled: true, requests: [{ type: 'chooseOne', who: 'player', sourceCardName: original.name,
        labels: Object.entries(COLOR_NAMES).map(([sym, name]) => `Add ${amount}×{${sym}} (${name})`), min: 1, max: 1,
        optionMutations: Object.keys(COLOR_NAMES).map(withColor) }] };
      const pick = preferredManaColor(state, controller), popped = popStack(state);
      return { handled: true, state: applyMutations({ ...popped, logHistory: [...popped.logHistory,
        `[Trigger] "${original.name}": ${labelFor(controller)} adds ${amount}×{${pick}}; ${card.ability.effectText || ''}`.trim()] }, withColor(pick), controller, { ...ctx, resolvingCard: card }) };
    }
  }

  // 0.6.0 E7b — trigger effects aimed at ANY target or a target PLAYER
  // (Terror of the Peaks, Flayer of the Hatebound, Bloodgift Demon). The
  // choice rides the Z5 chooseOne channel — labels plus per-option
  // mutations — so no new UI exists to drift. The AI answers by policy:
  // damage goes to the opponent's face, a draw-and-lose targets itself.
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    const original = card.originalCard;
    const subj = item.triggerContext.subject || null;
    const pseudo = subj ? { ...subj, instanceId: subj.instanceId || '__e7b_subject__' } : original;
    // Deck D — the event's payload rides the re-match too: Flayer's "enters
    // from your graveyard" reads the origin the etb event stamped.
    const e7bAbilities = card.ability?.reflexive ? [card.ability] : matchTriggeredAbilities(original, item.triggerContext.eventType, {
      controller, subjectController: item.triggerContext.subjectController || controller, subject: pseudo, state,
      ...(item.triggerContext.payload || {})
    });
    const e7bPick = e7bAbilities
      // EDHREC — a first atom followed only by amass riders (Orcish
      // Bowmasters) is still the one-question shape; soleAnyTargetDamage
      // says so and carries the riders.
      .map(a => ({ a, atom: (a.effects || []).length === 1 ? a.effects[0] : (soleAnyTargetDamage(a) ? a.effects[0] : null) }))
      .find(x => x.atom &&
        (x.atom.kind === 'damageSubjectPower' || x.atom.kind === 'targetPlayerDrawLose' ||
          // 0.6.4 J3 — flat "any target" damage: Outpost Siege, Sanguinary Priest.
          (x.atom.kind === 'damage' && (soleAnyTargetDamage(x.a) || offeredWalkerDamage(x.a))) ||
          // 0.6.8 N2 — "add one mana of any color" (Lotus Cobra's landfall).
          (x.atom.kind === 'mana' && soleAnyColorMana(x.a))) &&
        // The SAME served-shape answer the report uses — a zone-qualified
        // mis-firing trigger (Flayer) must not be executed with confidence.
        decisionServedTrigger(x.a));
    if (e7bPick) {
      const { atom } = e7bPick;

      // 0.6.8 N2 — "add one mana of any color". The COLOUR is the decision, and
      // it rides the chooseOne channel so the step funnel holds until it is
      // answered: a mana trigger the game walks over adds nothing, which is
      // precisely what a player reported as "the AI wastes its Lotus Cobra".
      const anyColor = atom.kind === 'mana' ? soleAnyColorMana(e7bPick.a) : null;
      if (anyColor) {
        const COLOR_NAMES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
        const n = anyColor.amount;
        const options = Object.entries(COLOR_NAMES).map(([sym, name]) => ({
          label: `Add ${n}×{${sym}} (${name})`,
          muts: [{ type: 'ADD_MANA', controller, mana: { [sym]: n } }]
        }));
        if (seatIsHuman(state, controller)) {
          return {
            handled: true,
            requests: [{
              type: 'chooseOne', who: 'player', sourceCardName: original.name,
              labels: options.map(o => o.label), min: 1, max: 1,
              optionMutations: options.map(o => o.muts)
            }]
          };
        }
        // The AI takes the colour its own cards want most — reproducible, and
        // the same policy shape `defaultAsEntersAnswer` uses.
        const pick = preferredManaColor(state, controller);
        const popped = popStack(state);
        const next = applyMutations(
          { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${original.name}": ${labelFor(controller)} adds ${n}×{${pick}}.`] },
          [{ type: 'ADD_MANA', controller, mana: { [pick]: n } }],
          controller, { ...ctx, resolvingCard: card });
        return { handled: true, state: next };
      }

      // 0.6.4 J3 — flat "any target" damage on a trigger. The source is the
      // card itself ("this enchantment deals 1 damage"), unlike the
      // subject-power shape below.
      const flatAny = atom.kind === 'damage' ? soleAnyTargetDamage(e7bPick.a) || offeredWalkerDamage(e7bPick.a) : null;
      if (flatAny) {
        // EDHREC cluster 141 — the event's number reads off the item.
        const anyAmount = anyTargetDamageAmount(flatAny, state, controller, item);
        if (!(anyAmount > 0)) {
          // A counted X of zero is a real answer, not a refusal: the trigger
          // resolved and dealt nothing. Same arm damageSubjectPower uses.
          const popped = popStack(state);
          const next = applyMutations(
            { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${original.name}": no damage to deal.`] },
            [], controller, { ...ctx, resolvingCard: card });
          return { handled: true, state: next };
        }
        // EDHREC — the amass riders follow whichever target is chosen.
        const riderMuts = flatAny.riders?.length
          ? toMutations({ effects: flatAny.riders }, { controller, sourceCard: original, state }) : [];
        // EDHREC cluster 141 — "it" (Wrathful Red Dragon's damaged Dragon)
        // deals it, live or as it last existed; the trigger's source aims it.
        const dealerFound = flatAny.sourceIsSubject && item.triggerContext.subject?.instanceId ? findPermanent(state, item.triggerContext.subject.instanceId) : null;
        const dealerLive = dealerFound && (item.triggerContext.subject.enteredAt === undefined ||
          (dealerFound.card.enteredAt ?? null) === (item.triggerContext.subject.enteredAt ?? null)) ? dealerFound : null;
        const dealer = flatAny.sourceIsSubject ? (dealerLive?.card || item.triggerContext.subjectLastKnown || item.triggerContext.subject || original) : original;
        const options = anyTargetDamageOptions(state, {
          source: dealer, targetingSource: original, sourceSide: dealerLive?.seat || (flatAny.sourceIsSubject ? item.triggerContext.subjectController : null) || controller,
          controller, amount: anyAmount, excludeType: flatAny.excludeType || null, opponentsOnly: !!flatAny.opponentsOnly,
          playersAndWalkers: !!flatAny.playersAndWalkers, opponentFaces: !!flatAny.opponentFaces
        }).map(o => riderMuts.length ? { ...o, muts: [...o.muts, ...riderMuts] } : o);
        // EDHREC cluster 144 — "you may have this land deal 3 damage to any
        // target" (Valakut): a may offers the human a way out, and the
        // practice seat declines rather than hit itself.
        const declinable = !!(atom.optional || flatAny.optional);
        if (seatIsHuman(state, controller)) {
          return {
            handled: true,
            requests: [{
              type: 'chooseOne', who: 'player', sourceCardName: original.name,
              labels: [...options.map(o => o.label), ...(declinable ? ['Deal no damage'] : [])], min: 1, max: 1,
              optionMutations: [...options.map(o => o.muts), ...(declinable ? [[]] : [])]
            }]
          };
        }
        const popped = popStack(state);
        const aiPick = aiAnyTargetPick(options, state, controller);
        const flatPick = declinable && (aiPick?.face === 'self' || aiPick?.own) ? null : aiPick;
        const next = applyMutations(
          { ...popped, logHistory: [...popped.logHistory, flatPick
            ? `[Trigger] "${original.name}": ${labelFor(controller)} deals ${anyAmount} to ${flatPick.who}.`
            : aiPick ? `[May] "${original.name}": ${labelFor(controller)} declines — the only targets are its own.`
            : `[Trigger] "${original.name}": no legal target — no damage is dealt.`] },
          flatPick?.muts || [], controller, { ...ctx, resolvingCard: card });
        return { handled: true, state: next };
      }

      if (atom.kind === 'damageSubjectPower') {
        // EDHREC cluster 489 — Pain for All: the creature the Aura enchants as
        // it resolves deals it (none, once the Aura or its creature is gone).
        const aura = atom.sourceEnchanted ? findPermanent(state, original.instanceId)?.card : null;
        const host = aura?.attachedTo ? findPermanent(state, aura.attachedTo)?.card : null;
        const liveSubject = atom.sourceEnchanted ? host : findPermanent(state, subj?.instanceId)?.card;
        const amount = liveSubject ? effectiveStats(state, liveSubject).power
          : atom.sourceEnchanted ? 0 : item.triggerContext.payload?.subjectPower ?? subj?.lastKnownPower ?? parseInt(subj?.power, 10);
        if (!Number.isFinite(amount) || amount <= 0) {
          const popped = popStack(state);
          const next = applyMutations(
            { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${original.name}": no damage to deal.`] },
            [], controller, { ...ctx, resolvingCard: card });
          return { handled: true, state: next };
        }
        // The ability's source chooses the target; the printed subject tells
        // us which permanent deals damage. Terror names itself, Fiendlash
        // names its equipped creature, and both read the subject's power.
        const damageSource = atom.sourceSelf ? findPermanent(state, original.instanceId)?.card || original
          : liveSubject || subj || original;
        const options = anyTargetDamageOptions(state, {
          source: damageSource, controller, amount, targetingSource: original,
          sourceSide: seatOfPermanent(state, damageSource.instanceId) ||
            (atom.sourceSelf ? controller : item.triggerContext.subjectController || controller),
          playersAndWalkers: !!atom.playersAndWalkers,
          ...(atom.otherTarget ? { excludeId: damageSource.instanceId } : {})
        });
        if (seatIsHuman(state, controller)) {
          return {
            handled: true,
            requests: [{
              type: 'chooseOne', who: 'player', sourceCardName: original.name,
              labels: options.map(o => o.label), min: 1, max: 1,
              optionMutations: options.map(o => o.muts)
            }]
          };
        }
        const popped = popStack(state);
        const powerPick = aiAnyTargetPick(options, state, controller);
        const next = applyMutations(
          { ...popped, logHistory: [...popped.logHistory, powerPick
            ? `[Trigger] "${original.name}": ${labelFor(controller)} deals ${amount} to ${powerPick.who}.`
            : `[Trigger] "${original.name}": no legal target — no damage is dealt.`] },
          powerPick?.muts || [], controller, { ...ctx, resolvingCard: card });
        return { handled: true, state: next };
      }

      // targetPlayerDrawLose — Bloodgift Demon.
      const drawLoseFor = (side) => [
        { type: 'DRAW_CARDS', controller: side, amount: atom.draw },
        { type: 'CHANGE_LIFE', target: side, amount: -atom.lose }
      ];
      // 0.8.4 S18 — a protected player is not a legal target (CR 702.16h).
      // 3E — "target player" is ONE chooser and ONE answer over every LIVE
      // seat, the controller first (the seat order the two-seat menu had for
      // the human; the AI arm reads only "itself, else another").
      const pod = inPod(state, controller);
      const legal = [controller, ...opponentsOf(state, controller)].filter(side => legalPlayerTargets(state, controller, original).includes(side));
      if (legal.length === 0) {
        const popped = popStack(state);
        const next = applyMutations(
          { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${original.name}": no legal target — ${pod ? 'every player has' : 'both players have'} protection from everything.`] },
          [], controller, { ...ctx, resolvingCard: card });
        return { handled: true, state: next };
      }
      if (seatIsHuman(state, controller)) {
        return {
          handled: true,
          requests: [{
            type: 'chooseOne', who: 'player', sourceCardName: original.name,
            labels: legal.map(side => side === controller
              ? `You draw ${atom.draw} and lose ${atom.lose} life`
              : `${pod ? faceLabel(state, side) : 'The AI'} draws ${atom.draw} and loses ${atom.lose} life`),
            min: 1, max: 1,
            optionMutations: legal.map(side => drawLoseFor(side))
          }]
        };
      }
      // Itself when it may; else the opponent the `drain` policy names (the
      // one other legal seat at two players).
      const others = legal.filter(side => side !== controller);
      const aiPick = legal.includes(controller) ? controller
        : (others.length === 1 ? others[0] : chooseOpponent(state, controller, { purpose: 'drain', candidates: others }));
      const popped = popStack(state);
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, aiPick === controller
          ? `[Trigger] "${original.name}": ${labelFor(controller)} targets itself.`
          : `[Trigger] "${original.name}": ${labelFor(controller)} has protection from everything and targets ${theSeat(aiPick)}.`] },
        drawLoseFor(aiPick), controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }
  }

  // 0.7.19 — Alibou's damage-and-scry: "deals X damage to any target and you
  // scry X, where X is the number of tapped artifacts you control". One X,
  // two halves, so the scry is appended to EVERY damage option (and to the AI
  // answer) — the choice cannot resolve the damage and drop the scry. X is
  // counted at resolution against the controller's board, the J3b rule; X=0
  // is a deliberate nothing and says so. The AI takes the face, the E7b
  // policy.
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    const original = card.originalCard;
    const dsAbilities = matchTriggeredAbilities(original, item.triggerContext.eventType, {
      controller, subjectController: item.triggerContext.subjectController || controller,
      subject: original, state
    });
    const dsAbility = dsAbilities.find(a => soleDamageScryX(a) && decisionServedTrigger(a));
    if (dsAbility) {
      const shape = soleDamageScryX(dsAbility);
      const ctlField = state[zoneKey(controller, 'Battlefield')];
      const x = countXPermanents(shape.xCount, ctlField || []);
      if (!(x > 0)) {
        const popped = popStack(state);
        const next = applyMutations(
          { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${original.name}": X=0 — no damage, no scry.`] },
          [], controller, { ...ctx, resolvingCard: card });
        return { handled: true, state: next };
      }
      const scryMut = { type: 'LOOK_TOP', mode: 'scry', controller, amount: x, sourceName: original.name };
      const options = anyTargetDamageOptions(state, { source: original, controller, amount: x })
        .map(o => ({ ...o, label: `${o.label} and scry ${x}`, muts: [...o.muts, scryMut] }));
      if (seatIsHuman(state, controller)) {
        return {
          handled: true,
          requests: [{
            type: 'chooseOne', who: 'player', sourceCardName: original.name,
            labels: options.map(o => o.label), min: 1, max: 1,
            optionMutations: options.map(o => o.muts)
          }]
        };
      }
      const popped = popStack(state);
      const scryPick = aiAnyTargetPick(options, state, controller);
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, scryPick
          ? `[Trigger] "${original.name}": ${labelFor(controller)} deals ${x} to ${scryPick.who} and scries ${x}.`
          : `[Trigger] "${original.name}": no legal target — no damage; ${labelFor(controller)} scries ${x}.`] },
        scryPick?.muts || [scryMut], controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }
  }

  // 0.6.0 E8c — Oildeep Gearhulk's peek-and-pick: the controller looks at
  // the opponent's hand and may choose a card; the chosen card's owner
  // discards it, then draws. "Target player" degenerates to the opponent in
  // heads-up — the only pick worth offering. The player's choice rides game
  // state (pendingCardPick) so the step funnel holds and an autosave
  // resumes it; the AI takes the highest-mana-value card by policy.
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    const original = card.originalCard;
    const hpAbilities = matchTriggeredAbilities(original, item.triggerContext.eventType, {
      controller, subjectController: controller, subject: original, state
    });
    const hpAbility = hpAbilities.find(a => soleHandPeekPick(a) && decisionServedTrigger(a));
    if (hpAbility) {
      const shape = soleHandPeekPick(hpAbility);
      // 3E — "target player": the controller's choice among every live
      // opponent (`handPeek`: the fullest hand for an AI; the human is asked).
      const peek = chosenSeatFor(state, item, controller, {
        // "Target player" is a person's own hand too (CR 115.1): a discard and a draw.
        purpose: 'handPeek', among: seatIsHuman(state, controller) ? liveSeats(state) : opponentsOf(state, controller), sourceCardName: original.name,
        prompt: `"${original.name}" — choose a player whose hand to look at`
      });
      if (peek.state) return { handled: true, state: peek.state };
      if (peek.refused) return declineWith(`[Trigger] "${original.name}": ${peek.refused} — nothing to choose.`);
      const opponent = peek.seat;
      const pod = inPod(state, controller);
      const oppHand = state[zoneKey(opponent, 'Hand')] || [];
      if (oppHand.length === 0) {
        const popped = popStack(state);
        const next = applyMutations(
          { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${original.name}": ${possessive(opponent)} hand is empty — nothing to choose.`] },
          [], controller, { ...ctx, resolvingCard: card });
        return { handled: true, state: next };
      }
      if (seatIsHuman(state, controller)) {
        return {
          handled: true,
          requests: [{
            type: 'cardPick',
            zone: zoneKey(opponent, 'Hand'),
            count: 1, min: 0,
            action: 'discardThenDraw', draw: shape.draw,
            sourceCardName: original.name,
            ...(pod ? { label: `look at ${labelFor(opponent)}'s hand and choose a card — its owner discards it` } : {})
          }]
        };
      }
      const pick = [...oppHand].sort((a, b) => (b.cmc || 0) - (a.cmc || 0))[0];
      const muts = [
        { type: 'MOVE_CARD', cardId: pick.instanceId, to: 'graveyard' },
        ...(shape.draw > 0 ? [{ type: 'DRAW_CARDS', controller: opponent, amount: shape.draw }] : [])
      ];
      const drawWord = shape.draw === 1 ? 'a card' : `${shape.draw} cards`;
      const drawNote = shape.draw > 0
        ? (pod ? `; ${labelFor(opponent)} draws ${drawWord}` : `; you draw ${drawWord}`) : '';
      const whoseHand = pod ? `${labelFor(opponent)}'s hand` : 'your hand';
      const popped = popStack(state);
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${original.name}": ${labelFor(controller)} looks at ${whoseHand} and chooses "${pick.name}" — discarded${drawNote}.`] },
        muts, controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }
  }

  // 0.6.0 E8c — Combustible Gearhulk's punisher: the TARGET OPPONENT either
  // lets the controller draw, or makes them mill and takes damage equal to
  // the milled cards' total mana value. The mill outcome is precomputed —
  // the top of the library cannot change while the choice is open — but the
  // player-facing label hides the number: the opponent chooses blind, as
  // printed. Damage to a player is CHANGE_LIFE, the E7b limitation.
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    const original = card.originalCard;
    const punAbilities = matchTriggeredAbilities(original, item.triggerContext.eventType, {
      controller, subjectController: controller, subject: original, state
    });
    const punAbility = punAbilities.find(a => solePunisher(a) && decisionServedTrigger(a));
    if (punAbility) {
      const shape = solePunisher(punAbility);
      // 3E — the FACING seat is "target opponent": the controller's choice
      // among every live opponent (an AI aims the punishment at the lowest
      // life); the facing seat then decides — a modal when it is the human,
      // the policy below when it is an AI seat.
      const facingPick = chosenSeatFor(state, item, controller, {
        purpose: 'damage', among: opponentsOf(state, controller), sourceCardName: original.name,
        prompt: `"${original.name}" — choose the opponent who faces the choice`
      });
      if (facingPick.state) return { handled: true, state: facingPick.state };
      if (facingPick.refused) return declineWith(`[Trigger] "${original.name}": ${facingPick.refused} — nothing happens.`);
      const opponent = facingPick.seat;

      // 0.7.15 ZJ — the PRE-ATOMS, and they must land before anything is
      // measured. The card's own "Then" says so: Palantír of Orthanc puts an
      // influence counter on itself and scries 2, and X counts the counter this
      // very trigger just added. Staged on a scratch state so both the counter
      // read and the mill preview see the post-scry library; the mutations
      // themselves are prepended to BOTH option lists, never applied here.
      //
      // Prepended rather than carried in a `preMutations` field because the
      // chooseOne handler does not read one — a field would be silently
      // dropped, and the pre-atoms lost on whichever branch the player picks.
      const mctx = { controller, sourceCard: original, targetId: null, state };
      const pre = shape.pre?.length ? toMutations({ effects: shape.pre }, mctx) : [];
      const staged = pre.length ? applyMutations(state, pre, controller, ctx) : state;
      const liveSource = (staged[zoneKey(controller, 'Battlefield')] || [])
        .find(c => c.instanceId === original.instanceId) || original;
      const millN = shape.millFromCounters
        ? (normalizeCounters(liveSource)[shape.millFromCounters] || 0)
        : shape.mill;
      // Never invent a number. A counter-derived mill this rung cannot read is
      // a refusal, not a zero — the card drops to the enactor intact.
      if (!Number.isFinite(millN)) return { handled: false };

      const ctlLib = staged[zoneKey(controller, 'Library')] || [];
      const milled = ctlLib.slice(0, millN);
      const mv = milled.reduce((s, c) => s + (c.cmc || 0), 0);
      const drawMuts = [{ type: 'DRAW_CARDS', controller, amount: shape.draw }];
      // A person's own scry before it is only a question so far, and may change
      // which cards are milled: then the mill itself adds up what it took.
      const punishMuts = pre.length && seatIsHuman(state, controller) ? [{ type: 'MILL', controller, amount: millN, manaValueLost: { seat: opponent } }] : [
        { type: 'MILL', controller, amount: millN },
        ...(mv > 0 ? [{ type: 'CHANGE_LIFE', target: opponent, amount: -mv }] : [])
      ];
      // The labels name the CONTROLLER to the facing human: today's two
      // phrasings for the two seats, the log token for any other seat.
      const who = { player: 'you', ai: 'the AI' }[controller] || labelFor(controller);
      const Who = { player: 'You', ai: 'The AI' }[controller] || labelFor(controller);
      const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
      // 3E — the facing seat's KIND picks its arm, never its id (the wave-1
      // 1E rule; PROJECT_STATE §2aj rule 1): `seatIsHuman`, where 0.9.0 read
      // `opponent === 'player'`. THE ONE TWO-SEAT GAME THIS CHANGES is the
      // 0.8.0 AI-vs-AI harness with the player chair AI-played
      // (`player_seat_ai`): the chooseOne used to open for that chair and
      // the table's auto-answer took option 0 — LET THE CONTROLLER DRAW;
      // the chair now decides by the policy below, which declines the draw
      // above 9 life. A human chair is asked exactly as before, so the human
      // game is untouched; Combustible Gearhulk lives only in the `osgir`
      // preset and the two-AI drive plays elves and lands, so no driven log
      // moves. Recorded and pinned (wave-4 verifier's find — the 3E commit
      // that certified the deviation record omitted this one).
      if (seatIsHuman(state, opponent)) {
        return {
          handled: true,
          requests: [{
            type: 'chooseOne', who: 'player', sourceCardName: original.name,
            // 0.7.15 ZJ — pluralised, and worded as LIFE LOSS rather than
            // damage: this rung has always emitted CHANGE_LIFE for both, and
            // "draw 1 cards" was the reading the old label gave Palantír.
            // Both labels name WHO acts, which is 0.7.13 ZA's rule — a
            // decision label with an unowned "you" cost the player a game.
            labels: [
              `Let ${who} draw ${plural(shape.draw, 'card')}`,
              `${Who} mill${Who === 'You' ? '' : 's'} ${millN}; you lose life equal to their total mana value`
            ],
            min: 1, max: 1,
            optionMutations: [[...pre, ...drawMuts], [...pre, ...punishMuts]]
          }]
        };
      }
      // The AI decides. Policy: deny the draw unless its life is low enough
      // that unknown damage (three cards at ~3 mana value each) could
      // matter more than the opponent's cards.
      const allowDraw = (state[zoneKey(opponent, 'Life')] || 0) <= 9;
      const popped = popStack(state);
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, allowDraw
          ? `[Trigger] "${original.name}": ${labelFor(opponent)} allows the draw — you draw ${plural(shape.draw, 'card')}.`
          : `[Trigger] "${original.name}": ${labelFor(opponent)} declines the draw — you mill ${millN} and lose life equal to their total mana value.`] },
        [...pre, ...(allowDraw ? drawMuts : punishMuts)], controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }
  }

  // 0.6.0 E8c — Chaos Defiler's choose-and-destroy ("enters or dies"): the
  // controller chooses a permanent per opponent; the random pick among a
  // heads-up's single choice IS the chosen one. A CHOICE at resolution, not
  // a target — canTarget is deliberately absent (no ward/hexproof). The
  // destruction mutation observes indestructible and regeneration.
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    const original = card.originalCard;
    const cdAbilities = matchTriggeredAbilities(original, item.triggerContext.eventType, {
      controller, subjectController: controller, subject: original, state
    });
    const cdAbility = cdAbilities.find(a => soleChooseDestroy(a) && decisionServedTrigger(a));
    if (cdAbility) {
      const shape = soleChooseDestroy(cdAbility);
      // 3E (§0.4 R2) — "for each opponent, choose a nonland permanent that
      // player controls. Destroy one of them chosen at random": ONE chooser
      // (the controller), one pick per live opponent's field in APNAP order,
      // then exactly ONE destroy. At one opponent the random pick among one
      // IS the chosen one — today's flow, today's request, today's line.
      const legal = defilerLegal(shape.filter);
      const opponents = opponentsOf(state, controller);
      const pod = opponents.length > 1;
      const fields = apnapOrder(state).filter(s => opponents.includes(s));
      const candidatesOf = (seat) => (state[zoneKey(seat, 'Battlefield')] || []).filter(legal);
      if (fields.every(seat => candidatesOf(seat).length === 0)) {
        return declineWith(pod || opponents.length === 0
          ? `[Trigger] "${original.name}": no opponent controls a ${shape.filter} — nothing to destroy.`
          : `[Trigger] "${original.name}": ${theSeat(opponents[0])} controls no ${shape.filter} — nothing to destroy.`);
      }
      if (seatIsHuman(state, controller)) {
        if (!pod) {
          const opponent = fields[0];
          return {
            handled: true,
            requests: [{
              type: 'cardPick', zone: zoneKey(opponent, 'Battlefield'),
              candidateIds: candidatesOf(opponent).map(c => c.instanceId),
              count: 1, min: 1, action: 'destroy',
              label: `choose a ${shape.filter} the AI controls — it is destroyed`,
              sourceCardName: original.name
            }]
          };
        }
        // The chained picks park straight in `pendingCardPick` (the intake's
        // pop and line reproduced here) so the continuation survives.
        const first = nextDefilerPick(state, { sourceName: original.name, controller, fields, chosen: [], filter: shape.filter });
        const popped = popStack(state);
        return {
          handled: true,
          state: { ...withLine(popped, `[Ability/Trigger] "${original.name}" resolves — ${first.label}.`), pendingCardPick: first }
        };
      }
      const chosen = fields
        .map(seat => [...candidatesOf(seat)].sort((a, b) => (b.cmc || 0) - (a.cmc || 0))[0])
        .filter(Boolean);
      const pick = pickRandom(chosen);
      const named = chosen.map(c => `"${c.name}" (${labelFor(seatOfPermanent(state, c.instanceId))})`);
      const popped = popStack(state);
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, pod
          ? `[Trigger] "${original.name}": ${labelFor(controller)} chooses ${named.join(', ')} — "${pick.name}" is destroyed at random.`
          : `[Trigger] "${original.name}": ${labelFor(controller)} chooses your "${pick.name}" — destroyed.`] },
        [{ type: 'MOVE_CARD', cardId: pick.instanceId, to: 'graveyard', destroy: true }],
        controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }
  }

  // 0.7.19 — the tap-X pump (Myr Battlesphere): "you may tap X untapped Myr
  // you control. If you do, this creature gets +X/+0 until end of turn and
  // deals X damage to the player or planeswalker it's attacking." Reported
  // live: the enactor tapped all four Myr on the player's behalf. The player
  // now picks 0..N on the cardPick channel; the AI taps everything (the
  // payoff is why the card attacks). Damage goes through the SAME vocabulary
  // as the compiled damage emitter — a damage-tagged CHANGE_LIFE or
  // DAMAGE_CREATURE at the walker — so the CR 614.6 layer sees it.
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    const original = card.originalCard;
    const txAbilities = matchTriggeredAbilities(original, item.triggerContext.eventType, {
      controller, subjectController: item.triggerContext.subjectController || controller,
      subject: original, state
    });
    const txAbility = txAbilities.find(a => soleTapXPump(a) && decisionServedTrigger(a));
    if (txAbility) {
      const shape = soleTapXPump(txAbility);
      const fieldKey = zoneKey(controller, 'Battlefield');
      const want = String(shape.filter || '').toLowerCase();
      // The filter word narrows by type line ("Myr"); a word matching nothing
      // yields an empty pool and an honest nothing-to-tap resolution.
      const pool = (state[fieldKey] || []).filter(c => !c.tapped &&
        String(c.typeLine || '').toLowerCase().includes(want));
      if (pool.length === 0) {
        const popped = popStack(state);
        const next = applyMutations(
          { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${original.name}": no untapped ${shape.filter} to tap — the ability does nothing.`] },
          [], controller, { ...ctx, resolvingCard: card });
        return { handled: true, state: next };
      }
      // LKI (CR 608.2h): the attacker may have left the battlefield while
      // the trigger waited on the stack — the wrapper's originalCard is the
      // attack-time snapshot and still knows which planeswalker was being
      // attacked. Without it, walker-directed damage was rerouted to the
      // defender's FACE exactly when the attacker vanished (0.7.19 review).
      const liveAttacker = (state[fieldKey] || []).find(c => c.instanceId === original.instanceId);
      const walkerId = (liveAttacker || original).attackingWalkerId || null;
      // 3E — "the player it's attacking": the stamp the declaration wrote on
      // the attacker (2C), else the sole opponent, else the controller's
      // choice among the attacked seats (CR 802.3a); outside combat, or a
      // stamped seat that has left, the ability refuses (§9.2, §0.4 R10). A
      // walker target needs no player.
      let defender = null;
      if (!walkerId) {
        const stampedDefender = asSeat((liveAttacker || original).attackingPlayer, null);
        const aim = stampedDefender
          ? (liveSeats(state).includes(stampedDefender) ? { seat: stampedDefender } : { refused: `${labelFor(stampedDefender)} has left the game` })
          : defendingSeatFor(state, item, controller, {
            scope: 'defending', sourceCardName: original.name, prompt: `"${original.name}" — choose the player it is attacking`
          });
        if (aim.state) return { handled: true, state: aim.state };
        if (aim.refused) return declineWith(`[Trigger] "${original.name}": ${aim.refused} — the ability does nothing.`);
        defender = aim.seat;
      }
      if (seatIsHuman(state, controller)) {
        return {
          handled: true,
          requests: [{
            type: 'cardPick', zone: fieldKey,
            candidateIds: pool.map(c => c.instanceId),
            count: pool.length, min: 0, action: 'tapForPump',
            rider: {
              attackerId: original.instanceId, sourceId: original.instanceId,
              pumpPer: shape.pumpPer, damagePer: shape.damagePer,
              ...(walkerId ? { walkerId } : {}),
              // The seat the damage goes to — the completion handler's target.
              ...(defender ? { defender } : {})
            },
            label: `tap up to ${pool.length} untapped ${shape.filter} — "${original.name}" gets +1/+0 and deals 1 damage to the defender per ${shape.filter} tapped (0 is a fine answer)`,
            sourceCardName: original.name
          }]
        };
      }
      // AI: tap the whole pool.
      const n = pool.length;
      const opponentSide = defender;
      const muts = [
        ...pool.map(c => ({ type: 'TAP_UNTAP_CARD', cardId: c.instanceId, tapped: true })),
        { type: 'GRANT_TEMP', cardIds: [original.instanceId], tempPower: n * shape.pumpPer, tempToughness: 0 },
        walkerId
          ? { type: 'DAMAGE_CREATURE', cardId: walkerId, amount: n * shape.damagePer, sourceName: original.name,
              sourceCard: { name: original.name, typeLine: original.typeLine || '', instanceId: original.instanceId },
              sourceSide: controller }
          : { type: 'CHANGE_LIFE', target: opponentSide, amount: -(n * shape.damagePer), isDamage: true,
              sourceCard: { name: original.name, typeLine: original.typeLine || '', instanceId: original.instanceId },
              sourceSide: controller }
      ];
      const popped = popStack(state);
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${original.name}": ${labelFor(controller)} taps ${n} ${shape.filter} — +${n * shape.pumpPer}/+0 and ${n * shape.damagePer} damage to the defender.`] },
        muts, controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }
  }

  // 0.6.0 E8c — Demonic Junker: up to one TARGET creature per player. These
  // are targets, so canTarget applies. The player's picks CHAIN — own side
  // first (the counter rider hangs off an own casualty), then the AI's,
  // each declinable. The AI destroys the player's biggest creature and
  // declines its own side (forgoing the counters — a decline is an answer).
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    const original = card.originalCard;
    const dpAbilities = matchTriggeredAbilities(original, item.triggerContext.eventType, {
      controller, subjectController: controller, subject: original, state
    });
    const dpAbility = dpAbilities.find(a => soleDestroyPerPlayer(a) && decisionServedTrigger(a));
    if (dpAbility) {
      const shape = soleDestroyPerPlayer(dpAbility);
      const isCreature = (c) => String(c.typeLine || '').toLowerCase().includes('creature');
      // Ward is a TAX the request channel cannot yet charge (the ward
      // prompt lives in the click-to-target flow), so a warded cross-side
      // creature is WITHHELD from the candidates rather than destroyed for
      // free — under-powered, never cheaty, declared in the plan. Own-side
      // targets owe no ward (it triggers on opponents' abilities only).
      const dpStatics = computeStatics(state);
      const sideCands = (side) => (state[zoneKey(side, 'Battlefield')] || [])
        .filter(c => isCreature(c) && canTarget(original, controller, c, side, dpStatics) &&
          (side === controller || wardCost(c, computeStatics(state)) === 0));
      // 3E (§0.4 R2) — "for each player, destroy up to one target creature
      // that player controls": ONE chooser, one "up to one" pick per LIVE seat
      // — the controller's own side first (the rider hangs off it), then each
      // live opponent in APNAP order, every pick the CONTROLLER's (never a
      // request addressed to the seat whose creature is picked). At one
      // opponent the chain is today's two picks and today's labels.
      const opponents = opponentsOf(state, controller);
      const pod = opponents.length > 1;
      const theirSeats = apnapOrder(state).filter(s => opponents.includes(s));
      const own = sideCands(controller);
      const theirsBySeat = theirSeats.map(seat => ({ seat, cands: sideCands(seat) }));
      if (seatIsHuman(state, controller)) {
        if (own.length === 0 && theirsBySeat.every(t => t.cands.length === 0)) {
          const popped = popStack(state);
          const next = applyMutations(
            { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${original.name}": no creature may be targeted — nothing is destroyed.`] },
            [], controller, { ...ctx, resolvingCard: card });
          return { handled: true, state: next };
        }
        const reqFor = ({ seat, cands }) => ({
          type: 'cardPick', zone: zoneKey(seat, 'Battlefield'),
          candidateIds: cands.map(c => c.instanceId),
          count: 1, min: 0, action: 'destroy',
          label: pod ? `destroy up to one creature ${labelFor(seat)} controls` : 'destroy up to one creature the AI controls',
          sourceCardName: original.name
        });
        const reqTheirs = theirsBySeat.filter(t => t.cands.length > 0).map(reqFor)
          .reduceRight((then, req) => ({ ...req, ...(then ? { then } : {}) }), null);
        const reqOwn = own.length > 0 ? {
          type: 'cardPick', zone: zoneKey(controller, 'Battlefield'),
          candidateIds: own.map(c => c.instanceId),
          count: 1, min: 0, action: 'destroy',
          rider: { counters: shape.counters, sourceId: original.instanceId },
          label: `destroy up to one creature YOU control (a casualty of your own puts ${shape.counters} +1/+1 counters on "${original.name}")`,
          sourceCardName: original.name,
          ...(reqTheirs ? { then: reqTheirs } : {})
        } : null;
        return { handled: true, requests: [reqOwn || reqTheirs] };
      }
      const muts = [];
      const notes = [];
      theirsBySeat.forEach(({ seat, cands }) => {
        if (cands.length > 0) {
          const pick = [...cands].sort((a, b) => (parseInt(b.power, 10) || 0) - (parseInt(a.power, 10) || 0))[0];
          muts.push({ type: 'MOVE_CARD', cardId: pick.instanceId, to: 'graveyard', destroy: true });
          notes.push(pod ? `destroys ${labelFor(seat)}'s "${pick.name}"` : `destroys your "${pick.name}"`);
        } else {
          notes.push(pod ? `finds no creature of ${labelFor(seat)}'s to target` : 'finds no creature of yours to target');
        }
      });
      if (theirsBySeat.length === 0) notes.push('finds no creature of yours to target');
      notes.push('declines to destroy its own');
      const popped = popStack(state);
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${original.name}": ${labelFor(controller)} ${notes.join(' and ')}.`] },
        muts, controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }
  }

  // 0.6.0 E8c-3 — Burning-Rune Demon's split search: the controller may
  // search for exactly two differently named cards; the OPPONENT chooses
  // which reaches the hand, the other goes to the graveyard. Two deciders,
  // two channels: the player's search runs through LibrarySearchModal (the
  // 'reveal' slot — exact two, distinct names, the printed name excluded),
  // the opponent's split rides the Z5 chooseOne with both outcomes
  // precomputed. The AI's split policy lives in the search-completion
  // handler: the LOWER mana value reaches the hand.
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    const original = card.originalCard;
    const ssAbilities = matchTriggeredAbilities(original, item.triggerContext.eventType, {
      controller, subjectController: controller, subject: original, state
    });
    const ssAbility = ssAbilities.find(a => soleSearchSplit(a) && decisionServedTrigger(a));
    if (ssAbility) {
      const shape = soleSearchSplit(ssAbility);
      const notName = String(shape.notNamed || '').toLowerCase();
      // 3E — WHICH opponent chooses is the controller's choice. The human's
      // opponents are all AI seats applying one policy (the lower mana value
      // reaches the hand), so the deciding seat is named by `chooseOpponent`
      // rather than asked for — the answer cannot depend on it — and stamped
      // on the request in a pod for the completion line.
      if (seatIsHuman(state, controller)) {
        const pod = inPod(state, controller);
        return {
          handled: true,
          requests: [{
            type: 'search', who: 'player',
            sourceCardName: original.name,
            cardFilter: { any: true, notName: shape.notNamed, distinctNames: true },
            slotConfig: [{ id: 'reveal', label: 'Reveal — the AI chooses which goes to your hand', count: 2, exact: true }],
            optional: shape.optional,
            ...(pod ? { decidingSeat: opponentsByPreference(state, controller, 'librarySteal')[0] } : {})
          }]
        };
      }
      // The AI searches by policy: its two biggest differently named legal
      // cards. Fewer than two distinct names → the optional search is
      // declined with a log line, never silence (and no shuffle — the
      // library was never searched).
      const legal = searchableCards(state, controller).filter(c => String(c.name || '').toLowerCase() !== notName);
      const sorted = [...legal].sort((a, b) => (b.cmc || 0) - (a.cmc || 0));
      const first = sorted[0];
      const second = sorted.find(c => first && c.name !== first.name);
      if (!first || !second) {
        const popped = popStack(state);
        const next = applyMutations(
          { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${original.name}": ${labelFor(controller)} cannot find two differently named cards — the search is declined.`] },
          [], controller, { ...ctx, resolvingCard: card });
        return { handled: true, state: next };
      }
      const splitMuts = (toHand, toGrave) => [
        {type:'LIBRARY_SEARCHED',controller},
        { type: 'MOVE_CARD', cardId: toHand.instanceId, to: 'hand', controller },
        { type: 'MOVE_CARD', cardId: toGrave.instanceId, to: 'graveyard', controller },
        { type: 'SHUFFLE_LIBRARY', controller }
      ];
      // The deciding opponent is the controller's choice, then THAT seat's
      // arm: a modal when it is the human, the lower-mana-value policy inline
      // for an AI seat.
      const decider = opponentsByPreference(state, controller, 'librarySteal')[0] || null;
      if (!decider) return declineWith(`[Trigger] "${original.name}": no opponent to choose — the search is declined.`);
      if (seatIsHuman(state, decider)) {
        return {
          handled: true,
          requests: [{
            type: 'chooseOne', who: 'player', sourceCardName: original.name,
            labels: [
              `"${first.name}" to ${possessive(controller)} hand — "${second.name}" to its graveyard`,
              `"${second.name}" to ${possessive(controller)} hand — "${first.name}" to its graveyard`
            ],
            min: 1, max: 1,
            optionMutations: [splitMuts(first, second), splitMuts(second, first)]
          }]
        };
      }
      const [low, high] = [first, second].sort((a, b) => (a.cmc || 0) - (b.cmc || 0));
      const popped = popStack(state);
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory,
          `[Trigger] "${original.name}": ${labelFor(controller)} reveals "${first.name}" and "${second.name}" — ${labelFor(decider)} puts "${low.name}" into ${possessive(controller)} hand and "${high.name}" into its graveyard.`] },
        splitMuts(low, high), controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }
  }

  // 0.6.0 E9a — put a land from your hand onto the battlefield (Growth
  // Spiral's back half; Cultivator Colossus' repeating opener). WHICH land
  // is the decision: the player picks through pendingCardPick over the
  // hand's lands (the dispatch applies the pre-atoms first, the pay-gate
  // pattern, so Growth Spiral's draw happens and the spell reaches its
  // graveyard before the question opens); the AI prefers a land whose name
  // it does not already control. The Colossus repeats — pick, draw, fresh
  // candidates — until a decline or a landless hand; the AI loops inline
  // with a hard cap. An untapped put leaves `tapped` undefined so the
  // land's own entry rules (shock, scry, Temple) still evaluate.
  {
    let plAbility = null;
    let plShape = null;
    let plRepeat = null;
    if (!card.isAbility && !card.isTrigger) {
      const spells = compiledSpellEffects(card);
      if (spells.length === 1) {
        plShape = solePutLandShape(spells[0]);
        plAbility = plShape ? spells[0] : null;
      }
    } else if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
      const abilities = triggerAbilitiesFor(card, item, {
        controller, subjectController: item.triggerContext.subjectController || controller,
        subject: item.triggerContext.subject || card.originalCard, state
      });
      plAbility = abilities.find(a => soleLandRepeat(a) && decisionServedTrigger(a)) || null;
      if (plAbility) plRepeat = soleLandRepeat(plAbility);
      if (!plAbility) {
        plAbility = abilities.find(a => solePutLandShape(a) && decisionServedTrigger(a)) || null;
        if (plAbility) plShape = solePutLandShape(plAbility);
      }
    } else if (card.isAbility && ['activated', 'loyalty'].includes(card.ability?.kind)) {
      // EDHREC cluster 150 — an ACTIVATED put-land (Horizon of Progress's
      // "{3}, {T}: You may put a land card from your hand onto the
      // battlefield tapped", PuPu UFO's "{T}: …"): the same question.
      plShape = solePutLandShape(card.ability);
      plAbility = plShape ? card.ability : null;
    }
    if (plAbility && (plShape || plRepeat)) {
      const sourceCard = card.originalCard || card;
      const tapped = plRepeat ? plRepeat.tapped : plShape.tapped;
      const pre = plShape?.pre?.length
        ? toMutations({ effects: plShape.pre }, { controller, sourceCard, targetId: plShape.aimed ? item.targetCardId ?? null : null, state })
        : [];
      // EDHREC cluster 546 — what follows the put, taken or declined (Budoka
      // Gardener's flip at ten lands): a count the applier reads afterwards.
      const after = plShape?.after?.length
        ? toMutations({ effects: plShape.after }, { controller, sourceCard: findPermanent(state, sourceCard.instanceId)?.card || sourceCard, targetId: null, state })
        : [];
      const isLand = (c) => String(c.typeLine || '').toLowerCase().includes('land');
      const handKey = zoneKey(controller, 'Hand');
      const lands = (state[handKey] || []).filter(isLand);
      if (seatIsHuman(state, controller)) {
        // A pre-atom draw can put a NEW land in hand (Growth Spiral's whole
        // point), so a landless pre-draw hand only short-circuits when the
        // pre cannot add cards; otherwise the pick opens and shows a live
        // pool. The pool is a FILTER (`filterTypes`), not frozen ids — the
        // dispatch applies the draw before the modal reads the hand.
        const preCanDraw = pre.some(m => m.type === 'DRAW_CARDS');
        if (lands.length === 0 && !preCanDraw) {
          const popped = popStack(state);
          const next = applyMutations(
            { ...popped, logHistory: [...popped.logHistory, `[Resolve] "${sourceCard.name}": no land in hand to put.`] },
            [...pre, ...after], controller, { ...ctx, resolvingCard: card });
          return { handled: true, state: next };
        }
        return {
          handled: true,
          requests: [{
            type: 'cardPick', zone: handKey,
            filterTypes: ['land'],
            count: plShape?.count || 1, min: 0,
            action: plRepeat ? 'putLandRepeat' : 'putToBattlefield',
            tapped: !!tapped,
            preMutations: pre,
            ...(after.length ? { afterMutations: after } : {}),
            label: `put a land from your hand onto the battlefield${tapped ? ' tapped' : ''}${plRepeat ? ' — then draw a card and repeat' : ''}`,
            sourceCardName: sourceCard.name
          }]
        };
      }
      // AI: apply the pre-atoms (with resolvingCard, so a spell reaches its
      // graveyard even when pre is empty), then put — looping for the
      // Colossus, capped far above any real hand.
      let cur = popStack(state);
      const label = labelFor(controller);
      cur = applyMutations(
        { ...cur, logHistory: [...cur.logHistory, `[Resolve] "${sourceCard.name}": ${label} resolves the put-land effect.`] },
        pre, controller, { ...ctx, resolvingCard: card });
      let guard = 0;
      const maxPuts = plRepeat ? 30 : (plShape?.count || 1);
      for (;;) {
        const handNow = (cur[handKey] || []).filter(isLand);
        if (handNow.length === 0) {
          if (guard === 0) cur = { ...cur, logHistory: [...cur.logHistory, `${label} has no land in hand to put.`] };
          break;
        }
        // Never draw into a deck-out: an empty library ends the loop (the
        // put is optional — declining is the sane policy, and logged).
        if (plRepeat && (cur[zoneKey(controller, 'Library')] || []).length === 0) {
          cur = { ...cur, logHistory: [...cur.logHistory, `${label} stops — its library is empty.`] };
          break;
        }
        const fielded = new Set((cur[zoneKey(controller, 'Battlefield')] || []).map(c => c.name));
        const pick = handNow.find(c => !fielded.has(c.name)) || handNow[0];
        const muts = [
          { type: 'MOVE_CARD', cardId: pick.instanceId, to: 'battlefield', controller, ...(tapped ? { tapped: true } : {}) },
          ...(plRepeat ? [{ type: 'DRAW_CARDS', controller, amount: plRepeat.draw }] : [])
        ];
        cur = applyMutations(
          { ...cur, logHistory: [...cur.logHistory, `${label} puts "${pick.name}" onto the battlefield${tapped ? ' tapped' : ''}${plRepeat ? ' and draws a card' : ''}.`] },
          muts, controller, { ...ctx });
        if (++guard >= maxPuts) break;
      }
      if (after.length) cur = applyMutations(cur, after, controller, { ...ctx });
      return { handled: true, state: cur };
    }
  }

  // 0.6.0 E10a — the villainous choice ("Face a Villainous Choice", CR 701.55
  // in the current rules): each opponent picks between the two options. Rides
  // the Z5 chooseOne channel when a human faces (the AI's Dr. Eggman). A
  // put-from-hand option is the CONTROLLER's, resolved at apply time.
  // The Valeyard's replacement uses a resumable instruction sequence below.
  //
  // Wave-4 4B (§9.4) — EVERY live opponent faces it, one at a time in APNAP
  // order, each one's option carried out before the next chooses (701.55d,
  // an explicit exception to 608.2e). The walk, the policy, the labels and
  // the settle are above `VILLAINOUS_KEY`; this rung works out WHO faces it
  // and hands the audience over. At two seats the audience is one seat and
  // every string, request and mutation is the two-player one, byte for byte.
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    const original = card.originalCard;
    const vlAbilities = matchTriggeredAbilities(original, item.triggerContext.eventType, {
      controller, subjectController: controller, subject: original, state
    });
    const vlAbility = vlAbilities.find(a => soleVillainous(a) && decisionServedTrigger(a));
    if (vlAbility) {
      const shape = soleVillainous(vlAbility);
      const mctx = { controller, sourceCard: original, targetId: null, state };
      // 0.7.12 Z5 — Davros's qualifier: only an opponent who ACTUALLY lost that
      // much life this turn faces the choice. Checked here rather than in the
      // shape helper, which stays pure and reads no state, and against the
      // `lifeLostThisTurn` tracker 0.6.7 M3 built. A trigger whose condition
      // does not hold is refused by this rung and falls through — the pre-atoms
      // carry their own conditional and will decline for the same reason.
      // 4B: the qualifier is per OPPONENT ("each opponent WHO LOST 3 or more
      // life this turn"), so it filters the audience rather than refusing for
      // everybody; with nobody left qualifying the trigger refuses as before.
      const gate = shape.lostLifeAtLeast;
      const faces = opponentsOf(state, controller)
        .filter(seat => gate == null || (state?.lifeLostThisTurn?.[seat] ?? 0) >= gate);
      if (faces.length === 0) return { handled: false };
      if(faces.some(side=>extraVillainousChoices(state,side)>0))return resolveRepeatedVillainous(state,item,shape,faces,ctx);
      if (!faces.every(seat => villainousServesSeat(state, shape, controller, seat))) return { handled: false };
      const pre = shape.pre.length ? toMutations({ effects: shape.pre }, mctx) : [];
      // One opponent: the pre rides inside both option lists, which is the
      // two-player request byte for byte. Several: the lists stay bare and the
      // pre lands on the first settle (see `villainousWalk`). Applying it here
      // instead is not open — a rung that returns `requests` returns NO state
      // (the file header's contract; the table re-derives from its own `prev`).
      const solo = faces.length === 1;
      const callbacks = villainousWalk({
        shape, sourceCardName: original.name, controller,
        optionPre: solo ? pre : [],
        settlePre: pre,
        ctx: { ...ctx, resolvingCard: card },
        pop: popStack
      });
      // CR 701.55d — one at a time, each choice carried out before the next.
      const walked = askEachSeat(state, faces, { ...callbacks, resumeKey: VILLAINOUS_KEY, controller, mode: 'sequential' });
      if (!walked.request) return { handled: true, state: walked.state };
      // A walk of ONE audience hands back the rung's request untouched: the
      // table pops the item and applies the chosen option list, as it always
      // has. This is the whole two-seat game.
      if (!hasContinuation(walked.request)) return { handled: true, requests: [walked.request] };
      // A POD walk parked on a seat this rung cannot answer for.
      //
      // THE ONE PLACE 701.55d BENDS, and why. A rung returns EITHER a resolved
      // state OR a question — never both (the file header's contract; the
      // table re-derives from its own `prev` and DROPS the state beside a
      // request). So when the walk has already carried out an earlier
      // opponent's option and then has to ask the human, those mutations have
      // nowhere to travel: keeping them would silently drop an opponent's
      // discard, which is the half-resolved-trigger class this ladder exists
      // to prevent. The walk is therefore re-run in `simultaneous` mode, which
      // records the same answers and applies NOTHING; the resumer settles all
      // of them in APNAP order when the walk completes, so the board ends
      // exactly where 701.55d puts it. What is lost is only what a LATER
      // chooser could see: an earlier opponent's option is not yet carried out
      // when they choose. Recorded as a limit in docs/PROJECT_STATE.md §3
      // ("What else wave 4 left deliberately unfinished") — until 0.9.2 this
      // comment cited the series plan's §14.2, which did not contain the
      // claim, so a reader who went looking found nothing. The walk is untouched
      // when the human is first to answer — nothing had been applied — so the
      // common pod case keeps the printed order whole.
      const parked = walked.state === state
        ? walked
        : askEachSeat(state, faces, { ...callbacks, resumeKey: VILLAINOUS_KEY, controller, mode: 'simultaneous' });
      // The shape, the pre and the item id ride the request so the resumer can
      // rebuild the walk from state alone; 3A's intake keeps the item on the
      // stack and hands the whole request to the prompt, so the continuation
      // survives (Tabletop.jsx, the `chooseOne` + `resumeKey` branch).
      return {
        handled: true,
        requests: [{ ...parked.request, payload: { shape, pre, itemId: item.instanceId } }]
      };
    }
  }

  // Legacy graveyard return shapes without an announced-target handler.
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    const original = card.originalCard;
    const abilities = card.ability ? [card.ability] : matchTriggeredAbilities(original, item.triggerContext.eventType, {
      ...item.triggerContext, controller, subjectController: item.triggerContext.subjectController || controller,
      subject: item.triggerContext.subject || original, state
    });
    const shape = abilities.map(soleGraveyardReturn).find(Boolean);
    if (shape) {
      const cap = shape.maxManaValue === 'lifeGainedThisTurn'
        ? state.lifeGainedThisTurn?.[controller] || 0 : shape.maxManaValue ?? Infinity;
      const capped = Number.isFinite(cap) ? ` with mana value ${cap} or less` : '';
      const destinationLabel = shape.destination === 'library' ? 'on top of your library' : 'to the battlefield';
      const zone = zoneKey(controller, 'Graveyard');
      const candidates = (state[zone] || []).filter(c =>
        (shape.filter === 'card' || (shape.filter === 'permanent' ? isPermanentCard(c) : new RegExp(`\\b(?:${shape.filter.split(/\s+or\s+/).join('|')})\\b`, 'i').test(c.typeLine || ''))) &&
        spellManaValue({ ...c, xValue: 0 }) <= cap);
      const chosenId = item.targetCardIds?.[0] || item.targetCardId;
      if (!chosenId && candidates.length && seatIsHuman(state, controller)) return {
        handled: true, requests: [{ type: 'cardPick', zone, candidateIds: candidates.map(c => c.instanceId),
          count: 1, min: shape.optional ? 0 : 1, action: shape.destination === 'library' ? 'toLibraryTop' : 'returnToBattlefield',
          sourceCardName: original.name, label: `put a ${shape.filter} card${capped} ${destinationLabel}` }]
      };
      const chosen = chosenId ? candidates.find(c => c.instanceId === chosenId)
        : [...candidates].sort((a, b) => (b.cmc || 0) - (a.cmc || 0))[0];
      const next = applyMutations(popStack(state), chosen
        ? [{ type: 'MOVE_CARD', cardId: chosen.instanceId, to: shape.destination, controller,
          ...(shape.destination === 'library' ? { position: 'top' } : {}) }] : [],
      controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: { ...next, logHistory: [...next.logHistory,
        chosen ? `[Trigger] "${original.name}" puts "${chosen.name}" ${destinationLabel}.`
          : `[Trigger] "${original.name}": no legal graveyard target${capped}.`] } };
    }
  }

  // Older saved wrappers lack the compiled ability. Migrate this gate into
  // the same two-stage path; never combine payment with a resolution pick.
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    const original = card.originalCard;
    const ability = matchTriggeredAbilities(original, item.triggerContext.eventType, {
      controller, subjectController: controller, subject: original, state
    }).find(a => soleGraveyardGate(a) && decisionServedTrigger(a));
    if (ability) {
      const stamped={...item,card:{...card,ability}};
      return resolveGraveyardExileGate({...state,stack:state.stack.map(i=>i===item?stamped:i)},stamped,ctx);
    }
  }

  // 0.6.0 E11b — Scrap Trawler: return to hand a graveyard card of the
  // trigger's type with LESSER mana value than the SUBJECT — the artifact
  // that just hit the graveyard, read from the trigger snapshot. A
  // graveyard pick like its E11a siblings.
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    const original = card.originalCard;
    // 0.6.0 E11b review — the SUBJECT's side, not the controller's: "another
    // artifact YOU CONTROL" must refuse an opponent's artifact dying, and
    // only triggerMatches' ownSide gate can say so. An older item with no
    // recorded side falls back to the controller (its own death), which is
    // the only case those fixtures produce.
    const glAbilities = matchTriggeredAbilities(original, item.triggerContext.eventType, {
      controller,
      subjectController: item.triggerContext.subjectController || controller,
      subject: item.triggerContext.subject || original,
      state
    });
    const glAbility = glAbilities.find(a => soleGyToHandLesser(a) && decisionServedTrigger(a));
    if (glAbility) {
      const shape = soleGyToHandLesser(glAbility);
      const subjMv = item.triggerContext.subject?.cmc ?? original.cmc ?? 0;
      const gyKey = zoneKey(controller, 'Graveyard');
      const isMatch = (c) => (shape.filter === 'card' || (c.typeLine || '').toLowerCase().includes(shape.filter)) &&
        (c.cmc || 0) < subjMv;
      const candidates = (state[gyKey] || []).filter(isMatch);
      if (candidates.length === 0) {
        const popped = popStack(state);
        const next = applyMutations(
          { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${original.name}": no ${shape.filter} card with mana value under ${subjMv} in the graveyard.`] },
          [], controller, { ...ctx, resolvingCard: card });
        return { handled: true, state: next };
      }
      if (seatIsHuman(state, controller)) {
        return {
          handled: true,
          requests: [{
            type: 'cardPick', zone: gyKey,
            candidateIds: candidates.map(c => c.instanceId),
            count: 1, min: 1, action: 'toHand',
            label: `return a ${shape.filter} card with mana value under ${subjMv} to your hand`,
            sourceCardName: original.name
          }]
        };
      }
      const pick = [...candidates].sort((a, b) => (b.cmc || 0) - (a.cmc || 0))[0];
      const popped = popStack(state);
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${original.name}": ${labelFor(controller)} returns "${pick.name}" to its hand.`] },
        [{ type: 'MOVE_CARD', cardId: pick.instanceId, to: 'hand', controller }],
        controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }
  }

  // 0.6.0 E11a — Academy Ruins' shape: an activated ability whose sole
  // effect puts a target card from the controller's graveyard on top of
  // the library. Resolution-time pick (the house precedent for
  // off-battlefield "targets").
  if (card.isAbility && card.rulesText) {
    // "Activate only during your turn, …" was asked as it was used (CR 602.5b); it is no part of what it does.
    const atoms = parseEffectAtoms(card.rulesText).filter(a => !/^activation(?:Condition|Timing|Limit)$/.test(a.kind));

    // 0.6.4 J3 — an ACTIVATED ability that deals flat damage to "any target"
    // (Shivan Hellkite, `{1}{R}: This creature deals 1 damage to any target`).
    //
    // This is the second entry point 0.6.3 H7a said the fix would need, and the
    // reason it is here rather than in TARGETING_KINDS. H7a tried the other
    // route — adding `damage` to the battlefield target spec — and measured the
    // result over the 710-card corpus: ONE new working effect, which was a bug,
    // and 18 rows that gained a spec the emitter could not serve, so they asked
    // for a target, charged a cost, and did nothing. "any target" is not a
    // battlefield filter; it is a CHOICE between a permanent and a face, and
    // the decision channel is the only thing shaped like that.
    //
    // Before this, the atom emitted nothing (its `if (!targetId) break;`) and
    // the ability fell through to the enactor — so in Practice Mode Shivan
    // Hellkite's ability spent mana and did nothing at all.
    const activatedAny = soleAnyTargetDamage({ effects: atoms, kind: card.ability?.kind });
    const activatedAmount = anyTargetDamageAmount(activatedAny, state, controller, item);
    if (activatedAny && activatedAmount > 0) {
      const source = card.originalCard || card;
      // EDHREC cluster 548 — what follows the damage wherever it goes (Arlinn,
      // Embraced by the Moon's transform) rides every option.
      const riders = activatedAny.riders?.length ? toMutations({ effects: activatedAny.riders }, { controller, sourceCard: source, state, costPaid: item.costPaid || null }) : [];
      const options = anyTargetDamageOptions(state, {
        source, controller, amount: activatedAmount
      }).map(o => (riders.length ? { ...o, muts: [...o.muts, ...riders] } : o));
      if (seatIsHuman(state, controller)) {
        return {
          handled: true,
          requests: [{
            type: 'chooseOne', who: 'player', sourceCardName: source.name,
            labels: options.map(o => o.label), min: 1, max: 1,
            optionMutations: options.map(o => o.muts)
          }]
        };
      }
      const popped = popStack(state);
      const abilityPick = aiAnyTargetPick(options, state, controller);
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, abilityPick
          ? `[Ability] "${source.name}": ${labelFor(controller)} deals ${activatedAmount} to ${abilityPick.who}.`
          : `[Ability] "${source.name}": no legal target — no damage is dealt.`] },
        abilityPick?.muts || [], controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }

    // 0.7.21 ZJ — Emry, Lurker of the Loch: "Choose target artifact card in
    // your graveyard. You may cast that card this turn." The pick opens the
    // graveyard picker for the player (a resolution-time pick, CR 115.10c —
    // the same approximation every non-battlefield target here makes) and
    // the AI takes its most expensive candidate; either way the chosen card
    // is STAMPED castable until the turn ends, and the cast pipeline reads
    // the stamp. No candidate is a deliberate nothing, said so.
    const graveWindow = soleGraveyardCastWindow({ effects: atoms });
    if (graveWindow) {
      const source = card.originalCard || card;
      const gyKey = zoneKey(controller, 'Graveyard');
      // EDHREC cluster 109 — "nonland permanent" / "permanent" are type
      // classes (Conduit of Worlds), read the way the pick's filter reads them.
      const PERMANENT = /\b(?:artifact|creature|enchantment|planeswalker|land|battle)\b/i;
      const matches = (c) => graveWindow.filterTypes.some(t => t === 'nonland permanent' ? PERMANENT.test(c.typeLine || '') && !/\bland\b/i.test(c.typeLine || '')
        : t === 'permanent' ? PERMANENT.test(c.typeLine || '') : String(c.typeLine || '').toLowerCase().includes(t));
      // EDHREC cluster 437 — and its creature type (Zul Ashur's Zombie).
      const aimed = announcedGraveCard(state, item);
      const candidates = aimed ? [aimed] : (state[gyKey] || []).filter(c => matches(c) && (!graveWindow.subtypes ||
        graveWindow.subtypes.some(s => creatureTypeNames(c).some(t => t.toLowerCase() === s.toLowerCase()))));
      const what = `${graveWindow.subtypes ? `${graveWindow.subtypes.join(' or ')} ` : ''}${graveWindow.filterTypes.join(' or ')}`;
      if (candidates.length === 0) {
        const popped = popStack(state);
        const next = applyMutations(
          { ...popped, logHistory: [...popped.logHistory, `[Ability] "${source.name}": no ${what} card in the graveyard — nothing happens.`] },
          [], controller, { ...ctx, resolvingCard: card });
        return { handled: true, state: next };
      }
      // EDHREC cluster 109 — "If you haven't cast a spell this turn, you may
      // cast that card": a seat that has cast one gets no window; the ability
      // still resolves, the card stays where it is.
      if (graveWindow.onlyIfNoSpellsCastThisTurn && (state.spellsCastThisTurn?.[controller]?.all || 0) > 0) {
        const popped = popStack(state);
        return { handled: true, state: applyMutations(
          { ...popped, logHistory: [...popped.logHistory, `[Ability] "${source.name}": ${labelFor(controller)} has already cast a spell this turn — no cast window opens.`] },
          [], controller, { ...ctx, resolvingCard: card }) };
      }
      // "You may cast that card" names no time: while the ability resolves, at the card's own cost (CR 608.2g).
      if (graveWindow.lockCastsAfter && aimed) {
        const begun = beginGraveyardResolutionCast(state, item, [aimed], { ownCost: true, lockAfter: source.name });
        return { handled: true, state: seatIsAi(state, controller) ? resolveAutomaticCastChoice(begun, ctx) : begun };
      }
      const action = graveWindow.lockCastsAfter ? 'grantCastWindowOnce' : 'grantCastWindow';
      if (seatIsHuman(state, controller) && !aimed) {
        return {
          handled: true,
          requests: [{
            type: 'cardPick', zone: gyKey,
            filterTypes: graveWindow.filterTypes, ...(graveWindow.subtypes ? { candidateIds: candidates.map(c => c.instanceId) } : {}), count: 1, min: 1,
            action,
            label: `choose ${/^[aeiou]/.test(what) ? 'an' : 'a'} ${what} card in your graveyard — you may ${graveWindow.verb} it this turn${graveWindow.lockCastsAfter ? ' (as your only spell this turn)' : ''}`,
            sourceCardName: source.name
          }]
        };
      }
      const pick = rankForAi(candidates)[0];
      const popped = popStack(state);
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, `[Ability] "${source.name}": ${labelFor(controller)} chooses "${pick.name}" in its graveyard.`] },
        [{ type: 'GRANT_CAST_WINDOW', cardId: pick.instanceId, controller, sourceName: source.name,
          ...(graveWindow.onlyIfNoSpellsCastThisTurn ? { onlyIfNoSpellsCastThisTurn: true } : {}), ...(graveWindow.lockCastsAfter ? { lockAfter: true } : {}) }],
        controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }

    // 0.8.4 S16 — Shifting Woodland: "This land becomes a copy of target
    // permanent card in your graveyard until end of turn." The target is a
    // graveyard card, so it is a resolution-time pick (the Academy Ruins
    // precedent, CR 115.10c's approximation every non-battlefield target
    // here makes): the player chooses through the graveyard picker, the AI
    // takes its most expensive candidate, and either way BECOME_COPY makes
    // the LIVE land (looked up by id — the stack item's originalCard is an
    // activation-time snapshot) a copy until end of turn. The delirium gate
    // was enforced at activation (validateCosts); nothing re-checks it here,
    // as printed — "Activate only if" is a fact about activating.
    const gyCopy = card.ability ? soleBecomeCopyFromGraveyard(card.ability) : null;
    if (gyCopy) {
      const source = card.originalCard || card;
      const gyKey = zoneKey(controller, 'Graveyard');
      const typeOk = gyCopy.filter === 'permanent'
        ? isPermanentCard
        : (c) => String(c.typeLine || '').toLowerCase().includes(gyCopy.filter);
      const aimed = announcedGraveCard(state, item), candidates = aimed ? [aimed] : (state[gyKey] || []).filter(typeOk);
      const untilNote = gyCopy.untilEndOfTurn ? ' until end of turn' : '';
      if (candidates.length === 0) {
        const popped = popStack(state);
        const next = applyMutations(
          { ...popped, logHistory: [...popped.logHistory, `[Ability] "${source.name}": no ${gyCopy.filter} card in the graveyard — nothing happens.`] },
          [], controller, { ...ctx, resolvingCard: card });
        return { handled: true, state: next };
      }
      if (seatIsHuman(state, controller) && !aimed) {
        return {
          handled: true,
          requests: [{
            type: 'cardPick', zone: gyKey,
            candidateIds: candidates.map(c => c.instanceId), count: 1, min: 1,
            action: 'becomeCopyOf',
            rider: { landId: source.instanceId, untilEndOfTurn: !!gyCopy.untilEndOfTurn, keepOwnAbilityText: gyCopy.keepOwnAbility ? (card.ability.raw || null) : null },
            label: `choose a ${gyCopy.filter} card in your graveyard — "${source.name}" becomes a copy of it${untilNote}`,
            sourceCardName: source.name
          }]
        };
      }
      const pick = rankForAi(candidates)[0];
      const popped = popStack(state);
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, `[Ability] "${source.name}": ${labelFor(controller)} chooses "${pick.name}" in its graveyard.`] },
        [{ type: 'BECOME_COPY', cardId: source.instanceId, sourceId: pick.instanceId, untilEndOfTurn: !!gyCopy.untilEndOfTurn,
          keepOwnAbilityText: gyCopy.keepOwnAbility ? (card.ability.raw || null) : null }],
        controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }

    if (atoms.length === 1 && atoms[0].kind === 'gyToTop') {
      const filter = atoms[0].filter || 'card';
      const gyKey = zoneKey(controller, 'Graveyard');
      const isMatch = (c) => filter === 'card' || filter.toLowerCase().split(/\s+or\s+/).some(word => (c.typeLine || '').toLowerCase().includes(word));
      const aimed = announcedGraveCard(state, item), candidates = aimed ? [aimed] : (state[gyKey] || []).filter(isMatch);
      if (candidates.length === 0) {
        const popped = popStack(state);
        const next = applyMutations(
          { ...popped, logHistory: [...popped.logHistory, `[Ability] "${card.name}": no ${filter} card in the graveyard — nothing happens.`] },
          [], controller, { ...ctx, resolvingCard: card });
        return { handled: true, state: next };
      }
      if (seatIsHuman(state, controller) && !aimed) {
        return {
          handled: true,
          requests: [{
            type: 'cardPick', zone: gyKey,
            filterTypes: [filter], count: 1, min: 1,
            action: 'toLibraryTop',
            label: `put a ${filter} card from your graveyard on top of your library`,
            sourceCardName: card.name
          }]
        };
      }
      const pick = [...candidates].sort((a, b) => (b.cmc || 0) - (a.cmc || 0))[0];
      const popped = popStack(state);
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, `[Ability] "${card.name}": ${labelFor(controller)} puts "${pick.name}" on top of its library.`] },
        [{ type: 'MOVE_CARD', cardId: pick.instanceId, to: 'library' }],
        controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }
  }

  // 0.6.2 G4 — a modal TRIGGER (Hullbreaker Horror's "whenever you cast a
  // spell, choose one —"). Modal spells have worked since 0.5.2 D1; the same
  // clause on an ability was compiled as three unrelated unreadable lines.
  //
  // Two steps, both reusing flows that already exist: the modes are chosen
  // first (the `modal` request, or the AI heuristic), then a chosen mode that
  // targets goes through the ordinary ask-flow by returning `handled: false`,
  // exactly as E7's targeted triggers do.
  // 0.8.1 — and a modal ACTIVATED ability (Koma, Cosmos Serpent's
  // "Sacrifice another Serpent: Choose one —"): the stack item carries the
  // compiled ability, so the same two steps serve it. Reported live: the
  // enactor chose the mode for the player.
  if ((card.isTrigger && card.originalCard && item.triggerContext?.eventType) ||
      (card.isAbility && card.originalCard && card.ability)) {
    const original = card.originalCard;
    // EDHREC cluster 289 — the stacked trigger's own ability first: an
    // Equipment's "Whenever equipped creature attacks, choose one —" (The
    // Spear of Leonidas) matches only with its creature as the subject.
    const abilities = card.isTrigger
      ? [...(card.ability ? [card.ability] : []), ...matchTriggeredAbilities(original, item.triggerContext.eventType, {
        controller, subjectController: controller, subject: item.triggerContext.subject || original, state
      })]
      : [card.ability];
    const modal = abilities.map(modalAbilityClause).find(Boolean);
    if (modal) {
      const specs = modalAbilityTargetSpecs(modal) || [];
      const { min, max } = modalChoiceRange(modal, state, controller);

      // EDHREC cluster 401 — a mode that puts a card from a hand or graveyard
      // (Kastral, the Windcrested) resolves through the put's rung.
      const modePut = i => { const shape = zonePutShape({ effects: modal.modes[i]?.effects || [] }); return shape && !shape.pre.length ? shape.atom : null; };
      // EDHREC cluster 519 — a mode a rung serves whole (Insidious Fungus's
      // draw and land, Bow of Nylea's graveyard to the bottom): the item
      // becomes that mode and resolves again, through the rung.
      const asMode = (from, i) => {
        const chosen = { ...item, chosenModes: [i], card: { ...card, ability: modeRungAbility(modal, i), rulesText: modal.modes[i].text } };
        return resolveScriptedItem({ ...from, stack: (from.stack || []).map(entry => entry.instanceId === item.instanceId ? chosen : entry),
          logHistory: [...from.logHistory, `[Modal] "${original.name}": ${modal.modes[i].text}`] }, chosen, rawCtx);
      };
      // Step 2: modes already chosen, now resolve them.
      if (Array.isArray(item.chosenModes) && item.chosenModes.length === 1 && modePut(item.chosenModes[0]))
        return resolveZonePut(state, item, modePut(item.chosenModes[0]), { ctx });
      if (Array.isArray(item.chosenModes) && item.chosenModes.length === 1 && modeRungAbility(modal, item.chosenModes[0])) return asMode(state, item.chosenModes[0]);
      if (Array.isArray(item.chosenModes)) {
        const needsTarget = item.chosenModes.find(i => specs[i]);
        const chosenTarget = item.targetCardIds?.[0] || item.targetCardId || null;
        // EDHREC cluster 519 — a permanent the human named is held to the
        // chosen mode's spec ("target creature with flying"); one it does not
        // fit is no target, and that mode does nothing (CR 608.2b).
        const misfit = needsTarget !== undefined && chosenTarget && (specs[needsTarget].zone || 'battlefield') === 'battlefield' &&
          !legalTargetsForSpec(state, specs[needsTarget], original, controller).some(c => c.instanceId === chosenTarget);
        if (misfit) {
          const rest = item.chosenModes.filter(i => i !== needsTarget), skipped = { ...state, logHistory: [...state.logHistory,
            `[Fizzle] "${original.name}" mode “${modal.modes[needsTarget].text}” has no legal target and is skipped.`] };
          return { handled: true, state: rest.length ? applyModalAbility(skipped, modal, rest, {}, original, controller, ctx, card, popStack, modalEventCtx(item)) : popStack(skipped) };
        }
        const targetId = chosenTarget;
        if (needsTarget !== undefined && !targetId) {
          const spec = specs[needsTarget];
          const candidates = legalTargetsForSpec(state, spec, original, controller);
          if (candidates.length === 0) {
            // That mode does nothing; the others chosen with it still do (CR 608.2c).
            const rest = item.chosenModes.filter(i => i !== needsTarget), skipped = { ...state, logHistory: [...state.logHistory,
              `[Trigger] "${original.name}": no legal ${spec.hint} for the chosen mode — it does nothing.`] };
            return { handled: true, state: rest.length ? applyModalAbility(skipped, modal, rest, {}, original, controller, ctx, card, popStack, modalEventCtx(item)) : popStack(skipped) };
          }
          if (seatIsHuman(state, controller) && !ctx.skipTargeting) return { handled: false };
          if (seatIsAi(state, controller)) {
            const pick = modeAim(state, spec, modal.modes[needsTarget].effects, original, controller) || candidates[0];
            return { handled: true, state: applyModalAbility(state, modal, item.chosenModes,
              { [needsTarget]: pick.instanceId }, original, controller, ctx, card, popStack, modalEventCtx(item)) };
          }
        }
        const byMode = {};
        if (needsTarget !== undefined && targetId) byMode[needsTarget] = targetId;
        return { handled: true, state: applyModalAbility(state, modal, item.chosenModes,
          byMode, original, controller, ctx, card, popStack, modalEventCtx(item)) };
      }

      // Step 1: choose the modes.
      if (max > 0 && seatIsHuman(state, controller)) {
        const unavailable = modesWithoutTarget(state, modal.modes, specs, original, controller);
        const open = modal.modes.length - unavailable.length;
        if (!open) {
          const popped = popStack(state);
          return { handled: true, state: { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${original.name}": no mode has a legal target — nothing happens.`] } };
        }
        return {
          handled: true,
          requests: [{
            type: 'modal',
            forAbility: true,
            sourceCardName: original.name,
            min: Math.min(min, open), max: Math.min(max, open),
            modes: modal.modes.map(m => m.text),
            ...(unavailable.length ? { unavailable } : {})
          }]
        };
      }
      if (max > 0) {
        // The AI takes the first modes it can actually act on — the same bar
        // the modal SPELL heuristic is held to, and for the same reason: not
        // clever, but deterministic and never illegal.
        const chosen = [];
        const byMode = {};
        for (let i = 0; i < modal.modes.length && chosen.length < max; i++) {
          const spec = specs[i];
          if (spec) {
            const pick = modeAim(state, spec, modal.modes[i].effects, original, controller);
            if (!pick) continue;
            byMode[i] = pick.instanceId;
            chosen.push(i);
          } else if (modePut(i)) {
            if (zonePutPool(state, controller, modePut(i), original).length) chosen.push(i);
          } else if (modeRungAbility(modal, i)) {
            // EDHREC cluster 519 — a draw always acts; cards to put need a graveyard.
            if (modal.modes[i].effects[0].kind !== 'graveyardShuffle' || (state[zoneKey(controller, 'Graveyard')] || []).length) chosen.push(i);
          } else {
            const muts = toMutations({ effects: modal.modes[i].effects },
              { ...modalEventCtx(item), controller, sourceCard: original, targetId: null, state });
            // EDHREC cluster 317 — a mode whose only change is a life total
            // moved by zero acts on nothing (Astarion's Friends after no gain).
            if (muts.some(m => !(m.type === 'CHANGE_LIFE' && !m.amount))) chosen.push(i);
          }
        }
        if (chosen.length === 0) {
          const popped = popStack(state);
          return {
            handled: true,
            state: {
              ...popped,
              logHistory: [...popped.logHistory,
                `[Trigger] "${original.name}": no mode it can act on — nothing happens.`]
            }
          };
        }
        if (chosen.length === 1 && modePut(chosen[0])) return resolveZonePut({ ...state, logHistory: [...state.logHistory,
          `[Modal] "${original.name}": ${modal.modes[chosen[0]].text}`] }, item, modePut(chosen[0]), { ctx });
        if (chosen.length === 1 && modeRungAbility(modal, chosen[0])) return asMode(state, chosen[0]);
        return { handled: true, state: applyModalAbility(state, modal, chosen, byMode,
          original, controller, ctx, card, popStack, modalEventCtx(item)) };
      }
    }
  }

  // 0.6.2 G3 — a die roll and its outcome table (Component Pouch's
  // "{T}: Roll a d20").
  //
  // The result is LOGGED BEFORE anything resolves off it. A roll whose number
  // never appears is an outcome the player cannot check, and against an AI
  // opponent that is indistinguishable from cheating — so the log line is part
  // of the rung, not decoration on it.
  if ((card.isAbility || card.isTrigger) && card.rulesText) {
    // 0.7.3 S4 — a TRIGGER wrapper's rulesText is narrative (fallbackRules:
    // '"X" attacks. Triggered ability of …'), which parses no atoms, so the
    // roll is asked of the ORIGINAL card's compiled trigger for THIS event —
    // and only this event, so a dice card's unrelated trigger never rolls.
    const rollsHere = rollsDice(card)
      || (card.isTrigger && (card.ability?.effects || []).some(e => e.kind === 'rollDice'))
      || (card.isTrigger && !!card.originalCard && !!item.triggerContext?.eventType &&
        matchTriggeredAbilities(card.originalCard, item.triggerContext.eventType,
          { controller, subject: card.originalCard, subjectController: controller, state })
          .some(a => (a.effects || []).some(e => e.kind === 'rollDice')));
    const table = rollsHere ? diceTable(card.originalCard || card) : null;
    // One die only. No printed card in the corpus rolls several against a
    // table, and guessing whether they sum or count separately is the kind of
    // invention that reads as executable and plays wrong.
    // EDHREC cluster 529 — never a staged table: its rung (above) is the
    // only one that reads its head and its rows.
    if (table && table.count === 1 && !table.staged) {
      const label = card.originalCard?.name || card.name;
      // 0.7.19 — through `performRoll`, so a dice REPLACEMENT on the roller's
      // battlefield applies to the table cards too. Barbarian Class level 1
      // says "if you would roll one or more dice", and a rung that honoured it
      // for the inline shapes and not for Component Pouch would be claiming a
      // clause it only half executes. With no replacement out this is
      // `rollDice(1, sides)` and the first log line below is byte-identical to
      // the one 0.7.18 printed.
      const roll = performRoll(state, controller, table.sides, 1);
      const result = roll.kept[0];
      const row = diceRowFor(table, result);
      let next = popStack(state);
      next = {
        ...next,
        logHistory: [...next.logHistory,
          ...rollLogLines(roll, { controller, sides: table.sides, label }),
          `[Dice] ${result} — ${row ? row.text : 'no outcome for that result'}`]
      };
      // The roll happened before its outcome. A listener sacrificed by the
      // outcome still triggered from that roll; its trigger waits on the stack.
      next = emitEvent(next, { type: 'diceRolled', controller }, ctx).state;
      if (row?.keepSacrifice) {
        const shape = row.keepSacrifice;
        const audiences = /^each player\b/i.test(row.text) ? liveSeats(next) : opponentsOf(next, controller);
        const walked = askEachSeat(next, audiences, {
          decide: keepSacrificeDecide(shape, label),
          settle: keepSacrificeSettle({ shape, sourceCardName: label, controller,
            ctx: { ...ctx, resolvingCard: card }, pop: s => s }),
          resumeKey: KEEP_SACRIFICE_KEY, controller, mode: 'simultaneous'
        });
        if (!walked.request) return { handled: true, state: walked.state };
        const asked = walked.request;
        const { pool } = keepSacrificeFor(walked.state, asked.audience || 'player', shape);
        return { handled: true, state: { ...walked.state,
          pendingKeepSacrifice: { ...asked, sacrifice: Math.min(shape.sacrifice, pool.length),
            payload: { shape } } } };
      }
      if (row?.effects[0]?.kind === 'copySpell') {
        // "Copy that spell. You may choose new targets for the copy."
        const spellItem = findStackSpell(next, item.triggerContext?.payload?.stackInstanceId, item.instanceId);
        if (!isSpellEntry(spellItem)) return { handled: true, state: { ...next, logHistory: [...next.logHistory,
          `[Trigger] "${label}": the spell it would copy is no longer on the stack — it does nothing.`] } };
        const stamped = { ...item, card: { ...card, copyInstruction: { kind: 'nextCast', count: 1, original: spellItem } } };
        return resolveCopyInstruction({ ...next, stack: [...next.stack, stamped] }, stamped, ctx);
      }
      if (row && row.selfImpulse) {
        // 0.7.3 S4 — the tagged impulse row goes through the same builder the
        // G1 trigger rung uses, never through plain mutations: the stamp, the
        // window expiry and the log line stay one implementation.
        next = applyMutations(
          { ...next, logHistory: [...next.logHistory, `[Dice] "${label}": ${selfImpulseLog(row.selfImpulse, row.selfImpulse.amount)}`] },
          [selfImpulseMutation(row.selfImpulse, state, controller, label, row.selfImpulse.amount)],
          controller, { ...ctx, resolvingCard: card });
      } else if (row) {
        next = applyMutations(next,
          toMutations({ effects: row.effects }, { controller, sourceCard: card.originalCard || card, state: next, targetId: item.targetCardId }),
          controller, { ...ctx, resolvingCard: card });
      }
      return { handled: true, state: next };
    }
  }

  // 0.7.19 — the INLINE dice shapes: a roll whose consequence is the NEXT
  // SENTENCE of the same ability rather than a numbered outcome row.
  //
  // Reached only when `diceTable` said no, so Component Pouch, Chaos Channeler,
  // Earth-Cult Elemental and Danse Macabre never see this code — the table is
  // asked first and answers for all of them.
  //
  // ONE ROLL, ALWAYS, and the ordering is what guarantees it: the TARGET is
  // settled before the die is thrown (a rung that rolls and then returns
  // `handled: false` to ask for a target has thrown a die nobody will ever
  // see), and a shape that needs a player DECISION hands the number it already
  // rolled to the request rather than rolling again on re-entry. The caller
  // discards the state of a request-returning probe by design; only the request
  // survives, so anything the roll produced has to travel on it.
  if (card.isAbility || card.isTrigger) {
    const original = card.originalCard || card;
    let inlineAbility = null;
    if (card.isAbility && card.ability && soleInlineDiceShape(card.ability)) {
      inlineAbility = card.ability;
    } else if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
      // Matched for THIS event only, exactly as the table path above does:
      // a card with an unrelated second trigger must not roll for it.
      inlineAbility = matchTriggeredAbilities(original, item.triggerContext.eventType, {
        controller,
        subjectController: item.triggerContext.subjectController || controller,
        subject: item.triggerContext.subject || original,
        state
      }).find(a => soleInlineDiceShape(a)) || null;
    }
    // The table wins. Asked LAST because it recompiles the whole card and the
    // shape check above is what makes that question worth asking at all — but
    // it is still the one that decides: a card whose sentences somehow read as
    // both stays on the 0.6.2 path it already shipped with.
    const inline = (inlineAbility && !diceTable(original))
      ? soleInlineDiceShape(inlineAbility) : null;
    if (inline) {
      const label = original.name;
      const sourceSnap = { name: original.name, typeLine: original.typeLine || '', instanceId: original.instanceId };
      const kinds = inline.consumers.map(e => e.kind);
      const tuck = inline.consumers.find(e => e.kind === 'resultTuckTarget') || null;

      // --- the target, BEFORE the roll (CR 601.2c chose it at activation; this
      // is the re-check, and the AI's pick when the model supplied none).
      let targetId = item.targetCardIds?.[0] || item.targetCardId || null;
      if (tuck) {
        const spec = triggerTargetSpec(inlineAbility);
        if (spec) {
          const everywhere = allOf(state, 'Battlefield');
          if (targetId) {
            const t = everywhere.find(c => c.instanceId === targetId);
            const tSide = seatOfPermanent(state, targetId) || 'ai';
            if (!t || !spec.legal(t, computeStatics(state), state, controller, original) || !canTarget(original, controller, t, tSide, computeStatics(state))) targetId = null;
          }
          if (!targetId && seatIsAi(state, controller)) {
            // 3E — every live opponent's field, the policy's first.
            const st = computeStatics(state);
            for (const oppSide of opponentsByPreference(state, controller, 'wipe')) {
              const oppField = state[zoneKey(oppSide, 'Battlefield')] || [];
              const pick = oppField.find(c => spec.legal(c, computeStatics(state), state, controller, original) && canTarget(original, controller, c, oppSide, st));
              if (pick) { targetId = pick.instanceId; break; }
            }
          }
          if (!targetId && seatIsHuman(state, controller) && !ctx.skipTargeting) {
            // The ask-flow owns the question and re-enters here with the id
            // stamped. NOTHING has been rolled yet, which is the point.
            return { handled: false };
          }
        }
      }

      const roll = performRoll(state, controller, inline.sides, 1);
      const result = roll.kept[0];
      const rollLogs = rollLogLines(roll, { controller, sides: inline.sides, label });

      // ---------------------------------------------------------- Ebony Fly
      // "…you MAY have this artifact become an X/X …": a decision, so the
      // player is asked and the AI answers. The animation is built HERE, from
      // the number already rolled, and travels on the request as ready-made
      // mutations — `resultAnimateSelf` has no emitter and never will.
      if (kinds.length === 1 && kinds[0] === 'resultAnimateSelf') {
        const atom = inline.consumers[0];
        const animate = {
          type: 'ANIMATE_PERMANENT', cardIds: [original.instanceId],
          power: result, toughness: result,
          subtypes: atom.subtypes || [], flags: atom.keywords || []
        };
        const describe = `"${label}" becomes a ${result}/${result} ${[...(atom.subtypes || []), 'artifact creature'].join(' ')}` +
          `${(atom.keywords || []).length > 0 ? ` with ${atom.keywords.join(' and ')}` : ''} until end of turn (rolled ${result})`;
        const rollMutations = rollLogs.map(message => ({ type: 'LOG_MESSAGE', message }));
        if (seatIsHuman(state, controller)) {
          return {
            handled: true,
            requests: [{
              type: 'chooseOne',
              sourceCardName: label,
              // The numbers land BEFORE the question opens: the player chooses
              // knowing what they rolled, and the log records it either way.
              preMutations: rollMutations,
              labels: [describe, `Leave "${label}" a noncreature artifact`],
              optionMutations: [
                [animate, { type: 'DICE_ROLLED', controller }],
                [{ type: 'LOG_MESSAGE', message: `[Dice] "${label}": ${labelFor(controller)} declines the animation.` },
                  { type: 'DICE_ROLLED', controller }]
              ],
              min: 1, max: 1
            }]
          };
        }
        // The AI always takes it: a bigger body for free is why the ability is
        // printed, and unlike the may-gate's judged payoffs there is no side of
        // the board this can land on but its own.
        const popped = popStack(state);
        return {
          handled: true,
          state: applyMutations(
            { ...popped, logHistory: [...popped.logHistory, ...rollLogs, `[Dice] ${labelFor(controller)} takes it — ${describe}.`] },
            [animate, { type: 'DICE_ROLLED', controller }],
            controller, { ...ctx, resolvingCard: card })
        };
      }

      // Everything below is DETERMINISTIC: one pass, no request, no decision.
      const muts = [];
      const logs = [...rollLogs];
      let hopTo = null;   // 3E — the opponent a Curse hops to, stamped after the apply

      if(kinds[0]==='resultTokens')muts.push(...toMutations({effects:[{...inline.consumers[0].spec,amount:result}]},
        {state,controller,sourceCard:original}));
      if (kinds[0] === 'resultDraw') muts.push(...toMutations({ effects: [{ kind: 'draw', amount: result, who: 'you' }, ...inline.consumers.slice(1)] },
        { state, controller, sourceCard: original }));

      // EDHREC cluster 529 — "When you do, …, where X is the result": the
      // reflexive ability goes on the stack with the roll written in, and its
      // targets are chosen there, the number known (CR 603.12).
      if (kinds[0] === 'resultReflexive') {
        const payoff = rolledPayoffAtoms(inline.consumers[0].payoff, result);
        if (payoff) muts.push({ type: 'STACK_REFLEXIVE', controller, sourceCard: original,
          ability: { ...reflexivePayoffAbility(payoff, `When you do, ${inline.consumers[0].payoff.replace(/\bX\b/g, String(result))}.`), source: original.instanceId ?? null } });
      }

      if (kinds[0] === 'resultDoubleSubjectCounters') {
        const damage = item.triggerContext?.payload?.damageBySource ?? item.triggerContext?.payload?.damage;
        const subject = findPermanent(state, item.triggerContext?.subject?.instanceId)?.card;
        const count = subject ? normalizeCounters(subject)['+1/+1'] || 0 : 0;
        const qualifies = Number.isFinite(damage) && (result > damage || result === inline.consumers[0].alwaysOn);
        if (qualifies && count > 0) muts.push({ type: 'ADD_COUNTER', cardId: subject.instanceId,
          counterType: '+1/+1', amount: count });
        else logs.push(`[Dice] "${label}": ${qualifies ? 'no counters to double' : 'the roll does not qualify'}.`);
      }

      if (tuck) {
        if (!targetId) {
          logs.push(`[Dice] "${label}": no legal target — nothing is put into a library.`);
        } else {
          muts.push({ type: 'MOVE_CARD', cardId: targetId, to: 'library', position: result });
        }
      }

      if (kinds[0] === 'resultRevealHunt') {
        muts.push({
          type: 'REVEAL_UNTIL_MV', controller, cmc: result,
          matchType: inline.consumers[0].filter || 'creature'
        });
      }

      if (kinds[0] === 'resultDamageEnchanted') {
        // "that player" is the ENCHANTED player, a fact only the Aura's own
        // attachment knows — which is why this atom is rung-only rather than a
        // `damage` atom with an unreadable target phrase.
        const victim = isSeatId(original.attachedToPlayer) ? original.attachedToPlayer : null;
        if (!victim) {
          logs.push(`[Dice] "${label}" is attached to nobody — no damage is dealt.`);
        } else {
          muts.push({
            type: 'CHANGE_LIFE', target: victim, amount: -result,
            isDamage: true, sourceCard: sourceSnap, sourceSide: controller
          });
        }
        if (kinds.includes('curseHopRandom')) {
          // 3E — "attach this Aura to ANOTHER one of your opponents chosen at
          // random": a random LIVE opponent other than the enchanted one. With
          // a single opponent there is no other, so the Aura does not move —
          // CR-exact rather than an approximation, and said out loud, because
          // a clause that silently does nothing is indistinguishable from one
          // nobody implemented.
          const others = opponentsOf(state, controller).filter(s => s !== victim);
          if (others.length === 0) {
            logs.push(`[Dice] "${label}": no other opponent — the Aura stays attached.`);
          } else {
            hopTo = pickRandom(others);
            logs.push(`[Dice] "${label}" moves to ${labelFor(hopTo)}, chosen at random.`);
          }
        }
      }

      const popped = popStack(state);
      let next = applyMutations({ ...popped, logHistory: [...popped.logHistory, ...logs] },
        muts, controller, { ...ctx, resolvingCard: card });
      if (hopTo) {
        const auraKey = zoneKey(controller, 'Battlefield');
        next = {
          ...next,
          [auraKey]: (next[auraKey] || []).map(c => c.instanceId === original.instanceId
            ? { ...c, attachedToPlayer: hopTo, attachedToName: labelFor(hopTo) } : c)
        };
      }
      // The roll is an EVENT, emitted after its outcome — the same order the
      // table path above keeps, and the reason Barbarian Class's level-2
      // trigger sees the board the roll produced.
      next = emitEvent(next, { type: 'diceRolled', controller }, ctx).state;
      return { handled: true, state: next };
    }
  }

  // 0.7.19 — "Roll two dN and choose one result", then two consequences: one
  // sized by the chosen result and one by the other (Reckless Endeavor, Wild
  // Endeavor). A SPELL, and until now no spell item reached the dice rung at
  // all — which is why both cards compiled to three unreadable sentences.
  //
  // THE ROLL HAPPENS ONCE AND IS STAMPED. The player's choice needs a round
  // trip through the UI, and the stack item is the only thing that survives it
  // — so pass one rolls, logs, stamps `diceRolls` on the retained item and
  // asks; pass two reads the stamp back. Re-deriving here would give the player
  // a modal describing one pair of numbers and resolve a different pair.
  if (!card.isAbility && !card.isTrigger) {
    const spells = compiledSpellEffects(card);
    const shape = spells.length === 1 ? soleRollTwoChoose(spells[0]) : null;
    if (shape) {
      const label = card.name;
      const sourceSnap = { name: card.name, typeLine: card.typeLine || '', instanceId: card.instanceId };
      const describe = (atom, n) => {
        if (atom.kind === 'resultDamageEachCreature') return `${n} damage to each creature`;
        if (atom.kind === 'resultTokens') return `${n} ${atom.spec.subtype} token${n === 1 ? '' : 's'}`;
        return `${n} basic land${n === 1 ? '' : 's'} onto the battlefield tapped`;
      };
      const valueFor = (atom, chosenValue, otherValue) =>
        atom.fromResult === 'chosen' ? chosenValue : otherValue;

      const stamped = Array.isArray(item.diceRolls) && item.diceRolls.length === 2
        ? item.diceRolls : null;
      let kept = stamped;
      let rollLogs = [];
      if (!kept) {
        // Advantage-aware: Barbarian Class turns "roll two d12" into three dice
        // with the lowest ignored, and the CHOICE is made among the two kept.
        const roll = performRoll(state, controller, shape.sides, 2);
        kept = roll.kept;
        rollLogs = rollLogLines(roll, { controller, sides: shape.sides, label });
      }

      // Which of the two is the CHOSEN result. Index into `kept`.
      let pick = Array.isArray(item.chosenModes) ? item.chosenModes[0] : null;
      if (pick !== 0 && pick !== 1) pick = null;

      if (pick === null && seatIsHuman(state, controller)) {
        return {
          handled: true,
          requests: [{
            type: 'modal',
            forAbility: true,
            sourceCardName: label,
            min: 1, max: 1,
            // The rung has already rolled; the item keeps the numbers so the
            // re-entry cannot produce different ones, and the log records them
            // before the question is asked.
            stampOnItem: { diceRolls: kept },
            logs: rollLogs,
            modes: [0, 1].map(i => {
              const chosenValue = kept[i];
              const otherValue = kept[1 - i];
              return `Choose ${chosenValue} — ` + shape.order
                .map(a => describe(a, valueFor(a, chosenValue, otherValue))).join(', then ');
            })
          }]
        };
      }
      // The AI's policy: the HIGHER kept result goes to the first-printed
      // effect. Deterministic and never illegal, the bar every AI policy in
      // this file is held to — not clever, and the same answer every time.
      if (pick === null) {
        pick = kept[0] >= kept[1] ? 0 : 1;
        if (shape.order[0].fromResult === 'other') pick = 1 - pick;
      }
      const chosenValue = kept[pick];
      const otherValue = kept[1 - pick];

      const logs = [...rollLogs,
        `[Dice] "${label}": ${chosenValue} is chosen — ` +
        shape.order.map(a => describe(a, valueFor(a, chosenValue, otherValue))).join(', then ') + '.'];
      const muts = [];
      let searchCount = null;
      for (const atom of shape.order) {
        const n = valueFor(atom, chosenValue, otherValue);
        if (atom.kind === 'resultDamageEachCreature') {
          allOf(state, 'Battlefield')
            .filter(c => String(c.typeLine || '').toLowerCase().includes('creature'))
            .forEach(c => muts.push({
              type: 'DAMAGE_CREATURE', cardId: c.instanceId, amount: n,
              sourceName: label, sourceCard: sourceSnap, sourceSide: controller
            }));
        } else if (atom.kind === 'resultTokens') {
          if (n > 0) {
            muts.push(...toMutations({ effects: [{ ...atom.spec, amount: n }] },
              { controller, sourceCard: card, targetId: null, state }));
          }
        } else {
          searchCount = n;
        }
      }
      // The roll is an EVENT. Emitted after the outcome, the same order the
      // table path keeps — and for the search half it rides in `preMutations`
      // so it lands once the spell is already off the stack.
      muts.push({ type: 'DICE_ROLLED', controller });

      if (searchCount === null) {
        // `resolvingCard` is what puts the sorcery in its owner's graveyard —
        // the one disposal path, rather than a second copy of it here.
        const popped = popStack(state);
        const next = applyMutations(
          { ...popped, logHistory: [...popped.logHistory, ...logs] },
          muts, controller, { ...ctx, resolvingCard: card });
        return { handled: true, state: next };
      }

      // Wild Endeavor's second half. `min 0` is CR 701.19b — a search for cards
      // with a stated quality may legally find fewer, and that is the ONLY
      // reason the count may come up short here.
      if (seatIsHuman(state, controller)) {
        return {
          handled: true,
          requests: [{
            type: 'search', who: 'player',
            sourceCardName: label,
            cardFilter: { types: ['land'], basicOnly: true },
            preMutations: [...logs.map(message => ({ type: 'LOG_MESSAGE', message })), ...muts],
            optional: true,
            slotConfig: [{
              id: 'battlefield',
              label: `Onto the Battlefield (Tapped) — up to ${searchCount}`,
              count: searchCount, min: 0, tapped: true
            }]
          }]
        };
      }
      // The AI searches by policy: its cheapest basic lands, however many it
      // can find. Finding fewer is legal and is logged rather than passed over.
      const basics = ((state[zoneKey(controller, 'Library')] || [])
        .filter(c => matchesSearchFilter(c, { types: ['land'], basicOnly: true })))
        .slice(0, searchCount);
      const popped = popStack(state);
      const searchLogs = basics.length > 0
        ? [`[Dice] "${label}": ${labelFor(controller)} finds ${basics.map(c => `"${c.name}"`).join(', ')}.`]
        : [`[Dice] "${label}": ${labelFor(controller)} finds no basic land to put onto the battlefield.`];
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, ...logs, ...searchLogs] },
        [...muts,
          ...basics.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller, tapped: true })),
          { type: 'SHUFFLE_LIBRARY', controller }],
        controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }
  }

  // The Aura may have left with its host. Resolve from the recorded death,
  // never from a new attachment or a creature that returned afterward.
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType === 'dies') {
    const original = card.originalCard;
    const subject = item.triggerContext.subject;
    const abilities = card.ability ? [card.ability] : matchTriggeredAbilities(original, 'dies', {
      controller, subjectController: item.triggerContext.subjectController, subject, state
    });
    const ability = abilities.find(soleHostDeathImpulse);
    if (ability) {
      const shape = soleHostDeathImpulse(ability);
      if (!subject || !Number.isFinite(subject.lastKnownPower)) return declineWith(`"${original.name}": the departed creature's power is unavailable — nothing is exiled.`);
      const owner = ownerOf(subject, item.triggerContext.subjectController);
      if (isEliminated(state, owner)) return declineWith(`"${original.name}": the creature's owner has left the game — nothing is exiled.`);
      const amount = Math.max(0, subject.lastKnownPower);
      return { handled: true, state: applyMutations(popStack(state), [{
        type: 'EXILE_TOP', from: owner, amount,
        castPermission: { by: controller, maxMv: null, ...shape, sourceName: original.name }
      }], controller, { ...ctx, resolvingCard: card }) };
    }
  }

  // 0.6.0 E12b — Kotis, the Fangkeeper (COMMANDER #3): the same impulse
  // exile, with X read off the combat damage just dealt. That number lives
  // ONLY on the trigger's payload — the inline compiled path never
  // forwards it, which is why this shape has to be rung-served — and the
  // damaged player is the one whose library is exiled.
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    const original = card.originalCard;
    // The trigger's subject IS the card ("Whenever KOTIS deals combat
    // damage"), so the self-scope check gets the card itself — the
    // triggerContext snapshot is serializable and carries no instanceId,
    // which that check compares on. Same shape as the E7 rung.
    const kkAbilities = matchTriggeredAbilities(original, item.triggerContext.eventType, {
      controller, subjectController: controller, subject: original, state
    });
    const kkAbility = kkAbilities.find(a => soleImpulseExile(a)?.xFrom === 'damage' && decisionServedTrigger(a));
    if (kkAbility) {
      // 3E — "their library" is the DAMAGED player's: the payload's defender
      // (2C's resolver stamps it per pair), the sole opponent, or the
      // controller's choice among the attacked seats; a departed seat refuses.
      const dmg = defendingSeatFor(state, item, controller, {
        scope: 'damaged', sourceCardName: original.name, prompt: `"${original.name}" — choose the player it damaged`
      });
      if (dmg.state) return { handled: true, state: dmg.state };
      if (dmg.refused) return declineWith(`[Trigger] "${original.name}": ${dmg.refused} — nothing is exiled.`);
      const damaged = dmg.seat;
      const x = Math.max(0, parseInt(item.triggerContext.payload?.damage, 10) || 0);
      if (x > 0) return castFreeFromTop(state, item, damaged, x, `[Trigger] "${original.name}": ${x} combat damage was dealt.`, ctx);
      const popped = popStack(state);
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${original.name}": ${x} combat damage was dealt.`] },
        [{ type: 'LOG_MESSAGE', message: `[Trigger] "${original.name}": no damage was dealt — nothing is exiled.` }], controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }
  }

  // ── 0.7.19 — the impulse-exile cluster's TRIGGER arms. ────────────────────
  //
  // One `matchTriggeredAbilities` call, then each shape in turn. They share a
  // block because they share the same three facts (the original card, the
  // event, the payload) and because a second copy of that lookup is a second
  // place for the subject/controller pairing to be got wrong.
  //
  // Every one of them ends by STAMPING A PERMISSION, and a permission is the
  // one thing this engine cannot take back: the card is already in exile by
  // then. So the stamps are written here, in full, rather than defaulted —
  // `includeLands`, `free` and the expiry are each the difference between the
  // printed card and a strictly better one.
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    const original = card.originalCard;
    // 3E — "the opponent" is decided PER SHAPE below: every live opponent
    // for "each opponent's library" (Brainstealer — a set, like Etali's
    // "each player"), the damaged player for Fiend, every live opponent's
    // graveyard for N'ghathrod; Gonti's "target opponent" chooser lives in
    // the G2 look-pick rung.
    // EDHREC cluster 532 — a collapsed modal mode (Grenzo, Havoc Raiser's
    // second) is the item's own ability.
    const clusterAbilities = card.ability?.modeSlice ? [card.ability] : matchTriggeredAbilities(original, item.triggerContext.eventType, {
      controller, subjectController: controller, subject: original, state
    });
    const served = (fn) => clusterAbilities.find(a => fn(a) && decisionServedTrigger(a));

    // Dream Pillager — the self impulse whose count is the combat damage just
    // dealt. That number lives only on the payload, which is why the shape
    // refuses to hand it to the fixed-count arm below.
    const dpAbility = clusterAbilities.find(a =>
      soleSelfImpulse(a)?.fromDamage === true && decisionServedTrigger(a));
    if (dpAbility) {
      const shape = soleSelfImpulse(dpAbility);
      const x = Math.max(0, parseInt(item.triggerContext.payload?.damage, 10) || 0);
      if (asksImpulse(dpAbility, state, controller, x)) return impulseQuestion(original, x, [selfImpulseMutation(shape, state, controller, original.name, x)]);
      const popped = popStack(state);
      const next = applyMutations(
        {
          ...popped,
          logHistory: [...popped.logHistory, x === 0
            ? `[Trigger] "${original.name}": no damage was dealt — nothing is exiled.`
            : `[Trigger] "${original.name}": ${selfImpulseLog(shape, x)}`]
        },
        // The builder's own zero-guard emits the log-only mutation, so the two
        // branches stay one implementation (the E12b lesson about a stamp with
        // two authors).
        [selfImpulseMutation(shape, state, controller, original.name, x)],
        controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }

    // Etali's casts happen during this resolution. The parent stays on the
    // stack until the controller has finished casting, in their chosen order.
    const etAbility = served(soleEachImpulse);
    if (etAbility) {
      const shape = soleEachImpulse(etAbility);
      return resolveEachImpulse(state, item, shape, ctx);
    }

    // Brainstealer Dragon — EACH opponent's top card, playable for as long as
    // it stays exiled. NOT free (the card grants permission and waives
    // nothing), `includeLands` because it says PLAY, and NO expiry: this is
    // E12a's unbounded shape, and `castableFromExile` re-checks the zone at
    // every read so the stamp dies with the card leaving exile.
    // 3E — "each opponent's library" is a SET (§9.4: an emitter loop, never
    // a chooser and never a walk): one EXILE_TOP per live opponent in turn
    // order after the controller, a departed seat simply absent. The
    // two-seat line names the one opponent as it always did.
    // EDHREC cluster 58 — Ragavan: the Treasure, then the DAMAGED player's top
    // card exiled with a cast window for this trigger's controller (E12a's
    // stamp; `castableFromExile` reads it in the opponent's exile pile). The
    // damaged player is the trigger payload's defender; a seat that has left
    // gives up nothing, and the Treasure still lands.
    // EDHREC cluster 532 — Cunning Rhetoric: the same exile aimed at the
    // ATTACKING player. Its trigger is matched with the declaration it saw
    // (who attacked, whom), which the shared lookup above does not carry.
    const attackedAbility = item.triggerContext.eventType === 'attackDeclared' ? matchTriggeredAbilities(original, 'attackDeclared', {
      controller, subjectController: item.triggerContext.subjectController, subject: original, state, ...(item.triggerContext.payload || {})
    }).find(a => soleAttackerImpulse(a) && decisionServedTrigger(a)) : null;
    const dpiAbility = attackedAbility || served(soleDamagedPlayerImpulse);
    if (dpiAbility) {
      const shape = attackedAbility ? soleAttackerImpulse(dpiAbility) : soleDamagedPlayerImpulse(dpiAbility);
      const defender = attackedAbility ? item.triggerContext.subjectController : item.triggerContext.payload?.defender;
      const riders = shape.tokens.length ? toMutations({ effects: shape.tokens }, { controller, sourceCard: original, state }) : [];
      const popped = popStack(state);
      if (!isSeatId(defender) || isEliminated(state, defender)) {
        return { handled: true, state: applyMutations({ ...popped, logHistory: [...popped.logHistory,
          `[Trigger] "${original.name}": the ${attackedAbility ? 'attacking' : 'damaged'} player has left the game — nothing is exiled.`] }, riders, controller, { ...ctx, resolvingCard: card }) };
      }
      // EDHREC cluster 532 — Gonti, Night Minister: the one permitted is the
      // controller of the creature that dealt the damage (the event's
      // subject); gone from the game, nobody looks and nothing is exiled.
      const by = shape.bySubject ? item.triggerContext.subjectController : controller;
      if (!isSeatId(by) || isEliminated(state, by)) {
        return { handled: true, state: applyMutations({ ...popped, logHistory: [...popped.logHistory,
          `[Trigger] "${original.name}": the creature's controller has left the game — nothing is exiled.`] }, riders, controller, { ...ctx, resolvingCard: card }) };
      }
      // EDHREC cluster 399 — "for as long as it remains exiled" (Rev): no clock.
      const exile = { type: 'EXILE_TOP', from: defender, amount: shape.amount, ...(shape.faceDown ? { faceDown: true } : {}), castPermission: {
        by, maxMv: null, free: shape.free, includeLands: shape.verb === 'play', sourceName: original.name,
        // EDHREC cluster 532 — Grenzo, Havoc Raiser's any-color rider; Gonti,
        // Night Minister's any type, and its face-down card only `by` may look at.
        ...(shape.anyColor ? { anyColor: true } : {}), ...(shape.anyType ? { anyType: true } : {}), ...(shape.faceDown ? { faceDown: true } : {}),
        ...(shape.duration === 'unbounded' ? {} : { expiresAfterTurn: windowExpiry(state, by, shape.duration) }) } };
      const next = applyMutations({ ...popped, logHistory: [...popped.logHistory,
        `[Trigger] "${original.name}": ${labelFor(by)} ${shape.faceDown ? 'looks at' : 'exiles'} the top card of ${labelFor(defender)}'s library${shape.faceDown ? ', exiles it face down' : ''} and may ${shape.verb} it ${shape.duration === 'endOfTurn' ? 'this turn' : shape.duration === 'unbounded' ? 'for as long as it remains exiled' : 'until the end of its next turn'}.`] },
        [...riders, exile], controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }

    const bsAbility = served(soleOpponentImpulse);
    if (bsAbility) {
      const shape = soleOpponentImpulse(bsAbility);
      const opponents = opponentsOf(state, controller);
      if (opponents.length === 0) return declineWith(`[Trigger] "${original.name}": there is no opponent — nothing is exiled.`);
      const popped = popStack(state);
      const line = opponents.length === 1
        ? `[Trigger] "${original.name}": ${labelFor(opponents[0])} exiles the top card of their library.`
        : `[Trigger] "${original.name}": each opponent (${opponents.map(labelFor).join(', ')}) exiles the top card of their library.`;
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, line] },
        opponents.map(opponent => ({
          type: 'EXILE_TOP', from: opponent, amount: shape.amount,
          castPermission: {
            by: controller, maxMv: null, free: false, includeLands: true,
            sourceName: original.name,
            // Present only when printed, so a stamp without the rider is
            // bit-identical to every stamp that came before this release.
            ...(shape.anyColor ? { anyColor: true } : {})
          }
        })),
        controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }

    // Fiend of the Shadows — the damaged player exiles a card from THEIR HAND.
    //
    // Routed through the DISCARD mutation rather than a new one: that applier
    // already owns both answers to "which card leaves a hand" — the AI's shed
    // heuristic and the player's picker — and a second implementation of the
    // choice is the drift this project keeps finding. The destination and the
    // stamp ride the mutation as fields, so every existing DISCARD is unchanged.
    const fdAbility = served(soleThief);
    if (fdAbility) {
      const shape = soleThief(fdAbility);
      const fdPick = defendingSeatFor(state, item, controller, {
        scope: 'damaged', sourceCardName: original.name, prompt: `"${original.name}" — choose the player it damaged`
      });
      if (fdPick.state) return { handled: true, state: fdPick.state };
      if (fdPick.refused) return declineWith(`[Trigger] "${original.name}": ${fdPick.refused} — nothing is exiled.`);
      const damaged = fdPick.seat;
      const popped = popStack(state);
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${original.name}": ${labelFor(damaged)} exiles a card from their hand.`] },
        [{
          type: 'DISCARD', controller: damaged, amount: 1,
          destination: 'exile',
          castPermission: {
            by: controller, maxMv: null, free: false,
            includeLands: shape.includeLands, sourceName: original.name
          }
        }],
        controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }

    // Theater of Horrors — the upkeep exile plus its standing permission.
    //
    // NO expiry: the permission is unbounded in time and bounded by three live
    // CONDITIONS instead, all three carried on the stamp and all three answered
    // by `castableFromExile`. That is what keeps them honest — the conditions
    // are false at the moment this resolves (it is the upkeep, nobody has lost
    // life yet) and true later, so baking them in here would grant nothing.
    const thAbility = served(soleLinkedImpulse);
    if (thAbility) {
      const shape = soleLinkedImpulse(thAbility);
      const popped = popStack(state);
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${original.name}": ${labelFor(controller)} exiles the top card of their library — playable during their turn once an opponent has lost life.`] },
        [{
          type: 'EXILE_TOP', from: controller, amount: shape.amount,
          castPermission: {
            by: controller, maxMv: null, free: false,
            includeLands: shape.includeLands, sourceName: original.name,
            whileSourcePresent: original.instanceId,
            ...(shape.duringControllersTurn ? { duringTurnOf: controller } : {}),
            ...(shape.requiresOpponentLostLife ? { requiresOpponentLostLife: true } : {})
          }
        }],
        controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }

    // Captain N'ghathrod — take an artifact or creature that hit an opponent's
    // graveyard FROM THEIR LIBRARY this turn. The restriction is answered by
    // the `milledTurn` stamp MILL writes, compared against the CURRENT turn
    // ordinal; a card with no stamp was never milled and never qualifies.
    const ngAbility = served(soleStealMilled);
    if (ngAbility) {
      const shape = soleStealMilled(ngAbility);
      // 3E — "an opponent's graveyard" is EVERY live opponent's: the human's
      // pick spans them (`zones`; `zone` stays the first for every reader
      // that predates it), the AI takes the best across them.
      const gyKeys = opponentsOf(state, controller).map(s => zoneKey(s, 'Graveyard'));
      const now = turnOrdinal(state);
      const candidates = gyKeys.flatMap(k => (state[k] || []).filter(c =>
        c.milledTurn === now &&
        shape.filter.some(t => String(c.typeLine || '').toLowerCase().includes(t))));
      const popped = popStack(state);
      if (candidates.length === 0) {
        const next = applyMutations(
          { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${original.name}": nothing was milled from an opponent's library this turn — nothing is taken.`] },
          [], controller, { ...ctx, resolvingCard: card });
        return { handled: true, state: next };
      }
      if (seatIsHuman(state, controller)) {
        return {
          handled: true,
          requests: [{
            type: 'cardPick', zone: gyKeys[0],
            ...(gyKeys.length > 1 ? { zones: gyKeys } : {}),
            candidateIds: candidates.map(c => c.instanceId),
            count: 1, min: 1, action: 'returnToBattlefield',
            label: `put an artifact or creature card milled from the opponent's library this turn onto the battlefield under your control`,
            sourceCardName: original.name
          }]
        };
      }
      const best = [...candidates].sort((a, b) => (b.cmc || 0) - (a.cmc || 0))[0];
      const bestSeat = opponentsOf(state, controller).find(s => (state[zoneKey(s, 'Graveyard')] || []).includes(best));
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${original.name}": ${labelFor(controller)} takes "${best.name}" from ${labelFor(bestSeat)}'s graveyard.`] },
        // Control differs from ownership here on purpose; MOVE_CARD's
        // battlefield arm honours the explicit controller while `ownerOf` keeps
        // the owner stamp, so the card goes home when it dies (T2).
        [{ type: 'MOVE_CARD', cardId: best.instanceId, to: 'battlefield', controller }],
        controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }

    // Gonti, Lord of Luxury — the G2 look-pick aimed at the OPPONENT's library,
    // with the exiled pick carrying an unbounded, any-colour cast permission.
    const goAbility = served(soleOpponentLookSteal);
    if (goAbility) {
      const shape = soleOpponentLookSteal(goAbility);
      const goPick = chosenSeatFor(state, item, controller, {
        purpose: 'librarySteal', among: opponentsOf(state, controller), sourceCardName: original.name,
        prompt: `"${original.name}" — choose an opponent whose library to look at`
      });
      if (goPick.state) return { handled: true, state: goPick.state };
      if (goPick.refused) return declineWith(`[Trigger] "${original.name}": ${goPick.refused} — nothing to look at.`);
      const opponent = goPick.seat;
      const permission = {
        by: controller, maxMv: null, free: shape.free, includeLands: false,
        sourceName: original.name,
        ...(shape.anyColor ? { anyColor: true } : {}),
        ...(shape.anyType ? { anyType: true } : {}),
        faceDown: true
      };
      const popped = popStack(state);
      if (seatIsHuman(state, controller)) {
        return {
          handled: true,
          requests: [{
            type: 'lookPick',
            who: 'player',
            sourceCardName: original.name,
            amount: shape.amount,
            cardFilter: shape.filter,
            destination: 'exile',
            tapped: false,
            optional: false,
            hideawayOf: null,
            // 0.7.19 — the two new fields. `libraryOwner` is absent on every
            // request that came before, and its absence means "the controller's
            // own library", so every existing lookPick is bit-identical.
            libraryOwner: opponent,
            grantPermission: permission
          }]
        };
      }
      return {
        handled: true,
        state: resolveLookPick(popped, {
          ...shape, to: 'exile', sourceId: original.instanceId,
          libraryOwner: opponent, grantPermission: permission
        }, controller, original.name)
      };
    }

    // EDHREC cluster 532 — Thief of Sanity: the same look-pick at the library
    // of the player it damaged (the payload's defender, never a choice), the
    // pick exiled face down for its controller alone, the rest into that
    // player's graveyard. A human picks in the look-pick window; an engine
    // seat takes the most expensive card.
    const tsAbility = served(soleDamagedLookSteal);
    if (tsAbility) {
      const shape = soleDamagedLookSteal(tsAbility);
      const damaged = item.triggerContext.payload?.defender;
      if (!isSeatId(damaged) || isEliminated(state, damaged)) return declineWith(`[Trigger] "${original.name}": the damaged player has left the game — nothing to look at.`);
      const permission = { by: controller, maxMv: null, free: shape.free, includeLands: false, sourceName: original.name,
        ...(shape.anyColor ? { anyColor: true } : {}), ...(shape.anyType ? { anyType: true } : {}), faceDown: true };
      if (seatIsHuman(state, controller)) {
        return { handled: true, requests: [{ type: 'lookPick', who: 'player', sourceCardName: original.name, amount: shape.amount, cardFilter: shape.filter,
          destination: 'exile', tapped: false, optional: false, hideawayOf: null, libraryOwner: damaged, grantPermission: permission, restTo: 'graveyard' }] };
      }
      return { handled: true, state: resolveLookPick(popStack(state), { ...shape, to: 'exile', sourceId: original.instanceId, libraryOwner: damaged, grantPermission: permission },
        controller, original.name) };
    }
  }

  // 0.6.2 G2 — look at the top N, take at most one, bottom the rest.
  // Harald, King of Skemfar and Elvish Rejuvenator, both ETB triggers, both
  // silent in the HOUSE Elves deck until now.
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    const original = card.originalCard;
    const abilities = triggerAbilitiesFor(card, item, {
      controller, subjectController: controller, subject: original, state
    });
    // 0.7.19 — NARROWED to the finite-amount member: the cost-sized member
    // (amountFromCost) belongs to the activated rung below, and a trigger has
    // no payment to read an X from.
    const ability = abilities.find(a => Number.isFinite(soleLookPick(a)?.amount) && decisionServedTrigger(a));
    // "You may reveal an Elf card from among them": the card taken is public.
    const reveals = /\breveal\b/i.test(ability?.raw || ability?.effectText || '');
    const shape = ability ? { ...soleLookPick(ability), ...(reveals ? { reveal: true } : {}) } : null;
    if (shape) {
      const popped = popStack(state);
      if (seatIsHuman(state, controller)) {
        return {
          handled: true,
          requests: [{
            type: 'lookPick',
            who: 'player',
            sourceCardName: original.name,
            amount: shape.amount,
            cardFilter: shape.filter,
            destination: shape.to,
            tapped: shape.tapped,
            optional: shape.optional,
            ...(reveals ? { reveal: true } : {}),
            hideawayOf: shape.hideaway ? original.instanceId : null   // 0.7.7 W5
          }]
        };
      }
      return { handled: true, state: resolveLookPick(popped, { ...shape, sourceId: original.instanceId }, controller, original.name) };
    }
  }

  // Activated and loyalty look-picks use their printed finite count, or the
  // number of permanents actually tapped for an X cost (Belisarius Cawl).
  if (card.isAbility && card.ability && (soleLookPick(card.ability)?.amountFromCost === 'tappedCount'||Number.isFinite(soleLookPick(card.ability)?.amount))) {
    const original = card.originalCard || card;
    const shape = {...soleLookPick(card.ability),reveal:/\breveal\b/i.test(card.ability.effectText||'')};
    const x = shape.amount??(item.costPaid?.tapped || []).length;
    const popped = popStack(state);
    if (x === 0) {
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, `[Ability] "${original.name}": X=0 — nothing to look at.`] },
        [], controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }
    if (seatIsHuman(state, controller)) {
      return {
        handled: true,
        requests: [{
          type: 'lookPick',
          who: 'player',
          sourceCardName: original.name,
          amount: x,
          cardFilter: shape.filter,
          destination: shape.to,
          tapped: shape.tapped,
          optional: shape.optional,
          reveal:shape.reveal,
          hideawayOf: null
        }]
      };
    }
    return {
      handled: true,
      state: resolveLookPick(popped, { ...shape, amount: x, sourceId: original.instanceId }, controller, original.name)
    };
  }

  // 0.7.19 — Chaos Wand's dig. An ACTIVATED ability, so it is served beside its
  // sibling above rather than in the trigger block.
  //
  // "Target opponent" is not asked: the app seats exactly two players, so there
  // is one legal choice and offering it would be a click for nothing. The
  // permission is FREE and closes at end of turn — printed, it lasts only for
  // that resolution, and the turn is the narrowest window this engine has (the
  // H2 precedent). `onLapse` is what stops the uncast card sitting in exile
  // forever: the end-of-turn sweep bottoms it instead of merely unstamping it.
  if (card.isAbility && card.ability && soleChaosDig(card.ability) && decisionServedActivated(card.ability)) {
    const original = card.originalCard || card;
    // 3E — "target opponent" is the controller's choice at a pod; the one
    // opponent (never asked) at two players.
    // Play report 2026-11-29 — and the opponent a model seat named as it
    // activated, while that player is still a live opponent.
    const cwNamed = isSeatId(item.targetCardId) && !isEliminated(state, item.targetCardId) &&
      opponentsOf(state, controller).includes(item.targetCardId) ? item.targetCardId : null;
    const cwPick = cwNamed ? { seat: cwNamed } : chosenSeatFor(state, item, controller, {
      purpose: 'librarySteal', among: opponentsOf(state, controller), sourceCardName: original.name,
      prompt: `"${original.name}" — choose an opponent`
    });
    if (cwPick.state) return { handled: true, state: cwPick.state };
    if (cwPick.refused) return declineWith(`[Ability] "${original.name}": ${cwPick.refused} — nothing happens.`);
    const opponent = cwPick.seat;
    // CR 608.2g — the card is cast while the ability resolves or not at all,
    // and what was not cast goes to the bottom of that library.
    const next = resolveFindCast({ ...state, logHistory: [...state.logHistory, `[Ability] "${original.name}": ${labelFor(opponent)} digs for an instant or sorcery.`] },
      item, { find: 'exileUntil', until: 'instantSorcery', owner: opponent }, ctx);
    return { handled: true, state: next.pendingResolutionCast && seatIsAi(next, controller) ? resolveAutomaticCastChoice(next, ctx) : next };
  }

  if (card.isAbility && card.ability) {
    const shape = soleSelfImpulse(card.ability);
    if (shape && !shape.fromX && !shape.fromDamage) return {handled:true,state:applyMutations(popStack(state),
      [...(shape.shuffleFirst?[{type:'SHUFFLE_LIBRARY',controller}]:[]),selfImpulseMutation(shape,state,controller,card.originalCard?.name||card.name,shape.amount,card.originalCard?.instanceId||null)],
      controller,{...ctx,resolvingCard:card})};
  }

  // 0.6.2 G1 — the SELF impulse with a window (Prosper's Mystic Arcanum,
  // Light Up the Stage). Exile the top N of your OWN library and stamp a
  // permission that CLOSES — the expiry is computed here because only the
  // live state knows which turn it is and whose it is.
  if (card.isTrigger && card.originalCard && item.triggerContext?.eventType) {
    const original = card.originalCard;
    // EDHREC cluster 183 — the event's own subject (Sword of Forge and
    // Frontier's equipped creature), the listener only when none was stamped.
    const abilities = triggerAbilitiesFor(card, item, {
      controller, subjectController: controller, subject: item.triggerContext.subject || original, state
    });
    // Fixed counts only: a trigger carries no spell X, so an X-count member
    // has nothing to read and is refused rather than silently exiling zero.
    const ability = abilities.find(a => soleSelfImpulse(a)?.fromX === false && decisionServedTrigger(a));
    const shape = ability ? soleSelfImpulse(ability) : null;
    if (shape) {
      const popped = popStack(state);
      // EDHREC cluster 532 — Dragonhawk, Fate's Tempest: the count as the
      // trigger resolves, and the cards linked to THIS resolution (the stack
      // item's id) for the damage at its controller's next end step — the
      // one after this, when it resolves during their own end step.
      const amount = shape.countFrom ? Math.max(0, Number(resolveXAmount(shape.countFrom, { state, controller, sourceCard: original })) || 0) : shape.amount;
      // What the permanent exiled is remembered for "cards exiled with" it, and for "until you exile another card with this enchantment" (Furious Rise).
      const linked = ['unbounded', 'untilSourceExilesAnother'].includes(shape.duration);
      const burn = shape.delayed?.kind === 'delayedExiledBurn' && amount > 0 ? shape.delayed : null;
      if (asksImpulse(ability, state, controller, amount) && !burn && !shape.extraLand && !shape.tail)
        return impulseQuestion(original, amount, [selfImpulseMutation(shape, state, controller, original.name, amount, linked ? original.instanceId : null)]);
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, `[Trigger] "${original.name}": ${selfImpulseLog(shape, amount)}`] },
        [selfImpulseMutation(shape, state, controller, original.name, amount, burn ? item.instanceId : linked ? original.instanceId : null),
          ...(burn ? [{ type: 'SCHEDULE_DELAYED_DEPARTURE', record: { action: 'exiledWithBurn', ownEnd: true, controller, exiledWith: item.instanceId,
            sourceName: original.name, amount: burn.amount, source: { instanceId: original.instanceId, enteredAt: original.enteredAt ?? null, snapshot: original },
            ...(state.currentPhase === 'end' ? { after: endStepKeyOf(state, controller) } : {}) } }] : []),
          // EDHREC cluster 183 — Sword of Forge and Frontier's extra land.
          ...(shape.extraLand ? [{ type: 'EXTRA_LAND_DROP', controller, amount: shape.extraLand }] : []),
          ...(shape.tail ? toMutations({ effects: exiledTailFor(state, controller, shape) }, { state, controller, sourceCard: original }) : [])],
        controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }
  }

  if (!card.isAbility && !card.isTrigger) {
    const selfSpells = compiledSpellEffects(card);
    // EDHREC cluster 323 — and a pump paragraph before it (Blazing Crescendo).
    const shape = spellSelfImpulse(selfSpells);
    if (shape && !shape.fromDamage) {
      // Commune with Lava: X is the spell's own X, which only the stack item
      // knows — the same read the E12a rung below makes.
      const amount = shape.fromX ? Math.max(0, parseInt(card.xValue, 10) || 0) : shape.amount;
      // 0.7.19 — Ignite the Future's graveyard rider. `item.exileOnResolve` is
      // stamped by BOTH cast paths on a flashback cast and on nothing else, so
      // it IS the "this spell was cast from a graveyard" bit — reading a second
      // source for the same fact is how the two would drift.
      //
      // The free-ness is folded into the SHAPE handed to the one builder rather
      // than being applied here, so the stamp keeps having a single author.
      const free = shape.free || (shape.freeIfGraveyard === true && !!item.exileOnResolve);
      const live = free === shape.free ? shape : { ...shape, free };
      // EDHREC cluster 295 — Haste Magic's pump, at the spell's target first;
      // a target gone, the spell does not resolve (CR 608.2b).
      const leadTarget = shape.lead ? findPermanent(state, item.targetCardId) : null;
      if (shape.lead && (!leadTarget || (Object.hasOwn(item, 'targetEnteredAt') && (leadTarget.card.enteredAt ?? null) !== item.targetEnteredAt)))
        return declineWith(`[Fizzle] "${card.name}" has no legal target and does not resolve.`);
      const leadMuts = shape.lead ? toMutations({ effects: shape.lead }, { controller, sourceCard: card, targetId: item.targetCardId, state }) : [];
      const popped = popStack(state);
      const next = applyMutations(
        {
          ...popped,
          logHistory: [...popped.logHistory,
            `[Stack Resolve] "${card.name}" resolves — ${selfImpulseLog(live, amount)}`,
            ...(free && !shape.free
              ? [`[Flashback] "${card.name}" was cast from a graveyard — those cards may be played without paying their mana costs.`]
              : [])]
        },
        [...leadMuts, selfImpulseMutation(live, state, controller, card.name, amount, shape.delayed ? card.instanceId : null),
          // EDHREC cluster 323 — Glimpse the Impossible's end step, linked to what it exiled.
          ...(shape.delayed ? [{ type: 'SCHEDULE_DELAYED_DEPARTURE', record: { action: 'exiledWithToGraveyardTokens', controller, exiledWith: card.instanceId,
            sourceName: card.name, token: shape.delayed.token, ...(state.currentPhase === 'end' ? { after: endStepKeyOf(state, controller) } : {}) } }] : []),
          // EDHREC cluster 187 — the spell's own riders (Escape to the Wilds, Inspired Tinkering).
          ...(shape.extraLand ? [{ type: 'EXTRA_LAND_DROP', controller, amount: shape.extraLand }] : []),
          ...(shape.tail ? toMutations({ effects: shape.tail }, { state, controller, sourceCard: card }) : [])],
        controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }
  }

  // 0.7.19 — Apex of Power. The impulse above plus ten mana of ONE COLOUR if
  // the spell was cast from hand.
  //
  // `item.castFrom` is stamped by both cast paths; a stack item without it (a
  // hand-built fixture, a resumed save from before this release) reads as NOT
  // from hand, which is the narrowing direction — the impulse still happens and
  // the ritual does not.
  //
  // Exile first, then choose the mana color with those cards visible. The
  // continuation grants only mana, so answering cannot exile a second batch.
  if (!card.isAbility && !card.isTrigger) {
    const apex = soleApexShape(compiledSpellEffects(card));
    if (apex) {
      const impulseMut = selfImpulseMutation(apex.impulse, state, controller, card.name, apex.impulse.amount);
      const fromHand = item.castFrom === 'hand';
      const popped = popStack(state);
      const baseLog = `[Stack Resolve] "${card.name}" resolves — ${selfImpulseLog(apex.impulse, apex.impulse.amount)}`;
      if (!fromHand) {
        const next = applyMutations(
          { ...popped, logHistory: [...popped.logHistory, baseLog,
            `"${card.name}" was not cast from a hand — no mana is added.`] },
          [impulseMut], controller, { ...ctx, resolvingCard: card });
        return { handled: true, state: next };
      }
      if (seatIsAi(state, controller)) {
        const pick = preferredManaColor(state, controller);
        const next = applyMutations(
          { ...popped, logHistory: [...popped.logHistory, baseLog,
            `${labelFor(controller)} adds ${apex.mana} {${pick}} from "${card.name}".`] },
          [impulseMut, { type: 'ADD_MANA', controller, mana: { [pick]: apex.mana } }],
          controller, { ...ctx, resolvingCard: card });
        return { handled: true, state: next };
      }
      return {
        handled: true,
        state: applyMutations(state,[impulseMut],controller,{...ctx,deferStateBasedActions:true}),
        requests: [{
          type: 'chooseOne', who: controller, audience:controller, controller, sourceCardName: card.name,
          min: 1, max: 1,
          labels: APEX_COLORS.map(sym => `Add ${apex.mana}×{${sym}}`),
          resumeKey:'apexMana',remainingSeats:[],answers:[],payload:{item,amount:apex.mana}
        }]
      };
    }
  }

  // 0.6.0 E12a — the impulse exile (Villainous Wealth): the target
  // opponent exiles the top X of their library and the CASTER may cast the
  // cheap ones for free. X is the spell's own X, which only the stack item
  // knows. No duration is printed, so they are cast now, as the spell
  // resolves, or not at all (CR 608.2g).
  if (!card.isAbility && !card.isTrigger) {
    const impulseSpells = compiledSpellEffects(card);
    if (impulseSpells.length === 1 && soleImpulseExile(impulseSpells[0])?.xFrom === 'spellX') {
      const x = Math.max(0, parseInt(card.xValue, 10) || 0);
      // 3E — "target opponent": the controller's choice at a pod.
      const vwPick = chosenSeatFor(state, item, controller, {
        purpose: 'exileTop', among: opponentsOf(state, controller), sourceCardName: card.name,
        prompt: `"${card.name}" — choose an opponent`
      });
      if (vwPick.state) return { handled: true, state: vwPick.state };
      if (vwPick.refused) return declineWith(`[Stack Resolve] "${card.name}": ${vwPick.refused} — nothing is exiled.`);
      const opponent = vwPick.seat;
      if (x > 0) return castFreeFromTop(state, item, opponent, x, `[Stack Resolve] "${card.name}" resolves (X=${x}).`, ctx);
      const popped = popStack(state);
      const next = applyMutations(
        { ...popped, logHistory: [...popped.logHistory, `[Stack Resolve] "${card.name}" resolves (X=${x}).`] },
        [{ type: 'LOG_MESSAGE', message: `"${card.name}" resolves with X=0 — nothing is exiled.` }], controller, { ...ctx, resolvingCard: card });
      return { handled: true, state: next };
    }
  }

  // Compiled MODAL spells (0.3.4 V4). Like search, this resolves through a
  // request: the player picks modes, the AI picks heuristically.
  if (!card.isAbility && !card.isTrigger) {
    const modal = soleModalClause(card);
    if (modal) {
      // Modes and per-mode targets chosen AT CAST TIME (CR 601.2b) ride the
      // stack item. Resolve them here, mode by mode: a targeted mode whose
      // target is now gone or illegal is DROPPED (CR 608.2b applies per
      // target), the rest still resolve. The whole-spell fizzle — every
      // target illegal — was already handled by allTargetsInvalid above.
      if (Array.isArray(item.chosenModes)) {
        const specs = modalTargetSpecs(card) || [];
        const targetsByMode = {};
        const live = [];
        const droppedTexts = [];
        item.chosenModes.forEach(i => {
          const spec = specs[i];
          if (!spec) { live.push(i); return; }       // untargeted mode
          const chosen = (item.modeTargets || []).filter(t => t.mode === i);
          // EDHREC cluster 509 — a slotted mode (a fight) keeps each target in
          // its printed place, null where it is no longer legal.
          if (spec.slots) {
            const kept = chosen.map((t, k) => modalRecordLegal(state, modeSlotSpec(spec, k), card, controller, t) ? t.targetId : null);
            targetsByMode[i] = kept;
            if (kept.some(Boolean)) live.push(i); else droppedTexts.push(modal.modes[i]?.text || `mode ${i + 1}`);
            return;
          }
          const legal = chosen.filter(t => modalRecordLegal(state, spec, card, controller, t)).map(t => t.targetId);
          targetsByMode[i] = spec.max !== undefined ? legal : legal[0];
          if (legal.length || (!chosen.length && spec.min === 0)) live.push(i);
          else droppedTexts.push(modal.modes[i]?.text || `mode ${i + 1}`);
        });
        // EDHREC cluster 530 — a modal whose chosen modes are carried out one
        // after another (a mode that chooses as it happens, or a budget of
        // modes): each is one CHOSEN_MODE, in printed order (CR 700.2), which
        // the applier reads against the board the modes before it left (CR
        // 608.2c). A step that asks a human parks the rest behind its
        // question; the spell is put away after its last mode.
        if (modal.sequence) {
          const popped = popStack(state);
          const next = applyMutations({ ...popped, logHistory: [...popped.logHistory,
            ...droppedTexts.map(t => `[Fizzle] "${card.name}" mode “${t}” loses its target and is skipped.`)] },
          sequencedModeMutations(modal, live, { controller, sourceCard: card }, targetsByMode), controller,
          { ...ctx, resolvingCard: card, forceStackTriggers: true, deferTriggerAnnouncement: true });
          return { handled: true, state: next.pendingResolutionChoice ? next : orderNewControllerTriggers(orderSimultaneousTriggers(next, popped.stack), popped.stack) };
        }
        const decision = resolveOpponentImpulseChoice(state,item,modal,live,targetsByMode,ctx);
        if (decision.handled) return decision;
        // EDHREC cluster 135 — a search mode (Thirsting Roots, Insatiable
        // Avarice). A human searches through the ordinary search request, and
        // the modes after it ride that request to run once the card is found
        // (the credit rule keeps the search first); an engine seat searches by
        // policy inline.
        const searchIndex = live.find(i => modeSearchSpec(modal.modes[i]));
        if (searchIndex !== undefined && seatIsHuman(state, controller)) {
          const after = modalMutations(modal, live.filter(i => i > searchIndex), { controller, sourceCard: card, state }, targetsByMode);
          return { handled: true, requests: [humanSearchRequest({ spec: modeSearchSpec(modal.modes[searchIndex]), seat: controller, controller,
            sourceName: card.name, ctx, state,
            preMutations: droppedTexts.map(t => ({ type: 'LOG_MESSAGE', message: `[Fizzle] "${card.name}" mode “${t}” loses its target and is skipped.` })),
            afterSearchEffects: after.length ? [{ kind: 'presetMutations', mutations: after }] : [] })] };
        }
        const mutations = modalMutations(modal, live,
          { controller, sourceCard: card, state, policySearch: true }, targetsByMode);
        const popped = popStack(state);
        const dropLogs = droppedTexts.map(t =>
          `[Fizzle] "${card.name}" mode “${t}” loses its target and is skipped.`);
        // Death triggers caused by an earlier mode wait until the entire
        // spell finishes. Their newly created creatures cannot receive the
        // final counter mode as though the trigger had already resolved.
        const orderedCounters=modal.modes.some(mode=>mode.effects.some(e=>e.kind==='playerCreatureCounters'));
        const next = applyMutations(
          { ...popped, logHistory: [...popped.logHistory, ...dropLogs] },
          mutations, controller, { ...ctx, resolvingCard: card,
            ...(orderedCounters?{forceStackTriggers:true,deferTriggerAnnouncement:true}:{}),
            simultaneousDamage: live.some(i => modal.modes[i].effects.some(e => e.kind === 'massDamage')) });
        return { handled: true, state: orderedCounters?
          orderNewControllerTriggers(orderSimultaneousTriggers(next,popped.stack),popped.stack):next };
      }
      const { min, max } = modalChoiceRange(modal, state, controller);
      if (max > 0) {
        if (seatIsHuman(state, controller)) {
          return {
            handled: true,
            requests: [{
              type: 'modal',
              sourceCardName: card.name,
              min, max,
              // EDHREC cluster 530 — a budget of modes rides the question.
              ...(modal.budget ? { budget: { total: modal.budget, prices: modal.modes.map(m => m.price), groups: modal.modes.map(m => m.repeatOf) } } : {}),
              modes: modal.modes.map(m => m.text)
            }]
          };
        }
        // The AI takes the first N modes it can actually act on, aiming each
        // TARGETED mode at its own legal target on the opponent's side (first
        // legal, skipping permanents another mode already took — CR 601.2c).
        // One shared targetId used to aim every destroy mode at the same
        // permanent and "destroy" it once per mode. Not clever, but
        // deterministic and never illegal — the same bar the tutor heuristic
        // is held to. This path serves items cast WITHOUT cast-time modes
        // (a modeless model cast, older saves); dummyAi and the schema now
        // supply chosenModes, which resolve in the branch above.
        const specs = modalTargetSpecs(card) || [];
        // 3E — every live opponent's field, the policy's first.
        const oppSides = opponentsByPreference(state, controller, 'wipe');
        const taken = new Set();
        const chosen = [];
        const targetsByMode = {};
        for (let i = 0; i < modal.modes.length && chosen.length < max; i++) {
          const spec = specs[i];
          // EDHREC cluster 530 — never past a budget of modes.
          if (!modalBudgetLegal(modal, [...chosen, i])) continue;
          if (spec) {
            const modalStatics = computeStatics(state);
            let target = null;
            for (const oppSide of oppSides) {
              target = (state[zoneKey(oppSide, 'Battlefield')] || []).find(c => !taken.has(c.instanceId) &&
                spec.legal(c, computeStatics(state), state, controller, card) && canTarget(card, controller, c, oppSide, modalStatics)) || null;
              if (target) break;
            }
            if (!target) continue;
            taken.add(target.instanceId);
            targetsByMode[i] = target.instanceId;
            chosen.push(i);
          } else {
            // EDHREC cluster 135 — through the adapters too (an impulse or a
            // search mode), as the chosen-modes branch resolves them.
            const muts = modalMutations(modal, [i], { controller, sourceCard: card, targetId: null, state, policySearch: true });
            if (muts.length > 0) chosen.push(i);
          }
        }
        // EDHREC cluster 530 — a sequenced modal's modes one after another, here too.
        const mutations = modal.sequence ? sequencedModeMutations(modal, chosen, { controller, sourceCard: card }, targetsByMode) : modalMutations(modal, chosen,
          { controller, sourceCard: card, targetId: null, state, policySearch: true }, targetsByMode);
        const popped = popStack(state);
        const next = applyMutations(popped, mutations, controller, { ...ctx, resolvingCard: card });
        return {
          handled: true,
          state: {
            ...next,
            logHistory: [...next.logHistory,
              `[Modal] "${card.name}": ${labelFor(controller)} chooses ${chosen.map(i => `“${modal.modes[i].text}”`).join(' and ') || 'nothing'}.`]
          }
        };
      }
    }
  }

  // Compiled SEARCH / tutors (0.3.4 V1). Sits above the other compiled rungs
  // because a search is not a mutation: the player picks a card, so it returns
  // a `request` and the existing LibrarySearchModal plumbing finishes the job —
  // the same mechanism the named registry tutors have used since 0.2.x.
  //
  // The AI has no modal, so it resolves right here against its own library.
  {
    const searchAbilities = (card.isAbility || card.isTrigger) && card.ability
      ? [card.ability]
      : card.isTrigger && card.originalCard && item.triggerContext?.eventType
        ? matchTriggeredAbilities(card.originalCard, item.triggerContext.eventType, {
          ...item.triggerContext, controller, state,
          subjectController: item.triggerContext.subjectController || controller,
          subject: item.triggerContext.subject || card.originalCard
        })
        // EDHREC cluster 139 — an overloaded search spell resolves from its
        // overloaded text (Winds of Abandon), as the generic spell rung does.
        : (!card.isAbility && !card.isTrigger ? (card.isOverloaded ? (overloadEffects(card) || []) : compiledSpellEffects(card)) : []);
    let spec = soleSearchSpec(searchAbilities);
    // EDHREC cluster 314 — Demonic Counsel's delirium: the search printed as
    // "instead" replaces this one when its condition holds as it resolves.
    if (spec?.insteadIf) { const { condition } = spec.insteadIf;
      const holds = condition.atResolution ? evaluateCondition(state, condition, controller, card) : staticConditionHolds(condition, state, controller);
      if (holds) spec = { ...spec, ...spec.insteadIf.spec, insteadIf: undefined }; }
    if (spec?.onlyIfLandsAtMost !== undefined) {
      const statics = computeStatics(state), lands = (state[zoneKey(controller, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bland\b/i.test(effectiveTypeLine(c, statics))).length;
      if (lands > spec.onlyIfLandsAtMost) return declineWith(`"${card.name}": ${labelFor(controller)} controls ${lands} lands, more than ${spec.onlyIfLandsAtMost}, and searches for nothing.`);
    }
    // EDHREC cluster 140 — "mana value equal to 1 plus the sacrificed
    // creature's mana value" (Birthing Pod, Neoform, Oswald): exact, off the
    // one paid record; no record is no search.
    if (spec?.filter?.mvExact === 'X') {
      const paid = item.costPaid?.sacrificed, mv = Number(paid?.[0]?.manaValue ?? paid?.[0]?.cmc);
      if (spec.filter.mvFromSacrifice == null || paid?.length !== 1 || !Number.isFinite(mv)) return {handled:false};
      spec = {...spec,filter:{...spec.filter,mvExact:Math.max(0,mv + spec.filter.mvFromSacrifice)}};
    }
    // … and "shares a creature type with the sacrificed creature" (Pyre of Heroes): its types as it last
    // existed (CR 608.2h). One without a creature type shares none, and no card is found.
    if (spec?.filter?.sharesTypeWithSacrificed) {
      const paid = item.costPaid?.sacrificed, types = paid?.length === 1 ? creatureTypeNames(paid[0]) : [];
      spec = {...spec,filter:{...spec.filter,sharesTypeWithSacrificed:undefined,subtypes:types.length?types.map(t=>t.toLowerCase()):['no creature type']}};
    }
    // EDHREC cluster 494 — "less than Sisay's power": its power now, or as it
    // last existed; the cap one below it.
    if (spec?.filter?.mvBelowSourcePower) {
      const src = card.originalCard || card, live = findPermanent(state, src.instanceId)?.card;
      const power = live ? effectiveStats(state, live).power : Number(src.power) || 0;
      spec = { ...spec, filter: { ...spec.filter, mvBelowSourcePower: undefined, mvMax: Math.max(-1, power - 1) } };
    }
    // EDHREC cluster 314 — a cap counted as it resolves (Beseech the Queen's
    // lands, Grim Servant's devotion to black).
    if (spec?.filter?.mvMaxCount) spec = { ...spec, filter: { ...spec.filter, mvMaxCount: undefined,
      mvMax: Math.max(0, Number(evaluateCount(spec.filter.mvMaxCount, state, controller, { statics: computeStatics(state) })) || 0) } };
    if (spec?.filter?.mvMax === 'X') {
      const paid = item.costPaid?.sacrificed;
      if (spec.filter.mvFromSacrifice != null && (paid?.length !== 1 || !Number.isFinite(paid[0].manaValue))) return {handled:false};
      spec = {...spec,filter:{...spec.filter,mvMax:spec.filter.mvFromSacrifice != null
        // EDHREC cluster 229 — an ability's X rides the stack item (Tezzeret the Seeker's −X).
        ? Math.max(0,paid[0].manaValue + spec.filter.mvFromSacrifice) : Math.max(0,Number(card.isAbility ? item.xValue : card.isTrigger ? card.originalCard?.entryX ?? card.originalCard?.xValue : card.xValue)||0)}};
    }
    // EDHREC cluster 510 — the spell's own lands sacrificed before its search
    // (Planar Engineering, Scapeshift; engine/landSacrificeSearch.js): chosen
    // now, sacrificed as the search's first pre-atoms. Scapeshift's "that
    // many" is how many went; none went is a search for none, then the shuffle.
    let landSacrifice = [];
    if (spec?.sacrificeFirst) {
      const chosen = landSacrificeChoice(state, item, controller, { ...spec.sacrificeFirst, searchFilter: spec.filter });
      if (chosen.state) return { handled: true, state: chosen.state };
      landSacrifice = chosen.mutations;
      if (spec.amount === 'thatMany' && !chosen.ids.length) return { handled: true, state: applyMutations(popStack(state),
        [...landSacrifice, { type: 'LIBRARY_SEARCHED', controller }, { type: 'SHUFFLE_LIBRARY', controller }], controller, { ...ctx, resolvingCard: card }) };
      if (spec.amount === 'thatMany') spec = { ...spec, amount: chosen.ids.length };
    }
    // EDHREC cluster 166 — "up to that many" (The Earth King): the count the
    // trigger's event carried; none carried is no search.
    if (spec?.amount === 'thatMany') {
      const n = card.isTrigger ? eventAmountOf(item.triggerContext?.eventType, item.triggerContext?.payload, searchAbilities[0]) : null;
      if (!Number.isFinite(n) || n <= 0) return {handled:false};
      spec = { ...spec, amount: n };
    }
    // EDHREC cluster 268 — "up to X basic land cards, where X is the greatest
    // power among creatures you control" (Traverse the Outlands): read as it resolves.
    if (spec?.amount === 'greatestPower') {
      const statics = computeStatics(state);
      const n = Math.max(0, ...(state[zoneKey(controller, 'Battlefield')] || [])
        .filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, statics))).map(c => Number(effectiveStats(state, c).power) || 0));
      if (n <= 0) return declineWith(`"${card.name}": the greatest power among ${labelFor(controller)}'s creatures is 0 — nothing is found.`);
      spec = { ...spec, amount: n };
    }
    // "Up to X basic land cards, where X is …" (Harvest Season), as the search
    // resolves; of a source that has left, as it last was (CR 608.2h: Rampant
    // Rejuvenator's power). Or the spell's own X (Diabolic Revelation). None
    // finds nothing, and the library is shuffled all the same.
    if (spec?.amount === 'X' && spec.xFrom?.kind !== 'handSize') {
      const source = card.originalCard || card;
      const n = spec.xFrom?.kind === 'spellX' ? Math.max(0, Number(card.isAbility ? item.xValue : card.isTrigger ? source.entryX : card.xValue) || 0)
        : resolveXAmount(spec.xFrom, { state, controller, sourceCard: item.triggerContext?.sourceLastKnown || source, subject: item.triggerContext?.subject || null,
          costPaid: item.costPaid || null, xValue: item.xValue ?? null });
      if (!Number.isFinite(n)) return { handled: false };
      if (n <= 0) return { handled: true, state: applyMutations(popStack(state), [{ type: 'LOG_MESSAGE', message: `"${card.name}": X is 0 — ${labelFor(controller)} finds nothing.` },
        { type: 'LIBRARY_SEARCHED', controller }, { type: 'SHUFFLE_LIBRARY', controller }], controller, { ...ctx, resolvingCard: card }) };
      spec = { ...spec, amount: Math.floor(n) };
    }
    if (spec?.xFrom?.kind === 'handSize') {
      const handSize = (state[zoneKey(controller, 'Hand')] || []).length;
      spec = { ...spec, amount: handSize };
    }
    // EDHREC cluster 107 — a mass pump is exempt from the emit-something
    // guard: Finale of Devastation's pump reaches the creature the search is
    // about to fetch, and an empty board before the search is not a refusal.
    {
      const guarded = (spec?.afterSearchEffects || []).filter(e => e.kind !== 'massPump' && !searchFollowUp(e));
      if (guarded.length && toMutations({effects:guarded},{sourceCard:card,controller,state}).length === 0) return {handled:false};
    }
    if (spec) {
      let targetId = item.targetCardIds?.[0] || item.targetCardId || null;
      // EDHREC cluster 264 — Sword of Hearth and Home's "up to one target
      // creature you own": a human is asked through the table's click flow
      // (Esc chooses none); an engine seat blinks its most valuable creature
      // with an entry ability, never the one carrying the Sword, or none.
      if (card.isTrigger && !targetId && (spec.riderEffects || []).some(e => e.kind === 'blinkOwned')) {
        const original = card.originalCard || card, statics = computeStatics(state);
        const own = (state[zoneKey(controller, 'Battlefield')] || []).filter(c => !c.phasedOut && !c.isToken &&
          /\bcreature\b/i.test(effectiveTypeLine(c, statics)) && (c.owner || controller) === controller &&
          canTarget(original, controller, c, controller, statics));
        if (seatIsHuman(state, controller)) { if (own.length && !ctx.skipTargeting) return { handled: false }; }
        else targetId = bestBlinkTarget(own.filter(c => c.instanceId !== original.attachedTo))?.instanceId || null;
      }

      // EDHREC cluster 139 — "For each creature exiled this way, its
      // controller searches …" (Winds of Abandon overloaded) and "That player
      // may search … for that many" (Settle the Wreckage): each seat that lost
      // something to the rider's exile searches for that many. An exile
      // cannot fail, so the count is read here from a dry run of the rider —
      // exactly the set its applier will take — before the human's request
      // is built (the table applies the rider as the request's pre-atoms).
      if (spec.who === 'casualtyControllers') {
        const sourceName = card.originalCard?.name || card.name;
        const riderMuts = spec.riderEffects?.length ? toMutations({ effects: spec.riderEffects }, { controller, sourceCard: card, targetId, state }) : [];
        if (!riderMuts.length) return declineWith(`[Fizzle] "${sourceName}" has no legal target.`);
        const counts = exileDryRunCounts(state, riderMuts, controller, ctx);
        const seats = apnapOrder(state).filter(s => (counts.get(s) || 0) > 0 && !isEliminated(state, s));
        const specFor = seat => ({ ...spec, amount: Math.max(1, Number(spec.amount) || 1) * counts.get(seat) });
        const human = seats.find(s => seatIsHuman(state, s)) || null;
        const policies = seats.filter(s => s !== human).map(s => policySearchMutation(s, specFor(s), sourceName));
        if (human) return { handled: true, requests: [humanSearchRequest({ spec: specFor(human), seat: human, controller, sourceName, ctx, state,
          preMutations: [...riderMuts, ...policies], afterSearchEffects: spec.afterSearchEffects || [] })] };
        const popped = { ...state, stack: (state.stack || []).filter(s => s.instanceId !== item.instanceId) };
        const searchedAll = applyMutations(popped, [...riderMuts, ...policies], controller, { ...ctx });
        return { handled: true, state: finishSearchSpell(searchedAll, card, controller, spec.afterSearchEffects || [], ctx) };
      }

      // EDHREC cluster 315 — whose library, and who searches: the target
      // opponent's library, searched by the controller (Bribery, Praetor's
      // Grasp), or the target player's own (Fertilid, Varragoth's boast).
      // A target that is gone or no longer targetable fizzles the search.
      let libraryOwner = null;
      if (spec.library === 'targetOpponent' || spec.library === 'targetPlayer' || spec.who === 'targetPlayer') {
        const source = card.originalCard || card;
        const legalSeat = targetId && liveSeats(state).includes(targetId) && legalPlayerTargets(state, controller, source).includes(targetId) &&
          (spec.library !== 'targetOpponent' || opponentsOf(state, controller).includes(targetId));
        if (!legalSeat) return declineWith(`[Fizzle] "${source.name}": its target player can no longer be targeted — nothing is searched.`);
        if (spec.library === 'targetOpponent' || spec.library === 'targetPlayer') libraryOwner = targetId;
      }

      // 0.4.3 Z1 — WHO searches. Resolved BEFORE any rider is applied, while
      // the permanent "its controller" refers to is still on a battlefield;
      // once Path to Exile's own exile lands, that lookup is much harder and
      // getting it wrong hands the opponent's ramp to the caster.
      const searcher = spec.who === 'targetPlayer' ? targetId : audienceFor(spec.who, { controller, state, targetId, sourceCard: card });
      // An audience that cannot be determined declines the WHOLE clause. Not
      // "search for nothing" — the enactor has to be given the card intact.
      if (!searcher) return { handled: false };

      // Riders the search rung services itself (0.4.2 Y3 for `life`, Z1 for
      // the removal half of Path to Exile / Assassin's Trophy). A life rider
      // is CHARGED inside the search; a removal rider is a MUTATION that must
      // land before the search happens.
      const riderEffects = spec.riderEffects || [];
      // EDHREC cluster 421 — a self-sacrifice names the permanent, not the
      // ability on the stack (Defense of the Heart); so does an emblem.
      const selfSacrifice = (card.isTrigger || card.isAbility) && riderEffects.some(e => ['sacrificeSelf', 'quotedEmblem'].includes(e.kind));
      const riderOwn = riderEffects.length > 0
        ? toMutations({ effects: riderEffects }, { controller, sourceCard: selfSacrifice ? card.originalCard || card : card, targetId, state })
        : [];
      // The 0.4.2 Y9 rule as code: a rider this rung CLAIMED must actually
      // execute. `generic-removal` claimed five cards' riders and silently
      // skipped them, reporting success while handing somebody a better deal
      // than the one printed. If the rider produced nothing, we cannot service
      // this card — decline it whole rather than exile a creature for free.
      // EDHREC cluster 105 — a mass grant that found nothing to mark is not a
      // rider that failed; the removal riders still must have emitted.
      // EDHREC cluster 264 — nor is an "up to one" rider left without a target.
      // EDHREC cluster 421 — nor a self-sacrifice whose source is already gone.
      if (riderEffects.some(e => !searchRiderMayIdle(e, targetId)) && riderOwn.length === 0) return { handled: false };
      // EDHREC cluster 510 — the sacrificed lands go first.
      const riderMutations = [...landSacrifice, ...riderOwn];

      const sourceName = card.originalCard?.name || card.name;
      // EDHREC cluster 107 — Wishclaw Talisman's hand-over: the opponent who
      // takes it is the CONTROLLER's choice, settled BEFORE the search (a
      // human's question parks with the item on the stack and re-enters
      // stamped; a seat the engine answers for hands it to its weakest
      // opponent; the sole opponent needs no question) and stamped on the
      // after-search atom, which the request or the inline search carries.
      let afterSearchEffects = spec.afterSearchEffects || [];
      if (afterSearchEffects.some(e => e.kind === 'passControlToOpponent')) {
        const chosen = chosenSeatFor(state, item, controller, {
          purpose: 'passControl', among: opponentsOf(state, controller), sourceCardName: sourceName,
          prompt: `"${sourceName}": choose the opponent who gains control of it.`
        });
        if (chosen.state) return { handled: true, state: chosen.state };
        if (chosen.seat) afterSearchEffects = afterSearchEffects.map(e => e.kind === 'passControlToOpponent' ? { ...e, chosenSeat: chosen.seat } : e);
      }
      spec = { ...spec, afterSearchEffects };

      // EDHREC cluster 561 — search for X = 0 cards (Neverending Torment with empty hand):
      // still fires LIBRARY_SEARCHED + shuffles target library + finishes spell (recording Epic),
      // without prompting or exiling a card.
      if (spec.amount === 0) {
        const owner = libraryOwner || searcher;
        const popped = { ...state, stack: (state.stack || []).filter(s => s.instanceId !== item.instanceId) };
        const muts = [
          ...riderMutations,
          { type: 'LIBRARY_SEARCHED', controller: searcher },
          { type: 'SHUFFLE_LIBRARY', controller: owner },
          { type: 'LOG_MESSAGE', message: `"${sourceName}": ${labelFor(searcher)} searches ${labelFor(owner)}'s library for 0 cards.` }
        ];
        const searchedZero = applyMutations(popped, muts, controller, { ...ctx });
        return {
          handled: true,
          state: finishSearchSpell(searchedZero, card, controller, afterSearchEffects, {
            ...ctx,
            ...(targetId !== undefined ? { targetCardId: targetId } : {}),
            ...(item.targetEnteredAt !== undefined ? { targetEnteredAt: item.targetEnteredAt } : {})
          })
        };
      }

      const humanRequest = (seat, preMutations) => humanSearchRequest({ spec, seat, controller, sourceName, ctx, state, preMutations, afterSearchEffects,
        libraryOwner, sourceId: (card.originalCard || card).instanceId });

      // EDHREC cluster 107 — "each player searches" (Field of Ruin): every
      // live seat searches its own library, in APNAP order. A seat the engine
      // answers for searches by policy through SEARCH_LIBRARY_POLICY — as a
      // pre-atom of the human's own request when a human is at the table (the
      // table applies a rung's request, never its state), inline otherwise.
      if (spec.who === 'each') {
        // EDHREC cluster 153 — "each opponent may search" (Boldwyr
        // Heavyweights): the controller's opponents only.
        const seats = spec.scope === 'opponents' ? apnapOrder(state).filter(s => opponentsOf(state, controller).includes(s))
          // "That land's controller may search … You may search …" (Demolition Field).
          : spec.scope === 'targetControllerAndYou' ? [...new Set([audienceFor('targetController', { controller, state, targetId, sourceCard: card }), controller].filter(Boolean))] : apnapOrder(state);
        // EDHREC cluster 319 — a human whose search an engine seat's Opposition
        // Agent controls searches by policy too (the applier exiles for it).
        const human = seats.find(s => seatIsHuman(state, s) && !(searchAgentOf(state, s) && !seatIsHuman(state, searchAgentOf(state, s).chooser))) || null;
        const policies = seats.filter(s => s !== human).map(s => policySearchMutation(s, spec, sourceName));
        if (human) return { handled: true, requests: [humanRequest(human, [...riderMutations, ...policies])] };
        const popped = { ...state, stack: (state.stack || []).filter(s => s.instanceId !== item.instanceId) };
        const searchedAll = applyMutations(popped, [...riderMutations, ...policies], controller, { ...ctx });
        return { handled: true, state: finishSearchSpell(searchedAll, card, controller, afterSearchEffects, ctx) };
      }

      // EDHREC cluster 319 — Opposition Agent: an opponent's Agent makes the
      // choices of a search of the searcher's own library (its controller
      // through the same search window, over the searcher's library), and
      // every find is exiled for the Agent's controller to play.
      const agent = searchAgentOf(state, searcher, libraryOwner || searcher);
      // A "may search" under it is declined (Path to Exile's land): every
      // find would go to the Agent's controller.
      if (agent && spec.optional) {
        const popped = { ...state, stack: (state.stack || []).filter(s => s.instanceId !== item.instanceId) };
        const withRiders = riderMutations.length > 0 ? applyMutations(popped, riderMutations, controller, { ...ctx }) : popped;
        return { handled: true, state: finishSearchSpell({ ...withRiders, logHistory: [...withRiders.logHistory, agentDeclineLine(agent, searcher)] }, card, controller, afterSearchEffects, ctx) };
      }
      if (agent) {
        const agentSpec = agentSearchSpec(spec, agent);
        if (seatIsHuman(state, agent.chooser)) return { handled: true, requests: [humanSearchRequest({ spec: agentSpec, seat: agent.chooser, controller, sourceName, ctx, state,
          preMutations: riderMutations, afterSearchEffects, libraryOwner: searcher, sourceId: (card.originalCard || card).instanceId })] };
        const agentState = riderMutations.length > 0 ? applyMutations(state, riderMutations, controller, { ...ctx }) : state;
        return { handled: true, state: resolveAiSearch(agentState, item, agentSpec, ctx, agent.chooser, searcher) };
      }

      if (seatIsHuman(state, searcher)) return { handled: true, requests: [humanRequest(searcher, riderMutations)] };

      const withRiders = riderMutations.length > 0
        // No `resolvingCard`: this spell has NOT finished (0.4.2 Y1b — passing
        // it while a card is mid-flight dropped Village Rites in the graveyard
        // while it was still on the stack). finishAiSearch places the spell.
        ? applyMutations(state, riderMutations, controller, { ...ctx })
        : state;
      return { handled: true, state: resolveAiSearch(withRiders, item, spec, ctx, searcher, libraryOwner || searcher) };
    }
  }

  // Compiled top-of-library REORDER (0.4.3 Z3). Ponder. Sits above the
  // compiled rungs for the same reason search does: the order is a decision,
  // so it resolves through a request, and anything that emitted the riders
  // without asking would bury the decision and report success.
  // EDHREC — "gains protection from the color of your choice until end of
  // turn" (Mother of Runes' tap, Sejiri Shelter): the target was announced at
  // activation or cast; the colour is this rung's question. A human is asked
  // through the chooseOne request with each colour's grant as its option, an
  // AI seat takes the first (protectionColor.js orders them: the colour of
  // whatever on the stack is aimed at the creature, else the colour most
  // present among its opponents' permanents). A target gone by resolution
  // fizzles the whole thing, as any single-target effect does.
  // EDHREC cluster 463 — a keyword of the controller's choice (Orcish
  // Medicine's target, Angelic Skirmisher's creatures): the keyword asked of a
  // human, chosen for an engine seat, then the spell's riders.
  { const shape = card.isTrigger || card.isAbility ? keywordChoiceShape(card.ability ? [card.ability] : []) : keywordChoiceShape(compiledSpellEffects(card));
    if (shape) {
      const name = card.originalCard?.name || card.name;
      const ids = keywordChoiceRecipients(state, item, shape.choice);
      if (!ids) return { handled: true, state: applyMutations({ ...popStack(state), logHistory: [...state.logHistory, `"${name}" fizzles — its target is gone.`] },
        [], controller, { ...ctx, resolvingCard: card, fizzled: true }) };
      const riders = shape.riders.length ? toMutations({ effects: shape.riders }, { controller, sourceCard: card.originalCard || card, state }) : [];
      const options = shape.choice.options.map(keyword => ({ keyword, mutations: [...keywordGrantMutations(ids, keyword, shape.choice, name), ...riders] }));
      if (seatIsHuman(state, controller)) return { handled: true, requests: [{ type: 'chooseOne', who: 'player', sourceCardName: name, choiceKind: 'keyword',
        labels: options.map(o => o.keyword[0].toUpperCase() + o.keyword.slice(1)), min: 1, max: 1, optionMutations: options.map(o => o.mutations) }] };
      const keyword = policyKeyword(state, item, shape.choice, ids);
      return { handled: true, state: applyMutations({ ...popStack(state), logHistory: [...state.logHistory, `${labelFor(controller)} chooses ${keyword} for "${name}".`] },
        options.find(o => o.keyword === keyword).mutations, controller, { ...ctx, resolvingCard: card }) };
    } }
  if (!card.isTrigger) {
    // EDHREC cluster 398 — and a spell's riders after the grant (Shelter's draw, Gods Willing's scry).
    const withRiders = !card.isAbility ? chosenColorProtectionWithRiders(compiledSpellEffects(card)) : null;
    const shape = card.isAbility ? soleChosenColorProtection(card.ability ? [card.ability] : []) : soleChosenColorProtection(compiledSpellEffects(card)) || withRiders?.shape;
    if (shape) {
      const riderMutations = withRiders ? toMutations({ effects: withRiders.riders }, { controller, sourceCard: card, state }) : [];
      const name = card.originalCard?.name || card.name;
      const found = item.targetCardId ? findPermanent(state, item.targetCardId) : null;
      if (!found || found.card.phasedOut) {
        return { handled: true, state: applyMutations({ ...popStack(state), logHistory: [...state.logHistory, `"${name}" fizzles — its target is gone.`] },
          [], controller, { ...ctx, resolvingCard: card, fizzled: true }) };
      }
      const options = protectionColorOptions(state, controller, found.card, shape, { resolvingId: item.instanceId });
      if (seatIsHuman(state, controller)) {
        if (ctx.deferSpellDisposal) return { handled: true, state: { ...popStack(state), pendingResolutionChoice: spliceColorChoiceRequest(state, item, card, options, riderMutations, controller) } };
        return { handled: true, requests: [{ type: 'chooseOne', who: 'player',
          sourceCardName: name, choiceKind: 'color', labels: options.map(o => o.label),
          min: 1, max: 1, optionMutations: options.map(o => [...o.mutations, ...riderMutations]) }] };
      }
      return { handled: true, state: applyMutations({ ...popStack(state),
        logHistory: [...state.logHistory, `${labelFor(controller)} chooses ${options[0].label} for "${name}".`] },
      [...options[0].mutations, ...riderMutations], controller, { ...ctx, resolvingCard: card }) };
    }
  }
  // EDHREC cluster 486 — the chosen colour for every creature its caster
  // controls (Akroma's Blessing), or every white one (Brave the Elements),
  // read as it resolves.
  { const mass = !card.isTrigger && !card.isAbility ? soleMassChosenColorProtection(compiledSpellEffects(card)) : null;
    if (mass) {
      const name = card.originalCard?.name || card.name, statics = computeStatics(state);
      const ids = (state[zoneKey(controller, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, statics)) &&
        (!mass.color || cardColors(c, statics).has(mass.color))).map(c => c.instanceId);
      const options = protectionColorOptions(state, controller, null, mass, { resolvingId: item.instanceId, ids });
      if (seatIsHuman(state, controller)) return { handled: true, requests: [{ type: 'chooseOne', who: 'player',
        sourceCardName: name, choiceKind: 'color', labels: options.map(o => o.label),
        min: 1, max: 1, optionMutations: options.map(o => o.mutations) }] };
      return { handled: true, state: applyMutations({ ...popStack(state),
        logHistory: [...state.logHistory, `${labelFor(controller)} chooses ${options[0].label} for "${name}".`] },
      options[0].mutations, controller, { ...ctx, resolvingCard: card }) };
    } }
  // EDHREC — and an ACTIVATED ability whose whole effect is the reorder
  // (Sensei's Divining Top's {1}), on the same terms: the same request for a
  // human, the same printed order for an AI seat.
  // …and a trigger that says the rest after it (Pondering Mage's "You may
  // shuffle. Draw a card."); one that only orders cards has its own rung above.
  {
    const spec = card.isTrigger ? soleReorderSpec(card.ability ? [card.ability] : card.originalCard && item.triggerContext?.eventType
      ? matchTriggeredAbilities(card.originalCard, item.triggerContext.eventType, { ...item.triggerContext, controller, state,
        subjectController: item.triggerContext.subjectController || controller, subject: item.triggerContext.subject || card.originalCard }) : [])
      : card.isAbility ? soleReorderSpec(card.ability ? [card.ability] : []) : soleReorderSpec(compiledSpellEffects(card));
    if (spec) {
      // "You MAY shuffle" is a second decision on the same prompt, so the
      // optional shuffle is held back rather than emitted: shuffling away the
      // order the player just chose makes choosing it pointless, and that is
      // exactly what happened the first time this was driven.
      const riders = spec.thenEffects || [];
      const mayShuffle = riders.some(e => e.kind === 'shuffle' && e.optional);
      const thenEffects = riders.filter(e => !(e.kind === 'shuffle' && e.optional));
      const thenMutations = toMutations({ effects: thenEffects },
        { controller, sourceCard: card, state });
      const count = Math.max(0, Number(spec.amount) || 0);

      if (seatIsHuman(state, controller)) {
        return {
          handled: true,
          requests: [{
            type: 'reorderTop',
            who: 'player',
            sourceCardName: card.originalCard?.name || card.name,
            count,
            mayShuffle,
            thenMutations
          }]
        };
      }

      // The AI has no prompt, so it answers here. Deterministic and stated
      // plainly: it keeps the printed order and does not shuffle. It is not
      // clever — modelling what the AI "saw" is a much larger question — but
      // it is legal, reproducible, and never worse than random.
      const popped = popStack(state);
      const next = applyMutations(popped, thenMutations, controller, { ...ctx, resolvingCard: card });
      return {
        handled: true,
        state: {
          ...next,
          logHistory: [...next.logHistory,
            `[Library] ${labelFor(controller)} looks at the top ${count} card${count === 1 ? '' : 's'} of its library and keeps the order.`]
        }
      };
    }
  }

  // Compiled TRIGGER carrying a choice (0.4.3 Z5). Tireless Provisioner's
  // "create a Treasure token or a Food token".
  //
  // Triggers normally resolve inline in events.js, which applies mutations and
  // can ask nobody anything. An ability with a `chooseOne` therefore emits
  // nothing there and is pushed onto the STACK instead — arriving here, where
  // the request channel already works. CR 603.3 says a triggered ability uses
  // the stack anyway, so this is the rules-correct path rather than a detour.
  // EDHREC cluster 247 — and an ACTIVATED ability carrying one (Lunar
  // Avenger's choice of flying, first strike or haste), the same request.
  if ((card.isTrigger || (card.isAbility && soleChoiceAtom(card.ability))) && card.originalCard) {
    const eventType = item.triggerContext?.eventType;
    const source = card.originalCard;
    // 0.7.4 T4 — two subject framings, the S7 trap's standing rule: a SELF
    // trigger (fabricate's ETB) matches only when the subject IS the
    // original card, while an observer trigger needs the event snapshot.
    let withChoice = null;
    if (eventType) {
      for (const subj of [item.triggerContext?.subject || null, source]) {
        const matched = matchTriggeredAbilities(source, eventType, {
          controller, subjectController: controller, subject: subj
        });
        withChoice = matched.map(a => ({ ability: a, choice: soleChoiceAtom(a) }))
          .find(x => x.choice) || null;
        if (withChoice) break;
      }
    }
    if (!withChoice && card.isAbility) withChoice = { ability: card.ability, choice: soleChoiceAtom(card.ability) };

    if (withChoice) {
      const { ability } = withChoice;
      const choice = possibleOptions(withChoice.choice, state, source);
      // EDHREC cluster 386 — endure's "it" is the trigger's subject.
      const ctxFor = { controller, sourceCard: source, targetId: null, state, ...(choice.endure?.subject ? { subject: item.triggerContext?.subject || null } : {}) };
      const labels = choice.labels || choice.options.map((_, i) => `Option ${i + 1}`);
      // EDHREC cluster 386 — endure N (CR 701.63): N = 0 does nothing, and a
      // permanent no longer on the battlefield takes no counters, so its
      // controller creates the Spirit.
      if (choice.endure) {
        const n = choice.endure.amount === 'X' ? Math.max(0, Number(resolveXAmount(choice.endure.xFrom, { state, controller, sourceCard: source })) || 0) : choice.endure.amount;
        const who = choice.endure.subject ? item.triggerContext?.subject : source;
        const live = who?.instanceId ? findPermanent(state, who.instanceId)?.card : null;
        const there = !!live && !live.phasedOut && (live.enteredAt ?? null) === (who.enteredAt ?? null);
        if (!(n > 0) || !there) {
          const popped = popStack(state);
          const next = n > 0 ? applyMutations(popped, choiceOptionMutations(choice, 1, ctxFor), controller, { ...ctx, resolvingCard: null }) : popped;
          return { handled: true, state: { ...next, logHistory: [...next.logHistory, n > 0
            ? `[Endure] "${source.name}": ${who?.name ? `"${who.name}"` : 'the permanent'} is gone — ${labelFor(controller)} creates the ${n}/${n} Spirit.`
            : `[Endure] "${source.name}": endure 0 — nothing happens.`] } };
        }
      }

      if (seatIsHuman(state, controller)) {
        return {
          handled: true,
          requests: [{
            type: 'chooseOne',
            who: 'player',
            sourceCardName: source.name,
            labels,
            // "You MAY create…" — declining is a legal answer, and the modal
            // range is what carries that. min 0 rather than a separate flag.
            min: ability.effects.some(e => e.optional) || choice.optional ? 0 : 1,
            max: 1,
            optionMutations: choice.options.map((_, i) =>
              choiceOptionMutations(choice, i, ctxFor))
          }]
        };
      }

      // The AI answers deterministically and says which it took. Option 0 is
      // the first printed mode — not clever, but reproducible, which is what a
      // scripted game needs.
      // EDHREC cluster 493 — Pemmin's Aura: the strongest pump that leaves the
      // enchanted creature alive (its toughness past the damage on it).
      const host = choice.pickBy === 'hostSurvives' ? (() => { const aura = findPermanent(state, source.instanceId)?.card;
        return aura?.attachedTo ? findPermanent(state, aura.attachedTo)?.card : null; })() : null;
      const lives = i => { const pump = choice.options[i]?.[0]; const stats = effectiveStats(state, host);
        return stats.toughness + (Number(pump?.toughness) || 0) - (Number(host.damageMarked) || 0) > 0; };
      const pick = host ? ([0, 1].filter(lives).sort((a, b) => (Number(choice.options[b][0].power) || 0) - (Number(choice.options[a][0].power) || 0))[0] ?? 0) : 0;
      const mutations = choiceOptionMutations(choice, pick, ctxFor);
      const popped = popStack(state);
      const next = applyMutations(popped, mutations, controller, { ...ctx, resolvingCard: null });
      return {
        handled: true,
        state: {
          ...next,
          logHistory: [...next.logHistory, `[${card.isAbility ? 'Ability' : 'Trigger'}] "${source.name}": ${labelFor(controller)} chooses “${labels[pick]}”.`]
        }
      };
    }
  }

  // Compiled ability effects (0.3.0 R3). Sits BELOW the named registry — so
  // exact entries like fetch-land still win — and ABOVE the enactor, so an
  // ability whose effect the compiler read resolves deterministically with no
  // LLM at all. An ability whose effect produced no mutations (unparsed, or a
  // UI-driven effect like search) falls through to the enactor as before.
  if (card.isAbility && card.ability) {
    // 0.8.5 S19 — an ability naming two targets with DIFFERENT specs (Oko's
    // −5). Every id is re-checked against ITS spec on the board as it is now:
    // CR 701.10b — if either permanent is an illegal target when the ability
    // resolves, no exchange happens at all (allTargetsInvalid above fizzles
    // only when EVERY target is gone). An AI item that reached here with no
    // ids takes the policy pick; a human's always carries them, and one that
    // somehow does not is an honest nothing rather than the enactor's guess.
    if(counterMovementShape(card.ability))return resolveCounterMovement({state,item,ctx});
    const seqSpecs = sequencedTargetSpecs(card.ability);
    let seqIds = null;
    if (seqSpecs) {
      const sourceName = card.originalCard?.name || card.name;
      seqIds = Array.isArray(item.targetCardIds) && item.targetCardIds.length === seqSpecs.length
        ? item.targetCardIds : null;
      if (!seqIds && seatIsAi(state, controller)) {
        seqIds = aiSequencedTargets(state, controller, card.ability, card.originalCard);
      }
      const seqStatics = computeStatics(state);
      const illegalAt = seqIds
        ? seqIds.findIndex((id, i) => !sequencedTargetLegal(state, seqSpecs[i], id, card.originalCard, controller, seqStatics))
        : -1;
      if (!seqIds || illegalAt !== -1) {
        const popped = popStack(state);
        const culprit = seqIds ? findPermanent(state, seqIds[illegalAt])?.card?.name : null;
        const why = !seqIds ? 'no targets were chosen'
          : culprit ? `"${culprit}" is no longer a legal target (${seqSpecs[illegalAt].label})`
            : 'one of its targets has left the battlefield';
        return {
          handled: true,
          state: {
            ...popped,
            // EDHREC cluster 533 — "no exchange" only where one was promised.
            logHistory: [...popped.logHistory, `[Fizzle] "${sourceName}": ${why} — ${(card.ability.effects || []).some(e => e.kind === 'exchangeControl') ? 'no exchange, ' : ''}it does nothing.`]
          }
        };
      }
    }
    const mutations = toMutations(card.ability, {
      controller,
      sourceCard: card.originalCard,
      targetId: item.targetCardIds?.[0] || item.targetCardId || null,
      // 0.8.5 S19 — every target of a sequenced session, in spec order.
      targetIds: seqIds || (Array.isArray(item.targetCardIds) ? item.targetCardIds : null),
      // 0.3.3 U4: board conditionals are evaluated against the board as it
      // stands at resolution, so the state has to travel with the context.
      state,
      // 0.7.19 — what the activation consumed (Tabletop and aiExecutor both
      // stamp it), for an effect sized by its own cost: Grim Hireling's -X/-X
      // is the number of Treasures the payment actually took.
      costPaid: item.costPaid || null,
      equipTargetEnteredAt:item.equipTargetEnteredAt,
      // 0.8.4 S16 — the X the activation charged, where one was recorded
      // (The Mycosynth Gardens binds it to the target's mana value).
      ...(item.xValue !== undefined && item.xValue !== null ? { xValue: item.xValue } : {})
    });
    if (mutations.length > 0) {
      const popped = popStack(state);
      const next = applyMutations(popped, mutations, controller, { ...ctx, resolvingCard: card });
      return {
        handled: true,
        state: {
          ...next,
          logHistory: [...next.logHistory,
            `[Ability] "${card.originalCard?.name || card.name}" resolves: ${card.ability.effectText || card.ability.raw}`]
        }
      };
    }
  }

  // Compiled SPELL text (0.3.2 T3). The rung that was missing: an instant or
  // sorcery whose every clause the compiler read resolves deterministically,
  // with no LLM. Sits below the named registry and above the enactor, exactly
  // like the ability rung above it.
  //
  // 0.8.4 S16 — "Copy target instant or sorcery spell. You may choose new
  // targets for the copy." (Twincast) and Narset's Reversal's return rider.
  // The target is a stack object: the click flow and the AI's cast path both
  // name it, and a cast that named nothing takes the topmost legal spell —
  // the 0.3.3 U3 default counterspells use. Ahead of the generic spell rung
  // because the "may" is a decision that rung cannot ask.
  if (!card.isAbility && !card.isTrigger && !card.isOverloaded) {
    const copySpells = compiledSpellEffects(card);
    const copyAtom = copySpells.length === 1 ? soleCopySpell(copySpells[0]) : null;
    if (copyAtom && copyAtom.target) {
      const spec = compiledSpellTargetSpec(card);
      const targetId = item.targetCardIds?.[0] || item.targetCardId || null;
      let spellItem = findStackSpell(state, targetId, item.instanceId);
      if (spellItem && (!isSpellEntry(spellItem) || (spec && !spec.legal(spellItem.card)))) spellItem = null;
      if (!spellItem && !targetId) {
        const candidates = stackSpellCandidates(state, spec, item.instanceId);
        spellItem = candidates[candidates.length - 1] || null;
      }
      if (!spellItem) {
        const popped = popStack(state);
        const next = applyMutations(
          { ...popped, logHistory: [...popped.logHistory, `[Spell] "${card.name}": no ${spec?.hint || 'spell'} on the stack to copy — it does nothing.`] },
          [], controller, { ...ctx, resolvingCard: card });
        return { handled: true, state: next };
      }
      return resolveCopySpell({
        state, item, ability: copySpells[0], spellItem, controller, ctx, popStack, card, sourceCard: card,
        label: `[Spell] "${card.name}" resolves from its own text.`
      });
    }
  }

  // Damage triggers always use the stack, even when their effects need no
  // choices. Resolve those ordinary effects through the same compiler that
  // serves inline events, preserving the triggering source and recipient.
  // EDHREC cluster 135 — a collapsed modal mode is already on the stack as
  // the ability it names (card.ability?.modeSlice), so it resolves here too.
  if (card.isTrigger && card.originalCard && (card.deferredByResolution || card.originalCard.copyAddedAbilities?.length || EVENT_CATALOG[item.triggerContext?.eventType]?.forceStack || card.ability?.combatDeathRoles || card.ability?.goadedAttack || grantsArtifactTypeWithCounters(card.originalCard) || stackedEffectRequired(card.ability) || card.ability?.modeSlice ||
      // EDHREC cluster 561 — linked haunt dies triggers (Graven Dominator, Belfry Spirit, Benediction of Moons).
      card.ability?.hauntedDies ||
      // What "When you do" made, its targets chosen by now (CR 603.12).
      card.ability?.reflexive ||
      // EDHREC cluster 354 — a granted prowess or mobilize.
      card.ability?.grantedKeyword)) {
    const trigger = item.triggerContext;
    const mutations = compiledTriggerMutations(card.originalCard, trigger.eventType, {
      stackedAbility:card.ability,
      controller, subjectController: trigger.subjectController,
      targetId: item.targetCardIds?.[0] || item.targetCardId || null,
      targetIds: item.targetCardIds || null,
      ...(isSeatId(item.targetCardId) && card.ability?.hauntedDies ? { chosenSeat: item.targetCardId } : {}),
      subject: trigger.subject, ...trigger.payload, attachmentMemory: trigger.attachmentMemory,
      sourceLastKnown: trigger.sourceLastKnown, subjectLastKnown: trigger.subjectLastKnown,
      manaProducedColors: item.manaProducedColors || [], state
    });
    // A recorded life-loss recipient can leave before its mill trigger
    // resolves. Completing that known no-op must not invoke the enactor.
    const departedMill=card.ability?.effects?.length===1&&card.ability.effects[0].kind==='millDamagedPlayer'&&
      trigger.eventType==='lifeLost'&&isSeatId(trigger.payload?.affectedPlayer)&&
      isEliminated(state,trigger.payload.affectedPlayer)&&trigger.payload.lifeLost>0;
    const departedSubjectMill=card.ability?.effects?.length===1&&card.ability.effects[0].kind==='mill'&&
      card.ability.effects[0].who==='subjectController'&&isSeatId(trigger.subjectController)&&isEliminated(state,trigger.subjectController);
    // EDHREC cluster 142 (review) — "destroy it" / "exile that creature" of a
    // trigger whose creature is gone (Kaldra Compleat's first strike killed
    // it; Mikaeus's Human left): the ability does nothing, rather than handing
    // the enactor a dead card to exile from a graveyard.
    const goneBackReference = !mutations.length && subjectBackReference(card.ability) &&
      !(card.ability.effects || []).some(e => e.kind === 'unparsed');
    if (goneBackReference) return { handled: true, state: applyMutations({ ...popStack(state), logHistory: [...state.logHistory,
      `[Trigger] "${card.originalCard?.name || card.name}": that creature is gone — nothing happens.`] }, [], controller, { ...ctx, resolvingCard: card }) };
    // Nothing to do is an answer only from a text that is read whole (CR 608.2c). With a part nobody reads the
    // caller has to hear of it, or the ability would vanish without a word ("Vision phases out").
    const unread = card.ability?.confidence === 'unparsed' || (card.ability?.effects || []).some(e => e.kind === 'unparsed');
    if (mutations.length || stackedEffectRequired(card.ability) && !unservedGate(card.ability) && !unread || departedMill || departedSubjectMill) return { handled: true,
      state: applyMutations(popStack(state), mutations, controller, { ...ctx, resolvingCard: card }) };
  }

  // compiledSpellEffects is all-or-nothing — a card with one unreadable clause
  // returns [] and falls through here untouched.
  if (!card.isAbility && !card.isTrigger) {
    // 0.4.2 Y7 — an overloaded spell resolves from the SAME compiled source
    // with every "target" rewritten to "each", so the two modes can never
    // describe different sets of cards. The flag is stamped on the stack item
    // at cast time, exactly like `isKicked`.
    const spellAbilities = card.isOverloaded
      ? (overloadEffects(card) || [])
      : compiledSpellEffects(card);
    if (spellAbilities.length > 0) {
      const targetId = item.targetCardIds?.[0] || item.targetCardId || null;
      // EDHREC cluster 57 — a promised gift is delivered before the spell's
      // other effects (engine/gift.js), to the promised opponent if still seated.
      const gift = giftMutations(state, card, controller);
      // 0.8.1 — every target rides along for the X-target atoms (Curse of
      // the Swine); single-target atoms still read `targetId`.
      // EDHREC cluster 228 — a separate "dealt damage by ~" paragraph flags the spell's damage (Torch the Tower).
      const mutations = flagSpellDamage([...gift.mutations, ...afterDiscard(spellAbilities.map((ability, i) =>
        toMutations(ability, { controller, sourceCard: card, targetId, targetIds: item.targetCardIds || null, state,
          mintedBefore: spellAbilities.slice(0, i).some(a => (a.effects || []).some(mintsToken)),
          // EDHREC cluster 140 — what the spell's additional cost took (Life's
          // Legacy's draw sized by the sacrificed creature's power).
          costPaid: item.costPaid || null,
          castBy:card.isCopy&&!item.castFrom?null:item.castBy??controller,
          // EDHREC cluster 65 — the cast facts a conditional spell reads.
          castFrom: item.castFrom ?? null, castDuringOwnMain: !!item.castDuringOwnMain,
          ...sizedByCounteredSpell(state, ability, targetId) })))], card.instanceId);
      if (mutations.length > 0) {
        const popped = { ...popStack(state), logHistory: [...state.logHistory, ...gift.logs] };
        const next = applyMutations(popped, mutations, controller, { ...ctx, resolvingCard: card });
        return {
          handled: true,
          state: {
            ...next,
            logHistory: [...next.logHistory, `[Spell] "${card.name}" resolves from its own text.`]
          }
        };
      }
    }
  }

  // 0.8.4 S16 — a COPY of a permanent spell (Reflections of Littjara copying
  // a creature spell) becomes a TOKEN as it resolves (CR 111.13), never a
  // nontoken permanent. The applier's disposal fallback mints it, so there
  // is one place that reads `isCopy` for a resolving card.
  // An AURA copy has the original's target (or the new one chosen for it)
  // and becomes a token ATTACHED to it (CR 111.13, 303.4): the same stamp
  // the nontoken rung below makes, carried by the applier onto the mint.
  // Without it the token enchanted nothing and the CR 704.5m sweep binned it
  // in the same apply — every copied Aura under the served "Enchantment"
  // choice was lost silently.
  // EDHREC cluster 551 — a mutating creature spell (or a copy of one, CR
  // 707.10) merges with its target, or enters when that target is no longer
  // legal: the applier's disposal (mutations.js, engine/mutate.js).
  if (card.mutating && isPermanentCard(card) && !card.isTrigger && !card.isAbility)
    return { handled: true, state: applyMutations(popStack(state), [], controller, { ...ctx, resolvingCard: card, entryCastFrom: item.castFrom ?? null }) };
  if (card.isCopy && isPermanentCard(card) && !card.isTrigger && !card.isAbility) {
    const popped = popStack(state);
    const toEnter = attachAuraOnResolve(card, item, popped);
    return { handled: true, state: applyMutations(popped, [], controller, { ...ctx, resolvingCard: toEnter }) };
  }

  // Plain permanents just enter the battlefield (auras attach to the target
  // chosen at cast time, or to the opposing player for Curses)
  if (isPermanentCard(card) && !card.isTrigger && !card.isAbility) {
    // 3E (§0.4 R17, M16) — an "Enchant player" Aura's player is the
    // controller's CHOICE among every live seat (the caster may curse itself);
    // "Enchant opponent" among the live opponents. The human is asked through
    // `pendingPlayerChoice` and the answer re-enters with
    // `item.attachedToPlayer` stamped; an AI seat without a cast-time stamp
    // (3B) takes the `curse` policy here. `attachAuraOnResolve` only READS the
    // stamp and defaults to the sole opponent — at two players nothing is
    // asked and nothing is decided here.
    let auraItem = item;
    let auraRefused = null;
    // Wave-4 fix (verifier PROBLEM 3, §0.4 R14) — the STAMPED seat's liveness
    // is read too. 3B stamps `attachedToPlayer` at CAST time (aiExecutor's
    // `chooseOpponent`), so the seat can leave while the Aura is still on the
    // stack; the guard here used to be `!isSeatId(item.attachedToPlayer)`, so
    // a stamped seat never reached `chosenSeatFor` and its liveness was never
    // read. `elimination.js` already unstamps a Curse ALREADY on the
    // battlefield when its player leaves — this is the stack half of the same
    // rule. Reading it costs nothing at two seats: a stamp is only checked
    // when the named seat is eliminated, which at N=2 is game over.
    const stampedPlayer = asSeat(item.attachedToPlayer, null);
    if (isAura(card) && enchantScope(card) === 'player'
      && (stampedPlayer ? isEliminated(state, stampedPlayer) : inPod(state, controller))) {
      const among = enchantAudience(card) === 'opponent'
        ? opponentsOf(state, controller)
        : [controller, ...opponentsOf(state, controller)];
      const curse = chosenSeatFor(state, item, controller, {
        purpose: 'curse', among, sourceCardName: card.name, stamp: 'attachedToPlayer',
        prompt: `"${card.name}" — choose the player it enchants`
      });
      if (curse.state) return { handled: true, state: curse.state };
      if (curse.seat) auraItem = { ...item, attachedToPlayer: curse.seat };
      // The third result was dropped on the floor and the Aura fell through to
      // the default attach. It enters enchanting nobody instead: the REFUSAL
      // is carried on the item as `attachRefused`, `attachAuraOnResolve`
      // honours it before it reads any stamp, and the CR 704.5m sweep bins it
      // — the same end a Curse on a protected player meets, and the same end
      // CR 704.5m gives an Aura attached to an illegal player.
      //
      // Wave-4 fix pass (verifier P1) — the arm used to set only the LINE.
      // `auraItem` stayed `item`, unstamped, so `attachAuraOnResolve` fell to
      // its own default (`opponentsOf(state, controller)[0]` — the FIRST live
      // opponent) and the Curse entered attached to a seat nobody chose, on a
      // live player the sweep had no reason to touch. The log then carried two
      // consecutive lines that contradicted each other: "…enters the
      // Battlefield attached to \"AI\"" followed by "…it enchants no one".
      // A refusal caused by a DEPARTURE says so to the sweep (`'departed'`);
      // any other refusal (no live player to choose at all) is the generic
      // "attached to nothing" the sweep already reads.
      else if (curse.refused) {
        auraRefused = curse.refused;
        auraItem = { ...item, attachRefused: curse.departed ? 'departed' : 'nobody' };
      }
    }
    const popped = popStack(state);
    // 0.7.19 — Evoke's sacrifice rider is stamped onto the entering card HERE,
    // off the STACK ITEM, never carried on the card object from cast time. Same
    // reasoning as `exileOnResolve` above and as the `delete castCard.castPermission`
    // it was learned from: a spell that is COUNTERED never enters, so a flag
    // riding the card would follow it to the graveyard and make the Mulldrifter
    // someone later reanimated sacrifice itself on arrival. Consumed by this
    // resolution and dies with the item.
    const toEnter = { ...attachAuraOnResolve(card, auraItem, popped),
      ...(item.evoked ? { evoked: true } : {}),
      // Deck D — impending rides the item the same way, for the same reason.
      ...(item.impended ? { impended: true } : {}) };
    // 0.8.4 S18 — a permanent spell resolving IS a cast permanent entering.
    const entered = applyMutations(enterBattlefield(popped, toEnter, controller, { ...ctx, castEntry: true, entryCastFrom: item.castFrom ?? null }), [], controller, ctx);
    return {
      handled: true,
      state: {
        ...entered,
        logHistory: [...entered.logHistory,
          `[Stack Resolve] "${card.name}" resolves and enters the Battlefield${toEnter.attachedToName ? ` attached to "${toEnter.attachedToName}"` : ''}.`,
          ...(auraRefused ? [`[Aura] "${card.name}": ${auraRefused} — it enchants no one and the CR 704.5m sweep puts it into the graveyard.`] : [])]
      }
    };
  }

  // Unknown spell / trigger / ability: the caller decides (LLM enactor or
  // standard cleanup)
  // "Put a +1/+1 counter on up to one target creature. It gains first strike": used with no target, the rest of
  // the ability still happens, and nothing to a creature nobody named (CR 115.1, 608.2c).
  if (card.isAbility && !item.targetCardId && !item.targetCardIds?.length && card.ability?.effects?.length) {
    const spec = triggerTargetSpec(card.ability, card.originalCard);
    // "Up to one target creature gets -2/-1 until your next turn." says nothing else.
    const alone = /^(?:until [^,.]+, )?up to one (?:other )?target [^,.]+ (?:gets?|gains?|can't|attacks?|becomes)\b[^.]*\.?$/i.test(String(card.ability.effectText || '').trim());
    const rest = spec?.min === 0 && spec.max === 1 ? alone ? [] : card.ability.effects.filter(e => !/\btarget\b/i.test(e.raw || e.target || '') && !/(?:It|skipNextUntap)$/.test(e.kind) && !/\b(?:it|its|that (?:creature|permanent|card|land|artifact|player))\b/i.test(e.raw || '')) : null;
    const mutations = rest?.length ? toMutations({ ...card.ability, effects: rest }, { state, controller, sourceCard: card.originalCard, targetId: null, costPaid: item.costPaid, xValue: item.xValue }) : [];
    if (rest && (!rest.length || mutations.length) && (alone || !card.ability.effects.some(e => e.kind === 'unparsed'))) return { handled: true, state: applyMutations({ ...popStack(state),
      logHistory: [...state.logHistory, `[Ability] "${card.originalCard?.name || card.name}" was used with no target.`] }, mutations, controller, { ...ctx, resolvingCard: card }) };
  }
  return { handled: false };
};

const disposeSpliceHost = (popped, item, rawCtx) => {
  if (rawCtx?.fizzled) {
    return applyMutations(popped, [], item.controller, { ...rawCtx, resolvingCard: item.card, fizzled: true });
  }
  return applyMutations(popped, [], item.controller, {
    ...rawCtx,
    resolvingCard: item.card,
    ...(item.exileOnResolve ? { exileOnResolve: true } : {}),
    ...(item.rebound ? { rebound: true } : {})
  });
};

const spliceOps = {
  resolvePart: (st, sub, ctx) => resolveScriptedItem(st, sub, ctx),
  allPartTargetsInvalid: (st, sub) => allTargetsInvalid(st, sub),
  disposeHost: disposeSpliceHost
};

export const advancePendingSplice = (state, ctx = {}) => resumePendingSplice(state, ctx, spliceOps);

registerSpliceRuntime({
  applyMutations,
  continueEntryInstructions,
  resumePendingSplice: advancePendingSplice
});
registerSpliceAdvancer(advancePendingSplice);

/**
 * Standard cleanup used when the enactor is unavailable or fails:
 * pop the item and apply the default placement.
 */
/**
 * EDHREC cluster 133 — the enactor's accepted mutations for `item`, applied
 * with the item as the resolving card and its exile-on-resolve honoured (a
 * flashback spell a model resolved is exiled like any other).
 */
// EDHREC cluster 146 (review) — both count "the Nth time this ability has
// resolved this turn" as the rungs do (engine/nthResolution.js).
export const applyEnactorResolution = (state, item, accepted, ctx = {}) => {
  const { ability, originalCard } = item.card;
  // A once-each-turn trigger the AI was asked about is spent when it did something.
  const judged = ability?.unreadTrigger && ability.oncePerTurn && accepted.some(m => m.type !== 'LOG_MESSAGE');
  const counted = countedOutsideRungs(judged ? stampOncePerTurn(state, originalCard, item.controller, [{ ...ability, unreadTrigger: undefined }]) : state, item);
  return applyMutations({ ...counted, stack: (counted.stack || []).filter(s => s.instanceId !== item.instanceId) },
    accepted, item.controller, { ...ctx, resolvingCard: item.card, ...(item.exileOnResolve ? { exileOnResolve: true } : {}), ...(reboundsOnResolution(item) ? { rebound: true } : {}) });
};

// 0.101 — and what the player has to be told when that placement is all that
// happened (engine/unreadNotices.js; `ctx.reason` says why it ran).
export const resolveWithFallback = (state, item, ctx = {}) => noteUnresolved(state, item, defaultResolution(state, item, ctx), ctx);

const defaultResolution = (rawState, item, ctx = {}) => {
  const state = countedOutsideRungs(rawState, item);
  const popped = {
    ...state,
    stack: (state.stack || []).filter(s => s.instanceId !== item.instanceId)
  };
  const controller = item.controller;
  const card = item.card;

  if (card.isTrigger || card.isAbility) {
    const logs = [`[Ability/Trigger] "${card.name}" resolves and is removed from the Stack.`];
    // 0.7.12 Z8 — say so when an ACTIVATED ability did nothing because no rung
    // could read it.
    //
    // The cost is charged at activation and the effect resolves here, so an
    // ability the compiler cannot read and the enactor cannot reach (Practice
    // Mode has no enactor at all) spent the player's mana and changed nothing,
    // with one log line that reads exactly like success. Reported for manlands:
    // the Activate button appears, the mana goes, the land is still a land.
    //
    // This is the same rule the conditional atom already follows in
    // abilities.js — a deliberate nothing must not look like an unread
    // sentence, and an unread sentence must not look like a deliberate
    // nothing. Gated on an actually-unparsed effect, so an ability that
    // legitimately emitted no mutations (a condition that did not hold) says
    // nothing here.
    if (card.isAbility && ctx.reason !== 'byHand' && (card.ability?.effects || []).some(e => e.kind === 'unparsed')) {
      logs.push(`"${card.originalCard?.name || card.name}": the engine cannot read that ability's effect yet, ` +
        `so its cost was paid and nothing happened.`);
    }
    return { ...popped, logHistory: [...popped.logHistory, ...logs] };
  }
  // EDHREC cluster 551 — a mutating creature spell, through the applier's disposal.
  if (isPermanentCard(card) && card.mutating) return applyMutations(popped, [], controller, { ...ctx, resolvingCard: card, entryCastFrom: item.castFrom ?? null });
  // 0.8.4 S16 — a COPY reaches no pile: the applier's fallback drops an
  // instant or sorcery copy and mints a permanent copy as a token.
  if (card.isCopy) {
    return applyMutations(popped, [], controller, { ...ctx, resolvingCard: attachAuraOnResolve(card, item, popped) });
  }
  if (isPermanentCard(card)) {
    const toEnter = attachAuraOnResolve(card, item, popped);
    // 0.8.4 S18 — a permanent spell resolving IS a cast permanent entering.
    const entered = applyMutations(enterBattlefield(popped, toEnter, controller, { ...ctx, castEntry: true, entryCastFrom: item.castFrom ?? null }), [], controller, ctx);
    return {
      ...entered,
      logHistory: [...entered.logHistory, `[Stack Resolve] "${card.name}" resolves and enters the Battlefield.`]
    };
  }
  // EDHREC cluster 129 — an Adventure that resolves here goes on an adventure
  // through the applier's disposal, like every other resolution (an Omen into the library).
  if (isAdventureSpell(card) || isOmenSpell(card)) return applyMutations(popped, [], controller, { ...ctx, resolvingCard: card });
  // EDHREC cluster 133 — flashback (and every permission that exiles the
  // spell) is honoured here too: the applier's exile branch files it.
  if (item.exileOnResolve) return applyMutations(popped, [], controller, { ...ctx, resolvingCard: card, exileOnResolve: true });
  // EDHREC cluster 214 — buyback: the applier's disposal returns it to hand.
  // A spell that found nothing to do has still resolved: cipher may encode it, rebound exiles it, epic
  // starts (CR 702.99a, 702.88a, 702.50a).
  const rebound = !ctx.fizzled && reboundsOnResolution(item);
  if (returnsByBuyback(card) || rebound || (!ctx.fizzled && (printedCipher(card) || hasEpic(card))))
    return applyMutations(popped, [], controller, { ...ctx, resolvingCard: card, ...(rebound ? { rebound: true } : {}) });
  const graveKey = zoneKey(ownerOf(card, controller), 'Graveyard');
  return {
    ...popped,
    [graveKey]: [...(popped[graveKey] || []), restoreCastFace(card)],
    logHistory: [...popped.logHistory, `[Stack Resolve] "${card.name}" resolves and moves to Graveyard.`]
  };
};
