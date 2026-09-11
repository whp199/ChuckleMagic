// scripts/drive-chosen-type.mjs — "the chosen type" and "the chosen color"
// through the REAL controls at four seats: the human casts Kindred Dominance
// and picks Bear in the type modal, sweeping every other seat's non-Bears
// while its own Bears and the third seat's live; Heraldic Banner, red as it
// entered, taps for {R} toward a red creature with no red land in sight;
// Cloud Key asks its printed five card types as it enters; and Grizzly Bears
// enters with an extra +1/+1 counter beside a Metallic Mimic that chose Bear.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const precons = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json', import.meta.url), 'utf8')).cards;
const cluster = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-chosen-type.json', import.meta.url), 'utf8')).cards;
const base = JSON.parse(await readFile(new URL('../scenarios/chosen-type.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }) };
for (const c of [...precons, ...cluster]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const names = (cards) => (cards || []).map(c => c.name).sort();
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
const clickExact = (label) => cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b||b.disabled)throw Error('button unavailable '+${JSON.stringify(label)});b.click();`);
const resolveButton = async () => { await cdp.until(`return !![...document.querySelectorAll('button:not(:disabled)')].find(b=>/^Resolve [(]/.test(b.textContent.trim()));`, 5000, 'the Resolve button'); await cdp.evaluate(`[...document.querySelectorAll('button:not(:disabled)')].find(b=>/^Resolve [(]/.test(b.textContent.trim())).click();`); };

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Kindred Dominance: the human picks Bear in the type modal; the other seats' non-Bears die, every Bear lives.
  await load();
  await cdp.evaluate(`window.__chuckle.do.cast('Kindred Dominance');`);
  await progress(`p&&p.kind==='chooseOne'&&/Kindred Dominance/.test(p.source||p.sourceCardName||'')`, 'the creature-type modal');
  await clickExact('Bear');
  await resolveButton();
  await progress('!s.stack.length&&!p', 'the sweep to resolve');
  let s = await state();
  assert.deepEqual(names(s.playerBattlefield.filter(c => /Creature/.test(c.typeLine))), ['Grizzly Bears'], "the human's Bears lived");
  assert.deepEqual(names(s.ai3Battlefield), ['Grizzly Bears'], "the third seat's Bears lived");
  assert.deepEqual(names(s.aiBattlefield.filter(c => /Creature/.test(c.typeLine))), [], "the opponent's Goblin and Human died");
  assert.deepEqual(names(s.aiGraveyard), ['Dark-Dweller Oracle', 'Loyal Apprentice']);
  assert.match(logs(s), /"Kindred Dominance": PLAYER chooses “Bear”/);
  console.log('PASS: Kindred Dominance — the human picks Bear in the type modal; the other seats\' non-Bears die and every Bear lives.');

  // 2. Heraldic Banner, red as it entered, taps for {R} toward a red creature with no red land.
  await load({ player: { ...base.player, battlefield: [{ name: 'Heraldic Banner', chosenColor: 'Red' }, 'Swamp'], hand: ['Dark-Dweller Oracle'] } });
  await cdp.evaluate(`window.__chuckle.do.cast('Dark-Dweller Oracle');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Dark-Dweller Oracle');`, 10000, 'the Oracle on the stack');
  s = await state();
  assert.deepEqual(names(s.playerBattlefield.filter(c => c.tapped)), ['Heraldic Banner', 'Swamp'], 'the Banner and the Swamp paid {1}{R}');
  assert.match(logs(s), /\[Mana\] PLAYER taps "(Heraldic Banner|Swamp)", "(Heraldic Banner|Swamp)" to pay \{1\}\{R\}\./);
  await progress(`s.playerBattlefield.some(c=>c.name==='Dark-Dweller Oracle')`, 'the Oracle to land');
  console.log('PASS: Heraldic Banner — chosen red as it entered, it taps for {R} and pays for a red creature beside a lone Swamp.');

  // 3. Cloud Key asks its printed five card types as it enters; the human picks Creature.
  await load({ player: { ...base.player, battlefield: ['Swamp', 'Swamp', 'Swamp'], hand: ['Cloud Key'] } });
  await cdp.evaluate(`window.__chuckle.do.cast('Cloud Key');`);
  await progress(`s.pendingAsEntersChoice?.kind==='cardType'`, "Cloud Key's as-enters choice", 20000);
  s = await state();
  assert.deepEqual(s.pendingAsEntersChoice.options, ['Artifact', 'Creature', 'Enchantment', 'Instant', 'Sorcery'], 'the printed five, not every card type');
  await clickExact('Creature');
  await clickExact('Resolve (1 / 1)');
  await progress(`!s.pendingAsEntersChoice&&s.playerBattlefield.some(c=>c.name==='Cloud Key')`, 'Cloud Key to settle');
  s = await state();
  assert.equal(s.playerBattlefield.find(c => c.name === 'Cloud Key').chosenType, 'Creature');
  console.log('PASS: Cloud Key — as it enters it asks exactly its printed five card types, and the human\'s Creature is stamped.');

  // 4. Metallic Mimic that chose Bear: Grizzly Bears enters with an extra +1/+1 counter.
  await load({ player: { ...base.player, battlefield: [{ name: 'Metallic Mimic', chosenType: 'Bear' }, 'Forest', 'Forest'], hand: ['Grizzly Bears'] } });
  await cdp.evaluate(`window.__chuckle.do.cast('Grizzly Bears');`);
  await progress(`s.playerBattlefield.some(c=>c.name==='Grizzly Bears')`, 'the Bears to land');
  s = await state();
  const bears = s.playerBattlefield.find(c => c.name === 'Grizzly Bears');
  assert.equal(bears.counters?.['+1/+1'], 1, 'one extra +1/+1 counter from the Mimic');
  console.log('PASS: Metallic Mimic — a Grizzly Bears enters with an additional +1/+1 counter beside the Mimic that chose Bear.');
} finally { cdp.close(); }
