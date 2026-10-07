// The top-5,000 dead rows through the table (EDHREC clusters 359–363).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster359';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-359-363', fixtures: ['edhrec-hexproof-359', 'edhrec-toughness-360', 'edhrec-counters-361', 'edhrec-attacks-362', 'edhrec-clones-363'] });
const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
// Click the ability picker's button for the ability whose text matches `re` (a regex source).
const pickAbility = (re, label) => t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>${re}.test(b.textContent));if(!b)throw Error('ability button missing');b.click();return true;}return false;`, 5000, label);
const plusCounters = c => typeof c?.counters === 'number' ? c.counters : Number(c?.counters?.['+1/+1'] || 0);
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

  // 361a — Fain, the Broker: the human removes the +1/+1 counter from their
  // Grizzly Bears, the only creature with one, for a Treasure.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Fain, the Broker', { name: 'Grizzly Bears', counters: { '+1/+1': 1 } }], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate(`window.__chuckle.do.activate('Fain, the Broker');`);
  await pickAbility('/Remove a counter from a creature/i', 'the Treasure ability');
  await t.progress(`p?.kind==='abilityCost'||s.playerBattlefield.some(c=>/Treasure/.test(c.name))`, 'the counter pick');
  const counterPick = await t.prompt();
  if (counterPick?.kind === 'abilityCost') {
    assert.deepEqual(counterPick.candidates, ['Grizzly Bears'], 'only the Bears carry a counter');
    await t.act("payCost('Grizzly Bears')");
  }
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>/Treasure/.test(c.name))`, 'the Treasure');
  s = await t.raw(); t.noFallback(s);
  assert.equal(plusCounters(s.playerBattlefield.find(c => c.name === 'Grizzly Bears')), 0, 'the counter is gone');
  assert.ok(s.playerBattlefield.find(c => c.name === 'Fain, the Broker').tapped, 'Fain tapped');
  await shot('361-fain');
  console.log("PASS 361a: Fain, the Broker — the human removes their Grizzly Bears' +1/+1 counter and makes a Treasure.");

  // 361b — Reckoner Bankbuster with its last charge counter: the human draws,
  // gets a Treasure and a 1/1 Pilot, and the Pilot alone crews the Bankbuster (crew 3).
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Reckoner Bankbuster', counters: { charge: 1 } }], mana: { C: 2 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const bankHand = s.playerHand.length;
  await t.cdp.evaluate(`window.__chuckle.do.activate('Reckoner Bankbuster');`);
  await pickAbility('/Draw a card/i', 'the draw ability');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>/Pilot/.test(c.name))`, 'the Pilot');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerHand.length, bankHand + 1, 'drew a card');
  assert.ok(s.playerBattlefield.some(c => /Treasure/.test(c.name)), 'a Treasure');
  const pilot = s.playerBattlefield.find(c => /Pilot/.test(c.name));
  await t.cdp.evaluate(`window.__chuckle.do.activate('Reckoner Bankbuster');`);
  await pickAbility('/Crew 3/i', 'the crew ability');
  await t.progress(`p?.kind==='abilityCost'||!!s.playerBattlefield.find(c=>c.name==='Reckoner Bankbuster')?.crewedThisTurn`, 'the crew pick');
  const crewPick = await t.prompt();
  if (crewPick?.kind === 'abilityCost') {
    assert.deepEqual(crewPick.candidates, [pilot.name], 'the Pilot is the only creature');
    await t.act(`payCost(${JSON.stringify(pilot.name)})`);
  }
  await t.progress(`!s.stack.length&&!p&&/creature/i.test(s.playerBattlefield.find(c=>c.name==='Reckoner Bankbuster')?.typeLine||'')`, 'the crewed Bankbuster');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.find(c => c.instanceId === pilot.instanceId).tapped, 'the Pilot tapped to crew');
  await shot('361-bankbuster');
  console.log("PASS 361b: Reckoner Bankbuster — its last charge counter draws, makes a Treasure and a Pilot, and the 1/1 Pilot alone crews it (crew 3).");

  // 362a — Within Range: the human attacks the AI with Grizzly Bears and
  // Hill Giant; the AI loses 2 as they attack, then 5 in combat.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Within Range', 'Grizzly Bears', 'Hill Giant'], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const rangeLife = s.aiLife;
  await t.act("attack('Grizzly Bears','Hill Giant','ai')");
  await t.progress(`!s.stack.length&&!p&&s.aiLife===${rangeLife - 2}`, 'the drain');
  await t.act('holdAi(false)');
  await walk(`s.aiLife===${rangeLife - 7}&&!s.stack.length`, 'the combat damage');
  await t.act('holdAi(true)');
  s = await t.raw(); t.noFallback(s);
  await shot('362-range');
  console.log("PASS 362a: Within Range — the AI loses 2 as the human's two creatures attack it, then 5 in combat.");

  // 362b — Paladin Class at level 3: the human attacks with Grizzly Bears and
  // Hill Giant and aims the trigger at the Giant: +1/+1 for the Bears and
  // double strike, over level 2's +1/+1 — 5 twice and the Bears' 3.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Paladin Class', classLevel: 3 }, 'Grizzly Bears', 'Hill Giant'], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const paladinLife = s.aiLife;
  await t.act("attack('Grizzly Bears','Hill Giant','ai')");
  await t.aimAt('Hill Giant', 'player');
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Hill Giant')?.tempGrants||[]).includes('double strike')`, 'the double strike');
  await t.act('holdAi(false)');
  await walk(`s.aiLife===${paladinLife - 13}&&!s.stack.length`, 'the combat damage');
  await t.act('holdAi(true)');
  s = await t.raw(); t.noFallback(s);
  await shot('362-paladin');
  console.log("PASS 362b: Paladin Class — the human's Hill Giant gets +1/+1 for the other attacker and double strike, and the AI takes 13.");

  // 363a — Echoing Deeps: the human plays it with a Forest and a Grizzly
  // Bears in the AI's graveyard; only the Forest is offered, and the Deeps
  // enters tapped as a Forest that's a Cave too.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Echoing Deeps'], battlefield: [], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [], graveyard: ['Forest', 'Grizzly Bears'] } });
  await t.act("playLand('Echoing Deeps')");
  await t.progress(`p?.kind==='cardPick'`, 'the copy pick');
  const deepsPick = await t.prompt();
  assert.deepEqual(deepsPick.candidates, ['Forest'], 'only the land card is offered');
  await t.act("pickCards('Forest')");
  await t.progress(`!p&&s.playerBattlefield.some(c=>/Cave/.test(c.typeLine||''))`, 'the copied land');
  s = await t.raw(); t.noFallback(s);
  const deeps = s.playerBattlefield.find(c => /Cave/.test(c.typeLine || ''));
  assert.equal(deeps.name, 'Forest', 'a copy of the Forest');
  assert.ok(deeps.tapped, 'enters tapped');
  assert.ok(s.aiGraveyard.some(c => c.name === 'Forest'), 'the Forest stays in the graveyard');
  await shot('363-deeps');
  console.log("PASS 363a: Echoing Deeps — the human copies the Forest in the AI's graveyard (not its Grizzly Bears) and the Deeps enters tapped as a Forest Cave.");

  // 363b — Sakashima's Student: the human casts it copying the AI's Serra
  // Angel, and it's a Ninja too.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Sakashima's Student"], battlefield: [], mana: { U: 2, C: 2 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Serra Angel', 'Grizzly Bears'] } });
  await t.act(`cast("Sakashima's Student")`);
  await t.progress(`p?.kind==='cardPick'`, 'the copy pick');
  await t.act("pickCards('Serra Angel')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>/Ninja/.test(c.typeLine||''))`, 'the copy');
  s = await t.raw(); t.noFallback(s);
  const student = s.playerBattlefield.find(c => /Ninja/.test(c.typeLine || ''));
  assert.equal(student.name, 'Serra Angel', 'a copy of the Angel');
  assert.match(student.typeLine, /Angel Ninja$/, 'a Ninja too');
  await shot('363-student');
  console.log("PASS 363b: Sakashima's Student — the human's Student enters as a copy of the AI's Serra Angel that's a Ninja too.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
