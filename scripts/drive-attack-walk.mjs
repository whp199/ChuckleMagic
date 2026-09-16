// scripts/drive-attack-walk.mjs — an attack declared from a main phase at a
// FOUR-SEAT table (faceoff 2026-09-16). Round 2's capture had nine refusals
// "attackers are declared in the declare attackers step, not Begin Combat":
// the 2026-09-15 walk passed priority once and re-entered after a beat, which
// ends the step at two seats and only hands priority along at four. Now the
// seat passes, parks the declaration, and the table's own priority loop walks
// to the declare-attackers step, where the parked declaration validates. The
// list is fed through the `aiActions` dev verb — the shape only a model
// produces, inside a `holdAi` hold around the load so the seat's own practice
// decision is never asked first (the verb also retires a pending one).
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const fixture = async (rel) => JSON.parse(await readFile(new URL(rel, import.meta.url), 'utf8')).cards;
const precons = await fixture('../src/engine/__tests__/fixtures/included-precons.json');
const extra = await fixture('../src/engine/__tests__/fixtures/edhrec-hand-puts.json');
const base = JSON.parse(await readFile(new URL('../scenarios/attack-walk.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '1', table_speed: 'normal', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...extra]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const lines = async (since) => (await state()).logHistory.slice(since);
// Load, let React commit (one macrotask), then feed the seat its list — all in
// ONE evaluation, ahead of the table's own timers: the priority loop's first
// auto-pass and the practice decision's stagger are hundreds of milliseconds
// away, and a separate round trip lost that race every time.
const loadAndDeclare = async (over = {}) => cdp.evaluate(`window.__chuckle.do.holdAi(true);
  try {
    const r = await window.__chuckle.do.load(${JSON.stringify({ ...base, ...over })});
    if (!r.ok) throw new Error('load failed');
    await new Promise(resolve => setTimeout(resolve, 0));
    const s = window.__chuckle.state;
    const bears = s.aiBattlefield.find(c => c.name === 'Grizzly Bears');
    const before = { stack: s.stack.length, since: s.logHistory.length, sick: !!bears.summoningSickness, phase: s.currentPhase, priority: s.priorityPlayer };
    window.__chuckle.do.aiActions('ai', [{ type: 'DECLARE_ATTACK', cardId: bears.instanceId, target: 'ai2' }, { type: 'PASS_PHASE' }]);
    return before;
  } finally { window.__chuckle.do.holdAi(false); }`);

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Main phase 1, an empty stack: the declaration walks the table to combat and is declared there.
  const before = await loadAndDeclare();
  assert.equal(before.sick, false, 'the Bears can attack');
  assert.equal(before.phase, 'main1');
  assert.equal(before.priority, 'ai');
  assert.equal(before.stack, 0);
  const since = before.since;
  let s;
  await cdp.until(`return window.__chuckle.state.logHistory.some(l => /^AI moves to combat to attack\\.$/.test(l));`, 15000, 'the walk to combat');
  await cdp.until(`const s=window.__chuckle.state;return s.ai2Life < 40 || s.logHistory.some(l=>/\\[Validator\\]/.test(l));`, 60000, 'combat damage to Liliana');
  s = await state();
  const turnLog = await lines(since);
  assert.ok(!turnLog.some(l => /\[Validator\]/.test(l)), 'no refusal:\n' + turnLog.filter(l => /\[Validator\]/.test(l)).join('\n'));
  assert.ok(turnLog.some(l => /AI entering BEGINCOMBAT Phase/.test(l)) && turnLog.some(l => /AI entering DECLAREATTACKERS Phase/i.test(l) || /declares attackers/.test(l)), 'the table walked through combat:\n' + turnLog.join('\n'));
  assert.ok(turnLog.some(l => /Combat: AI declares attackers: "Grizzly Bears" → attacking AI2/.test(l)), 'the Bears attacked Liliana:\n' + turnLog.join('\n'));
  assert.equal(s.ai2Life, 38, 'Liliana took 2');
  assert.equal(turnLog.filter(l => /moves to combat to attack/.test(l)).length, 1, 'the walk is logged once');
  console.log('PASS: at a four-seat table, an attack declared from the first main phase is walked to the declare-attackers step and declared there, with no refusal.');

  // 2. Main phase 2: combat is over — the declaration is refused, as printed.
  const before2 = await loadAndDeclare({ phase: 'main2' });
  assert.equal(before2.phase, 'main2');
  const since2 = before2.since;
  await cdp.until(`return window.__chuckle.state.logHistory.some(l => /\\[Validator\\] Rejected AI action: DECLARE_ATTACK/.test(l));`, 30000, 'the main-2 refusal');
  const log2 = await lines(since2);
  assert.ok(!log2.some(l => /moves to combat/.test(l)), 'no walk from main 2');
  console.log('PASS: a declaration from the second main phase is refused, not walked.');
} finally { cdp.close(); }
