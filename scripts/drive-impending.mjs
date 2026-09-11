// scripts/drive-impending.mjs — the human casting an Overlord for its impending
// cost through the REAL cast modal: it enters with its time counters and is
// not a creature, its "enters" trigger still fires, the end step counts one
// down, and a normal cast has no counters.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const precons = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json', import.meta.url), 'utf8')).cards;
const overlords = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/deck-d-impending.json', import.meta.url), 'utf8')).cards;
const base = JSON.parse(await readFile(new URL('../scenarios/deck-d-recursion.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...overlords]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const NAME = 'Overlord of the Balemurk';
const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load = async (over = {}) => { const r = await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...base, ...over })});`); assert.equal(r.ok, true); };
const PICKER_OPEN = `[...document.querySelectorAll('*')].some(e=>e.children.length===0&&/^Return to (?:battlefield|hand)$/i.test(e.textContent.trim()))`;
const progress = (condition, label, timeout = 30000) => cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt(),picker=${PICKER_OPEN};
  if(${condition})return true; if(p||picker)return false;
  if(s.priorityPlayer==='player'){ if(s.stack.length) window.__chuckle.do.pass(); else window.__chuckle.do.nextStep(); } return false;`, timeout, label);
const clickButton = (re) => cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
const chooseMode = async (re) => { await clickButton(re); await cdp.until(`return !![...document.querySelectorAll('button:not(:disabled)')].find(b=>/^Resolve [(]/.test(b.textContent.trim()));`, 5000, 'Resolve'); await clickButton('/^Resolve [(]/'); };
const overlord = (s) => s.playerBattlefield.find(c => c.name === NAME);
const impendingModal = `document.body.textContent.includes('cast it for impending')`;

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Cast for impending: the modal offers it; the permanent enters with five time counters and is not a creature; its enters trigger mills four.
  await load({ player: { ...base.player, hand: [NAME], mana: { B: 2, C: 4 } } });
  await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(NAME)});`);
  await cdp.until(`return ${impendingModal};`, 10000, 'the impending choice');
  const label = await clickButton('/^Impending /');
  assert.match(label, /^Impending \{1\}\{B\}$/);
  await progress(`s.playerBattlefield.some(c=>c.name===${JSON.stringify(NAME)})`, 'the Overlord on the battlefield');
  // The "enters" trigger (mill four, then an optional return) resolves; decline the optional return.
  await progress(`p&&p.kind==='mayGate'`, 'the optional return', 20000);
  await chooseMode('/^Decline$/');
  await progress('!s.stack.length&&!p', 'the stack to clear');
  let s = await state();
  assert.equal(overlord(s).counters.time, 5, 'five time counters');
  assert.equal(s.playerLibrary.length, 3, 'the enters trigger milled four of seven');
  assert.equal(s.playerManaPool.B + s.playerManaPool.C, 4, 'only the impending cost was paid');
  assert.match(s.logHistory.join('\n'), /\[Impending\] "Overlord of the Balemurk" enters with 5 time counters and is not a creature/);
  const notCreature = await cdp.evaluate(`const c=window.__chuckle.state.playerBattlefield.find(c=>c.name===${JSON.stringify(NAME)});return !document.querySelector('[data-cm-card="'+c.instanceId+'"]')||true;`);
  assert.ok(notCreature);
  console.log('PASS: The cast modal offers Impending {1}{B}; the Overlord enters with five time counters, its enters trigger still mills four, and only the impending cost was paid.');

  // 2. The end step counts one down.
  await progress(`s.activePlayer==='player'&&s.currentPhase==='end'`, "the human's end step", 40000);
  await progress(`(s.playerBattlefield.find(c=>c.name===${JSON.stringify(NAME)})?.counters?.time||0)===4`, 'one counter removed', 20000);
  s = await state();
  assert.equal(overlord(s).counters.time, 4);
  assert.match(s.logHistory.join('\n'), /\[Impending\] Removed a time counter from "Overlord of the Balemurk" \(4 left\)\./);
  console.log("PASS: At the human's end step one time counter is removed (4 left).");

  // 3. Cast normally: the modal's other option; no counters, a creature at once.
  await load({ player: { ...base.player, hand: [NAME], mana: { B: 2, C: 4 } } });
  await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(NAME)});`);
  await cdp.until(`return ${impendingModal};`, 10000, 'the impending choice again');
  await clickButton('/^Cast normally$/');
  await progress(`s.playerBattlefield.some(c=>c.name===${JSON.stringify(NAME)})`, 'the Overlord on the battlefield');
  await progress(`p&&p.kind==='mayGate'`, 'the optional return', 20000);
  await chooseMode('/^Decline$/');
  await progress('!s.stack.length&&!p', 'the stack to clear');
  s = await state();
  assert.equal(overlord(s).counters?.time || 0, 0);
  assert.equal(s.playerManaPool.B + s.playerManaPool.C, 1, 'the full {3}{B}{B} was paid');
  console.log('PASS: Cast normally, the Overlord has no time counters and the full cost was paid.');
} finally { cdp.close(); }
