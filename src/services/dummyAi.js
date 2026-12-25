import {canTransform,transformFace} from '../engine/transform';
import {landFaceForPlay} from '../engine/modalFaces';
import {striveCost, addStriveCost} from '../engine/strive';
import {archivedCards} from '../engine/sacrificeArchive';
import {archiveKey} from '../engine/sacrificeArchiveShape';
import {replicateTapCost,replicateTapCandidates} from '../engine/replicate';
import {championCandidates} from '../engine/champion';
import {suspendActionError,suspendPayment} from '../engine/suspendAction';
import {commanderIdentity,commandersInZone} from '../engine/commandZone';
import {protectiveRedirection} from '../engine/targetRedirection';
import {targetRedirectionShape} from '../engine/targetRedirectionSpec';
import { soleChangeTarget, changeTargetSpec } from '../engine/changeTargetSpec';
import { protectiveChangeTarget } from '../engine/changeTarget';
import { spellCantBeCountered } from '../engine/uncounterable';
import { opponentImpulseChoice, playableExiledLands, ghostHandEntries } from '../engine/abilities';
import { zoneTargetCandidates, graveyardTargetSpec, graveyardExileRiderShape } from '../engine/zoneTargets';
import { spellAimCandidates, spellAimProblem } from '../engine/spellAim';
import { solePutFromHandShape, resolveXAmount, LIVE_COUNT_KINDS, toMutations, CASUALTY_X_KINDS, xBoundToGraveyardTarget, soleBecomeCopyFromGraveyard } from '../engine/abilities';
import { wipeTakes, isPermanentCard } from '../engine/mutations';
import { casualtyMatches } from '../engine/lastKnown';
import { sacrificePreference, drawsPastLibrary, sizedStat, sacrificedSize, WORTH } from '../engine/sacrificePreference';
import { liveCountAtoms } from '../engine/countNotes';
import { creatureTypeNames, creatureTypeDrawLoseTarget } from '../engine/creatureTypeEffects';
import { putCandidates, aiPutPick } from '../engine/handPuts';
import {graveyardReturnShape,graveyardReturnTargetSpec} from '../engine/graveyardReturns';
import {counterTargetSpec} from '../engine/counterTargets';
import { resolutionCastCandidates, resolutionCastCost } from '../engine/resolutionCastPermission';
// Built-in "Practice Mode" opponent: a scripted heuristic AI with the exact
// same response contract as queryGeminiAi ({ thoughtProcess, dialogue, actions }).
// Zero network, deterministic enough for E2E tests, legal by construction
// (its output passes the same validator as LLM output).

import { parseManaCost, solveManaPayment, addCosts, getManaProduction, getCommanderCost, canDeclareAttacker, getStats, totalManaCost, normalizeCounters, manaRestrictionAllows, getKickerCost, formatManaCost } from './rules';
import {counterManaShape,bindCounterManaCosts} from '../engine/counterMana';
import {allocatedManaShape} from '../engine/allocatedMana';
import {requestAllocatedMana,automaticManaAllocation,manaAllocationYield} from '../engine/manaAllocation';
import {applyManaTapPlan,payManaPool} from '../engine/manaPool';
import {manuallyActivatedAbilities,manaAbilityChoices,matchesSearchFilter} from '../engine/abilities';
import { evaluateCondition } from '../engine/abilities';
import { hiddenCardsOf } from '../engine/hideaway';
import { cloneShapeOf, compileAbilities, activatableAbilities, graveyardActivatableAbilities, manaCostOf, soleModalClause, modalTargetSpecs, modalChoiceRange, modalMutations, graveyardCastOptions, castDiscardSelection, graveyardVariableSpec, soleKeepSacrifice, sacrificePool, keepSacrificeRiderShape } from '../engine/abilities';
import { soleCounterUnlessPay } from '../engine/counterTax';
import { graveyardVariablePicks } from '../engine/graveyardVariable';
import { fixedTargetLegal, fixedTargetCandidates, onePerController } from '../engine/fixedTargets';
import { fixedSpellTargetSpec, handActivatableAbilities, triggerTargetSpec, spellTargetPlayersEach } from '../engine/abilities';
import { permissionCastCost } from '../engine/castPermissionCost';
import { rollTableWorth, rollTableSpell } from '../engine/rollTable';
import {groupedTargetSpecs, chooseGroupedTargets} from '../engine/groupedTargets';
import { spellSlots } from '../engine/spellSlots';
import { bestowCard } from '../engine/bestow';
import { bestowCostOf, castExileSelection } from '../engine/abilities';
import { castableFromExile, castCostUnderPermission, dashCostOf, blitzCostOf, warpCostOf, pitchOf, pitchManaText, pitchAvailable } from '../engine/abilities';
import { faceDownCastOf, faceDownObject, isFaceDownObject, FACE_DOWN_CAST_COST } from '../engine/faceDown';
import { turnFaceUpError, payableFaceUpOptions } from '../engine/faceDownAction';
import { unlockOptions } from '../engine/roomAction';
import { onceFreeCastSource } from '../engine/onceFreeCast';
import { canCastFree } from '../engine/abilities';
import { hasUnpayableManaCost } from '../engine/spliceShape';
import { chooseAiSplices } from '../engine/splice';
import { foretellActionError, foretellPayment } from '../engine/foretell';
import { refusedPlay, isRefusedPlay, playKey, cardKey } from './playRefusal';
import { makeDecision, countTry, mayLookFurther } from './decisionLimit';
import { plotActionError, plotPayment } from '../engine/plot';
import { buybackCostOf } from '../engine/buyback';
import { chargeCountersOf, stationThresholds } from '../engine/station';
import { isSaddled } from '../engine/saddle';
import { spellManaValue } from '../engine/delayedMana';
import { liveAttackLimits, attackLimitError } from '../engine/combatLimits';
import { hasBanding } from '../engine/banding';
import {printedCastTimingProblem} from '../engine/castingTiming';
import { allowedModes, modeVeto, sequencedModes } from './modeChoice';
import { activationLifePaymentContext, validateCosts, manaSourcesFor, autoCostChoices, costNeeds, candidatesFor as candidatesForCost, discardBoundX } from '../engine/abilityCosts';
import { craftGivenUp } from '../engine/craft';
import { canActivateLoyalty, planeswalkersOn, loyaltyOf } from '../engine/planeswalkers';
import { attackableBattles, isSiege, defenseOf, castsTransformed, transformedCastOf } from '../engine/battles';
import { survivorWipeForecast } from '../engine/survivorWipe';
import { effectiveCost, computeStatics, castRestrictionsFor, attackTaxFor } from '../engine/statics';
import { effectiveStats, staticClauses } from '../engine/statics';
import { escalateManaCost, escalateDiscardCost, spreeModalOf, entwineManaCost, modeAdapterShape, modalBudgetLegal, sequencedModeMutations } from '../engine/abilities';
import { additionalCastCostOptions, additionalCastCosts, additionalCastManaCost, validateAdditionalCastPayment, escalateTapCost, castTapSelection, castBeholdSelection } from '../engine/abilities';
import { loyaltyXAtom, aiLoyaltyX } from '../engine/loyaltyX';
import { playerCountersOf, energyXAtom } from '../engine/playerCounters';
import { isLifeLocked } from '../engine/playerProtection';
import { normalizeStep, COMBAT_STEPS } from '../engine/phases';
import { respondableOptions, seatCanPay } from '../engine/priority';
import { shouldHoldUp, sourcesToSpare } from '../engine/manaHold';
import { isAura, enchantScope, canEnchant } from '../engine/auras';
import { canTarget } from '../engine/targeting';
import { compiledSpellTargetSpec, compiledSpellEffects, survivorWipeShape, kickRead, castTapCandidates } from '../engine/abilities';
import { isUnreadSpell, isUnreadAbility } from '../engine/unreadEffects';
import { isPracticeTable } from './aiConfig';
import { kickerCostTexts, kickedWithFor } from '../engine/kicker';
// 0.8.5 S19 — the AI's targets for Oko's two aimed abilities, by policy.
// 0.9.2 fix pass — and `aiSingleTargetFor` for every OTHER targeted ability,
// so this rung never proposes an activation with a spec and no target.
import { aiPolicyTargetsFor, aiSingleTargetFor, playersEachPicks, aiFightPair } from '../engine/sequencedTargets';
import { graveyardXShape, graveyardXPicks } from '../engine/graveyardXReturn';
import { protectionAim, doomOf } from '../engine/shieldAim';
// EDHREC — the fight spell and the target-power sweep policies (engine/fight.js).
import { aiFightSpellTargets, aiPowerSweepTarget } from '../engine/fight';
// EDHREC cluster 550 — a discount for what the spell targets (Price of Fame).
import { targetDiscountOf } from '../engine/targetDiscount';
import { imprintedCards } from '../engine/imprintHand';

// EDHREC cluster 550 (review) — a spell whose cost falls for what it targets
// is priced from the target the seat settled on (CR 601.2f) before it is
// proposed: true when the seat can pay that price, or the spell has no such
// discount.
const hasTargetDiscount = card => String(card?.rulesText || '').split('\n').some(line => targetDiscountOf(line));
const aimPayable = (gameState, card, ids) => !hasTargetDiscount(card) ||
  seatCanPay(gameState, 'ai', effectiveCost(card, parseManaCost(card.manaCost), gameState, 'ai', { targetCardIds: ids, targetCardId: ids[0] }), card);
import { aiGraveyardAuraTarget } from '../engine/reanimationAura';
import { sequencedSpellTargetSpecs, targetPowerSweepShape, fightSpellShape } from '../engine/abilities';
import {damagedPlayerWipeTargets} from '../engine/combatHistory';
import {effectiveTypeLine} from '../engine/replacements';

// Token armies benefit monotonically from X. Ask the actual payment solver,
// using a bounded number of probes even when a mana source produces a lot.
const largestAffordableX = canPay => {
  let low=0,high=1;
  while(canPay(high)){
    low=high;
    if(high===Number.MAX_SAFE_INTEGER)return high;
    high=Math.min(Number.MAX_SAFE_INTEGER,high*2);
  }
  while(high-low>1){const mid=low+Math.floor((high-low)/2);if(canPay(mid))low=mid;else high=mid;}
  return low;
};

// Lazy combinations let a modal cast try fewer modes, or a different set of
// creatures, when its preferred choices compete for the same mana sources.
function* combinations(items, count, start = 0, picked = []) {
  if (!count) { yield picked; return; }
  for (let i = start; i <= items.length - count; i++) {
    yield* combinations(items, count - 1, i + 1, [...picked, items[i]]);
  }
}

// EDHREC cluster 140 — damage sized by the creature a spell sacrificed
// (Fling), and the opponent X of it finishes: the one with the least life
// the spell may target, or null.
const costSizedDamage = card => compiledSpellEffects(card).some(a => (a.effects || []).some(e =>
  e.kind === 'damage' && /^sacrificed(?:Power|Toughness)$/.test(e.amountFromCost || '')));
const lethalDamageTarget = (state, card, x) => {
  if (!(x > 0)) return null;
  const life = c => Number(state[zoneKey(c.instanceId, 'Life')]) || 0;
  return zoneTargetCandidates(state, compiledSpellTargetSpec(card), 'ai')
    .filter(c => c.isPlayerTarget && c.instanceId !== 'ai' && life(c) <= x)
    .sort((a, b) => life(a) - life(b))[0] || null;
};

// Rank the printed alternatives by what this board can afford to give up.
// Keep several possible sacrifices: the cheapest creature may be needed as a
// self-sacrificing mana source, in which case another payment must be tried.
const additionalCastPlans = (card, state) => {
  // EDHREC cluster 245 — an emerged cast names its sacrifice: a permanent
  // smaller than the creature emerging, weighed against the mana it saves.
  if (card?.emerged) {
    const pick = bestEmergeSacrifice(card, state, 'ai', { smallerOnly: true });
    return pick ? [{ selection: { sacrificeIds: [pick.instanceId] }, score: 0 }] : [];
  }
  if (card?.offered) {
    const pick = bestOfferingSacrifice(card, state, 'ai');
    return pick ? [{ selection: { sacrificeIds: [pick.instanceId] }, score: 0 }] : [];
  }
  // EDHREC cluster 552 — and a web-slung one its returned creature, a
  // beamed-up one too (engine/beamMeUp.js), named in printed order beside a
  // sacrifice the card asks for itself (Deadly Dispute under Scotty): that
  // permanent loss is its least valuable other permanent — never the
  // granting Scotty while another will do — and the return is chosen from
  // the rest.
  if (card?.webSlung) {
    const pick = bestWebSlingingReturn(card, state, 'ai');
    return pick ? [{ selection: { sacrificeIds: [pick.instanceId] }, score: 0 }] : [];
  }
  if (isBeamMeUpMode(card?.graveyardMode)) {
    const atoms = additionalCastCosts(card, state, 'ai').filter(c => c.kind === 'sacrifice' && !c.self);
    const beam = atoms.find(c => c.beamMeUp), grantors = beam?.exceptIds || [];
    const worth = c => { const stats = effectiveStats(state, c); return Math.max(0, stats.power) + Math.max(0, stats.toughness) + (c.isToken ? 0 : (c.cmc || 0)) + (grantors.includes(c.instanceId) ? 50 : 0); };
    const sacrificed = [];
    for (const atom of atoms.filter(c => !c.beamMeUp)) for (let i = 0; i < (atom.count ?? 1); i++) {
      const pick = candidatesForCost(state, 'ai', atom, card).filter(c => c.instanceId !== card.instanceId && !sacrificed.includes(c.instanceId) && !c.isCommander)
        .sort((a, b) => worth(a) - worth(b))[0];
      if (!pick) return [];
      sacrificed.push(pick.instanceId);
    }
    const ret = bestBeamMeUpReturn(card, state, 'ai', beam && { ...beam, exceptIds: [...grantors, ...sacrificed] });
    if (!ret) return [];
    let next = 0;
    return [{ selection: { sacrificeIds: atoms.flatMap(atom => atom.beamMeUp ? [ret.instanceId] : sacrificed.slice(next, next += atom.count ?? 1)) }, score: 0 }];
  }
  const groups = additionalCastCostOptions(card, state, 'ai');
  if (!groups.length) {
    // EDHREC cluster 140 — a plain additional sacrifice whose record the spell
    // reads (Fling's power, Nasty End's legend, Neoform's mana value): the
    // seat names what it gives up; otherwise the validator's least valuable.
    const atom = compileAbilities(card).filter(a => a.kind === 'additionalCost').flatMap(a => a.costs || [])
      .find(c => c.kind === 'sacrifice' && !c.self && (c.count ?? 1) === 1);
    const effects = compiledSpellEffects(card).flatMap(a => a.effects || []);
    // A spell that only adds mana (Sacrifice) is a ritual this seat has no
    // plan for: a creature given up for mana that empties.
    if (atom && effects.length && effects.every(e => e.kind === 'mana')) return [];
    const prefer = atom ? sacrificePreference(effects, state, 'ai') : null;
    if (!prefer) return [{ selection: {}, score: 0 }];
    const statics = computeStatics(state), type = String(atom.filter || 'creature').toLowerCase().replace(/s$/, '');
    const pool = (state.aiBattlefield || []).filter(c => c.instanceId !== card.instanceId && !c.phasedOut &&
      (type === 'permanent' || effectiveTypeLine(c, statics).toLowerCase().includes(type))).sort(prefer);
    // Damage sized by it (Fling, Kazuul's Fury) only to finish an opponent:
    // the smallest creature that does, or the spell is held.
    if (costSizedDamage(card)) {
      const lethal = pool.filter(c => lethalDamageTarget(state, card, sacrificedSize(effects, state, c)))
        .sort((a, b) => Number(!!a.isCommander) - Number(!!b.isCommander) || sacrificedSize(effects, state, a) - sacrificedSize(effects, state, b));
      return lethal.length ? [{ selection: { sacrificeIds: [lethal[0].instanceId] }, score: 0 }] : [];
    }
    const pick = pool[0];
    // A draw the library cannot pay is not cast at all (Life's Legacy), nor a
    // payoff too small to be worth a card and a creature (a 1/1 for one card).
    if (pick && (drawsPastLibrary(effects, state, 'ai', pick) ||
      (sizedStat(effects) && sacrificedSize(effects, state, pick) < WORTH))) return [];
    return [{ selection: pick ? { sacrificeIds: [pick.instanceId] } : {}, score: 0 }];
  }
  const landCount = (state.aiBattlefield || []).filter(c => /\bland\b/i.test(c.typeLine || '')).length;
  const valueOf = (candidate, kind, atom = null) => {
    if (kind === 'behold') {
      if (atom?.exile) {
        const onField = (state.aiBattlefield || []).some(c => c.instanceId === candidate.instanceId);
        return (candidate.isToken ? 30 : onField ? 12 : 0) + (candidate.cmc || 0) + (candidate.isCommander ? 20 : 0);
      }
      return (state.aiBattlefield || []).some(c => c.instanceId === candidate.instanceId) ? 0 : 1;
    }
    if (kind === 'discard') {
      if (/\bland\b/i.test(candidate.typeLine || '') && landCount >= 6) return 1;
      return (candidate.isCommander ? 20 : 0) + (candidate.cmc > landCount + 2 ? 5 : 8);
    }
    const stats = effectiveStats(state, candidate);
    return Math.max(0, stats.power) + Math.max(0, stats.toughness) +
      (candidate.isToken ? 0 : (candidate.cmc || 0)) + (candidate.isCommander ? 20 : 0);
  };
  let plans = [{ selection: { additionalCostChoices: [] }, score: 0 }];
  for (const group of groups) {
    const next = [];
    for (const plan of plans) for (const option of group.options.filter(o => o.available)) {
      const lifeCost = option.lifeCost || 0;
      if (lifeCost && (state.aiLife || 0) <= lifeCost) continue;
      // EDHREC cluster 520 — a land buyback (Constant Mists) only with lands
      // to spare, one past this seat's seventh; it gives up a tapped land
      // first (no more mana from it this turn), a basic before the rest.
      if (group.buyback && option.optionIndex === 0 && landCount <= 7) continue;
      const basic = c => /\bbasic\b/i.test(c.typeLine || '');
      const atom = option.costs.find(c => c.kind === 'sacrifice' || c.kind === 'discard' || c.kind === 'behold');
      // EDHREC cluster 537 — a "Kicker—<cost>" is paid only for a kick the
      // engine reads (kickRead), worth about a card: a token or a small
      // permanent given up, lands only past this seat's seventh after it,
      // life while twelve remains; a tap takes the creature least able to
      // attack (summoning-sick first, then the weakest).
      const kicking = group.kicker && option.optionIndex === 0;
      if (kicking && (!kickRead(card) || (atom?.kind === 'sacrifice' && /\blands?\b/i.test(atom.filter || '') && landCount - (atom.count ?? 1) < 7))) continue;
      const tapAtom = kicking ? option.costs.find(c => c.kind === 'tapOther') : null;
      const tapIds = tapAtom ? castTapCandidates(card, state, 'ai', [...plan.selection.additionalCostChoices, option.optionIndex])
        .sort((a, b) => Number(!!b.summoningSickness) - Number(!!a.summoningSickness) || effectiveStats(state, a).power - effectiveStats(state, b).power)
        .slice(0, tapAtom.count).map(c => c.instanceId) : null;
      if (tapAtom && tapIds.length !== tapAtom.count) continue;
      const candidates = [...(option.candidates || [])]
        .filter(c => c.instanceId !== card.instanceId)
        // EDHREC cluster 537 — a kicker's return to hand takes a tapped permanent first too.
        .sort(group.buyback || atom?.returnToHand ? (a, b) => Number(!!b.tapped) - Number(!!a.tapped) || Number(basic(b)) - Number(basic(a)) || valueOf(a, atom?.kind, atom) - valueOf(b, atom?.kind, atom)
          : (a, b) => valueOf(a, atom?.kind, atom) - valueOf(b, atom?.kind, atom) || (b.cmc || 0) - (a.cmc || 0));
      const count = atom ? atom.count ?? atom.amount ?? 1 : 0;
      const picks = atom ? (count === 1 ? candidates.map(c => [c]) : [candidates.slice(0, count)]) : [[]];
      for (const picked of picks) {
        if (picked.length !== count) continue;
        const field = atom?.kind === 'sacrifice' ? 'sacrificeIds' : atom?.kind === 'behold' ? 'beholdIds' : 'discardIds';
        const selection = { ...plan.selection,
          additionalCostChoices: [...plan.selection.additionalCostChoices, option.optionIndex],
          ...(tapIds ? { tapIds: [...(plan.selection.tapIds || []), ...tapIds] } : {}),
          ...(atom ? { [field]: [...(plan.selection[field] || []), ...picked.map(c => c.instanceId)] } : {}) };
        // EDHREC cluster 243 — a copy of the spell is worth about a card:
        // casualty gives up a creature for it (so a token or a small one), and
        // conspire taps two creatures, not before this seat's own combat.
        const beforeCombat = state.activePlayer === 'ai' && ['upkeep', 'draw', 'main1', 'beginCombat'].includes(normalizeStep(state.currentPhase));
        const copyBonus = group.copies && option.optionIndex === 0 ? (group.copies === 'conspire' && beforeCombat ? -2 : 6) : 0;
        // EDHREC cluster 520 — and the card back is worth about a card too.
        const buybackBonus = group.buyback && option.optionIndex === 0 ? 6 : 0;
        const beholdBonus = (group.behold || group.beholdOrPay) && option.optionIndex === 0 ? 5 : 0;
        const score = plan.score + picked.reduce((n, c) => n + valueOf(c, atom.kind, atom), 0) - copyBonus - buybackBonus - beholdBonus - (kicking ? 5 : 0) +
          (lifeCost ? lifeCost + ((state.aiLife || 0) - lifeCost < 12 ? 16 : 0) : 0);
        next.push({ selection, score });
      }
    }
    plans = next.sort((a, b) => a.score - b.score).slice(0, 64);
  }
  return plans;
};
// 3E landed `aimSeats` (plan Appendix C; §0.4 M17): the seat form of
// `aimFieldKeys` — opponents in cyclic turn order after the controller, an
// eliminated seat absent, a printed restriction outranking the polarity. 3C
// coded against an interim shim of the same contract; the shared fixture
// (engine/__tests__/aim-seats.fixture.js) pins both ends, so the wave-3
// integrator swapped the shim for the real export, as 3C's note said it would.
import { aimSeats, aimedPolarity, POLARITY } from '../engine/polarity';
// 3C (the four-seat series, plan §8.1) — whom to attack, whose exile to read,
// whose attackers to remove. The module keeps thinking as `ai` on its VIEW;
// only its opponent reads changed, from "the one other side" to every live
// opponent, and the seat it attacks is the threat policy's answer.
import { chooseOpponent } from '../engine/threat';
import { opponentsOf, zoneKey, seatOfPermanent, isSeatId, labelFor, seatsOf } from '../engine/seats';
import { ownerOf } from '../engine/ownership';
import { giftOf, giftRecipients, isPermanentGiftCard } from '../engine/gift';
import { prototypeOf, prototypeCard } from '../engine/prototype';
import { cleaveCostOf, cleaveCard } from '../engine/cleave';
import { emergeOf, emergeCostOf, bestEmergeSacrifice } from '../engine/emerge';
import { offeringAvailable, bestOfferingSacrifice } from '../engine/offering';
import { aiTransfigureWorth } from '../engine/transfigure';
import { bestAuraSwapCard } from '../engine/auraSwap';
import { prowlCostOf, freerunningCostOf, prowlAvailable, freerunningAvailable } from '../engine/prowl';
import { surgeCostOf, spectacleCostOf, surgeAvailable, spectacleAvailable } from '../engine/surge';
import { sneakCostOf, sneakAvailable, sneakWindowOpen, bestSneakReturn } from '../engine/sneak';
import { teamworkOf, bestTeamworkTaps } from '../engine/teamwork';
import { webSlingingCostOf, webSlingingAvailable, bestWebSlingingReturn } from '../engine/webSlinging';
import { bestBeamMeUpReturn, isBeamMeUpMode } from '../engine/beamMeUp';
import { awakenCostOf, awakenAvailable } from '../engine/awaken';
import { mutateCostOf, mutateAvailable } from '../engine/mutate';
import { mtmteCostOf, mtmteAvailable, convertedFaceOf } from '../engine/convert';
import { attackersAimedAt, attackOptionsFor, defenderOf, cantAttackAlone } from '../engine/attackers';
import { timeTravelCandidates } from '../engine/timeTravel';
// EDHREC cluster 114 — each castable half of a split card is its own candidate.
import { castableFaces, faceForCast } from '../engine/castFaces';
import { castsDisturbed, disturbFaceOf } from '../engine/disturb';
// EDHREC cluster 557 — an optional waterbend's paying branch.
import { castWaterbendPaid } from '../engine/bargain';

// EDHREC cluster 57 — the practice seat's gift promise (engine/gift.js).
// A promise that WIDENS the target (Into the Flood Maw's "instead return
// target nonland permanent") is made only when it unlocks a target the
// printed form cannot reach, and goes to an opponent who does not control
// that target when there is one; a promise that ADDS an effect (Dawn's
// Truce's indestructible) is always made. The recipient is the opponent
// with the least life — the seat the gift helps least.
// EDHREC cluster 139 — what a sweep is worth to this seat: what it takes
// from its opponents against what it takes from this seat (a permanent is one
// card plus its power, modeVeto's measure), with the payoff its casualty
// counts add on this seat's side (a card per draw, a quarter per life, half
// per Treasure or counter). Read with the applier's own planner (wipeTakes),
// never a whole resolution: that cost more than a second a decision on a
// busy board. An untargeted spell's wipe, or a permanent's entry wipe (Bane
// of Progress); null for a card with neither.
export const sweepTakes = (state, card, seat = 'ai') => {
  // EDHREC cluster 557 — and a mass airbend (Avatar's Wrath), a sweep by exile.
  const isSweep = a => (a.effects || []).some(e => (e.kind === 'wipe' && !e.targetPlayer) || e.kind === 'airbendAll');
  const abilities = isPermanentCard(card)
    ? compileAbilities(card).filter(a => a.kind === 'triggered' && /\benters\b/i.test(a.trigger || '') && isSweep(a))
    : compiledSpellEffects(card).filter(isSweep);
  if (!abilities.length) return null;
  // EDHREC cluster 557 — Avatar's Wrath spares the creature it is aimed at: this seat's biggest.
  const spared = () => (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, computeStatics(state))))
    .sort((a, b) => (Number(effectiveStats(state, b).power) || 0) - (Number(effectiveStats(state, a).power) || 0))[0]?.instanceId || null;
  return abilities.map(ability => ({ ability, takes: toMutations(ability, { controller: seat, sourceCard: card, state,
    ...((ability.effects || []).some(e => e.kind === 'airbendAll') ? { targetId: spared() } : {}) })
    .filter(m => m.type === 'DESTROY_ALL' || m.type === 'SACRIFICE_ALL')
    .flatMap(m => wipeTakes(state, m, seat)).filter(t => t.card.instanceId !== card.instanceId) }));
};
export const sweepWorth = (state, card, seat = 'ai') => {
  const planned = sweepTakes(state, card, seat);
  if (!planned) return null;
  const statics = computeStatics(state), opponents = opponentsOf(state, seat);
  let mine = 0, theirs = 0, taken = 0;
  for (const { ability, takes } of planned) {
    taken += takes.length;
    for (const t of takes) {
      const v = 1 + Math.max(0, Number(effectiveStats(state, t.card).power) || 0);
      if (t.side === seat) mine += v; else if (opponents.includes(t.side)) theirs += v;
    }
    for (const e of ability.effects || []) {
      if (!CASUALTY_X_KINDS.has(e.xFrom?.kind)) continue;
      const n = takes.filter(t => casualtyMatches({ typeLine: effectiveTypeLine(t.card, statics), isToken: !!t.card.isToken }, e.xFrom)).length;
      mine -= n * (Number(e.per) || 1) * (e.kind === 'draw' ? 1 : e.kind === 'life' ? 0.25 : 0.5);
    }
  }
  return { mine, theirs, taken };
};
// EDHREC cluster 155 — a survivor wipe's worth to this seat, the same
// measure as a sweep's: a permanent is one card plus its power.
export const survivorWipeWorth = (state, atom, seat = 'ai') => {
  const opponents = opponentsOf(state, seat);
  let mine = 0, theirs = 0;
  for (const { seat: at, doomed } of survivorWipeForecast(state, seat, atom))
    for (const c of doomed) {
      const v = 1 + Math.max(0, Number(effectiveStats(state, c).power) || 0);
      if (at === seat) mine += v; else if (opponents.includes(at)) theirs += v;
    }
  return { mine, theirs };
};
const giftChoiceOf = (card) => ({ ...(card?.castFaceDown ? { faceDown: true } : {}), ...(card?.giftPromised !== undefined ? { giftPromised: card.giftPromised } : {}), ...(card?.dashed ? { dashed: true } : {}), ...(card?.blitzed ? { blitzed: true } : {}), ...(card?.warped ? { warped: true } : {}), ...(card?.pitched ? { pitched: true } : {}), ...(card?.prototyped === true ? { prototyped: true } : {}), ...(card?.emerged ? { emerged: true } : {}), ...(card?.offered ? { offered: true } : {}), ...(card?.prowled ? { prowled: true } : {}), ...(card?.freerun ? { freerunning: true } : {}), ...(card?.surged ? { surged: true } : {}), ...(card?.spectacled ? { spectacled: true } : {}), ...(card?.awakened ? { awakened: true } : {}), ...(card?.mutating ? { mutated: true } : {}), ...(card?.castConverted === true ? { castConverted: true } : {}), ...(card?.cleaved === true ? { cleaved: true } : {}), ...(card?.teamworked ? { teamwork: true } : {}), ...(card?.webSlung ? { webSlinging: true } : {}) });
/** The cast a candidate stands for, as far as its name goes (`playKey`). */
const castOf = (card) => ({ type: 'CAST_SPELL', cardId: card.instanceId, ...giftChoiceOf(card), ...(card.graveyardMode ? { graveyardMode: card.graveyardMode } : {}), ...(card.castFace != null ? { castFace: card.castFace } : {}) });
export const aiGiftPromise = (state, card) => {
  const recipients = giftRecipients(state, 'ai');
  if (!recipients.length) return false;
  // EDHREC cluster 122 — the practice seat never hands an opponent a turn.
  if (giftOf(card)?.kind === 'extraTurn') return false;
  // EDHREC cluster 240 — a permanent's gift: promised when it buys an entry
  // effect with something to aim at (Scrapshooter, Starforged Sword) or spares
  // a drawback (Kitnap's stun counters); never an 8/8 Octopus for an opponent.
  if (isPermanentGiftCard(card)) {
    if (giftOf(card)?.kind === 'octopus') return false;
    const own = compileAbilities(card);
    const aimable = a => { const spec = triggerTargetSpec(a, card); return !spec || zoneTargetCandidates(state, { ...spec, zone: spec.zone || 'battlefield', sourceCard: card }, 'ai').length > 0; };
    const buys = own.some(a => a.interveningIf?.kind === 'giftPromised' && a.keyword !== 'gift' && aimable(a));
    const spares = own.some(a => (a.effects || []).some(e => e.kind === 'giftGate' && e.notPromised));
    return buys || spares ? [...recipients].sort((a, b) => (state[zoneKey(a, 'Life')] || 0) - (state[zoneKey(b, 'Life')] || 0))[0] : false;
  }
  const promised = { ...card, giftPromised: recipients[0] };
  const lowestLife = seats => [...seats].sort((a, b) => (state[zoneKey(a, 'Life')] || 0) - (state[zoneKey(b, 'Life')] || 0))[0];
  const candidatesFor = spec => spec && (!spec.zone || spec.zone === 'battlefield')
    ? zoneTargetCandidates(state, { ...spec, zone: 'battlefield', sourceCard: card }, 'ai').filter(c => c.owner !== 'ai') : [];
  // EDHREC cluster 524 — a promised form that destroys (or exiles) a counted
  // set of targets where the printed one takes one (Wear Down's two
  // artifacts and/or enchantments): promised only when that many opposing
  // targets are there — the second removal is worth the card it hands an
  // opponent — to the poorest opponent controlling neither of the cast's picks
  // (the greatest mana values, as the cast takes them), else the poorest.
  const counted = fixedSpellTargetSpec(promised, state, 'ai');
  if (counted && ['destroy', 'exile'].includes(counted.action) && Number.isSafeInteger(counted.min) && counted.min > 1 && !fixedSpellTargetSpec(card, state, 'ai')) {
    const picks = fixedTargetCandidates(state, promised, 'ai').filter(c => seatOfPermanent(state, c.instanceId) !== 'ai')
      .sort((a, b) => (b.cmc || 0) - (a.cmc || 0)).slice(0, counted.max);
    if (picks.length < counted.min) return false;
    const owners = new Set(picks.map(c => seatOfPermanent(state, c.instanceId)));
    const others = recipients.filter(seat => !owners.has(seat));
    return lowestLife(others.length ? others : recipients);
  }
  const baseSpec = compiledSpellTargetSpec(card), promisedSpec = compiledSpellTargetSpec(promised);
  if (promisedSpec && promisedSpec.hint !== baseSpec?.hint) {
    const base = candidatesFor(baseSpec);
    const wider = candidatesFor(promisedSpec).filter(c => !base.some(b => b.instanceId === c.instanceId));
    if (base.length || !wider.length) return false;
    const owners = new Set(wider.map(c => c.owner));
    const others = recipients.filter(seat => !owners.has(seat));
    return lowestLife(others.length ? others : recipients);
  }
  const count = c => compiledSpellEffects(c).reduce((n, a) => n + (a.effects || []).length, 0);
  // EDHREC cluster 139 — Starfall Invocation: the gift buys back one of this
  // seat's own creature cards the wipe kills; with none on its field, the
  // promise only hands an opponent a card.
  if (compiledSpellEffects(promised).some(a => (a.effects || []).some(e => e.kind === 'returnCasualty')) &&
      !(sweepTakes(state, card, 'ai') || []).some(({ takes }) => takes.some(t => !t.card.isToken && (t.card.owner ?? t.side) === 'ai' &&
        /\bcreature\b/i.test(t.card.typeLine || '')))) return false;
  return count(promised) > count(card) ? lowestLife(recipients) : false;
};
export const withAiGiftPromise = (state, card) => giftOf(card) && card.giftPromised === undefined ? { ...card, giftPromised: aiGiftPromise(state, card) } : card;

