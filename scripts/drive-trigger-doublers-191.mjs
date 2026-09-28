import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'trigger-doublers-191', fixtures: ['edhrec-trigger-doublers-191'] });
const library = Array(15).fill('Mountain');
const triggers = (s, name) => s.stack.filter(i => i.card.isTrigger && i.card.originalCard?.name === name);
try {
  await t.act("playLand('Mountain')");
  await t.cdp.until("return window.__chuckle.state.stack.filter(i=>i.card.originalCard?.name==='Aesi, Tyrant of Gyre Strait').length===2;", 10000, 'two Aesi triggers');
  const saved = await t.act("capture('Two legendary creature triggers')");
  assert.equal((await t.act(`load(${JSON.stringify(saved)})`)).ok, true);
  for (let i = 0; i < 2; i++) {
    await t.progress("p?.kind==='mayGate'", 'optional Aesi draw');
    await t.act('chooseModes(0)');
  }
  await t.progress('!s.stack.length&&!p', 'two separate draws');
  let s = await t.raw(); assert.equal(s.playerHand.length, 2); t.noFallback(s);
  console.log('PASS: Annie Joins Up doubles Aesi; capture preserves the two triggers and both draw.');

  await t.load({ battlefield: ['Echoes of Eternity'], hand: ['Kozilek, the Great Distortion'], mana: { C: 10 }, library });
  await t.act("cast('Kozilek, the Great Distortion')");
  await t.cdp.until("return window.__chuckle.state.stack.filter(i=>i.card.isTrigger&&i.card.originalCard?.name==='Kozilek, the Great Distortion').length===2;", 10000, 'doubled colorless spell trigger');
  s = await t.raw();
  assert.equal(triggers(s, 'Echoes of Eternity').length, 1);
  t.noFallback(s);
  console.log('PASS: Echoes doubles the colorless spell\'s trigger and leaves its own copy trigger single.');

  await t.load({ battlefield: [{ name: 'Cloud, Midgar Mercenary', counters: { '+1/+1': 1 } },
    { name: 'Skullclamp', attachedToName: 'Cloud, Midgar Mercenary' }], hand: ['Lightning Bolt'], mana: { R: 1 }, library });
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('Cloud, Midgar Mercenary', 'player');
  await t.progress("s.stack.filter(i=>i.card.originalCard?.name==='Skullclamp').length===2", 'Cloud doubles the attached Equipment death trigger');
  await t.progress('!s.stack.length&&!p', 'four cards drawn');
  s = await t.raw(); assert.equal(s.playerHand.length, 4); t.noFallback(s);
  console.log('PASS: Cloud dies while equipped; both Skullclamp triggers resolve and draw four cards.');

  await t.load({ battlefield: ['Gandalf the White', 'Soul Warden'], hand: ['Memnite'], mana: {}, library });
  await t.act("cast('Memnite')");
  await t.progress("s.stack.filter(i=>i.card.originalCard?.name==='Soul Warden').length===2", 'two artifact-entry observers');
  await t.progress('!s.stack.length&&!p', 'two life-gain triggers');
  s = await t.raw(); assert.equal(s.playerLife, 42); t.noFallback(s);
  console.log('PASS: Gandalf doubles Soul Warden for an artifact creature entering; each instance gains one life.');
} catch (error) {
  console.error(await t.cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-12)};'));
  throw error;
} finally { await t.close(); }
