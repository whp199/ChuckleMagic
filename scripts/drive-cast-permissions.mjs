// scripts/drive-cast-permissions.mjs — the casting permissions and locks
// through the REAL controls. The human's Borne Upon a Wind lets Grizzly Bears
// go in the beginning of combat (refused there before it resolves); Sigarda's
// Aid lets Rancor go there while the Bears stay refused; Emergence Zone's
// sacrifice grants the same turn permission; the practice opponent's Drannith
// Magistrate refuses the human's commander from the command zone and lets a
// hand cast through (a fresh board without it casts the commander); at two
// seats the human's Silence, cast with the opponent's first Grizzly Bears on
// the stack, keeps its second in hand for the turn (a control run without
// Silence casts one in each main phase);
// the opponent's Grand Abolisher refuses the human's Prodigal Sorcerer and
// Silence on its turn and the Sorcerer pings on the human's own; and the
// human's Ranger-Captain of Eos locks noncreature spells for the turn.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp } from './lib/cdp.mjs';

const fixture = async (rel) => JSON.parse(await readFile(new URL(rel, import.meta.url), 'utf8')).cards;
const precons = await fixture('../src/engine/__tests__/fixtures/included-precons.json');
const cluster = await fixture('../src/engine/__tests__/fixtures/edhrec-cast-permissions.json');
const base = JSON.parse(await readFile(new URL('../scenarios/cast-permissions.json', import.meta.url), 'utf8'));
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...precons, ...cluster]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

const COMMANDER = 'Jor Kadeen, the Prevailer';
const cdp = await connect();
const state = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const logs = (s) => s.logHistory.join('\n');
const count = (cards, name) => (cards || []).filter(c => c.name === name).length;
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
// Step the human's own turn to a step and hold priority there.
const stepTo = (phase) => cdp.until(`const s=window.__chuckle.state;if(s.currentPhase===${JSON.stringify(phase)}&&s.priorityPlayer==='player'&&!s.stack.length)return true;
  if(s.priorityPlayer==='player'&&!s.stack.length&&!window.__chuckle.do.prompt())window.__chuckle.do.nextStep();return false;`, 20000, `the ${phase} step`);
