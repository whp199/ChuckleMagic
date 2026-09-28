// scripts/drive-arrivals-167.mjs — EDHREC cluster 167 (entering and dying
// qualifiers) through the REAL table.
// (1) Enduring Courage: the human casts Grizzly Bears — it gets +2/+0 and haste.
// (2) Luminous Broodmoth: the human Bolts their own Grizzly Bears — it
//     returns with a flying counter.
// (3) Amulet of Vigor: the human plays Dismal Backwater, which enters
//     tapped — Amulet untaps it.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'arrivals-167', fixtures: ['edhrec-arrivals-167'] });
const bears = s => s.playerBattlefield.find(c => c.name === 'Grizzly Bears');
try {
  await t.load({ battlefield: ['Enduring Courage', 'Forest', 'Forest'], hand: ['Grizzly Bears'], library: Array(6).fill('Forest'), life: 40 });
  await t.act("cast('Grizzly Bears')");
  await t.progress("!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')&&s.logHistory.some(l=>/Enduring Courage/.test(l))", 'the Courage trigger resolves');
  let s = await t.raw();
  const pumped = bears(s);
  assert.equal(pumped.tempPower ?? 0, 2, 'Grizzly Bears got +2/+0');
  assert.ok((pumped.tempKeywords || pumped.grantedKeywords || []).includes('haste') || JSON.stringify(pumped).includes('haste'), 'and haste');
  t.noFallback(s);
  console.log('PASS: Enduring Courage — the cast Grizzly Bears got +2/+0 and haste.');

  await t.load({ battlefield: ['Luminous Broodmoth', 'Grizzly Bears', 'Mountain'], hand: ['Lightning Bolt'], library: Array(6).fill('Forest'), life: 40 });
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress("!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears'&&c.counters?.flying)", 'the Bears return with flying');
  s = await t.raw();
  assert.equal(bears(s).counters.flying, 1, 'a flying counter');
  t.noFallback(s);
  console.log('PASS: Luminous Broodmoth — the Bolted Grizzly Bears returned with a flying counter.');

  await t.load({ battlefield: ['Amulet of Vigor'], hand: ['Dismal Backwater'], library: Array(6).fill('Forest'), life: 40 });
  await t.act("playLand('Dismal Backwater')");
  await t.progress("!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Dismal Backwater')&&s.logHistory.some(l=>/Amulet of Vigor/.test(l))", 'the Amulet trigger resolves');
  s = await t.raw();
  assert.equal(s.playerBattlefield.find(c => c.name === 'Dismal Backwater').tapped, false, 'untapped');
  t.noFallback(s);
  console.log('PASS: Amulet of Vigor — Dismal Backwater entered tapped and was untapped.');
} finally { await t.close(); }
