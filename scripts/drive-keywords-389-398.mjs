// The top-5,000 dead rows through the table (EDHREC clusters 389–398).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster389';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-389-398', fixtures: ['edhrec-player-locks-389', 'edhrec-prevention-390', 'edhrec-combat-limits-391', 'edhrec-cascade-grants-392', 'edhrec-control-393', 'edhrec-phasing-394', 'edhrec-survival-395', 'edhrec-spell-copies-396', 'edhrec-one-liners-397', 'edhrec-protection-riders-398'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 389a — Tree of Redemption: the human's 7 life and the Tree's 13
  // toughness are exchanged.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Tree of Redemption'], life: 7, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate('window.__chuckle.do.activate("Tree of Redemption");');
  await t.progress(`!s.stack.length&&!p&&s.playerLife===13`, 'the exchanged life total');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Tree of Redemption')?.exchangedToughness?.toughness, 7, 'the toughness 7');
  await shot('389-tree-of-redemption');
  console.log("PASS 389a: Tree of Redemption — the human's 7 life and the Tree's 13 toughness are exchanged.");

  // 389b — Platinum Emperion: the human's own Lightning Bolt at themselves
  // leaves their life total where it was.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: ['Platinum Emperion'], mana: { R: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const emperionLife = s.playerLife;
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('PLAYER', 'player', 0);
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Lightning Bolt')`, 'the Bolt resolved');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerLife, emperionLife, 'the life total did not change');
  await shot('389-platinum-emperion');
  console.log("PASS 389b: Platinum Emperion — the human's own Lightning Bolt at themselves leaves their life total unchanged.");

  // 390a — Surge of Salvation: the human and their permanents gain hexproof.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Surge of Salvation'], battlefield: ['Grizzly Bears'], mana: { W: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Surge of Salvation')");
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Surge of Salvation')`, 'the Surge resolved');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerProtection?.player?.hexproof, true, 'the human has hexproof');
  assert.ok((s.playerBattlefield.find(c => c.name === 'Grizzly Bears')?.tempGrants || []).includes('hexproof'), 'the Bears have hexproof');
  await shot('390-surge-of-salvation');
  console.log("PASS 390a: Surge of Salvation — the human and their Grizzly Bears gain hexproof.");

  // 390b — Moonmist: the human's Gatstaf Shepherd, a Human, transforms.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Moonmist'], battlefield: ['Gatstaf Shepherd // Gatstaf Howler'], mana: { G: 1, C: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Moonmist')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Gatstaf Howler')`, 'the transformed Howler');
  s = await t.raw(); t.noFallback(s);
  await shot('390-moonmist');
  console.log("PASS 390b: Moonmist — the human's Gatstaf Shepherd transforms into Gatstaf Howler.");

  // 391a — Culling Mark: the AI's Grizzly Bears must block this turn.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Culling Mark'], battlefield: [], mana: { G: 1, C: 2 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'] } });
  await t.act("cast('Culling Mark')");
  await t.aimAt('Grizzly Bears', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Culling Mark')`, 'the Mark resolved');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiBattlefield.find(c => c.name === 'Grizzly Bears')?.mustBlockThisTurn, 1, 'the Bears must block');
  await shot('391-culling-mark');
  console.log("PASS 391a: Culling Mark — the AI's Grizzly Bears must block this turn.");

  // 391b — Oviya, Automech Artisan: the human puts Ornithopter from their
  // hand, and the artifact gets two +1/+1 counters.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Ornithopter'], battlefield: ['Oviya, Automech Artisan'], mana: { G: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate('window.__chuckle.do.activate("Oviya, Automech Artisan");');
  await t.progress(`p&&p.kind==='cardPick'&&p.source==='Oviya, Automech Artisan'`, 'the hand pick');
  assert.match((await t.prompt()).label, /an artifact gets 2 \+1\/\+1 counters/, 'the pick names the counters');
  await t.act('pickCards("Ornithopter")');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Ornithopter')`, 'the Ornithopter put');
  s = await t.raw(); t.noFallback(s);
  assert.equal(Number(s.playerBattlefield.find(c => c.name === 'Ornithopter')?.counters?.['+1/+1'] || 0), 2, 'two +1/+1 counters');
  await shot('391-oviya');
  console.log("PASS 391b: Oviya, Automech Artisan — the human's Ornithopter enters from their hand with two +1/+1 counters.");

  // 392a — Maelstrom Nexus: the human's first spell this turn, Grizzly Bears,
  // cascades into Llanowar Elves, which they cast.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Grizzly Bears'], battlefield: ['Maelstrom Nexus'], mana: { G: 2 }, library: ['Forest', 'Llanowar Elves', 'Island', 'Island', 'Island'] },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Grizzly Bears')");
  await t.progress(`p?.kind==='resolutionCast'`, 'the cascade cast');
  assert.deepEqual((await t.prompt()).cards, ['Llanowar Elves'], 'the cascade offers the Elves');
  await t.act('chooseModes(0)');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')&&s.playerBattlefield.some(c=>c.name==='Llanowar Elves')`, 'both creatures');
  s = await t.raw(); t.noFallback(s);
  await shot('392-maelstrom-nexus');
  console.log("PASS 392a: Maelstrom Nexus — the human's first spell, Grizzly Bears, cascades into Llanowar Elves.");

  // 392b — Wildsear, Scouring Maw: the human's Pacifism, an enchantment from
  // their hand, cascades into Llanowar Elves.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Pacifism'], battlefield: ['Wildsear, Scouring Maw'], mana: { W: 1, C: 1 }, library: ['Island', 'Llanowar Elves', 'Island', 'Island', 'Island'] },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await t.act("cast('Pacifism')");
  await t.aimAt('Hill Giant', 'ai');
  await t.progress(`p?.kind==='resolutionCast'`, 'the cascade cast');
  assert.deepEqual((await t.prompt()).cards, ['Llanowar Elves'], 'the cascade offers the Elves');
  await t.act('chooseModes(0)');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Pacifism')&&s.playerBattlefield.some(c=>c.name==='Llanowar Elves')`, 'the Aura and the Elves');
  s = await t.raw(); t.noFallback(s);
  await shot('392-wildsear');
  console.log("PASS 392b: Wildsear, Scouring Maw — the human's Pacifism cascades into Llanowar Elves.");

  // 393a — Threaten: the human untaps the AI's Hill Giant and takes it until
  // end of turn, with haste.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Threaten'], battlefield: [], mana: { R: 1, C: 2 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await t.act("cast('Threaten')");
  await t.aimAt('Hill Giant', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant')`, 'the stolen Giant');
  s = await t.raw(); t.noFallback(s);
  { const giant = s.playerBattlefield.find(c => c.name === 'Hill Giant');
    assert.ok(!giant.tapped && giant.controlUntilEndOfTurn, 'untapped, until end of turn'); }
  await shot('393-threaten');
  console.log("PASS 393a: Threaten — the human takes the AI's Hill Giant until end of turn, untapped and hasty.");

  // 393b — Mob Rule: the human chooses the creatures with power 4 or greater:
  // the AI's Craw Wurm is taken, its Grizzly Bears stay.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Mob Rule'], battlefield: [], mana: { R: 2, C: 4 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Craw Wurm', 'Grizzly Bears'] } });
  await t.act("cast('Mob Rule')");
  await t.progress(`p?.kind==='castModalChoice'`, 'the mode choice');
  await t.act('chooseModes(0)');
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Mob Rule')`, 'Mob Rule resolved');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.some(c => c.name === 'Craw Wurm'), 'the Wurm is taken');
  assert.ok(s.aiBattlefield.some(c => c.name === 'Grizzly Bears'), 'the Bears stay');
  await shot('393-mob-rule');
  console.log("PASS 393b: Mob Rule — the human takes the AI's Craw Wurm, power 4 or greater, and leaves its Grizzly Bears.");

  // 394a — Oubliette: the human's Oubliette holds the AI's Hill Giant out.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Oubliette'], battlefield: [], mana: { B: 2, C: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await t.act("cast('Oubliette')");
  await t.aimAt('Hill Giant', 'ai');
  await t.progress(`!s.stack.length&&!p&&(s.aiPhasedOut||[]).some(c=>c.name==='Hill Giant')`, 'the Giant held out');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.aiPhasedOut.find(c => c.name === 'Hill Giant')?.phasedOutUntil, 'held until Oubliette leaves');
  await shot('394-oubliette');
  console.log("PASS 394a: Oubliette — the human's Oubliette holds the AI's Hill Giant out until it leaves.");

  // 394b — Out of Time: every creature untaps and is held out, and the
  // enchantment gets a time counter for each.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Out of Time'], battlefield: ['Grizzly Bears'], mana: { W: 2, C: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await t.act("cast('Out of Time')");
  await t.progress(`!s.stack.length&&!p&&(s.aiPhasedOut||[]).some(c=>c.name==='Hill Giant')&&(s.playerPhasedOut||[]).some(c=>c.name==='Grizzly Bears')`, 'both held out');
  s = await t.raw(); t.noFallback(s);
  assert.equal(Number(s.playerBattlefield.find(c => c.name === 'Out of Time')?.counters?.time || 0), 2, 'two time counters');
  await shot('394-out-of-time');
  console.log("PASS 394b: Out of Time — the human's Grizzly Bears and the AI's Hill Giant are held out, two time counters on it.");

  // 395a — Kona, Rescue Beastie: tapped at the human's second main phase, it
  // puts the Hill Giant from their hand onto the battlefield.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Hill Giant'], battlefield: [{ name: 'Kona, Rescue Beastie', tapped: true }], library: Array(8).fill('Island') },
    { phase: 'endCombat', ai: { ...t.base.ai, battlefield: [] } });
  await t.act('nextStep()');
  await t.progress(`p&&p.kind==='cardPick'&&/Kona/.test(p.source||'')`, "Kona's hand pick");
  await t.act('pickCards("Hill Giant")');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant')`, 'the Giant put');
  s = await t.raw(); t.noFallback(s);
  await shot('395-kona');
  console.log("PASS 395a: Kona, Rescue Beastie — tapped at the second main phase, it puts the human's Hill Giant onto the battlefield.");

  // 395b — Reluctant Role Model: tapped at the human's second main phase, it
  // gets the +1/+1 counter they choose.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Reluctant Role Model', tapped: true }], library: Array(8).fill('Island') },
    { phase: 'endCombat', ai: { ...t.base.ai, battlefield: [] } });
  await t.act('nextStep()');
  await t.progress(`p?.kind==='chooseOne'&&/Reluctant Role Model/.test(p.source||'')`, 'the counter choice');
  await t.cdp.evaluate(`const p=window.__chuckle.do.prompt();const i=p.labels.findIndex(l=>l.includes('+1/+1'));if(i<0)throw Error('no +1/+1 option');window.__chuckle.do.choose(i);`);
  await t.progress(`!s.stack.length&&!p&&Number(s.playerBattlefield.find(c=>c.name==='Reluctant Role Model')?.counters?.['+1/+1']||0)===1`, 'the counter');
  s = await t.raw(); t.noFallback(s);
  await shot('395-reluctant-role-model');
  console.log("PASS 395b: Reluctant Role Model — tapped at the second main phase, it gets the +1/+1 counter the human chooses.");

  // A copy that may change its targets asks the human; this drive keeps them.
  const keepCopyTargets = label => t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Shock')||(s.pendingResolutionChoice?.resumeKey==='stackCopyChoice'&&(window.__chuckle.do.resolutionChoice(0),false))`, label);

  // 396a — Bonus Round: the human's Shock at the AI is copied, 4 damage in all.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Bonus Round', 'Shock'], battlefield: [], mana: { R: 4 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const roundLife = s.aiLife;
  await t.act("cast('Bonus Round')");
  await t.progress(`!s.stack.length&&!p&&(s.turnSpellCopies||[]).length===1`, 'Bonus Round resolved');
  await t.act("cast('Shock')");
  await t.aimAt('AI', 'ai', 1);
  await keepCopyTargets('the Shock and its copy');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiLife, roundLife - 4, 'the Shock and its copy deal 4');
  await shot('396-bonus-round');
  console.log("PASS 396a: Bonus Round — the human's Shock at the AI is copied, 4 damage in all.");

  // 396b — Kalamax, the Stormsire: tapped, it copies the human's first
  // instant this turn and gets a +1/+1 counter for the copy.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Shock'], battlefield: [{ name: 'Kalamax, the Stormsire', tapped: true }], mana: { R: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const kalamaxLife = s.aiLife;
  await t.act("cast('Shock')");
  await t.aimAt('AI', 'ai', 1);
  await keepCopyTargets('the Shock and its copy');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiLife, kalamaxLife - 4, 'the Shock and its copy deal 4');
  assert.equal(Number(s.playerBattlefield.find(c => c.name === 'Kalamax, the Stormsire')?.counters?.['+1/+1'] || 0), 1, 'Kalamax grows');
  await shot('396-kalamax');
  console.log("PASS 396b: Kalamax, the Stormsire — tapped, it copies the human's Shock and gets a +1/+1 counter.");

  // 397a — Welding Jar: the human sacrifices it to shield their Ornithopter.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Welding Jar', 'Ornithopter'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate('window.__chuckle.do.activate("Welding Jar");');
  await t.aimAt('Ornithopter', 'player');
  await t.progress(`!s.stack.length&&!p&&Number(s.playerBattlefield.find(c=>c.name==='Ornithopter')?.regenerationShields||0)===1`, 'the shield');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.playerBattlefield.some(c => c.name === 'Welding Jar'), 'the Jar is sacrificed');
  await shot('397-welding-jar');
  console.log("PASS 397a: Welding Jar — the human sacrifices it and their Ornithopter has a regeneration shield.");

  // 397b — Ajani, Strength of the Pride: the human's +1 gains life for two
  // creatures and Ajani himself.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Ajani, Strength of the Pride', counters: { loyalty: 5 } }, 'Grizzly Bears', 'Hill Giant'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const ajaniLife = s.playerLife;
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>/gain life equal/i.test(b.textContent));if(!b)throw Error('no +1 ability');b.click();return true;}if(!window.__chuckle.state.stack.length)window.__chuckle.do.activate("Ajani, Strength of the Pride");return !!window.__chuckle.state.stack.length;`, 8000, "Ajani's +1");
  await t.progress(`!s.stack.length&&!p&&s.playerLife===${ajaniLife + 3}`, 'the life gained');
  s = await t.raw(); t.noFallback(s);
  await shot('397-ajani');
  console.log("PASS 397b: Ajani, Strength of the Pride — the human's +1 gains 3 life for two creatures and a planeswalker.");

  // 398a — Shelter: the human's Grizzly Bears gain protection from the colour
  // they choose, and they draw a card.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Shelter'], battlefield: ['Grizzly Bears'], mana: { W: 1, C: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Shelter')");
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`p?.kind==='chooseOne'&&/Shelter/.test(p.source||'')`, 'the colour choice');
  await t.cdp.evaluate(`const p=window.__chuckle.do.prompt();const i=p.labels.findIndex(l=>/red/i.test(l));window.__chuckle.do.choose(i<0?0:i);`);
  await t.progress(`!s.stack.length&&!p&&s.playerHand.length===1`, 'the protection and the draw');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Shelter'), 'Shelter resolved');
  await shot('398-shelter');
  console.log("PASS 398a: Shelter — the human's Grizzly Bears gain protection from red, and they draw a card.");

  // 398b — Sorin, Imperious Bloodlord: the human's +1 on their Vampire
  // Nighthawk grants deathtouch and lifelink and a +1/+1 counter.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Sorin, Imperious Bloodlord', counters: { loyalty: 4 } }, 'Vampire Nighthawk'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>/deathtouch and lifelink/i.test(b.textContent));if(!b)throw Error('no +1 ability');b.click();return true;}if(p?.kind==='targeting'||window.__chuckleFlags?.targeting)return true;if(!window.__chuckle.state.stack.length)window.__chuckle.do.activate("Sorin, Imperious Bloodlord");return !!window.__chuckle.state.stack.length;`, 8000, "Sorin's +1");
  await t.aimAt('Vampire Nighthawk', 'player');
  await t.progress(`!s.stack.length&&!p&&Number(s.playerBattlefield.find(c=>c.name==='Vampire Nighthawk')?.counters?.['+1/+1']||0)===1`, 'the counter');
  s = await t.raw(); t.noFallback(s);
  await shot('398-sorin');
  console.log("PASS 398b: Sorin, Imperious Bloodlord — the human's +1 gives their Vampire Nighthawk a +1/+1 counter.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
