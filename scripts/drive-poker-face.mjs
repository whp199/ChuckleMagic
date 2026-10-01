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
// 0.51.0 — fix pass 2 (the final review's tells and races):
//
//   B3 an empty hand and NO permanent passes with no thinking state and no
//      line; B2b the same not-asked window before any real decision this
//      match draws from the model's latencies remembered across matches
//      (ai_model_latency_v1); B3b an empty hand and a TAPPED Mountain is shown deciding — a
//      tapped-out board can hide a face-down card or a library-top play;
//   P  the latencies POOL: an own turn asked once (STUB_MS), then the
//      human's turn, where a response window the seat is not asked in is
//      held for a pause drawn from that own-turn ask — never the 1.5–4.5 s
//      guess;
//   N  no low ceiling: an own-turn ask that takes 9.5 s, and the idle windows
//      after it hold more than the old 8 s cap;
//   R  a REFUSED response is private: the model casts a sorcery-speed card
//      into the stack; the log reads as a pass (no "responds!", no
//      [Validator] line, no card name), the seat never shows the executing
//      state, the dev `refusals` verb has it, and its NEXT prompt alone
//      carries "YOUR REFUSED ACTIONS";
//   Q  the queue's wake-up never fires into a pause: a three-seat pod, the
//      AI's cast parked on the stack, the next AI seat's poker-face pause —
//      and a wake-up armed inside it (`wakeQueue`); the pause runs its drawn
//      length and the seat passes once;
//   T  'chatty' table talk: a remark that rides a PASS is never posted, one
//      that rides a land drop is.
//
// LEGS=A,E,B,D,P,N,R,Q,T (the default: all) runs a subset.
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
const legs = new Set((process.env.LEGS || 'A,E,B,D,P,N,R,Q,T').split(',').map(x => x.trim().toUpperCase()));
const fixture = async name => JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/' + name + '.json', import.meta.url), 'utf8')).cards;
const cards = [...await fixture('included-precons'), ...await fixture('edhrec-bending-216'), ...await fixture('cleanup-priority')];
// 0.51.0 fix pass 2 — a pod's `ai2` runs the stub by its own model choice,
// so its response windows are its model's ('llm-relevant'), not the practice
// actor's; `talk` is the stored table-talk level (leg T).
const storageFor = (provider, { talk = null } = {}) => {
  const storage = {
    ai_config: JSON.stringify(provider === 'stub'
      ? { provider: 'custom', apiKey: '', baseUrl: `http://127.0.0.1:${STUB_PORT}/v1`, model: 'stub' }
      : { provider: 'practice', apiKey: '' }),
    ai_seat_configs_v1: provider === 'stub' ? JSON.stringify({ ai2: { mode: 'model', model: 'stub' } }) : '{}',
    player_seat_ai: '0', table_speed: 'normal', taunts_enabled: talk ? 'true' : 'false',
    priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false', debug_capture: 'true',
    ...(talk ? { table_talk_level: talk } : {})
  };
  for (const c of cards) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });
  return storage;
};
const lib = land => Array(15).fill(land);

