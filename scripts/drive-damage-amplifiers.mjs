// scripts/drive-damage-amplifiers.mjs — the damage and life-loss amplifiers
// through the REAL controls. The human's Lightning Bolt, aimed at the practice
// opponent through the resolution decision, hits for 5 under Torbran, for 6
// under Solphim and for 8 under both; under Bloodletter of Aclazotz on the
// human's turn a 3-damage Bolt costs the opponent 6 life and, at two seats, an
// unblocked Grizzly Bears costs it 4 through the combat bar's damage pass; a Bolt
// cast on the opponent's own turn (with its creature spell on the stack)
// costs it 3, the doubling being the human's turn only.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const fixture = async (rel) => JSON.parse(await readFile(new URL(rel, import.meta.url), 'utf8')).cards;
const precons = await fixture('../src/engine/__tests__/fixtures/included-precons.json');
const cluster = await fixture('../src/engine/__tests__/fixtures/edhrec-damage-amplifiers.json');
const earlier = [...await fixture('../src/engine/__tests__/fixtures/edhrec-protection-color.json'), ...await fixture('../src/engine/__tests__/fixtures/edhrec-cast-permissions.json')];
const base = JSON.parse(await readFile(new URL('../scenarios/damage-amplifiers.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...cluster, ...earlier]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const logs = (s) => s.logHistory.join('\n');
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
// A human's "any target" Bolt announces its target as it RESOLVES through the
// chooseOne decision ("Deal 3 to Chandra"); the wait passes priority until
// that question is asked, then the opponent is chosen.
const boltTheOpponent = async () => {
  await cdp.evaluate(`window.__chuckle.do.cast('Lightning Bolt');`);
  await cdp.until(`return !window.__chuckle.state.playerHand.some(c=>c.name==='Lightning Bolt');`, 10000, 'the Bolt to leave the hand');
  await progress(`p&&p.kind==='chooseOne'&&p.source==='Lightning Bolt'`, 'the Bolt decision');
  await clickButton(OPPONENT_LABEL);
  await clickButton('/^Resolve \\(1 \\/ 1\\)/');
  await settle();
  return state();
};
// The opponent's label on the Bolt decision: its persona at four seats, "the AI" at two.
const OPPONENT_LABEL = '/^Deal 3 to (Chandra|the AI)$/';
const player = (over) => ({ player: { ...base.player, ...over } });
const ai = (over) => ({ ai: { ...base.ai, ...over } });
const twoSeats = { seats: [{ id: 'player', kind: 'human' }, { id: 'ai', kind: 'ai', personaId: 'chandra' }] };

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Torbran: the red Bolt hits for 5.
  await load(player({ battlefield: [...base.player.battlefield, 'Torbran, Thane of Red Fell'], hand: ['Lightning Bolt'] }));
  let s = await boltTheOpponent();
  assert.equal(s.aiLife, 35, 'the Bolt dealt 3 plus 2');
  assert.match(logs(s), /\[Replacement\] "Torbran, Thane of Red Fell": 3 damage becomes 5\./);
  console.log('PASS: Torbran, Thane of Red Fell — the red Bolt hits the opponent for 5.');

  // 2. Solphim: the Bolt hits for 6; with Torbran beside it, for 8.
  await load(player({ battlefield: [...base.player.battlefield, 'Solphim, Mayhem Dominus'], hand: ['Lightning Bolt'] }));
  s = await boltTheOpponent();
  assert.equal(s.aiLife, 34, 'the noncombat Bolt was doubled');
  assert.match(logs(s), /\[Replacement\] "Solphim, Mayhem Dominus": 3 damage becomes 6\./);
  await load(player({ battlefield: [...base.player.battlefield, 'Solphim, Mayhem Dominus', 'Torbran, Thane of Red Fell'], hand: ['Lightning Bolt'] }));
  s = await boltTheOpponent();
  assert.equal(s.aiLife, 32, 'doubled first, then plus 2');
  console.log('PASS: Solphim, Mayhem Dominus — the Bolt hits for 6, and for 8 beside Torbran.');

  // 3. Bloodletter on the human's turn: the Bolt deals 3 and the opponent loses 6.
  await load(player({ battlefield: [...base.player.battlefield, 'Bloodletter of Aclazotz'], hand: ['Lightning Bolt'] }));
  s = await boltTheOpponent();
  assert.equal(s.aiLife, 34, 'the 3-damage Bolt cost 6 life');
  assert.equal(s.damageToPlayersThisTurn.ai, 3, 'the damage dealt is still 3');
  assert.equal(s.lifeLostThisTurn.ai, 6, 'the life lost is 6');
  assert.match(logs(s), /\[Replacement\] "Bloodletter of Aclazotz": AI loses 6 life instead of 3\./);
  console.log("PASS: Bloodletter of Aclazotz — on the human's turn the 3-damage Bolt costs the opponent 6 life.");

  // 4. Bloodletter and combat at two seats: an unblocked Grizzly Bears costs the opponent 4.
  // Seeded in the blockers step with blocks (none) declared, past the practice
  // defender's known stall, and resolved through the human's own button.
  await load({ ...twoSeats, phase: 'declareBlockers', blocksDeclared: true,
    ...player({ battlefield: [...base.player.battlefield, 'Bloodletter of Aclazotz', { name: 'Grizzly Bears', attacking: true, tapped: true }] }),
    ...ai({ battlefield: [] }) });
  await cdp.evaluate('window.__chuckle.do.combat();');
  await progress(`s.aiLife<40&&!s.stack.length`, 'the combat damage', 30000);
  s = await state();
  assert.equal(s.aiLife, 36, 'the 2-power attacker cost 4 life');
  assert.equal(s.damageToPlayersThisTurn.ai, 2, 'the combat damage is still 2');
  assert.match(logs(s), /Combat: \[Replacement\] "Bloodletter of Aclazotz": AI loses 4 life instead of 2\./);
  console.log('PASS: Bloodletter of Aclazotz — an unblocked 2/2 costs the opponent 4 life through the combat ledger.');

  // 5. On the opponent's own turn the doubling is off: the Bolt in response to its creature spell costs 3.
  await load({ ...twoSeats, phase: 'end', activePlayer: 'player', priority: 'player',
    ...player({ battlefield: ['Mountain', 'Mountain', 'Bloodletter of Aclazotz'], hand: ['Lightning Bolt'] }),
    ...ai({ battlefield: ['Forest', 'Forest'], hand: ['Grizzly Bears'] }) });
  await progress(`s.stack.some(i=>i.card.name==='Grizzly Bears')&&s.priorityPlayer==='player'`, "the opponent's Grizzly Bears", 60000);
  await cdp.evaluate(`window.__chuckle.do.cast('Lightning Bolt');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Lightning Bolt');`, 10000, 'the Bolt on the stack');
  await progress(`p&&p.kind==='chooseOne'&&p.source==='Lightning Bolt'`, 'the Bolt decision');
  await clickButton(OPPONENT_LABEL);
  await clickButton('/^Resolve \\(1 \\/ 1\\)/');
  await progress(`s.aiLife<40`, 'the Bolt to land', 30000);
  s = await state();
  assert.equal(s.aiLife, 37, "on the opponent's turn the Bolt costs 3");
  assert.ok(!/Bloodletter of Aclazotz": AI loses/.test(logs(s)), 'no doubling line on the opponent\'s turn');
  console.log("PASS: Bloodletter of Aclazotz — on the opponent's own turn the Bolt costs 3, the doubling being the human's turn only.");
} finally { cdp.close(); }
