// scripts/drive-statics-180.mjs — EDHREC cluster 180 (statics) through the
// REAL table.
// (1) Nighthawk Scavenger attacks AI: its power is 1 plus the card types
//     among cards in its opponents' graveyards (an instant, a land and an
//     artifact: 4). AI loses 4 and the human gains 4 (lifelink).
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'statics-180', fixtures: ['edhrec-statics-180'] });
try {
  await t.load({ battlefield: ['Nighthawk Scavenger'], hand: [], library: Array(6).fill('Forest'), life: 40 },
    { phase: 'declareAttackers', ai: { graveyard: ['Lightning Bolt', 'Forest'], life: 40 }, ai2: { graveyard: ['Sol Ring'], life: 40 } });
  await t.cdp.evaluate("window.__chuckle.do.attack('Nighthawk Scavenger','ai');");
  await t.cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.combatDamageComplete&&!s.stack.length)return true;if(s.priorityPlayer==='player'&&!p){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;", 40000, 'combat to finish');
  const s = await t.raw();
  assert.equal(s.aiLife, 36, 'Nighthawk Scavenger dealt 4');
  assert.equal(s.playerLife, 44, 'lifelink');
  t.noFallback(s);
  console.log('PASS: Nighthawk Scavenger — power 1 + three card types in its opponents\' graveyards; AI took 4.');
} finally { await t.close(); }
