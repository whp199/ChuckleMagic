// scripts/drive-protection-color.mjs — protection from a chosen colour and
// the Equipment protections through the REAL controls. The human's Mother of
// Runes is aimed at Grizzly Bears through click-to-target, the colour prompt
// takes Red, and Lightning Bolt's picker (opened as the spell resolves) no
// longer offers the Bears; Sejiri Shelter gives the Bears green and
// the red Bolt still may target it; Commander's Plate on the Bears under a
// red-white commander keeps the green Rancor off it while the Bolt may target
// it; Sword of Feast and Famine keeps the Rancor off and lets the Bolt through.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const fixture = async (rel) => JSON.parse(await readFile(new URL(rel, import.meta.url), 'utf8')).cards;
const precons = await fixture('../src/engine/__tests__/fixtures/included-precons.json');
const cluster = await fixture('../src/engine/__tests__/fixtures/edhrec-protection-color.json');
const earlier = await fixture('../src/engine/__tests__/fixtures/edhrec-cast-permissions.json');
const base = JSON.parse(await readFile(new URL('../scenarios/protection-color.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...cluster, ...earlier]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const prompt = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.do.prompt() || null));');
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
const clickButton = (re) => cdp.evaluate(`const b=[...document.querySelectorAll('[role="dialog"] button:not(:disabled), button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();`);
// "Target creature you control" opens the click-to-target mode (prompt kind
// 'targeting'), answered by name; "any target" opens the zone-target dialog
// (prompt kind 'zoneTarget') with its candidate list, its Confirm and Cancel.
const aim = async (name, side = 'player') => {
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`, 10000, 'the click-to-target mode');
  await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(name)}, ${JSON.stringify(side)});`);
};
// A human's "any target" spell announces its target as it RESOLVES, through
// the chooseOne decision whose labels are the legal targets ("Deal 3 to …"):
// the wait passes priority until that question is asked. A protected creature
// is simply absent from the labels.
const picker = () => progress(`p&&p.kind==='chooseOne'&&p.source==='Lightning Bolt'`, 'the Bolt decision').then(prompt);
const offersBears = (p) => (p.labels || []).some(l => /Grizzly Bears/.test(l));
const decide = async (label) => {
  await clickButton(`/^${label}$/`);
  await clickButton('/^Resolve \\(1 \\/ 1\\)/');
  await settle();
};
const boltTheOpponent = async () => {
  const before = (await state()).aiLife;
  await decide('Deal 3 to Chandra');
  assert.equal((await state()).aiLife, before - 3, 'the Bolt hit the opponent instead');
};
// The colour prompt: the chooseOne dialog with the five colours as buttons.
// The aimed ability or spell sits on the stack with the human holding
// priority, so the wait passes priority until the question is asked.
const chooseColor = async (label) => {
  await progress(`p&&p.kind==='chooseOne'&&p.labels?.includes(${JSON.stringify(label)})`, 'the colour prompt');
  await clickButton(`/^${label}$/`);
  await clickButton('/^Resolve \\(1 \\/ 1\\)/');
};
const bears = (s) => s.playerBattlefield.find(c => c.name === 'Grizzly Bears');
// The green Aura in click-to-target mode: the protected Bears is refused with the rules line, the Sorcerer takes it.
const rancorRefusedOnBears = async () => {
  await cdp.evaluate(`window.__chuckle.do.cast('Rancor');`);
  await aim('Grizzly Bears');
  await cdp.until(`return window.__chuckle.state.logHistory.some(l=>/"Grizzly Bears" has protection from "Rancor" and can't be targeted by it/.test(l));`, 5000, 'the protection refusal');
  const still = await prompt();
  assert.equal(still?.kind, 'targeting', 'the Aura is still looking for a target');
  await cdp.evaluate(`window.__chuckle.do.target('Prodigal Sorcerer', 'player');`);
  // The cast commits on React's next render; wait for the card to leave the hand before settling.
  await cdp.until(`return !window.__chuckle.state.playerHand.some(c=>c.name==='Rancor');`, 10000, 'Rancor to leave the hand');
  await settle();
  const s = await state();
  assert.equal(s.playerBattlefield.find(c => c.name === 'Rancor')?.attachedTo, s.playerBattlefield.find(c => c.name === 'Prodigal Sorcerer').instanceId, 'the Aura landed on the Sorcerer instead');
};
const player = (over) => ({ player: { ...base.player, ...over } });

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Mother of Runes: aimed at the Bears, Red chosen, the Bolt's picker no longer offers the Bears.
  await load(player({ battlefield: [...base.player.battlefield, 'Mother of Runes', 'Grizzly Bears'], hand: ['Lightning Bolt'] }));
  await cdp.evaluate(`window.__chuckle.do.activate('Mother of Runes');`);
  await aim('Grizzly Bears');
  await chooseColor('Red');
  await settle();
  let s = await state();
  assert.deepEqual(bears(s).tempProtection, ['red'], 'the Bears has protection from red');
  assert.match(logs(s), /"Mother of Runes": PLAYER chooses “Red”/);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Mother of Runes').tapped, true, 'the Mother tapped');
  await cdp.evaluate(`window.__chuckle.do.cast('Lightning Bolt');`);
  let p = await picker();
  assert.ok(!offersBears(p), 'the red Bolt cannot be aimed at the protected Bears');
  assert.ok(p.labels.includes('Deal 3 to "Mother of Runes"'), 'the Mother is still a legal target');
  await decide('Deal 3 to "Mother of Runes"');
  s = await state();
  assert.ok(s.playerGraveyard.some(c => c.name === 'Mother of Runes'), 'the Bolt took the Mother instead');
  assert.ok(bears(s), 'the Bears is untouched');
  console.log("PASS: Mother of Runes — the colour prompt takes Red and the red Bolt's picker no longer offers the Bears.");

  // 2. Sejiri Shelter: Green chosen; the red Bolt still may target the Bears.
  await load(player({ battlefield: [...base.player.battlefield, 'Grizzly Bears'], hand: ['Sejiri Shelter', 'Lightning Bolt'] }));
  await cdp.evaluate(`window.__chuckle.do.cast('Sejiri Shelter');`);
  await aim('Grizzly Bears');
  await chooseColor('Green');
  await settle();
  s = await state();
  assert.deepEqual(bears(s).tempProtection, ['green'], 'the Bears has protection from green');
  assert.ok(s.playerGraveyard.some(c => c.name === 'Sejiri Shelter'), 'the instant resolved');
  await cdp.evaluate(`window.__chuckle.do.cast('Lightning Bolt');`);
  p = await picker();
  assert.ok(offersBears(p), 'a red source may still target a green-protected creature');
  await boltTheOpponent();
  console.log('PASS: Sejiri Shelter — the colour prompt takes Green and the red Bolt may still target the Bears.');

  // 3. Commander's Plate under a red-white commander: the green Rancor is kept off the Bears, the red Bolt is not.
  await load(player({ battlefield: [...base.player.battlefield, 'Grizzly Bears', 'Prodigal Sorcerer', { name: "Commander's Plate", attachedToName: 'Grizzly Bears' }], hand: ['Rancor', 'Lightning Bolt'] }));
  s = await state();
  assert.equal(s.playerBattlefield.find(c => c.name === "Commander's Plate").attachedToName, 'Grizzly Bears');
  await rancorRefusedOnBears();
  await cdp.evaluate(`window.__chuckle.do.cast('Lightning Bolt');`);
  p = await picker();
  assert.ok(offersBears(p), 'a red source, inside the commander identity, may target it');
  await boltTheOpponent();
  console.log("PASS: Commander's Plate — protection from the colours outside the red-white identity keeps the green Rancor off the Bears and lets the red Bolt through.");

  // 4. Sword of Feast and Famine: protection from black and from green keeps the Rancor off and lets the Bolt through.
  await load(player({ battlefield: [...base.player.battlefield, 'Grizzly Bears', 'Prodigal Sorcerer', { name: 'Sword of Feast and Famine', attachedToName: 'Grizzly Bears' }], hand: ['Rancor', 'Lightning Bolt'] }));
  await rancorRefusedOnBears();
  await cdp.evaluate(`window.__chuckle.do.cast('Lightning Bolt');`);
  p = await picker();
  assert.ok(offersBears(p), 'the red Bolt may target it');
  await boltTheOpponent();
  console.log('PASS: Sword of Feast and Famine — the granted protection keeps the green Rancor off the Bears and lets the red Bolt through.');
} finally { cdp.close(); }