// At instant table speed a cast RESOLVES within the poll interval: wait for the card to leave the hand.
const cast = async (name) => {
  await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);
  await cdp.until(`return !window.__chuckle.state.playerHand.some(c=>c.name===${JSON.stringify(name)});`, 10000, `${name} to leave the hand`);
};
// A cast the rules refuse: the card stays in hand and the rules line is logged.
const refused = (re, label) => cdp.until(`return window.__chuckle.state.logHistory.some(l=>${re}.test(l))||${re}.test(document.body.textContent);`, 5000, label);
const tryCast = async (name, re) => {
  await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);
  await refused(re, `the refusal of ${name}`);
  assert.ok((await state()).playerHand.some(c => c.name === name), `${name} stayed in hand`);
};
// Activate by name; pick the ability in the picker when one opens (what
// happened is read off the state afterwards — `until` reports only that the
// poll ended).
const activate = async (name, re) => {
  await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
  await cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>${re}.test(b.textContent));if(!b)throw Error('ability button missing');b.click();return 'picked';}return p?'other:'+p.kind:'none';`, 5000, 'the ability picker or the activation');
};
const player = (over) => ({ player: { ...base.player, ...over } });
const ai = (over) => ({ ai: { ...base.ai, ...over } });
const twoSeats = { seats: [{ id: 'player', kind: 'human' }, { id: 'ai', kind: 'ai', personaId: 'chandra' }] };
const NOT_MAIN = /"Grizzly Bears" can only be cast during a main phase/;

try {
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // 1. Borne Upon a Wind: the Bears are refused in the beginning of combat, then allowed once it resolves.
  await load(player({ hand: ['Grizzly Bears', 'Borne Upon a Wind'] }));
  await stepTo('beginCombat');
  await tryCast('Grizzly Bears', NOT_MAIN);
  await cast('Borne Upon a Wind'); await settle();
  let s = await state();
  assert.equal(s.flashThisTurn?.player, 'Borne Upon a Wind', 'the turn permission is flagged for the human');
  assert.match(logs(s), /PLAYER may cast spells this turn as though they had flash \("Borne Upon a Wind"\)/);
  assert.equal(s.currentPhase, 'beginCombat');
  assert.equal(s.playerHand.length, 2, 'drew a card (the Bears and the draw)');
  await cast('Grizzly Bears'); await settle();
  s = await state();
  assert.equal(count(s.playerBattlefield, 'Grizzly Bears'), 1, 'the creature was cast in combat');
  console.log('PASS: Borne Upon a Wind — the Bears are refused in the beginning of combat, then cast there once the permission resolves.');

  // 2. Sigarda's Aid: Rancor goes in the beginning of combat; the Bears are refused.
  await load(player({ battlefield: [...base.player.battlefield, "Sigarda's Aid", 'Prodigal Sorcerer'], hand: ['Rancor', 'Grizzly Bears'] }));
  await stepTo('beginCombat');
  await cdp.evaluate(`window.__chuckle.do.cast('Rancor');`);
  await cdp.until(`const p=window.__chuckle.do.prompt();if(p){window.__chuckle.do.target('Prodigal Sorcerer','player');return true;}return !window.__chuckle.state.playerHand.some(c=>c.name==='Rancor');`, 10000, 'the Aura target');
  await cdp.until(`return !window.__chuckle.state.playerHand.some(c=>c.name==='Rancor');`, 10000, 'Rancor to leave the hand');
  await settle();
  s = await state();
  assert.equal(s.playerBattlefield.find(c => c.name === 'Rancor')?.attachedTo, s.playerBattlefield.find(c => c.name === 'Prodigal Sorcerer').instanceId, 'the Aura was cast in combat and attached');
  await tryCast('Grizzly Bears', NOT_MAIN);
  console.log("PASS: Sigarda's Aid — the Aura is cast in the beginning of combat; the creature spell is still refused.");

  // 3. Emergence Zone: sacrificed in the beginning of combat, the Bears follow.
  await load(player({ battlefield: [...base.player.battlefield, 'Emergence Zone'], hand: ['Grizzly Bears'] }));
  await stepTo('beginCombat');
  await tryCast('Grizzly Bears', NOT_MAIN);
  await activate('Emergence Zone', /Sacrifice this land/);
  await settle();
  s = await state();
  assert.equal(s.flashThisTurn?.player, 'Emergence Zone');
  assert.equal(count(s.playerGraveyard, 'Emergence Zone'), 1, 'the land was sacrificed');
  await cast('Grizzly Bears'); await settle();
  s = await state();
  assert.equal(count(s.playerBattlefield, 'Grizzly Bears'), 1, 'the creature was cast in combat');
  console.log('PASS: Emergence Zone — sacrificed in the beginning of combat, the creature spell follows.');

  // 4. Drannith Magistrate: the human's commander is refused from the command zone; a hand cast goes; without Drannith the commander is cast.
  await load({ ...player({ commander: COMMANDER, hand: ['Grizzly Bears'] }), ...ai({ battlefield: ['Drannith Magistrate'] }) });
  await cdp.evaluate(`window.__chuckle.do.castCommander(${JSON.stringify(COMMANDER)});`);
  await refused(/AI's Drannith Magistrate: you can't cast spells from anywhere other than your hand/, 'the commander refusal');
  s = await state();
  assert.equal(s.playerCommandZone.inZone, true, 'the commander stayed in the command zone');
  await cast('Grizzly Bears'); await settle();
  s = await state();
  assert.equal(count(s.playerBattlefield, 'Grizzly Bears'), 1, 'the hand cast resolved');
  await load(player({ commander: COMMANDER }));
  await cdp.evaluate(`window.__chuckle.do.castCommander(${JSON.stringify(COMMANDER)});`);
  await cdp.until(`return window.__chuckle.state.playerCommandZone.inZone===false;`, 10000, 'the commander to leave the command zone');
  await settle();
  s = await state();
  assert.equal(count(s.playerBattlefield, COMMANDER), 1, 'without Drannith the commander is cast');
  console.log("PASS: Drannith Magistrate — the human's commander is refused from the command zone, a hand cast goes, and the commander is cast once Drannith is gone.");

  // 5. Silence at two seats: cast with the opponent's first Grizzly Bears on the stack (the first priority the human
  // holds on the opponent's turn), its second stays in hand through the second main phase; the control run casts one
  // Bears in each main phase. (At two seats the turn counter advances once per round: the human's next turn is turn 6.)
  const silenceBoard = { ...twoSeats, phase: 'end', activePlayer: 'player', priority: 'player',
    ...player({ battlefield: ['Plains', 'Plains'], hand: ['Silence'] }),
    ...ai({ battlefield: ['Forest', 'Forest', 'Forest', 'Forest'], hand: ['Grizzly Bears', 'Grizzly Bears'] }) };
  await load(silenceBoard);
  await progress(`s.stack.some(i=>i.card.name==='Grizzly Bears')&&s.priorityPlayer==='player'`, "the opponent's first Grizzly Bears", 60000);
  await cdp.evaluate(`window.__chuckle.do.cast('Silence');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Silence');`, 10000, 'Silence on the stack');
  await progress(`s.activePlayer==='player'&&s.turnNumber===6`, "the human's next turn", 90000);
  s = await state();
  assert.match(logs(s), /PLAYER's opponents can't cast spells this turn \("Silence"\)/);
  assert.equal(count(s.aiBattlefield, 'Grizzly Bears'), 1, 'the first Bears, already on the stack, resolved');
  assert.equal(count(s.aiHand, 'Grizzly Bears'), 1, 'the second Bears could not be cast under Silence');
  assert.equal(s.castLockThisTurn.length, 0, 'the lock ended with the turn');
  await load(silenceBoard);
  await progress(`s.activePlayer==='player'&&s.turnNumber===6`, "the human's next turn (control)", 90000);
  s = await state();
  assert.equal(count(s.aiBattlefield, 'Grizzly Bears'), 2, 'without Silence the opponent casts both (one in each main phase)');
  console.log("PASS: Silence — cast on the opponent's first creature spell, its second stays in hand for the turn; the control run casts both.");

  // 6. Grand Abolisher at two seats: the Sorcerer's ability and Silence are refused on the opponent's turn; the Sorcerer pings on the human's.
  await load({ ...twoSeats, phase: 'end', activePlayer: 'player', priority: 'player',
    ...player({ battlefield: ['Plains', 'Island', 'Island', 'Prodigal Sorcerer'], hand: ['Silence'] }),
    ...ai({ battlefield: ['Forest', 'Forest', 'Grand Abolisher'], hand: ['Grizzly Bears'] }) });
  await progress(`s.stack.some(i=>i.card.name==='Grizzly Bears')&&s.priorityPlayer==='player'`, "the opponent's Grizzly Bears", 60000);
  await cdp.evaluate(`window.__chuckle.do.activate('Prodigal Sorcerer');`);
  await refused(/AI's Grand Abolisher: you can't activate abilities of artifacts, creatures, or enchantments during AI's turn/, 'the activation refusal');
  await tryCast('Silence', /AI's Grand Abolisher: you can't cast spells during AI's turn/);
  s = await state();
  assert.equal(s.playerBattlefield.find(c => c.name === 'Prodigal Sorcerer').tapped, false, 'the Sorcerer did not tap');
  await progress(`s.activePlayer==='player'&&s.turnNumber===6`, "the human's next turn", 90000);
  await cdp.evaluate(`window.__chuckle.do.activate('Prodigal Sorcerer');`);
  // The any-target picker: click the Bears in the dialog, then Confirm.
  await cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='zoneTarget'){const c=[...document.querySelectorAll('[role="dialog"] .mtg-card-container')].find(c=>c.querySelector('img')?.alt==='Grizzly Bears'||/Grizzly Bears/.test(c.textContent));if(!c)throw Error('Bears missing from the picker');c.click();return true;}return false;`, 10000, 'the ping target picker');
  await cdp.until(`const b=[...document.querySelectorAll('[role="dialog"] button:not(:disabled)')].find(b=>/^Confirm/.test(b.textContent.trim()));if(b){b.click();return true;}return false;`, 10000, 'the Confirm button');
  await settle();
  s = await state();
  assert.equal(s.aiBattlefield.find(c => c.name === 'Grizzly Bears')?.damageMarked, 1, 'the Sorcerer pinged the Bears on the human\'s turn');
  console.log("PASS: Grand Abolisher — the Sorcerer's ability and Silence are refused on the opponent's turn; the Sorcerer pings on the human's.");

  // 7. Ranger-Captain of Eos: the sacrifice locks noncreature spells for the turn.
  await load(player({ battlefield: [...base.player.battlefield, 'Ranger-Captain of Eos'] }));
  await activate('Ranger-Captain of Eos', /Sacrifice/);
  await settle();
  s = await state();
  assert.deepEqual(s.castLockThisTurn, [{ seat: 'player', scope: 'noncreature', source: 'Ranger-Captain of Eos' }]);
  assert.equal(count(s.playerGraveyard, 'Ranger-Captain of Eos'), 1, 'the captain was sacrificed');
  assert.match(logs(s), /PLAYER's opponents can't cast noncreature spells this turn \("Ranger-Captain of Eos"\)/);
  console.log("PASS: Ranger-Captain of Eos — the sacrifice locks the opponents' noncreature spells for the turn.");
} finally { cdp.close(); }
