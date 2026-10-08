// EDHREC cluster 55 — imprint from hand (Chrome Mox, Isochron Scepter).
//
// "Imprint — When this artifact enters, you may exile a <filter> card from
// your hand." The exiled card stays linked to THIS battlefield object (the
// artifact's instance and entry stamp, as the creature imprint in imprint.js
// links Duplicant's victim); leaving exile clears the link (mutations.js's
// exile-departure cleanup drops `imprintedBy`), and an artifact that leaves
// and returns is a new object with nothing imprinted.
//
// Two readers of the link:
//   · Chrome Mox's "{T}: Add one mana of any of the exiled card's colors" —
//     the colours are STAMPED on the artifact as `imprintedColors` when the
//     card is exiled, so the mana reader (services/rules.js) and every mana
//     solver that reads a permanent's own fields can answer without a zone
//     scan; a colourless imprint, or none, adds nothing;
//   · Isochron Scepter's "{2}, {T}: You may copy the exiled card. If you do,
//     you may cast the copy without paying its mana cost" — a copy of the
//     linked card is minted in the controller's exile and offered through the
//     resolution-cast window (the copy-cast rung's shape), removed when the
//     window closes whether or not it was cast.
//
// The choice is the controller's (CR 603.3c "may"): a human is asked through
// the card-list resolution choice and the 'imprintHand' resumer settles it;
// the practice seat answers by policy inline.

import { applyMutations } from './mutations';
import { registerResumer } from './resumers';
import { beginExiledResolutionCast } from './resolutionCast';
import { generateInstanceId } from '../services/gameEngine';
import { seatsOf, zoneKey, findPermanent, labelFor, seatIsHuman } from './seats';
import { preferredManaColor } from './abilities';
import { imprintHandKey } from './imprint';
export { imprintHandKey };

const COLOR_ORDER = ['W', 'U', 'B', 'R', 'G'];

/** The colours of a card, in WUBRG order: its colour list, else its mana cost's coloured pips (hybrid included). */
export const colorsOf = (card) => {
  const set = new Set((Array.isArray(card?.colors) ? card.colors : []).map(c => String(c).toUpperCase()));
  String(card?.manaCost || '').replace(/\{([^}]+)\}/g, (_, inner) => {
    for (const ch of String(inner).toUpperCase()) if (COLOR_ORDER.includes(ch)) set.add(ch);
    return '';
  });
  return COLOR_ORDER.filter(c => set.has(c));
};

/** Every card exiled with `source`, oldest first. */
export const imprintedCards = (state, source) => seatsOf(state).flatMap(side => state[zoneKey(side, 'Exile')] || [])
  .filter(card => card.imprintedBy === imprintHandKey(source))
  .sort((a, b) => (a.imprintOrdinal || 0) - (b.imprintOrdinal || 0));

/** Does a hand card satisfy the printed imprint filter? */
export const matchesImprintFilter = (card, filter) => {
  const typeLine = String(card?.typeLine || '').toLowerCase();
  if ((filter?.excludeTypes || []).some(type => new RegExp(`\\b${type}\\b`).test(typeLine))) return false;
  if ((filter?.types || []).length && !filter.types.some(type => new RegExp(`\\b${type}\\b`).test(typeLine))) return false;
  if (Number.isFinite(filter?.mvMax) && (Number(card?.cmc) || 0) > filter.mvMax) return false;
  // EDHREC cluster 405 — "a colorless card with mana value 7 or greater" (Ugin's Labyrinth).
  if (Number.isFinite(filter?.mvMin) && (Number(card?.cmc) || 0) < filter.mvMin) return false;
  // A devoid card is colourless whatever its mana cost (its colour list says so).
  if (filter?.colorless && (Array.isArray(card?.colors) ? card.colors.length : colorsOf(card).length)) return false;
  return true;
};

const CARD_TYPES = ['artifact', 'battle', 'creature', 'enchantment', 'instant', 'kindred', 'land', 'planeswalker', 'sorcery'];
/** A card's card types, lower case (EDHREC cluster 405 — Semblance Anvil's "share a card type"). */
export const cardTypesOf = card => CARD_TYPES.filter(type => new RegExp(`\\b${type}\\b`, 'i').test(String(card?.typeLine || '').split('—')[0]));

export const imprintCandidates = (state, controller, filter) =>
  (state[zoneKey(controller, 'Hand')] || []).filter(card => matchesImprintFilter(card, filter));

/**
 * The practice seat's imprint: for a colour-reading artifact, the cheapest
 * coloured card (a card in its most-wanted colour first — a colourless
 * imprint adds nothing, so none is declined); for a spell-reading artifact
 * (Isochron Scepter's instants) the most expensive eligible card.
 */
