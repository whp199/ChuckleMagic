// 0.96.0 — the card catalogue: Brew Night's questions to Scryfall, and what
// the session remembers of the answers.
//
// Two modules are under test here, because at the network one cannot be told
// from the other: the calls scryfall.js gained on its EXISTING queue (the
// two-a-second gate, a request called off before it is sent, the rate-limit
// pause, the picture names after the 2027 rename) and the memory
// cardCatalogue.js builds on top of them (the registry, the page cache, exact
// names, the booster sets and their pools, the shelf).
//
// Timings are pinned the way scryfall-rate-limit.test.js pins the older
// calls: fake timers, and every request logged with the millisecond it fired
// on. That file is not touched and still passes — the older calls' timings
// are part of what this release promised not to move.
//
// The cards are real. Most come from the shared Brew Night pool; five
// printings of one card and twenty rows of the set list are this file's own
// (fixtures/hangout-catalogue.json), copied from Scryfall's answers, not
// typed. The stand-in for /cards/collection below behaves as the endpoint was
// measured to on 2026-11-27, including the one thing it will not do.

import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseDecklist } from '../decklist';
import { PRESETS } from '../presetDecks';
import { fixtureRaw } from './hangout-fixture';

const OWN = JSON.parse(readFileSync(new URL('./fixtures/hangout-catalogue.json', import.meta.url), 'utf8'));

const START = Date.parse('2026-01-01T00:00:00Z');

const raw = (name) => {
  const card = fixtureRaw().find(c => c.name === name || c.name.split(' // ')[0] === name);
  if (!card) throw new Error(`The Brew Night fixture has no card named "${name}".`);
  return card;
};
const oneFaced = () => fixtureRaw().filter(card => !card.card_faces);
const inSet = (code) => fixtureRaw().filter(card => card.set === code);

const reply = (status, data = {}, retryAfter) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: (name) => name.toLowerCase() === 'retry-after' ? retryAfter ?? null : null },
  json: async () => data,
});
const listOf = (cards, extra = {}) =>
  reply(200, { object: 'list', total_cards: cards.length, has_more: false, data: cards, ...extra });
const pagedOver = (cards, size) => (url) => {
  const page = Number(new URL(url).searchParams.get('page'));
  return listOf(cards.slice((page - 1) * size, page * size), { total_cards: cards.length, has_more: page * size < cards.length });
};

// /cards/collection as measured: a name finds a card by EITHER face, whatever
// its case or accents, and the full "Front // Back" name finds nothing.
const plain = (name) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const collectionOver = (pool) => (url, init) => {
  const data = [];
  const not_found = [];
  JSON.parse(init.body).identifiers.forEach(identifier => {
    const hit = pool.find(card => (card.card_faces ? card.card_faces.map(face => face.name) : [card.name])
      .some(name => plain(name) === plain(identifier.name)));
    if (hit) data.push(hit);
    else not_found.push(identifier);
  });
  return reply(200, { object: 'list', not_found, data });
};

const cacheKey = (name) => 'scryfall_card_v3_' + name.toLowerCase().replace(/[^a-z0-9]/g, '');
const param = (call, name) => new URL(call.url).searchParams.get(name);
const identifiersOf = (call) => JSON.parse(call.init.body).identifiers.map(identifier => identifier.name);

let scry;
let cat;
let fetchMock;
let calls;
let cache;
let reads;
let writes;

beforeEach(async () => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
  vi.resetModules();
  cache = new Map();
  reads = [];
  writes = [];
  vi.stubGlobal('localStorage', {
    getItem: (key) => { reads.push(key); return cache.get(key) ?? null; },
    setItem: (key, value) => { writes.push(key); cache.set(key, value); },
    removeItem: (key) => { writes.push(key); cache.delete(key); },
  });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  calls = [];
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', (url, init) => {
    calls.push({ url, init, at: Date.now() - START });
    return fetchMock(url, init);
  });
  // Every test supplies an explicit network result; no real fetch can escape.
  fetchMock.mockImplementation(() => { throw new Error('Unexpected mocked request'); });
  scry = await import('../scryfall');
  cat = await import('../cardCatalogue');
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const finish = async (pending) => {
  await vi.runAllTimersAsync();
  return pending;
};
const times = () => calls.map(call => call.at);

describe('a Scryfall search on the shared queue', () => {
  it('asks /cards/search for the query, order, unique and page, and hands back the raw cards', async () => {
    const elves = [raw('Llanowar Elves'), raw('Elvish Mystic')];
    fetchMock.mockResolvedValue(listOf(elves, { total_cards: 412, has_more: true }));
    const result = await finish(scry.searchScryfall('legal:commander t:elf id<=bg', { order: 'usd', unique: 'prints', page: 3 }));
    expect(result).toEqual({ ok: true, cards: elves, total: 412, hasMore: true });
    expect(calls).toHaveLength(1);
    expect(calls[0].url.startsWith('https://api.scryfall.com/cards/search?q=')).toBe(true);
    expect(param(calls[0], 'q')).toBe('legal:commander t:elf id<=bg');
    expect(param(calls[0], 'order')).toBe('usd');
    expect(param(calls[0], 'unique')).toBe('prints');
    expect(param(calls[0], 'page')).toBe('3');
    expect(calls[0].init.headers.Accept).toBe('application/json');
  });

  it('asks by EDHREC rank, one card per name, first page, unless told otherwise', async () => {
    fetchMock.mockResolvedValue(listOf([raw('Sol Ring')]));
    await finish(scry.searchScryfall('  otag:ramp  '));
    expect(param(calls[0], 'q')).toBe('otag:ramp');
    expect([param(calls[0], 'order'), param(calls[0], 'unique'), param(calls[0], 'page')]).toEqual(['edhrec', 'cards', '1']);
  });

  it('asks for the first page when the page it was given is not a page number', async () => {
    fetchMock.mockImplementation(() => listOf([raw('Sol Ring')]));
    for (const page of [0, -3, 'next', null, 2.7, '4']) await finish(scry.searchScryfall('otag:ramp', { page }));
    expect(calls.map(call => param(call, 'page'))).toEqual(['1', '1', '1', '1', '2', '4']);
  });

  it('reads a 404 as an answer with no cards in it, not as a failure', async () => {
    fetchMock.mockResolvedValue(reply(404, { object: 'error', code: 'not_found', status: 404 }));
    expect(await finish(scry.searchScryfall('otag:a-tag-that-was-renamed'))).toEqual({ ok: true, cards: [], total: 0, hasMore: false });
  });

  it('answers an empty question without a request', async () => {
    expect(await scry.searchScryfall('   ')).toEqual({ ok: true, cards: [], total: 0, hasMore: false });
    expect(await scry.searchScryfall(undefined)).toEqual({ ok: true, cards: [], total: 0, hasMore: false });
    expect(calls).toHaveLength(0);
  });

  it('keeps two searches half a second apart and lets an untimed call through between them', async () => {
    fetchMock.mockImplementation((url) => url.includes('/autocomplete')
      ? reply(200, { data: ['Llanowar Elves'] }) : listOf([raw('Llanowar Elves')]));
    await finish(Promise.all([
      scry.searchScryfall('t:elf'), scry.autocompleteCardName('llan'), scry.searchScryfall('t:druid'),
    ]));
    expect(times()).toEqual([0, 120, 500]);
  });

  it('makes a search wait out a named lookup, while a named lookup still waits for nothing but its own spacing', async () => {
    fetchMock.mockImplementation((url) => url.includes('/named')
      ? reply(200, raw(new URL(url).searchParams.get('exact'))) : listOf([raw('Fyndhorn Elves')]));
    const result = await finish(Promise.all([
      scry.fetchCardDetails('Llanowar Elves'), scry.searchScryfall('t:elf'), scry.fetchCardDetails('Elvish Mystic'),
    ]));
    expect(result[0].name).toBe('Llanowar Elves');
    expect(result[1].cards.map(card => card.name)).toEqual(['Fyndhorn Elves']);
    expect(result[2].name).toBe('Elvish Mystic');
    // The search holds back to 500; the second named lookup, 120 behind it,
    // would be at 1000 if the older calls had been made to wait as well.
    expect(times()).toEqual([0, 500, 620]);
  });

  it('counts a token search and a named lookup against the same half second, and leaves the fuzzy fallback its old pace', async () => {
    fetchMock.mockImplementation((url) => url.includes('exact=') ? reply(404)
      : url.includes('fuzzy=') ? reply(200, raw('Llanowar Elves'))
      : listOf(new URL(url).searchParams.get('q').includes('t:token') ? [] : [raw('Fyndhorn Elves')]));
    const result = await finish(Promise.all([
      scry.fetchTokenDetails('Elf Druid'), scry.fetchCardDetails('Llanowar Elfs'), scry.searchScryfall('t:elf'),
    ]));
    expect(result[1].name).toBe('Llanowar Elves');
    expect(result[2].ok).toBe(true);
    // The token search and the exact lookup go 120 apart, as ever. The new
    // search holds back half a second from the LAST of them, not the first —
    // and the fuzzy fallback, queued behind it, follows at its usual 120.
    expect(calls.map(call => call.url.includes('exact=') ? 'exact' : call.url.includes('fuzzy=') ? 'fuzzy' : param(call, 'q')))
      .toEqual(['!"Elf Druid" t:token', 'exact', 't:elf', 'fuzzy']);
    expect(times()).toEqual([0, 120, 620, 740]);
  });

  it('never fetches for a search called off before its turn, and does not hold up the one behind it', async () => {
    fetchMock.mockResolvedValue(listOf([raw('Fyndhorn Elves')]));
    const [stale, live] = await finish(Promise.all([
      scry.searchScryfall('t:elf', { shouldRun: () => false }), scry.searchScryfall('t:druid'),
    ]));
    expect(stale).toEqual({ ok: false, error: 'cancelled', cancelled: true, paused: false });
    expect(live.ok).toBe(true);
    expect(calls.map(call => [param(call, 'q'), call.at])).toEqual([['t:druid', 0]]);
  });

  it('runs a search whose caller still wants it, or whose check throws or says nothing', async () => {
    fetchMock.mockResolvedValue(listOf([raw('Fyndhorn Elves')]));
    const results = await finish(Promise.all([
      scry.searchScryfall('t:elf', { shouldRun: () => true }),
      scry.searchScryfall('t:druid', { shouldRun: () => { throw new Error('a slip in the caller'); } }),
      scry.searchScryfall('t:shaman', { shouldRun: () => undefined }),
    ]));
    expect(results.map(result => result.ok)).toEqual([true, true, true]);
    expect(times()).toEqual([0, 500, 1000]);
  });

  it('drops a search called off while it waited its half second, and gives the slot to the next', async () => {
    fetchMock.mockResolvedValue(listOf([raw('Fyndhorn Elves')]));
    let wanted = true;
    const pending = Promise.all([
      scry.searchScryfall('t:elf'),
      scry.searchScryfall('t:druid', { shouldRun: () => wanted }),
      scry.searchScryfall('t:shaman'),
    ]);
    await vi.advanceTimersByTimeAsync(200);
    wanted = false;
    const results = await finish(pending);
    expect(results[1]).toEqual({ ok: false, error: 'cancelled', cancelled: true, paused: false });
    expect(calls.map(call => [param(call, 'q'), call.at])).toEqual([['t:elf', 0], ['t:shaman', 500]]);
  });

  it('reports the rate-limit pause as a pause, counts it down, and searches again when it is over', async () => {
    expect(scry.scryfallPauseRemaining()).toBe(0);
    fetchMock.mockResolvedValue(reply(429));
    const limited = await finish(scry.searchScryfall('t:elf'));
    expect(limited).toEqual({
      ok: false, paused: true, status: 429,
      error: 'Scryfall asked us to slow down. Card searches are paused for a little while.',
    });
    expect(times()).toEqual([0, 1000, 3000]);
    expect(scry.scryfallPauseRemaining()).toBe(60000);

    // While it lasts nothing is fetched, whichever of the new calls asks.
    expect((await finish(scry.searchScryfall('t:druid'))).paused).toBe(true);
    expect((await finish(scry.fetchScryfallCollection(['Sol Ring']))).paused).toBe(true);
    expect((await finish(scry.fetchScryfallSets())).paused).toBe(true);
    expect(calls).toHaveLength(3);

    await vi.advanceTimersByTimeAsync(59999);
    expect(scry.scryfallPauseRemaining()).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(scry.scryfallPauseRemaining()).toBe(0);
    fetchMock.mockResolvedValue(listOf([raw('Fyndhorn Elves')]));
    expect((await finish(scry.searchScryfall('t:elf'))).ok).toBe(true);
    expect(calls.at(-1).at).toBe(63000);
  });

  it('reports a refusal, a dead network, a stalled request and an unreadable answer without throwing, and none is a pause', async () => {
    fetchMock.mockResolvedValueOnce(reply(500));
    expect(await finish(scry.searchScryfall('t:elf')))
      .toEqual({ ok: false, error: 'Scryfall returned status 500.', paused: false, status: 500 });

    // A dead network: the browser says so, and nothing is read into the silence.
    vi.stubGlobal('navigator', { onLine: false });
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect(await finish(scry.searchScryfall('t:elf')))
      .toEqual({ ok: false, error: 'Scryfall did not answer.', paused: false, status: null });
    vi.stubGlobal('navigator', { onLine: true });

    fetchMock.mockImplementationOnce(() => new Promise(() => {}));
    expect(await finish(scry.searchScryfall('t:elf')))
      .toEqual({ ok: false, error: 'Scryfall request timed out.', paused: false, status: null });

    fetchMock.mockResolvedValueOnce(reply(200, { object: 'list' }));
    expect(await finish(scry.searchScryfall('t:elf')))
      .toEqual({ ok: false, error: 'Scryfall sent something unreadable.', paused: false, status: 200 });
    expect(scry.scryfallPauseRemaining()).toBe(0);
  });
});

