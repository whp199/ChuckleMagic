// Five consecutive support clusters through the real table and saved decisions.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const t = await openTable({ scenario: 'openings-payments-199-203', fixtures: [
  'edhrec-opening-199', 'edhrec-discard-entry-200', 'edhrec-draw-return-201', 'edhrec-exert-mana-202', 'edhrec-activation-color-203'
] });
const click = text => t.cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===${JSON.stringify(text)});if(!b)throw Error('Missing option: '+${JSON.stringify(text)});b.click();`);
const confirm = () => t.cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.includes('Resolve (1 / 1)'));if(!b||b.disabled)throw Error('No confirmation');b.click();`);
const choose = async text => { await click(text); await confirm(); };
const restore = async label => { const capture = await t.act(`capture(${JSON.stringify(label)})`); const result = await t.act(`load(${JSON.stringify(capture)})`); assert.deepEqual(result, { ok: true }); };
const screenshot = async name => { const result = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`output/release0430/${name}.png`, Buffer.from(result.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  const opp = { hand: [], library: Array(6).fill('Forest'), mulliganState: 'kept' };
  await t.load({ hand: ['Gemstone Caverns', 'Forest', 'Sol Ring'], library: Array(6).fill('Forest') },
    { turn: 1, phase: 'untap', firstSeat: 'ai', activePlayer: 'ai', mulligans: true, ai: opp, ai2: opp, ai3: opp });
  await t.cdp.until(`return window.__chuckle.do.prompt()?.kind==='mulligan';`, 10000, 'keep hand');
  await click('Keep Hand');
  await t.progress(`p?.kind==='openingHand'`, 'Caverns opening choice');
  await choose('Begin with Gemstone Caverns on the battlefield');
  await t.progress(`s.openingHandActions?.[0]?.exileFor`, 'Caverns exile choice');
  await restore('caverns-exile'); await screenshot('opening-choice');
  await choose('Exile Sol Ring from your hand');
  await t.progress(`!s.mulliganPhase`, 'opening actions finish');
  let s = await t.raw();
  assert.equal(s.playerBattlefield.find(c => c.name === 'Gemstone Caverns').counters.luck, 1);
  assert.equal(s.playerExile[0].name, 'Sol Ring'); t.noFallback(s);
  console.log('PASS 199: Caverns opens with luck, restores the mandatory exile choice, and exiles the selected card.');

  for (const discard of [true, false]) {
    await t.load({ hand: ['Mox Diamond', 'Forest'], battlefield: [], library: Array(8).fill('Forest') });
    await t.act("cast('Mox Diamond')");
    await t.progress(`s.pendingAsEntersChoice?.kind==='discardEntry'`, 'Mox entry replacement');
    await restore('mox-entry');
    await choose(discard ? 'Discard Forest' : 'Put it into its owner’s graveyard');
    await t.progress(`!s.pendingAsEntersChoice&&!s.stack.length`, 'Mox resolves');
    s = await t.raw(); assert.equal(s.playerBattlefield.some(c => c.name === 'Mox Diamond'), discard);
    assert.equal(s.playerGraveyard.some(c => c.name === (discard ? 'Forest' : 'Mox Diamond')), true); t.noFallback(s);
  }
  console.log('PASS 200: restored Mox Diamond entry can discard a land or decline without an ETB.');

  await t.load({ hand: ['Sol Ring'], battlefield: ['Sylvan Library'], library: Array(8).fill('Forest') }, { phase: 'upkeep' });
  await t.act('pass()');
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='drawAndReturn'`, 'Sylvan trigger');
  await choose('Draw two additional cards');
  await t.progress(`s.pendingResolutionChoice?.payload.stage==='choose'`, 'drawn-card selection');
  await restore('sylvan-choose');
  const ids = (await t.raw()).pendingResolutionChoice.cards.slice(0, 2).map(c => c.instanceId);
  for (const id of ids) await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(id)}).click();`);
  await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
  await t.progress(`s.pendingResolutionChoice?.payload.stage==='pay'`, 'Sylvan life choice');
  await restore('sylvan-pay'); await screenshot('sylvan-choice');
  await choose('Pay 4 life to keep Forest');
  await t.cdp.until(`return window.__chuckle.state.pendingResolutionChoice?.payload.ids.length===1;`, 10000, 'second Sylvan card');
  await choose('Put Forest on top of your library');
  await t.progress(`!s.pendingResolutionChoice&&!s.stack.length`, 'Sylvan finishes');
  s = await t.raw(); assert.equal(s.playerLife, 36); assert.equal(s.playerHand.length, 3); assert.equal(s.playerLibrary[0].instanceId, ids[1]); t.noFallback(s);
  console.log('PASS 201: Sylvan selects actual draws, restores card/life choices, pays once and returns once.');

  await t.load({ hand: ['Grizzly Bears'], battlefield: ['Arena of Glory', 'Mountain'], mana: { G: 1 }, library: Array(8).fill('Forest') });
  await t.act("activate('Arena of Glory')");
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.playerManaPool.R===2)return true;if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[id^=btn-ability-]')].find(b=>/exert/i.test(b.innerText));if(!b)throw Error('No exert ability');b.click();return true;}return false;`, 10000, 'Arena ability');
  await t.progress(`s.playerManaPool.R===2&&!p`, 'exerted red mana');
  s = await t.raw(); assert.equal(s.playerBattlefield.find(c => c.name === 'Arena of Glory').skipNextUntap, true);
  await restore('arena-mana'); await t.act("cast('Grizzly Bears')");
  await t.progress(`s.playerBattlefield.some(c=>c.name==='Grizzly Bears')&&!s.stack.length`, 'hasty creature');
  s = await t.raw(); assert.equal(s.playerBattlefield.find(c => c.name === 'Grizzly Bears').haste, true); t.noFallback(s);
  console.log('PASS 202: Arena pays, taps and exerts; restored mana grants haste when spent on a creature.');

  await t.load({ battlefield: [{ name: 'Throne of Eldraine', chosenColor: 'Black' }], mana: { B: 3, R: 6 }, library: Array(8).fill('Forest') });
  await t.act("activate('Throne of Eldraine')");
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.stack.length||s.playerHand.length===2)return true;if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[id^=btn-ability-]')].find(b=>/Draw two/i.test(b.innerText));if(!b)throw Error('No draw ability');b.click();return true;}return false;`, 10000, 'Throne draw ability');
  await t.progress(`s.playerHand.length===2&&!s.stack.length&&!p`, 'Throne draws');
  s = await t.raw(); assert.equal(s.playerManaPool.B || 0, 0); assert.equal(s.playerManaPool.R, 6); t.noFallback(s);
  console.log('PASS 203: Throne spends its chosen color and keeps the other-colored mana.');
} catch (error) { await writeFile('output/release0430/browser-failure.json', JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