// The legacy attack token for the human's chair: every reader of
// `DECLARE_ATTACK.target` accepts it, and the two-seat list is pinned on it.
// Any other seat is named by its id.
const ATTACK_TOKEN = Object.freeze({ player: 'Player' });

/**
 * 0.7.0 P3 — which permanent the practice AI puts an Aura on.
 *
 * Hosts are searched across EVERY battlefield (3C: every live opponent's, not
 * only the one across the table), because that is what "Enchant creature"
 * means and because a Control-Magic-shaped Aura is useless otherwise.
 * `canEnchant` is the engine's own legality answer, already used by the
 * player's path, so the two sides cannot disagree about what is a legal host.
 *
 * The side is chosen from a CLOSED list of detrimental wordings. Anything this
 * list does not recognise goes on the AI's OWN biggest creature, which is the
 * safe direction: the worst case is an Aura spent on a creature that did not
 * need it, where the other default's worst case is handing the player a free
 * buff. An Aura with no legal host anywhere is HELD, never cast.
 *
 * 0.9.2 fix pass — `canTarget` TOO, which is the half this had been missing
 * since 0.7.0 P3 introduced it. `canEnchant` answers exactly one question,
 * "is this a legal HOST for this enchant scope?"; an Aura also TARGETS its
 * host, and the validator's Aura branch asks both (aiValidation.js, the
 * `canEnchant` check and the `canTarget` check one line apart). So a shrouded,
 * cross-seat-hexproof or protected creature was proposed here and refused
 * there, every time — and the refusal costs the seat its WHOLE decision cycle,
 * because one spell is planned per cycle (the `break` below) and the
 * activated-ability rung is gated on nothing having been cast. The Aura stays
 * in hand, so it stays the cheapest affordable candidate and the seat
 * re-proposes it every main phase for the rest of the game.
 *
 * This is the same hole and the same fix as the modal rung's (0.7.15 ZL), the
 * removal responder's (0.7.15 ZL) and the equip rung's (0.6.3 H5) — those
 * three asked `canTarget`; the Aura rung was the one that was missed. It is
 * not a pod-only bug (it reproduces with `player`/`ai` alone), but 3C widening
 * `theirs` from one opponent's field to three is what made a four-seat drive
 * reach it: the practice decks ship Lightning Greaves and Swiftfoot Boots.
 *
 * The candidates carry their SEAT because `canTarget` needs it — hexproof
 * stops an opponent and not the controller — and because both keywords here
 * arrive through the statics layer rather than off the host's printed text,
 * `computeStatics` is read once and shared by every candidate.
 */
// EDHREC cluster 241 — and a control Aura ("You control enchanted creature"):
// it goes on an opponent's best permanent.
const DETRIMENTAL_AURA =
  /gain(?:s)? control|you control enchanted|can't attack|can't block|doesn't untap|loses all abilities|enchanted creature gets -|is a .{0,24}\bland\b/i;

const bestAuraHost = (gameState, aura, affordable = () => true) => {
  const detrimental = DETRIMENTAL_AURA.test(aura.rulesText || '');
  const own = (gameState.aiBattlefield || []).map(card => ({ card, seat: 'ai' }));
  const theirs = opponentsOf(gameState, 'ai').flatMap(s =>
    (gameState[zoneKey(s, 'Battlefield')] || []).map(card => ({ card, seat: s })));
  // EDHREC cluster 142 (review) — an Aura that HELPS its creature (Rancor,
  // Combat Research: "enchanted creature gets +…", "has …") goes only on the
  // seat's own creature, and is held with none: on an opponent's it paid mana
  // to make their creature better. An Aura whose enchant line picks the side
  // (Dead Man's Chest) keeps the old order and its legality filter.
  const helpsHost = !detrimental && /\benchanted creature (?:gets \+|has\b|gains\b)/i.test(aura.rulesText || '');
  // EDHREC cluster 251 — a lock (Pacifism, Claustrophobia) goes only on an
  // opponent's permanent and is held without one; a detrimental Aura that also
  // pumps keeps the old order.
  const order = detrimental ? (/\benchanted creature gets \+/i.test(aura.rulesText || '') ? [theirs, own] : [theirs]) : helpsHost ? [own] : [own, theirs];
  const statics = computeStatics(gameState);
  for (const side of order) {
    const legal = side.filter(({ card, seat }) =>
      !card.phasedOut && canEnchant(aura, card, statics, { state: gameState, auraController: 'ai', hostController: seat }) &&
      canTarget(aura, 'ai', card, seat, statics, 'spell') && affordable(card));
    if (legal.length === 0) continue;
    // Biggest first, whichever direction: the best thing to buff and the best
    // thing to neutralise are the same creature.
    // EDHREC cluster 138 — the creature's power as it stands, and, for an
    // Aura that helps, a creature whose own static counts the Auras on it
    // first (Kor Spiritdancer).
    const power = c => getStats(c, statics.get(c.instanceId)).power;
    const countsAuras = c => side === own && !detrimental && staticClauses(c).some(s => /\bfor each aura\b[^.]*\battached to (?:it|them)\b/i.test(s)) ? 1 : 0;
    return [...legal].sort((a, b) => countsAuras(b.card) - countsAuras(a.card) || power(b.card) - power(a.card))[0].card;
  }
  return null;
};

const DIALOGUE = {
  land: [
    'Another land for my collection.',
    'Building up my resources, nice and steady.',
    'The ground rumbles as my domain expands.'
  ],
  cast: [
    'Let me put this into play.',
    'A new ally joins my side of the table.',
    'Watch closely — this one matters.'
  ],
  attack: [
    'Time to turn my creatures sideways!',
    'My forces charge into battle!',
    'Defend yourself — here they come!'
  ],
  pass: [
    'I will bide my time this phase.',
    'Nothing more from me for now.',
    'Your move, planeswalker.'
  ]
};

const pick = (list, seed) => list[seed % list.length];

// 0.7.14 — the instants `generateDummyResponse` can actually spend, and
// therefore the only ones worth holding out of a main phase.
//
// These two patterns are not a guess at what a good player holds: they are
// LIFTED FROM the response rung below, which spends an instant on a counter
// (`/counter target/`, against a real spell on the stack) or on removal aimed
// at the biggest attacker (`/destroy target|exile target/`). An instant
// matching neither can never be cast in any window, so holding it is not
// patience — it is a dead card.
//
// Defined here rather than inlined at both sites so the two policies cannot
// drift apart. If the response rung learns a third shape, this list is where it
// has to be added, and the comment above it is the reminder.
// EDHREC cluster 277 — the practice seat's targets for an X-count session,
// best first: an opponent's most expensive artifacts and enchantments for a
// destroy or exile; for "five times X damage to each of up to X targets"
// what the damage kills (creatures by toughness, planeswalkers by loyalty),
// then opponents' faces, lowest life first; and Doppelgang's copies, the most
// expensive nonlegendary nonland permanents anywhere; Silkguard's counters,
// the seat's own creatures.
const fixedXPicks = (state, card, spec, x) => {
  const statics = computeStatics(state), seatOf = id => seatOfPermanent(state, id);
  const pool = fixedTargetCandidates(state, card, 'ai'), byCost = (a, b) => (b.cmc || 0) - (a.cmc || 0);
  if (spec.action === 'damage') {
    const dmg = (spec.per || 1) * x;
    const dies = c => { const line = effectiveTypeLine(c, statics);
      return /\bcreature\b/i.test(line) ? effectiveStats(state, c).toughness - (Number(c.damageMarked) || 0) <= dmg
        : /\bplaneswalker\b/i.test(line) ? (normalizeCounters(c).loyalty || 0) <= dmg : false; };
    const kills = pool.filter(c => !c.isPlayerTarget && seatOf(c.instanceId) !== 'ai' && dies(c)).sort(byCost);
    const faces = pool.filter(c => c.isPlayerTarget && c.instanceId !== 'ai').sort((a, b) => (state[zoneKey(a.instanceId, 'Life')] || 0) - (state[zoneKey(b.instanceId, 'Life')] || 0));
    return [...kills, ...faces].map(c => c.instanceId);
  }
  if (spec.action === 'copyTokens') return pool.filter(c => !c.isPlayerTarget && !/\b(?:legendary|land)\b/i.test(effectiveTypeLine(c, statics))).sort(byCost).map(c => c.instanceId);
  // Silkguard's counters: the seat's own creatures, most expensive first.
  if (spec.action === 'counter') return pool.filter(c => !c.isPlayerTarget && seatOf(c.instanceId) === 'ai').sort(byCost).map(c => c.instanceId);
  return pool.filter(c => !c.isPlayerTarget && seatOf(c.instanceId) !== 'ai').sort(byCost).map(c => c.instanceId);
};

const RESPONSE_SPENDABLE = /counter target|destroy target|exile target/;

// Whom damage at any target is dealt to, where the words of the spell alone say
// so: the opponent such damage goes to, else what an opponent controls.
const burnTarget = (state, candidates) => {
  const faces = candidates.filter(c => c.isPlayerTarget && c.instanceId !== 'ai').map(c => c.instanceId);
  const seat = faces.length ? chooseOpponent(state, 'ai', { purpose: 'damage', candidates: faces }) : null;
  return candidates.find(c => c.instanceId === seat) || candidates.find(c => c.owner !== 'ai');
};

// A spell that exiles a permanent of the seat's own and gives it back (Ephemerate,
// Blur, Teferi's Time Twist). It saves a creature from what is about to happen to
// it, and it lets one enter again. A token does not come back (CR 111.7), and a
// commander is not risked.
const ownBlink = card => {
  const spec = compiledSpellTargetSpec(card);
  return !!spec?.ownSideOnly && (!spec.zone || spec.zone === 'battlefield') && compiledSpellEffects(card).some(a => (a.effects || []).some(e => e.kind === 'blinkTarget'));
};
const blinkCandidates = (state, card) => zoneTargetCandidates(state, { ...compiledSpellTargetSpec(card), zone: 'battlefield', sourceCard: card }, 'ai')
  .filter(c => c.owner === 'ai' && !c.isToken && !c.isCommander && !c.faceDown);
const ENTERS_ITSELF = /^when(?:ever)? this (?:creature|artifact|enchantment|permanent|vehicle) enters\b/i;
/** What a permanent of the seat's gives it by entering once more. */
const entryValue = (state, card) => Math.max(0, ...compileAbilities(card)
  .filter(a => a.kind === 'triggered' && a.confidence === 'parsed' && ENTERS_ITSELF.test(a.trigger || '') && !a.interveningIf && aiSingleTargetFor(state, 'ai', a, card) !== null)
  .map(a => abilityValue(a, state, card)));
/** The permanent worth letting enter again, the seat's own combat being over. */
const blinkForValue = (state, card) => (state.activePlayer === 'ai' && normalizeStep(state.currentPhase) === 'main2' || state.pendingResolutionCast) && ownBlink(card)
  ? blinkCandidates(state, card).map(c => ({ c, worth: entryValue(state, c) })).filter(x => x.worth >= 4).sort((a, b) => b.worth - a.worth || (b.c.cmc || 0) - (a.c.cmc || 0))[0]?.c || null : null;
const TAKEN_AWAY = new Set(['exileTarget', 'bounce', 'tuckTarget', 'gainControl', 'destroyOrExileType', 'destroyAndLoseStats']);
/** The creature about to be lost, to combat or to what an opponent aimed at it. */
const blinkToSave = (state, card) => {
  const statics = computeStatics(state);
  const aimedAt = c => (state.stack || []).some(i => i.controller !== 'ai' && !i.countered && [i.targetCardId, ...(i.targetCardIds || [])].includes(c.instanceId) &&
    (i.card?.ability ? i.card.ability.effects || [] : compiledSpellEffects(i.card).flatMap(a => a.effects || [])).some(e => TAKEN_AWAY.has(e.kind)));
  const saved = c => (state.stack || []).some(i => i.controller === 'ai' && !i.countered && i.targetCardId === c.instanceId);
  return blinkCandidates(state, card).filter(c => (doomOf(state, 'ai', c, statics) || aimedAt(c)) && !saved(c)).sort((a, b) => (b.cmc || 0) - (a.cmc || 0))[0] || null;
};
/**
 * Is a copy of this spell on the stack worth a card to the seat? One that does
 * something for its controller, or one that takes a permanent and finds an
 * opponent's to take (engine/resolution.js `aiCopyNewTarget`). Not a counterspell,
 * a sweep, or one that gives every player the same.
 */
const NOT_COPIED = new Set(['counterSpell', 'counterUnlessPay', 'wipe', 'changeTarget', 'copySpell', 'targetedStackCopy', 'unparsed']);
const worthCopying = (state, item) => {
  const { card } = item;
  if (/\bcreature\b/i.test(card.typeLine || '')) return item.controller === 'ai' && spellManaValue(card) >= 3;
  const effects = compiledSpellEffects(card).flatMap(a => a.effects || []);
  if (!effects.length || soleModalClause(card) || effects.some(e => NOT_COPIED.has(e.kind) || e.who === 'each') || spellManaValue(card) < 2) return false;
  if (!item.targetCardId && !(item.targetCardIds || []).length) return abilityValue({ kind: 'spell', costs: [], effects }, state, card) > 0;
  const spec = compiledSpellTargetSpec(card);
  return !!spec && (!spec.zone || spec.zone === 'battlefield') && aimedPolarity(effects) === POLARITY.HARM &&
    zoneTargetCandidates(state, { ...spec, zone: 'battlefield', sourceCard: card }, 'ai').some(c => c.owner !== 'ai');
};
/**
 * Does the seat keep what it can't do without when it pays an alternative cost (CR 118.9)? Never its commander, and never more lands
 * than stay with it, sacrificed or returned: Thwart took its last three. A Borderpost makes the mana of the one land it returns.
 */
const pitchSpares = (state, card) => {
  const { sacrificeIds, returnIds = [], lifeCost = 0 } = validateAdditionalCastPayment({ ...card, pitched: true }, state, 'ai', {});
  if (lifeCost > 0 && lifeCost >= (Number(state.aiLife) || 0)) return false;   // Snuff Out with its last life
  const ids = [...sacrificeIds, ...returnIds], field = state.aiBattlefield || [], paid = field.filter(c => ids.includes(c.instanceId));
  const lands = cards => cards.filter(c => /\bland\b/i.test(c.typeLine || '')).length, given = lands(paid);
  return !paid.some(c => c.isCommander) && (lands(field) >= 2 * given || (given === 1 && /\bartifact\b/i.test(card.typeLine || '')));
};
/** Is an alternative cost worth it on the seat's own turn? It keeps four lands and ten life, and gives up less than the spell is worth. */
const pitchWorthIt = (state, card) => {
  if (!pitchSpares(state, card)) return false;
  const { costs, sacrificeIds, discardIds, pitchIds, lifeCost } = validateAdditionalCastPayment({ ...card, pitched: true }, state, 'ai', {});
  const isLand = c => /\bland\b/i.test(c.typeLine || ''), lands = (state.aiBattlefield || []).filter(isLand).length, value = spellManaValue({ ...card, xValue: 0 });
  const given = costs.some(atom => atom.returnToHand) ? [] : (state.aiBattlefield || []).filter(c => sacrificeIds.includes(c.instanceId));
  if ((given.some(isLand) && lands - given.filter(isLand).length < 4) || (lifeCost && (Number(state.aiLife) || 0) - lifeCost < 10)) return false;
  const gift = costs.reduce((n, atom) => n + (atom.kind === 'othersGainLife' ? atom.amount * opponentsOf(state, 'ai').length : atom.kind === 'seatGainsLife' ? atom.amount : 0), 0);
  return gift <= 3 * value && given.reduce((n, c) => n + (isLand(c) ? 2 : c.isToken ? 1 : spellManaValue({ ...c, xValue: 0 })), 1.5 * (discardIds.length + pitchIds.length)) < Math.max(1, value);
};
/** A spell aimed at a spell that is no counterspell: it returns or exiles an opponent's, or copies one worth copying. */
const stackAnswer = (state, option, top) => {
  const { card } = option;
  if (compiledSpellTargetSpec(card)?.zone !== 'stack' || soleModalClause(card) || /counter target/i.test(card.rulesText || '')) return null;
  const effects = compiledSpellEffects(card).flatMap(a => a.effects || []);
  const copies = effects.some(e => ['copySpell', 'targetedStackCopy'].includes(e.kind));
  const takes = effects.some(e => e.kind === 'bounce') || /\bexile target spell\b/i.test(card.rulesText || '');
  if (!(copies ? worthCopying(state, top) : takes && top.controller !== 'ai' && spellManaValue({ ...top.card, xValue: top.card.xValue || 0 }) >= 3)) return null;
  if (!spellAimCandidates(state, card, 'ai')?.some(c => c.instanceId === top.instanceId)) return null;
  const choices = option.pitched ? { pitched: true } : responseCastChoices(state, card);
  return choices && { thoughtProcess: `${copies ? 'Copying' : 'Answering'} "${top.card.name}" with ${card.name}.`, dialogue: '',
    actions: [{ type: 'CAST_SPELL', cardId: card.instanceId, ...faceOf(card), targetCardId: top.instanceId, ...choices }] };
};
// The X a spell is cast for at this target: where the text holds the target to
// X, the least that allows it, else all the seat can pay (CR 601.2b, 601.2c).
const xForTarget = (state, card, targetId) => {
  const cost = effectiveCost(card, parseManaCost(card.castPermission?.free ? '' : card.manaCost), state, 'ai');
  if (!(cost.x > 0)) return 0;
  const most = largestAffordableX(x => solveManaPayment(cost, state.aiManaPool, state.aiBattlefield || [], x, { battlefield: state.aiBattlefield || [], staticsMap: computeStatics(state),
    commanderIdentity: commanderIdentity(state.aiCommandZone), spell: card, payer: 'ai' }).ok);
  const allows = x => !spellAimProblem(state, { ...card, xValue: x, xChosen: true }, 'ai', targetId);
  if (!/\bX\b/.test(compiledSpellTargetSpec(card)?.hint || '')) return allows(most) ? most : null;
  for (let x = 0; x <= most; x++) if (allows(x)) return x;
  return null;
};

// EDHREC cluster 516 — a spell whose kicked form takes a player's whole
// board of creatures instead of one (Galadriel's Dismissal), and its aim:
// kicked, the opponent who controls the most creatures; unkicked, the
// opposing creature with the greatest power. None at all: null (held).
const kickedBoardSpell = card => compiledSpellEffects(card).some(a => (a.effects || []).some(e => e.kickedPlayerCreatures));
// EDHREC cluster 537 — the kicks a seat tries, dearest first: the one printed
// kicker (`true`), or of "Kicker {A} and/or {B}" both, then each alone.
const kickPlans = card => { const n = kickerCostTexts(card).length; return n === 1 && !getKickerCost(card).x ? [true] : n === 2 ? [[0, 1], [0], [1]] : []; };
const kickedBoardAim = (state, card, kicked) => {
  if (kicked) {
    const creatures = side => (state[zoneKey(side, 'Battlefield')] || []).filter(c => /creature/i.test(c.typeLine || '')).length;
    return zoneTargetCandidates(state, compiledSpellTargetSpec({ ...card, isKicked: true }), 'ai').map(c => c.instanceId)
      .filter(side => side !== 'ai' && creatures(side) > 0).sort((a, b) => creatures(b) - creatures(a))[0] || null;
  }
  return zoneTargetCandidates(state, { ...compiledSpellTargetSpec(card), zone: 'battlefield', sourceCard: card }, 'ai')
    .filter(c => seatOfPermanent(state, c.instanceId) !== 'ai')
    .sort((a, b) => effectiveStats(state, b).power - effectiveStats(state, a).power || (b.cmc || 0) - (a.cmc || 0))[0]?.instanceId || null;
};

// EDHREC cluster 527 — Angel's Grace: spent by the response rung below only
// when this seat would otherwise lose — an opposing spell or ability on top
// that deals or drains at least its life (aimed at it, or at each opponent or
// each player), or, once blocks are declared, unblocked attackers aimed at it
// whose power reaches its life. Commander damage, poison and trample over a
// blocker are not foreseen.
const graceSpell = card => compiledSpellEffects(card).some(a => (a.effects || []).some(e => e.kind === 'gameResultLockThisTurn'));
const graceThreat = (state) => {
  const life = Number(state.aiLife) || 0, top = (state.stack || []).at(-1);
  if (top && isSeatId(top.controller) && top.controller !== 'ai' && !top.countered) {
    const rules = String(top.card?.rulesText || '');
    const aimed = [top.targetCardId, ...(top.targetCardIds || [])].includes('ai') || /\beach (?:opponent|player)\b/i.test(rules);
    const amount = Math.max(0, ...[...rules.matchAll(/\b(?:deals?|loses?) (\d+) (?:damage|life)\b/gi)].map(m => Number(m[1])));
    if (aimed && amount > 0 && amount >= life) return true;
  }
  if (normalizeStep(state.currentPhase) !== 'declareBlockers' || !(state.blocksDeclared || state.blocksDeclaredBy?.ai)) return false;
  const incoming = attackersAimedAt(state, 'ai').filter(c => !(c.blockedBy || []).length)
    .reduce((n, c) => n + Math.max(0, Number(effectiveStats(state, c).power) || 0), 0);
  return incoming > 0 && incoming >= life;
};

const heldForResponse = (card) => {
  const typeLine = (card?.typeLine || '').toLowerCase();
  if (!typeLine.includes('instant')) return false;
  if (graceSpell(card)) return true;
  if (soleModalClause(card)?.modes.some(opponentImpulseChoice)) return false;
  // EDHREC cluster 521 — Commit's spell-or-permanent target answers a spell too.
  const fixed = fixedSpellTargetSpec(card);
  if (fixed?.zone === 'stack' || fixed?.spells) return true;
  const rules = (card?.rulesText || '').toLowerCase();
  // "Exile target card from a graveyard" and "target opponent's graveyard" answer no spell and no attacker.
  return RESPONSE_SPENDABLE.test(rules) && (/counter target/.test(rules) || !['graveyard', 'players'].includes(compiledSpellTargetSpec(card)?.zone));
};

// Effects the practice opponent understands well enough to want. Equip is
// included to attach available Equipment to a legal creature; anything
// it can't read is skipped rather than fired blindly.
// 0.8.5 S19 — Oko's two aimed abilities join the list; both are aimed by policy.
// EDHREC cluster 152 — 'gainControl': a steal (Captivating Vampire, Kellogg)
// aimed by aiSingleTargetFor at an opponent's best creature, held without one.
const WANTED = new Set(['millPlayer','draw', 'counter', 'token', 'life', 'damage', 'pump', 'equip', 'becomeVanillaCreature', 'exchangeControl', 'returnSelfFromGraveyard','unearth','embalm','eternalize','librarySelection','fight','libraryDig','gainControl',
  // EDHREC cluster 216 — a land made a creature with counters.
  'earthbend',
  // EDHREC cluster 218 — encore's attacking copies.
  'encore',
  // EDHREC cluster 249 — explore (a Map token, Seeker of Sunlight).
  'explore',
  // EDHREC cluster 250 — bolster (Echoes of the Kin Tree).
  'bolster',
  // EDHREC cluster 291 — populate (Trostani, Selesnya's Voice).
  'populate',
  // EDHREC cluster 563 — detain (New Prahv Guildmage).
  'detain']);

// EDHREC cluster 136 — what transforming is worth: a creature face that hits
// harder than this one (a land counts as power 0). Never a Saga face, whose
// chapters the engine cannot yet play (Urabrask, Sheoldred).
const otherFaceOf = (source) => canTransform(source)&&transformFace(source,source.transformFaceIndex===1?0:1);
const transformWorth = (source) => {
  const other=otherFaceOf(source);
  if(!other||/\bsaga\b/i.test(other.typeLine||''))return 0;
  const creaturePower=c=>/\bcreature\b/i.test(c?.typeLine||'')?Number(c.power)||0:0;
  return /\bcreature\b/i.test(other.typeLine||'')&&creaturePower(other)>creaturePower(source)?6:0;
};

// EDHREC cluster 137 — the counts an effect is sized by, weighed now: a
// creature that can attack this turn (the pumps are worth it only before an
// attack), and what a shrink sized by a count kills on each side (Mutilate,
// Olivia's Wrath — opposing deaths minus the seat's own).
const attackReady = (state, needsPower = false) => {
  const statics = computeStatics(state);
  return (state?.aiBattlefield || []).some(c => /\bcreature\b/i.test(effectiveTypeLine(c, statics)) && !c.tapped &&
    canDeclareAttacker(c, statics).ok && (!needsPower || effectiveStats(state, c).power >= 1));
};
const attackReadyCard = (state, card) => {
  const statics = computeStatics(state);
  return card.owner === 'ai' && !card.tapped && canDeclareAttacker(card, statics).ok;
};
export const massShrinkWorth = (state, atom, source) => {
  const x = atom.xFrom ? resolveXAmount(atom.xFrom, { state, controller: 'ai', sourceCard: source }) : 1;
  if (!Number.isFinite(x) || x < 1) return 0;
  const drop = atom.toughness === 'X' ? -(atom.toughnessSign ?? 1) * x : -(Number(atom.toughness) || 0);
  if (drop <= 0) return 0;
  const statics = computeStatics(state);
  const neg = String(atom.filter || '').match(/^non-?(.+)$/)?.[1]?.toLowerCase();
  const kills = seat => (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut &&
    /\bcreature\b/i.test(effectiveTypeLine(c, statics)) &&
    !(neg && creatureTypeNames(c, statics).some(t => t.toLowerCase() === neg)) &&
    effectiveStats(state, c).toughness <= drop).length;
  const theirs = atom.audience === 'all' || atom.audience === 'opponents' ? opponentsOf(state, 'ai').reduce((n, seat) => n + kills(seat), 0) : 0;
  const mine = atom.audience === 'opponents' ? 0 : kills('ai');
  return theirs - mine;
};
// EDHREC cluster 137 — a card whose every effect is sized by one live count
// is worth nothing at zero; one that also does something else (The Battle of
// Bywater's wipe, a fixed draw beside a counted one) is weighed as usual.
const countOnlyZero = (effects, state, source) => {
  const live = (effects || []).filter(e => e.kind !== 'unparsed');
  if (!live.length || !live.every(e => e.xFrom && LIVE_COUNT_KINDS.has(e.xFrom.kind) && e.xFrom.kind !== 'drawsThisTurn')) return false;
  const x = resolveXAmount(live[0].xFrom, { state, controller: 'ai', sourceCard: source });
  return x !== null && x < 1;
};
const sizedPumpOf = effects => (effects || []).find(e => e.kind === 'doublePower' ||
  (['pumpX', 'targetPumpGrant', 'massPump'].includes(e.kind) && e.xFrom && LIVE_COUNT_KINDS.has(e.xFrom.kind) || ['pumpX', 'targetPumpGrant'].includes(e.kind) && e.xFrom?.kind === 'targetPower'));
const isShrink = e => e.kind === 'massPump' && ((e.powerSign ?? 1) < 0 || (e.toughnessSign ?? 1) < 0) || e.kind === 'pumpX' && (e.sign ?? 1) < 0;

const betterLikenesses = (state, ability, source) => zoneTargetCandidates(state, graveyardTargetSpec(ability), 'ai')
  .filter(c => (Number(c.cmc) || 0) > (Number(source?.cmc) || 0));
/**
 * A permanent given up, or only tapped, for a land from the library (Polluted
 * Delta, Evolving Wilds, Wayfarer's Bauble, Expedition Map): worth it in the
 * seat's own main phase, while the library has such a land and the life it
 * costs leaves more than five. A creature is worth more than the land.
 */
const SEARCH_COSTS = new Set(['tap', 'mana', 'life', 'removeCounter', 'sacrifice']);
const LIFE_TO_KEEP = 5;
const findsOnlyLands = filter => (filter?.anyOf?.length ? filter.anyOf : [filter]).every(one => one?.types?.length && one.types.every(type => type === 'land'));
const landSearchWorth = (ability, state, source) => {
  const search = ability.effects?.[0], costs = ability.costs || [];
  if (ability.kind !== 'activated' || search?.kind !== 'search' || !findsOnlyLands(search.filter) || !['battlefield', 'hand'].includes(search.destination)) return 0;
  if (!costs.every(c => SEARCH_COSTS.has(c.kind) && (c.kind !== 'sacrifice' || c.self)) || /\bcreature\b/i.test(source?.typeLine || '')) return 0;
  if (!state || state.activePlayer !== 'ai' || !['main1', 'main2'].includes(normalizeStep(state.currentPhase)) || (state.stack || []).length) return 0;
  const life = costs.reduce((n, c) => n + (c.kind === 'life' ? Number(c.amount) || 0 : 0), 0);
  if (life && (Number(state.aiLife) || 0) - life <= LIFE_TO_KEEP) return 0;
  return (state.aiLibrary || []).some(c => matchesSearchFilter(c, search.filter)) ? search.destination === 'battlefield' ? 4 : 3 : 0;
};
/** One that costs the seat no mana, not even what its own land would have made this turn: used before anything is cast. */
const freeLandSearch = (state, putAside) => {
  const statics = computeStatics(state);
  for (const card of state.aiBattlefield || []) {
    if (card.tapped || card.phasedOut || !/\bsearch your library\b/i.test(card.rulesText || '')) continue;
    const ability = activatableAbilities(card, statics).find(a => landSearchWorth(a, state, card) && !a.costs.some(c => c.kind === 'mana') &&
      (!a.effects[0].tapped || !getManaProduction(card, { battlefield: state.aiBattlefield })) && validateCosts(a, card, state, 'ai').ok &&
      !putAside({ type: 'ACTIVATE_ABILITY', cardId: card.instanceId, abilityId: a.id }) && !wastedAbility({ card, ability: a }));
    if (ability) return { card, ability };
  }
  return null;
};

