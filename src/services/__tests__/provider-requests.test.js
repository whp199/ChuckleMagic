// 0.101: the setup test and a seat's turn, sent for real to a local server
// that refuses what each provider documents as refused
// (scripts/lib/mock-ai-providers.mjs). Nothing here is mocked between the
// game's own functions and the socket.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { startMockProviders } from '../../../scripts/lib/mock-ai-providers.mjs';
import { setAiConfig, clearSessionProvider, OPENROUTER_BASE_URL } from '../aiConfig';
import { listedModels, testAiConnection } from '../aiConnection';
import { AI_FAILURE, describeAiFailure, failureLogLine, resetAiHealth } from '../aiHealth';
import { queryGeminiAi } from '../gemini';
import { MAX_FORM_CHANGES, resetForms } from '../llmRequest';
import { auditGameCapture } from '../gameAudit';
import { twoSeatState } from './seats-prompts.fixture';

vi.mock('../debugLog', () => ({ record: vi.fn(), recordDecks: vi.fn() }));
import { record } from '../debugLog';

const KEY = 'test-key-for-the-mock-only';
const nodeFetch = globalThis.fetch;
let mock;

// The providers' own hosts, answered by the mock under their profile.
let profileFor = {};
const HOSTS = { 'https://api.anthropic.com': 'anthropic', 'https://api.openai.com': 'openai-reasoning', 'https://openrouter.ai/api': 'openrouter', 'https://generativelanguage.googleapis.com': 'gemini' };
// Node's fetch has no CORS. A browser asks first, and gives up when a header
// is not on the server's list, so that is done here too.
const browserFetch = async (url, options = {}) => {
  const host = Object.keys(HOSTS).find(prefix => String(url).startsWith(prefix));
  const target = host ? String(url).replace(host, `http://127.0.0.1:${mock.port}/${profileFor[host] || HOSTS[host]}`) : String(url);
  const asked = Object.keys(options.headers || {}).map(name => name.toLowerCase());
  const preflight = await nodeFetch(target, { method: 'OPTIONS', headers: { 'Access-Control-Request-Headers': asked.join(',') } });
  const allowed = String(preflight.headers.get('access-control-allow-headers')).split(',').map(name => name.trim());
  if (asked.some(name => !allowed.includes(name))) throw new TypeError('Failed to fetch');
  return nodeFetch(target, options);
};

beforeAll(async () => { mock = await startMockProviders(); });
afterAll(() => mock.close());
beforeEach(() => {
  const store = new Map();
  vi.stubGlobal('localStorage', { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)), removeItem: key => store.delete(key) });
  vi.stubGlobal('fetch', vi.fn(browserFetch));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  mock.requests.length = 0;
  profileFor = {};
  resetForms(); resetAiHealth(); clearSessionProvider(); vi.clearAllMocks();
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const custom = (baseUrl, model, apiKey = KEY) => ({ provider: 'custom', baseUrl, model, apiKey });
const turn = async (config) => { setAiConfig(config); return queryGeminiAi('', twoSeatState(), 'jace', { seat: 'ai' }); };
const bodies = () => mock.requests.map(({ body }) => body);
const setupOf = (body) => Object.keys(body).filter(key => !['model', 'messages'].includes(key)).sort();

