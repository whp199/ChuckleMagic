// EDHREC cluster 268 — Time Wipe: "Return a creature you control to its
// owner's hand, then destroy all creatures." The creature is CHOSEN, not
// targeted: the human picks with the spell on the stack (a card choice), an
// engine seat keeps its most valuable creature — one with an entry ability
// first. With no creature, the wipe alone.
import { zoneKey, labelFor } from './seats';
import { registerResumer } from './resumers';
import { applyMutations } from './mutations';
import { toMutations, parseEffectAtoms } from './abilities';
import { computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';
import { spellManaValue } from './delayedMana';
import { bestBlinkTarget } from './blinkChoice';

export const TIME_WIPE_KEY = 'timeWipe';

const ownCreatures = (state, seat) => {
  const statics = computeStatics(state);
  return (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, statics)));
};

/** An engine seat's keeper: the creature whose entry repeats, else the costliest nontoken. */
export const timeWipeKeeper = (state, seat) => {
  const own = ownCreatures(state, seat);
  return bestBlinkTarget(own) || [...own].filter(c => !c.isToken).sort((a, b) => spellManaValue({ ...b, xValue: 0 }) - spellManaValue({ ...a, xValue: 0 }))[0] || own[0] || null;
};

export const timeWipeRequest = (state, item) => ({
  type: 'resolutionChoice', kind: 'cards', controller: item.controller, who: item.controller, audience: item.controller,
  sourceCardName: item.card.name, choiceLabel: 'creature to return', cards: ownCreatures(state, item.controller), min: 1, max: 1,
  prompt: 'Return a creature you control to its owner\'s hand, then destroy all creatures.',
  resumeKey: TIME_WIPE_KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId }
});

/** The return, then the wipe; the spell filed as it finishes. */
export const finishTimeWipe = (state, item, keeperId, ctx = {}) => {
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) };
  const keeper = keeperId ? ownCreatures(popped, item.controller).find(c => c.instanceId === keeperId) : null;
  const wipe = toMutations({ effects: parseEffectAtoms('Destroy all creatures.') }, { controller: item.controller, sourceCard: item.card, state: popped });
  const line = keeper ? `"${item.card.name}": ${labelFor(item.controller)} returns "${keeper.name}" to its owner's hand.` : `"${item.card.name}": ${labelFor(item.controller)} has no creature to return.`;
  const returned = keeper ? applyMutations({ ...popped, logHistory: [...popped.logHistory, line] }, [{ type: 'MOVE_CARD', cardId: keeper.instanceId, to: 'hand' }], item.controller, { ...ctx, resolvingCard: null })
    : { ...popped, logHistory: [...popped.logHistory, line] };
  return applyMutations(returned, wipe, item.controller, { ...ctx, resolvingCard: item.card });
};

registerResumer(TIME_WIPE_KEY, (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId);
    if (!item) return state;
    const id = answers.at(-1)?.answer?.[0] || null;
    if (!id || !ownCreatures(state, item.controller).some(c => c.instanceId === id)) return { ...state, pendingResolutionChoice: timeWipeRequest(state, item) };
    return finishTimeWipe(state, item, id, ctx);
  }
}));
