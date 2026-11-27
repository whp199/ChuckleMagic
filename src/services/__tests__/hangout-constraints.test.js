// 0.96.0 — Brew Night's rules and its one gate (services/hangoutConstraints.js).
//
// Everything that puts a card in a deck asks `admitCard` first: the player, a
// guest's offer, the scripted partner and the auto-filler. So what is pinned
// here is what all four of them are held to, on the real black-green pool:
//
//   - the format's own rules — legal in Commander, inside the commander's
//     colour identity, one copy (nine Nazgûl, any number of Rat Colony or of
//     a basic land), a hundred cards — refuse everyone, and "add anyway"
//     cannot let one through;
//   - the brief's rules are each run on a card that fits, a card that breaks
//     it and, where a fact can be missing, a card nobody could check — and
//     the sentence that says so is pinned word for word, because it is what
//     the player reads;
//   - a guest and the auto-filler are refused where the player is only asked,
//     and a rule that could not be checked stops them and not the player;
//   - a rule's Scryfall fragment, its chip and its judgement are one row read
//     three ways, so the same rule is asked for all three;
//   - a dealt brief is the same for a seed, never clashes with itself over
//     two thousand seeds, and never deals "only what we opened";
//   - Practice Mode's ears hear the dozen things people say at a deckbuilding
//     table and make nothing of the rest.
//
// A room here is a plain literal, frozen all the way down: a function that
// wrote to the room, to a card or to a rule would throw rather than pass.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  BRIEF_PARTS, COMMANDER_EXEMPT, CONSTRAINT_KINDS, CONSTRAINT_LIMITS, DECK_SIZE, DEFAULT_GOALS, PROBE_FLOOR,
  admitCard, chipFor, constraintClauses, dealBrief, deckCardsOf, deckMisfits, identityOf, judgeProbe,
  normalizeConstraint, normalizeConstraints, outsideFormat, outsideNotes, parseWish, probeQueries, ruleZeroCards, ruleZeroOn,
  spendOf, supportLevelOf, themeGoalOf
} from '../hangoutConstraints';
import { buildSearchQuery } from '../cardQuery';
import { catalogueCard, catalogueFromLegacy } from '../cardCatalogue';
import { extractCardProperties } from '../scryfall';
import { fixtureCard, fixtureRaw, fixtureWithin } from './hangout-fixture';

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

/** The same card as the match cache hands it back: no price, no rank, no legality, no set. */
const fromTheMatchCache = (name, without = []) => {
  const legacy = extractCardProperties(fixtureRaw().find(raw => raw.name === name));
  without.forEach(field => { delete legacy[field]; });
  return frozen(catalogueFromLegacy(legacy));
};

const FREE_FOR_ALL = frozen(EXTRA.find(c => c.name === 'Free-for-All'));
const ELVES_DOM = frozen(EXTRA.find(c => c.set === 'dom'));
const ELVES_FOIL_ONLY = frozen(EXTRA.find(c => c.set === 'pdom'));

const rule = (kind, params = {}, by = 'player') => ({ kind, params, by });

/** A room as the reducer would hold it. `main` items are a card or `[card, qty, role]`. */
const roomOf = ({ commander = null, background = null, main = [], rules = [], pool = [], exceptions = [], title = '' } = {}) => {
  const cards = {};
  const keep = (one) => {
    cards[one.id] = one;
    return one.id;
  };
  const entries = main.map(item => {
    const [one, qty = 1, role = 'other'] = Array.isArray(item) ? item : [item];
    return { cardId: keep(one), qty, role, by: 'player', why: '', beat: 0 };
  });
  return frozen({
    v: 1, id: 'room-1', seed: 7, createdAt: '2026-11-27T00:00:00.000Z', updatedAt: '2026-11-27T00:00:00.000Z', beat: 3, view: 'build',
    guests: ['liliana'],
    brief: { title, constraints: rules, exceptions, probe: { state: 'idle', commanders: null, cards: null } },
    cards, packs: [], pool: pool.map(keep), spread: null,
    deck: { name: '', commanderId: commander ? keep(commander) : null, backgroundId: background ? keep(background) : null, entries },
    maybe: [], offers: [], transcript: [], wishes: [],
    steer: { likes: [], dislikes: [], rankFloor: 0 },
    ai: { calls: 0, cap: 60, scripted: false, fails: {}, demoted: [] },
    refusal: null, undo: [], saved: null
  });
};

const MEREN = card('Meren of Clan Nel Toth');
const KOZILEK = card('Kozilek, the Great Distortion');
const WILSON = card('Wilson, Refined Grizzly');
const AGENT = card('Agent of the Iron Throne');
const JARAD = card('Jarad, Golgari Lich Lord');
const SOL_RING = card('Sol Ring');
const RAT_COLONY = card('Rat Colony');
const NAZGUL = card('Nazgûl');
const SWAMP = card('Swamp');

const REFUSED = { ok: false, overridable: false, breaks: [], pending: [] };
const ADMITTED = { ok: true, exception: [], pending: [] };

describe('the kinds of rule a brief can hold', () => {
  it('names fourteen kinds in three families, and only a tribe and a theme are not hard', () => {
    expect(Object.keys(CONSTRAINT_KINDS)).toEqual([
      'budget', 'perCard', 'colors', 'banned', 'sets',
      'rarity', 'opened', 'deepCuts', 'engineOnly', 'mvCap', 'parity', 'initial',
      'tribe', 'theme'
    ]);
    const families = Object.fromEntries(Object.entries(CONSTRAINT_KINDS).map(([kind, row]) => [kind, row.family]));
    expect(families).toEqual({
      budget: 'boundary', perCard: 'boundary', colors: 'boundary', banned: 'boundary', sets: 'boundary',
      rarity: 'twist', opened: 'twist', deepCuts: 'twist', engineOnly: 'twist', mvCap: 'twist', parity: 'twist', initial: 'twist',
      tribe: 'theme', theme: 'theme'
    });
    expect(Object.keys(CONSTRAINT_KINDS).filter(kind => !CONSTRAINT_KINDS[kind].hard)).toEqual(['tribe', 'theme']);
    for (const row of Object.values(CONSTRAINT_KINDS)) {
      expect(row.label).toMatch(/\S/);
      expect(Object.isFrozen(row)).toBe(true);
    }
  });

  it.each([
    ['budget', { total: 50 }, '$50 deck'],
    ['budget', { total: 1250 }, '$1,250 deck'],
    ['perCard', { max: 1 }, '$1 a card'],
    ['perCard', { max: 0.5 }, '$0.50 a card'],
    ['colors', { identity: ['B'] }, 'Mono-black'],
    ['colors', { identity: ['G', 'B'] }, 'Black-green'],
    ['colors', { identity: [] }, 'Colourless'],
    ['colors', { identity: ['W', 'U', 'B', 'R', 'G'] }, 'Five-colour'],
    ['banned', { names: ['Sol Ring'] }, 'No Sol Ring'],
    ['banned', { names: ['Sol Ring', 'Mana Crypt'] }, 'No Sol Ring or Mana Crypt'],
    ['banned', { names: ['Sol Ring', 'Mana Crypt', 'Arcane Signet'] }, '3 cards banned'],
    ['sets', { codes: ['blb', 'dsk'] }, 'Only BLB and DSK'],
    ['sets', { codes: ['blb', 'dsk', 'fdn', 'dom'] }, 'Only 4 sets'],
    ['rarity', { max: 'common' }, 'Commons only'],
    ['rarity', { max: 'uncommon' }, 'Commons and uncommons'],
    ['rarity', { max: 'rare' }, 'No mythics'],
    ['opened', {}, 'Only what we opened'],
    ['deepCuts', { minRank: 1000 }, 'No top 1,000'],
    ['engineOnly', {}, 'Engine-run only'],
    ['mvCap', { max: 4 }, 'Mana value 4 or less'],
    ['parity', { odd: true }, 'Odd mana values only'],
    ['parity', { odd: false }, 'Even mana values only'],
    ['initial', { letter: 'b' }, 'Names start with B'],
    ['tribe', { type: 'Zombies', goal: 25 }, 'Zombie tribal — 25 or more'],
    ['tribe', { type: 'elves' }, 'Elf tribal — 25 or more'],
    ['theme', { key: 'graveyard', goal: 18 }, 'Graveyard — 18 or more'],
    ['theme', { key: 'Group hug' }, 'Group hug — 20 or more']
  ])('says a %s rule %j the way a chip does: "%s"', (kind, params, label) => {
    expect(CONSTRAINT_KINDS[kind].describe(params)).toBe(label);
  });

  it('falls back to the name of the kind for a rule it cannot read', () => {
    expect(CONSTRAINT_KINDS.budget.describe({ total: 'lots' })).toBe('Deck budget');
    expect(CONSTRAINT_KINDS.tribe.describe()).toBe('Tribe');
    expect(CONSTRAINT_KINDS.theme.describe({ key: 'nonsense' })).toBe('Theme');
  });

  it('does not hold a commander to rarity, mana value, parity or initial letter', () => {
    expect(COMMANDER_EXEMPT).toEqual(['rarity', 'mvCap', 'parity', 'initial']);
    expect(Object.isFrozen(COMMANDER_EXEMPT)).toBe(true);
  });
});

describe('normalizeConstraint — one rule made safe to keep', () => {
  it.each([
    // Numbers as a model or a person writes them, clamped into range.
    [rule('budget', { total: 50 }), { total: 50 }],
    [rule('budget', { total: '$1,000' }), { total: 1000 }],
    [rule('budget', { total: 49.999 }), { total: 50 }],
    [rule('budget', { total: 0.2 }), { total: 1 }],
    [rule('budget', { total: 5e9 }), { total: 100000 }],
    [rule('perCard', { max: '2.50' }), { max: 2.5 }],
    [rule('perCard', { max: 0.001 }), { max: 0.01 }],
    [rule('deepCuts', { minRank: 1000 }), { minRank: 1000 }],
    [rule('deepCuts', { minRank: 3 }), { minRank: 100 }],
    [rule('deepCuts', { minRank: 999999 }), { minRank: 20000 }],
    [rule('mvCap', { max: 3.4 }), { max: 3 }],
    [rule('mvCap', { max: 0 }), { max: 1 }],
    [rule('mvCap', { max: 40 }), { max: 12 }],
    // An identity from letters or from words, always in WUBRG order.
    [rule('colors', { identity: ['G', 'B'] }), { identity: ['B', 'G'] }],
    [rule('colors', { identity: 'gb' }), { identity: ['B', 'G'] }],
    [rule('colors', { identity: 'green, black' }), { identity: ['B', 'G'] }],
    [rule('colors', { identity: ['black', 'B', 'c'] }), { identity: ['B'] }],
    [rule('colors', { identity: [] }), { identity: [] }],
    [rule('colors', { identity: 'colourless' }), { identity: [] }],
    // Lists: trimmed, said once, and nothing that could close a quotation.
    [rule('banned', { names: ['  Sol   Ring ', 'sol ring', 'Kongming, "Sleeping Dragon"', 7, ''] }), { names: ['Sol Ring', 'Kongming, Sleeping Dragon'] }],
    [rule('banned', { names: 'Rhystic Study' }), { names: ['Rhystic Study'] }],
    [rule('sets', { codes: ['BLB', 'dsk', 'blb', 'not a code', 'x'] }), { codes: ['blb', 'dsk'] }],
    [rule('sets', { codes: 'dom, fdn' }), { codes: ['dom', 'fdn'] }],
    [rule('rarity', { max: 'Uncommons' }), { max: 'uncommon' }],
    [rule('parity', { odd: 'even' }), { odd: false }],
    [rule('parity', { odd: true }), { odd: true }],
    [rule('initial', { letter: '"é"' }), { letter: 'E' }],
    [rule('opened', { anything: 1 }), {}],
    [rule('engineOnly'), {}],
    // A goal is five to sixty, and the usual number when none is given.
    [rule('tribe', { type: 'Goblins' }), { type: 'goblin', goal: DEFAULT_GOALS.tribe }],
    [rule('tribe', { type: 'Elves', goal: 200 }), { type: 'elf', goal: 60 }],
    [rule('theme', { key: 'Aristocrats', goal: 1 }), { key: 'sacrifice', goal: 5 }],
    [rule('theme', { key: '+1/+1 counters' }), { key: 'counters', goal: DEFAULT_GOALS.theme }]
  ])('reads %j', (raw, params) => {
    expect(normalizeConstraint(frozen(raw))).toEqual({ kind: raw.kind, params, by: 'player' });
  });

  it.each([
    [null], [undefined], ['budget'], [[]], [{}],
    [rule('nonsense', { total: 5 })],
    [rule('budget', {})],
    [rule('budget', { total: 0 })],
    [rule('budget', { total: -20 })],
    [rule('budget', { total: 'fifty' })],
    [rule('perCard', { max: NaN })],
    [rule('colors', {})],
    [rule('colors', { identity: '' })],
    [rule('colors', { identity: ['B', 'purple'] })],
    [rule('banned', { names: [] })],
    [rule('banned', { names: ['x'.repeat(81)] })],
    [rule('sets', { codes: ['!!'] })],
    [rule('rarity', { max: 'mythic' })],
    [rule('deepCuts', {})],
    [rule('mvCap', { max: -1 })],
    [rule('parity', { odd: 'sometimes' })],
    [rule('initial', { letter: 'bee' })],
    [rule('initial', { letter: '7' })],
    [rule('tribe', { type: 'creatures' })],
    [rule('theme', { key: 'vibes' })]
  ])('makes nothing of %j', (raw) => {
    expect(normalizeConstraint(raw)).toBeNull();
  });

  it('reads a kind however a model spells it, and a near-miss of a field name', () => {
    expect(normalizeConstraint({ kind: 'per_card', params: { max: 2 } })).toEqual(rule('perCard', { max: 2 }));
    expect(normalizeConstraint({ kind: 'DeepCuts', params: { rank: 2000 } })).toEqual(rule('deepCuts', { minRank: 2000 }));
    expect(normalizeConstraint({ kind: 'engine-only' })).toEqual(rule('engineOnly', {}));
    expect(normalizeConstraint({ kind: 'colors', params: { colours: 'u' } })).toEqual(rule('colors', { identity: ['U'] }));
  });

  it('keeps who set the rule, and takes the player when nobody is named', () => {
    expect(normalizeConstraint(rule('opened', {}, 'brief')).by).toBe('brief');
    expect(normalizeConstraint(rule('opened', {}, 'liliana')).by).toBe('liliana');
    expect(normalizeConstraint({ kind: 'opened', by: 42 }).by).toBe('player');
    expect(normalizeConstraint({ kind: 'opened', by: '   ' }).by).toBe('player');
  });

  it('keeps one rule of a kind — the last said — in the room\'s own order, whatever order they came in', () => {
    const rules = normalizeConstraints(frozen([
      rule('theme', { key: 'tokens' }),
      rule('perCard', { max: 5 }),
      'junk', null, rule('budget', { total: 'no' }),
      rule('initial', { letter: 's' }),
      rule('perCard', { max: 1 }, 'jace'),
      rule('budget', { total: 50 })
    ]));
    expect(rules).toEqual([
      rule('budget', { total: 50 }),
      rule('perCard', { max: 1 }, 'jace'),
      rule('initial', { letter: 'S' }),
      rule('theme', { key: 'tokens', goal: 20 })
    ]);
    expect(normalizeConstraints(undefined)).toEqual([]);
    expect(normalizeConstraints('budget')).toEqual([]);
  });

  it('says how far each number may go', () => {
    expect(CONSTRAINT_LIMITS).toMatchObject({ budget: [1, 100000], perCard: [0.01, 10000], minRank: [100, 20000], mvCap: [1, 12], goal: [5, 60] });
    expect(DECK_SIZE).toBe(100);
  });
});

