// src/services/llmRequest.js: what a request to an AI provider looks like, and
// how it changes when the provider will not take it.
//
// THE PROBLEM THIS SOLVES. Every call used to carry the same four settings:
// `temperature`, `max_tokens`, `response_format: json_object` and, for
// OpenRouter, a reasoning budget. Several endpoints answer one of them with a
// 400, and the game dropped only `response_format` before giving up, so a
// player with an Anthropic or OpenAI key sat across from a seat that passed
// every turn. Read from the providers' own pages on 2026-12-22:
//
//   Anthropic, /v1/chat/completions   json_object and text formats are a 400;
//     a temperature under 1 is a 400 on Claude 4.7 and later; a request from a
//     browser needs `anthropic-dangerous-direct-browser-access: true`
//   OpenAI, /v1/chat/completions      reasoning models reject `max_tokens`
//     (send `max_completion_tokens`) and a temperature other than 1
//   LM Studio                         documents `json_schema` only
//   Ollama                            takes all of it, but its CORS list has no
//     room for a header it does not know (server/routes.go)
//
// THE ANSWER IS A "FORM": which settings are sent, and under which name. It
// starts from what the endpoint documents. A 400 that names a setting changes
// the form, and the form is kept for the session, so a refusal is paid for
// once and not on every turn. A 400 that names nothing gets ONE plainer
// attempt per session. Nothing else is tried again here: 429, 5xx and network
// failures belong to `llmFetch`.
//
// Everything but the small session map is pure. Nothing here reads a key into
// a message, a map key or a log line.

import { OPENROUTER_BASE_URL } from './aiConfig';

const trimBase = (url) => String(url || '').trim().replace(/\/+$/, '');

/** The base URL the OpenAI-compatible branch talks to. */
export const chatBaseUrl = (config) => trimBase(config?.baseUrl || OPENROUTER_BASE_URL);

/** Whose rules apply: 'gemini', 'openrouter', 'anthropic', 'openai' or 'other'. */
export const endpointKind = (config) => {
  if (config?.provider === 'gemini') return 'gemini';
  const base = chatBaseUrl(config);
  if (base === trimBase(OPENROUTER_BASE_URL)) return 'openrouter';
  let host = '';
  try { host = new URL(base).hostname.toLowerCase(); } catch { /* not a URL: nobody's rules */ }
  if (host === 'api.anthropic.com') return 'anthropic';
  if (host === 'api.openai.com') return 'openai';
  return 'other';
};

/**
 * Headers for an OpenAI-compatible endpoint.
 *
 * The two attribution headers are OpenRouter's own and go nowhere else. The
 * app is a browser page, so any extra header has to be on the server's CORS
 * list, and Ollama's list is fixed: with these two on it, every request to a
 * local Ollama was blocked before it left and read as "server not running".
 */
