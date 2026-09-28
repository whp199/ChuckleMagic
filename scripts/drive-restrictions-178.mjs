// scripts/drive-restrictions-178.mjs — EDHREC cluster 178 (combat
// restrictions and small triggers) through the REAL table.
// (1) City of Traitors: playing a Forest sacrifices it.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'restrictions-178', fixtures: ['edhrec-restrictions-178'] });
try {
  await t.load({ battlefield: ['City of Traitors'], hand: ['Forest'], life: 40 });
  await t.act("playLand('Forest')");
  await t.progress("!s.stack.length&&!p&&!s.playerBattlefield.some(c=>c.name==='City of Traitors')", 'the City of Traitors trigger resolves');
  const s = await t.raw();
  assert.ok(s.playerBattlefield.some(c => c.name === 'Forest'), 'the Forest is on the battlefield');
  assert.ok(s.playerGraveyard.some(c => c.name === 'City of Traitors'), 'City of Traitors is in the graveyard');
  t.noFallback(s);
  console.log('PASS: City of Traitors — sacrificed when another land was played.');
} finally { await t.close(); }
