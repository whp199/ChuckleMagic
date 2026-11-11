// EDHREC cluster 539 — votes, and choices every player makes.
//
// One poll: each listed player, in turn order, gives one answer — a word from
// a fixed list, a permanent, a number, a color, or an amount of mana paid —
// and the tally is handed to the card's effect (engine/pollEffects.js). The
// sentences are read by engine/pollShape.js.
//
//   * WHO AND IN WHAT ORDER. "Starting with you" walks the live seats in turn
//     order from the controller (CR 701.32a); a poll that does not say so is
//     asked in APNAP order (CR 101.4). "Each opponent" leaves the controller
//     out. A player who has left the game is not asked, and an answer it gave
//     before leaving is not counted.
//   * VOTES. A poll that says "vote" gives a seat one more vote for each
//     "While voting, you may vote an additional time." it controls (Tivit,
//     Seller of Secrets), cast as that seat's turn to vote comes (CR
//     701.32d). An engine seat always takes it; a human may decline.
//   * PUBLIC ANSWERS are logged as they are given, and a later seat's policy
//     — and the human's question — sees the earlier ones.
//   * SECRET ANSWERS ("secretly chooses") are revealed together: a human is
//     asked before any engine seat has answered, an engine seat's policy is
//     never shown another seat's answer, and nothing is logged until every
//     answer is in.
//   * AFTERWARDS the controller may have permanents to choose (Seize the
//     Spotlight's creatures, Expropriate's permanents): the same walk, a
//     second stage, asked of the one seat.
//
// A human is asked through one parked resolution choice per question (the
// 'poll' resumer) — never when there is one permanent to name or no mana to
// pay with; an engine seat answers by the card's policy. The payload
// is plain data — the queue of questions, where the walk is, the answers so
// far — as a request carried in game state must be.
import { registerResumer } from './resumers';
import { applyMutations, applyTapPlanSacrifices } from './mutations';
import { computeStatics, hasLostAllAbilities } from './statics';
import { effectiveTypeLine } from './replacements';
import { COLOR_WORDS } from './colors';
import { ownerOf } from './ownership';
import { reboundsOnResolution } from './rebound';
import { payManaPool, applyManaTapPlan } from './manaPool';
import { commanderIdentity } from './commandZone';
import { parseManaCost, solveManaPayment } from '../services/rules';
import { apnapOrder, liveSeats, seatsOf, seatIsHuman, isEliminated, zoneKey, labelFor } from './seats';
import { EXTRA_VOTE_RE, pollWordLabel } from './pollShape';
import { pollPolicy, pollPickPolicy, pollMutations, pollQuestion } from './pollEffects';

export const POLL_KEY = 'poll';
const MANA_CAP = 40;

const sourceOf = item => item.card?.originalCard || item.card;
const isSpell = item => !item.card?.isTrigger && !item.card?.isAbility;
const itemOf = (state, id) => (state.stack || []).find(i => i.instanceId === id) || null;
const said = (state, line) => ({ ...state, logHistory: [...(state.logHistory || []), line] });

/** Does this card print "While voting, you may vote an additional time."? Asked by the coverage report too. */
export const ownsExtraVote = card => String(card?.rulesText || '').split('\n').some(line => EXTRA_VOTE_RE.test(line.replace(/\([^)]*\)/g, ' ').trim()));

/** The additional votes a seat has in any vote. */
export const extraVotesFor = (state, seat) => {
  const statics = computeStatics(state);
  return (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && !hasLostAllAbilities(statics, c) && ownsExtraVote(c)).length;
};

/** The seats a poll asks, in the order it asks them. */
export const pollVoters = (state, controller, atom) => {
  const live = liveSeats(state), at = live.indexOf(atom.startsWithYou ? controller : apnapOrder(state)[0]);
  const order = at <= 0 ? live : [...live.slice(at), ...live.slice(0, at)];
  return atom.voters === 'opponents' ? order.filter(s => s !== controller) : order;
};

