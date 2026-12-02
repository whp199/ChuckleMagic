// EDHREC cluster 562 — Aura swap (CR 702.65):
// "Aura swap [cost]" means "[Cost]: You may exchange this permanent with an
// Aura card in your hand."
//
// The exchange happens on resolution only if the Aura is still on the
// battlefield attached to a permanent, and the chosen Aura card in hand can
// legally enchant that same permanent (CR 303.4d).

import { parseManaCost } from '../services/rules';
import { zoneKey, labelFor, seatIsHuman, findPermanent } from './seats';
import { isAura, canEnchant } from './auras';
import { computeStatics } from './statics';
import { ownerOf } from './ownership';
import { registerResumer } from './resumers';
import { applyMutations } from './mutations';

const AURA_SWAP_LINE = /^aura swap\s*[—–-]?\s*((?:\{[^}]+\}\s*)+)\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

/** Parse an "Aura swap {cost}" line into its activated ability, or null. */
export const auraSwapAbility = (clause, base = {}) => {
  const m = AURA_SWAP_LINE.exec(stripReminder(clause));
  if (!m) return null;
  const costStr = m[1].replace(/\s+/g, '');
  return {
    ...base,
    kind: 'activated',
    keyword: 'auraSwap',
    activationZone: 'battlefield',
    costs: [{ kind: 'mana', cost: parseManaCost(costStr) }],
    effects: [{ kind: 'auraSwap', raw: clause }],
    effectText: 'You may exchange this Aura with an Aura card in your hand.',
    timing: 'instant',
    targetSpec: null,
    confidence: 'exact'
  };
};

/**
 * Live Aura source, host permanent, and legal Aura cards in `controller`'s
 * hand that can enchant that host.
 */
export const auraSwapCandidates = (state, source, controller) => {
  const live = findPermanent(state, source?.instanceId);
  if (!live || live.seat !== controller || live.card.phasedOut ||
      (live.card.enteredAt ?? null) !== (source?.enteredAt ?? null) ||
      !isAura(live.card) || !live.card.attachedTo) {
    return { source: null, host: null, hostSeat: null, candidates: [] };
  }
  const host = findPermanent(state, live.card.attachedTo);
  if (!host || host.card.phasedOut) {
    return { source: null, host: null, hostSeat: null, candidates: [] };
  }
  const statics = computeStatics(state);
  const candidates = (state[zoneKey(controller, 'Hand')] || []).filter(c =>
    isAura(c) && canEnchant(c, host.card, statics, { state, auraController: controller, hostController: host.seat })
  );
  return { source: live.card, host: host.card, hostSeat: host.seat, candidates };
};

/** Engine seat's pick: a legal Aura in hand strictly dearer than the current Aura. */
export const bestAuraSwapCard = (state, source, controller) => {
  const { source: live, candidates } = auraSwapCandidates(state, source, controller);
  if (!live || !candidates.length) return null;
  const curMv = Number(live.cmc) || 0;
  return candidates
    .filter(c => (Number(c.cmc) || 0) > curMv)
    .sort((a, b) => (Number(b.cmc) || 0) - (Number(a.cmc) || 0))[0] || null;
};

/** Rebuild the human's Aura Swap hand-card choice from state and the stack item. */
export const expectedAuraSwapRequest = (state, item) => {
  if (!item?.card?.isAbility || item.card.ability?.keyword !== 'auraSwap' || !seatIsHuman(state, item.controller)) return null;
  const orig = item.card.originalCard || item.card;
  const { source, host, candidates } = auraSwapCandidates(state, orig, item.controller);
  if (!source || !host || !candidates.length) return null;
  return {
    type: 'resolutionChoice',
    kind: 'cards',
    controller: item.controller,
    who: item.controller,
    audience: item.controller,
    sourceCardName: source.name,
    prompt: `Aura swap: choose an Aura card in your hand to exchange with "${source.name}" (attaching to "${host.name}"), or choose none.`,
    cards: candidates,
    min: 0,
    max: 1,
    resumeKey: 'auraSwap',
    remainingSeats: [],
    answers: [],
    payload: { itemId: item.instanceId }
  };
};

const performAuraSwap = (state, itemId, pickedCardId, ctx = {}) => {
  const item = (state.stack || []).find(i => i.instanceId === itemId);
  if (!item) return state;
  const controller = item.controller;
  const orig = item.card.originalCard || item.card;
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== itemId) };
  if (!pickedCardId) {
    const said = { ...popped, logHistory: [...(popped.logHistory || []), `[Aura Swap] ${labelFor(controller)} declines to exchange "${orig.name}".`] };
    return applyMutations(said, [], controller, { ...ctx, resolvingCard: null, deferStateBasedActions: false });
  }
  const { source, host, candidates } = auraSwapCandidates(popped, orig, controller);
  const picked = candidates.find(c => c.instanceId === pickedCardId);
  if (!source || !host || !picked) {
    const said = { ...popped, logHistory: [...(popped.logHistory || []), `[Aura Swap] "${orig.name}": the exchange could no longer be completed.`] };
    return applyMutations(said, [], controller, { ...ctx, resolvingCard: null, deferStateBasedActions: false });
  }
  const said = {
    ...popped,
    logHistory: [...(popped.logHistory || []), `[Aura Swap] ${labelFor(controller)} exchanges "${source.name}" with "${picked.name}" (attaching to "${host.name}").`]
  };
  return applyMutations(said, [
    { type: 'MOVE_CARD', cardId: source.instanceId, to: 'hand', controller: ownerOf(source, controller) },
    {
      type: 'MOVE_CARD',
      cardId: picked.instanceId,
      to: 'battlefield',
      controller,
      auraAttachment: { kind: 'permanent', cardId: host.instanceId, enteredAt: host.enteredAt ?? null }
    },
    { type: 'ATTACH_AURA', auraId: picked.instanceId, hostId: host.instanceId, sourceName: source.name }
  ], controller, { ...ctx, resolvingCard: null, deferStateBasedActions: false });
};

registerResumer('auraSwap', (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const pickedIds = answers.at(-1)?.answer || [];
    return performAuraSwap(state, request.payload?.itemId, pickedIds[0] || null, ctx);
  }
}));

/** Resolve an Aura Swap activated ability on the stack. */
export const resolveAuraSwap = (state, item, ctx = {}) => {
  if (!item?.card?.isAbility || item.card.ability?.keyword !== 'auraSwap') return { handled: false };
  const controller = item.controller;
  const orig = item.card.originalCard || item.card;
  const { source, host, candidates } = auraSwapCandidates(state, orig, controller);
  if (!source || !host || !candidates.length) {
    const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) };
    const said = { ...popped, logHistory: [...(popped.logHistory || []), `[Aura Swap] "${orig.name}": no legal exchange available.`] };
    return { handled: true, state: applyMutations(said, [], controller, { ...ctx, resolvingCard: null, deferStateBasedActions: false }) };
  }
  const ask = expectedAuraSwapRequest(state, item);
  if (ask) return { handled: true, state: { ...state, pendingResolutionChoice: ask } };
  const pick = bestAuraSwapCard(state, source, controller) ||
    [...candidates].sort((a, b) => (Number(b.cmc) || 0) - (Number(a.cmc) || 0))[0];
  return { handled: true, state: performAuraSwap(state, item.instanceId, pick?.instanceId || null, ctx) };
};
