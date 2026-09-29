// Five consecutive support clusters through the table, including saved choices.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const t = await openTable({ scenario: 'terms-timing-204-208', fixtures: [
  'edhrec-braids-204', 'edhrec-boast-205', 'edhrec-target-life-206', 'edhrec-necropotence-207', 'edhrec-veil-208'
] });
const restore = async label => { const capture = await t.act(`capture(${JSON.stringify(label)})`); assert.deepEqual(await t.act(`load(${JSON.stringify(capture)})`), { ok: true }); };
const pick = async id => { await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(id)}).click();`); await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`); };
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`output/release0440/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await t.load({ battlefield: ['Braids, Arisen Nightmare', 'Ornithopter'], library: Array(8).fill('Forest') },
    { phase: 'main2', ai: { battlefield: ['Sol Ring'], library: Array(8).fill('Forest') } });
  await t.act('pass()'); await t.progress(`s.pendingResolutionChoice?.resumeKey==='sharedSacrifice'`, 'Braids sacrifice choice');
  await restore('braids-offer'); await shot('braids-choice');
  let s = await t.raw(); await pick(s.pendingResolutionChoice.cards.find(c => c.name === 'Ornithopter').instanceId);
  await t.progress(`!s.pendingResolutionChoice&&!s.stack.length&&s.playerHand.length===2`, 'Braids opponents finish');
  s = await t.raw(); assert.equal(s.aiGraveyard[0].name, 'Sol Ring'); assert.equal(s.ai2Life, 38); assert.equal(s.ai3Life, 38); t.noFallback(s);
  console.log('PASS 204: saved Braids choice sacrifices an artifact creature; an opponent pays and two decline.');

  await t.load({ battlefield: [{ name: 'Usher of the Fallen', attacksThisTurn: 1 }, 'Birgi, God of Storytelling', 'Frenzied Raider'], mana: { W: 3, C: 3 }, library: Array(8).fill('Forest') }, { phase: 'main2' });
  for (let n = 1; n <= 2; n++) {
    await t.act("activate('Usher of the Fallen')");
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.isToken).length===${n}`, 'boast resolves');
    if (n === 1) await restore('boast-used-once');
  }
  s = await t.raw(); assert.equal(s.playerBattlefield.find(c => c.name === 'Frenzied Raider').counters['+1/+1'], 2); t.noFallback(s);
  await t.act("activate('Usher of the Fallen')"); await t.sleep(150);
  s = await t.raw(); assert.equal(s.stack.length, 0); assert.equal(s.playerBattlefield.filter(c => c.isToken).length, 2);
  console.log('PASS 205: Birgi permits two boasts across capture; Raider triggers twice and the third activation is refused.');

  await t.load({ hand: ['Lightning Bolt'], mana: { R: 1 }, library: Array(8).fill('Forest') },
    { ai2: { battlefield: ['Terror of the Peaks'], library: Array(8).fill('Forest') } });
  await t.act("cast('Lightning Bolt')"); await t.aimAt('Terror of the Peaks', 'ai2');
  await t.progress(`s.playerLife===37&&!s.stack.length&&!p`, 'target life payment');
  s = await t.raw(); assert.equal(s.ai2Battlefield.find(c => c.name === 'Terror of the Peaks').damageMarked, 3); t.noFallback(s);
  console.log('PASS 206: targeting Terror pays three life and resolves the chosen damage spell.');

  await t.load({ battlefield: ['Necropotence'], library: ['Sol Ring', ...Array(8).fill('Forest')] }, { phase: 'main2' });
  await t.act("activate('Necropotence')"); await t.progress(`s.playerExile.length===1&&!s.stack.length&&!p`, 'Necropotence exile');
  await restore('necropotence-hidden'); await t.act("openZone('exile')"); await t.sleep(100);
  const text = await t.cdp.evaluate('return document.body.innerText;'); assert.ok(text.includes('Face-down card')); assert.ok(!text.includes('Sol Ring')); await shot('hidden-exile');
  await t.cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='Close');if(!b)throw Error('No close button');b.click();`);
  await t.act('pass()'); await t.progress(`s.playerHand.some(c=>c.name==='Sol Ring')&&!s.stack.length`, 'Necropotence delayed return');
  s = await t.raw(); assert.equal(s.playerLife, 39); assert.equal(s.playerHand[0].faceDown, undefined); assert.ok(!s.logHistory.join('\n').includes('Sol Ring')); t.noFallback(s);
  console.log('PASS 207: capture retains hidden exile, the UI conceals it, and the own end step returns it without drawing.');

  await t.load({ hand: ['Veil of Summer'], battlefield: ['Grizzly Bears'], mana: { G: 1 }, library: Array(8).fill('Forest') },
    { activePlayer: 'ai2', priority: 'ai2', ai2: { hand: ['Duress'], mana: { B: 1 }, library: Array(8).fill('Forest') } });
  s = await t.raw(); const duress = s.ai2Hand[0].instanceId.replace(/^ai2_/, 'ai_');
  await t.act(`aiActions('ai2',[{type:'CAST_SPELL',cardId:${JSON.stringify(duress)},targetCardId:'player'}])`);
  await t.cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Duress')&&window.__chuckle.state.priorityPlayer==='player';`, 15000, 'Duress response window');
  await t.act("cast('Veil of Summer')");
  await t.progress(`!s.stack.length&&!p&&s.playerHand.length===1`, 'Veil protects against Duress');
  s = await t.raw(); assert.deepEqual(s.playerProtection.player.hexproofColors, ['blue', 'black']); assert.equal(s.playerHand[0].name, 'Forest'); assert.ok(s.playerBattlefield[0].tempHexproofColors.length === 2); t.noFallback(s);
  await restore('veil-granted');
  console.log('PASS 208: Veil draws for the opposing black cast, protects its player from Duress and preserves grants in capture.');
} catch (error) { await writeFile('output/release0440/browser-failure.json', JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
