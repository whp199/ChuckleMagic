// AI setup and real seat turns, in a real browser, against a local server that
// refuses what each provider documents as refused (lib/mock-ai-providers.mjs).
// No key, no paid call. The browser matters: CORS is only enforced there.
//
// The providers' own hosts are answered here too, so start Chrome with:
//   --ignore-certificate-errors --host-resolver-rules="MAP api.anthropic.com 127.0.0.1:19443,
//     MAP api.openai.com 127.0.0.1:19443, MAP openrouter.ai 127.0.0.1:19443,
//     MAP generativelanguage.googleapis.com 127.0.0.1:19443"
// Environment: APP_URL, CDP_PORT, OUT (a directory for the screenshots).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer as createTlsServer } from 'node:https';
import { connect, openApp, sleep, REPO_ROOT } from './lib/cdp.mjs';
import { startMockProviders } from './lib/mock-ai-providers.mjs';

const out = process.env.OUT || `${REPO_ROOT}/tmp/ai-providers`;
await mkdir(out, { recursive: true });
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=mock.test', '-keyout', `${out}/key.pem`, '-out', `${out}/cert.pem`], { stdio: 'ignore' });
const tls = { key: await readFile(`${out}/key.pem`), cert: await readFile(`${out}/cert.pem`) };
const HOSTS = { 'api.anthropic.com': 'anthropic', 'api.openai.com': 'openai-reasoning', 'openrouter.ai': 'openrouter', 'generativelanguage.googleapis.com': 'gemini' };
const local = await startMockProviders({ port: 19090 });
const hosted = await startMockProviders({ port: 19443, create: handler => createTlsServer(tls, handler), profileOf: req => HOSTS[String(req.headers.host).split(':')[0]] });
const seen = () => [...local.requests, ...hosted.requests];
const clear = () => { local.requests.length = 0; hosted.requests.length = 0; };

const KEY = 'test-key-for-the-mock-only';
const custom = (baseUrl, model, apiKey = KEY) => ({ provider: 'custom', baseUrl, model, apiKey, validatedAt: null });
const CONFIGS = {
  anthropic: custom('https://api.anthropic.com/v1', 'claude-sonnet-5-6'),
  openai: custom('https://api.openai.com/v1', 'gpt-6.1-terra'),
  strict: custom(local.base('strict'), 'strict-model'),
  ollama: custom(local.base('ollama'), 'llama3.2', ''),
  lmstudio: custom(local.base('lmstudio'), 'qwen-local', ''),
  gemini: { provider: 'gemini', baseUrl: '', model: 'gemini-3.8-flash', apiKey: KEY, validatedAt: null },
  openrouter: { provider: 'openrouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'google/gemini-3.8-flash', apiKey: KEY, validatedAt: null },
  refuses: custom(local.base('refuses'), 'any-model')
};
const cards = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json', import.meta.url), 'utf8')).cards;
const base = { ai_seat_configs_v1: '{}', pod_size: '2', last_opponent_id: 'jace', table_speed: 'instant', taunts_enabled: 'false', debug_capture: 'true', sandbox_mode: 'false', player_seat_ai: '0' };
for (const card of cards) base['scryfall_card_v3_' + card.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...card, imageUrl: null });

