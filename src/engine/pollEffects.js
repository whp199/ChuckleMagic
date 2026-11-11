// EDHREC cluster 539 — what each poll's tally does, how an engine seat
// answers it, and what a human is asked (the walk is engine/polls.js).
//
// THE POLICIES are deterministic and read only what the seat may know: the
// board, the hand sizes, its own hand, and — for a public poll — the answers
// given before its own. Each is stated where it is written.
import { toMutations } from './abilities';
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { cardColors, COLOR_WORDS } from './colors';
import { permanentValue } from './sequencedTargets';
import { ownerOf } from './ownership';
import { policySearchMutation } from './searchPolicy';
import { spellManaValue } from './delayedMana';
import { apnapOrder, liveSeats, seatsOf, opponentsOf, zoneKey, labelFor } from './seats';

const sourceOf = item => item.card?.originalCard || item.card;
const mv = card => spellManaValue({ ...card, xValue: 0 });
const field = (state, seat) => (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut);
const hand = (state, seat) => state[zoneKey(seat, 'Hand')] || [];
const life = (state, seat) => Number(state[zoneKey(seat, 'Life')]) || 0;
const isType = (card, statics, type) => new RegExp(`\\b${type}\\b`, 'i').test(effectiveTypeLine(card, statics));
const isPermanentCard = card => /\b(?:artifact|creature|enchantment|land|planeswalker|battle)\b/i.test(card?.typeLine || '');
const powerOf = (state, card) => Number(effectiveStats(state, card).power) || 0;
const best = (cards, worth) => cards.reduce((top, c) => (top === null || worth(c) > worth(top) ? c : top), null);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// What a branch hands out, named for the policies.
const gift = branch => {
  if (branch.kind !== 'effects') return branch.kind;
  const e = branch.effects || [];
  if (e.some(a => a.kind === 'draw')) return 'card';
  if (e.some(a => a.kind === 'token' && a.subtype === 'Clue')) return 'clue';
  if (e.some(a => a.kind === 'token' && a.subtype === 'Treasure')) return 'mana';
  if (e.some(a => a.kind === 'token')) return 'body';
  return 'other';
};
const branchAt = (atom, kind) => atom.branches.findIndex(b => gift(b) === kind);
// What a seat would least like to hand an opponent, mildest first.
const GIVEN = ['clue', 'mana', 'body', 'card', 'other'];

// A word poll. Stated per shape:
//   * a vote that gives a permanent away (Expropriate): the controller votes
//     for the other word; another seat gives a permanent only while the most
//     expensive one it owns has mana value 2 or less, else the other word;
//   * a word that lends a creature (Seize the Spotlight): chosen by a seat
//     with no creature, or whose strongest has power 3 or less; else the
//     other word;
//   * reveals against hand puts (Selvala's Stampede): the controller votes
//     for a hand put while it holds more permanent cards of mana value 4 or
//     more than hand puts already voted, else for a reveal; another seat
//     votes for a hand put once the controller holds no more cards than hand
//     puts already voted (a wasted vote), else for a reveal;
//   * both players get the same (Master of Ceremonies): a card while the
//     seat holds fewer than four, else a Treasure while it has fewer than six
//     lands, else a creature token, else the first word;
//   * the controller alone gets it (Tivit): the controller takes a Treasure,
//     or a card or Clue while it holds two or fewer cards; another seat
//     votes for the mildest gift — a Clue, then a Treasure, a token, a card.
const wordPolicy = (state, item, atom, seat, seen) => {
  const controller = item.controller, statics = computeStatics(state), mine = seat === controller;
  const at = kind => branchAt(atom, kind), other = i => atom.branches.findIndex((_, j) => j !== i);
  if (at('takeOwned') >= 0) {
    const owned = seatsOf(state).flatMap(s => field(state, s).filter(c => ownerOf(c, s) === seat));
    return mine || owned.some(c => mv(c) > 2) ? other(at('takeOwned')) : at('takeOwned');
  }
  if (at('threaten') >= 0) {
    const creatures = field(state, seat).filter(c => isType(c, statics, 'creature'));
    return creatures.every(c => powerOf(state, c) <= 3) ? at('threaten') : other(at('threaten'));
  }
  if (at('handPuts') >= 0) {
    const puts = seen.filter(v => v.answer === at('handPuts')).length;
    if (mine) return hand(state, seat).filter(c => isPermanentCard(c) && mv(c) >= 4).length > puts ? at('handPuts') : at('revealCreatures');
    return hand(state, controller).length <= puts ? at('handPuts') : at('revealCreatures');
  }
  if (atom.branches.every(b => b.who === 'both')) {
    if (at('card') >= 0 && hand(state, seat).length < 4) return at('card');
    if (at('mana') >= 0 && field(state, seat).filter(c => isType(c, statics, 'land')).length < 6) return at('mana');
    return at('body') >= 0 ? at('body') : 0;
  }
  if (mine) {
    const cards = at('card') >= 0 ? at('card') : at('clue');
    if (cards >= 0 && hand(state, seat).length <= 2) return cards;
    return at('mana') >= 0 ? at('mana') : 0;
  }
  return atom.branches.reduce((pick, b, i) => (GIVEN.indexOf(gift(b)) < GIVEN.indexOf(gift(atom.branches[pick])) ? i : pick), 0);
};

