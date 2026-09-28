import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'comparative-rewards-193', fixtures: ['edhrec-comparative-rewards-193'] });
const progress = (condition, label) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.pendingResolutionChoice?.resumeKey==='triggerOrder'){const confirm=document.getElementById('btn-cost-confirm');if(confirm&&!confirm.disabled)confirm.click();else document.getElementById('cost-pick-'+s.pendingResolutionChoice.cards[0].instanceId)?.click();return false;}if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, label);
const choose = async label => t.cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===${JSON.stringify(label)});if(!b)throw Error('Missing '+${JSON.stringify(label)});b.click();`);
const confirm = async () => t.cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve ('));if(!b||b.disabled)throw Error('Cannot confirm choice');b.click();");
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await t.act("mark('Battle Angels of Tyr','ai')");
  await t.act('confirmAttackers()');
  await t.progress("s.pendingResolutionChoice?.resumeKey==='myriad'", 'Myriad opponents');
  for (const side of ['AI2', 'AI3']) await choose(`Create a token to attack ${side} or one of their planeswalkers`);
  await confirm();
  for (const label of ['Jace', 'Liliana']) {
    await t.progress("s.pendingAsEntersChoice?.kind==='attackingDefender'", 'copy defender');
    await choose(label); await confirm();
  }
  await t.progress("s.playerBattlefield.filter(c=>c.isToken).length===2&&!s.pendingAsEntersChoice", 'both Myriad copies');
  await progress('s.combatDamageComplete&&s.stack.length===3', 'three damage triggers on the stack');
  let s = await t.raw();
  assert.deepEqual([s.aiLife, s.ai2Life, s.ai3Life], [36, 36, 56]);
  assert.deepEqual(s.stack.map(i => i.triggerContext.payload.defender).sort(), ['ai', 'ai2', 'ai3']);
  const saved = await t.act("capture('Three comparative damage rewards')");
  assert.equal((await t.act(`load(${JSON.stringify(saved)})`)).ok, true);
  await t.progress('!s.stack.length&&!p', 'all damage rewards');
  s = await t.raw();
  assert.equal(s.playerHand.length, 1); assert.equal(s.playerLife, 43);
  assert.equal(s.playerBattlefield.filter(c => c.isToken && /\bTreasure\b/.test(c.typeLine)).length, 1);
  t.noFallback(s);
  await mkdir('output/cluster193', { recursive: true });
  const screenshot = await t.cdp.send('Page.captureScreenshot', { format: 'png' });
  await writeFile('output/cluster193/comparative-rewards.png', Buffer.from(screenshot.result.data, 'base64'));
  await progress("s.stack.some(i=>i.card.delayedDeparture?.at==='endCombat')", 'Myriad cleanup trigger');
  await t.progress('!s.stack.length&&!p', 'Myriad copies exiled');
  s = await t.raw();
  assert.equal(s.playerBattlefield.filter(c => c.isToken && c.name === 'Battle Angels of Tyr').length, 0);
  assert.equal(s.playerBattlefield.filter(c => c.isToken && /\bTreasure\b/.test(c.typeLine)).length, 1);
  console.log('PASS: Three Angels hit three opponents; captured triggers restore, separately draw one, create one Treasure and gain three life. Myriad exiles the copies and leaves the Treasure.');
} catch (error) {
  console.error(await t.cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),flags:window.__chuckleFlags,tail:window.__chuckle?.state?.logHistory?.slice(-12)};'));
  throw error;
} finally { await t.close(); }
