// scripts/drive-activate-only-if.mjs — the "activate only if" conditions and
// Sensei's Divining Top through the REAL controls at four seats: Idol of
// Oblivion refuses its draw until a token was created this turn and draws
// once Woe Strider's Goat has arrived; Bonders' Enclave refuses beside a 2/2
// and draws beside a 4/4; Minas Tirith refuses before combat and draws after
// two creatures attacked; Sensei's Divining Top's tap draws a card and puts
// the Top on top of its owner's library.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const fixture = async (rel) => JSON.parse(await readFile(new URL(rel, import.meta.url), 'utf8')).cards;
const precons = await fixture('../src/engine/__tests__/fixtures/included-precons.json');
const cluster = await fixture('../src/engine/__tests__/fixtures/edhrec-activate-only-if.json');
const granted = await fixture('../src/engine/__tests__/fixtures/edhrec-granted-mana.json');
const tax = await fixture('../src/engine/__tests__/fixtures/edhrec-counter-tax.json');
const base = JSON.parse(await readFile(new URL('../scenarios/activate-only-if.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }) };
for (const c of [...precons, ...cluster, ...granted, ...tax]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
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
// Activate a named permanent's ability: the card's picker opens when it has more than one, and the
// ability whose text matches `re` is clicked; a card with one ability activates straight away.
const activate = async (name, re) => {
  await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
  const picked = await cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>${re}.test(b.textContent));if(!b)throw Error('ability button missing');b.click();return 'picked';}return p?'other:'+p.kind:'none';`, 5000, 'the ability picker or the activation');
  return picked;
};
const handSize = async () => (await state()).playerHand.length;

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Idol of Oblivion: refused with no token this turn; once Woe Strider's Goat arrives, it draws.
  await load();
  let before = await handSize();
  await activate('Idol of Oblivion', '/Draw a card/');
  await cdp.until(`return window.__chuckle.state.logHistory.some(l=>/Activate only if you created a token this turn/.test(l))||document.body.textContent.includes('Activate only if you created a token this turn');`, 5000, 'the refusal');
  let s = await state();
  assert.equal(s.playerHand.length, before, 'no card drawn');
  assert.ok(!s.playerBattlefield.find(c => c.name === 'Idol of Oblivion').tapped, 'the Idol stayed untapped');
  await cdp.evaluate(`window.__chuckle.do.cast('Woe Strider');`);
  await progress(`s.playerBattlefield.some(c=>c.isToken)`, 'the Goat', 40000);
  before = await handSize();
  await activate('Idol of Oblivion', '/Draw a card/');
  await progress(`s.playerHand.length===${before + 1}`, 'the Idol to draw');
  s = await state();
  assert.ok(s.playerBattlefield.find(c => c.name === 'Idol of Oblivion').tapped, 'the Idol tapped');
  console.log("PASS: Idol of Oblivion — refused with no token this turn, then draws once Woe Strider's Goat has arrived.");

  // 2. Bonders' Enclave: refused beside a 2/2, draws beside a 4/4.
  await load({ player: { ...base.player, battlefield: ["Bonders' Enclave", 'Swamp', 'Swamp', 'Swamp', 'Grizzly Bears'], hand: [] } });
  before = await handSize();
  await activate("Bonders' Enclave", '/Draw a card/');
  await cdp.until(`return window.__chuckle.state.logHistory.some(l=>/power 4 or greater/.test(l))||document.body.textContent.includes('power 4 or greater');`, 5000, 'the refusal');
  assert.equal(await handSize(), before, 'no card drawn beside a 2/2');
  await load({ player: { ...base.player, battlefield: ["Bonders' Enclave", 'Swamp', 'Swamp', 'Swamp', 'Goldspan Dragon'], hand: [] } });
  before = await handSize();
  await activate("Bonders' Enclave", '/Draw a card/');
  await progress(`s.playerHand.length===${before + 1}`, 'the Enclave to draw');
  console.log("PASS: Bonders' Enclave — refused beside a 2/2, draws beside a 4/4.");

  // 3. Minas Tirith: refused before combat; in the second main phase of a turn that attacked with two creatures, it draws.
  // The attack itself is the engine's declareAttackers (unit-tested to count the attackers); the table's four-seat
  // combat with a human attacker stalls in the declare-blockers step in this harness (recorded separately), so the
  // after-combat half is loaded with the turn's count stated on the scenario, exactly as a played turn would carry it.
  await load({ player: { ...base.player, battlefield: ['Minas Tirith', 'Plains', 'Plains', 'Grizzly Bears', 'Loyal Apprentice'], hand: [] } });
  before = await handSize();
  await activate('Minas Tirith', '/Draw a card/');
  await cdp.until(`return window.__chuckle.state.logHistory.some(l=>/attacked with 2 or more creatures/.test(l))||document.body.textContent.includes('attacked with 2 or more creatures');`, 5000, 'the refusal');
  assert.equal(await handSize(), before, 'no card drawn before combat');
  await load({ phase: 'main2', attackedWithThisTurn: { player: 2 }, player: { ...base.player, battlefield: ['Minas Tirith', 'Plains', 'Plains', { name: 'Grizzly Bears', tapped: true }, { name: 'Loyal Apprentice', tapped: true }], hand: [] } });
  s = await state();
  assert.equal(s.attackedWithThisTurn?.player, 2, 'the scenario states the turn attacked with two');
  before = await handSize();
  await activate('Minas Tirith', '/Draw a card/');
  await progress(`s.playerHand.length===${before + 1}`, 'Minas Tirith to draw');
  console.log('PASS: Minas Tirith — refused before combat, draws in the second main phase of a turn that attacked with two creatures.');

  // 4. Sensei's Divining Top: the tap draws a card and puts the Top on top of its owner's library.
  await load({ player: { ...base.player, battlefield: ["Sensei's Divining Top", 'Swamp'], hand: [], library: ['Forest', 'Mountain', 'Island'] } });
  before = await handSize();
  await activate("Sensei's Divining Top", '/Draw a card, then put/');
  await progress(`s.playerHand.length===${before + 1}&&!s.stack.length`, 'the Top to draw');
  s = await state();
  assert.deepEqual(s.playerHand.map(c => c.name), ['Forest']);
  assert.equal(s.playerLibrary[0].name, "Sensei's Divining Top", 'the Top is on top of the library');
  assert.ok(!s.playerBattlefield.some(c => c.name === "Sensei's Divining Top"), 'the Top left the battlefield');
  console.log("PASS: Sensei's Divining Top — the tap draws a card and puts the Top on top of its owner's library.");
} finally { cdp.close(); }
