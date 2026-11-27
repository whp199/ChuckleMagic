// 0.96.0 — who speaks at Brew Night, and who only looks
// (services/hangoutDirector.js).
//
// Three guests see everything the player does. The director is what keeps
// that from costing three model calls a click and what keeps the two guests
// who were not spoken to from turning into furniture: every event gets a look
// from EVERY guest, worked out from their taste for nothing, and a line from
// at most one of them, with at most one muttered aside. What is pinned here,
// on the real cards of the black-green pool:
//
//   - every guest reacts to every kind of event, and the reaction is their
//     own score for the card and nobody else's: Liliana nods at Animate Dead
//     and Saheeli does not;
//   - a turned card, an add and a cut never cost a line; a pack costs one,
//     and only once its last card is face up;
//   - the lead is the guest who was named, else the guest whose kind of thing
//     this is (Nissa for ramp, Jace for card draw, and never the guest who is
//     sulking at the brief), else whoever has been quiet longest — and never
//     a muted guest, or a persona the roster no longer holds;
//   - the table is dealt what the beat is about, and is not dealt again while
//     cards a guest could still offer are lying on it;
//   - an aside comes only from a guest who likes the card a good deal LESS
//     than the guest holding it up and would cross it, and then not again for
//     two beats that had a line in them;
//   - a tick or a cross is the same opinion as the nod or the shake;
//   - a ten-dollar pull is everybody's moment, whatever their taste;
//   - the pacer does nothing until a provider says "slow down", then holds
//     calls twelve seconds apart — and never paces the player's own server.
//
// PURE module, plain tests. Every room here is frozen all the way down:
// nothing in the director may write to what it is handed.

import { describe, it, expect } from 'vitest';
import {
  ASIDE_COOLDOWN_BEATS, ASIDE_GAP, BEAT_EVENTS, PACED_GAP_MS, SPEAKING_EVENTS, SPREAD_WORTH_KEEPING,
  asksOutside, declinesRuleZero, cardFinder, createPacer, guestReaction, liveSpread, localVotes, pickAside, planBeat, sameAsk, seatCheck, talksRuleZero,
  wantedSpread
} from '../hangoutDirector';
import { FEELING_AT, TASTE, feelingFor, moodFor, scoreCard, tasteOf } from '../hangoutTaste';
import { BIG_PULL_USD, deckCount, largestGap, skeletonFor } from '../deckRules';
import { admitCard, parseWish } from '../hangoutConstraints';
import { matchesTheme, roleOf } from '../cardQuery';
import { OPPONENTS, getOpponent, normalizePersona } from '../opponents';
import { FEELINGS, MOODS } from '../hangoutTypes';
import { isLand, priceOf } from '../cardCatalogue';
import { fixtureCard, fixtureWithin } from './hangout-fixture';

const frozen = (value) => {
  if (value && typeof value === 'object' && !(value instanceof RegExp) && !Object.isFrozen(value)) {
    Object.values(value).forEach(frozen);
    Object.freeze(value);
  }
  return value;
};

/** One real card by its full or front-face name, frozen. */
const card = (name) => frozen(fixtureCard(name));
const cards = (...names) => names.map(card);

/** The seven, by id, as the screen hands them over. */
const PERSONAS = frozen(Object.fromEntries(OPPONENTS.map(persona => [persona.id, persona])));

const rule = (kind, params = {}, by = 'brief') => ({ kind, params, by });
const said = (from, beat, kind = 'say', text = 'A line.') => ({ id: `${from}-${beat}-${kind}`, beat, from, to: null, kind, text, cardIds: [] });
const offerOf = (by, kind, one, more = {}) => ({
  id: `offer-${by}-${kind}-${one?.id || ''}`, beat: 1, by, kind, cardId: one ? one.id : null, rule: null, name: null,
  why: '', role: null, votes: {}, status: 'open', refusal: null, ...more
});

/** A spread of the cards given, c1 upward; the cards in `fresh` carry the deep-cut mark. */
const spreadOf = (dealt, { ask = null, source = 'scryfall', fresh = [] } = {}) => ({
  id: 'spread-1', beat: 1, ask, source,
  cards: dealt.map((one, i) => ({ ref: `c${i + 1}`, cardId: one.id, fresh: fresh.includes(one) }))
});

/**
 * A room as the reducer would hold it. `main` items are a card (filed under
 * the role its own words give it) or `[card, qty, role]`; `spread` is the
 * list of cards lying on the table (with `ask`, what they were dealt for, and
 * `fresh`, the ones marked as deep cuts); `known` are cards the room has
 * learnt and nothing else refers to.
 */
const roomOf = ({
  guests = ['liliana', 'jace', 'nissa'], commander = null, main = [], rules = [], title = '', spread = null, ask = null, fresh = [],
  packs = [], transcript = [], offers = [], dislikes = [], known = [], beat = 3, pool = []
} = {}) => {
  const held = {};
  const keep = (one) => {
    held[one.id] = one;
    return one.id;
  };
  known.forEach(keep);
  const entries = main.map((item) => {
    const [one, qty = 1, role = roleOf(one)] = Array.isArray(item) ? item : [item];
    return { cardId: keep(one), qty, role, by: 'player', why: '', beat: 0 };
  });
  const dealt = spread ? spreadOf(spread, { ask, fresh }) : null;
  (spread || []).forEach(keep);
  return frozen({
    v: 1, id: 'room-1', seed: 7, createdAt: '2026-11-27T00:00:00.000Z', updatedAt: '2026-11-27T00:00:00.000Z', beat, view: 'packs',
    guests,
    brief: { title, constraints: rules, exceptions: [], probe: { state: 'idle', commanders: null, cards: null } },
    cards: held, packs, pool, spread: dealt,
    deck: { name: '', commanderId: commander ? keep(commander) : null, backgroundId: null, entries },
    maybe: [], offers, transcript, wishes: [],
    steer: { likes: [], dislikes, rankFloor: 0 },
    ai: { calls: 0, cap: 60, scripted: false, fails: {}, demoted: [] },
    refusal: null, undo: [], saved: null
  });
};

const packOf = (id, dealt, revealed = dealt.length) => ({
  id, kind: 'brew', label: 'Brew pack', by: null, setCode: null, seed: 1,
  slots: dealt.map(one => ({ cardId: one.id, slot: 'theme' })), revealed
});

const MEREN = card('Meren of Clan Nel Toth');
const ANIMATE_DEAD = card('Animate Dead');
const COUNTERSPELL = card('Counterspell');
const CULTIVATE = card('Cultivate');
const REANIMATE = card('Reanimate');
const AYARA = card('Ayara, First of Locthwain');
const RIFT = card('Cyclonic Rift');
const SHEOLDRED = card('Sheoldred, the Apocalypse');

/** Three cards none of Liliana, Jace or Nissa would hold up. */
const DULL = cards('Lightning Greaves', 'Basilica Stalker', 'Champion of Rhonas');

/** The black-green pool, most played first. */
const POOL = frozen(fixtureWithin(['B', 'G']));
const ofRole = (role) => POOL.filter(one => roleOf(one) === role && one.id !== MEREN.id);

const plan = (room, event, options = {}) => planBeat(room, event, { personas: PERSONAS, ...options });
const reactionOf = (planned, id) => planned.reactions.find(reaction => reaction.guestId === id);
const scoreFor = (one, id, room) => scoreCard(one, tasteOf(PERSONAS[id]), room);

describe('the numbers the director keeps', () => {
  it('lets six kinds of event cost a line and four go by in silence', () => {
    expect(BEAT_EVENTS).toEqual(['greet', 'brief', 'message', 'pack', 'flip', 'crown', 'ask', 'add', 'cut', 'finish']);
    expect(SPEAKING_EVENTS).toEqual(['brief', 'message', 'pack', 'crown', 'ask', 'finish']);
    expect(SPEAKING_EVENTS.every(kind => BEAT_EVENTS.includes(kind))).toBe(true);
    expect(Object.isFrozen(BEAT_EVENTS) && Object.isFrozen(SPEAKING_EVENTS)).toBe(true);
  });

  it('asks for a gap of .35 and two beats between asides, and paces calls twelve seconds apart', () => {
    expect([ASIDE_GAP, ASIDE_COOLDOWN_BEATS, PACED_GAP_MS, SPREAD_WORTH_KEEPING]).toEqual([0.35, 2, 12000, 3]);
  });
});