describe('identityOf and spendOf — what the gate reads off the deck', () => {
  it('has no identity before a commander is crowned', () => {
    expect(identityOf(roomOf())).toBeNull();
    expect(identityOf(roomOf({ main: [SOL_RING, RAT_COLONY] }))).toBeNull();
    expect(identityOf(undefined)).toBeNull();
    expect(identityOf({})).toBeNull();
  });

  it('takes the commander\'s colours, joins a Background\'s, and writes them in WUBRG order', () => {
    expect(identityOf(roomOf({ commander: MEREN }))).toEqual(['B', 'G']);
    expect(identityOf(roomOf({ commander: WILSON }))).toEqual(['G']);
    expect(identityOf(roomOf({ commander: WILSON, background: AGENT }))).toEqual(['B', 'G']);
  });

  it('answers the empty identity for a colourless commander, which is not the same as none', () => {
    expect(identityOf(roomOf({ commander: KOZILEK }))).toEqual([]);
  });

  it('sums the deck with its commander, by quantity, and hands basic lands out for nothing', () => {
    const room = roomOf({ commander: MEREN, main: [[RAT_COLONY, 3], [SWAMP, 10], [card('Wastes'), 2], [card('Snow-Covered Swamp'), 4]] });
    // $2.62 + 3 × $5.44. Wastes is priced at $0.76 and Snow-Covered Swamp at $0.50; neither is charged.
    expect(spendOf(room)).toEqual({ total: 18.94, unpriced: [] });
  });

  it('names a card with no price once, leaves it out of the total, and reads a foil-only price', () => {
    const room = roomOf({ commander: MEREN, main: [card('Mind Stone'), [card('Blood Crypt'), 2], card('Haunted One'), ELVES_FOIL_ONLY] });
    expect(spendOf(room)).toEqual({ total: 18.26, unpriced: ['Mind Stone', 'Blood Crypt'] });
  });

  it('names an unpriced card once however many entries hold it', () => {
    const room = roomOf({ commander: MEREN, main: [card('Mind Stone'), card('Mind Stone'), [card('Mind Stone'), 3]] });
    expect(spendOf(room)).toEqual({ total: 2.62, unpriced: ['Mind Stone'] });
  });

  it('comes to nothing for a room with no deck in it', () => {
    expect(spendOf(roomOf())).toEqual({ total: 0, unpriced: [] });
    expect(spendOf(null)).toEqual({ total: 0, unpriced: [] });
  });

  it('lists every card of the deck with its seat, and a card the room has no record of as null', () => {
    const room = roomOf({ commander: WILSON, background: AGENT, main: [[RAT_COLONY, 4]] });
    expect(deckCardsOf(room).map(seat => [seat.slot, seat.card.name, seat.qty])).toEqual([
      ['commander', 'Wilson, Refined Grizzly', 1], ['background', 'Agent of the Iron Throne', 1], ['main', 'Rat Colony', 4]
    ]);
    const torn = { deck: { commanderId: 'gone', entries: [{ cardId: 'constructor', qty: 2 }, { cardId: '' }, null] }, cards: {} };
    expect(deckCardsOf(torn)).toEqual([
      { slot: 'commander', cardId: 'gone', card: null, qty: 1, entry: null },
      { slot: 'main', cardId: 'constructor', card: null, qty: 2, entry: torn.deck.entries[0] }
    ]);
  });

  it('reads an entry with no quantity as one card, and a quantity of none as no card', () => {
    const entries = [{ cardId: 'a' }, { cardId: 'b', qty: 'two' }, { cardId: 'c', qty: 2.9 }, { cardId: 'd', qty: 0 }, { cardId: 'e', qty: -3 }];
    expect(deckCardsOf({ deck: { entries } }).map(seat => [seat.cardId, seat.qty])).toEqual([['a', 1], ['b', 1], ['c', 2]]);
  });
});

