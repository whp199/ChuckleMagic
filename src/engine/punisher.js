// EDHREC cluster 147 — the punishers: a player loses life (or is dealt
// damage) unless they sacrifice a permanent or discard cards. Torment of
// Hailfire, Painful Quandary, Tergrid's Lantern, Rottenmouth Viper, Court of
// Ambition, Mogis, God of Slaughter (sentences read by punisherParse.js).
//
// Each player facing it chooses in APNAP order, seeing the earlier choices;
// the choices of one round are carried out together (CR 101.4), then the next
// round begins (Torment's X, one per Rottenmouth Viper's blight counter). An
// option a player cannot carry out is not offered: no nonland permanent, no
// sacrifice; fewer cards than it asks for, no discard. A human is asked the
// option and then which cards; an engine seat answers by policy — a token
// first, a spare card next, life while it has plenty, and never its last
// life when anything else is left.
import { applyMutations } from './mutations';
import { computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';
import { zoneKey, seatIsHuman, labelFor, liveSeats, opponentsOf, isEliminated, apnapSort, findPermanent } from './seats';
import { registerResumer } from './resumers';
import { normalizeCounters } from '../services/rules';
import { permanentValue } from './sequencedTargets';
import { reboundsOnResolution } from './rebound';

export const PUNISHER_KEY = 'punisher';

const hand = (state, seat) => state[zoneKey(seat, 'Hand')] || [];
const sacrificeable = (state, seat, type) => {
  const statics = computeStatics(state);
  return (state[zoneKey(seat, 'Battlefield')] || []).filter(c => {
    if (c.phasedOut) return false;
    const line = effectiveTypeLine(c, statics);
    return type === 'permanent' || (type === 'nonland permanent' ? !/\bland\b/i.test(line) : new RegExp(`\\b${type}\\b`, 'i').test(line));
  });
};

// EDHREC cluster 400 — Star Athlete's target, while its controller still controls it.
const targetHeld = (state, item, seat) => {
  const hit = item?.targetCardId ? findPermanent(state, item.targetCardId) : null;
  return hit && hit.seat === seat && !hit.card.phasedOut && (item.targetEnteredAt === undefined || (hit.card.enteredAt ?? null) === item.targetEnteredAt) ? hit.card : null;
};

/** What `seat` may choose: the options it can carry out, and the loss. */
const choicesFor = (state, seat, atom, item) => [
  ...atom.options.flatMap(o => o.sacrificeTarget
    ? (targetHeld(state, item, seat) ? [{ kind: 'sacrifice', type: 'target', cardId: item.targetCardId, name: targetHeld(state, item, seat).name }] : [])
    : o.discard
    ? (hand(state, seat).length >= o.discard ? [{ kind: 'discard', n: o.discard }] : [])
    : (sacrificeable(state, seat, o.sacrifice).length ? [{ kind: 'sacrifice', type: o.sacrifice }] : [])),
  { kind: 'loss' }];

const lossOf = atom => atom.life ?? atom.damage;
const labelOf = (atom, c) => c.kind === 'discard' ? (c.n === 1 ? 'Discard a card' : `Discard ${c.n} cards`)
  : c.kind === 'sacrifice' ? (c.cardId ? `Sacrifice "${c.name}"` : `Sacrifice a ${c.type}`) : atom.damage ? `Take ${atom.damage} damage` : `Lose ${atom.life} life`;

/** An engine seat's answer. */
export const punisherPolicy = (state, seat, atom, choices) => {
  const life = Number(state[zoneKey(seat, 'Life')]) || 0, loss = lossOf(atom);
  const discard = choices.find(c => c.kind === 'discard'), sacrifice = choices.find(c => c.kind === 'sacrifice');
  const statics = computeStatics(state);
  const cheapest = pool => [...pool].sort((a, b) => permanentValue(a, statics) - permanentValue(b, statics))[0];
  // EDHREC cluster 400 — one named permanent (Star Athlete's target): a token,
  // or anything once the loss would leave too little life, goes; else the loss.
  if (sacrifice?.cardId) {
    const victim = findPermanent(state, sacrifice.cardId)?.card;
    return victim?.isToken || life - loss <= 10 ? { kind: 'sacrifice', cardId: sacrifice.cardId } : { kind: 'loss' };
  }
  const tokens = sacrifice ? sacrificeable(state, seat, sacrifice.type).filter(c => c.isToken) : [];
  if (tokens.length) return { kind: 'sacrifice', cardId: cheapest(tokens).instanceId };
  const comfortable = life - loss > 10;
  if (discard && (hand(state, seat).length > discard.n + 1 || !comfortable)) return { kind: 'discard', n: discard.n };
  if (comfortable) return { kind: 'loss' };
  if (sacrifice) return { kind: 'sacrifice', cardId: cheapest(sacrificeable(state, seat, sacrifice.type)).instanceId };
  if (discard) return { kind: 'discard', n: discard.n };
  return { kind: 'loss' };
};

/** The rounds this resolution runs: Torment's X, Rottenmouth Viper's blight counters, else one. */
export const punisherRounds = (state, item, atom) => {
  if (atom.repeat?.x) return Math.max(0, Number(item.card?.xValue ?? item.xValue ?? 0) || 0);
  if (atom.repeat?.counters) {
    const original = item.card?.originalCard, live = findPermanent(state, original?.instanceId)?.card;
    const source = live && (live.enteredAt ?? null) === (original?.enteredAt ?? null) ? live : (item.triggerContext?.sourceLastKnown || original);
    return normalizeCounters(source || {})[atom.repeat.counters] || 0;
  }
  return 1;
};

/** The players facing it, in APNAP order. */
export const punisherSeats = (state, item, atom) => {
  if (atom.who === 'eachOpponent') return apnapSort(state, opponentsOf(state, item.controller).filter(s => !isEliminated(state, s)));
  // EDHREC cluster 400 — Star Athlete: the controller of the target permanent, while it is there.
  if (atom.who === 'targetPermanentController') {
    const hit = item.targetCardId ? findPermanent(state, item.targetCardId) : null;
    return hit && liveSeats(state).includes(hit.seat) && targetHeld(state, item, hit.seat) ? [hit.seat] : [];
  }
  const seat = atom.who === 'target' ? item.targetCardId : item.triggerContext?.subjectController;
  return liveSeats(state).includes(seat) ? [seat] : [];
};

const sourceOf = item => item.card?.originalCard || item.card;
// The source as it is now when it is still that object (Mogis's damage), else as it was.
const liveSourceOf = (state, item) => {
  const original = sourceOf(item), live = findPermanent(state, original?.instanceId)?.card;
  return live && (live.enteredAt ?? null) === (original?.enteredAt ?? null) ? live : original;
};
// A round's triggers (Pitiless Plunderer's Treasure, Blood Artist) and the
// state-based actions wait until the whole resolution is done (CR 603.3,
// 704.3): announced and checked once, by `finish`.
export const punisherDeferred = ctx => ({ ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true });

/** One round's choices, carried out together. */
const applyRound = (state, item, p, ctx) => {
  const source = liveSourceOf(state, item), muts = [], said = [];
  for (const pick of p.picks) {
    if (pick.kind === 'discard') {
      muts.push({ type: 'DISCARD', controller: pick.seat, amount: pick.n, ...(pick.cardIds ? { cardIds: pick.cardIds } : {}) });
      said.push(`${labelFor(pick.seat)} discards ${pick.n === 1 ? 'a card' : `${pick.n} cards`}`);
    } else if (pick.kind === 'sacrifice') {
      const victim = findPermanent(state, pick.cardId)?.card;
      if (victim) muts.push({ type: 'MOVE_CARD', cardId: victim.instanceId, to: 'graveyard', sacrifice: true });
      said.push(`${labelFor(pick.seat)} sacrifices "${victim?.name || 'a permanent'}"`);
    } else {
      muts.push(p.atom.damage ? { type: 'CHANGE_LIFE', target: pick.seat, amount: -p.atom.damage, isDamage: true, sourceCard: source, sourceSide: item.controller }
        : { type: 'CHANGE_LIFE', target: pick.seat, amount: -p.atom.life });
      said.push(`${labelFor(pick.seat)} ${p.atom.damage ? `takes ${p.atom.damage} damage` : `loses ${p.atom.life} life`}`);
    }
  }
  const round = p.rounds > 1 ? ` (${p.round + 1} of ${p.rounds})` : '';
  // (a player who drops to 0 still answers later rounds: the state-based
  // actions wait for the whole resolution, CR 704.3)
  return applyMutations({ ...state, logHistory: [...state.logHistory, `[Punisher] "${source.name}"${round}: ${said.join('; ') || 'nobody faces it'}.`] },
    muts, item.controller, punisherDeferred(ctx));
};

// Filed as the resolution it is — a flashback spell exiled, a rebound spell
// set aside — even when a question paused it.
const finish = (state, item, ctx) => applyMutations({ ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) },
  [], item.controller, { ...ctx, resolvingCard: item.card, ...(item.exileOnResolve ? { exileOnResolve: true } : {}),
    ...(item.exileScope ? { exileScope: item.exileScope } : {}), ...(reboundsOnResolution(item) ? { rebound: true } : {}) });