const abilityValue = (ability,state,source) => {
  // EDHREC cluster 529 — a d20 table rolled for what its rows give (engine/rollTable.js).
  { const rolled = state ? rollTableWorth(state, 'ai', source, ability) : null; if (rolled !== null) return rolled; }
  // EDHREC cluster 217 — a waterbend its mana cannot pay alone would tap the
  // seat's creatures: not before its own combat.
  if (state && (ability.costs || []).some(c => c.kind === 'mana' && c.cost?.waterbend) && state.activePlayer === 'ai' &&
    ['upkeep', 'draw', 'main1', 'beginCombat'].includes(normalizeStep(state.currentPhase)) &&
    !solveManaPayment(manaCostOf(ability, state, 'ai'), state.aiManaPool, manaSourcesFor(state.aiBattlefield || [], ability, source), 0,
      { battlefield: state.aiBattlefield || [], abilitySource: source, staticsMap: computeStatics(state), skipImprovise: true }).ok) return 0;
  if(ability.effects?.length===1&&ability.effects[0].kind==='moveCounter')return 3;
  // EDHREC cluster 543 — The Chain Veil: worth its mana in the seat's own
  // main phase, the stack empty, with a planeswalker whose activations for
  // the turn are spent — the one it lets activate again.
  if (ability.effects?.length === 1 && ability.effects[0].kind === 'loyaltyVeil')
    return state && state.activePlayer === 'ai' && ['main1', 'main2'].includes(normalizeStep(state.currentPhase)) && !(state.stack || []).length &&
      planeswalkersOn(state.aiBattlefield).some(c => !c.phasedOut && !canActivateLoyalty(c, state).ok) ? 6 : 0;
  // EDHREC cluster 108 — The Earth Crystal's distribution: counters on the
  // seat's best creature, worth its cost whenever it has one.
  if(ability.effects?.length===1&&ability.effects[0].kind==='distributeCounters')
    return (state?.aiBattlefield||[]).some(c=>!c.phasedOut&&/\bcreature\b/i.test(effectiveTypeLine(c,computeStatics(state))))?4:0;
  // EDHREC cluster 61 — an additional combat phase (Aggravated Assault,
  // Najeela): worth it in the seat's own second main phase, with a creature
  // that attacked this turn still standing to attack again; a combat-time
  // grant wants two or more attackers on the board now. Never on another
  // seat's turn, and never in the first main phase, where a second combat
  // before the first has untapped nothing.
  const combatGrant = (ability.effects || []).find(e => e.kind === 'extraCombat');
  if (combatGrant) {
    if (!state || state.activePlayer !== 'ai') return 0;
    const step = normalizeStep(state.currentPhase);
    const field = state.aiBattlefield || [];
    if (combatGrant.after === 'phase' && COMBAT_STEPS.includes(step)) return field.filter(c => c.attacking).length >= 2 ? 7 : 0;
    const attacked = state.attackedCreatureRefsThisTurn || [];
    return step === 'main2' && field.some(c => !c.phasedOut && attacked.some(r => r.controller === 'ai' && r.cardId === c.instanceId && r.enteredAt === (c.enteredAt ?? null))) ? 8 : 0;
  }
  // EDHREC cluster 137 — an effect sized by a count is worth nothing at a
  // count of zero (Garruk's Wurms with no land, Night of the Sweets'
  // Revenge with no Food) — a count the ability's own draw raises aside. A
  // pump sized by a count or a doubled power is worth it in the seat's own
  // turn before combat, with a creature that can attack; a shrink when it
  // kills more of theirs; a count-sized mill when it mills three or more.
  if (state) {
    const counted = liveCountAtoms(ability).find(e => e.xFrom.kind !== 'drawsThisTurn');
    const x = counted ? resolveXAmount(counted.xFrom, { state, controller: 'ai', sourceCard: source }) : null;
    if (countOnlyZero(ability.effects, state, source)) return 0;
    const pump = sizedPumpOf(ability.effects);
    if (pump && isShrink(pump)) return pump.kind === 'massPump' ? (massShrinkWorth(state, pump, source) >= 1 ? 5 : 0) : 3;
    if (pump) return state.activePlayer === 'ai' && ['main1', 'beginCombat'].includes(normalizeStep(state.currentPhase)) &&
      attackReady(state, pump.kind === 'doublePower') ? 4 : 0;
    if ((ability.effects || []).some(e => e.kind === 'millPlayers' && e.xFrom)) return x !== null && x >= 3 ? 3 : 0;
  }
  // EDHREC cluster 136 — a transform (or an exile-and-return transformed)
  // is worth what the other face is worth; beside it, Venat's exile and
  // Kefka's edict are worth doing on their own. Never into a Saga face. Any
  // other effect beside a transform (Arlinn Kord's Wolf) is weighed as usual.
  const transformAtom=(ability.effects||[]).find(e=>e.kind==='transformSelf'||(e.kind==='exileReturnSelf'&&e.transformed));
  if(transformAtom){
    if(/\bsaga\b/i.test(otherFaceOf(source)?.typeLine||''))return 0;
    const worth=transformWorth(source),rest=(ability.effects||[]).filter(e=>e!==transformAtom);
    if(!rest.length)return worth;
    if(rest.length===1&&rest[0].kind==='exileTarget')return Math.max(worth,4);
    if(keepSacrificeRiderShape(ability))return opponentsOf(state,'ai').some(seat=>sacrificePool(state[zoneKey(seat,'Battlefield')]||[],'permanent').length)?Math.max(worth,6):worth;
  }
  // EDHREC cluster 545 — craft: in the seat's own main phase, when the back
  // face is one the engine plays whole and is worth more than the front
  // because the materials are ones the seat does not miss — cards in its
  // graveyard and tokens, or a permanent that cost less mana than the craft
  // does; never a land, never its commander (engine/craft.js picks them).
  if (ability.keyword === 'craft') {
    if (!state || state.activePlayer !== 'ai' || !['main1', 'main2'].includes(normalizeStep(state.currentPhase)) || (state.stack || []).length) return 0;
    const back = otherFaceOf(source);
    // A line of the face's printed keywords ("Menace, trample, lifelink, hexproof") is the keyword rung's.
    const printed = (back?.keywords || []).map(k => String(k).toLowerCase());
    const keywordLine = raw => { const parts = String(raw || '').toLowerCase().split(/[,;]/).map(p => p.trim()).filter(Boolean); return parts.length > 0 && parts.every(p => printed.some(k => p === k || p.startsWith(`${k} `))); };
    if (!back || compileAbilities(back).some(a => (a.confidence === 'unparsed' || (a.effects || []).some(e => e.kind === 'unparsed')) && !keywordLine(a.raw))) return 0;
    const given = craftGivenUp(state, 'ai', ability.costs.find(c => c.kind === 'craft'), source, computeStatics(state));
    const mana = ability.costs.find(c => c.kind === 'mana')?.cost || {};
    const price = (mana.generic || 0) + Object.values(mana.pips || {}).reduce((n, v) => n + (Number(v) || 0), 0) + (mana.hybrid || []).length + (mana.phyrexian || []).length;
    return given && given.every(c => c.isToken || (!c.isCommander && !/\bland\b/i.test(c.typeLine || '') && (Number(c.cmc) || 0) < price)) ? 6 : 0;
  }
  if(graveyardReturnShape(ability))return zoneTargetCandidates(state,graveyardReturnTargetSpec(ability),'ai').length?6:0;
  // EDHREC cluster 59 — the hand-to-battlefield put: worth its cost for a card
  // that costs more than the activation (a 4-drop or better; a 3-drop only when
  // nothing else beckons). Sneak Attack's sacrifice makes the put a one-turn
  // loan, so it is taken only in the seat's own first main phase, and only for
  // a creature that hits for four or more.
  const put = solePutFromHandShape(ability);
  if (put) {
    const pick = aiPutPick(putCandidates(state, 'ai', put));
    if (!pick) return 0;
    if (put.departure) return state.activePlayer === 'ai' && normalizeStep(state.currentPhase) === 'main1' && getStats(pick).power >= 4 ? 6 : 0;
    return (pick.cmc || 0) >= 4 ? 6 : (pick.cmc || 0) >= 3 ? 3 : 0;
  }
  // EDHREC cluster 60 — the typed graveyard exile: the life riders are value
  // whenever a legal card sits in any graveyard; the Ooze's conditional wants a
  // creature card; a mana rider floats mana the seat's plan does not spend, so
  // the practice seat leaves that ability to the human.
  // EDHREC cluster 533 — Likeness Looter becomes a creature card in its
  // graveyard that costs more than what it is now (so it never trades down,
  // and never pays to become the same card again).
  if (soleBecomeCopyFromGraveyard(ability)?.mvX) return state && betterLikenesses(state, ability, source).length ? 6 : 0;
  const exileShape = graveyardExileRiderShape(ability);
  if (exileShape) {
    const candidates = zoneTargetCandidates(state, graveyardTargetSpec(ability), 'ai');
    if (!candidates.length) return 0;
    if (exileShape.riders.some(r => r.kind === 'mana')) return 0;
    // EDHREC cluster 533 — Lazotep Quarry gives up a land for its token: only
    // while four other lands stay behind (pickAbility finds the card it can pay for).
    if (exileShape.exile.mvX) return (state.aiBattlefield || []).filter(c => !c.phasedOut && /\bland\b/i.test(c.typeLine || '')).length >= 5 ? 4 : 0;
    const wanted = exileShape.riders.find(r => r.kind === 'conditional')?.condition?.type;
    if (wanted) return candidates.some(c => new RegExp(`\\b${wanted}\\b`, 'i').test(c.typeLine || '')) ? 3 : 0;
    return 4;
  }
  // EDHREC — Isochron Scepter: worth activating only with a card imprinted.
  if(ability.effects?.length===1&&ability.effects[0].kind==='imprintCopyCast')return imprintedCards(state,source).length?4:0;
  if(ability.effects?.length===1&&ability.effects[0].kind==='rollArchiveReturn')return state&&archivedCards(state,archiveKey(source)).some(c=>c.owner==='ai')?4:0;
  if(ability.effects?.length===1&&ability.effects[0].kind==='artifactReturnEmblem')return 15;
  if(ability.effects?.length===1&&ability.effects[0].kind==='sacrificeReanimate')return 8;
  if(ability.effects?.length===1&&ability.effects[0].kind==='rummageUpTo')return 5;
  if(ability.effects?.length===1 && ['rollTokensPass','playerSequence','revealEntrySelfDamage'].includes(ability.effects[0].kind))return 3;
  if(ability.effects?.length===1 && ability.effects[0].kind==='damagedPlayerWipe')return 5;
  if (ability.effects?.length===1 && ability.effects[0].kind==='targetGrant' && ability.effects[0].targetMin===0) return 2;
  if(ability.effects?.length===1&&['massCharacteristics','targetAnimation'].includes(ability.effects[0].kind))return state?.activePlayer==='ai'&&['main1','beginCombat'].includes(normalizeStep(state.currentPhase))?4:0;
  if(ability.effects?.length===1&&ability.effects[0].kind==='attackRequirement')return state?.activePlayer!=='ai'&&['main1','beginCombat'].includes(normalizeStep(state?.currentPhase))?1:0;
  if (ability.keyword === 'equip') return 3;
  if (ability.keyword === 'fortify') return source?.attachedTo ? 0 : 3;
  if (ability.keyword === 'auraSwap') return bestAuraSwapCard(state, source, 'ai') ? 3 : 0;
  if (ability.keyword === 'transfigure') return aiTransfigureWorth(state, source, 'ai') ? 3 : 0;
  // EDHREC cluster 219 — reconfigure: attach a creature Equipment to another
  // creature before combat when it is not attached; the practice seat never
  // unattaches.
  if (ability.keyword === 'reconfigure') return ability.effects?.[0]?.kind === 'reconfigure' && !source?.attachedTo && state?.activePlayer === 'ai' &&
    normalizeStep(state.currentPhase) === 'main1' && (state.aiBattlefield || []).some(c => c.instanceId !== source?.instanceId && !c.phasedOut &&
      /\bcreature\b/i.test(effectiveTypeLine(c, computeStatics(state)))) ? 3 : 0;
  // EDHREC cluster 119 — Station: in the seat's own second main phase (the
  // creature it taps has had its combat), while a threshold is still ahead;
  // autoCostChoices taps the biggest creature.
  if (ability.keyword === 'station') {
    if (!state || state.activePlayer !== 'ai' || normalizeStep(state.currentPhase) !== 'main2') return 0;
    return chargeCountersOf(source) < (stationThresholds(source).at(-1) || 0) ? 3 : 0;
  }
  // 0.7.0 P7 — crew. Modest: worth doing when nothing better is available, and
  // gated separately in pickAbility on whether it actually gains any power.
  if (ability.keyword === 'crew') return 2;
  // EDHREC cluster 236 — saddle: gated in pickAbility on a Mount about to attack.
  if (ability.keyword === 'saddle') return 3;
  const kinds = (ability.effects || []).map(e => e.kind);
  // EDHREC cluster 134 — two digs the practice seat leaves alone: one sized by
  // the creatures its cost taps (Belisarius Cawl would tap the whole team), and
  // a reveal-until whose misses go to the graveyard (Hermit Druid would mill a
  // deck light on its target away).
  // EDHREC cluster 549 — an opponent's misses going to their own graveyard (Tasha's −6) are no loss.
  if ((ability.effects || []).some(e => e.kind === 'libraryDig' && (e.xFrom?.kind === 'costPaid.tapped' || (e.until && e.rest?.to === 'graveyard' && !e.from)))) return 0;
  // …and a dig whose X is a board count read now (Fomori Vault's artifacts):
  // nothing to look at is not worth its tap, and one card not worth a discard
  // or a sacrifice.
  {
    const counted = (ability.effects || []).find(e => e.kind === 'libraryDig' && e.amount === 'X' && e.xFrom && !['activationX', 'costPaid.tapped', 'costX', 'spellX'].includes(e.xFrom.kind));
    if (counted) {
      const x = resolveXAmount(counted.xFrom, { state, controller: 'ai', sourceCard: source });
      const pays = (ability.costs || []).some(c => c.kind === 'sacrifice' || c.kind === 'discard');
      if (!Number.isFinite(x) || x < 1 || (x <= 1 && pays)) return 0;
    }
  }
  // EDHREC cluster 140 — a payoff sized by what its sacrifice cost takes
  // (Syr Ginger's life, Jarad's drain, Greater Good's cards), weighed with
  // the creature autoCostChoices would give up: nothing at a size of 0 or
  // for the commander; a drain only when it finishes an opponent, or paid
  // with a token; life only when the seat is at 10 or less; cards only past
  // the discards that follow.
  if (state && ability.kind !== 'loyalty' && sizedStat(ability.effects)) {
    const sacrifice = (ability.costs || []).find(c => c.kind === 'sacrifice');
    if (sacrifice) {
      const index = costNeeds(ability, source).findIndex(n => n.atom.kind === 'sacrifice');
      const id = sacrifice.self ? source?.instanceId : autoCostChoices(state, ability, source, 'ai')[index]?.[0];
      const given = sacrifice.self ? source : (state.aiBattlefield || []).find(c => c.instanceId === id);
      const x = given ? sacrificedSize(ability.effects, state, given) : 0;
      if (!(x > 0)) return 0;
      const effects = ability.effects || [];
      const drain = effects.find(e => e.kind === 'life' && e.sign < 0);
      if (drain) return opponentsOf(state, 'ai').some(seat => (Number(state[zoneKey(seat, 'Life')]) || 0) <= x) ? 6
        : given.isToken && !given.isCommander && x >= 2 ? 2 : 0;
      if (given.isCommander) return 0;
      if (effects.some(e => e.kind === 'life' && e.sign > 0)) return (Number(state.aiLife) || 0) <= 10 ? 3 : 0;
      const discards = effects.filter(e => e.kind === 'discard').reduce((n, e) => n + (Number(e.amount) || 0), 0);
      if (effects.some(e => e.kind === 'draw')) return x > discards ? 4 : 0;
    }
  }
  // EDHREC cluster 155 — an edict at the opponents (Liliana of the Veil's −2,
  // Professor Onyx's −3) is worth it when one of them has something to give
  // up; a survivor wipe (Liliana's −9, The Eternal Wanderer's −4, Mount Doom)
  // when the opponents lose more than this seat.
  if (state && kinds.length === 1 && kinds[0] === 'keepSacrifice' && ['loyalty', 'activated'].includes(ability.kind)) {
    const e = ability.effects[0];
    if (!e.targetPlayer && !/^each opponent\b/i.test(String(e.raw || '').trim())) return 0;
    const statics = computeStatics(state);
    return opponentsOf(state, 'ai').some(seat => sacrificePool(state[zoneKey(seat, 'Battlefield')] || [], e.filter || 'creature',
      { nontoken: !!e.nontoken, staticsMap: statics, greatest: e.greatest, state }).length > 0) ? 6 : 0;
  }
  if (state && survivorWipeShape(ability)) {
    const { mine, theirs } = survivorWipeWorth(state, ability.effects[0], 'ai');
    return theirs > mine ? 6 : 0;
  }
  // Loyalty abilities are free value once per turn; a plus ability that also
  // grows the walker is the best thing a planeswalker can be doing (R5).
  // EDHREC cluster 229 — an X sweep (Ugin, Chandra, Flamecaller) is worth
  // what aiLoyaltyX finds for it; it holds the ability when that is nothing.
  if (ability.kind === 'loyalty' && loyaltyXAtom(ability) && kinds.some(k => ['wipe', 'massDamage', 'tapTarget'].includes(k))) return 6;
  // EDHREC cluster 234 — an emblem is the walker's lasting reward: taken as
  // soon as the loyalty allows (validateCosts), over any plus ability.
  // EDHREC cluster 543 — and the ultimates a rung resolves whole: Liliana of
  // the Veil's piles, Teferi, Temporal Pilgrim's return and shuffle (aimed by
  // aiSingleTargetFor, or held), Tevesh Szat's commanders, Dihada's taking.
  // EDHREC cluster 549 — a trigger that lasts only until the walker's next
  // turn (Tasha's +1, Jace, Reality Sculptor's −3) is no lasting reward: a
  // plus ability's worth, a minus one's held below it.
  if (ability.kind === 'loyalty' && kinds.length > 0 && (ability.effects || []).every(e => e.kind === 'quotedEmblem' && e.untilNextTurn))
    return (ability.costs[0]?.amount ?? 0) >= 0 ? 7 : 5;
  if (ability.kind === 'loyalty' && kinds.some(k => k === 'quotedEmblem' || k === 'anthemEmblem')) return 8;
  // EDHREC cluster 549 — Tasha's −2: worth it while an opponent has a creature card to give.
  if (ability.kind === 'loyalty' && kinds.length === 1 && kinds[0] === 'graveyardGift')
    return state && opponentsOf(state, 'ai').some(o => (state[`${o}Graveyard`] || []).some(c => /\bcreature\b/i.test(c.typeLine || ''))) ? 7 : 0;
  if (ability.kind === 'loyalty' && kinds.length === 1 && ['permanentPiles', 'returnShuffle', 'takeAllCommanders'].includes(kinds[0])) return 8;
  if (ability.kind === 'loyalty' && kinds.some(k => WANTED.has(k))) {
    return (ability.costs[0]?.amount ?? 0) >= 0 ? 7 : 6;
  }
  // EDHREC cluster 542 — the loyalty abilities Ichormoon Gauntlet grants: the
  // extra turn as soon as the loyalty floor allows it, and the free
  // proliferate — a counter on each of the seat's planeswalkers at least —
  // when the walker's own abilities offer nothing above.
  if (ability.kind === 'loyalty' && ability.activationGrant?.kind === 'classLoyalty') {
    if (kinds.includes('extraTurn')) return 8;
    if (kinds.includes('proliferate')) return 5;
  }
  // EDHREC cluster 533 — Yenna, Redtooth Regent taps for her copy: after the
  // seat's own combat (pickAbility aims it at its best enchantment, or holds it).
  if ((ability.effects || []).some(e => e.kind === 'tokenCopyOfTarget' && e.uniqueName))
    return state?.activePlayer === 'ai' && normalizeStep(state.currentPhase) === 'main2' ? 5 : 0;
  // EDHREC cluster 533 — Saheeli's −2 lasts the turn: before the seat's own
  // combat, for an artifact that can attack as the creature it becomes
  // (aiSequencedTargets names the pair, or holds it).
  if (kinds.length === 1 && kinds[0] === 'targetBecomesCopy')
    return state?.activePlayer === 'ai' && normalizeStep(state.currentPhase) === 'main1' ? 6 : 0;
  // EDHREC cluster 152 — Homeward Path: worth its tap when the seat gets back
  // more of its own creatures than it hands back to their owners.
  if (state && kinds.length === 1 && kinds[0] === 'homeward') {
    const statics = computeStatics(state);
    let back = 0, lost = 0;
    for (const at of seatsOf(state)) for (const c of state[zoneKey(at, 'Battlefield')] || []) {
      if (c.phasedOut || !/\bcreature\b/i.test(effectiveTypeLine(c, statics))) continue;
      const owner = ownerOf(c, at), worth = 1 + (Number(c.cmc) || 0);
      if (owner === 'ai' && at !== 'ai') back += worth;
      if (at === 'ai' && owner !== 'ai') lost += worth;
    }
    return back > lost ? 6 : 0;
  }
  // EDHREC cluster 218 — encore's copies attack this turn: only before combat.
  if (kinds.includes('encore')) return state?.activePlayer === 'ai' && normalizeStep(state.currentPhase) === 'main1' && opponentsOf(state, 'ai').length ? 6 : 0;
  // EDHREC cluster 215 — monstrosity does nothing once the creature is monstrous.
  if (kinds.includes('monstrosity')) return source?.monstrous ? 0 : 4;
  // EDHREC cluster 239 — a hideaway land's payoff (Mosswort Bridge, Windbrisk
  // Heights, …): worth it in the seat's own main phase with an empty stack,
  // once the condition holds and the land still has a card hidden away.
  if (kinds.length === 1 && kinds[0] === 'playHideaway') {
    const hide = ability.effects[0];
    if (!state || state.activePlayer !== 'ai' || !['main1', 'main2'].includes(normalizeStep(state.currentPhase)) || (state.stack || []).length) return 0;
    if (!hiddenCardsOf(state, source?.instanceId).length) return 0;
    return !hide.condition || evaluateCondition(state, hide.condition, 'ai', source) ? 7 : 0;
  }
  // EDHREC cluster 251 — "Exile enchanted creature" (Cooped Up): worth it on
  // an opponent's creature, never on the seat's own.
  if (kinds.includes('exileHost')) {
    const hostId = source?.attachedTo;
    const hostSeat = hostId && state ? seatsOf(state).find(s => (state[zoneKey(s, 'Battlefield')] || []).some(c => c.instanceId === hostId)) : null;
    return hostSeat && hostSeat !== 'ai' ? 6 : 0;
  }
  // EDHREC cluster 532 — "Each opponent discards a card" on a permanent that
  // stashes what they discard for its controller to play (Tinybones, Bauble
  // Burglar): worth it while an opponent holds a card.
  if (kinds.length === 1 && kinds[0] === 'discard' && ability.effects[0].who === 'opponent' && ability.effects[0].scope === 'each' && source &&
      compileAbilities(source).some(a => (a.effects || []).some(e => e.kind === 'exileSubjectFromGraveyard' && e.stashPlay)))
    return state && opponentsOf(state, 'ai').some(seat => (state[zoneKey(seat, 'Hand')] || []).length > 0) ? 4 : 0;
  // EDHREC cluster 535 — the holds "for as long as this artifact remains
  // tapped": a tap that keeps its target down (Amber Prison, Sand Squid) is a
  // lasting lock, aimed by aiSingleTargetFor at an opponent's best permanent;
  // a hold with a minus in it (Ashnod's Battle Gear's +2/-2) is left alone.
  if (kinds[0] === 'tapTarget' && kinds[1] === 'holdUntapRider') return 4;
  if ((ability.effects || []).some(e => e.kind === 'pump' && e.whileSourceTapped && ((e.power ?? 0) < 0 || (e.toughness ?? 0) < 0))) return 0;
  // EDHREC cluster 543 — Tamiyo, Field Researcher's +1: a plus that draws when
  // a watched creature connects (aiSingleTargetFor names them, or holds it).
  if (ability.kind === 'loyalty' && kinds.length === 1 && ability.effects[0].kind === 'fixedTargets' && ability.effects[0].action === 'combatDrawWatch') return 7;
  // EDHREC cluster 546 — the flip cards' own abilities (CR 710): Sasaya
  // reveals its hand only once the seven lands are in it, Budoka Gardener puts
  // a land while it holds one, and Nezumi Shortfang makes an opponent with a
  // card discard. A flip behind a draw or a token is weighed as that effect.
  { const flip = (ability.effects || []).find(e => e.kind === 'conditional' && (e.then || []).length === 1 && e.then[0].kind === 'flipSelf');
    if (flip && state) {
      if (kinds.length === 1) return evaluateCondition(state, flip.condition, 'ai', source) ? 6 : 0;
      if (kinds[0] === 'putLandFromHand') return (state.aiHand || []).some(c => /\bland\b/i.test(c.typeLine || '')) ? 4 : 0;
      if (kinds[0] === 'discard') return opponentsOf(state, 'ai').some(seat => (state[zoneKey(seat, 'Hand')] || []).length > 0) ? 3 : 0;
    } }
  // EDHREC cluster 563 — time travel is worth activating only while the seat has
  // a suspended card in exile or a permanent with a time counter on it.
  if (kinds.includes('timeTravel')) return state && timeTravelCandidates(state, 'ai').length > 0 ? 4 : 0;
  { const land = landSearchWorth(ability, state, source); if (land) return land; }
  if (!kinds.some(k => WANTED.has(k))) return 0;
  // Prefer cheap, repeatable value; deprioritise anything that costs cards.
  const cost = (ability.costs || []);
  if (cost.some(c => c.kind === 'sacrifice' || c.kind === 'discard')) return 1;
  return kinds.includes('draw') ? 5 : 4;
};

// 0.101 — with no AI to ask, a spell or ability the engine cannot read does
// nothing at all: the seat keeps the card and the mana for something else. A
// model at the table can still work the effect out, so nothing changes there.
// The reason is never written into its thoughts: an unread card in hand is
// still a card in hand.
const wastedSpell = card => isPracticeTable() && isUnreadSpell(card);
const wastedAbility = ({ card, ability }) => isPracticeTable() && isUnreadAbility(card, ability);

/**
 * EDHREC — the best Channel land in hand the practice opponent can pay for
 * and aim right now, or null. Aimed printings need an opposing target the
 * seat model would pick; unaimed ones (Sokenzan, Takenuma) go only in the
 * first main phase. Nothing is channeled while the land could still be
 * played this turn and no other land is in hand.
 */
const pickChannel = (gameState, putAside) => {
  const hand = gameState.aiHand || [];
  const landPlayable = (gameState.landsPlayedThisTurn || 0) < 1 && normalizeStep(gameState.currentPhase) === 'main1';
  const otherLands = hand.filter(c => /\bland\b/i.test(c.typeLine || '')).length;
  const options = [];
  hand.forEach(card => {
    handActivatableAbilities(card).forEach(ability => {
      if(ability.kind==='activated'&&ability.keyword==='transmute'){
        if(gameState.activePlayer==='ai'&&normalizeStep(gameState.currentPhase)==='main1'&&!gameState.stack?.length&&
          validateCosts(ability,card,gameState,'ai',{manaSolvable:true}).ok&&
          solveManaPayment(manaCostOf(ability,gameState,'ai'),gameState.aiManaPool,gameState.aiBattlefield||[],0,
            {battlefield:gameState.aiBattlefield||[],staticsMap:computeStatics(gameState),commanderIdentity:commanderIdentity(gameState.aiCommandZone)}).ok&&
          (gameState.aiLibrary||[]).some(c=>matchesSearchFilter(c,ability.effects[0].filter)))options.push({card,ability,aim:{},value:1});
        return;
      }
      if (ability.kind !== 'activated' || ability.keyword !== 'channel') return;
      if (landPlayable && otherLands <= 1) return;
      if (!validateCosts(ability, card, gameState, 'ai', { manaSolvable: true }).ok) return;
      // Shigeki: as many cards as its mana pays for, two at the least.
      if (graveyardXShape(ability)) {
        const battlefield = gameState.aiBattlefield || [];
        const x = Math.min(graveyardXPicks(gameState, ability, 'ai', Infinity).length, largestAffordableX(n => solveManaPayment(manaCostOf(ability, gameState, 'ai'), gameState.aiManaPool,
          manaSourcesFor(battlefield, ability, card), n, { battlefield, staticsMap: computeStatics(gameState), commanderIdentity: commanderIdentity(gameState.aiCommandZone) }).ok));
        if (x > 1) options.push({ card, ability, aim: { xValue: x, targetCardIds: graveyardXPicks(gameState, ability, 'ai', x) }, value: 3 });
        return;
      }
      const spec = triggerTargetSpec(ability);
      if (spec) {
        const aim = aiSingleTargetFor(gameState, 'ai', ability, card);
        if (!aim || !aim.targetCardId) return;
        options.push({ card, ability, aim, value: 3 });
        return;
      }
      if (normalizeStep(gameState.currentPhase) !== 'main1') return;
      options.push({ card, ability, aim: {}, value: 2 });
    });
  });
  return options.sort((a, b) => b.value - a.value).find(option => !putAside({ type: 'CYCLE_CARD', cardId: option.card.instanceId, abilityId: option.ability.id }) && !wastedAbility(option)) || null;
};

/**
 * Best activated ability the practice opponent can legally pay for right now.
 * Returns { card, ability } or null.
 */
// EDHREC cluster 143 (review) — a creature that could still attack this turn
// keeps its {T} for combat: a ping from it waits for main 2. A granted
// Thornbite Staff ping had tapped a 3-power attacker in main 1.
const pingsBeforeCombat = (state, card, ability) => {
  if (state.activePlayer !== 'ai' || normalizeStep(state.currentPhase) !== 'main1') return false;
  if (!(ability.costs || []).some(c => c.kind === 'tap')) return false;
  if (!(ability.effects || []).length || !ability.effects.every(e => e.kind === 'damage')) return false;
  const statics = computeStatics(state);
  return canDeclareAttacker(card, statics).ok && effectiveStats(state, card).power >= 1 &&
    attackOptionsFor(state, 'ai', card, statics).length > 0;
};

