// scripts/drive-payoffs-183.mjs — EDHREC cluster 183 (combat and step
// payoffs) through the REAL table.
// (1) Grizzly Bears wearing Sword of Forge and Frontier attacks AI and
//     connects: the top two cards of the library are exiled to be played this
//     turn, and the human may play an additional land.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'payoffs-183', fixtures: ['edhrec-payoffs-183'] });
try {
  await t.load({ battlefield: ['Grizzly Bears', { name: 'Sword of Forge and Frontier', attachedToName: 'Grizzly Bears' }], hand: [], library: ['Forest', 'Island', 'Forest', 'Island'], life: 40 },
    { phase: 'declareAttackers' });
  await t.cdp.evaluate("window.__chuckle.do.attack('Grizzly Bears','ai');");
  await t.cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.combatDamageComplete&&!s.stack.length&&s.playerExile.length===2)return true;if(s.priorityPlayer==='player'&&!p){if(s.stack.length)window.__chuckle.do.pass();else if(!s.combatDamageComplete)window.__chuckle.do.nextStep();}return false;", 40000, 'combat and the Sword trigger');
  const s = await t.raw();
  assert.equal(s.aiLife, 36, 'the equipped Bears dealt 4');
  assert.equal(s.playerLibrary.length, 2, 'two cards left the library');
  assert.equal(s.extraLandDrops?.player, 1, 'an additional land this turn');
  t.noFallback(s);
  console.log('PASS: Sword of Forge and Frontier — two cards exiled to play, an extra land drop.');
} finally { await t.close(); }
