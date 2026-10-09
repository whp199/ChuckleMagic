// EDHREC cluster 439 — Perpetual Timepiece: "{2}, Exile this artifact:
// Shuffle any number of target cards from your graveyard into your library."
// The cards are picked as the ability resolves, as Emry's graveyard pick is: a
// human chooses any number of the cards in their graveyard (or up to the
// printed count), an engine seat its nonland cards; they go into the library
// together and the library is shuffled. Choosing none still shuffles.
import { applyMutations } from './mutations';
import { registerResumer } from './resumers';
import { seatIsHuman, zoneKey, labelFor } from './seats';

const KEY = 'graveyardShuffle';
const graveyardOf = (state, seat) => state[zoneKey(seat, 'Graveyard')] || [];
const sourceName = item => item.card.originalCard?.name || item.card.name;
const capOf = (spec, cards) => Math.min(Number.isFinite(spec?.max) ? spec.max : cards.length, cards.length);

/** An engine seat's picks: its nonland cards, the costliest first, up to the cap. */
const policyPicks = (cards, spec) => cards.filter(c => !/\bland\b/i.test(c.typeLine || ''))
  .sort((a, b) => (b.cmc || 0) - (a.cmc || 0)).slice(0, capOf(spec, cards));

const finish = (state, item, ids, ctx) => {
  const seat = item.controller, cards = graveyardOf(state, seat).filter(c => ids.includes(c.instanceId));
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId),
    logHistory: [...(state.logHistory || []), `"${sourceName(item)}": ${labelFor(seat)} shuffles ${cards.length ? cards.map(c => `"${c.name}"`).join(', ') : 'no cards'} from their graveyard into their library.`] };
  return applyMutations(popped, [...cards.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'library' })), { type: 'SHUFFLE_LIBRARY', controller: seat }],
    seat, { ...ctx, resolvingCard: item.card });
};

const ask = (state, item, spec) => {
  const cards = graveyardOf(state, item.controller), max = capOf(spec, cards);
  return { ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'cards', cards, min: 0, max,
    controller: item.controller, who: item.controller, audience: item.controller, sourceCardName: sourceName(item),
    choiceLabel: 'shuffle cards into your library',
    prompt: `"${sourceName(item)}": shuffle ${Number.isFinite(spec?.max) ? `up to ${spec.max}` : 'any number of'} cards from your graveyard into your library.`,
    resumeKey: KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId, max: Number.isFinite(spec?.max) ? spec.max : null } } };
};

registerResumer(KEY, (request, ctx) => ({ decide: () => null,
  settle: (state, answers) => {
    const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId);
    if (!item) return state;
    const spec = { max: request.payload?.max ?? Infinity }, ids = answers.at(-1)?.answer;
    const cards = Array.isArray(ids) ? graveyardOf(state, item.controller).filter(c => ids.includes(c.instanceId)) : null;
    // Too many, or a card no longer there: asked again.
    if (!cards || cards.length !== ids.length || cards.length > capOf(spec, graveyardOf(state, item.controller))) return ask(state, item, spec);
    return finish(state, item, ids, ctx);
  } }));

/** The ability's sole atom, when it is this shuffle. */
export const graveyardShuffleSpec = ability => ability?.effects?.length === 1 && ability.effects[0].kind === 'graveyardShuffle' ? ability.effects[0] : null;

/** The rung. */
export const resolveGraveyardShuffle = (state, item, spec, ctx = {}) => {
  const cards = graveyardOf(state, item.controller);
  if (!cards.length || !seatIsHuman(state, item.controller)) return finish(state, item, policyPicks(cards, spec).map(c => c.instanceId), ctx);
  return ask(state, item, spec);
};
