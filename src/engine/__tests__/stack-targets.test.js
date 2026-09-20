// 2026-09-19 — what each object on the stack is aimed at (stackTargets.js).
import { describe, it, expect } from 'vitest';
import { stackTargetsOf, targetIdsOf, targetVerbOf } from '../stackTargets';

const perm = (instanceId, name) => ({ instanceId, name, typeLine: 'Creature' });
const pod = (extra = {}) => ({
  turnOrder: ['player', 'ai', 'ai2', 'ai3'],
  playerBattlefield: [perm('p1', 'Esix, Fractal Bloom')],
  aiBattlefield: [perm('a1', 'Archon of Cruelty')],
  ai2Battlefield: [perm('b1', 'Brago, King Eternal')],
  ai3Battlefield: [],
  ai3Graveyard: [perm('g1', 'Blasphemous Act')],
  playerHand: [perm('h1', 'Counterspell')],
  stack: [],
  ...extra
});

describe('targetIdsOf — every id a stack item carries, once, in order', () => {
  it('reads the single target, a sequenced list, and grouped targets, without repeats', () => {
    expect(targetIdsOf({ targetCardId: 'x' })).toEqual(['x']);
    expect(targetIdsOf({ targetCardIds: ['x', 'y'], targetCardId: 'x' })).toEqual(['x', 'y']);
    expect(targetIdsOf({ targetGroups: [{ targetId: 'g' }, { targetId: 'h' }], targetCardIds: ['g', 'h'], targetCardId: 'g' })).toEqual(['g', 'h']);
    expect(targetIdsOf({ targetCardId: null })).toEqual([]);
    expect(targetIdsOf(null)).toEqual([]);
  });
});

describe('stackTargetsOf — where each target is', () => {
  it('finds a permanent on ANY seat\'s battlefield, not only the human\'s and the first AI\'s', () => {
    const state = pod();
    const item = { instanceId: 's1', card: { name: 'Swords to Plowshares' }, controller: 'player', targetCardId: 'b1' };
    expect(stackTargetsOf(item, state)).toEqual([
      { id: 'b1', kind: 'permanent', name: 'Brago, King Eternal', seat: 'ai2', zone: 'Battlefield', verb: 'Targets' }
    ]);
  });

  it('names another stack object, and says whether the item copies or counters it', () => {
    const spell = { instanceId: 's1', card: { name: 'Rite of Replication', instanceId: 'c1' }, controller: 'ai2', targetCardId: 'b1' };
    const counter = { instanceId: 's2', card: { name: 'Counterspell', rulesText: 'Counter target spell.' }, controller: 'player', targetCardId: 's1' };
    const twin = { instanceId: 's3', card: { name: 'Twincast', rulesText: 'Copy target instant or sorcery spell. You may choose new targets for the copy.' }, controller: 'ai', targetCardId: 'c1' };
    const state = pod({ stack: [spell, counter, twin] });
    expect(stackTargetsOf(counter, state)).toEqual([
      { id: 's1', kind: 'stack', name: 'Rite of Replication', seat: 'ai2', stackId: 's1', verb: 'Counters' }
    ]);
    // Found through the CARD's instanceId too — the AI names the spell's card.
    expect(stackTargetsOf(twin, state)[0]).toMatchObject({ kind: 'stack', stackId: 's1', verb: 'Copies' });
  });

  it('reads a player target, which a players-zone spell records as the seat id', () => {
    const item = { instanceId: 's1', card: { name: 'Sign in Blood' }, controller: 'ai3', targetCardId: 'ai2' };
    expect(stackTargetsOf(item, pod())).toEqual([{ id: 'ai2', kind: 'seat', name: null, seat: 'ai2', verb: 'Targets' }]);
  });

  it('lists every target of a fight spell, in spec order', () => {
    const item = { instanceId: 's1', card: { name: 'Prey Upon' }, controller: 'player', targetCardIds: ['p1', 'a1'], targetCardId: 'p1' };
    expect(stackTargetsOf(item, pod()).map(t => `${t.name}@${t.seat}`)).toEqual(['Esix, Fractal Bloom@player', 'Archon of Cruelty@ai']);
  });

  it('finds a card in a graveyard or a hand, marked as a card rather than a permanent', () => {
    const state = pod();
    expect(stackTargetsOf({ targetCardId: 'g1' }, state)[0]).toMatchObject({ kind: 'card', zone: 'Graveyard', seat: 'ai3', name: 'Blasphemous Act' });
    expect(stackTargetsOf({ targetCardId: 'h1' }, state)[0]).toMatchObject({ kind: 'card', zone: 'Hand', seat: 'player' });
  });

  it('keeps a target that has left as "gone" — the spell will fizzle, and that is worth showing', () => {
    expect(stackTargetsOf({ targetCardId: 'vanished' }, pod())).toEqual([{ id: 'vanished', kind: 'gone', name: null, seat: null, verb: 'Targets' }]);
  });

  it('never reads the item as its own target, and returns nothing for an untargeted item', () => {
    const self = { instanceId: 's1', card: { name: 'Wrath of God' }, controller: 'player', targetCardId: null };
    expect(stackTargetsOf(self, pod({ stack: [self] }))).toEqual([]);
    const odd = { instanceId: 's1', card: { name: 'Odd', instanceId: 's1' }, controller: 'player', targetCardId: 's1' };
    expect(stackTargetsOf(odd, pod({ stack: [odd] }))[0].kind).toBe('gone');
  });

  it('works on the two-seat state, whose turn order is implicit', () => {
    const state = { playerBattlefield: [perm('p1', 'Llanowar Elves')], aiBattlefield: [perm('a1', 'Doom Whisperer')], stack: [] };
    expect(stackTargetsOf({ targetCardId: 'a1' }, state)[0]).toMatchObject({ kind: 'permanent', seat: 'ai', name: 'Doom Whisperer' });
    expect(stackTargetsOf({ targetCardId: 'player' }, state)[0]).toMatchObject({ kind: 'seat', seat: 'player' });
  });
});

describe('targetVerbOf', () => {
  it('is Targets for anything that is not a stack object', () => {
    expect(targetVerbOf({ card: { rulesText: 'Copy target spell.' } }, { kind: 'permanent' })).toBe('Targets');
    expect(targetVerbOf({}, { kind: 'seat' })).toBe('Targets');
  });
});