const pickAbility = (gameState, battlefield, availableSources, putAside) => {
  const options = [];
  const sources = [...battlefield.map(card => ({ card, abilities: activatableAbilities(card, computeStatics(gameState)) })),
    ...(gameState.aiGraveyard || []).map(card => ({ card, abilities: graveyardActivatableAbilities(card).filter(a => a.kind !== 'mana') }))];
  sources.forEach(({ card, abilities }) => {
    abilities.forEach(ability => {
      const value = abilityValue(ability,gameState,card);
      if (value === 0) return;
      if (ability.kind === 'loyalty' && !canActivateLoyalty(card, gameState).ok) return;
      if (pingsBeforeCombat(gameState, card, ability)) return;
      // 0.8.5 S19 — the loyalty floor. A minus ability that would leave the
      // walker at 0 loyalty sends it to the graveyard (CR 704.5i), and this
      // opponent keeps its walkers: the plus it can tick every turn from now
      // on is worth more than any one-shot the values above can weigh, so a
      // minus is only ever paid from loyalty that survives it. Paying exactly
      // what the walker has is legal (the cost check below allows it); this is
      // policy, not legality. EDHREC cluster 234 — an emblem outlives the
      // walker, so an ultimate may spend it.
      if (ability.kind === 'loyalty' && loyaltyOf(card) + (ability.costs[0]?.amount ?? 0) <= 0 && !['artifactReturnEmblem','sacrificeReanimate','quotedEmblem','anthemEmblem'].includes(ability.effects?.[0]?.kind)) return;
      if(ability.effects?.[0]?.kind==='sacrificeReanimate'&&!battlefield.some(c=>!c.phasedOut&&new RegExp(`\\b${ability.effects[0].cardType}\\b`,'i').test(effectiveTypeLine(c,computeStatics(gameState)))))return;
      const check = validateCosts(ability, card, gameState, 'ai', { manaSolvable: true });
      if (!check.ok) return;
      // 0.7.0 P7 — crewing TAPS creatures that could have attacked instead, so
      // it is only worth doing when the Vehicle hits for more than the
      // creatures it costs to animate. Without this the practice AI would tap
      // its whole board to animate a 2/2 Vehicle — legal, and the kind of play
      // that makes an opponent look broken. Asked of `autoCostChoices`, so the
      // creatures it weighs are exactly the ones it would tap.
      if (ability.keyword === 'crew') {
        if (normalizeStep(gameState.currentPhase) !== 'main1') return;
        const picks = autoCostChoices(gameState, ability, card, 'ai');
        const wouldTap = (picks[0] || [])
          .map(id => battlefield.find(c => c.instanceId === id)).filter(Boolean);
        if (wouldTap.length === 0) return;
        const given = wouldTap.reduce((n, c) => n + getStats(c).power, 0);
        if (getStats(card).power <= given) return;
      }
      // EDHREC cluster 236 — saddle, in the seat's own first main phase: a
      // Mount that can attack this turn, is not saddled yet, and has an
      // attack trigger that wants it saddled. autoCostChoices taps the
      // creatures that cannot attack this turn first.
      if (ability.keyword === 'saddle') {
        if (normalizeStep(gameState.currentPhase) !== 'main1' || gameState.activePlayer !== 'ai') return;
        if (!attackReadyCard(gameState, card) || isSaddled(gameState, card)) return;
        if (!compileAbilities(card).some(a => a.whileSaddled && a.confidence !== 'unparsed')) return;
        if (!(autoCostChoices(gameState, ability, card, 'ai')[0] || []).length) return;
      }
      // EDHREC cluster 136 — a transform paid for with several creatures
      // (Westvale Abbey's five): only in the seat's own first main phase, and
      // only when what it gives up hits for less than the face it becomes
      // (five 1/1 Clerics for a 9/7 Ormendahl, not five Bears). Asked of
      // `autoCostChoices` like crew; its picks are keyed by cost.
      if ((ability.effects || []).some(e => e.kind === 'transformSelf') &&
          (ability.costs || []).some(c => c.kind === 'sacrifice' && (Number(c.count ?? c.amount) || 0) >= 2)) {
        if (normalizeStep(gameState.currentPhase) !== 'main1') return;
        const given = Object.values(autoCostChoices(gameState, ability, card, 'ai')).flat()
          .map(id => battlefield.find(c => c.instanceId === id)).filter(Boolean);
        if (!given.length || given.reduce((n, c) => n + getStats(c).power, 0) >= (Number(otherFaceOf(card)?.power) || 0)) return;
      }
      const cost = manaCostOf(ability, gameState, 'ai');
      let xValue=0;
      if(ability.effects?.some(e=>(e.kind==='token'||e.kind==='massCharacteristics'||e.kind==='libraryDig')&&e.xFrom?.kind==='activationX')){
        xValue=largestAffordableX(x=>solveManaPayment(cost,gameState.aiManaPool,
          manaSourcesFor(availableSources,ability,card),x,{battlefield,abilitySource:card,staticsMap:computeStatics(gameState),...activationLifePaymentContext(gameState,'ai',ability)}).ok);
        if(!xValue)return;
      }
      if(ability.effects?.[0]?.kind==='massCharacteristics'&&!battlefield.some(c=>!c.phasedOut&&/\bcreature\b/i.test(effectiveTypeLine(c,computeStatics(gameState)))&&xValue>effectiveStats(gameState,c).power))return;
      if(ability.effects?.[0]?.kind==='damagedPlayerWipe'){
        const candidates=damagedPlayerWipeTargets(gameState,card,null);
        const values=[...new Set(candidates.map(c=>Math.max(0,Number(c.cmc)||0)))].map(x=>({x,score:candidates.filter(c=>(Number(c.cmc)||0)===x)
          .reduce((n,c)=>n+(seatOfPermanent(gameState,c.instanceId)==='ai'?-1:1)*(1+(Number(c.cmc)||0)),0)}))
          .filter(({x,score})=>score>0&&solveManaPayment(cost,gameState.aiManaPool,manaSourcesFor(availableSources,ability,card),x,{battlefield,abilitySource:card,staticsMap:computeStatics(gameState),...activationLifePaymentContext(gameState,'ai',ability)}).ok)
          .sort((a,b)=>b.score-a.score);
        if(!values.length)return;
        xValue=values[0].x;
      }
      // EDHREC cluster 533 — an {X} that is its graveyard target's mana value
      // (Lazotep Quarry, Likeness Looter): the costliest creature card the
      // seat can pay for.
      let boundAim = null;
      if (cost?.x && xBoundToGraveyardTarget(ability)) {
        const payable = x => solveManaPayment(cost, gameState.aiManaPool, manaSourcesFor(availableSources, ability, card), x,
          { battlefield, abilitySource: card, commanderIdentity: commanderIdentity(gameState.aiCommandZone), staticsMap: computeStatics(gameState) }).ok;
        const pool = soleBecomeCopyFromGraveyard(ability) ? betterLikenesses(gameState, ability, card) : zoneTargetCandidates(gameState, graveyardTargetSpec(ability), 'ai');
        const pick = [...pool].sort((a, b) => (b.cmc || 0) - (a.cmc || 0)).find(c => payable(Math.max(0, Number(c.cmc) || 0)));
        if (!pick) return;
        xValue = Math.max(0, Number(pick.cmc) || 0);
        boundAim = { targetCardId: pick.instanceId };
      }
      // For X = 0 an ability that does everything X times does nothing, and
      // one that costs only {X} could then be activated without an end.
      if (cost?.x && !xValue && ability.effects?.length && ability.effects.every(e => e.amount === 'X')) return;
      if (cost) {
        const payment = solveManaPayment(cost, gameState.aiManaPool,
          manaSourcesFor(availableSources, ability, card), xValue, {
            battlefield,
            abilitySource: card,
            ...activationLifePaymentContext(gameState,'ai',ability),
            commanderIdentity: commanderIdentity(gameState.aiCommandZone),
            staticsMap: computeStatics(gameState)
          });
        if (!payment.ok) return;
      }
      // 0.8.5 S19 — an ability aimed by policy carries its targets from
      // here; a policy that finds nothing worth aiming at HOLDS the ability
      // rather than proposing an activation the validator refuses.
      const policy = aiPolicyTargetsFor(gameState, 'ai', ability, card);
      if (policy === null) return;
      // An aimed ability the policy found a WORTHWHILE target for (the policy
      // returns none otherwise) outranks a bare plus: elkifying their Titan
      // or trading a Food for their best creature beats making a Food.
      const aimed = Object.keys(policy).length > 0 ? 2 : 0;
      // 0.9.2 fix pass — AND EVERY OTHER TARGETED ABILITY IS AIMED TOO, or
      // held. `{}` from the policy above means "no opinion, keep your own
      // answer", and this rung had none: it emitted ACTIVATE_ABILITY with no
      // target for any ability carrying a single target spec, which
      // `aiValidation` must refuse (CR 601.2c) — the practice actor proposing
      // what the validator is guaranteed to reject, the same class the Aura
      // branch closed for casts. `aiSingleTargetFor` answers `{}` for an
      // ability that targets nothing (emitted bare, as before) and NULL when
      // it targets something with nothing legal to aim at, which HOLDS it.
      // The ranking bonus stays the NAMED policies' alone — legality is not
      // worth, so an ability aimed here ranks exactly where it always did and
      // no pick order moves.
      let aim = boundAim || (aimed ? policy : aiSingleTargetFor(gameState, 'ai', ability, card));
      if (aim === null) return;
      // EDHREC cluster 137 — a pump sized by a count, or a doubled power,
      // goes on a creature that can attack this turn, the biggest first
      // (Basilisk Gate, The Skullspore Nexus); none, and it is kept.
      const sizedPump = sizedPumpOf(ability.effects);
      if (sizedPump && !isShrink(sizedPump) && aim.targetCardId) {
        const spec = triggerTargetSpec(ability, card), statics = computeStatics(gameState);
        const ready = battlefield.filter(c => attackReadyCard(gameState, c) && /\bcreature\b/i.test(effectiveTypeLine(c, statics)) &&
          (!spec || spec.legal(c, statics, gameState)) && (sizedPump.kind !== 'doublePower' || effectiveStats(gameState, c).power >= 1))
          .sort((a, b) => effectiveStats(gameState, b).power - effectiveStats(gameState, a).power);
        if (!ready.length) return;
        aim = { ...aim, targetCardId: ready[0].instanceId };
      }
      // EDHREC cluster 556 — "Pay X {E}: Draw X cards." (Sphinx of the
      // Revelation): every {E} it has, never past the library's last card.
      if (energyXAtom(ability)) {
        const library = (gameState.aiLibrary || []).length, x = Math.min(playerCountersOf(gameState, 'ai').energy || 0, Math.max(0, library - 1));
        if (!(x > 0) || !ability.effects.every(e => e.kind === 'draw' && e.xFrom?.kind === 'activationX')) return;
        options.push({ card, ability, value: value + x, aim: { ...aim, xValue: x } });
        return;
      }
      // EDHREC cluster 229 — an X loyalty ability's X (and, for lethal damage, its target).
      if (loyaltyXAtom(ability)) {
        const lxSpec = triggerTargetSpec(ability, card), lxStatics = computeStatics(gameState);
        const lx = aiLoyaltyX(gameState, card, ability, { ...aim, legal: lxSpec?.legal ? (c => lxSpec.legal(c, lxStatics, gameState)) : null });
        if (!lx) return;
        aim = { ...aim, ...(lx.targetCardId ? { targetCardId: lx.targetCardId } : {}) };
        // A kill it can name outranks a plus ability (Chandra Nalaar's −X over her +1 ping).
        options.push({ card, ability, value: value + aimed + (lx.targetCardId ? 2 : 0), aim: { ...aim, xValue: lx.xValue } });
        return;
      }
      options.push({ card, ability, value: value + aimed, aim:{...aim,...(cost?.x?{xValue}:{})} });
    });
  });
  options.sort((a, b) => b.value - a.value);
  return options.find(option => !putAside({ type: 'ACTIVATE_ABILITY', cardId: option.card.instanceId, abilityId: option.ability.id }) && !wastedAbility(option)) || null;
};

/**
 * Produces the practice opponent's actions for the current phase.
 */
// `unpaid` names what mana was already tried for in this decision and not
// used: every preparation that comes to nothing adds a name, so there is one
// less to try and the trying ends. Stored mana is tried twice, the second time
// with as many counters as the cost takes: lands spared that way may be what
// the seat keeps its instant up with.
const intentKey = ({card,ability,cost}) => `${card.instanceId}|${ability?.id??card.castFace??''}|${cost?formatManaCost(cost):''}`;
const counterManaPreparation = (state,candidates,unpaid,putAside) => {
  const battlefield=state.aiBattlefield||[],staticsMap=computeStatics(state);
  const intents=[...candidates.filter(({card})=>/\bcreature\b/i.test(card.typeLine||'')),
    ...battlefield.flatMap(card=>activatableAbilities(card,staticsMap).filter(ability=>abilityValue(ability,state,card)>0&&validateCosts(ability,card,state,'ai').ok)
      .map(ability=>({card,ability,cost:manaCostOf(ability, state, 'ai')})))]
    .map(intent=>({...intent,name:intentKey(intent)})).filter(({name})=>!unpaid.has(`${name}|most`));
  for(const source of battlefield)for(const ability of compileAbilities(source,staticsMap)){
    const shape=counterManaShape(ability),have=shape?normalizeCounters(source)[shape.counterType]||0:0;
    if(!shape||!have||source.activationLocked||!validateCosts(bindCounterManaCosts(ability,0),source,state,'ai').ok)continue;
    if(putAside({type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id}))continue;
    for(const intent of intents){
      if(!intent.cost||intent.cost.x)continue;
      const ctx={battlefield,staticsMap,allowTokenSelfSac:true,commanderIdentity: commanderIdentity(state.aiCommandZone),
        ...(intent.ability?{abilitySource:intent.card,...activationLifePaymentContext(state,'ai',intent.ability)}:{spell:intent.card,life:state.aiLife,lifeLocked:isLifeLocked(state,'ai')})};
      if(!manaRestrictionAllows(shape.restriction,ctx.spell,null,ctx))continue;
      if(solveManaPayment(intent.cost,state.aiManaPool,battlefield,0,ctx).ok)continue;
      // EDHREC cluster 554 — a storage land's {1} is paid first, by the solver the activation pays it with.
      const fee=shape.manaCost?solveManaPayment(shape.manaCost,state.aiManaPool,battlefield,0,{battlefield,staticsMap,abilitySource:source,allowTokenSelfSac:true}):null;
      if(fee&&!fee.ok)continue;
      const field=fee?applyManaTapPlan(battlefield,fee.tapPlan):battlefield,start0=fee?payManaPool(state.aiManaPool,fee):state.aiManaPool;
      const sources=fee?field:field.filter(c=>c.instanceId!==source.instanceId);
      const colors=shape.palette||['W','U','B','R','G'],most=Math.min(have,totalManaCost(intent.cost)),again=unpaid.has(intent.name);
      for(let amount=again?most:1;amount<=most;amount++)for(let start=0;start<colors.length;start++){
        const order=[...colors.slice(start),...colors.slice(0,start)];
        const symbols=order.flatMap(c=>Array(Math.min(amount,intent.cost.pips[c]||0)).fill(c)).slice(0,amount);
        while(symbols.length<amount)symbols.push(order[0]);
        const mana=symbols.reduce((out,c)=>({...out,[c]:(out[c]||0)+1}),{}),pool={...start0};
        for(const c of colors)pool[c]=(pool[c]||0)+(mana[c]||0);
        pool.lots=[...(pool.lots||[]),{id:'counter-mana-policy:'+source.instanceId,mana,restriction:shape.restriction}];
        if(!solveManaPayment(intent.cost,pool,sources,0,ctx).ok)continue;
        return {intent,name:again||amount===most?`${intent.name}|most`:intent.name,action:{type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,xValue:amount,manaColors:symbols},
          state:{...state,aiManaPool:pool,aiBattlefield:field.map(c=>c.instanceId===source.instanceId?{...c,...(fee?{}:{tapped:true}),counters:{...normalizeCounters(c),[shape.counterType]:have-amount}}:c)}};
      }
    }
  }
  return null;
};

// Colored activation costs are paid manually. Plan one paid mana action only
// when its real payment and production make a previously unaffordable spell
// payable. The queue replans if tapping causes a trigger before the cast.
const paidManaPreparation = (state,candidates,unpaid,putAside) => {
  const battlefield=state.aiBattlefield||[],staticsMap=computeStatics(state);
  for(const source of battlefield)for(const ability of manuallyActivatedAbilities(source,'battlefield',staticsMap)){
    const cost=manaCostOf(ability,state,'ai'),allocation=allocatedManaShape(ability);
    // EDHREC cluster 308 — a free mana ability with no {T} (Vivi Ornitier's
    // "{0}:"): nothing to pay, nothing tapped; validateCosts keeps its turn
    // and once-a-turn limits.
    const free=ability.costs.length>0&&!ability.costs.some(c=>c.kind==='tap')&&ability.costs.every(c=>c.kind==='mana')&&!!cost&&totalManaCost(cost)===0;
    // EDHREC cluster 310 — "{T}, Pay {E}: Add one mana of any color" (Aether
    // Hub): energy spent only for a spell its lands can't otherwise pay for.
    const energyTap=ability.costs.some(c=>c.kind==='tap')&&ability.costs.some(c=>c.kind==='energy')&&ability.costs.every(c=>['tap','energy'].includes(c.kind));
    if(ability.kind!=='mana'||(!free&&!energyTap&&(!ability.costs.some(c=>c.kind==='tap')||ability.costs.some(c=>!['tap','mana'].includes(c.kind))||
      !Object.values(cost?.pips||{}).some(n=>n>0)))||!validateCosts(ability,source,state,'ai').ok)continue;
    const payment=free||energyTap?{ok:true,tapPlan:[]}:solveManaPayment(cost,state.aiManaPool,manaSourcesFor(battlefield,ability,source),0,
      {battlefield,staticsMap,abilitySource:source,commanderIdentity:commanderIdentity(state.aiCommandZone)});
    if(!payment.ok)continue;
    const paid=free?state:{...state,aiManaPool:energyTap?state.aiManaPool:payManaPool(state.aiManaPool,payment),aiBattlefield:applyManaTapPlan(battlefield,payment.tapPlan)
      .map(c=>c.instanceId===source.instanceId?{...c,tapped:true}:c)};
    for(const intent of candidates){
      if(!intent.cost||intent.cost.x||unpaid.has(`${intentKey(intent)}|paid`))continue;
      const ctx={battlefield,staticsMap,spell:intent.card,commanderIdentity:commanderIdentity(state.aiCommandZone)};
      if(solveManaPayment(intent.cost,state.aiManaPool,battlefield,0,ctx).ok)continue;
      let options;
      if(allocation){
        const req=requestAllocatedMana(paid,source,ability,'ai').pendingManaAllocation;if(!req)continue;
        const selected=automaticManaAllocation({...paid,aiHand:[intent.card]},'ai',req.amount),yielded=manaAllocationYield(req,selected);
        const mana=Object.fromEntries(['W','U','B','R','G','C'].map(c=>[c,(yielded.scaled[c]||0)+(yielded.bonus[c]||0)]));
        if(req.manaEcho&&yielded.colors.length)mana[yielded.colors[0]]+=req.manaEcho;
        options=[{mana,selected}];
      }else options=manaAbilityChoices(ability,{source,state:paid,side:'ai'});
      for(const option of options){
        const pool={...paid.aiManaPool};for(const [c,n] of Object.entries(option.mana))pool[c]=(pool[c]||0)+n;
        if(option.restriction)pool.lots=[...(pool.lots||[]),{id:'paid-mana-policy:'+source.instanceId,mana:option.mana,restriction:option.restriction}];
        if(!solveManaPayment(intent.cost,pool,paid.aiBattlefield,0,{...ctx,battlefield:paid.aiBattlefield,staticsMap:computeStatics(paid)}).ok)continue;
        const action={type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,
          ...(allocation?{manaAllocation:option.selected}:option.key?{manaColors:option.key}:{})};
        if(!putAside(action))return {action,state:{...paid,aiManaPool:pool},intent,name:`${intentKey(intent)}|paid`};
      }
    }
  }
  return null;
};

/**
 * EDHREC cluster 124 — the practice seat's ninjutsu, in its own declare
 * blockers step once blocks are made: a ninja it can pay for (hand, or the
 * command zone for commander ninjutsu) takes the place of its weakest
 * unblocked attacker — a nontoken one first; a token only at 1 power, since
 * returning it ends it — when the ninja hits harder, carries a "deals combat
 * damage to a player" trigger, or copies another attacker as it enters from
 * hand. Returns the CYCLE_CARD action, or null.
 */
export const aiNinjutsuPlan = (state) => {
  if (!state || state.activePlayer !== 'ai' || normalizeStep(state.currentPhase) !== 'declareBlockers' || !state.blocksDeclared) return null;
  const sources = [...(state.aiHand || []), ...commandersInZone(state.aiCommandZone).map(e => e.commander)];
  const battlefield = state.aiBattlefield || [];
  for (const card of sources) {
    const inHand = (state.aiHand || []).some(c => c.instanceId === card.instanceId);
    const ability = handActivatableAbilities(card).find(a => a.keyword === 'ninjutsu' && (inHand || a.commanderNinjutsu));
    if (!ability || !validateCosts(ability, card, state, 'ai').ok) continue;
    const cost = manaCostOf(ability, state, 'ai');
    const payment = cost ? solveManaPayment(cost, state.aiManaPool, manaSourcesFor(battlefield, ability, card), 0,
      { battlefield, staticsMap: computeStatics(state), commanderIdentity: commanderIdentity(state.aiCommandZone) }) : { ok: true };
    if (!payment.ok) continue;
    const atom = ability.costs.find(c => c.kind === 'returnToHand');
    const power = c => getStats(c).power;
    const unblocked = candidatesForCost(state, 'ai', atom, card)
      .filter(c => !c.isCommander && (!c.isToken || power(c) <= 1))
      .sort((a, b) => Number(!!a.isToken) === Number(!!b.isToken) ? power(a) - power(b) : Number(!!b.isToken) - Number(!!a.isToken));
    const returned = unblocked[0];
    if (!returned) continue;
    // EDHREC cluster 533 — or copies another attacker as it enters from hand
    // (Thousand-Faced Shadow), while one stays in combat to copy.
    const payoff = compileAbilities(card).some(a => a.kind === 'triggered' && (/deals combat damage to a player/i.test(a.trigger || '') ||
      (a.entersFromHand && battlefield.some(c => c.attacking && !c.phasedOut && c.instanceId !== returned.instanceId))));
    if (!payoff && power(card) <= power(returned)) continue;
    return { card, ability, returned };
  }
  return null;
};

/**
 * EDHREC cluster 552 — the practice seat's sneak, in ninjutsu's window (its
 * own declare blockers step, blocks made): a sneak card in hand it can pay
 * for, returning its least valuable unblocked attacker (engine/sneak.js
 * bestSneakReturn). A creature takes the attacker's place when it hits
 * harder or carries a "deals combat damage to a player" trigger (ninjutsu's
 * rule); an instant or sorcery is cast when it aims at nothing and is no
 * sweep that costs this seat more than the table — a targeted one waits for
 * a main phase. Returns { card, returned }, or null.
 */
export const aiSneakPlan = (state) => {
  if (!sneakWindowOpen(state, 'ai')) return null;
  const battlefield = state.aiBattlefield || [];
  const power = c => Number(effectiveStats(state, c).power) || 0;
  for (const card of state.aiHand || []) {
    if (!sneakAvailable(card, state, 'ai')) continue;
    const sneaked = { ...card, sneaked: true };
    const returned = bestSneakReturn(sneaked, state, 'ai');
    if (!returned) continue;
    if (/\bcreature\b/i.test(card.typeLine || '')) {
      const payoff = compileAbilities(card).some(a => a.kind === 'triggered' && /deals combat damage to a player/i.test(a.trigger || ''));
      if (!payoff && (Number(getStats(card).power) || 0) <= power(returned)) continue;
    } else {
      const spell = compiledSpellEffects(card);
      if (!spell.length || spell.some(a => (a.effects || []).some(e => e.kind === 'unparsed')) || compiledSpellTargetSpec(card) || soleModalClause(card)) continue;
      const sweep = sweepWorth(state, card, 'ai');
      if (sweep && (sweep.taken === 0 || sweep.mine >= sweep.theirs)) continue;
    }
    const selection = { sacrificeIds: [returned.instanceId] };
    const additional = validateAdditionalCastPayment(sneaked, state, 'ai', selection);
    if (!additional.ok) continue;
    const extra = additionalCastManaCost(sneaked, state, 'ai', null, selection);
    const printed = parseManaCost(sneakCostOf(card));
    const payment = solveManaPayment(effectiveCost(sneaked, extra ? addCosts(printed, extra) : printed, state, 'ai'), state.aiManaPool, battlefield, 0,
      { battlefield, staticsMap: computeStatics(state), spell: sneaked, life: state.aiLife || 0, lifeLocked: isLifeLocked(state, 'ai'),
        reservedSacrificeIds: [returned.instanceId], commanderIdentity: commanderIdentity(state.aiCommandZone) });
    if (payment.ok) return { card, returned };
  }
  return null;
};

/**
 * EDHREC cluster 248 — bloodrush once blockers are declared: the card in hand
 * the seat can pay for, onto its own unblocked attacker with the most power
 * (the damage reaches a player), else onto a blocked one the pump lets
 * survive its blockers. Returns the CYCLE_CARD action, or null.
 */
export const aiBloodrushPlan = (state) => {
  if (!state || state.activePlayer !== 'ai' || normalizeStep(state.currentPhase) !== 'declareBlockers' || !state.blocksDeclared) return null;
  const battlefield = state.aiBattlefield || [];
  const attackers = battlefield.filter(c => c.attacking && !c.phasedOut);
  if (!attackers.length) return null;
  const statics = computeStatics(state);
  for (const card of state.aiHand || []) {
    const ability = handActivatableAbilities(card).find(a => a.keyword === 'bloodrush');
    if (!ability || !validateCosts(ability, card, state, 'ai').ok) continue;
    const cost = manaCostOf(ability, state, 'ai');
    const payment = cost ? solveManaPayment(cost, state.aiManaPool, manaSourcesFor(battlefield, ability, card), 0,
      { battlefield, staticsMap: statics, commanderIdentity: commanderIdentity(state.aiCommandZone) }) : { ok: true };
    if (!payment.ok) continue;
    const unblocked = attackers.filter(c => !(c.blockedBy || []).length)
      .sort((a, b) => effectiveStats(state, b).power - effectiveStats(state, a).power);
    const target = unblocked[0] || attackers.find(c => (c.blockedBy || []).length);
    if (!target) continue;
    return { card, ability, target };
  }
  return null;
};

// EDHREC cluster 554 — forecast in this seat's own upkeep, once a turn: a
// payable ability, aimed by the seat model when it targets. "Each player
// draws a card" (Skyscribing) feeds every opponent too and is held.
export const aiForecastPlan = (state) => {
  if (!state || state.activePlayer !== 'ai' || normalizeStep(state.currentPhase) !== 'upkeep' || (state.stack || []).length) return null;
  const battlefield = state.aiBattlefield || [], statics = computeStatics(state);
  for (const card of state.aiHand || []) {
    const ability = handActivatableAbilities(card).find(a => a.keyword === 'forecast');
    if (!ability || ability.effects.some(e => e.kind === 'draw' && e.who === 'each') || !validateCosts(ability, card, state, 'ai').ok) continue;
    const cost = manaCostOf(ability, state, 'ai');
    if (cost && !solveManaPayment(cost, state.aiManaPool, battlefield, 0, { battlefield, staticsMap: statics, commanderIdentity: commanderIdentity(state.aiCommandZone) }).ok) continue;
    if (!triggerTargetSpec(ability)) return { card, ability, aim: {} };
    const aim = aiSingleTargetFor(state, 'ai', ability, card);
    if (aim?.targetCardId) return { card, ability, aim };
  }
  return null;
};

// EDHREC cluster 550 (review) — the last word on a discount keyed to the
// target, whichever path aimed the cast: one that costs more at the target it
// names than the seat planned for, and that the seat cannot pay there, is not
// proposed (the executor prices it from that target and would refuse it).
const castPricedFromAim = (gameState, action) => {
  if (action?.type !== 'CAST_SPELL') return true;
  const card = ['Hand', 'Graveyard', 'Exile'].flatMap(zone => gameState?.[zoneKey('ai', zone)] || []).find(c => c.instanceId === action.cardId);
  if (!card || !hasTargetDiscount(card)) return true;
  const printed = parseManaCost(card.manaCost);
  const aimed = effectiveCost(card, printed, gameState, 'ai', action), planned = effectiveCost(card, printed, gameState, 'ai', null);
  return (aimed.generic || 0) <= (planned.generic || 0) || seatCanPay(gameState, 'ai', aimed, card);
};
const pricedFromAims = (gameState, plan) => (!Array.isArray(plan?.actions) || plan.actions.every(action => castPricedFromAim(gameState, action)) ? plan
  : { ...plan, actions: plan.actions.filter(action => castPricedFromAim(gameState, action)) });

/**
 * A plan the table takes: a play it would refuse (services/playRefusal.js) is
 * put aside and the seat plans again without it, so it goes on with its other
 * cards. `refused` are the plays the table has already refused in this window.
 */
export const generateDummyActions = (gameState, options = {}) => makeDecision(keep => acceptedPlan(gameState, options, keep),
  () => ({ thoughtProcess: 'Nothing useful to do; passing.', dialogue: '', actions: [{ type: 'PASS_PHASE' }] }));

const acceptedPlan = (gameState, options, keep) => {
  const refused = new Set(options.refused || []);
  for (;;) {
    const plan = pricedFromAims(gameState, planDummyActions(gameState, { ...options, refused, unpaid: options.unpaid || new Set() }));
    const found = refusedPlay(gameState, plan.actions);
    if (!found) return plan;
    const key = playKey(found.action), whole = cardKey(found.action);
    const rest = plan.actions.filter(action => action !== found.action), without = { ...plan, actions: rest.length ? rest : [{ type: 'PASS_PHASE' }] };
    // Nothing keeps the planner from it, or it has looked long enough: the rest of the plan stands without it.
    if (refused.has(whole) || !mayLookFurther()) return without;
    keep(without);
    refused.add(refused.has(key) ? whole : key);
  }
};