// [name, config, requests until the first answer, the settings that are accepted]
const PLAYABLE = [
  ['Anthropic, Claude 4.7 or later', () => custom('https://api.anthropic.com/v1/', 'claude-sonnet-5-6'), 1, ['max_tokens']],
  ['Anthropic, Claude 4.6', () => { profileFor = { 'https://api.anthropic.com': 'anthropic-4-6' }; return custom('https://api.anthropic.com/v1', 'claude-sonnet-4-6'); }, 1, ['max_tokens']],
  ['OpenAI, a reasoning model', () => custom('https://api.openai.com/v1', 'gpt-6.1-terra'), 2, ['max_completion_tokens', 'response_format']],
  ['OpenAI behind another address', () => custom(mock.base('openai-reasoning'), 'gpt-6.1-terra'), 3, ['max_completion_tokens', 'response_format']],
  ['a strict server that names the field', () => custom(mock.base('strict'), 'strict-model'), 3, ['max_tokens']],
  ['a strict server that names nothing', () => custom(mock.base('nameless'), 'quiet-model'), 2, ['max_tokens']],
  ['Ollama', () => custom(mock.base('ollama'), 'llama3.2', ''), 1, ['max_tokens', 'response_format', 'temperature']],
  ['LM Studio', () => custom(mock.base('lmstudio'), 'qwen-local', ''), 2, ['max_tokens', 'temperature']],
  ['OpenRouter', () => ({ provider: 'openrouter', baseUrl: OPENROUTER_BASE_URL, model: 'google/gemini-3.8-flash', apiKey: KEY }), 1, ['max_tokens', 'reasoning', 'response_format', 'temperature']]
];

describe('a provider the game can play against', () => {
  it.each(PLAYABLE)('%s: the setup test passes, and the first turn starts from what it learnt', async (name, configOf, requestsToLearn, accepted) => {
    const config = configOf();
    expect(await testAiConnection(config)).toContain('Connected');
    expect(mock.requests).toHaveLength(requestsToLearn);
    expect(setupOf(bodies().at(-1))).toEqual(accepted);
    mock.requests.length = 0;
    const played = await turn(config);
    expect(played).toMatchObject({ thoughtProcess: 'Pass.', actions: [{ type: 'PASS_PHASE' }], failure: undefined });
    expect(mock.requests).toHaveLength(1);
    // The same kind of request: the same settings with the same values.
    expect(setupOf(bodies()[0])).toEqual(accepted);
  });

  it.each(PLAYABLE)('%s: with no test first, a refusal is paid for once and not every turn', async (name, configOf, requestsToLearn) => {
    const config = configOf();
    expect((await turn(config)).failure).toBeUndefined();
    expect(mock.requests).toHaveLength(requestsToLearn);
    await turn(config);
    await turn(config);
    expect(mock.requests).toHaveLength(requestsToLearn + 2);
  });

  it('Gemini: the key is in a header on every path and never in a URL', async () => {
    const config = { provider: 'gemini', baseUrl: '', model: 'gemini-3.8-flash', apiKey: KEY };
    expect(await listedModels(config)).toEqual([{ id: 'gemini-3.8-flash', expires: null }]);
    expect(await testAiConnection(config)).toContain('Connected');
    expect((await turn(config)).failure).toBeUndefined();
    expect(mock.requests).toHaveLength(3);
    for (const { url, headers } of mock.requests) {
      expect(url).not.toContain(KEY);
      expect(url).not.toContain('key=');
      expect(headers['x-goog-api-key']).toBe(KEY);
    }
  });

  it('Gemma on Google\'s API, which has no JSON mode, is asked without it', async () => {
    const config = { provider: 'gemini', baseUrl: '', model: 'gemma-4-31b-it', apiKey: KEY };
    expect((await turn(config)).failure).toBeUndefined();
    expect((await turn(config)).failure).toBeUndefined();
    expect(mock.requests.map(({ status }) => status)).toEqual([400, 200, 200]);
    expect(bodies().at(-1).generationConfig).toEqual({ temperature: 0.7, maxOutputTokens: 4096 });
  });

  it('sends the attribution headers to OpenRouter and to nobody else', async () => {
    await testAiConnection(custom(mock.base('ollama'), 'llama3.2', ''));
    expect(mock.requests[0].headers).not.toHaveProperty('x-title');
    expect(mock.requests[0].headers).not.toHaveProperty('http-referer');
    await testAiConnection({ provider: 'openrouter', baseUrl: OPENROUTER_BASE_URL, model: 'google/gemini-3.8-flash', apiKey: KEY });
    expect(mock.requests[1].headers).toMatchObject({ 'x-title': 'ChuckleMagic', 'http-referer': 'https://chucklemagic.com' });
  });
});

