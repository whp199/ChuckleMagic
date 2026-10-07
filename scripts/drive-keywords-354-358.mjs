// The top-5,000 dead rows through the table (EDHREC clusters 354–358).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster354';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-354-358', fixtures: ['edhrec-equipment-354'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 354a — Wizard's Staff: the human's equipped Grizzly Bears has prowess,
  // and the Staff doubles it — their Sol Ring gives the Bears +2/+2.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Sol Ring'], battlefield: ['Grizzly Bears', { name: "Wizard's Staff", attachedToName: 'Grizzly Bears' }], mana: { C: 1 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Sol Ring')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Sol Ring')&&Number(s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.tempPower)===2`, 'the prowess');
  s = await t.raw(); t.noFallback(s);
  assert.equal(Number(s.playerBattlefield.find(c => c.name === 'Grizzly Bears').tempToughness), 2, '+2/+2');
  await shot('354-staff');
  console.log("PASS 354a: Wizard's Staff — the human's equipped Grizzly Bears gets +2/+2 from one noncreature spell (prowess, triggered twice).");

  // 354b — Black Mage's Rod and Mjölnir on the human's Hill Giant: their Sol
  // Ring has the Giant deal 1 damage to each opponent, doubled to 2.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Sol Ring'], battlefield: ['Hill Giant', { name: "Black Mage's Rod", attachedToName: 'Hill Giant' }, { name: 'Mjölnir, Hammer of Thor', attachedToName: 'Hill Giant' }],
    mana: { C: 1 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Sol Ring')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Sol Ring')&&s.aiLife===38`, 'the damage');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiLife, s.ai2Life, s.ai3Life], [38, 38, 38], 'each opponent took 2');
  assert.equal(s.playerLife, 40, 'the human took none');
  await shot('354-rod');
  console.log("PASS 354b: Black Mage's Rod and Mjölnir — the human's Hill Giant deals 1 damage to each opponent for their Sol Ring, doubled to 2.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
