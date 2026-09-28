// scripts/drive-mana-triggers-164.mjs — EDHREC cluster 164 (mana triggers)
// through the REAL table.
// (1) Leyline of Abundance: the human's Llanowar Elves and one Forest pay
//     for Centaur Courser ({2}{G}) — the Elves add {G}{G}.
// (2) Gauntlet of Power (green): two Forests pay for Centaur Courser.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'mana-triggers-164', fixtures: ['edhrec-mana-triggers-164'] });
try {
  await t.load({ battlefield: [{ name: 'Llanowar Elves', summoningSickness: false }, 'Leyline of Abundance', 'Forest'], hand: ['Centaur Courser'], life: 40 });
  await t.act("cast('Centaur Courser')");
  await t.progress("!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Centaur Courser')", 'the Courser resolves');
  let s = await t.raw();
  assert.ok(s.playerBattlefield.find(c => c.name === 'Llanowar Elves').tapped, 'the Elves were tapped');
  t.noFallback(s);
  console.log('PASS: Leyline of Abundance — Llanowar Elves and a Forest paid for a three-drop.');

  await t.load({ battlefield: [{ name: 'Gauntlet of Power', chosenColor: 'green' }, 'Forest', 'Forest'], hand: ['Centaur Courser'], life: 40 });
  await t.act("cast('Centaur Courser')");
  await t.progress("!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Centaur Courser')", 'the Courser resolves');
  s = await t.raw();
  const courser = s.playerBattlefield.find(c => c.name === 'Centaur Courser');
  t.noFallback(s);
  console.log(`PASS: Gauntlet of Power — two Forests paid for a three-drop (the Courser is green: ${courser ? 'on the battlefield' : 'missing'}).`);
} finally { await t.close(); }
