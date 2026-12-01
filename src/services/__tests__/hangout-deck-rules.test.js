// 0.96.0 — Brew Night's deck arithmetic (services/deckRules.js).
//
// Every number the room shows about a deck is worked out in one module, so
// what is pinned here is that the numbers are RIGHT, on real cards, and that
// the places which read them cannot disagree:
//
//   - a deck is counted by quantity, commander and Background included, and a
//     card may be run once — nine times for Nazgûl, any number for Rat Colony
//     and for a basic land;
//   - the four legality lights each go bad for their own reason and only for
//     it, and a legality nobody knows is "unverified", never bad;
//   - the bench's figures — curve, pips, mana sources, types, price, the
//     Fresh share, the engine split, the rows — are checked against a small
//     deck added up by hand in the comments;
//   - the basics handed out reach the land target and never a hundred and
//     one, split by the colours the spells are actually cast with;
//   - the saved text is exactly what the decklist importer reads back: a
//     hundred names, the commander first, with a two-faced card, a split card
//     and a name with an accent in it;
//   - the auto-filler fills the rows best-first THROUGH the gate — under a
//     price cap, a budget, a tribe — and leaves exactly the lands it is owed,
//     so a finished deck is legal at a hundred.
//
// A room here is a plain literal, frozen all the way down: nothing in this
// module may write to the room, to a card or to a list it was handed.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  BIG_PULL_USD, DEEP_CUT_RANK, FRESH_RANK, SKELETON, STAPLE_RANK,
  autoFill, backgroundOf, balanceBasics, commanderOf, copyLimit, deckBlurb, deckCount, deckLegality, deckNameOf,
  deckStats, deckText, exportFileName, exportText, handoffKeys, landTarget, largestGap, pullValue, ruleZeroAsk, skeletonFor
} from '../deckRules';
import * as gate from '../hangoutConstraints';
import { admitCard, spendOf } from '../hangoutConstraints';
import { roleOf } from '../cardQuery';
import { catalogueCard, catalogueFromLegacy, isBasicLand, isLand, priceOf } from '../cardCatalogue';
import { declaredCommanders, parseDecklist, parseDecklistLine } from '../decklist';
import { extractCardProperties } from '../scryfall';
import { BASIC_FOR, ROLES } from '../hangoutTypes';
import { fixtureCard, fixtureCards, fixtureRaw, fixtureWithin } from './hangout-fixture';

const EXTRA = JSON.parse(readFileSync(new URL('./fixtures/hangout-constraints.json', import.meta.url), 'utf8')).cards.map(catalogueCard);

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

const ELVES_DOM = frozen(EXTRA.find(one => one.set === 'dom'));
const FREE_FOR_ALL = frozen(EXTRA.find(one => one.name === 'Free-for-All'));

const rule = (kind, params = {}, by = 'player') => ({ kind, params, by });

/**
 * A room as the reducer would hold it. `main` items are a card (filed under
 * the role its own words give it) or `[card, qty, role]`.
 */
const roomOf = ({
  commander = null, background = null, main = [], rules = [], exceptions = [], title = '', name = '', guests = ['liliana'], dislikes = []
} = {}) => {
  const cards = {};
  const keep = (one) => {
    cards[one.id] = one;
    return one.id;
  };
  const entries = main.map(item => {
    const [one, qty = 1, role = roleOf(one)] = Array.isArray(item) ? item : [item];
    return { cardId: keep(one), qty, role, by: 'player', why: '', beat: 0 };
  });
  return frozen({
    v: 1, id: 'room-1', seed: 7, createdAt: '2026-11-27T00:00:00.000Z', updatedAt: '2026-11-27T00:00:00.000Z', beat: 3, view: 'build',
    guests,
    brief: { title, constraints: rules, exceptions, probe: { state: 'idle', commanders: null, cards: null } },
    cards, packs: [], pool: [], spread: null,
    deck: { name, commanderId: commander ? keep(commander) : null, backgroundId: background ? keep(background) : null, entries },
    maybe: [], offers: [], transcript: [], wishes: [],
    steer: { likes: [], dislikes, rankFloor: 0 },
    ai: { calls: 0, cap: 60, scripted: false, fails: {}, demoted: [] },
    refusal: null, undo: [], saved: null
  });
};

const MEREN = card('Meren of Clan Nel Toth');
const KOZILEK = card('Kozilek, the Great Distortion');
const WILSON = card('Wilson, Refined Grizzly');
const AGENT = card('Agent of the Iron Throne');
const SOL_RING = card('Sol Ring');
const RAT_COLONY = card('Rat Colony');
const NAZGUL = card('Nazgûl');
const SWAMP = card('Swamp');
const FOREST = card('Forest');

/** The black-green pool, most played first, frozen: what a table would have to fill a deck from. */
const POOL = frozen(fixtureWithin(['B', 'G']));
const SPELLS = POOL.filter(one => !isLand(one) && one.id !== MEREN.id);
const NONBASIC_LANDS = POOL.filter(one => isLand(one) && !isBasicLand(one));
const BY_ID = new Map(fixtureCards().map(one => [one.id, frozen(one)]));

/** A legal hundred: Meren, nine Nazgûl, a two-faced card, a split card, fifty more spells and thirty-seven lands. */
const hundred = () => {
  const named = ['Fell the Profane', 'Funeral Room', 'Murderous Rider'].map(card);
  const taken = new Set([NAZGUL.id, ...named.map(one => one.id)]);
  const others = SPELLS.filter(one => !taken.has(one.id) && one.name !== 'Rat Colony').slice(0, 50);
  return roomOf({
    commander: MEREN,
    title: 'Pocket Change Zombies',
    main: [[NAZGUL, 9], ...named, ...others, ...NONBASIC_LANDS.slice(0, 12), [SWAMP, 13, 'land'], [FOREST, 12, 'land']]
  });
};

/** The room with the auto-filler's adds made, as the reducer would make them. */
const withAdds = (room, adds, extra = []) => roomOf({
  commander: commanderOf(room),
  background: backgroundOf(room),
  rules: room.brief.constraints,
  title: room.brief.title,
  guests: room.guests,
  main: [
    ...room.deck.entries.map(entry => [room.cards[entry.cardId], entry.qty, entry.role]),
    ...adds.map(add => [BY_ID.get(add.cardId), 1, add.role]),
    ...extra
  ]
});

/** The basics `balanceBasics` asks for, as deck entries. */
const basicsFor = (room) => Object.entries(balanceBasics(room)).filter(([, n]) => n > 0).map(([colour, n]) => [card(BASIC_FOR[colour]), n, 'land']);

describe('the numbers the room measures a deck by', () => {
  it('draws the Fresh lines at 300, 1,000 and 5,000, and calls ten dollars a big pull', () => {
    expect([STAPLE_RANK, FRESH_RANK, DEEP_CUT_RANK, BIG_PULL_USD]).toEqual([300, 1000, 5000, 10]);
  });

  it('wants thirty-seven lands, ten ramp, ten draw, eight removal, three wipes and three ways to win', () => {
    expect(SKELETON).toEqual({ land: 37, ramp: 10, draw: 10, removal: 8, wipe: 3, win: 3 });
    expect(Object.isFrozen(SKELETON)).toBe(true);
    expect(Object.keys(SKELETON).every(role => ROLES.includes(role))).toBe(true);
  });
});

describe('the deck\'s four simplest questions', () => {
  it('hands on the gate\'s own answers, so the two can never differ', () => {
    expect(commanderOf).toBe(gate.commanderOf);
    expect(backgroundOf).toBe(gate.backgroundOf);
    expect(deckCount).toBe(gate.deckCount);
    expect(copyLimit).toBe(gate.copyLimit);
  });

  it('knows who leads the deck and who stands beside them', () => {
    expect(commanderOf(roomOf())).toBeNull();
    expect(backgroundOf(roomOf({ commander: MEREN }))).toBeNull();
    const room = roomOf({ commander: WILSON, background: AGENT });
    expect(commanderOf(room)).toBe(WILSON);
    expect(backgroundOf(room)).toBe(AGENT);
    expect(commanderOf(undefined)).toBeNull();
    expect(commanderOf({ deck: { commanderId: 'not-in-the-room' }, cards: {} })).toBeNull();
  });

  it('counts the commander, the Background and every entry\'s quantity', () => {
    expect(deckCount(roomOf())).toBe(0);
    expect(deckCount(roomOf({ commander: MEREN }))).toBe(1);
    expect(deckCount(roomOf({ commander: WILSON, background: AGENT, main: [SOL_RING, [RAT_COLONY, 30], [SWAMP, 12]] }))).toBe(45);
    expect(deckCount(hundred())).toBe(100);
    expect(deckCount(null)).toBe(0);
  });

  it.each([
    ['Sol Ring', 1],
    ['Command Tower', 1],
    ['Urza\'s Saga', 1],
    ['Meren of Clan Nel Toth', 1],
    ['Nazgûl', 9],
    ['Rat Colony', Infinity],
    ['Swamp', Infinity],
    ['Forest', Infinity],
    ['Snow-Covered Swamp', Infinity],
    ['Wastes', Infinity]
  ])('lets a deck run %s %d time(s)', (name, limit) => {
    expect(copyLimit(card(name))).toBe(limit);
  });

  it('reads the limit off the card\'s own words, and allows one of anything it cannot read', () => {
    expect(RAT_COLONY.rulesText).toContain('A deck can have any number of cards named Rat Colony.');
    expect(NAZGUL.rulesText).toContain('A deck can have up to nine cards named Nazgûl.');
    expect(copyLimit(null)).toBe(1);
    expect(copyLimit({})).toBe(1);
    expect(copyLimit(fromTheMatchCache('Nazgûl'))).toBe(9);
  });
});

