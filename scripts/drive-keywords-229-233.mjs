// Keyword mechanics through the table (EDHREC clusters 229–233): loyalty X
// abilities, Role tokens, and the later clusters' flows.
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster229';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-229-233', fixtures: ['edhrec-loyaltyx-229', 'edhrec-roles-230'] });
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
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