describe('admitCard — the format\'s own rules bind everyone', () => {
  const everyone = [
    ['the player', {}],
    ['the player saying "add anyway"', { override: true }],
    ['a guest', { source: 'guest' }],
    ['the auto-filler', { source: 'auto' }]
  ];

  it.each(everyone)('refuses a banned card for %s', (_who, options) => {
    expect(admitCard(card('Mana Crypt'), roomOf({ commander: MEREN }), options))
      .toEqual({ ...REFUSED, code: 'illegal', reason: 'Mana Crypt is banned in Commander.', waivable: true });
  });

  it.each(everyone)('refuses a card that is not legal in the format for %s', (_who, options) => {
    expect(admitCard(FREE_FOR_ALL, roomOf(), options))
      .toEqual({ ...REFUSED, code: 'illegal', reason: 'Free-for-All is not legal in Commander.', waivable: true });
  });

  it('does not refuse a card whose legality nobody knows', () => {
    const cached = fromTheMatchCache('Sol Ring');
    expect(cached.legalCommander).toBeNull();
    expect(admitCard(cached, roomOf({ commander: MEREN }), { source: 'guest' })).toEqual(ADMITTED);
  });

  it.each(everyone)('refuses a card outside the commander\'s colour identity for %s', (_who, options) => {
    expect(admitCard(card('Counterspell'), roomOf({ commander: MEREN }), options)).toEqual({
      ...REFUSED, code: 'identity', reason: 'Counterspell is blue — outside Meren of Clan Nel Toth\'s black-green identity.'
    });
  });

  it('holds a card to every colour of its identity, not only the ones it is cast with', () => {
    expect(admitCard(card('Blood Crypt'), roomOf({ commander: MEREN })).reason)
      .toBe('Blood Crypt is black-red — outside Meren of Clan Nel Toth\'s black-green identity.');
    expect(admitCard(card('Overgrown Tomb'), roomOf({ commander: MEREN })).ok).toBe(true);
  });

  it('lets a colourless commander lead colourless cards and nothing else', () => {
    const room = roomOf({ commander: KOZILEK });
    expect(admitCard(SOL_RING, room)).toEqual(ADMITTED);
    expect(admitCard(card('Wastes'), room)).toEqual(ADMITTED);
    expect(admitCard(RAT_COLONY, room)).toEqual({
      ...REFUSED, code: 'identity', reason: 'Rat Colony is black — outside Kozilek, the Great Distortion\'s colourless identity.'
    });
    expect(admitCard(SWAMP, room).code).toBe('identity');
  });

  it('widens the identity by a Background, and names both in the refusal', () => {
    expect(admitCard(RAT_COLONY, roomOf({ commander: WILSON }))).toEqual({
      ...REFUSED, code: 'identity', reason: 'Rat Colony is black — outside Wilson, Refined Grizzly\'s green identity.'
    });
    const paired = roomOf({ commander: WILSON, background: AGENT });
    expect(admitCard(RAT_COLONY, paired)).toEqual(ADMITTED);
    expect(admitCard(card('Counterspell'), paired).reason)
      .toBe('Counterspell is blue — outside Wilson, Refined Grizzly and Agent of the Iron Throne\'s black-green identity.');
  });

  it('has no identity to refuse by before a commander is crowned', () => {
    for (const name of ['Counterspell', 'Blood Crypt', 'Rat Colony', 'Sol Ring']) {
      expect(admitCard(card(name), roomOf(), { source: 'guest' })).toEqual(ADMITTED);
    }
  });

  it('allows one copy of a card, whichever printing the second one is', () => {
    const room = roomOf({ commander: MEREN, main: [SOL_RING, card('Llanowar Elves')] });
    expect(admitCard(SOL_RING, room, { override: true })).toEqual({
      ...REFUSED, code: 'singleton', reason: 'Sol Ring is already in the deck — Commander allows one copy of a card.'
    });
    expect(ELVES_DOM.id).not.toBe(card('Llanowar Elves').id);
    expect(admitCard(ELVES_DOM, room).code).toBe('singleton');
    expect(admitCard(card('Arcane Signet'), room)).toEqual(ADMITTED);
  });

  it('counts the commander and the Background as the copies they are', () => {
    const room = roomOf({ commander: WILSON, background: AGENT });
    expect(admitCard(WILSON, room)).toEqual({ ...REFUSED, code: 'singleton', reason: 'Wilson, Refined Grizzly is already leading the deck.' });
    expect(admitCard(AGENT, room)).toEqual({ ...REFUSED, code: 'singleton', reason: 'Agent of the Iron Throne is already the deck\'s Background.' });
    expect(admitCard(WILSON, room, { as: 'commander' }).reason).toBe('Wilson, Refined Grizzly is already leading the deck.');
    expect(admitCard(AGENT, room, { as: 'background' }).reason).toBe('Agent of the Iron Throne is already the deck\'s Background.');
  });

  it('lets a deck run nine Nazgûl and not a tenth', () => {
    const upTo = (n) => roomOf({ commander: MEREN, main: [[NAZGUL, n]] });
    expect(admitCard(NAZGUL, upTo(1))).toEqual(ADMITTED);
    expect(admitCard(NAZGUL, upTo(8), { source: 'guest' })).toEqual(ADMITTED);
    expect(admitCard(NAZGUL, upTo(9))).toEqual({
      ...REFUSED, code: 'singleton', reason: 'The deck already has 9 copies of Nazgûl — the most that card allows.'
    });
  });

  it('lets a deck run any number of Rat Colony, and of a basic land', () => {
    expect(admitCard(RAT_COLONY, roomOf({ commander: MEREN, main: [[RAT_COLONY, 60]] }))).toEqual(ADMITTED);
    expect(admitCard(SWAMP, roomOf({ commander: MEREN, main: [[SWAMP, 60]] }))).toEqual(ADMITTED);
    expect(admitCard(card('Snow-Covered Swamp'), roomOf({ commander: MEREN, main: [[card('Snow-Covered Swamp'), 30]] }))).toEqual(ADMITTED);
    expect(admitCard(card('Wastes'), roomOf({ commander: KOZILEK, main: [[card('Wastes'), 30]] }))).toEqual(ADMITTED);
  });

  it('stops at a hundred cards, the commander among them', () => {
    expect(admitCard(SOL_RING, roomOf({ commander: MEREN, main: [[SWAMP, 98]] }))).toEqual(ADMITTED);
    expect(admitCard(SOL_RING, roomOf({ commander: MEREN, main: [[SWAMP, 99]] }), { override: true })).toEqual({
      ...REFUSED, code: 'full', reason: 'The deck is already at 100 cards — something has to come out before Sol Ring goes in.'
    });
    expect(admitCard(SOL_RING, roomOf({ commander: WILSON, background: AGENT, main: [[SWAMP, 98]] })).code).toBe('full');
  });

  it('counts a crown as the swap it is: the old commander leaves, a card from the ninety-nine only moves', () => {
    expect(admitCard(JARAD, roomOf({ commander: MEREN, main: [[SWAMP, 99]] }), { as: 'commander' })).toEqual(ADMITTED);
    expect(admitCard(JARAD, roomOf({ main: [JARAD, [SWAMP, 99]] }), { as: 'commander' })).toEqual(ADMITTED);
    expect(admitCard(JARAD, roomOf({ main: [[SWAMP, 99]] }), { as: 'commander' })).toEqual(ADMITTED);
    expect(admitCard(JARAD, roomOf({ main: [[SWAMP, 100]] }), { as: 'commander' }).code).toBe('full');
  });

  it('crowns only a card that can lead a deck', () => {
    expect(admitCard(MEREN, roomOf(), { as: 'commander' })).toEqual(ADMITTED);
    expect(admitCard(KOZILEK, roomOf(), { as: 'commander', source: 'guest' })).toEqual(ADMITTED);
    // `waivable`: a refusal Rule 0 would lift says so (see the Rule 0 tests at the foot of the file).
    expect(admitCard(SOL_RING, roomOf(), { as: 'commander', override: true })).toEqual({
      ...REFUSED, code: 'not-a-commander', waivable: true,
      reason: 'Sol Ring cannot lead a deck — a commander is a legendary creature, or a card that says it can be one.'
    });
    expect(admitCard(AGENT, roomOf(), { as: 'commander' })).toEqual({
      ...REFUSED, code: 'not-a-commander', waivable: true,
      reason: 'Agent of the Iron Throne is a Background — it stands beside a commander, it does not lead.'
    });
    // A land is not: nothing casts one from the command zone, whatever a table agrees.
    expect(admitCard(SWAMP, roomOf(), { as: 'commander' })).toEqual({
      ...REFUSED, code: 'not-a-commander',
      reason: 'Swamp cannot lead a deck — a commander is a legendary creature, or a card that says it can be one.'
    });
    // A flip card whose OTHER side is legendary is not a legendary creature in the deck.
    expect(admitCard(card('Hired Muscle'), roomOf(), { as: 'commander' }).code).toBe('not-a-commander');
    // Banned comes first: it is true whatever the card was going to be.
    expect(admitCard(card('Mana Crypt'), roomOf(), { as: 'commander' }).code).toBe('illegal');
  });

  it('does not hold a new commander to the old one\'s colours — it brings its own', () => {
    expect(admitCard(MEREN, roomOf({ commander: WILSON }), { as: 'commander' })).toEqual(ADMITTED);
    expect(admitCard(MEREN, roomOf({ commander: WILSON })).code).toBe('identity');
  });

  it('seats a Background only beside a commander that chooses one', () => {
    expect(admitCard(AGENT, roomOf({ commander: WILSON }), { as: 'background' })).toEqual(ADMITTED);
    expect(admitCard(card('Master Chef'), roomOf({ commander: WILSON, background: AGENT }), { as: 'background' })).toEqual(ADMITTED);
    expect(admitCard(AGENT, roomOf({ commander: MEREN }), { as: 'background' })).toEqual({
      ...REFUSED, code: 'not-a-background',
      reason: 'Meren of Clan Nel Toth does not choose a Background, so Agent of the Iron Throne cannot join it.'
    });
    expect(admitCard(AGENT, roomOf(), { as: 'background' }).reason)
      .toBe('Agent of the Iron Throne needs a commander to stand beside, and none is crowned yet.');
    expect(admitCard(SOL_RING, roomOf({ commander: WILSON }), { as: 'background' })).toEqual({
      ...REFUSED, code: 'not-a-background', reason: 'Sol Ring is not a Background.'
    });
  });

  it('refuses what is not a card at all, without throwing', () => {
    for (const nothing of [null, undefined, 'Sol Ring', {}, { name: 'Sol Ring' }, { id: '' }]) {
      expect(admitCard(nothing, roomOf())).toEqual({ ...REFUSED, code: 'no-card', reason: 'That is not a card the room knows.' });
    }
  });

  it('reads a room with fields missing as a room with those fields empty', () => {
    for (const room of [undefined, null, {}, { deck: {} }, { brief: { constraints: 'none' }, deck: { entries: 'none' }, cards: [] }]) {
      expect(admitCard(SOL_RING, room, { source: 'guest' })).toEqual(ADMITTED);
    }
  });
});

