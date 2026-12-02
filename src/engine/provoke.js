// EDHREC cluster 560 — Provoke (CR 702.39): "Whenever this creature attacks,
// you may choose to have target creature defending player controls untap and
// block this creature this combat if able."
//
// Multiple instances trigger separately (CR 702.39b): printed provoke compiles
// as a trigger; granted provoke (Hunter Sliver's "All Sliver creatures have
// provoke.") emits one trigger per instance on the `attack` event.
//
// Target is announced onto the stack (`pendingZoneTarget` for human, ranked
// policy for AI) so Ward / Heroic / becameTarget see it and no-legal-target
// removes the trigger (CR 603.3d). On resolution, the controller decides
// whether to untap and force the block (`pendingResolutionChoice` with
// `provoke` resumer for human, tactical evaluation for AI).

import { findPermanent, labelFor, seatIsHuman, isEliminated, zoneKey } from './seats';
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine, extraTriggerTimes } from './replacements';
import { registerResumer } from './resumers';
import { applyMutations } from './mutations';
import { blockPairError } from '../services/combat';
import { hasKeywordWithStatics } from '../services/rules';
import { canTarget } from './targeting';
import { PROVOKE_TRIGGER, isProvokeAbility, provokeAbility } from './provokeShape';
export { PROVOKE_TRIGGER, isProvokeAbility, provokeAbility };

export const provokeTargetSpec = (ability, sourceCard, triggerContext) => {
  if (!isProvokeAbility(ability)) return null;
  const defenderSeat = triggerContext?.payload?.defender || triggerContext?.defender || ability?.targetSeat || null;
  return {
    zone: 'battlefield',
    min: 1,
    max: 1,
    sourceCard,
    entryIdentity: true,
    targetSeat: defenderSeat || '__none__',
    provoke: true,
    hint: 'creature defending player controls',
    legal: (card, statics) => /\bcreature\b/i.test(effectiveTypeLine(card, statics))
  };
};

export const grantedProvokeTriggersFor = (state, event, makeItem) => {
  if (!event || event.type !== 'attack' || !event.subject || isEliminated(state, event.controller)) return [];
  const statics = computeStatics(state);
  const card = event.subject;
  const rec = statics.get(card.instanceId);
  if (!rec || !/\bcreature\b/i.test(effectiveTypeLine(card, statics))) return [];
  const staticCount = Math.max(rec.keywordInstances?.provoke || 0, rec.grantedKeywords?.includes('provoke') ? 1 : 0);
  const tempCount = (card.tempKeywordGrants || [])
    .filter(g => g.keyword === 'provoke' && (rec.abilityLossAt == null || g.timestamp > rec.abilityLossAt)).length;
  const total = staticCount + tempCount;
  if (!total) return [];
  const copies = Math.max(0, 1 + extraTriggerTimes(state, card, event.controller, event, statics));
  return Array.from({ length: total }, (_, index) =>
    Array.from({ length: copies }, () => makeItem(card, event.controller, event, provokeAbility(card, index)))
  ).flat();
};