describe('a provider the game cannot play against', () => {
  // [name, config, what the table's notice is, what the setup test says]
  const REFUSING = [
    ['every request refused', () => custom(mock.base('refuses'), 'any-model'), AI_FAILURE.REJECTED, /refused the request \(HTTP 400\).*Check the model and the base URL/],
    ['no credit, in a 200', () => ({ provider: 'openrouter', baseUrl: OPENROUTER_BASE_URL, model: 'broke/model', apiKey: KEY }), AI_FAILURE.CREDIT, /billing \(HTTP 402\)/],
    ['a model Ollama has not pulled', () => custom(mock.base('ollama'), 'missing', ''), AI_FAILURE.NOT_FOUND, /does not have that model \(HTTP 404\)/],
    ['a bad Gemini key, which Google answers with a 400', () => ({ provider: 'gemini', baseUrl: '', model: 'gemini-3.8-flash', apiKey: 'bad-gemini-key' }), AI_FAILURE.AUTH, /rejected the API key \(HTTP 400\)/],
    ['a model that will not answer in the game\'s form', () => custom(mock.base('chatty'), 'chatty-model'), AI_FAILURE.MALFORMED, /not in the form the game needs/]
  ];
  it.each(REFUSING)('%s: the setup test fails and so does the turn', async (name, configOf, kind, says) => {
    const config = configOf();
    await expect(testAiConnection(config)).rejects.toThrow(says);
    const played = await turn(config);
    expect(played.failure).toMatchObject({ kind, announce: 'wentDown' });
  });

  it('tells the player it was refused and what to check, and does not blame the provider or advise a retry', async () => {
    const config = custom(mock.base('refuses'), 'any-model');
    const { failure } = await turn(config);
    const { title, detail } = describeAiFailure(failure.kind, config);
    expect(title).toBe('The AI provider refused the request');
    expect(detail).toMatch(/Check the model and the base URL in setup, then use Test Connection there\./);
    expect(failureLogLine(failure.kind, config)).not.toMatch(/failed on its side|Retrying may work/);
  });

  it('asks a refusing endpoint a bounded number of times, and once per turn after that', async () => {
    const config = custom(mock.base('refuses'), 'any-model');
    await turn(config);
    expect(mock.requests.length).toBeLessThanOrEqual(MAX_FORM_CHANGES + 1);
    expect(mock.requests).toHaveLength(2);
    await turn(config);
    expect(mock.requests).toHaveLength(3);
  });

  it('keeps a key the provider echoes out of the capture, the error and the console', async () => {
    const config = custom(mock.base('refuses'), 'any-model');
    const thrown = await testAiConnection(config).catch(error => error);
    const played = await turn(config);
    const everything = [String(thrown), String(thrown.cause), thrown.cause.body, JSON.stringify(played), JSON.stringify(record.mock.calls), console.error.mock.calls.flat().map(String).join('\n')].join('\n');
    expect(everything).toContain('Blocked by gateway policy');
    expect(everything).not.toContain(KEY);
  });

  it('leaves a failed connection test out of a match\'s errors', () => {
    const error = (purpose) => ({ kind: 'ai-error', purpose, error: 'refused' });
    expect(auditGameCapture({ version: 'test', entries: [error('connection-test')] }).review).toHaveLength(0);
    expect(auditGameCapture({ version: 'test', entries: [error('actor')] }).review).toHaveLength(1);
  });
});

describe('the setup test asks again from the start', () => {
  it('forgets what it learnt, so a server that changed is asked properly', async () => {
    const config = custom(mock.base('lmstudio'), 'qwen-local', '');
    await testAiConnection(config);
    mock.requests.length = 0;
    await testAiConnection(config);
    expect(bodies()[0]).toHaveProperty('response_format');
  });
  it('sends the settings and the message roles an actor sends', async () => {
    const config = custom(mock.base('ollama'), 'llama3.2', '');
    await testAiConnection(config);
    await turn(config);
    const [test, played] = bodies().map(({ messages, ...settings }) => ({ settings, roles: messages.map(({ role }) => role) }));
    expect(test).toEqual(played);
  });
});
