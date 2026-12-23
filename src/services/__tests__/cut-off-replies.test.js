// 0.101: a model that runs out of output room sends half an answer. The table
// said to read a log that held nothing more, the setup test blamed the key,
// and a turn cut off in its second action was played as its first action
// alone. Sent for real to a local server; no provider and no key.
import { createServer } from 'node:http';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { startMockProviders } from '../../../scripts/lib/mock-ai-providers.mjs';
import { setAiConfig, clearSessionProvider } from '../aiConfig';
import { testAiConnection } from '../aiConnection';
import { AI_FAILURE, classifyAiFailure, failureLogLine, resetAiHealth } from '../aiHealth';
import { callLlmForJson, queryGeminiAi, redactSecrets } from '../gemini';
import { resetForms } from '../llmRequest';
import { twoSeatState } from './seats-prompts.fixture';

vi.mock('../debugLog', () => ({ record: vi.fn(), recordDecks: vi.fn() }));
import { record } from '../debugLog';

const WHOLE = JSON.stringify({ thoughtProcess: 'Two lands, then done.', dialogue: '', actions: [{ type: 'TAP_CARD', cardId: 'one' }, { type: 'TAP_CARD', cardId: 'two' }, { type: 'PASS_PHASE' }] });
const FIRST_ACTION_ONLY = WHOLE.slice(0, WHOLE.indexOf('"two"') + 3);
let mock, replies = [];

beforeAll(async () => {
  mock = await startMockProviders({ create: handler => createServer((req, res) => {
    const end = res.end.bind(res);
    res.end = (text) => {
      if (req.method !== 'POST') return end(text);
      const content = replies.length > 1 ? replies.shift() : replies[0];
      return end(JSON.stringify({ choices: [{ finish_reason: content === WHOLE ? 'stop' : 'length', message: { role: 'assistant', content } }] }));
    };
    return handler(req, res);
  }) });
});
afterAll(() => mock.close());
beforeEach(() => {
  const store = new Map();
  vi.stubGlobal('localStorage', { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)), removeItem: key => store.delete(key) });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  mock.requests.length = 0;
  resetForms(); resetAiHealth(); clearSessionProvider(); vi.clearAllMocks();
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const config = () => ({ provider: 'custom', baseUrl: mock.base('ollama'), model: 'llama3.2', apiKey: '' });

