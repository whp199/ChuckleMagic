// Instant-speed equip through the real table: combat, then a response.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'equip-timing-189', fixtures: ['edhrec-equip-timing-189'] });
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await t.load({ battlefield: ['Forge Anew', 'Bonesplitter', 'Grizzly Bears'], hand: [], mana: { C: 2 }, library: Array(4).fill('Mountain'), life: 40 });
  await t.act("activate('Bonesplitter')");
  await t.aimAt('Grizzly Bears', 'player');
  await t.cdp.until('return window.__chuckle.state.stack.length===1;', 10000, 'the first equip is announced');
  await t.act("activate('Bonesplitter')");
  await t.aimAt('Grizzly Bears', 'player');
  await t.cdp.until('return window.__chuckle.state.stack.length===2;', 10000, 'the second equip responds to the first');
  await t.progress("!s.stack.length&&!p&&s.playerBattlefield.find(c=>c.name==='Bonesplitter')?.attachedTo", 'equip resolves during combat');
  const s = await t.raw();
  assert.equal(s.currentPhase, 'beginCombat');
  assert.equal(s.playerManaPool.C, 1);
  assert.equal(s.playerBattlefield.find(c => c.name === 'Bonesplitter').attachedTo,
    s.playerBattlefield.find(c => c.name === 'Grizzly Bears').instanceId);
  t.noFallback(s);
  console.log('PASS: Forge Anew — equip in combat, respond with a second equip, pay only for the second.');
} finally { await t.close(); }
