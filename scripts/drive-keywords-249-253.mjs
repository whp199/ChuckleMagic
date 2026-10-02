// Keyword mechanics through the table (EDHREC clusters 249–253): explore,
// and the later clusters' flows.
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster249';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-249-253', fixtures: ['edhrec-explore-249'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 249 — Cenote Scout cast from the hand explores as it enters: the Grizzly
  // Bears on top is revealed, the Scout gets a +1/+1 counter, and the player
  // puts the Bears into the graveyard from the Explore choice.
  await t.load({ hand: ['Cenote Scout'], battlefield: ['Forest'], library: ['Grizzly Bears', ...Array(8).fill('Forest')] }, { phase: 'main1' });
  await t.act("cast('Cenote Scout')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='lookOrder'`, 'the explore choice');
  assert.match(String((await t.raw()).pendingResolutionChoice.prompt), /^Explore: choose "Grizzly Bears"/);
  await shot('249-explore-choice');
  await t.cdp.evaluate(`const req=window.__chuckle.state.pendingResolutionChoice;document.getElementById('cost-pick-'+req.cards[0].instanceId).click();`);
  await t.cdp.until("const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;", 5000, 'the choice ready');
  await t.cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice`, 'the explore resolves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Cenote Scout')?.counters?.['+1/+1'], 1, 'the Scout explored a nonland card');
  assert.ok(s.playerGraveyard.some(c => c.name === 'Grizzly Bears'), 'the Bears went to the graveyard');
  assert.equal(s.playerLibrary[0]?.name, 'Forest', 'the next card is on top');
  console.log('PASS 249: Cenote Scout explores as it enters; the revealed Grizzly Bears goes to the graveyard from the Explore choice and the Scout gets a counter.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
