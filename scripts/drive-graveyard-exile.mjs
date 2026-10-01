// scripts/drive-graveyard-exile.mjs — the typed graveyard exile with riders
// (EDHREC cluster 60) through the REAL table. The human's Deathrite Shaman
// exiles Jace's Lightning Bolt and each opponent loses 2; exiles a land and
// the colour question opens with the card already gone; Scavenging Ooze grows
// on a creature card and not on a land. Then the practice seat's Shaman drains
// on its own turn from a graveyard target it aimed by policy.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const fixture = async (rel) => JSON.parse(await readFile(new URL(rel, import.meta.url), 'utf8')).cards;
const precons = await fixture('../src/engine/__tests__/fixtures/included-precons.json');
const cluster = await fixture('../src/engine/__tests__/fixtures/edhrec-graveyard-exile.json');
const base = JSON.parse(await readFile(new URL('../scenarios/graveyard-exile.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...cluster]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });
const SHAMAN = 'Deathrite Shaman', OOZE = 'Scavenging Ooze', BOLT = 'Lightning Bolt', BEARS = 'Grizzly Bears';

const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load = async (over = {}) => {
  const result = await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...base, ...over })});`);
  assert.equal(result.ok, true);
};
const progress = (condition, label, timeout = 30000) => cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();
  if(${condition})return true;
  if(p||document.querySelector('[role="dialog"]'))return false;
  const buttons=[...document.querySelectorAll('button:not(:disabled)')];
  const b=buttons.find(b=>/^(Pass to Damage|Resolve Damage)/.test(b.textContent.trim()))||buttons.find(b=>/^AI Declare Blockers$/.test(b.textContent.trim()));
  if(b){b.click();return false;}
  if(s.priorityPlayer==='player'){ if(s.stack.length) window.__chuckle.do.pass(); else window.__chuckle.do.nextStep(); }
  return false;`, timeout, label);
