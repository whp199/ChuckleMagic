// The top-3,000 dead rows through the table (EDHREC clusters 279–283).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster279';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-279-283', fixtures: ['edhrec-prevention-279'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const tiles = async ids => { for (const id of ids) await t.cdp.evaluate(`document.getElementById(${JSON.stringify('cost-pick-' + id)}).click();`); };
const confirm = async () => { await t.cdp.until("const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;", 5000, 'the confirm'); await t.cdp.evaluate("document.getElementById('btn-cost-confirm').click();"); };
const idOf = (state, zone, name) => state[zone].find(c => c.name === name)?.instanceId;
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
} finally { await t.close(); }