// Every question of the vote: one per seat, and one more per additional
// vote. Secret choices put the human's question first, so no engine seat
// has answered while a human is still choosing.
const voteQueue = (state, controller, atom) => {
  const queue = pollVoters(state, controller, atom).flatMap(seat =>
    [{ seat }, ...Array.from({ length: atom.vote ? extraVotesFor(state, seat) : 0 }, () => ({ seat, extra: true }))]);
  return atom.secret ? [...queue.filter(q => seatIsHuman(state, q.seat)), ...queue.filter(q => !seatIsHuman(state, q.seat))] : queue;
};

const paymentFor = (state, seat, n) => solveManaPayment(parseManaCost(`{${n}}`), state[zoneKey(seat, 'ManaPool')], state[zoneKey(seat, 'Battlefield')] || [], 0,
  { battlefield: state[zoneKey(seat, 'Battlefield')] || [], staticsMap: computeStatics(state), allowTokenSelfSac: true,
    commanderIdentity: commanderIdentity(state[zoneKey(seat, 'CommandZone')]) });
/** The most mana a seat can pay now, up to a cap. */
export const pollManaLimit = (state, seat, cap = MANA_CAP) => { let n = 0; while (n < cap && paymentFor(state, seat, n + 1).ok) n += 1; return n; };

/** The permanents a seat may name for a poll of `scope`, or the controller may take in the second stage. */
export const pollPool = (state, controller, q, atom) => {
  const statics = computeStatics(state), live = c => !c.phasedOut;
  const nonland = c => live(c) && !/\bland\b/i.test(effectiveTypeLine(c, statics));
  if (q.pick === 'threaten') return (state[zoneKey(q.targetSeat, 'Battlefield')] || []).filter(c => live(c) && /\bcreature\b/i.test(effectiveTypeLine(c, statics)));
  if (q.pick === 'takeOwned') return seatsOf(state).flatMap(seat => (state[zoneKey(seat, 'Battlefield')] || []).filter(c => live(c) && ownerOf(c, seat) === q.targetSeat));
  if (atom.scope === 'nonlandOwn') return (state[zoneKey(q.seat, 'Battlefield')] || []).filter(nonland);
  return liveSeats(state).filter(seat => seat !== controller).flatMap(seat => (state[zoneKey(seat, 'Battlefield')] || []).filter(nonland));
};

// What one question offers: card choices, or labelled options whose index is
// the answer (a word, a color, a number, an amount of mana). `decline` is the
// extra label of a vote that may be passed up.
const choicesFor = (state, item, p, q) => {
  const atom = p.atom;
  if (p.stage === 'picks' || atom.ask === 'permanent') {
    const taken = new Set(p.stage === 'picks' ? p.picks.map(k => k.cardId) : []);
    return { cards: pollPool(state, item.controller, q, atom).filter(c => !taken.has(c.instanceId)) };
  }
  const numbers = n => Array.from({ length: n + 1 }, (_, i) => String(i));
  if (atom.ask === 'word') return { labels: atom.options.map(pollWordLabel) };
  if (atom.ask === 'color') return { labels: COLOR_WORDS.map(pollWordLabel) };
  if (atom.ask === 'number') return { labels: numbers(Math.max(0, ...liveSeats(state).map(s => Number(state[zoneKey(s, 'Life')]) || 0))) };
  const most = pollManaLimit(state, q.seat);
  return { labels: ['Pay nothing', ...Array.from({ length: most }, (_, i) => `Pay {${i + 1}}`)] };
};

// The votes that count: given, and by a seat still in the game.
export const pollVotes = (state, p) => p.votes.filter(v => v.answer !== null && v.answer !== undefined && !isEliminated(state, v.seat));

