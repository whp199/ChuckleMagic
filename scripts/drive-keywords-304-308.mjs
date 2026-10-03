// The top-5,000 dead rows through the table (EDHREC clusters 304–308).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster304';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-304-308', fixtures: ['edhrec-top-casting-304', 'edhrec-equipment-305', 'edhrec-upkeep-306', 'edhrec-divided-307', 'edhrec-counted-mana-308'] });
// Passes priority (and steps on) for the human until `condition` holds.
const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 304a — Conspicuous Snoop: the human casts the Goblin Guide on top of
  // their library.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Conspicuous Snoop'], mana: { R: 1 }, library: ['Goblin Guide', ...Array(7).fill('Plains')] }, { phase: 'main1' });
  await t.act("cast('Goblin Guide')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Goblin Guide')`, 'the Goblin');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerLibrary[0].name, 'Plains', 'cast from the top');
  await shot('304-snoop');
  console.log('PASS 304a: Conspicuous Snoop — the human casts the Goblin Guide from the top of their library.');

  // 304b — Thundermane Dragon: the human casts the Shivan Dragon on top of
  // their library; it has haste.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Thundermane Dragon'], mana: { R: 2, C: 4 }, library: ['Shivan Dragon', ...Array(7).fill('Plains')] }, { phase: 'main1' });
  await t.act("cast('Shivan Dragon')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Shivan Dragon')`, 'the Dragon');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.find(c => c.name === 'Shivan Dragon').haste, 'with haste');
  console.log("PASS 304b: Thundermane Dragon — the human's Shivan Dragon cast from the top has haste.");

  // 304c — Fortune Teller's Talent at level 2: after the human casts Lightning
  // Bolt, they play the Forest on top of their library.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: [{ name: "Fortune Teller's Talent", classLevel: 2 }], mana: { R: 1 }, library: ['Forest', ...Array(7).fill('Plains')] }, { phase: 'main1' });
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('AI', 'ai', 1);
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Lightning Bolt')`, 'the Bolt');
  await t.act("playLand('Forest')");
  await t.progress(`s.playerBattlefield.some(c=>c.name==='Forest')`, 'the Forest');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerLibrary[0].name, 'Plains', 'played from the top');
  console.log("PASS 304c: Fortune Teller's Talent — once the human cast Lightning Bolt, they play the Forest from the top of their library.");

  // 305a — Chainsaw with two rev counters: the human's Grizzly Bears attack
  // the AI as a 4/2.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Grizzly Bears', { name: 'Chainsaw', attachedToName: 'Grizzly Bears', counters: { rev: 2 } }], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const sawLife = s.aiLife;
  await t.act("attack('Grizzly Bears','ai')");
  await t.act('holdAi(false)');
  await walk(`s.currentPhase==='main2'&&!s.stack.length`, 'combat over', 45000);
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiLife, sawLife - 4, 'four damage: +2/+0 for two rev counters');
  console.log('PASS 305a: Chainsaw — two rev counters make the Grizzly Bears a 4/2; the AI takes 4.');

  // 305b — Excalibur II with two charge counters: the Bears attack as a 4/4.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Grizzly Bears', { name: 'Excalibur II', attachedToName: 'Grizzly Bears', counters: { charge: 2 } }], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const swordLife = s.aiLife;
  await t.act("attack('Grizzly Bears','ai')");
  await t.act('holdAi(false)');
  await walk(`s.currentPhase==='main2'&&!s.stack.length`, 'combat over', 45000);
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiLife, swordLife - 4, 'four damage: +2/+2 for two charge counters');
  await shot('305-excalibur');
  console.log('PASS 305b: Excalibur II — two charge counters make the Grizzly Bears a 4/4; the AI takes 4.');
  await t.act('holdAi(true)');

  // 306a — Akroan Horse: at the human's upkeep, each opponent creates a 1/1
  // Soldier.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Akroan Horse'], library: Array(8).fill('Plains') }, { phase: 'untap' });
  await walk(`['ai','ai2','ai3'].every(seat=>s[seat+'Battlefield'].some(c=>c.isToken&&/Soldier/.test(c.name)))`, 'the Soldiers', 30000);
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.playerBattlefield.some(c => c.isToken), 'none for the human');
  console.log("PASS 306a: Akroan Horse — at the human's upkeep each opponent creates a 1/1 Soldier.");

  // 306b — Chitterspitter: at the human's upkeep, the human sacrifices the
  // Squirrel token for an acorn counter.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Chitterspitter', { name: 'Grizzly Bears', isToken: true }], library: Array(8).fill('Plains') }, { phase: 'untap' });
  s = await t.raw();
  const tokenId = s.playerBattlefield.find(c => c.isToken).instanceId;
  await walk(`s.pendingResolutionChoice?.resumeKey==='sacrificeGate'`, 'the sacrifice question', 30000);
  await shot('306-chitterspitter');
  await t.cdp.evaluate(`document.getElementById(${JSON.stringify(`cost-pick-${tokenId}`)}).click();`);
  await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;`, 5000, 'Confirm');
  await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Chitterspitter')?.counters?.acorn||0)===1`, 'the acorn counter');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.playerBattlefield.some(c => c.instanceId === tokenId), 'the token sacrificed');
  console.log('PASS 306b: Chitterspitter — at the human\'s upkeep they sacrifice a token for an acorn counter.');

  // 307a — Inferno Titan: the human casts it, aims its entry at AI and AI2,
  // and divides the 3 damage 2 and 1.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Inferno Titan'], battlefield: [], mana: { R: 2, C: 4 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  s = await t.raw();
  const [lifeA, lifeB] = [s.aiLife, s.ai2Life];
  await t.act("cast('Inferno Titan')");
  await t.progress(`p?.kind==='zoneTarget'`, 'the Titan targets');
  await t.act("zoneTargets('AI','AI2')");
  await t.cdp.until(`return !!document.getElementById('btn-divide-damage');`, 5000, 'the division');
  for (const [i, n] of [[0, 2], [1, 1]]) await t.cdp.evaluate(`const el=document.querySelectorAll('input[data-divide-target]')[${i}];Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,${n});el.dispatchEvent(new Event('input',{bubbles:true}));`);
  await shot('307-titan-division');
  await t.cdp.evaluate(`document.getElementById('btn-divide-damage').click();`);
  await t.progress(`!s.stack.length&&!p&&s.ai2Life<${lifeB}`, 'the damage');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([lifeA - s.aiLife, lifeB - s.ai2Life], [2, 1], 'two and one');
  console.log("PASS 307a: Inferno Titan — the human divides its entry's 3 damage, 2 to the AI and 1 to AI2.");

  // 307b — Dragonlord Atarka: only the opponents' creatures are offered; all
  // 5 go to the AI's Serra Angel.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Dragonlord Atarka'], battlefield: ['Hill Giant'], mana: { R: 1, G: 1, C: 5 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Serra Angel'] } });
  await t.act("cast('Dragonlord Atarka')");
  await t.progress(`p?.kind==='zoneTarget'`, 'the Atarka targets');
  const offered = (await t.prompt()).candidates;
  assert.ok(offered.includes('Serra Angel') && !offered.includes('Hill Giant') && !offered.some(n => /^AI|PLAYER/.test(n)), 'only the opponents\' creatures');
  await t.act("zoneTargets('Serra Angel')");
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Serra Angel')`, 'the Angel dies');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!(s.playerBattlefield.find(c => c.name === 'Hill Giant').damageMarked > 0), 'the Giant untouched');
  console.log("PASS 307b: Dragonlord Atarka — only the opponents' creatures are offered; all 5 kill the AI's Serra Angel.");

  // 308a — Vivi Ornitier: at power 3 the human activates its {0} ability for
  // {U}{U}{R}.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Vivi Ornitier', counters: { '+1/+1': 3 } }], library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("activate('Vivi Ornitier')");
  await t.cdp.until(`return window.__chuckle.do.prompt()?.kind==='manaColor';`, 5000, 'the mana choice');
  await shot('308-vivi');
  await t.act("chooseColor('UUR')");
  await t.cdp.until(`const m=window.__chuckle.state.playerManaPool;return m.U===2&&m.R===1;`, 5000, 'the mana');
  s = await t.raw(); t.noFallback(s);
  console.log('PASS 308a: Vivi Ornitier — at power 3 the human adds {U}{U}{R} with its {0} ability.');

  // 308b — Karn, Legacy Reforged: at the human's upkeep Karn adds {C} for
  // each artifact; the mana lasts into the main phase and casts Mind Stone.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Mind Stone'], battlefield: ['Karn, Legacy Reforged', 'Ornithopter', 'Ornithopter'], library: Array(8).fill('Plains') }, { phase: 'untap' });
  await walk(`s.currentPhase==='main1'&&s.activePlayer==='player'&&!s.stack.length`, 'the main phase', 30000);
  s = await t.raw();
  assert.equal(s.playerManaPool.C, 3, 'three artifacts, three {C}, kept into the main phase');
  await t.act("cast('Mind Stone')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Mind Stone')`, 'the Mind Stone');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerManaPool.C, 1, 'the Stone paid from the kept mana');
  console.log("PASS 308b: Karn, Legacy Reforged — its upkeep mana lasts into the main phase and casts Mind Stone.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
