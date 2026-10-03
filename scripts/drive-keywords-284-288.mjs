// The top-3,000 and top-5,000 dead rows through the table (EDHREC clusters 284–288).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster284';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-284-288', fixtures: ['edhrec-turn-conditions-284', 'edhrec-cast-sized-285', 'edhrec-attack-triggers-286', 'edhrec-coin-flips-287', 'edhrec-equipment-288'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const idOf = (state, zone, name) => state[zone].find(c => c.name === name)?.instanceId;
const button = async re => t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
const option = async re => { await button(re); await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()));`, 5000, 'Resolve'); await button('/^Resolve [(]1/'); };
// Passes priority (and steps on) for the human until `condition` holds.
// The page's coin: Math.random below one half wins a flip (services/gameEngine flipCoin).
const coin = async value => t.cdp.evaluate(`window.__chuckleRandom=window.__chuckleRandom||Math.random;Math.random=${value === null ? 'window.__chuckleRandom' : `()=>${value}`};`);
const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 284a — Luminarch Ascension: with three quest counters its Angel ability is
  // offered but refused; at four it creates the 4/4 Angel.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Luminarch Ascension', counters: { quest: 3 } }, 'Plains', 'Plains'], library: Array(8).fill('Island') }, { phase: 'main1' });
  s = await t.raw();
  const ascId = idOf(s, 'playerBattlefield', 'Luminarch Ascension');
  await t.cdp.evaluate(`document.querySelector('[data-cm-card=${JSON.stringify(ascId)}] .mtg-card-container').click();`);
  await t.cdp.until(`return !!document.getElementById(${JSON.stringify(`btn-activate-${ascId}`)});`, 5000, 'the Angel ability');
  assert.ok(await t.cdp.evaluate(`return document.getElementById(${JSON.stringify(`btn-activate-${ascId}`)}).disabled;`), 'refused at three quest counters');
  await shot('284-ascension-three');
  await t.cdp.evaluate("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));");
  await t.load({ hand: [], battlefield: [{ name: 'Luminarch Ascension', counters: { quest: 4 } }, 'Plains', 'Plains'], library: Array(8).fill('Island') }, { phase: 'main1' });
  s = await t.raw();
  const asc4 = idOf(s, 'playerBattlefield', 'Luminarch Ascension');
  await t.cdp.evaluate(`document.querySelector('[data-cm-card=${JSON.stringify(asc4)}] .mtg-card-container').click();`);
  await t.cdp.until(`const b=document.getElementById(${JSON.stringify(`btn-activate-${asc4}`)});return !!b&&!b.disabled;`, 5000, 'the Angel ability at four');
  await t.sleep(400); // the menu swallows a click inside 250 ms of opening
  await t.cdp.evaluate(`document.getElementById(${JSON.stringify(`btn-activate-${asc4}`)}).click();`);
  await walk(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&/Angel/.test(c.name))`, 'the Angel');
  s = await t.raw(); t.noFallback(s);
  console.log('PASS 284a: Luminarch Ascension — the Angel ability is refused at three quest counters and creates a 4/4 Angel at four.');

  // 284b — Jadar, Ghoulcaller of Nephalia: the human's end step makes a 2/2
  // decayed Zombie.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Jadar, Ghoulcaller of Nephalia'], library: Array(8).fill('Island') }, { phase: 'main2' });
  await walk(`s.playerBattlefield.some(c=>c.isToken&&/Zombie/.test(c.name))&&!s.stack.length`, 'the decayed Zombie');
  s = await t.raw(); t.noFallback(s);
  const zombie = s.playerBattlefield.find(c => c.isToken && /Zombie/.test(c.name));
  assert.ok(/decayed/i.test(`${(zombie.keywords || []).join(' ')} ${zombie.rulesText || ''}`), 'the Zombie has decayed');
  console.log("PASS 284b: Jadar — the human's end step makes a 2/2 decayed Zombie.");

  // 285a — Ovika, Enigma Goliath: the human's Divination makes three hasty
  // Goblins; then the human's Lightning Bolt at the AI's Ovika meets its ward
  // ({3} and 3 life), which the human can't pay: the Bolt is countered.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Divination'], battlefield: ['Ovika, Enigma Goliath', 'Island', 'Island', 'Island'], library: Array(8).fill('Island') }, { phase: 'main1' });
  await t.act("cast('Divination')");
  await walk(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Divination')`, 'Divination and the Goblins');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.filter(c => c.isToken && /Goblin/.test(c.name)).length, 3, 'three Goblins');
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: ['Mountain'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Ovika, Enigma Goliath'], library: Array(8).fill('Mountain') } });
  s = await t.raw();
  const ovikaId = s.aiBattlefield.find(c => c.name === 'Ovika, Enigma Goliath').instanceId;
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('Ovika, Enigma Goliath', 'ai');
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='wardPayment'`, 'the ward question');
  await shot('285-ward');
  await option('/^Do not pay/');
  await walk(`!s.stack.length&&!p&&!s.pendingResolutionChoice`, 'the Bolt countered');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiBattlefield.find(c => c.instanceId === ovikaId).damageMarked || 0, 0, 'Ovika undamaged');
  assert.ok(s.logHistory.some(l => /does not pay \{3\} and 3 life/.test(l)), 'the ward named both costs');
  console.log("PASS 285a: Ovika — the human's Divination makes three hasty Goblins; the human's Bolt at the AI's Ovika is countered by its {3}-and-3-life ward.");

  // 286a — Brimaz, King of Oreskos and Rampaging Brontodon attack AI2: Soaring
  // Lightbringer's Glimmer joins the attack on AI2 tapped, with no question
  // ("attacking that player"); the human chooses whom Brimaz's Cat Soldier
  // attacks (CR 508.4) and picks AI2; the Brontodon gets +1/+1 for each of
  // the two lands. AI2 takes 3 + 1 + 1 + 9 = 14.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Brimaz, King of Oreskos', 'Rampaging Brontodon', 'Soaring Lightbringer', 'Plains', 'Forest'], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("attack('Brimaz, King of Oreskos','Rampaging Brontodon','ai2')");
  await t.progress(`s.pendingAsEntersChoice?.kind==='attackingDefender'`, 'whom the Cat Soldier attacks');
  s = await t.raw();
  assert.ok(s.playerBattlefield.some(c => c.isToken && /Glimmer/.test(c.name) && c.attackingPlayer === 'ai2'), 'the Glimmer attacks AI2 unasked');
  await shot('286-cat-defender');
  await option('/^Jace$/');
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.pendingAsEntersChoice&&s.playerBattlefield.some(c=>c.isToken&&/Cat Soldier/.test(c.name))`, 'the Cat Soldier');
  s = await t.raw(); t.noFallback(s);
  const cat = s.playerBattlefield.find(c => c.isToken && /Cat Soldier/.test(c.name)), glimmer = s.playerBattlefield.find(c => c.isToken && /Glimmer/.test(c.name));
  assert.ok(cat?.attacking && !cat.tapped && cat.attackingPlayer === 'ai2', 'the Cat Soldier is attacking AI2, untapped');
  assert.ok(glimmer?.attacking && glimmer.tapped, 'the Glimmer is tapped and attacking');
  await shot('286-attacking-tokens');
  await t.act('holdAi(false)');
  await walk(`s.currentPhase==='main2'&&!s.stack.length`, 'combat over', 45000);
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.ai2Life, 26, 'fourteen to AI2');
  console.log("PASS 286a: Brimaz and Rampaging Brontodon attack AI2 — Soaring Lightbringer's tapped Glimmer joins unasked, the human sends the Cat Soldier at AI2 too, the Brontodon is 9/9, and AI2 takes 14.");

  // 286b — Muxus, Goblin Grandee: the human casts it; the two Raging Goblins
  // among the top six enter, the second Muxus (mana value 6) and the rest go
  // to the bottom.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Muxus, Goblin Grandee'], battlefield: Array(6).fill('Mountain'),
    library: ['Raging Goblin', 'Island', 'Muxus, Goblin Grandee', 'Raging Goblin', 'Hill Giant', 'Island', ...Array(4).fill('Plains')] }, { phase: 'main1' });
  await t.act(`cast(${JSON.stringify('Muxus, Goblin Grandee')})`);
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.playerBattlefield.filter(c=>c.name==='Raging Goblin').length===2`, 'the Goblins');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.filter(c => c.name === 'Muxus, Goblin Grandee').length, 1, 'one Muxus');
  assert.deepEqual(s.playerLibrary.slice(0, 4).map(c => c.name), Array(4).fill('Plains'), 'the rest on the bottom');
  await shot('286-muxus');
  console.log('PASS 286b: Muxus — the two Raging Goblins among the top six enter; the second Muxus and the rest go to the bottom.');

  // 287a — The Gold Saucer with Tavern Scoundrel and Chance Encounter: the
  // human's flip, won, makes a Treasure, Tavern Scoundrel's trigger two more,
  // and Chance Encounter a luck counter.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['The Gold Saucer', 'Tavern Scoundrel', 'Chance Encounter', 'Mountain', 'Mountain'], library: Array(8).fill('Plains') }, { phase: 'main1' });
  s = await t.raw();
  const saucerId = idOf(s, 'playerBattlefield', 'The Gold Saucer');
  await coin(0.1);
  await t.cdp.evaluate(`document.querySelector('[data-cm-card=${JSON.stringify(saucerId)}] .mtg-card-container').click();`);
  await t.cdp.until(`const b=document.getElementById(${JSON.stringify(`btn-activate-${saucerId}`)});return !!b&&!b.disabled;`, 5000, 'the flip ability');
  await t.sleep(400); // the menu swallows a click inside 250 ms of opening
  await t.cdp.evaluate(`document.getElementById(${JSON.stringify(`btn-activate-${saucerId}`)}).click();`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.isToken&&/Treasure/.test(c.name)).length===3`, 'three Treasures');
  await coin(null);
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.logHistory.some(l => /\[Coin\] PLAYER flips a coin for "The Gold Saucer": won\./.test(l)), 'the flip is logged');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Chance Encounter').counters?.luck, 1, 'a luck counter');
  await shot('287-gold-saucer');
  console.log("PASS 287a: The Gold Saucer — the human's won flip makes a Treasure, Tavern Scoundrel two more, and Chance Encounter gets a luck counter.");

  // 287b — Krark, the Thumbless: the human's Lightning Bolt at the AI's Craw
  // Wurm; a lost flip returns the Bolt to the human's hand, a won flip copies
  // it and the two Bolts kill the Wurm.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: ['Krark, the Thumbless', 'Mountain', 'Mountain'], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Craw Wurm'] } });
  await coin(0.9);
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('Craw Wurm', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Lightning Bolt')`, 'the Bolt back in hand');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiBattlefield.find(c => c.name === 'Craw Wurm').damageMarked || 0, 0, 'the Wurm untouched');
  await coin(0.1);
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('Craw Wurm', 'ai');
  await t.progress(`!s.stack.length&&!p&&!s.aiBattlefield.some(c=>c.name==='Craw Wurm')`, 'two Bolts kill the Wurm');
  await coin(null);
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.logHistory.some(l => /\[Copy\] PLAYER copies "Lightning Bolt" with "Krark, the Thumbless"/.test(l)), 'the copy');
  console.log("PASS 287b: Krark — the human's lost flip returns the Bolt to hand; the won flip copies it and the two Bolts kill the Craw Wurm.");

  // 288a — the human's Hill Giant wears Mage Slayer and the Grizzly Bears
  // wear Sword of Body and Mind (4/4; its protection from green would shed
  // the red-green Mage Slayer, CR 702.16). Both attack AI2: Mage Slayer deals
  // 3 as the Giant attacks, combat deals 3 + 4, and the Sword makes a Wolf
  // and mills AI2 ten cards.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Hill Giant', { name: 'Mage Slayer', attachedToName: 'Hill Giant' }, 'Grizzly Bears', { name: 'Sword of Body and Mind', attachedToName: 'Grizzly Bears' }], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const ai2Library = s.ai2Library.length;
  await t.act("attack('Hill Giant','Grizzly Bears','ai2')");
  await t.progress(`!s.stack.length&&!p&&s.ai2Life===37`, 'Mage Slayer');
  await t.act('holdAi(false)');
  await walk(`s.currentPhase==='main2'&&!s.stack.length`, 'combat over', 45000);
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.ai2Life, 30, 'three at the attack and seven in combat');
  assert.ok(s.playerBattlefield.some(c => c.isToken && /Wolf/.test(c.name)), 'a Wolf');
  assert.equal(s.ai2Library.length, ai2Library - 10, 'ten milled');
  await shot('288-equipment');
  console.log("PASS 288a: Mage Slayer and Sword of Body and Mind — Mage Slayer deals 3 as the human's Hill Giant attacks, combat deals 7, and the Sword makes a Wolf and mills AI2 ten.");
} finally { await t.close(); }
