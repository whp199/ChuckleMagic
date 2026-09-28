// scripts/drive-attacks-166.mjs — EDHREC cluster 166 (attack-declaration
// triggers) through the REAL table.
// (1) The Ur-Dragon: the human attacks with it, Shivan Dragon and Grizzly
//     Bears — two cards drawn (two Dragons), then Sol Ring put from hand.
// (2) The Earth King: Craw Wurm, Serra Angel and Grizzly Bears attack — a
//     search for up to two basic lands, both put onto the battlefield tapped.
// (3) Firemane Commando and Ainok Strike Leader: Ainok and Grizzly Bears
//     attack AI — a card drawn, and a Goblin attacking each opponent.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'attacks-166', fixtures: ['edhrec-attacks-166'] });
const swing = async (...names) => {
  await t.cdp.evaluate(`window.__chuckle.do.attack(${names.map(n => JSON.stringify(n)).join(',')},'ai');`);
};
try {
  await t.load({ battlefield: ['The Ur-Dragon', 'Shivan Dragon', 'Grizzly Bears'], hand: [], library: ['Sol Ring', 'Forest', ...Array(6).fill('Island')], life: 40 }, { phase: 'declareAttackers' });
  await swing('The Ur-Dragon', 'Shivan Dragon', 'Grizzly Bears');
  await t.progress('!!s.pendingCardPick', 'the put from hand');
  await t.act("pickCards('Sol Ring')");
  await t.progress("!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Sol Ring')", 'Sol Ring enters');
  let s = await t.raw();
  assert.deepEqual(s.playerHand.map(c => c.name), ['Forest'], 'two cards drawn, Sol Ring put');
  t.noFallback(s);
  console.log('PASS: The Ur-Dragon — two Dragons attacked: two cards drawn, Sol Ring put onto the battlefield.');

  await t.load({ battlefield: ['The Earth King', 'Craw Wurm', 'Serra Angel', 'Grizzly Bears'], hand: [], library: ['Forest', 'Forest', 'Forest', ...Array(4).fill('Island')], life: 40 }, { phase: 'declareAttackers' });
  await swing('Craw Wurm', 'Serra Angel', 'Grizzly Bears');
  await t.progress('s.isSearchingLibrary', 'the land search');
  await t.cdp.evaluate("document.querySelectorAll('[data-search-card=Forest]')[0].click();");
  await t.cdp.evaluate("document.querySelectorAll('[data-search-card=Forest]')[1].click();");
  await t.cdp.until("return [...document.querySelectorAll('button')].some(b=>/Confirm Selection/.test(b.textContent)&&!b.disabled);", 10000, 'two selected');
  await t.cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Confirm Selection/.test(b.textContent)).click();");
  await t.progress("!s.stack.length&&!p&&!s.isSearchingLibrary", 'the search resolves');
  s = await t.raw();
  const forests = s.playerBattlefield.filter(c => c.name === 'Forest');
  assert.equal(forests.length, 2, 'two power-4 attackers: two Forests');
  assert.ok(forests.every(f => f.tapped), 'tapped');
  t.noFallback(s);
  console.log('PASS: The Earth King — two power-4 attackers fetched two tapped Forests.');

  await t.load({ battlefield: ['Firemane Commando', 'Ainok Strike Leader', 'Grizzly Bears'], hand: [], library: Array(6).fill('Island'), life: 40 }, { phase: 'declareAttackers' });
  await swing('Ainok Strike Leader', 'Grizzly Bears');
  await t.progress("!s.stack.length&&!p&&s.playerBattlefield.filter(c=>/Goblin/.test(c.name)).length===3", 'the triggers resolve');
  s = await t.raw();
  assert.equal(s.playerHand.length, 1, 'Firemane Commando drew a card');
  const goblins = s.playerBattlefield.filter(c => /Goblin/.test(c.name));
  assert.deepEqual(goblins.map(g => g.attackingPlayer).sort(), ['ai', 'ai2', 'ai3'], 'one Goblin attacking each opponent');
  t.noFallback(s);
  console.log('PASS: Firemane Commando drew a card; Ainok Strike Leader made a Goblin attacking each opponent.');
} finally { await t.close(); }