describe('planBeat — every guest looks', () => {
  it('gives every guest at the table one reaction to every kind of event, in seating order', () => {
    const room = roomOf({ commander: MEREN, known: [ANIMATE_DEAD], packs: [packOf('p1', [ANIMATE_DEAD])] });
    for (const kind of BEAT_EVENTS) {
      const { reactions } = plan(room, { kind, cardId: ANIMATE_DEAD.id, text: 'more ramp', role: 'ramp' });
      expect(reactions.map(reaction => reaction.guestId), kind).toEqual(['liliana', 'jace', 'nissa']);
      for (const reaction of reactions) {
        expect(Object.keys(reaction).sort(), kind).toEqual(['cardId', 'feeling', 'guestId', 'mood']);
        expect(MOODS, kind).toContain(reaction.mood);
        expect([...FEELINGS, null], kind).toContain(reaction.feeling);
      }
    }
  });

  it('makes a turned card each guest\'s own score for it and nobody else\'s', () => {
    const room = roomOf({ guests: ['liliana', 'jace', 'saheeli'], commander: MEREN, known: [ANIMATE_DEAD] });
    const planned = plan(room, { kind: 'flip', cardId: ANIMATE_DEAD.id });
    for (const id of room.guests) {
      const score = scoreFor(ANIMATE_DEAD, id, room);
      expect(reactionOf(planned, id), id).toEqual({ guestId: id, cardId: ANIMATE_DEAD.id, feeling: feelingFor(score), mood: moodFor(score) });
    }
    // Reanimation is Liliana's favourite thing a card can do, and nothing to the other two.
    expect(reactionOf(planned, 'liliana')).toMatchObject({ feeling: 'love', mood: 'keen' });
    expect(reactionOf(planned, 'jace')).toMatchObject({ feeling: 'meh', mood: 'idle' });
    expect(reactionOf(planned, 'saheeli')).toMatchObject({ feeling: 'meh', mood: 'idle' });
  });

  it('reads the deck into the look: a ramp spell is wanted less once the ramp row is full', () => {
    const empty = roomOf({ guests: ['jace'], commander: MEREN, known: [CULTIVATE] });
    const full = roomOf({ guests: ['jace'], commander: MEREN, known: [CULTIVATE], main: ofRole('ramp').filter(one => one.id !== CULTIVATE.id).slice(0, 12) });
    expect(reactionOf(plan(empty, { kind: 'flip', cardId: CULTIVATE.id }), 'jace').feeling).toBe('want');
    expect(reactionOf(plan(full, { kind: 'flip', cardId: CULTIVATE.id }), 'jace').feeling).toBe('meh');
  });

  it('shrugs at a card the room holds no record of', () => {
    const planned = plan(roomOf({ commander: MEREN }), { kind: 'flip', cardId: 'not-a-card-the-room-knows' });
    for (const reaction of planned.reactions) {
      expect(reaction).toMatchObject({ cardId: 'not-a-card-the-room-knows', feeling: 'meh', mood: 'idle' });
    }
    expect(planned.bigPull).toBeNull();
  });

  it('has each guest look at their own favourite when a whole pack is in view', () => {
    const dealt = [ANIMATE_DEAD, COUNTERSPELL, CULTIVATE];
    const room = roomOf({ commander: MEREN, known: dealt, packs: [packOf('p1', dealt)] });
    const planned = plan(room, { kind: 'pack', cardIds: dealt.map(one => one.id) });
    expect(reactionOf(planned, 'liliana')).toMatchObject({ cardId: ANIMATE_DEAD.id, feeling: 'love' });
    expect(reactionOf(planned, 'jace')).toMatchObject({ cardId: COUNTERSPELL.id, feeling: 'love' });
    expect(reactionOf(planned, 'nissa')).toMatchObject({ cardId: CULTIVATE.id, feeling: 'love' });
    for (const id of room.guests) {
      expect(reactionOf(planned, id).mood, id).toBe(moodFor(dealt.map(one => scoreFor(one, id, room))));
    }
    expect(planned.bigPull).toBeNull();
  });

  it('turns the look round for a cut: the guest who loved the card minds, the one who never wanted it does not', () => {
    const room = roomOf({ guests: ['liliana', 'jace', 'saheeli'], commander: MEREN, known: [ANIMATE_DEAD] });
    const planned = plan(room, { kind: 'cut', cardId: ANIMATE_DEAD.id });
    expect(reactionOf(planned, 'liliana')).toMatchObject({ cardId: ANIMATE_DEAD.id, feeling: 'nope', mood: 'sour' });
    expect(reactionOf(planned, 'jace')).toMatchObject({ feeling: 'meh', mood: 'idle' });
    // Saheeli scores it a little below nothing, so losing it is a small gain.
    expect(scoreFor(ANIMATE_DEAD, 'saheeli', room)).toBeLessThan(-FEELING_AT.want);
    expect(reactionOf(planned, 'saheeli')).toMatchObject({ feeling: 'want', mood: 'keen' });
    expect(planned.speaks).toBe(false);
  });

  it('takes a guest\'s view of a whole finished deck for the verdict, by taste alone', () => {
    const room = roomOf({ guests: ['liliana', 'chandra'], commander: MEREN, main: cards('Animate Dead', 'Reanimate', 'Dread Return', 'Victimize') });
    const planned = plan(room, { kind: 'finish' });
    for (const id of room.guests) {
      const scores = [MEREN, ...cards('Animate Dead', 'Reanimate', 'Dread Return', 'Victimize')].map(one => scoreCard(one, tasteOf(PERSONAS[id])));
      expect(reactionOf(planned, id)).toEqual({ guestId: id, cardId: null, feeling: null, mood: moodFor(scores) });
    }
    expect(reactionOf(planned, 'liliana').mood).toBe('keen');
    expect(reactionOf(planned, 'chandra').mood).toBe('idle');
    // What a deck still needs is no part of a verdict on it. In a deck of
    // three ramp spells Jace wants a fourth; he has no feelings about the three.
    const ramped = roomOf({ guests: ['jace'], commander: MEREN, main: cards('Cultivate', 'Llanowar Elves', 'Rampant Growth') });
    expect(scoreFor(card('Farseek'), 'jace', ramped)).toBeGreaterThanOrEqual(FEELING_AT.want);
    expect(reactionOf(plan(ramped, { kind: 'finish' }), 'jace').mood).toBe('idle');
  });

  it('lets a brief move a guest too: Liliana warms to a graveyard deck and sours on a lifegain one', () => {
    const graveyard = roomOf({ rules: [rule('theme', { key: 'graveyard', goal: 20 })] });
    const lifegain = roomOf({ rules: [rule('theme', { key: 'lifegain', goal: 20 })] });
    expect(reactionOf(plan(graveyard, { kind: 'brief' }), 'liliana')).toEqual({ guestId: 'liliana', cardId: null, feeling: null, mood: 'keen' });
    expect(reactionOf(plan(lifegain, { kind: 'brief' }), 'liliana').mood).toBe('sour');
    // Neither is Jace's business either way.
    expect(reactionOf(plan(graveyard, { kind: 'brief' }), 'jace').mood).toBe('idle');
    expect(reactionOf(plan(lifegain, { kind: 'brief' }), 'jace').mood).toBe('idle');
  });

  it('leaves a guest in the mood the table has them in when an event gives them nothing new to look at', () => {
    const room = roomOf({ guests: ['liliana', 'chandra'], commander: MEREN, spread: cards('Animate Dead', 'Victimize', 'Dread Return') });
    // Liliana likes what is lying on the table; Chandra has no use for any of it.
    for (const event of [{ kind: 'message', text: 'hello' }, { kind: 'ask', role: 'ramp' }, { kind: 'greet' }, { kind: 'brief' }]) {
      const planned = plan(room, event);
      expect(reactionOf(planned, 'liliana'), event.kind).toEqual({ guestId: 'liliana', cardId: null, feeling: null, mood: 'keen' });
      expect(reactionOf(planned, 'chandra').mood, event.kind).toBe('idle');
    }
    // With the table bare there is nothing to be keen about.
    const bare = roomOf({ guests: ['liliana', 'chandra'], commander: MEREN });
    expect(reactionOf(plan(bare, { kind: 'message', text: 'hello' }), 'liliana').mood).toBe('idle');
  });

  it('takes a mood from the whole view, not from the favourite alone', () => {
    // One card Chandra wants between two she would cross: wary, not keen.
    const mixed = cards('Lightning Greaves', 'Counterspell', 'Arcane Denial');
    const room = roomOf({ guests: ['chandra'], commander: MEREN, known: mixed });
    expect(mixed.map(one => feelingFor(scoreFor(one, 'chandra', room)))).toEqual(['want', 'nope', 'nope']);
    expect(reactionOf(plan(room, { kind: 'pack', cardIds: mixed.map(one => one.id) }), 'chandra')).toEqual({ guestId: 'chandra', cardId: mixed[0].id, feeling: 'want', mood: 'wary' });
  });

  it('answers for one guest exactly as it answers for the table', () => {
    const dealt = [ANIMATE_DEAD, COUNTERSPELL, CULTIVATE];
    const room = roomOf({ commander: MEREN, known: [...dealt, REANIMATE], packs: [packOf('p1', dealt)], rules: [rule('theme', { key: 'graveyard' })] });
    const events = [
      { kind: 'flip', cardId: REANIMATE.id }, { kind: 'pack', cardIds: dealt.map(one => one.id) }, { kind: 'cut', cardId: CULTIVATE.id },
      { kind: 'brief' }, { kind: 'ask', role: 'draw' }, { kind: 'message', text: 'weirder' }, { kind: 'finish' }, { kind: 'greet' }
    ];
    for (const event of events) {
      const planned = plan(room, event);
      for (const id of room.guests) {
        const { guestId, ...look } = reactionOf(planned, id);
        expect(guestReaction(room, event, PERSONAS[id]), `${event.kind} ${guestId}`).toEqual(look);
      }
    }
    // A built-in may be named by its id alone.
    expect(guestReaction(room, events[0], 'liliana')).toEqual(guestReaction(room, events[0], PERSONAS.liliana));
  });
});

describe('planBeat — a big pull is everybody\'s', () => {
  it('names a turned card worth ten dollars or more, and no card worth less', () => {
    expect(BIG_PULL_USD).toBe(10);
    expect(priceOf(REANIMATE)).toBeGreaterThanOrEqual(BIG_PULL_USD);
    expect(priceOf(AYARA)).toBeLessThan(BIG_PULL_USD);
    const room = roomOf({ guests: ['liliana', 'jace', 'elspeth'], commander: MEREN, known: [REANIMATE, AYARA] });
    expect(plan(room, { kind: 'flip', cardId: REANIMATE.id }).bigPull).toEqual({ cardId: REANIMATE.id, usd: priceOf(REANIMATE) });
    expect(plan(room, { kind: 'flip', cardId: AYARA.id }).bigPull).toBeNull();
  });

  it('lifts every guest to at least \'want\' for it, and to \'love\' where they like the card anyway', () => {
    const room = roomOf({ guests: ['liliana', 'jace', 'chandra'], commander: MEREN, known: [REANIMATE] });
    const planned = plan(room, { kind: 'flip', cardId: REANIMATE.id });
    // By taste alone only Liliana wants it: the other two shrug.
    expect(room.guests.map(id => feelingFor(scoreFor(REANIMATE, id, room)))).toEqual(['love', 'meh', 'meh']);
    expect(reactionOf(planned, 'liliana')).toEqual({ guestId: 'liliana', cardId: REANIMATE.id, feeling: 'love', mood: 'keen' });
    expect(reactionOf(planned, 'jace')).toEqual({ guestId: 'jace', cardId: REANIMATE.id, feeling: 'want', mood: 'amused' });
    expect(reactionOf(planned, 'chandra')).toEqual({ guestId: 'chandra', cardId: REANIMATE.id, feeling: 'want', mood: 'amused' });
  });

  it('leaves a card under ten dollars to each guest\'s taste, crosses and all', () => {
    const room = roomOf({ guests: ['liliana', 'elspeth'], commander: MEREN, known: [AYARA] });
    const planned = plan(room, { kind: 'flip', cardId: AYARA.id });
    expect(reactionOf(planned, 'liliana').feeling).toBe('love');
    // She does not spend her own soldiers.
    expect(reactionOf(planned, 'elspeth')).toMatchObject({ feeling: 'nope', mood: 'sour' });
  });

  it('names the dearest card of a pack, and turns every guest toward it', () => {
    const dealt = [ANIMATE_DEAD, REANIMATE, RIFT, CULTIVATE];
    const room = roomOf({ commander: MEREN, known: dealt, packs: [packOf('p1', dealt)] });
    const planned = plan(room, { kind: 'pack', cardIds: dealt.map(one => one.id) });
    expect(planned.bigPull).toEqual({ cardId: RIFT.id, usd: priceOf(RIFT) });
    for (const reaction of planned.reactions) {
      expect(reaction.cardId).toBe(RIFT.id);
      expect(['want', 'love']).toContain(reaction.feeling);
    }
    // The pull does not choose the lead: that is still the best taste match
    // in the pack, and nobody at this table wants anything more than Nissa
    // wants Cultivate.
    const favourite = (id) => Math.max(...dealt.map(one => scoreFor(one, id, room)));
    expect(room.guests.map(favourite).indexOf(Math.max(...room.guests.map(favourite)))).toBe(room.guests.indexOf('nissa'));
    expect(planned.lead).toBe('nissa');
  });

  it('makes no noise about a dear card that was added or crowned rather than turned', () => {
    const room = roomOf({ commander: MEREN, known: [SHEOLDRED] });
    for (const kind of ['add', 'cut', 'crown']) {
      expect(plan(room, { kind, cardId: SHEOLDRED.id }).bigPull, kind).toBeNull();
    }
  });

  it('does not count a card with no price on record as a pull', () => {
    const unpriced = card('Chaos Warp');
    expect(priceOf(unpriced)).toBeNull();
    expect(plan(roomOf({ known: [unpriced] }), { kind: 'flip', cardId: unpriced.id }).bigPull).toBeNull();
  });
});

