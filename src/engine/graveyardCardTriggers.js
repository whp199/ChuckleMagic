// "Whenever a creature card is put into a graveyard from anywhere other than
// the battlefield …" and "Whenever a creature card leaves your graveyard …":
// one trigger for each card (CR 603.2c), unlike "one or more cards".
//
// An arrival is announced where every arrival is observed (graveyardArrivals.js),
// with the zone the card came from; a departure by the batch that moved the card
// (mutations.js). This leaf reads the condition and answers whether it takes one
// card; the event bus registers itself here (events.js), being loaded after it.

import { liveSeats, zoneKey } from './seats';
import { saying } from './fieldTexts';

const KIND = '(?:(creature|artifact|enchantment|land|permanent|nonland) )?';
const ARRIVES = new RegExp(`^whenever an? ${KIND}card is put into (a|your|an opponent['’]s) graveyard from (anywhere other than the battlefield|anywhere|(?:a|your|their) library)$`, 'i');
const LEAVES = new RegExp(`^whenever an? ${KIND}card leaves your graveyard( during your turn)?$`, 'i');
const DIES = /^whenever (?:a|another) (?:nontoken )?creature dies$/i;
const FROM_FIELD = /^whenever (?:an?|another) (?:artifact|creature|permanent) (?:you control )?is put into (?:a|your) graveyard from the battlefield$/i;

export const graveyardCardWatchOf = trigger => {
  const t = String(trigger || '').trim();
  let m = ARRIVES.exec(t);
  if (m) return { event: 'graveyardCardArrived', type: m[1]?.toLowerCase() || null, whose: m[2].toLowerCase().replace(/’/g, "'"),
    ...(/library/i.test(m[3]) ? { from: 'Library' } : /other than/i.test(m[3]) ? { notFrom: 'Battlefield' } : {}) };
  m = LEAVES.exec(t);
  return m ? { event: 'graveyardCardLeft', type: m[1]?.toLowerCase() || null, whose: 'your', ownTurn: !!m[2] } : null;
};
export const GRAVEYARD_CARD_ARRIVED = ARRIVES, GRAVEYARD_CARD_LEFT = LEAVES;
/** Text a permanent prints when it listens for either event. */
export const GRAVEYARD_CARD_LISTENER = /\bcard leaves your graveyard\b|\bcard is put into (?:a|your|an opponent['’]s) graveyard from\b/i;

const listens = c => !c.phasedOut && GRAVEYARD_CARD_LISTENER.test(c.rulesText || '');
// …and one that returns itself listens from the graveyard (Centaur Vinecrasher, CR 113.6k).
const listensThere = c => /\breturn this card from your graveyard\b/i.test(c.rulesText || '') && listens(c);
const saysListener = text => GRAVEYARD_CARD_LISTENER.test(text);
export const hasGraveyardCardListener = state => liveSeats(state).some(side => saying(state[zoneKey(side, 'Battlefield')], saysListener).some(c => !c.phasedOut) || saying(state[zoneKey(side, 'Graveyard')], saysListener).some(listensThere));

let announcer = null;
export const setGraveyardCardAnnouncer = fn => { announcer = fn; };
// Where the card was before; a card in no such zone was a spell.
const zoneBefore = (state, id) => ['Battlefield', 'Library', 'Hand', 'Exile'].find(zone =>
  liveSeats(state).some(side => (state[zoneKey(side, zone)] || []).some(c => c.instanceId === id))) || 'Stack';
/** The cards that reached `owner`'s graveyard, one event each. */
export const announceGraveyardCards = (before, state, owner, cards, ctx) => (!announcer || !cards.length || !hasGraveyardCardListener(state) ? state
  : cards.reduce((next, card) => announcer(next, { type: 'graveyardCardArrived', controller: owner, subject: card, payload: { from: zoneBefore(before, card.instanceId) } }, ctx), state));

const isKind = (card, kind) => {
  const line = String(card?.typeLine || '');
  if (!kind) return true;
  if (kind === 'nonland') return !/\bland\b/i.test(line);
  if (kind === 'permanent') return /\b(?:creature|artifact|enchantment|land|planeswalker|battle)\b/i.test(line);
  return new RegExp(`\\b${kind}\\b`, 'i').test(line);
};
/** Does the condition take this card, in the graveyard of `owner`, for `controller`'s permanent? */
export const graveyardCardMatches = (watch, eventType, { controller, owner, subject, from, activePlayer, listenerId } = {}) => {
  if (!watch || watch.event !== eventType || !subject || !isKind(subject, watch.type)) return false;
  if (watch.whose === 'your' && owner !== controller) return false;
  if (watch.whose === "an opponent's" && owner === controller) return false;
  if (watch.from && from !== watch.from) return false;
  if (watch.notFrom && from === watch.notFrom) return false;
  if (watch.ownTurn && activePlayer && activePlayer !== controller) return false;
  // It looks back (CR 603.10a): the card itself was not on the battlefield yet.
  return !(eventType === 'graveyardCardLeft' && subject.instanceId === listenerId);
};

/**
 * One printed line with several conditions, "Whenever another creature dies,
 * or a creature card is put into a graveyard from anywhere other than the
 * battlefield, or a creature card leaves your graveyard, …" (Syr Konrad, the
 * Grim): the same ability under each of them. Read only when every condition
 * is one of these and one of them is about a graveyard card.
 */
export const splitGraveyardConditions = line => {
  const s = String(line || '').trim();
  if (!/^whenever /i.test(s) || !GRAVEYARD_CARD_LISTENER.test(s)) return null;
  for (let at = s.length; (at = s.lastIndexOf(', ', at - 1)) > 0;) {
    const parts = s.slice(9, at).split(/,? or (?=(?:an?|another) )/i).map(p => `Whenever ${p.trim()}`);
    if (parts.length > 1 && parts.some(graveyardCardWatchOf) && parts.every(p => graveyardCardWatchOf(p) || DIES.test(p) || FROM_FIELD.test(p)))
      return parts.map(p => `${p}, ${s.slice(at + 2)}`);
  }
  return null;
};
