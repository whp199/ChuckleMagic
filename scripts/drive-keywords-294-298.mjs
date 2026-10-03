// The top-5,000 dead rows through the table (EDHREC clusters 294–298).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster294';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-294-298', fixtures: ['edhrec-reflexive-294'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const idOf = (state, zone, name) => state[zone].find(c => c.name === name)?.instanceId;
const button = async re => t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 294a — Grist, the Hunger Tide's −2: the human sacrifices the Llanowar
  // Elves in the gate's question; the reflexive ability goes on the stack and
  // the human aims its destroy at the AI's Hill Giant.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Grist, the Hunger Tide', counters: { loyalty: 3 } }, 'Llanowar Elves'], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  s = await t.raw();
  const elvesId = idOf(s, 'playerBattlefield', 'Llanowar Elves');
  await t.act("activate('Grist, the Hunger Tide')");
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return true;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/sacrifice a creature/i.test(b.textContent));if(!b)return false;b.click();return true;`, 8000, 'the −2');
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='sacrificeGate'`, 'the sacrifice question');
  await shot('294-grist-sacrifice');
  await t.cdp.evaluate(`document.getElementById(${JSON.stringify(`cost-pick-${elvesId}`)}).click();`);
  await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;`, 5000, 'Confirm');
  await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
  await t.aimAt('Hill Giant', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Hill Giant')`, 'the reflexive destroy');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Llanowar Elves'), 'the Elves sacrificed');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Grist, the Hunger Tide').counters.loyalty, 1, 'paid −2');
  assert.ok(s.logHistory.some(l => /reflexive ability goes on the stack/.test(l)), 'the reflexive ability stacked');
  console.log("PASS 294a: Grist's −2 — the human sacrifices the Llanowar Elves, and the reflexive ability destroys the AI's Hill Giant.");

  // 294b — Eden, Seat of the Sanctum: the human pays {5} and taps it; two
  // cards are milled, the human sacrifices Eden in the gate's question, and
  // aims the reflexive return at the Hill Giant card in their graveyard.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Eden, Seat of the Sanctum'], graveyard: ['Hill Giant'], mana: { C: 5 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  s = await t.raw();
  const edenId = idOf(s, 'playerBattlefield', 'Eden, Seat of the Sanctum');
  await t.act(`activate(${JSON.stringify('Eden, Seat of the Sanctum')})`);
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return true;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/Mill two/i.test(b.textContent));if(!b)return false;b.click();return true;`, 8000, 'the mill ability');
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='sacrificeGate'`, 'the sacrifice question');
  s = await t.raw();
  assert.equal(s.playerLibrary.length, 6, 'two cards milled first');
  await shot('294-eden-sacrifice');
  await t.cdp.evaluate(`document.getElementById(${JSON.stringify(`cost-pick-${edenId}`)}).click();`);
  await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;`, 5000, 'Confirm');
  await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
  await t.aimAt('Hill Giant', 'player');
  await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Hill Giant')`, 'the reflexive return');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Eden, Seat of the Sanctum'), 'Eden sacrificed');
  assert.ok(!s.playerHand.some(c => c.name === 'Eden, Seat of the Sanctum'), 'another card, not Eden');
  console.log("PASS 294b: Eden — two cards milled, the human sacrifices Eden, and the reflexive ability returns the Hill Giant card to hand.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
