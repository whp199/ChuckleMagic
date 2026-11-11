// The top-5,000 dead rows through the table (EDHREC clusters 529–538).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster529';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-529-538', fixtures: ['edhrec-tables-529', 'edhrec-seasons-530', 'edhrec-freecast-531', 'edhrec-stolen-532', 'edhrec-likeness-533', 'edhrec-werewolves-534', 'edhrec-restrictions-535', 'edhrec-shields-536', 'edhrec-kicker-537', 'edhrec-keywords-538'] });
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

  // 530a — Great Train Heist: the human pays for all three spree modes in
  // their first main phase and is offered only the opponents for the third;
  // their tapped creatures untap and get +1/+0 and first strike, no combat is
  // added outside combat, and the Treasure trigger watches AI for the turn.
  // Cast again in their combat phase for the untap alone, an additional combat
  // phase is created.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Great Train Heist'], battlefield: [{ name: 'Grizzly Bears', tapped: true }, { name: 'Hill Giant', tapped: true }], mana: { R: 3, C: 4 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
    await t.act("cast('Great Train Heist')");
    await t.progress(`p?.kind==='castModalChoice'`, '530a: the spree modes');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Spree: each chosen mode adds its own cost — mode 1 \{2\}\{R\}, mode 2 \{2\}, mode 3 \{R\}/, 'the spree costs are shown');
    await shot('530-seasons');
    await t.act('chooseModes(0,1,2)');
    await t.progress(`p?.kind==='zoneTarget'`, '530a: the opponent picker');
    assert.deepEqual([...(await t.prompt()).candidates].sort(), ['AI', 'AI2', 'AI3'], 'only opponents are offered');
    await t.act("zoneTarget('AI')");
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Great Train Heist')`, '530a: the Heist resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => [c.name, !!c.tapped, c.tempPower || 0, (c.tempKeywordGrants || []).map(g => g.keyword)]), (s.extraCombats || []).length,
      (s.emblems || []).map(e => [e.controller, e.targetSeat, !!e.thisTurn]), Object.values(s.playerManaPool).reduce((n, v) => n + v, 0)],
    [[['Grizzly Bears', false, 1, ['first strike']], ['Hill Giant', false, 1, ['first strike']]], 0, [['player', 'ai', true]], 0], 'untapped, pumped, the trigger bound to AI, {2}{R}{R}{R}{2} paid, no combat added in a main phase');

    await t.act('holdAi(true)');
    await t.load({ hand: ['Great Train Heist'], battlefield: [{ name: 'Grizzly Bears', tapped: true }], mana: { R: 2, C: 2 }, library: Array(8).fill('Plains') }, { phase: 'beginCombat' });
    await t.act("cast('Great Train Heist')");
    await t.progress(`p?.kind==='castModalChoice'`, '530a: the modes, in combat');
    await t.act('chooseModes(0)');
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Great Train Heist')`, '530a: the untap in combat');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => !!c.tapped), (s.extraCombats || []).map(g => [g.after, g.controller])], [[false], [['combat', 'player']]], 'an additional combat phase follows this one');
    console.log('PASS 530a: Great Train Heist — the human pays for all three modes and names AI (only opponents are offered): the tapped creatures untap with +1/+0 and first strike and the Treasure trigger watches AI this turn; cast in their combat phase for the untap, an additional combat phase is created.');
  }

  // 530b — Smuggler's Surprise: all three modes. The human mills four, is
  // offered only the creature and land cards among them and takes Colossal
  // Dreadmaw and Forest; is then offered the creature cards in hand and puts
  // the Dreadmaw and Grizzly Bears onto the battlefield; only the Dreadmaw
  // (power 6) gains hexproof and indestructible.
  {
    const pick = async (...names) => {
      const cards = (await t.prompt()).cards, used = new Set();
      for (const name of names) { const hit = cards.find(c => c.name === name && !used.has(c.instanceId)); used.add(hit.instanceId); await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(hit.instanceId)}).click();`); }
      await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
    };
    await t.act('holdAi(true)');
    await t.load({ hand: ["Smuggler's Surprise", 'Craw Wurm', 'Grizzly Bears'], battlefield: ['Wind Drake'], mana: { G: 2, C: 7 },
      library: ['Forest', 'Lightning Bolt', 'Llanowar Elves', 'Colossal Dreadmaw', ...Array(6).fill('Plains')] }, { phase: 'main1' });
    await t.act(`cast(${JSON.stringify("Smuggler's Surprise")})`);
    await t.progress(`p?.kind==='castModalChoice'`, '530b: the spree modes');
    await t.act('chooseModes(0,1,2)');
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='modeStep'`, '530b: the milled cards');
    let p = await t.prompt();
    assert.deepEqual([p.cards.map(c => c.name).sort(), p.min, p.max], [['Colossal Dreadmaw', 'Forest', 'Llanowar Elves'], 0, 2], 'the creature and land cards among the four milled, up to two');
    await pick('Colossal Dreadmaw', 'Forest');
    await t.progress(`p?.kind==='resolutionChoice'&&p.cards.some(c=>c.name==='Craw Wurm')`, '530b: the hand');
    p = await t.prompt();
    assert.deepEqual([p.cards.map(c => c.name).sort(), p.max], [['Colossal Dreadmaw', 'Craw Wurm', 'Grizzly Bears'], 2], 'the creature cards in hand, the Dreadmaw just taken among them');
    await pick('Colossal Dreadmaw', 'Grizzly Bears');
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==="Smuggler's Surprise")`, '530b: the Surprise resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => [c.name, (c.tempKeywordGrants || []).map(g => g.keyword)]), s.playerHand.map(c => c.name).sort(), s.playerGraveyard.map(c => c.name).sort()],
      [[['Wind Drake', []], ['Grizzly Bears', []], ['Colossal Dreadmaw', ['hexproof', 'indestructible']]], ['Craw Wurm', 'Forest'], ['Lightning Bolt', 'Llanowar Elves', "Smuggler's Surprise"]],
      'the Dreadmaw and the Bears enter; only power 4 or greater is protected');
    console.log("PASS 530b: Smuggler's Surprise — the human mills four and takes Colossal Dreadmaw and Forest from among them, puts the Dreadmaw and Grizzly Bears from hand onto the battlefield, and only the Dreadmaw gains hexproof and indestructible.");
  }

  // 530c — Lively Dirge: both modes. The human searches their library and
  // puts Llanowar Elves into their graveyard, then is offered the creature
  // cards of mana value 4 or less there; Grizzly Bears and Wind Drake total 5
  // and are asked again; Wind Drake and the Elves return.
  {
    const pick = async (...names) => {
      const cards = (await t.prompt()).cards;
      for (const name of names) await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(cards.find(c => c.name === name).instanceId)}).click();`);
      await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
    };
    await t.act('holdAi(true)');
    await t.load({ hand: ['Lively Dirge'], battlefield: [], graveyard: ['Grizzly Bears', 'Wind Drake', 'Opt'], mana: { B: 1, C: 4 },
      library: ['Forest', 'Craw Wurm', 'Llanowar Elves', 'Lightning Bolt', ...Array(4).fill('Plains')] }, { phase: 'main1' });
    await t.act("cast('Lively Dirge')");
    await t.progress(`p?.kind==='castModalChoice'`, '530c: the spree modes');
    await t.act('chooseModes(0,1)');
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='librarySearchChoice'`, '530c: the search');
    let p = await t.prompt();
    assert.deepEqual([p.cards.length, p.min, p.max], [8, 1, 1], 'any card of the library, and one must be found');
    await pick('Llanowar Elves');
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='modeStep'`, '530c: the return');
    p = await t.prompt();
    assert.deepEqual([p.cards.map(c => c.name).sort(), p.max], [['Grizzly Bears', 'Llanowar Elves', 'Wind Drake'], 2], 'creature cards of mana value 4 or less, the Elves just found among them');
    const firstStage = p.payload.stage;
    await pick('Grizzly Bears', 'Wind Drake');
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='modeStep'&&p.payload.stage!==${JSON.stringify(firstStage)}`, '530c: asked again');
    s = await t.raw();
    assert.deepEqual(s.playerBattlefield.map(c => c.name), [], 'a total of 5 is refused: nothing returned');
    await pick('Wind Drake', 'Llanowar Elves');
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Lively Dirge')`, '530c: the Dirge resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => c.name).sort(), s.playerGraveyard.map(c => c.name).sort(), s.playerLibrary.length], [['Llanowar Elves', 'Wind Drake'], ['Grizzly Bears', 'Lively Dirge', 'Opt'], 7], 'the Drake and the Elves return');
    console.log('PASS 530c: Lively Dirge — the human searches Llanowar Elves into their graveyard, is refused Grizzly Bears with Wind Drake (total mana value 5) and asked again, and returns Wind Drake and the Elves to the battlefield.');
  }

  // 530d — Final Showdown: all three modes. Asked which creature gains
  // indestructible, the human keeps Grizzly Bears; Serra Angel and AI's Craw
  // Wurm are destroyed, and AI's Darksteel Myr with them, its own
  // indestructible lost with its abilities.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Final Showdown'], battlefield: ['Grizzly Bears', 'Serra Angel', 'Sol Ring'], mana: { W: 3, C: 5 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Craw Wurm', 'Darksteel Myr'] } });
    await t.act("cast('Final Showdown')");
    await t.progress(`p?.kind==='castModalChoice'`, '530d: the spree modes');
    await t.act('chooseModes(0,1,2)');
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='modeStep'`, '530d: the creature');
    const p = await t.prompt();
    s = await t.raw();
    assert.deepEqual([p.cards.map(c => c.name), p.min, p.max, s.aiBattlefield.map(c => c.name)], [['Grizzly Bears', 'Serra Angel'], 1, 1, ['Craw Wurm', 'Darksteel Myr']], 'one of their creatures, and nothing destroyed yet');
    await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(p.cards[0].instanceId)}).click();`);
    await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Final Showdown')`, '530d: the Showdown resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => c.name), s.playerGraveyard.map(c => c.name).sort(), s.aiBattlefield.map(c => c.name), s.aiGraveyard.map(c => c.name).sort()],
      [['Grizzly Bears', 'Sol Ring'], ['Final Showdown', 'Serra Angel'], [], ['Craw Wurm', 'Darksteel Myr']], 'only the chosen Bears survive');
    console.log("PASS 530d: Final Showdown — asked which creature gains indestructible, the human keeps Grizzly Bears; Serra Angel, AI's Craw Wurm and its Darksteel Myr, which lost its own indestructible, are destroyed.");
  }

  // 530e — Season of Gathering: the budget picker. One {P}, one {P}{P}, and
  // the {P}{P}{P} mode can no longer be added; two more {P} spend the five.
  // The human puts three counters, one creature asked for each, then names
  // enchantment: AI's Glorious Anthem is destroyed, the Sol Rings stay.
  {
    const row = (index, sign) => t.cdp.evaluate(`const b=document.querySelector('[data-cm-budget-row="${index}"] button[aria-label^="${sign > 0 ? 'Add' : 'Remove'}"]');if(b.disabled)return false;b.click();return true;`);
    const creature = async name => {
      await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='modeStep'&&p.choiceKind==='cards'`, '530e: a creature');
      const p = await t.prompt();
      await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(p.cards.find(c => c.name === name).instanceId)}).click();`);
      await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
      await t.cdp.until(`return window.__chuckle.state.pendingResolutionChoice?.payload?.stage!==${JSON.stringify(p.payload.stage)};`, 10000, '530e: the next question');
    };
    await t.act('holdAi(true)');
    await t.load({ hand: ['Season of Gathering'], battlefield: ['Grizzly Bears', 'Hill Giant', 'Sol Ring'], mana: { G: 2, C: 4 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Glorious Anthem', 'Sol Ring'] } });
    await t.act("cast('Season of Gathering')");
    await t.progress(`p?.kind==='castModalChoice'`, '530e: the budget');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Choose modes worth up to 5 \{P\}/, 'the budget is stated');
    assert.deepEqual([await row(0, 1), await row(1, 1), await row(2, 1), await row(0, 1), await row(0, 1), await row(0, 1)], [true, true, false, true, true, false], 'five {P}: the {P}{P}{P} mode no longer fits, nor a sixth {P}');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Continue \(5 \/ 5 \{P\}\)/, 'five of five spent');
    await t.cdp.evaluate(`[...document.querySelectorAll('[role=dialog] button')].find(b=>/^Continue/.test(b.textContent)).click();`);
    await creature('Grizzly Bears'); await creature('Grizzly Bears'); await creature('Hill Giant');
    await t.progress(`p?.kind==='resolutionChoice'&&p.choiceKind==='options'`, '530e: the type');
    assert.deepEqual((await t.prompt()).labels, ['Artifact', 'Enchantment'], 'artifact or enchantment');
    await t.cdp.evaluate(`[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent.trim()==='Enchantment').click();`);
    await t.cdp.evaluate(`[...document.querySelectorAll('[role=dialog] button')].find(b=>/^Resolve/.test(b.textContent)).click();`);
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Season of Gathering')`, '530e: the Season resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => [c.name, c.counters?.['+1/+1'] || 0]), s.aiBattlefield.map(c => c.name), s.aiGraveyard.map(c => c.name), s.stack.at(-1) ?? null],
      [[['Grizzly Bears', 2], ['Hill Giant', 1], ['Sol Ring', 0]], ['Sol Ring'], ['Glorious Anthem'], null], 'three counters where they were put; the enchantment destroyed');
    assert.deepEqual(s.playerBattlefield.slice(0, 2).map(c => [...new Set((c.tempKeywordGrants || []).map(g => g.keyword))]), [['vigilance', 'trample'], ['vigilance', 'trample']], 'vigilance and trample for the turn');
    console.log("PASS 530e: Season of Gathering — the budget picker takes {P} three times and {P}{P} once and refuses more; the human puts two counters on Grizzly Bears and one on Hill Giant, each asked in turn, then names enchantment and AI's Glorious Anthem is destroyed.");
  }

  // 530f — Season of the Burrow: {P}{P} and {P}{P}{P}. The human aims the
  // exile at AI's Craw Wurm on the battlefield and the return at Llanowar
  // Elves in their own graveyard (the Craw Wurm there costs too much to be
  // offered); AI draws for its exiled Wurm and the Elves return with an
  // indestructible counter.
  {
    const row = index => t.cdp.evaluate(`document.querySelector('[data-cm-budget-row="${index}"] button[aria-label^="Add"]').click();`);
    await t.act('holdAi(true)');
    await t.load({ hand: ['Season of the Burrow'], battlefield: [], graveyard: ['Llanowar Elves', 'Craw Wurm'], mana: { W: 2, C: 3 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Craw Wurm', 'Forest'] } });
    const aiHand = (await t.raw()).aiHand.length;
    await t.act("cast('Season of the Burrow')");
    await t.progress(`p?.kind==='castModalChoice'`, '530f: the budget');
    await row(1); await row(2);
    await t.cdp.evaluate(`[...document.querySelectorAll('[role=dialog] button')].find(b=>/^Continue/.test(b.textContent)).click();`);
    await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, '530f: the permanent to exile');
    await t.act("target('Craw Wurm','ai')");
    await t.progress(`p?.kind==='zoneTarget'`, '530f: the card to return');
    assert.deepEqual((await t.prompt()).candidates, ['Llanowar Elves'], 'only the permanent card of mana value 3 or less');
    await t.act("zoneTarget('Llanowar Elves')");
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Season of the Burrow')`, '530f: the Season resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => [c.name, c.counters?.indestructible || 0]), s.aiExile.map(c => c.name), s.aiBattlefield.map(c => c.name), s.aiHand.length - aiHand, s.playerGraveyard.map(c => c.name).sort()],
      [[['Llanowar Elves', 1]], ['Craw Wurm'], ['Forest'], 1, ['Craw Wurm', 'Season of the Burrow']], 'the Wurm exiled and a card for AI; the Elves back with the counter');
    console.log("PASS 530f: Season of the Burrow — {P}{P} and {P}{P}{P}: the human exiles AI's Craw Wurm, AI draws a card, and Llanowar Elves (the only card of mana value 3 or less offered) returns from the graveyard with an indestructible counter.");
  }

  // 530g — Season of Loss, AI's, on the stack: as each player sacrifices a
  // creature the human, with two, is asked which and gives up Grizzly Bears;
  // AI gives up its own. The next sacrifice takes the Craw Wurm unasked.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Grizzly Bears', 'Craw Wurm'], mana: {}, library: Array(8).fill('Plains') },
      { phase: 'main1', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: ['Hill Giant'] }, stack: [{ card: 'Season of Loss', controller: 'ai' }] });
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='modeStep'`, '530g: the sacrifice');
    const p = await t.prompt();
    s = await t.raw();
    assert.deepEqual([p.cards.map(c => c.name), p.who, p.min, p.max, s.aiBattlefield.map(c => c.name)], [['Grizzly Bears', 'Craw Wurm'], 'player', 1, 1, ['Hill Giant']], 'the human chooses among their own; AI has sacrificed nothing yet');
    await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(p.cards[0].instanceId)}).click();`);
    await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
    await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Season of Loss')`, '530g: the Season resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => c.name), s.playerGraveyard.map(c => c.name), s.aiBattlefield.map(c => c.name), s.aiGraveyard.map(c => c.name).sort()],
      [[], ['Grizzly Bears', 'Craw Wurm'], [], ['Hill Giant', 'Season of Loss']], 'Bears first, as chosen; then the Wurm, the only creature left');
    console.log("PASS 530g: Season of Loss — AI's, as it resolves the human is asked which of their two creatures to sacrifice and gives up Grizzly Bears while AI gives up its Hill Giant; the next round takes the Craw Wurm unasked.");
  }

  // 531a — Malcolm, Alluring Scoundrel: with three chorus counters it deals
  // combat damage; the fourth counter, the draw (Craw Wurm), and the human is
  // asked which card to discard. They discard the Wurm and are offered it
  // from their graveyard: cast without paying its mana cost, it enters.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Forest'], battlefield: [{ name: 'Malcolm, Alluring Scoundrel', attacking: true, tapped: true, counters: { chorus: 3 } }], library: ['Craw Wurm', ...Array(7).fill('Plains')] },
      { phase: 'declareBlockers', blocksDeclared: true, ai: { ...t.base.ai, battlefield: [] } });
    await t.cdp.evaluate('window.__chuckle.do.combat();');
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='findCastDiscard'`, "Malcolm's discard");
    s = await t.raw();
    assert.deepEqual([s.playerBattlefield.find(c => /^Malcolm/.test(c.name)).counters.chorus, s.pendingResolutionChoice.cards.map(c => c.name), s.pendingResolutionChoice.min, s.pendingResolutionChoice.max],
      [4, ['Forest', 'Craw Wurm'], 1, 1], 'the fourth counter, the Wurm drawn, one card to discard');
    await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([q.cards.find(c=>c.name==='Craw Wurm').instanceId]);return true;`);
    await t.progress(`p?.kind==='resolutionCast'`, 'the free cast window');
    s = await t.raw();
    assert.deepEqual([(await t.prompt()).cards, s.playerGraveyard.map(c => c.name), s.playerHand.map(c => c.name)], [['Craw Wurm'], ['Craw Wurm'], ['Forest']], 'the discarded Wurm is offered from the graveyard');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Cast Craw Wurm without paying its mana cost/, 'the cast is offered for free');
    await shot('531-freecast');
    await t.act('chooseModes(0)');
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Craw Wurm')`, 'the Wurm enters');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerGraveyard.length, s.playerHand.map(c => c.name), Object.values(s.playerManaPool).reduce((a, b) => a + b, 0), s.pendingResolutionCast ?? null],
      [0, ['Forest'], 0, null], 'cast from the graveyard, nothing paid');
    assert.ok(s.logHistory.some(l => /"Malcolm, Alluring Scoundrel": PLAYER casts "Craw Wurm" from their graveyard/.test(l)), 'the free cast is logged');
    console.log('PASS 531a: Malcolm, Alluring Scoundrel — its fourth chorus counter; the human draws Craw Wurm, chooses it as the discard and casts it from their graveyard without paying its mana cost.');
  }

  // 531b — The Key to the Vault: the equipped Grizzly Bears deals 2, so the
  // human looks at two cards — Forest and Hill Giant. The land is refused as
  // the card to exile; they exile the Giant (the Forest goes to the bottom)
  // and cast it for free.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [{ name: 'Grizzly Bears', attacking: true, tapped: true }, { name: 'The Key to the Vault', attachedToName: 'Grizzly Bears' }], library: ['Forest', 'Hill Giant', ...Array(6).fill('Plains')] },
      { phase: 'declareBlockers', blocksDeclared: true, ai: { ...t.base.ai, battlefield: [] } });
    await t.cdp.evaluate('window.__chuckle.do.combat();');
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='findCastExile'`, "the Key's look");
    s = await t.raw();
    const forest = s.playerLibrary[0].instanceId, giant = s.playerLibrary[1].instanceId;
    assert.deepEqual([s.pendingResolutionChoice.cards.map(c => c.name), s.pendingResolutionChoice.selectableIds, s.pendingResolutionChoice.min, s.pendingResolutionChoice.max],
      [['Forest', 'Hill Giant'], [giant], 0, 1], 'two cards looked at (2 damage); only the nonland card may be exiled');
    assert.ok(!s.logHistory.some(l => /Hill Giant/.test(l)), 'the look names no card');
    await t.act(`resolutionChoice(${JSON.stringify([forest])})`);
    await t.sleep(300);
    assert.equal((await t.raw()).pendingResolutionChoice?.resumeKey, 'findCastExile', 'the land is refused');
    await t.act(`resolutionChoice(${JSON.stringify([giant])})`);
    await t.progress(`p?.kind==='resolutionCast'`, 'the free cast window');
    s = await t.raw();
    assert.deepEqual([(await t.prompt()).cards, s.playerExile.map(c => c.name), s.playerLibrary.at(-1).name, s.playerLibrary.length], [['Hill Giant'], ['Hill Giant'], 'Forest', 7], 'the Giant exiled, the Forest on the bottom');
    await t.act('chooseModes(0)');
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant')`, 'the Giant enters');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerExile.length, Object.values(s.playerManaPool).reduce((a, b) => a + b, 0)], [0, 0], 'cast from exile, nothing paid');
    console.log('PASS 531b: The Key to the Vault — the equipped Bears deals 2: the human looks at Forest and Hill Giant, the land is refused, the Giant is exiled and cast for free, and the Forest goes to the bottom.');
  }

  // 531c — Powerbalance: AI casts Grizzly Bears; the human is asked whether
  // to reveal, reveals their own Grizzly Bears (the same mana value) and casts
  // it for free, above AI's.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Powerbalance'], library: ['Grizzly Bears', ...Array(7).fill('Plains')] },
      { phase: 'main1', activePlayer: 'ai', priority: 'ai', ai: { ...t.base.ai, hand: ['Grizzly Bears'], battlefield: [], mana: { G: 2 } } });
    await t.cdp.evaluate("const s=window.__chuckle.state;return window.__chuckle.do.aiActions('ai',[{type:'CAST_SPELL',cardId:s.aiHand[0].instanceId}]);");
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='findCastReveal'`, "Powerbalance's reveal question");
    s = await t.raw();
    assert.deepEqual([s.pendingResolutionChoice.labels, s.stack.map(i => i.card.name)], [['Reveal the top card of your library', 'Decline'], ['Grizzly Bears', 'Powerbalance Cast Trigger']], 'asked with the trigger above AI\'s spell');
    assert.ok(!s.logHistory.some(l => /reveals/.test(l)), 'nothing is revealed before the answer');
    await t.act('resolutionChoice(0)');
    await t.progress(`p?.kind==='resolutionCast'`, 'the free cast window');
    s = await t.raw();
    assert.deepEqual((await t.prompt()).cards, ['Grizzly Bears'], 'the revealed Bears is offered');
    assert.ok(s.logHistory.some(l => /\[Reveal\] "Powerbalance": PLAYER reveals "Grizzly Bears" from the top of their library\./.test(l)), 'the reveal is logged');
    await t.act('chooseModes(0)');
    await t.cdp.until(`const s=window.__chuckle.state;return s.stack.length===2&&!s.pendingResolutionCast&&s.stack[1].controller==='player';`, 10000, 'the free Bears on the stack');
    s = await t.raw();
    assert.deepEqual([s.stack.map(i => [i.card.name, i.controller]), s.stack[1].castFrom], [[['Grizzly Bears', 'ai'], ['Grizzly Bears', 'player']], 'library'], "the human's Bears above AI's, cast from the library");
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')&&s.aiBattlefield.some(c=>c.name==='Grizzly Bears')`, 'both Bears');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerLibrary.length, s.playerExile.length], [7, 0], 'the card left the library for the stack');
    console.log("PASS 531c: Powerbalance — AI casts Grizzly Bears; the human chooses to reveal, shows their own Grizzly Bears and casts it without paying its mana cost.");
  }

  // 531d — Silent-Blade Oni: it deals combat damage to AI; the human is
  // shown AI's hand (Forest, Hill Giant, Lightning Bolt), then offered its
  // two spells, and casts the Hill Giant. The Forest and the Bolt are back in
  // AI's hand, and the table's log names neither.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [{ name: 'Silent-Blade Oni', attacking: true, tapped: true }], library: Array(8).fill('Plains') },
      { phase: 'declareBlockers', blocksDeclared: true, ai: { ...t.base.ai, battlefield: [], hand: ['Forest', 'Hill Giant', 'Lightning Bolt'] } });
    await t.cdp.evaluate('window.__chuckle.do.combat();');
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='findCastHand'`, "the look at AI's hand");
    s = await t.raw();
    assert.deepEqual([s.pendingResolutionChoice.cards.map(c => c.name), s.pendingResolutionChoice.max, s.aiHand.length], [['Forest', 'Hill Giant', 'Lightning Bolt'], 0, 3], 'the whole hand is shown, to look at only');
    await t.act('resolutionChoice([])');
    await t.progress(`p?.kind==='resolutionCast'`, 'the free cast window');
    assert.deepEqual((await t.prompt()).cards, ['Hill Giant', 'Lightning Bolt'], 'its two spells are offered, the land is not');
    await t.act('chooseModes(0)');
    await t.cdp.until(`const s=window.__chuckle.state;return !s.pendingResolutionCast&&s.stack.some(i=>i.card.name==='Hill Giant');`, 10000, 'the Giant on the stack');
    s = await t.raw();
    assert.deepEqual([s.stack.at(-1).castFrom, s.stack.at(-1).card.castFromExile ?? null], ['opponentHand', null], "cast from AI's hand, not from exile");
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant')`, 'the Giant enters');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.aiHand.map(c => c.name), s.aiExile.length, s.playerBattlefield.find(c => c.name === 'Hill Giant').owner], [['Forest', 'Lightning Bolt'], 0, 'ai'], "AI's Giant, under the human's control; the rest back in AI's hand");
    assert.ok(!s.logHistory.some(l => /Lightning Bolt|Forest/.test(l)), "the cards left in AI's hand are never named");
    console.log("PASS 531d: Silent-Blade Oni — the human looks at AI's hand, casts its Hill Giant without paying its mana cost, and the Forest and Lightning Bolt go back unnamed.");
  }

  // 531e — Geode Golem: it deals combat damage; the human is offered their
  // commander, Jasmine Boreal, cast once before. Its mana cost is waived and
  // its {2} tax is paid from two Forests; the tax count goes to two.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [{ name: 'Geode Golem', attacking: true, tapped: true }, 'Forest', 'Forest'], commander: 'Jasmine Boreal', commanderTax: 1, library: Array(8).fill('Plains') },
      { phase: 'declareBlockers', blocksDeclared: true, ai: { ...t.base.ai, battlefield: [] } });
    await t.cdp.evaluate('window.__chuckle.do.combat();');
    await t.progress(`p?.kind==='resolutionCast'`, 'the commander offer');
    assert.deepEqual((await t.prompt()).cards, ['Jasmine Boreal'], 'the commander is offered from the command zone');
    await t.act('chooseModes(0)');
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Jasmine Boreal'))return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'the commander enters');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerCommandZone.inZone, s.playerCommandZone.taxCount, s.playerBattlefield.filter(c => c.name === 'Forest').map(c => !!c.tapped)], [false, 2, [true, true]], 'the {2} tax paid from the Forests; the cast counts toward the tax');
    assert.ok(s.logHistory.some(l => /"Geode Golem": PLAYER casts their commander from the command zone/.test(l)), 'the cast is logged');
    console.log('PASS 531e: Geode Golem — the human casts Jasmine Boreal from the command zone without paying its mana cost, paying only its {2} commander tax.');
  }

  // 532a — Grenzo, Havoc Raiser: the human's Grizzly Bears connect with AI,
  // and Grenzo's trigger asks its mode as it goes on the stack. The human
  // takes the exile: AI's Lightning Bolt joins their hand fan, and they cast
  // it with a Forest ({R} paid with any color) at AI2; it resolves into AI's
  // graveyard, its owner's. Then the goad: offered only the creatures of the
  // player the Bears hit — AI's Hill Giant, never AI2's Craw Wurm.
  {
    const EXILE = "Exile the top card of that player's library. Until end of turn, you may cast that card and you may spend mana as though it were mana of any color to cast that spell.";
    const GOAD = 'Goad target creature that player controls.';
    const board = (ai, ai2 = {}) => t.load({ hand: [], battlefield: ['Grenzo, Havoc Raiser', 'Forest', { name: 'Grizzly Bears', attacking: 'ai', tapped: true }], library: Array(8).fill('Plains') },
      { phase: 'declareBlockers', blocksDeclared: true, blocksDeclaredBy: { ai: true, ai2: true, ai3: true, player: true }, ai: { ...t.base.ai, ...ai }, ai2: { ...t.base.ai2, ...ai2 } });
    await t.act('holdAi(true)');
    await board({ battlefield: [], library: ['Lightning Bolt', ...Array(8).fill('Mountain')] });
    await t.cdp.evaluate('window.__chuckle.do.combat();');
    await t.progress(`p?.kind==='zoneTarget'`, "Grenzo's mode choice");
    assert.deepEqual((await t.prompt()).candidates, [EXILE], 'with no creature of that player to goad, only the exile is offered');
    await t.act(`zoneTarget(${JSON.stringify(EXILE)})`);
    await t.progress(`!s.stack.length&&!p&&s.aiExile.some(c=>c.name==='Lightning Bolt')`, "AI's top card exiled");
    s = await t.raw();
    assert.deepEqual([s.aiExile.map(c => [c.name, c.castPermission?.by, !!c.castPermission?.anyColor]), s.aiLife, s.aiLibrary.length], [[['Lightning Bolt', 'player', true]], 38, 8], "AI's Bolt is exiled for the human");
    assert.ok(await t.cdp.evaluate(`return [...document.querySelectorAll('.hand-fan-card')].some(n=>/Any color/i.test(n.textContent));`), 'the Bolt is in the hand fan, marked any color');
    // After combat, in the second main phase, the Bolt is cast from exile with the Forest.
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.currentPhase==='main2')return true;if(!p&&s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, 30000, 'the second main phase');
    await t.act("cast('Lightning Bolt')");
    await t.aimAt('AI2', 'ai2', 2);
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Lightning Bolt'))return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'the Bolt resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.aiGraveyard.map(c => c.name), s.aiExile.length, s.playerGraveyard.length, s.ai2Life, s.playerBattlefield.find(c => c.name === 'Forest').tapped],
      [['Lightning Bolt'], 0, 0, 37, true], "the Bolt paid with a Forest, 3 to AI2, and into AI's graveyard");

    await t.act('holdAi(true)');
    await board({ battlefield: ['Hill Giant'], library: ['Lightning Bolt', ...Array(8).fill('Mountain')] }, { battlefield: ['Craw Wurm'] });
    await t.cdp.evaluate('window.__chuckle.do.combat();');
    await t.progress(`p?.kind==='zoneTarget'`, "Grenzo's mode choice, with a creature to goad");
    assert.deepEqual((await t.prompt()).candidates, [GOAD, EXILE], 'both modes are offered');
    await shot('532-stolen');
    await t.act(`zoneTarget(${JSON.stringify(GOAD)})`);
    await t.progress(`p?.kind==='zoneTarget'&&p.candidates.includes('Hill Giant')`, "the goad's target");
    assert.deepEqual((await t.prompt()).candidates, ['Hill Giant'], "only the damaged player's creature");
    await t.act("zoneTarget('Hill Giant')");
    await t.progress(`!s.stack.length&&!p&&(s.aiBattlefield.find(c=>c.name==='Hill Giant')?.goads||[]).length>0`, 'the goad');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.aiBattlefield.find(c => c.name === 'Hill Giant').goads.map(g => g.controller), (s.ai2Battlefield.find(c => c.name === 'Craw Wurm').goads || []).length, s.aiExile.length, s.aiLibrary.length],
      [['player'], 0, 0, 9], "AI's Giant is goaded by the human; nothing is exiled");
    console.log("PASS 532a: Grenzo, Havoc Raiser — the Bears connect and the human is asked the mode; the exile puts AI's Lightning Bolt in their hand fan, cast with a Forest at AI2 and resolved into AI's graveyard; the goad offers only AI's Hill Giant, never AI2's Craw Wurm.");
  }

  // 532b — Party Thrasher: as the human's first main phase begins they are
  // asked to discard, pick the Island, and are then shown the two cards just
  // exiled; they keep the Lightning Bolt, the Hill Giant stays exiled and
  // unplayable. The Bolt is cast from exile at AI and goes to their graveyard.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Island', 'Forest'], battlefield: ['Party Thrasher', 'Mountain'], library: ['Hill Giant', 'Lightning Bolt', ...Array(8).fill('Plains')] },
      { phase: 'draw', ai: { ...t.base.ai, battlefield: [] } });
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(p?.kind==='payGate')return true;if(!p&&s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else if(s.currentPhase!=='main1')window.__chuckle.do.nextStep();}return false;`, 30000, "Party Thrasher's discard question");
    assert.deepEqual((await t.prompt()), { kind: 'payGate', source: 'Party Thrasher', cost: 'discard 1 card(s)' }, 'the pay gate');
    await t.act('chooseModes(0)');
    await t.progress(`p?.kind==='discard'`, 'the discard pick');
    await t.act("discard('Island')");
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='exiledPick'`, 'the choice among the exiled cards');
    s = await t.raw();
    assert.deepEqual([s.pendingResolutionChoice.cards.map(c => c.name), s.playerExile.map(c => c.name), s.playerGraveyard.map(c => c.name), s.pendingResolutionChoice.prompt],
      [['Hill Giant', 'Lightning Bolt'], ['Hill Giant', 'Lightning Bolt'], ['Island'], '"Party Thrasher": choose one of the exiled cards. You may play it this turn.'], 'two cards exiled, one to choose');
    await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([q.cards.find(c=>c.name==='Lightning Bolt').instanceId]);return true;`);
    await t.progress(`!s.stack.length&&!p&&s.playerExile.some(c=>c.name==='Lightning Bolt'&&c.castPermission)`, 'the Bolt chosen');
    s = await t.raw();
    assert.deepEqual(s.playerExile.map(c => [c.name, !!c.castPermission]), [['Hill Giant', false], ['Lightning Bolt', true]], 'only the Bolt may be played');
    await t.act("cast('Lightning Bolt')");
    await t.aimAt('AI', 'ai', 1);
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Lightning Bolt'))return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'the Bolt resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerExile.map(c => c.name), s.playerGraveyard.map(c => c.name).sort(), s.aiLife, s.playerHand.map(c => c.name)], [['Hill Giant'], ['Island', 'Lightning Bolt'], 37, ['Forest']], 'the Bolt cast from exile; the Giant stays there');
    console.log('PASS 532b: Party Thrasher — the human discards the Island, is shown the Hill Giant and the Lightning Bolt just exiled and keeps the Bolt, which they cast from exile at AI; the Giant stays exiled.');
  }

  // 532c — Tinybones, the Pickpocket: it connects with AI; the human is
  // offered only AI's nonland permanent card (the Hill Giant, not the Bolt,
  // the Island or AI2's Craw Wurm), then the cast for its mana cost, paid with
  // four Forests; the Giant enters under their control, still AI's card.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Forest', 'Forest', 'Forest', 'Forest', { name: 'Tinybones, the Pickpocket', attacking: 'ai', tapped: true }], library: Array(8).fill('Plains') },
      { phase: 'declareBlockers', blocksDeclared: true, blocksDeclaredBy: { ai: true, ai2: true, ai3: true, player: true },
        ai: { ...t.base.ai, battlefield: [], graveyard: ['Hill Giant', 'Lightning Bolt', 'Island'] }, ai2: { ...t.base.ai2, graveyard: ['Craw Wurm'] } });
    await t.cdp.evaluate('window.__chuckle.do.combat();');
    await t.progress(`p?.kind==='zoneTarget'`, "Tinybones's target");
    assert.deepEqual((await t.prompt()).candidates, ['Hill Giant'], "only that player's nonland permanent card");
    await t.act("zoneTarget('Hill Giant')");
    await t.progress(`p?.kind==='resolutionCast'`, 'the cast window');
    assert.deepEqual((await t.prompt()).cards, ['Hill Giant'], 'the Giant is offered');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Cast Hill Giant for \{3\}\{R\} \(mana of any type\)/, 'for its mana cost, any type');
    await t.act('chooseModes(0)');
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant'))return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'the Giant resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Hill Giant').owner, s.aiGraveyard.map(c => c.name), s.playerBattlefield.filter(c => c.name === 'Forest' && c.tapped).length, s.ai2Graveyard.map(c => c.name)],
      ['ai', ['Lightning Bolt', 'Island'], 4, ['Craw Wurm']], "AI's Giant cast with four Forests, under the human's control");
    console.log("PASS 532c: Tinybones, the Pickpocket — the human targets AI's Hill Giant (the only card offered) in AI's graveyard and casts it for {3}{R} with four Forests; it enters under their control.");
  }

  // 532d — Thief of Sanity: it connects with AI; the human looks at AI's top
  // three, exiles the Lightning Bolt face down and the other two go to AI's
  // graveyard. No log line names the Bolt; it is in the human's hand fan.
  // Then an engine seat's own face-down card: AI2's exile holds a card AI
  // may play, and the human's view of that pile names nothing.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Island', { name: 'Thief of Sanity', attacking: 'ai', tapped: true }], library: Array(8).fill('Plains') },
      { phase: 'declareBlockers', blocksDeclared: true, blocksDeclaredBy: { ai: true, ai2: true, ai3: true, player: true },
        ai: { ...t.base.ai, battlefield: [], library: ['Lightning Bolt', 'Hill Giant', 'Craw Wurm', ...Array(8).fill('Mountain')] } });
    await t.cdp.evaluate('window.__chuckle.do.combat();');
    await t.progress(`p?.kind==='librarySearch'||!!s.isSearchingLibrary`, "the look at AI's top three");
    assert.deepEqual(await t.cdp.evaluate(`return [...document.querySelectorAll('[data-search-card]')].map(e=>e.getAttribute('data-search-card')).sort();`), ['Craw Wurm', 'Hill Giant', 'Lightning Bolt'], 'the three cards looked at');
    await t.cdp.evaluate(`const c=document.querySelector('[data-search-card="Lightning Bolt"]');if(!c)throw Error('Lightning Bolt unavailable');c.click();`);
    await t.cdp.until(`const b=[...document.querySelectorAll('button')].find(b=>/^Confirm Selection/.test(b.textContent.trim()));if(b&&!b.disabled){b.click();return true;}return false;`, 5000, 'the confirm');
    await t.progress(`!s.stack.length&&!p&&!s.isSearchingLibrary&&s.aiExile.length===1`, 'the pick exiled');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.aiExile.map(c => [c.name, c.faceDown, c.castPermission?.by, !!c.castPermission?.faceDown]), s.aiGraveyard.map(c => c.name).sort(), s.aiLibrary.length],
      [[['Lightning Bolt', true, 'player', true]], ['Craw Wurm', 'Hill Giant'], 8], "the Bolt face down in AI's exile for the human; the rest in AI's graveyard");
    assert.ok(!s.logHistory.some(l => /Lightning Bolt/.test(l)), 'no log line names the exiled card');
    assert.ok(await t.cdp.evaluate(`return [...document.querySelectorAll('.hand-fan-card')].some(n=>/Any mana/i.test(n.textContent));`), 'the Bolt is in the hand fan, marked any mana');

    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Island'], library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Gonti, Night Minister'] },
        ai2: { ...t.base.ai2, exile: [{ name: 'Hill Giant', faceDown: true, castPermission: { by: 'ai', maxMv: null, free: false, includeLands: true, anyColor: true, anyType: true, faceDown: true, sourceName: 'Gonti, Night Minister' } }] } });
    await t.act("openZone('exile','ai2')");
    await t.cdp.until(`return /Face-down card/.test(document.body.innerText);`, 5000, "AI2's exile pile, open");
    assert.ok(!/Hill Giant/.test(await t.cdp.evaluate('return document.body.innerText;')), "an engine seat's face-down card is not named anywhere on the table");
    assert.equal(await t.cdp.evaluate(`return document.querySelectorAll('.hand-fan-card').length;`), 0, 'and it is not in the human hand fan');
    console.log("PASS 532d: Thief of Sanity — the human looks at AI's top three, exiles the Lightning Bolt face down (unnamed in the log, in their hand fan) and the other two go to AI's graveyard; an engine seat's own face-down card shows the human only a face-down card.");
  }

  // 532e — Nashi, Moon Sage's Scion: it connects with AI and every player's
  // top card is exiled. With no land untapped the human casts AI's Hill Giant
  // by paying 4 life, and the other three cards may no longer be played.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [{ name: "Nashi, Moon Sage's Scion", attacking: 'ai', tapped: true }], library: ['Island', ...Array(8).fill('Plains')] },
      { phase: 'declareBlockers', blocksDeclared: true, blocksDeclaredBy: { ai: true, ai2: true, ai3: true, player: true },
        ai: { ...t.base.ai, battlefield: [], library: ['Hill Giant', ...Array(8).fill('Mountain')] }, ai2: { ...t.base.ai2, library: ['Lightning Bolt', ...Array(8).fill('Island')] } });
    await t.cdp.evaluate('window.__chuckle.do.combat();');
    await t.progress(`!s.stack.length&&!p&&s.aiExile.some(c=>c.name==='Hill Giant')`, "each player's top card exiled");
    s = await t.raw();
    assert.deepEqual([s.playerExile, s.aiExile, s.ai2Exile, s.ai3Exile].map(z => z.map(c => [c.name, !!c.castPermission?.lifeForMana])), [[['Island', true]], [['Hill Giant', true]], [['Lightning Bolt', true]], [['Swamp', true]]], 'four cards, one play between them');
    assert.equal(await t.cdp.evaluate(`return [...document.querySelectorAll('.hand-fan-card')].filter(n=>/Pay life/i.test(n.textContent)).length;`), 4, 'all four are in the hand fan, marked pay life');
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.currentPhase==='main2')return true;if(!p&&s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, 30000, 'the second main phase');
    await t.act("cast('Hill Giant')");
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant'))return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'the Giant resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerLife, s.playerBattlefield.find(c => c.name === 'Hill Giant').owner, s.aiExile.length, s.playerExile.map(c => c.name), s.ai2Exile.map(c => c.name)],
      [36, 'ai', 0, ['Island'], ['Lightning Bolt']], "AI's Giant cast for 4 life, under the human's control");
    assert.equal(await t.cdp.evaluate(`return document.querySelectorAll('.hand-fan-card').length;`), 0, 'the other cards have left the hand fan');
    console.log("PASS 532e: Nashi, Moon Sage's Scion — every player's top card is exiled into the human's hand fan; they cast AI's Hill Giant for 4 life and no mana, and the other three may no longer be played.");
  }

  // 533a — Lazotep Quarry: with Wind Drake, Sol Ring and Craw Wurm in their
  // graveyard and six other lands, the human activates the Quarry's last
  // ability. The graveyard picker offers only the two creature cards; the
  // Craw Wurm (X=6) is refused for want of mana and nothing is spent; the
  // Wind Drake sets X=3, {5} is paid, the Desert is the sacrifice (the Quarry
  // or the Desert are offered, never a Forest), and a 4/4 black Zombie Wind
  // Drake with flying enters while the card is exiled.
  {
    const pickAbility = `const p=window.__chuckle.do.prompt();if(p?.kind==='zoneTarget')return true;if(p?.kind!=='abilityPicker')return false;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/Exile target creature card/i.test(b.textContent));if(!b)return false;b.click();return false;`;
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Lazotep Quarry', 'Desert', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest'], graveyard: ['Wind Drake', 'Sol Ring', 'Craw Wurm'], library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: [], graveyard: ['Hill Giant'] } });
    await t.act("activate('Lazotep Quarry')");
    await t.cdp.until(pickAbility, 8000, 'the graveyard picker');
    assert.deepEqual((await t.prompt()).candidates, ['Wind Drake', 'Craw Wurm'], "only the creature cards in the human's own graveyard");
    await shot('533-likeness');
    await t.act("zoneTarget('Craw Wurm')");
    await t.sleep(400);
    s = await t.raw();
    assert.deepEqual([s.stack.length, s.playerBattlefield.filter(c => c.tapped).length, s.playerGraveyard.map(c => c.name), !!(await t.prompt())],
      [0, 0, ['Wind Drake', 'Sol Ring', 'Craw Wurm'], false], 'X=6 cannot be paid: refused, nothing tapped or sacrificed');
    await t.act("activate('Lazotep Quarry')");
    await t.cdp.until(pickAbility, 8000, 'the graveyard picker again');
    await t.act("zoneTarget('Wind Drake')");
    await t.progress(`p?.kind==='abilityCost'`, 'the Desert to sacrifice');
    assert.deepEqual([...(await t.prompt()).candidates].sort(), ['Desert', 'Lazotep Quarry'], 'a Desert is offered, never a Forest');
    await t.act("payCost('Desert')");
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken)`, 'the Zombie');
    s = await t.raw(); t.noFallback(s);
    const zombie = s.playerBattlefield.find(c => c.isToken);
    assert.deepEqual([zombie.name, zombie.typeLine, Number(zombie.power), Number(zombie.toughness), zombie.colors, zombie.keywords, s.playerExile.map(c => c.name), s.playerGraveyard.map(c => c.name).sort()],
      ['Wind Drake', 'Token Creature — Zombie', 4, 4, ['B'], ['Flying'], ['Wind Drake'], ['Craw Wurm', 'Desert', 'Sol Ring']], 'a 4/4 black Zombie Wind Drake with flying; the card exiled, the Desert sacrificed');
    assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Lazotep Quarry').tapped, s.playerBattlefield.filter(c => c.name === 'Forest' && c.tapped).length, s.aiGraveyard.map(c => c.name)],
      [true, 4, ['Hill Giant']], "the Quarry tapped, {X}{2} = {5} paid by four Forests and the Desert before it went; AI's graveyard untouched");
    console.log("PASS 533a: Lazotep Quarry — the human is offered only the creature cards in their own graveyard; the Craw Wurm (X=6) is refused unpaid, the Wind Drake costs {5} and a Desert, and a 4/4 black Zombie Wind Drake with flying enters while the card is exiled.");
  }

  // 533b — Brudiclad, Telchor Engineer: at the human's beginning of combat
  // the Myr is made first, then they are asked for a token (or none) among
  // their Craw Wurm token, their Sol Ring token and the new Myr; they pick
  // the Wurm, and the Ring and the Myr each become a Craw Wurm.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Brudiclad, Telchor Engineer', { name: 'Craw Wurm', isToken: true }, { name: 'Sol Ring', isToken: true }, 'Grizzly Bears'], library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
    await t.cdp.evaluate('window.__chuckle.do.nextStep();');
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='tokensBecomeCopy'`, 'the token question');
    s = await t.raw();
    assert.deepEqual([s.pendingResolutionChoice.cards.map(c => c.name), s.pendingResolutionChoice.min, s.pendingResolutionChoice.max], [['Craw Wurm', 'Sol Ring', 'Phyrexian Myr Token'], 0, 1], 'the three tokens, the new Myr among them; none is allowed');
    const wurmToken = s.playerBattlefield.find(c => c.isToken && c.name === 'Craw Wurm').instanceId;
    await t.cdp.evaluate(`document.getElementById(${JSON.stringify(`cost-pick-${wurmToken}`)}).click();`);
    await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;`, 5000, 'Confirm');
    await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
    await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.playerBattlefield.filter(c=>c.isToken&&c.name==='Craw Wurm').length===3`, 'the copies');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.filter(c => c.isToken).map(c => [c.name, /^(?:Token )?Creature — Wurm$/.test(c.typeLine), String(c.power), String(c.toughness)]), s.playerBattlefield.filter(c => !c.isToken).map(c => c.name)],
      [Array(3).fill(['Craw Wurm', true, '6', '4']), ['Brudiclad, Telchor Engineer', 'Grizzly Bears']], 'every token is a Craw Wurm; the nontoken Bears is not');
    console.log("PASS 533b: Brudiclad, Telchor Engineer — at the beginning of combat the Myr is made, the human is offered their three tokens (or none) and picks the Craw Wurm token; the Sol Ring token and the new Myr each become a Craw Wurm.");
  }

  // 533c — Saheeli, Sublime Artificer's −2: two targets in printed order by
  // two clicks. The Craw Wurm is refused as the first (no artifact); Sol Ring
  // then the Wurm, and Sol Ring is an Artifact Creature — Wurm 6/4 until end
  // of turn at 3 loyalty; when the turn has passed it is a Sol Ring again.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Saheeli, Sublime Artificer', 'Sol Ring', 'Craw Wurm'], library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
    await t.act(`activate(${JSON.stringify('Saheeli, Sublime Artificer')})`);
    await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, "Saheeli's first target");
    await t.act("target('Craw Wurm','player')");
    s = await t.raw();
    assert.deepEqual([s.stack.length, (await t.prompt())?.kind], [0, 'targeting'], 'the Wurm is no artifact: refused as the first target');
    await t.act("target('Sol Ring','player')");
    await t.act("target('Craw Wurm','player')");
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.name==='Craw Wurm').length===2`, 'the copy');
    s = await t.raw(); t.noFallback(s);
    const ring = s.playerBattlefield.find(c => c.temporaryCopy);
    assert.deepEqual([ring.name, ring.typeLine, String(ring.power), String(ring.toughness), ring.originalName, s.playerBattlefield.find(c => /Saheeli/.test(c.name)).counters.loyalty],
      ['Craw Wurm', 'Artifact Creature — Wurm', '6', '4', 'Sol Ring', 3], 'Sol Ring is a Craw Wurm that is also an artifact, until end of turn; −2 paid');
    await t.act('holdAi(false)');
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.activePlayer!=='player')return true;if(p)return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, 30000, 'the turn passes');
    await t.act('holdAi(true)');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual(s.playerBattlefield.filter(c => !/Saheeli/.test(c.name)).map(c => [c.name, c.typeLine, !!c.temporaryCopy]), [['Sol Ring', 'Artifact', false], ['Craw Wurm', 'Creature — Wurm', false]], 'at cleanup the copy effect ends');
    console.log("PASS 533c: Saheeli, Sublime Artificer — the human's −2 refuses the Craw Wurm as its first target, takes Sol Ring and then the Wurm; Sol Ring is an Artifact Creature — Wurm 6/4 until end of turn and a Sol Ring again once the turn has passed.");
  }

  // 533d — Gogo, Mysterious Mime: at the human's beginning of combat the
  // table asks for another creature of theirs; they click the Craw Wurm, and
  // Gogo is a copy still named Gogo — both 8/4 with haste, both bound to
  // attack this turn.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [{ name: 'Gogo, Mysterious Mime', summoningSickness: true }, 'Craw Wurm'], library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
    await t.cdp.evaluate('window.__chuckle.do.nextStep();');
    await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, "Gogo's target");
    await t.act("target('Hill Giant','ai')");
    s = await t.raw();
    assert.equal(s.playerBattlefield.find(c => c.cloneOf), undefined, "AI's Hill Giant is not a creature the human controls: refused");
    await t.act("target('Craw Wurm','player')");
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.temporaryCopy)`, 'the copy');
    s = await t.raw(); t.noFallback(s);
    const gogo = s.playerBattlefield.find(c => c.temporaryCopy), wurm = s.playerBattlefield.find(c => !c.temporaryCopy);
    assert.deepEqual([gogo.name, gogo.typeLine, String(gogo.power), gogo.tempPower, wurm.tempPower, !!gogo.haste, !!wurm.haste, !!gogo.mustAttackThisTurn, !!wurm.mustAttackThisTurn],
      ['Gogo, Mysterious Mime', 'Creature — Wurm', '6', 2, 2, true, true, true, true], 'Gogo is a Craw Wurm named Gogo; both get +2/+0 and haste and must attack');
    console.log("PASS 533d: Gogo, Mysterious Mime — at the beginning of combat the human is refused AI's Hill Giant and clicks their Craw Wurm; Gogo becomes a copy of it still named Gogo, and both are 8/4 with haste and must attack this turn.");
  }

  // 533e — Twilight Diviner: the human casts Raise the Past with Grizzly
  // Bears and Llanowar Elves in their graveyard; both return together, the
  // Diviner triggers once and asks which of the two to copy; they pick the
  // Elves and a Llanowar Elves token enters.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Raise the Past'], battlefield: ['Twilight Diviner'], graveyard: ['Grizzly Bears', 'Llanowar Elves', 'Craw Wurm'], mana: { W: 2, C: 2 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
    await t.act("cast('Raise the Past')");
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.pendingResolutionChoice?.resumeKey==='tokenCopyOfOne')return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'which creature to copy');
    s = await t.raw();
    assert.deepEqual([s.pendingResolutionChoice.cards.map(c => c.name).sort(), s.playerGraveyard.map(c => c.name).sort(), s.playerBattlefield.filter(c => c.isToken).length],
      [['Grizzly Bears', 'Llanowar Elves'], ['Craw Wurm', 'Raise the Past'], 0], 'the two that returned are offered; the Wurm (mana value 6) stayed in the graveyard');
    const elves = s.pendingResolutionChoice.cards.find(c => c.name === 'Llanowar Elves').instanceId;
    await t.cdp.evaluate(`document.getElementById(${JSON.stringify(`cost-pick-${elves}`)}).click();`);
    await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;`, 5000, 'Confirm');
    await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
    await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.playerBattlefield.some(c=>c.isToken)`, 'the token');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual(s.playerBattlefield.map(c => [c.name, !!c.isToken]), [['Twilight Diviner', false], ['Grizzly Bears', false], ['Llanowar Elves', false], ['Llanowar Elves', true]], 'a Llanowar Elves token beside the two returned creatures');
    console.log("PASS 533e: Twilight Diviner — the human's Raise the Past returns Grizzly Bears and Llanowar Elves together; the Diviner triggers once, asks which of them to copy, and a Llanowar Elves token enters.");
  }

  // 533f — Yenna, Redtooth Regent: the human copies their Unholy Strength
  // (the two Glorious Anthems share a name and are refused), chooses the Craw
  // Wurm for the Aura token to enchant, Yenna untaps, and they scry 2.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Yenna, Redtooth Regent', 'Grizzly Bears', 'Craw Wurm', { name: 'Unholy Strength', attachedToName: 'Grizzly Bears' }, 'Glorious Anthem', 'Glorious Anthem', 'Forest', 'Forest'],
      library: ['Island', 'Swamp', ...Array(6).fill('Plains')] }, { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
    await t.act(`activate(${JSON.stringify('Yenna, Redtooth Regent')})`);
    await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, "Yenna's target");
    await t.act("target('Glorious Anthem','player')");
    s = await t.raw();
    assert.deepEqual([s.stack.length, s.playerBattlefield.find(c => /Yenna/.test(c.name)).tapped], [0, false], 'an Anthem has a namesake: refused, nothing paid');
    await t.act("target('Unholy Strength','player')");
    await t.progress(`p?.kind==='auraAttachment'`, 'what the Aura token enchants');
    s = await t.raw();
    const host = s.playerBattlefield.find(c => c.name === 'Craw Wurm').instanceId;
    await t.cdp.evaluate(`const b=document.getElementById(${JSON.stringify(`cost-pick-${host}`)});if(!b)throw Error('the Wurm is not offered');b.click();`);
    await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;`, 5000, 'Confirm');
    await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='lookOrder'`, 'the scry');
    s = await t.raw();
    assert.deepEqual([s.playerBattlefield.filter(c => c.isToken).map(c => [c.name, c.typeLine, c.attachedTo === host]), s.playerBattlefield.find(c => /Yenna/.test(c.name)).tapped, s.pendingResolutionChoice.cards.map(c => c.name)],
      [[['Unholy Strength', 'Token Enchantment — Aura', true]], false, ['Island', 'Swamp']], 'the Aura token is on the Wurm, Yenna is untapped, and the top two cards are shown');
    await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([q.cards[0].instanceId]);return true;`);
    await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice`, 'the scry settles');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerLibrary[0].name, s.playerLibrary.at(-1).name, s.playerBattlefield.filter(c => c.name === 'Forest' && c.tapped).length], ['Swamp', 'Island', 2], 'the Island went to the bottom; {2} was paid');
    console.log("PASS 533f: Yenna, Redtooth Regent — the human is refused a Glorious Anthem that has a namesake, copies their Unholy Strength, puts the Aura token on the Craw Wurm, and Yenna untaps before they scry 2.");
  }

  // 533g — Court of Vantress: at the human's upkeep the table asks for
  // another enchantment or artifact; they click AI's Gilded Lotus. As the
  // monarch they are offered the token and take it; with AI the monarch the
  // offer is for the Court to become the copy, and it keeps its ability.
  {
    for (const monarch of ['player', 'ai']) {
      await t.act('holdAi(true)');
      await t.load({ hand: [], battlefield: ['Court of Vantress'], library: Array(8).fill('Plains') },
        { phase: 'untap', monarch, ai: { ...t.base.ai, battlefield: ['Gilded Lotus', 'Grizzly Bears'] } });
      await t.cdp.evaluate('window.__chuckle.do.nextStep();');
      await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, "the Court's target");
      await t.act("target('Grizzly Bears','ai')");
      await t.act("target('Gilded Lotus','ai')");
      await t.progress(`s.pendingResolutionChoice?.resumeKey==='acceptOffer'`, 'the offer');
      s = await t.raw();
      assert.deepEqual(s.pendingResolutionChoice.labels, [monarch === 'player' ? 'Create a token copy of Gilded Lotus' : 'Become a copy of Gilded Lotus', 'Decline'], 'the offer the monarchy decides');
      await t.cdp.evaluate('window.__chuckle.do.resolutionChoice(0);');
      await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.playerBattlefield.some(c=>c.name==='Gilded Lotus')`, 'the copy');
      s = await t.raw(); t.noFallback(s);
      if (monarch === 'player') assert.deepEqual(s.playerBattlefield.map(c => [c.name, c.typeLine, !!c.isToken]), [['Court of Vantress', 'Enchantment', false], ['Gilded Lotus', 'Token Artifact', true]], 'a Gilded Lotus token; the Court as it was');
      else assert.deepEqual([s.playerBattlefield.map(c => [c.name, c.typeLine, !!c.isToken]), /At the beginning of your upkeep, choose up to one other target enchantment or artifact/.test(s.playerBattlefield[0].rulesText), s.aiBattlefield.map(c => c.name)],
        [[['Gilded Lotus', 'Artifact', false]], true, ['Gilded Lotus', 'Grizzly Bears']], "the Court is a Gilded Lotus with its upkeep ability; AI's Lotus is untouched");
    }
    console.log("PASS 533g: Court of Vantress — at upkeep the human is refused AI's Grizzly Bears and clicks its Gilded Lotus; as the monarch they take a token copy of it, and with AI the monarch their Court becomes a Gilded Lotus that keeps the upkeep ability.");
  }

  // 533h — Likeness Looter: the graveyard picker again, with no other cost.
  // The human pays X=4 and their Looter becomes the Hill Giant in their
  // graveyard, with flying and this ability; the card stays where it was.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Likeness Looter', 'Island', 'Island', 'Island', 'Island', 'Island'], graveyard: ['Hill Giant', 'Sol Ring', 'Grizzly Bears'], library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: [], graveyard: ['Craw Wurm'] } });
    await t.act("activate('Likeness Looter')");
    await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='zoneTarget')return true;if(p?.kind!=='abilityPicker')return false;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/becomes a copy/i.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, 'the graveyard picker');
    assert.deepEqual((await t.prompt()).candidates, ['Hill Giant', 'Grizzly Bears'], "only the creature cards in the human's own graveyard");
    await t.act("zoneTarget('Hill Giant')");
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant')`, 'the copy');
    s = await t.raw(); t.noFallback(s);
    const looter = s.playerBattlefield.find(c => c.name === 'Hill Giant');
    assert.deepEqual([looter.typeLine, String(looter.power), looter.keywords, /^Flying\n\{X\}: This creature becomes a copy of target creature card in your graveyard/.test(looter.rulesText), looter.copyOriginal?.name,
      s.playerBattlefield.filter(c => c.name === 'Island' && c.tapped).length, s.playerGraveyard.map(c => c.name)],
    ['Creature — Giant', '3', ['Flying'], true, 'Likeness Looter', 4, ['Hill Giant', 'Sol Ring', 'Grizzly Bears']], 'a Hill Giant with flying and this ability for {4}; the card is still in the graveyard');
    console.log("PASS 533h: Likeness Looter — the human is offered the creature cards in their own graveyard, pays X=4, and the Looter becomes a Hill Giant with flying and this ability.");
  }

  // 533i — Abyssal Harvester: the human sacrifices their Grizzly Bears to
  // Lazotep Quarry for mana, and the Harvester is then offered that card
  // alone — not the Hill Giant that was already in their graveyard, nor AI's
  // Craw Wurm; the token is a Bear Nightmare and the card is exiled.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Abyssal Harvester', 'Lazotep Quarry', 'Grizzly Bears'], graveyard: ['Hill Giant'], library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: [], graveyard: ['Craw Wurm'] } });
    await t.act("activate('Abyssal Harvester')");
    await t.sleep(400);
    assert.ok(!(await t.prompt()) && !(await t.raw()).stack.length, 'nothing was put into a graveyard this turn: no target, no activation');
    await t.act("activate('Lazotep Quarry')");
    await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityCost')return true;if(p?.kind!=='abilityPicker')return false;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/Add one mana of any color/i.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, 'the creature to sacrifice');
    await t.act("payCost('Grizzly Bears')");
    await t.progress(`p?.kind==='manaColor'`, 'the colour');
    await t.act("chooseColor('B')");
    await t.progress(`!p&&s.playerGraveyard.some(c=>c.name==='Grizzly Bears')`, 'the Bears in the graveyard');
    await t.act("activate('Abyssal Harvester')");
    await t.progress(`p?.kind==='zoneTarget'`, 'the graveyard picker');
    assert.deepEqual((await t.prompt()).candidates, ['Grizzly Bears'], 'only the card put into a graveyard this turn');
    await t.act("zoneTarget('Grizzly Bears')");
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken)`, 'the Nightmare');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.filter(c => c.isToken).map(c => [c.name, c.typeLine]), s.playerExile.map(c => c.name), s.playerGraveyard.map(c => c.name), s.playerBattlefield.find(c => c.name === 'Abyssal Harvester').tapped],
      [[['Grizzly Bears', 'Token Creature — Bear Nightmare']], ['Grizzly Bears'], ['Hill Giant'], true], 'a Grizzly Bears token that is a Bear Nightmare; the card exiled');
    console.log("PASS 533i: Abyssal Harvester — with nothing put into a graveyard this turn it cannot be activated; once the human sacrifices their Grizzly Bears to Lazotep Quarry, that card alone is offered, it is exiled, and a Bear Nightmare token copy enters.");
  }

  // 533j — Thousand-Faced Shadow: in their declare blockers step, blocks
  // made, the human ninjutsus it in for their unblocked Grizzly Bears; its
  // trigger asks for another attacking creature (the Craw Wurm), then whom
  // the token attacks, and a Craw Wurm token enters tapped and attacking.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Thousand-Faced Shadow'], battlefield: [{ name: 'Grizzly Bears', attacking: 'ai', tapped: true }, { name: 'Craw Wurm', attacking: 'ai', tapped: true }, 'Island', 'Island', 'Island', 'Island'], library: Array(8).fill('Plains') },
      { activePlayer: 'player', priority: 'player', phase: 'declareBlockers', blocksDeclared: true, blocksDeclaredBy: { ai: true, ai2: true, ai3: true, player: true }, ai: { ...t.base.ai, battlefield: [] } });
    await t.act("cycle('Thousand-Faced Shadow')");
    await t.progress(`p?.kind==='abilityCost'`, 'the attacker to return');
    await t.act("payCost('Grizzly Bears')");
    await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, "the Shadow's target");
    s = await t.raw();
    assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Thousand-Faced Shadow')?.attackingPlayer, s.playerHand.map(c => c.name)], ['ai', ['Grizzly Bears']], 'the Shadow entered attacking AI; the Bears is back in hand');
    await t.act("target('Thousand-Faced Shadow','player')");
    assert.equal((await t.raw()).playerBattlefield.filter(c => c.isToken).length, 0, 'the Shadow is not "another" attacking creature: refused');
    await t.act("target('Craw Wurm','player')");
    await t.progress(`s.pendingAsEntersChoice?.kind==='attackingDefender'`, 'whom the token attacks');
    await t.cdp.evaluate(`const dialog=document.querySelector('[role="dialog"]');const b=[...dialog.querySelectorAll('button')].find(b=>!/^Resolve \\(/.test(b.innerText.trim())&&b.innerText.trim());if(!b)throw Error('no defender offered');b.click();`);
    await t.cdp.until(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve ('));if(!b||b.disabled)return false;b.click();return true;`, 5000, 'Resolve');
    await t.progress(`!s.stack.length&&!p&&!s.pendingAsEntersChoice&&s.playerBattlefield.some(c=>c.isToken)`, 'the token');
    s = await t.raw(); t.noFallback(s);
    const token = s.playerBattlefield.find(c => c.isToken);
    assert.deepEqual([token.name, token.typeLine, !!token.tapped, !!token.attacking, ['ai', 'ai2', 'ai3'].includes(token.attackingPlayer), s.playerBattlefield.filter(c => c.attacking).map(c => c.name).sort()],
      ['Craw Wurm', 'Token Creature — Wurm', true, true, true, ['Craw Wurm', 'Craw Wurm', 'Thousand-Faced Shadow']], 'a Craw Wurm token, tapped and attacking the opponent the human chose');
    console.log("PASS 533j: Thousand-Faced Shadow — ninjutsued in for the unblocked Grizzly Bears, it enters attacking; the human is refused the Shadow itself, clicks the attacking Craw Wurm, chooses whom the copy attacks, and a Craw Wurm token enters tapped and attacking.");
  }

  // 534a — Duskwatch Recruiter and Outland Liberator: the human casts the
  // daybound Liberator and it becomes day (the header says so). They end the
  // turn having cast one spell, so the day holds and the Recruiter stays a
  // Human through AI's upkeep. AI casts nothing: in AI2's untap step it
  // becomes night and the Liberator turns into Frenzied Trapbreaker, and at
  // AI2's upkeep the Recruiter's "no spells were cast last turn" trigger
  // turns it into Krallenhorde Howler.
  {
    const walk = (condition, label, timeout = 60000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
    const sky = () => t.cdp.evaluate(`const e=document.querySelector('[data-cm-day-night]');return e?[e.getAttribute('data-cm-day-night'),e.textContent.trim()]:null;`);
    await t.act('holdAi(true)');
    await t.load({ hand: ['Outland Liberator // Frenzied Trapbreaker'], battlefield: ['Duskwatch Recruiter // Krallenhorde Howler'], mana: { G: 2 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
    assert.equal(await sky(), null, 'neither day nor night: the header shows nothing');
    await t.act("cast('Outland Liberator // Frenzied Trapbreaker')");
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.length===2&&s.dayNight==='day'`, 'the Liberator, and the day');
    s = await t.raw();
    assert.deepEqual([s.dayNight, await sky(), s.playerBattlefield.map(c => c.name)], ['day', ['day', '☀ Day'], ['Duskwatch Recruiter // Krallenhorde Howler', 'Outland Liberator // Frenzied Trapbreaker']], 'it becomes day as the daybound creature arrives');
    await t.act('holdAi(false)');
    await walk(`s.dayNight==='night'&&!s.stack.length&&s.playerBattlefield.some(c=>c.name==='Krallenhorde Howler')`, 'night, and the Howler');
    await t.act('holdAi(true)');
    s = await t.raw(); t.noFallback(s);
    const at = re => s.logHistory.findIndex(l => re.test(l));
    const turnOfAi = at(/--- Turn \d+: AI's Turn ---/), turnOfAi2 = at(/--- Turn \d+: AI2's Turn ---/), nightfall = at(/^\[Day\/Night\] AI cast no spells last turn — it becomes night\.$/);
    assert.ok(turnOfAi > 0 && turnOfAi2 > turnOfAi && nightfall > turnOfAi2, "the day holds through AI's turn (the human cast a spell) and ends as AI2's turn begins");
    assert.ok(at(/^\[Day\/Night\] It becomes day \("Outland Liberator"\)\.$/) > 0 && at(/^\[Transform\] "Outland Liberator \/\/ Frenzied Trapbreaker" transforms into "Frenzied Trapbreaker" — it is night\.$/) > nightfall, 'the daybound creature turns over with the night');
    const howl = at(/^\[Transform\] "Duskwatch Recruiter \/\/ Krallenhorde Howler" transforms into "Krallenhorde Howler"\.$/);
    assert.ok(howl > nightfall && !s.logHistory.slice(turnOfAi, turnOfAi2).some(l => /Duskwatch Recruiter/.test(l)), "the Recruiter's trigger waits for a turn without a spell");
    assert.deepEqual([s.dayNight, await sky(), s.playerBattlefield.map(c => [c.name, c.typeLine, String(c.power), String(c.toughness)])],
      ['night', ['night', '☾ Night'], [['Krallenhorde Howler', 'Creature — Werewolf', '3', '3'], ['Frenzied Trapbreaker', 'Creature — Werewolf', '3', '3']]], 'both are Werewolves now, and the header says night');
    await shot('534-werewolves');
    console.log("PASS 534a: Duskwatch Recruiter and Outland Liberator — the human casts the daybound Liberator and the header shows Day; one spell cast, so nothing changes through AI's upkeep; AI casts nothing, so in AI2's untap step it becomes night and the Liberator turns into Frenzied Trapbreaker, and at AI2's upkeep the Recruiter transforms into Krallenhorde Howler.");
  }

  // 534b — Tovolar, Dire Overlord: at the human's upkeep, with three
  // Werewolves, it becomes night — Tovolar turns over with it — and the table
  // asks which Human Werewolves to transform: the two older ones, any number.
  // The human takes the Mayor of Avabruck and leaves the Recruiter.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Tovolar, Dire Overlord // Tovolar, the Midnight Scourge', 'Duskwatch Recruiter // Krallenhorde Howler', 'Mayor of Avabruck // Howlpack Alpha'], library: Array(8).fill('Plains') },
      { phase: 'untap', dayNight: 'day', spellsCastLastTurn: { ai3: 1 } });
    await t.cdp.evaluate('window.__chuckle.do.nextStep();');
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='transformAny'`, "Tovolar's question");
    let p = await t.prompt();
    s = await t.raw();
    assert.deepEqual([s.dayNight, s.playerBattlefield[0].name, p.choiceKind, p.choiceLabel, p.min, p.max, p.cards.map(c => c.name)],
      ['night', 'Tovolar, the Midnight Scourge', 'cards', 'Transform which?', 0, 2, ['Duskwatch Recruiter // Krallenhorde Howler', 'Mayor of Avabruck // Howlpack Alpha']], 'night has fallen, Tovolar has turned, and the two older Human Werewolves are offered');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /transform any number of Human Werewolf permanents you control/i, 'the question is on the table');
    await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(p.cards[1].instanceId)}).click();`);
    await t.cdp.evaluate(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled)b.click();`);
    await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice`, 'the transform');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual(s.playerBattlefield.map(c => c.name), ['Tovolar, the Midnight Scourge', 'Duskwatch Recruiter // Krallenhorde Howler', 'Howlpack Alpha'], 'the Mayor is Howlpack Alpha; the Recruiter was left as it was');
    console.log("PASS 534b: Tovolar, Dire Overlord — at the human's upkeep with three Werewolves it becomes night and Tovolar turns into the Midnight Scourge; the table offers the two older Human Werewolves, the human picks the Mayor of Avabruck, and it alone transforms into Howlpack Alpha.");
  }

  // 534c — The Celestus: cast while it is neither day nor night, it makes it
  // day as it enters (nothing triggers: day did not become night). Its
  // switch, {3} and a tap at sorcery speed, brings the night: Firmament Sage
  // draws, and The Celestus gains its 1 life and asks whether to draw and
  // discard. The human draws, and discards the Island.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['The Celestus', 'Island'], battlefield: ['Firmament Sage'], mana: { C: 6 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
    await t.act("cast('The Celestus')");
    await t.progress(`!s.stack.length&&!p&&s.dayNight==='day'`, 'The Celestus, and the day');
    s = await t.raw();
    assert.deepEqual([s.playerHand.map(c => c.name), s.playerLife, s.logHistory.some(l => /^\[Day\/Night\] It becomes day as "The Celestus" enters\.$/.test(l))], [['Island'], 40, true], 'day, and no trigger: it was neither');
    await t.act("activate('The Celestus')");
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.stack.length)return true;if(p?.kind!=='abilityPicker')return false;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/it becomes night/i.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, 'the switch on the stack');
    await t.progress(`p?.kind==='chooseOne'&&/The Celestus/.test(p.source||'')`, "The Celestus's question");
    s = await t.raw();
    assert.deepEqual([s.dayNight, (await t.prompt()).labels], ['night', ['Draw a card, then discard a card', 'Do not draw']], 'night has fallen, and the loot is offered');
    await t.act('choose(0)');
    await t.progress(`p?.kind==='discard'`, 'the discard');
    await t.act("discard('Island')");
    await t.progress(`!s.stack.length&&!p`, 'everything resolved');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.dayNight, s.playerLife, s.playerHand.map(c => c.name), s.playerGraveyard.map(c => c.name), s.playerLibrary.length, s.playerBattlefield.find(c => c.name === 'The Celestus').tapped],
      ['night', 41, ['Plains', 'Plains'], ['Island'], 6, true], "1 life and a loot from The Celestus, a card from the Sage");
    console.log("PASS 534c: The Celestus — cast while it is neither, it makes it day and nothing triggers; the human pays {3} and taps it and it becomes night: Firmament Sage draws a card, The Celestus gains 1 life and offers its draw, and the human draws and discards an Island.");
  }

  // 535a — Toby, Beastie Befriender: the human casts Toby and his trigger
  // makes a 4/4 Beast token with "This token can't attack or block alone."
  // A turn later the Beast marked to attack by itself is refused with the
  // reason and stays marked; with Toby marked beside it, both attack.
  {
    const beasts = state => state.playerBattlefield.filter(c => c.isToken);
    await t.act('holdAi(true)');
    await t.load({ hand: ['Toby, Beastie Befriender'], battlefield: ['Plains', 'Plains', 'Plains'], library: Array(8).fill('Plains') }, { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
    await t.act("cast('Toby, Beastie Befriender')");
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&s.playerBattlefield.some(c=>c.isToken))return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 15000, 'the Beast');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual(beasts(s).map(c => [c.name, c.typeLine, c.rulesText, c.power, c.toughness]), [['Beast Token', 'Token Creature — Beast', "This token can't attack or block alone.", 4, 4]], 'a 4/4 Beast with its restriction printed on it');
    // The same board at the human's next declare-attackers step.
    const spec = await t.act("save('toby')");
    const later = { ...spec, phase: 'declareAttackers', phaseTriggersFiredFor: null, player: { ...spec.player, battlefield: spec.player.battlefield.map(c => ({ ...c, tapped: false, summoningSickness: false })) } };
    await t.cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(later)});`);
    await t.act("mark('Beast Token','ai')");
    await t.act('confirmAttackers()');
    await t.cdp.until(`return window.__chuckle.state.logHistory.some(l=>/Rules: "Beast Token" can't attack alone\\./.test(l));`, 5000, 'the refusal');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.filter(c => c.attacking).length, !!s.attackersDeclared, beasts(s)[0].proposedAttack], [0, false, true], 'alone, the Beast is refused: nothing is declared and the mark stays');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /"Beast Token" can't attack alone\./, 'the reason is on the table');
    await shot('535-restrictions');
    await t.act("mark('Toby, Beastie Befriender','ai')");
    await t.act('confirmAttackers()');
    await t.cdp.until(`return window.__chuckle.state.playerBattlefield.filter(c=>c.attacking).length===2;`, 5000, 'the two attackers');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual(s.playerBattlefield.filter(c => c.attacking).map(c => [c.name, c.attackingPlayer]).sort(), [['Beast Token', 'ai'], ['Toby, Beastie Befriender', 'ai']], 'beside Toby it attacks AI');
    console.log("PASS 535a: Toby, Beastie Befriender — the human casts Toby and gets a 4/4 Beast token that can't attack or block alone; marked to attack by itself it is refused with the reason and stays marked, and with Toby marked beside it both attack AI.");
  }

  // 535b — Vedalken Shackles: with four Islands the human is refused AI's
  // Craw Wurm and takes its Grizzly Bears "for as long as this artifact
  // remains tapped". At their next untap step everything else untaps and the
  // table asks whether to untap the Shackles: kept tapped, they keep the
  // Bears; untapped, the Bears go home.
  {
    const reload = spec => t.cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(spec)});`);
    const holder = (state, name) => ['player', 'ai', 'ai2', 'ai3'].find(seat => state[seat + 'Battlefield'].some(c => c.name === name));
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Vedalken Shackles', 'Island', 'Island', 'Island', 'Island'], library: Array(8).fill('Island') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears', 'Craw Wurm'] } });
    await t.act("activate('Vedalken Shackles')");
    await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, "the Shackles' target");
    await t.act("target('Craw Wurm','ai')");
    s = await t.raw();
    assert.deepEqual([s.stack.length, s.playerBattlefield.find(c => c.name === 'Vedalken Shackles').tapped], [0, false], 'a 6-power Wurm against four Islands: refused, nothing paid');
    await t.act("target('Grizzly Bears','ai')");
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')`, 'the Bears change sides');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([holder(s, 'Grizzly Bears'), holder(s, 'Craw Wurm'), s.playerBattlefield.find(c => c.name === 'Vedalken Shackles').tapped, s.playerBattlefield.filter(c => c.name === 'Island' && c.tapped).length,
      s.logHistory.some(l => /PLAYER gains control of "Grizzly Bears" for as long as "Vedalken Shackles" remains tapped\./.test(l))], ['player', 'ai', true, 2, true], 'the Bears are the human\'s while the Shackles stays tapped');
    // The same board as the turn before the human's ends.
    const spec = await t.act("save('shackles')");
    const before = { ...spec, activePlayer: 'ai3', priority: 'ai3', phase: 'end', phaseTriggersFiredFor: null };
    for (const answer of [0, 1]) {
      await reload(before);
      await t.act('holdAi(true)');
      await t.cdp.until(`const s=window.__chuckle.state;if(s.pendingResolutionChoice?.resumeKey==='untapChoice')return true;if(s.activePlayer==='ai3'&&!s.stack.length)window.__chuckle.do.nextStep();return false;`, 20000, 'the untap question');
      s = await t.raw();
      const q = s.pendingResolutionChoice;
      assert.deepEqual([s.activePlayer, s.currentPhase, q.sourceCardName, q.labels, q.choiceNote, s.playerBattlefield.filter(c => c.name === 'Island' && c.tapped).length, s.playerBattlefield.find(c => c.name === 'Vedalken Shackles').tapped],
        ['player', 'untap', 'Vedalken Shackles', ['Keep it tapped', 'Untap it'], 'You may choose not to untap "Vedalken Shackles" during your untap step.\nWhile it stays tapped it holds "Grizzly Bears".', 0, true],
        'the Islands have untapped; the Shackles waits for the answer');
      assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Keep it tapped[\s\S]*Untap it/, 'the question is on the table');
      await t.act(`resolutionChoice(${answer})`);
      await t.cdp.until(`const s=window.__chuckle.state;return !s.pendingResolutionChoice&&s.activePlayer==='player'&&s.currentPhase==='main1';`, 20000, "the human's main phase");
      s = await t.raw(); t.noFallback(s);
      assert.deepEqual([holder(s, 'Grizzly Bears'), s.playerBattlefield.find(c => c.name === 'Vedalken Shackles').tapped], answer === 0 ? ['player', true] : ['ai', false],
        answer === 0 ? 'kept tapped: the Bears stay' : 'untapped: the Bears go home');
    }
    console.log("PASS 535b: Vedalken Shackles — the human is refused AI's Craw Wurm (four Islands), takes its Grizzly Bears for as long as the Shackles remains tapped, and at their untap step is asked whether to untap it: kept tapped they keep the Bears, untapped the Bears return to AI.");
  }

  // 535c — Dandân: the human's Dandân is offered only AI and AI3, the
  // opponents who control an Island — not AI2 — and attacks AI; aimed at AI2
  // it is refused; with no Island of its controller's left its "When you
  // control no Islands" trigger goes on the stack once and sacrifices it.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Dandân', 'Island'], library: Array(8).fill('Island') },
      { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: ['Island'] }, ai2: { ...t.base.ai2, battlefield: ['Forest'] }, ai3: { ...t.base.ai3, battlefield: ['Island'] } });
    await t.act("mark('Dandân')");
    await t.cdp.until(`return !!document.getElementById('btn-attack-target-ai');`, 5000, 'whom it attacks');
    assert.deepEqual(await t.cdp.evaluate(`return [...document.querySelectorAll('[id^="btn-attack-target-"]')].map(b=>b.id.replace('btn-attack-target-',''));`), ['ai', 'ai3'], "only the Islands' controllers are offered");
    await t.cdp.evaluate(`document.getElementById('btn-attack-target-ai').click();`);
    await t.cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Dandân'&&c.proposedAttack);`, 5000, 'the mark');
    await t.act('confirmAttackers()');
    await t.cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Dandân'&&c.attacking);`, 5000, 'the attack');
    s = await t.raw(); t.noFallback(s);
    assert.equal(s.playerBattlefield.find(c => c.name === 'Dandân').attackingPlayer, 'ai', 'Dandân attacks AI');
    // Aimed at a player with no Island it is refused.
    await t.load({ hand: [], battlefield: ['Dandân', 'Island'], library: Array(8).fill('Island') },
      { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: ['Island'] }, ai2: { ...t.base.ai2, battlefield: ['Forest'] } });
    await t.act("attack('Dandân','ai2')");
    await t.cdp.until(`return window.__chuckle.state.logHistory.some(l=>/"Dandân" can't attack AI2\\./.test(l));`, 5000, 'the refusal');
    assert.equal((await t.raw()).playerBattlefield.some(c => c.attacking), false, 'no attack on a player without an Island');
    // No Island of its controller's: the state trigger.
    await t.load({ hand: [], battlefield: ['Dandân', 'Forest'], library: Array(8).fill('Island') }, { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Island'] } });
    await t.cdp.until(`return window.__chuckle.state.stack.some(i=>i.card?.name==='Dandân State Trigger');`, 8000, 'the state trigger');
    assert.equal((await t.raw()).stack.length, 1, 'raised once');
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Dandân')`, 'the sacrifice');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => c.name), s.playerGraveyard.map(c => c.name), s.stack.length], [['Forest'], ['Dandân'], 0], 'Dandân is sacrificed, and nothing triggers again');
    console.log("PASS 535c: Dandân — the attack choice offers only AI and AI3, the opponents with an Island, and Dandân attacks AI; aimed at AI2 it is refused; with no Island of its controller's its state trigger goes on the stack once and sacrifices it.");
  }

  // 535d — Juggernaut: AI's Juggernaut attacks the human, whose Wall of
  // Omens is refused as a blocker with the reason; their Grizzly Bears may
  // block it, and the blocks are confirmed.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Wall of Omens', 'Grizzly Bears'], library: Array(8).fill('Plains') },
      { activePlayer: 'ai', priority: 'ai', phase: 'declareBlockers', attackersDeclared: true, ai: { ...t.base.ai, battlefield: [{ name: 'Juggernaut', attacking: 'player', tapped: true }] } });
    await t.act("block('Wall of Omens','Juggernaut')");
    await t.cdp.until(`return window.__chuckle.state.logHistory.some(l=>/illegal block refused — "Juggernaut" can't be blocked by Walls — "Wall of Omens" is one\\./.test(l));`, 5000, 'the refusal');
    s = await t.raw();
    assert.equal(s.playerBattlefield.find(c => c.name === 'Wall of Omens').blocking ?? null, null, 'the Wall does not block');
    await t.act("block('Grizzly Bears','Juggernaut')");
    await t.act('confirmBlocks()');
    await t.cdp.until(`return !!window.__chuckle.state.blocksDeclaredBy?.player;`, 5000, 'the blocks');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.filter(c => c.blocking).map(c => c.name), s.aiBattlefield[0].blockedBy.length], [['Grizzly Bears'], 1], 'the Bears block the Juggernaut');
    console.log("PASS 535d: Juggernaut — the human's Wall of Omens is refused as its blocker with the reason (it can't be blocked by Walls); their Grizzly Bears block it and the blocks are confirmed.");
  }

  // 535e — The Foretold Soldier and Mogg Flunkies: AI attacks the human with
  // the Soldier, which must be blocked if able. Confirming no blocks is
  // refused; so is the Flunkies as the only blocker, which can't block alone;
  // with the Bears on the Hill Giant beside it the blocks are confirmed.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Mogg Flunkies', 'Grizzly Bears'], library: Array(8).fill('Plains') },
      { activePlayer: 'ai', priority: 'ai', phase: 'declareBlockers', attackersDeclared: true,
        ai: { ...t.base.ai, battlefield: [{ name: 'The Foretold Soldier', attacking: 'player', tapped: true }, { name: 'Hill Giant', attacking: 'player', tapped: true }] } });
    await t.act('confirmBlocks()');
    await t.cdp.until(`return window.__chuckle.state.logHistory.some(l=>/Rules: "The Foretold Soldier" must be blocked if able\\./.test(l));`, 5000, 'the requirement');
    assert.ok(!(await t.raw()).blocksDeclaredBy?.player, 'no blocks is not a declaration the table accepts');
    await t.act("block('Mogg Flunkies','The Foretold Soldier')");
    await t.act('confirmBlocks()');
    await t.cdp.until(`return window.__chuckle.state.logHistory.some(l=>/Rules: "Mogg Flunkies" can't block alone\\./.test(l));`, 5000, 'the restriction');
    assert.ok(!(await t.raw()).blocksDeclaredBy?.player, 'the Flunkies alone is refused');
    await t.act("block('Grizzly Bears','Hill Giant')");
    await t.act('confirmBlocks()');
    await t.cdp.until(`return !!window.__chuckle.state.blocksDeclaredBy?.player;`, 5000, 'the blocks');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual(s.playerBattlefield.filter(c => c.blocking).map(c => [c.name, s.aiBattlefield.find(a => a.instanceId === c.blocking).name]), [['Mogg Flunkies', 'The Foretold Soldier'], ['Grizzly Bears', 'Hill Giant']], 'both block');
    console.log("PASS 535e: The Foretold Soldier and Mogg Flunkies — the human may not confirm no blocks (the Soldier must be blocked if able) nor the Flunkies as the only blocker (it can't block alone); with the Bears blocking the Hill Giant beside it the blocks are confirmed.");
  }

  // 535f — Torchling: the human pays {R} for "Target creature blocks this
  // creature this turn if able" on AI's Grizzly Bears and attacks AI with
  // Torchling; AI, which would let a 3/3 through, blocks it with the Bears.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Torchling', 'Mountain'], library: Array(8).fill('Mountain') }, { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'] } });
    await t.act("activate('Torchling')");
    await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='targeting'||window.__chuckleFlags?.targeting)return true;if(p?.kind!=='abilityPicker')return false;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/blocks this creature this turn if able/i.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, "Torchling's target");
    await t.act("target('Grizzly Bears','ai')");
    await t.progress(`!s.stack.length&&!p&&s.aiBattlefield.some(c=>(c.mustBlockIdsThisTurn||[]).length)`, 'the bind');
    s = await t.raw(); t.noFallback(s);
    assert.ok(s.logHistory.some(l => /"Grizzly Bears" blocks "Torchling" this turn if able\./.test(l)) && s.playerBattlefield.find(c => c.name === 'Mountain').tapped, 'the Bears are bound for {R}');
    await t.cdp.until(`const s=window.__chuckle.state;if(s.currentPhase==='declareAttackers')return true;if(!s.stack.length&&!window.__chuckle.do.prompt())window.__chuckle.do.nextStep();return false;`, 15000, 'the declare-attackers step');
    await t.act("attack('Torchling','ai')");
    await t.cdp.until(`const s=window.__chuckle.state;if(s.currentPhase==='declareBlockers')return true;if(s.priorityPlayer==='player'&&!s.stack.length&&!window.__chuckle.do.prompt())window.__chuckle.do.pass();return false;`, 15000, 'the declare-blockers step');
    await t.cdp.until(`const s=window.__chuckle.state;if(s.blocksDeclaredBy?.ai||s.blocksDeclared)return true;window.__chuckle.do.aiBlocks('ai');return false;`, 15000, "AI's blocks");
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.aiBattlefield.filter(c => c.blocking).map(c => c.name), s.playerBattlefield.find(c => c.name === 'Torchling').blockedBy.length], [['Grizzly Bears'], 1], 'AI blocks Torchling with the bound Bears');
    console.log("PASS 535f: Torchling — the human binds AI's Grizzly Bears for {R} and attacks with Torchling; AI's own declaration blocks it with the Bears, as the requirement asks.");
  }

  // 535g — Alluring Scent: the human casts it on their Hill Giant and
  // attacks AI; every creature of AI's that can block the Giant does.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Alluring Scent'], battlefield: ['Hill Giant', 'Forest', 'Forest', 'Forest'], library: Array(8).fill('Forest') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears', 'Elite Vanguard', { name: 'Craw Wurm', tapped: true }] } });
    await t.act("cast('Alluring Scent')");
    await t.aimAt('Hill Giant', 'player', 0);
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&s.playerBattlefield.some(c=>c.lureThisTurn))return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 15000, 'the lure');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Hill Giant').lureThisTurn, s.playerGraveyard.map(c => c.name)], [true, ['Alluring Scent']], 'the Giant is a lure this turn');
    await t.cdp.until(`const s=window.__chuckle.state;if(s.currentPhase==='declareAttackers')return true;if(!s.stack.length&&!window.__chuckle.do.prompt())window.__chuckle.do.nextStep();return false;`, 15000, 'the declare-attackers step');
    await t.act("attack('Hill Giant','ai')");
    await t.cdp.until(`const s=window.__chuckle.state;if(s.currentPhase==='declareBlockers')return true;if(s.priorityPlayer==='player'&&!s.stack.length&&!window.__chuckle.do.prompt())window.__chuckle.do.pass();return false;`, 15000, 'the declare-blockers step');
    await t.cdp.until(`const s=window.__chuckle.state;if(s.blocksDeclaredBy?.ai||s.blocksDeclared)return true;window.__chuckle.do.aiBlocks('ai');return false;`, 15000, "AI's blocks");
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.aiBattlefield.filter(c => c.blocking).map(c => c.name).sort(), s.playerBattlefield.find(c => c.name === 'Hill Giant').blockedBy.length], [['Elite Vanguard', 'Grizzly Bears'], 2], 'both untapped creatures block the Giant; the tapped Wurm cannot');
    console.log("PASS 535g: Alluring Scent — cast on the human's Hill Giant, it makes AI block the Giant with both of its untapped creatures; its tapped Craw Wurm stays out.");
  }

  // 535h — Sidar Kondo of Jamuraa: with AI's Sidar Kondo out, the human's
  // Craw Wurm (no flying, no reach) is refused as a blocker of AI's 2-power
  // Grizzly Bears, with the reason, and may block the Hill Giant beside them.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Craw Wurm'], library: Array(8).fill('Forest') },
      { activePlayer: 'ai', priority: 'ai', phase: 'declareBlockers', attackersDeclared: true,
        ai: { ...t.base.ai, battlefield: ['Sidar Kondo of Jamuraa', { name: 'Grizzly Bears', attacking: 'player', tapped: true }, { name: 'Hill Giant', attacking: 'player', tapped: true }] } });
    await t.act("block('Craw Wurm','Grizzly Bears')");
    await t.cdp.until(`return window.__chuckle.state.logHistory.some(l=>/illegal block refused — "Craw Wurm" can't block creatures with power 2 or less \\("Sidar Kondo of Jamuraa"\\) — "Grizzly Bears" has 2\\./.test(l));`, 5000, 'the refusal');
    assert.equal((await t.raw()).playerBattlefield[0].blocking ?? null, null, 'the Wurm does not block the Bears');
    await t.act("block('Craw Wurm','Hill Giant')");
    await t.act('confirmBlocks()');
    await t.cdp.until(`return !!window.__chuckle.state.blocksDeclaredBy?.player;`, 5000, 'the blocks');
    s = await t.raw(); t.noFallback(s);
    assert.equal(s.aiBattlefield.find(c => c.instanceId === s.playerBattlefield[0].blocking).name, 'Hill Giant', 'the Wurm blocks the Hill Giant');
    console.log("PASS 535h: Sidar Kondo of Jamuraa — the human's Craw Wurm is refused as a blocker of AI's 2-power Grizzly Bears, with the reason, and blocks the Hill Giant instead.");
  }

  // 536a — Diamond Weapon: "Immune — Prevent all combat damage that would be
  // dealt to Diamond Weapon." The human blocks AI's Craw Wurm with it: the
  // Wurm's 6 combat damage is prevented and the Wurm dies. A Lightning Bolt is
  // no combat damage: aimed at the Weapon afterwards, it marks its 3.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Diamond Weapon'], library: Array(8).fill('Plains') },
      { phase: 'declareBlockers', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: [{ name: 'Craw Wurm', attacking: 'player', tapped: true }] } });
    await t.act("block('Diamond Weapon','Craw Wurm')");
    await t.cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>/Confirm Blocks|Declare Blockers/i.test(b.textContent)&&!b.disabled);if(b)b.click();return b?.textContent||null;");
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.aiGraveyard.some(c=>c.name==='Craw Wurm')&&!s.stack.length&&!s.pendingCombatDamage)return true;if(p)return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, 30000, 'the Wurm dies');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([Number(s.playerBattlefield.find(c => c.name === 'Diamond Weapon')?.damageMarked || 0), s.aiGraveyard.map(c => c.name), s.playerLife], [0, ['Craw Wurm'], 40], 'the Weapon is dealt no combat damage; the Wurm dies');
    assert.ok(s.logHistory.some(l => /"Diamond Weapon": 6 damage becomes 0 \(all prevented\)/.test(l)), 'the prevention is logged');
    await shot('536-shields');
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Diamond Weapon'], library: Array(8).fill('Plains') },
      { phase: 'main1', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: [] }, stack: [{ card: 'Lightning Bolt', controller: 'ai', target: 'Diamond Weapon' }] });
    await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Lightning Bolt')`, 'the Bolt');
    s = await t.raw(); t.noFallback(s);
    assert.equal(Number(s.playerBattlefield.find(c => c.name === 'Diamond Weapon')?.damageMarked || 0), 3, 'a Lightning Bolt is not combat damage');
    console.log("PASS 536a: Diamond Weapon — blocking AI's Craw Wurm, it is dealt none of the Wurm's 6 combat damage and kills it; a Lightning Bolt aimed at it afterwards still marks 3.");
  }

  // 536b — Barrenton Medic: AI's Shock targets the human's Grizzly Bears; in
  // response the human taps the Medic and is asked through the any-target
  // picker — every player and every creature — and names the Bears. The
  // shield resolves first; the Shock's 2 becomes 1 and the Bears live.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Barrenton Medic', 'Grizzly Bears'], library: Array(8).fill('Plains') },
      { phase: 'main1', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: ['Craw Wurm'] }, stack: [{ card: 'Shock', controller: 'ai', target: 'Grizzly Bears' }] });
    await t.act("activate('Barrenton Medic')");
    await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='zoneTarget')return true;if(p?.kind!=='abilityPicker')return false;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/Prevent the next 1 damage/i.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, 'the any-target picker');
    const offered = (await t.prompt()).candidates;
    assert.ok(offered.length === 7 && ['Barrenton Medic', 'Grizzly Bears', 'Craw Wurm'].every(name => offered.includes(name)), 'four players and the three creatures are offered');
    await t.act("zoneTarget('Grizzly Bears')");
    await t.cdp.until(`return window.__chuckle.state.stack.length===2;`, 15000, 'the shield on the stack');
    s = await t.raw();
    assert.deepEqual([s.stack.map(i => i.card.name), s.playerBattlefield.find(c => c.name === 'Barrenton Medic').tapped], [['Shock', 'Barrenton Medic Ability'], true], 'the shield above the Shock; the Medic tapped');
    await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Shock')`, 'the shield, then the Shock');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([Number(s.playerBattlefield.find(c => c.name === 'Grizzly Bears')?.damageMarked || 0), (s.combatPreventionEffects || []).length, s.playerGraveyard.length], [1, 0, 0], 'the Bears take 1 and live; the shield is used up');
    assert.ok(s.logHistory.some(l => /\[Prevention\] "Barrenton Medic": the next 1 damage that would be dealt to "Grizzly Bears" this turn is prevented\./.test(l)), 'the shield is logged');
    assert.ok(s.logHistory.some(l => /"Barrenton Medic": 2 damage becomes 1 \(1 prevented\)/.test(l)), 'the prevention is logged');
    console.log("PASS 536b: Barrenton Medic — in response to AI's Shock the human taps it, is offered every player and creature through the any-target picker and shields the Grizzly Bears; the Shock's 2 damage becomes 1 and the Bears live.");
  }

  // 536c — Nomads en-Kor: AI's Shock targets the Nomads; the human activates
  // them twice for {0}, is refused AI's Craw Wurm as the creature that takes
  // the damage (not theirs), and names their Hill Giant both times. The
  // Shock's 2 damage is dealt to the Giant instead; the 1/1 Nomads live.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Nomads en-Kor', 'Hill Giant'], library: Array(8).fill('Plains') },
      { phase: 'main1', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: ['Craw Wurm'] }, stack: [{ card: 'Shock', controller: 'ai', target: 'Nomads en-Kor' }] });
    const redirect = async (size) => {
      await t.act("activate('Nomads en-Kor')");
      await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, "the Nomads' target");
      if (size === 2) {
        await t.act("target('Craw Wurm','ai')");
        assert.equal((await t.raw()).stack.length, 1, "AI's Wurm is not a creature the human controls: refused");
      }
      await t.act("target('Hill Giant','player')");
      await t.cdp.until(`return window.__chuckle.state.stack.length===${size};`, 15000, 'the redirection on the stack');
    };
    await redirect(2);
    await redirect(3);
    await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Shock')`, 'the redirections, then the Shock');
    s = await t.raw(); t.noFallback(s);
    const marked = name => Number(s.playerBattlefield.find(c => c.name === name)?.damageMarked || 0);
    assert.deepEqual([s.playerBattlefield.map(c => c.name), marked('Nomads en-Kor'), marked('Hill Giant'), (s.combatPreventionEffects || []).length], [['Nomads en-Kor', 'Hill Giant'], 0, 2, 0], "the Giant takes the Shock's 2; the Nomads live");
    assert.ok(s.logHistory.some(l => /\[Redirection\] "Nomads en-Kor": the next 1 damage that would be dealt to "Nomads en-Kor" this turn is dealt to "Hill Giant" instead\./.test(l)), 'the redirection is logged');
    console.log("PASS 536c: Nomads en-Kor — in response to AI's Shock the human activates them twice for {0}, is refused AI's Craw Wurm and names their Hill Giant; the Shock's 2 damage is dealt to the Giant instead and the Nomads live.");
  }

  // 537a — Comet Storm: the human pays its multikicker twice, is asked for
  // three targets — AI's Grizzly Bears, its Craw Wurm and AI itself — and
  // names X=3 as they pay: the Bears die, the Wurm takes 3 and AI loses 3.
  {
    const button = (re, label) => t.cdp.until(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)return false;b.click();return true;`, 10000, label);
    await t.act('holdAi(true)');
    await t.load({ hand: ['Comet Storm'], battlefield: [], mana: { R: 2, C: 5 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears', 'Craw Wurm'] } });
    const life = (await t.raw()).aiLife;
    await t.act("cast('Comet Storm')");
    await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>/^×2$/.test(b.textContent.trim()));`, 10000, 'the multikicker count');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Multikicker \{1\}[^]*Choose any target, then choose another target for each time this spell was kicked\./, 'the count is asked with the card\'s own sentence');
    await shot('537-kicker');
    await button('/^×2$/', 'two kicks');
    await t.progress(`p?.kind==='zoneTarget'`, 'the three targets');
    const p = await t.prompt();
    assert.deepEqual([p.card, ['Grizzly Bears', 'Craw Wurm', 'AI'].every(n => p.candidates.includes(n)), p.candidates.includes('PLAYER')], ['Comet Storm', true, true], 'creatures and players are offered');
    await t.act("zoneTargets('Grizzly Bears','Craw Wurm','AI')");
    await t.progress(`p?.kind==='manaPayment'`, 'the payment');
    await t.act('payX(3)');
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Comet Storm')`, 'the storm');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.aiBattlefield.map(c => [c.name, c.damageMarked || 0]), s.aiGraveyard.map(c => c.name), s.aiLife, Object.values(s.playerManaPool).reduce((n, v) => n + v, 0), s.playerGraveyard.find(c => c.name === 'Comet Storm').timesKicked],
      [[['Craw Wurm', 3]], ['Grizzly Bears'], life - 3, 0, undefined], 'three targets, 3 damage each; {X}{R}{R} with X=3 and {1} twice paid');
    assert.ok(s.logHistory.some(l => /PLAYER casts "Comet Storm" onto the Stack/.test(l)), 'cast from the table');
    console.log("PASS 537a: Comet Storm — the human pays its multikicker twice, picks AI's Grizzly Bears, its Craw Wurm and AI as the three targets and pays X=3: the Bears die, the Wurm takes 3 and AI loses 3.");
  }

  // 537b — Thornscape Battlemage ("Kicker {R} and/or {W}"): the prompt offers
  // either kicker alone or both. The human pays {W} only: the {W} trigger
  // destroys AI's Sol Ring, the {R} trigger never goes on the stack.
  {
    const button = (re, label) => t.cdp.until(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)return false;b.click();return true;`, 10000, label);
    await t.act('holdAi(true)');
    await t.load({ hand: ['Thornscape Battlemage'], battlefield: [], mana: { G: 1, R: 1, W: 1, C: 2 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Sol Ring', 'Grizzly Bears'] } });
    const before = await t.raw(), lives = ['ai', 'ai2', 'ai3'].map(seat => before[seat + 'Life']);
    await t.act("cast('Thornscape Battlemage')");
    await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>/^Pay \\{W\\} only$/.test(b.textContent.trim()));`, 10000, 'the two kickers');
    const offered = await t.cdp.evaluate(`return [...document.querySelectorAll('button')].map(b=>b.textContent.trim()).filter(x=>/Kicker|^Pay /.test(x));`);
    assert.deepEqual(offered, ['No Kicker', 'Pay both ({R} + {W})', 'Pay {R} only', 'Pay {W} only'], 'neither, both, or either alone');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Pay either or both of its kicker costs, \{R\} and\/or \{W\}/, 'both costs are named');
    await button('/^Pay \\{W\\} only$/', 'the {W} kicker');
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.playerBattlefield.some(c=>c.name==='Thornscape Battlemage')&&(p?.kind==='targeting'||p?.kind==='zoneTarget'||window.__chuckleFlags?.targeting||(!s.stack.length&&!p)))return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'the Battlemage and its trigger');
    s = await t.raw();
    if (s.stack.length || (await t.prompt())) { await t.aimAt('Sol Ring', 'ai', 1); await t.progress(`!s.stack.length&&!p`, 'the destroy'); }
    s = await t.raw(); t.noFallback(s);
    const mage = s.playerBattlefield.find(c => c.name === 'Thornscape Battlemage');
    assert.deepEqual([s.aiBattlefield.map(c => c.name), s.aiGraveyard.map(c => c.name), mage.kickedWith, ['ai', 'ai2', 'ai3'].map(x => s[x + 'Life']), s.logHistory.filter(l => /"Thornscape Battlemage ETB Trigger" resolves/.test(l)).length],
      [['Grizzly Bears'], ['Sol Ring'], ['{W}'], lives, 1], 'the Sol Ring is destroyed; no damage; one trigger only');
    assert.ok(s.logHistory.some(l => /PLAYER casts "Thornscape Battlemage" onto the Stack \[Kicked\]/.test(l)), 'cast kicked');
    console.log("PASS 537b: Thornscape Battlemage — offered neither kicker, both, or either alone, the human pays {W} only: its {W} trigger destroys AI's Sol Ring and the {R} trigger never happens.");
  }

  // 537c — Vicious Offering ("Kicker—Sacrifice a creature."): the human is
  // offered the kicker beside "No kicker", takes it, gives up their
  // Ornithopter, and AI's Hill Giant gets -5/-5 and dies.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Vicious Offering'], battlefield: ['Ornithopter', 'Craw Wurm'], mana: { B: 1, C: 1 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
    await t.act("cast('Vicious Offering')");
    await t.progress(`p?.kind==='castCost'||p?.kind==='targeting'||p?.kind==='zoneTarget'||!!window.__chuckleFlags?.targeting`, 'the target or the kicker');
    if ((await t.prompt())?.kind !== 'castCost') await t.aimAt('Hill Giant', 'ai', 1);
    await t.progress(`p?.kind==='castCost'&&Array.isArray(p.options)`, 'the kicker question');
    let p = await t.prompt();
    assert.deepEqual(p.options, [{ optionIndex: 0, label: 'Kicker — sacrifice a creature', available: true }, { optionIndex: 1, label: 'No kicker', available: true }], 'the kicker, or none');
    await t.act('chooseModes(0)');
    await t.progress(`p?.kind==='castCost'&&p.mode==='sacrifice'`, 'the creature to sacrifice');
    p = await t.prompt();
    assert.deepEqual(p.candidates, ['Ornithopter', 'Craw Wurm'], 'their creatures are offered');
    await t.act("payCost('Ornithopter')");
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Vicious Offering'))return true;if(p?.kind==='targeting'||window.__chuckleFlags?.targeting){window.__chuckle.do.target('Hill Giant','ai');return false;}const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'the Offering');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.aiBattlefield.map(c => c.name), s.aiGraveyard.map(c => c.name), s.playerBattlefield.map(c => c.name), s.playerGraveyard.map(c => c.name).sort()],
      [[], ['Hill Giant'], ['Craw Wurm'], ['Ornithopter', 'Vicious Offering']], 'the Ornithopter is sacrificed; the Giant gets -5/-5 and dies');
    assert.ok(s.logHistory.some(l => /PLAYER casts "Vicious Offering" onto the Stack \[Kicked\]/.test(l)), 'cast kicked');
    console.log("PASS 537c: Vicious Offering — offered its kicker beside \"No kicker\", the human sacrifices their Ornithopter for it and AI's Hill Giant gets -5/-5 and dies.");
  }

  // 537d — Chocobo Kick ("Kicker—Return a land you control to its owner's
  // hand."): the human aims their Craw Wurm at AI's Hill Giant, takes the
  // kicker and returns a Forest; the Wurm deals twice its power, 12.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Chocobo Kick'], battlefield: ['Craw Wurm', 'Forest', 'Forest'], mana: { G: 1, C: 1 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
    await t.act("cast('Chocobo Kick')");
    const seen = [];
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt(),d=window.__chuckle.do,log=window.__chocobo=window.__chocobo||[];
      if(!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Chocobo Kick'))return true;
      if(p?.kind==='targeting'||window.__chuckleFlags?.targeting){const first=!(p?.selected>0);log.push('target '+(first?'Craw Wurm':'Hill Giant'));if(first)d.target('Craw Wurm','player');else d.target('Hill Giant','ai');return false;}
      if(p?.kind==='castCost'&&Array.isArray(p.options)){log.push('options '+p.options.map(o=>o.label).join(' | '));d.chooseModes(0);return false;}
      if(p?.kind==='castCost'&&p.mode==='sacrifice'){log.push('return '+p.candidates.join(','));d.payCost('Forest');return false;}
      const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}
      if(s.stack.length&&s.priorityPlayer==='player'&&!p)d.pass();return false;`, 30000, 'the Kick');
    seen.push(...await t.cdp.evaluate('const l=window.__chocobo||[];window.__chocobo=[];return l;'));
    s = await t.raw(); t.noFallback(s);
    assert.ok(seen.includes("options Kicker — return a land you control to its owner's hand | No kicker") && seen.includes('return Forest,Forest'), `the kicker and the land were asked: ${seen.join('; ')}`);
    assert.deepEqual([s.playerHand.map(c => c.name), s.playerBattlefield.map(c => c.name).sort(), s.aiBattlefield.map(c => c.name), s.aiGraveyard.map(c => c.name)],
      [['Forest'], ['Craw Wurm', 'Forest'], [], ['Hill Giant']], 'a Forest is back in hand; the Giant is dead');
    assert.ok(s.logHistory.some(l => /"Craw Wurm" deals 12 damage to "Hill Giant"/.test(l)) && s.logHistory.some(l => /PLAYER returns "Forest" to its owner's hand to kick "Chocobo Kick"/.test(l)) &&
      s.logHistory.some(l => /PLAYER casts "Chocobo Kick" onto the Stack \[Kicked\]/.test(l)), 'kicked: twice the Wurm\'s power');
    console.log("PASS 537d: Chocobo Kick — the human aims their Craw Wurm at AI's Hill Giant, takes the kicker and returns a Forest to hand; the Wurm deals 12 damage, twice its power.");
  }

  // 538a — Brighthearth Banneret: reinforce from the hand. The human pays
  // {1}{R}, discards the Banneret and aims the counter at their Grizzly
  // Bears: the card is in the graveyard before the ability resolves.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Brighthearth Banneret'], battlefield: ['Grizzly Bears', 'Mountain', 'Mountain'], graveyard: [], library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
    await t.act("cycle('Brighthearth Banneret')");
    await t.progress("p?.kind==='targeting'||p?.kind==='zoneTarget'", "reinforce's target");
    await shot('538-keywords');
    await t.aimAt('Grizzly Bears', 'player');
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Brighthearth Banneret')&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears'&&c.counters?.['+1/+1'])`, 'the counter');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Grizzly Bears').counters['+1/+1'], s.playerBattlefield.filter(c => c.name === 'Mountain' && c.tapped).length, s.playerHand.length, s.playerGraveyard.map(c => c.name)],
      [1, 2, 0, ['Brighthearth Banneret']], 'one +1/+1 counter for {1}{R} and the discard');
    console.log("PASS 538a: Brighthearth Banneret — the human reinforces from their hand: {1}{R}, the Banneret discarded, and a +1/+1 counter on the Grizzly Bears they aimed at.");
  }

  // 538b — Shattering Spree: replicate. The human is asked how many times
  // to pay {R} (three Mountains: at most twice), pays it twice, and is asked
  // each copy's target: the Ornithopter, then AI2's Sol Ring. All three
  // artifacts are destroyed.
  {
    const button = re => t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
    // The count buttons of the replicate question (the panel under its heading).
    const counts = () => t.cdp.evaluate(`const h=[...document.querySelectorAll('h2')].find(h=>/^Replicate /.test(h.textContent.trim()));return h?[...h.parentElement.querySelectorAll('button:not(:disabled)')].map(b=>b.textContent.trim()):[];`);
    const count = n => t.cdp.evaluate(`const h=[...document.querySelectorAll('h2')].find(h=>/^Replicate /.test(h.textContent.trim()));const b=[...h.parentElement.querySelectorAll('button:not(:disabled)')].find(b=>b.textContent.trim()==='×${n}');if(!b)throw Error('no ×${n}');b.click();`);
    const option = async re => { await button(re); await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()));`, 5000, 'Resolve'); await button('/^Resolve [(]1/'); };
    await t.act('holdAi(true)');
    await t.load({ hand: ['Shattering Spree'], battlefield: ['Mountain', 'Mountain', 'Mountain'], graveyard: [], library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Sol Ring', 'Ornithopter'] }, ai2: { ...t.base.ai2, battlefield: ['Sol Ring'] } });
    await t.act("cast('Shattering Spree')");
    await t.cdp.until(`return /Replicate \\{R\\}/.test(document.body.innerText);`, 8000, 'the replicate question');
    assert.deepEqual(await counts(), ['No copies', '×1', '×2', 'Cancel the cast'], 'three Mountains pay the Spree and at most two replicate costs');
    await count(2);
    await t.aimAt('Sol Ring', 'ai');
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='stackCopyChoice'`, "the first copy's target");
    let p = await t.prompt();
    assert.deepEqual([p.labels, /^Replicate: 2 copies remaining\./.test(p.choiceNote)], [['Keep all original targets', 'Keep target 1: Sol Ring', 'Target Ornithopter (AI)', 'Target Sol Ring (AI2)'], true], "the first copy's choices");
    s = await t.raw();
    assert.deepEqual([s.stack.map(i => i.card.name), s.stack[0].replicateCount, s.playerBattlefield.filter(c => c.tapped).length], [['Shattering Spree', 'Shattering Spree Replicate'], 2, 3], '{R}{R}{R} paid, the trigger above the spell');
    await option('/^Target Ornithopter/');
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='stackCopyChoice'&&/1 copy remaining/.test(s.pendingResolutionChoice.choiceNote)`, "the second copy's target");
    await option('/^Target Sol Ring [(]AI2[)]/');
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Shattering Spree')`, 'the Spree and its copies');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.aiBattlefield.map(c => c.name), s.ai2Battlefield.map(c => c.name), s.playerGraveyard.map(c => c.name), s.playerHand.length],
      [[], [], ['Shattering Spree'], 0], 'every artifact destroyed; only the card itself reaches the graveyard');
    console.log("PASS 538b: Shattering Spree — the human is asked how many times to pay replicate, pays {R} twice, aims each copy (the Ornithopter, AI2's Sol Ring), and all three artifacts are destroyed.");
  }

  // 538c — Yavimaya Steelcrusher: enlist. As it attacks the human is shown
  // their idle creatures — the summoning-sick Craw Wurm is not among them —
  // and taps the Hill Giant: the Steelcrusher is 5/2 until end of turn.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Yavimaya Steelcrusher', 'Hill Giant', 'Llanowar Elves', { name: 'Craw Wurm', summoningSickness: true }], graveyard: [], library: Array(8).fill('Plains') },
      { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
    await t.act("attack('Yavimaya Steelcrusher','ai')");
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='enlist'`, 'the enlist question');
    let p = await t.prompt();
    assert.deepEqual([p.choiceKind, p.cards.map(c => c.name), p.min, p.max], ['cards', ['Hill Giant', 'Llanowar Elves'], 0, 1], 'the idle creatures, one or none');
    const giant = p.cards[0].instanceId;
    await t.cdp.evaluate(`document.getElementById('cost-pick-${giant}').click();`);
    await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled){b.click();return true;}return false;`, 5000, 'confirm');
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant'&&c.tapped)`, 'the enlisting');
    s = await t.raw(); t.noFallback(s);
    const crusher = s.playerBattlefield.find(c => c.name === 'Yavimaya Steelcrusher');
    assert.deepEqual([crusher.tempPower, crusher.attacking, s.playerBattlefield.filter(c => c.tapped).map(c => c.name).sort()], [3, true, ['Hill Giant', 'Yavimaya Steelcrusher']], '+3/+0 from the tapped Hill Giant');
    console.log("PASS 538c: Yavimaya Steelcrusher — attacking, the human is offered their idle Hill Giant and Llanowar Elves (not the summoning-sick Craw Wurm), taps the Giant, and the Steelcrusher gets +3/+0 until end of turn.");
  }

  // 538d — Wanderwine Prophets: champion a Merfolk. Entering, it asks the
  // human which other Merfolk to exile (the Grizzly Bears is not offered);
  // the Pearl Trident is exiled, linked to the Prophets.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Wanderwine Prophets'], battlefield: ['Merfolk of the Pearl Trident', 'Grizzly Bears', 'Island', 'Island', 'Island', 'Island', 'Island', 'Island'], graveyard: [], library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
    await t.act("cast('Wanderwine Prophets')");
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='champion'`, 'the champion question');
    let p = await t.prompt();
    assert.deepEqual([p.choiceKind, p.cards.map(c => c.name), p.min, p.max, /^Champion: exile another Merfolk you control/.test(p.prompt)], ['cards', ['Merfolk of the Pearl Trident'], 0, 1, true], 'only the other Merfolk, or none to sacrifice');
    const merfolk = p.cards[0].instanceId;
    await t.cdp.evaluate(`document.getElementById('cost-pick-${merfolk}').click();`);
    await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled){b.click();return true;}return false;`, 5000, 'confirm');
    await t.progress(`!s.stack.length&&!p&&s.playerExile.some(c=>c.name==='Merfolk of the Pearl Trident')`, 'the exile');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.filter(c => !/Island/.test(c.name)).map(c => c.name), s.playerExile.map(c => [c.name, c.exiledBy?.name])],
      [['Grizzly Bears', 'Wanderwine Prophets'], [['Merfolk of the Pearl Trident', 'Wanderwine Prophets']]], 'the Prophets stay; the Merfolk is exiled under them');
    console.log("PASS 538d: Wanderwine Prophets — entering, the human is asked which other Merfolk to exile (the Grizzly Bears is not offered), exiles the Pearl Trident, and keeps the Prophets with the card linked to it.");
  }

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
