// scripts/drive-activations-172.mjs — EDHREC cluster 172 (activated
// abilities) through the REAL table.
// (1) Elixir of Immortality: 5 life, and it and the graveyard shuffled into
//     the library.
// (2) Dark Depths: {3} removes one ice counter.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'activations-172', fixtures: ['edhrec-activations-172'] });
try {
  await t.load({ battlefield: ['Elixir of Immortality', 'Forest', 'Forest'], graveyard: ['Lightning Bolt', 'Forest'], hand: [], library: Array(4).fill('Swamp'), life: 40 });
  await t.act("activate('Elixir of Immortality')");
  await t.progress("!s.stack.length&&!p&&s.playerLife===45", 'the Elixir resolves');
  let s = await t.raw();
  assert.equal(s.playerGraveyard.length, 0, 'the graveyard is shuffled in');
  assert.equal(s.playerLibrary.length, 7, 'library: 4 + 2 + the Elixir');
  assert.ok(!s.playerBattlefield.some(c => c.name === 'Elixir of Immortality'), 'the Elixir left');
  t.noFallback(s);
  console.log('PASS: Elixir of Immortality — 5 life, itself and the graveyard shuffled into the library.');

  await t.load({ battlefield: [{ name: 'Dark Depths', counters: { ice: 10 } }, 'Swamp', 'Swamp', 'Swamp'], hand: [], library: Array(4).fill('Swamp'), life: 40 });
  await t.act("activate('Dark Depths')");
  await t.progress("!s.stack.length&&!p&&s.playerBattlefield.find(c=>c.name==='Dark Depths')?.counters?.ice===9", 'the ice counter comes off');
  s = await t.raw();
  t.noFallback(s);
  console.log('PASS: Dark Depths — one ice counter removed (10 → 9).');
} finally { await t.close(); }
