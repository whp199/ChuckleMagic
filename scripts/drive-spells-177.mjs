// scripts/drive-spells-177.mjs — EDHREC cluster 177 (spell sentences)
// through the REAL table.
// (1) Price of Progress: AI holds two Command Towers and loses 4; the human's
//     basics cost it nothing.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'spells-177', fixtures: ['edhrec-spells-177'] });
try {
  await t.load({ battlefield: ['Mountain', 'Mountain'], hand: ['Price of Progress'], life: 40 }, { ai: { battlefield: ['Command Tower', 'Command Tower'], life: 40 } });
  await t.act("cast('Price of Progress')");
  await t.progress("!s.stack.length&&!p&&s.aiLife===36", 'Price of Progress resolves');
  const s = await t.raw();
  assert.equal(s.playerLife, 40, 'basic lands cost nothing');
  t.noFallback(s);
  console.log('PASS: Price of Progress — twice the nonbasic lands, per player.');
} finally { await t.close(); }
