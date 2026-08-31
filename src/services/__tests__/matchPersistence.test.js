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

const { saveMatch, loadMatch, clearMatch } = await import('../matchPersistence');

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
