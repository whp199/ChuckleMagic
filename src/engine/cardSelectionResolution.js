// EDHREC cluster 66 — the card-selection spells' rungs and requests.
//
// Valakut Awakening ("Put any number of cards from your hand on the bottom
// of your library, then draw that many cards plus one") and Gitaxian Probe's
// look ("Look at target player's hand. Draw a card."). Each is a decision:
// a human answers through `pendingResolutionChoice` (the card picker over
// the hand in question), a practice seat by the policy here. The Probe's
// PLAYER choice lives in resolution.js beside the other "target player"
// rungs (`chosenSeatFor`); this module owns what happens once the player is
// known. Expressive Iteration is the library-selection rung's third form
// (engine/librarySelectionResolution.js) and needs nothing here.
import { compiledSpellEffects, soleHandBottomDraw, lookHandSpellShape } from './abilities';
import { applyMutations } from './mutations';
import { registerResumer } from './resumers';
import { zoneKey, seatIsHuman, labelFor } from './seats';
import { ownerOf } from './ownership';

export const HAND_BOTTOM_KEY = 'handBottomDraw';
export const LOOK_HAND_KEY = 'lookHandSpell';

const spellAbilitiesOf = item => (!item?.card || item.card.isAbility || item.card.isTrigger) ? [] : compiledSpellEffects(item.card);
export const handBottomDrawForItem = item => soleHandBottomDraw(spellAbilitiesOf(item));
export const lookHandShapeForItem = item => lookHandSpellShape(spellAbilitiesOf(item));
const nameOf = item => item.card.originalCard?.name || item.card.name;
const popped = (state, item) => ({ ...state, stack: (state.stack || []).filter(s => s.instanceId !== item.instanceId) });
const sameCards = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((c, i) => c?.instanceId === b[i]?.instanceId && c?.name === b[i]?.name);
const isLand = c => /\bland\b/i.test(c?.typeLine || '');

// ---- Valakut Awakening ----------------------------------------------------

/**
 * The practice seat's answer: the lands in hand past what its board still
 * wants (two with fewer than four lands out, one with four or five, none
 * from six), and every nonland it could not cast with three more lands
 * than it has. Deterministic, in hand order.
 */
export const handBottomPolicy = (state, controller) => {
  const hand = state[zoneKey(controller, 'Hand')] || [];
  const lands = (state[zoneKey(controller, 'Battlefield')] || []).filter(c => !c.phasedOut && isLand(c)).length;
  const keepLands = lands >= 6 ? 0 : lands >= 4 ? 1 : 2;
  const spareLands = hand.filter(isLand).slice(keepLands);
  const dead = hand.filter(c => !isLand(c) && (Number(c.cmc) || 0) > lands + 3);
  return [...spareLands, ...dead].map(c => c.instanceId);
};

const handBottomRequest = (state, item, shape) => {
  const hand = state[zoneKey(item.controller, 'Hand')] || [];
  return {
    type: 'resolutionChoice', kind: 'cards', controller: item.controller, who: item.controller, audience: item.controller,
    sourceCardName: nameOf(item), cards: hand, selectableIds: hand.map(c => c.instanceId), min: 0, max: hand.length,
    prompt: shape.discard ? `Discard any number of cards, then draw that many plus ${shape.plus}. Choose none to draw ${shape.plus}.`
      : `Put any number of cards from your hand on the bottom of your library, then draw that many plus ${shape.plus}. Choose none to draw ${shape.plus}.`,
    resumeKey: HAND_BOTTOM_KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId }
  };
};

const finishHandBottom = (state, item, ids, shape, ctx) => {
  const controller = item.controller, handKey = zoneKey(controller, 'Hand'), hand = state[handKey] || [];
  const chosen = ids.map(id => hand.find(c => c.instanceId === id)).filter(Boolean);
  const chosenIds = new Set(chosen.map(c => c.instanceId));
  const amount = chosen.length + shape.plus;
  let next = popped(state, item);
  // EDHREC cluster 534 — Into the Night discards them instead (the chosen
  // cards, through the one discard applier), then draws.
  if (shape.discard) return applyMutations({ ...next, logHistory: [...next.logHistory,
    `[Stack Resolve] "${nameOf(item)}": ${labelFor(controller)} discards ${chosen.length} card${chosen.length === 1 ? '' : 's'} and draws ${amount}.`] },
  [...(chosen.length ? [{ type: 'DISCARD', controller, amount: chosen.length, cardIds: chosen.map(c => c.instanceId) }] : []),
    { type: 'DRAW_CARDS', controller, amount }], controller, { ...ctx, resolvingCard: item.card });
  // The cards go under the owner's library (CR 400.3), unrevealed: the log
  // counts them, as the table would see.
  next = { ...next, [handKey]: hand.filter(c => !chosenIds.has(c.instanceId)) };
  for (const c of chosen) {
    const libKey = zoneKey(ownerOf(c, controller), 'Library');
    next = { ...next, [libKey]: [...(next[libKey] || []), c] };
  }
  const line = `[Stack Resolve] "${nameOf(item)}": ${labelFor(controller)} puts ${chosen.length} card${chosen.length === 1 ? '' : 's'} from their hand on the bottom of their library and draws ${amount}.`;
  return applyMutations({ ...next, logHistory: [...next.logHistory, line] },
    [{ type: 'DRAW_CARDS', controller, amount }], controller, { ...ctx, resolvingCard: item.card });
};

