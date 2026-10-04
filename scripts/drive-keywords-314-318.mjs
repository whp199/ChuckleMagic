// The top-5,000 dead rows through the table (EDHREC clusters 314–318).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster314';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-314-318', fixtures: ['edhrec-tutors-314', 'edhrec-libraries-315', 'edhrec-hosers-316', 'edhrec-modes-317', 'edhrec-drains-318'] });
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

  // 315a — Bribery: the human searches the AI's library and puts its Shivan
  // Dragon onto the battlefield under their own control.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Bribery'], battlefield: [], mana: { U: 2, C: 3 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, library: [...Array(6).fill('Island'), 'Shivan Dragon'], battlefield: [] } });
  await t.act("cast('Bribery')");
  // An opponent-only target: the AI is the first option.
  await t.aimAt('AI', 'ai', 0);
  await t.progress(`!!document.querySelector('[data-search-card="Shivan Dragon"]')||s.isSearchingLibrary`, 'the search');
  await t.cdp.until(`return !!document.querySelector('[data-search-card="Shivan Dragon"]');`, 10000, "the AI's library open");
  await shot('315-bribery');
  await t.cdp.evaluate(`document.querySelector('[data-search-card="Shivan Dragon"]').click();`);
  await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>/Confirm/i.test(b.textContent)&&!b.disabled);`, 5000, 'confirmable');
  await button('/Confirm/i');
  await t.progress(`!s.stack.length&&!p&&!s.isSearchingLibrary&&s.playerBattlefield.some(c=>c.name==='Shivan Dragon')`, 'the Dragon enters');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Shivan Dragon').owner, 'ai', 'the AI still owns it');
  assert.ok(!s.aiLibrary.some(c => c.name === 'Shivan Dragon'), "it left the AI's library");
  console.log("PASS 315a: Bribery — the human puts the AI's Shivan Dragon onto the battlefield under their control.");

  // 315b — Praetor's Grasp: the human exiles the AI's Lightning Bolt face
  // down, then casts it from the AI's exile at the AI.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Praetor's Grasp"], battlefield: [], mana: { B: 3, R: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, library: [...Array(6).fill('Island'), 'Lightning Bolt'], battlefield: [] } });
  await t.act(`cast("Praetor's Grasp")`);
  await t.aimAt('AI', 'ai', 0);
  await t.progress(`!!document.querySelector('[data-search-card="Lightning Bolt"]')||s.isSearchingLibrary`, 'the search');
  await t.cdp.until(`return !!document.querySelector('[data-search-card="Lightning Bolt"]');`, 10000, "the AI's library open");
  await t.cdp.evaluate(`document.querySelector('[data-search-card="Lightning Bolt"]').click();`);
  await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>/Confirm/i.test(b.textContent)&&!b.disabled);`, 5000, 'confirmable');
  await button('/Confirm/i');
  await t.progress(`!s.stack.length&&!p&&!s.isSearchingLibrary&&s.aiExile.some(c=>c.name==='Lightning Bolt')`, 'the Bolt exiled');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiExile.find(c => c.name === 'Lightning Bolt').faceDown, true, 'face down');
  assert.ok(!s.logHistory.some(l => /Lightning Bolt/.test(l)), 'no log line names the hidden card');
  const life = s.aiLife;
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('AI', 'ai', 1);
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Lightning Bolt')`, 'the Bolt resolves');
  s = await t.raw(); t.noFallback(s);
  await shot('315-praetors-grasp');
  assert.equal(s.aiLife, life - 3, 'the Bolt hits the AI');
  console.log("PASS 315b: Praetor's Grasp — the human exiles the AI's Lightning Bolt face down and casts it at the AI.");

  // 316a — Aven Mindcensor: under the AI's Mindcensor the human's Diabolic
  // Tutor sees only the top four cards; Shivan Dragon, fifth, is not offered.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Diabolic Tutor'], battlefield: [], mana: { B: 2, C: 2 }, library: ['Island', 'Island', 'Lightning Bolt', 'Island', 'Shivan Dragon', 'Plains', 'Plains', 'Plains'] },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Aven Mindcensor'] } });
  await t.act("cast('Diabolic Tutor')");
  await t.progress(`!!document.querySelector('[data-search-card="Lightning Bolt"]')||s.isSearchingLibrary`, 'the search');
  await t.cdp.until(`return !!document.querySelector('[data-search-card="Lightning Bolt"]');`, 10000, 'the top four');
  const offered = await t.cdp.evaluate(`return [...document.querySelectorAll('[data-search-card]')].map(e=>e.getAttribute('data-search-card'));`);
  assert.ok(!offered.includes('Shivan Dragon'), 'the fifth card is not offered');
  await shot('316-aven-mindcensor');
  await t.cdp.evaluate(`document.querySelector('[data-search-card="Lightning Bolt"]').click();`);
  await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>/Confirm/i.test(b.textContent)&&!b.disabled);`, 5000, 'confirmable');
  await button('/Confirm/i');
  await t.progress(`!s.stack.length&&!p&&!s.isSearchingLibrary&&s.playerHand.some(c=>c.name==='Lightning Bolt')`, 'the Bolt in hand');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerLibrary.some(c => c.name === 'Shivan Dragon'), 'the Dragon stays in the library');
  assert.ok(s.logHistory.some(l => /top 4 cards.*Aven Mindcensor/.test(l)), 'the limit is logged');
  console.log("PASS 316a: Aven Mindcensor — the human's Diabolic Tutor sees only the top four cards and takes Lightning Bolt.");

  // 316b — Ob Nixilis, Unshackled: the human's Evolving Wilds finds a Forest,
  // and the AI's Ob Nixilis makes them sacrifice a creature and lose 10 life.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Evolving Wilds', 'Grizzly Bears', 'Hill Giant'], library: ['Forest', ...Array(7).fill('Plains')] },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Ob Nixilis, Unshackled'] } });
  s = await t.raw();
  const lifeBefore = s.playerLife;
  await t.act("activate('Evolving Wilds')");
  await t.progress(`!!document.querySelector('[data-search-card="Forest"]')||s.isSearchingLibrary`, 'the fetch');
  await t.cdp.until(`return !!document.querySelector('[data-search-card="Forest"]');`, 10000, 'the library open');
  await t.cdp.evaluate(`document.querySelector('[data-search-card="Forest"]').click();`);
  await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>/Confirm/i.test(b.textContent)&&!b.disabled);`, 5000, 'confirmable');
  await button('/Confirm/i');
  await t.progress(`p?.kind==='keepSacrifice'`, 'the edict');
  await shot('316-ob-nixilis');
  // The edict asks which creature goes: the Bears.
  await t.cdp.evaluate("window.__chuckle.do.keepCreatures('Grizzly Bears');");
  await t.progress(`!s.stack.length&&!p&&!s.playerBattlefield.some(c=>c.name==='Grizzly Bears')`, 'the trigger resolves');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.some(c => c.name === 'Hill Giant'), 'the Giant stays');
  assert.ok(s.playerBattlefield.some(c => c.name === 'Forest'), 'the Forest was found');
  assert.equal(s.playerLife, lifeBefore - 10, 'ten life');
  console.log("PASS 316b: Ob Nixilis, Unshackled — the human's fetch costs them Grizzly Bears and 10 life.");

  // 317a — Retreat to Coralhelm: the human plays an Island, chooses "tap or
  // untap target creature" and taps the AI's Grizzly Bears.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Island'], battlefield: ['Retreat to Coralhelm'], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'] } });
  await t.act("playLand('Island')");
  await t.progress(`p?.kind==='modalChoice'||p?.kind==='castModalChoice'||!!document.querySelector('[role="dialog"]')`, 'the Retreat modes');
  await shot('317-retreat-modes');
  await t.act('chooseModes(0)');
  await t.progress(`p?.kind==='targeting'||p?.kind==='zoneTarget'||!!window.__chuckleFlags?.targeting`, 'the target');
  await t.act("target('Grizzly Bears','ai')");
  await t.progress(`!s.stack.length&&!p&&!!s.aiBattlefield.find(c=>c.name==='Grizzly Bears')?.tapped`, 'the Bears tapped');
  s = await t.raw(); t.noFallback(s);
  console.log("PASS 317a: Retreat to Coralhelm — the human's landfall taps the AI's Grizzly Bears.");

  // 317b — Will of the Mardu: the human chooses the Warriors mode, aimed at
  // the AI, and gets a Warrior for each of its two creatures.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Will of the Mardu'], battlefield: [], mana: { R: 1, B: 1, W: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears', 'Hill Giant'] } });
  await t.act("cast('Will of the Mardu')");
  await t.progress(`p?.kind==='castModalChoice'||p?.kind==='modalChoice'`, 'the modes');
  await t.act('chooseModes(0)');
  await t.aimAt('AI', 'ai', 1);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.isToken).length===2`, 'two Warriors');
  s = await t.raw(); t.noFallback(s);
  await shot('317-will-of-the-mardu');
  console.log("PASS 317b: Will of the Mardu — the human makes a Warrior for each of the AI's two creatures.");

  // 318a — Volcanic Torrent: after Lightning Bolt, the human's Torrent deals
  // 2 to each creature and planeswalker the AI controls; the Grizzly Bears
  // die and the Hill Giant survives.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt', 'Volcanic Torrent'], battlefield: [], mana: { R: 2, C: 4 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears', 'Hill Giant'] } });
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('AI', 'ai', 1);
  await t.progress(`!s.stack.length&&!p`, 'the Bolt');
  await t.act("cast('Volcanic Torrent')");
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Volcanic Torrent')`, 'the Torrent');
  s = await t.raw(); t.noFallback(s);
  await shot('318-volcanic-torrent');
  assert.ok(s.aiGraveyard.some(c => c.name === 'Grizzly Bears'), 'the Bears die to 2');
  assert.ok(s.aiBattlefield.some(c => c.name === 'Hill Giant'), 'the Hill Giant survives');
  console.log("PASS 318a: Volcanic Torrent — the human's second spell deals 2 to each of the AI's creatures.");

  // 318b — Kambal, Profiteering Mayor: the human's Raise the Alarm makes two
  // Soldiers; each opponent loses 1 life and the human gains 1.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Raise the Alarm'], battlefield: ['Kambal, Profiteering Mayor'], mana: { W: 1, C: 1 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  s = await t.raw();
  const before = [s.playerLife, s.aiLife];
  await t.act("cast('Raise the Alarm')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.isToken).length===2&&s.playerLife===${before[0] + 1}`, 'the drain');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiLife, before[1] - 1, 'the AI loses 1');
  console.log("PASS 318b: Kambal, Profiteering Mayor — the human's two Soldiers drain each opponent for 1.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
