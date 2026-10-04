// EDHREC cluster 316 — what another player's permanents do to a search:
//   Aven Mindcensor      "If an opponent would search a library, that player
//                        searches the top four cards of that library instead."
//   Ashiok, Dream Render "Spells and abilities your opponents control can't
//                        cause their controller to search their library."
//
// One answer for every search path — the search rung, the policy applier,
// the split searches and the registry's tutors and fetches, for an engine
// seat's pick and the human's search window alike: the cards of `owner`'s
// library that `searcher` may find, top first. The library is still
// shuffled afterwards (the instruction to shuffle is not the search).
// `causer` is the controller of the spell or ability that searches: Ashiok
// stops only a player's own spell or ability searching their own library.
//
// A leaf over seats.js; a permanent reads its own printed lines.

import { zoneKey, opponentsOf } from './seats';

const WORD = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const MINDCENSOR_RE = /^if an opponent would search a library, that player searches the top (\w+) cards of that library instead\.?$/i;
const ASHIOK_RE = /^spells and abilities your opponents control can['’]t cause their controller to search their library\.?$/i;
const linesOf = card => String(card?.rulesText || '').split('\n').map(line => line.replace(/\s*\([^()]*\)/g, '').trim());

/** A printed line this module serves (statics.js claims it). */
export const searchHoserLine = line => MINDCENSOR_RE.test(String(line || '').trim()) || ASHIOK_RE.test(String(line || '').trim());

const opposingWith = (state, seat, re) => opponentsOf(state, seat).flatMap(o =>
  (state?.[zoneKey(o, 'Battlefield')] || []).filter(c => !c.phasedOut && linesOf(c).some(line => re.test(line))));

/**
 * The limit on `searcher`'s search of `owner`'s library: `{ none, by }`
 * (Ashiok), `{ top, by }` (Aven Mindcensor), or null.
 */
export const searchLimitOf = (state, searcher, owner = searcher, causer = searcher) => {
  if (!state || !searcher) return null;
  if (owner === searcher && causer === searcher) {
    const ashiok = opposingWith(state, searcher, ASHIOK_RE)[0];
    if (ashiok) return { none: true, by: ashiok.name };
  }
  const censors = opposingWith(state, searcher, MINDCENSOR_RE);
  if (!censors.length) return null;
  const tops = censors.map(c => { const m = linesOf(c).map(line => MINDCENSOR_RE.exec(line)).find(Boolean);
    return WORD[m?.[1]?.toLowerCase()] ?? (Number(m?.[1]) || 4); });
  return { top: Math.min(...tops), by: censors[0].name };
};

/** The cards of `owner`'s library `searcher` may find, top first. */
export const searchableCards = (state, searcher, owner = searcher, causer = searcher) => {
  const library = state?.[zoneKey(owner, 'Library')] || [];
  const limit = searchLimitOf(state, searcher, owner, causer);
  return limit?.none ? [] : limit?.top ? library.slice(0, limit.top) : library;
};

/** The table's line for a limited search, or null. */
export const searchLimitLine = (limit, label) => !limit ? null : limit.none
  ? `${label} can't search their library ("${limit.by}").`
  : `${label} searches only the top ${limit.top} cards of the library ("${limit.by}").`;