describe('deckLegality — four lights', () => {
  const lights = (room) => deckLegality(room).lights;
  const codes = (room) => deckLegality(room).issues.map(issue => `${issue.light}:${issue.code}`);
  const ALL_OK = { size: 'ok', singleton: 'ok', identity: 'ok', legality: 'ok' };

  it('passes a hundred legal cards behind a commander, with nothing to report', () => {
    expect(deckLegality(hundred())).toEqual({ legal: true, lights: ALL_OK, issues: [], rule0: [], unverified: false });
  });

  it('says how many cards short or over the deck is', () => {
    const short = roomOf({ commander: MEREN, main: [[SWAMP, 61]] });
    expect(deckLegality(short)).toEqual({
      legal: false,
      lights: { ...ALL_OK, size: 'bad' },
      issues: [{ code: 'size', light: 'size', text: 'The deck has 62 cards — a Commander deck is exactly 100, the commander included.', cardIds: [] }],
      rule0: [],
      unverified: false
    });
    const over = roomOf({ commander: MEREN, main: [[SWAMP, 100]] });
    expect(deckLegality(over).issues).toEqual([{ code: 'size', light: 'size', text: 'The deck has 101 cards — 1 too many.', cardIds: [] }]);
    const oneShort = roomOf({ commander: MEREN, main: [[SWAMP, 98]] });
    expect(deckLegality(oneShort)).toMatchObject({ legal: false, lights: { size: 'bad' } });
    expect(deckLegality(roomOf({ main: [SOL_RING] })).issues[1].text).toBe('The deck has 1 card — a Commander deck is exactly 100, the commander included.');
    expect(deckLegality(roomOf({ commander: MEREN, main: [[SWAMP, 99]] })).legal).toBe(true);
  });

  it('is not legal without a commander, however many cards there are', () => {
    const room = roomOf({ main: [[SWAMP, 100]] });
    expect(deckLegality(room).legal).toBe(false);
    expect(lights(room)).toEqual({ ...ALL_OK, size: 'bad', identity: 'unverified' });
    expect(codes(room)).toEqual(['size:commander', 'identity:identity']);
    expect(deckLegality(room).issues[0].text).toBe('The deck has no commander yet.');
  });

  it('reports an empty table as empty, not as a list of warnings', () => {
    expect(deckLegality(roomOf())).toMatchObject({ legal: false, lights: { ...ALL_OK, size: 'bad' } });
    expect(codes(roomOf())).toEqual(['size:commander', 'size:size']);
    expect(deckLegality(undefined).legal).toBe(false);
  });

  it('turns the singleton light bad for a second copy, in whichever printing', () => {
    const twice = roomOf({ commander: MEREN, main: [[SOL_RING, 2], [SWAMP, 97]] });
    expect(lights(twice)).toEqual({ ...ALL_OK, singleton: 'bad' });
    expect(deckLegality(twice).issues).toEqual([{
      code: 'singleton', light: 'singleton', text: 'Sol Ring is in the deck 2 times — Commander allows one copy of a card.', cardIds: [SOL_RING.id]
    }]);
    const elves = card('Llanowar Elves');
    const printings = roomOf({ commander: MEREN, main: [elves, ELVES_DOM, [SWAMP, 97]] });
    expect(deckLegality(printings).issues).toEqual([{
      code: 'singleton', light: 'singleton', text: 'Llanowar Elves is in the deck 2 times — Commander allows one copy of a card.', cardIds: [elves.id, ELVES_DOM.id]
    }]);
    expect(deckLegality(printings).legal).toBe(false);
  });

  it('counts the commander as a copy of itself', () => {
    const room = roomOf({ commander: MEREN, main: [MEREN, [SWAMP, 98]] });
    expect(lights(room).singleton).toBe('bad');
  });

  it('allows nine Nazgûl and not ten, any number of Rat Colony, any number of basics', () => {
    expect(deckLegality(roomOf({ commander: MEREN, main: [[NAZGUL, 9], [RAT_COLONY, 50], [SWAMP, 40]] }))).toEqual({ legal: true, lights: ALL_OK, issues: [], rule0: [], unverified: false });
    const ten = roomOf({ commander: MEREN, main: [[NAZGUL, 10], [SWAMP, 89]] });
    expect(deckLegality(ten).issues).toEqual([{
      code: 'singleton', light: 'singleton', text: 'The deck has 10 copies of Nazgûl — that card allows 9.', cardIds: [NAZGUL.id]
    }]);
  });

  it('turns the identity light bad for a card outside the commander\'s colours, and names it', () => {
    const counterspell = card('Counterspell');
    const room = roomOf({ commander: MEREN, main: [counterspell, card('Blood Crypt'), [SWAMP, 97]] });
    expect(lights(room)).toEqual({ ...ALL_OK, identity: 'bad' });
    expect(deckLegality(room).issues).toEqual([
      { code: 'identity', light: 'identity', text: 'Counterspell is outside the commander\'s colour identity.', cardIds: [counterspell.id] },
      { code: 'identity', light: 'identity', text: 'Blood Crypt is outside the commander\'s colour identity.', cardIds: [card('Blood Crypt').id] }
    ]);
    expect(lights(roomOf({ commander: KOZILEK, main: [[card('Wastes'), 99]] }))).toEqual(ALL_OK);
    expect(lights(roomOf({ commander: KOZILEK, main: [[SWAMP, 99]] })).identity).toBe('bad');
  });

  it('checks the identity against commander and Background together', () => {
    expect(lights(roomOf({ commander: WILSON, main: [RAT_COLONY, [FOREST, 98]] })).identity).toBe('bad');
    expect(deckLegality(roomOf({ commander: WILSON, background: AGENT, main: [RAT_COLONY, [FOREST, 97]] }))).toEqual({ legal: true, lights: ALL_OK, issues: [], rule0: [], unverified: false });
  });

  it('turns the legality light bad for a banned card and for one that is not legal', () => {
    const crypt = card('Mana Crypt');
    const banned = roomOf({ commander: MEREN, main: [crypt, [SWAMP, 98]] });
    expect(lights(banned)).toEqual({ ...ALL_OK, legality: 'bad' });
    expect(deckLegality(banned).issues).toEqual([{ code: 'illegal', light: 'legality', text: 'Mana Crypt is banned in Commander.', cardIds: [crypt.id] }]);
    const unglued = roomOf({ commander: MEREN, main: [FREE_FOR_ALL, [SWAMP, 98]] });
    expect(deckLegality(unglued).issues.map(issue => issue.text)).toEqual([
      'Free-for-All is outside the commander\'s colour identity.', 'Free-for-All is not legal in Commander.'
    ]);
  });

  it('calls a legality nobody knows unverified — a warning that does not stop the deck', () => {
    const ring = fromTheMatchCache('Sol Ring');
    const signet = fromTheMatchCache('Arcane Signet');
    const room = roomOf({ commander: MEREN, main: [ring, signet, [SWAMP, 97]] });
    expect(deckLegality(room)).toEqual({
      legal: true,
      lights: { ...ALL_OK, legality: 'unverified' },
      issues: [{
        code: 'unverified', light: 'legality', text: '2 cards have no Commander legality on record: Sol Ring and Arcane Signet.', cardIds: [ring.id, signet.id]
      }],
      rule0: [],
      unverified: true
    });
    // A bad card beside it keeps the light bad: unverified never papers over illegal.
    const worse = roomOf({ commander: MEREN, main: [ring, card('Mana Crypt'), [SWAMP, 97]] });
    expect(lights(worse).legality).toBe('bad');
    expect(deckLegality(worse).legal).toBe(false);
  });

  it('will not call legal a deck led by a card that cannot lead, or a Background beside the wrong commander', () => {
    const led = roomOf({ commander: SOL_RING, main: [[card('Wastes'), 99]] });
    expect(codes(led)).toEqual(['legality:commander']);
    expect(deckLegality(led).issues[0].text).toBe('Sol Ring cannot lead a deck.');
    expect(deckLegality(led).legal).toBe(false);
    const paired = roomOf({ commander: MEREN, background: AGENT, main: [[SWAMP, 98]] });
    expect(deckLegality(paired).issues).toEqual([{
      code: 'background', light: 'legality', text: 'Agent of the Iron Throne cannot stand beside Meren of Clan Nel Toth as its Background.', cardIds: [AGENT.id]
    }]);
  });

  it('will not call legal a deck holding a card it has no record of', () => {
    const room = { ...hundred() };
    const torn = { ...room, deck: { ...room.deck, entries: [...room.deck.entries.slice(1), { cardId: 'lost', qty: 9, role: 'other' }] } };
    expect(deckCount(torn)).toBe(100);
    const verdict = deckLegality(torn);
    expect(verdict.legal).toBe(false);
    expect(verdict.issues).toEqual([{
      code: 'missing', light: 'legality', text: '1 card in the deck has no card record — take it out and add it again.', cardIds: ['lost']
    }]);
    const worse = { ...room, deck: { ...room.deck, entries: [...torn.deck.entries, { cardId: 'gone', qty: 1, role: 'other' }] } };
    expect(deckLegality(worse).issues.find(issue => issue.code === 'missing')).toMatchObject({
      text: '2 cards in the deck have no card record — take them out and add them again.', cardIds: ['lost', 'gone']
    });
  });
});

