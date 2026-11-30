// The top-5,000 dead rows through the table (EDHREC clusters 549–558).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster549';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-549-558', fixtures: ['edhrec-tasha-549', 'edhrec-partners-550', 'edhrec-mutate-551', 'edhrec-sneak-552', 'edhrec-increment-553', 'edhrec-jumpstart-554', 'edhrec-dungeons-555', 'edhrec-energy-556', 'edhrec-bending-557', 'edhrec-poison-558'] });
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

  // 552a — Spider-Sense for its web-slinging cost: AI casts Divination; with
  // only {U} the human is offered web-slinging beside the printed cost, takes
  // it, aims it at Divination and returns their tapped Grizzly Bears to hand
  // in the cost picker (the untapped Craw Wurm is not offered). Divination is
  // countered.
  {
    const answer = async (label, done) => {
      for (let i = 0; i < 40; i += 1) {
        s = await t.raw();
        if (await t.cdp.evaluate(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();return !!(${done});`)) return;
        const p = await t.prompt();
        if (p?.kind === 'evokeChoice') await t.act('chooseModes(0)');
        else if (p?.kind === 'zoneTarget') await t.act(`zoneTarget(${JSON.stringify(p.candidates.includes('Divination') ? 'Divination' : p.candidates[0])})`);
        else if (p?.kind === 'castCost') { assert.deepEqual(p.candidates, ['Grizzly Bears'], 'only the tapped creature may return'); await t.act("payCost('Grizzly Bears')"); }
        else if (p?.kind === 'manaPayment') await t.act('payX(0)');
        else if (s.priorityPlayer === 'player' && s.stack.length) await t.act('pass()');
        await t.sleep(120);
      }
      throw new Error(`${label}: did not finish`);
    };
    await t.act('holdAi(true)');
    await t.load({ hand: ['Spider-Sense'], battlefield: [{ name: 'Grizzly Bears', tapped: true }, 'Craw Wurm'], mana: { U: 1 }, library: Array(9).fill('Plains') },
      { phase: 'main1', activePlayer: 'ai', priority: 'player', stack: [{ card: 'Divination', controller: 'ai' }] });
    s = await t.raw();
    assert.deepEqual([s.stack.map(i => i.card.name), s.priorityPlayer], [['Divination'], 'player'], "AI's Divination waits on the stack");
    await t.act("cast('Spider-Sense')");
    await t.progress(`p?.kind==='evokeChoice'`, '552a: web-slinging is offered');
    const offer = await t.prompt();
    assert.equal(offer.keyword, 'webSlinging', 'the offer is web-slinging');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /web-sling[\s\S]*Also return a tapped creature you control/i, 'the offer says what it costs');
    await shot('552-sneak');
    await answer('552a', `s.aiGraveyard.some(c=>c.name==='Divination')&&!s.stack.length`);
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerHand.map(c => c.name), s.playerBattlefield.map(c => c.name), s.playerGraveyard.map(c => c.name), s.aiHand.length, s.playerManaPool.U],
      [['Grizzly Bears'], ['Craw Wurm'], ['Spider-Sense'], 0, 0], 'Divination is countered; the Bears are back in hand; {U} paid');
    assert.ok(s.logHistory.some(l => /PLAYER casts "Spider-Sense" onto the Stack \[Web-slinging\]/.test(l)), 'the cast is logged as web-slinging');
    console.log("PASS 552a: Spider-Sense — with only {U} open the human takes its web-slinging cost, aims it at AI's Divination and returns their tapped Grizzly Bears to hand (the untapped Craw Wurm is not offered); Divination is countered.");
  }

  // 552b — sneak in the human's declare blockers step: their Grizzly Bears
  // and Craw Wurm attack AI, which blocks the Wurm with its Hill Giant. The
  // human casts the sorcery Splinter's Technique for {1}{B} — the step allows
  // it only by sneak — returns the unblocked Bears (the blocked Wurm is not
  // offered) and tutors a card.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ["Splinter's Technique"], battlefield: [{ name: 'Grizzly Bears', attacking: 'ai' }, { name: 'Craw Wurm', attacking: 'ai', blockedBy: ['Hill Giant'] }], mana: { B: 1, C: 1 }, library: ['Plains', 'Lightning Bolt', 'Plains'] },
      { phase: 'declareBlockers', activePlayer: 'player', priority: 'player', blocksDeclared: true, blockTriggersFired: true,
        blocksDeclaredBy: { player: true, ai: true, ai2: true, ai3: true }, ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
    s = await t.raw();
    assert.deepEqual(s.playerBattlefield.map(c => [c.name, (c.blockedBy || []).length > 0]), [['Grizzly Bears', false], ['Craw Wurm', true]], 'the Wurm is blocked, the Bears are not');
    await t.act("cast(\"Splinter's Technique\")");
    await t.progress(`p?.kind==='castCost'`, '552b: the sneak return');
    const pick = await t.prompt();
    assert.deepEqual(pick.candidates, ['Grizzly Bears'], 'only the unblocked attacker may return');
    await t.act("payCost('Grizzly Bears')");
    await t.progress(`p?.kind==='librarySearch'||!!s.isSearchingLibrary||(!s.stack.length&&s.playerGraveyard.some(c=>c.name==="Splinter's Technique"))`, '552b: the search');
    s = await t.raw();
    if (s.isSearchingLibrary) {
      await t.cdp.until('return document.querySelectorAll("[data-search-card]").length>0;', 15000, 'the search cards');
      await t.cdp.evaluate(`const c=document.querySelector('[data-search-card="Lightning Bolt"]');if(!c)throw Error('Bolt unavailable');c.click();`);
      await t.cdp.until("const b=[...document.querySelectorAll('button')].find(b=>/^Confirm Selection/.test(b.textContent.trim()));if(b&&!b.disabled){b.click();return true;}return false;", 5000, 'the confirm');
    }
    await t.progress(`!s.stack.length&&!p&&!s.isSearchingLibrary&&s.playerGraveyard.some(c=>c.name==="Splinter's Technique")`, "552b: Splinter's Technique resolves");
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerHand.map(c => c.name).sort(), s.playerBattlefield.map(c => c.name), s.currentPhase, ['W', 'U', 'B', 'R', 'G', 'C'].reduce((n, c) => n + (s.playerManaPool[c] || 0), 0)],
      [['Grizzly Bears', 'Lightning Bolt'], ['Craw Wurm'], 'declareBlockers', 0], 'the Bears return, the Bolt is found, still in the declare blockers step');
    assert.ok(s.logHistory.some(l => /PLAYER casts "Splinter's Technique" onto the Stack \[Sneak\]/.test(l)), 'the cast is logged as sneak');
    console.log("PASS 552b: Splinter's Technique — in the human's declare blockers step, AI's Hill Giant blocking their Craw Wurm, the human casts the sorcery for its sneak cost {1}{B}, returns the unblocked Grizzly Bears (the blocked Wurm is not offered) and tutors Lightning Bolt.");
  }

  // 552c — teamwork: Go Nuts! for {G}, the human is asked whether to use
  // teamwork 3, taps their Grizzly Bears and Hill Giant (total power 5; the
  // Bears alone are refused) and chooses both modes: a +1/+1 counter on the
  // Craw Wurm, which then fights AI's Hill Giant.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Go Nuts!'], battlefield: ['Grizzly Bears', 'Hill Giant', 'Craw Wurm'], mana: { G: 1 }, library: Array(9).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
    await t.act("cast('Go Nuts!')");
    await t.progress(`p?.kind==='evokeChoice'`, '552c: teamwork is asked');
    assert.equal((await t.prompt()).keyword, 'teamwork', 'the question is teamwork');
    await t.cdp.evaluate("document.getElementById('btn-teamwork-pay').click();");
    await t.progress(`p?.kind==='castModalChoice'`, '552c: the modes');
    await t.act('chooseModes(0,1)');
    // The counter's target, then the fight's two: the Craw Wurm twice, then AI's Hill Giant.
    for (let i = 0, aimed = 0; i < 12 && aimed < 3; i += 1) {
      const p = await t.prompt();
      if (p?.kind === 'castCost') break;
      if (p?.kind === 'targeting' || p?.kind === 'zoneTarget') {
        const [name, side] = aimed < 2 ? ['Craw Wurm', 'player'] : ['Hill Giant', 'ai'];
        if (p.kind === 'targeting') await t.act(`target(${JSON.stringify(name)},${JSON.stringify(side)})`); else await t.act(`zoneTarget(${JSON.stringify(name)},${JSON.stringify(side)})`);
        aimed += 1;
      }
      await t.sleep(250);
    }
    await t.progress(`p?.kind==='castCost'`, '552c: the creatures to tap');
    const taps = await t.prompt();
    assert.deepEqual(taps.candidates.sort(), ['Craw Wurm', 'Grizzly Bears', 'Hill Giant'], 'every untapped creature may be tapped');
    await t.cdp.evaluate(`const b=document.getElementById('btn-cost-confirm');const pick=n=>[...document.querySelectorAll('[id^="cost-pick-"]')].find(e=>e.textContent.includes(n));pick('Grizzly Bears').click();return true;`);
    await t.sleep(150);
    assert.equal(await t.cdp.evaluate("return document.getElementById('btn-cost-confirm')?.disabled;"), true, 'the Bears alone (power 2) do not reach 3');
    await t.cdp.evaluate(`const pick=n=>[...document.querySelectorAll('[id^="cost-pick-"]')].find(e=>e.textContent.includes(n));pick('Hill Giant').click();return true;`);
    await t.sleep(150);
    await t.cdp.evaluate("const b=document.getElementById('btn-cost-confirm');if(!b||b.disabled)throw Error('confirm unavailable');b.click();");
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Go Nuts!')`, '552c: Go Nuts! resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => [c.name, !!c.tapped, c.counters?.['+1/+1'] || 0]), s.aiBattlefield.map(c => c.name), s.aiGraveyard.map(c => c.name)],
      [[['Grizzly Bears', true, 0], ['Hill Giant', true, 0], ['Craw Wurm', false, 1]], [], ['Hill Giant']], "the Bears and Giant are tapped; the Wurm gets the counter and fights AI's Giant");
    console.log("PASS 552c: Go Nuts! — the human casts it using teamwork 3: the Grizzly Bears alone are refused, the Bears and their Hill Giant (power 5) are tapped, both modes are chosen, and the Craw Wurm gets a +1/+1 counter and fights AI's Hill Giant.");
  }

  // 552d — beam me up: Open Communications in the human's graveyard is cast
  // for {2}{U}, returning the Craw Wurm they pick to hand; they draw a card
  // and the spell is exiled, not put back into the graveyard.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Grizzly Bears', 'Craw Wurm'], graveyard: ['Open Communications'], mana: { U: 1, C: 2 }, library: ['Island', 'Plains', 'Plains'] }, { phase: 'main1' });
    await t.act("cast('Open Communications')");
    await t.progress(`p?.kind==='castCost'`, '552d: the creature to return');
    const pick = await t.prompt();
    assert.deepEqual(pick.candidates.sort(), ['Craw Wurm', 'Grizzly Bears'], 'any creature the human controls may return');
    await t.act("payCost('Craw Wurm')");
    await t.progress(`!s.stack.length&&!p&&s.playerExile.some(c=>c.name==='Open Communications')`, '552d: Open Communications resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerHand.map(c => c.name).sort(), s.playerBattlefield.map(c => c.name), s.playerGraveyard.length, s.playerExile.map(c => c.name)],
      [['Craw Wurm', 'Island'], ['Grizzly Bears'], 0, ['Open Communications']], 'the Wurm returns, a card is drawn, the spell is exiled');
    console.log('PASS 552d: Open Communications — cast from the human\'s graveyard for its beam me up cost {2}{U}, the Craw Wurm they pick returns to hand, they draw a card, and the spell is exiled rather than returned to the graveyard.');
  }

  // 553a — Germination Practicum, a Lesson with paradigm: the human casts it
  // for {3}{G}{G}, its Grizzly Bears get two +1/+1 counters and the card is
  // exiled, not put into the graveyard. The table goes round; as the human's
  // next precombat main phase begins, the paradigm trigger offers a copy of
  // it without paying its mana cost. The human casts the copy: the Bears get
  // two more, and the card is still in exile for the turn after.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Germination Practicum'], battlefield: ['Grizzly Bears'], mana: { G: 2, C: 3 }, library: Array(12).fill('Plains') }, { phase: 'main1' });
    await t.act("cast('Germination Practicum')");
    await t.progress(`!s.stack.length&&!p&&s.playerExile.some(c=>c.name==='Germination Practicum')`, '553a: Germination Practicum resolves');
    s = await t.raw(); t.noFallback(s);
    const bearsId = s.playerBattlefield.find(c => c.name === 'Grizzly Bears').instanceId;
    const grown = st => st.playerBattlefield.find(c => c.instanceId === bearsId)?.counters?.['+1/+1'] || 0;
    assert.deepEqual([grown(s), s.playerGraveyard.map(c => c.name), s.playerExile.map(c => c.name), (s.paradigms || []).map(r => [r.controller, r.name])],
      [2, [], ['Germination Practicum'], [['player', 'Germination Practicum']]], 'two counters; the card is exiled and its paradigm set up');
    const turn = s.turnNumber;
    // Round the table: the engine seats play their turns; the human passes.
    await t.act('holdAi(false)');
    for (let i = 0; i < 1500; i += 1) {
      s = await t.raw();
      if (s.activePlayer === 'player' && s.turnNumber > turn && s.pendingResolutionCast) break;
      if (await t.cdp.evaluate(`return document.querySelector('[data-cm-combat-bar]')?.dataset.cmCombatPrimary==='confirmBlocks';`)) { await t.act('confirmBlocks()'); await t.sleep(60); continue; }
      if (s.pendingResolutionChoice?.resumeKey === 'triggerOrder') { await t.cdp.evaluate("document.getElementById('btn-cost-confirm')?.click();"); await t.sleep(60); continue; }
      if (s.priorityPlayer === 'player' && !(await t.prompt())) { if (s.stack.length) await t.act('pass()'); else await t.act('nextStep()'); }
      await t.sleep(60);
    }
    await t.act('holdAi(true)');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.activePlayer, s.currentPhase, s.pendingResolutionCast?.sourceCardName, (await t.prompt())?.kind], ['player', 'main1', 'Germination Practicum Paradigm', 'resolutionCast'],
      "at the human's next precombat main phase the paradigm trigger offers the copy");
    const copy = s.playerExile.find(c => c.instanceId === s.pendingResolutionCast.cardIds[0]);
    assert.deepEqual([copy.name, !!copy.isCopy, !!copy.castPermission?.free], ['Germination Practicum', true, true], 'a free copy of the exiled card');
    await shot('553-increment');
    await t.act('chooseModes(0)');
    await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionCast&&(s.playerBattlefield.find(c=>c.instanceId===${JSON.stringify(bearsId)})?.counters?.['+1/+1']||0)>=4`, '553a: the copy resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([grown(s), s.playerExile.map(c => c.name), s.playerGraveyard.map(c => c.name)], [4, ['Germination Practicum'], []], 'two more counters; the card stays in exile and the copy is gone');
    assert.ok(s.logHistory.some(l => /The copy of "Germination Practicum" resolves and ceases to exist\./.test(l)), 'the copy ceased to exist');
    console.log("PASS 553a: Germination Practicum — the human casts it, its Grizzly Bears get two +1/+1 counters and the card is exiled by paradigm; after the table goes round, the paradigm trigger offers a free copy as the human's precombat main phase begins, the human casts it and the Bears get two more, the card still in exile.");
  }

  // 553b — Fatehold Charm's first mode under a Doubling Season: the human
  // draws a card and empowers Jace 2. With no Jace token, one is created —
  // two, doubled — so the human chooses which takes the loyalty (four, also
  // doubled); the other has none and is put into the graveyard. Then the
  // human activates the token's −1: Surveil 1, and bins the top card.
  {
    const pickAbility = async (name, pattern, label) => {
      await t.cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
      await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return !!window.__chuckle.state.stack.length||!!window.__chuckle.state.pendingResolutionChoice;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>${pattern}.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, label);
    };
    await t.act('holdAi(true)');
    await t.load({ hand: ['Fatehold Charm'], battlefield: ['Doubling Season'], mana: { W: 1, U: 1 }, library: ['Opt', 'Island', ...Array(8).fill('Plains')] }, { phase: 'main1' });
    await t.act("cast('Fatehold Charm')");
    await t.progress(`p?.kind==='castModalChoice'`, '553b: the mode choice');
    await t.act('chooseModes(0)');
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='empower'`, '553b: which Jace token');
    s = await t.raw();
    const asked = s.pendingResolutionChoice;
    assert.deepEqual([asked.who, asked.prompt, asked.cards.map(c => c.name)], ['player', 'Empower Jace 2: choose the Jace token to put 2 loyalty counters on.', ['Jace Token', 'Jace Token']], 'two Jace tokens: the human chooses');
    const chosen = asked.cards[1].instanceId;
    await t.cdp.evaluate(`window.__chuckle.do.resolutionChoice([${JSON.stringify(chosen)}]);return true;`);
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Fatehold Charm')&&s.playerBattlefield.filter(c=>c.isToken).length===1`, '553b: the empower');
    s = await t.raw(); t.noFallback(s);
    const jace = s.playerBattlefield.find(c => c.isToken);
    assert.deepEqual([jace.instanceId, jace.name, jace.typeLine, jace.counters.loyalty, s.playerHand.map(c => c.name)], [chosen, 'Jace Token', 'Token Planeswalker — Jace', 4, ['Opt']],
      'the chosen token has four loyalty; the other is gone; Opt was drawn');
    await pickAbility('Jace Token', '/Surveil 1/i', '553b: the −1');
    for (let i = 0; i < 6; i += 1) {
      await t.progress(`(!s.stack.length&&!p)||s.pendingResolutionChoice?.sourceCardName==='Jace Token'||!!p`, '553b: the surveil');
      const q = await t.prompt();
      if (!q) break;
      if (q.kind === 'resolutionChoice') { await t.cdp.evaluate("const q=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice(q.cards.slice(0,Math.max(1,q.min||0)).map(c=>c.instanceId));return true;"); await t.sleep(300); continue; }
      break;
    }
    await t.progress(`!s.stack.length&&!p`, '553b: the −1 resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.find(c => c.isToken)?.counters?.loyalty, s.playerGraveyard.map(c => c.name).sort()], [3, ['Fatehold Charm', 'Island']], 'the −1 leaves three; Surveil 1 bins the Island');
    console.log("PASS 553b: Fatehold Charm — under a Doubling Season the human draws Opt and empowers Jace 2: two Jace tokens are created, the human chooses one, it gets four loyalty and the other is put into the graveyard; the token's −1 surveils 1 and the Island goes to the graveyard.");
  }

  // 554a — Quasiduplicate's jump-start: the human casts it from their
  // graveyard for its mana cost, discards Hill Giant as the extra cost, aims
  // it at their Craw Wurm, and the copy enters; Quasiduplicate is exiled.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Hill Giant'], graveyard: ['Quasiduplicate'], battlefield: ['Craw Wurm', 'Island', 'Island', 'Island'], library: Array(9).fill('Plains') }, { phase: 'main1' });
    await t.act("cast('Quasiduplicate')");
    for (let i = 0; i < 4; i += 1) {
      await t.progress(`p?.kind==='castCost'||p?.kind==='zoneTarget'||p?.kind==='targeting'||!!window.__chuckleFlags?.targeting||s.stack.some(i=>i.card.name==='Quasiduplicate')`, '554a: the cost or the target');
      const p = await t.prompt();
      if (p?.kind === 'castCost') await t.act("payCost('Hill Giant')");
      else if (p?.kind === 'zoneTarget') await t.act("zoneTarget('Craw Wurm')");
      else if (p?.kind === 'targeting' || await t.cdp.evaluate('return !!window.__chuckleFlags?.targeting;')) await t.act("target('Craw Wurm','player')");
      else break;
      await t.sleep(150);
    }
    s = await t.raw();
    assert.deepEqual([s.stack.map(i => [i.card.name, i.graveyardMode]), s.playerGraveyard.map(c => c.name), s.playerHand], [[['Quasiduplicate', 'printed-jumpstart']], ['Hill Giant'], []], 'cast from the graveyard, Hill Giant discarded');
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.name==='Craw Wurm').length===2`, '554a: the copy');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.filter(c => c.name === 'Craw Wurm').map(c => !!c.isToken), s.playerExile.map(c => c.name), s.playerGraveyard.map(c => c.name),
      s.playerBattlefield.filter(c => c.tapped).length], [[false, true], ['Quasiduplicate'], ['Hill Giant'], 3], 'a token copy of the Wurm; Quasiduplicate is exiled, not back in the graveyard');
    await shot('554-jumpstart');
    console.log('PASS 554a: Quasiduplicate — the human jump-starts it from their graveyard for {1}{U}{U}, discards Hill Giant as the extra cost, aims it at their Craw Wurm and gets a token copy; Quasiduplicate is exiled as it resolves.');
  }

  // 554b — Wall of Shards' cumulative upkeep: its second age counter, and
  // "An opponent gains 1 life" twice. The human names AI2, then AI3; the Wall
  // stays.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [{ name: 'Wall of Shards', counters: { age: 1 } }], library: Array(9).fill('Plains') }, { phase: 'untap' });
    await t.cdp.evaluate('window.__chuckle.do.nextStep();');
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='cumulativeUpkeepPick'`, '554b: the first payment');
    s = await t.raw();
    assert.deepEqual(s.pendingResolutionChoice.labels, ['AI gains 1 life', 'AI2 gains 1 life', 'AI3 gains 1 life', 'Do not pay — sacrifice it'], 'each opponent, or let the Wall go');
    await t.act('resolutionChoice(1)');
    await t.cdp.until(`const r=window.__chuckle.state.pendingResolutionChoice;return r?.resumeKey==='cumulativeUpkeepPick'&&r.labels.length===3;`, 8000, '554b: the second payment');
    await t.act('resolutionChoice(2)');
    await t.progress(`!s.stack.length&&!p&&s.ai3Life===41`, '554b: paid');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.aiLife, s.ai2Life, s.ai3Life, s.playerBattlefield.map(c => [c.name, c.counters?.age])], [40, 41, 41, [['Wall of Shards', 2]]], 'AI2 and AI3 each gain 1; the Wall has two age counters and stays');
    console.log('PASS 554b: Wall of Shards — at the human\'s upkeep its second age counter goes on; they pay "An opponent gains 1 life" twice, naming AI2 and then AI3, and the Wall stays.');
  }

  // 554c — Wolf-Skull Shaman's kinship: the human looks at the top card of
  // their library (Llanowar Elves, an Elf like the Shaman), chooses to reveal
  // it, and makes a 2/2 Wolf.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Wolf-Skull Shaman'], library: ['Llanowar Elves', ...Array(8).fill('Plains')] }, { phase: 'untap' });
    await t.cdp.evaluate('window.__chuckle.do.nextStep();');
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='kinship'`, '554c: the look');
    s = await t.raw();
    const look = s.pendingResolutionChoice;
    assert.deepEqual([look.cards.map(c => c.name), look.max, look.audience, s.logHistory.some(l => /Llanowar Elves/.test(l))], [['Llanowar Elves'], 1, 'player', false], 'the top card is shown to the human alone');
    await t.act(`resolutionChoice([${JSON.stringify(look.cards[0].instanceId)}])`);
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Wolf Token')`, '554c: the Wolf');
    s = await t.raw(); t.noFallback(s);
    assert.ok(s.logHistory.some(l => /\[Kinship\] "Wolf-Skull Shaman": PLAYER reveals "Llanowar Elves"/.test(l)), 'the reveal is public');
    console.log('PASS 554c: Wolf-Skull Shaman — at the human\'s upkeep they alone see Llanowar Elves on top, reveal it (an Elf, like the Shaman) and create a 2/2 green Wolf.');
  }

  // 554d — Pride of the Clouds' forecast: with the table's own stops (auto,
  // no upkeep stop set) the human's upkeep waits for the forecast they can
  // pay; they activate it from their hand for {2}{W}{U}, reveal it, and make
  // a 1/1 Bird; the card stays in hand, and a second activation is refused.
  {
    await t.act('holdAi(true)');
    await t.act("setStops({ mode: 'auto' })");
    await t.load({ hand: ['Pride of the Clouds'], battlefield: ['Plains', 'Plains', 'Island', 'Island'], library: Array(9).fill('Plains') }, { phase: 'untap' });
    await t.cdp.evaluate('window.__chuckle.do.nextStep();');
    await t.cdp.until(`const s=window.__chuckle.state;return s.currentPhase==='upkeep'&&s.priorityPlayer==='player'&&!s.stack.length;`, 8000, '554d: the upkeep');
    await t.sleep(1500);
    assert.equal((await t.raw()).currentPhase, 'upkeep', 'the upkeep waits for the forecast');
    await t.act("cycle('Pride of the Clouds')");
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Bird Token')`, '554d: the Bird');
    await t.cdp.until(`return window.__chuckle.state.currentPhase==='main1';`, 8000, '554d: on to the first main phase');
    s = await t.raw(); t.noFallback(s);
    const at = re => s.logHistory.findIndex(l => re.test(l));
    assert.deepEqual([s.playerHand.map(c => c.name), s.playerBattlefield.filter(c => c.tapped).length, at(/\[Cost\] PLAYER reveals "Pride of the Clouds" from their hand\./) > at(/PLAYER entering UPKEEP/),
      at(/Bird/) < at(/PLAYER entering DRAW/)], [['Pride of the Clouds', 'Plains'], 4, true, true], 'revealed and the Bird made in the upkeep; the card is still in hand');
    // A second forecast that turn is refused.
    await t.act("cycle('Pride of the Clouds')");
    await t.sleep(400);
    s = await t.raw();
    assert.deepEqual([s.stack.length, s.playerBattlefield.filter(c => c.name === 'Bird Token').length, s.logHistory.at(-1)],
      [0, 1, 'Rules: "Pride of the Clouds": activate this ability only once each turn.'], 'once each turn');
    await t.act("setStops({ mode: 'full' })");
    console.log('PASS 554d: Pride of the Clouds — with auto stops the human\'s upkeep waits for the forecast; they activate it from their hand for {2}{W}{U}, reveal it and create a 1/1 Bird with flying; the card stays in hand, and a second forecast that turn is refused.');
  }

  // 554e — an engine seat's forecast at the table: AI holds Pride of the
  // Clouds and four untapped lands; in its own upkeep the table asks it (the
  // step walk waits), and it forecasts for a Bird before its draw step, the
  // card staying in its hand.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [], mana: {}, library: Array(8).fill('Plains') },
      { phase: 'untap', activePlayer: 'ai', priority: 'ai', ai: { ...t.base.ai, hand: ['Pride of the Clouds'], battlefield: ['Plains', 'Plains', 'Island', 'Island'] } });
    await t.act('holdAi(false)');
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.aiBattlefield.some(c=>c.name==='Bird Token')&&!s.stack.length)return true;if(s.activePlayer!=='ai'||['main1','main2','end'].includes(s.currentPhase))return true;if(!p&&s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`, 45000, "554e: AI's upkeep");
    await t.act('holdAi(true)');
    s = await t.raw(); t.noFallback(s);
    const at = re => s.logHistory.findIndex(l => re.test(l));
    assert.deepEqual([s.aiBattlefield.filter(c => c.name === 'Bird Token').length, s.aiHand.some(c => c.name === 'Pride of the Clouds'),
      at(/\[Cost\] AI reveals "Pride of the Clouds" from their hand\./) > at(/AI entering UPKEEP/), at(/\[Cost\] AI reveals "Pride of the Clouds"/) < Math.max(at(/AI entering DRAW/), s.logHistory.length)],
    [1, true, true, true], 'AI forecasts in its own upkeep: a Bird, and Pride of the Clouds still in its hand');
    console.log("PASS 554e: Pride of the Clouds — an engine seat's own upkeep is a window the table asks it in while it holds a forecast it can pay: AI reveals Pride of the Clouds from its hand for {2}{W}{U} and creates a 1/1 Bird before its draw step, the card staying in its hand.");
  }

  // 555a — White Plume Adventurer: the human casts it and takes the
  // initiative; the initiative's venture puts Undercity in their command zone
  // and Secret Entrance's ability resolves from the stack (the human searches
  // for a basic land). The turn passes round the table; at the human's next
  // upkeep the initiative ventures again: they choose Forge at the fork, and
  // its two +1/+1 counters go on White Plume Adventurer.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['White Plume Adventurer'], battlefield: ['Plains', 'Plains', 'Plains'], library: ['Forest', ...Array(12).fill('Plains')] }, { phase: 'main1' });
    await t.act("cast('White Plume Adventurer')");
    await t.progress(`p?.kind==='librarySearch'||!!s.isSearchingLibrary`, '555a: Secret Entrance');
    s = await t.raw();
    assert.deepEqual([s.initiative, s.dungeons?.player?.dungeon, s.dungeons?.player?.room], ['player', 'Undercity', 'Secret Entrance'], 'the human takes the initiative and enters Undercity');
    assert.ok(s.logHistory.some(l => /\[Initiative\] PLAYER takes the initiative\./.test(l)) && s.logHistory.some(l => /\[Trigger\] Undercity — Secret Entrance: Search your library/.test(l)), 'the room ability triggered');
    await t.cdp.evaluate(`const c=[...document.querySelectorAll('.mtg-card-container')].find(e=>[...e.querySelectorAll('span')].some(n=>n.textContent.trim()==='Forest'));if(!c)throw Error('Forest unavailable');c.click();`);
    await t.cdp.until(`const b=[...document.querySelectorAll('button')].find(b=>/^Confirm Selection/.test(b.textContent.trim()));if(b&&!b.disabled){b.click();return true;}return false;`, 5000, '555a: the confirm');
    await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Forest')`, '555a: the basic land');
    s = await t.raw(); t.noFallback(s);
    const chip = await t.cdp.evaluate(`const d=document.querySelector('[data-dungeon-seat="player"]'),i=document.querySelector('[data-initiative-seat="player"]');return [d?.dataset.dungeon||null,d?.textContent||null,d?.getAttribute('title')||'',!!i];`);
    assert.deepEqual([chip[0], chip[1], /Forge — Put two \+1\/\+1 counters on target creature\./.test(chip[2]), chip[3]], ['Undercity', '⛫ Secret Entrance', true, true], 'the chip shows the room, the dungeon and its map on hover, and the initiative');
    await shot('555-dungeons');
    // Round the table: the engine seats play their turns; the human's next upkeep asks the fork.
    let released = false;
    for (let i = 0; i < 900; i += 1) {
      s = await t.raw();
      if (s.pendingResolutionChoice?.resumeKey === 'venture') break;
      if (s.activePlayer !== 'player' && !released) { released = true; await t.act('holdAi(false)'); }
      if (s.activePlayer === 'player' && released) { released = false; await t.act('holdAi(true)'); }
      if (await t.cdp.evaluate(`return document.querySelector('[data-cm-combat-bar]')?.dataset.cmCombatPrimary==='confirmBlocks';`)) { await t.act('confirmBlocks()'); await t.sleep(60); continue; }
      if (s.pendingResolutionChoice?.resumeKey === 'triggerOrder') { await t.cdp.evaluate("document.getElementById('btn-cost-confirm')?.click();"); await t.sleep(60); continue; }
      if (s.priorityPlayer === 'player' && !(await t.prompt())) { if (s.stack.length) await t.act('pass()'); else await t.act('nextStep()'); }
      await t.sleep(60);
    }
    await t.act('holdAi(true)');
    s = await t.raw();
    assert.deepEqual([s.activePlayer, s.currentPhase, s.initiative, s.pendingResolutionChoice?.labels], ['player', 'upkeep', 'player',
      ['Forge — Put two +1/+1 counters on target creature.', 'Lost Well — Scry 2.']], "at the human's next upkeep the initiative ventures: Forge or Lost Well");
    await t.act('resolutionChoice(0)');
    await t.aimAt('White Plume Adventurer', 'player');
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='White Plume Adventurer'&&c.counters?.['+1/+1']===2)`, '555a: Forge');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.dungeons.player.room, s.playerBattlefield.find(c => c.name === 'White Plume Adventurer').counters['+1/+1'],
      await t.cdp.evaluate(`return document.querySelector('[data-dungeon-seat="player"]')?.textContent||null;`)], ['Forge', 2, '⛫ Forge'], 'the marker on Forge; two +1/+1 counters on White Plume Adventurer');
    console.log("PASS 555a: White Plume Adventurer — the human casts it and takes the initiative: Undercity enters their command zone and Secret Entrance's ability resolves from the stack (they search out a Forest); the turn goes round the table, and at their next upkeep the initiative ventures again — they choose Forge at the fork and its two +1/+1 counters go on White Plume Adventurer.");
  }

  // 555b — Acererak the Archlich: the human casts it; its entry trigger (they
  // have not completed Tomb of Annihilation) returns it to their hand and
  // ventures into the dungeon: they choose Tomb of Annihilation, and Trapped
  // Entry's ability makes every player lose 1 life.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Acererak the Archlich'], battlefield: ['Swamp', 'Swamp', 'Swamp'], library: Array(12).fill('Plains') }, { phase: 'main1' });
    await t.act("cast('Acererak the Archlich')");
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='venture'`, '555b: the dungeon');
    s = await t.raw();
    assert.deepEqual([s.pendingResolutionChoice.choiceLabel, s.pendingResolutionChoice.labels.map(l => l.split(' — ')[0]), s.playerHand.map(c => c.name)],
      ['Choose a dungeon', ['Lost Mine of Phandelver', 'Dungeon of the Mad Mage', 'Tomb of Annihilation'], ['Acererak the Archlich']], 'Acererak is back in hand; the human chooses among the three dungeons (never Undercity)');
    await t.act('resolutionChoice(2)');
    await t.progress(`!s.stack.length&&!p&&s.dungeons?.player?.room==='Trapped Entry'&&s.aiLife===39`, '555b: Trapped Entry');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerLife, s.aiLife, s.ai2Life, s.ai3Life, s.playerHand.map(c => c.name),
      await t.cdp.evaluate(`return document.querySelector('[data-dungeon-seat="player"]')?.dataset.dungeon||null;`)], [39, 39, 39, 39, ['Acererak the Archlich'], 'Tomb of Annihilation'], 'each player loses 1 life; Acererak waits in hand');
    console.log("PASS 555b: Acererak the Archlich — the human casts it; not having completed Tomb of Annihilation, its entry trigger returns it to their hand and ventures: they choose Tomb of Annihilation from the three dungeons, and Trapped Entry's ability makes every player lose 1 life.");
  }

  // 556a — Rush of Inspiration // Crackling Falls: the human casts the
  // instant face with {E}{E}, draws two, and is asked whether to pay {E}{E}
  // or discard a card at random; they pay, and keep both cards.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Rush of Inspiration // Crackling Falls'], battlefield: ['Island', 'Island', 'Mountain'], library: ['Hill Giant', 'Grizzly Bears', ...Array(8).fill('Plains')] },
      { phase: 'main1', playerCounters: { player: { energy: 2 } } });
    await t.act("cast('Rush of Inspiration // Crackling Falls')");
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='energyPayment'`, '556a: the energy question');
    s = await t.raw();
    assert.deepEqual([s.pendingResolutionChoice.labels, s.pendingResolutionChoice.audience, s.playerHand.map(c => c.name).sort()],
      [['Pay {E}{E}', "Don't pay (discard a card at random)"], 'player', ['Grizzly Bears', 'Hill Giant']], 'drawn two, then asked to pay {E}{E}');
    await shot('556-energy');
    await t.act('resolutionChoice(0)');
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Rush of Inspiration // Crackling Falls')`, '556a: resolved');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerHand.map(c => c.name).sort(), s.playerCounters?.player?.energy || 0, s.playerGraveyard.map(c => c.name)],
      [['Grizzly Bears', 'Hill Giant'], 0, ['Rush of Inspiration // Crackling Falls']], 'both cards kept, the energy paid');
    console.log('PASS 556a: Rush of Inspiration — the human casts it with {E}{E}, draws Hill Giant and Grizzly Bears, is asked to pay {E}{E} or discard at random, pays, and keeps both cards.');
  }

  // 556b — Galvanic Discharge at AI's Craw Wurm: the human gets {E}{E}{E}
  // (four in all) and chooses how much to pay; four kills the 6/4.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Galvanic Discharge'], battlefield: ['Mountain'], library: Array(8).fill('Plains') },
      { phase: 'main1', playerCounters: { player: { energy: 1 } }, ai: { ...t.base.ai, battlefield: ['Craw Wurm'] } });
    await t.act("cast('Galvanic Discharge')");
    await t.aimAt('Craw Wurm', 'ai');
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='energyPayment'`, '556b: how much energy');
    s = await t.raw();
    assert.deepEqual([s.pendingResolutionChoice.labels, s.pendingResolutionChoice.choiceNote.startsWith('You have 4 {E}.')],
      [['Pay {E}{E}{E}{E}', 'Pay {E}{E}{E}', 'Pay {E}{E}', 'Pay {E}', 'Pay nothing'], true], 'any amount up to the four it has');
    await t.act('resolutionChoice(0)');
    await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Craw Wurm')`, '556b: the Wurm dies');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerCounters?.player?.energy || 0, s.aiBattlefield.map(c => c.name)], [0, []], 'four {E} paid for four damage');
    console.log('PASS 556b: Galvanic Discharge — the human aims it at AI\'s Craw Wurm, gets {E}{E}{E} for four in all, chooses to pay all four, and the 6/4 dies.');
  }

  // 556c — Sphinx of the Revelation's "Pay X {E}: Draw X cards": the human
  // names X = 2 in the number prompt (up to the three {E} they have), pays
  // {W}{U}{U}, taps it, and draws two.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Sphinx of the Revelation', 'Plains', 'Island', 'Island'], library: Array(9).fill('Plains') },
      { phase: 'main1', playerCounters: { player: { energy: 3 } } });
    await t.act("activate('Sphinx of the Revelation')");
    await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/Draw X/i.test(b.textContent));if(b)b.click();return false;}return p?.kind==='energyX';`, 8000, '556c: the X prompt');
    assert.deepEqual(await t.prompt(), { kind: 'energyX', card: 'Sphinx of the Revelation', max: 3 }, 'X up to the energy the human has');
    await t.act('payXLife(2)');
    await t.progress(`!s.stack.length&&!p&&s.playerHand.length===2`, '556c: two cards');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerCounters?.player?.energy || 0, s.playerBattlefield.filter(c => c.tapped).map(c => c.name).sort()], [1, ['Island', 'Island', 'Plains', 'Sphinx of the Revelation']], 'two {E} paid, the mana and the tap');
    console.log('PASS 556c: Sphinx of the Revelation — the human activates "Pay X {E}: Draw X cards", names X = 2 of their three {E}, pays {W}{U}{U} and the tap, and draws two.');
  }

  // 557a — Avatar's Wrath: the human casts it and spares their Craw Wurm;
  // their Grizzly Bears, AI's Hill Giant and AI2's Serra Angel are airbent.
  // Until the human's next turn their opponents may cast only from their
  // hands; the human casts their Bears from exile for {2}.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ["Avatar's Wrath"], battlefield: ['Craw Wurm', 'Grizzly Bears', ...Array(6).fill('Plains')], library: Array(9).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant', 'Mountain', 'Mountain'] }, ai2: { ...t.base.ai2, battlefield: ['Serra Angel'] } });
    await t.act(`cast(${JSON.stringify("Avatar's Wrath")})`);
    await t.aimAt('Craw Wurm', 'player');
    await t.progress(`!s.stack.length&&!p&&s.playerExile.some(c=>c.name==="Avatar's Wrath")`, "557a: Avatar's Wrath resolves");
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.filter(c => !/Plains/.test(c.name)).map(c => c.name), s.aiBattlefield.map(c => c.name), s.ai2Battlefield.map(c => c.name)],
      [['Craw Wurm'], ['Mountain', 'Mountain'], []], 'the Wurm is spared; every other creature is gone');
    assert.deepEqual([s.aiExile.find(c => c.name === 'Hill Giant')?.castPermission?.airbend, s.ai2Exile.find(c => c.name === 'Serra Angel')?.castPermission?.by,
      s.playerExile.find(c => c.name === 'Grizzly Bears')?.castPermission?.altCost, s.handOnlyCastLocks], [true, 'ai2', '{2}', [{ seat: 'player', source: "Avatar's Wrath" }]],
      'each owner may cast its card for {2}; the restriction holds until the human\'s next turn');
    await shot('557-bending');
    // The human casts their own Bears from exile for {2}.
    await t.act("cast('Grizzly Bears')");
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.playerBattlefield.some(c=>c.name==='Grizzly Bears')&&!s.stack.length)return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, '557a: the Bears cast from exile');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.filter(c => c.tapped).length, s.playerExile.map(c => c.name)], [6, ["Avatar's Wrath"]], 'the Bears cost {2}: six Plains tapped in all');
    console.log("PASS 557a: Avatar's Wrath — the human spares their Craw Wurm and airbends every other creature (their Bears, AI's Hill Giant, AI2's Serra Angel), each owner free to cast its card for {2}; until the human's next turn their opponents may cast only from their hands, and the human casts their Bears from exile for {2}.");
  }

  // 557b — Spirit Water Revival: the human takes its "you may waterbend {6}"
  // from the cast dialog and pays it in the Waterbend picker with four
  // Grizzly Bears and two Ornithopters, the {1}{U}{U} with Islands: their
  // graveyard is shuffled in, they draw seven and have no maximum hand size.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Spirit Water Revival'], battlefield: [...Array(3).fill('Island'), ...Array(4).fill('Grizzly Bears'), 'Ornithopter', 'Ornithopter'],
      graveyard: ['Hill Giant', 'Hill Giant', 'Craw Wurm'], library: Array(9).fill('Plains') }, { phase: 'main1' });
    await t.act("cast('Spirit Water Revival')");
    await t.progress(`p?.kind==='castCost'&&p.mode==='alternative'`, '557b: the waterbend question');
    assert.deepEqual((await t.prompt()).options.map(o => [o.label, o.available]), [['Waterbend {6}', true], ["Don't waterbend", true]], 'waterbend or not');
    await t.cdp.evaluate(`document.querySelector('[data-additional-cost-option="0"]').click();`);
    await t.cdp.until(`return document.querySelectorAll('[data-improvise-card]').length===6;`, 8000, '557b: the Waterbend picker');
    assert.match(await t.cdp.evaluate('return document.querySelector("[role=dialog]").innerText;'), /\{1\}\{U\}\{U\} \+ Waterbend \{6\}/, 'the waterbend part is named apart');
    await t.cdp.evaluate(`document.querySelectorAll('[data-improvise-card]').forEach(b=>b.click());`);
    await t.cdp.until(`return document.querySelectorAll('[data-improvise-card][aria-pressed=true]').length===6;`, 5000, '557b: six helpers');
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p&&s.playerExile.some(c=>c.name==='Spirit Water Revival'))return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, '557b: Spirit Water Revival resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerHand.length, s.playerGraveyard.length, s.playerLibrary.length, s.playerBattlefield.every(c => c.tapped), s.noMaximumHandSize?.player],
      [7, 0, 5, true, true], 'the graveyard shuffled in, seven drawn, no maximum hand size; every helper and Island tapped');
    console.log('PASS 557b: Spirit Water Revival — the human takes "you may waterbend {6}" in the cast dialog, taps four Grizzly Bears and two Ornithopters in the Waterbend picker and Islands for {1}{U}{U}: the graveyard is shuffled in, they draw seven and have no maximum hand size.');
  }

  // 557c — Waterbending Lesson: the human draws three and is asked to
  // waterbend {2} or discard a card; they waterbend, and their two Grizzly
  // Bears are tapped.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Waterbending Lesson'], battlefield: [...Array(4).fill('Island'), 'Grizzly Bears', 'Grizzly Bears'], library: Array(9).fill('Plains') }, { phase: 'main1' });
    await t.act("cast('Waterbending Lesson')");
    await t.progress(`p?.kind==='payGate'`, '557c: waterbend or discard');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Waterbend \{2\}[^]*Discard a card/, 'the two answers');
    await t.act('chooseModes(0)');
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Waterbending Lesson')`, '557c: the Lesson resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerHand.length, s.playerGraveyard.map(c => c.name), s.playerBattlefield.filter(c => c.tapped).map(c => c.name).sort()],
      [3, ['Waterbending Lesson'], ['Grizzly Bears', 'Grizzly Bears', 'Island', 'Island', 'Island', 'Island']], 'three drawn, none discarded; the Bears paid the {2}');
    console.log('PASS 557c: Waterbending Lesson — the human draws three, chooses "Waterbend {2}" over "Discard a card" and taps their two Grizzly Bears to pay; no card is discarded.');
  }

  // 558a — Skrelv, Defector Mite: the human pays {W} and taps it, aims its
  // ability at their Grizzly Bears and names green, the colour of AI's only
  // creature (Llanowar Elves), offered first. The Bears gain toxic 1, hexproof
  // from green and "can't be blocked by green creatures"; they attack AI,
  // deal 2 and give a poison counter.
  {
    const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Skrelv, Defector Mite', 'Grizzly Bears', 'Plains'], mana: {}, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Llanowar Elves'] } });
    await t.act("activate('Skrelv, Defector Mite')");
    // The Phyrexian pip is paid with the Plains ({W}, not 2 life), then the target.
    await t.progress(`p?.kind==='manaPayment'||p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, "558a: Skrelv's payment");
    if ((await t.prompt())?.kind === 'manaPayment') await t.act('payX(0)');
    await t.aimAt('Grizzly Bears', 'player');
    await t.progress(`p?.kind==='chooseOne'||p?.kind==='manaPayment'`, '558a: the colour or the payment');
    if ((await t.prompt())?.kind === 'manaPayment') await t.act('payX(0)');
    await t.progress(`p?.kind==='chooseOne'`, '558a: the colour');
    const ask = await t.prompt();
    assert.deepEqual([ask.source, ask.labels], ['Skrelv, Defector Mite', ['Green', 'White', 'Blue', 'Black', 'Red']], 'the five colours, the opponents’ green first');
    await t.act('choose(0)');
    await t.progress(`!s.stack.length&&!p&&!!s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.unblockableByColors`, '558a: the grant');
    s = await t.raw(); t.noFallback(s);
    let bears = s.playerBattlefield.find(c => c.name === 'Grizzly Bears');
    assert.deepEqual([bears.tempKeywordGrants.filter(g => g.keyword === 'toxic').map(g => g.amount), bears.tempHexproofColors.map(g => g.color), bears.unblockableByColors,
      s.playerBattlefield.find(c => c.name === 'Skrelv, Defector Mite').tapped], [[1], ['green'], ['green'], true], 'toxic 1, hexproof from green, no green blocker; Skrelv tapped');
    await shot('558-poison');
    await walk(`s.currentPhase==='declareAttackers'&&s.activePlayer==='player'`, '558a: to combat');
    await t.act("attack('Grizzly Bears','ai')");
    await t.act('confirmAttackers()');
    await walk(`s.currentPhase==='main2'&&!s.stack.length`, '558a: the hit');
    s = await t.raw(); t.noFallback(s);
    bears = s.playerBattlefield.find(c => c.name === 'Grizzly Bears');
    assert.deepEqual([s.aiLife, s.playerCounters?.ai?.poison, (bears.blockedBy || []).length], [38, 1, 0], 'unblocked by the green Elves, the Bears deal 2 and give a poison counter');
    console.log("PASS 558a: Skrelv, Defector Mite — the human pays {W}, aims its ability at their Grizzly Bears and names green, offered first for AI's Llanowar Elves; the Bears gain toxic 1, hexproof from green and can't be blocked by green creatures, then attack AI unblocked for 2 and a poison counter.");
  }

  // 558b — Decimator Web: the human activates it and is asked which opponent;
  // they name AI2, who loses 2 life, gets a poison counter and mills six.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Decimator Web', ...Array(4).fill('Island')], mana: {}, library: Array(8).fill('Plains') }, { phase: 'main1' });
    await t.act("activate('Decimator Web')");
    await t.progress(`p?.kind==='playerChoice'`, '558b: the opponent');
    const ask = await t.prompt();
    assert.deepEqual([ask.source, ask.among], ['Decimator Web', ['ai', 'ai2', 'ai3']], 'any opponent');
    await t.act("choosePlayer('ai2')");
    await t.progress(`!s.stack.length&&!p&&s.ai2Life===38`, '558b: the web');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([[s.aiLife, s.ai2Life, s.ai3Life], s.playerCounters?.ai2?.poison, s.ai2Graveyard.length, s.aiGraveyard.length], [[40, 38, 40], 1, 6, 0], 'AI2 loses 2, gets a poison counter and mills six');
    console.log('PASS 558b: Decimator Web — the human activates it for {4} and names AI2 among the opponents; AI2 loses 2 life, gets a poison counter and mills six cards.');
  }

  // 558c — Expansion Algorithm: the human casts it with X = 2 and is asked
  // twice what to proliferate; they pick their Grizzly Bears each time (not
  // AI's), which grows from one +1/+1 counter to three.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Expansion Algorithm'], battlefield: [{ name: 'Grizzly Bears', counters: { '+1/+1': 1 } }, ...Array(4).fill('Island')], mana: {}, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: [{ name: 'Grizzly Bears', counters: { '+1/+1': 1 } }] } });
    await t.act("cast('Expansion Algorithm')");
    await t.progress(`p?.kind==='manaPayment'`, '558c: the payment');
    await t.act('payX(2)');
    for (const n of [1, 2]) {
      await t.progress(`s.pendingResolutionChoice?.resumeKey==='proliferate'`, `558c: proliferate ${n}`);
      s = await t.raw();
      const own = s.pendingResolutionChoice.cards.find(c => c.owner === 'player');
      assert.deepEqual(s.pendingResolutionChoice.cards.map(c => c.name), ['Grizzly Bears', 'Grizzly Bears'], 'both Bears are offered');
      await t.act(`resolutionChoice([${JSON.stringify(own.instanceId)}])`);
      await t.sleep(150);
    }
    await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice`, '558c: resolved');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Grizzly Bears').counters['+1/+1'], s.aiBattlefield.find(c => c.name === 'Grizzly Bears').counters['+1/+1'], s.playerGraveyard.map(c => c.name)],
      [3, 1, ['Expansion Algorithm']], "the human's Bears grow twice; AI's do not");
    console.log("PASS 558c: Expansion Algorithm — the human casts it with X = 2, is asked twice what to proliferate and picks their own Grizzly Bears each time: one +1/+1 counter becomes three, AI's Bears keep one.");
  }

  // 558d — Corpse Cur: the human casts it; its entry trigger offers only the
  // creature card with infect in their graveyard (Plague Myr, not the Grizzly
  // Bears), and the human chooses to return it to hand.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Corpse Cur'], graveyard: ['Grizzly Bears', 'Plague Myr'], battlefield: Array(4).fill('Swamp'), mana: {}, library: Array(8).fill('Plains') }, { phase: 'main1' });
    await t.act("cast('Corpse Cur')");
    await t.progress(`p?.kind==='zoneTarget'`, "558d: the Cur's target");
    const ask = await t.prompt();
    assert.deepEqual(ask.candidates, ['Plague Myr'], 'only the infect creature card is offered');
    await t.act("zoneTarget('Plague Myr')");
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='graveyardReturn'`, '558d: may return');
    await t.act('resolutionChoice(0)');
    await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Plague Myr')`, '558d: returned');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerHand.map(c => c.name), s.playerGraveyard.map(c => c.name), s.playerBattlefield.some(c => c.name === 'Corpse Cur')], [['Plague Myr'], ['Grizzly Bears'], true], 'Plague Myr returns to hand; the Bears stay');
    console.log('PASS 558d: Corpse Cur — cast by the human, its entry trigger offers only Plague Myr (the creature card with infect) in their graveyard, not the Grizzly Bears, and they return it to hand.');
  }

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
