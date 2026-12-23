import { describe, it, expect, beforeEach, afterEach } from 'vitest';

// deckLibrary touches localStorage: give the node test env a simple stub,
// same pattern as matchPersistence.test.js.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
  get length() { return store.size; },
  key: (i) => [...store.keys()][i]
};

const { listDecks, rememberDeck, touchDeck, deleteDeck, renameDeck, normalizeDecklist } =
  await import('../deckLibrary');

const LATHRIL = '1 Lathril, Blade of the Elves\n30 Forest\n1 Elvish Mystic';

describe('deckLibrary — normalizeDecklist', () => {
  it('ignores blank lines, indentation, and line-ending style', () => {
    expect(normalizeDecklist('  1 Forest \r\n\r\n2 Island\n'))
      .toBe(normalizeDecklist('1 Forest\n2 Island'));
  });

  it('treats a different card order as a different deck', () => {
    expect(normalizeDecklist('1 Forest\n2 Island'))
      .not.toBe(normalizeDecklist('2 Island\n1 Forest'));
  });
});

describe('deckLibrary — browser/dev fallback (no window.chuckleNative)', () => {
  beforeEach(() => {
    store.clear();
    delete globalThis.window;
  });

  it('round-trips a deck through localStorage', async () => {
    const saved = await rememberDeck({ name: 'Lathril', decklistText: LATHRIL });
    expect(saved.name).toBe('Lathril');
    expect(saved.cardCount).toBe(3);

    const decks = await listDecks();
    expect(decks).toHaveLength(1);
    expect(decks[0].decklistText).toBe(normalizeDecklist(LATHRIL));
  });

  it('lists nothing when nothing was ever saved', async () => {
    expect(await listDecks()).toEqual([]);
  });

  it('never takes a corrupt library for an empty one: it says so, and keeps it (0.101.0)', async () => {
    store.set('chucklemagic_decks_v1', '{not json');
    await expect(listDecks()).rejects.toThrow(/^Your deck box could not be read: the file is damaged/);
    expect([...store.values()]).toEqual(['{not json']);
  });

  it('refuses to remember an empty decklist', async () => {
    expect(await rememberDeck({ name: 'x', decklistText: '  \n ' })).toBeNull();
    expect(await listDecks()).toEqual([]);
  });

  it('dedupes on normalized text: same deck refreshes, never duplicates', async () => {
    const first = await rememberDeck({ name: 'Lathril', decklistText: LATHRIL });
    const again = await rememberDeck({ name: 'Lathril v2', decklistText: `  ${LATHRIL}\r\n` });
    expect(again.id).toBe(first.id);

    const decks = await listDecks();
    expect(decks).toHaveLength(1);
    expect(decks[0].name).toBe('Lathril v2'); // a supplied name refreshes too
  });

  it('sorts most recently used first, and touchDeck reorders', async () => {
    const a = await rememberDeck({ name: 'A', decklistText: '1 Forest' });
    await new Promise(r => setTimeout(r, 5));
    await rememberDeck({ name: 'B', decklistText: '1 Island' });
    expect((await listDecks()).map(d => d.name)).toEqual(['B', 'A']);

    await new Promise(r => setTimeout(r, 5));
    await touchDeck(a.id);
    expect((await listDecks()).map(d => d.name)).toEqual(['A', 'B']);
  });

  it('deleteDeck removes the entry; deleting a missing id is success', async () => {
    const a = await rememberDeck({ name: 'A', decklistText: '1 Forest' });
    expect((await deleteDeck(a.id)).ok).toBe(true);
    expect(await listDecks()).toEqual([]);
    expect((await deleteDeck('deck_never_existed')).ok).toBe(true);
  });

  it('never writes the AI config into the payload', async () => {
    await rememberDeck({ name: 'A', decklistText: '1 Forest' });
    expect(store.get('chucklemagic_decks_v1')).not.toMatch(/apiKey/i);
  });
});

