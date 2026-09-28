// scripts/drive-discards-165.mjs — EDHREC cluster 165 (discard triggers)
// through the REAL table.
// (1) Archfiend of Ifnir: the human cycles a second Archfiend — AI's Llanowar
//     Elves gets a -1/-1 counter and dies.
// (2) Bone Miser: the human's Faithless Looting discards a Forest and a
//     Lightning Bolt — {B}{B} for the land, a card for the Bolt.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'discards-165', fixtures: ['edhrec-discards-165'] });
try {
  await t.load({ battlefield: ['Archfiend of Ifnir', 'Swamp', 'Swamp'], hand: ['Archfiend of Ifnir'], library: Array(6).fill('Island'), life: 40 },
    { ai: { ...t.base.ai, battlefield: ['Llanowar Elves'], life: 40 } });
  await t.act("cycle('Archfiend of Ifnir')");
  await t.progress("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Archfiend of Ifnir')&&!s.aiBattlefield.some(c=>c.name==='Llanowar Elves')", 'the Elves die');
  let s = await t.raw();
  assert.equal(s.playerHand.length, 1, 'cycling drew a card');
  t.noFallback(s);
  console.log('PASS: Archfiend of Ifnir — cycling put a -1/-1 counter on AI\'s Llanowar Elves.');

  await t.load({ battlefield: ['Bone Miser', 'Mountain'], hand: ['Faithless Looting', 'Forest', 'Lightning Bolt'], library: Array(6).fill('Island'), life: 40 });
  await t.act("cast('Faithless Looting')");
  await t.progress('!!s.pendingDiscardRequest', 'the discard choice');
  await t.act("discard('Forest','Lightning Bolt')");
  await t.progress("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Lightning Bolt')", 'the Bone Miser triggers resolve');
  s = await t.raw();
  assert.equal(s.playerManaPool.B, 2, 'the land discard added {B}{B}');
  assert.equal(s.playerHand.length, 3, 'two Islands from Looting and one from the spell discard');
  t.noFallback(s);
  console.log(`PASS: Bone Miser — {B}{B} for the Forest and a card for the Bolt (hand ${s.playerHand.length}).`);
} finally { await t.close(); }
