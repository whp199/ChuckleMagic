// EDHREC — connive (CR 701.50a): "Draw a card, then discard a card. If you
// discarded a nonland card, put a +1/+1 counter on this creature."
//
// Modelled on handRenewal.js's loot: the draw and the discard go through the
// one applier, an AI seat sheds inline and a human seat parks a discard
// request the `conniveDiscard` resumer settles. The counter is decided by
// WHAT was shed, so both arms read the hand before and after the discard
// and put the counter on the source only while it is still the same object
// on the battlefield (the entry stamp, the graveyard-arrival rule).
import { registerResumer } from './resumers';
import { zoneKey, labelFor, findPermanent } from './seats';
import { applyMutations } from './mutations';
import { runStateBasedActions } from './sba';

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
  return runStateBasedActions(applyMutations(state, [
    { type: 'ADD_COUNTER', cardId: live.instanceId, counterType: '+1/+1', amount: 1 },
    { type: 'LOG_MESSAGE', message: `[Connive] "${source.name}" gets a +1/+1 counter (${labelFor(controller)} discarded a nonland card).` }
  ], controller, { ...ctx, resolvingCard: null, deferStateBasedActions: true }));
};

const sourceOf = (item) => {
  const original = item.card?.originalCard || {};
  return { id: original.instanceId ?? null, enteredAt: original.enteredAt ?? null, name: original.name || item.card?.name || 'Connive' };
};

export const resolveConnive = (state, item, ctx = {}) => {
  const controller = item.controller;
  const source = sourceOf(item);
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId),
    logHistory: [...(state.logHistory || []), `[Trigger] "${source.name}" connives: ${labelFor(controller)} draws a card, then discards a card.`] };
  const drawn = applyMutations(popped, [{ type: 'DRAW_CARDS', controller, amount: 1 }], controller,
    { ...ctx, resolvingCard: null, deferStateBasedActions: true });
  const before = drawn[zoneKey(controller, 'Hand')] || [];
  const next = applyMutations(drawn, [{ type: 'DISCARD', controller, amount: 1 }], controller,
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
    if (ids.length !== Math.min(1, hand.length) || ids.some(id => !hand.some(c => c.instanceId === id))) {
      return { ...state, pendingDiscardRequest: request };
    }
    const shed = hand.filter(c => ids.includes(c.instanceId));
    const next = applyMutations(state, [{ type: 'DISCARD', controller, amount: 1, cardIds: ids }], controller,
      { ...ctx, deferStateBasedActions: true });
    return withCounter(next, controller, source, shed, ctx);
  }
}));
