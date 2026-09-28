// scripts/drive-watchers-185.mjs — EDHREC cluster 185 (watchers and
// counters) through the REAL table.
// (1) Manabarbs: the Mountain tapped for Lightning Bolt costs the human 1
//     life; the Bolt deals 3 to AI.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'watchers-185', fixtures: ['edhrec-watchers-185'] });
try {
  await t.load({ battlefield: ['Manabarbs', 'Mountain'], hand: ['Lightning Bolt'], library: Array(4).fill('Island'), life: 40 });
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('AI', 'ai');
  await t.progress("!s.stack.length&&!p&&s.aiLife===37&&s.playerLife===39", 'the Bolt and the Manabarbs trigger resolve');
  const s = await t.raw();
  assert.ok(s.playerGraveyard.some(c => c.name === 'Lightning Bolt'), 'the Bolt resolved');
  t.noFallback(s);
  console.log('PASS: Manabarbs — 1 damage to the human for the Mountain tapped; the Bolt dealt 3.');
} finally { await t.close(); }
