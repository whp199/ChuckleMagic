// scripts/drive-x-sized.mjs — the sizes the board or the paid cost define,
// through the REAL controls. The human's Inspiring Call draws one card for
// its one countered creature and makes that creature indestructible; Greater
// Good sacrifices the Bears through the cost picker, draws two and the
// discard picker sheds three; Altar of Dementia sacrifices the Bears and
// mills the chosen opponent two; Walking Ballista cast at X=2 through the
// payment modal enters with two counters; The Meathook Massacre cast at X=2
// shrinks every creature on the table and the 2/2s and 1/1 die.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp, sleep } from './lib/cdp.mjs';

const fixture = async (rel) => JSON.parse(await readFile(new URL(rel, import.meta.url), 'utf8')).cards;
const precons = await fixture('../src/engine/__tests__/fixtures/included-precons.json');
const cluster = await fixture('../src/engine/__tests__/fixtures/edhrec-x-sized.json');
const earlier = await fixture('../src/engine/__tests__/fixtures/edhrec-cast-permissions.json');
const base = JSON.parse(await readFile(new URL('../scenarios/x-sized.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...cluster, ...earlier]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const logs = (s) => s.logHistory.join('\n');
const names = (cards) => (cards || []).map(c => c.name);
const counters = (c) => (typeof c?.counters === 'number' ? c.counters : (c?.counters?.['+1/+1'] || 0));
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
const clickButton = (re) => cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();`);
// Answer whatever the activation asks, in whatever order it asks: the cost
// picker through `payCost`, the player target through the zone-target
// picker's `zoneTarget`, a seat chip or a Confirm when one is offered. Stops
// when nothing is asked.
const answerActivation = async () => {
  for (let i = 0; i < 6; i++) {
    await sleep(150);
    const acted = await cdp.evaluate(`
      const p=window.__chuckle.do.prompt();
      if(p?.kind==='abilityCost'){window.__chuckle.do.payCost('Grizzly Bears');return 'cost';}
      if(p?.kind==='zoneTarget'){window.__chuckle.do.zoneTarget('AI');return 'target';}
      const seat=document.querySelector('[data-cm-choose-seat="ai"]');
      if(seat){seat.click();return 'seat';}
      const confirm=[...document.querySelectorAll('[role="dialog"] button:not(:disabled)')].find(b=>/^Confirm/.test(b.textContent.trim()));
      if(confirm){confirm.click();return 'confirm';}
      return null;`);
    if (!acted) break;
  }
};
// The discard picker (BrainstormModal): pick `n` hand cards, then the button.
const discardAny = async (n) => {
  await progress(`p&&p.kind==='discard'`, 'the discard picker', 30000);
  for (let i = 0; i < n; i++) {
    // The picker's cards carry no selected marker: pick by index, each once.
    await cdp.evaluate(`document.querySelectorAll('[data-choice-card-id]')[${i}].click();`);
    await sleep(80);
  }
  await clickButton(`/^Discard \\(${n} \\/ ${n}\\)/`);
  await settle();
};
// The payment modal for an X spell: X into the number input, then the named
// mana sources tapped one by one, then Pay & Cast.
const castWithX = async (name, x, sources) => {
  await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);
  await cdp.until("return window.__chuckle.do.prompt()?.kind==='manaPayment';", 5000, 'the payment modal');
  await cdp.evaluate(`const input=document.querySelector('[role=dialog] input[type=number]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${x});input.dispatchEvent(new Event('input',{bubbles:true}));`);
  await sleep(100);
  for (const src of sources) {
    await cdp.evaluate(`const b=[...document.querySelectorAll('[role=dialog] button[aria-pressed="false"]')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(src)}));if(!b)throw new Error('no untapped ${src} to tap');b.click();`);
    await sleep(60);
  }
  await cdp.evaluate("const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(!b||b.disabled)throw new Error('Pay & Cast unavailable');b.click();");
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)})||!window.__chuckle.state.playerHand.some(c=>c.name===${JSON.stringify(name)});`, 5000, 'the spell to be cast');
};
const player = (over) => ({ player: { ...base.player, ...over } });
const ai = (over) => ({ ai: { ...base.ai, ...over } });

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Inspiring Call: one countered creature → one card, and it is indestructible.
  await load(player({ battlefield: [...base.player.battlefield, { name: 'Grizzly Bears', counters: 1 }, 'Prodigal Sorcerer'], hand: ['Inspiring Call'] }));
  await cdp.evaluate(`window.__chuckle.do.cast('Inspiring Call');`);
  await cdp.until(`return !window.__chuckle.state.playerHand.some(c=>c.name==='Inspiring Call');`, 10000, 'the instant to leave the hand');
  await settle();
  let s = await state();
  assert.equal(s.playerHand.length, 1, 'drew one card for the one countered creature');
  const bears = s.playerBattlefield.find(c => c.name === 'Grizzly Bears');
  const sorcerer = s.playerBattlefield.find(c => c.name === 'Prodigal Sorcerer');
  assert.ok((bears.tempGrants || []).includes('indestructible'), 'the countered Bears is indestructible');
  assert.ok(!(sorcerer.tempGrants || []).includes('indestructible'), 'the plain Sorcerer is not');
  console.log('PASS: Inspiring Call — one card for the one countered creature, which is indestructible.');

  // 2. Greater Good: the Bears (2 power) is sacrificed, two cards drawn, three discarded.
  await load(player({ battlefield: [...base.player.battlefield, 'Greater Good', 'Grizzly Bears'], hand: ['Forest', 'Forest'] }));
  await cdp.evaluate(`window.__chuckle.do.activate('Greater Good');`);
  await answerActivation();
  await cdp.until(`return window.__chuckle.state.playerGraveyard.some(c=>c.name==='Grizzly Bears');`, 10000, 'the Bears sacrificed');
  await discardAny(3);
  s = await state();
  assert.equal(s.playerLibrary.length, base.player.library.length - 2, 'drew two (the sacrificed power)');
  assert.equal(s.playerHand.length, 1, 'two in hand plus two drawn, three discarded');
  assert.equal(s.playerGraveyard.length, 4, 'the Bears and the three discards');
  console.log('PASS: Greater Good — the sacrificed 2/2 draws two, then the picker discards three.');

  // 3. Altar of Dementia: the Bears is sacrificed and the chosen opponent mills two.
  await load({ ...player({ battlefield: [...base.player.battlefield, 'Altar of Dementia', 'Grizzly Bears'] }), ...ai({ library: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain'] }) });
  await cdp.evaluate(`window.__chuckle.do.activate('Altar of Dementia');`);
  await answerActivation();
  await settle();
  s = await state();
  assert.ok(s.playerGraveyard.some(c => c.name === 'Grizzly Bears'), 'the Bears was sacrificed');
  assert.equal(s.aiLibrary.length, 3, 'the opponent milled two');
  assert.equal(s.aiGraveyard.length, 2);
  console.log('PASS: Altar of Dementia — the sacrificed 2/2 mills the chosen opponent two.');

  // 4. Walking Ballista at X=2: enters with two counters.
  await load(player({ hand: ['Walking Ballista'] }));
  await castWithX('Walking Ballista', 2, ['Forest', 'Forest', 'Forest', 'Forest']);
  await settle();
  s = await state();
  const ballista = s.playerBattlefield.find(c => c.name === 'Walking Ballista');
  assert.ok(ballista, 'the Ballista entered');
  assert.equal(counters(ballista), 2, 'it entered with X counters');
  console.log('PASS: Walking Ballista — cast at X=2 through the payment modal, it enters with two +1/+1 counters.');

  // 5. The Meathook Massacre at X=2: every creature gets -2/-2; the 2/2s and the 1/1 die.
  await load({ ...player({ battlefield: [...base.player.battlefield, 'Grizzly Bears', 'Prodigal Sorcerer'], hand: ['The Meathook Massacre'] }), ...ai({ battlefield: ['Grizzly Bears', 'Grand Abolisher'] }) });
  await castWithX('The Meathook Massacre', 2, ['Swamp', 'Swamp', 'Forest', 'Forest']);
  await settle();
  s = await state();
  assert.ok(s.playerBattlefield.some(c => c.name === 'The Meathook Massacre'), 'the enchantment is on the battlefield');
  assert.deepEqual(names(s.playerGraveyard).sort(), ['Grizzly Bears', 'Prodigal Sorcerer'], "the human's small creatures died");
  assert.deepEqual(names(s.aiGraveyard).sort(), ['Grand Abolisher', 'Grizzly Bears'], "the opponent's small creatures died");
  assert.match(logs(s), /The Meathook Massacre/);
  console.log('PASS: The Meathook Massacre — cast at X=2, every creature on the table shrinks and the small ones die.');
} finally { cdp.close(); }