export const chatHeaders = (config) => {
  const kind = endpointKind(config);
  return {
    'Content-Type': 'application/json',
    ...(config?.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
    ...(kind === 'openrouter' ? { 'HTTP-Referer': 'https://chucklemagic.com', 'X-Title': 'ChuckleMagic' } : {}),
    ...(kind === 'anthropic' ? { 'anthropic-dangerous-direct-browser-access': 'true' } : {})
  };
};

/** Google's headers. The key travels here and never in the URL, which ends up in logs and error text. */
export const geminiHeaders = (key) => ({ 'Content-Type': 'application/json', ...(key ? { 'x-goog-api-key': key } : {}) });

const GEMINI_MODELS_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
export const geminiModelUrl = (model) => `${GEMINI_MODELS_URL}/${encodeURIComponent(model)}`;

// ─── The form ───────────────────────────────────────────────────────────────

/** The settings to try first: everything the endpoint does not document as an error. */
export const initialForm = (config) => {
  const kind = endpointKind(config);
  return {
    json: kind !== 'anthropic',
    temperature: kind !== 'anthropic',
    // OpenRouter's own field; a local server may not know it.
    reasoning: kind === 'openrouter',
    tokenField: kind === 'openai' ? 'max_completion_tokens' : 'max_tokens',
    // The most output this endpoint said it allows, once it has said so.
    tokenCap: null,
    // Whether the one attempt without a named reason has been used.
    plainTried: false
  };
};

const capped = (form, tokens) => (form.tokenCap ? Math.min(tokens, form.tokenCap) : tokens);

/** The body of a /chat/completions request under a form. */
export const chatBody = (form, { model, system, prompt, temperature, tokens, reasoning }) => ({
  model,
  messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
  ...(form.temperature ? { temperature } : {}),
  ...(form.tokenField ? { [form.tokenField]: capped(form, tokens) } : {}),
  ...(form.reasoning && reasoning ? { reasoning } : {}),
  ...(form.json ? { response_format: { type: 'json_object' } } : {})
});

/** The body of a Gemini generateContent request under the same form. */
export const geminiBody = (form, { prompt, temperature, tokens }) => ({
  contents: [{ parts: [{ text: prompt }] }],
  generationConfig: {
    ...(form.json ? { responseMimeType: 'application/json' } : {}),
    ...(form.temperature ? { temperature } : {}),
    ...(form.tokenField ? { maxOutputTokens: capped(form, tokens) } : {})
  }
});

// ─── Reading a refusal ──────────────────────────────────────────────────────

/** What a 4xx was about. Read by the form below and by the player's notice (aiHealth.js). */
export const REFUSAL = Object.freeze({
  SETTING: 'setting', KEY: 'key', CREDIT: 'credit', MODEL: 'model', TOO_LONG: 'tooLong', OTHER: 'other'
});

const SETTINGS = [
  ['tokens', /max_?(completion_|output_?)?tokens/i],
  ['temperature', /temperature/i],
  ['json', /response_?format|response_?mime_?type|json[ _](mode|object|schema)/i],
  ['reasoning', /\breasoning\b/i]
];
const OUTPUT_TOO_BIG = /too (large|high|big)|at most|less than or equal|exceeds?\b|maximum|greater than|\d\s*>\s*\d/i;
const CREDIT = /credit balance|out of credits?|insufficient[_ ](quota|credits?|funds|balance)|credit_balance_exhausted|(spend(ing)?|usage)[_ ]limit|billing[_ ]error/i;
const TOO_LONG = /context[_ ](length|window|size)|maximum context|prompt is too long|input (is )?too long|number of tokens to keep from the initial prompt/i;
const BAD_KEY = /api[_ ]key[_ ](not valid|invalid|expired)|(invalid|incorrect|expired) api[_ ]key/i;
const NO_MODEL = /model_not_found|not a valid model|no models? loaded|(unknown|invalid|no such) model\b|\bmodel\b.{0,80}(not found|does ?n[o']t exist|no longer (available|exists)|not loaded)/i;

// Where an error says which field it means: OpenAI's `param`, Google's
// `fieldViolations`, and the `loc` of a FastAPI server. Those servers can echo
// the request in the same body, so the field they point at is the better word.
const listOf = (value) => (Array.isArray(value) ? value : []);
const fieldsNamed = (text) => {
  let body;
  try { body = JSON.parse(text); } catch { return []; }
  const error = body?.error ?? body;
  return [
    error?.param,
    ...listOf(error?.details).flatMap(detail => listOf(detail?.fieldViolations).map(one => one?.field)),
    ...listOf(body?.detail).map(one => listOf(one?.loc).join('.'))
  ].filter(name => typeof name === 'string' && name);
};
const settingsIn = (words) => SETTINGS.filter(([, named]) => named.test(words)).map(([name]) => name);

/**
 * What a refused request was refused for: `{ kind, settings, text }`.
 *
 * The WHOLE body is searched and not only its message, because OpenRouter
 * passes the provider's own error on inside `metadata.raw`. A field the error
 * points at outranks its prose, as OpenAI's error guide asks.
 */
export const readRefusal = (status, bodyText) => {
  const text = String(bodyText ?? '').slice(0, 8_000);
  const found = (kind, settings = []) => ({ kind, settings, text });
  if (status === 402) return found(REFUSAL.CREDIT);
  const pointedAt = settingsIn(fieldsNamed(text).join(' '));
  if (pointedAt.length) return found(REFUSAL.SETTING, pointedAt);
  const named = settingsIn(text);
  // "max_tokens is too large … maximum context length is 8192" is about the
  // room asked for, so it comes before the prompt being too long.
  if (named.includes('tokens') && OUTPUT_TOO_BIG.test(text)) return found(REFUSAL.SETTING, ['tokens']);
  if (CREDIT.test(text)) return found(REFUSAL.CREDIT);
  if (status === 413 || TOO_LONG.test(text)) return found(REFUSAL.TOO_LONG);
  if (BAD_KEY.test(text)) return found(REFUSAL.KEY);
  if (NO_MODEL.test(text)) return found(REFUSAL.MODEL);
  return named.length ? found(REFUSAL.SETTING, named) : found(REFUSAL.OTHER);
};

// ─── Changing the form ──────────────────────────────────────────────────────

// 400 is what every provider here documents; FastAPI servers say 422.
const refusesTheRequest = (status) => status === 400 || status === 422;

const changeTokens = (form, text, sentTokens) => {
  if (OUTPUT_TOO_BIG.test(text)) {
    // "supports at most 4096 completion tokens": the largest number it names
    // that is under what was asked for. Under 1,024 it is no output limit, and
    // a context length is not one either; the server then sets its own.
    const limit = /context/i.test(text) ? 0
      : Math.max(0, ...(text.match(/\d+/g) || []).map(Number).filter(n => n >= 1024 && n < sentTokens));
    return limit ? { ...form, tokenCap: limit } : { ...form, tokenField: null };
  }
  // Refused by name: OpenAI's newer name for it first, then not at all.
  const renamed = form.tokenField === 'max_tokens' && !/max_?output_?tokens/i.test(text);
  return { ...form, tokenField: renamed ? 'max_completion_tokens' : null };
};

/**
 * The next form after a refusal, or null when there is nothing honest left to
 * change: the refusal was about the key, the model, the bill or the prompt.
 */
export const adaptForm = (form, status, bodyText, sentTokens = Infinity) => {
  if (!refusesTheRequest(status)) return null;
  const { kind, settings, text } = readRefusal(status, bodyText);
  if (kind === REFUSAL.SETTING) {
    let next = form;
    for (const setting of settings) {
      if (setting === 'tokens') { if (form.tokenField) next = changeTokens(next, text, capped(form, sentTokens)); }
      else if (form[setting]) next = { ...next, [setting]: false };
    }
    if (next !== form) return next;
  } else if (kind !== REFUSAL.OTHER) return null;
  // No reason we can use. One plainer attempt, once.
  if (form.plainTried || !(form.json || form.temperature || form.reasoning)) return null;
  return { ...form, json: false, temperature: false, reasoning: false, plainTried: true };
};

/** The settings two forms differ in, for the debug capture. Names only. */
const changedSettings = (from, to) => ['json', 'temperature', 'reasoning', 'tokenField', 'tokenCap'].filter(key => from[key] !== to[key]);

// ─── The session's memory ───────────────────────────────────────────────────

const forms = new Map();
const formKey = (config) => JSON.stringify([config?.provider ?? null, config?.provider === 'gemini' ? null : chatBaseUrl(config), config?.model ?? null]);

/** The form that last worked for this endpoint and model, or the one to start from. */
export const formFor = (config) => forms.get(formKey(config)) || initialForm(config);
/** Start over for one endpoint and model: the connection test does, so a server fixed since is asked properly. */
export const forgetForm = (config) => { forms.delete(formKey(config)); };
export const resetForms = () => { forms.clear(); };

// One change for each of the four settings is the most any endpoint can ask for.
export const MAX_FORM_CHANGES = 4;

/**
 * Send a request, changing its form when the endpoint refuses a setting.
 * `post(form)` sends one request and resolves to a response with `ok`,
 * `status` and `text()`. Resolves to the last response, whatever it was.
 */
export const sendInForm = async (config, post, { tokens, onChange = () => {} } = {}) => {
  const key = formKey(config);
  let form = formFor(config);
  for (let changes = 0; ; changes += 1) {
    const response = await post(form);
    if (!refusesTheRequest(response.status) || changes >= MAX_FORM_CHANGES) return response;
    // Another seat may have learnt this endpoint's rules while this call was out.
    const learnt = forms.get(key) || form;
    if (changedSettings(form, learnt).length) { form = learnt; continue; }
    const next = adaptForm(learnt, response.status, await response.text(), tokens);
    if (!next) return response;
    onChange({ status: response.status, changed: changedSettings(form, next) });
    if (next.plainTried && !learnt.plainTried) {
      // A guess, so it is kept only if it works. If it does not, the settings
      // were not the reason: remember that, and leave them as they were.
      const plain = await post(next);
      forms.set(key, plain.ok ? next : { ...learnt, plainTried: true });
      return plain;
    }
    // Named by the endpoint itself, so it is true whatever happens next.
    forms.set(key, next);
    form = next;
  }
};
