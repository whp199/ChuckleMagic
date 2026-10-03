// The top-1,000 holdouts through the table (EDHREC cluster 264), and the
// later clusters' flows (265–268).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster264';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-264-268', fixtures: ['edhrec-top-thousand-264', 'edhrec-trickery-and-mirror-265', 'edhrec-top-dead-rows-266', 'edhrec-top-dead-rows-267', 'edhrec-top-dead-rows-268'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const button = async re => t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
const SPECIMEN = 'Hydroelectric Specimen // Hydroelectric Laboratory';
// Combat needs the steps walked: pass with a stack, step without one, stop on `condition`.
const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 264a — Buster Sword: the equipped Grizzly Bears (5/4) connects; the
  // player draws, and of the hand only Serra Angel (mana value 5) is offered
  // to cast for free — Shivan Dragon costs 6.
  await t.load({ hand: ['Serra Angel', 'Shivan Dragon'], battlefield: ['Grizzly Bears', { name: 'Buster Sword', attachedToName: 'Grizzly Bears' }], library: Array(8).fill('Island') }, { phase: 'declareAttackers' });
  await t.act("attack('Grizzly Bears','ai')");
  await t.act('holdAi(false)');
  await walk(`p?.kind==='resolutionCast'`, 'the free cast window');
  assert.deepEqual((await t.prompt()).cards, ['Serra Angel'], 'only Serra Angel fits the 5 damage');
  await shot('264-buster-window');
  await t.act('chooseModes(0)');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Serra Angel')`, 'Serra Angel resolves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiLife, 35, 'five combat damage');
  assert.deepEqual(s.playerHand.map(c => c.name).sort(), ['Island', 'Shivan Dragon'], 'drew a card; the Dragon stays');
  console.log('PASS 264a: Buster Sword — the Bears connect for 5, the player draws, and casts Serra Angel free; Shivan Dragon is not offered.');

  // 264b — Saw in Half on the player's own Mulldrifter: two 1/1 token copies,
  // and each one's entry draws two cards.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Saw in Half'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Mulldrifter'], library: Array(8).fill('Island') }, { phase: 'main1' });
  await t.act("cast('Saw in Half')");
  await t.aimAt('Mulldrifter', 'player');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.isToken&&c.name==='Mulldrifter').length===2`, 'the two copies');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Mulldrifter'), 'the Mulldrifter died');
  assert.equal(s.playerHand.length, 4, 'each copy drew two');
  for (const c of s.playerBattlefield.filter(c => c.isToken)) assert.equal(`${c.power}/${c.toughness}`, '1/1', 'half of 2/2');
  await shot('264-saw-in-half');
  console.log('PASS 264b: Saw in Half destroys the Mulldrifter; two 1/1 token copies enter and draw two cards each.');

  // 264c — Sword of Hearth and Home: the equipped Bears connect; the player
  // blinks Mulldrifter (draws two) and puts a basic land onto the battlefield.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Grizzly Bears', { name: 'Sword of Hearth and Home', attachedToName: 'Grizzly Bears' }, 'Mulldrifter'], library: [...Array(8).fill('Island'), 'Plains'] }, { phase: 'declareAttackers' });
  s = await t.raw();
  const drifterBefore = s.playerBattlefield.find(c => c.name === 'Mulldrifter');
  await t.act("attack('Grizzly Bears','ai')");
  await t.act('holdAi(false)');
  await walk(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, 'the blink target');
  await t.act("target('Mulldrifter','player')");
  await t.progress(`!!document.querySelector('[data-search-card="Plains"]')||s.isSearchingLibrary`, 'the land search');
  await t.cdp.until(`return !!document.querySelector('[data-search-card="Plains"]');`, 10000, 'the library open');
  await t.cdp.evaluate(`document.querySelector('[data-search-card="Plains"]').click();`);
  await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>/Confirm/i.test(b.textContent)&&!b.disabled);`, 5000, 'confirmable');
  await button('/Confirm/i');
  await t.progress(`!s.stack.length&&!p&&!s.isSearchingLibrary&&s.playerBattlefield.some(c=>c.name==='Plains')`, 'the land enters');
  s = await t.raw(); t.noFallback(s);
  const drifterAfter = s.playerBattlefield.find(c => c.name === 'Mulldrifter');
  assert.ok(drifterAfter && drifterAfter.enteredAt !== drifterBefore.enteredAt, 'the Mulldrifter returned as a new object');
  assert.equal(s.playerHand.length, 2, 'its entry drew two');
  assert.ok(!s.playerBattlefield.find(c => c.name === 'Plains').tapped, 'the Plains enters untapped');
  assert.equal(s.aiLife, 36, 'four combat damage');
  await shot('264-hearth-and-home');
  console.log('PASS 264c: Sword of Hearth and Home — the player blinks Mulldrifter (draws two) and puts a Plains onto the battlefield untapped.');

  // 264d — Hydroelectric Specimen: the opponent's Lightning Bolt aims at the
  // player's Grizzly Bears; the player flashes in the Specimen, aims its
  // entry at the Bolt and moves the Bolt onto the Specimen (1/4).
  await t.act('holdAi(true)');
  await t.load({ hand: [SPECIMEN], battlefield: ['Grizzly Bears', 'Island', 'Island', 'Island'], library: Array(8).fill('Island') },
    { phase: 'main1', activePlayer: 'ai', priority: 'ai', ai: { ...t.base.ai, hand: ['Lightning Bolt'], mana: { R: 1 }, battlefield: [], library: Array(8).fill('Mountain') } });
  s = await t.raw();
  const bears = s.playerBattlefield.find(c => c.name === 'Grizzly Bears');
  await t.act(`aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(s.aiHand[0].instanceId)},targetCardId:${JSON.stringify(bears.instanceId)}}])`);
  await t.cdp.until(`const s=window.__chuckle.state;return s.stack.some(i=>i.card.name==='Lightning Bolt')&&s.priorityPlayer==='player';`, 15000, 'the Bolt on the stack');
  await t.act(`cast(${JSON.stringify(SPECIMEN)})`);
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(p?.kind==='faceChoice'){window.__chuckle.do.chooseFace(0);return false;}return s.stack.some(i=>i.card.name==='Hydroelectric Specimen'||i.card.name===${JSON.stringify(SPECIMEN)});`, 10000, 'the Specimen cast');
  await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, 'the entry target');
  s = await t.raw();
  const boltItem = s.stack.find(i => i.card.name === 'Lightning Bolt');
  await t.cdp.evaluate(`document.querySelector('[data-cm-stack-item="${boltItem.instanceId}"]').click();`);
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='changeTarget'`, 'the change-target choice');
  await shot('264-specimen-choice');
  await button('/^Target 1: Grizzly Bears/');
  await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]/.test(b.textContent.trim()));`, 5000, 'Resolve');
  await button('/^Resolve [(]/');
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.length+s.aiGraveyard.length>0&&s.aiGraveyard.some(c=>c.name==='Lightning Bolt')`, 'the Bolt resolves');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.some(c => c.instanceId === bears.instanceId), 'the Bears live');
  const specimen = s.playerBattlefield.find(c => /^Hydroelectric Specimen/.test(c.name));
  assert.equal(specimen?.damageMarked, 3, 'the Specimen took the Bolt');
  assert.ok(s.logHistory.some(l => /\[Redirect\].*"Grizzly Bears" to "Hydroelectric Specimen/.test(l)), 'the redirect is logged');
  console.log("PASS 264d: Hydroelectric Specimen's entry moves the opponent's Lightning Bolt from the Grizzly Bears onto the Specimen.");

  // 265a — Tibalt's Trickery: the opponent's Divination is countered; it
  // mills 1–3 at random (only Islands), exiles down to the Mulldrifter and
  // casts it free; the exiled Islands go to the bottom.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Tibalt's Trickery"], battlefield: ['Mountain', 'Mountain'], library: Array(8).fill('Plains') },
    { phase: 'main1', activePlayer: 'ai', priority: 'ai', ai: { ...t.base.ai, hand: ['Divination'], mana: { U: 1, C: 2 }, battlefield: [],
      library: ['Island', 'Island', 'Island', 'Mulldrifter', ...Array(8).fill('Island')] } });
  s = await t.raw();
  await t.act(`aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(s.aiHand[0].instanceId)}}])`);
  await t.cdp.until(`const s=window.__chuckle.state;return s.stack.some(i=>i.card.name==='Divination')&&s.priorityPlayer==='player';`, 15000, 'Divination on the stack');
  // The Divination is the only spell to counter, so the cast aims at it unasked.
  await t.act(`cast("Tibalt's Trickery")`);
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionCast&&s.aiBattlefield.some(c=>c.name==='Mulldrifter')`, 'the Mulldrifter cast free');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.aiGraveyard.some(c => c.name === 'Divination'), 'Divination is countered');
  assert.ok(s.playerGraveyard.some(c => c.name === "Tibalt's Trickery"), 'the Trickery is filed with its caster');
  assert.ok(s.logHistory.some(l => /\[Trickery\] "Tibalt's Trickery": [123] is chosen at random\./.test(l)), 'the random number is logged');
  assert.equal(s.aiExile.length, 0, 'nothing is left in exile');
  await shot('265-trickery');
  console.log("PASS 265a: Tibalt's Trickery counters Divination; the opponent mills at random and casts the Mulldrifter it exiled free.");

  // 265b — Beseech the Mirror, bargained away an Ornithopter: the player
  // picks Hill Giant from the library, it waits face down, and the free-cast
  // window casts it.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Beseech the Mirror'], battlefield: ['Ornithopter', 'Swamp', 'Swamp', 'Swamp', 'Swamp'], library: ['Island', 'Hill Giant', 'Shivan Dragon', 'Island', 'Island'] }, { phase: 'main1' });
  await t.act("cast('Beseech the Mirror')");
  await t.progress(`p?.kind==='castCost'&&p.mode==='alternative'`, 'the bargain question');
  await t.cdp.evaluate(`document.querySelector('[data-additional-cost-option="0"]').click();`);
  await t.progress(`p?.kind==='castCost'&&p.mode!=='alternative'`, 'the sacrifice pick');
  s = await t.raw();
  await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(s.playerBattlefield.find(c => c.name === 'Ornithopter').instanceId)}).click();`);
  await t.cdp.evaluate(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled)b.click();`);
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='beseechPick'`, 'the library pick');
  s = await t.raw();
  await shot('265-beseech-pick');
  await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(s.playerLibrary.find(c => c.name === 'Hill Giant').instanceId)}).click();`);
  await t.cdp.until("const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;", 5000, 'the pick confirm');
  await t.cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
  await t.progress(`p?.kind==='resolutionCast'`, 'the free cast window');
  assert.deepEqual((await t.prompt()).cards, ['Hill Giant'], 'the Hill Giant is offered');
  await t.act('chooseModes(0)');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant')`, 'Hill Giant resolves');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Beseech the Mirror'), 'Beseech is filed');
  assert.ok(!s.playerBattlefield.some(c => c.name === 'Ornithopter'), 'the Ornithopter was bargained away');
  assert.equal(s.playerLibrary.length, 4, 'the rest is shuffled back');
  assert.ok(!s.logHistory.some(l => /exiles a card face down.*Hill Giant/.test(l)), 'the face-down card is not named');
  console.log('PASS 265b: Beseech the Mirror bargained away an Ornithopter; the player picks Hill Giant, which is cast free from face down.');

  // 266a — Electrodominance for X=2 at the first opponent's face, then the
  // free cast: the Grizzly Bears fit, Shivan Dragon does not.
  const kindNow = async () => (await t.prompt())?.kind;
  const payX = async n => {
    await t.cdp.evaluate(`const input=document.querySelector('[role=dialog] input[type=number]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${n});input.dispatchEvent(new Event('input',{bubbles:true}));`);
    await t.sleep(150);
    await t.cdp.evaluate(`const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & (Cast|Activate)/.test(b.textContent));if(!b||b.disabled)throw Error('Payment unavailable');b.click();`);
  };
  await t.act('holdAi(true)');
  await t.load({ hand: ['Electrodominance', 'Grizzly Bears', 'Shivan Dragon'], battlefield: [], mana: { R: 4 }, library: Array(8).fill('Island') }, { phase: 'main1' });
  await t.act("cast('Electrodominance')");
  for (let step = 0; step < 3; step++) {
    await t.cdp.until(`const p=window.__chuckle.do.prompt(),s=window.__chuckle.state;return ['manaPayment','zoneTarget'].includes(p?.kind)||s.stack.some(i=>i.card.name==='Electrodominance');`, 10000, 'the cast questions');
    const kind = await kindNow();
    if (kind === 'manaPayment') await payX(2);
    else if (kind === 'zoneTarget') await t.act("zoneTarget('AI','ai')");
    else break;
    await t.sleep(200);
  }
  await t.progress(`p?.kind==='resolutionCast'`, 'the free cast window');
  assert.deepEqual((await t.prompt()).cards, ['Grizzly Bears'], 'only the Bears fit X=2');
  await t.act('chooseModes(0)');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')`, 'the Bears resolve');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiLife, 38, 'two damage to the opponent');
  assert.deepEqual(s.playerHand.map(c => c.name), ['Shivan Dragon'], 'the Dragon stays');
  console.log('PASS 266a: Electrodominance deals 2 to the opponent and casts the Grizzly Bears free; Shivan Dragon is not offered.');

  // 266b — Giver of Runes: protection from colorless for the Grizzly Bears.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Giver of Runes', 'Grizzly Bears'], library: Array(8).fill('Island') }, { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Memnite'] } });
  await t.act("activate('Giver of Runes')");
  await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, 'the Giver target');
  await t.act("target('Grizzly Bears','player')");
  await t.progress(`p&&p.kind==='chooseOne'&&p.labels?.includes('Colorless')`, 'the protection choice');
  await button('/^Colorless$/');
  await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()));`, 5000, 'Resolve');
  await button('/^Resolve [(]1/');
  await t.progress(`!s.stack.length&&!p`, 'the protection resolves');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerBattlefield.find(c => c.name === 'Grizzly Bears').tempProtection, ['colorless'], 'protection from colorless');
  console.log('PASS 266b: Giver of Runes gives the Grizzly Bears protection from colorless.');

  // 266c — Mishra's Bauble: the player looks at the opponent's top card in a
  // view-only choice; the delayed draw is scheduled; the log never names it.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ["Mishra's Bauble"], library: Array(8).fill('Island') }, { phase: 'main1', ai: { ...t.base.ai, library: ['Shivan Dragon', ...Array(8).fill('Mountain')] } });
  await t.act(`activate("Mishra's Bauble")`);
  await t.progress(`p?.kind==='castModalChoice'||p?.kind==='zoneTarget'||s.pendingResolutionChoice?.resumeKey==='peekTop'`, 'the player target');
  if ((await kindNow()) === 'castModalChoice') await t.act('chooseModes(1)');
  else if ((await kindNow()) === 'zoneTarget') await t.act("zoneTarget('AI','ai')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='peekTop'`, 'the look');
  s = await t.raw();
  assert.deepEqual(s.pendingResolutionChoice.cards.map(c => c.name), ['Shivan Dragon'], 'the top card is shown');
  await shot('266-bauble-look');
  await t.cdp.evaluate(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled)b.click();`);
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice`, 'the Bauble resolves');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === "Mishra's Bauble"), 'the Bauble was sacrificed');
  assert.equal((s.delayedDraws || []).length, 1, 'the upkeep draw is scheduled');
  assert.ok(!s.logHistory.some(l => /Shivan Dragon/.test(l)), 'the card is not named');
  console.log("PASS 266c: Mishra's Bauble shows the player the opponent's top card privately and schedules the upkeep draw.");

  // 266d — Thassa, Deep-Dwelling: at the player's end step the Mulldrifter
  // is blinked (it draws two again).
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Thassa, Deep-Dwelling', 'Mulldrifter'], library: Array(8).fill('Island') }, { phase: 'main2' });
  s = await t.raw();
  const drifterAt = s.playerBattlefield.find(c => c.name === 'Mulldrifter').enteredAt;
  await walk(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, 'the end step blink target');
  await t.act("target('Mulldrifter','player')");
  await t.progress(`!s.stack.length&&!p&&s.playerHand.length===2`, 'the Mulldrifter returns and draws');
  s = await t.raw(); t.noFallback(s);
  assert.notEqual(s.playerBattlefield.find(c => c.name === 'Mulldrifter').enteredAt, drifterAt, 'a new object');
  console.log('PASS 266d: Thassa, Deep-Dwelling blinks the Mulldrifter at the end step; it draws two again.');

  // 267a — Hostage Taker exiles the opponent's Grizzly Bears until it leaves;
  // the player's own Murder kills the Taker and the Bears go home.
  const castAndAim = async (name, targetName, side) => {
    await t.act(`cast(${JSON.stringify(name)})`);
    await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting||p?.kind==='zoneTarget'`, `${name}'s target`);
    if ((await kindNow()) === 'zoneTarget') await t.act(`zoneTarget(${JSON.stringify(targetName)})`);
    else await t.act(`target(${JSON.stringify(targetName)},${JSON.stringify(side)})`);
  };
  await t.act('holdAi(true)');
  await t.load({ hand: ['Hostage Taker', 'Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp'], mana: { U: 1, B: 1, C: 2 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'] } });
  await t.act("cast('Hostage Taker')");
  await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, 'the hostage');
  await t.act("target('Grizzly Bears','ai')");
  await t.progress(`!s.stack.length&&!p&&s.aiExile.some(c=>c.name==='Grizzly Bears')`, 'the Bears exiled');
  s = await t.raw();
  assert.ok(s.aiExile.find(c => c.name === 'Grizzly Bears').exiledBy?.untilLeaves, 'exiled until the Taker leaves');
  await castAndAim('Murder', 'Hostage Taker', 'player');
  await t.progress(`!s.stack.length&&!p&&s.aiBattlefield.some(c=>c.name==='Grizzly Bears')`, 'the Bears return');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Hostage Taker'), 'the Taker died');
  assert.equal(s.aiExile.length, 0, 'nothing left in exile');
  console.log("PASS 267a: Hostage Taker exiles the opponent's Grizzly Bears; when the Taker dies, the Bears return to their owner.");

  // 267b — the hostage cast: the player casts the exiled Bears with black mana.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Hostage Taker'], battlefield: ['Swamp', 'Swamp'], mana: { U: 1, B: 1, C: 2 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'] } });
  await t.act("cast('Hostage Taker')");
  await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, 'the hostage');
  await t.act("target('Grizzly Bears','ai')");
  await t.progress(`!s.stack.length&&!p&&s.aiExile.some(c=>c.name==='Grizzly Bears')`, 'the Bears exiled');
  // The trigger's last pass can carry the table on to combat: a creature waits for a main phase.
  await walk(`(s.currentPhase==='main1'||s.currentPhase==='main2')&&!s.stack.length`, 'a main phase');
  await t.act("cast('Grizzly Bears')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')`, 'the Bears cast');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.filter(c => c.name === 'Swamp' && c.tapped).length, 2, 'paid {1}{G} with two Swamps');
  console.log('PASS 267b: the player casts the hostage Grizzly Bears from exile with black mana.');

  // 267c — Skyclave Apparition exiles the Hill Giant for good; when the
  // Apparition dies, the Giant's owner gets a 4/4 blue Illusion.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Skyclave Apparition', 'Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp'], mana: { W: 2, C: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await t.act("cast('Skyclave Apparition')");
  await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, 'the Apparition target');
  await t.act("target('Hill Giant','ai')");
  await t.progress(`!s.stack.length&&!p&&s.aiExile.some(c=>c.name==='Hill Giant')`, 'the Giant exiled');
  await castAndAim('Murder', 'Skyclave Apparition', 'player');
  await t.progress(`!s.stack.length&&!p&&s.aiBattlefield.some(c=>c.name==='Illusion')`, 'the Illusion');
  s = await t.raw(); t.noFallback(s);
  const illusion = s.aiBattlefield.find(c => c.name === 'Illusion');
  assert.equal(`${illusion.power}/${illusion.toughness}`, '4/4', 'an X/X with X = 4');
  assert.ok(s.aiExile.some(c => c.name === 'Hill Giant'), 'the Giant stays exiled');
  await shot('267-skyclave');
  console.log("PASS 267c: Skyclave Apparition exiles the Hill Giant; when it dies, the Giant's owner gets a 4/4 Illusion.");

  // 268a — Time Wipe: the player keeps the Mulldrifter in hand; every
  // creature on the table is destroyed.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Time Wipe'], battlefield: ['Mulldrifter', 'Grizzly Bears'], mana: { W: 2, U: 1, C: 2 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Serra Angel'] } });
  await t.act("cast('Time Wipe')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='timeWipe'`, 'the creature to keep');
  s = await t.raw();
  await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(s.playerBattlefield.find(c => c.name === 'Mulldrifter').instanceId)}).click();`);
  await t.cdp.until("const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;", 5000, 'the keep confirm');
  await t.cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.aiBattlefield.some(c=>c.name==='Serra Angel')`, 'the wipe');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerHand.map(c => c.name), ['Mulldrifter'], 'the Mulldrifter kept');
  assert.equal(s.playerBattlefield.filter(c => /creature/i.test(c.typeLine || '')).length, 0, 'no creature left');
  console.log('PASS 268a: Time Wipe returns the chosen Mulldrifter to hand and destroys every creature.');

  // 268b — Liliana of the Dark Realms' −3: the player picks -2/-2 and the
  // opponent's Grizzly Bears die.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Liliana of the Dark Realms', counters: { loyalty: 6 } }, 'Swamp', 'Swamp'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'] } });
  await t.act("activate('Liliana of the Dark Realms')");
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return true;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>b.textContent.includes('or -X'));if(!b)return false;b.click();return true;`, 8000, 'the −3');
  await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, 'the −3 target');
  await t.act("target('Grizzly Bears','ai')");
  await t.progress(`p&&p.kind==='chooseOne'&&p.labels?.includes('-2/-2')`, 'the sign');
  await button('/^-2\\/-2$/');
  await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()));`, 5000, 'Resolve');
  await button('/^Resolve [(]1/');
  await t.progress(`!s.stack.length&&!p&&!s.aiBattlefield.some(c=>c.name==='Grizzly Bears')`, 'the Bears die');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Liliana of the Dark Realms').counters.loyalty, 3, 'paid −3');
  console.log("PASS 268b: Liliana of the Dark Realms' −3 — the player picks -2/-2 and the Grizzly Bears die.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
