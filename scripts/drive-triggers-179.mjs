// scripts/drive-triggers-179.mjs — EDHREC cluster 179 (triggers) through the
// REAL table.
// (1) Contagion Engine: cast off three Sol Rings, its entry aimed at AI —
//     AI's Grizzly Bears gets a -1/-1 counter, the human's does not.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'triggers-179', fixtures: ['edhrec-triggers-179'] });
try {
  await t.load({ battlefield: ['Sol Ring', 'Sol Ring', 'Sol Ring', 'Grizzly Bears'], hand: ['Contagion Engine'], life: 40 },
    { ai: { battlefield: ['Grizzly Bears'], life: 40 } });
  await t.act("cast('Contagion Engine')");
  await t.aimAt('AI', 'ai');
  await t.progress("!s.stack.length&&!p&&s.aiBattlefield.some(c=>c.name==='Grizzly Bears'&&(c.counters||{})['-1/-1']===1)", 'the Engine trigger resolves');
  const s = await t.raw();
  assert.ok(s.playerBattlefield.some(c => c.name === 'Contagion Engine'), 'the Engine is on the battlefield');
  assert.ok(!s.playerBattlefield.some(c => c.name === 'Grizzly Bears' && (c.counters || {})['-1/-1']), 'the human\'s Bears has no counter');
  t.noFallback(s);
  console.log('PASS: Contagion Engine — a -1/-1 counter on each creature AI controls.');
} finally { await t.close(); }
