// The top-5,000 dead rows through the table (EDHREC clusters 409–418).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster409';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-409-418', fixtures: ['edhrec-batches-409', 'edhrec-life-mana-410'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 409a — Ingenious Artillerist: the human's Sram's Expertise makes three
  // Servos at once, one trigger: 3 damage to each opponent.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Sram's Expertise"], battlefield: ['Ingenious Artillerist'], mana: { W: 4 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Sram's Expertise")`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.isToken&&/Servo/.test(c.name+' '+c.typeLine)).length===3&&s.ai3Life<40`, 'the Servos and the damage');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiLife, s.ai2Life, s.ai3Life, s.playerLife], [37, 37, 37, 40], '3 damage to each opponent');
  await shot('409-ingenious-artillerist');
  console.log("PASS 409a: Ingenious Artillerist — Sram's Expertise makes the human three Servos at once, and each opponent takes 3.");

  // 409b — Dour Port-Mage: the human returns their Grizzly Bears with its
  // own ability, and the creature leaving without dying draws a card.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Dour Port-Mage', 'Grizzly Bears'], mana: { U: 2 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act('activate("Dour Port-Mage")');
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Grizzly Bears')&&s.playerHand.length===2`, 'the Bears returned and a card drawn');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerHand.some(c => c.name === 'Island'), 'the draw');
  await shot('409-dour-port-mage');
  console.log("PASS 409b: Dour Port-Mage — the human returns their Grizzly Bears with its ability and draws a card.");

  // The payment modal's Phyrexian choices (K'rrik's and a Defiler's pips).
  const payWithLife = async (count, label) => {
    await t.cdp.until(`return window.__chuckle.do.prompt()?.kind==='manaPayment';`, 8000, `${label}: the payment chooser`);
    for (let i = 0; i < count; i++) await t.cdp.evaluate(`const el=document.querySelector('[data-phyrexian-choice="${i}"]');if(!el)throw Error('missing Phyrexian choice ${i}');el.value='life';el.dispatchEvent(new Event('change',{bubbles:true}));return true;`);
    await t.cdp.until(`const b=[...document.querySelectorAll('button')].find(b=>/^Pay [0-9]+ life & /.test(b.textContent.trim()));if(!b||b.disabled)return false;b.click();return true;`, 8000, `${label}: pay with life`);
  };

  // 410a — K'rrik, Son of Yawgmoth: the human casts Vampire Nighthawk with
  // one colourless mana, paying 4 life for its {B}{B}.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Vampire Nighthawk'], battlefield: ["K'rrik, Son of Yawgmoth"], mana: { C: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate(`window.__chuckle.do.cast("Vampire Nighthawk");return true;`);
  await payWithLife(2, "K'rrik");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Vampire Nighthawk')`, 'the Nighthawk');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerLife, 36, '4 life for {B}{B}');
  await shot('410-krrik');
  console.log("PASS 410a: K'rrik, Son of Yawgmoth — the human casts Vampire Nighthawk with one colourless mana and 4 life.");

  // 410b — Defiler of Vigor: the human casts Grizzly Bears with one
  // colourless mana and 2 life; the Defiler's cast trigger resolves first,
  // so its counter goes on the Defiler, the Bears still on the stack.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Grizzly Bears'], battlefield: ['Defiler of Vigor'], mana: { C: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate(`window.__chuckle.do.cast("Grizzly Bears");return true;`);
  await payWithLife(1, 'Defiler of Vigor');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')&&s.playerBattlefield.some(c=>c.name==='Defiler of Vigor'&&c.counters?.['+1/+1']>0)`, 'the Bears and the counter');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerLife, 38, '2 life for {G}');
  await shot('410-defiler-of-vigor');
  console.log('PASS 410b: Defiler of Vigor — the human casts Grizzly Bears with one colourless mana and 2 life, and the Defiler gets its counter.');

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