describe('deckStats — the bench\'s figures, on a deck added up by hand', () => {
  // Twenty-three cards:
  //   Meren of Clan Nel Toth   commander  {2}{B}{G}   mv 4    #1,505   $2.62
  //   Sol Ring                 ×1         {1}         mv 1    #1       $1.47
  //   Rat Colony               ×3         {1}{B}      mv 2    #4,668   $5.44
  //   Nazgûl                   ×2         {2}{B}      mv 3    #2,958   $22.20
  //   Hired Muscle             ×1         {1}{B}{B}   mv 3    #30,314  $0.13
  //   Ghalta, Primal Hunger    ×1         {10}{G}{G}  mv 12   #461     $1.13
  //   Deathrite Shaman         ×1         {B/G}       mv 1    #602     $8.14
  //   Funeral Room             ×1         {2}{B} // {6}{B}{B}  mv 11  #2,065  $6.87
  //   Fell the Profane         ×1         {2}{B}{B}   mv 4    #199     $5.42   (filed as a land)
  //   Ancestral Hot Dog Minotaur ×1       —           mv 0    unranked $0.34   (a sticker sheet)
  //   Mind Stone               ×1         {2}         mv 2    #32      no price
  //   Command Tower, Overgrown Tomb (no price), Swamp ×5, Forest ×2
  const DECK = () => roomOf({
    commander: MEREN,
    main: [
      [SOL_RING, 1, 'ramp'], [RAT_COLONY, 3, 'theme'], [NAZGUL, 2, 'other'], [card('Hired Muscle'), 1, 'other'],
      [card('Ghalta, Primal Hunger'), 1, 'win'], [card('Deathrite Shaman'), 1, 'ramp'], [card('Funeral Room'), 1, 'other'],
      [card('Fell the Profane'), 1, 'land'], [card('Ancestral Hot Dog Minotaur'), 1, 'not-a-role'],
      [card('Command Tower'), 1, 'land'], [card('Overgrown Tomb'), 1, 'land'], [SWAMP, 5, 'land'], [FOREST, 2, 'land'],
      [card('Mind Stone'), 1, 'ramp']
    ]
  });

  it('counts the deck', () => {
    expect(deckStats(DECK()).count).toBe(23);
  });

  it('plots the spells\' mana values in eight bars and averages them', () => {
    const { curve, avgMv } = deckStats(DECK());
    // 0: the sticker sheet · 1: Sol Ring, Deathrite · 2: three Rats, Mind Stone · 3: two Nazgûl, Hired Muscle
    // 4: Meren, Fell the Profane · 7+: Ghalta (12), Funeral Room (11).     50 mana over 14 spells.
    expect(curve).toEqual([1, 2, 4, 3, 2, 0, 0, 2]);
    expect(avgMv).toBe(3.57);
  });

  it('counts every coloured symbol, both halves of a split card, both colours of a hybrid', () => {
    // B: Meren 1, Rats 3, Nazgûl 2, Hired Muscle 2, Deathrite 1, Funeral Room 3, Fell the Profane 2.   G: Meren 1, Ghalta 2, Deathrite 1.
    expect(deckStats(DECK()).pips).toEqual({ W: 0, U: 0, B: 14, R: 0, G: 4 });
  });

  it('counts the lands that make each colour, reading a dual land\'s reminder and the deck\'s own colours', () => {
    // B: Command Tower, Overgrown Tomb, five Swamps, the land on the back of Fell the Profane.   G: Command Tower, Overgrown Tomb, two Forests.
    expect(deckStats(DECK()).sources).toEqual({ W: 0, U: 0, B: 8, R: 0, G: 4, C: 0 });
  });

  it('reads what a land makes from the land: any colour, a colourless symbol, nothing at all', () => {
    const made = (commander, ...lands) => deckStats(roomOf({ commander, main: lands })).sources;
    expect(made(MEREN, card('Exotic Orchard'))).toEqual({ W: 0, U: 0, B: 1, R: 0, G: 1, C: 0 });
    expect(made(WILSON, card('Command Tower'))).toEqual({ W: 0, U: 0, B: 0, R: 0, G: 1, C: 0 });
    expect(made(MEREN, card('Blood Crypt'))).toEqual({ W: 0, U: 0, B: 1, R: 1, G: 0, C: 0 });
    expect(made(KOZILEK, card('Urza\'s Saga'), [card('Wastes'), 3])).toEqual({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 4 });
    expect(made(MEREN, card('Evolving Wilds'))).toEqual({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });
    // Before a commander, "any colour" is all five.
    expect(made(null, card('Command Tower'))).toEqual({ W: 1, U: 1, B: 1, R: 1, G: 1, C: 0 });
  });

  it('sorts every card under one type, by its front face', () => {
    // Creatures: Meren, three Rats, two Nazgûl, Hired Muscle, Ghalta, Deathrite. Artifacts: Sol Ring, Mind Stone.
    expect(deckStats(DECK()).types).toEqual({ creature: 9, instant: 1, sorcery: 0, artifact: 2, enchantment: 1, planeswalker: 0, land: 9, other: 1 });
  });

  it('gives a card of two types the one a player would sort it under', () => {
    const typed = (...names) => deckStats(roomOf({ main: names.map(card) })).types;
    const none = { creature: 0, instant: 0, sorcery: 0, artifact: 0, enchantment: 0, planeswalker: 0, land: 0, other: 0 };
    expect(typed('Solemn Simulacrum', 'Walking Ballista')).toEqual({ ...none, creature: 2 });       // Artifact Creature
    expect(typed('Urza\'s Saga')).toEqual({ ...none, land: 1 });                                     // Enchantment Land
    expect(typed('Skullclamp', 'Agent of the Iron Throne', 'Reanimate')).toEqual({ ...none, artifact: 1, enchantment: 1, sorcery: 1 });
    expect(typed('Murderous Rider', 'Growing Rites of Itlimoc')).toEqual({ ...none, creature: 1, enchantment: 1 });   // by the front face
  });

  it('adds the price up, names what it could not price, and charges nothing for basics', () => {
    expect(deckStats(DECK()).price).toEqual({ total: 87.15, unpriced: ['Overgrown Tomb', 'Mind Stone'] });
    expect(deckStats(DECK()).price).toEqual(spendOf(DECK()));
  });

  it('measures Fresh over the ranked spells and counts the unranked beside them', () => {
    // Thirteen ranked spells; eight past #1,000 (Meren, three Rats, two Nazgûl, Hired Muscle, Funeral Room).
    // Staples: Sol Ring, Fell the Profane, Mind Stone. Deep cut: Hired Muscle. Unranked: the sticker sheet.
    expect(deckStats(DECK()).fresh).toEqual({ share: 0.6154, staples: 3, deepCuts: 1, unranked: 1, counted: 13 });
  });

  it('files the ninety-nine under the rows the entries name, and what names no row under Other', () => {
    expect(deckStats(DECK()).roles).toEqual({ land: 10, ramp: 3, draw: 0, removal: 0, wipe: 0, theme: 3, win: 1, other: 5 });
  });

  it('splits the deck by engine level when the index is to hand, and calls all of it unknown when it is not', () => {
    expect(deckStats(DECK()).engine).toEqual({ full: 0, partial: 0, none: 0, unknown: 23 });
    const supportOf = (one) => ({ 'Sol Ring': { level: 'full' }, 'Rat Colony': 'partial', 'Nazgûl': { level: 'none' } }[one.name] || { level: 'unknown' });
    expect(deckStats(DECK(), { supportOf }).engine).toEqual({ full: 1, partial: 3, none: 2, unknown: 17 });
  });

  it('has every figure at nothing for a room with no deck', () => {
    expect(deckStats(roomOf())).toEqual({
      count: 0, curve: [0, 0, 0, 0, 0, 0, 0, 0], avgMv: 0,
      pips: { W: 0, U: 0, B: 0, R: 0, G: 0 }, sources: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
      types: { creature: 0, instant: 0, sorcery: 0, artifact: 0, enchantment: 0, planeswalker: 0, land: 0, other: 0 },
      price: { total: 0, unpriced: [] },
      fresh: { share: 0, staples: 0, deepCuts: 0, unranked: 0, counted: 0 },
      engine: { full: 0, partial: 0, none: 0, unknown: 0 },
      roles: { land: 0, ramp: 0, draw: 0, removal: 0, wipe: 0, theme: 0, win: 0, other: 0 }
    });
    expect(deckStats(undefined).count).toBe(0);
  });

  it('keeps its sums whole: the types and the engine levels each add up to the count', () => {
    const stats = deckStats(hundred(), { supportOf: (one) => (one.cmc % 2 ? 'full' : 'none') });
    const sum = (object) => Object.values(object).reduce((n, value) => n + value, 0);
    expect(stats.count).toBe(100);
    expect(sum(stats.types)).toBe(100);
    expect(sum(stats.engine)).toBe(100);
    expect(sum(stats.roles)).toBe(99);
    expect(sum(stats.curve)).toBe(100 - stats.types.land);
    expect(stats.fresh.counted + stats.fresh.unranked).toBe(100 - stats.types.land);
  });
});

