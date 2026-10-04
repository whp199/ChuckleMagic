// The top-5,000 dead rows through the table (EDHREC clusters 319–323).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster319';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-319-323', fixtures: ['edhrec-agent-319', 'edhrec-fights-320'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
// Picks cards in the card-choice modal by id, then confirms.
const pickCards = async ids => {
  for (const id of ids) await t.cdp.evaluate(`const b=document.getElementById('cost-pick-'+${JSON.stringify(id)});if(!b)throw Error('no pick for ${id}');b.click();`);
  await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;`, 5000, 'confirmable');
  await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
};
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

  // 320a — Smell Fear: the human proliferates their Grizzly Bears' +1/+1
  // counter first, so the 4/4 Bears kill the AI's Hill Giant and survive.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Smell Fear'], battlefield: [{ name: 'Grizzly Bears', counters: { '+1/+1': 1 } }], mana: { G: 1, C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await t.act("cast('Smell Fear')");
  await t.progress(`p?.kind==='targeting'`, 'the first target');
  await t.act("target('Grizzly Bears','player')");
  await t.progress(`p?.kind==='targeting'&&p.selected===1`, 'the second target');
  await t.act("target('Hill Giant','ai')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='proliferate'`, 'the proliferate choice');
  await shot('320-smell-fear');
  s = await t.raw();
  await pickCards([s.playerBattlefield.find(c => c.name === 'Grizzly Bears').instanceId]);
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.aiBattlefield.some(c=>c.name==='Hill Giant')`, 'the fight');
  s = await t.raw(); t.noFallback(s);
  const bears = s.playerBattlefield.find(c => c.name === 'Grizzly Bears');
  assert.equal(bears?.counters?.['+1/+1'], 2, 'the counter grew first');
  assert.equal(bears?.damageMarked, 3, 'the 4/4 took 3 and lives');
  console.log("PASS 320a: Smell Fear — the human proliferates their Bears to a 4/4, which kills the AI's Hill Giant and survives.");

  // 320b — Primal Might for X=3: the human's Grizzly Bears become a 5/5 and
  // kill the AI's Hill Giant.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Primal Might'], battlefield: ['Grizzly Bears'], mana: { G: 1, C: 3 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await t.act("cast('Primal Might')");
  await t.progress(`p?.kind==='targeting'||p?.kind==='manaPayment'`, 'the X or the target');
  for (let i = 0; i < 4; i++) {
    const p = await t.prompt();
    if (p?.kind === 'manaPayment') {
      await t.cdp.evaluate(`const input=document.querySelector('[role=dialog] input[type=number]');if(input){Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,3);input.dispatchEvent(new Event('input',{bubbles:true}));}`);
      await t.cdp.until(`return [...document.querySelectorAll('[role=dialog] button')].some(b=>/Pay & Cast/.test(b.textContent)&&!b.disabled);`, 5000, 'payable');
      await shot('320-primal-might-x');
      await t.cdp.evaluate(`[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent)).click();`);
    } else if (p?.kind === 'targeting' && !p.selected) await t.act("target('Grizzly Bears','player')");
    else if (p?.kind === 'targeting') await t.act("target('Hill Giant','ai')");
    else break;
    await t.cdp.until(`const p=window.__chuckle.do.prompt();return p?.kind!==${JSON.stringify(p?.kind)}||p?.selected!==${JSON.stringify(p?.selected ?? null)};`, 5000, 'the next step');
  }
  await t.progress(`!s.stack.length&&!p&&!s.aiBattlefield.some(c=>c.name==='Hill Giant')`, 'the fight');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Grizzly Bears')?.damageMarked, 3, 'the 5/5 took 3 and lives');
  assert.equal(s.playerGraveyard.find(c => c.name === 'Primal Might')?.name, 'Primal Might');
  console.log("PASS 320b: Primal Might — the human's X=3 makes their Bears a 5/5 that kills the AI's Hill Giant.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
