// scripts/drive-life-drain.mjs — the life and draw EVENT cluster through the
// REAL controls at four seats: Sanguine Bond's "target opponent loses that
// much life" asked of the human after a real life-gain spell (the choose-
// player prompt, answered through the seat chip), then Sheoldred, the
// Apocalypse charging an AI seat's draw-step draw and Exquisite Blood turning
// that loss into the human's gain with nothing to ask.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const precons = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json', import.meta.url), 'utf8')).cards;
const cluster = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-life-events.json', import.meta.url), 'utf8')).cards;
const base = JSON.parse(await readFile(new URL('../scenarios/life-drain.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...cluster]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load = async (over = {}) => {
  const result = await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...base, ...over })});`);
  assert.equal(result.ok, true);
};
// Advance while nothing is asked: pass with a stack, step without one; stop on `condition`.
const progress = (condition, label, timeout = 30000) => cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();
  if(${condition})return true;
  if(p)return false;
  if(s.priorityPlayer==='player'){ if(s.stack.length) window.__chuckle.do.pass(); else window.__chuckle.do.nextStep(); }
  return false;`, timeout, label);
const lives = (s) => Object.fromEntries(['player', 'ai', 'ai2', 'ai3'].map(seat => [seat, s[`${seat}Life`]]));
const logs = (s) => s.logHistory.join('\n');

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Sanguine Bond: a real life-gain spell resolves, the trigger goes on the stack, and resolving it asks the human which opponent — answered through the seat chip.
  await load();
  await cdp.evaluate(`window.__chuckle.do.cast("Chaplain's Blessing");`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==="Chaplain's Blessing");`, 10000, 'the cast');
  await progress(`p&&p.kind==='playerChoice'&&/Sanguine Bond/.test(p.source||'')`, "Sanguine Bond's target-opponent question");
  let s = await state();
  assert.equal(s.playerLife, 45, 'the spell gained 5 first');
  assert.deepEqual(lives(s), { player: 45, ai: 40, ai2: 40, ai3: 40 });
  assert.match(logs(s), /\[Trigger\] PLAYER gains 5 life — Sanguine Bond trigger\(s\) go on the Stack\./);
  const prompt = await cdp.evaluate('return window.__chuckle.do.prompt();');
  assert.deepEqual(prompt.among, ['ai', 'ai2', 'ai3'], 'every live opponent is offered');
  // The REAL control: the chip on the chosen seat's nameplate.
  await cdp.until(`return !!document.querySelector('[data-cm-choose-seat="ai2"]');`, 5000, 'the seat chips');
  await cdp.evaluate(`document.querySelector('[data-cm-choose-seat="ai2"]').click();`);
  await progress('!s.stack.length&&!p&&s.ai2Life===35', 'the drain to land');
  s = await state();
  assert.deepEqual(lives(s), { player: 45, ai: 40, ai2: 35, ai3: 40 });
  assert.match(logs(s), /\[Trigger\] "Sanguine Bond": target opponent loses that much life\./);
  console.log('PASS: Sanguine Bond — after a real 5-life spell the human is asked which opponent, answers through the seat chip, and that seat alone loses 5.');

  // 2. Sheoldred + Exquisite Blood: the next seat's draw-step draw costs it 2 with nothing asked, and the loss gains the human 2.
  await load({ phase: 'end', activePlayer: 'player', priority: 'player', player: { battlefield: ['Sheoldred, the Apocalypse', 'Exquisite Blood'], hand: [], mana: {}, library: base.player.library } });
  await progress(`s.aiLife===38&&s.playerLife===42&&!s.stack.length`, "the AI's draw-step draw to be charged", 45000);
  s = await state();
  assert.equal(s.activePlayer, 'ai');
  assert.deepEqual(lives(s), { player: 42, ai: 38, ai2: 40, ai3: 40 });
  assert.match(logs(s), /"Sheoldred, the Apocalypse Draw Trigger" resolves/);
  assert.match(logs(s), /\[Trigger\] AI loses 2 life — Exquisite Blood trigger\(s\) go on the Stack\./);
  assert.match(logs(s), /\[Trigger\] "Exquisite Blood": you gain that much life\./);
  console.log("PASS: Sheoldred, the Apocalypse charges the AI seat's draw-step draw 2 life, and Exquisite Blood gains the human that much with nothing to ask.");
} finally { cdp.close(); }
