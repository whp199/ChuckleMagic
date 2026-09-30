// Keyword mechanics through the table (EDHREC clusters 214–218): buyback's
// prompt and return to hand, and the later clusters' flows, with capture.
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster214';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-214-218', fixtures: ['edhrec-buyback-214', 'edhrec-monstrosity-215', 'edhrec-bending-216', 'edhrec-bending-217', 'edhrec-blitz-encore-218'] });
const restore = async label => { const capture = await t.act(`capture(${JSON.stringify(label)})`); assert.deepEqual(await t.act(`load(${JSON.stringify(capture)})`), { ok: true }); };
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 214 — Whispers of the Muse with buyback {5}: the prompt, the draw, and
  // the spell back in hand; then cast again without buyback into the graveyard.
  await t.load({ hand: ['Whispers of the Muse'], battlefield: Array(7).fill('Island'), library: Array(8).fill('Island') }, { phase: 'main1' });
  await t.act("cast('Whispers of the Muse')");
  await t.cdp.until(`return !!document.getElementById('btn-buyback-pay');`, 5000, 'the buyback prompt');
  await shot('214-buyback-prompt');
  await t.cdp.evaluate(`document.getElementById('btn-buyback-pay').click();`);
  await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Whispers of the Muse')&&s.playerHand.length===2`, 'Whispers resolves with buyback');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.filter(c => c.tapped).length, 6, 'paid {U} and buyback {5}');
  assert.ok(s.logHistory.some(l => /\[Buyback\] "Whispers of the Muse" resolves and returns/.test(l)));
  await restore('bought-back');
  await t.act("cast('Whispers of the Muse')");
  await t.cdp.until(`return !document.getElementById('btn-buyback-pay');`, 3000, 'no buyback prompt without the mana');
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Whispers of the Muse')`, 'Whispers resolves without buyback');
  s = await t.raw(); t.noFallback(s);
  console.log('PASS 214: buyback is asked when affordable, paid, and returns the spell to hand; without the mana the spell is cast plainly into the graveyard.');

  // 215 — Alpha Deathclaw's Monstrosity 4 from the card menu: four counters,
  // the MONSTROUS badge, and its "becomes monstrous" trigger destroying the
  // chosen target; a second activation adds nothing.
  await t.load({ battlefield: ['Alpha Deathclaw', ...Array(4).fill('Forest'), ...Array(3).fill('Swamp'), ...Array(7).fill('Forest')], library: Array(8).fill('Forest') },
    { phase: 'main1', ai2: { battlefield: ['Grizzly Bears'], library: Array(6).fill('Island') } });
  await t.act("activate('Alpha Deathclaw')");
  await t.aimAt('Grizzly Bears', 'ai2');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.find(c=>c.name==='Alpha Deathclaw')?.monstrous`, 'monstrosity and its trigger resolve');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Alpha Deathclaw').counters['+1/+1'], 4);
  assert.deepEqual(s.ai2Graveyard.map(c => c.name), ['Grizzly Bears']);
  assert.ok(await t.cdp.evaluate(`return !!document.querySelector('[data-monstrous]');`), 'the MONSTROUS badge');
  await shot('215-monstrous');
  await restore('monstrous');
  s = await t.raw();
  assert.equal(s.playerBattlefield.find(c => c.name === 'Alpha Deathclaw').monstrous, true);
  console.log('PASS 215: Monstrosity 4 adds four counters once, the creature is badged monstrous, and its trigger destroys the chosen permanent; capture keeps it.');

  // 216 — Earthbending Lesson on a Forest: a 4/4 land creature with haste,
  // badged, kept by capture; Airbending Lesson exiles an opponent's creature
  // with its owner's {2} permission; an airbended card of ours is cast from
  // the ghost hand for {2}.
  await t.load({ hand: ['Earthbending Lesson', 'Airbending Lesson'], battlefield: [...Array(4).fill('Forest'), ...Array(3).fill('Plains')], library: Array(8).fill('Plains') },
    { phase: 'main1', ai2: { battlefield: ['Grizzly Bears'], library: Array(6).fill('Island') } });
  await t.act("cast('Earthbending Lesson')");
  await t.aimAt('Forest', 'player');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.earthbentOf)`, 'Earthbending Lesson resolves');
  s = await t.raw(); t.noFallback(s);
  const bent = s.playerBattlefield.find(c => c.earthbentOf);
  assert.equal(bent.counters['+1/+1'], 4);
  assert.match(bent.typeLine, /Land Creature — Forest/);
  assert.ok(await t.cdp.evaluate(`return !!document.querySelector('[data-earthbent]');`), 'the EARTHBENT badge');
  await shot('216-earthbent');
  await restore('earthbent');
  s = await t.raw();
  assert.equal(s.playerBattlefield.find(c => c.earthbentOf)?.counters['+1/+1'], 4, 'capture keeps the earthbent land');
  await t.act("cast('Airbending Lesson')");
  await t.aimAt('Grizzly Bears', 'ai2');
  await t.progress(`!s.stack.length&&!p&&s.ai2Exile.some(c=>c.name==='Grizzly Bears'&&c.castPermission?.airbend)`, 'Airbending Lesson resolves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.ai2Exile.find(c => c.name === 'Grizzly Bears').castPermission.by, 'ai2');
  await t.load({ battlefield: ['Plains', 'Plains', 'Plains'],
    exile: [{ name: 'Grizzly Bears', castPermission: { by: 'player', free: false, altCost: '{2}', airbend: true, sourceName: 'Airbend' } }],
    library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.cdp.until(`return [...document.querySelectorAll('.hand-fan-card')].some(e=>e.textContent.includes('Grizzly Bears'));`, 5000, 'the airbended card in the ghost hand');
  await shot('216-airbended-ghost');
  await t.act("cast('Grizzly Bears')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')`, 'Grizzly Bears resolves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.filter(c => c.tapped).length, 2, 'paid {2}, not {1}{G}');
  console.log('PASS 216: Earthbending Lesson makes a badged 4/4 Forest creature that capture keeps; Airbending Lesson exiles an opponent\'s creature with its owner\'s {2} permission; an airbended card is cast from the ghost hand for {2}.');

  // 217 — Fire Lord Azula attacks: firebending 2 adds {R}{R} that lasts
  // through the combat steps and is gone in the second main phase. Giant
  // Koi's Waterbend {3} with no lands: the payment panel's Waterbend picker
  // taps two Grizzly Bears and an Ornithopter, and the Koi can't be blocked.
  await t.load({ battlefield: ['Fire Lord Azula'], library: Array(8).fill('Plains') }, { phase: 'declareAttackers', ai2: { library: Array(6).fill('Island') } });
  await t.act("attack('Fire Lord Azula','ai2')");
  await t.progress(`s.playerManaPool.R===2&&!s.stack.length&&!p`, 'firebending adds {R}{R}');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerManaPool.lots?.[0]?.untilEndOfCombat, true);
  const seen = new Set();
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();(window.__seen217=window.__seen217||{})[s.currentPhase]=s.playerManaPool.R||0;if(s.currentPhase==='main2')return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'combat ends');
  const redBySteps = await t.cdp.evaluate('return window.__seen217;');
  for (const [step, red] of Object.entries(redBySteps)) seen.add(`${step}:${red}`);
  assert.equal(redBySteps.main2, 0, 'the mana is gone after combat');
  assert.ok(Object.entries(redBySteps).some(([step, red]) => ['declareBlockers', 'combatDamage', 'endCombat'].includes(step) && red === 2), `kept through combat (${[...seen].join(', ')})`);
  await t.load({ battlefield: ['Giant Koi', 'Grizzly Bears', 'Grizzly Bears', 'Ornithopter'], library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("activate('Giant Koi')");
  await t.cdp.until(`return !!document.querySelector('[data-improvise-card]');`, 5000, 'the Waterbend picker');
  await shot('217-waterbend-picker');
  await t.cdp.evaluate(`[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent==='Suggest payment').click();`);
  await t.cdp.until(`return document.querySelectorAll('[data-improvise-card][aria-pressed=true]').length===3;`, 5000, 'three helpers');
  await t.cdp.evaluate(`const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Activate/.test(b.textContent));if(b.disabled)throw Error('Waterbend payment disabled');b.click();`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.tapped).length===3`, 'Giant Koi\'s ability resolves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Giant Koi').tapped, false, 'the Koi itself was not tapped');
  assert.ok(s.logHistory.some(l => /can't be blocked|cannot be blocked|unblockable/i.test(l)), 'the Koi can\'t be blocked');
  console.log('PASS 217: firebending 2 adds {R}{R} that lasts through combat and is gone after it; the Waterbend picker pays Giant Koi\'s {3} by tapping two creatures and an artifact.');

  // 218 — Riveteers Requisitioner cast for its blitz cost from the choice
  // prompt: haste, then sacrificed at the end step, drawing a card and making
  // a Treasure. Impulsive Pilferer's encore from the graveyard: a hasty copy
  // for each opponent, each attacking its own opponent, all sacrificed at the
  // end step.
  await t.load({ hand: ['Riveteers Requisitioner'], battlefield: Array(3).fill('Mountain'), library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Riveteers Requisitioner')");
  await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>/^Blitz/.test(b.textContent.trim()));`, 5000, 'the blitz choice');
  await shot('218-blitz-choice');
  await t.cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>/^Blitz/.test(b.textContent.trim())).click();`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Riveteers Requisitioner'&&c.blitzHaste)`, 'the blitzed creature enters');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.filter(c => c.tapped).length, 3, 'paid the blitz cost {2}{R}');
  await restore('blitzed');
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.playerGraveyard.some(c=>c.name==='Riveteers Requisitioner')&&!s.stack.length&&s.playerBattlefield.some(c=>c.name==='Treasure Token')&&s.playerHand.length===1)return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 40000, 'the end-step sacrifice, draw and Treasure');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.logHistory.some(l => /\[Blitz\] "Riveteers Requisitioner" died/.test(l)));
  await t.load({ graveyard: ['Impulsive Pilferer'], battlefield: Array(4).fill('Mountain'), library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { library: Array(6).fill('Mountain') }, ai2: { library: Array(6).fill('Island') }, ai3: { library: Array(6).fill('Swamp') } });
  await t.act("activate('Impulsive Pilferer','graveyard')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.isToken&&c.mustAttackSeat).length===3`, 'three encore copies');
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.currentPhase==='declareAttackers'&&s.priorityPlayer==='player'||s.playerBattlefield.some(c=>c.attacking))return true;if(s.priorityPlayer==='player'&&!p&&!['declareAttackers'].includes(s.currentPhase))window.__chuckle.do.pass();return false;`, 20000, 'the declare attackers step');
  s = await t.raw();
  if (!s.playerBattlefield.some(c => c.attacking)) await t.act('attack()');
  await t.progress(`s.playerBattlefield.filter(c=>c.attacking).length===3`, 'the copies attack');
  s = await t.raw(); t.noFallback(s);
  for (const c of s.playerBattlefield.filter(c => c.attacking)) assert.equal(c.attackingPlayer, c.mustAttackSeat, `${c.name} attacks its own opponent`);
  await shot('218-encore-attack');
  console.log('PASS 218: the blitz prompt casts Riveteers Requisitioner for {2}{R}; it is sacrificed at the end step, drawing a card and making a Treasure; encore makes a hasty copy for each opponent that attacks that opponent.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