// The model: every request counted with the step its prompt names, answered
// after STUB_MS with the next queued reply — a function of the prompt, or a
// plain reply — else a pass (a response filters PASS_PHASE out: a pass too).
// 0.51.0 fix pass 2 — `delays` overrides STUB_MS for the next requests, the
// prompt is kept on each record, and a CHAT prompt (table talk at leg T:
// no "LEGAL ACTIONS" section) is answered at once with a line of its own,
// never from the decision queue.
const stub = { replies: [], requests: [], delays: [], chats: 0 };
const server = createServer((req, res) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); res.end(); return; }
  let body = '';
  req.on('data', chunk => { body += chunk; });
  req.on('end', () => {
    let prompt = '';
    try { prompt = JSON.parse(body).messages.map(m => m.content).join('\n'); } catch { /* not a chat request */ }
    const answer = (reply, ms) => setTimeout(() => {
      res.writeHead(200, { ...cors, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(reply) } }] }));
    }, ms);
    if (!prompt.includes('LEGAL ACTIONS & INSTRUCTIONS')) { stub.chats += 1; answer({ reply: 'Hm.' }, 0); return; }
    stub.requests.push({ at: Date.now(), step: /Current Phase: (\S+)/.exec(prompt)?.[1] || null, prompt });
    const queued = stub.replies.shift();
    const reply = (typeof queued === 'function' ? queued(prompt) : queued) || { thoughtProcess: '', dialogue: '', actions: [{ type: 'PASS_PHASE' }] };
    answer(reply, stub.delays.length > 0 ? stub.delays.shift() : STUB_MS);
  });
});
await new Promise((resolve, reject) => { server.once('error', reject); server.listen(STUB_PORT, '127.0.0.1', resolve); });

