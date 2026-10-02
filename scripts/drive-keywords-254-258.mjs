// Keyword mechanics through the table (EDHREC clusters 254–258): afterlife,
// surge and spectacle; converge and ingest; clash; and the later clusters'
// flows.
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster254';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-254-258', fixtures: ['edhrec-afterlife-surge-254', 'edhrec-converge-ingest-255', 'edhrec-clash-256', 'edhrec-escalate-tribute-257', 'edhrec-awaken-258'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 254 — surge: after Opt, the cast dialog offers Surge {1}{R} for Reckless
  // Bushwhacker; it enters surged and pumps the other creature with haste.
  await t.load({ hand: ['Opt', 'Reckless Bushwhacker'], battlefield: ['Island', 'Mountain', 'Mountain', 'Grizzly Bears'], library: Array(8).fill('Island') }, { phase: 'main1' });
  await t.act("cast('Opt')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='lookOrder'`, "Opt's scry");
  await t.cdp.until("const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;", 5000, 'the scry confirm');
  await t.cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.playerGraveyard.some(c=>c.name==='Opt')`, 'Opt resolves');
  await t.act("cast('Reckless Bushwhacker')");
  await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>b.textContent.trim().startsWith('Surge'));`, 10000, 'the surge choice');
  await shot('254-surge-choice');
  await t.cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith('Surge')).click();`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Reckless Bushwhacker')`, 'the Bushwhacker resolves');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerBattlefield.find(c => c.name === 'Reckless Bushwhacker')?.surged, 'cast by surge');
  assert.equal(s.playerBattlefield.filter(c => /Mountain/.test(c.name) && c.tapped).length, 2, 'paid {1}{R} with the two Mountains');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Grizzly Bears')?.tempPower, 1, 'the Bears got +1/+0');
  console.log('PASS 254: after Opt, Reckless Bushwhacker is cast for its surge cost from the cast dialog and pumps the Grizzly Bears.');

  // 255 — converge: Painful Truths paid with white, blue and black mana draws
  // three cards and loses 3 life.
  await t.load({ hand: ['Painful Truths'], battlefield: ['Plains', 'Island', 'Swamp'], library: Array(8).fill('Island') }, { phase: 'main1' });
  s = await t.raw();
  const life = s.playerLife, handSize = s.playerHand.length;
  await t.act("cast('Painful Truths')");
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Painful Truths')`, 'Painful Truths resolves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerHand.length, handSize - 1 + 3, 'three cards for three colors');
  assert.equal(life - s.playerLife, 3, 'and 3 life');
  console.log('PASS 255: Painful Truths paid with three colors draws three cards and loses 3 life.');

  // 256 — clash: Research the Deep draws, then clashes with the next seat;
  // the player's Shivan Dragon beats the AI's Island, the player puts the
  // Dragon on the bottom from the Clash choice, and the spell returns to hand.
  await t.load({ hand: ['Research the Deep'], battlefield: ['Island', 'Island'], library: ['Island', 'Shivan Dragon', ...Array(6).fill('Island')] },
    { phase: 'main1', ai: { ...t.base.ai, library: Array(8).fill('Island') } });
  await t.act("cast('Research the Deep')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='clash'`, 'the clash choice');
  await shot('256-clash-choice');
  s = await t.raw();
  assert.match(s.pendingResolutionChoice.choiceNote, /Clash: keep "Shivan Dragon" on top/);
  await t.cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Put it on the bottom')).click();`);
  await t.cdp.until("return [...document.querySelectorAll('button')].some(b=>/^Resolve/.test(b.textContent)&&!b.disabled);", 5000, 'the clash answer');
  await t.cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/^Resolve/.test(b.textContent)&&!b.disabled).click();");
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice`, 'Research the Deep resolves');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerHand.some(c => c.name === 'Research the Deep'), 'returned to hand on the win');
  assert.equal(s.playerLibrary.at(-1)?.name, 'Shivan Dragon', 'the Dragon went to the bottom');
  console.log('PASS 256: Research the Deep clashes, wins with Shivan Dragon (bottomed from the Clash choice) and returns to its owner\'s hand.');

  // 257a — escalate: Collective Defiance with its second and third modes,
  // {1}{R}{R} plus the {1} escalate: 4 damage to the AI's creature and 3 to
  // the opponent the player picks.
  await t.load({ hand: ['Collective Defiance'], battlefield: Array(4).fill('Mountain'), library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'], library: Array(8).fill('Island') } });
  s = await t.raw();
  const ai2Life = s.ai2Life;
  await t.act("cast('Collective Defiance')");
  await t.progress(`p?.kind==='castModalChoice'`, 'the mode chooser');
  assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Escalate: .* more for each mode beyond the first/, 'the chooser says what escalate costs');
  await t.act('chooseModes(1,2)');
  await t.progress(`p?.kind==='targeting'||p?.kind==='zoneTarget'`, 'the creature mode asks for its target');
  await t.act(`${(await t.prompt()).kind === 'zoneTarget' ? "zoneTarget('Grizzly Bears','ai')" : "target('Grizzly Bears','ai')"}`);
  await t.progress(`p?.kind==='zoneTarget'||p?.kind==='targeting'||s.stack.some(i=>i.card.name==='Collective Defiance')`, 'the opponent mode asks for its target');
  if (!(await t.raw()).stack.some(i => i.card.name === 'Collective Defiance')) await t.act("zoneTarget('AI2')");
  await t.progress(`s.stack.some(i=>i.card.name==='Collective Defiance')||s.playerGraveyard.some(c=>c.name==='Collective Defiance')`, 'Collective Defiance is cast');
  s = await t.raw();
  assert.equal(s.playerBattlefield.filter(c => c.tapped).length, 4, '{1}{R}{R} and the {1} escalate: four Mountains');
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Collective Defiance')`, 'Collective Defiance resolves');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.aiGraveyard.some(c => c.name === 'Grizzly Bears'), 'the creature took 4');
  assert.equal(ai2Life - s.ai2Life, 3, 'the opponent took 3');
  console.log('PASS 257a: Collective Defiance with two modes pays its escalate, kills the Grizzly Bears and deals 3 damage to the chosen opponent.');

  // 257b — tribute: the player names the opponent for Pharagax Giant's
  // tribute; that engine seat pays it rather than take 5 damage.
  await t.load({ hand: ['Pharagax Giant'], battlefield: Array(5).fill('Mountain'), library: Array(8).fill('Island') }, { phase: 'main1' });
  await t.act("cast('Pharagax Giant')");
  await t.progress(`!!s.pendingAsEntersChoice?.tributeOpponents`, 'the tribute opponent choice');
  await shot('257-tribute-choice');
  await t.cdp.evaluate(`[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent.trim()==='Jace').click();`);
  await t.cdp.until("return [...document.querySelectorAll('button')].some(b=>/^Resolve/.test(b.textContent)&&!b.disabled);", 5000, 'the tribute answer');
  await t.cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/^Resolve/.test(b.textContent)&&!b.disabled).click();");
  await t.progress(`!s.stack.length&&!p&&!s.pendingAsEntersChoice&&s.playerBattlefield.some(c=>c.name==='Pharagax Giant')`, 'the Giant enters');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Pharagax Giant')?.counters?.['+1/+1'], 2, 'two tribute counters');
  assert.ok(s.logHistory.some(l => /\[Tribute\] "Pharagax Giant": AI2 pays the tribute/.test(l)), 'the chosen seat paid');
  assert.deepEqual(['ai', 'ai2', 'ai3'].map(seat => s[seat + 'Life']), [40, 40, 40], 'no 5 damage');
  console.log('PASS 257b: the player names Jace for Pharagax Giant\'s tribute; that seat pays two counters rather than take 5 damage.');

  // 258 — awaken: Coastal Discovery cast for its awaken cost from the cast
  // dialog; the player picks the Forest, the spell draws two cards and the
  // Forest becomes a 4/4 Elemental creature with haste that's still a land.
  await t.load({ hand: ['Coastal Discovery'], battlefield: ['Forest', ...Array(6).fill('Island')], library: Array(8).fill('Island') }, { phase: 'main1' });
  s = await t.raw();
  const handBefore = s.playerHand.length;
  await t.act("cast('Coastal Discovery')");
  await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>b.textContent.trim().startsWith('Awaken'));`, 10000, 'the awaken choice');
  await shot('258-awaken-choice');
  await t.cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith('Awaken')).click();`);
  await t.progress(`p?.kind==='castCost'&&p.mode==='awaken'`, 'the awaken land');
  s = await t.raw();
  await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(s.playerBattlefield.find(c => c.name === 'Forest').instanceId)}).click();`);
  await t.cdp.evaluate(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled)b.click();`);
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Coastal Discovery')`, 'Coastal Discovery resolves');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerHand.length, handBefore - 1 + 2, 'two cards drawn');
  const forest = s.playerBattlefield.find(c => c.name === 'Forest');
  assert.match(forest.typeLine, /Land Creature .*Elemental/, 'an Elemental land creature');
  assert.equal(forest.counters?.['+1/+1'], 4, 'four counters');
  assert.ok(!forest.tapped, 'the six Islands paid; the Forest is spared to attack');
  assert.ok(s.logHistory.some(l => /PLAYER casts "Coastal Discovery" onto the Stack \[Awaken\]/.test(l)), 'cast for its awaken cost');
  await shot('258-awaken');
  console.log('PASS 258: Coastal Discovery is cast for its awaken cost from the cast dialog; it draws two and the chosen Forest becomes a 4/4 Elemental with haste.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
