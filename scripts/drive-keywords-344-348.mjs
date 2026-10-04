// The top-5,000 dead rows through the table (EDHREC clusters 344–348).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster344';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-344-348', fixtures: ['edhrec-manlands-344'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const pickAbility = async (name, pattern, label) => {
  await t.cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return !!window.__chuckle.state.stack.length||p?.kind==='zoneTarget'||p?.kind==='resolutionChoice';const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>${pattern}.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, label);
};
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 344a — Raging Ravine: the human animates it at the beginning of combat
  // and attacks with it; it gets a +1/+1 counter.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Raging Ravine', 'Mountain', 'Forest', 'Mountain', 'Forest'], library: Array(8).fill('Plains') },
    { phase: 'beginCombat', ai: { ...t.base.ai, battlefield: [] } });
  await pickAbility('Raging Ravine', '/becomes a 3\\/3/i', 'the animation');
  await t.progress(`!s.stack.length&&!p&&/Creature/.test(s.playerBattlefield.find(c=>c.name==='Raging Ravine')?.typeLine||'')`, 'the animation');
  await t.cdp.evaluate("window.__chuckle.do.nextStep();");
  await t.progress(`s.currentPhase==='declareAttackers'`, 'declare attackers');
  await t.act("attack('Raging Ravine','ai')");
  await t.progress(`(s.playerBattlefield.find(c=>c.name==='Raging Ravine')?.counters?.['+1/+1']||0)===1`, 'the counter');
  await shot('344-ravine');
  s = await t.raw(); t.noFallback(s);
  console.log('PASS 344a: Raging Ravine — the human animates it and attacks; it gets a +1/+1 counter.');

  // 344b — Allosaurus Shepherd: the human's Llanowar Elves become a 5/5
  // Dinosaur until end of turn.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Allosaurus Shepherd', 'Llanowar Elves'], mana: { G: 2, C: 4 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await pickAbility('Allosaurus Shepherd', '/base power and toughness 5\\/5/i', 'the Elves');
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Llanowar Elves')?.tempCharacteristics||[]).some(e=>e.power===5)`, 'the 5/5');
  s = await t.raw(); t.noFallback(s);
  assert.ok((s.playerBattlefield.find(c => c.name === 'Llanowar Elves').tempCharacteristics || []).some(e => (e.addCreatureSubtypes || []).includes('Dinosaur')), 'a Dinosaur');
  await shot('344-allosaurus');
  console.log('PASS 344b: Allosaurus Shepherd — the human\'s Llanowar Elves become a 5/5 Dinosaur until end of turn.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
