// EDHREC cluster 67 — Chain of Vapor: the bounce, then the bounced
// permanent's controller may sacrifice a land to copy the spell with a new
// target, and the copy asks its own target's controller the same — the chain.
//
// The decision belongs to the TARGET's controller, not the caster: a human
// there answers two card pickers (a land, min 0 — none declines; then the
// copy's target), a practice seat answers by the policy below. The copy is
// the COPY_SPELL applier's (a fresh stack object under the copier's control,
// on top, with the one new target); the original is disposed of once the
// copy exists, and a copy that resolves runs this same rung.
import { compiledSpellEffects, compiledSpellTargetSpec, chainCopySpellShape } from './abilities';
import { applyMutations } from './mutations';
import { registerResumer } from './resumers';
import { zoneKey, seatIsHuman, labelFor, findPermanent } from './seats';
import { zoneTargetCandidates, zoneTargetLegal } from './zoneTargets';
import { rankForAi } from './cardPick';

export const CHAIN_SACRIFICE_KEY = 'chainSacrifice';
export const CHAIN_TARGET_KEY = 'chainTarget';

const spellAbilitiesOf = item => (!item?.card || item.card.isAbility || item.card.isTrigger) ? [] : compiledSpellEffects(item.card);
export const chainForItem = item => chainCopySpellShape(spellAbilitiesOf(item));
const isLand = c => /\bland\b/i.test(c?.typeLine || '');
const nameOf = item => item.card.originalCard?.name || item.card.name;
const popped = (state, item) => ({ ...state, stack: (state.stack || []).filter(s => s.instanceId !== item.instanceId) });
const dispose = (state, item, ctx, line) => applyMutations(
  { ...popped(state, item), logHistory: [...state.logHistory, ...(line ? [line] : [])] }, [], item.controller, { ...ctx, resolvingCard: item.card, ...(/^\[Fizzle\]/.test(line || '') ? { fizzled: true } : {}) });
const landsOf = (state, seat) => (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && isLand(c));
const copyTargetsFor = (state, item, payer) => zoneTargetCandidates(state, compiledSpellTargetSpec(item.card), payer);
const sameCards = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((c, i) => c?.instanceId === b[i]?.instanceId && c?.name === b[i]?.name);

/**
 * The practice seat's answer: with four or more lands it gives up one (a
 * tapped one first) to send the spell at the most expensive opposing nonland
 * permanent worth at least three; otherwise the chain ends with it.
 */
export const chainPolicy = (state, item, payer) => {
  const lands = landsOf(state, payer);
  if (lands.length < 4) return null;
  const targets = copyTargetsFor(state, item, payer).filter(c => c.owner !== payer && (Number(c.cmc) || 0) >= 3);
  if (!targets.length) return null;
  const land = [...lands].sort((a, b) => Number(!!b.tapped) - Number(!!a.tapped))[0];
  return { landId: land.instanceId, targetId: rankForAi(targets)[0].instanceId };
};

const sacrificeRequest = (state, item, payer) => {
  const lands = landsOf(state, payer);
  return {
    type: 'resolutionChoice', kind: 'cards', controller: item.controller, who: payer, audience: payer,
    sourceCardName: nameOf(item), cards: lands, selectableIds: lands.map(c => c.instanceId), min: 0, max: 1,
    prompt: `"${nameOf(item)}" returned your permanent to your hand. Sacrifice a land to copy it with a new target? Choose none to decline.`,
    resumeKey: CHAIN_SACRIFICE_KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId, payer }
  };
};
const targetRequest = (state, item, payer) => {
  const cards = copyTargetsFor(state, item, payer);
  return {
    type: 'resolutionChoice', kind: 'cards', controller: item.controller, who: payer, audience: payer,
    sourceCardName: nameOf(item), cards, selectableIds: cards.map(c => c.instanceId), min: 1, max: 1,
    prompt: `Choose the copy's target — a nonland permanent to return to its owner's hand.`,
    resumeKey: CHAIN_TARGET_KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId, payer }
  };
};

