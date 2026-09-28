// scripts/drive-keywords-171.mjs — EDHREC cluster 171 (keyword mechanics)
// through the REAL table.
// (1) Umbra armor: the human casts Wrath of God with a Grizzly Bears wearing
//     Bear Umbra — the Bears survive, the Umbra goes to the graveyard; AI's
//     Grizzly Bears dies.
// (2) Living weapon: the human casts Nettlecyst — a Germ token, and
//     Nettlecyst attached to it.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'keywords-171', fixtures: ['edhrec-keywords-171'] });
try {
  await t.load({ battlefield: ['Grizzly Bears', { name: 'Bear Umbra', attachedToName: 'Grizzly Bears' }, 'Plains', 'Plains', 'Plains', 'Plains'], hand: ['Wrath of God'], library: Array(6).fill('Forest'), life: 40 },
    { ai: { ...t.base.ai, battlefield: ['Grizzly Bears'], life: 40 } });
  await t.act("cast('Wrath of God')");
  await t.progress("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Bear Umbra')", 'the Umbra is destroyed');
  let s = await t.raw();
  assert.ok(s.playerBattlefield.some(c => c.name === 'Grizzly Bears'), 'the Bears survived');
  assert.ok(!s.aiBattlefield.some(c => c.name === 'Grizzly Bears'), "AI's Bears died");
  t.noFallback(s);
  console.log('PASS: Umbra armor — Wrath of God destroyed Bear Umbra instead of the Grizzly Bears wearing it.');

  await t.load({ battlefield: ['Sol Ring', 'Mountain'], hand: ['Nettlecyst'], library: Array(6).fill('Forest'), life: 40 });
  await t.act("cast('Nettlecyst')");
  await t.progress("!s.stack.length&&!p&&s.playerBattlefield.some(c=>/Germ/.test(c.name))", 'the Germ arrives');
  s = await t.raw();
  const germ = s.playerBattlefield.find(c => /Germ/.test(c.name));
  assert.equal(s.playerBattlefield.find(c => c.name === 'Nettlecyst').attachedTo, germ.instanceId, 'Nettlecyst is attached to the Germ');
  t.noFallback(s);
  console.log('PASS: Living weapon — Nettlecyst made a Germ and attached to it.');
} finally { await t.close(); }
