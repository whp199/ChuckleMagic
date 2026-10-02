// Keyword mechanics through the table (EDHREC clusters 259–263): assist and
// cipher, and the later clusters' flows.
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster259';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-259-263', fixtures: ['edhrec-assist-cipher-259', 'edhrec-living-metal-260', 'edhrec-graveyard-permissions-261', 'edhrec-mana-and-top-permissions-262', 'edhrec-attach-and-will-263'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 259 — cipher: Last Thoughts draws a card, then the player encodes it on
  // the Grizzly Bears from the Cipher choice; the card waits in exile.
  await t.load({ hand: ['Last Thoughts'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Grizzly Bears'], library: Array(8).fill('Island') }, { phase: 'main1' });
  s = await t.raw();
  const handBefore = s.playerHand.length;
  await t.act("cast('Last Thoughts')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='cipherEncode'`, 'the cipher choice');
  await shot('259-cipher-choice');
  s = await t.raw();
  await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(s.playerBattlefield.find(c => c.name === 'Grizzly Bears').instanceId)}).click();`);
  await t.cdp.until("const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;", 5000, 'the cipher confirm');
  await t.cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.playerExile.some(c=>c.name==='Last Thoughts')`, 'Last Thoughts is encoded');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerHand.length, handBefore - 1 + 1, 'one card drawn');
  const encoded = s.playerExile.find(c => c.name === 'Last Thoughts');
  assert.equal(encoded.encodedOn?.name, 'Grizzly Bears', 'encoded on the Bears');
  assert.ok(!s.playerGraveyard.some(c => c.name === 'Last Thoughts'), 'not in the graveyard');
  console.log('PASS 259: Last Thoughts draws a card and is encoded on the Grizzly Bears from the Cipher choice.');

  // 260 — More Than Meets the Eye: Starscream cast converted from the cast
  // dialog for {2}{B}; its Vehicle face enters, a creature on the player's turn.
  const starscream = 'Starscream, Power Hungry // Starscream, Seeker Leader';
  await t.load({ hand: [starscream], battlefield: ['Swamp', 'Swamp', 'Swamp'], library: Array(8).fill('Island') }, { phase: 'main1' });
  await t.act(`cast(${JSON.stringify(starscream)})`);
  await t.cdp.until(`return [...document.querySelectorAll('button')].some(b=>b.textContent.trim().startsWith('More Than Meets the Eye'));`, 10000, 'the converted cast choice');
  await shot('260-converted-choice');
  await t.cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith('More Than Meets the Eye')).click();`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Starscream, Seeker Leader')`, 'Starscream resolves converted');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.playerBattlefield.filter(c => c.name === 'Swamp' && c.tapped).length, 3, 'paid {2}{B} with three Swamps');
  assert.ok(s.logHistory.some(l => /PLAYER casts "Starscream, Seeker Leader" onto the Stack \[Converted\]/.test(l)), 'cast converted');
  const typeLine = await t.cdp.evaluate(`const s=window.__chuckle.state;const c=s.playerBattlefield.find(c=>c.name==='Starscream, Seeker Leader');return window.__chuckle.effectiveTypeLine?window.__chuckle.effectiveTypeLine(c):document.body.innerText.includes('Starscream, Seeker Leader');`);
  assert.ok(typeLine, 'the Vehicle is on the table');
  await shot('260-converted');
  console.log('PASS 260: Starscream is cast converted from the cast dialog for {2}{B} and enters as Starscream, Seeker Leader.');

  // 261 — Lurrus of the Dream-Den: once during the player's turn, a permanent
  // spell of mana value 2 or less comes back from the graveyard; a second
  // one waits for the next turn.
  await t.load({ hand: [], battlefield: ['Lurrus of the Dream-Den', 'Forest', 'Forest', 'Forest'], graveyard: ['Grizzly Bears', 'Llanowar Elves'], library: Array(8).fill('Island') }, { phase: 'main1' });
  await t.act("cast('Grizzly Bears')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')`, 'the Bears return through Lurrus');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Llanowar Elves'), 'the Elves wait');
  const second = await t.cdp.evaluate("try{window.__chuckle.do.cast('Llanowar Elves');return 'cast';}catch(e){return 'refused';}");
  await t.sleep(300);
  s = await t.raw();
  assert.ok(second === 'refused' || s.playerGraveyard.some(c => c.name === 'Llanowar Elves'), 'Lurrus allows one a turn');
  await shot('261-lurrus');
  console.log('PASS 261: Lurrus brings the Grizzly Bears back from the graveyard; the Llanowar Elves wait for the next turn.');

  // 262 — Chromatic Orrery: its colorless mana pays Lightning Bolt's {R}.
  await t.load({ hand: ['Lightning Bolt'], battlefield: ['Chromatic Orrery'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'], library: Array(8).fill('Island') } });
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('Grizzly Bears', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Lightning Bolt')`, 'Lightning Bolt resolves');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.aiGraveyard.some(c => c.name === 'Grizzly Bears'), 'the Bears died');
  assert.ok(s.playerBattlefield.find(c => c.name === 'Chromatic Orrery')?.tapped, 'the Orrery paid');
  console.log('PASS 262: Chromatic Orrery\'s colorless mana pays for Lightning Bolt, which kills the Grizzly Bears.');

  // 263 — Yawgmoth's Will: the player recasts Lightning Bolt from the
  // graveyard, and the Bolt is exiled instead of going back there.
  await t.load({ hand: ["Yawgmoth's Will"], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Mountain'], graveyard: ['Lightning Bolt'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'], library: Array(8).fill('Island') } });
  await t.act(`cast("Yawgmoth's Will")`);
  await t.progress(`!s.stack.length&&!p&&s.playerExile.some(c=>c.name==="Yawgmoth's Will")`, "Yawgmoth's Will resolves into exile");
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('Grizzly Bears', 'ai');
  await t.progress(`!s.stack.length&&!p&&s.playerExile.some(c=>c.name==='Lightning Bolt')`, 'the Bolt is cast from the graveyard and exiled');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.aiGraveyard.some(c => c.name === 'Grizzly Bears'), 'the Bears died');
  assert.ok(!s.playerGraveyard.some(c => c.name === 'Lightning Bolt'), 'the Bolt did not go back to the graveyard');
  console.log("PASS 263: Yawgmoth's Will lets the player recast Lightning Bolt from the graveyard; the Bolt is exiled after it resolves.");
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
