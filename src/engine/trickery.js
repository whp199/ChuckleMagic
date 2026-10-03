// EDHREC cluster 265 — Tibalt's Trickery: "Counter target spell. Choose 1,
// 2, or 3 at random. Its controller mills that many cards, then exiles cards
// from the top of their library until they exile a nonland card with a
// different name than that spell. They may cast that card without paying its
// mana cost. Then they put the exiled cards on the bottom of their library in
// a random order."
//
// The counter, the mill, then cascade's walk (resolutionCast.js) for the
// countered spell's CONTROLLER: the same free-cast window
// (`pendingResolutionCast`), asked of that player — the practice seat answers
// through resolveAutomaticCastChoice, the human through the cast modal — and
// the cards not cast go to the bottom of that player's library in a random
// order. The Trickery itself goes to its owner's graveyard as the window
// closes (`finishController` is its caster).
import { zoneKey, labelFor } from './seats';
import { finishResolutionCast } from './resolutionCast';
import { reboundsOnResolution } from './rebound';

/** The compiled spell's one trickery counter, or null. */
export const soleTrickery = (abilities) => {
  const all = (abilities || []).flatMap(a => a.effects || []);
  return all.length === 1 && all[0].kind === 'counterSpell' && all[0].trickery ? all[0] : null;
};

/** "Choose 1, 2, or 3 at random." */
export const trickeryAmount = () => 1 + Math.floor(Math.random() * 3);

/** Exile from `victim`'s library until a nonland card not named `spellName`, and open that player's window. */
export const beginTrickery = (state, item, victim, spellName) => {
  const key = zoneKey(victim, 'Library'), library = state[key] || [];
  const index = library.findIndex(c => !/\bland\b/i.test(c.typeLine || '') && c.name !== spellName);
  const taken = library.slice(0, index < 0 ? library.length : index + 1);
  const candidate = index >= 0 ? taken.at(-1) : null;
  const exile = zoneKey(victim, 'Exile');
  const sourceCardName = item.card.name;
  const request = { controller: victim, libraryOwner: victim, sourceItemId: item.instanceId, sourceCardName, trickery: true,
    cardIds: candidate ? [candidate.instanceId] : [], exiledIds: taken.map(c => c.instanceId),
    ...(!item.card.isCopy ? { finishCard: item.card, finishController: item.controller,
      finishZone: item.exileOnResolve ? 'Exile' : 'Graveyard', finishRebound: reboundsOnResolution(item) } : {}) };
  const next = { ...state, [key]: library.slice(taken.length), pendingResolutionCast: request,
    [exile]: [...(state[exile] || []), ...taken.map(c => c === candidate
      ? { ...c, castPermission: { by: victim, free: true, resolutionOnly: item.instanceId, sourceName: sourceCardName } } : c)],
    logHistory: [...state.logHistory, `[Trickery] "${sourceCardName}": ${labelFor(victim)} exiles ${taken.length ? taken.map(c => `"${c.name}"`).join(', ') : 'no cards'}.`] };
  return candidate ? next : finishResolutionCast(next);
};
