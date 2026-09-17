// scripts/drive-extra-combat.mjs — EDHREC cluster 61, the additional combat
// phase at a live four-seat Practice table. The practice seat attacks with
// its Bears, activates Aggravated Assault in its second main phase (the
// policy values the activation only after a combat, with an attacker still
// standing), the table lays out the additional combat and main phase, the
// seat declares attackers a second time in the same turn, and the turn then
// passes normally — no stall, no refusal, the queue drained.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const fixture = async (rel) => JSON.parse(await readFile(new URL(rel, import.meta.url), 'utf8')).cards;
const precons = await fixture('../src/engine/__tests__/fixtures/included-precons.json');
const extra = await fixture('../src/engine/__tests__/fixtures/edhrec-extra-combat.json');
const base = JSON.parse(await readFile(new URL('../scenarios/extra-combat.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '1', table_speed: 'normal', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...extra]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');
  const loaded = await cdp.evaluate(`const r = await window.__chuckle.do.load(${JSON.stringify(base)}); return { ok: r.ok, since: window.__chuckle.state.logHistory.length };`);
  assert.ok(loaded.ok, 'scenario loaded');
  const since = loaded.since;

  // The whole turn: two declarations, the additional combat between them, then the next seat's turn.
  await cdp.until(`const l=window.__chuckle.state.logHistory.slice(${since});return l.some(x=>/^--- Turn \\d+: AI2's Turn ---$/.test(x)) || l.some(x=>/\\[Validator\\]/.test(x));`, 120000, "the turn passing to Liliana");
  const s = await state();
  const turnLog = s.logHistory.slice(since);
  const show = () => turnLog.join('\n');
  assert.ok(!turnLog.some(l => /\[Validator\]/.test(l)), 'no refusal:\n' + turnLog.filter(l => /\[Validator\]/.test(l)).join('\n'));
  assert.ok(turnLog.some(l => /AI activates "Aggravated Assault"|activates .*Aggravated Assault/i.test(l)), 'the practice seat activated Aggravated Assault:\n' + show());
  assert.ok(turnLog.some(l => /\[Turn\] An additional combat phase followed by an additional main phase is created after this main phase \("Aggravated Assault"\)\./.test(l)), 'the grant is logged:\n' + show());
  assert.ok(turnLog.some(l => /^--- Additional combat phase and main phase \("Aggravated Assault"\) ---$/.test(l)), 'the additional combat began:\n' + show());
  const declarations = turnLog.filter(l => /^Combat: AI declares attackers: "Grizzly Bears"/.test(l));
  assert.equal(declarations.length, 2, 'the Bears attacked twice in one turn:\n' + show());
  assert.equal(turnLog.filter(l => /^AI entering MAIN2 Phase\.$/.test(l)).length, 2, 'two second main phases:\n' + show());
  const lost = ['player', 'ai2', 'ai3'].reduce((n, seat) => n + (40 - s[`${seat}Life`]), 0);
  assert.equal(lost, 4, 'two Bear hits landed (' + lost + ' life lost):\n' + show());
  assert.equal(s.activePlayer, 'ai2', 'the turn passed');
  assert.deepEqual(s.phaseQueue || [], [], 'the queue drained');
  assert.deepEqual(s.extraCombats || [], [], 'no grant leaked');
  assert.equal(s.combatOrdinal || 0, 0, 'the ordinal reset with the turn');
  console.log('PASS: the practice seat attacked, activated Aggravated Assault in its second main phase, attacked again in the additional combat, and the turn passed with no refusal.');
} finally { cdp.close(); }
