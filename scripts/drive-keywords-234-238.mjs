// Keyword mechanics through the table (EDHREC clusters 234–238): emblem
// triggers and statics, and the later clusters' flows.
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster234';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-234-238', fixtures: ['edhrec-emblems-234', 'edhrec-emblemstatics-235', 'edhrec-saddle-236', 'edhrec-suspect-237', 'edhrec-evidence-238'] });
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

  // 234 — Kiora, the Crashing Wave's −5 from the card menu gives the player
  // her emblem (on the scoreboard); at the player's end step it makes a 9/9 Kraken.
  await t.load({ battlefield: [{ name: 'Kiora, the Crashing Wave', counters: { loyalty: 5 } }], library: Array(8).fill('Island') }, { phase: 'main2' });
  s = await t.raw();
  const kiora = s.playerBattlefield.find(c => c.name === 'Kiora, the Crashing Wave').instanceId;
  await clickPermanent(kiora); await pressText('-5');
  await t.progress(`(s.emblems||[]).some(e=>e.controller==='player'&&e.kind==='quoted')&&!s.stack.length`, 'the emblem');
  await t.cdp.until(`return !!document.querySelector('[data-emblem-seat=player]');`, 5000, 'the emblem on the scoreboard');
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.playerBattlefield.some(c=>/Kraken/.test(c.name)))return true;if(p)return false;if(s.stack.length&&s.priorityPlayer==='player'){window.__chuckle.do.pass();return false;}if(s.activePlayer==='player'&&!s.stack.length)window.__chuckle.do.nextStep();return false;`, 30000, 'the end-step Kraken');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.some(c => /Kraken/.test(c.name) && String(c.power) === '9'), 'a 9/9 Kraken');
  await shot('234-emblem');
  console.log('PASS 234: Kiora\'s −5 gives the player her emblem; the end step makes a 9/9 Kraken.');

  // 235 — Vivien Reid's −8 from the card menu: her emblem makes the player's
  // Grizzly Bears a 4/4 with vigilance, trample and indestructible.
  await t.load({ battlefield: [{ name: 'Vivien Reid', counters: { loyalty: 8 } }, 'Grizzly Bears'], library: Array(8).fill('Forest') }, { phase: 'main1' });
  s = await t.raw();
  const vivien = s.playerBattlefield.find(c => c.name === 'Vivien Reid').instanceId;
  await clickPermanent(vivien); await pressText('-8');
  await t.progress(`(s.emblems||[]).some(e=>e.controller==='player'&&/Vivien/.test(e.name))&&!s.stack.length`, 'Vivien\'s emblem');
  s = await t.raw(); t.noFallback(s);
  // The card face shows the printed 2/2; the hover preview shows the live stats.
  await t.cdp.evaluate(`const e=[...document.querySelectorAll('.mtg-card-container')].find(e=>e.textContent.includes('Grizzly Bears'));window.dispatchEvent(new MouseEvent('mousemove',{clientX:350,clientY:300}));e.dispatchEvent(new MouseEvent('mouseover',{bubbles:true,clientX:350,clientY:300}));`);
  await t.cdp.until(`return [...document.querySelectorAll('[aria-hidden=true]')].some(e=>e.textContent.includes('now 4/4'));`, 10000, 'the Bears previewed at 4/4');
  await t.cdp.evaluate(`[...document.querySelectorAll('.mtg-card-container')].find(e=>e.textContent.includes('Grizzly Bears'))?.dispatchEvent(new MouseEvent('mouseout',{bubbles:true}));`);
  await shot('235-emblem-statics');
  console.log('PASS 235: Vivien Reid\'s −8 makes the player\'s Grizzly Bears a 4/4 through her emblem.');

  // 236 — District Mascot's Saddle 1 from the card menu, paid with the
  // Grizzly Bears in the cost picker: the Mount shows SADDLED, and attacking
  // while saddled puts a +1/+1 counter on it.
  await t.load({ battlefield: [{ name: 'District Mascot', counters: { '+1/+1': 1 } }, 'Grizzly Bears'], library: Array(8).fill('Forest') }, { phase: 'main1' });
  s = await t.raw();
  const mascot = s.playerBattlefield.find(c => c.name === 'District Mascot').instanceId;
  const grown = (s.playerBattlefield.find(c => c.name === 'District Mascot').counters?.['+1/+1'] || 0) + 1;
  await clickPermanent(mascot); await pressText('Saddle 1');
  await t.cdp.until(`return window.__chuckle.do.prompt()?.kind==='abilityCost'&&!!document.querySelector('[role=dialog][aria-label$="Tap to saddle"]');`, 5000, 'the saddle picker');
  await t.cdp.evaluate(`window.__chuckle.do.payCost('Grizzly Bears');`);
  await t.progress(`s.playerBattlefield.some(c=>c.name==='District Mascot'&&c.saddledTurn!=null)&&!s.stack.length`, 'the Mascot saddled');
  await t.cdp.until(`return !!document.querySelector('[data-saddled="1"]');`, 5000, 'the SADDLED badge');
  s = await t.raw();
  assert.ok(s.playerBattlefield.find(c => c.name === 'Grizzly Bears').tapped, 'the Bears tapped to saddle');
  await shot('236-saddled');
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.currentPhase==='declareAttackers'&&s.priorityPlayer==='player')return true;if(p)return false;if(s.stack.length&&s.priorityPlayer==='player'){window.__chuckle.do.pass();return false;}if(s.activePlayer==='player'&&!s.stack.length)window.__chuckle.do.nextStep();return false;`, 20000, 'the attack step');
  await t.cdp.evaluate(`window.__chuckle.do.attack('District Mascot','ai');`);
  await t.progress(`(s.playerBattlefield.find(c=>c.name==='District Mascot')?.counters?.['+1/+1']||0)===${grown}&&!s.stack.length`, 'the saddled attack counter');
  s = await t.raw(); t.noFallback(s);
  console.log('PASS 236: District Mascot saddles with the Grizzly Bears from the card menu and grows as it attacks while saddled.');

  // 237 — Barbed Servitor cast from the hand suspects itself as it enters:
  // the permanent shows SUSPECTED (menace, and it can't block).
  await t.load({ hand: ['Barbed Servitor'], battlefield: Array(4).fill('Swamp'), library: Array(8).fill('Swamp') }, { phase: 'main1' });
  await t.act("cast('Barbed Servitor')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Barbed Servitor'&&c.suspected)`, 'the Servitor suspected');
  await t.cdp.until(`return !!document.querySelector('[data-suspected="1"]');`, 5000, 'the SUSPECTED badge');
  s = await t.raw(); t.noFallback(s);
  await shot('237-suspected');
  console.log('PASS 237: Barbed Servitor enters from the hand suspected, and the table marks it SUSPECTED.');

  // 238 — Forensic Researcher's "{T}, Collect evidence 3: Tap target creature
  // you don't control" from the card menu: the picker takes the graveyard's
  // Serra Angel by mana value, it is exiled, and the AI's Grizzly Bears tap.
  await t.load({ battlefield: ['Forensic Researcher'], graveyard: ['Serra Angel', 'Forest'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'] } });
  s = await t.raw();
  const researcher = s.playerBattlefield.find(c => c.name === 'Forensic Researcher').instanceId;
  await clickPermanent(researcher); await pressText('Collect evidence 3');
  await t.cdp.until(`const p=window.__chuckle.do.prompt(),s=window.__chuckle.state;if(s.stack.length)return true;
    if(p?.kind==='abilityCost'){if(document.querySelector('[role=dialog][aria-label$="Exile to collect evidence"]'))window.__chuckle.do.payCost('Serra Angel');return false;}
    if(p?.kind==='targeting'||window.__chuckleFlags?.targeting){window.__chuckle.do.target('Grizzly Bears','ai');return false;}return false;`, 15000, 'the evidence ability on the stack');
  await t.progress(`!s.stack.length&&!p&&s.aiBattlefield.some(c=>c.name==='Grizzly Bears'&&c.tapped)`, 'the Bears tapped');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerExile.some(c => c.name === 'Serra Angel'), 'the Angel exiled as evidence');
  assert.ok(s.playerGraveyard.some(c => c.name === 'Forest'), 'the Forest stays');
  await shot('238-evidence');
  console.log('PASS 238: Forensic Researcher collects evidence 3 (the graveyard\'s Serra Angel) from the card menu and taps the AI\'s Grizzly Bears.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
