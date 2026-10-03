// EDHREC cluster 275 — the tempting offer of plain effects (Tempt with
// Bunnies, Tempt with Vengeance, Tempt with Glory): "<effect>. Each opponent
// may <the same effect>. For each opponent who does, <the effect again>."
// Tempt with Discovery's searches have their own rung (engine/temptingOffer.js).
//
// The caster's effect happens first. Each opponent, in turn order, then
// answers the offer: a human through a yes/no question, an engine seat by
// policy, accepting when it is not ahead of the caster on creatures and cards
// in hand (the offer gives both seats the same, and helps the one behind).
// Each acceptor gets the effect, and the caster gets it once more per
// acceptor, all as the spell finishes resolving.
import { askEachSeat, ask } from './requests';
import { registerResumer } from './resumers';
import { applyMutations } from './mutations';
import { toMutations } from './abilities';
import { computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';
import { opponentsOf, seatIsHuman, zoneKey, labelFor, isEliminated, findPermanent } from './seats';
import { orderSimultaneousTriggers } from './events';
import { orderNewControllerTriggers } from './triggerOrder';

export const TEMPTING_OFFER_KEY = 'temptingOfferEffects';

const creatureCount = (state, seat, statics) => (state[zoneKey(seat, 'Battlefield')] || [])
  .filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, statics))).length;
const standing = (state, seat, statics) => creatureCount(state, seat, statics) + (state[zoneKey(seat, 'Hand')] || []).length;

/** An engine seat's answer: accept when not ahead of the caster. */
export const acceptsTemptingOfferEffects = (state, seat, caster) => {
  const statics = computeStatics(state);
  return standing(state, seat, statics) <= standing(state, caster, statics);
};

// A targeted offer's copies are of the spell's target (Tempt with Reflections).
const mutationsFor = (atoms, seat, item, state) =>
  toMutations({ kind: 'spell', effects: atoms }, { controller: seat, sourceCard: item.card, state, ...(item.targetCardId ? { targetId: item.targetCardId } : {}) });

const alive = (state, item) => (state.stack || []).some(i => i.instanceId === item.instanceId);

const finishOffer = (state, data, acceptors, ctx) => {
  const { item, shape } = data;
  if (!alive(state, item)) return state;
  const caster = item.controller, name = item.card.name;
  const opponents = opponentsOf(state, caster).filter(s => !isEliminated(state, s));
  const takers = acceptors.filter(s => opponents.includes(s));
  const declined = opponents.filter(s => !takers.includes(s));
  const said = [takers.length ? `${takers.map(labelFor).join(', ')} accept${takers.length === 1 ? 's' : ''} the offer` : 'no opponent accepts the offer',
    declined.length && takers.length ? `${declined.map(labelFor).join(', ')} decline${declined.length === 1 ? 's' : ''}` : ''].filter(Boolean).join('; ');
  const mutations = [
    { type: 'LOG_MESSAGE', message: `[Spell] "${name}": ${said}.` },
    ...mutationsFor(shape.you, caster, item, state),
    ...takers.flatMap(seat => mutationsFor(shape.them, seat, item, state)),
    ...takers.flatMap(() => mutationsFor(shape.bonus, caster, item, state))
  ];
  const popped = { ...state, stack: state.stack.filter(i => i.instanceId !== item.instanceId) };
  const next = applyMutations(popped, mutations, caster, { ...ctx, resolvingCard: item.card });
  return orderNewControllerTriggers(orderSimultaneousTriggers(next, data.previousStack), data.previousStack);
};

const callbacks = (data, ctx) => ({
  decide: (state, seat) => {
    if (!alive(state, data.item)) return 1;
    if (!seatIsHuman(state, seat)) return acceptsTemptingOfferEffects(state, seat, data.item.controller) ? 0 : 1;
    return ask({ type: 'resolutionChoice', kind: 'options', labels: ['Accept the offer', 'Decline the offer'], min: 1, max: 1,
      who: seat, audience: seat, controller: data.item.controller, sourceCardName: data.item.card.name,
      choiceNote: `Tempting offer: you may ${data.shape.offerText}. ${labelFor(data.item.controller)} then does so again.`,
      resumeKey: TEMPTING_OFFER_KEY, remainingSeats: [], answers: [], payload: data });
  },
  settle: (state, answers) => finishOffer(state, data, answers.filter(a => a.answer === 0).map(a => a.seat), ctx)
});

registerResumer(TEMPTING_OFFER_KEY, (request, ctx) => callbacks(request.payload, ctx));

export const resolveTemptingOfferEffects = (state, item, shape, ctx = {}) => {
  // Its one target gone, the targeted offer does nothing (CR 608.2b).
  if (shape.target && !findPermanent(state, item.targetCardId)) {
    const popped = { ...state, stack: state.stack.filter(i => i.instanceId !== item.instanceId),
      logHistory: [...(state.logHistory || []), `[Fizzle] "${item.card.name}": its target is gone.`] };
    return { handled: true, state: applyMutations(popped, [], item.controller, { ...ctx, resolvingCard: item.card, fizzled: true }) };
  }
  const data = { item, shape, previousStack: state.stack };
  const seats = opponentsOf(state, item.controller).filter(s => !isEliminated(state, s));
  const result = askEachSeat(state, seats, { ...callbacks(data, ctx), resumeKey: TEMPTING_OFFER_KEY, controller: item.controller });
  return { handled: true, state: result.request ? { ...result.state, pendingResolutionChoice: result.request } : result.state };
};
