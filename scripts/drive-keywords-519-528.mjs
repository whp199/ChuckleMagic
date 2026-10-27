// The top-5,000 dead rows through the table (EDHREC clusters 519–528).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster519';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-519-528', fixtures: ['edhrec-fungus-519', 'edhrec-mists-520', 'edhrec-commit-521', 'edhrec-lavinia-522', 'edhrec-exoskeleton-523', 'edhrec-weardown-524', 'edhrec-eiganjo-525', 'edhrec-pact-526', 'edhrec-grace-527', 'edhrec-kozilek-528'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 519a — Insidious Fungus: the human pays {2} and sacrifices it, chooses
  // the draw as it resolves, draws Forest and puts it onto the battlefield
  // tapped (the Grizzly Bears in hand is no land); AI's Sol Ring and Glorious
  // Anthem stay. Then Bow of Nylea's 2 damage: AI's Hill Giant is refused as
  // its target (no flying), and the Wind Drake dies.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Grizzly Bears'], battlefield: ['Insidious Fungus'], mana: { C: 2 }, library: ['Forest', ...Array(7).fill('Plains')] },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Sol Ring', 'Glorious Anthem'] } });
    await t.act("activate('Insidious Fungus')");
    await t.progress(`p?.kind==='modalChoice'`, 'the mode choice');
    s = await t.raw();
    assert.deepEqual([s.playerGraveyard.map(c => c.name), s.playerManaPool.C], [['Insidious Fungus'], 0], 'sacrificed and {2} paid as it was activated');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Destroy target enchantment/, 'the three modes are offered');
    await shot('519-fungus');
    await t.act('chooseModes(2)');
    await t.progress(`p?.kind==='cardPick'`, 'the land pick');
    assert.deepEqual((await t.prompt()).candidates, ['Forest'], 'the drawn Forest is the only land to put');
    await t.act("pickCards('Forest')");
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Forest')`, 'the Forest enters');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => [c.name, !!c.tapped]), s.playerHand.map(c => c.name), s.playerLibrary.length, s.aiBattlefield.map(c => c.name)],
      [[['Forest', true]], ['Grizzly Bears'], 7, ['Sol Ring', 'Glorious Anthem']], 'Forest drawn and put tapped; nothing of AI destroyed');

    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Bow of Nylea'], mana: { G: 1, C: 1 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant', 'Wind Drake'] } });
    await t.act("activate('Bow of Nylea')");
    await t.progress(`p?.kind==='modalChoice'`, "the Bow's mode choice");
    await t.act('chooseModes(1)');
    await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, "the Bow's target");
    await t.act("target('Hill Giant','ai')");
    s = await t.raw();
    assert.ok(s.stack.length === 1 && !s.stack[0].targetCardId && (s.aiBattlefield.find(c => c.name === 'Hill Giant').damageMarked || 0) === 0, 'the Giant has no flying: refused');
    await t.act("target('Wind Drake','ai')");
    await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Wind Drake')`, 'the 2 damage');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.aiBattlefield.map(c => c.name), s.aiGraveyard.map(c => c.name), s.playerBattlefield.find(c => c.name === 'Bow of Nylea').tapped, s.playerManaPool.G + s.playerManaPool.C],
      [['Hill Giant'], ['Wind Drake'], true, 0], 'the Drake dies; the Bow tapped and {1}{G} paid');
    console.log("PASS 519a: Insidious Fungus — sacrificed for {2}, the human chooses the draw, draws Forest and puts it onto the battlefield tapped; Bow of Nylea's 2 damage refuses AI's Hill Giant and kills its Wind Drake.");
  }

  // 520a — Constant Mists: attacked in AI's turn by Craw Wurm and Hill Giant,
  // the human casts it and pays its buyback, is offered only their lands and
  // sacrifices Island; it resolves back into their hand, and the combat
  // damage that follows is prevented.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Constant Mists'], battlefield: ['Forest', 'Island', 'Grizzly Bears'], mana: { G: 1, C: 1 }, library: Array(8).fill('Plains') },
      { activePlayer: 'ai', priority: 'player', phase: 'declareBlockers', blocksDeclared: true, blocksDeclaredBy: { ai: true, ai2: true, ai3: true, player: true },
        ai: { ...t.base.ai, battlefield: [{ name: 'Craw Wurm', attacking: 'player', tapped: true }, { name: 'Hill Giant', attacking: 'player', tapped: true }] } });
    await t.act("cast('Constant Mists')");
    await t.progress(`p?.kind==='castCost'&&p.mode==='alternative'`, 'the buyback question');
    assert.deepEqual((await t.prompt()).options.map(o => [o.label, o.available]),
      [['Buyback — sacrifice a land (it returns to your hand as it resolves)', true], ["Don't pay buyback", true]], 'buyback or not');
    await shot('520-mists');
    await t.cdp.evaluate(`document.querySelector('[data-additional-cost-option="0"]').click();`);
    await t.progress(`p?.kind==='castCost'&&p.mode==='sacrifice'`, 'the land pick');
    assert.deepEqual([...(await t.prompt()).candidates].sort(), ['Forest', 'Island'], 'only the lands are offered');
    s = await t.raw();
    await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(s.playerBattlefield.find(c => c.name === 'Island').instanceId)}).click();`);
    await t.cdp.evaluate(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled)b.click();`);
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Constant Mists')&&s.combatPreventionEffects?.length)return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'the Mists resolves back to hand');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerHand.map(c => c.name), s.playerGraveyard.map(c => c.name), s.playerBattlefield.map(c => c.name).sort(), s.playerManaPool.G + s.playerManaPool.C],
      [['Constant Mists'], ['Island'], ['Forest', 'Grizzly Bears'], 0], 'Island sacrificed, {1}{G} paid, the Mists back in hand');
    assert.ok(s.logHistory.some(l => /\[Buyback\] "Constant Mists" resolves and returns to its owner's hand/.test(l)), 'the return is logged');
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.currentPhase==='main2'||s.activePlayer!=='ai')return true;if(p)return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, 30000, 'combat completes');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerLife, s.playerBattlefield.map(c => c.name).sort()], [40, ['Forest', 'Grizzly Bears']], 'no combat damage: the human stays at 40');
    console.log("PASS 520a: Constant Mists — attacked by AI's Craw Wurm and Hill Giant, the human pays buyback by sacrificing Island (only lands offered); it returns to their hand and the combat damage is prevented.");
  }

  // 521a — Commit // Memory: with AI's Craw Wurm on the stack, the human
  // casts Commit; the picker offers the Wurm on the stack and AI's Hill
  // Giant, not its Mountain. The Wurm goes under the top card of AI's
  // library without being countered, and the Giant stays.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Commit // Memory'], battlefield: [], mana: { U: 1, C: 3 }, library: Array(8).fill('Plains') },
      { phase: 'main1', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: ['Hill Giant', 'Mountain'] },
        stack: [{ card: 'Craw Wurm', controller: 'ai' }] });
    s = await t.raw();
    assert.deepEqual([s.stack.map(i => i.card.name), s.priorityPlayer], [['Craw Wurm'], 'player'], "AI's Craw Wurm waits on the stack");
    await t.act(`cast(${JSON.stringify('Commit // Memory')})`);
    await t.progress(`p?.kind==='zoneTarget'`, 'the spell-or-permanent picker');
    assert.deepEqual([...(await t.prompt()).candidates].sort(), ['Craw Wurm', 'Hill Giant'], 'the spell on the stack and the nonland permanent, not the land');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Craw Wurm[^]*On the stack · [^]*Hill Giant[^]*'s battlefield/, 'the Wurm is labelled as on the stack, the Giant as on the battlefield');
    await shot('521-commit');
    await t.act("zoneTarget('Craw Wurm')");
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Commit // Memory')`, 'Commit resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.aiLibrary.slice(0, 3).map(c => c.name), s.aiLibrary.length, s.aiBattlefield.map(c => c.name), s.aiGraveyard.length],
      [['Mountain', 'Craw Wurm', 'Mountain'], t.base.ai.library.length + 1, ['Hill Giant', 'Mountain'], 0], 'the Wurm is second from the top; the Giant stays');
    assert.ok(s.logHistory.some(l => /"Commit" puts "Craw Wurm" into its owner's library second from the top/.test(l)), 'the tuck is logged');
    assert.ok(!s.logHistory.some(l => /countered/i.test(l)), 'nothing is countered');
    assert.equal(s.playerManaPool.U + s.playerManaPool.C, 0, '{3}{U} paid');
    console.log("PASS 521a: Commit // Memory — the human picks AI's Craw Wurm on the stack over its Hill Giant; the Wurm goes second from the top of AI's library, not countered.");
  }

  // 522a — Lavinia, Azorius Renegade on AI; the human controls three
  // (tapped) Islands. Harmonize (mana value 4) is refused naming Lavinia
  // while Craw Wurm (a creature, 6) is cast; then the human answers Mind
  // Spring's X: X=2 (4) is refused at payment, X=1 (3) resolves.
  {
    const lock = /AI's Lavinia, Azorius Renegade: you can't cast noncreature spells with mana value greater than the number of lands you control/;
    const islands = Array(3).fill({ name: 'Island', tapped: true });
    const board = { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Lavinia, Azorius Renegade'] } };
    const payX = async x => {
      await t.act("cast('Mind Spring')");
      await t.cdp.until(`return !!document.querySelector('[role=dialog] input[type="number"]');`, 8000, 'the X input');
      await t.cdp.evaluate(`const input=document.querySelector('[role=dialog] input[type="number"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(String(x))});input.dispatchEvent(new Event('input',{bubbles:true}));`);
      await t.sleep(150);
      await t.cdp.evaluate(`const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(!b||b.disabled)throw new Error('Payment unavailable');b.click();`);
      await t.sleep(400);
    };
    await t.act('holdAi(true)');
    await t.load({ hand: ['Harmonize', 'Craw Wurm'], battlefield: islands, mana: { G: 6 }, library: Array(8).fill('Plains') }, board);
    await t.act("cast('Harmonize')");
    await t.sleep(400);
    s = await t.raw();
    assert.ok(s.playerHand.some(c => c.name === 'Harmonize') && !s.stack.length && s.playerManaPool.G === 6, 'Harmonize is refused and nothing is paid');
    // Review of the play report 2026-10-27 fix — the log carries the rule and
    // the numbers but never the card: a refused cast from the hand names it in
    // the human's toast only, because every AI seat reads the log.
    assert.ok(s.logHistory.some(l => lock.test(l) && /\(this one is 4; you control 3\)/.test(l)), 'the refusal names Lavinia, the mana value and the lands');
    assert.ok(!s.logHistory.some(l => /^Rules:.*Harmonize/.test(l)), 'the public log does not name the card held in hand');
    await shot('522-lavinia');
    await t.act("cast('Craw Wurm')");
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Craw Wurm'))return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'Craw Wurm resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.filter(c => c.name !== 'Island').map(c => c.name), s.playerHand.map(c => c.name), s.playerManaPool.G], [['Craw Wurm'], ['Harmonize'], 0], 'a creature spell is not limited');

    await t.act('holdAi(true)');
    await t.load({ hand: ['Mind Spring'], battlefield: islands, mana: { U: 4 }, library: Array(8).fill('Plains') }, board);
    await payX(2);
    s = await t.raw();
    assert.ok(s.playerHand.some(c => c.name === 'Mind Spring') && !s.stack.length && s.playerManaPool.U === 4, 'X=2 (mana value 4) is refused at payment, nothing paid');
    assert.ok(s.logHistory.some(l => lock.test(l) && /\(this one is 4; you control 3\)/.test(l)), 'the X counts toward it');
    assert.ok(!s.logHistory.some(l => /^Rules:.*Mind Spring/.test(l)), 'and the log does not name the card');
    await payX(1);
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Mind Spring')`, 'Mind Spring resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerHand.map(c => c.name), s.playerManaPool.U, s.playerLibrary.length], [['Plains'], 1, 7], 'X=1 (mana value 3): one card drawn');
    console.log("PASS 522a: Lavinia, Azorius Renegade — with three lands the human's Harmonize (4) is refused naming Lavinia and Craw Wurm (a creature) is cast; Mind Spring at X=2 (4) is refused at payment and at X=1 (3) draws a card.");
  }

  // 523a — Grafted Exoskeleton: on the human's Grizzly Bears, it is equipped
  // to their Hill Giant for {2}; it becomes unattached from the Bears, its
  // trigger goes on the stack, and the Bears are sacrificed.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Grizzly Bears', 'Hill Giant', { name: 'Grafted Exoskeleton', attachedToName: 'Grizzly Bears' }], mana: { C: 2 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
    s = await t.raw();
    const id = name => s.playerBattlefield.find(c => c.name === name)?.instanceId;
    const [bears, giant] = [id('Grizzly Bears'), id('Hill Giant')];
    assert.equal(s.playerBattlefield.find(c => c.name === 'Grafted Exoskeleton')?.attachedTo, bears, 'the Exoskeleton starts on the Bears');
    await t.act("activate('Grafted Exoskeleton')");
    await t.aimAt('Hill Giant', 'player');
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.stack.some(i=>i.card?.name==='Grafted Exoskeleton Unattach Trigger'))return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`, 30000, 'the unattach trigger');
    s = await t.raw();
    assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Grafted Exoskeleton')?.attachedTo, s.stack.map(i => i.card.name), s.playerManaPool.C],
      [giant, ['Grafted Exoskeleton Unattach Trigger'], 0], 'on the Giant for {2}, its trigger waiting');
    await shot('523-exoskeleton');
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Grizzly Bears')`, 'the sacrifice');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => c.name), s.playerGraveyard.map(c => c.name), s.playerBattlefield.find(c => c.name === 'Grafted Exoskeleton')?.attachedTo],
      [['Hill Giant', 'Grafted Exoskeleton'], ['Grizzly Bears'], giant], 'the Bears are sacrificed; the Giant wears it');
    assert.ok(s.logHistory.some(l => /"Grafted Exoskeleton" becomes unattached from "Grizzly Bears"/.test(l)), 'the unattaching is logged');
    console.log("PASS 523a: Grafted Exoskeleton — the human equips it from their Grizzly Bears to their Hill Giant for {2}; it becomes unattached from the Bears and its trigger sacrifices them.");
  }

  // 524a — Wear Down: the human promises the gift to AI2, which turns the
  // spell's one target into two; AI's Grizzly Bears is refused (no artifact
  // or enchantment) and AI's Propaganda and Sol Ring are picked. AI2 draws
  // first, then both are destroyed; the Bears and the human's own Sol Ring stay.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Wear Down'], battlefield: ['Sol Ring'], mana: { G: 2 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Propaganda', 'Sol Ring', 'Grizzly Bears'] }, ai2: { ...t.base.ai2, battlefield: ['Craw Wurm'] } });
    s = await t.raw();
    const ai2Hand = s.ai2Hand.length;
    await t.act("cast('Wear Down')");
    await t.progress(`p?.kind==='giftChoice'`, 'the gift prompt');
    assert.deepEqual((await t.prompt()).recipients, ['ai', 'ai2', 'ai3'], 'any opponent may be promised the gift');
    await shot('524-weardown');
    await t.cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Promise to AI2').click();`);
    await t.progress(`p?.kind==='targeting'&&p.count===2&&p.min===2`, 'the two targets');
    await t.act("target('Grizzly Bears','ai')");
    assert.equal((await t.prompt()).selected, 0, 'a creature is refused');
    await t.act("target('Propaganda','ai')");
    await t.progress(`p?.kind==='targeting'&&p.selected===1`, 'the second target');
    await t.act("target('Sol Ring','ai')");
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Wear Down'))return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'Wear Down resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.aiBattlefield.map(c => c.name), s.aiGraveyard.map(c => c.name).sort(), s.playerBattlefield.map(c => c.name), s.playerManaPool.G],
      [['Grizzly Bears'], ['Propaganda', 'Sol Ring'], ['Sol Ring'], 0], "AI's Propaganda and Sol Ring destroyed; the Bears and the human's Sol Ring stay; {1}{G} paid");
    assert.equal(s.ai2Hand.length, ai2Hand + 1, 'AI2 drew its gift');
    const gift = s.logHistory.findIndex(l => /\[Gift\] "Wear Down": PLAYER promised AI2 a gift/.test(l));
    assert.ok(gift > -1 && s.logHistory.findIndex(l => /Propaganda/.test(l) && /graveyard/i.test(l)) > gift, 'the gift comes before the destruction');
    console.log("PASS 524a: Wear Down — the human promises AI2 the gift and picks AI's Propaganda and Sol Ring (its Grizzly Bears refused); AI2 draws, then both are destroyed.");
  }

  // 525a — Eiganjo Castle: AI's Lightning Bolt targets the human's Isamaru,
  // Hound of Konda; in response the human pays {W} and taps the Castle, is
  // refused the Grizzly Bears as its target (not legendary) and shields
  // Isamaru. The shield resolves first; the Bolt's 3 damage becomes 1 and
  // Isamaru lives, the shield used up.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Eiganjo Castle', 'Isamaru, Hound of Konda', 'Grizzly Bears'], mana: { W: 1 }, library: Array(8).fill('Plains') },
      { phase: 'main1', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: ['Kenrith, the Returned King'] },
        stack: [{ card: 'Lightning Bolt', controller: 'ai', target: 'Isamaru, Hound of Konda' }] });
    s = await t.raw();
    assert.deepEqual([s.stack.map(i => i.card.name), s.priorityPlayer], [['Lightning Bolt'], 'player'], "AI's Lightning Bolt waits on the stack");
    await t.act("activate('Eiganjo Castle')");
    await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, "the Castle's target");
    await t.act("target('Grizzly Bears','player')");
    s = await t.raw();
    assert.ok(s.stack.length === 1 && !s.combatPreventionEffects?.length && !s.playerBattlefield.find(c => c.name === 'Eiganjo Castle').tapped, 'the Bears is not legendary: refused');
    await t.act("target('Isamaru, Hound of Konda','player')");
    await t.cdp.until(`return window.__chuckle.state.stack.length===2;`, 15000, 'the shield on the stack');
    s = await t.raw();
    assert.deepEqual([s.stack.map(i => i.card.name), s.playerBattlefield.find(c => c.name === 'Eiganjo Castle').tapped, s.playerManaPool.W],
      [['Lightning Bolt', 'Eiganjo Castle Ability'], true, 0], 'the shield above the Bolt; {W} paid and the Castle tapped');
    await shot('525-eiganjo');
    await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Lightning Bolt')`, 'the shield, then the Bolt');
    s = await t.raw(); t.noFallback(s);
    const isamaru = s.playerBattlefield.find(c => c.name === 'Isamaru, Hound of Konda');
    assert.deepEqual([Number(isamaru?.damageMarked || 0), (s.combatPreventionEffects || []).length, s.playerGraveyard.length], [1, 0, 0], 'Isamaru takes 1 and lives; the shield is used up');
    assert.ok(s.logHistory.some(l => /\[Prevention\] "Eiganjo Castle": the next 2 damage that would be dealt to "Isamaru, Hound of Konda" this turn is prevented\./.test(l)), 'the shield is logged');
    assert.ok(s.logHistory.some(l => /"Eiganjo Castle": 3 damage becomes 1 \(2 prevented\)/.test(l)), 'the prevention is logged');
    console.log("PASS 525a: Eiganjo Castle — in response to AI's Lightning Bolt the human pays {W}, is refused the Grizzly Bears and shields Isamaru, Hound of Konda; the Bolt's 3 damage becomes 1 and Isamaru lives, the shield used up.");
  }

  // 526a — Pact of the Serpent: the human, beside two Llanowar Elves and a
  // Grizzly Bears, aims it at AI (Changeling Outcast, two Grizzly Bears, Craw
  // Wurm); as it resolves the type modal lists AI's types first, the human
  // picks Bear, and the Changeling counts: AI draws 3 and loses 3 life.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Pact of the Serpent'], battlefield: ['Llanowar Elves', 'Llanowar Elves', 'Grizzly Bears'], mana: { B: 3 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Changeling Outcast', 'Grizzly Bears', 'Grizzly Bears', 'Craw Wurm'] } });
    s = await t.raw();
    const [aiHand, aiLibrary, aiLife] = [s.aiHand.length, s.aiLibrary.length, s.aiLife];
    await t.act("cast('Pact of the Serpent')");
    await t.progress(`p?.kind==='castModalChoice'`, 'the player target');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Target you/, 'every player is offered, the human first');
    await t.act('chooseModes(1)');
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(p?.kind==='chooseOne'&&/Pact of the Serpent/.test(p.source||''))return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'the creature type');
    s = await t.raw();
    assert.deepEqual([s.playerManaPool.B, s.aiHand.length - aiHand, (await t.prompt()).labels.slice(0, 2)], [0, 0, ['Bear', 'Wurm']], "{1}{B}{B} paid, nothing drawn yet, AI's types first");
    await shot('526-pact');
    await t.cdp.evaluate(`const p=window.__chuckle.do.prompt();const i=p.labels.findIndex(l=>l==='Bear');if(i<0)throw Error('no Bear: '+p.labels.slice(0,8).join('|'));window.__chuckle.do.choose(i);`);
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Pact of the Serpent')`, 'the draw and the loss');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.aiHand.length - aiHand, aiLibrary - s.aiLibrary.length, aiLife - s.aiLife, s.playerHand.length, s.playerLife],
      [3, 3, 3, 0, 40], 'AI draws 3 and loses 3 (two Bears and the Changeling); the human neither draws nor loses');
    console.log("PASS 526a: Pact of the Serpent — the human aims it at AI and picks Bear from the type modal (AI's types first); with its Changeling Outcast counting beside two Grizzly Bears, AI draws 3 and loses 3 life.");
  }

  // 527a — Angel's Grace: at 5 life, attacked in AI's turn by Craw Wurm and
  // Hill Giant, the human casts it after blocks (split second, nothing to
  // answer); the 9 combat damage leaves them at 1 and they stay in the game.
  {
    const grace = "Angel's Grace";
    await t.act('holdAi(true)');
    await t.load({ hand: [grace], battlefield: [], mana: { W: 1 }, life: 5, library: Array(8).fill('Plains') },
      { activePlayer: 'ai', priority: 'player', phase: 'declareBlockers', blocksDeclared: true, blocksDeclaredBy: { ai: true, ai2: true, ai3: true, player: true },
        ai: { ...t.base.ai, battlefield: [{ name: 'Craw Wurm', attacking: 'player', tapped: true }, { name: 'Hill Giant', attacking: 'player', tapped: true }] } });
    s = await t.raw();
    assert.deepEqual([s.playerLife, s.aiBattlefield.filter(c => c.attacking === 'player' || c.attackingPlayer === 'player').length], [5, 2], '9 power attacks the human at 5');
    await t.act(`cast(${JSON.stringify(grace)})`);
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name===${JSON.stringify(grace)}))return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, "Angel's Grace resolves");
    s = await t.raw(); t.noFallback(s);
    const record = [{ seat: 'player', source: grace }];
    assert.deepEqual([s.gameResultLocksThisTurn, s.lifeFloorsThisTurn, s.playerManaPool.W, s.playerLife], [record, record, 0, 5], 'both records for the turn, {W} paid');
    assert.ok(s.logHistory.some(l => /PLAYER can't lose the game and PLAYER's opponents can't win the game this turn \("Angel's Grace"\)/.test(l)), 'the lock is logged');
    await shot('527-grace');
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.currentPhase==='main2'||s.activePlayer!=='ai')return true;if(p)return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, 30000, 'combat completes');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerLife, !!s.seats?.player?.eliminated, s.gameOver?.over || false], [1, false, false], 'the 9 damage leaves the human at 1, still playing');
    assert.ok(s.logHistory.some(l => /Combat: \[Replacement\] "Angel's Grace": damage reduces PLAYER's life total to 1 instead of -4\./.test(l)), 'the floor is logged');
    console.log("PASS 527a: Angel's Grace — at 5 life the human casts it against AI's attacking Craw Wurm and Hill Giant; the 9 combat damage reduces them to 1, and they can't lose the game this turn.");
  }

  // 528a — Kozilek, the Great Distortion: with AI's Hill Giant (4) under its
  // Craw Wurm (6) on the stack, the human activates Kozilek. The spell picker
  // offers only the Giant (no card in hand has mana value 6); the discard
  // then offers only the Hill Giant in hand (not the Grizzly Bears or the
  // Forest). AI's Giant is countered and the Wurm resolves. With the Wurm
  // alone on the stack, the activation is refused and nothing is discarded.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Hill Giant', 'Grizzly Bears', 'Forest'], battlefield: ['Kozilek, the Great Distortion'], mana: {}, library: Array(8).fill('Plains') },
      { phase: 'main1', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: [] },
        stack: [{ card: 'Hill Giant', controller: 'ai' }, { card: 'Craw Wurm', controller: 'ai' }] });
    s = await t.raw();
    assert.deepEqual([s.stack.map(i => i.card.name), s.priorityPlayer], [['Hill Giant', 'Craw Wurm'], 'player'], "AI's Hill Giant and Craw Wurm wait on the stack");
    await t.act(`activate(${JSON.stringify('Kozilek, the Great Distortion')})`);
    await t.progress(`p?.kind==='zoneTarget'`, 'the spell picker');
    assert.deepEqual((await t.prompt()).candidates, ['Hill Giant'], 'only the spell whose mana value a card in hand matches');
    await shot('528-kozilek');
    await t.act("zoneTarget('Hill Giant')");
    await t.progress(`p?.kind==='abilityCost'`, 'the discard pick');
    assert.deepEqual((await t.prompt()).candidates, ['Hill Giant'], 'only the card of mana value 4 is offered to discard');
    await t.act("payCost('Hill Giant')");
    await t.progress(`!s.stack.length&&!p&&s.aiBattlefield.some(c=>c.name==='Craw Wurm')`, 'the counter, then the Wurm');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.aiGraveyard.map(c => c.name), s.aiBattlefield.map(c => c.name), s.playerGraveyard.map(c => c.name), s.playerHand.map(c => c.name)],
      [['Hill Giant'], ['Craw Wurm'], ['Hill Giant'], ['Grizzly Bears', 'Forest']], "AI's Giant countered, the Wurm resolved; the human's Giant discarded");
    assert.ok(s.logHistory.some(l => /"Hill Giant" is countered and leaves the stack/.test(l)), 'the counter is logged');

    await t.act('holdAi(true)');
    await t.load({ hand: ['Hill Giant', 'Grizzly Bears'], battlefield: ['Kozilek, the Great Distortion'], mana: {}, library: Array(8).fill('Plains') },
      { phase: 'main1', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: [] }, stack: [{ card: 'Craw Wurm', controller: 'ai' }] });
    await t.act(`activate(${JSON.stringify('Kozilek, the Great Distortion')})`);
    await t.sleep(400);
    s = await t.raw();
    assert.ok(!(await t.prompt()), 'no picker opens');
    assert.deepEqual([s.stack.map(i => i.card.name), s.playerHand.map(c => c.name), s.playerGraveyard.length], [['Craw Wurm'], ['Hill Giant', 'Grizzly Bears'], 0], 'refused: nothing discarded');
    assert.ok(s.logHistory.some(l => /Kozilek, the Great Distortion": no spell on the stack has the mana value of a card in your hand/.test(l)), 'the refusal says why');
    console.log("PASS 528a: Kozilek, the Great Distortion — with AI's Hill Giant and Craw Wurm on the stack, the human is offered only the Giant, discards their Hill Giant (the only mana value 4 card offered) and counters it; the Wurm resolves. Against the Wurm alone the activation is refused, nothing discarded.");
  }

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
