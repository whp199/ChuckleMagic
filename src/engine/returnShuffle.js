// EDHREC cluster 543 — Teferi, Temporal Pilgrim's −12: "Target opponent
// chooses a permanent they control and returns it to its owner's hand. Then
// they shuffle each nonland permanent they control into its owner's library."
//
// The opponent chooses as the ability resolves — it does not target, so
// hexproof and shroud are no shelter — and must choose if they control a
// permanent. A human is shown their permanents; an engine seat keeps the
// nonland permanent worth the most that it owns (a land would stay anyway, a
// token returned to a hand is gone, a borrowed card goes to another hand, and
// a commander is not lost to a library). Then every
// nonland permanent that player still controls goes into its owner's library
// and each of those libraries is shuffled: a commander goes to the command
// zone instead (CR 903.9), as the engine's other library moves send it, and a
// token ceases to exist. Lands, and phased-out permanents, stay.
//
// The parked request lives in state (resumeKey 'returnShuffle').
import { applyMutations } from './mutations';
import { seatIsHuman, zoneKey, labelFor, liveSeats } from './seats';
import { ownerOf } from './ownership';
import { registerResumer } from './resumers';

const isLand = card => /\bland\b/i.test(card.typeLine || '');
const permanentsOf = (state, seat) => (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut);
const nameOf = item => item.card.originalCard?.name || item.card.name;
const popped = (state, item) => ({ ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) });

/**
 * An engine seat's pick: the nonland permanent worth the most that its own
 * hand can hold — one it owns before one it borrowed — and a land only when
 * it has nothing else.
 */
export const returnShufflePolicy = (cards, seat = null) => {
  const rank = c => (isLand(c) ? 0 : 8) + (c.isToken ? 0 : 4) + (!seat || ownerOf(c, seat) === seat ? 2 : 0) + (c.isCommander ? 0 : 1);
  return [...cards].sort((a, b) => rank(b) - rank(a) || (Number(b.cmc) || 0) - (Number(a.cmc) || 0))[0]?.instanceId || null;
};

const finish = (state, item, target, chosenId, ctx) => {
  const chosen = permanentsOf(state, target).find(c => c.instanceId === chosenId) || null;
  const deferred = { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true };
  let next = popped(state, item);
  next = chosen ? applyMutations({ ...next, logHistory: [...next.logHistory, `${labelFor(target)} chooses "${chosen.name}" and returns it to its owner's hand ("${nameOf(item)}").`] },
    [{ type: 'MOVE_CARD', cardId: chosen.instanceId, to: 'hand' }], item.controller, deferred)
    : { ...next, logHistory: [...next.logHistory, `${labelFor(target)} controls no permanent to return ("${nameOf(item)}").`] };
  // Read again: what that player controls now.
  const rest = permanentsOf(next, target).filter(c => !isLand(c));
  // EDHREC cluster 551 — a merged commander's other cards are shuffled in (engine/mutate.js).
  const owners = [...new Set(rest.filter(c => !c.isToken && (!c.isCommander || c.mergedCards)).map(c => ownerOf(c, target)))];
  return applyMutations(next, [
    ...rest.flatMap(c => c.isCommander ? [{ type: 'LOG_MESSAGE', message: `"${c.name}" goes to the Command Zone instead of the library (CR 903.9).` }, { type: 'MOVE_CARD', cardId: c.instanceId, to: 'commandZone', insteadOf: 'library' }]
      : [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'library' }]),
    ...owners.map(seat => ({ type: 'SHUFFLE_LIBRARY', controller: seat })),
    ...(rest.length ? [] : [{ type: 'LOG_MESSAGE', message: `${labelFor(target)} controls no nonland permanent to shuffle away.` }])
  ], item.controller, { ...ctx, resolvingCard: item.card });
};

registerResumer('returnShuffle', (req, ctx) => ({ decide: () => null, settle: (state, answers) => {
  const { item, target } = req.payload, answer = answers.at(-1)?.answer, cards = permanentsOf(state, target);
  const id = Array.isArray(answer) && cards.some(c => c.instanceId === answer[0]) ? answer[0] : returnShufflePolicy(cards, target);
  return finish(state, item, target, id, ctx);
} }));

/** Resolve the ability `item` aimed at the opponent `target`. */
export const resolveReturnShuffle = (state, item, target, ctx = {}) => {
  if (!liveSeats(state).includes(target) || target === item.controller)
    return applyMutations(popped(state, item), [{ type: 'LOG_MESSAGE', message: `[Fizzle] "${nameOf(item)}": its target opponent is gone.` }], item.controller, ctx);
  const cards = permanentsOf(state, target);
  if (!seatIsHuman(state, target) || cards.length < 2) return finish(state, item, target, returnShufflePolicy(cards, target), ctx);
  return { ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'cards', cards, min: 1, max: 1, who: target, audience: target, controller: item.controller,
    sourceCardName: nameOf(item), resumeKey: 'returnShuffle', answers: [], remainingSeats: [], choiceLabel: 'return to its owner\'s hand',
    prompt: 'Choose a permanent you control to return to its owner\'s hand; every nonland permanent you still control is then shuffled into its owner\'s library',
    payload: { item, target } } };
};
