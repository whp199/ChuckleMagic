// EDHREC cluster 283 — a free cast once each turn:
//   "Once each turn, you may pay {0} rather than pay the mana cost for a spell
//    you cast with mana value X or less, where X is the number of time
//    counters on this enchantment."                          (As Foretold)
//   "… for a colorless spell you cast from your hand."    (Darksteel Monolith)
//   "… for a spell you cast from exile."                        (Warped Space)
//   "Once during each of your turns, you may cast a spell from your hand or
//    the top of your library without paying its mana cost."
//                                                   (One with the Multiverse)
// Each source gives one such cast per turn. The use is spent as the spell is
// put on the stack (events.js pushSpellToStack reads the card's `onceFree`,
// the source's id) and recorded in `state.onceFreeCasts` by turn. A spell
// with {X} in its cost is never offered one, as no free cast is (statics.js
// staticFreeCastFor).
import { zoneKey } from './seats';
import { turnOrdinal } from './phases';
import { computeStatics, hasLostAllAbilities, castZoneOf } from './statics';
import { spellManaValue } from './delayedMana';
import { cardColors } from './colors';
import { normalizeCounters } from '../services/rules';

/** The once-each-turn free cast a printed line grants, or null. */
export const onceFreeCastOf = (line) => {
  const t = String(line || '').trim().replace(/[‘’]/g, "'");
  let m = t.match(/^once each turn, you may pay \{0\} rather than pay the mana cost for a spell you cast with mana value x or less, where x is the number of ([\w-]+) counters on this (?:enchantment|artifact|creature|permanent)\.?$/i);
  if (m) return { counterType: m[1].toLowerCase() };
  m = t.match(/^once each turn, you may pay \{0\} rather than pay the mana cost for an? (colorless )?spell you cast(?: from (your hand|exile))?\.?$/i);
  if (m) return { ...(m[1] ? { colorless: true } : {}), ...(m[2] ? { from: [/hand/i.test(m[2]) ? 'hand' : 'exile'] } : {}) };
  if (/^once during each of your turns, you may cast a spell from your hand or the top of your library without paying its mana cost\.?$/i.test(t))
    return { from: ['hand', 'library'], ownTurnOnly: true };
  return null;
};

const zoneOf = (state, seat, card) =>
  (state[zoneKey(seat, 'Library')] || [])[0]?.instanceId === card.instanceId ? 'library' : castZoneOf(state, seat, card) || 'hand';

/** The permanent whose once-each-turn free cast `seat` may use for `card` now, or null. */
export const onceFreeCastSource = (state, seat, card, from = null) => {
  if (!state || !seat || !card || /\{X\}/i.test(String(card.manaCost || ''))) return null;
  const zone = from || zoneOf(state, seat, card), turn = turnOrdinal(state), used = state.onceFreeCasts || {};
  let statics = null;
  for (const source of state[zoneKey(seat, 'Battlefield')] || []) {
    if (source.phasedOut || used[source.instanceId] === turn) continue;
    for (const line of String(source.rulesText || '').split('\n')) {
      const shape = onceFreeCastOf(line);
      if (!shape) continue;
      if (statics === null) statics = computeStatics(state);
      if (hasLostAllAbilities(statics, source)) break;
      if (shape.ownTurnOnly && state.activePlayer !== seat) continue;
      if (shape.from && !shape.from.includes(zone)) continue;
      if (shape.colorless && cardColors(card).size) continue;
      if (shape.counterType && spellManaValue({ ...card, xValue: 0 }) > (normalizeCounters(source)[shape.counterType] || 0)) continue;
      return source;
    }
  }
  return null;
};

/** `state` with `sourceId`'s free cast spent for this turn. */
export const spendOnceFreeCast = (state, sourceId) => sourceId
  ? { ...state, onceFreeCasts: { ...(state.onceFreeCasts || {}), [sourceId]: turnOrdinal(state) } } : state;
