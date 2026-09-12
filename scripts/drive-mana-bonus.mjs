// scripts/drive-mana-bonus.mjs — the board mana bonuses through the REAL
// controls. Under Crypt Ghast the human's two Swamps pay {1}{B}{B}{B} for
// Bloodletter of Aclazotz through the autotapper (without the Ghast the cast
// cannot be paid); under Forsaken Monument Sol Ring and one Forest pay for
// Walking Ballista at X=2 through the payment modal (without the Monument
// the modal's Pay & Cast stays disabled).
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp, sleep } from './lib/cdp.mjs';

const fixture = async (rel) => JSON.parse(await readFile(new URL(rel, import.meta.url), 'utf8')).cards;
const precons = await fixture('../src/engine/__tests__/fixtures/included-precons.json');
const cluster = await fixture('../src/engine/__tests__/fixtures/edhrec-mana-bonus.json');
const earlier = [...await fixture('../src/engine/__tests__/fixtures/edhrec-damage-amplifiers.json'), ...await fixture('../src/engine/__tests__/fixtures/edhrec-x-sized.json')];
const base = JSON.parse(await readFile(new URL('../scenarios/mana-bonus.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...cluster, ...earlier]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const logs = (s) => s.logHistory.join('\n');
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
// The payment modal for an X spell: X into the number input, the named
// sources tapped one by one; returns whether Pay & Cast is enabled.
const openPayment = async (name, x, sources) => {
  await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);
  await cdp.until("return window.__chuckle.do.prompt()?.kind==='manaPayment';", 5000, 'the payment modal');
  await cdp.evaluate(`const input=document.querySelector('[role=dialog] input[type=number]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${x});input.dispatchEvent(new Event('input',{bubbles:true}));`);
  await sleep(100);
  for (const src of sources) {
    await cdp.evaluate(`const b=[...document.querySelectorAll('[role=dialog] button[aria-pressed="false"]')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(src)}));if(!b)throw new Error('no untapped ${src} to tap');b.click();`);
    await sleep(60);
  }
  return cdp.evaluate("const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));return !!b&&!b.disabled;");
};
const player = (over) => ({ player: { ...base.player, ...over } });

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Crypt Ghast: two Swamps pay {1}{B}{B}{B}; without the Ghast the same two Swamps cannot.
  await load(player({ battlefield: ['Crypt Ghast', 'Swamp', 'Swamp'], hand: ['Bloodletter of Aclazotz'] }));
  await cdp.evaluate(`window.__chuckle.do.cast('Bloodletter of Aclazotz');`);
  await cdp.until(`return !window.__chuckle.state.playerHand.some(c=>c.name==='Bloodletter of Aclazotz');`, 10000, 'the Bloodletter to be cast');
  await settle();
  let s = await state();
  assert.ok(s.playerBattlefield.some(c => c.name === 'Bloodletter of Aclazotz'), 'the four-mana spell was paid by two Swamps');
  assert.match(logs(s), /\[Mana\] PLAYER taps "Swamp", "Swamp" to pay \{1\}\{B\}\{B\}\{B\}/);
  await load(player({ battlefield: ['Swamp', 'Swamp'], hand: ['Bloodletter of Aclazotz'] }));
  await cdp.evaluate(`window.__chuckle.do.cast('Bloodletter of Aclazotz');`);
  await sleep(1500);
  s = await state();
  assert.ok(s.playerHand.some(c => c.name === 'Bloodletter of Aclazotz'), 'without the Ghast the spell stays in hand');
  assert.ok(!s.stack.length, 'nothing was cast');
  console.log('PASS: Crypt Ghast — two Swamps pay {1}{B}{B}{B} for the Bloodletter, and cannot without the Ghast.');

  // 2. Forsaken Monument: Sol Ring and a Forest pay for Walking Ballista at X=2; without it Pay & Cast stays disabled.
  await load(player({ battlefield: ['Forsaken Monument', 'Sol Ring', 'Forest'], hand: ['Walking Ballista'] }));
  let payable = await openPayment('Walking Ballista', 2, ['Sol Ring', 'Forest']);
  assert.equal(payable, true, 'Sol Ring for three and the Forest pay {4}');
  await cdp.evaluate("[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent)).click();");
  await cdp.until(`return !window.__chuckle.state.playerHand.some(c=>c.name==='Walking Ballista');`, 5000, 'the Ballista to be cast');
  await settle();
  s = await state();
  const ballista = s.playerBattlefield.find(c => c.name === 'Walking Ballista');
  assert.ok(ballista, 'the Ballista entered');
  assert.equal(counters(ballista), 2, 'at X=2');
  await load(player({ battlefield: ['Sol Ring', 'Forest'], hand: ['Walking Ballista'] }));
  payable = await openPayment('Walking Ballista', 2, ['Sol Ring', 'Forest']);
  assert.equal(payable, false, 'without the Monument three mana cannot pay {4}');
  await cdp.evaluate("const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/^Cancel$/.test(b.textContent.trim()));if(b)b.click();");
  console.log('PASS: Forsaken Monument — Sol Ring taps for three and pays for the X=2 Ballista with one Forest; without it the payment stays short.');
} finally { cdp.close(); }
