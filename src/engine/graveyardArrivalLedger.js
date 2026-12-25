// EDHREC cluster 533 — "a card … from a graveyard that was put there this
// turn" (Abyssal Harvester). A card that died carries the turn it left the
// battlefield (`graveyardFromBattlefieldTurn`) and a discarded one its
// discard's (`discardedTurn`); every other arrival — a mill, a countered or
// resolved spell — is noted here for the turn, while a permanent that reads
// it is on a battlefield: `graveyardArrivalsThisTurn` holds the turn's
// ordinal and the ids of the cards that arrived in it, and a ledger from an
// earlier turn is simply stale. A leaf: seats and phases only.
import { liveSeats, zoneKey } from './seats';
import { turnOrdinal } from './phases';
import { saying } from './fieldTexts';

const READER = /\bgraveyard that was put there this turn\b/i;
const reads = text => READER.test(text);
const read = state => liveSeats(state).some(side => saying(state[zoneKey(side, 'Battlefield')], reads).some(c => !c.phasedOut));

/** Was this graveyard card put there this turn? */
export const putIntoGraveyardThisTurn = (state, card) => {
  if (!state || !card) return false;
  const now = turnOrdinal(state), ledger = state.graveyardArrivalsThisTurn;
  return card.graveyardFromBattlefieldTurn === now || card.discardedTurn === now || (ledger?.turn === now && ledger.ids.includes(card.instanceId));
};

/** Note the cards that reached a graveyard between `before` and `state`, while something reads them. */
export const noteGraveyardArrivals = (before, state) => {
  if (!state || !read(state)) return state;
  const fresh = [];
  for (const side of liveSeats(state)) {
    const key = zoneKey(side, 'Graveyard');
    if (before?.[key] === state[key]) continue;
    const had = new Set((before?.[key] || []).map(c => c.instanceId));
    fresh.push(...(state[key] || []).filter(c => !had.has(c.instanceId)).map(c => c.instanceId));
  }
  if (!fresh.length) return state;
  const now = turnOrdinal(state), kept = state.graveyardArrivalsThisTurn?.turn === now ? state.graveyardArrivalsThisTurn.ids : [];
  const ids = [...new Set([...kept, ...fresh])];
  return ids.length === kept.length ? state : { ...state, graveyardArrivalsThisTurn: { turn: now, ids } };
};

// EDHREC cluster 541 — descend (CR 700.11): a player descended this turn if a
// permanent card was put into their graveyard from anywhere this turn. Every
// such arrival is noted for the graveyard's owner (`descendedThisTurn`, a map
// by seat the turn wrap clears), whether or not anything reads it yet: a
// permanent that asks may enter after the card went there.
const PERMANENT_CARD = /\b(?:artifact|battle|creature|enchantment|land|planeswalker)\b/i;

/**
 * Note the seats a permanent card reached the graveyard of between `before` and
 * `state`, and every card that went to each one (`cardsBuriedThisTurn`, ids by
 * seat: "had three or more cards put into their graveyard from anywhere this turn").
 */
export const noteDescended = (before, state) => {
  if (!state) return state;
  let noted = state.descendedThisTurn, buried = state.cardsBuriedThisTurn;
  for (const side of liveSeats(state)) {
    const key = zoneKey(side, 'Graveyard');
    if (before?.[key] === state[key]) continue;
    const had = new Set((before?.[key] || []).map(c => c.instanceId));
    const fresh = (state[key] || []).filter(c => !had.has(c.instanceId) && !c.isToken && !c.isCopy);
    if (!noted?.[side] && fresh.some(c => PERMANENT_CARD.test(c.typeLine || ''))) noted = { ...(noted || {}), [side]: true };
    const known = buried?.[side] || [], news = fresh.map(c => c.instanceId).filter(id => !known.includes(id));
    if (news.length) buried = { ...(buried || {}), [side]: [...known, ...news] };
  }
  return noted === state.descendedThisTurn && buried === state.cardsBuriedThisTurn ? state
    : { ...state, ...(noted ? { descendedThisTurn: noted } : {}), ...(buried ? { cardsBuriedThisTurn: buried } : {}) };
};
