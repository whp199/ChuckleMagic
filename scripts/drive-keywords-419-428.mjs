// The top-5,000 dead rows through the table (EDHREC clusters 419–428).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster419';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-419-428', fixtures: ['edhrec-discards-419'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 419a — Grab the Prize: the human discards Grizzly Bears to cast it, draws
  // two, and each opponent takes 2.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Grab the Prize', 'Grizzly Bears'], battlefield: [], mana: { R: 1, C: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Grab the Prize")`);
  await t.progress(`p?.kind==='castCost'||(!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Grab the Prize'))`, 'the discard cost');
  if ((await t.prompt())?.kind === 'castCost') await t.act('payCost("Grizzly Bears")');
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Grab the Prize')`, 'Grab the Prize resolves');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiLife, s.ai2Life, s.ai3Life, s.playerHand.length], [38, 38, 38, 2], '2 damage to each opponent, two cards drawn');
  assert.ok(s.playerGraveyard.some(c => c.name === 'Grizzly Bears'), 'the Bears discarded');
  await shot('419-grab-the-prize');
  console.log('PASS 419a: Grab the Prize — the human discards Grizzly Bears, draws two, and each opponent takes 2.');

  // 419b — Reckless Handling: the human finds Sol Ring, discards it at
  // random (their only card), and each opponent takes 2.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Reckless Handling'], battlefield: [], mana: { R: 1, C: 1 }, library: ['Sol Ring', 'Island', 'Island', 'Island'] },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Reckless Handling")`);
  await t.progress(`p?.kind==='librarySearch'||!!s.isSearchingLibrary`, 'the search');
  await t.cdp.evaluate(`const c=[...document.querySelectorAll('.mtg-card-container')].find(e=>[...e.querySelectorAll('span')].some(n=>n.textContent.trim()==='Sol Ring'));if(!c)throw Error('Sol Ring unavailable');c.click();`);
  await t.cdp.until(`const b=[...document.querySelectorAll('button')].find(b=>/^Confirm Selection/.test(b.textContent.trim()));if(b&&!b.disabled){b.click();return true;}return false;`, 5000, 'the confirm');
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Sol Ring')`, 'the random discard');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiLife, s.ai2Life, s.ai3Life], [38, 38, 38], 'an artifact discarded: 2 damage to each opponent');
  await shot('419-reckless-handling');
  console.log('PASS 419b: Reckless Handling — the human finds Sol Ring, discards it at random, and each opponent takes 2.');

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