// Scryfall's 429 carries no CORS header, so a page never sees it: `fetch`
// rejects with a bare TypeError. Left as "did not answer", every click after
// a rate limit fires another request straight into it.
describe('a rate limit the browser cannot see', () => {
  const BLIND = 'Scryfall is not answering — it may have asked us to slow down. Card searches will try again in a moment.';

  it('takes a search rejected outright, while online, as a refusal — and waits before asking again', async () => {
    vi.stubGlobal('navigator', { onLine: true });
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect(await finish(scry.searchScryfall('t:elf'))).toEqual({ ok: false, paused: true, status: null, error: BLIND });
    expect(scry.scryfallPauseRemaining()).toBe(20000);
    expect(calls).toHaveLength(1);

    // While it lasts, neither two-a-second endpoint is asked anything.
    fetchMock.mockResolvedValue(listOf([raw('Fyndhorn Elves')]));
    expect(await finish(scry.searchScryfall('t:druid'))).toEqual({ ok: false, paused: true, status: null, error: BLIND });
    expect(await finish(scry.fetchScryfallCollection(['Sol Ring']))).toEqual({ ok: false, paused: true, status: null, error: BLIND, cards: [], notFound: [] });
    expect(calls).toHaveLength(1);
    // Asking again does not push the wait further off.
    await vi.advanceTimersByTimeAsync(19999 - (Date.now() - START));
    expect(scry.scryfallPauseRemaining()).toBe(1);

    await vi.advanceTimersByTimeAsync(1);
    expect(scry.scryfallPauseRemaining()).toBe(0);
    expect((await finish(scry.searchScryfall('t:elf'))).ok).toBe(true);
    expect(calls).toHaveLength(2);
  });

  it('does the same for names asked of /cards/collection, keeping what was already answered', async () => {
    const names = Array.from({ length: 80 }, (_, i) => `Card ${i}`);
    fetchMock.mockResolvedValueOnce(reply(200, { object: 'list', not_found: [], data: [raw('Sol Ring')] }));
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const result = await finish(scry.fetchScryfallCollection(names));
    expect(result).toMatchObject({ ok: false, paused: true, error: BLIND });
    expect(result.cards.map(card => card.name)).toEqual(['Sol Ring']);
    expect(scry.scryfallPauseRemaining()).toBeGreaterThan(0);
  });

  it('is not taken for a refusal when the set list fails: that endpoint is not one of the two-a-second ones', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect(await finish(scry.fetchScryfallSets())).toEqual({ ok: false, error: 'Scryfall did not answer.', paused: false, status: null });
    expect(scry.scryfallPauseRemaining()).toBe(0);
  });

  it('leaves the match\'s own lookups exactly as they were', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await finish(scry.searchScryfall('t:elf'));
    expect(scry.scryfallPauseRemaining()).toBe(20000);
    // A card somebody named is still fetched: the pause is Brew Night's manners, not the queue's.
    fetchMock.mockResolvedValue(reply(200, raw('Sol Ring')));
    const card = await finish(scry.fetchCardDetails('Sol Ring'));
    expect(card?.name).toBe('Sol Ring');
    expect(calls).toHaveLength(2);
  });
});

