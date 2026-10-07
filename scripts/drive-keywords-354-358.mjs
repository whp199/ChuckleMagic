// The top-5,000 dead rows through the table (EDHREC clusters 354–358).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster354';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-354-358', fixtures: ['edhrec-equipment-354', 'edhrec-activations-355', 'edhrec-lords-356', 'edhrec-grants-357', 'edhrec-conditions-358'] });
const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 354a — Wizard's Staff: the human's equipped Grizzly Bears has prowess,
  // and the Staff doubles it — their Sol Ring gives the Bears +2/+2.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Sol Ring'], battlefield: ['Grizzly Bears', { name: "Wizard's Staff", attachedToName: 'Grizzly Bears' }], mana: { C: 1 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Sol Ring')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Sol Ring')&&Number(s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.tempPower)===2`, 'the prowess');
  s = await t.raw(); t.noFallback(s);
  assert.equal(Number(s.playerBattlefield.find(c => c.name === 'Grizzly Bears').tempToughness), 2, '+2/+2');
  await shot('354-staff');
  console.log("PASS 354a: Wizard's Staff — the human's equipped Grizzly Bears gets +2/+2 from one noncreature spell (prowess, triggered twice).");

  // 354b — Black Mage's Rod and Mjölnir on the human's Hill Giant: their Sol
  // Ring has the Giant deal 1 damage to each opponent, doubled to 2.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Sol Ring'], battlefield: ['Hill Giant', { name: "Black Mage's Rod", attachedToName: 'Hill Giant' }, { name: 'Mjölnir, Hammer of Thor', attachedToName: 'Hill Giant' }],
    mana: { C: 1 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Sol Ring')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Sol Ring')&&s.aiLife===38`, 'the damage');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiLife, s.ai2Life, s.ai3Life], [38, 38, 38], 'each opponent took 2');
  assert.equal(s.playerLife, 40, 'the human took none');
  await shot('354-rod');
  console.log("PASS 354b: Black Mage's Rod and Mjölnir — the human's Hill Giant deals 1 damage to each opponent for their Sol Ring, doubled to 2.");

  // 355a — Harsh Mentor (the AI's): the human activates Mind Stone's draw and
  // takes 2 damage; its mana ability would not have triggered it.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Mind Stone'], mana: { C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Harsh Mentor'] } });
  await t.cdp.evaluate(`window.__chuckle.do.activate('Mind Stone');`);
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return !!window.__chuckle.state.stack.length;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/Draw a card/i.test(b.textContent));if(!b)return false;b.click();return true;`, 8000, 'the draw ability');
  await walk(`!s.stack.length&&s.playerLife===38&&s.playerHand.length===1`, 'the damage');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Mind Stone'), 'Mind Stone was sacrificed');
  await shot('355-mentor');
  console.log("PASS 355a: Harsh Mentor — the human activates Mind Stone's draw ability and takes 2 damage from the AI's Harsh Mentor.");

  // 355b — Gix, Yawgmoth Praetor: the human's Grizzly Bears connects with the
  // AI, and the human pays 1 life to draw a card.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Gix, Yawgmoth Praetor', 'Grizzly Bears'], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("attack('Grizzly Bears','ai')");
  await walk(`p?.kind==='resolutionChoice'&&/Gix/.test(p.sourceCardName||'')`, 'the offer');
  await shot('355-gix');
  await t.cdp.evaluate('window.__chuckle.do.resolutionChoice(0);');
  await walk(`!s.stack.length&&!p&&s.playerHand.length===1`, 'the draw');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerLife, 39, 'paid 1 life');
  assert.equal(s.aiLife, 38, 'the Bears connected');
  console.log('PASS 355b: Gix, Yawgmoth Praetor — the human\'s Grizzly Bears connects, and the human pays 1 life to draw a card.');

  // 356a — Elvish Champion: the human's Llanowar Elves is a 2/2 with
  // forestwalk; the AI controls a Forest and connects for 2.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Elvish Champion', 'Llanowar Elves'], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: ['Forest', 'Grizzly Bears'] } });
  s = await t.raw();
  const elfLife = s.aiLife;
  await t.act("attack('Llanowar Elves','ai')");
  await t.act('holdAi(false)');
  await walk(`s.aiLife===${elfLife - 2}&&!s.stack.length`, 'the Elves');
  await t.act('holdAi(true)');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!(s.aiBattlefield.find(c => c.name === 'Grizzly Bears')?.blocking), 'nothing blocked the forestwalker');
  await shot('356-champion');
  console.log("PASS 356a: Elvish Champion — the human's Llanowar Elves, 2/2 with forestwalk, connects with the AI for 2.");

  // 356b — Silver-Fur Master: the human's Changeling Outcast is every
  // creature type, a Ninja and a Rogue, and connects for 2.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Silver-Fur Master', 'Changeling Outcast'], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const outcastLife = s.aiLife;
  await t.act("attack('Changeling Outcast','ai')");
  await t.act('holdAi(false)');
  await walk(`s.aiLife===${outcastLife - 2}&&!s.stack.length`, 'the Outcast');
  await t.act('holdAi(true)');
  s = await t.raw(); t.noFallback(s);
  console.log("PASS 356b: Silver-Fur Master — the human's Changeling Outcast gets +1/+1 as a Ninja and Rogue and connects for 2.");

  // 357a — Adriana, Captain of the Guard: the human's Grizzly Bears has
  // melee and connects with the AI for 3.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Adriana, Captain of the Guard', 'Grizzly Bears'], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const meleeLife = s.aiLife;
  await t.act("attack('Grizzly Bears','ai')");
  await t.act('holdAi(false)');
  await walk(`s.aiLife===${meleeLife - 3}&&!s.stack.length`, 'the melee hit');
  await t.act('holdAi(true)');
  s = await t.raw(); t.noFallback(s);
  await shot('357-adriana');
  console.log("PASS 357a: Adriana, Captain of the Guard — the human's Grizzly Bears has melee and connects with the AI for 3.");

  // 357b — Spider-Punk: the human casts Giant Spider, which has riot from
  // Spider-Punk; they take the +1/+1 counter.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Giant Spider'], battlefield: ['Spider-Punk'], mana: { G: 1, C: 3 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Giant Spider')");
  await t.progress(`s.pendingAsEntersChoice?.kind==='riot'`, 'the riot choice');
  await shot('357-spider-punk');
  await t.cdp.evaluate(`const b=[...document.querySelectorAll('button[aria-pressed]')].find(b=>b.textContent.includes('Add 1 +1/+1 counter'));if(!b)throw Error('Missing riot choice');b.click();`);
  await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>/^Resolve/.test(b.textContent)&&!b.disabled);`, 10000, 'the riot answer');
  await t.cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>/^Resolve/.test(b.textContent)).click();`);
  await t.progress(`!s.pendingAsEntersChoice&&!s.stack.length&&s.playerBattlefield.some(c=>c.name==='Giant Spider')`, 'the Spider');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Giant Spider').counters['+1/+1'], 1, 'a +1/+1 counter');
  console.log("PASS 357b: Spider-Punk — the human's Giant Spider enters with riot and takes a +1/+1 counter.");

  // 358a — Elenda, Saint of Dusk: at 41 life the human's Elenda is a 5/5 with
  // menace and lifelink; it connects with the AI for 5.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Elenda, Saint of Dusk'], life: 41, library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const elendaLife = s.aiLife;
  await t.act("attack('Elenda, Saint of Dusk','ai')");
  await t.act('holdAi(false)');
  await walk(`s.aiLife===${elendaLife - 5}&&!s.stack.length`, 'the 5/5');
  await t.act('holdAi(true)');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerLife, 46, 'lifelink');
  await shot('358-elenda');
  console.log("PASS 358a: Elenda, Saint of Dusk — above its starting life, the human's Elenda is a 5/5 and connects with the AI for 5, gaining 5.");

  // 358b — Yuna, Hope of Spira: on the human's turn their Courser of Kruphix
  // (an enchantment creature) has lifelink and trample; it connects for 2.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Yuna, Hope of Spira', 'Courser of Kruphix'], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const yunaLife = [s.aiLife, s.playerLife];
  await t.act("attack('Courser of Kruphix','ai')");
  await t.act('holdAi(false)');
  await walk(`s.aiLife===${yunaLife[0] - 2}&&!s.stack.length`, 'the Courser');
  await t.act('holdAi(true)');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerLife, yunaLife[1] + 2, 'lifelink from Yuna');
  console.log("PASS 358b: Yuna, Hope of Spira — on the human's turn their Courser of Kruphix has lifelink and connects with the AI for 2, gaining 2.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
