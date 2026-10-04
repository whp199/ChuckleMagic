// The top-5,000 dead rows through the table (EDHREC clusters 339–343).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster339';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-339-343', fixtures: ['edhrec-gates-339'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const button = async re => t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
const resolveGate = async () => {
  await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()))||!document.querySelector('[role="dialog"]')||window.__chuckle.do.prompt()?.kind==='resolutionChoice';`, 5000, 'pay chosen');
  await t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>/^Resolve [(]1/.test(b.textContent.trim()));if(b)b.click();`);
};
const pickAbility = async (name, pattern, label) => {
  await t.cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return !!window.__chuckle.state.stack.length||p?.kind==='zoneTarget'||p?.kind==='resolutionChoice';const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>${pattern}.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, label);
};
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 339a — Formidable Speaker: the human discards their Lightning Bolt as it
  // enters, then finds Hill Giant in their library.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Formidable Speaker', 'Lightning Bolt'], battlefield: [], mana: { G: 1, C: 2 },
    library: ['Plains', 'Plains', 'Hill Giant', 'Plains', 'Grizzly Bears', 'Plains', 'Plains', 'Plains'] }, { phase: 'main1' });
  await t.act("cast('Formidable Speaker')");
  await t.progress(`p?.kind==='payGate'||!!document.querySelector('[role="dialog"]')`, 'the discard');
  await shot('339-speaker-gate');
  await button('/^Discard 1 card/');
  await resolveGate();
  await t.progress(`p?.kind==='resolutionChoice'&&/Formidable Speaker/.test(p.sourceCardName||'')`, 'the search');
  const offered = await t.cdp.evaluate(`return window.__chuckle.state.pendingResolutionChoice.cards.map(c=>c.name).sort();`);
  assert.deepEqual(offered, ['Grizzly Bears', 'Hill Giant'], 'only creature cards are offered');
  await shot('339-speaker-search');
  await t.cdp.evaluate(`const p=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([p.cards.find(c=>c.name==='Hill Giant').instanceId]);`);
  await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Hill Giant')`, 'the find');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Lightning Bolt'), 'the Bolt was discarded');
  assert.equal(s.playerLibrary.length, 7, 'one card found');
  console.log('PASS 339a: Formidable Speaker — the human discards their Lightning Bolt as it enters and finds Hill Giant.');

  // 339b — Vraska, Golgari Queen's +2: the human sacrifices their Mind Stone,
  // gains 1 life and draws a card.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Vraska, Golgari Queen', counters: { loyalty: 4 } }, 'Mind Stone', 'Grizzly Bears'], library: Array(8).fill('Plains') }, { phase: 'main1' });
  s = await t.raw();
  const life = s.playerLife;
  await pickAbility('Vraska, Golgari Queen', '/sacrifice another permanent/i', 'the +2');
  await t.progress(`p?.kind==='resolutionChoice'&&/Vraska/.test(p.sourceCardName||'')`, 'the sacrifice');
  const choices = await t.cdp.evaluate(`return window.__chuckle.state.pendingResolutionChoice.cards.map(c=>c.name).sort();`);
  assert.deepEqual(choices, ['Grizzly Bears', 'Mind Stone'], 'every other permanent is offered');
  await shot('339-vraska');
  await t.cdp.evaluate(`const p=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([p.cards.find(c=>c.name==='Mind Stone').instanceId]);`);
  await t.progress(`!s.stack.length&&!p&&!s.playerBattlefield.some(c=>c.name==='Mind Stone')`, 'the sacrifice and the draw');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerLife, life + 1, '1 life gained');
  assert.equal(s.playerHand.length, 1, 'a card drawn');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Vraska, Golgari Queen').counters.loyalty, 6, 'loyalty 6');
  console.log("PASS 339b: Vraska, Golgari Queen — the human's +2 sacrifices their Mind Stone for 1 life and a card.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
