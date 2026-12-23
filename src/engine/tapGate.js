// EDHREC cluster 541 — Thousand Moons Smithy: "At the beginning of your first
// main phase, you may tap five untapped artifacts and/or creatures you
// control. If you do, transform Thousand Moons Smithy." A cost paid as the
// trigger resolves: its controller taps exactly that many of their own
// untapped permanents of those types — the source may be one of them, and a
// creature that came under their control this turn may be tapped, since this
// is no {T} cost of its own (CR 302.6) — or taps nothing and nothing happens.
// A human picks the permanents (exactly that many, or none); an engine seat
// pays whenever it can, tapping what it loses least by first.
import { soleTapGate, toMutations } from './abilities';
import { applyMutations } from './mutations';
import { registerResumer } from './resumers';
import { seatIsHuman, zoneKey, labelFor } from './seats';
import { computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';
import { getManaProduction } from '../services/rules';

const KEY = 'tapGate';
const sourceOf = item => item.card.originalCard || item.card;
const described = shape => `${shape.count} untapped ${shape.types.map(t => `${t}s`).join(' and/or ')}`;

/** The untapped permanents of the gate's types `seat` controls. */
export const tapGateCandidates = (state, seat, shape) => {
  const statics = computeStatics(state);
  return (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && !c.tapped &&
    shape.types.some(type => new RegExp(`\\b${type}\\b`, 'i').test(effectiveTypeLine(c, statics))));
};

// What an engine seat taps first: a creature that cannot attack this turn
// anyway, then an artifact that makes no mana, then its smallest creatures,
// then the source itself, and a mana artifact last.
const rank = (c, source, statics) => {
  const creature = /\bcreature\b/i.test(c.typeLine || '');
  if (creature && c.summoningSickness) return 0;
  if (c.instanceId === source.instanceId) return 300;
  if (!creature) return getManaProduction(c, { staticsMap: statics }) ? 400 : 100;
  return 200 + Math.max(0, Number(c.power) || 0);
};

const finish = (state, itemId, ids, ctx) => {
  const item = (state.stack || []).find(i => i.instanceId === itemId);
  if (!item) return state;
  const shape = soleTapGate(item.card.ability), seat = item.controller, source = sourceOf(item);
  const pool = tapGateCandidates(state, seat, shape);
  const chosen = [...new Set(ids || [])].map(id => pool.find(c => c.instanceId === id)).filter(Boolean);
  const paid = chosen.length === shape.count && (ids || []).length === shape.count;
  const popped = { ...state, stack: state.stack.filter(i => i !== item) };
  if (!paid) return { ...popped, logHistory: [...popped.logHistory, `[Pay-gate] "${source.name}": ${labelFor(seat)} taps nothing.`] };
  return applyMutations({ ...popped, logHistory: [...popped.logHistory, `[Pay-gate] "${source.name}": ${labelFor(seat)} taps ${chosen.map(c => `"${c.name}"`).join(', ')}.`] },
    [...chosen.map(c => ({ type: 'TAP_UNTAP_CARD', cardId: c.instanceId, tapped: true })),
      ...toMutations({ effects: shape.then }, { controller: seat, sourceCard: source, targetId: null, state: popped, subject: item.triggerContext?.subject || null })],
    seat, { ...ctx, resolvingCard: item.card });
};

registerResumer(KEY, (request, ctx) => ({ decide: () => null,
  settle: (state, answers) => finish(state, request.payload?.itemId, answers.at(-1)?.answer || [], ctx) }));

/** The rung. */
export const resolveTapGate = (state, item, ctx = {}) => {
  const shape = soleTapGate(item.card.ability), seat = item.controller, source = sourceOf(item);
  const pool = tapGateCandidates(state, seat, shape);
  if (pool.length < shape.count || !seatIsHuman(state, seat)) {
    const statics = computeStatics(state);
    const ids = pool.length < shape.count ? [] : [...pool].sort((a, b) => rank(a, source, statics) - rank(b, source, statics)).slice(0, shape.count).map(c => c.instanceId);
    return { handled: true, state: finish(state, item.instanceId, ids, ctx) };
  }
  return { handled: true, state: { ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'cards', controller: seat, who: seat, audience: seat,
    cards: pool, min: 0, max: shape.count, exactOrNone: true, sourceCardName: source.name, choiceLabel: `tap ${described(shape)}`,
    prompt: `"${source.name}": you may tap ${described(shape)} you control. Choose exactly ${shape.count}, or none to decline.`,
    resumeKey: KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId } } } };
};