const request = (item, p, seat, extra) => ({
  type: 'resolutionChoice', controller: item.controller, who: seat, audience: seat, sourceCardName: sourceOf(item).name,
  resumeKey: PUNISHER_KEY, remainingSeats: [], answers: [], ...extra, payload: { ...p, seat, index: p.round * 100 + p.seatIndex } });

/** Walk the rounds and seats from `p`, asking the human where it must. */
const advance = (state, p, ctx) => {
  let next = state, walk = { ...p };
  const item = (next.stack || []).find(i => i.instanceId === walk.itemId);
  if (!item) return next;
  for (;;) {
    if (walk.round >= walk.rounds) return finish(next, item, ctx);
    if (walk.seatIndex >= walk.facingSeats.length) {
      next = applyRound(next, item, walk, ctx);
      walk = { ...walk, round: walk.round + 1, seatIndex: 0, picks: [] };
      continue;
    }
    const seat = walk.facingSeats[walk.seatIndex];
    if (isEliminated(next, seat)) { walk = { ...walk, seatIndex: walk.seatIndex + 1 }; continue; }
    const choices = choicesFor(next, seat, walk.atom, item);
    // Only the loss to choose: nothing to ask.
    if (seatIsHuman(next, seat) && choices.length > 1) {
      const loss = labelOf(walk.atom, { kind: 'loss' }).toLowerCase();
      return { ...next, pendingResolutionChoice: request(item, { ...walk, stage: 'option', choices }, seat, {
        kind: 'options', choiceLabel: 'choice', min: 1, max: 1, labels: choices.map(c => labelOf(walk.atom, c)),
        choiceNote: `"${sourceOf(item).name}": ${loss} unless you ${walk.atom.options.map(o => o.sacrificeTarget ? `sacrifice "${choices.find(c => c.cardId)?.name}"` : o.discard ? `discard ${o.discard === 1 ? 'a card' : `${o.discard} cards`}` : `sacrifice a ${o.sacrifice}`).join(' or ')}.${walk.rounds > 1 ? ` (${walk.round + 1} of ${walk.rounds})` : ''}` }) };
    }
    walk = { ...walk, picks: [...walk.picks, { seat, ...punisherPolicy(next, seat, walk.atom, choices) }], seatIndex: walk.seatIndex + 1 };
  }
};

