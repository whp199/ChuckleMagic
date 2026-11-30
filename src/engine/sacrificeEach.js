// EDHREC cluster 555 — Tomb of Annihilation's Oubliette: "Discard a card and
// sacrifice a creature, an artifact, and a land." Its controller's own: one
// permanent for each type, chosen first and sacrificed together, then the
// discard (the DISCARD applier asks a human which card, or picks for an
// engine seat). A different permanent is chosen for each type — the reading
// that is legal however a permanent of two of the types (an artifact
// creature) is read; a type nothing left can answer is skipped (CR 101.3).
// A human is asked each type among two or more candidates; an engine seat
// gives its cheapest permanents, the type with the fewest candidates first,
// so every type it can answer is answered.
import { applyMutations } from './mutations';
import { computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';
import { zoneKey, seatIsHuman, labelFor, liveSeats } from './seats';
import { registerResumer } from './resumers';
import { permanentValue } from './sequencedTargets';

export const SACRIFICE_EACH_KEY = 'sacrificeEach';

/** The atom, when it is the ability's one effect. */
export const sacrificeEachShape = ability => ability?.effects?.length === 1 && ability.effects[0].kind === 'discardSacrificeEach' ? ability.effects[0] : null;

const candidates = (state, seat, type, taken) => {
  const statics = computeStatics(state);
  return (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && !taken.includes(c.instanceId) &&
    new RegExp(`\\b${type}\\b`, 'i').test(effectiveTypeLine(c, statics)));
};

/** An engine seat's picks: the most constrained type first, its cheapest permanent. */
export const sacrificeEachPolicy = (state, seat, types) => {
  const statics = computeStatics(state), picks = {};
  const order = [...types].sort((a, b) => candidates(state, seat, a, []).length - candidates(state, seat, b, []).length);
  for (const type of order) {
    const pool = candidates(state, seat, type, Object.values(picks));
    if (pool.length) picks[type] = [...pool].sort((a, b) => permanentValue(a, statics) - permanentValue(b, statics))[0].instanceId;
  }
  return picks;
};

const finish = (state, item, atom, picks, ctx) => {
  const seat = item.controller, field = state[zoneKey(seat, 'Battlefield')] || [];
  const victims = atom.types.map(t => field.find(c => c.instanceId === picks[t])).filter(Boolean);
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId),
    logHistory: [...state.logHistory, `[Trigger] "${item.card.originalCard?.name || item.card.name}": ${labelFor(seat)} sacrifices ${victims.map(c => `"${c.name}"`).join(', ') || 'nothing'} and discards ${atom.discard === 1 ? 'a card' : `${atom.discard} cards`}.`] };
  return applyMutations(popped, [...victims.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', sacrifice: true, controller: seat })),
    { type: 'DISCARD', controller: seat, amount: atom.discard }], seat, { ...ctx, resolvingCard: item.card });
};

const advance = (state, item, atom, picks, ctx) => {
  const seat = item.controller;
  if (!liveSeats(state).includes(seat)) return finish(state, item, atom, {}, ctx);
  if (!seatIsHuman(state, seat)) return finish(state, item, atom, sacrificeEachPolicy(state, seat, atom.types), ctx);
  const next = { ...picks };
  for (const type of atom.types) {
    if (type in next) continue;
    const pool = candidates(state, seat, type, Object.values(next).filter(Boolean));
    if (pool.length > 1) return { ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'cards', controller: seat, who: seat, audience: seat,
      sourceCardName: item.card.originalCard?.name || item.card.name, cards: pool, min: 1, max: 1, choiceLabel: 'Sacrifice', resumeKey: SACRIFICE_EACH_KEY,
      remainingSeats: [], answers: [], prompt: `Choose a ${type} to sacrifice.`, payload: { itemId: item.instanceId, type, picks: next, candidateIds: pool.map(c => c.instanceId) } } };
    next[type] = pool[0]?.instanceId || null;
  }
  return finish(state, item, atom, next, ctx);
};

/** Resolve the atom of the item on the stack. */
export const resolveSacrificeEach = (state, item, atom, ctx = {}) => ({ handled: true, state: advance(state, item, atom, {}, ctx) });

registerResumer(SACRIFICE_EACH_KEY, (request, ctx) => ({ decide: () => null, settle: (state, answers) => {
  const data = request.payload, ids = answers.at(-1)?.answer;
  const item = (state.stack || []).find(i => i.instanceId === data.itemId), atom = item && sacrificeEachShape(item.card?.ability);
  if (!item || !atom) return { ...state, pendingResolutionChoice: null };
  const chosen = Array.isArray(ids) && ids.length === 1 && data.candidateIds.includes(ids[0]) ? ids[0] : null;
  const live = chosen && candidates(state, item.controller, data.type, Object.values(data.picks).filter(Boolean)).some(c => c.instanceId === chosen);
  if (!live) return advance({ ...state, pendingResolutionChoice: null }, item, atom, data.picks, ctx);
  return advance({ ...state, pendingResolutionChoice: null }, item, atom, { ...data.picks, [data.type]: chosen }, ctx);
} }));
