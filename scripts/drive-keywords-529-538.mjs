// The top-5,000 dead rows through the table (EDHREC clusters 529–538).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster529';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-529-538', fixtures: ['edhrec-tables-529'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 529a — Delina, Wild Mage: the human attacks AI with her beside a Craw
  // Wurm and aims the trigger as it goes on the stack (their own creatures
  // only — AI2's Hill Giant is not offered). The die shows 17: one token, and
  // the question whether to roll again. They roll again, a 4: a second token,
  // no further question. Each token is asked whom it attacks; both enter
  // tapped and attacking AI, and are exiled at end of combat.
  {
    // The page's die: services/gameEngine rollDie reads Math.random.
    const die = value => t.cdp.evaluate(value === null ? 'if(window.__chuckleRandom)Math.random=window.__chuckleRandom;'
      : `window.__chuckleRandom=window.__chuckleRandom||Math.random;Math.random=()=>${(value - 0.5) / 20};`);
    // Passes priority (and steps on) for the human until `condition` holds.
    const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
    const button = re => t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
    const option = async re => { await button(re); await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()));`, 5000, 'Resolve'); await button('/^Resolve [(]1/'); };
    const wurms = state => state.playerBattlefield.filter(c => c.isToken && c.name === 'Craw Wurm');
    try {
      await t.act('holdAi(true)');
      await t.load({ hand: [], battlefield: ['Delina, Wild Mage', 'Craw Wurm'], mana: {}, library: Array(8).fill('Plains') },
        { phase: 'declareAttackers', ai2: { ...t.base.ai2, battlefield: ['Hill Giant'] } });
      await t.act("attack('Delina, Wild Mage','ai')");
      await walk(`p?.kind==='zoneTarget'`, "Delina's target");
      assert.deepEqual((await t.prompt()).candidates, ['Delina, Wild Mage', 'Craw Wurm'], "only the human's own creatures are offered");
      await t.act("zoneTarget('Craw Wurm')");
      await die(17);
      await t.progress(`s.pendingResolutionChoice?.resumeKey==='rollTable'`, 'the roll-again question');
      let p = await t.prompt();
      assert.deepEqual([p.choiceKind, p.labels, p.choiceNote], ['options', ['Roll again', 'Stop rolling'], 'You rolled 17. 1 token so far.'], 'asked after the 17');
      s = await t.raw();
      assert.ok(s.logHistory.some(l => /\[Dice\] PLAYER rolls a d20 for "Delina, Wild Mage": 17\./.test(l)) && s.stack.length === 1 && !wurms(s).length, 'the roll is logged; no token yet');
      assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Roll again/, 'the question is on the table');
      await shot('529-tables');
      await die(4);
      await t.act('resolutionChoice(0)');
      await t.progress(`s.pendingAsEntersChoice?.kind==='attackingDefender'`, 'whom the first token attacks');
      await die(null);
      s = await t.raw();
      assert.ok(s.logHistory.some(l => /"Delina, Wild Mage": PLAYER rolls again\./.test(l)) && s.logHistory.some(l => /rolls a d20 for "Delina, Wild Mage": 4\./.test(l)) && !s.pendingResolutionChoice, 'a 4: no further question');
      const first = s.pendingAsEntersChoice.cardId;
      await option('/^Chandra$/');
      await t.progress(`s.pendingAsEntersChoice?.kind==='attackingDefender'&&s.pendingAsEntersChoice.cardId!==${JSON.stringify(first)}`, 'whom the second token attacks');
      await option('/^Chandra$/');
      await t.progress(`!s.pendingAsEntersChoice&&!s.stack.length&&s.playerBattlefield.filter(c=>c.isToken&&c.name==='Craw Wurm').length===2`, 'the tokens');
      s = await t.raw(); t.noFallback(s);
      assert.deepEqual(wurms(s).map(c => [c.typeLine, !!c.tapped, !!c.attacking, c.attackingPlayer]), Array(2).fill(['Token Creature — Wurm', true, true, 'ai']), 'two tokens, tapped and attacking AI');
      await t.act('holdAi(false)');
      await walk(`s.currentPhase==='main2'&&!s.stack.length`, 'combat over', 45000);
      s = await t.raw(); t.noFallback(s);
      assert.deepEqual([wurms(s).length, s.aiLife, s.playerBattlefield.map(c => c.name)], [0, 25, ['Delina, Wild Mage', 'Craw Wurm']], 'fifteen to AI; the tokens are gone');
      assert.ok(s.logHistory.some(l => /exiles 2 token\(s\) created by "Delina, Wild Mage"/.test(l)), 'exiled at end of combat');
    } finally { await die(null); }
    console.log("PASS 529a: Delina, Wild Mage — the human aims the attack trigger at their Craw Wurm (AI2's Hill Giant is not offered), rolls a 17 and is asked whether to roll again, rolls a 4, names AI for each token; two Wurm tokens enter tapped and attacking and are exiled at end of combat.");
  }

  // 529b — Ancient Brass Dragon: its combat damage to AI rolls a 9, and the
  // reflexive ability asks for its targets with the number known: every
  // creature card of mana value 9 or less in any graveyard (not the Lightning
  // Bolt). With AI's Craw Wurm picked, its Hill Giant is refused (10 is over
  // the total) and the human's own Grizzly Bears fits; both enter under the
  // human's control.
  {
    const die = value => t.cdp.evaluate(value === null ? 'if(window.__chuckleRandom)Math.random=window.__chuckleRandom;'
      : `window.__chuckleRandom=window.__chuckleRandom||Math.random;Math.random=()=>${(value - 0.5) / 20};`);
    const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
    const pick = id => t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(id)}).click();`);
    try {
      await t.act('holdAi(true)');
      await t.load({ hand: [], battlefield: [{ name: 'Ancient Brass Dragon', attacking: 'ai', tapped: true }], graveyard: ['Grizzly Bears'], mana: {}, library: Array(8).fill('Plains') },
        { phase: 'declareBlockers', blocksDeclared: true, blocksDeclaredBy: { ai: true, ai2: true, ai3: true, player: true },
          ai: { ...t.base.ai, graveyard: ['Craw Wurm', 'Hill Giant'] }, ai2: { ...t.base.ai2, graveyard: ['Lightning Bolt'] } });
      await die(9);
      await t.act('holdAi(false)');
      await walk(`p?.kind==='zoneTarget'`, 'the reflexive targets', 45000);
      await die(null);
      await t.act('holdAi(true)');
      s = await t.raw();
      assert.deepEqual([(await t.prompt()).candidates, s.aiLife, s.stack.map(i => i.card.name)], [['Grizzly Bears', 'Craw Wurm', 'Hill Giant'], 33, ['Ancient Brass Dragon Reflexive Trigger']],
        'seven to AI; every creature card of mana value 9 or less is offered, not the Bolt');
      assert.ok(s.logHistory.some(l => /\[Dice\] PLAYER rolls a d20 for "Ancient Brass Dragon": 9\./.test(l)), 'the roll is logged before the targets are chosen');
      assert.match(await t.cdp.evaluate('return document.body.innerText;'), /total mana value 9 or less/i, 'the cap is on the table');
      const id = (seat, name) => s[seat + 'Graveyard'].find(c => c.name === name).instanceId;
      await pick(id('ai', 'Craw Wurm'));
      await pick(id('ai', 'Hill Giant'));
      await pick(id('player', 'Grizzly Bears'));
      assert.match(await t.cdp.evaluate('return document.body.innerText;'), /8\/9 mana value chosen/, 'the Giant was refused: 6 + 2 chosen');
      await t.cdp.evaluate(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled)b.click();`);
      await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Craw Wurm')`, 'the creatures return');
      s = await t.raw(); t.noFallback(s);
      assert.deepEqual([s.playerBattlefield.map(c => [c.name, c.owner]), s.aiGraveyard.map(c => c.name), s.playerGraveyard.length, s.ai2Graveyard.map(c => c.name)],
        [[['Ancient Brass Dragon', 'player'], ['Craw Wurm', 'ai'], ['Grizzly Bears', 'player']], ['Hill Giant'], 0, ['Lightning Bolt']], "AI's Wurm and the human's Bears under the human's control");
    } finally { await die(null); }
    console.log("PASS 529b: Ancient Brass Dragon — combat damage rolls a 9; the reflexive ability offers every creature card of mana value 9 or less in the graveyards, refuses AI's Hill Giant on top of its Craw Wurm, and puts the Wurm and the human's Grizzly Bears onto the battlefield under the human's control.");
  }

  // 529c — Treasure Chest: the human pays {4} and sacrifices it, the die
  // shows 20, and they search: the whole library is offered and one card must
  // be found. They find Sol Ring, are asked where the artifact goes, and put
  // it onto the battlefield; the library is shuffled.
  {
    const die = value => t.cdp.evaluate(value === null ? 'if(window.__chuckleRandom)Math.random=window.__chuckleRandom;'
      : `window.__chuckleRandom=window.__chuckleRandom||Math.random;Math.random=()=>${(value - 0.5) / 20};`);
    try {
      await t.act('holdAi(true)');
      await t.load({ hand: [], battlefield: ['Treasure Chest'], mana: { C: 4 }, library: ['Plains', 'Sol Ring', 'Craw Wurm', ...Array(5).fill('Plains')] }, { phase: 'main1' });
      await die(20);
      await t.act("activate('Treasure Chest')");
      await t.progress(`p?.kind==='resolutionChoice'&&p.payload?.stage==='find'`, 'the search');
      await die(null);
      let p = await t.prompt();
      s = await t.raw();
      assert.deepEqual([p.choiceKind, p.min, p.max, p.cards.length, s.playerGraveyard.map(c => c.name), s.playerManaPool.C], ['cards', 1, 1, 8, ['Treasure Chest'], 0], 'sacrificed for {4}; the whole library is offered and one card must be found');
      assert.ok(s.logHistory.some(l => /\[Dice\] 20 — Search your library for a card\./.test(l)), 'the 20 is logged');
      await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(p.cards.find(c => c.name === 'Sol Ring').instanceId)}).click();`);
      await t.cdp.evaluate(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled)b.click();`);
      await t.progress(`p?.kind==='resolutionChoice'&&p.payload?.stage==='put'`, 'where the artifact goes');
      p = await t.prompt();
      assert.deepEqual(p.labels, ['Put "Sol Ring" onto the battlefield', 'Put "Sol Ring" into your hand'], 'an artifact may go onto the battlefield');
      await t.act('resolutionChoice(0)');
      await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Sol Ring')`, 'the Sol Ring enters');
      s = await t.raw(); t.noFallback(s);
      assert.deepEqual([s.playerBattlefield.map(c => c.name), s.playerHand.length, s.playerLibrary.length], [['Sol Ring'], 0, 7], 'Sol Ring on the battlefield, seven cards left');
    } finally { await die(null); }
    console.log('PASS 529c: Treasure Chest — sacrificed for {4}, the die shows 20; the human finds Sol Ring in their library, is asked where the artifact goes and puts it onto the battlefield.');
  }

  // 529d — The Deck of Many Things: with an empty hand the human pays {2},
  // taps it and the die shows 20 (nothing comes off it). Every creature card
  // in a graveyard is offered and one must be chosen; they take AI's Craw
  // Wurm, which enters under their control marked for its owner's loss.
  {
    const die = value => t.cdp.evaluate(value === null ? 'if(window.__chuckleRandom)Math.random=window.__chuckleRandom;'
      : `window.__chuckleRandom=window.__chuckleRandom||Math.random;Math.random=()=>${(value - 0.5) / 20};`);
    try {
      await t.act('holdAi(true)');
      await t.load({ hand: [], battlefield: ['The Deck of Many Things'], graveyard: ['Grizzly Bears'], mana: { C: 2 }, library: Array(8).fill('Plains') },
        { phase: 'main1', ai: { ...t.base.ai, graveyard: ['Craw Wurm', 'Lightning Bolt'] } });
      await die(20);
      await t.act("activate('The Deck of Many Things')");
      await t.progress(`p?.kind==='resolutionChoice'&&p.payload?.stage==='raise'`, 'the creature card');
      await die(null);
      const p = await t.prompt();
      s = await t.raw();
      assert.deepEqual([p.choiceKind, p.min, p.max, p.cards.map(c => c.name)], ['cards', 1, 1, ['Grizzly Bears', 'Craw Wurm']], 'every creature card in a graveyard, and one must be chosen');
      assert.ok(s.logHistory.some(l => /\[Dice\] PLAYER subtracts 0 \(cards in hand\): 20\./.test(l)), 'the hand is counted and logged');
      await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(p.cards.find(c => c.name === 'Craw Wurm').instanceId)}).click();`);
      await t.cdp.evaluate(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled)b.click();`);
      await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Craw Wurm')`, 'the Wurm enters');
      s = await t.raw(); t.noFallback(s);
      const wurm = s.playerBattlefield.find(c => c.name === 'Craw Wurm');
      assert.deepEqual([wurm.owner, wurm.diesOwnerLoses, s.aiGraveyard.map(c => c.name), s.playerBattlefield.find(c => c.name === 'The Deck of Many Things').tapped],
        ['ai', { controller: 'player', owner: 'ai', sourceName: 'The Deck of Many Things' }, ['Lightning Bolt'], true], "AI's Wurm under the human's control, watched");
    } finally { await die(null); }
    console.log("PASS 529d: The Deck of Many Things — with an empty hand the die shows 20; the human is offered every creature card in a graveyard, takes AI's Craw Wurm, and it enters under their control: when it dies, AI loses the game.");
  }

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
