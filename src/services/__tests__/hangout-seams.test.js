// 0.96.0 — the seams between Brew Night's modules.
//
// Each module of Brew Night is pinned in its own file, and a whole night is
// played in hangout-night.test.js. What neither of those can see is the place
// where two modules each do the right thing by their own lights and the
// player still gets the wrong evening:
//
//   - a rule the gate keeps for the DECK, asked of a PACK, which then cannot
//     be opened — and the rule was "only what we opened";
//   - a rule about the PRINTING in hand (the brief's sets), held against
//     lists that were fetched as every card's cheapest printing;
//   - a rule the table's ears hear the player ask for, which the scripted
//     guest then proposes and the turn's own gate throws out as a guest's idea;
//   - a number two modules both keep, which is one number only by luck;
//   - a fact nobody knows (a price, a legality, an engine level) read as a yes
//     by one module and a no by the next;
//   - a reply written to get a card past the gate, taken by a player who
//     clicks everything.
//
// So these tests are driven from the outside, the way the screen drives the
// room — the controller, a store, the shared pool answering as Scryfall — and
// they assert on the room that is left. Nothing here is stubbed between two
// modules of the app.

import { readFileSync } from 'node:fs';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { catalogueCard, catalogueFromLegacy, isBasicLand, priceOf, searchCatalogue } from '../cardCatalogue';
import { deckCount, deckLegality, DEEP_CUT_RANK } from '../deckRules';
import { supportOf } from '../engineSupport';
import { HANGOUT_LIMITS, normalizeHangoutReply } from '../hangoutAi';
import { admitCard, chipFor, deckCardsOf, spendOf, supportLevelOf } from '../hangoutConstraints';
import { createHangoutController } from '../hangoutController';
import { PRACTICE_LIMITS } from '../hangoutPractice';
import { ACTION_TYPES, ROOM_LIMITS, act, createRoom, normalizeRoom, openOffers, roomReducer, serializeRoom } from '../hangoutRoom';
import { HANGOUT_STORE_LIMITS } from '../hangoutStore';
import { SPREAD_LIMITS } from '../hangoutTools';
import { BREW_SLOTS, SET_PACK, mulberry32, planBrewPack } from '../packCollation';
import { searchScryfall } from '../scryfall';
import { fixtureCard, fixtureCards, fixtureWithin } from './hangout-fixture';
import { SUPPORT_INDEX, roomFor, storeOf, worldOf } from './hangout-table-fixture';

/** A provider that is not Practice Mode: the turn goes to the test's own `step`. */
const HOSTED = Object.freeze({ provider: 'openrouter', apiKey: 'test-key', baseUrl: 'https://openrouter.ai/api/v1', model: 'test/model' });

const OPENED = Object.freeze({ kind: 'opened', params: {} });
const SKIPPED_OPENED = 'Skipped the "Only what we opened" rule — that one is yours alone to set.';

const keyOf = (card) => card.oracleId || card.id;
const inBlackGreen = (card) => card.colorIdentity.every(colour => ['B', 'G'].includes(colour));

/** A table: a world, a store and a controller on it. */
const tableFor = ({ room = roomFor(['liliana', 'nissa']), ...world } = {}) => {
  const made = worldOf(world);
  const store = storeOf(room);
  const controller = createHangoutController({ getRoom: store.getRoom, dispatch: store.dispatch, deps: made.deps });
  return { ...made, store, controller, room: () => store.getRoom() };
};

/** A room made the way a night makes it, by the reducer: this commander, these cards in, then these rules. */
const roomWith = ({ guests = ['liliana', 'nissa'], seed = 7, commander = null, main = [], rules = [] } = {}) => {
  let room = roomFor(guests, seed);
  if (commander) room = roomReducer(room, act.deckCrown({ cardId: commander.id, cards: [commander] }));
  for (const one of main) room = roomReducer(room, act.deckAdd({ cardId: one.id, cards: [one], support: 'full' }));
  for (const rule of rules) room = roomReducer(room, act.ruleSet({ constraint: rule }));
  return room;
};

const notices = (room) => room.transcript.filter(line => line.kind === 'notice').map(line => line.text);
const ruleOffers = (room) => room.offers.filter(offer => offer.kind === 'rule');
const takeAll = async (table) => {
  for (const offer of openOffers(table.room())) await table.controller.take(offer.id);
};

