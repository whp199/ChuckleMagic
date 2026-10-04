// The top-5,000 dead rows through the table (EDHREC clusters 319–323).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster319';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-319-323', fixtures: ['edhrec-agent-319'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const button = async re => t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 319a — Opposition Agent: under the AI's Agent the human's Diabolic Tutor
  // is the AI's to choose; the find is exiled for the AI, and the human is
  // asked nothing.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Diabolic Tutor'], battlefield: [], mana: { B: 2, C: 2 }, library: ['Island', 'Shivan Dragon', 'Lightning Bolt', 'Island', 'Plains', 'Plains'] },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Opposition Agent'] } });
  await t.act("cast('Diabolic Tutor')");
  await t.progress(`!s.stack.length&&!p&&!s.isSearchingLibrary&&s.playerGraveyard.some(c=>c.name==='Diabolic Tutor')`, 'the tutor resolves');
  s = await t.raw(); t.noFallback(s);
  await shot('319-agent-human-tutor');
  const taken = s.playerExile.filter(c => c.castPermission?.by === 'ai');
  assert.equal(taken.length, 1, 'one find exiled for the AI');
  assert.equal(s.playerHand.length, 0, "nothing reaches the human's hand");
  assert.ok(s.logHistory.some(l => /"Opposition Agent": .* exiles .* may play it/.test(l)), 'the exile is logged');
  console.log(`PASS 319a: Opposition Agent — the AI chooses the human's Diabolic Tutor find (${taken[0].name}) and exiles it for itself.`);

  // 319b — the human's Opposition Agent: their Fertilid makes the AI search;
  // the human chooses the AI's Mountain, which is exiled for them, and plays
  // it as their land.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Opposition Agent', { name: 'Fertilid', counters: { '+1/+1': 2 } }], mana: { G: 1, C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [], library: [...Array(6).fill('Island'), 'Mountain'] } });
  await t.act("activate('Fertilid')");
  await t.aimAt('AI', 'ai', 1);
  await t.progress(`!!document.querySelector('[data-search-card="Mountain"]')||s.isSearchingLibrary`, "the AI's search");
  await t.cdp.until(`return !!document.querySelector('[data-search-card="Mountain"]');`, 10000, "the AI's library open");
  await shot('319-agent-fertilid');
  await t.cdp.evaluate(`document.querySelector('[data-search-card="Mountain"]').click();`);
  await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>/Confirm/i.test(b.textContent)&&!b.disabled);`, 5000, 'confirmable');
  await button('/Confirm/i');
  await t.progress(`!s.stack.length&&!p&&!s.isSearchingLibrary&&s.aiExile.some(c=>c.name==='Mountain')`, 'the Mountain exiled');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiExile.find(c => c.name === 'Mountain').castPermission?.by, 'player', 'the human may play it');
  assert.ok(!s.aiBattlefield.some(c => c.name === 'Mountain'), 'not onto the AI battlefield');
  await t.act("playLand('Mountain')");
  await t.progress(`s.playerBattlefield.some(c=>c.name==='Mountain')`, 'the Mountain played');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Mountain').owner, 'ai', 'the AI still owns it');
  console.log("PASS 319b: Opposition Agent — the human's Fertilid makes the AI search; the human exiles its Mountain and plays it.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
