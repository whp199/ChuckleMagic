// The top-5,000 dead rows through the table (EDHREC clusters 509–518).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster509';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-509-518', fixtures: ['edhrec-bushwhack-509', 'edhrec-scapeshift-510'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 509a — Bushwhack: the human chooses the fight mode, aims it at their Craw
  // Wurm, then at AI's Hill Giant; the Giant dies, the Wurm keeps 3 damage.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Bushwhack'], battlefield: ['Craw Wurm', 'Llanowar Elves'], mana: { G: 1 }, library: Array(8).fill('Forest') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await t.act("cast('Bushwhack')");
  await t.progress(`p?.kind==='castModalChoice'`, 'the mode choice');
  await shot('509-bushwhack');
  await t.act('chooseModes(1)');
  await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, 'the first target');
  // The first slot is the human's own creature: AI's Giant is refused there.
  await t.act("target('Hill Giant','ai')");
  assert.ok(!(await t.raw()).stack.length, 'no cast on a wrong-side first target');
  await t.act("target('Craw Wurm','player')");
  await t.act("target('Hill Giant','ai')");
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Bushwhack')`, 'the fight');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiGraveyard.map(c => c.name), s.playerBattlefield.find(c => c.name === 'Craw Wurm')?.damageMarked], [['Hill Giant'], 3], 'the Giant dies; the Wurm keeps 3');
  assert.ok(s.logHistory.some(l => /"Craw Wurm" fights "Hill Giant"/.test(l)), 'the fight is logged');
  console.log("PASS 509a: Bushwhack — the human chooses the fight, aims it at their Craw Wurm and AI's Hill Giant; the Giant dies and the Wurm keeps 3 damage.");

  // 510a — Scapeshift: the human sacrifices Island and Command Tower, then
  // searches for two land cards and puts Plains and Mountain onto the
  // battlefield tapped.
  {
    const searchPick = async name => {
      await t.cdp.evaluate(`document.querySelector('[data-search-card="${name}"]').click();`);
      await t.sleep(200);
    };
    await t.act('holdAi(true)');
    await t.load({ hand: ['Scapeshift'], battlefield: ['Forest', 'Island', 'Command Tower'], mana: { G: 4 }, library: ['Plains', 'Mountain', 'Grizzly Bears', 'Grizzly Bears'] },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
    await t.act("cast('Scapeshift')");
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='landSacrificeSearch'`, 'the sacrifice choice');
    s = await t.raw();
    assert.deepEqual([s.pendingResolutionChoice.cards.map(c => c.name).sort(), s.pendingResolutionChoice.min, s.pendingResolutionChoice.max],
      [['Command Tower', 'Forest', 'Island'], 0, 3], 'any number of the three lands');
    await shot('510-scapeshift');
    await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice(q.cards.filter(c=>c.name==='Island'||c.name==='Command Tower').map(c=>c.instanceId));return true;`);
    await t.progress('s.isSearchingLibrary', 'the search opens');
    await t.cdp.until('return document.querySelectorAll("[data-search-card]").length>0;', 15000, 'the search picker');
    const offered = await t.cdp.evaluate('return [...document.querySelectorAll("[data-search-card]")].map(c=>c.dataset.searchCard);');
    assert.deepEqual([...new Set(offered)].sort(), ['Mountain', 'Plains'], 'only land cards are offered');
    s = await t.raw();
    assert.deepEqual(s.playerGraveyard.map(c => c.name).sort(), ['Command Tower', 'Island'], 'sacrificed before the search');
    await searchPick('Plains'); await searchPick('Mountain');
    await t.cdp.until("return [...document.querySelectorAll('button')].some(b=>/Confirm Selection \\(2 cards\\)/.test(b.textContent)&&!b.disabled);", 5000, 'two picks registered');
    await t.cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Confirm Selection/.test(b.textContent)).click();");
    await t.progress(`!s.stack.length&&!p&&!s.isSearchingLibrary&&s.playerGraveyard.some(c=>c.name==='Scapeshift')`, 'Scapeshift resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual(s.playerBattlefield.map(c => c.name).sort(), ['Forest', 'Mountain', 'Plains'], 'two lands for two');
    assert.ok(s.playerBattlefield.filter(c => c.name !== 'Forest').every(c => c.tapped), 'the found lands enter tapped');
    assert.deepEqual([s.playerGraveyard.map(c => c.name).sort(), s.playerLibrary.map(c => c.name)], [['Command Tower', 'Island', 'Scapeshift'], ['Grizzly Bears', 'Grizzly Bears']]);
    console.log('PASS 510a: Scapeshift — the human sacrifices Island and Command Tower and puts Plains and Mountain onto the battlefield tapped.');
  }

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
