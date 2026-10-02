// EDHREC cluster 242 — mayhem: "Mayhem {cost} (You may cast this card from
// your graveyard for {cost} if you discarded it this turn. Timing rules still
// apply.)", and a land's bare "Mayhem" (Oscorp Industries: "You may play this
// card from your graveyard if you discarded it this turn.").
//
// The discard is remembered on the card itself: the `discard` event stamps
// `discardedTurn` on the card in its owner's graveyard (events.js emitEvent),
// whichever way it was discarded — a cost, a spell's instruction, the
// cleanup step. The stamp belongs to that graveyard object: leaveGraveyard,
// freshOnEntry and restoreCastFace strip it, so a card cast and countered,
// or one that came back, is not "discarded this turn" again. The graveyard
// cast itself is graveyardCastOptions' `printed-mayhem` route. A leaf over
// seats.js and phases.js.

import { seatsOf, zoneKey } from './seats';
import { turnOrdinal } from './phases';

const MAYHEM_LINE = /^mayhem(?:\s*[—–-]?\s*((?:\{[^}]+\}\s*)+))?\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

/** The printed mayhem cost ('' for a land's bare "Mayhem"), or null. */
export const mayhemCostOf = card => {
  if (!card || card.isToken) return null;
  for (const line of String(card.rulesText || '').split('\n')) {
    const m = MAYHEM_LINE.exec(stripReminder(line));
    if (m) return (m[1] || '').replace(/\s+/g, '');
  }
  return null;
};

/** Is this a mayhem line (for the compiler and the coverage report)? */
export const isMayhemLine = line => MAYHEM_LINE.test(stripReminder(line));

/** Was this graveyard card discarded this turn? */
export const discardedThisTurn = (state, card) => !!state && card?.discardedTurn != null && card.discardedTurn === turnOrdinal(state);

/** The discard event's stamp on the card, in whichever graveyard it reached. */
export const stampDiscarded = (state, cardId) => {
  if (!state || !cardId) return state;
  for (const seat of seatsOf(state)) {
    const key = zoneKey(seat, 'Graveyard');
    if ((state[key] || []).some(c => c.instanceId === cardId)) {
      const turn = turnOrdinal(state);
      return { ...state, [key]: state[key].map(c => c.instanceId === cardId ? { ...c, discardedTurn: turn } : c) };
    }
  }
  return state;
};

/** May `seat` play this graveyard LAND by its mayhem? */
export const mayhemLandPlayable = (state, card, seat) => !!card && /\bland\b/i.test(card.typeLine || '') && mayhemCostOf(card) === '' &&
  discardedThisTurn(state, card) && (state?.[zoneKey(seat, 'Graveyard')] || []).some(c => c.instanceId === card.instanceId);
