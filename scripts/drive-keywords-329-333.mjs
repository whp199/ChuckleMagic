// The top-5,000 dead rows through the table (EDHREC clusters 329–333).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster329';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-329-333', fixtures: ['edhrec-treasure-329'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
// Combat needs the steps walked: pass with a stack, step without one, stop on `condition`.
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 329a — Bloodroot Apothecary: the human chooses the AI, and each of them
  // gets a Treasure.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Bloodroot Apothecary'], battlefield: [], mana: { G: 1, C: 2 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Bloodroot Apothecary')");
  await t.progress(`!!s.pendingPlayerChoice||p?.kind==='choosePlayer'`, 'the opponent');
  await shot('329-apothecary');
  await t.cdp.evaluate("window.__chuckle.do.choosePlayer('ai');");
  await t.progress(`!s.stack.length&&!p&&!s.pendingPlayerChoice&&s.aiBattlefield.some(c=>/Treasure/.test(c.name))`, 'the Treasures');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.filter(c => /Treasure/.test(c.name)).length, 1, "the human's Treasure");
  assert.equal(s.ai2Battlefield.filter(c => /Treasure/.test(c.name)).length, 0, 'AI2 gets none');
  console.log("PASS 329a: Bloodroot Apothecary — the human chooses the AI, and each of them gets a Treasure.");

  // 329b — Bottle-Cap Blast: 5 damage to the AI's Grizzly Bears, and the
  // human gets three tapped Treasures for the excess.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Bottle-Cap Blast'], battlefield: [], mana: { R: 1, C: 4 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'] } });
  await t.act("cast('Bottle-Cap Blast')");
  // Improvise opens the payment window; the target is the Bears, in either order.
  await t.progress(`p?.kind==='manaPayment'||p?.kind==='targeting'||p?.kind==='zoneTarget'||!!window.__chuckleFlags?.targeting`, 'the payment or the target');
  for (let i = 0; i < 4; i++) {
    const p = await t.prompt(), aiming = await t.cdp.evaluate('return !!window.__chuckleFlags?.targeting;');
    if (p?.kind === 'manaPayment') await t.cdp.evaluate("const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(!b||b.disabled)throw new Error('Payment disabled');b.click();");
    else if (p?.kind === 'targeting' || aiming) await t.act("target('Grizzly Bears','ai')");
    else if (p?.kind === 'zoneTarget') await t.act("zoneTarget('Grizzly Bears')");
    else break;
    await t.cdp.until(`const p=window.__chuckle.do.prompt();return p?.kind!==${JSON.stringify(p?.kind)}||!window.__chuckleFlags?.targeting;`, 5000, 'the next step');
  }
  await t.progress(`!s.stack.length&&!p&&!s.aiBattlefield.some(c=>c.name==='Grizzly Bears')`, 'the blast');
  s = await t.raw(); t.noFallback(s);
  const made = s.playerBattlefield.filter(c => /Treasure/.test(c.name));
  assert.equal(made.length, 3, 'three Treasures for the excess');
  assert.ok(made.every(c => c.tapped), 'the Treasures are tapped');
  console.log("PASS 329b: Bottle-Cap Blast — 5 damage to the AI's Grizzly Bears, and three tapped Treasures for the excess.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
