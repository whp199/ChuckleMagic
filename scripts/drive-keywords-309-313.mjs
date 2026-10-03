// The top-5,000 dead rows through the table (EDHREC clusters 309–313).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster309';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-309-313', fixtures: ['edhrec-chosen-mana-309', 'edhrec-energy-310', 'edhrec-counterspells-311', 'edhrec-riders-312', 'edhrec-copies-313'] });
// Passes priority (and steps on) for the human until `condition` holds.
const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const button = async re => t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
const option = async re => { await button(re); await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()));`, 5000, 'Resolve'); await button('/^Resolve [(]1/'); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 309a — Manamorphose: the human picks {U}{R} from the fifteen splits, and
  // draws a card after.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Manamorphose'], battlefield: [], mana: { R: 1, C: 1 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Manamorphose')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='chosenMana'`, 'the mana choice');
  s = await t.raw();
  assert.equal(s.pendingResolutionChoice.labels.length, 15, 'every split of two');
  await shot('309-manamorphose');
  await option('/^[{]U[}][{]R[}]$/');
  await t.progress(`!s.stack.length&&!p&&s.playerHand.length===1`, 'the draw');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerManaPool.U, s.playerManaPool.R], [1, 1], 'the chosen split');
  console.log('PASS 309a: Manamorphose — the human adds {U}{R} and draws a card.');

  // 309b — Coalition Relic: at the human's first main phase its two charge
  // counters become {G}{G}.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Coalition Relic', counters: { charge: 2 } }], library: Array(8).fill('Plains') }, { phase: 'draw' });
  await walk(`s.pendingResolutionChoice?.resumeKey==='chosenMana'`, 'the Relic', 30000);
  await option('/^[{]G[}][{]G[}]$/');
  await t.progress(`!s.stack.length&&!p&&s.playerManaPool.G===2`, 'the green mana');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Coalition Relic').counters?.charge || 0, 0, 'the counters removed');
  console.log("PASS 309b: Coalition Relic — at the human's first main phase two charge counters become {G}{G}.");

  // 310a — Aether Hub: the human pays {E} for {G}.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Aether Hub'], library: Array(8).fill('Plains') }, { phase: 'main1', playerCounters: { player: { energy: 1 } } });
  await t.act("activate('Aether Hub')");
  await t.cdp.until(`return window.__chuckle.do.prompt()?.kind==='manaColor';`, 5000, 'the colour');
  await t.act("chooseColor('G')");
  await t.cdp.until(`const s=window.__chuckle.state;return s.playerManaPool.G===1&&!(s.playerCounters?.player?.energy);`, 5000, 'the mana');
  s = await t.raw(); t.noFallback(s);
  console.log('PASS 310a: Aether Hub — the human pays {E} for {G}.');

  // 310b — Lightning Runner: the human attacks with six energy, the trigger
  // adds two, and the human pays eight; their creatures untap and a second
  // combat follows.
  await t.act('holdAi(false)');
  await t.load({ hand: [], battlefield: ['Lightning Runner', 'Grizzly Bears'], library: Array(8).fill('Plains') },
    { phase: 'main1', playerCounters: { player: { energy: 6 } }, ai: { ...t.base.ai, battlefield: [] } });
  await walk(`s.currentPhase==='declareAttackers'&&s.combatOrdinal===1&&!s.attackersDeclared`, 'the combat', 40000);
  await t.act("attack('Lightning Runner','ai')");
  await t.progress(`p?.kind==='payGate'`, 'the energy gate');
  await shot('310-lightning-runner');
  await option('/^Pay 8/');
  await t.progress(`!s.stack.length&&!p&&(s.extraCombats||[]).length===1`, 'the second combat');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerCounters?.player?.energy || 0, 0, 'eight paid');
  assert.ok(!s.playerBattlefield.find(c => c.name === 'Lightning Runner').tapped, 'the Runner untapped');
  console.log('PASS 310b: Lightning Runner — the human pays eight {E}; their creatures untap and another combat follows.');
  await t.act('holdAi(true)');

  // 311a — Memory Lapse: the AI's Divination is countered and put on top of
  // the AI's library.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Memory Lapse'], battlefield: [], mana: { U: 1, C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', activePlayer: 'ai', priority: 'ai', ai: { ...t.base.ai, hand: ['Divination'], mana: { U: 1, C: 2 }, battlefield: [] } });
  s = await t.raw();
  await t.act(`aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(s.aiHand[0].instanceId)}}])`);
  await t.cdp.until(`const s=window.__chuckle.state;return s.stack.some(i=>i.card.name==='Divination')&&s.priorityPlayer==='player';`, 15000, 'Divination on the stack');
  await t.act("cast('Memory Lapse')");
  await t.progress(`!s.stack.length&&!p&&s.aiLibrary[0]?.name==='Divination'`, 'the Divination on top');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.aiGraveyard.some(c => c.name === 'Divination'), 'not into the graveyard');
  console.log("PASS 311a: Memory Lapse — the AI's Divination is countered onto the top of its library.");

  // 311b — Dazzling Denial: with Birds of Paradise out, the AI must pay {4};
  // it has three mana left, so its Divination is countered.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Dazzling Denial'], battlefield: ['Birds of Paradise'], mana: { U: 1, C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', activePlayer: 'ai', priority: 'ai', ai: { ...t.base.ai, hand: ['Divination'], mana: { U: 1, C: 5 }, battlefield: [] } });
  s = await t.raw();
  await t.act(`aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(s.aiHand[0].instanceId)}}])`);
  await t.cdp.until(`const s=window.__chuckle.state;return s.stack.some(i=>i.card.name==='Divination')&&s.priorityPlayer==='player';`, 15000, 'Divination on the stack');
  await t.act("cast('Dazzling Denial')");
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Divination')`, 'the Divination countered');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiHand.length, 0, 'it drew nothing');
  assert.ok(s.logHistory.some(l => /pay \{4\}/.test(l)), 'the Bird made it {4}');
  await shot('311-dazzling-denial');
  console.log('PASS 311b: Dazzling Denial — with a Bird the AI must pay {4}; it cannot, and its Divination is countered.');

  // 312a — Ghoulish Impetus: the human's Lightning Bolt kills their own
  // enchanted Grizzly Bears; at the end step the Aura returns on the Hill Giant.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: ['Grizzly Bears', 'Hill Giant', { name: 'Ghoulish Impetus', attachedToName: 'Grizzly Bears' }, 'Mountain'],
    mana: { R: 1 }, library: Array(8).fill('Plains') }, { phase: 'main2' });
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Ghoulish Impetus')`, 'the Aura in the graveyard');
  // At the end step the Aura returns, and the human picks what it enchants.
  await walk(`s.pendingAsEntersChoice?.kind==='auraAttachment'`, 'the Aura returning', 40000);
  await t.act(`chooseAttachment(window.__chuckle.state.pendingAsEntersChoice.options[0])`);
  await t.progress(`s.playerBattlefield.some(c=>c.name==='Ghoulish Impetus')`, 'the Aura back');
  s = await t.raw(); t.noFallback(s);
  const giant = s.playerBattlefield.find(c => c.name === 'Hill Giant');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Ghoulish Impetus').attachedTo, giant.instanceId, 'on the Hill Giant');
  await shot('312-ghoulish-impetus');
  console.log("PASS 312a: Ghoulish Impetus — its creature dies, and at the end step it returns on the human's Hill Giant.");

  // 312b — Wilhelt, the Rotcleaver: at the human's end step they sacrifice a
  // Zombie token and draw a card.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Wilhelt, the Rotcleaver', { name: 'Walking Corpse', isToken: true }], library: Array(8).fill('Plains') }, { phase: 'main2' });
  s = await t.raw();
  const zombie = s.playerBattlefield.find(c => c.name === 'Walking Corpse').instanceId;
  await walk(`s.pendingResolutionChoice?.resumeKey==='sacrificeGate'`, 'the sacrifice question', 30000);
  await t.cdp.evaluate(`document.getElementById(${JSON.stringify(`cost-pick-${zombie}`)}).click();`);
  await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;`, 5000, 'Confirm');
  await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
  await t.progress(`!s.stack.length&&!p&&s.playerHand.length===1`, 'the draw');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.playerBattlefield.some(c => c.instanceId === zombie), 'the Zombie sacrificed');
  console.log("PASS 312b: Wilhelt, the Rotcleaver — at the human's end step they sacrifice a Zombie and draw a card.");

  // 313a — Storm of Saruman: the human's second spell this turn, Thalia, is
  // copied; the copy is a token that isn't legendary, so both stay.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt', 'Thalia, Guardian of Thraben'], battlefield: ['Storm of Saruman'], mana: { R: 1, W: 1, C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('AI', 'ai', 1);
  await t.progress(`!s.stack.length&&!p`, 'the Bolt');
  await t.act("cast('Thalia, Guardian of Thraben')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.name==='Thalia, Guardian of Thraben').length===2`, 'two Thalias');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!/Legendary/.test(s.playerBattlefield.find(c => c.name === 'Thalia, Guardian of Thraben' && c.isToken).typeLine), 'the copy is not legendary');
  await shot('313-storm-of-saruman');
  console.log("PASS 313a: Storm of Saruman — the human's second spell, Thalia, is copied as a token that isn't legendary.");

  // 313b — Tataru Taru: the human casts it and offers the AI a card; the AI
  // draws off its own turn, and the human gets a tapped Treasure.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Tataru Taru'], battlefield: [], mana: { W: 1, C: 1 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  s = await t.raw();
  const aiHand = s.aiHand.length;
  await t.act("cast('Tataru Taru')");
  await t.progress(`p?.kind==='zoneTarget'`, 'the opponent');
  await t.act("zoneTarget('AI')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&/Treasure/.test(c.name))`, 'the Treasure');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiHand.length, aiHand + 1, 'the AI drew');
  assert.equal(s.playerHand.length, 1, 'the human drew');
  console.log("PASS 313b: Tataru Taru — the human draws, the AI takes the offered card, and the human gets a Treasure.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