describe('planBeat — who is at the table', () => {
  it('seats the roster\'s own planeswalkers when no personas are handed over', () => {
    const room = roomOf({ commander: MEREN, known: [ANIMATE_DEAD] });
    expect(planBeat(room, { kind: 'flip', cardId: ANIMATE_DEAD.id })).toEqual(plan(room, { kind: 'flip', cardId: ANIMATE_DEAD.id }));
  });

  it('never seats a guest whose persona is missing, or is somebody else\'s record', () => {
    const room = roomOf({ guests: ['custom-gone', 'liliana'], known: [ANIMATE_DEAD] });
    // The roster answers an id it does not know with its default persona.
    expect(getOpponent('custom-gone').id).not.toBe('custom-gone');
    for (const personas of [undefined, PERSONAS, { ...PERSONAS, 'custom-gone': getOpponent('custom-gone') }]) {
      const planned = planBeat(room, { kind: 'message', text: 'hello', to: 'custom-gone' }, { personas });
      expect(planned.reactions.map(reaction => reaction.guestId)).toEqual(['liliana']);
      expect(planned.lead).toBe('liliana');
    }
  });

  it('seats a persona the player wrote, with the taste read off its record', () => {
    const necromancer = frozen(normalizePersona({ name: 'Morwen Vale', style: 'Reanimator', description: 'She raises the dead and hates lifegain.' }));
    const room = roomOf({ guests: [necromancer.id, 'jace'], commander: MEREN, known: [ANIMATE_DEAD] });
    const planned = planBeat(room, { kind: 'flip', cardId: ANIMATE_DEAD.id }, { personas: { ...PERSONAS, [necromancer.id]: necromancer } });
    expect(reactionOf(planned, necromancer.id).feeling).toBe(feelingFor(scoreCard(ANIMATE_DEAD, tasteOf(necromancer), room)));
    expect(['want', 'love']).toContain(reactionOf(planned, necromancer.id).feeling);
  });

  it('counts a guest once however often the room lists them, and reads a room with no guests as an empty table', () => {
    const twice = roomOf({ guests: ['liliana', 'liliana', 'jace'] });
    expect(plan(twice, { kind: 'greet' }).reactions.map(reaction => reaction.guestId)).toEqual(['liliana', 'jace']);
    const nobody = plan(roomOf({ guests: [] }), { kind: 'message', text: 'hello' });
    expect(nobody).toMatchObject({ speaks: false, lead: null, reactions: [] });
    expect(planBeat(undefined, undefined)).toEqual({ speaks: false, lead: null, wantsSpread: null, reactions: [], bigPull: null });
  });
});

