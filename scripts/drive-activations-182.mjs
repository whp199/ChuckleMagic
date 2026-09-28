// scripts/drive-activations-182.mjs — EDHREC cluster 182 (activated
// abilities) through the REAL table.
// (1) Blast Zone with two charge counters: {3}, {T}, sacrifice it — AI's
//     Grizzly Bears (mana value 2) is destroyed, its Sol Ring (1) stays.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'activations-182', fixtures: ['edhrec-activations-182'] });
try {
  await t.load({ battlefield: [{ name: 'Blast Zone', counters: { charge: 2 } }, 'Forest', 'Forest', 'Forest'], hand: [], library: Array(4).fill('Forest'), life: 40 },
    { ai: { battlefield: ['Grizzly Bears', 'Sol Ring'], life: 40 } });
  await t.act("activate('Blast Zone')");
  await t.cdp.until("const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[id^=btn-ability-]')].find(b=>/Destroy each nonland/i.test(b.innerText));if(!b)throw Error('ability button missing');b.click();return true;}return false;", 10000, 'the ability picker');
  await t.progress("!s.stack.length&&!p&&!s.aiBattlefield.some(c=>c.name==='Grizzly Bears')", 'Blast Zone resolves');
  const s = await t.raw();
  assert.ok(s.aiBattlefield.some(c => c.name === 'Sol Ring'), 'Sol Ring (mana value 1) stays');
  assert.ok(s.playerGraveyard.some(c => c.name === 'Blast Zone'), 'Blast Zone was sacrificed');
  t.noFallback(s);
  console.log('PASS: Blast Zone — each nonland permanent of mana value 2 destroyed.');
} finally { await t.close(); }
