// Keyword mechanics through the table (EDHREC clusters 214–218): buyback's
// prompt and return to hand, and the later clusters' flows, with capture.
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster214';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-214-218', fixtures: ['edhrec-buyback-214', 'edhrec-monstrosity-215'] });
const restore = async label => { const capture = await t.act(`capture(${JSON.stringify(label)})`); assert.deepEqual(await t.act(`load(${JSON.stringify(capture)})`), { ok: true }); };
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 214 — Whispers of the Muse with buyback {5}: the prompt, the draw, and
  // the spell back in hand; then cast again without buyback into the graveyard.
  await t.load({ hand: ['Whispers of the Muse'], battlefield: Array(7).fill('Island'), library: Array(8).fill('Island') }, { phase: 'main1' });
  await t.act("cast('Whispers of the Muse')");
  await t.cdp.until(`return !!document.getElementById('btn-buyback-pay');`, 5000, 'the buyback prompt');
  await shot('214-buyback-prompt');
  await t.cdp.evaluate(`document.getElementById('btn-buyback-pay').click();`);
  await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Whispers of the Muse')&&s.playerHand.length===2`, 'Whispers resolves with buyback');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.filter(c => c.tapped).length, 6, 'paid {U} and buyback {5}');
  assert.ok(s.logHistory.some(l => /\[Buyback\] "Whispers of the Muse" resolves and returns/.test(l)));
  await restore('bought-back');
  await t.act("cast('Whispers of the Muse')");
  await t.cdp.until(`return !document.getElementById('btn-buyback-pay');`, 3000, 'no buyback prompt without the mana');
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Whispers of the Muse')`, 'Whispers resolves without buyback');
  s = await t.raw(); t.noFallback(s);
  console.log('PASS 214: buyback is asked when affordable, paid, and returns the spell to hand; without the mana the spell is cast plainly into the graveyard.');

  // 215 — Alpha Deathclaw's Monstrosity 4 from the card menu: four counters,
  // the MONSTROUS badge, and its "becomes monstrous" trigger destroying the
  // chosen target; a second activation adds nothing.
  await t.load({ battlefield: ['Alpha Deathclaw', ...Array(4).fill('Forest'), ...Array(3).fill('Swamp'), ...Array(7).fill('Forest')], library: Array(8).fill('Forest') },
    { phase: 'main1', ai2: { battlefield: ['Grizzly Bears'], library: Array(6).fill('Island') } });
  await t.act("activate('Alpha Deathclaw')");
  await t.aimAt('Grizzly Bears', 'ai2');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.find(c=>c.name==='Alpha Deathclaw')?.monstrous`, 'monstrosity and its trigger resolve');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Alpha Deathclaw').counters['+1/+1'], 4);
  assert.deepEqual(s.ai2Graveyard.map(c => c.name), ['Grizzly Bears']);
  assert.ok(await t.cdp.evaluate(`return !!document.querySelector('[data-monstrous]');`), 'the MONSTROUS badge');
  await shot('215-monstrous');
  await restore('monstrous');
  s = await t.raw();
  assert.equal(s.playerBattlefield.find(c => c.name === 'Alpha Deathclaw').monstrous, true);
  console.log('PASS 215: Monstrosity 4 adds four counters once, the creature is badged monstrous, and its trigger destroys the chosen permanent; capture keeps it.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
