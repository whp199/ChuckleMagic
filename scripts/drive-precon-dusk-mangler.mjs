import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const corpus = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json', import.meta.url), 'utf8'));
const bitterTriumph = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/bitter-triumph.json', import.meta.url), 'utf8'));
const base = JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0',
  table_speed: 'instant', priority_stops: JSON.stringify({ mode: 'full' }) };
for (const card of [...corpus.cards, bitterTriumph]) storage['scryfall_card_v3_' + card.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...card, imageUrl: null });
// Synthetic cards isolate shared payment behavior; they are never fetched.
const multiCostName = 'Two Creature Cost Fixture';
const synthetic = [
  { name: multiCostName, rulesText: 'As an additional cost to cast this spell, sacrifice two creatures or pay 4 life.' },
  ...['First Death Observer Fixture', 'Second Death Observer Fixture'].map(name => ({
    name, rulesText: 'Whenever another creature you control dies, draw a card.'
  }))
];
for (const card of synthetic) storage['scryfall_card_v3_' + card.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({
  id: card.name, typeLine: 'Creature — Horror', manaCost: '{1}', cmc: 1, power: '2', toughness: '2',
  imageUrl: null, keywords: [], colors: [], colorIdentity: [], ...card
});
const cdp = await connect(), name = 'Dusk Mangler';
const empty = { library: ['Forest', 'Swamp', 'Island', 'Mountain', 'Plains'] };
const foe = { ...empty, battlefield: ['Anger'], hand: ['Forest'] };
const load = overrides => cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...base,
  name: 'dusk-mangler', player: { ...empty, hand: [name, 'Swamp'], battlefield: ['Anger'], mana: { C: 5, B: 2 } },
  ai: foe, ai2: foe, ai3: foe, ...overrides })});`);
const waitFor = (condition, label) => cdp.until(`const s=window.__chuckle.state;
  if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!s.pendingResolutionChoice)window.__chuckle.do.pass();return false;`, 20000, label);
const finish = () => waitFor('!s.stack.length&&!s.pendingResolutionChoice', 'resolution complete');
const click = text => cdp.evaluate(`const button=[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(text)}));
  if(!button||button.disabled)throw Error('Button unavailable: '+${JSON.stringify(text)});button.click();`);
const beginCast = async () => {
  await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);
  await cdp.until(`return window.__chuckle.do.prompt()?.mode==='alternative';`, 5000, 'additional cost options');
};
const option = index => cdp.evaluate(`const b=document.querySelector('[data-additional-cost-option="${index}"]');
  if(!b||b.disabled)throw Error('Cost unavailable');b.click();`);
const selectCard = async (zone, card, discard = false) => {
  await cdp.evaluate(`const c=window.__chuckle.state[${JSON.stringify(zone)}].find(c=>c.name===${JSON.stringify(card)});
    const b=${discard ? `document.querySelector('[data-choice-card-id="'+c.instanceId+'"]')` : `document.getElementById('cost-pick-'+c.instanceId)`};
    if(!b)throw Error('Card choice unavailable');b.click();`);
};
const confirmCard = () => cdp.evaluate(`const b=document.getElementById('btn-cost-confirm');if(!b||b.disabled)throw Error('Confirmation unavailable');b.click();`);
const summary = () => cdp.evaluate(`const s=window.__chuckle.state;return Object.fromEntries(['player','ai','ai2','ai3'].map(seat=>[seat,{
  life:s[seat+'Life'],field:s[seat+'Battlefield'].map(c=>c.name),hand:s[seat+'Hand'].map(c=>c.name),grave:s[seat+'Graveyard'].map(c=>c.name),mana:s[seat+'ManaPool']} ]));`);

try {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until(`return !!window.__chuckle?.do;`, 10000, 'boot');
  for (const mode of [0, 1, 2]) {
    await load({}); await beginCast();
    assert.deepEqual(await cdp.evaluate(`return window.__chuckle.do.prompt().options.map(o=>o.available);`), [true, true, true]);
    if (mode === 0) {
      await mkdir(new URL('../tmp/dusk-mangler/', import.meta.url), { recursive: true });
      const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
      await writeFile(new URL('../tmp/dusk-mangler/cost-options.png', import.meta.url), Buffer.from(shot.result.data, 'base64'));
    }
    await option(mode);
    if (mode < 2) {
      await cdp.until(`return window.__chuckle.do.prompt()?.mode===${JSON.stringify(mode === 0 ? 'sacrifice' : 'discard')};`, 5000, 'cost card picker');
      await selectCard(mode === 0 ? 'playerBattlefield' : 'playerHand', mode === 0 ? 'Anger' : 'Swamp', mode === 1);
      if (mode === 0) await confirmCard(); else await click('Pay Cost');
    }
    await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)});`, 5000, 'paid spell on stack');
    const paid = await summary();
    assert.equal(paid.player.life, mode === 2 ? 36 : 40);
    assert.equal(paid.player.field.includes('Anger'), mode !== 0);
    assert.equal(paid.player.hand.includes('Swamp'), mode !== 1);
    assert.equal(paid.player.mana.C + paid.player.mana.B, 0);
    assert.equal(paid.ai.life, 40);
    await waitFor(`s.stack.some(i=>i.card.isTrigger&&i.card.originalCard?.name===${JSON.stringify(name)})`, 'entry trigger response window');
    assert.equal((await summary()).ai.life, 40);
    await finish();
    const result = await summary();
    for (const seat of ['ai', 'ai2', 'ai3']) {
      assert.equal(result[seat].life, 36);
      assert.deepEqual(result[seat].field, []);
      assert.deepEqual(result[seat].hand, []);
      assert.deepEqual(result[seat].grave.sort(), ['Anger', 'Forest']);
    }
    console.log(`PASS: Human additional cost ${['sacrifice', 'discard', 'life'][mode]} is paid before responses; entry stacks and affects all three opponents.`);
  }

  await load({ player: { ...empty, hand: [multiCostName], battlefield: synthetic.slice(1).map(c => c.name), mana: { C: 1 } },
    ai: empty, ai2: empty, ai3: empty });
  await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(multiCostName)});`);
  await cdp.until(`return window.__chuckle.do.prompt()?.mode==='alternative';`, 5000, 'multiple sacrifice alternative');
  await option(0);
  await cdp.until(`return window.__chuckle.do.prompt()?.mode==='sacrifice';`, 5000, 'multiple sacrifice picker');
  for (const observer of synthetic.slice(1)) await selectCard('playerBattlefield', observer.name);
  await confirmCard();
  await cdp.until(`return window.__chuckle.state.stack.length===3;`, 5000, 'both simultaneous death triggers');
  const simultaneous = await cdp.evaluate(`const s=window.__chuckle.state;return {
    stack:s.stack.map(i=>i.card.originalCard?.name||i.card.name),field:s.playerBattlefield.length,
    hand:s.playerHand.length,library:s.playerLibrary.length,choice:s.pendingResolutionChoice?.resumeKey
  };`);
  assert.deepEqual(simultaneous.stack.slice(1).sort(), synthetic.slice(1).map(c => c.name).sort());
  assert.equal(simultaneous.stack[0], multiCostName);
  assert.equal(simultaneous.field, 0); assert.equal(simultaneous.hand, 0); assert.equal(simultaneous.library, 5);
  assert.equal(simultaneous.choice, 'triggerOrder');
  console.log('PASS: A human two-creature sacrifice cost moves both creatures together and offers both death triggers for ordering before any draw.');

  await load({}); const before = await summary(); await beginCast(); await click('Cancel Cast');
  assert.deepEqual(await summary(), before);
  await beginCast(); await option(1);
  await cdp.until(`return window.__chuckle.do.prompt()?.mode==='discard';`, 5000, 'discard picker');
  await selectCard('playerHand', 'Swamp', true); await click('Cancel Cast');
  assert.deepEqual(await summary(), before);
  console.log('PASS: Canceling the cost menu or its selected-card picker leaves all cards, mana and life untouched.');

  await beginCast();
  assert.equal(await cdp.evaluate(`return document.activeElement.dataset.additionalCostOption;`), '0');
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: 8 });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  assert.equal(await cdp.evaluate(`return document.activeElement.textContent.trim();`), 'Cancel Cast');
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await cdp.until(`return !window.__chuckle.do.prompt();`, 5000, 'keyboard cancellation');
  assert.deepEqual(await summary(), before);
  console.log('PASS: The cost dialog takes keyboard focus, keeps Tab inside, and cancels with Escape without spending resources.');

  await load({ player: { ...empty, life: 3, hand: [name], mana: { C: 5, B: 2 } } });
  await beginCast();
  assert.deepEqual(await cdp.evaluate(`return [...document.querySelectorAll('[data-additional-cost-option]')].map(b=>b.disabled);`), [true, true, true]);
  await click('Cancel Cast'); assert.equal((await summary()).player.hand[0], name);
  console.log('PASS: The spell cannot discard itself, sacrifice a nonexistent creature, or pay more life than available.');

  await load({ player: { ...empty, hand: [name, 'Swamp'], mana: { C: 4, B: 2 } } });
  const unpaid = await summary(); await beginCast(); await option(1);
  await cdp.until(`return window.__chuckle.do.prompt()?.mode==='discard';`, 5000, 'discard before mana');
  await selectCard('playerHand', 'Swamp', true); await click('Pay Cost');
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='manaPayment';`, 5000, 'mana shortage');
  assert.deepEqual(await summary(), unpaid);
  await click('Cancel'); assert.deepEqual(await summary(), unpaid);
  console.log('PASS: A selected discard remains unspent when the later mana payment is unavailable or canceled.');

  await load({ player: { ...empty, exile: [{ name, castPermission: { by: 'player', free: true } }] } });
  await beginCast(); await option(2);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)});`, 5000, 'free exile cast');
  assert.equal((await summary()).player.life, 36);
  await finish(); assert.equal((await summary()).ai3.life, 36);
  console.log('PASS: Casting from exile without paying mana still asks for and charges the additional cost.');

  await load({ player: { ...empty, battlefield: ['Island', 'Island'], hand: [name, 'Counterspell'], mana: { C: 5, B: 2 } } });
  await beginCast(); await option(2);
  await cdp.until(`return window.__chuckle.state.stack.length===1;`, 5000, 'spell awaiting responses');
  await cdp.evaluate(`window.__chuckle.do.cast('Counterspell');`);
  await cdp.until(`return window.__chuckle.state.stack.length===2;`, 5000, 'counterspell announced');
  await finish(); const countered = await summary();
  assert.equal(countered.player.life, 36); assert.equal(countered.player.grave.includes(name), true);
  assert.equal(countered.ai.life, 40); assert.deepEqual(countered.ai.field, ['Anger']);
  console.log('PASS: Countering Dusk Mangler prevents its entry effect and never refunds its paid life.');

  await load({ player: { ...empty, battlefield: ['Anger', 'Dark Hatchling'], hand: ['Forest', 'Swamp'] },
    stack: [{ card: name, controller: 'ai', etbTrigger: true }] });
  await waitFor(`s.pendingResolutionChoice?.payload.stage==='sacrifice'`, 'human opponent sacrifice');
  assert.equal((await summary()).player.life, 40);
  await selectCard('playerBattlefield', 'Dark Hatchling'); await confirmCard();
  await cdp.until(`return window.__chuckle.state.pendingResolutionChoice?.payload.stage==='discard';`, 5000, 'human opponent discard');
  const middle = await summary();
  assert.deepEqual(middle.player.field, ['Anger']); assert.equal(middle.ai2.field.length, 0); assert.equal(middle.ai3.field.length, 0);
  assert.deepEqual(middle.player.hand, ['Forest', 'Swamp']); assert.equal(middle.player.life, 40);
  await selectCard('playerHand', 'Swamp'); await confirmCard(); await finish();
  const resolved = await summary();
  assert.deepEqual(resolved.player.hand, ['Forest']); assert.equal(resolved.player.life, 36);
  assert.equal(resolved.ai.life, 40); assert.equal(resolved.ai2.life, 36); assert.equal(resolved.ai3.life, 36);
  console.log('PASS: An opposing trigger gives the human separate sacrifice and discard choices; all sacrifices precede discards and life loss.');

  await load({ player: empty, ai: empty, ai2: empty, ai3: empty,
    stack: [{ card: name, controller: 'ai3', etbTrigger: true }] });
  await finish(); const partial = await summary();
  assert.deepEqual(['player', 'ai', 'ai2', 'ai3'].map(seat => partial[seat].life), [36, 36, 36, 40]);
  console.log('PASS: Empty hands and battlefields skip impossible choices but still lose life, without the source on the battlefield.');

  for (const mode of [0, 1]) {
    const target = mode === 0 ? 'Anger' : 'Daretti, Scrap Savant', targetSeat = mode === 0 ? 'ai' : 'ai2';
    await load({ player: { ...empty, hand: ['Bitter Triumph', 'Swamp'], mana: { C: 1, B: 1 } },
      ai: { ...empty, battlefield: ['Anger'] }, ai2: { ...empty, battlefield: ['Daretti, Scrap Savant'] }, ai3: empty });
    await cdp.evaluate(`window.__chuckle.do.cast('Bitter Triumph');`);
    await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`, 5000, 'removal target');
    await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(target)},${JSON.stringify(targetSeat)});`);
    await cdp.until(`return window.__chuckle.do.prompt()?.mode==='alternative';`, 5000, 'two additional costs');
    await option(mode);
    if (mode === 0) {
      await cdp.until(`return window.__chuckle.do.prompt()?.mode==='discard';`, 5000, 'removal discard cost');
      await selectCard('playerHand', 'Swamp', true); await click('Pay Cost');
    }
    await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Bitter Triumph');`, 5000, 'paid removal');
    const announced = await summary();
    assert.equal(announced.player.life, mode === 1 ? 37 : 40);
    assert.equal(announced.player.hand.includes('Swamp'), mode !== 0);
    assert.equal(announced[targetSeat].field.includes(target), true);
    await finish(); const removed = await summary();
    assert.equal(removed[targetSeat].field.includes(target), false);
    assert.equal(removed[targetSeat].grave.includes(target), true);
    console.log(`PASS: Bitter Triumph announces its ${mode === 0 ? 'creature' : 'planeswalker'} target, pays ${mode === 0 ? 'a discard' : 'three life'}, and destroys it after responses.`);
  }
} finally { cdp.close(); }
