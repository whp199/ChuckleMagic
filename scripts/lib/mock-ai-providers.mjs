// scripts/lib/mock-ai-providers.mjs: one local HTTP server that answers like
// the AI providers the game talks to, and refuses what they document as
// refused. No key, no model, no network. Used by provider-requests.test.js and
// by drive-ai-providers.mjs, so the suite and a real browser meet one set of rules.
//
// Rules read from each provider's own pages on 2026-12-22. A profile is the
// first part of the path: http://127.0.0.1:<port>/<profile>/v1/chat/completions
import { createServer } from 'node:http';

const REPLY = JSON.stringify({ thoughtProcess: 'Pass.', dialogue: '', reply: 'Hello.', actions: [{ type: 'PASS_PHASE' }] });
const chatReply = (model, content = REPLY) => ({ status: 200, body: { id: 'mock', model, choices: [{ finish_reason: 'stop', message: { role: 'assistant', content } }], usage: { completion_tokens: 20 } } });
const refuse = (status, body) => ({ status, body });
const openAiError = (message, param = null, code = null) => refuse(400, { error: { message, type: 'invalid_request_error', param, code } });
const anthropicError = (message, status = 400, type = 'invalid_request_error') => refuse(status, { error: { code: type, message, type, param: null } });
const bearer = (headers) => /^Bearer (.+)$/.exec(headers.authorization || '')?.[1] || null;

// docs/en/cli-sdks-libraries/libraries/openai-sdk; sampling parameters in
// docs/en/build-with-claude/thinking/reference/configuration
const anthropic = ({ sampling }) => ({ headers, body }) => {
  if (!headers['anthropic-dangerous-direct-browser-access']) return anthropicError('CORS requests must set \'anthropic-dangerous-direct-browser-access\' header', 401, 'authentication_error');
  if (!bearer(headers)) return anthropicError('invalid x-api-key', 401, 'authentication_error');
  if (body.response_format && body.response_format.type !== 'json_schema') return anthropicError('response_format.type: Input should be \'json_schema\'');
  if (body.temperature !== undefined && (sampling ? body.temperature > 1 : body.temperature !== 1)) return anthropicError('`temperature` is deprecated for this model.');
  return chatReply(body.model);
};

const PROFILES = {
  anthropic: { chat: anthropic({ sampling: false }), models: ['claude-sonnet-5-6'] },
  'anthropic-4-6': { chat: anthropic({ sampling: true }), models: ['claude-sonnet-4-6'] },
  // developers.openai.com: chat completions reference and the reasoning guide
  'openai-reasoning': {
    models: ['gpt-6.1-terra'],
    chat: ({ body }) => {
      if (body.max_tokens !== undefined) return openAiError('Unsupported parameter: \'max_tokens\' is not supported with this model. Use \'max_completion_tokens\' instead.', 'max_tokens', 'unsupported_parameter');
      if (body.temperature !== undefined && body.temperature !== 1) return openAiError(`Unsupported value: 'temperature' does not support ${body.temperature} with this model. Only the default (1) value is supported.`, 'temperature', 'unsupported_value');
      if (body.response_format?.type === 'json_object' && !/json/i.test(JSON.stringify(body.messages))) return openAiError('\'messages\' must contain the word \'json\' in some form, to use \'response_format\' of type \'json_object\'.', 'messages');
      return chatReply(body.model);
    }
  },
  // A server that validates its body and knows only the oldest fields (FastAPI's 422).
  strict: {
    models: ['strict-model'],
    chat: ({ body }) => {
      const extra = Object.keys(body).filter(key => !['model', 'messages', 'max_tokens'].includes(key));
      if (extra.length) return refuse(422, { detail: extra.slice(0, 1).map(key => ({ type: 'extra_forbidden', loc: ['body', key], msg: 'Extra inputs are not permitted', input: body[key] })) });
      return chatReply(body.model);
    }
  },
  // A server that refuses JSON mode and does not say why.
  nameless: { models: ['quiet-model'], chat: ({ body }) => (body.response_format ? refuse(400, 'Bad Request') : chatReply(body.model)) },
  // docs.ollama.com/api/openai-compatibility; the CORS list is server/routes.go's
  ollama: {
    models: ['llama3.2:latest'],
    allowHeaders: ['authorization', 'content-type', 'user-agent', 'accept', 'x-requested-with', 'openai-beta'],
    chat: ({ body }) => (/^llama3\.2(:latest)?$/.test(body.model) ? chatReply(body.model)
      : refuse(404, { error: { message: `model "${body.model}" not found, try pulling it first`, type: 'not_found_error', param: null, code: null } }))
  },
  // lmstudio.ai/docs/developer/openai-compat/structured-output
  lmstudio: { models: ['qwen-local'], chat: ({ body }) => (body.response_format?.type === 'json_object' ? refuse(400, { error: '\'response_format.type\' must be \'json_schema\' or \'text\'' }) : chatReply(body.model)) },
  // openrouter.ai/docs/api_reference/errors-and-debugging: a 200 can hold only an error
  openrouter: {
    models: [{ id: 'google/gemini-3.8-flash', expiration_date: null }, { id: 'openai/gpt-6.1-terra', expiration_date: null }, { id: 'old/leaving', expiration_date: '2027-01-28' }],
    chat: ({ body }) => (body.model === 'broke/model' ? refuse(200, { error: { code: 402, message: 'Insufficient credits' } }) : chatReply(body.model))
  },
  // Refuses every request, and echoes the key as some gateways do.
  refuses: { models: ['any-model'], chat: ({ headers }) => refuse(400, { error: { message: `Blocked by gateway policy for ${headers.authorization}` } }) },
  // Answers, but never with the object the game reads.
  chatty: { models: ['chatty-model'], chat: ({ body }) => chatReply(body.model, '{"message":"Sure, I am ready to play!"}') }
};

