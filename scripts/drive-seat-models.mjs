// Real settings and gameplay requests against two isolated, deterministic HTTP
// backends. No paid API calls or installed model weights needed for this check.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { connect, openApp, sleep, REPO_ROOT, APP_URL } from './lib/cdp.mjs';

const requests = [];
const servers = [];
for (const port of [19080, 19081]) {
  const server = createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', '*');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/v1/models') { res.end(JSON.stringify({ data: ['gemma-local', 'qwen-local', 'fourth-model'].map(id => ({ id })) })); return; }
    let raw = ''; for await (const part of req) raw += part;
    const body = JSON.parse(raw);
    requests.push({ port, model: body.model, key: req.headers.authorization || null, prompt: body.messages?.map(m => m.content).join('\n') || '' });
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ ready: true, actions: [{ type: 'PASS_PHASE' }], dialogue: '', reply: `Hello from ${body.model}` }) } }] }));
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  servers.push(server);
}
const cards = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json', import.meta.url), 'utf8')).cards;
const defaults = { provider: 'custom', baseUrl: 'http://127.0.0.1:19080/v1', apiKey: 'test-default-key', model: 'gemma-local', validatedAt: '2026-09-12' };
const storage = { ai_config: JSON.stringify(defaults), ai_seat_configs_v1: '{}', pod_size: '4', pod_order: 'player,ai,ai2,ai3', player_seat_ai: '1', player_seat_persona: 'chandra', last_opponent_id: 'jace', last_seat3_persona: 'liliana', last_seat4_persona: 'nissa', table_speed: 'instant', taunts_enabled: 'false', debug_capture: 'true', sandbox_mode: 'false', chucklemagic_preferences_v1: JSON.stringify({ theme: 'high-contrast' }) };
for (const card of cards) storage['scryfall_card_v3_' + card.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...card, imageUrl: null });
const cdp = await connect();
const out = REPO_ROOT + '/tmp/seat-models'; await mkdir(out, { recursive: true });
const button = async text => cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>b.textContent.trim()===${JSON.stringify(text)});if(!b)throw Error('Missing button: '+${JSON.stringify(text)});b.click();`);
const field = async (label, value) => cdp.evaluate(`const l=[...document.querySelectorAll('dialog label')].find(l=>l.textContent.trim().startsWith(${JSON.stringify(label)}));const e=l?.querySelector('input,select');if(!e)throw Error('Missing field: '+${JSON.stringify(label)});Object.getOwnPropertyDescriptor(e.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event(e.tagName==='SELECT'?'change':'input',{bubbles:true}));`);
const openSeat = async seat => { await cdp.evaluate(`document.querySelector('[data-cm-model-seat="${seat}"]').click();`); await cdp.until('return !!document.querySelector("dialog[open]");', 5000, 'model dialog'); };
const screenshot = async name => { const r = await cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${out}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const readChoices = () => cdp.evaluate('return JSON.parse(localStorage.getItem("ai_seat_configs_v1"));');
try {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1050, deviceScaleFactor: 1, mobile: false });
  await openApp(cdp, storage);
  assert.equal(await cdp.evaluate('return document.querySelectorAll("[data-cm-model-seat]").length;'), 4);
  await openSeat('ai2'); await field('Connection', 'connection'); await field('Base URL', 'http://127.0.0.1:19081/v1'); await field('API key', '');
  await button('Load available models'); await cdp.until('return document.querySelectorAll("datalist option").length===3;', 5000, 'discovered model IDs');
  await field('Model ID', 'qwen-local'); await button('Test connection');
  await cdp.until('return document.querySelector("dialog [role=status]")?.textContent.includes("Connected");', 5000, 'connection test');
  await screenshot('separate-local-connection'); await button('Save seat model');
  assert.equal((await readChoices()).ai2.config.apiKey, '');
  assert.equal(requests.at(-1).model, 'qwen-local'); assert.equal(requests.at(-1).key, null);
  await openSeat('player'); await field('Connection', 'model'); await field('Model ID', 'player-model'); await button('Save seat model');
  await openSeat('ai3'); await field('Connection', 'practice'); await button('Save seat model');
  assert.equal(await cdp.evaluate('return document.querySelector("[data-cm-model-seat=ai3]").textContent.includes("Practice AI");'), true);
  await openSeat('ai3'); await field('Connection', 'model'); await field('Model ID', 'fourth-model'); await button('Save seat model');
  const saved = await readChoices();
  await openSeat('ai2'); await field('Model ID', 'unsaved'); await button('Cancel'); assert.deepEqual(await readChoices(), saved);
  await openSeat('ai2'); await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await cdp.until('return !document.querySelector("dialog[open]");', 5000, 'Escape close');
  assert.deepEqual(await readChoices(), saved);
  await cdp.navigate(APP_URL); await cdp.until('return !!document.querySelector("[data-cm-model-seat=ai2]");', 10000, 'reloaded choices');
  assert.deepEqual(await readChoices(), saved);
  assert.equal(await cdp.evaluate('return document.querySelector("[data-cm-model-seat=ai2]").textContent.includes("qwen-local");'), true);
  await screenshot('four-seat-model-lineup');

  // Reordering chairs keeps the selected model attached to each opponent.
  await cdp.evaluate('document.querySelector("[data-cm-seat-handle=ai3]").dispatchEvent(new DragEvent("dragstart",{bubbles:true,dataTransfer:new DataTransfer()}));');
  await sleep(100);
  await cdp.evaluate('document.querySelector("[data-cm-seat-card=ai2]").dispatchEvent(new DragEvent("drop",{bubbles:true,dataTransfer:new DataTransfer()}));');
  await cdp.until('return document.querySelector("[data-cm-seat-card=ai3]")?.dataset.cmSeatIndex==="2";',5000,'reordered chair');
  assert.deepEqual(await readChoices(), saved);
  // Dropping a middle chair compacts IDs; its successor keeps its model.
  await cdp.evaluate('document.querySelector("[data-cm-seat-remove=ai2]").click();');
  assert.deepEqual((await readChoices()).ai2, saved.ai3);
  assert.equal(await cdp.evaluate('return document.querySelector("[data-cm-model-seat=ai2]").textContent.includes("fourth-model");'), true);
  await openApp(cdp, { ...storage, ai_seat_configs_v1: JSON.stringify(saved), pod_size: '2' });
  assert.equal(await cdp.evaluate('return document.querySelectorAll("[data-cm-model-seat]").length;'), 2);
  await openSeat('ai'); await field('Connection', 'model'); await field('Model ID', 'duel-qwen'); await button('Save seat model');
  await openSeat('ai'); await field('Connection', 'default'); await button('Save seat model');
  assert.equal((await readChoices()).ai, undefined);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await openSeat('ai'); await field('Connection', 'connection');
  assert.equal(await cdp.evaluate('const d=document.querySelector("dialog");return d.getBoundingClientRect().right<=innerWidth && d.scrollWidth<=d.clientWidth+1;'), true);
  await screenshot('narrow-model-settings'); await button('Cancel');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1050, deviceScaleFactor: 1, mobile: false });

  // Actual Tabletop automation makes decisions for all four seats. Route
  // assertions below inspect received HTTP requests, not service mocks.
  await openApp(cdp, { ...storage, ai_seat_configs_v1: JSON.stringify(saved) });
  requests.length = 0;
  const spec = { name: 'model-matchup-check', turn: 1, phase: 'main1', activePlayer: 'player', priority: 'player', seats: ['player', 'ai', 'ai2', 'ai3'].map((id, i) => ({ id, kind: 'ai', personaId: ['chandra', 'jace', 'liliana', 'nissa'][i] })) };
  for (const id of ['player', 'ai', 'ai2', 'ai3']) spec[id] = { library: Array(40).fill('Forest'), battlefield: [], hand: [] };
  const loaded = await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(spec)});`); assert.equal(loaded.ok, true);
  const deadline = Date.now() + 30000;
  while (new Set(requests.map(r => r.model)).size < 4 && Date.now() < deadline) await sleep(250);
  assert.deepEqual([...new Set(requests.map(r => r.model))].sort(), ['fourth-model', 'gemma-local', 'player-model', 'qwen-local']);
  assert(requests.every(r => r.model === 'qwen-local' ? r.port === 19081 && r.key === null : r.port === 19080 && r.key === 'Bearer test-default-key'));
  const labels = await cdp.evaluate('return [...document.querySelectorAll("[data-cm-score-model]")].map(e=>e.textContent);');
  assert.deepEqual(labels.sort(), ['fourth-model', 'gemma-local', 'player-model', 'qwen-local']);
  assert.equal(await cdp.evaluate('return JSON.stringify(window.__chuckle.state).includes("test-default-key");'), false);
  await screenshot('four-model-table');
  // Addressed table talk uses the selected model too; resume keeps the local
  // matchup without putting credentials into the saved game.
  spec.seats[0].kind = 'human'; delete spec.seats[0].personaId;
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(spec)});`);
  await cdp.until('return !!document.querySelector("[data-cm-talk-address]");',5000,'table talk');
  for (let i=0;i<2;i++) { await cdp.evaluate('document.querySelector("[data-cm-talk-address]").click();'); await sleep(50); }
  assert.equal(await cdp.evaluate('return document.querySelector("[data-cm-talk-address]").dataset.cmTalkAddress;'),'ai2');
  await cdp.evaluate('const e=document.querySelector("input[placeholder^=Talk]");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,"Hello, Qwen");e.dispatchEvent(new Event("input",{bubbles:true}));');
  await sleep(50);
  await cdp.evaluate('document.querySelector("input[placeholder^=Talk]").parentElement.querySelector("button:last-child").click();');
  await cdp.until('return document.body.textContent.includes("Hello from qwen-local");',5000,'Qwen table talk');
  assert.equal(requests.at(-1).model,'qwen-local'); assert.equal(requests.at(-1).port,19081);
  await sleep(1000);
  await cdp.navigate(APP_URL);
  await cdp.until('return [...document.querySelectorAll("button")].some(b=>b.textContent.trim()==="Resume match");',10000,'saved match');
  await button('Resume match');
  await cdp.until('return !!document.querySelector("[data-cm-score-model=ai2]");',10000,'resumed model labels');
  assert.equal(await cdp.evaluate('return document.querySelector("[data-cm-score-model=ai2]").textContent;'),'qwen-local');
  assert.deepEqual(await readChoices(),saved);
  await cdp.navigate(APP_URL);
  await writeFile(out + '/result.json', JSON.stringify({ ok: true, models: labels, requests: requests.map(({ model, port }) => ({ model, port })) }, null, 2));
  console.log(JSON.stringify({ ok: true, requests: requests.length, models: labels, output: out }));
} finally { cdp.close(); for (const server of servers) { server.closeAllConnections(); server.close(); } }