describe('deckLibrary — Electron bridge (window.chuckleNative)', () => {
  afterEach(() => {
    delete globalThis.window;
  });

  it('delegates writes to writeDecks with a JSON string payload', async () => {
    let written = null;
    globalThis.window = {
      chuckleNative: {
        readDecks: async () => ({ ok: true, contents: null }),
        writeDecks: async (contents) => { written = contents; return { ok: true, path: '/fake/library.json' }; }
      }
    };
    await rememberDeck({ name: 'Lathril', decklistText: LATHRIL });

    const parsed = JSON.parse(written);
    expect(parsed.app).toBe('ChuckleMagic');
    expect(parsed.decks).toHaveLength(1);
    expect(parsed.decks[0].name).toBe('Lathril');
  });

  it('delegates reads to readDecks and unwraps the deck list', async () => {
    const decks = [{ id: 'deck_1', name: 'A', decklistText: '1 Forest', lastUsedAt: '2026-01-01' }];
    globalThis.window = {
      chuckleNative: {
        readDecks: async () => ({ ok: true, contents: JSON.stringify({ decks }) })
      }
    };
    expect(await listDecks()).toEqual(decks);
  });

  it('treats readDecks returning no contents as an empty library', async () => {
    globalThis.window = {
      chuckleNative: { readDecks: async () => ({ ok: true, contents: null }) }
    };
    expect(await listDecks()).toEqual([]);
  });
});

// 0.101.0 — finding I-1/A-5: one failed read turned twelve decks into one.
describe('deckLibrary — a library that cannot be read is not written over', () => {
  const twelve = () => Array.from({ length: 12 }, (_one, i) => ({
    id: `deck_${i}`, name: `Deck ${i}`, decklistText: `1 Card ${i}`, cardCount: 1, savedAt: '2026-01-01', lastUsedAt: `2026-01-${10 + i}`
  }));
  /** The desktop bridge over one file in memory; reads can be made to fail. */
  const bridge = () => {
    const file = { text: JSON.stringify({ decks: twelve() }), writes: 0, answer: null };
    globalThis.window = {
      chuckleNative: {
        readDecks: async () => file.answer || { ok: true, contents: file.text },
        writeDecks: async (text) => { file.writes += 1; file.text = text; return { ok: true }; }
      }
    };
    return file;
  };
  const changes = () => [
    rememberDeck({ name: 'New', decklistText: '1 Brand New Card' }),
    touchDeck('deck_3'), deleteDeck('deck_3'), renameDeck('deck_3', 'Better name')
  ];

  beforeEach(() => store.clear());
  afterEach(() => { delete globalThis.window; });

  it('refuses every change after a failed read, says why, and saves again when it can be read', async () => {
    const file = bridge();
    const before = file.text;
    file.answer = { ok: false, error: 'Could not read deck library: EBUSY: resource busy or locked' };
    for (const answer of await Promise.all(changes())) expect(answer).toEqual({ ok: false, error: file.answer.error });
    await expect(listDecks()).rejects.toThrow('EBUSY');
    expect(file.writes).toBe(0);
    expect(file.text).toBe(before);

    file.answer = null;
    expect((await rememberDeck({ name: 'New', decklistText: '1 Brand New Card' })).name).toBe('New');
    expect(await listDecks()).toHaveLength(13);
  });

  it('refuses them after a damaged one, an answer that is no answer, and a bridge that throws', async () => {
    const file = bridge();
    for (const answer of [{ ok: false, damaged: true, error: 'x' }, undefined, { ok: true, contents: '{"decks":[{"id"' }, { ok: true, contents: '{"decks":12}' }]) {
      file.answer = answer;
      globalThis.window.chuckleNative.readDecks = async () => answer;
      for (const one of await Promise.all(changes())) expect(one.ok, JSON.stringify(answer)).toBe(false);
    }
    globalThis.window.chuckleNative.readDecks = async () => { throw new Error('The bridge is gone.'); };
    for (const one of await Promise.all(changes())) expect(one).toEqual({ ok: false, error: 'The bridge is gone.' });
    expect(file.writes).toBe(0);
  });

  it('refuses them when the browser will not give its storage up', async () => {
    store.set('chucklemagic_decks_v1', JSON.stringify({ decks: twelve() }));
    const real = globalThis.localStorage.getItem;
    globalThis.localStorage.getItem = () => { throw new Error('The operation is insecure.'); };
    try {
      for (const one of await Promise.all(changes())) expect(one).toEqual({ ok: false, error: 'The operation is insecure.' });
    } finally {
      globalThis.localStorage.getItem = real;
    }
    expect(await listDecks()).toHaveLength(12);
  });

  it('says when a deck could not be written', async () => {
    const file = bridge();
    globalThis.window.chuckleNative.writeDecks = async () => ({ ok: false, error: 'Could not write deck library: ENOSPC' });
    for (const one of await Promise.all(changes())) expect(one).toEqual({ ok: false, error: 'Could not write deck library: ENOSPC' });
    globalThis.window.chuckleNative.writeDecks = async () => { throw new Error('The bridge is gone.'); };
    for (const one of await Promise.all(changes())) expect(one).toEqual({ ok: false, error: 'The bridge is gone.' });
    expect(JSON.parse(file.text).decks).toHaveLength(12);
  });

  it('loses none of the changes asked for at the same moment', async () => {
    bridge();
    await Promise.all([
      ...['A', 'B', 'C', 'D'].map(name => rememberDeck({ name, decklistText: `1 ${name}` })),
      deleteDeck('deck_0'), renameDeck('deck_1', 'Renamed')
    ]);
    const names = (await listDecks()).map(deck => deck.name);
    expect(names).toHaveLength(15);
    expect(names).toEqual(expect.arrayContaining(['A', 'B', 'C', 'D', 'Renamed', 'Deck 11']));
  });
});