const chooseTarget = (state, item, payer, ctx, targetId) => {
  const candidates = copyTargetsFor(state, item, payer);
  if (!candidates.length) return dispose(state, item, ctx, `[Chain] no legal target for the copy of "${nameOf(item)}" — it is not made.`);
  if (targetId === undefined) {
    if (seatIsHuman(state, payer)) return { ...state, pendingResolutionChoice: targetRequest(state, item, payer) };
    targetId = (rankForAi(candidates.filter(c => c.owner !== payer))[0] || rankForAi(candidates)[0]).instanceId;
  }
  if (!candidates.some(c => c.instanceId === targetId)) return dispose(state, item, ctx, `[Chain] the chosen target is not legal — the copy of "${nameOf(item)}" is not made.`);
  const copied = applyMutations(state, [{ type: 'COPY_SPELL', stackItemId: item.instanceId, controller: payer, newTargetId: targetId, sourceName: nameOf(item) }],
    payer, { ...ctx, deferStateBasedActions: true });
  return dispose(copied, item, ctx);
};

/** `decision`: undefined asks or decides; null declines; { landId, targetId? } pays. */
const afterBounce = (state, item, payer, ctx, decision) => {
  const lands = landsOf(state, payer);
  if (decision === undefined) {
    if (!lands.length) return dispose(state, item, ctx, `[Chain] ${labelFor(payer)} controls no land to sacrifice — the chain ends.`);
    if (seatIsHuman(state, payer)) return { ...state, pendingResolutionChoice: sacrificeRequest(state, item, payer) };
    decision = chainPolicy(state, item, payer);
  }
  if (!decision) return dispose(state, item, ctx, `[Chain] ${labelFor(payer)} does not sacrifice a land — the chain ends.`);
  const land = lands.find(c => c.instanceId === decision.landId);
  if (!land) return dispose(state, item, ctx, `[Chain] ${labelFor(payer)} names no land it controls — the chain ends.`);
  const next = applyMutations(
    { ...state, logHistory: [...state.logHistory, `[Chain] ${labelFor(payer)} sacrifices "${land.name}" to copy "${nameOf(item)}".`] },
    [{ type: 'MOVE_CARD', cardId: land.instanceId, to: 'graveyard', controller: payer, sacrifice: true }], payer, { ...ctx, deferStateBasedActions: true });
  return chooseTarget(next, item, payer, ctx, decision.targetId);
};

export const resolveChainCopySpell = (state, item, ctx = {}) => {
  const controller = item.controller, spec = compiledSpellTargetSpec(item.card), targetId = item.targetCardId;
  if (!targetId || !zoneTargetLegal(state, spec, controller, targetId)) {
    return { handled: true, state: dispose(state, item, ctx, `[Fizzle] "${nameOf(item)}" has no legal target${item.card.isCopy ? ' — the copy ceases to exist' : ''}.`) };
  }
  const found = findPermanent(state, targetId), payer = found.seat;
  const bounced = applyMutations(
    { ...state, logHistory: [...state.logHistory, `[Spell] "${nameOf(item)}": ${labelFor(controller)} returns "${found.card.name}" to its owner's hand.`] },
    [{ type: 'MOVE_CARD', cardId: targetId, to: 'hand' }], controller, { ...ctx, deferStateBasedActions: true });
  return { handled: true, state: afterBounce(bounced, item, payer, ctx, undefined) };
};

/** Capture eligibility: a parked chain request is exactly what the rung would ask now. */
export const validChainRequest = (state, request) => {
  const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId), payer = request.payload?.payer;
  if (!item || !chainForItem(item) || !payer || !Array.isArray(state[zoneKey(payer, 'Battlefield')])) return false;
  const expected = request.resumeKey === CHAIN_SACRIFICE_KEY ? sacrificeRequest(state, item, payer)
    : request.resumeKey === CHAIN_TARGET_KEY ? targetRequest(state, item, payer) : null;
  return !!expected && ['type', 'kind', 'controller', 'who', 'audience', 'min', 'max', 'selectableIds', 'prompt', 'sourceCardName']
    .every(k => JSON.stringify(request[k]) === JSON.stringify(expected[k])) &&
    sameCards(request.cards, expected.cards) && request.remainingSeats?.length === 0 && request.answers?.length === 0;
};

registerResumer(CHAIN_SACRIFICE_KEY, (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId);
    if (!item || !chainForItem(item)) return state;
    const ids = answers.at(-1)?.answer;
    return afterBounce(state, item, request.payload.payer, ctx, Array.isArray(ids) && ids.length ? { landId: ids[0] } : null);
  }
}));
registerResumer(CHAIN_TARGET_KEY, (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId);
    if (!item || !chainForItem(item)) return state;
    const ids = answers.at(-1)?.answer;
    return chooseTarget(state, item, request.payload.payer, ctx, Array.isArray(ids) && ids.length ? ids[0] : null);
  }
}));
