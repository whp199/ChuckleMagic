// 0.7.14 — the AI must not choose a mode that does nothing, or one that hurts
// it more than the player.
//
// It used to take the first mode that needed no target, unconditionally:
//
//     if (!spec) { chosenModes.push(i); return; }        (dummyAi.js)
//
// Every untargeted mode the engine served before 0.7.13 was own-side upside, so
// taking the first one was accidentally right and nobody noticed. Two cards
// then made it visibly wrong, and they fail in DIFFERENT ways:
//
//   CLEANSING NOVA — a regression introduced by 0.7.13, which made the card
//   compile for the first time. Mode 0 is "Destroy all creatures", a SYMMETRIC
//   wipe. Measured: with the AI holding a 5/2 and a 4/2 against the player's
//   lone 1/2 it cast the Nova and destroyed all three, trading two for one.
//
//   RIP APART — older, and nobody had noticed. Mode 0 is "deals 3 damage to
//   target creature or planeswalker", and `damage` is deliberately outside
//   TARGETING_KINDS since 0.6.3 H7a — so the mode scores untargeted, no target
//   is ever supplied, and the emitter produces ZERO mutations. Two mana for
//   nothing, every game, while mode 1 sat unreachable behind it.
//
// THIS IS A VETO, NOT A RANKING, AND THAT IS THE DESIGN DECISION.
//
// The obvious next step is to score every mode and take the best. It was built
// that way first and then cut, because a ranking needs WEIGHTS and weights are
// the thing that rots — and because reordering modes ARMS two landmines that
// printed order currently keeps out of reach:
//   * Boros Charm mode 2, "Target creature gains double strike", is legal on
//     the PLAYER's creature — dummyAi aims every targeted mode at the opponent's
//     board without asking whether the mode is removal or a gift.
//   * Rakdos Charm mode 2, "Each creature deals 1 damage to its controller",
//     compiles to a single CHANGE_LIFE against its own controller.
// Neither is reachable today because an earlier mode always sorts first. A veto
// leaves printed order alone, so a mode is only ever reached when everything
// before it was refused for a stated reason — and both landmines are themselves
// vetoed if they ever are reached.
//
// WHY THIS SIMULATES INSTEAD OF COUNTING MUTATIONS. `resolution.js` already
// guards blanks with `if (muts.length > 0)`, and that test is structurally blind
// to the family that matters here: DESTROY_ALL and EXILE_ZONE emit a mutation
// unconditionally, so a wipe with nothing to wipe and a graveyard-exile against
// an empty graveyard both look busy. `applyMutations` is pure and returns a new
// state, so applying a mode to a throwaway copy and diffing the result uses the
// REAL appliers — it cannot drift from them, and it sees an empty wipe for what
// it is. Modes are at most five and boards are small.
//
// SEATS (the four-seat series, step 1C). "Them" in the trade below is every
// LIVE opponent of the controller, summed — a veto asks whether the mode costs
// me more than it costs the table, and a wipe that clears three boards is
// three boards' worth. At a two-seat table that sum is the one opponent, so
// every answer below is the 0.7.14 answer.

import { applyMutations } from '../engine/mutations';
import { getStats } from './rules';
import { asSeat, seatsOf, opponentsOf, zoneKey } from '../engine/seats';

// The fallback bias of the ternaries these replace: an unknown side token
// read as the AI's keys.
const FIELD = (side) => zoneKey(asSeat(side, 'ai'), 'Battlefield');
const HAND = (side) => zoneKey(asSeat(side, 'ai'), 'Hand');
const LIFE = (side) => zoneKey(asSeat(side, 'ai'), 'Life');

// A permanent is worth one card plus its power. That is the whole valuation,
// and it exists for exactly one question: is an 8/8 worth trading for a 1/1?
// Bodies alone said yes. Anything finer would be a weight to argue about.
const worth = (card) => 1 + Math.max(0, Number(getStats(card).power) || 0);

const PILES = ['Battlefield', 'Hand', 'Graveyard', 'Exile'];

/** Every pile of every seat at this table, plus the stack. */
const zonesOf = (state) => [...seatsOf(state).flatMap(s => PILES.map(z => zoneKey(s, z))), 'stack'];