describe('admitCard — every rule of the brief, on a card that fits, a card that breaks it and a card nobody could check', () => {
  const full = () => ({ level: 'full' });
  const CASES = [
    {
      rule: rule('budget', { total: 50 }), room: { commander: MEREN },
      fits: WILSON,
      breaks: [card('Sheoldred, the Apocalypse'), 'Sheoldred, the Apocalypse is $101.38 — that takes the deck to $104.00, over the $50 budget.'],
      unchecked: [card('Mind Stone'), 'Mind Stone has no price on record, so the $50 budget cannot be checked.']
    },
    {
      rule: rule('perCard', { max: 1 }),
      fits: WILSON,
      breaks: [card('Rhystic Study'), 'Rhystic Study is $69.93 — over the $1-a-card rule.'],
      unchecked: [fromTheMatchCache('Sol Ring'), 'Sol Ring has no price on record, so the $1-a-card rule cannot be checked.']
    },
    {
      rule: rule('colors', { identity: ['B', 'G'] }),
      fits: RAT_COLONY,
      breaks: [card('Counterspell'), 'Counterspell is blue — the brief keeps to black-green.']
    },
    {
      rule: rule('banned', { names: ['Sol Ring', 'Lorien Revealed', 'fell mire'] }),
      fits: card('Arcane Signet'),
      breaks: [SOL_RING, 'Sol Ring is on the brief\'s banned list.']
    },
    {
      rule: rule('sets', { codes: ['dom', 'ltr'] }),
      fits: RAT_COLONY,
      breaks: [SOL_RING, 'This Sol Ring is the MSC printing — outside the sets the brief allows.'],
      unchecked: [fromTheMatchCache('Sol Ring'), 'Sol Ring has no set on record, so the sets rule cannot be checked.']
    },
    {
      rule: rule('rarity', { max: 'uncommon' }),
      fits: SOL_RING,
      breaks: [card('Sheoldred, the Apocalypse'), 'Sheoldred, the Apocalypse is a mythic rare — over the commons-and-uncommons rule.'],
      unchecked: [fromTheMatchCache('Sol Ring', ['rarity']), 'Sol Ring has no rarity on record, so the commons-and-uncommons rule cannot be checked.']
    },
    {
      rule: rule('opened'), room: { pool: [RAT_COLONY, card('Llanowar Elves')] },
      fits: RAT_COLONY,
      breaks: [SOL_RING, 'Sol Ring is not among the cards we opened.']
    },
    {
      rule: rule('deepCuts', { minRank: 1000 }),
      fits: card('Hired Muscle'),
      breaks: [SOL_RING, 'Sol Ring is the #1 most-played card — inside the top 1,000 the brief rules out.'],
      unchecked: [fromTheMatchCache('Sol Ring'), 'Sol Ring has no play rank on record, so the no-top-1,000 rule cannot be checked.']
    },
    {
      rule: rule('engineOnly'),
      options: { supportOf: (one) => ({ level: { 'Sol Ring': 'none', 'Arcane Signet': 'unknown' }[one.name] || 'full' }) },
      fits: RAT_COLONY,
      breaks: [SOL_RING, 'Sol Ring needs the AI judge — the brief is engine-run cards only.'],
      unchecked: [card('Arcane Signet'), 'Arcane Signet has not been measured against the engine, so the engine-run rule cannot be checked.']
    },
    {
      rule: rule('mvCap', { max: 3 }),
      fits: NAZGUL,
      breaks: [card('Ghalta, Primal Hunger'), 'Ghalta, Primal Hunger has mana value 12 — the brief stops at 3.']
    },
    {
      rule: rule('parity', { odd: true }),
      fits: NAZGUL,
      breaks: [RAT_COLONY, 'Rat Colony has mana value 2 — the brief wants odd numbers only.']
    },
    {
      rule: rule('parity', { odd: false }),
      fits: RAT_COLONY,
      breaks: [NAZGUL, 'Nazgûl has mana value 3 — the brief wants even numbers only.']
    },
    {
      rule: rule('initial', { letter: 'S' }),
      fits: SOL_RING,
      breaks: [RAT_COLONY, 'Rat Colony does not start with S.']
    }
  ];

  it('has a case for every hard kind', () => {
    const hard = Object.keys(CONSTRAINT_KINDS).filter(kind => CONSTRAINT_KINDS[kind].hard);
    expect([...new Set(CASES.map(one => one.rule.kind))].sort()).toEqual([...hard].sort());
  });

  describe.each(CASES)('$rule.kind $rule.params', ({ rule: one, room = {}, options = {}, fits, breaks }) => {
    const here = roomOf({ ...room, rules: [one] });

    it(`admits ${fits.frontName} for everyone`, () => {
      expect(admitCard(fits, here, options)).toEqual(ADMITTED);
      expect(admitCard(fits, here, { ...options, source: 'guest' })).toEqual(ADMITTED);
      expect(admitCard(fits, here, { ...options, source: 'auto' })).toEqual(ADMITTED);
    });

    it(`asks the player about ${breaks[0].frontName}, and refuses it to a guest and to the auto-filler`, () => {
      const [broke, reason] = breaks;
      const said = { code: one.kind, reason, breaks: [{ kind: one.kind, text: reason }], pending: [] };
      expect(admitCard(broke, here, options)).toEqual({ ok: false, overridable: true, ...said });
      expect(admitCard(broke, here, { ...options, source: 'guest' })).toEqual({ ok: false, overridable: false, ...said });
      expect(admitCard(broke, here, { ...options, source: 'auto' })).toEqual({ ok: false, overridable: false, ...said });
      expect(admitCard(broke, here, { ...options, source: 'guest', override: true }).ok).toBe(false);
    });

    it(`lets the player add ${breaks[0].frontName} anyway, as a counted exception`, () => {
      expect(admitCard(breaks[0], here, { ...options, override: true })).toEqual({ ok: true, exception: [one.kind], pending: [] });
    });
  });

  // The kinds whose fact can be missing from a record: a price, a set, a
  // rarity, a rank, an engine level.
  it.each(CASES.filter(one => one.unchecked))(
    '$rule.kind: does not stop the player over a card nobody could check, and does stop everyone else',
    ({ rule: one, room = {}, options = {}, unchecked: [unknown, reason] }) => {
      const here = roomOf({ ...room, rules: [one] });
      expect(admitCard(unknown, here, options)).toEqual({ ok: true, exception: [], pending: [one.kind] });
      expect(admitCard(unknown, here, { ...options, override: true })).toEqual({ ok: true, exception: [], pending: [one.kind] });
      const said = { ok: false, code: 'unverified', reason, overridable: false, breaks: [], pending: [one.kind] };
      expect(admitCard(unknown, here, { ...options, source: 'guest' })).toEqual(said);
      expect(admitCard(unknown, here, { ...options, source: 'auto' })).toEqual(said);
    }
  );

  it('knows which kinds can go unchecked', () => {
    expect(CASES.filter(one => one.unchecked).map(one => one.rule.kind)).toEqual(['budget', 'perCard', 'sets', 'rarity', 'deepCuts', 'engineOnly']);
  });

  it('holds anyone who is not exactly the player to the rules, whatever they call themselves', () => {
    const here = roomOf({ rules: [rule('perCard', { max: 1 })] });
    for (const source of ['liliana', 'Player', '', null, 0]) {
      expect(admitCard(card('Rhystic Study'), here, { source, override: true })).toMatchObject({ ok: false, code: 'perCard', overridable: false });
    }
  });

  it('lists every rule a card breaks in the room\'s order, and what it could not check beside them', () => {
    const here = roomOf({
      rules: [rule('initial', { letter: 'X' }), rule('engineOnly'), rule('deepCuts', { minRank: 500 }), rule('perCard', { max: 1 }), rule('banned', { names: ['Sol Ring'] })]
    });
    const verdict = admitCard(SOL_RING, here);
    expect(verdict.breaks.map(one => one.kind)).toEqual(['perCard', 'banned', 'deepCuts', 'initial']);
    expect(verdict).toMatchObject({ ok: false, code: 'perCard', reason: 'Sol Ring is $1.47 — over the $1-a-card rule.', overridable: true, pending: ['engineOnly'] });
    expect(admitCard(SOL_RING, here, { override: true })).toEqual({ ok: true, exception: ['perCard', 'banned', 'deepCuts', 'initial'], pending: ['engineOnly'] });
    // A break outranks a doubt: the guest is told what is wrong, not what is unknown.
    expect(admitCard(SOL_RING, here, { source: 'guest' })).toMatchObject({ code: 'perCard', pending: ['engineOnly'] });
  });

  it('never refuses a card for being off a tribe or a theme', () => {
    const here = roomOf({ commander: MEREN, rules: [rule('tribe', { type: 'zombie', goal: 30 }), rule('theme', { key: 'graveyard', goal: 30 })] });
    expect(admitCard(SOL_RING, here, { source: 'guest' })).toEqual(ADMITTED);
    expect(admitCard(card('Llanowar Elves'), here, { source: 'auto' })).toEqual(ADMITTED);
  });

  it('lets a basic land through every rule but the banned list', () => {
    const strict = [
      rule('budget', { total: 1 }), rule('perCard', { max: 0.01 }), rule('sets', { codes: ['zzz'] }), rule('rarity', { max: 'common' }),
      rule('opened'), rule('deepCuts', { minRank: 20000 }), rule('engineOnly'), rule('mvCap', { max: 1 }), rule('parity', { odd: true }),
      rule('initial', { letter: 'Q' })
    ];
    const here = roomOf({ commander: MEREN, rules: strict });
    for (const name of ['Swamp', 'Forest', 'Snow-Covered Swamp']) {
      expect(admitCard(card(name), here, { source: 'auto' })).toEqual(ADMITTED);
    }
    const banned = roomOf({ commander: MEREN, rules: [rule('banned', { names: ['Swamp'] })] });
    expect(admitCard(SWAMP, banned, { source: 'auto' }).code).toBe('banned');
  });

  it('lets a land through the mana value, the parity and the letter, and holds every spell to them', () => {
    const here = roomOf({ rules: [rule('mvCap', { max: 1 }), rule('parity', { odd: true }), rule('initial', { letter: 'Q' })] });
    expect(admitCard(card('Command Tower'), here, { source: 'guest' })).toEqual(ADMITTED);
    expect(admitCard(card('Urza\'s Saga'), here, { source: 'guest' })).toEqual(ADMITTED);
    // A spell with a land on its back is a spell with a mana value.
    expect(admitCard(card('Fell the Profane'), here).breaks.map(one => one.kind)).toEqual(['mvCap', 'parity', 'initial']);
  });

  it('does not ask a commander — or a Background — the four questions it is exempt from', () => {
    const exempt = roomOf({ rules: [rule('rarity', { max: 'common' }), rule('mvCap', { max: 3 }), rule('parity', { odd: true }), rule('initial', { letter: 'S' })] });
    expect(admitCard(MEREN, exempt).breaks.map(one => one.kind)).toEqual(['rarity', 'mvCap', 'parity', 'initial']);
    expect(admitCard(MEREN, exempt, { as: 'commander', source: 'guest' })).toEqual(ADMITTED);
    const wilson = roomOf({ commander: WILSON, rules: exempt.brief.constraints });
    expect(admitCard(card('Haunted One'), wilson, { as: 'background', source: 'guest' })).toEqual(ADMITTED);
  });

  it('holds a commander to every other rule', () => {
    const here = roomOf({ rules: [rule('perCard', { max: 1 }), rule('banned', { names: ['Meren of Clan Nel Toth'] }), rule('deepCuts', { minRank: 2000 })] });
    expect(admitCard(MEREN, here, { as: 'commander' }).breaks.map(one => one.kind)).toEqual(['perCard', 'banned', 'deepCuts']);
    expect(admitCard(MEREN, here, { as: 'commander', source: 'guest' })).toMatchObject({
      ok: false, code: 'perCard', reason: 'Meren of Clan Nel Toth is $2.62 — over the $1-a-card rule.', overridable: false
    });
  });

  it('treats the brief\'s colours as a creative rule until a commander is crowned, and as nothing after', () => {
    const colours = rule('colors', { identity: ['B'] });
    const before = roomOf({ rules: [colours] });
    expect(admitCard(WILSON, before)).toMatchObject({ ok: false, code: 'colors', overridable: true, reason: 'Wilson, Refined Grizzly is green — the brief keeps to black.' });
    expect(admitCard(WILSON, before, { override: true })).toEqual({ ok: true, exception: ['colors'], pending: [] });
    expect(admitCard(MEREN, before, { as: 'commander', source: 'guest' })).toMatchObject({
      ok: false, code: 'colors', reason: 'Meren of Clan Nel Toth is black-green — the brief keeps to black.'
    });
    // Crowned anyway: from here the commander's identity is the rule, and it is the format's.
    const after = roomOf({ commander: MEREN, rules: [colours] });
    expect(admitCard(WILSON, after, { source: 'guest' })).toEqual(ADMITTED);
    expect(admitCard(card('Counterspell'), after)).toMatchObject({ code: 'identity', overridable: false });
    // …except for the NEXT commander, whose colours would replace it.
    expect(admitCard(JARAD, after, { as: 'commander' })).toMatchObject({ ok: false, code: 'colors', overridable: true });
    expect(admitCard(card('Yawgmoth, Thran Physician'), after, { as: 'commander', source: 'guest' })).toEqual(ADMITTED);
  });

  it('adds a budget up over the whole deck, to the cent', () => {
    // $2.62 + 3 × $5.44 = $18.94 before the card in hand.
    const deck = { commander: MEREN, main: [[RAT_COLONY, 3], [SWAMP, 20]] };
    const at = (total) => roomOf({ ...deck, rules: [rule('budget', { total })] });
    expect(admitCard(WILSON, at(19.3), { source: 'guest' })).toEqual(ADMITTED);            // $19.30 exactly
    expect(admitCard(WILSON, at(19.29), { source: 'guest' })).toMatchObject({
      ok: false, code: 'budget', reason: 'Wilson, Refined Grizzly is $0.36 — that takes the deck to $19.30, over the $19.29 budget.'
    });
    expect(admitCard(card('Carrion Feeder'), at(20)).reason).toBe('Carrion Feeder is $4.18 — that takes the deck to $23.12, over the $20 budget.');
    // A fourth Rat Colony is paid for like the first three.
    expect(admitCard(RAT_COLONY, at(24.37), { source: 'guest' }).ok).toBe(false);
    expect(admitCard(RAT_COLONY, at(24.38), { source: 'guest' })).toEqual(ADMITTED);
  });

  it('draws each line AT its number: a card that costs the cap fits, a card ranked on the line does not', () => {
    const cap = (max) => roomOf({ rules: [rule('perCard', { max })] });
    expect(admitCard(WILSON, cap(0.36), { source: 'guest' })).toEqual(ADMITTED);              // $0.36
    expect(admitCard(WILSON, cap(0.35), { source: 'guest' }).code).toBe('perCard');
    const past = (minRank) => roomOf({ rules: [rule('deepCuts', { minRank })] });
    const feeder = card('Carrion Feeder');                                                   // #613
    expect(admitCard(feeder, past(612), { source: 'guest' })).toEqual(ADMITTED);
    expect(admitCard(feeder, past(613)).reason).toBe('Carrion Feeder is the #613 most-played card — inside the top 613 the brief rules out.');
    const curve = (max) => roomOf({ rules: [rule('mvCap', { max })] });
    expect(admitCard(NAZGUL, curve(3), { source: 'guest' })).toEqual(ADMITTED);               // mana value 3
    expect(admitCard(NAZGUL, curve(2), { source: 'guest' }).code).toBe('mvCap');
  });

  it('charges a foil price where that is the only one the printing has', () => {
    const here = roomOf({ rules: [rule('perCard', { max: 5 })] });
    expect(ELVES_FOIL_ONLY.usd).toBeNull();
    expect(admitCard(ELVES_FOIL_ONLY, here).reason).toBe('Llanowar Elves is $10.42 — over the $5-a-card rule.');
    expect(admitCard(ELVES_DOM, here)).toEqual(ADMITTED);
  });

  it('prices a crown as a swap: the old commander\'s price comes off, a card from the ninety-nine is not bought twice', () => {
    const rules = [rule('budget', { total: 23 })];
    const deck = roomOf({ commander: MEREN, main: [[RAT_COLONY, 3]], rules });
    expect(admitCard(JARAD, deck).reason).toBe('Jarad, Golgari Lich Lord is $6.26 — that takes the deck to $25.20, over the $23 budget.');
    expect(admitCard(JARAD, deck, { as: 'commander', source: 'guest' })).toEqual(ADMITTED);       // $18.94 − $2.62 + $6.26 = $22.58
    const within = roomOf({ commander: MEREN, main: [[RAT_COLONY, 2], JARAD], rules });           // $19.76 already
    expect(admitCard(JARAD, within, { as: 'commander', source: 'guest' })).toEqual(ADMITTED);     // $17.14 once Meren steps down
    expect(admitCard(card('Sheoldred, the Apocalypse'), within, { as: 'commander' }).code).toBe('budget');
  });

  it('counts a card as opened in whichever printing it was opened', () => {
    const here = roomOf({ pool: [card('Llanowar Elves')], rules: [rule('opened')] });
    expect(admitCard(ELVES_DOM, here, { source: 'guest' })).toEqual(ADMITTED);
    expect(admitCard(card('Elvish Mystic'), here, { source: 'guest' }).code).toBe('opened');
  });

  it('lets a card nobody plays through the play-rank rule: unranked is the deepest cut there is', () => {
    const unranked = card('Ancestral Hot Dog Minotaur');
    expect(unranked.edhrecRank).toBeNull();
    expect(unranked.known.rank).toBe(true);
    expect(admitCard(unranked, roomOf({ rules: [rule('deepCuts', { minRank: 20000 })] }), { source: 'guest' })).toEqual(ADMITTED);
    expect(admitCard(card('Hired Muscle'), roomOf({ rules: [rule('deepCuts', { minRank: 20000 })] }), { source: 'guest' })).toEqual(ADMITTED);
    expect(admitCard(card('Hired Muscle'), roomOf({ rules: [rule('deepCuts', { minRank: 30314 })] })).ok).toBe(true);
  });

  it('bans a card by any of its names, whatever the accents and the case', () => {
    const here = roomOf({ rules: [rule('banned', { names: ['lorien revealed', 'FELL MIRE', 'Murderous Rider // Swift End'] })] });
    for (const name of ['Lórien Revealed', 'Fell the Profane', 'Murderous Rider']) {
      expect(admitCard(card(name), here, { source: 'guest' })).toMatchObject({ ok: false, code: 'banned' });
    }
    expect(admitCard(card('Malakir Rebirth'), here, { source: 'guest' })).toEqual(ADMITTED);
  });

  it('reads the engine level in either shape, and treats silence as not measured', () => {
    const here = roomOf({ rules: [rule('engineOnly')] });
    const told = (supportOf) => admitCard(SOL_RING, here, { source: 'guest', supportOf });
    expect(told(() => ({ level: 'full', served: 3, total: 3 }))).toEqual(ADMITTED);
    expect(told(() => 'full')).toEqual(ADMITTED);
    expect(told(() => 'partial')).toMatchObject({ code: 'engineOnly', reason: 'Sol Ring is only partly engine-run — the brief is engine-run cards only.' });
    expect(told(() => ({ level: 'none' }))).toMatchObject({ code: 'engineOnly' });
    const unmeasured = { ok: false, code: 'unverified', pending: ['engineOnly'], reason: 'Sol Ring has not been measured against the engine, so the engine-run rule cannot be checked.' };
    expect(told(() => ({ level: 'unknown' }))).toMatchObject(unmeasured);
    expect(told(() => null)).toMatchObject(unmeasured);
    expect(told(() => { throw new Error('no index'); })).toMatchObject(unmeasured);
    expect(told(undefined)).toMatchObject(unmeasured);
    expect(admitCard(SOL_RING, here)).toEqual({ ok: true, exception: [], pending: ['engineOnly'] });
    expect(supportLevelOf(SOL_RING, full)).toBe('full');
    expect(supportLevelOf(SOL_RING, () => 'sideways')).toBe('unknown');
    expect(supportLevelOf(SOL_RING)).toBe('unknown');
  });
});

