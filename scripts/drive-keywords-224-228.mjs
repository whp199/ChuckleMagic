// Keyword mechanics through the table (EDHREC clusters 224–228): job select's
// Hero, backup, level up, bargain, and Lava Coil's exile instead of dying.
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster224';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-224-228', fixtures: ['edhrec-jobselect-224', 'edhrec-backup-225', 'edhrec-levelup-226', 'edhrec-bargain-227', 'edhrec-dieexile-228'] });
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

  // 224 — Samurai's Katana cast from the hand: job select makes a 1/1 Hero
  // and attaches it — a 3/3 trample haste Samurai Hero.
  await t.load({ hand: ["Samurai's Katana"], battlefield: [...Array(3).fill('Mountain')], library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act(`cast("Samurai's Katana")`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken)&&s.playerBattlefield.find(c=>c.name==="Samurai's Katana")?.attachedTo`, 'the Hero wears the Katana');
  s = await t.raw(); t.noFallback(s);
  const hero = s.playerBattlefield.find(c => c.isToken);
  assert.equal(s.playerBattlefield.find(c => c.name === "Samurai's Katana").attachedTo, hero.instanceId);
  await shot('224-job-select');
  console.log("PASS 224: Samurai's Katana's job select creates a Hero token and equips it.");

  // 225 — Boon-Bringer Valkyrie's backup aimed at Grizzly Bears: a counter,
  // and flying, first strike and lifelink until end of turn.
  await t.load({ hand: ['Boon-Bringer Valkyrie'], battlefield: ['Grizzly Bears', ...Array(5).fill('Plains')], library: Array(8).fill('Plains') }, { phase: 'main1' });
  await t.act("cast('Boon-Bringer Valkyrie')");
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.counters?.['+1/+1']||0)===1`, 'backup resolves');
  s = await t.raw(); t.noFallback(s);
  const bears = s.playerBattlefield.find(c => c.name === 'Grizzly Bears');
  assert.ok(bears.flying && bears['first strike'] && bears.lifelink, 'the Bears gained the Valkyrie\'s keywords');
  await shot('225-backup');
  console.log('PASS 225: Boon-Bringer Valkyrie backs up the Grizzly Bears with a counter and its flying, first strike and lifelink.');

  // 226 — Student of Warfare levelled twice from the card menu: a 3/3 with
  // first strike at level 2.
  await t.load({ battlefield: ['Student of Warfare', 'Plains', 'Plains'], library: Array(8).fill('Plains') }, { phase: 'main1' });
  s = await t.raw();
  const student = s.playerBattlefield.find(c => c.name === 'Student of Warfare').instanceId;
  for (let i = 0; i < 2; i++) {
    await clickPermanent(student); await press(`btn-activate-${student}`);
    await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.instanceId===${JSON.stringify(student)})?.counters?.level||0)===${i + 1}`, `level ${i + 1}`);
  }
  s = await t.raw(); t.noFallback(s);
  await shot('226-level-up');
  console.log('PASS 226: Student of Warfare levels up twice from the card menu.');

  // 227 — Candy Grapple aimed at a 4/4, then bargained away a Sol Ring (chosen
  // in the additional-cost modal, then picked): -5/-5 kills the 4/4 the
  // printed -3/-3 would not.
  await t.load({ hand: ['Candy Grapple'], battlefield: ['Sol Ring', 'Swamp', 'Swamp'], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: [{ name: 'Grizzly Bears', counters: { '+1/+1': 2 } }] } });
  await t.act("cast('Candy Grapple')");
  await t.aimAt('Grizzly Bears');
  await t.progress(`p?.kind==='castCost'&&p.mode==='alternative'`, 'the bargain question');
  assert.deepEqual((await t.prompt()).options.map(o => o.label), ['Bargain — sacrifice an artifact, enchantment, or token', "Don't bargain"]);
  await t.cdp.evaluate(`document.querySelector('[data-additional-cost-option="0"]').click();`);
  await t.progress(`p?.kind==='castCost'&&p.mode!=='alternative'`, 'the sacrifice pick');
  s = await t.raw();
  await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(s.playerBattlefield.find(c => c.name === 'Sol Ring').instanceId)}).click();`);
  await t.cdp.evaluate(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled)b.click();`);
  await t.progress(`!s.stack.length&&!p&&!s.aiBattlefield.some(c=>c.name==='Grizzly Bears')`, 'the bargained Grapple kills the 4/4');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.playerBattlefield.some(c => c.name === 'Sol Ring'), 'the Sol Ring was bargained away');
  await shot('227-bargain');
  console.log('PASS 227: Candy Grapple bargained away a Sol Ring kills a 4/4 with -5/-5.');

  // 228 — Lava Coil at the AI's Grizzly Bears: it would die, and is exiled instead.
  await t.load({ hand: ['Lava Coil'], battlefield: ['Mountain', 'Mountain'], library: Array(8).fill('Plains') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'] } });
  await t.act("cast('Lava Coil')");
  await t.aimAt('Grizzly Bears');
  await t.progress(`!s.stack.length&&!p&&!s.aiBattlefield.some(c=>c.name==='Grizzly Bears')`, 'Lava Coil resolves');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.aiExile.some(c => c.name === 'Grizzly Bears') && !s.aiGraveyard.some(c => c.name === 'Grizzly Bears'), 'the Bears were exiled, not put into the graveyard');
  await shot('228-lava-coil');
  console.log('PASS 228: Lava Coil exiles the Grizzly Bears it kills.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
