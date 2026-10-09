// The top-5,000 dead rows through the table (EDHREC clusters 479–488).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster479';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-479-488', fixtures: ['edhrec-gargos-479', 'edhrec-archfiend-480', 'edhrec-madness-life-481', 'edhrec-amulet-482', 'edhrec-azcanta-483', 'edhrec-party-484', 'edhrec-alandra-485', 'edhrec-blessing-486', 'edhrec-censor-487', 'edhrec-safewright-488'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 479a — Gargos, Vicious Watcher: AI's Lightning Bolt at the human's
  // Grizzly Bears; Gargos fights AI's Hill Giant, which dies.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Gargos, Vicious Watcher', 'Grizzly Bears'], library: Array(8).fill('Plains') },
    { phase: 'main1', activePlayer: 'ai', priority: 'ai', ai: { ...t.base.ai, battlefield: ['Hill Giant', 'Mountain'], hand: ['Lightning Bolt'] } });
  { const st = await t.raw();
    await t.act(`aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(st.aiHand[0].instanceId)},targetCardId:${JSON.stringify(st.playerBattlefield.find(c => c.name === 'Grizzly Bears').instanceId)}}])`); }
  await t.progress(`p?.kind==='zoneTarget'||p?.kind==='targeting'||!!window.__chuckleFlags?.targeting||s.aiGraveyard.some(c=>c.name==='Hill Giant')`, 'the fight target');
  if (!(await t.raw()).aiGraveyard.some(c => c.name === 'Hill Giant')) await t.aimAt('Hill Giant', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Hill Giant')`, 'the fight');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.some(c => c.name === 'Gargos, Vicious Watcher'), 'Gargos survives the fight');
  await shot('479-gargos');
  console.log("PASS 479a: Gargos, Vicious Watcher — AI's Lightning Bolt at the human's Grizzly Bears sends Gargos to fight AI's Hill Giant.");

  // 480a — Shadowgrange Archfiend: the human casts it; AI sacrifices its Hill
  // Giant and AI2 its Craw Wurm, and the human gains 6 life.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Shadowgrange Archfiend'], battlefield: [], mana: { B: 1, C: 6 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] }, ai2: { battlefield: ['Craw Wurm'], library: Array(8).fill('Island') }, ai3: { battlefield: [], library: Array(8).fill('Swamp') } });
  await t.act(`cast("Shadowgrange Archfiend")`);
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Hill Giant')&&s.ai2Graveyard.some(c=>c.name==='Craw Wurm'))return true;const b=[...document.querySelectorAll('button')].find(b=>/^Pay (?:[0-9]+ life )?& Cast$/.test(b.innerText.trim()));if(b&&!b.disabled)b.click();if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'the edict');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerLife, 46, 'the human gains the Craw Wurm\'s 6');
  await shot('480-shadowgrange');
  console.log("PASS 480a: Shadowgrange Archfiend — AI's Hill Giant and AI2's Craw Wurm are sacrificed, and the human gains 6 life.");

  // 481a — madness with life: Faithless Looting discards Shadowgrange
  // Archfiend; the human casts it from the madness window for {2}{B} and 8 life.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Faithless Looting', 'Shadowgrange Archfiend'], battlefield: ['Mountain', 'Swamp', 'Swamp', 'Swamp'], library: ['Plains', 'Plains', ...Array(6).fill('Plains')] },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] }, ai2: { battlefield: [], library: Array(8).fill('Island') }, ai3: { battlefield: [], library: Array(8).fill('Swamp') } });
  await t.act("cast('Faithless Looting')");
  await t.progress('!!s.pendingDiscardRequest', 'the discard choice');
  await t.act("discard('Shadowgrange Archfiend','Plains')");
  await t.progress(`!!s.pendingResolutionCast&&p?.kind==='resolutionCast'`, 'the madness cast window');
  assert.ok((await t.cdp.evaluate('return document.body.innerText;')).includes('Cast Shadowgrange Archfiend for {2}{B} and 8 life'), 'the window names the life');
  await shot('481-madness-life');
  await t.act('chooseModes(0)');
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Shadowgrange Archfiend'))return true;const b=[...document.querySelectorAll('button')].find(b=>/^Pay (?:[0-9]+ life )?& Cast$/.test(b.innerText.trim()));if(b&&!b.disabled)b.click();if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'the Archfiend');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerLife, 32, '8 life paid with the madness cost');
  console.log("PASS 481a: madness with life — Faithless Looting discards Shadowgrange Archfiend, and the human casts it for {2}{B} and 8 life.");

  // 482a — Primal Amulet with three charge counters: the human's Lightning
  // Bolt puts the fourth on it, and they choose to transform it.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: [{ name: 'Primal Amulet // Primal Wellspring', counters: { charge: 3 } }], mana: { R: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Lightning Bolt")`);
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(p?.kind==='mayGate'&&/Primal Amulet/.test(p.source||''))return true;if(p?.kind==='zoneTarget'||p?.kind==='targeting'||window.__chuckleFlags?.targeting){window.__chuckle.do.zoneTarget?.('AI','ai');return false;}if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`, 20000, 'the transform offer');
  await shot('482-primal-amulet');
  await t.cdp.evaluate('window.__chuckle.do.chooseModes(0);');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Primal Wellspring')`, 'the transform');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!(s.playerBattlefield.find(c => c.name === 'Primal Wellspring').counters || {}).charge, 'the counters removed');
  console.log('PASS 482a: Primal Amulet — the fourth charge counter comes with Lightning Bolt, and the human transforms it into Primal Wellspring.');

  // 483a — Search for Azcanta with six cards in the human's graveyard: at
  // their upkeep they surveil Hill Giant into it, and with seven they choose
  // to transform it.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Search for Azcanta // Azcanta, the Sunken Ruin'], graveyard: Array(6).fill('Island'), library: ['Hill Giant', ...Array(7).fill('Plains')] },
    { phase: 'untap', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.evaluate("window.__chuckle.do.nextStep();");
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.pendingResolutionChoice?.resumeKey==='lookOrder')return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`, 20000, 'the surveil');
  await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([q.cards[0].instanceId]);return true;`);
  await t.cdp.until(`const s=window.__chuckle.state,q=s.pendingResolutionChoice;if(q?.resumeKey==='acceptOffer')return true;if(q?.resumeKey==='lookOrder'){window.__chuckle.do.resolutionChoice(q.cards.map(c=>c.instanceId));return false;}return false;`, 20000, 'the transform offer');
  assert.ok((await t.cdp.evaluate('return document.body.innerText;')).includes('Transform into Azcanta, the Sunken Ruin'), 'the offer names the face');
  await shot('483-search-for-azcanta');
  await t.cdp.evaluate('window.__chuckle.do.resolutionChoice(0);');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Azcanta, the Sunken Ruin')`, 'the transform');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerGraveyard.length, s.playerGraveyard.some(c => c.name === 'Hill Giant')], [7, true], 'Hill Giant surveilled into the graveyard');
  console.log('PASS 483a: Search for Azcanta — the human surveils Hill Giant into a graveyard of six, and with seven transforms it into Azcanta, the Sunken Ruin.');

  // 484a — Champions from Beyond: the human attacks AI with eight creatures;
  // Light Party scries 2 and draws, and Full Party gives each +4/+4.
  const PARTY = ['Grizzly Bears', 'Hill Giant', 'Llanowar Elves', 'Craw Wurm', 'Serra Angel', 'Savannah Lions', 'Elvish Mystic', 'Shivan Dragon'];
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Champions from Beyond', ...PARTY], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`attack(${PARTY.map(n => JSON.stringify(n)).join(',')},"ai")`);
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt(),q=s.pendingResolutionChoice;if(q?.resumeKey==='lookOrder'){window.__chuckle.do.resolutionChoice(q.min===0?[]:q.cards.map(c=>c.instanceId));return false;}if(!s.stack.length&&!p&&s.playerHand.length===1)return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`, 30000, 'the party');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(PARTY.map(n => Number(s.playerBattlefield.find(c => c.name === n)?.tempPower) || 0), Array(8).fill(4), 'each attacker gets +4/+4');
  await shot('484-champions-from-beyond');
  console.log('PASS 484a: Champions from Beyond — the human attacks with eight creatures: Light Party scries 2 and draws, and Full Party gives each +4/+4.');

  // 485a — Alandra, Sky Dreamer: the human casts three Divinations; the second
  // card makes a Drake, and the fifth gives Alandra and the Drake +6/+6 for
  // the six cards in hand.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Divination', 'Divination', 'Divination'], battlefield: ['Alandra, Sky Dreamer'], mana: { U: 9 }, library: Array(10).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  for (let i = 0; i < 3; i++) {
    await t.act("cast('Divination')");
    await t.progress(`!s.stack.length&&!p&&s.playerHand.length===${4 + i}`, `Divination ${i + 1}`);
  }
  s = await t.raw(); t.noFallback(s);
  const statOf = n => { const c = s.playerBattlefield.find(x => x.name === n); return [Number(c?.tempPower) || 0, Number(c?.tempToughness) || 0]; };
  assert.deepEqual([statOf('Alandra, Sky Dreamer'), statOf('Drake Token')], [[6, 6], [6, 6]], 'Alandra and the Drake each get +6/+6');
  await shot('485-alandra');
  console.log('PASS 485a: Alandra, Sky Dreamer — three Divinations: the second card makes a Drake, and the fifth gives Alandra and the Drake +6/+6.');

  // 486a — Brave the Elements: AI controls Shivan Dragon; the human chooses
  // red, and only their white Savannah Lions gains protection from it.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Brave the Elements'], battlefield: ['Savannah Lions', 'Grizzly Bears'], mana: { W: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Shivan Dragon'] } });
  await t.act("cast('Brave the Elements')");
  await t.progress(`p?.kind==='chooseOne'&&/Brave the Elements/.test(p.source||'')`, 'the colour');
  await shot('486-brave-the-elements');
  await t.cdp.evaluate(`const p=window.__chuckle.do.prompt();const i=p.labels.findIndex(l=>/^red$/i.test(l));if(i<0)throw Error('no red: '+p.labels.join('|'));window.__chuckle.do.choose(i);`);
  await t.progress(`!s.stack.length&&!p`, 'the protection');
  s = await t.raw(); t.noFallback(s);
  const prot = n => (s.playerBattlefield.find(c => c.name === n)?.tempKeywordGrants || []).map(g => g.keyword).filter(k => k.startsWith('protection:'));
  assert.deepEqual([prot('Savannah Lions'), prot('Grizzly Bears')], [['protection:red'], []], 'only the white creature is protected');
  console.log('PASS 486a: Brave the Elements — the human chooses red, and only their white Savannah Lions gains protection from it.');

  // 487a — Phyrexian Censor on AI's side: the human's Lightning Bolt
  // resolves, a second Bolt is refused, and Phyrexian Rager is cast and enters
  // untapped.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt', 'Lightning Bolt', 'Phyrexian Rager'], battlefield: [], mana: { R: 2, B: 3 }, library: Array(8).fill('Swamp') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Phyrexian Censor'] } });
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('AI', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.playerHand.filter(c=>c.name==='Lightning Bolt').length===1`, 'the first Bolt');
  await t.act("cast('Lightning Bolt')");
  await t.sleep(400);
  s = await t.raw();
  assert.ok(s.playerHand.some(c => c.name === 'Lightning Bolt') && !s.stack.length, 'the second Bolt stays in hand');
  assert.match(await t.cdp.evaluate('return document.body.innerText;'), /can.t cast more than one non-Phyrexian spell each turn/);
  await shot('487-phyrexian-censor');
  await t.act("cast('Phyrexian Rager')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Phyrexian Rager')`, 'Phyrexian Rager');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Phyrexian Rager').tapped, false, 'the Phyrexian enters untapped');
  console.log('PASS 487a: Phyrexian Censor — the human\'s second Lightning Bolt is refused, and Phyrexian Rager is cast and enters untapped.');

  // 488a — Selfless Safewright: the human casts it beside two Llanowar Elves
  // and Grizzly Bears, chooses Elf, and the two Elves gain hexproof and
  // indestructible.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Selfless Safewright'], battlefield: ['Llanowar Elves', 'Llanowar Elves', 'Grizzly Bears'], mana: { G: 5 }, library: Array(8).fill('Forest') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("cast('Selfless Safewright')");
  // Convoke opens the payment: the five {G} in the pool pay it, no creature tapped.
  await t.cdp.until("return window.__chuckle.do.prompt()?.kind==='manaPayment';", 5000, 'the payment');
  await t.cdp.evaluate("const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(!b||b.disabled)throw new Error('Payment disabled');b.click();");
  await t.progress(`p?.kind==='chooseOne'&&/Selfless Safewright/.test(p.source||'')`, 'the creature type');
  await shot('488-selfless-safewright');
  await t.cdp.evaluate(`const p=window.__chuckle.do.prompt();const i=p.labels.findIndex(l=>l==='Elf');if(i<0)throw Error('no Elf: '+p.labels.slice(0,8).join('|'));window.__chuckle.do.choose(i);`);
  await t.progress(`!s.stack.length&&!p`, 'the grant');
  s = await t.raw(); t.noFallback(s);
  const kw = c => (c.tempKeywordGrants || []).map(g => g.keyword).sort();
  assert.deepEqual(s.playerBattlefield.map(c => [c.name, kw(c)]), [['Llanowar Elves', ['hexproof', 'indestructible']], ['Llanowar Elves', ['hexproof', 'indestructible']],
    ['Grizzly Bears', []], ['Selfless Safewright', []]], 'the other Elves gain hexproof and indestructible');
  console.log('PASS 488a: Selfless Safewright — the human chooses Elf, and the two other Elves gain hexproof and indestructible.');

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