export const resolveHandBottomDraw = (state, item, ctx = {}) => {
  const shape = handBottomDrawForItem(item), controller = item.controller;
  // EDHREC cluster 534 — "It becomes night." comes first, before anything is
  // chosen (once: while it is already night the applier changes nothing).
  if (shape.first?.kind === 'becomeDayNight') state = applyMutations(state, [{ type: 'BECOME_DAY_NIGHT', to: shape.first.to }], controller,
    { ...ctx, resolvingCard: null, deferStateBasedActions: true, forceStackTriggers: true, deferTriggerAnnouncement: true });
  const hand = state[zoneKey(controller, 'Hand')] || [];
  if (hand.length && seatIsHuman(state, controller)) return { handled: true, state: { ...state, pendingResolutionChoice: handBottomRequest(state, item, shape) } };
  return { handled: true, state: finishHandBottom(state, item, hand.length ? handBottomPolicy(state, controller) : [], shape, ctx) };
};

/** Capture eligibility: the parked request is exactly what the rung would ask now. */
export const validHandBottomDrawRequest = (state, request) => {
  const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId), shape = handBottomDrawForItem(item);
  if (!shape || item.controller !== request.controller) return false;
  const expected = handBottomRequest(state, item, shape);
  return ['type', 'kind', 'who', 'audience', 'min', 'max', 'selectableIds', 'prompt', 'sourceCardName'].every(k => JSON.stringify(request[k]) === JSON.stringify(expected[k])) &&
    sameCards(request.cards, expected.cards) && request.remainingSeats?.length === 0 && request.answers?.length === 0;
};

registerResumer(HAND_BOTTOM_KEY, (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId), shape = handBottomDrawForItem(item);
    if (!item || !shape) return state;
    return finishHandBottom(state, item, Array.isArray(answers.at(-1)?.answer) ? answers.at(-1).answer : [], shape, ctx);
  }
}));

// ---- Gitaxian Probe's look ------------------------------------------------

/** The human caster's look: the chosen player's hand in the picker, nothing to pick, confirm draws. */
export const lookHandRequest = (state, item, seat) => {
  const hand = state[zoneKey(seat, 'Hand')] || [], shape = lookHandShapeForItem(item);
  return {
    type: 'resolutionChoice', kind: 'cards', controller: item.controller, who: item.controller, audience: item.controller,
    sourceCardName: nameOf(item), cards: hand, min: 0, max: 0,
    prompt: `${labelFor(seat)}'s hand — ${hand.length} card${hand.length === 1 ? '' : 's'}. Confirm to draw ${shape?.draw ?? 1}.`,
    resumeKey: LOOK_HAND_KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId, seat }
  };
};

/** The look done: pop the spell, record it by count, draw. */
export const finishLookHand = (state, item, seat, ctx = {}) => {
  const shape = lookHandShapeForItem(item), controller = item.controller;
  const n = (state[zoneKey(seat, 'Hand')] || []).length;
  const next = popped(state, item);
  const line = `[Stack Resolve] "${nameOf(item)}": ${labelFor(controller)} looks at ${labelFor(seat)}'s hand (${n} card${n === 1 ? '' : 's'}) and draws ${shape?.draw ?? 1}.`;
  return applyMutations({ ...next, logHistory: [...next.logHistory, line] },
    shape?.draw > 0 ? [{ type: 'DRAW_CARDS', controller, amount: shape.draw }] : [], controller, { ...ctx, resolvingCard: item.card });
};

export const validLookHandRequest = (state, request) => {
  const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId), shape = lookHandShapeForItem(item);
  const seat = request.payload?.seat;
  if (!shape || item.controller !== request.controller || !seat || !Array.isArray(state[zoneKey(seat, 'Hand')])) return false;
  const expected = lookHandRequest(state, item, seat);
  return ['type', 'kind', 'who', 'audience', 'min', 'max', 'prompt', 'sourceCardName'].every(k => JSON.stringify(request[k]) === JSON.stringify(expected[k])) &&
    request.selectableIds === undefined && sameCards(request.cards, expected.cards) && request.remainingSeats?.length === 0 && request.answers?.length === 0;
};

registerResumer(LOOK_HAND_KEY, (request, ctx) => ({
  decide: () => null,
  settle: (state) => {
    const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId);
    if (!item || !lookHandShapeForItem(item)) return state;
    return finishLookHand(state, item, request.payload.seat, ctx);
  }
}));