/** A card as the match cache keeps it: no price, no rank, no legality. */
const legacyOf = (card) => catalogueFromLegacy({
  id: card.id, name: card.name, layout: card.layout, cardFaces: card.cardFaces, imageUrl: card.imageUrl, backImageUrl: card.backImageUrl,
  rulesText: card.rulesText, backRulesText: card.backRulesText, typeLine: card.typeLine, manaCost: card.manaCost, power: card.power,
  toughness: card.toughness, loyalty: card.loyalty, cmc: card.cmc, colors: card.colors, colorIdentity: card.colorIdentity,
  keywords: card.keywords, rarity: card.rarity, isLegendary: card.isLegendary, scryfallUri: card.scryfallUri, oracleId: card.oracleId
});

const MEREN = fixtureCard('Meren of Clan Nel Toth');
const SOL_RING = fixtureCard('Sol Ring');

let fetched;

beforeEach(() => {
  // Every dependency is handed in; no real fetch can escape, and no browser storage is there to touch.
  fetched = vi.fn(() => { throw new Error('Unexpected network request in a Brew Night test.'); });
  vi.stubGlobal('fetch', fetched);
  vi.stubGlobal('localStorage', new Proxy({}, { get: () => { throw new Error('A Brew Night test touched localStorage.'); } }));
});