const cdp = await connect();
const shot = async name => { const r = await cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${out}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const press = text => cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(text)}));if(!b)throw Error('Missing button: '+${JSON.stringify(text)});b.click();`);
const pageText = () => cdp.evaluate('return document.body.innerText;');
const openSetup = async config => {
  await openApp(cdp, { ...base, ai_config: JSON.stringify(config) });
  await cdp.evaluate('const b=[...document.querySelectorAll("button")].find(b=>/AI setup/i.test(b.textContent+b.title+(b.getAttribute("aria-label")||"")));if(!b)throw Error("no AI setup button");b.click();');
  await cdp.until('return document.body.innerText.includes("Test Connection");', 5000, 'the setup wizard', { every: 100 });
};
const runTest = async () => {
  await press('Test Connection');
  await cdp.until('return /Connected\\.|\\(HTTP \\d+\\)|not in the form|Can\'t reach/.test(document.body.innerText);', 15000, 'a test result', { every: 100 });
  return (await pageText()).split('\n').find(line => /Connected\.|\(HTTP \d+\)|not in the form|Can't reach/.test(line));
};
const results = {};
try {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1000, deviceScaleFactor: 1, mobile: false });

  // The old headers, sent by this browser to Ollama's CORS list.
  await openApp(cdp, { ...base, ai_config: JSON.stringify(CONFIGS.ollama) });
  const oldHeaders = await cdp.evaluate(`return await fetch(${JSON.stringify(local.base('ollama') + '/chat/completions')}, { method: 'POST', headers: { 'Content-Type': 'application/json', 'HTTP-Referer': 'https://chucklemagic.com', 'X-Title': 'ChuckleMagic' }, body: '{"model":"llama3.2","messages":[]}' }).then(r => 'HTTP ' + r.status, e => e.message);`);
  assert.equal(oldHeaders, 'Failed to fetch');
  results.oldHeadersAtOllama = oldHeaders;

  for (const [name, config] of Object.entries(CONFIGS)) {
    await openSetup(config);
    clear();
    const said = await runTest();
    const statuses = seen().filter(r => r.method === 'POST').map(r => r.status);
    await shot(`setup-${name}`);
    // The seat's turn, in the same page, so what the test learnt still holds.
    // It has a spell it can cast: a turn with nothing to do asks no model.
    clear();
    const spec = { name: 'provider-check', turn: 2, phase: 'main1', activePlayer: 'ai', priority: 'ai', seats: [{ id: 'player', kind: 'human' }, { id: 'ai', kind: 'ai', personaId: 'jace' }], player: { library: Array(40).fill('Forest'), battlefield: [], hand: [] }, ai: { library: Array(40).fill('Forest'), battlefield: Array(4).fill('Forest'), hand: ['Neverwinter Hydra'] } };
    await cdp.evaluate('localStorage.setItem("ai_config", JSON.stringify(' + JSON.stringify(config) + '));');
    const booted = await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(spec)});`);
    assert.equal(booted.ok, true, JSON.stringify(booted));
    // React's StrictMode mounts a dev match twice and the first unmount ends
    // its AI requests, so the board is loaded once more into the live table.
    await cdp.until('return !!window.__chuckle?.do?.load;', 10000, 'the live table', { every: 100 });
    clear();
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(spec)});`);
    const deadline = Date.now() + 20000;
    const turns = () => seen().filter(r => r.method === 'POST');
    while (!turns().length && Date.now() < deadline) await sleep(100);
    await sleep(1500);
    const text = await pageText();
    results[name] = { setup: said, setupRequests: statuses, turnRequests: turns().map(r => r.status), settings: Object.keys(turns()[0]?.body || {}).filter(k => !['messages', 'model'].includes(k)), offline: /AI OFFLINE/.test(text), notice: text.split('\n').find(line => /AI OFFLINE.*\./.test(line)) };
    await shot(`table-${name}`);
    assert(turns().every(r => !r.url.includes('key=')), 'a key in a URL');
    if (name === 'refuses') {
      assert.match(said, /refused the request \(HTTP 400\)/);
      assert.match(text, /The AI provider refused the request/);
      assert.doesNotMatch(text, /failed on its side/);
      assert(!text.includes(KEY));
    } else {
      assert.match(said, /^Connected\./, name);
      assert(turns().length > 0 && turns().every(r => r.status === 200), `${name}: ${JSON.stringify(results[name])}`);
      assert.equal(results[name].offline, false, name);
    }
  }

  // A saved model that has gone is named, kept and not replaced.
  await openSetup({ ...CONFIGS.openrouter, model: 'openai/gpt-5.2-mini', validatedAt: '2026-10-01' });
  await cdp.until('return /no longer has openai\\/gpt-5\\.2-mini/.test(document.body.innerText);', 5000, 'the notice', { every: 100 });
  assert.equal(await cdp.evaluate('return [...document.querySelectorAll("button")].find(b=>/Save & Enter/.test(b.textContent)).disabled;'), true);
  await shot('setup-model-gone');
  await press('Show all models');
  assert.equal(await cdp.evaluate('return [...document.querySelectorAll("select")].find(e=>/gpt/.test(e.textContent)).selectedOptions[0].textContent;'), 'openai/gpt-5.2-mini (no longer available)');
  await shot('setup-model-gone-all');
  assert.equal(await cdp.evaluate('return JSON.parse(localStorage.getItem("ai_config")).model;'), 'openai/gpt-5.2-mini');
  await openSetup({ ...CONFIGS.openrouter, model: 'old/leaving', validatedAt: '2026-10-01' });
  await cdp.until('return /2027-01-28/.test(document.body.innerText);', 5000, 'the end date', { every: 100 });
  await openSetup({ ...CONFIGS.gemini, model: 'gemini-3.7-flash', validatedAt: '2026-10-01' });
  await cdp.until('return /Google has replaced gemini-3\\.7-flash/.test(document.body.innerText);', 5000, 'the 3.7 note', { every: 100 });
  await shot('setup-gemini-37');
  await openSetup({ ...CONFIGS.ollama, model: 'missing', validatedAt: '2026-10-01' });
  await cdp.until('return /does not list a model named missing/.test(document.body.innerText);', 5000, 'the local note', { every: 100 });
  await shot('setup-ollama-missing');
  results.ok = true;
} finally {
  await writeFile(`${out}/result.json`, JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 1));
  cdp.close();
  await Promise.all([local.close(), hosted.close()]);
}
