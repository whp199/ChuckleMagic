#!/usr/bin/env node
// Drives the real human ability/cost/priority UI against an isolated dev browser.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const corpus = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json', import.meta.url), 'utf8'));
const spec = JSON.parse(await readFile(new URL('../scenarios/osgir-pod.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', debug_capture: 'true', priority_stops: JSON.stringify({ mode: 'full' }) };
for (const card of corpus.cards) storage[`scryfall_card_v3_${card.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`] = JSON.stringify({ ...card, imageUrl: null });
const cdp = await connect();
try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(spec)});`);
  await cdp.until(`return window.__chuckle?.state?.priorityPlayer === 'player';`, 10000, 'human priority');
  await cdp.evaluate(`window.__chuckle.do.activate('Osgir, the Reconstructor');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind === 'abilityPicker';`, 5000, 'Osgir ability picker');
  const button = await cdp.evaluate(`return [...document.querySelectorAll('button')].filter(b => b.id.startsWith('btn-ability-')).map(b => ({id:b.id,text:b.innerText}));`);
  const choice = button.find(b => b.text.includes('copies of the exiled card'));
  assert.ok(choice, 'Osgir copy ability is visible');
  await cdp.evaluate(`document.getElementById(${JSON.stringify(choice.id)}).click();`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind === 'abilityCost';`, 5000, 'graveyard cost picker');
  const prompt = await cdp.evaluate(`return window.__chuckle.do.prompt();`);
  assert.deepEqual(prompt.candidates, ['Solemn Simulacrum']);
  await cdp.evaluate(`window.__chuckle.do.payCost('Solemn Simulacrum');`);
  await cdp.until(`return window.__chuckle.state.playerExile.some(c => c.name === 'Solemn Simulacrum');`, 5000, 'exile cost paid');
  const payment = await cdp.evaluate(`const s=window.__chuckle.state;return {mana:s.playerManaPool.C,source:s.playerBattlefield.find(c=>c.name==='Osgir, the Reconstructor'),stack:s.stack};`);
  assert.equal(payment.mana, 0);
  assert.equal(payment.source.tapped, true);
  assert.equal(payment.stack.at(-1).xValue, 4);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.filter(c => c.isToken && c.name === 'Solemn Simulacrum').length === 2;`, 20000, 'two artifact copies');
  const result = await cdp.evaluate(`const s=window.__chuckle.state;return {tokens:s.playerBattlefield.filter(c=>c.isToken),exile:s.playerExile,log:s.logHistory,prompt:window.__chuckle.do.prompt()};`);
  assert.ok(result.tokens.every(c => c.cmc === 4 && c.manaCost === '{4}'));
  assert.ok(!result.log.some(l => l.startsWith('Judge:')));
  const output = process.argv[2] || '/tmp/precon-ui.json';
  await writeFile(output, JSON.stringify(result, null, 2) + '\n');
  console.log(`PASS: Osgir UI selected/exiled Solemn, paid X=4, and created two copies. ${output}`);

  const vrondiss = JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json', import.meta.url), 'utf8'));
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(vrondiss)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Component Pouch');`, 10000, 'Vrondiss scenario');
  await cdp.evaluate(`window.__chuckle.do.activate('Component Pouch');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind === 'abilityPicker';`, 5000, 'Pouch ability picker');
  const rollButton = await cdp.evaluate(`return [...document.querySelectorAll('button')].find(b => b.id.startsWith('btn-ability-') && b.innerText.includes('Roll a d20'))?.id;`);
  assert.ok(rollButton);
  await cdp.evaluate(`document.getElementById(${JSON.stringify(rollButton)}).click();`);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind === 'mayGate';`, 20000, 'Vrondiss self-damage choice');
  assert.match((await cdp.evaluate(`return window.__chuckle.do.prompt();`)).effect, /deal 1 damage/);
  await cdp.evaluate(`window.__chuckle.do.chooseModes(0);`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Vrondiss, Rage of Ancients')?.damageMarked===1;`, 5000, 'self-damage');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind === 'mayGate';`, 20000, 'enrage token choice');
  assert.match((await cdp.evaluate(`return window.__chuckle.do.prompt();`)).effect, /create a 5\/4/);
  await cdp.evaluate(`window.__chuckle.do.chooseModes(0);`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.isToken && c.typeLine.includes('Dragon Spirit'));`, 5000, 'Dragon Spirit');
  const vrondissResult = await cdp.evaluate(`const s=window.__chuckle.state;return {token:s.playerBattlefield.find(c=>c.isToken),life:s.playerLife,log:s.logHistory};`);
  assert.deepEqual(vrondissResult.token.colors, ['R', 'G']);
  assert.equal(vrondissResult.token.rulesText, 'When this token deals damage, sacrifice it.');
  assert.equal(vrondissResult.life, 40);
  await writeFile('/tmp/vrondiss-ui.json', JSON.stringify(vrondissResult, null, 2) + '\n');
  console.log('PASS: Vrondiss UI offered both choices and created the printed Dragon Spirit after a die roll.');

  const combat = { ...vrondiss, name: 'atarka-priority-pod', phase: 'declareAttackers',
    player: { battlefield: ['Atarka, World Render', 'Dragonborn Champion'],
      library: ['Mountain', 'Forest', 'Mountain', 'Forest'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(combat)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Atarka, World Render');`, 10000, 'Atarka combat');
  await cdp.evaluate(`window.__chuckle.do.attack('Atarka, World Render', 'ai3');`);
  await cdp.until(`const s=window.__chuckle.state; if(s.currentPhase==='declareBlockers') return true; if(s.priorityPlayer==='player') window.__chuckle.do.pass(); return false;`, 20000, 'declare blockers');
  await cdp.until(`return window.__chuckle.state.blocksDeclared;`, 10000, 'AI blocks declared');
  const damageButton = await cdp.evaluate(`return !!document.querySelector('[data-cm-combat-primary=passToDamage] .combat-bar__btn--primary,[data-cm-combat-primary=resolveDamage] .combat-bar__btn--primary');`);
  assert.ok(damageButton);
  await cdp.evaluate(`const b=document.querySelector('[data-cm-combat-primary=passToDamage] .combat-bar__btn--primary,[data-cm-combat-primary=resolveDamage] .combat-bar__btn--primary'); b.click();`);
  await cdp.until(`return !!window.__chuckle.state.pendingCombatDamage;`, 10000, 'first-strike priority window');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Life;`), 34);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerHand.length===1;`, 20000, 'first damage draw');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Life;`), 34);
  await cdp.until(`const s=window.__chuckle.state; if(!s.pendingCombatDamage) return true; if(s.priorityPlayer==='player') window.__chuckle.do.pass(); return false;`, 20000, 'regular combat damage');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Life;`), 28);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerHand.length===2;`, 20000, 'second damage draw');
  console.log('PASS: Atarka dealt first-strike damage, Champion drew before regular damage, then Atarka hit and Champion drew again.');

  const manaSpec = { ...vrondiss, name: 'pouch-mana-pod',
    player: { battlefield: [{ name: 'Component Pouch', counters: { component: 1 } }], library: ['Forest', 'Forest'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(manaSpec)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield[0]?.name==='Component Pouch';`, 10000, 'Pouch mana scenario');
  await cdp.evaluate(`window.__chuckle.do.activate('Component Pouch');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='abilityPicker';`, 5000, 'Pouch mana ability picker');
  const manaButton = await cdp.evaluate(`return [...document.querySelectorAll('button')].find(b=>b.id.startsWith('btn-ability-') && b.innerText.includes('different colors'))?.id;`);
  assert.ok(manaButton);
  await cdp.evaluate(`document.getElementById(${JSON.stringify(manaButton)}).click();`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='manaColor';`, 5000, 'different colors picker');
  const choices = await cdp.evaluate(`return [...document.querySelectorAll('button')].filter(b=>b.title.startsWith('1 {') && b.title.includes(' + 1 {')).map(b=>b.innerText);`);
  assert.equal(choices.length, 10);
  await cdp.evaluate(`window.__chuckle.do.chooseColor('RG');`);
  await cdp.until(`return window.__chuckle.state.playerManaPool.R===1 && window.__chuckle.state.playerManaPool.G===1;`, 5000, 'two mana produced');
  const pouchPayment = await cdp.evaluate(`const s=window.__chuckle.state;return {card:s.playerBattlefield[0],stack:s.stack};`);
  assert.equal(pouchPayment.card.counters.component, 0);
  assert.equal(pouchPayment.card.tapped, true);
  assert.equal(pouchPayment.stack.length, 0);
  console.log('PASS: Component Pouch UI offered ten legal color pairs and paid the counter/tap cost for RG.');

  const searchSpec = { ...vrondiss, name: 'pilgrims-eye-search-pod', player: {
    hand: ["Pilgrim's Eye"], mana: { C: 3 }, library: ['Forest', 'Island', 'Sol Ring', 'Command Tower']
  } };
  for (const accept of [false, true]) {
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(searchSpec)});`);
    await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==="Pilgrim's Eye");`, 10000, 'Eye search scenario');
    const before = await cdp.evaluate(`return window.__chuckle.state.playerLibrary.map(c=>c.instanceId);`);
    await cdp.evaluate(`window.__chuckle.do.cast("Pilgrim's Eye");`);
    await cdp.until(`if(document.querySelector('[aria-label="Optional library search"]')) return true; const s=window.__chuckle.state; if(s.stack.length && s.priorityPlayer==='player') window.__chuckle.do.pass(); return false;`, 20000, 'optional search decision');
    assert.equal(await cdp.evaluate(`return document.body.innerText.includes('Fail to Find (Shuffle Only)');`), false);
    await cdp.evaluate(`const label=${JSON.stringify(accept ? 'Search library' : 'Decline search')}; [...document.querySelectorAll('button')].find(b=>b.innerText===label).click();`);
    if (accept) {
      await cdp.until(`return document.body.innerText.includes('Fail to Find (Shuffle Only)');`, 5000, 'search opened');
      await cdp.evaluate(`document.querySelector('[data-search-card="Forest"]').click();`);
      await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.includes('Confirm')); b.click();`);
      await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Forest');`, 5000, 'Forest found');
      assert.ok(await cdp.evaluate(`return window.__chuckle.state.logHistory.some(l=>l.includes('reveals "Forest"'));`));
    } else {
      await cdp.until(`return !window.__chuckle.state.isSearchingLibrary;`, 5000, 'search declined');
      assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.playerLibrary.map(c=>c.instanceId);`), before);
    }
  }
  console.log('PASS: Pilgrim’s Eye UI asks before exposing the library; decline preserves order and searching reveals the chosen basic land.');

  const protectionSpec = { ...vrondiss, name: 'praetor-protection-pod',
    player: { hand: ['Swords to Plowshares'], mana: { W: 1 }, library: ['Forest', 'Island'] },
    ai3: { battlefield: ['Vexilus Praetor', { name: 'Inquisitor Greyfax', isCommander: true }], library: ['Forest', 'Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(protectionSpec)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Swords to Plowshares');`, 10000, 'Praetor scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Swords to Plowshares');`);
  await cdp.until(`return !!window.__chuckle.do.prompt();`, 5000, 'removal target picker');
  await cdp.evaluate(`window.__chuckle.do.target('Inquisitor Greyfax', 'ai3');`);
  assert.ok(await cdp.evaluate(`return window.__chuckle.state.playerHand.some(c=>c.name==='Swords to Plowshares') && window.__chuckle.state.stack.length===0;`));
  await cdp.evaluate(`window.__chuckle.do.target('Vexilus Praetor', 'ai3');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Swords to Plowshares');`, 5000, 'legal Praetor target');
  console.log('PASS: Praetor UI rejects removal aimed at its protected commander and accepts the unprotected Praetor.');

  const titanSpec = { ...vrondiss, name: 'sun-titan-return-pod', player: {
    hand: ['Sun Titan'], mana: { W: 2, C: 4 }, graveyard: ['Sol Ring', 'Solemn Simulacrum', 'Chaos Warp'],
    library: ['Forest', 'Island']
  } };
  for (const accept of [false, true]) {
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(titanSpec)});`);
    await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Sun Titan');`, 10000, 'Sun Titan scenario');
    await cdp.evaluate(`window.__chuckle.do.cast('Sun Titan');`);
    await cdp.until(`const s=window.__chuckle.state; if(s.pendingCardPick) return true; if(s.stack.length && s.priorityPlayer==='player') window.__chuckle.do.pass(); return false;`, 20000, 'Sun Titan graveyard choice');
    const request = await cdp.evaluate(`return window.__chuckle.state.pendingCardPick;`);
    assert.equal(request.min, 0);
    const names = await cdp.evaluate(`const s=window.__chuckle.state; return s.playerGraveyard.filter(c=>s.pendingCardPick.candidateIds.includes(c.instanceId)).map(c=>c.name);`);
    assert.deepEqual(names, ['Sol Ring']);
    await cdp.evaluate(accept ? `window.__chuckle.do.pickCards('Sol Ring');` : `window.__chuckle.do.declinePick();`);
    await cdp.until(`return !window.__chuckle.state.pendingCardPick;`, 5000, 'Sun Titan choice completed');
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Sol Ring');`), accept);
  }
  console.log('PASS: Sun Titan UI offers only eligible graveyard permanents and supports both declining and returning Sol Ring.');

  const crankSpec = { ...vrondiss, name: 'mindcrank-life-payment-pod',
    player: { battlefield: ['Arco-Flagellant'], library: ['Forest', 'Island', 'Mountain', 'Swamp', 'Plains'] },
    ai3: { battlefield: ['Mindcrank'], library: ['Forest', 'Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(crankSpec)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Arco-Flagellant');`, 10000, 'Arco life payment scenario');
  await cdp.evaluate(`window.__chuckle.do.activate('Arco-Flagellant');`);
  await cdp.until(`return window.__chuckle.state.stack.length===2;`, 5000, 'Mindcrank stacks above paid ability');
  const paidLife = await cdp.evaluate(`const s=window.__chuckle.state; return {life:s.playerLife, lost:s.lifeLostThisTurn.player, top:s.stack.at(-1).card.originalCard.name};`);
  assert.deepEqual(paidLife, {life:37,lost:3,top:'Mindcrank'});
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerGraveyard.length===3;`, 20000, 'Mindcrank mills life payer');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Graveyard.length;`), 0);
  console.log('PASS: Arco UI pays three life, then the opposing Mindcrank mills three cards from the payer’s library.');

  const flameSpec = { ...vrondiss, name: 'spit-flame-graveyard-pod',
    player: { hand: ['Spit Flame', 'Vrondiss, Rage of Ancients'], mana: { C: 5, R: 10, G: 1 }, library: ['Forest', 'Island'] },
    ai3: { battlefield: ['Sun Titan'], library: ['Forest', 'Island'] } };
  for (const accept of [false, true]) {
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(flameSpec)});`);
    await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Spit Flame');`, 10000, 'Spit Flame scenario');
    await cdp.evaluate(`window.__chuckle.do.cast('Spit Flame');`);
    await cdp.until(`return !!window.__chuckle.do.prompt();`, 5000, 'Spit Flame creature target');
    await cdp.evaluate(`window.__chuckle.do.target('Sun Titan','ai3');`);
    await cdp.until(`return window.__chuckle.state.stack.length>0;`, 5000, 'Spit Flame cast');
    await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
    await cdp.until(`return window.__chuckle.state.playerGraveyard.some(c=>c.name==='Spit Flame');`, 20000, 'Spit Flame resolved');
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Battlefield.find(c=>c.name==='Sun Titan').damageMarked;`), 4);
    await cdp.evaluate(`window.__chuckle.do.cast('Vrondiss, Rage of Ancients');`);
    await cdp.until(`const s=window.__chuckle.state; if(window.__chuckle.do.prompt()?.kind==='payGate') return true; if(s.stack.length && s.priorityPlayer==='player') window.__chuckle.do.pass(); return false;`, 20000, 'Spit Flame graveyard payment');
    const redBefore = await cdp.evaluate(`return window.__chuckle.state.playerManaPool.R;`);
    await cdp.evaluate(`window.__chuckle.do.chooseModes(${accept ? 0 : 1});`);
    await cdp.until(`return !window.__chuckle.do.prompt();`, 5000, 'Spit Flame choice complete');
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerHand.some(c=>c.name==='Spit Flame');`), accept);
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerManaPool.R;`), redBefore - (accept ? 1 : 0));
  }
  console.log('PASS: Spit Flame UI deals four to the chosen creature, then offers paying red mana or declining its graveyard return.');

  const landscapeSpec = { ...vrondiss, name: 'myriad-landscape-search-pod',
    player: { battlefield: ['Myriad Landscape'], mana: { C: 2 }, library: ['Forest', 'Mountain', 'Forest', 'Sol Ring'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(landscapeSpec)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Myriad Landscape');`, 10000, 'Landscape scenario');
  await cdp.evaluate(`window.__chuckle.do.activate('Myriad Landscape');`);
  await cdp.until(`const s=window.__chuckle.state; if(s.isSearchingLibrary) return true; if(s.stack.length && s.priorityPlayer==='player') window.__chuckle.do.pass(); return false;`, 20000, 'Myriad search');
  await cdp.evaluate(`document.querySelector('[data-search-card="Forest"]').click();`);
  await cdp.until(`return !document.querySelector('[data-search-card="Mountain"]');`, 5000, 'only matching basic type remains');
  await cdp.evaluate(`document.querySelector('[data-search-card="Forest"]').click();`);
  await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.innerText.includes('Confirm Selection')).click();`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.length===2;`, 5000, 'Myriad found two Forests');
  assert.ok(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.every(c=>c.name==='Forest'&&c.tapped);`));
  console.log('PASS: Myriad Landscape UI sacrifices the land, pays two mana, and restricts the second basic to a shared land type.');

  for (const name of ['Drownyard Temple', 'Death Tyrant']) {
    const graveSpec = { ...vrondiss, name: 'graveyard-activation-pod',
      player: { graveyard: [name], mana: name === 'Death Tyrant' ? { C: 5, B: 1 } : { C: 3 }, library: ['Forest', 'Island'] } };
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(graveSpec)});`);
    await cdp.until(`return window.__chuckle.state.playerGraveyard.some(c=>c.name===${JSON.stringify(name)});`, 10000, 'graveyard activation scenario');
    await cdp.evaluate(`window.__chuckle.do.openZone('graveyard');`);
    await cdp.until(`return !!document.querySelector('[data-zone-activate="${name}"]');`, 5000, 'graveyard activate button');
    await cdp.evaluate(`document.querySelector('[data-zone-activate="${name}"]').click();`);
    await cdp.until(`return window.__chuckle.state.stack.length===1;`, 5000, 'graveyard ability on stack');
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerGraveyard.length;`), 1);
    assert.equal(await cdp.evaluate(`return Object.values(window.__chuckle.state.playerManaPool).reduce((a,b)=>a+b,0);`), 0);
    await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
    await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name===${JSON.stringify(name)}&&c.tapped);`, 20000, 'graveyard return tapped');
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerGraveyard.length;`), 0);
  }
  console.log('PASS: Graveyard browser activates Death Tyrant and Drownyard Temple, pays their costs, and returns them tapped after priority.');

  const goadSpec = { ...vrondiss, name: 'vengeful-ancestor-goad-pod',
    player: { hand: ['Vengeful Ancestor'], mana: { C: 2, R: 2 }, library: ['Forest', 'Island'] },
    ai3: { battlefield: ['Sun Titan'], library: ['Forest', 'Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(goadSpec)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Vengeful Ancestor');`, 10000, 'goad scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Vengeful Ancestor');`);
  await cdp.until(`return window.__chuckle.state.stack.length>0;`, 5000, 'Ancestor cast');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return !!window.__chuckle.do.prompt();`, 20000, 'Ancestor trigger target');
  await cdp.evaluate(`window.__chuckle.do.target('Sun Titan','ai3');`);
  await cdp.until(`return window.__chuckle.state.ai3Battlefield.find(c=>c.name==='Sun Titan')?.goads?.[0]?.controller==='player';`, 5000, 'target goaded');
  const attackSpec = { ...vrondiss, name: 'goaded-human-attack-pod', phase: 'declareAttackers',
    player: { battlefield: [{ name: 'Sun Titan', goads: [{ controller: 'ai2', expiresAt: 99999 }] }], library: ['Forest', 'Island'] },
    ai2: { battlefield: ['Daretti, Scrap Savant'], library: ['Forest', 'Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(attackSpec)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Sun Titan');`, 10000, 'goaded attack scenario');
  await cdp.evaluate(`window.__chuckle.do.mark('Sun Titan');`);
  await cdp.until(`return !!document.getElementById('btn-attack-target-ai3');`, 5000, 'goad attack choices');
  assert.equal(await cdp.evaluate(`return !!document.getElementById('btn-attack-target-ai2');`), false);
  assert.equal(await cdp.evaluate(`return [...document.querySelectorAll('button')].some(b=>b.id.startsWith('btn-attack-target-')&&b.innerText.includes('Daretti'));`), false);
  await cdp.evaluate(`document.getElementById('btn-attack-target-ai3').click();`);
  await cdp.evaluate(`window.__chuckle.do.confirmAttackers();`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Sun Titan')?.attackingPlayer==='ai3';`, 5000, 'goad attack declared');
  console.log('PASS: Vengeful Ancestor UI goads the chosen creature; the human attack picker requires another player while able.');

  const karazikarSpec = { ...vrondiss, name: 'karazikar-attack-target-pod', phase: 'declareAttackers',
    player: { battlefield: ['Karazikar, the Eye Tyrant', 'Anger'], library: ['Forest', 'Island'] },
    ai2: { battlefield: ['Sun Titan'], library: ['Forest', 'Island'] },
    ai3: { battlefield: ['Solemn Simulacrum'], library: ['Forest', 'Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(karazikarSpec)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Karazikar, the Eye Tyrant');`, 10000, 'Karazikar scenario');
  await cdp.evaluate(`window.__chuckle.do.attack('Anger','ai3');`);
  await cdp.until(`return window.__chuckle.state.stack.length===1;`, 5000, 'Karazikar player attack trigger');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return !!window.__chuckle.do.prompt();`, 20000, 'Karazikar target prompt');
  await cdp.evaluate(`window.__chuckle.do.target('Sun Titan','ai2');`);
  assert.equal(await cdp.evaluate(`return !!window.__chuckle.do.prompt();`), true);
  assert.equal(await cdp.evaluate(`return !!window.__chuckle.state.ai2Battlefield.find(c=>c.name==='Sun Titan').tapped;`), false);
  await cdp.evaluate(`window.__chuckle.do.target('Solemn Simulacrum','ai3');`);
  await cdp.until(`return window.__chuckle.state.ai3Battlefield.find(c=>c.name==='Solemn Simulacrum')?.goads?.[0]?.controller==='player';`, 5000, 'Karazikar taps and goads attacked player’s creature');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Battlefield.find(c=>c.name==='Solemn Simulacrum').tapped;`), true);
  console.log('PASS: Karazikar UI rejects a creature from an unattacked seat, then taps and goads the attacked player’s creature.');

  const monarchSpec = { ...vrondiss, name: 'skyline-despot-monarch-pod',
    player: { hand: ['Skyline Despot'], mana: { C: 5, R: 2 }, library: ['Forest', 'Island', 'Mountain'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(monarchSpec)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Skyline Despot');`, 10000, 'Despot scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Skyline Despot');`);
  await cdp.until(`return window.__chuckle.state.stack.length>0;`, 5000, 'Despot cast');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.monarch==='player' && !!document.querySelector('[data-monarch-seat="player"]');`, 20000, 'monarch badge');
  const monarchSave = await cdp.evaluate(`return window.__chuckle.do.save();`);
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...monarchSave, phase: 'upkeep' })});`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.originalCard?.name==='Skyline Despot');`, 10000, 'Despot upkeep trigger');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.isToken&&Number(c.power)===5&&c.typeLine.includes('Dragon'));`, 20000, 'monarch Dragon');
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...monarchSave, phase: 'end' })});`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.monarchAction?.kind==='draw');`, 10000, 'monarch end-step draw');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Forest');`, 20000, 'monarch draws Forest');
  console.log('PASS: Skyline Despot UI awards and displays the crown, makes its upkeep Dragon, and stacks the monarch’s end-step draw.');

  const desertSpec = { ...vrondiss, name: 'desert-end-combat-pod', phase: 'endCombat',
    player: { battlefield: ['Desert'], library: ['Forest', 'Island'] },
    ai2: { battlefield: ['Sun Titan'], library: ['Forest', 'Island'] },
    ai3: { battlefield: [{ name: 'Anger', attacking: 'player', damageMarked: 1 }], library: ['Forest', 'Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(desertSpec)});`);
  await cdp.until(`return window.__chuckle.state.currentPhase==='endCombat' && window.__chuckle.state.priorityPlayer==='player';`, 10000, 'Desert end of combat');
  await cdp.evaluate(`window.__chuckle.do.activate('Desert');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`, 5000, 'Desert attacker targeting');
  await cdp.evaluate(`window.__chuckle.do.target('Sun Titan','ai2');`);
  assert.equal(await cdp.evaluate(`return window.__chuckle.do.prompt()?.kind;`), 'targeting');
  await cdp.evaluate(`window.__chuckle.do.target('Anger','ai3');`);
  await cdp.until(`return window.__chuckle.state.stack.length===1;`, 5000, 'Desert damage on stack');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Desert').tapped;`), true);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.ai3Graveyard.some(c=>c.name==='Anger');`, 20000, 'Desert finishes damaged attacker');
  console.log('PASS: Desert UI activates during end of combat, rejects an idle creature, and finishes an attacker with marked damage.');

  const guiltSpec = { ...vrondiss, name: 'guiltfeeder-blocks-pod', phase: 'declareAttackers',
    player: { battlefield: ['Guiltfeeder'], library: ['Forest', 'Island'] },
    ai3: { graveyard: ['Forest', 'Island', 'Mountain'], library: ['Forest', 'Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(guiltSpec)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Guiltfeeder');`, 10000, 'Guiltfeeder combat');
  await cdp.evaluate(`window.__chuckle.do.attack('Guiltfeeder','ai3');`);
  await cdp.until(`const s=window.__chuckle.state; if(s.currentPhase==='declareBlockers') return true; if(s.priorityPlayer==='player') window.__chuckle.do.pass(); return false;`, 20000, 'Guiltfeeder declare blockers');
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.originalCard?.name==='Guiltfeeder');`, 10000, 'unblocked trigger before damage');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Life;`), 40);
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.currentPhase;`), 'declareBlockers');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.ai3Life===37;`, 20000, 'Guiltfeeder drain');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.currentPhase;`), 'declareBlockers');
  await cdp.evaluate(`const b=document.querySelector('[data-cm-combat-primary=passToDamage] .combat-bar__btn--primary,[data-cm-combat-primary=resolveDamage] .combat-bar__btn--primary'); b.click();`);
  await cdp.until(`return window.__chuckle.state.combatDamageComplete;`, 10000, 'Guiltfeeder zero-power combat damage');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Life;`), 37);
  console.log('PASS: Guiltfeeder UI stacks and resolves its unblocked trigger during declare blockers, before its zero combat damage.');

  const chaosSpec = { ...vrondiss, name: 'chaos-dragon-combat-pod', phase: 'beginCombat',
    player: { battlefield: ['Chaos Dragon'], library: ['Forest', 'Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(chaosSpec)});`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.originalCard?.name==='Chaos Dragon');`, 10000, 'Chaos Dragon beginning-of-combat trigger');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return !window.__chuckle.state.stack.length;`, 20000, 'all-player dice resolution');
  const chaosResult = await cdp.evaluate(`const s=window.__chuckle.state; return {logs:s.logHistory.filter(l=>l.startsWith('[Dice]')),forbidden:s.playerBattlefield[0].cantAttackSeats||[]};`);
  assert.equal(chaosResult.logs.length, 4);
  const rolls = chaosResult.logs.map(l=>Number(l.match(/: (\d+)\./)[1]));
  const high = Math.max(...rolls);
  const forbidden = ['player','ai','ai2','ai3'].filter((side,i)=>side!=='player' && rolls[i]===high);
  assert.deepEqual(chaosResult.forbidden, forbidden);
  const allowed = ['ai','ai2','ai3'].filter(side=>!forbidden.includes(side));
  await cdp.until(`const s=window.__chuckle.state; if(s.currentPhase==='declareAttackers') return true; if(s.priorityPlayer==='player') window.__chuckle.do.pass(); return false;`, 20000, 'Chaos Dragon attack choices');
  await cdp.evaluate(`window.__chuckle.do.mark('Chaos Dragon');`);
  if (allowed.length > 1) {
    await cdp.until(`return !!document.getElementById('btn-attack-target-${allowed[0]}');`, 5000, 'Chaos Dragon legal attack picker');
    for (const side of ['ai','ai2','ai3']) assert.equal(await cdp.evaluate(`return !!document.getElementById('btn-attack-target-${side}');`), allowed.includes(side));
  } else {
    const chosen = await cdp.evaluate(`const c=window.__chuckle.state.playerBattlefield[0];return {proposed:c.proposedAttack,defender:c.proposedDefender};`);
    if (allowed.length) assert.equal(chosen.defender, allowed[0]);
    else assert.ok(!chosen.proposed);
  }
  console.log('PASS: Chaos Dragon UI rolls for all four players, handles ties, and offers only legal attack destinations.');

  const cascadeSpec = { ...vrondiss, name: 'bituminous-cascade-pod',
    player: { hand: ['Bituminous Blast'], mana: { C: 3, B: 1, R: 1 },
      library: ['Forest', 'Skyline Despot', 'Sol Ring', 'Island'] },
    ai3: { battlefield: ['Sun Titan'], library: ['Forest', 'Island'] } };
  for (const accept of [false, true]) {
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(cascadeSpec)});`);
    await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Bituminous Blast');`, 10000, 'Bituminous Blast scenario');
    await cdp.evaluate(`window.__chuckle.do.cast('Bituminous Blast');`);
    await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`, 5000, 'Blast creature target');
    await cdp.evaluate(`window.__chuckle.do.target('Sun Titan','ai3');`);
    await cdp.until(`return window.__chuckle.state.stack.length===2;`, 5000, 'Blast and cascade on stack');
    await cdp.until(`const s=window.__chuckle.state; if(window.__chuckle.do.prompt()?.kind==='resolutionCast') return true; if(s.priorityPlayer==='player') window.__chuckle.do.pass(); return false;`, 20000, 'cascade cast choice');
    assert.deepEqual((await cdp.evaluate(`return window.__chuckle.do.prompt();`)).cards, ['Sol Ring']);
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Battlefield[0].damageMarked||0;`), 0);
    await cdp.evaluate(`window.__chuckle.do.chooseModes(${accept ? 0 : 1});`);
    await cdp.until(`return !window.__chuckle.state.pendingResolutionCast;`, 5000, 'cascade choice completed');
    const stack = await cdp.evaluate(`return window.__chuckle.state.stack.map(i=>({name:i.card.name,target:i.targetCardId}));`);
    assert.deepEqual(stack.map(i=>i.name), accept ? ['Bituminous Blast','Sol Ring'] : ['Bituminous Blast']);
    if (accept) assert.equal(stack.at(-1).target, null);
    await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
    await cdp.until(`return window.__chuckle.state.ai3Battlefield.find(c=>c.name==='Sun Titan')?.damageMarked===4;`, 20000, 'Blast damage after cascade');
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Sol Ring');`), accept);
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerLibrary[0].name;`), 'Island');
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerExile.length;`), 0);
  }
  console.log('PASS: Bituminous Blast UI resolves cascade first, offers casting or declining Sol Ring, then deals four to its chosen creature.');

  const squadCascade = { ...cascadeSpec, name: 'cascade-squad-cost-pod',
    player: { hand: ['Bituminous Blast'], mana: { C: 5, B: 1, R: 1 }, library: ['Zephyrim', 'Forest', 'Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(squadCascade)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Bituminous Blast');`, 10000, 'cascade squad scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Bituminous Blast');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`, 5000, 'Blast target before squad');
  await cdp.evaluate(`window.__chuckle.do.target('Sun Titan','ai3');`);
  await cdp.until(`return window.__chuckle.state.stack.length===2;`, 5000, 'squad cascade stack');
  await cdp.until(`const s=window.__chuckle.state; if(window.__chuckle.do.prompt()?.kind==='resolutionCast') return true; if(s.priorityPlayer==='player') window.__chuckle.do.pass(); return false;`, 20000, 'Zephyrim cast choice');
  await cdp.evaluate(`window.__chuckle.do.chooseModes(0);`);
  await cdp.until(`return [...document.querySelectorAll('button')].some(b=>b.innerText==='×1');`, 5000, 'optional squad payment');
  await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.innerText==='×1').click();`);
  await cdp.until(`return !window.__chuckle.state.pendingResolutionCast;`, 5000, 'Zephyrim cast with paid squad');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.stack.at(-1).card.squadCount;`), 1);
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerManaPool.C;`), 0);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.filter(c=>c.name==='Zephyrim').length===2;`, 20000, 'Zephyrim and squad token');
  console.log('PASS: A cascaded Zephyrim costs no base mana while the human can pay two mana for its squad copy.');

  const wildSpec = { ...vrondiss, name: 'wild-magic-first-exile-cast-pod',
    player: { battlefield: ['Wild-Magic Sorcerer'], exile: [{ name: 'Anger', castPermission: { by: 'player', free: true } }],
      library: ['Sol Ring', 'Forest', 'Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(wildSpec)});`);
  await cdp.until(`return window.__chuckle.state.playerExile.some(c=>c.name==='Anger');`, 10000, 'Wild-Magic scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Anger');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.cascade);`, 5000, 'Sorcerer grants cascade');
  await cdp.until(`const s=window.__chuckle.state; if(window.__chuckle.do.prompt()?.kind==='resolutionCast') return true; if(s.priorityPlayer==='player') window.__chuckle.do.pass(); return false;`, 20000, 'Sorcerer cascade choice');
  await cdp.evaluate(`window.__chuckle.do.chooseModes(0);`);
  await cdp.until(`return !window.__chuckle.state.pendingResolutionCast;`, 5000, 'second exile cast');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.spellsCastThisTurn.player.fromExile;`), 2);
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.stack.filter(i=>i.card.cascade).length;`), 0);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Sol Ring') && window.__chuckle.state.playerBattlefield.some(c=>c.name==='Anger');`, 20000, 'both exile casts resolve');
  console.log('PASS: Wild-Magic Sorcerer grants cascade to the first exile cast only; the cascaded spell counts as the second.');

  const retrace = { ...vrondiss, name: 'throes-retrace-pod',
    player: { battlefield: ['Prosper, Tome-Bound'], graveyard: ['Throes of Chaos'],
      hand: ['Mountain', 'Skyline Despot'], mana: { C: 3, R: 1 }, library: ['Sol Ring', 'Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(retrace)});`);
  await cdp.until(`return window.__chuckle.state.playerGraveyard.some(c=>c.name==='Throes of Chaos');`, 10000, 'retrace scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Throes of Chaos');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='castCost';`, 5000, 'retrace land discard');
  assert.deepEqual((await cdp.evaluate(`return window.__chuckle.do.prompt();`)).candidates, ['Mountain']);
  await cdp.evaluate(`window.__chuckle.do.payCost('Mountain');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.cascade);`, 5000, 'retrace cascade');
  const retracePaid = await cdp.evaluate(`const s=window.__chuckle.state;return {stack:s.stack,hand:s.playerHand,graveyard:s.playerGraveyard,mana:s.playerManaPool};`);
  assert.equal(retracePaid.stack[0].castFrom, 'graveyard');
  assert.deepEqual(retracePaid.hand.map(c=>c.name), ['Skyline Despot']);
  assert.deepEqual(retracePaid.graveyard.map(c=>c.name), ['Mountain']);
  assert.equal(Object.values(retracePaid.mana).reduce((a,b)=>a+b,0), 0);
  await cdp.until(`const s=window.__chuckle.state; if(window.__chuckle.do.prompt()?.kind==='resolutionCast') return true; if(s.priorityPlayer==='player') window.__chuckle.do.pass(); return false;`, 20000, 'retrace cascade choice');
  await cdp.evaluate(`window.__chuckle.do.chooseModes(1);`);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.stack.length===0 && window.__chuckle.state.playerGraveyard.some(c=>c.name==='Throes of Chaos');`, 20000, 'retrace returns to graveyard');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.filter(c=>c.name==='Treasure').length;`), 0);
  console.log('PASS: Throes of Chaos UI offers only a land for retrace, pays 3R, cascades, and returns to the graveyard without triggering Prosper.');

  const etali = { ...vrondiss, name: 'etali-resolution-casts-pod', phase: 'declareAttackers',
    player: { battlefield: ['Etali, Primal Storm'], library: ['Sol Ring', 'Island'] },
    ai: { library: ['Forest', 'Island'] }, ai2: { library: ['Skyline Despot', 'Island'] },
    ai3: { library: ['Anger', 'Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(etali)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Etali, Primal Storm');`, 10000, 'Etali scenario');
  await cdp.evaluate(`window.__chuckle.do.attack('Etali, Primal Storm','ai3');`);
  await cdp.until(`const s=window.__chuckle.state; if(window.__chuckle.do.prompt()?.kind==='resolutionCast') return true; if(s.priorityPlayer==='player') window.__chuckle.do.pass(); return false;`, 20000, 'Etali cast choices');
  assert.deepEqual((await cdp.evaluate(`return window.__chuckle.do.prompt();`)).cards, ['Sol Ring','Skyline Despot','Anger']);
  await cdp.evaluate(`window.__chuckle.do.chooseModes(2);`);
  await cdp.until(`return window.__chuckle.state.stack.at(-1)?.card.name==='Anger';`, 5000, 'cast ai3-owned Anger');
  assert.deepEqual((await cdp.evaluate(`return window.__chuckle.do.prompt();`)).cards, ['Sol Ring','Skyline Despot']);
  await cdp.evaluate(`window.__chuckle.do.chooseModes(0);`);
  await cdp.until(`return window.__chuckle.state.stack.at(-1)?.card.name==='Sol Ring';`, 5000, 'Etali second cast');
  await cdp.evaluate(`window.__chuckle.do.chooseModes(1);`);
  await cdp.until(`return !window.__chuckle.state.pendingResolutionCast;`, 5000, 'finish Etali casts');
  const etaliChosen = await cdp.evaluate(`const s=window.__chuckle.state;return {stack:s.stack,exile:s.ai2Exile};`);
  assert.deepEqual(etaliChosen.stack.map(i=>i.card.name), ['Anger','Sol Ring']);
  assert.equal(etaliChosen.stack[0].card.owner, 'ai3');
  assert.equal(etaliChosen.exile[0].name, 'Skyline Despot');
  assert.equal(etaliChosen.exile[0].castPermission, undefined);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Anger') && window.__chuckle.state.playerBattlefield.some(c=>c.name==='Sol Ring');`, 20000, 'Etali casts resolve');
  console.log('PASS: Etali UI casts ai3’s Anger then Sol Ring during its resolving attack trigger, and finishing leaves the declined Despot exiled without permission.');

  const expertise = { ...vrondiss, name: 'expertise-hand-cast-pod',
    player: { battlefield: ['Anger'], hand: ["Rishkar's Expertise", 'Skyline Despot'],
      library: ['Sol Ring', 'Forest', 'Island'], mana: { C: 4, G: 2 } } };
  for (const accept of [false, true]) {
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(expertise)});`);
    await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==="Rishkar's Expertise");`, 10000, 'Expertise scenario');
    await cdp.evaluate(`window.__chuckle.do.cast("Rishkar's Expertise");`);
    await cdp.until(`return window.__chuckle.state.stack.length===1;`, 5000, 'Expertise on stack');
    await cdp.until(`const s=window.__chuckle.state; if(window.__chuckle.do.prompt()?.kind==='resolutionCast') return true; if(s.priorityPlayer==='player') window.__chuckle.do.pass(); return false;`, 20000, 'Expertise drawn spell choice');
    assert.deepEqual((await cdp.evaluate(`return window.__chuckle.do.prompt();`)).cards, ['Sol Ring']);
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerHand.length;`), 3);
    await cdp.evaluate(`window.__chuckle.do.chooseModes(${accept ? 0 : 1});`);
    await cdp.until(`return !window.__chuckle.state.pendingResolutionCast;`, 5000, 'finish Expertise');
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerGraveyard.some(c=>c.name==="Rishkar's Expertise");`), true);
    if (accept) {
      await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
      await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Sol Ring');`, 20000, 'Expertise free Ring');
    } else assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerHand.some(c=>c.name==='Sol Ring');`), true);
  }
  console.log('PASS: Rishkar’s Expertise UI draws first, offers only a spell within its mana-value limit, and supports casting or declining it.');

  const librarian = { ...vrondiss, name: 'epistolary-hand-cast-pod', phase: 'declareAttackers',
    player: { battlefield: ['Epistolary Librarian', 'Anger'], hand: ['Sol Ring','Solemn Simulacrum'], library: ['Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(librarian)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Epistolary Librarian');`, 10000, 'Librarian scenario');
  await cdp.evaluate(`window.__chuckle.do.attack('Epistolary Librarian','Anger','ai3');`);
  await cdp.until(`const s=window.__chuckle.state; if(window.__chuckle.do.prompt()?.kind==='resolutionCast') return true; if(s.priorityPlayer==='player') window.__chuckle.do.pass(); return false;`, 20000, 'Librarian cast choice');
  assert.deepEqual((await cdp.evaluate(`return window.__chuckle.do.prompt();`)).cards, ['Sol Ring']);
  await cdp.evaluate(`window.__chuckle.do.chooseModes(0);`);
  await cdp.until(`return window.__chuckle.state.stack.at(-1)?.card.name==='Sol Ring';`, 5000, 'Librarian free Ring on stack');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Sol Ring');`, 20000, 'Librarian free Ring resolves');
  console.log('PASS: Epistolary Librarian UI counts two attackers and casts an eligible hand spell for free during combat.');

  const hurl = { ...vrondiss, name: 'hurl-through-hell-pod',
    player: { hand: ['Hurl Through Hell'], mana: { C: 2, B: 1, R: 7 }, library: ['Island'] },
    ai3: { battlefield: ['Sun Titan'], library: ['Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(hurl)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Hurl Through Hell');`, 10000, 'Hurl scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Hurl Through Hell');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`, 5000, 'Hurl creature target');
  await cdp.evaluate(`window.__chuckle.do.target('Sun Titan','ai3');`);
  await cdp.until(`return window.__chuckle.state.stack.length===1;`, 5000, 'Hurl on stack');
  await cdp.until(`const s=window.__chuckle.state; if(s.stack.length===0 && s.ai3Exile.some(c=>c.name==='Sun Titan')) return true; if(s.priorityPlayer==='player') window.__chuckle.do.pass(); return false;`, 20000, 'Hurl exiles Titan');
  const hurlPermission = await cdp.evaluate(`return window.__chuckle.state.ai3Exile[0].castPermission;`);
  assert.equal(hurlPermission.by, 'player'); assert.equal(hurlPermission.free, false);
  await cdp.evaluate(`window.__chuckle.do.cast('Sun Titan');`);
  await cdp.until(`return window.__chuckle.state.stack.at(-1)?.card.name==='Sun Titan';`, 5000, 'cast stolen Titan with other colors');
  assert.equal(await cdp.evaluate(`return Object.values(window.__chuckle.state.playerManaPool).reduce((a,b)=>a+b,0);`), 0);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Sun Titan');`, 20000, 'stolen Titan resolves');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Sun Titan').owner;`), 'ai3');
  console.log('PASS: Hurl Through Hell UI exiles ai3’s Sun Titan, then casts it under the human’s control using six mana with no white mana available.');

  const fear = { ...vrondiss, name: 'crippling-fear-type-pod',
    player: { hand: ['Crippling Fear'], battlefield: ["Captain N'ghathrod", "Pilgrim's Eye"], mana: { C: 2, B: 2 }, library: ['Island'] },
    ai: { battlefield: ['Anger'], library: ['Forest'] },
    ai2: { battlefield: ['Aboleth Spawn'], library: ['Island'] },
    ai3: { battlefield: ['Zephyrim'], library: ['Island'] } };
  const pickType = async (type) => {
    await cdp.until(`return window.__chuckle.do.prompt()?.kind==='chooseOne';`, 20000, 'creature type choice');
    assert.ok((await cdp.evaluate(`return window.__chuckle.do.prompt();`)).labels.includes('Time Lord'));
    await cdp.evaluate(`const input=document.querySelector('input[aria-label="Search creature types"]');if(!input)throw Error('Missing type search');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(type)});input.dispatchEvent(new Event('input',{bubbles:true}));`);
    await cdp.until(`return [...document.querySelectorAll('button')].some(b=>b.innerText.trim()===${JSON.stringify(type)});`, 5000, 'filtered creature type');
    await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===${JSON.stringify(type)}).click();`);
    await cdp.until(`return [...document.querySelectorAll('button')].some(b=>b.innerText.startsWith('Resolve (1')&&!b.disabled);`, 5000, 'confirm creature type');
    await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve (1')).click();`);
  };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(fear)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Crippling Fear');`, 10000, 'Crippling Fear scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Crippling Fear');`);
  await cdp.until(`return window.__chuckle.state.stack.length===1;`, 5000, 'Crippling Fear on stack');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await pickType('Horror');
  await cdp.until(`return window.__chuckle.state.playerGraveyard.some(c=>c.name==="Pilgrim's Eye");`, 5000, 'non-Horror dies');
  const feared = await cdp.evaluate(`const s=window.__chuckle.state;return ['player','ai','ai2','ai3'].map(side=>s[side+'Battlefield'].map(c=>c.name));`);
  assert.deepEqual(feared, [["Captain N'ghathrod"],[],['Aboleth Spawn'],[]]);
  console.log('PASS: Crippling Fear UI searches the complete creature-type list, keeps both players’ Horrors, and shrinks other creatures across all four seats.');

  const noFear = { ...vrondiss, name: 'and-they-shall-know-no-fear-pod',
    player: { hand: ['And They Shall Know No Fear'], battlefield: ['Epistolary Librarian','Grey Knight Paragon','Zephyrim'], mana: { C: 1, W: 1 }, library: ['Island'] },
    ai3: { battlefield: ['Epistolary Librarian'], library: ['Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(noFear)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='And They Shall Know No Fear');`, 10000, 'No Fear scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('And They Shall Know No Fear');`);
  await cdp.until(`return window.__chuckle.state.stack.length===1;`, 5000, 'No Fear on stack');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await pickType('Astartes');
  await cdp.until(`return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Epistolary Librarian')?.indestructible;`, 5000, 'Astartes indestructible');
  const protectedTypes = await cdp.evaluate(`const s=window.__chuckle.state;return {own:s.playerBattlefield.map(c=>({name:c.name,power:c.tempPower,indestructible:c.indestructible})),other:s.ai3Battlefield[0]};`);
  assert.ok(protectedTypes.own.filter(c=>c.name!=='Zephyrim').every(c=>c.power===1&&c.indestructible));
  assert.equal(protectedTypes.own.find(c=>c.name==='Zephyrim').indestructible, undefined);
  assert.equal(protectedTypes.other.indestructible, undefined);
  console.log('PASS: And They Shall Know No Fear UI grants +1/+0 and indestructible only to the human’s chosen Astartes creatures.');

  const flesh = { ...vrondiss, name: 'flesh-is-weak-type-pod',
    player: { hand: ['The Flesh Is Weak'], battlefield: ['Anger','Dragonmaster Outcast',"Dispeller's Capsule"],
      mana: { C: 2, W: 4, U: 1, B: 1 }, library: ['Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(flesh)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='The Flesh Is Weak');`, 10000, 'Flesh scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('The Flesh Is Weak');`);
  await cdp.until(`return window.__chuckle.state.stack.length===1;`, 5000, 'Flesh on stack');
  await cdp.until(`const s=window.__chuckle.state; if(s.playerBattlefield.some(c=>c.name==='The Flesh Is Weak')&&s.stack.some(i=>i.card.isTrigger))return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`, 20000, 'Flesh enter trigger');
  const beforeCounters = await cdp.evaluate(`const s=window.__chuckle.state;return {dead:s.playerGraveyard.map(c=>c.name),anger:s.playerBattlefield.find(c=>c.name==='Anger')};`);
  assert.ok(beforeCounters.dead.includes('Dragonmaster Outcast'));
  assert.ok(!beforeCounters.anger.counters?.['+1/+1']);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Anger')?.counters?.['+1/+1']===1;`, 20000, 'Flesh gives survivor counter');
  await cdp.evaluate(`window.__chuckle.do.activate("Dispeller's Capsule");`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`, 5000, 'Capsule artifact target');
  await cdp.evaluate(`window.__chuckle.do.target('Anger','player');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.isAbility);`, 5000, 'Capsule ability on stack');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerGraveyard.some(c=>c.name==='Anger');`, 20000, 'destroy newly artifact Anger');
  console.log('PASS: The Flesh Is Weak UI lets a 1/1 die before its enter trigger, counters a survivor, and lets artifact removal destroy the resulting artifact creature.');

  const fevered = { ...vrondiss, name: 'fevered-rebound-pod',
    player: { hand: ['Fevered Suspicion'], mana: { C: 6, B: 1, R: 1 }, library: ['Island'] },
    ai: { library: ['Forest', 'Sol Ring', 'Island'] },
    ai2: { library: ['Forest'] },
    ai3: { library: ['Mountain', 'Anger', 'Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(fevered)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Fevered Suspicion');`, 10000, 'Fevered scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Fevered Suspicion');`);
  await cdp.until(`return window.__chuckle.state.stack.length===1;`, 5000, 'Fevered on stack');
  await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='resolutionCast')return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`, 20000, 'Fevered cast choices');
  await cdp.evaluate(`window.__chuckle.do.chooseModes(1);`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Anger');`, 5000, 'Fevered casts fourth-seat Anger');
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='resolutionCast'&&window.__chuckle.state.pendingResolutionCast.cardIds.length===1;`, 5000, 'Fevered remaining choice');
  await cdp.evaluate(`window.__chuckle.do.chooseModes(1);`);
  await cdp.until(`return window.__chuckle.state.delayedRebound?.length===1;`, 5000, 'Fevered exiled for rebound');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Anger')&&window.__chuckle.state.stack.length===0;`, 20000, 'Fevered chosen creature resolves');
  const feveredSave = await cdp.evaluate(`return window.__chuckle.do.save();`);
  assert.equal(feveredSave.delayedRebound[0].card, 'Fevered Suspicion');
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...feveredSave, phase: 'upkeep' })});`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.rebound);`, 10000, 'Rebound upkeep trigger');
  await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='resolutionCast')return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`, 20000, 'Rebound free cast choice');
  await cdp.evaluate(`window.__chuckle.do.chooseModes(0);`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Fevered Suspicion'&&i.castFrom==='exile');`, 5000, 'Rebound cast during upkeep');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerGraveyard.some(c=>c.name==='Fevered Suspicion');`, 20000, 'Rebound spell resolves to graveyard');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.delayedRebound?.length||0;`), 0);
  console.log('PASS: Fevered Suspicion UI reveals opponents, casts the fourth seat’s spell, preserves the delayed record in a snapshot, and rebounds during upkeep before going to the graveyard.');

  const vapors = { ...vrondiss, name: 'consuming-vapors-choice-pod',
    player: { hand: ['Consuming Vapors'], battlefield: ['Anger', 'Sun Titan'], mana: { C: 3, B: 1 }, library: ['Island'] },
    ai3: { battlefield: ['Anger'], library: ['Mountain'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(vapors)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Consuming Vapors');`, 10000, 'Vapors scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Consuming Vapors');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='castModalChoice';`, 5000, 'Vapors chooses player target before casting');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.stack.length;`), 0);
  await cdp.evaluate(`window.__chuckle.do.chooseModes(0);`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Consuming Vapors'&&i.targetCardId==='player');`, 5000, 'Vapors announces self target');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='keepSacrifice';`, 20000, 'Vapors human sacrifice choice');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerLife;`), 40);
  await cdp.evaluate(`window.__chuckle.do.keepCreatures('Sun Titan');`);
  await cdp.until(`return window.__chuckle.state.playerLife===46&&window.__chuckle.state.delayedRebound?.length===1;`, 5000, 'Vapors sacrifices chosen six-toughness creature');
  const vaporsSave = await cdp.evaluate(`return window.__chuckle.do.save();`);
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...vaporsSave, phase: 'upkeep' })});`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.rebound);`, 10000, 'Vapors rebound trigger');
  await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='resolutionCast')return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`, 20000, 'Vapors rebound free cast');
  await cdp.evaluate(`window.__chuckle.do.chooseModes(0);`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='castModalChoice';`, 5000, 'Vapors rebound chooses a fresh target');
  await cdp.evaluate(`window.__chuckle.do.chooseModes(3);`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Consuming Vapors'&&i.targetCardId==='ai3');`, 5000, 'Vapors announces fourth-seat target');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerLife===48&&window.__chuckle.state.playerGraveyard.some(c=>c.name==='Consuming Vapors');`, 20000, 'Vapors rebound sacrifice and disposal');
  console.log('PASS: Consuming Vapors UI announces a player target before casting, lets the human choose Sun Titan to sacrifice, gains six life, and rebounds targeting the fourth seat for two more life.');

  const digsite = { ...vrondiss, name: 'digsite-engineer-construct-pod',
    player: { battlefield: ['Digsite Engineer'], hand: ['Sol Ring'], mana: { C: 3 }, library: ['Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(digsite)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Sol Ring');`, 10000, 'Digsite scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Sol Ring');`);
  await cdp.until(`return window.__chuckle.state.stack.length===2;`, 5000, 'Digsite cast trigger above artifact');
  await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='payGate')return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`, 20000, 'Digsite optional payment');
  await cdp.evaluate(`window.__chuckle.do.chooseModes(0);`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.isToken&&c.name.includes('Construct'));`, 5000, 'Digsite creates live Construct');
  const construct = await cdp.evaluate(`const s=window.__chuckle.state;return {card:s.playerBattlefield.find(c=>c.isToken),stack:s.stack.map(i=>i.card.name),mana:s.playerManaPool};`);
  assert.deepEqual(construct.stack, ['Sol Ring']);
  assert.match(construct.card.rulesText, /for each artifact you control/);
  assert.equal(Object.values(construct.mana).reduce((n,x)=>n+x,0), 0);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Sol Ring');`, 20000, 'Digsite artifact resolves after Construct');
  console.log('PASS: Digsite Engineer UI offers the optional two-mana payment and creates a live Construct before the artifact spell resolves.');

  const titanWipe = { ...vrondiss, name: 'triplicate-intercessor-wipe-pod',
    player: { battlefield: ['Assault Intercessor', 'Anger'], hand: ['Deadly Tempest'], mana: { C: 4, B: 2 }, library: ['Island'] },
    ai3: { battlefield: ['Triplicate Titan'], library: ['Mountain'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(titanWipe)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Deadly Tempest');`, 10000, 'Titan wipe scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Deadly Tempest');`);
  await cdp.until(`return window.__chuckle.state.stack.length===1;`, 5000, 'Tempest on stack');
  await cdp.until(`const s=window.__chuckle.state;if(s.playerBattlefield.length===0&&s.stack.filter(i=>i.card.isTrigger).length===2)return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`, 20000, 'simultaneous death triggers before resolution');
  const deathPending = await cdp.evaluate(`const s=window.__chuckle.state;return {life:s.ai3Life,player:s.playerLife,tokens:s.ai3Battlefield.length};`);
  assert.deepEqual(deathPending, { life: 39, player: 38, tokens: 0 });
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.ai3Life===37&&window.__chuckle.state.ai3Battlefield.length===3&&window.__chuckle.state.stack.length===0;`, 20000, 'Titan and Intercessor death effects');
  const golems = await cdp.evaluate(`return window.__chuckle.state.ai3Battlefield;`);
  for (const keyword of ['flying', 'vigilance', 'trample']) assert.equal(golems.filter(c=>c.rulesText.toLowerCase().includes(keyword)).length, 1);
  console.log('PASS: The wipe UI stacks both dead creatures’ triggers; Triplicate Titan makes three distinct Golems and Assault Intercessor causes the opposing creature’s controller to lose two life.');
  const endless = { ...vrondiss, name: 'endless-evil-response-pod', phase: 'upkeep',
    player: { battlefield: ['Spellskite', { name: 'Endless Evil', attachedToName: 'Spellskite' }],
      hand: ['Spit Flame'], mana: { C: 2, R: 1 }, library: ['Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(endless)});`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.originalCard?.name==='Endless Evil');`, 10000, 'Endless upkeep trigger');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.filter(c=>c.isToken).length;`), 0);
  await cdp.evaluate(`window.__chuckle.do.cast('Spit Flame');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`, 5000, 'Respond to Endless Evil');
  await cdp.evaluate(`window.__chuckle.do.target('Spellskite', 'player');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Spit Flame');`, 5000, 'Spit Flame above upkeep trigger');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`const s=window.__chuckle.state;return !s.stack.length&&s.playerHand.some(c=>c.name==='Endless Evil')&&s.playerBattlefield.some(c=>c.isToken&&c.name==='Spellskite');`, 20000, 'Aura returns and copy uses departed host');
  const endlessCopy = await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.find(c=>c.isToken);`);
  assert.equal(endlessCopy.power, 1); assert.equal(endlessCopy.toughness, 1);
  console.log('PASS: Endless Evil UI allows a removal response, returns the Aura after its Horror dies, and resolves the pending upkeep copy using the departed host’s characteristics.');
  const elixirScenario = { ...vrondiss, name: 'elixir-new-osgir-pod',
    player: { battlefield: [{ name: 'Osgir, the Reconstructor', summoningSickness: true }, 'Thousand-Year Elixir'],
      graveyard: ['Sol Ring'], mana: { C: 2 }, library: ['Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(elixirScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Thousand-Year Elixir');`, 10000, 'Elixir scenario');
  await cdp.evaluate(`window.__chuckle.do.activate('Osgir, the Reconstructor');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='abilityPicker';`, 5000, 'New Osgir ability picker');
  await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.id.startsWith('btn-ability-')&&b.innerText.includes('copies of the exiled card')).click();`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='abilityCost';`, 5000, 'New Osgir cost');
  await cdp.evaluate(`window.__chuckle.do.payCost('Sol Ring');`);
  await cdp.until(`return window.__chuckle.state.stack.length===1;`, 5000, 'Elixir permits Osgir activation');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.filter(c=>c.isToken&&c.name==='Sol Ring').length===2;`, 20000, 'New Osgir creates copies');
  await cdp.evaluate(`window.__chuckle.do.activate('Thousand-Year Elixir');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`, 5000, 'Elixir untap target');
  await cdp.evaluate(`window.__chuckle.do.target('Osgir, the Reconstructor','player');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Thousand-Year Elixir Ability');`, 5000, 'Elixir untap on stack');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Osgir, the Reconstructor')?.tapped===false;`, 20000, 'Elixir untaps Osgir');
  console.log('PASS: Thousand-Year Elixir UI lets a newly entered Osgir pay its tap cost, then uses Elixir to untap it.');

  const marketScenario = { ...vrondiss, name: 'black-market-first-main-pod',
    player: { battlefield: [{ name: 'Black Market', counters: { charge: 3 } }], mana: {}, library: ['Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(marketScenario)});`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.originalCard?.name==='Black Market');`, 10000, 'Black Market first-main trigger');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerManaPool.B||0;`), 0);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerManaPool.B===3&&window.__chuckle.state.stack.length===0;`, 20000, 'Black Market produces three black mana');
  console.log('PASS: Black Market UI stacks its first-main-phase trigger before adding the mana represented by its charge counters.');

  const losheelScenario = { ...vrondiss, name: 'losheel-artifact-creature-pod',
    player: { battlefield: ['Losheel, Clockwork Scholar'], hand: ['Spellskite', 'Spellskite'], mana: { C: 4 }, library: ['Island','Mountain'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(losheelScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.filter(c=>c.name==='Spellskite').length===2;`, 10000, 'Losheel scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Spellskite');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Spellskite');`, 5000, 'First artifact creature cast');
  await cdp.until(`const s=window.__chuckle.state;if(s.stack.some(i=>i.card.originalCard?.name==='Losheel, Clockwork Scholar'))return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`, 20000, 'Losheel draw trigger');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerHand.some(c=>c.name==='Island');`), false);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Island');`, 20000, 'Losheel draws after priority');
  await cdp.evaluate(`window.__chuckle.do.cast('Spellskite');`);
  await cdp.until(`const s=window.__chuckle.state;if(s.playerBattlefield.filter(c=>c.name==='Spellskite').length===2&&s.stack.length===0)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`, 20000, 'Second artifact creature resolves');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerLibrary.length;`), 1);
  console.log('PASS: Losheel UI draws through the stack for the first artifact creature and does not draw again for another entry that turn.');
  const brainstealerScenario = { ...vrondiss, name: 'brainstealer-owned-entry-pod',
    player: { battlefield: ['Brainstealer Dragon'], mana: { C: 1 }, library: ['Island'] },
    ai3: { exile: [{ name: 'Sol Ring', castPermission: { by: 'player', free: false, includeLands: true, anyColor: true, sourceName: 'Brainstealer Dragon' } }], library: ['Mountain'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(brainstealerScenario)});`);
  await cdp.until(`return window.__chuckle.state.ai3Exile.some(c=>c.name==='Sol Ring');`, 10000, 'Brainstealer scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Sol Ring');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Sol Ring');`, 5000, 'Borrowed artifact cast');
  await cdp.until(`const s=window.__chuckle.state;if(s.stack.some(i=>i.card.originalCard?.name==='Brainstealer Dragon'))return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`, 20000, 'Brainstealer entry drain');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Life;`), 40);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.ai3Life===39&&window.__chuckle.state.stack.length===0;`, 20000, 'Brainstealer charges artifact owner');
  console.log('PASS: Brainstealer Dragon UI casts the fourth seat’s exiled artifact and stacks the life loss for its owner when it enters.');

  const raineScenario = { ...vrondiss, name: 'commissar-attack-drain-pod', phase: 'declareAttackers',
    player: { battlefield: ['Commissar Severina Raine', 'Anger', 'Dragonmaster Outcast'], library: ['Island'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(raineScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Commissar Severina Raine');`, 10000, 'Raine scenario');
  await cdp.evaluate(`window.__chuckle.do.attack('Commissar Severina Raine','Anger','Dragonmaster Outcast','ai3');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.originalCard?.name==='Commissar Severina Raine');`, 5000, 'Raine attack trigger');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`const s=window.__chuckle.state;return ['ai','ai2','ai3'].every(side=>s[side+'Life']===38);`, 20000, 'Raine drains all opponents');
  console.log('PASS: Commissar Severina Raine UI counts two other attackers and causes every opponent to lose two life before combat damage.');

  const birthScenario = { ...vrondiss, name: 'birth-imperium-three-chapters-pod',
    player: { hand: ['Birth of the Imperium'], mana: { C: 2, W: 1, U: 1, B: 1 }, library: Array(10).fill('Island') },
    ai: { battlefield: ['Anger'], library: ['Mountain'] }, ai2: { battlefield: ['Anger'], library: ['Mountain'] }, ai3: { battlefield: ['Anger'], library: ['Mountain'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(birthScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Birth of the Imperium');`, 10000, 'Birth scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Birth of the Imperium');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Birth of the Imperium');`, 5000, 'Birth cast');
  await cdp.until(`const s=window.__chuckle.state;if(s.stack.some(i=>i.card.ability?.stage?.n===1))return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`, 20000, 'Birth chapter I trigger');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.filter(c=>c.isToken).length;`), 0);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.filter(c=>c.isToken).length===3;`, 20000, 'Birth makes three Warriors');
  const birthOne = await cdp.evaluate(`return window.__chuckle.do.save();`);
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(birthOne)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Birth of the Imperium'&&c.counters.lore===1);`, 10000, 'Birth reload preserves chapter');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.stack.length;`), 0);
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...birthOne, turn: birthOne.turn + 1, phase: 'draw' })});`);
  await cdp.until(`const s=window.__chuckle.state;if(s.stack.some(i=>i.card.ability?.stage?.n===2))return true;if(s.currentPhase==='draw'&&s.priorityPlayer==='player')window.__chuckle.do.nextStep();return false;`, 20000, 'Birth chapter II begins in main phase');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.currentPhase;`), 'main1');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`const s=window.__chuckle.state;return ['ai','ai2','ai3'].every(side=>s[side+'Battlefield'].length===0)&&s.stack.length===0;`, 20000, 'Birth makes every opponent sacrifice');
  const birthTwo = await cdp.evaluate(`return window.__chuckle.do.save();`);
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...birthTwo, turn: birthTwo.turn + 1, phase: 'main1' })});`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.ability?.stage?.n===3);`, 10000, 'Birth chapter III trigger');
  const birthHandBefore = await cdp.evaluate(`return window.__chuckle.state.playerHand.length;`);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerHand.length===${birthHandBefore + 6}&&window.__chuckle.state.playerGraveyard.some(c=>c.name==='Birth of the Imperium');`, 20000, 'Birth draws six and sacrifices itself');
  console.log('PASS: Birth of the Imperium UI makes three Warriors, preserves its chapter on reload, advances during main phase, makes all opponents sacrifice, then draws six and sacrifices the Saga.');
  const escapeScenario = { ...vrondiss, name: 'woe-strider-escape-cost-pod',
    player: { graveyard: ['Woe Strider','Sol Ring','Island','Mountain','Forest','Anger'], mana: { C: 3, B: 2 }, library: ['Swamp'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(escapeScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerGraveyard.some(c=>c.name==='Woe Strider');`, 10000, 'Escape scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Woe Strider');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='castCost';`, 5000, 'Escape exile picker');
  const escapePrompt = await cdp.evaluate(`return window.__chuckle.do.prompt();`);
  assert.equal(escapePrompt.mode, 'exile'); assert.equal(escapePrompt.candidates.includes('Woe Strider'), false);
  await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='Cancel Cast').click();`);
  await cdp.until(`return !window.__chuckle.do.prompt();`, 5000, 'Cancel escape');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerExile.length;`), 0);
  await cdp.evaluate(`window.__chuckle.do.cast('Woe Strider');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='castCost';`, 5000, 'Reopen escape picker');
  await cdp.evaluate(`window.__chuckle.do.payCost('Sol Ring','Island','Mountain','Forest');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Woe Strider');`, 5000, 'Escaped Woe Strider on stack');
  const escapePaid = await cdp.evaluate(`const s=window.__chuckle.state;return {exile:s.playerExile.map(c=>c.name),grave:s.playerGraveyard.map(c=>c.name),mana:Object.values(s.playerManaPool).reduce((a,b)=>a+b,0)};`);
  assert.deepEqual(escapePaid.exile, ['Sol Ring','Island','Mountain','Forest']); assert.deepEqual(escapePaid.grave, ['Anger']); assert.equal(escapePaid.mana, 0);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Woe Strider'&&c.counters['+1/+1']===2);`, 20000, 'Escape enters with counters');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.filter(c=>c.isToken&&c.typeLine.includes('Goat')).length;`), 1);
  console.log('PASS: Woe Strider UI can cancel escape, selects four other graveyard cards, pays 3BB, and enters with two counters and its Goat.');
  const bestowScenario = { ...vrondiss, name: 'nighthowler-bestow-pod',
    player: { hand: ['Nighthowler','Spit Flame'], battlefield: ['Anger'], graveyard: ['Spellskite'], mana: { C: 4, B: 2, R: 3 }, library: ['Swamp'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(bestowScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Nighthowler');`, 10000, 'Bestow scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Nighthowler');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='bestowChoice';`, 5000, 'Bestow alternative cost');
  await cdp.evaluate(`window.__chuckle.do.chooseModes(0);`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`, 5000, 'Bestow chooses a creature');
  await cdp.evaluate(`window.__chuckle.do.target('Anger','player');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Nighthowler'&&i.card.bestowed);`, 5000, 'Bestow Aura spell');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Nighthowler'&&c.attachedTo);`, 20000, 'Bestow attachment');
  const bestowSaved = await cdp.evaluate(`return window.__chuckle.do.save();`);
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(bestowSaved)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Nighthowler'&&c.bestowed&&c.attachedTo);`, 10000, 'Bestow save/load');
  await cdp.evaluate(`window.__chuckle.do.cast('Spit Flame');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`, 5000, 'Remove enchanted host');
  await cdp.evaluate(`window.__chuckle.do.target('Anger','player');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Spit Flame');`, 5000, 'Removal on stack');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`const s=window.__chuckle.state;return s.playerGraveyard.some(c=>c.name==='Anger')&&s.playerBattlefield.some(c=>c.name==='Nighthowler'&&!c.bestowed&&c.typeLine.includes('Creature'));`, 20000, 'Bestow becomes creature');
  console.log('PASS: Nighthowler UI pays bestow, targets a creature, saves its attachment, and becomes a creature when its host dies.');
  const wakeScenario = { ...vrondiss, name: 'wake-artifact-batch-pod',
    player: { hand: ['Wake the Past'], battlefield: ['Anger'], graveyard: ['Sol Ring','Cursed Mirror','Triplicate Titan'], mana: { C: 5, W: 1, R: 1 }, library: ['Swamp'] } };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(wakeScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Wake the Past');`, 10000, 'Wake scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Wake the Past');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Wake the Past');`, 5000, 'Wake cast');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.pendingCardPick?.sourceCardName==='Cursed Mirror';`, 20000, 'Wake clone choice');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.length;`),1);
  await cdp.evaluate(`window.__chuckle.do.pickCards('Anger');`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.length===4;`,10000,'Wake batch enters');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.filter(c=>c.haste).length;`),3);
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.some(c=>c.originalName==='Cursed Mirror'&&c.name==='Anger');`),true);
  console.log('PASS: Wake the Past UI collects Cursed Mirror’s copy choice before returning all three artifacts with haste.');

  const exterminatusSide = { battlefield: ['Bastion Protector', {name:'Vrondiss, Rage of Ancients',isCommander:true},'Great Furnace'], library:['Forest'] };
  const exterminatusScenario = { ...vrondiss, name:'exterminatus-pod',
    player:{...exterminatusSide,hand:['Exterminatus'],mana:{C:5,W:1,B:1}},ai:exterminatusSide,ai2:exterminatusSide,ai3:exterminatusSide };
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(exterminatusScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Exterminatus');`,10000,'Exterminatus scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Exterminatus');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Exterminatus');`,5000,'Exterminatus cast');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`const s=window.__chuckle.state;return s.playerGraveyard.some(c=>c.name==='Exterminatus')&&s.stack.length===0;`,20000,'Exterminatus wipe');
  const exterminatusFields=await cdp.evaluate(`const s=window.__chuckle.state;return ['player','ai','ai2','ai3'].map(side=>s[side+'Battlefield'].map(c=>c.name));`);
  assert.deepEqual(exterminatusFields,[['Vrondiss, Rage of Ancients','Great Furnace'],['Great Furnace'],['Great Furnace'],['Great Furnace']]);
  console.log('PASS: Exterminatus UI removes all three opponents’ granted indestructible, destroys nonlands, and preserves the caster’s indestructible commander.');
  const hexSide = {battlefield:['Anger','Spellskite'],library:['Forest']};
  const hexScenario = {...vrondiss,name:'hex-six-targets-pod',player:{hand:['Hex'],mana:{C:4,B:2},library:['Swamp']},ai:hexSide,ai2:hexSide,ai3:hexSide};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(hexScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Hex');`,10000,'Hex scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Hex');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.count===6;`,5000,'Hex requires six targets');
  for(const [index,[name,side]] of [['Anger','ai'],['Spellskite','ai'],['Anger','ai2'],['Spellskite','ai2'],['Anger','ai3'],['Spellskite','ai3']].entries()){
    await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(name)},${JSON.stringify(side)});`);
    if(index<5)await cdp.until(`return window.__chuckle.do.prompt()?.selected===${index+1};`,5000,'Hex target '+(index+1));
  }
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Hex'&&i.targetCardIds?.length===6);`,5000,'Hex cast with six targets');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`const s=window.__chuckle.state;return ['ai','ai2','ai3'].every(side=>s[side+'Battlefield'].length===0);`,20000,'Hex destroys six');
  console.log('PASS: Hex UI collects six distinct creatures across three opponents before paying and destroying them.');

  const curtainsScenario={...vrondiss,name:'curtains-undaunted-pod',player:{hand:["Curtains' Call"],mana:{C:2,B:1},library:['Swamp']},ai2:hexSide,ai3:hexSide};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(curtainsScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==="Curtains' Call");`,10000,'Curtains scenario');
  await cdp.evaluate(`window.__chuckle.do.cast("Curtains' Call");`);
  await cdp.until(`return window.__chuckle.do.prompt()?.count===2;`,5000,'Curtains two targets');
  await cdp.evaluate(`window.__chuckle.do.target('Anger','ai2');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.selected===1;`,5000,'Curtains first target');
  await cdp.evaluate(`window.__chuckle.do.target('Anger','ai3');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==="Curtains' Call");`,5000,'Curtains paid reduced cost');
  assert.equal(await cdp.evaluate(`return Object.values(window.__chuckle.state.playerManaPool).reduce((a,b)=>a+b,0);`),0);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`const s=window.__chuckle.state;return s.ai2Graveyard.some(c=>c.name==='Anger')&&s.ai3Graveyard.some(c=>c.name==='Anger');`,20000,'Curtains resolves');
  console.log('PASS: Curtains’ Call UI pays 2B with three opponents and destroys its two announced targets.');

  const dustScenario={...vrondiss,name:'return-dust-optional-target-pod',player:{hand:['Return to Dust'],mana:{C:2,W:2},library:['Swamp']},ai2:{battlefield:['Sol Ring'],library:['Forest']},ai3:{battlefield:['Black Market'],library:['Forest']}};
  for(const takeSecond of [false,true]){
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(dustScenario)});`);
    await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Return to Dust');`,10000,'Dust scenario');
    await cdp.evaluate(`window.__chuckle.do.cast('Return to Dust');`);
    await cdp.until(`return window.__chuckle.do.prompt()?.count===2;`,5000,'Dust optional second target');
    await cdp.evaluate(`window.__chuckle.do.target('Sol Ring','ai2');`);
    await cdp.until(`return window.__chuckle.do.prompt()?.selected===1;`,5000,'Dust first target');
    await cdp.evaluate(takeSecond ? `window.__chuckle.do.target('Black Market','ai3');` : `window.__chuckle.do.finishTargets();`);
    await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Return to Dust'&&i.targetCardIds?.length===${takeSecond?2:1});`,5000,'Dust target choice committed');
    await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
    await cdp.until(`return window.__chuckle.state.ai2Exile.some(c=>c.name==='Sol Ring');`,20000,'Dust resolves');
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Exile.some(c=>c.name==='Black Market');`),takeSecond);
  }
  console.log('PASS: Return to Dust UI can finish with one target or select a second during its caster’s main phase.');
  const extortScenario={...vrondiss,name:'pontiff-extort-pod',player:{battlefield:['Pontiff of Blight','Anger','Spellskite'],hand:['Sol Ring'],mana:{C:1,B:4},library:['Swamp']}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(extortScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Sol Ring');`,10000,'Extort scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Sol Ring');`);
  await cdp.until(`return window.__chuckle.state.stack.filter(i=>i.card.ability?.keyword==='extort').length===3;`,5000,'Three extort triggers');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  for(const [source,pay] of [['Spellskite',true],['Anger',false],['Pontiff of Blight',true]]){
    await cdp.until(`const p=window.__chuckle.do.prompt();return p?.kind==='payGate'&&p.source===${JSON.stringify(source)};`,20000,'Extort payment '+source);
    await cdp.evaluate(`window.__chuckle.do.chooseModes(${pay?0:1});`);
    await cdp.until(`return window.__chuckle.do.prompt()?.source!==${JSON.stringify(source)};`,5000,'Extort answered '+source);
    await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  }
  await cdp.until(`const s=window.__chuckle.state;return s.playerBattlefield.some(c=>c.name==='Sol Ring')&&s.stack.length===0;`,20000,'Original spell after extort');
  assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return ['player','ai','ai2','ai3'].map(side=>s[side+'Life']);`),[46,38,38,38]);
  console.log('PASS: Pontiff of Blight UI offers three separate extort payments, honors declining one, and drains each opponent for each paid instance.');
  const regenerationScenario={...vrondiss,name:'fiend-regeneration-pod',player:{battlefield:['Fiend of the Shadows','Dire Fleet Daredevil'],hand:['Spit Flame'],mana:{C:2,R:1},library:['Swamp']}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(regenerationScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Fiend of the Shadows');`,10000,'Fiend scenario');
  await cdp.evaluate(`window.__chuckle.do.activate('Fiend of the Shadows');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='abilityCost';`,5000,'Fiend Human sacrifice');
  await cdp.evaluate(`window.__chuckle.do.payCost('Dire Fleet Daredevil');`);
  await cdp.until(`return window.__chuckle.state.playerGraveyard.some(c=>c.name==='Dire Fleet Daredevil')&&window.__chuckle.state.stack.length===1;`,5000,'Fiend cost paid');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Fiend of the Shadows')?.regenerationShields===1;`,20000,'Fiend shield resolves');
  await cdp.evaluate(`window.__chuckle.do.cast('Spit Flame');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`,5000,'Damage targeting');
  await cdp.evaluate(`window.__chuckle.do.target('Fiend of the Shadows','player');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Spit Flame');`,5000,'Damage cast');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerGraveyard.some(c=>c.name==='Spit Flame');`,20000,'Fiend regenerates');
  assert.equal(await cdp.evaluate(`const f=window.__chuckle.state.playerBattlefield.find(c=>c.name==='Fiend of the Shadows');return !!f&&f.tapped&&f.damageMarked===0&&f.regenerationShields===0;`),true);
  console.log('PASS: Fiend UI sacrifices a Human before its ability resolves and regenerates from lethal damage, tapping and clearing damage.');
  const oracleScenario={...vrondiss,name:'oracle-play-window',player:{battlefield:['Dark-Dweller Oracle','Anger'],mana:{C:1},library:['Forest','Swamp']}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(oracleScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Dark-Dweller Oracle');`,10000,'Oracle scenario');
  await cdp.evaluate(`window.__chuckle.do.activate('Dark-Dweller Oracle');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='abilityCost';`,5000,'Oracle sacrifice');
  await cdp.evaluate(`window.__chuckle.do.payCost('Anger');`);
  await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'Oracle activated');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerExile.some(c=>c.name==='Forest');`,20000,'Oracle exile');
  await cdp.evaluate(`window.__chuckle.do.playLand('Forest');`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Forest');`,5000,'Oracle land play');
  console.log('PASS: Dark-Dweller Oracle UI sacrifices a creature, exiles the top card, and permits its land play.');

  const chemisterScenario={...vrondiss,name:'chemister-linked-cast',player:{battlefield:['Izzet Chemister','Thousand-Year Elixir'],graveyard:['Explore'],mana:{R:3,C:3},library:['Forest','Swamp']}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(chemisterScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Izzet Chemister');`,10000,'Chemister scenario');
  await cdp.evaluate(`window.__chuckle.do.activate('Izzet Chemister');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='abilityPicker';`,5000,'Chemister first ability');
  await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.id.startsWith('btn-ability-')&&b.innerText.includes('Exile target')).click();`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='zoneTarget';`,5000,'Chemister graveyard target');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Izzet Chemister').tapped;`),false);
  await cdp.evaluate(`window.__chuckle.do.zoneTarget('Explore');`);
  await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'Chemister target announced');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerExile.some(c=>c.name==='Explore'&&c.linkedExile);`,20000,'Chemister linked exile');
  await cdp.evaluate(`window.__chuckle.do.activate('Thousand-Year Elixir');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`,5000,'Elixir target');
  await cdp.evaluate(`window.__chuckle.do.target('Izzet Chemister','player');`);
  await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'Elixir activated');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return !window.__chuckle.state.playerBattlefield.find(c=>c.name==='Izzet Chemister').tapped;`,20000,'Chemister untapped');
  await cdp.evaluate(`window.__chuckle.do.activate('Izzet Chemister');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='abilityPicker';`,5000,'Chemister second ability');
  await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.id.startsWith('btn-ability-')&&b.innerText.includes('Cast any number')).click();`);
  await cdp.until(`return window.__chuckle.state.playerGraveyard.some(c=>c.name==='Izzet Chemister')&&window.__chuckle.state.stack.length===1;`,5000,'Chemister sacrificed');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='resolutionCast';`,20000,'Chemister casting window');
  await cdp.evaluate(`window.__chuckle.do.chooseModes(0);`);
  await cdp.until(`const s=window.__chuckle.state;return s.stack.some(i=>i.card.name==='Explore')||['player','ai3'].some(side=>(s[side+'Graveyard']||[]).some(c=>c.name==='Explore'));`,5000,'Chemister free cast');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Forest');`,20000,'Explore resolves');
  console.log('PASS: Chemister UI announces its graveyard target, links Explore, sacrifices itself, and casts Explore free during resolution.');

  const daredevilScenario={...vrondiss,name:'daredevil-target-borrow',player:{hand:['Dire Fleet Daredevil'],mana:{R:1,C:3},library:['Forest','Swamp']},ai3:{graveyard:['Explore'],library:['Mountain']}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(daredevilScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Dire Fleet Daredevil');`,10000,'Daredevil scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Dire Fleet Daredevil');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Dire Fleet Daredevil');`,5000,'Daredevil cast');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='zoneTarget';`,20000,'Daredevil trigger announcement');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Graveyard[0].name;`),'Explore');
  await cdp.evaluate(`window.__chuckle.do.zoneTarget('Explore');`);
  await cdp.until(`const s=window.__chuckle.state;return !s.pendingZoneTarget&&(s.stack[0]?.targetCardId||s.ai3Exile.some(c=>c.name==='Explore'));`,5000,'Daredevil target announced');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.ai3Exile.some(c=>c.name==='Explore'&&c.castPermission);`,20000,'Daredevil exile permission');
  await cdp.evaluate(`window.__chuckle.do.cast('Explore');`);
  await cdp.until(`const s=window.__chuckle.state;return s.stack.some(i=>i.card.name==='Explore')||['player','ai3'].some(side=>(s[side+'Graveyard']||[]).some(c=>c.name==='Explore'));`,5000,'Daredevil borrowed cast');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.ai3Exile.some(c=>c.name==='Explore'&&!c.castPermission)&&window.__chuckle.state.stack.length===0;`,20000,'Daredevil exile replacement');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerHand[0].name;`),'Forest');
  console.log('PASS: Daredevil UI announces the fourth seat’s graveyard target, pays colorless mana to cast Explore, and exiles it after resolution.');

  const plunderScenario={...vrondiss,name:'memory-plunder-cast',player:{hand:['Memory Plunder'],mana:{B:4},library:['Forest','Swamp']},ai3:{graveyard:['Explore'],library:['Mountain']}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(plunderScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Memory Plunder');`,10000,'Plunder scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Memory Plunder');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='zoneTarget';`,5000,'Plunder target before cost');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerManaPool.B;`),4);
  await cdp.evaluate(`window.__chuckle.do.zoneTarget('Explore');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Memory Plunder');`,5000,'Plunder cast');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='resolutionCast';`,20000,'Plunder cast window');
  await cdp.evaluate(`window.__chuckle.do.chooseModes(0);`);
  await cdp.until(`const s=window.__chuckle.state;return s.stack.some(i=>i.card.name==='Explore')||['player','ai3'].some(side=>(s[side+'Graveyard']||[]).some(c=>c.name==='Explore'));`,5000,'Plunder free graveyard cast');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.ai3Graveyard.some(c=>c.name==='Explore')&&window.__chuckle.state.stack.length===0;`,20000,'Plunder ownership disposal');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerHand[0].name;`),'Forest');
  console.log('PASS: Memory Plunder UI targets before payment and casts the chosen opponent’s sorcery free from their graveyard during resolution.');
  const emptyManaOpponent={battlefield:[],library:['Forest','Swamp']};
  const ventmawScenario={...vrondiss,name:'ventmaw-retained-mana',phase:'declareAttackers',player:{battlefield:['Savage Ventmaw'],hand:['Explore'],library:['Forest','Swamp']},ai:emptyManaOpponent,ai2:emptyManaOpponent,ai3:emptyManaOpponent};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(ventmawScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Savage Ventmaw');`,10000,'Ventmaw scenario');
  await cdp.evaluate(`window.__chuckle.do.attack('Savage Ventmaw','ai3');`);
  await cdp.until(`const s=window.__chuckle.state;if(s.playerManaPool.R===3&&s.playerManaPool.G===3)return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'Ventmaw attack mana');
  await cdp.until(`const s=window.__chuckle.state;if(s.currentPhase==='main2')return true;const b=document.querySelector('[data-cm-combat-primary=passToDamage] .combat-bar__btn--primary,[data-cm-combat-primary=resolveDamage] .combat-bar__btn--primary');if(s.currentPhase==='declareBlockers'&&b&&!b.disabled)b.click();else if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,30000,'Ventmaw second main phase');
  assert.equal(await cdp.evaluate(`const p=window.__chuckle.state.playerManaPool;return p.R+p.G;`),6);
  const ventmawSaved=await cdp.evaluate(`return window.__chuckle.do.save();`);
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(ventmawSaved)});`);
  await cdp.until(`return window.__chuckle.state.playerManaPool.lots?.length===1;`,10000,'Ventmaw mana save/load');
  await cdp.evaluate(`window.__chuckle.do.cast('Explore');`);
  await cdp.until(`const s=window.__chuckle.state;return s.stack.some(i=>i.card.name==='Explore')||s.playerGraveyard.some(c=>c.name==='Explore');`,5000,'Ventmaw mana pays spell');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Forest');`,20000,'Ventmaw Explore resolves');
  assert.equal(await cdp.evaluate(`const p=window.__chuckle.state.playerManaPool;return p.R+p.G;`),4);
  console.log('PASS: Ventmaw UI stacks its mana trigger, retains all six through combat and save/load, and spends two in the second main phase.');

  const throneScenario={...vrondiss,name:'golden-throne-mana',player:{battlefield:['The Golden Throne','Anger'],library:['Forest']}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(throneScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='The Golden Throne');`,10000,'Throne scenario');
  await cdp.evaluate(`window.__chuckle.do.activate('The Golden Throne');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='abilityCost';`,5000,'Throne sacrifice');
  await cdp.evaluate(`window.__chuckle.do.payCost('Anger');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='manaColor';`,5000,'Throne color combinations');
  await cdp.evaluate(`window.__chuckle.do.chooseColor('RGG');`);
  await cdp.until(`const s=window.__chuckle.state;return s.playerManaPool.R===1&&s.playerManaPool.G===2&&s.playerGraveyard.some(c=>c.name==='Anger');`,5000,'Throne RGG mana');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.stack.length;`),0);
  console.log('PASS: The Golden Throne UI sacrifices a creature and immediately adds a chosen three-color combination, including repeated colors.');

  const klauthScenario={...vrondiss,name:'klauth-mana-allocation',phase:'declareAttackers',player:{battlefield:['Klauth, Unrivaled Ancient','Anger','Scourge of Valkas'],hand:['Explore'],library:['Forest','Swamp']},ai:emptyManaOpponent,ai2:emptyManaOpponent,ai3:emptyManaOpponent};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(klauthScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Klauth, Unrivaled Ancient');`,10000,'Klauth scenario');
  await cdp.evaluate(`window.__chuckle.do.attack('Klauth, Unrivaled Ancient','Anger','ai3');`);
  await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='manaAllocation')return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'Klauth color allocation');
  assert.equal(await cdp.evaluate(`return window.__chuckle.do.prompt().amount;`),6);
  for(const [color,n] of [['Red',2],['Green',4]]){
    await cdp.evaluate(`const input=document.querySelector('input[aria-label="${color} mana"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'${n}');input.dispatchEvent(new Event('input',{bubbles:true}));`);
    await cdp.until(`return document.querySelector('input[aria-label="${color} mana"]')?.value==='${n}';`,5000,'Klauth '+color);
  }
  await cdp.until(`return [...document.querySelectorAll('button')].some(b=>b.innerText==='Add mana'&&!b.disabled);`,5000,'Klauth allocation complete');
  await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.innerText==='Add mana').click();`);
  await cdp.until(`return window.__chuckle.state.playerManaPool.R===2&&window.__chuckle.state.playerManaPool.G===4;`,5000,'Klauth mixed pool');
  await cdp.evaluate(`window.__chuckle.do.activate('Scourge of Valkas');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='manaPayment';`,5000,'Klauth cannot pay activation');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.stack.length;`),0);
  await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='Cancel').click();`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind!=='manaPayment';`,5000,'Close unpayable activation');
  await cdp.until(`const s=window.__chuckle.state;if(s.currentPhase==='main2')return true;const b=document.querySelector('[data-cm-combat-primary=passToDamage] .combat-bar__btn--primary,[data-cm-combat-primary=resolveDamage] .combat-bar__btn--primary');if(s.currentPhase==='declareBlockers'&&b&&!b.disabled)b.click();else if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,30000,'Klauth second main');
  await cdp.evaluate(`window.__chuckle.do.cast('Explore');`);
  await cdp.until(`const s=window.__chuckle.state;return s.stack.some(i=>i.card.name==='Explore')||s.playerGraveyard.some(c=>c.name==='Explore');`,5000,'Klauth pays spell');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Forest');`,20000,'Klauth Explore resolves');
  assert.equal(await cdp.evaluate(`const p=window.__chuckle.state.playerManaPool;return p.R+p.G;`),4);
  console.log('PASS: Klauth UI allocates six mana through real color inputs, refuses spending it on Scourge of Valkas, retains it through combat, and pays for Explore.');
  const throneLifeScenario={...vrondiss,name:'throne-lethal-life',player:{life:1,battlefield:['The Golden Throne'],hand:["Phyrexian Rager"],mana:{B:3},library:['Forest','Swamp']}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(throneLifeScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==="Phyrexian Rager");`,10000,'Throne life scenario');
  await cdp.evaluate(`window.__chuckle.do.cast("Phyrexian Rager");`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==="Phyrexian Rager");`,5000,'Rager stack');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerExile.some(c=>c.name==='The Golden Throne');`,20000,'Throne replaces lethal life loss');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerLife;`),1);
  assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return !!s.gameOver||!!s.seats.player.eliminated;`),false);
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerHand.length;`),1);
  const throneDeckScenario={...vrondiss,name:'throne-two-player-failed-draw',seats:vrondiss.seats.slice(0,2),player:{life:40,battlefield:['The Golden Throne'],hand:['Explore'],mana:{G:3},library:[]}};
  delete throneDeckScenario.ai2;delete throneDeckScenario.ai3;
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(throneDeckScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Explore');`,10000,'Throne two-player draw scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Explore');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Explore');`,5000,'Explore stack');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`const s=window.__chuckle.state;return s.playerLife===1&&s.playerExile.some(c=>c.name==='The Golden Throne');`,20000,'Throne replaces failed draw');
  assert.equal(await cdp.evaluate(`return !!window.__chuckle.state.gameOver||!!window.__chuckle.state.playerDeckedOut;`),false);
  console.log('PASS: The Golden Throne UI replaces lethal life loss and a failed draw, including the final two-player game-over check.');
  const feldonScenario={...vrondiss,name:'feldon-graveyard-copy',phase:'main2',player:{battlefield:['Feldon of the Third Path'],graveyard:['Phyrexian Rager','Explore'],mana:{R:3},library:['Forest','Swamp']}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(feldonScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Feldon of the Third Path');`,10000,'Feldon scenario');
  await cdp.evaluate(`window.__chuckle.do.activate('Feldon of the Third Path');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='zoneTarget';`,5000,'Feldon graveyard target');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerManaPool.R;`),3);
  await cdp.evaluate(`window.__chuckle.do.zoneTarget('Phyrexian Rager','player');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.originalCard?.name==='Feldon of the Third Path');`,5000,'Feldon activation on stack');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerManaPool.R;`),0);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`const s=window.__chuckle.state;return s.playerBattlefield.some(c=>c.name==='Phyrexian Rager'&&c.isToken)&&s.playerHand.some(c=>c.name==='Forest');`,20000,'Feldon token and ETB');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerLife;`),39);
  const feldonSaved=await cdp.evaluate(`return window.__chuckle.do.save();`);
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(feldonSaved)});`);
  await cdp.until(`return window.__chuckle.state.delayedDepartures?.length===1;`,10000,'Feldon delayed sacrifice save/load');
  assert.equal(await cdp.evaluate(`const s=window.__chuckle.state,t=s.playerBattlefield.find(c=>c.isToken);return /Artifact/.test(t.typeLine)&&t.permanentKeywords.includes('haste')&&s.delayedDepartures[0].cardId===t.instanceId;`),true);
  await cdp.evaluate(`window.__chuckle.do.nextStep();`);
  await cdp.until(`const s=window.__chuckle.state;if(s.stack.some(i=>i.card.delayedDeparture))return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'Feldon delayed sacrifice on stack');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.some(c=>c.isToken);`),true);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return !window.__chuckle.state.playerBattlefield.some(c=>c.isToken);`,20000,'Feldon token sacrificed');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerGraveyard.filter(c=>c.name==='Phyrexian Rager').length;`),1);
  console.log('PASS: Feldon UI targets a graveyard creature before paying, creates an artifact token with haste and its ETB, preserves it through save/load, and stacks its delayed sacrifice.');
  const renewalOpp={hand:['Swamp'],library:Array(9).fill('Forest')};
  const forgottenScenario={...vrondiss,name:'forgotten-creation-redraw',phase:'untap',player:{battlefield:['Forgotten Creation'],hand:['Anger','Swamp'],library:['Forest','Island','Mountain','Plains']},ai:renewalOpp,ai2:renewalOpp,ai3:renewalOpp};
  for(const accept of [false,true]){
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(forgottenScenario)});`);
    await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Forgotten Creation');`,10000,'Forgotten Creation scenario');
    await cdp.evaluate(`window.__chuckle.do.nextStep();`);
    await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='chooseOne')return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'Forgotten Creation choice');
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerHand.length;`),2);
    await cdp.evaluate(`window.__chuckle.do.choose(${accept?0:1});`);
    await cdp.until(`return window.__chuckle.do.prompt()?.kind!=='chooseOne';`,5000,'Forgotten Creation answered');
    assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.playerHand.map(c=>c.name);`),accept?['Forest','Island']:['Anger','Swamp']);
  }
  console.log('PASS: Forgotten Creation UI offers both keeping and replacing the hand, drawing exactly the number discarded.');
  const grinderScenario={...vrondiss,name:'ruin-grinder-wheel',player:{battlefield:['The Golden Throne','Ruin Grinder'],hand:['Anger'],library:Array(9).fill('Forest')},ai:renewalOpp,ai2:renewalOpp,ai3:renewalOpp};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(grinderScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Ruin Grinder');`,10000,'Ruin Grinder scenario');
  await cdp.evaluate(`window.__chuckle.do.activate('The Golden Throne');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='abilityCost';`,5000,'Grinder sacrifice cost');
  await cdp.evaluate(`window.__chuckle.do.payCost('Ruin Grinder');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='manaColor';`,5000,'Throne colors before Grinder resolves');
  await cdp.evaluate(`window.__chuckle.do.chooseColor('RGG');`);
  await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='chooseOne')return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'Ruin Grinder hand choice');
  assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return ['player','ai','ai2','ai3'].map(side=>s[side+'Hand'].length);`),[1,1,1,1]);
  await cdp.evaluate(`window.__chuckle.do.choose(0);`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind!=='chooseOne';`,5000,'Ruin Grinder answered');
  assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return ['player','ai','ai2','ai3'].map(side=>s[side+'Hand'].length);`),[7,7,7,7]);
  console.log('PASS: Ruin Grinder UI waits for the human choice before all four selected players discard and draw seven.');
  const wharfOpp={battlefield:[],library:['Forest','Swamp']};
  const wharfScenario={...vrondiss,name:'wharf-optional-loot',phase:'declareBlockers',player:{battlefield:[{name:'Wharf Infiltrator',attacking:'ai3'}],hand:['Forest'],library:['Phyrexian Rager','Swamp'],mana:{C:2}},ai:wharfOpp,ai2:wharfOpp,ai3:wharfOpp};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(wharfScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Wharf Infiltrator');`,10000,'Wharf scenario');
  await cdp.until(`const b=document.querySelector('[data-cm-combat-primary=passToDamage] .combat-bar__btn--primary,[data-cm-combat-primary=resolveDamage] .combat-bar__btn--primary');if(b&&!b.disabled){b.click();return true;}return false;`,5000,'Wharf combat damage');
  await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='chooseOne')return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'Wharf optional draw');
  await cdp.evaluate(`window.__chuckle.do.choose(0);`);
  await cdp.until(`return !!window.__chuckle.state.pendingDiscardRequest;`,5000,'Wharf discard after draw');
  assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.playerHand.map(c=>c.name);`),['Forest','Phyrexian Rager']);
  await cdp.evaluate(`window.__chuckle.do.discard('Phyrexian Rager');`);
  await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='payGate')return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'Wharf separate Eldrazi payment');
  await cdp.evaluate(`window.__chuckle.do.chooseModes(0);`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.isToken&&/Eldrazi Horror/.test(c.typeLine));`,10000,'Wharf Eldrazi token');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerManaPool.C;`),0);
  const wharfEmptyScenario={...wharfScenario,name:'wharf-discard-before-deck-loss',player:{battlefield:[{name:'Wharf Infiltrator',attacking:'ai3'},'The Golden Throne'],hand:['Forest','Swamp'],library:[]}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(wharfEmptyScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='The Golden Throne');`,10000,'Wharf failed draw scenario');
  await cdp.until(`const b=document.querySelector('[data-cm-combat-primary=passToDamage] .combat-bar__btn--primary,[data-cm-combat-primary=resolveDamage] .combat-bar__btn--primary');if(b&&!b.disabled){b.click();return true;}return false;`,5000,'Wharf second combat damage');
  await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='chooseOne')return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'Wharf empty-library choice');
  await cdp.evaluate(`window.__chuckle.do.choose(0);`);
  await cdp.until(`return !!window.__chuckle.state.pendingDiscardRequest;`,5000,'Wharf still must discard');
  assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return s.playerLife===40&&s.playerBattlefield.some(c=>c.name==='The Golden Throne')&&!s.gameOver;`),true);
  await cdp.evaluate(`window.__chuckle.do.discard('Forest');`);
  await cdp.until(`const s=window.__chuckle.state;return s.playerLife===1&&s.playerExile.some(c=>c.name==='The Golden Throne');`,10000,'Throne replacement follows discard');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerGraveyard.some(c=>c.name==='Forest');`),true);
  console.log('PASS: Wharf UI offers looting, draws before the discard choice, stacks the separate Eldrazi payment, and waits for the discard before handling a failed-draw loss.');
  const sisterScenario={...vrondiss,name:'sister-stack-counter',activePlayer:'ai3',priority:'player',player:{hand:['Sister of Silence'],mana:{U:5},library:['Forest']},ai3:{library:['Forest','Swamp']},stack:[{card:'Explore',controller:'ai3'},{card:'Anger',controller:'ai3'}]};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(sisterScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Sister of Silence');`,10000,'Sister flash scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Sister of Silence');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Sister of Silence');`,5000,'Sister cast with flash');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='zoneTarget';`,20000,'Sister announces stack target');
  assert.deepEqual(await cdp.evaluate(`return window.__chuckle.do.prompt().candidates;`),['Explore']);
  await cdp.evaluate(`window.__chuckle.do.zoneTarget('Explore','ai3');`);
  await cdp.until(`return !window.__chuckle.state.pendingZoneTarget;`,5000,'Sister target announced');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.ai3Graveyard.some(c=>c.name==='Explore');`,20000,'Sister counters buried Explore');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Hand.length;`),0);
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Battlefield.some(c=>c.name==='Anger');`),true);
  const sisterTriggerScenario={...sisterScenario,name:'sister-counters-trigger',ai3:{battlefield:['Phyrexian Rager'],library:['Forest']},stack:[{card:'Phyrexian Rager',controller:'ai3',etbTrigger:true}]};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(sisterTriggerScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Sister of Silence');`,10000,'Sister trigger target scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Sister of Silence');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Sister of Silence');`,5000,'Second Sister cast');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='zoneTarget';`,20000,'Sister triggered ability target');
  await cdp.evaluate(`window.__chuckle.do.zoneTarget('Phyrexian Rager ETB Trigger','ai3');`);
  await cdp.until(`return !window.__chuckle.state.pendingZoneTarget;`,5000,'Trigger target announced');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.stack.length===0;`,20000,'Sister counters Rager trigger');
  assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return s.ai3Hand.length===0&&s.ai3Life===40&&s.ai3Battlefield.some(c=>c.name==='Phyrexian Rager');`),true);
  console.log('PASS: Sister of Silence UI casts with flash, announces a legal buried spell target while excluding creature spells, and counters a triggered ability without affecting its source.');
  const drownOpp={library:['Forest','Swamp']};
  for(const mode of [0,1]){
    const drownScenario={...vrondiss,name:'drown-loch-mode-'+mode,activePlayer:'ai3',priority:'player',player:{hand:['Drown in the Loch'],mana:{U:1,B:1},library:['Forest']},ai:drownOpp,ai2:drownOpp,ai3:{...drownOpp,graveyard:Array(mode===0?2:4).fill('Forest'),battlefield:mode===1?['Anger']:[]},stack:mode===0?[{card:'Explore',controller:'ai3'},{card:'Anger',controller:'ai3'}]:[]};
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(drownScenario)});`);
    await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Drown in the Loch');`,10000,'Drown scenario');
    await cdp.evaluate(`window.__chuckle.do.cast('Drown in the Loch');`);
    await cdp.until(`return window.__chuckle.do.prompt()?.kind==='castModalChoice';`,5000,'Drown mode choice');
    await cdp.evaluate(`window.__chuckle.do.chooseModes(${mode});`);
    if(mode===0){
      await cdp.until(`return window.__chuckle.do.prompt()?.kind==='zoneTarget';`,5000,'Drown stack target');
      assert.deepEqual(await cdp.evaluate(`return window.__chuckle.do.prompt().candidates;`),['Explore']);
      await cdp.evaluate(`window.__chuckle.do.zoneTarget('Explore','ai3');`);
    }else{
      await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`,5000,'Drown creature target');
      await cdp.evaluate(`window.__chuckle.do.target('Anger','ai3');`);
    }
    await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Drown in the Loch');`,5000,'Drown cast');
    await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
    await cdp.until(`return window.__chuckle.state.playerGraveyard.some(c=>c.name==='Drown in the Loch');`,20000,'Drown resolution');
    if(mode===0){
      await cdp.until(`return window.__chuckle.state.ai3Graveyard.some(c=>c.name==='Explore');`,20000,'Drown counters Explore');
      assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return s.ai3Hand.length===0&&s.ai3Battlefield.some(c=>c.name==='Anger');`),true);
    }else assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return !s.ai3Battlefield.some(c=>c.name==='Anger')&&s.ai3Graveyard.some(c=>c.name==='Anger');`),true);
  }
  console.log('PASS: Drown in the Loch UI chooses both modes, filters stack targets by their controller’s graveyard, counters a buried spell, and destroys a fourth-seat creature.');
  const natureOpp={library:['Forest','Swamp']};
  for(const [mode,name,zone] of [[0,'Sol Ring','battlefield'],[1,'Black Market','battlefield'],[2,'Anger','graveyard']]){
    const natureScenario={...vrondiss,name:'return-nature-'+mode,player:{hand:['Return to Nature'],mana:{G:2},library:['Forest']},ai:natureOpp,ai2:natureOpp,ai3:{...natureOpp,[zone]:[name]}};
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(natureScenario)});`);
    await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Return to Nature');`,10000,'Return to Nature scenario');
    await cdp.evaluate(`window.__chuckle.do.cast('Return to Nature');`);
    await cdp.until(`return window.__chuckle.do.prompt()?.kind==='castModalChoice';`,5000,'Nature mode');
    await cdp.evaluate(`window.__chuckle.do.chooseModes(${mode});`);
    await cdp.until(`return window.__chuckle.do.prompt()?.kind==='${mode===2?'zoneTarget':'targeting'}';`,5000,'Nature target');
    await cdp.evaluate(`window.__chuckle.do.${mode===2?'zoneTarget':'target'}('${name}','ai3');`);
    await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Return to Nature');`,5000,'Nature cast');
    await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
    await cdp.until(`return window.__chuckle.state.playerGraveyard.some(c=>c.name==='Return to Nature');`,20000,'Nature resolution');
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3${mode===2?'Exile':'Graveyard'}.some(c=>c.name==='${name}');`),true);
  }
  console.log('PASS: Return to Nature UI selects each mode before paying and targets the fourth seat’s artifact, enchantment, or graveyard card in the correct zone.');
  const millOpp={library:['Forest','Swamp']};
  for(const source of ['Nephalia Drownyard','Zellix, Sanity Flayer']){
    const millScenario={...vrondiss,name:'targeted-mill-'+source,player:{battlefield:source==='Nephalia Drownyard'?[source,'Zellix, Sanity Flayer']:[source],mana:{U:1,B:1,C:1},library:['Forest']},ai:millOpp,ai2:millOpp,ai3:{library:['Anger','Phyrexian Rager','Forest','Swamp']}};
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(millScenario)});`);
    await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='${source}');`,10000,'Targeted mill scenario');
    await cdp.evaluate(`window.__chuckle.do.activate('${source}');`);
    await cdp.until(`if(window.__chuckle.do.prompt()?.kind==='zoneTarget')return true;const b=[...document.querySelectorAll('button[id^="btn-ability-"]')].find(b=>b.innerText.includes('mills'));if(b)b.click();return false;`,5000,'Choose player to mill');
    assert.deepEqual(await cdp.evaluate(`return window.__chuckle.do.prompt().candidates;`),['PLAYER','AI','AI2','AI3']);
    await cdp.evaluate(`window.__chuckle.do.zoneTarget('AI3','ai3');`);
    await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.originalCard?.name==='${source}');`,5000,'Mill ability on stack');
    await cdp.until(`const s=window.__chuckle.state;if(s.ai3Graveyard.length===3)return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'Chosen player mills');
    assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return s.stack.filter(i=>i.card.originalCard?.name==='Zellix, Sanity Flayer').length;`),1);
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.filter(c=>c.isToken).length;`),0);
    await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
    await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.isToken);`,20000,'One Horror for the mill batch');
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.filter(c=>c.isToken).length;`),1);
    assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return ['player','ai','ai2','ai3'].map(side=>s[side+'Graveyard'].length);`),[0,0,0,3]);
  }
  console.log('PASS: Nephalia Drownyard and Zellix UI choose a player before paying and tapping, mill that seat only, and stack exactly one Horror trigger for two milled creatures.');
  const aberrationScenario={...vrondiss,name:'aberration-reveal-through-land',player:{battlefield:['Consuming Aberration','Zellix, Sanity Flayer'],hand:['Explore'],mana:{G:2},library:['Forest','Swamp']},ai:{graveyard:['Mountain'],library:['Anger','Forest','Swamp']},ai2:{graveyard:['Mountain'],library:['Forest','Island']},ai3:{graveyard:['Mountain'],library:['Anger','Sol Ring']}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(aberrationScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Explore');`,10000,'Aberration scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Explore');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.originalCard?.name==='Consuming Aberration');`,5000,'Aberration cast trigger');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.stack.length;`),2);
  await cdp.until(`const s=window.__chuckle.state;if(s.aiGraveyard.length===3)return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'Aberration reveals through land');
  assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return ['player','ai','ai2','ai3'].map(side=>s[side+'Graveyard'].map(c=>c.name));`),[[],['Mountain','Anger','Forest'],['Mountain','Forest'],['Mountain','Anger','Sol Ring']]);
  assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return s.stack.length===1&&s.stack[0].card.name==='Explore'&&!s.playerBattlefield.some(c=>c.isToken);`),true);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Forest');`,20000,'Original spell resolves after Aberration');
  assert.equal(await cdp.evaluate(`return !!window.__chuckle.state.ai3DeckedOut;`),false);
  console.log('PASS: Consuming Aberration UI stacks its cast trigger above Explore, reveals each opponent through a land or the end of their library, and does not falsely trigger Zellix.');
  const graziOpp={library:['Forest','Swamp']};
  for(const bounce of [false,true]){
    const graziScenario={...vrondiss,name:'grazilaxx-bounce-'+bounce,phase:'declareBlockers',player:{battlefield:['Grazilaxx, Illithid Scholar',{name:'Anger',attacking:'ai3',blockedBy:['Bogardan Hellkite']}],library:['Forest','Swamp']},ai:graziOpp,ai2:graziOpp,ai3:{...graziOpp,battlefield:['Bogardan Hellkite']}};
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(graziScenario)});`);
    await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Grazilaxx, Illithid Scholar');`,10000,'Grazilaxx scenario');
    await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='mayGate')return true;const b=document.querySelector('[data-cm-combat-primary=passToDamage] .combat-bar__btn--primary,[data-cm-combat-primary=resolveDamage] .combat-bar__btn--primary');if(b&&!b.disabled)b.click();else if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'Grazilaxx blocked-creature choice');
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Life;`),40);
    await cdp.evaluate(`window.__chuckle.do.chooseModes(${bounce?0:1});`);
    await cdp.until(`return window.__chuckle.do.prompt()?.kind!=='mayGate';`,5000,'Grazilaxx bounce answered');
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerHand.some(c=>c.name==='Anger');`),bounce);
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Grazilaxx, Illithid Scholar');`),true);
  }
  const graziDrawScenario={...vrondiss,name:'grazilaxx-draw-batch',phase:'declareBlockers',player:{battlefield:['Grazilaxx, Illithid Scholar',{name:'Anger',attacking:'ai3'},{name:'Phyrexian Rager',attacking:'ai3'}],library:['Forest','Swamp']},ai:graziOpp,ai2:graziOpp,ai3:graziOpp};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(graziDrawScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Phyrexian Rager');`,10000,'Grazilaxx damage scenario');
  await cdp.until(`const b=document.querySelector('[data-cm-combat-primary=passToDamage] .combat-bar__btn--primary,[data-cm-combat-primary=resolveDamage] .combat-bar__btn--primary');if(b&&!b.disabled){b.click();return true;}return false;`,5000,'Grazilaxx combat damage');
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.originalCard?.name==='Grazilaxx, Illithid Scholar');`,10000,'Grazilaxx counterable draw');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerHand.length;`),0);
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.stack.length;`),1);
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Forest');`,20000,'Grazilaxx draw resolves');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerHand.length;`),1);
  console.log('PASS: Grazilaxx UI offers both bounce choices before combat damage and stacks one draw for two creatures connecting with the same player.');
  const purifyOpp={battlefield:['Sol Ring'],library:['Forest','Swamp']};
  const purifyScenario={...vrondiss,name:'druid-purification-choices',player:{battlefield:['Sol Ring'],hand:['Druid of Purification'],mana:{G:4},library:['Forest']},ai:purifyOpp,ai2:purifyOpp,ai3:purifyOpp};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(purifyScenario)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Druid of Purification');`,10000,'Druid scenario');
  await cdp.evaluate(`window.__chuckle.do.cast('Druid of Purification');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Druid of Purification');`,5000,'Druid cast');
  await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='chooseOne')return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'Druid human choice');
  assert.deepEqual(await cdp.evaluate(`return window.__chuckle.do.prompt().labels;`),['Sol Ring (AI)','Sol Ring (AI2)','Sol Ring (AI3)','Choose nothing']);
  assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return ['player','ai','ai2','ai3'].map(side=>s[side+'Battlefield'].filter(c=>c.name==='Sol Ring').length);`),[1,1,1,1]);
  await cdp.evaluate(`window.__chuckle.do.choose(0);`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind!=='chooseOne';`,5000,'All Druid choices settled');
  assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return ['player','ai','ai2','ai3'].map(side=>s[side+'Battlefield'].filter(c=>c.name==='Sol Ring').length);`),[1,0,0,0]);
  const purifyOffTurn={...purifyScenario,name:'druid-starting-with-controller',activePlayer:'ai',priority:'player',player:purifyOpp,ai2:{...purifyOpp,battlefield:['Sol Ring','Druid of Purification']},stack:[{card:'Druid of Purification',controller:'ai2',etbTrigger:true}]};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(purifyOffTurn)});`);
  await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='chooseOne')return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'Druid off-turn human choice');
  assert.deepEqual(await cdp.evaluate(`return window.__chuckle.do.prompt().labels;`),['Sol Ring (AI3) — already chosen','Sol Ring (PLAYER) — already chosen','Sol Ring (AI)','Choose nothing']);
  assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return ['player','ai','ai2','ai3'].map(side=>s[side+'Battlefield'].filter(c=>c.name==='Sol Ring').length);`),[1,1,1,1]);
  await cdp.evaluate(`window.__chuckle.do.choose(2);`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind!=='chooseOne';`,5000,'Off-turn choices settled');
  assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return ['player','ai','ai2','ai3'].map(side=>s[side+'Battlefield'].filter(c=>c.name==='Sol Ring').length);`),[0,0,1,0]);
  console.log('PASS: Druid of Purification UI collects choices before destroying anything, shows earlier choices, and starts with its controller even on another player’s turn.');
} finally {
  cdp.close();
}
