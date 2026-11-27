// 0.96.0 — Brew Night's room and the one way it changes (services/hangoutRoom.js).
//
// Every hand that changes a night at the table does it by dispatching an
// action to one reducer, so what is pinned here is what that reducer promises
// all of them, on the real black-green pool:
//
//   - a card enters the deck through the gate and no other way: an add, an
//     offer taken, a crown, a Background, one more copy and the basics are
//     each refused where the gate refuses, in the gate's own sentence;
//   - a refusal leaves the room exactly as it was but for that sentence —
//     checked against the WHOLE room, not against the field under test;
//   - nothing leaves behind the player's back: crown a commander or change a
//     rule and the cards that stop fitting are on the Maybe board with the
//     reason, and one "undo" has them back;
//   - every id the room points at has its card, whatever was posted to it;
//   - a saved room is plain JSON that reads back as the same room — without
//     the spread, without anything a caller hung on it, and holding only the
//     cards it still points at;
//   - a save nobody can read is null, never a throw;
//   - and the whole of it composes: the auto-filler's picks and the basics,
//     dispatched one action at a time, end as a legal hundred.
//
// The room is frozen all the way down before every action, and so is the
// action: a reducer that wrote to either would throw rather than pass.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  ACTION_TYPES, ROOM_LIMITS, act, createRoom, normalizeRoom, openOffers, referencedCardIds, roomReducer, roomSummary, serializeRoom
} from '../hangoutRoom';
import { autoFill, backgroundOf, balanceBasics, commanderOf, deckCount, deckLegality, deckText } from '../deckRules';
import { chipFor, identityOf, ruleZeroCards, ruleZeroOn } from '../hangoutConstraints';
import { catalogueCard, catalogueFromLegacy } from '../cardCatalogue';
import { parseDecklist } from '../decklist';
import { extractCardProperties } from '../scryfall';
import { BASIC_FOR } from '../hangoutTypes';
import { fixtureCard, fixtureCards, fixtureRaw, fixtureWithin } from './hangout-fixture';

const EXTRA = JSON.parse(readFileSync(new URL('./fixtures/hangout-room.json', import.meta.url), 'utf8')).cards.map(catalogueCard);

const frozen = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(frozen);
    Object.freeze(value);
  }
  return value;
};

/** One real card by its full or front-face name, frozen. */
const card = (name) => frozen(fixtureCard(name));

/** The same card as the match cache hands it back: no price, no rank, no legality. */
const fromTheMatchCache = (name) => frozen(catalogueFromLegacy(extractCardProperties(fixtureRaw().find(raw => raw.name === name))));

const NOW = '2026-11-27T20:00:00.000Z';
const minutesOn = (n) => new Date(Date.parse(NOW) + n * 60000).toISOString();

/** The room after the actions, room and action both frozen before each one. */
const play = (room, ...actions) => actions.reduce((state, action) => roomReducer(frozen(state), frozen(action)), room);

/** A new room with Liliana and Jace at it, holding the cards named. */
const table = (...cards) => play(
  createRoom({ id: 'room-1', seed: 7, guests: ['liliana', 'jace'], now: NOW }),
  act.cardsLearn({ cards })
);

const rule = (kind, params = {}, by = 'player') => ({ kind, params, by });
const entry = (one, extra = {}) => ({ cardId: one.id, qty: 1, role: 'other', by: 'player', why: '', beat: 0, ...extra });
const names = (room) => room.deck.entries.map(one => room.cards[one.cardId].frontName);
const benched = (room) => room.maybe.map(one => room.cards[one.cardId].frontName);

const MEREN = card('Meren of Clan Nel Toth');
const HAPATRA = card('Hapatra, Vizier of Poisons');
const WILSON = card('Wilson, Refined Grizzly');
const AGENT = card('Agent of the Iron Throne');
const KOZILEK = card('Kozilek, the Great Distortion');
const SOL_RING = card('Sol Ring');
const MIND_STONE = card('Mind Stone');
const LLANOWAR = card('Llanowar Elves');
const CULTIVATE = card('Cultivate');
const FEED_THE_SWARM = card('Feed the Swarm');
const DEADLY_DISPUTE = card('Deadly Dispute');
const RAT_COLONY = card('Rat Colony');
const NAZGUL = card('Nazgûl');
const COUNTERSPELL = card('Counterspell');
const MANA_CRYPT = card('Mana Crypt');
const SWAMP = card('Swamp');
const FOREST = card('Forest');
const MOUNTAIN = card('Mountain');
const WASTES = card('Wastes');
const SNOW_SWAMP = card('Snow-Covered Swamp');
/** Swamp again, from another set: the same card, a different printing. */
const OTHER_SWAMP = frozen(EXTRA.find(one => one.name === 'Swamp'));

/** The black-green pool, most played first: what a table would have to fill a deck from. */
const POOL = frozen(fixtureWithin(['B', 'G']));
const BY_ID = new Map(fixtureCards().map(one => [one.id, frozen(one)]));

const add = (one, extra = {}) => act.deckAdd({ cardId: one.id, ...extra });
const crown = (one, extra = {}) => act.deckCrown({ cardId: one.id, ...extra });

const offer = (id, one, extra = {}) => ({ id, by: 'liliana', kind: 'add', cardId: one ? one.id : null, why: 'It comes back.', ...extra });
const offerAt = (room, id) => room.offers.find(one => one.id === id);

const line = (id, text, extra = {}) => ({ id, from: 'liliana', to: null, kind: 'say', text, cardIds: [], ...extra });

describe('a new room', () => {
  it('is the room nobody has done anything in yet, on the Packs view', () => {
    expect(createRoom({ id: 'room-1', seed: 7, guests: ['liliana', 'jace'], now: NOW })).toEqual({
      v: 1, id: 'room-1', seed: 7, createdAt: NOW, updatedAt: NOW, beat: 0, view: 'packs',
      guests: ['liliana', 'jace'],
      brief: { title: '', constraints: [], exceptions: [], probe: { state: 'idle', commanders: null, cards: null }, rule0: false },
      cards: {}, packs: [], pool: [], spread: null,
      deck: { name: '', commanderId: null, backgroundId: null, entries: [] },
      maybe: [], offers: [], transcript: [], wishes: [],
      steer: { likes: [], dislikes: [], rankFloor: 0 },
      ai: { calls: 0, cap: 60, scripted: false, fails: {}, demoted: [] },
      refusal: null, undo: [], saved: null
    });
  });

  it('seats one to three guests, each once', () => {
    expect(createRoom({ id: 'r', guests: ['liliana', 'liliana', '', 7, 'jace', 'nissa', 'teferi'] }).guests).toEqual(['liliana', 'jace', 'nissa']);
    expect(createRoom({ id: 'r', guests: 'liliana' }).guests).toEqual([]);
  });

  it('takes the time as a number, a string or a date, and has no clock of its own', () => {
    expect(createRoom({ id: 'r', now: Date.parse(NOW) }).createdAt).toBe(NOW);
    expect(createRoom({ id: 'r', now: new Date(NOW) }).updatedAt).toBe(NOW);
    expect(createRoom({ id: 'r' }).createdAt).toBe('1970-01-01T00:00:00.000Z');
    expect(createRoom({ id: 'r', now: 'last Tuesday-ish' }).createdAt).toBe('1970-01-01T00:00:00.000Z');
  });

  it('takes its seed from its id when none is given, so it deals the same packs wherever it is reloaded', () => {
    const seeded = createRoom({ id: 'room-1' }).seed;
    expect(Number.isInteger(seeded) && seeded >= 0).toBe(true);
    expect(createRoom({ id: 'room-1' }).seed).toBe(seeded);
    expect(createRoom({ id: 'room-2' }).seed).not.toBe(seeded);
    expect(createRoom({ id: 'r', seed: -1 }).seed).toBe(4294967295);
  });

  it('caps the table at sixty model calls and thirty more a time', () => {
    expect([ROOM_LIMITS.aiCap, ROOM_LIMITS.aiCapStep, ROOM_LIMITS.undo, ROOM_LIMITS.savedTranscript]).toEqual([60, 30, 20, 120]);
    expect(Object.isFrozen(ROOM_LIMITS)).toBe(true);
  });
});

describe('the action creators', () => {
  it('name every action the room knows as area/verb', () => {
    expect(ACTION_TYPES).toEqual({
      roomHydrate: 'room/hydrate', guestsSet: 'guests/set', viewSet: 'view/set',
      briefSet: 'brief/set', briefProbe: 'brief/probe', ruleSet: 'rule/set', ruleRemove: 'rule/remove', ruleZero: 'rule/zero',
      cardsLearn: 'cards/learn', packOpen: 'pack/open', packReveal: 'pack/reveal', spreadDeal: 'spread/deal', spreadClear: 'spread/clear',
      deckCrown: 'deck/crown', deckBackground: 'deck/background', deckAdd: 'deck/add', deckRemove: 'deck/remove',
      deckQty: 'deck/qty', deckRole: 'deck/role', deckBasics: 'deck/basics', deckRename: 'deck/rename',
      deckMaybe: 'deck/maybe', deckUnmaybe: 'deck/unmaybe', deckUndo: 'deck/undo', deckSaved: 'deck/saved',
      offersPost: 'offers/post', offerTake: 'offer/take', offerPass: 'offer/pass', offerVote: 'offer/vote',
      talkAdd: 'talk/add', wishAdd: 'wish/add', wishRemove: 'wish/remove',
      steerLike: 'steer/like', steerDislike: 'steer/dislike', steerWeirder: 'steer/weirder',
      beatNext: 'beat/next', aiSpend: 'ai/spend', aiScripted: 'ai/scripted', aiFail: 'ai/fail', aiOk: 'ai/ok', aiMore: 'ai/more',
      refusalClear: 'refusal/clear'
    });
    expect(Object.keys(act)).toEqual(Object.keys(ACTION_TYPES));
  });

  it('build the payload as given, with a type the payload cannot change', () => {
    expect(act.deckAdd({ cardId: 'abc', role: 'ramp', now: NOW })).toEqual({ type: 'deck/add', cardId: 'abc', role: 'ramp', now: NOW });
    expect(act.spreadClear()).toEqual({ type: 'spread/clear' });
    expect(act.deckUndo('not a payload')).toEqual({ type: 'deck/undo' });
    expect(act.deckRemove({ type: 'deck/add', cardId: 'abc' })).toEqual({ type: 'deck/remove', cardId: 'abc' });
  });
});

describe('the reducer', () => {
  it('returns the room it was given for an action it does not know', () => {
    const room = frozen(table(MEREN));
    expect(roomReducer(room, { type: 'deck/explode' })).toBe(room);
    expect(roomReducer(room, { type: 'toString' })).toBe(room);
    expect(roomReducer(room, undefined)).toBe(room);
    expect(roomReducer(room, { cardId: MEREN.id })).toBe(room);
    expect(roomReducer(undefined, act.beatNext())).toBeUndefined();
  });

  it('returns the room it was given for an action with nothing to do', () => {
    const room = frozen(play(table(MEREN, SOL_RING), crown(MEREN), add(SOL_RING)));
    for (const idle of [
      act.viewSet({ view: 'packs' }), act.viewSet({ view: 'kitchen' }), act.guestsSet({ guests: [] }), act.guestsSet({ guests: ['liliana', 'jace'] }),
      act.cardsLearn({ cards: [MEREN, SOL_RING] }), act.cardsLearn({ cards: [null, {}, { id: 'x' }] }), act.spreadClear(), act.refusalClear(),
      act.deckRemove({ cardId: 'nobody' }), act.deckRole({ cardId: SOL_RING.id, role: 'ramp' }), act.deckRole({ cardId: SOL_RING.id, role: 'sideboard' }),
      act.deckQty({ cardId: SOL_RING.id, qty: 1 }), act.deckQty({ cardId: SOL_RING.id, qty: 'two' }), act.deckRename({ name: '' }),
      act.deckMaybe({ cardId: 'nobody' }), act.deckUnmaybe({ cardId: SOL_RING.id }), act.deckSaved({ now: NOW }), act.deckBasics({ basics: {} }),
      act.ruleSet({ constraint: { kind: 'vibes', params: {} } }), act.ruleRemove({ kind: 'perCard' }), act.briefSet({}),
      act.packReveal({ packId: 'no-pack', count: 3 }), act.offerTake({ offerId: 'no-offer' }), act.offerPass({ offerId: 'no-offer' }),
      act.offersPost({ offers: [{ id: 'o1' }, null] }), act.talkAdd({ line: { id: 't1', from: 'liliana', text: '   ' } }),
      act.wishAdd({ id: 'w1', text: '' }), act.wishRemove({ id: 'w1' }), act.steerLike({}), act.aiSpend({ n: 0 }), act.aiOk({ guestId: 'liliana' }),
      act.aiFail({ guestId: 'a stranger' }), act.aiScripted({ on: false }), act.roomHydrate({ room: null }), act.roomHydrate({ room: { id: 'r', guests: [] } })
    ]) {
      expect(roomReducer(room, idle), idle.type).toBe(room);
    }
  });

  it('never throws on a payload it cannot read, whatever the action', () => {
    const room = frozen(play(
      table(MEREN, SOL_RING, LLANOWAR, COUNTERSPELL), crown(MEREN), add(SOL_RING), add(COUNTERSPELL), act.deckMaybe({ cardId: LLANOWAR.id }),
      act.packOpen({ pack: { id: 'p1', kind: 'brew', slots: [{ cardId: SOL_RING.id, slot: 'ramp' }] } }),
      act.offersPost({ offers: [offer('o1', LLANOWAR), offer('o2', null, { kind: 'name', name: 'Rings' })] }),
      act.ruleSet({ constraint: rule('perCard', { max: 5 }) }), act.talkAdd({ line: line('t1', 'Hello.') }), act.wishAdd({ id: 'w1', text: 'ramp' })
    ));
    const junk = [undefined, null, 0, 7, -1, NaN, '', 'x', true, [], [null], {}, { id: 7 }, { cardId: {} }, () => {}];
    const fields = ['room', 'guests', 'view', 'title', 'constraints', 'by', 'probe', 'constraint', 'kind', 'cards', 'pack', 'packId', 'count', 'spread',
      'cardId', 'role', 'why', 'source', 'override', 'support', 'supports', 'qty', 'basics', 'name', 'reason', 'deckId', 'now', 'offers', 'offerId',
      'guestId', 'vote', 'line', 'id', 'text', 'from', 'oracleId', 'n', 'on'];
    let tried = 0;
    for (const type of Object.values(ACTION_TYPES)) {
      for (const value of junk) {
        expect(() => roomReducer(room, { type, ...Object.fromEntries(fields.map(field => [field, value])) }), `${type} with ${String(value)}`).not.toThrow();
        for (const field of fields) {
          expect(() => roomReducer(room, { type, [field]: value }), `${type} with ${field}: ${String(value)}`).not.toThrow();
          tried += 1;
        }
      }
    }
    expect(tried).toBe(42 * junk.length * fields.length);
  });

  it('gives the same room for the same action however often it is asked', () => {
    const room = frozen(play(table(MEREN, SOL_RING, COUNTERSPELL), crown(MEREN)));
    for (const action of [add(SOL_RING, { now: minutesOn(1) }), add(COUNTERSPELL), act.ruleSet({ constraint: rule('perCard', { max: 1 }) })]) {
      expect(roomReducer(room, action)).toEqual(roomReducer(room, action));
    }
  });

  it('shares every part of the room that an action left alone', () => {
    const room = frozen(play(table(MEREN, SOL_RING), crown(MEREN)));
    const after = roomReducer(room, add(SOL_RING));
    expect(after.cards).toBe(room.cards);
    expect(after.brief).toBe(room.brief);
    expect(after.offers).toBe(room.offers);
    expect(after.steer).toBe(room.steer);
    expect(after.deck).not.toBe(room.deck);
  });

  it('learns the cards an action brings before it applies it', () => {
    const room = play(createRoom({ id: 'r', guests: ['liliana'], now: NOW }), add(SOL_RING, { cards: [SOL_RING] }));
    expect(room.cards[SOL_RING.id]).toBe(SOL_RING);
    expect(names(room)).toEqual(['Sol Ring']);
  });

  it('never lets the match cache\'s copy of a card displace the one that carries its facts', () => {
    const bare = fromTheMatchCache('Sol Ring');
    expect(bare.id).toBe(SOL_RING.id);
    expect(play(table(SOL_RING), act.cardsLearn({ cards: [bare] })).cards[SOL_RING.id]).toBe(SOL_RING);
    expect(play(table(bare), act.cardsLearn({ cards: [SOL_RING] })).cards[SOL_RING.id]).toBe(SOL_RING);
  });

  it('does not file a card under the key that would set the store\'s prototype', () => {
    const room = play(table(), act.cardsLearn({ cards: [{ id: '__proto__', name: 'Trouble' }] }));
    expect(Object.keys(room.cards)).toEqual([]);
    expect(Object.getPrototypeOf(room.cards)).toBe(Object.prototype);
  });
});

