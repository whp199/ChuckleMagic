// src/services/aiConnection.js: setup's questions to a provider. Which models
// do you have, and will you take the kind of request the game sends?

import { AI_FAILURE, classifyAiFailure, describeAiFailure } from './aiHealth';
import { readModels } from './aiModelList';
import { callLlmForJson } from './gemini';
import { chatBaseUrl, chatHeaders, forgetForm, geminiHeaders, geminiModelUrl } from './llmRequest';

const loadModels = async (config, signal) => {
  const response = await fetch(`${chatBaseUrl(config)}/models`, { headers: chatHeaders(config), signal });
  // Provider error bodies may echo credentials. Keep setup errors safe to show.
  if (!response.ok) throw new Error(`Connection returned HTTP ${response.status}. Check the endpoint, key and model ID.`);
  return readModels(await response.json());
};

/** OpenAI-compatible discovery used by OpenRouter, Ollama and LM Studio. */
export const discoverAiModels = async (config, signal) => (await loadModels(config, signal)).map(({ id }) => id);

/**
 * What the provider lists, for `modelNotice`: `[{ id, expires }]`, or null when
 * it did not say. Quiet, because it only decides whether setup adds a line.
 * Google is asked for the one model, whose 404 is the plainest answer.
 */
export const listedModels = async (config, signal) => {
  try {
    if (config.provider !== 'gemini') return await loadModels(config, signal);
    const response = await fetch(geminiModelUrl(config.model), { headers: geminiHeaders(config.apiKey), signal });
    if (response.status === 404) return [];
    return response.ok ? [{ id: config.model, expires: null }] : null;
  } catch { return null; }
};

// The shape of an actor's reply, small enough for any model to copy.
const TEST_PROMPT = 'This is a connection test, not a game. Reply with exactly this JSON object and nothing else: '
  + '{"thoughtProcess":"Connection test.","dialogue":"Ready.","actions":[{"type":"PASS_PHASE"}]}';

// The notice at the table sends the player to this test, so here it says less.
const testFailure = (error, config) => {
  const kind = classifyAiFailure(error);
  const { title, detail } = kind === AI_FAILURE.REJECTED
    ? { title: 'The AI provider refused the request', detail: `Your games would be refused too. Check the model${config.provider === 'custom' ? ' and the base URL' : ''}, or choose another model.` }
    : kind === AI_FAILURE.UNKNOWN
      ? { title: 'The connection test failed', detail: 'Test again, or choose another model.' }
      : describeAiFailure(kind, config);
  return `${title}${error?.status ? ` (HTTP ${error.status})` : ''}. ${detail}`;
};

/**
 * One small request through the game's own door.
 *
 * 0.101: setup had two tests of its own, and neither sent the settings a game
 * sends, so an endpoint that refuses them said "Connected" and then passed
 * every turn. This one is an actor's call with a short prompt: the same
 * settings, the same adapting, the same reading of the reply. What it learns
 * about the endpoint is what the first turn starts from.
 */
export const testAiConnection = async (config, signal) => {
  forgetForm(config);
  let reply;
  try {
    reply = await callLlmForJson(null, TEST_PROMPT, { config, signal, purpose: 'connection-test', temperature: 0.7 });
  } catch (error) {
    if (error?.stale) throw error;
    throw new Error(testFailure(error, config), { cause: error });
  }
  if (![reply?.actions].flat().some(action => action?.type === 'PASS_PHASE')) {
    throw new Error('The model answered, but not in the form the game needs. Choose a stronger model.');
  }
  return 'Connected. The model answered in the form the game needs.';
};
