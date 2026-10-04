// The top-5,000 dead rows through the table (EDHREC clusters 324–328).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster324';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-324-328', fixtures: ['edhrec-combat-324', 'edhrec-sagas-325'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
// Combat needs the steps walked: pass with a stack, step without one, stop on `condition`.
const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 324a — Xyris, the Writhing Storm: the human's Xyris connects with the AI
  // for 3; the human and the AI each draw three cards.
  await t.load({ hand: [], battlefield: ['Xyris, the Writhing Storm'], library: Array(8).fill('Plains') }, { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const aiHand = s.aiHand.length;
  await t.act("attack('Xyris, the Writhing Storm','ai')");
  await t.act('holdAi(false)');
  await walk(`s.playerHand.length===3&&!s.stack.length`, 'the draws');
  await t.act('holdAi(true)');
  s = await t.raw(); t.noFallback(s);
  await shot('324-xyris');
  assert.equal(s.aiHand.length, aiHand + 3, 'the AI draws three');
  console.log('PASS 324a: Xyris, the Writhing Storm — the human connects for 3, and the human and the AI each draw three cards.');

  // 324b — Ikra Shidiqi: the human's Hill Giant connects, and the human gains
  // 3 life, its toughness.
  await t.load({ hand: [], battlefield: ['Ikra Shidiqi, the Usurper', 'Hill Giant'], library: Array(8).fill('Plains') }, { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const life = s.playerLife, aiLife = s.aiLife;
  await t.act("attack('Hill Giant','ai')");
  await t.act('holdAi(false)');
  await walk(`s.aiLife===${aiLife - 3}&&s.playerLife===${life + 3}&&!s.stack.length`, 'the lifegain');
  await t.act('holdAi(true)');
  s = await t.raw(); t.noFallback(s);
  console.log("PASS 324b: Ikra Shidiqi, the Usurper — the human's Hill Giant connects for 3, and the human gains 3 life.");

  // 325a — One Ring to Rule Them All's third chapter: at the human's main
  // phase the lore counter lands, and the AI loses 2 for the two creature
  // cards in its graveyard; AI2 has none and loses nothing.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'One Ring to Rule Them All', counters: { lore: 2 } }], library: Array(8).fill('Plains') },
    { phase: 'draw', ai: { ...t.base.ai, graveyard: ['Grizzly Bears', 'Hill Giant'] }, ai2: { ...t.base.ai2, graveyard: ['Lightning Bolt'] } });
  s = await t.raw();
  const ringLives = [s.aiLife, s.ai2Life];
  await walk(`s.currentPhase==='main1'&&!s.stack.length&&s.aiLife===${ringLives[0] - 2}`, 'the third chapter');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.ai2Life, ringLives[1], 'AI2 has no creature cards in its graveyard');
  await shot('325-one-ring');
  console.log("PASS 325a: One Ring to Rule Them All — the third chapter drains the AI for the two creature cards in its graveyard.");

  // 325b — Summon: Leviathan's first chapter: every creature but the sea
  // creatures returns to its owner's hand — the AI's Hill Giant goes, the
  // human's Octoprophet stays.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Summon: Leviathan', counters: { lore: 0 } }, 'Octoprophet'], library: Array(8).fill('Plains') },
    { phase: 'draw', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await walk(`s.currentPhase==='main1'&&!s.stack.length&&!s.aiBattlefield.some(c=>c.name==='Hill Giant')`, 'the first chapter');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.some(c => c.name === 'Octoprophet'), 'the Octopus stays');
  assert.ok(s.aiHand.some(c => c.name === 'Hill Giant'), "the Giant is in the AI's hand");
  console.log("PASS 325b: Summon: Leviathan — the first chapter returns the AI's Hill Giant and spares the human's Octoprophet.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
