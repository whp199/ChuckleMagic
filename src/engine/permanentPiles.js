// EDHREC cluster 543 — Liliana of the Veil's −6: "Separate all permanents
// target player controls into two piles. That player sacrifices all
// permanents in the pile of their choice."
//
// The ability's controller separates as it resolves (CR 700.3: every
// permanent that player controls goes in one pile or the other, and a pile
// may be empty), then the target player chooses a pile and sacrifices
// everything in it at once. A human separator picks the first pile from the
// permanents shown and a human target is offered the two piles by name; an
// engine seat separates as evenly as the permanents allow — whichever pile
// goes, half goes — and an engine target gives up the pile worth less.
// Phased-out permanents are in neither pile, and one that can't be
// sacrificed stays where it is (the SACRIFICE_ALL applier).
//
// The parked request lives in state (`pendingResolutionChoice`,
// resumeKey 'permanentPiles'): the piles are ids, re-read as it resumes.
import { applyMutations } from './mutations';
import { seatIsHuman, zoneKey, labelFor, liveSeats } from './seats';
import { registerResumer } from './resumers';

export { PERMANENT_PILES_RE, permanentPilesShape } from './permanentPilesShape';

const worth = card => 1 + (Number(card.cmc) || 0) + (/\bland\b/i.test(card.typeLine || '') ? 2 : 0);
const value = cards => cards.reduce((n, c) => n + worth(c), 0);
const permanentsOf = (state, seat) => (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut);

/** An engine seat's separation: the first pile's ids, the two as even in worth as the permanents allow. */
export const pilesSplitPolicy = cards => {
  const piles = [[], []];
  for (const card of [...cards].sort((a, b) => worth(b) - worth(a))) piles[value(piles[0]) <= value(piles[1]) ? 0 : 1].push(card);
  return piles[0].map(c => c.instanceId);
};

const park = (state, item, target, stage, who, props, payload = {}) => ({ ...state, pendingResolutionChoice: {
  type: 'resolutionChoice', sourceCardName: item.card.originalCard?.name || item.card.name, who, audience: who, controller: item.controller,
  resumeKey: 'permanentPiles', answers: [], remainingSeats: [], ...props, payload: { item, target, stage, ...payload } } });

const popped = (state, item) => ({ ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) });

const finish = (state, item, target, pileIds, ctx) => {
  const live = new Set(permanentsOf(state, target).map(c => c.instanceId)), cardIds = pileIds.filter(id => live.has(id));
  return applyMutations(popped(state, item), cardIds.length ? [{ type: 'SACRIFICE_ALL', filter: { side: target, cardIds } }]
    : [{ type: 'LOG_MESSAGE', message: `${labelFor(target)} chooses the empty pile and sacrifices nothing.` }], item.controller, { ...ctx, resolvingCard: item.card });
};

const choosePile = (state, item, target, pile1Ids, ctx) => {
  const all = permanentsOf(state, target), first = new Set(pile1Ids);
  const piles = [all.filter(c => first.has(c.instanceId)), all.filter(c => !first.has(c.instanceId))];
  const next = { ...state, logHistory: [...state.logHistory, ...piles.map((pile, i) => `[Pile ${i + 1}] ${pile.map(c => c.name).join(', ') || '(empty)'}`)] };
  if (!seatIsHuman(next, target)) return finish(next, item, target, piles[value(piles[0]) <= value(piles[1]) ? 0 : 1].map(c => c.instanceId), ctx);
  return park(next, item, target, 'choosePile', target, { kind: 'options', choiceLabel: 'pile to sacrifice',
    labels: piles.map((pile, i) => `Sacrifice pile ${i + 1} (${pile.length}): ${pile.map(c => c.name).join(', ') || 'Empty pile'}`) },
  { pileIds: piles.map(pile => pile.map(c => c.instanceId)) });
};

registerResumer('permanentPiles', (req, ctx) => ({ decide: () => null, settle: (state, answers) => {
  const { item, target, stage, pileIds } = req.payload, answer = answers.at(-1)?.answer;
  if (stage === 'split') {
    const live = new Set(permanentsOf(state, target).map(c => c.instanceId));
    return choosePile(state, item, target, Array.isArray(answer) ? answer.filter(id => live.has(id)) : pilesSplitPolicy(permanentsOf(state, target)), ctx);
  }
  return finish(state, item, target, pileIds[answer === 1 ? 1 : 0] || [], ctx);
} }));

/** Resolve the ability `item` aimed at the seat `target`. */
export const resolvePermanentPiles = (state, item, target, ctx = {}) => {
  if (!liveSeats(state).includes(target))
    return applyMutations(popped(state, item), [{ type: 'LOG_MESSAGE', message: `[Fizzle] "${item.card.originalCard?.name || item.card.name}": its target player is gone.` }], item.controller, ctx);
  const cards = permanentsOf(state, target);
  const next = { ...state, logHistory: [...state.logHistory, `${labelFor(item.controller)} separates ${labelFor(target)}'s permanents into two piles.`] };
  if (!seatIsHuman(next, item.controller) || !cards.length) return choosePile(next, item, target, pilesSplitPolicy(cards), ctx);
  return park(next, item, target, 'split', item.controller, { kind: 'cards', cards, min: 0, max: cards.length,
    prompt: `Choose ${labelFor(target)}'s permanents for pile 1; the rest form pile 2`, choiceLabel: 'pile 1' });
};
