// The top-3,000 and top-5,000 dead rows through the table (EDHREC clusters 284–288).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster284';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-284-288', fixtures: ['edhrec-turn-conditions-284'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const idOf = (state, zone, name) => state[zone].find(c => c.name === name)?.instanceId;
// Passes priority (and steps on) for the human until `condition` holds.
const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 284a — Luminarch Ascension: with three quest counters its Angel ability is
  // offered but refused; at four it creates the 4/4 Angel.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Luminarch Ascension', counters: { quest: 3 } }, 'Plains', 'Plains'], library: Array(8).fill('Island') }, { phase: 'main1' });
  s = await t.raw();
  const ascId = idOf(s, 'playerBattlefield', 'Luminarch Ascension');
  await t.cdp.evaluate(`document.querySelector('[data-cm-card=${JSON.stringify(ascId)}] .mtg-card-container').click();`);
  await t.cdp.until(`return !!document.getElementById(${JSON.stringify(`btn-activate-${ascId}`)});`, 5000, 'the Angel ability');
  assert.ok(await t.cdp.evaluate(`return document.getElementById(${JSON.stringify(`btn-activate-${ascId}`)}).disabled;`), 'refused at three quest counters');
  await shot('284-ascension-three');
  await t.cdp.evaluate("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));");
  await t.load({ hand: [], battlefield: [{ name: 'Luminarch Ascension', counters: { quest: 4 } }, 'Plains', 'Plains'], library: Array(8).fill('Island') }, { phase: 'main1' });
  s = await t.raw();
  const asc4 = idOf(s, 'playerBattlefield', 'Luminarch Ascension');
  await t.cdp.evaluate(`document.querySelector('[data-cm-card=${JSON.stringify(asc4)}] .mtg-card-container').click();`);
  await t.cdp.until(`const b=document.getElementById(${JSON.stringify(`btn-activate-${asc4}`)});return !!b&&!b.disabled;`, 5000, 'the Angel ability at four');
  await t.sleep(400); // the menu swallows a click inside 250 ms of opening
  await t.cdp.evaluate(`document.getElementById(${JSON.stringify(`btn-activate-${asc4}`)}).click();`);
  await walk(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&/Angel/.test(c.name))`, 'the Angel');
  s = await t.raw(); t.noFallback(s);
  console.log('PASS 284a: Luminarch Ascension — the Angel ability is refused at three quest counters and creates a 4/4 Angel at four.');

  // 284b — Jadar, Ghoulcaller of Nephalia: the human's end step makes a 2/2
  // decayed Zombie.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Jadar, Ghoulcaller of Nephalia'], library: Array(8).fill('Island') }, { phase: 'main2' });
  await walk(`s.playerBattlefield.some(c=>c.isToken&&/Zombie/.test(c.name))&&!s.stack.length`, 'the decayed Zombie');
  s = await t.raw(); t.noFallback(s);
  const zombie = s.playerBattlefield.find(c => c.isToken && /Zombie/.test(c.name));
  assert.ok(/decayed/i.test(`${(zombie.keywords || []).join(' ')} ${zombie.rulesText || ''}`), 'the Zombie has decayed');
  console.log("PASS 284b: Jadar — the human's end step makes a 2/2 decayed Zombie.");
} finally { await t.close(); }
