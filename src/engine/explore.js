// EDHREC cluster 249 — explore: "Reveal the top card of your
// library. Put that card into your hand if it's a land. Otherwise, put a
// +1/+1 counter on this creature, then put the card back or put it into your
// graveyard." And the Map token that lets any creature you control do it:
// "{1}, {T}, Sacrifice this token: Target creature you control explores.
// Activate only as a sorcery."
//
// One EXPLORE mutation is one explore (mutations.js): the reveal, the land to
// the hand or the counter on the creature, then the nonland card's choice —
// a human is asked as a surveil 1 is (lookTop.js, labelled Explore), an engine
// seat keeps a card it can cast soon on top — and the `explored` event
// ("Whenever a creature you control explores", Wildgrowth Walker; "… explores
// a land card", Nicanzil). The emitter (abilities.js) writes one mutation per
// explore, after the replacements: Topography Tracker's "instead it explores,
// then it explores again" doubles each one, and Twists and Turns' "instead
// you scry 1, then that creature explores" puts a scry before each. A leaf.

import { zoneKey } from './seats';

const DOUBLE_RE = /if a creature you control would explore, instead it explores, then it explores again/i;
const SCRY_FIRST_RE = /if a creature you control would explore, instead you scry 1, then that creature explores/i;
const live = (state, side) => (state?.[zoneKey(side, 'Battlefield')] || []).filter(c => !c.phasedOut && !c.faceDown);

/** The explores one printed "explores" becomes for `side`, and whether a scry comes first. */
export const exploreReplacements = (state, side) => ({
  doublers: live(state, side).filter(c => DOUBLE_RE.test(String(c.rulesText || ''))).length,
  scryFirst: live(state, side).filter(c => SCRY_FIRST_RE.test(String(c.rulesText || ''))).length
});

/** The mutations for `times` explores by each of `ids`, replacements applied. */
export const exploreMutations = (state, side, ids, times, sourceName) => {
  const { doublers, scryFirst } = exploreReplacements(state, side);
  const each = Math.min(16, Math.max(0, times) * 2 ** Math.min(doublers, 3));
  return ids.flatMap(cardId => Array.from({ length: each }, () => [
    ...Array.from({ length: scryFirst }, () => ({ type: 'LOOK_TOP', mode: 'scry', controller: side, amount: 1, sourceName })),
    { type: 'EXPLORE', cardId, controller: side, sourceName }
  ]).flat());
};

/**
 * The engine seat's choice for the revealed nonland card: keep it on top
 * when it can be cast soon (mana value no more than its lands plus one),
 * else put it into the graveyard and dig on.
 */
export const exploreAiOrder = (state, data) => {
  const side = data.controller, card = (state[zoneKey(side, 'Library')] || [])[0];
  const lands = live(state, side).filter(c => /\bland\b/i.test(c.typeLine || '')).length;
  const keep = card && (Number(card.cmc) || 0) <= lands + 1;
  const moved = keep ? [] : data.lookedIds;
  return { ...data, movedIds: moved, movedOrder: moved, topOrder: keep ? data.lookedIds : [] };
};
