// The top-5,000 dead rows through the table (EDHREC clusters 469–478).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster469';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-469-478', fixtures: ['edhrec-jace-469', 'edhrec-mathemagics-470', 'edhrec-survivors-471', 'edhrec-kalitas-472', 'edhrec-compleated-473', 'edhrec-treasure-474', 'edhrec-gitrog-475', 'edhrec-saga-476', 'edhrec-puzzle-477', 'edhrec-brimaz-478'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 469a — Jace, the Mind Sculptor: the human's +2 looks at the top of AI's
  // library and puts the Shivan Dragon on the bottom.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Jace, the Mind Sculptor', counters: { loyalty: 3 } }], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [], library: ['Shivan Dragon', ...Array(7).fill('Mountain')] } });
  await t.cdp.evaluate(`window.__chuckle.do.activate('Jace, the Mind Sculptor');`);
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='zoneTarget')return true;if(p?.kind!=='abilityPicker')return false;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/Look at the top card of target player/i.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, 'the +2 target');
  await t.act("zoneTarget('AI','ai')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='peekTop'`, 'the look');
  await shot('469-jace');
  await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([q.cards[0].instanceId]);return true;`);
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.aiLibrary.at(-1)?.name==='Shivan Dragon'`, 'the bottom');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Jace, the Mind Sculptor').counters.loyalty, s.logHistory.some(l => /Shivan/.test(l))], [5, false], 'loyalty 5; the Dragon never named');
  console.log("PASS 469a: Jace, the Mind Sculptor — the human's +2 puts the Shivan Dragon from the top of AI's library on the bottom.");

  // 470a — Mathemagics: the human casts it with X = 2 and draws four.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Mathemagics'], battlefield: [], mana: { U: 2, C: 4 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Mathemagics")`);
  await t.cdp.until(`return !!document.querySelector('input[type="number"]');`, 5000, 'the X input');
  await t.cdp.evaluate(`const input=document.querySelector('input[type="number"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'2');input.dispatchEvent(new Event('input',{bubbles:true}));`);
  await t.cdp.until(`const b=[...document.querySelectorAll('button')].find(b=>/Pay & (Cast|Activate)/.test(b.innerText));if(b&&!b.disabled){b.click();return true;}return false;`, 5000, 'the payment');
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Mathemagics')`, 'the draw');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerHand.length, s.playerLibrary.length], [4, 4], 'four cards drawn: two to the second');
  await shot('470-mathemagics');
  console.log('PASS 470a: Mathemagics — the human casts it with X = 2 and draws four cards.');

  // 471a — Elturel Survivors: the human attacks AI, who controls three
  // Forests; the 0/4 shows 3/4 while it attacks.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Elturel Survivors'], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: ['Forest', 'Forest', 'Forest'] } });
  await t.act('attack("Elturel Survivors","ai")');
  // Its myriad copies are declined: the Survivors alone attacks.
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.pendingResolutionChoice?.resumeKey==='myriad'){window.__chuckle.do.resolutionChoice([]);return false;}if(!s.stack.length&&!p)return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`, 30000, 'the attack');
  const shown = await t.cdp.evaluate(`const c=[...document.querySelectorAll('.mtg-card-container')].find(e=>e.textContent.includes('Elturel Survivors')&&!e.closest('[role=dialog]'));return c?(c.textContent.match(/(\\d+)\\/(\\d+)/)||[])[0]||null:null;`);
  s = await t.raw(); t.noFallback(s);
  assert.equal(shown, '3/4', `the attacking Survivors shows 3/4 (saw ${shown})`);
  await shot('471-elturel-survivors');
  console.log("PASS 471a: Elturel Survivors — attacking AI, who controls three Forests, the 0/4 shows 3/4.");

  // 472a — Kalitas, Traitor of Ghet: the human's Lightning Bolt kills AI's
  // Grizzly Bears, which is exiled instead, and the human gets a 2/2 Zombie.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: ['Kalitas, Traitor of Ghet'], mana: { R: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'] } });
  await t.act(`cast("Lightning Bolt")`);
  await t.aimAt('Grizzly Bears', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiExile.some(c=>c.name==='Grizzly Bears')`, 'the exile');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiGraveyard.length, s.playerBattlefield.filter(c => c.isToken && /Zombie/.test(c.typeLine || '')).length], [0, 1], 'exiled, not dead; one Zombie');
  await shot('472-kalitas');
  console.log("PASS 472a: Kalitas, Traitor of Ghet — the human's Lightning Bolt exiles AI's Grizzly Bears instead, and the human gets a 2/2 Zombie.");

  // 473a — compleated: the human casts Nissa, Ascended Animist with five
  // mana, paying 4 life for both {G/P}; she enters with 3 loyalty, not 7.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Nissa, Ascended Animist'], battlefield: [], mana: { G: 2, C: 3 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Nissa, Ascended Animist")`);
  await t.cdp.until(`const s=window.__chuckle.state;if(s.playerBattlefield.some(c=>c.name==='Nissa, Ascended Animist'))return true;const b=[...document.querySelectorAll('button')].find(b=>/^Pay (?:[0-9]+ life )?& Cast$/.test(b.innerText.trim()));if(b&&!b.disabled)b.click();if(s.stack.length&&s.priorityPlayer==='player'&&!window.__chuckle.do.prompt())window.__chuckle.do.pass();return false;`, 20000, 'Nissa');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Nissa, Ascended Animist').counters.loyalty, s.playerLife], [3, 36], 'loyalty 3 after 4 life paid');
  await shot('473-nissa');
  console.log('PASS 473a: Nissa, Ascended Animist — paid with 4 life for both {G/P}, she enters with 3 loyalty.');

  // 474a — Vraska, Betrayal's Sting: the human's −2 turns AI's Grizzly Bears
  // into a Treasure artifact.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: "Vraska, Betrayal's Sting", counters: { loyalty: 6 } }], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'] } });
  await t.cdp.evaluate(`window.__chuckle.do.activate("Vraska, Betrayal's Sting");`);
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='targeting'||!!window.__chuckleFlags?.targeting)return true;if(p?.kind!=='abilityPicker')return false;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/becomes a Treasure/i.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, 'the −2 target');
  await t.aimAt('Grizzly Bears', 'ai');
  await t.progress(`!s.stack.length&&!p&&/Treasure/.test(s.aiBattlefield.find(c=>c.name==='Grizzly Bears')?.typeLine||'')`, 'the Treasure');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiBattlefield.find(c => c.name === 'Grizzly Bears').typeLine, s.playerBattlefield[0].counters.loyalty], ['Artifact — Treasure', 4], "a Treasure; Vraska at 4");
  await shot('474-vraska');
  console.log("PASS 474a: Vraska, Betrayal's Sting — the human's −2 turns AI's Grizzly Bears into a Treasure artifact.");

  // 475a — Thalia and The Gitrog Monster: the human attacks, sacrifices their
  // Forest, and draws a card.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Thalia and The Gitrog Monster', 'Forest', 'Grizzly Bears'], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  await t.act('attack("Thalia and The Gitrog Monster","ai")');
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.playerGraveyard.length&&!s.stack.length)return true;const f=s.playerBattlefield.find(c=>c.name==='Forest');const el=f&&document.getElementById('cost-pick-'+f.instanceId);if(el&&!el.dataset.picked){el.click();el.dataset.picked='1';return false;}const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 20000, 'the sacrifice');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerGraveyard.map(c => c.name), s.playerHand.length], [['Forest'], 1], 'the Forest sacrificed, a card drawn');
  await shot('475-gitrog');
  console.log('PASS 475a: Thalia and The Gitrog Monster — attacking, the human sacrifices their Forest and draws a card.');

  // 476a — There and Back Again: the human casts it, and chapter I keeps AI's
  // Grizzly Bears from blocking while the Saga stays.
  await t.act('holdAi(true)');
  await t.load({ hand: ['There and Back Again'], battlefield: [], mana: { R: 2, C: 3 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'] } });
  await t.act(`cast("There and Back Again")`);
  await t.progress(`p?.kind==='castModalChoice'||p?.kind==='zoneTarget'||p?.kind==='targeting'||!!window.__chuckleFlags?.targeting||s.aiBattlefield.some(c=>(c.cantBlockWhile||[]).length)`, 'chapter I');
  if (!(await t.raw()).aiBattlefield.some(c => (c.cantBlockWhile || []).length)) await t.aimAt('Grizzly Bears', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiBattlefield.some(c=>c.name==='Grizzly Bears'&&(c.cantBlockWhile||[]).length)`, 'the lock');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiBattlefield.find(c => c.name === 'Grizzly Bears').cantBlockWhile[0].controller, 'player', "locked while the human keeps the Saga");
  await shot('476-there-and-back-again');
  console.log("PASS 476a: There and Back Again — chapter I keeps AI's Grizzly Bears from blocking while the human keeps the Saga.");

  // 477a — Teferi's Puzzle Box: on the human's draw step, their hand of three
  // (after the turn's draw) goes to the bottom, and they draw three.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Grizzly Bears', 'Lightning Bolt'], battlefield: ["Teferi's Puzzle Box"], library: Array(8).fill('Island') },
    { phase: 'upkeep', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate("window.__chuckle.do.nextStep();");
  await t.progress(`!s.stack.length&&!p&&s.playerLibrary.slice(-3).some(c=>c.name==='Grizzly Bears')`, 'the box');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerHand.map(c => c.name), s.playerLibrary.slice(-3).map(c => c.name).sort()], [['Island', 'Island', 'Island'], ['Grizzly Bears', 'Island', 'Lightning Bolt']],
    'three new cards; the old hand at the bottom');
  await shot('477-puzzle-box');
  console.log("PASS 477a: Teferi's Puzzle Box — on the human's draw step their hand goes to the bottom and they draw as many.");

  // 478a — Brimaz, King of Oreskos: the human blocks AI's attacking Craw Wurm
  // with Brimaz, and a Cat Soldier token enters blocking it too.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Brimaz, King of Oreskos'], library: Array(8).fill('Plains') },
    { phase: 'declareBlockers', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: [{ name: 'Craw Wurm', attacking: 'player', tapped: true }] } });
  await t.cdp.evaluate("window.__chuckle.do.block('Brimaz, King of Oreskos','Craw Wurm');");
  await t.cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>/Confirm Blocks|Declare Blockers/i.test(b.textContent)&&!b.disabled);if(b)b.click();return b?.textContent||null;");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&/Cat Soldier/.test(c.typeLine||c.name||'')&&c.blocking)`, 'the Cat');
  s = await t.raw(); t.noFallback(s);
  const wurm = s.aiBattlefield.find(c => c.name === 'Craw Wurm');
  assert.equal((wurm?.blockedBy || []).length, 2, 'Brimaz and the Cat Soldier both block the Wurm');
  await shot('478-brimaz');
  console.log("PASS 478a: Brimaz, King of Oreskos — blocking AI's Craw Wurm, Brimaz makes a Cat Soldier that blocks it too.");

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
