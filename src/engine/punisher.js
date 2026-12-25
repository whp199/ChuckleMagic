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
import { zoneKey, seatIsHuman, labelFor, liveSeats, opponentsOf, isEliminated, apnapSort, findPermanent, seatsOf } from './seats';
import { registerResumer } from './resumers';
import { normalizeCounters } from '../services/rules';
import { permanentValue } from './sequencedTargets';
import { reboundsOnResolution } from './rebound';

export const PUNISHER_KEY = 'punisher';

const hand = (state, seat) => state[zoneKey(seat, 'Hand')] || [];
// EDHREC cluster 402 — and "nontoken" ones (Rakdos, Patron of Chaos; Fandaniel).
const sacrificeable = (state, seat, type, nontoken = false) => {
  const statics = computeStatics(state);
  return (state[zoneKey(seat, 'Battlefield')] || []).filter(c => {
    if (c.phasedOut || (nontoken && c.isToken)) return false;
    const line = effectiveTypeLine(c, statics);
    // EDHREC cluster 555 — "a creature, artifact, or land" (Sandfall Cell): any of the three.
    if (/,/.test(type)) return type.split(/,\s*(?:or\s+)?/).some(t => new RegExp(`\\b${t.trim()}\\b`, 'i').test(line));
    return type === 'permanent' || (type === 'nonland permanent' ? !/\bland\b/i.test(line) : new RegExp(`\\b${type}\\b`, 'i').test(line));
  });
};

// EDHREC cluster 400 — Star Athlete's target, while its controller still controls it.
const targetHeld = (state, item, seat) => {
  const hit = item?.targetCardId ? findPermanent(state, item.targetCardId) : null;
  return hit && hit.seat === seat && !hit.card.phasedOut && (item.targetEnteredAt === undefined || (hit.card.enteredAt ?? null) === item.targetEnteredAt) ? hit.card : null;
};

const lifeOf = (state, seat) => Number(state[zoneKey(seat, 'Life')]) || 0;
// EDHREC cluster 402 — Fandaniel's "2 life for each instant and sorcery card
// in your graveyard": counted off the controller's graveyard as it is now.
const lossAmount = (state, item, atom) => {
  if (!atom.lifePer) return atom.life ?? atom.damage ?? 0;
  const grave = state[zoneKey(item.controller, 'Graveyard')] || [];
  return atom.lifePer.per * grave.filter(c => atom.lifePer.types.some(type => new RegExp(`\\b${type}\\b`, 'i').test(c.typeLine || ''))).length;
};

// EDHREC cluster 412 — the permanent the event named, still that object,
// still its controller's and untapped (Charismatic Conqueror's "tap that permanent").
const subjectToTap = (state, item, seat) => {
  const subject = item?.triggerContext?.subject, hit = subject?.instanceId ? findPermanent(state, subject.instanceId) : null;
  return hit && hit.seat === seat && !hit.card.phasedOut && !hit.card.tapped && (hit.card.enteredAt ?? null) === (subject.enteredAt ?? null) ? hit.card : null;
};

/** What `seat` may choose: the options it can carry out, and the loss. */
const choicesFor = (state, seat, atom, item) => [
  ...atom.options.flatMap(o => o.tapSubject
    ? (subjectToTap(state, item, seat) ? [{ kind: 'tapSubject', cardId: subjectToTap(state, item, seat).instanceId, name: subjectToTap(state, item, seat).name }] : [])
    : o.sacrificeTarget
    ? (targetHeld(state, item, seat) ? [{ kind: 'sacrifice', type: 'target', cardId: item.targetCardId, name: targetHeld(state, item, seat).name }] : [])
    : o.discard
    ? (hand(state, seat).length >= o.discard ? [{ kind: 'discard', n: o.discard }] : [])
    // EDHREC cluster 402 — a payment of life the player can make (CR 119.4).
    : o.payLife
    ? (lifeOf(state, seat) >= o.payLife ? [{ kind: 'payLife', n: o.payLife }] : [])
    : o.takeDamage
    ? [{ kind: 'takeDamage', n: o.takeDamage }]
    : (sacrificeable(state, seat, o.sacrifice, o.nontoken).length >= (o.count || 1)
      ? [{ kind: 'sacrifice', type: o.sacrifice, ...(o.count > 1 ? { n: o.count } : {}), ...(o.nontoken ? { nontoken: true } : {}) }] : [])),
  { kind: 'loss', amount: lossAmount(state, item, atom) }];

