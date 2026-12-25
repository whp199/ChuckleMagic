import { validSharedSacrificeRequest } from '../engine/sharedSacrifice';
import { hasDiscardEntry, discardEntryCards } from '../engine/discardEntry';
import { validDrawReturnRequest } from '../engine/sylvanLibrary';
import {expectedCounterStorageRequest} from '../engine/counterStorageResolution';
import {expectedCounterMovementRequest} from '../engine/counterMovement';
import {expectedChangeTargetRequest} from '../engine/changeTarget';
import {expectedSpellExchangeRequest} from '../engine/spellExchange';
import { expectedEachOpponentTapGoadRequest, expectedSpliceColorChoiceRequest } from '../engine/splice';
import { expectedKinshipRequest } from '../engine/kinship';
import { expectedRecoverRequest } from '../engine/recover';
import { expectedEpicTargetRequest } from '../engine/epic';
import { expectedRippleMayRequest, expectedRippleBottomRequest } from '../engine/ripple';
import { expectedAuraSwapRequest } from '../engine/auraSwap';
import { gravestormInstances } from '../engine/gravestorm';
import {expectedCumulativeUpkeepRequest} from '../engine/upkeepPayments';
import {cumulativeActionMode} from '../engine/cumulativeUpkeep';
import {entryChoiceOptions} from '../engine/riot';
import {devourOf} from '../engine/devour';
import {amplifyOf,amplifyCandidates} from '../engine/amplify';
import {expectedProvokeRequest} from '../engine/provoke';
import {computeStatics} from '../engine/statics';
import {chosenTypeEntryCounterOf} from '../engine/counterAnthemShape';
import {CREATURE_TYPES,creatureTypeNames} from '../engine/creatureTypeEffects';
import {validMillSelectionRequest} from '../engine/millSelectionResolution';
import {validLibraryDigRequest} from '../engine/libraryDig';
import {cloneCandidates} from '../engine/mutations';
import {cloneShapeOf} from '../engine/abilities';
import {allOf,seatsOf,zoneKey,findPermanent} from '../engine/seats';
import {normalizeCounters} from './rules';
import {validConsultationRequest} from '../engine/consultationResolution';
import {validVillainousRepeatRequest} from '../engine/villainousRepeat';
import {validTargetedCopyRequest} from '../engine/copyTriggerResolution';
import {proliferateCandidates} from '../engine/proliferate';
import {expectedTimeTravelRequest} from '../engine/timeTravel';
import { expectedBeholdGateRequest, soleBeholdGate } from '../engine/behold';
import {UPKEEP_PAYMENT_COST,upkeepPaymentLabels,echoCost,cumulativeUpkeepCost,cumulativeUpkeepDue} from '../engine/upkeepPaymentShape';
import {wardPaymentLabels} from '../engine/wardShape';
import {validLibrarySelectionRequest,validLibrarySelectionEntry} from '../engine/librarySelectionResolution';
// EDHREC cluster 66 — the card-selection spells' parked requests.
import {validHandBottomDrawRequest,validLookHandRequest,HAND_BOTTOM_KEY,LOOK_HAND_KEY} from '../engine/cardSelectionResolution';
// EDHREC cluster 67 — the self-copy riders' parked requests.
import {validChainRequest,CHAIN_SACRIFICE_KEY,CHAIN_TARGET_KEY} from '../engine/copyRiders';
import {validGraveyardReturnCopyRequest} from '../engine/graveyardReturns';
import {randomDiscardShape} from '../engine/randomDiscardShape';
import {powerTriggerShape} from '../engine/powerTriggerShape';
import {greatestPowerDrawRecipient} from '../engine/powerTriggerResolution';
import {splitLandSearchShape,splitLandSearchLimit,splitLandSearchCandidates} from '../engine/splitLandSearchShape';
import {landReturnShape,landReturnCandidates} from '../engine/landReturnShape';
import {landEntryLifeCost} from '../engine/landEntry';
import {commanderHandShape,commanderHandCandidates} from '../engine/commanderHandShape';
import {graveyardArrivalEffect,graveyardArrivalsLeft} from '../engine/graveyardTriggerShape';
import {upkeepSacrificeShape,upkeepSacrificeCandidates} from '../engine/sacrificeUpkeepShape';
import {entryAttachmentShape} from '../engine/entryAttachmentShape';
import {cleanupDiscardCount} from '../engine/handSize';
import {triggeredLibraryOrder} from '../engine/libraryOrderShape';
import {activeDrawReplacements} from '../engine/drawReplacements';
import {counterChoiceShape} from '../engine/counterChoiceShape';
import {cycleCounterShape} from '../engine/cycleCounterShape';
import {drawAfterShape} from '../engine/drawAfterShape';
import {validDrawPutData, validDrawPutRequest} from '../engine/drawThenPut';
import {counterGrowthAbility} from '../engine/counterGrowthShape';
import {sameDrawnCard, MIRACLE_LINE, hasFirstDrawReveal, miracleCost} from '../engine/drawReveals';
import {blockCostForPlan} from '../engine/blockCosts';
import {replicateTapCost,replicateManaCost} from '../engine/replicate';
import {stormInstances} from '../engine/stackCopies';
import {frenzyShape} from '../engine/frenzyShape';
import {frenzyCandidates} from '../engine/frenzyResolution';
import {blockingContext,blockPlanProblem} from '../engine/blockRequirements';
import {blockChooserFor} from '../engine/blockingControl';
import {blockWindowOf} from './tableSeats';
import {suspendedCard} from '../engine/suspend';
import {madnessCard} from '../engine/madness';
import {compileAbilities,compiledSpellEffects,toMutations,soleTemptingOfferEffects,soleTapXPump,soleGraveyardGate,soleEachImpulse,soleImprintFromHand,soleImprintCopyCast,isEdictRider,LIVE_COUNT_KINDS} from '../engine/abilities';
import {imprintCandidates} from '../engine/imprintHand';
import {matchTriggeredAbilities} from '../engine/abilityTriggers';
import {tapAttackCandidates} from '../engine/tapAttackResolution';
import {targetRedirectionShape} from '../engine/targetRedirectionSpec';
import {copyTargetSlots} from '../engine/copyTargets';
import { openRequestsOf, PENDING_REQUEST_SLOTS } from '../engine/requests';
import { liveSeats, seatIsHuman, isSeatId } from '../engine/seats';
import { commanderEntry } from '../engine/commandZone';
import {graveyardCollectorAbility} from '../engine/graveyardCollectorShape';
import {archiveKey} from '../engine/sacrificeArchiveShape';
import {archivedCards} from '../engine/sacrificeArchive';
import { departureReturnShape } from '../engine/departureReturnShape';
import { announcedItemSpec, fixedAbilityTargets } from '../engine/zoneTargets';
import { perOpponentGraveyardTargets } from '../engine/perOpponentGraveyard';
import { chosenSourceCandidates } from '../engine/chosenSourceShield';
import {asEntersChoice} from '../engine/asEnters';
import {annihilatorCount,annihilatorDefender} from '../engine/annihilator';
import {graveyardReturnShape} from '../engine/graveyardReturns';
import {revealedHandShape} from '../engine/revealedHandShape';
import {searchThenLifeShape} from '../engine/searchThenLife';
import {revealedHandCandidates} from '../engine/revealedHand';
import {millDamageChoiceShape} from '../engine/punisherShape';
import {expectedMyriadRequest} from '../engine/myriad';
import {discardDrawShape} from '../engine/discardDraw';
import {hasOpposingEntryCopy,triggerStage,activationCopyOf} from '../engine/stackCopies';
// EDHREC cluster 132 — a name choice may allow lands (Pithing Needle, Sorcerous
// Spyglass: no `nonland`) as well as refuse them (Phyrexian Revoker).
const nameFlagOk = request => request.nonland === undefined || typeof request.nonland === 'boolean';

// EDHREC cluster 554 — a cumulative mana cost may carry hybrid pips ({W/U} per age counter).
const CUMULATIVE_MANA = /^(?:\{(?:\d+|[WUBRGC]|[WUBRG]\/[WUBRG])\})+$/;
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => typeof value === 'string' && value.length > 0;
const strings = value => Array.isArray(value) && value.every(text);
const distinct = value => strings(value) && new Set(value).size === value.length;
const card = value => record(value) && text(value.instanceId) && text(value.name);
const count = value => Number.isSafeInteger(value) && value >= 0;

// A parked continuation must be data. JSON.stringify alone silently drops
// callbacks and invokes getters/toJSON, so inspect values without running them.
const dataOnly = root => {
  const ancestors = new Set();
  let nodes = 0;
  const visit = (value, depth = 0) => {
    if (++nodes > 250000 || depth > 100) return false;
    if (value == null || ['string', 'boolean', 'undefined'].includes(typeof value)) return true;
    if (typeof value === 'number') return Number.isFinite(value);
    if (typeof value !== 'object' || ancestors.has(value)) return false;
    const array = Array.isArray(value), proto = Object.getPrototypeOf(value);
    if (!array && proto !== Object.prototype && proto !== null || Object.getOwnPropertySymbols(value).length) return false;
    ancestors.add(value);
    const descriptors = Object.getOwnPropertyDescriptors(value);
    if (array && Object.keys(descriptors).length !== value.length + 1) return false;
    const ok = Object.entries(descriptors).every(([key, descriptor]) => {
      if (array && key === 'length') return true;
      if (['__proto__', 'prototype', 'constructor'].includes(key) || !Object.hasOwn(descriptor, 'value')) return false;
      if (array && (!/^(0|[1-9]\d*)$/.test(key) || Number(key) >= value.length)) return false;
      if (array && descriptor.value === undefined) return false;
      return visit(descriptor.value, depth + 1);
    });
    ancestors.delete(value);
    return ok;
  };
  return visit(root);
};

const choiceCards = request => Array.isArray(request.cards) && request.cards.every(card) &&
  distinct(request.cards.map(c => c.instanceId)) && count(request.min) && count(request.max) &&
  request.min <= request.max && request.max <= request.cards.length;