describe('putting a card in the deck', () => {
  it('files it under the role its own words give it, by the player, at this beat', () => {
    const room = play(table(MEREN, SOL_RING, FEED_THE_SWARM), crown(MEREN), act.beatNext(), add(SOL_RING), add(FEED_THE_SWARM, { role: 'theme', why: 'It feeds the graveyard.' }));
    expect(room.deck.entries).toEqual([
      entry(SOL_RING, { role: 'ramp', beat: 1 }),
      entry(FEED_THE_SWARM, { role: 'theme', why: 'It feeds the graveyard.', beat: 1 })
    ]);
    expect(room.refusal).toBeNull();
    expect(deckCount(room)).toBe(3);
  });

  it('files a role it does not know as the card\'s own', () => {
    expect(play(table(SOL_RING), add(SOL_RING, { role: 'sideboard' })).deck.entries[0].role).toBe('ramp');
  });

  it('refuses a card outside the commander\'s colours and changes nothing else', () => {
    const room = play(table(MEREN, SOL_RING, COUNTERSPELL), crown(MEREN), add(SOL_RING, { now: minutesOn(1) }));
    const after = play(room, add(COUNTERSPELL, { now: minutesOn(2), override: true }));
    expect(after).toEqual({
      ...room,
      refusal: {
        code: 'identity',
        reason: 'Counterspell is blue — outside Meren of Clan Nel Toth\'s black-green identity.',
        cardId: COUNTERSPELL.id, overridable: false, breaks: [], beat: 0
      }
    });
    // Not even the date: a room that refused something has not been worked on.
    expect(after.updatedAt).toBe(minutesOn(1));
    expect(after.undo).toBe(room.undo);
    expect(after.deck).toBe(room.deck);
  });

  it('refuses a banned card, a second copy and a card it has never seen, each in the gate\'s words', () => {
    const room = play(table(MEREN, SOL_RING, MANA_CRYPT), crown(MEREN), add(SOL_RING));
    expect(play(room, add(MANA_CRYPT)).refusal).toMatchObject({ code: 'illegal', reason: 'Mana Crypt is banned in Commander.', overridable: false });
    expect(play(room, add(SOL_RING)).refusal).toMatchObject({
      code: 'singleton', reason: 'Sol Ring is already in the deck — Commander allows one copy of a card.', cardId: SOL_RING.id
    });
    expect(play(room, add(MEREN)).refusal).toMatchObject({ code: 'singleton', reason: 'Meren of Clan Nel Toth is already leading the deck.' });
    expect(play(room, act.deckAdd({ cardId: 'never-heard-of-it' })).refusal).toEqual({
      code: 'no-card', reason: 'That is not a card the room knows.', cardId: null, overridable: false, breaks: [], beat: 0
    });
    expect(play(room, act.deckAdd({})).refusal.code).toBe('no-card');
    expect(names(play(room, add(MANA_CRYPT), add(SOL_RING)))).toEqual(['Sol Ring']);
    // The refusal is stamped with the beat it happened in, so the screen can tell an old one from a new.
    expect(play(room, act.beatNext(), act.beatNext(), add(MANA_CRYPT)).refusal.beat).toBe(2);
  });

  it('asks the player before breaking a rule of the brief, and writes the exception down when they say so', () => {
    const room = play(table(MEREN, SOL_RING, LLANOWAR), crown(MEREN), act.ruleSet({ constraint: rule('perCard', { max: 1 }) }), add(LLANOWAR));
    const asked = play(room, add(SOL_RING));
    expect(asked.refusal).toEqual({
      code: 'perCard', reason: 'Sol Ring is $1.47 — over the $1-a-card rule.', cardId: SOL_RING.id, overridable: true,
      breaks: [{ kind: 'perCard', text: 'Sol Ring is $1.47 — over the $1-a-card rule.' }], beat: 0
    });
    expect(names(asked)).toEqual(['Llanowar Elves']);
    expect(asked.brief.exceptions).toEqual([]);

    const anyway = play(asked, add(SOL_RING, { override: true }));
    expect(names(anyway)).toEqual(['Llanowar Elves', 'Sol Ring']);
    expect(anyway.brief.exceptions).toEqual([{ cardId: SOL_RING.id, kinds: ['perCard'] }]);
    // The next thing the room does clears the last thing it would not.
    expect(anyway.refusal).toBeNull();
  });

  it('holds a guest and the auto-filler to the brief with no "anyway" about it', () => {
    const room = play(table(MEREN, SOL_RING), crown(MEREN), act.ruleSet({ constraint: rule('perCard', { max: 1 }) }));
    for (const source of ['guest', 'auto', 'somebody else']) {
      const after = play(room, add(SOL_RING, { source, override: true }));
      expect(after.refusal, source).toMatchObject({ code: 'perCard', overridable: false });
      expect(after.deck, source).toBe(room.deck);
    }
  });

  it('names the auto-filler on what the auto-filler adds', () => {
    const room = play(table(MEREN, LLANOWAR), crown(MEREN), add(LLANOWAR, { source: 'auto', role: 'ramp', why: 'The deck was short of ramp.' }));
    expect(room.deck.entries).toEqual([entry(LLANOWAR, { role: 'ramp', by: 'auto', why: 'The deck was short of ramp.' })]);
  });

  it('lets the player add a card whose price nobody knows, and refuses a guest the same card', () => {
    const room = play(table(MEREN, MIND_STONE), crown(MEREN), act.ruleSet({ constraint: rule('perCard', { max: 1 }) }));
    expect(names(play(room, add(MIND_STONE)))).toEqual(['Mind Stone']);
    expect(play(room, add(MIND_STONE)).brief.exceptions).toEqual([]);
    expect(play(room, add(MIND_STONE, { source: 'guest' })).refusal).toMatchObject({
      code: 'unverified', reason: 'Mind Stone has no price on record, so the $1-a-card rule cannot be checked.', overridable: false
    });
  });

  it('reads the engine level the caller stamped on the action, because a reducer has no index', () => {
    const room = play(table(MEREN, LLANOWAR), crown(MEREN), act.ruleSet({ constraint: rule('engineOnly') }));
    expect(names(play(room, add(LLANOWAR, { support: 'full', source: 'auto' })))).toEqual(['Llanowar Elves']);
    expect(play(room, add(LLANOWAR, { support: 'partial' })).refusal).toMatchObject({
      code: 'engineOnly', reason: 'Llanowar Elves is only partly engine-run — the brief is engine-run cards only.', overridable: true
    });
    expect(names(play(room, add(LLANOWAR, { supports: { [LLANOWAR.id]: 'full' }, support: 'none', source: 'auto' })))).toEqual(['Llanowar Elves']);
    // Nobody stamped it: not measured. That stops the filler and not the player.
    expect(play(room, add(LLANOWAR, { source: 'auto' })).refusal).toMatchObject({
      code: 'unverified', reason: 'Llanowar Elves has not been measured against the engine, so the engine-run rule cannot be checked.'
    });
    expect(names(play(room, add(LLANOWAR)))).toEqual(['Llanowar Elves']);
  });

  it('holds the deck to a budget as it fills', () => {
    const room = play(table(MEREN, SOL_RING, RAT_COLONY), crown(MEREN), act.ruleSet({ constraint: rule('budget', { total: 5 }) }), add(SOL_RING));
    expect(play(room, add(RAT_COLONY)).refusal).toMatchObject({
      code: 'budget', reason: 'Rat Colony is $5.44 — that takes the deck to $9.53, over the $5 budget.', overridable: true
    });
  });

  it('raises the quantity of a card already there, and only as far as the card allows', () => {
    let room = play(table(MEREN, NAZGUL, RAT_COLONY), crown(MEREN));
    for (let copy = 0; copy < 9; copy += 1) room = play(room, add(NAZGUL));
    expect(room.deck.entries).toEqual([entry(NAZGUL, { qty: 9 })]);
    const tenth = play(room, add(NAZGUL));
    expect(tenth.refusal).toMatchObject({ code: 'singleton', reason: 'The deck already has 9 copies of Nazgûl — the most that card allows.' });
    expect(tenth.deck).toBe(room.deck);
    for (let copy = 0; copy < 12; copy += 1) room = play(room, add(RAT_COLONY));
    expect(room.deck.entries[1]).toEqual(entry(RAT_COLONY, { qty: 12 }));
    expect(deckCount(room)).toBe(22);
  });

  it('takes a card off the Maybe board when it goes into the deck', () => {
    const room = play(table(MEREN, SOL_RING, LLANOWAR), crown(MEREN), act.deckMaybe({ cardId: SOL_RING.id, reason: 'Later.' }), act.deckMaybe({ cardId: LLANOWAR.id }));
    expect(benched(room)).toEqual(['Sol Ring', 'Llanowar Elves']);
    const after = play(room, add(SOL_RING));
    expect(names(after)).toEqual(['Sol Ring']);
    expect(after.maybe).toEqual([{ cardId: LLANOWAR.id, reason: '' }]);
  });
});

describe('crowning a commander', () => {
  it('moves ONE copy out of the ninety-nine when the deck runs several of a legend that allows it', () => {
    // No such card is in the pool; this is one, made from a legend that is.
    const MANY = frozen({ ...HAPATRA, id: 'many-legend', oracleId: 'many-legend-oracle', name: 'Legend of Many', frontName: 'Legend of Many',
      rulesText: 'A deck can have any number of cards named Legend of Many.' });
    const held = play(table(MEREN, MANY), crown(MEREN), act.deckAdd({ cardId: MANY.id }), act.deckQty({ cardId: MANY.id, qty: 6 }));
    expect(deckCount(held)).toBe(7);
    const crowned = play(held, crown(MANY));
    expect(crowned.deck.commanderId).toBe(MANY.id);
    // Five are still in the ninety-nine: the others did not go anywhere.
    expect(crowned.deck.entries).toMatchObject([{ cardId: MANY.id, qty: 5 }]);
    expect(deckCount(crowned)).toBe(6);
    expect(crowned.maybe.map(item => item.cardId)).toEqual([MEREN.id]);
    // The only copy, crowned, leaves the ninety-nine as it always did.
    const single = play(table(MEREN, HAPATRA), crown(MEREN), add(HAPATRA), crown(HAPATRA));
    expect(single.deck.entries).toEqual([]);
  });

  it('puts a card that can lead in the command zone', () => {
    const room = play(table(MEREN), crown(MEREN, { by: 'liliana', now: minutesOn(1) }));
    expect(commanderOf(room)).toBe(MEREN);
    expect(room.deck).toEqual({ name: '', commanderId: MEREN.id, backgroundId: null, entries: [] });
    expect(identityOf(room)).toEqual(['B', 'G']);
    expect(room.updatedAt).toBe(minutesOn(1));
  });

  it('refuses a card that cannot lead, and changes nothing else', () => {
    const room = table(MEREN, SOL_RING, MANA_CRYPT, AGENT);
    expect(play(room, crown(SOL_RING))).toEqual({
      ...room,
      refusal: {
        code: 'not-a-commander',
        reason: 'Sol Ring cannot lead a deck — a commander is a legendary creature, or a card that says it can be one.',
        // Rule 0 would let it lead, and the refusal says there is that way in.
        cardId: SOL_RING.id, overridable: false, breaks: [], beat: 0, waivable: true
      }
    });
    expect(play(room, crown(AGENT)).refusal.reason).toBe('Agent of the Iron Throne is a Background — it stands beside a commander, it does not lead.');
    expect(play(room, crown(MEREN), crown(MEREN)).refusal).toMatchObject({ code: 'singleton', reason: 'Meren of Clan Nel Toth is already leading the deck.' });
  });

  it('moves a card crowned out of the ninety-nine: it is not in the deck twice', () => {
    const room = play(table(HAPATRA, SOL_RING), add(HAPATRA), add(SOL_RING), crown(HAPATRA));
    expect(room.deck.commanderId).toBe(HAPATRA.id);
    expect(names(room)).toEqual(['Sol Ring']);
    expect(deckCount(room)).toBe(2);
  });

  it('sends the cards outside the new colours to the Maybe board with the reason, and deletes none', () => {
    const before = play(table(WILSON, LLANOWAR, FEED_THE_SWARM, SOL_RING, DEADLY_DISPUTE), add(LLANOWAR), add(FEED_THE_SWARM), add(SOL_RING), add(DEADLY_DISPUTE));
    expect(names(before)).toHaveLength(4);
    const room = play(before, crown(WILSON));
    expect(names(room)).toEqual(['Llanowar Elves', 'Sol Ring']);
    expect(room.maybe).toEqual([
      { cardId: FEED_THE_SWARM.id, reason: 'Feed the Swarm is black — outside Wilson, Refined Grizzly\'s green identity.' },
      { cardId: DEADLY_DISPUTE.id, reason: 'Deadly Dispute is black — outside Wilson, Refined Grizzly\'s green identity.' }
    ]);
    expect(deckLegality(room).lights.identity).toBe('ok');
    // One undo has them back, and the commander off the throne.
    const undone = play(room, act.deckUndo());
    expect(undone.deck).toBe(before.deck);
    expect(undone.maybe).toBe(before.maybe);
  });

  it('steps the old commander down to the Maybe board', () => {
    const room = play(table(MEREN, HAPATRA), crown(MEREN), crown(HAPATRA));
    expect(room.deck.commanderId).toBe(HAPATRA.id);
    expect(room.maybe).toEqual([{ cardId: MEREN.id, reason: 'Led the deck before Hapatra, Vizier of Poisons.' }]);
    // And straight back off it when it is crowned again.
    const back = play(room, crown(MEREN));
    expect(back.deck.commanderId).toBe(MEREN.id);
    expect(back.maybe).toEqual([{ cardId: HAPATRA.id, reason: 'Led the deck before Meren of Clan Nel Toth.' }]);
  });

  it('asks before crowning a commander the brief rules out, and records the exception', () => {
    const room = play(table(MEREN, HAPATRA), act.ruleSet({ constraint: rule('perCard', { max: 1 }) }), act.ruleSet({ constraint: rule('rarity', { max: 'common' }) }));
    // A commander is not held to the rarity cap; the price cap it is.
    expect(play(room, crown(HAPATRA)).deck.commanderId).toBe(HAPATRA.id);
    expect(play(room, crown(MEREN)).refusal).toMatchObject({
      code: 'perCard', reason: 'Meren of Clan Nel Toth is $2.62 — over the $1-a-card rule.', overridable: true
    });
    const anyway = play(room, crown(MEREN, { override: true }));
    expect(anyway.deck.commanderId).toBe(MEREN.id);
    expect(anyway.brief.exceptions).toEqual([{ cardId: MEREN.id, kinds: ['perCard'] }]);
    expect(play(room, crown(MEREN, { override: true, source: 'guest' })).refusal).toMatchObject({ code: 'perCard', overridable: false });
  });
});