describe('planBeat — who speaks', () => {
  const dealt = [ANIMATE_DEAD, COUNTERSPELL, CULTIVATE];
  const room = roomOf({ commander: MEREN, known: dealt, packs: [packOf('p1', dealt)] });

  it('speaks for a brief, a message, a full pack, a crowning, a request and the finish', () => {
    for (const kind of SPEAKING_EVENTS) {
      const planned = plan(room, { kind, cardId: MEREN.id, cardIds: dealt.map(one => one.id), text: 'hello', role: 'ramp' });
      expect(planned.speaks, kind).toBe(true);
      expect(room.guests, kind).toContain(planned.lead);
    }
  });

  it('never speaks for a greeting, a turned card, an add or a cut', () => {
    for (const kind of ['greet', 'flip', 'add', 'cut']) {
      const planned = plan(room, { kind, cardId: ANIMATE_DEAD.id, to: 'liliana', text: 'Liliana?' });
      expect(planned, kind).toMatchObject({ speaks: false, lead: null, wantsSpread: null });
      expect(planned.reactions, kind).toHaveLength(3);
    }
    expect(plan(room, { kind: 'a-kind-nobody-sends' })).toMatchObject({ speaks: false, lead: null });
  });

  it('speaks about a pack only once its last card is face up', () => {
    const ids = dealt.map(one => one.id);
    const half = roomOf({ commander: MEREN, known: dealt, packs: [packOf('p1', dealt, 2)] });
    expect(plan(half, { kind: 'pack', cardIds: ids }).speaks).toBe(false);
    expect(plan(half, { kind: 'pack', packId: 'p1' }).speaks).toBe(false);
    expect(plan(room, { kind: 'pack', packId: 'p1' }).speaks).toBe(true);
    // With no ids the pack named is what is in view — only its turned cards.
    expect(reactionOf(plan(half, { kind: 'pack', packId: 'p1' }), 'nissa').cardId).not.toBe(CULTIVATE.id);
    expect(reactionOf(plan(room, { kind: 'pack', packId: 'p1' }), 'nissa').cardId).toBe(CULTIVATE.id);
    // The same cards in two packs: the newer pack is the one being turned over.
    const newerDone = roomOf({ commander: MEREN, known: dealt, packs: [packOf('p1', dealt, 2), packOf('p2', dealt)] });
    const newerHalf = roomOf({ commander: MEREN, known: dealt, packs: [packOf('p1', dealt), packOf('p2', dealt, 2)] });
    expect(plan(newerDone, { kind: 'pack', cardIds: ids }).speaks).toBe(true);
    expect(plan(newerHalf, { kind: 'pack', cardIds: ids }).speaks).toBe(false);
    // The newest pack, when the event names neither a pack nor its cards.
    expect(plan(room, { kind: 'pack' })).toMatchObject({ speaks: true, lead: plan(room, { kind: 'pack', cardIds: ids }).lead });
  });

  it('takes cards with no pack behind them at the caller\'s word, and says nothing about no cards at all', () => {
    const loose = roomOf({ commander: MEREN, known: dealt });
    expect(plan(loose, { kind: 'pack', cardIds: dealt.map(one => one.id) }).speaks).toBe(true);
    expect(plan(loose, { kind: 'pack' }).speaks).toBe(false);
    expect(plan(room, { kind: 'pack', packId: 'no-such-pack' }).speaks).toBe(false);
  });

  it('gives the line to the guest the message was sent to', () => {
    for (const to of room.guests) {
      expect(plan(room, { kind: 'message', text: 'what do you think?', to }).lead).toBe(to);
    }
    // `to` outranks a name in the text, and may be the short name itself.
    expect(plan(room, { kind: 'message', text: 'Jace, more ramp', to: 'liliana' }).lead).toBe('liliana');
    expect(plan(room, { kind: 'message', text: 'more ramp', to: '@Jace' }).lead).toBe('jace');
  });

  it('gives it to a guest named in the text — with the sigil or as a bare word, the earliest first', () => {
    expect(plan(room, { kind: 'message', text: '@Jace what do you think' }).lead).toBe('jace');
    expect(plan(room, { kind: 'message', text: 'liliana, your turn' }).lead).toBe('liliana');
    expect(plan(room, { kind: 'message', text: 'I would ask Nissa before Jace' }).lead).toBe('nissa');
    // A name outranks taste: ramp is Nissa's subject, and Jace was asked.
    expect(plan(room, { kind: 'message', text: 'find me some ramp' }).lead).toBe('nissa');
    expect(plan(room, { kind: 'message', text: 'Jace, find me some ramp' }).lead).toBe('jace');
    // A name is read out of what the player typed, and out of nothing else an event carries.
    expect(plan(room, { kind: 'ask', role: 'draw', text: 'Nissa should answer this' }).lead).toBe('jace');
    // Part of another word is not a name, at either end of it.
    expect(plan(room, { kind: 'message', text: 'jaceless decks need ramp' }).lead).toBe('nissa');
    expect(plan(room, { kind: 'message', text: 'the interjace is slow, find me ramp' }).lead).toBe('nissa');
  });

  it('wants the sigil before a name that is also an ordinary word', () => {
    const table = frozen(normalizePersona({ name: 'Table Flipper', short: 'Table' }));
    const personas = { ...PERSONAS, [table.id]: table };
    const seated = roomOf({ guests: ['liliana', table.id], transcript: [said(table.id, 1)] });
    // Liliana has been quiet longest, so an unnamed line is hers.
    expect(planBeat(seated, { kind: 'message', text: 'put it on the table' }, { personas }).lead).toBe('liliana');
    expect(planBeat(seated, { kind: 'message', text: '@Table what now' }, { personas }).lead).toBe(table.id);
  });

  it('never hands the line to a muted guest, who goes on looking', () => {
    const planned = plan(room, { kind: 'message', text: 'Jace?', to: 'jace' }, { muted: ['jace'] });
    expect(planned.lead).not.toBe('jace');
    expect(planned.speaks).toBe(true);
    expect(planned.reactions.map(reaction => reaction.guestId)).toContain('jace');
    // A pack that is all Jace's still goes to somebody else.
    const blue = roomOf({ known: cards('Counterspell', 'Brainstorm', 'Rhystic Study') });
    const ids = cards('Counterspell', 'Brainstorm', 'Rhystic Study').map(one => one.id);
    expect(plan(blue, { kind: 'pack', cardIds: ids }).lead).toBe('jace');
    expect(plan(blue, { kind: 'pack', cardIds: ids }, { muted: new Set(['jace']) }).lead).not.toBe('jace');
  });

  it('has nobody speak when everybody is muted, and still says what to deal', () => {
    const planned = plan(room, { kind: 'ask', role: 'ramp' }, { muted: room.guests });
    expect(planned).toMatchObject({ speaks: false, lead: null, wantsSpread: { role: 'ramp' } });
    expect(planned.reactions).toHaveLength(3);
  });

  it('gives a pack to the guest whose kind of pack it is', () => {
    const lead = (names) => {
      const pack = cards(...names);
      return plan(roomOf({ commander: MEREN, known: pack }), { kind: 'pack', cardIds: pack.map(one => one.id) }).lead;
    };
    expect(lead(['Animate Dead', 'Dread Return', 'Blood Artist'])).toBe('liliana');
    expect(lead(['Counterspell', 'Brainstorm', 'Harmonize'])).toBe('jace');
    expect(lead(['Cultivate', 'Llanowar Elves', 'Rampant Growth'])).toBe('nissa');
  });

  it('gives a crowning to the guest who most wants that commander', () => {
    const crowned = roomOf({ commander: MEREN });
    expect(room.guests.map(id => feelingFor(scoreFor(MEREN, id, crowned)))).toEqual(['love', 'meh', 'meh']);
    expect(plan(crowned, { kind: 'crown', cardId: MEREN.id }).lead).toBe('liliana');
  });

  it('gives a request to the guest whose subject it is: ramp and lands to Nissa, card draw to Jace', () => {
    expect(plan(room, { kind: 'ask', role: 'ramp' }).lead).toBe('nissa');
    expect(plan(room, { kind: 'ask', role: 'land' }).lead).toBe('nissa');
    expect(plan(room, { kind: 'ask', role: 'draw' }).lead).toBe('jace');
    expect(reactionOf(plan(room, { kind: 'ask', role: 'draw' }), 'jace').mood).toBe('keen');
    const wide = roomOf({ guests: ['liliana', 'teferi', 'nissa'], commander: MEREN });
    expect(plan(wide, { kind: 'ask', role: 'wipe' }).lead).toBe('teferi');
    expect(plan(wide, { kind: 'ask', role: 'removal' }).lead).toBe('teferi');
  });

  it('does not read a narrower taste as a view on the whole subject', () => {
    // Elspeth loves a win that was fought for and hates one nobody can block:
    // asked for ways to win, the love speaks and the hate — which is about
    // HOW — does not cancel it.
    const fair = roomOf({ guests: ['jace', 'elspeth'], commander: MEREN, transcript: [said('elspeth', 1)] });
    const asked = plan(fair, { kind: 'ask', role: 'win' });
    expect(asked.lead).toBe('elspeth');
    expect(reactionOf(asked, 'elspeth').mood).toBe('keen');
    // Nissa loves BIG creatures; "more creatures" is not that, and she has no more to say about it than Jace.
    const creatures = roomOf({ guests: ['jace', 'nissa'], commander: MEREN, transcript: [said('nissa', 1)] });
    expect(plan(creatures, { kind: 'message', text: 'more creatures' }).wantsSpread).toEqual({ type: 'creature' });
    expect(plan(creatures, { kind: 'message', text: 'more creatures' }).lead).toBe('jace');
    // "Weirder" is a subject too, and it is Saheeli's.
    const odd = roomOf({ guests: ['jace', 'saheeli'], commander: MEREN, transcript: [said('saheeli', 1)] });
    expect(plan(odd, { kind: 'message', text: 'hello' }).lead).toBe('jace');
    expect(plan(odd, { kind: 'message', text: 'weirder' }).lead).toBe('saheeli');
    expect(reactionOf(plan(odd, { kind: 'message', text: 'weirder' }), 'saheeli').mood).toBe('keen');
    // Instants, on the other hand, are exactly what Jace loves.
    const instants = roomOf({ guests: ['nissa', 'jace'], commander: MEREN, transcript: [said('jace', 1)] });
    expect(plan(instants, { kind: 'message', text: 'more instants' }).lead).toBe('jace');
  });

  it('gives the pitch for a brief to the guest it suits, never to the one who is sulking at it', () => {
    const graveyard = roomOf({ transcript: [said('liliana', 0, 'greeting')], rules: [rule('theme', { key: 'graveyard', goal: 20 })] });
    expect(plan(graveyard, { kind: 'brief' }).lead).toBe('liliana');
    // Lifegain bores her, and she has been quiet longest: the pitch still is not hers.
    const lifegain = roomOf({ guests: ['liliana', 'jace'], transcript: [said('jace', 0, 'greeting')], rules: [rule('theme', { key: 'lifegain', goal: 20 })] });
    expect(plan(roomOf({ guests: ['liliana', 'jace'], transcript: [said('jace', 0, 'greeting')] }), { kind: 'brief' }).lead).toBe('liliana');
    expect(plan(lifegain, { kind: 'brief' }).lead).toBe('liliana');
    const withElspeth = roomOf({ guests: ['liliana', 'elspeth'], rules: [rule('tribe', { type: 'soldier', goal: 25 })] });
    expect(plan(withElspeth, { kind: 'brief' }).lead).toBe('elspeth');
  });

  it('turns to whoever has been quiet longest when it is nobody\'s kind of thing', () => {
    const ids = DULL.map(one => one.id);
    const wants = (transcript) => plan(roomOf({ commander: MEREN, known: DULL, transcript }), { kind: 'pack', cardIds: ids }).lead;
    // Nobody at this table would hold any of these up.
    const quiet = roomOf({ commander: MEREN, known: DULL });
    for (const id of quiet.guests) expect(Math.max(...DULL.map(one => scoreFor(one, id, quiet))), id).toBeLessThan(FEELING_AT.want);
    // Nobody has spoken: the first seat.
    expect(wants([])).toBe('liliana');
    expect(wants([said('liliana', 1), said('jace', 2)])).toBe('nissa');
    expect(wants([said('liliana', 1), said('jace', 2), said('nissa', 3)])).toBe('liliana');
    expect(wants([said('nissa', 1), said('liliana', 2, 'aside'), said('jace', 3), said('nissa', 4)])).toBe('liliana');
    // The player's own lines and the app's notices are nobody's turn.
    expect(wants([said('liliana', 1), said('player', 2), said('notice', 3, 'notice')])).toBe('jace');
    // And so with a message that names nobody and asks for nothing.
    expect(plan(roomOf({ commander: MEREN, transcript: [said('liliana', 1)] }), { kind: 'message', text: 'thanks, all' }).lead).toBe('jace');
    expect(plan(roomOf({ commander: MEREN, transcript: [said('liliana', 1), said('jace', 1)] }), { kind: 'finish' }).lead).toBe('nissa');
  });

  it('breaks a tie between two equal matches by who has been quiet longest', () => {
    // Two Lilianas cannot sit down, so the tie is made with two guests who
    // both have no view: neither matches, and the turn goes round.
    const tied = roomOf({ guests: ['jace', 'chandra'], commander: MEREN, known: [ANIMATE_DEAD], transcript: [said('jace', 1)] });
    expect(scoreFor(ANIMATE_DEAD, 'jace', tied)).toBeLessThan(FEELING_AT.want);
    expect(scoreFor(ANIMATE_DEAD, 'chandra', tied)).toBeLessThan(FEELING_AT.want);
    expect(plan(tied, { kind: 'pack', cardIds: [ANIMATE_DEAD.id] }).lead).toBe('chandra');
  });
});