const knownRequest = (state, key, request) => {
  const seats = liveSeats(state), atTable = seat => seats.includes(seat);
  const human = seat => atTable(seat) && seatIsHuman(state, seat);
  if(key==='pendingLandRequests'&&request.type==='shockChoice'){
    const land=(state[request.controller+'Battlefield']||[]).find(c=>c.instanceId===request.instanceId);
    const cost=landEntryLifeCost(land);
    return human(request.controller)&&!!land&&land.tapped===true&&request.cardName===land.name&&cost!==null&&
      (request.lifeCost===undefined||request.lifeCost===cost)&&text(request.prompt)&&Array.isArray(request.options)&&
      request.options.length===2&&request.options[0].id==='pay'&&request.options[1].id==='tapped'&&
      request.options.every(o=>text(o.label)&&(o.disabled===undefined||typeof o.disabled==='boolean'));
  }
  if(key==='pendingKeepSacrifice'){
    // EDHREC cluster 136 — what follows the sacrifice (Kefka's transform, a draw,
    // a token, mana): at most four such riders, on the two-seat payload and on a walk's shape.
    const validAfter=after=>after===undefined||(Array.isArray(after)&&after.length<=4&&after.every(isEdictRider));
    const validShape=shape=>record(shape)&&['creature','permanent','artifact','enchantment','land'].includes(shape.filter||'creature')&&
      (count(shape.sacrifice)!==count(shape.keep))&&(shape.nontoken===undefined||typeof shape.nontoken==='boolean')&&validAfter(shape.after);
    if(!human('player')||!text(request.sourceCardName)||!validShape(request)||!validAfter(request.payload?.after)||
      (request.payload?.resolvingCard!==undefined&&!card(request.payload.resolvingCard)))return false;
    if(request.resumeKey===undefined)return request.audience===undefined&&request.remainingSeats===undefined&&request.answers===undefined;
    return request.resumeKey==='keepSacrifice'&&request.audience==='player'&&atTable(request.controller)&&
      validShape(request.payload?.shape)&&distinct(request.remainingSeats)&&request.remainingSeats.every(s=>atTable(s)&&s!=='player')&&
      Array.isArray(request.answers)&&request.answers.every(a=>record(a)&&atTable(a.seat)&&a.seat!=='player'&&distinct(a.answer))&&
      new Set(request.answers.map(a=>a.seat)).size===request.answers.length&&
      request.answers.every(a=>!request.remainingSeats.includes(a.seat));
  }
  const stackItem = id => (state.stack || []).find(item => item.instanceId === id);
  // EDHREC cluster 137 — a count-sized effect saved inside a continuation:
  // a live count, one to eight concrete parts (never another wrapper), and a
  // finite unit for every scaled field.
  const countSized = mutation => record(mutation.xFrom) && LIVE_COUNT_KINDS.has(mutation.xFrom.kind) && atTable(mutation.controller) &&
    // EDHREC cluster 139 — the casualty records a deferred count carries.
    (mutation.priorCasualties === undefined || (Array.isArray(mutation.priorCasualties) && mutation.priorCasualties.every(record))) &&
    Array.isArray(mutation.parts) && mutation.parts.length >= 1 && mutation.parts.length <= 8 &&
    mutation.parts.every(part => record(part) && record(part.mutation) && text(part.mutation.type) && part.mutation.type !== 'COUNT_SIZED' &&
      (part.scale === undefined || (record(part.scale) && Object.values(part.scale).every(Number.isFinite))));
  const mutationStep = step => record(step) && atTable(step.controller) && Array.isArray(step.mutations) &&
    step.mutations.every(mutation => record(mutation) && text(mutation.type) && (mutation.type !== 'COUNT_SIZED' || countSized(mutation))) &&
    (step.context === undefined || record(step.context));
  const attachmentRef = value => record(value) && (value.kind === 'player' ? atTable(value.controller) :
    value.kind === 'permanent' && text(value.cardId) && (value.enteredAt === null || Number.isFinite(value.enteredAt)));
  const refs = value => Array.isArray(value) && value.every(attachmentRef);
  const tokenRecipe = value => record(value) && value.type === 'CREATE_TOKEN' && atTable(value.controller) &&
    (value.amount === undefined || count(value.amount));
  const tokenTransaction = transaction => {
    const data = transaction?.payload;
    return record(transaction) && transaction.resumeKey === 'tokenEntry' && human(transaction.controller) &&
      text(transaction.answerKey) && refs(transaction.eligibleHosts) && record(data) && atTable(data.controller) &&
      refs(data.eligibleHosts) && Array.isArray(data.recipes) && data.recipes.length > 0 && data.recipes.every(tokenRecipe) &&
      (transaction.context === undefined || record(transaction.context));
  };
  const plannedToken = transaction => tokenTransaction(transaction) && transaction.payload.normalized === true &&
    Array.isArray(transaction.payload.groups) && transaction.payload.groups.length === transaction.payload.recipes.length &&
    transaction.payload.groups.every(group => record(group) && tokenRecipe(group.recipe) && Array.isArray(group.tokens) &&
      group.tokens.length === (group.recipe.amount ?? 1) && group.tokens.every(card)) &&
    distinct(transaction.payload.groups.flatMap(group => group.tokens.map(card => card.instanceId))) &&
    transaction.payload.groups.some(group => group.recipe.controller === transaction.controller &&
      group.tokens.some(card => card.instanceId === transaction.answerKey));

  const sacrificeEntry = (mutation, controller, origin) => {
    const link=mutation?.sacrificeReturn;
    const source=link&&(state[link.zoneKey]||[]).find(c=>c.instanceId===link.cardId);
    return human(controller)&&mutation?.type==='MOVE_CARD'&&mutation.to==='battlefield'&&mutation.controller===controller&&
      atTable(link?.owner)&&['Graveyard','Exile'].some(zone=>link.zoneKey===link.owner+zone)&&
      text(link.objectId)&&text(link.cardId)&&text(link.cardName)&&mutation.cardId===link.cardId&&
      source?.sacrificeReturn?.id===link.objectId&&source.sacrificeReturn.zoneKey===link.zoneKey&&
      origin?.cardId===link.cardId&&origin.zoneKey===link.zoneKey&&origin.sacrificeReturnId===link.objectId&&
      (origin.graveyardObjectId===undefined||origin.graveyardObjectId===source.graveyardObjectId)&&
      (origin.graveyardArrivalId===undefined||origin.graveyardArrivalId===source.graveyardArrivalId);
  };
  const drawPutEntry = (mutation, controller, continuations) => {
    const finish = continuations?.flatMap(step => step.mutations || []).find(m => m.type === 'FINISH_DRAW_PUT');
    const source = (state[zoneKey(controller, 'Hand')] || []).find(c => c.instanceId === mutation?.cardId);
    return human(controller) && mutation?.type === 'PUT_FROM_HAND' && mutation.controller === controller && !!source &&
      validDrawPutData(state, finish) && finish.item.controller === controller && finish.cardId === mutation.cardId &&
      JSON.stringify(mutation.types) === JSON.stringify(finish.put.types) && mutation.tapped === !!finish.put.tapped &&
      Array.isArray(continuations) && continuations.every(mutationStep);
  };
  if (key === 'pendingCardPick' && request.rider?.batchReturn?.type === 'PUT_FROM_HAND') {
    const rider = request.rider, shape = cloneShapeOf(rider.card);
    const expected = shape && cloneCandidates(state, rider.card, rider.controller, shape, {}).map(c => c.instanceId);
    return drawPutEntry(rider.batchReturn, rider.controller, rider.entryContinuations) && request.action === 'enterAsCopy' &&
      rider.entryDeferred === true && rider.card.instanceId === rider.batchReturn.cardId &&
      JSON.stringify(rider.shape) === JSON.stringify(shape) && JSON.stringify(request.candidateIds) === JSON.stringify(expected) &&
      request.count === 1 && request.min === 0 && !request.then && !request.rest && !request.resumeKey;
  }
  if (key === 'pendingAsEntersChoice' && request.kind !== 'discardEntry' && request.deferredMutation?.mutation?.type === 'PUT_FROM_HAND') {
    const deferred = request.deferredMutation, mutation = deferred.mutation;
    const source = (state[zoneKey(request.controller, 'Hand')] || []).find(c => c.instanceId === mutation.cardId);
    const choice = source && asEntersChoice(source);
    return drawPutEntry(mutation, request.controller, request.continuations) && deferred.controller === request.controller &&
      deferred.answerKey === mutation.cardId && text(request.cardId) && request.cardName === source.name &&
      deferred.origin?.cardId === mutation.cardId && deferred.origin.zoneKey === zoneKey(request.controller, 'Hand') &&
      (deferred.origin.enteredAt === undefined || deferred.origin.enteredAt === source.enteredAt) &&
      choice?.kind === request.kind && ['cardName', 'player'].includes(request.kind) && request.chosen === null &&
      (request.kind === 'player' ? distinct(request.playerOptions) && request.playerOptions.every(atTable) :
        request.nonland === choice.nonland && distinct(request.options) && request.options.length > 0);
  }
  // A plain resolving clone or land play owns its entering card while the
  // battlefield choice is open. Complex entry transactions use their own gates.
  if(key==='pendingCardPick'&&request.action==='enterAsCopy'&&request.rider&&
      !request.rider.entryTransaction&&!request.rider.batchEntry&&!request.rider.batchReturn){
    const rider=request.rider,shape=cloneShapeOf(rider.card),context=rider.context||{};
    if(!card(rider.card)||!human(rider.controller)||!shape||!record(rider.overrides)||
      Object.keys(rider.overrides).length||Object.keys(rider).some(k=>!['card','controller','shape','overrides','context'].includes(k))||
      request.then||request.rest||request.resumeKey||request.count!==1||request.min!==0||!text(request.pickId)||
      request.sourceCardName!==rider.card.name||request.zone!==zoneKey(rider.controller,'Battlefield')||
      JSON.stringify(request.zones)!==JSON.stringify(seatsOf(state).map(side=>zoneKey(side,'Battlefield')))||
      JSON.stringify(rider.shape)!==JSON.stringify(shape)||
      ['Battlefield','Hand','Graveyard','Exile','Library'].some(zone=>allOf(state,zone).some(c=>c.instanceId===rider.card.instanceId))||
      state.stack?.some(i=>i.card?.instanceId===rider.card.instanceId))return false;
    if(context.castEntry&&(!card(context.entryCastCard)||JSON.stringify(context.entryCastCard)!==JSON.stringify(rider.card)))return false;
    const expected=cloneCandidates(state,rider.card,rider.controller,shape,context).map(c=>c.instanceId);
    return distinct(request.candidateIds)&&expected.length>0&&JSON.stringify(expected)===JSON.stringify(request.candidateIds);
  }

  if(key==='pendingCardPick'&&request.rider?.batchReturn?.sacrificeReturn){
    const rider=request.rider,mutation=rider.batchReturn;
    return request.action==='enterAsCopy'&&rider.entryDeferred===true&&card(rider.card)&&record(rider.shape)&&
      mutation.entrySources?.length===1&&sacrificeEntry(mutation,rider.controller,mutation.entrySources[0])&&
      rider.card.instanceId===mutation.cardId&&refs(mutation.entryEligibleHosts)&&
      request.count===1&&request.min===0&&text(request.pickId)&&distinct(request.candidateIds)&&
      request.candidateIds.every(id=>mutation.entryEligibleHosts.some(ref=>ref.kind==='permanent'&&ref.cardId===id))&&
      !request.then&&!request.rest&&!request.resumeKey&&
      (rider.entryContinuations===undefined||Array.isArray(rider.entryContinuations)&&rider.entryContinuations.every(mutationStep));
  }

  if (key === 'pendingCardPick' && request.rider?.entryTransaction?.resumeKey === 'tokenEntry') {
    const transaction = request.rider.entryTransaction, data = transaction.payload;
    if (!tokenTransaction(transaction) || request.count !== 1 || request.min !== 0 || !text(request.pickId) ||
        !distinct(request.candidateIds) || request.then || request.rest ||
        request.rider.entryContinuations !== undefined && (!Array.isArray(request.rider.entryContinuations) ||
          !request.rider.entryContinuations.every(mutationStep))) return false;
    if (request.action === 'enterAsCopy') return plannedToken(transaction) && !request.resumeKey &&
      card(request.rider.card) && request.rider.card.instanceId === transaction.answerKey &&
      request.rider.controller === transaction.controller && record(request.rider.shape);
    const replacement = data.replacement;
    return request.action === 'esixCopy' && request.resumeKey === 'tokenCreationReplacement' &&
      request.controller === transaction.controller && request.audience === transaction.controller && !data.normalized &&
      record(replacement) && replacement.controller === transaction.controller &&
      Array.isArray(data.replacedControllers) && data.replacedControllers.every(atTable) &&
      data.replacedControllers.includes(transaction.controller) && Array.isArray(replacement.recipeIndexes) &&
      replacement.recipeIndexes.length > 0 && new Set(replacement.recipeIndexes).size === replacement.recipeIndexes.length &&
      replacement.recipeIndexes.every(index => count(index) && data.recipes[index]?.controller === transaction.controller);
  }

  if(key==='pendingCardPick'&&request.rider?.entryTransaction?.resumeKey==='libraryEntry'){
    const transaction=request.rider.entryTransaction;
    return human(transaction.controller)&&validLibrarySelectionEntry(state,transaction)&&request.action==='enterAsCopy'&&
      request.count===1&&request.min===0&&text(request.pickId)&&distinct(request.candidateIds)&&
      request.rider.controller===transaction.controller&&card(request.rider.card)&&request.rider.card.instanceId===transaction.answerKey&&
      record(request.rider.shape)&&refs(transaction.eligibleHosts)&&request.candidateIds.every(id=>transaction.eligibleHosts.some(ref=>ref.cardId===id))&&
      !request.then&&!request.rest&&!request.resumeKey&&
      (request.rider.entryContinuations===undefined||Array.isArray(request.rider.entryContinuations)&&request.rider.entryContinuations.every(mutationStep));
  }
  if (key === 'pendingAsEntersChoice') {
    if (request.kind === 'discardEntry') {
      const entry = request.deferredEntry, mutation = request.deferredMutation, batch = request.deferredBatch, transaction = request.deferredTransaction;
      if (!human(request.controller) || !card(request.choiceCard) || !hasDiscardEntry(request.choiceCard) ||
          [entry, mutation, batch, transaction].filter(Boolean).length !== 1 || request.rest?.length ||
          !distinct(request.options) || request.options.at(-1) !== 'decline' ||
          !Array.isArray(request.optionLabels) || request.optionLabels.length !== request.options.length ||
          request.continuations !== undefined && (!Array.isArray(request.continuations) || !request.continuations.every(mutationStep))) return false;
      const lands = discardEntryCards(state, request.choiceCard, request.controller).map(c => c.instanceId);
      if (!request.options.slice(0, -1).every(id => lands.includes(id))) return false;
      if (entry) return card(entry.card) && entry.controller === request.controller && hasDiscardEntry(request.choiceCard) && record(entry.overrides);
      if (mutation) return record(mutation.mutation) && atTable(mutation.controller) && text(mutation.answerKey) &&
        ['MOVE_CARD', 'PUT_FROM_HAND', 'FINISH_LIBRARY_DIG', 'RETURN_ALL_FROM_GRAVEYARD', 'RETURN_ALL_GRAVEYARDS'].includes(mutation.mutation.type);
      if (batch) return batch.controller === request.controller && Array.isArray(batch.cards) && batch.cards.every(card) && record(batch.overrides);
      if (transaction?.resumeKey === 'tokenEntry') return plannedToken(transaction) && transaction.controller === request.controller;
      if (transaction?.resumeKey === 'libraryEntry') return validLibrarySelectionEntry(state, transaction) && transaction.controller === request.controller;
      return false;
    }
    if(request.deferredTransaction?.resumeKey==='libraryEntry'&&request.kind==='creatureType'&&!chosenTypeEntryCounterOf(request.choiceCard)){
      const transaction=request.deferredTransaction;
      return human(request.controller)&&request.controller===transaction.controller&&validLibrarySelectionEntry(state,transaction)&&
        text(request.cardId)&&request.cardName===transaction.payload.assignments.battlefield[0].name&&request.chosen===null&&distinct(request.options)&&request.options.length>0&&
        !request.deferredEntry&&!request.deferredMutation&&!request.deferredBatch&&(!request.rest||!request.rest.length)&&
        (request.continuations===undefined||Array.isArray(request.continuations)&&request.continuations.every(mutationStep));
    }
    if(request.deferredMutation?.mutation?.sacrificeReturn){
      const deferred=request.deferredMutation,mutation=deferred.mutation;
      const choice=request.kind==='auraAttachment'?card(request.choiceCard)&&refs(request.options)&&request.options.length>0&&refs(deferred.eligibleHosts):
        request.kind==='player'?distinct(request.playerOptions)&&request.playerOptions.length>0&&request.playerOptions.every(atTable):
          ['cardName','creatureType','cardType','color','mode','chapter'].includes(request.kind)&&distinct(request.options)&&request.options.length>0;
      return choice&&sacrificeEntry(mutation,request.controller,deferred.origin)&&deferred.controller===request.controller&&
        text(request.cardId)&&text(request.cardName)&&request.chosen===null&&deferred.answerKey===mutation.cardId&&
        (deferred.context===undefined||record(deferred.context))&&!request.deferredEntry&&!request.deferredBatch&&!request.deferredTransaction&&
        !request.rest?.length&&(request.continuations===undefined||Array.isArray(request.continuations)&&request.continuations.every(mutationStep));
    }
    if(request.deferredMutation?.mutation?.unearthed){
      const deferred=request.deferredMutation,mutation=deferred.mutation,origin=deferred.origin;
      const source=origin&&(state[origin.zoneKey]||[]).find(c=>c.instanceId===origin.cardId&&c.graveyardObjectId===origin.graveyardObjectId);
      const choice=request.kind==='cardName'?nameFlagOk(request)&&distinct(request.options)&&request.options.length>0:
        request.kind==='player'?distinct(request.playerOptions)&&request.playerOptions.length>0&&request.playerOptions.every(atTable):
          ['creatureType','cardType','color','mode','chapter'].includes(request.kind)&&distinct(request.options)&&request.options.length>0;
      return choice&&human(request.controller)&&text(request.cardId)&&text(request.cardName)&&request.chosen===null&&
        deferred.controller===request.controller&&mutation.type==='MOVE_CARD'&&mutation.to==='battlefield'&&mutation.controller===request.controller&&
        text(mutation.unearthed.id)&&text(mutation.unearthed.sourceName)&&text(deferred.answerKey)&&mutation.cardId===deferred.answerKey&&
        origin?.cardId===mutation.cardId&&origin.zoneKey===request.controller+'Graveyard'&&text(origin.graveyardObjectId)&&!!source&&
        (deferred.context===undefined||record(deferred.context))&&!request.deferredEntry&&!request.deferredBatch&&!request.deferredTransaction&&
        !request.rest?.length&&(request.continuations===undefined||Array.isArray(request.continuations)&&request.continuations.every(mutationStep));
    }
    // EDHREC cluster 221 — devour's as-enters sacrifice: a card entering from
    // another zone, offered its controller's own permanents.
    if(request.kind==='devour'){
      const entry=request.deferredEntry;
      return human(request.controller)&&card(request.choiceCard)&&!!devourOf(request.choiceCard)&&text(request.cardId)&&request.chosen===null&&
        distinct(request.options)&&request.options.length>0&&Array.isArray(request.optionLabels)&&request.optionLabels.length===request.options.length&&
        request.options.every(id=>(state[request.controller+'Battlefield']||[]).some(c=>c.instanceId===id))&&
        !!entry&&!request.deferredMutation&&!request.deferredBatch&&!request.deferredTransaction&&!request.rest?.length&&
        card(entry.card)&&entry.controller===request.controller&&record(entry.overrides)&&(entry.context===undefined||record(entry.context));
    }
    // EDHREC cluster 560 — amplify's as-enters hand reveal: offered cards must
    // match the hand cards sharing a creature type with the entering card.
    if(request.kind==='amplify'){
      const amp=card(request.choiceCard)?amplifyOf(request.choiceCard):null;
      if(!human(request.controller)||!amp||request.amplifyAmount!==amp.amount||!text(request.cardId)||
        request.cardName!==request.choiceCard.name||request.chosen!==null||request.rest?.length||
        request.continuations!==undefined&&(!Array.isArray(request.continuations)||!request.continuations.every(mutationStep)))return false;
      const ampStatics=computeStatics(state);
      const expected=amplifyCandidates(state[request.controller+'Hand']||[],request.choiceCard,
        c=>creatureTypeNames(c,ampStatics),c=>creatureTypeNames(c,ampStatics));
      if(!expected.length||JSON.stringify(request.options)!==JSON.stringify(expected.map(c=>c.instanceId))||
        JSON.stringify(request.optionLabels)!==JSON.stringify(expected.map(c=>c.name)))return false;
      if([request.deferredEntry,request.deferredMutation,request.deferredBatch,request.deferredTransaction].filter(Boolean).length!==1)return false;
      const entry=request.deferredEntry,mutation=request.deferredMutation,batch=request.deferredBatch;
      if(entry)return card(entry.card)&&entry.controller===request.controller&&record(entry.overrides)&&(entry.context===undefined||record(entry.context));
      if(mutation)return mutation.controller===request.controller&&mutation.mutation?.type==='MOVE_CARD'&&
        mutation.mutation.to==='battlefield'&&text(mutation.answerKey)&&mutation.mutation.cardId===mutation.answerKey&&
        mutation.origin?.cardId===mutation.answerKey&&seats.some(side=>['Hand','Library','Graveyard','Exile'].some(zone=>mutation.origin.zoneKey===side+zone));
      if(batch)return Array.isArray(batch.cards)&&batch.cards.every(card)&&batch.cards.some(c=>c.instanceId===batch.answerKey)&&
        batch.controller===request.controller&&record(batch.overrides)&&(batch.context===undefined||record(batch.context));
      return false;
    }
    if(request.kind==='riot'||request.kind==='chapter'||request.kind==='creatureType'&&chosenTypeEntryCounterOf(request.choiceCard)){
      const choice=request.kind==='riot'?{kind:'riot',options:entryChoiceOptions(state,request.choiceCard,request.controller)}:asEntersChoice(request.choiceCard);
      const validOptions=['riot','chapter'].includes(request.kind)?JSON.stringify(choice?.options)===JSON.stringify(request.options):
        distinct(request.options)&&request.options.length>0&&request.options.every(type=>CREATURE_TYPES.includes(type));
      if(choice?.kind!==request.kind||!validOptions||
        !human(request.controller)||!text(request.cardId)||request.cardName!==request.choiceCard.name||request.chosen!==null||
        [request.deferredEntry,request.deferredMutation,request.deferredBatch,request.deferredTransaction].filter(Boolean).length!==1||
        request.rest?.length||request.continuations!==undefined&&(!Array.isArray(request.continuations)||!request.continuations.every(mutationStep)))return false;
      const entry=request.deferredEntry,mutation=request.deferredMutation,transaction=request.deferredTransaction,batch=request.deferredBatch;
      if(entry)return card(entry.card)&&entry.controller===request.controller&&record(entry.overrides)&&
        (entry.context===undefined||record(entry.context));
      if(mutation)return mutation.controller===request.controller&&mutation.mutation?.type==='MOVE_CARD'&&
        mutation.mutation.to==='battlefield'&&text(mutation.answerKey)&&mutation.mutation.cardId===mutation.answerKey&&
        mutation.origin?.cardId===mutation.answerKey&&seats.some(side=>['Hand','Library','Graveyard','Exile'].some(zone=>mutation.origin.zoneKey===side+zone));
      if(transaction?.resumeKey==='tokenEntry')return plannedToken(transaction)&&transaction.controller===request.controller;
      if(batch)return Array.isArray(batch.cards)&&batch.cards.every(card)&&batch.cards.some(c=>c.instanceId===batch.answerKey)&&
        batch.controller===request.controller&&record(batch.overrides)&&(batch.context===undefined||record(batch.context));
      if(transaction?.resumeKey==='libraryEntry'){
        const data=transaction.payload;
        return transaction.controller===request.controller&&data?.controller===request.controller&&record(data.request)&&
          atTable(data.request.libraryOwner)&&record(data.assignments)&&Array.isArray(data.assignments.battlefield)&&
          data.assignments.battlefield.some(c=>c.instanceId===transaction.answerKey)&&
          Object.entries(data.assignments).every(([destination,cards])=>['battlefield','hand','graveyard','top','exile','reveal'].includes(destination)&&Array.isArray(cards)&&cards.every(card))&&
          Array.isArray(data.newLibrary)&&data.newLibrary.every(card)&&record(data.overrides)&&
          transaction.origin?.zoneKey===data.request.libraryOwner+'Library'&&transaction.origin.cardId===transaction.answerKey;
      }
      return false;
    }
    if(request.deferredMutation?.mutation?.entryLifePayment!==undefined){
      const deferred=request.deferredMutation,mutation=deferred.mutation,origin=deferred.origin;
      const target=origin&&(state[origin.zoneKey]||[]).find(c=>c.instanceId===origin.cardId&&c.graveyardArrivalId===origin.graveyardArrivalId);
      const choice=request.kind==='cardName'?nameFlagOk(request)&&distinct(request.options)&&request.options.length>0:
        request.kind==='player'&&distinct(request.playerOptions)&&request.playerOptions.length>0&&request.playerOptions.every(atTable);
      return choice&&human(request.controller)&&text(request.cardId)&&text(request.cardName)&&request.chosen===null&&
        deferred.controller===request.controller&&mutation.type==='MOVE_CARD'&&mutation.to==='battlefield'&&mutation.controller===request.controller&&
        count(mutation.entryLifePayment)&&JSON.stringify(mutation.entryAddedTypes)==='["Warlock"]'&&
        text(deferred.answerKey)&&mutation.cardId===deferred.answerKey&&origin?.cardId===mutation.cardId&&text(origin.graveyardArrivalId)&&
        seats.some(side=>side!==request.controller&&origin.zoneKey===side+'Graveyard')&&!!target&&
        (deferred.context===undefined||record(deferred.context))&&!request.deferredEntry&&!request.deferredBatch&&
        (request.continuations===undefined||Array.isArray(request.continuations)&&request.continuations.every(mutationStep));
    }
    if(['undying','persist'].includes(request.deferredMutation?.mutation?.keywordReturn)){
      const deferred=request.deferredMutation,mutation=deferred.mutation,origin=deferred.origin;
      return request.kind==='cardName'&&nameFlagOk(request)&&human(request.controller)&&text(request.cardId)&&
        text(request.cardName)&&strings(request.options)&&request.options.length>0&&request.chosen===null&&
        atTable(deferred.controller)&&mutation.type==='MOVE_CARD'&&mutation.to==='battlefield'&&mutation.controller===request.controller&&
        mutation.entryCounters?.[mutation.keywordReturn==='persist'?'-1/-1':'+1/+1']===1&&Object.keys(mutation.entryCounters).length===1&&
        text(deferred.answerKey)&&mutation.cardId===deferred.answerKey&&record(origin)&&origin.cardId===mutation.cardId&&
        origin.zoneKey===request.controller+'Graveyard'&&text(origin.graveyardObjectId)&&
        (deferred.context===undefined||record(deferred.context))&&!request.deferredEntry&&!request.deferredBatch&&
        (request.continuations===undefined||Array.isArray(request.continuations)&&request.continuations.every(mutationStep));
    }
    if (request.deferredTransaction?.resumeKey === 'tokenEntry') {
      const transaction = request.deferredTransaction;
      if (!plannedToken(transaction) || request.controller !== transaction.controller || !text(request.cardId) ||
          !text(request.cardName) || request.deferredEntry || request.deferredMutation || request.deferredBatch || request.rest ||
          request.continuations !== undefined && (!Array.isArray(request.continuations) || !request.continuations.every(mutationStep))) return false;
      if (request.kind === 'auraAttachment') return request.chosen === null && card(request.choiceCard) &&
        request.choiceCard.instanceId === transaction.answerKey && refs(request.options) && request.options.length > 0;
      if (request.kind === 'attackingDefender') return Array.isArray(request.defenderOptions) && request.defenderOptions.length > 0 &&
        request.defenderOptions.every(value => record(value) && atTable(value.controller) &&
          (value.cardId === undefined || value.cardId === null || text(value.cardId)));
      if (request.chosen !== null) return false;
      if (request.kind === 'player') return distinct(request.playerOptions) && request.playerOptions.every(atTable);
      return ['cardName','creatureType','cardType','color','mode'].includes(request.kind) && distinct(request.options) && request.options.length > 0;
    }
    if (request.kind === 'auraAttachment') {
      const attachment = value => record(value) && (value.kind === 'player' ? atTable(value.controller) :
        value.kind === 'permanent' && text(value.cardId) && (value.enteredAt === null || Number.isFinite(value.enteredAt)));
      const refs = value => Array.isArray(value) && value.every(attachment);
      const deferred = request.deferredMutation || request.deferredTransaction;
      const origin = value => record(value) && text(value.cardId) &&
        seats.some(seat => ['Hand', 'Library', 'Graveyard', 'Exile', 'Battlefield'].some(zone => value.zoneKey === seat + zone)) &&
        (value.enteredAt === undefined || Number.isFinite(value.enteredAt)) &&
        (value.graveyardObjectId === undefined || text(value.graveyardObjectId));
      if (!human(request.controller) || !text(request.cardId) || !text(request.cardName) ||
          !card(request.choiceCard || request.preparedAura) || request.chosen !== null ||
          !refs(request.options) || !request.options.length || !record(deferred) ||
          !atTable(deferred.controller) || !text(deferred.answerKey) || !refs(deferred.eligibleHosts) ||
          !origin(deferred.origin) || request.deferredEntry || request.deferredBatch ||
          request.deferredMutation && request.deferredTransaction ||
          request.rest !== undefined && (!Array.isArray(request.rest) || request.rest.length) ||
          request.continuations !== undefined && (!Array.isArray(request.continuations) || !request.continuations.every(mutationStep))) return false;
      if (request.deferredMutation) {
        const mutation = deferred.mutation;
        return record(mutation) && mutation.type === 'MOVE_CARD' && mutation.to === 'battlefield' &&
          mutation.cardId === deferred.answerKey && deferred.origin.cardId === deferred.answerKey;
      }
      const data = deferred.payload;
      if (deferred.resumeKey !== 'libraryEntry' || !record(data) || data.controller !== request.controller ||
          !record(data.request) || !atTable(data.request.libraryOwner) || !record(data.assignments) ||
          !Array.isArray(data.assignments.battlefield) || !data.assignments.battlefield.some(c => c.instanceId === deferred.answerKey) ||
          !Array.isArray(data.newLibrary) || !data.newLibrary.every(card) || !record(data.overrides)) return false;
      return Object.entries(data.assignments).every(([destination, cards]) =>
        ['battlefield', 'hand', 'graveyard', 'top', 'exile', 'reveal'].includes(destination) && Array.isArray(cards) && cards.every(card)) &&
        deferred.origin.zoneKey === data.request.libraryOwner + 'Library';
    }
    const entry = request.deferredEntry;
    if(entry?.overrides?.allAsEntersChoices&&/\bland\b/i.test(entry.card?.typeLine||'')){
      const choice=asEntersChoice(entry.card);
      const finish=request.continuations?.find(step=>step.mutations?.some(m=>m.type==='FINISH_LAND_PLAY'));
      const mutation=finish?.mutations.find(m=>m.type==='FINISH_LAND_PLAY');
      return !!choice&&request.kind===choice.kind&&human(request.controller)&&entry.controller===request.controller&&
        text(request.cardId)&&request.cardName===entry.card.name&&card(entry.card)&&request.chosen===null&&
        distinct(request.options)&&request.options.length>0&&!request.rest?.length&&!request.deferredMutation&&!request.deferredBatch&&!request.deferredTransaction&&
        (entry.context===undefined||record(entry.context))&&Array.isArray(request.continuations)&&request.continuations.every(mutationStep)&&
        finish?.controller===request.controller&&card(mutation.card)&&mutation.card.instanceId===entry.card.instanceId&&
        typeof mutation.fromExile==='boolean'&&distinct(mutation.previousStackIds);
    }
    return request.kind === 'cardName' && nameFlagOk(request) && human(request.controller) &&
      text(request.cardId) && text(request.cardName) && strings(request.options) && request.options.length > 0 &&
      request.chosen === null && record(entry) && card(entry.card) && entry.controller === request.controller &&
      record(entry.overrides) && (entry.context === undefined || record(entry.context)) &&
      !request.deferredBatch && !request.deferredMutation &&
      (request.rest === undefined || Array.isArray(request.rest) && request.rest.length === 0) &&
      (request.continuations === undefined || Array.isArray(request.continuations) && request.continuations.every(mutationStep));
  }

  if (key === 'pendingResolutionCast' && request.drawReveal?.kind === 'miracle') {
    const item = stackItem(request.sourceItemId), candidate = sameDrawnCard(state, request.controller, request.drawReveal);
    return human(request.controller) && item?.controller === request.controller && item?.card?.drawReveal?.kind === 'miracle' &&
      candidate && JSON.stringify(item.card.drawReveal) === JSON.stringify(request.drawReveal) &&
      request.alternativeCost === miracleCost(candidate) && request.sourceZone === 'Hand' && request.cleanup === 'stay' &&
      distinct(request.cardIds) && request.cardIds.length === 1 && request.cardIds[0] === candidate.instanceId &&
      Array.isArray(request.exiledIds) && request.exiledIds.length === 0 && !request.finishCard;
  }
  if(key==='pendingResolutionCast'&&request.suspendHaste===true){
    const item=stackItem(request.sourceItemId),record=item?.card?.suspend;
    const candidate=record&&suspendedCard(state,record);
    return human(request.controller)&&item?.controller===request.controller&&record?.controller===request.controller&&record.action==='cast'&&
      request.cleanup==='remainExiled'&&request.multiple===false&&request.finishCard===undefined&&request.sourceZone===undefined&&
      distinct(request.cardIds)&&request.cardIds.length===1&&distinct(request.exiledIds)&&request.exiledIds.length===1&&
      request.cardIds[0]===request.exiledIds[0]&&candidate?.instanceId===request.cardIds[0]&&
      candidate.castPermission?.by===request.controller&&candidate.castPermission?.free===true&&candidate.castPermission?.resolutionOnly===item.instanceId;
  }
  // EDHREC cluster 211 — madness: the trigger's own card, still that exiled
  // object, castable only at the madness cost the trigger names.
  if(key==='pendingResolutionCast'&&request.cleanup==='madness'){
    const item=stackItem(request.sourceItemId),record=item?.card?.madness;
    const candidate=record&&madnessCard(state,record);
    return human(request.controller)&&item?.controller===request.controller&&!!record&&request.alternativeCost===record.cost&&
      request.multiple===undefined&&request.finishCard===undefined&&request.sourceZone===undefined&&
      distinct(request.cardIds)&&request.cardIds.length===1&&distinct(request.exiledIds)&&request.exiledIds.length===1&&
      request.cardIds[0]===request.exiledIds[0]&&candidate?.instanceId===request.cardIds[0]&&
      candidate.castPermission?.by===request.controller&&candidate.castPermission?.free===false&&candidate.castPermission?.resolutionOnly===item.instanceId;
  }
  if(key==='pendingResolutionCast'&&request.cleanup==='removeCopies'){
    const item=stackItem(request.sourceItemId),effects=item&&compiledSpellEffects(item.card).flatMap(a=>a.effects);
    const real=item&&!item.card.isCopy&&!item.card.isAbility&&!item.card.isTrigger;
    return human(request.controller)&&item?.controller===request.controller&&
      (effects?.some(e=>e.kind==='graveyardSpell'&&e.action==='copyCast')||(item?.card?.isAbility===true&&!!soleImprintCopyCast(item.card.ability)))&&
      request.sourceZone===undefined&&request.multiple===false&&text(request.sourceCardName)&&
      distinct(request.cardIds)&&request.cardIds.length===1&&distinct(request.exiledIds)&&request.exiledIds.length===1&&
      request.cardIds[0]===request.exiledIds[0]&&
      (state[request.controller+'Exile']||[]).some(c=>c.instanceId===request.cardIds[0]&&c.isCopy===true&&
        c.castPermission?.by===request.controller&&c.castPermission?.free===true&&c.castPermission?.resolutionOnly===item.instanceId)&&
      (real?card(request.finishCard)&&request.finishCard.instanceId===item.card.instanceId&&
        request.finishZone===(item.exileOnResolve||effects.some(e=>e.kind==='exileSelfSpell')?'Exile':'Graveyard'):request.finishCard===undefined);
  }
  if (key === 'pendingResolutionCast' && request.multiple === true && request.cleanup === 'remainExiled') {
    const item = stackItem(request.sourceItemId), original = item?.card?.originalCard;
    const ability = item?.card?.ability || (original && matchTriggeredAbilities(original, item.triggerContext?.eventType, {
      state, controller: item.controller, subjectController: item.controller, subject: original
    }).find(soleEachImpulse));
    if (!human(request.controller) || item?.controller !== request.controller || !item.card.isTrigger ||
        !soleEachImpulse(ability) || request.sourceZone !== undefined || request.finishCard !== undefined ||
        request.maxManaValueExclusive !== undefined || !distinct(request.cardIds) || !request.cardIds.length ||
        !distinct(request.exiledIds) || !request.cardIds.every(id => request.exiledIds.includes(id))) return false;
    const exiled = liveSeats(state).flatMap(side => state[side + 'Exile'] || []);
    return request.exiledIds.every(id => exiled.some(c => c.instanceId === id) ||
      state.stack.some(i => i.card?.instanceId === id && i.controller === request.controller && i.castFrom === 'exile')) &&
      request.cardIds.every(id => exiled.some(c => c.instanceId === id && !/\bland\b/i.test(c.typeLine || '') &&
        c.castPermission?.by === request.controller && c.castPermission?.free === true &&
        c.castPermission?.resolutionOnly === item.instanceId));
  }

  if (key === 'pendingResolutionCast' && request.ripple) {
    const item = stackItem(request.sourceItemId);
    const spellName = item?.card?.ripple?.spellName;
    if (!human(request.controller) || item?.controller !== request.controller || !item.card?.isTrigger || !spellName ||
        request.libraryOwner !== request.controller || request.multiple !== true || request.cleanup !== 'bottom' ||
        request.sourceZone !== undefined || request.finishCard !== undefined || !text(request.sourceCardName) ||
        request.ripple?.spellName !== spellName || !count(request.ripple?.count) ||
        !distinct(request.cardIds) || !distinct(request.exiledIds) || !request.cardIds.length ||
        !request.cardIds.every(id => request.exiledIds.includes(id))) return false;
    const exiled = state[zoneKey(request.controller, 'Exile')] || [];
    return request.cardIds.every(id => exiled.some(c => c.instanceId === id && c.name === spellName &&
      !/\bland\b/i.test(c.typeLine || '') && c.castPermission?.by === request.controller &&
      c.castPermission?.free === true && c.castPermission?.resolutionOnly === item.instanceId)) &&
      request.exiledIds.every(id => exiled.some(c => c.instanceId === id) ||
        (state.stack || []).some(i => i.card?.instanceId === id && i.controller === request.controller));
  }

  if (key === 'pendingResolutionChoice') {
    // CR 903.9b — a person's commander on its way to a hand or a library (engine/commanderHome.js):
    // what is waiting for the answer is on the stack, or is an answer to another question.
    if (request.resumeKey === 'commanderHome') {
      const data = request.payload, chances = v => v === undefined || Array.isArray(v) && v.every(n => typeof n === 'number' && n >= 0 && n < 1);
      const going = v => record(v) && text(v.cardId) && ['hand', 'library'].includes(v.to) && chances(v.drawn);
      if (request.type !== 'resolutionChoice' || request.kind !== 'options' || !human(request.who) || request.audience !== request.who || !atTable(request.controller) ||
        !strings(request.labels) || request.labels.length !== 2 || !going(data) || !commanderEntry(state[zoneKey(request.who, 'CommandZone')], data.cardId) ||
        !Array.isArray(data.known) || !data.known.every(k => going(k) && ['commandZone', k.to].includes(k.goes))) return false;
      if (data.asked === undefined) return stackItem(data.itemId)?.controller === request.controller;
      const { slotKey, request: waiting } = record(data.asked) ? data.asked : {};
      return record(waiting) && waiting.resumeKey !== 'commanderHome' && PENDING_REQUEST_SLOTS.some(s => s.key === slotKey && !s.list) &&
        knownRequest({ ...state, [slotKey]: waiting }, slotKey, waiting);
    }
    if (request.resumeKey === 'sharedSacrifice') return validSharedSacrificeRequest(state, request);
    if (request.resumeKey === 'drawAndReturn') return validDrawReturnRequest(state, request);
    if (request.resumeKey === 'drawThenPut') return validDrawPutRequest(state, request);
    if (request.resumeKey === 'myriad') {
      const item = stackItem(request.payload?.itemId), expected = expectedMyriadRequest(state, item);
      return human(request.controller) && !!expected && Object.keys(request).length === Object.keys(expected).length &&
        Object.keys(expected).every(key => JSON.stringify(request[key]) === JSON.stringify(expected[key]));
    }
    if (request.resumeKey === 'rippleMay') {
      const item = stackItem(request.payload?.itemId), expected = expectedRippleMayRequest(state, item);
      return human(request.controller) && item?.controller === request.controller && !!expected &&
        Object.keys(request).length === Object.keys(expected).length &&
        Object.keys(expected).every(key => JSON.stringify(request[key]) === JSON.stringify(expected[key]));
    }
    if (request.resumeKey === 'rippleBottomOrder') {
      const expected = expectedRippleBottomRequest(state, request.controller, request.payload?.itemId, request.payload?.sourceCardName);
      return human(request.controller) && !!expected &&
        Object.keys(request).length === Object.keys(expected).length &&
        Object.keys(expected).every(key => JSON.stringify(request[key]) === JSON.stringify(expected[key]));
    }
    if (request.resumeKey === 'auraSwap') {
      const item = stackItem(request.payload?.itemId), expected = expectedAuraSwapRequest(state, item);
      return human(request.controller) && item?.controller === request.controller && !!expected &&
        Object.keys(request).length === Object.keys(expected).length &&
        Object.keys(expected).every(key => JSON.stringify(request[key]) === JSON.stringify(expected[key]));
    }
    // EDHREC cluster 554 — kinship's look, and cumulative upkeep's action
    // payments (the cards, or the pick per age counter so far), rebuilt from
    // the stack item and the board.
    if(['kinship','cumulativeUpkeepCards','cumulativeUpkeepPick','provoke'].includes(request.resumeKey)){
      const item=stackItem(request.payload?.itemId);
      const expected=request.resumeKey==='kinship'?expectedKinshipRequest(state,item)
        :request.resumeKey==='provoke'?expectedProvokeRequest(state,item)
        :expectedCumulativeUpkeepRequest(state,item,request.resumeKey,request.payload?.picks);
      return human(request.controller)&&item?.controller===request.controller&&!!expected&&
        Object.keys(request).length===Object.keys(expected).length&&
        Object.keys(expected).every(key=>JSON.stringify(request[key])===JSON.stringify(expected[key]));
    }
    // EDHREC cluster 561 — recover's payment offer & epic copy's target choice,
    // rebuilt from the stack item and board.
    if(['recover','epicCopyTarget'].includes(request.resumeKey)){
      const item=stackItem(request.payload?.itemId);
      const expected=request.resumeKey==='recover'?expectedRecoverRequest(state,item):expectedEpicTargetRequest(state,item);
      return human(request.controller)&&item?.controller===request.controller&&!!expected&&
        Object.keys(request).length===Object.keys(expected).length&&
        Object.keys(expected).every(key=>JSON.stringify(request[key])===JSON.stringify(expected[key]));
    }
    // EDHREC cluster 554 — learn's discard: a card still in the human's hand,
    // or none, the parked LEARN and the continuations well-formed.
    if(request.resumeKey==='learn'){
      const data=request.payload,hand=state[zoneKey(request.controller,'Hand')]||[];
      return human(request.controller)&&request.who===request.controller&&request.audience===request.controller&&
        request.kind==='cards'&&request.min===0&&request.max===1&&request.remainingSeats?.length===0&&request.answers?.length===0&&
        record(data)&&data.controller===request.controller&&record(data.mutation)&&data.mutation.type==='LEARN'&&data.mutation.discardId===undefined&&
        distinct(data.candidateIds)&&choiceCards(request)&&request.cards.length===data.candidateIds.length&&
        request.cards.every(c=>data.candidateIds.includes(c.instanceId)&&hand.some(live=>live.instanceId===c.instanceId&&live.name===c.name))&&
        Array.isArray(data.previousStack)&&Array.isArray(data.continuations)&&data.continuations.every(mutationStep);
    }
    // Play report 2026-11-29 — and Perplexing Chimera's two questions (engine/spellExchange.js).
    if(['changeTarget','counterMovement','counterStorage','spellExchange'].includes(request.resumeKey)){
      const item=stackItem(request.payload?.itemId),expected=({counterStorage:expectedCounterStorageRequest,counterMovement:expectedCounterMovementRequest,changeTarget:expectedChangeTargetRequest,spellExchange:expectedSpellExchangeRequest}[request.resumeKey])(state,item);
      return human(request.controller)&&item?.controller===request.controller&&!!expected&&
        Object.keys(request).length===Object.keys(expected).length&&
        Object.keys(expected).every(key=>JSON.stringify(request[key])===JSON.stringify(expected[key]));
    }
    // EDHREC cluster 559 — Fell Beast's Shriek and Blessed Breath inside Splice.
    if (request.resumeKey === 'eachOpponentTapGoad') {
      const pending = record(state.pendingSplice) ? state.pendingSplice : null;
      const stackMatch = stackItem(request.payload?.itemId);
      const splicePart = pending && request.payload?.itemId === pending.item?.instanceId
        ? (pending.item.spliced || []).find(sp => sp.name === request.sourceCardName)
        : null;
      const item = stackMatch || (splicePart ? { ...pending.item, card: { ...pending.item.card, name: splicePart.name } } : null);
      const expected = expectedEachOpponentTapGoadRequest(state, item, request.who);
      return human(request.who) && atTable(request.controller) && request.audience === request.who &&
        item?.controller === request.controller && !!expected &&
        request.type === expected.type && request.kind === expected.kind &&
        request.min === expected.min && request.max === expected.max &&
        request.sourceCardName === expected.sourceCardName &&
        request.choiceLabel === expected.choiceLabel && request.prompt === expected.prompt &&
        JSON.stringify(request.cards) === JSON.stringify(expected.cards) &&
        record(request.payload) && request.payload.controller === request.controller &&
        Array.isArray(request.remainingSeats) && request.remainingSeats.every(atTable) &&
        Array.isArray(request.answers) &&
        (!pending || (atTable(pending.controller) && Number.isSafeInteger(pending.nextIndex) && pending.nextIndex >= 0));
    }
    if (request.resumeKey === 'spliceChoice') {
      const pending = record(state.pendingSplice) ? state.pendingSplice : null;
      const expected = expectedSpliceColorChoiceRequest(state, request);
      return human(request.controller) && !!pending && atTable(pending.controller) &&
        Number.isSafeInteger(pending.nextIndex) && pending.nextIndex >= 1 && record(pending.item) &&
        !!expected && Object.keys(request).length === Object.keys(expected).length &&
        Object.keys(expected).every(k => JSON.stringify(request[k]) === JSON.stringify(expected[k]));
    }
    if(request.resumeKey==='wardPayment'){
      const saved=request.payload?.item,item=stackItem(saved?.instanceId),ward=item?.ward;
      return !!ward&&item.card.isTrigger&&!item.countered&&count(ward.lifeCost)&&ward.cost===undefined&&
        atTable(item.controller)&&human(ward.who)&&request.controller===item.controller&&request.who===ward.who&&request.audience===ward.who&&
        request.sourceCardName===item.card.name&&JSON.stringify(saved)===JSON.stringify(item)&&
        typeof request.payload.canPay==='boolean'&&request.type==='resolutionChoice'&&request.kind==='options'&&request.min===1&&request.max===1&&
        JSON.stringify(request.labels)===JSON.stringify(wardPaymentLabels(ward,request.payload.canPay))&&
        request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    // EDHREC — the imprint-from-hand pick (engine/imprintHand.js): the trigger
    // is on the stack, the offered cards are exactly the eligible hand cards.
    if(request.resumeKey==='imprintHand'){
      const item=stackItem(request.payload?.itemId),original=item?.card?.originalCard;
      const ability=item?.card?.isTrigger&&original&&item.triggerContext?.eventType
        ?(item.card.ability?[item.card.ability]:matchTriggeredAbilities(original,item.triggerContext.eventType,{controller:item.controller,
          subjectController:item.triggerContext.subjectController||item.controller,subject:item.triggerContext.subject||original,state,...(item.triggerContext.payload||{})})).find(a=>soleImprintFromHand(a)):null;
      const pool=ability?imprintCandidates(state,item.controller,soleImprintFromHand(ability).filter):[];
      return !!ability&&human(request.controller)&&item.controller===request.controller&&request.kind==='cards'&&request.who===request.controller&&
        request.audience===request.controller&&request.min===0&&request.max===1&&choiceCards(request)&&request.cards.length===pool.length&&
        request.cards.every(c=>pool.some(live=>live.instanceId===c.instanceId&&live.name===c.name))&&request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if(request.resumeKey==='upkeepPayment'){
      const item=stackItem(request.payload?.itemId),payment=item?.card.upkeepPayment;
      if(payment?.kind!==undefined&&payment.kind!=='echo'&&payment.kind!=='cumulativeUpkeep')return false;
      if(payment?.kind==='echo'&&(!text(payment.cardId)||payment.cardId!==item.card.originalCard?.instanceId||
        payment.enteredAt!==(item.card.originalCard?.enteredAt??null)||
        payment.manaCost!==echoCost(item.card.ability?.raw)))return false;
      // EDHREC cluster 104 — a cumulative-upkeep choice is priced from the
      // LIVE age counters: the cost read off the card's own line, times the
      // counters the permanent carries now, must be what the request asks.
      if(payment?.kind==='cumulativeUpkeep'){
        const live=findPermanent(state,payment.cardId),cost=cumulativeUpkeepCost(item.card.ability?.raw);
        if(!text(payment.cardId)||payment.cardId!==item.card.originalCard?.instanceId||payment.enteredAt!==(item.card.originalCard?.enteredAt??null)||
          !cost||JSON.stringify(payment.cost)!==JSON.stringify(cost)||!live||live.seat!==item.controller||live.card.phasedOut||
          (live.card.enteredAt??null)!==payment.enteredAt||(normalizeCounters(live.card).age||0)!==payment.age||!Number.isInteger(payment.age)||payment.age<1)return false;
        const due=cumulativeUpkeepDue(cost,payment.age);
        if(payment.manaCost!==due.manaCost||payment.lifeCost!==due.lifeCost||payment.costLabel!==due.costLabel)return false;
      }
      // EDHREC cluster 554 — and an action paid with a plain yes (Braid of
      // Fire's mana), or a hybrid pip per counter (Jötun Owl Keeper's {W/U}).
      const costOk=payment?.kind==='cumulativeUpkeep'?(payment.cost?.kind==='action'?cumulativeActionMode(payment.cost)==='plain'&&payment.manaCost===null&&payment.lifeCost===null
        :payment.lifeCost!==null?Number.isInteger(payment.lifeCost)&&payment.lifeCost>0:CUMULATIVE_MANA.test(payment?.manaCost)):UPKEEP_PAYMENT_COST.test(payment?.manaCost);
      return item?.card.isTrigger&&!item.countered&&item.controller===request.controller&&human(request.controller)&&
        costOk&&text(payment?.sourceName)&&request.type==='resolutionChoice'&&request.kind==='options'&&
        request.who===request.controller&&request.audience===request.controller&&request.sourceCardName===payment.sourceName&&
        request.min===1&&request.max===1&&JSON.stringify(request.labels)===JSON.stringify(upkeepPaymentLabels(payment.costLabel??payment.manaCost,payment.kind))&&
        request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if (request.resumeKey === 'proliferate') {
      const pool = proliferateCandidates(state, request.controller), data = request.payload;
      return human(request.controller) && request.who === request.controller && request.audience === request.controller &&
        request.kind === 'cards' && request.min === 0 && request.max === pool.length &&
        request.remainingSeats?.length === 0 && request.answers?.length === 0 && record(data) &&
        data.controller === request.controller && distinct(data.candidateIds) &&
        data.candidateIds.length === pool.length && pool.every(c=>data.candidateIds.includes(c.instanceId)) &&
        choiceCards(request) && request.cards.length === pool.length &&
        request.cards.every(c=>pool.some(live=>live.instanceId===c.instanceId&&live.name===c.name)) &&
        Array.isArray(data.previousStack) && Array.isArray(data.continuations) && data.continuations.every(mutationStep);
    }
    if (request.resumeKey === 'timeTravel') {
      const data = request.payload, expected = expectedTimeTravelRequest(state, data);
      return human(request.controller) && !!expected &&
        Array.isArray(data.previousStack) && Array.isArray(data.continuations) && data.continuations.every(mutationStep) &&
        Object.keys(request).length === Object.keys(expected).length &&
        Object.keys(expected).every(key => JSON.stringify(request[key]) === JSON.stringify(expected[key]));
    }
    if (request.resumeKey === 'beholdGate') {
      const data = request.payload;
      if (!record(data) || !human(request.controller) || data.controller !== request.controller ||
          !Array.isArray(data.previousStack) || !Array.isArray(data.continuations) ||
          !data.continuations.every(mutationStep)) {
        return false;
      }
      const statics = computeStatics(state);
      let source = null;
      let gate;
      if (data.resolvingCard != null) {
        if (!card(data.resolvingCard) || data.abilityId !== null ||
            data.sourceId !== data.resolvingCard.instanceId ||
            data.excludeCardId !== data.resolvingCard.instanceId) {
          return false;
        }
        source = data.resolvingCard;
        gate = soleBeholdGate(compiledSpellEffects(source)[0]);
      } else {
        if (data.resolvingCard !== null || !text(data.sourceId) || !text(data.abilityId) ||
            data.excludeCardId !== null) {
          return false;
        }
        const perm = findPermanent(state, data.sourceId);
        if (perm) {
          if (perm.card.phasedOut || (perm.card.enteredAt ?? null) !== (data.sourceEnteredAt ?? null)) return false;
          source = perm.card;
        } else {
          for (const s of seatsOf(state)) {
            const publicCards = [
              ...(state[zoneKey(s, 'Graveyard')] || []),
              ...(state[zoneKey(s, 'Exile')] || []),
              ...(state[zoneKey(s, 'CommandZone')] || []).map(e => e?.commander || e),
            ];
            const found = publicCards.find(c => c?.instanceId === data.sourceId);
            if (found) {
              source = found;
              break;
            }
          }
        }
        if (!source) return false;
        const compiled = compileAbilities(source, statics).find(a => a.id === data.abilityId) ||
          (statics.get(source.instanceId)?.losesAbilities
            ? compileAbilities(source).find(a => a.id === data.abilityId)
            : null);
        gate = soleBeholdGate(compiled);
      }
      if (!gate) return false;
      const expectedThenMutations = toMutations({ effects: gate.then }, {
        controller: data.controller,
        sourceCard: source,
        state,
      });
      if (JSON.stringify(data.quality) !== JSON.stringify(gate.quality) ||
          (data.effectText ?? null) !== (gate.effectText ?? null) ||
          data.sourceName !== source.name ||
          JSON.stringify(data.thenMutations) !== JSON.stringify(expectedThenMutations)) {
        return false;
      }
      const expected = expectedBeholdGateRequest(state, data, { statics });
      return !!expected && Object.keys(request).length === Object.keys(expected).length &&
        Object.keys(expected).every(key => JSON.stringify(request[key]) === JSON.stringify(expected[key]));
    }
    // EDHREC cluster 131 — the human's Ring-bearer: one of its own creatures
    // still on its battlefield, the continuations well-formed.
    if (request.resumeKey === 'ringBearer') {
      const data = request.payload, field = state[zoneKey(request.controller, 'Battlefield')] || [];
      return human(request.controller) && request.who === request.controller && request.audience === request.controller &&
        request.kind === 'cards' && request.min === 1 && request.max === 1 &&
        request.remainingSeats?.length === 0 && request.answers?.length === 0 && record(data) &&
        data.controller === request.controller && distinct(data.candidateIds) && choiceCards(request) &&
        request.cards.every(c => field.some(live => live.instanceId === c.instanceId && live.name === c.name)) &&
        Array.isArray(data.previousStack) && Array.isArray(data.continuations) && data.continuations.every(mutationStep);
    }
    // EDHREC cluster 140 — the sacrifice gate (the Disciples): one of the
    // human's own other creatures, still on its battlefield, the item and the
    // gate's effect plain records, "may" matching the minimum.
    if (request.resumeKey === 'sacrificeGate') {
      const data = request.payload, field = state[zoneKey(request.controller, 'Battlefield')] || [];
      return human(request.controller) && request.who === request.controller && request.audience === request.controller &&
        request.kind === 'cards' && request.max === 1 && record(data) && record(data.item) && record(data.gate) &&
        data.gate.kind === 'sacrificeGate' && Array.isArray(data.gate.then) && data.gate.then.every(record) &&
        request.min === (data.gate.optional ? 0 : 1) && distinct(data.candidateIds) && choiceCards(request) &&
        request.cards.length === data.candidateIds.length &&
        request.cards.every(c => data.candidateIds.includes(c.instanceId) && field.some(live => live.instanceId === c.instanceId && live.name === c.name)) &&
        request.remainingSeats?.length === 0 && request.answers?.length === 0;
    }
    // EDHREC cluster 139 — Starfall Invocation's return: one of the human's
    // own creature cards, each still in its graveyard, the continuations
    // well-formed.
    if (request.resumeKey === 'casualtyReturn') {
      const data = request.payload, yard = state[zoneKey(request.controller, 'Graveyard')] || [];
      return human(request.controller) && request.who === request.controller && request.audience === request.controller &&
        request.kind === 'cards' && request.min === (data?.optional ? 0 : 1) && request.max === 1 &&
        request.remainingSeats?.length === 0 && request.answers?.length === 0 && record(data) &&
        data.controller === request.controller && distinct(data.candidateIds) && choiceCards(request) &&
        Array.isArray(data.types) && data.types.length >= 1 &&
        data.types.every(t => ['permanent', 'creature', 'artifact', 'enchantment', 'land', 'planeswalker', 'battle'].includes(t)) &&
        (data.mode === undefined || ['another', 'any'].includes(data.mode)) &&
        request.cards.length === data.candidateIds.length &&
        request.cards.every(c => data.candidateIds.includes(c.instanceId) && yard.some(live => live.instanceId === c.instanceId && live.name === c.name)) &&
        Array.isArray(data.previousStack) && Array.isArray(data.continuations) && data.continuations.every(mutationStep);
    }
    // EDHREC cluster 112 — the mill-then-reanimate pick (Extract from Darkness;
    // Breach the Multiverse one graveyard at a time): every offered card sits
    // in a live seat's graveyard, the per-player walk's payload is well-formed.
    if (request.resumeKey === 'millReanimate') {
      const data = request.payload;
      const inGraveyard = c => seatsOf(state).some(s => (state[zoneKey(s,'Graveyard')] || []).some(live => live.instanceId === c.instanceId && live.name === c.name));
      return human(request.controller) && request.who === request.controller && request.audience === request.controller &&
        request.kind === 'cards' && request.min === 1 && request.max === 1 && record(data) && record(data.item) &&
        choiceCards(request) && request.cards.length > 0 && request.cards.every(inGraveyard) &&
        (data.shape == null || (record(data.shape) && (!data.shape.perPlayer || (Array.isArray(data.remaining) && Array.isArray(data.picks) && atTable(data.side)))));
    }
    // EDHREC cluster 111 — Ripples of Potential's second choice: the chooser's
    // own permanents the proliferate grew, every one still on their battlefield.
    if (request.resumeKey === 'phaseOutProliferated') {
      const data = request.payload, field = state[zoneKey(request.controller,'Battlefield')] || [];
      const live = id => field.find(c => c.instanceId === id && !c.phasedOut);
      return human(request.controller) && request.who === request.controller && request.audience === request.controller &&
        request.kind === 'cards' && request.min === 0 && record(data) && data.controller === request.controller &&
        distinct(data.candidateIds) && data.candidateIds.length > 0 && request.max === data.candidateIds.length &&
        data.candidateIds.every(id => !!live(id)) &&
        choiceCards(request) && request.cards.length === data.candidateIds.length &&
        request.cards.every(c => data.candidateIds.includes(c.instanceId) && live(c.instanceId)?.name === c.name) &&
        Array.isArray(data.previousStack) && Array.isArray(data.continuations) && data.continuations.every(mutationStep);
    }
    if(request.resumeKey==='millSelection')return validMillSelectionRequest(state,request);
    if(request.resumeKey==='librarySelection')return human(request.controller)&&validLibrarySelectionRequest(state,request);
    if(request.resumeKey==='consultation')return validConsultationRequest(state,request);
    if(request.resumeKey==='villainousRepeat')return validVillainousRepeatRequest(state,request);
    if(request.resumeKey===HAND_BOTTOM_KEY)return human(request.controller)&&validHandBottomDrawRequest(state,request);
    if(request.resumeKey===LOOK_HAND_KEY)return human(request.controller)&&validLookHandRequest(state,request);
    if(request.resumeKey===CHAIN_SACRIFICE_KEY||request.resumeKey===CHAIN_TARGET_KEY)return human(request.payload?.payer)&&validChainRequest(state,request);
    if(request.resumeKey==='graveyardReturnCopy')return human(request.controller)&&validGraveyardReturnCopyRequest(state,request);
    if(request.resumeKey==='greatestPowerDraw'){
      const item=stackItem(request.payload?.itemId);
      return powerTriggerShape(item?.card.ability)?.kind==='entryGreatestPowerDraw' && human(request.controller) &&
        greatestPowerDrawRecipient(state,item)===request.controller && request.kind==='options' && request.who===request.controller &&
        request.audience===request.controller && request.min===1 && request.max===1 &&
        JSON.stringify(request.labels)===JSON.stringify(['Draw a card','Decline']) && request.remainingSeats?.length===0 && request.answers?.length===0;
    }
    if(request.resumeKey==='randomDiscard'){
      const item=stackItem(request.payload?.itemId),shape=randomDiscardShape(item?.card.ability);
      return item?.controller===request.controller&&item.zoneTargetAnnounced&&shape?.optional&&atTable(item.targetCardId)&&human(request.controller)&&
        request.kind==='options'&&request.who===request.controller&&request.audience===request.controller&&request.min===1&&request.max===1&&
        JSON.stringify(request.labels)===JSON.stringify(['Discard at random','Decline'])&&request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if(request.resumeKey==='cycleCounters'){
      const item=stackItem(request.payload?.itemId);
      return item?.controller===request.controller&&item.zoneTargetAnnounced&&!!cycleCounterShape(item.card.ability)&&human(request.controller)&&
        request.kind==='options'&&request.who===request.controller&&request.audience===request.controller&&request.min===1&&request.max===1&&
        JSON.stringify(request.labels)===JSON.stringify(['Put the counters','Decline'])&&request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if(request.resumeKey==='combatPreventionOrder'){
      const data=request.payload,choice=data?.choice;
      return human(request.controller)&&request.who===request.controller&&request.audience===request.controller&&request.kind==='options'&&
        record(data?.options)&&record(choice)&&choice.controller===request.controller&&record(choice.eventKey)&&choice.eventKey.controller===request.controller&&choice.amount>0&&
        distinct(choice.order)&&Array.isArray(choice.effects)&&choice.effects.length>1&&choice.effects.every(e=>text(e.id)&&text(e.label))&&
        distinct(choice.effects.map(e=>e.id))&&Array.isArray(request.labels)&&request.labels.length===choice.effects.length&&
        request.labels.every((label,i)=>label===choice.effects[i].label)&&request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    const data = request.payload;
    if(request.resumeKey==='cleanupDiscard'){
      const cards=state[request.controller+'Hand']||[],needed=cleanupDiscardCount(state,request.controller);
      return state.currentPhase==='cleanup'&&state.activePlayer===request.controller&&human(request.controller)&&
        request.type==='resolutionChoice'&&request.kind==='cards'&&request.who===request.controller&&request.audience===request.controller&&
        state.stack.length===0&&choiceCards(request)&&needed>0&&request.min===needed&&request.max===needed&&
        request.cards.length===cards.length&&request.cards.every((c,i)=>c.instanceId===cards[i].instanceId)&&
        request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if(request.resumeKey==='libraryOrder'){
      const item=data?.item,shape=triggeredLibraryOrder(item?.card?.ability);
      const cards=shape?(state[request.controller+'Library']||[]).slice(0,shape.count):[];
      return !!shape&&item.card.isTrigger===true&&state.stack.some(i=>i.instanceId===item.instanceId)&&
        request.type==='resolutionChoice'&&request.kind==='cards'&&request.orderCards===true&&human(request.controller)&&
        item.controller===request.controller&&request.who===request.controller&&request.audience===request.controller&&
        choiceCards(request)&&request.min===cards.length&&request.max===cards.length&&cards.length>0&&
        request.cards.length===cards.length&&request.cards.every((c,i)=>c.instanceId===cards[i].instanceId)&&
        request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if(request.resumeKey==='emptyLibraryDraw'){
      const replacement=activeDrawReplacements(state,request.controller).find(r=>r.kind===data?.kind&&r.source.name===data.sourceName);
      const grave=state[request.controller+'Graveyard']||[];
      const candidates=grave.filter(c=>/\bcreature\b/i.test(c.typeLine||''));
      const base=human(request.controller)&&request.who===request.controller&&request.audience===request.controller&&
        request.type==='resolutionChoice'&&data?.controller===request.controller&&!!replacement&&
        !(state[request.controller+'Library']||[]).length&&count(data.remainingDraws)&&
        Array.isArray(data.continuations)&&data.continuations.every(mutationStep)&&
        request.remainingSeats?.length===0&&request.answers?.length===0;
      if(!base)return false;
      if(data.kind==='emptyLibraryReturn'&&candidates.length)return request.kind==='cards'&&choiceCards(request)&&request.min===1&&request.max===1&&
        request.cards.length===candidates.length&&request.cards.every(c=>candidates.some(live=>live.instanceId===c.instanceId));
      return request.kind==='options'&&request.min===1&&request.max===1&&request.labels?.length===1&&text(request.labels[0]);
    }
    // EDHREC cluster 109 — the dredge offer: one option per dredge card the
    // graveyard still holds, then the draw.
    if(request.resumeKey==='dredgeDraw'){
      const grave=state[request.controller+'Graveyard']||[];
      return human(request.controller)&&request.who===request.controller&&request.audience===request.controller&&
        request.type==='resolutionChoice'&&request.kind==='options'&&request.min===1&&request.max===1&&
        data?.controller===request.controller&&Array.isArray(data.dredges)&&data.dredges.length>0&&
        data.dredges.every(d=>grave.some(c=>c.instanceId===d.cardId)&&count(d.amount))&&
        request.labels?.length===data.dredges.length+1&&request.labels.every(text)&&count(data.remainingDraws)&&
        Array.isArray(data.continuations)&&data.continuations.every(mutationStep)&&
        request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if (request.resumeKey === 'firstDrawReveal') {
      const c = data?.card;
      return human(request.controller) && request.who === request.controller && request.audience === request.controller &&
        data?.controller === request.controller && request.type === 'resolutionChoice' && request.kind === 'options' &&
        card(c) && text(c.drawObjectId) && sameDrawnCard(state, request.controller, {cardId:c.instanceId, drawObjectId:c.drawObjectId}) &&
        state.drawsThisTurn?.[request.controller] === 1 && count(data.remainingDraws) && count(data.index) &&
        Array.isArray(data.offers) && data.index < data.offers.length && data.offers.every(o => card(o.source) &&
          (o.kind === 'miracle' ? MIRACLE_LINE.test('Miracle ' + o.cost) && o.cost === miracleCost(c) :
            o.kind === 'eisenhorn' && hasFirstDrawReveal(o.source)) && count(o.copies) && o.copies > 0 &&
          distinct(o.triggerIds) && o.triggerIds.length === o.copies) &&
        Array.isArray(data.continuations) && data.continuations.every(mutationStep) &&
        Array.isArray(request.labels) && request.labels.length === 2 && request.labels.every(text);
    }

    if(request.resumeKey==='frenzyRequired'){
      const item=stackItem(data?.item?.instanceId),roll=item?.frenzyRoll,die=n=>Number.isInteger(n)&&n>=1&&n<=20;
      const available=frenzyCandidates(state);
      return human(request.controller)&&request.who===request.controller&&request.audience===request.controller&&item?.controller===request.controller&&
        frenzyShape(item.card)&&request.type==='resolutionChoice'&&request.kind==='cards'&&choiceCards(request)&&request.min===0&&
        request.cards.length>0&&request.cards.length===available.length&&request.max===request.cards.length&&request.cards.every(c=>available.some(live=>live.instanceId===c.instanceId&&live.enteredAt===c.enteredAt))&&
        roll&&die(roll.result)&&roll.result<15&&count(roll.extra)&&Array.isArray(roll.results)&&roll.results.length===roll.extra+2&&roll.results.every(die)&&
        JSON.stringify(roll.kept)===JSON.stringify([roll.result])&&Array.isArray(roll.dropped)&&roll.dropped.length===roll.extra+1&&roll.dropped.every(die)&&
        Math.max(...roll.results)===roll.result&&JSON.stringify([...roll.dropped,...roll.kept].sort((a,b)=>a-b))===JSON.stringify([...roll.results].sort((a,b)=>a-b))&&JSON.stringify(roll)===JSON.stringify(data.item.frenzyRoll);
    }
    if(request.resumeKey==='chosenBlocksTax'){
      return request.type==='resolutionChoice'&&request.kind==='options'&&human(data?.defender)&&request.controller===data.defender&&
        request.who===data.defender&&request.audience===data.defender&&blockWindowOf(state).pendingSeat===data.defender&&
        blockChooserFor(state,data.defender)===data.controller&&Array.isArray(data.plan)&&data.plan.length>0&&
        !blockPlanProblem(state,data.defender,data.plan)&&blockCostForPlan(state,data.plan)>0&&
        JSON.stringify(request.labels)===JSON.stringify([`Pay {${blockCostForPlan(state,data.plan)}} and block`,'Decline and choose new blocks']);
    }
    if(request.resumeKey==='chosenBlocks'){
      if(!human(request.controller)||request.who!==request.controller||request.audience!==request.controller||data?.controller!==request.controller||
        blockWindowOf(state).pendingSeat!==data?.defender||blockChooserFor(state,data.defender)!==request.controller||
        !['actions','blocker','attacker'].includes(data.stage)||!Array.isArray(data.plan)||!distinct(data.plan.map(p=>p.blockerId)))return false;
      const {blockers,attackers,legal}=blockingContext(state,data.defender);
      if(data.plan.some(p=>!blockers.some(c=>c.instanceId===p.blockerId)||!attackers.some(c=>c.instanceId===p.attackerId)||
        !legal(blockers.find(c=>c.instanceId===p.blockerId),attackers.find(c=>c.instanceId===p.attackerId))))return false;
      if(data.stage==='actions')return request.kind==='options'&&JSON.stringify(request.labels)===JSON.stringify(['Assign a blocker','Clear blocks','Confirm blocks']);
      const blocker=blockers.find(c=>c.instanceId===data.blockerId);
      const available=data.stage==='blocker'?blockers.filter(c=>attackers.some(a=>legal(c,a))):blocker?attackers.filter(a=>legal(blocker,a)):[];
      return request.kind==='cards'&&choiceCards(request)&&request.min===1&&request.max===1&&request.cards.length===available.length&&
        request.cards.every(c=>available.some(a=>a.instanceId===c.instanceId));
    }
    if(request.resumeKey==='archiveReturn'){
      const item=data?.item,current=stackItem(item?.instanceId),roll=current?.archiveRoll;
      const available=current?archivedCards(state,archiveKey(current.card.originalCard)):[];
      const die=n=>Number.isInteger(n)&&n>=1&&n<=10;
      return request.type==='resolutionChoice'&&request.kind==='cards'&&human(request.who)&&request.who===request.controller&&request.audience===request.controller&&
        current?.controller===request.controller&&item?.controller===request.controller&&current?.card?.ability?.effects?.length===1&&current.card.ability.effects[0].kind==='rollArchiveReturn'&&
        roll&&die(roll.result)&&count(roll.extra)&&Array.isArray(roll.results)&&roll.results.length===roll.extra+1&&roll.results.every(die)&&
        Array.isArray(roll.kept)&&roll.kept.length===1&&roll.kept[0]===roll.result&&Array.isArray(roll.dropped)&&roll.dropped.length===roll.extra&&roll.dropped.every(die)&&
        JSON.stringify(roll)===JSON.stringify(item.archiveRoll)&&request.min===0&&Array.isArray(request.cards)&&request.cards.length>0&&
        distinct(request.cards.map(c=>c.instanceId))&&request.max===Math.min(request.cards.length,roll.result)&&
        request.cards.every(c=>available.some(live=>live.instanceId===c.instanceId&&live.sacrificeArchive.exileId===c.sacrificeArchive?.exileId))&&
        Array.isArray(request.remainingSeats)&&request.remainingSeats.length===0&&Array.isArray(request.answers)&&request.answers.length===0;
    }
    if(request.resumeKey==='graveyardCollection'){
      const item=data?.item,current=stackItem(item?.instanceId),collection=current?.card?.graveyardCollection;
      return request.type==='resolutionChoice'&&request.kind==='options'&&human(request.who)&&request.who===request.controller&&request.audience===request.controller&&
        request.min===1&&request.max===1&&strings(request.labels)&&request.labels.length===2&&Array.isArray(request.answers)&&request.answers.length===0&&
        Array.isArray(request.remainingSeats)&&request.remainingSeats.length===0&&item?.controller===request.controller&&current?.controller===request.controller&&
        collection&&isSeatId(collection.owner)&&collection.owner!==request.controller&&current.card.isTrigger===true&&
        !!graveyardCollectorAbility(current.card.originalCard)&&text(collection.cardId)&&text(collection.arrivalId)&&text(collection.cardName)&&count(collection.manaValue)&&
        JSON.stringify(collection)===JSON.stringify(item.card.graveyardCollection);
    }
    if(request.resumeKey==='suspendCounter'){
      const item=data?.item,current=stackItem(item?.instanceId),record=current?.card?.suspend;
      return request.type==='resolutionChoice'&&request.kind==='options'&&human(request.who)&&request.who===request.controller&&
        request.audience===request.controller&&request.min===1&&request.max===1&&strings(request.labels)&&request.labels.length===2&&
        Array.isArray(request.remainingSeats)&&request.remainingSeats.length===0&&Array.isArray(request.answers)&&request.answers.length===0&&
        current?.controller===request.controller&&item?.controller===request.controller&&record?.action==='graveyard'&&record.controller===request.controller&&
        item?.card?.suspend?.action==='graveyard'&&item.card.suspend.controller===request.controller&&
        record.cardId===item?.card?.suspend?.cardId&&record.suspendId===item.card.suspend.suspendId&&!!suspendedCard(state,record);
    }
    if(request.resumeKey==='stackCopyChoice'){
      if(data?.targetedCopy)return validTargetedCopyRequest(state,request);
      const item=data?.item,current=stackItem(item?.instanceId),instruction=item?.card?.copyInstruction,original=data?.original;
      // EDHREC cluster 243 — and casualty's and conspire's one copy.
      // EDHREC cluster 270 — and the "when you next cast" copies.
      if(['replicate','storm','gravestorm','casualty','conspire','nextCast'].includes(instruction?.kind)){
        const slots=original&&copyTargetSlots(original);
        return request.type==='resolutionChoice'&&request.kind==='options'&&human(request.who)&&request.who===request.controller&&
          request.audience===request.controller&&request.min===1&&request.max===1&&strings(request.labels)&&
          Array.isArray(request.remainingSeats)&&request.remainingSeats.length===0&&Array.isArray(request.answers)&&request.answers.length===0&&
          current?.controller===request.controller&&item.controller===request.controller&&data.controller===request.controller&&
          current.card.copyInstruction?.kind===instruction.kind&&count(instruction.count)&&instruction.count>0&&
          instruction.count===current.card.copyInstruction.count&&count(data.remainingCopies)&&data.remainingCopies>0&&data.remainingCopies<=instruction.count&&
          record(original)&&card(original.card)&&(instruction.kind==='storm'?stormInstances(original.card)>0:instruction.kind==='gravestorm'?gravestormInstances(original.card)>0:instruction.kind==='casualty'?original.card.casualtyPaid===true:
            instruction.kind==='conspire'?original.card.conspired===true:instruction.kind==='nextCast'?true:!!(replicateTapCost(original.card)||replicateManaCost(original.card)))&&
          original.instanceId===instruction.original?.instanceId&&original.instanceId===current.card.copyInstruction.original?.instanceId&&
          data.canCopy===true&&!data.opponentCopy&&!instruction.cost&&data.stage==='target'&&count(data.index)&&data.index<slots.length&&
          strings(data.targetCardIds)&&data.targetCardIds.length===data.index&&Array.isArray(data.choices)&&
          data.choices.length===request.labels.length&&data.choices.length>0&&
          data.choices.every(choice=>record(choice)&&(choice.allOriginal===true||text(choice.targetId)));
      }
      // EDHREC cluster 272 — Rings of Brighthearth's paid copy of an
      // activation, and Wandering Archaic's copy of an opponent's spell.
      if(['activationCopy','mayCopy'].includes(instruction?.kind)){
        const source=item.card.originalCard,printed=card(source)?activationCopyOf(source.rulesText):null;
        const sourceOk=instruction.kind==='activationCopy'?!!printed&&instruction.cost===printed.cost
          :!instruction.cost&&card(source)&&/they may pay \{\d+\}\. If they don['’]t, you may copy that spell/i.test(String(source.rulesText||''));
        if(request.type!=='resolutionChoice'||request.kind!=='options'||!human(request.who)||request.who!==request.controller||
          request.audience!==request.controller||request.min!==1||request.max!==1||!strings(request.labels)||
          !Array.isArray(request.remainingSeats)||request.remainingSeats.length||!Array.isArray(request.answers)||request.answers.length||
          current?.controller!==request.controller||item.controller!==request.controller||data.controller!==request.controller||
          current.card?.copyInstruction?.kind!==instruction.kind||!sourceOk||!record(original)||!card(original.card)||
          original.instanceId!==instruction.original?.instanceId||original.instanceId!==current.card.copyInstruction.original?.instanceId||
          data.opponentCopy)return false;
        if(data.stage==='accept')return request.labels.length===(data.canCopy===true?2:1);
        const slots=copyTargetSlots(original);
        return data.canCopy===true&&data.stage==='target'&&count(data.index)&&data.index<slots.length&&strings(data.targetCardIds)&&
          data.targetCardIds.length===data.index&&Array.isArray(data.choices)&&data.choices.length===request.labels.length&&
          data.choices.length>0&&data.choices.every(choice=>record(choice)&&(choice.allOriginal===true||text(choice.targetId)));
      }
      if(request.type!=='resolutionChoice'||request.kind!=='options'||!human(request.who)||request.who!==request.controller||
        request.audience!==request.controller||request.min!==1||request.max!==1||!strings(request.labels)||
        !Array.isArray(request.remainingSeats)||request.remainingSeats.length||!Array.isArray(request.answers)||request.answers.length||
        current?.controller!==request.controller||item?.controller!==request.controller||data.controller!==request.controller||
        instruction?.kind!=='opposingEntry'||current.card?.copyInstruction?.kind!=='opposingEntry'||
        !card(item.card.originalCard)||!hasOpposingEntryCopy(item.card.originalCard.rulesText)||
        !record(original)||!card(original.card)||original.card.isTrigger!==true||
        original.instanceId!==instruction.original?.instanceId||original.instanceId!==current.card.copyInstruction.original?.instanceId||
        !card(original.card.originalCard)||original.card.originalCard.instanceId!==instruction.original.card?.originalCard?.instanceId||
        data.canCopy!==true||data.opponentCopy||instruction.cost)return false;
      if(data.stage==='accept')return request.labels.length===2;
      const slots=copyTargetSlots(original);
      return data.stage==='target'&&count(data.index)&&data.index<slots.length&&strings(data.targetCardIds)&&
        data.targetCardIds.length===data.index&&Array.isArray(data.choices)&&data.choices.length===request.labels.length&&
        data.choices.length>0&&data.choices.every(choice=>record(choice)&&(choice.allOriginal===true||text(choice.targetId)));
    }
    if(request.resumeKey==='targetRedirection'){
      const item=stackItem(data?.itemId),original=stackItem(item?.targetCardId),slots=original&&copyTargetSlots(original);
      return request.type==='resolutionChoice'&&request.kind==='options'&&human(request.who)&&request.who===request.controller&&
        request.audience===request.controller&&request.min===1&&request.max===1&&distinct(request.labels)&&
        Array.isArray(request.remainingSeats)&&request.remainingSeats.length===0&&Array.isArray(request.answers)&&request.answers.length===0&&
        item?.controller===request.controller&&!!targetRedirectionShape(item.card?.ability)&&card(item.card.originalCard)&&
        Array.isArray(data.indices)&&data.indices.length>1&&data.indices.length===request.labels.length&&
        new Set(data.indices).size===data.indices.length&&data.indices.every(index=>count(index)&&!!slots?.[index]?.spec);
    }
    if(request.resumeKey==='graveyardReturn'){
      const item=data?.item,current=stackItem(item?.instanceId);
      return request.type==='resolutionChoice'&&request.kind==='options'&&human(request.who)&&request.who===request.controller&&
        request.audience===request.controller&&request.min===1&&request.max===1&&distinct(request.labels)&&request.labels.length===2&&
        Array.isArray(request.remainingSeats)&&request.remainingSeats.length===0&&Array.isArray(request.answers)&&request.answers.length===0&&
        record(item)&&card(item.card)&&current?.controller===request.controller&&item.controller===request.controller&&
        (item.card.isTrigger===true||item.card.isAbility===true)&&!!graveyardReturnShape(item.card.ability)?.optional&&
        text(item.targetCardId)&&text(item.targetGraveyardObjectId)&&item.targetCardId===current.targetCardId&&
        item.targetGraveyardObjectId===current.targetGraveyardObjectId;
    }
    if(request.resumeKey==='departureReturn'){
      const item=stackItem(data?.itemId);
      return request.kind==='options'&&human(request.who)&&request.who===request.controller&&request.audience===request.controller&&
        item?.controller===request.controller&&item.card?.isTrigger===true&&!!departureReturnShape(item.card.ability)?.optional&&
        distinct(request.labels)&&request.labels.length===2&&request.min===1&&request.max===1&&
        request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if(request.resumeKey==='millDamageChoice'){
      const item=stackItem(data?.itemId);
      return request.kind==='options'&&human(request.who)&&request.audience===request.who&&
        item?.controller===request.controller&&item.targetCardId===request.who&&item.controller!==request.who&&
        !!millDamageChoiceShape(item.card?.ability)&&distinct(request.labels)&&request.labels.length===2&&
        request.min===1&&request.max===1&&request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if(request.resumeKey==='graveyardExileGate'){
      const item=stackItem(data?.itemId),graveyard=state[request.controller+'Graveyard']||[];
      const shape=soleGraveyardGate(item?.card?.ability);
      return item?.card?.isTrigger===true&&item.controller===request.controller&&!!shape&&request.kind==='cards'&&
        human(request.who)&&request.who===request.controller&&request.audience===request.controller&&choiceCards(request)&&
        request.exactOrNone===true&&request.min===0&&request.max===shape.exileCount&&request.cards.length===graveyard.length&&
        request.cards.every(card=>graveyard.some(c=>c.instanceId===card.instanceId))&&
        request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if(request.resumeKey==='revealedHandDiscard'){
      const item=stackItem(data?.itemId),shape=revealedHandShape(item?.card?.ability);
      const pool=shape?revealedHandCandidates(state,item):[];
      return !!shape&&item.controller===request.controller&&human(request.controller)&&request.who===request.controller&&
        request.audience===request.controller&&atTable(item.targetCardId)&&item.targetCardId!==item.controller&&
        request.kind==='cards'&&choiceCards(request)&&request.min===1&&request.max===1&&request.cards.length===pool.length&&
        request.cards.every(c=>pool.some(live=>live.instanceId===c.instanceId))&&request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if(request.resumeKey==='splitLandSearch'){
      const item=stackItem(data?.itemId),spec=splitLandSearchShape(item?.card),cards=item?splitLandSearchCandidates(state,item.controller):[];
      if(!spec||!human(request.controller)||item.controller!==request.controller||request.who!==request.controller||request.audience!==request.controller||
        request.kind!=='cards'||!choiceCards(request)||data.max!==splitLandSearchLimit(state,item.controller,spec)||!record(data.context)||
        !distinct(data.chosenIds)||request.remainingSeats?.length!==0||request.answers?.length!==0)return false;
      if(data.stage==='search')return data.chosenIds.length===0&&request.min===0&&request.max===Math.min(data.max,cards.length)&&cards.length>0&&
        request.cards.length===cards.length&&request.cards.every(c=>cards.some(live=>live.instanceId===c.instanceId));
      return data.stage==='battlefield'&&data.chosenIds.length>1&&data.chosenIds.length<=data.max&&request.min===1&&request.max===1&&
        request.cards.length===data.chosenIds.length&&request.cards.every(c=>data.chosenIds.includes(c.instanceId)&&cards.some(live=>live.instanceId===c.instanceId));
    }
    if(request.resumeKey==='returnControlledLand'){
      const item=stackItem(data?.itemId),shape=landReturnShape(item?.card?.ability),cards=item&&shape?landReturnCandidates(state,item.controller,shape.cardType||'land'):[];
      return !!shape&&item.card.isTrigger&&item.controller===request.controller&&human(request.controller)&&request.who===request.controller&&request.audience===request.controller&&
        request.kind==='cards'&&choiceCards(request)&&request.min===1&&request.max===1&&cards.length>0&&request.cards.length===cards.length&&
        request.cards.every(c=>cards.some(live=>live.instanceId===c.instanceId))&&request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if(request.resumeKey==='commanderToHand'){

      const item=stackItem(data?.itemId),shape=commanderHandShape(item?.card?.ability),cards=item?commanderHandCandidates(state,item.controller):[];
      return !!shape&&item.card.isAbility&&item.controller===request.controller&&human(request.controller)&&request.who===request.controller&&request.audience===request.controller&&
        request.kind==='cards'&&choiceCards(request)&&request.min===1&&request.max===1&&cards.length>1&&request.cards.length===cards.length&&
        request.cards.every(c=>cards.some(live=>live.instanceId===c.instanceId))&&request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if(request.resumeKey==='upkeepSacrifice'){
      const item=stackItem(data?.itemId),shape=upkeepSacrificeShape(item?.card?.ability),cards=shape?upkeepSacrificeCandidates(state,item):[];
      return !!shape&&item.controller===request.controller&&item.card.isTrigger&&human(request.controller)&&request.who===request.controller&&request.audience===request.controller&&
        request.kind==='cards'&&choiceCards(request)&&request.min===(shape.mandatory?1:0)&&request.max===1&&cards.length>0&&request.cards.length===cards.length&&
        request.cards.every(c=>cards.some(live=>live.instanceId===c.instanceId&&(live.enteredAt??null)===(c.enteredAt??null)))&&
        request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    // EDHREC cluster 370 — Colossal Grave-Reaver's "put one of them": the
    // arrived creature cards still in their owner's graveyard.
    if(request.resumeKey==='graveyardArrivalPick'){
      const item=stackItem(data?.itemId),shape=graveyardArrivalEffect(item?.card?.ability),cards=shape?graveyardArrivalsLeft(state,item):[];
      return shape?.kind==='graveyardArrivalReturn'&&shape.which==='one'&&item.controller===request.controller&&item.card.isTrigger&&
        human(request.controller)&&request.who===request.controller&&request.audience===request.controller&&
        request.kind==='cards'&&choiceCards(request)&&request.min===1&&request.max===1&&cards.length>1&&request.cards.length===cards.length&&
        request.cards.every(c=>cards.some(live=>live.instanceId===c.instanceId))&&request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if(request.resumeKey==='graveyardDrain'){
      const item=stackItem(data?.itemId),shape=graveyardArrivalEffect(item?.card?.ability);
      return shape?.kind==='graveyardArrivalDrain'&&item.controller===request.controller&&item.card.isTrigger&&
        atTable(item.triggerContext?.subjectController)&&item.triggerContext.subjectController!==request.controller&&
        human(request.controller)&&request.who===request.controller&&request.audience===request.controller&&request.kind==='options'&&
        request.min===1&&request.max===1&&request.labels?.length===2&&request.labels.every(text)&&request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if(request.resumeKey==='entryAttachment'){
      const item=stackItem(data?.itemId),shape=entryAttachmentShape(item?.card?.ability);
      return !!shape?.optional&&item.controller===request.controller&&item.card.isTrigger&&item.zoneTargetAnnounced&&text(item.targetCardId)&&
        human(request.controller)&&request.who===request.controller&&request.audience===request.controller&&request.kind==='options'&&
        request.min===1&&request.max===1&&request.labels?.length===2&&request.labels.every(text)&&
        request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if(request.resumeKey==='counterRemoval'||request.resumeKey==='counterChange'){
      const item=stackItem(data?.itemId);
      return item?.controller===request.controller&&item.card?.isTrigger&&!!counterChoiceShape(item.card.ability)&&
        human(request.who)&&request.who===request.controller&&request.audience===request.controller&&request.kind==='options'&&
        request.min===1&&request.max===1&&request.labels?.length===2&&request.labels.every(text)&&
        request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if(request.resumeKey==='graft'){
      const item=stackItem(data?.itemId);
      return item?.controller===request.controller&&item.card?.isTrigger&&counterGrowthAbility(item.card.ability)==='graft'&&
        !!item.triggerContext?.subject?.instanceId&&human(request.who)&&request.who===request.controller&&request.audience===request.controller&&
        request.kind==='options'&&request.min===1&&request.max===1&&request.labels?.length===2&&request.labels.every(text)&&
        request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if(request.resumeKey==='drawAfterDiscard'){
      const item=stackItem(data?.itemId),shape=drawAfterShape(item?.card?.ability),hand=state[request.who+'Hand']||[];
      return item?.controller===request.controller&&shape?.target&&human(request.who)&&item.targetCardId===request.who&&
        request.audience===request.who&&request.kind==='cards'&&choiceCards(request)&&
        request.min===Math.min(shape.discard,hand.length)&&request.max===request.min&&request.cards.length===hand.length&&
        request.cards.every(c=>hand.some(live=>live.instanceId===c.instanceId))&&request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if(request.resumeKey==='discardDraw'){
      const item=stackItem(data?.itemId),hand=state[request.controller+'Hand']||[];
      return item?.controller===request.controller&&!!discardDrawShape(item.card?.ability)&&request.kind==='cards'&&
        human(request.who)&&request.who===request.controller&&request.audience===request.controller&&choiceCards(request)&&
        request.min===0&&request.max===1&&request.cards.length===hand.length&&
        request.cards.every(card=>hand.some(c=>c.instanceId===card.instanceId))&&
        request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if(request.resumeKey==='tapAttack'){
      const item=stackItem(data?.itemId);
      return item?.controller===request.controller&&!!soleTapXPump(item.card?.ability)&&request.kind==='cards'&&
        human(request.who)&&request.who===request.controller&&request.audience===request.controller&&choiceCards(request)&&
        request.min===0&&request.max===request.cards.length&&request.cards.every(old=>tapAttackCandidates(state,item).some(c=>
          c.instanceId===old.instanceId&&(c.enteredAt??null)===(old.enteredAt??null)))&&
        request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if(request.resumeKey==='lookOrder'){
      const library=state[request.controller+'Library']||[];
      if(!human(request.controller)||request.who!==request.controller||request.audience!==request.controller||
        request.kind!=='cards'||!choiceCards(request)||data?.controller!==request.controller||
        !['scry','surveil'].includes(data.mode)||!['choose','top','moved'].includes(data.stage)||!text(data.sourceName)||
        ![data.lookedIds,data.movedIds,data.topOrder,data.movedOrder].every(distinct)||!data.lookedIds.length||
        !data.lookedIds.every((id,i)=>library[i]?.instanceId===id)||!data.movedIds.every(id=>data.lookedIds.includes(id))||
        !data.topOrder.every(id=>data.lookedIds.includes(id)&&!data.movedIds.includes(id))||
        !data.movedOrder.every(id=>data.movedIds.includes(id))||
        !Array.isArray(data.continuations)||!data.continuations.every(mutationStep)||!Array.isArray(data.previousStack)||
        request.remainingSeats?.length!==0||request.answers?.length!==0)return false;
      const ids=data.stage==='choose'?data.lookedIds:data.stage==='top'?data.lookedIds.filter(id=>!data.movedIds.includes(id)):data.movedIds;
      return request.min===(data.stage==='choose'?0:ids.length)&&request.max===ids.length&&request.orderCards===(data.stage!=='choose')&&
        request.cards.length===ids.length&&request.cards.every((c,i)=>c.instanceId===ids[i]&&c.name===library.find(l=>l.instanceId===c.instanceId)?.name)&&
        (data.stage!=='choose'||!data.movedIds.length&&!data.topOrder.length&&!data.movedOrder.length)&&
        (data.stage!=='top'||!data.topOrder.length&&!data.movedOrder.length)&&
        (data.stage!=='moved'||data.topOrder.length+data.movedIds.length===data.lookedIds.length&&!data.movedOrder.length);
    }
    // EDHREC cluster 134 — a library dig's pick or bottom order.
    if(request.resumeKey==='libraryDig')return validLibraryDigRequest(state,request,seatIsHuman)&&data.continuations.every(mutationStep);
    if(request.resumeKey==='lookChooseGraveyard'){
      // The saved look must still be this seat's library top, in order.
      const item=stackItem(data?.item?.instanceId),library=state[request.controller+'Library']||[],ids=data?.targetCardIds;
      const shape=item&&(item.card?.ability?[item.card.ability]:compiledSpellEffects(item.card))
        .find(a=>a.effects?.length===1&&a.effects[0].kind==='lookChooseGraveyard')?.effects[0];
      return !!shape&&item.controller===request.controller&&data.item.controller===item.controller&&human(request.who)&&
        request.who===request.controller&&request.audience===request.controller&&request.kind==='cards'&&choiceCards(request)&&
        data.stage==='lookChoose'&&request.min===1&&request.max===1&&Array.isArray(ids)&&distinct(ids)&&ids.length>0&&
        ids.length===Math.min(shape.amount,library.length)&&ids.every((id,i)=>library[i]?.instanceId===id)&&
        request.cards.length===ids.length&&request.cards.every((c,i)=>c.instanceId===ids[i])&&
        request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    // EDHREC cluster 210 — manifest dread's pick: the saved look is still this
    // seat's library top, the stack item still prints manifest dread, and the
    // count left is within what it prints.
    // EDHREC cluster 223 — soulbond's pairing: the saved trigger is still on
    // the stack, and every offered creature is still on its controller's side.
    if(request.resumeKey==='soulbond'){
      const item=stackItem(data?.item?.instanceId),field=state[request.controller+'Battlefield']||[];
      return !!item&&item.card?.ability?.effects?.[0]?.kind==='soulbondPair'&&item.controller===request.controller&&human(request.who)&&
        request.who===request.controller&&request.audience===request.controller&&request.kind==='cards'&&choiceCards(request)&&
        request.min===0&&request.max===1&&request.cards.length>0&&request.cards.every(c=>field.some(f=>f.instanceId===c.instanceId))&&
        request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if(request.resumeKey==='manifestDread'){
      const item=stackItem(data?.item?.instanceId),library=state[request.controller+'Library']||[],ids=data?.ids;
      const shape=item&&(item.card?.ability?[item.card.ability]:compiledSpellEffects(item.card))
        .find(a=>a.effects?.length===1&&a.effects[0].kind==='manifestDread')?.effects[0];
      return !!shape&&item.controller===request.controller&&data.item.controller===item.controller&&human(request.who)&&
        request.who===request.controller&&request.audience===request.controller&&request.kind==='cards'&&choiceCards(request)&&
        request.min===1&&request.max===1&&Array.isArray(ids)&&distinct(ids)&&ids.length>0&&ids.length===Math.min(2,library.length)&&
        ids.every((id,i)=>library[i]?.instanceId===id)&&request.cards.length===ids.length&&request.cards.every((c,i)=>c.instanceId===ids[i])&&
        Number.isSafeInteger(data.remaining)&&data.remaining>=1&&data.remaining<=(shape.times||1)&&
        request.remainingSeats?.length===0&&request.answers?.length===0;
    }
    if(request.resumeKey==='scryOrder'){
      const item=stackItem(data?.itemId),library=state[item?.controller+'Library']||[];
      if(!item||item.controller!==request.controller||item.card?.ability?.effects?.length!==1||
        item.card.ability.effects[0].kind!=='damageScryX'||!human(request.who)||request.who!==request.controller||
        request.audience!==request.controller||!choiceCards(request)||request.kind!=='cards'||
        !['choose','top','bottom'].includes(data.stage)||
        ![data.lookedIds,data.bottomIds,data.topOrder,data.bottomOrder].every(distinct)||
        !data.lookedIds.every((id,i)=>library[i]?.instanceId===id)||
        !data.bottomIds.every(id=>data.lookedIds.includes(id))||
        !data.topOrder.every(id=>data.lookedIds.includes(id)&&!data.bottomIds.includes(id))||
        !data.bottomOrder.every(id=>data.bottomIds.includes(id))||
        request.remainingSeats?.length!==0||request.answers?.length!==0)return false;
      const ids=data.stage==='choose'?data.lookedIds:data.stage==='top'?
        data.lookedIds.filter(id=>!data.bottomIds.includes(id)&&!data.topOrder.includes(id)):
        data.bottomIds.filter(id=>!data.bottomOrder.includes(id));
      return request.min===(data.stage==='choose'?0:1)&&request.max===(data.stage==='choose'?ids.length:1)&&
        request.cards.length===ids.length&&request.cards.every((c,i)=>c.instanceId===ids[i]&&c.name===library.find(l=>l.instanceId===c.instanceId)?.name)&&
        (data.stage!=='choose'||!data.bottomIds.length&&!data.topOrder.length&&!data.bottomOrder.length)&&
        (data.stage!=='bottom'||data.topOrder.length+data.bottomIds.length===data.lookedIds.length);
    }
    // EDHREC cluster 275 — a tempting offer's yes/no to a human opponent (engine/temptingOffers.js).
    if (request.resumeKey === 'temptingOfferEffects') {
      const item = stackItem(data?.item?.instanceId), shape = data?.shape;
      return request.type === 'resolutionChoice' && request.kind === 'options' && human(request.who) && request.who === request.audience &&
        request.who !== request.controller && request.min === 1 && request.max === 1 && strings(request.labels) && request.labels.length === 2 &&
        record(item) && card(item.card) && item.controller === request.controller && data.item.controller === request.controller &&
        record(shape) && shape.kind === 'temptingOffer' && JSON.stringify(shape) === JSON.stringify(soleTemptingOfferEffects(compiledSpellEffects(item.card))) &&
        Array.isArray(data.previousStack) && Array.isArray(request.remainingSeats) && request.remainingSeats.every(atTable) &&
        Array.isArray(request.answers) && request.answers.every(answer => record(answer) && atTable(answer.seat) && Number.isInteger(answer.answer));
    }
    if (request.type !== 'resolutionChoice' || request.kind !== 'cards' || !choiceCards(request) ||
        !human(request.who) || !atTable(request.controller) || !record(data) ||
        !Array.isArray(request.remainingSeats) || !request.remainingSeats.every(atTable) ||
        !Array.isArray(request.answers) || !request.answers.every(answer => record(answer) && atTable(answer.seat) && strings(answer.answer))) return false;
    if(request.resumeKey==='annihilator'){
      const item=stackItem(data.item?.instanceId),defender=annihilatorDefender(item),amount=annihilatorCount(item?.card?.ability);
      const pool=atTable(defender)?(state[defender+'Battlefield']||[]).filter(c=>!c.phasedOut):[];
      return amount!==null&&item?.card?.isTrigger&&human(defender)&&request.who===defender&&request.audience===defender&&
        request.controller===item.controller&&data.item?.controller===item.controller&&annihilatorDefender(data.item)===defender&&
        request.min===Math.min(amount,pool.length)&&request.max===request.min&&request.min>0&&
        request.answers.length===0&&request.remainingSeats.length===0&&distinct(request.cards.map(c=>c.instanceId))&&
        request.cards.length===pool.length&&request.cards.every(c=>pool.some(live=>live.instanceId===c.instanceId&&(live.enteredAt??null)===(c.enteredAt??null)));
    }
    if (request.resumeKey === 'opponentSequence') {
      const item = data.item, shape = data.shape;
      if(shape?.targeted&&(!atTable(item?.targetCardId)||item.targetCardId===item.controller||request.who!==item.targetCardId||
        request.audience!==item.targetCardId||request.remainingSeats.length||request.answers.length||
        item.targetCardId!==stackItem(item.instanceId)?.targetCardId||
        !count(shape.draw)||!count(shape.lifeGain)||
        JSON.stringify(shape)!==JSON.stringify(stackItem(item.instanceId)?.card?.ability?.effects?.[0])))return false;
      return record(item) && card(item.card) && stackItem(item.instanceId)?.controller === request.controller &&
        item.controller === request.controller && ['sacrifice', 'discard'].includes(data.stage) &&
        record(shape) && ['creature','creature or planeswalker','artifact','enchantment','land','permanent'].includes(shape.sacrificeType) && count(shape.discard) && count(shape.lifeLoss) &&
        Array.isArray(data.previousStack) && Array.isArray(data.snapshots) && data.snapshots.every(snapshot =>
          record(snapshot) && atTable(snapshot.controller) && text(snapshot.cardId) &&
          (snapshot.enteredAt === null || Number.isFinite(snapshot.enteredAt)));
    }
    if(request.resumeKey==='searchThenLife'){
      const item=stackItem(data.itemId),library=state[request.controller+'Library']||[];
      return !!item?.card?.isTrigger&&!!searchThenLifeShape(item.card.ability)&&item.controller===request.controller&&human(request.controller)&&
        request.who===request.controller&&request.audience===request.controller&&request.kind==='cards'&&request.min===1&&request.max===1&&
        request.answers?.length===0&&request.remainingSeats?.length===0&&library.length>0&&
        JSON.stringify(request.cards.map(c=>c.instanceId))===JSON.stringify(library.map(c=>c.instanceId));
    }
    // EDHREC cluster 276 — which per-opponent graveyard targets a human puts
    // onto the battlefield (engine/perOpponentGraveyard.js): the item's
    // targets still legal, as the request lists them.
    if (request.resumeKey === 'perOpponentGraveyard') {
      const item = stackItem(data.itemId), spec = fixedAbilityTargets(item?.card?.ability);
      const legal = item && spec?.zone === 'graveyard' ? perOpponentGraveyardTargets(state, item, spec) : [];
      return !!item?.card?.isTrigger && item.controller === request.controller && request.who === request.controller &&
        request.audience === request.controller && JSON.stringify({ types: spec.types, mayEach: !!spec.mayEach }) === JSON.stringify(data.spec) && legal.length > 0 &&
        request.min === 0 && request.max === legal.length && request.answers.length === 0 && request.remainingSeats.length === 0 &&
        JSON.stringify(request.cards.map(c => c.instanceId)) === JSON.stringify(legal.map(c => c.instanceId)) &&
        JSON.stringify(request.selectableIds) === JSON.stringify(legal.map(c => c.instanceId));
    }
    // EDHREC cluster 279 — Deflecting Palm's source (engine/chosenSourceShield.js).
    if (request.resumeKey === 'chosenSourceShield') {
      const item = stackItem(data.itemId), legal = item ? chosenSourceCandidates(state, item) : [];
      return !!item && !item.card?.isTrigger && item.controller === request.controller && request.who === request.controller &&
        request.audience === request.controller && request.min === 1 && request.max === 1 && legal.length > 0 &&
        request.answers.length === 0 && request.remainingSeats.length === 0 && record(data.reward) && data.reward.kind === 'reflect' &&
        JSON.stringify(request.cards.map(c => c.instanceId)) === JSON.stringify(legal.map(c => c.instanceId));
    }
    if (request.resumeKey === 'triggerOrder') {
      const group = value => record(value) && human(value.controller) && distinct(value.targetCardIds) &&
        value.targetCardIds.every(id => stackItem(id)?.controller === value.controller)&&
        new Set(value.targetCardIds.map(id=>triggerStage(stackItem(id)))).size<=1;
      return data.stage === 'triggerOrder' && data.controller === request.controller && request.who === request.controller &&
        group(data) && distinct(data.ordered) && data.ordered.every(id => data.targetCardIds.includes(id)) &&
        request.cards.every(c => data.targetCardIds.includes(c.instanceId) && !data.ordered.includes(c.instanceId)) &&
        (data.remainingGroups === undefined || Array.isArray(data.remainingGroups) && data.remainingGroups.every(group));
    }
    return false;
  }

  if (key === 'pendingZoneTarget') {
    const item = stackItem(request.stackItemId);
    // This Tabletop surface addresses the player's chair and reconstructs
    // its candidates from the linked trigger; no React-local spec is needed.
    return request.controller === 'player' && human(request.controller) && text(request.sourceCardName) &&
      item?.controller === request.controller && item.awaitingZoneTarget === true &&
      !!announcedItemSpec(item);
  }

  if (key === 'pendingManaAllocation') {
    // Klauth's resolved amount/restriction is fully parked in gameState.
    // Counter-removal activations have a separate unpaid-cost continuation.
    const manaBonus=bonus=>bonus===undefined||record(bonus)&&Object.entries(bonus).every(([c,n])=>['W','U','B','R','G','C'].includes(c)&&count(n));
    return !request.kind && request.controller === 'player' && human(request.controller) && count(request.amount) &&
      (request.manaMultiplier===undefined||count(request.manaMultiplier)&&request.manaMultiplier>=1) &&
      (request.manaEcho===undefined||count(request.manaEcho)) && manaBonus(request.manaBonus) && manaBonus(request.manaEchoColors) &&
      text(request.sourceCardName) && (request.restriction === undefined || record(request.restriction)) &&
      (request.retainThroughTurn === undefined || count(request.retainThroughTurn)) &&
      (request.allowedColors === undefined || distinct(request.allowedColors) && request.allowedColors.length > 0 &&
        request.allowedColors.every(color => ['W', 'U', 'B', 'R', 'G'].includes(color)));
  }
  return false;
};

/** UI restore eligibility, independent of the broader exact snapshot format.
 * Callers must retain their component-choice, busy-work and AI-queue gates.
 * New request registry entries remain blocked until their restore path is verified.
 */
export const canRestorePendingRequests = state => {
  try {
    if (!record(state) || state.isSearchingLibrary || state.isBrainstorming || state.pendingSplice?.request) return false;
    // 0.101 — a program error still to be answered: its ways on (step back,
    // the undo snapshots) belong to the table it happened at.
    if (state.engineFault) return false;
    // openRequestsOf deliberately ignores malformed/empty slots. A malformed
    // occupied value must not slip past this stricter persistence gate.
    for (const spec of PENDING_REQUEST_SLOTS) {
      const value = state[spec.key];
      if (value == null) continue;
      if (spec.list ? !Array.isArray(value) : !record(value)) return false;
    }
    return openRequestsOf(state).every(({ key, request }) => dataOnly(request) && knownRequest(state, key, request));
  } catch {
    // Unknown imported ability/request shapes must disable capture, not
    // crash rendering while their target specification is reconstructed.
    return false;
  }
};
