// "Sacrifice any number of artifacts, enchantments, and/or tokens. Return that
// many creature cards from your graveyard to the battlefield." (Lich-Knights'
// Conquest): the sacrifice is part of the effect, chosen as the spell resolves
// (CR 608.2d), and what it returns counts what was given up. The cards are
// chosen after the sacrifice (CR 608.2c), so a creature card sacrificed to it
// may be one of them. A human picks both; the first answer is kept in the
// request while the spell stays on the stack, then everything happens at once.
//
// An engine seat gives up its cheapest permanent for its best creature card,
// its next cheapest for the next, for as long as the card is worth more.
import { applyMutations } from './mutations';
import { computeStatics } from './statics';
import { matchesFilter } from './abilityCosts';
import { sacrificePool } from './abilities';
import { spellManaValue } from './delayedMana';
import { registerResumer } from './resumers';
import { seatIsHuman, zoneKey, labelFor } from './seats';

const KEY = 'exchangeReturn';
const nameOf = item => item.card.originalCard?.name || item.card.name;
const worth = card => card.isToken ? (Number(card.power) || 0) / 2 + (Number(card.toughness) || 0) / 2 : spellManaValue({ ...card, xValue: 0 });
const named = cards => cards.length ? cards.map(c => `"${c.name}"`).join(', ') : 'nothing';

/** What the controller may sacrifice to it. */
const fodderOf = (state, seat, atom) => {
  const statics = computeStatics(state);
  return sacrificePool(state[zoneKey(seat, 'Battlefield')] || [], 'permanent', { staticsMap: statics, state }).filter(c => matchesFilter(c, atom.filter, null, statics));
};
/** The cards it may return once `gone` are in the graveyard (a token ceases to exist, a commander may go home). */
const cardsOf = (state, seat, atom, gone) => [...(state[zoneKey(seat, 'Graveyard')] || []), ...gone.filter(c => !c.isToken && !c.isCommander && (c.owner || seat) === seat)]
  .filter(c => new RegExp(`\\b${atom.returns}\\b`, 'i').test(c.typeLine || ''));

const finish = (state, item, atom, goneIds, backIds, ctx) => {
  const seat = item.controller, gone = fodderOf(state, seat, atom).filter(c => goneIds.includes(c.instanceId));
  const back = cardsOf(state, seat, atom, gone).filter(c => backIds.includes(c.instanceId)).slice(0, gone.length);
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId),
    logHistory: [...(state.logHistory || []), `"${nameOf(item)}": ${labelFor(seat)} sacrifices ${named(gone)} and returns ${named(back)}.`] };
  return applyMutations(popped, [...(gone.length ? [{ type: 'SACRIFICE_ALL', filter: { cardIds: gone.map(c => c.instanceId), side: seat } }] : []),
    ...back.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: seat }))], seat, { ...ctx, resolvingCard: item.card });
};

const ask = (state, item, atom, goneIds = null) => {
  const seat = item.controller, first = !goneIds;
  const fodder = fodderOf(state, seat, atom), gone = first ? [] : fodder.filter(c => goneIds.includes(c.instanceId));
  const cards = first ? fodder : cardsOf(state, seat, atom, gone), n = first ? fodder.length : Math.min(gone.length, cards.length);
  return { ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'cards', cards, min: first ? 0 : n, max: n,
    controller: seat, who: seat, audience: seat, sourceCardName: nameOf(item),
    choiceLabel: first ? `sacrifice any number of ${atom.filter}` : `return ${n} ${atom.returns} card${n === 1 ? '' : 's'}`,
    prompt: first ? `"${nameOf(item)}": sacrifice any number of ${atom.filter}. That many ${atom.returns} cards return from your graveyard to the battlefield.`
      : `"${nameOf(item)}": choose ${n} ${atom.returns} card${n === 1 ? '' : 's'} to return to the battlefield.`,
    resumeKey: KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId, atom, goneIds } } };
};

/** After the sacrifice is chosen: the cards, asked only where there is a choice. */
const chooseCards = (state, item, atom, goneIds, ctx) => {
  const gone = fodderOf(state, item.controller, atom).filter(c => goneIds.includes(c.instanceId)), cards = cardsOf(state, item.controller, atom, gone);
  return cards.length <= gone.length || !gone.length ? finish(state, item, atom, goneIds, cards.map(c => c.instanceId), ctx) : ask(state, item, atom, goneIds);
};

registerResumer(KEY, (request, ctx) => ({ decide: () => null,
  settle: (state, answers) => {
    const { itemId, atom, goneIds } = request.payload || {};
    const item = (state.stack || []).find(i => i.instanceId === itemId);
    if (!item) return state;
    const ids = answers.at(-1)?.answer, distinct = Array.isArray(ids) && new Set(ids).size === ids.length;
    const fodder = fodderOf(state, item.controller, atom);
    if (!goneIds) return distinct && ids.every(id => fodder.some(c => c.instanceId === id)) ? chooseCards(state, item, atom, ids, ctx) : ask(state, item, atom);
    const gone = fodder.filter(c => goneIds.includes(c.instanceId)), cards = cardsOf(state, item.controller, atom, gone);
    return distinct && ids.length === Math.min(gone.length, cards.length) && ids.every(id => cards.some(c => c.instanceId === id))
      ? finish(state, item, atom, goneIds, ids, ctx) : ask(state, item, atom, goneIds);
  } }));

/** The rung. */
export const resolveExchangeReturn = (state, item, atom, ctx = {}) => {
  const seat = item.controller, fodder = fodderOf(state, seat, atom);
  if (fodder.length && seatIsHuman(state, seat)) return { handled: true, state: ask(state, item, atom) };
  const best = cardsOf(state, seat, atom, []).sort((a, b) => worth(b) - worth(a)), cheap = [...fodder].sort((a, b) => worth(a) - worth(b));
  const pairs = cheap.map((c, i) => [c, best[i]]).filter(([c, back]) => back && worth(back) > worth(c));
  return { handled: true, state: finish(state, item, atom, pairs.map(([c]) => c.instanceId), pairs.map(([, back]) => back.instanceId), ctx) };
};
