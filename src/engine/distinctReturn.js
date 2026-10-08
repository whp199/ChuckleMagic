// EDHREC cluster 432 — Eerie Ultimatum: "Return any number of permanent cards
// with different names from your graveyard to the battlefield." A human picks
// any number of the permanent cards in their graveyard, no two with the same
// name (a repeated name is refused and asked again); an engine seat returns
// one card of each name. They return together.
import { applyMutations } from './mutations';
import { registerResumer } from './resumers';
import { seatIsHuman, zoneKey, labelFor } from './seats';

const KEY = 'distinctReturn';
const PERMANENT = /\b(?:artifact|battle|creature|enchantment|land|planeswalker)\b/i;
const candidatesOf = (state, seat) => (state[zoneKey(seat, 'Graveyard')] || []).filter(c => PERMANENT.test(c.typeLine || ''));
const sourceName = item => item.card.originalCard?.name || item.card.name;

/** One card of each name. */
const policyPicks = cards => [...new Map(cards.map(c => [c.name, c])).values()];

const finish = (state, item, ids, ctx) => {
  const seat = item.controller, cards = candidatesOf(state, seat).filter(c => ids.includes(c.instanceId));
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId),
    logHistory: [...(state.logHistory || []), `"${sourceName(item)}": ${labelFor(seat)} returns ${cards.length ? cards.map(c => `"${c.name}"`).join(', ') : 'nothing'}.`] };
  return applyMutations(popped, cards.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: seat })), seat, { ...ctx, resolvingCard: item.card });
};

const ask = (state, item) => {
  const cards = candidatesOf(state, item.controller);
  return { ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'cards', cards, min: 0, max: cards.length,
    controller: item.controller, who: item.controller, audience: item.controller, sourceCardName: sourceName(item),
    choiceLabel: 'return permanent cards with different names', prompt: `"${sourceName(item)}": return any number of permanent cards with different names from your graveyard to the battlefield.`,
    resumeKey: KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId, candidateIds: cards.map(c => c.instanceId) } } };
};

registerResumer(KEY, (request, ctx) => ({ decide: () => null,
  settle: (state, answers) => {
    const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId);
    if (!item) return state;
    const ids = answers.at(-1)?.answer;
    const cards = Array.isArray(ids) ? candidatesOf(state, item.controller).filter(c => ids.includes(c.instanceId)) : null;
    // A repeated name, or a card no longer there: asked again.
    if (!cards || cards.length !== ids.length || new Set(cards.map(c => c.name)).size !== cards.length) return ask(state, item);
    return finish(state, item, ids, ctx);
  } }));

/** The rung. */
export const resolveDistinctReturn = (state, item, ctx = {}) => {
  const cards = candidatesOf(state, item.controller);
  if (!cards.length || !seatIsHuman(state, item.controller)) return { handled: true, state: finish(state, item, policyPicks(cards).map(c => c.instanceId), ctx) };
  return { handled: true, state: ask(state, item) };
};