/**
 * An engine seat's answer to a poll's question: the index of a word, color or
 * number (the number itself), the mana it pays, or the id of a permanent.
 *   * Wheel of Misfortune: one for each card its hand is short of seven,
 *     never a number that could kill it — a full hand names 0 and keeps it.
 *   * Prisoner's Dilemma: the only opponent chooses silence (4 rather than
 *     8); among several each snitches (0 or 8 rather than 4 or 12).
 *   * Selective Obliteration: the color that keeps the most of its own
 *     one-colored permanents, by value; white first on a tie.
 *   * Council's Judgment: the controller votes for the most valuable
 *     permanent in scope; another seat joins the leading vote that is not for
 *     a permanent of its own, else votes for the most valuable permanent it
 *     does not control, else for the least valuable of its own. An additional
 *     vote repeats the seat's first.
 *   * Consuming Tide: its most valuable nonland permanent.
 *   * Join forces: the controller pays all it can — no more cards than its
 *     library can give it, no more lands than its library holds basics;
 *     another seat pays nothing (the effect is shared, the mana is its own).
 */
export const pollPolicy = (state, item, atom, q, seen, choices) => {
  const seat = q.seat, controller = item.controller, statics = computeStatics(state);
  const worth = c => permanentValue(c, statics);
  switch (atom.outcome) {
    case 'misfortune':
      return Math.max(0, Math.min(7 - hand(state, seat).length, life(state, seat) - 1, choices.labels.length - 1));
    case 'dilemma':
      return opponentsOf(state, controller).length === 1 ? 0 : 1;
    case 'exileOffColor': {
      const kept = word => field(state, seat).filter(c => { const colors = cardColors(c, statics); return colors.size === 1 && colors.has(word); })
        .reduce((n, c) => n + 1 + worth(c), 0);
      return COLOR_WORDS.reduce((pick, word, i) => (kept(word) > kept(COLOR_WORDS[pick]) ? i : pick), 0);
    }
    case 'exileMostVotes': {
      const cards = choices.cards, own = c => field(state, seat).some(o => o.instanceId === c.instanceId);
      const again = seen.filter(v => v.seat === seat && cards.some(c => c.instanceId === v.answer)).at(-1);
      if (again) return again.answer;
      if (seat !== controller) {
        const tally = id => seen.filter(v => v.answer === id).length;
        const led = best(cards.filter(c => !own(c) && tally(c.instanceId) > 0), c => tally(c.instanceId));
        if (led) return led.instanceId;
      }
      const others = cards.filter(c => !own(c));
      return (others.length ? best(others, worth) : best(cards, c => -worth(c))).instanceId;
    }
    case 'bounceUnchosen':
      return best(choices.cards, worth).instanceId;
    case 'joinDraw': case 'joinSearch': {
      if (seat !== controller) return 0;
      const library = state[zoneKey(seat, 'Library')] || [], paid = seen.reduce((n, v) => n + (v.answer || 0), 0);
      const room = atom.outcome === 'joinDraw' ? library.length - 1 : library.filter(c => /\bbasic\b/i.test(c.typeLine || '') && /\bland\b/i.test(c.typeLine || '')).length;
      return Math.max(0, Math.min(choices.labels.length - 1, room - paid));
    }
    default:
      return wordPolicy(state, item, atom, seat, seen);
  }
};

/**
 * The permanent an engine seat takes in the second stage: the creature with
 * the greatest power to borrow; to keep, the most valuable permanent the
 * voter owns that the seat does not already control.
 */
export const pollPickPolicy = (state, item, q, cards) => {
  const statics = computeStatics(state);
  if (q.pick === 'threaten') return best(cards, c => powerOf(state, c) * 100 + permanentValue(c, statics)).instanceId;
  const mine = c => field(state, item.controller).some(o => o.instanceId === c.instanceId);
  return best(cards, c => permanentValue(c, statics) - (mine(c) ? 1000 : 0)).instanceId;
};

