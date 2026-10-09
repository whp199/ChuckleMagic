// EDHREC cluster 457 — Command Bridge: "When this land enters, sacrifice it
// unless you tap an untapped permanent you control." The ransom of cluster
// 389 (a discard) paid by tapping: a human picks the untapped permanent to
// tap, or none and the source is sacrificed; an engine seat taps its least
// valuable untapped permanent while it has one.
import { applyMutations } from './mutations';
import { registerResumer } from './resumers';
import { seatIsHuman, zoneKey, labelFor } from './seats';

const KEY = 'tapOrSacrifice';
const sourceOf = item => item.card.originalCard || item.card;
const liveSource = (state, item) => {
  const source = sourceOf(item);
  return (state[zoneKey(item.controller, 'Battlefield')] || []).find(c => c.instanceId === source.instanceId &&
    (source.enteredAt == null || (c.enteredAt ?? null) === (source.enteredAt ?? null))) || null;
};
const untapped = (state, seat) => (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && !c.tapped);
// The cheapest to tap: a noncreature nonland permanent, then a land, then a creature; the lowest mana value first.
const rank = c => (/\bcreature\b/i.test(c.typeLine || '') ? 2 : /\bland\b/i.test(c.typeLine || '') ? 1 : 0) * 100 + (Number(c.cmc) || 0);

const finish = (state, item, tapId, ctx) => {
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) };
  const source = liveSource(popped, item), seat = item.controller, name = sourceOf(item).name;
  if (!source) return { ...popped, logHistory: [...popped.logHistory, `"${name}" is no longer on the battlefield — nothing to tap, nothing to sacrifice.`] };
  const tapped = tapId ? untapped(popped, seat).find(c => c.instanceId === tapId) : null;
  if (tapped) return applyMutations({ ...popped, logHistory: [...popped.logHistory, `"${name}": ${labelFor(seat)} taps "${tapped.name}" to keep it.`] },
    [{ type: 'TAP_UNTAP_CARD', cardId: tapped.instanceId, tapped: true }], seat, { ...ctx, resolvingCard: item.card });
  return applyMutations({ ...popped, logHistory: [...popped.logHistory, `"${name}": ${labelFor(seat)} taps nothing — it is sacrificed.`] },
    [{ type: 'MOVE_CARD', cardId: source.instanceId, to: 'graveyard', controller: seat, sacrifice: true }], seat, { ...ctx, resolvingCard: item.card });
};

registerResumer(KEY, (request, ctx) => ({ decide: () => null,
  settle: (state, answers) => {
    const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId);
    if (!item) return state;
    const ids = answers.at(-1)?.answer;
    return finish(state, item, Array.isArray(ids) ? ids[0] : null, ctx);
  } }));

/** The rung. */
export const resolveTapOrSacrifice = (state, item, ctx = {}) => {
  const choices = untapped(state, item.controller);
  if (!liveSource(state, item) || !choices.length || !seatIsHuman(state, item.controller))
    return finish(state, item, [...choices].sort((a, b) => rank(a) - rank(b))[0]?.instanceId || null, ctx);
  return { ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'cards', cards: choices, min: 0, max: 1,
    controller: item.controller, who: item.controller, audience: item.controller, sourceCardName: sourceOf(item).name,
    choiceLabel: 'tap a permanent to keep it',
    prompt: `"${sourceOf(item).name}": tap an untapped permanent you control, or choose none and sacrifice it.`,
    resumeKey: KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId } } };
};
