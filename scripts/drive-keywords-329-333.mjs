// The top-5,000 dead rows through the table (EDHREC clusters 329–333).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster329';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-329-333', fixtures: ['edhrec-treasure-329', 'edhrec-blocking-330', 'edhrec-counters-331', 'edhrec-copies-332', 'edhrec-blocking-333'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
// Combat needs the steps walked: pass with a stack, step without one, stop on `condition`.
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 329a — Bloodroot Apothecary: the human chooses the AI, and each of them
  // gets a Treasure.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Bloodroot Apothecary'], battlefield: [], mana: { G: 1, C: 2 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Bloodroot Apothecary')");
  await t.progress(`!!s.pendingPlayerChoice||p?.kind==='choosePlayer'`, 'the opponent');
  await shot('329-apothecary');
  await t.cdp.evaluate("window.__chuckle.do.choosePlayer('ai');");
  await t.progress(`!s.stack.length&&!p&&!s.pendingPlayerChoice&&s.aiBattlefield.some(c=>/Treasure/.test(c.name))`, 'the Treasures');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.filter(c => /Treasure/.test(c.name)).length, 1, "the human's Treasure");
  assert.equal(s.ai2Battlefield.filter(c => /Treasure/.test(c.name)).length, 0, 'AI2 gets none');
  console.log("PASS 329a: Bloodroot Apothecary — the human chooses the AI, and each of them gets a Treasure.");

  // 329b — Bottle-Cap Blast: 5 damage to the AI's Grizzly Bears, and the
  // human gets three tapped Treasures for the excess.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Bottle-Cap Blast'], battlefield: [], mana: { R: 1, C: 4 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'] } });
  await t.act("cast('Bottle-Cap Blast')");
  // Improvise opens the payment window; the target is the Bears, in either order.
  await t.progress(`p?.kind==='manaPayment'||p?.kind==='targeting'||p?.kind==='zoneTarget'||!!window.__chuckleFlags?.targeting`, 'the payment or the target');
  for (let i = 0; i < 4; i++) {
    const p = await t.prompt(), aiming = await t.cdp.evaluate('return !!window.__chuckleFlags?.targeting;');
    if (p?.kind === 'manaPayment') await t.cdp.evaluate("const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(!b||b.disabled)throw new Error('Payment disabled');b.click();");
    else if (p?.kind === 'targeting' || aiming) await t.act("target('Grizzly Bears','ai')");
    else if (p?.kind === 'zoneTarget') await t.act("zoneTarget('Grizzly Bears')");
    else break;
    await t.cdp.until(`const p=window.__chuckle.do.prompt();return p?.kind!==${JSON.stringify(p?.kind)}||!window.__chuckleFlags?.targeting;`, 5000, 'the next step');
  }
  await t.progress(`!s.stack.length&&!p&&!s.aiBattlefield.some(c=>c.name==='Grizzly Bears')`, 'the blast');
  s = await t.raw(); t.noFallback(s);
  const made = s.playerBattlefield.filter(c => /Treasure/.test(c.name));
  assert.equal(made.length, 3, 'three Treasures for the excess');
  assert.ok(made.every(c => c.tapped), 'the Treasures are tapped');
  console.log("PASS 329b: Bottle-Cap Blast — 5 damage to the AI's Grizzly Bears, and three tapped Treasures for the excess.");

  // 330a — Hungering Hydra attacks the human: their Grizzly Bears block it,
  // and the Hill Giant may not join the block.
  const blocking = async (blocker, attacker) => { await t.cdp.evaluate(`window.__chuckle.do.block(${JSON.stringify(blocker)},${JSON.stringify(attacker)});`); await t.sleep(150);
    return !!(await t.raw()).playerBattlefield.find(c => c.name === blocker)?.blocking; };
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Grizzly Bears', 'Hill Giant'], library: Array(8).fill('Plains') },
    { phase: 'declareBlockers', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: [{ name: 'Hungering Hydra', attacking: 'player', tapped: true, counters: { '+1/+1': 3 } }] } });
  assert.equal(await blocking('Grizzly Bears', 'Hungering Hydra'), true, 'the first blocker is accepted');
  assert.equal(await blocking('Hill Giant', 'Hungering Hydra'), false, 'a second blocker is refused');
  await shot('330-hydra');
  s = await t.raw(); t.noFallback(s);
  console.log("PASS 330a: Hungering Hydra — the human's Grizzly Bears block it, and the Hill Giant may not join the block.");

  // 330b — Azure Beastbinder attacks the human: their Hill Giant (power 3)
  // may not block it; their Llanowar Elves (power 1) may.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Hill Giant', 'Llanowar Elves'], library: Array(8).fill('Plains') },
    { phase: 'declareBlockers', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: [{ name: 'Azure Beastbinder', attacking: 'player', tapped: true }] } });
  assert.equal(await blocking('Hill Giant', 'Azure Beastbinder'), false, 'power 3 is refused');
  assert.equal(await blocking('Llanowar Elves', 'Azure Beastbinder'), true, 'power 1 is accepted');
  s = await t.raw(); t.noFallback(s);
  console.log("PASS 330b: Azure Beastbinder — the human's Hill Giant may not block it; their Llanowar Elves may.");

  // 331a — Emiel the Blessed: the human's Grizzly Bears enter, they pay {G/W}
  // with a Plains, and the Bears get a +1/+1 counter.
  const button = async re => t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
  await t.act('holdAi(true)');
  await t.load({ hand: ['Grizzly Bears'], battlefield: ['Emiel the Blessed', 'Plains'], mana: { G: 2 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Grizzly Bears')");
  await t.progress(`p?.kind==='payGate'||!!document.querySelector('[role="dialog"]')`, 'the {G/W}');
  await shot('331-emiel');
  await button('/^Pay/');
  await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()))||!document.querySelector('[role="dialog"]');`, 5000, 'pay chosen');
  await t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>/^Resolve [(]1/.test(b.textContent.trim()));if(b)b.click();`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears'&&c.counters?.['+1/+1']===1)`, 'the counter');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.find(c => c.name === 'Plains').tapped, '{G/W} paid with the Plains');
  console.log("PASS 331a: Emiel the Blessed — the human pays {G/W} as their Grizzly Bears enter, and the Bears get a +1/+1 counter.");

  // 331b — Deepglow Skate: the human aims it at their Hill Giant with two
  // +1/+1 counters, which doubles to four.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Deepglow Skate'], battlefield: [{ name: 'Hill Giant', counters: { '+1/+1': 2 } }], mana: { U: 1, C: 4 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Deepglow Skate')");
  await t.progress(`p?.kind==='zoneTarget'`, 'the targets');
  await t.act("zoneTarget('Hill Giant')");
  if ((await t.prompt())?.kind === 'zoneTarget') await button('/^Confirm/');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant'&&c.counters?.['+1/+1']===4)`, 'the doubling');
  s = await t.raw(); t.noFallback(s);
  console.log("PASS 331b: Deepglow Skate — the human doubles their Hill Giant's two +1/+1 counters to four.");

  // 332a — Flesh Duplicate: the human copies the AI's Hill Giant, which has no
  // vanishing, so the copy gains vanishing 3 and three time counters.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Flesh Duplicate'], battlefield: [], mana: { U: 2 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await t.act("cast('Flesh Duplicate')");
  await t.progress(`p?.kind==='cardPick'`, 'the copy pick');
  await shot('332-flesh-duplicate');
  await t.act("pickCards('Hill Giant')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.cloneOf==='Hill Giant')`, 'the copy');
  s = await t.raw(); t.noFallback(s);
  const duplicate = s.playerBattlefield.find(c => c.cloneOf === 'Hill Giant');
  assert.equal(duplicate.counters?.time, 3, 'three time counters');
  assert.match(duplicate.rulesText, /Vanishing 3/, 'vanishing 3');
  console.log("PASS 332a: Flesh Duplicate — the human copies the AI's Hill Giant, which gains vanishing 3 and three time counters.");

  // 332b — Machine God's Effigy: the human copies the AI's Hill Giant as an
  // artifact that taps for {U}.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Machine God's Effigy"], battlefield: [], mana: { U: 2, C: 4 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await t.act(`cast(${JSON.stringify("Machine God's Effigy")})`);
  await t.progress(`p?.kind==='cardPick'`, 'the copy pick');
  await t.act("pickCards('Hill Giant')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.cloneOf==='Hill Giant')`, 'the copy');
  s = await t.raw(); t.noFallback(s);
  const effigy = s.playerBattlefield.find(c => c.cloneOf === 'Hill Giant');
  assert.equal(effigy.typeLine, 'Artifact', 'an artifact, not a creature');
  assert.match(effigy.rulesText, /\{T\}: Add \{U\}/, 'taps for {U}');
  console.log("PASS 332b: Machine God's Effigy — the human copies the AI's Hill Giant as an artifact that taps for {U}.");

  // 333a — Shifting Sliver: the AI's Muscle Sliver attacks the human, whose
  // Grizzly Bears may not block it; their own Muscle Sliver may.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Grizzly Bears', 'Muscle Sliver'], library: Array(8).fill('Plains') },
    { phase: 'declareBlockers', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: ['Shifting Sliver', { name: 'Muscle Sliver', attacking: 'player', tapped: true }] } });
  assert.equal(await blocking('Grizzly Bears', 'Muscle Sliver'), false, 'a non-Sliver is refused');
  assert.equal(await blocking('Muscle Sliver', 'Muscle Sliver'), true, 'a Sliver is accepted');
  s = await t.raw(); t.noFallback(s);
  console.log("PASS 333a: Shifting Sliver — the human's Grizzly Bears may not block the AI's Muscle Sliver; their own Muscle Sliver may.");

  // 333b — Anzrag, the Quake-Mole must be blocked this turn: the human's
  // empty block is refused, and their Grizzly Bears blocking it is accepted.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Grizzly Bears'], library: Array(8).fill('Plains') },
    { phase: 'declareBlockers', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: [{ name: 'Anzrag, the Quake-Mole', attacking: 'player', tapped: true, tempGrants: ['mustBeBlockedThisTurn'] }] } });
  await t.cdp.evaluate('window.__chuckle.do.confirmBlocks();'); await t.sleep(300);
  s = await t.raw();
  assert.ok(!s.blocksDeclared && !s.blocksDeclaredBy?.player, 'an empty block is refused');
  await shot('333-anzrag');
  assert.equal(await blocking('Grizzly Bears', 'Anzrag, the Quake-Mole'), true, 'the Bears block Anzrag');
  await t.cdp.evaluate('window.__chuckle.do.confirmBlocks();');
  await t.cdp.until('const s=window.__chuckle.state;return !!s.blocksDeclared||!!s.blocksDeclaredBy?.player;', 5000, 'the block');
  s = await t.raw(); t.noFallback(s);
  console.log("PASS 333b: Anzrag, the Quake-Mole — the human's empty block is refused, and their Grizzly Bears blocking it is accepted.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
