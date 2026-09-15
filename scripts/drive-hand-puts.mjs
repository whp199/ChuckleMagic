// scripts/drive-hand-puts.mjs — hand-to-battlefield puts (EDHREC cluster 59)
// through the REAL table. The human activates Sneak Attack, picks Colossal
// Dreadmaw from the hand pick, attacks with it at once, and loses it to the
// delayed sacrifice at the end step; declines the pick on a second activation;
// Elvish Piper's put enters with neither rider. Then the practice seat
// activates its own Sneak Attack on its turn, attacks, and sacrifices.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const fixture = async (rel) => JSON.parse(await readFile(new URL(rel, import.meta.url), 'utf8')).cards;
const precons = await fixture('../src/engine/__tests__/fixtures/included-precons.json');
const cluster = await fixture('../src/engine/__tests__/fixtures/edhrec-hand-puts.json');
const base = JSON.parse(await readFile(new URL('../scenarios/hand-puts.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...cluster]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });
const SNEAK = 'Sneak Attack', MAW = 'Colossal Dreadmaw', BEARS = 'Grizzly Bears', PIPER = 'Elvish Piper';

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
const prompt = (kind, extra = 'true') => cdp.until(`const p=window.__chuckle.do.prompt();return !!p&&p.kind===${JSON.stringify(kind)}&&(${extra});`, 15000, kind);
const settle = () => progress('!s.stack.length&&!p', 'the stack to empty', 60000);
const maw = (s, seat) => s[seat + 'Battlefield'].find(c => c.name === MAW);

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. The human activates Sneak Attack and picks the Dreadmaw from the hand pick.
  await load();
  await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(SNEAK)});`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.isAbility&&/Sneak Attack/.test(i.card.name));`, 10000, 'the ability on the stack');
  let s = await state();
  assert.equal(s.playerBattlefield.filter(c => c.tapped).length, 1, 'the {R} was paid from one Mountain');
  await progress(`p&&p.kind==='cardPick'&&p.source===${JSON.stringify(SNEAK)}`, 'the hand pick');
  const pick = await cdp.evaluate('return window.__chuckle.do.prompt();');
  assert.deepEqual(pick.candidates.sort(), [MAW, BEARS].sort(), 'the pick offers the creature cards');
  assert.equal(pick.min, 0, 'declining is an answer');
  assert.match(pick.label, /with haste — sacrifice it at the beginning of the next end step/);
  await cdp.evaluate(`window.__chuckle.do.pickCards(${JSON.stringify(MAW)});`);
  await settle();
  s = await state();
  let m = maw(s, 'player');
  assert.ok(m && m.putHaste === true && typeof m.putId === 'string', 'the Dreadmaw entered with the put stamps');
  assert.ok(s.delayedDepartures.some(d => d.action === 'sacrifice' && d.putId === m.putId && d.cardId === m.instanceId), 'the sacrifice is recorded');
  assert.ok(s.logHistory.some(l => /\[Put\] "Colossal Dreadmaw" was put onto the battlefield by "Sneak Attack" — it has haste and its controller sacrifices it at the beginning of the next end step/.test(l)));
  assert.ok(!s.logHistory.some(l => /\[Enactor\]/.test(l)), 'no enactor fallback');
  console.log('PASS: the human activates Sneak Attack, picks the Dreadmaw from the hand pick, and it enters with haste and a recorded end-step sacrifice.');

  // 2. It attacks Jace at once (haste), and is sacrificed at the beginning of the end step.
  await progress(`s.currentPhase==='declareAttackers'&&s.priorityPlayer==='player'`, 'the attack step');
  await cdp.evaluate(`window.__chuckle.do.attack(${JSON.stringify(MAW)},'ai2');`);
  await cdp.evaluate('window.__chuckle.do.confirmAttackers();');
  await progress(`s.combatDamageComplete&&!s.stack.length&&!p`, 'combat damage', 60000);
  s = await state();
  assert.equal(s.ai2Life, 34, 'Jace took 6 from the hasty Dreadmaw');
  await progress(`s.playerGraveyard.some(c=>c.name===${JSON.stringify(MAW)})||s.activePlayer!=='player'`, 'the end step', 60000);
  s = await state();
  assert.ok(!maw(s, 'player') && s.playerGraveyard.some(c => c.name === MAW), 'the Dreadmaw was sacrificed');
  assert.ok(s.logHistory.some(l => /\[Put\] "Colossal Dreadmaw" is sacrificed at the beginning of the end step — "Sneak Attack" put it onto the battlefield/.test(l)), 'by the delayed trigger');
  assert.equal(s.delayedDepartures.length, 0, 'the record is consumed');
  console.log('PASS: the Dreadmaw attacks with haste and is sacrificed at the beginning of the end step.');

  // 3. Declining the pick keeps the hand; Elvish Piper's put carries neither rider.
  await load({ player: { ...base.player, battlefield: [SNEAK, PIPER, 'Mountain', 'Forest'] } });
  await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(SNEAK)});`);
  await progress(`p&&p.kind==='cardPick'&&p.source===${JSON.stringify(SNEAK)}`, 'the hand pick again');
  await cdp.evaluate('window.__chuckle.do.declinePick();');
  await settle();
  s = await state();
  assert.equal(s.playerHand.length, 2, 'the hand is untouched');
  assert.ok(s.logHistory.some(l => /"Sneak Attack": PLAYER declines to choose a card/.test(l)), 'the decline is logged');
  await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(PIPER)});`);
  await progress(`p&&p.kind==='cardPick'&&p.source===${JSON.stringify(PIPER)}`, "the Piper's hand pick");
  const piperPick = await cdp.evaluate('return window.__chuckle.do.prompt();');
  assert.doesNotMatch(piperPick.label, /haste|sacrifice/);
  await cdp.evaluate(`window.__chuckle.do.pickCards(${JSON.stringify(MAW)});`);
  await settle();
  s = await state();
  m = maw(s, 'player');
  assert.ok(m && !m.putHaste && !m.putId && m.summoningSickness === true, 'the Piper put enters sick, with neither rider');
  assert.ok(s.playerBattlefield.find(c => c.name === PIPER).tapped, 'the Piper tapped');
  assert.equal((s.delayedDepartures || []).length, 0, 'no departure recorded');
  console.log("PASS: declining Sneak Attack's pick keeps the hand; Elvish Piper's put enters with neither rider.");

  // 4. The practice seat activates its own Sneak Attack on its turn, attacks, and sacrifices at its end step.
  await load({ phase: 'end', activePlayer: 'player', priority: 'player',
    player: { ...base.player, battlefield: ['Mountain'], hand: [] },
    ai: { ...base.ai, battlefield: [SNEAK, 'Mountain', 'Mountain'], hand: [MAW] } });
  const startLines = (await state()).logHistory.length;
  await progress(`s.aiGraveyard.some(c=>c.name===${JSON.stringify(MAW)})||s.activePlayer==='ai2'`, 'the AI turn', 90000);
  s = await state();
  const turnLog = s.logHistory.slice(startLines);
  assert.ok(turnLog.some(l => /AI activates "Sneak Attack"/.test(l)), 'the AI activated Sneak Attack:\n' + turnLog.join('\n'));
  assert.ok(turnLog.some(l => /\[Resolve\] "Sneak Attack": AI puts "Colossal Dreadmaw" from hand onto the battlefield/.test(l)), 'and put the Dreadmaw');
  assert.ok(turnLog.some(l => /\[Put\] "Colossal Dreadmaw" was put onto the battlefield by "Sneak Attack" — it has haste/.test(l)), 'with haste');
  assert.ok(turnLog.some(l => /Colossal Dreadmaw.*attack|attacks with.*Colossal Dreadmaw|declares.*Colossal Dreadmaw/i.test(l)), 'it attacked:\n' + turnLog.join('\n'));
  assert.ok(turnLog.some(l => /\[Put\] "Colossal Dreadmaw" is sacrificed at the beginning of the end step/.test(l)) && !maw(s, 'ai') && s.aiGraveyard.some(c => c.name === MAW), 'and it was sacrificed at the end step');
  assert.ok(!turnLog.some(l => /\[Enactor\]|\[Validator\]/.test(l)), 'no fallback, no refusal:\n' + turnLog.filter(l => /\[Enactor\]|\[Validator\]/.test(l)).join('\n'));
  console.log('PASS: the practice seat activates Sneak Attack on its own turn, attacks with the hasty Dreadmaw, and sacrifices it at its end step.');
} finally { cdp.close(); }
