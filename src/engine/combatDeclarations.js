import { emitEvent, orderSimultaneousTriggers } from './events';
import { liveSeats, zoneKey } from './seats';
import { defenderOf } from './attackers';
import { normalizeStep } from './phases';
import { beginStepPriority } from './priority';
import { propagateBandBlocks } from './banding';

// CR 509.1h/509.5: unblocked-attack triggers wait for every defending player
// to declare blockers, then go on the stack before anyone gets priority.
export const finishBlockDeclarations = (state, ctx = {}) => {
  if (!state || normalizeStep(state.currentPhase) !== 'declareBlockers' ||
      !state.blocksDeclared || state.blockTriggersFired) return state;
  // EDHREC cluster 121 — a band is blocked as a group (CR 702.22g), before
  // the blocked/unblocked events read who is blocked.
  state = propagateBandBlocks(state);
  let next = { ...state, blockTriggersFired: true };
  const attackers = liveSeats(state).flatMap(side => (state[zoneKey(side, 'Battlefield')] || [])
    .filter(c => c.attacking && !c.phasedOut)
    .map(card => ({ card, side, defender: defenderOf(state, card, side) })));
  for (const { card, side, defender } of attackers) {
    if (!defender) continue;
    next = emitEvent(next, { type: card.blockedBy?.length ? 'becomesBlocked' : 'attackUnblocked', controller: side, subject: card, defender }, ctx).state;
  }
  // EDHREC cluster 125 — each blocker's own "whenever this creature blocks".
  for (const side of liveSeats(next)) for (const blocker of (next[zoneKey(side, 'Battlefield')] || []).filter(c => c.blocking && !c.phasedOut)) {
    next = emitEvent(next, { type: 'block', controller: side, subject: blocker, payload: { attackerId: blocker.blocking } }, ctx).state;
  }
  return beginStepPriority(orderSimultaneousTriggers(next,state.stack));
};
