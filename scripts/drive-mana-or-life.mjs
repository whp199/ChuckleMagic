// scripts/drive-mana-or-life.mjs — the mana-or-life additional cost through
// the REAL controls at four seats. The practice opponent casts Feed the Swarm
// at the human's creature; the human answers with Redirect Lightning and the
// additional-cost modal offers "Pay 5 life" and "Pay {2}": paying {2} taps all
// three lands and keeps the life, paying the life taps only the Mountain and
// costs 5, and either way the new-target modal sends Feed the Swarm at
// another opponent's creature. Then the seats swap: the human's Murder aims
// at the opponent's creature and the opponent's own Redirect Lightning pays
// {2} when its lands are there and 5 life when they are not.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const precons = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json', import.meta.url), 'utf8')).cards;
const cluster = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-mana-or-life.json', import.meta.url), 'utf8')).cards;
const base = JSON.parse(await readFile(new URL('../scenarios/mana-or-life.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }) };
for (const c of [...precons, ...cluster]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const names = (cards) => (cards || []).map(c => c.name).sort();
const tapped = (cards) => (cards || []).filter(c => c.tapped && /Land/.test(c.typeLine || '')).map(c => c.name).sort();
const logs = (s) => s.logHistory.join('\n');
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
const clickButton = async (re) => cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();`);
// The shared ModalChoiceModal: select an option, then Resolve — two calls so React commits the selection.
const chooseMode = async (re) => { await clickButton(re); await cdp.until(`return !![...document.querySelectorAll('button:not(:disabled)')].find(b=>/^Resolve [(]/.test(b.textContent.trim()));`, 5000, 'the Resolve button'); await clickButton('/^Resolve [(]/'); };
// The stack picker (the zone-target CostChoiceModal): a seeded record has no image, so the
// candidate is the `.mtg-card-container` whose text holds the name, under its pointer wrapper.
const pickFromDialog = async (cardName) => {
  const containers = `[...document.querySelectorAll('[role="dialog"] .mtg-card-container')].filter(c=>c.textContent.includes(${JSON.stringify(cardName)}))`;
  await cdp.until(`return ${containers}.length>0;`, 10000, `the picker offering ${cardName}`);
  await cdp.evaluate(`const el=${containers}[0];let w=el;while(w&&!(w.getAttribute('style')||'').includes('cursor: pointer')&&w.getAttribute('role')!=='button')w=w.parentElement;(w||el).click();`);
};
// The opponent's turn: its Feed the Swarm lands on the stack aimed at the human's creature, and the human holds priority.
const awaitRemoval = async () => {
  await progress(`s.stack.some(i=>i.card.name==='Feed the Swarm')&&s.priorityPlayer==='player'`, "the opponent's Feed the Swarm on the stack", 60000);
  const s = await state();
  const removal = s.stack.find(i => i.card.name === 'Feed the Swarm');
  assert.equal(removal.controller, 'ai');
  assert.ok(s.playerBattlefield.some(c => c.instanceId === removal.targetCardId), "Feed the Swarm aims at one of the human's creatures");
  return { removal, life: s.playerLife };
};
// Cast Redirect Lightning at the opponent's spell: the stack picker if it opens, then the additional-cost modal.
const castRedirect = async (optionIndex) => {
  await cdp.evaluate(`window.__chuckle.do.cast('Redirect Lightning');`);
  await cdp.until(`return ${DIALOG_HAS('On the stack')}||window.__chuckle.do.prompt()?.kind==='castCost';`, 10000, 'the stack picker or the additional-cost modal');
  if (await cdp.evaluate(`return ${DIALOG_HAS('On the stack')};`)) { await pickFromDialog('Feed the Swarm'); await clickButton('/^Confirm/'); }
  await cdp.until(`const p=window.__chuckle.do.prompt();return p?.kind==='castCost'&&p.mode==='alternative';`, 10000, 'the additional-cost modal');
  const prompt = await cdp.evaluate('return window.__chuckle.do.prompt();');
  assert.deepEqual(prompt.options.map(o => [o.label, o.available]), [['Pay 5 life', true], ['Pay {2}', true]], 'both branches offered');
  assert.ok(await cdp.evaluate(`return ${DIALOG_HAS('ADDITIONAL COST')};`), 'the additional-cost modal is on screen');
  await cdp.evaluate(`document.querySelector('[data-additional-cost-option="${optionIndex}"]').click();`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Redirect Lightning');`, 10000, 'Redirect Lightning on the stack');
};
const finishRedirect = async (removal) => {
  await progress(`p&&p.kind==='resolutionChoice'&&/Redirect Lightning/.test(p.sourceCardName||'')`, 'the new-target modal');
  await chooseMode('/Dark-Dweller Oracle/');
  await progress('!s.stack.length&&!p', 'Feed the Swarm to resolve at its new target');
  const s = await state();
  assert.deepEqual(names(s.aiGraveyard), ['Feed the Swarm']);
  assert.deepEqual(names(s.ai3Graveyard), ['Dark-Dweller Oracle'], "the other opponent's creature died instead");
  assert.ok(s.playerBattlefield.some(c => c.instanceId === removal.targetCardId), 'the original target survived');
  assert.deepEqual(names(s.playerGraveyard), ['Redirect Lightning']);
  return s;
};

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. The human pays {2}: all three lands tap for {2}{R}, no life is paid, the redirect lands.
  await load();
  const { removal, life } = await awaitRemoval();
  await castRedirect(1);
  let s = await state();
  assert.equal(s.stack.find(i => i.card.name === 'Redirect Lightning').targetCardId, removal.instanceId, 'Redirect Lightning targets Feed the Swarm');
  assert.deepEqual(tapped(s.playerBattlefield), ['Mountain', 'Swamp', 'Swamp'], 'three lands tapped for {2}{R}');
  assert.equal(s.playerLife, life, 'no life paid');
  assert.match(logs(s), /\[Mana\] PLAYER taps "[^"]+", "[^"]+", "[^"]+" to pay \{2\}\{R\}\./);
  assert.doesNotMatch(logs(s), /PLAYER pays 5 life/);
  await finishRedirect(removal);
  console.log('PASS: Redirect Lightning — the human chooses "Pay {2}" in the additional-cost modal, taps three lands for {2}{R}, keeps the life, and the redirect lands.');

  // 2. The human pays 5 life: only the Mountain taps for {R}, five life goes, the redirect lands.
  await load();
  const second = await awaitRemoval();
  await castRedirect(0);
  s = await state();
  assert.deepEqual(tapped(s.playerBattlefield), ['Mountain'], 'only the Mountain tapped for {R}');
  assert.equal(s.playerLife, second.life - 5, 'five life paid');
  assert.match(logs(s), /\[Cost\] PLAYER pays 5 life as an additional cost\./);
  assert.match(logs(s), /\[Mana\] PLAYER taps "Mountain" to pay \{R\}\./);
  await finishRedirect(second.removal);
  console.log('PASS: Redirect Lightning — the human chooses "Pay 5 life", taps only the Mountain for {R}, pays five life, and the redirect lands.');

  // 3. The opponent pays {2}: its Redirect Lightning answers the human's Murder, tapping its three lands and keeping its life.
  const swapped = (aiLands) => ({
    player: { ...base.player, battlefield: ['Dauthi Horror', 'Swamp', 'Swamp', 'Swamp'], hand: ['Murder'] },
    ai: { ...base.ai, battlefield: ['Audacious Reshapers', ...aiLands], hand: ['Redirect Lightning'] }
  });
  const humanMurders = async () => {
    await cdp.evaluate(`window.__chuckle.do.cast('Murder');`);
    await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting'||window.__chuckle.state.stack.some(i=>i.card.name==='Murder');`, 10000, 'the Murder target prompt');
    if (!await cdp.evaluate(`return window.__chuckle.state.stack.some(i=>i.card.name==='Murder');`)) await cdp.evaluate(`window.__chuckle.do.target('Audacious Reshapers','ai');`);
    await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Murder');`, 10000, 'Murder on the stack');
    const before = await state();
    await progress(`s.stack.some(i=>i.card.name==='Redirect Lightning')||!s.stack.length`, "the opponent's answer", 60000);
    const after = await state();
    assert.ok(after.stack.some(i => i.card.name === 'Redirect Lightning'), 'the opponent answered with Redirect Lightning');
    assert.equal(after.stack.find(i => i.card.name === 'Redirect Lightning').targetCardId, before.stack.find(i => i.card.name === 'Murder').instanceId);
    return { before, after };
  };
  await load(swapped(['Mountain', 'Swamp', 'Swamp']));
  let { before, after } = await humanMurders();
  assert.deepEqual(tapped(after.aiBattlefield), ['Mountain', 'Swamp', 'Swamp'], "the opponent's three lands tapped for {2}{R}");
  assert.equal(after.aiLife, before.aiLife, 'the opponent paid no life');
  assert.match(logs(after), /\[Mana\] AI taps "[^"]+", "[^"]+", "[^"]+" to pay \{2\}\{R\}\./);
  await progress('!s.stack.length&&!p', 'Murder to resolve at its new target', 60000);
  s = await state();
  assert.ok(names(s.aiBattlefield).includes('Audacious Reshapers'), "the opponent's creature survived");
  assert.ok(names(s.playerGraveyard).includes('Murder'), 'Murder resolved');
  // The rung's policy sends the harm to the most valuable creature that is not the caster's — the human's or the third seat's.
  assert.match(logs(s), /\[Redirect\] "Redirect Lightning" changes target 1 of "Murder" from "Audacious Reshapers" to "(Dauthi Horror|Dark-Dweller Oracle)"\./);
  assert.equal(names([...s.playerGraveyard, ...s.ai3Graveyard]).filter(n => /Dauthi Horror|Dark-Dweller Oracle/.test(n)).length, 1, 'exactly one other creature died');
  console.log('PASS: Redirect Lightning — the practice opponent answers the human\'s Murder, pays {2} from its three lands, keeps its life, and its creature survives.');

  // 4. The opponent pays 5 life: with only a Mountain it takes the life branch.
  await load(swapped(['Mountain']));
  ({ before, after } = await humanMurders());
  assert.deepEqual(tapped(after.aiBattlefield), ['Mountain'], 'only the Mountain tapped for {R}');
  assert.equal(after.aiLife, before.aiLife - 5, 'the opponent paid five life');
  assert.match(logs(after), /\[Cost\] AI pays 5 life as an additional cost\./);
  await progress('!s.stack.length&&!p', 'Murder to resolve at its new target', 60000);
  s = await state();
  assert.ok(names(s.aiBattlefield).includes('Audacious Reshapers'), "the opponent's creature survived");
  console.log('PASS: Redirect Lightning — with only a Mountain the practice opponent pays five life instead, and its creature survives.');
} finally { cdp.close(); }
