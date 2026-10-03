// EDHREC cluster 267 — cards exiled by an object, linked to it (CR 607.2a):
// the exile stamps `exiledBy` ({ id, enteredAt, name, untilLeaves }) on the
// card as it lands, and the stamp is shed when the card leaves exile.
//
// "Exile target … until this enchantment leaves the battlefield" (Banishing
// Light, Touch the Spirit Realm, Hostage Taker) is a DURATION, not a trigger
// (CR 610.3a): the card returns under its owner's control as soon as the
// exiling object is no longer on the battlefield as the same object — which
// applyMutations checks as each batch closes. If the object left before the
// exile happened, nothing is exiled at all (CR 610.3c). "The exiled card"
// (Skyclave Apparition's and Oblivion Ring's leave triggers) is read back off
// the same stamp.
import { seatsOf, zoneKey, findPermanent } from './seats';
import { ownerOf } from './ownership';

/** The stamp an exile by `source` carries. */
export const exiledByStamp = (source, { untilLeaves = false } = {}) => source?.instanceId
  ? { id: source.instanceId, enteredAt: source.enteredAt ?? null, name: source.name || 'its source', ...(untilLeaves ? { untilLeaves: true } : {}) }
  : null;

/** Is the exiling object still on the battlefield as the same object? (Phasing is not leaving.) */
export const exilingObjectPresent = (state, stamp) => {
  const hit = stamp?.id ? findPermanent(state, stamp.id) : null;
  return !!hit && (hit.card.enteredAt ?? null) === (stamp.enteredAt ?? null);
};

/** Every exiled card linked to `source` (the same object), with its owner. */
export const cardsExiledBy = (state, source) => seatsOf(state).flatMap(seat => (state[zoneKey(seat, 'Exile')] || [])
  .filter(c => c.exiledBy && c.exiledBy.id === source?.instanceId && (c.exiledBy.enteredAt ?? null) === (source?.enteredAt ?? null))
  .map(card => ({ card, seat, owner: ownerOf(card, seat) })));

/** The "until ~ leaves" cards whose exiling object has left. */
export const untilLeavesDue = (state) => seatsOf(state).flatMap(seat => (state[zoneKey(seat, 'Exile')] || [])
  .filter(c => c.exiledBy?.untilLeaves && !exilingObjectPresent(state, c.exiledBy))
  .map(card => ({ card, seat, owner: ownerOf(card, seat) })));
