// EDHREC cluster 301 — "modified" (CR 700.9): a permanent with one or more
// counters on it, an equipped one, or one enchanted by an Aura its controller
// controls (Akki Battle Squad's attackers and its untap).
import { seatsOf, zoneKey } from './seats';
import { normalizeCounters } from '../services/rules';

export const isModified = (state, card, controller) => Object.values(normalizeCounters(card)).some(n => Number(n) > 0) ||
  seatsOf(state).some(seat => (state[zoneKey(seat, 'Battlefield')] || []).some(a => a.attachedTo === card.instanceId && !a.phasedOut &&
    (/\bequipment\b/i.test(a.typeLine || '') || (/\baura\b/i.test(a.typeLine || '') && seat === controller))));
