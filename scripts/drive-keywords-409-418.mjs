// The top-5,000 dead rows through the table (EDHREC clusters 409–418).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster409';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-409-418', fixtures: ['edhrec-batches-409', 'edhrec-life-mana-410', 'edhrec-graveyard-copies-411', 'edhrec-offers-412', 'edhrec-divided-413', 'edhrec-top-routes-414', 'edhrec-borrowed-415', 'edhrec-exiled-abilities-416', 'edhrec-numbers-417', 'edhrec-land-counts-418'] });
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

  // 411a — Ardyn, the Usurper: at the human's beginning of combat it exiles
  // AI's Serra Angel from AI's graveyard and makes a 5/5 black Demon copy.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Ardyn, the Usurper'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [], graveyard: ['Serra Angel'] } });
  await t.cdp.evaluate('window.__chuckle.do.nextStep();return true;');
  await t.progress(`p?.kind==='zoneTarget'&&/Ardyn/.test(p.card||'')`, "Ardyn's target");
  await t.act('zoneTarget("Serra Angel")');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&c.name==='Serra Angel')`, 'the Demon copy');
  s = await t.raw(); t.noFallback(s);
  { const demon = s.playerBattlefield.find(c => c.isToken && c.name === 'Serra Angel');
    assert.deepEqual([Number(demon.power), Number(demon.toughness)], [5, 5], 'a 5/5');
    assert.ok(/Demon/.test(demon.typeLine) && s.aiExile.some(c => c.name === 'Serra Angel'), 'a Demon; the Angel exiled'); }
  await shot('411-ardyn');
  console.log("PASS 411a: Ardyn, the Usurper — the human's beginning of combat exiles AI's Serra Angel from AI's graveyard and makes a 5/5 black Demon copy.");

  // 411b — Cleaver Skaab: the human sacrifices their Gravecrawler and makes
  // two copies of it.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Cleaver Skaab', 'Gravecrawler'], mana: { C: 3 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityCost'||p?.kind==='castCost')return true;if(!window.__chuckle.state.stack.length)window.__chuckle.do.activate("Cleaver Skaab");return !!window.__chuckle.state.stack.length;`, 8000, "the Skaab's cost");
  if ((await t.prompt())?.kind) await t.act('payCost("Gravecrawler")');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.isToken&&c.name==='Gravecrawler').length===2`, 'two Gravecrawler copies');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Gravecrawler'), 'the original sacrificed');
  await shot('411-cleaver-skaab');
  console.log('PASS 411b: Cleaver Skaab — the human sacrifices their Gravecrawler and makes two copies of it.');

  // 412a — Charismatic Conqueror: AI's Conqueror offers the human's Grizzly
  // Bears, entering untapped; the human declines and AI makes a 1/1 Vampire.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Grizzly Bears'], battlefield: [], mana: { G: 2 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Charismatic Conqueror'], hand: [] } });
  await t.act(`cast("Grizzly Bears")`);
  await t.progress(`(s.pendingResolutionChoice?.who==='player'&&/Charismatic Conqueror/.test(s.pendingResolutionChoice.sourceCardName||''))||(s.priorityPlayer==='player'&&!p&&s.stack.length&&(window.__chuckle.do.pass(),false))`, "the Conqueror's offer");
  s = await t.raw();
  assert.deepEqual(s.pendingResolutionChoice.labels, ['Tap "Grizzly Bears"', 'Decline (they create a 1/1 Vampire token)'], 'the offer');
  await shot('412-charismatic-conqueror');
  await t.act('resolutionChoice(1)');
  await t.progress(`!s.stack.length&&!p&&s.aiBattlefield.some(c=>c.isToken&&/Vampire/.test(c.name))`, 'the Vampire');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Grizzly Bears').tapped, false, 'the Bears stay untapped');
  console.log("PASS 412a: Charismatic Conqueror — the human declines to tap their Grizzly Bears, and AI makes a 1/1 lifelink Vampire.");

  // 412b — Kazuul, Tyrant of the Cliffs: the human attacks AI with Hill
  // Giant, declines to pay {3}, and AI makes a 3/3 Ogre.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Hill Giant', 'Forest', 'Forest', 'Forest'], library: Array(8).fill('Island') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: ['Kazuul, Tyrant of the Cliffs'], hand: [] } });
  await t.act('attack("Hill Giant","ai")');
  await t.cdp.until("return (window.__chuckle.state.pendingTaxRequests||[]).some(r=>r.cardName==='Kazuul, Tyrant of the Cliffs');", 8000, "Kazuul's tax");
  await shot('412-kazuul');
  await t.cdp.until("const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Decline');if(!b)return false;b.click();return true;", 8000, 'decline the tax');
  await t.progress(`!(s.pendingTaxRequests||[]).length&&s.aiBattlefield.some(c=>c.isToken&&/Ogre/.test(c.name))`, 'the Ogre');
  s = await t.raw(); t.noFallback(s);
  { const ogre = s.aiBattlefield.find(c => c.isToken && /Ogre/.test(c.name));
    assert.deepEqual([Number(ogre.power), Number(ogre.toughness)], [3, 3], 'a 3/3'); }
  console.log("PASS 412b: Kazuul, Tyrant of the Cliffs — the human attacks AI with Hill Giant, declines to pay {3}, and AI makes a 3/3 Ogre.");

  // 413a — Forked Bolt: the human aims it at AI's Grizzly Bears and at AI2,
  // and divides its 2 damage 1 and 1 in the division dialog.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Forked Bolt'], battlefield: [], mana: { R: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'], hand: [] } });
  await t.act(`cast("Forked Bolt")`);
  await t.progress(`p?.kind==='zoneTarget'&&/Forked Bolt/.test(p.card||'')`, "Forked Bolt's targets");
  await t.act('zoneTargets("Grizzly Bears","AI2")');
  await t.cdp.until(`return !!document.querySelector('#btn-divide-damage');`, 8000, 'the damage division');
  await t.cdp.evaluate(`const set=(el,v)=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;setter.call(el,String(v));el.dispatchEvent(new Event('input',{bubbles:true}));};[...document.querySelectorAll('[data-divide-target]')].forEach(el=>set(el,1));return true;`);
  await shot('413-forked-bolt');
  await t.cdp.until(`const b=document.querySelector('#btn-divide-damage');if(!b||b.disabled)return false;b.click();return true;`, 8000, 'confirm the division');
  await t.progress(`!s.stack.length&&!p&&s.aiBattlefield.some(c=>c.name==='Grizzly Bears'&&c.damageMarked===1)&&s.ai2Life===39`, 'the damage');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiLife, 40, 'AI untouched');
  console.log('PASS 413a: Forked Bolt — the human divides 2 damage between AI\'s Grizzly Bears and AI2, 1 each.');

  // 413b — Electrolyze: the human aims all 2 damage at AI's Grizzly Bears,
  // one target, and draws a card.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Electrolyze'], battlefield: [], mana: { U: 1, R: 1, C: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'], hand: [] } });
  await t.act(`cast("Electrolyze")`);
  await t.progress(`p?.kind==='zoneTarget'&&/Electrolyze/.test(p.card||'')`, "Electrolyze's targets");
  await t.act('zoneTargets("Grizzly Bears")');
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Grizzly Bears')`, 'the damage and the draw');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerHand.length, 1, 'a card drawn');
  await shot('413-electrolyze');
  console.log("PASS 413b: Electrolyze — the human deals both damage to AI's Grizzly Bears and draws a card.");

  // 414a — Thrasios, Triton Hero: the human scries 1 (keeping the Forest on
  // top), reveals it and puts it onto the battlefield tapped.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Thrasios, Triton Hero'], mana: { C: 4 }, library: Array(8).fill('Forest') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act('activate("Thrasios, Triton Hero")');
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='lookOrder'`, "Thrasios's scry");
  await t.cdp.until("const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;", 5000, 'the scry confirm');
  await t.cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Forest')`, 'the Forest');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Forest').tapped, true, 'tapped');
  await shot('414-thrasios');
  console.log('PASS 414a: Thrasios, Triton Hero — the human scries 1, then reveals a Forest and puts it onto the battlefield tapped.');

  // 414b — Nylea, Keen-Eyed: the human reveals Grizzly Bears and puts it
  // into their hand.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Nylea, Keen-Eyed'], mana: { G: 1, C: 2 }, library: Array(8).fill('Grizzly Bears') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act('activate("Nylea, Keen-Eyed")');
  await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Grizzly Bears')`, 'the Bears');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerLibrary.length, 7, 'one card from the top');
  await shot('414-nylea');
  console.log('PASS 414b: Nylea, Keen-Eyed — the human reveals Grizzly Bears and puts it into their hand.');

  // 415a — Marvin, Murderous Mimic: the human's Marvin taps for their
  // Prodigal Sorcerer's ping and deals 1 damage to AI.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Marvin, Murderous Mimic', 'Prodigal Sorcerer'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act('activate("Marvin, Murderous Mimic")');
  await t.aimAt('AI', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiLife===39`, 'the ping');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerBattlefield.find(c => /Marvin/.test(c.name)).tapped, s.playerBattlefield.find(c => c.name === 'Prodigal Sorcerer').tapped], [true, false], 'Marvin tapped, the Sorcerer untapped');
  await shot('415-marvin');
  console.log("PASS 415a: Marvin, Murderous Mimic — the human's Marvin taps for their Prodigal Sorcerer's ping, 1 damage to AI.");

  // 415b — Necrotic Ooze: with a Royal Assassin in AI's graveyard, the
  // human's Ooze destroys AI's tapped Hill Giant.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Necrotic Ooze'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [{ name: 'Hill Giant', tapped: true }], graveyard: ['Royal Assassin'] } });
  await t.act('activate("Necrotic Ooze")');
  await t.aimAt('Hill Giant', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Hill Giant')`, 'the Giant destroyed');
  s = await t.raw(); t.noFallback(s);
  await shot('415-necrotic-ooze');
  console.log("PASS 415b: Necrotic Ooze — with Royal Assassin in AI's graveyard, the human's Ooze destroys AI's tapped Hill Giant.");

  // The ability picker's button for an ability of `name` whose text matches `re`.
  const pickAbilityOf = async (name, re, label) => t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>${re}.test(b.textContent));if(!b)throw Error('no such ability');b.click();return true;}if(p?.kind==='targeting'||p?.kind==='zoneTarget'||!!window.__chuckleFlags?.targeting)return true;window.__chuckle.do.activate(${JSON.stringify(name)});return false;`, 8000, label);

  // 416a — Agatha's Soul Cauldron: the human exiles AI's Prodigal Sorcerer
  // from AI's graveyard, puts the +1/+1 counter on their Grizzly Bears, and
  // the Bears ping AI with the Sorcerer's ability.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ["Agatha's Soul Cauldron", 'Grizzly Bears'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [], graveyard: ['Prodigal Sorcerer'] } });
  await t.act(`activate("Agatha's Soul Cauldron")`);
  await t.aimAt('Prodigal Sorcerer', 'ai');
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.counters?.['+1/+1']||0)===1`, 'the counter');
  await pickAbilityOf('Grizzly Bears', '/deals 1 damage/', "the Bears' borrowed ping");
  await t.aimAt('AI', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiLife===39`, 'the ping');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.aiExile.some(c => c.name === 'Prodigal Sorcerer'), 'the Sorcerer exiled');
  await shot('416-agathas-soul-cauldron');
  console.log("PASS 416a: Agatha's Soul Cauldron — the human exiles AI's Prodigal Sorcerer, counters their Grizzly Bears, and the Bears ping AI with it.");

  // 416b — Hazel's Brewmaster: attacking, it exiles AI's Prodigal Sorcerer
  // and makes a Food, and the Food pings AI.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ["Hazel's Brewmaster"], library: Array(8).fill('Island') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [], graveyard: ['Prodigal Sorcerer'] } });
  await t.act(`attack("Hazel's Brewmaster","ai")`);
  await t.progress(`p?.kind==='zoneTarget'&&/Hazel/.test(p.card||'')`, "the Brewmaster's target");
  await t.act('zoneTarget("Prodigal Sorcerer")');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&/Food/.test(c.name+' '+c.typeLine))`, 'the Food');
  { const food = (await t.raw()).playerBattlefield.find(c => c.isToken && /Food/.test(`${c.name} ${c.typeLine}`));
    await pickAbilityOf(food.name, '/deals 1 damage/', "the Food's borrowed ping"); }
  await t.aimAt('AI', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiLife===39`, 'the ping');
  s = await t.raw(); t.noFallback(s);
  await shot('416-hazels-brewmaster');
  console.log("PASS 416b: Hazel's Brewmaster — attacking, it exiles AI's Prodigal Sorcerer, and its Food pings AI with the Sorcerer's ability.");

  // A dialog button, by its exact text.
  const clickExact = async (label, what) => t.cdp.until(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b||b.disabled)return false;b.click();return true;`, 8000, what || label);

  // 417a — Talion, the Kindly Lord: the human casts it and chooses 4 as it enters.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Talion, the Kindly Lord'], battlefield: [], mana: { U: 1, B: 1, C: 2 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Talion, the Kindly Lord")`);
  await t.progress(`s.pendingAsEntersChoice?.kind==='number'`, "Talion's number", 20000);
  await shot('417-talion');
  await clickExact('4', 'the number 4');
  await clickExact('Resolve (1 / 1)', 'confirm the number');
  await t.progress(`!s.stack.length&&!p&&!s.pendingAsEntersChoice&&s.playerBattlefield.some(c=>/Talion/.test(c.name)&&c.chosenNumber===4)`, 'Talion with 4');
  s = await t.raw(); t.noFallback(s);
  console.log('PASS 417a: Talion, the Kindly Lord — the human casts it and chooses 4 as it enters.');

  // 417b — Expel the Interlopers: the human chooses 4, and AI's Serra Angel
  // is destroyed while its Hill Giant stays.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Expel the Interlopers'], battlefield: [], mana: { W: 2, C: 3 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Serra Angel', 'Hill Giant'] } });
  await t.act(`cast("Expel the Interlopers")`);
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='chooseNumberWipe'`, 'the number');
  assert.equal((await t.raw()).pendingResolutionChoice.labels[4], '4 (1 creature)', 'each number labelled with what it destroys');
  await shot('417-expel-the-interlopers');
  await t.act('resolutionChoice(4)');
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Serra Angel')`, 'the Angel destroyed');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.aiBattlefield.some(c => c.name === 'Hill Giant'), 'the Hill Giant stays');
  console.log('PASS 417b: Expel the Interlopers — the human chooses 4, and only AI\'s Serra Angel is destroyed.');

  // 418a — Valakut, the Molten Pinnacle: the human plays a sixth Mountain
  // and Valakut deals 3 damage to AI.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Mountain'], battlefield: ['Valakut, the Molten Pinnacle', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act('playLand("Mountain")');
  // "You may have this land deal 3 damage to any target": the human's choice
  // of a target, or no damage.
  await t.progress(`p?.kind==='chooseOne'&&/Valakut/.test(p.source||'')`, "Valakut's choice");
  assert.ok((await t.prompt()).labels.includes('Deal no damage'), 'the damage may be declined');
  await t.cdp.evaluate(`const p=window.__chuckle.do.prompt();const i=p.labels.findIndex(l=>/^Deal 3 to Chandra$/.test(l));if(i<0)throw Error('no AI option');window.__chuckle.do.choose(i);`);
  await t.progress(`!s.stack.length&&!p&&s.aiLife===37`, 'the 3 damage');
  s = await t.raw(); t.noFallback(s);
  await shot('418-valakut');
  console.log('PASS 418a: Valakut, the Molten Pinnacle — the human plays a sixth Mountain, and Valakut deals 3 damage to AI.');

  // 418b — Arid Archway: the human plays it, returns their Ipnu Rivulet (another
  // Desert) and surveils 1.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Arid Archway'], battlefield: ['Ipnu Rivulet', 'Island'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act('playLand("Arid Archway")');
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='returnControlledLand'`, 'the land to return');
  await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice(q.cards.filter(c=>c.name==='Ipnu Rivulet').map(c=>c.instanceId));return true;`);
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='lookOrder'`, 'the surveil');
  await t.cdp.until("const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;", 5000, 'the surveil confirm');
  await t.cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.playerHand.some(c=>c.name==='Ipnu Rivulet')`, 'the Rivulet returned');
  s = await t.raw(); t.noFallback(s);
  await shot('418-arid-archway');
  console.log('PASS 418b: Arid Archway — the human returns their Ipnu Rivulet, another Desert, and surveils 1.');

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
