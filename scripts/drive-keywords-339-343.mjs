// The top-5,000 dead rows through the table (EDHREC clusters 339–343).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster339';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-339-343', fixtures: ['edhrec-gates-339', 'edhrec-amounts-340', 'edhrec-any-number-341', 'edhrec-gates-342', 'edhrec-players-343'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const button = async re => t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
const resolveGate = async () => {
  await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()))||!document.querySelector('[role="dialog"]')||window.__chuckle.do.prompt()?.kind==='resolutionChoice';`, 5000, 'pay chosen');
  await t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>/^Resolve [(]1/.test(b.textContent.trim()));if(b)b.click();`);
};
// Pass with a stack, step without one, until `condition` (or a question) holds.
const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
const pickAbility = async (name, pattern, label) => {
  await t.cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return !!window.__chuckle.state.stack.length||p?.kind==='zoneTarget'||p?.kind==='resolutionChoice';const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>${pattern}.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, label);
};
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 339a — Formidable Speaker: the human discards their Lightning Bolt as it
  // enters, then finds Hill Giant in their library.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Formidable Speaker', 'Lightning Bolt'], battlefield: [], mana: { G: 1, C: 2 },
    library: ['Plains', 'Plains', 'Hill Giant', 'Plains', 'Grizzly Bears', 'Plains', 'Plains', 'Plains'] }, { phase: 'main1' });
  await t.act("cast('Formidable Speaker')");
  await t.progress(`p?.kind==='payGate'||!!document.querySelector('[role="dialog"]')`, 'the discard');
  await shot('339-speaker-gate');
  await button('/^Discard 1 card/');
  await resolveGate();
  await t.progress(`p?.kind==='resolutionChoice'&&/Formidable Speaker/.test(p.sourceCardName||'')`, 'the search');
  const offered = await t.cdp.evaluate(`return window.__chuckle.state.pendingResolutionChoice.cards.map(c=>c.name).sort();`);
  assert.deepEqual(offered, ['Grizzly Bears', 'Hill Giant'], 'only creature cards are offered');
  await shot('339-speaker-search');
  await t.cdp.evaluate(`const p=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([p.cards.find(c=>c.name==='Hill Giant').instanceId]);`);
  await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Hill Giant')`, 'the find');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Lightning Bolt'), 'the Bolt was discarded');
  assert.equal(s.playerLibrary.length, 7, 'one card found');
  console.log('PASS 339a: Formidable Speaker — the human discards their Lightning Bolt as it enters and finds Hill Giant.');

  // 339b — Vraska, Golgari Queen's +2: the human sacrifices their Mind Stone,
  // gains 1 life and draws a card.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Vraska, Golgari Queen', counters: { loyalty: 4 } }, 'Mind Stone', 'Grizzly Bears'], library: Array(8).fill('Plains') }, { phase: 'main1' });
  s = await t.raw();
  const life = s.playerLife;
  await pickAbility('Vraska, Golgari Queen', '/sacrifice another permanent/i', 'the +2');
  await t.progress(`p?.kind==='resolutionChoice'&&/Vraska/.test(p.sourceCardName||'')`, 'the sacrifice');
  const choices = await t.cdp.evaluate(`return window.__chuckle.state.pendingResolutionChoice.cards.map(c=>c.name).sort();`);
  assert.deepEqual(choices, ['Grizzly Bears', 'Mind Stone'], 'every other permanent is offered');
  await shot('339-vraska');
  await t.cdp.evaluate(`const p=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([p.cards.find(c=>c.name==='Mind Stone').instanceId]);`);
  await t.progress(`!s.stack.length&&!p&&!s.playerBattlefield.some(c=>c.name==='Mind Stone')`, 'the sacrifice and the draw');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerLife, life + 1, '1 life gained');
  assert.equal(s.playerHand.length, 1, 'a card drawn');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Vraska, Golgari Queen').counters.loyalty, 6, 'loyalty 6');
  console.log("PASS 339b: Vraska, Golgari Queen — the human's +2 sacrifices their Mind Stone for 1 life and a card.");

  // 340a — Mask of Griselbrand: the human's Lightning Bolt kills their own
  // equipped Hill Giant; they pay 3 life and draw three cards.
  const option = async re => t.cdp.evaluate(`const p=window.__chuckle.state.pendingResolutionChoice;const i=p.labels.findIndex(l=>${re}.test(l));if(i<0)throw Error('option missing: ${re}');window.__chuckle.do.resolutionChoice(i);return p.labels[i];`);
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: ['Hill Giant', { name: 'Mask of Griselbrand', attachedToName: 'Hill Giant' }], mana: { R: 1 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  s = await t.raw();
  const before = s.playerLife;
  await t.act("cast('Lightning Bolt')");
  await t.progress(`!!window.__chuckleFlags?.targeting||p?.kind==='targeting'||p?.kind==='zoneTarget'`, 'the target');
  if ((await t.prompt())?.kind === 'zoneTarget') await t.act("zoneTarget('Hill Giant','player')");
  else await t.act("target('Hill Giant','player')");
  await t.progress(`p?.kind==='resolutionChoice'&&/Mask of Griselbrand/.test(p.sourceCardName||'')`, 'the payment');
  await shot('340-mask');
  assert.equal(await option('/^Pay 3 life/'), 'Pay 3 life and draw 3 cards');
  await t.progress(`!s.stack.length&&!p&&s.playerHand.length===3`, 'the draw');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerLife, before - 3, '3 life paid');
  console.log("PASS 340a: Mask of Griselbrand — the human's equipped Hill Giant dies; they pay 3 life and draw three cards.");

  // 340b — Well of Lost Dreams: the human's Revitalize gains 3 life; they pay
  // {2} from two Swamps and draw two cards.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Revitalize'], battlefield: ['Well of Lost Dreams', 'Swamp', 'Swamp'], mana: { W: 1, C: 1 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Revitalize')");
  await t.progress(`p?.kind==='resolutionChoice'&&/Well of Lost Dreams/.test(p.sourceCardName||'')`, 'the payment');
  const offers = await t.cdp.evaluate(`return window.__chuckle.state.pendingResolutionChoice.labels;`);
  assert.deepEqual(offers, ['Pay {2} and draw 2 cards', 'Pay {1} and draw a card', 'Decline'], 'up to the mana left');
  await shot('340-well');
  await option('/^Pay [{]2[}]/');
  await t.progress(`!s.stack.length&&!p&&s.playerHand.length===3`, 'the draws');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.filter(c => c.name === 'Swamp').every(c => c.tapped), 'both Swamps paid');
  console.log('PASS 340b: Well of Lost Dreams — the human gains 3 life, pays {2} and draws two cards (plus Revitalize\'s one).');

  // 341a — Celes, Rune Knight: the human discards two of their three cards
  // as it enters and draws three.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Celes, Rune Knight', 'Island', 'Lightning Bolt', 'Swamp'], battlefield: [], mana: { R: 1, W: 1, B: 1, C: 1 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Celes, Rune Knight')");
  await t.progress(`p?.kind==='resolutionChoice'&&/Celes/.test(p.sourceCardName||'')`, 'the discards');
  await shot('341-celes');
  await t.cdp.evaluate(`const p=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice(p.cards.filter(c=>/Island|Swamp/.test(c.name)).map(c=>c.instanceId));`);
  await t.progress(`!s.stack.length&&!p&&s.playerHand.length===4`, 'the draws');
  s = await t.raw(); t.noFallback(s);
  assert.ok(['Island', 'Swamp'].every(n => s.playerGraveyard.some(c => c.name === n)), 'the two lands were discarded');
  assert.ok(s.playerHand.some(c => c.name === 'Lightning Bolt'), 'the Bolt was kept');
  console.log('PASS 341a: Celes, Rune Knight — the human discards their Island and Swamp as it enters and draws three cards.');

  // 341b — God-Eternal Bontu: the human sacrifices their Mind Stone as it
  // enters and draws a card.
  await t.act('holdAi(true)');
  await t.load({ hand: ['God-Eternal Bontu'], battlefield: ['Mind Stone', 'Grizzly Bears'], mana: { B: 2, C: 3 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('God-Eternal Bontu')");
  await t.progress(`p?.kind==='resolutionChoice'&&/Bontu/.test(p.sourceCardName||'')`, 'the sacrifices');
  const offeredBontu = await t.cdp.evaluate(`return window.__chuckle.state.pendingResolutionChoice.cards.map(c=>c.name).sort();`);
  assert.deepEqual(offeredBontu, ['Grizzly Bears', 'Mind Stone'], 'every other permanent is offered');
  await t.cdp.evaluate(`const p=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([p.cards.find(c=>c.name==='Mind Stone').instanceId]);`);
  await t.progress(`!s.stack.length&&!p&&!s.playerBattlefield.some(c=>c.name==='Mind Stone')&&s.playerHand.length===1`, 'the sacrifice and the draw');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.some(c => c.name === 'Grizzly Bears'), 'the Bears stay');
  console.log('PASS 341b: God-Eternal Bontu — the human sacrifices their Mind Stone as it enters and draws a card.');

  // 342a — Temur Sabertooth: the human returns their Elvish Visionary to
  // their hand, and the Sabertooth gains indestructible.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Temur Sabertooth', 'Elvish Visionary'], mana: { G: 1, C: 1 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  await pickAbility('Temur Sabertooth', '/return another creature/i', 'the return');
  await t.progress(`p?.kind==='resolutionChoice'&&/Temur Sabertooth/.test(p.sourceCardName||'')`, 'the return choice');
  await shot('342-sabertooth');
  await t.cdp.evaluate(`const p=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([p.cards.find(c=>c.name==='Elvish Visionary').instanceId]);`);
  await t.progress(`!s.stack.length&&!p&&s.playerHand.some(c=>c.name==='Elvish Visionary')`, 'the return');
  s = await t.raw(); t.noFallback(s);
  assert.match(JSON.stringify(s.playerBattlefield.find(c => c.name === 'Temur Sabertooth')), /indestructible/i, 'indestructible until end of turn');
  console.log('PASS 342a: Temur Sabertooth — the human returns their Elvish Visionary, and the Sabertooth gains indestructible.');

  // 342b — Masked Vandal: the human aims its entry at the AI's Sol Ring, then
  // exiles Grizzly Bears from their graveyard to exile the Ring.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Masked Vandal'], battlefield: [], graveyard: ['Grizzly Bears'], mana: { G: 1, C: 1 }, library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Sol Ring'] } });
  await t.act("cast('Masked Vandal')");
  await t.progress(`p?.kind==='zoneTarget'||!!window.__chuckleFlags?.targeting||p?.kind==='targeting'||p?.kind==='resolutionChoice'`, 'the entry target');
  if ((await t.prompt())?.kind === 'zoneTarget') await t.act("zoneTarget('Sol Ring','ai')");
  else if ((await t.prompt())?.kind !== 'resolutionChoice') await t.act("target('Sol Ring','ai')");
  await t.progress(`p?.kind==='resolutionChoice'&&/Masked Vandal/.test(p.sourceCardName||'')`, 'the graveyard choice');
  await shot('342-vandal');
  await t.cdp.evaluate(`const p=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice([p.cards.find(c=>c.name==='Grizzly Bears').instanceId]);`);
  await t.progress(`!s.stack.length&&!p&&!s.aiBattlefield.some(c=>c.name==='Sol Ring')`, 'the exile');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerExile.some(c => c.name === 'Grizzly Bears'), 'the Bears exiled from the graveyard');
  assert.ok(s.aiExile.some(c => c.name === 'Sol Ring'), "the AI's Sol Ring exiled");
  console.log("PASS 342b: Masked Vandal — the human exiles Grizzly Bears from their graveyard to exile the AI's Sol Ring.");

  // 343a — Court of Cunning: at the human's upkeep they aim it at the AI and
  // AI3, who each mill two cards.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Court of Cunning'], library: Array(8).fill('Plains') }, { phase: 'untap' });
  await walk(`p?.kind==='zoneTarget'`, 'the players', 30000);
  await shot('343-court');
  await t.act("zoneTargets('AI','AI3')");
  await walk(`!s.stack.length&&s.aiGraveyard.length===2&&s.ai3Graveyard.length===2`, 'the mills', 30000);
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.ai2Graveyard.length, 0, 'AI2 was not aimed at');
  assert.equal(s.playerGraveyard.length, 0, 'nor the human');
  console.log("PASS 343a: Court of Cunning — at the human's upkeep the AI and AI3 each mill two cards.");

  // 343b — Gleaming Splendor: the human aims it at themselves and the AI,
  // who each draw a card.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Gleaming Splendor'], mana: { W: 1, C: 2 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
  s = await t.raw();
  const aiHand = s.aiHand.length;
  await pickAbility('Gleaming Splendor', '/Two target players/i', 'the two players');
  await t.progress(`p?.kind==='zoneTarget'||!!window.__chuckleFlags?.targeting`, 'the players');
  await shot('343-splendor');
  await t.act("zoneTargets('PLAYER','AI')");
  await t.progress(`!s.stack.length&&!p&&s.playerHand.length===1`, 'the draws');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiHand.length, aiHand + 1, 'the AI drew a card');
  console.log('PASS 343b: Gleaming Splendor — the human and the AI each draw a card.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
