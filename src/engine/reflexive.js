// EDHREC cluster 294 — reflexive abilities (CR 603.12): "When you do, …".
// A gate creates one once it is done (the sacrifice gate, engine/
// sacrificeGate.js; the pay-gate rung in resolution.js) through the
// STACK_REFLEXIVE mutation; it goes on the stack with its gate's source and
// controller and is aimed there. This is an engine seat's question before it
// pays: would the payoff find something to aim at once the cost is paid?
import { reflexivePayoffAbility } from './abilities';
import { graveyardReturnTargetSpec } from './graveyardReturns';
import { zoneKey } from './seats';

export const reflexivePaysOff = (state, seat, effects, sourceCard = null) => {
  const ability = { ...reflexivePayoffAbility(effects), source: sourceCard?.instanceId ?? null };
  const spec = graveyardReturnTargetSpec(ability);
  // The card discarded to pay may be the card it returns (The Restoration
  // of Eiganjo's land).
  if (spec) return [...(state[zoneKey(seat, 'Graveyard')] || []), ...(state[zoneKey(seat, 'Hand')] || [])]
    .some(card => spec.legal(card, null, state, seat));
  // Inti's counter goes on one of the creatures it attacked with.
  if (/^target attacking creature$/i.test(String(effects?.[0]?.target || '').trim()))
    return (state[zoneKey(seat, 'Battlefield')] || []).some(c => c.attacking && !c.phasedOut);
  return true;
};
