import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../cardDatabase.js', () => ({
  LOCAL_CARD_DATABASE: {
    offlinefixture: { id: 'local-fixture', name: 'Offline Fixture', imageUrl: '', typeLine: 'Creature' },
  },
}));

const START = Date.parse('2026-01-01T00:00:00Z');
const rawCard = (name) => ({ id: `fixture-${name}`, name, type_line: 'Creature', oracle_text: '', mana_cost: '{1}' });
const reply = (status, data = {}, retryAfter) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: (name) => name.toLowerCase() === 'retry-after' ? retryAfter ?? null : null },
  json: async () => data,
});

let api;
let fetchMock;
let calls;
let cache;

beforeEach(async () => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
  vi.resetModules();
  cache = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key) => cache.get(key) ?? null,
    setItem: (key, value) => cache.set(key, value),
    removeItem: (key) => cache.delete(key),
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
  api = await import('../scryfall.js');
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

describe('shared Scryfall request pacing', () => {
  it('paces concurrent named, token, autocomplete, and collection endpoints with JSON headers', async () => {
    fetchMock.mockImplementation((url) => {
      if (url.includes('/named')) return reply(200, rawCard('Named Fixture'));
      if (url.includes('/search')) return reply(200, { data: [rawCard('Token Fixture')] });
      if (url.includes('/autocomplete')) return reply(200, { data: ['Suggested Fixture'] });
      return reply(200, { data: [rawCard('Bulk Fixture')] });
    });
    const result = await finish(Promise.all([
      api.fetchCardDetails('Named Fixture'), api.fetchTokenDetails('Token Fixture'),
      api.autocompleteCardName('Suggested'), api.bulkFetchCards(['Bulk Fixture']),
      api.autocompleteCardName('Another'),
    ]));
    expect(result[0].name).toBe('Named Fixture');
    expect(result[1].name).toBe('Token Fixture');
    expect(result[2]).toEqual(['Suggested Fixture']);
    expect(result[3].cards['Bulk Fixture'].name).toBe('Bulk Fixture');
    expect(calls.map(call => call.at)).toEqual([0, 120, 240, 360, 960]);
    expect(calls.every(call => call.init.headers.Accept === 'application/json')).toBe(true);
    expect(calls[3].init.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(calls[3].init.body).identifiers).toEqual([{ name: 'Bulk Fixture' }]);
  });

  it('paces the exact-to-fuzzy fallback behind already queued work', async () => {
    fetchMock.mockImplementation((url) => url.includes('exact=') ? reply(404)
      : url.includes('fuzzy=') ? reply(200, rawCard('Corrected Fixture')) : reply(200, { data: [] }));
    const result = await finish(Promise.all([
      api.fetchCardDetails('Typo Fixture'), api.autocompleteCardName('Next'),
    ]));
    expect(result[0].name).toBe('Corrected Fixture');
    expect(calls.map(call => call.at)).toEqual([0, 120, 240]);
    expect(calls[2].url).toContain('fuzzy=');
  });

  it('deduplicates simultaneous normalized names and serves later lookups from cache', async () => {
    fetchMock.mockResolvedValue(reply(200, rawCard('Shared Fixture')));
    const result = await finish(Promise.all([
      api.fetchCardDetails('Shared Fixture'), api.fetchCardDetails(' shared fixture '),
    ]));
    expect(result[0]).toEqual(result[1]);
    expect(await api.fetchCardDetails('SHARED FIXTURE')).toEqual(result[0]);
    expect(calls).toHaveLength(1);
  });

  it('paces collection chunks and completes progress while preserving warm-cache imports', async () => {
    const names = Array.from({ length: 151 }, (_, i) => `Bulk Fixture ${i}`);
    fetchMock.mockImplementation((url, init) => reply(200, {
      data: JSON.parse(init.body).identifiers.map(({ name }) => rawCard(name)),
    }));
    const progress = vi.fn();
    const result = await finish(api.bulkFetchCards(names, progress));
    expect(Object.keys(result.cards)).toEqual(names);
    expect(result.notFound).toEqual([]);
    expect(calls.map(call => call.at)).toEqual([0, 600, 1200]);
    expect(progress).toHaveBeenLastCalledWith(100, names.at(-1));
    const warm = await api.bulkFetchCards(names);
    expect(warm).toEqual(result);
    expect(calls).toHaveLength(3);
  });

  it('handles more than 128 simultaneous cold scenario cards without placeholders', async () => {
    const names = Array.from({ length: 160 }, (_, i) => `Scenario Fixture ${i}`);
    fetchMock.mockImplementation(url => reply(200, rawCard(new URL(url).searchParams.get('exact'))));
    const result = await finish(Promise.all(names.map(name => api.fetchCardDetails(name))));
    expect(result.map(card => card.name)).toEqual(names);
    expect(result.every(card => !card.error)).toBe(true);
    expect(calls).toHaveLength(160);
    expect(calls.every((call, i) => call.at === i * 120)).toBe(true);
  });

  it('bounds excessive queued work without unpaced requests or an unhandled rejection', async () => {
    fetchMock.mockResolvedValue(reply(200, { data: ['Fixture'] }));
    const result = await finish(Promise.all(Array.from({ length: 1025 }, () => api.autocompleteCardName('Fixture'))));
    expect(calls).toHaveLength(1024);
    expect(result.filter(value => value.length === 1)).toHaveLength(1024);
    expect(result.at(-1)).toEqual([]);
    expect(calls.at(-1).at).toBe(1023 * 120);
  });
});