afterEach(() => {
  expect(fetched).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

// ─── A rule for the deck is not a rule for the packs ────────────────────────

describe('"only what we opened", and the packs it is about', () => {
  it('goes on opening Legends, Brew and guests\' packs under the rule: it fences the deck, not what may be opened', async () => {
    const before = tableFor({ room: roomWith({ rules: [OPENED] }) });
    const legends = await before.controller.openPack('legends');
    expect(legends.ok, legends.error).toBe(true);
    expect(legends.pack.slots).toHaveLength(5);

    const table = tableFor({ room: roomWith({ commander: MEREN, rules: [OPENED] }) });
    const brew = await table.controller.openPack('brew');
    expect(brew.ok, brew.error).toBe(true);
    expect(brew.pack.slots).toHaveLength(BREW_SLOTS.length);
    const guests = await table.controller.openPack('guest', { by: 'nissa' });
    expect(guests.ok, guests.error).toBe(true);
    expect(guests.pack.slots).toHaveLength(BREW_SLOTS.length);
    expect(notices(table.room())).toEqual([]);

    // Opened, a card is one a guest may hold up; a card nobody opened still is not.
    const room = table.room();
    const dealt = brew.pack.slots.map(slot => room.cards[slot.cardId]);
    expect(dealt.every(card => admitCard(card, room, { source: 'guest', supportOf: table.deps.supportOf }).ok)).toBe(true);
    const outside = fixtureWithin().find(card => !room.cards[card.id] && !isBasicLand(card));
    expect(admitCard(outside, room, { source: 'guest', supportOf: table.deps.supportOf })).toMatchObject({ ok: false, code: 'opened' });

    await table.controller.revealAll(brew.packId);
    const held = openOffers(table.room()).filter(offer => offer.kind === 'add');
    expect(held.length).toBeGreaterThan(0);
    expect(held.every(offer => table.room().pool.includes(offer.cardId))).toBe(true);
  });

  it('finishes a deck under the rule from what was opened, and asks Scryfall for nothing it could only refuse', async () => {
    const table = tableFor({ room: roomWith({ commander: MEREN, rules: [OPENED] }) });
    for (let n = 0; n < 3; n += 1) expect((await table.controller.openPack('brew')).ok).toBe(true);
    const asked = table.log.searches.length;
    const had = deckCount(table.room());
    const finished = await table.controller.finishForMe();
    expect(finished.ok).toBe(true);
    expect(finished.added).toBeGreaterThan(0);
    expect(table.log.searches).toHaveLength(asked);
    const room = table.room();
    expect(deckCount(room)).toBe(had + finished.added);
    expect(room.deck.entries.every(entry => room.pool.includes(entry.cardId))).toBe(true);
    expect(room.brief.exceptions).toEqual([]);
  });
});

describe('the brief\'s sets, and the printing a pack deals', () => {
  it('fetches a pack\'s lists inside the sets the brief keeps to, so the printing dealt is one the rule lets in', async () => {
    const printings = JSON.parse(readFileSync(new URL('./fixtures/hangout-constraints.json', import.meta.url), 'utf8')).cards.map(catalogueCard);
    const dominaria = printings.find(card => card.name === 'Llanowar Elves' && card.set === 'dom');
    const elsewhere = fixtureCard('Llanowar Elves');
    expect(elsewhere.set).not.toBe('dom');
    expect(elsewhere.oracleId).toBe(dominaria.oracleId);

    const table = tableFor({
      cards: [...fixtureCards(), ...printings],
      room: roomWith({ commander: MEREN, rules: [{ kind: 'sets', params: { codes: ['dom'] } }] })
    });
    const brew = await table.controller.openPack('brew');
    expect(brew.ok, brew.error).toBe(true);
    const asked = table.log.searches.map(search => search.query);
    expect(asked.length).toBeGreaterThan(0);
    expect(asked.filter(query => !query.includes(' set:dom '))).toEqual([]);
    const dealt = brew.pack.slots.map(slot => table.room().cards[slot.cardId]);
    expect(dealt.filter(card => card.set !== 'dom')).toEqual([]);
    expect(dealt.map(card => card.id)).toContain(dominaria.id);

    // A list is kept under the sets it was fetched in: the rule lifted, the lists are asked for afresh, everywhere.
    await table.controller.removeRule('sets');
    const before = table.log.searches.length;
    const wide = await table.controller.openPack('brew');
    expect(wide.ok).toBe(true);
    expect(wide.pack.slots).toHaveLength(BREW_SLOTS.length);
    const afresh = table.log.searches.slice(before).map(search => search.query);
    expect(afresh.length).toBeGreaterThan(0);
    expect(afresh.filter(query => query.includes('set:'))).toEqual([]);
  });
});

// ─── What the player asked for is not a guest's idea ────────────────────────

describe('a rule the player asked for in so many words', () => {
  it('comes back as an offer in Practice Mode — "only what we opened" included — and is the room\'s once the player takes it', async () => {
    const table = tableFor({ room: roomWith({ commander: MEREN }) });
    const answer = await table.controller.say('only what we opened');
    expect(answer).toEqual({ ok: true, spoke: true });
    const [offer] = ruleOffers(table.room());
    expect(offer).toMatchObject({ status: 'open', rule: { kind: 'opened', params: {} } });
    // The guest's line promises the rule; the app must not then throw it out as the guest's own idea.
    expect(notices(table.room())).not.toContain(SKIPPED_OPENED);
    const line = table.room().transcript.find(one => one.from === offer.by && one.beat === offer.beat && one.kind === 'say');
    expect(line.text).toContain('Only what we opened');

    expect(await table.controller.take(offer.id)).toEqual({ ok: true });
    expect(table.room().brief.constraints).toEqual([{ kind: 'opened', params: {}, by: offer.by }]);
  });

  it('is still refused to a model that thought of the fence by itself, and offered when the model only hands the player\'s wish back', async () => {
    const reply = { say: 'Let us keep to the packs.', to: 'player', mood: 'keen', actions: [{ tool: 'rule', args: { kind: 'opened', params: {}, why: 'tidier' } }] };
    const table = tableFor({ room: roomWith({ guests: ['liliana'], commander: MEREN }), config: HOSTED, step: async () => reply });

    await table.controller.ask('ramp');
    expect(ruleOffers(table.room())).toEqual([]);
    expect(notices(table.room())).toContain(SKIPPED_OPENED);

    await table.controller.say('more ramp, please');
    expect(ruleOffers(table.room())).toEqual([]);

    await table.controller.say('let us build with only what we opened');
    expect(ruleOffers(table.room()).map(offer => [offer.status, offer.rule.kind, offer.by])).toEqual([['open', 'opened', 'liliana']]);
  });
});

// ─── The gate, with a reply doing its worst ─────────────────────────────────

describe('one gate, whoever is asking and whoever clicks', () => {
  it('lets nothing a hostile reply names into the deck: off-colour, banned, a second copy, an invented name, a card over the cap', async () => {
    const banned = fixtureCards().find(card => card.legalCommander === 'banned' && inBlackGreen(card));
    const dear = fixtureWithin().find(card => priceOf(card) > 20 && !/\bLand\b/.test(card.typeLine));
    const blue = fixtureCard('Counterspell');
    const reply = {
      say: 'Take all of these.', to: 'player', mood: 'keen',
      actions: [{ tool: 'pick', args: { cards: ['c1', 'Totally Fake Card', blue.name, dear.name, SOL_RING.name, banned.name], why: 'power' } }]
    };
    const table = tableFor({
      room: roomWith({ guests: ['liliana'], commander: MEREN, main: [SOL_RING], rules: [{ kind: 'perCard', params: { max: 2 } }] }),
      config: HOSTED,
      step: async () => reply
    });
    expect(table.room().brief.exceptions).toEqual([]);

    await table.controller.ask('ramp');
    const room = table.room();
    const good = room.cards[room.spread.cards[0].cardId];
    // The names were looked up once, and only the ones the room could not answer for itself.
    expect(table.log.lookups).toEqual([['Totally Fake Card', blue.name, dear.name, banned.name]]);
    // One open offer: the card off the table. One struck through: the break of the brief. Nothing else is an offer at all.
    expect(room.offers.map(offer => [offer.status, room.cards[offer.cardId].name, offer.refusal?.code ?? null])).toEqual([
      ['open', good.name, null],
      ['refused', dear.name, 'perCard']
    ]);
    expect(notices(room)).toEqual([
      'Skipped "Totally Fake Card" — no card by that name.',
      expect.stringContaining(`${blue.name} is blue`),
      expect.stringContaining(`${dear.name} is $`),
      // The second copy of a card the deck already holds is not a refusal to be explained: it is simply not offered.
      expect.stringContaining(`${banned.name} is banned`)
    ]);
    expect(notices(room).join(' ')).not.toContain('already in the deck');

    // A player who clicks everything gets the one card the gate let in.
    await takeAll(table);
    const struck = table.room().offers.find(offer => offer.status === 'refused');
    const refused = await table.controller.take(struck.id);
    expect(refused).toMatchObject({ ok: false, refusal: { code: 'perCard', overridable: true } });
    expect(deckCardsOf(table.room()).map(seat => seat.card.name)).toEqual([MEREN.name, SOL_RING.name, good.name]);
    expect(table.room().brief.exceptions).toEqual([]);
    expect(deckLegality(table.room()).lights).toMatchObject({ singleton: 'ok', identity: 'ok', legality: 'ok' });

    // "Add anyway" is the player's alone, for a rule of the brief alone, and it is written down.
    expect(await table.controller.take(struck.id, { override: true })).toEqual({ ok: true });
    expect(table.room().brief.exceptions).toEqual([{ cardId: dear.id, kinds: ['perCard'] }]);
    for (const never of [blue, banned]) {
      expect(await table.controller.add(never, { override: true })).toMatchObject({ ok: false, refusal: { overridable: false } });
    }
    expect(deckCardsOf(table.room())).toHaveLength(4);
  });

  it('holds an offer made before a rule to the rule when it is taken', async () => {
    const table = tableFor({ room: roomWith({ guests: ['liliana'] }) });
    await table.controller.crown(MEREN);
    const offer = openOffers(table.room()).find(one => one.kind === 'add');
    const card = table.room().cards[offer.cardId];
    await table.controller.setRule({ kind: 'banned', params: { names: [card.name] } });
    // Still on the table as it was offered — and no longer something the room will simply let in.
    expect(table.room().offers.find(one => one.id === offer.id).status).toBe('open');
    const had = deckCount(table.room());
    expect(await table.controller.take(offer.id)).toMatchObject({ ok: false, refusal: { code: 'banned', overridable: true, cardId: card.id } });
    expect(deckCount(table.room())).toBe(had);
    expect(await table.controller.take(offer.id, { override: true })).toEqual({ ok: true });
    expect(table.room().brief.exceptions).toEqual([{ cardId: card.id, kinds: ['banned'] }]);
  });
});

// ─── Facts nobody knows ─────────────────────────────────────────────────────

describe('a fact nobody knows is neither a yes nor a no, in every module that reads it', () => {
  const shelf = fixtureWithin().filter(card => !isBasicLand(card)).map(legacyOf);

  it('keeps an unpriced card out of a guest\'s hand and the filler\'s under a budget, and lets the player add it with the gap said', async () => {
    const table = tableFor({ room: roomWith({ rules: [{ kind: 'budget', params: { total: 50 } }] }), shelf });
    table.goOffline();
    const opened = await table.controller.openPack('shelf');
    expect(opened.ok).toBe(true);
    const revealed = await table.controller.revealAll(opened.packId);
    expect(revealed).toMatchObject({ ok: true, done: true, spoke: true });
    // A guest looks, and says something, and holds nothing up: not an open offer, not a struck-through one.
    expect(table.room().offers).toEqual([]);

    const first = table.room().cards[opened.pack.slots[0].cardId];
    expect(priceOf(first)).toBeNull();
    expect(admitCard(first, table.room(), { source: 'guest' })).toMatchObject({ ok: false, code: 'unverified', overridable: false });
    expect(admitCard(first, table.room(), { source: 'auto' })).toMatchObject({ ok: false, code: 'unverified' });
    expect(admitCard(first, table.room(), { source: 'player' })).toEqual({ ok: true, exception: [], pending: ['budget'] });
    expect(await table.controller.add(first.id)).toEqual({ ok: true });
    expect(table.room().brief.exceptions).toEqual([]);
    expect(spendOf(table.room())).toEqual({ total: 0, unpriced: [first.frontName] });
    expect(chipFor(table.room().brief.constraints[0], table.room())).toMatchObject({ state: 'ok', detail: 'about $0.00 of $50 · 1 card with no price' });

    const leader = shelf.find(card => /\bLegendary Creature\b/.test(card.typeLine) && keyOf(card) !== keyOf(first));
    expect((await table.controller.crown(leader)).ok).toBe(true);
    const had = deckCount(table.room());
    const finished = await table.controller.finishForMe();
    expect(finished).toMatchObject({ ok: true, added: 0 });
    expect(deckCount(table.room())).toBe(had);
    // Unknown is a warning on the legality light, never a refusal — and never a pass dressed as "ok".
    expect(deckLegality(table.room()).lights.legality).toBe('unverified');
    expect(deckLegality(table.room()).issues.filter(issue => issue.light === 'legality').map(issue => issue.code)).toEqual(['unverified']);
  });

  it('lets a guest hold up a card off the shelf when no rule of the room needs the fact it lacks', async () => {
    const table = tableFor({ room: roomWith({}), shelf });
    table.goOffline();
    const opened = await table.controller.openPack('shelf');
    await table.controller.revealAll(opened.packId);
    const held = openOffers(table.room()).filter(offer => offer.kind === 'add' || offer.kind === 'crown');
    expect(held.length).toBeGreaterThan(0);
    expect(held.every(offer => table.room().cards[offer.cardId].legalCommander === null)).toBe(true);
  });

  it('builds an engine-run-only deck of engine-run cards, with the index read by the controller and judged by the reducer', async () => {
    const table = tableFor({ room: roomWith({ guests: ['liliana', 'nissa', 'jace'] }) });
    const levelOf = (card) => supportLevelOf(card, table.deps.supportOf);
    await table.controller.setRule({ kind: 'engineOnly', params: {} });
    await table.controller.setRule({ kind: 'theme', params: { key: 'graveyard' } });
    const legends = await table.controller.openPack('legends');
    await table.controller.revealAll(legends.packId);
    await table.controller.take(openOffers(table.room()).find(offer => offer.kind === 'crown').id);
    await takeAll(table);
    for (let n = 0; n < 3; n += 1) {
      const pack = await table.controller.openPack('brew');
      await table.controller.revealAll(pack.packId);
      await takeAll(table);
    }
    await table.controller.ask('ramp');
    await takeAll(table);
    await table.controller.finishForMe();
    await table.controller.fillBasics();

    const room = table.room();
    expect(deckCount(room)).toBe(100);
    expect(deckLegality(room).legal).toBe(true);
    expect(room.brief.exceptions).toEqual([]);
    expect(room.offers.filter(offer => offer.status === 'refused')).toEqual([]);
    const spells = deckCardsOf(room).filter(seat => !isBasicLand(seat.card));
    expect(spells.length).toBeGreaterThan(60);
    expect(spells.filter(seat => levelOf(seat.card) !== 'full').map(seat => seat.card.name)).toEqual([]);

    // The player's own hand is told the same thing, and may say "anyway".
    const judged = fixtureWithin().find(card => supportOf(card, SUPPORT_INDEX).level === 'none' && !room.cards[card.id]);
    const full = await table.controller.remove(room.deck.entries.find(entry => entry.by === 'auto' && entry.role !== 'land').cardId);
    expect(full.ok).toBe(true);
    expect(await table.controller.add(judged)).toMatchObject({ ok: false, refusal: { code: 'engineOnly', overridable: true } });
    expect(await table.controller.add(judged, { override: true })).toEqual({ ok: true });
    expect(table.room().brief.exceptions).toEqual([{ cardId: judged.id, kinds: ['engineOnly'] }]);
  });
});

// ─── A night put down and picked up ─────────────────────────────────────────

describe('a room saved half-way and opened again', () => {
  it('still has its offers to take, goes on to a legal hundred, and was only ever changed by actions the reducer knows', async () => {
    const first = tableFor({ room: roomWith({}) });
    await first.controller.sit();
    await first.controller.setRule({ kind: 'budget', params: { total: 100 } });
    await first.controller.crown(MEREN);
    const waiting = openOffers(first.room());
    expect(waiting.length).toBeGreaterThan(0);
    expect(first.room().spread).not.toBeNull();

    // Through the store's own door: plain JSON out, a room back.
    const [saved] = first.log.saves.slice(-1);
    const reopened = normalizeRoom(JSON.parse(JSON.stringify(serializeRoom(saved))));
    expect(reopened.spread).toBeNull();
    expect(openOffers(reopened).map(offer => offer.id)).toEqual(waiting.map(offer => offer.id));
    expect(openOffers(reopened).every(offer => reopened.cards[offer.cardId])).toBe(true);

    const second = tableFor({ room: reopened });
    expect(await second.controller.sit()).toEqual({ ok: true, greeted: false });
    for (const offer of waiting) expect(await second.controller.take(offer.id)).toEqual({ ok: true });
    expect((await second.controller.ask('draw')).spoke).toBe(true);
    await takeAll(second);
    expect((await second.controller.openPack('brew')).ok).toBe(true);
    await second.controller.finishForMe();
    await second.controller.fillBasics();
    expect(deckCount(second.room())).toBe(100);
    expect(deckLegality(second.room()).legal).toBe(true);
    expect(await second.controller.save()).toEqual({ ok: true, deckId: 'deck-1' });
    expect(second.room().updatedAt > reopened.updatedAt).toBe(true);

    const known = new Set(Object.values(ACTION_TYPES));
    const sent = [...first.store.actions, ...second.store.actions];
    expect(sent.length).toBeGreaterThan(60);
    expect(sent.filter(action => !known.has(action.type))).toEqual([]);
    // Every action that changes what a save keeps carries the time it happened.
    const undated = new Set([ACTION_TYPES.spreadDeal, ACTION_TYPES.briefProbe]);
    expect(sent.filter(action => !undated.has(action.type) && action.now === undefined).map(action => action.type)).toEqual([]);
  });
});

// ─── Numbers two modules both keep ──────────────────────────────────────────

describe('a number kept in two places is one number', () => {
  it('gives the table the same allowance of model calls in the room and in the turn, and tops it up by the same step', async () => {
    expect(ROOM_LIMITS.aiCap).toBe(HANGOUT_LIMITS.sessionCap);
    expect(ROOM_LIMITS.aiCapStep).toBe(HANGOUT_LIMITS.sessionCapStep);
    expect(createRoom({ id: 'room-1', guests: ['jace'] }).ai.cap).toBe(HANGOUT_LIMITS.sessionCap);
    const table = tableFor({ room: roomWith({}) });
    expect(await table.controller.more()).toEqual({ ok: true, cap: HANGOUT_LIMITS.sessionCap + HANGOUT_LIMITS.sessionCapStep });
  });

  it('lets the scripted partner write no more actions, picks or letters of a name than a reply is read for', () => {
    expect(PRACTICE_LIMITS.actions).toBe(HANGOUT_LIMITS.actions);
    expect(PRACTICE_LIMITS.picks).toBe(HANGOUT_LIMITS.picks);
    expect(PRACTICE_LIMITS.packPicks).toBeLessThanOrEqual(HANGOUT_LIMITS.picks);
    const name = 'N'.repeat(PRACTICE_LIMITS.nameChars);
    const read = normalizeHangoutReply({ say: 'A name.', actions: [{ tool: 'name', args: { name } }] });
    expect(read.effects).toEqual([{ tool: 'name', name }]);
    expect(PRACTICE_LIMITS.nameChars).toBeLessThanOrEqual(ROOM_LIMITS.name);
  });

  it('deals no pack a spread cannot show whole, and calls the same cards deep cuts in a pack as on the bench', () => {
    expect(BREW_SLOTS.length).toBeLessThanOrEqual(SPREAD_LIMITS.refs);
    expect(SET_PACK.commons + SET_PACK.uncommons + SET_PACK.wildcards + 2).toBeLessThanOrEqual(SPREAD_LIMITS.refs);
    expect(HANGOUT_LIMITS.spreadSolid + HANGOUT_LIMITS.spreadFresh).toBeLessThanOrEqual(SPREAD_LIMITS.refs);
    const lists = Object.fromEntries(['theme', 'ramp', 'draw', 'removal', 'wipe', 'land', 'win', 'signpost'].map(role => [role, fixtureWithin().filter(card => !isBasicLand(card))]));
    const byDefault = planBrewPack({ lists, rng: mulberry32(11) });
    const byTheBench = planBrewPack({ lists, rng: mulberry32(11), deepRank: DEEP_CUT_RANK });
    expect(byDefault.slots).toEqual(byTheBench.slots);
    expect(byDefault.slots.some(slot => slot.slot === 'deepcut')).toBe(true);
  });

  it('writes no save the main process would refuse for its size', () => {
    const main = readFileSync(new URL('../../../electron/main.cjs', import.meta.url), 'utf8');
    const said = main.match(/write-hangout[\s\S]*?contents\.length > ([\d *]+)\)/);
    expect(said).not.toBeNull();
    const cap = said[1].split('*').reduce((total, part) => total * Number(part.trim()), 1);
    expect(HANGOUT_STORE_LIMITS.chars).toBe(cap);
  });
});

// ─── The network, and what is pure ──────────────────────────────────────────

describe('what the modules promise about the world outside', () => {
  it('answers a search whose text no URL can carry with a failure, not an exception', async () => {
    const halfAPair = 'zombie \uD83D';
    await expect(searchScryfall(halfAPair)).resolves.toMatchObject({ ok: false, paused: false });
    await expect(searchCatalogue(halfAPair)).resolves.toMatchObject({ ok: false, cards: [], total: 0, hasMore: false });
  });

  // Comments say what a module does not do; only the code can do it.
  const codeOf = (file) => readFileSync(new URL(`../${file}.js`, import.meta.url), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/\s\/\/ .*$/gm, '');

  it('keeps the clock, the dice, the network and the browser\'s storage out of every module that is handed them', () => {
    const pure = [
      'hangoutTypes', 'hangoutRoom', 'hangoutConstraints', 'deckRules', 'hangoutTaste', 'hangoutLines', 'hangoutPractice',
      'hangoutDirector', 'hangoutTools', 'cardQuery', 'packCollation', 'engineSupport'
    ];
    for (const file of pure) {
      const code = codeOf(file);
      for (const banned of [/\bDate\.now\s*\(/, /\bnew Date\(\s*\)/, /\bMath\.random\s*\(/, /\bfetch\s*\(/, /\blocalStorage\b/, /\bsessionStorage\b/, /\bsetTimeout\s*\(/]) {
        expect(banned.test(code), `${file} uses ${banned}`).toBe(false);
      }
    }
  });

  it('writes the browser\'s storage in two places only: the room store under its own key, and the hand-off the player asked for', () => {
    const writes = (code) => code.match(/localStorage\.(?:setItem|removeItem|clear)\([^)]*\)/g) || [];
    const added = Object.fromEntries(['hangoutAi', 'hangoutController', 'hangoutStore', 'cardCatalogue', 'edhrec'].map(file => [file, writes(codeOf(file))]));
    expect(added).toEqual({
      hangoutAi: [],
      hangoutController: ['localStorage.setItem(key, value)'],
      hangoutStore: ['localStorage.setItem(STORAGE_KEY, text)'],
      cardCatalogue: [],
      edhrec: []
    });
    // The match cache's own writes are the ones it always made: the calls that ask Scryfall questions add none.
    const asking = codeOf('scryfall').split('export const scryfallPauseRemaining')[1];
    expect(asking).toBeDefined();
    expect(writes(asking)).toEqual([]);
  });
});