describe('deckMisfits — the cards the room would no longer let in', () => {
  it('names the cards outside a new commander\'s colours, and the ones no longer legal, as the format\'s own', () => {
    const room = roomOf({ commander: WILSON, main: [RAT_COLONY, card('Llanowar Elves'), card('Mana Crypt'), SOL_RING] });
    expect(deckMisfits(room)).toEqual([
      { cardId: RAT_COLONY.id, code: 'identity', reason: 'Rat Colony is black — outside Wilson, Refined Grizzly\'s green identity.', overridable: false, breaks: [] },
      { cardId: card('Mana Crypt').id, code: 'illegal', reason: 'Mana Crypt is banned in Commander.', overridable: false, breaks: [] }
    ]);
  });

  it('names the cards that break a rule, excuses the recorded exceptions, and never the commander', () => {
    const feeder = card('Carrion Feeder');
    const room = roomOf({
      commander: MEREN,
      main: [SOL_RING, feeder, card('Stitcher\'s Supplier'), [SWAMP, 5]],
      rules: [rule('perCard', { max: 1 }), rule('budget', { total: 1 }), rule('engineOnly')],
      exceptions: [{ cardId: SOL_RING.id, kinds: ['perCard'] }]
    });
    const reason = 'Carrion Feeder is $4.18 — over the $1-a-card rule.';
    expect(deckMisfits(room)).toEqual([
      { cardId: feeder.id, code: 'perCard', reason, overridable: true, breaks: [{ kind: 'perCard', text: reason }] }
    ]);
  });

  it('still names a card excused from one rule when it breaks another', () => {
    const room = roomOf({
      commander: MEREN, main: [SOL_RING],
      rules: [rule('perCard', { max: 1 }), rule('initial', { letter: 'Q' })],
      exceptions: [{ cardId: SOL_RING.id, kinds: ['perCard'] }]
    });
    expect(deckMisfits(room)).toMatchObject([{ cardId: SOL_RING.id, code: 'initial', overridable: true }]);
  });

  it('finds nothing wrong with a deck that fits, or with no deck', () => {
    expect(deckMisfits(roomOf({ commander: MEREN, main: [SOL_RING, RAT_COLONY, [SWAMP, 30]], rules: [rule('perCard', { max: 10 })] }))).toEqual([]);
    expect(deckMisfits(roomOf())).toEqual([]);
    expect(deckMisfits({})).toEqual([]);
  });
});

describe('constraintClauses — the rules as a search', () => {
  const EVERY = [
    rule('budget', { total: 50 }), rule('perCard', { max: 2 }), rule('colors', { identity: ['B'] }),
    rule('banned', { names: ['Sol Ring', 'Lórien Revealed'] }), rule('sets', { codes: ['dom', 'ltr'] }), rule('rarity', { max: 'uncommon' }),
    rule('opened'), rule('deepCuts', { minRank: 1000 }), rule('engineOnly'), rule('mvCap', { max: 3 }), rule('parity', { odd: true }),
    rule('initial', { letter: 'S' }), rule('tribe', { type: 'zombie' }), rule('theme', { key: 'graveyard' })
  ];

  it('writes every hard rule that has a fragment, behind the brief\'s colours, and one price cap', () => {
    expect(constraintClauses(roomOf({ rules: EVERY }))).toEqual([
      'id<=b', 'usd<=2', '(set:dom or set:ltr)', 'r<=uncommon', 'mv<=3', '(mv:odd or t:land)', '(name:/^s/ or t:land)'
    ]);
  });

  it('asks for the commander\'s identity once one is crowned, whatever the brief\'s colours said', () => {
    expect(constraintClauses(roomOf({ commander: MEREN, rules: EVERY }))[0]).toBe('id<=bg');
    expect(constraintClauses(roomOf({ commander: KOZILEK }))).toEqual(['id<=c']);
    expect(constraintClauses(roomOf({ commander: WILSON, background: AGENT }))).toEqual(['id<=bg']);
  });

  it('asks for nothing when there is no commander and no rule', () => {
    expect(constraintClauses(roomOf())).toEqual([]);
    expect(constraintClauses(undefined)).toEqual([]);
    // What was opened, the play rank, the engine index and a list of names are the gate's alone to judge.
    const local = [rule('opened'), rule('deepCuts', { minRank: 500 }), rule('engineOnly'), rule('banned', { names: ['Sol Ring', 'or t:land'] }), rule('tribe', { type: 'rat' })];
    expect(constraintClauses(roomOf({ rules: local }))).toEqual([]);
  });

  it('looks for a card to lead the deck inside the brief\'s colours, without the rules a commander is exempt from', () => {
    expect(constraintClauses(roomOf({ commander: MEREN, rules: EVERY }), { commander: true })).toEqual(['id<=b', 'usd<=2', '(set:dom or set:ltr)']);
  });

  it.each([
    // What is left of the budget, rounded up to a round number, never past the budget itself.
    [[], 50, 'usd<=50'],                                        // $47.38 left
    [[[NAZGUL, 1]], 50, 'usd<=50'],                             // $25.18 left
    [[[NAZGUL, 1], [RAT_COLONY, 1]], 50, 'usd<=25'],            // $19.74 left
    [[[NAZGUL, 2]], 50, 'usd<=5'],                              // $2.98 left
    [[[NAZGUL, 2], card('Carrion Feeder')], 50, 'usd<=0.25'],   // over by $1.20
    [[], 30, 'usd<=30'],
    [[[RAT_COLONY, 5]], 30, 'usd<=0.25']                        // 18 cents left
  ])('narrows a budget search by what is left of it: %#', (main, total, clause) => {
    expect(constraintClauses(roomOf({ commander: MEREN, main, rules: [rule('budget', { total })] }))).toEqual(['id<=bg', clause]);
  });

  it('keeps a single set out of brackets', () => {
    expect(constraintClauses(roomOf({ rules: [rule('sets', { codes: ['DOM'] })] }))).toEqual(['set:dom']);
  });

  it('writes the tighter of a budget and a price cap, once', () => {
    const rules = (max) => [rule('budget', { total: 50 }), rule('perCard', { max })];
    expect(constraintClauses(roomOf({ rules: rules(1) }))).toEqual(['usd<=1']);
    expect(constraintClauses(roomOf({ commander: MEREN, main: [[NAZGUL, 2]], rules: rules(10) }))).toEqual(['id<=bg', 'usd<=5']);
  });

  it('hands the query builder fragments it writes between its own first and last words', () => {
    const query = buildSearchQuery({ role: 'ramp' }, constraintClauses(roomOf({ commander: MEREN, rules: [rule('perCard', { max: 1 }), rule('rarity', { max: 'common' })] })));
    expect(query).toBe('legal:commander id<=bg usd<=1 r<=common otag:ramp -t:land -t:basic prefer:usd-low');
  });
});

describe('chipFor — one rule and how the deck stands against it', () => {
  it('fills a budget\'s meter, says "about", and owns up to the cards it could not price', () => {
    const room = roomOf({ commander: MEREN, main: [[RAT_COLONY, 3], card('Mind Stone'), [SWAMP, 12]], rules: [rule('budget', { total: 50 })] });
    expect(chipFor(room.brief.constraints[0], room)).toEqual({
      kind: 'budget', family: 'boundary', label: '$50 deck',
      detail: 'about $18.94 of $50 · 1 card with no price', state: 'ok', progress: { have: 18.94, want: 50 }
    });
  });

  it('turns a budget chip over when the deck has gone past it', () => {
    const room = roomOf({ commander: MEREN, main: [[NAZGUL, 2]] });
    expect(chipFor(rule('budget', { total: 40 }), room)).toMatchObject({ detail: 'about $47.02 of $40 — $7.02 over', state: 'over' });
    expect(chipFor(rule('budget', { total: 47.02 }), room)).toMatchObject({ detail: 'about $47.02 of $47.02', state: 'ok' });
  });

  it('counts a tribe and a theme through the whole deck, commander and quantities included', () => {
    const room = roomOf({ commander: JARAD, main: [card('Carrion Feeder'), card('Murderous Rider'), [RAT_COLONY, 4], SOL_RING] });
    expect(chipFor(rule('tribe', { type: 'zombie', goal: 5 }), room)).toEqual({
      kind: 'tribe', family: 'theme', label: 'Zombie tribal — 5 or more', detail: '3 of 5', state: 'short', progress: { have: 3, want: 5 }
    });
    expect(chipFor(rule('tribe', { type: 'rat', goal: 5 }), room)).toMatchObject({ detail: '4 of 5', state: 'short' });
    expect(chipFor(rule('tribe', { type: 'rat', goal: 5 }), roomOf({ commander: JARAD, main: [[RAT_COLONY, 5]] }))).toMatchObject({ detail: '5 of 5', state: 'ok' });
    // Jarad returns himself from the graveyard, Reanimate reaches into one, Stitcher's Supplier mills.
    const yard = roomOf({ commander: JARAD, main: [card('Reanimate'), card('Stitcher\'s Supplier'), card('Carrion Feeder'), SOL_RING] });
    expect(chipFor(rule('theme', { key: 'graveyard', goal: 5 }), yard)).toMatchObject({ kind: 'theme', detail: '3 of 5', state: 'short', progress: { have: 3, want: 5 } });
  });

  it('names the cards that break a rule, three at most', () => {
    const room = roomOf({ commander: MEREN, main: [SOL_RING, card('Carrion Feeder'), NAZGUL, WILSON, card('Stitcher\'s Supplier')] });
    expect(chipFor(rule('perCard', { max: 5 }), room)).toEqual({
      kind: 'perCard', family: 'boundary', label: '$5 a card', detail: '1 card breaks it: Nazgûl', state: 'over', progress: null
    });
    expect(chipFor(rule('perCard', { max: 1 }), room)).toMatchObject({
      detail: '4 cards break it: Meren of Clan Nel Toth, Sol Ring and 2 more', state: 'over'
    });
    expect(chipFor(rule('perCard', { max: 200 }), room)).toMatchObject({ detail: 'every card fits', state: 'ok' });
  });

  it('does not count the commander against a rule it is exempt from, and says what could not be checked', () => {
    const room = roomOf({ commander: MEREN, main: [SOL_RING, card('Ghalta, Primal Hunger')] });
    expect(chipFor(rule('mvCap', { max: 3 }), room)).toMatchObject({ detail: '1 card breaks it: Ghalta, Primal Hunger', state: 'over' });
    expect(chipFor(rule('rarity', { max: 'uncommon' }), room)).toMatchObject({ detail: '1 card breaks it: Ghalta, Primal Hunger' });
    expect(chipFor(rule('engineOnly'), room)).toMatchObject({ detail: '3 cards could not be checked', state: 'ok' });
    expect(chipFor(rule('engineOnly'), room, { supportOf: (one) => (one.name === 'Sol Ring' ? 'none' : 'unknown') }))
      .toMatchObject({ detail: '1 card breaks it: Sol Ring · 2 cards could not be checked', state: 'over' });
  });

  it('says of the brief\'s colours who has taken them over', () => {
    const colours = rule('colors', { identity: ['B'] });
    expect(chipFor(colours, roomOf({ main: [RAT_COLONY, WILSON] }))).toMatchObject({ label: 'Mono-black', detail: '1 card breaks it: Wilson, Refined Grizzly', state: 'over' });
    expect(chipFor(colours, roomOf({ commander: card('Yawgmoth, Thran Physician') }))).toMatchObject({ detail: 'Yawgmoth, Thran Physician sets the colours now', state: 'ok' });
    expect(chipFor(colours, roomOf({ commander: MEREN }))).toMatchObject({ detail: 'Meren of Clan Nel Toth is black-green — outside it', state: 'over' });
  });

  it('has no chip for a rule it cannot read', () => {
    expect(chipFor(null, roomOf())).toBeNull();
    expect(chipFor(rule('budget', {}), roomOf())).toBeNull();
  });

  it('folds a tribe and a theme into the one goal the deck\'s skeleton asks about', () => {
    expect(themeGoalOf(roomOf({ rules: [rule('perCard', { max: 1 })] }))).toBeNull();
    const tribe = themeGoalOf(roomOf({ rules: [rule('tribe', { type: 'zombies', goal: 22 })] }));
    expect(tribe).toMatchObject({ label: 'Zombie tribal', want: 22 });
    expect(tribe.counts(card('Carrion Feeder'))).toBe(true);
    expect(tribe.counts(SOL_RING)).toBe(false);
    const both = themeGoalOf(roomOf({ rules: [rule('theme', { key: 'graveyard', goal: 30 }), rule('tribe', { type: 'zombies', goal: 22 })] }));
    expect(both).toMatchObject({ label: 'Zombie tribal and Graveyard', want: 30 });
    expect(both.counts(card('Reanimate'))).toBe(true);
    expect(both.counts(card('Carrion Feeder'))).toBe(true);
    expect(both.counts(SOL_RING)).toBe(false);
  });
});

