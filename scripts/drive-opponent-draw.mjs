// scripts/drive-opponent-draw.mjs — the opponent-draw triggers through the
// REAL controls at four seats. The human draws with two Sensei's Divining
// Tops in its main phase: the practice opponent's Razorkin Needlehead pings
// the human once per draw; its Faerie Mastermind draws it a card on the
// human's second draw only; its Orcish Bowmasters announces a target on each
// draw, shoots, and amasses an Orc Army that grows to two counters. Then the
// human's own Bowmasters enters, the human picks the opponent's creature in
// the target picker, and amasses.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const fixture = async (rel) => JSON.parse(await readFile(new URL(rel, import.meta.url), 'utf8')).cards;
const precons = await fixture('../src/engine/__tests__/fixtures/included-precons.json');
const cluster = await fixture('../src/engine/__tests__/fixtures/edhrec-opponent-draw.json');
const tops = await fixture('../src/engine/__tests__/fixtures/edhrec-activate-only-if.json');
const base = JSON.parse(await readFile(new URL('../scenarios/opponent-draw.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }) };
for (const c of [...precons, ...cluster, ...tops]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const logs = (s) => s.logHistory.join('\n');
const load = async (over = {}) => {
  const result = await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...base, ...over })});`);
  assert.equal(result.ok, true);
};
// Advance while nothing is asked: pass with a stack, step without one; stop on `condition`.
const progress = (condition, label, timeout = 30000) => cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();
  if(${condition})return true;
  if(p||document.querySelector('[role="dialog"]'))return false;
  if(s.priorityPlayer==='player'){ if(s.stack.length) window.__chuckle.do.pass(); else window.__chuckle.do.nextStep(); }
  return false;`, timeout, label);
const settle = () => progress('!s.stack.length&&!p', 'the stack to empty', 60000);
// Tap a Top: the card's picker opens (two abilities) and the tap ability is clicked; the draw is immediate.
const tapTop = async () => {
  const before = (await state()).playerHand.length;
  await cdp.evaluate(`window.__chuckle.do.activate("Sensei's Divining Top");`);
  await cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>/Draw a card, then put/.test(b.textContent));if(!b)throw Error('tap ability missing');b.click();return true;}return false;`, 5000, 'the ability picker');
  await progress(`s.playerHand.length===${before + 1}`, 'the Top to draw', 20000);
};
const clickButton = async (re) => cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();`);
const pickFromDialog = async (cardName) => {
  const containers = `[...document.querySelectorAll('[role="dialog"] .mtg-card-container')].filter(c=>c.textContent.includes(${JSON.stringify(cardName)}))`;
  await cdp.until(`return ${containers}.length>0;`, 10000, `the picker offering ${cardName}`);
  await cdp.evaluate(`const el=${containers}[0];let w=el;while(w&&!(w.getAttribute('style')||'').includes('cursor: pointer')&&w.getAttribute('role')!=='button')w=w.parentElement;(w||el).click();`);
};

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Razorkin Needlehead: each of the human's draws costs it 1.
  await load();
  let s = await state(); const life = s.playerLife;
  await tapTop(); await settle();
  s = await state();
  assert.equal(s.playerLife, life - 1, 'one damage for one draw');
  await tapTop(); await settle();
  s = await state();
  assert.equal(s.playerLife, life - 2, 'two damage for two draws');
  assert.match(logs(s), /Razorkin Needlehead/);
  console.log("PASS: Razorkin Needlehead — each of the human's draws costs it 1 life.");

  // 2. Faerie Mastermind: the opponent draws on the human's SECOND draw only.
  await load({ ai: { ...base.ai, battlefield: ['Faerie Mastermind'], hand: [] } });
  s = await state(); const aiHand = s.aiHand.length;
  await tapTop(); await settle();
  s = await state();
  assert.equal(s.aiHand.length, aiHand, 'the first draw draws the opponent nothing');
  await tapTop(); await settle();
  s = await state();
  assert.equal(s.aiHand.length, aiHand + 1, 'the second draw draws the opponent a card');
  console.log("PASS: Faerie Mastermind — the opponent draws on the human's second draw of the turn only.");

  // 3. Orcish Bowmasters: each main-phase draw is a shot and an amass; the Army grows to two counters.
  await load({ ai: { ...base.ai, battlefield: ['Orcish Bowmasters'], hand: [] } });
  s = await state(); const life3 = s.playerLife;
  await tapTop(); await settle();
  s = await state();
  let army = s.aiBattlefield.find(c => /Army/.test(c.typeLine));
  assert.ok(army, 'an Army was amassed');
  assert.equal(army.counters?.['+1/+1'], 1);
  assert.equal(army.typeLine, 'Token Creature — Zombie Orc Army');
  assert.equal(s.playerLife, life3 - 1, 'the Bowmasters shot the human');
  await tapTop(); await settle();
  s = await state();
  assert.equal(s.aiBattlefield.filter(c => /Army/.test(c.typeLine)).length, 1, 'the same Army grows');
  assert.equal(s.aiBattlefield.find(c => /Army/.test(c.typeLine)).counters?.['+1/+1'], 2);
  assert.match(logs(s), /\[Amass\] AI amasses Orcs 1: "Zombie Army Token" gets 1 \+1\/\+1 counter\(s\)\./);
  console.log("PASS: Orcish Bowmasters — each of the human's main-phase draws is a shot and an amass; the Army grows to two counters.");

  // 4. The human's own Bowmasters enters: the target picker asks, the human picks the opponent's creature, and amasses.
  await load({ player: { ...base.player, battlefield: ['Swamp', 'Swamp'], hand: ['Orcish Bowmasters'] }, ai: { ...base.ai, battlefield: ['Dark-Dweller Oracle'], hand: [] } });
  await cdp.evaluate(`window.__chuckle.do.cast('Orcish Bowmasters');`);
  await progress(`s.pendingZoneTarget&&/Orcish Bowmasters/.test(s.pendingZoneTarget.sourceCardName||'')`, 'the target picker for the enter trigger', 30000);
  await pickFromDialog('Dark-Dweller Oracle');
  await clickButton('/^Confirm/');
  await settle();
  s = await state();
  assert.equal(s.aiBattlefield.find(c => c.name === 'Dark-Dweller Oracle')?.damageMarked, 1, "the opponent's 2/2 took the shot");
  assert.match(logs(s), /\[Target\] PLAYER targets "Dark-Dweller Oracle"/);
  const mine = s.playerBattlefield.find(c => /Army/.test(c.typeLine));
  assert.equal(mine?.counters?.['+1/+1'], 1, 'the human amassed an Orc Army');
  console.log("PASS: Orcish Bowmasters — the human's own Bowmasters enters, the human picks the opponent's creature, and amasses.");
} finally { cdp.close(); }
