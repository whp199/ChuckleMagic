import { OPENROUTER_BASE_URL } from './aiConfig';

const headersFor = config => ({
  'Content-Type': 'application/json',
  ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
  'HTTP-Referer': 'https://chucklemagic.com',
  'X-Title': 'ChuckleMagic'
});
const baseFor = config => (config.baseUrl || OPENROUTER_BASE_URL).replace(/\/+$/, '');
const checkedJson = async response => {
  // Provider error bodies may echo credentials. Keep setup errors safe to show.
  if (!response.ok) throw new Error(`Connection returned HTTP ${response.status}. Check the endpoint, key and model ID.`);
  return response.json();
};

/** OpenAI-compatible discovery used by OpenRouter, Ollama and LM Studio. */
export const discoverAiModels = async (config, signal) => {
  const data = await checkedJson(await fetch(`${baseFor(config)}/models`, { headers: headersFor(config), signal }));
  return [...new Set((data.data || []).map(m => m.id).filter(id => typeof id === 'string' && id.trim()))].sort();
};

/** An explicit test sends one small JSON request through the chosen connection. */
export const testAiConnection = async (config, signal) => {
  const prompt = 'Reply with this JSON object: {"ready":true}';
  let content;
  if (config.provider === 'gemini') {
    const data = await checkedJson(await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent`, {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.apiKey },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json' } })
    }));
    content = data.candidates?.[0]?.content?.parts?.[0]?.text;
  } else {
    const body = { model: config.model, messages: [{ role: 'user', content: prompt }] };
    const send = json => fetch(`${baseFor(config)}/chat/completions`, {
      method: 'POST', headers: headersFor(config), signal,
      body: JSON.stringify({ ...body, ...(json ? { response_format: { type: 'json_object' } } : {}) })
    });
    let response = await send(true);
    if (response.status === 400) response = await send(false);
    const data = await checkedJson(response);
    content = data.choices?.[0]?.message?.content;
  }
  if (!content?.trim()) throw new Error('The model returned no answer. Check that it can produce JSON responses.');
  return 'Connected. The model returned an answer.';
};
