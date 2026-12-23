// Single source of truth for AI provider configuration.
// Stored as one JSON blob under 'ai_config'; legacy scattered keys
// (gemini_api_key, ai_provider, ai_base_url, ai_model, ai_api_key) are
// migrated on first read and then removed.

const CONFIG_KEY = 'ai_config';
const SEAT_CONFIG_KEY = 'ai_seat_configs_v1';
const SEAT_IDS = ['player', 'ai', 'ai2', 'ai3'];
const LEGACY_KEYS = ['gemini_api_key', 'ai_provider', 'ai_base_url', 'ai_model', 'ai_api_key'];

export const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
// 0.101 (2026-12-22): 3.7-flash moved to 3.8-flash. Google's deprecations page
// says 3.7-flash has left AI Studio and that requests for it are answered by
// 3.8-flash, so the old name bought nothing. 3.8-flash has a free tier and no
// shutdown date. A saved model is never overridden by a default change; setup
// says when a saved one is gone (aiModelList.js).
export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
// 0.4.2: 3.7-flash is half 3.6's price (0.375/1.875 per M vs 0.75/3.75),
// same 1M context, and is what this project now tests against. Verified on
// the live OpenRouter model list.
// 0.8.5 (user call, 2026-09-02): the OpenRouter default moves to 3.8-flash
// (0.75/3.75 per M — 3.6's price again, twice 3.7's — same 1M context;
// verified on the live OpenRouter model list the day it was set, and again
// for 0.101, with no end date). A saved `ai_model` is never overridden by a
// default change.
export const DEFAULT_OPENROUTER_MODEL = 'google/gemini-3.8-flash';

/**
 * config shape: {
 *   provider: 'gemini' | 'openrouter' | 'custom' | 'practice',
 *   apiKey: string,          // '' for practice / keyless local backends
 *   baseUrl: string,         // openai-compatible providers only
 *   model: string,
 *   validatedAt: ISO string | null
 * }
 */

const migrateLegacyConfig = () => {
  const legacyProvider = localStorage.getItem('ai_provider');
  const geminiKey = localStorage.getItem('gemini_api_key');

  let config = null;
  if (legacyProvider === 'openai-compatible') {
    const baseUrl = localStorage.getItem('ai_base_url') || OPENROUTER_BASE_URL;
    config = {
      provider: baseUrl.includes('openrouter.ai') ? 'openrouter' : 'custom',
      apiKey: localStorage.getItem('ai_api_key') || '',
      baseUrl,
      model: localStorage.getItem('ai_model') || DEFAULT_OPENROUTER_MODEL,
      validatedAt: null
    };
  } else if (geminiKey && geminiKey !== 'sandbox_mock') {
    config = {
      provider: 'gemini',
      apiKey: geminiKey,
      baseUrl: '',
      model: DEFAULT_GEMINI_MODEL,
      validatedAt: null
    };
  }

  if (config) {
    try { localStorage.setItem(CONFIG_KEY, JSON.stringify(config)); } catch { /* full */ }
  }
  LEGACY_KEYS.forEach(k => localStorage.removeItem(k));
  return config;
};

/** The config as SAVED. Never carries a session override. */
export const getSavedAiConfig = () => {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.provider) return parsed;
    }
  } catch { /* corrupt: fall through to migration */ }
  return migrateLegacyConfig();
};

// 0.7.16 — the built-in opponent, accepted for THIS SESSION ONLY.
//
// When the configured backend is unreachable the player is offered the
// practice opponent so the match can continue. That choice must NEVER be
// written through `setAiConfig`: it would persist, the next launch would
// silently run Practice Mode, and the home screen would report it as a
// deliberate choice — the same "the app did something and did not say so"
// defect this milestone exists to remove, relocated by one screen.
//
// In memory, cleared when the match ends.
let sessionProvider = null;

// NOT `useSessionPracticeMode`: a `use` prefix makes eslint's
// react-hooks/rules-of-hooks treat every caller as a component or hook, and it
// is neither. Caught by lint on the first draft.
export const enableSessionPracticeMode = () => { sessionProvider = 'practice'; };
export const clearSessionProvider = () => { sessionProvider = null; };
export const isSessionPracticeMode = () => sessionProvider === 'practice';

/**
 * The config GAMEPLAY should use, session override included.
 *
 * Read per call by every backend entry point, which is what lets the fallback
 * take effect on the very next decision with no reload.
 *
 * The SETUP WIZARD must not use this — see `getSavedAiConfig`. Its hydration
 * effect returns early on `provider === 'practice'`, so an override would give
 * it a blank form, and its own comment records that saving from a blank form
 * overwrites the real API key with ''. That is a data-loss path, and reading
 * the saved config closes it structurally rather than by remembering to clear.
 */
