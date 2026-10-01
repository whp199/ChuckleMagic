// scripts/drive-dash.mjs — dash and Ragavan's trigger (EDHREC cluster 58)
// through the REAL table. The human casts Ragavan, Nimble Pilferer for its
// dash cost from the evoke-style prompt, attacks Jace with haste, the trigger
// mints a Treasure and exiles Jace's top card with a cast window the human
// uses to Bolt Jace, and at the end step Ragavan returns to the human's hand.
// Then the practice seat dashes its own Ragavan on its turn, attacks, and
// gets it back at its end step.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const fixture = async (rel) => JSON.parse(await readFile(new URL(rel, import.meta.url), 'utf8')).cards;
const precons = await fixture('../src/engine/__tests__/fixtures/included-precons.json');
const cluster = await fixture('../src/engine/__tests__/fixtures/edhrec-dash.json');
const base = JSON.parse(await readFile(new URL('../scenarios/dash.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...cluster]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });
const RAGAVAN = 'Ragavan, Nimble Pilferer';

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load = async (over = {}) => {
  const result = await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...base, ...over })});`);
  assert.equal(result.ok, true);
};
// Advance while nothing is asked: pass with a stack, step without one; combat through its controls; stop on `condition`.
const progress = (condition, label, timeout = 30000) => cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();
  if(${condition})return true;
  if(p||document.querySelector('[role="dialog"]'))return false;
  const buttons=[...document.querySelectorAll('button:not(:disabled)')];
  const b=buttons.find(b=>/^(Pass to Damage|Resolve Damage)/.test(b.textContent.trim()))||buttons.find(b=>/^AI Declare Blockers$/.test(b.textContent.trim()));
  if(b){b.click();return false;}
  if(s.priorityPlayer==='player'){ if(s.stack.length) window.__chuckle.do.pass(); else window.__chuckle.do.nextStep(); }
  return false;`, timeout, label);
