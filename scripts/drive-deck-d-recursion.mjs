// scripts/drive-deck-d-recursion.mjs — the human's deck-D recursion paths
// through the REAL controls: Incarnation Technique's mandatory graveyard pick
// after its mill (demonstrate declined), Tomb Fortress's activation into the
// same pick and Flayer of the Hatebound's any-target damage off the returned
// creature, and Out of the Tombs replacing the draw step's draw from an empty
// library with a creature-card choice.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const precons = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json', import.meta.url), 'utf8')).cards;
const deckD = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/deck-d-recursion.json', import.meta.url), 'utf8')).cards;
const base = JSON.parse(await readFile(new URL('../scenarios/deck-d-recursion.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...deckD]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const names = (cards) => cards.map(c => c.name);
const load = async (over = {}) => {
  const result = await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...base, ...over })});`);
  assert.equal(result.ok, true);
};
// Advance while nothing is asked: pass with a stack, step without one; stop on `condition`.
// The graveyard browser in pick mode is not a dialog and is not a dev prompt: it is
// detected by its pick-mode label, and while it is open nothing is stepped.
const PICKER_OPEN = `[...document.querySelectorAll('*')].some(e=>e.children.length===0&&/^Return to (?:battlefield|hand)$/i.test(e.textContent.trim()))`;
const progress = (condition, label, timeout = 30000) => cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt(),picker=${PICKER_OPEN};
  if(${condition})return true;
  if(p||picker)return false;
  if(s.priorityPlayer==='player'){ if(s.stack.length) window.__chuckle.do.pass(); else window.__chuckle.do.nextStep(); }
  return false;`, timeout, label);
