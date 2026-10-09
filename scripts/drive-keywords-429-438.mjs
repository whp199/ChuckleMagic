// The top-5,000 dead rows through the table (EDHREC clusters 429–438).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster429';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-429-438', fixtures: ['edhrec-counters-429', 'edhrec-obliterator-430', 'edhrec-bidding-431', 'edhrec-distinct-432', 'edhrec-mana-taps-433', 'edhrec-wedding-434', 'edhrec-nissa-435', 'edhrec-rakdos-436', 'edhrec-zul-437', 'edhrec-swarmyard-438'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 429a — All Will Be One: the human's Battlegrowth puts a +1/+1 counter on
  // their Grizzly Bears, and All Will Be One deals 1 damage to AI's Hill
  // Giant; their own creatures and face are not offered.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Battlegrowth'], battlefield: ['All Will Be One', 'Grizzly Bears'], mana: { G: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await t.act(`cast("Battlegrowth")`);
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`p?.kind==='chooseOne'&&/All Will Be One/.test(p.source||'')`, 'the damage target');
  const options = (await t.prompt()).labels;
  assert.ok(!options.some(l => /Grizzly Bears|yourself/.test(l)), 'only the opposition is offered');
  await shot('429-all-will-be-one');
  await t.cdp.evaluate(`const p=window.__chuckle.do.prompt();const i=p.labels.findIndex(l=>/Hill Giant/.test(l));if(i<0)throw Error('no Giant: '+p.labels.join('|'));window.__chuckle.do.choose(i);`);
  await t.progress(`!s.stack.length&&!p&&s.aiBattlefield.some(c=>c.name==='Hill Giant'&&c.damageMarked===1)`, 'the damage');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Grizzly Bears')?.counters?.['+1/+1'], 1, 'the counter on the Bears');
  console.log('PASS 429a: All Will Be One — the human\'s Battlegrowth counter deals 1 damage to AI\'s Hill Giant; only the opposition is offered.');

  // 430a — Phyrexian Obliterator (AI's): the human's Lightning Bolt deals 3
  // damage to it, and the human sacrifices three permanents of their choice.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: ['Grizzly Bears', 'Hill Giant', 'Island', 'Mountain', 'Plains'], mana: { R: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Phyrexian Obliterator'] } });
  await t.act(`cast("Lightning Bolt")`);
  await t.aimAt('Phyrexian Obliterator', 'ai');
  await t.progress(`p?.kind==='keepSacrifice'||p?.kind==='resolutionChoice'||!!s.pendingKeepSacrifice`, 'the sacrifice');
  await shot('430-phyrexian-obliterator');
  if ((await t.prompt())?.kind === 'resolutionChoice') await t.cdp.evaluate(`const p=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice(p.cards.filter(c=>['Island','Mountain','Plains'].includes(c.name)).map(c=>c.instanceId));`);
  else await t.act("keepCreatures('Island','Mountain','Plains')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.length===2`, 'the sacrifices');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerBattlefield.map(c => c.name).sort(), ['Grizzly Bears', 'Hill Giant'], 'three lands sacrificed');
  console.log("PASS 430a: Phyrexian Obliterator — the human's Lightning Bolt deals it 3, and the human sacrifices three permanents.");

  // 431a — Patriarch's Bidding: the human names Giant and AI names Goblin;
  // the human's Hill Giant and AI's Goblin Guide return, the Bears stay.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Patriarch's Bidding"], battlefield: [], graveyard: ['Hill Giant', 'Grizzly Bears'], mana: { B: 2, C: 3 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [], graveyard: ['Goblin Guide'] } });
  await t.act(`cast("Patriarch's Bidding")`);
  await t.progress(`p?.kind==='chooseOne'&&/Patriarch/.test(p.source||'')`, 'the creature type');
  await shot('431-patriarchs-bidding');
  await t.cdp.evaluate(`const p=window.__chuckle.do.prompt();const i=p.labels.indexOf('Giant');if(i<0)throw Error('no Giant');window.__chuckle.do.choose(i);`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant')`, 'the returns');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerGraveyard.map(c => c.name).sort(), s.aiBattlefield.map(c => c.name)], [['Grizzly Bears', "Patriarch's Bidding"], ['Goblin Guide']], 'the Bears stay; AI\'s Goblin returns');
  console.log("PASS 431a: Patriarch's Bidding — the human names Giant and AI names Goblin; Hill Giant and Goblin Guide return.");

  // 432a — Eerie Ultimatum: the human returns one Grizzly Bears and Hill
  // Giant; their Lightning Bolt is not offered.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Eerie Ultimatum'], battlefield: [], graveyard: ['Grizzly Bears', 'Grizzly Bears', 'Hill Giant', 'Lightning Bolt'], mana: { W: 2, B: 3, G: 2 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Eerie Ultimatum")`);
  await t.progress(`s.pendingResolutionChoice?.kind==='cards'&&/Eerie Ultimatum/.test(s.pendingResolutionChoice.sourceCardName||'')`, 'the pick');
  s = await t.raw();
  assert.ok(!s.pendingResolutionChoice.cards.some(c => c.name === 'Lightning Bolt'), 'no instant offered');
  await shot('432-eerie-ultimatum');
  await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;const bears=q.cards.find(c=>c.name==='Grizzly Bears'),giant=q.cards.find(c=>c.name==='Hill Giant');window.__chuckle.do.resolutionChoice([bears.instanceId,giant.instanceId]);return true;`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant')`, 'the returns');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerBattlefield.map(c => c.name).sort(), ['Grizzly Bears', 'Hill Giant'], 'one Bears and the Giant');
  console.log('PASS 432a: Eerie Ultimatum — the human returns one Grizzly Bears and Hill Giant; Lightning Bolt is not offered.');

  // 433a — Vorinclex, Voice of Hunger (AI's): the human taps their two
  // Forests to cast Grizzly Bears; neither untaps during their next untap step.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Grizzly Bears'], battlefield: ['Forest', 'Forest'], mana: {}, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Vorinclex, Voice of Hunger'] } });
  await t.act(`cast("Grizzly Bears")`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')&&s.playerBattlefield.filter(c=>c.name==='Forest').every(c=>c.skipNextUntap)`, 'the locks');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerBattlefield.filter(c => c.name === 'Forest').map(c => [c.tapped, c.skipNextUntap]), [[true, true], [true, true]], 'both Forests locked');
  await shot('433-vorinclex');
  console.log("PASS 433a: Vorinclex, Voice of Hunger — the human's two Forests tapped for Grizzly Bears don't untap during their next untap step.");

  // 434a — Wedding Ring: on AI's turn the human's Swords to Plowshares exiles
  // AI's Hill Giant; AI, married, gains 3 life, and so does the human.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Swords to Plowshares'], battlefield: ['Wedding Ring'], mana: { W: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: ['Wedding Ring', 'Hill Giant'] } });
  await t.act(`cast("Swords to Plowshares")`);
  await t.aimAt('Hill Giant', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiExile.some(c=>c.name==='Hill Giant')&&s.playerLife===43`, 'the shared life');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiLife, s.playerLife], [43, 43], 'AI gains 3; the human gains that much');
  await shot('434-wedding-ring');
  console.log("PASS 434a: Wedding Ring — on AI's turn AI gains 3 life from Swords to Plowshares, and the human gains that much.");

  // 435a — Nissa, Who Shakes the World: the human's +1 on their tapped Forest
  // untaps it, and it becomes a 3/3 Elemental creature land.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Nissa, Who Shakes the World', { name: 'Forest', tapped: true }], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>/Put three [+]1[/][+]1 counters/i.test(b.textContent));if(!b)throw Error('no +1 ability');b.click();return true;}if(!window.__chuckle.state.stack.length&&!window.__chuckleFlags?.targeting)window.__chuckle.do.activate("Nissa, Who Shakes the World");return !!window.__chuckle.state.stack.length||!!window.__chuckleFlags?.targeting||p?.kind==='targeting'||p?.kind==='zoneTarget';`, 8000, "Nissa's +1");
  if (!(await t.raw()).stack.length) await t.aimAt('Forest', 'player');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Forest'&&!c.tapped&&(c.counters||{})['+1/+1']===3)`, 'the Elemental');
  s = await t.raw(); t.noFallback(s);
  const forest = s.playerBattlefield.find(c => c.name === 'Forest');
  assert.ok(/Creature/.test(forest.typeLine) && /Elemental/.test(forest.typeLine) && (forest.permanentKeywords || []).includes('vigilance'), 'a vigilant Elemental creature land');
  await shot('435-nissa');
  console.log('PASS 435a: Nissa, Who Shakes the World — the +1 untaps the Forest, and it becomes a 3/3 Elemental creature land with vigilance and haste.');

  // 436a — Rakdos, Lord of Riots: refused while no opponent has lost life;
  // after the human's Lightning Bolt hits AI, it is cast.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Rakdos, Lord of Riots', 'Lightning Bolt'], battlefield: [], mana: { B: 2, R: 3 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Rakdos, Lord of Riots")`);
  s = await t.raw();
  assert.ok(s.playerHand.some(c => c.name === 'Rakdos, Lord of Riots') && !s.stack.length, 'refused before any opponent lost life');
  await t.act(`cast("Lightning Bolt")`);
  await t.aimAt('AI', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiLife===37`, 'the Bolt');
  await t.act(`cast("Rakdos, Lord of Riots")`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Rakdos, Lord of Riots')`, 'Rakdos');
  s = await t.raw(); t.noFallback(s);
  await shot('436-rakdos');
  console.log('PASS 436a: Rakdos, Lord of Riots — refused until AI loses life to Lightning Bolt; then cast.');

  // 437a — Zul Ashur, Lich Lord: the human taps it, picks Diregraf Ghoul (the
  // Grizzly Bears is not offered) and casts the Ghoul from their graveyard.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Zul Ashur, Lich Lord'], graveyard: ['Grizzly Bears', 'Diregraf Ghoul'], mana: { B: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`activate("Zul Ashur, Lich Lord")`);
  await t.progress(`p?.kind==='cardPick'||!!s.pendingCardPick`, 'the graveyard pick');
  await shot('437-zul-ashur');
  await t.act(`pickCards('Diregraf Ghoul')`);
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Diregraf Ghoul'&&c.castPermission)`, 'the window');
  await t.act(`cast("Diregraf Ghoul")`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Diregraf Ghoul')`, 'the Ghoul');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerGraveyard.map(c => c.name), ['Grizzly Bears'], 'the Bears stays');
  console.log('PASS 437a: Zul Ashur, Lich Lord — the human picks Diregraf Ghoul and casts it from their graveyard.');

  // 438a — Swarmyard Massacre: with their Giant Spider and the two new
  // Squirrels, AI's Hill Giant and Grizzly Bears get -3/-3 and die.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Swarmyard Massacre'], battlefield: ['Giant Spider'], mana: { B: 2, C: 3 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant', 'Grizzly Bears'] } });
  await t.act(`cast("Swarmyard Massacre")`);
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Hill Giant')`, 'the massacre');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiBattlefield.length, s.playerBattlefield.map(c => c.name).sort()], [0, ['Giant Spider', 'Squirrel Token', 'Squirrel Token']], 'AI\'s creatures die; the Spider and Squirrels stay');
  await shot('438-swarmyard-massacre');
  console.log("PASS 438a: Swarmyard Massacre — with Giant Spider and two Squirrels, AI's Hill Giant and Grizzly Bears get -3/-3 and die.");

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
