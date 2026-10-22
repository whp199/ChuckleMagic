// The top-5,000 dead rows through the table (EDHREC clusters 499–508).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster499';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-499-508', fixtures: ['edhrec-kogla-499', 'edhrec-thryx-500', 'edhrec-endrek-501', 'edhrec-bridge-502', 'edhrec-baneslayer-503', 'edhrec-mandate-504', 'edhrec-reflector-505', 'edhrec-slinn-506', 'edhrec-nogi-507', 'edhrec-bathsong-508'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
// A hand card's own button (channel and its kind): the card clicked, then its button.
const handButton = async name => {
  const id = await t.cdp.evaluate(`return window.__chuckle.state.playerHand.find(c=>c.name===${JSON.stringify(name)})?.instanceId;`);
  assert.ok(id, `${name} is in hand`);
  await t.cdp.until(`return [...document.querySelectorAll('.mtg-card-container')].some(c=>c.textContent.includes(${JSON.stringify(name)}));`, 5000, `the hand card ${name}`);
  await t.cdp.evaluate(`[...document.querySelectorAll('.mtg-card-container')].find(c=>c.textContent.includes(${JSON.stringify(name)})).click();`);
  await t.cdp.until(`return !!document.getElementById('btn-cycle-${id}');`, 5000, `the hand button for ${name}`);
  await t.sleep(350);
  return t.cdp.evaluate(`const b=document.getElementById('btn-cycle-${id}');const title=b.getAttribute('title');b.click();return title;`);
};
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 499a — Kogla and Yidaro: the human pays {2}{R}{G} and discards it,
  // destroys AI's Sol Ring, shuffles it back from their graveyard and draws.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Kogla and Yidaro'], battlefield: [], mana: { R: 1, G: 1, C: 2 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Sol Ring'] } });
  await handButton('Kogla and Yidaro');
  await t.progress(`p?.kind==='targeting'||p?.kind==='zoneTarget'||!!window.__chuckleFlags?.targeting`, 'the target');
  await shot('499-kogla');
  await t.aimAt('Sol Ring', 'ai');
  await t.progress(`!s.stack.length&&!p&&!s.aiBattlefield.some(c=>c.name==='Sol Ring')`, 'the destroy');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerGraveyard.length, s.playerHand.length, s.playerLibrary.length], [0, 1, 8], 'shuffled back, one drawn');
  console.log("PASS 499a: Kogla and Yidaro — discarded, it destroys AI's Sol Ring, is shuffled back into the human's library, and they draw a card.");

  // 500a — Thryx, the Sudden Storm: the human casts Craw Wurm (mana value 6)
  // with five mana.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Craw Wurm'], battlefield: ['Thryx, the Sudden Storm'], mana: { G: 2, C: 3 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Craw Wurm')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Craw Wurm')`, 'the Wurm');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerManaPool.G, s.playerManaPool.C], [0, 0], 'five mana paid for a six-mana creature');
  await shot('500-thryx');
  console.log('PASS 500a: Thryx, the Sudden Storm — the human casts Craw Wurm, mana value 6, for five mana.');

  // 501a — Endrek Sahr, Master Breeder: Craw Wurm makes six Thrulls, Grizzly
  // Bears two more; with seven or more, Endrek Sahr is sacrificed.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Craw Wurm', 'Grizzly Bears'], battlefield: ['Endrek Sahr, Master Breeder'], mana: { G: 8 }, library: Array(8).fill('Swamp') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Craw Wurm')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.name==='Thrull Token').length===6`, 'six Thrulls');
  assert.ok((await t.raw()).playerBattlefield.some(c => /^Endrek/.test(c.name)), 'six Thrulls: Endrek stays');
  await t.act("cast('Grizzly Bears')");
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>/^Endrek/.test(c.name))`, 'the sacrifice');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.filter(c => c.name === 'Thrull Token').length, 8, 'eight Thrulls');
  await shot('501-endrek-sahr');
  console.log('PASS 501a: Endrek Sahr, Master Breeder — Craw Wurm and Grizzly Bears make eight Thrulls, and with seven or more Endrek Sahr is sacrificed.');

  // 502a — Ensnaring Bridge: AI holds two cards; the human's Hill Giant is
  // refused as an attacker, Grizzly Bears attacks.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Hill Giant', 'Grizzly Bears'], library: Array(8).fill('Island') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: ['Ensnaring Bridge'], hand: ['Island', 'Island'] } });
  await t.act('attack("Hill Giant","Grizzly Bears","ai")');
  await t.progress(`s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.attacking`, 'the Bears attack');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.playerBattlefield.find(c => c.name === 'Hill Giant').attacking, 'Hill Giant is refused');
  assert.ok(s.logHistory.some(l => /"Hill Giant" can't attack \("Ensnaring Bridge"\)/.test(l)), 'the refusal names the Bridge');
  await shot('502-ensnaring-bridge');
  console.log("PASS 502a: Ensnaring Bridge — with two cards in AI's hand, the human's Hill Giant is refused and Grizzly Bears attacks.");

  // 503a — Baneslayer Angel blocks AI's attacking Shivan Dragon: the Dragon's
  // 5 is prevented, Baneslayer's first strike kills it, and the human gains 5.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Baneslayer Angel'], library: Array(8).fill('Island') },
    { phase: 'declareBlockers', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: [{ name: 'Shivan Dragon', attacking: 'player', tapped: true }] } });
  await t.cdp.evaluate("window.__chuckle.do.block('Baneslayer Angel','Shivan Dragon');");
  await t.cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>/Confirm Blocks|Declare Blockers/i.test(b.textContent)&&!b.disabled);if(b)b.click();return b?.textContent||null;");
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.aiGraveyard.some(c=>c.name==='Shivan Dragon')&&!s.stack.length)return true;if(p)return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, 30000, 'the Dragon dies');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Baneslayer Angel').damageMarked || 0, s.playerLife], [0, 45], 'no damage to the Angel; 5 life gained');
  await shot('503-baneslayer');
  console.log("PASS 503a: Baneslayer Angel — blocking AI's Shivan Dragon, its damage is prevented, first strike kills the Dragon and the human gains 5.");

  // 504a — Mandate of Abaddon: the human aims it at their Hill Giant; AI's
  // Grizzly Bears and their own Llanowar Elves die, AI's Craw Wurm stays.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Mandate of Abaddon'], battlefield: ['Hill Giant', 'Llanowar Elves'], mana: { B: 1, C: 3 }, library: Array(8).fill('Swamp') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears', 'Craw Wurm'] } });
  await t.act("cast('Mandate of Abaddon')");
  await t.aimAt('Hill Giant', 'player');
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Mandate of Abaddon')`, 'the Mandate');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerBattlefield.map(c => c.name), s.aiBattlefield.map(c => c.name)], [['Hill Giant'], ['Craw Wurm']], 'power under 3 dies');
  await shot('504-mandate');
  console.log("PASS 504a: Mandate of Abaddon — aimed at the human's Hill Giant, Grizzly Bears and Llanowar Elves die; Craw Wurm stays.");

  // 505a — Reflector Mage: the human's Mage returns AI's Grizzly Bears to its
  // hand, and AI's attempt to cast Grizzly Bears again is refused.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Reflector Mage'], battlefield: [], mana: { W: 1, U: 1, C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears', 'Forest', 'Forest'], hand: [] } });
  await t.act("cast('Reflector Mage')");
  await t.progress(`p?.kind==='zoneTarget'||p?.kind==='targeting'||!!window.__chuckleFlags?.targeting||s.aiHand.some(c=>c.name==='Grizzly Bears')`, "the Mage's target");
  if (!(await t.raw()).aiHand.some(c => c.name === 'Grizzly Bears')) await t.aimAt('Grizzly Bears', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiHand.some(c=>c.name==='Grizzly Bears')`, 'the bounce');
  { const st = await t.raw();
    await t.act(`aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(st.aiHand.find(c => c.name === 'Grizzly Bears').instanceId)}}])`); }
  await t.sleep(500);
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.aiHand.some(c => c.name === 'Grizzly Bears') && !s.aiBattlefield.some(c => c.name === 'Grizzly Bears'), 'the Bears stay in hand');
  assert.deepEqual((s.nameCastLocks || []).map(l => [l.seat, l.name]), [['ai', 'Grizzly Bears']], 'the lock is on AI');
  await shot('505-reflector-mage');
  console.log("PASS 505a: Reflector Mage — AI's Grizzly Bears returns to its hand, and AI can't cast it again until the human's next turn.");

  // 506a — Slinn Voda, the Rising Deep: the human casts it kicked; AI's
  // Grizzly Bears goes home, their Coral Merfolk and AI's Changeling stay.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Slinn Voda, the Rising Deep'], battlefield: ['Coral Merfolk'], mana: { U: 3, C: 7 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears', 'Changeling Outcast'] } });
  await t.act("cast('Slinn Voda, the Rising Deep')");
  await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>/^Pay Kicker/.test(b.textContent.trim()));`, 10000, 'the kicker');
  await t.cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>/^Pay Kicker/.test(b.textContent.trim())).click();`);
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.aiHand.some(c=>c.name==='Grizzly Bears')&&!s.stack.length)return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'the bounce');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerBattlefield.map(c => c.name).sort(), s.aiBattlefield.map(c => c.name)], [['Coral Merfolk', 'Slinn Voda, the Rising Deep'], ['Changeling Outcast']], 'all but the excepted types go home');
  await shot('506-slinn-voda');
  console.log("PASS 506a: Slinn Voda, the Rising Deep — kicked, it returns AI's Grizzly Bears; the Merfolk and the Changeling stay.");

  // 507a — Nogi, Draco-Zealot: beside three Shivan Dragons, the human's Nogi
  // attacks and becomes a 5/5 flying Dragon until end of turn.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Nogi, Draco-Zealot', 'Shivan Dragon', 'Shivan Dragon', 'Shivan Dragon'], library: Array(8).fill('Mountain') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  await t.act('attack("Nogi, Draco-Zealot","ai")');
  await t.progress(`!s.stack.length&&!p&&/Dragon/.test(s.playerBattlefield.find(c=>/^Nogi/.test(c.name))?.typeLine||'')`, 'the Dragon');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => /^Nogi/.test(c.name)).typeLine, 'Legendary Creature — Dragon', 'a Dragon, a Kobold Shaman no more');
  await shot('507-nogi');
  console.log('PASS 507a: Nogi, Draco-Zealot — beside three Dragons it attacks and becomes a 5/5 flying Dragon until end of turn.');

  // 508a — The Bath Song: its third lore counter after the draw step; the
  // human shuffles Lightning Bolt back from their graveyard and adds {U}{U}.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'The Bath Song', counters: { lore: 2 } }], graveyard: ['Lightning Bolt', 'Island'], library: Array(8).fill('Island') },
    { phase: 'draw', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate('window.__chuckle.do.nextStep();');
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.pendingResolutionChoice?.resumeKey==='graveyardShuffle')return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`, 20000, 'the shuffle choice');
  await shot('508-bath-song');
  await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([q.cards.find(c=>c.name==='Lightning Bolt').instanceId]);return true;`);
  await t.progress(`!s.stack.length&&!p&&!s.playerGraveyard.some(c=>c.name==='Lightning Bolt')`, 'the shuffle');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerManaPool.U, 2, '{U}{U} added');
  console.log('PASS 508a: The Bath Song — chapter III shuffles Lightning Bolt back into the human\'s library and adds {U}{U}.');

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
