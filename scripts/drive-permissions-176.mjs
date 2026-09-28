// scripts/drive-permissions-176.mjs — EDHREC cluster 176 (casting
// permissions) through the REAL table.
// (1) One with the Multiverse: Lightning Bolt cast from the top of the
//     library at AI.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'permissions-176', fixtures: ['edhrec-permissions-176'] });
try {
  await t.load({ battlefield: ['One with the Multiverse', 'Mountain'], hand: [], library: ['Lightning Bolt', 'Forest', 'Forest'], life: 40 });
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('AI', 'ai');
  await t.progress("!s.stack.length&&!p&&s.aiLife===37", 'the Bolt resolves');
  const s = await t.raw();
  assert.equal(s.playerLibrary.length, 2, 'the Bolt came off the library');
  t.noFallback(s);
  console.log('PASS: One with the Multiverse — Lightning Bolt cast from the top of the library.');
} finally { await t.close(); }
