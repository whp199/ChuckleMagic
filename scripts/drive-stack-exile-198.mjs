import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'stack-exile-198', fixtures: ['edhrec-stack-exile-198'] });
const clickStack = name => t.cdp.evaluate(`
  const item=window.__chuckle.state.stack.find(i=>i.card.name===${JSON.stringify(name)});
  if(!item)throw new Error('Missing stack item');
  const element=[...document.querySelectorAll('[data-cm-stack-item]')].find(e=>e.dataset.cmStackItem===item.instanceId);
  if(!element)throw new Error('Missing stack card');
  element.click();
`);
const finish = () => t.cdp.evaluate(`
  const button=[...document.querySelectorAll('button')].find(b=>/Finish Targets/.test(b.innerText));
  if(!button)throw new Error('Missing target confirmation');
  button.click();
`);
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await t.act("cast('Mindbreak Trap')");
  assert.equal((await t.prompt()).min, 0);
  await clickStack('Elvish Visionary ETB Trigger');
  assert.equal((await t.prompt()).selected, 0, 'abilities cannot be selected');
  await clickStack('Supreme Verdict');
  await clickStack('Supreme Verdict');
  assert.equal((await t.prompt()).selected, 1, 'duplicate click cannot repeat a target');
  await clickStack('Carnage Tyrant');
  assert.equal((await t.prompt()).selected, 2, 'permanent hexproof does not stop targeting the spell');
  await finish();
  await t.cdp.until("return window.__chuckle.state.stack.at(-1)?.card.name==='Mindbreak Trap';", 8000, 'announced Trap');
  let s = await t.raw();
  assert.equal(s.playerManaPool.U, 0); assert.equal(s.stack.at(-1).targetCardIds.length, 2);
  assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Exiles/);
  const captured = await t.act("capture('Mindbreak Trap with two announced stack targets')");
  assert.equal((await t.act(`load(${JSON.stringify(captured)})`)).ok, true);
  await mkdir('output/cluster198', { recursive: true });
  const shot = await t.cdp.send('Page.captureScreenshot', { format: 'png' });
  await writeFile('output/cluster198/stack-targets.png', Buffer.from(shot.result.data, 'base64'));
  await t.progress('!s.stack.length&&!p', 'exile selected spells and resolve surviving stack items');
  s = await t.raw();
  assert.deepEqual(s.ai2Exile.map(c => c.name), ['Supreme Verdict']);
  assert.deepEqual(s.ai3Exile.map(c => c.name), ['Carnage Tyrant']);
  assert.deepEqual(s.playerBattlefield.map(c => c.name), ['Sol Ring']);
  assert.deepEqual(s.aiHand.map(c => c.name), ['Forest']);
  assert.deepEqual(s.playerGraveyard.map(c => c.name), ['Mindbreak Trap']);
  // The deliberately rejected clicks are rule notices, not an enactor fallback.
  t.noFallback(s);

  await t.load({}, { stack: [{ card: 'Sol Ring', controller: 'ai2' }] });
  await t.act("cast('Mindbreak Trap')"); await finish();
  await t.progress('!s.stack.length&&!p', 'zero selected targets');
  s = await t.raw(); assert.equal(s.ai2Battlefield[0].name, 'Sol Ring');
  assert.equal(s.playerGraveyard[0].name, 'Mindbreak Trap'); t.noFallback(s);

  await t.load({}, { stack: [] }); await t.act("cast('Mindbreak Trap')");
  await t.progress('!s.stack.length&&!p&&s.playerHand.length===0', 'zero targets on an empty stack');
  s = await t.raw(); assert.equal(s.playerManaPool.U, 0); assert.equal(s.playerGraveyard[0].name, 'Mindbreak Trap'); t.noFallback(s);
  console.log('PASS: real stack clicks select multiple spells, reject abilities and duplicates, survive capture, bypass counter shields and permanent hexproof, and allow zero targets.');
} catch (error) {
  console.error(await t.cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-12)};'));
  throw error;
} finally { await t.close(); }