describe('wantsSpread — the app deals before anybody chooses', () => {
  const zombies = rule('tribe', { type: 'zombie', goal: 25 });
  const graveyard = rule('theme', { key: 'graveyard', goal: 20 });

  it('wants nothing dealt for the events that bring their own cards or none', () => {
    const room = roomOf({ commander: MEREN, known: [ANIMATE_DEAD], packs: [packOf('p1', [ANIMATE_DEAD])] });
    for (const kind of ['greet', 'brief', 'pack', 'flip', 'add', 'cut', 'finish']) {
      expect(plan(room, { kind, cardId: ANIMATE_DEAD.id }).wantsSpread, kind).toBeNull();
      expect(wantedSpread(room, { kind, cardId: ANIMATE_DEAD.id }, { anew: true }), kind).toBeNull();
    }
  });

  it('deals the row that was asked for', () => {
    const room = roomOf({ commander: MEREN, rules: [zombies] });
    for (const role of ['land', 'ramp', 'draw', 'removal', 'wipe', 'win']) {
      expect(plan(room, { kind: 'ask', role }).wantsSpread, role).toEqual({ role });
    }
    expect(plan(room, { kind: 'ask', role: 'theme' }).wantsSpread).toEqual({ role: 'theme', tribe: 'zombie' });
    // A role that names no row is a request for whatever the deck most needs.
    expect(plan(room, { kind: 'ask', role: 'other' }).wantsSpread).toEqual({ role: largestGap(room) });
    expect(plan(room, { kind: 'ask' }).wantsSpread).toEqual({ role: largestGap(room) });
  });

  it('deals what goes with a commander just crowned', () => {
    expect(plan(roomOf({ commander: MEREN, rules: [graveyard] }), { kind: 'crown', cardId: MEREN.id }).wantsSpread).toEqual({ role: 'theme', theme: 'graveyard' });
    expect(plan(roomOf({ commander: MEREN, rules: [zombies] }), { kind: 'crown', cardId: MEREN.id }).wantsSpread).toEqual({ role: 'theme', tribe: 'zombie' });
    expect(plan(roomOf({ commander: MEREN }), { kind: 'crown', cardId: MEREN.id }).wantsSpread).toEqual({});
  });

  it('follows the rule furthest from its goal when the brief has both a tribe and a theme', () => {
    const zombieCards = POOL.filter(one => /\bZombie\b/.test(one.typeLine)).slice(0, 6);
    expect(zombieCards.length).toBe(6);
    const fresh = roomOf({ commander: MEREN, rules: [zombies, graveyard] });
    expect(plan(fresh, { kind: 'crown', cardId: MEREN.id }).wantsSpread).toEqual({ role: 'theme', tribe: 'zombie' });
    // Meren alone is one graveyard card of twenty; six Zombies are six of twenty-five.
    const tribal = roomOf({ commander: MEREN, rules: [rule('tribe', { type: 'zombie', goal: 6 }), graveyard], main: zombieCards });
    expect(plan(tribal, { kind: 'crown', cardId: MEREN.id }).wantsSpread).toMatchObject({ role: 'theme', theme: 'graveyard' });
  });

  it('deals what a message asked for, deeper for "weirder" and under a price for "cheaper"', () => {
    const room = roomOf({ commander: MEREN, spread: cards('Sol Ring', 'Skullclamp', 'Night\'s Whisper', 'Go for the Throat', 'Chaos Warp') });
    const wants = (text) => plan(room, { kind: 'message', text }).wantsSpread;
    expect(wants('more ramp')).toEqual({ role: 'ramp' });
    expect(wants('find me some card draw')).toEqual({ role: 'draw' });
    expect(wants('more lifegain')).toEqual({ theme: 'lifegain' });
    expect(wants('goblins')).toEqual({ tribe: 'goblin' });
    expect(wants('something that says draw a card')).toEqual({ text: 'draw a card' });
    expect(wants('weirder ramp please')).toEqual({ role: 'ramp', deep: true });
    // Cheaper than what is on the table: the price the cheaper half comes in
    // under. Chaos Warp has no price on record and is left out of the sum.
    const prices = cards('Sol Ring', 'Skullclamp', 'Night\'s Whisper', 'Go for the Throat').map(priceOf).sort((a, b) => a - b);
    expect(prices).toEqual([0.62, 1.47, 5.42, 5.69]);
    expect(wants('cheaper removal')).toEqual({ role: 'removal', maxUsd: 1.47 });
    // A price the player said outranks one worked out.
    expect(wants('cheaper ramp under $2')).toEqual({ role: 'ramp', maxUsd: 2 });
  });

  it('never asks for cheaper than a quarter: a table of eleven-cent cards has nothing cheaper worth dealing', () => {
    const pennies = cards('Basilica Stalker', 'Cabal Torturer', 'Agatha\'s Champion');
    expect(Math.max(...pennies.map(priceOf))).toBeLessThan(0.25);
    const room = roomOf({ commander: MEREN, spread: pennies });
    expect(plan(room, { kind: 'message', text: 'cheaper removal' }).wantsSpread).toEqual({ role: 'removal', maxUsd: 0.25 });
  });

  it('deals afresh for "weirder" and "cheaper" said alone', () => {
    const room = roomOf({ commander: MEREN, spread: cards('Sol Ring', 'Skullclamp', 'Night\'s Whisper') });
    expect(plan(room, { kind: 'message', text: 'hello' }).wantsSpread).toBeNull();
    expect(plan(room, { kind: 'message', text: 'weirder' }).wantsSpread).toEqual({ role: largestGap(room), deep: true });
    // Three cards at $1.47, $5.42 and $5.69: the middle one is the line.
    expect(plan(room, { kind: 'message', text: 'cheaper' }).wantsSpread).toEqual({ role: largestGap(room), maxUsd: 5.42 });
    // With nothing on the table there is nothing to be cheaper than, and no cap is made up.
    expect(plan(roomOf({ commander: MEREN }), { kind: 'message', text: 'cheaper' }).wantsSpread).toEqual({ role: largestGap(roomOf({ commander: MEREN })) });
  });

  it('deals legends while the deck has no commander, on the brief\'s tribe or theme where it has one', () => {
    expect(plan(roomOf(), { kind: 'message', text: 'hello' }).wantsSpread).toEqual({ commander: true });
    expect(plan(roomOf({ rules: [zombies] }), { kind: 'message', text: 'hello' }).wantsSpread).toEqual({ commander: true, tribe: 'zombie' });
    expect(plan(roomOf({ rules: [graveyard] }), { kind: 'message', text: 'hello' }).wantsSpread).toEqual({ commander: true, theme: 'graveyard' });
  });

  it('deals the deck\'s largest gap once it has one, and the theme when no row is short', () => {
    const empty = roomOf({ commander: MEREN });
    expect(largestGap(empty)).toBe('ramp');
    expect(plan(empty, { kind: 'message', text: 'hello' }).wantsSpread).toEqual({ role: 'ramp' });
    const ramped = roomOf({ commander: MEREN, main: ofRole('ramp').slice(0, 10) });
    expect(plan(ramped, { kind: 'message', text: 'hello' }).wantsSpread).toEqual({ role: largestGap(ramped) });
    expect(largestGap(ramped)).not.toBe('ramp');
    // Every row full: more of what the deck is about.
    const basics = [[card('Swamp'), 19, 'land'], [card('Forest'), 18, 'land']];
    const onTheme = POOL.filter(one => roleOf(one) === 'other' && matchesTheme(one, 'graveyard') && one.id !== MEREN.id).slice(0, 5);
    const main = [...['ramp', 'draw'].flatMap(role => ofRole(role).slice(0, 10)), ...ofRole('removal').slice(0, 8), ...ofRole('wipe').slice(0, 3), ...ofRole('win').slice(0, 3), ...onTheme, ...basics];
    const done = roomOf({ commander: MEREN, rules: [rule('theme', { key: 'graveyard', goal: 5 })], main });
    expect(skeletonFor(done).filter(row => row.have < row.want)).toEqual([]);
    expect(largestGap(done)).toBeNull();
    expect(plan(done, { kind: 'message', text: 'hello' }).wantsSpread).toEqual({ role: 'theme', theme: 'graveyard' });
  });

  it('does not deal again while enough cards a guest could offer are lying on the table', () => {
    const three = cards('Sol Ring', 'Skullclamp', 'Night\'s Whisper');
    const kept = roomOf({ commander: MEREN, spread: three });
    expect(plan(kept, { kind: 'message', text: 'hello' }).wantsSpread).toBeNull();
    expect(wantedSpread(kept, { kind: 'message', text: 'hello' })).toBeNull();
    // Asked to deal anew, it says what it would have dealt.
    expect(wantedSpread(kept, { kind: 'message', text: 'hello' }, { anew: true })).toEqual({ role: 'ramp' });
    // One of the three goes into the deck: two are not a choice.
    const thin = roomOf({ commander: MEREN, spread: three, main: [three[0]] });
    expect(liveSpread(thin)).toHaveLength(SPREAD_WORTH_KEEPING - 1);
    expect(plan(thin, { kind: 'message', text: 'hello' }).wantsSpread).toEqual({ role: largestGap(thin) });
  });

  it('does not count a card the gate would refuse a guest, or one the deck has no seat for', () => {
    const three = cards('Sol Ring', 'Skullclamp', 'Night\'s Whisper');
    // A dollar a card, set after the cards were dealt: only one still fits.
    const capped = roomOf({ commander: MEREN, spread: three, rules: [rule('perCard', { max: 1.5 })] });
    expect(three.filter(one => admitCard(one, capped, { source: 'guest' }).ok)).toEqual([three[0]]);
    expect(plan(capped, { kind: 'message', text: 'hello' }).wantsSpread).not.toBeNull();
    // An engine-run brief with no index to hand: nothing can be promised.
    const engine = roomOf({ commander: MEREN, spread: three, rules: [rule('engineOnly')] });
    expect(plan(engine, { kind: 'message', text: 'hello' }).wantsSpread).not.toBeNull();
    expect(plan(engine, { kind: 'message', text: 'hello' }, { supportOf: () => ({ level: 'full' }) }).wantsSpread).toBeNull();
    // Three ramp spells on the table and the ramp row already full.
    const ramp = ofRole('ramp');
    const full = roomOf({ commander: MEREN, spread: ramp.slice(10, 13), main: ramp.slice(0, 10) });
    expect(liveSpread(full)).toHaveLength(3);
    expect(plan(full, { kind: 'message', text: 'hello' }).wantsSpread).toEqual({ role: largestGap(full) });
  });

  it('passes over a row that has just come back with nothing', () => {
    const barren = roomOf({ commander: MEREN, spread: [], ask: { role: 'ramp' } });
    expect(largestGap(barren)).toBe('ramp');
    expect(plan(barren, { kind: 'message', text: 'hello' }).wantsSpread).toEqual({ role: 'draw' });
    // Two ramp spells still to choose from is a thin table, not a barren one: more ramp is dealt.
    const thin = roomOf({ commander: MEREN, spread: ofRole('ramp').slice(0, 2), ask: { role: 'ramp' } });
    expect(plan(thin, { kind: 'message', text: 'hello' }).wantsSpread).toEqual({ role: 'ramp' });
    // A spread dealt for something else says nothing about ramp.
    const other = roomOf({ commander: MEREN, spread: [], ask: { role: 'wipe' } });
    expect(plan(other, { kind: 'message', text: 'hello' }).wantsSpread).toEqual({ role: 'ramp' });
    // And a request by name is a request: the row asked for is dealt again.
    expect(plan(barren, { kind: 'ask', role: 'ramp' }).wantsSpread).toEqual({ role: 'ramp' });
  });
});

