import { describe, it, expect, beforeEach, afterEach } from 'vitest';

// matchPersistence touches localStorage: give the node test env a simple stub,
// same pattern as onboarding.test.js.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
  get length() { return store.size; },
  key: (i) => [...store.keys()][i]
};

const { SAVE_SCHEMA, saveMatch, readMatch, loadMatch, clearMatch } = await import('../matchPersistence');

const fakeGameState = () => ({
  playerLife: 40, aiLife: 40, currentPhase: 'main1', activePlayer: 'player',
  stack: [], playerHand: [{ instanceId: 'h1', name: 'Forest' }],
  gameOver: null
});

describe('matchPersistence — browser/dev fallback (no window.chuckleNative)', () => {
  beforeEach(() => {
    store.clear();
    delete globalThis.window;
  });

  it('round-trips a match through localStorage', async () => {
    const state = fakeGameState();
    const res = await saveMatch(state);
    expect(res.ok).toBe(true);

    const loaded = await loadMatch();
    expect(loaded).toEqual(state);
  });

  it('returns null when nothing was ever saved', async () => {
    expect(await loadMatch()).toBeNull();
  });

  it('returns null instead of throwing on a corrupt save', async () => {
    store.set('chucklemagic_save_v1', '{not json');
    expect(await loadMatch()).toBeNull();
  });

  it('refuses to save without a game state', async () => {
    const res = await saveMatch(null);
    expect(res.ok).toBe(false);
  });

  it('clearMatch removes the save', async () => {
    await saveMatch(fakeGameState());
    await clearMatch();
    expect(await loadMatch()).toBeNull();
  });

  it('never writes the AI config into the payload', async () => {
    await saveMatch(fakeGameState());
    const raw = store.get('chucklemagic_save_v1');
    expect(raw).not.toMatch(/apiKey/i);
  });
});

describe('matchPersistence — Electron bridge (window.chuckleNative)', () => {
  afterEach(() => {
    delete globalThis.window;
  });

  it('delegates save to writeSave with a JSON string payload', async () => {
    let written = null;
    globalThis.window = {
      chuckleNative: {
        writeSave: async (contents) => { written = contents; return { ok: true, path: '/fake/current.json' }; }
      }
    };
    const state = fakeGameState();
    const res = await saveMatch(state);
    expect(res).toEqual({ ok: true, path: '/fake/current.json' });

    const parsed = JSON.parse(written);
    expect(parsed.gameState).toEqual(state);
    expect(parsed.app).toBe('ChuckleMagic');
    expect(typeof parsed.savedAt).toBe('string');
  });

  it('delegates load to readSave and unwraps gameState', async () => {
    const state = fakeGameState();
    globalThis.window = {
      chuckleNative: {
        readSave: async () => ({ ok: true, contents: JSON.stringify({ gameState: state }) })
      }
    };
    expect(await loadMatch()).toEqual(state);
  });

  it('treats readSave returning no contents as no save', async () => {
    globalThis.window = {
      chuckleNative: { readSave: async () => ({ ok: true, contents: null }) }
    };
    expect(await loadMatch()).toBeNull();
  });

  it('delegates clear to deleteSave', async () => {
    let called = false;
    globalThis.window = {
      chuckleNative: { deleteSave: async () => { called = true; return { ok: true }; } }
    };
    await clearMatch();
    expect(called).toBe(true);
  });
});

// 0.101.0 — findings I-4 and I-1: a save says which shape it has, and "there is
// no match" is said only when there is none.
describe('matchPersistence — what is in the slot', () => {
  const KEY = 'chucklemagic_save_v1';
  const saved = (extra) => JSON.stringify({ app: 'ChuckleMagic', version: '0.101.0', gameState: fakeGameState(), ...extra });

  beforeEach(() => {
    store.clear();
    delete globalThis.window;
  });
  afterEach(() => { delete globalThis.window; });

  it('writes the schema number, and reads its own save back', async () => {
    await saveMatch(fakeGameState());
    expect(JSON.parse(store.get(KEY)).schema).toBe(SAVE_SCHEMA);
    expect(await readMatch()).toEqual({ status: 'ready', gameState: fakeGameState() });
  });

  it('still loads a save from before there was a number', async () => {
    store.set(KEY, JSON.stringify({ app: 'ChuckleMagic', version: '0.70.0', savedAt: '2026-09-01T00:00:00.000Z', gameState: fakeGameState() }));
    expect(await readMatch()).toEqual({ status: 'ready', gameState: fakeGameState() });
    expect(await loadMatch()).toEqual(fakeGameState());
  });

  it('leaves a save of a newer shape alone and says who made it', async () => {
    for (const schema of [SAVE_SCHEMA + 1, 99, '2', null]) {
      const text = saved({ schema, version: '1.4.0' });
      store.set(KEY, text);
      expect(await readMatch(), String(schema)).toEqual({ status: 'newer', version: '1.4.0' });
      expect(await loadMatch()).toBeNull();
      expect([...store.entries()]).toEqual([[KEY, text]]);
    }
  });

  it('tells no save, a damaged one and one that cannot be opened apart', async () => {
    expect(await readMatch()).toEqual({ status: 'none' });
    store.set(KEY, saved().slice(0, 40));
    expect(await readMatch()).toMatchObject({ status: 'unreadable', damaged: true });
    store.set(KEY, '{"app":"ChuckleMagic","schema":1}');
    expect(await readMatch()).toMatchObject({ status: 'unreadable', damaged: true });

    const answers = [
      [{ ok: true, contents: null }, { status: 'none' }],
      [{ ok: false, damaged: true, kept: '/x/current.unreadable-1.json' }, { status: 'unreadable', damaged: true }],
      [{ ok: false, error: 'Could not read save: EBUSY' }, { status: 'unreadable', damaged: false, error: 'Could not read save: EBUSY' }],
      [undefined, { status: 'unreadable', damaged: false }]
    ];
    for (const [answer, expected] of answers) {
      globalThis.window = { chuckleNative: { readSave: async () => answer } };
      expect(await readMatch(), JSON.stringify(answer)).toMatchObject(expected);
    }
    globalThis.window = { chuckleNative: { readSave: async () => { throw new Error('The bridge is gone.'); } } };
    expect(await readMatch()).toMatchObject({ status: 'unreadable', error: 'The bridge is gone.' });
  });

  it('answers a failure, never throws, when a save or a delete does not go through', async () => {
    const gone = async () => { throw new Error('The bridge is gone.'); };
    globalThis.window = { chuckleNative: { writeSave: gone, deleteSave: gone } };
    expect(await saveMatch(fakeGameState())).toEqual({ ok: false, error: 'The bridge is gone.' });
    expect(await clearMatch()).toEqual({ ok: false, error: 'The bridge is gone.' });
    globalThis.window = { chuckleNative: { writeSave: async () => undefined, deleteSave: async () => ({ ok: false, error: 'Could not delete save: EPERM' }) } };
    expect((await saveMatch(fakeGameState())).ok).toBe(false);
    expect(await clearMatch()).toEqual({ ok: false, error: 'Could not delete save: EPERM' });
  });

  it('discards the damaged copy along with the match, and nothing else', async () => {
    store.set('chucklemagic_decks_v1', '{"decks":[]}');
    store.set(KEY, 'half a ma');
    await readMatch();
    expect(store.size).toBe(2);
    await clearMatch();
    expect([...store.keys()]).toEqual(['chucklemagic_decks_v1']);
  });
});
