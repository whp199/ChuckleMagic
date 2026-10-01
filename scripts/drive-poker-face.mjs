// scripts/drive-poker-face.mjs — the AI POKER FACE (0.51.0) through the REAL
// table: a window the table answers without asking an AI seat's model must
// not be told apart from one its model answered — not by the game log, and,
// with the 'ai_poker_face' setting on (the default), not by how long the
// seat takes or whether it shows the thinking state.
//
// Table speed 'normal', the human's stops 'full' and the drive passing for
// the human, so every AI window is real time. Each board on its own
// (`window.__chuckle.do.load`), a flag-and-DOM sampler in the page:
//
//   A. (practice) the AI's own turn with nothing castable, and with a land
//      to play: every main-phase window shows the thinking state — the idle
//      ones for the pause the table drew (an `ai-skip` 'pokerFace' capture
//      entry), inside the range its real decisions allow;
//   B. (the stub model) the human casts Grizzly Bears: an AI holding
//      Counterspell (asked) and an AI holding only an uncastable Meteor
//      Golem (not asked) both show "AI considering a response…" and both log
//      "AI passes priority."; an AI with an empty hand and nothing untapped
//      passes with neither — it visibly has nothing;
//   C. no log line of any board says "done for this turn", "sitting out" or
//      "refused";
//   D. (the stub model, STUB_MS latency, default 600 ms) its skipped windows
//      think for about its observed latency: an own turn whose main 1 is
//      asked (a land played) and whose idle windows are drawn from that
//      decision, and a response window asked once — the model sits the turn
//      out — followed by a second cast it is NOT asked about, held for a
//      pause drawn from the first;
//   E. the poker face OFF (the dev verb): the idle turn passes with no
//      thinking state at all.
//
// The stub is a local OpenAI-compatible server on STUB_PORT (default 8796);
// nothing leaves the machine. Screenshots and the settings row go to
// output/poker-face/.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { connect, openApp, sleep } from './lib/cdp.mjs';

const OUT = 'output/poker-face';
const STUB_PORT = Number(process.env.STUB_PORT || 8796);
const STUB_MS = Number(process.env.STUB_MS || 600);
const fixture = async name => JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/' + name + '.json', import.meta.url), 'utf8')).cards;
const cards = [...await fixture('included-precons'), ...await fixture('edhrec-bending-216'), ...await fixture('cleanup-priority')];
const storageFor = (provider) => {
  const storage = {
    ai_config: JSON.stringify(provider === 'stub'
      ? { provider: 'custom', apiKey: '', baseUrl: `http://127.0.0.1:${STUB_PORT}/v1`, model: 'stub' }
      : { provider: 'practice', apiKey: '' }),
    ai_seat_configs_v1: '{}', player_seat_ai: '0', table_speed: 'normal', taunts_enabled: 'false',
    priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false', debug_capture: 'true'
  };
  for (const c of cards) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });
  return storage;
};
const lib = land => Array(15).fill(land);

// The model: every request counted with the step its prompt names, answered
// after STUB_MS with the next queued reply — a function of the prompt, or a
// plain reply — else a pass (a response filters PASS_PHASE out: a pass too).
const stub = { replies: [], requests: [] };
const server = createServer((req, res) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); res.end(); return; }
  let body = '';
  req.on('data', chunk => { body += chunk; });
  req.on('end', () => {
    let prompt = '';
    try { prompt = JSON.parse(body).messages.map(m => m.content).join('\n'); } catch { /* not a chat request */ }
    stub.requests.push({ at: Date.now(), step: /Current Phase: (\S+)/.exec(prompt)?.[1] || null });
    const queued = stub.replies.shift();
    const reply = (typeof queued === 'function' ? queued(prompt) : queued) || { thoughtProcess: '', dialogue: '', actions: [{ type: 'PASS_PHASE' }] };
    setTimeout(() => {
      res.writeHead(200, { ...cors, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(reply) } }] }));
    }, STUB_MS);
  });
});
await new Promise((resolve, reject) => { server.once('error', reject); server.listen(STUB_PORT, '127.0.0.1', resolve); });

