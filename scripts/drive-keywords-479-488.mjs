// The top-5,000 dead rows through the table (EDHREC clusters 479–488).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster479';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-479-488', fixtures: ['edhrec-gargos-479'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 479a — Gargos, Vicious Watcher: AI's Lightning Bolt at the human's
  // Grizzly Bears; Gargos fights AI's Hill Giant, which dies.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Gargos, Vicious Watcher', 'Grizzly Bears'], library: Array(8).fill('Plains') },
    { phase: 'main1', activePlayer: 'ai', priority: 'ai', ai: { ...t.base.ai, battlefield: ['Hill Giant', 'Mountain'], hand: ['Lightning Bolt'] } });
  { const st = await t.raw();
    await t.act(`aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(st.aiHand[0].instanceId)},targetCardId:${JSON.stringify(st.playerBattlefield.find(c => c.name === 'Grizzly Bears').instanceId)}}])`); }
  await t.progress(`p?.kind==='zoneTarget'||p?.kind==='targeting'||!!window.__chuckleFlags?.targeting||s.aiGraveyard.some(c=>c.name==='Hill Giant')`, 'the fight target');
  if (!(await t.raw()).aiGraveyard.some(c => c.name === 'Hill Giant')) await t.aimAt('Hill Giant', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Hill Giant')`, 'the fight');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.some(c => c.name === 'Gargos, Vicious Watcher'), 'Gargos survives the fight');
  await shot('479-gargos');
  console.log("PASS 479a: Gargos, Vicious Watcher — AI's Lightning Bolt at the human's Grizzly Bears sends Gargos to fight AI's Hill Giant.");

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
