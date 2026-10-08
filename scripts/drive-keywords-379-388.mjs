// The top-5,000 dead rows through the table (EDHREC clusters 379–388).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster379';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-379-388', fixtures: ['edhrec-grants-379', 'edhrec-prepare-380', 'edhrec-doubles-381', 'edhrec-power-382', 'edhrec-pumps-383', 'edhrec-oneliners-384', 'edhrec-amounts-385', 'edhrec-keyword-actions-386', 'edhrec-named-tokens-387', 'edhrec-attachments-388'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 379a — The Odd Acorn Gang: the human's Ravenous Squirrel uses the tap the
  // Gang grants its Squirrels, and the Gang gets +2/+2 and trample.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['The Odd Acorn Gang', 'Ravenous Squirrel'], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate('window.__chuckle.do.activate("Ravenous Squirrel");');
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>/Target Squirrel gets/i.test(b.textContent));if(!b)throw Error('granted ability button missing');b.click();return false;}return p?.kind==='targeting'||!!window.__chuckleFlags?.targeting||!!window.__chuckle.state.stack.length;`, 8000, 'the granted pump');
  await t.aimAt('The Odd Acorn Gang', 'player');
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='The Odd Acorn Gang')?.tempGrants||[]).includes('trample')`, 'the pumped Gang');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Ravenous Squirrel')?.tapped, true, 'the Squirrel tapped');
  assert.equal(Number(s.playerBattlefield.find(c => c.name === 'The Odd Acorn Gang')?.tempPower || 0), 2, 'the +2/+2');
  await shot('379-odd-acorn-gang');
  console.log("PASS 379a: The Odd Acorn Gang — the human's Ravenous Squirrel taps for the Gang's granted ability and the Gang gets +2/+2 and trample.");

  // 379b — Rain of Filth: the human casts it, then sacrifices their Forest
  // for {B} with the ability their lands gain this turn.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Rain of Filth'], battlefield: ['Forest', 'Island'], mana: { B: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Rain of Filth')");
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Rain of Filth')`, 'Rain of Filth resolved');
  await t.cdp.evaluate('window.__chuckle.do.activate("Forest");');
  await t.progress(`!p&&s.playerGraveyard.some(c=>c.name==='Forest')&&Number(s.playerManaPool?.B||0)===1`, 'the {B} from the Forest');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.some(c => c.name === 'Island'), 'the Island stays');
  await shot('379-rain-of-filth');
  console.log('PASS 379b: Rain of Filth — the human casts it and sacrifices their Forest for {B}.');
  // 380a — Void Extrapolator: the human casts it, it enters prepared, and the
  // copy of Omit Variables they cast from exile mills three and unprepares it.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Void Extrapolator // Omit Variables'], battlefield: [], mana: { B: 3 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Void Extrapolator // Omit Variables')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.find(c=>/^Void Extrapolator/.test(c.name))?.prepared===true&&s.playerExile.some(c=>c.name==='Omit Variables')`, 'the prepared Extrapolator');
  await shot('380-void-prepared');
  await t.act("cast('Omit Variables')");
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.length===3`, 'the mill');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => /^Void Extrapolator/.test(c.name))?.prepared, false, 'unprepared');
  assert.ok(!s.playerExile.some(c => c.name === 'Omit Variables'), 'the copy is gone from exile');
  assert.ok(!s.playerGraveyard.some(c => c.name === 'Omit Variables'), 'the copy ceased to exist');
  await shot('380-void-cast');
  console.log("PASS 380a: Void Extrapolator — it enters prepared, and the human's copy of Omit Variables mills three and unprepares it.");

  // 380b — Emeritus of Woe: it enters prepared, and the human's copy of
  // Demonic Tutor finds the Hill Giant they pick.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Emeritus of Woe // Demonic Tutor'], battlefield: [], mana: { B: 6 }, library: ['Plains', 'Hill Giant', 'Plains', 'Plains', 'Plains', 'Plains'] },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Emeritus of Woe // Demonic Tutor')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.find(c=>/^Emeritus of Woe/.test(c.name))?.prepared===true`, 'the prepared Emeritus');
  await t.act("cast('Demonic Tutor')");
  await t.progress(`p?.kind==='librarySearch'||!!s.isSearchingLibrary`, 'the search');
  await t.cdp.evaluate(`const c=[...document.querySelectorAll('.mtg-card-container')].find(e=>[...e.querySelectorAll('span')].some(n=>n.textContent.trim()==='Hill Giant'));if(!c)throw Error('Hill Giant unavailable');c.click();`);
  await t.cdp.until(`const b=[...document.querySelectorAll('button')].find(b=>/^Confirm Selection/.test(b.textContent.trim()));if(b&&!b.disabled){b.click();return true;}return false;`, 5000, 'the confirm');
  await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Hill Giant')`, 'the find');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => /^Emeritus of Woe/.test(c.name))?.prepared, false, 'unprepared');
  assert.ok(!s.playerGraveyard.some(c => c.name === 'Demonic Tutor'), 'the copy ceased to exist');
  await shot('380-emeritus');
  console.log("PASS 380b: Emeritus of Woe — it enters prepared, and the human's copy of Demonic Tutor finds Hill Giant.");
  // 381a — Vorel of the Hull Clade: the human doubles the two +1/+1 counters
  // and the shield counter on their Grizzly Bears.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Vorel of the Hull Clade', { name: 'Grizzly Bears', counters: { '+1/+1': 2, shield: 1 } }], mana: { G: 1, U: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate('window.__chuckle.do.activate("Vorel of the Hull Clade");');
  await t.cdp.until(`const p=window.__chuckle.do.prompt();return p?.kind==='targeting'||!!window.__chuckleFlags?.targeting||!!window.__chuckle.state.stack.length;`, 8000, 'the Vorel target');
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`!s.stack.length&&!p&&Number(s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.counters?.['+1/+1']||0)===4`, 'the doubled counters');
  s = await t.raw(); t.noFallback(s);
  assert.equal(Number(s.playerBattlefield.find(c => c.name === 'Grizzly Bears')?.counters?.shield || 0), 2, 'the shield counter doubled');
  await shot('381-vorel');
  console.log("PASS 381a: Vorel of the Hull Clade — the human doubles their Grizzly Bears' two +1/+1 counters and its shield counter.");

  // 381b — Surgehacker Mech: with Smuggler's Copter beside it, the human's
  // Mech deals 4 damage, twice their two Vehicles, to the AI's Hill Giant.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Surgehacker Mech'], battlefield: ["Smuggler's Copter"], mana: { R: 1, C: 4 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await t.act("cast('Surgehacker Mech')");
  await t.progress(`window.__chuckle.do.prompt()?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, 'the Mech target');
  await t.aimAt('Hill Giant', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Hill Giant')`, 'the dead Giant');
  s = await t.raw(); t.noFallback(s);
  await shot('381-surgehacker');
  console.log("PASS 381b: Surgehacker Mech — the human's Mech deals 4 damage, twice their two Vehicles, to the AI's Hill Giant.");
  // 382a — Berserk: the human's Hill Giant gets +3/+0, its own power, and
  // trample; the end step's destruction waits on whether it attacked.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Berserk'], battlefield: ['Hill Giant'], mana: { G: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Berserk')");
  await t.aimAt('Hill Giant', 'player');
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Hill Giant')?.tempGrants||[]).includes('trample')`, 'the berserk Giant');
  s = await t.raw(); t.noFallback(s);
  assert.equal(Number(s.playerBattlefield.find(c => c.name === 'Hill Giant')?.tempPower || 0), 3, 'the +3/+0');
  assert.ok((s.delayedDepartures || []).some(r => r.action === 'destroyIfAttacked'), 'the end step waits');
  await shot('382-berserk');
  console.log("PASS 382a: Berserk — the human's Hill Giant gets +3/+0 and trample, and its end-step destruction is scheduled.");

  // 382b — Iron Spider: the human's Iron Spider puts a +1/+1 counter on
  // itself, their Ornithopter and their Smuggler's Copter, not their Sol Ring.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Iron Spider, Stark Upgrade', 'Ornithopter', "Smuggler's Copter", 'Sol Ring'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate('window.__chuckle.do.activate("Iron Spider, Stark Upgrade");');
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>/each artifact creature/i.test(b.textContent));if(!b)throw Error('counter ability button missing');b.click();return false;}return !!window.__chuckle.state.stack.length||Number(window.__chuckle.state.playerBattlefield.find(c=>c.name==='Ornithopter')?.counters?.['+1/+1']||0)>0;`, 8000, 'the Iron Spider counters');
  await t.progress(`!s.stack.length&&!p&&Number(s.playerBattlefield.find(c=>c.name==="Smuggler's Copter")?.counters?.['+1/+1']||0)===1`, 'the counters');
  s = await t.raw(); t.noFallback(s);
  assert.equal(Number(s.playerBattlefield.find(c => c.name === 'Ornithopter')?.counters?.['+1/+1'] || 0), 1, "the Ornithopter's counter");
  assert.equal(Number(s.playerBattlefield.find(c => c.name === 'Sol Ring')?.counters?.['+1/+1'] || 0), 0, 'no counter on Sol Ring');
  await shot('382-iron-spider');
  console.log("PASS 382b: Iron Spider — the human's activation counts their Ornithopter and Smuggler's Copter, not their Sol Ring.");
  // 383a — Bladewing the Risen: the human's {B}{R} pumps every Dragon, the
  // AI's Shivan Dragon too, and not their Hill Giant.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Bladewing the Risen', 'Hill Giant'], mana: { B: 1, R: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Shivan Dragon'] } });
  await t.cdp.evaluate('window.__chuckle.do.activate("Bladewing the Risen");');
  await t.progress(`!s.stack.length&&!p&&Number(s.aiBattlefield.find(c=>c.name==='Shivan Dragon')?.tempPower||0)===1`, 'the pumped Dragons');
  s = await t.raw(); t.noFallback(s);
  assert.equal(Number(s.playerBattlefield.find(c => c.name === 'Bladewing the Risen')?.tempPower || 0), 1, "Bladewing's own +1/+1");
  assert.equal(Number(s.playerBattlefield.find(c => c.name === 'Hill Giant')?.tempPower || 0), 0, 'no pump for the Giant');
  await shot('383-bladewing');
  console.log("PASS 383a: Bladewing the Risen — the human's activation pumps every Dragon, the AI's Shivan Dragon too, and not their Hill Giant.");

  // 383b — Might of the Meek: with Heartfire Hero beside it, the human's
  // Grizzly Bears gets trample and +1/+0, and the Hero gets no counter.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Might of the Meek'], battlefield: ['Grizzly Bears', 'Heartfire Hero'], mana: { R: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Might of the Meek')");
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.tempGrants||[]).includes('trample')`, 'the trample');
  s = await t.raw(); t.noFallback(s);
  assert.equal(Number(s.playerBattlefield.find(c => c.name === 'Grizzly Bears')?.tempPower || 0), 1, 'the Mouse +1/+0');
  assert.equal(Number(s.playerBattlefield.find(c => c.name === 'Heartfire Hero')?.counters?.['+1/+1'] || 0), 0, 'no valiant counter');
  await shot('383-might-of-the-meek');
  console.log("PASS 383b: Might of the Meek — with Heartfire Hero beside them, the human's Grizzly Bears get trample and +1/+0, and the Hero's valiant stays quiet.");
  // 384a — Noxious Ghoul: the human's Ghoul enters and every non-Zombie
  // creature gets -1/-1: the AI's Llanowar Elves die, the human's Walking
  // Corpse stays 2/2.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Noxious Ghoul'], battlefield: ['Walking Corpse'], mana: { B: 2, C: 3 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Llanowar Elves', 'Hill Giant'] } });
  await t.act("cast('Noxious Ghoul')");
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Llanowar Elves')`, 'the swept Elves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(Number(s.aiBattlefield.find(c => c.name === 'Hill Giant')?.tempPower || 0), -1, "the Giant's -1/-1");
  assert.equal(Number(s.playerBattlefield.find(c => c.name === 'Walking Corpse')?.tempPower || 0), 0, 'the Zombie is spared');
  await shot('384-noxious-ghoul');
  console.log("PASS 384a: Noxious Ghoul — the human's Ghoul enters, the AI's Llanowar Elves die and their Hill Giant shrinks, and the Walking Corpse is spared.");

  // 384b — Lembas: the human sacrifices it for 3 life, and it is shuffled
  // into their library rather than staying in the graveyard.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Lembas'], mana: { C: 2 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const lembasLife = s.playerLife;
  await t.cdp.evaluate('window.__chuckle.do.activate("Lembas");');
  await t.progress(`!s.stack.length&&!p&&s.playerLife===${lembasLife + 3}&&s.playerLibrary.some(c=>c.name==='Lembas')`, 'the shuffled Lembas');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.playerGraveyard.some(c => c.name === 'Lembas'), 'not left in the graveyard');
  await shot('384-lembas');
  console.log('PASS 384b: Lembas — the human sacrifices it for 3 life and it is shuffled into their library.');

  // 385a — Goblin War Strike: with three Goblin Guides, the human's spell
  // deals 3 damage to the AI's face, chosen as it is cast.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Goblin War Strike'], battlefield: ['Goblin Guide', 'Goblin Guide', 'Goblin Guide'], mana: { R: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  const strikeLife = s.aiLife;
  await t.act("cast('Goblin War Strike')");
  await t.progress(`p?.kind==='zoneTarget'`, 'the War Strike target');
  await t.act("zoneTarget('AI','ai')");
  await t.progress(`!s.stack.length&&!p&&s.aiLife===${strikeLife - 3}`, 'the War Strike damage');
  s = await t.raw(); t.noFallback(s);
  await shot('385-goblin-war-strike');
  console.log("PASS 385a: Goblin War Strike — the human's three Goblin Guides send 3 damage to the AI's face, chosen as it is cast.");

  // 385b — Kaya, Geist Hunter: the human's −6 exiles both graveyards' five
  // cards and makes five 1/1 flying Spirits — her −2 is not a standing doubler.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Kaya, Geist Hunter', counters: { loyalty: 7 } }], graveyard: ['Island', 'Island'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [], graveyard: ['Island', 'Island', 'Island'] } });
  await t.cdp.evaluate('window.__chuckle.do.activate("Kaya, Geist Hunter");');
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>/Exile all cards from all graveyards/i.test(b.textContent));if(!b)throw Error('the −6 button is missing');b.click();return false;}return !!window.__chuckle.state.stack.length||window.__chuckle.state.playerBattlefield.some(c=>/Spirit/.test(c.typeLine||''));`, 8000, 'the Kaya −6');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.isToken&&/Spirit/.test(c.typeLine||'')).length===5`, 'the five Spirits');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerGraveyard.length + s.aiGraveyard.length, 0, 'both graveyards exiled');
  await shot('385-kaya');
  console.log("PASS 385b: Kaya, Geist Hunter — the human's −6 exiles both graveyards' five cards and makes five Spirits.");

  // 386a — Warden of the Grove: the human's Grizzly Bears enter and endure 2
  // (the Warden's two counters), and the human puts the counters on them.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Grizzly Bears'], battlefield: [{ name: 'Warden of the Grove', counters: { '+1/+1': 2 } }], mana: { G: 1, C: 1 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Grizzly Bears')");
  await t.progress(`p?.kind==='chooseOne'&&/Warden of the Grove/.test(p.source||'')`, 'the endure choice');
  await t.cdp.evaluate(`const p=window.__chuckle.do.prompt();const i=p.labels.findIndex(l=>/counters on it/.test(l));if(i<0)throw Error('no counters option');window.__chuckle.do.choose(i);`);
  await t.progress(`!s.stack.length&&!p&&Number(s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.counters?.['+1/+1']||0)===2`, 'the endured Bears');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.playerBattlefield.some(c => c.isToken), 'no Spirit');
  await shot('386-warden');
  console.log("PASS 386a: Warden of the Grove — the human's Grizzly Bears enter and endure 2, and the human puts both counters on them.");

  // 386b — Maester Seymour: the human's monstrosity counts the three counters
  // among their creatures (two +1/+1 counters and a shield counter).
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Maester Seymour', { name: 'Grizzly Bears', counters: { '+1/+1': 2 } }, { name: 'Hill Giant', counters: { shield: 1 } }], mana: { G: 2, C: 3 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate('window.__chuckle.do.activate("Maester Seymour");');
  await t.progress(`!s.stack.length&&!p&&!!s.playerBattlefield.find(c=>c.name==='Maester Seymour')?.monstrous`, 'the monstrous Seymour');
  s = await t.raw(); t.noFallback(s);
  assert.equal(Number(s.playerBattlefield.find(c => c.name === 'Maester Seymour')?.counters?.['+1/+1'] || 0), 3, 'three counters');
  await shot('386-seymour');
  console.log("PASS 386b: Maester Seymour — the human's monstrosity counts the three counters among their creatures.");

  // 387a — Michelangelo, Weirdness to 11: the human's Michelangelo makes a
  // Mutagen token, and its counter on their Grizzly Bears comes in plus one.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Michelangelo, Weirdness to 11'], battlefield: ['Grizzly Bears'], mana: { G: 1, C: 2 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Michelangelo, Weirdness to 11')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&/Mutagen/.test(c.typeLine||''))`, 'the Mutagen token');
  s = await t.raw();
  const mutagen = s.playerBattlefield.find(c => c.isToken && /Mutagen/.test(c.typeLine || ''));
  await t.cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(mutagen.name)});`);
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`!s.stack.length&&!p&&Number(s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.counters?.['+1/+1']||0)===2`, 'the grown Bears');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.playerBattlefield.some(c => c.isToken && /Mutagen/.test(c.typeLine || '')), 'the Mutagen is sacrificed');
  await shot('387-michelangelo');
  console.log("PASS 387a: Michelangelo, Weirdness to 11 — the human's Mutagen token puts a counter on their Grizzly Bears, and Michelangelo makes it two.");

  // 387b — Transmutation Font: the human taps it and chooses a Food token.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Transmutation Font'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate('window.__chuckle.do.activate("Transmutation Font");');
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>/your choice of a Blood token/i.test(b.textContent));if(!b)throw Error('the choice ability is missing');b.click();return false;}return p?.kind==='chooseOne'||!!window.__chuckle.state.stack.length;`, 8000, 'the token ability');
  await t.progress(`p?.kind==='chooseOne'&&/Transmutation Font/.test(p.source||'')`, 'the token choice');
  await t.cdp.evaluate(`const p=window.__chuckle.do.prompt();const i=p.labels.findIndex(l=>/Food/.test(l));if(i<0)throw Error('no Food option');window.__chuckle.do.choose(i);`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&/Food/.test(c.typeLine||''))`, 'the Food token');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.playerBattlefield.some(c => c.isToken && /Blood|Clue/.test(c.typeLine || '')), 'only the Food');
  await shot('387-transmutation-font');
  console.log('PASS 387b: Transmutation Font — the human taps it and chooses a Food token.');

  // 388a — Mech Hangar: the human's {3}, {T} makes their Smuggler's Copter an
  // artifact creature, with no one crewing it.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Mech Hangar', "Smuggler's Copter"], mana: { C: 3 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate('window.__chuckle.do.activate("Mech Hangar");');
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>/Target Vehicle becomes/i.test(b.textContent));if(!b)throw Error('the Vehicle ability is missing');b.click();return false;}return p?.kind==='targeting'||!!window.__chuckleFlags?.targeting||!!window.__chuckle.state.stack.length;`, 8000, 'the Hangar target');
  await t.aimAt("Smuggler's Copter", 'player');
  await t.progress(`!s.stack.length&&!p&&/Creature/.test(s.playerBattlefield.find(c=>c.name==="Smuggler's Copter")?.typeLine||'')`, 'the animated Copter');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.find(c => c.name === 'Mech Hangar')?.tapped, 'the Hangar tapped');
  await shot('388-mech-hangar');
  console.log("PASS 388a: Mech Hangar — the human's Smuggler's Copter becomes an artifact creature with no one crewing it.");

  // 388b — Shielded by Faith: on the human's Grizzly Bears, it moves onto the
  // Hill Giant they cast, as they choose.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Hill Giant'], battlefield: ['Grizzly Bears', { name: 'Shielded by Faith', attachedToName: 'Grizzly Bears' }], mana: { R: 1, C: 3 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  s = await t.raw();
  assert.equal(s.playerBattlefield.find(c => c.name === 'Shielded by Faith')?.attachedTo, s.playerBattlefield.find(c => c.name === 'Grizzly Bears')?.instanceId, 'on the Bears');
  await t.act("cast('Hill Giant')");
  await t.progress(`p?.kind==='resolutionChoice'&&/Shielded by Faith/.test(p.sourceCardName||'')`, 'the attach offer');
  await t.cdp.evaluate(`const p=window.__chuckle.do.prompt();const i=(p.labels||[]).findIndex(l=>/Attach/.test(l));window.__chuckle.do.resolutionChoice(i<0?0:i);`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.find(c=>c.name==='Shielded by Faith')?.attachedTo===s.playerBattlefield.find(c=>c.name==='Hill Giant')?.instanceId`, 'the moved Aura');
  s = await t.raw(); t.noFallback(s);
  await shot('388-shielded-by-faith');
  console.log("PASS 388b: Shielded by Faith — the human moves it from their Grizzly Bears onto the Hill Giant they cast.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