// ai.google.dev/api/generate-content and /gemini-api/docs/troubleshooting
const gemini = ({ method, path, headers, body }) => {
  const [, model, action] = /\/models\/([^:/?]+)(?::(\w+))?$/.exec(path) || [];
  const key = headers['x-goog-api-key'];
  if (!key) return refuse(403, { error: { code: 403, message: 'Method doesn\'t allow unregistered callers.', status: 'PERMISSION_DENIED' } });
  if (key === 'bad-gemini-key') return refuse(400, { error: { code: 400, message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } });
  if (!/^(gemini-3\.8-flash|gemma-4-31b-it)$/.test(model)) return refuse(404, { error: { code: 404, message: `models/${model} is not found for API version v1beta`, status: 'NOT_FOUND' } });
  if (method === 'GET' && !action) return { status: 200, body: { name: `models/${model}` } };
  if (/^gemma/.test(model) && body.generationConfig?.responseMimeType) return refuse(400, { error: { code: 400, message: `JSON mode is not enabled for models/${model}`, status: 'INVALID_ARGUMENT' } });
  return { status: 200, body: { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: REPLY }] } }] } };
};

const answer = (profile, request) => {
  if (profile === 'gemini') return gemini(request);
  const rules = PROFILES[profile];
  if (rules && request.method === 'GET' && request.path.endsWith('/v1/models')) return { status: 200, body: { data: rules.models.map(model => (typeof model === 'string' ? { id: model } : model)) } };
  if (rules && request.method === 'POST' && request.path.endsWith('/v1/chat/completions')) return rules.chat(request);
  return refuse(404, '404 page not found');
};

/**
 * Start the server. `requests` records every call that got past CORS:
 * `{ profile, method, url, headers, body, status }`.
 * `profileOf(req)` names the profile for a host that is not in the path.
 */
export const startMockProviders = async ({ port = 0, profileOf = null, create = createServer } = {}) => {
  const requests = [];
  const server = create(async (req, res) => {
    const url = new URL(req.url, 'http://mock');
    const profile = profileOf?.(req) || url.pathname.split('/')[1];
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', (PROFILES[profile]?.allowHeaders || String(req.headers['access-control-request-headers'] || '*').split(',')).join(','));
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    let raw = '';
    for await (const part of req) raw += part;
    const body = raw ? JSON.parse(raw) : null;
    const { status, body: reply } = answer(profile, { method: req.method, path: url.pathname, headers: req.headers, body });
    requests.push({ profile, method: req.method, url: req.url, headers: req.headers, body, status });
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(typeof reply === 'string' ? reply : JSON.stringify(reply));
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return {
    requests,
    port: server.address().port,
    base: (profile) => `http://127.0.0.1:${server.address().port}/${profile}/v1`,
    close: () => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); })
  };
};
