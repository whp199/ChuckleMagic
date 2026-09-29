// The Beamtown Bullies' resolution (the shape and the targets are in
// engine/opponentReanimationShape.js).
//
// Both targets are re-checked as it resolves (CR 608.2b): the card must still
// be the object that was targeted in the activator's graveyard, and the
// opponent whose turn it is must still be a player the activator may target.
// Either one gone, nothing happens — the player is the one who puts the card
// onto the battlefield, and the card is what they put.
//
// The move is a MOVE_CARD under the opponent's control carrying the put
// riders Sneak Attack's put already uses: `putHaste` for the haste, and a
// delayed departure keyed to THIS object for "at the beginning of the next
// end step, exile it" (a creature that leaves and comes back is a new object
// the record does not name, CR 400.7). The goad is the activator's, so it
// lasts until the activator's next turn (goad.js).
import { applyMutations } from './mutations';
import { findPermanent, labelFor, zoneKey } from './seats';
import { activeOpponentTargetOf, opponentReanimateLegal } from './opponentReanimationShape';

export const resolveOpponentReanimate = (state, item, shape, ctx = {}) => {
  const controller = item.controller;
  const sourceName = item.card.originalCard?.name || item.card.name;
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) };
  const decline = (line) => ({ handled: true, state: applyMutations({ ...popped, logHistory: [...popped.logHistory, line] }, [], controller,
    { ...ctx, resolvingCard: item.card, fizzled: true }) });

  const target = (state[zoneKey(controller, 'Graveyard')] || []).find(c => c.instanceId === item.targetCardId &&
    !!item.targetGraveyardObjectId && c.graveyardObjectId === item.targetGraveyardObjectId && opponentReanimateLegal(shape, c));
  const recipient = activeOpponentTargetOf(state, controller, item.card);
  if (!target) return decline(`[Fizzle] "${sourceName}" no longer has its targeted creature card in ${labelFor(controller)}'s graveyard.`);
  if (!recipient) return decline(`[Fizzle] "${sourceName}": the opponent whose turn it is can no longer be targeted — "${target.name}" stays in the graveyard.`);

  let next = applyMutations({ ...popped, logHistory: [...popped.logHistory,
    `[Resolve] "${sourceName}": ${labelFor(recipient)} puts "${target.name}" from ${labelFor(controller)}'s graveyard onto the battlefield under their control.`] },
  [{ type: 'MOVE_CARD', cardId: target.instanceId, to: 'battlefield', controller: recipient,
    putRiders: { ...(shape.haste ? { haste: true } : {}), ...(shape.departure ? { departure: shape.departure } : {}), sourceName } }],
  controller, { ...ctx, resolvingCard: item.card });
  // A replacement may have sent it elsewhere; only a creature that is there is goaded.
  if (shape.goad && findPermanent(next, target.instanceId)) {
    next = applyMutations(next, [{ type: 'GOAD', cardIds: [target.instanceId], controller }], controller, { ...ctx, resolvingCard: item.card });
  }
  return { handled: true, state: next };
};
