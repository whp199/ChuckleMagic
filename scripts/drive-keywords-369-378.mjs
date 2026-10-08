// The top-5,000 dead rows through the table (EDHREC clusters 369–378).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster369';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-369-378', fixtures: ['edhrec-counterpayoffs-369', 'edhrec-mill-370', 'edhrec-activations-371', 'edhrec-statics-372', 'edhrec-mana-373', 'edhrec-wipes-374', 'edhrec-entries-375', 'edhrec-draws-376', 'edhrec-phases-377', 'edhrec-actions-378'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
// Combat needs the steps walked: pass with a stack, step without one, stop on `condition`.
const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
// A cards question answered as the player clicks it: each card, then Confirm.
const pickCards = async ids => {
  for (const id of ids) await t.cdp.evaluate(`const b=document.getElementById('cost-pick-'+${JSON.stringify(id)});if(!b)throw Error('no pick for ${id}');b.click();`);
  await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;`, 5000, 'confirmable');
  await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
};
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 369a — Shalai and Hallar: the human's Battlegrowth on their Grizzly
  // Bears puts a +1/+1 counter on it, and Shalai and Hallar deals the AI 1.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Battlegrowth'], battlefield: ['Shalai and Hallar', 'Grizzly Bears'], mana: { G: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const shalaiLife = s.aiLife;
  await t.act("cast('Battlegrowth')");
  await t.aimAt('Grizzly Bears', 'player');
  // The target opponent is the human's answer as the trigger resolves.
  await t.progress(`!!s.pendingPlayerChoice||p?.kind==='playerChoice'`, 'the opponent to damage');
  await t.act("choosePlayer('ai')");
  await t.progress(`!s.stack.length&&!p&&s.aiLife===${shalaiLife - 1}`, 'the damage');
  s = await t.raw(); t.noFallback(s);
  assert.equal(Number(s.playerBattlefield.find(c => c.name === 'Grizzly Bears')?.counters?.['+1/+1'] || 0), 1, "the Bears' counter");
  await shot('369-shalai');
  console.log("PASS 369a: Shalai and Hallar — the human's Battlegrowth puts a +1/+1 counter on their Grizzly Bears and Shalai and Hallar deals the AI 1.");

  // 369b — Rikku: the human's Battlegrowth on their Grizzly Bears makes the
  // Bears unblockable this turn.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Battlegrowth'], battlefield: ['Rikku, Resourceful Guardian', 'Grizzly Bears'], mana: { G: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Battlegrowth')");
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.tempGrants||[]).includes('unblockable')`, 'the unblockable Bears');
  s = await t.raw(); t.noFallback(s);
  await shot('369-rikku');
  console.log("PASS 369b: Rikku — the human's Battlegrowth on their Grizzly Bears makes them unblockable this turn.");

  // 370a — Sidisi: the human attacks with Sidisi, mills Grizzly Bears, Hill
  // Giant and a Forest, and creates one 2/2 Zombie.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Sidisi, Brood Tyrant'], library: ['Grizzly Bears', 'Hill Giant', 'Forest', ...Array(6).fill('Plains')] },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("attack('Sidisi, Brood Tyrant','ai')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.isToken&&/Zombie/.test(c.typeLine||c.name)).length===1`, 'the Zombie');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerGraveyard.map(c => c.name).sort(), ['Forest', 'Grizzly Bears', 'Hill Giant'], 'the milled cards');
  await shot('370-sidisi');
  console.log('PASS 370a: Sidisi — the human attacks, mills two creature cards and a Forest, and creates one 2/2 Zombie.');

  // 370b — Colossal Grave-Reaver: the human attacks, mills Grizzly Bears,
  // Hill Giant and a Forest, and puts the Hill Giant they choose onto the
  // battlefield.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Colossal Grave-Reaver'], library: ['Grizzly Bears', 'Hill Giant', 'Forest', ...Array(6).fill('Plains')] },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("attack('Colossal Grave-Reaver','ai')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='graveyardArrivalPick'`, 'the creature card question');
  s = await t.raw();
  await pickCards([s.pendingResolutionChoice.cards.find(c => c.name === 'Hill Giant').instanceId]);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Hill Giant')`, 'the Hill Giant');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerGraveyard.map(c => c.name).sort(), ['Forest', 'Grizzly Bears'], 'the rest stay milled');
  await shot('370-grave-reaver');
  console.log("PASS 370b: Colossal Grave-Reaver — the human attacks, mills Grizzly Bears, Hill Giant and a Forest, and puts the Hill Giant they pick onto the battlefield.");

  // 371a — Tectonic Edge: the AI controls four lands, so the human's Tectonic
  // Edge destroys the AI's Command Tower.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Tectonic Edge'], mana: { C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Command Tower', 'Island', 'Island', 'Island'] } });
  await t.cdp.evaluate('window.__chuckle.do.activate("Tectonic Edge");');
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>/Destroy target nonbasic land/i.test(b.textContent));if(!b)throw Error('ability button missing');b.click();return false;}return p?.kind==='targeting'||!!window.__chuckleFlags?.targeting||!!window.__chuckle.state.stack.length;`, 8000, 'the destroy ability');
  s = await t.raw();
  if (!s.stack.length) await t.act(`target("Command Tower","ai")`);
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Command Tower')`, 'the destroyed Command Tower');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Tectonic Edge'), 'the sacrificed Tectonic Edge');
  await shot('371-tectonic-edge');
  console.log("PASS 371a: Tectonic Edge — the AI controls four lands, and the human's Tectonic Edge destroys the AI's Command Tower.");

  // 371b — Speaker of the Heavens: the human at 47 life, 7 over the starting
  // 40, makes a 4/4 Angel.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Speaker of the Heavens'], life: 47, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate('window.__chuckle.do.activate("Speaker of the Heavens");');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&/Angel/.test(c.typeLine||c.name))`, 'the Angel');
  s = await t.raw(); t.noFallback(s);
  await shot('371-speaker');
  console.log('PASS 371b: Speaker of the Heavens — the human at 47 life, 7 over the starting 40, creates a 4/4 Angel.');

  // 372a — Svyelun: with two other Merfolk the human's Svyelun is
  // indestructible, and their own Murder at it leaves it on the battlefield.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Murder'], battlefield: ['Svyelun of Sea and Sky', 'Merfolk Looter', 'Changeling Outcast'], mana: { B: 2, C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Murder')");
  await t.aimAt('Svyelun of Sea and Sky', 'player');
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Murder')`, 'the Murder resolved');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.some(c => c.name === 'Svyelun of Sea and Sky'), 'Svyelun survives');
  await shot('372-svyelun');
  console.log("PASS 372a: Svyelun — with two other Merfolk the human's Svyelun is indestructible and survives their own Murder.");

  // 372b — Lyse Hext: the human's two Lightning Bolts at the AI give Lyse
  // Hext double strike (and two prowess counters' worth, 4/4), so its attack
  // deals 8 more: 14 in all.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt', 'Lightning Bolt'], battlefield: ['Lyse Hext'], mana: { R: 2 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const lyseLife = s.aiLife;
  for (const n of [1, 2]) {
    await t.act("cast('Lightning Bolt')");
    await t.aimAt('AI', 'ai');
    await t.progress(`!s.stack.length&&!p&&s.aiLife===${lyseLife - 3 * n}`, `Bolt ${n}`);
  }
  await walk(`s.currentPhase==='declareAttackers'&&s.priorityPlayer==='player'`, 'combat');
  await t.act("attack('Lyse Hext','ai')");
  await walk(`s.aiLife===${lyseLife - 14}&&!s.stack.length`, 'the double strike', 45000);
  s = await t.raw(); t.noFallback(s);
  await shot('372-lyse');
  console.log("PASS 372b: Lyse Hext — after the human's two Lightning Bolts, Lyse Hext attacks with double strike as a 4/4 and the AI loses 14 in all.");

  // 373a — Tyvar Kell: the human's Llanowar Elves pays the {B} for Dark
  // Ritual with the {T}: Add {B} that Tyvar Kell gives Elves.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Dark Ritual'], battlefield: ['Tyvar Kell', 'Llanowar Elves'], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Dark Ritual')");
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Dark Ritual')`, 'the Ritual');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerManaPool.B, 3, 'three black mana from the Ritual');
  assert.ok(s.playerBattlefield.find(c => c.name === 'Llanowar Elves')?.tapped, 'the Elves paid');
  await shot('373-tyvar');
  console.log("PASS 373a: Tyvar Kell — the human's Llanowar Elves taps for {B} to cast Dark Ritual.");

  // 373b — Zhur-Taa Druid: the human taps it for mana and each opponent
  // takes 1 damage.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Zhur-Taa Druid'], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const druidLife = s.aiLife;
  await t.act("tap('Zhur-Taa Druid')");
  await t.progress(`!s.stack.length&&!p&&s.aiLife===${druidLife - 1}`, 'the damage');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.ai2Life, druidLife - 1, 'every opponent');
  await shot('373-zhur-taa');
  console.log("PASS 373b: Zhur-Taa Druid — the human taps it for mana and each opponent takes 1 damage.");

  // 374a — Kaya's Wrath: the human's two creatures and the AI's Hill Giant
  // are destroyed, and the human gains 2 life for their own two.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Kaya's Wrath"], battlefield: ['Grizzly Bears', 'Llanowar Elves'], mana: { W: 2, B: 2 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  s = await t.raw();
  const kayaLife = s.playerLife;
  await t.act(`cast("Kaya's Wrath")`);
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==="Kaya's Wrath")`, 'the Wrath');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerLife, kayaLife + 2, 'two of the human\'s creatures');
  assert.equal(s.aiBattlefield.length, 0, "the AI's Hill Giant too");
  await shot('374-kaya');
  console.log("PASS 374a: Kaya's Wrath — every creature is destroyed and the human gains 2 life for their own two.");

  // 374b — Terminus: the human's Grizzly Bears and the AI's Darksteel Myr
  // go to the bottom of their owners' libraries.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Terminus'], battlefield: ['Grizzly Bears'], mana: { W: 2, C: 4 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Darksteel Myr'] } });
  await t.act("cast('Terminus')");
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Terminus')`, 'Terminus');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerLibrary.at(-1)?.name, 'Grizzly Bears', 'the Bears at the bottom');
  assert.equal(s.aiLibrary.at(-1)?.name, 'Darksteel Myr', 'the indestructible Myr at the bottom');
  await shot('374-terminus');
  console.log("PASS 374b: Terminus — the human's Grizzly Bears and the AI's indestructible Darksteel Myr go to the bottom of their owners' libraries.");

  // 375a — Kor Skyfisher: the human casts it and returns the Sol Ring they
  // pick to their hand.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Kor Skyfisher'], battlefield: ['Sol Ring', 'Forest'], mana: { W: 1, C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Kor Skyfisher')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='returnControlledLand'`, 'the permanent to return');
  s = await t.raw();
  await pickCards([s.pendingResolutionChoice.cards.find(c => c.name === 'Sol Ring').instanceId]);
  await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Sol Ring')`, 'the returned Sol Ring');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.some(c => c.name === 'Kor Skyfisher'), 'the Skyfisher stays');
  await shot('375-skyfisher');
  console.log('PASS 375a: Kor Skyfisher — the human casts it and returns the Sol Ring they pick to their hand.');

  // 375b — Fanatic of Mogis: beside the human's Hill Giant its devotion to
  // red is 2, and each opponent takes 2.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Fanatic of Mogis'], battlefield: ['Hill Giant'], mana: { R: 1, C: 3 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const fanaticLife = s.aiLife;
  await t.act("cast('Fanatic of Mogis')");
  await t.progress(`!s.stack.length&&!p&&s.aiLife===${fanaticLife - 2}`, 'the devotion damage');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.ai3Life, fanaticLife - 2, 'every opponent');
  await shot('375-fanatic');
  console.log("PASS 375b: Fanatic of Mogis — beside the human's Hill Giant, each opponent takes 2 for their devotion to red.");

  // 376a — Visions of Beyond: with twenty cards in the AI's graveyard the
  // human's Visions of Beyond draws three.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Visions of Beyond'], battlefield: [], mana: { U: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [], graveyard: Array(20).fill('Mountain') } });
  await t.act("cast('Visions of Beyond')");
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Visions of Beyond')`, 'the Visions');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerHand.length, 3, 'three cards');
  await shot('376-visions');
  console.log("PASS 376a: Visions of Beyond — with twenty cards in the AI's graveyard the human draws three.");

  // 376b — Soul's Majesty: the human targets their Craw Wurm and draws six.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Soul's Majesty"], battlefield: ['Craw Wurm', 'Grizzly Bears'], mana: { G: 1, C: 4 }, library: Array(10).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Soul's Majesty")`);
  await t.aimAt('Craw Wurm', 'player');
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==="Soul's Majesty")`, 'the Majesty');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerHand.length, 6, "the Wurm's power in cards");
  await shot('376-majesty');
  console.log("PASS 376b: Soul's Majesty — the human targets their Craw Wurm and draws six.");

  // 377a — Odric, Lunarch Marshal: at the beginning of combat the human's
  // Grizzly Bears share Serra Angel's flying and vigilance.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Odric, Lunarch Marshal', 'Serra Angel', 'Grizzly Bears'], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await walk(`(s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.tempGrants||[]).includes('flying')&&!s.stack.length`, 'the shared keywords');
  s = await t.raw(); t.noFallback(s);
  assert.ok((s.playerBattlefield.find(c => c.name === 'Grizzly Bears')?.tempGrants || []).includes('vigilance'), 'vigilance too');
  await shot('377-odric');
  console.log("PASS 377a: Odric, Lunarch Marshal — at the beginning of combat the human's Grizzly Bears share Serra Angel's flying and vigilance.");

  // 377b — Maester Seymour: at the beginning of combat it puts counters equal
  // to its power, 3, on the human's Grizzly Bears.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Maester Seymour', counters: { '+1/+1': 2 } }, 'Grizzly Bears'], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await walk(`window.__chuckle.do.prompt()?.kind==='targeting'||!!window.__chuckleFlags?.targeting||s.stack.length>0`, 'the Seymour trigger');
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`!s.stack.length&&!p&&Number(s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.counters?.['+1/+1']||0)===3`, 'the counters');
  s = await t.raw(); t.noFallback(s);
  await shot('377-seymour');
  console.log("PASS 377b: Maester Seymour — at the beginning of combat it puts three +1/+1 counters, its power, on the human's Grizzly Bears.");

  // 378a — Staff of the Storyteller: the human's Raise the Alarm makes two
  // Soldiers in one batch, and the Staff gets one story counter.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Raise the Alarm'], battlefield: ['Staff of the Storyteller'], mana: { W: 1, C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Raise the Alarm')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.isToken&&/Soldier/.test(c.typeLine||c.name)).length===2`, 'the Soldiers');
  s = await t.raw(); t.noFallback(s);
  assert.equal(Number(s.playerBattlefield.find(c => c.name === 'Staff of the Storyteller')?.counters?.story || 0), 1, 'one story counter');
  await shot('378-staff');
  console.log("PASS 378a: Staff of the Storyteller — the human's Raise the Alarm makes two Soldiers and the Staff gets one story counter.");

  // 378b — Treebeard: the human's Revitalize gains 3 life, and Treebeard
  // puts three +1/+1 counters on itself, the Treefolk they aim at.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Revitalize'], battlefield: ['Treebeard, Gracious Host'], mana: { W: 1, C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Revitalize')");
  await t.progress(`window.__chuckle.do.prompt()?.kind==='targeting'||!!window.__chuckleFlags?.targeting||Number(s.playerBattlefield.find(c=>c.name==='Treebeard, Gracious Host')?.counters?.['+1/+1']||0)===3`, 'the Treebeard target');
  s = await t.raw();
  if (!Number(s.playerBattlefield.find(c => c.name === 'Treebeard, Gracious Host')?.counters?.['+1/+1'] || 0)) await t.aimAt('Treebeard, Gracious Host', 'player');
  await t.progress(`!s.stack.length&&!p&&Number(s.playerBattlefield.find(c=>c.name==='Treebeard, Gracious Host')?.counters?.['+1/+1']||0)===3`, 'the counters');
  s = await t.raw(); t.noFallback(s);
  await shot('378-treebeard');
  console.log("PASS 378b: Treebeard — the human's Revitalize gains 3 life and Treebeard puts three +1/+1 counters on itself.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
