// The top-5,000 dead rows through the table (EDHREC clusters 469–478).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster469';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-469-478', fixtures: ['edhrec-jace-469'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 469a — Jace, the Mind Sculptor: the human's +2 looks at the top of AI's
  // library and puts the Shivan Dragon on the bottom.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Jace, the Mind Sculptor', counters: { loyalty: 3 } }], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [], library: ['Shivan Dragon', ...Array(7).fill('Mountain')] } });
  await t.cdp.evaluate(`window.__chuckle.do.activate('Jace, the Mind Sculptor');`);
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='zoneTarget')return true;if(p?.kind!=='abilityPicker')return false;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/Look at the top card of target player/i.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, 'the +2 target');
  await t.act("zoneTarget('AI','ai')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='peekTop'`, 'the look');
  await shot('469-jace');
  await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([q.cards[0].instanceId]);return true;`);
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.aiLibrary.at(-1)?.name==='Shivan Dragon'`, 'the bottom');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Jace, the Mind Sculptor').counters.loyalty, s.logHistory.some(l => /Shivan/.test(l))], [5, false], 'loyalty 5; the Dragon never named');
  console.log("PASS 469a: Jace, the Mind Sculptor — the human's +2 puts the Shivan Dragon from the top of AI's library on the bottom.");

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
