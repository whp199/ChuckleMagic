// The top-5,000 dead rows through the table (EDHREC clusters 449–458).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster449';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-449-458', fixtures: ['edhrec-shigeki-449', 'edhrec-push-450', 'edhrec-maze-451', 'edhrec-alseid-452', 'edhrec-bauble-453', 'edhrec-tamiyo-454', 'edhrec-yeva-455', 'edhrec-blood-456', 'edhrec-bridge-457', 'edhrec-mutineer-458'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 449a — Shigeki, Jukai Visionary: the human pays {1}{G}, taps it and
  // returns it to their hand; of the top four, the Forest enters tapped and
  // the rest go to the graveyard.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Shigeki, Jukai Visionary'], mana: { G: 2 }, library: ['Hill Giant', 'Forest', 'Grizzly Bears', 'Plains', 'Island', 'Island'] },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("activate('Shigeki, Jukai Visionary')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='libraryDig'&&!!document.getElementById('btn-cost-confirm')`, 'the dig');
  s = await t.raw();
  assert.ok(s.playerHand.some(c => c.name === 'Shigeki, Jukai Visionary'), 'Shigeki returned to hand as the cost');
  await shot('449-shigeki');
  await t.cdp.evaluate(`const r=window.__chuckle.state.pendingResolutionChoice,c=r.cards.find(c=>c.name==='Forest');const b=document.getElementById('cost-pick-'+c?.instanceId);if(!b)throw Error('no Forest');b.click();`);
  await t.sleep(150);
  await t.cdp.evaluate("const b=document.getElementById('btn-cost-confirm');if(!b||b.disabled)throw Error('Confirm unavailable');b.click();");
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.playerBattlefield.some(c=>c.name==='Forest')`, 'the Forest');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Forest').tapped, s.playerGraveyard.map(c => c.name).sort()], [true, ['Grizzly Bears', 'Hill Giant', 'Plains']], 'the Forest tapped; the rest in the graveyard');
  console.log("PASS 449a: Shigeki, Jukai Visionary — returned to hand as its cost, it puts the Forest from the top four onto the battlefield tapped and the rest into the graveyard.");

  // 450a — Fatal Push: the first, at AI's Hill Giant (mana value 4), does
  // nothing; the second destroys the human's own Llanowar Elves, so a
  // permanent of theirs has left (revolt); the third destroys the Giant.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Fatal Push', 'Fatal Push', 'Fatal Push'], battlefield: ['Llanowar Elves'], mana: { B: 3 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  const push = async (name, side, label) => { await t.act(`cast("Fatal Push")`); await t.aimAt(name, side); await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.filter(c=>c.name==='Fatal Push').length===${label}`, `Fatal Push ${label}`); };
  await push('Hill Giant', 'ai', 1);
  assert.ok((await t.raw()).aiBattlefield.some(c => c.name === 'Hill Giant'), 'mana value 4: no revolt yet, the Giant stays');
  await push('Llanowar Elves', 'player', 2);
  await push('Hill Giant', 'ai', 3);
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiGraveyard.map(c => c.name), s.playerGraveyard.filter(c => c.name !== 'Fatal Push').map(c => c.name)], [['Hill Giant'], ['Llanowar Elves']], 'revolt: the Giant destroyed');
  await shot('450-fatal-push');
  console.log("PASS 450a: Fatal Push — the Giant survives the first; after the human's own Elves die to the second (revolt), the third destroys it.");

  // 451a — Maze's End with nine Guildgates: the human pays {3}, taps it and
  // returns it to their hand, fetches Simic Guildgate — the tenth name — and
  // wins the game.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ["Maze's End", ...['Azorius', 'Boros', 'Dimir', 'Golgari', 'Gruul', 'Izzet', 'Orzhov', 'Rakdos', 'Selesnya'].map(g => `${g} Guildgate`)],
    mana: { C: 3 }, library: ['Simic Guildgate', 'Plains', 'Plains', 'Plains'] }, { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("activate(\"Maze's End\")");
  await t.progress(`p?.kind==='librarySearch'||!!s.isSearchingLibrary`, 'the search');
  await t.cdp.evaluate(`const c=[...document.querySelectorAll('.mtg-card-container')].find(e=>[...e.querySelectorAll('span')].some(n=>n.textContent.trim()==='Simic Guildgate'));if(!c)throw Error('Simic Guildgate unavailable');c.click();`);
  await t.cdp.until(`const b=[...document.querySelectorAll('button')].find(b=>/^Confirm Selection/.test(b.textContent.trim()));if(b&&!b.disabled){b.click();return true;}return false;`, 5000, 'the confirm');
  await t.cdp.until(`return !!window.__chuckle.state.gameOver?.over;`, 15000, 'the win');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.gameOver.winner, s.playerHand.map(c => c.name)], ['player', ["Maze's End"]], "ten Gates with different names: the human wins; Maze's End back in hand");
  await shot('451-mazes-end');
  console.log("PASS 451a: Maze's End — returned to hand as its cost, it fetches Simic Guildgate, the tenth Gate name, and the human wins the game.");

  // 452a — Alseid of Life's Bounty: the human pays {1}, sacrifices it, aims
  // at their Rhystic Study (an enchantment) and gives it protection from red.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ["Alseid of Life's Bounty", 'Rhystic Study'], mana: { C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`activate("Alseid of Life's Bounty")`);
  await t.aimAt('Rhystic Study', 'player');
  await t.progress(`p?.kind==='chooseOne'&&/Alseid/.test(p.source||'')`, 'the color');
  await shot('452-alseid');
  await t.cdp.evaluate(`const p=window.__chuckle.do.prompt();const i=p.labels.findIndex(l=>/red/i.test(l));if(i<0)throw Error('no red: '+p.labels.join('|'));window.__chuckle.do.choose(i);`);
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Rhystic Study')?.tempProtection||[]).length===1`, 'the protection');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Rhystic Study').tempProtection, s.playerGraveyard.map(c => c.name)], [['red'], ["Alseid of Life's Bounty"]], 'protection from red; Alseid sacrificed');
  console.log("PASS 452a: Alseid of Life's Bounty — sacrificed, it gives the human's Rhystic Study protection from red.");

  // 453a — Urza's Bauble: the human looks at a card at random in AI's hand in
  // a view-only choice; the upkeep draw is scheduled; the log never names it.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ["Urza's Bauble"], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [], hand: ['Shivan Dragon'] } });
  await t.act(`activate("Urza's Bauble")`);
  await t.progress(`p?.kind==='castModalChoice'||p?.kind==='zoneTarget'||s.pendingResolutionChoice?.resumeKey==='peekTop'`, 'the player target');
  { const kind = (await t.prompt())?.kind;
    if (kind === 'castModalChoice') await t.act('chooseModes(1)');
    else if (kind === 'zoneTarget') await t.act("zoneTarget('AI','ai')"); }
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='peekTop'`, 'the look');
  s = await t.raw();
  assert.deepEqual([s.pendingResolutionChoice.cards.map(c => c.name), s.pendingResolutionChoice.prompt], [['Shivan Dragon'], "A card at random in AI's hand."], 'the random card is shown');
  await shot('453-urzas-bauble');
  await t.cdp.evaluate(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled)b.click();`);
  await t.progress(`!s.stack.length&&!s.pendingResolutionChoice&&s.playerGraveyard.some(c=>c.name==="Urza's Bauble")`, 'the Bauble finishes');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([(s.delayedDraws || []).length, s.logHistory.some(l => /Shivan Dragon/.test(l))], [1, false], 'the draw scheduled; the card never named');
  console.log("PASS 453a: Urza's Bauble — the human sees a card at random in AI's hand privately, and the upkeep draw is scheduled.");

  // 454a — Tamiyo, Field Researcher's −2: the human taps AI's Sol Ring and
  // Hill Giant, and neither untaps during AI's next untap step.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Tamiyo, Field Researcher', counters: { loyalty: 4 } }], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Sol Ring', 'Hill Giant', 'Island'] } });
  await t.cdp.evaluate(`window.__chuckle.do.activate('Tamiyo, Field Researcher');`);
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='zoneTarget')return true;if(p?.kind!=='abilityPicker')return false;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/Tap up to two target nonland permanents/i.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, 'the −2 targets');
  await shot('454-tamiyo');
  await t.cdp.evaluate(`window.__chuckle.do.zoneTargets('Sol Ring','Hill Giant');`);
  await t.progress(`!s.stack.length&&!p&&s.aiBattlefield.filter(c=>/Sol Ring|Hill Giant/.test(c.name)).every(c=>c.tapped&&c.skipNextUntap)`, 'the taps');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Tamiyo, Field Researcher').counters.loyalty, s.aiBattlefield.find(c => c.name === 'Island').tapped], [2, false], 'loyalty 2; the Island untouched');
  console.log("PASS 454a: Tamiyo, Field Researcher — the human's −2 taps AI's Sol Ring and Hill Giant, which skip AI's next untap step.");

  // 455a — Yeva, Nature's Herald: on AI's turn the human's Goblin Guide is
  // refused, and their Grizzly Bears (a green creature) is cast and resolves.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Goblin Guide', 'Grizzly Bears'], battlefield: ["Yeva, Nature's Herald"], mana: { G: 2, R: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Goblin Guide")`); await t.sleep(300);
  s = await t.raw();
  assert.ok(s.playerHand.some(c => c.name === 'Goblin Guide') && !s.stack.length, 'a red creature has no flash');
  await t.act(`cast("Grizzly Bears")`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')`, 'the Bears');
  s = await t.raw(); t.noFallback(s);
  await shot('455-yeva');
  console.log("PASS 455a: Yeva, Nature's Herald — on AI's turn the human's Goblin Guide is refused and their Grizzly Bears is cast as though it had flash.");

  // 456a — Blood for the Blood God!: the human discards Grizzly Bears and
  // Hill Giant, draws eight, deals 8 to each opponent, and exiles the spell.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Blood for the Blood God!', 'Grizzly Bears', 'Hill Giant'], battlefield: [], mana: { B: 2, R: 1, C: 8 }, library: Array(12).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Blood for the Blood God!")`);
  await t.progress(`!s.stack.length&&!p&&s.playerExile.some(c=>c.name==='Blood for the Blood God!')`, 'the spell');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerHand.length, s.playerGraveyard.map(c => c.name).sort(), [s.aiLife, s.ai2Life, s.ai3Life]], [8, ['Grizzly Bears', 'Hill Giant'], [32, 32, 32]], 'eight drawn, the hand discarded, 8 to each opponent');
  await shot('456-blood-for-the-blood-god');
  console.log('PASS 456a: Blood for the Blood God! — the human discards their hand, draws eight, deals 8 to each opponent, and exiles it.');

  // 457a — Command Bridge: the human plays it and taps their Forest to keep
  // it; the Sol Ring stays untapped.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Command Bridge'], battlefield: ['Forest', 'Sol Ring'], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("playLand('Command Bridge')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='tapOrSacrifice'`, 'the choice');
  await shot('457-command-bridge');
  await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice(q.cards.filter(c=>c.name==='Forest').map(c=>c.instanceId));return true;`);
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.playerBattlefield.some(c=>c.name==='Forest'&&c.tapped)`, 'the tap');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([!!s.playerBattlefield.find(c => c.name === 'Command Bridge'), s.playerBattlefield.find(c => c.name === 'Sol Ring').tapped], [true, false], 'the Bridge kept; the Ring untouched');
  console.log("PASS 457a: Command Bridge — the human taps their Forest to keep it.");

  // 458a — Amphin Mutineer: the human casts it, its entry exiles AI's Hill
  // Giant, and AI creates a 4/3 blue Salamander Warrior.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Amphin Mutineer'], battlefield: [], mana: { U: 2, C: 2 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await t.act(`cast("Amphin Mutineer")`);
  await t.progress(`p?.kind==='targeting'||p?.kind==='zoneTarget'||!!s.pendingZoneTarget`, 'the entry target');
  await t.aimAt('Hill Giant', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiExile.some(c=>c.name==='Hill Giant')&&s.aiBattlefield.some(c=>c.isToken)`, 'the exile and the token');
  s = await t.raw(); t.noFallback(s);
  { const token = s.aiBattlefield.find(c => c.isToken);
    assert.deepEqual([token.name, Number(token.power), Number(token.toughness)], ['Salamander Warrior Token', 4, 3], "AI's 4/3 Salamander Warrior"); }
  await shot('458-amphin-mutineer');
  console.log("PASS 458a: Amphin Mutineer — its entry exiles AI's Hill Giant, and AI creates a 4/3 Salamander Warrior.");

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
