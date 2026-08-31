// 0.7.12 Z6 — a contentless 200 is retried once.
//
// Found in the reported game's debug log rather than by the player:
//
//   [Enactor] Could not resolve "... Cast Trigger" dynamically (OpenAI-
//   Compatible API returned an empty response.). Running standard resolution.
//
// `llmFetch` retries three transport failures — network/abort, 429, and 5xx —
// all decided from the RESPONSE. A 200 whose `choices[0].message.content` is
// empty never reaches any of them: the emptiness check sits a level up, in
// callLlmRaw, and threw on the first attempt. That is exactly what a thinking
// model returns when a completion comes back reasoning-only.
//
// It cost something real. Of eighteen enactor calls in that game, one came back
// empty, and it landed on the single Tecutlan cast-trigger firing whose
// condition was actually met — the spell had been cast with Tecutlan's mana.
// The fallback popped the trigger as a no-op. That fallback is correct by
// construction (nothing has touched game state at the point the call is made,
// so the retry is side-effect free and the no-op cannot double-apply) — the
// defect is that it was reached at all.
//
// Not a size problem: the failing prompt was the second SMALLEST of the
// eighteen and returned in half the median time.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// aiConfig touches localStorage: give the node test env a simple stub, the same
// one onboarding.test.js uses. The dynamic import below has to come after it.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
  get length() { return store.size; },
  key: (i) => [...store.keys()][i]
};

const { queryAiEnactor } = await import('../gemini');
const { setAiConfig } = await import('../aiConfig');

const ok = (content) => ({
  ok: true, status: 200,
  json: async () => ({ choices: [{ message: { content } }] }),
  text: async () => ''
});

const MUTATIONS = JSON.stringify({ thoughtProcess: 't', dialogue: 'd', mutations: [] });

const stackItem = {
  card: { name: 'A Trigger', typeLine: 'Triggered Ability', rulesText: 'Do a thing.', isTrigger: true },
  controller: 'player', targetCardId: null
};

const state = {
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  playerLife: 40, aiLife: 40,
  playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'end', activePlayer: 'player'
};

beforeEach(() => {
  setAiConfig({
    provider: 'openrouter', apiKey: 'k', model: 'm', baseUrl: 'https://example.invalid/api/v1'
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('Z6 — the empty-response retry', () => {
  it('retries once when the first reply has no content, and uses the second', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(ok(''))
      .mockResolvedValueOnce(ok(MUTATIONS));
    vi.stubGlobal('fetch', fetchMock);

    const res = await queryAiEnactor('k', state, stackItem);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.mutations).toEqual([]);
  });

  it('retries a null content too — the reasoning-only shape', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(ok(null))
      .mockResolvedValueOnce(ok(MUTATIONS));
    vi.stubGlobal('fetch', fetchMock);

    await queryAiEnactor('k', state, stackItem);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('gives up after ONE retry rather than looping', async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok(''));
    vi.stubGlobal('fetch', fetchMock);

    await expect(queryAiEnactor('k', state, stackItem)).rejects.toThrow(/empty response/i);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not retry a reply that already has content', async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok(MUTATIONS));
    vi.stubGlobal('fetch', fetchMock);

    await queryAiEnactor('k', state, stackItem);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
