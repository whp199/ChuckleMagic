// EDHREC cluster 341 — any number, then that many cards: "discard any number
// of cards, then draw that many cards plus one" (Brass's Tunnel-Grinder,
// Celes, Rune Knight), "Discard up to two cards, then draw that many cards"
// (Cathartic Pyre), "you may discard any number of cards. If you do, draw
// that many cards and add that much {R}" (Neheb, Dreadhorde Champion), "you
// may sacrifice any number of other creatures. If you do, draw that many
// cards" (Sephiroth, One-Winged Angel) and "sacrifice any number of other
// permanents, then draw that many cards" (God-Eternal Bontu). A human picks
// the cards or permanents; an engine seat picks by policy. Then the draw,
// and Neheb's red mana, which lasts until end of turn.
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { applyMutations } from './mutations';
import { registerResumer } from './resumers';
import { windowExpiry } from './phases';
import { seatIsHuman, zoneKey, labelFor } from './seats';

const isLand = (c, statics) => /\bland\b/i.test(effectiveTypeLine(c, statics));
const candidatesFor = (state, item, shape) => {
  const seat = item.controller, source = item.card.originalCard || item.card;
  if (shape.action === 'discard') return state[zoneKey(seat, 'Hand')] || [];
  const statics = computeStatics(state);
  return (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && (!shape.another || c.instanceId !== source.instanceId) &&
    (shape.filter === 'permanent' || /\bcreature\b/i.test(effectiveTypeLine(c, statics))));
};
const maxFor = (shape, cands) => Math.min(Number.isFinite(shape.max) ? shape.max : cands.length, cands.length);

// An engine seat's picks: the lands its hand holds past what five lands on
// the battlefield need; its creature tokens of power 1 or less; for
// "permanents", its noncreature tokens and lands past a seventh too. Never
// its commander, and never a draw its library cannot cover.
const policyPicks = (state, item, shape, cands) => {
  const seat = item.controller, statics = computeStatics(state), field = state[zoneKey(seat, 'Battlefield')] || [];
  const fieldLands = field.filter(c => isLand(c, statics)).length;
  let picks;
  if (shape.action === 'discard') {
    const lands = cands.filter(c => /\bland\b/i.test(c.typeLine || ''));
    picks = lands.slice(Math.max(0, 5 - fieldLands));
  } else {
    const cheapToken = c => c.isToken && !c.isCommander && (!/\bcreature\b/i.test(effectiveTypeLine(c, statics)) ? shape.filter === 'permanent' : (Number(effectiveStats(state, c).power) || 0) <= 1);
    const spareLands = shape.filter === 'permanent' ? cands.filter(c => isLand(c, statics) && !c.isToken).slice(7) : [];
    picks = [...cands.filter(cheapToken), ...spareLands];
  }
  const library = (state[zoneKey(seat, 'Library')] || []).length;
  return picks.slice(0, Math.max(0, Math.min(maxFor(shape, cands), library - 1 - (shape.plus || 0))));
};

const finish = (state, itemId, ids, shape, ctx) => {
  const item = (state.stack || []).find(i => i.instanceId === itemId);
  if (!item) return state;
  const seat = item.controller, source = item.card.originalCard || item.card;
  const cands = candidatesFor(state, item, shape), chosen = cands.filter(c => ids.includes(c.instanceId)).slice(0, maxFor(shape, cands));
  const n = chosen.length, draws = shape.optional && !n ? 0 : n + (shape.plus || 0);
  const muts = [
    ...(n && shape.action === 'discard' ? [{ type: 'DISCARD', controller: seat, amount: n, cardIds: chosen.map(c => c.instanceId) }] : []),
    ...(shape.action === 'sacrifice' ? chosen.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', controller: seat, sacrifice: true })) : []),
    ...(draws ? [{ type: 'DRAW_CARDS', controller: seat, amount: draws }] : []),
    ...(n && shape.manaColor ? [{ type: 'ADD_MANA', controller: seat, mana: { [shape.manaColor]: n }, ...(shape.retain ? { retainThroughTurn: windowExpiry(state, seat, 'endOfTurn') } : {}) }] : [])
  ];
  const verb = shape.action === 'discard' ? 'discards' : 'sacrifices';
  const popped = { ...state, stack: state.stack.filter(i => i.instanceId !== itemId) };
  // A spell is filed as it resolves; a trigger or ability item has nothing to file.
  const resolvingCard = item.card.isTrigger || item.card.isAbility ? null : item.card;
  return applyMutations({ ...popped, logHistory: [...popped.logHistory,
    `"${source.name}": ${labelFor(seat)} ${verb} ${n === 1 ? (shape.action === 'discard' ? 'a card' : `"${chosen[0].name}"`) : `${n} ${shape.action === 'discard' ? 'cards' : 'permanents'}`}${draws ? ` and draws ${draws === 1 ? 'a card' : `${draws} cards`}` : ''}.`] },
  muts, seat, { ...ctx, resolvingCard });
};

registerResumer('numberThenDraw', (request, ctx) => ({ decide: () => null,
  settle: (state, answers) => {
    const ids = answers.at(-1)?.answer;
    if (!Array.isArray(ids) || ids.some(id => !(request.payload.candidateIds || []).includes(id))) return { ...state, pendingResolutionChoice: request };
    return finish(state, request.payload.itemId, ids, request.payload.shape, ctx);
  } }));

// `shape` is the atom: the trigger's, the spell's, or the chosen mode's (Cathartic Pyre).
export const resolveNumberThenDraw = (state, item, shape, ctx = {}) => {
  const seat = item.controller, source = item.card.originalCard || item.card;
  const cands = candidatesFor(state, item, shape);
  if (!seatIsHuman(state, seat) || !cands.length)
    return { handled: true, state: finish(state, item.instanceId, seatIsHuman(state, seat) ? [] : policyPicks(state, item, shape, cands).map(c => c.instanceId), shape, ctx) };
  const noun = shape.action === 'discard' ? 'cards' : shape.filter === 'permanent' ? 'other permanents' : 'other creatures';
  const max = maxFor(shape, cands);
  return { handled: true, state: { ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'cards', cards: cands, min: 0, max,
    controller: seat, who: seat, audience: seat, sourceCardName: source.name,
    choiceLabel: `${shape.action === 'discard' ? 'Discard' : 'Sacrifice'} ${Number.isFinite(shape.max) ? `up to ${max}` : 'any number of'} ${noun}`,
    prompt: `"${source.name}": ${shape.optional ? 'you may ' : ''}${shape.action} ${Number.isFinite(shape.max) ? `up to ${max}` : 'any number of'} ${noun}, then draw that many${shape.plus ? ' plus one' : ''}.`,
    resumeKey: 'numberThenDraw', remainingSeats: [], answers: [],
    payload: { itemId: item.instanceId, shape, candidateIds: cands.map(c => c.instanceId) } } } };
};
