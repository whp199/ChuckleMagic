// scripts/drive-piru-ransom.mjs — the human's Piru, the Volatile at its
// upkeep ransom, through the REAL controls: the pay-gate prompt with the
// sacrifice as its decline arm, the paid path, the declined path and its
// death sweep with last-known lifelink, the unaffordable path that declines
// itself, and the sweep under an opponent's "can't gain life".
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const precons = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json', import.meta.url), 'utf8')).cards;
const deckD = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/deck-d-ransom.json', import.meta.url), 'utf8')).cards;
const base = JSON.parse(await readFile(new URL('../scenarios/piru-ransom.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...deckD]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const PIRU = 'Piru, the Volatile';
const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load = async (over = {}) => {
  const result = await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...base, ...over })});`);
  assert.equal(result.ok, true);
};
// Walk the table: while nothing is asked, pass priority when the stack is the player's to pass and
// advance a step when it is the player's empty-stack priority; stop when `condition` holds.
const progress = (condition, label, timeout = 30000) => cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();
  if(${condition})return true;
  if(p)return false;
  if(s.priorityPlayer==='player'){ if(s.stack.length) window.__chuckle.do.pass(); else window.__chuckle.do.nextStep(); }
  return false;`, timeout, label);
const ransomPrompt = () => progress("p?.kind==='payGate'&&/Piru/.test(p.source||'')", 'the ransom prompt');
// The pay-gate is the shared ModalChoiceModal: select the option, then confirm — two browser calls, so React commits the selection between them.
const clickOption = async (re) => {
  const label = await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('option missing: ${re}');b.click();return b.textContent.trim();`);
  await cdp.until(`return !![...document.querySelectorAll('button:not(:disabled)')].find(b=>/^Resolve [(]/.test(b.textContent.trim()));`, 5000, 'the confirm control');
  await cdp.evaluate(`[...document.querySelectorAll('button:not(:disabled)')].find(b=>/^Resolve [(]/.test(b.textContent.trim())).click();`);
  return label;
};
const settled = () => progress('!s.stack.length&&!p&&(s.activePlayer!=="player"||s.currentPhase!=="upkeep")', 'the stack to empty and the turn to move on');
const names = (s, key) => s[key].map(c => c.name);
const tapped = (s, key) => s[key].filter(c => c.tapped).map(c => c.name).sort();
const logs = (s) => s.logHistory.join('\n');

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. The prompt: the trigger stacks on the player's upkeep, resolves into the pay-gate, and the decline arm is the sacrifice.
  await load();
  await ransomPrompt();
  let s = await state();
  assert.equal(s.stack.length, 0, 'the pay-gate pops the trigger before asking');
  const labels = await cdp.evaluate(`return [...document.querySelectorAll('button')].map(b=>b.textContent.trim()).filter(t=>/^Pay: |^Sacrifice /.test(t));`);
  assert.deepEqual(labels, ['Pay: pay {R}{W}{B}', `Sacrifice ${PIRU}`]);
  console.log('PASS: The upkeep ransom opens the pay-gate on the human\'s upkeep with "Pay: pay {R}{W}{B}" and "Sacrifice Piru, the Volatile".');

  // 2. Paying keeps Piru and taps exactly the three lands.
  assert.equal(await clickOption('/^Pay: /'), 'Pay: pay {R}{W}{B}');
  await settled();
  s = await state();
  assert.ok(names(s, 'playerBattlefield').includes(PIRU));
  assert.deepEqual(tapped(s, 'playerBattlefield'), ['Mountain', 'Plains', 'Swamp']);
  assert.equal(s.playerGraveyard.length, 0);
  assert.match(logs(s), /\[Pay-gate\] PLAYER pays \{R\}\{W\}\{B\} for "Piru, the Volatile"\./);
  console.log('PASS: Paying taps Mountain, Plains and Swamp and Piru stays on the battlefield.');

  // 3. Declining sacrifices Piru; its death trigger stacks, offers a response window, and sweeps every nonlegendary creature for 7 with last-known lifelink.
  await load();
  await ransomPrompt();
  assert.equal(await clickOption('/^Sacrifice Piru/'), `Sacrifice ${PIRU}`);
  await cdp.until(`const s=window.__chuckle.state;return s.playerGraveyard.some(c=>c.name===${JSON.stringify(PIRU)})&&s.stack.some(i=>i.card.isTrigger&&/Piru/.test(i.card.name));`, 10000, 'the death trigger on the stack');
  s = await state();
  assert.deepEqual(tapped(s, 'playerBattlefield'), [], 'declining pays nothing');
  assert.match(logs(s), /\[Pay-gate\] "Piru, the Volatile": PLAYER declines \(pay \{R\}\{W\}\{B\}\)\./);
  await settled();
  s = await state();
  assert.deepEqual(names(s, 'playerBattlefield').sort(), ['Gonti, Lord of Luxury', 'Mountain', 'Plains', 'Swamp'], 'the legend survives, Dream Pillager does not');
  assert.deepEqual(names(s, 'aiBattlefield'), [], 'the opponent\'s Fiend of the Shadows is swept');
  assert.equal(s.playerLife, 54, 'two hits of 7, each with Piru\'s last known lifelink');
  assert.match(logs(s), /PLAYER gains 7 life from "Piru, the Volatile"'s lifelink\./);
  console.log('PASS: Declining sacrifices Piru; the stacked death trigger deals 7 to each nonlegendary creature and Piru\'s last known lifelink gains 14.');

  // 4. Unaffordable: no lands, no prompt — the gate declines itself and the sacrifice lands.
  await load({ player: { ...base.player, battlefield: [PIRU, 'Gonti, Lord of Luxury'] } });
  await progress(`s.playerGraveyard.some(c=>c.name===${JSON.stringify(PIRU)})`, 'the unaffordable ransom to sacrifice Piru');
  s = await state();
  assert.equal(await cdp.evaluate('return window.__chuckle.do.prompt()?.kind||null;'), null, 'no prompt for a gate with one legal answer');
  assert.match(logs(s), /\[Pay-gate\] "Piru, the Volatile": PLAYER cannot pay \{R\}\{W\}\{B\} — declined\./);
  await settled();
  s = await state();
  assert.deepEqual(names(s, 'playerBattlefield'), ['Gonti, Lord of Luxury']);
  assert.deepEqual(names(s, 'aiBattlefield'), []);
  console.log('PASS: With no mana the ransom declines itself, Piru is sacrificed, and the sweep still resolves.');

  // 5. Under an opponent's Erebos (legendary, outside the sweep) the damage lands and the lifelink gains nothing.
  await load({ ai: { ...base.ai, battlefield: ['Fiend of the Shadows', 'Erebos, God of the Dead'] } });
  await ransomPrompt();
  await clickOption('/^Sacrifice Piru/');
  await settled();
  s = await state();
  assert.deepEqual(names(s, 'aiBattlefield'), ['Erebos, God of the Dead']);
  assert.equal(s.playerLife, 40, 'no life gained under "Your opponents can\'t gain life."');
  assert.match(logs(s), /PLAYER can't gain life \("Erebos, God of the Dead"\) — "Piru, the Volatile"'s lifelink gains nothing\./);
  console.log('PASS: Under Erebos the sweep still kills, and Piru\'s lifelink gains nothing; the log names Erebos.');
} finally { cdp.close(); }
