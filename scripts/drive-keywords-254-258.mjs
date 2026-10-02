// Keyword mechanics through the table (EDHREC clusters 254–258): afterlife,
// surge and spectacle; converge and ingest; clash; and the later clusters'
// flows.
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster254';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-254-258', fixtures: ['edhrec-afterlife-surge-254', 'edhrec-converge-ingest-255', 'edhrec-clash-256'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 254 — surge: after Opt, the cast dialog offers Surge {1}{R} for Reckless
  // Bushwhacker; it enters surged and pumps the other creature with haste.
  await t.load({ hand: ['Opt', 'Reckless Bushwhacker'], battlefield: ['Island', 'Mountain', 'Mountain', 'Grizzly Bears'], library: Array(8).fill('Island') }, { phase: 'main1' });
  await t.act("cast('Opt')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='lookOrder'`, "Opt's scry");
  await t.cdp.until("const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;", 5000, 'the scry confirm');
  await t.cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.playerGraveyard.some(c=>c.name==='Opt')`, 'Opt resolves');
  await t.act("cast('Reckless Bushwhacker')");
  await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>b.textContent.trim().startsWith('Surge'));`, 10000, 'the surge choice');
  await shot('254-surge-choice');
  await t.cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith('Surge')).click();`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Reckless Bushwhacker')`, 'the Bushwhacker resolves');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.find(c => c.name === 'Reckless Bushwhacker')?.surged, 'cast by surge');
  assert.equal(s.playerBattlefield.filter(c => /Mountain/.test(c.name) && c.tapped).length, 2, 'paid {1}{R} with the two Mountains');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Grizzly Bears')?.tempPower, 1, 'the Bears got +1/+0');
  console.log('PASS 254: after Opt, Reckless Bushwhacker is cast for its surge cost from the cast dialog and pumps the Grizzly Bears.');

  // 255 — converge: Painful Truths paid with white, blue and black mana draws
  // three cards and loses 3 life.
  await t.load({ hand: ['Painful Truths'], battlefield: ['Plains', 'Island', 'Swamp'], library: Array(8).fill('Island') }, { phase: 'main1' });
  s = await t.raw();
  const life = s.playerLife, handSize = s.playerHand.length;
  await t.act("cast('Painful Truths')");
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Painful Truths')`, 'Painful Truths resolves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerHand.length, handSize - 1 + 3, 'three cards for three colors');
  assert.equal(life - s.playerLife, 3, 'and 3 life');
  console.log('PASS 255: Painful Truths paid with three colors draws three cards and loses 3 life.');

  // 256 — clash: Research the Deep draws, then clashes with the next seat;
  // the player's Shivan Dragon beats the AI's Island, the player puts the
  // Dragon on the bottom from the Clash choice, and the spell returns to hand.
  await t.load({ hand: ['Research the Deep'], battlefield: ['Island', 'Island'], library: ['Island', 'Shivan Dragon', ...Array(6).fill('Island')] },
    { phase: 'main1', ai: { ...t.base.ai, library: Array(8).fill('Island') } });
  await t.act("cast('Research the Deep')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='clash'`, 'the clash choice');
  await shot('256-clash-choice');
  s = await t.raw();
  assert.match(s.pendingResolutionChoice.choiceNote, /Clash: keep "Shivan Dragon" on top/);
  await t.cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Put it on the bottom')).click();`);
  await t.cdp.until("return [...document.querySelectorAll('button')].some(b=>/^Resolve/.test(b.textContent)&&!b.disabled);", 5000, 'the clash answer');
  await t.cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/^Resolve/.test(b.textContent)&&!b.disabled).click();");
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice`, 'Research the Deep resolves');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerHand.some(c => c.name === 'Research the Deep'), 'returned to hand on the win');
  assert.equal(s.playerLibrary.at(-1)?.name, 'Shivan Dragon', 'the Dragon went to the bottom');
  console.log('PASS 256: Research the Deep clashes, wins with Shivan Dragon (bottomed from the Clash choice) and returns to its owner\'s hand.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
