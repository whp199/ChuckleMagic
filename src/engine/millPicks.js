import { zoneKey } from './seats';
import { matchesFilter } from './abilityCosts';
import { isPermanentCard } from './mutations';

// EDHREC cluster 327 — the pick after a mill. The pool is the graveyard as
// the mill left it, narrowed by the picker's type filter, its mana value cap
// ("a creature card with mana value 2 or less", Tyvar, Jubilant Brawler) and
// "milled this way" / "from among the milled cards" (Zoological Study, Fetch
// Quest): the cards the mill itself put there. A land returned "tapped"
// (Blossoming Tortoise, Teval) enters tapped.

/** The cards new to `seat`'s graveyard between two states, the resolving card excluded. */
export const milledIdsBetween = (before, after, seat, excludeIds = []) => {
  const key = zoneKey(seat, 'Graveyard'), had = new Set((before?.[key] || []).map(c => c.instanceId));
  return (after?.[key] || []).map(c => c.instanceId).filter(id => !had.has(id) && !excludeIds.includes(id));
};

// A spell that is still resolving is on the stack, not in its owner's
// graveyard (CR 608.2n), though its card is filed before the pick is made:
// "return an instant or sorcery card from your graveyard" never finds itself.
export const pickerPool = (state, seat, picker, source, milledIds = null) => {
  const filter = picker?.filter && picker.filter !== 'card' ? picker.filter : null;
  const resolving = /\b(?:instant|sorcery)\b/i.test(source?.typeLine || '') ? source.instanceId : null;
  // "A permanent card" (Acolyte of Affliction) is no instant or sorcery card (CR 110.4a).
  const permanent = /\bpermanent\b/i.test(filter || '');
  return (state?.[zoneKey(seat, 'Graveyard')] || []).filter(c => (!resolving || c.instanceId !== resolving) && (!filter || matchesFilter(c, filter, source)) &&
    (!permanent || isPermanentCard(c)) &&
    (picker?.maxManaValue == null || (Number(c.cmc) || 0) <= picker.maxManaValue) &&
    (!picker?.milledOnly || (milledIds || []).includes(c.instanceId)));
};

export const pickerMove = (card, picker, seat) => ({ type: 'MOVE_CARD', cardId: card.instanceId,
  to: picker.kind === 'reanimate' ? 'battlefield' : 'hand', controller: seat,
  ...(picker.kind === 'reanimate' && picker.tapped ? { tapped: true } : {}) });