/** The question a human is asked, in words. */
export const pollQuestion = (item, p, q) => {
  const atom = p.atom, name = `"${sourceOf(item).name}"`, verb = atom.vote ? 'vote for' : 'choose';
  const more = q.extra ? ' This is an additional vote — you may cast none.' : '';
  if (q.pick === 'threaten') return `${name}: choose a creature ${labelFor(q.targetSeat)} controls — you gain control of it until end of turn, untap it, and it gains haste.`;
  if (q.pick === 'takeOwned') return `${name}: choose a permanent ${labelFor(q.targetSeat)} owns — you gain control of it.`;
  switch (atom.outcome) {
    case 'misfortune': return `${name}: secretly choose a number. It deals damage equal to the highest number to each player who chose it; each player who didn't choose the lowest discards their hand, then draws ${atom.draw === 7 ? 'seven' : atom.draw}. No choice is shown until all are made.`;
    case 'dilemma': return `${name}: secretly choose ${atom.options[0]} or ${atom.options[1]}. All ${atom.options[0]}: ${atom.damage.allFirst} damage to each opponent. All ${atom.options[1]}: ${atom.damage.allSecond} to each. Otherwise ${atom.damage.mixedFirst} to each who chose ${atom.options[0]}. No choice is shown until all are made.`;
    case 'exileOffColor': return `${name}: choose a color. Each permanent is exiled unless it's colorless or it's only the color its controller chose.`;
    case 'exileMostVotes': return `${name}: vote for a nonland permanent ${q.seat === item.controller ? "you don't" : `${labelFor(item.controller)} doesn't`} control. Each permanent with the most votes or tied for most votes is exiled.${more}`;
    case 'bounceUnchosen': return `${name}: choose a nonland permanent you control. Every nonland permanent not chosen returns to its owner's hand.`;
    case 'joinDraw': return `${name}: you may pay any amount of mana. Each player draws a card for each mana paid in total.`;
    case 'joinSearch': return `${name}: you may pay any amount of mana. Each player searches for up to that many basic land cards in total and puts them onto the battlefield tapped.`;
    default: return `${name}: ${verb} ${atom.options.slice(0, -1).join(', ')} or ${atom.options.at(-1)}.${more}`;
  }
};

// One branch's mutations, read against the board as its turn comes.
const branchStep = (item, p, votes, branch, index) => state => {
  const controller = item.controller, source = sourceOf(item), name = source.name;
  const cast = votes.filter(v => v.answer === index);
  const emit = seat => toMutations({ kind: 'spell', effects: branch.effects }, { controller: seat, sourceCard: source, state });
  const picked = kind => p.picks.filter(k => k.pick === kind).map(k => k.cardId);
  switch (branch.kind) {
    case 'effects': return cast.flatMap(v => (branch.who === 'both' ? [...emit(controller), ...emit(v.seat)] : emit(controller)));
    case 'threaten': return picked('threaten').map(cardId => ({ type: 'GAIN_CONTROL', cardId, controller, untap: true, haste: true, duration: 'endOfTurn' }));
    case 'takeOwned': return picked('takeOwned').map(cardId => ({ type: 'GAIN_CONTROL', cardId, controller }));
    case 'handPuts': return cast.length ? [{ type: 'MODE_PICK', controller, from: 'hand', to: 'battlefield', types: ['permanent'], min: 0, max: cast.length, sourceName: name }] : [];
    case 'revealCreatures': {
      // "Reveal cards from the top of your library until you reveal a creature
      // card for each vote. Put those creature cards onto the battlefield,
      // then shuffle the rest into your library."
      // With no such vote nothing is revealed, and the library is still
      // shuffled (CR 701.20d: a shuffle of no cards into it is a shuffle).
      if (!cast.length) return [{ type: 'SHUFFLE_LIBRARY', controller }];
      const library = state[zoneKey(controller, 'Library')] || [];
      let hits = 0, cut = library.length;
      for (let i = 0; i < library.length; i++) if (/\bcreature\b/i.test(library[i].typeLine || '') && ++hits === cast.length) { cut = i + 1; break; }
      const revealed = library.slice(0, cut), creatures = revealed.filter(c => /\bcreature\b/i.test(c.typeLine || ''));
      return [{ type: 'LOG_MESSAGE', message: `[${item.card?.isTrigger ? 'Ability/Trigger' : 'Spell'}] "${name}": ${labelFor(controller)} reveals ${revealed.length ? revealed.map(c => `"${c.name}"`).join(', ') : 'nothing'}${hits < cast.length ? ` — only ${plural(hits, 'creature card')} in the whole library` : ''}.` },
        ...creatures.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller })),
        { type: 'SHUFFLE_LIBRARY', controller }];
    }
    default: return [];
  }
};

