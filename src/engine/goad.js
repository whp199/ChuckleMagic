import { allOf, seatOfPermanent } from './seats';
import { turnOrdinal, windowExpiry } from './phases';
import { hasLostAllAbilities } from './statics';

// Goad is a status, not an ability granted to the creature.
// Multiple effects from one player impose only one pair of requirements.
export const goadersOf = (state, card, statics = null) => {
  if (!card || card.phasedOut) return [];
  const timed = (card.goads || []).filter(g => turnOrdinal(state) < g.expiresAt).map(g => g.controller);
  const auras = allOf(state, 'Battlefield').filter(a => a.attachedTo === card.instanceId &&
    !a.phasedOut && !hasLostAllAbilities(statics, a) &&
    /(?:enchanted|equipped) creature[^.\n]*\bis goaded\b/i.test(a.rulesText || ''));
  return [...new Set([...timed, ...auras.map(a => seatOfPermanent(state, a.instanceId))].filter(Boolean))];
};

export const goadStamp = (state, controller) => ({ controller,
  expiresAt: windowExpiry(state, controller, 'endOfNextTurn') });