describe('cards by exact name, and the set list', () => {
  it('asks /cards/collection for seventy-five names a request and paces the requests', async () => {
    const names = oneFaced().slice(0, 80).map(card => card.name);
    fetchMock.mockImplementation(collectionOver(fixtureRaw()));
    const result = await finish(scry.fetchScryfallCollection(names));
    expect(result.ok).toBe(true);
    expect(result.cards.map(card => card.name)).toEqual(names);
    expect(result.notFound).toEqual([]);
    expect(calls.every(call => call.url === 'https://api.scryfall.com/cards/collection' && call.init.method === 'POST')).toBe(true);
    expect(calls.every(call => call.init.headers['Content-Type'] === 'application/json' && call.init.headers.Accept === 'application/json')).toBe(true);
    expect(calls.map(call => identifiersOf(call).length)).toEqual([75, 5]);
    expect(times()).toEqual([0, 600]);
  });

  it('asks for a two-faced card by its front face, each name once, and reports the misses as the caller spelt them', async () => {
    fetchMock.mockImplementation(collectionOver(fixtureRaw()));
    const result = await finish(scry.fetchScryfallCollection([
      'Fell the Profane // Fell Mire', ' sol ring ', 'Sol Ring', 'Grave Pactt', '', null, 'Awakening Hall', 'Funeral Room',
    ]));
    expect(identifiersOf(calls[0])).toEqual(['Fell the Profane', 'sol ring', 'Grave Pactt', 'Awakening Hall', 'Funeral Room']);
    // Two names, one card: handed back once.
    expect(result.cards.map(card => card.name)).toEqual(['Fell the Profane // Fell Mire', 'Sol Ring', 'Funeral Room // Awakening Hall']);
    expect(result.notFound).toEqual(['Grave Pactt']);
    expect(calls).toHaveLength(1);
  });

  it('proves the stand-in refuses a full two-faced name, as the real endpoint does', () => {
    const answer = collectionOver(fixtureRaw())('', { body: JSON.stringify({ identifiers: [{ name: 'Fell the Profane // Fell Mire' }] }) });
    return answer.json().then(data => expect(data.not_found).toEqual([{ name: 'Fell the Profane // Fell Mire' }]));
  });

  it('fails as a whole on a refused request, keeps what was already answered, and never fans out into single lookups', async () => {
    const names = oneFaced().slice(0, 80).map(card => card.name);
    const answer = collectionOver(fixtureRaw());
    fetchMock.mockImplementationOnce(answer).mockResolvedValueOnce(reply(503));
    const result = await finish(scry.fetchScryfallCollection(names));
    expect(result).toMatchObject({ ok: false, error: 'Scryfall returned status 503.', paused: false, notFound: [] });
    expect(result.cards.map(card => card.name)).toEqual(names.slice(0, 75));
    expect(calls).toHaveLength(2);
  });

  it('does not ask for names nobody is waiting on any more', async () => {
    expect(await finish(scry.fetchScryfallCollection(['Sol Ring'], { shouldRun: () => false })))
      .toEqual({ ok: false, error: 'cancelled', cancelled: true, paused: false, cards: [], notFound: [] });
    expect(calls).toHaveLength(0);
  });

  it('answers no names with no request', async () => {
    expect(await scry.fetchScryfallCollection([])).toEqual({ ok: true, cards: [], notFound: [] });
    expect(await scry.fetchScryfallCollection(undefined)).toEqual({ ok: true, cards: [], notFound: [] });
    expect(calls).toHaveLength(0);
  });

  it('holds a search behind a collection request for the collection\'s spacing, and a collection behind a search for half a second', async () => {
    fetchMock.mockImplementation((url, init) => url.endsWith('/collection')
      ? collectionOver(fixtureRaw())(url, init) : listOf([raw('Fyndhorn Elves')]));
    await finish(Promise.all([
      scry.fetchScryfallCollection(['Sol Ring']), scry.searchScryfall('t:elf'), scry.fetchScryfallCollection(['Grave Pact']),
    ]));
    expect(times()).toEqual([0, 600, 1100]);
  });

  it('fetches the set list at the ordinary pace, since /sets is not a two-a-second endpoint', async () => {
    fetchMock.mockImplementation((url) => url.endsWith('/sets') ? reply(200, { object: 'list', has_more: false, data: OWN.sets })
      : url.includes('/autocomplete') ? reply(200, { data: [] }) : listOf([raw('Fyndhorn Elves')]));
    const [, sets] = await finish(Promise.all([
      scry.searchScryfall('t:elf'), scry.fetchScryfallSets(), scry.autocompleteCardName('fynd'), scry.searchScryfall('t:druid'),
    ]));
    expect(sets).toEqual({ ok: true, sets: OWN.sets });
    expect(calls[1].url).toBe('https://api.scryfall.com/sets');
    // Neither waits for the half second nor starts one: the next search is
    // held by the FIRST search alone.
    expect(times()).toEqual([0, 120, 240, 500]);
  });

  it('does not fetch a set list nobody wants, and does not call an unreadable one a list', async () => {
    expect(await finish(scry.fetchScryfallSets({ shouldRun: () => false })))
      .toEqual({ ok: false, error: 'cancelled', cancelled: true, paused: false });
    expect(calls).toHaveLength(0);
    fetchMock.mockResolvedValue(reply(200, { object: 'error' }));
    expect(await finish(scry.fetchScryfallSets()))
      .toEqual({ ok: false, error: 'Scryfall sent something unreadable.', paused: false, status: 200 });
  });

  it('writes nothing to localStorage from a search, a collection or a set list', async () => {
    fetchMock.mockImplementation((url, init) => url.endsWith('/collection') ? collectionOver(fixtureRaw())(url, init)
      : url.endsWith('/sets') ? reply(200, { data: OWN.sets }) : listOf(inSet('mh3')));
    await finish(Promise.all([
      scry.searchScryfall('set:mh3'), scry.fetchScryfallCollection(['Sol Ring', 'Grave Pact']), scry.fetchScryfallSets(),
    ]));
    expect(calls).toHaveLength(3);
    expect(writes).toEqual([]);
    expect(cache.size).toBe(0);
  });
});

describe('reading the match cache without touching it', () => {
  it('reads a card back by name with no request, however the name is cased', () => {
    const stored = scry.extractCardProperties(raw('Lathril, Blade of the Elves'));
    cache.set(cacheKey(stored.name), JSON.stringify(stored));
    expect(scry.readCachedCard('Lathril, Blade of the Elves')).toEqual(stored);
    expect(scry.readCachedCard('  lathril, blade of the elves ')).toEqual(stored);
    expect(calls).toHaveLength(0);
    expect(writes).toEqual([]);
  });

  it('answers null for a card that is not there, a name that is not a name, and storage that is not there', () => {
    expect(scry.readCachedCard('Sol Ring')).toBeNull();
    expect(scry.readCachedCard('')).toBeNull();
    expect(scry.readCachedCard(undefined)).toBeNull();
    vi.stubGlobal('localStorage', undefined);
    expect(scry.readCachedCard('Sol Ring')).toBeNull();
  });

  it('leaves a malformed or token-polluted entry where it lies, where an ordinary lookup would clear it', async () => {
    const token = scry.extractCardProperties({ ...raw('Fanatic of Rhonas'), layout: 'token', type_line: 'Token Creature — Zombie Snake Druid' });
    cache.set(cacheKey('Fanatic of Rhonas'), JSON.stringify(token));
    cache.set(cacheKey('Sol Ring'), '{not json');
    expect(scry.readCachedCard('Fanatic of Rhonas')).toBeNull();
    expect(scry.readCachedCard('Sol Ring')).toBeNull();
    expect(writes).toEqual([]);
    expect(cache.size).toBe(2);

    // The contrast: the lookup a match makes repairs the same entry in place.
    fetchMock.mockResolvedValue(reply(200, raw('Fanatic of Rhonas')));
    await finish(scry.fetchCardDetails('Fanatic of Rhonas'));
    expect(writes).toContain(cacheKey('Fanatic of Rhonas'));
  });
});

describe('card pictures across the 2027 rename', () => {
  const uris = (tag, keys) => Object.fromEntries(keys.map(key => [key, `${tag}.${key}`]));
  // What Scryfall sends today, and what it says it will send after 2027-01-01.
  const TODAY = ['small', 'normal', 'large', 'png', 'art_crop', 'border_crop', 'thumb', 'grid', 'display', 'art', 'crop', 'jpeg'];
  const RENAMED = ['png', 'thumb', 'grid', 'display', 'art', 'crop', 'jpeg'];

  it.each([
    [TODAY, 'normal'],
    [RENAMED, 'jpeg'],
    [['large', 'display', 'grid'], 'large'],
    [['thumb', 'grid', 'display'], 'display'],
  ])('reads a one-faced card\'s picture from %j as %s', (keys, expected) => {
    const card = scry.extractCardProperties({ ...raw('Academy Manufactor'), image_uris: uris('card', keys) });
    expect(card.imageUrl).toBe(`card.${expected}`);
  });

  it('leaves a card with no picture at all with an empty one, never an invented one', () => {
    expect(scry.extractCardProperties(raw('Academy Manufactor')).imageUrl).toBe('');
    expect(scry.extractCardProperties({ ...raw('Academy Manufactor'), image_uris: uris('card', ['png', 'art_crop']) }).imageUrl).toBe('');
  });

  it('reads both faces of a transforming card under the new name, and each face\'s own entry', () => {
    const rites = raw('Growing Rites of Itlimoc');
    const card = scry.extractCardProperties({
      ...rites,
      card_faces: rites.card_faces.map((face, index) => ({ ...face, image_uris: uris(index ? 'back' : 'front', RENAMED) })),
    });
    expect(card.imageUrl).toBe('front.jpeg');
    expect(card.backImageUrl).toBe('back.jpeg');
    expect(card.cardFaces.map(face => face.imageUrl)).toEqual(['front.jpeg', 'back.jpeg']);
  });

  it('still prefers the old name on both faces while Scryfall sends both', () => {
    const rites = raw('Growing Rites of Itlimoc');
    const card = scry.extractCardProperties({
      ...rites,
      card_faces: rites.card_faces.map((face, index) => ({ ...face, image_uris: uris(index ? 'back' : 'front', TODAY) })),
    });
    expect([card.imageUrl, card.backImageUrl]).toEqual(['front.normal', 'back.normal']);
    expect(card.cardFaces.map(face => face.imageUrl)).toEqual(['front.normal', 'back.normal']);
  });

  it('reads a split card\'s one picture from the card itself when its halves carry none', () => {
    const card = scry.extractCardProperties({ ...raw('Funeral Room'), image_uris: uris('card', RENAMED) });
    expect(card.imageUrl).toBe('card.jpeg');
    expect(card.backImageUrl).toBe('');
    expect(card.cardFaces.map(face => face.imageUrl)).toEqual(['', '']);
  });

  it('gives the room the JPEG for the table and the WebPs for everything else', () => {
    const card = cat.catalogueCard({ ...raw('Academy Manufactor'), image_uris: uris('card', RENAMED) });
    expect(card.imageUrl).toBe('card.jpeg');
    expect(card.images).toEqual({ thumb: 'card.thumb', grid: 'card.grid', display: 'card.display' });
    expect(card.backImages).toBeNull();
  });
});

