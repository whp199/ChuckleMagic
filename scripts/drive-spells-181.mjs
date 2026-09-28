// scripts/drive-spells-181.mjs — EDHREC cluster 181 (spell sentences)
// through the REAL table.
// (1) Dark Deal: the human discards two Forests and draws one card (that many
//     minus one); AI discards its one card and draws none.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'spells-181', fixtures: ['edhrec-spells-181'] });
try {
  await t.load({ battlefield: ['Swamp', 'Swamp', 'Swamp'], hand: ['Dark Deal', 'Forest', 'Forest'], library: Array(6).fill('Island'), life: 40 },
    { ai: { hand: ['Lightning Bolt'], library: Array(6).fill('Island'), life: 40 } });
  await t.act("cast('Dark Deal')");
  await t.progress("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Dark Deal')", 'Dark Deal resolves');
  const s = await t.raw();
  assert.deepEqual(s.playerHand.map(c => c.name), ['Island'], 'two discarded, one drawn');
  assert.equal(s.playerGraveyard.filter(c => c.name === 'Forest').length, 2, 'the Forests were discarded');
  assert.equal(s.aiHand.length, 0, 'AI discarded one and drew none');
  t.noFallback(s);
  console.log('PASS: Dark Deal — every hand discarded, each player drew that many minus one.');
} finally { await t.close(); }
