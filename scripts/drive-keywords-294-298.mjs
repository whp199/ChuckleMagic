// The top-5,000 dead rows through the table (EDHREC clusters 294–298).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster294';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-294-298', fixtures: ['edhrec-reflexive-294', 'edhrec-discard-batches-295', 'edhrec-reflexive-payments-296', 'edhrec-rad-counters-297', 'edhrec-courts-298'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const idOf = (state, zone, name) => state[zone].find(c => c.name === name)?.instanceId;
const button = async re => t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
const option = async re => { await button(re); await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()));`, 5000, 'Resolve'); await button('/^Resolve [(]1/'); };
// Passes priority (and steps on) for the human until `condition` holds.
const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 294a — Grist, the Hunger Tide's −2: the human sacrifices the Llanowar
  // Elves in the gate's question; the reflexive ability goes on the stack and
  // the human aims its destroy at the AI's Hill Giant.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Grist, the Hunger Tide', counters: { loyalty: 3 } }, 'Llanowar Elves'], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  s = await t.raw();
  const elvesId = idOf(s, 'playerBattlefield', 'Llanowar Elves');
  await t.act("activate('Grist, the Hunger Tide')");
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return true;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/sacrifice a creature/i.test(b.textContent));if(!b)return false;b.click();return true;`, 8000, 'the −2');
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='sacrificeGate'`, 'the sacrifice question');
  await shot('294-grist-sacrifice');
  await t.cdp.evaluate(`document.getElementById(${JSON.stringify(`cost-pick-${elvesId}`)}).click();`);
  await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;`, 5000, 'Confirm');
  await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
  await t.aimAt('Hill Giant', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Hill Giant')`, 'the reflexive destroy');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Llanowar Elves'), 'the Elves sacrificed');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Grist, the Hunger Tide').counters.loyalty, 1, 'paid −2');
  assert.ok(s.logHistory.some(l => /reflexive ability goes on the stack/.test(l)), 'the reflexive ability stacked');
  console.log("PASS 294a: Grist's −2 — the human sacrifices the Llanowar Elves, and the reflexive ability destroys the AI's Hill Giant.");

  // 294b — Eden, Seat of the Sanctum: the human pays {5} and taps it; two
  // cards are milled, the human sacrifices Eden in the gate's question, and
  // aims the reflexive return at the Hill Giant card in their graveyard.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Eden, Seat of the Sanctum'], graveyard: ['Hill Giant'], mana: { C: 5 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  s = await t.raw();
  const edenId = idOf(s, 'playerBattlefield', 'Eden, Seat of the Sanctum');
  await t.act(`activate(${JSON.stringify('Eden, Seat of the Sanctum')})`);
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return true;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/Mill two/i.test(b.textContent));if(!b)return false;b.click();return true;`, 8000, 'the mill ability');
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='sacrificeGate'`, 'the sacrifice question');
  s = await t.raw();
  assert.equal(s.playerLibrary.length, 6, 'two cards milled first');
  await shot('294-eden-sacrifice');
  await t.cdp.evaluate(`document.getElementById(${JSON.stringify(`cost-pick-${edenId}`)}).click();`);
  await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;`, 5000, 'Confirm');
  await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
  await t.aimAt('Hill Giant', 'player');
  await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Hill Giant')`, 'the reflexive return');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Eden, Seat of the Sanctum'), 'Eden sacrificed');
  assert.ok(!s.playerHand.some(c => c.name === 'Eden, Seat of the Sanctum'), 'another card, not Eden');
  console.log("PASS 294b: Eden — two cards milled, the human sacrifices Eden, and the reflexive ability returns the Hill Giant card to hand.");

  // 295a — Magmakin Artillerist: the human's Faithless Looting discards two
  // cards in one choice; the Artillerist triggers once, for 2 to each opponent.
  await t.act('holdAi(true)');
  await t.load({ battlefield: ['Magmakin Artillerist', 'Mountain'], hand: ['Faithless Looting', 'Forest', 'Lightning Bolt'], library: Array(8).fill('Island') }, { phase: 'main1' });
  s = await t.raw();
  const lives = ['ai', 'ai2', 'ai3'].map(seat => s[seat + 'Life']);
  await t.act("cast('Faithless Looting')");
  await t.progress('!!s.pendingDiscardRequest', 'the discard choice');
  await t.act("discard('Forest','Lightning Bolt')");
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Lightning Bolt')&&s.aiLife<${lives[0]}`, 'the Artillerist');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(['ai', 'ai2', 'ai3'].map(seat => s[seat + 'Life']), lives.map(n => n - 2), 'two to each opponent, once');
  assert.equal(s.logHistory.filter(l => /Magmakin Artillerist/.test(l) && /trigger\(s\) go on the Stack/.test(l)).length, 1, 'one trigger for the two cards');
  console.log('PASS 295a: Magmakin Artillerist — the human discards two cards to Faithless Looting; one trigger deals 2 to each opponent.');

  // 295b — Inti, Seneschal of the Sun, both abilities: the human attacks with
  // the Grizzly Bears and pays the discard; the reflexive counter goes on the
  // Bears (trample), and the discard exiles the top card, playable until the
  // human's next end step.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Plains'], battlefield: ['Inti, Seneschal of the Sun', 'Grizzly Bears'], library: Array(8).fill('Island') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const intiBears = idOf(s, 'playerBattlefield', 'Grizzly Bears');
  await t.act("attack('Grizzly Bears','ai')");
  await t.progress(`p?.kind==='payGate'||!!document.querySelector('[role="dialog"]')`, 'the discard');
  await shot('295-inti-discard');
  await button('/^Discard 1 card/');
  await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()));`, 5000, 'Resolve');
  await button('/^Resolve [(]1/');
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.instanceId===${JSON.stringify(intiBears)})?.counters?.['+1/+1']||0)===1&&s.playerExile.some(c=>c.castPermission)`, 'the counter and the exile');
  s = await t.raw(); t.noFallback(s);
  assert.match(JSON.stringify(s.playerBattlefield.find(c => c.instanceId === intiBears)), /trample/, 'the Bears gain trample');
  assert.ok(s.playerExile.find(c => c.castPermission).castPermission.closesAtEndStep, 'playable until the next end step');
  console.log("PASS 295b: Inti — the human discards as they attack: the reflexive counter and trample on the Grizzly Bears, and the discard exiles a card playable until their next end step.");
  // 296a — Electro, Assaulting Battery: the human's Lightning Bolt kills their
  // own Electro; the leave trigger asks how much {X} to pay (three Mountains
  // left: up to 3), and the reflexive ability asks which player takes it.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: ['Electro, Assaulting Battery', 'Mountain', 'Mountain', 'Mountain', 'Mountain'], library: Array(8).fill('Plains') }, { phase: 'main1' });
  s = await t.raw();
  const ai2Life = s.ai2Life;
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('Electro, Assaulting Battery', 'player');
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='reflexivePayment'`, 'the X question');
  await shot('296-electro-x');
  await option('/^Pay \\{3\\} \\(X = 3\\)/');
  await t.progress('!!s.pendingPlayerChoice', 'the player');
  await t.act("choosePlayer('ai2')");
  await t.progress(`!s.stack.length&&!p&&!s.pendingPlayerChoice&&s.ai2Life<${ai2Life}`, 'the damage');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.ai2Life, ai2Life - 3, 'X = 3 to AI2');
  // Electro's own cast trigger added {R}: the Bolt's Mountain, then {3} from two Mountains and that {R}.
  assert.equal(s.playerBattlefield.filter(c => c.name === 'Mountain' && c.tapped).length, 3, 'the Bolt and the {3}');
  assert.equal(s.playerManaPool.R, 0, 'the floating {R} spent');
  console.log("PASS 296a: Electro — the human pays {X} = 3 as Electro leaves, and the reflexive ability deals 3 to the AI2 seat they choose.");

  // 296b — Guide of Souls: the human attacks with the Grizzly Bears and pays
  // three energy; the reflexive ability puts two +1/+1 counters and a flying
  // counter on the Bears, which become an Angel.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Guide of Souls', 'Grizzly Bears'], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', playerCounters: { player: { energy: 3 } }, ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const guideBears = idOf(s, 'playerBattlefield', 'Grizzly Bears');
  await t.act("attack('Grizzly Bears','ai')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='reflexivePayment'`, 'the energy');
  await shot('296-guide-energy');
  await option('/^Pay \\{E\\}\\{E\\}\\{E\\}/');
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.instanceId===${JSON.stringify(guideBears)})?.counters?.flying||0)===1`, 'the counters');
  s = await t.raw(); t.noFallback(s);
  const angel = s.playerBattlefield.find(c => c.instanceId === guideBears);
  assert.equal(angel.counters['+1/+1'], 2, 'two +1/+1 counters');
  assert.match(JSON.stringify(angel), /Angel/, 'an Angel');
  assert.equal(s.playerCounters?.player?.energy || 0, 0, 'three energy paid');
  console.log("PASS 296b: Guide of Souls — the human pays three energy as they attack: two +1/+1 counters and a flying counter on the Grizzly Bears, now an Angel.");
  // 297a — rad counters: the human starts their turn with three rad counters;
  // after the draw, the precombat main phase's rad trigger mills three
  // (Plains, Hill Giant, Divination): two nonland — 2 life and 2 rad counters.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Plains'], library: ['Island', 'Plains', 'Hill Giant', 'Divination', 'Island', 'Island', 'Island', 'Island'] },
    { phase: 'upkeep', playerCounters: { player: { rad: 3 } } });
  s = await t.raw();
  const radLife = s.playerLife;
  await walk(`s.currentPhase==='main1'&&!s.stack.length&&s.playerGraveyard.length===3`, 'the rad mill', 45000);
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerGraveyard.map(c => c.name), ['Plains', 'Hill Giant', 'Divination'], 'three milled after the draw');
  assert.equal(s.playerLife, radLife - 2, 'two nonland: 2 life');
  assert.equal(s.playerCounters?.player?.rad, 1, 'two rad counters lost');
  // The counter left shows on the human's plate.
  assert.equal(await t.cdp.evaluate(`return document.querySelector('[data-cm-player-counter="player:rad"]')?.textContent.trim()||null;`), 'Rad 1', 'the rad chip');
  await shot('297-rad-mill');
  console.log('PASS 297a: rad counters — at the human\'s precombat main phase three rad counters mill three; two nonland cost 2 life and 2 rad counters.');

  // 297b — Mirelurk Queen: the human casts it and chooses AI3 for its two rad counters.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Mirelurk Queen'], battlefield: ['Island', 'Forest', 'Forest', 'Forest', 'Forest'], library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Mirelurk Queen')");
  await t.progress('!!s.pendingPlayerChoice', 'the player');
  await t.act("choosePlayer('ai3')");
  await t.progress(`!s.stack.length&&!p&&!s.pendingPlayerChoice&&(s.playerCounters?.ai3?.rad||0)===2`, 'the rad counters');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!(s.playerCounters?.ai?.rad) && !(s.playerCounters?.ai2?.rad), 'only AI3');
  console.log("PASS 297b: Mirelurk Queen — the human chooses AI3, who gets two rad counters.");
  // 298a — Court of Garenbrig: the human is the monarch; at their upkeep they
  // choose the Grizzly Bears and the Llanowar Elves for its two counters,
  // and the monarch's doubling makes each a +2/+2 counter pair.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Court of Garenbrig', 'Grizzly Bears', 'Llanowar Elves'], library: Array(8).fill('Plains') },
    { phase: 'untap', monarch: 'player' });
  s = await t.raw();
  const gBears = idOf(s, 'playerBattlefield', 'Grizzly Bears'), gElves = idOf(s, 'playerBattlefield', 'Llanowar Elves');
  await walk(`!!s.pendingZoneTarget`, 'the distribution', 30000);
  await shot('298-garenbrig-targets');
  for (const id of [gBears, gElves]) await t.cdp.evaluate(`document.getElementById(${JSON.stringify(`cost-pick-${id}`)}).click();`);
  await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;`, 5000, 'Confirm');
  await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.instanceId===${JSON.stringify(gElves)})?.counters?.['+1/+1']||0)===2`, 'the doubled counters');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.instanceId === gBears).counters['+1/+1'], 2, 'the Bears: one, doubled');
  console.log("PASS 298a: Court of Garenbrig — the monarch human chooses two creatures for its counters, and the monarch's doubling makes two each.");

  // 298b — Court of Ire: the human is the monarch; at their upkeep it deals 7
  // instead of 2, and the human aims it at the AI's 6/6 Hill Giant, which dies.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Court of Ire'], library: Array(8).fill('Plains') },
    { phase: 'untap', monarch: 'player', ai: { ...t.base.ai, battlefield: [{ name: 'Hill Giant', counters: { '+1/+1': 3 } }] } });
  await walk(`p?.kind==='zoneTarget'||p?.kind==='targeting'||!!window.__chuckleFlags?.targeting||!!s.pendingZoneTarget`, 'the Court of Ire target', 30000);
  await t.aimAt('Hill Giant', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Hill Giant')`, 'the 7 damage');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.logHistory.some(l => /deals 7 damage/.test(l)), '7, the monarch\'s');
  console.log("PASS 298b: Court of Ire — at the monarch human's upkeep it deals 7 instead of 2, killing the AI's 6/6 Hill Giant.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
