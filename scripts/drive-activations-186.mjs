// scripts/drive-activations-186.mjs — EDHREC cluster 186 (activated
// abilities) through the REAL table.
// (1) Cranial Plating: "{B}{B}: Attach this Equipment to target creature you
//     control" — picked over Equip, aimed at Grizzly Bears.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'activations-186', fixtures: ['edhrec-activations-186'] });
try {
  await t.load({ battlefield: ['Cranial Plating', 'Grizzly Bears', 'Swamp', 'Swamp'], hand: [], library: Array(4).fill('Swamp'), life: 40 });
  await t.act("activate('Cranial Plating')");
  await t.cdp.until("const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[id^=btn-ability-]')].find(b=>/Attach this Equipment/i.test(b.innerText));if(!b)throw Error('ability button missing');b.click();return true;}return false;", 10000, 'the ability picker');
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress("!s.stack.length&&!p&&s.playerBattlefield.find(c=>c.name==='Cranial Plating')?.attachedTo", 'the attach resolves');
  const s = await t.raw();
  const bears = s.playerBattlefield.find(c => c.name === 'Grizzly Bears');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Cranial Plating').attachedTo, bears.instanceId, 'attached to the Bears');
  t.noFallback(s);
  console.log('PASS: Cranial Plating — {B}{B} attached it to Grizzly Bears.');
} finally { await t.close(); }