const COUNT_WORDS = ['', 'a', 'two', 'three'];
const sacrificeWords = c => `${COUNT_WORDS[c.n || 1] || c.n} ${c.nontoken ? (c.type === 'nonland permanent' ? 'nonland, nontoken permanent' : `nontoken ${c.type}`) : c.type}${(c.n || 1) > 1 ? 's' : ''}`;
const drawWords = n => (n === 1 ? 'a card' : `${COUNT_WORDS[n] || n} cards`);
// EDHREC cluster 412 — "a 1/1 Vampire token" (Charismatic Conqueror's reward).
const tokenWords = m => `${(m.amount || 1) === 1 ? 'a' : COUNT_WORDS[m.amount] || m.amount} ${m.power != null ? `${m.power}/${m.toughness} ` : ''}${String(m.name || 'Token').replace(/ Token$/, '')} token${(m.amount || 1) === 1 ? '' : 's'}`;
// EDHREC cluster 403 — or the card that died, returned (Athreos, God of Passage; Meathook Massacre II).
const rewardWords = (reward, seat, item) => reward.tokenMutation ? `${seat ? labelFor(seat) : 'they'} ${seat ? 'creates' : 'create'} ${tokenWords(reward.tokenMutation)}`
  : reward.draw ? `${seat ? `${labelFor(seat)} draws` : 'they draw'} ${drawWords(reward.draw)}`
  : `${item?.triggerContext?.subject?.name ? `"${item.triggerContext.subject.name}"` : 'the card'} returns ${reward.returnSubject === 'hand' ? 'to its owner\'s hand' : `under ${seat ? `${labelFor(seat)}'s` : 'their'} control`}`;
const labelOf = (atom, c) => c.kind === 'tapSubject' ? `Tap "${c.name}"`
  : c.kind === 'discard' ? (c.n === 1 ? 'Discard a card' : `Discard ${c.n} cards`)
  : c.kind === 'sacrifice' ? (c.cardId ? `Sacrifice "${c.name}"` : `Sacrifice ${sacrificeWords(c)}`)
  : c.kind === 'payLife' ? `Pay ${c.n} life`
  : c.kind === 'takeDamage' ? `Take ${c.n} damage`
  // EDHREC cluster 402 — declining gives the controller its cards (Rakdos, Patron of Chaos).
  : atom.reward ? `Decline (${atom.reward.draw ? `they draw ${drawWords(atom.reward.draw)}` : rewardWords(atom.reward)})`
  : atom.damage ? `Take ${atom.damage} damage` : `Lose ${c.amount ?? atom.life} life`;

