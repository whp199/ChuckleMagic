// The top-5,000 dead rows through the table (EDHREC clusters 509–518).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster509';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-509-518', fixtures: ['edhrec-bushwhack-509'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 509a — Bushwhack: the human chooses the fight mode, aims it at their Craw
  // Wurm, then at AI's Hill Giant; the Giant dies, the Wurm keeps 3 damage.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Bushwhack'], battlefield: ['Craw Wurm', 'Llanowar Elves'], mana: { G: 1 }, library: Array(8).fill('Forest') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await t.act("cast('Bushwhack')");
  await t.progress(`p?.kind==='castModalChoice'`, 'the mode choice');
  await shot('509-bushwhack');
  await t.act('chooseModes(1)');
  await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, 'the first target');
  // The first slot is the human's own creature: AI's Giant is refused there.
  await t.act("target('Hill Giant','ai')");
  assert.ok(!(await t.raw()).stack.length, 'no cast on a wrong-side first target');
  await t.act("target('Craw Wurm','player')");
  await t.act("target('Hill Giant','ai')");
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Bushwhack')`, 'the fight');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiGraveyard.map(c => c.name), s.playerBattlefield.find(c => c.name === 'Craw Wurm')?.damageMarked], [['Hill Giant'], 3], 'the Giant dies; the Wurm keeps 3');
  assert.ok(s.logHistory.some(l => /"Craw Wurm" fights "Hill Giant"/.test(l)), 'the fight is logged');
  console.log("PASS 509a: Bushwhack — the human chooses the fight, aims it at their Craw Wurm and AI's Hill Giant; the Giant dies and the Wurm keeps 3 damage.");

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