describe('skeletonFor, landTarget and largestGap', () => {
  const rows = (room) => Object.fromEntries(skeletonFor(room).map(row => [row.role, [row.have, row.want]]));

  it('lays out six rows with nothing in them for a new deck', () => {
    expect(skeletonFor(roomOf({ commander: MEREN }))).toEqual([
      { role: 'land', label: 'Lands', have: 0, want: 37 },
      { role: 'ramp', label: 'Ramp', have: 0, want: 10 },
      { role: 'draw', label: 'Card draw', have: 0, want: 10 },
      { role: 'removal', label: 'Removal', have: 0, want: 8 },
      { role: 'wipe', label: 'Board wipes', have: 0, want: 3 },
      { role: 'win', label: 'Ways to win', have: 0, want: 3 }
    ]);
    expect(skeletonFor(roomOf())).toHaveLength(6);
    expect(skeletonFor(undefined)).toHaveLength(6);
  });

  it('wants more ramp under a commander that costs six or more', () => {
    expect(rows(roomOf({ commander: KOZILEK })).ramp).toEqual([0, 12]);                          // mana value 10
    expect(rows(roomOf({ commander: card('Ghalta, Primal Hunger') })).ramp).toEqual([0, 12]);    // 12
    expect(rows(roomOf({ commander: card('Syr Konrad, the Grim') })).ramp).toEqual([0, 10]);     // 5
    expect(rows(roomOf({ commander: card('Sheoldred, Whispering One') })).ramp).toEqual([0, 12]); // 7
    // The line is AT six. The pool has no six-mana legend, and the row reads only the mana value.
    expect(card('Massacre Wurm').cmc).toBe(6);
    expect(rows(roomOf({ commander: card('Massacre Wurm') })).ramp).toEqual([0, 12]);
  });

  it('wants fewer lands under a low curve — once there are twenty spells to call a curve', () => {
    const rats = (n, more = []) => roomOf({ commander: WILSON, main: [[RAT_COLONY, n], ...more] });
    expect(landTarget(rats(18))).toBe(37);                      // nineteen spells at two mana: too few to say
    expect(landTarget(rats(19))).toBe(34);                      // twenty spells, average 2
    expect(landTarget(rats(9, [[NAZGUL, 10]]))).toBe(34);       // average exactly 2.5
    expect(landTarget(rats(9, [[NAZGUL, 11]]))).toBe(37);       // 2.52
    expect(rows(rats(19)).land).toEqual([0, 34]);
    expect(landTarget(roomOf())).toBe(37);
  });

  it('counts a row by where cards are filed — but a land is a land wherever it is filed', () => {
    const room = roomOf({
      commander: MEREN,
      main: [
        [SOL_RING, 1, 'ramp'], [card('Cultivate'), 1, 'ramp'], [card('Skullclamp'), 1, 'draw'], [card('Beast Within'), 1, 'removal'],
        [card('Toxic Deluge'), 1, 'wipe'], [card('Exsanguinate'), 1, 'win'], [RAT_COLONY, 4, 'other'],
        [card('Command Tower'), 1, 'land'], [card('Urza\'s Saga'), 1, 'other'], [card('Fell the Profane'), 1, 'land'], [SWAMP, 6, 'land'],
        // Filed as removal by a player who plays it as the spell: not a land, by its front face or by its row.
        [card('Malakir Rebirth'), 1, 'removal']
      ]
    });
    expect(rows(room)).toEqual({ land: [9, 37], ramp: [2, 10], draw: [1, 10], removal: [2, 8], wipe: [1, 3], win: [1, 3] });
  });

  it('adds a theme row when the brief names a tribe or a theme, and counts on-theme cards whatever their job', () => {
    const main = [
      [card('Carrion Feeder'), 1, 'other'], [card('Murderous Rider'), 1, 'removal'], [card('Gray Merchant of Asphodel'), 1, 'win'],
      [SOL_RING, 1, 'theme'], [RAT_COLONY, 3, 'other']
    ];
    const tribal = roomOf({ commander: card('Jarad, Golgari Lich Lord'), main, rules: [rule('tribe', { type: 'zombie', goal: 25 })] });
    // Jarad, the three Zombies in the ninety-nine, and the card the player filed under the theme by hand.
    expect(skeletonFor(tribal)[6]).toEqual({ role: 'theme', label: 'Zombie tribal', have: 5, want: 25 });
    expect(rows(tribal).removal).toEqual([1, 8]);
    const both = roomOf({ commander: card('Jarad, Golgari Lich Lord'), main, rules: [rule('tribe', { type: 'rat', goal: 10 }), rule('theme', { key: 'graveyard', goal: 30 })] });
    expect(skeletonFor(both)[6]).toMatchObject({ label: 'Rat tribal and Graveyard', want: 30 });
    expect(skeletonFor(roomOf({ commander: MEREN, main, rules: [rule('perCard', { max: 1 })] }))).toHaveLength(6);
  });

  it('points at the row furthest short of what it wants, as a share of it', () => {
    const filled = (counts) => roomOf({
      commander: MEREN,
      main: Object.entries(counts).map(([role, n]) => [role === 'land' ? SWAMP : RAT_COLONY, n, role]).filter(([, n]) => n > 0)
    });
    expect(largestGap(roomOf({ commander: MEREN }))).toBe('ramp');                                           // every row empty: the first of them
    expect(largestGap(filled({ ramp: 10 }))).toBe('draw');
    expect(largestGap(filled({ ramp: 9, draw: 9, removal: 4, wipe: 2, win: 2 }))).toBe('removal');           // a half short
    expect(largestGap(filled({ ramp: 9, draw: 9, removal: 7, wipe: 2, win: 3 }))).toBe('wipe');              // a third short
    expect(largestGap(filled({ ramp: 6, draw: 10, removal: 8, wipe: 3, win: 3 }))).toBe('ramp');
  });

  it('leaves lands for last, and has nothing to point at when every row is full', () => {
    const full = { ramp: 10, draw: 10, removal: 8, wipe: 3, win: 3 };
    const filled = (counts) => roomOf({
      commander: MEREN,
      main: Object.entries(counts).map(([role, n]) => [role === 'land' ? SWAMP : RAT_COLONY, n, role])
    });
    // Thirty-four spells at two mana each: a low curve, so thirty-four lands is the target.
    expect(largestGap(filled({ ...full, win: 2, land: 1 }))).toBe('win');      // lands are 97% short and still not the answer
    expect(largestGap(filled({ ...full, land: 33 }))).toBe('land');
    expect(largestGap(filled({ ...full, land: 34 }))).toBeNull();
    expect(largestGap(filled({ ramp: 14, draw: 12, removal: 9, wipe: 4, win: 5, land: 40 }))).toBeNull();
  });

  it('counts a theme row among the rows that can be short', () => {
    const room = roomOf({
      commander: MEREN, rules: [rule('tribe', { type: 'rat', goal: 20 })],
      main: [[SOL_RING, 10, 'ramp'], [SOL_RING, 10, 'draw'], [SOL_RING, 8, 'removal'], [SOL_RING, 3, 'wipe'], [SOL_RING, 3, 'win'], [RAT_COLONY, 5, 'other']]
    });
    expect(largestGap(room)).toBe('theme');
  });
});

describe('balanceBasics — the lands still owed, by colour', () => {
  const total = (basics) => Object.values(basics).reduce((n, value) => n + value, 0);
  const NONE = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };

  it('splits what is owed by the coloured symbols in the spells\' costs', () => {
    // Fourteen black symbols and four green; ten lands of thirty-seven already in.
    const room = roomOf({
      commander: MEREN,
      main: [
        [SOL_RING, 1, 'ramp'], [RAT_COLONY, 3, 'theme'], [NAZGUL, 2, 'other'], [card('Hired Muscle'), 1, 'other'],
        [card('Ghalta, Primal Hunger'), 1, 'win'], [card('Deathrite Shaman'), 1, 'ramp'], [card('Funeral Room'), 1, 'other'],
        [card('Fell the Profane'), 1, 'land'], [card('Command Tower'), 1, 'land'], [card('Overgrown Tomb'), 1, 'land'], [SWAMP, 5, 'land'], [FOREST, 2, 'land']
      ]
    });
    expect(balanceBasics(room)).toEqual({ ...NONE, B: 21, G: 6 });
  });

  it('gives the odd land to the larger remainder, and on a tie to the colour that comes first', () => {
    // Meren and a Rat Colony: two black symbols to one green. 37 × ⅔ = 24.67.
    expect(balanceBasics(roomOf({ commander: MEREN, main: [RAT_COLONY] }))).toEqual({ ...NONE, B: 25, G: 12 });
    // Meren alone: one of each. 18.5 and 18.5.
    expect(balanceBasics(roomOf({ commander: MEREN }))).toEqual({ ...NONE, B: 19, G: 18 });
  });

  it('gives a colourless deck Wastes', () => {
    expect(balanceBasics(roomOf({ commander: KOZILEK }))).toEqual({ ...NONE, C: 37 });
    expect(balanceBasics(roomOf({ commander: KOZILEK, main: [SOL_RING, [card('Wastes'), 30]] }))).toEqual({ ...NONE, C: 7 });
  });

  it('gives a one-colour deck its one basic, and a Background its share', () => {
    expect(balanceBasics(roomOf({ commander: WILSON }))).toEqual({ ...NONE, G: 37 });
    // Wilson {1}{G} and Agent of the Iron Throne {2}{B}: one symbol each.
    expect(balanceBasics(roomOf({ commander: WILSON, background: AGENT }))).toEqual({ ...NONE, B: 19, G: 18 });
  });

  it('owes nothing once the lands are in, and never takes the deck past a hundred', () => {
    expect(balanceBasics(roomOf({ commander: MEREN, main: [[SWAMP, 37]] }))).toEqual(NONE);
    expect(balanceBasics(roomOf({ commander: MEREN, main: [[SWAMP, 50]] }))).toEqual(NONE);
    // Ninety-five cards, twenty of them lands: seventeen owed, room for five.
    const crowded = roomOf({ commander: MEREN, main: [[RAT_COLONY, 74], [SWAMP, 20]] });
    expect(total(balanceBasics(crowded))).toBe(5);
    expect(balanceBasics(crowded)).toEqual({ ...NONE, B: 5 });
    expect(balanceBasics(hundred())).toEqual(NONE);
  });

  it('goes by the brief\'s colours before a commander is crowned, and splits evenly when no spell says otherwise', () => {
    expect(balanceBasics(roomOf({ rules: [rule('colors', { identity: ['G', 'B'] })] }))).toEqual({ ...NONE, B: 19, G: 18 });
    expect(balanceBasics(roomOf({ rules: [rule('colors', { identity: [] })] }))).toEqual({ ...NONE, C: 37 });
  });

  it('goes by the spells themselves when it has neither, and hands out nothing when it has nothing to go on', () => {
    expect(balanceBasics(roomOf({ main: [[RAT_COLONY, 2], card('Llanowar Elves')] }))).toEqual({ ...NONE, B: 25, G: 12 });
    expect(balanceBasics(roomOf())).toEqual(NONE);
    expect(balanceBasics(roomOf({ main: [SOL_RING] }))).toEqual(NONE);
  });

  it('always hands out exactly what is owed', () => {
    for (let n = 0; n <= 40; n += 1) {
      const room = roomOf({ commander: MEREN, main: [[RAT_COLONY, n], card('Deathrite Shaman'), [card('Llanowar Elves'), n % 7]] });
      expect(total(balanceBasics(room)), `${n} rats`).toBe(landTarget(room));
    }
  });
});

