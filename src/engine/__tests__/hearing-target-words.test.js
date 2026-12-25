// Every word of a trigger's target counts as the target is chosen (CR 603.3d,
// 115.1), and one that nobody can aim makes the ability unread.
import { describe, it, expect } from 'vitest';
import { card, table, raise, move, settle } from './hearing-cards';
import { announceZoneTargets, announcedItemSpec, chooseZoneTriggerTarget, zoneTargetCandidates } from '../zoneTargets';
import { legalTargetsForSpec, resolveScriptedItem } from '../resolution';
import { compileAbilities, triggerTargetSpec } from '../abilities';

const CTX = { forceStackTriggers: true };
const names = cards => cards.map(c => c.name).sort();
/** What the trigger on top of the stack may be aimed at. */
const aims = (state, seat = 'ai') => { const { card: top } = state.stack.at(-1);
  return names(legalTargetsForSpec(state, triggerTargetSpec(top.ability, top.originalCard), top.originalCard, seat)); };
const upkeep = (state, seat = 'ai') => raise({ ...state, activePlayer: seat }, 'upkeep', null, seat);
const unread = name => compileAbilities(card(name)).filter(a => a.kind === 'triggered').map(a => a.effects.some(e => e.kind === 'unparsed'));

describe('the words of a target', () => {
  it('Rosie Cotton of South Lane: another creature you control, never Rosie herself', () => {
    const rosie = card('Rosie Cotton of South Lane'), giant = card('Hill Giant');
    const made = others => raise(table({ aiBattlefield: [rosie, ...others], playerBattlefield: [card('Grizzly Bears', 'player')] }), 'tokenCreated', card('Memnite', 'ai', { isToken: true }));
    expect(aims(made([giant]))).toEqual(['Hill Giant']);
    expect(aims(made([]))).toEqual([]);
  });
  it('Persistent Constrictor: a creature of the opponent whose upkeep it is', () => {
    const s = upkeep(table({ turnOrder: ['player', 'ai', 'ai2'], ai2Life: 40, ai2Hand: [], ai2Library: [], ai2Graveyard: [], ai2Exile: [], ai2Battlefield: [card('Grizzly Bears', 'ai2')],
      aiBattlefield: [card('Persistent Constrictor')], playerBattlefield: [card('Hill Giant', 'player')] }), 'player');
    expect(aims(s)).toEqual(['Hill Giant']);
  });
  it('Skymark Roc: a creature of the defending player with toughness 2 or less', () => {
    const roc = card('Skymark Roc'), s = raise(table({ aiBattlefield: [roc, card('Grizzly Bears')], playerBattlefield: [card('Hill Giant', 'player'), card('Grizzly Bears', 'player')] }), 'attack', roc, 'ai', { defender: 'player' });
    const { card: top } = s.stack.at(-1);
    expect(legalTargetsForSpec(s, triggerTargetSpec(top.ability, roc), roc, 'ai').map(c => c.instanceId)).toEqual([s.playerBattlefield[1].instanceId]);
  });
  it('Culling Scales: only the lowest mana value, itself when it is the lowest, each of a tie', () => {
    const at = others => aims(upkeep(table({ aiBattlefield: [card('Culling Scales'), card('Forest')], playerBattlefield: others.map(n => card(n, 'player')) })));
    expect([at(['Hill Giant']), at(['Hill Giant', 'Grizzly Bears']), at(['Memnite', 'Grizzly Bears', 'Memnite'])]).toEqual([['Culling Scales'], ['Grizzly Bears'], ['Memnite', 'Memnite']]);
    expect(names(settle(upkeep(table({ aiBattlefield: [card('Culling Scales')], playerBattlefield: [card('Hill Giant', 'player')] }))).playerBattlefield)).toEqual(['Hill Giant']);
  });
  it('a second target inside the first, or a target of somebody else’s choice, is left to be carried out by hand', () => {
    expect([unread('Necron Deathmark'), unread('The Abyss')]).toEqual([[true], [true]]);
    const s = upkeep(table({ aiBattlefield: [card('The Abyss')], playerBattlefield: [card('Hill Giant', 'player')] }));
    const after = resolveScriptedItem(s, s.stack.at(-1), CTX);
    expect(names((after.state || s).playerBattlefield)).toEqual(['Hill Giant']);
  });
});

describe('Venser, Shaper Savant: "return target spell or permanent"', () => {
  const entered = seat => { const foe = seat === 'ai' ? 'player' : 'ai', venser = card('Venser, Shaper Savant', seat);
    return announceZoneTargets(move(table({ [`${seat}Hand`]: [venser], [`${foe}Battlefield`]: [card('Hill Giant', foe)], stack: [{ instanceId: 'spell', card: card('Shivan Dragon', foe), controller: foe }] }), venser.instanceId, 'battlefield', seat)); };
  const picked = id => { const s = chooseZoneTriggerTarget(entered('player'), [id]); return resolveScriptedItem(s, s.stack.at(-1), CTX).state; };
  it('a person may name a spell on the stack or any permanent', () => {
    const s = entered('player');
    expect(names(zoneTargetCandidates(s, announcedItemSpec(s.stack.at(-1)), 'player'))).toEqual(['Hill Giant', 'Shivan Dragon', 'Venser, Shaper Savant']);
    const spell = picked('spell');
    expect([names(spell.aiHand), spell.stack.length, names(spell.aiBattlefield)]).toEqual([['Shivan Dragon'], 0, ['Hill Giant']]);
  });
  it('a permanent goes back, and the spell stays on the stack', () => {
    const s = entered('player'), giant = s.aiBattlefield[0], after = chooseZoneTriggerTarget(s, [giant.instanceId]);
    const done = resolveScriptedItem(after, after.stack.at(-1), CTX).state;
    expect([names(done.aiHand), done.stack.map(i => i.instanceId)]).toEqual([['Hill Giant'], ['spell']]);
  });
  it('a computer seat takes something of an opponent', () => {
    const s = entered('ai'), done = resolveScriptedItem(s, s.stack.at(-1), CTX).state;
    expect([done.playerHand.length, names(done.aiBattlefield)]).toEqual([1, ['Venser, Shaper Savant']]);
  });
  // CR 115.1, 608.2c — "it" is the creature that was chosen, and nothing without one.
  it('Collector\'s Case stuns the creature it taps, and never itself when none is chosen', () => {
    const stunned = field => { const it = card("Collector's Case"), s = settle(move(table({ aiHand: [it], playerBattlefield: field }), it.instanceId, 'battlefield'));
      return [s.stack.length, ...[...s.aiBattlefield, ...s.playerBattlefield].map(c => [c.name, c.tapped, c.counters?.stun || 0])]; };
    expect(stunned([])).toEqual([0, ["Collector's Case", false, 0]]);
    expect(stunned([card('Hill Giant', 'player')])).toEqual([0, ["Collector's Case", false, 0], ['Hill Giant', true, 2]]);
  });
});
