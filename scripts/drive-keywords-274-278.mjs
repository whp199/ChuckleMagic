// The top-3,000 dead rows through the table (EDHREC clusters 274–278).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster274';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-274-278', fixtures: ['edhrec-spent-mana-274'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const button = async re => t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  const option = async re => { await button(re); await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()));`, 5000, 'Resolve'); await button('/^Resolve [(]1/'); };

  // 274a — Pyromancer's Goggles taps for the Lightning Bolt; the Bolt is
  // copied and the human aims the copy at the Llanowar Elves.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: ["Pyromancer's Goggles"], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant', 'Llanowar Elves'] } });
  await t.act("cast('Lightning Bolt')");
  await t.progress(`p?.kind==='zoneTarget'||p?.kind==='targeting'||!!window.__chuckleFlags?.targeting||!!document.getElementById('btn-mana-pay')`, 'the Bolt target');
  if ((await t.prompt())?.kind === 'zoneTarget') await t.act("zoneTarget('Hill Giant')"); else await t.act("target('Hill Giant','ai')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='stackCopyChoice'`, 'the copy target');
  await shot('274-goggles');
  await option('/Llanowar Elves/');
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.aiBattlefield.some(c=>c.name==='Hill Giant'||c.name==='Llanowar Elves')`, 'both Bolts resolve');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.find(c => c.name === "Pyromancer's Goggles")?.tapped, 'the Goggles paid');
  console.log("PASS 274a: Pyromancer's Goggles pays for Lightning Bolt; the copy kills the Llanowar Elves.");

  // 274b — Cavern of Souls named Elf: the Elvish Visionary it pays for can't
  // be countered.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Elvish Visionary'], battlefield: [{ name: 'Cavern of Souls', chosenType: 'Elf' }, 'Forest'], library: Array(8).fill('Island') }, { phase: 'main1' });
  await t.act("cast('Elvish Visionary')");
  await t.cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Elvish Visionary');`, 10000, 'the Visionary on the stack');
  s = await t.raw();
  assert.equal(s.stack.find(i => i.card.name === 'Elvish Visionary').cantBeCountered, true, "Cavern's mana: can't be countered");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Elvish Visionary')`, 'the Visionary resolves');
  console.log("PASS 274b: Cavern of Souls named Elf — the Elvish Visionary it pays for can't be countered.");

  // 274c — Path of Ancestry under an Elf commander: its mana casts Elvish
  // Visionary, and the human scries 1.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Elvish Visionary'], battlefield: ['Path of Ancestry', 'Forest'], commander: 'Llanowar Elves', library: Array(8).fill('Island') }, { phase: 'main1' });
  await t.act("cast('Elvish Visionary')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='lookOrder'`, 'the Path scry');
  await shot('274-path');
  await t.cdp.until("const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;", 5000, 'the scry confirm');
  await t.cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.playerBattlefield.some(c=>c.name==='Elvish Visionary')`, 'the Visionary resolves');
  s = await t.raw(); t.noFallback(s);
  console.log("PASS 274c: Path of Ancestry under an Elf commander — its mana casts Elvish Visionary, and the human scries 1.");
} finally { await t.close(); }
