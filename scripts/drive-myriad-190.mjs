import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'myriad-190', fixtures: ['edhrec-myriad-190'] });
const progress = (condition, label) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, label);
const choose = async label => {
  await t.cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===${JSON.stringify(label)});if(!b)throw Error('Missing choice: '+${JSON.stringify(label)});b.click();`);
  await t.cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve ('));if(!b||b.disabled)throw Error('Cannot confirm choice');b.click();");
};
const restore = async label => {
  const saved = await t.act(`capture(${JSON.stringify(label)})`);
  assert.equal((await t.act(`load(${JSON.stringify(saved)})`)).ok, true);
};
try {
  await t.act("attack('Grizzly Bears','ai')");
  await t.act('confirmAttackers()');
  await t.progress("s.pendingResolutionChoice?.resumeKey==='myriad'", 'choose opponents for Myriad');
  let s = await t.raw();
  assert.deepEqual(s.pendingResolutionChoice.payload.facingSeats, ['ai2', 'ai3']);
  await restore('Myriad opponents');
  await choose('Create a token to attack AI2 or one of their planeswalkers');
  await t.progress("s.pendingAsEntersChoice?.kind==='attackingDefender'", 'first doubled token defender');
  await restore('Myriad defenders');
  await choose('Garruk Wildspeaker (Jace)');
  await t.progress("s.pendingAsEntersChoice?.kind==='attackingDefender'", 'second doubled token defender');
  await choose('Jace');
  await t.progress("!s.pendingAsEntersChoice&&!s.stack.length", 'tokens enter together');
  s = await t.raw();
  const tokens = s.playerBattlefield.filter(c => c.isToken);
  assert.equal(tokens.length, 2);
  assert.deepEqual(tokens.map(c => c.attackingPlayer), ['ai2', 'ai2']);
  assert.equal(tokens.filter(c => c.attackingWalkerId).length, 1);
  assert.ok(tokens.every(c => c.tapped && c.attacking));
  assert.equal(s.delayedDepartures.length, 1);
  await mkdir('output/cluster190', { recursive: true });
  const screenshot = await t.cdp.send('Page.captureScreenshot', { format: 'png' });
  await writeFile('output/cluster190/myriad-browser.png', Buffer.from(screenshot.result.data, 'base64'));
  await progress("s.stack.some(i=>i.card.delayedDeparture?.at==='endCombat')", 'one end-of-combat exile trigger');
  assert.equal((await t.raw()).playerBattlefield.filter(c => c.isToken).length, 2);
  await t.progress("!s.stack.length&&!p", 'tokens exiled');
  s = await t.raw();
  assert.equal(s.playerBattlefield.filter(c => c.isToken).length, 0);
  assert.equal(s.delayedDepartures.length, 0);
  t.noFallback(s);
  console.log('PASS: Myriad optional opponents and doubled player/planeswalker defender choices survive capture; two tokens enter together and leave through one end-of-combat exile trigger.');
} catch (error) {
  console.error(await t.cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-12)};'));
  throw error;
} finally { await t.close(); }
