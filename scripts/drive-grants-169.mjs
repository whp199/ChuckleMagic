// scripts/drive-grants-169.mjs — EDHREC cluster 169 (target-gated grants and
// keyword loss) through the REAL table (the grants and losses themselves are
// unit-tested in edhrec-grants-169.test.js).
// (1) Concordant Crossroads: a Grizzly Bears cast this turn attacks AI.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'grants-169', fixtures: ['edhrec-grants-169'] });
try {
  await t.load({ battlefield: ['Concordant Crossroads', 'Forest', 'Forest'], hand: ['Grizzly Bears'], library: Array(6).fill('Forest'), life: 40 });
  await t.act("cast('Grizzly Bears')");
  await t.progress("!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')", 'the Bears resolve');
  await t.cdp.until("const s=window.__chuckle.state;if(s.currentPhase==='declareAttackers')return true;if(s.priorityPlayer==='player'&&!s.stack.length)window.__chuckle.do.nextStep();return false;", 20000, 'the declare-attackers step');
  await t.cdp.evaluate("window.__chuckle.do.attack('Grizzly Bears','ai');");
  await t.progress("s.playerBattlefield.some(c=>c.name==='Grizzly Bears'&&c.attacking)", 'the Bears attack');
  const s = await t.raw();
  assert.ok(s.playerBattlefield.find(c => c.name === 'Grizzly Bears').attacking, 'attacking the turn it was cast');
  t.noFallback(s);
  console.log('PASS: Concordant Crossroads — a Grizzly Bears cast this turn attacked.');
} finally { await t.close(); }