describe('a Background', () => {
  const paired = () => play(table(WILSON, AGENT, MEREN, LLANOWAR, FEED_THE_SWARM), crown(WILSON), act.deckBackground({ cardId: AGENT.id }));

  it('stands beside a commander that chooses one, and widens the colours', () => {
    const room = paired();
    expect(backgroundOf(room)).toBe(AGENT);
    expect(identityOf(room)).toEqual(['B', 'G']);
    expect(deckCount(room)).toBe(2);
    expect(names(play(room, add(FEED_THE_SWARM)))).toEqual(['Feed the Swarm']);
  });

  it('is refused beside a commander that does not choose one', () => {
    const room = play(table(MEREN, AGENT, SOL_RING), crown(MEREN));
    expect(play(room, act.deckBackground({ cardId: AGENT.id }))).toEqual({
      ...room,
      refusal: {
        code: 'not-a-background',
        reason: 'Meren of Clan Nel Toth does not choose a Background, so Agent of the Iron Throne cannot join it.',
        cardId: AGENT.id, overridable: false, breaks: [], beat: 0
      }
    });
    expect(play(room, act.deckBackground({ cardId: SOL_RING.id })).refusal.reason).toBe('Sol Ring is not a Background.');
    expect(play(table(AGENT), act.deckBackground({ cardId: AGENT.id })).refusal.reason)
      .toBe('Agent of the Iron Throne needs a commander to stand beside, and none is crowned yet.');
  });

  it('takes its colours with it when it is sent away, and the cards that needed them go to the Maybe board', () => {
    const room = play(paired(), add(LLANOWAR), add(FEED_THE_SWARM), act.deckBackground({ cardId: null }));
    expect(room.deck.backgroundId).toBeNull();
    expect(identityOf(room)).toEqual(['G']);
    expect(names(room)).toEqual(['Llanowar Elves']);
    expect(room.maybe).toEqual([{ cardId: FEED_THE_SWARM.id, reason: 'Feed the Swarm is black — outside Wilson, Refined Grizzly\'s green identity.' }]);
    expect(play(room, act.deckBackground({ cardId: null }))).toBe(room);
  });

  it('goes to the Maybe board when a commander that chooses none is crowned over it', () => {
    const room = play(paired(), add(LLANOWAR), crown(MEREN));
    expect(room.deck).toMatchObject({ commanderId: MEREN.id, backgroundId: null });
    expect(room.maybe).toEqual([
      { cardId: WILSON.id, reason: 'Led the deck before Meren of Clan Nel Toth.' },
      { cardId: AGENT.id, reason: 'Meren of Clan Nel Toth does not choose a Background.' }
    ]);
    expect(names(room)).toEqual(['Llanowar Elves']);
  });

  it('is left with nobody to stand beside when the commander is removed', () => {
    const room = play(paired(), act.deckRemove({ cardId: WILSON.id }));
    expect(room.deck).toMatchObject({ commanderId: null, backgroundId: null });
    expect(room.maybe).toEqual([{ cardId: AGENT.id, reason: 'There is no commander to stand beside.' }]);
  });

  it('gives way to another, which takes its place', () => {
    const chef = card('Master Chef');
    const room = play(paired(), act.deckBackground({ cardId: chef.id, cards: [chef] }));
    expect(room.deck.backgroundId).toBe(chef.id);
    expect(room.maybe).toEqual([{ cardId: AGENT.id, reason: 'Stood beside Wilson, Refined Grizzly before Master Chef.' }]);
    expect(identityOf(room)).toEqual(['G']);
  });
});

describe('editing the deck', () => {
  const built = () => play(table(MEREN, SOL_RING, LLANOWAR, RAT_COLONY, NAZGUL), crown(MEREN), add(SOL_RING), add(LLANOWAR), add(RAT_COLONY));

  it('removes a card, all its copies', () => {
    const room = play(built(), add(RAT_COLONY), act.deckRemove({ cardId: RAT_COLONY.id }));
    expect(names(room)).toEqual(['Sol Ring', 'Llanowar Elves']);
    expect(room.maybe).toEqual([]);
  });

  it('removes the commander from the command zone', () => {
    const room = play(built(), act.deckRemove({ cardId: MEREN.id }));
    expect(room.deck.commanderId).toBeNull();
    expect(names(room)).toHaveLength(3);
  });

  it('sets a quantity down freely and up only through the gate', () => {
    const room = built();
    expect(play(room, act.deckQty({ cardId: RAT_COLONY.id, qty: 30 })).deck.entries[2].qty).toBe(30);
    expect(play(room, act.deckQty({ cardId: RAT_COLONY.id, qty: 30 }), act.deckQty({ cardId: RAT_COLONY.id, qty: 4.9 })).deck.entries[2].qty).toBe(4);
    expect(names(play(room, act.deckQty({ cardId: RAT_COLONY.id, qty: 0 })))).toEqual(['Sol Ring', 'Llanowar Elves']);
    expect(names(play(room, act.deckQty({ cardId: RAT_COLONY.id, qty: -3 })))).toEqual(['Sol Ring', 'Llanowar Elves']);

    const two = play(room, act.deckQty({ cardId: SOL_RING.id, qty: 2 }));
    expect(two).toEqual({ ...room, refusal: expect.objectContaining({ code: 'singleton', cardId: SOL_RING.id }) });
    // A hundred and one is refused whole: none of the copies before it go in.
    const full = play(room, act.deckQty({ cardId: RAT_COLONY.id, qty: 98 }));
    expect(full.refusal).toMatchObject({ code: 'full', reason: 'The deck is already at 100 cards — something has to come out before Rat Colony goes in.' });
    expect(full.deck).toBe(room.deck);
    expect(deckCount(play(room, act.deckQty({ cardId: RAT_COLONY.id, qty: 97 })))).toBe(100);
  });

  it('counts every copy more against the brief', () => {
    const room = play(built(), act.ruleSet({ constraint: rule('budget', { total: 20 }) }));
    // Meren 2.62 + Sol Ring 1.47 + Llanowar Elves 0.29 + three Rat Colony at 5.44 is 20.70.
    const asked = play(room, act.deckQty({ cardId: RAT_COLONY.id, qty: 3 }));
    expect(asked.refusal).toMatchObject({ code: 'budget', overridable: true, reason: 'Rat Colony is $5.44 — that takes the deck to $20.70, over the $20 budget.' });
    expect(asked.deck).toBe(room.deck);
    const anyway = play(room, act.deckQty({ cardId: RAT_COLONY.id, qty: 3, override: true }));
    expect(anyway.deck.entries[2].qty).toBe(3);
    expect(anyway.brief.exceptions).toEqual([{ cardId: RAT_COLONY.id, kinds: ['budget'] }]);
  });

  it('adds to what is already written against a card, and un-writes nothing', () => {
    // Hapatra is $0.33. One Rat Colony breaks the price cap; the second also breaks the budget.
    const two = play(table(HAPATRA, RAT_COLONY), crown(HAPATRA), act.ruleSet({ constraint: rule('perCard', { max: 1 }) }),
      act.ruleSet({ constraint: rule('budget', { total: 9 }) }), add(RAT_COLONY, { override: true }));
    expect(two.brief.exceptions).toEqual([{ cardId: RAT_COLONY.id, kinds: ['perCard'] }]);
    const three = play(two, add(RAT_COLONY, { override: true }));
    expect(three.brief.exceptions).toEqual([{ cardId: RAT_COLONY.id, kinds: ['perCard', 'budget'] }]);
    // With the budget raised a third copy breaks only the price cap. The budget it broke before is still on record.
    const four = play(three, act.ruleSet({ constraint: rule('budget', { total: 20 }) }), add(RAT_COLONY, { override: true }));
    expect(four.deck.entries[0].qty).toBe(3);
    expect(four.brief.exceptions).toEqual([{ cardId: RAT_COLONY.id, kinds: ['perCard', 'budget'] }]);
  });

  it('re-files a card under another row', () => {
    const room = play(built(), act.deckRole({ cardId: LLANOWAR.id, role: 'theme' }));
    expect(room.deck.entries.map(one => one.role)).toEqual(['ramp', 'theme', 'other']);
  });

  it('names the deck, on one line and no longer than sixty characters', () => {
    expect(play(built(), act.deckRename({ name: '  Pocket   Change\nZombies ' })).deck.name).toBe('Pocket Change Zombies');
    expect(play(built(), act.deckRename({ name: 'x'.repeat(200) })).deck.name).toHaveLength(60);
    expect(play(built(), act.deckRename({ name: 'A' }), act.deckRename({ name: '' })).deck.name).toBe('');
    expect(play(built(), act.deckRename({})).deck.name).toBe('');
  });

  it('benches a card from the deck, from anywhere else, and the commander too', () => {
    const room = play(built(), act.deckMaybe({ cardId: SOL_RING.id, reason: 'Too good.' }), act.deckMaybe({ cardId: NAZGUL.id, reason: 'Nine of these?' }));
    expect(names(room)).toEqual(['Llanowar Elves', 'Rat Colony']);
    expect(room.maybe).toEqual([{ cardId: SOL_RING.id, reason: 'Too good.' }, { cardId: NAZGUL.id, reason: 'Nine of these?' }]);
    // Said again, only a new reason is news.
    expect(play(room, act.deckMaybe({ cardId: NAZGUL.id }))).toBe(room);
    expect(play(room, act.deckMaybe({ cardId: NAZGUL.id, reason: 'Nine of these?' }))).toBe(room);
    expect(play(room, act.deckMaybe({ cardId: NAZGUL.id, reason: 'Maybe three.' })).maybe[1].reason).toBe('Maybe three.');

    const uncrowned = play(room, act.deckMaybe({ cardId: MEREN.id, reason: 'Not this week.' }));
    expect(uncrowned.deck.commanderId).toBeNull();
    expect(uncrowned.maybe[2]).toEqual({ cardId: MEREN.id, reason: 'Not this week.' });
  });

  it('takes a card off the Maybe board without putting it anywhere', () => {
    const room = play(built(), act.deckMaybe({ cardId: SOL_RING.id }), act.deckMaybe({ cardId: NAZGUL.id }));
    const dropped = play(room, act.deckUnmaybe({ cardId: SOL_RING.id }));
    expect(benched(dropped)).toEqual(['Nazgûl']);
    expect(dropped.deck).toBe(room.deck);
    // "Remove" on a card that is only on the board means the same thing.
    expect(play(room, act.deckRemove({ cardId: NAZGUL.id })).maybe).toEqual([{ cardId: SOL_RING.id, reason: '' }]);
  });

  it('never has a card in the deck and on the Maybe board at once', () => {
    let room = built();
    for (const action of [
      act.deckMaybe({ cardId: SOL_RING.id }), add(SOL_RING), act.deckMaybe({ cardId: LLANOWAR.id }), act.deckUndo(),
      act.deckMaybe({ cardId: MEREN.id }), crown(MEREN), act.ruleSet({ constraint: rule('perCard', { max: 1 }) }), add(SOL_RING, { override: true })
    ]) {
      room = play(room, action);
      const seated = new Set([room.deck.commanderId, room.deck.backgroundId, ...room.deck.entries.map(one => one.cardId)]);
      expect(room.maybe.filter(one => seated.has(one.cardId)), action.type).toEqual([]);
    }
  });
});

describe('the basics', () => {
  it('are handed out as lands by the room, a line per basic', () => {
    const room = play(table(MEREN), crown(MEREN), act.deckBasics({ basics: { B: 2, G: 1, W: 0 }, cards: [SWAMP, FOREST] }));
    expect(room.deck.entries).toEqual([
      entry(SWAMP, { qty: 2, role: 'land', by: 'auto' }),
      entry(FOREST, { qty: 1, role: 'land', by: 'auto' })
    ]);
    expect(room.undo).toHaveLength(2);
  });

  it('go on the line already in the deck, whatever printing is brought next', () => {
    expect([OTHER_SWAMP.name, OTHER_SWAMP.oracleId, OTHER_SWAMP.id === SWAMP.id]).toEqual(['Swamp', SWAMP.oracleId, false]);
    const room = play(table(MEREN), crown(MEREN), act.deckBasics({ basics: { B: 2 }, cards: [SWAMP] }));
    const more = play(room, act.deckBasics({ basics: { B: 3 }, cards: [OTHER_SWAMP] }));
    expect(more.deck.entries).toEqual([entry(SWAMP, { qty: 5, role: 'land', by: 'auto' })]);
    expect(play(room, act.deckBasics({ basics: { B: 1 }, cards: [SNOW_SWAMP] })).deck.entries[0].qty).toBe(3);
  });

  it('are the printing the caller brought, when the deck has none of them yet', () => {
    // The room already holds one Swamp, from a pack; the other is the one handed over to use.
    const room = play(table(MEREN, SWAMP), crown(MEREN), act.deckBasics({ basics: { B: 2 }, cards: [OTHER_SWAMP] }));
    expect(room.deck.entries).toEqual([entry(OTHER_SWAMP, { qty: 2, role: 'land', by: 'auto' })]);
    // Brought nothing, the room hands out the one it holds.
    expect(play(table(MEREN, SWAMP), crown(MEREN), act.deckBasics({ basics: { B: 1 } })).deck.entries).toEqual([entry(SWAMP, { role: 'land', by: 'auto' })]);
  });

  it('are Wastes for a colourless commander', () => {
    const room = play(table(KOZILEK), crown(KOZILEK), act.deckBasics({ basics: { C: 3 }, cards: [WASTES] }));
    expect(room.deck.entries).toEqual([entry(WASTES, { qty: 3, role: 'land', by: 'auto' })]);
  });

  it('go through the gate like any card, all of them or none', () => {
    const room = play(table(MEREN), crown(MEREN));
    const after = play(room, act.deckBasics({ basics: { B: 4, R: 1 }, cards: [SWAMP, MOUNTAIN] }));
    expect(after.refusal).toMatchObject({
      code: 'identity', reason: 'Mountain is red — outside Meren of Clan Nel Toth\'s black-green identity.', cardId: MOUNTAIN.id
    });
    expect(after.deck).toBe(room.deck);
    expect(after.undo).toBe(room.undo);
  });

  it('are never handed out past a hundred cards', () => {
    const room = play(table(MEREN, RAT_COLONY), crown(MEREN), add(RAT_COLONY), act.deckQty({ cardId: RAT_COLONY.id, qty: 97 }));
    expect(deckCount(room)).toBe(98);
    const over = play(room, act.deckBasics({ basics: { B: 3 }, cards: [SWAMP] }));
    expect(over.refusal).toMatchObject({ code: 'full' });
    expect(over.deck).toBe(room.deck);
    expect(deckCount(play(room, act.deckBasics({ basics: { B: 2 }, cards: [SWAMP] })))).toBe(100);
  });

  it('say so when the room has no such land to hand out', () => {
    const room = play(table(MEREN), crown(MEREN));
    expect(play(room, act.deckBasics({ basics: { G: 2 }, cards: [SWAMP, SNOW_SWAMP] }))).toEqual({
      ...room,
      cards: { ...room.cards, [SWAMP.id]: SWAMP, [SNOW_SWAMP.id]: SNOW_SWAMP },
      refusal: { code: 'no-card', reason: 'The room has no Forest to hand out.', cardId: null, overridable: false, breaks: [], beat: 0 }
    });
    // A snow-covered basic is not the basic it is named after.
    expect(play(room, act.deckBasics({ basics: { B: 1 }, cards: [SNOW_SWAMP] })).refusal.reason).toBe('The room has no Swamp to hand out.');
  });
});

