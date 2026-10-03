// The top-5,000 dead rows through the table (EDHREC clusters 314–318).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster314';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-314-318', fixtures: ['edhrec-tutors-314'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const button = async re => t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
// Picks cards in the card-choice modal by id, then confirms.
const pickCards = async ids => {
  for (const id of ids) await t.cdp.evaluate(`const b=document.getElementById('cost-pick-'+${JSON.stringify(id)});if(!b)throw Error('no pick for ${id}');b.click();`);
  await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;`, 5000, 'confirmable');
  await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
};
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 314a — Archdruid's Charm: the human searches for a creature or land
  // card, finds the Forest, and it enters tapped.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Archdruid's Charm"], battlefield: [], mana: { G: 3 }, library: [...Array(6).fill('Island'), 'Forest', 'Hill Giant'] }, { phase: 'main1' });
  await t.act(`cast("Archdruid's Charm")`);
  await t.progress(`p?.kind==='castModalChoice'||p?.kind==='modalChoice'`, 'the modes');
  await t.act('chooseModes(0)');
  await t.progress(`!!document.querySelector('[data-search-card="Forest"]')||s.isSearchingLibrary`, 'the search');
  await t.cdp.until(`return !!document.querySelector('[data-search-card="Forest"]');`, 10000, 'the library open');
  await shot('314-archdruids-charm');
  await t.cdp.evaluate(`document.querySelector('[data-search-card="Forest"]').click();`);
  await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>/Confirm/i.test(b.textContent)&&!b.disabled);`, 5000, 'confirmable');
  await button('/Confirm/i');
  await t.progress(`!s.stack.length&&!p&&!s.isSearchingLibrary&&s.playerBattlefield.some(c=>c.name==='Forest')`, 'the Forest enters');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Forest').tapped, true, 'the Forest enters tapped');
  assert.equal(s.playerHand.length, 0, 'nothing went to the hand');
  console.log("PASS 314a: Archdruid's Charm — the human finds a Forest, and it enters tapped.");

  // 314b — Flare of Cultivation: the human finds a Forest and a Plains, puts
  // the Forest onto the battlefield tapped and the Plains into their hand.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Flare of Cultivation'], battlefield: [], mana: { G: 2, C: 1 }, library: [...Array(6).fill('Island'), 'Forest', 'Plains'] }, { phase: 'main1' });
  await t.act("cast('Flare of Cultivation')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='splitSearch'`, 'the search');
  s = await t.raw();
  const finds = s.pendingResolutionChoice.cards.filter(c => ['Forest', 'Plains'].includes(c.name)).map(c => c.instanceId);
  assert.equal(finds.length, 2, 'the Forest and the Plains are offered');
  await pickCards(finds);
  await t.progress(`s.pendingResolutionChoice?.payload?.stage==='choose'`, 'which enters');
  s = await t.raw();
  await shot('314-flare-of-cultivation');
  await pickCards([s.pendingResolutionChoice.cards.find(c => c.name === 'Forest').instanceId]);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Forest')`, 'the Forest enters');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Forest').tapped, true, 'the Forest enters tapped');
  assert.deepEqual(s.playerHand.map(c => c.name), ['Plains'], 'the Plains goes to the hand');
  console.log('PASS 314b: Flare of Cultivation — the human puts a Forest onto the battlefield tapped and a Plains into their hand.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
