// scripts/drive-spells-187.mjs — EDHREC cluster 187 (spell sentences)
// through the REAL table.
// (1) Inspired Tinkering: three cards exiled to be played until the end of
//     the next turn, and three Treasures.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'spells-187', fixtures: ['edhrec-spells-187'] });
try {
  await t.load({ battlefield: Array(5).fill('Mountain'), hand: ['Inspired Tinkering'], library: Array(6).fill('Island'), life: 40 });
  await t.act("cast('Inspired Tinkering')");
  await t.progress("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Inspired Tinkering')", 'Inspired Tinkering resolves');
  const s = await t.raw();
  assert.equal(s.playerExile.length, 3, 'three cards exiled');
  assert.equal(s.playerBattlefield.filter(c => /Treasure/.test(c.name)).length, 3, 'three Treasures');
  t.noFallback(s);
  console.log('PASS: Inspired Tinkering — three cards exiled to play, three Treasures.');
} finally { await t.close(); }
