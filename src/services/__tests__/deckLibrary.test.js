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

const { listDecks, rememberDeck, touchDeck, deleteDeck, normalizeDecklist } =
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

  it('reads a corrupt library as empty instead of throwing', async () => {
    store.set('chucklemagic_decks_v1', '{not json');
    expect(await listDecks()).toEqual([]);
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
