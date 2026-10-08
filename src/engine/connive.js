// EDHREC — connive (CR 701.50a): "Draw a card, then discard a card. If you
// discarded a nonland card, put a +1/+1 counter on this creature."
//
// Modelled on handRenewal.js's loot: the draw and the discard go through the
// one applier, an AI seat sheds inline and a human seat parks a discard
// request the `conniveDiscard` resumer settles. The counter is decided by
// WHAT was shed, so both arms read the hand before and after the discard
// and put the counter on the source only while it is still the same object
// on the battlefield (the entry stamp, the graveyard-arrival rule).
//
// EDHREC cluster 386 — connive N on a target (CR 701.50e): the announced
// target connives (Spymaster's Vault, Raffine, Scheming Seer). Its controller
// draws N cards and discards N, and it gets a +1/+1 counter for each nonland
// card discarded. N is read as the ability resolves.
import { registerResumer } from './resumers';
import { zoneKey, labelFor, findPermanent } from './seats';
import { applyMutations } from './mutations';
import { runStateBasedActions } from './sba';
import { resolveXAmount } from './abilities';

const KEY = 'conniveDiscard';

const shedFrom = (before, after) => before.filter(c => !after.some(a => a.instanceId === c.instanceId));

const withCounter = (state, controller, source, shed, ctx) => {
  const nonland = shed.filter(c => !/\bland\b/i.test(c.typeLine || ''));
  if (!nonland.length) return runStateBasedActions(state);
  const live = findPermanent(state, source.id)?.card;
  if (!live || live.phasedOut || (live.enteredAt ?? null) !== (source.enteredAt ?? null)) {
    return runStateBasedActions({ ...state, logHistory: [...(state.logHistory || []),
      `[Connive] "${source.name}" is no longer on the battlefield — no counter.`] });
  }
  const n = nonland.length;
  return runStateBasedActions(applyMutations(state, [
    { type: 'ADD_COUNTER', cardId: live.instanceId, counterType: '+1/+1', amount: n },
    { type: 'LOG_MESSAGE', message: `[Connive] "${source.name}" gets ${n === 1 ? 'a +1/+1 counter' : `${n} +1/+1 counters`} (${labelFor(controller)} discarded ${n === 1 ? 'a nonland card' : `${n} nonland cards`}).` }
  ], controller, { ...ctx, resolvingCard: null, deferStateBasedActions: true }));
};

const sourceOf = (item) => {
  const original = item.card?.originalCard || {};
  return { id: original.instanceId ?? null, enteredAt: original.enteredAt ?? null, name: original.name || item.card?.name || 'Connive' };
};

// The conniving permanent: the source, or the announced target while it is
// still that object on the battlefield (null — the ability does nothing).
const conniverOf = (state, item, atom) => {
  if (!atom?.target) return { ...sourceOf(item), seat: item.controller };
  const hit = item.targetCardId ? findPermanent(state, item.targetCardId) : null;
  if (!hit || hit.card.phasedOut || (Object.hasOwn(item, 'targetEnteredAt') && (hit.card.enteredAt ?? null) !== item.targetEnteredAt)) return null;
  return { id: hit.card.instanceId, enteredAt: hit.card.enteredAt ?? null, name: hit.card.name, seat: hit.seat };
};

export const resolveConnive = (state, item, ctx = {}, atom = null) => {
  const conniver = conniverOf(state, item, atom);
  const stack = (state.stack || []).filter(i => i.instanceId !== item.instanceId);
  if (!conniver) return { handled: true, state: { ...state, stack, logHistory: [...(state.logHistory || []),
    `[Connive] "${item.card?.originalCard?.name || item.card?.name || 'Connive'}": its target is gone — nothing happens.`] } };
  const controller = conniver.seat;
  const source = { id: conniver.id, enteredAt: conniver.enteredAt, name: conniver.name };
  const n = atom?.amount === 'X'
    ? Math.max(0, Number(resolveXAmount(atom.xFrom, { state, controller: item.controller, sourceCard: item.card?.originalCard || null })) || 0)
    : Math.max(0, Number(atom?.amount ?? 1) || 0);
  const said = n === 1 ? 'draws a card, then discards a card' : `draws ${n} cards, then discards ${n} cards`;
  const popped = { ...state, stack,
    logHistory: [...(state.logHistory || []), `[${item.card?.isAbility ? 'Ability' : 'Trigger'}] "${source.name}" connives${n === 1 ? '' : ` ${n}`}: ${labelFor(controller)} ${said}.`] };
  if (n === 0) return { handled: true, state: runStateBasedActions(popped) };
  const drawn = applyMutations(popped, [{ type: 'DRAW_CARDS', controller, amount: n }], controller,
    { ...ctx, resolvingCard: null, deferStateBasedActions: true });
  const before = drawn[zoneKey(controller, 'Hand')] || [];
  const next = applyMutations(drawn, [{ type: 'DISCARD', controller, amount: n }], controller,
    { ...ctx, resolvingCard: null, deferStateBasedActions: true });
  if (next.pendingDiscardRequest) {
    return { handled: true, state: { ...next, pendingDiscardRequest: { ...next.pendingDiscardRequest,
      sourceName: source.name, audience: controller, remainingSeats: [], answers: [],
      resumeKey: KEY, payload: { controller, source } } } };
  }
  return { handled: true, state: withCounter(next, controller, source, shedFrom(before, next[zoneKey(controller, 'Hand')] || []), ctx) };
};

registerResumer(KEY, (request, ctx) => ({
  decide: () => [],
  settle: (state, answers) => {
    const { controller, source } = request.payload;
    const hand = state[zoneKey(controller, 'Hand')] || [];
    const ids = [...new Set(answers.flatMap(a => a.answer || []))];
    if (ids.length !== Math.min(Number(request.count) || 1, hand.length) || ids.some(id => !hand.some(c => c.instanceId === id))) {
      return { ...state, pendingDiscardRequest: request };
    }
    const shed = hand.filter(c => ids.includes(c.instanceId));
    const next = applyMutations(state, [{ type: 'DISCARD', controller, amount: ids.length, cardIds: ids }], controller,
      { ...ctx, deferStateBasedActions: true });
    return withCounter(next, controller, source, shed, ctx);
  }
}));