describe('undo', () => {
  it('keeps a snapshot for every action that changed the deck, and for no other', () => {
    let room = table(MEREN, SOL_RING, LLANOWAR, COUNTERSPELL);
    const steps = [
      [crown(MEREN), 1], [add(SOL_RING), 2], [add(COUNTERSPELL), 2], [act.beatNext(), 2], [act.viewSet({ view: 'build' }), 2],
      [act.deckRole({ cardId: SOL_RING.id, role: 'other' }), 3], [act.deckRename({ name: 'Rings' }), 4], [act.deckMaybe({ cardId: LLANOWAR.id }), 5],
      [act.deckUnmaybe({ cardId: LLANOWAR.id }), 6], [act.talkAdd({ line: line('t1', 'Go on, then.') }), 6], [act.deckSaved({ deckId: 'deck_1', now: NOW }), 6],
      [act.ruleSet({ constraint: rule('budget', { total: 500 }) }), 6], [act.deckRemove({ cardId: SOL_RING.id }), 7]
    ];
    for (const [action, depth] of steps) {
      room = play(room, action);
      expect(room.undo, action.type).toHaveLength(depth);
    }
  });

  it('walks the deck back one change at a time, and then has nothing left to undo', () => {
    const start = table(MEREN, SOL_RING, LLANOWAR);
    const one = play(start, crown(MEREN));
    const two = play(one, add(SOL_RING));
    const three = play(two, add(LLANOWAR));
    const back = play(three, act.deckUndo());
    expect(back.deck).toBe(two.deck);
    expect(back.undo).toHaveLength(2);
    const again = play(back, act.deckUndo(), act.deckUndo());
    expect(again.deck).toBe(start.deck);
    expect(again.undo).toEqual([]);
    expect(play(again, act.deckUndo())).toBe(again);
  });

  it('brings back what a rule swept away, with the exceptions as they were', () => {
    const before = play(table(MEREN, SOL_RING, LLANOWAR, RAT_COLONY), crown(MEREN), act.ruleSet({ constraint: rule('perCard', { max: 6 }) }),
      add(SOL_RING), add(LLANOWAR), add(RAT_COLONY), act.ruleSet({ constraint: rule('rarity', { max: 'common' }) }), act.deckUndo(),
      act.deckRemove({ cardId: SOL_RING.id }), add(SOL_RING, { override: true }));
    expect(before.brief.exceptions).toEqual([{ cardId: SOL_RING.id, kinds: ['rarity'] }]);
    const swept = play(before, act.ruleSet({ constraint: rule('perCard', { max: 1 }) }));
    expect(names(swept)).toEqual(['Llanowar Elves']);
    expect(swept.brief.exceptions).toEqual([]);
    const undone = play(swept, act.deckUndo());
    expect(names(undone)).toEqual(['Llanowar Elves', 'Rat Colony', 'Sol Ring']);
    expect(undone.maybe).toEqual([]);
    expect(undone.brief.exceptions).toEqual([{ cardId: SOL_RING.id, kinds: ['rarity'] }]);
    // The rule itself still stands, and its chip says who breaks it.
    expect(undone.brief.constraints.find(one => one.kind === 'perCard').params).toEqual({ max: 1 });
    expect(chipFor(rule('perCard', { max: 1 }), undone).state).toBe('over');
  });

  it('an action that joins the step before it takes no snapshot of its own, so one undo takes the run back', () => {
    const start = play(table(MEREN, SOL_RING, LLANOWAR, MIND_STONE), crown(MEREN));
    const first = play(start, add(SOL_RING));
    const run = play(first, { ...add(LLANOWAR), joined: true }, { ...add(MIND_STONE), joined: true }, { ...act.deckMaybe({ cardId: MIND_STONE.id }), joined: true });
    expect(names(run)).toEqual(['Sol Ring', 'Llanowar Elves']);
    expect(run.undo).toHaveLength(first.undo.length);
    const back = play(run, act.deckUndo());
    expect(back.deck).toBe(start.deck);
    expect(back.maybe).toBe(start.maybe);
    // With nothing before it to join, a joined action is a step of its own: it is never un-undoable.
    const bare = table(MEREN);
    const alone = play(bare, { ...crown(MEREN), joined: true });
    expect(alone.undo).toHaveLength(1);
    expect(play(alone, act.deckUndo()).deck).toBe(bare.deck);
  });

  it('is twenty deep, the oldest change forgotten first', () => {
    let room = play(table(MEREN, RAT_COLONY), crown(MEREN));
    for (let copy = 0; copy < 25; copy += 1) room = play(room, add(RAT_COLONY));
    expect(room.undo).toHaveLength(20);
    for (let step = 0; step < 20; step += 1) room = play(room, act.deckUndo());
    expect(room.deck.entries[0].qty).toBe(5);
    expect(play(room, act.deckUndo())).toBe(room);
  });
});

describe('the brief', () => {
  it('is set whole, each rule made safe to keep and signed by who set it', () => {
    const room = play(table(), act.briefSet({
      title: '  Pocket Change   Zombies ', by: 'brief', now: minutesOn(1),
      constraints: [{ kind: 'perCard', params: { max: '$1' } }, { kind: 'tribe', params: { type: 'Zombies' } }, { kind: 'nonsense', params: {} }, rule('rarity', { max: 'uncommon' }, 'liliana')]
    }));
    expect(room.brief.title).toBe('Pocket Change Zombies');
    expect(room.brief.constraints).toEqual([
      { kind: 'perCard', params: { max: 1 }, by: 'brief' },
      { kind: 'rarity', params: { max: 'uncommon' }, by: 'liliana' },
      { kind: 'tribe', params: { type: 'zombie', goal: 25 }, by: 'brief' }
    ]);
    expect(room.updatedAt).toBe(minutesOn(1));
  });

  it('keeps one rule of a kind, the last said', () => {
    const room = play(table(), act.ruleSet({ constraint: rule('perCard', { max: 2 }) }), act.ruleSet({ constraint: rule('per_card', { max: 1 }, 'jace') }));
    expect(room.brief.constraints).toEqual([{ kind: 'perCard', params: { max: 1 }, by: 'jace' }]);
    expect(play(room, act.ruleRemove({ kind: 'per_card' })).brief.constraints).toEqual([]);
  });

  it('forgets what the probe said about the brief before', () => {
    const probed = play(table(), act.briefSet({ title: 'A', constraints: [rule('perCard', { max: 1 })] }), act.briefProbe({ probe: { state: 'ok', commanders: 412, cards: 9031.7 } }));
    expect(probed.brief.probe).toEqual({ state: 'ok', commanders: 412, cards: 9031 });
    expect(play(probed, act.briefProbe({ probe: { state: 'thinking', commanders: -4 } })).brief.probe).toEqual({ state: 'idle', commanders: null, cards: null });
    expect(play(probed, act.ruleSet({ constraint: rule('mvCap', { max: 3 }) })).brief.probe).toEqual({ state: 'idle', commanders: null, cards: null });
    // A new title alone is the same brief.
    expect(play(probed, act.briefSet({ title: 'B' })).brief).toEqual({ ...probed.brief, title: 'B' });
  });

  it('sends the cards a new rule rules out to the Maybe board, and leaves the rest', () => {
    const before = play(table(MEREN, SOL_RING, LLANOWAR, RAT_COLONY, MIND_STONE), crown(MEREN), add(SOL_RING), add(LLANOWAR), add(RAT_COLONY), add(MIND_STONE));
    const room = play(before, act.ruleSet({ constraint: rule('perCard', { max: 1 }) }));
    // Mind Stone has no price on record: a rule nobody could check moves nothing.
    expect(names(room)).toEqual(['Llanowar Elves', 'Mind Stone']);
    expect(room.maybe).toEqual([
      { cardId: SOL_RING.id, reason: 'Sol Ring is $1.47 — over the $1-a-card rule.' },
      { cardId: RAT_COLONY.id, reason: 'Rat Colony is $5.44 — over the $1-a-card rule.' }
    ]);
    expect(room.undo).toHaveLength(before.undo.length + 1);
  });

  it('leaves alone a card the player already added anyway', () => {
    const room = play(table(MEREN, SOL_RING, RAT_COLONY), crown(MEREN), act.ruleSet({ constraint: rule('perCard', { max: 1 }) }),
      add(SOL_RING, { override: true }), act.ruleSet({ constraint: rule('perCard', { max: 0.5 }) }));
    expect(names(room)).toEqual(['Sol Ring']);
    expect(room.brief.exceptions).toEqual([{ cardId: SOL_RING.id, kinds: ['perCard'] }]);
  });

  it('sweeps for the engine rule only the cards the caller looked up', () => {
    const before = play(table(MEREN, SOL_RING, LLANOWAR), crown(MEREN), add(SOL_RING), add(LLANOWAR));
    const engineOnly = { constraint: rule('engineOnly') };
    expect(names(play(before, act.ruleSet(engineOnly)))).toEqual(['Sol Ring', 'Llanowar Elves']);
    // `support` is about a card in hand. There is none here, so it says nothing of the deck.
    expect(names(play(before, act.ruleSet({ ...engineOnly, support: 'none' })))).toEqual(['Sol Ring', 'Llanowar Elves']);
    const swept = play(before, act.ruleSet({ ...engineOnly, supports: { [SOL_RING.id]: 'full', [LLANOWAR.id]: 'none' } }));
    expect(names(swept)).toEqual(['Sol Ring']);
    expect(swept.maybe).toEqual([{ cardId: LLANOWAR.id, reason: 'Llanowar Elves needs the AI judge — the brief is engine-run cards only.' }]);
  });

  it('drops an exception when its rule goes, or its card does', () => {
    const room = play(table(MEREN, SOL_RING, RAT_COLONY), crown(MEREN), act.ruleSet({ constraint: rule('perCard', { max: 1 }) }),
      act.ruleSet({ constraint: rule('rarity', { max: 'common' }) }), add(SOL_RING, { override: true }), add(RAT_COLONY, { override: true }));
    expect(room.brief.exceptions).toEqual([{ cardId: SOL_RING.id, kinds: ['perCard', 'rarity'] }, { cardId: RAT_COLONY.id, kinds: ['perCard'] }]);
    expect(play(room, act.ruleRemove({ kind: 'perCard' })).brief.exceptions).toEqual([{ cardId: SOL_RING.id, kinds: ['rarity'] }]);
    expect(play(room, act.deckRemove({ cardId: SOL_RING.id })).brief.exceptions).toEqual([{ cardId: RAT_COLONY.id, kinds: ['perCard'] }]);
    expect(play(room, act.deckMaybe({ cardId: RAT_COLONY.id })).brief.exceptions).toEqual([{ cardId: SOL_RING.id, kinds: ['perCard', 'rarity'] }]);
  });

  it('counts a card outside the brief\'s colours as the brief\'s to break until a commander is crowned', () => {
    const room = play(table(COUNTERSPELL, MEREN), act.ruleSet({ constraint: rule('colors', { identity: ['B', 'G'] }) }));
    expect(play(room, add(COUNTERSPELL)).refusal).toMatchObject({ code: 'colors', reason: 'Counterspell is blue — the brief keeps to black-green.', overridable: true });
    const anyway = play(room, add(COUNTERSPELL, { override: true }));
    expect(names(anyway)).toEqual(['Counterspell']);
    // Crowned, the colours are the format's, and no exception excuses those.
    const crowned = play(anyway, crown(MEREN));
    expect(names(crowned)).toEqual([]);
    expect(benched(crowned)).toEqual(['Counterspell']);
    expect(crowned.brief.exceptions).toEqual([]);
  });
});

