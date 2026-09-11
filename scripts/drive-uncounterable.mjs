// scripts/drive-uncounterable.mjs — the "can't be countered" statics through
// the REAL controls at four seats. The practice opponent holds two
// Counterspells with Islands. With Rhythm of the Wild out, the human's
// creature spell resolves past it (the opponent does not spend a counter on
// a shielded spell); Mistrise Village's activation shields the human's next
// spell; a creature cast with no shield is countered.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const precons = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json', import.meta.url), 'utf8')).cards;
const cluster = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-uncounterable.json', import.meta.url), 'utf8')).cards;
const base = JSON.parse(await readFile(new URL('../scenarios/uncounterable.json', import.meta.url), 'utf8'));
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
const logs = (s) => s.logHistory.join('\n');
const castAndSettle = async (name) => {
  await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)});`, 10000, `${name} on the stack`);
  await progress('!s.stack.length&&!p', `${name} to settle`);
  return state();
};

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Rhythm of the Wild: the creature resolves; the opponent keeps both Counterspells.
  await load();
  let s = await castAndSettle('Grizzly Bears');
  assert.ok(names(s.playerBattlefield).includes('Grizzly Bears'), 'the creature resolved');
  assert.deepEqual(names(s.aiHand), ['Counterspell', 'Counterspell'], 'no counter was spent on a shielded spell');
  assert.doesNotMatch(logs(s), /AI casts "Counterspell"/);
  console.log('PASS: Rhythm of the Wild — the creature spell resolves and the opponent, holding two Counterspells with mana, spends none on it.');

  // 2. Mistrise Village: the real ability control, then the next spell is stamped and resolves.
  await cdp.evaluate(`window.__chuckle.do.activate('Mistrise Village');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>/Mistrise Village/.test(i.card.name));`, 10000, 'the ability on the stack');
  // The ability uses the stack; passing lets it resolve and write the grant.
  await progress(`(s.nextSpellUncounterable||{}).player&&!s.stack.length`, 'the grant on state');
  s = await state();
  assert.equal(s.nextSpellUncounterable.player, 'Mistrise Village');
  assert.ok(s.playerBattlefield.find(c => c.name === 'Mistrise Village').tapped, 'the land tapped for its cost');
  await cdp.evaluate(`window.__chuckle.do.cast('Giant Growth');`);
  // Giant Growth targets: the human's own Grizzly Bears, resolved in case 1.
  await cdp.until(`const p=window.__chuckle.do.prompt();return p&&p.kind==='targeting';`, 10000, 'the targeting prompt');
  await cdp.evaluate(`window.__chuckle.do.target('Grizzly Bears', 'player');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Giant Growth');`, 10000, 'Giant Growth on the stack');
  s = await state();
  if (s.stack.some(i => i.card.name === 'Giant Growth')) {
    const growth = s.stack.find(i => i.card.name === 'Giant Growth');
    assert.equal(growth.cantBeCountered, true, 'the next spell was stamped as it was cast');
    assert.equal(growth.cantBeCounteredBy, 'Mistrise Village');
  }
  await progress('!s.stack.length&&!p', 'Giant Growth to settle');
  s = await state();
  assert.deepEqual(s.nextSpellUncounterable || {}, {}, 'the grant was spent');
  assert.deepEqual(names(s.aiHand), ['Counterspell', 'Counterspell'], 'still no counter spent');
  assert.match(logs(s), /"Giant Growth" can't be countered this turn \("Mistrise Village"\)\./);
  console.log("PASS: Mistrise Village — activated through the real control, its grant stamps the human's next spell, which resolves unchallenged.");

  // 3. No shield: a creature cast without Rhythm is countered by the opponent.
  await load({ player: { ...base.player, battlefield: ['Forest', 'Forest'], hand: ['Grizzly Bears'] } });
  await cdp.evaluate(`window.__chuckle.do.cast('Grizzly Bears');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Grizzly Bears');`, 10000, 'the cast');
  await progress('!s.stack.length&&!p', 'the stack to settle');
  s = await state();
  assert.ok(!names(s.playerBattlefield).includes('Grizzly Bears'), 'the unshielded creature did not resolve');
  assert.deepEqual(names(s.playerGraveyard), ['Grizzly Bears']);
  assert.deepEqual(names(s.aiHand), ['Counterspell']);
  assert.match(logs(s), /AI casts "Counterspell"/);
  console.log('PASS: without a shield the same creature is countered by the same opponent.');
} finally { cdp.close(); }