describe('deckText — the list a match is started from', () => {
  it('writes the commander first, a Background second, then spells and lands from A to Z', () => {
    const room = roomOf({
      commander: WILSON, background: AGENT,
      main: [[FOREST, 5], SOL_RING, card('Command Tower'), [RAT_COLONY, 3], card('Fell the Profane'), card('Arcane Signet')]
    });
    expect(deckText(room)).toBe([
      '1 Wilson, Refined Grizzly',
      '1 Agent of the Iron Throne',
      '1 Arcane Signet',
      '1 Fell the Profane',
      '3 Rat Colony',
      '1 Sol Ring',
      '1 Command Tower',
      '5 Forest'
    ].join('\n'));
  });

  it('round-trips a hundred cards through the decklist importer, commander first', () => {
    const room = hundred();
    const text = deckText(room);
    const names = parseDecklist(text);
    expect(names).toHaveLength(100);
    expect(names[0]).toBe('Meren of Clan Nel Toth');
    const expected = [
      MEREN.frontName,
      ...room.deck.entries.flatMap(entry => Array(entry.qty).fill(room.cards[entry.cardId].frontName))
    ];
    expect([...names].sort()).toEqual([...expected].sort());
  });

  it('carries a two-faced card and a split card by their front names, and an accent as printed', () => {
    const lines = deckText(hundred()).split('\n');
    expect(lines).toContain('1 Fell the Profane');     // Fell the Profane // Fell Mire
    expect(lines).toContain('1 Funeral Room');         // Funeral Room // Awakening Hall
    expect(lines).toContain('1 Murderous Rider');      // Murderous Rider // Swift End
    expect(lines).toContain('9 Nazgûl');
    expect(lines).toContain('13 Swamp');
    expect(lines.join('\n')).not.toContain('//');
    expect(parseDecklist(deckText(hundred())).filter(name => name === 'Nazgûl')).toHaveLength(9);
  });

  it('writes nothing the importer would skip or misread: a quantity and a name on every line', () => {
    const lines = deckText(hundred()).split('\n');
    expect(lines).toHaveLength(new Set(lines).size);
    for (const line of lines) {
      const parsed = parseDecklistLine(line);
      expect(parsed, line).not.toBeNull();
      expect(`${parsed.qty} ${parsed.name}`).toBe(line);
    }
  });

  it('saves the same deck as the same text, however it was put together', () => {
    const room = hundred();
    const shuffled = { ...room, deck: { ...room.deck, entries: [...room.deck.entries].reverse() } };
    expect(deckText(shuffled)).toBe(deckText(room));
  });

  it('sorts a name by its letters, not by its accents', () => {
    // By code unit "Ló" comes after "Lo"; as a reader sorts them, Lórien comes before Lovestruck.
    const room = roomOf({ commander: MEREN, main: [card('Lovestruck Beast'), card('Lórien Revealed'), card('Llanowar Elves')] });
    expect(deckText(room).split('\n')).toEqual(['1 Meren of Clan Nel Toth', '1 Llanowar Elves', '1 Lórien Revealed', '1 Lovestruck Beast']);
  });

  it('writes two printings of one card as one line', () => {
    const room = roomOf({ commander: MEREN, main: [card('Llanowar Elves'), ELVES_DOM, [SWAMP, 2, 'land'], [card('Snow-Covered Swamp'), 1, 'land']] });
    expect(deckText(room).split('\n')).toEqual(['1 Meren of Clan Nel Toth', '2 Llanowar Elves', '1 Snow-Covered Swamp', '2 Swamp']);
  });

  it('writes what there is of a deck with no commander, and nothing for no deck', () => {
    expect(deckText(roomOf({ main: [SOL_RING] }))).toBe('1 Sol Ring');
    expect(deckText(roomOf())).toBe('');
    expect(deckText(undefined)).toBe('');
  });
});

