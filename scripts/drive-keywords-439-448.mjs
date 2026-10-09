// The top-5,000 dead rows through the table (EDHREC clusters 439–448).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster439';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-439-448', fixtures: ['edhrec-timepiece-439', 'edhrec-blocks-440', 'edhrec-damaged-441', 'edhrec-revel-442', 'edhrec-expend-443', 'edhrec-landing-444', 'edhrec-reactor-445', 'edhrec-imotekh-446', 'edhrec-sensation-447', 'edhrec-broodmaster-448'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 439a — Perpetual Timepiece: the human pays {2} and exiles it, then
  // shuffles Grizzly Bears and Lightning Bolt from their graveyard into their
  // library; the Forest stays.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Perpetual Timepiece'], graveyard: ['Grizzly Bears', 'Forest', 'Lightning Bolt'], mana: { C: 2 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>/Shuffle any number/i.test(b.textContent));if(!b)throw Error('no shuffle ability');b.click();return true;}if(!window.__chuckle.state.stack.length&&!window.__chuckle.state.pendingResolutionChoice)window.__chuckle.do.activate("Perpetual Timepiece");return !!window.__chuckle.state.stack.length||!!window.__chuckle.state.pendingResolutionChoice;`, 8000, "the Timepiece's shuffle");
  await t.progress(`s.pendingResolutionChoice?.kind==='cards'&&/Perpetual Timepiece/.test(s.pendingResolutionChoice.sourceCardName||'')`, 'the pick');
  s = await t.raw();
  assert.deepEqual(s.pendingResolutionChoice.cards.map(c => c.name).sort(), ['Forest', 'Grizzly Bears', 'Lightning Bolt'], 'every graveyard card offered');
  await shot('439-perpetual-timepiece');
  await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice(q.cards.filter(c=>['Grizzly Bears','Lightning Bolt'].includes(c.name)).map(c=>c.instanceId));return true;`);
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.playerGraveyard.length===1`, 'the shuffle');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerGraveyard.map(c => c.name), s.playerExile.map(c => c.name), s.playerLibrary.filter(c => c.name !== 'Plains').map(c => c.name).sort()],
    [['Forest'], ['Perpetual Timepiece'], ['Grizzly Bears', 'Lightning Bolt']], 'the two cards shuffled in; the Timepiece exiled');
  console.log('PASS 439a: Perpetual Timepiece — exiled for {2}, it shuffles Grizzly Bears and Lightning Bolt into the library; the Forest stays.');

  // 440a — AI's Hill Giant and Grizzly Bears attack the human: their Wall of
  // Frost blocks the Giant, which won't untap during AI's next untap step,
  // and their Shield Sphere blocks the Bears and takes a -0/-1 counter.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Wall of Frost', 'Shield Sphere'], library: Array(8).fill('Plains') },
    { phase: 'declareBlockers', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: [{ name: 'Hill Giant', attacking: 'player', tapped: true }, { name: 'Grizzly Bears', attacking: 'player', tapped: true }] } });
  for (const [blocker, attacker] of [['Wall of Frost', 'Hill Giant'], ['Shield Sphere', 'Grizzly Bears']]) {
    await t.cdp.evaluate(`window.__chuckle.do.block(${JSON.stringify(blocker)},${JSON.stringify(attacker)});`); await t.sleep(150);
    assert.ok((await t.raw()).playerBattlefield.find(c => c.name === blocker)?.blocking, `${blocker} blocks ${attacker}`);
  }
  await t.cdp.evaluate('window.__chuckle.do.confirmBlocks();');
  await t.progress(`!s.stack.length&&!p&&s.aiBattlefield.some(c=>c.name==='Hill Giant'&&c.skipNextUntap)&&s.playerBattlefield.some(c=>c.name==='Shield Sphere'&&(c.counters||{})['-0/-1']===1)`, 'the block triggers');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiBattlefield.find(c => c.name === 'Grizzly Bears')?.skipNextUntap, s.playerBattlefield.find(c => c.name === 'Wall of Frost')?.counters?.['-0/-1']], [undefined, undefined], 'only the Giant locked; only the Sphere shrinks');
  await shot('440-wall-of-frost');
  console.log("PASS 440a: Wall of Frost and Shield Sphere — the Wall's blocked Hill Giant won't untap next untap step; the Sphere takes a -0/-1 counter.");

  // 441a — AI's Hill Giant attacks the human unblocked: Darien, King of
  // Kjeldor offers three Soldiers for the 3 damage, the human takes them, and
  // Dissipation Field returns the Giant to AI's hand.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Darien, King of Kjeldor', 'Dissipation Field'], library: Array(8).fill('Plains') },
    { phase: 'declareBlockers', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: [{ name: 'Hill Giant', attacking: 'player', tapped: true }] } });
  await t.cdp.evaluate('window.__chuckle.do.confirmBlocks();');
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(p?.kind==='mayGate'&&/Darien/.test(p.source||''))return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 20000, "Darien's offer");
  s = await t.raw();
  assert.equal(s.playerLife, 37, 'the Giant dealt 3');
  await shot('441-darien');
  await t.cdp.evaluate('window.__chuckle.do.chooseModes(0);');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>/Soldier/.test(c.name)).length===3&&s.aiHand.some(c=>c.name==='Hill Giant')`, 'the Soldiers and the return');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerBattlefield.filter(c => /Soldier/.test(c.name)).length, s.aiBattlefield.some(c => c.name === 'Hill Giant')], [3, false], 'three Soldiers; the Giant returned');
  console.log("PASS 441a: Darien and Dissipation Field — AI's Hill Giant deals the human 3: three Soldiers, and the Giant returns to AI's hand.");

  // 442a — Viridian Revel: the human's Shatter destroys AI's Sol Ring, and
  // the human takes the offered draw.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Shatter'], battlefield: ['Viridian Revel'], mana: { R: 2 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Sol Ring'] } });
  await t.act(`cast("Shatter")`);
  await t.aimAt('Sol Ring', 'ai');
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(p?.kind==='mayGate'&&/Viridian Revel/.test(p.source||''))return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`, 20000, "Viridian Revel's offer");
  await shot('442-viridian-revel');
  await t.cdp.evaluate('window.__chuckle.do.chooseModes(0);');
  await t.progress(`!s.stack.length&&!p&&s.playerHand.length===1`, 'the draw');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiGraveyard.map(c => c.name), s.playerHand.map(c => c.name)], [['Sol Ring'], ['Plains']], 'the Ring destroyed; a card drawn');
  console.log("PASS 442a: Viridian Revel — the human's Shatter destroys AI's Sol Ring, and the human draws a card.");

  // 443a — Wandertale Mentor: the human's Grizzly Bears spend two mana,
  // then Hill Giant the fourth, and the Mentor gets a +1/+1 counter once.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Grizzly Bears', 'Hill Giant'], battlefield: ['Wandertale Mentor'], mana: { G: 2, R: 4 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Grizzly Bears")`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')`, 'the Bears');
  assert.equal(((await t.raw()).playerBattlefield.find(c => c.name === 'Wandertale Mentor')?.counters || {})['+1/+1'] || 0, 0, 'two mana: no expend yet');
  await t.act(`cast("Hill Giant")`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant')`, 'the Giant and the expend');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Wandertale Mentor')?.counters?.['+1/+1'], 1, 'the fourth mana: one counter');
  await shot('443-wandertale-mentor');
  console.log("PASS 443a: Wandertale Mentor — the human's Grizzly Bears and Hill Giant spend six mana; the fourth puts one +1/+1 counter on the Mentor.");

  // 444a — Legion's Landing: the human attacks AI with Grizzly Bears, Hill
  // Giant and Llanowar Elves, and it transforms into Adanto, the First Fort.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ["Legion's Landing // Adanto, the First Fort", 'Grizzly Bears', 'Hill Giant', 'Llanowar Elves'], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  await t.act('attack("Grizzly Bears","Hill Giant","Llanowar Elves","ai")');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Adanto, the First Fort')`, 'the transform');
  s = await t.raw(); t.noFallback(s);
  assert.ok(/Land/.test(s.playerBattlefield.find(c => c.name === 'Adanto, the First Fort').typeLine), 'a land now');
  await shot('444-legions-landing');
  console.log("PASS 444a: Legion's Landing — the human attacks with three creatures, and it transforms into Adanto, the First Fort.");

  // 445a — Darksteel Reactor with nineteen charge counters: the human's
  // upkeep puts the twentieth on it, and the human wins the game.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Darksteel Reactor', counters: { charge: 19 } }], library: Array(8).fill('Plains') },
    { phase: 'untap', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate("window.__chuckle.do.nextStep();");
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.pendingResolutionChoice?.resumeKey==='counterChange'&&/Darksteel Reactor/.test(s.pendingResolutionChoice.sourceCardName||'')){window.__chuckle.do.resolutionChoice(0);return false;}if(s.gameOver?.over)return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`, 20000, 'the win');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.gameOver.winner, s.playerBattlefield.find(c => c.name === 'Darksteel Reactor').counters.charge], ['player', 20], 'the twentieth counter wins');
  await shot('445-darksteel-reactor');
  console.log('PASS 445a: Darksteel Reactor — the upkeep puts the twentieth charge counter on it, and the human wins the game.');

  // 446a — Imotekh the Stormlord: the human's Regrowth returns Sol Ring from
  // their graveyard to their hand, and two Necron Warriors are created.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Regrowth'], battlefield: ['Imotekh the Stormlord'], graveyard: ['Sol Ring'], mana: { G: 1, C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Regrowth")`);
  await t.progress(`p?.kind==='graveyardPick'`, "Regrowth's pick");
  await t.cdp.evaluate(`const hit=[...document.querySelectorAll('div')].filter(d=>(d.getAttribute('style')||'').includes('2px solid rgba(167, 139, 250, 0.5)')).find(d=>d.textContent.startsWith('Sol Ring'));if(!hit)throw new Error('no pickable Sol Ring');hit.click();return true;`);
  await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Sol Ring')&&s.playerBattlefield.filter(c=>/Necron Warrior/.test(c.name)).length===2`, 'the Warriors');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.filter(c => /Necron Warrior/.test(c.name)).length, 2, 'two Necron Warriors');
  await shot('446-imotekh');
  console.log("PASS 446a: Imotekh the Stormlord — the human's Regrowth returns Sol Ring from their graveyard, and two Necron Warriors are created.");

  // 447a — Crawling Sensation: the human's upkeep mills two Forests, and one
  // Insect is created for the batch.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Crawling Sensation'], library: ['Forest', 'Forest', ...Array(6).fill('Plains')] },
    { phase: 'untap', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate("window.__chuckle.do.nextStep();");
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(p?.kind==='mayGate'&&/Crawling Sensation/.test(p.source||'')){window.__chuckle.do.chooseModes(0);return false;}if(s.playerGraveyard.filter(c=>c.name==='Forest').length===2&&!s.stack.length&&s.playerBattlefield.some(c=>c.isToken&&/Insect/.test(c.typeLine||c.name)))return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`, 20000, 'the mill and the Insect');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.filter(c => c.isToken && /Insect/.test(c.typeLine || c.name)).length, 1, 'one Insect for the batch');
  await shot('447-crawling-sensation');
  console.log("PASS 447a: Crawling Sensation — the human's upkeep mills two Forests, and one Insect is created.");

  // 448a — Hydra Broodmaster: the human pays X=2 for monstrosity, it gets two
  // +1/+1 counters, and two 2/2 green Hydras are created.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Hydra Broodmaster'], mana: { G: 1, C: 4 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("activate('Hydra Broodmaster')");
  await t.cdp.until("try{window.__chuckle.do.payX(2);return true;}catch(e){return false;}", 8000, 'X = 2');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.isToken&&/Hydra/.test(c.name)).length===2`, 'the Hydras');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Hydra Broodmaster').counters['+1/+1'], s.playerBattlefield.filter(c => c.isToken && /Hydra/.test(c.name)).map(c => `${c.power}/${c.toughness}`)], [2, ['2/2', '2/2']], 'two counters, two 2/2 Hydras');
  await shot('448-hydra-broodmaster');
  console.log('PASS 448a: Hydra Broodmaster — monstrosity with X=2 gives it two counters and makes two 2/2 Hydras.');

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
