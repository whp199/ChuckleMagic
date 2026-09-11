// scripts/drive-tutors-untap.mjs — the sacrifice tutors, Harmonize as a
// keyword line and the untap-all effects through the REAL controls. The
// human's Expedition Map opens the search modal and puts a Forest in hand;
// Inventors' Fair is refused beside two artifacts with the rules line and
// fetches Lightning Greaves beside three; Nature's Rhythm cast at X=2 through
// the payment modal offers only the Bears (the Sorcerer costs 3) and puts it
// onto the battlefield; at two seats Unwinding Clock untaps the human's Sol
// Ring and not its Bears during the opponent's untap step; Dramatic Reversal
// untaps the Sol Ring and the Bears and leaves the tapped Forest.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp, sleep } from './lib/cdp.mjs';

const fixture = async (rel) => JSON.parse(await readFile(new URL(rel, import.meta.url), 'utf8')).cards;
const precons = await fixture('../src/engine/__tests__/fixtures/included-precons.json');
const cluster = await fixture('../src/engine/__tests__/fixtures/edhrec-tutors-untap.json');
const earlier = [...await fixture('../src/engine/__tests__/fixtures/edhrec-cast-permissions.json'), ...await fixture('../src/engine/__tests__/fixtures/edhrec-protection-color.json')];
const base = JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...cluster, ...earlier]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const logs = (s) => s.logHistory.join('\n');
const names = (cards) => (cards || []).map(c => c.name);
const load = async (over = {}) => {
  const result = await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...base, ...over })});`);
  assert.equal(result.ok, true);
};
// Advance while nothing is asked: pass with a stack, step without one; stop on `condition`.
const progress = (condition, label, timeout = 30000) => cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();
  if(${condition})return true;
  if(p||document.querySelector('[role="dialog"]'))return false;
  if(s.priorityPlayer==='player'){ if(s.stack.length) window.__chuckle.do.pass(); else window.__chuckle.do.nextStep(); }
  return false;`, timeout, label);
