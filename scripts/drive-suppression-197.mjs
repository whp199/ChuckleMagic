import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'suppression-197', fixtures: ['edhrec-suppression-197'] });
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await t.act("cast('Elvish Visionary')");
  await t.progress('!s.stack.length&&!p&&s.playerBattlefield.length===1', 'suppressed entry');
  let s = await t.raw(); assert.equal(s.playerLibrary.length, 8); assert.equal(s.aiLife, 40);
  const captured = await t.act("capture('Entry suppression at a four-seat table')");
  assert.equal((await t.act(`load(${JSON.stringify(captured)})`)).ok, true);
  await t.act("cast('Naturalize')"); await t.aimAt('Torpor Orb', 'ai2');
  await t.progress("!s.stack.length&&!p&&s.ai2Graveyard.some(c=>c.name==='Torpor Orb')", 'remove Torpor Orb');
  await t.act("cast('Elvish Visionary')");
  await t.progress("!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.name==='Elvish Visionary').length===2", 'entry after suppression ends');
  s = await t.raw(); assert.equal(s.playerLibrary.length, 7); assert.equal(s.playerHand[0].name, 'Forest'); assert.equal(s.aiLife, 41); t.noFallback(s);

  await t.load({ hand: ['Elvish Visionary'], mana: { G: 2 } }, { ai2: { ...t.base.ai2, battlefield: ['Elesh Norn, Mother of Machines', 'Soul Warden'] } });
  await t.act("cast('Elvish Visionary')");
  await t.progress('!s.stack.length&&!p&&s.playerBattlefield.length===1', 'Norn listener scope');
  s = await t.raw(); assert.equal(s.playerLibrary.length, 8); assert.equal(s.aiLife, 40); assert.equal(s.ai2Life, 42); t.noFallback(s);
  await mkdir('output/cluster197', { recursive: true });
  const shot = await t.cdp.send('Page.captureScreenshot', { format: 'png' });
  await writeFile('output/cluster197/norn.png', Buffer.from(shot.result.data, 'base64'));

  await t.load({ hand: ['Doom Blade'], mana: { B: 2 }, battlefield: ['Young Wolf'] },
    { ai: { ...t.base.ai, battlefield: ['Blood Artist'] }, ai2: { ...t.base.ai2, battlefield: ['Hushbringer'] } });
  await t.act("cast('Doom Blade')"); await t.aimAt('Young Wolf', 'player');
  await t.progress("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Young Wolf')", 'suppressed death and undying');
  s = await t.raw(); assert.equal(s.playerBattlefield.length, 0); assert.equal(s.aiLife, 40); assert.equal(s.playerLife, 40); t.noFallback(s);
  console.log('PASS: Torpor Orb suppresses entries until removed; capture preserves it, Norn doubles only its own observer, and Hushbringer prevents Blood Artist and undying.');
} catch (error) {
  console.error(await t.cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-12)};'));
  throw error;
} finally { await t.close(); }
