// scripts/drive-ai-pass-through.mjs — the AI pass-through (0.51.0) through
// the REAL table, in practice mode (no model is ever called).
//
// An AI seat used to be asked for a decision in its first main phase, its
// declare-attackers step and its second main phase whether or not it held a
// single legal play — three full-prompt model calls a turn. The table now
// answers a window the seat has nothing to do in itself (services/
// aiTurnSkip.js), and the seat may sit the rest of a turn out with
// `{"type": "PASS_PHASE", "until": "endOfTurn"}`. Checked here, each on its
// own board (scenarios/ai-pass-through.json and variations of it):
//
//   A. nothing castable, a summoning-sick creature: main 1, declare
//      attackers and main 2 are each an 'idle' skip — no thinking beat, a
//      pass in the log, three `ai-skip` capture entries;
//   B. a cycler with the mana up (Forgotten Cave): main 2 IS asked;
//   C. a flashback card in the graveyard (Faithless Looting): main 2 IS
//      asked, and the practice actor casts it;
//   D. the pass-through from main 1 with a creature able to attack:
//      declare attackers and main 2 are 'passThrough' skips, no attack is
//      declared, and the log says only "passes priority" (0.51.0, the AI
//      poker face: the choice is the capture's, not the table's);
//   E. the pass-through chosen in the upkeep, then a land drawn: main 1 IS
//      asked again (a new card reached the hand) and the land is played;
//   F. a response window (the AI attacked, Terminate in hand): asked once,
//      one response — the second ask every response used to draw is gone;
//   G. the same window against a MODEL that takes time to answer — a local
//      OpenAI-compatible stub this script serves on STUB_PORT (default
//      8794; nothing leaves the machine): exactly one request for the
//      response window, and one at the end step before the AI's turn, whose
//      reply sits the seat out for the rest of the turn. The practice actor
//      answers within a microtask, so only a model's latency shows the old
//      double-ask (the thinking flag rendered, then cleared mid-response);
//   H. (0.51.0 fix pass, the stub) Divination and the sit-out in ONE main-1
//      list: the cards Divination draws re-arm the seat — the record stands
//      against the hand it decided with, not the one its PASS_PHASE meets —
//      so main 2 is asked and the drawn Mountain is played;
//   I. (0.51.0 fix pass, the stub) a sit-out answered in a response window
//      on the AI's OWN turn (the human's Giant Growth at its beginning of
//      combat) is not recorded: its declare-attackers decision is still
//      asked.
//
// The human's stops are 'full' and the drive passes for the human, so the
// AI's own windows are the only thing that moves the game on its own. Table
// speed 'normal', so a decision's 800 ms thinking beat is visible to the
// flag sampler. A screenshot of the settings row for response windows goes
// to output/ai-pass-through/.
//
// 0.51.0 — the AI POKER FACE is OFF here (`ai_poker_face: 'false'`): this
// drive measures the pass-through itself — A's "no thinking beat" is the
// fast path — and scripts/drive-poker-face.mjs drives the poker face on.
// The log lines are the poker face's in either setting: no suffix.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { connect, openApp, sleep } from './lib/cdp.mjs';

const OUT = 'output/ai-pass-through';
const STUB_PORT = Number(process.env.STUB_PORT || 8794);
const fixture = async name => JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/' + name + '.json', import.meta.url), 'utf8')).cards;
const base = JSON.parse(await readFile(new URL('../scenarios/ai-pass-through.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), ai_seat_configs_v1: '{}', player_seat_ai: '0',
  table_speed: 'normal', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false', debug_capture: 'true',
  ai_poker_face: 'false' };
for (const c of await fixture('included-precons')) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });
// H and I's cards, from the fixtures that carry them.
for (const [file, name] of [['edhrec-conditional-148', 'Divination'], ['edhrec-bending-216', 'Counterspell'], ['edhrec-combat-evasion', 'Giant Growth']]) {
  const c = { ...(await fixture(file)).find(x => x.name === name), imageUrl: null };
  delete c.instanceId; delete c.owner;   // a probe card's own stamps
  storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify(c);
}