describe('Scryfall rate-limit recovery', () => {
  it('honors Retry-After seconds and makes other endpoints wait behind the cooldown', async () => {
    fetchMock.mockResolvedValueOnce(reply(429, {}, '2'))
      .mockResolvedValueOnce(reply(200, rawCard('Retry Fixture')))
      .mockResolvedValueOnce(reply(200, { data: ['Other Fixture'] }));
    const result = await finish(Promise.all([
      api.fetchCardDetails('Retry Fixture'), api.autocompleteCardName('Other'),
    ]));
    expect(result[0].name).toBe('Retry Fixture');
    expect(result[1]).toEqual(['Other Fixture']);
    expect(calls.map(call => call.at)).toEqual([0, 2000, 2120]);
  });

  it('honors an HTTP-date Retry-After value', async () => {
    fetchMock.mockResolvedValueOnce(reply(429, {}, new Date(START + 3000).toUTCString()))
      .mockResolvedValueOnce(reply(200, rawCard('Date Fixture')));
    const card = await finish(api.fetchCardDetails('Date Fixture'));
    expect(card.name).toBe('Date Fixture');
    expect(calls.map(call => call.at)).toEqual([0, 3000]);
  });

  it.each([undefined, 'invalid', '-1', 'Thu, 01 Jan 1970 00:00:00 GMT'])(
    'uses bounded exponential retries for Retry-After %s and pauses all queued work on exhaustion', async retryAfter => {
      fetchMock.mockResolvedValue(reply(429, {}, retryAfter));
      const result = await finish(Promise.all([
        api.fetchCardDetails('Limited Fixture'), api.autocompleteCardName('Other'),
      ]));
      expect(result[0].error).toBe(true);
      expect(result[1]).toEqual([]);
      expect(calls.map(call => call.at)).toEqual([0, 1000, 3000]);
      expect(await api.autocompleteCardName('Still paused')).toEqual([]);
      expect(calls).toHaveLength(3);
      await vi.advanceTimersByTimeAsync(60000);
      fetchMock.mockResolvedValue(reply(200, rawCard('Recovered Fixture')));
      expect((await finish(api.fetchCardDetails('Limited Fixture'))).name).toBe('Recovered Fixture');
      expect(calls.at(-1).at).toBe(63000);
    },
  );

  it('honors long cooldowns without occupying the queue for an unbounded retry delay', async () => {
    fetchMock.mockResolvedValue(reply(429, {}, '90'));
    const card = await finish(api.fetchCardDetails('Long Cooldown Fixture'));
    expect(card.error).toBe(true);
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(89999);
    expect(await api.autocompleteCardName('Still paused')).toEqual([]);
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    fetchMock.mockResolvedValue(reply(200, { data: ['Available Fixture'] }));
    expect(await finish(api.autocompleteCardName('Available'))).toEqual(['Available Fixture']);
    expect(calls.at(-1).at).toBe(90000);
  });

  it('serves cached cards and tokens during a shared rate-limit pause', async () => {
    fetchMock.mockResolvedValueOnce(reply(200, rawCard('Cached Fixture')))
      .mockResolvedValueOnce(reply(200, { data: [rawCard('Cached Token')] }));
    await finish(Promise.all([api.fetchCardDetails('Cached Fixture'), api.fetchTokenDetails('Cached Token')]));
    fetchMock.mockResolvedValue(reply(429, {}, '90'));
    await finish(api.autocompleteCardName('Limited'));
    const count = calls.length;
    expect((await api.fetchCardDetails('Cached Fixture')).name).toBe('Cached Fixture');
    expect((await api.fetchTokenDetails('Cached Token')).name).toBe('Cached Token');
    expect(calls).toHaveLength(count);
  });
});