describe('packs, the pool and the spread', () => {
  const pack = (id, cards, extra = {}) => ({
    id, kind: 'brew', label: 'Brew pack', by: null, setCode: null, seed: 99, revealed: 0,
    slots: cards.map((one, i) => ({ cardId: one.id, slot: i === cards.length - 1 ? 'signpost' : 'theme' })), ...extra
  });

  it('opens a pack, learns its cards and pools every one of them at once', () => {
    const room = play(table(), act.packOpen({ pack: pack('p1', [SOL_RING, LLANOWAR, MEREN]), cards: [SOL_RING, LLANOWAR, MEREN], now: minutesOn(1) }));
    expect(room.packs).toEqual([pack('p1', [SOL_RING, LLANOWAR, MEREN])]);
    expect(room.pool).toEqual([SOL_RING.id, LLANOWAR.id, MEREN.id]);
    expect(Object.keys(room.cards)).toEqual([SOL_RING.id, LLANOWAR.id, MEREN.id]);
    // Face down or not, a pooled card can go straight into the deck.
    expect(names(play(room, add(SOL_RING)))).toEqual(['Sol Ring']);
    expect(room.updatedAt).toBe(minutesOn(1));
  });

  it('pools a card once however many packs it turns up in, and opens a pack once', () => {
    const first = act.packOpen({ pack: pack('p1', [SOL_RING, LLANOWAR]), cards: [SOL_RING, LLANOWAR] });
    const room = play(table(), first, act.packOpen({ pack: pack('p2', [LLANOWAR, CULTIVATE], { kind: 'guest', by: 'liliana' }), cards: [CULTIVATE] }));
    expect(room.pool).toEqual([SOL_RING.id, LLANOWAR.id, CULTIVATE.id]);
    expect(room.packs.map(one => [one.id, one.kind, one.by])).toEqual([['p1', 'brew', null], ['p2', 'guest', 'liliana']]);
    expect(play(room, first)).toBe(room);
  });

  it('keeps no slot for a card it was not given, and no pack with nothing in it', () => {
    const room = play(table(), act.packOpen({ pack: pack('p1', [SOL_RING, LLANOWAR]), cards: [SOL_RING] }));
    expect(room.packs[0].slots).toEqual([{ cardId: SOL_RING.id, slot: 'theme' }]);
    expect(room.pool).toEqual([SOL_RING.id]);
    expect(play(room, act.packOpen({ pack: pack('p2', [CULTIVATE]) })).packs).toHaveLength(1);
    expect(play(room, act.packOpen({ pack: pack('p3', [SOL_RING], { kind: 'mystery' }) })).packs).toHaveLength(1);
  });

  it('keeps a set pack\'s code as a plain set code, or not at all', () => {
    const opened = (extra) => play(table(SOL_RING), act.packOpen({ pack: pack('p1', [SOL_RING], { kind: 'set', label: '  Modern   Horizons 3 ', seed: -1, revealed: 7, ...extra }) })).packs[0];
    expect(opened({ setCode: 'MH3' })).toEqual({
      id: 'p1', kind: 'set', label: 'Modern Horizons 3', by: null, setCode: 'mh3', seed: 4294967295, slots: [{ cardId: SOL_RING.id, slot: 'signpost' }], revealed: 1
    });
    expect(opened({ setCode: 'mh3 or t:land' }).setCode).toBeNull();
    expect(opened({ setCode: 7 }).setCode).toBeNull();
  });

  it('turns cards face up to a total, never back down, and all of them when no number is given', () => {
    const open = play(table(), act.packOpen({ pack: pack('p1', [SOL_RING, LLANOWAR, CULTIVATE, MEREN]), cards: [SOL_RING, LLANOWAR, CULTIVATE, MEREN] }));
    const two = play(open, act.packReveal({ packId: 'p1', count: 2 }));
    expect(two.packs[0].revealed).toBe(2);
    // Said twice, nothing is turned twice.
    expect(play(two, act.packReveal({ packId: 'p1', count: 2 }))).toBe(two);
    expect(play(two, act.packReveal({ packId: 'p1', count: 1 }))).toBe(two);
    expect(play(two, act.packReveal({ packId: 'p1', count: 99 })).packs[0].revealed).toBe(4);
    expect(play(open, act.packReveal({ packId: 'p1' })).packs[0].revealed).toBe(4);
    expect(two.pool).toBe(open.pool);
  });

  it('deals a spread of the cards it holds, by ref, and clears it', () => {
    const spread = {
      id: 's1', beat: 3, ask: { role: 'ramp', maxUsd: 2, deep: true, nested: { no: 1 } }, source: 'scryfall',
      cards: [{ ref: 'c1', cardId: SOL_RING.id, fresh: 'no' }, { ref: 'c2', cardId: CULTIVATE.id, fresh: true }, { ref: 'c2', cardId: LLANOWAR.id },
        { ref: 'c3', cardId: 'nobody' }, { ref: 'x9', cardId: LLANOWAR.id }]
    };
    const room = play(table(LLANOWAR), act.spreadDeal({ spread, cards: [SOL_RING, CULTIVATE], now: minutesOn(5) }));
    expect(room.spread).toEqual({
      id: 's1', beat: 3, ask: { role: 'ramp', maxUsd: 2, deep: true }, source: 'scryfall',
      cards: [{ ref: 'c1', cardId: SOL_RING.id, fresh: false }, { ref: 'c2', cardId: CULTIVATE.id, fresh: true }]
    });
    // A spread is what is on the table now. It is not saved, so it does not date the room.
    expect(room.updatedAt).toBe(NOW);
    expect(play(room, act.spreadClear({ now: minutesOn(6) }))).toEqual({ ...room, spread: null });
    expect(play(table(), act.spreadDeal({ spread: { id: 's2', cards: [] } })).spread).toEqual({ id: 's2', beat: 0, ask: null, cards: [], source: 'scryfall' });
  });
});

describe('offers', () => {
  const offered = () => play(table(MEREN, HAPATRA, SOL_RING, LLANOWAR, RAT_COLONY, COUNTERSPELL), crown(MEREN), act.beatNext(), act.offersPost({
    offers: [
      offer('o1', SOL_RING, { role: 'theme', votes: { jace: 'yes', nobody: 'perhaps' } }),
      offer('o2', LLANOWAR, { by: 'jace', why: '' }),
      offer('o3', HAPATRA, { kind: 'crown', why: 'Snakes.' }),
      offer('o4', null, { kind: 'rule', rule: { kind: 'perCard', params: { max: 1 }, by: 'player' }, why: 'Keep it cheap.' }),
      offer('o5', null, { kind: 'name', name: '  Pocket  Change ', by: 'jace' }),
      offer('o6', COUNTERSPELL, { status: 'refused', refusal: { code: 'identity', reason: 'Counterspell is blue.' } })
    ]
  }));

  it('are kept as the room keeps them, each with a card the room holds', () => {
    const room = offered();
    expect(room.offers).toEqual([
      { id: 'o1', beat: 1, by: 'liliana', kind: 'add', cardId: SOL_RING.id, rule: null, name: null, why: 'It comes back.', role: 'theme', votes: { jace: 'yes' }, status: 'open', refusal: null },
      { id: 'o2', beat: 1, by: 'jace', kind: 'add', cardId: LLANOWAR.id, rule: null, name: null, why: '', role: null, votes: {}, status: 'open', refusal: null },
      { id: 'o3', beat: 1, by: 'liliana', kind: 'crown', cardId: HAPATRA.id, rule: null, name: null, why: 'Snakes.', role: null, votes: {}, status: 'open', refusal: null },
      { id: 'o4', beat: 1, by: 'liliana', kind: 'rule', cardId: null, rule: { kind: 'perCard', params: { max: 1 }, by: 'liliana' }, name: null, why: 'Keep it cheap.', role: null, votes: {}, status: 'open', refusal: null },
      { id: 'o5', beat: 1, by: 'jace', kind: 'name', cardId: null, rule: null, name: 'Pocket Change', why: 'It comes back.', role: null, votes: {}, status: 'open', refusal: null },
      { id: 'o6', beat: 1, by: 'liliana', kind: 'add', cardId: COUNTERSPELL.id, rule: null, name: null, why: 'It comes back.', role: null, votes: {}, status: 'refused', refusal: { code: 'identity', reason: 'Counterspell is blue.' } }
    ]);
    expect(openOffers(room).map(one => one.id)).toEqual(['o1', 'o2', 'o3', 'o4', 'o5']);
    expect(openOffers(undefined)).toEqual([]);
  });

  it('are not kept without a card the room holds, a rule it can read, a name, or an id of their own', () => {
    const room = play(offered(), act.offersPost({
      offers: [
        offer('o1', RAT_COLONY), offer('n1', CULTIVATE), offer('n2', null), offer('n3', null, { kind: 'rule', rule: { kind: 'perCard', params: {} } }),
        offer('n4', null, { kind: 'name', name: '   ' }), offer('n5', SOL_RING, { kind: 'swap' }), offer('n6', SOL_RING, { by: '' }), offer('', SOL_RING)
      ]
    }));
    expect(room.offers.map(one => one.id)).toEqual(['o1', 'o2', 'o3', 'o4', 'o5', 'o6']);
    // Handed the card along with the offer, the room keeps both.
    const both = play(offered(), act.offersPost({ offers: [offer('n1', CULTIVATE)], cards: [CULTIVATE] }));
    expect(offerAt(both, 'n1')).toMatchObject({ cardId: CULTIVATE.id, status: 'open' });
  });

  it('are taken through the gate as the player, and filed under the guest who made them', () => {
    const room = play(offered(), act.offerTake({ offerId: 'o1', now: minutesOn(3) }));
    // Filed where the guest said it belongs, not where its own words would put it.
    expect(room.deck.entries).toEqual([entry(SOL_RING, { role: 'theme', by: 'liliana', why: 'It comes back.', beat: 1 })]);
    expect(offerAt(room, 'o1').status).toBe('taken');
    expect(room.steer.likes).toEqual([SOL_RING.oracleId]);
    expect(room.updatedAt).toBe(minutesOn(3));
    expect(play(room, act.offerTake({ offerId: 'o1' }))).toBe(room);
    expect(play(room, act.offerPass({ offerId: 'o1' }))).toBe(room);
  });

  it('are taken for one more copy of a card the deck already runs', () => {
    const room = play(offered(), add(RAT_COLONY), act.offersPost({ offers: [offer('o7', RAT_COLONY, { why: 'More rats.' })] }), act.offerTake({ offerId: 'o7' }));
    // The line keeps the hand that started it; the offer is answered all the same.
    expect(room.deck.entries).toEqual([entry(RAT_COLONY, { qty: 2, beat: 1 })]);
    expect(offerAt(room, 'o7').status).toBe('taken');
    expect(room.steer.likes).toEqual([RAT_COLONY.oracleId]);
  });

  it('stay open when the gate refuses, so the player can still say "anyway" or pass', () => {
    const ruled = play(offered(), act.offerTake({ offerId: 'o4' }));
    expect(ruled.brief.constraints).toEqual([{ kind: 'perCard', params: { max: 1 }, by: 'liliana' }]);
    const asked = play(ruled, act.offerTake({ offerId: 'o1' }));
    expect(asked).toEqual({ ...ruled, refusal: expect.objectContaining({ code: 'perCard', overridable: true, cardId: SOL_RING.id }) });
    const anyway = play(asked, act.offerTake({ offerId: 'o1', override: true }));
    expect(names(anyway)).toEqual(['Sol Ring']);
    expect(anyway.brief.exceptions).toEqual([{ cardId: SOL_RING.id, kinds: ['perCard'] }]);
    expect(offerAt(anyway, 'o1').status).toBe('taken');
    expect(anyway.refusal).toBeNull();
  });

  it('can still be taken after the table refused them, and the gate is asked again', () => {
    const room = offered();
    const again = play(room, act.offerTake({ offerId: 'o6', override: true }));
    expect(again.refusal).toMatchObject({ code: 'identity', overridable: false });
    expect(offerAt(again, 'o6').status).toBe('refused');
    // Cleared away, it says nothing about what the player thinks of the card.
    const cleared = play(room, act.offerPass({ offerId: 'o6' }));
    expect(offerAt(cleared, 'o6')).toMatchObject({ status: 'passed', refusal: null });
    expect(cleared.steer).toBe(room.steer);
  });

  it('crown, rule and name when that is what was offered', () => {
    const crowned = play(offered(), act.offerTake({ offerId: 'o3' }));
    expect(crowned.deck.commanderId).toBe(HAPATRA.id);
    expect(benched(crowned)).toEqual(['Meren of Clan Nel Toth']);
    expect(crowned.steer.likes).toEqual([HAPATRA.oracleId]);
    expect(offerAt(crowned, 'o3').status).toBe('taken');

    const named = play(offered(), act.offerTake({ offerId: 'o5' }));
    expect(named.deck.name).toBe('Pocket Change');
    expect(named.steer).toEqual({ likes: [], dislikes: [], rankFloor: 0 });

    const ruled = play(offered(), add(SOL_RING), add(LLANOWAR), act.offerTake({ offerId: 'o4' }));
    expect(names(ruled)).toEqual(['Llanowar Elves']);
    expect(benched(ruled)).toEqual(['Sol Ring']);
  });

  it('cut a card from the deck, and remember it as one the player let go', () => {
    const room = play(offered(), add(RAT_COLONY), add(RAT_COLONY), act.steerLike({ oracleId: RAT_COLONY.oracleId }),
      act.offersPost({ offers: [offer('c1', RAT_COLONY, { kind: 'cut', why: 'Two is not a colony.' })] }));
    const cut = play(room, act.offerTake({ offerId: 'c1' }));
    expect(names(cut)).toEqual([]);
    expect(cut.steer).toEqual({ likes: [], dislikes: [RAT_COLONY.oracleId], rankFloor: 0 });
    expect(offerAt(cut, 'c1').status).toBe('taken');
    expect(play(cut, act.deckUndo()).deck.entries[0].qty).toBe(2);
    // To pass on a cut is to keep the card.
    const kept = play(room, act.offerPass({ offerId: 'c1' }));
    expect(kept.deck).toBe(room.deck);
    expect(kept.steer.likes).toEqual([RAT_COLONY.oracleId]);
    expect(kept.steer.dislikes).toEqual([]);
  });

  it('are passed, and the card remembered as one not to deal again', () => {
    const room = play(offered(), act.offerPass({ offerId: 'o2' }), act.offerPass({ offerId: 'o4' }), act.offerPass({ offerId: 'o5' }));
    expect(room.offers.map(one => one.status)).toEqual(['open', 'passed', 'open', 'passed', 'passed', 'refused']);
    expect(room.steer).toEqual({ likes: [], dislikes: [LLANOWAR.oracleId], rankFloor: 0 });
    expect(room.deck.entries).toEqual([]);
    // Taken later after all, the newer opinion is the one that stands.
    const turned = play(room, act.offersPost({ offers: [offer('o7', LLANOWAR)] }), act.offerTake({ offerId: 'o7' }));
    expect(turned.steer).toEqual({ likes: [LLANOWAR.oracleId], dislikes: [], rankFloor: 0 });
  });

  it('are answered when the deck gets there first', () => {
    const room = play(offered(), act.offersPost({ offers: [offer('o7', SOL_RING, { by: 'jace' }), offer('c1', LLANOWAR, { kind: 'cut' })] }));
    const added = play(room, add(SOL_RING));
    expect([offerAt(added, 'o1').status, offerAt(added, 'o7').status, offerAt(added, 'o2').status]).toEqual(['taken', 'taken', 'open']);
    // Llanowar Elves was never in the deck, so nothing that happened has cut it.
    expect(offerAt(added, 'c1').status).toBe('open');
    // The player's own hand did it: nothing is recorded as a guest's pick taken.
    expect(added.steer).toBe(room.steer);
    expect(offerAt(play(room, crown(HAPATRA)), 'o3').status).toBe('taken');
    // Another legend crowned is not the one that was offered.
    expect(offerAt(play(room, crown(WILSON, { cards: [WILSON] })), 'o3').status).toBe('open');
    const gone = play(room, add(LLANOWAR), act.deckRemove({ cardId: LLANOWAR.id }));
    expect([offerAt(gone, 'o2').status, offerAt(gone, 'c1').status]).toEqual(['taken', 'taken']);
    // Another copy of a card the deck already ran answers nothing.
    const colony = play(room, add(RAT_COLONY), act.offersPost({ offers: [offer('o8', RAT_COLONY)] }), add(RAT_COLONY));
    expect(offerAt(colony, 'o8').status).toBe('open');
  });

  it('carry what the other guests at the table make of them', () => {
    const room = play(offered(), act.offerVote({ offerId: 'o1', guestId: 'jace', vote: 'no' }));
    expect(offerAt(room, 'o1').votes).toEqual({ jace: 'no' });
    for (const vote of [
      { offerId: 'o1', guestId: 'jace', vote: 'no' }, { offerId: 'o1', guestId: 'liliana', vote: 'yes' }, { offerId: 'o1', guestId: 'nissa', vote: 'yes' },
      { offerId: 'o1', guestId: 'jace', vote: 'maybe' }, { offerId: 'nope', guestId: 'jace', vote: 'yes' }
    ]) {
      expect(play(room, act.offerVote(vote))).toBe(room);
    }
  });

  it('lose the oldest answered ones first when there are too many', () => {
    const many = Array.from({ length: ROOM_LIMITS.offers + 6 }, (_one, i) => offer(`m${i}`, SOL_RING, { status: i < 4 ? 'passed' : 'open' }));
    const room = play(table(SOL_RING), act.offersPost({ offers: many }));
    expect(room.offers).toHaveLength(ROOM_LIMITS.offers);
    // The four answered went, then the two oldest still open.
    expect(room.offers[0].id).toBe('m6');
    expect(room.offers.every(one => one.status === 'open')).toBe(true);
  });
});

