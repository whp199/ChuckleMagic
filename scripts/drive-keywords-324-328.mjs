// The top-5,000 dead rows through the table (EDHREC clusters 324–328).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster324';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-324-328', fixtures: ['edhrec-combat-324', 'edhrec-sagas-325', 'edhrec-returns-326', 'edhrec-mill-returns-327', 'edhrec-sagas-328'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
// Combat needs the steps walked: pass with a stack, step without one, stop on `condition`.
const pickCards = async ids => {
  for (const id of ids) await t.cdp.evaluate(`const b=document.getElementById('cost-pick-'+${JSON.stringify(id)});if(!b)throw Error('no pick for ${id}');b.click();`);
  await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;`, 5000, 'confirmable');
  await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
};
// The open graveyard picker: the cards it offers, and one clicked as the player clicks it.
const PICKABLE = `[...document.querySelectorAll('div')].filter(d=>(d.getAttribute('style')||'').includes('2px solid rgba(167, 139, 250, 0.5)'))`;
const offered = () => t.cdp.evaluate(`return ${PICKABLE}.map(d=>d.textContent);`);
const pickInModal = name => t.cdp.evaluate(`const hit=${PICKABLE}.find(d=>d.textContent.startsWith(${JSON.stringify(name)}));if(!hit)throw new Error('no pickable '+${JSON.stringify(name)});hit.click();return true;`);
const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 324a — Xyris, the Writhing Storm: the human's Xyris connects with the AI
  // for 3; the human and the AI each draw three cards.
  await t.load({ hand: [], battlefield: ['Xyris, the Writhing Storm'], library: Array(8).fill('Plains') }, { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const aiHand = s.aiHand.length;
  await t.act("attack('Xyris, the Writhing Storm','ai')");
  await t.act('holdAi(false)');
  await walk(`s.playerHand.length===3&&!s.stack.length`, 'the draws');
  await t.act('holdAi(true)');
  s = await t.raw(); t.noFallback(s);
  await shot('324-xyris');
  assert.equal(s.aiHand.length, aiHand + 3, 'the AI draws three');
  console.log('PASS 324a: Xyris, the Writhing Storm — the human connects for 3, and the human and the AI each draw three cards.');

  // 324b — Ikra Shidiqi: the human's Hill Giant connects, and the human gains
  // 3 life, its toughness.
  await t.load({ hand: [], battlefield: ['Ikra Shidiqi, the Usurper', 'Hill Giant'], library: Array(8).fill('Plains') }, { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const life = s.playerLife, aiLife = s.aiLife;
  await t.act("attack('Hill Giant','ai')");
  await t.act('holdAi(false)');
  await walk(`s.aiLife===${aiLife - 3}&&s.playerLife===${life + 3}&&!s.stack.length`, 'the lifegain');
  await t.act('holdAi(true)');
  s = await t.raw(); t.noFallback(s);
  console.log("PASS 324b: Ikra Shidiqi, the Usurper — the human's Hill Giant connects for 3, and the human gains 3 life.");

  // 325a — One Ring to Rule Them All's third chapter: at the human's main
  // phase the lore counter lands, and the AI loses 2 for the two creature
  // cards in its graveyard; AI2 has none and loses nothing.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'One Ring to Rule Them All', counters: { lore: 2 } }], library: Array(8).fill('Plains') },
    { phase: 'draw', ai: { ...t.base.ai, graveyard: ['Grizzly Bears', 'Hill Giant'] }, ai2: { ...t.base.ai2, graveyard: ['Lightning Bolt'] } });
  s = await t.raw();
  const ringLives = [s.aiLife, s.ai2Life];
  await walk(`s.currentPhase==='main1'&&!s.stack.length&&s.aiLife===${ringLives[0] - 2}`, 'the third chapter');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.ai2Life, ringLives[1], 'AI2 has no creature cards in its graveyard');
  await shot('325-one-ring');
  console.log("PASS 325a: One Ring to Rule Them All — the third chapter drains the AI for the two creature cards in its graveyard.");

  // 325b — Summon: Leviathan's first chapter: every creature but the sea
  // creatures returns to its owner's hand — the AI's Hill Giant goes, the
  // human's Octoprophet stays.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Summon: Leviathan', counters: { lore: 0 } }, 'Octoprophet'], library: Array(8).fill('Plains') },
    { phase: 'draw', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await walk(`s.currentPhase==='main1'&&!s.stack.length&&!s.aiBattlefield.some(c=>c.name==='Hill Giant')`, 'the first chapter');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.some(c => c.name === 'Octoprophet'), 'the Octopus stays');
  assert.ok(s.aiHand.some(c => c.name === 'Hill Giant'), "the Giant is in the AI's hand");
  console.log("PASS 325b: Summon: Leviathan — the first chapter returns the AI's Hill Giant and spares the human's Octoprophet.");

  // 326a — Metamorphosis Fanatic: the human's entry trigger targets the Hill
  // Giant in their graveyard, which returns with a lifelink counter.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Metamorphosis Fanatic'], battlefield: [], graveyard: ['Grizzly Bears', 'Hill Giant'], mana: { B: 2, C: 4 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Metamorphosis Fanatic')");
  await t.progress(`p?.kind==='zoneTarget'`, 'the graveyard target');
  await shot('326-fanatic');
  await t.act("zoneTarget('Hill Giant')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant')`, 'the return');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Hill Giant').counters?.lifelink, 1, 'the lifelink counter');
  assert.ok(s.playerGraveyard.some(c => c.name === 'Grizzly Bears'), 'the Bears stay');
  console.log("PASS 326a: Metamorphosis Fanatic — the human returns their Hill Giant from the graveyard with a lifelink counter.");

  // 326b — Unnatural Restoration: the human returns their Grizzly Bears to
  // hand, then proliferates their Llanowar Elves' +1/+1 counter.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Unnatural Restoration'], battlefield: [{ name: 'Llanowar Elves', counters: { '+1/+1': 1 } }], graveyard: ['Grizzly Bears'], mana: { G: 1, C: 1 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Unnatural Restoration')");
  await t.progress(`p?.kind==='zoneTarget'||s.pendingResolutionChoice?.resumeKey==='proliferate'`, 'the graveyard target');
  if ((await t.prompt())?.kind === 'zoneTarget') await t.act("zoneTarget('Grizzly Bears')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='proliferate'`, 'the proliferate choice');
  s = await t.raw();
  assert.ok(s.playerHand.some(c => c.name === 'Grizzly Bears'), 'the Bears are back in hand first');
  await pickCards([s.playerBattlefield.find(c => c.name === 'Llanowar Elves').instanceId]);
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice`, 'the proliferate');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Llanowar Elves').counters?.['+1/+1'], 2, 'the counter grew');
  console.log("PASS 326b: Unnatural Restoration — the human returns their Grizzly Bears to hand and proliferates their Elves.");

  // 327a — Blossoming Tortoise: its entry mills the human's Grizzly Bears,
  // Forest and Lightning Bolt; the picker offers only the Forest, which
  // returns tapped.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Blossoming Tortoise'], battlefield: [], graveyard: [], mana: { G: 2, C: 2 }, library: ['Grizzly Bears', 'Forest', 'Lightning Bolt', ...Array(8).fill('Plains')] }, { phase: 'main1' });
  await t.act("cast('Blossoming Tortoise')");
  await t.progress(`p?.kind==='graveyardPick'`, 'the land pick');
  await shot('327-tortoise');
  const lands = await offered();
  assert.equal(lands.length, 1, `only the Forest is offered: ${lands.join(' / ')}`);
  await pickInModal('Forest');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Forest')`, 'the Forest returned');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Forest').tapped, true, 'the Forest enters tapped');
  console.log('PASS 327a: Blossoming Tortoise — the human mills three and returns the milled Forest tapped, the only land offered.');

  // 327b — Zoological Study: the adventure mills five; the picker offers the
  // two creature cards milled this way, not the Hill Giant already there.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Monster Manual // Zoological Study'], battlefield: [], graveyard: ['Hill Giant'], mana: { G: 1, C: 2 },
    library: ['Grizzly Bears', 'Forest', 'Island', 'Llanowar Elves', 'Island', ...Array(8).fill('Plains')] }, { phase: 'main1' });
  await t.act("cast('Monster Manual // Zoological Study')");
  await t.cdp.until(`const p=window.__chuckle.do.prompt(),s=window.__chuckle.state;if(p?.kind==='faceChoice'){window.__chuckle.do.chooseFace(1);return false;}return s.stack.some(i=>i.card.name==='Zoological Study');`, 10000, 'the adventure cast');
  await t.progress(`p?.kind==='graveyardPick'`, 'the creature pick');
  const creatures = (await offered()).map(text => text.replace(/[{].*$/, '').trim()).sort();
  assert.deepEqual(creatures.map(n => n.slice(0, 13)), ['Grizzly Bears', 'Llanowar Elve'], `only the milled creatures: ${creatures.join(' / ')}`);
  await pickInModal('Grizzly Bears');
  await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Grizzly Bears')`, 'the Bears returned');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Hill Giant'), 'the Giant stays');
  assert.ok(s.playerExile.some(c => c.name === 'Monster Manual // Zoological Study' || c.name === 'Monster Manual'), 'the card is on an adventure');
  console.log('PASS 327b: Zoological Study — the human returns the milled Grizzly Bears; the Hill Giant already there is not offered.');

  // 328a — Fable of the Mirror-Breaker's second chapter: at the human's main
  // phase they discard their Island and Lightning Bolt and draw two.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Hill Giant', 'Island', 'Lightning Bolt'], battlefield: [{ name: 'Fable of the Mirror-Breaker // Reflection of Kiki-Jiki', counters: { lore: 1 } }],
    library: Array(10).fill('Plains') }, { phase: 'draw' });
  await walk(`s.pendingResolutionChoice?.resumeKey==='loyaltyCardChoice'`, 'the discard choice');
  await shot('328-fable');
  s = await t.raw();
  await pickCards(s.playerHand.filter(c => c.name === 'Island' || c.name === 'Lightning Bolt').map(c => c.instanceId));
  await walk(`!s.pendingResolutionChoice&&!s.stack.length&&s.playerGraveyard.some(c=>c.name==='Lightning Bolt')`, 'the rummage');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerGraveyard.map(c => c.name).sort(), ['Island', 'Lightning Bolt'], 'the two discards');
  assert.ok(s.playerHand.some(c => c.name === 'Hill Giant') && s.playerHand.filter(c => c.name === 'Plains').length >= 2, 'two cards drawn, the Giant kept');
  console.log("PASS 328a: Fable of the Mirror-Breaker — the second chapter discards the human's Island and Lightning Bolt and draws two.");

  // 328b — The Eldest Reborn's third chapter: the human takes the AI's Jace
  // Beleren from its graveyard.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'The Eldest Reborn', counters: { lore: 2 } }], library: Array(10).fill('Plains') },
    { phase: 'draw', ai: { ...t.base.ai, graveyard: ['Jace Beleren', 'Lightning Bolt'] } });
  await walk(`p?.kind==='zoneTarget'`, 'the graveyard target');
  await t.act("zoneTarget('Jace Beleren')");
  await walk(`!s.stack.length&&s.playerBattlefield.some(c=>c.name==='Jace Beleren')`, 'the return');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Jace Beleren').counters?.loyalty, 3, 'Jace enters with his loyalty');
  assert.ok(!s.aiGraveyard.some(c => c.name === 'Jace Beleren'), "Jace left the AI's graveyard");
  console.log("PASS 328b: The Eldest Reborn — the third chapter puts the AI's Jace Beleren onto the battlefield under the human's control.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
