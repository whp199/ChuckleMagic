// Face-down creatures through the table (EDHREC cluster 209): the card menu's
// Cast face down and Turn face up, the face-down badge each seat may see, an
// AI seat's face-down cast and special action, and capture across both.
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster209';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'face-down-209-213', fixtures: ['edhrec-facedown-209'] });
const restore = async label => { const capture = await t.act(`capture(${JSON.stringify(label)})`); assert.deepEqual(await t.act(`load(${JSON.stringify(capture)})`), { ok: true }); };
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const text = () => t.cdp.evaluate('return document.body.innerText;');
const clickHand = name => t.cdp.evaluate(`const el=[...document.querySelectorAll('.hand-fan-card')].find(e=>e.textContent.includes(${JSON.stringify(name)}))?.querySelector('.mtg-card-container');if(!el)throw Error('no hand card');el.click();`);
const clickPermanent = id => t.cdp.evaluate(`const el=document.querySelector('[data-cm-card=${JSON.stringify(id)}] .mtg-card-container');if(!el)throw Error('no permanent');el.click();`);
const press = async prefix => {
  await t.cdp.until(`return !!document.querySelector('[data-cm-card-menu]');`, 5000, 'the card menu');
  await t.sleep(300);   // the menu swallows a click inside 250 ms of opening (0.7.5 U2)
  await t.cdp.evaluate(`const b=[...document.querySelectorAll('[data-cm-card-menu] button')].find(b=>b.id.startsWith(${JSON.stringify(prefix)}));if(!b)throw Error('no item ${prefix}');if(b.disabled)throw Error('disabled: '+b.textContent);b.click();`);
};
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

  // 209 — the human casts Exalted Angel face down from the menu, then turns it
  // face up; Secret Plans draws a card for it.
  await t.load({ hand: ['Exalted Angel'], battlefield: ['Secret Plans', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains'], library: Array(8).fill('Plains') }, { phase: 'main1' });
  await clickHand('Exalted Angel'); await press('btn-cast-face-down-');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.faceDown&&c.faceDownFront?.name==='Exalted Angel')`, 'the face-down spell resolves');
  let s = await t.raw(); t.noFallback(s);
  assert.ok(!s.logHistory.join('\n').includes('Exalted Angel'), 'the log never names the face-down card');
  assert.equal(s.playerBattlefield.filter(c => c.tapped).length, 3, 'three lands paid {3}');
  assert.ok((await text()).includes('Face down · Exalted Angel'), 'the controller sees what it is');
  await shot('209-face-down-own');
  await restore('face-down-own');
  s = await t.raw();
  const restored = s.playerBattlefield.find(c => c.faceDown);
  assert.equal(restored.faceDownFront.name, 'Exalted Angel');
  await clickPermanent(restored.instanceId); await press('btn-face-up-');
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Exalted Angel')`, 'turned face up and Secret Plans resolves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerHand.length, 1, 'Secret Plans drew a card');
  assert.equal(s.playerBattlefield.filter(c => c.tapped).length, 7, 'the morph cost {2}{W}{W} was paid');
  assert.ok(s.logHistory.some(l => /turns a face-down creature face up: it is "Exalted Angel"/.test(l)));
  console.log('PASS 209a: the menu casts Exalted Angel face down for {3}, hidden in the log; capture keeps it; Turn face up pays {2}{W}{W} and Secret Plans draws.');

  // 209 — an AI seat casts Ainok Survivalist face down: the human sees only a
  // face-down 2/2; it then turns face up (megamorph) and destroys Sol Ring.
  await t.load({ battlefield: ['Sol Ring'], library: Array(8).fill('Plains') },
    { activePlayer: 'ai2', priority: 'ai2', phase: 'main1', ai2: { hand: ['Ainok Survivalist'], battlefield: ['Island', 'Island', 'Island', 'Forest', 'Forest'], library: Array(8).fill('Island') } });
  s = await t.raw();
  const ainokId = s.ai2Hand[0].instanceId.replace(/^ai2_/, 'ai_');
  await t.act(`aiActions('ai2',[{type:'CAST_SPELL',cardId:${JSON.stringify(ainokId)},faceDown:true}])`);
  await t.progress(`!s.stack.length&&s.ai2Battlefield.some(c=>c.faceDown&&c.faceDownFront)`, 'the AI face-down spell resolves');
  s = await t.raw(); t.noFallback(s);
  const down = s.ai2Battlefield.find(c => c.faceDown);
  assert.ok(!(await text()).includes('Ainok Survivalist'), 'no seat but the AI sees Ainok Survivalist');
  assert.ok(!s.logHistory.join('\n').includes('Ainok Survivalist'));
  await t.cdp.evaluate(`document.querySelector('[data-cm-seat-lane="ai2"][data-cm-seat-rail]')?.click();`);
  await t.sleep(300); await shot('209-face-down-opponent');
  await restore('face-down-ai');
  await t.act(`aiActions('ai2',[{type:'TURN_FACE_UP',cardId:${JSON.stringify(down.instanceId.replace(/^ai2_/, 'ai_'))}}])`);
  await t.progress(`!s.stack.length&&s.ai2Battlefield.some(c=>c.name==='Ainok Survivalist')`, 'the AI turns it face up and its trigger resolves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.ai2Battlefield.find(c => c.name === 'Ainok Survivalist').counters['+1/+1'], 1, 'megamorph adds a +1/+1 counter');
  assert.ok(!s.playerBattlefield.some(c => c.name === 'Sol Ring'), 'the face-up trigger destroyed Sol Ring');
  console.log('PASS 209b: an AI seat casts face down unseen, turns it face up with TURN_FACE_UP (+1/+1 counter), and its trigger destroys an opponent\'s artifact.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