const dialogHas = (text) => (text === 'Return to battlefield' ? PICKER_OPEN : `[...document.querySelectorAll('[role="dialog"]')].some(d=>d.textContent.includes(${JSON.stringify(text)}))`);
const clickButton = async (re) => cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
// The shared ModalChoiceModal: select an option, then Resolve — two calls so React commits the selection.
const chooseMode = async (re) => { await clickButton(re); await cdp.until(`return !![...document.querySelectorAll('button:not(:disabled)')].find(b=>/^Resolve [(]/.test(b.textContent.trim()));`, 5000, 'Resolve'); await clickButton('/^Resolve [(]/'); };
// The graveyard browser in pick mode: clicking the card completes the pick.
const pickFromBrowser = async (cardName) => {
  // A seeded record has no image: the card is a `.mtg-card-container` whose text holds the name, and the
  // pickable wrapper is its nearest ancestor drawn with a pointer cursor.
  const containers = `[...document.querySelectorAll('.mtg-card-container')].filter(c=>c.textContent.includes(${JSON.stringify(cardName)}))`;
  await cdp.until(`return ${PICKER_OPEN}&&${containers}.some(c=>{let el=c;while(el&&!(el.getAttribute('style')||'').includes('cursor: pointer'))el=el.parentElement;return !!el;});`, 10000, `the picker showing ${cardName}`);
  await cdp.evaluate(`const wrapper=${containers}.map(c=>{let el=c;while(el&&!(el.getAttribute('style')||'').includes('cursor: pointer'))el=el.parentElement;return el;}).find(Boolean);
    if(!wrapper)throw Error('no pickable wrapper for ${cardName}');wrapper.click();`);
};
const logs = (s) => s.logHistory.join('\n');

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Incarnation Technique: cast, decline the demonstrate copy, mill five, pick a creature card from the graveyard as it stands.
  await load({ player: { ...base.player, hand: ['Incarnation Technique'], mana: { B: 1, C: 4 } } });
  await cdp.evaluate(`window.__chuckle.do.cast('Incarnation Technique');`);
  await cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();return s.stack.some(i=>i.card.name==='Incarnation Technique')||!!p;`, 10000, 'the cast');
  // The demonstrate question ("Copy this spell" / "Do not copy") is declined through its modal; then the spell resolves into the picker.
  await progress(`${dialogHas('Return to battlefield')}||(p&&p.kind==='resolutionChoice'&&/Demonstrate/.test(p.sourceCardName||''))`, 'the demonstrate question or the picker');
  if (/Demonstrate/.test((await cdp.evaluate('return window.__chuckle.do.prompt()?.sourceCardName||"";')))) await chooseMode('/^Do not copy$/');
  await progress(`${dialogHas('Return to battlefield')}`, 'the mandatory graveyard picker');
  let s = await state();
  assert.equal(s.playerLibrary.length, 2, 'five cards milled before the pick');
  assert.ok(names(s.playerGraveyard).includes('Fiend of the Shadows') && names(s.playerGraveyard).includes('Dream Pillager'));
  await pickFromBrowser('Dream Pillager');
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Dream Pillager');`, 10000, 'the pick to land');
  s = await state();
  assert.ok(!names(s.playerGraveyard).includes('Dream Pillager'));
  assert.ok(names(s.playerGraveyard).includes('Incarnation Technique'));
  console.log('PASS: Incarnation Technique mills five, then the human picks a creature card from the graveyard as it stands and it enters the battlefield.');

  // 2. Tomb Fortress → the same pick; the returned creature enters from the graveyard, so Flayer of the Hatebound asks the human for any target.
  await load({ player: { ...base.player, battlefield: ['Tomb Fortress', 'Flayer of the Hatebound'], graveyard: ['Fiend of the Shadows'], mana: { B: 3, C: 2 } } });
  await cdp.evaluate(`window.__chuckle.do.activate('Tomb Fortress');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.isAbility)||window.__chuckle.state.playerExile.some(c=>c.name==='Tomb Fortress');`, 10000, 'the activation');
  await progress(`${dialogHas('Return to battlefield')}`, 'the Tomb Fortress picker');
  s = await state();
  assert.ok(names(s.playerExile).includes('Tomb Fortress'), 'the land was exiled as its cost');
  assert.equal(s.playerLibrary.length, 3, 'four cards milled');
  await pickFromBrowser('Fiend of the Shadows');
  await progress(`p&&p.kind==='chooseOne'&&/Flayer/.test(p.source||'')`, "Flayer's any-target choice");
  const prompt = await cdp.evaluate('return window.__chuckle.do.prompt();');
  const witch = (prompt.labels || []).findIndex(l => /Chittering Witch/.test(l));
  assert.ok(witch >= 0, `an opposing creature is offered: ${JSON.stringify(prompt.labels)}`);
  await cdp.evaluate(`window.__chuckle.do.choose(${witch});`);
  await progress('!s.stack.length&&!p', 'the damage to resolve');
  s = await state();
  assert.ok(names(s.playerBattlefield).includes('Fiend of the Shadows'));
  assert.ok(!names(s.aiBattlefield).includes('Chittering Witch'), 'three damage from Fiend of the Shadows kills the 2/2 Witch');
  assert.match(logs(s), /Flayer of the Hatebound/);
  console.log('PASS: Tomb Fortress returns a creature card; Flayer of the Hatebound lets the human aim its power at an opposing creature, which dies.');

  // 3. Out of the Tombs: at the human's draw step with an empty library, the draw is replaced by a creature-card choice.
  await load({ phase: 'end', activePlayer: 'ai3', priority: 'ai3', player: { battlefield: ['Out of the Tombs'], library: [], graveyard: ['Fiend of the Shadows', 'Dream Pillager'] } });
  await progress(`p&&p.kind==='resolutionChoice'&&/Out of the Tombs/.test(p.sourceCardName||'')`, 'the draw replacement choice', 40000);
  s = await state();
  assert.equal(s.currentPhase, 'draw');
  assert.equal(s.playerDeckedOut, false);
  assert.ok((s.playerBattlefield.find(c => c.name === 'Out of the Tombs')?.counters?.eon || 0) >= 2, 'the upkeep put two eon counters on it');
  await cdp.evaluate(`const el=[...document.querySelectorAll('[role="dialog"] [role="button"], [role="dialog"] .mtg-card-container')].find(e=>e.textContent.includes('Dream Pillager')||[...e.querySelectorAll('img')].some(i=>i.alt==='Dream Pillager'));if(!el)throw Error('candidate missing');el.click();`);
  await cdp.until(`return !![...document.querySelectorAll('button:not(:disabled)')].find(b=>/Confirm/.test(b.textContent));`, 5000, 'Confirm');
  await clickButton('/Confirm/');
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Dream Pillager');`, 10000, 'the return');
  s = await state();
  assert.equal(s.playerDeckedOut, false);
  assert.ok(!s.gameOver);
  assert.match(logs(s), /\[Replacement\] "Out of the Tombs": PLAYER returns "Dream Pillager" from their graveyard to the battlefield instead of drawing\./);
  console.log('PASS: Out of the Tombs replaces the empty-library draw with a creature-card choice; the human returns one and is not decked out.');
} finally { cdp.close(); }
