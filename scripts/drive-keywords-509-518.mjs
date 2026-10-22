// The top-5,000 dead rows through the table (EDHREC clusters 509–518).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster509';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-509-518', fixtures: ['edhrec-bushwhack-509', 'edhrec-scapeshift-510', 'edhrec-soulsfire-511', 'edhrec-tunnel-512', 'edhrec-sting-513', 'edhrec-naya-514', 'edhrec-mages-515', 'edhrec-dismissal-516', 'edhrec-tinder-517', 'edhrec-killian-518'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 509a — Bushwhack: the human chooses the fight mode, aims it at their Craw
  // Wurm, then at AI's Hill Giant; the Giant dies, the Wurm keeps 3 damage.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Bushwhack'], battlefield: ['Craw Wurm', 'Llanowar Elves'], mana: { G: 1 }, library: Array(8).fill('Forest') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await t.act("cast('Bushwhack')");
  await t.progress(`p?.kind==='castModalChoice'`, 'the mode choice');
  await shot('509-bushwhack');
  await t.act('chooseModes(1)');
  await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, 'the first target');
  // The first slot is the human's own creature: AI's Giant is refused there.
  await t.act("target('Hill Giant','ai')");
  assert.ok(!(await t.raw()).stack.length, 'no cast on a wrong-side first target');
  await t.act("target('Craw Wurm','player')");
  await t.act("target('Hill Giant','ai')");
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Bushwhack')`, 'the fight');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiGraveyard.map(c => c.name), s.playerBattlefield.find(c => c.name === 'Craw Wurm')?.damageMarked], [['Hill Giant'], 3], 'the Giant dies; the Wurm keeps 3');
  assert.ok(s.logHistory.some(l => /"Craw Wurm" fights "Hill Giant"/.test(l)), 'the fight is logged');
  console.log("PASS 509a: Bushwhack — the human chooses the fight, aims it at their Craw Wurm and AI's Hill Giant; the Giant dies and the Wurm keeps 3 damage.");

  // 510a — Scapeshift: the human sacrifices Island and Command Tower, then
  // searches for two land cards and puts Plains and Mountain onto the
  // battlefield tapped.
  {
    const searchPick = async name => {
      await t.cdp.evaluate(`document.querySelector('[data-search-card="${name}"]').click();`);
      await t.sleep(200);
    };
    await t.act('holdAi(true)');
    await t.load({ hand: ['Scapeshift'], battlefield: ['Forest', 'Island', 'Command Tower'], mana: { G: 4 }, library: ['Plains', 'Mountain', 'Grizzly Bears', 'Grizzly Bears'] },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
    await t.act("cast('Scapeshift')");
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='landSacrificeSearch'`, 'the sacrifice choice');
    s = await t.raw();
    assert.deepEqual([s.pendingResolutionChoice.cards.map(c => c.name).sort(), s.pendingResolutionChoice.min, s.pendingResolutionChoice.max],
      [['Command Tower', 'Forest', 'Island'], 0, 3], 'any number of the three lands');
    await shot('510-scapeshift');
    await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice(q.cards.filter(c=>c.name==='Island'||c.name==='Command Tower').map(c=>c.instanceId));return true;`);
    await t.progress('s.isSearchingLibrary', 'the search opens');
    await t.cdp.until('return document.querySelectorAll("[data-search-card]").length>0;', 15000, 'the search picker');
    const offered = await t.cdp.evaluate('return [...document.querySelectorAll("[data-search-card]")].map(c=>c.dataset.searchCard);');
    assert.deepEqual([...new Set(offered)].sort(), ['Mountain', 'Plains'], 'only land cards are offered');
    s = await t.raw();
    assert.deepEqual(s.playerGraveyard.map(c => c.name).sort(), ['Command Tower', 'Island'], 'sacrificed before the search');
    await searchPick('Plains'); await searchPick('Mountain');
    await t.cdp.until("return [...document.querySelectorAll('button')].some(b=>/Confirm Selection \\(2 cards\\)/.test(b.textContent)&&!b.disabled);", 5000, 'two picks registered');
    await t.cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Confirm Selection/.test(b.textContent)).click();");
    await t.progress(`!s.stack.length&&!p&&!s.isSearchingLibrary&&s.playerGraveyard.some(c=>c.name==='Scapeshift')`, 'Scapeshift resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual(s.playerBattlefield.map(c => c.name).sort(), ['Forest', 'Mountain', 'Plains'], 'two lands for two');
    assert.ok(s.playerBattlefield.filter(c => c.name !== 'Forest').every(c => c.tapped), 'the found lands enter tapped');
    assert.deepEqual([s.playerGraveyard.map(c => c.name).sort(), s.playerLibrary.map(c => c.name)], [['Command Tower', 'Island', 'Scapeshift'], ['Grizzly Bears', 'Grizzly Bears']]);
    console.log('PASS 510a: Scapeshift — the human sacrifices Island and Command Tower and puts Plains and Mountain onto the battlefield tapped.');
  }

  // 511a — Soul's Fire: the human aims it at their Craw Wurm, then picks AI's
  // face from the any-target picker; AI takes 6, its Grizzly Bears untouched.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Soul's Fire"], battlefield: ['Craw Wurm'], mana: { R: 1, C: 2 }, library: Array(8).fill('Mountain') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'] } });
  await t.act(`cast(${JSON.stringify("Soul's Fire")})`);
  await t.aimAt('Craw Wurm', 'player');
  await t.progress(`p?.kind==='zoneTarget'&&p.candidates.includes('AI')&&p.candidates.includes('Grizzly Bears')`, 'the any-target picker');
  await shot('511-soulsfire');
  await t.act("zoneTarget('AI')");
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==="Soul's Fire")`, "Soul's Fire");
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiLife, s.aiBattlefield.find(c => c.name === 'Grizzly Bears')?.damageMarked || 0, s.playerBattlefield.map(c => c.name)], [34, 0, ['Craw Wurm']], 'AI takes 6');
  assert.ok(s.logHistory.some(l => /"Craw Wurm" deals 6 damage to AI\b/.test(l)), 'the Wurm deals it');
  console.log("PASS 511a: Soul's Fire — the human's Craw Wurm deals 6 damage to AI's face, chosen from the any-target picker.");

  // 512a — Secret Tunnel: the human pays {4} and taps it, picks Grizzly
  // Bears, is offered only Woodland Changeling beside it (a Changeling shares
  // every creature type), and neither can be blocked this turn.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Secret Tunnel', 'Llanowar Elves', 'Grizzly Bears', 'Woodland Changeling', 'Hill Giant'], mana: { C: 4 }, library: Array(8).fill('Forest') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Craw Wurm'] } });
  await t.cdp.evaluate(`window.__chuckle.do.activate('Secret Tunnel');`);
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='zoneTarget')return true;if(p?.kind!=='abilityPicker')return false;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/Two target creatures you control/i.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, 'the first target');
  assert.deepEqual([...(await t.prompt()).candidates].sort(), ['Grizzly Bears', 'Hill Giant', 'Llanowar Elves', 'Woodland Changeling'], 'each shares a type with another');
  await t.act(`zoneTarget('Grizzly Bears')`);
  await t.cdp.until(`const p=window.__chuckle.do.prompt();return p?.kind==='zoneTarget'&&p.candidates.length===1;`, 5000, 'the second target');
  assert.deepEqual((await t.prompt()).candidates, ['Woodland Changeling'], 'only the Changeling shares a type with the Bears');
  await shot('512-tunnel');
  await t.act(`zoneTarget('Woodland Changeling')`);
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.tempGrants||[]).includes('unblockable')`, 'the grant');
  s = await t.raw(); t.noFallback(s);
  const grants = name => (s.playerBattlefield.find(c => c.name === name).tempGrants || []).includes('unblockable');
  assert.deepEqual(['Grizzly Bears', 'Woodland Changeling', 'Llanowar Elves', 'Hill Giant'].map(grants), [true, true, false, false], 'the pair only');
  assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Secret Tunnel').tapped, s.playerManaPool.C], [true, 0], '{4} paid and the Tunnel tapped');
  console.log('PASS 512a: Secret Tunnel — the human picks Grizzly Bears, is offered only Woodland Changeling beside it, and neither can be blocked this turn.');

  // 513a — Sting, the Glinting Dagger: the human equips it to Grizzly Bears
  // for {2}; then, wearing it, the Bears block AI's attacking Krenko, Mob
  // Boss, strike first and kill the Goblin before it deals its damage.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Grizzly Bears', 'Sting, the Glinting Dagger'], mana: { C: 2 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("activate('Sting, the Glinting Dagger')");
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`!s.stack.length&&!p&&!!s.playerBattlefield.find(c=>c.name==='Sting, the Glinting Dagger')?.attachedTo`, 'the equip');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Sting, the Glinting Dagger').attachedTo, s.playerBattlefield.find(c => c.name === 'Grizzly Bears').instanceId, 'Sting is on the Bears');
  assert.equal(s.playerManaPool.C, 0, '{2} paid');
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Grizzly Bears', { name: 'Sting, the Glinting Dagger', attachedToName: 'Grizzly Bears' }], library: Array(8).fill('Plains') },
    { phase: 'declareBlockers', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: [{ name: 'Krenko, Mob Boss', attacking: 'player', tapped: true }] } });
  await t.cdp.evaluate("window.__chuckle.do.block('Grizzly Bears','Krenko, Mob Boss');");
  await t.cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>/Confirm Blocks|Declare Blockers/i.test(b.textContent)&&!b.disabled);if(b)b.click();return b?.textContent||null;");
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.aiGraveyard.some(c=>c.name==='Krenko, Mob Boss')&&!s.stack.length&&!s.pendingCombatDamage)return true;if(p)return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, 30000, 'Krenko dies');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Grizzly Bears')?.damageMarked || 0, s.playerGraveyard.length, s.playerLife], [0, 0, 40], 'the Bears take no damage');
  await shot('513-sting');
  console.log("PASS 513a: Sting, the Glinting Dagger — equipped for {2}, the human's Grizzly Bears block AI's Krenko, Mob Boss, strike first and kill the Goblin unharmed.");

  // 514a — Naya Charm: the human chooses the return, is offered the cards of
  // every graveyard, and takes their own Craw Wurm back to their hand. 514b —
  // another taps every creature AI controls, its land and the human's Bears
  // untouched. 514c — Thraben Charm exiles the graveyards of AI and AI2 only.
  {
    const naya = async (mode, label) => {
      await t.act("cast('Naya Charm')");
      await t.progress(`p?.kind==='castModalChoice'`, `${label}: the mode choice`);
      await t.act(`chooseModes(${mode})`);
      await t.progress(`p?.kind==='zoneTarget'`, `${label}: the target picker`);
      return t.prompt();
    };
    const board = { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant', 'Llanowar Elves', 'Mountain'], graveyard: ['Lightning Bolt'] } };
    await t.act('holdAi(true)');
    await t.load({ hand: ['Naya Charm'], battlefield: ['Grizzly Bears'], graveyard: ['Craw Wurm'], mana: { R: 1, G: 1, W: 1 }, library: Array(8).fill('Plains') }, board);
    const offered = await naya(1, '514a');
    assert.deepEqual([...offered.candidates].sort(), ['Craw Wurm', 'Lightning Bolt'], "every graveyard's cards are offered");
    await shot('514-naya');
    await t.act("zoneTarget('Craw Wurm')");
    await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Craw Wurm')`, 'the return');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerHand.map(c => c.name), s.playerGraveyard.map(c => c.name), s.aiGraveyard.map(c => c.name)],
      [['Craw Wurm'], ['Naya Charm'], ['Lightning Bolt']], "the Wurm is back in its owner's hand");
    console.log("PASS 514a: Naya Charm — the human is offered every graveyard's cards and returns their own Craw Wurm to their hand.");

    await t.act('holdAi(true)');
    await t.load({ hand: ['Naya Charm'], battlefield: ['Grizzly Bears'], mana: { R: 1, G: 1, W: 1 }, library: Array(8).fill('Plains') }, board);
    const seats = await naya(2, '514b');
    assert.deepEqual([...seats.candidates].sort(), ['AI', 'AI2', 'AI3', 'PLAYER'], 'any player, the caster too');
    await t.act("zoneTarget('AI')");
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Naya Charm')`, 'the tap');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.aiBattlefield.map(c => [c.name, !!c.tapped]), s.playerBattlefield.map(c => [c.name, !!c.tapped])],
      [[['Hill Giant', true], ['Llanowar Elves', true], ['Mountain', false]], [['Grizzly Bears', false]]], "AI's creatures only");
    console.log("PASS 514b: Naya Charm — aimed at AI, every creature AI controls is tapped; its Mountain and the human's Grizzly Bears are not.");

    await t.act('holdAi(true)');
    await t.load({ hand: ['Thraben Charm'], battlefield: [], mana: { W: 1, C: 1 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, graveyard: ['Lightning Bolt'] }, ai2: { ...t.base.ai2, graveyard: ['Divination'] }, ai3: { ...t.base.ai3, graveyard: ['Craw Wurm'] } });
    await t.act("cast('Thraben Charm')");
    await t.progress(`p?.kind==='castModalChoice'`, '514c: the mode choice');
    await t.act('chooseModes(2)');
    await t.progress(`p?.kind==='zoneTarget'`, '514c: the players picker');
    await t.act("zoneTargets('AI','AI2')");
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Thraben Charm')`, 'the exile');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.aiGraveyard.length, s.ai2Graveyard.length, s.ai3Graveyard.map(c => c.name), s.aiExile.map(c => c.name), s.ai2Exile.map(c => c.name)],
      [0, 0, ['Craw Wurm'], ['Lightning Bolt'], ['Divination']], 'the two graveyards chosen');
    console.log("PASS 514c: Thraben Charm — the human names AI and AI2; their graveyards are exiled and AI3's stays.");
  }

  // 515a — Cornered by Black Mages: the human is offered only the opponents,
  // aims it at AI, which gives up Grizzly Bears and keeps Craw Wurm; the
  // human's 0/1 Wizard then deals 1 damage to each opponent for Night's Whisper.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Cornered by Black Mages', "Night's Whisper"], battlefield: [], mana: { B: 5 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears', 'Craw Wurm'] } });
    await t.act("cast('Cornered by Black Mages')");
    await t.progress(`p?.kind==='castModalChoice'`, 'the target opponent');
    const offered = await t.cdp.evaluate(`return [...document.querySelectorAll('[role="dialog"] button')].map(b=>b.textContent.trim()).filter(x=>/^Target /.test(x));`);
    assert.ok(offered.length === 3 && !offered.some(x => /^Target you$/i.test(x)), `only the three opponents: ${offered.join(' | ')}`);
    await shot('515-mages');
    await t.act('chooseModes(0)');
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Cornered by Black Mages')`, 'the edict and the Wizard');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.aiBattlefield.map(c => c.name), s.aiGraveyard.map(c => c.name), s.playerBattlefield.map(c => c.name)],
      [['Craw Wurm'], ['Grizzly Bears'], ['Wizard Token']], 'AI gives up the Bears; the human gets the Wizard');
    const lives = ['player', 'ai', 'ai2', 'ai3'].map(x => s[x + 'Life']);
    await t.act(`cast(${JSON.stringify("Night's Whisper")})`);
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==="Night's Whisper")`, "Night's Whisper and the Wizard's trigger");
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual(['player', 'ai', 'ai2', 'ai3'].map(x => s[x + 'Life']), lives.map((n, i) => n - (i === 0 ? 2 : 1)), 'each opponent takes 1');
    console.log("PASS 515a: Cornered by Black Mages — the human aims it at AI, which sacrifices Grizzly Bears and keeps Craw Wurm; the human's Wizard deals 1 damage to each opponent for Night's Whisper.");
  }

  // 516a — Galadriel's Dismissal: the human pays the kicker, picks AI from
  // the player picker (no creature is asked for), and every creature AI
  // controls phases out, Rancor with its Bears; AI's Sol Ring, AI2's Hill
  // Giant and the human's own Hill Giant stay.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Galadriel's Dismissal"], battlefield: ['Hill Giant'], mana: { W: 2, C: 2 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears', { name: 'Rancor', attachedToName: 'Grizzly Bears' }, 'Craw Wurm', 'Sol Ring'] },
      ai2: { ...t.base.ai2, battlefield: ['Hill Giant'] } });
  await t.act(`cast(${JSON.stringify("Galadriel's Dismissal")})`);
  await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>/^Pay Kicker/.test(b.textContent.trim()));`, 10000, 'the kicker');
  await t.cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>/^Pay Kicker/.test(b.textContent.trim())).click();`);
  await t.progress(`p?.kind==='castModalChoice'`, 'the player picker');
  assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Target you/, 'the players are offered, the human first');
  await shot('516-dismissal');
  await t.act('chooseModes(1)');
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==="Galadriel's Dismissal"))return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'the phase-out');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiBattlefield.map(c => c.name), (s.aiPhasedOut || []).map(c => c.name).sort()], [['Sol Ring'], ['Craw Wurm', 'Grizzly Bears', 'Rancor']], "AI's creatures and the Rancor on its Bears phase out");
  assert.deepEqual([s.ai2Battlefield.map(c => c.name), s.playerBattlefield.map(c => c.name), s.playerManaPool.W + s.playerManaPool.C], [['Hill Giant'], ['Hill Giant'], 0], 'nothing else; {W} and {2}{W} paid');
  assert.ok(s.logHistory.some(l => /casts "Galadriel's Dismissal" onto the Stack \[Kicked\]/.test(l)), 'cast kicked');
  console.log("PASS 516a: Galadriel's Dismissal — kicked, the human picks AI from the player picker; AI's Grizzly Bears (with its Rancor) and Craw Wurm phase out, its Sol Ring stays.");

  // 517a — Tinder Wall: in AI's declare blockers step the human's Wall blocks
  // AI's Grizzly Bears beside an unblocked Hill Giant. The human activates the
  // damage ability; the Giant is refused as its target, the Bears are taken,
  // the Wall is sacrificed and, gone, deals 2 damage to the Bears.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Tinder Wall'], mana: { R: 1 }, library: Array(8).fill('Plains') },
      { activePlayer: 'ai', priority: 'player', phase: 'declareBlockers', blocksDeclared: true, blocksDeclaredBy: { ai: true, ai2: true, ai3: true, player: true },
        ai: { ...t.base.ai, battlefield: [{ name: 'Grizzly Bears', attacking: 'player', tapped: true, blockedBy: ['Tinder Wall'] }, { name: 'Hill Giant', attacking: 'player', tapped: true }] } });
    s = await t.raw();
    assert.equal(s.playerBattlefield.find(c => c.name === 'Tinder Wall')?.blocking, s.aiBattlefield.find(c => c.name === 'Grizzly Bears')?.instanceId, 'the Wall blocks the Bears');
    await t.cdp.evaluate(`window.__chuckle.do.activate('Tinder Wall');`);
    await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='targeting'||window.__chuckleFlags?.targeting)return true;if(p?.kind!=='abilityPicker')return false;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/deals 2 damage to target creature it/i.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, "the Wall's target");
    await shot('517-tinder');
    // The unblocked Giant is no creature it's blocking: refused, nothing paid.
    await t.act("target('Hill Giant','ai')");
    s = await t.raw();
    assert.ok(!s.stack.length && s.playerBattlefield.some(c => c.name === 'Tinder Wall') && s.playerManaPool.R === 1, 'the Giant is refused and nothing is paid');
    await t.act("target('Grizzly Bears','ai')");
    await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Grizzly Bears')`, "the Wall's 2 damage");
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerGraveyard.map(c => c.name), s.aiGraveyard.map(c => c.name), s.aiBattlefield.find(c => c.name === 'Hill Giant')?.damageMarked || 0, s.playerManaPool.R],
      [['Tinder Wall'], ['Grizzly Bears'], 0, 0], 'the Wall sacrificed, the Bears dead, the Giant untouched, {R} spent');
    assert.ok(s.logHistory.some(l => /"Tinder Wall" deals 2 damage to "Grizzly Bears"/.test(l)), 'the Wall deals it as it last existed');
    console.log("PASS 517a: Tinder Wall — blocking AI's Grizzly Bears, the human pays {R} and sacrifices it; the unblocked Hill Giant is refused as its target and the Bears die to its 2 damage.");
  }

  // 518a — Killian, Ink Duelist: the human casts Murder with only {B}{B} in
  // the pool and aims it at AI's Craw Wurm; once the target is chosen the
  // spell costs {B}{B}, the Wurm dies and the pool is spent. Lightning Strike
  // at AI's face stays {1}{R}: on {R} alone the payment asks for more.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Murder', 'Lightning Strike'], battlefield: ['Killian, Ink Duelist'], mana: { B: 2, R: 1 }, library: Array(8).fill('Swamp') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Craw Wurm'] } });
    await t.act("cast('Murder')");
    await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, 'the Murder target');
    await shot('518-killian');
    await t.act("target('Craw Wurm','ai')");
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Murder')`, 'Murder resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.aiGraveyard.map(c => c.name), s.aiBattlefield.length, s.playerManaPool.B, s.playerManaPool.R], [['Craw Wurm'], 0, 0, 1], '{B}{B} paid, the Wurm destroyed');
    const aiLife = s.aiLife;
    await t.act("cast('Lightning Strike')");
    await t.aimAt('AI', 'ai', 1);
    await t.progress(`p?.kind==='manaPayment'&&p.card==='Lightning Strike'`, 'the payment for {1}{R}');
    s = await t.raw();
    assert.deepEqual([s.aiLife, s.playerManaPool.R, s.stack.length, s.playerHand.map(c => c.name)], [aiLife, 1, 0, ['Lightning Strike']], 'nothing cast at the face on {R} alone');
    await t.cdp.evaluate(`document.querySelector('[aria-label="Cancel payment"]').click();`);
    await t.progress('!p', 'the payment closes');
    console.log("PASS 518a: Killian, Ink Duelist — the human's Murder aimed at AI's Craw Wurm costs {B}{B} and destroys it; Lightning Strike at AI's face still costs {1}{R}.");
  }

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
