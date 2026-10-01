// scripts/drive-cast-conditions.mjs — the "whenever you cast" conditions
// through the REAL controls at four seats. The human's Aetherflux Reservoir
// gains 1 life for its first spell and 2 for its second; its Sram draws on an
// Equipment spell and not on a creature spell; its Valley Floodcaller pumps
// and untaps its tapped Ledger Shredder (a Bird) on a noncreature spell; the
// practice opponent's Boromir counters the human's Ornithopter (no mana was
// spent) and lets a paid Sol Ring through; the opponent's Ledger Shredder
// connives on the human's second spell of the turn and grows; the human's
// own Shredder opens the discard picker; and, at two seats, the human's Mask
// of Memory host connects, the loot dialog draws two and the picker discards
// one.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const fixture = async (rel) => JSON.parse(await readFile(new URL(rel, import.meta.url), 'utf8')).cards;
const precons = await fixture('../src/engine/__tests__/fixtures/included-precons.json');
const cluster = await fixture('../src/engine/__tests__/fixtures/edhrec-cast-conditions.json');
const base = JSON.parse(await readFile(new URL('../scenarios/cast-conditions.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'off' }) };
for (const c of [...precons, ...cluster]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const logs = (s) => s.logHistory.join('\n');
const names = (cards) => cards.map(c => c.name);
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
// At instant table speed the practice seats pass and a spell resolves within
// the poll interval, so the wait is for the cast to be COMMITTED (the card has
// left the hand), and what the cast did is read off the state and the log.
const cast = async (name) => {
  await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);
  await cdp.until(`return !window.__chuckle.state.playerHand.some(c=>c.name===${JSON.stringify(name)});`, 10000, `${name} to leave the hand`);
};
const clickButton = async (re) => cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();`);
// The discard picker (BrainstormModal) marks each hand card with its id.
const pickDiscard = async (cardName) => {
  await cdp.until(`return !!document.querySelector('[data-choice-card-id]');`, 10000, 'the discard picker');
  await cdp.evaluate(`const id=window.__chuckle.state.playerHand.find(c=>c.name===${JSON.stringify(cardName)}).instanceId;document.querySelector('[data-choice-card-id="'+id+'"]').click();`);
  await clickButton('/^Discard \\(1 \\/ 1\\)/');
};
const player = (over) => ({ player: { ...base.player, ...over } });
const ai = (over) => ({ ai: { ...base.ai, ...over } });

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Aetherflux Reservoir: the first spell gains 1, the second 2.
  await load(player({ battlefield: [...base.player.battlefield, 'Aetherflux Reservoir'], hand: ['Sol Ring', 'Ornithopter'] }));
  let s = await state(); const life = s.playerLife;
  await cast('Sol Ring'); await settle();
  s = await state();
  assert.equal(s.playerLife, life + 1, 'the first spell gains 1');
  await cast('Ornithopter'); await settle();
  s = await state();
  assert.equal(s.playerLife, life + 3, 'the second spell gains 2 more');
  assert.match(logs(s), /Aetherflux Reservoir/);
  console.log('PASS: Aetherflux Reservoir — the first spell gains the human 1 life, the second 2.');

  // 2. Sram: an Equipment spell draws a card; a creature spell does not.
  await load(player({ battlefield: [...base.player.battlefield, 'Sram, Senior Edificer'], hand: ['Lightning Greaves', 'Ornithopter'] }));
  s = await state(); const library = s.playerLibrary.length;
  await cast('Lightning Greaves'); await settle();
  s = await state();
  assert.equal(s.playerLibrary.length, library - 1, 'the Equipment spell drew a card');
  assert.deepEqual(names(s.playerHand), ['Ornithopter', 'Forest'], 'the drawn card joins the hand');
  await cast('Ornithopter'); await settle();
  s = await state();
  assert.equal(s.playerLibrary.length, library - 1, 'the creature spell drew nothing');
  console.log('PASS: Sram, Senior Edificer — the Equipment spell draws, the creature spell does not.');

  // 3. Valley Floodcaller: a noncreature spell pumps and untaps the Otter and the Bird.
  await load(player({ battlefield: [...base.player.battlefield, 'Valley Floodcaller', { name: 'Ledger Shredder', tapped: true }], hand: ['Sol Ring'] }));
  await cast('Sol Ring'); await settle();
  s = await state();
  const shredder = s.playerBattlefield.find(c => c.name === 'Ledger Shredder');
  const floodcaller = s.playerBattlefield.find(c => c.name === 'Valley Floodcaller');
  assert.equal(shredder.tapped, false, 'the Bird untapped');
  assert.equal(shredder.tempPower, 1, 'the Bird is pumped');
  assert.equal(floodcaller.tempPower, 1, 'the Otter is pumped');
  assert.match(logs(s), /"Ledger Shredder" is untapped/);
  console.log('PASS: Valley Floodcaller — a noncreature spell pumps and untaps the Otter and the tapped Bird.');

  // 4. Boromir: the opponent counters the free Ornithopter and lets the paid Sol Ring through.
  await load({ ...player({ hand: ['Ornithopter', 'Sol Ring'] }), ...ai({ battlefield: ['Boromir, Warden of the Tower'] }) });
  await cast('Ornithopter'); await settle();
  s = await state();
  assert.match(logs(s), /"Ornithopter" is cast — "Boromir, Warden of the Tower" trigger\(s\) go on the Stack/);
  assert.deepEqual(names(s.playerGraveyard), ['Ornithopter'], 'the free spell was countered');
  assert.ok(!s.playerBattlefield.some(c => c.name === 'Ornithopter'));
  assert.match(logs(s), /"Ornithopter" is countered and leaves the stack/);
  await cast('Sol Ring'); await settle();
  s = await state();
  assert.ok(s.playerBattlefield.some(c => c.name === 'Sol Ring'), 'the paid spell resolved');
  assert.ok(!s.stack.length);
  console.log('PASS: Boromir, Warden of the Tower — the opponent counters the Ornithopter cast for no mana and lets the paid Sol Ring resolve.');

  // 5. The opponent's Ledger Shredder connives on the human's second spell and grows.
  await load({ ...player({ hand: ['Ornithopter', 'Sol Ring'] }), ...ai({ battlefield: ['Ledger Shredder'], hand: ['Sol Ring'] }) });
  await cast('Ornithopter'); await settle();
  s = await state();
  assert.ok(!logs(s).includes('connives'), 'the first spell is not the second');
  await cast('Sol Ring'); await settle();
  s = await state();
  assert.match(logs(s), /"Sol Ring" is cast — "Ledger Shredder" trigger\(s\) go on the Stack/);
  const theirs = s.aiBattlefield.find(c => c.name === 'Ledger Shredder');
  assert.equal(theirs.counters?.['+1/+1'], 1, 'the opponent discarded a nonland card and grew');
  assert.deepEqual(names(s.aiGraveyard), ['Sol Ring']);
  assert.equal(s.aiHand.length, 1, 'drew one, discarded one');
  assert.match(logs(s), /\[Connive\] "Ledger Shredder" gets a \+1\/\+1 counter/);
  console.log("PASS: Ledger Shredder — the opponent's Shredder connives on the human's second spell of the turn and grows.");

  // 6. The human's own Ledger Shredder: the discard picker opens, and a nonland pick grows it.
  await load(player({ battlefield: [...base.player.battlefield, 'Ledger Shredder'], hand: ['Ornithopter', 'Sol Ring', 'Lightning Greaves'] }));
  await cast('Ornithopter'); await settle();
  await cast('Sol Ring');
  await progress(`p&&p.kind==='discard'`, 'the discard picker', 30000);
  s = await state();
  assert.equal(s.playerHand.length, 2, 'drew a card before the discard');
  assert.equal(s.pendingDiscardRequest.resumeKey, 'conniveDiscard');
  await pickDiscard('Lightning Greaves');
  await settle();
  s = await state();
  assert.deepEqual(names(s.playerGraveyard), ['Lightning Greaves']);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Ledger Shredder').counters?.['+1/+1'], 1, 'the human grew its Shredder');
  console.log("PASS: Ledger Shredder — the human's own Shredder opens the discard picker and grows on a nonland pick.");

  // 7. Mask of Memory at two seats: the equipped Floodcaller connects, the loot dialog draws two, the picker discards one.
  // Seeded with the attack declared and blocks (none) declared: a practice
  // defender with no creatures holds priority in the blockers step and never
  // passes (the known combat stall), so the step is entered past it.
  await load({
    seats: [{ id: 'player', kind: 'human' }, { id: 'ai', kind: 'ai', personaId: 'chandra' }],
    phase: 'declareBlockers', blocksDeclared: true,
    ...player({ battlefield: [...base.player.battlefield, { name: 'Valley Floodcaller', attacking: true, tapped: true }, { name: 'Mask of Memory', attachedToName: 'Valley Floodcaller' }], hand: [] }),
    ...ai({ battlefield: [] })
  });
  s = await state();
  assert.equal(s.playerBattlefield.find(c => c.name === 'Mask of Memory').attachedToName, 'Valley Floodcaller');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Valley Floodcaller').attacking, true);
  // The attacking human's own control for the damage step.
  await cdp.evaluate('window.__chuckle.do.combat();');
  await cdp.until(`const p=window.__chuckle.do.prompt();return !!p&&p.kind==='chooseOne'&&p.source==='Mask of Memory';`, 30000, 'the loot dialog');
  s = await state();
  assert.equal(s.aiLife, 38, 'the host connected for 2');
  assert.match(logs(s), /"Valley Floodcaller" dealt combat damage — "Mask of Memory" trigger\(s\) go on the Stack/);
  await clickButton('/^Draw 2 cards, then discard a card$/');
  await clickButton('/^Resolve \\(1 \\/ 1\\)/');
  await progress(`p&&p.kind==='discard'`, 'the discard picker', 30000);
  s = await state();
  assert.equal(s.playerHand.length, 2, 'drew two');
  const shed = s.playerHand[0].name;
  await pickDiscard(shed);
  await settle();
  s = await state();
  assert.equal(s.playerHand.length, 1, 'kept one');
  assert.deepEqual(names(s.playerGraveyard), [shed]);
  console.log('PASS: Mask of Memory — the equipped creature connects, the loot dialog draws two and the picker discards one.');
} finally { cdp.close(); }
