// The top-5,000 dead rows through the table (EDHREC clusters 369–378).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster369';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-369-378', fixtures: ['edhrec-counterpayoffs-369'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 369a — Shalai and Hallar: the human's Battlegrowth on their Grizzly
  // Bears puts a +1/+1 counter on it, and Shalai and Hallar deals the AI 1.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Battlegrowth'], battlefield: ['Shalai and Hallar', 'Grizzly Bears'], mana: { G: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const shalaiLife = s.aiLife;
  await t.act("cast('Battlegrowth')");
  await t.aimAt('Grizzly Bears', 'player');
  // The target opponent is the human's answer as the trigger resolves.
  await t.progress(`!!s.pendingPlayerChoice||p?.kind==='playerChoice'`, 'the opponent to damage');
  await t.act("choosePlayer('ai')");
  await t.progress(`!s.stack.length&&!p&&s.aiLife===${shalaiLife - 1}`, 'the damage');
  s = await t.raw(); t.noFallback(s);
  assert.equal(Number(s.playerBattlefield.find(c => c.name === 'Grizzly Bears')?.counters?.['+1/+1'] || 0), 1, "the Bears' counter");
  await shot('369-shalai');
  console.log("PASS 369a: Shalai and Hallar — the human's Battlegrowth puts a +1/+1 counter on their Grizzly Bears and Shalai and Hallar deals the AI 1.");

  // 369b — Rikku: the human's Battlegrowth on their Grizzly Bears makes the
  // Bears unblockable this turn.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Battlegrowth'], battlefield: ['Rikku, Resourceful Guardian', 'Grizzly Bears'], mana: { G: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Battlegrowth')");
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.tempGrants||[]).includes('unblockable')`, 'the unblockable Bears');
  s = await t.raw(); t.noFallback(s);
  await shot('369-rikku');
  console.log("PASS 369b: Rikku — the human's Battlegrowth on their Grizzly Bears makes them unblockable this turn.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
