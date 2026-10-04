// The top-5,000 dead rows through the table (EDHREC clusters 324–328).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster324';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-324-328', fixtures: ['edhrec-combat-324'] });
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
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