describe('liveSpread, seatCheck and the small readers', () => {
  const dealt = cards('Sol Ring', 'Skullclamp', 'Night\'s Whisper', 'Swamp', 'Cultivate');

  it('lists what a guest could still hold up, in the order dealt, with its ref and its mark', () => {
    const room = roomOf({ commander: MEREN, spread: dealt, fresh: [dealt[2]] });
    // The basic land is the room's to hand out, never a guest's to offer.
    expect(liveSpread(room).map(slot => [slot.ref, slot.card.name, slot.fresh])).toEqual([
      ['c1', 'Sol Ring', false], ['c2', 'Skullclamp', false], ['c3', 'Night\'s Whisper', true], ['c5', 'Cultivate', false]
    ]);
  });

  it('leaves out what is in the deck, what the player passed and what is already on offer', () => {
    const room = roomOf({
      commander: MEREN, spread: dealt, main: [dealt[0]], dislikes: [dealt[1].oracleId],
      offers: [offerOf('jace', 'add', dealt[2]), offerOf('jace', 'add', dealt[4], { status: 'passed' })]
    });
    expect(liveSpread(room).map(slot => slot.card.name)).toEqual(['Cultivate']);
    // The commander is a card of the deck too.
    expect(liveSpread(roomOf({ commander: MEREN, spread: [MEREN, CULTIVATE] })).map(slot => slot.card.name)).toEqual(['Cultivate']);
  });

  it('lists a card once whichever printing it was dealt in, and reads another spread or unlearnt cards when given them', () => {
    const reprint = frozen({ ...CULTIVATE, id: 'another-printing-of-cultivate' });
    const room = roomOf({ commander: MEREN, spread: [CULTIVATE, reprint], known: [reprint] });
    expect(liveSpread(room)).toHaveLength(1);
    const bare = roomOf({ commander: MEREN });
    expect(liveSpread(bare)).toEqual([]);
    expect(liveSpread(bare, spreadOf(dealt))).toEqual([]);
    expect(liveSpread(bare, spreadOf(dealt), { cards: dealt }).map(slot => slot.ref)).toEqual(['c1', 'c2', 'c3', 'c5']);
    expect(liveSpread(undefined)).toEqual([]);
  });

  it('finds a card in the room first, then among the records it was handed', () => {
    const room = roomOf({ known: [CULTIVATE] });
    expect(cardFinder(room)(CULTIVATE.id)).toBe(CULTIVATE);
    expect(cardFinder(room)(ANIMATE_DEAD.id)).toBeNull();
    expect(cardFinder(room, [ANIMATE_DEAD])(ANIMATE_DEAD.id)).toBe(ANIMATE_DEAD);
    expect(cardFinder(room, { [ANIMATE_DEAD.id]: ANIMATE_DEAD })(ANIMATE_DEAD.id)).toBe(ANIMATE_DEAD);
    // The room's own record is the one that counts, whatever older copy a caller still holds.
    const stale = frozen({ ...CULTIVATE, usd: null, known: { price: false, rank: false, legality: false } });
    expect(cardFinder(room, [stale])(CULTIVATE.id)).toBe(CULTIVATE);
    for (const id of ['constructor', '__proto__', '', null, undefined, 7]) expect(cardFinder(room, [ANIMATE_DEAD])(id), String(id)).toBeNull();
  });

  it('knows which cards the deck still has a seat for', () => {
    const ramp = ofRole('ramp');
    const full = roomOf({ commander: MEREN, main: ramp.slice(0, 10), rules: [rule('tribe', { type: 'elf', goal: 25 })] });
    const seated = seatCheck(full);
    const elf = ramp.slice(10).find(one => /\bElf\b/.test(one.typeLine));
    const rock = ramp.slice(10).find(one => !/\bElf\b/.test(one.typeLine));
    // The ramp row is full: no seat for a rock, a seat for an Elf (the tribe's goal is a floor).
    expect(seated(rock)).toBe(false);
    expect(seated(elf)).toBe(true);
    expect(seated(card('Night\'s Whisper'))).toBe(true);
    expect(seated(ANIMATE_DEAD)).toBe(true);
    expect(seated(card('Command Tower'))).toBe(true);
    // A land has a seat only while the deck is short of lands.
    const landed = roomOf({ commander: MEREN, main: [[card('Swamp'), 19, 'land'], [card('Forest'), 18, 'land']] });
    expect(skeletonFor(landed).find(row => row.role === 'land')).toMatchObject({ have: 37, want: 37 });
    expect(seatCheck(landed)(card('Command Tower'))).toBe(false);
    expect(seatCheck(landed)(CULTIVATE)).toBe(true);
    // The caller's own rows are read where it has them.
    expect(seatCheck(full, skeletonFor(full).map(row => ({ ...row, have: row.want })))(card('Night\'s Whisper'))).toBe(false);
  });

  it('has no seat for a spell once the only room left is for lands', () => {
    const every = POOL.filter(one => !isLand(one) && one.id !== MEREN.id);
    // A hundred, less what is in, less the lands the deck is still owed.
    const spellRoom = (room) => {
      const lands = skeletonFor(room).find(row => row.role === 'land');
      return 100 - deckCount(room) - (lands.want - lands.have);
    };
    const filled = Array.from({ length: 12 }, (_unused, i) => roomOf({ commander: MEREN, main: every.slice(0, 58 + i) })).find(room => spellRoom(room) === 0);
    expect(filled).toBeDefined();
    const seated = seatCheck(filled);
    const spare = every.slice(filled.deck.entries.length);
    // A spell with a land on its other face is filed with the lands, and the deck still wants those.
    expect(spare.filter(one => roleOf(one) !== 'land').filter(seated)).toEqual([]);
    expect(spare.filter(one => roleOf(one) === 'land').every(seated)).toBe(true);
    expect(seated(card('Command Tower'))).toBe(true);
    // One seat fewer taken, and a card with no row has somewhere to go again.
    const roomy = roomOf({ commander: MEREN, main: every.slice(0, filled.deck.entries.length - 1) });
    expect(spellRoom(roomy)).toBeGreaterThan(0);
    expect(seatCheck(roomy)(card('Mirkwood Bats'))).toBe(true);
    expect(seated(card('Mirkwood Bats'))).toBe(false);
  });

  it('calls two asks the same when every field that says anything agrees', () => {
    expect(sameAsk({ role: 'ramp' }, { role: 'ramp', deep: false, text: '' })).toBe(true);
    expect(sameAsk({}, {})).toBe(true);
    expect(sameAsk({ role: 'ramp' }, { role: 'ramp', deep: true })).toBe(false);
    expect(sameAsk({ role: 'ramp' }, { role: 'draw' })).toBe(false);
    expect(sameAsk({ role: 'ramp', maxUsd: 2 }, { role: 'ramp', maxUsd: 1 })).toBe(false);
    expect(sameAsk({ role: 'ramp' }, null)).toBe(false);
    expect(sameAsk(undefined, undefined)).toBe(false);
  });
});

describe('pickAside — the guest who would not have picked that', () => {
  it('goes to the other guest who likes the lead\'s card least, when that is a good deal less', () => {
    const room = roomOf({ guests: ['liliana', 'jace', 'saheeli'], commander: MEREN, known: [ANIMATE_DEAD] });
    const offers = [offerOf('liliana', 'add', ANIMATE_DEAD)];
    const scores = Object.fromEntries(room.guests.map(id => [id, scoreFor(ANIMATE_DEAD, id, room)]));
    expect(scores.liliana - scores.jace).toBeGreaterThanOrEqual(ASIDE_GAP);
    expect(scores.saheeli).toBeLessThan(scores.jace);
    expect(pickAside(room, 'liliana', offers, { personas: PERSONAS })).toBe('saheeli');
    expect(pickAside(room, 'liliana', offers, { personas: PERSONAS, muted: ['saheeli'] })).toBe('jace');
    expect(pickAside(room, 'liliana', offers, { personas: PERSONAS, muted: ['saheeli', 'jace'] })).toBeNull();
  });

  it('never goes to a guest who likes the card MORE than the lead does', () => {
    const room = roomOf({ guests: ['jace', 'liliana'], commander: MEREN, known: [ANIMATE_DEAD] });
    // The gap is as wide as before; it only points the other way.
    expect(scoreFor(ANIMATE_DEAD, 'liliana', room) - scoreFor(ANIMATE_DEAD, 'jace', room)).toBeGreaterThanOrEqual(ASIDE_GAP);
    expect(pickAside(room, 'jace', [offerOf('jace', 'add', ANIMATE_DEAD)], { personas: PERSONAS })).toBeNull();
  });

  it('never goes to a guest who would tick the card, however much more the lead likes it', () => {
    const room = roomOf({ guests: ['nissa', 'jace'], commander: MEREN, known: [CULTIVATE] });
    const [lead, other] = ['nissa', 'jace'].map(id => scoreFor(CULTIVATE, id, room));
    expect(lead - other).toBeGreaterThanOrEqual(ASIDE_GAP);
    expect(other).toBeGreaterThanOrEqual(FEELING_AT.want);
    expect(pickAside(room, 'nissa', [offerOf('nissa', 'add', CULTIVATE)], { personas: PERSONAS })).toBeNull();
  });

  it('says nothing over a difference smaller than the gap', () => {
    const deluge = card('Toxic Deluge');
    const room = roomOf({ guests: ['liliana', 'chandra'], commander: MEREN, known: [deluge] });
    const [lead, other] = ['liliana', 'chandra'].map(id => scoreFor(deluge, id, room));
    expect(other).toBeLessThan(lead);
    expect(other).toBeLessThan(FEELING_AT.want);
    expect(lead - other).toBeLessThan(ASIDE_GAP);
    expect(pickAside(room, 'liliana', [offerOf('liliana', 'add', deluge)], { personas: PERSONAS })).toBeNull();
  });

  it('reads the lead\'s first OPEN offer of a card, whatever else they put on the table', () => {
    const room = roomOf({ guests: ['liliana', 'saheeli'], commander: MEREN, known: [ANIMATE_DEAD, CULTIVATE] });
    const others = [
      offerOf('liliana', 'rule', null, { rule: rule('perCard', { max: 1 }) }),
      offerOf('liliana', 'name', null, { name: 'Meren After Dark' }),
      offerOf('liliana', 'cut', ANIMATE_DEAD),
      offerOf('liliana', 'add', ANIMATE_DEAD, { status: 'refused', refusal: { code: 'perCard', reason: 'Too dear.' } })
    ];
    expect(pickAside(room, 'liliana', others, { personas: PERSONAS })).toBeNull();
    expect(pickAside(room, 'liliana', [...others, offerOf('liliana', 'add', ANIMATE_DEAD)], { personas: PERSONAS })).toBe('saheeli');
    expect(pickAside(room, 'liliana', [...others, offerOf('liliana', 'crown', ANIMATE_DEAD)], { personas: PERSONAS })).toBe('saheeli');
    // Saheeli wants Cultivate no less than Liliana does: the first card offer decides.
    expect(pickAside(room, 'liliana', [offerOf('liliana', 'add', CULTIVATE), offerOf('liliana', 'add', ANIMATE_DEAD)], { personas: PERSONAS })).toBeNull();
    expect(pickAside(room, 'liliana', [], { personas: PERSONAS })).toBeNull();
    expect(pickAside(room, 'liliana', undefined, { personas: PERSONAS })).toBeNull();
  });

  it('needs a lead who is at the table, and a card it can read', () => {
    const room = roomOf({ guests: ['liliana', 'saheeli'], commander: MEREN });
    const offers = [offerOf('liliana', 'add', ANIMATE_DEAD)];
    // The room has not learnt the card yet; the caller holds it.
    expect(pickAside(room, 'liliana', offers, { personas: PERSONAS })).toBeNull();
    expect(pickAside(room, 'liliana', offers, { personas: PERSONAS, cards: [ANIMATE_DEAD] })).toBe('saheeli');
    expect(pickAside(room, 'jace', offers, { personas: PERSONAS, cards: [ANIMATE_DEAD] })).toBeNull();
    expect(pickAside(room, 'liliana', offers, { cards: [ANIMATE_DEAD] })).toBe('saheeli');
  });

  describe('the two-beat cooldown', () => {
    const offers = [offerOf('liliana', 'add', ANIMATE_DEAD)];
    const at = (beat, transcript) => pickAside(
      roomOf({ guests: ['liliana', 'saheeli'], commander: MEREN, known: [ANIMATE_DEAD], beat, transcript }), 'liliana', offers, { personas: PERSONAS }
    );
    const aside = [said('liliana', 4), said('saheeli', 4, 'aside')];

    it('allows an aside when there has been none', () => {
      expect(at(5, [])).toBe('saheeli');
      expect(at(5, [said('liliana', 1), said('saheeli', 2), said('liliana', 3), said('saheeli', 4)])).toBe('saheeli');
    });

    it('allows only one aside a beat', () => {
      expect(at(4, aside)).toBeNull();
    });

    it('holds the next aside back for two beats that had a line in them', () => {
      expect(at(5, aside)).toBeNull();
      expect(at(6, [...aside, said('liliana', 5)])).toBeNull();
      expect(at(7, [...aside, said('liliana', 5), said('saheeli', 6)])).toBe('saheeli');
      // The current beat's own line is not one that has gone by.
      expect(at(6, [...aside, said('liliana', 5), said('liliana', 6)])).toBeNull();
      expect(at(7, [...aside, said('liliana', 5), said('saheeli', 6), said('liliana', 7)])).toBe('saheeli');
    });

    it('does not let silent beats run the clock down', () => {
      // A pack turned over a card at a time: sixteen beats, not one line.
      expect(at(21, aside)).toBeNull();
      expect(at(21, [...aside, said('liliana', 9)])).toBeNull();
      expect(at(21, [...aside, said('liliana', 9), said('liliana', 15)])).toBe('saheeli');
      // The player's lines and the app's notices are not the table talking,
      // and a greeting is not a beat's line.
      expect(at(21, [...aside, said('player', 9), said('player', 15)])).toBeNull();
      expect(at(21, [...aside, said('notice', 9, 'notice'), said('notice', 15, 'notice')])).toBeNull();
      expect(at(21, [...aside, said('liliana', 9), said('liliana', 15, 'greeting')])).toBeNull();
    });
  });
});

