// 0.101.0 — what the opening screen tells the player: who goes first, what a
// mulligan costs at this table, and what keeping this hand costs now. Pure
// text over the state, so the sentences and the rules they state
// (engine/twoPlayerOpening.js, `mulliganBottomCount`) are read from one place
// and cannot drift apart.

import { seatsOf, seatIsHuman } from '../engine/seats';
import { isTwoPlayerOpening, freeMulligans } from '../engine/twoPlayerOpening';
import { mulliganBottomCount } from './tableSeats';

const cards = (n) => `${n} card${n === 1 ? '' : 's'}`;

/** The seat that takes the first turn. */
export const startingSeatOf = (state) => state?.activePlayer || seatsOf(state)[0];

/**
 * "You go first." / "Jace goes first." — with what that costs in a
 * two-player game. `nameOf(state, seat)` names an AI seat as the table does.
 */
export const whoGoesFirst = (state, nameOf) => {
  const seat = startingSeatOf(state);
  const duel = isTwoPlayerOpening(state);
  if (seatIsHuman(state, seat)) return duel ? 'You go first, so you do not draw a card on your first turn.' : 'You go first.';
  const name = nameOf(state, seat);
  return duel ? `${name} goes first and does not draw a card on that first turn.` : `${name} goes first.`;
};

/** The mulligan rule at this table, in one sentence. */
export const mulliganRule = (state) => (freeMulligans(state)
  ? 'First mulligan is free; after that, draw seven and put one card on the bottom for each extra mulligan.'
  : 'Each mulligan draws a new seven. When you keep, put one card on the bottom for each mulligan.');

/** What keeping the hand on screen costs, after `count` mulligans. */
export const keepCost = (state, count) => {
  const bottom = mulliganBottomCount(state, count);
  if (bottom > 0) return `Keeping puts ${cards(bottom)} on the bottom.`;
  if (count) return 'Your mulligan was free: keeping keeps all seven.';
  return freeMulligans(state)
    ? 'Keep these seven, or mulligan once for free.'
    : 'Keep these seven, or draw a new seven and put one on the bottom.';
};
