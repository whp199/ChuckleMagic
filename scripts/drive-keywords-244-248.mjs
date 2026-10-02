// Keyword mechanics through the table (EDHREC clusters 244–248): prototype,
// emerge, prowl, sunburst, and the later clusters' flows.
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster244';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-244-248', fixtures: ['edhrec-prototype-244', 'edhrec-emerge-245', 'edhrec-prowl-246', 'edhrec-sunburst-247'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 244 — Steel Seraph cast from the hand prototyped: the cast dialog offers
  // Prototype {1}{W}{W}; it enters as a white 3/3 flier.
  await t.load({ hand: ['Steel Seraph'], battlefield: ['Plains', 'Plains', 'Wastes'], library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Steel Seraph')");
  await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>b.textContent.trim().startsWith('Prototype'));`, 10000, 'the prototype choice');
  await shot('244-prototype-choice');
  await t.cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith('Prototype')).click();`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Steel Seraph')`, 'the Seraph resolves');
  s = await t.raw(); t.noFallback(s);
  const seraph = s.playerBattlefield.find(c => c.name === 'Steel Seraph');
  assert.ok(seraph.prototyped && String(seraph.power) === '3' && String(seraph.toughness) === '3', 'a 3/3 prototyped Seraph');
  assert.deepEqual(seraph.colors, ['W'], 'white');
  assert.ok(s.playerBattlefield.filter(c => /Plains|Wastes/.test(c.name)).every(c => c.tapped), 'three lands paid {1}{W}{W}');
  console.log('PASS 244: Steel Seraph is cast prototyped from the cast dialog for {1}{W}{W} and enters as a white 3/3.');

  // 245 — Elder Deep-Fiend emerged from the cast dialog over the Hill Giant
  // (mana value 4): {5}{U}{U} less 4 is {1}{U}{U}. Its cast trigger taps the
  // AI's Serra Angel.
  await t.load({ hand: ['Elder Deep-Fiend'], battlefield: ['Hill Giant', 'Island', 'Island', 'Wastes'], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Serra Angel'] } });
  await t.act("cast('Elder Deep-Fiend')");
  await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>b.textContent.trim().startsWith('Emerge'));`, 10000, 'the emerge choice');
  await shot('245-emerge-choice');
  await t.cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith('Emerge')).click();`);
  await t.progress(`p?.kind==='castCost'&&p.mode==='sacrifice'`, 'the emerge sacrifice');
  s = await t.raw();
  await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(s.playerBattlefield.find(c => c.name === 'Hill Giant').instanceId)}).click();`);
  await t.cdp.evaluate(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled)b.click();`);
  await t.progress(`p?.kind==='zoneTarget'`, 'the cast trigger target');
  await t.act(`zoneTarget('Serra Angel','ai')`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Elder Deep-Fiend')`, 'the Fiend resolves');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Hill Giant'), 'the Hill Giant was sacrificed');
  assert.ok(s.playerBattlefield.filter(c => /Island|Wastes/.test(c.name)).every(c => c.tapped), 'three lands paid {1}{U}{U}');
  assert.ok(s.aiBattlefield.find(c => c.name === 'Serra Angel')?.tapped, 'the cast trigger tapped the Angel');
  await shot('245-emerge');
  console.log("PASS 245: Elder Deep-Fiend emerges from the cast dialog over the Hill Giant for {1}{U}{U}, and its cast trigger taps the AI's Serra Angel.");

  // 246 — Latchkey Faerie prowled in the second main phase, after the Faerie
  // Miscreant (a Rogue) hit AI2: the cast dialog offers Prowl {2}{U}; the
  // Faerie enters and draws a card.
  await t.load({ hand: ['Latchkey Faerie'], battlefield: [{ name: 'Faerie Miscreant', combatDamageToPlayers: [{ defender: 'ai2', amount: 1 }] }, 'Island', 'Island', 'Wastes'],
    library: Array(8).fill('Plains') }, { phase: 'main2' });
  await t.act("cast('Latchkey Faerie')");
  await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>b.textContent.trim().startsWith('Prowl'));`, 10000, 'the prowl choice');
  await shot('246-prowl-choice');
  await t.cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith('Prowl')).click();`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Latchkey Faerie')`, 'the Faerie resolves');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.find(c => c.name === 'Latchkey Faerie')?.prowled, 'cast by prowl');
  assert.ok(s.playerBattlefield.filter(c => /Island|Wastes/.test(c.name)).every(c => c.tapped), 'three lands paid {2}{U}');
  assert.equal(s.playerHand.length, 1, 'its entry drew a card');
  console.log('PASS 246: Latchkey Faerie is cast by prowl for {2}{U} after a Rogue dealt combat damage, and draws a card as it enters.');

  // 247 — Etched Oracle paid with a Forest, an Island, a Mountain and a
  // Plains: four colors of mana, four +1/+1 counters as it enters.
  await t.load({ hand: ['Etched Oracle'], battlefield: ['Forest', 'Island', 'Mountain', 'Plains'], library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Etched Oracle')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Etched Oracle')`, 'the Oracle resolves');
  s = await t.raw(); t.noFallback(s);
  const oracle = s.playerBattlefield.find(c => c.name === 'Etched Oracle');
  assert.equal(oracle.counters?.['+1/+1'], 4, 'four colors, four counters');
  assert.ok(s.playerBattlefield.filter(c => /Forest|Island|Mountain|Plains/.test(c.name)).every(c => c.tapped), 'all four lands paid');
  await shot('247-sunburst');
  console.log('PASS 247: Etched Oracle cast with four colors of mana enters with four +1/+1 counters.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
