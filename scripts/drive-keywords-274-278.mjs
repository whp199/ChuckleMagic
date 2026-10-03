// The top-3,000 dead rows through the table (EDHREC clusters 274–278).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster274';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-274-278', fixtures: ['edhrec-spent-mana-274', 'edhrec-tempting-offers-275', 'edhrec-per-opponent-276', 'edhrec-x-targets-277', 'edhrec-discard-unless-278'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const button = async re => t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  const option = async re => { await button(re); await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()));`, 5000, 'Resolve'); await button('/^Resolve [(]1/'); };

  // 274a — Pyromancer's Goggles taps for the Lightning Bolt; the Bolt is
  // copied and the human aims the copy at the Llanowar Elves.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: ["Pyromancer's Goggles"], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant', 'Llanowar Elves'] } });
  await t.act("cast('Lightning Bolt')");
  await t.progress(`p?.kind==='zoneTarget'||p?.kind==='targeting'||!!window.__chuckleFlags?.targeting||!!document.getElementById('btn-mana-pay')`, 'the Bolt target');
  if ((await t.prompt())?.kind === 'zoneTarget') await t.act("zoneTarget('Hill Giant')"); else await t.act("target('Hill Giant','ai')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='stackCopyChoice'`, 'the copy target');
  await shot('274-goggles');
  await option('/Llanowar Elves/');
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.aiBattlefield.some(c=>c.name==='Hill Giant'||c.name==='Llanowar Elves')`, 'both Bolts resolve');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.find(c => c.name === "Pyromancer's Goggles")?.tapped, 'the Goggles paid');
  console.log("PASS 274a: Pyromancer's Goggles pays for Lightning Bolt; the copy kills the Llanowar Elves.");

  // 274b — Cavern of Souls named Elf: the Elvish Visionary it pays for can't
  // be countered.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Elvish Visionary'], battlefield: [{ name: 'Cavern of Souls', chosenType: 'Elf' }, 'Forest'], library: Array(8).fill('Island') }, { phase: 'main1' });
  await t.act("cast('Elvish Visionary')");
  await t.cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Elvish Visionary');`, 10000, 'the Visionary on the stack');
  s = await t.raw();
  assert.equal(s.stack.find(i => i.card.name === 'Elvish Visionary').cantBeCountered, true, "Cavern's mana: can't be countered");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Elvish Visionary')`, 'the Visionary resolves');
  console.log("PASS 274b: Cavern of Souls named Elf — the Elvish Visionary it pays for can't be countered.");

  // 274c — Path of Ancestry under an Elf commander: its mana casts Elvish
  // Visionary, and the human scries 1.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Elvish Visionary'], battlefield: ['Path of Ancestry', 'Forest'], commander: 'Llanowar Elves', library: Array(8).fill('Island') }, { phase: 'main1' });
  await t.act("cast('Elvish Visionary')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='lookOrder'`, 'the Path scry');
  await shot('274-path');
  await t.cdp.until("const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;", 5000, 'the scry confirm');
  await t.cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.playerBattlefield.some(c=>c.name==='Elvish Visionary')`, 'the Visionary resolves');
  s = await t.raw(); t.noFallback(s);
  console.log("PASS 274c: Path of Ancestry under an Elf commander — its mana casts Elvish Visionary, and the human scries 1.");

  // 275a — the human casts Tempt with Bunnies: the engine seat behind on
  // board and hand takes the offer, the two ahead decline.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Tempt with Bunnies'], battlefield: ['Plains', 'Plains', 'Plains', 'Grizzly Bears', 'Grizzly Bears'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, hand: [], battlefield: [] },
      ai2: { ...t.base.ai2, battlefield: Array(4).fill('Grizzly Bears') }, ai3: { ...t.base.ai3, battlefield: Array(4).fill('Grizzly Bears') } });
  await t.act("cast('Tempt with Bunnies')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&/Rabbit/.test(c.name))`, 'the offer resolves');
  s = await t.raw(); t.noFallback(s);
  const rabbitsOf = seat => s[seat + 'Battlefield'].filter(c => c.isToken && /Rabbit/.test(c.name)).length;
  assert.deepEqual([rabbitsOf('player'), rabbitsOf('ai'), rabbitsOf('ai2'), rabbitsOf('ai3')], [2, 1, 0, 0], 'AI took the offer; AI2 and AI3 declined');
  console.log('PASS 275a: Tempt with Bunnies — AI, behind, takes the offer; the human gets a second Rabbit and card.');

  // 275b — the opponent's Tempt with Vengeance for X=2: the human is asked
  // and accepts, two hasty Elementals each, and two more for the caster.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [], library: Array(8).fill('Island') },
    { phase: 'main1', activePlayer: 'ai', priority: 'ai', ai: { ...t.base.ai, hand: ['Tempt with Vengeance'], mana: { R: 1, C: 2 }, battlefield: [], library: Array(8).fill('Mountain') },
      ai2: { ...t.base.ai2, battlefield: Array(5).fill('Grizzly Bears') }, ai3: { ...t.base.ai3, battlefield: Array(5).fill('Grizzly Bears') } });
  s = await t.raw();
  await t.act(`aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(s.aiHand[0].instanceId)},xValue:2}])`);
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='temptingOfferEffects'`, 'the offer to the human');
  await shot('275-offer');
  await option('/^Accept the offer/');
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.aiBattlefield.some(c=>c.isToken)`, 'the offer resolves');
  s = await t.raw(); t.noFallback(s);
  const elementalsOf = seat => s[seat + 'Battlefield'].filter(c => c.isToken && /Elemental/.test(c.name)).length;
  assert.deepEqual([elementalsOf('player'), elementalsOf('ai')], [2, 4], 'two for the human, four for the caster');
  console.log('PASS 275b: Tempt with Vengeance — the human accepts the offer: two hasty Elementals, and two more for the caster.');

  // The picker's tiles, clicked as a player clicks them; the pressed ones by name.
  const tiles = async ids => { for (const id of ids) await t.cdp.evaluate(`document.getElementById(${JSON.stringify('cost-pick-' + id)}).click();`); };
  const pressed = () => t.cdp.evaluate(`return [...document.querySelectorAll('[id^="cost-pick-"]')].filter(e=>e.getAttribute('aria-pressed')==='true').map(e=>e.getAttribute('aria-label')).sort();`);
  const confirm = async () => { await t.cdp.until("const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;", 5000, 'the confirm'); await t.cdp.evaluate("document.getElementById('btn-cost-confirm').click();"); };
  const idOf = (state, zone, name) => state[zone].find(c => c.name === name)?.instanceId;

  // 276a — the human's Grasp of Fate: the picker asks one target per
  // opponent; the AI's Hill Giant takes its Serra Angel's place, ai2's Mind
  // Stone joins. Disenchant on the Grasp returns both.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Grasp of Fate', 'Disenchant'], battlefield: Array(5).fill('Plains'), library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Serra Angel', 'Hill Giant'] }, ai2: { ...t.base.ai2, battlefield: ['Mind Stone'] }, ai3: { ...t.base.ai3, battlefield: ['Forest'] } });
  await t.act("cast('Grasp of Fate')");
  await t.progress(`p?.kind==='zoneTarget'`, 'the Grasp targets');
  s = await t.raw();
  await tiles([idOf(s, 'aiBattlefield', 'Serra Angel'), idOf(s, 'aiBattlefield', 'Hill Giant'), idOf(s, 'ai2Battlefield', 'Mind Stone')]);
  assert.deepEqual(await pressed(), ['Hill Giant', 'Mind Stone'], 'one per opponent: the Giant replaced the Angel');
  assert.ok(await t.cdp.evaluate(`return /Choose 0.2 targets/i.test(document.body.innerText);`), 'up to two targets, one per opponent with one');
  await shot('276-grasp');
  await confirm();
  await t.progress(`!s.stack.length&&!p&&s.aiExile.some(c=>c.name==='Hill Giant')&&s.ai2Exile.some(c=>c.name==='Mind Stone')`, 'the Grasp exiles');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.aiBattlefield.some(c => c.name === 'Serra Angel'), 'the Angel stays');
  await t.act("cast('Disenchant')");
  await t.aimAt('Grasp of Fate', 'player');
  await t.progress(`!s.stack.length&&!p&&s.aiBattlefield.some(c=>c.name==='Hill Giant')&&s.ai2Battlefield.some(c=>c.name==='Mind Stone')`, 'the exiled return');
  console.log('PASS 276a: Grasp of Fate — one target per opponent (a second pick from one seat replaces the first); both return when it leaves.');

  // 276b — Dismantling Wave on the board: the AI's Mind Stone, then its Sol
  // Ring is refused (one per opponent), then ai2's Arcane Signet.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Dismantling Wave'], battlefield: Array(3).fill('Plains'), library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Mind Stone', 'Sol Ring'] }, ai2: { ...t.base.ai2, battlefield: ['Arcane Signet'] }, ai3: { ...t.base.ai3, battlefield: ['Forest'] } });
  await t.act("cast('Dismantling Wave')");
  await t.progress(`p?.kind==='targeting'`, 'the Wave session');
  await t.act("target('Mind Stone','ai')");
  await t.act("target('Sol Ring','ai')");
  assert.equal((await t.prompt())?.selected, 1, 'the second AI artifact is refused');
  await t.act("target('Arcane Signet','ai2')");
  await t.progress(`!s.stack.length&&!p&&!s.aiBattlefield.some(c=>c.name==='Mind Stone')&&!s.ai2Battlefield.some(c=>c.name==='Arcane Signet')`, 'the Wave resolves');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.aiBattlefield.some(c => c.name === 'Sol Ring'), 'the Sol Ring stays');
  console.log("PASS 276b: Dismantling Wave — one artifact per opponent on the board; a second from the AI is refused.");

  // 276c — Sepulchral Primordial: a creature card from the AI's and ai2's
  // graveyards, then the "you may" asks which; the human puts ai2's Giant only.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Sepulchral Primordial'], battlefield: Array(7).fill('Swamp'), library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, graveyard: ['Serra Angel', 'Grizzly Bears'] }, ai2: { ...t.base.ai2, graveyard: ['Hill Giant'] }, ai3: { ...t.base.ai3, graveyard: ['Sol Ring'] } });
  await t.act("cast('Sepulchral Primordial')");
  await t.progress(`p?.kind==='zoneTarget'`, 'the Primordial targets');
  s = await t.raw();
  await tiles([idOf(s, 'aiGraveyard', 'Serra Angel'), idOf(s, 'ai2Graveyard', 'Hill Giant')]);
  await confirm();
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='perOpponentGraveyard'`, 'the you-may choice');
  s = await t.raw();
  await tiles([idOf(s, 'ai2Graveyard', 'Hill Giant')]);
  await shot('276-primordial');
  await confirm();
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.playerBattlefield.some(c=>c.name==='Hill Giant')`, 'the Giant enters');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.aiGraveyard.some(c => c.name === 'Serra Angel'), 'the declined Angel stays in its graveyard');
  console.log("PASS 276c: Sepulchral Primordial — one creature card per opponent's graveyard; the human puts ai2's Hill Giant and keeps the AI's Angel out.");

  // 277a — Pest Infestation for X=2: one target clicked on the board, then
  // Finish Targets; the Mind Stone goes, and four Pests come.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Pest Infestation'], battlefield: [], mana: { G: 1, C: 4 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Mind Stone', 'Sol Ring'] }, ai2: { ...t.base.ai2, battlefield: ['Arcane Signet'] } });
  await t.act("cast('Pest Infestation')");
  await t.progress(`p?.kind==='manaPayment'`, 'the X payment');
  await t.act('payX(2)');
  await t.progress(`p?.kind==='targeting'`, 'the X session');
  await t.act("target('Mind Stone','ai')");
  assert.equal((await t.prompt())?.selected, 1, 'one of up to two chosen');
  await t.cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>/Finish Targets/.test(b.textContent));if(!b)throw Error('no Finish Targets');b.click();");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.isToken&&/Pest/.test(c.name)).length===4`, 'the Pests');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.aiBattlefield.some(c => c.name === 'Mind Stone') && s.aiBattlefield.some(c => c.name === 'Sol Ring'), 'the Mind Stone only');
  console.log('PASS 277a: Pest Infestation for X=2 — one target and Finish Targets; the Mind Stone goes and four Pests come.');

  // 277b — Crackle with Power for X=2: the picker offers players and
  // creatures; the AI's Serra Angel and AI2 take ten each.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Crackle with Power'], battlefield: [], mana: { R: 2, C: 6 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Serra Angel'] } });
  await t.act("cast('Crackle with Power')");
  await t.progress(`p?.kind==='manaPayment'`, 'the X payment');
  await t.act('payX(2)');
  await t.progress(`p?.kind==='zoneTarget'`, 'the Crackle targets');
  s = await t.raw();
  await tiles([idOf(s, 'aiBattlefield', 'Serra Angel'), 'ai2']);
  await shot('277-crackle');
  await confirm();
  await t.progress(`!s.stack.length&&!p&&!s.aiBattlefield.some(c=>c.name==='Serra Angel')&&s.ai2Life===30`, 'ten to each');
  s = await t.raw(); t.noFallback(s);
  console.log("PASS 277b: Crackle with Power for X=2 — ten damage each to the AI's Serra Angel and to AI2.");

  // 277c — Heliod's Intervention, its first mode for X=2: exactly two
  // artifacts, the AI's Mind Stone and AI2's Arcane Signet.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Heliod's Intervention"], battlefield: [], mana: { W: 2, C: 2 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Mind Stone'] }, ai2: { ...t.base.ai2, battlefield: ['Arcane Signet'] } });
  await t.act("cast(\"Heliod's Intervention\")");
  await t.progress(`p?.kind==='castModalChoice'`, 'the mode');
  await t.act('chooseModes(0)');
  await t.progress(`p?.kind==='manaPayment'`, 'the X payment');
  await t.act('payX(2)');
  await t.progress(`p?.kind==='zoneTarget'`, 'the two targets');
  await t.act("zoneTargets('Mind Stone','Arcane Signet')");
  await t.progress(`!s.stack.length&&!p&&!s.aiBattlefield.some(c=>c.name==='Mind Stone')&&!s.ai2Battlefield.some(c=>c.name==='Arcane Signet')`, 'both destroyed');
  s = await t.raw(); t.noFallback(s);
  console.log("PASS 277c: Heliod's Intervention for X=2 — exactly two targets, the Mind Stone and the Arcane Signet.");

  // 278a — the human's Thirst for Knowledge: the picker asks for two cards
  // or an artifact card; one Grizzly Bears alone is not an answer, the Sol
  // Ring alone is.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Thirst for Knowledge', 'Sol Ring', 'Grizzly Bears'], battlefield: Array(3).fill('Island'), library: Array(8).fill('Island') }, { phase: 'main1' });
  await t.act("cast('Thirst for Knowledge')");
  await t.progress(`!!s.pendingDiscardRequest`, 'the discard choice');
  assert.ok(await t.cdp.evaluate(`return /or an artifact card instead/i.test(document.body.innerText);`), 'the alternative is offered');
  s = await t.raw();
  const pick = async id => t.cdp.evaluate(`document.querySelector('[data-choice-card-id=${JSON.stringify(id)}]').click();`);
  const confirmReady = () => t.cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>/^Discard \\(/.test(b.textContent.trim()));return !!b&&!b.disabled;`);
  await pick(idOf(s, 'playerHand', 'Grizzly Bears'));
  assert.equal(await confirmReady(), false, 'one non-artifact card is not an answer');
  await pick(idOf(s, 'playerHand', 'Grizzly Bears'));
  await pick(idOf(s, 'playerHand', 'Sol Ring'));
  assert.equal(await confirmReady(), true, 'the artifact alone is');
  await shot('278-thirst');
  await t.cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>/^Discard \\(/.test(b.textContent.trim())).click();`);
  await t.progress(`!s.stack.length&&!p&&!s.pendingDiscardRequest&&s.playerGraveyard.some(c=>c.name==='Sol Ring')`, 'the discard');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerGraveyard.map(c => c.name).sort(), ['Sol Ring', 'Thirst for Knowledge'], 'only the Sol Ring');
  assert.equal(s.playerHand.length, 4, 'three drawn, one kept');
  console.log('PASS 278a: Thirst for Knowledge — the human discards the Sol Ring instead of two cards.');

  // 278b — the human's Bandit's Talent: each engine opponent discards one
  // nonland card instead of two (its entry trigger fires: "this Class").
  await t.act('holdAi(true)');
  await t.load({ hand: ["Bandit's Talent"], battlefield: ['Swamp', 'Swamp'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, hand: ['Hill Giant', 'Island', 'Island'] }, ai2: { ...t.base.ai2, hand: ['Lightning Bolt', 'Island'] }, ai3: { ...t.base.ai3, hand: ['Island', 'Island'] } });
  await t.act("cast(\"Bandit's Talent\")");
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.length>0`, 'the discards');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiGraveyard.map(c => c.name), s.ai2Graveyard.map(c => c.name), s.ai3Graveyard.length], [['Hill Giant'], ['Lightning Bolt'], 2], 'a nonland card each, and two lands from AI3');
  console.log("PASS 278b: Bandit's Talent — each opponent discards a nonland card instead of two; AI3, holding none, discards two.");
} finally { await t.close(); }
