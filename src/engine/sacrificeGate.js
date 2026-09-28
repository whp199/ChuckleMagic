// EDHREC cluster 140 — the resolution-time sacrifice gate: "(You may)
// sacrifice another creature. (If you do,) <effect>", the effect sized by
// "that creature's power" (Disciple of Bolas, Disciple of Freyalise, Ruthless
// Technomancer). The creature is chosen as the ability resolves; its record
// is taken as it last existed, just before it moves (engine/lastKnown.js),
// and the effect reads it exactly as a sacrifice COST's record is read.
//
// "If you do, draw a card" (Sephiroth) is the same gate with a payoff that
// does not read the creature. The human is asked (min 0 for the "may", 1
// otherwise); an engine seat answers by policy (sacrificeGatePick).
import { applyMutations } from './mutations';
import { registerResumer } from './resumers';
import { toMutations } from './abilities';
import { lastKnownRecord } from './lastKnown';
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { seatIsHuman, zoneKey, labelFor } from './seats';
import { sacrificePreference, drawsPastLibrary, sizedStat, sacrificedSize, WORTH } from './sacrificePreference';

export const sacrificeGateOf = ability => ability?.effects?.length === 1 && ability.effects[0].kind === 'sacrificeGate' ? ability.effects[0] : null;

// EDHREC cluster 175 — the gate names its type ("a Food", The Goose Mother);
// "another creature" keeps its source out, any other filter may name it.
const candidatesFor = (state, seat, sourceId, gate = null) => {
  const statics = computeStatics(state);
  const word = String(gate?.filter || 'creature').toLowerCase(), another = gate ? gate.another !== false : true;
  return (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && (!another || c.instanceId !== sourceId) &&
    new RegExp(`\\b${word}\\b`, 'i').test(effectiveTypeLine(c, statics)));
};
const gateNoun = gate => (gate?.another === false ? `a ${gate.filter === 'food' ? 'Food' : gate.filter}` : 'another creature');

const powerOf = (state, c) => Math.max(0, Number(effectiveStats(state, c).power) || 0);

/**
 * The engine seat's pick. An effect sized by the creature (the Disciples'
 * power) takes the smallest creature worth giving up (engine/
 * sacrificePreference.js), and a "may" only for one of size WORTH or more;
 * any other payoff ("If you do, draw a card", Sephiroth) gives up the least
 * valuable — a token weighed one power smaller — and a "may" only for one
 * that weighs 1 or less (a 1/1, a 2/2 token).
 */
export const sacrificeGatePick = (state, seat, gate, sourceId) => {
  const cands = candidatesFor(state, seat, sourceId, gate);
  const prefer = sacrificePreference(gate.then, state, seat);
  if (prefer) {
    const best = [...cands].sort(prefer)[0];
    // Never the commander, and never a draw the library cannot pay; a
    // mandatory gate takes the comparator's answer, which ranks what the
    // library can pay first.
    if (!best || (gate.optional && (best.isCommander || drawsPastLibrary(gate.then, state, seat, best) ||
      (sizedStat(gate.then) && sacrificedSize(gate.then, state, best) < WORTH)))) return null;
    return best;
  }
  const weight = c => powerOf(state, c) - (c.isToken ? 1 : 0);
  const cheapest = [...cands].sort((a, b) => Number(!!a.isCommander) - Number(!!b.isCommander) ||
    weight(a) - weight(b) || Number(!a.isToken) - Number(!b.isToken))[0];
  if (!cheapest || (gate.optional && (cheapest.isCommander || weight(cheapest) > 1))) return null;
  return cheapest;
};

// The pick applied: the record first (as it last existed), the sacrifice,
// then the effect reading it — one batch, the source still named.
const finish = (state, item, gate, pickId, ctx) => {
  const seat = item.controller;
  const source = item.card.originalCard || item.card;
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) };
  const pick = pickId ? candidatesFor(state, seat, source.instanceId, gate).find(c => c.instanceId === pickId) : null;
  if (!pick) {
    return applyMutations({ ...popped, logHistory: [...popped.logHistory,
      `[Trigger] "${source.name}": ${labelFor(seat)} ${gate.optional ? 'sacrifices nothing' : 'has no other creature to sacrifice'}.`] },
    [], seat, { ...ctx, resolvingCard: item.card });
  }
  const record = lastKnownRecord(state, pick, seat);
  const then = toMutations({ effects: gate.then }, { controller: seat, sourceCard: source, state, costPaid: { sacrificed: [record] } });
  const stat = sizedStat(gate.then);
  return applyMutations({ ...popped, logHistory: [...popped.logHistory,
    `[Trigger] "${source.name}": ${labelFor(seat)} sacrifices "${pick.name}"${stat ? ` (${stat} ${record[stat]})` : ''}.`] },
  [{ type: 'MOVE_CARD', cardId: pick.instanceId, to: 'graveyard', controller: seat, sacrifice: true }, ...then],
  seat, { ...ctx, resolvingCard: item.card });
};

registerResumer('sacrificeGate', (request, ctx) => ({ decide: () => null,
  settle: (state, answers) => {
    const ids = answers.at(-1)?.answer, data = request.payload;
    const declined = data.gate?.optional && Array.isArray(ids) && ids.length === 0;
    if (!declined && (!Array.isArray(ids) || ids.length !== 1 || !(data.candidateIds || []).includes(ids[0]))) return { ...state, pendingResolutionChoice: request };
    // A pick that has left meanwhile is asked again from what remains.
    const source = data.item?.card?.originalCard || data.item?.card;
    const remaining = candidatesFor(state, data.item.controller, source?.instanceId, data.gate);
    if (!declined && !remaining.some(c => c.instanceId === ids[0]) && remaining.length)
      return { ...state, pendingResolutionChoice: { ...request, cards: remaining, answers: [], payload: { ...data, candidateIds: remaining.map(c => c.instanceId) } } };
    return finish(state, data.item, data.gate, declined ? null : ids[0], ctx);
  } }));

export const resolveSacrificeGate = (state, item, gate, ctx = {}) => {
  const seat = item.controller;
  const source = item.card.originalCard || item.card;
  const cands = candidatesFor(state, seat, source.instanceId, gate);
  if (!cands.length || !seatIsHuman(state, seat)) {
    const pick = cands.length ? sacrificeGatePick(state, seat, gate, source.instanceId) : null;
    return { handled: true, state: finish(state, item, gate, pick?.instanceId || null, ctx) };
  }
  return { handled: true, state: { ...state, pendingResolutionChoice: {
    type: 'resolutionChoice', kind: 'cards', cards: cands, min: gate.optional ? 0 : 1, max: 1,
    controller: seat, who: seat, audience: seat, sourceCardName: source.name,
    choiceLabel: gate.optional ? `you may sacrifice ${gateNoun(gate)}` : `sacrifice ${gateNoun(gate)}`,
    prompt: `"${source.name}": ${gate.optional ? 'you may sacrifice' : 'sacrifice'} ${gateNoun(gate)}.${sizedStat(gate.then) ? ` X is its ${sizedStat(gate.then)}.` : ''}`,
    resumeKey: 'sacrificeGate', remainingSeats: [], answers: [],
    payload: { item, gate, candidateIds: cands.map(c => c.instanceId) } } } };
};