// 0.96.0 — decks built at Brew Night. A deck saved from that room brings its
// colours, a line about how it was built and where it came from; it keeps the
// name it was given there, and is the last kind of entry to fall off a full
// shelf. A deck remembered the old way is the entry it always was.
describe('deckLibrary — decks built at Brew Night (0.96.0)', () => {
  const ZOMBIES = '1 Meren of Clan Nel Toth\n1 Gravecrawler\n36 Swamp';
  const BUILT = {
    name: 'Pocket Change Zombies',
    decklistText: ZOMBIES,
    colors: ['G', 'B'],
    blurb: 'Pocket Change Zombies · with Liliana and Jace · about $38 · 71% fresh · 2 exceptions',
    origin: 'hangout'
  };

  /** A shelf of `n` decks written straight to storage, each last used a day after the one before. */
  const seedShelf = (n, { origin, year = 2020 } = {}) => {
    const decks = Array.from({ length: n }, (_one, i) => ({
      id: `deck_${i}`,
      name: `Deck ${i}`,
      decklistText: `1 Card ${i}`,
      cardCount: 1,
      savedAt: `${year}-01-01T00:00:00.000Z`,
      lastUsedAt: new Date(Date.UTC(year, 0, 1 + i)).toISOString(),
      ...(origin ? { origin } : {})
    }));
    store.set('chucklemagic_decks_v1', JSON.stringify({ app: 'ChuckleMagic', version: 'test', decks }));
    return decks;
  };

  beforeEach(() => {
    store.clear();
    delete globalThis.window;
  });

  it('stores the colours, the blurb and the origin when they are given', async () => {
    const saved = await rememberDeck(BUILT);
    expect(saved).toMatchObject({ name: 'Pocket Change Zombies', cardCount: 3, colors: ['B', 'G'], blurb: BUILT.blurb, origin: 'hangout' });
    expect((await listDecks())[0]).toEqual(saved);
  });

  it('leaves an entry remembered the old way with exactly the fields it always had', async () => {
    const saved = await rememberDeck({ name: 'Lathril', decklistText: LATHRIL });
    expect(Object.keys(saved)).toEqual(['id', 'name', 'decklistText', 'cardCount', 'savedAt', 'lastUsedAt']);
    const blank = await rememberDeck({ name: 'Blank', decklistText: '1 Forest', colors: 'green', blurb: '   ', origin: 7 });
    expect(Object.keys(blank)).toEqual(['id', 'name', 'decklistText', 'cardCount', 'savedAt', 'lastUsedAt']);
  });

  it('keeps colours in WUBRG order, each once, and keeps an empty list for a colourless deck', async () => {
    const five = await rememberDeck({ name: 'Five', decklistText: '1 Island', colors: ['G', 'R', 'x', 'B', 'U', 'W', 'G', 7] });
    expect(five.colors).toEqual(['W', 'U', 'B', 'R', 'G']);
    const none = await rememberDeck({ name: 'Wastes', decklistText: '30 Wastes', colors: [] });
    expect(none.colors).toEqual([]);
  });

  it('keeps the name a deck was given at Brew Night when a match start remembers the same list', async () => {
    const built = await rememberDeck(BUILT);
    await new Promise(r => setTimeout(r, 5));
    const played = await rememberDeck({ name: 'Meren of Clan Nel Toth', decklistText: `${ZOMBIES}\r\n` });
    expect(played.id).toBe(built.id);
    expect(played.name).toBe('Pocket Change Zombies');
    expect(played).toMatchObject({ origin: 'hangout', blurb: BUILT.blurb, colors: ['B', 'G'] });
    // Played is still used: it moves to the top of the shelf like any deck.
    expect(played.lastUsedAt > built.savedAt).toBe(true);
    expect(await listDecks()).toHaveLength(1);
  });

  it('lets Brew Night rename its own deck, and bring a new blurb', async () => {
    await rememberDeck(BUILT);
    const renamed = await rememberDeck({ ...BUILT, name: 'Dead Cheap', blurb: 'Dead Cheap · with Liliana' });
    expect(renamed).toMatchObject({ name: 'Dead Cheap', blurb: 'Dead Cheap · with Liliana', origin: 'hangout' });
    expect(await listDecks()).toHaveLength(1);
  });

  it('still lets the Deck Box rename a built deck by hand', async () => {
    const built = await rememberDeck(BUILT);
    expect((await renameDeck(built.id, 'Graveyard Shift')).ok).toBe(true);
    expect((await listDecks())[0].name).toBe('Graveyard Shift');
  });

  it('adds the facts to a list the shelf already held, and takes Brew Night\'s name for it', async () => {
    const pasted = await rememberDeck({ name: 'Pasted deck (38 cards)', decklistText: ZOMBIES });
    const built = await rememberDeck(BUILT);
    expect(built.id).toBe(pasted.id);
    expect(built).toMatchObject({ name: 'Pocket Change Zombies', origin: 'hangout', colors: ['B', 'G'] });
    // And from then on it is a built deck: a match start does not rename it.
    expect((await rememberDeck({ name: 'Meren of Clan Nel Toth', decklistText: ZOMBIES })).name).toBe('Pocket Change Zombies');
  });

  it('does not let a later caller change where a deck came from', async () => {
    await rememberDeck(BUILT);
    const again = await rememberDeck({ name: 'Imported', decklistText: ZOMBIES, origin: 'import' });
    expect(again).toMatchObject({ origin: 'hangout', name: 'Pocket Change Zombies' });
  });

  it('lets a deck nobody built fall off a full shelf before one somebody did', async () => {
    // Fifty decks, the two least recently used of them built at Brew Night.
    const decks = seedShelf(50);
    decks[0].origin = 'hangout';
    decks[1].origin = 'hangout';
    store.set('chucklemagic_decks_v1', JSON.stringify({ decks }));

    const added = await rememberDeck({ name: 'New', decklistText: '1 Brand New Card' });
    const shelf = await listDecks();
    expect(shelf).toHaveLength(50);
    expect(shelf[0].id).toBe(added.id);
    // Deck 2 was the oldest that nobody built: it went, and the two older built decks stayed.
    expect(shelf.map(d => d.id)).not.toContain('deck_2');
    expect(shelf.slice(-2).map(d => d.id)).toEqual(['deck_1', 'deck_0']);
  });

  it('drops the least recently used entry, as it always did, when nothing on the shelf was built', async () => {
    seedShelf(50);
    await rememberDeck({ name: 'New', decklistText: '1 Brand New Card' });
    const shelf = await listDecks();
    expect(shelf).toHaveLength(50);
    expect(shelf.map(d => d.id)).not.toContain('deck_0');
    expect(shelf[49].id).toBe('deck_1');
  });

  it('drops the least recently used built deck when every entry was built', async () => {
    seedShelf(50, { origin: 'hangout' });
    const added = await rememberDeck({ ...BUILT, decklistText: '1 Brand New Card' });
    const shelf = await listDecks();
    expect(shelf).toHaveLength(50);
    expect(shelf[0].id).toBe(added.id);
    expect(shelf.map(d => d.id)).not.toContain('deck_0');
  });

  it('never drops the deck it was just asked to remember', async () => {
    // A shelf of fifty built decks, every one of them used more recently than now.
    seedShelf(50, { origin: 'hangout', year: 2999 });
    const added = await rememberDeck({ name: 'Played tonight', decklistText: '1 Brand New Card' });
    const shelf = await listDecks();
    expect(shelf).toHaveLength(50);
    expect(shelf.map(d => d.id)).toContain(added.id);
    expect(shelf.map(d => d.id)).not.toContain('deck_0');
  });

  it('never writes the AI config into a built deck\'s entry', async () => {
    await rememberDeck({ ...BUILT, aiConfig: { apiKey: 'sk-test-0000' }, apiKey: 'sk-test-0000' });
    expect(store.get('chucklemagic_decks_v1')).not.toMatch(/apiKey|sk-test/i);
  });
});
