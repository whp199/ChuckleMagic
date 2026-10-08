// The top-5,000 dead rows through the table (EDHREC clusters 399–408).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster399';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-399-408', fixtures: ['edhrec-combat-payoffs-399'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 399a — Quartzwood Crasher: its 6 trample damage makes a 6/6 Dinosaur Beast.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Quartzwood Crasher', attacking: true, tapped: true }], library: Array(8).fill('Island') },
    { phase: 'declareBlockers', blocksDeclared: true, ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate('window.__chuckle.do.combat();');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&/Dinosaur Beast/.test(c.typeLine||''))`, 'the Dinosaur Beast');
  s = await t.raw(); t.noFallback(s);
  { const beast = s.playerBattlefield.find(c => c.isToken && /Dinosaur Beast/.test(c.typeLine || ''));
    assert.equal(Number(beast.power), 6, 'a 6/6'); }
  await shot('399-quartzwood-crasher');
  console.log("PASS 399a: Quartzwood Crasher — its 6 trample damage makes the human a 6/6 Dinosaur Beast.");

  // 399b — Broodcaller Scourge: its 5 damage lets the human put Hill Giant
  // from their hand onto the battlefield.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Hill Giant'], battlefield: [{ name: 'Broodcaller Scourge', attacking: true, tapped: true }], library: Array(8).fill('Island') },
    { phase: 'declareBlockers', blocksDeclared: true, ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate('window.__chuckle.do.combat();');
  await t.progress(`p&&p.kind==='cardPick'&&/Broodcaller/.test(p.source||'')`, "the Scourge's hand pick");
  await t.act('pickCards("Hill Giant")');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant')`, 'the Giant put');
  s = await t.raw(); t.noFallback(s);
  await shot('399-broodcaller-scourge');
  console.log("PASS 399b: Broodcaller Scourge — its 5 combat damage lets the human put their Hill Giant onto the battlefield.");

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
