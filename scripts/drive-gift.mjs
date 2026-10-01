// scripts/drive-gift.mjs — gift (EDHREC cluster 57) through the REAL table.
// The human casts Into the Flood Maw: the gift prompt opens before targeting,
// a promise to the third seat lets the spell aim at Jace's Sol Ring, and
// on resolution Liliana has a tapped Fish before the Study is bounced; the
// same spell cast with no gift refuses the Study. Dawn's Truce with no gift
// gives the human and its permanents hexproof; promised, the permanents are
// indestructible too and the promised seat drew first. Then the practice seat
// casts its own Into the Flood Maw on its turn with a promise of its own.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const fixture = async (rel) => JSON.parse(await readFile(new URL(rel, import.meta.url), 'utf8')).cards;
const precons = await fixture('../src/engine/__tests__/fixtures/included-precons.json');
const cluster = await fixture('../src/engine/__tests__/fixtures/edhrec-gift.json');
const base = JSON.parse(await readFile(new URL('../scenarios/gift.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...cluster]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const prompt = () => cdp.evaluate('return window.__chuckle.do.prompt();');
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
const waitPrompt = (kind, source) => cdp.until(`const p=window.__chuckle.do.prompt();return p&&p.kind===${JSON.stringify(kind)}&&(!${JSON.stringify(source)}||p.source===${JSON.stringify(source)});`, 10000, `the ${kind} prompt`);
const buttons = () => cdp.evaluate(`return [...document.querySelectorAll('button:not(:disabled)')].map(b=>b.textContent.trim());`);

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Into the Flood Maw, promised to Liliana: the prompt opens first, then the Study is a legal target.
  await load();
  await cdp.evaluate(`window.__chuckle.do.cast('Into the Flood Maw');`);
  await waitPrompt('giftChoice', 'Into the Flood Maw');
  let p = await prompt();
  assert.equal(p.gift, 'tapped fish');
  assert.deepEqual([...p.recipients].sort(), ['ai', 'ai2', 'ai3']);
  const labels = await buttons();
  assert.ok(labels.some(l => /^Promise to /.test(l)) && labels.includes('No gift'), 'the prompt offers each opponent and no gift: ' + labels.join(' | '));
  await cdp.evaluate(`window.__chuckle.do.chooseModes(${p.recipients.indexOf('ai3') + 1});`);
  await waitPrompt('targeting', null);
  p = await prompt();
  assert.match(String(p.card || p.source || ''), /Into the Flood Maw/);
  await cdp.evaluate(`window.__chuckle.do.target('Sol Ring','ai2');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Into the Flood Maw');`, 5000, 'the spell on the stack');
  let s = await state();
  assert.equal(s.stack.at(-1).card.giftPromised, 'ai3');
  // A capture with the promised spell on the stack keeps the promise.
  const saved = await cdp.evaluate(`return window.__chuckle.do.capture('gift on the stack');`);
  assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok, true);
  s = await state();
  assert.equal(s.stack.at(-1).card.giftPromised, 'ai3', 'the promise survives capture and load');
  await settle();
  s = await state();
  assert.deepEqual(s.ai2Battlefield.map(c => c.name), []);
  assert.deepEqual(s.ai2Hand.map(c => c.name), ['Sol Ring']);
  const fish = s.ai3Battlefield.find(c => c.isToken);
  assert.ok(fish && fish.tapped && /Fish/.test(fish.name), 'Liliana has a tapped Fish');
  const gift = s.logHistory.findIndex(l => /\[Gift\] "Into the Flood Maw": PLAYER promised AI3 a gift/.test(l));
  assert.ok(gift > -1, 'the gift line');
  assert.ok(s.logHistory.findIndex((l, i) => i > gift && /Sol Ring/.test(l) && /hand/i.test(l)) > gift, 'the Fish before the bounce');
  assert.ok(!s.logHistory.some(l => /\[Enactor\]/.test(l)), 'no enactor fallback');
  console.log('PASS: the human promises Into the Flood Maw\'s gift to Liliana before targeting, aims at Jace\'s Sol Ring, and the tapped Fish lands before the bounce; the promise survives capture.');

  // 2. No gift: the Study is not a legal target; Grizzly Bears would be.
  await load({ ai2: { ...base.ai2, battlefield: ['Sol Ring', 'Grizzly Bears'] } });
  await cdp.evaluate(`window.__chuckle.do.cast('Into the Flood Maw');`);
  await waitPrompt('giftChoice', 'Into the Flood Maw');
  await cdp.evaluate(`window.__chuckle.do.chooseModes(0);`);
  await waitPrompt('targeting', null);
  let refused = null;
  try { await cdp.evaluate(`window.__chuckle.do.target('Sol Ring','ai2');`); } catch (err) { refused = err; }
  s = await state();
  assert.ok(!s.stack.some(i => i.card.name === 'Into the Flood Maw'), 'the Study was not accepted as a target' + (refused ? '' : ' (silently ignored)'));
  await cdp.evaluate(`window.__chuckle.do.target('Grizzly Bears','ai2');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Into the Flood Maw');`, 5000, 'the spell on the stack');
  await settle();
  s = await state();
  assert.deepEqual(s.ai2Battlefield.map(c => c.name), ['Sol Ring']);
  assert.deepEqual(s.ai2Hand.map(c => c.name), ['Grizzly Bears']);
  assert.ok(!s.logHistory.some(l => /\[Gift\]/.test(l)));
  console.log('PASS: with no gift the Sol Ring is refused and the Bears are bounced, and nobody receives a Fish.');

  // 3. Dawn's Truce, no gift: hexproof for the human and its permanents.
  await load();
  await cdp.evaluate(`window.__chuckle.do.cast("Dawn's Truce");`);
  await waitPrompt('giftChoice', "Dawn's Truce");
  await cdp.evaluate(`window.__chuckle.do.chooseModes(0);`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==="Dawn's Truce");`, 5000, 'the Truce on the stack');
  await settle();
  s = await state();
  assert.ok(s.playerBattlefield.every(c => (c.tempGrants || []).includes('hexproof')), 'every permanent has hexproof');
  assert.ok(s.playerBattlefield.every(c => !(c.tempGrants || []).includes('indestructible')));
  assert.ok(s.playerProtection?.player?.hexproof === true, 'the human is hexproof');
  assert.ok(s.logHistory.some(l => /\[Protection\] PLAYER has hexproof until end of turn \(Dawn's Truce\)\./.test(l)));
  // The AI's Bolt cannot aim at the human this turn: the player is missing from its legal seats.
  const seats = await cdp.evaluate(`const {legalPlayerTargets}=await import('/src/engine/playerProtection.js');const s=window.__chuckle.state;return {ai:legalPlayerTargets(s,'ai'),own:legalPlayerTargets(s,'player')};`);
  assert.ok(!seats.ai.includes('player') && seats.own.includes('player'));
  // The sweep at the end of the turn clears it.
  await progress(`s.activePlayer!=='player'`, 'the turn to pass');
  s = await state();
  assert.ok(!s.playerProtection?.player?.hexproof, 'hexproof lapsed with the turn');
  console.log('PASS: Dawn\'s Truce with no gift — the human and its permanents have hexproof until the turn ends.');

  // 4. Dawn's Truce promised to Chandra: Chandra draws first, and the permanents are indestructible too.
  await load();
  const before = (await state()).aiHand.length;
  await cdp.evaluate(`window.__chuckle.do.cast("Dawn's Truce");`);
  await waitPrompt('giftChoice', "Dawn's Truce");
  p = await prompt();
  await cdp.evaluate(`window.__chuckle.do.chooseModes(${p.recipients.indexOf('ai') + 1});`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==="Dawn's Truce");`, 5000, 'the Truce on the stack');
  await settle();
  s = await state();
  assert.equal(s.aiHand.length, before + 1, 'Chandra drew');
  assert.ok(s.playerBattlefield.every(c => (c.tempGrants || []).includes('hexproof') && (c.tempGrants || []).includes('indestructible')));
  assert.ok(s.logHistory.some(l => /\[Gift\] "Dawn's Truce": PLAYER promised AI a gift/.test(l)));
  console.log('PASS: Dawn\'s Truce promised to Chandra — she draws first, and the human\'s permanents are hexproof and indestructible.');

  // 5. The practice seat's own promise: Chandra's Into the Flood Maw on her turn.
  await load({ phase: 'end', activePlayer: 'player', priority: 'player',
    // No creature anywhere: only the promise unlocks a target (Jace's Sol Ring).
    player: { ...base.player, hand: [], battlefield: ['Island', 'Island', 'Plains', 'Plains'] },
    ai: { ...base.ai, hand: ['Into the Flood Maw'], battlefield: ['Island', 'Island'] } });
  const startLines = (await state()).logHistory.length;
  await progress(`s.logHistory.slice(${startLines}).some(l=>/\\[Gift\\] "Into the Flood Maw": AI promised/.test(l))&&!s.stack.length||(s.activePlayer==='ai2')`, 'the AI turn', 60000);
  s = await state();
  const turnLog = s.logHistory.slice(startLines);
  const aiGift = turnLog.find(l => /\[Gift\] "Into the Flood Maw": AI promised (PLAYER|AI3) a gift/.test(l));
  assert.ok(aiGift, 'the practice seat promised its gift to a seat that does not control the Study:\n' + turnLog.join('\n'));
  assert.deepEqual(s.ai2Battlefield.map(c => c.name), [], 'the Study was bounced');
  assert.ok(!turnLog.some(l => /\[Enactor\]|\[Validator\]/.test(l)) && !(s.devRefusals||[]).length, 'no fallback, no refusal:\n' + [...turnLog.filter(l => /\[Enactor\]|\[Validator\]/.test(l)), ...(s.devRefusals||[])].join('\n'));
  console.log(`PASS: the practice seat casts Into the Flood Maw with its own promise (${aiGift.match(/promised (\w+)/)[1]}) and bounces the Sol Ring.`);
} finally { cdp.close(); }
