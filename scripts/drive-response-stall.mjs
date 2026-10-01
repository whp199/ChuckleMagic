// scripts/drive-response-stall.mjs — an AI seat's RESPONSE run never leaves
// the priority loop waiting on it (0.51.0 fix pass).
//
// The loop neither asks nor passes for a seat whose response run is in flight
// in the window it is answering (the double-ask fix). It was keyed on "the
// run is in flight and this is still a response window" — and a response
// whose cast fires an OPPONENT's cast trigger (Maddening Hex) is exactly
// that: the trigger lands on top of the response inside the run's own
// commit, the loop re-runs there and waits, the run then parks (clearing its
// token) and nothing re-runs the loop. A four-seat practice pod froze at
// T4 with priority on the AI, four objects on the stack and the trace ending
// "ai response running". The guard is keyed on the WINDOW now (the stack the
// run answered), and every exit of a response run settles that window if it
// is still open.
//
// Three boards, practice mode (no model is ever called), the human's stops
// 'full' and the drive passing for the human whenever it holds priority:
//
//   A. the shape the pod found — the AI's main 1, Arcane Signet and
//      Counterspell in hand, the human's Maddening Hex on the AI: the AI's
//      cast fires the Hex, and whatever it answers lands under the next one;
//   B. the human's Lightning Bolt at the AI's Grizzly Bears, the AI
//      answering with Counterspell while enchanted by the Hex: the
//      response's own cast puts the human's trigger on top of it — asked
//      once, answered once, and the table moves on;
//   C. B at the 'normal' table speed, so the thinking beat and the action
//      beats are real time rather than a microtask.
//
// A stall is eight seconds with nothing moving (turn, step, active seat,
// priority, stack, passes) while an AI seat holds priority. Screenshots of
// each board's end go to output/response-stall/. LEGS=B,C runs a subset.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { connect, openApp, sleep } from './lib/cdp.mjs';

const OUT = 'output/response-stall';
const legs = new Set((process.env.LEGS || 'A,B,C').split(',').map(x => x.trim().toUpperCase()));
const fixture = async name => JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/' + name + '.json', import.meta.url), 'utf8')).cards;
const cards = [...await fixture('included-precons'), ...await fixture('edhrec-bending-216'), ...await fixture('cleanup-priority')];
const storageFor = speed => {
  const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), ai_seat_configs_v1: '{}', player_seat_ai: '0',
    table_speed: speed, taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
  for (const c of cards) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });
  return storage;
};
const lib = land => Array(15).fill(land);

const cdp = await connect();
const shot = async name => { await mkdir(OUT, { recursive: true }); const r = await cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const boot = async (speed, spec) => {
  await openApp(cdp, storageFor(speed));
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(spec)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');
};

/**
 * Load `spec` and watch the table until `done` (a page expression over `s`)
 * holds, passing for the human whenever it has priority (after `humanAct`,
 * if given, has had its one go). Fails on a stall. Returns the board's log
 * (the load starts a fresh one), the trace tail and how long it took.
 */
const watch = async (label, spec, { done, humanAct = null, timeout = 60000 } = {}) => {
  // Loaded with decisions live: the seat decides as soon as the board lands
  // (a hold released with nothing running would wake nothing).
  await cdp.evaluate(`await window.__chuckle.do.load(${JSON.stringify(spec)});return true;`);
  let acted = !humanAct, last = '', since = Date.now();
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const s = await cdp.evaluate(`const s=window.__chuckle.state,f=window.__chuckleFlags||{};
      return {k:[s.turnNumber,s.currentPhase,s.activePlayer,s.priorityPlayer,s.stack.length,s.passedInSuccession].join('/'),
        prio:s.priorityPlayer,stack:s.stack.map(i=>(i.name||i.card?.name)+'@'+i.controller),busy:!!(f.isAiThinking||f.isAiExecuting),
        done:(()=>{try{return !!(${done});}catch{return false;}})(),prompt:!!window.__chuckle.do.prompt()};`);
    if (s.done) {
      const log = await cdp.evaluate('return window.__chuckle.state.logHistory;');
      const trace = await cdp.evaluate('return (window.__chuckleTrace||[]).slice(-12);');
      return { ms: Date.now() - t0, log: log.slice(log.lastIndexOf(`Scenario "${spec.name}" loaded.`)), trace };
    }
    if (s.k !== last) { last = s.k; since = Date.now(); }
    if (s.prio !== 'player' && Date.now() - since > 8000) {
      await shot(`${label}-STALL`);
      const trace = await cdp.evaluate('return (window.__chuckleTrace||[]).slice(-12);');
      assert.fail(`${label}: STALL — nothing moved for 8 s with ${s.prio} holding priority (${s.k}, stack ${JSON.stringify(s.stack)}, busy ${s.busy}); trace tail:\n  ${trace.join('\n  ')}`);
    }
    if (s.prio === 'player' && !s.prompt) {
      if (!acted) { acted = true; await humanAct(); }
      else await cdp.evaluate('window.__chuckle.do.pass();');
      since = Date.now();
    }
    await sleep(150);
  }
  await shot(`${label}-TIMEOUT`);
  assert.fail(`${label}: timed out after ${timeout} ms at ${last}`);
};

