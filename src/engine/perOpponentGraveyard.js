// EDHREC cluster 276 — per-opponent targets in graveyards: "When this
// creature enters, for each opponent, you may put up to one target creature
// card from that player's graveyard onto the battlefield under your control"
// (Sepulchral Primordial).
//
// The targets are announced with the trigger, at most one in each opponent's
// graveyard (engine/zoneTargets.js), each followed as that object in that
// graveyard (`graveyardObjectId` and the seat it was chosen from, on the
// item's `fixedTargetRefs`). At resolution the cards still there are the
// legal targets, and each "you may" is the controller's: a human chooses
// which of them to put onto the battlefield, an engine seat puts them all.
import { registerResumer } from './resumers';
import { applyMutations } from './mutations';
import { orderSimultaneousTriggers } from './events';
import { orderNewControllerTriggers } from './triggerOrder';
import { seatIsHuman, zoneKey, labelFor, opponentsOf, liveSeats } from './seats';
import { sourceHostOf, isAuraPiece } from './attachMoveShape';

export const PER_OPPONENT_GRAVEYARD_KEY = 'perOpponentGraveyard';

const PERMANENT_TYPES = /\b(?:artifact|battle|creature|enchantment|land|planeswalker)\b/i;
/** Does a graveyard card match the atom's card types? */
export const graveyardTypeOk = (spec, card) => (spec?.types || []).some(t =>
  t === 'permanent' ? PERMANENT_TYPES.test(card?.typeLine || '') : new RegExp(`\\b${t}\\b`, 'i').test(card?.typeLine || ''));

/** The announced targets still legal: each in the graveyard it was chosen from, as that object. */
// EDHREC cluster 408 — or the controller's own graveyard, each card still of
// the printed power (Reveillark, Smile at Death).
export const perOpponentGraveyardTargets = (state, item, spec) => {
  const opponents = opponentsOf(state, item.controller);
  return (item.fixedTargetRefs || []).map(ref => {
    // EDHREC cluster 529 — or any graveyard (Ancient Brass Dragon).
    if ((spec.ownGraveyard ? ref.seat !== item.controller : spec.anyGraveyard ? !liveSeats(state).includes(ref.seat) : !opponents.includes(ref.seat)) || !ref.graveyardObjectId) return null;
    const card = (state[zoneKey(ref.seat, 'Graveyard')] || []).find(c => c.instanceId === ref.cardId);
    return card && card.graveyardObjectId === ref.graveyardObjectId && graveyardTypeOk(spec, card) &&
      (!Number.isFinite(spec.powerMax) || Number(card.power) <= spec.powerMax) ? card : null;
  }).filter(Boolean);
};

