// EDHREC cluster 150 — puts from hand of several cards, or by several players
// (the shape is handPuts.js `handPutWalkShape`):
//   "put any number of creature cards from your hand onto the battlefield"
//     (Ghalta; Wrenn and Seven's lands, tapped)
//   "put up to seven permanent cards from your hand" (Ugin's −10, after its
//     gain and draw)
//   "each opponent may put any number of artifact, creature, enchantment,
//     and/or land cards from their hand" (Tempting Wurm)
//   "each other player may put a creature card from their hand" (Hunted Wumpus)
//
// Each putter chooses in APNAP order, and the chosen cards enter together
// once everyone has chosen (one put, CR 101.4). A human is asked which of
// their cards; an engine seat puts by policy — the costliest first, as many
// as the put allows, which for a put an opponent's drawback gives away is
// every card it may (a free permanent is a free permanent).
import { applyMutations } from './mutations';
import { seatIsHuman, labelFor, opponentsOf, isEliminated, apnapSort } from './seats';
import { registerResumer } from './resumers';
import { putCandidates, aiPutPicks, putRidersOf } from './handPuts';
import { toMutations } from './abilities';
import { reboundsOnResolution } from './rebound';

export const HAND_PUT_KEY = 'handPutWalk';

const sourceOf = item => item.card?.originalCard || item.card;

/** Who puts: the controller, every opponent, or every other player — APNAP. */
export const handPutSeats = (state, controller, put) => {
  const live = seat => !isEliminated(state, seat);
  if (put.putter === 'eachOpponent' || put.putter === 'eachOther') return apnapSort(state, opponentsOf(state, controller).filter(live));
  return live(controller) ? [controller] : [];
};

const maxFor = (put, legal) => put.count === 'any' ? legal.length : Math.min(Number(put.count) || 1, legal.length);
const typeWords = put => (put.types || []).join(', ');

// Filed as the resolution it is (a flashback spell exiled, a rebound spell
// set aside) even when a question paused it.
const finish = (state, item, ctx) => applyMutations({ ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) },
  [], item.controller, { ...ctx, resolvingCard: item.card, ...(item.exileOnResolve ? { exileOnResolve: true } : {}),
    ...(item.exileScope ? { exileScope: item.exileScope } : {}), ...(reboundsOnResolution(item) ? { rebound: true } : {}) });

/** Every putter has chosen: the cards enter together. */
const putAll = (state, item, p, ctx) => {
  const riders = putRidersOf(p.put, sourceOf(item).name);
  const muts = p.picks.flatMap(pick => pick.cardIds.map(cardId => ({ type: 'PUT_FROM_HAND', controller: pick.seat, cardId,
    types: p.put.types, ...(p.put.tapped ? { tapped: true } : {}), ...(riders ? { putRiders: riders } : {}) })));
  const said = p.picks.filter(pick => pick.cardIds.length).map(pick => `${labelFor(pick.seat)} puts ${pick.cardIds.length} card${pick.cardIds.length === 1 ? '' : 's'}`);
  const logged = { ...state, logHistory: [...state.logHistory,
    `[Put] "${sourceOf(item).name}": ${said.length ? said.join('; ') : `nobody puts a ${typeWords(p.put)} card`} onto the battlefield${p.put.tapped ? ' tapped' : ''}.`] };
  return finish(applyMutations(logged, muts, item.controller, { ...ctx, resolvingCard: null }), item, ctx);
};

const request = (item, p, seat, cards, max) => ({
  type: 'resolutionChoice', kind: 'cards', controller: item.controller, who: seat, audience: seat,
  sourceCardName: sourceOf(item).name, resumeKey: HAND_PUT_KEY, remainingSeats: [], answers: [],
  cards, min: 0, max,
  prompt: `"${sourceOf(item).name}": you may put ${p.put.count === 'any' ? 'any number of' : max === 1 ? 'a' : `up to ${max}`} ${typeWords(p.put)} card${max === 1 ? '' : 's'} from your hand onto the battlefield${p.put.tapped ? ' tapped' : ''}.`,
  payload: { ...p, seat, index: p.seatIndex } });

/** Walk the putters from `p`, asking the human where it must. */
const advance = (state, p, ctx) => {
  const item = (state.stack || []).find(i => i.instanceId === p.itemId);
  if (!item) return state;
  let walk = { ...p };
  for (;;) {
    if (walk.seatIndex >= walk.facingSeats.length) return putAll(state, item, walk, ctx);
    const seat = walk.facingSeats[walk.seatIndex];
    const legal = isEliminated(state, seat) ? [] : putCandidates(state, seat, walk.put);
    const max = maxFor(walk.put, legal);
    if (max > 0 && seatIsHuman(state, seat)) return { ...state, pendingResolutionChoice: request(item, walk, seat, legal, max) };
    const cardIds = max > 0 ? aiPutPicks(legal, max).map(c => c.instanceId) : [];
    walk = { ...walk, picks: [...walk.picks, { seat, cardIds }], seatIndex: walk.seatIndex + 1 };
  }
};

registerResumer(HAND_PUT_KEY, (req, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const p = req.payload, seat = p.seat;
    if (!(state.stack || []).some(i => i.instanceId === p.itemId)) return state;
    // The answer is held to the cards still legal to put, and to the count.
    const legal = isEliminated(state, seat) ? [] : putCandidates(state, seat, p.put);
    const answer = answers.at(-1)?.answer;
    const ids = [...new Set(Array.isArray(answer) ? answer : [])].filter(id => legal.some(c => c.instanceId === id)).slice(0, maxFor(p.put, legal));
    return advance(state, { ...p, picks: [...p.picks, { seat, cardIds: ids }], seatIndex: p.seatIndex + 1 }, ctx);
  }
}));

/**
 * Resolve the walk's put for the item on the stack: the atoms before it first
 * (Ugin's gain and draw), then each putter in turn.
 */
export const resolveHandPutWalk = (state, item, shape, ctx = {}) => {
  const controller = item.controller;
  const pre = shape.pre.length ? toMutations({ effects: shape.pre }, { controller, sourceCard: sourceOf(item), targetId: null, state }) : [];
  const ready = pre.length ? applyMutations(state, pre, controller, { ...ctx, resolvingCard: null, deferTriggerAnnouncement: true, forceStackTriggers: true }) : state;
  const facingSeats = handPutSeats(ready, controller, shape.put);
  return { handled: true, state: advance(ready, { itemId: item.instanceId, put: shape.put, facingSeats, seatIndex: 0, picks: [] }, ctx) };
};