registerResumer(PUNISHER_KEY, (req, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const p = req.payload, answer = answers.at(-1)?.answer, seat = p.seat;
    const item = (state.stack || []).find(i => i.instanceId === p.itemId);
    if (!item) return state;
    // A player who left with the question open answers nothing: the walk goes on past them.
    if (!answers.length || isEliminated(state, seat)) return advance(state, { ...p, stage: 'option', choices: null, option: null }, ctx);
    const record = pick => advance(state, { ...p, stage: 'option', choices: null, option: null, picks: [...p.picks, { seat, ...pick }], seatIndex: p.seatIndex + 1 }, ctx);
    if (p.stage === 'cards') {
      const ids = (Array.isArray(answer) ? answer : []).filter(id => p.option.kind === 'discard'
        ? hand(state, seat).some(c => c.instanceId === id) : sacrificeable(state, seat, p.option.type).some(c => c.instanceId === id));
      if (p.option.kind === 'discard' && ids.length === p.option.n) return record({ kind: 'discard', n: p.option.n, cardIds: ids });
      if (p.option.kind === 'sacrifice' && ids.length === 1) return record({ kind: 'sacrifice', cardId: ids[0] });
      return advance(state, { ...p, stage: 'option' }, ctx);
    }
    const choice = (p.choices || [])[answer];
    if (!choice || choice.kind === 'loss') return record({ kind: 'loss' });
    // EDHREC cluster 400 — the one permanent named: no card to pick.
    if (choice.cardId) return record(findPermanent(state, choice.cardId) ? { kind: 'sacrifice', cardId: choice.cardId } : { kind: 'loss' });
    const pool = choice.kind === 'discard' ? hand(state, seat) : sacrificeable(state, seat, choice.type);
    const need = choice.kind === 'discard' ? choice.n : 1;
    if (pool.length < need) return advance(state, { ...p, stage: 'option' }, ctx);
    if (pool.length === need) return record(choice.kind === 'discard' ? { kind: 'discard', n: need, cardIds: pool.map(c => c.instanceId) } : { kind: 'sacrifice', cardId: pool[0].instanceId });
    return { ...state, pendingResolutionChoice: request(item, { ...p, stage: 'cards', option: choice }, seat, {
      kind: 'cards', cards: pool, min: need, max: need,
      prompt: choice.kind === 'discard' ? `Choose ${need === 1 ? 'a card' : `${need} cards`} to discard.` : `Choose a ${choice.type} to sacrifice.` }) };
  }
}));

/**
 * Resolve the punisher `atom` of the item on the stack (any effects printed
 * before it — Rottenmouth Viper's blight counter — already applied).
 */
export const resolvePunisher = (state, item, atom, ctx = {}) => {
  const rounds = punisherRounds(state, item, atom), seats = punisherSeats(state, item, atom);
  if (!rounds || !seats.length) {
    return { handled: true, state: finish({ ...state, logHistory: [...state.logHistory,
      `[Punisher] "${sourceOf(item).name}": ${!seats.length ? 'no player faces it' : 'it repeats no times'}.`] }, item, ctx) };
  }
  return { handled: true, state: advance(state, { itemId: item.instanceId, atom, rounds, round: 0, facingSeats: seats, seatIndex: 0, picks: [], stage: 'option' }, ctx) };
};
