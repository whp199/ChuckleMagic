// EDHREC cluster 563 — detain (CR 701.29): "Until your next turn, that
// permanent can't attack or block and its activated abilities can't be
// activated." (Lavinia of the Tenth, Martial Law, Azorius Arrester, Lyev
// Skyknight, Inaction Injunction, Tax Collector, New Prahv Guildmage,
// Archon of the Triumvirate, Azorius Justiciar, Lyev Decree, Soulsworn
// Spirit, Isperia's Skywatch).
//
// Each detention is stamped on the permanent as `{ controller, expiresAtTurn,
// sourceId?, sourceName? }`, keyed by the detainer seat and the positional
// turn ordinal of the detainer's next turn (`windowExpiry(..., 'endOfNextTurn')`).
// It clears at the start of the detainer's next turn (normal or extra), or
// when that turn would have begun if they left the game (CR 800.4k; a seat
// that left keeps its place in the count of turns). All activated
// abilities — including mana abilities (CR 701.29a) and loyalty abilities —
// are prohibited while detained, and attacking and blocking are disallowed.

import { liveSeats, opponentsOf, zoneKey } from './seats';
import { turnOrdinal, windowExpiry } from './phases';
import { spellManaValue } from './delayedMana';

/** Build a detain stamp keyed to `controller`'s next turn. */
export const detainStamp = (state, controller, source = null) => ({
  controller,
  expiresAtTurn: windowExpiry(state, controller, 'endOfNextTurn'),
  ...(source?.instanceId ? { sourceId: source.instanceId } : {}),
  ...(source?.name ? { sourceName: source.name } : {})
});

/** Active (unexpired) detain stamps on `card`. */
export const activeDetains = (state, card) => {
  if (!card || card.phasedOut || !Array.isArray(card.detains) || !card.detains.length) return [];
  if (!state) return card.detains;
  const now = turnOrdinal(state);
  return card.detains.filter(d => d && d.controller && now < Number(d.expiresAtTurn));
};

/** True when `card` is currently detained. */
export const isDetained = (state, card) => activeDetains(state, card).length > 0;

/**
 * Permanents matching an untargeted mass detain (Lavinia of the Tenth:
 * "each nonland permanent your opponents control with mana value 4 or less").
 */
export const detainTargetIdsFor = (state, controller, { nonland = false, opponentsOnly = true, mvMax = null, typeOf = null } = {}) => {
  if (!state) return [];
  const sides = opponentsOnly ? opponentsOf(state, controller) : liveSeats(state);
  const ids = [];
  for (const side of sides) {
    for (const c of state[zoneKey(side, 'Battlefield')] || []) {
      if (c.phasedOut) continue;
      const tl = typeOf ? typeOf(c) : String(c.typeLine || '');
      if (nonland && /\bland\b/i.test(tl)) continue;
      if (Number.isFinite(mvMax)) {
        const mv = c.faceDown || c.isFaceDown ? 0 : spellManaValue({ ...c, xValue: 0 });
        if (mv > mvMax) continue;
      }
      ids.push(c.instanceId);
    }
  }
  return ids;
};