// A's board: the AI's own main phase, its Signet cast fires the human's Hex.
const signetBoard = { name: 'response-stall-signet', turn: 5, phase: 'main1', activePlayer: 'ai', priority: 'ai',
  player: { library: lib('Mountain'), battlefield: [{ name: 'Maddening Hex', attachedToPlayer: 'ai' }, 'Mountain', 'Mountain', 'Mountain'] },
  ai: { library: lib('Island'), hand: ['Arcane Signet', 'Counterspell'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Island'] } };
// B/C's board: the human's turn, Lightning Bolt in hand with a Mountain; the
// AI enchanted by the human's Maddening Hex, Counterspell and two Islands,
// and the Grizzly Bears the Bolt is aimed at.
const boltBoard = { name: 'response-stall-bolt', turn: 5, phase: 'main1', activePlayer: 'player', priority: 'player',
  player: { library: lib('Mountain'), hand: ['Lightning Bolt'], battlefield: [{ name: 'Maddening Hex', attachedToPlayer: 'ai' }, 'Mountain'] },
  ai: { library: lib('Island'), hand: ['Counterspell'], battlefield: ['Island', 'Island', 'Grizzly Bears'] } };
const castBolt = async () => {
  await cdp.evaluate("window.__chuckle.do.cast('Lightning Bolt');");
  await cdp.until("return window.__chuckle.do.prompt()?.kind==='zoneTarget';", 5000, 'the Bolt asks for a target');
  await cdp.evaluate("window.__chuckle.do.zoneTarget('Grizzly Bears','ai');");
  await cdp.until("return window.__chuckle.state.stack.some(i=>(i.card?.name||i.name)==='Lightning Bolt');", 5000, 'the Bolt on the stack');
};
const boltDone = "s.stack.length===0&&s.aiGraveyard.some(c=>c.name==='Counterspell')";

const legA = async () => {
  await boot('instant', signetBoard);
  const r = await watch('A', signetBoard, { done: "s.activePlayer==='player'&&s.stack.length===0" });
  assert.ok(r.log.some(l => /^AI casts "Arcane Signet"/.test(l)), `A: the AI casts its Signet (${r.log.join(' | ')})`);
  assert.ok(r.log.some(l => /Maddening Hex/.test(l)), 'A: the Hex fires');
  await shot('01-signet-turn-done');
  console.log(`PASS A: the AI's own cast fires the Hex — ${r.log.filter(l => /^AI responds!/.test(l)).length} response(s), the turn reached the player in ${r.ms} ms, no stall.`);
};

const legBolt = async (label, speed, timeout) => {
  await boot(speed, boltBoard);
  const r = await watch(label, boltBoard, { done: boltDone, humanAct: castBolt, timeout });
  assert.equal(r.log.filter(l => /^AI responds!/.test(l)).length, 1, `${label}: asked once, answered once (${r.log.join(' | ')})`);
  assert.equal(r.log.filter(l => /^AI casts "Counterspell"/.test(l)).length, 1, `${label}: Counterspell cast once`);
  assert.ok(r.log.some(l => /Maddening Hex/.test(l)), `${label}: the Hex fired on the response (${r.log.join(' | ')})`);
  assert.ok(r.log.some(l => /Lightning Bolt/.test(l) && /countered/i.test(l)), `${label}: the Bolt is countered (${r.log.join(' | ')})`);
  assert.ok(!r.trace.slice(-1)[0]?.endsWith('response running'), `${label}: the loop is not left waiting on the run (${r.trace.slice(-3).join(' / ')})`);
  return r;
};

try {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });
  if (legs.has('A')) await legA();
  if (legs.has('B')) {
    const r = await legBolt('B', 'instant', 60000);
    await shot('02-bolt-countered-instant');
    console.log(`PASS B: Counterspell answers the Bolt, the Hex fires on top of it, and the table moves on (${r.ms} ms at 'instant').`);
  }
  if (legs.has('C')) {
    const r = await legBolt('C', 'normal', 90000);
    await shot('03-bolt-countered-normal');
    console.log(`PASS C: the same at 'normal' speed (${r.ms} ms).`);
  }
  console.log('RESULT pass: drive-response-stall');
} finally {
  cdp.close();
}
