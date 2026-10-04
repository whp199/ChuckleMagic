// The top-5,000 dead rows through the table (EDHREC clusters 334–338).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster334';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-334-338', fixtures: ['edhrec-untaps-334', 'edhrec-slivers-335'] });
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
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
