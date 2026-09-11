// scripts/drive-granted-mana.mjs — quoted mana abilities granted by a static
// ("Creatures you control have '{T}: Add one mana of any color.'", Cryptolith
// Rite) through the REAL controls at four seats. The human has no lands at
// all and casts Grizzly Bears by tapping two creatures for {1}{G}; then on the
// practice opponent's turn its own Cryptolith Rite lets it cast its Grizzly
// Bears off its creatures the same way, with the payment in the log.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const precons = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json', import.meta.url), 'utf8')).cards;
const cluster = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-granted-mana.json', import.meta.url), 'utf8')).cards;
const base = JSON.parse(await readFile(new URL('../scenarios/granted-mana.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }) };
for (const c of [...precons, ...cluster]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const names = (cards) => (cards || []).map(c => c.name).sort();
const tappedCreatures = (cards) => (cards || []).filter(c => c.tapped && /Creature/.test(c.typeLine || '')).map(c => c.name).sort();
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

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. The human, with no lands, casts Grizzly Bears by tapping two creatures under Cryptolith Rite.
  await load();
  let s = await state();
  assert.deepEqual(s.playerBattlefield.filter(c => /Land/.test(c.typeLine || '')), [], 'the human has no lands');
  await cdp.evaluate(`window.__chuckle.do.cast('Grizzly Bears');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Grizzly Bears'&&i.controller==='player');`, 10000, 'Grizzly Bears on the stack');
  s = await state();
  assert.deepEqual(tappedCreatures(s.playerBattlefield), ['Grizzly Bears', 'Grizzly Bears'], 'both creatures tapped for mana');
  assert.match(logs(s), /\[Mana\] PLAYER taps "Grizzly Bears", "Grizzly Bears" to pay \{1\}\{G\}\./);
  await progress(`!s.stack.length&&s.playerBattlefield.filter(c=>c.name==='Grizzly Bears').length===3`, 'the Bears to resolve');
  s = await state();
  assert.equal(s.playerBattlefield.filter(c => c.name === 'Grizzly Bears').length, 3);
  console.log('PASS: Cryptolith Rite — with no lands the human casts Grizzly Bears by tapping two creatures for {1}{G}.');

  // 2. The practice opponent's turn: its own Cryptolith Rite pays for its Grizzly Bears off its creatures.
  await load();
  await progress(`s.activePlayer==='ai'&&s.aiBattlefield.filter(c=>c.name==='Grizzly Bears').length===3`, "the opponent's Bears to land", 90000);
  s = await state();
  assert.equal(s.aiBattlefield.filter(c => c.name === 'Grizzly Bears').length, 3, 'the opponent cast its Bears');
  assert.match(logs(s), /\[Mana\] AI taps "Grizzly Bears", "Grizzly Bears" to pay \{1\}\{G\}\./);
  assert.deepEqual(names(s.aiBattlefield.filter(c => /Land/.test(c.typeLine || ''))), [], 'the opponent had no lands either');
  console.log('PASS: Cryptolith Rite — the practice opponent casts its Grizzly Bears off two creatures under its own Rite.');
} finally { cdp.close(); }