describe('a raw card as the room knows it', () => {
  it('keeps the price, rank, legality and printing the match cache never did', () => {
    const card = cat.catalogueCard(raw('Academy Manufactor'));
    expect(card).toMatchObject({
      name: 'Academy Manufactor', frontName: 'Academy Manufactor', typeLine: 'Artifact Creature — Assembly-Worker',
      set: 'otc', setName: 'Outlaws of Thunder Junction Commander', collectorNumber: '251', releasedAt: '2024-04-19',
      reprint: true, rarity: 'rare', usd: 9.43, usdFoil: null, usdEtched: null, edhrecRank: 262, legalCommander: 'legal',
      known: { price: true, rank: true, legality: true },
    });
    expect(card.images).toEqual({ thumb: '', grid: '', display: '' });
  });

  it('prices a card printed only in foil by its foil, and a card with no price at all as unpriced', () => {
    const map = cat.catalogueCard(raw('Expedition Map'));
    expect([map.usd, map.usdFoil, cat.priceOf(map)]).toEqual([null, 1.04, 1.04]);
    const swamp = cat.catalogueCard(raw('Swamp'));
    expect(cat.priceOf(swamp)).toBeNull();
    expect(swamp.known.price).toBe(true);   // asked and answered: there is no price, which is not the same as not knowing
  });

  it('carries a banned card\'s legality and an unranked card\'s missing rank as they are', () => {
    const crypt = cat.catalogueCard(raw('Mana Crypt'));
    expect([crypt.legalCommander, crypt.edhrecRank]).toEqual(['banned', null]);
  });

  it('names a two-faced card by its front face and tells lands and basics apart', () => {
    const fell = cat.catalogueCard(raw('Fell the Profane'));
    expect([fell.name, fell.frontName]).toEqual(['Fell the Profane // Fell Mire', 'Fell the Profane']);
    expect(cat.isLand(fell)).toBe(false);
    expect([cat.isLand(cat.catalogueCard(raw('Command Tower'))), cat.isBasicLand(cat.catalogueCard(raw('Command Tower')))]).toEqual([true, false]);
    expect(cat.isBasicLand(cat.catalogueCard(raw('Wastes')))).toBe(true);
    expect(cat.isBasicLand(cat.catalogueCard(raw('Snow-Covered Swamp')))).toBe(true);
  });

  it('marks every fact of a card read back from the match cache as unknown', () => {
    const legacy = cat.catalogueFromLegacy(scry.extractCardProperties(raw('Sol Ring')));
    expect(legacy).toMatchObject({
      name: 'Sol Ring', frontName: 'Sol Ring', usd: null, edhrecRank: null, legalCommander: null,
      known: { price: false, rank: false, legality: false },
    });
    expect(cat.priceOf(legacy)).toBeNull();
  });
});

describe('the session registry', () => {
  it('knows a card by its id, its full name and its front name, whatever the case or the accents', () => {
    const cards = fixtureRaw().map(cat.catalogueCard);
    cat.rememberCards(cards);
    const nazgul = cards.find(card => card.name === 'Nazgûl');
    const room = cards.find(card => card.frontName === 'Funeral Room');
    expect(cat.knownCard(nazgul.id)).toBe(nazgul);
    expect(cat.knownByName('Nazgûl')).toBe(nazgul);
    expect(cat.knownByName('NAZGUL')).toBe(nazgul);
    expect(cat.knownByName('  lorien   revealed ').name).toBe('Lórien Revealed');
    expect(cat.knownByName('funeral room')).toBe(room);
    expect(cat.knownByName('Funeral Room // Awakening Hall')).toBe(room);
    expect(cat.knownByName('Funeral Room//Awakening Hall')).toBe(room);
    expect(cat.knownByName('Liliana\u2019s Standard Bearer').name).toBe('Liliana\'s Standard Bearer');
  });

  it('knows nothing it was not shown: no back-face names, no near misses, no invented cards', () => {
    cat.rememberCards(fixtureRaw().map(cat.catalogueCard));
    expect(cat.knownByName('Awakening Hall')).toBeNull();
    expect(cat.knownByName('Funeral Room // Awakening Hal')).toBeNull();
    expect(cat.knownByName('Grave Pactt')).toBeNull();
    expect(cat.knownByName('')).toBeNull();
    expect(cat.knownByName(undefined)).toBeNull();
    expect(cat.knownCard('no-such-id')).toBeNull();
    expect(cat.knownCard(undefined)).toBeNull();
  });

  it('ignores what is not a card and does not throw on what is not a list', () => {
    cat.rememberCards([null, undefined, {}, { id: 'x' }, { name: 'No Id' }, 'Sol Ring', cat.catalogueCard(raw('Sol Ring'))]);
    cat.rememberCards(undefined);
    cat.rememberCards('Sol Ring');
    expect(cat.knownByName('Sol Ring').name).toBe('Sol Ring');
    expect(cat.knownByName('No Id')).toBeNull();
  });

  it('lets the cheapest printing answer for a name, in whichever order the printings were seen', () => {
    const [m11, dom, slz, sum, pdom] = OWN.printings.map(cat.catalogueCard);
    expect([m11, dom, slz, sum, pdom].map(cat.priceOf)).toEqual([0.29, 0.32, 2.37, null, 10.42]);
    [[slz, dom, m11, sum, pdom], [sum, pdom, m11, dom, slz], [pdom, sum, slz, dom, m11], [m11, dom, slz, sum, pdom]].forEach(order => {
      cat.clearCatalogueMemory();
      cat.rememberCards(order);
      expect(cat.knownByName('Llanowar Elves')).toBe(m11);
      // Every printing is still its own card by id.
      order.forEach(printing => expect(cat.knownCard(printing.id)).toBe(printing));
    });
  });

  it('prefers any price to none, and keeps the printing it has on a dead heat', () => {
    const [, , , sum, pdom] = OWN.printings.map(cat.catalogueCard);
    cat.rememberCards([sum]);
    expect(cat.knownByName('Llanowar Elves')).toBe(sum);
    cat.rememberCards([pdom]);
    expect(cat.knownByName('Llanowar Elves')).toBe(pdom);
    cat.rememberCards([sum]);
    expect(cat.knownByName('Llanowar Elves')).toBe(pdom);

    cat.clearCatalogueMemory();
    const twin = { ...sum, id: 'the-same-card-unpriced-again' };
    cat.rememberCards([sum, twin]);
    expect(cat.knownByName('Llanowar Elves')).toBe(sum);
  });

  it('lets a full record answer over one read back from the match cache, and never the other way about', () => {
    const full = cat.catalogueCard(raw('Sol Ring'));
    const legacy = cat.catalogueFromLegacy(scry.extractCardProperties(raw('Sol Ring')));
    expect(legacy.id).toBe(full.id);

    cat.rememberCards([legacy]);
    expect(cat.knownByName('Sol Ring')).toBe(legacy);
    cat.rememberCards([full]);
    expect(cat.knownByName('Sol Ring')).toBe(full);
    expect(cat.knownCard(full.id)).toBe(full);
    // The same printing read from the match cache again would take the price with it.
    cat.rememberCards([legacy]);
    expect(cat.knownCard(full.id)).toBe(full);
    expect(cat.knownByName('Sol Ring').usd).toBe(1.47);

    // A dearer printing with its facts still beats a cache record without them.
    cat.clearCatalogueMemory();
    const [, , slz] = OWN.printings.map(cat.catalogueCard);
    const cached = cat.catalogueFromLegacy(scry.extractCardProperties(OWN.printings[0]));
    cat.rememberCards([cached, slz]);
    expect(cat.knownByName('Llanowar Elves')).toBe(slz);
  });

  it('lets a record with its facts answer even when the facts are "not legal yet, no price yet"', async () => {
    // Every card was once announced and not yet out, and Scryfall lists such
    // a card as not_legal and unpriced until its release day. The fixtures'
    // cards are all long released, so this is a real printing as it stood then.
    const preview = { ...OWN.printings[2], legalities: { commander: 'not_legal' }, prices: { usd: null, usd_foil: null, usd_etched: null } };
    const announced = cat.catalogueCard(preview);
    const cached = cat.catalogueFromLegacy(scry.extractCardProperties(OWN.printings[0]));
    cat.rememberCards([cached, announced]);
    expect(cat.knownByName('Llanowar Elves')).toBe(announced);
    // Which is what stops the same name being asked for on every turn: the
    // registry now holds an answer, and the answer is "not legal".
    fetchMock.mockImplementation(collectionOver([preview]));
    expect((await cat.resolveNames(['Llanowar Elves'])).cards[0].legalCommander).toBe('not_legal');
    expect(calls).toHaveLength(0);

    // A legal printing answers over one that is not, priced or not, either way round.
    const [, , , sum] = OWN.printings.map(cat.catalogueCard);
    cat.rememberCards([sum]);
    expect(cat.knownByName('Llanowar Elves')).toBe(sum);
    cat.rememberCards([announced]);
    expect(cat.knownByName('Llanowar Elves')).toBe(sum);
  });

  it('takes the newer record when the same printing is fetched again', () => {
    const before = cat.catalogueCard(raw('Sol Ring'));
    const after = cat.catalogueCard({ ...raw('Sol Ring'), prices: { usd: '1.52', usd_foil: null, usd_etched: null } });
    cat.rememberCards([before]);
    cat.rememberCards([after]);
    expect(cat.knownCard(before.id)).toBe(after);
    expect(cat.knownByName('Sol Ring').usd).toBe(1.52);
  });

  it('forgets the cards longest unmentioned once it is full, and never answers a name with a card it has forgotten', () => {
    const limit = cat.CATALOGUE_LIMITS.cards;
    const real = fixtureRaw().map(cat.catalogueCard);
    // The same real cards under other ids, the way so many more printings would arrive.
    const crowd = [];
    for (let copy = 0; crowd.length < limit + 2; copy += 1) real.forEach(card => crowd.push({ ...card, id: `${card.id}/${copy}` }));
    const [first, second] = crowd;
    cat.rememberCards(crowd.slice(0, limit));
    expect(cat.knownCard(first.id)).toBe(first);
    expect(cat.knownByName(first.name)).toBe(first);

    cat.rememberCards([first]);             // mentioned again: no longer the oldest
    cat.rememberCards([crowd[limit]]);      // one too many
    expect(cat.knownCard(first.id)).toBe(first);
    expect(cat.knownCard(second.id)).toBeNull();
    expect(cat.knownCard(crowd[limit].id)).toBe(crowd[limit]);
    expect(cat.knownByName(second.name)).toBeNull();

    cat.rememberCards([crowd[limit + 1]]);  // and the next to go is the third, not the one mentioned again
    expect(cat.knownCard(first.id)).toBe(first);
    expect(cat.knownCard(crowd[2].id)).toBeNull();
  });
});

