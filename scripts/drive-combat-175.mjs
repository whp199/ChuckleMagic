// scripts/drive-combat-175.mjs — EDHREC cluster 175 (attack and combat-damage
// payoffs) through the REAL table.
// (1) Drana, Liberator of Malakir and Grizzly Bears attack AI: Drana's
//     first-strike damage puts a +1/+1 counter on each attacker, so the Bears
//     deal 3 — AI loses 2 (Drana, before her counter) + 3 = 5.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'combat-175', fixtures: ['edhrec-combat-175'] });
try {
  await t.load({ battlefield: ['Drana, Liberator of Malakir', 'Grizzly Bears'], hand: [], library: Array(6).fill('Swamp'), life: 40 }, { phase: 'declareAttackers' });
  await t.cdp.evaluate("window.__chuckle.do.attack('Drana, Liberator of Malakir','Grizzly Bears','ai');");
  await t.cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.combatDamageComplete&&!s.stack.length)return true;if(s.priorityPlayer==='player'&&!p){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;", 40000, 'combat to finish');
  const s = await t.raw();
  const bears = s.playerBattlefield.find(c => c.name === 'Grizzly Bears');
  assert.equal(bears.counters?.['+1/+1'], 1, 'the Bears got a counter');
  assert.equal(s.aiLife, 35, 'Drana 2 + Bears 3');
  t.noFallback(s);
  console.log('PASS: Drana — a +1/+1 counter on each attacker after first-strike damage; AI took 5.');
} finally { await t.close(); }