describe('bulk fallback and stalled requests', () => {
  it('never fans an exhausted collection rate limit into named requests or later chunks', async () => {
    fetchMock.mockResolvedValue(reply(429));
    const names = ['Offline Fixture', ...Array.from({ length: 80 }, (_, i) => `Missing Fixture ${i}`)];
    const progress = vi.fn();
    const result = await finish(api.bulkFetchCards(names, progress));
    expect(result.cards['Offline Fixture'].id).toBe('local-fixture');
    expect(result.notFound).toEqual(names.slice(1));
    expect(calls).toHaveLength(3);
    expect(calls.every(call => call.url.endsWith('/collection'))).toBe(true);
    expect(progress).toHaveBeenLastCalledWith(100, names.at(-1));
    expect(cache.size).toBe(0);
  });

  it('does not fan a collection access block into named requests', async () => {
    fetchMock.mockResolvedValue(reply(403));
    const result = await finish(api.bulkFetchCards(['Blocked Fixture', 'Offline Fixture']));
    expect(result.notFound).toEqual(['Blocked Fixture']);
    expect(result.cards['Offline Fixture'].id).toBe('local-fixture');
    expect(calls).toHaveLength(1);
  });

  it('retains paced per-card fallback for an ordinary collection failure', async () => {
    fetchMock.mockImplementation(url => url.endsWith('/collection') ? reply(500)
      : reply(200, rawCard(new URL(url).searchParams.get('exact'))));
    const result = await finish(api.bulkFetchCards(['First Fixture', 'Second Fixture']));
    expect(Object.keys(result.cards)).toEqual(['First Fixture', 'Second Fixture']);
    expect(result.notFound).toEqual([]);
    expect(calls.map(call => call.at)).toEqual([0, 600, 720]);
  });

  it('retains collection not-found results without unnecessary named retries', async () => {
    fetchMock.mockResolvedValue(reply(200, { data: [], not_found: [{ name: 'Unknown Fixture' }] }));
    expect(await finish(api.bulkFetchCards(['Unknown Fixture']))).toEqual({ cards: {}, notFound: ['Unknown Fixture'] });
    expect(calls).toHaveLength(1);
  });

  it('allows recovery after a network failure and does not cache offline metadata', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(reply(200, rawCard('Offline Fixture')));
    expect((await finish(api.fetchCardDetails('Offline Fixture'))).id).toBe('local-fixture');
    expect(cache.size).toBe(0);
    expect((await finish(api.fetchCardDetails('Offline Fixture'))).id).toBe('fixture-Offline Fixture');
    expect(calls.map(call => call.at)).toEqual([0, 120]);
  });

  it.each(['headers', 'body'])('times out stalled %s, aborts the request, and releases queued work', async phase => {
    const stalled = new Promise(() => {});
    fetchMock.mockImplementationOnce(() => phase === 'headers' ? stalled
      : { ...reply(200), json: () => stalled })
      .mockResolvedValueOnce(reply(200, { data: ['Next Fixture'] }));
    const result = await finish(Promise.all([
      api.bulkFetchCards(['Stalled Fixture', 'Offline Fixture']), api.autocompleteCardName('Next'),
    ]));
    expect(result[0].notFound).toEqual(['Stalled Fixture']);
    expect(result[0].cards['Offline Fixture'].id).toBe('local-fixture');
    expect(result[1]).toEqual(['Next Fixture']);
    expect(calls).toHaveLength(2);
    expect(calls[0].init.signal.aborted).toBe(true);
    expect(calls.map(call => call.at)).toEqual([0, 15000]);
  });

  it('still returns successful network data when browser storage is unavailable', async () => {
    vi.stubGlobal('localStorage', undefined);
    fetchMock.mockResolvedValue(reply(200, rawCard('Storage Fixture')));
    expect((await finish(api.fetchCardDetails('Storage Fixture'))).name).toBe('Storage Fixture');
    expect(calls).toHaveLength(1);
  });
});