describe('BRIEF_PARTS and dealBrief', () => {
  const FAMILIES = ['boundary', 'theme', 'twist'];
  const every = FAMILIES.flatMap(family => BRIEF_PARTS[family].map(one => ({ family, ...one })));
  const clashes = (a, b) => a.clash.includes(b.key) || b.clash.includes(a.key);

  it('holds parts of three families, each with a key of its own, a title and a line to pitch it with', () => {
    expect(Object.keys(BRIEF_PARTS)).toEqual(FAMILIES);
    expect(new Set(every.map(one => one.key)).size).toBe(every.length);
    for (const one of every) {
      expect(one.key).toMatch(/^[a-z][a-z-]*$/);
      expect(one.title).toMatch(/^[A-Z]/);
      expect(one.blurb).toMatch(/[.?]$/);
      expect(one.blurb.split(/\s+/).length).toBeLessThanOrEqual(16);
      expect(one.constraints.length).toBeGreaterThan(0);
    }
    expect(BRIEF_PARTS.boundary.length).toBeGreaterThanOrEqual(8);
    expect(BRIEF_PARTS.theme.length).toBeGreaterThanOrEqual(24);
    expect(BRIEF_PARTS.twist.length).toBeGreaterThanOrEqual(8);
  });

  it('keeps every part\'s rules as the gate reads them, in the part\'s own family, set by the brief', () => {
    for (const one of every) {
      expect(normalizeConstraints(one.constraints)).toEqual(one.constraints);
      for (const held of one.constraints) {
        expect(CONSTRAINT_KINDS[held.kind].family).toBe(one.family);
        expect(held.by).toBe('brief');
      }
    }
  });

  it('never deals "only what we opened": packs are the fun on the side, not a fence', () => {
    expect(every.flatMap(one => one.constraints.map(held => held.kind))).not.toContain('opened');
  });

  it('only clashes with parts that exist, in another family', () => {
    for (const one of every) {
      for (const key of one.clash) {
        const other = every.find(part => part.key === key);
        expect(other, `${one.key} clashes with ${key}`).toBeTruthy();
        expect(other.family).not.toBe(one.family);
      }
    }
  });

  it('is frozen all the way down', () => {
    expect(Object.isFrozen(BRIEF_PARTS)).toBe(true);
    for (const one of every) {
      expect(Object.isFrozen(BRIEF_PARTS[one.family])).toBe(true);
      expect(Object.isFrozen(one.clash)).toBe(true);
      for (const held of one.constraints) {
        expect(Object.isFrozen(held)).toBe(true);
        expect(Object.isFrozen(held.params)).toBe(true);
        Object.values(held.params).filter(Array.isArray).forEach(list => expect(Object.isFrozen(list)).toBe(true));
      }
    }
  });

  it('deals the same brief for the same seed, as a boundary, a theme and a twist', () => {
    const brief = dealBrief(7);
    expect(brief).toEqual(dealBrief(7));
    expect(dealBrief('7')).toEqual(brief);
    expect(Object.keys(brief.parts)).toEqual(FAMILIES);
    for (const family of FAMILIES) expect(BRIEF_PARTS[family]).toContain(brief.parts[family]);
    expect(brief.title).toBe(`${brief.parts.boundary.title} ${brief.parts.theme.title}`);
    expect(brief.constraints).toEqual(normalizeConstraints(FAMILIES.flatMap(family => brief.parts[family].constraints)));
    expect(brief.constraints.every(held => held.by === 'brief')).toBe(true);
  });

  it('deals a brief that names a deck: the first seeds are pinned', () => {
    expect([0, 1, 2, 3].map(seed => dealBrief(seed)).map(brief => [brief.title, brief.parts.twist.title])).toEqual([
      ['Fifty-Dollar Lifegain', 'Even Keel'],
      ['Mono-Red Goblins', 'Engine-Run'],
      ['Mono-Green Graveyard', 'Even Keel'],
      ['Hundred-Dollar Mill', 'Commons Only']
    ]);
  });

  it('never deals parts that clash, over two thousand seeds, and deals every part sooner or later', () => {
    const dealt = new Set();
    for (let seed = 0; seed < 2000; seed += 1) {
      const { parts } = dealBrief(seed);
      const [boundary, theme, twist] = FAMILIES.map(family => parts[family]);
      expect(clashes(boundary, theme) || clashes(boundary, twist) || clashes(theme, twist), `seed ${seed}`).toBe(false);
      FAMILIES.forEach(family => dealt.add(parts[family].key));
    }
    expect(dealt.size).toBe(every.length);
  });

  it('hands out rules the caller may keep: nothing it returns is a part\'s own object', () => {
    const brief = dealBrief(11);
    const own = FAMILIES.flatMap(family => brief.parts[family].constraints);
    for (const held of brief.constraints) {
      expect(Object.isFrozen(held)).toBe(false);
      expect(own).not.toContain(held);
      expect(own.map(one => one.params)).not.toContain(held.params);
    }
  });

  it('keeps a locked part, by its key or as the part itself, and deals the rest round it', () => {
    const first = dealBrief(3);
    for (let seed = 0; seed < 200; seed += 1) {
      const kept = dealBrief(seed, { locked: { theme: 'zombies', twist: first.parts.twist } });
      expect(kept.parts.theme.key).toBe('zombies');
      expect(kept.parts.twist).toBe(first.parts.twist);
      // Zombies are blue and black: no other single colour is dealt beside them.
      expect(['mono-white', 'mono-red', 'mono-green']).not.toContain(kept.parts.boundary.key);
      expect(kept.title).toBe(`${kept.parts.boundary.title} Zombies`);
    }
  });

  it('does not let a lock on one part change what the others would have been', () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const free = dealBrief(seed);
      const held = dealBrief(seed, { locked: { boundary: free.parts.boundary.key } });
      expect(held).toEqual(free);
    }
  });

  it('deals a family afresh when its lock names no part', () => {
    expect(dealBrief(5, { locked: { theme: 'no-such-part', twist: 42, boundary: null } })).toEqual(dealBrief(5));
    expect(dealBrief(5, { locked: null })).toEqual(dealBrief(5));
  });
});

describe('the buildability probe', () => {
  it('asks two questions: who could lead this brief, and how many nonland cards fit it', () => {
    const rules = [
      rule('perCard', { max: 1 }), rule('colors', { identity: ['B'] }), rule('rarity', { max: 'uncommon' }),
      rule('mvCap', { max: 3 }), rule('deepCuts', { minRank: 1000 }), rule('tribe', { type: 'zombie' })
    ];
    expect(probeQueries(rules)).toEqual({
      commanders: 'legal:commander id<=b usd<=1 is:commander -t:basic prefer:usd-low',
      cards: 'legal:commander id<=b usd<=1 r<=uncommon mv<=3 -t:land -t:basic prefer:usd-low'
    });
  });

  it('asks of a brief with no hard rule only what Commander itself asks', () => {
    expect(probeQueries([rule('theme', { key: 'tokens' })])).toEqual({
      commanders: 'legal:commander is:commander -t:basic prefer:usd-low',
      cards: 'legal:commander -t:land -t:basic prefer:usd-low'
    });
    expect(probeQueries(undefined)).toEqual(probeQueries([]));
  });

  it('writes a probe for every brief it can deal', () => {
    for (let seed = 0; seed < 300; seed += 1) {
      const { commanders, cards } = probeQueries(dealBrief(seed).constraints);
      expect(commanders).toMatch(/^legal:commander .*is:commander -t:basic prefer:usd-low$/);
      expect(cards).toMatch(/^legal:commander .*-t:land -t:basic prefer:usd-low$/);
    }
  });

  it('calls a brief tight under five commanders or a hundred and fifty cards', () => {
    expect(PROBE_FLOOR).toEqual({ commanders: 5, cards: 150 });
    expect(judgeProbe({ commanders: 5, cards: 150 })).toBe('ok');
    expect(judgeProbe({ commanders: 37, cards: 1200 })).toBe('ok');
    expect(judgeProbe({ commanders: 4, cards: 1200 })).toBe('tight');
    expect(judgeProbe({ commanders: 37, cards: 149 })).toBe('tight');
    expect(judgeProbe({ commanders: 0, cards: 0 })).toBe('tight');
  });

  it('does not call a brief buildable on a search that never answered', () => {
    expect(judgeProbe({ commanders: null, cards: null })).toBe('unknown');
    expect(judgeProbe({ commanders: 37, cards: null })).toBe('unknown');
    expect(judgeProbe({ commanders: undefined, cards: 900 })).toBe('unknown');
    expect(judgeProbe({ commanders: NaN, cards: -1 })).toBe('unknown');
    expect(judgeProbe()).toBe('unknown');
    // One answer is enough to say no.
    expect(judgeProbe({ commanders: 2, cards: null })).toBe('tight');
    expect(judgeProbe({ commanders: null, cards: 10 })).toBe('tight');
  });
});