const answerText = (state, item, p, answer) => {
  const atom = p.atom, verb = atom.vote ? 'votes' : 'chooses';
  if (answer === null) return 'casts no additional vote';
  if (atom.ask === 'word') return `${verb} ${atom.options[answer]}`;
  if (atom.ask === 'color') return `${verb} ${COLOR_WORDS[answer]}`;
  if (atom.ask === 'number') return `${verb} ${answer}`;
  if (atom.ask === 'mana') return answer > 0 ? `pays {${answer}}` : 'pays nothing';
  const named = pollPool(state, item.controller, {}, atom).find(c => c.instanceId === answer) ||
    seatsOf(state).flatMap(s => state[zoneKey(s, 'Battlefield')] || []).find(c => c.instanceId === answer);
  return `${verb}${atom.vote ? ' for' : ''} "${named?.name || 'a permanent'}"`;
};

// Record one answer: a vote is logged when the poll is public and paid for
// when it is mana; a second-stage pick is only recorded.
const record = (state, item, p, q, answer, ctx) => {
  if (p.stage === 'picks') return { state, p: { ...p, index: p.index + 1, picks: [...p.picks, { targetSeat: q.targetSeat, pick: q.pick, cardId: answer }] } };
  let next = state;
  if (p.atom.ask === 'mana' && answer > 0) {
    const payment = paymentFor(next, q.seat, answer), fieldKey = zoneKey(q.seat, 'Battlefield'), poolKey = zoneKey(q.seat, 'ManaPool');
    if (!payment.ok) answer = 0;
    else next = applyTapPlanSacrifices({ ...next, [fieldKey]: applyManaTapPlan(next[fieldKey], payment.tapPlan), [poolKey]: payManaPool(next[poolKey], payment) }, payment.tapPlan, q.seat, ctx);
  }
  if (!p.atom.secret) next = said(next, `[Choice] ${labelFor(q.seat)} ${answerText(next, item, p, answer)} for "${sourceOf(item).name}".`);
  return { state: next, p: { ...p, index: p.index + 1, votes: [...p.votes, { seat: q.seat, answer }] } };
};

// The question a human is asked.
const requestFor = (state, item, p, q, choices) => {
  const atom = p.atom, name = sourceOf(item).name, picks = p.stage === 'picks';
  const earlier = !picks && !atom.secret && p.votes.length
    ? ` So far: ${p.votes.map(v => `${labelFor(v.seat)} ${answerText(state, item, p, v.answer)}`).join('; ')}.` : '';
  const text = `${pollQuestion(item, p, q)}${earlier}`;
  const base = { type: 'resolutionChoice', controller: item.controller, who: q.seat, audience: q.seat, sourceCardName: name,
    resumeKey: POLL_KEY, remainingSeats: [], answers: [], payload: p };
  if (choices.cards) return { ...base, kind: 'cards', cards: choices.cards, min: q.extra ? 0 : 1, max: 1, prompt: text,
    choiceLabel: picks ? 'choose a permanent' : atom.vote ? 'vote for a permanent' : 'choose a permanent', ...(q.extra ? { declinable: true } : {}) };
  return { ...base, kind: 'options', labels: q.extra ? [...choices.labels, 'No additional vote'] : choices.labels, min: 1, max: 1,
    choiceLabel: atom.ask === 'mana' ? 'payment' : atom.vote ? 'vote' : atom.ask, choiceNote: text };
};

// The answer a human gave, as the walk records it — or `undefined` when it is
// not one the question allows (asked again).
const answerOf = (choices, q, raw) => {
  if (choices.cards) {
    const ids = Array.isArray(raw) ? raw : [];
    if (!ids.length) return q.extra ? null : undefined;
    return ids.length === 1 && choices.cards.some(c => c.instanceId === ids[0]) ? ids[0] : undefined;
  }
  if (!Number.isInteger(raw) || raw < 0) return undefined;
  if (raw < choices.labels.length) return raw;
  return q.extra && raw === choices.labels.length ? null : undefined;
};