describe('creature cards and token art with the same name',()=>{
  const name='Fanatic of Rhonas';
  const original={...rawCard(name),layout:'normal',type_line:'Creature — Snake Druid',oracle_text:'Eternalize {2}{G}{G}',mana_cost:'{1}{G}',power:'1',toughness:'4'};
  const token={...rawCard(name),layout:'token',type_line:'Token Creature — Zombie Snake Druid',oracle_text:'{T}: Add {G}.',mana_cost:'',power:'4',toughness:'4'};
  it('fetching token art never overwrites a cached creature or its eternalize text',async()=>{
    fetchMock.mockImplementation(url=>url.includes('/search')?reply(200,{data:[token]}):reply(200,original));
    const creature=await finish(api.fetchCardDetails(name)),art=await finish(api.fetchTokenDetails(name));
    expect(art.layout).toBe('token');expect(await api.fetchCardDetails(name)).toEqual(creature);expect(await api.fetchTokenDetails(name)).toEqual(art);expect(calls).toHaveLength(2);
    expect(JSON.parse(cache.get('scryfall_card_v3_fanaticofrhonas')).rulesText).toContain('Eternalize');
  });
  it('fetching token art first leaves the ordinary card lookup uncached',async()=>{
    fetchMock.mockImplementation(url=>url.includes('/search')?reply(200,{data:[token]}):reply(200,original));
    await finish(api.fetchTokenDetails(name));expect(cache.has('scryfall_card_v3_fanaticofrhonas')).toBe(false);
    expect((await finish(api.fetchCardDetails(name))).layout).toBe('normal');expect(calls).toHaveLength(2);
  });
  it.each(['single','bulk'])('%s import repairs a legacy cache polluted by a token printing',async mode=>{
    cache.set('scryfall_card_v3_fanaticofrhonas',JSON.stringify(api.extractCardProperties(token)));
    fetchMock.mockResolvedValue(mode==='single'?reply(200,original):reply(200,{data:[original],not_found:[]}));
    const result=mode==='single'?await finish(api.fetchCardDetails(name)):(await finish(api.bulkFetchCards([name]))).cards[name];
    expect(result.rulesText).toContain('Eternalize');expect(result.typeLine).toBe('Creature — Snake Druid');expect(calls).toHaveLength(1);
  });
});
