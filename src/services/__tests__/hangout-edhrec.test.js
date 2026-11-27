// 0.96.0 — Brew Night's seasoning: a commander's page on EDHREC.
//
// The endpoint is unofficial and undocumented, so two things are pinned here
// and nothing else is trusted:
//
//  - THE SHAPE, against a real page. `fixtures/hangout-edhrec.json` is a page
//    as the endpoint sent it on 2026-11-27, trimmed to a few cards a list; the
//    parser and the ranking are read off that, never off a page typed to fit.
//  - THE MANNERS. One request at a time and a second apart, a page remembered
//    for as long as the endpoint says it is fresh, eight seconds and no more
//    for an answer — and every failure a value. A commander with no page is a
//    403 with an XML body, a hung socket never answers, a page can change
//    shape overnight: each of them is `{ ok: false }` and none of them throws.
//
// No real fetch can escape: every test supplies its own network.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { edhrecSlug, parseCommanderPage, synergyNames } from '../edhrec';
import { fixtureCard, fixtureCards } from './hangout-fixture';

const RECORDED = readFileSync(new URL('./fixtures/hangout-edhrec.json', import.meta.url), 'utf8');
/** The recorded page, fresh every time: a test may take it apart. */
const recordedPage = () => JSON.parse(RECORDED).page;
const MISS_BODY = JSON.parse(RECORDED).miss;
const recordedViews = () => recordedPage().container.json_dict.cardlists.flatMap(list => list.cardviews);

const MEREN = 'Meren of Clan Nel Toth';
const MEREN_URL = 'https://json.edhrec.com/pages/commanders/meren-of-clan-nel-toth.json';

