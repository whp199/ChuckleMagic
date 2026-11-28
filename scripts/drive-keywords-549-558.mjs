// The top-5,000 dead rows through the table (EDHREC clusters 549–558).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster549';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-549-558', fixtures: ['edhrec-tasha-549'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 549a — Tasha, Unholy Archmage as the human's commander: cast from the
  // command zone for {2}{U}{B}, she ticks up to 5 with her +1, and the
  // trigger it creates outlives the turn. On AI's turn its Grizzly Bears
  // attacks the human: a -1/-1 counter goes on it. The trigger is still there
  // through AI's turn and ends as the human's next turn begins.
  {
    const pickAbility = async (name, pattern, label) => {
      await t.cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
      await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return !!window.__chuckle.state.stack.length||p?.kind==='zoneTarget'||p?.kind==='choosePlayer';const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>${pattern}.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, label);
    };
    await t.act('holdAi(true)');
    await t.load({ commander: 'Tasha, Unholy Archmage', hand: [], battlefield: [], mana: { U: 1, B: 1, C: 2 }, library: Array(12).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'] }, ai2: { ...t.base.ai2, battlefield: ['Craw Wurm'] }, ai3: { ...t.base.ai3, battlefield: ['Craw Wurm'] } });
    s = await t.raw();
    assert.deepEqual([s.playerCommandZone?.commander?.name, s.playerCommandZone?.inZone], ['Tasha, Unholy Archmage', true], 'Tasha waits in the command zone');
    await t.act("castCommander('Tasha, Unholy Archmage')");
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Tasha, Unholy Archmage')`, '549a: Tasha resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => [c.name, c.counters?.loyalty, !!c.isCommander]), s.playerCommandZone.inZone], [[['Tasha, Unholy Archmage', 4, true]], false], 'Tasha is on the battlefield with four loyalty');
    await pickAbility('Tasha, Unholy Archmage', '/Until your next turn/i', '549a: the +1');
    await t.progress(`!s.stack.length&&!p&&(s.emblems||[]).some(e=>e.controller==='player'&&e.until==='player')`, '549a: the trigger until the next turn');
    s = await t.raw(); t.noFallback(s);
    const tasha = s.playerBattlefield.find(c => c.name === 'Tasha, Unholy Archmage');
    assert.deepEqual([tasha.counters.loyalty, s.emblems.map(e => [e.name, e.text, e.guard?.cardId === tasha.instanceId])],
      [5, [['Tasha, Unholy Archmage (until your next turn)', 'Whenever a creature attacks you or a planeswalker you control, put a -1/-1 counter on that creature.', true]]], 'Tasha goes to 5; the trigger names her');
    await shot('549-tasha');
    // The human's turn ends; on AI's turn the engine seats play on their own.
    // AI2 and AI3 hold untapped Craw Wurms and the human has no creature, so
    // AI's Bears attacks the human (or Tasha) — either way it is watched.
    const bearsId = s.aiBattlefield.find(c => c.name === 'Grizzly Bears').instanceId;
    let released = false;
    for (let i = 0; i < 600; i += 1) {
      s = await t.raw();
      if (s.aiBattlefield.find(c => c.instanceId === bearsId)?.counters?.['-1/-1'] > 0 && !s.stack.length) break;
      if (s.activePlayer === 'ai' && !released) { released = true; await t.act('holdAi(false)'); }
      if (s.activePlayer === 'ai2') break;
      if (await t.cdp.evaluate(`return document.querySelector('[data-cm-combat-bar]')?.dataset.cmCombatPrimary==='confirmBlocks';`)) { await t.act('confirmBlocks()'); await t.sleep(60); continue; }
      if (s.pendingResolutionChoice?.resumeKey === 'triggerOrder') { await t.cdp.evaluate("document.getElementById('btn-cost-confirm')?.click();"); await t.sleep(60); continue; }
      if (s.priorityPlayer === 'player' && !(await t.prompt())) { if (s.stack.length) await t.act('pass()'); else await t.act('nextStep()'); }
      await t.sleep(60);
    }
    await t.act('holdAi(true)');
    s = await t.raw(); t.noFallback(s);
    const bears = s.aiBattlefield.find(c => c.instanceId === bearsId);
    assert.deepEqual([s.activePlayer, bears.counters['-1/-1'], s.emblems.length], ['ai', 1, 1], "on AI's turn its attacking Bears gets a -1/-1 counter; the trigger is still there");
    assert.ok(bears.attacking && bears.attackingPlayer === 'player', 'the Bears attacked the human or Tasha');
    assert.ok(s.logHistory.some(l => /\[Trigger\] "Tasha, Unholy Archmage \(until your next turn\)": put a -1\/-1 counter on that creature\./.test(l)), 'the trigger resolved by itself');
    console.log("PASS 549a: Tasha, Unholy Archmage — cast as the human's commander from the command zone, her +1 takes her to 5 and leaves a trigger that names her; on AI's turn its Grizzly Bears attacks and gets a -1/-1 counter, the trigger still standing on another player's turn.");
  }

  // 549b — Tasha's −2 at AI: the opponent chooses (an engine seat gives its
  // least creature card: the Grizzly Bears, not the Craw Wurm); the Bears
  // enter under the human's control, still AI's card, with ward {2}.
  {
    const pickAbility = async (name, pattern, label) => {
      await t.cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
      await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return !!window.__chuckle.state.stack.length||p?.kind==='zoneTarget'||p?.kind==='choosePlayer';const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>${pattern}.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, label);
    };
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [{ name: 'Tasha, Unholy Archmage', counters: { loyalty: 4 } }], library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, graveyard: ['Craw Wurm', 'Grizzly Bears', 'Sol Ring'] } });
    await pickAbility('Tasha, Unholy Archmage', '/Target opponent puts a creature card/i', '549b: the −2 target');
    const aim = await t.prompt();
    if (aim?.kind === 'zoneTarget') { assert.deepEqual(aim.candidates, ['AI', 'AI2', 'AI3'], 'only an opponent may be named'); await t.act("zoneTarget('AI','ai')"); }
    else await t.cdp.evaluate("window.__chuckle.do.choosePlayer('ai');");
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')`, '549b: the gift');
    s = await t.raw(); t.noFallback(s);
    const bears = s.playerBattlefield.find(c => c.name === 'Grizzly Bears');
    assert.deepEqual([bears.owner, bears.gainedWard, s.aiGraveyard.map(c => c.name), s.playerBattlefield.find(c => c.name === 'Tasha, Unholy Archmage').counters.loyalty],
      ['ai', 2, ['Craw Wurm', 'Sol Ring'], 2], "AI gives its Bears; they are the human's to control, AI's to own, with ward {2}");
    assert.ok(s.logHistory.some(l => /AI chooses "Grizzly Bears" from their graveyard; it enters under PLAYER's control/.test(l)), 'the choice is logged');
    console.log("PASS 549b: Tasha, Unholy Archmage — the human's −2 names AI, which gives the least of its creature cards (Grizzly Bears, not Craw Wurm); the Bears enter under the human's control, still AI's card, with ward {2}.");
  }

  // 549c — Open the Way with X = 2: the human pays X, reveals until two land
  // cards, and both enter tapped; the rest go to the bottom.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Open the Way'], battlefield: [], mana: { G: 2, C: 2 }, library: ['Opt', 'Forest', 'Grizzly Bears', 'Swamp', 'Island', 'Hill Giant'] }, { phase: 'main1' });
    await t.act("cast('Open the Way')");
    await t.progress(`p?.kind==='manaPayment'`, '549c: the payment');
    await t.act('payX(2)');
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Open the Way')`, '549c: Open the Way resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => [c.name, c.tapped]), s.playerLibrary.length, s.playerLibrary[0].name],
      [[['Forest', true], ['Swamp', true]], 4, 'Island'], 'two lands enter tapped; the two others go to the bottom');
    console.log('PASS 549c: Open the Way — the human casts it with X = 2, reveals Opt, Forest, Grizzly Bears and Swamp, and puts Forest and Swamp onto the battlefield tapped; the other two go to the bottom.');
  }

  // 549d — Tasha's −6 at AI: AI reveals from the top of its library until
  // three creature cards; they enter under the human's control, still AI's
  // cards, and every other revealed card goes to AI's graveyard.
  {
    const pickAbility = async (name, pattern, label) => {
      await t.cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
      await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return !!window.__chuckle.state.stack.length||p?.kind==='zoneTarget'||p?.kind==='choosePlayer';const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>${pattern}.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, label);
    };
    const library = ['Island', 'Grizzly Bears', 'Sol Ring', 'Craw Wurm', 'Opt', 'Hill Giant', 'Forest', 'Plains'];
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [{ name: 'Tasha, Unholy Archmage', counters: { loyalty: 7 } }], library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, library, graveyard: [] } });
    s = await t.raw();
    assert.deepEqual(s.aiLibrary.map(c => c.name), library, "AI's library is stacked");
    await pickAbility('Tasha, Unholy Archmage', '/reveals cards from the top of their library until they reveal three creature cards/i', '549d: the −6 target');
    const aim = await t.prompt();
    if (aim?.kind === 'zoneTarget') { assert.deepEqual(aim.candidates, ['AI', 'AI2', 'AI3'], 'only an opponent may be named'); await t.act("zoneTarget('AI','ai')"); }
    else await t.cdp.evaluate("window.__chuckle.do.choosePlayer('ai');");
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant')`, '549d: the reveal');
    s = await t.raw(); t.noFallback(s);
    const taken = s.playerBattlefield.filter(c => c.name !== 'Tasha, Unholy Archmage');
    assert.deepEqual([taken.map(c => [c.name, c.owner]), s.aiGraveyard.map(c => c.name).sort(), s.aiLibrary.map(c => c.name), s.playerBattlefield.find(c => c.name === 'Tasha, Unholy Archmage').counters.loyalty],
      [[['Grizzly Bears', 'ai'], ['Craw Wurm', 'ai'], ['Hill Giant', 'ai']], ['Island', 'Opt', 'Sol Ring'], ['Forest', 'Plains'], 1],
      "the three creature cards are the human's to control, AI's to own; the other three revealed go to AI's graveyard; Tasha goes from 7 to 1");
    console.log("PASS 549d: Tasha, Unholy Archmage — the human's −6 names AI, which reveals Island, Grizzly Bears, Sol Ring, Craw Wurm, Opt and Hill Giant; the three creatures enter under the human's control, still AI's cards, the other three go to AI's graveyard, AI's library is six shorter and Tasha goes from 7 to 1.");
  }

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
