// EDHREC cluster 266 — Mishra's Bauble: "Look at the top card of target
// player's library. Draw a card at the beginning of the next turn's upkeep."
// The look is the activator's alone: a human is shown the card through a
// view-only card choice (never a log line — the table does not learn it), an
// engine seat learns nothing it acts on. The rest of the ability (the
// delayed draw) follows the look.
import { zoneKey, labelFor, liveSeats } from './seats';
import { registerResumer } from './resumers';
import { applyMutations } from './mutations';
import { toMutations } from './abilities';

export const PEEK_TOP_KEY = 'peekTop';

/** The ability whose first effect is the look, with what follows it, or null. */
export const peekTopShape = (ability) => {
  const effects = ability?.effects || [];
  return effects[0]?.kind === 'peekTopTargetPlayer' && effects.slice(1).every(e => e.kind === 'delayedUpkeepDraw')
    ? { rest: effects.slice(1) } : null;
};

// EDHREC cluster 453 — or a card at random in that player's hand (Urza's Bauble).
const fromHand = item => item?.card?.ability?.effects?.[0]?.zone === 'hand';
const whose = (seat, item) => seat === item.controller ? 'your' : `${labelFor(seat)}'s`;
const peekedCard = (state, item, seat) => {
  if (!fromHand(item)) return (state[zoneKey(seat, 'Library')] || [])[0];
  const hand = state[zoneKey(seat, 'Hand')] || [];
  return hand.length ? hand[Math.floor(Math.random() * hand.length)] : undefined;
};

export const peekTopRequest = (state, item, seat) => {
  const seen = peekedCard(state, item, seat);
  return { type: 'resolutionChoice', kind: 'cards', controller: item.controller, who: item.controller, audience: item.controller,
    sourceCardName: item.card.originalCard?.name || item.card.name, cards: seen ? [seen] : [], min: 0, max: 0,
    prompt: fromHand(item) ? `A card at random in ${whose(seat, item)} hand.` : `The top card of ${whose(seat, item)} library.`,
    resumeKey: PEEK_TOP_KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId, seat } };
};

/** The look done: pop the ability, say who looked at whose library, then the rest. */
export const finishPeekTop = (state, item, seat, ctx = {}) => {
  const shape = peekTopShape(item.card.ability), controller = item.controller;
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) };
  const theirs = seat === controller ? 'their' : `${labelFor(seat)}'s`;
  const line = `"${item.card.originalCard?.name || item.card.name}": ${labelFor(controller)} looks at ${fromHand(item) ? `a card at random in ${theirs} hand` : `the top card of ${theirs} library`}.`;
  const rest = shape?.rest?.length ? toMutations({ effects: shape.rest }, { controller, sourceCard: item.card.originalCard || item.card, state: popped }) : [];
  return applyMutations({ ...popped, logHistory: [...popped.logHistory, line] }, rest, controller, { ...ctx, resolvingCard: item.card });
};

/** The rung: the named player, a human's look, or straight on. */
export const resolvePeekTop = (state, item, ctx, { seatIsHuman }) => {
  const seat = item.targetCardId && liveSeats(state).includes(item.targetCardId) ? item.targetCardId : null;
  if (!seat) return null;
  if (seatIsHuman(state, item.controller) && (state[zoneKey(seat, fromHand(item) ? 'Hand' : 'Library')] || []).length)
    return { ...state, pendingResolutionChoice: peekTopRequest(state, item, seat) };
  return finishPeekTop(state, item, seat, ctx);
};

registerResumer(PEEK_TOP_KEY, (request, ctx) => ({
  decide: () => null,
  settle: (state) => {
    const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId);
    return item ? finishPeekTop(state, item, request.payload.seat, ctx) : state;
  }
}));