describe('autoFill — finishing a deck through the gate', () => {
  const EVERYTHING = frozen(fixtureCards());      // the whole pool: banned cards and other colours included
  const empty = (more = {}) => roomOf({ commander: MEREN, ...more });
  const rows = (room) => Object.fromEntries(skeletonFor(room).map(row => [row.role, [row.have, row.want]]));

  it('fills every row the table can fill, and leaves exactly the lands it is owed', () => {
    const room = empty();
    const { adds, unfilled } = autoFill(room, EVERYTHING);
    const filled = withAdds(room, adds);
    expect(rows(filled)).toMatchObject({ ramp: [10, 10], draw: [10, 10], removal: [8, 8], wipe: [3, 3], win: [3, 3] });
    const owed = landTarget(filled) - rows(filled).land[0];
    expect(unfilled).toEqual([{ role: 'land', missing: owed }]);
    expect(deckCount(filled)).toBe(100 - owed);
  });

  it('finishes a deck that is legal at exactly a hundred once the basics are handed out', () => {
    const room = empty();
    const filled = withAdds(room, autoFill(room, EVERYTHING).adds);
    const finished = withAdds(filled, [], basicsFor(filled));
    expect(deckCount(finished)).toBe(100);
    expect(deckLegality(finished)).toEqual({
      legal: true, lights: { size: 'ok', singleton: 'ok', identity: 'ok', legality: 'ok' }, issues: [], rule0: [], unverified: false
    });
    expect(parseDecklist(deckText(finished))).toHaveLength(100);
  });

  it('does the same thing every time, and writes to nothing it was handed', () => {
    const room = empty({ rules: [rule('tribe', { type: 'zombie', goal: 12 })] });
    const first = autoFill(room, EVERYTHING);
    expect(autoFill(room, EVERYTHING)).toEqual(first);
    expect(autoFill(room, [...EVERYTHING].reverse()).adds.map(add => add.cardId).sort()).toEqual(first.adds.map(add => add.cardId).sort());
    expect(room.deck.entries).toHaveLength(0);
  });

  it('puts every card through the gate as the auto-filler: nothing banned, off-colour, twice, or basic', () => {
    const room = empty();
    const { adds } = autoFill(room, [...EVERYTHING, ...EVERYTHING]);
    let step = room;
    for (const add of adds) {
      const one = BY_ID.get(add.cardId);
      expect(admitCard(one, step, { source: 'auto' }), one.name).toEqual({ ok: true, exception: [], pending: [] });
      expect(isBasicLand(one)).toBe(false);
      step = withAdds(step, [add]);
    }
    const names = adds.map(add => BY_ID.get(add.cardId).name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).not.toContain('Mana Crypt');
    expect(names).not.toContain('Counterspell');
    expect(names).not.toContain('Meren of Clan Nel Toth');
  });

  it('says why each card went in, and files it where its own words put it', () => {
    const { adds } = autoFill(empty(), EVERYTHING);
    expect(adds[0]).toEqual({ cardId: SOL_RING.id, role: 'ramp', why: 'The deck was short of ramp.' });
    const whys = new Set(adds.map(add => add.why));
    expect([...whys]).toEqual([
      'The deck was short of ramp.', 'The deck was short of card draw.', 'The deck was short of removal.',
      'The deck was short of board wipes.', 'The deck was short of ways to win.', 'A land for the mana base.', 'Rounds the deck out.'
    ]);
    for (const add of adds) {
      const filed = roleOf(BY_ID.get(add.cardId));
      expect(add.role, BY_ID.get(add.cardId).name).toBe(filed);
    }
  });

  it('fills the seats that have no row with the cards that have no row, not with a twelfth ramp spell', () => {
    const room = empty();
    const filled = withAdds(room, autoFill(room, EVERYTHING).adds);
    expect(rows(filled).ramp[0]).toBe(10);
    expect(deckStats(filled).roles.other).toBeGreaterThan(20);
  });

  it('takes the most played card first when nobody scores them, and the caller\'s favourite when somebody does', () => {
    const plain = autoFill(empty(), EVERYTHING).adds.filter(add => add.role === 'ramp').map(add => BY_ID.get(add.cardId).name);
    expect(plain.slice(0, 3)).toEqual(['Sol Ring', 'Arcane Signet', 'Fellwar Stone']);
    const loved = card('Sakura-Tribe Elder');
    const scored = autoFill(empty(), EVERYTHING, { score: (one) => (one.id === loved.id ? 1 : 0) }).adds;
    expect(scored[0]).toMatchObject({ cardId: loved.id, role: 'ramp' });
    // A score that throws, or is not a number, is no opinion.
    expect(autoFill(empty(), EVERYTHING, { score: () => { throw new Error('no taste'); } })).toEqual(autoFill(empty(), EVERYTHING));
    expect(autoFill(empty(), EVERYTHING, { score: () => 'lovely' })).toEqual(autoFill(empty(), EVERYTHING));
  });

  it('leaves half the land row for basics', () => {
    const room = empty();
    const filled = withAdds(room, autoFill(room, EVERYTHING).adds);
    const lands = filled.deck.entries.filter(entry => entry.role === 'land');
    expect(lands).toHaveLength(Math.ceil(landTarget(filled) / 2));
    expect(NONBASIC_LANDS.length).toBeGreaterThan(40);       // the table had more to give
  });

  it('holds to a price cap, card by card', () => {
    const room = empty({ rules: [rule('perCard', { max: 1 })] });
    const { adds } = autoFill(room, EVERYTHING);
    expect(adds.length).toBeGreaterThan(50);
    for (const add of adds) expect(priceOf(BY_ID.get(add.cardId)), BY_ID.get(add.cardId).name).toBeLessThanOrEqual(1);
    const finished = withAdds(withAdds(room, adds), [], basicsFor(withAdds(room, adds)));
    expect(deckCount(finished)).toBe(100);
  });

  it('is thrifty under a budget: it fills every spell seat and still comes in under', () => {
    const room = empty({ rules: [rule('budget', { total: 25 })] });
    const { adds, unfilled } = autoFill(room, EVERYTHING);
    const filled = withAdds(room, adds);
    expect(spendOf(filled).total).toBeLessThanOrEqual(25);
    expect(spendOf(filled).unpriced).toEqual([]);
    expect(unfilled.map(row => row.role)).not.toContain('other');
    const finished = withAdds(filled, [], basicsFor(filled));
    expect(deckCount(finished)).toBe(100);
    expect(deckLegality(finished).legal).toBe(true);
    expect(spendOf(finished).total).toBeLessThanOrEqual(25);
  });

  it('passes a dear card over while cheaper ones could still fill the seats, and comes back for it when they cannot', () => {
    // Ninety-eight cards in, the lands all there: two seats for spells. Dark Ritual is $6.31, Revel Ruiner $0.04.
    const deck = { commander: MEREN, main: [[RAT_COLONY, 60, 'other'], [SWAMP, 37, 'land']] };
    const spent = spendOf(roomOf(deck)).total;
    const table = [card('Revel Ruiner'), card('Dark Ritual')];
    const withLeft = (left) => roomOf({ ...deck, rules: [rule('budget', { total: Math.round((spent + left) * 100) / 100 })] });
    // Enough for both: the ramp spell first, as with no budget at all.
    expect(autoFill(withLeft(6.35), table)).toEqual({
      adds: [
        { cardId: card('Dark Ritual').id, role: 'ramp', why: 'The deck was short of ramp.' },
        { cardId: card('Revel Ruiner').id, role: 'other', why: 'Rounds the deck out.' }
      ],
      unfilled: [{ role: 'ramp', missing: 9 }, { role: 'draw', missing: 10 }, { role: 'removal', missing: 8 }, { role: 'wipe', missing: 3 }, { role: 'win', missing: 3 }]
    });
    // Two cents short of both. Neither leaves enough for the other, so each is passed over — and then the better one is bought.
    const tight = autoFill(withLeft(6.33), table);
    expect(tight.adds).toEqual([{ cardId: card('Dark Ritual').id, role: 'ramp', why: 'The deck was short of ramp.' }]);
    expect(tight.unfilled).toContainEqual({ role: 'other', missing: 1 });
    // Not enough for the ritual at all: the seat goes to what the money does buy.
    expect(autoFill(withLeft(1), table).adds).toEqual([{ cardId: card('Revel Ruiner').id, role: 'other', why: 'Rounds the deck out.' }]);
  });

  it('counts a card once however often the table holds it up', () => {
    // Three seats, and the same four-cent card on the table three times: only one of them can fill a seat, so only
    // four cents are held back for it and the ritual is bought on its own turn, first.
    const room = roomOf({ commander: MEREN, main: [[RAT_COLONY, 59, 'other'], [SWAMP, 37, 'land']] });
    const budget = Math.round((spendOf(room).total + 6.35) * 100) / 100;
    const ruiner = card('Revel Ruiner');
    const { adds } = autoFill(roomOf({ commander: MEREN, main: [[RAT_COLONY, 59, 'other'], [SWAMP, 37, 'land']], rules: [rule('budget', { total: budget })] }),
      [ruiner, card('Dark Ritual'), ruiner, ruiner]);
    expect(adds.map(add => BY_ID.get(add.cardId).name)).toEqual(['Dark Ritual', 'Revel Ruiner']);
  });

  it('spends a generous budget on the better cards', () => {
    const tight = autoFill(empty({ rules: [rule('budget', { total: 25 })] }), EVERYTHING).adds.map(add => add.cardId);
    const loose = autoFill(empty({ rules: [rule('budget', { total: 5000 })] }), EVERYTHING).adds.map(add => add.cardId);
    // With money to spare, thrift changes nothing: the same deck as no budget at all would get from the cards that have a price.
    const priced = EVERYTHING.filter(one => priceOf(one) !== null);
    expect(loose).toEqual(autoFill(empty(), priced).adds.map(add => add.cardId));
    expect(loose).toContain(SOL_RING.id);
    expect(loose).toContain(card('Toxic Deluge').id);
    expect(tight).not.toContain(card('Toxic Deluge').id);
  });

  it('adds nothing a rule could not check: a card with no price under a budget stays on the table', () => {
    const room = empty({ rules: [rule('budget', { total: 5000 })] });
    const names = autoFill(room, EVERYTHING).adds.map(add => BY_ID.get(add.cardId).name);
    expect(names).not.toContain('Mind Stone');
    expect(names).not.toContain('Overgrown Tomb');
    expect(autoFill(empty(), EVERYTHING).adds.map(add => BY_ID.get(add.cardId).name)).toContain('Mind Stone');
  });

  it('reaches for the brief\'s tribe first, in every row and then in a row of its own', () => {
    const room = empty({ rules: [rule('tribe', { type: 'zombie', goal: 8 })] });
    const { adds, unfilled } = autoFill(room, EVERYTHING);
    const names = adds.map(add => BY_ID.get(add.cardId).name);
    // Every Zombie the pool has for a Meren deck (Jarad, a legend, is one of them).
    const zombies = ['Gray Merchant of Asphodel', 'Warren Soultrader', 'Accursed Marauder', 'Realmwalker', 'Carrion Feeder',
      'Stitcher\'s Supplier', 'Murderous Rider // Swift End', 'Jarad, Golgari Lich Lord', 'Liliana\'s Standard Bearer', 'Rotting Rats'];
    expect(zombies.filter(name => names.includes(name))).toEqual(zombies);
    expect(unfilled.map(row => row.role)).toEqual(['land']);
    // On theme AND a job: filed under the job, and the reason is the row it filled.
    expect(adds.find(add => BY_ID.get(add.cardId).name === 'Murderous Rider // Swift End')).toMatchObject({ role: 'removal', why: 'The deck was short of removal.' });
    // On theme and nothing else: filed under the theme.
    expect(adds.find(add => BY_ID.get(add.cardId).name === 'Carrion Feeder')).toMatchObject({ role: 'theme', why: 'On theme: Zombie tribal.' });
    // The row wanted eight; the two Zombies left over took seats that had no row.
    expect(adds.filter(add => add.why === 'On theme: Zombie tribal.').length).toBeLessThan(8);
    expect(skeletonFor(withAdds(room, adds))[6]).toEqual({ role: 'theme', label: 'Zombie tribal', have: 10, want: 8 });
  });

  it('reports the rows the table could not fill', () => {
    const room = empty({ rules: [rule('tribe', { type: 'zombie', goal: 30 })] });
    const { unfilled } = autoFill(room, EVERYTHING);
    expect(unfilled).toContainEqual({ role: 'theme', missing: 20 });       // ten Zombies in the pool, thirty wanted
    const few = autoFill(empty(), [SOL_RING, card('Skullclamp'), card('Command Tower')]);
    expect(few.adds.map(add => add.role)).toEqual(['ramp', 'draw', 'land']);
    expect(few.unfilled).toEqual([
      { role: 'land', missing: 36 }, { role: 'ramp', missing: 9 }, { role: 'draw', missing: 9 }, { role: 'removal', missing: 8 },
      { role: 'wipe', missing: 3 }, { role: 'win', missing: 3 }, { role: 'other', missing: 60 }
    ]);
  });

  it('prefers the cards the engine runs, and under "engine-run only" takes no others', () => {
    const judged = new Set(['Sol Ring', 'Arcane Signet', 'Fellwar Stone']);
    const supportOf = (one) => ({ level: judged.has(one.name) ? 'none' : 'full' });
    const ramp = autoFill(empty(), EVERYTHING, { supportOf }).adds.filter(add => add.role === 'ramp').map(add => BY_ID.get(add.cardId).name);
    expect(ramp).toHaveLength(10);
    expect(ramp.some(name => judged.has(name))).toBe(false);
    const strict = empty({ rules: [rule('engineOnly')] });
    expect(autoFill(strict, EVERYTHING).adds).toEqual([]);                     // no index: nothing could be checked
    const names = autoFill(strict, EVERYTHING, { supportOf }).adds.map(add => BY_ID.get(add.cardId).name);
    expect(names.length).toBeGreaterThan(70);
    expect(names.some(name => judged.has(name))).toBe(false);
  });

  it('never adds a card the player passed on', () => {
    const room = empty({ dislikes: [SOL_RING.oracleId, card('Arcane Signet').oracleId] });
    const names = autoFill(room, EVERYTHING).adds.map(add => BY_ID.get(add.cardId).name);
    expect(names).not.toContain('Sol Ring');
    expect(names).not.toContain('Arcane Signet');
    expect(names).toContain('Fellwar Stone');
  });

  it('builds on what is already in the deck', () => {
    const room = empty({ main: [[SOL_RING, 1, 'ramp'], [card('Cultivate'), 1, 'ramp'], [RAT_COLONY, 30, 'other'], [SWAMP, 30, 'land']] });
    const { adds, unfilled } = autoFill(room, EVERYTHING);
    const filled = withAdds(room, adds);
    expect(adds.filter(add => add.role === 'ramp')).toHaveLength(8);
    expect(adds.map(add => add.cardId)).not.toContain(SOL_RING.id);
    // Thirty-three cards in, thirty of them lands: seven more lands owed at most, three and a half of them from the table.
    expect(deckCount(filled) + unfilled.filter(row => row.role === 'land').reduce((n, row) => n + row.missing, 0)).toBe(100);
  });

  it('adds nothing before a commander is crowned, and nothing from an empty table', () => {
    expect(autoFill(roomOf(), EVERYTHING)).toEqual({
      adds: [],
      unfilled: [
        { role: 'land', missing: 37 }, { role: 'ramp', missing: 10 }, { role: 'draw', missing: 10 },
        { role: 'removal', missing: 8 }, { role: 'wipe', missing: 3 }, { role: 'win', missing: 3 }
      ]
    });
    expect(autoFill(empty(), []).adds).toEqual([]);
    expect(autoFill(empty(), undefined).adds).toEqual([]);
    expect(autoFill(empty(), [null, {}, 'Sol Ring']).adds).toEqual([]);
  });

  it('fills a colourless deck with colourless cards and leaves it to Wastes', () => {
    const room = roomOf({ commander: KOZILEK });
    const filled = withAdds(room, autoFill(room, EVERYTHING).adds);
    expect(filled.deck.entries.every(entry => filled.cards[entry.cardId].colorIdentity.length === 0)).toBe(true);
    const finished = withAdds(filled, [], basicsFor(filled));
    expect(finished.deck.entries.at(-1)).toMatchObject({ cardId: card('Wastes').id, role: 'land' });
    expect(deckLegality(finished).lights).toMatchObject({ singleton: 'ok', identity: 'ok', legality: 'ok' });
  });
});

