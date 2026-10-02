// EDHREC cluster 256 — clash: "Clash with an opponent. (Each clashing player
// reveals the top card of their library, then puts that card on the top or
// bottom. A player wins if their card had a higher mana value.)"
//
// One CLASH mutation is one clash (mutations.js). Its opponent is the one the
// text names ("defending player"), else the next live opponent in turn
// order: the choice is not asked, so no seat can read anything into it. Both
// cards are revealed and logged; the clash's controller wins only with the
// higher mana value (a player who reveals nothing reveals no mana value).
// Each player then keeps their card on top or puts it on the bottom: a human
// is asked, and what the effect does next waits for the answer; an engine
// seat keeps a card it could use soon. The result is `lastClash` on the
// state, which "If you win, …" reads (abilities.js evaluateCondition), and
// "Whenever you win a clash" triggers (`clashWon`). A leaf.

import { zoneKey, opponentsOf, liveSeats } from './seats';

const isLand = card => /\bland\b/i.test(String(card?.typeLine || ''));

/** The clash's opponent: the named seat if it is a live opponent, else the next one. */
export const clashOpponentOf = (state, controller, named = null) => {
  const opponents = opponentsOf(state || {}, controller);
  return named && opponents.includes(named) && liveSeats(state).includes(named) ? named : opponents[0] || null;
};

/** A revealed card's mana value; nothing revealed has none. */
export const clashValueOf = card => card ? Math.max(0, Number(card.cmc ?? card.manaValue) || 0) : -1;

/**
 * An engine seat's choice for its revealed card: keep a land while it has
 * fewer than five, keep a spell it could cast within a turn (mana value at
 * most its lands plus one), and put anything else on the bottom.
 */
export const clashKeepsOnTop = (state, seat, card) => {
  if (!card) return true;
  const lands = (state?.[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && isLand(c)).length;
  return isLand(card) ? lands < 5 : clashValueOf(card) <= lands + 1;
};
