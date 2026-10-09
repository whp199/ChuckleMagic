// The top-5,000 dead rows through the table (EDHREC clusters 439–448).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster439';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-439-448', fixtures: ['edhrec-timepiece-439'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 439a — Perpetual Timepiece: the human pays {2} and exiles it, then
  // shuffles Grizzly Bears and Lightning Bolt from their graveyard into their
  // library; the Forest stays.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Perpetual Timepiece'], graveyard: ['Grizzly Bears', 'Forest', 'Lightning Bolt'], mana: { C: 2 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>/Shuffle any number/i.test(b.textContent));if(!b)throw Error('no shuffle ability');b.click();return true;}if(!window.__chuckle.state.stack.length&&!window.__chuckle.state.pendingResolutionChoice)window.__chuckle.do.activate("Perpetual Timepiece");return !!window.__chuckle.state.stack.length||!!window.__chuckle.state.pendingResolutionChoice;`, 8000, "the Timepiece's shuffle");
  await t.progress(`s.pendingResolutionChoice?.kind==='cards'&&/Perpetual Timepiece/.test(s.pendingResolutionChoice.sourceCardName||'')`, 'the pick');
  s = await t.raw();
  assert.deepEqual(s.pendingResolutionChoice.cards.map(c => c.name).sort(), ['Forest', 'Grizzly Bears', 'Lightning Bolt'], 'every graveyard card offered');
  await shot('439-perpetual-timepiece');
  await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice(q.cards.filter(c=>['Grizzly Bears','Lightning Bolt'].includes(c.name)).map(c=>c.instanceId));return true;`);
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.playerGraveyard.length===1`, 'the shuffle');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerGraveyard.map(c => c.name), s.playerExile.map(c => c.name), s.playerLibrary.filter(c => c.name !== 'Plains').map(c => c.name).sort()],
    [['Forest'], ['Perpetual Timepiece'], ['Grizzly Bears', 'Lightning Bolt']], 'the two cards shuffled in; the Timepiece exiled');
  console.log('PASS 439a: Perpetual Timepiece — exiled for {2}, it shuffles Grizzly Bears and Lightning Bolt into the library; the Forest stays.');

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
