// Keyword mechanics through the table (EDHREC clusters 239–243): hideaway,
// and the later clusters' flows.
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster239';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-239-243', fixtures: ['edhrec-hideaway-239', 'edhrec-gift-240', 'edhrec-control-auras-241'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const clickPermanent = id => t.cdp.evaluate(`const el=document.querySelector('[data-cm-card=${JSON.stringify(id)}] .mtg-card-container');if(!el)throw Error('no permanent');el.click();`);
const pressText = async text => {
  await t.cdp.until(`return !!document.querySelector('[data-cm-card-menu]');`, 5000, 'the card menu');
  await t.sleep(300);   // the menu swallows a click inside 250 ms of opening (0.7.5 U2)
  await t.cdp.evaluate(`const b=[...document.querySelectorAll('[data-cm-card-menu] button')].find(b=>b.textContent.includes(${JSON.stringify(text)}));if(!b)throw Error('no item ${text}');if(b.disabled)throw Error('disabled: '+b.textContent);b.click();`);
};
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 239 — Windbrisk Heights played from the hand: the hideaway look opens
  // the library picker, the player hides Wrath of God, and it sits face down
  // in exile with no log line naming it.
  await t.load({ hand: ['Windbrisk Heights'], battlefield: ['Plains'], library: ['Wrath of God', 'Forest', 'Island', 'Swamp', ...Array(6).fill('Plains')] }, { phase: 'main1' });
  await t.act("playLand('Windbrisk Heights')");
  await t.progress(`!!s.isSearchingLibrary||p?.kind==='librarySearch'`, 'the hideaway picker');
  await t.cdp.until(`return !!document.querySelector('[data-search-card="Wrath of God"]');`, 5000, 'Wrath of God in the picker');
  await t.cdp.evaluate(`document.querySelector('[data-search-card="Wrath of God"]').click();`);
  await t.sleep(200);
  await t.cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>/^Confirm/i.test(b.textContent.trim())&&!b.disabled);if(!b)throw Error('no confirm');b.click();`);
  await t.progress(`!s.isSearchingLibrary&&!s.stack.length&&s.playerExile.some(c=>c.name==='Wrath of God')`, 'Wrath of God hidden away');
  s = await t.raw(); t.noFallback(s);
  const hidden = s.playerExile.find(c => c.name === 'Wrath of God');
  assert.ok(hidden.faceDown && hidden.hiddenBy === 'player' && hidden.hideawayOf, 'hidden face down by the player');
  assert.ok(!s.logHistory.some(l => /Wrath of God/.test(l)), 'no log line names the hidden card');
  assert.equal(s.playerLibrary.length, 9, 'the other three went to the bottom');

  // The payoff: Windbrisk Heights on the battlefield with Wrath of God hidden
  // under it, three creatures attacked this turn — its {W}, {T} ability from
  // the card menu lets the player cast the Wrath from exile for free, and the
  // AI's Serra Angel dies.
  await t.load({ battlefield: ['Windbrisk Heights', 'Plains', 'Plains'], exile: [{ name: 'Wrath of God', hideawaySource: { seat: 'player', index: 0, name: 'Windbrisk Heights' } }],
    library: Array(8).fill('Plains') }, { phase: 'main2', attackedWithThisTurn: { player: 3 }, ai: { ...t.base.ai, battlefield: ['Serra Angel'] } });
  s = await t.raw();
  const heights = s.playerBattlefield.find(c => c.name === 'Windbrisk Heights').instanceId;
  assert.ok(s.playerExile.find(c => c.name === 'Wrath of God')?.hideawayOf === heights, 'the scenario link re-keys the hidden card');
  await clickPermanent(heights); await pressText('play the exiled card');
  await t.progress(`!s.stack.length&&!p&&s.playerExile.some(c=>c.name==='Wrath of God'&&c.castPermission?.by==='player')`, 'the hidden card castable');
  await t.cdp.until(`return [...document.querySelectorAll('.hand-fan .mtg-card-container img')].some(i=>i.alt==='Wrath of God')||[...document.querySelectorAll('.hand-fan *')].some(e=>e.textContent==='Wrath of God');`, 5000, 'the Wrath in the ghost hand');
  await shot('239-hideaway');
  await t.act("cast('Wrath of God')");
  await t.progress(`!s.stack.length&&!p&&!s.aiBattlefield.some(c=>c.name==='Serra Angel')`, 'the Wrath resolves');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Wrath of God'), 'the Wrath was cast and went to the graveyard');
  console.log('PASS 239: Windbrisk Heights hides Wrath of God face down from the picker, and after three attackers its ability casts it for free.');

  // 240 — Scrapshooter cast from the hand: the gift prompt promises the AI a
  // card; as it enters the AI draws, and the player aims the promised
  // destroy at the AI's Sol Ring.
  await t.load({ hand: ['Scrapshooter'], battlefield: ['Forest', 'Forest', 'Forest'], library: Array(8).fill('Forest') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Sol Ring'], library: Array(8).fill('Island') } });
  const aiHandBefore = (await t.raw()).aiHand.length;
  await t.act("cast('Scrapshooter')");
  await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Promise to AI');`, 10000, 'the gift prompt');
  await shot('240-gift-prompt');
  await t.cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Promise to AI').click();`);
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.aiBattlefield.some(c=>c.name==='Sol Ring'))return true;
    if(p?.kind==='targeting'||window.__chuckleFlags?.targeting){window.__chuckle.do.target('Sol Ring','ai');return false;}
    if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`, 30000, 'the promised destroy');
  await t.progress(`!s.stack.length&&!p`, 'the triggers resolve');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiHand.length, aiHandBefore + 1, 'the AI drew its gift');
  assert.ok(s.playerBattlefield.some(c => c.name === 'Scrapshooter'), 'Scrapshooter on the battlefield');
  assert.ok(s.aiGraveyard.some(c => c.name === 'Sol Ring'), 'the Sol Ring destroyed');
  console.log('PASS 240: Scrapshooter promises the AI a gift from the cast prompt; as it enters the AI draws and the promised destroy takes the Sol Ring.');

  // 241 — Control Magic cast from the hand on the AI's Serra Angel: the Angel
  // moves to the player's battlefield, enchanted and summoning sick; when the
  // Aura is destroyed it goes home.
  await t.load({ hand: ['Control Magic'], battlefield: Array(4).fill('Island'), library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Serra Angel'] } });
  await t.act("cast('Control Magic')");
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.playerBattlefield.some(c=>c.name==='Serra Angel'))return true;
    if(p?.kind==='targeting'||window.__chuckleFlags?.targeting){window.__chuckle.do.target('Serra Angel','ai');return false;}
    if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`, 30000, 'the Angel taken');
  await t.progress(`!s.stack.length&&!p`, 'Control Magic resolves');
  s = await t.raw(); t.noFallback(s);
  const taken = s.playerBattlefield.find(c => c.name === 'Serra Angel');
  assert.ok(taken && taken.summoningSickness && s.playerBattlefield.find(c => c.name === 'Control Magic')?.attachedTo === taken.instanceId, 'the Angel is the player\'s, enchanted');
  assert.ok(!s.aiBattlefield.some(c => c.name === 'Serra Angel'), 'not on the AI\'s battlefield');
  await shot('241-control-magic');
  console.log('PASS 241: Control Magic cast from the hand takes the AI\'s Serra Angel to the player\'s battlefield.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