const settle = () => progress('!s.stack.length&&!p', 'the stack to empty', 60000);
const clickButton = (re) => cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();`);
// Activate by name; pick the ability in the picker when one opens.
const activate = async (name, re) => {
  await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
  await cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>${re}.test(b.textContent));if(!b)throw Error('ability button missing');b.click();return true;}return !p||p.kind!=='abilityPicker';`, 5000, 'the ability picker or the activation');
};
// The search modal: the activation or spell sits on the stack until the
// human passes; the modal lists the legal finds as [data-search-card].
const searchOpens = () => cdp.until(`const s=window.__chuckle.state;if(s.isSearchingLibrary)return true;if(s.priorityPlayer==='player'&&!window.__chuckle.do.prompt())window.__chuckle.do.pass();return false;`, 20000, 'the search modal');
const visibleFinds = () => cdp.evaluate('return [...document.querySelectorAll("[data-search-card]")].map(el=>el.dataset.searchCard);');
const pickFind = async (name) => {
  await cdp.evaluate(`document.querySelector('[data-search-card="${name}"]').click();`);
  await sleep(100);
  await clickButton('/Confirm Selection/');
  await cdp.until('return !window.__chuckle.state.isSearchingLibrary;', 5000, 'the search to complete');
  await settle();
};
const refused = (re, label) => cdp.until(`return window.__chuckle.state.logHistory.some(l=>${re}.test(l))||${re}.test(document.body.textContent);`, 5000, label);
const player = (over) => ({ player: { ...base.player, ...over } });
const ai = (over) => ({ ai: { ...base.ai, ...over } });
const twoSeats = { seats: [{ id: 'player', kind: 'human' }, { id: 'ai', kind: 'ai', personaId: 'chandra' }] };

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Expedition Map: the sacrifice search puts a Forest in hand.
  await load(player({ battlefield: [...base.player.battlefield, 'Expedition Map'], library: ['Grizzly Bears', 'Forest', 'Mountain'] }));
  await activate('Expedition Map', /Search your library/);
  await searchOpens();
  assert.deepEqual((await visibleFinds()).sort(), ['Forest', 'Mountain'], 'only lands are offered');
  await pickFind('Forest');
  let s = await state();
  assert.deepEqual(names(s.playerHand), ['Forest'], 'the Forest is in hand');
  assert.ok(s.playerGraveyard.some(c => c.name === 'Expedition Map'), 'the Map was sacrificed');
  console.log('PASS: Expedition Map — the sacrifice search offers the lands and puts the Forest in hand.');

  // 2. Inventors' Fair: refused beside two artifacts, fetches Lightning Greaves beside three.
  await load(player({ battlefield: [...base.player.battlefield, "Inventors' Fair", 'Sol Ring', 'Expedition Map'], library: ['Lightning Greaves', 'Grizzly Bears', 'Forest'] }));
  await activate("Inventors' Fair", /Search your library/);
  await refused(/Activate only if you control 3 or more artifacts \(you control 2\)/, 'the count refusal');
  s = await state();
  assert.ok(s.playerBattlefield.some(c => c.name === "Inventors' Fair"), 'the Fair is still there');
  await load(player({ battlefield: [...base.player.battlefield, "Inventors' Fair", 'Sol Ring', 'Expedition Map', "Commander's Plate"], library: ['Lightning Greaves', 'Grizzly Bears', 'Forest'] }));
  await activate("Inventors' Fair", /Search your library/);
  await searchOpens();
  assert.deepEqual(await visibleFinds(), ['Lightning Greaves'], 'only the artifact card is offered');
  await pickFind('Lightning Greaves');
  s = await state();
  assert.deepEqual(names(s.playerHand), ['Lightning Greaves']);
  assert.ok(s.playerGraveyard.some(c => c.name === "Inventors' Fair"), 'the Fair was sacrificed');
  console.log("PASS: Inventors' Fair — refused beside two artifacts, fetches the Greaves beside three.");

  // 3. Nature's Rhythm at X=2: the payment modal takes X, only the Bears is offered, it enters.
  await load(player({ hand: ["Nature's Rhythm"], library: ['Grizzly Bears', 'Prodigal Sorcerer', 'Forest'] }));
  await cdp.evaluate(`window.__chuckle.do.cast("Nature's Rhythm");`);
  await cdp.until("return window.__chuckle.do.prompt()?.kind==='manaPayment';", 5000, 'the payment modal');
  await cdp.evaluate(`const input=document.querySelector('[role=dialog] input[type=number]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,2);input.dispatchEvent(new Event('input',{bubbles:true}));`);
  await sleep(100);
  // The modal lists the untapped mana sources as toggle buttons (aria-pressed):
  // four Forests pay {X}{G}{G} at X=2.
  for (let i = 0; i < 4; i++) {
    await cdp.evaluate("const b=[...document.querySelectorAll('[role=dialog] button[aria-pressed=\"false\"]')].find(b=>/^Forest/.test(b.textContent.trim()));if(!b)throw new Error('no untapped Forest to tap');b.click();");
    await sleep(60);
  }
  await cdp.evaluate("const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(!b||b.disabled)throw new Error('Pay & Cast unavailable');b.click();");
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==="Nature's Rhythm");`, 5000, 'the spell on the stack');
  s = await state();
  assert.equal(s.stack.find(i => i.card.name === "Nature's Rhythm").card.xValue, 2, 'X travels on the spell');
  await searchOpens();
  assert.deepEqual(await visibleFinds(), ['Grizzly Bears'], 'only a creature with mana value 2 or less is offered');
  await pickFind('Grizzly Bears');
  s = await state();
  assert.ok(s.playerBattlefield.some(c => c.name === 'Grizzly Bears'), 'the Bears entered');
  assert.ok(s.playerGraveyard.some(c => c.name === "Nature's Rhythm"), 'the sorcery resolved to the graveyard');
  console.log("PASS: Nature's Rhythm — cast at X=2, the search offers only the Bears and puts it onto the battlefield.");

  // 4. Unwinding Clock at two seats: the tapped Sol Ring untaps during the opponent's untap step; the tapped Bears does not.
  await load({ ...twoSeats, phase: 'end', activePlayer: 'player', priority: 'player',
    ...player({ battlefield: ['Forest', 'Unwinding Clock', { name: 'Sol Ring', tapped: true }, { name: 'Grizzly Bears', tapped: true }] }),
    ...ai({ battlefield: ['Forest'], hand: [] }) });
  await progress(`s.activePlayer==='ai'&&s.currentPhase!=='untap'`, "the opponent's turn past its untap step", 60000);
  s = await state();
  assert.equal(s.playerBattlefield.find(c => c.name === 'Sol Ring').tapped, false, 'the artifact untapped');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Grizzly Bears').tapped, true, 'the creature stayed tapped');
  assert.match(logs(s), /\[Untap\] PLAYER's artifacts untap during AI's untap step \(Unwinding Clock\)/);
  console.log("PASS: Unwinding Clock — the human's artifacts untap during the opponent's untap step; its creature does not.");

  // 5. Dramatic Reversal: the tapped Sol Ring and Bears untap; the tapped Forest stays tapped.
  await load(player({ battlefield: ['Island', 'Island', { name: 'Forest', tapped: true }, { name: 'Sol Ring', tapped: true }, { name: 'Grizzly Bears', tapped: true }], hand: ['Dramatic Reversal'] }));
  await cdp.evaluate(`window.__chuckle.do.cast('Dramatic Reversal');`);
  await cdp.until(`return !window.__chuckle.state.playerHand.some(c=>c.name==='Dramatic Reversal');`, 10000, 'the instant to leave the hand');
  await settle();
  s = await state();
  assert.equal(s.playerBattlefield.find(c => c.name === 'Sol Ring').tapped, false, 'the artifact untapped');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Grizzly Bears').tapped, false, 'the creature untapped');
  assert.equal(s.playerBattlefield.find(c => c.name === 'Forest').tapped, true, 'the land stayed tapped');
  assert.match(logs(s), /PLAYER untaps "Sol Ring", "Grizzly Bears"|PLAYER untaps "Grizzly Bears", "Sol Ring"/);
  console.log('PASS: Dramatic Reversal — the nonland permanents untap and the land stays tapped.');
} finally { cdp.close(); }
