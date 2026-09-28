// scripts/drive-casts-168.mjs — EDHREC cluster 168 (graveyard-leave and cast
// triggers) through the REAL table.
// (1) Black Waltz No. 3: the human casts Sol Ring — 2 damage to each opponent.
// (2) Teval: the human flashes back Think Twice from the graveyard — a Zombie
//     Druid.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'casts-168', fixtures: ['edhrec-casts-168'] });
try {
  await t.load({ battlefield: ['Black Waltz No. 3', 'Island'], hand: ['Sol Ring'], library: Array(6).fill('Island'), life: 40 });
  await t.act("cast('Sol Ring')");
  await t.progress("!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Sol Ring')&&s.aiLife<40", 'the Waltz trigger resolves');
  let s = await t.raw();
  assert.deepEqual([s.aiLife, s.ai2Life, s.ai3Life], [38, 38, 38], 'two damage to each opponent');
  t.noFallback(s);
  console.log('PASS: Black Waltz No. 3 — Sol Ring cast, 2 damage to each opponent.');

  await t.load({ battlefield: ['Teval, the Balanced Scale', 'Island', 'Island', 'Island'], hand: [], graveyard: ['Think Twice'], library: Array(6).fill('Island'), life: 40 });
  await t.act("cast('Think Twice')");
  await t.progress("!s.stack.length&&!p&&s.playerBattlefield.some(c=>/Zombie Druid/.test(c.name))&&s.playerHand.length===1", 'the flashback and Teval resolve');
  s = await t.raw();
  assert.equal(s.playerBattlefield.filter(c => /Zombie Druid/.test(c.name)).length, 1, 'one Zombie Druid');
  assert.ok(s.playerExile.some(c => c.name === 'Think Twice'), 'flashback exiled Think Twice');
  t.noFallback(s);
  console.log('PASS: Teval — Think Twice flashed back from the graveyard made a Zombie Druid.');
} finally { await t.close(); }
