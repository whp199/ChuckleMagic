// The top-5,000 dead rows through the table (EDHREC clusters 409–418).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster409';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-409-418', fixtures: ['edhrec-batches-409'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 409a — Ingenious Artillerist: the human's Sram's Expertise makes three
  // Servos at once, one trigger: 3 damage to each opponent.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Sram's Expertise"], battlefield: ['Ingenious Artillerist'], mana: { W: 4 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Sram's Expertise")`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.isToken&&/Servo/.test(c.name+' '+c.typeLine)).length===3&&s.ai3Life<40`, 'the Servos and the damage');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiLife, s.ai2Life, s.ai3Life, s.playerLife], [37, 37, 37, 40], '3 damage to each opponent');
  await shot('409-ingenious-artillerist');
  console.log("PASS 409a: Ingenious Artillerist — Sram's Expertise makes the human three Servos at once, and each opponent takes 3.");

  // 409b — Dour Port-Mage: the human returns their Grizzly Bears with its
  // own ability, and the creature leaving without dying draws a card.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Dour Port-Mage', 'Grizzly Bears'], mana: { U: 2 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act('activate("Dour Port-Mage")');
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Grizzly Bears')&&s.playerHand.length===2`, 'the Bears returned and a card drawn');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerHand.some(c => c.name === 'Island'), 'the draw');
  await shot('409-dour-port-mage');
  console.log("PASS 409b: Dour Port-Mage — the human returns their Grizzly Bears with its ability and draws a card.");

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