/** An engine seat's answer. */
export const punisherPolicy = (state, seat, atom, choices) => {
  const life = lifeOf(state, seat), loss = choices.find(c => c.kind === 'loss')?.amount ?? 0;
  const discard = choices.find(c => c.kind === 'discard'), sacrifice = choices.find(c => c.kind === 'sacrifice');
  const statics = computeStatics(state);
  const cheapest = pool => [...pool].sort((a, b) => permanentValue(a, statics) - permanentValue(b, statics))[0];
  // EDHREC cluster 402 — declining only gives the controller cards: tokens
  // enough go, then life to spare pays; anything else, they draw.
  if (atom.reward) {
    // EDHREC cluster 412 — a fresh permanent tapped beats a token for the controller.
    const tap = choices.find(c => c.kind === 'tapSubject');
    if (tap) return { kind: 'tapSubject', cardId: tap.cardId };
    const pay = choices.find(c => c.kind === 'payLife' || c.kind === 'takeDamage');
    const tokens = sacrifice && !sacrifice.cardId ? sacrificeable(state, seat, sacrifice.type, sacrifice.nontoken).filter(c => c.isToken) : [];
    if (sacrifice && tokens.length >= (sacrifice.n || 1)) return { kind: 'sacrifice', cardIds: tokens.slice(0, sacrifice.n || 1).map(c => c.instanceId) };
    if (pay && life - pay.n > 10) return { kind: pay.kind, n: pay.n };
    return { kind: 'loss' };
  }
  // EDHREC cluster 402 — several to sacrifice, or nontoken ones: the cheapest
  // ones, when the loss would leave too little life.
  if (sacrifice && (sacrifice.n > 1 || sacrifice.nontoken)) {
    if (life - loss > 10) return { kind: 'loss' };
    const pool = [...sacrificeable(state, seat, sacrifice.type, sacrifice.nontoken)].sort((a, b) => permanentValue(a, statics) - permanentValue(b, statics));
    return { kind: 'sacrifice', cardIds: pool.slice(0, sacrifice.n || 1).map(c => c.instanceId) };
  }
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
  // EDHREC cluster 402 — "Repeat this process six more times." (Professor Onyx's −8).
  if (atom.repeat?.times) return atom.repeat.times;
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
  // EDHREC cluster 555 — every player (Tomb of Annihilation's Veils of Fear).
  if (atom.who === 'eachPlayer') return apnapSort(state, liveSeats(state));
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
      const victims = (pick.cardIds || [pick.cardId]).map(id => findPermanent(state, id)?.card).filter(Boolean);
      victims.forEach(victim => muts.push({ type: 'MOVE_CARD', cardId: victim.instanceId, to: 'graveyard', sacrifice: true }));
      said.push(`${labelFor(pick.seat)} sacrifices ${victims.map(v => `"${v.name}"`).join(' and ') || 'nothing'}`);
    } else if (pick.kind === 'payLife') {
      muts.push({ type: 'CHANGE_LIFE', target: pick.seat, amount: -pick.n });
      said.push(`${labelFor(pick.seat)} pays ${pick.n} life`);
    } else if (pick.kind === 'takeDamage') {
      muts.push({ type: 'CHANGE_LIFE', target: pick.seat, amount: -pick.n, isDamage: true, sourceCard: source, sourceSide: item.controller });
      said.push(`${labelFor(pick.seat)} takes ${pick.n} damage`);
    } else if (pick.kind === 'tapSubject') {
      const held = subjectToTap(state, item, pick.seat);
      if (held) muts.push({ type: 'TAP_UNTAP_CARD', cardId: held.instanceId, tapped: true });
      said.push(`${labelFor(pick.seat)} ${held ? `taps "${held.name}"` : 'has nothing to tap'}`);
    } else if (p.atom.reward?.tokenMutation) {
      // EDHREC cluster 412 — the controller's token for the player who declined.
      muts.push({ ...p.atom.reward.tokenMutation, controller: item.controller });
      said.push(`${labelFor(pick.seat)} declines — ${rewardWords(p.atom.reward, item.controller, item)}`);
    } else if (p.atom.reward?.returnSubject) {
      // EDHREC cluster 403 — the card that died, still in its graveyard,
      // returns: to its owner's hand (Athreos), or under the controller with
      // its counters (Meathook Massacre II).
      const id = item.triggerContext?.subject?.instanceId;
      const yard = id ? seatsOf(state).find(s => (state[zoneKey(s, 'Graveyard')] || []).some(c => c.instanceId === id)) : null;
      if (yard) muts.push(p.atom.reward.returnSubject === 'hand' ? { type: 'MOVE_CARD', cardId: id, to: 'hand' }
        : { type: 'MOVE_CARD', cardId: id, to: 'battlefield', controller: item.controller, ...(p.atom.reward.entryCounters ? { entryCounters: { ...p.atom.reward.entryCounters } } : {}) });
      said.push(`${labelFor(pick.seat)} declines — ${yard ? rewardWords(p.atom.reward, item.controller, item) : 'the card has left its graveyard'}`);
    } else if (p.atom.reward) {
      // EDHREC cluster 402 — the controller draws for the player who declined.
      muts.push({ type: 'DRAW_CARDS', controller: item.controller, amount: p.atom.reward.draw });
      said.push(`${labelFor(pick.seat)} declines — ${labelFor(item.controller)} draws ${drawWords(p.atom.reward.draw)}`);
    } else {
      const amount = lossAmount(state, item, p.atom);
      muts.push(p.atom.damage ? { type: 'CHANGE_LIFE', target: pick.seat, amount: -p.atom.damage, isDamage: true, sourceCard: source, sourceSide: item.controller }
        : { type: 'CHANGE_LIFE', target: pick.seat, amount: -amount });
      said.push(`${labelFor(pick.seat)} ${p.atom.damage ? `takes ${p.atom.damage} damage` : `loses ${amount} life`}`);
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
      const loss = labelOf(walk.atom, choices.find(c => c.kind === 'loss')).toLowerCase();
      return { ...next, pendingResolutionChoice: request(item, { ...walk, stage: 'option', choices }, seat, {
        kind: 'options', choiceLabel: 'choice', min: 1, max: 1, labels: choices.map(c => labelOf(walk.atom, c)),
        choiceNote: `"${sourceOf(item).name}": ${walk.atom.reward ? rewardWords(walk.atom.reward, item.controller, item) : loss} unless you ${walk.atom.options.map(o => o.sacrificeTarget ? `sacrifice "${choices.find(c => c.cardId)?.name}"`
          : o.tapSubject ? `tap "${choices.find(c => c.kind === 'tapSubject')?.name}"`
          : o.discard ? `discard ${o.discard === 1 ? 'a card' : `${o.discard} cards`}` : o.payLife ? `pay ${o.payLife} life` : o.takeDamage ? `take ${o.takeDamage} damage` : `sacrifice ${sacrificeWords({ type: o.sacrifice, n: o.count, nontoken: o.nontoken })}`).join(' or ')}.${walk.rounds > 1 ? ` (${walk.round + 1} of ${walk.rounds})` : ''}` }) };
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
        ? hand(state, seat).some(c => c.instanceId === id) : sacrificeable(state, seat, p.option.type, p.option.nontoken).some(c => c.instanceId === id));
      if (p.option.kind === 'discard' && ids.length === p.option.n) return record({ kind: 'discard', n: p.option.n, cardIds: ids });
      if (p.option.kind === 'sacrifice' && new Set(ids).size === (p.option.n || 1)) return record({ kind: 'sacrifice', cardIds: [...new Set(ids)] });
      return advance(state, { ...p, stage: 'option' }, ctx);
    }
    const choice = (p.choices || [])[answer];
    if (!choice || choice.kind === 'loss') return record({ kind: 'loss' });
    // EDHREC cluster 412 — the named permanent tapped: nothing to pick, and it is not sacrificed.
    if (choice.kind === 'tapSubject') return record(subjectToTap(state, item, seat) ? { kind: 'tapSubject', cardId: choice.cardId } : { kind: 'loss' });
    // EDHREC cluster 400 — the one permanent named: no card to pick.
    if (choice.cardId) return record(findPermanent(state, choice.cardId) ? { kind: 'sacrifice', cardId: choice.cardId } : { kind: 'loss' });
    // EDHREC cluster 402 — life paid: nothing to pick either.
    if (choice.kind === 'payLife') return record(lifeOf(state, seat) >= choice.n ? { kind: 'payLife', n: choice.n } : { kind: 'loss' });
    if (choice.kind === 'takeDamage') return record({ kind: 'takeDamage', n: choice.n });
    const pool = choice.kind === 'discard' ? hand(state, seat) : sacrificeable(state, seat, choice.type, choice.nontoken);
    const need = choice.n || 1;
    if (pool.length < need) return advance(state, { ...p, stage: 'option' }, ctx);
    if (pool.length === need) return record(choice.kind === 'discard' ? { kind: 'discard', n: need, cardIds: pool.map(c => c.instanceId) } : { kind: 'sacrifice', cardIds: pool.map(c => c.instanceId) });
    return { ...state, pendingResolutionChoice: request(item, { ...p, stage: 'cards', option: choice }, seat, {
      kind: 'cards', cards: pool, min: need, max: need,
      prompt: choice.kind === 'discard' ? `Choose ${need === 1 ? 'a card' : `${need} cards`} to discard.` : `Choose ${sacrificeWords(choice)} to sacrifice.` }) };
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
