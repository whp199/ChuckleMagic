// 0.101: what a request looks like at each endpoint, and how a refusal changes
// it. The same rules met over a socket are in provider-requests.test.js.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  adaptForm, chatBody, chatHeaders, endpointKind, formFor, geminiHeaders, geminiModelUrl, initialForm,
  MAX_FORM_CHANGES, readRefusal, REFUSAL, resetForms, sendInForm
} from '../llmRequest';

const at = (baseUrl, model = 'a-model') => ({ provider: 'custom', baseUrl, model, apiKey: 'k' });
const LOCAL = at('http://localhost:1234/v1');
const ROUTER = { provider: 'openrouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'x/y', apiKey: 'k' };
const openAi = (message, param = null, code = null) => JSON.stringify({ error: { message, type: 'invalid_request_error', param, code } });

beforeEach(resetForms);

describe('the endpoint', () => {
  it('is known by its host and not by a word in its address', () => {
    expect(endpointKind(ROUTER)).toBe('openrouter');
    expect(endpointKind({ provider: 'openrouter' })).toBe('openrouter');
    expect(endpointKind(at('https://api.anthropic.com/v1/'))).toBe('anthropic');
    expect(endpointKind(at('https://api.openai.com/v1'))).toBe('openai');
    expect(endpointKind(at('https://proxy.example/api.openai.com/v1'))).toBe('other');
    expect(endpointKind(at('not a url'))).toBe('other');
    expect(endpointKind({ provider: 'gemini' })).toBe('gemini');
  });
  it('gets only the headers it knows', () => {
    expect(Object.keys(chatHeaders(LOCAL)).sort()).toEqual(['Authorization', 'Content-Type']);
    expect(chatHeaders({ ...LOCAL, apiKey: '' })).toEqual({ 'Content-Type': 'application/json' });
    expect(chatHeaders(at('https://api.anthropic.com/v1'))).toHaveProperty('anthropic-dangerous-direct-browser-access', 'true');
    expect(chatHeaders(ROUTER)).toMatchObject({ 'X-Title': 'ChuckleMagic' });
    expect(geminiHeaders('secret')).toHaveProperty('x-goog-api-key', 'secret');
    expect(geminiModelUrl('a/b?key=c')).toMatch(/\/models\/a%2Fb%3Fkey%3Dc$/);
  });
});

describe('reading a refusal', () => {
  const kindOf = (status, body) => { const { kind, settings } = readRefusal(status, body); return settings.length ? [kind, ...settings] : [kind]; };
  it.each([
    [400, openAi('Unsupported parameter', 'max_tokens', 'unsupported_parameter'), ['setting', 'tokens']],
    [400, openAi('Unsupported value: \'temperature\' does not support 0.7 with this model.'), ['setting', 'temperature']],
    [400, '{"error":"\'response_format.type\' must be \'json_schema\' or \'text\'"}', ['setting', 'json']],
    [400, openAi('JSON mode is not enabled for models/gemma-4-31b-it'), ['setting', 'json']],
    // OpenRouter passes the provider's own words on inside its metadata.
    [400, JSON.stringify({ error: { code: 400, message: 'Provider returned error', metadata: { raw: '{"error":{"message":"`temperature` is deprecated for this model."}}' } } }), ['setting', 'temperature']],
    // The field the error points at, not a word in the request it echoes.
    [422, JSON.stringify({ detail: [{ loc: ['body', 'response_format'], msg: 'Extra inputs are not permitted', input: { temperature: 0.7 } }] }), ['setting', 'json']],
    [400, openAi('max_tokens is too large: 16384. This model supports at most 4096 completion tokens'), ['setting', 'tokens']],
    [400, openAi('This model\'s maximum context length is 4096 tokens. However, your messages resulted in 9000 tokens.', null, 'context_length_exceeded'), ['tooLong']],
    [413, 'Request Entity Too Large', ['tooLong']],
    [402, '', ['credit']],
    [400, openAi('Your credit balance is too low to access the Anthropic API.'), ['credit']],
    [429, openAi('You exceeded your current quota, please check your plan and billing details.', null, 'insufficient_quota'), ['credit']],
    // Google words a rate limit almost the same way, without the code.
    [429, '{"error":{"code":429,"message":"You exceeded your current quota, please check your plan and billing details.","status":"RESOURCE_EXHAUSTED"}}', ['other']],
    [400, '{"error":{"message":"API key not valid. Please pass a valid API key."}}', ['key']],
    [400, '{"error":{"message":"foo/bar is not a valid model ID"}}', ['model']],
    [400, 'Bad Request', ['other']],
    [400, undefined, ['other']]
  ])('%s %s', (status, body, expected) => { expect(kindOf(status, body)).toEqual(expected); });
});

describe('changing the form', () => {
  const form = initialForm(LOCAL);
  it('drops or renames what was named, and nothing else', () => {
    expect(adaptForm(form, 400, openAi('no', 'temperature'))).toEqual({ ...form, temperature: false });
    expect(adaptForm(form, 400, openAi('no', 'response_format'))).toEqual({ ...form, json: false });
    const renamed = adaptForm(form, 400, openAi('Unsupported parameter', 'max_tokens'));
    expect(renamed).toEqual({ ...form, tokenField: 'max_completion_tokens' });
    expect(adaptForm(renamed, 400, openAi('Unsupported parameter', 'max_completion_tokens'))).toEqual({ ...form, tokenField: null });
  });
  it('lowers an output limit to the number it was given, and leaves it to the server when only the context is named', () => {
    const lowered = adaptForm(form, 400, openAi('max_tokens is too large: 16384. This model supports at most 4096 completion tokens'), 16384);
    expect(lowered).toEqual({ ...form, tokenCap: 4096 });
    expect(chatBody(lowered, { model: 'm', system: 's', prompt: 'p', temperature: 1, tokens: 16384 }).max_tokens).toBe(4096);
    expect(adaptForm(form, 400, openAi('max_tokens is too large. The maximum context length is 8192 tokens'), 16384)).toEqual({ ...form, tokenField: null });
  });
  it('changes nothing for a refusal that is not about a setting, or for another status', () => {
    expect(adaptForm(form, 400, '{"error":{"message":"API key not valid"}}')).toBe(null);
    expect(adaptForm(form, 400, '{"error":{"message":"x is not a valid model ID"}}')).toBe(null);
    expect(adaptForm(form, 400, openAi('prompt is too long: 250000 tokens > 200000 maximum'))).toBe(null);
    for (const status of [401, 403, 404, 429, 500, 503]) expect(adaptForm(form, status, openAi('no', 'temperature'))).toBe(null);
  });
  it('tries the plain form once when no reason is given', () => {
    const plain = adaptForm(form, 400, 'Bad Request');
    expect(plain).toMatchObject({ json: false, temperature: false, reasoning: false, tokenField: 'max_tokens', plainTried: true });
    expect(adaptForm(plain, 400, 'Bad Request')).toBe(null);
  });
});

describe('sending', () => {
  const server = (rule) => vi.fn(async (form) => { const said = rule(form); return { ok: !said, status: said ? 400 : 200, text: async () => said || '' }; });

  it('remembers per endpoint and per model', async () => {
    const post = server(form => form.temperature && openAi('no', 'temperature'));
    expect((await sendInForm(LOCAL, post)).ok).toBe(true);
    expect(post).toHaveBeenCalledTimes(2);
    await sendInForm(LOCAL, post);
    expect(post).toHaveBeenCalledTimes(3);
    expect(formFor({ ...LOCAL, model: 'another' })).toEqual(initialForm(LOCAL));
    expect(formFor(at('http://localhost:11434/v1'))).toEqual(initialForm(LOCAL));
  });
  it('stops at its limit against a server that is never satisfied', async () => {
    const refusals = ['temperature', 'response_format', 'max_tokens', 'max_completion_tokens', 'temperature'];
    let asked = 0;
    const post = vi.fn(async () => { const param = refusals[asked++ % refusals.length]; return { ok: false, status: 400, text: async () => openAi('no', param) }; });
    expect((await sendInForm(ROUTER, post)).ok).toBe(false);
    expect(post.mock.calls.length).toBeLessThanOrEqual(MAX_FORM_CHANGES + 1);
  });
  it('does not keep a guess that did not help', async () => {
    const post = server(() => 'Bad Request');
    await sendInForm(LOCAL, post);
    expect(post).toHaveBeenCalledTimes(2);
    expect(formFor(LOCAL)).toEqual({ ...initialForm(LOCAL), plainTried: true });
    await sendInForm(LOCAL, post);
    expect(post).toHaveBeenCalledTimes(3);
  });
  it('lets a seat use what another seat learnt while it was waiting', async () => {
    const post = server(form => (form.tokenField === 'max_tokens' ? openAi('no', 'max_tokens') : form.temperature && openAi('no', 'temperature')));
    const results = await Promise.all([1, 2, 3].map(() => sendInForm(LOCAL, post)));
    expect(results.every(({ ok }) => ok)).toBe(true);
    expect(formFor(LOCAL)).toMatchObject({ tokenField: 'max_completion_tokens', temperature: false, json: true });
  });
  it('says which settings changed, by name only', async () => {
    const onChange = vi.fn();
    await sendInForm(LOCAL, server(form => form.temperature && openAi('no secret-key', 'temperature')), { onChange });
    expect(onChange.mock.calls).toEqual([[{ status: 400, changed: ['temperature'] }]]);
  });
  it('REFUSAL kinds are distinct', () => { expect(new Set(Object.values(REFUSAL)).size).toBe(Object.keys(REFUSAL).length); });
});
