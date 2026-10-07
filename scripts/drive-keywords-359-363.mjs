// The top-5,000 dead rows through the table (EDHREC clusters 359–363).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster359';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-359-363', fixtures: ['edhrec-hexproof-359', 'edhrec-toughness-360'] });
const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 359a — Dragonfire Blade: the human equips their Grizzly Bears (green, one
  // colour) for {3}, choosing the Bears before paying.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Dragonfire Blade', 'Grizzly Bears'], mana: { C: 3 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.cdp.evaluate(`window.__chuckle.do.activate('Dragonfire Blade');`);
  await t.progress(`p?.kind==='targeting'||p?.kind==='zoneTarget'`, 'the equip target');
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`!s.stack.length&&!p&&!!s.playerBattlefield.find(c=>c.name==='Dragonfire Blade')?.attachedTo`, 'the Blade on the Bears');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Dragonfire Blade').attachedTo, s.playerBattlefield.find(c => c.name === 'Grizzly Bears').instanceId, 'on the Bears');
  assert.equal(Object.values(s.playerManaPool).reduce((n, v) => n + (Number(v) || 0), 0), 0, 'all three paid');
  await shot('359-blade');
  console.log("PASS 359a: Dragonfire Blade — the human equips their Grizzly Bears for {3}, {1} less for its one colour.");

  // 359b — Elenda, Saint of Dusk (the AI's) has hexproof from instants: the
  // human's Lightning Bolt can't target it, and hits the AI's Grizzly Bears.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: [], mana: { R: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Elenda, Saint of Dusk', 'Grizzly Bears'] } });
  await t.act("cast('Lightning Bolt')");
  await t.progress(`p?.kind==='zoneTarget'||p?.kind==='targeting'||p?.kind==='castModalChoice'||!!window.__chuckleFlags?.targeting`, 'the target');
  const offered = await t.prompt();
  if (offered?.kind === 'zoneTarget') {
    assert.ok(!offered.candidates.includes('Elenda, Saint of Dusk'), 'Elenda is not offered');
    assert.ok(offered.candidates.includes('Grizzly Bears'), 'the Bears are');
  } else {
    await t.act("target('Elenda, Saint of Dusk','ai')");
    assert.equal((await t.prompt())?.kind, 'targeting', 'Elenda refused, still choosing');
  }
  await t.aimAt('Grizzly Bears', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Grizzly Bears')`, 'the Bears');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.aiBattlefield.some(c => c.name === 'Elenda, Saint of Dusk'), 'Elenda untouched');
  await shot('359-elenda');
  console.log("PASS 359b: Elenda, Saint of Dusk — the human's Lightning Bolt can't target the AI's Elenda and kills its Grizzly Bears instead.");

  // 360a — Felothar the Steadfast: the human's Wall of Omens attacks despite
  // defender and deals its toughness, 4, to the AI.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Felothar the Steadfast', 'Wall of Omens'], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const wallLife = s.aiLife;
  await t.act("attack('Wall of Omens','ai')");
  await t.act('holdAi(false)');
  await walk(`s.aiLife===${wallLife - 4}&&!s.stack.length`, 'the Wall');
  await t.act('holdAi(true)');
  s = await t.raw(); t.noFallback(s);
  await shot('360-felothar');
  console.log("PASS 360a: Felothar the Steadfast — the human's Wall of Omens attacks despite defender and deals the AI 4, its toughness.");

  // 360b — Walking Bulwark: the human gives their fresh Wall of Omens haste,
  // the right to attack and toughness damage, then attacks the AI for 4.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Walking Bulwark', { name: 'Wall of Omens', summoningSickness: true }], mana: { C: 2 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate(`window.__chuckle.do.activate('Walking Bulwark');`);
  await t.aimAt('Wall of Omens', 'player');
  await t.progress(`!s.stack.length&&!p&&!!s.playerBattlefield.find(c=>c.name==='Wall of Omens')?.assignsByToughness`, 'the grant');
  await walk(`s.currentPhase==='declareAttackers'&&s.priorityPlayer==='player'`, 'combat');
  s = await t.raw();
  const bulwarkLife = s.aiLife;
  await t.act("attack('Wall of Omens','ai')");
  await t.act('holdAi(false)');
  await walk(`s.aiLife===${bulwarkLife - 4}&&!s.stack.length`, 'the Wall');
  await t.act('holdAi(true)');
  s = await t.raw(); t.noFallback(s);
  console.log("PASS 360b: Walking Bulwark — the human's summoning-sick Wall of Omens attacks with haste and deals the AI 4, its toughness.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