const settle = () => progress('!s.stack.length&&!p', 'the stack to empty', 60000);
// Activate a named permanent's ability; with several, click the one whose text matches `re`.
const activate = async (name, re) => {
  await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
  return cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>${re}.test(b.textContent));if(!b)throw Error('ability button missing');b.click();return 'picked';}return p?'other:'+p.kind:'none';`, 5000, 'the ability picker');
};
const aim = async (name, side) => {
  await cdp.until(`const p=window.__chuckle.do.prompt();return !!p&&p.kind==='zoneTarget';`, 10000, 'the graveyard target picker');
  const p = await cdp.evaluate('return window.__chuckle.do.prompt();');
  await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(name)},${JSON.stringify(side)});`);
  await cdp.until('return window.__chuckle.state.stack.some(i=>i.card.isAbility);', 10000, 'the ability on the stack');
  return p.candidates;
};

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. {B},{T}: the picker offers only the instant; each opponent loses 2 life.
  await load();
  await activate(SHAMAN, '/Each opponent loses 2 life/');
  const spellCandidates = await aim(BOLT, 'ai2');
  assert.deepEqual(spellCandidates, [BOLT], 'only the instant or sorcery card is offered');
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.isAbility&&/Deathrite Shaman/.test(i.card.name));`, 10000, 'the ability on the stack');
  let s = await state();
  assert.ok(s.playerBattlefield.find(c => c.name === SHAMAN).tapped, 'the Shaman tapped');
  await settle();
  s = await state();
  assert.deepEqual(s.ai2Exile.map(c => c.name), [BOLT], 'the Bolt is exiled');
  assert.deepEqual([s.aiLife, s.ai2Life, s.ai3Life, s.playerLife], [38, 38, 38, 40], 'each opponent lost 2');
  assert.ok(s.logHistory.some(l => /\[Resolve\] "Deathrite Shaman": PLAYER exiles "Lightning Bolt" from AI2's graveyard/.test(l)));
  assert.ok(!s.logHistory.some(l => /\[Enactor\]/.test(l)), 'no enactor fallback');
  console.log("PASS: the human's Deathrite Shaman exiles Jace's Bolt from the typed picker and each opponent loses 2 life.");

  // 2. {T}: the land ability asks the colour after the exile.
  await load();
  await activate(SHAMAN, '/Add one mana of any color/');
  const landCandidates = await aim('Swamp', 'ai2');
  assert.deepEqual([...landCandidates].sort(), ['Forest', 'Swamp'], 'the land cards from both graveyards');
  await progress(`p&&p.kind==='chooseOne'&&p.source===${JSON.stringify(SHAMAN)}`, 'the colour question');
  s = await state();
  assert.deepEqual(s.ai2Exile.map(c => c.name), ['Swamp'], 'the Swamp is already exiled when the colour is asked');
  const labels = (await cdp.evaluate('return window.__chuckle.do.prompt();')).labels;
  assert.equal(labels.length, 5);
  await cdp.evaluate('window.__chuckle.do.choose(2);');
  await settle();
  s = await state();
  assert.equal(s.playerManaPool.B, 1, 'one black mana floats');
  console.log('PASS: the land ability exiles first and asks the colour; the chosen mana floats.');

  // 3. Scavenging Ooze grows on a creature card, and not on a land.
  await load({ player: { ...base.player, battlefield: [OOZE, 'Forest', 'Forest'] } });
  await activate(OOZE, '/Exile target card/');
  const oozeCandidates = await aim(BEARS, 'ai2');
  assert.deepEqual([...oozeCandidates].sort(), [BOLT, 'Forest', BEARS, 'Swamp'].sort(), 'any card in any graveyard');
  await settle();
  s = await state();
  let ooze = s.playerBattlefield.find(c => c.name === OOZE);
  assert.equal(ooze.counters['+1/+1'], 1, 'the counter landed');
  assert.equal(s.playerLife, 41, 'and the life');
  await activate(OOZE, '/Exile target card/');
  await aim('Swamp', 'ai2');
  await settle();
  s = await state();
  ooze = s.playerBattlefield.find(c => c.name === OOZE);
  assert.equal(ooze.counters['+1/+1'], 1, 'no counter for a land');
  assert.equal(s.playerLife, 41, 'no life for a land');
  assert.ok(s.logHistory.some(l => /"Swamp" was not a creature card — nothing more happens/.test(l)));
  console.log('PASS: Scavenging Ooze grows on a creature card and stays flat on a land.');

  // 4. The practice seat's Shaman drains on its own turn.
  await load({ phase: 'end', activePlayer: 'player', priority: 'player',
    player: { ...base.player, battlefield: ['Forest'], graveyard: [BEARS, BOLT] },
    ai: { ...base.ai, battlefield: [SHAMAN, 'Swamp', 'Forest'] } });
  const startLines = (await state()).logHistory.length;
  await progress(`s.logHistory.slice(${startLines}).some(l=>/\\[Resolve\\] "Deathrite Shaman": AI exiles/.test(l))||s.activePlayer==='ai2'`, 'the AI turn', 90000);
  s = await state();
  const turnLog = s.logHistory.slice(startLines);
  assert.ok(turnLog.some(l => /AI activates "Deathrite Shaman"/.test(l)), 'the AI activated the Shaman:\n' + turnLog.join('\n'));
  assert.ok(turnLog.some(l => /\[Resolve\] "Deathrite Shaman": AI exiles "(Grizzly Bears|Lightning Bolt)" from (?:the player|PLAYER)'s graveyard/.test(l)), 'from the human\'s graveyard:\n' + turnLog.join('\n'));
  assert.ok(s.playerExile.length === 1 && (s.aiLife === 42 || s.playerLife === 38), 'the rider landed');
  assert.ok(!turnLog.some(l => /\[Enactor\]|\[Validator\]/.test(l)) && !(s.devRefusals||[]).length, 'no fallback, no refusal:\n' + [...turnLog.filter(l => /\[Enactor\]|\[Validator\]/.test(l)), ...(s.devRefusals||[])].join('\n'));
  console.log("PASS: the practice seat's Deathrite Shaman aims at the human's graveyard on its own turn and the rider lands.");
} finally { cdp.close(); }
