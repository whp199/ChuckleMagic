// scripts/drive-multi-blink.mjs — the multi-target blink and the mass
// phase-out (EDHREC cluster 62) through the REAL table. The human casts
// Ghostly Flicker and picks two of its own permanents in the fixed-target
// session (a creature whose entry trigger draws, and Sol Ring); casts Eerie
// Interlude at its creature, which waits in exile and returns at the
// beginning of the end step; and casts Clever Concealment to phase two
// permanents out.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const fixture = async (rel) => JSON.parse(await readFile(new URL(rel, import.meta.url), 'utf8')).cards;
const precons = await fixture('../src/engine/__tests__/fixtures/included-precons.json');
const cluster = await fixture('../src/engine/__tests__/fixtures/edhrec-multi-blink.json');
const base = JSON.parse(await readFile(new URL('../scenarios/multi-blink.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...cluster]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });
const WALL = 'Wall of Omens', RING = 'Sol Ring';

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load = async (over = {}) => {
  const result = await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...base, ...over })});`);
  assert.equal(result.ok, true);
};
// Advance while nothing is asked: pass with a stack, step without one; combat through its controls; stop on `condition`.
const progress = (condition, label, timeout = 30000) => cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();
  if(${condition})return true;
  if(p||document.querySelector('[role="dialog"]'))return false;
  const buttons=[...document.querySelectorAll('button:not(:disabled)')];
  const b=buttons.find(b=>/^(Pass to Damage|Resolve Damage)/.test(b.textContent.trim()))||buttons.find(b=>/^AI Declare Blockers$/.test(b.textContent.trim()));
  if(b){b.click();return false;}
  if(s.priorityPlayer==='player'){ if(s.stack.length) window.__chuckle.do.pass(); else window.__chuckle.do.nextStep(); }
  return false;`, timeout, label);
const settle = () => progress('!s.stack.length&&!p', 'the stack to empty', 60000);
const onField = (s, name) => s.playerBattlefield.find(c => c.name === name);

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Ghostly Flicker: two targets in the fixed-target session, both return, the Wall draws again.
  await load();
  await cdp.evaluate(`window.__chuckle.do.cast('Ghostly Flicker');`);
  await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(WALL)}, 'player');`);
  await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(RING)}, 'player');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Ghostly Flicker'&&i.targetCardIds?.length===2);`, 10000, 'Ghostly Flicker on the stack with two targets');
  await settle();
  let s = await state();
  assert.ok(onField(s, WALL) && onField(s, RING), 'both returned');
  assert.equal(onField(s, WALL).summoningSickness, true, 'the Wall is a new object');
  assert.equal(s.playerHand.length, 3, 'the Wall drew again (3 in hand: two spells and the draw)');
  assert.ok(s.logHistory.some(l => /"Ghostly Flicker" blinks "Wall of Omens", "Sol Ring" — they leave and return\./.test(l)), 'the blink is logged');
  assert.ok(!s.logHistory.some(l => /\[Enactor\]|\[Validator\]/.test(l)) && !(s.devRefusals||[]).length, 'no fallback, no refusal');
  console.log('PASS: the human casts Ghostly Flicker at two permanents in the fixed-target session; both return and the entry trigger fires again.');

  // 2. Eerie Interlude: the one creature is exiled and returns at the beginning of the end step.
  await load();
  await cdp.evaluate(`window.__chuckle.do.cast('Eerie Interlude');`);
  await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(WALL)}, 'player');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Eerie Interlude'&&i.targetCardIds?.length===1);`, 10000, 'Eerie Interlude on the stack');
  await settle();
  s = await state();
  assert.ok(!onField(s, WALL) && s.playerExile.some(c => c.name === WALL), 'the Wall waits in exile');
  assert.ok(s.delayedDepartures.some(d => d.action === 'returnFromExile' && d.sourceName === 'Eerie Interlude'), 'the return is recorded');
  await progress(`s.playerBattlefield.some(c=>c.name===${JSON.stringify(WALL)})||s.activePlayer!=='player'`, 'the end-step return', 60000);
  s = await state();
  assert.ok(onField(s, WALL), 'the Wall returned at the end step');
  assert.ok(s.logHistory.some(l => /\[Blink\] "Wall of Omens" returns to the battlefield under PLAYER's control at the beginning of the end step \("Eerie Interlude"\)\./.test(l)), 'by the delayed trigger');
  assert.equal(s.playerHand.length, 3, 'the Wall drew again on its return');
  console.log('PASS: Eerie Interlude exiles the creature and the delayed trigger returns it at the beginning of the end step, its entry trigger firing again.');

  // 3. Clever Concealment: two nonland permanents phase out together.
  await load();
  await cdp.evaluate(`window.__chuckle.do.cast('Clever Concealment');`);
  await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(WALL)}, 'player');`);
  await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(RING)}, 'player');`);
  // Convoke opens the payment picker after the targets; the suggested payment (lands) is taken as offered.
  await cdp.until("return window.__chuckle.do.prompt()?.kind==='manaPayment';", 10000, 'the convoke payment picker');
  await cdp.evaluate("const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(!b||b.disabled)throw new Error('Pay & Cast unavailable');b.click();");
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Clever Concealment'&&i.targetCardIds?.length===2);`, 10000, 'Clever Concealment on the stack');
  await settle();
  s = await state();
  assert.ok(!s.playerBattlefield.some(c => (c.name === WALL || c.name === RING) && !c.phasedOut), 'both are phased out');
  assert.ok(s.logHistory.some(l => /phases? out/i.test(l)), 'the phase-out is logged');
  console.log('PASS: Clever Concealment phases two permanents out through the same session.');
} finally { cdp.close(); }