describe('handoffKeys — seating the home screen', () => {
  it('seats the deck in the player\'s chair and tonight\'s guests in the others', () => {
    const room = roomOf({ commander: MEREN, name: 'Dead Reckoning', title: 'Pocket Change Zombies', guests: ['liliana', 'jace', 'nissa'] });
    expect(handoffKeys(room, '1 Meren of Clan Nel Toth\n99 Swamp')).toEqual({
      last_player_deck_v2: '1 Meren of Clan Nel Toth\n99 Swamp',
      last_player_deck_name_v2: 'Dead Reckoning',
      pod_size: '4',
      last_opponent_id: 'liliana',
      last_seat3_persona: 'jace',
      last_seat4_persona: 'nissa',
      player_seat_ai: '0',
      last_player_background_v2: ''
    });
  });

  it('names the Background that stands beside the commander, and writes the key empty when there is none', () => {
    const paired = roomOf({ commander: WILSON, background: AGENT, guests: ['nissa'] });
    expect(handoffKeys(paired, 'text').last_player_background_v2).toBe('Agent of the Iron Throne');
    // Written even when empty: a name left by an earlier night must not be picked up by this one.
    expect(Object.hasOwn(handoffKeys(roomOf({ commander: MEREN }), 'text'), 'last_player_background_v2')).toBe(true);
    expect(handoffKeys(roomOf({ commander: MEREN }), 'text').last_player_background_v2).toBe('');
  });

  it('sizes the pod to the table: one guest is a duel', () => {
    const duel = handoffKeys(roomOf({ commander: MEREN, guests: ['chandra'] }), 'text');
    expect(duel).toEqual({
      last_player_deck_v2: 'text', last_player_deck_name_v2: 'Meren of Clan Nel Toth', pod_size: '2', last_opponent_id: 'chandra', player_seat_ai: '0',
      last_player_background_v2: ''
    });
    expect(handoffKeys(roomOf({ guests: ['chandra', 'teferi'] }), 'text')).toMatchObject({ pod_size: '3', last_seat3_persona: 'teferi' });
    expect(handoffKeys(roomOf({ guests: ['a', 'b', 'c', 'd', 'e'] }), 'text').pod_size).toBe('4');
    expect(handoffKeys(roomOf({ guests: [] }), 'text')).toEqual({
      last_player_deck_v2: 'text', last_player_deck_name_v2: 'Brew Night deck', pod_size: '2', player_seat_ai: '0', last_player_background_v2: ''
    });
  });

  it('never writes a seating order: the home screen would seat the table by one nobody chose', () => {
    for (const guests of [['jace'], ['jace', 'liliana'], ['jace', 'liliana', 'elspeth']]) {
      expect(Object.keys(handoffKeys(roomOf({ guests }), 'text'))).not.toContain('pod_order');
    }
  });

  it('writes strings only, whatever it was handed', () => {
    for (const value of Object.values(handoffKeys(roomOf({ commander: MEREN }), undefined))) expect(typeof value).toBe('string');
    expect(handoffKeys(undefined, null)).toEqual({
      last_player_deck_v2: '', last_player_deck_name_v2: 'Brew Night deck', pod_size: '2', player_seat_ai: '0', last_player_background_v2: ''
    });
  });

  it('calls the deck by its own name, else the brief\'s title, else its commander', () => {
    expect(deckNameOf(roomOf({ commander: MEREN, name: '  Dead Reckoning ', title: 'Pocket Change Zombies' }))).toBe('Dead Reckoning');
    expect(deckNameOf(roomOf({ commander: MEREN, title: 'Pocket Change Zombies' }))).toBe('Pocket Change Zombies');
    expect(deckNameOf(roomOf({ commander: card('Fell the Profane') }))).toBe('Fell the Profane');
    expect(deckNameOf(roomOf())).toBe('Brew Night deck');
  });
});

describe('deckBlurb — the line the Deck Box shows', () => {
  it('says what the brief was, who was there, about what it costs, how fresh it is and what was let through', () => {
    const room = roomOf({
      commander: MEREN, title: 'Pocket Change Zombies', guests: ['liliana', 'jace'],
      main: [[RAT_COLONY, 3], [NAZGUL, 2], SOL_RING, [SWAMP, 10, 'land']],
      exceptions: [{ cardId: SOL_RING.id, kinds: ['perCard'] }, { cardId: NAZGUL.id, kinds: ['perCard', 'rarity'] }]
    });
    // $2.62 + $16.32 + $44.40 + $1.47 = $64.81; six of seven ranked spells sit past #1,000.
    expect(deckBlurb(room)).toBe('Pocket Change Zombies · with Liliana and Jace · about $65 · 86% fresh · 2 exceptions');
  });

  it('reads the figures it is handed rather than working them out again', () => {
    const room = roomOf({ commander: MEREN, title: 'Shoestring Elves', guests: ['nissa'] });
    const stats = { price: { total: 38.4, unpriced: [] }, fresh: { share: 0.705, counted: 60 } };
    expect(deckBlurb(room, stats)).toBe('Shoestring Elves · with Nissa · about $38 · 71% fresh');
    expect(deckBlurb(room, { price: { total: 1234.5 }, fresh: { share: 1, counted: 3 } })).toBe('Shoestring Elves · with Nissa · about $1,235 · 100% fresh');
    expect(deckBlurb(room, { price: { total: 0.4 }, fresh: { share: 0, counted: 0 } })).toBe('Shoestring Elves · with Nissa · under $1');
  });

  it('leaves out what it has nothing to say about', () => {
    expect(deckBlurb(roomOf())).toBe('with Liliana');
    expect(deckBlurb(roomOf({ guests: [] }))).toBe('');
    expect(deckBlurb(roomOf({ guests: ['jace', 'liliana', 'elspeth'], main: [[SWAMP, 40, 'land']] }))).toBe('with Jace, Liliana and Elspeth');
    expect(deckBlurb(undefined)).toBe('');
  });

  it('names only the guests the roster knows — an unknown id would answer as somebody else', () => {
    expect(deckBlurb(roomOf({ guests: ['nobody-by-that-id', 'teferi'] }))).toBe('with Teferi');
  });

  it('counts an exception only while its card is still in the deck', () => {
    const room = roomOf({
      commander: MEREN, guests: [], main: [SOL_RING],
      exceptions: [{ cardId: SOL_RING.id, kinds: ['perCard'] }, { cardId: RAT_COLONY.id, kinds: ['perCard'] }]
    });
    expect(deckBlurb(room, { price: { total: 0 }, fresh: { counted: 0 } })).toBe('1 exception');
  });
});

describe('pullValue — what a pack came to', () => {
  it('adds up the prices on record, picks out the dearest card and counts the ones with none', () => {
    const pack = [SOL_RING, card('Sheoldred, the Apocalypse'), card('Mind Stone'), RAT_COLONY, card('Blood Crypt'), card('Haunted One')];
    const sheoldred = card('Sheoldred, the Apocalypse');
    // $1.47 + $101.38 + $5.44 + $5.22 (foil only).
    expect(pullValue(pack)).toEqual({ total: 113.51, best: { cardId: sheoldred.id, name: 'Sheoldred, the Apocalypse', usd: 101.38 }, unpriced: 2 });
    expect(pullValue(pack).best.usd).toBeGreaterThanOrEqual(BIG_PULL_USD);
  });

  it('calls a two-faced pull by its front name, and keeps the first of two equally dear', () => {
    expect(pullValue([card('Fell the Profane')]).best).toEqual({ cardId: card('Fell the Profane').id, name: 'Fell the Profane', usd: 5.42 });
    const twin = { ...SOL_RING, id: 'another-printing' };
    expect(pullValue([SOL_RING, twin]).best.cardId).toBe(SOL_RING.id);
  });

  it('comes to nothing for an empty pack, or one nobody could price', () => {
    expect(pullValue([])).toEqual({ total: 0, best: null, unpriced: 0 });
    expect(pullValue(undefined)).toEqual({ total: 0, best: null, unpriced: 0 });
    expect(pullValue([card('Mind Stone'), null, fromTheMatchCache('Sol Ring')])).toEqual({ total: 0, best: null, unpriced: 2 });
  });

  it('adds a whole pack up to the cent', () => {
    const pack = POOL.slice(0, 15);
    const cents = pack.reduce((sum, one) => sum + (priceOf(one) === null ? 0 : Math.round(priceOf(one) * 100)), 0);
    expect(pullValue(pack).total).toBe(cents / 100);
    expect(pullValue(pack).unpriced).toBe(pack.filter(one => priceOf(one) === null).length);
  });
});

// ─── Rule 0 (0.97.0) ────────────────────────────────────────────────────────
//
// A deck with a banned card in it is not legal and not broken: it is legal
// once a table agrees. The verdict has a third answer for that, the deck may
// be saved and played, and what it asks the table for can be handed to the
// table. With the switch off the same deck is simply not legal, as before.

const RULE0 = JSON.parse(readFileSync(new URL('./fixtures/hangout-rule0.json', import.meta.url), 'utf8')).cards.map(catalogueCard);
const outsider = (name) => frozen(RULE0.find(one => one.name === name));
const TASHA = outsider('Tasha, Unholy Archmage');
const LOTUS = outsider('Black Lotus');
const GRISELBRAND = outsider('Griselbrand');

/** The same room with the table playing Rule 0. */
const byLeave = (given) => {
  const room = roomOf(given);
  return frozen({ ...room, brief: { ...room.brief, rule0: true } });
};

const ALL_OK = { size: 'ok', singleton: 'ok', identity: 'ok', legality: 'ok' };

// Tasha leading ninety-nine black and colourless cards, a banned one among them.
const tashaDeck = () => ({ commander: TASHA, main: [LOTUS, SOL_RING, [SWAMP, 97]], name: 'Secret Santa' });