const cdp = await connect();
const shot = async name => { await mkdir(OUT, { recursive: true }); const r = await cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const boot = async (provider, spec, opts = {}) => {
  await openApp(cdp, storageFor(provider, opts));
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
    const row=[s.activePlayer,s.currentPhase,s.priorityPlayer,s.stack.length,thinking,considering,!!f.isAiExecuting];const k=row.join('/');
    if(k!==last){last=k;window.__pfSamples.push([...row,Math.round(performance.now())]);}},5);return true;`);
const stopSampler = () => cdp.evaluate('clearInterval(window.__pfTimer);return window.__pfSamples;');
// The thinking spans: { active, step, prio, stack, ms, considering }.
const spansOf = (samples) => {
  const spans = [];
  let open = null;
  for (const [active, step, prio, stack, thinking, considering, , t] of samples) {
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
 * of `acts` when the stack is empty. Fails on eight seconds (`stallMs`) of
 * nothing moving with an AI seat holding priority. Returns the board's log, the
 * thinking spans, the poker-face capture entries and the time taken.
 */
const runBoard = async (label, spec, { done, acts = [], timeout = 90000, stallMs = 8000, bank = null } = {}) => {
  // 0.51.0 — every board is a fresh table: no model latencies remembered from
  // an earlier board or run (`ai_model_latency_v1`), unless the leg seeds
  // some (`bank`: ms for the AI seat's provider|model|endpoint).
  await cdp.evaluate(`localStorage.removeItem('ai_model_latency_v1');const bank=${JSON.stringify(bank)};
    if(bank){const c=JSON.parse(localStorage.getItem('ai_config')||'{}');localStorage.setItem('ai_model_latency_v1',JSON.stringify({[[c.provider||'',c.model||'',c.baseUrl||''].join('|')]:bank}));}return true;`);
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
    if (s.prio !== 'player' && Date.now() - since > stallMs) {
      await shot(`${label}-STALL`);
      const trace = await cdp.evaluate('return (window.__chuckleTrace||[]).slice(-12);');
      assert.fail(`${label}: STALL at ${s.k}; trace tail:\n  ${trace.join('\n  ')}`);
    }
    if (s.prio === 'player' && !s.prompt) {
      // an act that answers false is not ready yet (another seat's turn): pass and keep it
      if (pending.length > 0 && s.stack === 0 && (await pending[0]()) !== false) pending.shift();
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
  return { ms: Date.now() - t0, spans: spansOf(samples).filter(x => x.from >= loadAt), samples: samples.filter(x => x[7] >= loadAt), faces, log, state,
    thinkTimes: await cdp.evaluate('return window.__chuckle.do.thinkTimes();'), refusals: await cdp.evaluate('return window.__chuckle.do.refusals();') };
};
const castBears = async () => {
  await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");
  await cdp.until("return window.__chuckle.state.stack.some(i=>(i.card?.name||i.name)==='Grizzly Bears');", 5000, 'the Bears on the stack');
};
// …only in the human's own main phase (false: not yet — the board starts on the AI's turn).
const castBearsOnOwnTurn = async () => {
  const ready = await cdp.evaluate("const s=window.__chuckle.state;return s.activePlayer==='player'&&s.currentPhase==='main1';");
  if (!ready) return false;
  await castBears();
  return true;
};
const idOf = (prompt, name) => new RegExp(`\\[ID: (ai_\\S+)\\] "${name}"`).exec(prompt)?.[1];
/** Is `ms` inside what a draw from `history` (±15%) — or, with none, the fallback range — allows? */
const inRange = (ms, history, [lo, hi]) => (history?.length
  ? ms >= Math.floor(Math.min(...history) * 0.85) - 1 && ms <= Math.ceil(Math.max(...history) * 1.15) + 1
  : ms >= lo && ms <= hi);
const near = (measured, drawn) => Math.abs(measured - drawn) <= 300;
// 0.51.0 fix pass 2 — a pause is its fixed wait (the own-turn stagger) plus a
// latency drawn from the real ones; the recorded latencies exclude the wait.
const latencyOf = (face) => face.ms - (face.wait || 0);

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
const ownSpans = (rr, step) => rr.spans.filter(x => x.active === 'ai' && x.prio === 'ai' && x.step === step);

try {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });

  // ── A. practice: the own turn ──────────────────────────────────────────
  let r;
  if (legs.has('A') || legs.has('E')) {
  await boot('practice', idleTurn);
  assert.equal(await cdp.evaluate('return window.__chuckle.do.pokerFace();'), true, 'the poker face is ON by default (no key stored)');
  }
  if (legs.has('A')) {
  r = await runBoard('A1', idleTurn, { done: turnDone });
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
    // 0.51.0 fix pass 2 — the stagger, then a latency drawn from the real one
    assert.equal(face.wait, 800, `A2: ${face.step}'s pause waits the stagger a real decision waits (${JSON.stringify(face)})`);
    assert.ok(inRange(latencyOf(face), hist, [0, 0]), `A2: ${face.step}'s pause is drawn from the real decision (${latencyOf(face)} from ${JSON.stringify(hist)})`);
  }
  assert.ok(near(span2.ms, face2.ms), `A2: main2 thought for its drawn pause (${span2.ms} vs ${face2.ms})`);
  assert.ok(Math.abs(span2.ms - real1.ms) <= real1.ms * 0.15 + 300, `A2: the idle window looks like the real one (${span2.ms} vs ${real1.ms})`);
  await shot('01-own-turn-log');
  console.log(`PASS A2: a land to play — main1 asked (${real1.ms} ms, timed ${JSON.stringify(hist)}); then ${r.faces.map(f => `${f.step} drawn ${f.ms}`).join(', ')}; main2 held ${span2.ms} ms.`);
  }

  // ── E. the poker face OFF: no thinking state at all ─────────────────────
  if (legs.has('E')) {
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
  }

  // ── B / D. the stub model ──────────────────────────────────────────────
  const responseSpans = (rr) => rr.spans.filter(x => x.active === 'player' && x.prio === 'ai' && x.stack > 0);
  if (['B', 'D', 'P', 'N', 'R', 'Q'].some(l => legs.has(l))) await boot('stub', idleTurn);
  if (legs.has('B')) {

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

  // B2b — 0.51.0: the same board on a table that has seen no real decision
  // yet, but whose model's latencies were remembered from earlier matches:
  // the first pause draws from them, not from the 1.5–4.5 s guess.
  stub.requests.length = 0;
  const remembered = [7000, 7400, 7800];
  r = await runBoard('B2b', humanTurn('poker-face-b2b', { hand: ['Meteor Golem'], battlefield: ['Mountain', 'Mountain'] }), { done: bearsDone(), acts: [castBears], bank: remembered, stallMs: 15000 });
  span = responseSpans(r)[0];
  const faceB2b = r.faces.find(e => e.window === 'response');
  assert.equal(stub.requests.length, 0, `B2b: the model is not asked (${JSON.stringify(stub.requests)})`);
  assert.ok(faceB2b && inRange(faceB2b.ms, remembered, [0, 0]), `B2b: the pause draws from the remembered latencies (${JSON.stringify(r.faces)})`);
  assert.ok(span?.considering && near(span.ms, faceB2b.ms), `B2b: considered for the drawn pause (${JSON.stringify(r.spans)})`);
  console.log(`PASS B2b: no real decision yet this match — the pause drew ${faceB2b.ms} ms from the model's remembered latencies.`);

  // B3 — an empty hand and no permanent at all: visibly nothing, so nothing to hide.
  r = await runBoard('B3', humanTurn('poker-face-b3', { hand: [], battlefield: [] }), { done: bearsDone(), acts: [castBears] });
  assert.equal(responseSpans(r).length, 0, `B3: no thinking state (${JSON.stringify(r.spans)})`);
  assert.equal(r.faces.length, 0, 'B3: no poker-face pause');
  assert.ok(!r.log.some(l => /^AI passes priority/.test(l)), `B3: and no pass line (${r.log.join(' | ')})`);
  console.log('PASS B3: an empty hand, no permanent — passes with no thinking state and no log line.');

  // B3b — 0.51.0 fix pass 2: an empty hand and a TAPPED Mountain is shown
  // deciding. A tapped-out board can still hide a play (a face-down card, a
  // library-top permission), so "everything tapped" must not pass instantly.
  r = await runBoard('B3b', humanTurn('poker-face-b3b', { hand: [], battlefield: [{ name: 'Mountain', tapped: true }] }), { done: bearsDone(), acts: [castBears] });
  span = responseSpans(r)[0];
  assert.ok(span?.considering, `B3b: "AI considering a response…" (${JSON.stringify(r.spans)})`);
  assert.ok(r.faces.some(e => e.window === 'response'), `B3b: a poker-face pause (${JSON.stringify(r.faces)})`);
  assert.ok(r.log.includes('AI passes priority.'), `B3b: and the pass line (${r.log.join(' | ')})`);
  console.log(`PASS B3b: an empty hand, a tapped Mountain — considered ${span.ms} ms and "AI passes priority.", as a seat that could hold a hidden play.`);
  }

  if (legs.has('D')) {
  // D1 — the own turn against the model: main 1 asked (the land played), the idle windows drawn from it.
  stub.requests.length = 0;
  stub.replies.push(prompt => ({ thoughtProcess: 'Land, then done.', dialogue: '', actions: [{ type: 'PLAY_LAND', cardId: idOf(prompt, 'Mountain') }, { type: 'PASS_PHASE' }] }));
  r = await runBoard('D1', landTurn, { done: turnDone });
  const turnHist = r.thinkTimes.ai?.turn || [];
  const facesD1 = r.faces.filter(e => e.window === 'turn');
  assert.deepEqual(stub.requests.map(q => q.step), ['MAIN1'], `D1: only main 1 is asked (${JSON.stringify(stub.requests)})`);
  // 0.51.0 fix pass 2 — the model's part: the stagger is the pause's own fixed wait
  assert.ok(turnHist.length === 1 && turnHist[0] >= STUB_MS && turnHist[0] < STUB_MS + 700, `D1: the real decision is timed — the model's latency, the stagger excluded (${JSON.stringify(turnHist)})`);
  assert.ok(facesD1.some(e => e.step === 'main2'), `D1: main 2 is a poker-face pause (${JSON.stringify(facesD1)})`);
  for (const face of facesD1) {
    const s = ownSpans(r, face.step)[0];
    assert.ok(face.wait === 800 && inRange(latencyOf(face), turnHist, [0, 0]), `D1: ${face.step}'s pause is the stagger and a latency drawn from the model's decision (${JSON.stringify(face)} from ${JSON.stringify(turnHist)})`);
    assert.ok(s && near(s.ms, face.ms), `D1: ${face.step} thought for it (${s?.ms} vs ${face.ms})`);
  }
  console.log(`PASS D1: own turn vs the model — main1 asked (${turnHist[0]} ms of model latency), then ${facesD1.map(f => `${f.step} held ${ownSpans(r, f.step)[0].ms} ms (drawn ${f.ms})`).join(', ')}.`);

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
  }

  // ── P. the latencies POOL across kinds ─────────────────────────────────
  if (legs.has('P')) {
  // The AI's own turn first (main 1 asked: a land), then the human's: the
  // Bears it is not asked about (Meteor Golem only) is held for a pause
  // drawn from that one own-turn latency — never the 1.5–4.5 s guess a
  // seat with no RESPONSE history used to fall back to.
  stub.requests.length = 0;
  stub.replies.push(prompt => ({ thoughtProcess: 'Land, then done.', dialogue: '', actions: [{ type: 'PLAY_LAND', cardId: idOf(prompt, 'Mountain') }, { type: 'PASS_PHASE' }] }));
  const pooled = { ...landTurn, name: 'poker-face-pooled', player: { library: lib('Forest'), hand: ['Grizzly Bears'], battlefield: ['Forest', 'Forest'] } };
  r = await runBoard('P', pooled, { done: bearsDone(), acts: [castBearsOnOwnTurn] });
  const ownHist = r.thinkTimes.ai?.turn || [];
  const facesP = r.faces.filter(e => e.window === 'response');
  const spanP = responseSpans(r)[0];
  assert.deepEqual(stub.requests.map(q => q.step), ['MAIN1'], `P: only the own main 1 is asked (${JSON.stringify(stub.requests.map(q => q.step))})`);
  assert.ok(ownHist.length === 1 && !(r.thinkTimes.ai?.response || []).length, `P: one own-turn latency, no response history (${JSON.stringify(r.thinkTimes)})`);
  assert.equal(facesP.length, 1, `P: the Bears window is a poker-face pause (${JSON.stringify(r.faces)})`);
  assert.ok(inRange(facesP[0].ms, ownHist, [0, 0]), `P: drawn from the OWN-TURN latency (${facesP[0].ms} from ${JSON.stringify(ownHist)})`);
  assert.ok(facesP[0].ms < 1500, `P: not the 1.5–4.5 s guess (${facesP[0].ms})`);
  assert.ok(spanP?.considering && near(spanP.ms, facesP[0].ms), `P: considered for it (${spanP?.ms} vs ${facesP[0].ms})`);
  console.log(`PASS P: own turn asked (${ownHist[0]} ms); on the human's turn the window it was not asked in considered ${spanP.ms} ms, drawn ${facesP[0].ms} from that latency (no response history yet).`);
  }

  // ── N. no low ceiling ──────────────────────────────────────────────────
  if (legs.has('N')) {
  // A slow model (9.5 s for its main 1): every idle window after it holds a
  // pause drawn from that — over the 8 s the old cap allowed.
  stub.requests.length = 0;
  stub.delays.push(9500);
  stub.replies.push(prompt => ({ thoughtProcess: 'Land, then done.', dialogue: '', actions: [{ type: 'PLAY_LAND', cardId: idOf(prompt, 'Mountain') }, { type: 'PASS_PHASE' }] }));
  // (a 9.5 s think is the point here, not a stall: the stall bar is raised past it)
  r = await runBoard('N', { ...landTurn, name: 'poker-face-slow' }, { done: turnDone, timeout: 120000, stallMs: 15000 });
  const slowHist = r.thinkTimes.ai?.turn || [];
  const facesN = r.faces.filter(e => e.window === 'turn');
  assert.ok(slowHist.length === 1 && slowHist[0] >= 9500, `N: the slow decision is timed (${JSON.stringify(slowHist)})`);
  assert.ok(facesN.length >= 1, `N: the idle windows are poker-face pauses (${JSON.stringify(r.faces)})`);
  for (const face of facesN) {
    const s2 = ownSpans(r, face.step)[0];
    assert.ok(latencyOf(face) > 8000 && inRange(latencyOf(face), slowHist, [0, 0]), `N: ${face.step}'s pause is drawn whole from the 9.5 s decision — over the old 8 s cap (${JSON.stringify(face)})`);
    assert.ok(s2 && s2.ms > 8000 && near(s2.ms, face.ms), `N: ${face.step} thought for it (${s2?.ms} vs ${face.ms})`);
  }
  console.log(`PASS N: a 9.5 s own-turn ask (${slowHist[0]} ms); ${facesN.map(f => `${f.step} held ${ownSpans(r, f.step)[0].ms} ms (drawn ${f.ms})`).join(', ')} — no 8 s ceiling.`);
  }

  // ── R. a refused response is private ───────────────────────────────────
  if (legs.has('R')) {
  // Counterspell (so the seat IS asked) and Meteor Golem: the model casts the
  // Golem into the Bears — refused (sorcery speed). Then a second Bears: asked
  // again, and that prompt — its own — tells it why.
  stub.requests.length = 0;
  stub.replies.push(prompt => ({ thoughtProcess: 'Golem!', dialogue: '', actions: [{ type: 'CAST_SPELL', cardId: idOf(prompt, 'Meteor Golem') }] }));
  stub.replies.push({ thoughtProcess: 'Fine.', dialogue: '', actions: [] });
  r = await runBoard('R', humanTurn('poker-face-private', { hand: ['Counterspell', 'Meteor Golem'], battlefield: ['Island', 'Island'] },
    { hand: ['Grizzly Bears', 'Grizzly Bears'], battlefield: ['Forest', 'Forest', 'Forest', 'Forest'] }), { done: bearsDone(2), acts: [castBears, castBears] });
  const spansR = responseSpans(r);
  assert.equal(stub.requests.length, 2, `R: asked in both windows (${JSON.stringify(stub.requests.map(q => q.step))})`);
  assert.ok(!r.log.some(l => /\[Validator\]|Rule Violation|Meteor Golem|responds!/.test(l)), `R: the log never shows the refusal, the card or a response (${r.log.join(' | ')})`);
  assert.equal(r.log.filter(l => l === 'AI passes priority.').length, 2, `R: both windows read as a pass (${r.log.join(' | ')})`);
  assert.ok(!r.samples.some(x => x[0] === 'player' && x[6]), 'R: the seat never showed the executing state on the human\'s turn');
  assert.ok(spansR.length === 2 && spansR.every(x => x.considering), `R: both windows "considering" (${JSON.stringify(spansR)})`);
  assert.equal(r.refusals.length, 1, `R: the dev verb holds the one refusal (${JSON.stringify(r.refusals)})`);
  assert.match(r.refusals[0], /^\[Validator\] Rejected AI action: CAST_SPELL: .*/);
  assert.ok(!stub.requests[0].prompt.includes('-- YOUR REFUSED ACTIONS'), 'R: the first prompt carries no refusal');
  const block = stub.requests[1].prompt.slice(stub.requests[1].prompt.indexOf('-- YOUR REFUSED ACTIONS'));
  assert.ok(stub.requests[1].prompt.includes('-- YOUR REFUSED ACTIONS') && block.includes(r.refusals[0]), 'R: the seat\'s next prompt — its own — tells it why');
  assert.deepEqual(await cdp.evaluate('return window.__chuckle.do.pendingRefusals();'), {}, 'R: handed over once');
  await shot('05-refused-response-private');
  console.log(`PASS R: the refused Golem never reached the log (two plain "AI passes priority." lines, no executing state); the seat's next prompt carried "${r.refusals[0].slice(0, 70)}…".`);
  }

  // ── Q. the queue never resumes into a pause ────────────────────────────
  if (legs.has('Q')) {
  // Three seats: the AI casts Grizzly Bears (fed as a model's list) and its
  // PASS_PHASE parks on the stack; AI2 (Meteor Golem, nothing castable) is
  // shown deciding — and a queue wake-up is armed inside that pause, where a
  // response run's exit would arm one. It used to clear AI2's thinking flag
  // at once; the loop then auto-passed AI2 while its pause still held the
  // responding flag.
  const pod = { name: 'poker-face-overlap', turn: 5, phase: 'main1', activePlayer: 'ai', priority: 'ai', passedInSuccession: 0,
    hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1,
    seats: [{ id: 'player', kind: 'human' }, { id: 'ai', kind: 'ai', personaId: 'jace' }, { id: 'ai2', kind: 'ai', personaId: 'liliana' }],
    player: { library: lib('Forest'), battlefield: ['Forest'] },
    ai: { library: lib('Forest'), hand: ['Grizzly Bears'], battlefield: ['Forest', 'Forest'] },
    ai2: { library: lib('Mountain'), hand: ['Meteor Golem'], battlefield: ['Mountain', 'Mountain'] } };
  // 0.51.0 — the model's remembered latencies are set to a few seconds, so
  // AI2's first pause (no real decision on this board) outlasts the wake-up's
  // beat whatever the earlier legs left behind.
  await cdp.evaluate(`const c=JSON.parse(localStorage.getItem('ai_config')||'{}');localStorage.setItem('ai_model_latency_v1',JSON.stringify({[[c.provider||'',c.model||'',c.baseUrl||''].join('|')]:[3000,3400,3800]}));return true;`);
  const cap0 = await captureNow();
  await cdp.evaluate('window.__chuckle.do.holdAi(true);');
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(pod)});`);
  await sleep(300);
  await startSampler();
  const t0 = await cdp.evaluate('return Math.round(performance.now());');
  const bearsId = await cdp.evaluate("return window.__chuckle.state.aiHand.find(c=>c.name==='Grizzly Bears').instanceId;");
  await cdp.evaluate(`await window.__chuckle.do.aiActions('ai', [{ type: 'CAST_SPELL', cardId: ${JSON.stringify(bearsId)} }, { type: 'PASS_PHASE' }]);return true;`);
  await cdp.until("const s=window.__chuckle.state,f=window.__chuckleFlags||{};return s.priorityPlayer==='ai2'&&!!f.isAiThinking;", 15000, 'Q: AI2 shown deciding over the Bears', { every: 20 });
  const wokeAt = await cdp.evaluate('const t=Math.round(performance.now());window.__chuckle.do.wakeQueue();return t;');
  let last = '', since = Date.now();
  for (const t1 = Date.now(); ;) {
    if (Date.now() - t1 > 60000) { await shot('Q-TIMEOUT'); assert.fail(`Q: timed out at ${last}`); }
    const s = await cdp.evaluate(`const s=window.__chuckle.state;return {k:[s.currentPhase,s.priorityPlayer,s.stack.length,s.passedInSuccession].join('/'),prio:s.priorityPlayer,
      done:s.stack.length===0&&s.aiBattlefield.some(c=>c.name==='Grizzly Bears'),prompt:!!window.__chuckle.do.prompt()};`);
    if (s.done) break;
    if (s.k !== last) { last = s.k; since = Date.now(); }
    if (s.prio !== 'player' && Date.now() - since > 8000) {
      await shot('Q-STALL');
      const trace = await cdp.evaluate('return (window.__chuckleTrace||[]).slice(-12);');
      assert.fail(`Q: STALL at ${s.k}; trace tail:\n  ${trace.join('\n  ')}`);
    }
    if (s.prio === 'player' && !s.prompt) { await cdp.evaluate('window.__chuckle.do.pass();'); since = Date.now(); }
    await sleep(100);
  }
  const samplesQ = await stopSampler();
  const spansQ = spansOf(samplesQ).filter(x => x.from >= t0 && x.prio === 'ai2');
  const faceQ = (await capture(cap0, 'ai-skip')).filter(e => e.skip === 'pokerFace' && e.seat === 'ai2');
  const stateQ = await cdp.evaluate('return window.__chuckle.state;');
  const logQ = stateQ.logHistory.slice(stateQ.logHistory.lastIndexOf(`Scenario "${pod.name}" loaded.`));
  allLogs.push(...logQ.map(l => `Q: ${l}`));
  assert.equal(faceQ.length, 1, `Q: one poker-face pause for AI2 (${JSON.stringify(faceQ)})`);
  assert.equal(spansQ.length, 1, `Q: AI2 shown deciding once (${JSON.stringify(spansQ)})`);
  assert.ok(spansQ[0].from < wokeAt && spansQ[0].from + spansQ[0].ms > wokeAt + 800, `Q: the wake-up's beat fell inside the pause (woke at ${wokeAt}, span ${JSON.stringify(spansQ[0])})`);
  assert.ok(near(spansQ[0].ms, faceQ[0].ms), `Q: the pause ran its whole drawn length (${spansQ[0].ms} vs ${faceQ[0].ms}) — the wake-up waited`);
  assert.equal(logQ.filter(l => l === 'AI2 passes priority.').length, 1, `Q: AI2 passed once (${logQ.join(' | ')})`);
  await cdp.evaluate('window.__chuckle.do.holdAi(false);');
  console.log(`PASS Q: a queue wake-up armed inside AI2's pause (drawn ${faceQ[0].ms} ms) waited it out — AI2 considered ${spansQ[0].ms} ms and passed once; the parked queue then ran.`);
  }

  // ── T. 'chatty' table talk: a pass never speaks ────────────────────────
  if (legs.has('T')) {
  await boot('stub', idleTurn, { talk: 'chatty' });
  const said = () => cdp.evaluate('const a=window.__chuckle.chatAudit;const v=typeof a==="function"?a():a;return JSON.parse(JSON.stringify(v||{}));');
  stub.requests.length = 0;
  stub.replies.push({ thoughtProcess: 'Not worth it.', dialogue: 'Not this time, planeswalker.', actions: [] });
  r = await runBoard('T1', humanTurn('poker-face-chatty-pass', { hand: ['Counterspell'], battlefield: ['Island', 'Island'] }), { done: bearsDone(), acts: [castBears] });
  let audit = await said();
  assert.equal(stub.requests.length, 1, 'T1: the seat is asked (it holds Counterspell)');
  assert.ok(!(audit.chain || []).some(e => /Not this time/.test(e.text)), `T1: the remark that rode a pass is not posted (${JSON.stringify(audit.chain)})`);
  assert.ok((audit.refused || []).some(e => /table talk chatty/.test(e.reason)), `T1: it is refused as a pass's remark (${JSON.stringify(audit.refused)})`);
  stub.replies.push(prompt => ({ thoughtProcess: 'Land.', dialogue: 'A Mountain, and patience.', actions: [{ type: 'PLAY_LAND', cardId: idOf(prompt, 'Mountain') }, { type: 'PASS_PHASE' }] }));
  r = await runBoard('T2', { ...landTurn, name: 'poker-face-chatty-land' }, { done: turnDone });
  audit = await said();
  assert.ok((audit.chain || []).some(e => /A Mountain, and patience/.test(e.text)), `T2: a remark that rode a land drop is posted (${JSON.stringify(audit.chain)})`);
  console.log(`PASS T: chatty — a pass's remark is not posted (refused: ${(audit.refused || []).length}), a land drop's is.`);
  }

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