// G's model: every request is counted with the step its prompt names, and
// answered after 400 ms with the next queued reply (else a pass).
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
    // A queued reply may be a function of the prompt (it reads the ids the
    // loader minted off the prompt's own "[ID: …]" lines).
    const queued = stub.replies.shift();
    const reply = (typeof queued === 'function' ? queued(prompt) : queued) || { thoughtProcess: '', dialogue: '', actions: [] };
    setTimeout(() => {
      res.writeHead(200, { ...cors, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(reply) } }] }));
    }, 400);
  });
});
await new Promise((resolve, reject) => { server.once('error', reject); server.listen(STUB_PORT, '127.0.0.1', resolve); });

const cdp = await connect();
const raw = () => cdp.evaluate('return window.__chuckle.state;');
const shot = async name => { await mkdir(OUT, { recursive: true }); const r = await cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const skipsNow = () => cdp.evaluate('const p=window.__chuckle.perf||{};return {kind:{...(p.aiSkipsByKind||{})},seat:JSON.parse(JSON.stringify(p.aiSkipsBySeat||{}))};');
// The capture is a rolling window, so entries are read by their page timestamp.
const captureNow = () => cdp.evaluate('return Date.now();');
const captureSince = (from, kind) => cdp.evaluate(`return window.__chuckle.debug.snapshot().entries.filter(e=>e.t>=${from}&&e.kind===${JSON.stringify(kind)});`);
const delta = (after, before, kind) => (after.kind[kind] || 0) - (before.kind[kind] || 0);

// Every state change the AI's turn makes, sampled in the page: who is active,
// the step, and whether the AI is THINKING (a decision being asked).
const startSampler = () => cdp.evaluate(`clearInterval(window.__ptTimer);window.__ptSamples=[];let last='';
  window.__ptTimer=setInterval(()=>{const s=window.__chuckle?.state,f=window.__chuckleFlags||{};if(!s)return;
    const row=[s.activePlayer,s.currentPhase,!!f.isAiThinking];const k=row.join('/');if(k!==last){last=k;window.__ptSamples.push([...row,Date.now()]);}},5);return true;`);
const stopSampler = () => cdp.evaluate('clearInterval(window.__ptTimer);return window.__ptSamples;');
const thoughtIn = (samples, steps) => samples.some(([active, step, thinking]) => active === 'ai' && thinking && steps.includes(step));

/**
 * One AI turn on `spec`, the drive passing for the human until the turn has
 * gone to the player. With a `before` (a model-style action list to feed)
 * decisions are held while the board loads and the list runs, then released
 * — the list's own run wakes the decision effect again. Without one the
 * board loads with decisions live, so the seat decides as soon as it lands
 * (a hold released with nothing running would wake nothing). Returns what
 * was measured.
 */
const aiTurn = async (label, spec, before = null, done = "s.activePlayer==='player'", act = null) => {
  const skips0 = await skipsNow(), cap0 = await captureNow();
  await startSampler();
  const t0 = Date.now();
  await cdp.evaluate(`window.__chuckle.do.holdAi(${before ? 'true' : 'false'});`);
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(spec)});`);
  if (before) await before();
  await cdp.evaluate('window.__chuckle.do.holdAi(false);');
  await cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();
    if(${done})return true;${act ? `\n    if(${act})return false;` : ''}
    if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`, 90000, `${label}: the AI's window to end`, { every: 150 });
  const ms = Date.now() - t0;
  await cdp.evaluate('window.__chuckle.do.holdAi(true);');
  const samples = await stopSampler();
  const skips = await skipsNow();
  const entries = await captureSince(cap0, 'ai-skip');
  const s = await raw();
  const log = s.logHistory;
  assert.ok(!log.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l)), `${label}: no fallback, no refusal`);
  // 0.51.0 fix pass 2 — an AI seat's refusals are private now (never game-log
  // lines): the dev verb hands over the board's list.
  const refused = await cdp.evaluate('return window.__chuckle.do.refusals();');
  assert.deepEqual(refused, [], `${label}: no refusal`);
  return { ms, samples, skips0, skips, entries, log, state: s };
};