describe('parseWish — Practice Mode\'s ears', () => {
  const heard = (text) => {
    const { constraints, ask, weirder, cheaper } = parseWish(text);
    return { rules: constraints.map(held => [held.kind, held.params]), ask, ...(weirder ? { weirder } : {}), ...(cheaper ? { cheaper } : {}) };
  };

  it.each([
    // What the deck is: a rule, and something to deal.
    ['goblins', { rules: [['tribe', { type: 'goblin', goal: 25 }]], ask: { tribe: 'goblin' } }],
    ['goblin tribal', { rules: [['tribe', { type: 'goblin', goal: 25 }]], ask: { tribe: 'goblin' } }],
    ['Elves!', { rules: [['tribe', { type: 'elf', goal: 25 }]], ask: { tribe: 'elf' } }],
    ['merfolk', { rules: [['tribe', { type: 'merfolk', goal: 25 }]], ask: { tribe: 'merfolk' } }],
    ['time lords', { rules: [['tribe', { type: 'time lord', goal: 25 }]], ask: { tribe: 'time lord' } }],
    ['graveyard', { rules: [['theme', { key: 'graveyard', goal: 20 }]], ask: { theme: 'graveyard' } }],
    ['+1/+1 counters', { rules: [['theme', { key: 'counters', goal: 20 }]], ask: { theme: 'counters' } }],
    ['lands matter', { rules: [['theme', { key: 'landfall', goal: 20 }]], ask: { theme: 'landfall' } }],
    ['artifacts', { rules: [['theme', { key: 'artifacts', goal: 20 }]], ask: { theme: 'artifacts' } }],
    ['I want zombies and graveyard stuff', {
      rules: [['tribe', { type: 'zombie', goal: 25 }], ['theme', { key: 'graveyard', goal: 20 }]], ask: { tribe: 'zombie', theme: 'graveyard' }
    }],
    // What to find: a search, and no rule.
    ['more ramp', { rules: [], ask: { role: 'ramp' } }],
    ['ramp', { rules: [], ask: { role: 'ramp' } }],
    ['card draw', { rules: [], ask: { role: 'draw' } }],
    ['wraths', { rules: [], ask: { role: 'wipe' } }],
    ['mass removal', { rules: [], ask: { role: 'wipe' } }],
    ['kill spells', { rules: [], ask: { role: 'removal' } }],
    ['win cons', { rules: [], ask: { role: 'win' } }],
    ['more lands', { rules: [], ask: { role: 'land' } }],
    ['more goblins', { rules: [], ask: { tribe: 'goblin' } }],
    ['any dragons?', { rules: [], ask: { tribe: 'dragon' } }],
    ['more artifacts', { rules: [], ask: { type: 'artifact' } }],
    ['more instants', { rules: [], ask: { type: 'instant' } }],
    ['legendary creatures', { rules: [], ask: { type: 'legendary creature' } }],
    ['a giant creature', { rules: [], ask: { type: 'creature' } }],
    ['zombies and removal', { rules: [], ask: { role: 'removal', tribe: 'zombie' } }],
    ['something that says "draw a card"', { rules: [], ask: { text: 'draw a card' } }],
    ['cards that say sacrifice a creature', { rules: [], ask: { text: 'sacrifice a creature' } }],
    // Money: the whole deck, each card, or the price of what was asked for.
    ['$50', { rules: [['budget', { total: 50 }]], ask: null }],
    ['fifty dollar deck', { rules: [['budget', { total: 50 }]], ask: null }],
    ['under a dollar each', { rules: [['perCard', { max: 1 }]], ask: null }],
    ['fifty cents each', { rules: [['perCard', { max: 0.5 }]], ask: null }],
    ['2 bucks a card', { rules: [['perCard', { max: 2 }]], ask: null }],
    ['no card over $5', { rules: [['perCard', { max: 5 }]], ask: null }],
    ['goblin tribal, $1 a card', { rules: [['perCard', { max: 1 }], ['tribe', { type: 'goblin', goal: 25 }]], ask: { tribe: 'goblin' } }],
    ['zombies $50', { rules: [['budget', { total: 50 }], ['tribe', { type: 'zombie', goal: 25 }]], ask: { tribe: 'zombie' } }],
    ['more goblins under $2', { rules: [], ask: { tribe: 'goblin', maxUsd: 2 } }],
    ['board wipes under 3 dollars', { rules: [], ask: { role: 'wipe', maxUsd: 3 } }],
    ['more removal, $50 budget', { rules: [['budget', { total: 50 }]], ask: { role: 'removal' } }],
    // Colours.
    ['no blue', { rules: [['colors', { identity: ['W', 'B', 'R', 'G'] }]], ask: null }],
    ['no white or blue', { rules: [['colors', { identity: ['B', 'R', 'G'] }]], ask: null }],
    ['mono black', { rules: [['colors', { identity: ['B'] }]], ask: null }],
    ['Mono-Green', { rules: [['colors', { identity: ['G'] }]], ask: null }],
    ['just green', { rules: [['colors', { identity: ['G'] }]], ask: null }],
    ['esper', { rules: [['colors', { identity: ['W', 'U', 'B'] }]], ask: null }],
    ['colourless', { rules: [['colors', { identity: [] }]], ask: null }],
    ['black and green zombies', { rules: [['colors', { identity: ['B', 'G'] }], ['tribe', { type: 'zombie', goal: 25 }]], ask: { tribe: 'zombie' } }],
    ['find me golgari removal', { rules: [], ask: { role: 'removal' } }],
    ['show me colorless ramp', { rules: [], ask: { role: 'ramp' } }],
    // Rarity.
    ['only commons', { rules: [['rarity', { max: 'common' }]], ask: null }],
    ['pauper', { rules: [['rarity', { max: 'common' }]], ask: null }],
    ['commons and uncommons only', { rules: [['rarity', { max: 'uncommon' }]], ask: null }],
    ['only commons and uncommons', { rules: [['rarity', { max: 'uncommon' }]], ask: null }],
    ['nothing rarer than rare', { rules: [['rarity', { max: 'rare' }]], ask: null }],
    ['No Rares', { rules: [['rarity', { max: 'uncommon' }]], ask: null }],
    ['no mythics', { rules: [['rarity', { max: 'rare' }]], ask: null }],
    // A card by name is told from a word by its capitals.
    ['no Sol Ring', { rules: [['banned', { names: ['Sol Ring'] }]], ask: null }],
    ['No Sol Ring, Arcane Signet or Command Tower', { rules: [['banned', { names: ['Sol Ring', 'Arcane Signet', 'Command Tower'] }]], ask: null }],
    ['no Red Elemental Blast', { rules: [['banned', { names: ['Red Elemental Blast'] }]], ask: null }],
    ['No Counterspell', { rules: [['banned', { names: ['Counterspell'] }]], ask: null }],
    ['no "sol ring"', { rules: [['banned', { names: ['sol ring'] }]], ask: null }],
    ['no counterspells', { rules: [], ask: null }],
    ['No thanks', { rules: [], ask: null }],
    // The twists.
    ['only what we opened', { rules: [['opened', {}]], ask: null }],
    ['engine-run only', { rules: [['engineOnly', {}]], ask: null }],
    ['nothing over 4 mana', { rules: [['mvCap', { max: 4 }]], ask: null }],
    ['curve stops at 3', { rules: [['mvCap', { max: 3 }]], ask: null }],
    ['odd only', { rules: [['parity', { odd: true }]], ask: null }],
    ['even mana values only', { rules: [['parity', { odd: false }]], ask: null }],
    ['starts with s', { rules: [['initial', { letter: 'S' }]], ask: null }],
    ['the letter b', { rules: [['initial', { letter: 'B' }]], ask: null }],
    ['no top 1000', { rules: [['deepCuts', { minRank: 1000 }]], ask: null }],
    ['nothing in the top 1,000', { rules: [['deepCuts', { minRank: 1000 }]], ask: null }],
    ['no top 5k', { rules: [['deepCuts', { minRank: 5000 }]], ask: null }],
    // A thing named in order to refuse it is not a thing wanted.
    ['no Goblins', { rules: [], ask: null }],
    ['no tokens', { rules: [], ask: null }],
    ['no board wipes', { rules: [], ask: null }],
    ['no goblins, more ramp', { rules: [], ask: { role: 'ramp' } }],
    ['no blue, goblins', { rules: [['colors', { identity: ['W', 'B', 'R', 'G'] }], ['tribe', { type: 'goblin', goal: 25 }]], ask: { tribe: 'goblin' } }],
    // The two nudges.
    ['weirder', { rules: [], ask: null, weirder: true }],
    ['something spicier', { rules: [], ask: null, weirder: true }],
    ['surprise me', { rules: [], ask: null, weirder: true }],
    ['cheaper', { rules: [], ask: null, cheaper: true }],
    ['too expensive', { rules: [], ask: null, cheaper: true }],
    ['weirder and cheaper ramp', { rules: [], ask: { role: 'ramp' }, weirder: true, cheaper: true }],
    // And the rest is not guessed at.
    ['hello there', { rules: [], ask: null }],
    ['what do you think?', { rules: [], ask: null }]
  ])('hears %j', (text, expected) => {
    expect(heard(text)).toEqual(expected);
  });

  it('proposes rules as the player\'s own, already clean', () => {
    const { constraints } = parseWish('zombies, $9999999, nothing over 40 mana');
    expect(constraints).toEqual([
      rule('budget', { total: 100000 }), rule('mvCap', { max: 12 }), rule('tribe', { type: 'zombie', goal: 25 })
    ]);
  });

  it('writes an ask the query builder can use as it stands', () => {
    const { ask } = parseWish('find me goblins that say "can\'t block" under $2');
    expect(ask).toEqual({ tribe: 'goblin', text: 'can\'t block', maxUsd: 2 });
    expect(buildSearchQuery(ask, ['id<=br'])).toBe(
      'legal:commander id<=br (t:/\\bgoblin\\b/ or o:/\\bgoblin\\b/ or o:/\\bgoblins\\b/) o:"can\'t block" usd<=2 -t:basic prefer:usd-low'
    );
  });

  it('makes nothing of what is not a sentence, and does not choke on a long one', () => {
    const nothing = { constraints: [], ask: null, weirder: false, cheaper: false };
    for (const text of [undefined, null, '', '   ', 42, {}, ['goblins']]) expect(parseWish(text)).toEqual(nothing);
    expect(parseWish('x'.repeat(5000))).toEqual(nothing);
    expect(parseWish(`${'so '.repeat(300)}goblins`)).toEqual(nothing);   // past the four hundredth character
  });
});

describe('the whole pool through the gate', () => {
  it('admits every black-green card to a black-green deck for a guest, and nothing from outside it', () => {
    const room = roomOf({ commander: MEREN });
    const inside = fixtureWithin(['B', 'G']).filter(one => one.id !== MEREN.id);
    expect(inside.length).toBeGreaterThan(380);
    for (const one of inside) expect(admitCard(one, room, { source: 'guest' }), one.name).toEqual(ADMITTED);
    const outside = fixtureRaw().map(catalogueCard).filter(one => !one.colorIdentity.every(colour => 'BG'.includes(colour)));
    expect(outside.length).toBeGreaterThan(20);
    for (const one of outside) expect(admitCard(one, room, { override: true }).ok, one.name).toBe(false);
  });
});

// ─── Rule 0 (0.97.0) ────────────────────────────────────────────────────────
//
// A table may agree to cards the format does not allow. Pinned on the card
// the feature was asked for — Tasha, Unholy Archmage: Arena-only, not legal
// in Commander, and a planeswalker with no commander line — and on what must
// NOT move when the switch is on: colour identity, one copy, a hundred
// cards, the brief, and the auto-filler.

const RULE0 = JSON.parse(readFileSync(new URL('./fixtures/hangout-rule0.json', import.meta.url), 'utf8')).cards.map(catalogueCard);
const outsider = (name) => frozen(RULE0.find(c => c.name === name));
const TASHA = outsider('Tasha, Unholy Archmage');
const BOB = outsider('B.O.B. (Bevy of Beebles)');
const LOTUS = outsider('Black Lotus');
const GRISELBRAND = outsider('Griselbrand');
const STORM_CROW = outsider('Storm Crow');
const URBORG = outsider('Urborg, Tomb of Yawgmoth');
const TOKEN = outsider('Fanatic of Rhonas');
const SCHEME = outsider('All in Good Time');

/** A room whose table plays Rule 0. */
const tableOf = (given) => {
  const room = roomOf(given);
  return frozen({ ...room, brief: { ...room.brief, rule0: true } });
};

const NOT_ON_THE_LIST = { code: 'illegal', short: 'banned in Commander', reason: 'Black Lotus is banned in Commander.' };
const TASHA_LIST = {
  code: 'illegal', short: 'an Arena-only card, not legal in Commander',
  reason: 'Tasha, Unholy Archmage is an Arena-only card — not legal in Commander.'
};
const TASHA_LEAD = {
  code: 'not-a-commander', short: 'not a card the rules let lead',
  reason: 'Tasha, Unholy Archmage cannot lead a deck by the rules — a commander is a legendary creature, or a card that says it can be one.'
};

describe('Rule 0 — the switch', () => {
  it('is on only when the brief says exactly true, and a brief from before it existed is off', () => {
    expect(ruleZeroOn(roomOf())).toBe(false);
    expect(ruleZeroOn(tableOf())).toBe(true);
    for (const value of [undefined, null, 1, 'true', {}, []]) {
      expect(ruleZeroOn({ brief: { rule0: value } })).toBe(false);
    }
    expect(ruleZeroOn(null)).toBe(false);
  });

  it('is not one of the brief\'s kinds of rule: nothing can deal it, parse it or propose it', () => {
    expect(Object.keys(CONSTRAINT_KINDS).some(kind => /rule ?0|rulezero/i.test(kind))).toBe(false);
    for (const kind of ['rule0', 'ruleZero', 'rule_zero', 'Rule 0']) {
      expect(normalizeConstraint({ kind, params: {} })).toBeNull();
    }
    for (const said of ['rule 0', 'this is a rule zero deck', 'rule 0: anything goes']) {
      expect(parseWish(said).constraints.map(one => one.kind)).not.toContain('rule0');
    }
    for (let seed = 1; seed <= 400; seed += 1) {
      expect(JSON.stringify(dealBrief(seed))).not.toMatch(/rule0|ruleZero/);
    }
  });
});

