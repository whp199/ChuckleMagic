// EDHREC cluster 439 — Perpetual Timepiece: "{2}, Exile this artifact:
// Shuffle any number of target cards from your graveyard into your library."
// The cards are picked as the ability resolves, as Emry's graveyard pick is: a
// human chooses any number of the cards in their graveyard (or up to the
// printed count), an engine seat its nonland cards; they go into the library
// together and the library is shuffled. Choosing none still shuffles.
import { applyMutations } from './mutations';
import { toMutations } from './abilities';
import { registerResumer } from './resumers';
import { seatIsHuman, zoneKey, labelFor } from './seats';

const KEY = 'graveyardShuffle';
const graveyardOf = (state, seat) => state[zoneKey(seat, 'Graveyard')] || [];
const sourceName = item => item.card.originalCard?.name || item.card.name;
const capOf = (spec, cards) => Math.min(Number.isFinite(spec?.max) ? spec.max : cards.length, cards.length);

/** An engine seat's picks: its nonland cards, the costliest first, up to the cap. */
const policyPicks = (cards, spec) => cards.filter(c => !/\bland\b/i.test(c.typeLine || ''))
  .sort((a, b) => (b.cmc || 0) - (a.cmc || 0)).slice(0, capOf(spec, cards));

// EDHREC cluster 508 — and the mana printed after it (The Bath Song's {U}{U}).
// EDHREC cluster 519 — or (`bottom`, Bow of Nylea) on the bottom of the
// library in the order chosen, each beneath the one before, and no shuffle.
const finish = (state, item, ids, ctx, riders = [], bottom = false) => {
  const seat = item.controller, grave = graveyardOf(state, seat);
  const cards = bottom ? ids.map(id => grave.find(c => c.instanceId === id)).filter(Boolean) : grave.filter(c => ids.includes(c.instanceId));
  const named = cards.length ? cards.map(c => `"${c.name}"`).join(', ') : 'no cards';
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId),
    logHistory: [...(state.logHistory || []), bottom ? `"${sourceName(item)}": ${labelFor(seat)} puts ${named} from their graveyard on the bottom of their library.`
      : `"${sourceName(item)}": ${labelFor(seat)} shuffles ${named} from their graveyard into their library.`] };
  const after = riders.length ? toMutations({ effects: riders }, { controller: seat, sourceCard: item.card.originalCard || item.card, state: popped }) : [];
  return applyMutations(popped, [...cards.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'library', ...(bottom ? { position: 'bottom' } : {}) })),
    ...(bottom ? [] : [{ type: 'SHUFFLE_LIBRARY', controller: seat }]), ...after], seat, { ...ctx, resolvingCard: item.card });
};

const ask = (state, item, spec) => {
  const cards = graveyardOf(state, item.controller), max = capOf(spec, cards), count = Number.isFinite(spec?.max) ? `up to ${spec.max}` : 'any number of';
  return { ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'cards', cards, min: 0, max,
    controller: item.controller, who: item.controller, audience: item.controller, sourceCardName: sourceName(item),
    choiceLabel: spec?.bottom ? 'put cards on the bottom of your library' : 'shuffle cards into your library',
    prompt: spec?.bottom ? `"${sourceName(item)}": put ${count} cards from your graveyard on the bottom of your library, in the order you pick them.`
      : `"${sourceName(item)}": shuffle ${count} cards from your graveyard into your library.`,
    resumeKey: KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId, max: Number.isFinite(spec?.max) ? spec.max : null, riders: spec?.riders || [],
      ...(spec?.bottom ? { bottom: true } : {}) } } };
};

registerResumer(KEY, (request, ctx) => ({ decide: () => null,
  settle: (state, answers) => {
    const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId);
    if (!item) return state;
    const riders = (request.payload?.riders || []).filter(isManaRider);
    const spec = { max: request.payload?.max ?? Infinity, riders, bottom: !!request.payload?.bottom }, ids = answers.at(-1)?.answer;
    const cards = Array.isArray(ids) ? graveyardOf(state, item.controller).filter(c => ids.includes(c.instanceId)) : null;
    // Too many, or a card no longer there: asked again.
    if (!cards || cards.length !== ids.length || cards.length > capOf(spec, graveyardOf(state, item.controller))) return ask(state, item, spec);
    return finish(state, item, ids, ctx, riders, spec.bottom);
  } }));

/** EDHREC cluster 508 — a printed mana rider after the shuffle: fixed mana only. */
const isManaRider = e => e?.kind === 'mana' && typeof e.produces === 'string' && /^(?:\{[WUBRGC]\})+$/.test(e.produces) && !e.variable && !e.anyColor;

/** The ability's sole atom, when it is this shuffle — or (cluster 508) it, then fixed mana. */
export const graveyardShuffleSpec = ability => {
  const effects = ability?.effects || [];
  if (!effects.length || effects[0].kind !== 'graveyardShuffle' || !effects.slice(1).every(isManaRider)) return null;
  return effects.length === 1 ? effects[0] : { ...effects[0], riders: effects.slice(1) };
};

/** The rung. */
export const resolveGraveyardShuffle = (state, item, spec, ctx = {}) => {
  const cards = graveyardOf(state, item.controller);
  if (!cards.length || !seatIsHuman(state, item.controller)) return finish(state, item, policyPicks(cards, spec).map(c => c.instanceId), ctx, spec?.riders || [], !!spec?.bottom);
  return ask(state, item, spec);
};
