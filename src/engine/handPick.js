// EDHREC cluster 347 — "Target opponent reveals their hand. You choose a
// noncreature, nonland card from it. That player discards that card."
// (Duress), "Target player … a nonland card … You lose 2 life."
// (Thoughtseize), and "… a nonland card from it with mana value 3 or less"
// (Inquisition of Kozilek). The player is the one the spell was cast at (an
// engine seat's policy picks the fullest opposing hand). The hand is
// revealed, so the table sees it; the caster chooses among the cards the
// filter admits (a human through the card picker, an engine seat the
// costliest), and that player discards it. With no such card nothing is
// discarded. Then the rest (Thoughtseize's life).
import { applyMutations } from './mutations';
import { toMutations } from './abilities';
import { registerResumer } from './resumers';
import { seatIsHuman, zoneKey, labelFor, isEliminated } from './seats';
import { legalPlayerTargets } from './playerProtection';
import { spellManaValue } from './delayedMana';

/** Does `card` (in a hand) meet the filter `handCardFilter` read? */
export const handCardMatches = (card, filter) => {
  const type = String(card?.typeLine || '').toLowerCase();
  const has = t => new RegExp(`\\b${t}\\b`).test(type);
  if (filter?.not && filter.not.some(has)) return false;
  if (filter?.anyOf && !filter.anyOf.some(has)) return false;
  if (filter?.mvMax != null && spellManaValue({ ...card, xValue: 0 }) > filter.mvMax) return false;
  return true;
};

const finish = (state, itemId, pickId, shape, ctx) => {
  const item = (state.stack || []).find(i => i.instanceId === itemId);
  if (!item) return state;
  const seat = item.controller, card = item.card, target = item.handPickSeat;
  const hand = state[zoneKey(target, 'Hand')] || [];
  const pick = hand.find(c => c.instanceId === pickId && handCardMatches(c, shape.filter));
  const popped = { ...state, stack: state.stack.filter(i => i.instanceId !== itemId) };
  const line = pick ? `"${card.name}": ${labelFor(seat)} chooses "${pick.name}" — ${labelFor(target)} discards it.`
    : `"${card.name}": ${labelFor(target)} has no card it may choose — nothing is discarded.`;
  const rest = shape.then?.length ? toMutations({ effects: shape.then }, { controller: seat, sourceCard: card, state, targetId: target, subjectSide: target, subjectController: target }) : []; // "that player" is the target (Diplomacy of the Wastes)
  return applyMutations({ ...popped, logHistory: [...popped.logHistory, line] },
    [...(pick ? [{ type: 'DISCARD', controller: target, amount: 1, cardIds: [pick.instanceId] }] : []), ...rest],
    seat, { ...ctx, resolvingCard: card.isCopy ? null : card });
};

registerResumer('revealPickDiscard', (request, ctx) => ({ decide: () => null,
  settle: (state, answers) => {
    const ids = answers.at(-1)?.answer;
    if (!Array.isArray(ids) || ids.length !== 1 || !(request.payload.candidateIds || []).includes(ids[0])) return { ...state, pendingResolutionChoice: request };
    return finish(state, request.payload.itemId, ids[0], request.payload.shape, ctx);
  } }));

/**
 * The rung: `shape` is the spell's atom. `seat` is the target player, already
 * read off the cast; `declineWith` files the spell when that player is gone.
 */
export const resolveRevealPickDiscard = (state, item, shape, seat, ctx, declineWith) => {
  const controller = item.controller, card = item.card;
  if (!seat || isEliminated(state, seat) || !legalPlayerTargets(state, controller, card).includes(seat) || (shape.opponentOnly && seat === controller))
    return declineWith(`[Fizzle] "${card.name}": its target player can no longer be targeted.`);
  const hand = state[zoneKey(seat, 'Hand')] || [];
  const shown = hand.length ? hand.map(c => `"${c.name}"`).join(', ') : 'no cards';
  const stamped = { ...item, handPickSeat: seat };
  const revealed = { ...state, stack: state.stack.map(i => i.instanceId === item.instanceId ? stamped : i),
    logHistory: [...state.logHistory, `"${card.name}": ${labelFor(seat)} reveals their hand — ${shown}.`] };
  const choices = hand.filter(c => handCardMatches(c, shape.filter));
  if (!choices.length || !seatIsHuman(state, controller)) {
    const pick = [...choices].sort((a, b) => spellManaValue({ ...b, xValue: 0 }) - spellManaValue({ ...a, xValue: 0 }))[0];
    return { handled: true, state: finish(revealed, item.instanceId, pick?.instanceId ?? null, shape, ctx) };
  }
  return { handled: true, state: { ...revealed, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'cards', cards: choices, min: 1, max: 1,
    controller, who: controller, audience: controller, sourceCardName: card.name,
    choiceLabel: `Choose a card ${labelFor(seat)} discards`,
    prompt: `"${card.name}": choose a card from ${labelFor(seat)}'s revealed hand — they discard it.`,
    resumeKey: 'revealPickDiscard', remainingSeats: [], answers: [],
    payload: { itemId: item.instanceId, shape, candidateIds: choices.map(c => c.instanceId) } } } };
};
