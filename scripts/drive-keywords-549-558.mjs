// The top-5,000 dead rows through the table (EDHREC clusters 549–558).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster549';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-549-558', fixtures: ['edhrec-tasha-549', 'edhrec-partners-550', 'edhrec-mutate-551'] });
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

  // 550a — K-9, Mark I and The Tenth Doctor share the command zone: a
  // Doctor's companion beside a Time Lord Doctor (CR 702.124m). The human
  // casts each from its own command-zone control; each pays and counts its
  // own tax, and both are commanders on the battlefield.
  {
    const entries = st => [st.playerCommandZone, ...(st.playerCommandZone.additional || [])].filter(e => e.commander);
    const castCommander = async name => {
      await t.cdp.evaluate(`const z=window.__chuckle.state.playerCommandZone,e=[z,...(z.additional||[])].find(e=>e.commander?.name===${JSON.stringify(name)});const b=document.getElementById('commander-'+e.commander.instanceId);if(!b||b.disabled)throw Error('commander control unavailable: '+${JSON.stringify(name)});b.click();`);
      await t.cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)});`, 8000, `${name} on the stack`);
      await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name===${JSON.stringify(name)})`, `${name} resolves`);
    };
    await t.act('holdAi(true)');
    await t.load({ commander: 'The Tenth Doctor', background: 'K-9, Mark I', hand: [], battlefield: [], mana: { U: 2, R: 1, C: 3 }, library: Array(9).fill('Plains') }, { phase: 'main1' });
    s = await t.raw();
    assert.deepEqual(entries(s).map(e => [e.commander.name, e.inZone, e.taxCount]), [['The Tenth Doctor', true, 0], ['K-9, Mark I', true, 0]], 'both wait in the command zone');
    await castCommander('K-9, Mark I');
    await castCommander('The Tenth Doctor');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => [c.name, !!c.isCommander]).sort(), entries(s).map(e => [e.commander.name, e.inZone, e.taxCount]),
      ['W', 'U', 'B', 'R', 'G', 'C'].reduce((n, c) => n + (s.playerManaPool[c] || 0), 0)],
    [[['K-9, Mark I', true], ['The Tenth Doctor', true]], [['The Tenth Doctor', false, 1], ['K-9, Mark I', false, 1]], 0], 'both are cast, each with its own tax, and both are commanders');
    await shot('550-partners');
    console.log('PASS 550a: K-9, Mark I and The Tenth Doctor — a Doctor\'s companion beside a Time Lord Doctor — share the command zone; the human casts each from its own control, each counts its own tax, and both are commanders on the battlefield.');
  }

  // 550b — Pippin, Warden of Isengard's "Partner with Merry" trigger: the
  // human casts Pippin, aims the trigger at themself, and searches their
  // library — only Merry, Warden of Isengard may be taken — then shuffles.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Pippin, Warden of Isengard'], battlefield: [], mana: { B: 1, G: 1 }, library: ['Grizzly Bears', 'Merry, Warden of Isengard', 'Craw Wurm', 'Plains', 'Plains'] }, { phase: 'main1' });
    await t.act("cast('Pippin, Warden of Isengard')");
    await t.progress(`p?.kind==='zoneTarget'`, '550b: the target player');
    const p = await t.prompt();
    assert.deepEqual([p.card, p.candidates], ['Pippin, Warden of Isengard', ['PLAYER', 'AI', 'AI2', 'AI3']], 'any player may be its target');
    await t.act("zoneTarget('PLAYER','player')");
    await t.progress(`p?.kind==='librarySearch'||!!s.isSearchingLibrary`, '550b: the search');
    // "may": the search is offered first, and taken.
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /You may search your library\./, 'the search is a "may"');
    await t.cdp.until("const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>/^Search library$/.test(b.textContent.trim()));if(b){b.click();return true;}return false;", 5000, 'Search library');
    await t.cdp.until('return document.querySelectorAll("[data-search-card]").length>0;', 15000, 'the search cards');
    // A click on a card the search cannot take takes nothing.
    await t.cdp.evaluate(`document.querySelector('[data-search-card="Craw Wurm"]')?.click();return true;`);
    await t.cdp.evaluate(`const c=document.querySelector('[data-search-card="Merry, Warden of Isengard"]');if(!c)throw Error('Merry unavailable');c.click();`);
    await t.cdp.until("const b=[...document.querySelectorAll('button')].find(b=>/^Confirm Selection/.test(b.textContent.trim()));if(b&&!b.disabled){b.click();return true;}return false;", 5000, 'the confirm');
    await t.progress(`!s.stack.length&&!p&&!s.isSearchingLibrary&&s.playerHand.some(c=>c.name==='Merry, Warden of Isengard')`, '550b: Merry to hand');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerHand.map(c => c.name), s.playerBattlefield.map(c => c.name), s.playerLibrary.map(c => c.name).sort()],
      [['Merry, Warden of Isengard'], ['Pippin, Warden of Isengard'], ['Craw Wurm', 'Grizzly Bears', 'Plains', 'Plains']], 'Merry, and only Merry, is put into the hand');
    console.log('PASS 550b: Pippin, Warden of Isengard — the human aims its Partner with trigger at themself and searches their library: the Craw Wurm cannot be taken, Merry, Warden of Isengard goes to their hand, and the library is shuffled.');
  }

  // 550c — Price of Fame costs {2} less aimed at a legendary creature: the
  // human, with {B} and one more, casts it at AI's Isamaru, Hound of Konda
  // (CR 601.2f — the price is set once the target is) and destroys it; the
  // Craw Wurm beside it was not affordable.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Price of Fame'], battlefield: [], mana: { B: 1, C: 1 }, library: Array(9).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Craw Wurm', 'Isamaru, Hound of Konda'] } });
    await t.act("cast('Price of Fame')");
    await t.aimAt('Isamaru, Hound of Konda', 'ai');
    // Surveil 2 asks the human what to bin; whatever the prompt, the price was paid as the cast was.
    await t.progress(`(!s.stack.length&&s.playerGraveyard.some(c=>c.name==='Price of Fame'))||(!!p&&p.kind!=='targeting')`, '550c: Price of Fame resolves');
    // Surveil 2: nothing to the graveyard, and the two Plains back on top in the order offered.
    for (let i = 0; i < 4; i++) {
      const q = await t.prompt();
      if (q?.kind !== 'resolutionChoice' || q.sourceCardName !== 'Price of Fame') break;
      await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice(q.min>0?q.cards.map(c=>c.instanceId):[]);return true;`);
      await t.sleep(300);
    }
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Price of Fame')`, '550c: the surveil');
    s = await t.raw();
    t.noFallback(s);
    assert.deepEqual([s.aiGraveyard.map(c => c.name), s.aiBattlefield.map(c => c.name), ['W', 'U', 'B', 'R', 'G', 'C'].reduce((n, c) => n + (s.playerManaPool[c] || 0), 0)],
      [['Isamaru, Hound of Konda'], ['Craw Wurm'], 0], 'Isamaru is destroyed for {1}{B}');
    console.log('PASS 550c: Price of Fame — the human with {B} and one more aims it at AI\'s Isamaru, Hound of Konda, pays {1}{B} (two less for a legendary target) and destroys it; the Craw Wurm stays.');
  }

  // 550d — Heavy Fog: cast only in the declare attackers step, and only by a
  // player who has been attacked in it. AI attacks the human with a Craw
  // Wurm; in that step the human casts it, and the Wurm deals no damage.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Heavy Fog'], battlefield: [], mana: { G: 1, C: 1 }, library: Array(9).fill('Plains') },
      { phase: 'declareAttackers', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: [{ name: 'Craw Wurm', attacking: 'player' }] } });
    s = await t.raw();
    assert.deepEqual([s.currentPhase, s.aiBattlefield[0].attackingPlayer], ['declareAttackers', 'player'], 'the Wurm attacks the human');
    await t.act("cast('Heavy Fog')");
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Heavy Fog')`, '550d: Heavy Fog resolves');
    // On through combat: no blocks, and the human passes each window.
    await t.act('holdAi(false)');
    await t.cdp.until(`const s=window.__chuckle.state,d=window.__chuckle.do;if(['endCombat','main2','end','cleanup'].includes(s.currentPhase)||s.activePlayer!=='ai')return true;if(s.currentPhase==='declareBlockers'&&!s.blocksDeclaredBy?.player){d.confirmBlocks();return false;}if(s.priorityPlayer==='player'&&!d.prompt())d.pass();return false;`, 45000, '550d: past combat damage');
    s = await t.raw(); t.noFallback(s);
    assert.equal(s.playerLife, 40, 'the Wurm deals no damage');
    console.log('PASS 550d: Heavy Fog — AI attacks the human with a Craw Wurm; in the declare attackers step the human casts Heavy Fog, and the Wurm deals no damage.');
  }

  // 551a — Gemrazer cast for its mutate cost: the human chooses mutate in the
  // cast dialog, aims it at their Grizzly Bears (a +1/+1 counter on it),
  // puts it on top as it resolves, and aims its "Whenever this creature
  // mutates" trigger at AI's Glorious Anthem. One creature: Gemrazer, 5/5 with
  // the Bears' counter, reach and trample, two cards in it.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Gemrazer'], battlefield: [{ name: 'Grizzly Bears', counters: { '+1/+1': 1 } }, 'Forest', 'Forest', 'Forest'], library: Array(9).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Glorious Anthem'] } });
    s = await t.raw();
    const bearsId = s.playerBattlefield.find(c => c.name === 'Grizzly Bears').instanceId;
    await t.act("cast('Gemrazer')");
    await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>b.textContent.trim().startsWith('Mutate'));`, 10000, '551a: the mutate choice');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Cast it normally for .*,\s*or mutate it for/, 'the dialog offers both costs');
    await t.cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith('Mutate')).click();`);
    await t.progress(`p?.kind==='castCost'&&p.mode==='mutate'`, '551a: the mutate target');
    assert.equal(await t.cdp.evaluate(`return !!document.getElementById('cost-pick-'+${JSON.stringify(bearsId)});`), true, 'the Bears is offered');
    await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(bearsId)}).click();`);
    await t.cdp.evaluate(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled)b.click();`);
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='mutateOrder'`, '551a: on top or underneath');
    s = await t.raw();
    assert.deepEqual(s.pendingResolutionChoice.labels, ['Put it on top', 'Put it underneath'], 'the order is asked');
    assert.ok(s.logHistory.some(l => /PLAYER casts "Gemrazer" onto the Stack \[Mutate\]/.test(l)), 'cast for its mutate cost');
    await t.act('resolutionChoice(0)');
    await t.aimAt('Glorious Anthem', 'ai');
    await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Glorious Anthem')`, '551a: the mutate trigger');
    s = await t.raw(); t.noFallback(s);
    const merged = s.playerBattlefield.find(c => c.instanceId === bearsId);
    assert.deepEqual([merged.name, merged.mergedCards.map(c => c.name), merged.counters['+1/+1'], merged.mutateCount, s.playerBattlefield.filter(c => !/Forest/.test(c.name)).length],
      ['Gemrazer', ['Gemrazer', 'Grizzly Bears'], 1, 1, 1], 'one creature: Gemrazer on top of the Bears, the counter kept');
    assert.equal(await t.cdp.evaluate(`return document.querySelector('[data-merged]')?.dataset.merged;`), '2', 'its tile counts the two cards');
    assert.match(await t.cdp.evaluate(`return document.querySelector('[data-merged]')?.title;`), /Mutated once: "Gemrazer" on top of "Grizzly Bears"/, 'hover names the card under it');
    await shot('551-mutate');
    console.log("PASS 551a: Gemrazer — the human casts it for its mutate cost from the cast dialog, aims it at their Grizzly Bears, puts it on top as it resolves and aims its mutate trigger at AI's Glorious Anthem, which is destroyed; one creature, Gemrazer with the Bears' +1/+1 counter, its tile counting two cards.");
  }

  // 551b — the human's commander, Snapdax, Apex of the Hunt, cast from the
  // command zone for its mutate cost: the same dialog from the command-zone
  // control, its creature picked, the order asked. It goes under the human's
  // Craw Wurm, which keeps its 6/4 and gains double strike, and is a commander;
  // the mutate trigger deals 4 damage to AI's Serra Angel and the human gains 4.
  {
    await t.act('holdAi(true)');
    await t.load({ commander: 'Snapdax, Apex of the Hunt', hand: [], battlefield: ['Craw Wurm', 'Plains', 'Plains', 'Swamp', 'Swamp', 'Swamp'], library: Array(9).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Serra Angel'] } });
    s = await t.raw();
    const wurmId = s.playerBattlefield.find(c => c.name === 'Craw Wurm').instanceId, snapdaxId = s.playerCommandZone.commander.instanceId;
    await t.cdp.evaluate(`const b=document.getElementById('commander-'+${JSON.stringify(snapdaxId)});if(!b||b.disabled)throw Error('commander control unavailable');b.click();`);
    await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>b.textContent.trim().startsWith('Mutate'));`, 10000, '551b: the mutate choice');
    await t.cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith('Mutate')).click();`);
    await t.progress(`p?.kind==='castCost'&&p.mode==='mutate'`, '551b: the mutate target');
    await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(wurmId)}).click();`);
    await t.cdp.evaluate(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled)b.click();`);
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='mutateOrder'`, '551b: on top or underneath');
    await t.act('resolutionChoice(1)');
    await t.aimAt('Serra Angel', 'ai');
    await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Serra Angel')`, '551b: the mutate trigger');
    s = await t.raw(); t.noFallback(s);
    const merged = s.playerBattlefield.find(c => c.instanceId === wurmId);
    assert.deepEqual([merged.name, merged.mergedCards.map(c => c.name), !!merged.isCommander, s.playerCommandZone.inZone, s.playerCommandZone.taxCount, s.playerLife],
      ['Craw Wurm', ['Craw Wurm', 'Snapdax, Apex of the Hunt'], true, false, 1, 44], 'Snapdax under the Wurm: a commander, its tax counted; 4 life gained');
    assert.ok((merged.keywords || []).some(k => /double strike/i.test(k)), 'the Wurm has double strike');
    console.log("PASS 551b: Snapdax, Apex of the Hunt — the human's commander, cast from the command zone for its mutate cost and put under their Craw Wurm, which stays a 6/4 with double strike and is now a commander (tax 1); its trigger deals 4 damage to AI's Serra Angel and the human gains 4 life.");
  }

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
