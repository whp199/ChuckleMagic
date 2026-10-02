// EDHREC cluster 239 — hideaway (CR 702.75): "When this permanent enters,
// look at the top N cards of your library. Exile one of them face down and
// put the rest on the bottom of your library in a random order. The exiled
// card gains 'Any player who has controlled the permanent that exiled this
// card may look at this card in the exile zone.'"
//
// The hidden card is face down in its owner's exile, tagged with the
// permanent that hid it (`hideawayOf`, the payoff's key since 0.7.7) and the
// seat that controlled it (`hiddenBy`, a seat value the mirror swaps): that
// seat sees it (concealedCard.js, the prompt builder), nobody else does, and
// no log line names it until it is played. A leaf over seats.js.

import { seatsOf, zoneKey } from './seats';

/** The card as hideaway exiles it: face down, linked to its permanent and its hider. */
export const hiddenAwayCard = (card, sourceId, seat) => sourceId
  ? { ...card, hideawayOf: sourceId, faceDown: true, hiddenBy: seat }
  : { ...card, hideawayOf: null };

/** Every card a permanent has hidden away, oldest first, across the exile piles. */
export const hiddenCardsOf = (state, sourceId) => !state || !sourceId ? []
  : seatsOf(state).flatMap(seat => (state[zoneKey(seat, 'Exile')] || []).filter(c => c.hideawayOf === sourceId));

/** May this seat look at this exiled card? (its hider; everyone, once it is face up) */
export const seesHiddenCard = (card, viewer) => !!card?.hideawayOf && !!card.faceDown && !!viewer && card.hiddenBy === viewer;

/** The table's line for a hide: never the card's name. */
export const hideawayLog = (label, sourceName) => `${label} hides a card away face down${sourceName ? ` with "${sourceName}"` : ''}; the rest go to the bottom in a random order.`;