describe('talk, wishes and steering', () => {
  it('adds a line as the room keeps it, with chips only for cards it holds', () => {
    const room = play(table(SOL_RING), act.beatNext(), act.talkAdd({
      line: { id: 't1', from: 'liliana', to: 'player', kind: 'aside', text: '  Take the\nring.  ', cardIds: [SOL_RING.id, 'nobody', SOL_RING.id] }, now: minutesOn(2)
    }), act.talkAdd({ line: { id: 't2', from: 'notice', text: 'Scryfall is not answering.' } }), act.talkAdd({ line: { id: 't3', from: 'player', text: 'More ramp?', kind: 'shout' } }));
    expect(room.transcript).toEqual([
      { id: 't1', beat: 1, from: 'liliana', to: 'player', kind: 'aside', text: 'Take the ring.', cardIds: [SOL_RING.id] },
      { id: 't2', beat: 1, from: 'notice', to: null, kind: 'notice', text: 'Scryfall is not answering.', cardIds: [] },
      { id: 't3', beat: 1, from: 'player', to: null, kind: 'say', text: 'More ramp?', cardIds: [] }
    ]);
    expect(play(room, act.talkAdd({ line: line('t1', 'Said twice.') }))).toBe(room);
    expect(room.updatedAt).toBe(minutesOn(2));
  });

  it('holds four hundred lines of talk and lets the oldest go', () => {
    let room = table();
    for (let i = 0; i < ROOM_LIMITS.transcript + 5; i += 1) room = play(room, act.talkAdd({ line: line(`t${i}`, `Line ${i}.`) }));
    expect(room.transcript).toHaveLength(400);
    expect(room.transcript[0].id).toBe('t5');
  });

  it('keeps what the player said they wanted, each thing once, the newest twelve', () => {
    let room = play(table(), act.wishAdd({ id: 'w1', text: '  more   goblins ', from: 'jace' }), act.wishAdd({ id: 'w2', text: 'no Sol Ring' }));
    expect(room.wishes).toEqual([{ id: 'w1', text: 'more goblins', from: 'jace' }, { id: 'w2', text: 'no Sol Ring', from: 'player' }]);
    expect(play(room, act.wishAdd({ id: 'w3', text: 'More Goblins' }))).toBe(room);
    expect(play(room, act.wishAdd({ id: 'w1', text: 'something else' }))).toBe(room);
    expect(play(room, act.wishRemove({ id: 'w1' })).wishes).toEqual([{ id: 'w2', text: 'no Sol Ring', from: 'player' }]);
    for (let i = 3; i <= 15; i += 1) room = play(room, act.wishAdd({ id: `w${i}`, text: `wish ${i}` }));
    expect(room.wishes.map(one => one.id)).toEqual(['w4', 'w5', 'w6', 'w7', 'w8', 'w9', 'w10', 'w11', 'w12', 'w13', 'w14', 'w15']);
  });

  it('remembers a card as liked or passed, never both', () => {
    const liked = play(table(), act.steerLike({ oracleId: 'a' }), act.steerLike({ oracleId: 'b' }), act.steerDislike({ oracleId: 'c' }));
    expect(liked.steer).toEqual({ likes: ['a', 'b'], dislikes: ['c'], rankFloor: 0 });
    expect(play(liked, act.steerLike({ oracleId: 'a' }))).toBe(liked);
    expect(play(liked, act.steerDislike({ oracleId: 'a' }), act.steerLike({ oracleId: 'c' })).steer).toEqual({ likes: ['b', 'c'], dislikes: ['a'], rankFloor: 0 });
  });

  it('remembers the three hundred most recent of each, and lets the oldest go', () => {
    let room = table();
    for (let i = 0; i < ROOM_LIMITS.steer + 4; i += 1) room = play(room, act.steerLike({ oracleId: `card-${i}` }));
    expect(room.steer.likes).toHaveLength(300);
    expect([room.steer.likes[0], room.steer.likes[299]]).toEqual(['card-4', 'card-303']);
  });

  it('goes weirder two thousand ranks at a time, and stops at twenty thousand', () => {
    let room = play(table(), act.steerWeirder());
    expect(room.steer.rankFloor).toBe(2000);
    for (let i = 0; i < 9; i += 1) room = play(room, act.steerWeirder());
    expect(room.steer.rankFloor).toBe(20000);
    expect(play(room, act.steerWeirder())).toBe(room);
  });

  it('counts the beats, changes the view and changes who is sitting down', () => {
    const room = play(table(), act.beatNext({ now: minutesOn(1) }), act.beatNext(), act.viewSet({ view: 'build' }));
    expect([room.beat, room.view, room.updatedAt]).toEqual([2, 'build', minutesOn(1)]);
    expect(play(room, act.guestsSet({ guests: ['nissa', 'nissa', 'teferi', 'jace', 'chandra'] })).guests).toEqual(['nissa', 'teferi', 'jace']);
  });
});

describe('the table\'s allowance of model calls', () => {
  it('counts what is spent', () => {
    expect(play(table(), act.aiSpend({ n: 2 }), act.aiSpend(), act.aiSpend({ n: 1.9 })).ai.calls).toBe(4);
  });

  it('puts a guest on the script after two failures running, and not after one and a success', () => {
    const once = play(table(), act.aiFail({ guestId: 'liliana' }));
    expect(once.ai).toMatchObject({ fails: { liliana: 1 }, demoted: [] });
    const recovered = play(once, act.aiOk({ guestId: 'liliana' }), act.aiFail({ guestId: 'liliana' }));
    expect(recovered.ai).toMatchObject({ fails: { liliana: 1 }, demoted: [] });
    const twice = play(once, act.aiFail({ guestId: 'liliana' }), act.aiFail({ guestId: 'jace' }));
    expect(twice.ai).toMatchObject({ fails: { liliana: 2, jace: 1 }, demoted: ['liliana'] });
    expect(play(twice, act.aiFail({ guestId: 'liliana' })).ai.demoted).toEqual(['liliana']);
    // A success clears the count. The guest stays on the script until the models are asked back.
    expect(play(twice, act.aiOk({ guestId: 'liliana' })).ai).toMatchObject({ fails: { jace: 1 }, demoted: ['liliana'] });
  });

  it('gives everyone another go when the models are asked back, or more calls are', () => {
    const demoted = play(table(), act.aiFail({ guestId: 'liliana' }), act.aiFail({ guestId: 'liliana' }), act.aiScripted({ on: true }));
    expect(demoted.ai).toMatchObject({ scripted: true, demoted: ['liliana'] });
    expect(play(demoted, act.aiScripted({ on: true }))).toBe(demoted);
    expect(play(demoted, act.aiScripted({ on: false })).ai).toEqual({ calls: 0, cap: 60, scripted: false, fails: {}, demoted: [] });
    expect(play(demoted, act.aiMore()).ai).toEqual({ calls: 0, cap: 90, scripted: true, fails: {}, demoted: [] });
    expect(play(demoted, act.aiMore({ n: 10 })).ai.cap).toBe(70);
  });

  it('forgets the count of a guest who has left the table', () => {
    const room = play(table(), act.aiFail({ guestId: 'liliana' }), act.aiFail({ guestId: 'liliana' }), act.aiFail({ guestId: 'jace' }), act.guestsSet({ guests: ['jace', 'nissa'] }));
    expect(room.ai).toEqual({ calls: 0, cap: 60, scripted: false, fails: { jace: 1 }, demoted: [] });
  });
});

describe('the room\'s date, and its place in the Deck Box', () => {
  it('moves to an action\'s time whenever the action changed something a save keeps', () => {
    const room = table(SOL_RING);
    const dated = [
      add(SOL_RING), act.viewSet({ view: 'build' }), act.beatNext(), act.talkAdd({ line: line('t1', 'Hello.') }), act.wishAdd({ id: 'w1', text: 'ramp' }),
      act.steerWeirder(), act.aiSpend(), act.ruleSet({ constraint: rule('mvCap', { max: 3 }) }), act.deckMaybe({ cardId: SOL_RING.id }),
      act.offersPost({ offers: [offer('o1', SOL_RING)] }), act.guestsSet({ guests: ['nissa'] }), act.deckRename({ name: 'Rings' })
    ];
    for (const action of dated) expect(play(room, { ...action, now: minutesOn(9) }).updatedAt, action.type).toBe(minutesOn(9));
    expect(play(room, act.beatNext({ now: Date.parse(minutesOn(4)) })).updatedAt).toBe(minutesOn(4));
  });

  it('stays where it was for an action that brought no time, and never goes backwards', () => {
    const room = play(table(SOL_RING), act.beatNext({ now: minutesOn(10) }));
    expect(play(room, add(SOL_RING)).updatedAt).toBe(minutesOn(10));
    expect(play(room, add(SOL_RING, { now: minutesOn(3) })).updatedAt).toBe(minutesOn(10));
    expect(play(room, add(SOL_RING, { now: 'soon' })).updatedAt).toBe(minutesOn(10));
    expect(play(room, act.cardsLearn({ cards: [MEREN], now: minutesOn(20) })).updatedAt).toBe(minutesOn(10));
    // Nor does waving away a refusal: the sentence on show is not part of what is saved as work done.
    const refused = play(room, crown(SOL_RING));
    expect(refused.refusal.code).toBe('not-a-commander');
    expect(play(refused, act.refusalClear({ now: minutesOn(20) }))).toEqual(room);
    expect(room.createdAt).toBe(NOW);
  });

  it('remembers where the deck was saved until the deck changes', () => {
    const saved = play(table(MEREN, SOL_RING), crown(MEREN), act.deckSaved({ deckId: 'deck_1', now: minutesOn(1) }));
    expect(saved.saved).toEqual({ deckId: 'deck_1', at: minutesOn(1) });
    expect(saved.undo).toHaveLength(1);
    for (const kept of [act.beatNext(), act.talkAdd({ line: line('t1', 'Nice.') }), add(MANA_CRYPT, { cards: [MANA_CRYPT] }), act.deckMaybe({ cardId: SOL_RING.id })]) {
      expect(play(saved, kept).saved, kept.type).toEqual({ deckId: 'deck_1', at: minutesOn(1) });
    }
    for (const changed of [add(SOL_RING), act.deckRename({ name: 'New' }), act.deckRemove({ cardId: MEREN.id }), act.deckUndo()]) {
      expect(play(saved, changed).saved, changed.type).toBeNull();
    }
  });

  it('clears the last refusal with the next thing it does to the deck, and not before', () => {
    const refused = play(table(MEREN, SOL_RING, COUNTERSPELL), crown(MEREN), add(COUNTERSPELL));
    expect(refused.refusal.code).toBe('identity');
    for (const kept of [act.beatNext(), act.talkAdd({ line: line('t1', 'No blue.') }), act.viewSet({ view: 'build' }), act.aiSpend(), act.offersPost({ offers: [offer('o1', SOL_RING)] })]) {
      expect(play(refused, kept).refusal, kept.type).toBe(refused.refusal);
    }
    for (const cleared of [add(SOL_RING), act.deckRename({ name: 'New' }), act.ruleSet({ constraint: rule('mvCap', { max: 3 }) }), act.deckUndo(), act.refusalClear()]) {
      expect(play(refused, cleared).refusal, cleared.type).toBeNull();
    }
  });
});