const cdp = await connect();
const shot = async name => { await mkdir(OUT, { recursive: true }); const r = await cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const boot = async (provider, spec) => {
  await openApp(cdp, storageFor(provider));
  // The poker face is left at its DEFAULT: no key stored at all.
  await cdp.evaluate("localStorage.removeItem('ai_poker_face');return true;");
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(spec)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');
  // The boot board is not measured: its decisions are held, and whatever
  // window it had already begun (a pause, a pass) is let finish first.
  await cdp.evaluate('window.__chuckle.do.holdAi(true);');
  await cdp.until('const f=window.__chuckleFlags||{};return !f.isAiThinking&&!f.isAiExecuting;', 15000, 'the boot board to settle');
};

// Every change of (active, step, priority, stack size, thinking, the
// "considering" line), sampled in the page every 5 ms with its time.
const startSampler = () => cdp.evaluate(`clearInterval(window.__pfTimer);window.__pfSamples=[];let last='';
  window.__pfTimer=setInterval(()=>{const s=window.__chuckle?.state,f=window.__chuckleFlags||{};if(!s)return;
    const thinking=!!f.isAiThinking,considering=thinking&&document.body.textContent.includes('AI considering a response');
    const row=[s.activePlayer,s.currentPhase,s.priorityPlayer,s.stack.length,thinking,considering];const k=row.join('/');
    if(k!==last){last=k;window.__pfSamples.push([...row,Math.round(performance.now())]);}},5);return true;`);
const stopSampler = () => cdp.evaluate('clearInterval(window.__pfTimer);return window.__pfSamples;');
// The thinking spans: { active, step, prio, stack, ms, considering }.
const spansOf = (samples) => {
  const spans = [];
  let open = null;
  for (const [active, step, prio, stack, thinking, considering, t] of samples) {
    if (thinking && !open) open = { active, step, prio, stack, from: t, considering: false };
    if (open && thinking && considering) open.considering = true;
    if (!thinking && open) { spans.push({ ...open, ms: t - open.from }); open = null; }
  }
  return spans;
};
const captureNow = () => cdp.evaluate('return Date.now();');
const capture = (from, kind) => cdp.evaluate(`return window.__chuckle.debug.snapshot().entries.filter(e=>e.t>=${from}&&e.kind===${JSON.stringify(kind)});`);
const FORBIDDEN = /done for this turn|sitting out|refused/;
const allLogs = [];

/**
 * Load `spec` (decisions live) and watch until `done` holds, passing for the
 * human whenever it holds priority with no prompt — after running the next
 * of `acts` when the stack is empty. Fails on eight seconds of nothing
 * moving with an AI seat holding priority. Returns the board's log, the
 * thinking spans, the poker-face capture entries and the time taken.
 */
const runBoard = async (label, spec, { done, acts = [], timeout = 90000 } = {}) => {
  const cap0 = await captureNow();
  await startSampler();
  // Loaded with decisions live: the seat decides as soon as the board lands
  // (a hold released with nothing running would wake nothing).
  // Only spans that START with this load count (a pause of the board before
  // it is cut short by the load, and is not this board's).
  const loadAt = await cdp.evaluate(`const t=Math.round(performance.now());window.__chuckle.do.holdAi(false);await window.__chuckle.do.load(${JSON.stringify(spec)});return t;`);
  const pending = [...acts];
  let last = '', since = Date.now();
  const t0 = Date.now();
  for (;;) {
    if (Date.now() - t0 > timeout) { await shot(`${label}-TIMEOUT`); assert.fail(`${label}: timed out at ${last}`); }
    const s = await cdp.evaluate(`const s=window.__chuckle.state;
      return {k:[s.turnNumber,s.currentPhase,s.activePlayer,s.priorityPlayer,s.stack.length,s.passedInSuccession].join('/'),
        prio:s.priorityPlayer,stack:s.stack.length,done:(()=>{try{return !!(${done});}catch{return false;}})(),prompt:!!window.__chuckle.do.prompt()};`);
    if (s.done) break;
    if (s.k !== last) { last = s.k; since = Date.now(); }
    if (s.prio !== 'player' && Date.now() - since > 8000) {
      await shot(`${label}-STALL`);
      const trace = await cdp.evaluate('return (window.__chuckleTrace||[]).slice(-12);');
      assert.fail(`${label}: STALL at ${s.k}; trace tail:\n  ${trace.join('\n  ')}`);
    }
    if (s.prio === 'player' && !s.prompt) {
      if (pending.length > 0 && s.stack === 0) await pending.shift()();
      else await cdp.evaluate('window.__chuckle.do.pass();');
      since = Date.now();
    }
    await sleep(120);
  }
  await cdp.evaluate('window.__chuckle.do.holdAi(true);');
  // a pause still running when `done` held must not leak into the next board
  await cdp.until('const f=window.__chuckleFlags||{};return !f.isAiThinking&&!f.isAiExecuting;', 15000, `${label}: the AI to settle`);
  const samples = await stopSampler();
  const state = await cdp.evaluate('return window.__chuckle.state;');
  const log = state.logHistory.slice(state.logHistory.lastIndexOf(`Scenario "${spec.name}" loaded.`));
  allLogs.push(...log.map(l => `${label}: ${l}`));
  const faces = (await capture(cap0, 'ai-skip')).filter(e => e.skip === 'pokerFace');
  return { ms: Date.now() - t0, spans: spansOf(samples).filter(x => x.from >= loadAt), samples, faces, log, state, thinkTimes: await cdp.evaluate('return window.__chuckle.do.thinkTimes();') };
};
const castBears = async () => {
  await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");
  await cdp.until("return window.__chuckle.state.stack.some(i=>(i.card?.name||i.name)==='Grizzly Bears');", 5000, 'the Bears on the stack');
};
const idOf = (prompt, name) => new RegExp(`\\[ID: (ai_\\S+)\\] "${name}"`).exec(prompt)?.[1];
/** Is `ms` inside what a draw from `history` (±15%) — or, with none, the fallback range — allows? */
const inRange = (ms, history, [lo, hi]) => (history?.length
  ? ms >= Math.floor(Math.min(...history) * 0.85) - 1 && ms <= Math.ceil(Math.max(...history) * 1.15) + 1
  : ms >= lo && ms <= hi);
const near = (measured, drawn) => Math.abs(measured - drawn) <= 300;

// The AI's own turn: Meteor Golem it cannot cast, two Mountains up, a
// summoning-sick Shaman (scenarios/ai-pass-through.json).
const base = JSON.parse(await readFile(new URL('../scenarios/ai-pass-through.json', import.meta.url), 'utf8'));
const idleTurn = { ...base, name: 'poker-face-idle' };
const landTurn = { ...base, name: 'poker-face-land', hasPlayedLandThisTurn: false, landsPlayedThisTurn: 0,
  ai: { ...base.ai, hand: ['Mountain', 'Meteor Golem'] } };
// The human's main phase, Grizzly Bears to cast.
const humanTurn = (name, ai, player = {}) => ({ name, turn: 5, phase: 'main1', activePlayer: 'player', priority: 'player',
  player: { library: lib('Forest'), hand: ['Grizzly Bears'], battlefield: ['Forest', 'Forest'], ...player },
  ai: { library: lib('Island'), ...ai } });
const bearsDone = (n = 1) => `s.stack.length===0&&s.playerBattlefield.filter(c=>c.name==='Grizzly Bears').length>=${n}`;
const turnDone = "s.activePlayer==='player'";

try {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });

  // ── A. practice: the own turn ──────────────────────────────────────────
  await boot('practice', idleTurn);
  assert.equal(await cdp.evaluate('return window.__chuckle.do.pokerFace();'), true, 'the poker face is ON by default (no key stored)');
  let r = await runBoard('A1', idleTurn, { done: turnDone });
  const ownSpans = (rr, step) => rr.spans.filter(x => x.active === 'ai' && x.prio === 'ai' && x.step === step);
  for (const step of ['main1', 'main2']) {
    const span = ownSpans(r, step)[0];
    const face = r.faces.find(e => e.window === 'turn' && e.step === step);
    assert.ok(span, `A1: ${step} shows the thinking state (${JSON.stringify(r.spans)})`);
    assert.ok(face, `A1: ${step} is a poker-face pause (${JSON.stringify(r.faces)})`);
    // no real decision on this board yet: the practice seat's fallback is its stagger, 800 ms at 'normal'
    assert.ok(inRange(face.ms, null, [800, 800]), `A1: ${step}'s pause is the practice stagger (${face.ms})`);
    assert.ok(near(span.ms, face.ms), `A1: ${step} thought for its drawn pause (${span.ms} vs ${face.ms})`);
  }
  assert.ok(r.log.filter(l => l === 'AI passes priority.' || l === 'AI passes priority / phase.').length >= 3, `A1: each window passes in the log (${r.log.join(' | ')})`);
  console.log(`PASS A1: idle own turn (practice) — main1 ${ownSpans(r, 'main1')[0].ms} ms, main2 ${ownSpans(r, 'main2')[0].ms} ms of thinking (drawn ${r.faces.map(f => `${f.step} ${f.ms}`).join(', ')}); turn ${r.ms} ms.`);

  // The land is the practice actor's one play: main 1 is decided for real,
  // and the window main 1 then reopens in (land played, the Golem still out
  // of reach), declare attackers and main 2 are idle — each a pause drawn
  // from that one decision.
  r = await runBoard('A2', landTurn, { done: turnDone });
  const main1 = ownSpans(r, 'main1');
  const real1 = main1[0];
  const hist = r.thinkTimes.ai?.turn || [];
  assert.ok(real1, `A2: main1 shows the thinking state (${JSON.stringify(r.spans)})`);
  assert.ok(r.log.some(l => /^AI plays land: "Mountain"/.test(l)), 'A2: the practice actor plays its land');
  assert.equal(hist.length, 1, `A2: one real decision timed (${JSON.stringify(r.thinkTimes)})`);
  assert.equal(r.faces.filter(e => e.step === 'main1').length, main1.length - 1, `A2: every later main1 window is a pause (${JSON.stringify(r.faces)})`);
  const face2 = r.faces.find(e => e.window === 'turn' && e.step === 'main2');
  const span2 = ownSpans(r, 'main2')[0];
  assert.ok(face2 && span2, `A2: main2 (nothing left to cast) shows the thinking state as a poker-face pause (${JSON.stringify(r.faces)})`);
  for (const face of r.faces.filter(e => e.window === 'turn')) {
    assert.ok(inRange(face.ms, hist, [0, 0]), `A2: ${face.step}'s pause is drawn from the real decision (${face.ms} from ${JSON.stringify(hist)})`);
  }
  assert.ok(near(span2.ms, face2.ms), `A2: main2 thought for its drawn pause (${span2.ms} vs ${face2.ms})`);
  assert.ok(Math.abs(span2.ms - real1.ms) <= real1.ms * 0.15 + 300, `A2: the idle window looks like the real one (${span2.ms} vs ${real1.ms})`);
  await shot('01-own-turn-log');
  console.log(`PASS A2: a land to play — main1 asked (${real1.ms} ms, timed ${JSON.stringify(hist)}); then ${r.faces.map(f => `${f.step} drawn ${f.ms}`).join(', ')}; main2 held ${span2.ms} ms.`);

  // ── E. the poker face OFF: no thinking state at all ─────────────────────
  await cdp.evaluate('window.__chuckle.do.pokerFace(false);');
  assert.equal(await cdp.evaluate("return localStorage.getItem('ai_poker_face');"), 'false', 'E: the verb stores it');
  r = await runBoard('E', idleTurn, { done: turnDone });
  assert.equal(r.spans.filter(x => x.active === 'ai').length, 0, `E: no thinking state on the idle turn (${JSON.stringify(r.spans)})`);
  assert.equal(r.faces.length, 0, 'E: no poker-face pause');
  assert.ok(r.log.filter(l => /^AI passes priority/.test(l)).length >= 3, 'E: the same pass lines');
  await cdp.evaluate('window.__chuckle.do.pokerFace(true);');
  console.log(`PASS E: poker face off — the idle turn passes with no thinking state (turn ${r.ms} ms).`);

  // The settings row, as the player sees it.
  await cdp.evaluate(`document.querySelector('[data-cm-settings-button]').click();return true;`);
  await cdp.until(`return !!document.querySelector('[data-cm-setting="pokerFace"]');`, 5000, 'the poker face row');
  await cdp.evaluate(`document.querySelector('[data-cm-setting="pokerFace"]').scrollIntoView({block:'center'});return true;`);
  await sleep(300);
  const row = await cdp.evaluate(`const r=document.querySelector('[data-cm-setting="pokerFace"]');return {label:r.querySelector('span').textContent,title:r.title,
    options:[...r.querySelectorAll('button')].map(b=>[b.textContent.trim(),b.getAttribute('aria-pressed')])};`);
  assert.equal(row.label, 'AI poker face');
  assert.match(row.title, /never reveals their hand/);
  assert.deepEqual(row.options, [['on', 'true'], ['off', 'false']]);
  await shot('02-settings-poker-face');
  await cdp.evaluate(`[...document.querySelector('[data-cm-setting="pokerFace"]').querySelectorAll('button')][1].click();return true;`);
  await sleep(100);
  assert.equal(await cdp.evaluate('return window.__chuckle.do.pokerFace();'), false, 'the row turns it off');
  await cdp.evaluate(`[...document.querySelector('[data-cm-setting="pokerFace"]').querySelectorAll('button')][0].click();return true;`);
  await sleep(100);
  assert.equal(await cdp.evaluate('return window.__chuckle.do.pokerFace();'), true, 'and on again');
  await cdp.evaluate(`document.querySelector('[data-cm-settings-button]').click();return true;`);
  console.log(`PASS settings: "${row.label}" — ${row.options.map(o => o[0]).join(' / ')}, the row toggles the stored setting.`);

  // ── B / D. the stub model ──────────────────────────────────────────────
  await boot('stub', idleTurn);
  const responseSpans = (rr) => rr.spans.filter(x => x.active === 'player' && x.prio === 'ai' && x.stack > 0);

  // B1 — Counterspell and two Islands: the window is asked (it holds an answer); the model passes.
  stub.requests.length = 0;
  r = await runBoard('B1', humanTurn('poker-face-b1', { hand: ['Counterspell'], battlefield: ['Island', 'Island'] }), { done: bearsDone(), acts: [castBears] });
  let asked = stub.requests.length;
  let span = responseSpans(r)[0];
  assert.equal(asked, 1, `B1: the model is asked once (${JSON.stringify(stub.requests)})`);
  assert.ok(span?.considering, `B1: "AI considering a response…" while it decides (${JSON.stringify(r.spans)})`);
  assert.ok(r.log.includes('AI passes priority.'), `B1: "AI passes priority." (${r.log.join(' | ')})`);
  console.log(`PASS B1: Counterspell held — asked (${asked} request), considered ${span.ms} ms, "AI passes priority." logged.`);

  // B2 — only Meteor Golem: nothing it could cast, so it is NOT asked; shown as an asked window all the same.
  stub.requests.length = 0;
  r = await runBoard('B2', humanTurn('poker-face-b2', { hand: ['Meteor Golem'], battlefield: ['Mountain', 'Mountain'] }), { done: bearsDone(), acts: [castBears] });
  span = responseSpans(r)[0];
  const faceB2 = r.faces.find(e => e.window === 'response');
  assert.equal(stub.requests.length, 0, `B2: the model is not asked (${JSON.stringify(stub.requests)})`);
  assert.ok(span?.considering, `B2: "AI considering a response…" all the same (${JSON.stringify(r.spans)})`);
  assert.ok(faceB2 && inRange(faceB2.ms, null, [1500, 4500]), `B2: no answer seen on this board yet — a model's 1.5–4.5 s (${JSON.stringify(r.faces)})`);
  assert.ok(near(span.ms, faceB2.ms), `B2: it considered for the drawn pause (${span.ms} vs ${faceB2.ms})`);
  assert.ok(r.log.includes('AI passes priority.'), `B2: "AI passes priority." as an asked seat's (${r.log.join(' | ')})`);
  await shot('03-not-asked-considering-log');
  console.log(`PASS B2: nothing castable, cards in hand — not asked, considered ${span.ms} ms (drawn ${faceB2.ms}), "AI passes priority." logged.`);

  // B3 — an empty hand and a tapped Mountain: visibly nothing, so nothing to hide.
  r = await runBoard('B3', humanTurn('poker-face-b3', { hand: [], battlefield: [{ name: 'Mountain', tapped: true }] }), { done: bearsDone(), acts: [castBears] });
  assert.equal(responseSpans(r).length, 0, `B3: no thinking state (${JSON.stringify(r.spans)})`);
  assert.equal(r.faces.length, 0, 'B3: no poker-face pause');
  assert.ok(!r.log.some(l => /^AI passes priority/.test(l)), `B3: and no pass line (${r.log.join(' | ')})`);
  console.log('PASS B3: an empty hand, nothing untapped — passes with no thinking state and no log line.');

  // D1 — the own turn against the model: main 1 asked (the land played), the idle windows drawn from it.
  stub.requests.length = 0;
  stub.replies.push(prompt => ({ thoughtProcess: 'Land, then done.', dialogue: '', actions: [{ type: 'PLAY_LAND', cardId: idOf(prompt, 'Mountain') }, { type: 'PASS_PHASE' }] }));
  r = await runBoard('D1', landTurn, { done: turnDone });
  const turnHist = r.thinkTimes.ai?.turn || [];
  const facesD1 = r.faces.filter(e => e.window === 'turn');
  assert.deepEqual(stub.requests.map(q => q.step), ['MAIN1'], `D1: only main 1 is asked (${JSON.stringify(stub.requests)})`);
  assert.ok(turnHist.length === 1 && turnHist[0] >= STUB_MS + 700, `D1: the real decision is timed — the stagger and the model (${JSON.stringify(turnHist)})`);
  assert.ok(facesD1.some(e => e.step === 'main2'), `D1: main 2 is a poker-face pause (${JSON.stringify(facesD1)})`);
  for (const face of facesD1) {
    const s = ownSpans(r, face.step)[0];
    assert.ok(inRange(face.ms, turnHist, [0, 0]), `D1: ${face.step}'s pause is drawn from the model's decision (${face.ms} from ${JSON.stringify(turnHist)})`);
    assert.ok(s && near(s.ms, face.ms), `D1: ${face.step} thought for it (${s?.ms} vs ${face.ms})`);
  }
  console.log(`PASS D1: own turn vs the model — main1 asked (${turnHist[0]} ms with the stagger), then ${facesD1.map(f => `${f.step} held ${ownSpans(r, f.step)[0].ms} ms (drawn ${f.ms})`).join(', ')}.`);

  // D2 — the same board twice over: asked once (the model sits the turn out), then a second cast it is not asked about.
  stub.requests.length = 0;
  stub.replies.push({ thoughtProcess: 'Not worth it; done for the turn.', dialogue: '', actions: [{ type: 'PASS_PHASE', until: 'endOfTurn' }] });
  r = await runBoard('D2', humanTurn('poker-face-d2', { hand: ['Counterspell'], battlefield: ['Island', 'Island'] },
    { hand: ['Grizzly Bears', 'Grizzly Bears'], battlefield: ['Forest', 'Forest', 'Forest', 'Forest'] }), { done: bearsDone(2), acts: [castBears, castBears] });
  const respHist = r.thinkTimes.ai?.response || [];
  const spansD2 = responseSpans(r);
  const faceD2 = r.faces.find(e => e.window === 'response');
  assert.equal(stub.requests.length, 1, `D2: asked once — the second window is sat out (${JSON.stringify(stub.requests)})`);
  assert.ok(respHist.length === 1 && respHist[0] >= STUB_MS, `D2: the answer is timed (${JSON.stringify(respHist)})`);
  assert.equal(spansD2.length, 2, `D2: BOTH windows show "considering" (${JSON.stringify(spansD2)})`);
  assert.ok(spansD2.every(x => x.considering), 'D2: with the line on screen');
  assert.ok(faceD2 && inRange(faceD2.ms, respHist, [0, 0]), `D2: the sat-out window's pause is drawn from the model's answer (${faceD2?.ms} from ${JSON.stringify(respHist)})`);
  assert.ok(near(spansD2[1].ms, faceD2.ms), `D2: and it considered that long (${spansD2[1].ms} vs ${faceD2.ms})`);
  assert.equal(r.log.filter(l => l === 'AI passes priority.').length, 2, `D2: two identical pass lines (${r.log.join(' | ')})`);
  await shot('04-sat-out-window');
  console.log(`PASS D2: asked (${spansD2[0].ms} ms considered, timed ${JSON.stringify(respHist)}), the model sat the turn out; the second cast was not asked and considered ${spansD2[1].ms} ms (drawn ${faceD2.ms}); two identical "AI passes priority." lines.`);

  // ── C. the log, every board ────────────────────────────────────────────
  const leaks = allLogs.filter(l => FORBIDDEN.test(l));
  assert.deepEqual(leaks, [], 'C: no line says "done for this turn", "sitting out" or "refused"');
  console.log(`PASS C: ${allLogs.length} log lines over ${new Set(allLogs.map(l => l.split(':')[0])).size} boards — none says "done for this turn", "sitting out" or "refused".`);
  console.log('RESULT pass: drive-poker-face');
} finally {
  await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(() => {});
  cdp.close();
  server.close();
}
