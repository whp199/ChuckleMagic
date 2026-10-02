// Keyword mechanics through the table (EDHREC clusters 249–253): explore;
// bloodthirst, bolster and support; the Aura locks; renown; and scavenge and
// unleash.
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster249';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-249-253', fixtures: ['edhrec-explore-249', 'edhrec-bloodthirst-250', 'edhrec-host-locks-251', 'edhrec-combat-keywords-252', 'edhrec-exert-unleash-scavenge-253'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 249 — Cenote Scout cast from the hand explores as it enters: the Grizzly
  // Bears on top is revealed, the Scout gets a +1/+1 counter, and the player
  // puts the Bears into the graveyard from the Explore choice.
  await t.load({ hand: ['Cenote Scout'], battlefield: ['Forest'], library: ['Grizzly Bears', ...Array(8).fill('Forest')] }, { phase: 'main1' });
  await t.act("cast('Cenote Scout')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='lookOrder'`, 'the explore choice');
  assert.match(String((await t.raw()).pendingResolutionChoice.prompt), /^Explore: choose "Grizzly Bears"/);
  await shot('249-explore-choice');
  await t.cdp.evaluate(`const req=window.__chuckle.state.pendingResolutionChoice;document.getElementById('cost-pick-'+req.cards[0].instanceId).click();`);
  await t.cdp.until("const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;", 5000, 'the choice ready');
  await t.cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice`, 'the explore resolves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Cenote Scout')?.counters?.['+1/+1'], 1, 'the Scout explored a nonland card');
  assert.ok(s.playerGraveyard.some(c => c.name === 'Grizzly Bears'), 'the Bears went to the graveyard');
  assert.equal(s.playerLibrary[0]?.name, 'Forest', 'the next card is on top');
  console.log('PASS 249: Cenote Scout explores as it enters; the revealed Grizzly Bears goes to the graveyard from the Explore choice and the Scout gets a counter.');

  // 250 — bloodthirst: Shock the second seat, then Stormblood Berserker enters
  // with two +1/+1 counters.
  await t.load({ hand: ['Shock', 'Stormblood Berserker'], battlefield: ['Mountain', 'Mountain', 'Mountain'], library: Array(8).fill('Mountain') }, { phase: 'main1' });
  await t.act("cast('Shock')");
  await t.aimAt('AI2', 'ai2', 2);
  await t.progress(`!s.stack.length&&!p&&s.ai2Life===38`, 'the Shock resolves');
  await t.act("cast('Stormblood Berserker')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Stormblood Berserker')`, 'the Berserker resolves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Stormblood Berserker')?.counters?.['+1/+1'], 2, 'bloodthirst 2 after the Shock');
  console.log('PASS 250a: after Shock hits the second seat, Stormblood Berserker enters with its two bloodthirst counters.');

  // 250 — bolster: Dromoka's Gift with Elite Vanguard and Memnite tied at
  // toughness 1; the player picks Memnite in the Bolster choice.
  await t.load({ hand: ['Dromoka\'s Gift'], battlefield: [...Array(5).fill('Forest'), 'Elite Vanguard', 'Memnite', 'Wall of Omens'], library: Array(8).fill('Forest') }, { phase: 'main1' });
  await t.act("cast('Dromoka\\'s Gift')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='bolster'`, 'the bolster choice');
  s = await t.raw();
  assert.deepEqual(s.pendingResolutionChoice.cards.map(c => c.name).sort(), ['Elite Vanguard', 'Memnite']);
  await shot('250-bolster-choice');
  await t.cdp.evaluate(`const st=window.__chuckle.state.pendingResolutionChoice;document.getElementById('cost-pick-'+st.cards.find(c=>c.name==='Memnite').instanceId).click();`);
  await t.cdp.until("const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;", 5000, 'the bolster choice ready');
  await t.cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice`, 'the bolster resolves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Memnite')?.counters?.['+1/+1'], 4, 'Memnite was bolstered');
  assert.ok(!s.playerBattlefield.find(c => c.name === 'Elite Vanguard')?.counters?.['+1/+1'], 'the Vanguard was not');
  console.log('PASS 250b: Dromoka\'s Gift asks which of the two least-toughness creatures to bolster; Memnite gets the four counters.');

  // 250 — support: Aerie Auxiliary's entry puts a counter on each of up to
  // two other target creatures — Grizzly Bears and Serra Angel.
  await t.load({ hand: ['Aerie Auxiliary'], battlefield: [...Array(4).fill('Plains'), 'Grizzly Bears', 'Serra Angel'], library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Aerie Auxiliary')");
  await t.progress(`p?.kind==='zoneTarget'`, 'the support targets');
  const offered = (await t.prompt()).candidates.map(c => c.name);
  assert.ok(!offered.includes('Aerie Auxiliary'), 'support names other creatures');
  await shot('250-support-targets');
  await t.act("zoneTargets('Grizzly Bears','Serra Angel')");
  await t.progress(`!s.stack.length&&!p&&!s.pendingZoneTarget`, 'the support resolves');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(['Grizzly Bears', 'Serra Angel'].map(n => s.playerBattlefield.find(c => c.name === n)?.counters?.['+1/+1']), [1, 1]);
  console.log('PASS 250c: Aerie Auxiliary supports Grizzly Bears and Serra Angel, not itself.');

  // 251 — Pacifism on the AI's Serra Angel: the Angel can't block, so the
  // player's attacking Grizzly Bears connect.
  await t.load({ hand: ['Pacifism'], battlefield: ['Plains', 'Plains', 'Grizzly Bears'], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Serra Angel'] } });
  await t.act("cast('Pacifism')");
  await t.aimAt('Serra Angel', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Pacifism')`, 'Pacifism resolves');
  s = await t.raw(); t.noFallback(s);
  const pacified = s.aiBattlefield.find(c => c.name === 'Serra Angel');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Pacifism').attachedTo, pacified.instanceId, 'Pacifism is on the Angel');
  await shot('251-pacifism');
  const aiLife = s.aiLife;
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.currentPhase==='declareAttackers')return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'declare attackers');
  await t.act("attack('Grizzly Bears','ai')");
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.aiLife<${aiLife}&&!s.stack.length)return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'the unblocked Bears');
  s = await t.raw(); t.noFallback(s);
  assert.equal(aiLife - s.aiLife, 2, 'the Bears were not blocked');
  assert.ok(s.playerBattlefield.some(c => c.name === 'Grizzly Bears'), 'the Bears survived');
  console.log('PASS 251: Pacifism on the AI\'s Serra Angel keeps it from blocking; the attacking Grizzly Bears deal 2.');

  // 252 — renown: Goblin Glory Chaser attacks the AI, connects, gets its
  // +1/+1 counter and becomes renowned (and so has menace).
  await t.load({ battlefield: ['Mountain', 'Goblin Glory Chaser'], library: Array(8).fill('Mountain') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const chaserLife = s.aiLife;
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.currentPhase==='declareAttackers')return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'declare attackers');
  await t.act("attack('Goblin Glory Chaser','ai')");
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.playerBattlefield.some(c=>c.name==='Goblin Glory Chaser'&&c.renowned)&&!s.stack.length)return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'renown');
  s = await t.raw(); t.noFallback(s);
  const chaser = s.playerBattlefield.find(c => c.name === 'Goblin Glory Chaser');
  assert.equal(chaserLife - s.aiLife, 1, 'the Chaser connected');
  assert.equal(chaser.counters?.['+1/+1'], 1, 'its renown counter');
  assert.ok(s.logHistory.some(l => /Goblin Glory Chaser" becomes renowned/.test(l)), 'the log says so');
  console.log('PASS 252: Goblin Glory Chaser connects with the AI and becomes renowned with its +1/+1 counter.');

  // 253a — scavenge: Dreg Mangler exiled from the graveyard puts its power
  // (three +1/+1 counters) on Grizzly Bears.
  await t.load({ graveyard: ['Dreg Mangler'], battlefield: ['Swamp', 'Forest', 'Forest', 'Swamp', 'Forest', 'Grizzly Bears'], library: Array(8).fill('Forest') }, { phase: 'main1' });
  await t.act("activate('Dreg Mangler','graveyard')");
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`!s.stack.length&&!p&&s.playerExile.some(c=>c.name==='Dreg Mangler')`, 'the scavenge resolves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Grizzly Bears')?.counters?.['+1/+1'], 3, 'three counters from a 3/3');
  assert.ok(!s.playerGraveyard.some(c => c.name === 'Dreg Mangler'), 'exiled to pay');
  console.log('PASS 253a: Dreg Mangler is scavenged from the graveyard; Grizzly Bears gets three +1/+1 counters.');

  // 253b — unleash: Rakdos Cackler asks "unleash?" as it enters; declined,
  // it has no counter.
  await t.load({ hand: ['Rakdos Cackler'], battlefield: ['Swamp'], library: Array(8).fill('Swamp') }, { phase: 'main1' });
  await t.act("cast('Rakdos Cackler')");
  await t.progress(`s.pendingAsEntersChoice?.heading==='unleash?'`, 'the unleash choice');
  await shot('253-unleash-choice');
  await t.cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.includes("Don't unleash")).click();`);
  await t.cdp.until("return [...document.querySelectorAll('button')].some(b=>/^Resolve/.test(b.textContent)&&!b.disabled);", 5000, 'the unleash answer');
  await t.cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/^Resolve/.test(b.textContent)&&!b.disabled).click();");
  await t.progress(`!s.stack.length&&!p&&!s.pendingAsEntersChoice&&s.playerBattlefield.some(c=>c.name==='Rakdos Cackler')`, 'the Cackler enters');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.playerBattlefield.find(c => c.name === 'Rakdos Cackler')?.counters?.['+1/+1'], 'not unleashed');
  assert.ok(s.logHistory.some(l => /\[Unleash\] "Rakdos Cackler": not unleashed/.test(l)), 'the log says so');
  console.log('PASS 253b: Rakdos Cackler asks whether to unleash; declined, it enters without a counter.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