describe('reading a room', () => {
  const busy = () => play(
    table(MEREN, HAPATRA, SOL_RING, LLANOWAR, CULTIVATE, FEED_THE_SWARM, RAT_COLONY, COUNTERSPELL, MANA_CRYPT, NAZGUL),
    act.briefSet({ title: 'Pocket Change Zombies', by: 'brief', constraints: [rule('perCard', { max: 2 })] }),
    act.packOpen({ pack: { id: 'p1', kind: 'legends', label: 'Legends', seed: 3, slots: [{ cardId: MEREN.id, slot: 'legend' }, { cardId: HAPATRA.id, slot: 'legend' }] } }),
    crown(HAPATRA),
    crown(MEREN, { override: true }),
    add(SOL_RING), add(LLANOWAR),
    act.deckMaybe({ cardId: CULTIVATE.id, reason: 'If there is room.' }),
    act.spreadDeal({ spread: { id: 's1', cards: [{ ref: 'c1', cardId: FEED_THE_SWARM.id }], source: 'scryfall' } }),
    act.offersPost({ offers: [offer('o1', RAT_COLONY)] }),
    act.talkAdd({ line: line('t1', 'Nine of them.', { cardIds: [NAZGUL.id] }) }),
    add(COUNTERSPELL)
  );

  it('names every card the room points at, and no other', () => {
    const room = busy();
    expect(room.refusal.cardId).toBe(COUNTERSPELL.id);
    expect([...referencedCardIds(room)].sort()).toEqual([
      MEREN.id, HAPATRA.id, SOL_RING.id, LLANOWAR.id, CULTIVATE.id, FEED_THE_SWARM.id, RAT_COLONY.id, NAZGUL.id, COUNTERSPELL.id
    ].sort());
    // Mana Crypt was learned and never pointed at.
    expect(referencedCardIds(room).has(MANA_CRYPT.id)).toBe(false);
    expect([...referencedCardIds(undefined)]).toEqual([]);
  });

  it('counts a card the undo history alone still holds', () => {
    const room = play(table(MEREN, SOL_RING), crown(MEREN), add(SOL_RING), act.deckRemove({ cardId: SOL_RING.id }));
    expect(names(room)).toEqual([]);
    expect(referencedCardIds(room).has(SOL_RING.id)).toBe(true);
    // And one that was only ever on a Maybe board since cleared: undo can still put it back.
    const cleared = play(table(LLANOWAR), act.deckMaybe({ cardId: LLANOWAR.id }), act.deckUnmaybe({ cardId: LLANOWAR.id }));
    expect([cleared.maybe, [...referencedCardIds(cleared)]]).toEqual([[], [LLANOWAR.id]]);
    expect(benched(play(normalizeRoom(JSON.parse(JSON.stringify(serializeRoom(cleared)))), act.deckUndo()))).toEqual(['Llanowar Elves']);
  });

  it('reads each place a room can point from by itself, so a damaged save loses no card it still names', () => {
    const places = {
      deck: { commanderId: 'a', backgroundId: 'b', entries: [{ cardId: 'c' }] },
      maybe: [{ cardId: 'd' }],
      pool: ['e'],
      packs: [{ slots: [{ cardId: 'f' }] }],
      spread: { cards: [{ ref: 'c1', cardId: 'g' }] },
      offers: [{ cardId: 'h' }, { cardId: null }],
      transcript: [{ cardIds: ['i'] }],
      brief: { exceptions: [{ cardId: 'j', kinds: ['perCard'] }] },
      refusal: { cardId: 'k' },
      undo: [{ deck: { commanderId: 'l', entries: [{ cardId: 'm' }] }, maybe: [{ cardId: 'n' }] }]
    };
    expect([...referencedCardIds(places)].sort().join('')).toBe('abcdefghijklmn');
    for (const [place, held] of Object.entries(places)) {
      expect(referencedCardIds({ [place]: held }).size, place).toBeGreaterThan(0);
    }
  });

  it('sums a room up in a line for the list a player resumes from', () => {
    expect(roomSummary(play(busy(), act.beatNext({ now: minutesOn(7) })))).toEqual({
      id: 'room-1', title: 'Pocket Change Zombies', guests: ['liliana', 'jace'], count: 3, commanderName: 'Meren of Clan Nel Toth', updatedAt: minutesOn(7)
    });
    expect(roomSummary(play(busy(), act.deckRename({ name: 'Rings and Things' }))).title).toBe('Rings and Things');
    expect(roomSummary(table())).toEqual({ id: 'room-1', title: '', guests: ['liliana', 'jace'], count: 0, commanderName: null, updatedAt: NOW });
    expect(roomSummary(undefined)).toEqual({ id: '', title: '', guests: [], count: 0, commanderName: null, updatedAt: '1970-01-01T00:00:00.000Z' });
  });

  describe('for a save', () => {
    it('writes plain JSON that reads back as the same room', () => {
      const saved = serializeRoom(busy());
      const back = normalizeRoom(JSON.parse(JSON.stringify(saved)));
      expect(back).toEqual(saved);
      expect(JSON.parse(JSON.stringify(serializeRoom(back)))).toEqual(JSON.parse(JSON.stringify(saved)));
      // And the room that comes back is one the reducer can go on with.
      const on = play(back, act.roomHydrate({ room: back }), add(CULTIVATE));
      expect(names(on)).toEqual(['Sol Ring', 'Llanowar Elves', 'Cultivate']);
      // Cultivate came off the Maybe board to do it; the commander that stepped down is still there.
      expect(benched(on)).toEqual(['Hapatra, Vizier of Poisons']);
    });

    it('drops the spread, and keeps only the cards the room still points at', () => {
      const room = busy();
      const saved = serializeRoom(room);
      expect(saved.spread).toBeNull();
      expect(Object.keys(room.cards)).toHaveLength(10);
      // Feed the Swarm was only in the spread; Mana Crypt was never pointed at.
      expect(Object.keys(saved.cards).sort()).toEqual([
        MEREN.id, HAPATRA.id, SOL_RING.id, LLANOWAR.id, CULTIVATE.id, RAT_COLONY.id, NAZGUL.id, COUNTERSPELL.id
      ].sort());
      expect(saved.cards[MEREN.id]).toBe(MEREN);
      expect(saved.deck).toEqual(room.deck);
      expect(saved.undo).toEqual(room.undo);
      expect(saved.brief.exceptions).toEqual([{ cardId: MEREN.id, kinds: ['perCard'] }]);
      // The room in hand is not what was trimmed.
      expect(room.spread.id).toBe('s1');
    });

    it('trims the talk to its last hundred and twenty lines, and the chips\' cards with it', () => {
      let room = play(table(SOL_RING, NAZGUL), act.talkAdd({ line: line('first', 'Nine of them.', { cardIds: [NAZGUL.id] }) }));
      for (let i = 0; i < 125; i += 1) room = play(room, act.talkAdd({ line: line(`t${i}`, `Line ${i}.`, { cardIds: i === 124 ? [SOL_RING.id] : [] }) }));
      const saved = serializeRoom(room);
      expect(room.transcript).toHaveLength(126);
      expect(saved.transcript).toHaveLength(120);
      expect([saved.transcript[0].id, saved.transcript[119].id]).toEqual(['t5', 't124']);
      expect(Object.keys(saved.cards)).toEqual([SOL_RING.id]);
    });

    it('leaves out what is only happening now: a probe in the air, and tonight\'s failing models', () => {
      const room = play(table(), act.briefProbe({ probe: { state: 'checking' } }), act.aiFail({ guestId: 'liliana' }), act.aiFail({ guestId: 'liliana' }),
        act.aiSpend({ n: 7 }), act.aiScripted({ on: true }));
      const saved = serializeRoom(room);
      expect(saved.brief.probe).toEqual({ state: 'idle', commanders: null, cards: null });
      expect(saved.ai).toEqual({ calls: 7, cap: 60, scripted: true, fails: {}, demoted: [] });
      expect(serializeRoom(play(room, act.briefProbe({ probe: { state: 'tight', commanders: 2, cards: 90 } }))).brief.probe)
        .toEqual({ state: 'tight', commanders: 2, cards: 90 });
    });

    it('carries nothing a caller hung on the room: no AI settings, no key', () => {
      const room = busy();
      const hung = { ...room, aiConfig: { provider: 'custom', apiKey: 'sk-test-0000', baseUrl: 'http://127.0.0.1:1' }, ai: { ...room.ai, apiKey: 'sk-test-0000' }, deck: { ...room.deck, apiKey: 'sk-test-0000' } };
      const text = JSON.stringify(serializeRoom(hung));
      expect(text).not.toMatch(/apiKey|sk-test|aiConfig|baseUrl/);
      expect(Object.keys(serializeRoom(hung))).toEqual(Object.keys(createRoom({ id: 'r' })));
    });

    it('is null for a thing that is not a room', () => {
      expect(serializeRoom(null)).toBeNull();
      expect(serializeRoom({ id: 'r', guests: [] })).toBeNull();
    });
  });

  describe('back from a save', () => {
    it('is null when there is no room in it', () => {
      for (const junk of [undefined, null, 0, 'room', [], [createRoom({ id: 'r', guests: ['liliana'] })], {}, { id: 'r' }, { id: '', guests: ['liliana'] },
        { id: 'r', guests: [] }, { id: 'r', guests: 'liliana' }, { v: 2, id: 'r', guests: ['liliana'] }, { v: '1', id: 'r', guests: ['liliana'] }]) {
        expect(normalizeRoom(junk)).toBeNull();
      }
    });

    it('drops the guests the roster no longer knows, and the room when none is left', () => {
      const room = play(createRoom({ id: 'r', guests: ['liliana', 'custom-old-friend', 'jace'], now: NOW }));
      const known = (id) => ['liliana', 'jace', 'nissa'].includes(id);
      expect(normalizeRoom(room, { isKnownGuest: known }).guests).toEqual(['liliana', 'jace']);
      expect(normalizeRoom(room).guests).toEqual(['liliana', 'custom-old-friend', 'jace']);
      expect(normalizeRoom(room, { isKnownGuest: () => false })).toBeNull();
      // A roster that cannot be asked has not said anyone is known.
      expect(normalizeRoom(room, { isKnownGuest: () => { throw new Error('the roster is not loaded'); } })).toBeNull();
    });

    it('repairs a room with almost nothing in it', () => {
      expect(normalizeRoom({ id: 'r', guests: ['liliana'] })).toEqual({
        ...createRoom({ id: 'r', guests: ['liliana'] })
      });
      expect(normalizeRoom({ id: 'r', guests: ['liliana'], updatedAt: NOW })).toMatchObject({ createdAt: NOW, updatedAt: NOW });
      // A refusal with no sentence in it has nothing to show.
      expect(normalizeRoom({ id: 'r', guests: ['liliana'], refusal: { code: 'identity', reason: '  ', cardId: null } }).refusal).toBeNull();
    });

    it('repairs what it can read and drops what it cannot', () => {
      const room = normalizeRoom({
        v: 1, id: 'r', seed: 'seven', createdAt: 'yesterday', updatedAt: NOW, beat: -3, view: 'attic',
        guests: ['liliana', 'liliana', null],
        brief: { title: 9, constraints: [rule('perCard', { max: 1 }), { kind: 'nonsense' }], exceptions: [{ cardId: SOL_RING.id, kinds: ['perCard', 'perCard', 7] }, { cardId: MEREN.id, kinds: ['mvCap'] }, { kinds: ['x'] }], probe: 'ok' },
        cards: { wrongKey: SOL_RING, [MEREN.id]: MEREN, [LLANOWAR.id]: LLANOWAR, junk: { id: 'junk' }, nothing: null },
        packs: [{ id: 'p1', kind: 'brew', slots: [{ cardId: SOL_RING.id, slot: 'ramp' }, { cardId: 'gone' }], revealed: 9 }, { id: 'p1', kind: 'brew', slots: [{ cardId: MEREN.id }] }, 'pack'],
        pool: [SOL_RING.id, SOL_RING.id, 'gone', 4],
        spread: 'on the table',
        deck: {
          name: 5, commanderId: MEREN.id, backgroundId: MEREN.id,
          entries: [
            { cardId: SOL_RING.id, qty: '2', role: 'sideboard', by: 7, why: null, beat: 'x' }, { cardId: SOL_RING.id, qty: 2.7 }, { cardId: MEREN.id, qty: 1 },
            { cardId: 'no-record', qty: 3, role: 'land', by: 'auto', why: 'A land.', beat: 4 }, { cardId: LLANOWAR.id, qty: 0 }, { qty: 1 }, null
          ]
        },
        maybe: [{ cardId: SOL_RING.id, reason: 'in the deck too' }, { cardId: LLANOWAR.id, reason: 7 }, { cardId: LLANOWAR.id, reason: 'Later.' }, { cardId: 'gone' }],
        offers: [offer('o1', SOL_RING), offer('o1', LLANOWAR), offer('o2', { id: 'gone' }), 'offer'],
        transcript: [line('t1', 'Hello.', { cardIds: ['gone', MEREN.id] }), line('t1', 'Hello again.'), { id: 't2' }],
        wishes: [{ id: 'w1', text: 'ramp' }, { id: 'w1', text: 'ramp again' }, { text: 'no id' }],
        steer: { likes: ['a', 'a', 'b', 3], dislikes: ['b', 'c'], rankFloor: 99999 },
        ai: { calls: '9', cap: -1, scripted: 'yes', fails: { liliana: 2, jace: 0, nissa: 'x' }, demoted: ['liliana', 'liliana', 4] },
        refusal: { code: 7, reason: 'Sol Ring is over the rule.', cardId: 'gone', overridable: 1, breaks: [{ kind: 'perCard', text: 'x' }, { text: 'no kind' }], beat: 2 },
        undo: [{ deck: { commanderId: MEREN.id, entries: [{ cardId: SOL_RING.id }] }, maybe: [{ cardId: LLANOWAR.id }], exceptions: 'none' }, 'snapshot'],
        saved: { deckId: 'deck_1', at: 'not a date' }
      });
      expect(room).toEqual({
        v: 1, id: 'r', seed: expect.any(Number), createdAt: NOW, updatedAt: NOW, beat: 0, view: 'packs',
        guests: ['liliana'],
        brief: {
          title: '', constraints: [rule('perCard', { max: 1 })],
          // Meren's exception was to a rule the brief no longer has.
          exceptions: [{ cardId: SOL_RING.id, kinds: ['perCard'] }],
          probe: { state: 'idle', commanders: null, cards: null },
          rule0: false
        },
        cards: { [SOL_RING.id]: SOL_RING, [MEREN.id]: MEREN, [LLANOWAR.id]: LLANOWAR },
        packs: [{ id: 'p1', kind: 'brew', label: '', by: null, setCode: null, seed: 0, slots: [{ cardId: SOL_RING.id, slot: 'ramp' }], revealed: 1 }],
        pool: [SOL_RING.id],
        spread: null,
        deck: {
          name: '', commanderId: MEREN.id, backgroundId: null,
          entries: [
            { cardId: SOL_RING.id, qty: 3, role: 'other', by: 'player', why: '', beat: 0 },
            // A deck entry with no card record stays: the legality light is where that is reported.
            { cardId: 'no-record', qty: 3, role: 'land', by: 'auto', why: 'A land.', beat: 4 }
          ]
        },
        maybe: [{ cardId: LLANOWAR.id, reason: 'Later.' }],
        offers: [expect.objectContaining({ id: 'o1', cardId: SOL_RING.id })],
        transcript: [{ id: 't1', beat: 0, from: 'liliana', to: null, kind: 'say', text: 'Hello.', cardIds: [MEREN.id] }],
        wishes: [{ id: 'w1', text: 'ramp', from: 'player' }],
        steer: { likes: ['a', 'b'], dislikes: ['c'], rankFloor: 20000 },
        ai: { calls: 0, cap: 60, scripted: false, fails: { liliana: 2 }, demoted: ['liliana'] },
        refusal: { code: 'refused', reason: 'Sol Ring is over the rule.', cardId: null, overridable: false, breaks: [{ kind: 'perCard', text: 'x' }], beat: 2 },
        undo: [{ deck: { name: '', commanderId: MEREN.id, backgroundId: null, entries: [{ cardId: SOL_RING.id, qty: 1, role: 'other', by: 'player', why: '', beat: 0 }] }, maybe: [{ cardId: LLANOWAR.id, reason: '' }], exceptions: [] }],
        saved: null
      });
      expect(deckLegality(room).issues.map(issue => issue.code)).toContain('missing');
    });

    it('never throws, whatever it is handed', () => {
      const trap = new Proxy({}, { get: () => { throw new Error('boom'); }, ownKeys: () => { throw new Error('boom'); } });
      const cyclic = { id: 'r', guests: ['liliana'] };
      cyclic.deck = cyclic;
      cyclic.cards = cyclic;
      cyclic.undo = [cyclic];
      for (const nasty of [trap, { id: 'r', guests: ['liliana'], cards: trap }, { id: 'r', guests: ['liliana'], deck: { entries: [trap] } }, cyclic,
        { id: 'r', guests: ['liliana'], brief: { constraints: [trap] } }, { get id() { throw new Error('boom'); } }, Object.create(null)]) {
        expect(() => normalizeRoom(nasty)).not.toThrow();
      }
      expect(normalizeRoom(trap)).toBeNull();
      expect(normalizeRoom(cyclic)).toMatchObject({ id: 'r', guests: ['liliana'], cards: {} });
    });

    it('replaces the room whole when the reducer is handed one to load', () => {
      const here = play(table(MEREN), crown(MEREN));
      const saved = serializeRoom(play(createRoom({ id: 'room-2', seed: 9, guests: ['nissa'], now: minutesOn(-60) }), add(SOL_RING, { cards: [SOL_RING] })));
      const loaded = play(here, act.roomHydrate({ room: JSON.parse(JSON.stringify(saved)), now: minutesOn(30) }));
      expect(loaded).toEqual(saved);
      // Loading a room is not working on it.
      expect(loaded.updatedAt).toBe(minutesOn(-60));
    });
  });
});