describe('a reply that was cut off', () => {
  it.each(['{"thoughtProcess":"Conne', '{"thoughtProcess":"x","actions":[{"type":"PASS_', '{"thoughtProcess":"x","actions"'])('is a reply that could not be read, and the setup test does not blame the key: %s', async text => {
    replies = [text];
    const thrown = await testAiConnection(config()).catch(error => error);
    expect(thrown).toBeInstanceOf(Error);
    expect(thrown.message).toMatch(/could not be read\. It was cut off, or it was not the JSON/);
    expect(thrown.message).not.toMatch(/\bkey\b/i);
  });

  it('is classed the same however the parser words it', () => {
    for (const text of ['{"a":"b', '{"a"', '{"a":"\n"}', '{"a":1 "b":2}', '[1,']) {
      let error; try { JSON.parse(text); } catch (e) { error = e; }
      expect({ text, kind: classifyAiFailure(error) }).toEqual({ text, kind: AI_FAILURE.MALFORMED });
    }
    expect(failureLogLine(AI_FAILURE.MALFORMED, config())).toMatch(/cut off/);
  });

  it('and a failure nobody can name does not send the player to a log that says no more', () => {
    const kind = classifyAiFailure(new Error('Something else entirely'));
    expect(kind).toBe(AI_FAILURE.UNKNOWN);
    expect(failureLogLine(kind, config())).not.toMatch(/\blog\b|\bkey\b/i);
  });

  it('is asked for again, and is not played as the one action that did arrive', async () => {
    replies = [FIRST_ACTION_ONLY, WHOLE];
    setAiConfig(config());
    const reply = await queryGeminiAi('', twoSeatState(), 'jace', { seat: 'ai' });
    expect(mock.requests).toHaveLength(2);
    expect(reply.actions.map(a => a.cardId || a.type)).toEqual(['one', 'two', 'PASS_PHASE']);
  });

  it.each([
    ['a sentence', 'Here is my move:\n'], ['its reasoning', '<think>The {W} land first, then [maybe] the other.</think>\n'], ['a sentence and a fence', 'Here is my move:\n```json\n']
  ])('is asked for again when %s came before it', async (what, before) => {
    replies = [before + FIRST_ACTION_ONLY, before + WHOLE + (before.includes('```') ? '\n```' : '')];
    setAiConfig(config());
    const reply = await queryGeminiAi('', twoSeatState(), 'jace', { seat: 'ai' });
    expect(mock.requests).toHaveLength(2);
    expect(reply.actions.map(a => a.cardId || a.type)).toEqual(['one', 'two', 'PASS_PHASE']);
  });

  it.each([
    ['one bare action', '{"type":"PASS_PHASE"}\nThat is my turn.'], ['one bare action in a fence', '```json\n{"type":"PASS_PHASE"}\n```\nThat is my turn.'],
    ['actions as one object', '{"thoughtProcess":"x","dialogue":"","actions":{"type":"PASS_PHASE"}}\nDone.'], ['a full reply', '{"thoughtProcess":"x","dialogue":"","actions":[{"type":"PASS_PHASE"}]}\nDone.']
  ])('a whole reply with a sentence after it is played at once: %s', async (what, text) => {
    replies = [text];
    setAiConfig(config());
    expect((await queryGeminiAi('', twoSeatState(), 'jace', { seat: 'ai' })).actions.map(a => a.type)).toEqual(['PASS_PHASE']);
    expect(mock.requests).toHaveLength(1);
  });

  const ROWS = ['{"type":"TAP_CARD","cardId":"one"}', '{"type":"TAP_CARD","cardId":"two"}', '{"type":"PASS_PHASE"}'];
  const REAL = '{"thoughtProcess":"x","dialogue":"","actions":[{"type":"TAP_CARD","cardId":"one"},{"type":"TAP_CARD","cardId":"two"},{"type":"PASS_PHASE"}]}';
  it.each([
    ['one action to a line', ROWS.join('\n')], ['actions with commas between them', ROWS.join(', ')], ['the same in a fence', `\`\`\`json\n${ROWS.join('\n')}\n\`\`\``],
    ['an open bracket before it', `Ha :[ fine.\n${REAL}`], ['an open bracket in its reasoning', `<think>If I tap {W or [maybe the other.</think>\n${REAL}`],
    ['a draft in its reasoning', `<think>Maybe {"type":"TAP_CARD","cardId":"draft"} first, or {"actions":[{"type":"PASS_PHASE"}]}.</think>\n${REAL}`],
    ['a footnote before it', `As planned [1]:\n${REAL}`], ['a list of numbers before it', `Tapping [1, 2] first.\n${REAL}`]
  ])('a whole turn is played at once, all of it: %s', async (what, text) => {
    replies = [text];
    setAiConfig(config());
    expect((await queryGeminiAi('', twoSeatState(), 'jace', { seat: 'ai' })).actions.map(a => a.cardId || a.type)).toEqual(['one', 'two', 'PASS_PHASE']);
    expect(mock.requests).toHaveLength(1);
  });

  it('actions on lines of their own, the last one cut off, are asked for again', async () => {
    replies = [ROWS.join('\n').slice(0, -8), WHOLE];
    setAiConfig(config());
    expect((await queryGeminiAi('', twoSeatState(), 'jace', { seat: 'ai' })).actions.map(a => a.cardId || a.type)).toEqual(['one', 'two', 'PASS_PHASE']);
    expect(mock.requests).toHaveLength(2);
  });

  it('a second reply that is one bare action is played too', async () => {
    replies = [FIRST_ACTION_ONLY, '{"type":"PASS_PHASE"}'];
    setAiConfig(config());
    expect((await queryGeminiAi('', twoSeatState(), 'jace', { seat: 'ai' })).actions.map(a => a.type)).toEqual(['PASS_PHASE']);
    expect(mock.requests).toHaveLength(2);
  });

  it('a whole reply that is one bare action is still an action', async () => {
    replies = [JSON.stringify({ type: 'PASS_PHASE' })];
    setAiConfig(config());
    expect((await queryGeminiAi('', twoSeatState(), 'jace', { seat: 'ai' })).actions.map(a => a.type)).toEqual(['PASS_PHASE']);
    expect(mock.requests).toHaveLength(1);
  });
});

describe('a password written into an address', () => {
  const ADDRESS = 'http://me:hush-hush@127.0.0.1:9/v1';
  it('is taken out of a text, with an @ in it or not, and other addresses are left alone', () => {
    expect(redactSecrets(`Request cannot be constructed from a URL that includes credentials: ${ADDRESS}`)).not.toMatch(/hush|me:/);
    expect(redactSecrets('http://me:hush@hush@host/v1')).toBe('http://[redacted]@host/v1');
    expect(redactSecrets('http://localhost:11434/v1 and a@b.example')).toBe('http://localhost:11434/v1 and a@b.example');
  });
  it('does not reach the debug capture or the reply when the browser refuses the address', async () => {
    vi.stubGlobal('fetch', vi.fn(async url => { throw new TypeError(`Request cannot be constructed from a URL that includes credentials: ${url}`); }));
    const secret = { ...config(), baseUrl: ADDRESS };
    await callLlmForJson(null, 'Hello', { config: secret, purpose: 'actor' }).catch(() => {});
    setAiConfig(secret);
    const played = await queryGeminiAi('', twoSeatState(), 'jace', { seat: 'ai' });
    expect(record.mock.calls.some(([kind]) => kind === 'ai-error')).toBe(true);
    expect(JSON.stringify([record.mock.calls, played])).not.toContain('hush');
  });
});
