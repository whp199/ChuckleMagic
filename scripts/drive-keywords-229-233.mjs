// Keyword mechanics through the table (EDHREC clusters 229–233): loyalty X
// abilities, Role tokens, exhaust, speed, ravenous and training.
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster229';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-229-233', fixtures: ['edhrec-loyaltyx-229', 'edhrec-roles-230', 'edhrec-exhaust-231', 'edhrec-speed-232', 'edhrec-ravenous-233'] });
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

  // 229 — Chandra Nalaar's −X from the card menu: X = 2 in the loyalty
  // prompt, aimed at the AI's Grizzly Bears; Chandra drops from 6 to 4.
  await t.load({ battlefield: [{ name: 'Chandra Nalaar', counters: { loyalty: 6 } }], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'] } });
  s = await t.raw();
  const chandra = s.playerBattlefield.find(c => c.name === 'Chandra Nalaar').instanceId;
  await clickPermanent(chandra); await pressText('−X');
  await t.progress(`p?.kind==='loyaltyX'`, 'the loyalty X prompt');
  assert.equal((await t.prompt()).max, 6);
  await t.cdp.evaluate(`const i=document.getElementById('x-life-input');const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(i,'2');i.dispatchEvent(new Event('input',{bubbles:true}));[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Activate').click();`);
  await t.aimAt('Grizzly Bears');
  await t.progress(`!s.stack.length&&!p&&!s.aiBattlefield.some(c=>c.name==='Grizzly Bears')`, 'the −X resolves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.instanceId === chandra).counters.loyalty, 4);
  await shot('229-loyalty-x');
  console.log('PASS 229: Chandra Nalaar −X with X = 2 kills the Grizzly Bears and leaves 4 loyalty.');

  // 230 — Monstrous Rage on the player's own Grizzly Bears: a Monster Role
  // attaches (5/3 trample this turn); Royal Treatment's Royal Role then
  // replaces it (a player keeps one Role on a creature).
  await t.load({ hand: ['Monstrous Rage', 'Royal Treatment'], battlefield: ['Grizzly Bears', 'Mountain', 'Forest'], library: Array(8).fill('Plains') },
    { phase: 'main1' });
  s = await t.raw();
  const bears = s.playerBattlefield.find(c => c.name === 'Grizzly Bears').instanceId;
  await t.act("cast('Monstrous Rage')");
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Monster Role')`, 'the Monster Role attaches');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Monster Role').attachedTo, bears);
  await t.act("cast('Royal Treatment')");
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Royal Role')`, 'the Royal Role attaches');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerBattlefield.filter(c => /\bRole\b/.test(c.typeLine || '')).map(c => [c.name, c.attachedTo]), [['Royal Role', bears]]);
  await shot('230-roles');
  console.log('PASS 230: Monstrous Rage attaches a Monster Role; Royal Treatment\'s Royal Role replaces it.');

  // 231 — Greenbelt Guardian's exhaust from the card menu ("Exhaust — {3}{G}"):
  // three +1/+1 counters, and the spent item is disabled afterwards.
  await t.load({ battlefield: ['Greenbelt Guardian', ...Array(4).fill('Forest')], library: Array(8).fill('Plains') }, { phase: 'main1' });
  s = await t.raw();
  const guardian = s.playerBattlefield.find(c => c.name === 'Greenbelt Guardian').instanceId;
  await clickPermanent(guardian); await pressText('Exhaust');
  // A payment panel, if one opens, pays by its suggestion.
  await t.cdp.until(`const s=window.__chuckle.state;if((s.playerBattlefield.find(c=>c.instanceId===${JSON.stringify(guardian)})?.counters?.['+1/+1']||0)===3&&!s.stack.length)return true;const d=document.querySelector('[role=dialog]');if(d){const bs=[...d.querySelectorAll('button')],sug=bs.find(b=>b.textContent==='Suggest payment');if(sug&&!window.__sug231){window.__sug231=1;sug.click();return false;}const go=bs.find(b=>/^(Activate|Pay)/.test(b.textContent.trim())&&!b.disabled);if(go)go.click();}if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`, 30000, 'the exhaust resolves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.instanceId === guardian).counters['+1/+1'], 3);
  await clickPermanent(guardian);
  await t.cdp.until(`return !!document.querySelector('[data-cm-card-menu]');`, 5000, 'the card menu');
  await t.sleep(300);
  const spent = await t.cdp.evaluate(`const b=[...document.querySelectorAll('[data-cm-card-menu] button')].find(b=>b.textContent.includes('Exhaust'));return b?{disabled:b.disabled,text:b.textContent}:null;`);
  assert.ok(spent?.disabled, `the spent exhaust is disabled (${JSON.stringify(spent)})`);
  await shot('231-exhaust');
  console.log('PASS 231: Greenbelt Guardian\'s exhaust puts three counters on it once; the menu then disables it.');

  // 232 — Muraganda Raceway starts the player's engines (the scoreboard reads
  // "Speed 1"); the Grizzly Bears' combat damage to an opponent raises it to 2.
  await t.load({ battlefield: ['Muraganda Raceway', 'Grizzly Bears'], library: Array(8).fill('Plains') }, { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  await t.cdp.until(`return window.__chuckle.state.speed?.player?.level===1&&!!document.querySelector('[data-speed-seat=player][data-speed="1"]');`, 10000, 'speed 1 on the scoreboard');
  const lifeBefore = (await t.raw()).aiLife;
  await t.act("attack('Grizzly Bears','ai')");
  await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.speed?.player?.level===2)return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'combat damage raises the speed');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiLife, lifeBefore - 2);
  await t.cdp.until(`return !!document.querySelector('[data-speed-seat=player][data-speed="2"]');`, 5000, 'speed 2 on the scoreboard');
  await shot('232-speed');
  console.log('PASS 232: start your engines! reads speed 1; combat damage to an opponent raises it to 2 on the scoreboard.');

  // 233 — Tervigon cast for X = 5 (ravenous): it enters with five +1/+1
  // counters and its controller draws a card. Hopeful Initiate attacking
  // beside a Serra Angel trains: a +1/+1 counter.
  await t.load({ hand: ['Tervigon'], battlefield: Array(7).fill('Forest'), library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Tervigon')");
  await t.progress(`p?.kind==='manaPayment'`, 'the X payment');
  await t.act('payX(5)');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Tervigon')&&s.playerHand.length===1`, 'Tervigon resolves and draws');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Tervigon').counters['+1/+1'], 5);
  await shot('233-ravenous');
  await t.load({ battlefield: ['Hopeful Initiate', 'Serra Angel'], library: Array(8).fill('Plains') }, { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
  await t.act("attack('Hopeful Initiate','Serra Angel','ai')");
  await t.progress(`(s.playerBattlefield.find(c=>c.name==='Hopeful Initiate')?.counters?.['+1/+1']||0)===1&&!s.stack.length`, 'training resolves');
  s = await t.raw(); t.noFallback(s);
  console.log('PASS 233: Tervigon for X = 5 enters with five counters and draws; Hopeful Initiate trains beside a Serra Angel.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
