import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'bane-defender-routing', fixtures: ['bane-defender-routing'] });
const progress = (condition, label) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, label);
try {
  await t.act("attack('Bane of Bala Ged', 'The Beamtown Bullies')");
  await t.act('confirmAttackers()');
  await t.progress("!s.stack.length&&s.ai2Exile.length===2", 'Bane exiles two permanents');
  let s = await t.raw();
  assert.deepEqual(s.ai2Exile.map(c => c.name), ['Bojuka Bog', 'Plains']);
  assert.equal(s.ai2Battlefield.filter(c => c.name === 'Plains').length, 1);
  assert.equal(s.ai2Battlefield.length, 6);
  assert.equal(s.ai2Life, 37);
  assert.equal(s.currentPhase, 'declareAttackers');
  await progress("s.currentPhase==='combatDamage'", 'combat damage');
  s = await t.raw();
  assert.equal(s.ai2Life, 26);
  assert.equal(s.ai2Exile.length, 2);
  t.noFallback(s);
  console.log('PASS: Bane attacks the last surviving opponent, exiles Bojuka Bog and one of two Plains before blockers, then the two attackers deal 11 damage.');
} finally { await t.close(); }
