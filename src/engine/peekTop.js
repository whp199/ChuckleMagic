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
  // EDHREC cluster 469 — Jace, the Mind Sculptor's +2: then the card may go
  // to the bottom of that library, the activator's choice.
  if (effects[0]?.kind === 'peekTopTargetPlayer' && effects[0].zone !== 'hand' && effects.length === 2 && effects[1].kind === 'peekTopMayBottom')
    return { rest: [], mayBottom: true };
  return effects[0]?.kind === 'peekTopTargetPlayer' && effects.slice(1).every(e => e.kind === 'delayedUpkeepDraw')
    ? { rest: effects.slice(1) } : null;
};

// EDHREC cluster 469 — an engine seat's fateseal: an opponent's nonland card
// goes to the bottom; its own land once it has five, or a spell it is more
// than two lands from casting.
const bottomFor = (state, controller, seat, card) => {
  if (!card) return false;
  const land = /\bland\b/i.test(card.typeLine || '');
  if (seat !== controller) return !land;
  const lands = (state[zoneKey(controller, 'Battlefield')] || []).filter(c => /\bland\b/i.test(c.typeLine || '')).length;
  return land ? lands >= 5 : (Number(card.cmc) || 0) > lands + 2;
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
    sourceCardName: item.card.originalCard?.name || item.card.name, cards: seen ? [seen] : [], min: 0, max: peekTopShape(item.card.ability)?.mayBottom && seen ? 1 : 0,
    prompt: fromHand(item) ? `A card at random in ${whose(seat, item)} hand.` : peekTopShape(item.card.ability)?.mayBottom
      ? `The top card of ${whose(seat, item)} library — choose it to put it on the bottom, or confirm none to leave it.` : `The top card of ${whose(seat, item)} library.`,
    resumeKey: PEEK_TOP_KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId, seat } };
};

/** The look done: pop the ability, say who looked at whose library, then the rest. */
export const finishPeekTop = (state, item, seat, ctx = {}, bottomId = undefined) => {
  const shape = peekTopShape(item.card.ability), controller = item.controller;
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) };
  const theirs = seat === controller ? 'their' : `${labelFor(seat)}'s`;
  const line = `"${item.card.originalCard?.name || item.card.name}": ${labelFor(controller)} looks at ${fromHand(item) ? `a card at random in ${theirs} hand` : `the top card of ${theirs} library`}.`;
  const rest = shape?.rest?.length ? toMutations({ effects: shape.rest }, { controller, sourceCard: item.card.originalCard || item.card, state: popped }) : [];
  // EDHREC cluster 469 — the card to the bottom, or left on top: the move is
  // seen, the card is not named. A human's answer names it; an engine seat's
  // policy reads it (the look is its own).
  if (shape?.mayBottom) {
    const top = (popped[zoneKey(seat, 'Library')] || [])[0];
    const bottom = !!top && (bottomId === undefined ? bottomFor(popped, controller, seat, top) : bottomId === top.instanceId);
    return applyMutations({ ...popped, logHistory: [...popped.logHistory, line,
      `${labelFor(controller)} ${bottom ? `puts it on the bottom of ${theirs} library` : 'leaves it on top'}.`] },
    bottom ? [{ type: 'MOVE_CARD', cardId: top.instanceId, to: 'library', position: 'bottom', unrevealed: true }] : [], controller, { ...ctx, resolvingCard: item.card });
  }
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
  settle: (state, answers) => {
    const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId);
    // EDHREC cluster 469 — the card picked goes to the bottom; none, it stays.
    const picked = answers?.at(-1)?.answer;
    return item ? finishPeekTop(state, item, request.payload.seat, ctx, Array.isArray(picked) ? picked[0] ?? null : null) : state;
  }
}));
