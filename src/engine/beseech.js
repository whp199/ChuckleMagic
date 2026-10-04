// EDHREC cluster 265 — Beseech the Mirror (the shape is beseechShape.js).
// The searcher picks with the spell still on the stack — the human from
// their library through a card choice, an engine seat by policy — and the
// card is exiled face down (hidden from every other seat, never named in the
// log) before the library is shuffled. A bargained cast of a card with mana
// value 4 or less opens the free-cast window (`pendingResolutionCast`), whose
// card not cast goes to its owner's hand (`handIfUncast`); otherwise the card
// goes straight to the hand.
import { zoneKey, labelFor } from './seats';
import { hiddenAwayCard } from './hideaway';
import { shuffle } from '../services/gameEngine';
import { spellManaValue } from './delayedMana';
import { registerResumer } from './resumers';
import { applyMutations } from './mutations';
import { reboundsOnResolution } from './rebound';
import { soleBeseech } from './beseechShape';
import { compiledSpellEffects } from './abilities';
import { searchableCards } from './searchHosers';

export const BESEECH_KEY = 'beseechPick';

const mv = c => spellManaValue({ ...c, xValue: 0 });
const castable = (card, mvMax) => !!card && !/\bland\b/i.test(card.typeLine || '') && mv(card) <= mvMax;

/** An engine seat's pick: bargained, its biggest card it may cast free; else its biggest spell. */
export const beseechPolicyPick = (library, bargained, mvMax) => {
  const byValue = [...(library || [])].sort((a, b) => mv(b) - mv(a));
  return (bargained && byValue.find(c => castable(c, mvMax))) || byValue.find(c => !/\bland\b/i.test(c.typeLine || '')) || byValue[0] || null;
};

/** The human's pick: every card of their library, in name order (the order is the shuffle's to hide). */
export const beseechRequest = (state, item) => {
  const seat = item.controller, atom = soleBeseech(compiledSpellEffects(item.card));
  // EDHREC cluster 316 — limited by Aven Mindcensor and Ashiok (engine/searchHosers.js).
  const cards = [...searchableCards(state, seat)].sort((a, b) => String(a.name).localeCompare(String(b.name)));
  return { type: 'resolutionChoice', kind: 'cards', controller: seat, who: seat, audience: seat, sourceCardName: item.card.name,
    choiceLabel: 'card to exile face down', cards, min: cards.length ? 1 : 0, max: 1,
    prompt: `Search your library for a card to exile face down.${item.card.bargained ? ` Bargained: if its mana value is ${atom?.mvMax ?? 4} or less, you may cast it without paying its mana cost.` : ''} Otherwise it goes to your hand.`,
    resumeKey: BESEECH_KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId } };
};

const popAndFile = (state, item, ctx) => applyMutations({ ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) },
  [], item.controller, { ...ctx, resolvingCard: item.card });

/** Exile the pick face down, shuffle, then open the window or put the card into the hand. */
export const finishBeseech = (state, item, pickId, ctx = {}) => {
  const seat = item.controller, card = item.card, label = labelFor(seat);
  const atom = soleBeseech(compiledSpellEffects(card)), mvMax = atom?.mvMax ?? 4;
  const lib = zoneKey(seat, 'Library'), exile = zoneKey(seat, 'Exile'), hand = zoneKey(seat, 'Hand');
  const library = state[lib] || [];
  const pick = pickId ? library.find(c => c.instanceId === pickId) || null : null;
  let next = applyMutations({ ...state, [lib]: shuffle(library.filter(c => c.instanceId !== pick?.instanceId)) },
    [{ type: 'LIBRARY_SEARCHED', controller: seat }], seat, { ...ctx, resolvingCard: null });
  if (!pick) return popAndFile({ ...next, logHistory: [...next.logHistory, `"${card.name}": ${label} finds no card and shuffles their library.`] }, item, ctx);
  const hidden = hiddenAwayCard(pick, card.instanceId, seat);
  next = { ...next, [exile]: [...(next[exile] || []), hidden],
    logHistory: [...next.logHistory, `"${card.name}": ${label} exiles a card face down and shuffles their library.`] };
  if (card.bargained && castable(pick, mvMax)) {
    const request = { controller: seat, libraryOwner: seat, sourceItemId: item.instanceId, sourceCardName: card.name,
      maxManaValueExclusive: mvMax + 1, cardIds: [pick.instanceId], exiledIds: [pick.instanceId], handIfUncast: pick.instanceId,
      ...(!card.isCopy ? { finishCard: card, finishZone: item.exileOnResolve ? 'Exile' : 'Graveyard', finishRebound: reboundsOnResolution(item) } : {}) };
    return { ...next, pendingResolutionCast: request,
      [exile]: next[exile].map(c => c.instanceId === pick.instanceId
        ? { ...c, castPermission: { by: seat, free: true, resolutionOnly: item.instanceId, sourceName: card.name } } : c) };
  }
  const clean = { ...pick };
  next = { ...next, [exile]: next[exile].filter(c => c.instanceId !== pick.instanceId), [hand]: [...(next[hand] || []), clean],
    logHistory: [...next.logHistory, `"${card.name}": ${label} puts the exiled card into their hand.`] };
  return popAndFile(next, item, ctx);
};

registerResumer(BESEECH_KEY, (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId);
    if (!item) return state;
    const id = answers.at(-1)?.answer?.[0] || null;
    const library = searchableCards(state, item.controller);
    // A stale answer (the card is no longer in the library) asks again.
    if (id && !library.some(c => c.instanceId === id)) return { ...state, pendingResolutionChoice: beseechRequest(state, item) };
    return finishBeseech(state, item, id, ctx);
  }
}));
