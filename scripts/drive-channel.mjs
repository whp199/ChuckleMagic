// scripts/drive-channel.mjs — Channel and the from-hand activations through
// the REAL controls at four seats: the hand card's own button, the targeting
// prompt, and the mana the legendary discount leaves. Otawara bounces the
// human's chosen opposing creature for {2}{U} with one legendary creature out
// (printed {3}{U}); Sokenzan makes two hasty Spirits with nothing to aim;
// Simian Spirit Guide's exile from the hand adds {R} to the pool.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const precons = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json', import.meta.url), 'utf8')).cards;
const cluster = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-channel.json', import.meta.url), 'utf8')).cards;
const base = JSON.parse(await readFile(new URL('../scenarios/channel.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...cluster]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const names = (cards) => (cards || []).map(c => c.name).sort();
const load = async (over = {}) => {
  const result = await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...base, ...over })});`);
  assert.equal(result.ok, true);
};
const progress = (condition, label, timeout = 30000) => cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();
  if(${condition})return true;
  if(p||document.querySelector('[role="dialog"]'))return false;
  if(s.priorityPlayer==='player'){ if(s.stack.length) window.__chuckle.do.pass(); else window.__chuckle.do.nextStep(); }
  return false;`, timeout, label);
// The REAL control: the hand card's own button. The card's action menu opens
// on the card's own click (a seeded record has no image, so the card is the
// `.mtg-card-container` whose text holds the name), and the button is found
// by the instance id the fan renders it with.
const clickHandButton = async (cardName) => {
  const id = await cdp.evaluate(`return window.__chuckle.state.playerHand.find(c=>c.name===${JSON.stringify(cardName)})?.instanceId;`);
  assert.ok(id, `${cardName} is in hand`);
  await cdp.until(`return [...document.querySelectorAll('.mtg-card-container')].some(c=>c.textContent.includes(${JSON.stringify(cardName)}));`, 5000, `the hand card ${cardName}`);
  await cdp.evaluate(`[...document.querySelectorAll('.mtg-card-container')].find(c=>c.textContent.includes(${JSON.stringify(cardName)})).click();`);
  await cdp.until(`return !!document.getElementById('btn-cycle-${id}');`, 5000, `the hand button for ${cardName}`);
  // The menu swallows one click inside 250 ms of opening (its double-click
  // guard, 0.7.5 U2), so the button is pressed after that window.
  await new Promise(resolve => setTimeout(resolve, 350));
  const title = await cdp.evaluate(`const b=document.getElementById('btn-cycle-${id}');const t=b.getAttribute('title');b.click();return t;`);
  return title;
};
const logs = (s) => s.logHistory.join('\n');

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Otawara: the hand button says Channel, the discount makes it {2}{U} with Feldon of the Third Path out, the human aims it, the creature returns to its owner's hand.
  await load();
  const title = await clickHandButton('Otawara, Soaring City');
  assert.match(title, /^Channel — /, `the button names the ability: ${title}`);
  await cdp.until(`const p=window.__chuckle.do.prompt();return p&&p.kind==='targeting';`, 10000, 'the targeting prompt');
  await cdp.evaluate(`window.__chuckle.do.target('Audacious Reshapers', 'ai');`);
  await progress('!s.stack.length&&!p&&s.aiHand.some(c=>c.name==="Audacious Reshapers")', 'the bounce to resolve');
  let s = await state();
  assert.deepEqual(names(s.aiBattlefield), []);
  assert.deepEqual(names(s.aiHand), ['Audacious Reshapers']);
  assert.deepEqual(names(s.playerGraveyard), ['Otawara, Soaring City'], 'the land was discarded as the cost');
  assert.deepEqual(names(s.playerHand), []);
  // {2}{U} was paid from a pool of exactly {U}{C}{C}: nothing left, nothing tapped.
  assert.equal((s.playerManaPool.U || 0) + (s.playerManaPool.C || 0), 0, `the discounted {2}{U} emptied the pool: ${JSON.stringify(s.playerManaPool)}`);
  assert.match(logs(s), /Otawara, Soaring City/);
  console.log('PASS: Otawara — the hand button channels it for {2}{U} with one legendary creature out, the human aims it, and the opposing creature returns to its owner\'s hand.');

  // 2. Sokenzan: nothing to aim; two 1/1 Spirits arrive with haste.
  await load({ player: { ...base.player, hand: ['Sokenzan, Crucible of Defiance'], mana: { R: 1, C: 2 } } });
  await clickHandButton('Sokenzan, Crucible of Defiance');
  await progress('!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.isToken).length===2', 'the Spirits to arrive');
  s = await state();
  const spirits = s.playerBattlefield.filter(c => c.isToken);
  assert.equal(spirits.length, 2);
  spirits.forEach(t => { assert.equal(`${t.power}/${t.toughness}`, '1/1'); assert.equal(t.haste, true, 'haste for the turn'); assert.deepEqual(t.tempGrants, ['haste']); });
  assert.deepEqual(names(s.playerGraveyard), ['Sokenzan, Crucible of Defiance']);
  console.log('PASS: Sokenzan — channeled from the hand with nothing to aim, two 1/1 Spirit tokens arrive with haste for the turn.');

  // 3. Simian Spirit Guide: the hand button exiles it and {R} lands in the pool, no stack.
  await load({ player: { ...base.player, hand: ['Simian Spirit Guide'], mana: {} } });
  const guideTitle = await clickHandButton('Simian Spirit Guide');
  assert.match(guideTitle, /^Exile for mana — /, guideTitle);
  await cdp.until(`const s=window.__chuckle.state;return (s.playerManaPool.R||0)===1&&s.playerExile.some(c=>c.name==='Simian Spirit Guide');`, 10000, 'the mana');
  s = await state();
  assert.deepEqual(names(s.playerHand), []);
  assert.equal(s.stack.length, 0, 'a mana ability never uses the stack');
  assert.match(logs(s), /\[Mana ability\] PLAYER activates "Simian Spirit Guide"/);
  console.log('PASS: Simian Spirit Guide — exiled from the hand by its button, {R} in the pool, nothing on the stack.');
} finally { cdp.close(); }