const finish = (state, item, p, ctx) => {
  const name = sourceOf(item).name, votes = pollVotes(state, p);
  let next = { ...state, stack: state.stack.filter(i => i.instanceId !== item.instanceId) };
  // The secret answers, revealed together.
  if (p.atom.secret) for (const v of votes) next = said(next, `[Choice] ${labelFor(v.seat)} ${answerText(next, item, p, v.answer).replace(/^chooses/, 'chose')} for "${name}" — revealed.`);
  const deferred = { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true };
  // The effect's steps in order, each read against the board the one before left.
  for (const step of pollMutations(item, p, votes)) {
    const mutations = typeof step === 'function' ? step(next) : step;
    if (mutations.length) next = applyMutations(next, mutations, item.controller, deferred);
  }
  return applyMutations(next, p.exileSelf ? [{ type: 'EXILE_RESOLVING_SPELL' }] : [], item.controller, { ...ctx, resolvingCard: isSpell(item) ? item.card : null,
    ...(item.exileOnResolve ? { exileOnResolve: true } : {}), ...(item.exileScope ? { exileScope: item.exileScope } : {}),
    ...(reboundsOnResolution(item) ? { rebound: true } : {}) });
};

// The controller's choices once the votes are in: a creature of each player
// who chose the word that lends one, a permanent owned by each voter whose
// vote gives one away.
const pickQueue = (state, item, p) => (p.atom.branches || []).flatMap((branch, i) => ['threaten', 'takeOwned'].includes(branch.kind)
  ? pollVotes(state, p).filter(v => v.answer === i).map(v => ({ seat: item.controller, targetSeat: v.seat, pick: branch.kind })) : []);

/** Ask or answer the questions from `p.index` on; then the second stage; then the effect. */
const advance = (state, item, start, ctx) => {
  let p = start, next = state;
  for (;;) {
    while (p.index < p.queue.length) {
      const q = p.queue[p.index];
      const choices = isEliminated(next, q.seat) ? null : choicesFor(next, item, p, q);
      // Nothing to name (no permanent in scope): the seat casts no vote.
      if (!choices || (choices.cards && !choices.cards.length)) { p = { ...p, index: p.index + 1 }; continue; }
      // One permanent to name, or no mana to pay with: no choice to ask about.
      const only = q.extra ? undefined : choices.cards ? (choices.cards.length === 1 ? choices.cards[0].instanceId : undefined)
        : choices.labels.length === 1 ? 0 : undefined;
      if (only === undefined && seatIsHuman(next, q.seat) && !ctx.answerByPolicy)
        return { ...next, pendingResolutionChoice: requestFor(next, item, p, q, choices) };
      const seen = p.atom.secret ? [] : p.votes.map(v => ({ ...v }));
      const answer = only !== undefined ? only : p.stage === 'picks' ? pollPickPolicy(next, item, q, choices.cards) : pollPolicy(next, item, p.atom, q, seen, choices);
      ({ state: next, p } = record(next, item, p, q, answer, ctx));
    }
    if (p.stage === 'picks') return finish(next, item, p, ctx);
    p = { ...p, stage: 'picks', queue: pickQueue(next, item, p), index: 0 };
  }
};

registerResumer(POLL_KEY, (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const p = request.payload, item = itemOf(state, p.itemId);
    if (!item) return state;
    const q = p.queue[p.index];
    // The asked seat has left the game: its question is passed over.
    if (isEliminated(state, q.seat)) return advance(state, item, { ...p, index: p.index + 1 }, ctx);
    const choices = choicesFor(state, item, p, q);
    const answer = answerOf(choices, q, answers.at(-1)?.answer);
    if (answer === undefined) return { ...state, pendingResolutionChoice: request };
    const recorded = record(state, item, p, q, answer, ctx);
    return advance(recorded.state, item, recorded.p, ctx);
  }
}));

/** The rung: every listed seat's answer, the controller's picks, then the effect. */
export const resolvePoll = (state, item, shape, ctx = {}) => advance(state, item,
  { itemId: item.instanceId, atom: shape.atom, exileSelf: !!shape.exileSelf, stage: 'votes', queue: voteQueue(state, item.controller, shape.atom), index: 0, votes: [], picks: [] }, ctx);