describe('edhrecSlug', () => {
  it('writes every single-named card on the recorded page the way the site slugs it', () => {
    const single = recordedViews().filter(view => !view.name.includes(' // '));
    expect(single.length).toBeGreaterThan(15);
    for (const view of single) expect(edhrecSlug(view.name)).toBe(view.sanitized);
  });

  it('takes the front face of a two-faced card', () => {
    expect(edhrecSlug(fixtureCard('Sephiroth, Fabled SOLDIER').name)).toBe('sephiroth-fabled-soldier');
    expect(edhrecSlug(fixtureCard('Malakir Rebirth').name)).toBe('malakir-rebirth');
  });

  it('folds diacritics rather than dropping the letter under them', () => {
    expect(edhrecSlug(fixtureCard('Nazgûl').name)).toBe('nazgul');
    expect(edhrecSlug(fixtureCard('Lórien Revealed').name)).toBe('lorien-revealed');
  });

  it('drops punctuation, keeps a hyphen the name already has and never doubles one', () => {
    expect(edhrecSlug("Atraxa, Praetors' Voice")).toBe('atraxa-praetors-voice');
    expect(edhrecSlug('Sakura-Tribe Elder')).toBe('sakura-tribe-elder');
    expect(edhrecSlug('  Kozilek,  the Great Distortion ')).toBe('kozilek-the-great-distortion');
    expect(edhrecSlug('Minsc & Boo, Timeless Heroes')).toBe('minsc-boo-timeless-heroes');
  });

  it('gives every card of the pool a slug made of nothing but a-z, 0-9 and single hyphens', () => {
    for (const card of fixtureCards()) expect(edhrecSlug(card.name)).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('has no slug for a name that is not a name', () => {
    for (const nothing of ['', '   ', '!!!', null, undefined, 42, {}, ['Meren']]) expect(edhrecSlug(nothing)).toBe('');
  });
});

describe('parseCommanderPage — the recorded page', () => {
  it('reads how many decks the commander leads and its themes, most built first', () => {
    const page = parseCommanderPage(recordedPage());
    expect(page.numDecks).toBe(22889);
    expect(page.themes).toHaveLength(6);
    expect(page.themes[0]).toEqual({ slug: 'reanimator', label: 'Reanimator', count: 1951 });
    expect(page.themes.map(theme => theme.slug)).toEqual(['reanimator', 'aristocrats', 'graveyard', 'sacrifice', 'combo', 'birthing-pod']);
    expect(page.themes.map(theme => theme.count)).toEqual([...page.themes.map(theme => theme.count)].sort((a, b) => b - a));
  });

  it('keeps the lists in the order of the page, each with its tag and its header', () => {
    const page = parseCommanderPage(recordedPage());
    expect(page.lists.map(list => [list.tag, list.header])).toEqual([
      ['newcards', 'New Cards'], ['topcards', 'Top Cards'], ['creatures', 'Creatures'], ['instants', 'Instants'],
      ['sorceries', 'Sorceries'], ['utilityartifacts', 'Utility Artifacts'], ['lands', 'Lands']
    ]);
    expect(page.lists[1].cards.map(card => card.name)).toEqual(['Sakura-Tribe Elder', 'Spore Frog', 'Victimize', 'Plaguecrafter']);
  });

  it('carries the four facts of a card across exactly, and nothing else', () => {
    const page = parseCommanderPage(recordedPage());
    const views = recordedViews();
    const cards = page.lists.flatMap(list => list.cards);
    expect(cards).toHaveLength(views.length);
    cards.forEach((card, i) => expect(card).toEqual({
      name: views[i].name, synergy: views[i].synergy, numDecks: views[i].num_decks, potentialDecks: views[i].potential_decks
    }));
    const frog = page.lists[1].cards[1];
    expect(frog.name).toBe('Spore Frog');
    expect(frog.synergy).toBeCloseTo(0.698, 3);
    expect(frog.numDecks).toBe(17235);
    expect(frog.potentialDecks).toBe(22889);
  });

  it('keeps a land that is also a spell in both lists the page files it under', () => {
    const page = parseCommanderPage(recordedPage());
    const listsWith = (name) => page.lists.filter(list => list.cards.some(card => card.name === name)).map(list => list.tag);
    expect(listsWith('Malakir Rebirth')).toEqual(['instants', 'lands']);
    expect(listsWith('Disciple of Freyalise')).toEqual(['creatures', 'lands']);
  });

  it('reads the themes from the tag panel when the top-level list is gone', () => {
    const json = recordedPage();
    delete json.tag_counts;
    expect(parseCommanderPage(json).themes[0]).toEqual({ slug: 'reanimator', label: 'Reanimator', count: 1951 });
    delete json.panels;
    expect(parseCommanderPage(json).themes).toEqual([]);
  });
});

describe('parseCommanderPage — a shape that has moved', () => {
  it('answers null for anything that is not a commander page', () => {
    const noLists = recordedPage();
    delete noLists.container.json_dict.cardlists;
    const noDict = recordedPage();
    noDict.container = { title: noDict.container.title };
    for (const notAPage of [null, undefined, 'Access Denied', 42, [], {}, { redirect: '/commanders/meren-of-clan-nel-toth' }, noLists, noDict]) {
      expect(parseCommanderPage(notAPage)).toBeNull();
    }
  });

  it('answers null when the page lists cards and not one of them can be read', () => {
    const json = recordedPage();
    for (const list of json.container.json_dict.cardlists) {
      list.cardviews = list.cardviews.map(view => ({ ...view, name: undefined, label: view.name }));
    }
    expect(parseCommanderPage(json)).toBeNull();
  });

  it('reads a page with no cards at all as a page with no cards, not as a failure', () => {
    const json = recordedPage();
    json.container.json_dict.cardlists = [];
    expect(parseCommanderPage(json)).toEqual({ numDecks: 22889, themes: expect.any(Array), lists: [] });
  });

  it('drops a card with no name and a list left with nothing, and still reads the rest', () => {
    const json = recordedPage();
    const lists = json.container.json_dict.cardlists;
    lists[0].cardviews = lists[0].cardviews.map(view => ({ ...view, name: '' }));
    delete lists[1].cardviews[0].name;
    lists[2].cardviews = 'three creatures';
    const page = parseCommanderPage(json);
    expect(page.lists.map(list => list.tag)).toEqual(['topcards', 'instants', 'sorceries', 'utilityartifacts', 'lands']);
    expect(page.lists[0].cards.map(card => card.name)).toEqual(['Spore Frog', 'Victimize', 'Plaguecrafter']);
  });

  it('holds a figure the page no longer carries as null, never as a guessed zero', () => {
    const json = recordedPage();
    delete json.tag_counts[0].count;
    json.tag_counts[1].value = '';
    const [frog] = json.container.json_dict.cardlists[1].cardviews.filter(view => view.name === 'Spore Frog');
    delete frog.synergy;
    frog.num_decks = '17235';
    delete frog.potential_decks;
    delete json.container.json_dict.card;
    const page = parseCommanderPage(json);
    expect(page.numDecks).toBeNull();
    expect(page.lists[1].cards[1]).toEqual({ name: 'Spore Frog', synergy: null, numDecks: null, potentialDecks: null });
    // A theme with no count goes last; one with no label goes by its slug.
    expect(page.themes.at(-1)).toEqual({ slug: 'reanimator', label: 'Reanimator', count: null });
    expect(page.themes[0]).toEqual({ slug: 'aristocrats', label: 'aristocrats', count: 1526 });
  });
});

describe('synergyNames', () => {
  const page = () => parseCommanderPage(recordedPage());

  it('ranks across every list by synergy, highest first, though no list is in that order', () => {
    expect(synergyNames(page()).map(card => card.name)).toEqual([
      'Spore Frog', 'Plaguecrafter', 'Sakura-Tribe Elder', 'Victimize', 'Accursed Marauder', 'Entomb', 'Reanimate',
      "Ashnod's Altar", 'Simulacrum Shaper', 'Avacyn, Angel of Horror', 'Llanowar Elves', 'Life // Death',
      'Disciple of Freyalise', 'Command Tower', 'Malakir Rebirth'
    ]);
    const synergies = synergyNames(page()).map(card => card.synergy);
    expect(synergies).toEqual([...synergies].sort((a, b) => b - a));
  });

  it('gives inclusion as the share of the decks that could run the card and do', () => {
    const byName = Object.fromEntries(synergyNames(page()).map(card => [card.name, card]));
    expect(byName['Spore Frog']).toEqual({ name: 'Spore Frog', synergy: expect.closeTo(0.698, 3), inclusion: 17235 / 22889 });
    // A card printed this year is measured against the decks built since, not
    // against all 22,889 — the page says so card by card.
    expect(byName['Simulacrum Shaper'].inclusion).toBe(836 / 3898);
  });

  it('names a card once however many lists file it', () => {
    const names = synergyNames(page()).map(card => card.name);
    expect(names.filter(name => name === 'Malakir Rebirth')).toHaveLength(1);
    expect(names.filter(name => name === 'Disciple of Freyalise')).toHaveLength(1);
    expect(new Set(names).size).toBe(names.length);
  });

  it('keeps the better figure should two lists ever disagree about a card', () => {
    const json = recordedPage();
    const lands = json.container.json_dict.cardlists.find(list => list.tag === 'lands');
    lands.cardviews.find(view => view.name === 'Malakir Rebirth').synergy = 0.001;
    const rebirth = synergyNames(parseCommanderPage(json)).filter(card => card.name === 'Malakir Rebirth');
    expect(rebirth).toEqual([{ name: 'Malakir Rebirth', synergy: expect.closeTo(0.0335, 4), inclusion: 3042 / 22889 }]);
  });

  it("leaves out basic lands and the cards the commander's decks play less than their colours do", () => {
    const listed = page().lists.flatMap(list => list.cards).map(card => card.name);
    const names = synergyNames(page()).map(card => card.name);
    for (const absent of ['Swamp', 'Forest', 'Putrefy', 'Cultivate', 'Heroic Intervention']) {
      expect(listed).toContain(absent);
      expect(names).not.toContain(absent);
    }
  });

  it('leaves out a card whose synergy the page no longer carries', () => {
    const json = recordedPage();
    for (const view of json.container.json_dict.cardlists.flatMap(list => list.cardviews)) {
      if (view.name === 'Spore Frog') delete view.synergy;
    }
    const names = synergyNames(parseCommanderPage(json)).map(card => card.name);
    expect(names[0]).toBe('Plaguecrafter');
    expect(names).not.toContain('Spore Frog');
  });

  it('gives an inclusion of null where the page gives no decks to divide by', () => {
    const json = recordedPage();
    for (const view of json.container.json_dict.cardlists.flatMap(list => list.cardviews)) {
      if (view.name === 'Spore Frog') view.potential_decks = 0;
    }
    expect(synergyNames(parseCommanderPage(json))[0]).toEqual({ name: 'Spore Frog', synergy: expect.closeTo(0.698, 3), inclusion: null });
  });

  it('stops at the limit, which is forty unless the caller says', () => {
    expect(synergyNames(page(), { limit: 3 }).map(card => card.name)).toEqual(['Spore Frog', 'Plaguecrafter', 'Sakura-Tribe Elder']);
    expect(synergyNames(page(), { limit: 0 })).toEqual([]);
    expect(synergyNames(page(), { limit: -5 })).toEqual([]);
    // The recorded page is trimmed to fifteen names, so the default needs a
    // longer list than it has: sixty of the pool's names, numbered in order.
    const sixty = fixtureCards().slice(0, 60).map((card, i) => ({ name: card.name, synergy: (i + 1) / 100, numDecks: 1, potentialDecks: 2 }));
    const many = { lists: [{ tag: 'all', header: 'All', cards: sixty }] };
    expect(synergyNames(many)).toHaveLength(40);
    expect(synergyNames(many, { limit: 'lots' })).toHaveLength(40);
  });

  it('takes the result of a fetch as it comes, and has no names for one that failed', () => {
    expect(synergyNames({ ok: true, ...page() })).toEqual(synergyNames(page()));
    for (const nothing of [null, undefined, { ok: false, reason: 'missing' }, { lists: 'none' }, { lists: [null, { cards: null }] }]) {
      expect(synergyNames(nothing)).toEqual([]);
    }
  });

  it('names a two-faced card by its front face, as the page does — so the catalogue must find one that way', () => {
    const names = synergyNames(page()).map(card => card.name);
    const pool = new Map(fixtureCards().flatMap(card => [[card.name, card], [card.frontName, card]]));
    const held = names.filter(name => pool.has(name));
    expect(held).toHaveLength(10);
    expect(pool.get('Malakir Rebirth').name).toBe('Malakir Rebirth // Malakir Mire');
    expect(pool.has('Malakir Rebirth // Malakir Mire')).toBe(true);
    expect(names).not.toContain('Malakir Rebirth // Malakir Mire');
  });
});

describe('fetchCommanderPage', () => {
  const START = Date.parse('2026-11-27T00:00:00Z');
  const MINUTE = 60 * 1000;
  const reply = (status, body) => ({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    text: async () => body,
    // The module must never read a body as JSON on trust: a miss is XML.
    json: async () => { throw new Error('response.json() was called blind'); }
  });
  const page200 = () => reply(200, JSON.stringify(recordedPage()));

  let api;
  let fetchMock;
  let calls;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(START);
    vi.resetModules();
    calls = [];
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', (url, init) => {
      calls.push({ url, init, at: Date.now() - START });
      return fetchMock(url, init);
    });
    // Every test supplies an explicit network result; no real fetch can escape.
    fetchMock.mockImplementation(() => { throw new Error('Unexpected mocked request'); });
    api = await import('../edhrec');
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

  it("asks for the commander's page by slug and hands back the parsed page", async () => {
    fetchMock.mockResolvedValue(page200());
    const result = await finish(api.fetchCommanderPage(MEREN));
    expect(calls.map(call => call.url)).toEqual([MEREN_URL]);
    expect(result).toEqual({ ok: true, ...parseCommanderPage(recordedPage()) });
    expect(synergyNames(result)[0].name).toBe('Spore Frog');
  });

  it('sends nothing but an Accept header: no cookie, no referrer, nothing about the player', async () => {
    fetchMock.mockResolvedValue(page200());
    await finish(api.fetchCommanderPage(MEREN));
    const { init } = calls[0];
    expect(init.headers).toEqual({ Accept: 'application/json' });
    expect(init.credentials).toBe('omit');
    expect(init.referrerPolicy).toBe('no-referrer');
    expect(init.method).toBeUndefined();
    expect(init.body).toBeUndefined();
  });

  it('puts the theme before the price tier', async () => {
    fetchMock.mockResolvedValue(page200());
    await finish(api.fetchCommanderPage(MEREN, { theme: 'reanimator', tier: 'budget' }));
    await finish(api.fetchCommanderPage(MEREN, { tier: 'expensive' }));
    await finish(api.fetchCommanderPage(MEREN, { theme: 'Birthing Pod' }));
    expect(calls.map(call => call.url)).toEqual([
      'https://json.edhrec.com/pages/commanders/meren-of-clan-nel-toth/reanimator/budget.json',
      'https://json.edhrec.com/pages/commanders/meren-of-clan-nel-toth/expensive.json',
      'https://json.edhrec.com/pages/commanders/meren-of-clan-nel-toth/birthing-pod.json'
    ]);
  });

  it('lets neither a theme nor a tier add a segment or a query to the path', async () => {
    fetchMock.mockResolvedValue(reply(403, MISS_BODY));
    await finish(api.fetchCommanderPage(MEREN, { theme: '../../cards/sol-ring?x=1#y', tier: 'cheap/../x' }));
    expect(calls.map(call => call.url)).toEqual(['https://json.edhrec.com/pages/commanders/meren-of-clan-nel-toth/cardssol-ringx1y.json']);
  });

  it('asks about a two-faced commander by its front face', async () => {
    fetchMock.mockResolvedValue(page200());
    await finish(api.fetchCommanderPage(fixtureCard('Sephiroth, Fabled SOLDIER').name));
    expect(calls[0].url).toBe('https://json.edhrec.com/pages/commanders/sephiroth-fabled-soldier.json');
  });

  it('reads the 403 and XML of a commander with no page as missing, without parsing the body', async () => {
    expect(MISS_BODY.startsWith('<?xml')).toBe(true);
    fetchMock.mockResolvedValue(reply(403, MISS_BODY));
    expect(await finish(api.fetchCommanderPage('Elektra, Daughter of the Hand'))).toEqual({ ok: false, reason: 'missing' });
    fetchMock.mockResolvedValue(reply(404, 'Not Found'));
    expect(await finish(api.fetchCommanderPage('Nakia, Wakandan Operative'))).toEqual({ ok: false, reason: 'missing' });
  });

  it('reads a server error, a rate limit and a refused connection as network', async () => {
    fetchMock.mockResolvedValueOnce(reply(500, 'Internal Server Error'))
      .mockResolvedValueOnce(reply(429, 'Slow down'))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const results = await finish(Promise.all([
      api.fetchCommanderPage('Jarad, Golgari Lich Lord'), api.fetchCommanderPage('The Gitrog Monster'),
      api.fetchCommanderPage('Hapatra, Vizier of Poisons')
    ]));
    expect(results).toEqual(Array(3).fill({ ok: false, reason: 'network' }));
    expect(calls).toHaveLength(3);
  });

  it('reads as network when there is no fetch to call at all', async () => {
    vi.stubGlobal('fetch', undefined);
    expect(await finish(api.fetchCommanderPage(MEREN))).toEqual({ ok: false, reason: 'network' });
  });

  it.each(['headers', 'body'])('gives up on stalled %s after eight seconds, aborts, and lets the next request go', async phase => {
    const stalled = new Promise(() => {});
    fetchMock.mockImplementationOnce(() => (phase === 'headers' ? stalled : { ...reply(200, ''), text: () => stalled }))
      .mockResolvedValueOnce(page200());
    const results = await finish(Promise.all([api.fetchCommanderPage(MEREN), api.fetchCommanderPage('Lathril, Blade of the Elves')]));
    expect(results[0]).toEqual({ ok: false, reason: 'network' });
    expect(results[1].ok).toBe(true);
    expect(calls[0].init.signal.aborted).toBe(true);
    expect(calls.map(call => call.at)).toEqual([0, 8000]);
  });

  it('reads a body that is not JSON, and JSON that is not a commander page, as shape', async () => {
    fetchMock.mockResolvedValueOnce(reply(200, MISS_BODY))
      .mockResolvedValueOnce(reply(200, JSON.stringify({ redirect: '/commanders/the-gitrog-monster' })))
      .mockResolvedValueOnce(reply(200, ''));
    const results = await finish(Promise.all([
      api.fetchCommanderPage(MEREN), api.fetchCommanderPage('The Gitrog Monster'), api.fetchCommanderPage('Jarad, Golgari Lich Lord')
    ]));
    expect(results).toEqual(Array(3).fill({ ok: false, reason: 'shape' }));
  });

  it('reads a body that breaks off on the way as network, not as shape', async () => {
    fetchMock.mockResolvedValue({ ...reply(200, ''), text: async () => { throw new TypeError('network error'); } });
    expect(await finish(api.fetchCommanderPage(MEREN))).toEqual({ ok: false, reason: 'network' });
  });

  it('asks nothing for a name with no slug, and never throws whatever it is handed', async () => {
    for (const name of ['', '   ', '?!', null, undefined, 7, {}]) {
      expect(await finish(api.fetchCommanderPage(name))).toEqual({ ok: false, reason: 'missing' });
    }
    expect(calls).toHaveLength(0);
    fetchMock.mockResolvedValue(page200());
    expect((await finish(api.fetchCommanderPage(MEREN, null))).ok).toBe(true);
    expect((await finish(api.fetchCommanderPage(MEREN, { theme: {}, tier: 3 }))).ok).toBe(true);
    expect(calls.map(call => call.url)).toEqual([MEREN_URL]);
  });

  it('remembers a page for twenty-seven minutes and then asks again', async () => {
    fetchMock.mockResolvedValue(page200());
    const first = await finish(api.fetchCommanderPage(MEREN));
    expect(await api.fetchCommanderPage(MEREN)).toEqual(first);
    await vi.advanceTimersByTimeAsync(27 * MINUTE - 1);
    expect(await api.fetchCommanderPage(` ${MEREN.toUpperCase()} `)).toEqual(first);
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect((await finish(api.fetchCommanderPage(MEREN))).ok).toBe(true);
    expect(calls.map(call => call.at)).toEqual([0, 27 * MINUTE]);
  });

  it('remembers each theme and tier of a commander as a page of its own', async () => {
    fetchMock.mockResolvedValue(page200());
    await finish(api.fetchCommanderPage(MEREN));
    await finish(api.fetchCommanderPage(MEREN, { theme: 'reanimator' }));
    await finish(api.fetchCommanderPage(MEREN, { theme: 'reanimator', tier: 'budget' }));
    await finish(api.fetchCommanderPage(MEREN, { theme: 'reanimator' }));
    expect(calls).toHaveLength(3);
  });

  it('remembers a missing page and a page of the wrong shape just as long', async () => {
    fetchMock.mockResolvedValueOnce(reply(403, MISS_BODY)).mockResolvedValueOnce(reply(200, '{"container":{}}'));
    await finish(api.fetchCommanderPage(MEREN));
    await finish(api.fetchCommanderPage('The Gitrog Monster'));
    await vi.advanceTimersByTimeAsync(20 * MINUTE);
    expect(await api.fetchCommanderPage(MEREN)).toEqual({ ok: false, reason: 'missing' });
    expect(await api.fetchCommanderPage('The Gitrog Monster')).toEqual({ ok: false, reason: 'shape' });
    expect(calls).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(8 * MINUTE);
    fetchMock.mockResolvedValue(page200());
    expect((await finish(api.fetchCommanderPage(MEREN))).ok).toBe(true);
    expect(calls).toHaveLength(3);
  });

  it('remembers a failure on the way for one minute only, so a hung endpoint costs one wait and a recovery is seen', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue(page200());
    expect(await finish(api.fetchCommanderPage(MEREN))).toEqual({ ok: false, reason: 'network' });
    await vi.advanceTimersByTimeAsync(MINUTE - 1);
    expect(await api.fetchCommanderPage(MEREN)).toEqual({ ok: false, reason: 'network' });
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect((await finish(api.fetchCommanderPage(MEREN))).ok).toBe(true);
    expect(calls.map(call => call.at)).toEqual([0, MINUTE]);
  });

  it('shares one request between callers who ask at the same moment', async () => {
    fetchMock.mockResolvedValue(page200());
    const [a, b, c] = await finish(Promise.all([
      api.fetchCommanderPage(MEREN), api.fetchCommanderPage('meren of clan nel toth'), api.fetchCommanderPage(MEREN)
    ]));
    expect(calls).toHaveLength(1);
    expect(a.ok).toBe(true);
    expect(b).toEqual(a);
    expect(c).toEqual(a);
  });

  it('hands every caller a page of its own, so nothing one does to it reaches the next', async () => {
    fetchMock.mockResolvedValue(page200());
    const [first, shared] = await finish(Promise.all([api.fetchCommanderPage(MEREN), api.fetchCommanderPage(MEREN)]));
    const pristine = { ok: true, ...parseCommanderPage(recordedPage()) };
    first.lists[1].cards.sort((a, b) => b.synergy - a.synergy);
    first.lists.length = 1;
    first.themes[0].slug = 'something-else';
    shared.numDecks = 0;
    const remembered = await api.fetchCommanderPage(MEREN);
    expect(remembered).toEqual(pristine);
    remembered.lists = [];
    expect(await api.fetchCommanderPage(MEREN)).toEqual(pristine);
    const missing = reply(403, MISS_BODY);
    fetchMock.mockResolvedValue(missing);
    const miss = await finish(api.fetchCommanderPage('The Gitrog Monster'));
    miss.reason = 'network';
    expect(await api.fetchCommanderPage('The Gitrog Monster')).toEqual({ ok: false, reason: 'missing' });
    expect(calls).toHaveLength(2);
  });

  it('sends one request at a time, a second apart, whoever asks and whatever the answer', async () => {
    fetchMock.mockResolvedValueOnce(page200()).mockResolvedValueOnce(reply(403, MISS_BODY))
      .mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue(page200());
    await finish(Promise.all([
      api.fetchCommanderPage(MEREN), api.fetchCommanderPage('The Gitrog Monster'),
      api.fetchCommanderPage('Jarad, Golgari Lich Lord'), api.fetchCommanderPage('Hapatra, Vizier of Poisons')
    ]));
    expect(calls.map(call => call.at)).toEqual([0, 1000, 2000, 3000]);
    // A request long after the last one waits for nothing.
    await vi.advanceTimersByTimeAsync(5000);
    await finish(api.fetchCommanderPage('Lathril, Blade of the Elves'));
    expect(calls.at(-1).at).toBe(8000);
  });

  it('waits for a slow answer before sending the next request, and no longer than that', async () => {
    let release;
    fetchMock.mockImplementationOnce(() => new Promise(resolve => { release = () => resolve(page200()); }))
      .mockResolvedValue(page200());
    const both = Promise.all([api.fetchCommanderPage(MEREN), api.fetchCommanderPage('The Gitrog Monster')]);
    await vi.advanceTimersByTimeAsync(3000);
    expect(calls).toHaveLength(1);
    release();
    await finish(both);
    expect(calls.map(call => call.at)).toEqual([0, 3000]);
  });

  it('counts a page as recent from when it was last fetched, not first', async () => {
    fetchMock.mockImplementation(async () => page200());
    const [first, second, ...rest] = fixtureCards().slice(0, 25).map(card => card.name);
    await finish(api.fetchCommanderPage(first));
    await finish(api.fetchCommanderPage(second));
    await vi.advanceTimersByTimeAsync(27 * MINUTE);
    await finish(api.fetchCommanderPage(first));
    for (const name of rest) await finish(api.fetchCommanderPage(name));
    expect(calls).toHaveLength(26);
    // Twenty-five pages have been held; the one that had to go is the one
    // fetched longest ago, which is no longer the first one asked about.
    await finish(api.fetchCommanderPage(first));
    expect(calls).toHaveLength(26);
    await finish(api.fetchCommanderPage(second));
    expect(calls).toHaveLength(27);
  });

  it('forgets the page asked about longest ago once it holds twenty-four', async () => {
    fetchMock.mockImplementation(async () => page200());
    const names = fixtureCards().slice(0, 25).map(card => card.name);
    expect(new Set(names.map(edhrecSlug)).size).toBe(25);
    for (const name of names) await finish(api.fetchCommanderPage(name));
    expect(calls).toHaveLength(25);
    await finish(api.fetchCommanderPage(names[24]));
    await finish(api.fetchCommanderPage(names[1]));
    expect(calls).toHaveLength(25);
    await finish(api.fetchCommanderPage(names[0]));
    expect(calls).toHaveLength(26);
    expect(calls.at(-1).url).toContain(`/${edhrecSlug(names[0])}.json`);
  });
});
