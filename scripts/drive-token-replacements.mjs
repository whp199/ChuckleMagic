// scripts/drive-token-replacements.mjs — the token-creation replacements
// through the REAL controls at four seats: Woe Strider's Goat arrives beside
// a Food under Peregrin Took and as three Goats under Ojer Taq; Giant Growth
// on Goldspan Dragon mints two Treasures under Xorn, and a Clue, a Food and a
// Treasure under Academy Manufactor.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const fixture = async (rel) => JSON.parse(await readFile(new URL(rel, import.meta.url), 'utf8')).cards;
const precons = await fixture('../src/engine/__tests__/fixtures/included-precons.json');
const cluster = await fixture('../src/engine/__tests__/fixtures/edhrec-token-replacements.json');
const granted = await fixture('../src/engine/__tests__/fixtures/edhrec-granted-mana.json');
const tax = await fixture('../src/engine/__tests__/fixtures/edhrec-counter-tax.json');
const base = JSON.parse(await readFile(new URL('../scenarios/token-replacements.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }) };
for (const c of [...precons, ...cluster, ...granted, ...tax]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const tokens = (s) => (s.playerBattlefield || []).filter(c => c.isToken).map(c => c.name.replace(/ Token$/, '')).sort();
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
const settle = () => progress('!s.stack.length&&!p', 'the stack to empty');

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Peregrin Took: Woe Strider's Goat arrives beside a Food.
  await load();
  await cdp.evaluate(`window.__chuckle.do.cast('Woe Strider');`);
  await progress(`s.playerBattlefield.filter(c=>c.isToken).length>=2`, 'the Goat and the Food', 40000);
  let s = await state();
  assert.deepEqual(tokens(s), ['Food', 'Goat']);
  assert.match(logs(s), /\[Replacement\] "Peregrin Took": an additional Food token is created beside them\./);
  console.log("PASS: Peregrin Took — Woe Strider's Goat arrives beside a Food.");

  // 2. Ojer Taq: three Goats instead of one.
  await load({ player: { ...base.player, battlefield: ['Ojer Taq, Deepest Foundation // Temple of Civilization', 'Swamp', 'Swamp', 'Swamp'] } });
  await cdp.evaluate(`window.__chuckle.do.cast('Woe Strider');`);
  await progress(`s.playerBattlefield.filter(c=>c.isToken).length>=3`, 'three Goats', 40000);
  s = await state();
  assert.deepEqual(tokens(s), ['Goat', 'Goat', 'Goat']);
  assert.match(logs(s), /\[Replacement\] "Ojer Taq[^"]*": 1 token becomes 3\./);
  console.log("PASS: Ojer Taq — Woe Strider's one Goat is three.");

  // 3. Xorn: Giant Growth on Goldspan Dragon mints two Treasures.
  const dragonBoard = (keeper) => ({ player: { ...base.player, battlefield: [keeper, 'Goldspan Dragon', 'Forest'], hand: ['Giant Growth'] } });
  const growTheDragon = async () => {
    await cdp.evaluate(`window.__chuckle.do.cast('Giant Growth');`);
    await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting'||window.__chuckle.state.stack.some(i=>i.card.name==='Giant Growth');`, 10000, 'the Giant Growth target prompt');
    if (!await cdp.evaluate(`return window.__chuckle.state.stack.some(i=>i.card.name==='Giant Growth');`)) await cdp.evaluate(`window.__chuckle.do.target('Goldspan Dragon','player');`);
    await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Giant Growth');`, 10000, 'Giant Growth on the stack');
    await settle();
    return state();
  };
  await load(dragonBoard('Xorn'));
  s = await growTheDragon();
  assert.deepEqual(tokens(s), ['Treasure', 'Treasure']);
  assert.match(logs(s), /\[Replacement\] "Xorn": 1 token becomes 2\./);
  console.log('PASS: Xorn — Goldspan Dragon targeted by Giant Growth mints two Treasures.');

  // 4. Academy Manufactor: the same Treasure becomes a Clue, a Food and a Treasure.
  await load(dragonBoard('Academy Manufactor'));
  s = await growTheDragon();
  assert.deepEqual(tokens(s), ['Clue', 'Food', 'Treasure']);
  assert.match(logs(s), /\[Replacement\] "Academy Manufactor": 1 ".*" token becomes that many Clue, Food and Treasure tokens instead\./);
  console.log('PASS: Academy Manufactor — the Treasure becomes a Clue, a Food and a Treasure.');
} finally { cdp.close(); }