const combatOutcomeScore = (state, statics, attacker, candidate, defenderSeat) => {
  const defendingField = state?.[zoneKey(defenderSeat, 'Battlefield')] || [];
  const canBlock = !blockPairError(attacker, { ...candidate, tapped: false }, statics, { defendingField });
  if (!canBlock) return -1000;
  const aStats = effectiveStats(state, attacker);
  const cStats = effectiveStats(state, candidate);
  const aFirst = hasKeywordWithStatics(attacker, 'first strike', statics) || hasKeywordWithStatics(attacker, 'double strike', statics);
  const cFirst = hasKeywordWithStatics(candidate, 'first strike', statics) || hasKeywordWithStatics(candidate, 'double strike', statics);
  const aDeath = hasKeywordWithStatics(attacker, 'deathtouch', statics);
  const cDeath = hasKeywordWithStatics(candidate, 'deathtouch', statics);
  const aIndest = hasKeywordWithStatics(attacker, 'indestructible', statics);
  const cIndest = hasKeywordWithStatics(candidate, 'indestructible', statics);
  const absorb = (statics.get(candidate.instanceId)?.absorbValues || []).reduce((n, v) => n + v, 0);
  const aDmgToC = Math.max(0, aStats.power - absorb);
  const aKillsC = !cIndest && (aDmgToC >= cStats.toughness || (aDeath && aDmgToC > 0));
  const aAbsorb = (statics.get(attacker.instanceId)?.absorbValues || []).reduce((n, v) => n + v, 0);
  const cDmgToA = Math.max(0, cStats.power - aAbsorb);
  const cKillsA = !aIndest && (cDmgToA >= aStats.toughness || (cDeath && cDmgToA > 0)) && !(aKillsC && aFirst && !cFirst);
  if (aKillsC && !cKillsA) return 500 + (candidate.cmc || 0) * 10 + cStats.power * 5 + (candidate.tapped ? 15 : 0);
  if (aKillsC && cKillsA) return 100 + ((candidate.cmc || 0) - (attacker.cmc || 0)) * 10 + (cStats.power + cStats.toughness - aStats.power - aStats.toughness);
  if (!aKillsC && !cKillsA) return candidate.tapped ? -50 : 10;
  return -500 - (cStats.power + cStats.toughness);
};

export const rankProvokeTargets = (state, item, candidates) => {
  const source = item?.card?.originalCard;
  const live = source ? findPermanent(state, source.instanceId)?.card : null;
  const attacker = live && (live.enteredAt ?? null) === (source?.enteredAt ?? null) ? live : source;
  const defenderSeat = item?.triggerContext?.payload?.defender || item?.card?.ability?.targetSeat;
  if (!attacker || !defenderSeat) return candidates;
  const statics = computeStatics(state);
  return [...candidates].sort((a, b) =>
    combatOutcomeScore(state, statics, attacker, b, defenderSeat) -
    combatOutcomeScore(state, statics, attacker, a, defenderSeat)
  );
};

const liveAttackerOf = (state, item) => {
  const source = item?.card?.originalCard;
  const found = source ? findPermanent(state, source.instanceId)?.card : null;
  return found && !found.phasedOut && (found.enteredAt ?? null) === (source?.enteredAt ?? null) ? found : null;
};

const legalTargetOf = (state, item) => {
  const defender = item?.triggerContext?.payload?.defender || item?.triggerContext?.defender || item?.card?.ability?.targetSeat || null;
  const targetFound = item?.targetCardId ? findPermanent(state, item.targetCardId) : null;
  if (!targetFound || targetFound.card.phasedOut) return null;
  if ((targetFound.card.enteredAt ?? null) !== (item.targetEnteredAt ?? null)) return null;
  if (defender && targetFound.seat !== defender) return null;
  const statics = computeStatics(state);
  if (!/\bcreature\b/i.test(effectiveTypeLine(targetFound.card, statics))) return null;
  const source = liveAttackerOf(state, item) || item?.card?.originalCard || item?.card;
  if (!canTarget(source, item.controller, targetFound.card, targetFound.seat, statics, 'ability')) return null;
  return targetFound;
};

const shouldAiAcceptProvoke = (state, item, attacker, targetFound) => {
  if (!attacker || !attacker.attacking) return false;
  const statics = computeStatics(state);
  const score = combatOutcomeScore(state, statics, attacker, targetFound.card, targetFound.seat);
  if (score > 0) return true;
  if (score <= -1000) return false;
  // Even if our provoker would die without killing the blocker, pulling an
  // untapped blocker away can open lethal/heavy damage from other attackers.
  if (!targetFound.card.tapped) {
    const otherPower = (state?.[zoneKey(item.controller, 'Battlefield')] || [])
      .filter(c => c.attacking && c.instanceId !== attacker.instanceId && !c.phasedOut)
      .reduce((n, c) => n + Math.max(0, effectiveStats(state, c).power), 0);
    if (otherPower >= Math.max(3, effectiveStats(state, attacker).power + 2)) return true;
  }
  return false;
};

