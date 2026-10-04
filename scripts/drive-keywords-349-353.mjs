// The top-5,000 dead rows through the table (EDHREC clusters 349–353).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster349';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-349-353', fixtures: ['edhrec-digs-349', 'edhrec-deaths-350', 'edhrec-each-player-351', 'edhrec-casts-352', 'edhrec-command-353'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 349a — Karumonix, the Rat King: as it enters, the human looks at their
  // top five and takes both Rat Colonies.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Karumonix, the Rat King'], battlefield: [], mana: { B: 2, C: 2 },
    library: ['Rat Colony', 'Hill Giant', 'Rat Colony', 'Island', 'Grizzly Bears', 'Plains', 'Plains', 'Plains'] }, { phase: 'main1' });
  await t.act("cast('Karumonix, the Rat King')");
  await t.progress(`p?.kind==='resolutionChoice'&&/Karumonix/.test(p.sourceCardName||'')`, 'the Rats');
  const rats = await t.cdp.evaluate(`return window.__chuckle.state.pendingResolutionChoice.selectableIds;`);
  assert.equal(rats.length, 2, 'both Rats are offered');
  await shot('349-karumonix');
  await t.cdp.evaluate(`window.__chuckle.do.resolutionChoice(${JSON.stringify(rats)});`);
  await t.progress(`!s.stack.length&&!p&&s.playerHand.filter(c=>c.name==='Rat Colony').length===2`, 'the Rats in hand');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerLibrary.slice(-3).map(c => c.name).sort(), ['Grizzly Bears', 'Hill Giant', 'Island'], 'the rest on the bottom');
  console.log('PASS 349a: Karumonix, the Rat King — the human takes both Rat Colonies from their top five.');

  // 349b — Winota, Joiner of Forces: the human's Llanowar Elves attacks the AI;
  // Elite Vanguard comes off the top tapped, attacking and indestructible.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Winota, Joiner of Forces', 'Llanowar Elves'],
    library: ['Grizzly Bears', 'Elite Vanguard', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains'] },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("attack('Llanowar Elves','ai')");
  await t.progress(`p?.kind==='resolutionChoice'&&/Winota/.test(p.sourceCardName||'')`, 'the Human');
  await t.cdp.evaluate(`const p=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([p.cards.find(c=>c.name==='Elite Vanguard').instanceId]);`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Elite Vanguard')`, 'the Vanguard');
  s = await t.raw(); t.noFallback(s);
  const vanguard = s.playerBattlefield.find(c => c.name === 'Elite Vanguard');
  assert.ok(vanguard.tapped && vanguard.attacking && vanguard.attackingPlayer === 'ai', 'tapped and attacking the AI');
  assert.ok(vanguard.indestructible, 'indestructible this turn');
  await shot('349-winota');
  console.log('PASS 349b: Winota, Joiner of Forces — the human puts Elite Vanguard onto the battlefield attacking the AI, indestructible.');

  // 350a — Death's Presence: the human bolts their own Grizzly Bears, and
  // puts two +1/+1 counters (its power) on their Hill Giant.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: ["Death's Presence", 'Grizzly Bears', 'Hill Giant'], mana: { R: 1 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`!!window.__chuckleFlags?.targeting||p?.kind==='targeting'||p?.kind==='zoneTarget'`, 'the counters');
  await t.aimAt('Hill Giant', 'player');
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Hill Giant')?.counters?.['+1/+1']||0)===2`, 'the counters');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Grizzly Bears'), 'the Bears died');
  await shot('350-presence');
  console.log("PASS 350a: Death's Presence — the human's Grizzly Bears dies and their Hill Giant gets two +1/+1 counters.");

  // 350b — Ilharg, the Raze-Boar: as it attacks the AI, the human puts Hill
  // Giant from their hand onto the battlefield tapped and attacking.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Hill Giant'], battlefield: ['Ilharg, the Raze-Boar'], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("attack('Ilharg, the Raze-Boar','ai')");
  await t.progress(`p?.kind==='cardPick'||!!s.pendingCardPick`, 'the put');
  await t.cdp.evaluate(`window.__chuckle.do.pickCards('Hill Giant')`);
  await t.progress(`!s.stack.length&&s.playerBattlefield.some(c=>c.name==='Hill Giant')`, 'the Giant');
  s = await t.raw(); t.noFallback(s);
  const giant = s.playerBattlefield.find(c => c.name === 'Hill Giant');
  assert.ok(giant.tapped && giant.attacking && giant.attackingPlayer === 'ai', 'tapped and attacking the AI');
  assert.ok((s.delayedDepartures || []).some(r => r.cardId === giant.instanceId && r.action === 'hand'), 'back to hand at the end step');
  await shot('350-ilharg');
  console.log('PASS 350b: Ilharg, the Raze-Boar — the human puts Hill Giant onto the battlefield tapped and attacking the AI, to return at the end step.');

  // 351a — Seizan, Perverter of Truth (the AI's): at the human's upkeep they
  // lose 2 life and draw two cards.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [], library: Array(8).fill('Plains') },
    { phase: 'untap', ai: { ...t.base.ai, battlefield: ['Seizan, Perverter of Truth'] } });
  await t.cdp.evaluate("window.__chuckle.do.nextStep();");
  await t.progress(`!s.stack.length&&s.playerLife===38&&s.logHistory.some(l=>/PLAYER draws 2 cards/.test(l))`, 'the upkeep');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerHand.length >= 2, 'two cards drawn');
  await shot('351-seizan');
  console.log("PASS 351a: Seizan, Perverter of Truth — at the human's upkeep they lose 2 life and draw two cards.");

  // 351b — Braids, Cabal Minion (the AI's): at the human's upkeep they
  // sacrifice their Sol Ring and keep their Forest.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Sol Ring', 'Forest'], library: Array(8).fill('Plains') },
    { phase: 'untap', ai: { ...t.base.ai, battlefield: ['Braids, Cabal Minion'] } });
  await t.cdp.evaluate("window.__chuckle.do.nextStep();");
  await t.progress(`p?.kind==='keepSacrifice'||p?.kind==='resolutionChoice'||!!s.pendingKeepSacrifice||!!document.querySelector('[role="dialog"]')`, 'the choice');
  await shot('351-braids');
  const kind = (await t.prompt())?.kind;
  if (kind === 'resolutionChoice') await t.cdp.evaluate(`const p=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([p.cards.find(c=>c.name==='Sol Ring').instanceId]);`);
  // The edict's prompt picks what is sacrificed: the Sol Ring.
  else await t.act("keepCreatures('Sol Ring')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.length===1`, 'the sacrifice');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield[0].name, 'Forest', 'the Forest stays');
  console.log("PASS 351b: Braids, Cabal Minion — at the human's upkeep they sacrifice Sol Ring and keep their Forest.");

  // 352a — Ichormoon Gauntlet: the human casts Sol Ring, aims the trigger at
  // their Hill Giant and picks its shield counter for the extra one.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Sol Ring'], battlefield: ['Ichormoon Gauntlet', { name: 'Hill Giant', counters: { '+1/+1': 1, shield: 1 } }], mana: { C: 1 },
    library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Sol Ring')");
  await t.progress(`!!window.__chuckleFlags?.targeting||p?.kind==='targeting'||p?.kind==='zoneTarget'||p?.kind==='resolutionChoice'`, 'the target');
  if ((await t.prompt())?.kind !== 'resolutionChoice') await t.aimAt('Hill Giant', 'player');
  await t.progress(`p?.kind==='resolutionChoice'&&/Ichormoon/.test(p.sourceCardName||'')`, 'the kind');
  await shot('352-gauntlet');
  await t.cdp.evaluate(`const p=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice(p.labels.findIndex(l=>/^shield/.test(l)));`);
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Hill Giant')?.counters?.shield||0)===2`, 'the shield');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Hill Giant').counters['+1/+1'], 1, 'the +1/+1 counter is unchanged');
  console.log('PASS 352a: Ichormoon Gauntlet — the human casts Sol Ring and puts a second shield counter on their Hill Giant.');

  // 352b — Cori-Steel Cutter: the human's second spell this turn makes a Monk,
  // and they attach the Equipment to it.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Sol Ring', 'Sol Ring'], battlefield: ['Cori-Steel Cutter'], mana: { C: 2 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Sol Ring')");
  await t.progress(`!s.stack.length&&s.playerBattlefield.filter(c=>c.name==='Sol Ring').length===1`, 'the first Sol Ring');
  await t.act("cast('Sol Ring')");
  await t.progress(`p?.kind==='resolutionChoice'&&/Cori-Steel/.test(p.sourceCardName||'')`, 'the attach');
  await shot('352-cutter');
  await t.cdp.evaluate('window.__chuckle.do.resolutionChoice(0);');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.name==='Sol Ring').length===2`, 'the second Sol Ring');
  s = await t.raw(); t.noFallback(s);
  const monk = s.playerBattlefield.find(c => c.isToken && /Monk/.test(c.name));
  assert.ok(monk, 'a Monk was made');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Cori-Steel Cutter').attachedTo, monk.instanceId, 'the Cutter is on the Monk');
  console.log('PASS 352b: Cori-Steel Cutter — the human casts their second spell, makes a Monk and attaches the Cutter to it.');

  // 353a — Edgar Markov, the human's commander, still in the command zone:
  // their Vampire Nighthawk makes a 1/1 Vampire (eminence).
  await t.act('holdAi(true)');
  await t.load({ commander: 'Edgar Markov', hand: ['Vampire Nighthawk'], battlefield: [], mana: { B: 3 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Vampire Nighthawk')");
  await t.progress(`!s.stack.length&&s.playerBattlefield.some(c=>c.name==='Vampire Nighthawk')&&s.playerBattlefield.some(c=>c.isToken&&/Vampire/.test(c.name))`, 'the Vampire');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerCommandZone.inZone, true, 'Edgar stays in the command zone');
  await shot('353-edgar');
  console.log("PASS 353a: Edgar Markov — from the human's command zone, their Vampire Nighthawk makes a 1/1 Vampire.");

  // 353b — Hellkite Courser: the human puts Edgar Markov onto the battlefield
  // from the command zone, hasty, due back there at the end step.
  await t.act('holdAi(true)');
  await t.load({ commander: 'Edgar Markov', hand: ['Hellkite Courser'], battlefield: [], mana: { R: 2, C: 4 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Hellkite Courser')");
  await t.progress(`p?.kind==='resolutionChoice'&&/Hellkite Courser/.test(p.sourceCardName||'')`, 'the commander');
  await shot('353-courser');
  await t.cdp.evaluate('window.__chuckle.do.resolutionChoice(0);');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Edgar Markov')`, 'Edgar');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerCommandZone.inZone, false, 'Edgar left the command zone');
  assert.ok(s.playerBattlefield.find(c => c.name === 'Edgar Markov').putHaste, 'Edgar has haste');
  assert.ok((s.delayedDepartures || []).some(r => r.action === 'commandZone'), 'back to the command zone at the end step');
  console.log('PASS 353b: Hellkite Courser — the human puts Edgar Markov onto the battlefield from the command zone with haste, due back at the end step.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
