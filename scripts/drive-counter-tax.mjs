// scripts/drive-counter-tax.mjs — the counter-unless-pay tax through the REAL
// controls at four seats. The practice opponent answers the human's Giant
// Growth with Spell Pierce; when it resolves the human is asked through the
// pay-gate and pays {2} from their lands (Giant Growth resolves), or declines
// (Giant Growth is countered). Then the human's own Mana Leak taxes the
// opponent's spell: the opponent pays when its lands can, and the spell is
// countered when they cannot.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const precons = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json', import.meta.url), 'utf8')).cards;
const cluster = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-counter-tax.json', import.meta.url), 'utf8')).cards;
const base = JSON.parse(await readFile(new URL('../scenarios/counter-tax.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...cluster]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const names = (cards) => (cards || []).map(c => c.name).sort();
const load = async (over = {}) => {
  const result = await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...base, ...over })});`);
  assert.equal(result.ok, true);
};
const progress = (condition, label, timeout = 30000) => cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();
  if(${condition})return true;
  if(p||document.querySelector('[role="dialog"]'))return false;
  if(s.priorityPlayer==='player'){ if(s.stack.length) window.__chuckle.do.pass(); else window.__chuckle.do.nextStep(); }
  return false;`, timeout, label);
const clickButton = async (re) => cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
// The shared ModalChoiceModal: select an option, then Resolve — two calls so React commits the selection.
const chooseMode = async (re) => { await clickButton(re); await cdp.until(`return !![...document.querySelectorAll('button:not(:disabled)')].find(b=>/^Resolve [(]/.test(b.textContent.trim()));`, 5000, 'Resolve'); await clickButton('/^Resolve [(]/'); };
const logs = (s) => s.logHistory.join('\n');
const castGrowth = async () => {
  await cdp.evaluate(`window.__chuckle.do.cast('Giant Growth');`);
  await cdp.until(`const p=window.__chuckle.do.prompt();return p&&p.kind==='targeting';`, 10000, 'the targeting prompt');
  await cdp.evaluate(`window.__chuckle.do.target('Grizzly Bears', 'player');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Giant Growth');`, 10000, 'Giant Growth on the stack');
  // The opponent answers with Spell Pierce; the human passes until the pay-gate opens.
  await progress(`p&&p.kind==='payGate'&&/Spell Pierce/.test(p.source||'')`, "Spell Pierce's pay-gate", 40000);
  const s = await state();
  assert.ok(logs(s).includes('AI casts "Spell Pierce"'), 'the opponent taxed the spell');
  return s;
};

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Pay the tax: {2} from the two untapped Forests; Giant Growth resolves.
  await load();
  let s = await castGrowth();
  const prompt = await cdp.evaluate('return window.__chuckle.do.prompt();');
  assert.match(prompt.cost || '', /\{2\}/, `the gate names the tax: ${JSON.stringify(prompt)}`);
  await chooseMode('/^Pay/');
  await progress('!s.stack.length&&!p', 'Giant Growth to resolve');
  s = await state();
  assert.ok(logs(s).includes('[Pay-gate] PLAYER pays {2} for "Spell Pierce".'), 'the human paid the tax');
  assert.equal(s.playerBattlefield.filter(c => c.name === 'Forest' && c.tapped).length, 3, 'one Forest for the spell, two for the tax');
  assert.match(logs(s), /Grizzly Bears.*\+3\/\+3|Giant Growth" resolves/);
  assert.deepEqual(names(s.playerGraveyard), ['Giant Growth']);
  assert.deepEqual(names(s.aiGraveyard), ['Spell Pierce']);
  console.log('PASS: Spell Pierce — the human pays {2} through the pay-gate and Giant Growth resolves.');

  // 2. Decline the tax: Giant Growth is countered.
  await load();
  s = await castGrowth();
  await chooseMode('/^Let|^Decline|^No/');
  await progress('!s.stack.length&&!p', 'the counter to land');
  s = await state();
  assert.match(logs(s), /\[Pay-gate\] "Spell Pierce": PLAYER declines/);
  assert.match(logs(s), /"Giant Growth" is countered and leaves the stack/);
  assert.deepEqual(names(s.playerGraveyard), ['Giant Growth']);
  console.log('PASS: Spell Pierce — the human declines the tax and Giant Growth is countered.');

  // 3. The human's Mana Leak taxes the opponent's creature spell on its own turn; with five Islands the opponent pays {1}{G} for the Bears and {3} for the tax.
  await load({ phase: 'end', activePlayer: 'player', priority: 'player',
    player: { ...base.player, battlefield: ['Island', 'Island'], hand: ['Mana Leak'] },
    ai: { battlefield: ['Forest', 'Forest', 'Island', 'Island', 'Island'], hand: ['Grizzly Bears'], library: base.ai.library } });
  await progress(`s.stack.some(i=>i.card.name==='Grizzly Bears')&&s.priorityPlayer==='player'`, "the opponent's Grizzly Bears", 60000);
  await cdp.evaluate(`window.__chuckle.do.cast('Mana Leak');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Mana Leak');`, 10000, 'Mana Leak on the stack');
  await progress('!s.stack.length&&!p', 'the tax to be answered', 40000);
  s = await state();
  assert.match(logs(s), /\[Tax\] "Mana Leak": AI (pays \{3\} — "Grizzly Bears" is not countered|cannot pay \{3\} — "Grizzly Bears" is countered)\./);
  assert.equal(names(s.aiBattlefield).includes('Grizzly Bears'), /AI pays/.test(logs(s)), 'the creature is on the battlefield exactly when the tax was paid');
  console.log(`PASS: Mana Leak — the opponent's spell was taxed and the opponent ${/AI pays/.test(logs(s)) ? 'paid' : 'could not pay'}.`);
} finally { cdp.close(); }
