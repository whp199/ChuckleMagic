// The top-5,000 dead rows through the table (EDHREC clusters 399–408).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster399';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-399-408', fixtures: ['edhrec-combat-payoffs-399', 'edhrec-attack-triggers-400', 'edhrec-zone-puts-401', 'edhrec-offers-402', 'edhrec-death-prices-403', 'edhrec-sweeps-riders-404', 'edhrec-imprint-405', 'edhrec-types-406', 'edhrec-expertise-407', 'edhrec-multi-targets-408'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 399a — Quartzwood Crasher: its 6 trample damage makes a 6/6 Dinosaur Beast.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Quartzwood Crasher', attacking: true, tapped: true }], library: Array(8).fill('Island') },
    { phase: 'declareBlockers', blocksDeclared: true, ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate('window.__chuckle.do.combat();');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&/Dinosaur Beast/.test(c.typeLine||''))`, 'the Dinosaur Beast');
  s = await t.raw(); t.noFallback(s);
  { const beast = s.playerBattlefield.find(c => c.isToken && /Dinosaur Beast/.test(c.typeLine || ''));
    assert.equal(Number(beast.power), 6, 'a 6/6'); }
  await shot('399-quartzwood-crasher');
  console.log("PASS 399a: Quartzwood Crasher — its 6 trample damage makes the human a 6/6 Dinosaur Beast.");

  // 399b — Broodcaller Scourge: its 5 damage lets the human put Hill Giant
  // from their hand onto the battlefield.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Hill Giant'], battlefield: [{ name: 'Broodcaller Scourge', attacking: true, tapped: true }], library: Array(8).fill('Island') },
    { phase: 'declareBlockers', blocksDeclared: true, ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate('window.__chuckle.do.combat();');
  await t.progress(`p&&p.kind==='cardPick'&&/Broodcaller/.test(p.source||'')`, "the Scourge's hand pick");
  await t.act('pickCards("Hill Giant")');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant')`, 'the Giant put');
  s = await t.raw(); t.noFallback(s);
  await shot('399-broodcaller-scourge');
  console.log("PASS 399b: Broodcaller Scourge — its 5 combat damage lets the human put their Hill Giant onto the battlefield.");

  // 400a — Drakuseth, Maw of Flames: the human's attack trigger deals 4
  // damage to the Serra Angel they choose first and 3 to each of AI2 and AI3.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Drakuseth, Maw of Flames'], library: Array(8).fill('Island') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: ['Serra Angel'] } });
  await t.act('attack("Drakuseth, Maw of Flames","ai")');
  await t.progress(`p?.kind==='zoneTarget'&&/Drakuseth/.test(p.card||'')`, "Drakuseth's targets");
  await t.act('zoneTargets("Serra Angel","AI2","AI3")');
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Serra Angel')`, 'the damage');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiLife, s.ai2Life, s.ai3Life], [40, 37, 37], '3 damage to each of AI2 and AI3');
  await shot('400-drakuseth');
  console.log('PASS 400a: Drakuseth, Maw of Flames — 4 damage kills the Serra Angel the human chose first, and AI2 and AI3 take 3 each.');

  // 400b — Kroxa, Titan of Death's Hunger: an engine seat's Kroxa attacks;
  // the human discards an Island and loses 3 life, and AI2 and AI3, with no
  // cards, lose 3 each.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Island', 'Lightning Bolt'], battlefield: [], library: Array(8).fill('Island') },
    { phase: 'declareAttackers', activePlayer: 'ai', priority: 'ai', ai: { ...t.base.ai, battlefield: ["Kroxa, Titan of Death's Hunger"] } });
  await t.cdp.evaluate(`const kroxa=window.__chuckle.state.aiBattlefield.find(c=>/Kroxa/.test(c.name));
    window.__chuckle.do.aiActions('ai',[{type:'DECLARE_ATTACK',cardId:kroxa.instanceId,target:'player'},{type:'PASS_PHASE'}]);return true;`);
  await t.act('holdAi(false)');
  await t.progress(`p?.kind==='discard'`, "Kroxa's discard");
  await t.act('holdAi(true)');
  await t.act('discard("Island")');
  await t.progress(`s.logHistory.some(l=>/PLAYER didn't discard a nonland card — loses 3 life/.test(l))`, "the human's 3 life");
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Island') && s.playerHand.some(c => c.name === 'Lightning Bolt'), 'the Island discarded, the Bolt kept');
  assert.ok(s.playerLife <= 37, 'the human lost 3 life');
  assert.deepEqual([s.ai2Life, s.ai3Life], [37, 37], 'AI2 and AI3 had nothing to discard');
  await shot('400-kroxa');
  console.log("PASS 400b: Kroxa, Titan of Death's Hunger — the human discards an Island to an engine seat's Kroxa and loses 3 life; AI2 and AI3, empty-handed, lose 3 each.");

  // 401a — Hakbal of the Surging Soul: attacking with a Forest in hand, the
  // human puts no land and draws a card instead.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Forest'], battlefield: ['Hakbal of the Surging Soul'], library: Array(8).fill('Island') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  await t.act('attack("Hakbal of the Surging Soul","ai")');
  await t.progress(`s.pendingResolutionChoice?.kind==='cards'&&/Hakbal/.test(s.pendingResolutionChoice.sourceCardName||'')`, "Hakbal's land question");
  await shot('401-hakbal-question');
  await t.act('resolutionChoice([])');
  await t.progress(`!s.stack.length&&!p&&s.playerHand.length===2`, 'the card drawn');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerHand.some(c => c.name === 'Forest') && !s.playerBattlefield.some(c => c.name === 'Forest'), 'the Forest kept in hand');
  console.log('PASS 401a: Hakbal of the Surging Soul — the human puts no land and draws a card instead.');

  // 401b — Kastral, the Windcrested: its combat damage; the human chooses the
  // first mode and puts the Birds of Paradise from their graveyard with a
  // finality counter.
  await t.act('holdAi(true)');
  await t.load({ hand: [], graveyard: ['Birds of Paradise'], battlefield: [{ name: 'Kastral, the Windcrested', attacking: true, tapped: true }], library: Array(8).fill('Island') },
    { phase: 'declareBlockers', blocksDeclared: true, ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate('window.__chuckle.do.combat();');
  await t.progress(`p?.kind==='modalChoice'||!!document.querySelector('[role="dialog"]')`, "Kastral's modes");
  await t.act('chooseModes(0)');
  await t.progress(`s.pendingResolutionChoice?.kind==='cards'&&/Kastral/.test(s.pendingResolutionChoice.sourceCardName||'')`, 'the Bird question');
  await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([q.cards.find(c=>c.name==='Birds of Paradise').instanceId]);return true;`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Birds of Paradise')`, 'the Bird put');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Birds of Paradise').counters?.finality, 1, 'a finality counter');
  await shot('401-kastral');
  console.log('PASS 401b: Kastral, the Windcrested — the human chooses the put and returns their Birds of Paradise with a finality counter.');

  // 402a — Professor Onyx: the human's −8; AI, holding three cards, discards
  // one and then pays 3 life six times; AI2 and AI3, empty-handed, lose 21.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Professor Onyx', counters: { loyalty: 8 } }], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [], hand: ['Hill Giant', 'Lightning Bolt', 'Island'] } });
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>/Repeat this process/i.test(b.textContent));if(!b)throw Error('no −8 ability');b.click();return true;}if(!window.__chuckle.state.stack.length)window.__chuckle.do.activate("Professor Onyx");return !!window.__chuckle.state.stack.length;`, 8000, "Onyx's −8");
  await t.progress(`!s.stack.length&&!p&&s.ai2Life===19`, 'the seven rounds');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiHand.length, s.aiLife, s.ai2Life, s.ai3Life], [2, 22, 19, 19], 'AI discards once and pays 18 life; AI2 and AI3 lose 21');
  await shot('402-professor-onyx');
  console.log("PASS 402a: Professor Onyx — the human's −8: AI discards one card and loses 18 life, AI2 and AI3 lose 21.");

  // 402b — Rakdos, Patron of Chaos: an engine seat's end step; the human,
  // targeted, sacrifices their Grizzly Bears and Hill Giant (keeping Serra
  // Angel) rather than let AI draw two cards.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Grizzly Bears', 'Hill Giant', 'Serra Angel', 'Island'], library: Array(8).fill('Island') },
    { phase: 'main2', activePlayer: 'ai', priority: 'ai', ai: { ...t.base.ai, battlefield: ['Rakdos, Patron of Chaos'], hand: [] } });
  await t.cdp.evaluate(`window.__chuckle.do.aiActions('ai',[{type:'PASS_PHASE'}]);return true;`);
  await t.act('holdAi(false)');
  // The human passes in the engine seat's second main phase; the end step brings the offer.
  await t.progress(`(s.pendingResolutionChoice?.who==='player'&&/Rakdos/.test(s.pendingResolutionChoice.sourceCardName||''))||(s.priorityPlayer==='player'&&!p&&!s.stack.length&&(window.__chuckle.do.pass(),false))`, "Rakdos's offer");
  await t.act('holdAi(true)');
  s = await t.raw();
  assert.deepEqual(s.pendingResolutionChoice.labels, ['Sacrifice two nonland, nontoken permanents', 'Decline (they draw two cards)'], 'the offer');
  await shot('402-rakdos-offer');
  await t.act('resolutionChoice(0)');
  await t.progress(`s.pendingResolutionChoice?.kind==='cards'`, 'the two permanents');
  await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice(q.cards.filter(c=>c.name==='Grizzly Bears'||c.name==='Hill Giant').map(c=>c.instanceId));return true;`);
  await t.progress(`s.playerGraveyard.some(c=>c.name==='Hill Giant')&&s.playerGraveyard.some(c=>c.name==='Grizzly Bears')`, 'the sacrifice');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.some(c => c.name === 'Island') && s.playerBattlefield.some(c => c.name === 'Serra Angel'), 'the Serra Angel and Island stay');
  assert.equal(s.aiHand.length, 0, 'AI drew nothing');
  console.log("PASS 402b: Rakdos, Patron of Chaos — targeted at an engine seat's end step, the human picks their Grizzly Bears and Hill Giant to sacrifice and AI draws nothing.");

  // 403a — Athreos, God of Passage: the human Bolts their own Grizzly Bears;
  // AI, the opponent they target at 12 life, won't pay 3 life, so the Bears
  // return to the human's hand.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: ['Athreos, God of Passage', 'Grizzly Bears'], mana: { R: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [], life: 12 } });
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`p?.kind==='zoneTarget'&&/Athreos/.test(p.card||'')`, "Athreos's target opponent");
  await t.act('zoneTarget("AI")');
  await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Grizzly Bears')`, 'the Bears returned');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiLife, 12, 'AI paid no life');
  await shot('403-athreos');
  console.log("PASS 403a: Athreos, God of Passage — the human's Grizzly Bears die, AI at 12 life won't pay 3, and the Bears return to the human's hand.");

  // 403b — Meathook Massacre II: the human Bolts AI's Grizzly Bears; AI at
  // 12 life won't pay 3 life, so the Bears come back under the human's
  // control with a finality counter.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: ['Meathook Massacre II'], mana: { R: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'], life: 12 } });
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('Grizzly Bears', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')`, 'the Bears taken');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Grizzly Bears').counters?.finality, 1, 'a finality counter');
  assert.equal(s.aiLife, 12, 'AI paid no life');
  await shot('403-meathook-massacre-ii');
  console.log("PASS 403b: Meathook Massacre II — AI's Grizzly Bears die and, unpaid for, return under the human's control with a finality counter.");

  // 404a — Nibelheim Aflame: the human's Hill Giant deals 3 damage to each
  // other creature — AI's Grizzly Bears die — and to no player.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Nibelheim Aflame'], battlefield: ['Hill Giant'], mana: { R: 2, C: 2 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'] } });
  await t.act("cast('Nibelheim Aflame')");
  await t.aimAt('Hill Giant', 'player');
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Grizzly Bears')`, 'the sweep');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerLife, s.aiLife, s.ai2Life, s.ai3Life], [40, 40, 40, 40], 'no player is dealt damage');
  assert.ok(s.playerBattlefield.some(c => c.name === 'Hill Giant'), 'the Hill Giant stays');
  await shot('404-nibelheim-aflame');
  console.log("PASS 404a: Nibelheim Aflame — the human's Hill Giant deals 3 damage to each other creature, AI's Grizzly Bears die, and no player is dealt damage.");

  // 404b — Witch's Oven: the human sacrifices their Serra Angel, toughness 4,
  // and makes two Food tokens.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ["Witch's Oven", 'Serra Angel', 'Grizzly Bears'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityCost'||p?.kind==='castCost')return true;if(!window.__chuckle.state.stack.length)window.__chuckle.do.activate("Witch's Oven");return !!window.__chuckle.state.stack.length;`, 8000, "the Oven's cost");
  if ((await t.prompt())?.kind) await t.act('payCost("Serra Angel")');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.isToken&&/Food/.test(c.name+' '+c.typeLine)).length===2`, 'two Foods');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Serra Angel') && s.playerBattlefield.some(c => c.name === 'Grizzly Bears'), 'the Angel sacrificed, the Bears kept');
  await shot('404-witchs-oven');
  console.log("PASS 404b: Witch's Oven — the human sacrifices their Serra Angel and makes two Food tokens.");

  // 405a — Semblance Anvil: the human imprints their Grizzly Bears, then
  // casts Hill Giant for {2} less.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Semblance Anvil', 'Grizzly Bears', 'Hill Giant'], battlefield: [], mana: { R: 5 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Semblance Anvil')");
  await t.progress(`s.pendingResolutionChoice?.kind==='cards'&&/Semblance Anvil/.test(s.pendingResolutionChoice.sourceCardName||'')`, "the Anvil's imprint");
  await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([q.cards.find(c=>c.name==='Grizzly Bears').instanceId]);return true;`);
  await t.progress(`!s.stack.length&&!p&&s.playerExile.some(c=>c.name==='Grizzly Bears')`, 'the Bears imprinted');
  await t.act("cast('Hill Giant')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant')`, 'the Giant cast');
  s = await t.raw(); t.noFallback(s);
  // Five red: three for the Anvil, two for the Giant's {3}{R} less {2}.
  assert.equal(Object.values(s.playerManaPool || {}).reduce((n, v) => n + (Number(v) || 0), 0), 0, 'the pool is spent');
  await shot('405-semblance-anvil');
  console.log("PASS 405a: Semblance Anvil — the human imprints their Grizzly Bears and casts Hill Giant for {2} less.");

  // 405b — Ugin's Labyrinth: the human plays it, imprints Ulamog's Crusher,
  // and returns the Crusher to their hand.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Ugin's Labyrinth", "Ulamog's Crusher", 'Serra Angel'], battlefield: [], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`playLand("Ugin's Labyrinth")`);
  await t.progress(`s.pendingResolutionChoice?.kind==='cards'&&/Labyrinth/.test(s.pendingResolutionChoice.sourceCardName||'')`, "the Labyrinth's imprint");
  s = await t.raw();
  assert.deepEqual(s.pendingResolutionChoice.cards.map(c => c.name), ["Ulamog's Crusher"], 'only the colorless 7-drop is offered');
  await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([q.cards[0].instanceId]);return true;`);
  await t.progress(`!s.stack.length&&!p&&s.playerExile.some(c=>c.name==="Ulamog's Crusher")`, 'the Crusher imprinted');
  s = await t.raw();
  assert.equal(s.playerBattlefield.find(c => c.name === "Ugin's Labyrinth").imprintedName, "Ulamog's Crusher", 'the imprint is stamped');
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>/Return the exiled card/i.test(b.textContent));if(!b)throw Error('no return ability');b.click();return true;}if(!window.__chuckle.state.stack.length)window.__chuckle.do.activate("Ugin's Labyrinth");return !!window.__chuckle.state.stack.length||window.__chuckle.state.playerHand.some(c=>c.name==="Ulamog's Crusher");`, 8000, "the Labyrinth's return");
  await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==="Ulamog's Crusher")`, 'the Crusher returned');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === "Ugin's Labyrinth").imprintedName, undefined, 'nothing imprinted now');
  await shot('405-ugins-labyrinth');
  console.log("PASS 405b: Ugin's Labyrinth — the human imprints Ulamog's Crusher and returns it to their hand.");

  // 406a — Ultima, Origin of Oblivion: the human attacks and puts a blight
  // counter on AI's Mountain, which then taps for {C} only.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Ultima, Origin of Oblivion'], library: Array(8).fill('Island') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: ['Mountain'] } });
  await t.act('attack("Ultima, Origin of Oblivion","ai")');
  await t.aimAt('Mountain', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiBattlefield.some(c=>c.name==='Mountain'&&c.counters?.blight===1)`, 'the blight counter');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.aiBattlefield.find(c => c.name === 'Mountain').counterTypeGrants, { blight: { blight: true } }, 'the land keeps the blight grant');
  await shot('406-ultima');
  console.log("PASS 406a: Ultima, Origin of Oblivion — the human's attack puts a blight counter on AI's Mountain, its land types and abilities gone.");

  // 406b — Eluge, the Shoreless Sea: the human casts it and floods their
  // Forest, which becomes an Island as well.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Eluge, the Shoreless Sea'], battlefield: ['Forest', 'Island'], mana: { U: 4 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Eluge, the Shoreless Sea')");
  await t.aimAt('Forest', 'player');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Forest'&&c.counters?.flood===1)`, 'the flood counter');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerBattlefield.find(c => c.name === 'Forest').counterTypeGrants, { flood: { addType: 'Island' } }, 'the Forest is an Island while flooded');
  await shot('406-eluge');
  console.log("PASS 406b: Eluge, the Shoreless Sea — the human floods their Forest, an Island too while the counter stays.");

  // 407a — Kari Zev's Expertise: the human steals AI's tapped Serra Angel,
  // untapped and hasted, then casts Grizzly Bears for free.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Kari Zev's Expertise", 'Grizzly Bears'], battlefield: [], mana: { R: 3 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [{ name: 'Serra Angel', tapped: true }] } });
  await t.act(`cast("Kari Zev's Expertise")`);
  await t.aimAt('Serra Angel', 'ai');
  await t.progress(`p?.kind==='resolutionCast'`, 'the free cast window');
  assert.deepEqual((await t.prompt()).cards, ['Grizzly Bears'], 'the Bears fit mana value 2');
  await t.act('chooseModes(0)');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')`, 'the Bears cast');
  s = await t.raw(); t.noFallback(s);
  { const angel = s.playerBattlefield.find(c => c.name === 'Serra Angel');
    assert.ok(angel && !angel.tapped, 'the Angel stolen and untapped'); }
  await shot('407-kari-zevs-expertise');
  console.log("PASS 407a: Kari Zev's Expertise — the human steals AI's Serra Angel untapped, then casts Grizzly Bears for free.");

  // 407b — Baral's Expertise: the human returns AI's Grizzly Bears and Hill
  // Giant to AI's hand, then casts their own Hill Giant for free.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Baral's Expertise", 'Hill Giant'], battlefield: [], mana: { U: 5 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears', 'Hill Giant'], hand: [] } });
  await t.act(`cast("Baral's Expertise")`);
  await t.progress(`p?.kind==='zoneTarget'||p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, 'the targets');
  if ((await t.prompt())?.kind === 'zoneTarget') await t.act('zoneTargets("Grizzly Bears","Hill Giant")');
  else {
    await t.act('target("Grizzly Bears","ai")');
    await t.progress(`p?.kind==='targeting'&&p.selected===1`, 'the second target');
    await t.act('target("Hill Giant","ai")');
    await t.progress(`p?.kind==='targeting'&&p.selected===2||s.stack.length`, 'the third target');
    if ((await t.prompt())?.kind === 'targeting') await t.act('finishTargets()');
  }
  await t.progress(`p?.kind==='resolutionCast'`, 'the free cast window');
  await t.act('chooseModes(0)');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant')`, 'the Giant cast');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.aiHand.map(c => c.name).sort(), ['Grizzly Bears', 'Hill Giant'], "both back in AI's hand");
  await shot('407-barals-expertise');
  console.log("PASS 407b: Baral's Expertise — the human returns AI's Grizzly Bears and Hill Giant, then casts their Hill Giant for free.");

  // 408a — Reveillark: the human Bolts their own Reveillark, and its leave
  // trigger returns their Grizzly Bears and Ornithopter (not the Hill Giant).
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: ['Reveillark'], graveyard: ['Grizzly Bears', 'Ornithopter', 'Hill Giant'], mana: { R: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('Reveillark', 'player');
  await t.progress(`p?.kind==='zoneTarget'&&/Reveillark/.test(p.card||'')`, "Reveillark's targets");
  assert.deepEqual([...(await t.prompt()).candidates].sort(), ['Grizzly Bears', 'Ornithopter'], 'only the power-2 creatures are offered');
  await t.act('zoneTargets("Grizzly Bears","Ornithopter")');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')&&s.playerBattlefield.some(c=>c.name==='Ornithopter')`, 'the two returned');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Hill Giant'), 'the Hill Giant stays');
  await shot('408-reveillark');
  console.log("PASS 408a: Reveillark — Bolted, it returns the human's Grizzly Bears and Ornithopter, the Hill Giant not offered.");

  // 408b — Marang River Regent: the human casts it and returns AI's Serra
  // Angel and Hill Giant to AI's hand.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Marang River Regent // Coil and Catch'], battlefield: [], mana: { U: 6 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Serra Angel', 'Hill Giant', 'Island'], hand: [] } });
  await t.act(`cast("Marang River Regent // Coil and Catch")`);
  // The creature face, not the adventure.
  await t.progress(`(p?.kind==='faceChoice'&&(window.__chuckle.do.chooseFace(0),false))||(p?.kind==='zoneTarget'&&/Marang/.test(p.card||''))`, "the Regent's targets");
  await t.act('zoneTargets("Serra Angel","Hill Giant")');
  await t.progress(`!s.stack.length&&!p&&s.aiHand.length===2`, 'the two bounced');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.some(c => /Marang/.test(c.name)) && s.aiBattlefield.some(c => c.name === 'Island'), 'the Regent and the Island stay');
  await shot('408-marang-river-regent');
  console.log("PASS 408b: Marang River Regent — the human's Regent returns AI's Serra Angel and Hill Giant to AI's hand.");

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
