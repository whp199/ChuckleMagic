// The top-5,000 dead rows through the table (EDHREC clusters 304–308).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster304';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-304-308', fixtures: ['edhrec-top-casting-304'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 304a — Conspicuous Snoop: the human casts the Goblin Guide on top of
  // their library.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Conspicuous Snoop'], mana: { R: 1 }, library: ['Goblin Guide', ...Array(7).fill('Plains')] }, { phase: 'main1' });
  await t.act("cast('Goblin Guide')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Goblin Guide')`, 'the Goblin');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerLibrary[0].name, 'Plains', 'cast from the top');
  await shot('304-snoop');
  console.log('PASS 304a: Conspicuous Snoop — the human casts the Goblin Guide from the top of their library.');

  // 304b — Thundermane Dragon: the human casts the Shivan Dragon on top of
  // their library; it has haste.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Thundermane Dragon'], mana: { R: 2, C: 4 }, library: ['Shivan Dragon', ...Array(7).fill('Plains')] }, { phase: 'main1' });
  await t.act("cast('Shivan Dragon')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Shivan Dragon')`, 'the Dragon');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.find(c => c.name === 'Shivan Dragon').haste, 'with haste');
  console.log("PASS 304b: Thundermane Dragon — the human's Shivan Dragon cast from the top has haste.");

  // 304c — Fortune Teller's Talent at level 2: after the human casts Lightning
  // Bolt, they play the Forest on top of their library.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: [{ name: "Fortune Teller's Talent", classLevel: 2 }], mana: { R: 1 }, library: ['Forest', ...Array(7).fill('Plains')] }, { phase: 'main1' });
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('AI', 'ai', 1);
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Lightning Bolt')`, 'the Bolt');
  await t.act("playLand('Forest')");
  await t.progress(`s.playerBattlefield.some(c=>c.name==='Forest')`, 'the Forest');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerLibrary[0].name, 'Plains', 'played from the top');
  console.log("PASS 304c: Fortune Teller's Talent — once the human cast Lightning Bolt, they play the Forest from the top of their library.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
