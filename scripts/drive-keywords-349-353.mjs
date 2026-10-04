// The top-5,000 dead rows through the table (EDHREC clusters 349–353).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster349';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-349-353', fixtures: ['edhrec-digs-349'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 349a — Karumonix, the Rat King: as it enters, the human looks at their
  // top five and takes both Rat Colonies.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Karumonix, the Rat King'], battlefield: [], mana: { B: 2, C: 2 },
    library: ['Rat Colony', 'Hill Giant', 'Rat Colony', 'Island', 'Grizzly Bears', 'Plains', 'Plains', 'Plains'] }, { phase: 'main1' });
  await t.act("cast('Karumonix, the Rat King')");
  await t.progress(`p?.kind==='resolutionChoice'&&/Karumonix/.test(p.sourceCardName||'')`, 'the Rats');
  const rats = await t.cdp.evaluate(`return window.__chuckle.state.pendingResolutionChoice.selectableIds;`);
  assert.equal(rats.length, 2, 'both Rats are offered');
  await shot('349-karumonix');
  await t.cdp.evaluate(`window.__chuckle.do.resolutionChoice(${JSON.stringify(rats)});`);
  await t.progress(`!s.stack.length&&!p&&s.playerHand.filter(c=>c.name==='Rat Colony').length===2`, 'the Rats in hand');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerLibrary.slice(-3).map(c => c.name).sort(), ['Grizzly Bears', 'Hill Giant', 'Island'], 'the rest on the bottom');
  console.log('PASS 349a: Karumonix, the Rat King — the human takes both Rat Colonies from their top five.');

  // 349b — Winota, Joiner of Forces: the human's Llanowar Elves attacks the AI;
  // Elite Vanguard comes off the top tapped, attacking and indestructible.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Winota, Joiner of Forces', 'Llanowar Elves'],
    library: ['Grizzly Bears', 'Elite Vanguard', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains'] },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("attack('Llanowar Elves','ai')");
  await t.progress(`p?.kind==='resolutionChoice'&&/Winota/.test(p.sourceCardName||'')`, 'the Human');
  await t.cdp.evaluate(`const p=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([p.cards.find(c=>c.name==='Elite Vanguard').instanceId]);`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Elite Vanguard')`, 'the Vanguard');
  s = await t.raw(); t.noFallback(s);
  const vanguard = s.playerBattlefield.find(c => c.name === 'Elite Vanguard');
  assert.ok(vanguard.tapped && vanguard.attacking && vanguard.attackingPlayer === 'ai', 'tapped and attacking the AI');
  assert.ok(vanguard.indestructible, 'indestructible this turn');
  await shot('349-winota');
  console.log('PASS 349b: Winota, Joiner of Forces — the human puts Elite Vanguard onto the battlefield attacking the AI, indestructible.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