describe('localVotes — ticks and crosses', () => {
  const room = roomOf({ guests: ['liliana', 'jace', 'chandra'], commander: MEREN, known: [ANIMATE_DEAD, COUNTERSPELL, CULTIVATE] });
  const votes = (offer, options = {}) => localVotes(room, offer, { personas: PERSONAS, ...options });

  it('asks every other guest, and never the one who made the offer', () => {
    expect(Object.keys(votes(offerOf('liliana', 'add', ANIMATE_DEAD)))).toEqual(['jace', 'chandra']);
    expect(Object.keys(votes(offerOf('jace', 'add', ANIMATE_DEAD)))).toEqual(['liliana', 'chandra']);
    // An offer the player made is everybody's to vote on.
    expect(Object.keys(votes(offerOf('player', 'add', ANIMATE_DEAD)))).toEqual(['liliana', 'jace', 'chandra']);
    expect(votes(null)).toEqual({});
  });

  it('ticks an add for the guests who want the card and crosses it for the rest', () => {
    expect(votes(offerOf('player', 'add', ANIMATE_DEAD))).toEqual({ liliana: 'yes', jace: 'no', chandra: 'no' });
    // Jace would counter everything; Chandra will not have a counterspell in the deck.
    expect(votes(offerOf('player', 'add', COUNTERSPELL))).toEqual({ liliana: 'no', jace: 'yes', chandra: 'no' });
    expect(votes(offerOf('player', 'crown', MEREN))).toEqual({ liliana: 'yes', jace: 'no', chandra: 'no' });
    for (const one of [ANIMATE_DEAD, COUNTERSPELL, CULTIVATE]) {
      for (const [id, vote] of Object.entries(votes(offerOf('player', 'add', one)))) {
        expect(vote, `${id} on ${one.name}`).toBe(scoreFor(one, id, room) >= FEELING_AT.want ? 'yes' : 'no');
      }
    }
  });

  it('turns the vote round for a cut: yes from whoever would not miss the card', () => {
    expect(votes(offerOf('player', 'cut', ANIMATE_DEAD))).toEqual({ liliana: 'no', jace: 'yes', chandra: 'yes' });
    expect(votes(offerOf('player', 'cut', COUNTERSPELL))).toEqual({ liliana: 'yes', jace: 'no', chandra: 'yes' });
  });

  it('gives a guest the same opinion of a card as a vote that they showed as a look', () => {
    const table = roomOf({ guests: Object.keys(TASTE), commander: MEREN, known: POOL.slice(0, 120) });
    for (const one of POOL.slice(0, 120).filter(each => priceOf(each) === null || priceOf(each) < BIG_PULL_USD)) {
      const looks = planBeat(table, { kind: 'flip', cardId: one.id }, { personas: PERSONAS });
      const ticks = localVotes(table, offerOf('player', 'add', one), { personas: PERSONAS });
      for (const look of looks.reactions) {
        expect(ticks[look.guestId], `${look.guestId} on ${one.name}`).toBe(['love', 'want'].includes(look.feeling) ? 'yes' : 'no');
      }
    }
  });

  it('never has the guest who mutters the aside tick the card they muttered about', () => {
    const table = roomOf({ guests: ['liliana', 'jace', 'nissa'], commander: MEREN, known: POOL.slice(0, 200) });
    let asides = 0;
    for (const one of POOL.slice(0, 200)) {
      for (const lead of table.guests) {
        const offer = offerOf(lead, 'add', one);
        const aside = pickAside(table, lead, [offer], { personas: PERSONAS });
        if (!aside) continue;
        asides += 1;
        expect(localVotes(table, offer, { personas: PERSONAS })[aside], `${aside} on ${lead}'s ${one.name}`).toBe('no');
        expect(scoreFor(one, lead, table) - scoreFor(one, aside, table)).toBeGreaterThanOrEqual(ASIDE_GAP);
      }
    }
    expect(asides).toBeGreaterThan(40);
  });

  it('votes on a rule by what the rule is about', () => {
    const all = roomOf({ guests: Object.keys(TASTE) });
    const on = (constraint) => localVotes(all, offerOf('player', 'rule', null, { rule: constraint }), { personas: PERSONAS });
    // Liliana will have a graveyard deck and will not have a lifegain one.
    expect(on(rule('theme', { key: 'graveyard' })).liliana).toBe('yes');
    expect(on(rule('theme', { key: 'lifegain' })).liliana).toBe('no');
    expect(on(rule('tribe', { type: 'soldier' })).elspeth).toBe('yes');
    expect(on(rule('theme', { key: 'burn' })).chandra).toBe('yes');
    // A colour: yes from the guests it includes, no from the ones it leaves out.
    expect(on(rule('colors', { identity: ['B'] }))).toMatchObject({ liliana: 'yes', jace: 'no', chandra: 'no', nissa: 'no' });
    expect(on(rule('colors', { identity: ['U', 'R'] }))).toMatchObject({ saheeli: 'yes', jace: 'yes', chandra: 'yes', liliana: 'no' });
    // Nothing from the top thousand: Saheeli hunts for exactly those, Teferi trusts what is played.
    expect(on(rule('deepCuts', { minRank: 1000 }))).toMatchObject({ saheeli: 'yes', chandra: 'yes', teferi: 'no', jace: 'no' });
  });

  it('falls back on how readily a guest goes along with the table where a taste has no view', () => {
    const all = roomOf({ guests: Object.keys(TASTE) });
    const byDeference = Object.fromEntries(Object.keys(TASTE).map(id => [id, TASTE[id].deferent >= 0.5 ? 'yes' : 'no']));
    expect(byDeference).toEqual({ jace: 'yes', liliana: 'no', chandra: 'no', nissa: 'yes', teferi: 'yes', saheeli: 'yes', elspeth: 'yes' });
    const cases = [
      offerOf('player', 'name', null, { name: 'Meren After Dark' }),
      offerOf('player', 'rule', null, { rule: rule('perCard', { max: 1 }) }),
      offerOf('player', 'rule', null, { rule: rule('banned', { names: ['Sol Ring'] }) }),
      offerOf('player', 'rule', null, { rule: { kind: 'not-a-rule', params: {} } }),
      // A card nobody can find is a card nobody can judge.
      offerOf('player', 'add', ANIMATE_DEAD),
      { kind: 'something-new', by: 'player' }
    ];
    for (const offer of cases) expect(localVotes(all, offer, { personas: PERSONAS }), offer.kind).toEqual(byDeference);
    // The same card, once somebody holds its record, is judged on its own.
    expect(localVotes(all, offerOf('player', 'add', ANIMATE_DEAD), { personas: PERSONAS, cards: [ANIMATE_DEAD] }).liliana).toBe('yes');
  });

  it('lets a muted guest vote: a tick is not talk', () => {
    expect(votes(offerOf('liliana', 'add', COUNTERSPELL), { muted: ['jace'] })).toEqual({ jace: 'yes', chandra: 'no' });
  });
});

