import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'annihilator-grants-192', fixtures: ['edhrec-annihilator-grants-192'] });
const library = Array(15).fill('Forest');
const progress = (condition, label) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, label);
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await t.act("cast('Eldrazi Conscription')");
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress('!s.stack.length&&!p', 'Conscription attached');
  let s = await t.raw();
  assert.equal(s.playerBattlefield.find(c => c.name === 'Eldrazi Conscription').attachedTo, s.playerBattlefield.find(c => c.name === 'Grizzly Bears').instanceId);
  await progress("s.currentPhase==='declareAttackers'", 'declare attackers');
  await t.act("attack('Grizzly Bears','ai3')");
  await t.act('confirmAttackers()');
  await t.cdp.until("return window.__chuckle.state.stack.some(i=>i.card.ability?.grantedAnnihilator);", 5000, 'granted annihilator on stack');
  s = await t.raw(); assert.equal(s.stack.at(-1).triggerContext.payload.defender, 'ai3');
  const saved = await t.act("capture('Granted annihilator trigger')");
  assert.equal((await t.act(`load(${JSON.stringify(saved)})`)).ok, true);
  await t.progress('!s.stack.length&&!p', 'AI defender sacrifices');
  s = await t.raw();
  assert.equal(s.ai3Graveyard.length, 2); assert.equal(s.ai3Battlefield.length, 1);
  assert.equal(s.currentPhase, 'declareAttackers'); t.noFallback(s);
  console.log('PASS: Cast and attach Conscription, then attack the third opponent; the captured trigger restores and that defender sacrifices two before blockers.');

  await t.act('holdAi(true)');
  await t.load({ battlefield: ['Forest', 'Sol Ring', 'Grizzly Bears'], hand: [], mana: {}, library }, {
    phase: 'declareAttackers', activePlayer: 'ai2', priority: 'ai2',
    ai2: { library, battlefield: ['Grizzly Bears', { name: 'Eldrazi Conscription', attachedToName: 'Grizzly Bears' }] }
  });
  s = await t.raw();
  const attacker = s.ai2Battlefield.find(c => c.name === 'Grizzly Bears').instanceId.replace(/^ai2_/, 'ai_');
  await t.act(`aiActions('ai2',[{type:'DECLARE_ATTACK',cardId:${JSON.stringify(attacker)},target:'player'},{type:'PASS_PHASE'}])`);
  await t.act('holdAi(false)');
  await progress("s.pendingResolutionChoice?.resumeKey==='annihilator'", 'human defender sacrifice');
  s = await t.raw();
  assert.equal(s.pendingResolutionChoice.who, 'player'); assert.equal(s.pendingResolutionChoice.min, 2);
  await mkdir('output/cluster192', { recursive: true });
  const screenshot = await t.cdp.send('Page.captureScreenshot', { format: 'png' });
  await writeFile('output/cluster192/annihilator-choice.png', Buffer.from(screenshot.result.data, 'base64'));
  for (const name of ['Forest', 'Sol Ring']) {
    await t.cdp.evaluate(`const c=[...document.querySelectorAll('[role=dialog] [role=button]')].find(c=>c.getAttribute('aria-label')===${JSON.stringify(name)});if(!c)throw Error('Missing sacrifice card');c.click();`);
  }
  await t.cdp.until("return !!document.getElementById('btn-cost-confirm')&&!document.getElementById('btn-cost-confirm').disabled;", 5000, 'two sacrifices selected');
  await t.cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
  await t.progress('!s.stack.length&&!p', 'human sacrifices resolved');
  s = await t.raw();
  assert.deepEqual(s.playerGraveyard.map(c => c.name).sort(), ['Forest', 'Sol Ring']);
  assert.deepEqual(s.playerBattlefield.map(c => c.name), ['Grizzly Bears']);
  t.noFallback(s);
  console.log('PASS: An AI attack makes the human choose exactly two sacrifices through the card picker.');
} catch (error) {
  console.error(await t.cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-12)};'));
  throw error;
} finally { await t.close(); }