const boardChanged = (before, after) =>
  zonesOf(before).some(z => JSON.stringify(before[z] || []) !== JSON.stringify(after[z] || [])) ||
  seatsOf(before).some(s => (before[LIFE(s)] ?? 0) !== (after[LIFE(s)] ?? 0));

const byId = (cards) => new Map((cards || []).map(c => [c.instanceId, c]));

/** What one side lost, and what changed on it in place. */
const sideDelta = (before, after) => {
  const survivors = byId(after);
  const lost = (before || []).filter(c => !survivors.has(c.instanceId));
  const buffed = (before || []).filter(c => {
    const now = survivors.get(c.instanceId);
    return now && JSON.stringify(now) !== JSON.stringify(c);
  });
  return { lostWorth: lost.reduce((n, c) => n + worth(c), 0), lost: lost.length, buffed: buffed.length };
};

/** `sideDelta` summed over several seats' battlefields. */
const seatsDelta = (state, after, seats) => seats.reduce((acc, seat) => {
  const d = sideDelta(state[FIELD(seat)], after[FIELD(seat)]);
  return { lostWorth: acc.lostWorth + d.lostWorth, lost: acc.lost + d.lost, buffed: acc.buffed + d.buffed };
}, { lostWorth: 0, lost: 0, buffed: 0 });

const lifeLost = (state, after, seat) => (state[LIFE(seat)] ?? 0) - (after[LIFE(seat)] ?? 0);
const handLost = (state, after, seat) =>
  Math.max(0, (state[HAND(seat)] || []).length - (after[HAND(seat)] || []).length);

/**
 * Should `controller` refuse this mode on this board?
 *
 * Returns `{ blank, selfHarm, reason }`. Both false means "cast it as before" —
 * this function never says a mode is GOOD, only that it is demonstrably not
 * worth casting, which is what keeps it a veto.
 *
 * Never throws, and the two failure shapes differ — measured, not assumed:
 *   * an applier that THROWS leaves the mode unevaluated, and it comes back as
 *     neither blank nor self-harming. This is a CHOICE, not a claim about a
 *     card, so "I cannot tell" must mean "cast it as before", never "refuse".
 *   * a mutation type the applier does not RECOGNISE is silently ignored by
 *     `applyMutations`, so the board really does not move and the mode really
 *     is a blank in this engine today. Reported as one, which is the honest
 *     answer rather than the cautious-sounding one.
 */
export const modeVeto = (state, mutations, controller, ctx = {}) => {
  const none = { blank: false, selfHarm: false, reason: null };
  if (!Array.isArray(mutations) || mutations.length === 0) {
    return { blank: true, selfHarm: false, reason: 'emits nothing' };
  }

  let after;
  try {
    after = applyMutations({ ...state, logHistory: [] }, mutations, controller, ctx);
  } catch {
    return none;                       // unevaluable: behave exactly as before
  }

  const trade = tradeOf(state, after, controller);
  if (!trade.changed) {
    return { blank: true, selfHarm: false, reason: 'changes nothing on this board' };
  }
  // A card spent to break even is a card behind, so an EQUAL trade is refused
  // too — that is the Cleansing Nova case at its narrowest.
  if (trade.costToMe > 0 && trade.costToMe >= trade.costToThem) {
    return { blank: false, selfHarm: true, reason: `costs me ${trade.costToMe} against their ${trade.costToThem}` };
  }
  // A mode whose only effect is to improve the OPPONENT's permanents is a gift.
  // Deliberately conservative: a debuff that does not kill reads the same way
  // and would also be refused. No printed mode in the corpus is that shape, and
  // refusing to cast is the harmless direction.
  if (trade.gift) {
    return { blank: false, selfHarm: true, reason: 'only improves the opponent' };
  }
  return none;
};

/**
 * The trade between two boards, both already computed: whether anything
 * moved, what it cost the controller and what it cost the table, and whether
 * it only improved an opponent. `modeVeto` reads it over one mode's
 * mutations; EDHREC cluster 530's `sequencedModes` reads it between simulated
 * boards, with `putsKept`: a card that went from a hand onto its holder's own
 * battlefield was put there, not lost (Smuggler's Surprise).
 */
