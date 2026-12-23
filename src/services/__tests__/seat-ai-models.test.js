import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { getAiConfig, getSavedAiConfig, getSeatAiOverrides, saveSeatAiOverrides, setAiConfig, normalizeSeatAiOverride, aiModelLabel, enableSessionPracticeMode, clearSessionProvider } from '../aiConfig';
import { queryGeminiAi, queryAiChat, queryAiResponse, queryAiJudge, queryAiEnactor } from '../gemini';
import { getAiHealth, resetAiHealth } from '../aiHealth';
import { discoverAiModels, testAiConnection } from '../aiConnection';
import { resetForms } from '../llmRequest';
import { responsePolicyFor } from '../tableSeats';
import { podState, twoSeatState, twoSeatStackItems } from './seats-prompts.fixture';
import { viewFor } from '../../engine/mirror';

vi.mock('../debugLog', () => ({ record: vi.fn(), recordDecks: vi.fn() }));
import { record } from '../debugLog';

const DEFAULT = { provider: 'custom', baseUrl: 'http://localhost:11434/v1/', model: 'gemma-test', apiKey: 'default-secret' };
const QWEN = { provider: 'custom', baseUrl: 'http://localhost:1234/v1', model: 'qwen-test', apiKey: '' };
const response = data => ({ ok: true, status: 200, json: async () => data });
const completion = data => response({ choices: [{ message: { content: JSON.stringify(data) } }] });
const actor = { actions: [{ type: 'PASS_PHASE' }], dialogue: 'Test move' };
const actorFor = seat => queryGeminiAi('default-secret', viewFor(podState(), seat), 'jace', { seat });