const finishProvoke = (state, itemId, accept, ctx = {}) => {
  const item = (state.stack || []).find(i => i.instanceId === itemId);
  if (!item) return state;
  const popped = { ...state, stack: state.stack.filter(i => i !== item) };
  const attackerName = item.card?.originalCard?.name || item.card?.name || 'Provoke';
  const targetFound = legalTargetOf(popped, item);
  if (!targetFound) {
    return { ...popped, logHistory: [...(popped.logHistory || []), `[Provoke] "${attackerName}" fizzles — its target is no longer legal.`] };
  }
  if (!accept) {
    return {
      ...popped,
      logHistory: [...(popped.logHistory || []), `[Provoke] "${attackerName}": ${labelFor(item.controller)} declines to provoke "${targetFound.card.name}".`]
    };
  }
  const liveAttacker = liveAttackerOf(popped, item);
  const muts = [{ type: 'TAP_UNTAP_CARD', cardId: targetFound.card.instanceId, tapped: false }];
  if (liveAttacker && liveAttacker.attacking) {
    muts.push({
      type: 'BIND_BLOCK',
      cardId: targetFound.card.instanceId,
      attackerId: liveAttacker.instanceId,
      attackerEnteredAt: liveAttacker.enteredAt ?? null,
      attackerName: liveAttacker.name,
      must: true,
      combatOnly: true
    });
  }
  const logged = {
    ...popped,
    logHistory: [
      ...(popped.logHistory || []),
      liveAttacker && liveAttacker.attacking
        ? `[Provoke] "${attackerName}" provokes "${targetFound.card.name}" — it untaps and must block "${attackerName}" this combat if able.`
        : `[Provoke] "${attackerName}" untaps "${targetFound.card.name}" ("${attackerName}" is no longer attacking).`
    ]
  };
  return applyMutations(logged, muts, item.controller, { ...ctx, resolvingCard: null });
};

registerResumer('provoke', (request, ctx) => ({
  decide: () => 1,
  settle: (state, answers) => finishProvoke(state, request.payload.itemId, answers.at(-1)?.answer === 0, ctx)
}));

/** The human's provoke decision, rebuilt deterministically from the stack item and board, or null. */
export const expectedProvokeRequest = (state, item) => {
  if (!item?.card?.isTrigger || !isProvokeAbility(item.card.ability) || !seatIsHuman(state, item.controller)) return null;
  const targetFound = legalTargetOf(state, item);
  if (!targetFound) return null;
  const attackerName = item.card?.originalCard?.name || item.card?.name || 'Creature';
  return {
    type: 'resolutionChoice',
    kind: 'options',
    controller: item.controller,
    who: item.controller,
    audience: item.controller,
    sourceCardName: attackerName,
    labels: [
      `Untap "${targetFound.card.name}" and force it to block "${attackerName}"`,
      'Decline'
    ],
    prompt: `Provoke ("${attackerName}"): untap "${targetFound.card.name}" and have it block "${attackerName}" this combat if able?`,
    min: 1,
    max: 1,
    resumeKey: 'provoke',
    remainingSeats: [],
    answers: [],
    payload: { itemId: item.instanceId }
  };
};

export const resolveProvoke = (state, item, ctx = {}) => {
  const targetFound = legalTargetOf(state, item);
  if (!targetFound) {
    return { handled: true, state: finishProvoke(state, item.instanceId, false, ctx) };
  }
  const request = expectedProvokeRequest(state, item);
  if (request) {
    return { handled: true, state: { ...state, pendingResolutionChoice: request } };
  }
  const liveAttacker = liveAttackerOf(state, item);
  const accept = shouldAiAcceptProvoke(state, item, liveAttacker, targetFound);
  return { handled: true, state: finishProvoke(state, item.instanceId, accept, ctx) };
};