describe('searchCatalogue', () => {
  it('turns a page of raw cards into CatCards and remembers every one', async () => {
    const page = [raw('Sol Ring'), raw('Fell the Profane'), raw('Nazgûl')];
    fetchMock.mockResolvedValue(listOf(page, { total_cards: 300, has_more: true }));
    const result = await finish(cat.searchCatalogue('legal:commander id<=bg'));
    expect(result).toMatchObject({ ok: true, total: 300, hasMore: true });
    expect(result.cards).toEqual(page.map(cat.catalogueCard));
    expect(result.cards[0]).toMatchObject({ usd: 1.47, edhrecRank: 1, known: { price: true, rank: true, legality: true } });
    result.cards.forEach(card => expect(cat.knownCard(card.id)).toBe(card));
    expect(cat.knownByName('fell the profane')).toBe(result.cards[1]);
    expect(cat.knownByName('nazgul')).toBe(result.cards[2]);
    expect([param(calls[0], 'order'), param(calls[0], 'unique'), param(calls[0], 'page')]).toEqual(['edhrec', 'cards', '1']);
  });

  it('answers the same page again from memory, and asks Scryfall for a different page, order or unique', async () => {
    fetchMock.mockImplementation(() => listOf([raw('Sol Ring')]));
    const first = await finish(cat.searchCatalogue('otag:ramp id<=bg'));
    expect(await finish(cat.searchCatalogue('  otag:ramp id<=bg '))).toEqual(first);
    expect(calls).toHaveLength(1);
    await finish(cat.searchCatalogue('otag:ramp id<=bg', { page: 2 }));
    await finish(cat.searchCatalogue('otag:ramp id<=bg', { order: 'usd' }));
    await finish(cat.searchCatalogue('otag:ramp id<=bg', { unique: 'prints' }));
    await finish(cat.searchCatalogue('otag:ramp id<=b'));
    expect(calls).toHaveLength(5);
    await finish(cat.searchCatalogue('otag:ramp id<=bg', { page: 2 }));
    await finish(cat.searchCatalogue('otag:ramp id<=bg', { order: 'usd' }));
    expect(calls).toHaveLength(5);
  });

  it('remembers an empty answer too, so a role nobody prints is asked for once', async () => {
    fetchMock.mockResolvedValue(reply(404));
    expect(await finish(cat.searchCatalogue('otag:wipe id<=c usd<=0.01'))).toEqual({ ok: true, cards: [], total: 0, hasMore: false });
    await finish(cat.searchCatalogue('otag:wipe id<=c usd<=0.01'));
    expect(calls).toHaveLength(1);
  });

  it('hands each caller its own array, so one caller\'s sorting is not the next caller\'s answer', async () => {
    fetchMock.mockResolvedValue(listOf([raw('Sol Ring'), raw('Grave Pact')]));
    const first = await finish(cat.searchCatalogue('id<=bg'));     // from Scryfall
    first.cards.reverse();
    first.cards.pop();
    const second = await finish(cat.searchCatalogue('id<=bg'));    // from memory
    expect(second.cards.map(card => card.name)).toEqual(['Sol Ring', 'Grave Pact']);
    second.cards.length = 0;
    const third = await finish(cat.searchCatalogue('id<=bg'));
    expect(third.cards.map(card => card.name)).toEqual(['Sol Ring', 'Grave Pact']);
    expect(calls).toHaveLength(1);
  });

  it('never remembers a failed page, and reports it with the fields a page always has', async () => {
    fetchMock.mockResolvedValueOnce(reply(500)).mockResolvedValueOnce(listOf([raw('Sol Ring')]));
    expect(await finish(cat.searchCatalogue('id<=bg')))
      .toEqual({ ok: false, cards: [], total: 0, hasMore: false, error: 'Scryfall returned status 500.', paused: false });
    expect((await finish(cat.searchCatalogue('id<=bg'))).cards).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  it('passes a rate-limit pause on as a pause, and still serves the pages it holds while it lasts', async () => {
    fetchMock.mockResolvedValueOnce(listOf([raw('Sol Ring')]));
    await finish(cat.searchCatalogue('id<=bg'));
    fetchMock.mockResolvedValue(reply(429));
    const limited = await finish(cat.searchCatalogue('id<=b'));
    expect(limited).toMatchObject({ ok: false, paused: true, cards: [] });
    expect(scry.scryfallPauseRemaining()).toBeGreaterThan(0);
    const count = calls.length;
    expect((await finish(cat.searchCatalogue('id<=bg'))).cards.map(card => card.name)).toEqual(['Sol Ring']);
    expect(calls).toHaveLength(count);
  });

  it('keeps sixty pages and lets go of the one least recently used, not the one first asked', async () => {
    fetchMock.mockImplementation(() => listOf([raw('Llanowar Elves')]));
    for (let mv = 0; mv <= cat.CATALOGUE_LIMITS.pages; mv += 1) await finish(cat.searchCatalogue(`t:elf mv=${mv}`));
    expect(calls).toHaveLength(61);
    await finish(cat.searchCatalogue('t:elf mv=60'));
    await finish(cat.searchCatalogue('t:elf mv=1'));     // used now
    expect(calls).toHaveLength(61);
    await finish(cat.searchCatalogue('t:elf mv=0'));     // the sixty-first page pushed this one out
    expect(calls).toHaveLength(62);
    await finish(cat.searchCatalogue('t:elf mv=1'));     // survived, having been used
    expect(calls).toHaveLength(62);
    await finish(cat.searchCatalogue('t:elf mv=2'));     // went in its place
    expect(calls).toHaveLength(63);
  });

  it('shares one request between two callers asking the same thing at once', async () => {
    fetchMock.mockResolvedValue(listOf([raw('Sol Ring')]));
    const [a, b] = await finish(Promise.all([cat.searchCatalogue('id<=bg'), cat.searchCatalogue('id<=bg')]));
    expect(calls).toHaveLength(1);
    expect(a).toEqual(b);
    expect(a.cards).not.toBe(b.cards);
  });

  it('keeps a shared request alive while one of its callers still wants the answer', async () => {
    fetchMock.mockResolvedValue(listOf([raw('Sol Ring')]));
    const [stale, live] = await finish(Promise.all([
      cat.searchCatalogue('id<=bg', { shouldRun: () => false }), cat.searchCatalogue('id<=bg'),
    ]));
    expect(calls).toHaveLength(1);
    expect(live.cards.map(card => card.name)).toEqual(['Sol Ring']);
    expect(stale.ok).toBe(true);
  });

  it('calls a shared request off when nobody wants it, without a fetch and without remembering anything', async () => {
    fetchMock.mockResolvedValue(listOf([raw('Sol Ring')]));
    const [a, b, other] = await finish(Promise.all([
      cat.searchCatalogue('id<=bg', { shouldRun: () => false }),
      cat.searchCatalogue('id<=bg', { shouldRun: () => false }),
      cat.searchCatalogue('id<=b'),
    ]));
    const cancelled = { ok: false, cards: [], total: 0, hasMore: false, error: 'cancelled', paused: false, cancelled: true };
    expect(a).toEqual(cancelled);
    expect(b).toEqual(cancelled);
    expect(other.ok).toBe(true);
    expect(calls.map(call => [param(call, 'q'), call.at])).toEqual([['id<=b', 0]]);
    await finish(cat.searchCatalogue('id<=bg'));
    expect(calls).toHaveLength(2);
  });

  it('asks again for a caller who joined a request in the instant it was being called off', async () => {
    fetchMock.mockResolvedValue(listOf([raw('Sol Ring')]));
    let late = null;
    // The first caller's own check is the moment of decision; a second caller
    // arriving inside it is too late to be counted and must not be told
    // "cancelled" for a search it never called off.
    const early = cat.searchCatalogue('id<=bg', {
      shouldRun: () => {
        late = late || cat.searchCatalogue('id<=bg');
        return false;
      },
    });
    expect((await finish(early)).cancelled).toBe(true);
    const joined = await finish(late);
    expect(joined.cards.map(card => card.name)).toEqual(['Sol Ring']);
    expect(calls).toHaveLength(1);
  });

  it('leaves out anything in a page that is not a card rather than losing the page', async () => {
    fetchMock.mockResolvedValue(listOf([raw('Sol Ring'), null, { object: 'card' }, 'Grave Pact', raw('Grave Pact')], { total_cards: 5 }));
    const result = await finish(cat.searchCatalogue('id<=bg'));
    expect(result.ok).toBe(true);
    expect(result.cards.map(card => card.name)).toEqual(['Sol Ring', 'Grave Pact']);
  });
});

describe('resolveNames', () => {
  it('answers from the registry without a request', async () => {
    cat.rememberCards(fixtureRaw().map(cat.catalogueCard));
    const result = await cat.resolveNames(['Sol Ring', 'nazgul', 'Funeral Room', 'FELL THE PROFANE // FELL MIRE']);
    expect(result.ok).toBe(true);
    expect(result.cards.map(card => card.name)).toEqual(['Sol Ring', 'Nazgûl', 'Funeral Room // Awakening Hall', 'Fell the Profane // Fell Mire']);
    expect(result.notFound).toEqual([]);
    expect(Object.keys(result.byName)).toEqual(['Sol Ring', 'nazgul', 'Funeral Room', 'FELL THE PROFANE // FELL MIRE']);
    expect(result.byName.nazgul.name).toBe('Nazgûl');
    expect(calls).toHaveLength(0);
  });

  it('asks Scryfall once for the names it does not know and names the ones no card has', async () => {
    cat.rememberCards([cat.catalogueCard(raw('Sol Ring'))]);
    fetchMock.mockImplementation(collectionOver(fixtureRaw()));
    const result = await finish(cat.resolveNames([
      'Sol Ring', 'Grave Pact', 'Grave Pactt', 'Lorien Revealed', 'Awakening Hall', 'Fell the Profane // Fell Mire',
    ]));
    expect(calls).toHaveLength(1);
    expect(identifiersOf(calls[0])).toEqual(['Grave Pact', 'Grave Pactt', 'Lorien Revealed', 'Awakening Hall', 'Fell the Profane']);
    expect(result.ok).toBe(true);
    expect(result.notFound).toEqual(['Grave Pactt']);
    expect(result.cards.map(card => card.name)).toEqual([
      'Sol Ring', 'Grave Pact', 'Lórien Revealed', 'Funeral Room // Awakening Hall', 'Fell the Profane // Fell Mire',
    ]);
    // Each name as the caller spelt it, the back half of a split card included.
    expect(result.byName['Lorien Revealed'].name).toBe('Lórien Revealed');
    expect(result.byName['Awakening Hall'].frontName).toBe('Funeral Room');
    expect(result.byName['Grave Pactt']).toBeUndefined();
    expect(result.byName['Grave Pact']).toMatchObject({ usd: 33.42, legalCommander: 'legal' });

    // What was fetched is known from now on.
    expect(cat.knownByName('grave pact')).toBe(result.byName['Grave Pact']);
    await cat.resolveNames(['Grave Pact', 'LORIEN REVEALED', 'Funeral Room']);
    expect(calls).toHaveLength(1);
  });

  it('holds a two-faced name to both its halves: a wrong back half is no card', async () => {
    fetchMock.mockImplementation(collectionOver(fixtureRaw()));
    const result = await finish(cat.resolveNames(['Fell the Profane // Fell Mirr']));
    // Scryfall is asked by the front face and does send the card back …
    expect(identifiersOf(calls[0])).toEqual(['Fell the Profane']);
    // … but that is not the name that was typed.
    expect(result).toMatchObject({ ok: true, cards: [], notFound: ['Fell the Profane // Fell Mirr'] });
  });

  it('asks once for a name typed twice, and ignores what is not a name', async () => {
    fetchMock.mockImplementation(collectionOver(fixtureRaw()));
    const result = await finish(cat.resolveNames(['Nazgûl', 'nazgul', ' NAZGUL ', '', '   ', null, 42, undefined]));
    expect(identifiersOf(calls[0])).toEqual(['Nazgûl']);
    expect(result.cards.map(card => card.name)).toEqual(['Nazgûl']);
    expect(await cat.resolveNames([])).toMatchObject({ ok: true, cards: [], notFound: [] });
    expect(await cat.resolveNames(undefined)).toMatchObject({ ok: true, cards: [], notFound: [] });
    expect(calls).toHaveLength(1);
  });

  it('keeps a typed name that is also an object\'s own from touching anything', async () => {
    fetchMock.mockImplementation(collectionOver(fixtureRaw()));
    const result = await finish(cat.resolveNames(['constructor', '__proto__', 'Sol Ring']));
    expect(result.notFound).toEqual(['constructor', '__proto__']);
    expect(Object.keys(result.byName)).toEqual(['Sol Ring']);
    expect(result.byName.constructor).toBeUndefined();
  });

  it('spends the one request to learn the facts of a card it only knows from the match cache', async () => {
    const legacy = cat.catalogueFromLegacy(scry.extractCardProperties(raw('Sol Ring')));
    cat.rememberCards([legacy]);
    fetchMock.mockImplementation(collectionOver(fixtureRaw()));
    const result = await finish(cat.resolveNames(['Sol Ring']));
    expect(calls).toHaveLength(1);
    expect(result.cards[0]).toMatchObject({ usd: 1.47, edhrecRank: 1, known: { price: true, rank: true, legality: true } });
    expect(cat.knownByName('Sol Ring')).toBe(result.cards[0]);
  });

  it('falls back on what it knows when Scryfall cannot be asked, and calls the rest unchecked rather than missing', async () => {
    const legacy = cat.catalogueFromLegacy(scry.extractCardProperties(raw('Sol Ring')));
    cat.rememberCards([legacy, cat.catalogueCard(raw('Nazgûl'))]);
    fetchMock.mockResolvedValue(reply(503));
    const result = await finish(cat.resolveNames(['Nazgul', 'Sol Ring', 'Grave Pact', 'Grave Pactt']));
    expect(result).toMatchObject({
      ok: false, error: 'Scryfall returned status 503.', paused: false,
      notFound: [], unchecked: ['Grave Pact', 'Grave Pactt'],
    });
    expect(result.cards.map(card => card.name)).toEqual(['Nazgûl', 'Sol Ring']);
    expect(result.byName['Sol Ring']).toBe(legacy);
    // One refused request, and no fan-out into single lookups.
    expect(calls).toHaveLength(1);
  });

  it('says so when the failure is the rate-limit pause', async () => {
    fetchMock.mockResolvedValue(reply(429));
    const result = await finish(cat.resolveNames(['Grave Pact']));
    expect(result).toMatchObject({ ok: false, paused: true, cards: [], notFound: [], unchecked: ['Grave Pact'] });
  });

  it('makes one request for every seventy-five names it does not know', async () => {
    const names = oneFaced().slice(0, 80).map(card => card.name);
    fetchMock.mockImplementation(collectionOver(fixtureRaw()));
    const result = await finish(cat.resolveNames(names));
    expect(result.cards.map(card => card.name)).toEqual(names);
    expect(calls.map(call => identifiersOf(call).length)).toEqual([75, 5]);
    expect(times()).toEqual([0, 600]);
  });
});

describe('listBoosterSets', () => {
  const setsReply = () => reply(200, { object: 'list', has_more: false, data: OWN.sets });

  it('lists the paper booster sets that are out, newest first, a set before the small sets that hang off it', async () => {
    fetchMock.mockImplementation(setsReply);
    const result = await finish(cat.listBoosterSets({ today: '2026-11-27' }));
    expect(result.ok).toBe(true);
    // Left out: two sets not yet released (mdd, nau), the digital-only ones
    // (yfra, om1, pio), and every kind with no booster to simulate — tokens,
    // a Commander release, a box set, an eternal supplement, a funny set.
    expect(result.sets.map(set => set.code)).toEqual(['trk', 'mbc', 'fra', 'hob', 'fdn', 'j25', 'mh3', 'h2r', 'cmm', 'lea']);
    expect(result.sets[0]).toEqual({
      code: 'trk', name: 'Star Trek', releasedAt: '2026-11-13', cardCount: 587,
      iconSvgUri: 'https://svgs.scryfall.io/sets/trk.svg?1795410000', setType: 'expansion',
    });
    expect([...new Set(result.sets.map(set => set.setType))].sort()).toEqual(['core', 'draft_innovation', 'expansion', 'masters']);
  });

  it('proves the order is the catalogue\'s own: Scryfall lists the small set first on a shared release day', () => {
    const codes = OWN.sets.map(set => set.code);
    expect(codes.indexOf('h2r')).toBeLessThan(codes.indexOf('mh3'));
  });

  it('asks Scryfall once a session and answers another day from the same list', async () => {
    fetchMock.mockImplementation(setsReply);
    await finish(cat.listBoosterSets({ today: '2026-11-27' }));
    const later = await cat.listBoosterSets({ today: '2027-02-05' });
    expect(later.sets.map(set => set.code).slice(0, 2)).toEqual(['nau', 'trk']);
    const earlier = await cat.listBoosterSets({ today: '2024-06-14' });
    expect(earlier.sets.map(set => set.code)).toEqual(['mh3', 'h2r', 'cmm', 'lea']);
    expect((await cat.listBoosterSets({ today: '1993-08-04' })).sets).toEqual([]);
    expect(calls).toHaveLength(1);
  });

  it('uses the current date when none is given, so a set announced for next year is not on the list', async () => {
    vi.setSystemTime(Date.parse('2026-11-20T12:00:00Z'));
    fetchMock.mockImplementation(setsReply);
    const result = await finish(cat.listBoosterSets());
    expect(result.sets[0].code).toBe('trk');
    expect(result.sets.map(set => set.code)).not.toContain('nau');
    // A date that is not a date is no date.
    expect((await cat.listBoosterSets({ today: 'tomorrow' })).sets[0].code).toBe('trk');
  });

  it('hands out rows a caller may change without changing the next caller\'s', async () => {
    fetchMock.mockImplementation(setsReply);
    const first = await finish(cat.listBoosterSets({ today: '2026-11-27' }));
    first.sets[0].name = 'changed';
    first.sets.length = 0;
    const second = await cat.listBoosterSets({ today: '2026-11-27' });
    expect(second.sets[0].name).toBe('Star Trek');
  });

  it('does not remember a failed listing, and shares one request between two callers', async () => {
    fetchMock.mockResolvedValueOnce(reply(503)).mockImplementation(setsReply);
    expect(await finish(cat.listBoosterSets({ today: '2026-11-27' })))
      .toEqual({ ok: false, sets: [], error: 'Scryfall returned status 503.', paused: false });
    const [a, b] = await finish(Promise.all([
      cat.listBoosterSets({ today: '2026-11-27' }), cat.listBoosterSets({ today: '2024-06-14' }),
    ]));
    expect(a.sets).toHaveLength(10);
    expect(b.sets).toHaveLength(4);
    expect(calls).toHaveLength(2);
  });

  it('does not take a list with no booster set in it for the set list', async () => {
    fetchMock.mockResolvedValueOnce(reply(200, { data: OWN.sets.filter(set => set.set_type === 'token') })).mockImplementation(setsReply);
    expect(await finish(cat.listBoosterSets({ today: '2026-11-27' })))
      .toEqual({ ok: false, sets: [], error: 'Scryfall listed no sets to open.', paused: false });
    expect((await finish(cat.listBoosterSets({ today: '2026-11-27' }))).sets).toHaveLength(10);
  });
});

describe('loadSetPool', () => {
  const mh3 = () => inSet('mh3');

  it('reads every page of a set\'s booster cards as printings in set order, and says how far along it is', async () => {
    fetchMock.mockImplementation(pagedOver(mh3(), 12));
    const progress = [];
    const result = await finish(cat.loadSetPool('MH3', { onProgress: (percent, counts) => progress.push([percent, counts]) }));
    expect(result.ok).toBe(true);
    expect(result.cards).toEqual(mh3().map(cat.catalogueCard));
    expect(result.cards).toHaveLength(22);
    expect(calls.map(call => [param(call, 'q'), param(call, 'unique'), param(call, 'order'), param(call, 'page')])).toEqual([
      ['set:mh3 is:booster', 'prints', 'set', '1'],
      ['set:mh3 is:booster', 'prints', 'set', '2'],
    ]);
    expect(times()).toEqual([0, 500]);
    expect(progress).toEqual([[55, { loaded: 12, total: 22 }], [100, { loaded: 22, total: 22 }]]);
    result.cards.forEach(card => expect(cat.knownCard(card.id)).toBe(card));
  });

  it('answers a set it holds from memory, with its own copy of the list', async () => {
    fetchMock.mockImplementation(pagedOver(mh3(), 175));
    const first = await finish(cat.loadSetPool('mh3'));            // from Scryfall
    first.cards.length = 0;
    const progress = [];
    const second = await cat.loadSetPool(' mh3 ', { onProgress: (percent, counts) => progress.push([percent, counts]) });
    expect(second.cards).toHaveLength(22);
    expect(progress).toEqual([[100, { loaded: 22, total: 22 }]]);
    second.cards.length = 0;                                       // from memory
    expect((await cat.loadSetPool('mh3')).cards).toHaveLength(22);
    expect(calls).toHaveLength(1);
  });

  it('stops after four pages however much more Scryfall says there is', async () => {
    fetchMock.mockImplementation(pagedOver(mh3(), 4));
    const progress = [];
    const result = await finish(cat.loadSetPool('mh3', { onProgress: (percent) => progress.push(percent) }));
    expect(calls).toHaveLength(cat.CATALOGUE_LIMITS.poolPages);
    expect(result.ok).toBe(true);
    expect(result.cards).toHaveLength(16);
    expect(progress).toEqual([18, 36, 55, 100]);
  });

  it('keeps the three sets most recently opened and reads the one it let go again', async () => {
    fetchMock.mockImplementation((url) => listOf(inSet(new URL(url).searchParams.get('q').slice(4, 7))));
    for (const code of ['mh3', 'fdn', 'cmm']) await finish(cat.loadSetPool(code));
    expect(calls).toHaveLength(3);
    await finish(cat.loadSetPool('mh3'));      // used again: fdn is now the one longest unopened
    await finish(cat.loadSetPool('msc'));
    expect(calls).toHaveLength(4);
    await finish(cat.loadSetPool('mh3'));
    await finish(cat.loadSetPool('cmm'));
    expect(calls).toHaveLength(4);
    expect((await finish(cat.loadSetPool('fdn'))).cards).toHaveLength(18);
    expect(calls).toHaveLength(5);
  });

  it('is all or nothing: a page that fails gives no pool, and the retry picks up at that page', async () => {
    const pages = pagedOver(mh3(), 12);
    fetchMock.mockImplementationOnce(pages).mockResolvedValueOnce(reply(500)).mockImplementation(pages);
    const failed = await finish(cat.loadSetPool('mh3'));
    expect(failed).toEqual({ ok: false, cards: [], error: 'Scryfall returned status 500.', paused: false });
    expect(cat.knownByName('Phyrexian Tower')).toBeNull();

    const retried = await finish(cat.loadSetPool('mh3'));
    expect(retried.cards).toEqual(mh3().map(cat.catalogueCard));
    expect(calls.map(call => param(call, 'page'))).toEqual(['1', '2', '2']);
  });

  it('stops between pages when nobody wants the set any more, and resumes when somebody does', async () => {
    fetchMock.mockImplementation(pagedOver(mh3(), 12));
    let wanted = true;
    const stale = await finish(cat.loadSetPool('mh3', {
      shouldRun: () => wanted,
      onProgress: () => { wanted = false; },
    }));
    expect(stale).toEqual({ ok: false, cards: [], error: 'cancelled', paused: false, cancelled: true });
    expect(calls).toHaveLength(1);
    expect((await finish(cat.loadSetPool('mh3'))).cards).toHaveLength(22);
    expect(calls.map(call => param(call, 'page'))).toEqual(['1', '2']);
  });

  it('does not hold a printing twice when the set moved under it between two pages', async () => {
    const cards = mh3();
    // A printing added while the pool was being read pushes the last card of
    // page one onto the top of page two.
    fetchMock.mockImplementation((url) => new URL(url).searchParams.get('page') === '1'
      ? listOf(cards.slice(0, 12), { total_cards: 22, has_more: true }) : listOf(cards.slice(11)));
    const result = await finish(cat.loadSetPool('mh3'));
    expect(result.cards.map(card => card.id)).toEqual(cards.map(card => card.id));
  });

  it('shares one load between two callers and tells both how far along it is', async () => {
    fetchMock.mockImplementation(pagedOver(mh3(), 12));
    const seen = [[], []];
    const [a, b] = await finish(Promise.all([
      cat.loadSetPool('mh3', { onProgress: (percent) => seen[0].push(percent), shouldRun: () => false }),
      cat.loadSetPool('mh3', { onProgress: (percent) => seen[1].push(percent) }),
    ]));
    expect(calls).toHaveLength(2);
    expect(a.cards).toEqual(b.cards);
    expect(a.cards).not.toBe(b.cards);
    expect(seen).toEqual([[55, 100], [55, 100]]);
  });

  it('does not let a progress callback that throws sink the load', async () => {
    fetchMock.mockImplementation(pagedOver(mh3(), 12));
    const result = await finish(cat.loadSetPool('mh3', { onProgress: () => { throw new Error('a broken progress bar'); } }));
    expect(result.cards).toHaveLength(22);
  });

  it('refuses anything that is not a plain set code without a request', async () => {
    const refused = { ok: false, cards: [], error: 'That is not a set code.', paused: false };
    expect(await cat.loadSetPool('mh3 or t:land')).toEqual(refused);
    expect(await cat.loadSetPool('')).toEqual(refused);
    expect(await cat.loadSetPool(null)).toEqual(refused);
    expect(await cat.loadSetPool('m')).toEqual(refused);
    expect(calls).toHaveLength(0);
  });

  it('answers a set with no booster cards with an empty pool, and does not give it one of the three places', async () => {
    fetchMock.mockImplementation((url) => new URL(url).searchParams.get('q').startsWith('set:zzz') ? reply(404) : listOf(mh3()));
    expect(await finish(cat.loadSetPool('zzz'))).toEqual({ ok: true, cards: [] });
    await finish(cat.loadSetPool('zzz'));
    expect(calls).toHaveLength(2);
  });
});

describe('the match cache: warming it and dealing from it', () => {
  it('warms the match cache by the same road a pasted decklist takes, so the lookup that follows needs no request', async () => {
    fetchMock.mockImplementation(collectionOver(fixtureRaw()));
    const result = await finish(cat.prewarmNames(['Sol Ring', 'Fell the Profane // Fell Mire', 'Nazgûl', 'Sol Ring']));
    expect(result).toEqual({ ok: true, notFound: [] });
    expect(identifiersOf(calls[0])).toEqual(['Sol Ring', 'Fell the Profane', 'Nazgûl']);
    expect(scry.readCachedCard('Sol Ring').name).toBe('Sol Ring');
    expect(scry.readCachedCard('Fell the Profane').name).toBe('Fell the Profane // Fell Mire');
    expect((await scry.fetchCardDetails('Nazgûl')).name).toBe('Nazgûl');
    expect(calls).toHaveLength(1);
  });

  it('never answers a refused warm-up by asking for the cards one by one', async () => {
    // The importer's own bulk fetch falls back to /cards/named for every card of a failed batch — a hundred
    // requests, eight a second, straight after Scryfall said no. A Brew Night deck is saved in one click.
    const names = Array.from({ length: 80 }, (_, i) => `Card Number ${i}`);
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    const refused = await finish(cat.prewarmNames(names));
    expect(refused).toMatchObject({ ok: false, failed: true, paused: true, notFound: [] });
    expect(calls).toHaveLength(1);
    expect(calls.every(call => !call.url.includes('/cards/named'))).toBe(true);
    // And while the pause it took lasts, a second save asks nothing at all.
    expect(await finish(cat.prewarmNames(names))).toMatchObject({ ok: false, paused: true });
    expect(calls).toHaveLength(1);
  });

  it('asks only for what the match cache does not already hold', async () => {
    fetchMock.mockImplementation(collectionOver(fixtureRaw()));
    await finish(cat.prewarmNames(['Sol Ring']));
    expect(calls).toHaveLength(1);
    await finish(cat.prewarmNames(['Sol Ring', 'Nazgûl']));
    expect(identifiersOf(calls[1])).toEqual(['Nazgûl']);
    expect(await finish(cat.prewarmNames(['Sol Ring', 'Nazgûl']))).toEqual({ ok: true, notFound: [] });
    expect(calls).toHaveLength(2);
  });

  it('names the cards it could not warm, and warms nothing for an empty list', async () => {
    fetchMock.mockImplementation(collectionOver(fixtureRaw()));
    expect(await finish(cat.prewarmNames(['Sol Ring', 'Grave Pactt']))).toEqual({ ok: false, notFound: ['Grave Pactt'] });
    const count = calls.length;
    expect(await cat.prewarmNames([])).toEqual({ ok: true, notFound: [] });
    expect(await cat.prewarmNames(undefined)).toEqual({ ok: true, notFound: [] });
    expect(calls).toHaveLength(count);
  });

  it('has an empty shelf while the match cache is cold', () => {
    expect(cat.shelfCards()).toEqual([]);
    expect(calls).toHaveLength(0);
  });

  it('deals the shelf from preset cards already in the match cache, every fact marked unknown', () => {
    // Cards of the shipped decklists that are also in the Brew Night pool,
    // stored exactly as a match stores them.
    const seated = ['Sol Ring', 'Llanowar Elves', 'Cultivate', 'Swamp', 'Command Tower'];
    seated.forEach(name => cache.set(cacheKey(name), JSON.stringify(scry.extractCardProperties(raw(name)))));
    // In the cache, but in no preset: not on the shelf.
    cache.set(cacheKey('Nazgûl'), JSON.stringify(scry.extractCardProperties(raw('Nazgûl'))));
    const shelf = cat.shelfCards();
    expect(shelf.map(card => card.name).sort()).toEqual([...seated].sort());
    shelf.forEach(card => {
      expect(card.known).toEqual({ price: false, rank: false, legality: false });
      expect([card.usd, card.edhrecRank, card.legalCommander]).toEqual([null, null, null]);
      expect(cat.knownCard(card.id)).toBe(card);
    });
    expect(cat.knownByName('swamp').typeLine).toBe('Basic Land — Swamp');
    expect(calls).toHaveLength(0);
    expect(writes).toEqual([]);
  });

  it('puts a card on the shelf once, however many of the decklists run it, and looks each name up once', () => {
    cache.set(cacheKey('Sol Ring'), JSON.stringify(scry.extractCardProperties(raw('Sol Ring'))));
    const lists = Object.values(PRESETS).map(preset => parseDecklist(preset.decklist));
    expect(lists.filter(list => list.includes('Sol Ring')).length).toBeGreaterThan(1);
    reads.length = 0;
    expect(cat.shelfCards().map(card => card.name)).toEqual(['Sol Ring']);
    // Thirty Forests in a list are one name, not thirty reads.
    expect(reads).toHaveLength(new Set(lists.flat()).size);
  });

  it('puts a card on the shelf once when the match cache has filed it under two names', () => {
    // The fuzzy lookup files a card under whatever was typed, so one card can
    // sit under its own name and under a neighbour's.
    const elves = JSON.stringify(scry.extractCardProperties(raw('Llanowar Elves')));
    cache.set(cacheKey('Llanowar Elves'), elves);
    cache.set(cacheKey('Elvish Mystic'), elves);
    expect(cat.shelfCards().map(card => card.name)).toEqual(['Llanowar Elves']);
  });

  it('uses the facts the session already has for a shelf card, and keeps them', () => {
    cache.set(cacheKey('Sol Ring'), JSON.stringify(scry.extractCardProperties(raw('Sol Ring'))));
    const full = cat.catalogueCard(raw('Sol Ring'));
    cat.rememberCards([full]);
    expect(cat.shelfCards()).toEqual([full]);
    expect(cat.knownByName('Sol Ring')).toBe(full);
  });

  it('keeps a token that polluted the match cache off the shelf, and leaves the entry alone', () => {
    const token = scry.extractCardProperties({ ...raw('Llanowar Elves'), layout: 'token', type_line: 'Token Creature — Elf Druid' });
    cache.set(cacheKey('Llanowar Elves'), JSON.stringify(token));
    expect(cat.shelfCards()).toEqual([]);
    expect(cache.has(cacheKey('Llanowar Elves'))).toBe(true);
    expect(writes).toEqual([]);
  });
});

describe('the catalogue\'s own memory', () => {
  it('puts back in the registry what it had let go, when a page or a pool is served from memory', async () => {
    fetchMock.mockImplementation((url) => listOf(new URL(url).searchParams.get('q').startsWith('set:') ? inSet('mh3') : [raw('Sol Ring')]));
    const [ring] = (await finish(cat.searchCatalogue('otag:ramp'))).cards;
    const [marauder] = (await finish(cat.loadSetPool('mh3'))).cards;
    // An evening's worth of other cards: the same real cards under other ids.
    const real = fixtureRaw().map(cat.catalogueCard);
    const crowd = [];
    for (let copy = 0; crowd.length < cat.CATALOGUE_LIMITS.cards; copy += 1) real.forEach(card => crowd.push({ ...card, id: `${card.id}/${copy}` }));
    cat.rememberCards(crowd);
    expect([cat.knownCard(ring.id), cat.knownCard(marauder.id)]).toEqual([null, null]);

    await cat.searchCatalogue('otag:ramp');
    await cat.loadSetPool('mh3');
    expect(cat.knownCard(ring.id)).toBe(ring);
    expect(cat.knownCard(marauder.id)).toBe(marauder);
    expect(calls).toHaveLength(2);
  });

  it('writes nothing to localStorage, whatever it is asked', async () => {
    fetchMock.mockImplementation((url, init) => url.endsWith('/collection') ? collectionOver(fixtureRaw())(url, init)
      : url.endsWith('/sets') ? reply(200, { data: OWN.sets })
      : listOf(inSet('mh3')));
    await finish(cat.searchCatalogue('set:mh3'));
    await finish(cat.resolveNames(['Sol Ring', 'Grave Pact', 'Grave Pactt']));
    await finish(cat.listBoosterSets({ today: '2026-11-27' }));
    await finish(cat.loadSetPool('mh3'));
    cat.rememberCards(fixtureRaw().map(cat.catalogueCard));
    cat.shelfCards();
    expect(calls).toHaveLength(4);
    expect(writes).toEqual([]);
    expect(cache.size).toBe(0);
  });

  it('forgets all of it when cleared: cards, pages, sets and pools are asked for again', async () => {
    fetchMock.mockImplementation((url) => url.endsWith('/sets') ? reply(200, { data: OWN.sets }) : listOf(inSet('mh3')));
    await finish(cat.searchCatalogue('set:mh3'));
    await finish(cat.listBoosterSets({ today: '2026-11-27' }));
    await finish(cat.loadSetPool('mh3'));
    expect(cat.knownByName('Phyrexian Tower')).not.toBeNull();
    expect(calls).toHaveLength(3);

    cat.clearCatalogueMemory();
    expect(cat.knownByName('Phyrexian Tower')).toBeNull();
    await finish(cat.searchCatalogue('set:mh3'));
    await finish(cat.listBoosterSets({ today: '2026-11-27' }));
    await finish(cat.loadSetPool('mh3'));
    expect(calls).toHaveLength(6);
  });
});
