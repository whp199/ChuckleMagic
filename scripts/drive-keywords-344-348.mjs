// The top-5,000 dead rows through the table (EDHREC clusters 344–348).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster344';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-344-348', fixtures: ['edhrec-manlands-344', 'edhrec-copies-345', 'edhrec-players-346', 'edhrec-hands-347', 'edhrec-abilities-348'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const pickAbility = async (name, pattern, label) => {
  await t.cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return !!window.__chuckle.state.stack.length||p?.kind==='zoneTarget'||p?.kind==='resolutionChoice';const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>${pattern}.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, label);
};
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 344a — Raging Ravine: the human animates it at the beginning of combat
  // and attacks with it; it gets a +1/+1 counter.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Raging Ravine', 'Mountain', 'Forest', 'Mountain', 'Forest'], library: Array(8).fill('Plains') },
    { phase: 'beginCombat', ai: { ...t.base.ai, battlefield: [] } });
  await pickAbility('Raging Ravine', '/becomes a 3\\/3/i', 'the animation');
  await t.progress(`!s.stack.length&&!p&&/Creature/.test(s.playerBattlefield.find(c=>c.name==='Raging Ravine')?.typeLine||'')`, 'the animation');
  await t.cdp.evaluate("window.__chuckle.do.nextStep();");
  await t.progress(`s.currentPhase==='declareAttackers'`, 'declare attackers');
  await t.act("attack('Raging Ravine','ai')");
  await t.progress(`(s.playerBattlefield.find(c=>c.name==='Raging Ravine')?.counters?.['+1/+1']||0)===1`, 'the counter');
  await shot('344-ravine');
  s = await t.raw(); t.noFallback(s);
  console.log('PASS 344a: Raging Ravine — the human animates it and attacks; it gets a +1/+1 counter.');

  // 344b — Allosaurus Shepherd: the human's Llanowar Elves become a 5/5
  // Dinosaur until end of turn.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Allosaurus Shepherd', 'Llanowar Elves'], mana: { G: 2, C: 4 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await pickAbility('Allosaurus Shepherd', '/base power and toughness 5\\/5/i', 'the Elves');
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Llanowar Elves')?.tempCharacteristics||[]).some(e=>e.power===5)`, 'the 5/5');
  s = await t.raw(); t.noFallback(s);
  assert.ok((s.playerBattlefield.find(c => c.name === 'Llanowar Elves').tempCharacteristics || []).some(e => (e.addCreatureSubtypes || []).includes('Dinosaur')), 'a Dinosaur');
  await shot('344-allosaurus');
  console.log('PASS 344b: Allosaurus Shepherd — the human\'s Llanowar Elves become a 5/5 Dinosaur until end of turn.');

  // 345a — Irma, Part-Time Mutant: at the human's beginning of combat she
  // becomes a copy of their Hill Giant, keeps her name and gets a counter.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Irma, Part-Time Mutant', 'Hill Giant'], library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.cdp.evaluate("window.__chuckle.do.nextStep();");
  await t.progress(`!!window.__chuckleFlags?.targeting||p?.kind==='targeting'||p?.kind==='zoneTarget'`, 'the copy target');
  await shot('345-irma');
  await t.aimAt('Hill Giant', 'player');
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Irma, Part-Time Mutant')?.counters?.['+1/+1']||0)===1`, 'the copy and counter');
  s = await t.raw(); t.noFallback(s);
  assert.equal(Number(s.playerBattlefield.find(c => c.name === 'Irma, Part-Time Mutant').power), 3, "Hill Giant's power");
  console.log("PASS 345a: Irma, Part-Time Mutant — at the human's beginning of combat she becomes a copy of their Hill Giant, keeps her name and gets a +1/+1 counter.");

  // 345b — Sunfrill Imitator: as it attacks, the human makes it a copy of
  // their Colossal Dreadmaw that keeps its name.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Sunfrill Imitator', 'Colossal Dreadmaw'], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("attack('Sunfrill Imitator','ai')");
  await t.progress(`!!window.__chuckleFlags?.targeting||p?.kind==='targeting'||p?.kind==='zoneTarget'`, 'the Dinosaur');
  await t.aimAt('Colossal Dreadmaw', 'player');
  await t.progress(`!s.stack.length&&Number(s.playerBattlefield.find(c=>c.name==='Sunfrill Imitator')?.power)===6`, 'the copy');
  await shot('345-sunfrill');
  s = await t.raw(); t.noFallback(s);
  console.log('PASS 345b: Sunfrill Imitator — as it attacks, the human makes it a copy of their Colossal Dreadmaw that keeps its name.');

  // 346a — Call the Coppercoats: the human aims it at the AI and AI2, pays
  // strive's {1}{W} for the second, and makes a Soldier for each of their
  // three creatures.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Call the Coppercoats'], battlefield: [], mana: { W: 2, C: 3 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears', 'Hill Giant'] }, ai2: { ...t.base.ai2, battlefield: ['Llanowar Elves'] }, ai3: { ...t.base.ai3, battlefield: [] } });
  await t.act("cast('Call the Coppercoats')");
  await t.progress(`p?.kind==='zoneTarget'`, 'the opponents');
  const offeredSeats = await t.cdp.evaluate(`return window.__chuckle.do.prompt().candidates.map(c=>c.name);`);
  assert.ok(!offeredSeats.includes('PLAYER'), 'only opponents are offered');
  await shot('346-coppercoats');
  await t.act("zoneTargets('AI','AI2')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.isToken&&/Soldier/.test(c.name)).length===3`, 'the Soldiers');
  s = await t.raw(); t.noFallback(s);
  assert.equal(Object.values(s.playerManaPool || {}).filter(v => typeof v === 'number').reduce((a, b) => a + b, 0), 0, 'strive paid the whole pool');
  console.log('PASS 346a: Call the Coppercoats — the human aims it at the AI and AI2, pays strive, and makes three Soldiers.');

  // 346b — Scheming Symmetry: the human aims it at themselves and the AI,
  // and puts their Hill Giant on top of their library.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Scheming Symmetry'], battlefield: [], mana: { B: 1 }, library: ['Plains', 'Plains', 'Hill Giant', 'Plains', 'Plains'] }, { phase: 'main1' });
  await t.act("cast('Scheming Symmetry')");
  await t.progress(`p?.kind==='zoneTarget'`, 'the two players');
  await t.act("zoneTargets('PLAYER','AI')");
  await t.progress(`p?.kind==='resolutionChoice'&&/Scheming Symmetry/.test(p.sourceCardName||'')`, 'the search');
  await shot('346-scheming');
  await t.cdp.evaluate(`const p=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([p.cards.find(c=>c.name==='Hill Giant').instanceId]);`);
  await t.progress(`!s.stack.length&&!p&&s.playerLibrary[0]?.name==='Hill Giant'`, 'the top card');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.logHistory.some(l => /AI searches their library and puts a card on top/.test(l)), 'the AI found a card for its top too');
  console.log('PASS 346b: Scheming Symmetry — the human aims it at themselves and the AI, and puts their Hill Giant on top.');

  // 347a — Duress: the human casts it at the AI, sees its revealed hand and
  // takes Divination; the AI keeps its creature and land.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Duress'], battlefield: [], mana: { B: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, hand: ['Divination', 'Hill Giant', 'Swamp'] } });
  await t.act("cast('Duress')");
  // Only opponents are offered, so the AI is the first of them.
  await t.aimAt('AI', 'ai', 0);
  await t.progress(`p?.kind==='resolutionChoice'&&/Duress/.test(p.sourceCardName||'')`, 'the pick');
  const offeredCards = await t.cdp.evaluate(`return window.__chuckle.state.pendingResolutionChoice.cards.map(c=>c.name).sort();`);
  assert.deepEqual(offeredCards, ['Divination'], 'only a noncreature, nonland card is offered');
  await shot('347-duress');
  await t.cdp.evaluate(`const p=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([p.cards[0].instanceId]);`);
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Divination')`, 'the discard');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.aiHand.map(c => c.name).sort(), ['Hill Giant', 'Swamp'], 'the rest stays');
  assert.ok(s.logHistory.some(l => /reveals their hand/.test(l)), 'the hand was revealed');
  console.log('PASS 347a: Duress — the human casts it at the AI, sees its hand and takes Divination.');

  // 347b — River's Rebuke: the human casts it at AI2, whose nonland
  // permanents return to its hand while its land stays.
  await t.act('holdAi(true)');
  await t.load({ hand: ["River's Rebuke"], battlefield: [], mana: { U: 2, C: 4 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai2: { ...t.base.ai2, battlefield: ['Grizzly Bears', 'Sol Ring', 'Forest'] } });
  await t.act(`cast(${JSON.stringify("River's Rebuke")})`);
  await t.aimAt('AI2', 'ai2', 2);
  await t.progress(`!s.stack.length&&!p&&s.ai2Battlefield.length===1`, 'the bounce');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.ai2Battlefield.map(c => c.name), ['Forest'], 'the land stays');
  assert.ok(['Grizzly Bears', 'Sol Ring'].every(n => s.ai2Hand.some(c => c.name === n)), 'both returned to AI2’s hand');
  await shot('347-rebuke');
  console.log("PASS 347b: River's Rebuke — the human casts it at AI2, whose Grizzly Bears and Sol Ring return to its hand.");

  // 348a — Turn to Frog: the human aims it at the AI's Serra Angel, a 1/1
  // blue Frog without flying until end of turn.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Turn to Frog'], battlefield: [], mana: { U: 1, C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Serra Angel'] } });
  await t.act("cast('Turn to Frog')");
  await t.aimAt('Serra Angel', 'ai');
  await t.progress(`!s.stack.length&&!p&&(s.aiBattlefield.find(c=>c.name==='Serra Angel')?.tempCharacteristics||[]).some(e=>e.loseAbilities)`, 'the Frog');
  s = await t.raw(); t.noFallback(s);
  const frog = await t.cdp.evaluate(`const c=window.__chuckle.state.aiBattlefield.find(c=>c.name==='Serra Angel');return {entry:(c.tempCharacteristics||[]).at(-1)};`);
  assert.equal(frog.entry.power, 1, 'base 1/1');
  assert.deepEqual(frog.entry.setSubtypes, ['Frog'], 'a Frog');
  await shot('348-frog');
  // The hover preview says what the printed text no longer does.
  const at = await t.cdp.evaluate(`const el=[...document.querySelectorAll('.mtg-card-container')].find(e=>e.textContent.includes('Serra Angel'));if(!el)return null;el.scrollIntoView({block:'center'});const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};`);
  await t.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: Math.round(at.x), y: Math.round(at.y) });
  await t.cdp.until(`return !!document.querySelector('[data-abilities-lost]');`, 5000, 'the preview');
  const lost = await t.cdp.evaluate(`return document.querySelector('[data-abilities-lost]').textContent;`);
  assert.match(lost, /lost all its abilities until end of turn — now Creature — Frog/, 'the preview names the loss');
  await shot('348-frog-preview');
  await t.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 });
  console.log("PASS 348a: Turn to Frog — the human makes the AI's Serra Angel a 1/1 blue Frog without its abilities.");

  // 348b — Polymorphist's Jest: the human aims it at AI2, whose creatures
  // lose all abilities and become 1/1 Frogs.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Polymorphist's Jest"], battlefield: [], mana: { U: 2, C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai2: { ...t.base.ai2, battlefield: ['Shivan Dragon', 'Llanowar Elves'] } });
  await t.act(`cast(${JSON.stringify("Polymorphist's Jest")})`);
  await t.aimAt('AI2', 'ai2', 2);
  await t.progress(`!s.stack.length&&!p&&s.ai2Battlefield.every(c=>(c.tempCharacteristics||[]).some(e=>e.loseAbilities))`, 'the Frogs');
  s = await t.raw(); t.noFallback(s);
  await shot('348-jest');
  console.log("PASS 348b: Polymorphist's Jest — the human makes AI2's Shivan Dragon and Llanowar Elves 1/1 Frogs without their abilities.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
