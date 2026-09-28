// scripts/drive-locks-184.mjs — EDHREC cluster 184 (locks, restrictions and
// free-cast statics) through the REAL table.
// (1) Omniscience: Shivan Dragon cast from hand with no lands at all.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'locks-184', fixtures: ['edhrec-locks-184'] });
try {
  await t.load({ battlefield: ['Omniscience'], hand: ['Shivan Dragon'], library: Array(4).fill('Sol Ring'), life: 40 });
  await t.act("cast('Shivan Dragon')");
  await t.progress("!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Shivan Dragon')", 'the Dragon resolves');
  const s = await t.raw();
  assert.equal(s.playerHand.length, 0, 'the Dragon left the hand');
  t.noFallback(s);
  console.log('PASS: Omniscience — Shivan Dragon cast from hand without paying its mana cost.');
} finally { await t.close(); }
