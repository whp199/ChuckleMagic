import {sameDrawnCard} from './drawReveals';
import { seatsOf, zoneKey } from './seats';
import { spellManaValue } from './delayedMana';
import { commandersInZone } from './commandZone';

// Casting while an effect resolves has its own timing permission. It never
// survives that resolution or permits playing a land.
export const resolutionCastAllowed = (state, card, side) => {
  const request = state?.pendingResolutionCast;
  if (!request || request.controller !== side || !request.cardIds.includes(card?.instanceId)) return false;
  if (!(state.stack || []).some(i => i.instanceId === request.sourceItemId)) return false;
  if (/\bland\b/i.test(card.typeLine || '')) return false;
  if (Number.isFinite(request.maxManaValueExclusive) &&
      spellManaValue({ ...card, xValue: 0 }) >= request.maxManaValueExclusive) return false;
  return resolutionCastCandidates(state).some(c => c.instanceId === card.instanceId);
};

export const resolutionCastCandidates = state => {
  const request = state?.pendingResolutionCast;
  if (!request) return [];
  const pool = request.sourceZone === 'Hand'
    ? state[zoneKey(request.controller, 'Hand')] || []
    // EDHREC cluster 531 — its controller's commanders waiting in the command zone (Geode Golem).
    : request.sourceZone === 'Command' ? commandersInZone(state[zoneKey(request.controller, 'CommandZone')]).map(entry => entry.commander)
    : seatsOf(state).flatMap(side => state[zoneKey(side, request.sourceZone === 'Graveyard' ? 'Graveyard' : 'Exile')] || []);
  return request.cardIds.map(id => pool.find(c => c.instanceId === id)).filter(c => c &&
    (!request.drawReveal || sameDrawnCard(state, request.controller, request.drawReveal) === c));
};

export const resolutionCastCost = (state, card, side) =>
  resolutionCastAllowed(state, card, side) ? state.pendingResolutionCast.alternativeCost || null : null;

// EDHREC cluster 531 — a card a resolution window holds in exile only while
// it is open was found somewhere else (the top of a library, another
// player's hand): its cast is from there, and is no cast from exile.
export const stagedCastFrom = card => (card?.castPermission?.resolutionOnly && card.castPermission.castFrom) || null;