try {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');
  await cdp.evaluate('window.__chuckle.do.holdAi(true);');   // the boot board's own turn is not measured

  // A. Nothing to do: three idle skips, no thinking beat.
  let r = await aiTurn('A', base);
  assert.equal(delta(r.skips, r.skips0, 'idle'), 3, `A: three idle skips (${JSON.stringify(r.entries)})`);
  assert.deepEqual(r.entries.filter(e => e.skip === 'idle').map(e => e.step), ['main1', 'declareAttackers', 'main2']);
  assert.equal(thoughtIn(r.samples, ['main1', 'declareAttackers', 'main2']), false, 'A: the AI never thinks in its own windows');
  assert.ok(r.log.filter(l => /^AI passes priority/.test(l)).length >= 3, 'A: every skipped window passes in the log');
  assert.ok(!r.log.some(l => /^AI (?:attacks|declares)/.test(l)), 'A: no attack');
  console.log(`PASS A: idle turn — main1, declareAttackers, main2 skipped (${r.entries.map(e => `${e.step}: ${e.reason}`).join('; ')}); the turn took ${r.ms} ms; no thinking beat.`);
  await shot('01-idle-turn-log');

  // B. A cycler with its mana up: asked.
  r = await aiTurn('B', { ...base, phase: 'main2', ai: { ...base.ai, hand: ['Forgotten Cave', 'Meteor Golem'] } });
  assert.equal(r.entries.filter(e => e.skip === 'idle' && e.step === 'main2').length, 0, 'B: main2 is not skipped');
  assert.equal(thoughtIn(r.samples, ['main2']), true, 'B: the AI is asked in main2');
  console.log(`PASS B: a cycler in hand — main2 asked (thinking beat seen); skips: ${JSON.stringify(r.entries.map(e => e.skip + '@' + e.step))}.`);

  // C. Flashback in the graveyard: asked, and cast.
  r = await aiTurn('C', { ...base, phase: 'main2', ai: { ...base.ai, battlefield: ['Mountain', 'Mountain', 'Mountain'], graveyard: ['Faithless Looting'] } });
  assert.equal(thoughtIn(r.samples, ['main2']), true, 'C: the AI is asked in main2');
  assert.ok(r.log.some(l => /Faithless Looting/.test(l) && /^AI\b/.test(l)), `C: the practice actor casts Faithless Looting (${r.log.slice(-8).join(' | ')})`);
  console.log('PASS C: flashback in the graveyard — main2 asked and Faithless Looting cast from the graveyard.');

  // D. The pass-through from main 1, with a creature that could attack.
  const ready = { ...base, ai: { ...base.ai, battlefield: ['Mountain', 'Mountain', 'Dragonspeaker Shaman'] } };
  r = await aiTurn('D', ready, () => cdp.evaluate(`return window.__chuckle.do.aiActions('ai', [{ type: 'PASS_PHASE', until: 'endOfTurn' }]).then(() => true);`));
  // 0.51.0 — the poker face: the pass is an ordinary one in the log
  assert.ok(r.log.some(l => /^AI passes priority(?: \/ phase)?\.$/.test(l)), `D: the pass is logged (${r.log.slice(-6).join(' | ')})`);
  assert.ok(!r.log.some(l => /done for this turn/.test(l)), `D: …without saying it is done for the turn (${r.log.slice(-6).join(' | ')})`);
  assert.equal(delta(r.skips, r.skips0, 'passThrough'), 2, `D: declareAttackers and main2 are sat out (${JSON.stringify(r.entries)})`);
  assert.deepEqual(r.entries.filter(e => e.skip === 'passThrough').map(e => e.step), ['declareAttackers', 'main2']);
  assert.ok(r.entries.some(e => e.skip === 'passThroughSet' && e.from === 'turn'), 'D: the capture records the pass-through');
  assert.equal(thoughtIn(r.samples, ['declareAttackers', 'main2']), false, 'D: the AI is not asked again this turn');
  assert.ok(!r.state.aiBattlefield.some(c => c.attacking) && !r.log.some(l => /Dragonspeaker Shaman/.test(l) && /attack/i.test(l)), 'D: no attack');
  console.log(`PASS D: pass-through from main1 — an ordinary pass in the log, recorded in the capture; declareAttackers and main2 sat out; no attack; the turn took ${r.ms} ms.`);

  // E. The pass-through chosen in the upkeep, then a land drawn: asked again.
  const upkeep = { ...base, phase: 'upkeep', hasPlayedLandThisTurn: false, landsPlayedThisTurn: 0,
    ai: { ...base.ai, library: ['Mountain', 'Meteor Golem', 'Meteor Golem', 'Meteor Golem'] } };
  r = await aiTurn('E', upkeep, async () => {
    // The human answers the AI's upkeep pass by holding (full stops), so the
    // queued pass finds priority elsewhere and only records the pass-through.
    await cdp.evaluate(`return window.__chuckle.do.aiActions('ai', [{ type: 'PASS_PHASE', until: 'endOfTurn' }]).then(() => true);`);
    await cdp.until(`return window.__chuckle.debug.snapshot().entries.some(e=>e.kind==='ai-skip'&&e.skip==='passThroughSet'&&e.step==='upkeep');`, 5000, 'E: the pass-through recorded');
    // …and the fed run is over before the human passes, or its pass beat
    // would land in a later step (a model's list is always its own window's).
    await sleep(300);
    await cdp.until('return !window.__chuckleFlags?.isAiExecuting;', 10000, 'E: the fed pass finished');
  });
  assert.ok(r.entries.some(e => e.skip === 'passThroughSet' && e.step === 'upkeep'), `E: set in the upkeep (${JSON.stringify(r.entries)})`);
  assert.equal(thoughtIn(r.samples, ['main1']), true, 'E: the AI is asked in main1 — a new card reached its hand');
  assert.equal(r.state.aiBattlefield.filter(c => c.name === 'Mountain').length, 3, 'E: the drawn Mountain is played');
  // The record stops standing the moment the drawn card is in the hand, and
  // is dropped: the seat decides for the rest of the turn (here: nothing
  // left to do, so idle skips), even once the land has left the hand.
  assert.ok(r.log.some(l => /^AI plays land: "Mountain"/.test(l)), 'E: the land play is logged');
  assert.ok(r.entries.some(e => e.skip === 'passThroughCleared' && e.step === 'main1' && e.reason === 'a new card in hand'), `E: the record is dropped in main1 (${JSON.stringify(r.entries)})`);
  assert.equal(r.entries.filter(e => e.skip === 'passThrough').length, 0, `E: nothing is sat out after it (${JSON.stringify(r.entries)})`);
  console.log(`PASS E: a pass-through set in the upkeep is dropped by the draw — main1 asked and the Mountain played; then ${r.entries.filter(e => e.skip === 'idle').map(e => e.step).join(', ') || 'nothing'} answered as idle.`);

  // F. The response double-ask: the player attacks, the AI holds Terminate
  // and the mana. It is asked ONCE and responds once — the second ask that
  // used to follow every response ~200 ms later (and here tried to cast the
  // same Terminate again) is gone; the loop traces the run it waited on.
  const attacked = { ...base, phase: 'declareAttackers', activePlayer: 'player', priority: 'player', attackersDeclared: true,
    player: { ...base.player, battlefield: [{ name: 'Bastion Protector', attacking: true, tapped: true }, 'Plains', 'Plains'] },
    ai: { ...base.ai, battlefield: ['Swamp', 'Mountain'], hand: ['Terminate'] } };
  const traceFrom = await cdp.evaluate('return (window.__chuckleTrace || []).length;');
  r = await aiTurn('F', attacked, null,
    "s.stack.length===0&&!s.playerBattlefield.some(c=>c.name==='Bastion Protector')&&s.aiGraveyard.some(c=>c.name==='Terminate')&&!window.__chuckleFlags?.isAiExecuting");
  const trace = await cdp.evaluate(`return (window.__chuckleTrace || []).slice(${Math.max(0, traceFrom - 60)});`);
  assert.equal(r.log.filter(l => /^AI responds!/.test(l)).length, 1, `F: one response (${r.log.slice(-10).join(' | ')})`);
  assert.equal(r.log.filter(l => /Terminate/.test(l) && /casts/.test(l)).length, 1, 'F: Terminate is cast once');
  // Whether the loop re-ran mid-response at all depends on React batching the
  // thinking flag's two writes, so the trace line is reported, not required.
  const waited = trace.some(l => /ai response running$/.test(l));
  console.log(`PASS F: a response window — the AI is asked once and responds once (Terminate on the attacker)${waited ? '; the loop traced "ai response running" instead of asking again' : ''}.`);

  // G. The same shape against a model that takes time (the local stub).
  await openApp(cdp, { ...storage, ai_config: JSON.stringify({ provider: 'custom', apiKey: '', baseUrl: `http://127.0.0.1:${STUB_PORT}/v1`, model: 'stub' }) });
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot (model)');
  await cdp.evaluate('window.__chuckle.do.holdAi(true);');
  const twoThreats = { ...attacked,
    player: { ...attacked.player, battlefield: [{ name: 'Bastion Protector', attacking: true, tapped: true }, 'Bastion Protector', 'Plains', 'Plains'] },
    ai: { ...attacked.ai, battlefield: ['Swamp', 'Mountain', 'Swamp', 'Mountain'], hand: ['Terminate', 'Terminate'] } };
  r = await aiTurn('G', twoThreats, async () => {
    stub.requests.length = 0;
    const ids = await cdp.evaluate(`const s=window.__chuckle.state;return {terminate:s.aiHand[0].instanceId,attacker:s.playerBattlefield.find(c=>c.attacking).instanceId};`);
    stub.replies.push(
      { thoughtProcess: 'Kill the attacker.', dialogue: '', actions: [{ type: 'CAST_SPELL', cardId: ids.terminate, targetCardId: ids.attacker }] },
      { thoughtProcess: 'Nothing worth it; done for the turn.', dialogue: '', actions: [{ type: 'PASS_PHASE', until: 'endOfTurn' }] });
  }, "s.activePlayer==='ai'");
  const asked = stub.requests.map(q => q.step);
  assert.equal(r.log.filter(l => /^AI responds!/.test(l)).length, 1, `G: one response (${r.log.slice(-12).join(' | ')})`);
  assert.deepEqual(asked.length, 2, `G: two model requests — the response window and the end step — and no second ask (${JSON.stringify(asked)})`);
  assert.equal(asked[1], 'END', `G: the second request is the end step before the AI's turn (${JSON.stringify(asked)})`);
  // 0.51.0 — the poker face: the sit-out is an ordinary pass in the log, recorded in the capture
  assert.ok(r.log.includes('AI passes priority.') && !r.log.some(l => /sitting out/.test(l)), `G: the response pass-through passes without saying so (${r.log.slice(-12).join(' | ')})`);
  assert.ok(r.entries.some(e => e.skip === 'passThroughSet' && e.from === 'response'), 'G: and recorded');
  assert.equal(r.state.aiHand.filter(c => c.name === 'Terminate').length, 1, 'G: one Terminate cast, one kept');
  console.log(`PASS G: against a model with 400 ms latency — requests at ${asked.join(', ')}: one for the attack (Terminate cast once), one at the end step, whose PASS_PHASE until endOfTurn is recorded (an ordinary pass in the log); no second ask.`);

  // H. 0.51.0 fix pass — the pass-through stands against the hand the seat
  // DECIDED with. Main 1: Divination, then the sit-out, in one list; the two
  // cards Divination draws (a Mountain among them) reach the hand before the
  // PASS_PHASE runs, and must re-arm the seat: main 2 is asked again and the
  // Mountain is played. (The record used to be read when the PASS_PHASE ran,
  // drawn cards and all, and main 2 was sat out.)
  const idOf = (prompt, name) => new RegExp(`\\[ID: (ai_\\S+)\\] "${name}"`).exec(prompt)?.[1];
  const divination = { ...base, hasPlayedLandThisTurn: false, landsPlayedThisTurn: 0,
    ai: { ...base.ai, battlefield: ['Island', 'Island', 'Island'], hand: ['Divination'], library: ['Mountain', 'Meteor Golem', 'Meteor Golem', 'Meteor Golem'] } };
  stub.requests.length = 0;
  stub.replies.push(
    prompt => ({ thoughtProcess: 'Draw, then done for the turn.', dialogue: '', actions: [{ type: 'CAST_SPELL', cardId: idOf(prompt, 'Divination') }, { type: 'PASS_PHASE', until: 'endOfTurn' }] }),
    prompt => ({ thoughtProcess: 'A land after all.', dialogue: '', actions: [{ type: 'PLAY_LAND', cardId: idOf(prompt, 'Mountain') }, { type: 'PASS_PHASE' }] }));
  r = await aiTurn('H', divination);
  const askedH = stub.requests.map(q => q.step);
  assert.ok(r.log.some(l => /^AI casts "Divination"/.test(l)), `H: Divination is cast (${r.log.slice(-12).join(' | ')})`);
  assert.ok(r.entries.some(e => e.skip === 'passThroughSet' && e.from === 'turn'), `H: the pass-through is recorded (${JSON.stringify(r.entries)})`);
  assert.ok(r.entries.some(e => e.skip === 'passThroughCleared' && e.reason === 'a new card in hand'), `H: the drawn cards clear it (${JSON.stringify(r.entries)})`);
  assert.equal(r.entries.filter(e => e.skip === 'passThrough').length, 0, `H: nothing is sat out (${JSON.stringify(r.entries)})`);
  assert.deepEqual(askedH, ['MAIN1', 'MAIN2'], `H: main 2 is asked again (${JSON.stringify(askedH)})`);
  assert.ok(r.log.some(l => /^AI plays land: "Mountain"/.test(l)), 'H: the drawn Mountain is played');
  console.log(`PASS H: Divination then the sit-out in one list — the cards it drew re-arm the seat: requests at ${askedH.join(', ')}, and the drawn Mountain is played in main 2.`);

  // I. 0.51.0 fix pass — a sit-out chosen in a response window on the
  // seat's OWN turn is not recorded: it would have cost the seat its attack
  // (and main 2). The human's Giant Growth at the AI's beginning of combat;
  // the AI holds Counterspell, so it is asked (every window, for the
  // stub), and its model says "until endOfTurn". The declare-attackers
  // decision must still be asked — the Shaman can attack.
  await cdp.evaluate("window.__chuckle.do.setStops({ responsePolicy: 'llm' });");
  const ownTurnWindow = { ...base,
    player: { ...base.player, battlefield: ['Bastion Protector', 'Forest'], hand: ['Giant Growth'] },
    ai: { ...base.ai, battlefield: ['Island', 'Island', 'Island', 'Dragonspeaker Shaman'], hand: ['Counterspell'] } };
  // Answered by step: the sit-out only in that window, a plain pass in any
  // of the seat's own decisions (main 1 may be asked as well).
  stub.requests.length = 0;
  const byStep = prompt => (/Current Phase: BEGINCOMBAT/.test(prompt)
    ? { thoughtProcess: 'Not worth it; done for the turn.', dialogue: '', actions: [{ type: 'PASS_PHASE', until: 'endOfTurn' }] }
    : { thoughtProcess: 'Nothing now.', dialogue: '', actions: [{ type: 'PASS_PHASE' }] });
  stub.replies.push(byStep, byStep, byStep, byStep, byStep);
  // The human acts once: Giant Growth on its Bastion Protector when it first
  // holds priority in the AI's beginning of combat (then answers the target).
  await cdp.evaluate('window.__ptGrown=false;');
  r = await aiTurn('I', ownTurnWindow, null, "s.activePlayer==='player'",
    `(p?.kind==='targeting'&&(window.__chuckle.do.target('Bastion Protector','player'),true))||
     (!window.__ptGrown&&s.activePlayer==='ai'&&s.currentPhase==='beginCombat'&&s.priorityPlayer==='player'&&!s.stack.length&&!p&&
      (window.__ptGrown=true,window.__chuckle.do.cast('Giant Growth'),true))`);
  await cdp.evaluate('window.__chuckle.do.setStops({ responsePolicy: undefined });');
  stub.replies.length = 0;
  const grown = r.log.some(l => /^PLAYER casts "Giant Growth"/.test(l));
  const askedI = stub.requests.map(q => q.step);
  assert.ok(grown, `I: the human's Giant Growth is cast at the AI's beginning of combat (${r.log.slice(-14).join(' | ')})`);
  assert.ok(askedI.includes('BEGINCOMBAT'), `I: the AI is asked in that window (${JSON.stringify(askedI)})`);
  assert.ok(!r.log.some(l => /sitting out/.test(l)), 'I: the own-turn sit-out is not logged as one');
  assert.ok(!r.entries.some(e => e.skip === 'passThroughSet'), `I: and not recorded (${JSON.stringify(r.entries)})`);
  assert.ok(askedI.includes('DECLAREATTACKERS'), `I: the declare-attackers decision is still asked (${JSON.stringify(askedI)})`);
  assert.ok(askedI.indexOf('BEGINCOMBAT') < askedI.indexOf('DECLAREATTACKERS'), `I: …after that window (${JSON.stringify(askedI)})`);
  console.log(`PASS I: a sit-out answered in the AI's own beginning of combat is not recorded — requests at ${askedI.join(', ')}: its declare-attackers decision is still its own.`);

  // The settings row (response windows), as the player sees it. The panel's
  // button is found by its data attribute: its label has been renamed twice.
  await cdp.evaluate(`document.querySelector('[data-cm-settings-button]').click();return true;`);
  await cdp.until(`return !!document.querySelector('[data-cm-setting="responsePolicy"]');`, 5000, 'the settings row');
  await cdp.evaluate(`document.querySelector('[data-cm-setting="responsePolicy"]').scrollIntoView({block:'center'});return true;`);
  await sleep(300);
  const row = await cdp.evaluate(`const r=document.querySelector('[data-cm-setting="responsePolicy"]');return {title:r.title,options:[...r.querySelectorAll('button')].map(b=>b.textContent.trim())};`);
  assert.deepEqual(row.options, ['auto', 'when relevant', 'every window', 'practice']);
  assert.match(row.title, /only when a window matters/);
  await shot('02-settings-response-windows');
  console.log(`PASS settings: response windows offer ${row.options.join(' / ')}.`);
  const totals = await skipsNow();
  console.log('ai skips by kind this drive:', JSON.stringify(totals.kind));
  console.log('RESULT pass: drive-ai-pass-through');
} finally {
  await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(() => {});
  cdp.close();
  server.close();
}
