// The top-5,000 dead rows through the table (EDHREC clusters 289–293).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster289';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-289-293', fixtures: ['edhrec-modes-289'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const idOf = (state, zone, name) => state[zone].find(c => c.name === name)?.instanceId;
const button = async re => t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 289a — Heartless Act: the human chooses its second mode and aims it at
  // the AI's Hill Giant (three +1/+1 counters and a shield): the shield and
  // two +1/+1 counters come off.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Heartless Act'], battlefield: ['Swamp', 'Swamp'], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [{ name: 'Hill Giant', counters: { '+1/+1': 3, shield: 1 } }] } });
  await t.act("cast('Heartless Act')");
  await t.progress(`p?.kind==='castModalChoice'`, 'the mode');
  await shot('289-heartless-modes');
  await t.act('chooseModes(1)');
  await t.aimAt('Hill Giant', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Heartless Act')`, 'Heartless Act resolves');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.aiBattlefield.find(c => c.name === 'Hill Giant').counters, { '+1/+1': 1 }, 'the shield and two +1/+1 counters removed');
  console.log("PASS 289a: Heartless Act — the human's second mode removes the Hill Giant's shield and two of its +1/+1 counters.");

  // 289b — Umezawa's Jitte: activated from the card menu, the human chooses
  // "Equipped creature gets +2/+2" and the Grizzly Bears become 4/4.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Grizzly Bears', { name: "Umezawa's Jitte", attachedToName: 'Grizzly Bears', counters: { charge: 2 } }], library: Array(8).fill('Plains') }, { phase: 'main1' });
  s = await t.raw();
  const bearsId = idOf(s, 'playerBattlefield', 'Grizzly Bears');
  // An attached Equipment shows on its creature; the activate verb is the menu's.
  await t.act(`activate(${JSON.stringify("Umezawa's Jitte")})`);
  await t.progress(`p?.kind==='abilityPicker'`, 'the ability picker');
  await button('/^Remove 1 charge counter/');
  await t.progress(`p?.kind==='modalChoice'||p?.kind==='castModalChoice'||!!document.querySelector('[role="dialog"]')`, 'the Jitte modes');
  await shot('289-jitte-modes');
  await t.act('chooseModes(0)');
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==="Umezawa's Jitte")?.counters?.charge===1)`, 'the pump');
  s = await t.raw(); t.noFallback(s);
  const pumped = s.playerBattlefield.find(c => c.instanceId === bearsId);
  assert.equal((pumped.tempPower || 0) + Number(pumped.power), 4, 'the Bears are 4/4');
  console.log("PASS 289b: Umezawa's Jitte — activated from the card menu, the human's first mode makes the Grizzly Bears 4/4.");
} finally { await t.close(); }
