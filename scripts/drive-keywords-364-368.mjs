// The top-5,000 dead rows through the table (EDHREC clusters 364–368).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster364';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-364-368', fixtures: ['edhrec-damage-364'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 364a — Fiendish Duo: the human's Lightning Bolt at the AI deals 6.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: ['Fiendish Duo'], mana: { R: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const duoLife = s.aiLife;
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('AI', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiLife===${duoLife - 6}`, 'the doubled Bolt');
  s = await t.raw(); t.noFallback(s);
  await shot('364-duo');
  console.log("PASS 364a: Fiendish Duo — the human's Lightning Bolt deals the AI 6, double.");

  // 364b — Pariah: the AI's Pariah on its Grizzly Bears takes the human's
  // Lightning Bolt at the AI; the Bears die and the AI's life is unchanged.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: [], mana: { R: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears', { name: 'Pariah', attachedToName: 'Grizzly Bears' }] } });
  s = await t.raw();
  const pariahLife = s.aiLife;
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('AI', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Grizzly Bears')`, 'the Bears');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiLife, pariahLife, "the AI's life is unchanged");
  await shot('364-pariah');
  console.log("PASS 364b: Pariah — the human's Lightning Bolt at the AI is dealt to the AI's enchanted Grizzly Bears instead.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
