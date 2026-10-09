// The top-5,000 dead rows through the table (EDHREC clusters 449–458).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster449';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-449-458', fixtures: ['edhrec-shigeki-449'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 449a — Shigeki, Jukai Visionary: the human pays {1}{G}, taps it and
  // returns it to their hand; of the top four, the Forest enters tapped and
  // the rest go to the graveyard.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Shigeki, Jukai Visionary'], mana: { G: 2 }, library: ['Hill Giant', 'Forest', 'Grizzly Bears', 'Plains', 'Island', 'Island'] },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("activate('Shigeki, Jukai Visionary')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='libraryDig'&&!!document.getElementById('btn-cost-confirm')`, 'the dig');
  s = await t.raw();
  assert.ok(s.playerHand.some(c => c.name === 'Shigeki, Jukai Visionary'), 'Shigeki returned to hand as the cost');
  await shot('449-shigeki');
  await t.cdp.evaluate(`const r=window.__chuckle.state.pendingResolutionChoice,c=r.cards.find(c=>c.name==='Forest');const b=document.getElementById('cost-pick-'+c?.instanceId);if(!b)throw Error('no Forest');b.click();`);
  await t.sleep(150);
  await t.cdp.evaluate("const b=document.getElementById('btn-cost-confirm');if(!b||b.disabled)throw Error('Confirm unavailable');b.click();");
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.playerBattlefield.some(c=>c.name==='Forest')`, 'the Forest');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Forest').tapped, s.playerGraveyard.map(c => c.name).sort()], [true, ['Grizzly Bears', 'Hill Giant', 'Plains']], 'the Forest tapped; the rest in the graveyard');
  console.log("PASS 449a: Shigeki, Jukai Visionary — returned to hand as its cost, it puts the Forest from the top four onto the battlefield tapped and the rest into the graveyard.");

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