describe('a whole deck, one action at a time', () => {
  it('fills a commander\'s deck from the pool through the gate and ends as a legal hundred', () => {
    let room = play(createRoom({ id: 'room-9', seed: 11, guests: ['liliana'], now: NOW }), act.cardsLearn({ cards: POOL }), crown(MEREN));
    const { adds } = autoFill(room, POOL);
    expect(adds.length).toBeGreaterThan(50);
    for (const pick of adds) room = play(room, act.deckAdd({ cardId: pick.cardId, role: pick.role, why: pick.why, source: 'auto' }));
    // Not one of the filler's picks was refused by the room it was picked for.
    expect(room.refusal).toBeNull();
    expect(room.deck.entries.map(one => one.cardId)).toEqual(adds.map(pick => pick.cardId));
    expect(room.deck.entries.every(one => one.by === 'auto' && one.qty === 1)).toBe(true);

    const basics = balanceBasics(room);
    const lands = Object.keys(basics).filter(colour => basics[colour] > 0).map(colour => card(BASIC_FOR[colour]));
    room = play(room, act.deckBasics({ basics, cards: lands, now: minutesOn(40) }));
    expect(room.refusal).toBeNull();
    expect(deckCount(room)).toBe(100);
    expect(deckLegality(room)).toMatchObject({ legal: true, lights: { size: 'ok', singleton: 'ok', identity: 'ok', legality: 'ok' } });
    expect(room.undo).toHaveLength(20);

    // What is saved is still that deck, and the importer reads it back commander first.
    const back = normalizeRoom(JSON.parse(JSON.stringify(serializeRoom(room))));
    expect(deckText(back)).toBe(deckText(room));
    const list = parseDecklist(deckText(back));
    expect(list).toHaveLength(100);
    expect(list[0]).toBe('Meren of Clan Nel Toth');
    expect(Object.keys(back.cards).every(id => BY_ID.has(id))).toBe(true);
    // The pool it was filled from was only ever learned: unpicked, it is not carried into the save.
    expect(Object.keys(back.cards).length).toBeLessThan(POOL.length);
  });
});

// ─── Rule 0 (0.97.0) ────────────────────────────────────────────────────────
//
// One switch on the brief, set by one action. On, it moves nothing. Off, the
// deck is held to the format again and nothing leaves behind the player's
// back. The cards that are in by it are never written down, so there is
// nothing here for a save or an undo to get out of step with — except the
// switch itself, which Undo brings back with the deck it belonged to.

const RULE0 = JSON.parse(readFileSync(new URL('./fixtures/hangout-rule0.json', import.meta.url), 'utf8')).cards.map(catalogueCard);
const outsider = (name) => frozen(RULE0.find(one => one.name === name));
const TASHA = outsider('Tasha, Unholy Archmage');
const LOTUS = outsider('Black Lotus');
const GRISELBRAND = outsider('Griselbrand');

const ruleZero = (on, extra = {}) => act.ruleZero({ on, ...extra });

describe('Rule 0 — the switch', () => {
  it('is off in a new room, and on in one opened with it', () => {
    expect(createRoom({ id: 'r', guests: ['liliana'], now: NOW }).brief.rule0).toBe(false);
    expect(createRoom({ id: 'r', guests: ['liliana'], now: NOW, rule0: true }).brief.rule0).toBe(true);
    for (const value of [1, 'true', {}, null]) {
      expect(createRoom({ id: 'r', guests: ['liliana'], now: NOW, rule0: value }).brief.rule0).toBe(false);
    }
  });

  it('turns on and off by its own action, moves nothing on, and stamps the room', () => {
    const room = play(table(MEREN, SOL_RING), crown(MEREN), add(SOL_RING));
    const on = play(room, ruleZero(true, { now: minutesOn(5) }));
    expect(ruleZeroOn(on)).toBe(true);
    expect(on.deck).toBe(room.deck);
    expect(on.maybe).toBe(room.maybe);
    expect(on.undo).toBe(room.undo);
    expect(on.updatedAt).toBe(minutesOn(5));
    // Said twice it is said once: the same room back.
    expect(play(on, ruleZero(true))).toBe(on);
    expect(play(room, ruleZero(false))).toBe(room);
    // Only exactly true is on.
    for (const value of [1, 'true', {}, undefined]) expect(ruleZeroOn(play(room, ruleZero(value)))).toBe(false);
  });

  it('is not reached by a brief, a rule, or anything a guest can offer', () => {
    const on = play(table(MEREN), ruleZero(true));
    // A dealt brief replaces the rules and leaves the switch where the player put it.
    const briefed = play(on, act.briefSet({ title: 'Pocket Change', constraints: [rule('perCard', { max: 1 })], by: 'brief' }));
    expect(ruleZeroOn(briefed)).toBe(true);
    expect(ruleZeroOn(play(briefed, act.ruleRemove({ kind: 'perCard' })))).toBe(true);
    // And nothing but the switch turns it on.
    const off = table(MEREN);
    for (const action of [
      act.briefSet({ title: 'Rule 0', constraints: [{ kind: 'rule0', params: {} }, { kind: 'ruleZero', params: {} }], rule0: true }),
      act.ruleSet({ constraint: { kind: 'rule0', params: {} }, rule0: true }),
      act.offersPost({ offers: [{ id: 'o1', by: 'liliana', kind: 'rule', rule: { kind: 'rule0', params: {} }, why: 'Go on.' }] }),
      act.offerTake({ offerId: 'o1' })
    ]) {
      expect(ruleZeroOn(play(off, action))).toBe(false);
    }
  });

  it('clears a refusal it has just answered', () => {
    const refused = play(table(MEREN, LOTUS), crown(MEREN), add(LOTUS));
    expect(refused.refusal).toMatchObject({ code: 'illegal', waivable: true, cardId: LOTUS.id });
    expect(play(refused, ruleZero(true)).refusal).toBeNull();
  });
});

describe('Rule 0 — building under it', () => {
  it('crowns Tasha and seats a banned card, where without it the room refuses both', () => {
    const cards = table(TASHA, LOTUS, SOL_RING, SWAMP);
    const without = play(cards, crown(TASHA));
    expect(without.deck.commanderId).toBeNull();
    expect(without.refusal).toMatchObject({
      code: 'illegal', reason: 'Tasha, Unholy Archmage is an Arena-only card — not legal in Commander.', waivable: true
    });

    const room = play(cards, ruleZero(true), crown(TASHA), add(LOTUS), add(SOL_RING));
    expect(room.refusal).toBeNull();
    expect(commanderOf(room).name).toBe('Tasha, Unholy Archmage');
    expect(identityOf(room)).toEqual(['U', 'B']);
    expect(names(room)).toEqual(['Black Lotus', 'Sol Ring']);
    // Nothing was recorded for them: no exception, and the list is read off the deck.
    expect(room.brief.exceptions).toEqual([]);
    expect(ruleZeroCards(room).map(one => one.card.name)).toEqual(['Tasha, Unholy Archmage', 'Black Lotus']);
  });

  it('keeps a Rule 0 card through a crown and through a change of rules — the sweeps that used to take it', () => {
    const room = play(table(MEREN, HAPATRA, LOTUS, SOL_RING), ruleZero(true), crown(MEREN), add(LOTUS), add(SOL_RING));
    const recrowned = play(room, crown(HAPATRA));
    expect(names(recrowned)).toEqual(['Black Lotus', 'Sol Ring']);
    const ruled = play(recrowned, act.ruleSet({ constraint: rule('mvCap', { max: 6 }) }));
    expect(names(ruled)).toContain('Black Lotus');
  });

  it('still holds a Rule 0 card to the colours: crown a commander it does not fit and it steps out', () => {
    const room = play(table(MEREN, TASHA, SOL_RING), ruleZero(true), add(TASHA), add(SOL_RING));
    expect(names(room)).toEqual(['Tasha, Unholy Archmage', 'Sol Ring']);
    const led = play(room, crown(MEREN));
    expect(names(led)).toEqual(['Sol Ring']);
    expect(led.maybe).toEqual([{
      cardId: TASHA.id, reason: 'Tasha, Unholy Archmage is blue-black — outside Meren of Clan Nel Toth\'s black-green identity.'
    }]);
  });

  it('takes a guest\'s offer of a Rule 0 card as the player\'s own add', () => {
    const room = play(table(MEREN, LOTUS), ruleZero(true), crown(MEREN), act.offersPost({ offers: [offer('o1', LOTUS)] }));
    const taken = play(room, act.offerTake({ offerId: 'o1' }));
    expect(names(taken)).toEqual(['Black Lotus']);
    expect(offerAt(taken, 'o1').status).toBe('taken');
  });

  it('does not let the auto-filler or a guest\'s own hand seat one', () => {
    const room = play(table(MEREN, LOTUS), ruleZero(true), crown(MEREN));
    expect(names(play(room, add(LOTUS, { source: 'auto' })))).toEqual([]);
    expect(play(room, add(LOTUS, { source: 'auto' })).refusal).toMatchObject({ code: 'illegal' });
    // A refusal under Rule 0 is not "waivable": the switch is already on.
    expect(play(room, add(LOTUS, { source: 'auto' })).refusal.waivable).toBeUndefined();
  });
});

describe('Rule 0 — switching it off', () => {
  const built = () => play(
    table(TASHA, LOTUS, SOL_RING, SWAMP),
    ruleZero(true), crown(TASHA), add(LOTUS), add(SOL_RING), add(SWAMP)
  );

  it('holds the deck to the format again: the commander steps down and the ninety-nine is swept, each with its reason', () => {
    const off = play(built(), ruleZero(false, { now: minutesOn(9) }));
    expect(ruleZeroOn(off)).toBe(false);
    expect(off.deck.commanderId).toBeNull();
    expect(names(off)).toEqual(['Sol Ring', 'Swamp']);
    expect(off.maybe).toEqual([
      { cardId: TASHA.id, reason: 'Tasha, Unholy Archmage is an Arena-only card — not legal in Commander.' },
      { cardId: LOTUS.id, reason: 'Black Lotus is banned in Commander.' }
    ]);
    expect(ruleZeroCards(off)).toEqual([]);
    expect(off.updatedAt).toBe(minutesOn(9));
  });

  it('steps a banned commander down too, and leaves a legal one exactly where it was', () => {
    const room = play(table(GRISELBRAND, MEREN, SOL_RING), ruleZero(true), crown(GRISELBRAND), add(SOL_RING));
    const off = play(room, ruleZero(false));
    // Griselbrand is banned: off, he cannot stay.
    expect(off.deck.commanderId).toBeNull();
    expect(benched(off)).toEqual(['Griselbrand']);
    // A legal commander is untouched by the switch either way.
    const legal = play(table(MEREN, SOL_RING), ruleZero(true), crown(MEREN), add(SOL_RING));
    expect(play(legal, ruleZero(false)).deck).toBe(legal.deck);
  });

  it('is one step of Undo, and Undo brings the switch back with the deck it belonged to', () => {
    const before = built();
    const off = play(before, ruleZero(false));
    const back = play(off, act.deckUndo());
    expect(back.deck).toEqual(before.deck);
    expect(back.maybe).toEqual(before.maybe);
    expect(ruleZeroOn(back)).toBe(true);
    expect(deckLegality(back).lights.legality).toBe('rule0');
  });

  it('never guesses the switch from what a deck holds: a card banned after it was added does not turn Rule 0 on at the next Undo', () => {
    // Rule 0 has never been on. A fresher record of Sol Ring arrives saying it is banned.
    const room = play(table(MEREN, SOL_RING, SWAMP), crown(MEREN), add(SOL_RING), add(SWAMP));
    const banned = frozen({ ...SOL_RING, legalCommander: 'banned' });
    const refreshed = play(room, act.cardsLearn({ cards: [banned] }));
    expect(deckLegality(refreshed).lights.legality).toBe('bad');
    const undone = play(refreshed, act.deckUndo());
    expect(ruleZeroOn(undone)).toBe(false);
    // The light is still red: nothing let the card in by the back door.
    expect(deckLegality(undone).lights.legality).toBe('bad');
    expect(deckLegality(undone).legal).toBe(false);
  });

  it('brings the switch back only with the step that turned it off', () => {
    // On, a card added and taken out again by hand, then the switch off — which moves nothing, so it is no step.
    const room = play(table(MEREN, LOTUS), ruleZero(true), crown(MEREN), add(LOTUS), act.deckRemove({ cardId: LOTUS.id }), ruleZero(false));
    expect(room.undo[room.undo.length - 1].rule0).toBeUndefined();
    // Undo takes back the REMOVE. The switch stays where the player left it, and the light says what is wrong.
    const undone = play(room, act.deckUndo());
    expect(names(undone)).toEqual(['Black Lotus']);
    expect(ruleZeroOn(undone)).toBe(false);
    expect(deckLegality(undone).lights.legality).toBe('bad');
    // The step that DID turn it off says so, and only that one.
    const off = play(built(), ruleZero(false));
    expect(off.undo[off.undo.length - 1].rule0).toBe(true);
    expect(off.undo.slice(0, -1).some(snapshot => 'rule0' in snapshot)).toBe(false);
    // ... through a save too.
    const back = play(normalizeRoom(JSON.parse(JSON.stringify(serializeRoom(off)))), act.deckUndo());
    expect(ruleZeroOn(back)).toBe(true);
    expect(commanderOf(back).name).toBe('Tasha, Unholy Archmage');
  });

  it('does not let Undo switch it ON for a deck that never needed it, nor off for one that does', () => {
    // Off the whole time: an undo of an ordinary add leaves the switch off.
    const plain = play(table(MEREN, SOL_RING), crown(MEREN), add(SOL_RING), act.deckUndo());
    expect(ruleZeroOn(plain)).toBe(false);
    // On, then an ordinary add undone: still on.
    const on = play(built(), add(SWAMP), act.deckUndo());
    expect(ruleZeroOn(on)).toBe(true);
    // Switched on AFTER a snapshot was taken without it: undoing back past the switch leaves it on.
    const later = play(table(MEREN, SOL_RING, LOTUS), crown(MEREN), add(SOL_RING), ruleZero(true), add(LOTUS), act.deckUndo(), act.deckUndo());
    expect(ruleZeroOn(later)).toBe(true);
    expect(names(later)).toEqual([]);
  });
});

describe('Rule 0 — saved and read back', () => {
  it('keeps the switch through a save, and reads a save from before it existed as off', () => {
    const room = play(table(TASHA, LOTUS), ruleZero(true), crown(TASHA), add(LOTUS));
    const saved = JSON.parse(JSON.stringify(serializeRoom(room)));
    expect(saved.brief.rule0).toBe(true);
    const back = normalizeRoom(saved);
    expect(ruleZeroOn(back)).toBe(true);
    expect(commanderOf(back).name).toBe('Tasha, Unholy Archmage');
    expect(names(back)).toEqual(['Black Lotus']);
    // The why-not facts ride with the card record, so the sentence is the same after a reload.
    expect(back.cards[TASHA.id]).toMatchObject({ digital: true, games: ['arena'], setType: 'alchemy' });
    expect(ruleZeroCards(back)[0].notes[0].short).toBe('an Arena-only card, not legal in Commander');

    const old = JSON.parse(JSON.stringify(serializeRoom(play(table(MEREN), crown(MEREN)))));
    delete old.brief.rule0;
    expect(normalizeRoom(old).brief.rule0).toBe(false);
    for (const value of [1, 'true', 'on', {}]) {
      expect(normalizeRoom({ ...old, brief: { ...old.brief, rule0: value } }).brief.rule0).toBe(false);
    }
  });

  it('keeps a "Rule 0 would let it in" mark on a saved refusal, and adds none to one that had none', () => {
    const refused = play(table(MEREN, LOTUS), crown(MEREN), add(LOTUS));
    expect(normalizeRoom(JSON.parse(JSON.stringify(serializeRoom(refused)))).refusal.waivable).toBe(true);
    const plain = play(table(MEREN, COUNTERSPELL), crown(MEREN), add(COUNTERSPELL));
    expect(Object.hasOwn(normalizeRoom(JSON.parse(JSON.stringify(serializeRoom(plain)))).refusal, 'waivable')).toBe(false);
  });
});