const finish = (state, data, ids, ctx) => {
  const item = (state.stack || []).find(i => i.instanceId === data.itemId);
  if (!item) return state;
  const source = item.card.originalCard || item.card;
  const put = perOpponentGraveyardTargets(state, item, data.spec).filter(c => ids.includes(c.instanceId));
  const popped = { ...state, stack: state.stack.filter(i => i.instanceId !== item.instanceId) };
  // EDHREC cluster 540 — "attached to enchanted creature" (Mantle of the
  // Ancients): the creature the source enchants as this resolves. An Aura
  // enters attached to it or stays in the graveyard (CR 303.4g); an
  // Equipment enters, then is attached where it legally can be.
  if (data.spec.attachToHost) {
    const host = sourceHostOf(state, item)?.card || null;
    const next = applyMutations(popped, put.length ? [
      { type: 'LOG_MESSAGE', message: `"${source.name}": ${labelFor(item.controller)} returns ${put.map(c => `"${c.name}"`).join(', ')} to the battlefield${host ? ` attached to "${host.name}"` : ''}.` },
      ...put.flatMap(c => isAuraPiece(c)
        ? (host ? [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: item.controller, attachedTo: host.instanceId, attachedToEnteredAt: host.enteredAt ?? null }]
          : [{ type: 'LOG_MESSAGE', message: `"${c.name}" has no creature to enchant and stays in the graveyard.` }])
        : [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: item.controller },
          ...(host ? [{ type: 'ATTACH_TO_TARGET', attachmentId: c.instanceId, hostId: host.instanceId, anyHost: true, sourceName: source.name }] : [])])
    ] : [{ type: 'LOG_MESSAGE', message: `"${source.name}": nothing is returned to the battlefield.` }], item.controller, { ...ctx, resolvingCard: item.card });
    return orderNewControllerTriggers(orderSimultaneousTriggers(next, state.stack), state.stack);
  }
  const next = applyMutations(popped, put.length ? [
    { type: 'LOG_MESSAGE', message: `"${source.name}": ${labelFor(item.controller)} puts ${put.map(c => `"${c.name}"`).join(', ')} onto the battlefield.` },
    ...put.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: item.controller })),
    // EDHREC cluster 408 — Smile at Death's counter on each of those creatures.
    ...(data.spec.counterEach ? put.map(c => ({ type: 'ADD_COUNTER', cardId: c.instanceId, counterType: data.spec.counterEach, amount: 1 })) : [])
  ] : [{ type: 'LOG_MESSAGE', message: `"${source.name}": nothing is put onto the battlefield.` }], item.controller, { ...ctx, resolvingCard: item.card });
  return orderNewControllerTriggers(orderSimultaneousTriggers(next, state.stack), state.stack);
};

registerResumer(PER_OPPONENT_GRAVEYARD_KEY, (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => finish(state, request.payload, Array.isArray(answers.at(-1)?.answer) ? answers.at(-1).answer : [], ctx)
}));

/** The request asking a human controller which targets to put (each "you may"). */
export const perOpponentGraveyardRequest = (item, cards, data) => ({
  type: 'resolutionChoice', kind: 'cards', controller: item.controller, who: item.controller, audience: item.controller,
  sourceCardName: item.card.originalCard?.name || item.card.name, cards, selectableIds: cards.map(c => c.instanceId), min: 0, max: cards.length,
  prompt: 'You may put each targeted card onto the battlefield under your control — choose which.',
  resumeKey: PER_OPPONENT_GRAVEYARD_KEY, remainingSeats: [], answers: [], payload: data
});

export const resolvePerOpponentGraveyard = (state, item, spec, ctx = {}) => {
  const legal = perOpponentGraveyardTargets(state, item, spec);
  // Every target gone: the ability does nothing (CR 608.2b).
  if (!legal.length && (item.targetCardIds || []).length) {
    const popped = { ...state, stack: state.stack.filter(i => i.instanceId !== item.instanceId),
      logHistory: [...(state.logHistory || []), `[Fizzle] "${item.card.originalCard?.name || item.card.name}" has no legal targets.`] };
    return { handled: true, state: applyMutations(popped, [], item.controller, { ...ctx, resolvingCard: item.card, fizzled: true }) };
  }
  // The request rides the state, so it keeps the atom's words, never the spec's function.
  const data = { itemId: item.instanceId, spec: { types: spec.types, mayEach: !!spec.mayEach,
    ...(spec.ownGraveyard ? { ownGraveyard: true } : {}), ...(spec.attachToHost ? { attachToHost: true } : {}), ...(spec.anyGraveyard ? { anyGraveyard: true } : {}), ...(Number.isFinite(spec.powerMax) ? { powerMax: spec.powerMax } : {}), ...(spec.counterEach ? { counterEach: spec.counterEach } : {}) } };
  if (!legal.length || !spec.mayEach || !seatIsHuman(state, item.controller)) return { handled: true, state: finish(state, data, legal.map(c => c.instanceId), ctx) };
  return { handled: true, state: { ...state, pendingResolutionChoice: perOpponentGraveyardRequest(item, legal, data) } };
};
