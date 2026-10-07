// The top-5,000 dead rows through the table (EDHREC clusters 364–368).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster364';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-364-368', fixtures: ['edhrec-damage-364', 'edhrec-backgrounds-365', 'edhrec-attacks-366', 'edhrec-deaths-367', 'edhrec-auras-368'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 364a — Fiendish Duo: the human's Lightning Bolt at the AI deals 6.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: ['Fiendish Duo'], mana: { R: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const duoLife = s.aiLife;
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('AI', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiLife===${duoLife - 6}`, 'the doubled Bolt');
  s = await t.raw(); t.noFallback(s);
  await shot('364-duo');
  console.log("PASS 364a: Fiendish Duo — the human's Lightning Bolt deals the AI 6, double.");

  // 364b — Pariah: the AI's Pariah on its Grizzly Bears takes the human's
  // Lightning Bolt at the AI; the Bears die and the AI's life is unchanged.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: [], mana: { R: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears', { name: 'Pariah', attachedToName: 'Grizzly Bears' }] } });
  s = await t.raw();
  const pariahLife = s.aiLife;
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('AI', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Grizzly Bears')`, 'the Bears');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiLife, pariahLife, "the AI's life is unchanged");
  await shot('364-pariah');
  console.log("PASS 364b: Pariah — the human's Lightning Bolt at the AI is dealt to the AI's enchanted Grizzly Bears instead.");

  // 365a — Guild Artisan: the human's commander Hill Giant attacks the AI,
  // which no opponent has more life than, and the human gets two Treasures.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Guild Artisan', { name: 'Hill Giant', isCommander: true }], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("attack('Hill Giant','ai')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>/Treasure/.test(c.name)).length===2`, 'the Treasures');
  s = await t.raw(); t.noFallback(s);
  await shot('365-artisan');
  console.log("PASS 365a: Guild Artisan — the human's commander Hill Giant attacks the AI and the human creates two Treasures.");

  // 365b — Folk Hero: the human's commander is Llanowar Elves; casting
  // Elvish Mystic, an Elf, draws them a card.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Elvish Mystic'], battlefield: ['Folk Hero', { name: 'Llanowar Elves', isCommander: true }], mana: { G: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const heroHand = s.playerHand.length;
  await t.act("cast('Elvish Mystic')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Elvish Mystic')`, 'the Mystic');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerHand.length, heroHand, 'the Mystic left the hand and a card was drawn');
  assert.ok(s.playerHand.some(c => c.name === 'Plains'), 'the drawn Plains');
  await shot('365-folk-hero');
  console.log("PASS 365b: Folk Hero — the human casts Elvish Mystic, sharing Elf with their commander Llanowar Elves, and draws a card.");

  // 366a — Big Mother Mouser: the human attacks with it carrying two +1/+1
  // counters, and it has four.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Big Mother Mouser', counters: { '+1/+1': 2 } }], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("attack('Big Mother Mouser','ai')");
  await t.progress(`!s.stack.length&&!p&&Number(s.playerBattlefield.find(c=>c.name==='Big Mother Mouser')?.counters?.['+1/+1']||0)===4`, 'the doubled counters');
  s = await t.raw(); t.noFallback(s);
  await shot('366-mouser');
  console.log("PASS 366a: Big Mother Mouser — the human's attacker doubles its two +1/+1 counters to four.");

  // 366b — Terisian Mindbreaker: the human attacks the AI, whose library of
  // nine cards loses five, half rounded up.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Terisian Mindbreaker'], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [], library: Array(9).fill('Island'), graveyard: [] } });
  await t.act("attack('Terisian Mindbreaker','ai')");
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.length===5`, 'the milled cards');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiLibrary.length, 4, 'four cards left');
  await shot('366-mindbreaker');
  console.log("PASS 366b: Terisian Mindbreaker — the human's attack mills the AI five of its nine cards, half rounded up.");

  // 367a — Vincent Valentine: the human's Lightning Bolt kills the AI's Hill
  // Giant, and Vincent gets three +1/+1 counters.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: ['Vincent Valentine'], mana: { R: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('Hill Giant', 'ai');
  await t.progress(`!s.stack.length&&!p&&Number(s.playerBattlefield.find(c=>/^Vincent Valentine/.test(c.name))?.counters?.['+1/+1']||0)===3`, 'the counters');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.aiGraveyard.some(c => c.name === 'Hill Giant'), 'the Giant died');
  await shot('367-vincent');
  console.log("PASS 367a: Vincent Valentine — the human's Lightning Bolt kills the AI's Hill Giant and Vincent gets three +1/+1 counters.");

  // 367b — Baloth Prime: the human sacrifices a Forest to its own ability,
  // gaining 2 life, and it makes a tapped 4/4 Beast and untaps.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Baloth Prime', tapped: true }, 'Forest'], mana: { C: 4 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const balothLife = s.playerLife;
  await t.cdp.evaluate(`window.__chuckle.do.activate('Baloth Prime');`);
  await t.progress(`p?.kind==='abilityCost'||s.playerGraveyard.some(c=>c.name==='Forest')`, 'the land to sacrifice');
  if ((await t.prompt())?.kind === 'abilityCost') await t.act("payCost('Forest')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&/Beast/.test(c.name))&&s.playerLife===${balothLife + 2}`, 'the Beast');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.playerBattlefield.find(c => c.name === 'Baloth Prime').tapped, 'Baloth Prime untapped');
  assert.ok(s.playerBattlefield.find(c => c.isToken && /Beast/.test(c.name)).tapped, 'the Beast is tapped');
  await shot('367-baloth');
  console.log("PASS 367b: Baloth Prime — the human sacrifices a Forest for 2 life, and Baloth makes a tapped 4/4 Beast and untaps.");

  // 368a — Pemmin's Aura: the human gives their enchanted Grizzly Bears flying.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Grizzly Bears', { name: "Pemmin's Aura", attachedToName: 'Grizzly Bears' }], mana: { U: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate(`window.__chuckle.do.activate("Pemmin's Aura");`);
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>/gains flying/i.test(b.textContent));if(!b)throw Error('ability button missing');b.click();return true;}return false;`, 5000, 'the flying ability');
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.tempGrants||[]).includes('flying')`, 'the flying Bears');
  s = await t.raw(); t.noFallback(s);
  await shot('368-pemmin');
  console.log("PASS 368a: Pemmin's Aura — the human gives their enchanted Grizzly Bears flying until end of turn.");

  // 368b — Idolized: the human's enchanted Grizzly Bears attacks alone and
  // gets +3/+3 (Bears, Idolized, Sol Ring).
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Grizzly Bears', { name: 'Idolized', attachedToName: 'Grizzly Bears' }, 'Sol Ring', 'Forest'], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("attack('Grizzly Bears','ai')");
  await t.progress(`!s.stack.length&&!p&&Number(s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.tempPower||0)===3`, 'the pump');
  s = await t.raw(); t.noFallback(s);
  await shot('368-idolized');
  console.log("PASS 368b: Idolized — the human's Grizzly Bears attacks alone and gets +3/+3 for three nonland permanents.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
