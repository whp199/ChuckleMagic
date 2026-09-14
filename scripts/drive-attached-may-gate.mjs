// scripts/drive-attached-may-gate.mjs — the may-gate on an attachment's
// trigger through the REAL table: an AI seat's Grizzly Bears wearing
// Curiosity attacks an empty board, the "you may draw a card" trigger stacks
// on its combat damage and is answered at the rung (the AI draws), with no
// enactor fallback; the human's Curiosity asks through the may-gate prompt
// and draws on accept. Measured before the fix in the four-seat practice
// pod: the trigger stacked and fell to the enactor, which drew nothing.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const fixture = async (rel) => JSON.parse(await readFile(new URL(rel, import.meta.url), 'utf8')).cards;
const precons = await fixture('../src/engine/__tests__/fixtures/included-precons.json');
const cluster = await fixture('../src/engine/__tests__/fixtures/edhrec-attached-may-gate.json');
const base = JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...cluster]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const empty = { library: Array(12).fill('Forest') };
const load = async (over) => {
  const result = await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...base, name: 'attached-may-gate', player: empty, ai: empty, ai2: empty, ai3: empty, ...over })});`);
  assert.equal(result.ok, true);
};
// Advance while nothing is asked: pass with a stack, step without one; stop on `condition`.
const progress = (condition, label, timeout = 60000) => cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();
  if(${condition})return true;
  if(p||document.querySelector('[role="dialog"]'))return false;
  if(s.priorityPlayer==='player'){ if(s.stack.length) window.__chuckle.do.pass(); else window.__chuckle.do.nextStep(); }
  return false;`, timeout, label);
const STACKED = /\[Trigger\] Curiosity damage trigger\(s\) go on the Stack\./;
const RESOLVED = /\[Ability\/Trigger\] "Curiosity Damage Trigger" resolves/;

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. The AI seat's turn: its enchanted Bears attack and the rung draws for it.
  await load({ phase: 'end', activePlayer: 'player', priority: 'player',
    ai: { ...empty, battlefield: ['Grizzly Bears', { name: 'Curiosity', attachedToName: 'Grizzly Bears' }, 'Forest', 'Forest'] } });
  const before = await state();
  assert.equal(before.aiBattlefield.find(c => c.name === 'Curiosity').attachedTo, before.aiBattlefield.find(c => c.name === 'Grizzly Bears').instanceId, 'the Aura is attached');
  const startLines = before.logHistory.length;
  // Hand the turn to the AI and let its whole turn run; stop once the trigger resolved or the turn came back.
  await progress(`s.logHistory.slice(${startLines}).some(l=>${RESOLVED}.test(l))||(s.activePlayer==='player'&&s.turnNumber>${before.turnNumber})`, 'the AI turn with the Curiosity trigger', 90000);
  let s = await state();
  const turnLog = s.logHistory.slice(startLines);
  const stackedAt = turnLog.findIndex(l => STACKED.test(l));
  assert.ok(stackedAt >= 0, 'the Curiosity trigger stacked on the Bears\' combat damage:\n' + turnLog.join('\n'));
  assert.ok(turnLog.some(l => RESOLVED.test(l)), 'the trigger resolved');
  assert.ok(!turnLog.some(l => /\[Enactor\]/.test(l)), 'no enactor fallback:\n' + turnLog.filter(l => /\[Enactor\]/.test(l)).join('\n'));
  const drawsAfter = turnLog.slice(stackedAt).filter(l => /^AI draws a card\./.test(l)).length;
  assert.ok(drawsAfter >= 1, 'the AI drew for Curiosity after the trigger stacked:\n' + turnLog.slice(stackedAt).join('\n'));
  const victim = ['player', 'ai2', 'ai3'].find(id => s[id + 'Life'] < 40);
  assert.ok(victim, 'someone took the Bears\' damage');
  console.log(`PASS: the AI's Curiosity trigger stacked on Grizzly Bears' combat damage to ${victim}, resolved at the rung with a draw and no enactor fallback.`);

  // 2. The human's Curiosity: the may-gate prompt asks, and accepting draws.
  // Combat is driven by the controls (the blockers step waits for "AI
  // Declare Blockers", the damage for "Pass to Damage").
  const combat = (condition, label) => cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();
    if(${condition})return true;
    if(p||document.querySelector('[role="dialog"]'))return false;
    const buttons=[...document.querySelectorAll('button:not(:disabled)')];
    const b=buttons.find(b=>/^(Pass to Damage|Resolve Damage)/.test(b.textContent.trim()))||buttons.find(b=>/^AI Declare Blockers$/.test(b.textContent.trim()));
    if(b){b.click();return false;}
    if(s.priorityPlayer==='player'){ if(s.stack.length) window.__chuckle.do.pass(); else window.__chuckle.do.nextStep(); }
    return false;`, 30000, label);
  await load({ phase: 'main1', activePlayer: 'player', priority: 'player',
    player: { ...empty, battlefield: ['Grizzly Bears', { name: 'Curiosity', attachedToName: 'Grizzly Bears' }] } });
  s = await state();
  const handBefore = s.playerHand.length;
  await progress(`s.currentPhase==='declareAttackers'&&s.priorityPlayer==='player'`, 'the attack step');
  await cdp.evaluate(`window.__chuckle.do.attack('Grizzly Bears','ai2');`);
  await cdp.evaluate('window.__chuckle.do.confirmAttackers();');
  await combat(`p&&p.kind==='mayGate'&&p.source==='Curiosity'`, 'the Curiosity may-gate prompt');
  const prompt = await cdp.evaluate('return window.__chuckle.do.prompt();');
  assert.equal(prompt.kind, 'mayGate');
  assert.match(prompt.effect, /draw a card/i);
  await cdp.evaluate(`window.__chuckle.do.chooseModes(0);`);
  await combat('!s.stack.length&&!p&&s.combatDamageComplete', 'the accepted draw to land');
  s = await state();
  assert.equal(s.playerHand.length, handBefore + 1, 'the human drew on accept');
  assert.equal(s.ai2Life, 38, 'the Bears connected');
  assert.ok(!s.logHistory.some(l => /\[Enactor\].*Curiosity/.test(l)), 'no enactor fallback for the human either');
  console.log('PASS: the human\'s Curiosity asks through the may-gate prompt on the Bears\' combat damage and draws on accept.');
} finally { cdp.close(); }