describe('createPacer — slowing down when asked to', () => {
  const clockAt = (start = 1000) => {
    const clock = { now: start };
    return { clock, now: () => clock.now };
  };

  it('does not pace at all until a provider has rate limited the room', () => {
    const { clock, now } = clockAt();
    const pacer = createPacer({ provider: 'gemini', now });
    for (let call = 0; call < 20; call += 1) {
      expect(pacer.waitMs()).toBe(0);
      expect(pacer.tight()).toBe(false);
      pacer.noteCall();
      clock.now += 10;
    }
  });

  it('holds calls at least twelve seconds apart after the first rate limit', () => {
    const { clock, now } = clockAt();
    const pacer = createPacer({ provider: 'gemini', now });
    pacer.noteCall();
    clock.now += 400;
    pacer.noteRateLimit();
    expect(pacer.tight()).toBe(true);
    expect(pacer.waitMs()).toBe(PACED_GAP_MS);
    clock.now += 5000;
    expect(pacer.waitMs()).toBe(PACED_GAP_MS - 5000);
    clock.now += 7000;
    expect(pacer.waitMs()).toBe(0);
    // The next call starts the wait again, and it is still paced an hour on.
    pacer.noteCall();
    expect(pacer.waitMs()).toBe(PACED_GAP_MS);
    clock.now += 11999;
    expect(pacer.waitMs()).toBe(1);
    clock.now += 3600000;
    expect(pacer.waitMs()).toBe(0);
    expect(pacer.tight()).toBe(true);
    pacer.noteCall();
    expect(pacer.waitMs()).toBe(PACED_GAP_MS);
  });

  it('waits from the later of the call and the refusal', () => {
    const { clock, now } = clockAt();
    const pacer = createPacer({ provider: 'openrouter', now });
    pacer.noteRateLimit();
    clock.now += 3000;
    pacer.noteCall();
    clock.now += 1000;
    expect(pacer.waitMs()).toBe(PACED_GAP_MS - 1000);
  });

  it('never paces the player\'s own server', () => {
    const { clock, now } = clockAt();
    const pacer = createPacer({ provider: 'custom', now });
    pacer.noteCall();
    pacer.noteRateLimit();
    pacer.noteRateLimit();
    expect(pacer.tight()).toBe(false);
    expect(pacer.waitMs()).toBe(0);
    clock.now += 1;
    expect(pacer.waitMs()).toBe(0);
  });

  it('reads the provider afresh when it is handed a function', () => {
    const { now } = clockAt();
    let provider = 'gemini';
    const pacer = createPacer({ provider: () => provider, now });
    pacer.noteCall();
    pacer.noteRateLimit();
    expect([pacer.tight(), pacer.waitMs()]).toEqual([true, PACED_GAP_MS]);
    provider = 'custom';
    expect([pacer.tight(), pacer.waitMs()]).toEqual([false, 0]);
    provider = 'gemini';
    expect([pacer.tight(), pacer.waitMs()]).toEqual([true, PACED_GAP_MS]);
  });

  it('reads a clock that answers in milliseconds, as a Date or as the room\'s ISO text', () => {
    for (const stamp of [(ms) => ms, (ms) => new Date(ms), (ms) => new Date(ms).toISOString()]) {
      let at = Date.UTC(2026, 10, 27);
      const pacer = createPacer({ provider: 'gemini', now: () => stamp(at) });
      pacer.noteCall();
      pacer.noteRateLimit();
      at += 4000;
      expect(pacer.waitMs()).toBe(PACED_GAP_MS - 4000);
    }
  });

  it('never answers a wait below nothing or above the gap, and waits for nothing it cannot time', () => {
    const { clock, now } = clockAt(50000);
    const pacer = createPacer({ provider: 'gemini', now });
    pacer.noteCall();
    pacer.noteRateLimit();
    // A clock that went backwards.
    clock.now = 10;
    expect(pacer.waitMs()).toBe(PACED_GAP_MS);
    // No clock at all: the room is still tight, and is not left waiting for ever.
    for (const broken of [createPacer({ provider: 'gemini' }), createPacer({ provider: 'gemini', now: () => 'not a time' }), createPacer()]) {
      broken.noteCall();
      broken.noteRateLimit();
      expect(broken.waitMs()).toBe(0);
      expect(broken.tight()).toBe(true);
    }
  });
});

describe('the director is pure', () => {
  const dealt = [ANIMATE_DEAD, COUNTERSPELL, CULTIVATE, REANIMATE];
  const room = roomOf({
    commander: MEREN, spread: dealt, packs: [packOf('p1', dealt)], rules: [rule('theme', { key: 'graveyard', goal: 20 })],
    transcript: [said('liliana', 1), said('jace', 2, 'aside')], offers: [offerOf('jace', 'add', CULTIVATE)]
  });
  const events = frozen([
    { kind: 'greet' }, { kind: 'brief' }, { kind: 'message', text: 'Jace, weirder ramp under $2 please' }, { kind: 'pack', cardIds: dealt.map(one => one.id) },
    { kind: 'flip', cardId: REANIMATE.id }, { kind: 'crown', cardId: MEREN.id }, { kind: 'ask', role: 'draw' }, { kind: 'add', cardId: CULTIVATE.id },
    { kind: 'cut', cardId: CULTIVATE.id }, { kind: 'finish' }
  ]);

  it('answers the same question the same way, and writes to nothing it was handed', () => {
    // Every room, card, event and persona here is frozen: a write would throw.
    for (const event of events) {
      const first = plan(room, event);
      expect(plan(room, event), event.kind).toEqual(first);
      expect(JSON.stringify(plan(room, event))).toBe(JSON.stringify(first));
    }
    const offer = frozen(offerOf('liliana', 'add', ANIMATE_DEAD));
    expect(pickAside(room, 'liliana', [offer], { personas: PERSONAS })).toBe(pickAside(room, 'liliana', [offer], { personas: PERSONAS }));
    expect(localVotes(room, offer, { personas: PERSONAS })).toEqual(localVotes(room, offer, { personas: PERSONAS }));
  });

  it('reads a room with fields missing as a room with those fields empty', () => {
    const bare = frozen({ guests: ['liliana', 'jace'] });
    for (const event of events) {
      const planned = plan(bare, event);
      expect(planned.reactions.map(reaction => reaction.guestId), event.kind).toEqual(['liliana', 'jace']);
      expect(planned.speaks, event.kind).toBe(SPEAKING_EVENTS.includes(event.kind));
    }
    expect(pickAside(bare, 'liliana', [offerOf('liliana', 'add', ANIMATE_DEAD)], { personas: PERSONAS })).toBeNull();
    expect(localVotes(bare, offerOf('liliana', 'add', ANIMATE_DEAD), { personas: PERSONAS })).toEqual({ jace: 'yes' });
    expect(wantedSpread(bare, { kind: 'message', text: 'hello' })).toEqual({ commander: true });
    expect(seatCheck(bare)(CULTIVATE)).toBe(true);
  });
});

// ─── Rule 0 (0.97.0) ────────────────────────────────────────────────────────
//
// A player at a Rule 0 table who asks for what the format keeps out is dealt
// it; the words are read here, and never by the reader of rules — the switch
// is the player's alone, and nothing a guest hands back can throw it.

describe('Rule 0 — the words for it', () => {
  const ruleZero = (room) => frozen({ ...room, brief: { ...room.brief, rule0: true } });
  const message = (text) => ({ kind: 'message', text });

  it('hears an ask for what the format keeps out, and only that', () => {
    for (const text of ['show me the banned ones', 'Any Arena-only cards?', 'something forbidden', 'what about illegal stuff',
      'cards that are not legal', 'not Commander-legal please', 'outside the format', 'give me some rule 0 cards', 'Rule Zero picks?',
      'digital-only weirdness', 'any Un-set cards?', 'banned ramp please', 'what\u2019s banned in black?', 'got anything forbidden?',
      'banned?', 'weirder \u2014 something from outside the format', 'the ones which are banned']) {
      expect(asksOutside(text), text).toBe(true);
    }
    for (const text of ['more ramp', 'Sol Ring is great', 'ban Sol Ring', 'no Sol Ring', 'a legal deck', 'arena of death', '', null, 7]) {
      expect(asksOutside(text), String(text)).toBe(false);
    }
  });

  it('does not take the word for the ask: turning such cards down, or only talking about them, deals nothing', () => {
    // Each of these holds a word for what the format keeps out, and none asks to be shown it.
    for (const text of ['no banned cards please', 'more ramp, nothing banned', 'is Sol Ring banned?', 'keep it legal, nothing illegal',
      'I don\u2019t want anything not legal', "I don't want anything not legal", 'avoid arena-only cards', 'that play was illegal lol',
      'thanks for turning on rule 0, now some ramp', 'can we play rule 0 tonight?', 'Un-sets are fun', 'without the forbidden stuff',
      'never banned cards', 'now some ramp, rule 0 is on', 'I played on Arena yesterday']) {
      expect(asksOutside(text), text).toBe(false);
    }
    // So at a Rule 0 table they are dealt as any message is.
    const room = ruleZero(roomOf({ commander: MEREN }));
    for (const text of ['no banned cards please', 'more ramp, nothing banned', 'thanks for turning on rule 0, now some ramp']) {
      const wanted = wantedSpread(room, message(text), { anew: true });
      expect(wanted === null || !('outside' in wanted), text).toBe(true);
    }
  });

  it('keeps "cheaper" in an outside ask, as in any other', () => {
    const room = ruleZero(roomOf({ commander: MEREN, spread: cards('Sol Ring', 'Skullclamp', 'Night\'s Whisper', 'Go for the Throat') }));
    const plain = wantedSpread(room, message('show me some cheaper ramp'), { anew: true });
    const outside = wantedSpread(room, message('show me some cheaper banned cards'), { anew: true });
    expect(outside.outside).toBe(true);
    expect(outside.maxUsd).toBe(plain.maxUsd);
    expect(outside.maxUsd).toBeGreaterThan(0);
  });

  it('hears Rule 0 turned down', () => {
    for (const text of ['no rule 0 stuff', 'forget rule 0, just give me ramp', 'ban Sol Ring, no rule 0 stuff', "let's not do rule zero"]) {
      expect(declinesRuleZero(text), text).toBe(true);
    }
    for (const text of ['turn on rule 0 and give me ramp', 'can we play rule 0?', 'rule 0 tonight', 'more ramp', '', null]) {
      expect(declinesRuleZero(text), String(text)).toBe(false);
    }
  });

  it('hears Rule 0 named, and nothing else as it', () => {
    for (const text of ['can we play rule 0?', 'Rule Zero tonight', 'rule_0', 'RULE-0']) expect(talksRuleZero(text), text).toBe(true);
    for (const text of ['rule 10', 'a rule of thumb', 'banned cards', '', undefined]) expect(talksRuleZero(text), String(text)).toBe(false);
  });

  it('deals an outside ask for it at a Rule 0 table: legends while there is no commander, anything after', () => {
    expect(wantedSpread(ruleZero(roomOf({ commander: MEREN })), message('show me the banned ones'))).toEqual({ outside: true });
    expect(wantedSpread(ruleZero(roomOf()), message('show me the banned ones'))).toEqual({ commander: true, outside: true });
    // What the message asked for besides is kept.
    expect(wantedSpread(ruleZero(roomOf({ commander: MEREN })), message('banned ramp please'))).toMatchObject({ role: 'ramp', outside: true });
  });

  it('deals as it always did at a table that does not play Rule 0', () => {
    const room = roomOf({ commander: MEREN });
    for (const text of ['show me the banned ones', 'any rule 0 cards?', 'banned ramp please']) {
      const wanted = wantedSpread(room, message(text), { anew: true });
      expect(wanted === null || !('outside' in wanted), text).toBe(true);
    }
    expect(wantedSpread(room, message('banned ramp please'))).toEqual({ role: 'ramp' });
  });

  it('calls an outside ask and an ordinary one two different asks', () => {
    expect(sameAsk({ role: 'ramp' }, { role: 'ramp', outside: true })).toBe(false);
    expect(sameAsk({ outside: true }, {})).toBe(false);
    expect(sameAsk({ outside: true }, { outside: true })).toBe(true);
  });

  it('never teaches the reader of rules a Rule 0 kind', () => {
    for (const text of ['play rule 0', 'turn on Rule Zero', 'rule0 please', 'show me the banned ones']) {
      expect(parseWish(text).constraints.map(one => one.kind).filter(kind => /rule.?0|zero/i.test(kind)), text).toEqual([]);
    }
  });
});