const tradeOf = (state, after, controller, { putsKept = false } = {}) => {
  const me = asSeat(controller, 'ai');
  const opponents = opponentsOf(state, me);
  const asked = Boolean(after.pendingCardPick || after.pendingChoice || after.pendingDiscardRequest);
  const handCost = (seat) => {
    const lost = handLost(state, after, seat);
    if (!putsKept || !lost) return lost;
    const fielded = new Set((after[FIELD(seat)] || []).map(c => c.instanceId));
    return Math.max(0, lost - (state[HAND(seat)] || []).filter(c => fielded.has(c.instanceId)).length);
  };
  const mine = sideDelta(state[FIELD(me)], after[FIELD(me)]);
  const theirs = seatsDelta(state, after, opponents);
  const myLife = lifeLost(state, after, me);
  const theirLife = opponents.reduce((n, o) => n + lifeLost(state, after, o), 0);
  const costToMe = mine.lostWorth + 0.25 * myLife + handCost(me);
  const costToThem = theirs.lostWorth + 0.25 * theirLife + opponents.reduce((n, o) => n + handCost(o), 0);
  return { changed: boardChanged(state, after) || asked, costToMe, costToThem,
    gift: theirs.buffed > 0 && mine.buffed === 0 && theirs.lost === 0 && costToThem === 0 };
};

/**
 * The modes `controller` may choose, IN PRINTED ORDER, with the vetoed ones
 * removed.
 *
 * `candidates` is `[{ index, mutations, ... }]` — the caller owns computing a
 * mode's mutations, because only it knows how targets were assigned.
 *
 * Order is never changed. See the header for why a ranking was cut.
 */
export const allowedModes = (state, candidates, controller, ctx = {}) =>
  (candidates || [])
    .map(c => ({ ...c, veto: modeVeto(state, c.mutations, controller, ctx) }))
    .filter(c => !c.veto.blank && !c.veto.selfHarm);

/**
 * EDHREC cluster 530 — the modes of a SEQUENCED modal (a spree whose modes
 * choose as they happen, a Season's budget of modes), weighed TOGETHER: its
 * modes are carried out one after another, so what a mode is worth depends on
 * the modes before it (Lively Dirge's return wants its search; Season of
 * Loss's draw wants its sacrifice).
 *
 * `candidates` come in the order to try them — the caller's, by what the card
 * prints: the dearest mode first, then the cheaper ones. Each is kept when
 * the set still `fits` (the budget, the mana), the board with it differs from
 * the board without it, and what it adds costs the seat less than it costs
 * the table — the veto's own trade, read between simulated boards. A mode
 * refused once is tried again after the others, since a mode taken since may
 * be what it was waiting for. `mutationsFor(list)` is the whole set's
 * mutations; a set that cannot be simulated is not taken. Still no weights: a
 * mode is in or out.
 */
export const sequencedModes = (state, candidates, controller, { mutationsFor, fits, ctx = {} }) => {
  const base = { ...state, logHistory: [] };
  let chosen = [], after = base, spent = { costToMe: 0, costToThem: 0 }, pending = [...(candidates || [])];
  for (let pass = 0; pass < 3 && pending.length; pass++) {
    const refused = [];
    for (const candidate of pending) {
      const trial = [...chosen, candidate].sort((a, b) => a.index - b.index);
      let next = null;
      if (fits(trial)) { try { next = applyMutations(base, mutationsFor(trial), controller, ctx); } catch { next = null; } }
      const step = next ? tradeOf(after, next, controller, { putsKept: true }) : null;
      const total = next ? tradeOf(base, next, controller, { putsKept: true }) : null;
      const more = total ? total.costToMe - spent.costToMe : 0;
      if (!step?.changed || step.gift || (more > 0 && more >= total.costToThem - spent.costToThem)) { refused.push(candidate); continue; }
      chosen = trial; after = next; spent = total;
    }
    if (refused.length === pending.length) break;
    pending = refused;
  }
  return chosen;
};
