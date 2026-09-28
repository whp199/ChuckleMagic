import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'draw-put-195', fixtures: ['edhrec-draw-put-195'] });
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  for (const mode of ['Cave', 'copy', 'decline']) {
    await t.load({ library: [mode === 'copy' ? 'Vesuva' : 'Hidden Cataract', ...Array(5).fill('Forest')] },
      { ai: { ...t.base.ai, battlefield: ['Hidden Cataract'] } });
    await t.act("cast('Spelunking')");
    await t.progress("s.pendingResolutionChoice?.resumeKey==='drawThenPut'", 'the drawn land choice');
    const pending = await t.raw();
    assert.equal(pending.playerHand.length, 1); assert.equal(pending.playerLife, 40);
    assert.equal(pending.playerLibrary.length, 5);
    const capture = await t.act("capture('Draw before optional land entry')");
    assert.equal((await t.act(`load(${JSON.stringify(capture)})`)).ok, true);
    if (mode !== 'decline') await t.cdp.evaluate(`document.getElementById('cost-pick-'+window.__chuckle.state.pendingResolutionChoice.cards[0].instanceId).click();`);
    await t.cdp.until("const b=document.getElementById('btn-cost-confirm'); if(!b||b.disabled)return false;b.click();return true;", 10000, 'confirm the optional put');
    if (mode === 'copy') {
      await t.cdp.until("return window.__chuckle.state.pendingCardPick?.action==='enterAsCopy';", 10000, 'Vesuva entry choice');
      assert.equal((await t.raw()).playerLife, 40);
      const copyCapture = await t.act("capture('Cave copy before life reward')");
      assert.equal((await t.act(`load(${JSON.stringify(copyCapture)})`)).ok, true);
      await t.act("pickCards('Hidden Cataract')");
    }
    await t.progress('!s.stack.length&&!p&&!s.pendingResolutionChoice', 'complete the reward');
    const s = await t.raw();
    assert.equal(s.playerLife, mode === 'decline' ? 40 : 44);
    assert.equal(s.playerHand.length, mode === 'decline' ? 1 : 0);
    assert.equal(s.playerLibrary.length, 5);
    if (mode !== 'decline') assert.equal(s.playerBattlefield.find(c => c.name === 'Hidden Cataract').tapped, false);
    t.noFallback(s);
    if (mode === 'Cave') {
      await mkdir('output/cluster195', { recursive: true });
      const shot = await t.cdp.send('Page.captureScreenshot', { format: 'png' });
      await writeFile('output/cluster195/cave.png', Buffer.from(shot.result.data, 'base64'));
    }
  }
  console.log('PASS: Spelunking draws before its optional put; Cave and Vesuva rewards wait for saved choices, and declining grants no life.');
} catch (error) {
  console.error(await t.cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-12)};'));
  throw error;
} finally { await t.close(); }