describe('deckLegality — Rule 0 is a third answer', () => {
  it('calls a Rule 0 deck legal apart from the cards it lists, the commander first and the list before the lead', () => {
    const verdict = deckLegality(byLeave(tashaDeck()));
    expect(verdict.legal).toBe(true);
    expect(verdict.lights).toEqual({ ...ALL_OK, legality: 'rule0' });
    expect(verdict.unverified).toBe(false);
    expect(verdict.rule0.map(one => [one.name, one.slot, one.code, one.short])).toEqual([
      ['Tasha, Unholy Archmage', 'commander', 'illegal', 'an Arena-only card, not legal in Commander'],
      ['Tasha, Unholy Archmage', 'commander', 'not-a-commander', 'not a card the rules let lead'],
      ['Black Lotus', 'main', 'illegal', 'banned in Commander']
    ]);
    expect(verdict.issues).toEqual([
      { code: 'rule0', light: 'legality', text: 'Rule 0: Tasha, Unholy Archmage is an Arena-only card — not legal in Commander.', cardIds: [TASHA.id] },
      {
        code: 'rule0', light: 'legality', cardIds: [TASHA.id],
        text: 'Rule 0: Tasha, Unholy Archmage cannot lead a deck by the rules — a commander is a legendary creature, or a card that says it can be one.'
      },
      { code: 'rule0', light: 'legality', text: 'Rule 0: Black Lotus is banned in Commander.', cardIds: [LOTUS.id] }
    ]);
  });

  it('calls the very same deck not legal with the switch off, in the words it always used', () => {
    const verdict = deckLegality(roomOf(tashaDeck()));
    expect(verdict.legal).toBe(false);
    expect(verdict.lights).toEqual({ ...ALL_OK, legality: 'bad' });
    expect(verdict.rule0).toEqual([]);
    expect(verdict.issues.map(issue => [issue.code, issue.text])).toEqual([
      ['commander', 'Tasha, Unholy Archmage cannot lead a deck.'],
      ['illegal', 'Tasha, Unholy Archmage is an Arena-only card — not legal in Commander.'],
      ['illegal', 'Black Lotus is banned in Commander.']
    ]);
  });

  it('says nothing new of a deck that used none of it: the switch alone changes no verdict', () => {
    expect(deckLegality(byLeave({ commander: MEREN, main: [[SWAMP, 99]] }))).toEqual({
      legal: true, lights: ALL_OK, issues: [], rule0: [], unverified: false
    });
  });

  it('waives the list and the lead, and nothing else: size, one copy and colours still turn a light bad', () => {
    const short = deckLegality(byLeave({ commander: TASHA, main: [LOTUS] }));
    expect(short.legal).toBe(false);
    expect(short.lights).toEqual({ ...ALL_OK, size: 'bad', legality: 'rule0' });
    const twice = deckLegality(byLeave({ commander: TASHA, main: [[LOTUS, 2], [SWAMP, 97]] }));
    expect(twice.lights.singleton).toBe('bad');
    // Meren is green; Tasha's deck is blue-black.
    const outside = deckLegality(byLeave({ commander: TASHA, main: [card('Llanowar Elves'), [SWAMP, 98]] }));
    expect(outside.lights.identity).toBe('bad');
    expect(outside.legal).toBe(false);
  });

  it('lets a real fault outrank Rule 0 on the light they share, and Rule 0 outrank "nobody knows"', () => {
    // A seat with no card record is a fault, Rule 0 or not.
    const base = byLeave({ commander: TASHA, main: [LOTUS, [SWAMP, 97]] });
    const holed = frozen({ ...base, deck: { ...base.deck, entries: [...base.deck.entries, { cardId: 'gone', qty: 1, role: 'other', by: 'player', why: '', beat: 0 }] } });
    expect(deckLegality(holed).lights.legality).toBe('bad');
    // A card of unknown legality beside a Rule 0 card: the light says Rule 0, and `unverified` still says so.
    const ring = fromTheMatchCache('Sol Ring');
    const mixed = deckLegality(byLeave({ commander: TASHA, main: [LOTUS, ring, [SWAMP, 97]] }));
    expect(mixed.lights.legality).toBe('rule0');
    expect(mixed.unverified).toBe(true);
    expect(mixed.legal).toBe(true);
    expect(mixed.issues.map(issue => issue.code)).toEqual(['rule0', 'rule0', 'rule0', 'unverified']);
  });

  it('lists a banned commander the rules WOULD let lead once, for the list alone', () => {
    const verdict = deckLegality(byLeave({ commander: GRISELBRAND, main: [[SWAMP, 99]] }));
    expect(verdict.rule0.map(one => [one.name, one.code])).toEqual([['Griselbrand', 'illegal']]);
    expect(verdict.legal).toBe(true);
  });
});

describe('deckText — a Rule 0 commander is named in the list itself', () => {
  it('tags a commander the rules would not have picked, and the importer reads the tag back', () => {
    const text = deckText(byLeave(tashaDeck()));
    expect(text.split('\n').slice(0, 3)).toEqual(['1 Tasha, Unholy Archmage *CMDR*', '1 Black Lotus', '1 Sol Ring']);
    expect(declaredCommanders(text)).toEqual(['Tasha, Unholy Archmage']);
    // The tag is not part of the name, and the hundred are still a hundred.
    expect(parseDecklistLine(text.split('\n')[0])).toEqual({ qty: 1, name: 'Tasha, Unholy Archmage', commander: true });
    expect(parseDecklist(text)).toHaveLength(100);
    expect(parseDecklist(text)[0]).toBe('Tasha, Unholy Archmage');
  });

  it('writes no tag for a commander the rules let lead — banned or not, Rule 0 or not', () => {
    expect(deckText(byLeave({ commander: GRISELBRAND, main: [SOL_RING] })).split('\n')[0]).toBe('1 Griselbrand');
    expect(deckText(byLeave({ commander: MEREN, main: [SOL_RING] }))).toBe(deckText(roomOf({ commander: MEREN, main: [SOL_RING] })));
    expect(deckText(hundred())).not.toContain('*');
    expect(declaredCommanders(deckText(hundred()))).toEqual([]);
  });

  it('is told by the card, not by the switch: the tag is there whenever the commander could not otherwise be found', () => {
    expect(deckText(roomOf(tashaDeck())).split('\n')[0]).toBe('1 Tasha, Unholy Archmage *CMDR*');
  });
});

describe('ruleZeroAsk — what the deck has to ask its table for', () => {
  it('is one line a card, with the plain reason, and says the rest is by the book when it is', () => {
    expect(ruleZeroAsk(byLeave(tashaDeck()))).toBe([
      'Rule 0 ask — Secret Santa',
      'Commander: Tasha, Unholy Archmage — an Arena-only card, not legal in Commander; not a card the rules let lead.',
      'Black Lotus — banned in Commander.',
      'Everything else is a legal 100-card Commander deck.'
    ].join('\n'));
  });

  it('does not vouch for a deck that is unfinished or unchecked', () => {
    const lines = ruleZeroAsk(byLeave({ commander: TASHA, main: [LOTUS] })).split('\n');
    expect(lines[0]).toBe('Rule 0 ask — Tasha, Unholy Archmage');
    expect(lines[lines.length - 1]).toBe('The rest of the deck is not finished or not checked yet.');
  });

  it('is nothing for a deck that asks for nothing, and for a deck whose table was never asked', () => {
    expect(ruleZeroAsk(byLeave({ commander: MEREN, main: [[SWAMP, 99]] }))).toBe('');
    expect(ruleZeroAsk(roomOf(tashaDeck()))).toBe('');
    expect(ruleZeroAsk(undefined)).toBe('');
  });
});

describe('deckBlurb — Rule 0 cards are counted on the Deck Box line', () => {
  it('counts the cards, not the reasons, and only while the table plays Rule 0', () => {
    expect(deckBlurb(byLeave(tashaDeck()))).toMatch(/ · 2 Rule 0 cards$/);
    expect(deckBlurb(byLeave({ commander: MEREN, main: [LOTUS, [SWAMP, 98]] }))).toMatch(/ · 1 Rule 0 card$/);
    expect(deckBlurb(byLeave({ commander: MEREN, main: [[SWAMP, 99]] }))).not.toMatch(/Rule 0/);
    expect(deckBlurb(roomOf(tashaDeck()))).not.toMatch(/Rule 0/);
  });
});

describe('exportText — the deck for a deck site or a shop (0.99.1)', () => {
  const pair = () => roomOf({
    commander: WILSON, background: AGENT,
    main: [[FOREST, 5], SOL_RING, card('Command Tower'), [RAT_COLONY, 3], card('Fell the Profane'), [card('Snow-Covered Swamp'), 1, 'land']]
  });

  it('lays a deck site\'s list out as Arena does: the command zone under Commander, the rest under Deck', () => {
    expect(exportText(pair())).toBe([
      'Commander',
      '1 Wilson, Refined Grizzly',
      '1 Agent of the Iron Throne',
      '',
      'Deck',
      '1 Fell the Profane',
      '3 Rat Colony',
      '1 Sol Ring',
      '1 Command Tower',
      '5 Forest',
      '1 Snow-Covered Swamp'
    ].join('\n'));
    expect(exportText(pair(), { format: 'moxfield' })).toBe(exportText(pair()));
  });

  it('names a Rule 0 commander by the header, not the tag, and this app reads the header back', () => {
    const text = exportText(byLeave(tashaDeck()));
    expect(text).not.toContain('*');
    expect(text.split('\n').slice(0, 4)).toEqual(['Commander', '1 Tasha, Unholy Archmage', '', 'Deck']);
    expect(declaredCommanders(text)).toEqual(['Tasha, Unholy Archmage']);
    expect(parseDecklist(text)).toHaveLength(100);
  });

  it('gives a shop nothing but a quantity and a name on every line, commanders first', () => {
    const text = exportText(byLeave(tashaDeck()), { format: 'shopping' });
    expect(text.split('\n').slice(0, 3)).toEqual(['1 Tasha, Unholy Archmage', '1 Black Lotus', '1 Sol Ring']);
    for (const line of exportText(hundred(), { format: 'shopping' }).split('\n')) {
      expect(line).toMatch(/^\d+ [^*[\]()]+$/);
      expect(line).not.toMatch(/^(Commander|Deck)$/);
    }
    expect(parseDecklist(exportText(hundred(), { format: 'shopping' }))).toHaveLength(100);
  });

  it('leaves out the plain basics when asked, and keeps the snow-covered ones a player has to buy', () => {
    const lines = exportText(pair(), { format: 'shopping', basics: false }).split('\n');
    expect(lines).not.toContain('5 Forest');
    expect(lines).toContain('1 Snow-Covered Swamp');
    expect(lines).toContain('1 Command Tower');
    expect(exportText(pair(), { basics: false })).not.toContain('Forest');
  });

  it('writes what there is of a deck with no commander, nothing for no deck, and refuses a format it does not know', () => {
    expect(exportText(roomOf({ main: [SOL_RING] }))).toBe('Deck\n1 Sol Ring');
    expect(exportText(roomOf({ commander: MEREN }))).toBe('Commander\n1 Meren of Clan Nel Toth');
    expect(exportText(roomOf())).toBe('');
    expect(exportText(undefined, { format: 'shopping' })).toBe('');
    expect(() => exportText(pair(), { format: 'mtgo' })).toThrow(/mtgo/);
  });

  it('names the file after the deck, safe for any disk', () => {
    expect(exportFileName(roomOf({ commander: MEREN, main: [SOL_RING], name: 'Lórien: Rats & Elves?' }))).toBe('Lorien-Rats-Elves.txt');
    expect(exportFileName(roomOf({ commander: MEREN }), 'shopping')).toBe('Meren-of-Clan-Nel-Toth-shopping-list.txt');
    expect(exportFileName(roomOf({ name: '???' }))).toBe('brew-night-deck.txt');
  });
});
