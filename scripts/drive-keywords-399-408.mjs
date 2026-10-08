// The top-5,000 dead rows through the table (EDHREC clusters 399–408).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster399';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-399-408', fixtures: ['edhrec-combat-payoffs-399', 'edhrec-attack-triggers-400'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 399a — Quartzwood Crasher: its 6 trample damage makes a 6/6 Dinosaur Beast.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Quartzwood Crasher', attacking: true, tapped: true }], library: Array(8).fill('Island') },
    { phase: 'declareBlockers', blocksDeclared: true, ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate('window.__chuckle.do.combat();');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&/Dinosaur Beast/.test(c.typeLine||''))`, 'the Dinosaur Beast');
  s = await t.raw(); t.noFallback(s);
  { const beast = s.playerBattlefield.find(c => c.isToken && /Dinosaur Beast/.test(c.typeLine || ''));
    assert.equal(Number(beast.power), 6, 'a 6/6'); }
  await shot('399-quartzwood-crasher');
  console.log("PASS 399a: Quartzwood Crasher — its 6 trample damage makes the human a 6/6 Dinosaur Beast.");

  // 399b — Broodcaller Scourge: its 5 damage lets the human put Hill Giant
  // from their hand onto the battlefield.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Hill Giant'], battlefield: [{ name: 'Broodcaller Scourge', attacking: true, tapped: true }], library: Array(8).fill('Island') },
    { phase: 'declareBlockers', blocksDeclared: true, ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate('window.__chuckle.do.combat();');
  await t.progress(`p&&p.kind==='cardPick'&&/Broodcaller/.test(p.source||'')`, "the Scourge's hand pick");
  await t.act('pickCards("Hill Giant")');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant')`, 'the Giant put');
  s = await t.raw(); t.noFallback(s);
  await shot('399-broodcaller-scourge');
  console.log("PASS 399b: Broodcaller Scourge — its 5 combat damage lets the human put their Hill Giant onto the battlefield.");

  // 400a — Drakuseth, Maw of Flames: the human's attack trigger deals 4
  // damage to the Serra Angel they choose first and 3 to each of AI2 and AI3.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Drakuseth, Maw of Flames'], library: Array(8).fill('Island') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: ['Serra Angel'] } });
  await t.act('attack("Drakuseth, Maw of Flames","ai")');
  await t.progress(`p?.kind==='zoneTarget'&&/Drakuseth/.test(p.card||'')`, "Drakuseth's targets");
  await t.act('zoneTargets("Serra Angel","AI2","AI3")');
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Serra Angel')`, 'the damage');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiLife, s.ai2Life, s.ai3Life], [40, 37, 37], '3 damage to each of AI2 and AI3');
  await shot('400-drakuseth');
  console.log('PASS 400a: Drakuseth, Maw of Flames — 4 damage kills the Serra Angel the human chose first, and AI2 and AI3 take 3 each.');

  // 400b — Kroxa, Titan of Death's Hunger: an engine seat's Kroxa attacks;
  // the human discards an Island and loses 3 life, and AI2 and AI3, with no
  // cards, lose 3 each.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Island', 'Lightning Bolt'], battlefield: [], library: Array(8).fill('Island') },
    { phase: 'declareAttackers', activePlayer: 'ai', priority: 'ai', ai: { ...t.base.ai, battlefield: ["Kroxa, Titan of Death's Hunger"] } });
  await t.cdp.evaluate(`const kroxa=window.__chuckle.state.aiBattlefield.find(c=>/Kroxa/.test(c.name));
    window.__chuckle.do.aiActions('ai',[{type:'DECLARE_ATTACK',cardId:kroxa.instanceId,target:'player'},{type:'PASS_PHASE'}]);return true;`);
  await t.act('holdAi(false)');
  await t.progress(`p?.kind==='discard'`, "Kroxa's discard");
  await t.act('holdAi(true)');
  await t.act('discard("Island")');
  await t.progress(`s.logHistory.some(l=>/PLAYER didn't discard a nonland card — loses 3 life/.test(l))`, "the human's 3 life");
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Island') && s.playerHand.some(c => c.name === 'Lightning Bolt'), 'the Island discarded, the Bolt kept');
  assert.ok(s.playerLife <= 37, 'the human lost 3 life');
  assert.deepEqual([s.ai2Life, s.ai3Life], [37, 37], 'AI2 and AI3 had nothing to discard');
  await shot('400-kroxa');
  console.log("PASS 400b: Kroxa, Titan of Death's Hunger — the human discards an Island to an engine seat's Kroxa and loses 3 life; AI2 and AI3, empty-handed, lose 3 each.");

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
