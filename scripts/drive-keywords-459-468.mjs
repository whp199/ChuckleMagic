// The top-5,000 dead rows through the table (EDHREC clusters 459–468).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster459';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-459-468', fixtures: ['edhrec-flash-459', 'edhrec-mauhur-460', 'edhrec-triumph-461', 'edhrec-turn-462', 'edhrec-keyword-choice-463', 'edhrec-brainstone-464', 'edhrec-beacon-465', 'edhrec-exalted-466', 'edhrec-nursery-467', 'edhrec-satsuki-468'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 459a — on AI2's turn, with AI's Tidal Barracuda and the human's Teferi,
  // Mage of Zhalfir: the human casts Rampant Growth (a sorcery, by the
  // Barracuda) and Grizzly Bears (a creature, by Teferi).
  await t.act('holdAi(true)');
  await t.load({ hand: ['Rampant Growth', 'Grizzly Bears'], battlefield: ['Teferi, Mage of Zhalfir'], mana: { G: 4 }, library: ['Forest', ...Array(7).fill('Plains')] },
    { phase: 'main1', activePlayer: 'ai2', priority: 'player', ai: { ...t.base.ai, battlefield: ['Tidal Barracuda'] } });
  await t.act(`cast("Grizzly Bears")`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')`, 'the Bears');
  await t.act(`cast("Rampant Growth")`);
  await t.progress(`p?.kind==='librarySearch'||!!s.isSearchingLibrary||s.playerGraveyard.some(c=>c.name==='Rampant Growth')`, 'Rampant Growth');
  if ((await t.prompt())?.kind === 'librarySearch' || (await t.raw()).isSearchingLibrary) {
    await t.cdp.evaluate(`const c=[...document.querySelectorAll('.mtg-card-container')].find(e=>[...e.querySelectorAll('span')].some(n=>n.textContent.trim()==='Forest'));if(!c)throw Error('Forest unavailable');c.click();`);
    await t.cdp.until(`const b=[...document.querySelectorAll('button')].find(b=>/^Confirm Selection/.test(b.textContent.trim()));if(b&&!b.disabled){b.click();return true;}return false;`, 5000, 'the confirm');
  }
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Rampant Growth')`, 'the land');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.some(c => c.name === 'Forest'), 'Rampant Growth fetched a Forest on AI2\'s turn');
  await shot('459-flash');
  console.log("PASS 459a: Tidal Barracuda and Teferi, Mage of Zhalfir — on AI2's turn the human casts Grizzly Bears and Rampant Growth.");

  // 460a — Mauhúr, Uruk-hai Captain: the human's Battlegrowth on their Goblin
  // Guide puts two +1/+1 counters on it, one more than printed.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Battlegrowth'], battlefield: ['Mauhúr, Uruk-hai Captain', 'Goblin Guide'], mana: { G: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Battlegrowth")`);
  await t.aimAt('Goblin Guide', 'player');
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Goblin Guide')?.counters||{})['+1/+1']===2`, 'the counters');
  s = await t.raw(); t.noFallback(s);
  await shot('460-mauhur');
  console.log("PASS 460a: Mauhúr, Uruk-hai Captain — the human's Battlegrowth puts two +1/+1 counters on their Goblin Guide.");

  // 461a — Liliana's Triumph with the human's Liliana of the Veil: each AI
  // sacrifices its Grizzly Bears and discards a card.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Liliana's Triumph"], battlefield: [{ name: 'Liliana of the Veil', counters: { loyalty: 3 } }], mana: { B: 2 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'], hand: ['Plains', 'Plains'] }, ai2: { battlefield: ['Grizzly Bears'], hand: ['Plains', 'Plains'], library: Array(8).fill('Island') },
      ai3: { battlefield: ['Grizzly Bears'], hand: ['Plains', 'Plains'], library: Array(8).fill('Swamp') } });
  await t.act(`cast("Liliana's Triumph")`);
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==="Liliana's Triumph")&&['ai','ai2','ai3'].every(x=>!s[x+'Battlefield'].length)`, 'the edict');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(['ai', 'ai2', 'ai3'].map(x => s[x + 'Hand'].length), [1, 1, 1], 'each AI discarded a card');
  await shot('461-lilianas-triumph');
  console.log("PASS 461a: Liliana's Triumph — with the human's Liliana of the Veil, each AI sacrifices its Grizzly Bears and discards a card.");

  // 462a — Rite of Harmony: the human casts it, then Grizzly Bears, and draws
  // a card as the Bears enter this turn.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Rite of Harmony', 'Grizzly Bears'], battlefield: [], mana: { G: 2, W: 1, C: 3 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Rite of Harmony")`);
  await t.progress(`!s.stack.length&&!p&&(s.emblems||[]).some(e=>e.thisTurn)`, 'the turn trigger');
  await t.act(`cast("Grizzly Bears")`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')&&s.playerHand.length===1`, 'the draw');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerHand.map(c => c.name), ['Plains'], 'one card drawn for the Bears');
  await shot('462-rite-of-harmony');
  console.log('PASS 462a: Rite of Harmony — the human casts it, then Grizzly Bears, and draws a card as the Bears enter.');

  // 463a — Orcish Medicine: the human aims it at their Grizzly Bears, picks
  // indestructible over lifelink, and amasses Orcs 1.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Orcish Medicine'], battlefield: ['Grizzly Bears'], mana: { B: 1, C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`cast("Orcish Medicine")`);
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`p?.kind==='chooseOne'&&/Orcish Medicine/.test(p.source||'')`, 'the keyword');
  await shot('463-orcish-medicine');
  await t.cdp.evaluate(`const p=window.__chuckle.do.prompt();const i=p.labels.findIndex(l=>/indestructible/i.test(l));if(i<0)throw Error('no indestructible: '+p.labels.join('|'));window.__chuckle.do.choose(i);`);
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Orcish Medicine')`, 'the grant');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerBattlefield.find(c => c.name === 'Grizzly Bears').tempGrants, ['indestructible'], 'the Bears gained indestructible, not lifelink');
  assert.ok(s.playerBattlefield.some(c => /Army/.test(c.name) && (c.counters || {})['+1/+1'] === 1), 'an Orc Army with a +1/+1 counter');
  console.log('PASS 463a: Orcish Medicine — the human picks indestructible for their Grizzly Bears and amasses Orcs 1.');

  // 464a — Brainstone: the human sacrifices it, draws three, and puts Grizzly
  // Bears then the Shivan Dragon back — the Dragon on top.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Grizzly Bears'], battlefield: ['Brainstone'], mana: { C: 2 }, library: ['Shivan Dragon', ...Array(7).fill('Island')] },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`activate("Brainstone")`);
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='drawAfterPutBack'`, 'the put-back');
  await shot('464-brainstone');
  // Clicked in that order on the picker's tiles: the click order is the order put back.
  for (const name of ['Grizzly Bears', 'Shivan Dragon'])
    await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;const el=document.getElementById('cost-pick-'+q.cards.find(c=>c.name===${JSON.stringify(name)}).instanceId);if(!el)throw Error('no tile');el.click();return true;`);
  await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled){b.click();return true;}return false;`, 5000, 'the confirm');
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.playerGraveyard.some(c=>c.name==='Brainstone')`, 'the cards back');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.playerLibrary.slice(0, 2).map(c => c.name), s.playerHand.map(c => c.name)], [['Shivan Dragon', 'Grizzly Bears'], ['Island', 'Island']], 'the Dragon on top, the Bears under it, two Islands kept');
  console.log('PASS 464a: Brainstone — the human draws three and puts Grizzly Bears, then the Shivan Dragon, back on top.');

  // 465a — Beacon of Unrest: the human aims it at the Sol Ring in AI's
  // graveyard, puts it onto their battlefield, and the Beacon shuffles into
  // their library.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Beacon of Unrest'], battlefield: [], mana: { B: 2, C: 3 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [], graveyard: ['Sol Ring'] } });
  await t.act(`cast("Beacon of Unrest")`);
  await t.aimAt('Sol Ring', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Sol Ring')`, 'the return');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiGraveyard.length, s.playerGraveyard.length, s.playerLibrary.filter(c => c.name === 'Beacon of Unrest').length, s.playerLibrary.length], [0, 0, 1, 9],
    'the Sol Ring left AI\'s graveyard; the Beacon is in its owner\'s library, not the graveyard');
  await shot('465-beacon-of-unrest');
  console.log("PASS 465a: Beacon of Unrest — the human takes the Sol Ring from AI's graveyard; the Beacon shuffles into their library.");

  // 466a — Sublime Archangel: the human's Grizzly Bears attacks alone, and
  // the Angel's exalted, the Bears' and the Hill Giant's each give it +1/+1.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Sublime Archangel', 'Grizzly Bears', 'Hill Giant'], library: Array(8).fill('Plains') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  await t.act('attack("Grizzly Bears","ai")');
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.tempPower||0)===3`, 'the exalted pumps');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(['Grizzly Bears', 'Hill Giant', 'Sublime Archangel'].map(n => s.playerBattlefield.find(c => c.name === n).tempPower || 0), [3, 0, 0], 'only the lone attacker is pumped, once per instance');
  await shot('466-sublime-archangel');
  console.log("PASS 466a: Sublime Archangel — the human's Grizzly Bears attacks alone and gets +3/+3 from three instances of exalted.");

  // 467a — Sapling Nursery: the human exiles it, and their Treefolk Harbinger
  // and Forest gain indestructible; their Grizzly Bears does not.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Sapling Nursery', 'Treefolk Harbinger', 'Forest', 'Grizzly Bears'], mana: { G: 1, C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`activate("Sapling Nursery")`);
  await t.progress(`!s.stack.length&&!p&&s.playerExile.some(c=>c.name==='Sapling Nursery')`, 'the grant');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(['Treefolk Harbinger', 'Forest', 'Grizzly Bears'].map(n => (s.playerBattlefield.find(c => c.name === n).tempGrants || []).includes('indestructible')), [true, true, false],
    'the Treefolk and the Forest, not the Bears');
  await shot('467-sapling-nursery');
  console.log('PASS 467a: Sapling Nursery — exiled, it makes the human\'s Treefolk Harbinger and Forest indestructible, not their Grizzly Bears.');

  // 468a — Satsuki, the Living Lore: the human taps it, History of Benalia
  // gets its second lore counter, and chapter II makes a Knight.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Satsuki, the Living Lore', { name: 'History of Benalia', counters: { lore: 1 } }], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
  await t.act(`activate("Satsuki, the Living Lore")`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>/Knight/.test(c.name||''))`, 'the chapter');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([(s.playerBattlefield.find(c => c.name === 'History of Benalia').counters || {}).lore, s.playerBattlefield.filter(c => /Knight/.test(c.name || '')).length], [2, 1],
    'a second lore counter, and one Knight');
  await shot('468-satsuki');
  console.log('PASS 468a: Satsuki, the Living Lore — the human puts a lore counter on History of Benalia, and chapter II makes a Knight.');

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