const planDummyActions = (gameState, { resolutionCardId = null, refused = null, unpaid = null } = {}) => {
  countTry();
  const putAside = action => isRefusedPlay(refused, action);
  const {
    aiHand = [], aiBattlefield = [],
    aiCommandZone, currentPhase, activePlayer, turnNumber = 1,
    landsPlayedThisTurn = 0, aiManaPool
  } = gameState || {};

  const seed = turnNumber + (currentPhase || '').length;
  const actions = [];
  const thoughts = [];

  if (activePlayer !== 'ai' && !resolutionCardId) {
    return { thoughtProcess: 'Not my turn.', dialogue: '', actions: [{ type: 'PASS_PHASE' }] };
  }

  // EDHREC cluster 124 — ninjutsu once blockers are declared.
  if (!resolutionCardId) {
    const ninja = aiNinjutsuPlan(gameState);
    if (ninja && !putAside({ type: 'CYCLE_CARD', cardId: ninja.card.instanceId, abilityId: ninja.ability.id })) return { thoughtProcess: `Ninjutsu: returning ${ninja.returned.name} for ${ninja.card.name}.`, dialogue: '',
      actions: [{ type: 'CYCLE_CARD', cardId: ninja.card.instanceId, abilityId: ninja.ability.id, returnCardId: ninja.returned.instanceId }] };
    // EDHREC cluster 248 — and bloodrush, in the same window.
    const rush = aiBloodrushPlan(gameState);
    if (rush && !putAside({ type: 'CYCLE_CARD', cardId: rush.card.instanceId, abilityId: rush.ability.id })) return { thoughtProcess: `Bloodrush: ${rush.card.name} onto ${rush.target.name}.`, dialogue: '',
      actions: [{ type: 'CYCLE_CARD', cardId: rush.card.instanceId, abilityId: rush.ability.id, targetCardId: rush.target.instanceId }] };
    // EDHREC cluster 552 — and sneak.
    const sneak = aiSneakPlan(gameState);
    if (sneak && !putAside({ type: 'CAST_SPELL', cardId: sneak.card.instanceId, sneaked: true })) return { thoughtProcess: `Sneak: returning ${sneak.returned.name} for ${sneak.card.name}.`, dialogue: '',
      actions: [{ type: 'CAST_SPELL', cardId: sneak.card.instanceId, sneaked: true, sacrificeIds: [sneak.returned.instanceId] }] };
    // EDHREC cluster 554 — and forecast, in its upkeep.
    const forecast = aiForecastPlan(gameState);
    if (forecast && !putAside({ type: 'CYCLE_CARD', cardId: forecast.card.instanceId, abilityId: forecast.ability.id })) return { thoughtProcess: `Forecast: ${forecast.card.name}.`, dialogue: '',
      actions: [{ type: 'CYCLE_CARD', cardId: forecast.card.instanceId, abilityId: forecast.ability.id, ...forecast.aim }] };
  }

  if (resolutionCardId || currentPhase === 'main1' || currentPhase === 'main2') {
    // 1. Play a land
    const virtualBattlefield = [...aiBattlefield];
    if (!resolutionCardId && landsPlayedThisTurn < 1) {
      // EDHREC cluster 129 — a card whose FRONT is a land first: the land back of a
      // spell-front modal card (Agadeem's Awakening) is the drop only when no
      // real land is at hand, so the spell is kept to cast.
      const landFaces = [...playableExiledLands(gameState,'ai'),...aiHand,...ghostHandEntries(gameState,'ai').filter(e=>e.landPlay).map(e=>e.card)].map(c=>landFaceForPlay(c)).filter(Boolean)
        .filter(face => !putAside({ type: 'PLAY_LAND', cardId: face.instanceId, faceIndex: face.modalFaceIndex }));
      const land = landFaces.find(face => !(face.modalFaceIndex > 0)) || landFaces[0];
      if (land) {
        // Entry can tap the land, pay life, return another land, or stack a
        // landfall ability. Replan while retaining priority after those real
        // changes commit; a speculative untapped land is not usable mana.
        return { thoughtProcess: `Playing ${land.name} as my land for the turn.`,
          dialogue: pick(DIALOGUE.land, seed), actions: [{ type: 'PLAY_LAND', cardId: land.instanceId, ...(land.modalFaceIndex!==undefined?{faceIndex:land.modalFaceIndex}:{}) }] };
      }
    }

    const fetch = resolutionCardId ? null : freeLandSearch(gameState, putAside);
    if (fetch) return { thoughtProcess: `Activating ${fetch.card.name}: ${fetch.ability.effectText || fetch.ability.raw}`, dialogue: '',
      actions: [{ type: 'ACTIVATE_ABILITY', cardId: fetch.card.instanceId, abilityId: fetch.ability.id }] };

    // 2. Cast the cheapest affordable spell (commander included as a candidate)
    //
    // 0.4.0 W4: INSTANTS ARE HELD. Before priority existed there was nowhere
    // else for them to go, so the practice opponent fired them at sorcery
    // speed into an empty stack — a driven game logged four Counterspells in
    // a row, each one "resolves, but there was no spell to counter." Holding
    // them is both correct play and the thing that makes the response policy
    // in generateDummyResponse reachable at all: a counter it already threw
    // away cannot answer anything.
    //
    // 0.7.14 — BUT ONLY THE ONES THE RESPONSE RUNG CAN ACTUALLY SPEND.
    // W4's reasoning is exactly right about counters and about removal saved
    // for an attacker, and exactly wrong about everything else, because it held
    // ALL instants. `generateDummyResponse` spends an instant on precisely two
    // shapes — a counter, or removal aimed at the biggest attacker — so an
    // instant matching neither is not being *held*, it is being *buried*.
    // Measured across the preset decks: 46 instants the practice opponent could
    // never cast in a main phase, 25 of which the response rung can never cast
    // either. Akroma's Will, Fact or Fiction, Growth Spiral, Heroic
    // Intervention and Cyclonic Rift were dead cards in every practice game.
    //
    // `heldForResponse` is defined FROM the response rung's own two patterns,
    // so the two policies cannot drift into disagreement: whatever that rung
    // learns to spend, this one starts holding.
    // Floated mana remains bound to its source for restrictions and paid
    // colors; omitting a tapped source would turn it into anonymous pool mana.
    const availableSources = virtualBattlefield.filter(c => !c.tapped || Object.values(c.floatingFrom || {}).some(n => n > 0));
    // EDHREC clusters 114/129 — a card with a face to choose (a split card's
    // halves, an adventurer and its Adventure, a modal double-faced card's
    // nonland faces) is a candidate per face, each for its own cost, and the
    // action names the face (`castFace`, carried on the face). Expanded FIRST,
    // so the land filter and the held-for-response rule judge the face: a
    // Town's Adventure is a spell, and an instant Adventure is held while its
    // creature is cast.
    // EDHREC cluster 544 — a defeated Siege in exile is cast transformed: its back face is the candidate.
    const expandFaces = (c, zone) => { if (zone === 'exile' && castsTransformed(c)) return [transformedCastOf(c)]; const faces = castableFaces(c, zone); return faces.length ? faces.map(index => faceForCast(c, index)) : [c]; };
    // EDHREC cluster 132 — under an opponent's Teferi, Time Raveler there is
    // no other turn to answer on: removal held for a response is spent now
    // (a counterspell still waits: nothing is on the stack to counter).
    const sorceryLocked = castRestrictionsFor(gameState, 'ai').some(r => r.kind === 'sorcery');
    // …and a blink waits to save a creature, unless one is worth letting enter again now.
    const held = c => heldForResponse(c) && !(sorceryLocked && /destroy target|exile target/i.test(c?.rulesText || '')) && !blinkForValue(gameState, c);
    const candidates = aiHand
      .flatMap(c => expandFaces(c, 'hand'))
      .filter(c => !(c.typeLine || '').toLowerCase().includes('land'))
      .filter(c => resolutionCardId || !held(c))
      .map(c => ({ card: c, cost: effectiveCost(c, parseManaCost(c.instanceId === resolutionCardId ? (gameState.pendingResolutionCast?.ownCost ? c.manaCost : gameState.pendingResolutionCast?.alternativeCost || '') : c.manaCost), gameState, 'ai') }))
      // EDHREC cluster 283 — a once-each-turn {0} (As Foretold): planned as
      // free; the executor takes it when nothing else makes the cast free.
      .map(entry => !resolutionCardId && onceFreeCastSource(gameState, 'ai', entry.card, 'hand') ? { ...entry, cost: parseManaCost('') } : entry)
      // EDHREC cluster 58 — dash: on its own precombat main the practice seat
      // casts a dash card for its dash cost (haste is the point of the
      // keyword; the return is the price); anywhere else, the printed cost.
      .map(({ card: c, cost }) => dashCostOf(c) && !resolutionCardId && gameState.activePlayer === 'ai' && gameState.currentPhase === 'main1'
        ? { card: { ...c, dashed: true }, cost: effectiveCost(c, dashCostOf(c), gameState, 'ai') } : { card: c, cost })
      // EDHREC cluster 119 — warp: a second candidate at the warp cost, tried
      // only after every printed-cost cast (the sort below puts it last), so
      // the seat warps a card when it cannot afford to cast anything outright
      // — it comes back from exile to be cast in full on a later turn.
      .flatMap(entry => warpCostOf(entry.card) && !resolutionCardId && !entry.card.dashed
        ? [entry, { card: { ...entry.card, warped: true }, cost: effectiveCost(entry.card, warpCostOf(entry.card), gameState, 'ai') }] : [entry])
      // EDHREC cluster 244 — prototype: the smaller version as a second
      // candidate, tried after every printed-cost cast (the sort below), so the
      // seat casts it prototyped when it cannot afford it in full.
      .flatMap(entry => prototypeOf(entry.card) && !resolutionCardId && !entry.card.dashed && !entry.card.warped && !entry.card.castPermission?.free
        ? [entry, { card: prototypeCard(entry.card), cost: effectiveCost(prototypeCard(entry.card), parseManaCost(prototypeOf(entry.card).cost), gameState, 'ai') }] : [entry])
      // EDHREC cluster 248 — cleave the same way: the wider spell for more,
      // tried after the printed cast.
      .flatMap(entry => cleaveCostOf(entry.card) && !resolutionCardId && !entry.card.dashed && !entry.card.warped && !entry.card.prototyped && !entry.card.castPermission?.free
        ? [entry, { card: cleaveCard(entry.card), cost: effectiveCost(entry.card, parseManaCost(cleaveCostOf(entry.card)), gameState, 'ai') }] : [entry])
      // EDHREC cluster 245 — emerge the same way, tried after every
      // printed-cost cast: the sacrifice's mana value comes off in the plan.
      .flatMap(entry => !resolutionCardId && !entry.card.dashed && !entry.card.warped && !entry.card.prototyped && !entry.card.castPermission?.free && emergeOf(entry.card, gameState, 'ai')
        ? [entry, { card: { ...entry.card, emerged: true }, cost: effectiveCost(entry.card, emergeCostOf(entry.card, gameState, 'ai'), gameState, 'ai') }] : [entry])
      // EDHREC cluster 246 — prowl and freerunning, while the turn's combat
      // damage allows them: the same card, usually for less, its riders on top.
      .flatMap(entry => {
        if (resolutionCardId || entry.card.dashed || entry.card.warped || entry.card.prototyped || entry.card.emerged || entry.card.castPermission?.free) return [entry];
        const extra = [];
        if (prowlAvailable(entry.card, gameState, 'ai')) extra.push({ card: { ...entry.card, prowled: true }, cost: effectiveCost(entry.card, parseManaCost(prowlCostOf(entry.card)), gameState, 'ai') });
        if (freerunningAvailable(entry.card, gameState, 'ai')) extra.push({ card: { ...entry.card, freerun: true }, cost: effectiveCost(entry.card, parseManaCost(freerunningCostOf(entry.card)), gameState, 'ai') });
        // EDHREC cluster 254 — surge and spectacle, while their condition holds.
        if (surgeAvailable(entry.card, gameState, 'ai')) extra.push({ card: { ...entry.card, surged: true }, cost: effectiveCost(entry.card, parseManaCost(surgeCostOf(entry.card)), gameState, 'ai') });
        if (spectacleAvailable(entry.card, gameState, 'ai')) extra.push({ card: { ...entry.card, spectacled: true }, cost: effectiveCost(entry.card, parseManaCost(spectacleCostOf(entry.card)), gameState, 'ai') });
        // EDHREC cluster 258 — awaken: the same spell and a hasty land
        // creature, for more. Sorted beside the printed cast and tried first,
        // so the seat awakens whenever it can pay for it; the executor picks
        // the land (engine/awaken.js bestAwakenLand).
        if (awakenCostOf(entry.card) && awakenAvailable(entry.card, gameState, 'ai', c => canTarget(entry.card, 'ai', c, 'ai', computeStatics(gameState))))
          extra.push({ card: { ...entry.card, awakened: true }, cost: effectiveCost(entry.card, parseManaCost(awakenCostOf(entry.card)), gameState, 'ai'), sortCost: entry.cost });
        // EDHREC cluster 551 — mutate: onto the seat's greatest non-Human
        // creature (the executor picks it, engine/mutate.js), sorted beside
        // the printed cast and tried first, so the seat mutates whenever it
        // can pay for it.
        if (mutateAvailable(entry.card, gameState, 'ai'))
          extra.push({ card: { ...entry.card, mutating: true }, cost: effectiveCost(entry.card, parseManaCost(mutateCostOf(entry.card)), gameState, 'ai'), sortCost: entry.cost });
        // EDHREC cluster 552 — web-slinging, while a tapped creature can
        // return: the same card for its web-slinging cost, its least valuable
        // tapped creature back to hand; the cheaper cast is tried first.
        if (webSlingingAvailable(entry.card, gameState, 'ai') && bestWebSlingingReturn({ ...entry.card, webSlung: true }, gameState, 'ai'))
          extra.push({ card: { ...entry.card, webSlung: true }, cost: effectiveCost(entry.card, parseManaCost(webSlingingCostOf(entry.card, gameState, 'ai')), gameState, 'ai') });
        // EDHREC cluster 552 — teamwork: the same cast with the creatures it
        // values least tapped, tried first beside the printed one (the sort
        // below), so the seat pays it whenever it can.
        if (teamworkOf(entry.card) && bestTeamworkTaps({ ...entry.card, teamworked: true }, gameState, 'ai'))
          extra.push({ card: { ...entry.card, teamworked: true }, cost: entry.cost, sortCost: entry.cost });
        // EDHREC cluster 260 — More Than Meets the Eye: the converted face, from the hand.
        if (mtmteAvailable(entry.card) && (gameState.aiHand || []).some(c => c.instanceId === entry.card.instanceId)) {
          const converted = convertedFaceOf(entry.card);
          extra.push({ card: converted, cost: effectiveCost(converted, parseManaCost(mtmteCostOf(entry.card)), gameState, 'ai') });
        }
        // EDHREC cluster 562 — offering: cast sacrificing a matching permanent to reduce cost.
        if (offeringAvailable(entry.card, gameState, 'ai')) {
          const sac = bestOfferingSacrifice(entry.card, gameState, 'ai', entry.cost);
          if (sac) {
            const offered = { ...entry.card, offered: true };
            extra.push({ card: offered, cost: effectiveCost(offered, parseManaCost(entry.card.manaCost), gameState, 'ai', { sacrificeIds: [sac.instanceId] }) });
          }
        }
        return [entry, ...extra];
      })
      // EDHREC cluster 218 — blitz: a second candidate on the seat's own
      // precombat main, tried after every printed-cost cast (the sort below):
      // a hasty attacker that draws a card when it is sacrificed.
      .flatMap(entry => blitzCostOf(entry.card) && !resolutionCardId && !entry.card.dashed && gameState.activePlayer === 'ai' && gameState.currentPhase === 'main1'
        ? [entry, { card: { ...entry.card, blitzed: true }, cost: effectiveCost(entry.card, blitzCostOf(entry.card), gameState, 'ai') }] : [entry])
      // EDHREC cluster 120 — a pitch cost the same way (Blasphemous Edict for
      // {B}, a Flare for a creature): tried after every printed-cost cast.
      .flatMap(entry => !resolutionCardId && !entry.card.dashed && !entry.card.warped && pitchOf(entry.card) && pitchAvailable(entry.card, gameState, 'ai') && pitchWorthIt(gameState, entry.card)
        ? [entry, { card: { ...entry.card, pitched: true }, cost: effectiveCost(entry.card, pitchOf(entry.card).mana || parseManaCost(''), gameState, 'ai') }] : [entry])
      // EDHREC cluster 209 — morph, megamorph, disguise: a face-down 2/2 for
      // {3}, tried after every printed-cost cast (the sort below), so the seat
      // casts one face down when it cannot afford the card outright.
      .flatMap(entry => {
        const printed = !resolutionCardId && !entry.card.dashed && !entry.card.warped && !entry.card.pitched && faceDownCastOf(entry.card);
        if (!printed) return [entry];
        const down = { ...faceDownObject(entry.card, printed.keyword), castFaceDown: true };
        return [entry, { card: down, cost: effectiveCost(down, parseManaCost(FACE_DOWN_CAST_COST), gameState, 'ai') }];
      });
    // 0.6.0 E12a — cards an impulse exile left castable for free. Exile is
    // owner-keyed, so the opponent's pile counts too (that is where
    // Villainous Wealth puts them). A free cast sorts to the front below
    // because its cost is empty. 3C — every live opponent's pile.
    // EDHREC cluster 129 — per face too: an adventurer on an adventure is its
    // permanent face only.
    [...(gameState.aiExile || []), ...opponentsOf(gameState, 'ai').flatMap(s => gameState[zoneKey(s, 'Exile')] || [])]
      .filter(c => castableFromExile(c, gameState, 'ai'))
      .flatMap(c => expandFaces(c, 'exile'))
      .filter(c => !(c.typeLine || '').toLowerCase().includes('land'))
      // EDHREC cluster 532 — a spell paid for with life (Nashi, Moon Sage's
      // Scion): only with a cushion of 10 life after it, as a graveyard
      // route's life is judged below.
      .filter(c => !c.castPermission?.lifeForMana || (Number(gameState.aiLife) || 0) - (Number(c.cmc) || 0) >= 10)
      .filter(c => resolutionCardId || !held(c))
      // EDHREC cluster 211 — a resolution window's alternative cost (madness) prices the candidate.
      .forEach(c => candidates.push({ card: c, cost: castCostUnderPermission(c, gameState, 'ai',
        effectiveCost(c, parseManaCost(resolutionCastCost(gameState, c, 'ai') ?? (c.castPermission.free ? '' : permissionCastCost(c) || c.manaCost)), gameState, 'ai')) }));
    // EDHREC cluster 532 — a window at the card's own cost (Tinybones, the
    // Pickpocket) prices it, with the window's any-type mana.
    if (resolutionCardId && gameState.pendingResolutionCast?.sourceZone==='Graveyard')
      resolutionCastCandidates(gameState).forEach(card=>candidates.push({card,cost:castCostUnderPermission(card,gameState,'ai',
        effectiveCost(card,parseManaCost(gameState.pendingResolutionCast.ownCost?card.manaCost:''),gameState,'ai'))}));
    // EDHREC cluster 129 — a modal double-faced commander (or an adventurer)
    // is a candidate per face, each at its own cost plus the tax.
    for (const entry of commandersInZone(aiCommandZone)) {
      for (const face of expandFaces(entry.commander, 'command')) {
        const cost = effectiveCost(face, getCommanderCost(resolutionCardId === face.instanceId && gameState.pendingResolutionCast?.sourceZone === 'Command'
          ? { ...face, manaCost: '' } : face, entry.taxCount), gameState, 'ai');
        // EDHREC cluster 531 — cast for free in a resolution window (Geode
        // Golem), it costs its tax alone (CR 903.8).
        candidates.push({ card: face, cost });
        const pitch = !resolutionCardId && pitchOf(face);
        if (pitch && pitchAvailable(face, gameState, 'ai') && pitchWorthIt(gameState, face))
          candidates.push({ card: { ...face, pitched: true }, cost: effectiveCost(face, getCommanderCost({ ...face, manaCost: pitchManaText(pitch) }, entry.taxCount), gameState, 'ai') });
        // EDHREC cluster 551 — a mutate commander mutates as a card from the
        // hand does: its mutate cost and the tax, tried first.
        if (!resolutionCardId && mutateAvailable(face, gameState, 'ai'))
          candidates.push({ card: { ...face, mutating: true }, cost: effectiveCost(face, getCommanderCost({ ...face, manaCost: mutateCostOf(face) }, entry.taxCount), gameState, 'ai'), sortCost: cost });
      }
    }
    const castState = gameState;
    if (!resolutionCardId) {
      // EDHREC cluster 133 — the graveyard routes, judged like the hand: a
      // counterspell waits for a response; a route that sacrifices creatures
      // (Dread Return) only when the creature it brings back is worth more
      // than the ones it costs; a life cost (Deep Analysis) only with a
      // cushion of 10 life after it.
      const graveCreatures = (gameState.aiGraveyard || []).filter(c => /\bcreature\b/i.test(c.typeLine || ''));
      const bestReturn = Math.max(0, ...graveCreatures.map(c => spellManaValue({ ...c, xValue: 0 })));
      const worthRoute = option => (option.additionalCosts || []).every(c => {
        if (c.kind === 'life') return (Number(gameState.aiLife) || 0) - c.amount >= 10;
        // EDHREC cluster 261 — Exploration Broodship's land: only with lands to spare.
        if (c.kind === 'sacrifice' && c.filter === 'land')
          return (gameState.aiBattlefield || []).filter(p => /\bland\b/i.test(p.typeLine || '') && !p.phasedOut).length >= 5;
        if (c.kind !== 'sacrifice') return true;
        // EDHREC cluster 552 — beam me up's return: a creature the seat would give back.
        if (c.returnToHand) return !!bestBeamMeUpReturn(null, gameState, 'ai', c);
        const pool = (gameState.aiBattlefield || []).filter(p => /\bcreature\b/i.test(p.typeLine || '') && !p.phasedOut)
          .map(p => p.isToken ? 0 : spellManaValue({ ...p, xValue: 0 })).sort((a, b) => a - b);
        return pool.length >= (c.count || 1) && graveCreatures.length > 0 && bestReturn > pool.slice(0, c.count || 1).reduce((n, v) => n + v, 0);
      });
      (gameState.aiGraveyard || []).forEach(card => {
        if (held(card)) return;
        for(const option of graveyardCastOptions(card,gameState,'ai')) {
          if (!worthRoute(option)) continue;
          const way = { ...card, graveyardMode: option.id };
          // A disturb cast is the back face (CR 702.146a): an Aura then wants its host.
          candidates.push({card:castsDisturbed(way)?{...disturbFaceOf(way),graveyardMode:option.id}:way,cost:effectiveCost(card,option.cost,gameState,'ai')});
        }
      });
    }
    if(!resolutionCardId)for(const entry of ghostHandEntries(gameState,'ai').filter(e=>e.zone==='library'&&!e.landPlay&&!held(e.card)))
      // A spell paid for with life: only with a cushion of 10 life after it, as from exile above.
      if(!entry.card.castPermission?.lifeForMana||(Number(gameState.aiLife)||0)-(Number(entry.card.cmc)||0)>=10)
        candidates.push({card:entry.card,cost:effectiveCost(entry.card,parseManaCost(entry.card.castPermission?.free?'':entry.card.manaCost),gameState,'ai')});
    candidates.sort((a, b) => Number(!!(a.card.warped || a.card.blitzed || a.card.pitched || a.card.castFaceDown || a.card.prototyped || a.card.emerged || a.card.cleaved)) - Number(!!(b.card.warped || b.card.blitzed || b.card.pitched || b.card.castFaceDown || b.card.prototyped || b.card.emerged || b.card.cleaved)) || totalManaCost(a.sortCost || a.cost) - totalManaCost(b.sortCost || b.cost) || Number(!!b.card.awakened) - Number(!!a.card.awakened) || Number(!!b.card.mutating) - Number(!!a.card.mutating) || Number(!!b.card.teamworked) - Number(!!a.card.teamworked));
    // EDHREC cluster 132 — one spell a turn (Archon of Emeria, Rule of Law):
    // spend it on the biggest affordable spell, not the cheapest.
    if (castRestrictionsFor(gameState, 'ai').some(r => r.kind === 'limit')) candidates.sort((a, b) =>
      Number(!!(a.card.warped || a.card.blitzed || a.card.pitched)) - Number(!!(b.card.warped || b.card.blitzed || b.card.pitched)) || spellManaValue(b.card) - spellManaValue(a.card));

    let chosenHostPlan = null;
    for (const candidate of candidates) {
      const cost = candidate.cost;
      // EDHREC cluster 57 — a gift spell carries the practice seat's promise
      // from here on, so every spec and target below reads the promised form.
      const card = withAiGiftPromise(gameState, candidate.card);
      if (putAside(castOf(card))) continue;
      if (hasUnpayableManaCost(card) && card.instanceId !== resolutionCardId &&
          !canCastFree(card, castState, 'ai') && !onceFreeCastSource(castState, 'ai', card, 'hand') &&
          !card.castPermission?.free && !card.castPermission?.cost &&
          !card.dashed && !card.warped && !card.emerged && !card.cleaved && !card.prototyped &&
          !card.awakened && !card.mutating && !card.sneaked && !card.webSlung && !card.castConverted) {
        thoughts.push(`Holding ${card.name} — nonexistent mana cost can only be spliced or cast free.`);
        continue;
      }
      if(printedCastTimingProblem(card,castState,'ai'))continue;
      // EDHREC cluster 139 — a sweep (an untargeted spell's wipe, or a
      // permanent's entry wipe) only when it takes more from the table than
      // from this seat, its payoff counted: the seat used to cast a Wrath into
      // its own three creatures against one.
      {
        // EDHREC cluster 155 — and a survivor wipe (Single Combat, Cataclysm).
        const wipe = survivorWipeShape(compiledSpellEffects(card)[0]);
        const kept = wipe ? survivorWipeWorth(gameState, wipe.atom, 'ai') : null;
        if (kept && kept.mine >= kept.theirs) {
          thoughts.push(`Holding ${card.name} — it would cost me ${kept.mine} against their ${kept.theirs}.`);
          continue;
        }
        const sweep = sweepWorth(gameState, card, 'ai');
        if (sweep && (sweep.taken === 0 || sweep.mine >= sweep.theirs)) {
          thoughts.push(`Holding ${card.name} — ${sweep.taken ? `its sweep costs me ${sweep.mine} against their ${sweep.theirs}` : 'its sweep would take nothing'}.`);
          continue;
        }
      }
      // EDHREC cluster 142 — a death-return grant (Undying Malice, Feign
      // Death, Fake Your Own Death, Malakir Rebirth) is worth something only
      // for a creature about to die; the practice seat does not cast it into
      // an empty main phase, nor onto an opponent's creature.
      if (compiledSpellEffects(card).some(a => (a.effects || []).some(e => e.kind === 'targetDeathReturn'))) {
        thoughts.push(`Holding ${card.name} for a creature about to die.`);
        continue;
      }
      // EDHREC cluster 536 — an instant that is nothing but a prevention
      // shield for the turn (Ethereal Haze, Safe Passage, Shielded Passage,
      // Heal) answers damage: the practice seat does not cast it into its own
      // main phase.
      if (/\binstant\b/i.test(card.typeLine || '') && compiledSpellEffects(card).length > 0 &&
          compiledSpellEffects(card).every(a => (a.effects || []).length > 0 && a.effects.every(e => e.kind === 'combatShield' && (e.shield || e.next) && !e.untilNextTurn))) {
        thoughts.push(`Holding ${card.name} for damage to prevent.`);
        continue;
      }
      // EDHREC cluster 529 — a d20 table spell (Lae'zel's Acrobatics)
      // answers something on the stack (generateDummyResponse): it is not
      // cast into an empty main phase.
      if (rollTableSpell(card)) {
        thoughts.push(`Holding ${card.name} for something to answer.`);
        continue;
      }
      // EDHREC cluster 532 — Mnemonic Betrayal with no spell in an opponent's
      // graveyard to cast: held.
      if (compiledSpellEffects(card).some(a => (a.effects || []).some(e => e.kind === 'exileGraveyardsCast')) &&
          !opponentsOf(gameState, 'ai').some(seat => (gameState[zoneKey(seat, 'Graveyard')] || []).some(c => !/\bland\b/i.test(c.typeLine || '')))) {
        thoughts.push(`Holding ${card.name} — no opponent's graveyard holds a spell to cast.`);
        continue;
      }
      // EDHREC cluster 122 — an extra turn that ends in a loss (Final
      // Fortune) is a win-now card the practice seat cannot plan: held.
      if (compiledSpellEffects(card).some(a => (a.effects || []).some(e => e.kind === 'extraTurn' && e.loseAtEndStep))) {
        thoughts.push(`Holding ${card.name} — its extra turn ends with a lost game.`);
        continue;
      }
      // EDHREC cluster 538 — a champion with nothing to exile is sacrificed as it enters: held.
      { const champion = compileAbilities(card).find(a => a.effects?.[0]?.kind === 'champion');
        if (champion && !championCandidates(castState, 'ai', card, champion.effects[0].types).length) {
          thoughts.push(`Holding ${card.name} — nothing to champion.`);
          continue;
        } }
      if (resolutionCardId && card.instanceId !== resolutionCardId) continue;
      const escalating = escalateTapCost(card);
      const replicateIds=replicateTapCandidates(card,castState,'ai').sort((a,b)=>
        Number(!!getManaProduction(a,{staticsMap:computeStatics(castState)}))-Number(!!getManaProduction(b,{staticsMap:computeStatics(castState)}))||effectiveStats(castState,a).power-effectiveStats(castState,b).power).map(c=>c.instanceId);
      const replicateSpec=replicateTapCost(card)&&compiledSpellTargetSpec(card);
      const replicateMax=replicateTapCost(card)?Math.min(replicateIds.length,Math.max(0,
        replicateSpec?.zone==='graveyard'?zoneTargetCandidates(castState,replicateSpec,'ai').length-1:replicateIds.length)):0;
      const replicatePlans=replicateTapCost(card)?Array.from({length:replicateMax+1},(_,i)=>({tapIds:replicateIds.slice(0,replicateMax-i)})):[{}];
      const aimedDiscount = hasTargetDiscount(card);
      // A target the planned payment cannot meet once the discount is priced from it.
      const payableAt = ids => !aimedDiscount || !!planPayment({}, ids).payment?.ok;
      const planPayment = (modeSelection = {}, targetIds = []) => {
        // EDHREC cluster 550 — and a discount keyed to the target, priced from the targets planned.
        const plannedCost = striveCost(card) || (targetIds.length && aimedDiscount) ? castCostUnderPermission(card,gameState,'ai',effectiveCost(card,
          addStriveCost(card,parseManaCost(resolutionCardId ? (gameState.pendingResolutionCast?.ownCost ? card.manaCost : gameState.pendingResolutionCast?.alternativeCost || '') : card.castPermission?.free ? '' : card.manaCost),targetIds),gameState,'ai',
          // EDHREC cluster 518 — the planned targets, so a discount for targeting a creature is seen.
          targetIds.length?{targetCardIds:targetIds}:null)) : cost;
        for (const repeat of replicatePlans) for (const plan of additionalCastPlans(card, castState)) {
          const selection = { ...plan.selection, ...repeat, ...modeSelection };
          if (!castDiscardSelection(card, castState, 'ai', selection.discardIds, selection.additionalCostChoices).ok) continue;
          if (!castExileSelection(card, castState, 'ai', selection.exileIds, selection.additionalCostChoices).ok) continue;
          const additional = validateAdditionalCastPayment(card, castState, 'ai', selection);
          if (!additional.ok) continue;
          // EDHREC — a plan that chose the mana branch of an additional cost
          // ("pay {2}") pays that much more. Added after the reducers here, so
          // the planner can only OVER-estimate (a capped reducer would have
          // discounted the extra too) — it never proposes a cast the executor,
          // which folds the extra in before the reducers, then refuses.
          const addlMana = additionalCastManaCost(card, castState, 'ai', selection.additionalCostChoices, selection);
          const planCost = addlMana ? addCosts(plannedCost, addlMana) : plannedCost;
          const solveCtx = {
            battlefield: virtualBattlefield,
            graveyard:castState.aiGraveyard,reservedExileIds:castExileSelection(card,castState,'ai',selection.exileIds,selection.additionalCostChoices).ids,
            commanderIdentity: commanderIdentity(aiCommandZone),
            staticsMap: computeStatics(castState),
            allowTokenSelfSac: true, spell: card, payer: 'ai',
            life: (castState.aiLife || 0) - (additional.lifeCost || 0),
            lifeLocked: isLifeLocked(castState, 'ai'),
            reservedSacrificeIds: additional.sacrificeIds || [],
            reservedTapIds: additional.tapIds || []
          };
          let proposedX = 0;
          if (cost.x > 0) {
            // EDHREC cluster 109 — the graveyard X session (Agadeem's Awakening) is an X this seat understands.
            // EDHREC cluster 277 — and an X-count target session (Pest Infestation, Crackle, Doppelgang).
            const fixedX = fixedSpellTargetSpec(card, castState, 'ai');
            // EDHREC cluster 320 — and a fight whose pump is the X (Primal Might).
            if (!compileAbilities(card).some(a => a.effects?.some(e => e.kind === 'token' && e.xFrom?.kind === 'entryX')) &&
                !modalTargetSpecs(card)?.some(spec => spec?.max === 'X') && !cloneShapeOf(card)?.maxManaSpent && !graveyardVariableSpec(card) && !fixedX?.xCount &&
                fightSpellShape(compiledSpellEffects(card))?.power !== 'X') continue;
            proposedX = largestAffordableX(x => solveManaPayment(cost, aiManaPool, availableSources, x, solveCtx).ok);
            // Exactly X targets (Doppelgang): no more X than there are targets worth it.
            if (fixedX?.xCount && fixedX.min === 'X') proposedX = Math.min(proposedX, fixedXPicks(castState, { ...card, xValue: proposedX }, fixedX, proposedX).length);
            if (!proposedX && !cloneShapeOf(card)?.maxManaSpent) continue;
            // EDHREC cluster 132 — an X that gives an even mana value under Void Winnower: one less.
            // EDHREC cluster 522 — and one too great for the seat's lands under
            // Lavinia, Azorius Renegade: as much less as it takes.
            const refusedAt = x => printedCastTimingProblem({ ...card, xValue: x, xChosen: true }, castState, 'ai');
            while (proposedX > 1 && refusedAt(proposedX)) proposedX -= 1;
            if (refusedAt(proposedX)) continue;
          }
          const proposedPayment = solveManaPayment(planCost, aiManaPool, availableSources, proposedX, solveCtx);
          if (!proposedPayment.ok) continue;
          // EDHREC cluster 557 — an optional waterbend that would tap this
          // seat's creatures waits for its own combat to be over, as a
          // waterbend activation does (cluster 217); the plain cast is next.
          if (planCost.waterbend && castState.activePlayer === 'ai' && castWaterbendPaid(card, castState, 'ai', selection.additionalCostChoices) &&
            ['upkeep', 'draw', 'main1', 'beginCombat'].includes(normalizeStep(castState.currentPhase)) &&
            (proposedPayment.improvise || []).some(c => /\bcreature\b/i.test(virtualBattlefield.find(v => v.instanceId === c.instanceId)?.typeLine || ''))) continue;
          // EDHREC cluster 214 — buyback taken whenever it can be paid too.
          const bb = !card.castFaceDown && buybackCostOf(card);
          if (bb) {
            const withBuyback = solveManaPayment(addCosts(planCost, parseManaCost(bb)), aiManaPool, availableSources, proposedX, solveCtx);
            if (withBuyback.ok && validateAdditionalCastPayment(card, castState, 'ai', selection, { payment: withBuyback }).ok)
              return { payment: withBuyback, hostCost: addCosts(planCost, parseManaCost(bb)), solveCtx, xValue: proposedX, castChoices: { ...selection, ...giftChoiceOf(card), buyback: true, ...(card.graveyardMode?{graveyardMode:card.graveyardMode}:{}), ...(card.castFace!=null?{castFace:card.castFace}:{}) } };
          }
          // EDHREC cluster 516 — and the kick, whenever it pays, for a spell
          // whose kicked form takes a whole board (Galadriel's Dismissal).
          // EDHREC cluster 537 — and for every kick the engine reads (kickRead):
          // both printed kickers when both pay, else the first that does.
          for (const kicked of !card.castFaceDown && (kickedBoardSpell(card) || kickRead(card)) ? kickPlans(card) : []) {
            const kick = getKickerCost({ ...card, kickedWith: kickedWithFor(card, kicked) });
            const withKick = solveManaPayment(addCosts(planCost, kick), aiManaPool, availableSources, proposedX, solveCtx);
            if (withKick.ok && validateAdditionalCastPayment(card, castState, 'ai', selection, { payment: withKick }).ok)
              return { payment: withKick, hostCost: addCosts(planCost, kick), solveCtx, xValue: proposedX, castChoices: { ...selection, ...giftChoiceOf(card), kicked, ...(card.castFace!=null?{castFace:card.castFace}:{}) } };
          }
          const paid = validateAdditionalCastPayment(card, castState, 'ai', selection, { payment: proposedPayment });
          if (!paid.ok || (additional.lifeCost > 0 && paid.remainingLife <= 0)) continue;
          return { payment: proposedPayment, hostCost: planCost, solveCtx, xValue: proposedX, castChoices: { ...selection, ...giftChoiceOf(card), ...(card.graveyardMode?{graveyardMode:card.graveyardMode}:{}), ...(card.castFace!=null?{castFace:card.castFace}:{}) } };
        }
        return { payment: null, xValue: 0, castChoices: { ...giftChoiceOf(card), ...(card.castFace!=null?{castFace:card.castFace}:{}) } };
      };
      // One mode pays no escalate cost. This is only an initial mana check;
      // the actual subset and every tap are planned jointly below.
      // EDHREC cluster 130 — a mode-counted additional cost (escalate, spree,
      // entwine) is priced with one mode first; more are added below.
      // EDHREC cluster 530 — a spree is priced first with its cheapest mode,
      // so a card whose first mode is its dearest is still considered.
      const spreeCosts = spreeModalOf(card)?.modeCosts?.map(c => totalManaCost(parseManaCost(c))) || [];
      const cheapestMode = spreeCosts.length ? spreeCosts.indexOf(Math.min(...spreeCosts)) : 0;
      // (A Season's budget of modes is named with the cast too, and costs nothing more.)
      let { payment, xValue, castChoices, hostCost, solveCtx: hostSolveCtx } = planPayment(escalating || escalateManaCost(card) || escalateDiscardCost(card) || spreeModalOf(card) || (entwineManaCost(card) && soleModalClause(card)) || soleModalClause(card)?.budget ? { chosenModes: [cheapestMode] } : {});
      if (payment?.ok && wastedSpell(card)) continue;
      if (payment?.ok) {
        chosenHostPlan = { card, hostCost: hostCost || cost, solveCtx: hostSolveCtx || { battlefield: virtualBattlefield, graveyard: castState.aiGraveyard, life: castState.aiLife || 0, lifeLocked: isLifeLocked(castState, 'ai') } };
        if (groupedTargetSpecs(card)) {
          const targetGroups=chooseGroupedTargets(gameState,card,'ai');
          if (!targetGroups.length) continue;
          actions.push({type:'CAST_SPELL',cardId:card.instanceId,targetGroups,...castChoices});
          thoughts.push(spellSlots(card) ? `Casting ${card.name} at ${targetGroups.length} target(s).` : `Casting ${card.name} to return graveyard cards.`);
          break;
        }
        // EDHREC cluster 109 — the graveyard X session (Agadeem's Awakening):
        // at the largest affordable X, one creature card per mana value from
        // X down; nothing worth returning holds the spell.
        if (graveyardVariableSpec(card)) {
          const ids=graveyardVariablePicks(gameState,card,'ai',xValue);
          if (!ids.length) continue;
          // Victimize's two come back only for a sacrificed creature.
          if (/^Sacrifice a creature\b/i.test(graveyardVariableSpec(card).rest||'') && !(gameState.aiBattlefield||[]).some(c=>/\bcreature\b/i.test(c.typeLine||''))) continue;
          actions.push({type:'CAST_SPELL',cardId:card.instanceId,targetCardIds:ids,xValue,...castChoices});
          thoughts.push(`Casting ${card.name}${graveyardVariableSpec(card).count>0?'':` for X=${xValue}`} to return ${ids.length} card(s).`);
          break;
        }
        // EDHREC cluster 277 — an X-count session: X was planned above, the targets by action.
        const fixedXSpec = fixedSpellTargetSpec({ ...card, xValue }, gameState, 'ai');
        if (fixedXSpec?.xCount) {
          const ids = fixedXPicks(gameState, { ...card, xValue }, fixedXSpec, xValue).slice(0, fixedXSpec.max);
          if (!xValue || ids.length < fixedXSpec.min) continue;
          actions.push({ type: 'CAST_SPELL', cardId: card.instanceId, targetCardIds: ids, xValue, ...castChoices });
          thoughts.push(`Casting ${card.name} for X=${xValue} at ${ids.length} target(s).`);
          break;
        }
        const fixedTargets = fixedSpellTargetSpec(card, gameState, 'ai');
        // EDHREC cluster 346 — several target players (Singularity Rupture,
        // Scheming Symmetry, Call the Coppercoats), by the abilities' policy;
        // strive's extra targets only while they are paid for, and a spell
        // that would aim at no one held unless it does something first.
        if (fixedTargets?.playersOnly) {
          const many = spellTargetPlayersEach(card);
          const ids = playersEachPicks(gameState, 'ai', many, fixedTargetCandidates(gameState, card, 'ai').map(c => c.instanceId));
          if (!ids) continue;
          while (ids.length > Math.max(1, many.min) && !planPayment({}, ids).payment?.ok) ids.pop();
          if (!ids.length && !many.pre?.length) continue;
          actions.push({ type: 'CAST_SPELL', cardId: card.instanceId, targetCardIds: ids, ...castChoices });
          thoughts.push(`Casting ${card.name} at ${ids.length ? ids.map(s => s.toUpperCase()).join(', ') : 'no players'}.`);
          break;
        }
        if (fixedTargets) {
          const ownIds = new Set(virtualBattlefield.map(c=>c.instanceId));
          if (fixedTargets.action === 'exchangeControl') {
            const cands = fixedTargetCandidates(gameState, card, 'ai');
            const ownLand = cands.find(c => ownIds.has(c.instanceId));
            const oppLand = cands.filter(c => !ownIds.has(c.instanceId)).sort((a, b) => (b.cmc || 0) - (a.cmc || 0))[0];
            if (!ownLand || !oppLand) continue;
            actions.push({ type: 'CAST_SPELL', cardId: card.instanceId, targetCardIds: [ownLand.instanceId, oppLand.instanceId], ...castChoices });
            thoughts.push(`Casting ${card.name} to exchange "${ownLand.name}" and "${oppLand.name}".`);
            break;
          }
          const friendly = ['grantAttackToken','counter'].includes(fixedTargets.action)||(fixedTargets.action==='grantKeywords'&&!fixedTargets.keywords.includes('cantBlock'));
          // EDHREC cluster 521 — a spell among the candidates (Commit's) is judged by its controller.
          const ranked = fixedTargetCandidates(gameState,card,'ai').filter(c=>fixedTargets.zone==='stack'||c.onStack ? c.owner!=='ai' : friendly ? ownIds.has(c.instanceId) && !c.tapped && !c.summoningSickness : !ownIds.has(c.instanceId))
            .sort((a,b)=>(b.cmc||0)-(a.cmc||0));
          // EDHREC cluster 276 — for each opponent, that opponent's biggest one.
          // EDHREC cluster 428 — and "controlled by different players" (Run Away Together).
          const ids = (fixedTargets.perOpponent || fixedTargets.distinctControllers ? onePerController(ranked.map(c=>({...c,owner:seatOfPermanent(gameState,c.instanceId)}))) : ranked)
            .slice(0,fixedTargets.max).map(c=>c.instanceId);
          if (fixedTargets.perOpponent && !ids.length) continue;
          if (friendly) {
            while (ids.length && !planPayment({},ids).payment?.ok) ids.pop();
            if (!ids.length) continue;
          }
          if (ids.length < fixedTargets.min || fixedTargets.zone==='stack'&&!ids.length) continue;
          actions.push({type:'CAST_SPELL',cardId:card.instanceId,targetCardIds:ids,...castChoices});
          thoughts.push(`Casting ${card.name} at ${ids.length} ${friendly ? 'friendly' : 'opposing'} ${fixedTargets.zone==='stack'?'spells':'permanents'}.`);
          break;
        }
        // EDHREC — a fight spell (Bridgeworks Battle, Prey Upon): both targets by
        // policy, or hold — a pump with no kill is not worth the card.
        if (sequencedSpellTargetSpecs(card)) {
          // EDHREC cluster 320 — Primal Might's pump is the X it is cast for.
          const fightIds = aiFightSpellTargets(gameState, 'ai', { ...card, xValue });
          if (!fightIds || !payableAt(fightIds)) continue;
          actions.push({type:'CAST_SPELL',cardId:card.instanceId,targetCardIds:fightIds,targetCardId:fightIds[0],...(xValue ? { xValue } : {}),...castChoices});
          thoughts.push(`Casting ${card.name} to fight.`);
          break;
        }
        if (bestowCostOf(card) && !resolutionCardId && !card.castPermission?.free && !putAside({ ...castOf(card), bestow: true })) {
          const aura = bestowCard(card), statics = computeStatics(gameState);
          const host = virtualBattlefield.find(c => !c.summoningSickness && !c.phasedOut &&
            canEnchant(aura, c, statics, { state: gameState, auraController: 'ai', hostController: 'ai' }) &&
            canTarget(aura, 'ai', c, 'ai', statics, 'spell'));
          const bestowCost = castCostUnderPermission(aura, gameState, 'ai', effectiveCost(aura, bestowCostOf(card), gameState, 'ai'));
          if (host && solveManaPayment(bestowCost, aiManaPool, availableSources, 0, {
            battlefield: virtualBattlefield, staticsMap: statics, allowTokenSelfSac: true, spell: aura,
            commanderIdentity: commanderIdentity(aiCommandZone)
          }).ok) {
            actions.push({ type: 'CAST_SPELL', cardId: card.instanceId, bestow: true, targetCardId: host.instanceId, ...castChoices });
            thoughts.push(`Bestowing ${card.name} on ${host.name}.`);
            break;
          }
        }
        // 0.4.0 W5 — hold up mana. Keeping a Counterspell (W4) is only half
        // of it; an opponent that then taps out for a creature is holding a
        // counter it cannot cast. Cheaper candidates were tried first, so
        // declining here still leaves room to develop on a later loop.
        const holdUp = shouldHoldUp(gameState, 'ai', payment, availableSources, card.instanceId);
        // Both can be paid when the right sources stay untapped: the cast names them.
        const spareIds = holdUp.hold ? sourcesToSpare(gameState, 'ai', holdUp.held, availableSources, ids => solveManaPayment(chosenHostPlan.hostCost, aiManaPool, availableSources, xValue || 0,
          { ...chosenHostPlan.solveCtx, reservedTapIds: [...(chosenHostPlan.solveCtx.reservedTapIds || []), ...ids] }).ok) : null;
        if (holdUp.hold && !spareIds) {
          thoughts.push(`Not casting ${card.name} — ${holdUp.reason}.`);
          continue;
        }
        if (spareIds) castChoices = { ...castChoices, spareIds };
        // 0.5.2 — a MODAL spell must be cast with modes and per-mode targets
        // or it resolves choosing nothing (six mana for a blank Casualties of
        // War, every practice game). Pick every mode that needs no target or
        // has a legal target, biggest threats first. Each mode can target the
        // same object when it meets both criteria (CR 115.3). Skip when
        // that yields nothing.
        const modal = soleModalClause(card);
        if (modal) {
          const { min, max } = modalChoiceRange(modal, gameState, 'ai');
          const specs = modalTargetSpecs(card) || [];
          const modalStatics = computeStatics(gameState);
          // 0.7.15 ZL — THE SIDE COMES FROM THE MODE, not from an assumption.
          //
          // This used to be one array called `threats`, built from
          // `playerBattlefield` unconditionally, before anything had looked at
          // what the mode DOES. Boros Charm mode 2 — "target creature gains
          // double strike" — is spec-legal on the player's creature and would
          // hand it to them; printed order was the only thing keeping it out of
          // reach, which is not a guard. `aimOrder` reads the compiled atom's
          // polarity and puts the right board first. It never REMOVES a side,
          // so a gift with no own-side target still falls through to the
          // opponent and `modeVeto` refuses it with a stated reason — the
          // 0.7.14 backstop doing exactly what it was built for, rather than
          // the candidate silently disappearing.
          //
          // `canTarget` joins it here, and that is the half with a LIVE bug
          // rather than a latent one: this loop never checked it while
          // `aiValidation` does, so the two disagreed. Measured — the AI
          // holding Rip Apart against a hexproof artifact and a plain one aimed
          // at the hexproof, the validator rejected the whole cast, and the
          // turn was wasted with a legal target sitting next to it.
          //
          // 3C — `aimSeats` answers in SEAT IDS: every live opponent's board
          // where `aimFieldKeys` said "the player's", so a pod's removal reaches
          // all three tables and `canTarget` is asked about the real seat.
          // EDHREC cluster 135 — a player mode that helps its target (a loot, a
          // Treasure, "draws three") aims at the seat itself; "for each card in
          // target opponent's hand" at the opponent holding the most.
          // EDHREC cluster 530 — a Season's mode bought again aims past what
          // its earlier copies took (`skip`): two exiles, two permanents.
          const aimAt = (spec, i, skip = new Set()) => spec.zone === 'players' && (spec.beneficialTarget || modal.modes[i].effects.some(e => e.kind === 'playerCreatureCounters'))
            ? zoneTargetCandidates(gameState,spec,'ai').filter(c => c.instanceId === 'ai').map(c => ({card:c,side:'ai'}))[0]
            : spec.zone === 'players' && spec.preferHandSize
            ? zoneTargetCandidates(gameState,spec,'ai').filter(c => c.owner !== 'ai')
              .sort((a, b) => (gameState[zoneKey(b.instanceId,'Hand')] || []).length - (gameState[zoneKey(a.instanceId,'Hand')] || []).length)
              .map(c => ({card:c,side:c.owner}))[0]
            // EDHREC cluster 514 — a card back to its owner's hand (Naya
            // Charm): the seat's own, the most expensive first.
            : spec.zone === 'graveyard' && spec.beneficialTarget
            ? zoneTargetCandidates(gameState,{...spec,ownSideOnly:true},'ai').filter(c => !skip.has(c.instanceId)).sort((a, b) => (b.cmc || 0) - (a.cmc || 0)).map(c => ({card:c,side:'ai'}))[0]
            // EDHREC cluster 536 — a shield mode on any target (Healing Salve):
            // what is about to die, else the seat's own face.
            : spec.shieldTarget
            ? [protectionAim(gameState,'ai',zoneTargetCandidates(gameState,spec,'ai'))].filter(Boolean).map(c => ({card:c,side:c.owner}))[0]
            : (['graveyard','players','damageTargets','spellOrPermanent'].includes(spec.zone) || (spec.zone === 'stack' && spec.counterFilter))
            ? zoneTargetCandidates(gameState,spec,'ai').filter(c => c.owner !== 'ai')
              .filter(c => !changeTargetSpec(modal.modes[i])||protectiveChangeTarget(gameState,gameState.stack.find(item=>item.instanceId===c.instanceId),'ai'))
              .filter(c => !opponentImpulseChoice(modal.modes[i]) || (gameState[zoneKey(c.instanceId,'Library')] || []).length)
              .map(c => ({card:c,side:c.owner}))[0]
            : aimSeats(spec, modal.modes?.[i]?.effects, 'ai', gameState)
            .flatMap(seat => [...(gameState[zoneKey(seat, 'Battlefield')] || [])]
              .sort((a, b) => getStats(b).power - getStats(a).power)
              .map(c => ({ card: c, side: seat })))
            // Biggest first WITHIN each side: the best thing to buff and the
            // best thing to neutralise are the same creature.
            .find(({ card: c, side }) => !skip.has(c.instanceId) && spec.legal(c, modalStatics, gameState)
              && canTarget(card, 'ai', c, side, modalStatics));
          // 0.7.14 — EVERY viable mode is collected first, then RANKED by what
          // it would actually do to the board. This used to take the modes in
          // printed order and stop at `max`, which was accidentally right for
          // every untargeted mode the engine served before 0.7.13 (all of them
          // own-side upside) and visibly wrong for the two that followed:
          // Cleansing Nova, whose first mode is a SYMMETRIC wipe the AI would
          // happily point at its own better board, and Rip Apart, whose first
          // mode emits nothing at all without a target and burned two mana a
          // turn on it. See services/modeChoice.js for why ranking simulates
          // rather than counts.
          const viable = [];
          specs.forEach((spec, i) => {
            // EDHREC cluster 257 — a targeted wheel (Collective Defiance)
            // trades a hand for as many cards: no gain this seat can judge.
            if (modeAdapterShape(modal.modes[i])?.kind === 'wheel') return;
            if (!spec) { viable.push({ index: i, targetId: null }); return; }
            // EDHREC cluster 509 — a fight mode: the fight spell's pair policy
            // (a kill its creature survives), or the mode is not viable.
            if (spec.slots) {
              const fight = modeAdapterShape(modal.modes[i])?.kind === 'fight' && aiFightPair(gameState, 'ai', card, modeAdapterShape(modal.modes[i]).e, spec.slots, modalStatics);
              if (fight) viable.push({ index: i, targetIds: fight });
              // Two targets of one mode (Hull Breach): an opponent's best for each, or the mode is not viable.
              else if (modeAdapterShape(modal.modes[i])?.kind === 'eachTarget') {
                const ids = spec.slots.reduce((picked, slot) => [...picked, zoneTargetCandidates(gameState, { ...slot, sourceCard: card }, 'ai')
                  .filter(c => !picked.includes(c.instanceId) && !(gameState.aiBattlefield || []).some(own => own.instanceId === c.instanceId)).sort((a, b) => (b.cmc || 0) - (a.cmc || 0))[0]?.instanceId], []);
                if (ids.every(Boolean)) viable.push({ index: i, targetIds: ids });
              }
              return;
            }
            // EDHREC cluster 514 — several target players (Thraben Charm's
            // graveyards): the several-players policy, its opponents.
            if (spec.zone === 'players' && spec.max !== undefined) {
              const many = modeAdapterShape(modal.modes[i])?.e;
              const ids = many?.kind === 'targetPlayersEach' ? playersEachPicks(gameState, 'ai', many, zoneTargetCandidates(gameState, spec, 'ai').map(c => c.instanceId), modalStatics) : null;
              if (ids) viable.push({ index: i, targetIds: ids });
              return;
            }
            // "… to each of one or two targets": somebody else's, as for one.
            if (spec.zone === 'damageTargets' && spec.max !== undefined) {
              const ids = zoneTargetCandidates(gameState, spec, 'ai').filter(c => c.owner !== 'ai').slice(0, spec.max).map(c => c.instanceId);
              if (ids.length >= spec.min) viable.push({ index: i, targetIds: ids });
              return;
            }
            if (spec.max !== undefined) {
              const ids = aimSeats(spec,modal.modes[i].effects,'ai',gameState).flatMap(side => (gameState[zoneKey(side,'Battlefield')] || [])
                .filter(c => !c.phasedOut && spec.legal(c,modalStatics,gameState) && canTarget(card,'ai',c,side,modalStatics)))
                .sort((a,b)=>(b.cmc||0)-(a.cmc||0)).slice(0,spec.max==='X'?xValue:spec.max).map(c=>c.instanceId);
              // EDHREC cluster 277 — exactly X: fewer than X candidates is no mode.
              if(ids.length<(spec.min==='X'?xValue:spec.min??0))return;
              viable.push({index:i,targetIds:ids}); return;
            }
            const earlier = modal.budget ? new Set(viable.filter(v => v.targetId && modal.modes[v.index].repeatOf === modal.modes[i].repeatOf).map(v => v.targetId)) : undefined;
            const target = aimAt(spec, i, earlier);
            if (!target) return;
            viable.push({ index: i, targetId: target.card.instanceId });
          });

          // EDHREC cluster 530 — a sequenced modal's steps are answered by
          // policy in the trial (a human at the table is never asked by it).
          const allowed = allowedModes(gameState, viable.map(v => ({
            ...v,
            mutations: modalMutations(modal, [v.index],
              { controller: 'ai', sourceCard: {...card,xValue}, state: gameState, targetId: v.targetId, targetIds:v.targetIds, policySearch: true })
          })), 'ai', modal.sequence ? { answerByPolicy: true } : {});

          // PRINTED ORDER IS PRESERVED — this is a veto, not a ranking. A mode
          // is only reached when every mode before it was refused for a stated
          // reason. 0.7.15 ZL: printed order is no longer what protects the
          // landmines it used to hide. Boros Charm's "target creature gains
          // double strike" is now AIMED CORRECTLY — at the AI's own board —
          // so reaching it is safe rather than merely unlikely; Rakdos Charm's
          // "each creature deals 1 damage to its controller" is untargeted and
          // still rests on the veto, which refuses it when it is self-harming.
          // Decision effects have no speculative mutation batch. Their
          // continuation is useful when the selected library has a card.
          // EDHREC cluster 130 — an edict mode is worth it when an opponent has
          // something it would sacrifice; a counter-unless-pay mode when it has
          // a spell to aim at.
          const edictBites = mode => { const ks = soleKeepSacrifice(mode);
            return !!ks && opponentsOf(gameState, 'ai').some(seat => sacrificePool(gameState[zoneKey(seat, 'Battlefield')], ks.filter || 'creature', { nontoken: !!ks.nontoken, staticsMap: modalStatics }).length > 0); };
          const decisionChoices = viable.filter(v => (opponentImpulseChoice(modal.modes[v.index]) &&
            (gameState[zoneKey(v.targetId,'Library')] || []).length > 0)||
            changeTargetSpec(modal.modes[v.index])&&protectiveChangeTarget(gameState,gameState.stack.find(item=>item.instanceId===v.targetId),'ai')||
            edictBites(modal.modes[v.index]) || (soleCounterUnlessPay([modal.modes[v.index]]) && !!v.targetId));
          let picked = [...allowed, ...decisionChoices].sort((a,b)=>a.index-b.index).slice(0, max);
          // EDHREC cluster 115 — a mana escalate or a spree charges per mode; the practice seat casts one mode.
          // EDHREC cluster 257 — and a discard escalate: no card is thrown away for a second mode.
          if (escalateManaCost(card) || escalateDiscardCost(card) || spreeModalOf(card)) picked = picked.slice(0, 1);
          // EDHREC cluster 530 — a sequenced modal (a mode that chooses as it
          // happens, a Season's budget of modes) is weighed as a whole: the
          // dearest mode first — a spree's by its added mana, a Season's by its
          // pawprints, a first copy before a second — each kept while the set
          // fits the budget (and, for a spree, the mana this seat has) and
          // leaves the board better than without it (modeChoice.js).
          if (modal.sequence) {
            const priceOf = p => modal.budget ? modal.modes[p.index].price : totalManaCost(parseManaCost(modal.modeCosts?.[p.index] || ''));
            const copyOf = p => modal.modes.slice(0, p.index).filter(m => m.repeatOf !== undefined && m.repeatOf === modal.modes[p.index].repeatOf).length;
            const targetsOf = list => Object.fromEntries(list.filter(p => p.targetIds || p.targetId).map(p => [p.index, p.targetIds || p.targetId]));
            picked = sequencedModes(gameState, [...viable].sort((a, b) => (copyOf(a) - copyOf(b)) || (priceOf(b) - priceOf(a)) || (a.index - b.index)), 'ai', {
              ctx: { answerByPolicy: true },
              mutationsFor: list => sequencedModeMutations(modal, list.map(p => p.index), { controller: 'ai', sourceCard: { ...card, xValue } }, targetsOf(list)),
              // A spree's modes, and an entwine paid to take every mode, cost mana.
              fits: list => list.length <= max && modalBudgetLegal(modal, list.map(p => p.index)) &&
                (!(spreeModalOf(card) || entwineManaCost(card)) || !!planPayment({ chosenModes: list.map(p => p.index) }).payment?.ok) });
          }
          // EDHREC cluster 130 — entwine is not paid by the practice seat: its printed count.
          if (entwineManaCost(card) && !modal.sequence) picked = picked.slice(0, Number.isInteger(modal.choose) ? modal.choose : 1);
          // EDHREC cluster 130 — a Confluence's copies are judged TOGETHER: three
          // "1 damage to each creature" can wipe the seat's own board though one
          // alone does not. The last copy goes while the whole is self-harm.
          if (modal.repeatModes) {
            const together = list => modalMutations(modal, list.map(p => p.index),
              { controller: 'ai', sourceCard: { ...card, xValue }, state: gameState, targetId: list.find(p => p.targetId)?.targetId },
              Object.fromEntries(list.filter(p => p.targetId).map(p => [p.index, p.targetId])));
            const pool = [...allowed, ...decisionChoices].sort((a, b) => a.index - b.index);
            let set = picked.slice();
            for (let guard = 0; guard < 12 && set.length; guard++) {
              const veto = modeVeto(gameState, together(set), 'ai');
              if (!veto.blank && !veto.selfHarm) break;
              const byGroup = modal.modes[set[set.length - 1].index].repeatOf;
              const dropAt = set.map(p => modal.modes[p.index].repeatOf).lastIndexOf(byGroup);
              set = set.filter((_, i) => i !== dropAt);
              const refill = pool.find(p => !set.includes(p) && modal.modes[p.index].repeatOf !== byGroup);
              if (refill && set.length < Math.max(1, min)) set = [...set, refill].sort((a, b) => a.index - b.index);
            }
            picked = set;
          }
          if (escalating) {
            const useful = picked;
            picked = [];
            const manaTaps = new Set(payment.tapPlan.filter(t => !t.preFloated).map(t => t.instanceId));
            modes: for (let count = useful.length; count >= Math.max(1, min); count--) {
              for (const subset of combinations(useful, count)) {
                const chosenModes = subset.map(p => p.index);
                const taps = castTapSelection(card, castState, 'ai', null, null, { chosenModes });
                if (!taps.ok) continue;
                const ranked = [...taps.candidates].sort((a,b) =>
                  Number(manaTaps.has(a.instanceId)) - Number(manaTaps.has(b.instanceId)) ||
                  Number(!a.summoningSickness) - Number(!b.summoningSickness) ||
                  effectiveStats(castState,a).power - effectiveStats(castState,b).power);
                for (const creatures of combinations(ranked, taps.count)) {
                  const planned = planPayment({ chosenModes, tapIds: creatures.map(c => c.instanceId) });
                  if (!planned.payment?.ok) continue;
                  ({ xValue, castChoices } = planned);
                  picked = subset;
                  break modes;
                }
              }
            }
          }
          const chosenModes = picked.map(p => p.index);
          const targetCardIds = picked.flatMap(p => p.targetIds || (p.targetId ? [p.targetId] : []));
          if (chosenModes.length < Math.max(1, min)) {
            // Every mode was evaluated and found blank or self-harming. Casting
            // anyway is the original 0.5.2 bug (a six-mana Casualties of War
            // that chose nothing); the card keeps until the board changes.
            const why = allowed.length === 0 && viable.length > 0
              ? (viable.length === 1 ? 'its only mode' : 'no mode')
              : 'no legal mode';
            thoughts.push(`Holding ${card.name} — ${why} would help right now.`);
            continue;
          }
          // EDHREC cluster 257 — the first price check named mode 0 (a
          // mode-counted cost is priced with one mode); the cast names the
          // modes chosen, and is priced again when they differ. Its
          // castChoices used to carry `chosenModes: [0]` over the real ones,
          // so a cast whose first useful mode was another was cast as mode 0
          // with that mode's target, and refused.
          if (!escalating && Array.isArray(castChoices?.chosenModes) && castChoices.chosenModes.join() !== chosenModes.join()) {
            const planned = planPayment({ chosenModes });
            if (!planned.payment?.ok) { thoughts.push(`Holding ${card.name} — its chosen modes cost more than this seat can pay.`); continue; }
            ({ xValue, castChoices } = planned);
          }
          actions.push({ type: 'CAST_SPELL', cardId: card.instanceId, ...castChoices, ...(spareIds ? { spareIds } : {}), chosenModes, targetCardIds, ...(cost.x>0?{xValue}:{}) });
          thoughts.push(`Casting ${card.name} (${totalManaCost(cost)} mana), ${chosenModes.length} mode(s).`);
          break;
        }
        // 0.7.0 P3 — an AURA must be cast AT something. Without a
        // `targetCardId`, `attachAuraOnResolve` falls through to
        // `return card; // no/vanished target: enters unattached`, and
        // `sweepOrphanedAuras` filters on `attachedTo` being set — so an Aura
        // that was NEVER attached is not orphaned by that test and is never
        // swept. It sat on the AI's battlefield for the rest of the game,
        // granting nothing, enchanting nothing, and impossible to remove.
        // The player's path has always forced the choice; the AI equips
        // correctly through its own inline branch. Auras had no second chance.
        // EDHREC — a reanimation Aura (Animate Dead): the best creature card in any graveyard, or hold.
        if (isAura(card) && enchantScope(card) === 'graveyard') {
          const target = aiGraveyardAuraTarget(gameState);
          if (!target) { thoughts.push(`Holding ${card.name} — no creature card in a graveyard.`); continue; }
          // EDHREC cluster 550 (review) — and its price, should it fall for what it targets.
          if (!payableAt([target.instanceId])) continue;
          actions.push({ type: 'CAST_SPELL', cardId: card.instanceId, targetCardId: target.instanceId, ...castChoices });
          thoughts.push(`Casting ${card.name} on ${target.name} in a graveyard.`);
          break;
        }
        if (isAura(card) && enchantScope(card) !== 'player') {
          // EDHREC cluster 550 (review) — a host the seat can pay for (Swampsnare Trap's discount for a flier).
          const host = bestAuraHost(gameState, card, c => payableAt([c.instanceId]));
          if (!host) {
            // HOLD it. Casting anyway and letting it enter unattached is the
            // bug this fixes, with a target picker bolted on.
            thoughts.push(`Holding ${card.name} — nothing legal to enchant.`);
            continue;
          }
          actions.push({ type: 'CAST_SPELL', cardId: card.instanceId, targetCardId: host.instanceId, ...castChoices });
          thoughts.push(`Casting ${card.name} (${totalManaCost(cost)} mana) on ${host.name}.`);
          break;
        }
        // EDHREC cluster 137 — a spell sized by a count: held at a count of
        // zero (its own draw aside), a shrink held unless it kills more of
        // theirs (Mutilate, Olivia's Wrath), a pump sized by a count or a
        // doubled power (Bulk Up, Fists of Flame) cast in the seat's own
        // turn before combat, on a creature that can attack.
        const countedEffects = compiledSpellEffects(card).flatMap(a => a.effects || []);
        const sizedPump = sizedPumpOf(countedEffects);
        {
          if (countOnlyZero(countedEffects, gameState, card)) { thoughts.push(`Holding ${card.name} — X is 0 right now.`); continue; }
          if (sizedPump?.kind === 'massPump' && isShrink(sizedPump) && massShrinkWorth(gameState, sizedPump, card) < 1) {
            thoughts.push(`Holding ${card.name} — it would not kill more of their creatures than mine.`); continue;
          }
          if (sizedPump && !isShrink(sizedPump) && !(gameState.activePlayer === 'ai' &&
            ['main1', 'beginCombat'].includes(normalizeStep(gameState.currentPhase)) && attackReady(gameState, sizedPump.kind === 'doublePower'))) {
            thoughts.push(`Holding ${card.name} for its own attack.`); continue;
          }
        }
        // EDHREC cluster 516 — cast in this seat's own main phase, so what
        // phases out cannot block this turn's attack (kickedBoardAim).
        // Kicked with no opposing player to aim at, it falls back to one creature.
        if (kickedBoardSpell(card)) {
          const { kicked, ...choices } = castChoices, kick = !!kicked && !!kickedBoardAim(gameState, card, true);
          const aim = kickedBoardAim(gameState, card, kick);
          if (!aim) continue;
          actions.push({ type: 'CAST_SPELL', cardId: card.instanceId, targetCardId: aim, ...choices, ...(kick ? { kicked: true } : {}) });
          thoughts.push(`Casting ${card.name}${kick ? ' kicked' : ''}.`);
          break;
        }
        const singleSpec=compiledSpellTargetSpec(card);
        // A player or a graveyard card read from the printed words alone is chosen as the spell resolves.
        // Damage is not: with no target named it went nowhere (Lightning Helix).
        if(singleSpec?.printed&&['players','damageTargets','graveyard'].includes(singleSpec.zone)){
          const candidates=zoneTargetCandidates(gameState,{...singleSpec,sourceCard:card},'ai');
          if(!candidates.length)continue;
          const burnt=singleSpec.zone==='damageTargets'&&singleSpec.min!==0?burnTarget(gameState,candidates):null;
          if(singleSpec.zone==='damageTargets'&&singleSpec.min!==0&&!burnt)continue;
          actions.push({ type: 'CAST_SPELL', cardId: card.instanceId,...(burnt?{targetCardId:burnt.instanceId}:{}),...(cost.x>0?{xValue}:{}),...castChoices });
          thoughts.push(`Casting ${card.name} (${totalManaCost(cost)} mana).`);
          break;
        }
        // EDHREC — the target-power sweep (Chandra's Ignition): its own
        // creature by policy, and only when the sweep kills more than it costs.
        if(singleSpec&&targetPowerSweepShape(compiledSpellEffects(card))){
          const sweepId=aiPowerSweepTarget(gameState,'ai',card);
          if(!sweepId)continue;
          actions.push({type:'CAST_SPELL',cardId:card.instanceId,targetCardId:sweepId,...castChoices});
          thoughts.push(`Casting ${card.name} to sweep the board.`);
          break;
        }
        if(ownBlink(card)){
          const target=blinkForValue(gameState,card);
          if(!target){thoughts.push(`Holding ${card.name} for a creature to save.`);continue;}
          actions.push({type:'CAST_SPELL',cardId:card.instanceId,targetCardId:target.instanceId,...castChoices});
          thoughts.push(`Casting ${card.name} on ${target.name}, which enters again.`);
          break;
        }
        if(singleSpec&&(!singleSpec.zone||singleSpec.zone==='battlefield')){
          const polarity=aimedPolarity(compiledSpellEffects(card).flatMap(a=>a.effects));
          const target=zoneTargetCandidates(gameState,{...singleSpec,zone:'battlefield',sourceCard:card},'ai')
            .filter(c=>(!singleSpec.ownSideOnly||c.owner==='ai')&&
              (polarity===POLARITY.HARM?c.owner!=='ai':polarity===POLARITY.GIFT?c.owner==='ai':true))
            // EDHREC cluster 137 — a sized pump goes on a creature that attacks.
            .filter(c=>!sizedPump||isShrink(sizedPump)||attackReadyCard(gameState,c))
            // EDHREC cluster 550 — only a target the seat can pay for, its discount priced from it.
            .filter(c=>payableAt([c.instanceId]))
            .sort((a,b)=>effectiveStats(gameState,b).power-effectiveStats(gameState,a).power||(b.cmc||0)-(a.cmc||0))[0];
          if(!target)continue;
          actions.push({type:'CAST_SPELL',cardId:card.instanceId,targetCardId:target.instanceId,...castChoices});
          thoughts.push(`Casting ${card.name} targeting ${target.name}.`);
          break;
        }
        if(compiledSpellTargetSpec(card)?.zone==='damageTargets'){
          const candidates=zoneTargetCandidates(gameState,compiledSpellTargetSpec(card),'ai');
          // EDHREC cluster 140 — damage sized by the creature it sacrificed
          // (Fling) goes at the opponent it finishes, as additionalCastPlans
          // chose it.
          const given=costSizedDamage(card)?(gameState.aiBattlefield||[]).find(c=>c.instanceId===castChoices.sacrificeIds?.[0]):null;
          // EDHREC cluster 536 — a shield on any target (Bandage) goes on what is about to die, else on the seat's own face.
          const target=compiledSpellTargetSpec(card).shieldTarget?protectionAim(gameState,'ai',candidates)
            :costSizedDamage(card)?(given&&lethalDamageTarget(gameState,card,sacrificedSize(compiledSpellEffects(card).flatMap(a=>a.effects||[]),gameState,given)))
            :candidates.find(c=>c.isPlayerTarget&&c.instanceId!=='ai')||candidates.find(c=>c.owner!=='ai');
          if(!target)continue;
          actions.push({type:'CAST_SPELL',cardId:card.instanceId,targetCardId:target.instanceId,...castChoices});
        } else if (compiledSpellTargetSpec(card)?.zone==='graveyard') {
          // EDHREC cluster 550 (review) — the first the seat can pay for, should the spell's price fall for what it targets.
          // A card it exiles is an opponent's, the dearest first.
          const exiles=compiledSpellEffects(card).some(a=>(a.effects||[]).some(e=>e.kind==='exileTarget'));
          const pile=zoneTargetCandidates(gameState,compiledSpellTargetSpec(card),'ai');
          const target=(exiles?pile.filter(c=>c.owner!=='ai').sort((a,b)=>(b.cmc||0)-(a.cmc||0)):pile).find(c=>payableAt([c.instanceId]));
          if(!target)continue;
          actions.push({type:'CAST_SPELL',cardId:card.instanceId,targetCardId:target.instanceId,...castChoices});
        } else if (compiledSpellTargetSpec(card)?.extraTurn) {
          // EDHREC cluster 122 — "Target player takes an extra turn": itself.
          if (!zoneTargetCandidates(gameState, compiledSpellTargetSpec(card), 'ai').some(c => c.instanceId === 'ai')) continue;
          actions.push({ type: 'CAST_SPELL', cardId: card.instanceId, targetCardId: 'ai', ...castChoices });
        } else if (compiledSpellTargetSpec(card)?.targetPlayerWipe) {
          // EDHREC cluster 139 — Settle the Wreckage exiles ATTACKING
          // creatures: in this seat's own main phase nothing of theirs attacks,
          // so it waits for the response window of an opponent's combat.
          thoughts.push(`Holding ${card.name} for an opponent's attack.`);
          continue;
        } else if (compiledSpellTargetSpec(card)?.chosenTypeDrawLose) {
          // EDHREC cluster 526 — Pact of the Serpent: itself when its most
          // numerous type draws it cards it survives, else the opponent losing the most.
          const target = creatureTypeDrawLoseTarget(gameState, 'ai', zoneTargetCandidates(gameState, compiledSpellTargetSpec(card), 'ai').map(c => c.instanceId));
          if (!target) continue;
          actions.push({ type: 'CAST_SPELL', cardId: card.instanceId, targetCardId: target, ...castChoices });
        } else if (compiledSpellTargetSpec(card)?.zone === 'players') {
          const candidates = zoneTargetCandidates(gameState,compiledSpellTargetSpec(card),'ai').map(c=>c.instanceId).filter(side => side !== 'ai');
          // EDHREC cluster 347 — a hand pick (Duress, Thoughtseize) goes at the
          // fullest opposing hand, and waits while every one is empty.
          const handSize = side => (gameState[zoneKey(side, 'Hand')] || []).length;
          const target = compiledSpellTargetSpec(card).preferHandSize
            ? candidates.filter(side => handSize(side) > 0).sort((a, b) => handSize(b) - handSize(a))[0]
            : candidates.sort((a, b) =>
            (gameState[zoneKey(b, 'Battlefield')] || []).filter(c => /creature/i.test(c.typeLine)).length -
            (gameState[zoneKey(a, 'Battlefield')] || []).filter(c => /creature/i.test(c.typeLine)).length)[0];
          if (!target) continue;
          actions.push({ type: 'CAST_SPELL', cardId: card.instanceId, targetCardId: target, ...castChoices });
        } else actions.push({ type: 'CAST_SPELL', cardId: card.instanceId,...(cost.x>0?{xValue}:{}),...castChoices });
        thoughts.push(`Casting ${card.name} (${totalManaCost(cost)} mana).`);
        // Spells pause the queue on the stack; only plan one per decision cycle
        break;
      }
    }

    const castAction = actions.find(a => a.type === 'CAST_SPELL');
    if (castAction && chosenHostPlan && !castAction.faceDown && !castAction.bestow && !castAction.mutated && !castAction.spliced) {
      const splices = chooseAiSplices(
        castState,
        chosenHostPlan.card,
        'ai',
        chosenHostPlan.hostCost,
        aiManaPool,
        availableSources,
        chosenHostPlan.solveCtx,
        castAction
      );
      if (splices.length) {
        castAction.splices = splices;
        thoughts.push(`Splicing ${splices.length} card(s) onto ${chosenHostPlan.card.name}.`);
      }
    }

    if(!resolutionCardId&&!actions.some(a=>a.type==='CAST_SPELL')){
      const card=aiHand.find(c=>!putAside({type:'SUSPEND_CARD',cardId:c.instanceId})&&!suspendActionError(gameState,c,'ai')&&suspendPayment(gameState,c,'ai')?.ok&&!wastedSpell(c));
      if(card)return {thoughtProcess:`Suspending ${card.name} for its printed cost.`,dialogue:'',actions:[...actions,{type:'SUSPEND_CARD',cardId:card.instanceId}]};
      // EDHREC cluster 209 — a face-down permanent turned face up when the
      // seat has nothing to cast and can pay.
      const down=(gameState.aiBattlefield||[]).find(c=>isFaceDownObject(c)&&!putAside({type:'TURN_FACE_UP',cardId:c.instanceId})&&!turnFaceUpError(gameState,c,'ai')&&payableFaceUpOptions(gameState,c,'ai').length);
      if(down)return {thoughtProcess:`Turning ${down.faceDownFront.name} face up.`,dialogue:'',actions:[...actions,{type:'TURN_FACE_UP',cardId:down.instanceId}]};
      // EDHREC cluster 281 — a Room's locked door unlocked when the seat has
      // nothing to cast and can pay (the dearer door first: it does more).
      const door=unlockOptions(gameState,'ai').filter(o=>o.payable&&!putAside({type:'UNLOCK_DOOR',cardId:o.cardId,door:o.door})).sort((a,b)=>spellManaValue({manaCost:b.cost,xValue:0})-spellManaValue({manaCost:a.cost,xValue:0}))[0];
      if(door)return {thoughtProcess:`Unlocking ${door.name}.`,dialogue:'',actions:[...actions,{type:'UNLOCK_DOOR',cardId:door.cardId,door:door.door}]};
      // EDHREC cluster 212 — with nothing to cast, foretell a card for a later turn.
      const told=aiHand.find(c=>!putAside({type:'FORETELL_CARD',cardId:c.instanceId})&&!foretellActionError(gameState,c,'ai')&&foretellPayment(gameState,c,'ai')?.ok&&!wastedSpell(c));
      if(told)return {thoughtProcess:`Foretelling ${told.name}.`,dialogue:'',actions:[...actions,{type:'FORETELL_CARD',cardId:told.instanceId}]};
      // EDHREC cluster 213 — and plot a card to cast for free on a later turn.
      const plot=aiHand.find(c=>!putAside({type:'PLOT_CARD',cardId:c.instanceId})&&!plotActionError(gameState,c,'ai')&&plotPayment(gameState,c,'ai')?.ok&&!wastedSpell(c));
      if(plot)return {thoughtProcess:`Plotting ${plot.name}.`,dialogue:'',actions:[...actions,{type:'PLOT_CARD',cardId:plot.instanceId}]};
    }
    // 3. Use an activated ability (0.3.0 R3). Only when nothing was cast —
    // both pause the queue on the stack, so one per decision cycle.
    if (!actions.some(a => a.type === 'CAST_SPELL')) {
      if(!resolutionCardId){
        const preparationState={...castState,aiBattlefield:virtualBattlefield,
          landsPlayedThisTurn:actions.some(a=>a.type==='PLAY_LAND')?1:landsPlayedThisTurn};
        const wanted=candidates.filter(c=>!putAside(castOf(c.card)));
        let preparation;
        // Asked about the spell the mana is for alone, as the responses are.
        while(mayLookFurther()&&(preparation=counterManaPreparation(preparationState,wanted,unpaid,putAside)||paidManaPreparation(preparationState,wanted,unpaid,putAside))){
          countTry();
          // Named first: the turn planned with the mana does not try for it again either.
          unpaid.add(preparation.name);
          if(!preparation.intent.ability&&wastedSpell(preparation.intent.card))continue;
          const continuation=generateDummyActions(preparation.state,{refused,unpaid});
          // Mana nothing would be cast with is not made.
          if(continuation.actions.some(a=>a.type!=='PASS_PHASE'))
            return {thoughtProcess:`Activating a mana ability to pay for a spell. ${continuation.thoughtProcess}`,dialogue:continuation.dialogue,
              actions:[...actions,preparation.action,...continuation.actions]};
        }
      }
      const ability = pickAbility(gameState, virtualBattlefield, availableSources, putAside);
      if (ability) {
        actions.push({ type: 'ACTIVATE_ABILITY', cardId: ability.card.instanceId, abilityId: ability.ability.id, ...(ability.aim || {}) });
        thoughts.push(`Activating ${ability.card.name}: ${ability.ability.effectText || ability.ability.raw}`);
      } else {
        // EDHREC — Channel from HAND (Boseiju, Otawara, Eiganjo, Sokenzan,
        // Takenuma): the practice opponent channels a legendary land when it
        // can pay and, for the aimed printings, when the seat model finds an
        // opposing target worth it (`aiSingleTargetFor` prefers the most
        // valuable opposing permanent and refuses the AI's own). A land it
        // could simply play is kept: channel only when a land is already down
        // this turn or the hand holds another land. Through CYCLE_CARD, the
        // hand activation the validator and executor already serve.
        const channel = pickChannel(gameState, putAside);
        if (channel) {
          actions.push({ type: 'CYCLE_CARD', cardId: channel.card.instanceId, abilityId: channel.ability.id, ...(channel.aim || {}) });
          thoughts.push(`${channel.ability.keyword==='transmute'?'Transmuting':'Channeling'} ${channel.card.name}: ${channel.ability.effectText || channel.ability.raw}`);
        }
      }
    }
  }

  // 0.51.0 — set when the seat holds back and its second main phase would
  // only pass too: the closing pass then sits out the rest of the turn.
  let passThrough = false;

  // 0.4.0 W1: attacks are declared in the declare-attackers step. `combat` is
  // the pre-0.4.0 name for it and normalizes here, so a legacy state still
  // gets an attack out of the practice opponent.
  if (normalizeStep(currentPhase) === 'declareAttackers') {
    // 0.6.3 — the practice opponent reads granted haste too. Without the
    // statics map it equips Swiftfoot Boots to a fresh creature and then
    // declines to swing with it, which looks like the AI forgetting its own play.
    const attackStatics = computeStatics(gameState);
    const legalAttackers = aiBattlefield.filter(c => canDeclareAttacker(c, attackStatics).ok);
    const myPower = legalAttackers.reduce((n, c) => n + getStats(c, attackStatics.get(c.instanceId)).power, 0);
    // 3C — "the defense" is the LEAST defended live opponent. At two seats
    // that is the one opponent, as it always was; at four the practice
    // opponent swings when SOME seat is open and picks that seat per creature
    // below. A creature's candidates are the seats it CAN attack (2C's
    // `canAttackSeat` — nothing narrows it yet; goad or a "can't attack you"
    // static will, and a creature with no attackable seat is not declared).
    const opponents = opponentsOf(gameState, 'ai');
    const blockPotentialOf = (seat) => (gameState[zoneKey(seat, 'Battlefield')] || [])
      .filter(c => (c.typeLine || '').toLowerCase().includes('creature') && !c.tapped)
      .reduce((n, c) => n + getStats(c, attackStatics.get(c.instanceId)).toughness, 0);
    const theirBlockPotential = opponents.length > 0 ? Math.min(...opponents.map(blockPotentialOf)) : 0;
    // (a battle's protector is the defending player of an attack on the battle, not a player this creature may attack)
    const candidatesFor = (c) => [...new Set(attackOptionsFor(gameState, 'ai', c, attackStatics).filter(o => !o.battle).map(o => o.defender))];
    // EDHREC cluster 535 — a creature that can't attack alone (Loyal Pegasus)
    // stays home when it would be the only attacker.
    const able = legalAttackers.filter(c => candidatesFor(c).length > 0);
    const attackers = able.length === 1 && cantAttackAlone(able[0], attackStatics) && !aiBattlefield.some(c => c.attacking) ? [] : able;

    // Attack when we out-muscle the defense, or late-game regardless
    if (attackers.length > 0 && (myPower >= theirBlockPotential || turnNumber >= 6)) {
      // 0.3.0 R5: send exactly enough power at the lowest-loyalty walker to
      // kill it, and the rest at the player. Chipping a walker for less than
      // lethal mostly wastes the attack.
      //
      // 3C — one walker budget PER CHOSEN SEAT. Each creature attacks the seat
      // `chooseOpponent` names for it (the seat whose untapped blockers cannot
      // profitably block it, then the one closest to lethal — plan §8.4), and
      // its target is that seat's lowest walker while the budget lasts, else
      // the seat itself: the legacy `"Player"` token for the human's chair,
      // the seat id for any other. At two seats the one candidate is the
      // player and the list is byte-identical to the pre-step one (pinned).
      const budgets = new Map();
      const budgetFor = (seat) => {
        if (!budgets.has(seat)) {
          const walker = planeswalkersOn(gameState[zoneKey(seat, 'Battlefield')] || [])
            .sort((a, b) => loyaltyOf(a) - loyaltyOf(b))[0] || null;
          budgets.set(seat, { walker, budget: walker ? loyaltyOf(walker) : 0 });
        }
        return budgets.get(seat);
      };
      const perSeat = new Map();
      let atWalker = 0;
      let namedWalker = null;
      // EDHREC cluster 132 — the attack caps (Silent Arbiter, Crawlspace, The
      // Eternal Wanderer, a tapped Mirri): the strongest attackers first, each
      // aimed only where a slot is left.
      const limits = liveAttackLimits(gameState, attackStatics);
      const aims = limits.length ? aiBattlefield.filter(c => c.attacking)
        .map(c => ({ defender: defenderOf(gameState, c, 'ai'), walkerId: c.attackingWalkerId || null })) : [];
      const ordered = limits.length ? [...attackers].sort((a, b) => getStats(b, attackStatics.get(b.instanceId)).power - getStats(a, attackStatics.get(a.instanceId)).power) : attackers;
      // An attack tax (CR 508.1h) is paid for every attacker it is asked of, by
      // what stays home: a defender the seat cannot pay for one more is not open.
      const taxes = new Map(), sent = [];
      const taxPaid = (c, seat) => {
        const due = attackTaxFor(gameState, seat) + [...taxes.values()].reduce((n, t) => n + t, 0);
        if (!attackTaxFor(gameState, seat)) return true;
        const sources = aiBattlefield.filter(p => p.instanceId !== c.instanceId && !sent.includes(p.instanceId));
        return solveManaPayment(parseManaCost(`{${due}}`), aiManaPool, sources, 0, { battlefield: aiBattlefield, staticsMap: attackStatics, commanderIdentity: commanderIdentity(aiCommandZone) }).ok;
      };
      ordered.forEach(c => {
        const open = candidatesFor(c).filter(s => !attackLimitError(limits, aims, { defender: s, walkerId: null }) && taxPaid(c, s));
        if (!open.length) return;
        const seat = chooseOpponent(gameState, 'ai', {
          purpose: 'attack', attacker: c, staticsMap: attackStatics, candidates: open
        });
        const plan = budgetFor(seat);
        const options = attackOptionsFor(gameState, 'ai', c, attackStatics);
        if (plan.walker && plan.budget > 0 && options.some(o => o.walkerId === plan.walker.instanceId) &&
            !attackLimitError(limits, aims, { defender: seat, walkerId: plan.walker.instanceId })) {
          actions.push({ type: 'DECLARE_ATTACK', cardId: c.instanceId, target: plan.walker.instanceId });
          aims.push({ defender: seat, walkerId: plan.walker.instanceId });
          plan.budget -= getStats(c, attackStatics.get(c.instanceId)).power;
          atWalker += 1;
          namedWalker = namedWalker || plan.walker;
        } else {
          actions.push({ type: 'DECLARE_ATTACK', cardId: c.instanceId, target: ATTACK_TOKEN[seat] || seat });
          aims.push({ defender: seat, walkerId: null });
        }
        perSeat.set(seat, (perSeat.get(seat) || 0) + 1);
        taxes.set(seat, (taxes.get(seat) || 0) + attackTaxFor(gameState, seat));
        sent.push(c.instanceId);
      });
      // EDHREC cluster 535 — …and when the attack limits left it the only one declared.
      {
        const attacks = actions.filter(a => a.type === 'DECLARE_ATTACK');
        if (attacks.length === 1 && !aiBattlefield.some(c => c.attacking) && cantAttackAlone(attackers.find(c => c.instanceId === attacks[0].cardId), attackStatics)) {
          actions.splice(actions.indexOf(attacks[0]), 1);
          perSeat.clear();
        }
      }
      // EDHREC cluster 121 — banding: the attackers with banding band with
      // the one most valuable attacker without it that goes at the same
      // target, so this seat divides the blockers' damage among them.
      {
        const attacks = actions.filter(a => a.type === 'DECLARE_ATTACK');
        const byId = id => attackers.find(c => c.instanceId === id);
        const banders = attacks.filter(a => hasBanding(byId(a.cardId), attackStatics));
        if (banders.length) {
          const target = banders[0].target;
          const members = banders.filter(a => a.target === target);
          const partner = attacks.filter(a => a.target === target && !hasBanding(byId(a.cardId), attackStatics))
            .sort((a, b) => getStats(byId(b.cardId)).power - getStats(byId(a.cardId)).power)[0];
          if (partner) members.push(partner);
          if (members.length > 1) {
            members.forEach(a => { a.band = '1'; });
            thoughts.push(`Banding ${members.map(a => `"${byId(a.cardId).name}"`).join(', ')}.`);
          }
        }
      }
      thoughts.push(atWalker > 0
        ? `Attacking with ${attackers.length} creature(s); ${atWalker} sent at "${namedWalker.name}" (${loyaltyOf(namedWalker)} loyalty).`
        : `Attacking with ${attackers.length} creature(s) totaling ${myPower} power.`);
      // Said only at a table with a choice, so the two-seat thought is unchanged.
      if (opponents.length > 1) {
        thoughts.push(`Attacking ${[...perSeat].map(([s, n]) => `${labelFor(s)} with ${n}`).join(', ')}.`);
      }
    } else {
      thoughts.push('Holding my creatures back this turn.');
      // 0.51.0 — the pass-through (services/aiTurnSkip.js): no attack, no
      // further combat queued, and the second main phase's decision on this
      // same board would be the same pass — so say so now, and the table
      // does not ask again this turn (it re-asks if a card reaches the hand).
      passThrough = !resolutionCardId && !(gameState.extraCombats || []).length &&
        (generateDummyActions({ ...gameState, currentPhase: 'main2' }).actions || []).every(a => a.type === 'PASS_PHASE');
    }
    // EDHREC cluster 544 — its own Siege (CR 310.8b: a battle's controller may
    // attack it, and defeating it casts its back face). The creatures this
    // plan sends at no player go at the Siege with the least defense when
    // together they defeat it this turn or the next: the strongest first,
    // and no more of them than its defense asks.
    {
      const sent = new Set(actions.filter(a => a.type === 'DECLARE_ATTACK').map(a => a.cardId));
      const siege = attackableBattles(gameState, 'ai').filter(b => b.seat === 'ai' && isSiege(b.card) && defenseOf(b.card) > 0)
        .map(b => b.card).sort((a, b) => defenseOf(a) - defenseOf(b))[0];
      const powerOf = c => Math.max(0, getStats(c, attackStatics.get(c.instanceId)).power);
      const idle = siege ? legalAttackers.filter(c => !sent.has(c.instanceId) && powerOf(c) > 0 &&
        attackOptionsFor(gameState, 'ai', c, attackStatics).some(o => o.walkerId === siege.instanceId)).sort((a, b) => powerOf(b) - powerOf(a)) : [];
      const total = idle.reduce((n, c) => n + powerOf(c), 0);
      if (siege && total * 2 >= defenseOf(siege) && !(idle.length === 1 && !sent.size && cantAttackAlone(idle[0], attackStatics) && !aiBattlefield.some(c => c.attacking))) {
        const limits = liveAttackLimits(gameState, attackStatics);
        const aims = limits.length ? [...aiBattlefield.filter(c => c.attacking).map(c => ({ defender: defenderOf(gameState, c, 'ai'), walkerId: c.attackingWalkerId || null })),
          ...actions.filter(a => a.type === 'DECLARE_ATTACK').map(a => ({ defender: a.target === ATTACK_TOKEN.player ? 'player' : isSeatId(a.target) ? a.target : null, walkerId: null }))] : [];
        const aim = { defender: siege.protector, walkerId: siege.instanceId };
        let left = defenseOf(siege), count = 0;
        for (const c of idle) {
          if (left <= 0 || attackLimitError(limits, aims, aim)) break;
          actions.push({ type: 'DECLARE_ATTACK', cardId: c.instanceId, target: siege.instanceId });
          aims.push(aim); left -= powerOf(c); count += 1;
        }
        if (count) {
          thoughts.push(`Attacking my own "${String(siege.name).split(' // ')[0]}" (${defenseOf(siege)} defense) with ${count} creature(s).`);
          passThrough = false;
        }
      }
    }
  }

  actions.push(passThrough ? { type: 'PASS_PHASE', until: 'endOfTurn' } : { type: 'PASS_PHASE' });

  const mood = actions.some(a => a.type === 'DECLARE_ATTACK') ? 'attack'
    : actions.some(a => a.type === 'CAST_SPELL') ? 'cast'
    : actions.some(a => a.type === 'PLAY_LAND') ? 'land'
    : 'pass';

  return {
    thoughtProcess: thoughts.join(' ') || 'Nothing useful to do; passing.',
    dialogue: pick(DIALOGUE[mood], seed),
    actions
  };
};

