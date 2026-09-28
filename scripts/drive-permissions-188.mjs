// scripts/drive-permissions-188.mjs — EDHREC cluster 188 (graveyard and equip
// permissions) through the REAL table.
// (1) Bruenor Battlehammer: Bonesplitter's first equip of the turn costs {0} —
//     equipped onto Grizzly Bears with no lands at all.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'permissions-188', fixtures: ['edhrec-permissions-188'] });
try {
  await t.load({ battlefield: ['Bruenor Battlehammer', 'Bonesplitter', 'Grizzly Bears'], hand: [], library: Array(4).fill('Mountain'), life: 40 });
  await t.act("activate('Bonesplitter')");
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress("!s.stack.length&&!p&&s.playerBattlefield.find(c=>c.name==='Bonesplitter')?.attachedTo", 'the equip resolves');
  const s = await t.raw();
  const bears = s.playerBattlefield.find(c => c.name === 'Grizzly Bears');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Bonesplitter').attachedTo, bears.instanceId, 'equipped to the Bears');
  t.noFallback(s);
  console.log('PASS: Bruenor Battlehammer — the first equip of the turn cost {0}.');
} finally { await t.close(); }
