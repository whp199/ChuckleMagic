// Keyword mechanics through the table (EDHREC clusters 239–243): hideaway,
// and the later clusters' flows.
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster239';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-239-243', fixtures: ['edhrec-hideaway-239', 'edhrec-gift-240', 'edhrec-control-auras-241', 'edhrec-harmonize-mayhem-242', 'edhrec-casualty-conspire-243'] });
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

  // 242 — mayhem: Tormenting Voice discards Electro's Bolt as its cost; the
  // Bolt is then cast from the graveyard (the ghost hand) for {1}{R} at the
  // AI's Serra Angel.
  await t.load({ hand: ['Tormenting Voice', "Electro's Bolt"], battlefield: Array(5).fill('Mountain'), library: Array(8).fill('Mountain') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Serra Angel'] } });
  await t.act("cast('Tormenting Voice')");
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.playerGraveyard.some(c=>c.name==="Electro's Bolt"))return true;
    if(p?.kind==='castCost'||p?.kind==='abilityCost'){window.__chuckle.do.payCost("Electro's Bolt");return false;}return false;`, 15000, 'the Bolt discarded');
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Tormenting Voice')`, 'Tormenting Voice resolves');
  await t.cdp.until(`return [...document.querySelectorAll('.hand-fan .mtg-card-container img')].some(i=>i.alt==="Electro's Bolt")||[...document.querySelectorAll('.hand-fan *')].some(e=>e.textContent==="Electro's Bolt");`, 5000, 'the Bolt in the ghost hand');
  await t.act(`cast("Electro's Bolt")`);
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.aiBattlefield.some(c=>c.name==='Serra Angel'))return true;
    if(p?.kind==='targeting'||window.__chuckleFlags?.targeting){window.__chuckle.do.target('Serra Angel','ai');return false;}
    if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`, 30000, 'the mayhem Bolt');
  await t.progress(`!s.stack.length&&!p`, 'the Bolt resolves');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.aiBattlefield.some(c => c.name === 'Serra Angel'), 'the Angel died');
  assert.ok(s.playerGraveyard.some(c => c.name === "Electro's Bolt" && c.discardedTurn === undefined), 'the Bolt was cast and is back in the graveyard, no longer marked as discarded');
  assert.ok(!s.playerHand.some(c => c.name === "Electro's Bolt"), 'not from the hand');
  console.log("PASS 242a: Tormenting Voice discards Electro's Bolt, which is cast from the graveyard by mayhem and kills the AI's Serra Angel.");

  // 242 — harmonize: Wild Ride cast from the graveyard with two Mountains;
  // the payment taps the Hill Giant for its power, and the spell is exiled.
  await t.load({ graveyard: ['Wild Ride'], battlefield: ['Hill Giant', 'Grizzly Bears', 'Mountain', 'Mountain'], library: Array(8).fill('Mountain') }, { phase: 'main1' });
  await t.act("cast('Wild Ride')");
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.playerExile.some(c=>c.name==='Wild Ride'))return true;
    if(p?.kind==='targeting'||window.__chuckleFlags?.targeting){window.__chuckle.do.target('Grizzly Bears','player');return false;}
    if(p?.kind==='manaPayment'){const b=[...document.querySelectorAll('button')].find(b=>/^(Pay|Confirm)/i.test(b.textContent.trim())&&!b.disabled);if(b)b.click();return false;}
    if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`, 30000, 'Wild Ride exiled');
  await t.progress(`!s.stack.length&&!p`, 'Wild Ride resolves');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.find(c => c.name === 'Hill Giant').tapped, 'the Giant tapped for harmonize');
  assert.ok(s.playerBattlefield.filter(c => c.name === 'Mountain').every(c => c.tapped), 'both Mountains paid');
  await shot('242-harmonize');
  console.log('PASS 242b: Wild Ride is cast from the graveyard by harmonize, tapping the Hill Giant for its power, and is exiled.');

  // 243 — Light 'Em Up at the AI's Serra Angel with casualty 2, paid with the
  // Grizzly Bears: the copy is aimed at the AI's Hill Giant from the copy
  // prompt, and both take 2 damage.
  await t.load({ hand: ["Light 'Em Up"], battlefield: ['Grizzly Bears', 'Mountain', 'Mountain'], library: Array(8).fill('Mountain') },
    { phase: 'main2', ai: { ...t.base.ai, battlefield: ['Serra Angel', 'Hill Giant'] } });
  await t.act(`cast("Light 'Em Up")`);
  await t.aimAt('Serra Angel');
  await t.progress(`p?.kind==='castCost'&&p.mode==='alternative'`, 'the casualty question');
  assert.match((await t.prompt()).options[0].label, /^Casualty 2/);
  await t.cdp.evaluate(`document.querySelector('[data-additional-cost-option="0"]').click();`);
  await t.progress(`p?.kind==='castCost'&&p.mode!=='alternative'`, 'the sacrifice pick');
  s = await t.raw();
  await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(s.playerBattlefield.find(c => c.name === 'Grizzly Bears').instanceId)}).click();`);
  await t.cdp.evaluate(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled)b.click();`);
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='stackCopyChoice'`, 'the copy target prompt');
  await shot('243-casualty-copy');
  await t.cdp.evaluate(`const button=[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Target Hill Giant'));if(!button)throw Error('no Hill Giant choice');button.click();`);
  await t.cdp.until("return [...document.querySelectorAll('button')].some(b=>b.innerText.startsWith('Resolve (1 / 1)')&&!b.disabled);", 5000, 'the selected target');
  await t.cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve (1 / 1)')).click();");
  await t.progress(`!s.stack.length&&!p`, 'the spell and its copy resolve');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.playerBattlefield.some(c => c.name === 'Grizzly Bears'), 'the Bears paid the casualty');
  assert.equal(s.aiBattlefield.find(c => c.name === 'Serra Angel')?.damageMarked, 2, 'the Angel took 2');
  assert.equal(s.aiBattlefield.find(c => c.name === 'Hill Giant')?.damageMarked, 2, 'the Giant took 2 from the copy');
  console.log("PASS 243: Light 'Em Up with casualty 2 (the Bears) hits the AI's Serra Angel, and its copy, retargeted from the prompt, the Hill Giant.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
