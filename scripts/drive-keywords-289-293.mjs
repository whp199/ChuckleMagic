// The top-5,000 dead rows through the table (EDHREC clusters 289–293).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster289';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-289-293', fixtures: ['edhrec-modes-289', 'edhrec-sieges-290', 'edhrec-populate-291', 'edhrec-incubate-292', 'edhrec-crimes-293'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const idOf = (state, zone, name) => state[zone].find(c => c.name === name)?.instanceId;
const button = async re => t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
// Passes priority (and steps on) for the human until `condition` holds.
const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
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

  // 290a — Frontier Siege: the human casts it and chooses Khans as it
  // enters; at the postcombat main phase it adds {G}{G}.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Frontier Siege'], battlefield: Array(4).fill('Forest'), library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Frontier Siege')");
  await t.progress(`!!s.pendingAsEntersChoice||!!document.querySelector('[role="dialog"]')`, 'the mode as it enters');
  await shot('290-siege-mode');
  await button('/^Khans/');
  await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()));`, 5000, 'Resolve');
  await button('/^Resolve [(]1/');
  await t.progress(`!s.stack.length&&!p&&!s.pendingAsEntersChoice&&!!s.playerBattlefield.find(c=>c.name==='Frontier Siege')?.chosenMode`, 'the Siege as Khans');
  s = await t.raw(); t.noFallback(s);
  assert.equal(String(s.playerBattlefield.find(c => c.name === 'Frontier Siege').chosenMode).toLowerCase(), 'khans', 'Khans chosen');
  await t.act('holdAi(false)');
  await walk(`s.currentPhase==='main2'`, 'the postcombat main phase', 45000);
  await t.progress(`!s.stack.length&&!p&&(s.playerManaPool?.G||0)>=2`, 'the Khans mana');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerManaPool.G, 2, '{G}{G} in the postcombat main phase');
  console.log('PASS 290a: Frontier Siege — the human chooses Khans as it enters and gets {G}{G} at the postcombat main phase.');

  // 291a — Trostani, Selesnya's Voice: the human populates with two creature
  // tokens out and chooses the Grizzly Bears token to copy.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ["Trostani, Selesnya's Voice", { name: 'Grizzly Bears', isToken: true }, { name: 'Hill Giant', isToken: true }, 'Forest', 'Plains', 'Plains'], library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act(`activate(${JSON.stringify("Trostani, Selesnya's Voice")})`);
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='populate'`, 'the populate question');
  await shot('291-populate');
  s = await t.raw();
  const bearsToken = s.playerBattlefield.find(c => c.isToken && c.name === 'Grizzly Bears').instanceId;
  await t.cdp.evaluate(`document.getElementById(${JSON.stringify(`cost-pick-${bearsToken}`)}).click();`);
  await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;`, 5000, 'Confirm');
  await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.playerBattlefield.filter(c=>c.isToken&&c.name==='Grizzly Bears').length===2`, 'the copy');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.filter(c => c.isToken && c.name === 'Hill Giant').length, 1, 'the Giant token not copied');
  console.log("PASS 291a: Trostani — the human populates and chooses the Grizzly Bears token; a second Bears token enters.");

  // 292a — Converter Beast: the human's cast makes an Incubator with five
  // +1/+1 counters; the human pays {2} to transform it into a 5/5 Phyrexian.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Converter Beast'], battlefield: Array(6).fill('Forest'), library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Converter Beast')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&c.name==='Incubator Token')`, 'the Incubator');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Incubator Token').counters['+1/+1'], 5, 'five counters');
  await t.act(`activate(${JSON.stringify('Incubator Token')})`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&/Phyrexian/.test(c.name))`, 'the Phyrexian');
  s = await t.raw(); t.noFallback(s);
  const phyrexian = s.playerBattlefield.find(c => c.isToken && /Phyrexian/.test(c.name));
  assert.match(phyrexian.typeLine, /Artifact Creature/, 'an artifact creature');
  assert.equal(phyrexian.counters['+1/+1'], 5, 'its counters kept');
  await shot('292-incubator');
  console.log("PASS 292a: Converter Beast — the human's Incubator enters with five +1/+1 counters and transforms into a 5/5 Phyrexian.");

  // 293a — Magda, the Hoardmaster: the human's Lightning Bolt at the AI's
  // Hill Giant is a crime and makes a tapped Treasure; a second Bolt the same
  // turn makes none (once each turn).
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt', 'Lightning Bolt'], battlefield: ['Magda, the Hoardmaster', 'Mountain', 'Mountain'], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant', 'Grizzly Bears'] } });
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('Hill Giant', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&/Treasure/.test(c.name))`, 'the Treasure');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.find(c => c.isToken && /Treasure/.test(c.name)).tapped, 'a tapped Treasure');
  assert.ok(s.logHistory.some(l => /PLAYER commits a crime/.test(l)), 'the crime logged');
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('Grizzly Bears', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.filter(c=>c.name==='Lightning Bolt').length===2`, 'the second Bolt');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.filter(c => c.isToken && /Treasure/.test(c.name)).length, 1, 'only one Treasure this turn');
  await shot('293-crime');
  console.log("PASS 293a: Magda — the human's Bolt at the AI's Hill Giant is a crime and makes a tapped Treasure; the second crime that turn makes none.");
} finally { await t.close(); }
