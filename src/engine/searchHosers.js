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

import { zoneKey, opponentsOf, labelFor } from './seats';

const WORD = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const MINDCENSOR_RE = /^if an opponent would search a library, that player searches the top (\w+) cards of that library instead\.?$/i;
const ASHIOK_RE = /^spells and abilities your opponents control can['’]t cause their controller to search their library\.?$/i;
// EDHREC cluster 319 — Opposition Agent.
const AGENT_CONTROL_RE = /^you control your opponents while they['’]re searching their libraries\.?$/i;
const AGENT_EXILE_RE = /^while an opponent is searching their library, they exile each card they find\. you may play those cards for as long as they remain exiled, and you may spend mana as though it were mana of any color to cast them\.?$/i;
const linesOf = card => String(card?.rulesText || '').split('\n').map(line => line.replace(/\s*\([^()]*\)/g, '').trim());

/** A printed line this module serves (statics.js claims it). */
export const searchHoserLine = line => [MINDCENSOR_RE, ASHIOK_RE, AGENT_CONTROL_RE, AGENT_EXILE_RE].some(re => re.test(String(line || '').trim()));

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

// EDHREC cluster 319 — Opposition Agent: "You control your opponents while
// they're searching their libraries. While an opponent is searching their
// library, they exile each card they find. You may play those cards for as
// long as they remain exiled, and you may spend mana as though it were mana
// of any color to cast them." A search of a player's own library under an
// opponent's Agent: `chooser` makes its choices (the Agent's controller),
// and every find is exiled face up in its owner's exile, playable by the
// Agent's controller with mana of any type. The first Agent found decides.
export const searchAgentOf = (state, searcher, owner = searcher) => {
  if (!state || !searcher || owner !== searcher) return null;
  for (const seat of opponentsOf(state, searcher)) {
    const agent = (state[zoneKey(seat, 'Battlefield')] || []).find(c => !c.phasedOut && linesOf(c).some(line => AGENT_EXILE_RE.test(line)));
    if (agent) return { seat, name: agent.name, chooser: linesOf(agent).some(line => AGENT_CONTROL_RE.test(line)) ? seat : searcher };
  }
  return null;
};

/** A search spec under an Agent: every find to exile, playable by the Agent's controller. */
export const agentSearchSpec = (spec, agent) => ({ ...spec, destination: 'exile', tapped: false, faceDown: false, exilePlay: true,
  landDestination: undefined, landTapped: undefined, agent });

/** The play permission an Agent grants on what it exiled. */
export const agentPermission = agent => ({ by: agent.seat, free: false, includeLands: true, anyColor: true, sourceName: agent.name });

/** The table's line for a "may search" declined under an opponent's Agent:
 * every find would go to the Agent's controller. */
export const agentDeclineLine = (agent, seat) => `${labelFor(seat)} declines to search under ${labelFor(agent.seat)}'s "${agent.name}".`;

/** The table's line for a find the Agent exiles. */
export const agentExileLine = (agent, owner, card) => `"${agent.name}": ${labelFor(owner)} exiles "${card.name}" — ${labelFor(agent.seat)} may play it.`;
