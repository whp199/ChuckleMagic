// The top-5,000 dead rows through the table (EDHREC clusters 334–338).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster334';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-334-338', fixtures: ['edhrec-untaps-334', 'edhrec-slivers-335', 'edhrec-emblems-336', 'edhrec-next-turn-337', 'edhrec-animations-338'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
// Combat needs the steps walked: pass with a stack, step without one, stop on `condition`.
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 334a — Tezzeret the Seeker's +1: the human untaps their tapped Sol Ring
  // and Mind Stone.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Tezzeret the Seeker', counters: { loyalty: 4 } }, { name: 'Sol Ring', tapped: true }, { name: 'Mind Stone', tapped: true }],
    library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.cdp.evaluate(`window.__chuckle.do.activate('Tezzeret the Seeker');`);
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='zoneTarget')return true;if(p?.kind!=='abilityPicker')return false;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/Untap up to two target artifacts/i.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, 'the +1 targets');
  await shot('334-tezzeret');
  await t.cdp.evaluate(`window.__chuckle.do.zoneTargets('Sol Ring','Mind Stone');`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>/Sol Ring|Mind Stone/.test(c.name)).every(c=>!c.tapped)`, 'the untap');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Tezzeret the Seeker').counters.loyalty, 5, 'loyalty 5');
  console.log("PASS 334a: Tezzeret the Seeker — the human's +1 untaps their Sol Ring and Mind Stone.");

  // 334b — Siege Smash: the human destroys the AI's Sol Ring with the first mode.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Siege Smash'], battlefield: [], mana: { R: 1, C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Sol Ring'] } });
  await t.act("cast('Siege Smash')");
  await t.progress(`p?.kind==='castModalChoice'||p?.kind==='modalChoice'`, 'the modes');
  await t.act('chooseModes(0)');
  await t.progress(`!!window.__chuckleFlags?.targeting||p?.kind==='targeting'||p?.kind==='zoneTarget'`, 'the target');
  await shot('334-siege-smash');
  await t.act("target('Sol Ring','ai')");
  await t.progress(`!s.stack.length&&!p&&!s.aiBattlefield.some(c=>c.name==='Sol Ring')`, 'the destruction');
  s = await t.raw(); t.noFallback(s);
  console.log("PASS 334b: Siege Smash — the human destroys the AI's Sol Ring with its first mode.");

  // 335a — Quick Sliver: on the AI's turn, the human casts Muscle Sliver at
  // instant speed beside the AI's Quick Sliver.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Muscle Sliver'], battlefield: [], mana: { G: 2 }, library: Array(8).fill('Plains') },
    { phase: 'main1', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: ['Quick Sliver'] } });
  await t.act("cast('Muscle Sliver')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Muscle Sliver')`, 'the Sliver resolves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.activePlayer, 'ai', "cast during the AI's turn");
  console.log("PASS 335a: Quick Sliver — the human casts Muscle Sliver during the AI's turn.");

  // 335b — Crystalline Sliver: the human's Lightning Bolt may not target the
  // AI's shrouded Muscle Sliver; it kills the AI's Grizzly Bears instead.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: [], mana: { R: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Crystalline Sliver', 'Muscle Sliver', 'Grizzly Bears'] } });
  await t.act("cast('Lightning Bolt')");
  await t.progress(`!!window.__chuckleFlags?.targeting||p?.kind==='targeting'||p?.kind==='zoneTarget'`, 'the target');
  const zoned = (await t.prompt())?.kind === 'zoneTarget';
  if (zoned) {
    const names = await t.cdp.evaluate("return window.__chuckle.do.prompt().candidates.map(c=>c.name);");
    assert.ok(!names.includes('Muscle Sliver') && !names.includes('Crystalline Sliver'), 'the Slivers are not offered');
    await t.act("zoneTarget('Grizzly Bears','ai')");
  } else {
    await t.cdp.evaluate("try{window.__chuckle.do.target('Muscle Sliver','ai');}catch(e){}"); await t.sleep(200);
    s = await t.raw();
    assert.ok(!s.stack.length, 'the shrouded Sliver is refused');
    await shot('335-crystalline');
    await t.act("target('Grizzly Bears','ai')");
  }
  await t.progress(`!s.stack.length&&!p&&!s.aiBattlefield.some(c=>c.name==='Grizzly Bears')`, 'the Bears die');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.aiBattlefield.some(c => c.name === 'Muscle Sliver'), 'the Sliver survives');
  console.log("PASS 335b: Crystalline Sliver — the human's Lightning Bolt may not target the AI's Muscle Sliver and kills its Grizzly Bears.");

  // 336a — Chandra, Awakened Inferno's +2: each opponent of the human gets an
  // emblem that deals 1 damage to them at their upkeep.
  const pickAbility = async (name, pattern, label) => {
    await t.cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
    await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return !!window.__chuckle.state.stack.length||p?.kind==='zoneTarget'||p?.kind==='choosePlayer';const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>${pattern}.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, label);
  };
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Chandra, Awakened Inferno', counters: { loyalty: 6 } }], library: Array(8).fill('Plains') }, { phase: 'main1' });
  await pickAbility('Chandra, Awakened Inferno', '/Each opponent gets an emblem/i', 'the +2');
  await t.progress(`!s.stack.length&&!p&&(s.emblems||[]).filter(e=>e.kind==='quoted').length===3`, 'the emblems');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.emblems.filter(e => e.kind === 'quoted').map(e => e.controller).sort(), ['ai', 'ai2', 'ai3']);
  console.log("PASS 336a: Chandra, Awakened Inferno — the human's +2 gives each of the three opponents an emblem.");

  // 336b — Ob Nixilis Reignited's −8: the human gives the AI an emblem that
  // drains it 2 life whenever a player draws a card.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Ob Nixilis Reignited', counters: { loyalty: 8 } }], library: Array(8).fill('Plains') }, { phase: 'main1' });
  await pickAbility('Ob Nixilis Reignited', '/Target opponent gets an emblem/i', 'the −8 target');
  const aim = await t.prompt();
  if (aim?.kind === 'zoneTarget') { assert.deepEqual(aim.candidates, ['AI', 'AI2', 'AI3'], 'only the opponents'); await t.act("zoneTarget('AI','ai')"); }
  else await t.cdp.evaluate("window.__chuckle.do.choosePlayer('ai');");
  await shot('336-ob-nixilis');
  await t.progress(`!s.stack.length&&!p&&(s.emblems||[]).some(e=>e.kind==='quoted'&&e.controller==='ai')`, 'the emblem');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.emblems.filter(e => e.kind === 'quoted').map(e => e.controller), ['ai']);
  console.log("PASS 336b: Ob Nixilis Reignited — the human's −8 gives the AI its draw-drain emblem.");

  // 337a — Vivien, Champion of the Wilds' +1: the human's Grizzly Bears gain
  // reach and vigilance until the human's next turn.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Vivien, Champion of the Wilds', counters: { loyalty: 4 } }, 'Grizzly Bears'], library: Array(8).fill('Plains') }, { phase: 'main1' });
  await pickAbility('Vivien, Champion of the Wilds', '/reach and vigilance/i', 'the +1 target');
  if ((await t.prompt())?.kind === 'zoneTarget') await t.act("zoneTarget('Grizzly Bears','player')");
  else await t.act("target('Grizzly Bears','player')");
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.nextTurnGrants||[]).length===2`, 'the grant');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerBattlefield.find(c => c.name === 'Grizzly Bears').nextTurnGrants.map(g => g.keyword).sort(), ['reach', 'vigilance']);
  console.log("PASS 337a: Vivien, Champion of the Wilds — the human's Grizzly Bears gain reach and vigilance until the human's next turn.");

  // 337b — Emeria's Call: two 4/4 Angels for the human, and their Grizzly
  // Bears indestructible until the human's next turn.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Emeria's Call // Emeria, Shattered Skyclave"], battlefield: ['Grizzly Bears'], mana: { W: 3, C: 4 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act(`cast(${JSON.stringify("Emeria's Call // Emeria, Shattered Skyclave")})`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.isToken&&/Angel/.test(c.name)).length===2`, 'the Angels');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerBattlefield.find(c => c.name === 'Grizzly Bears').nextTurnGrants.map(g => g.keyword), ['indestructible']);
  await shot('337-emerias-call');
  console.log("PASS 337b: Emeria's Call — two Angels for the human, and their Grizzly Bears indestructible until the human's next turn.");

  // 338a — Wrenn and Realmbreaker's +1: the human's Forest becomes a 3/3
  // Elemental creature until the human's next turn.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Wrenn and Realmbreaker', counters: { loyalty: 7 } }, 'Forest'], library: Array(8).fill('Plains') }, { phase: 'main1' });
  await pickAbility('Wrenn and Realmbreaker', '/becomes a 3\\/3 Elemental/i', 'the +1 target');
  if ((await t.prompt())?.kind === 'zoneTarget') await t.act("zoneTarget('Forest','player')");
  else await t.act("target('Forest','player')");
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Forest')?.tempCharacteristics||[]).some(e=>e.expiresAtTurn)`, 'the animation');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerBattlefield.find(c => c.name === 'Forest').nextTurnGrants.map(g => g.keyword).sort(), ['haste', 'hexproof', 'vigilance']);
  await shot('338-wrenn');
  console.log("PASS 338a: Wrenn and Realmbreaker — the human's Forest becomes a 3/3 Elemental until the human's next turn.");

  // 338b — Karn, the Great Creator's +1: the human's Mind Stone becomes a
  // 2/2 artifact creature until the human's next turn.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Karn, the Great Creator', counters: { loyalty: 5 } }, 'Mind Stone'], library: Array(8).fill('Plains') }, { phase: 'main1' });
  await pickAbility('Karn, the Great Creator', '/noncreature artifact becomes/i', 'the +1 target');
  if ((await t.prompt())?.kind === 'zoneTarget') await t.act("zoneTarget('Mind Stone','player')");
  else await t.act("target('Mind Stone','player')");
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Mind Stone')?.tempCharacteristics||[]).some(e=>e.expiresAtTurn&&e.power===2)`, 'the animation');
  s = await t.raw(); t.noFallback(s);
  console.log("PASS 338b: Karn, the Great Creator — the human's Mind Stone becomes a 2/2 artifact creature until the human's next turn.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
