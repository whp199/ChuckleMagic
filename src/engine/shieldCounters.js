// Shield counters (CR 122.1c). One or more of them on a permanent are one
// replacement effect ("If this permanent would be destroyed as the result of
// an effect, instead remove a shield counter from it") and one prevention
// effect ("If damage would be dealt to this permanent, prevent that damage
// and remove a shield counter from it"). Destruction by a rule (lethal damage
// already marked) is no effect and takes the permanent all the same.
import { normalizeCounters } from '../services/rules';
import { zoneKey, seatsOf } from './seats';

export const shieldCountersOn = card => Math.max(0, Number(normalizeCounters(card).shield) || 0);

/** The permanent after its shield counter took the destruction. */
export const spendShieldCounter = card => {
  const counters = { ...normalizeCounters(card) };
  if ((counters.shield || 0) > 1) counters.shield -= 1; else delete counters.shield;
  return { ...card, counters };
};

/** The damage preventions, for the layer that replaces damage (replacements.js). */
export const shieldCounterReplacements = state => seatsOf(state).flatMap(side => (state?.[zoneKey(side, 'Battlefield')] || [])
  .filter(card => !card.phasedOut && shieldCountersOn(card) > 0)
  .map(card => ({ id: `${card.instanceId}:shieldCounter`, source: card.name, sourceInstanceId: card.instanceId, side, event: 'damage',
    mode: 'preventAll', scope: 'shieldCounter', charges: shieldCountersOn(card), reward: { kind: 'shieldCounter', cardId: card.instanceId } })));

/**
 * Damage dealt at the same time is one event (CR 510.2): however many sources
 * dealt it, one counter is removed for it.
 */
export const oneShieldCounterEach = rewards => (rewards || []).filter((x, i, list) => x.reward?.kind !== 'shieldCounter' ||
  list.findIndex(y => y.effectId === x.effectId && y.step === x.step) === i);
