// scripts/drive-lands-170.mjs — EDHREC cluster 170 (land statics) through the
// REAL table.
// (1) Spelunking: the human plays Dismal Backwater — it enters untapped.
// (2) Blood Moon: the human's only land is Command Tower, now a Mountain —
//     it pays for Lightning Bolt at AI.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'lands-170', fixtures: ['edhrec-lands-170'] });
try {
  await t.load({ battlefield: ['Spelunking'], hand: ['Dismal Backwater'], library: Array(6).fill('Forest'), life: 40 });
  await t.act("playLand('Dismal Backwater')");
  await t.progress("!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Dismal Backwater')", 'the land and its trigger resolve');
  let s = await t.raw();
  assert.equal(s.playerBattlefield.find(c => c.name === 'Dismal Backwater').tapped, false, 'untapped');
  t.noFallback(s);
  console.log('PASS: Spelunking — Dismal Backwater entered untapped.');

  await t.load({ battlefield: ['Blood Moon', 'Command Tower'], hand: ['Lightning Bolt'], library: Array(6).fill('Forest'), life: 40 });
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('AI', 'ai');
  await t.progress("!s.stack.length&&!p&&s.aiLife===37", 'the Bolt resolves');
  s = await t.raw();
  assert.equal(s.playerBattlefield.find(c => c.name === 'Command Tower').tapped, true, 'the Tower paid');
  t.noFallback(s);
  console.log('PASS: Blood Moon — Command Tower, a Mountain, paid for Lightning Bolt.');
} finally { await t.close(); }
