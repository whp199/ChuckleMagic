// The top-5,000 dead rows through the table (EDHREC clusters 489–498).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster489';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-489-498', fixtures: ['edhrec-pain-489'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 489a — Pain for All: the human enchants their Craw Wurm, which deals 6
  // to AI; the Wurm is not among the targets offered.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Pain for All'], battlefield: ['Craw Wurm'], mana: { R: 3 }, library: Array(8).fill('Mountain') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'] } });
  await t.act("cast('Pain for All')");
  await t.aimAt('Craw Wurm', 'player');
  await t.progress(`p?.kind==='chooseOne'&&/Pain for All/.test(p.source||'')`, 'the damage target');
  { const labels = (await t.prompt()).labels;
    assert.ok(!labels.some(l => /Craw Wurm/.test(l)), 'the Wurm is not a target: ' + labels.join('|'));
    assert.ok(labels.some(l => /Grizzly Bears/.test(l)), 'the Bears is a target'); }
  await shot('489-pain-for-all');
  await t.cdp.evaluate('window.__chuckle.do.choose(0);');
  await t.progress(`!s.stack.length&&!p`, 'the damage');
  s = await t.raw(); t.noFallback(s);
  assert.equal([s.aiLife, s.ai2Life, s.ai3Life].filter(l => l === 34).length, 1, 'an opponent takes 6');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Pain for All')?.attachedTo, s.playerBattlefield.find(c => c.name === 'Craw Wurm').instanceId, 'Pain for All enchants the Wurm');
  console.log('PASS 489a: Pain for All — the human enchants Craw Wurm, which deals 6 to an opponent; the Wurm itself is not offered as a target.');

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
