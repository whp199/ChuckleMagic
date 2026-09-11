// scripts/drive-change-target.mjs — the change-the-target rung through the
// REAL controls at four seats. The practice opponent casts Feed the Swarm at
// the human's best creature; the human casts Bolt Bend at it through the
// stack picker (paying {R}, the 4-power discount), and when Bolt Bend
// resolves the new-target modal sends it at another opponent's creature —
// "an opponent controls" is read from the caster's side, so the caster's own
// creature is never offered. Then Imp's Mischief does the same and costs the
// human the spell's mana value in life.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const precons = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json', import.meta.url), 'utf8')).cards;
const cluster = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-change-target.json', import.meta.url), 'utf8')).cards;
const base = JSON.parse(await readFile(new URL('../scenarios/change-target.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...cluster]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const names = (cards) => (cards || []).map(c => c.name).sort();
const load = async (over = {}) => {
  const result = await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...base, ...over })});`);
  assert.equal(result.ok, true);
};
const DIALOG_HAS = (text) => `[...document.querySelectorAll('[role="dialog"]')].some(d=>d.textContent.includes(${JSON.stringify(text)}))`;
// Advance while nothing is asked: pass with a stack, step without one; stop on `condition`.
const progress = (condition, label, timeout = 30000) => cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();
  if(${condition})return true;
  if(p||document.querySelector('[role="dialog"]'))return false;
  if(s.priorityPlayer==='player'){ if(s.stack.length) window.__chuckle.do.pass(); else window.__chuckle.do.nextStep(); }
  return false;`, timeout, label);
const clickButton = async (re) => cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
// The shared ModalChoiceModal: select an option, then Resolve — two calls so React commits the selection.
const chooseMode = async (re) => { await clickButton(re); await cdp.until(`return !![...document.querySelectorAll('button:not(:disabled)')].find(b=>/^Resolve [(]/.test(b.textContent.trim()));`, 5000, 'Resolve'); await clickButton('/^Resolve [(]/'); };
// The stack picker (the zone-target CostChoiceModal): a seeded record has no image, so the
// candidate is the `.mtg-card-container` whose text holds the name, under its pointer wrapper.
const pickFromDialog = async (cardName) => {
  const containers = `[...document.querySelectorAll('[role="dialog"] .mtg-card-container')].filter(c=>c.textContent.includes(${JSON.stringify(cardName)}))`;
  await cdp.until(`return ${containers}.length>0;`, 10000, `the picker offering ${cardName}`);
  await cdp.evaluate(`const el=${containers}[0];let w=el;while(w&&!(w.getAttribute('style')||'').includes('cursor: pointer')&&w.getAttribute('role')!=='button')w=w.parentElement;(w||el).click();`);
};
const logs = (s) => s.logHistory.join('\n');
// The opponent's turn: its Feed the Swarm lands on the stack aimed at the human's creature, and the human holds priority.
const awaitRemoval = async () => {
  await progress(`s.stack.some(i=>i.card.name==='Feed the Swarm')&&s.priorityPlayer==='player'`, "the opponent's Feed the Swarm on the stack", 60000);
  const s = await state();
  const removal = s.stack.find(i => i.card.name === 'Feed the Swarm');
  assert.equal(removal.controller, 'ai');
  assert.ok(s.playerBattlefield.some(c => c.instanceId === removal.targetCardId), 'Feed the Swarm aims at one of the human\'s creatures');
  return removal;
};

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Bolt Bend: cast at Feed the Swarm through the stack picker for {R}, then the new-target modal sends Feed the Swarm at the opponent's own creature.
  await load();
  const removal = await awaitRemoval();
  const victim = (await state()).playerBattlefield.find(c => c.instanceId === removal.targetCardId).name;
  await cdp.evaluate(`window.__chuckle.do.cast('Bolt Bend');`);
  await cdp.until(`return ${DIALOG_HAS('On the stack')}||window.__chuckle.state.stack.some(i=>i.card.name==='Bolt Bend');`, 10000, 'the stack picker or the cast');
  if (await cdp.evaluate(`return ${DIALOG_HAS('On the stack')};`)) { await pickFromDialog('Feed the Swarm'); await clickButton('/^Confirm/'); }
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Bolt Bend');`, 10000, 'Bolt Bend on the stack');
  let s = await state();
  assert.equal(s.stack.find(i => i.card.name === 'Bolt Bend').targetCardId, removal.instanceId, 'Bolt Bend targets Feed the Swarm');
  // The 4-power discount left {R} to pay: one Mountain tapped, the Swamps untouched.
  assert.deepEqual(s.playerBattlefield.filter(c => /^(Mountain|Swamp)$/.test(c.name) && c.tapped).map(c => c.name), ['Mountain']);
  assert.match(logs(s), /\[Mana\] PLAYER taps "Mountain" to pay \{R\}\./);
  await progress(`p&&p.kind==='resolutionChoice'&&/Bolt Bend/.test(p.sourceCardName||'')`, 'the new-target modal');
  await chooseMode('/Dark-Dweller Oracle/');
  await progress('!s.stack.length&&!p', 'Feed the Swarm to resolve at its new target');
  s = await state();
  assert.deepEqual(names(s.aiGraveyard), ['Feed the Swarm']);
  assert.deepEqual(names(s.ai3Graveyard), ['Dark-Dweller Oracle'], "the other opponent's creature died instead");
  assert.ok(names(s.aiBattlefield).includes('Audacious Reshapers'), "the caster's own creature was never a legal new target");
  assert.ok(names(s.playerBattlefield).includes(victim), `${victim} survived`);
  assert.deepEqual(names(s.playerGraveyard), ['Bolt Bend']);
  assert.match(logs(s), /\[Redirect\] "Bolt Bend" changes target 1 of "Feed the Swarm" from ".*" to "Dark-Dweller Oracle"\./);
  console.log(`PASS: Bolt Bend — cast at the opponent's Feed the Swarm through the stack picker for {R}; the new-target modal sends it at another opponent's creature, which dies while ${victim} lives.`);

  // 2. Imp's Mischief: the same redirect, and the human loses Feed the Swarm's mana value in life.
  await load({ player: { ...base.player, hand: ["Imp's Mischief"] } });
  const removal2 = await awaitRemoval();
  await cdp.evaluate(`window.__chuckle.do.cast("Imp's Mischief");`);
  await cdp.until(`return ${DIALOG_HAS('On the stack')}||window.__chuckle.state.stack.some(i=>i.card.name==="Imp's Mischief");`, 10000, 'the stack picker or the cast');
  if (await cdp.evaluate(`return ${DIALOG_HAS('On the stack')};`)) { await pickFromDialog('Feed the Swarm'); await clickButton('/^Confirm/'); }
  await progress(`p&&p.kind==='resolutionChoice'&&/Imp's Mischief/.test(p.sourceCardName||'')`, 'the new-target modal');
  await chooseMode('/Dark-Dweller Oracle/');
  await progress('!s.stack.length&&!p', 'Feed the Swarm to resolve at its new target');
  s = await state();
  assert.equal(s.playerLife, 38, "Feed the Swarm's mana value, 2, paid in life");
  assert.deepEqual(names(s.aiGraveyard), ['Feed the Swarm']);
  assert.deepEqual(names(s.ai3Graveyard), ['Dark-Dweller Oracle']);
  assert.ok(s.playerBattlefield.some(c => c.instanceId === removal2.targetCardId), 'the original target survived');
  console.log("PASS: Imp's Mischief — the same redirect, and the human loses 2 life for Feed the Swarm's mana value.");
} finally { cdp.close(); }
