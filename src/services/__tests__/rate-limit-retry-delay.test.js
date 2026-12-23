// 2026-09-19 — the rate-limit retry honours the provider's own delay.
//
// From a captured game on a free AI Studio key at a four-seat table: six 429
// RESOURCE_EXHAUSTED replies in 25 s, each retried after `llmFetch`'s fixed
// 2 s pause, each retry a second 429 — the retry spent quota inside the very
// window it was waiting out. Google writes the real wait in the body
// (`error.details[].retryDelay`, and "Please retry in 23.5s" in the message);
// the Retry-After header it also used to read is not visible to the renderer.
// And the 300-character error message cut the body exactly before "Quota
// exceeded for metric: …, limit: N", so the capture could not say which quota.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
  get length() { return store.size; },
  key: (i) => [...store.keys()][i]
};

const { retryDelayMs, redactSecrets, RATE_LIMIT_RETRY_CAP_MS, queryAiEnactor } = await import('../gemini');
const { setAiConfig } = await import('../aiConfig');
const { snapshot, setDebugCapture } = await import('../debugLog');

// Google's 429, as the capture would have kept it whole.
const googleQuota = (retryDelay = '23s', message = 'Please retry in 23.5s.') => JSON.stringify({
  error: {
    code: 429,
    message: `You exceeded your current quota, please check your plan and billing details.\n* Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: 5, model: gemini-3.8-flash\n${message}`,
    status: 'RESOURCE_EXHAUSTED',
    details: [
      { '@type': 'type.googleapis.com/google.rpc.ErrorInfo', reason: 'RATE_LIMIT_EXCEEDED', domain: 'googleapis.com' },
      { '@type': 'type.googleapis.com/google.rpc.Help', links: [{ description: 'Learn more', url: 'https://ai.google.dev/gemini-api/docs/rate-limits' }] },
      ...(retryDelay ? [{ '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay }] : [])
    ]
  }
});

const headersOf = (map = {}) => ({ get: (name) => map[name] ?? map[name.toLowerCase()] ?? null });

describe('retryDelayMs — where the provider wrote its wait', () => {
  it('reads a Google RetryInfo retryDelay from the body', () => {
    expect(retryDelayMs(headersOf(), googleQuota('23s'))).toBe(23_000);
    expect(retryDelayMs(headersOf(), googleQuota('0.500s'))).toBe(500);
  });

  it('falls back to the "Please retry in Ns" phrase when there is no RetryInfo', () => {
    expect(retryDelayMs(headersOf(), googleQuota(null, 'Please retry in 23.5s.'))).toBe(23_500);
    expect(retryDelayMs(headersOf(), '{"error":{"message":"slow down, retry after 2 minutes"}}')).toBe(120_000);
  });

  it('prefers a Retry-After header, in seconds or as an HTTP date', () => {
    expect(retryDelayMs(headersOf({ 'Retry-After': '7' }), googleQuota('23s'))).toBe(7_000);
    const now = Date.parse('2026-09-19T20:00:00Z');
    expect(retryDelayMs(headersOf({ 'Retry-After': 'Sat, 19 Sep 2026 20:00:09 GMT' }), '', now)).toBe(9_000);
  });

  it('reads an OpenRouter X-RateLimit-Reset epoch out of the body metadata', () => {
    const now = 1_800_000_000_000;
    const body = JSON.stringify({ error: { message: 'Rate limit exceeded: free-models-per-min', code: 429,
      metadata: { headers: { 'X-RateLimit-Reset': String(now + 4_000) } } } });
    expect(retryDelayMs(headersOf(), body, now)).toBe(4_000);
  });

  it('is null when nothing says — the caller keeps its default pause', () => {
    expect(retryDelayMs(headersOf(), 'Service Unavailable')).toBeNull();
    expect(retryDelayMs(headersOf(), '{"error":{"message":"high demand"}}')).toBeNull();
    expect(retryDelayMs(null, '')).toBeNull();
  });
});

describe('redactSecrets — the body reaches the capture, the key does not', () => {
  it('blanks a key in a query string, a Google key, a provider key and a bearer token', () => {
    const body = 'GET /v1beta/models/x:generateContent?key=AIzaSyABCDEFGHIJKLMNOPQRSTUVWXYZ012 failed; token AIzaSyABCDEFGHIJKLMNOPQRSTUVWXYZ012; sk-or-v1-secretkeyvaluewithnohex; Authorization: Bearer abcdefghijklmnop.qrstuv';
    const out = redactSecrets(body);
    expect(out).not.toMatch(/AIzaSyABCDEF|secretkeyvalue|abcdefghijklmnop/);
    expect(out).toMatch(/key=\[redacted\]/);
    expect(out).toMatch(/sk-\[redacted\]/);
    expect(out).toMatch(/Bearer \[redacted\]/i);
  });

  it('blanks Google\'s newer keys, and the key the call was made with whatever its shape', () => {
    expect(redactSecrets('used AQ.Ab8RN6ABCDEFGHIJKLMNOPQRSTUV here')).toBe('used AQ.[redacted] here');
    expect(redactSecrets('no access for plain-gateway-key', 'plain-gateway-key')).toBe('no access for [redacted]');
  });

  it('leaves an ordinary body alone', () => {
    expect(redactSecrets(googleQuota())).toBe(googleQuota());
  });
});

// The live path: a Gemini 429 with a delay under the cap waits that long and
// retries once; one over the cap is not retried at all; and the error the
// caller sees carries the status and the whole body for the capture.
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
const MUTATIONS = JSON.stringify({ thoughtProcess: 't', dialogue: 'd', mutations: [] });
const geminiOk = () => ({
  ok: true, status: 200, headers: headersOf(),
  json: async () => ({ candidates: [{ content: { parts: [{ text: MUTATIONS }] }, finishReason: 'STOP' }] }),
  text: async () => ''
});
const reply = (status, body) => ({ ok: false, status, headers: headersOf(), json: async () => JSON.parse(body), text: async () => body });

describe('llmFetch — the one rate-limit retry, on the provider\'s clock', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setAiConfig({ provider: 'gemini', apiKey: 'AIza-test', model: 'gemini-test' });
    setDebugCapture(true);
  });
  afterEach(() => {
    setDebugCapture(false);
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('waits the delay the body asked for, then retries once', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(reply(429, googleQuota('3s', 'Please retry in 3.2s.')))
      .mockResolvedValueOnce(geminiOk());
    vi.stubGlobal('fetch', fetchMock);

    const pending = queryAiEnactor('AIza-test', state, stackItem);
    await vi.advanceTimersByTimeAsync(2_999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const res = await pending;
    expect(res.mutations).toEqual([]);

    const retry = snapshot().entries.find(e => e.kind === 'ai-retry');
    expect(retry).toMatchObject({ reason: 'rate limited', status: 429, waitMs: 3_000, retried: true, purpose: 'enactor' });
  });

  it('does not retry when the provider asks for longer than the cap, and says so in the capture', async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(429, googleQuota('3600s', 'Please retry in 3600s.')));
    vi.stubGlobal('fetch', fetchMock);

    // The rejection is claimed up front: it lands while the clock is advanced.
    const outcome = queryAiEnactor('AIza-test', state, stackItem).then(() => null, err => err);
    await vi.advanceTimersByTimeAsync(RATE_LIMIT_RETRY_CAP_MS + 1_000);
    expect((await outcome)?.message).toMatch(/status 429/);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const retry = snapshot().entries.find(e => e.kind === 'ai-retry');
    expect(retry).toMatchObject({ reason: 'rate limited', status: 429, askedMs: 3_600_000, retried: false });
  });

  it('keeps the 2 s pause when the provider does not say', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(reply(503, '{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}'))
      .mockResolvedValueOnce(geminiOk());
    vi.stubGlobal('fetch', fetchMock);

    const pending = queryAiEnactor('AIza-test', state, stackItem);
    await vi.advanceTimersByTimeAsync(1_999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await pending;
    expect(snapshot().entries.find(e => e.kind === 'ai-retry')).toMatchObject({ reason: 'server error 503', waitMs: 2_000, askedMs: null });
  });

  it('the failure the caller sees carries the status and the whole body, redacted, and the capture keeps it', async () => {
    const body = googleQuota('3600s').replace('"domain":"googleapis.com"', '"domain":"googleapis.com","echo":"key=AIzaSyABCDEFGHIJKLMNOPQRSTUVWXYZ012"');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply(429, body)));

    const outcome = queryAiEnactor('AIza-test', state, stackItem).then(() => null, err => err);
    await vi.advanceTimersByTimeAsync(1_000);
    const caught = await outcome;
    expect(caught).toBeTruthy();
    expect(caught.status).toBe(429);
    expect(caught.message.length).toBeLessThan(400);       // the classifier's message is unchanged
    expect(caught.body).toMatch(/Quota exceeded for metric: generativelanguage\.googleapis\.com\/generate_content_free_tier_requests, limit: 5/);
    expect(caught.body).not.toMatch(/AIzaSyABCDEF/);
    expect(caught.body).toMatch(/AIza\[redacted\]/);

    const entry = snapshot().entries.find(e => e.kind === 'ai-error');
    expect(entry).toMatchObject({ status: 429 });
    expect(entry.body).toMatch(/limit: 5, model: gemini-3\.8-flash/);
  });
});