export const getAiConfig = (seat = null) => {
  const saved = resolveSeatAiConfig(getSavedAiConfig(), getSeatAiOverrides()[seat]);
  if (sessionProvider === 'practice') {
    // The real key is kept on the object; only the ROUTING changes. Nothing
    // reads apiKey in the practice branches, but dropping it here would make
    // a later `setAiConfig(getAiConfig())` destroy it.
    return { ...(saved || {}), provider: 'practice' };
  }
  return saved;
};

/**
 * 0.101 — no AI is connected for the table itself: `queryAiEnactor` refuses in
 * this mode, so a card the engine cannot read has nobody to work it out. A
 * seat may still have its own model; only the table's default is asked here.
 */
export const isPracticeTable = () => {
  try { return getAiConfig()?.provider === 'practice'; } catch { return false; }
};

export const setAiConfig = (config) => {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  LEGACY_KEYS.forEach(k => localStorage.removeItem(k));
  return config;
};

export const clearAiConfig = () => {
  localStorage.removeItem(CONFIG_KEY);
  LEGACY_KEYS.forEach(k => localStorage.removeItem(k));
};

// Connection credentials stay in local settings, never in game state, prompts,
// deck exports or captures. A model-only override deliberately inherits future
// key/endpoint changes from AI setup. An independent connection inherits nothing.
export const getSeatAiOverrides = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(SEAT_CONFIG_KEY) || '{}');
    return Object.fromEntries(SEAT_IDS.flatMap(seat => {
      try { const value = normalizeSeatAiOverride(saved?.[seat]); return value ? [[seat, value]] : []; }
      catch { return []; }
    }));
  } catch { return {}; }
};

/** A typed server address as it is stored. Throws, in words for the player, when a key could leak through it or it cannot work. */
export const checkedBaseUrl = (value) => {
  const address = String(value ?? '').trim().replace(/\/+$/, '');
  let url;
  try { url = new URL(address); } catch { throw new Error('Enter a valid base URL, including http:// or https://.'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('Use an HTTP or HTTPS base URL. Put credentials in the API key field.');
  }
  return address;
};

/** The server an address points at, or null while it is not one. A key is for one server. */
export const serverOf = (address) => {
  try { const url = new URL(String(address ?? '').trim()); return url.host ? url.origin : null; } catch { return null; }
};

export const normalizeSeatAiOverride = (override) => {
  if (!override || override.mode === 'default') return null;
  if (override.mode === 'practice') return { mode: 'practice' };
  if (override.mode === 'model') {
    const model = String(override.model || '').trim();
    if (!model) throw new Error('Enter a model ID.');
    return { mode: 'model', model };
  }
  if (override.mode !== 'connection') throw new Error('Choose an AI connection.');
  const { provider, apiKey = '', baseUrl = '', model = '' } = override.config || {};
  if (!['gemini', 'openrouter', 'custom'].includes(provider)) throw new Error('Choose an AI provider.');
  const config = { provider, apiKey: String(apiKey).trim(), model: String(model).trim(), baseUrl: '' };
  if (!config.model) throw new Error('Enter a model ID.');
  if (provider !== 'custom' && !config.apiKey) throw new Error('Enter an API key.');
  if (provider !== 'gemini') {
    config.baseUrl = provider === 'openrouter' ? OPENROUTER_BASE_URL : checkedBaseUrl(baseUrl);
  }
  return { mode: 'connection', config };
};

export const saveSeatAiOverrides = (overrides) => {
  const normalized = Object.fromEntries(SEAT_IDS.flatMap(seat => {
    const value = normalizeSeatAiOverride(overrides[seat]);
    return value ? [[seat, value]] : [];
  }));
  localStorage.setItem(SEAT_CONFIG_KEY, JSON.stringify(normalized));
  return normalized;
};

export const resolveSeatAiConfig = (defaults, override) => {
  if (override?.mode === 'practice') return { provider: 'practice', apiKey: '', baseUrl: '', model: '' };
  if (override?.mode === 'connection') return { ...override.config };
  if (override?.mode === 'model' && defaults) return { ...defaults, model: override.model };
  return defaults;
};

export const aiModelLabel = (config) => {
  if (!config) return 'Not configured';
  if (config.provider === 'practice') return 'Practice AI';
  return config.model || (config.provider === 'gemini' ? DEFAULT_GEMINI_MODEL : DEFAULT_OPENROUTER_MODEL);
};

/** Human-readable provider label for the header status chip. */
export const describeProvider = (config) => {
  if (!config) return 'Not configured';
  switch (config.provider) {
    case 'gemini': return 'Google Gemini';
    case 'openrouter': return `OpenRouter (${config.model || 'default'})`;
    case 'custom': return `Custom (${config.model || 'local model'})`;
    case 'practice': return 'Practice Mode (built-in AI)';
    default: return config.provider;
  }
};
