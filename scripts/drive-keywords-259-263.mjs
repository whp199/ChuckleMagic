// Keyword mechanics through the table (EDHREC clusters 259–263): assist and
// cipher, and the later clusters' flows.
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster259';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-259-263', fixtures: ['edhrec-assist-cipher-259'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 259 — cipher: Last Thoughts draws a card, then the player encodes it on
  // the Grizzly Bears from the Cipher choice; the card waits in exile.
  await t.load({ hand: ['Last Thoughts'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Grizzly Bears'], library: Array(8).fill('Island') }, { phase: 'main1' });
  s = await t.raw();
  const handBefore = s.playerHand.length;
  await t.act("cast('Last Thoughts')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='cipherEncode'`, 'the cipher choice');
  await shot('259-cipher-choice');
  s = await t.raw();
  await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(s.playerBattlefield.find(c => c.name === 'Grizzly Bears').instanceId)}).click();`);
  await t.cdp.until("const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;", 5000, 'the cipher confirm');
  await t.cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.playerExile.some(c=>c.name==='Last Thoughts')`, 'Last Thoughts is encoded');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerHand.length, handBefore - 1 + 1, 'one card drawn');
  const encoded = s.playerExile.find(c => c.name === 'Last Thoughts');
  assert.equal(encoded.encodedOn?.name, 'Grizzly Bears', 'encoded on the Bears');
  assert.ok(!s.playerGraveyard.some(c => c.name === 'Last Thoughts'), 'not in the graveyard');
  console.log('PASS 259: Last Thoughts draws a card and is encoded on the Grizzly Bears from the Cipher choice.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
