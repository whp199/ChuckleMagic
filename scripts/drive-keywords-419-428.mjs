// The top-5,000 dead rows through the table (EDHREC clusters 419–428).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster419';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-419-428', fixtures: ['edhrec-discards-419', 'edhrec-repeats-420', 'edhrec-upkeeps-421', 'edhrec-batches-422', 'edhrec-renewals-423', 'edhrec-returns-424', 'edhrec-ugin-425', 'edhrec-ledgers-426', 'edhrec-counters-427', 'edhrec-targets-428'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 419a — Grab the Prize: the human discards Grizzly Bears to cast it, draws
  // two, and each opponent takes 2.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Grab the Prize', 'Grizzly Bears'], battlefield: [], mana: { R: 1, C: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Grab the Prize")`);
  await t.progress(`p?.kind==='castCost'||(!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Grab the Prize'))`, 'the discard cost');
  if ((await t.prompt())?.kind === 'castCost') await t.act('payCost("Grizzly Bears")');
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Grab the Prize')`, 'Grab the Prize resolves');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiLife, s.ai2Life, s.ai3Life, s.playerHand.length], [38, 38, 38, 2], '2 damage to each opponent, two cards drawn');
  assert.ok(s.playerGraveyard.some(c => c.name === 'Grizzly Bears'), 'the Bears discarded');
  await shot('419-grab-the-prize');
  console.log('PASS 419a: Grab the Prize — the human discards Grizzly Bears, draws two, and each opponent takes 2.');

  // 419b — Reckless Handling: the human finds Sol Ring, discards it at
  // random (their only card), and each opponent takes 2.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Reckless Handling'], battlefield: [], mana: { R: 1, C: 1 }, library: ['Sol Ring', 'Island', 'Island', 'Island'] },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Reckless Handling")`);
  await t.progress(`p?.kind==='librarySearch'||!!s.isSearchingLibrary`, 'the search');
  await t.cdp.evaluate(`const c=[...document.querySelectorAll('.mtg-card-container')].find(e=>[...e.querySelectorAll('span')].some(n=>n.textContent.trim()==='Sol Ring'));if(!c)throw Error('Sol Ring unavailable');c.click();`);
  await t.cdp.until(`const b=[...document.querySelectorAll('button')].find(b=>/^Confirm Selection/.test(b.textContent.trim()));if(b&&!b.disabled){b.click();return true;}return false;`, 5000, 'the confirm');
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Sol Ring')`, 'the random discard');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiLife, s.ai2Life, s.ai3Life], [38, 38, 38], 'an artifact discarded: 2 damage to each opponent');
  await shot('419-reckless-handling');
  console.log('PASS 419b: Reckless Handling — the human finds Sol Ring, discards it at random, and each opponent takes 2.');

  // 420a — Ad Nauseam: the human reveals Grizzly Bears, repeats for Sol
  // Ring, and stops: two cards for 3 life.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Ad Nauseam'], battlefield: [], mana: { B: 2, C: 3 }, library: ['Grizzly Bears', 'Sol Ring', 'Island', 'Island'] },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Ad Nauseam")`);
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='adNauseam'`, 'the first repeat');
  s = await t.raw();
  assert.deepEqual([s.pendingResolutionChoice.labels, s.playerHand.map(c => c.name), s.playerLife], [['Repeat', 'Stop'], ['Grizzly Bears'], 38], 'Grizzly Bears for 2 life');
  await t.act('resolutionChoice(0)');
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='adNauseam'&&s.playerHand.length===2`, 'the second repeat');
  await shot('420-ad-nauseam');
  await t.act('resolutionChoice(1)');
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Ad Nauseam')`, 'Ad Nauseam resolves');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerHand.map(c => c.name).sort(), s.playerLife], [['Grizzly Bears', 'Sol Ring'], 37], 'two cards for 3 life');
  console.log('PASS 420a: Ad Nauseam — the human reveals Grizzly Bears, repeats for Sol Ring, and stops: two cards for 3 life.');

  // 420b — Grist, the Hunger Tide: the human's +1 mills Nantuko Husk, an
  // Insect, so it repeats; the Island stops it: two Insects, loyalty 5.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Grist, the Hunger Tide'], mana: {}, library: ['Nantuko Husk', 'Island', 'Island', 'Island'] },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>/Create a 1.1 black and green Insect/i.test(b.textContent));if(!b)throw Error('no +1 ability');b.click();return true;}if(!window.__chuckle.state.stack.length)window.__chuckle.do.activate("Grist, the Hunger Tide");return !!window.__chuckle.state.stack.length;`, 8000, "Grist's +1");
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.length===2`, 'the +1 resolves');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerBattlefield.filter(c => c.isToken && /Insect/.test(c.typeLine)).length, s.playerGraveyard.map(c => c.name), s.playerBattlefield.find(c => c.name === 'Grist, the Hunger Tide')?.counters?.loyalty],
    [2, ['Nantuko Husk', 'Island'], 5], 'two Insects, two cards milled, loyalty 5');
  await shot('420-grist');
  console.log('PASS 420b: Grist, the Hunger Tide — the +1 mills Nantuko Husk and repeats; the Island stops it: two Insects, loyalty 5.');

  // 421a — Twilight Prophet: with ten permanents the human has the city's
  // blessing; at their upkeep it reveals Hill Giant into their hand, each
  // opponent loses 4 and they gain 4.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Twilight Prophet', ...Array(9).fill('Island')], library: ['Hill Giant', ...Array(7).fill('Plains')] },
    { phase: 'untap', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate("window.__chuckle.do.nextStep();");
  await t.progress(`!s.stack.length&&s.playerLife===44`, 'the upkeep');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiLife, s.ai2Life, s.ai3Life], [36, 36, 36], 'each opponent loses 4');
  assert.ok(s.playerHand.some(c => c.name === 'Hill Giant'), 'Hill Giant revealed into the hand');
  await shot('421-twilight-prophet');
  console.log("PASS 421a: Twilight Prophet — with the city's blessing, the human's upkeep reveals Hill Giant: each opponent loses 4, the human gains 4.");

  // 421b — Defense of the Heart: AI controls three creatures; at the human's
  // upkeep it is sacrificed and they put Serra Angel and Hill Giant onto the
  // battlefield.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Defense of the Heart'], library: ['Serra Angel', 'Island', 'Hill Giant', 'Llanowar Elves', 'Plains', 'Plains'] },
    { phase: 'untap', ai: { ...t.base.ai, battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] } });
  await t.cdp.evaluate("window.__chuckle.do.nextStep();");
  await t.progress(`p?.kind==='librarySearch'||!!s.isSearchingLibrary`, 'the search');
  for (const name of ['Serra Angel', 'Hill Giant'])
    await t.cdp.evaluate(`const c=[...document.querySelectorAll('.mtg-card-container')].find(e=>[...e.querySelectorAll('span')].some(n=>n.textContent.trim()===${JSON.stringify(name)}));if(!c)throw Error('${name} unavailable');c.click();`);
  await shot('421-defense-of-the-heart');
  await t.cdp.until(`const b=[...document.querySelectorAll('button')].find(b=>/^Confirm Selection/.test(b.textContent.trim()));if(b&&!b.disabled){b.click();return true;}return false;`, 5000, 'the confirm');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Serra Angel')`, 'the creatures enter');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerBattlefield.map(c => c.name).sort(), s.playerGraveyard.map(c => c.name)], [['Hill Giant', 'Serra Angel'], ['Defense of the Heart']], 'sacrificed; two creatures found');
  console.log('PASS 421b: Defense of the Heart — AI controls three creatures; the human sacrifices it and puts Serra Angel and Hill Giant onto the battlefield.');

  // 422a — Kambal, Profiteering Mayor: the human's Hunted Horror makes AI
  // create two Centaurs; Kambal copies both, tapped, and the copies drain
  // each opponent 1 as one batch.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Hunted Horror'], battlefield: ['Kambal, Profiteering Mayor'], mana: { B: 2 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Hunted Horror")`);
  await t.progress(`p?.kind==='zoneTarget'||p?.kind==='targeting'||s.aiBattlefield.some(c=>c.isToken)`, 'the Horror\'s target');
  if ((await t.prompt())?.kind === 'zoneTarget') await t.act(`zoneTarget('AI','ai')`);
  else if ((await t.prompt())?.kind === 'targeting') await t.aimAt('AI', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.isToken).length===2&&s.playerLife===41`, 'the copies and the drain');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerBattlefield.filter(c => c.isToken).map(c => [c.name, c.tapped]), [['Centaur Token', true], ['Centaur Token', true]], 'two tapped Centaur copies');
  assert.deepEqual([s.aiLife, s.ai2Life, s.ai3Life], [39, 39, 39], 'one drain for the batch');
  await shot('422-kambal');
  console.log('PASS 422a: Kambal, Profiteering Mayor — AI creates two Centaurs; Kambal copies both, tapped, and drains each opponent 1 once.');

  // 422b — The Skullspore Nexus: the human's Day of Judgment destroys their
  // Grizzly Bears and Hill Giant; one 5/5 Fungus Dinosaur.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Day of Judgment'], battlefield: ['The Skullspore Nexus', 'Grizzly Bears', 'Hill Giant'], mana: { W: 2, C: 2 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Day of Judgment")`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>/Fungus Dinosaur/.test(c.typeLine||''))`, 'the Dinosaur');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerBattlefield.filter(c => /Fungus Dinosaur/.test(c.typeLine || '')).map(c => [c.power, c.toughness]), [[5, 5]], 'one 5/5 Fungus Dinosaur');
  await shot('422-skullspore-nexus');
  console.log('PASS 422b: The Skullspore Nexus — Day of Judgment destroys Grizzly Bears and Hill Giant; one 5/5 Fungus Dinosaur.');

  // 423a — Will of the Jeskai: the human chooses the renewal, discards their
  // Island and draws five.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Will of the Jeskai', 'Island'], battlefield: [], mana: { U: 1, R: 1, W: 1, C: 1 }, library: Array(10).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Will of the Jeskai")`);
  await t.progress(`p?.kind==='modalChoice'||!!document.querySelector('[role="dialog"]')`, 'the modes');
  await t.act('chooseModes(0)');
  await t.progress(`p?.kind==='chooseOne'&&/Will of the Jeskai/.test(p.source||'')`, 'the renewal question');
  await t.cdp.evaluate(`const p=window.__chuckle.do.prompt();const i=p.labels.findIndex(l=>/^Discard your hand \\(1\\) and draw 5 cards$/.test(l));if(i<0)throw Error('no renewal option: '+p.labels.join('|'));window.__chuckle.do.choose(i);`);
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Will of the Jeskai')`, 'Will resolves');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerHand.length, s.playerGraveyard.map(c => c.name).sort()], [5, ['Island', 'Will of the Jeskai']], 'the Island discarded, five drawn');
  await shot('423-will-of-the-jeskai');
  console.log('PASS 423a: Will of the Jeskai — the human discards their Island and draws five.');

  // 423b — Kwain, Itinerant Meddler: the human taps Kwain and draws; every
  // player who drew gains 1 life.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Kwain, Itinerant Meddler'], mana: {}, library: Array(10).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`activate("Kwain, Itinerant Meddler")`);
  await t.progress(`p?.kind==='chooseOne'&&/Kwain/.test(p.source||'')`, "Kwain's question");
  await t.cdp.evaluate(`const p=window.__chuckle.do.prompt();const i=p.labels.indexOf('Draw a card and gain 1 life');if(i<0)throw Error('no draw option: '+p.labels.join('|'));window.__chuckle.do.choose(i);`);
  await t.progress(`!s.stack.length&&!p&&s.playerLife===41`, 'the draws');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerHand.length, s.playerLife], [1, 41], 'a card and 1 life');
  assert.ok([s.aiLife, s.ai2Life, s.ai3Life].every(l => l === 41), 'each engine seat drew and gained 1');
  await shot('423-kwain');
  console.log('PASS 423b: Kwain, Itinerant Meddler — the human draws a card; every player who drew gains 1 life.');

  // 424a — Meren of Clan Nel Toth: with two experience counters, the human's
  // end step returns Grizzly Bears to the battlefield.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Meren of Clan Nel Toth'], graveyard: ['Hill Giant', 'Grizzly Bears'], library: Array(8).fill('Plains') },
    { phase: 'main2', playerCounters: { player: { experience: 2 } }, ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate("window.__chuckle.do.nextStep();");
  await t.progress(`p?.kind==='zoneTarget'`, "Meren's target");
  await t.act(`zoneTarget('Grizzly Bears')`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')`, 'the return');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerGraveyard.map(c => c.name), ['Hill Giant'], 'Hill Giant stays');
  await shot('424-meren');
  console.log('PASS 424a: Meren of Clan Nel Toth — with two experience counters, the end step returns Grizzly Bears to the battlefield.');

  // 424b — Faith & Grief: the human returns Sol Ring and Pacifism; the
  // Grizzly Bears is no legal target.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Ishgard, the Holy See // Faith & Grief'], battlefield: [], graveyard: ['Sol Ring', 'Pacifism', 'Grizzly Bears'], mana: { W: 2, C: 3 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Faith & Grief")`);
  await t.progress(`p?.kind==='zoneTarget'`, 'the first card');
  assert.ok(!(await t.prompt()).candidates.includes('Grizzly Bears'), 'no creature card is offered');
  await t.act(`zoneTarget('Sol Ring')`);
  await t.progress(`p?.kind==='zoneTarget'&&!p.candidates.includes('Sol Ring')`, 'the second card');
  await t.act(`zoneTarget('Pacifism')`);
  await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Pacifism')`, 'the return');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerHand.map(c => c.name).sort(), s.playerGraveyard.map(c => c.name)], [['Pacifism', 'Sol Ring'], ['Grizzly Bears']], 'both returned');
  await shot('424-faith-and-grief');
  console.log('PASS 424b: Faith & Grief — the human returns Sol Ring and Pacifism to their hand.');

  // 425a — Ugin, the Ineffable: the human's +1 exiles Hill Giant face down
  // and makes a Spirit; their Lightning Bolt kills the Spirit, and Hill
  // Giant goes to their hand.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: ['Ugin, the Ineffable'], mana: { R: 1 }, library: ['Hill Giant', ...Array(7).fill('Plains')] },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>/Exile the top card of your library face down/i.test(b.textContent));if(!b)throw Error('no +1 ability');b.click();return true;}if(!window.__chuckle.state.stack.length)window.__chuckle.do.activate("Ugin, the Ineffable");return !!window.__chuckle.state.stack.length;`, 8000, "Ugin's +1");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&/Spirit/.test(c.typeLine||''))`, 'the Spirit');
  s = await t.raw();
  assert.ok(s.playerExile.some(c => c.name === 'Hill Giant' && c.faceDown), 'Hill Giant exiled face down');
  await shot('425-ugin-spirit');
  await t.act(`cast("Lightning Bolt")`);
  await t.progress(`p?.kind==='targeting'||p?.kind==='zoneTarget'`, "the Bolt's target");
  if ((await t.prompt())?.kind === 'zoneTarget') await t.act(`zoneTarget('Spirit Token')`);
  else await t.aimAt('Spirit Token', 'player');
  await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Hill Giant')`, 'Hill Giant to hand');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.playerBattlefield.some(c => c.isToken), 'the Spirit is gone');
  console.log('PASS 425a: Ugin, the Ineffable — the +1 exiles Hill Giant face down and makes a Spirit; when it dies, Hill Giant goes to hand.');

  // 426a — Smuggler's Share: the human's Vision Skeins makes every player
  // draw two; at the human's end step Smuggler's Share draws them a card for
  // each of the three opponents who drew two.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Vision Skeins'], battlefield: ["Smuggler's Share"], mana: { U: 1, C: 1 }, library: Array(12).fill('Plains') },
    { phase: 'main2', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Vision Skeins")`);
  await t.progress(`!s.stack.length&&!p&&s.playerHand.length===2`, 'the draws');
  await t.cdp.evaluate("window.__chuckle.do.nextStep();");
  await t.progress(`!s.stack.length&&!p&&s.playerHand.length===5`, "Smuggler's Share");
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.playerBattlefield.some(c => c.isToken), 'no Treasure: no opponent had two lands enter');
  await shot('426-smugglers-share');
  console.log("PASS 426a: Smuggler's Share — every opponent drew two this turn; the human's end step draws them three cards.");

  // 427a — Agitator Ant: at the human's end step they put two counters on
  // their Hill Giant; AI puts two on its Grizzly Bears, which is goaded.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Agitator Ant', 'Hill Giant'], library: Array(8).fill('Plains') },
    { phase: 'main2', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'] } });
  await t.cdp.evaluate("window.__chuckle.do.nextStep();");
  await t.progress(`s.pendingResolutionChoice?.kind==='cards'&&/Agitator Ant/.test(s.pendingResolutionChoice.sourceCardName||'')`, "the Ant's question");
  await shot('427-agitator-ant');
  await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([q.cards.find(c=>c.name==='Hill Giant').instanceId]);return true;`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant'&&(c.counters||{})['+1/+1']===2)`, 'the counters');
  s = await t.raw(); t.noFallback(s);
  const antBears = s.aiBattlefield.find(c => c.name === 'Grizzly Bears');
  assert.deepEqual([antBears?.counters?.['+1/+1'], (antBears?.goads || []).map(g => g.controller)], [2, ['player']], 'AI\'s Bears: two counters, goaded by the human');
  console.log('PASS 427a: Agitator Ant — the human puts two counters on Hill Giant; AI puts two on its Grizzly Bears, which is goaded.');

  // 428a — Run Away Together: the human aims at AI's Hill Giant; a second of
  // AI's creatures is refused; their own Grizzly Bears is the other target.
  // Both go back to their owners' hands.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Run Away Together'], battlefield: ['Grizzly Bears'], mana: { U: 1, C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant', 'Serra Angel'] } });
  await t.act(`cast("Run Away Together")`);
  await t.aimAt('Hill Giant', 'ai');
  await t.act(`target("Serra Angel","ai")`);
  s = await t.raw();
  assert.ok(s.aiBattlefield.some(c => c.name === 'Serra Angel') && s.stack.length === 0, 'a second of AI\'s creatures is refused');
  await shot('428-run-away-together');
  await t.act(`target("Grizzly Bears","player")`);
  await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Grizzly Bears')`, 'the bounce');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiHand.some(c => c.name === 'Hill Giant'), s.aiBattlefield.map(c => c.name)], [true, ['Serra Angel']], 'Hill Giant to its owner\'s hand');
  console.log('PASS 428a: Run Away Together — the human returns AI\'s Hill Giant and their own Grizzly Bears; a second AI creature is refused.');

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
