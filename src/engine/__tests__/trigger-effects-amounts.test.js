// The numbers and objects a trigger works with, from the printed text.
import { describe, it, expect } from 'vitest';
import { applyMutations } from '../mutations';
import { announceZoneTargets } from '../zoneTargets';
import { card, table, fire, settle } from './trigger-effects.fixture';

const dies = (state, id) => settle(announceZoneTargets(applyMutations(state, [{ type: 'DESTROY_ALL', filter: { cardIds: [id] } }], 'player', {})));
const lives = s => [s.aiLife, s.ai2Life, s.ai3Life];

describe('"deals damage equal to its power" once the creature has died (CR 608.2h)', () => {
  it.each([
    ['Juri, Master of the Revue', [37, 40, 40]], ['Dreadhorde Butcher', [37, 40, 40]], ['Heartfire Hero', [37, 37, 37]], ['Flaming Tyrannosaurus', [33, 33, 33]]
  ])('%s deals what it last had, its counters with it', (name, life) => {
    const c = card(name, 'player', { counters: { '+1/+1': 2 } });
    expect(lives(dies(table({ playerBattlefield: [c] }), c.instanceId))).toEqual(life);
  });
  it('without counters it is the printed power', () => {
    const c = card('Heartfire Hero');
    expect(lives(dies(table({ playerBattlefield: [c] }), c.instanceId))).toEqual([39, 39, 39]);
  });
  it('a power of 0 deals nothing', () => {
    const c = card('Heartfire Hero', 'player', { counters: { '-1/-1': 1 }, toughness: '3' });
    expect(lives(dies(table({ playerBattlefield: [c] }), c.instanceId))).toEqual([40, 40, 40]);
  });
});

describe('"seven or more Plains" (CR 205.3i: the land type is Plains, one or many)', () => {
  const emeria = lands => settle(fire(table({ playerBattlefield: [card('Emeria, the Sky Ruin'), ...Array.from({ length: lands }, (_, n) => card('Plains', 'player', { n }))],
    playerGraveyard: [card('Grizzly Bears')] }), { type: 'upkeep', controller: 'player' }));
  it('Emeria returns a creature with seven', () => {
    expect(emeria(7).playerBattlefield.some(c => c.name === 'Grizzly Bears')).toBe(true);
  });
  it('and does nothing with six', () => {
    expect(emeria(6).playerGraveyard.map(c => c.name)).toEqual(['Grizzly Bears']);
  });
});

describe('tokens are what the text says', () => {
  it('Lathril makes that many 1/1 green Elf Warriors', () => {
    const lathril = card('Lathril, Blade of the Elves');
    const s = settle(fire(table({ playerBattlefield: [lathril] }), { type: 'combatDamageToPlayer', controller: 'player', subject: lathril, payload: { damage: 2, defender: 'ai' } }));
    const tokens = s.playerBattlefield.filter(c => c.isToken);
    expect(tokens.map(t => [t.typeLine, Number(t.power), Number(t.toughness), t.color])).toEqual(Array(2).fill(['Token Creature — Elf Warrior', 1, 1, 'green']));
  });
});