/**
 * The effect, as steps in order: a list of mutations, or a function of the
 * board the step before it left (a count read after a bounce, a library read
 * as the reveal happens).
 */
export const pollMutations = (item, p, votes) => {
  const atom = p.atom, controller = item.controller, source = sourceOf(item), name = source.name;
  const tag = item.card?.isTrigger || item.card?.isAbility ? 'Ability/Trigger' : 'Spell';
  const note = message => ({ type: 'LOG_MESSAGE', message: `[${tag}] "${name}": ${message}` });
  const damage = (seat, n) => ({ type: 'CHANGE_LIFE', target: seat, amount: -n, isDamage: true, sourceCard: source, sourceSide: controller });
  switch (atom.outcome) {
    case 'misfortune': {
      if (!votes.length) return [];
      const high = Math.max(...votes.map(v => v.answer)), low = Math.min(...votes.map(v => v.answer));
      const renew = votes.filter(v => v.answer !== low).map(v => v.seat);
      return [[note(`the highest number is ${high}, the lowest ${low}.`),
        ...(high > 0 ? votes.filter(v => v.answer === high).map(v => damage(v.seat, high)) : []),
        ...(renew.length ? [{ type: 'DISCARD_HANDS', subjects: renew.map(seat => ({ controller: seat })) }, ...renew.map(seat => ({ type: 'DRAW_CARDS', controller: seat, amount: atom.draw }))] : [])]];
    }
    case 'dilemma': {
      const first = votes.filter(v => v.answer === 0), second = votes.filter(v => v.answer === 1);
      if (!votes.length) return [];
      const [hit, n] = !second.length ? [votes, atom.damage.allFirst] : !first.length ? [votes, atom.damage.allSecond] : [first, atom.damage.mixedFirst];
      return [hit.map(v => damage(v.seat, n))];
    }
    case 'exileOffColor': return [state => {
      const statics = computeStatics(state), chosen = seat => COLOR_WORDS[votes.find(v => v.seat === seat)?.answer];
      const ids = liveSeats(state).flatMap(seat => field(state, seat).filter(c => { const colors = cardColors(c, statics); return colors.size > 1 || (colors.size === 1 && !colors.has(chosen(seat))); }))
        .map(c => c.instanceId);
      return ids.length ? [{ type: 'DESTROY_ALL', filter: { cardIds: ids, side: 'both' }, exile: true }] : [note('no permanent is exiled.')];
    }];
    case 'exileMostVotes': {
      const tally = id => votes.filter(v => v.answer === id).length, most = Math.max(0, ...votes.map(v => tally(v.answer)));
      const ids = [...new Set(votes.filter(v => tally(v.answer) === most).map(v => v.answer))];
      return [ids.length ? [{ type: 'DESTROY_ALL', filter: { cardIds: ids, side: 'both' }, exile: true }] : [note('no vote was cast.')]];
    }
    case 'bounceUnchosen': return [state => {
      const statics = computeStatics(state), kept = new Set(votes.map(v => v.answer));
      const ids = liveSeats(state).flatMap(seat => field(state, seat).filter(c => !isType(c, statics, 'land') && !kept.has(c.instanceId))).map(c => c.instanceId);
      return ids.length ? [{ type: 'BOUNCE_ALL', filter: { side: 'both', cardIds: ids } }] : [];
    }, state => {
      const more = opponentsOf(state, controller).filter(seat => hand(state, seat).length > hand(state, controller).length).length;
      return [note(`${plural(more, 'opponent')} ${more === 1 ? 'has' : 'have'} more cards in hand than ${labelFor(controller)}.`), ...(more ? [{ type: 'DRAW_CARDS', controller, amount: more }] : [])];
    }];
    case 'joinDraw': case 'joinSearch': return [state => {
      const total = votes.reduce((n, v) => n + (v.answer || 0), 0);
      const said = note(`${total} mana paid in total.`);
      if (atom.outcome === 'joinDraw') return [said, ...(total ? apnapOrder(state).map(seat => ({ type: 'DRAW_CARDS', controller: seat, amount: total })) : [])];
      // "Up to X": nothing to find at X = 0, and each library is still shuffled.
      return [said, ...apnapOrder(state).map(seat => (total ? { ...policySearchMutation(seat, { filter: { types: ['land'], basicOnly: true }, destination: 'battlefield', tapped: true, amount: total }, name), ask: true }
        : { type: 'SHUFFLE_LIBRARY', controller: seat }))];
    }];
    default: return atom.branches.map((branch, i) => branchStep(item, p, votes, branch, i));
  }
};