export const aiImprintPick = (state, controller, candidates, filter) => {
  if (!candidates.length) return null;
  if ((filter?.types || []).length || filter?.colorless) return [...candidates].sort((a, b) => (Number(b.cmc) || 0) - (Number(a.cmc) || 0))[0];
  // EDHREC cluster 405 — a nonland card for Semblance Anvil's discount: the
  // card whose types the rest of the hand shares most, the cheapest of those.
  if ((filter?.excludeTypes || []).length === 1 && filter.excludeTypes[0] === 'land') {
    const hand = state[zoneKey(controller, 'Hand')] || [];
    const shared = c => hand.filter(o => o.instanceId !== c.instanceId && cardTypesOf(o).some(t => cardTypesOf(c).includes(t))).length;
    return [...candidates].sort((a, b) => shared(b) - shared(a) || (Number(a.cmc) || 0) - (Number(b.cmc) || 0))[0];
  }
  const wanted = preferredManaColor(state, controller);
  const coloured = candidates.filter(c => colorsOf(c).length > 0);
  if (!coloured.length) return null;
  return [...coloured].sort((a, b) => (Number(colorsOf(b).includes(wanted)) - Number(colorsOf(a).includes(wanted))) ||
    ((Number(a.cmc) || 0) - (Number(b.cmc) || 0)))[0];
};

const finishImprint = (state, item, id, ctx = {}) => {
  const controller = item.controller, original = item.card.originalCard || item.card;
  let next = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) };
  const chosen = id ? (next[zoneKey(controller, 'Hand')] || []).find(c => c.instanceId === id) : null;
  if (chosen) {
    next = applyMutations(next, [{ type: 'MOVE_CARD', cardId: id, to: 'exile' }], controller,
      { ...ctx, deferStateBasedActions: true, deferTriggerAnnouncement: true });
    const ordinal = 1 + Math.max(0, ...seatsOf(next).flatMap(side => next[zoneKey(side, 'Exile')] || []).map(c => c.imprintOrdinal || 0));
    for (const side of seatsOf(next)) next[zoneKey(side, 'Exile')] = (next[zoneKey(side, 'Exile')] || []).map(c =>
      c.instanceId === id ? { ...c, imprintedBy: imprintHandKey(original), imprintOrdinal: ordinal } : c);
    const live = findPermanent(next, original.instanceId);
    if (live && (live.card.enteredAt ?? null) === (original.enteredAt ?? null)) {
      const key = zoneKey(live.seat, 'Battlefield');
      next[key] = next[key].map(c => c.instanceId === original.instanceId
        ? { ...c, imprintedColors: colorsOf(chosen), imprintedName: chosen.name, imprintedTypes: cardTypesOf(chosen) } : c);
    }
    next.logHistory = [...next.logHistory, `[Imprint] ${labelFor(controller)} exiles "${chosen.name}" with "${original.name}".`];
  } else {
    next.logHistory = [...next.logHistory, `[Imprint] ${labelFor(controller)} exiles nothing with "${original.name}".`];
  }
  return applyMutations(next, [], controller, { ...ctx, resolvingCard: item.card });
};

registerResumer('imprintHand', (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId);
    if (!item) return state;
    const answer = answers.at(-1)?.answer;
    return finishImprint(state, item, Array.isArray(answer) ? (answer[0] || null) : (answer || null), ctx);
  }
}));

/** The imprint trigger's resolution: ask a human, answer for an AI seat. */
export const resolveImprintFromHand = (state, item, shape, ctx = {}) => {
  const controller = item.controller, original = item.card.originalCard || item.card;
  const candidates = imprintCandidates(state, controller, shape.filter);
  if (!candidates.length) return finishImprint(state, item, null, ctx);
  if (!seatIsHuman(state, controller)) {
    const pick = aiImprintPick(state, controller, candidates, shape.filter);
    return finishImprint(state, item, pick?.instanceId || null, ctx);
  }
  return { ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'cards', controller, who: controller, audience: controller,
    sourceCardName: original.name, prompt: `Imprint — choose a card to exile with "${original.name}", or none`,
    cards: candidates, min: 0, max: 1, resumeKey: 'imprintHand', remainingSeats: [], answers: [], payload: { itemId: item.instanceId } } };
};

/**
 * Isochron Scepter's activation: mint a copy of the linked card in the
 * controller's exile and open the resolution-cast window on it. Returns
 * `{ state, window }`: `window` false when nothing is imprinted (the ability
 * resolved doing nothing), true when the window is open — the caller answers
 * it for an AI seat.
 */
export const beginImprintCopyCast = (state, item, ctx = {}) => {
  const controller = item.controller, original = item.card.originalCard || item.card;
  const linked = imprintedCards(state, original);
  if (!linked.length) {
    const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId),
      logHistory: [...state.logHistory, `[Ability] "${original.name}": no card is exiled with it — nothing to copy.`] };
    return { state: applyMutations(popped, [], controller, { ...ctx, resolvingCard: item.card }), window: false };
  }
  const copy = { ...linked.at(-1), instanceId: generateInstanceId('card_copy'), owner: controller, isCopy: true };
  delete copy.castPermission; delete copy.imprintedBy; delete copy.imprintOrdinal;
  const key = zoneKey(controller, 'Exile');
  const next = { ...state, [key]: [...(state[key] || []), copy],
    logHistory: [...state.logHistory, `[Ability] "${original.name}": ${labelFor(controller)} copies "${copy.name}" and may cast the copy without paying its mana cost.`] };
  return { state: beginExiledResolutionCast(next, item, [copy], { cleanup: 'removeCopies' }), window: true };
};
