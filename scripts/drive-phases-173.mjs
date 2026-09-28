// scripts/drive-phases-173.mjs — EDHREC cluster 173 (entry and step
// triggers) through the REAL table.
// (1) Skysovereign, Consul Flagship: cast, its entry trigger aims at AI's
//     Grizzly Bears (a creature an opponent controls) and kills it.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'phases-173', fixtures: ['edhrec-phases-173'] });
try {
  await t.load({ battlefield: ['Sol Ring', 'Forest', 'Forest', 'Forest'], hand: ['Skysovereign, Consul Flagship'], library: Array(6).fill('Forest'), life: 40 },
    { ai: { ...t.base.ai, battlefield: ['Grizzly Bears'], life: 40 } });
  await t.act("cast('Skysovereign, Consul Flagship')");
  await t.aimAt('Grizzly Bears', 'ai');
  await t.progress("!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Grizzly Bears')", "the Bears die");
  const s = await t.raw();
  assert.ok(s.playerBattlefield.some(c => c.name === 'Skysovereign, Consul Flagship'));
  t.noFallback(s);
  console.log("PASS: Skysovereign — its entry trigger dealt 3 damage to AI's Grizzly Bears.");
} finally { await t.close(); }
