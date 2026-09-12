// scripts/drive-mana-entry.mjs — reflected mana, the entering flier's haste,
// a stripped "you may" and the mandatory wheel through the REAL controls.
// The human's Reflecting Pool, beside one Forest, taps for the green that
// Forest could produce and the pair pays for Grizzly Bears; Serra Angel
// enters with haste under Dragon Tempest; Soul's Attendant asks the human on
// the Bears entering and the human takes the life; at two seats Wheel of
// Fortune makes both players discard their hands and draw seven.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const fixture = async (rel) => JSON.parse(await readFile(new URL(rel, import.meta.url), 'utf8')).cards;
const precons = await fixture('../src/engine/__tests__/fixtures/included-precons.json');
const cluster = await fixture('../src/engine/__tests__/fixtures/edhrec-mana-entry.json');
const earlier = await fixture('../src/engine/__tests__/fixtures/edhrec-cast-permissions.json');
const base = JSON.parse(await readFile(new URL('../scenarios/mana-entry.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...cluster, ...earlier]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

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
const clickButton = (re) => cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();`);
const cast = async (name) => {
  await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);
  await cdp.until(`return !window.__chuckle.state.playerHand.some(c=>c.name===${JSON.stringify(name)});`, 10000, `${name} to leave the hand`);
};
const player = (over) => ({ player: { ...base.player, ...over } });
const ai = (over) => ({ ai: { ...base.ai, ...over } });
const twoSeats = { seats: [{ id: 'player', kind: 'human' }, { id: 'ai', kind: 'ai', personaId: 'chandra' }] };

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Reflecting Pool: beside one Forest, the Pool and the Forest pay {1}{G} for the Bears.
  await load(player({ battlefield: ['Forest', 'Reflecting Pool'], hand: ['Grizzly Bears'] }));
  await cast('Grizzly Bears'); await settle();
  let s = await state();
  assert.ok(s.playerBattlefield.some(c => c.name === 'Grizzly Bears'), 'the Bears was cast');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Reflecting Pool').tapped, true, 'the Pool was tapped for mana');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Forest').tapped, true, 'the Forest was tapped for mana');
  assert.match(logs(s), /\[Mana\] PLAYER taps .*"Reflecting Pool"/);
  console.log('PASS: Reflecting Pool — beside one Forest it taps for the green the Forest could produce, and the pair pays for the Bears.');

  // 2. Dragon Tempest: Serra Angel enters with haste.
  await load(player({ battlefield: [...base.player.battlefield, 'Dragon Tempest'], hand: ['Serra Angel'] }));
  await cast('Serra Angel'); await settle();
  s = await state();
  const angel = s.playerBattlefield.find(c => c.name === 'Serra Angel');
  assert.ok(angel, 'the Angel entered');
  assert.ok((angel.tempGrants || []).includes('haste'), 'the flier has haste until end of turn');
  console.log('PASS: Dragon Tempest — the entering flier gains haste.');

  // 3. Soul's Attendant: the human is asked on the Bears entering and takes the life.
  await load(player({ battlefield: [...base.player.battlefield, "Soul's Attendant"], hand: ['Grizzly Bears'] }));
  s = await state(); const life = s.playerLife;
  await cast('Grizzly Bears');
  // The may-gate prompt: its effect text is the "take" button, then Resolve.
  await progress(`p&&p.kind==='mayGate'&&p.source==="Soul's Attendant"`, "the Attendant's question", 30000);
  await cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>/gain 1 life/i.test(b.textContent));if(!b)throw Error('take button missing');b.click();`);
  await clickButton('/^Resolve \\(1 \\/ 1\\)/');
  await settle();
  s = await state();
  assert.equal(s.playerLife, life + 1, 'the human took the life');
  assert.ok(s.playerBattlefield.some(c => c.name === 'Grizzly Bears'));
  console.log("PASS: Soul's Attendant — another creature entering asks the human, who gains 1 life.");

  // 4. Wheel of Fortune at two seats: both players discard their hands and draw seven.
  const eight = ['Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest'];
  await load({ ...twoSeats, ...player({ battlefield: ['Mountain', 'Mountain', 'Mountain'], hand: ['Wheel of Fortune', 'Forest', 'Forest'], library: eight }), ...ai({ hand: ['Mountain', 'Mountain'], library: eight }) });
  await cast('Wheel of Fortune'); await settle();
  s = await state();
  assert.equal(s.playerHand.length, 7, 'the human discarded two and drew seven');
  assert.equal(s.aiHand.length, 7, 'the opponent discarded two and drew seven');
  assert.equal(s.playerLibrary.length, 1);
  assert.equal(s.aiLibrary.length, 1);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Wheel of Fortune'), 'the sorcery was filed');
  assert.match(logs(s), /\[Choice\] PLAYER discards their hand and draws 7 for "Wheel of Fortune"/);
  assert.match(logs(s), /\[Choice\] AI discards their hand and draws 7 for "Wheel of Fortune"/);
  console.log('PASS: Wheel of Fortune — every player discards their hand and draws seven, nobody asked.');
} finally { cdp.close(); }
