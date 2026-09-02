// Single source of truth for AI provider configuration.
// Stored as one JSON blob under 'ai_config'; legacy scattered keys
// (gemini_api_key, ai_provider, ai_base_url, ai_model, ai_api_key) are
// migrated on first read and then removed.

const CONFIG_KEY = 'ai_config';
const LEGACY_KEYS = ['gemini_api_key', 'ai_provider', 'ai_base_url', 'ai_model', 'ai_api_key'];

export const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
// NOTE: the OpenRouter ids are verified against its live model list. This
// one is Google's own API namespace and could not be verified without a
// Google key — the endpoint rejects the key before it validates the model.
// 0.6.0 (user call, 2026-08-21): default the direct-Gemini path to
// 3.7-flash too — half 3.6's price, same context; the OpenRouter path had
// already moved in 0.4.2 and the two defaults had silently drifted.
// gemini.js now imports THIS constant instead of carrying its own copy.
export const DEFAULT_GEMINI_MODEL = 'gemini-3.7-flash';
// 0.4.2: 3.7-flash is half 3.6's price (0.375/1.875 per M vs 0.75/3.75),
// same 1M context, and is what this project now tests against. Verified on
// the live OpenRouter model list.
// 0.8.5 (user call, 2026-09-02): the OpenRouter default moves to 3.8-flash
// (0.75/3.75 per M — 3.6's price again, twice 3.7's — same 1M context;
// verified on the live OpenRouter model list the day it was set). The
// direct-Gemini default above stays on 3.7 until asked; a saved `ai_model`
// is never overridden by a default change.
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
export const getAiConfig = () => {
  const saved = getSavedAiConfig();
  if (sessionProvider === 'practice') {
    // The real key is kept on the object; only the ROUTING changes. Nothing
    // reads apiKey in the practice branches, but dropping it here would make
    // a later `setAiConfig(getAiConfig())` destroy it.
    return { ...(saved || {}), provider: 'practice' };
  }
  return saved;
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
