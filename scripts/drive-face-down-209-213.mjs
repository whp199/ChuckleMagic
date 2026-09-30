// Face-down creatures through the table (EDHREC clusters 209–210): the card
// menu's Cast face down and Turn face up, the face-down badge each seat may
// see, an AI seat's face-down cast and special action, manifest for another
// seat, the human's manifest dread choice, madness through a real discard,
// foretell from the menu and a foretold cast, plot and a plotted free cast,
// and capture across all of them.
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster209';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'face-down-209-213', fixtures: ['edhrec-facedown-209', 'edhrec-manifest-210', 'edhrec-madness-211', 'edhrec-foretell-212', 'edhrec-plot-213'] });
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

  // 210 — Reality Shift exiles an opponent's creature and that player manifests
  // their top card (hidden from the human); the human's Unsettling Twins
  // manifests dread through the card choice, and Kadena draws for it.
  await t.load({ hand: ['Reality Shift', 'Unsettling Twins'], battlefield: ['Kadena, Slinking Sorcerer', ...Array(7).fill('Plains'), 'Island', 'Island'],
    library: ['Forest', 'Exalted Angel', ...Array(6).fill('Plains')] },
  { phase: 'main1', ai2: { battlefield: ['Grizzly Bears'], library: ['Exalted Angel', ...Array(6).fill('Island')] } });
  await t.act("cast('Reality Shift')"); await t.aimAt('Grizzly Bears', 'ai2');
  await t.progress(`!s.stack.length&&!p&&s.ai2Battlefield.some(c=>c.faceDown&&c.faceDownFront)`, 'Reality Shift resolves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.ai2Exile[0].name, 'Grizzly Bears');
  assert.ok(!(await text()).includes('Exalted Angel'), 'the manifested card stays hidden from the human');
  assert.equal(s.playerHand.length, 1, 'Kadena does not draw for another seat\'s face-down creature');
  await t.act("cast('Unsettling Twins')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='manifestDread'`, 'the manifest dread choice');
  await restore('manifest-dread-choice'); await shot('210-manifest-dread');
  s = await t.raw();
  const angelId = s.pendingResolutionChoice.cards.find(c => c.name === 'Exalted Angel').instanceId;
  await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(angelId)}).click();`);
  await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.faceDown&&c.faceDownFront?.name==='Exalted Angel')`, 'manifested and Kadena resolves');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerGraveyard.map(c => c.name).sort(), ['Forest', 'Reality Shift']);
  assert.equal(s.playerHand.length, 1, 'Kadena drew for the face-down creature');
  console.log('PASS 210: Reality Shift manifests for its controller unseen; manifest dread asks the human (restored mid-choice); Kadena draws for the face-down creature.');

  // 211 — Faithless Looting discards Fiery Temper; madness exiles it and the
  // human casts it for {R} from the cast window, at an opponent's creature.
  await t.load({ hand: ['Faithless Looting', 'Fiery Temper'], battlefield: ['Mountain', 'Mountain'], library: ['Mountain', 'Mountain', ...Array(6).fill('Plains')] },
    { phase: 'main1', ai2: { battlefield: ['Craterhoof Behemoth'], library: Array(6).fill('Island') } });
  await t.act("cast('Faithless Looting')");
  await t.progress('!!s.pendingDiscardRequest', 'the discard choice');
  await t.act("discard('Fiery Temper','Mountain')");
  await t.progress(`!!s.pendingResolutionCast&&p?.kind==='resolutionCast'`, 'the madness cast window');
  s = await t.raw();
  assert.equal(s.playerExile[0].name, 'Fiery Temper');
  await restore('madness-window'); await shot('211-madness-window');
  assert.ok((await text()).includes('Cast Fiery Temper for {R}'));
  await t.act('chooseModes(0)');
  await t.aimAt('Craterhoof Behemoth', 'ai2');
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Fiery Temper')`, 'Fiery Temper resolves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.ai2Battlefield.find(c => c.name === 'Craterhoof Behemoth').damageMarked, 3);
  assert.equal(s.playerBattlefield.filter(c => c.tapped).length, 2, 'Looting and madness each paid {R}');
  console.log('PASS 211: a discarded Fiery Temper is exiled by madness; the restored cast window casts it for {R} at an opponent\'s creature.');

  // 212 — Foretell Doomskar from the card menu: {2}, face down in exile and
  // hidden from the log; not castable this turn. A later turn's foretold
  // Doomskar is cast from the ghost hand for {1}{W}{W}.
  await t.load({ hand: ['Doomskar'], battlefield: ['Plains', 'Plains', 'Plains'], library: Array(8).fill('Plains') }, { phase: 'main1' });
  await clickHand('Doomskar'); await press('btn-foretell-');
  await t.progress(`s.playerExile.length===1&&!s.playerHand.length`, 'foretold');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerExile[0].faceDown, true);
  assert.equal(s.playerBattlefield.filter(c => c.tapped).length, 2, 'foretell paid {2}');
  assert.ok(!s.logHistory.join('\n').includes('Doomskar'), 'the log never names the foretold card');
  await restore('foretold');
  s = await t.raw();
  assert.ok(!(await t.cdp.evaluate(`return !!document.querySelector('.hand-fan-card')&&document.querySelector('.hand-fan-card').textContent.includes('Doomskar');`)), 'not castable this turn');
  await t.load({ battlefield: ['Plains', 'Plains', 'Plains', 'Grizzly Bears'],
    exile: [{ name: 'Doomskar', faceDown: true, castPermission: { by: 'player', free: false, foretell: '{1}{W}{W}', notBeforeTurn: 0, sourceName: 'Foretell' } }],
    library: Array(8).fill('Plains') }, { phase: 'main1', ai2: { battlefield: ['Craterhoof Behemoth'], library: Array(6).fill('Island') } });
  await t.cdp.until(`return [...document.querySelectorAll('.hand-fan-card')].some(e=>e.textContent.includes('Doomskar'));`, 5000, 'the foretold card in the ghost hand');
  await shot('212-foretold-ghost');
  await t.act("cast('Doomskar')");
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Doomskar')`, 'Doomskar resolves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.ai2Battlefield.length, 0, 'the wipe destroyed the opponent\'s creature');
  assert.equal(s.playerBattlefield.filter(c => c.tapped).length, 3, 'paid the foretell cost {1}{W}{W}');
  console.log('PASS 212: the menu foretells Doomskar for {2}, face down and unnamed; a later turn casts it from the ghost hand for {1}{W}{W}.');

  // 213 — Plot Railway Brawler from the card menu for {3}{G} (face up, at
  // sorcery speed); on a later turn the plotted Brawler is cast free.
  await t.load({ hand: ['Railway Brawler'], battlefield: ['Forest', 'Forest', 'Forest', 'Forest'], library: Array(8).fill('Forest') }, { phase: 'main1' });
  await clickHand('Railway Brawler'); await press('btn-plot-');
  await t.progress(`s.playerExile.length===1&&!s.playerHand.length`, 'plotted');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerExile[0].castPermission.plotted, true);
  assert.equal(s.playerBattlefield.filter(c => c.tapped).length, 4, 'plot paid {3}{G}');
  await restore('plotted');
  await t.load({ battlefield: ['Forest'], exile: [{ name: 'Railway Brawler', castPermission: { by: 'player', free: true, plotted: true, sorceryOnly: true, notBeforeTurn: 0, sourceName: 'Plot' } }],
    library: Array(8).fill('Forest') }, { phase: 'main1' });
  await t.cdp.until(`return [...document.querySelectorAll('.hand-fan-card')].some(e=>e.textContent.includes('Railway Brawler'));`, 5000, 'the plotted card in the ghost hand');
  await shot('213-plotted-ghost');
  await t.act("cast('Railway Brawler')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Railway Brawler')`, 'the plotted Brawler resolves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.filter(c => c.tapped).length, 0, 'cast without paying its mana cost');
  console.log('PASS 213: the menu plots Railway Brawler for {3}{G}; on a later turn it is cast from the ghost hand without paying its mana cost.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
