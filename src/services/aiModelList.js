// src/services/aiModelList.js: which models setup offers, and what it says
// about one the provider no longer has.
//
// 0.101: the old shortlist claimed "every id here resolves" and two of its
// seven did not. Ids go away, so two things hold now. An entry the provider's
// own list does not carry is not offered, and a SAVED model that has gone is
// named in setup instead of failing at the table. The saved choice is never
// changed for the player.
//
// Checked 2026-12-22 against https://openrouter.ai/api/v1/models and
// https://ai.google.dev/gemini-api/docs/models. Pure: no network here.

export const OPENROUTER_SHORTLIST = Object.freeze([
  { id: 'google/gemini-3.8-flash', note: 'Fast, capable, the default' },
  { id: 'moonshotai/kimi-k3', note: 'Strong reasoning' },
  { id: 'deepseek/deepseek-v4-flash', note: 'Fast and inexpensive' },
  { id: 'anthropic/claude-sonnet-5.6', note: 'Excellent strategist' },
  { id: 'openai/gpt-6.1-terra', note: 'Solid all-rounder' },
  // OpenRouter's own router and not one model: single free models come and go.
  { id: 'openrouter/free', note: 'Free, a random free model, daily limit' }
]);

export const GEMINI_SHORTLIST = Object.freeze([
  { id: 'gemini-3.8-flash', note: 'Fast, capable, the default' },
  { id: 'gemini-3.5-flash-lite', note: 'Faster and cheaper, plays more simply' }
]);

/** A /models reply as `[{ id, expires }]`, sorted. `expires` is OpenRouter's end date, or null. */
export const readModels = (data) => {
  const byId = new Map();
  for (const entry of Array.isArray(data?.data) ? data.data : []) {
    const id = typeof entry?.id === 'string' ? entry.id.trim() : '';
    if (id && !byId.has(id)) byId.set(id, { id, expires: typeof entry.expiration_date === 'string' ? entry.expiration_date.slice(0, 10) : null });
  }
  return [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
};

// These have entries of their own. Any other suffix is a
// routing choice (`:nitro`, `:floor`) that OpenRouter does not list.
const LISTED_SUFFIX = /:(free|batch|tee)$/;

/** The provider's entry for a model id, or undefined. */
export const findModel = (models, id) => {
  const listed = (name) => models.find(model => model.id === name);
  return listed(id)
    || listed(`${id}:latest`)   // Ollama lists "llama3.2" as "llama3.2:latest"
    || (id.includes('/') && !LISTED_SUFFIX.test(id) ? listed(id.replace(/:[^:/]+$/, '')) : undefined);
};

/** The shortlist without what the provider no longer has. Unknown list: all of it. */
export const offered = (shortlist, models) => (models?.length ? shortlist.filter(({ id }) => findModel(models, id)) : shortlist);

/**
 * What setup should say about the model it holds: `{ gone, text }`, or null.
 * `models` is what the provider lists, or null when it did not say. Not
 * knowing is never reported as gone.
 */
export const modelNotice = ({ provider, model, models }) => {
  const id = String(model || '').trim();
  if (!id) return null;
  if (provider === 'gemini' && id === 'gemini-3.7-flash') {
    return { gone: false, text: 'Google has replaced gemini-3.7-flash and answers requests for it with gemini-3.8-flash. Choose gemini-3.8-flash to use the current name.' };
  }
  // An OpenRouter preset ("@preset/…") is the player's own and is not listed.
  if (!models || (provider === 'openrouter' && (!models.length || id.startsWith('@')))) return null;
  const found = findModel(models, id);
  if (found?.expires) return { gone: false, text: `OpenRouter stops offering ${id} on ${found.expires}. Choose another model before then.` };
  if (found) return null;
  if (provider === 'custom') return { gone: true, text: `Your server does not list a model named ${id}. Check the name, and that the model is downloaded.` };
  return { gone: true, text: `${provider === 'gemini' ? 'Google' : 'OpenRouter'} no longer has ${id}. Choose another model.` };
};