const settle = () => progress('!s.stack.length&&!p', 'the stack to empty', 60000);
const ragavan = (s, seat) => s[seat + 'Battlefield'].find(c => c.name === RAGAVAN);

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. The human dashes Ragavan from the prompt.
  await load();
  await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(RAGAVAN)});`);
  await cdp.until(`const p=window.__chuckle.do.prompt();return p&&p.kind==='evokeChoice'&&p.keyword==='dash';`, 10000, 'the dash prompt');
  const labels = await cdp.evaluate(`return [...document.querySelectorAll('button:not(:disabled)')].map(b=>b.textContent.trim());`);
  assert.ok(labels.some(l => /^Dash /.test(l)) && labels.includes('Cast normally'), 'the prompt offers Dash and Cast normally: ' + labels.join(' | '));
  await cdp.evaluate(`window.__chuckle.do.chooseModes(0);`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(RAGAVAN)});`, 5000, 'Ragavan on the stack');
  let s = await state();
  assert.equal(s.stack.at(-1).card.dashed, true);
  assert.ok(s.logHistory.some(l => /PLAYER casts "Ragavan, Nimble Pilferer" onto the Stack \[Dash\]/.test(l)), 'the cast line says [Dash]');
  await settle();
  s = await state();
  let r = ragavan(s, 'player');
  assert.ok(r && r.dashHaste === true && r.summoningSickness === true, 'Ragavan entered with haste');
  assert.equal(s.playerBattlefield.filter(c => c.tapped).length, 2, 'the dash cost {1}{R} was paid');
  assert.ok(s.delayedDepartures.some(d => d.action === 'hand' && d.cardId === r.instanceId), 'the return is recorded');
  console.log('PASS: the human casts Ragavan for its dash cost from the prompt; it has haste and its return is recorded.');

  // 2. It attacks Jace at once; the trigger mints a Treasure and exiles Jace's Bolt, which the human casts at Jace.
  await progress(`s.currentPhase==='declareAttackers'&&s.priorityPlayer==='player'`, 'the attack step');
  await cdp.evaluate(`window.__chuckle.do.attack(${JSON.stringify(RAGAVAN)},'ai2');`);
  await cdp.evaluate('window.__chuckle.do.confirmAttackers();');
  await progress(`s.combatDamageComplete&&!s.stack.length&&!p`, 'combat damage and the trigger', 60000);
  s = await state();
  assert.equal(s.ai2Life, 38, 'Jace took 2');
  assert.ok(s.playerBattlefield.some(c => c.isToken && /Treasure/.test(c.name)), 'a Treasure was minted');
  const bolt = s.ai2Exile.find(c => c.name === 'Lightning Bolt');
  assert.ok(bolt && bolt.castPermission?.by === 'player', 'Jace\'s Bolt is exiled with the human\'s cast window');
  assert.ok(s.logHistory.some(l => /\[Trigger\] "Ragavan, Nimble Pilferer": PLAYER exiles the top card of AI2's library and may cast it this turn/.test(l)));
  assert.ok(!s.logHistory.some(l => /\[Enactor\]/.test(l)), 'no enactor fallback');
  // The exiled Bolt is offered in the human's hand tray (ghost entries) — cast it at Jace.
  await cdp.evaluate(`window.__chuckle.do.cast('Lightning Bolt');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Lightning Bolt')||!!window.__chuckle.do.prompt();`, 10000, 'the Bolt cast');
  // "Any target" opens the zone picker with the seats as candidates: aim at Jace.
  await cdp.until(`const p=window.__chuckle.do.prompt();return p&&p.kind==='zoneTarget'&&p.card==='Lightning Bolt';`, 10000, 'the Bolt\'s target picker');
  await cdp.evaluate(`window.__chuckle.do.zoneTarget('AI2');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Lightning Bolt');`, 10000, 'the Bolt on the stack');
  await progress(`!s.stack.length&&!p&&s.ai2Life<38`, 'the Bolt to resolve', 30000);
  s = await state();
  assert.equal(s.ai2Life, 35, 'the exiled Bolt hit Jace for 3');
  console.log('PASS: Ragavan attacks with haste, mints a Treasure and exiles Jace\'s top card; the human casts that Bolt from Jace\'s exile.');

  // 3. At the end step Ragavan returns to the human's hand.
  await progress(`s.playerHand.some(c=>c.name===${JSON.stringify(RAGAVAN)})||s.activePlayer!=='player'`, 'the end step', 60000);
  s = await state();
  assert.ok(!ragavan(s, 'player') && s.playerHand.some(c => c.name === RAGAVAN), 'Ragavan is back in hand');
  assert.ok(s.logHistory.some(l => /\[Dash\] "Ragavan, Nimble Pilferer" returns to its owner's hand/.test(l)));
  console.log('PASS: the dashed Ragavan returns to the human\'s hand at the beginning of the end step.');

  // 4. The practice seat dashes its own Ragavan on its turn.
  await load({ phase: 'end', activePlayer: 'player', priority: 'player',
    player: { ...base.player, hand: [] },
    ai: { ...base.ai, hand: [RAGAVAN], battlefield: ['Mountain', 'Mountain'] } });
  const startLines = (await state()).logHistory.length;
  await progress(`s.logHistory.slice(${startLines}).some(l=>/\\[Dash\\] "Ragavan, Nimble Pilferer" returns to its owner's hand/.test(l))||s.activePlayer==='ai2'`, 'the AI turn', 90000);
  s = await state();
  const turnLog = s.logHistory.slice(startLines);
  assert.ok(turnLog.some(l => /AI casts "Ragavan, Nimble Pilferer"/.test(l)), 'the AI cast Ragavan:\n' + turnLog.join('\n'));
  assert.ok(turnLog.some(l => /\[Dash\] "Ragavan, Nimble Pilferer" was cast for its dash cost/.test(l)), 'for its dash cost');
  assert.ok(turnLog.some(l => /\[Trigger\] "Ragavan, Nimble Pilferer": AI exiles the top card of .*'s library/.test(l)), 'it connected and the trigger resolved at the rung:\n' + turnLog.join('\n'));
  assert.ok(turnLog.some(l => /\[Dash\] "Ragavan, Nimble Pilferer" returns to its owner's hand/.test(l)), 'and it returned at the end step');
  assert.ok(!ragavan(s, 'ai') && s.aiHand.some(c => c.name === RAGAVAN));
  assert.ok(!turnLog.some(l => /\[Enactor\]|\[Validator\]/.test(l)) && !(s.devRefusals||[]).length, 'no fallback, no refusal:\n' + [...turnLog.filter(l => /\[Enactor\]|\[Validator\]/.test(l)), ...(s.devRefusals||[])].join('\n'));
  console.log('PASS: the practice seat dashes Ragavan on its own turn, attacks, exiles the damaged player\'s top card, and takes Ragavan back at its end step.');
} finally { cdp.close(); }