/**
 * The practice opponent is holding priority and may respond. 0.4.0 W4.
 *
 * Until now `generateDummyActions` returned 'Not my turn.' → PASS_PHASE for
 * every window where the AI was not the active player, which meant **the
 * practice opponent had never once cast an instant on the player's turn** —
 * not even when the player clicked the old "Ask AI to Respond" button. Every
 * counterspell and removal instant in its deck was decoration.
 *
 * The policy is deliberately small and legible, because a practice opponent
 * that is hard to predict is hard to test against:
 *
 *   1. counter the player's spell, if it holds a counter it can pay for
 *   2. otherwise kill the biggest thing attacking it, at instant speed
 *   3. otherwise pass
 *
 * Callers gate on canRespond first, so by the time this runs there is at
 * least one legal instant-speed play available.
 */
// EDHREC — a response spell with a printed cost CHOICE (Redirect Lightning's
// "pay 5 life or pay {2}") must announce the choice with the cast, or the
// executor refuses it. The first plan this seat can pay in full, in the
// planner's order: the mana branch when the mana is there, the life when it
// is not and the life is; null when neither is, and the spell is kept.
// EDHREC cluster 130 — the other modes of a "choose two" counter, beside the
// counter mode: an untargeted mode, or a targeted one aimed where its polarity
// says (Cryptic Command's bounce at an opponent's best permanent), each passed
// through the same simulated veto the main-phase picker uses. Null when the
// count cannot be filled.
const fillResponseModes = (gameState, card, modal, counterMode, count) => {
  const specs = modalTargetSpecs(card) || [];
  const statics = computeStatics(gameState);
  const entries = [];
  specs.forEach((spec, index) => {
    if (index === counterMode) return;
    if (!spec) { entries.push({ index, targetId: null }); return; }
    // EDHREC cluster 135 — a player mode that helps its target aims at the
    // seat itself; any other player or "any target" mode at an opponent.
    if ((spec.zone === 'players' || spec.zone === 'damageTargets') && spec.max === undefined) {
      const seats = zoneTargetCandidates(gameState, spec, 'ai').filter(c => c.isPlayerTarget);
      const seat = spec.beneficialTarget ? seats.find(c => c.instanceId === 'ai') : seats.find(c => c.instanceId !== 'ai');
      if (seat) entries.push({ index, targetId: seat.instanceId });
      return;
    }
    if ((spec.zone && spec.zone !== 'battlefield') || spec.max !== undefined) return;
    // Seat order from the mode's polarity, the biggest first within each seat.
    const target = aimSeats(spec, modal.modes[index].effects, 'ai', gameState)
      .flatMap(seat => (gameState[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut)
        .sort((a, b) => (b.cmc || 0) - (a.cmc || 0)).map(c => ({ c, seat })))
      .find(({ c, seat }) => spec.legal(c, statics, gameState) && canTarget(card, 'ai', c, seat, statics));
    if (target) entries.push({ index, targetId: target.c.instanceId });
  });
  const allowed = allowedModes(gameState, entries.map(e => ({ ...e,
    mutations: modalMutations(modal, [e.index], { controller: 'ai', sourceCard: card, state: gameState, targetId: e.targetId }) })), 'ai');
  return allowed.length >= count ? allowed.slice(0, count).map(({ index, targetId }) => ({ index, targetId })) : null;
};

// EDHREC cluster 129 — a response cast as one FACE (an instant Adventure, a
// modal back face) names it on the action, as the main-phase casts do.
const faceOf = card => card?.castFace != null ? { castFace: card.castFace } : {};
const responseCastChoices = (state, card) => {
  // EDHREC cluster 552 — a response pays teamwork whenever it can.
  if (teamworkOf(card) && !card.teamworked && bestTeamworkTaps({ ...card, teamworked: true }, state, 'ai')) {
    const teamworked = responseCastChoices(state, { ...card, teamworked: true });
    if (teamworked) return { ...teamworked, teamwork: true };
  }
  // …and web-slinging, for its cost, whenever a tapped creature can return.
  if (!card.webSlung && webSlingingAvailable(card, state, 'ai') && bestWebSlingingReturn({ ...card, webSlung: true }, state, 'ai')) {
    const slung = responseCastChoices(state, { ...card, webSlung: true });
    if (slung) return { ...slung, webSlinging: true };
  }
  if (!card.offered && offeringAvailable(card, state, 'ai') && bestOfferingSacrifice(card, state, 'ai')) {
    const offered = responseCastChoices(state, { ...card, offered: true });
    if (offered) return { ...offered, offered: true };
  }
  if (!additionalCastCostOptions(card, state, 'ai').length && !card.teamworked && !card.webSlung && !card.offered) {
    const behold = castBeholdSelection(card, state, 'ai', null);
    return behold.count > 0 && behold.ok ? { beholdIds: behold.ids } : {};
  }
  const sources = state.aiBattlefield || [];
  for (const { selection } of additionalCastPlans(card, state)) {
    const additional = validateAdditionalCastPayment(card, state, 'ai', selection);
    if (!additional.ok) continue;
    const extra = additionalCastManaCost(card, state, 'ai', selection.additionalCostChoices, selection);
    const printed = parseManaCost(card.castPermission?.free ? '' : card.webSlung ? webSlingingCostOf(card, state, 'ai') : card.manaCost);
    const cost = castCostUnderPermission(card, state, 'ai', effectiveCost(card, extra ? addCosts(printed, extra) : printed, state, 'ai', selection));
    const payment = solveManaPayment(cost, state.aiManaPool, sources, 0, {
      battlefield: sources, staticsMap: computeStatics(state), allowTokenSelfSac: true, spell: card,
      life: (state.aiLife || 0) - (additional.lifeCost || 0), lifeLocked: isLifeLocked(state, 'ai'),
      reservedSacrificeIds: additional.sacrificeIds || [], reservedTapIds: additional.tapIds || [],
      commanderIdentity: commanderIdentity(state.aiCommandZone)
    });
    if (!payment.ok) continue;
    const paid = validateAdditionalCastPayment(card, state, 'ai', selection, { payment });
    if (!paid.ok || (additional.lifeCost > 0 && paid.remainingLife <= 0)) continue;
    return selection;
  }
  return null;
};

export const generateDummyResponse = (gameState, { refused = null } = {}) => makeDecision(() => pricedFromAims(gameState, planDummyResponse(gameState, new Set(refused || []))),
  () => pass('Holding my instants for a better moment.'));

const planDummyResponse = (gameState, refusedPlays) => {
  if (!gameState) return pass('No state.');
  // What the table would refuse, or has refused in this window, is no answer.
  const refusedHere = plan => isRefusedPlay(refusedPlays, plan.actions[0]) || !!refusedPlay(gameState, plan.actions);

  // EDHREC cluster 124 — the seat's own declare blockers window is a
  // priority window like any other: ninjutsu is decided here as well.
  const ninja = aiNinjutsuPlan(gameState);
  const ninjutsu = ninja && { thoughtProcess: `Ninjutsu: returning ${ninja.returned.name} for ${ninja.card.name}.`, dialogue: '',
    actions: [{ type: 'CYCLE_CARD', cardId: ninja.card.instanceId, ...faceOf(ninja.card), abilityId: ninja.ability.id, returnCardId: ninja.returned.instanceId }] };
  if (ninjutsu && !refusedHere(ninjutsu)) return ninjutsu;
  // EDHREC cluster 248 — bloodrush, in the seat's own declare blockers window.
  const rush = aiBloodrushPlan(gameState);
  const bloodrush = rush && { thoughtProcess: `Bloodrush: ${rush.card.name} onto ${rush.target.name}.`, dialogue: '',
    actions: [{ type: 'CYCLE_CARD', cardId: rush.card.instanceId, ...faceOf(rush.card), abilityId: rush.ability.id, targetCardId: rush.target.instanceId }] };
  if (bloodrush && !refusedHere(bloodrush)) return bloodrush;
  // EDHREC cluster 552 — sneak, in the same window.
  const sneak = aiSneakPlan(gameState);
  const sneaking = sneak && { thoughtProcess: `Sneak: returning ${sneak.returned.name} for ${sneak.card.name}.`, dialogue: '',
    actions: [{ type: 'CAST_SPELL', cardId: sneak.card.instanceId, sneaked: true, sacrificeIds: [sneak.returned.instanceId] }] };
  if (sneaking && !refusedHere(sneaking)) return sneaking;
  // EDHREC cluster 554 — forecast, in the seat's own upkeep window.
  const forecast = aiForecastPlan(gameState);
  const forecasting = forecast && { thoughtProcess: `Forecast: ${forecast.card.name}.`, dialogue: '',
    actions: [{ type: 'CYCLE_CARD', cardId: forecast.card.instanceId, ...faceOf(forecast.card), abilityId: forecast.ability.id, ...forecast.aim }] };
  if (forecasting && !refusedHere(forecasting)) return forecasting;

  // 0.101 — whether a text is read is asked about the option it picks, never
  // about everything it could do: a first answer can take long enough to see,
  // and a pause at every priority would tell of the instants in its hand.
  const all = respondableOptions(gameState, 'ai');
  const refused = new Set();
  const wanted = (list) => list.filter(o => !refused.has(o));
  for (;;) {
    const options = { ...all, spells: wanted(all.spells), abilities: wanted(all.abilities), specialActions: wanted(all.specialActions || []) };
    const plan = responseFrom(gameState, options);
    const picked = pickedOption(options, plan.actions[0]);
    if (!picked) return plan.actions.length && refusedHere(plan) ? pass('Holding my instants for a better moment.') : plan;
    if (!(picked.ability ? wastedAbility(picked) : wastedSpell(picked.card)) && !refusedHere(plan)) return plan;
    if (!mayLookFurther()) return pass('Holding my instants for a better moment.');
    countTry();
    refused.add(picked);
  }
};

const pass = (why) => ({ thoughtProcess: why, dialogue: '', actions: [] });

// The option an action of `responseFrom` plays, or null when it does nothing.
const pickedOption = ({ spells, abilities, specialActions }, action) => {
  if (!action) return null;
  const same = o => o.card.instanceId === action.cardId && o.card.castFace == action.castFace;
  if (action.type === 'CAST_SPELL') return spells.find(same) || null;
  if (action.type === 'ACTIVATE_ABILITY') return abilities.find(o => o.card.instanceId === action.cardId && o.ability.id === action.abilityId) || null;
  return specialActions.find(o => o.type === action.type && o.card.instanceId === action.cardId) || null;
};

// One removal spell at the biggest attacker it can take, or null.
const removalAnswer = (gameState, removal, attackers) => {
  // Round-3 pods (2026-09-16) — a FIXED-TARGET removal (Return to Dust:
  // "Exile target artifact or enchantment. If you cast this spell during
  // your main phase, you may exile up to one other …") was aimed at the
  // biggest attacker as a bare targetCardId, the validator refused the
  // selection, and the practice seat re-proposed it on every pass for a
  // thousand refusals. Its targets are the fixed-target session's: the
  // attacker must be a legal one, and the cast carries `targetCardIds`.
  const fixed = fixedSpellTargetSpec(removal.card, gameState, 'ai');
  if (fixed) {
    const aimable = attackers.find(a => fixedTargetLegal(gameState, removal.card, 'ai', a.card.instanceId, fixed))?.card;
    if (!aimable || fixed.min > 1) return null;
    return {
      thoughtProcess: `Removing "${aimable.name}" before damage.`,
      dialogue: pick(DIALOGUE.cast, (gameState.turnNumber || 0) + 2),
      actions: [{ type: 'CAST_SPELL', cardId: removal.card.instanceId, ...faceOf(removal.card), targetCardIds: [aimable.instanceId], targetCardId: aimable.instanceId }]
    };
  }
  // 0.5.2 — a MODAL removal spell (Casualties of War) must choose its
  // creature mode and aim that mode; the bare single-target shape would
  // feed resolution a target with no mode attached.
  // 0.7.15 ZL — `canTarget` here too, on BOTH branches. This responder is
  // the fourth site with the same hole, and it reproduces the identical
  // validator rejection on a hexproof attacker: the pick was
  // `attackers[0]`, unconditionally, while `aiValidation` enforces
  // targeting legality and drops the whole cast. Taking the biggest one it
  // may LAWFULLY aim at is the same policy, correctly applied.
  //
  // No polarity question arises here: the pool is `attacking` creatures
  // aimed at this seat and the spell was chosen for saying "destroy
  // target"/"exile target".
  const respStatics = computeStatics(gameState);
  // EDHREC cluster 267 — and the spell's own filter: Abrupt Decay's
  // "with mana value 3 or less" is enforced now, so an attacker it may not
  // take is no target (the validator refused that cast on every pass).
  const filterSpec = soleModalClause(removal.card) ? null : compiledSpellTargetSpec(removal.card);
  const fits = c => !filterSpec?.legal || (filterSpec.zone && filterSpec.zone !== 'battlefield') || filterSpec.legal(c, respStatics, gameState);
  // EDHREC cluster 550 — and one the seat can pay for once a discount
  // keyed to the target is priced from it (Price of Fame, Luminous Rebuke).
  // An X the text ties to the target (Disembowel) is chosen with it.
  const hasX = !soleModalClause(removal.card) && parseManaCost(removal.card.manaCost).x > 0;
  const xAt = c => (hasX ? xForTarget(gameState, removal.card, c.instanceId) : 0);
  const aimable = attackers.find(a => canTarget(removal.card, 'ai', a.card, a.seat, respStatics) && (hasX ? xAt(a.card) !== null : fits(a.card)) && aimPayable(gameState, removal.card, [a.card.instanceId]))?.card;
  const modal = soleModalClause(removal.card);
  if (!aimable) return null;
  if (modal) {
    const specs = modalTargetSpecs(removal.card) || [];
    const creatureMode = specs.findIndex(sp => sp && (!sp.zone || sp.zone==='battlefield') && sp.legal(aimable, computeStatics(gameState), gameState));
    if (creatureMode >= 0) {
      // EDHREC cluster 135 — a "choose two" removal (Prismari Command)
      // fills its other modes the way the counter path does, or holds.
      const { min } = modalChoiceRange(modal, gameState, 'ai');
      const extras = min > 1 ? fillResponseModes(gameState, removal.card, modal, creatureMode, min - 1) : [];
      if (!extras) return null;
      const picks = [{ index: creatureMode, targetId: aimable.instanceId }, ...extras].sort((a, b) => a.index - b.index);
      return {
        thoughtProcess: `Removing "${aimable.name}" before damage.`,
        dialogue: pick(DIALOGUE.cast, (gameState.turnNumber || 0) + 2),
        actions: [{
          type: 'CAST_SPELL',
          cardId: removal.card.instanceId, ...faceOf(removal.card),
          chosenModes: picks.map(p => p.index),
          targetCardIds: picks.flatMap(p => p.targetId ? [p.targetId] : [])
        }]
      };
    }
    // No mode of the modal spell can hit the attacker — hold it.
    return null;
  }
  const choices = removal.pitched ? {} : responseCastChoices(gameState, removal.card);
  if (!choices) return null;
  return {
    thoughtProcess: `Removing "${aimable.name}" before damage.`,
    dialogue: pick(DIALOGUE.cast, (gameState.turnNumber || 0) + 2),
    actions: [{
      type: 'CAST_SPELL',
      cardId: removal.card.instanceId, ...faceOf(removal.card),
      targetCardId: aimable.instanceId,
      ...(hasX ? { xValue: xAt(aimable) } : {}),
      // EDHREC cluster 120 — Snuff Out for 4 life with the lands tapped.
      ...(removal.pitched ? { pitched: true } : choices)
    }]
  };
};

/** What the seat answers with, out of what it could do now. */
const responseFrom = (gameState, options) => {
  if (options.spells.some(o => o.pitched)) options = { ...options, spells: options.spells.filter(o => !o.pitched || pitchSpares(gameState, o.card)) };
  // EDHREC cluster 212 — foretelling is a main-phase plan (below), not a response.
  const responseActions=options.specialActions.filter(o=>o.type!=='FORETELL_CARD'&&o.type!=='PLOT_CARD');
  if(responseActions.length){
    const option=responseActions[0];
    return {thoughtProcess:option.type==='TURN_FACE_UP'?`Turning ${option.card.faceDownFront?.name||'a face-down creature'} face up.`:`Suspending ${option.card.name}.`,dialogue:'',
      actions:[option.type==='TURN_FACE_UP'?{type:option.type,cardId:option.card.instanceId}:{type:option.type,cardId: option.card.instanceId, ...faceOf(option.card)}]};
  }
  if (options.spells.length === 0 && options.abilities.length === 0) {
    return pass('Nothing I can cast at instant speed.');
  }

  const stack = gameState.stack || [];
  const top = stack[stack.length - 1];
  if (top && top.controller !== 'ai') {
    for (const option of options.spells) {
      // EDHREC cluster 521 — Commit answers as a counter would: the topmost
      // opposing spell, put into its owner's library.
      const fixed = fixedSpellTargetSpec(option.card,gameState,'ai');
      if (fixed?.zone !== 'stack' && !fixed?.spells) continue;
      const choices = option.pitched ? {pitched:true} : responseCastChoices(gameState,option.card);
      const ids = fixedTargetCandidates(gameState,option.card,'ai').filter(c=>c.owner!=='ai'&&(fixed.zone==='stack'||c.onStack)).map(c=>c.instanceId).slice(-fixed.max);
      if (choices !== null && ids.length) return {thoughtProcess:fixed.spells?`Putting "${gameState.stack.find(i=>i.instanceId===ids[0])?.card?.name}" into its owner's ${fixed.action === 'bounce' ? 'hand' : 'library'} with ${option.card.name}.`:`Exiling ${ids.length} opposing spell(s) with ${option.card.name}.`,dialogue:'',
        actions:[{type:'CAST_SPELL',cardId:option.card.instanceId,...faceOf(option.card),targetCardIds:ids,...choices}]};
    }
  }
  const text = (c) => (c?.rulesText || '').toLowerCase();

  for(const {card,ability} of options.abilities){
    if(!targetRedirectionShape(ability)||!protectiveRedirection(gameState,top,card,'ai'))continue;
    if(stack.some(item=>!item.countered&&targetRedirectionShape(item.card?.ability)&&
      item.card.originalCard?.instanceId===card.instanceId&&item.targetCardId===top.instanceId))continue;
    return {thoughtProcess:`Protecting another permanent with ${card.name}.`,dialogue:'',
      actions:[{type:'ACTIVATE_ABILITY',cardId:card.instanceId,...faceOf(card),abilityId:ability.id,targetCardId:top.instanceId}]};
  }

  // EDHREC — a change-the-target spell (Bolt Bend, Deflecting Swat, Imp's
  // Mischief) in response to harm aimed at this seat's permanent, when the
  // original has somewhere else to go: cast it at the top object, and the
  // rung's policy sends the harm to the most valuable target that is not
  // this seat's.
  if (top && isSeatId(top.controller) && top.controller !== 'ai' && !top.countered) {
    const redirectMode=card=>{
      const modal=soleModalClause(card);return modal?.choose===1?modal.modes.findIndex(mode=>changeTargetSpec(mode)?.legal(top,null,gameState)):-1;
    };
    const deflect = options.spells.find(option => {
      const abilities = compiledSpellEffects(option.card);
      return ((!!soleChangeTarget(abilities) && changeTargetSpec(abilities[0])?.legal(top, null, gameState))||redirectMode(option.card)>=0) &&
        protectiveChangeTarget(gameState, top, 'ai') && responseCastChoices(gameState, option.card) !== null;
    });
    if (deflect) {const mode=redirectMode(deflect.card);return { thoughtProcess: `Redirecting "${top.card?.name || 'that object'}" with ${deflect.card.name}.`, dialogue: '',
      actions: [{ type: 'CAST_SPELL', cardId: deflect.card.instanceId, ...faceOf(deflect.card), targetCardId: top.instanceId,
        ...(mode>=0?{chosenModes:[mode],targetCardIds:[top.instanceId]}:{}),...responseCastChoices(gameState, deflect.card) }] };}

  }

  // EDHREC cluster 142 (review) — a death-return grant (Undying Malice, Feign
  // Death, Fake Your Own Death, Supernatural Stamina, Malakir Rebirth) in
  // response to an opponent's spell that destroys, or deals lethal damage to,
  // one of this seat's creatures: on that creature. (Exile is not a death.)
  if (top && isSeatId(top.controller) && top.controller !== 'ai' && !top.countered && !top.isAbility && !top.card?.isAbility) {
    const rules = String(top.card?.rulesText || '');
    const aimed = [top.targetCardId, ...(top.targetCardIds || [])].filter(Boolean)
      .map(id => (gameState.aiBattlefield || []).find(c => c.instanceId === id && /\bcreature\b/i.test(c.typeLine || '')))
      .find(Boolean);
    const dealt = Number(rules.match(/\bdeals? (\d+) damage\b/i)?.[1]);
    const lethal = aimed && (/\bdestroy target\b/i.test(rules) ||
      (Number.isFinite(dealt) && dealt >= (Number(effectiveStats(gameState, aimed).toughness) || 0)));
    const grant = lethal ? options.spells.find(option => compiledSpellEffects(option.card).some(a => (a.effects || []).some(e => e.kind === 'targetDeathReturn')) &&
      responseCastChoices(gameState, option.card) !== null) : null;
    if (grant) return { thoughtProcess: `Answering "${top.card?.name}" with ${grant.card.name} on ${aimed.name}.`, dialogue: '',
      actions: [{ type: 'CAST_SPELL', cardId: grant.card.instanceId, ...faceOf(grant.card), targetCardId: aimed.instanceId, ...responseCastChoices(gameState, grant.card) }] };
  }

  // EDHREC cluster 529 — Lae'zel's Acrobatics in response to an opponent's
  // spell that destroys or exiles this seat's nontoken creatures — one it is
  // aimed at, or all of them: they are exiled first, out of its reach, and
  // return at the next end step.
  if (top && isSeatId(top.controller) && top.controller !== 'ai' && !top.countered && !top.isAbility && !top.card?.isAbility && !top.isTrigger && !top.card?.isTrigger) {
    const rules = String(top.card?.rulesText || '');
    const mine = (gameState.aiBattlefield || []).filter(c => !c.isToken && !c.phasedOut && /\bcreature\b/i.test(c.typeLine || ''));
    const aimed = [top.targetCardId, ...(top.targetCardIds || [])].filter(Boolean).some(id => mine.some(c => c.instanceId === id));
    const lost = (aimed && /\b(?:destroy|exile) target\b/i.test(rules)) ||
      (mine.length > 0 && /\b(?:destroy|exile) (?:all|each) (?:other )?(?:creatures?|nonland permanents?|permanents?)\b/i.test(rules));
    const flicker = lost ? options.spells.find(option => rollTableSpell(option.card)?.roll.first?.kind === 'exileOwnCreatures' &&
      responseCastChoices(gameState, option.card) !== null) : null;
    if (flicker) return { thoughtProcess: `Answering "${top.card?.name}" with ${flicker.card.name}.`, dialogue: '',
      actions: [{ type: 'CAST_SPELL', cardId: flicker.card.instanceId, ...faceOf(flicker.card), ...responseCastChoices(gameState, flicker.card) }] };
  }

  // A blink takes the creature away before it is lost: what was aimed at it has
  // no target left (CR 608.2b), and it leaves combat (CR 506.4).
  for (const option of options.spells) {
    if (!ownBlink(option.card)) continue;
    const saved = blinkToSave(gameState, option.card), choices = saved && responseCastChoices(gameState, option.card);
    if (choices) return { thoughtProcess: `Saving ${saved.name} with ${option.card.name}.`, dialogue: '',
      actions: [{ type: 'CAST_SPELL', cardId: option.card.instanceId, ...faceOf(option.card), targetCardId: saved.instanceId, ...choices }] };
  }

  // Flash exploit creatures counter through a later triggered ability. They
  // have no spell target and can also respond to activated/triggered abilities.
  if(top&&isSeatId(top.controller)&&top.controller!=='ai'&&!top.countered){
    const exploiter=options.spells.find(option=>{
      const abilities=compileAbilities(option.card);
      return abilities.some(a=>a.keyword==='exploit')&&abilities.some(a=>
        /\bexploits a creature\b/i.test(a.trigger||'')&&counterTargetSpec(a)?.legal(top,null,gameState));
    });
    if(exploiter)return {thoughtProcess:`Flashing in ${exploiter.card.name} to exploit and counter "${top.card?.name||'that object'}".`,
      dialogue:'',actions:[{type:'CAST_SPELL',cardId: exploiter.card.instanceId, ...faceOf(exploiter.card)}]};
  }

  // EDHREC cluster 528 — Kozilek, the Great Distortion: an opponent's spell
  // (a real one that can be countered) is countered whenever this seat holds
  // a card of exactly its mana value — the stack spec admits no other — and
  // the cost discards the one of those it values least (autoCostChoices,
  // engine/shedOrder.js). Ahead of the counterspells: it spends no mana.
  if (top && isSeatId(top.controller) && top.controller !== 'ai' && !top.isAbility && !top.card?.isAbility &&
      !top.isTrigger && !top.card?.isTrigger && !top.countered && !spellCantBeCountered(gameState, top)) {
    const kozilek = options.abilities.find(({ card, ability }) => discardBoundX(ability) &&
      zoneTargetCandidates(gameState, { ...triggerTargetSpec(ability, card), sourceCard: card }, 'ai').some(c => c.instanceId === top.instanceId));
    if (kozilek) return { thoughtProcess: `Countering "${top.card?.name || 'that spell'}" with ${kozilek.card.name}.`, dialogue: '',
      actions: [{ type: 'ACTIVATE_ABILITY', cardId: kozilek.card.instanceId, abilityId: kozilek.ability.id, targetCardId: top.instanceId }] };
  }

  // 1. Counter an opponent's spell (3C: any seat but this one — the spell of
  //    a third seat is as worth countering as the human's). Only a real spell
  //    — countering a trigger or an ability is a different (and usually
  //    wrong) thing to spend on.
  // EDHREC — a spell that can't be countered (its own text, a Rhythm of the
  // Wild on its controller's board, Mistrise Village's stamp) is not worth a
  // counter; the seat keeps it for the next one.
  // 0.51.0 fix pass — a TRIGGERED ability is marked `isTrigger`, not
  // `isAbility`: a Maddening Hex cast trigger read as a spell here, and the
  // practice actor spent its Counterspell on it.
  if (top && isSeatId(top.controller) && top.controller !== 'ai' && !top.isAbility && !top.card?.isAbility &&
      !top.isTrigger && !top.card?.isTrigger && !top.countered && !spellCantBeCountered(gameState, top)) {
    let counter = null, counterMode = null, counterExtras = [], counterGroups = null;
    for (const option of options.spells) {
      if (!/counter target/.test(text(option.card))) continue;
      // EDHREC cluster 120 — a pitched counter (Force of Will) costs two
      // cards, so it answers only a spell worth three mana or more.
      if (option.pitched ? spellManaValue({ ...(top.card || {}), xValue: top.card?.xValue || 0 }) < 3 : responseCastChoices(gameState, option.card) === null) continue;
      // EDHREC cluster 550 (review) — Mystical Dispute, Out of Air: priced from the spell it counters.
      if (!option.pitched && !aimPayable(gameState, option.card, [top.instanceId])) continue;
      const modal = soleModalClause(option.card);
      if (modal) {
        const mode = (modalTargetSpecs(option.card) || []).findIndex(spec => spec?.counterFilter &&
          zoneTargetCandidates(gameState,spec,'ai').some(c => c.instanceId === top.instanceId));
        if (mode < 0) continue;
        // EDHREC cluster 130 — a "choose two" counter (Cryptic Command,
        // Silumgar's Command) needs its other modes filled too.
        const { min } = modalChoiceRange(modal, gameState, 'ai');
        const extras = min > 1 ? fillResponseModes(gameState, option.card, modal, mode, min - 1) : [];
        if (!extras) continue;
        counterMode = mode; counterExtras = extras;
      } else if (spellSlots(option.card)) {
        // "Counter target spell. Return target permanent …" (CR 601.2c): this spell, and the rest of what it prints.
        counterGroups = chooseGroupedTargets(gameState, option.card, 'ai', top.instanceId);
        if (!counterGroups.some(g => g.targetId === top.instanceId)) { counterGroups = null; continue; }
      } else if (spellAimCandidates(gameState, option.card, 'ai')?.some(c => c.instanceId === top.instanceId) === false) continue; // CR 601.2c — Negate names no creature spell.
      counter = option; break;
    }
    if (counter) {
      return {
        thoughtProcess: `Countering "${top.card?.name || 'that spell'}" with ${counter.card.name}.`,
        dialogue: pick(DIALOGUE.cast, (gameState.turnNumber || 0) + 1),
        actions: [{
          type: 'CAST_SPELL',
          cardId: counter.card.instanceId, ...faceOf(counter.card),
          ...(counterGroups ? {targetGroups:counterGroups} : counterMode === null ? {targetCardId:top.instanceId} : (() => {
            const picks = [{ index: counterMode, targetId: top.instanceId }, ...counterExtras].sort((a, b) => a.index - b.index);
            return { chosenModes: picks.map(p => p.index), targetCardIds: picks.flatMap(p => p.targetId ? [p.targetId] : []) };
          })()),
          ...(counter.pitched ? { pitched: true } : responseCastChoices(gameState, counter.card))
        }]
      };
    }
  }

  if (top?.card && isSeatId(top.controller) && !top.isAbility && !top.card.isAbility && !top.isTrigger && !top.card.isTrigger && !top.countered) {
    for (const option of options.spells) {
      const answer = stackAnswer(gameState, option, top);
      if (answer) return answer;
    }
  }

  // EDHREC cluster 527 — Angel's Grace against what would be lethal (graceThreat above).
  {
    const grace = options.spells.find(({ card }) => graceSpell(card));
    const choices = grace && !(gameState.gameResultLocksThisTurn || []).some(l => l.seat === 'ai') && graceThreat(gameState) ? responseCastChoices(gameState, grace.card) : null;
    if (choices) return { thoughtProcess: `Casting ${grace.card.name} — this would be lethal.`, dialogue: '',
      actions: [{ type: 'CAST_SPELL', cardId: grace.card.instanceId, ...faceOf(grace.card), ...choices }] };
  }

  // Graveyard removal can interrupt an opponent's announced recursion target.
  if (top && top.controller !== 'ai') {
    const ids = top.targetCardIds?.length ? top.targetCardIds : [top.targetCardId];
    for (const { card } of options.spells) {
      const specs = modalTargetSpecs(card) || [];
      // EDHREC cluster 514 — never by handing the card to its owner (Naya Charm).
      const mode = specs.findIndex(spec => spec?.zone === 'graveyard' && !spec.beneficialTarget &&
        zoneTargetCandidates(gameState, spec, 'ai').some(c => ids.includes(c.instanceId)));
      if (mode < 0) continue;
      const target = zoneTargetCandidates(gameState, specs[mode], 'ai').find(c => ids.includes(c.instanceId));
      return { thoughtProcess:`Exiling "${target.name}" before the opponent's ability can use it.`, dialogue:'',
        actions:[{type:'CAST_SPELL',cardId:card.instanceId,...faceOf(card),chosenModes:[mode],targetCardIds:[target.instanceId]}] };
    }
  }

  // EDHREC cluster 139 — Settle the Wreckage, in the combat of the opponent
  // attacking this seat: aimed at that player, cast only when exiling its
  // attackers costs it more than this seat (the lands it fetches aside).
  {
    // Worth it only against a real attack (one card plus its power each,
    // six or more: two Bears, or one 5-power creature), since each exiled
    // attacker hands its controller a land; and only at a seat it may target.
    const settle = options.spells.find(({ card }) => compiledSpellTargetSpec(card)?.targetPlayerWipe);
    const bySeat = new Map();
    if (settle) for (const c of attackersAimedAt(gameState, 'ai')) {
      const seat = seatOfPermanent(gameState, c.instanceId);
      if (seat && seat !== 'ai') bySeat.set(seat, (bySeat.get(seat) || 0) + 1 + Math.max(0, Number(effectiveStats(gameState, c).power) || 0));
    }
    const legalSeats = settle ? zoneTargetCandidates(gameState, compiledSpellTargetSpec(settle.card), 'ai').map(c => c.instanceId) : [];
    const attackerSeat = [...bySeat].filter(([seat, w]) => w >= 6 && legalSeats.includes(seat)).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (attackerSeat && responseCastChoices(gameState, settle.card) !== null)
      return { thoughtProcess: `Settling ${labelFor(attackerSeat)}'s attack with ${settle.card.name}.`, dialogue: '',
        actions: [{ type: 'CAST_SPELL', cardId: settle.card.instanceId, ...faceOf(settle.card), targetCardId: attackerSeat, ...responseCastChoices(gameState, settle.card) }] };
  }

  // 2. Instant-speed removal, aimed at the biggest attacker. Held until
  //    something is actually attacking — burning removal on a creature that
  //    is sitting still is how a practice game becomes unwinnable for nobody.
  //    3C — the creatures attacking THIS seat (CR 509.1a), from whichever
  //    opponent declared them; a creature attacking another opponent is not
  //    this seat's problem and the removal is kept. `canTarget` below is
  //    asked about the attacker's real seat.
  const removalStatics = computeStatics(gameState);
  const attackers = attackersAimedAt(gameState, 'ai')
    .map(card => ({ card, seat: seatOfPermanent(gameState, card.instanceId) }))
    .sort((a, b) => getStats(b.card, removalStatics.get(b.card.instanceId)).power - getStats(a.card, removalStatics.get(a.card.instanceId)).power);
  if (attackers.length > 0) {
    // EDHREC cluster 521 — and Commit, whose permanent target goes into a library.
    const removes = ({ card }) => (/destroy target|exile target/.test(text(card)) &&
      (!!soleModalClause(card) || !['graveyard', 'players', 'stack'].includes(compiledSpellTargetSpec(card)?.zone)) && !compiledSpellTargetSpec(card)?.ownSideOnly) ||
      !!fixedSpellTargetSpec(card, gameState, 'ai')?.spells;
    // The first that has an attacker to take: one that has none keeps no other waiting.
    for (const option of options.spells.filter(removes)) {
      const answer = removalAnswer(gameState, option, attackers);
      if (answer) return answer;
    }
  }
  return pass('Holding my instants for a better moment.');
};
