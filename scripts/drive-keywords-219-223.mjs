// Keyword mechanics through the table (EDHREC clusters 219–223): reconfigure's
// attach and unattach from the card menu, and the later clusters' flows.
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster219';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-219-223', fixtures: ['edhrec-reconfigure-219', 'edhrec-modular-220', 'edhrec-devour-221'] });
const restore = async label => { const capture = await t.act(`capture(${JSON.stringify(label)})`); assert.deepEqual(await t.act(`load(${JSON.stringify(capture)})`), { ok: true }); };
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const clickPermanent = id => t.cdp.evaluate(`const el=document.querySelector('[data-cm-card=${JSON.stringify(id)}] .mtg-card-container');if(!el)throw Error('no permanent');el.click();`);
const press = async domId => {
  await t.cdp.until(`return !!document.querySelector('[data-cm-card-menu]');`, 5000, 'the card menu');
  await t.sleep(300);   // the menu swallows a click inside 250 ms of opening (0.7.5 U2)
  await t.cdp.evaluate(`const b=document.getElementById(${JSON.stringify(domId)});if(!b)throw Error('no item ${domId}');if(b.disabled)throw Error('disabled: '+b.textContent);b.click();`);
};
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 219 — Lizard Blades' reconfigure from the card menu onto Grizzly Bears:
  // an Equipment that is not a creature, the Bears with double strike; the
  // capture keeps it; its unattach makes it a creature again.
  await t.load({ battlefield: ['Lizard Blades', 'Grizzly Bears', ...Array(4).fill('Mountain')], library: Array(8).fill('Plains') }, { phase: 'main1' });
  s = await t.raw();
  const blades = s.playerBattlefield.find(c => c.name === 'Lizard Blades').instanceId;
  await clickPermanent(blades); await press(`btn-activate-${blades}`);
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.find(c=>c.name==='Lizard Blades')?.attachedTo`, 'reconfigure attaches');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Lizard Blades').typeLine, 'Artifact — Equipment Lizard');
  await shot('219-reconfigured');
  await restore('reconfigured');
  // An attached Equipment sits under its host: fan the host's attachments out first.
  await t.cdp.evaluate(`const b=[...document.querySelectorAll('span[title]')].find(e=>e.title.startsWith('Lizard Blades —'));if(!b)throw Error('no attachment badge');b.click();`);
  const fanned = `[...document.querySelectorAll('[title]')].find(e=>e.title==='Lizard Blades (attached to Grizzly Bears)')?.querySelector('.mtg-card-container')`;
  await t.cdp.until(`return !!${fanned};`, 5000, 'the fanned Equipment');
  await t.cdp.evaluate(`${fanned}.click();`);
  await t.cdp.until(`return !!document.querySelector('[data-cm-card-menu]');`, 5000, 'the attached Equipment\'s menu');
  await shot('219-attached-menu');
  await press(`btn-activate-${blades}-1`);
  await t.progress(`!s.stack.length&&!p&&!s.playerBattlefield.find(c=>c.name==='Lizard Blades')?.attachedTo`, 'reconfigure unattaches');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Lizard Blades').typeLine, 'Artifact Creature — Equipment Lizard');
  assert.equal(s.playerBattlefield.filter(c => c.tapped).length, 4, 'paid {2} twice');
  console.log('PASS 219: the card menu reconfigures Lizard Blades onto Grizzly Bears (not a creature while attached; capture keeps it) and unattaches it into a creature again.');

  // 220 — Shock our own Arcbound Worker (two +1/+1 counters): its modular
  // trigger asks for an artifact creature and the Ornithopter gets both.
  await t.load({ hand: ['Shock'], battlefield: [{ name: 'Arcbound Worker', counters: { '+1/+1': 2 } }, 'Ornithopter', 'Mountain'], library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Shock')");
  await t.aimAt('Arcbound Worker', 'player');
  await t.progress(`s.playerGraveyard.some(c=>c.name==='Arcbound Worker')&&(p?.kind==='targeting'||!!window.__chuckleFlags?.targeting)`, 'the modular trigger asks for a target');
  await shot('220-modular-target');
  await t.act("target('Ornithopter','player')");
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Ornithopter')?.counters?.['+1/+1']||0)===2`, 'the counters move');
  s = await t.raw(); t.noFallback(s);
  console.log('PASS 220: a dying Arcbound Worker\'s modular trigger puts its two +1/+1 counters on the Ornithopter the player chose.');

  // 221 — Mycoloth's devour: the as-enters choice lists the player's
  // creatures; devouring Grizzly Bears and Llanowar Elves gives four counters.
  await t.load({ hand: ['Mycoloth'], battlefield: ['Grizzly Bears', 'Llanowar Elves', ...Array(5).fill('Forest')], library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Mycoloth')");
  await t.progress(`s.pendingAsEntersChoice?.kind==='devour'`, 'the devour choice');
  await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>/^Devour/.test(b.textContent.trim()));`, 5000, 'the Devour button');
  for (const name of ['Grizzly Bears', 'Llanowar Elves'])
    await t.cdp.evaluate(`const b=[...document.querySelectorAll('button[aria-pressed]')].find(b=>b.textContent.trim()===${JSON.stringify(name)});if(!b)throw Error('no option ${name}');b.click();`);
  await t.sleep(200);
  await shot('221-devour-choice');
  await t.cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>/^Devour/.test(b.textContent.trim())).click();`);
  await t.progress(`!s.stack.length&&!p&&!s.pendingAsEntersChoice&&s.playerBattlefield.some(c=>c.name==='Mycoloth')`, 'Mycoloth enters');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Mycoloth').counters['+1/+1'], 4);
  assert.deepEqual(s.playerGraveyard.map(c => c.name).sort(), ['Grizzly Bears', 'Llanowar Elves']);
  console.log('PASS 221: Mycoloth\'s devour choice sacrifices the two creatures the player picked and it enters with four +1/+1 counters.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
