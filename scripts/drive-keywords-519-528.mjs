// The top-5,000 dead rows through the table (EDHREC clusters 519–528).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster519';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-519-528', fixtures: ['edhrec-fungus-519', 'edhrec-mists-520'] });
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

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
