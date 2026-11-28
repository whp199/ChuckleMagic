// EDHREC cluster 549 — "Target opponent puts a creature card of their choice
// from their graveyard onto the battlefield under your control." (Visions of
// Dread; Tasha, Unholy Archmage's −2, "That creature gains ward {2}.")
//
// The OPPONENT chooses, as the effect resolves (CR 608.2d): a human is shown
// the creature cards in their own graveyard; an engine seat gives the one
// worth least on the permanent scale (sequencedTargets.js permanentValue).
// With none, nothing happens. The card enters under the effect's controller's
// control and its owner stays its owner (CR 108.3). The ward has no duration:
// the creature has it for as long as it stays on the battlefield (`gainedWard`,
// read by statics.js, scrubbed as it leaves).
//
// The parked request lives in state (resumeKey 'graveyardGift').
import { applyMutations } from './mutations';
import { seatIsHuman, zoneKey, labelFor, liveSeats } from './seats';
import { registerResumer } from './resumers';
import { permanentValue } from './sequencedTargets';

const creatureCardsOf = (state, seat) => (state[zoneKey(seat, 'Graveyard')] || []).filter(c => /\bcreature\b/i.test(c.typeLine || ''));
const nameOf = item => item.card.originalCard?.name || item.card.name;
const popped = (state, item) => ({ ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) });

/** An engine seat's gift: its creature card worth the least, the lowest mana value among equals. */
export const graveyardGiftPolicy = cards => [...cards].sort((a, b) => permanentValue(a) - permanentValue(b) || (Number(a.cmc) || 0) - (Number(b.cmc) || 0))[0]?.instanceId || null;

const finish = (state, item, target, shape, chosenId, ctx) => {
  const chosen = creatureCardsOf(state, target).find(c => c.instanceId === chosenId) || null;
  const next = popped(state, item);
  if (!chosen) return applyMutations(next, [{ type: 'LOG_MESSAGE', message: `${labelFor(target)} has no creature card in their graveyard ("${nameOf(item)}").` }], item.controller, { ...ctx, resolvingCard: item.card });
  const moved = applyMutations({ ...next, logHistory: [...next.logHistory, `${labelFor(target)} chooses "${chosen.name}" from their graveyard; it enters under ${labelFor(item.controller)}'s control ("${nameOf(item)}").`] },
    [{ type: 'MOVE_CARD', cardId: chosen.instanceId, to: 'battlefield', controller: item.controller }], item.controller, { ...ctx, resolvingCard: item.card });
  if (!shape.ward) return moved;
  const key = zoneKey(item.controller, 'Battlefield');
  if (!(moved[key] || []).some(c => c.instanceId === chosen.instanceId)) return moved;
  return { ...moved, [key]: moved[key].map(c => c.instanceId === chosen.instanceId ? { ...c, gainedWard: shape.ward } : c),
    logHistory: [...moved.logHistory, `"${chosen.name}" gains ward {${shape.ward}}.`] };
};

registerResumer('graveyardGift', (req, ctx) => ({ decide: () => null, settle: (state, answers) => {
  const { item, target, shape } = req.payload, answer = answers.at(-1)?.answer, cards = creatureCardsOf(state, target);
  const id = Array.isArray(answer) && cards.some(c => c.instanceId === answer[0]) ? answer[0] : graveyardGiftPolicy(cards);
  return finish(state, item, target, shape, id, ctx);
} }));

/** Resolve `item`, whose one atom is `shape`, aimed at the opponent `target`. */
export const resolveGraveyardGift = (state, item, shape, target, ctx = {}) => {
  if (!liveSeats(state).includes(target) || target === item.controller)
    return applyMutations(popped(state, item), [{ type: 'LOG_MESSAGE', message: `[Fizzle] "${nameOf(item)}": its target opponent is gone.` }], item.controller, ctx);
  const cards = creatureCardsOf(state, target);
  if (!seatIsHuman(state, target) || cards.length < 2) return finish(state, item, target, shape, graveyardGiftPolicy(cards), ctx);
  return { ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'cards', cards, min: 1, max: 1, who: target, audience: target, controller: item.controller,
    sourceCardName: nameOf(item), resumeKey: 'graveyardGift', answers: [], remainingSeats: [], choiceLabel: `put onto the battlefield under ${labelFor(item.controller)}'s control`,
    prompt: `Choose a creature card in your graveyard; it enters the battlefield under ${labelFor(item.controller)}'s control`,
    payload: { item, target, shape } } };
};
