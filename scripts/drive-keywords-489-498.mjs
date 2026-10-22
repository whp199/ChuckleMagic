// The top-5,000 dead rows through the table (EDHREC clusters 489–498).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster489';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-489-498', fixtures: ['edhrec-pain-489', 'edhrec-hatcher-490', 'edhrec-felothar-491', 'edhrec-omnath-492', 'edhrec-pemmin-493', 'edhrec-sisay-494', 'edhrec-raptor-495', 'edhrec-meteorite-496', 'edhrec-garruk-497', 'edhrec-nesting-498'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 489a — Pain for All: the human enchants their Craw Wurm, which deals 6
  // to AI; the Wurm is not among the targets offered.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Pain for All'], battlefield: ['Craw Wurm'], mana: { R: 3 }, library: Array(8).fill('Mountain') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'] } });
  await t.act("cast('Pain for All')");
  await t.aimAt('Craw Wurm', 'player');
  await t.progress(`p?.kind==='chooseOne'&&/Pain for All/.test(p.source||'')`, 'the damage target');
  { const labels = (await t.prompt()).labels;
    assert.ok(!labels.some(l => /Craw Wurm/.test(l)), 'the Wurm is not a target: ' + labels.join('|'));
    assert.ok(labels.some(l => /Grizzly Bears/.test(l)), 'the Bears is a target'); }
  await shot('489-pain-for-all');
  await t.cdp.evaluate('window.__chuckle.do.choose(0);');
  await t.progress(`!s.stack.length&&!p`, 'the damage');
  s = await t.raw(); t.noFallback(s);
  assert.equal([s.aiLife, s.ai2Life, s.ai3Life].filter(l => l === 34).length, 1, 'an opponent takes 6');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Pain for All')?.attachedTo, s.playerBattlefield.find(c => c.name === 'Craw Wurm').instanceId, 'Pain for All enchants the Wurm');
  console.log('PASS 489a: Pain for All — the human enchants Craw Wurm, which deals 6 to an opponent; the Wurm itself is not offered as a target.');

  // 490a — Palani's Hatcher: the human casts it (two Eggs), and at the
  // beginning of combat sacrifices an Egg for a 3/3 Dinosaur.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Palani's Hatcher"], battlefield: [], mana: { R: 1, G: 1, C: 3 }, library: Array(8).fill('Forest') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Palani's Hatcher")`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>/Egg/.test(c.name)).length===2`, 'the two Eggs');
  await t.cdp.evaluate('window.__chuckle.do.nextStep();');
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.playerBattlefield.some(c=>c.name==='Dinosaur Token')&&!s.stack.length)return true;const f=s.playerBattlefield.find(c=>/Egg/.test(c.name));const el=f&&document.getElementById('cost-pick-'+f.instanceId);if(el&&!el.dataset.picked){el.click();el.dataset.picked='1';return false;}const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 20000, 'the Dinosaur');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerBattlefield.map(c => c.name).sort(), ['Dinosaur Egg Token', 'Dinosaur Token', "Palani's Hatcher"], 'an Egg for a Dinosaur');
  await shot('490-palanis-hatcher');
  console.log("PASS 490a: Palani's Hatcher — at the beginning of combat the human sacrifices an Egg for a 3/3 Dinosaur.");

  // 491a — Felothar the Steadfast: the human pays {3}, taps it and sacrifices
  // Grizzly Bears, draws two (its toughness) and discards two (its power).
  await t.act('holdAi(true)');
  await t.load({ hand: ['Plains'], battlefield: ['Felothar the Steadfast', 'Grizzly Bears'], mana: { C: 3 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("activate('Felothar the Steadfast')");
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.pendingDiscardRequest)return true;const f=s.playerBattlefield.find(c=>c.name==='Grizzly Bears');const el=f&&document.getElementById('cost-pick-'+f.instanceId);if(el&&!el.dataset.picked){el.click();el.dataset.picked='1';return false;}const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 20000, 'the discard');
  s = await t.raw();
  assert.deepEqual([s.playerHand.length, s.pendingDiscardRequest.count], [3, 2], 'two drawn, two to discard');
  await shot('491-felothar');
  await t.act("discard('Island','Island')");
  await t.progress(`!s.stack.length&&!p&&!s.pendingDiscardRequest`, 'the discard');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerHand.map(c => c.name), s.playerGraveyard.map(c => c.name).sort()], [['Plains'], ['Grizzly Bears', 'Island', 'Island']], 'the Plains kept');
  console.log('PASS 491a: Felothar the Steadfast — sacrificing Grizzly Bears, the human draws two and discards two.');

  // 492a — Omnath, Locus of Mana: with three green mana floating the human's
  // 1/1 shows 4/4, and still does after the step ends.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Omnath, Locus of Mana'], mana: { G: 3 }, library: Array(8).fill('Forest') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  const omnathShows = () => t.cdp.evaluate(`const c=[...document.querySelectorAll('.mtg-card-container')].find(e=>e.textContent.includes('Omnath, Locus of Mana')&&!e.closest('[role=dialog]'));return c?(c.textContent.match(/(\\d+)\\/(\\d+)/)||[])[0]||null:null;`);
  await t.sleep(300);
  assert.equal(await omnathShows(), '4/4', 'three green mana: 4/4');
  await shot('492-omnath');
  await t.cdp.evaluate('window.__chuckle.do.nextStep();');
  await t.progress(`s.currentPhase!=='main1'`, 'the next step');
  await t.sleep(300);
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerManaPool.G, await omnathShows()], [3, '4/4'], 'the green mana stays, and Omnath with it');
  console.log('PASS 492a: Omnath, Locus of Mana — three green mana floating make it 4/4, through the end of the step.');

  // 493a — Pemmin's Aura on Grizzly Bears: the human pays {1} and chooses
  // -1/+1; the Bears are 1/3.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Grizzly Bears', { name: "Pemmin's Aura", attachedToName: 'Grizzly Bears' }], mana: { C: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`activate("Pemmin's Aura")`);
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>/\\+1\\/-1 or -1\\/\\+1/.test(b.textContent));if(!b)throw Error('no pump ability');b.click();return false;}if(p?.kind==='chooseOne'&&/Pemmin/.test(p.source||''))return true;const s=window.__chuckle.state;if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 20000, 'the pump choice');
  await shot('493-pemmins-aura');
  await t.cdp.evaluate(`const p=window.__chuckle.do.prompt();const i=p.labels.indexOf('-1/+1');if(i<0)throw Error('no -1/+1: '+p.labels.join('|'));window.__chuckle.do.choose(i);`);
  await t.progress(`!s.stack.length&&!p`, 'the pump');
  s = await t.raw(); t.noFallback(s);
  { const bears = s.playerBattlefield.find(c => c.name === 'Grizzly Bears');
    assert.deepEqual([Number(bears.tempPower) || 0, Number(bears.tempToughness) || 0], [-1, 1], 'the Bears get -1/+1'); }
  console.log("PASS 493a: Pemmin's Aura — the human pays {1} and chooses -1/+1 for the enchanted Grizzly Bears.");

  // 494a — Sisay, Weatherlight Captain beside Isamaru (white) and Ragavan
  // (red) is 4/4; the human pays {W}{U}{B}{R}{G} and finds Thalia, Guardian of
  // Thraben (mana value 2), Emrakul not offered.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Sisay, Weatherlight Captain', 'Isamaru, Hound of Konda', 'Ragavan, Nimble Pilferer'], mana: { W: 1, U: 1, B: 1, R: 1, G: 1 },
    library: ['Emrakul, the Aeons Torn', 'Thalia, Guardian of Thraben', 'Grizzly Bears', ...Array(5).fill('Island')] },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`activate("Sisay, Weatherlight Captain")`);
  await t.progress(`p?.kind==='librarySearch'`, 'the search');
  await shot('494-sisay');
  assert.equal(await t.cdp.evaluate(`return [...document.querySelectorAll('.mtg-card-container')].some(e=>/Emrakul/.test(e.textContent));`), false, 'Emrakul is not offered');
  await t.cdp.evaluate(`const c=[...document.querySelectorAll('.mtg-card-container')].find(e=>[...e.querySelectorAll('span')].some(n=>n.textContent.trim()==='Thalia, Guardian of Thraben'));if(!c)throw Error('Thalia unavailable');c.click();`);
  await t.sleep(200);
  await t.cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>/Confirm Selection \\(1 card\\)/.test(b.textContent));if(!b||b.disabled)throw Error('no confirm');b.click();`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Thalia, Guardian of Thraben')`, 'Thalia');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerLibrary.some(c => c.name === 'Emrakul, the Aeons Torn'), 'Emrakul stays in the library');
  console.log('PASS 494a: Sisay, Weatherlight Captain — at 4/4 the human finds Thalia, Guardian of Thraben; Emrakul is not offered.');

  // 495a — Marauding Raptor: the human casts Colossal Dreadmaw for {1} less;
  // the Raptor deals it 2 damage and gets +2/+0.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Colossal Dreadmaw'], battlefield: ['Marauding Raptor'], mana: { G: 5 }, library: Array(8).fill('Forest') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Colossal Dreadmaw')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Colossal Dreadmaw')`, 'the Dreadmaw');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Colossal Dreadmaw').damageMarked, Number(s.playerBattlefield.find(c => c.name === 'Marauding Raptor').tempPower) || 0, s.playerManaPool.G], [2, 2, 0],
    'the Dreadmaw takes 2, the Raptor gets +2/+0, five green paid');
  await shot('495-marauding-raptor');
  console.log('PASS 495a: Marauding Raptor — the human casts Colossal Dreadmaw for {1} less; it takes 2 damage and the Raptor gets +2/+0.');

  // 496a — Roxanne, Starfall Savant: the human casts it; a tapped Meteorite
  // enters and deals 2 damage to the target the human chooses.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Roxanne, Starfall Savant'], battlefield: [], mana: { R: 1, G: 1, C: 3 }, library: Array(8).fill('Forest') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Roxanne, Starfall Savant')");
  await t.progress(`p?.kind==='zoneTarget'&&/Meteorite/.test(p.card||'')`, "the Meteorite's target");
  assert.ok(!(await t.prompt()).candidates.includes('Meteorite'), 'the Meteorite is not its own target');
  await shot('496-meteorite');
  await t.aimAt('AI', 'ai');
  await t.progress(`!s.stack.length&&!p`, 'the damage');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiLife, 38, 'AI takes 2');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Meteorite')?.tapped, true, 'the Meteorite entered tapped');
  console.log('PASS 496a: Roxanne, Starfall Savant — a tapped Meteorite enters and deals 2 damage to AI, the target the human chose.');

  // 497a — Garruk, Cursed Huntsman: the human's 0 makes two Wolves; AI's
  // Lightning Bolt kills one, and Garruk gains a loyalty counter.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Garruk, Cursed Huntsman', counters: { loyalty: 5 } }], library: Array(8).fill('Forest') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Mountain'], hand: ['Lightning Bolt'] } });
  await t.act(`activate("Garruk, Cursed Huntsman")`);
  await t.cdp.until(`const p=window.__chuckle.do.prompt(),s=window.__chuckle.state;if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>/Create two 2\\/2/.test(b.textContent));if(!b)throw Error('no 0 ability');b.click();return false;}if(s.playerBattlefield.filter(c=>/Wolf/.test(c.name)).length===2&&!s.stack.length)return true;if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 20000, 'the Wolves');
  { const st = await t.raw(); const wolf = st.playerBattlefield.find(c => /Wolf/.test(c.name));
    await t.act(`aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(st.aiHand[0].instanceId)},targetCardId:${JSON.stringify(wolf.instanceId)}}])`); }
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>/Wolf/.test(c.name)).length===1`, 'the Wolf dies');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => /^Garruk/.test(c.name)).counters.loyalty, 6, 'Garruk gains a loyalty counter');
  await shot('497-garruk');
  console.log("PASS 497a: Garruk, Cursed Huntsman — a Wolf from its 0 dies to AI's Lightning Bolt, and Garruk gains a loyalty counter.");

  // 498a — Nesting Dragon: the human plays a Mountain and gets a Dragon Egg;
  // AI's Lightning Bolt kills the Egg, and a 2/2 flying Dragon hatches.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Mountain'], battlefield: ['Nesting Dragon'], library: Array(8).fill('Mountain') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Mountain'], hand: ['Lightning Bolt'] } });
  await t.act('playLand("Mountain")');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Dragon Egg Token')`, 'the Egg');
  { const st = await t.raw(); const egg = st.playerBattlefield.find(c => c.name === 'Dragon Egg Token');
    await t.act(`aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(st.aiHand[0].instanceId)},targetCardId:${JSON.stringify(egg.instanceId)}}])`); }
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Dragon Token')`, 'the Dragon');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.playerBattlefield.some(c => c.name === 'Dragon Egg Token'), 'the Egg is gone');
  await shot('498-nesting-dragon');
  console.log("PASS 498a: Nesting Dragon — the human's Mountain makes a Dragon Egg; it dies to AI's Lightning Bolt and a 2/2 flying Dragon hatches.");

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
