// Keyword mechanics through the table (EDHREC clusters 244–248): prototype,
// and the later clusters' flows.
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster244';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-244-248', fixtures: ['edhrec-prototype-244'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 244 — Steel Seraph cast from the hand prototyped: the cast dialog offers
  // Prototype {1}{W}{W}; it enters as a white 3/3 flier.
  await t.load({ hand: ['Steel Seraph'], battlefield: ['Plains', 'Plains', 'Wastes'], library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Steel Seraph')");
  await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>b.textContent.trim().startsWith('Prototype'));`, 10000, 'the prototype choice');
  await shot('244-prototype-choice');
  await t.cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith('Prototype')).click();`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Steel Seraph')`, 'the Seraph resolves');
  s = await t.raw(); t.noFallback(s);
  const seraph = s.playerBattlefield.find(c => c.name === 'Steel Seraph');
  assert.ok(seraph.prototyped && String(seraph.power) === '3' && String(seraph.toughness) === '3', 'a 3/3 prototyped Seraph');
  assert.deepEqual(seraph.colors, ['W'], 'white');
  assert.ok(s.playerBattlefield.filter(c => /Plains|Wastes/.test(c.name)).every(c => c.tapped), 'three lands paid {1}{W}{W}');
  console.log('PASS 244: Steel Seraph is cast prototyped from the cast dialog for {1}{W}{W} and enters as a white 3/3.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
