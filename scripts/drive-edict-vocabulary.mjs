// scripts/drive-edict-vocabulary.mjs — the edict as a SPELL and the power-
// threshold wipe through the REAL controls at four seats: the human casts
// Blasphemous Edict, every AI seat sacrifices by policy, and the human's own
// choice goes through the sacrifice modal (the keep-sacrifice walk parked by
// the rung mid-way); then Dusk destroys by live power with nothing to ask.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const precons = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json', import.meta.url), 'utf8')).cards;
const cluster = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-statics-edicts.json', import.meta.url), 'utf8')).cards;
const base = JSON.parse(await readFile(new URL('../scenarios/edict-vocabulary.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...cluster]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const names = (cards) => (cards || []).map(c => c.name).sort();
const load = async (over = {}) => {
  const result = await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...base, ...over })});`);
  assert.equal(result.ok, true);
};
const DIALOG_HAS = (text) => `[...document.querySelectorAll('[role="dialog"]')].some(d=>d.textContent.includes(${JSON.stringify(text)}))`;
// Advance while nothing is asked: pass with a stack, step without one; stop on `condition`.
const progress = (condition, label, timeout = 30000) => cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();
  if(${condition})return true;
  if(p||document.querySelector('[role="dialog"]'))return false;
  if(s.priorityPlayer==='player'){ if(s.stack.length) window.__chuckle.do.pass(); else window.__chuckle.do.nextStep(); }
  return false;`, timeout, label);
const clickButton = async (re) => cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
// The shared CostChoiceModal: a seeded record has no image, so the candidate is the
// `.mtg-card-container` whose text holds the name, under its nearest pointer-cursor wrapper.
const pickCandidate = async (cardName) => {
  const containers = `[...document.querySelectorAll('[role="dialog"] .mtg-card-container')].filter(c=>c.textContent.includes(${JSON.stringify(cardName)}))`;
  await cdp.until(`return ${containers}.length>0;`, 10000, `the modal offering ${cardName}`);
  await cdp.evaluate(`const el=${containers}[0];let w=el;while(w&&!(w.getAttribute('style')||'').includes('cursor: pointer')&&w.getAttribute('role')!=='button')w=w.parentElement;(w||el).click();`);
};
const logs = (s) => s.logHistory.join('\n');

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Blasphemous Edict: every seat is walked; the AI seats answer by policy and the human is asked through the sacrifice modal.
  await load();
  await cdp.evaluate(`window.__chuckle.do.cast('Blasphemous Edict');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Blasphemous Edict');`, 10000, 'the cast');
  await progress(`${DIALOG_HAS('Blasphemous Edict')}&&${DIALOG_HAS('SACRIFICE')}`, 'the sacrifice modal');
  let s = await state();
  const offered = await cdp.evaluate(`return [...document.querySelectorAll('[role="dialog"] .mtg-card-container')].map(c=>c.textContent).join(' | ');`);
  assert.ok(/Piper of the Swarm/.test(offered) && /Dauthi Horror/.test(offered), `both of the human's creatures are offered: ${offered}`);
  assert.equal(s.pendingKeepSacrifice?.sourceCardName, 'Blasphemous Edict');
  assert.equal(s.pendingKeepSacrifice?.sacrifice, 2, 'thirteen clamped to the two the human controls');
  await pickCandidate('Piper of the Swarm');
  await pickCandidate('Dauthi Horror');
  await clickButton('/^Confirm/');
  await progress('!s.stack.length&&!s.pendingKeepSacrifice&&!p', 'the edict to settle');
  s = await state();
  assert.deepEqual(names(s.playerBattlefield), []);
  assert.deepEqual(names(s.aiBattlefield), []);
  assert.deepEqual(names(s.ai2Battlefield), []);
  assert.deepEqual(names(s.playerGraveyard), ['Blasphemous Edict', 'Dauthi Horror', 'Piper of the Swarm']);
  assert.deepEqual(names(s.ai2Graveyard), ['Audacious Reshapers', 'Izzet Chemister']);
  assert.match(logs(s), /Blasphemous Edict/);
  console.log('PASS: Blasphemous Edict — the human picks both of their creatures in the sacrifice modal, and every AI seat sacrifices by policy.');

  // 2. Dusk: destroys by live power — the 3/3 Reshapers dies; the 2/1 Horror, the 2/2 Oracle and the 1/3 Chemister live.
  await load({ player: { battlefield: ['Dauthi Horror'], hand: ['Dusk // Dawn'], mana: { W: 2, C: 2 }, library: base.player.library } });
  await cdp.evaluate(`window.__chuckle.do.cast('Dusk // Dawn');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>/Dusk/.test(i.card.name));`, 10000, 'the cast');
  await progress('!s.stack.length&&!p', 'the wipe to resolve');
  s = await state();
  assert.deepEqual(names(s.playerBattlefield), ['Dauthi Horror']);
  assert.deepEqual(names(s.aiBattlefield), ['Dark-Dweller Oracle']);
  assert.deepEqual(names(s.ai2Battlefield), ['Izzet Chemister']);
  assert.deepEqual(names(s.ai2Graveyard), ['Audacious Reshapers']);
  console.log('PASS: Dusk destroys every creature with power 3 or greater and nothing smaller, with nothing to ask.');
} finally { cdp.close(); }
