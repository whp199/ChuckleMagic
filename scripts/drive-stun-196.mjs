import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'stun-196', fixtures: ['edhrec-stun-196'] });
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  for (let attempt = 1; attempt <= 3; attempt++) {
    await t.act("cast('Dramatic Reversal')");
    await t.progress(`!s.stack.length&&!p&&s.playerHand.length===${3 - attempt}`, 'untap attempt ' + attempt);
    const s = await t.raw(), ring = s.playerBattlefield.find(c => c.name === 'Sol Ring'), bear = s.playerBattlefield.find(c => c.name === 'Grizzly Bears');
    assert.equal(ring.counters?.stun || 0, Math.max(0, 2 - attempt));
    assert.equal(ring.tapped, attempt <= 2); assert.equal(bear.tapped, attempt === 1);
    assert.equal(s.playerLibrary.length, 8 - Math.max(0, attempt - 1));
    t.noFallback(s);
    if (attempt === 1) {
      const captured = await t.act("capture('Remaining stun counters after an untap spell')");
      assert.equal((await t.act(`load(${JSON.stringify(captured)})`)).ok, true);
      await mkdir('output/cluster196', { recursive: true });
      const shot = await t.cdp.send('Page.captureScreenshot', { format: 'png' });
      await writeFile('output/cluster196/stunned.png', Buffer.from(shot.result.data, 'base64'));
    }
  }
  await t.load({ hand: [], mana: { W: 2 }, battlefield: [{ name: 'Silkbind Faerie', tapped: true, counters: { stun: 1 } }] });
  await t.act("activate('Silkbind Faerie')"); await t.aimAt('Grizzly Bears', 'ai');
  await t.progress('!s.stack.length&&!p&&s.aiBattlefield.some(c=>c.name===\'Grizzly Bears\'&&c.tapped)', 'untap-symbol activation');
  const done = await t.raw();
  assert.equal(done.playerBattlefield[0].tapped, true); assert.equal(done.playerBattlefield[0].counters?.stun || 0, 0);
  assert.equal(done.playerLibrary.length, 8); t.noFallback(done);
  console.log('PASS: Successive untap spells consume one stun each, capture retains the remaining counter, Orb mills only for actual untaps, and an untap cost still pays while stunned.');
} catch (error) {
  console.error(await t.cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-12)};'));
  throw error;
} finally { await t.close(); }