describe('Rule 0 — why a card is outside the format', () => {
  it('says banned, Arena-only, novelty, or only "not legal" when that is all anybody knows', () => {
    expect(outsideFormat(LOTUS)).toEqual(NOT_ON_THE_LIST);
    expect(outsideFormat(TASHA)).toEqual(TASHA_LIST);
    expect(outsideFormat(BOB)).toEqual({
      code: 'illegal', short: 'an Un-set or novelty card, not legal in Commander',
      reason: 'B.O.B. (Bevy of Beebles) is an Un-set or novelty card — not legal in Commander.'
    });
    // The older fixture carries no set type and no word on where the card exists.
    expect(outsideFormat(FREE_FOR_ALL)).toEqual({
      code: 'illegal', short: 'not legal in Commander', reason: 'Free-for-All is not legal in Commander.'
    });
    // Digital, but not Arena alone.
    expect(outsideFormat({ ...TASHA, games: ['arena', 'mtgo'] }).short).toBe('a digital-only card, not legal in Commander');
    // Banned is said as banned, whatever else is true of the printing.
    expect(outsideFormat({ ...LOTUS, digital: true, games: ['mtgo'] }).short).toBe('banned in Commander');
  });

  it('has nothing to say of a legal card, a restricted one, or one whose legality nobody knows', () => {
    expect(outsideFormat(SOL_RING)).toBeNull();
    expect(outsideFormat({ ...SOL_RING, legalCommander: 'restricted' })).toBeNull();
    expect(outsideFormat(fromTheMatchCache('Sol Ring'))).toBeNull();
    expect(outsideFormat(null)).toBeNull();
  });

  it('notes a seat, not a card: the same card is one thing in the ninety-nine and two leading', () => {
    expect(outsideNotes(TASHA)).toEqual([TASHA_LIST]);
    expect(outsideNotes(TASHA, 'commander')).toEqual([TASHA_LIST, TASHA_LEAD]);
    expect(outsideNotes(STORM_CROW)).toEqual([]);
    expect(outsideNotes(STORM_CROW, 'commander').map(note => note.code)).toEqual(['not-a-commander']);
    // Banned, but a legendary creature: the rules would let it lead if the list did.
    expect(outsideNotes(GRISELBRAND, 'commander').map(note => note.code)).toEqual(['illegal']);
    expect(outsideNotes(MEREN, 'commander')).toEqual([]);
    expect(outsideNotes(null)).toEqual([]);
  });
});

describe('Rule 0 — off, the format refuses and says there is a way', () => {
  const everyone = [
    ['the player', {}],
    ['the player saying "add anyway"', { override: true }],
    ['a guest', { source: 'guest' }],
    ['the auto-filler', { source: 'auto' }]
  ];

  it.each(everyone)('refuses Tasha for %s, in the ninety-nine and in the command zone', (_who, options) => {
    for (const as of ['main', 'commander']) {
      expect(admitCard(TASHA, roomOf(), { ...options, as })).toEqual({
        ...REFUSED, code: 'illegal', reason: TASHA_LIST.reason, waivable: true
      });
    }
  });

  it('says Rule 0 would lift a refusal only where it would: a not-legal LAND asked to lead is refused either way', () => {
    const digitalLand = frozen({ ...URBORG, id: 'arena-land', oracleId: 'arena-land', legalCommander: 'not_legal', digital: true, games: ['arena'] });
    // For a seat in the ninety-nine Rule 0 is the way in, and the refusal says so.
    expect(admitCard(digitalLand, roomOf()).waivable).toBe(true);
    // To lead, it is not: under Rule 0 a land still cannot.
    const lead = admitCard(digitalLand, roomOf(), { as: 'commander' });
    expect(lead).toEqual({ ...REFUSED, code: 'illegal', reason: 'Urborg, Tomb of Yawgmoth is an Arena-only card — not legal in Commander.' });
    expect(admitCard(digitalLand, tableOf(), { as: 'commander' }).code).toBe('not-a-commander');
    // Nor beside a commander that chooses no Background.
    expect(admitCard(TASHA, roomOf({ commander: MEREN }), { as: 'background' }).waivable).toBeUndefined();
  });

  it('does not take a conspiracy or a sheet of stickers for a card of a deck, whatever the table agrees', () => {
    const conspiracy = frozen({ ...LOTUS, id: 'backup-plan', oracleId: 'backup-plan', name: 'Backup Plan', frontName: 'Backup Plan', typeLine: 'Conspiracy' });
    expect(admitCard(conspiracy, roomOf())).toEqual({ ...REFUSED, code: 'illegal', reason: 'Backup Plan is not a card a deck can hold.' });
    expect(admitCard(conspiracy, tableOf()).ok).toBe(false);
    const stickers = frozen({ ...conspiracy, id: 'stickers', oracleId: 'stickers', name: 'Cool Fluffy Loxodon', frontName: 'Cool Fluffy Loxodon', typeLine: 'Stickers', legalCommander: 'not_legal' });
    expect(admitCard(stickers, tableOf()).ok).toBe(false);
    // Real cards whose type lines only resemble those words are untouched.
    expect(admitCard(frozen({ ...SOL_RING, typeLine: 'Legendary Planeswalker — Jace' }), tableOf()).ok).toBe(true);
    expect(admitCard(frozen({ ...SOL_RING, typeLine: 'Creature — Human Hero' }), tableOf()).ok).toBe(true);
  });

  it('does not call a token or a scheme waivable: no table can agree a deck into holding one', () => {
    for (const thing of [TOKEN, SCHEME]) {
      const answer = admitCard(thing, roomOf());
      expect(answer).toEqual({ ...REFUSED, code: 'illegal', reason: `${thing.name} is not a card a deck can hold.` });
      expect(admitCard(thing, tableOf()).reason).toBe(`${thing.name} is not a card a deck can hold — Rule 0 or not.`);
      expect(admitCard(thing, tableOf(), { as: 'commander' }).ok).toBe(false);
    }
  });
});

describe('Rule 0 — on, the list and the lead mark a card instead of refusing it', () => {
  it('admits a banned card for the player, marked, and as no exception to the brief', () => {
    expect(admitCard(LOTUS, tableOf({ commander: MEREN }))).toEqual({ ...ADMITTED, rule0: [NOT_ON_THE_LIST] });
    // "Add anyway" is about the brief, and changes nothing here.
    expect(admitCard(LOTUS, tableOf({ commander: MEREN }), { override: true })).toEqual({ ...ADMITTED, rule0: [NOT_ON_THE_LIST] });
  });

  it('lets a guest HOLD one up — the player takes an offer or does not — and never the auto-filler', () => {
    expect(admitCard(LOTUS, tableOf({ commander: MEREN }), { source: 'guest' })).toEqual({ ...ADMITTED, rule0: [NOT_ON_THE_LIST] });
    // Refused as it always was, and not "waivable": the switch is already on.
    expect(admitCard(LOTUS, tableOf({ commander: MEREN }), { source: 'auto' }))
      .toEqual({ ...REFUSED, code: 'illegal', reason: 'Black Lotus is banned in Commander.' });
    expect(admitCard(TASHA, tableOf(), { source: 'auto', as: 'commander' }).ok).toBe(false);
  });

  it('crowns Tasha: outside the list AND not a card the rules let lead, both said, the list first', () => {
    expect(admitCard(TASHA, tableOf(), { as: 'commander' })).toEqual({ ...ADMITTED, rule0: [TASHA_LIST, TASHA_LEAD] });
    expect(admitCard(TASHA, tableOf(), { as: 'commander', source: 'guest' }).ok).toBe(true);
  });

  it('crowns any card a player could cast from the command zone, and still not a land', () => {
    expect(admitCard(STORM_CROW, tableOf(), { as: 'commander' }).rule0.map(note => note.code)).toEqual(['not-a-commander']);
    expect(admitCard(SOL_RING, tableOf(), { as: 'commander' }).ok).toBe(true);
    expect(admitCard(AGENT, tableOf(), { as: 'commander' }).ok).toBe(true);
    expect(admitCard(GRISELBRAND, tableOf(), { as: 'commander' }).rule0.map(note => note.code)).toEqual(['illegal']);
    for (const land of [URBORG, SWAMP]) {
      expect(admitCard(land, tableOf(), { as: 'commander' })).toEqual({
        ...REFUSED, code: 'not-a-commander',
        reason: `${land.name} is a land — nothing casts a land from the command zone, so it cannot lead even under Rule 0.`
      });
    }
  });

  it('says nothing of an ordinary card: the answer is exactly what it was', () => {
    expect(admitCard(SOL_RING, tableOf({ commander: MEREN }))).toEqual(ADMITTED);
    expect(admitCard(MEREN, tableOf(), { as: 'commander' })).toEqual(ADMITTED);
    expect(admitCard(SOL_RING, tableOf({ commander: MEREN }), { source: 'guest' })).toEqual(ADMITTED);
  });

  it('leaves the Background\'s place as strict as it was', () => {
    const answer = admitCard(AGENT, tableOf({ commander: TASHA }), { as: 'background' });
    expect(answer.ok).toBe(false);
    expect(answer.code).toBe('not-a-background');
    expect(answer.waivable).toBeUndefined();
  });
});

describe('Rule 0 — what the table was NOT asked about still binds everyone', () => {
  it('holds a Rule 0 card to the commander\'s colours', () => {
    // Tasha is blue-black; Meren's deck is black-green.
    const answer = admitCard(TASHA, tableOf({ commander: MEREN }));
    expect(answer).toEqual({
      ...REFUSED, code: 'identity',
      reason: 'Tasha, Unholy Archmage is blue-black — outside Meren of Clan Nel Toth\'s black-green identity.'
    });
    // And a deck Tasha leads holds its ninety-nine to HER colours.
    expect(admitCard(card('Llanowar Elves'), tableOf({ commander: TASHA })).code).toBe('identity');
    expect(admitCard(LOTUS, tableOf({ commander: TASHA })).ok).toBe(true);
  });

  it('holds a Rule 0 card to one copy and to a hundred cards', () => {
    expect(admitCard(LOTUS, tableOf({ commander: MEREN, main: [LOTUS] })).code).toBe('singleton');
    const full = tableOf({ commander: MEREN, main: [[SWAMP, 99]] });
    expect(admitCard(LOTUS, full).code).toBe('full');
  });

  it('holds a Rule 0 card to the brief: the player may add it anyway, a guest may not offer it', () => {
    const cheap = [rule('perCard', { max: 1 })];
    const asked = admitCard(GRISELBRAND, tableOf({ commander: MEREN, rules: cheap }));
    expect(asked.ok).toBe(false);
    expect(asked.code).toBe('perCard');
    expect(asked.overridable).toBe(true);
    // Still marked: the card needs the table's leave as well as the player's "anyway".
    expect(asked.rule0.map(note => note.code)).toEqual(['illegal']);
    const anyway = admitCard(GRISELBRAND, tableOf({ commander: MEREN, rules: cheap }), { override: true });
    expect(anyway).toEqual({ ok: true, exception: ['perCard'], pending: [], rule0: [outsideFormat(GRISELBRAND)] });
    const guest = admitCard(GRISELBRAND, tableOf({ commander: MEREN, rules: cheap }), { source: 'guest' });
    expect(guest.ok).toBe(false);
    expect(guest.overridable).toBe(false);
  });

  it('cannot check a price nobody quotes: an Arena card under a price rule is pending for the player, refused for a guest', () => {
    const cheap = [rule('perCard', { max: 1 })];
    expect(TASHA.usd).toBeNull();
    const mine = admitCard(TASHA, tableOf({ rules: cheap }));
    expect(mine.ok).toBe(true);
    expect(mine.pending).toEqual(['perCard']);
    expect(admitCard(TASHA, tableOf({ rules: cheap }), { source: 'guest' }).code).toBe('unverified');
  });
});

describe('Rule 0 — the deck', () => {
  it('lists the cards that are in by the table\'s leave, the commander first, read off the deck', () => {
    const room = tableOf({ commander: TASHA, main: [SOL_RING, LOTUS, [SWAMP, 5]] });
    expect(ruleZeroCards(room).map(one => [one.card.name, one.slot, one.notes.map(note => note.code)])).toEqual([
      ['Tasha, Unholy Archmage', 'commander', ['illegal', 'not-a-commander']],
      ['Black Lotus', 'main', ['illegal']]
    ]);
    expect(ruleZeroCards(tableOf({ commander: MEREN, main: [SOL_RING] }))).toEqual([]);
    // The list is a fact about the deck, whatever the switch says.
    expect(ruleZeroCards(roomOf({ commander: MEREN, main: [LOTUS] }))).toHaveLength(1);
  });

  it('does not sweep a Rule 0 card out of the ninety-nine while the switch is on, and does when it is off', () => {
    const main = [SOL_RING, LOTUS];
    expect(deckMisfits(tableOf({ commander: MEREN, main }))).toEqual([]);
    expect(deckMisfits(roomOf({ commander: MEREN, main }))).toEqual([{
      cardId: LOTUS.id, code: 'illegal', reason: 'Black Lotus is banned in Commander.', overridable: false, breaks: []
    }]);
    // On, the colours still sweep: Tasha in a black-green ninety-nine goes.
    expect(deckMisfits(tableOf({ commander: MEREN, main: [TASHA] })).map(one => one.code)).toEqual(['identity']);
  });
});
