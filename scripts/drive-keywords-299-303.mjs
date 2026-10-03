// The top-5,000 dead rows through the table (EDHREC clusters 299–303).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster299';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-299-303', fixtures: ['edhrec-token-copies-299', 'edhrec-token-copies-300', 'edhrec-extra-combats-301', 'edhrec-goad-302', 'edhrec-cost-reductions-303'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
// Passes priority (and steps on) for the human until `condition` holds.
const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
const copiesOf = (s, seat, name) => s[seat + 'Battlefield'].filter(c => c.isToken && c.name === name);
const button = async re => t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
const option = async re => { await button(re); await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()));`, 5000, 'Resolve'); await button('/^Resolve [(]1/'); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 299a — Clone Legion: the human targets AI2 and gets a token copy of each
  // of AI2's creatures.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Clone Legion'], battlefield: [], mana: { U: 2, C: 7 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai2: { ...t.base.ai2, battlefield: ['Hill Giant', 'Grizzly Bears'] } });
  await t.act("cast('Clone Legion')");
  await t.aimAt('AI2', 'ai2', 2);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&c.name==='Grizzly Bears')`, 'the copies');
  s = await t.raw(); t.noFallback(s);
  assert.equal(copiesOf(s, 'player', 'Hill Giant').length, 1, 'a Hill Giant copy');
  assert.equal(copiesOf(s, 'player', 'Grizzly Bears').length, 1, 'a Grizzly Bears copy');
  assert.equal(s.ai2Battlefield.length, 2, "AI2's creatures stay");
  await shot('299-clone-legion');
  console.log("PASS 299a: Clone Legion — the human targets AI2 and gets a token copy of its Hill Giant and Grizzly Bears.");

  // 299b — Hazel of the Rootbloom at the human's end step: the human aims the
  // trigger at the Squirrel Mob token, and two copies of it are created.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Hazel of the Rootbloom', { name: 'Squirrel Mob', isToken: true }, { name: 'Grizzly Bears', isToken: true }], library: Array(8).fill('Plains') },
    { phase: 'main2' });
  await walk(`p?.kind==='zoneTarget'||p?.kind==='targeting'||!!window.__chuckleFlags?.targeting||!!s.pendingZoneTarget`, 'the Hazel target', 30000);
  await shot('299-hazel-target');
  await t.aimAt('Squirrel Mob', 'player');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.isToken&&c.name==='Squirrel Mob').length===3`, 'the two copies');
  s = await t.raw(); t.noFallback(s);
  assert.equal(copiesOf(s, 'player', 'Grizzly Bears').length, 1, 'the Bears token is not copied');
  console.log("PASS 299b: Hazel of the Rootbloom — at the human's end step the trigger copies the Squirrel Mob token twice.");

  // 299c — Flamerush Rider: the human attacks with it and the Hill Giant; the
  // trigger copies the Giant tapped and attacking, the human names the AI as
  // its defender, and the copy is exiled at end of combat.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Flamerush Rider', 'Hill Giant'], library: Array(8).fill('Plains') }, { phase: 'declareAttackers' });
  await t.act("attack('Flamerush Rider','Hill Giant','ai')");
  await walk(`p?.kind==='zoneTarget'||p?.kind==='targeting'||!!window.__chuckleFlags?.targeting||!!s.pendingZoneTarget`, 'the Rider target', 30000);
  await t.aimAt('Hill Giant', 'player');
  await t.progress(`s.pendingAsEntersChoice?.kind==='attackingDefender'`, 'whom the copy attacks');
  await shot('299-rider-defender');
  await option('/^Chandra$/');
  await t.progress(`!s.pendingAsEntersChoice&&s.playerBattlefield.some(c=>c.isToken&&c.name==='Hill Giant')`, 'the copy');
  s = await t.raw();
  const copy = copiesOf(s, 'player', 'Hill Giant')[0];
  assert.ok(copy.tapped && copy.attacking && copy.attackingPlayer === 'ai', 'tapped and attacking the AI');
  await t.act('holdAi(false)');
  await walk(`s.currentPhase==='main2'&&!s.stack.length`, 'combat over', 45000);
  s = await t.raw(); t.noFallback(s);
  assert.equal(copiesOf(s, 'player', 'Hill Giant').length, 0, 'the copy is gone');
  assert.equal(s.aiLife, 31, 'nine to the AI: the Rider, the Giant and its copy');
  assert.ok(s.logHistory.some(l => /exiles 1 token\(s\) created by "Flamerush Rider"/.test(l)), 'exiled at end of combat');
  console.log("PASS 299c: Flamerush Rider — the human's attack copies the Hill Giant tapped and attacking, and the copy is exiled at end of combat.");

  // 300a — Twinflame: the human targets the Hill Giant and the Grizzly Bears,
  // pays strive's {2}{R} for the second, and the hasty copies are exiled as
  // the end step begins.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Twinflame'], battlefield: ['Hill Giant', 'Grizzly Bears'], mana: { R: 2, C: 3 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Twinflame')");
  await t.cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`, 5000, 'the Twinflame targets');
  await t.act("target('Hill Giant','player')");
  await t.act("target('Grizzly Bears','player')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&c.name==='Grizzly Bears')`, 'the copies');
  s = await t.raw(); t.noFallback(s);
  assert.equal(copiesOf(s, 'player', 'Hill Giant').length, 1, 'a Hill Giant copy');
  assert.match(JSON.stringify(copiesOf(s, 'player', 'Grizzly Bears')[0]), /haste/i, 'with haste');
  assert.deepEqual([s.playerManaPool.R, s.playerManaPool.C], [0, 0], "strive's {2}{R} paid");
  await shot('300-twinflame');
  await walk(`s.currentPhase==='end'&&!s.stack.length&&!s.playerBattlefield.some(c=>c.isToken)`, 'the end-step exile', 40000);
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.some(c => c.name === 'Hill Giant' && !c.isToken), 'the Giant itself stays');
  console.log("PASS 300a: Twinflame — the human copies the Hill Giant and the Grizzly Bears for strive's {2}{R} more; the hasty copies are exiled at the end step.");

  // 300b — Mimic Vat: the human's Lightning Bolt kills the AI's Hill Giant;
  // the human takes the Vat's imprint, then pays {3} and taps it for a hasty
  // copy of the Giant.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: ['Mimic Vat'], mana: { R: 1, C: 3 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('Hill Giant', 'ai');
  await t.progress(`p?.kind==='mayGate'`, 'the imprint');
  await shot('300-mimic-vat-imprint');
  await t.act('chooseModes(0)');
  await t.progress(`!s.stack.length&&!p&&s.aiExile.some(c=>c.name==='Hill Giant')`, 'the imprint resolves');
  await t.act("activate('Mimic Vat')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&c.name==='Hill Giant')`, 'the copy');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiExile.find(c => c.name === 'Hill Giant').exiledBy?.name, 'Mimic Vat', 'exiled with the Vat');
  assert.match(JSON.stringify(copiesOf(s, 'player', 'Hill Giant')[0]), /haste/i, 'with haste');
  assert.ok(s.playerBattlefield.find(c => c.name === 'Mimic Vat').tapped, 'the Vat tapped');
  console.log("PASS 300b: Mimic Vat — the human imprints the AI's dead Hill Giant and makes a hasty copy of it.");

  // 300c — Flameshadow Conjuring: the human casts the Grizzly Bears and pays
  // {R} for a hasty copy.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Grizzly Bears'], battlefield: ['Flameshadow Conjuring', 'Mountain'], mana: { G: 2 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Grizzly Bears')");
  await t.progress(`p?.kind==='payGate'||!!document.querySelector('[role="dialog"]')`, 'the {R}');
  await shot('300-flameshadow-pay');
  await button('/^Pay/');
  await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()))||!document.querySelector('[role="dialog"]');`, 5000, 'pay chosen');
  await t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>/^Resolve [(]1/.test(b.textContent.trim()));if(b)b.click();`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&c.name==='Grizzly Bears')`, 'the copy');
  s = await t.raw(); t.noFallback(s);
  assert.match(JSON.stringify(copiesOf(s, 'player', 'Grizzly Bears')[0]), /haste/i, 'with haste');
  assert.ok(s.playerBattlefield.find(c => c.name === 'Mountain').tapped, '{R} paid');
  console.log("PASS 300c: Flameshadow Conjuring — the human pays {R} as the Grizzly Bears enter, for a hasty copy.");

  // 301a — Full Throttle: the human casts it in the precombat main phase,
  // then attacks the AI with the Grizzly Bears in each of the three combats
  // that follow; the Bears untap as each combat begins.
  await t.act('holdAi(false)');
  await t.load({ hand: ['Full Throttle'], battlefield: ['Grizzly Bears'], mana: { R: 2, C: 4 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Full Throttle')");
  await t.progress(`!s.stack.length&&!p&&(s.extraCombats||[]).length===1`, 'the combats');
  s = await t.raw();
  const aiLife = s.aiLife;
  for (const n of [1, 2, 3]) {
    await walk(`s.currentPhase==='declareAttackers'&&s.combatOrdinal===${n}&&!s.attackersDeclared`, `combat ${n}`, 40000);
    s = await t.raw();
    assert.ok(!s.playerBattlefield.find(c => c.name === 'Grizzly Bears').tapped, `the Bears untapped for combat ${n}`);
    await t.act("attack('Grizzly Bears','ai')");
    await walk(`s.currentPhase==='endCombat'||s.currentPhase==='main2'`, `combat ${n} damage`, 40000);
  }
  await walk(`s.currentPhase==='main2'&&!s.stack.length`, 'the postcombat main phase', 40000);
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiLife, aiLife - 6, 'two damage in each of three combats');
  await shot('301-full-throttle');
  console.log('PASS 301a: Full Throttle — two additional combats after the main phase; the Grizzly Bears untap as each begins and deal 6 to the AI.');

  // 301b — All-Out Assault: cast in the precombat main phase, it adds a
  // combat and a main phase; the human's attackers untap as they attack, so
  // they attack again in the regular combat.
  await t.act('holdAi(false)');
  await t.load({ hand: ['All-Out Assault'], battlefield: ['Grizzly Bears', 'Hill Giant'], mana: { R: 1, W: 1, B: 1, C: 2 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('All-Out Assault')");
  await t.progress(`!s.stack.length&&!p&&(s.extraCombats||[]).length===1`, 'the additional combat');
  s = await t.raw();
  const before = s.aiLife;
  await walk(`s.currentPhase==='declareAttackers'&&s.combatOrdinal===1&&!s.attackersDeclared`, 'the first combat', 40000);
  await t.act("attack('Grizzly Bears','Hill Giant','ai')");
  await t.progress(`(s.turnUntapRiders||[]).length===0`, 'the untap');
  s = await t.raw();
  assert.ok(s.playerBattlefield.filter(c => ['Grizzly Bears', 'Hill Giant'].includes(c.name)).every(c => !c.tapped), 'untapped as they attack');
  await walk(`s.currentPhase==='declareAttackers'&&s.combatOrdinal===2&&!s.attackersDeclared`, 'the second combat', 60000);
  await t.act("attack('Grizzly Bears','Hill Giant','ai')");
  await walk(`s.currentPhase==='main2'&&!s.stack.length&&s.combatOrdinal===2`, 'the second main phase', 40000);
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiLife, before - 14, 'a 3/3 and a 4/4 twice');
  console.log('PASS 301b: All-Out Assault — an additional combat and main phase; the attackers untap as they attack, and deal 14 to the AI over two combats.');
  await t.act('holdAi(true)');

  // 302a — Geode Rager: the human plays a Forest; the landfall trigger aims
  // at AI2, and both of AI2's creatures are goaded by the human.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Forest'], battlefield: ['Geode Rager'], library: Array(8).fill('Plains') },
    { phase: 'main1', ai2: { ...t.base.ai2, battlefield: ['Hill Giant', 'Grizzly Bears'] } });
  await t.act("playLand('Forest')");
  await t.aimAt('AI2', 'ai2', 2);
  await t.progress(`!s.stack.length&&!p&&s.ai2Battlefield.every(c=>(c.goads||[]).some(g=>g.controller==='player'))`, 'the goad');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.aiBattlefield.every(c => !(c.goads || []).length), "the AI's creatures are not goaded");
  console.log("PASS 302a: Geode Rager — the human's landfall goads each creature AI2 controls.");

  // 302b — Spectacular Showdown: the human puts a double strike counter on the
  // AI's Hill Giant and goads it.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Spectacular Showdown'], battlefield: [], mana: { R: 1, C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await t.act("cast('Spectacular Showdown')");
  await t.aimAt('Hill Giant', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiBattlefield.some(c=>c.name==='Hill Giant'&&(c.counters?.['double strike']||0)===1)`, 'the counter');
  s = await t.raw(); t.noFallback(s);
  assert.ok((s.aiBattlefield.find(c => c.name === 'Hill Giant').goads || []).some(g => g.controller === 'player'), 'goaded by the human');
  await shot('302-showdown');
  console.log("PASS 302b: Spectacular Showdown — the human's double strike counter on the AI's Hill Giant, and the Giant goaded.");

  // 303a — Winged Words: with Serra Angel on the human's side it costs {1}
  // less; the human pays {1}{U} and draws two cards.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Winged Words'], battlefield: ['Serra Angel'], mana: { U: 1, C: 1 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Winged Words')");
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Winged Words')`, 'the draw');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerHand.length, 2, 'two cards drawn');
  assert.deepEqual([s.playerManaPool.U, s.playerManaPool.C], [0, 0], '{1}{U} paid');
  console.log("PASS 303a: Winged Words — {1} less with Serra Angel out; the human pays {1}{U} and draws two.");

  // 303b — Alisaie Leveilleur: the human's second spell this turn, a Hill
  // Giant, costs {2} less.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Ornithopter', 'Hill Giant'], battlefield: ['Alisaie Leveilleur'], mana: { R: 1, C: 1 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Ornithopter')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Ornithopter')`, 'the Ornithopter');
  await t.act("cast('Hill Giant')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant')`, 'the Giant');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerManaPool.R, s.playerManaPool.C], [0, 0], '{1}{R} for the Giant');
  console.log("PASS 303b: Alisaie Leveilleur — after Ornithopter, the human's Hill Giant costs {2} less: {1}{R}.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
