// The top-3,000 dead rows through the table (EDHREC clusters 279–283).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster279';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-279-283', fixtures: ['edhrec-prevention-279', 'edhrec-granted-280', 'edhrec-rooms-281', 'edhrec-self-refs-282', 'edhrec-free-casts-283'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const tiles = async ids => { for (const id of ids) await t.cdp.evaluate(`document.getElementById(${JSON.stringify('cost-pick-' + id)}).click();`); };
const confirm = async () => { await t.cdp.until("const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;", 5000, 'the confirm'); await t.cdp.evaluate("document.getElementById('btn-cost-confirm').click();"); };
const idOf = (state, zone, name) => state[zone].find(c => c.name === name)?.instanceId;
// Passes priority (and steps on) for the human until `condition` holds.
const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 279a — the AI's Lightning Bolt at the human; the human answers with
  // Deflecting Palm, chooses the Bolt as the source, and the AI takes the 3.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Deflecting Palm'], battlefield: ['Mountain', 'Plains'], library: Array(8).fill('Island') },
    { phase: 'main1', activePlayer: 'ai', priority: 'ai', ai: { ...t.base.ai, hand: ['Lightning Bolt'], mana: { R: 1 }, battlefield: [], library: Array(8).fill('Mountain') } });
  s = await t.raw();
  await t.act(`aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(s.aiHand[0].instanceId)},targetCardId:'player'}])`);
  await t.cdp.until(`const s=window.__chuckle.state;return s.stack.some(i=>i.card.name==='Lightning Bolt')&&s.priorityPlayer==='player';`, 15000, 'priority with the Bolt on the stack');
  await t.act("cast('Deflecting Palm')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='chosenSourceShield'`, 'the source choice');
  s = await t.raw();
  const boltId = s.stack.find(i => i.card.name === 'Lightning Bolt').card.instanceId;
  await tiles([boltId]);
  await shot('279-palm');
  await confirm();
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.aiLife===37`, 'the Bolt turned back');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerLife, 40, 'the human takes nothing');
  console.log('PASS 279a: Deflecting Palm — the human chooses the AI\'s Lightning Bolt; its 3 damage is prevented and dealt to the AI.');

  // 279b — Vigor on the human's board: the AI's Lightning Bolt at the human's
  // Grizzly Bears becomes three +1/+1 counters.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Vigor', 'Grizzly Bears'], library: Array(8).fill('Island') },
    { phase: 'main1', activePlayer: 'ai', priority: 'ai', ai: { ...t.base.ai, hand: ['Lightning Bolt'], mana: { R: 1 }, battlefield: [], library: Array(8).fill('Mountain') } });
  s = await t.raw();
  await t.act(`aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(s.aiHand[0].instanceId)},targetCardId:${JSON.stringify(idOf(s, 'playerBattlefield', 'Grizzly Bears'))}}])`);
  await t.progress(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.counters?.['+1/+1']||0)===3`, 'the counters');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Grizzly Bears').damageMarked || 0, 0, 'no damage marked');
  console.log('PASS 279b: Vigor — the AI\'s Lightning Bolt at the Grizzly Bears becomes three +1/+1 counters.');

  // 280a — Hunter's Insight on the human's Craw Wurm: its unblocked attack on
  // AI2 deals 6, and the human draws six.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Hunter's Insight"], battlefield: ['Craw Wurm', 'Forest', 'Forest', 'Forest'], library: Array(12).fill('Island') }, { phase: 'main1' });
  await t.act(`cast(${JSON.stringify("Hunter's Insight")})`);
  await t.aimAt('Craw Wurm', 'player');
  await walk(`!s.stack.length&&!p&&(s.playerBattlefield.find(c=>c.name==='Craw Wurm')?.rulesText||'').includes('draw that many cards')`, 'the granted trigger');
  const handBefore = (await t.raw()).playerHand.length;
  await walk(`s.currentPhase==='declareAttackers'`, 'declare attackers');
  await t.act("attack('Craw Wurm','ai2')");
  await t.act('holdAi(false)');
  await walk(`s.currentPhase==='main2'&&!s.stack.length`, 'combat over', 45000);
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.ai2Life, 34, 'six to AI2');
  assert.equal(s.playerHand.length, handBefore + 6, 'six drawn');
  console.log("PASS 280a: Hunter's Insight — the Craw Wurm's 6 combat damage to AI2 draws the human six cards.");

  // 281a — a Room: the human casts Unholy Annex, then unlocks Ritual Chamber
  // from the Room's card menu; its unlock trigger makes the 6/6 Demon.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Unholy Annex // Ritual Chamber'], battlefield: Array(8).fill('Swamp'), library: Array(8).fill('Island') }, { phase: 'main1' });
  await t.act(`cast(${JSON.stringify('Unholy Annex // Ritual Chamber')}, 0)`);
  await walk(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Unholy Annex')`, 'the Room on the battlefield');
  s = await t.raw();
  const roomId = idOf(s, 'playerBattlefield', 'Unholy Annex');
  assert.deepEqual(s.playerBattlefield.find(c => c.instanceId === roomId).roomUnlocked, [0], 'only the cast door is unlocked');
  assert.ok(await t.cdp.evaluate(`return !!document.querySelector('[data-cm-card=${JSON.stringify(roomId)}] [data-locked-doors="1"]');`), 'the locked-door badge');
  await t.cdp.evaluate(`document.querySelector('[data-cm-card=${JSON.stringify(roomId)}] .mtg-card-container').click();`);
  await t.cdp.until(`const b=document.getElementById(${JSON.stringify(`btn-unlock-${roomId}-1`)});return !!b&&!b.disabled;`, 5000, 'the Unlock Ritual Chamber item');
  await shot('281-unlock-menu');
  await t.sleep(400); // the menu swallows a click inside 250 ms of opening
  await t.cdp.evaluate(`document.getElementById(${JSON.stringify(`btn-unlock-${roomId}-1`)}).click();`);
  await walk(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&/Demon/.test(c.name))`, 'the Demon');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.playerBattlefield.find(c => c.instanceId === roomId).roomUnlocked, [0, 1], 'both doors unlocked');
  assert.equal(s.playerBattlefield.filter(c => /Swamp/.test(c.name) && c.tapped).length, 8, 'eight mana paid');
  assert.ok(s.logHistory.some(l => /\[Unlock\] .* pays \{3\}\{B\}\{B\} to unlock "Ritual Chamber"/.test(l)), 'the unlock is logged');
  console.log('PASS 281a: Rooms — the human casts Unholy Annex, unlocks Ritual Chamber from the card menu for {3}{B}{B}, and its unlock trigger makes a 6/6 Demon.');

  // 282a — Tyvar, the Pummeler: the human taps another creature (the Grizzly
  // Bears, picked in the cost modal) for "Tyvar gains indestructible until
  // end of turn. Tap it."
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Tyvar, the Pummeler', 'Grizzly Bears', 'Llanowar Elves'], library: Array(8).fill('Island') }, { phase: 'main1' });
  s = await t.raw();
  const tyvarId = idOf(s, 'playerBattlefield', 'Tyvar, the Pummeler'), bearsId = idOf(s, 'playerBattlefield', 'Grizzly Bears');
  await t.cdp.evaluate(`document.querySelector('[data-cm-card=${JSON.stringify(tyvarId)}] .mtg-card-container').click();`);
  await t.cdp.until(`const b=document.getElementById(${JSON.stringify(`btn-activate-${tyvarId}`)});return !!b&&!b.disabled;`, 5000, "Tyvar's ability");
  await t.sleep(400); // the menu swallows a click inside 250 ms of opening
  await t.cdp.evaluate(`document.getElementById(${JSON.stringify(`btn-activate-${tyvarId}`)}).click();`);
  await t.cdp.until(`return !!document.getElementById(${JSON.stringify('cost-pick-' + bearsId)});`, 5000, 'the creature to tap');
  await tiles([bearsId]);
  await shot('282-tyvar-cost');
  await confirm();
  await walk(`!s.stack.length&&!p&&!!s.playerBattlefield.find(c=>c.name==='Tyvar, the Pummeler')?.tapped`, 'Tyvar tapped');
  s = await t.raw(); t.noFallback(s);
  assert.ok((s.playerBattlefield.find(c => c.instanceId === tyvarId).tempGrants || []).includes('indestructible'), 'indestructible until end of turn');
  assert.equal(s.playerBattlefield.find(c => c.instanceId === bearsId).tapped, true, 'the Bears paid');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Llanowar Elves').tapped, false, 'the Elves did not');
  console.log('PASS 282a: Tyvar, the Pummeler — the human taps the Grizzly Bears for its cost; Tyvar gains indestructible and taps itself.');

  // 283a — As Foretold with three time counters: the human casts Divination,
  // is asked, and casts it without paying its mana cost; the Grizzly Bears
  // after it pay their mana, unasked.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Divination', 'Grizzly Bears'], battlefield: [{ name: 'As Foretold', counters: { time: 3 } }, 'Forest', 'Forest'], library: Array(8).fill('Island') }, { phase: 'main1' });
  await t.act("cast('Divination')");
  await t.cdp.until("return !!document.getElementById('btn-once-free');", 5000, 'the once-free question');
  await shot('283-once-free');
  await t.cdp.evaluate("document.getElementById('btn-once-free').click();");
  await walk(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Divination')`, 'Divination resolved');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerHand.length, 3, 'Divination drew two beside the Bears');
  assert.equal(s.playerBattlefield.filter(c => c.name === 'Forest' && c.tapped).length, 0, 'no mana paid');
  await t.act("cast('Grizzly Bears')");
  await walk(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')`, 'the Bears');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.filter(c => c.name === 'Forest' && c.tapped).length, 2, 'the Bears paid {1}{G}');
  console.log('PASS 283a: As Foretold — the human is asked and casts Divination free; the Grizzly Bears then pay their mana.');
} finally { await t.close(); }
