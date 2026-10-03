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

export const peekTopRequest = (state, item, seat) => {
  const top = (state[zoneKey(seat, 'Library')] || [])[0];
  return { type: 'resolutionChoice', kind: 'cards', controller: item.controller, who: item.controller, audience: item.controller,
    sourceCardName: item.card.originalCard?.name || item.card.name, cards: top ? [top] : [], min: 0, max: 0,
    prompt: `The top card of ${seat === item.controller ? 'your' : `${labelFor(seat)}'s`} library.`,
    resumeKey: PEEK_TOP_KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId, seat } };
};

/** The look done: pop the ability, say who looked at whose library, then the rest. */
export const finishPeekTop = (state, item, seat, ctx = {}) => {
  const shape = peekTopShape(item.card.ability), controller = item.controller;
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) };
  const line = `"${item.card.originalCard?.name || item.card.name}": ${labelFor(controller)} looks at the top card of ${seat === controller ? 'their' : `${labelFor(seat)}'s`} library.`;
  const rest = shape?.rest?.length ? toMutations({ effects: shape.rest }, { controller, sourceCard: item.card.originalCard || item.card, state: popped }) : [];
  return applyMutations({ ...popped, logHistory: [...popped.logHistory, line] }, rest, controller, { ...ctx, resolvingCard: item.card });
};

/** The rung: the named player, a human's look, or straight on. */
export const resolvePeekTop = (state, item, ctx, { seatIsHuman }) => {
  const seat = item.targetCardId && liveSeats(state).includes(item.targetCardId) ? item.targetCardId : null;
  if (!seat) return null;
  if (seatIsHuman(state, item.controller) && (state[zoneKey(seat, 'Library')] || []).length)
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
