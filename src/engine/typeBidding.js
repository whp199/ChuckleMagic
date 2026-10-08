// EDHREC cluster 431 — Patriarch's Bidding: "Each player chooses a creature
// type. Each player returns all creature cards of a type chosen this way from
// their graveyard to the battlefield." Every player chooses in turn order — a
// human from the creature type list, an engine seat the type most common
// among the creature cards in its own graveyard — and then every creature
// card of any chosen type returns from every graveyard together.
import { askEachSeat, ask } from './requests';
import { registerResumer } from './resumers';
import { applyMutations } from './mutations';
import { liveSeats, seatIsHuman, zoneKey, isEliminated, labelFor } from './seats';
import { CREATURE_TYPES, creatureTypeNames, creatureCardHasType } from './creatureTypeEffects';

const KEY = 'typeBidding';
const sourceName = item => item.card.originalCard?.name || item.card.name;
const graveyardCreatures = (state, seat) => (state[zoneKey(seat, 'Graveyard')] || []).filter(c => /\bcreature\b/i.test(c.typeLine || ''));

/** An engine seat's type: the commonest among its graveyard's creature cards. */
const policyType = (state, seat) => {
  const counts = new Map();
  for (const card of graveyardCreatures(state, seat)) for (const type of creatureTypeNames(card)) counts.set(type, (counts.get(type) || 0) + 1);
  return [...CREATURE_TYPES].sort((a, b) => (counts.get(b) || 0) - (counts.get(a) || 0) || a.localeCompare(b))[0];
};

const callbacks = (item, ctx) => ({
  decide: (state, seat) => {
    if (!(state.stack || []).some(i => i.instanceId === item.instanceId)) return null;
    if (!seatIsHuman(state, seat)) return CREATURE_TYPES.indexOf(policyType(state, seat));
    return ask({ type: 'chooseOne', who: seat, audience: seat, controller: item.controller, sourceCardName: sourceName(item), min: 1, max: 1,
      choiceKind: 'creatureType', labels: CREATURE_TYPES, resumeKey: KEY, remainingSeats: [], answers: [], payload: { item } });
  },
  settle: (state, answers) => {
    if (!(state.stack || []).some(i => i.instanceId === item.instanceId)) return state;
    const chosen = answers.filter(a => !isEliminated(state, a.seat)).map(a => ({ seat: a.seat, type: CREATURE_TYPES[Number(a.answer)] })).filter(a => a.type);
    const types = [...new Set(chosen.map(a => a.type))];
    const returning = liveSeats(state).flatMap(seat => graveyardCreatures(state, seat).filter(c => types.length && creatureCardHasType(c, types)).map(c => ({ seat, card: c })));
    const popped = { ...state, stack: state.stack.filter(i => i.instanceId !== item.instanceId),
      logHistory: [...(state.logHistory || []), ...chosen.map(a => `[Choice] ${labelFor(a.seat)} chooses ${a.type} for "${sourceName(item)}".`)] };
    return applyMutations(popped, returning.map(({ seat, card }) => ({ type: 'MOVE_CARD', cardId: card.instanceId, to: 'battlefield', controller: seat })),
      item.controller, { ...ctx, resolvingCard: item.card });
  }
});

registerResumer(KEY, (request, ctx) => callbacks(request.payload.item, ctx));

/** The rung: every seat's type, then the returns together. */
export const resolveTypeBidding = (state, item, ctx = {}) => {
  const walk = askEachSeat(state, liveSeats(state), { ...callbacks(item, ctx), resumeKey: KEY, controller: item.controller });
  return walk.request ? { handled: true, requests: [walk.request] } : { handled: true, state: walk.state };
};