beforeEach(() => {
  const store = new Map();
  vi.stubGlobal('localStorage', { getItem: key => store.get(key) ?? null, setItem: (key, val) => store.set(key, String(val)), removeItem: key => store.delete(key) });
  setAiConfig(DEFAULT); clearSessionProvider(); resetAiHealth(); resetForms(); vi.clearAllMocks();
  vi.stubGlobal('fetch', vi.fn(async () => completion(actor)));
});
afterEach(() => { clearSessionProvider(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('saved seat model choices', () => {
  it('inherits the default in all four seats until overridden', () => {
    for (const seat of ['player', 'ai', 'ai2', 'ai3']) expect(getAiConfig(seat)).toEqual(DEFAULT);
  });
  it('persists independent connections and model-only choices without overwriting the default', () => {
    saveSeatAiOverrides({ ai: { mode: 'model', model: '  qwen-test  ' }, ai2: { mode: 'connection', config: QWEN }, player: { mode: 'practice' } });
    expect(getAiConfig('ai')).toEqual({ ...DEFAULT, model: 'qwen-test' });
    expect(getAiConfig('ai2')).toEqual(QWEN);
    expect(getAiConfig('player').provider).toBe('practice');
    expect(getSavedAiConfig()).toEqual(DEFAULT);
    setAiConfig({ ...DEFAULT, apiKey: 'replacement', baseUrl: 'http://localhost:8080/v1', model: 'new-default' });
    expect(getAiConfig('ai')).toMatchObject({ apiKey: 'replacement', model: 'qwen-test' });
    expect(getAiConfig('ai2')).toEqual(QWEN);
    expect(getAiConfig('ai3').model).toBe('new-default');
    expect(getSeatAiOverrides().ai).toEqual({ mode: 'model', model: 'qwen-test' });
  });
  it('restores inheritance by saving the default choice', () => {
    saveSeatAiOverrides({ ai: { mode: 'connection', config: QWEN } });
    saveSeatAiOverrides({ ai: { mode: 'default' } });
    expect(getAiConfig('ai')).toEqual(DEFAULT);
    expect(getSeatAiOverrides()).toEqual({});
  });
  it('does not turn a separate model into Practice when the default is Practice', async () => {
    setAiConfig({ provider: 'practice' });
    saveSeatAiOverrides({ ai2: { mode: 'connection', config: QWEN } });
    await actorFor('ai2');
    expect(fetch).toHaveBeenCalledOnce();
    expect(JSON.parse(fetch.mock.calls[0][1].body).model).toBe('qwen-test');
  });
  it('the explicit session fallback overrides every seat without changing saved keys', () => {
    saveSeatAiOverrides({ ai2: { mode: 'connection', config: QWEN } });
    const saved = localStorage.getItem('ai_seat_configs_v1');
    enableSessionPracticeMode();
    for (const seat of ['ai', 'ai2', 'player']) expect(getAiConfig(seat).provider).toBe('practice');
    expect(localStorage.getItem('ai_seat_configs_v1')).toBe(saved);
    clearSessionProvider(); expect(getAiConfig('ai2')).toEqual(QWEN);
  });
  it('ignores corrupt entries individually and rejects invalid new settings', () => {
    localStorage.setItem('ai_seat_configs_v1', JSON.stringify({ ai: { mode: 'connection', config: { ...QWEN, baseUrl: 'file:///tmp' } }, ai2: { mode: 'model', model: 'valid' } }));
    expect(getSeatAiOverrides()).toEqual({ ai2: { mode: 'model', model: 'valid' } });
    expect(() => normalizeSeatAiOverride({ mode: 'model', model: ' ' })).toThrow('model ID');
    expect(() => normalizeSeatAiOverride({ mode: 'connection', config: { ...QWEN, baseUrl: 'https://host/v1?key=secret' } })).toThrow('API key field');
    expect(() => normalizeSeatAiOverride({ mode: 'connection', config: { ...QWEN, provider: 'gemini' } })).toThrow('API key');
  });
  it('surfaces failed persistence and retains the previous choices', () => {
    saveSeatAiOverrides({ ai: { mode: 'practice' } });
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('Storage full'); });
    expect(() => saveSeatAiOverrides({})).toThrow('Storage full');
    expect(getAiConfig('ai').provider).toBe('practice');
  });
});

describe('real request routing', () => {
  it('routes concurrent actors by the actual seat, across mirrored views, without lending keys to keyless servers', async () => {
    saveSeatAiOverrides({ ai2: { mode: 'connection', config: QWEN }, player: { mode: 'model', model: 'player-model' } });
    await Promise.all(['ai2', 'player', 'ai', 'ai3'].map(actorFor));
    const requests = fetch.mock.calls.map(([url, options]) => ({ url, model: JSON.parse(options.body).model, key: options.headers.Authorization }));
    expect(requests).toEqual([
      { url: 'http://localhost:1234/v1/chat/completions', model: 'qwen-test', key: undefined },
      { url: 'http://localhost:11434/v1/chat/completions', model: 'player-model', key: 'Bearer default-secret' },
      { url: 'http://localhost:11434/v1/chat/completions', model: 'gemma-test', key: 'Bearer default-secret' },
      { url: 'http://localhost:11434/v1/chat/completions', model: 'gemma-test', key: 'Bearer default-secret' }
    ]);
    expect(record).toHaveBeenCalledWith('ai-request', expect.objectContaining({ seat: 'ai2', model: 'qwen-test', provider: 'custom' }));
    expect(JSON.stringify(record.mock.calls)).not.toContain('default-secret');
  });
  it('keeps retries on the original connection when settings change during a request', async () => {
    saveSeatAiOverrides({ ai2: { mode: 'connection', config: QWEN } });
    fetch.mockImplementationOnce(async () => {
      saveSeatAiOverrides({ ai2: { mode: 'model', model: 'replacement' } });
      return { status: 400, ok: false };
    });
    await actorFor('ai2');
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(Array(2).fill('http://localhost:1234/v1/chat/completions'));
    expect(fetch.mock.calls.map(([, opts]) => JSON.parse(opts.body).model)).toEqual(['qwen-test', 'qwen-test']);
  });
  it('uses the selected provider for Gemini and records the actual model', async () => {
    saveSeatAiOverrides({ ai2: { mode: 'connection', config: { provider: 'gemini', model: 'gemini-test', apiKey: 'seat-key' } } });
    fetch.mockResolvedValue(response({ candidates: [{ content: { parts: [{ text: JSON.stringify(actor) }] } }] }));
    await actorFor('ai2');
    // 0.101: the key goes in a header. In the URL it reached logs and error text.
    expect(fetch.mock.calls[0][0]).toMatch(/\/models\/gemini-test:generateContent$/);
    expect(fetch.mock.calls[0][1].headers['x-goog-api-key']).toBe('seat-key');
    expect(record).toHaveBeenCalledWith('ai-request', expect.objectContaining({ provider: 'gemini', model: 'gemini-test', seat: 'ai2' }));
  });
  it('uses seat overrides for chat and response windows, and no network for an individual Practice seat', async () => {
    saveSeatAiOverrides({ ai2: { mode: 'connection', config: QWEN }, ai3: { mode: 'practice' } });
    fetch.mockResolvedValue(completion({ ...actor, reply: 'Qwen says hello' }));
    const view = viewFor(podState(), 'ai2');
    expect((await queryAiChat('', view, [], 'Hello', 'jace', { seat: 'ai2' })).reply).toBe('Qwen says hello');
    await queryAiResponse('', view, 'jace', { seat: 'ai2', responsePolicy: 'llm' });
    await actorFor('ai3');
    await queryAiChat('', viewFor(podState(), 'ai3'), [], 'Hello', 'jace', { seat: 'ai3' });
    expect(fetch).toHaveBeenCalledTimes(2);
    for (const [url] of fetch.mock.calls) expect(url).toBe('http://localhost:1234/v1/chat/completions');
  });
  it('auto response policy respects model matchups; an explicit Practice response setting still wins', () => {
    expect(responsePolicyFor(podState(), {}, { seatModel: true })).toBe('llm-relevant');   // 0.51.0 — the model, in the windows that concern the seat
    expect(responsePolicyFor(podState(), { responsePolicy: 'llm' }, { seatModel: true })).toBe('llm');
    expect(responsePolicyFor(podState(), {})).toBe('practice-for-responses');
    expect(responsePolicyFor(podState(), { responsePolicy: 'practice-for-responses' }, { seatModel: true })).toBe('practice-for-responses');
  });
  it('uses the table default for the judge and enactor even when attributing a spell to another seat', async () => {
    saveSeatAiOverrides({ ai: { mode: 'connection', config: QWEN } });
    fetch.mockResolvedValue(completion({ ruling: 'No correction', mutations: [] }));
    await queryAiJudge('', twoSeatState(), [], 'Is this legal?');
    await queryAiEnactor('', twoSeatState(), twoSeatStackItems().targeted, { seat: 'ai' });
    expect(fetch).toHaveBeenCalledTimes(2);
    for (const [url, opts] of fetch.mock.calls) {
      expect(url).toBe('http://localhost:11434/v1/chat/completions');
      expect(JSON.parse(opts.body).model).toBe('gemma-test');
    }
  });
  it('one model succeeding cannot clear another model’s outage', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetch.mockResolvedValueOnce({ ok: false, status: 401, text: async () => 'Unauthorized' });
    const failure = await actorFor('ai2');
    expect(failure.failure).toMatchObject({ seat: 'ai2', announce: 'wentDown' });
    await actorFor('ai'); expect(getAiHealth('ai2').down).toBe(true);
    const recovered = await actorFor('ai2');
    expect(recovered.failure).toMatchObject({ seat: 'ai2', announce: 'recovered' });
    expect(getAiHealth('ai2').down).toBe(false);
  });
});

describe('model discovery and connection testing', () => {
  it('lists local model IDs without sending the default key', async () => {
    fetch.mockResolvedValue(response({ data: [{ id: 'qwen-test' }, { id: 'gemma-test' }, { id: 'qwen-test' }] }));
    expect(await discoverAiModels(QWEN)).toEqual(['gemma-test', 'qwen-test']);
    expect(fetch.mock.calls[0][0]).toBe('http://localhost:1234/v1/models');
    expect(fetch.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });
  it('handles unsupported JSON mode when testing the selected model', async () => {
    fetch.mockResolvedValueOnce({ ok: false, status: 400, text: async () => 'Bad Request' }).mockResolvedValueOnce(completion(actor));
    expect(await testAiConnection(QWEN)).toContain('Connected');
    expect(JSON.parse(fetch.mock.calls[1][1].body)).not.toHaveProperty('response_format');
  });
  it('does not display credentials echoed in a failed connection response', async () => {
    fetch.mockResolvedValue({ ok: false, status: 401, text: async () => 'secret echoed' });
    await expect(testAiConnection(QWEN)).rejects.toThrow('HTTP 401');
    expect(aiModelLabel({ provider: 'practice' })).toBe('Practice AI');
  });
});
