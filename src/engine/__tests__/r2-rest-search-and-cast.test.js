// Pyre of Heroes finds a creature of a shared type, one mana value up; Chaos Wand's card is cast at once or not at all.
import { describe, it, expect } from 'vitest';
import { table, activate, names, count } from './r2-rest.fixture';

describe('Pyre of Heroes', () => {
  const lib = ['Hill Giant', 'Goblin Chieftain', 'Craw Wurm', 'Grizzly Bears'];
  const give = name => { const s = table({ ai: { bf: ['Pyre of Heroes', name], lib } }); return activate(s, 'Pyre of Heroes', /Search/, { costChoices: { 2: [s.aiBattlefield[1].instanceId] } }); };
  it('finds the Goblin of mana value 3 for a Goblin of mana value 2 (CR 608.2h: its last known types)', () => {
    expect(names(give('Goblin Piker'), 'ai', 'Battlefield')).toEqual(['Pyre of Heroes', 'Goblin Chieftain']);
  });
  it('finds nothing for a Bear: the cards of mana value 3 share no type with it', () => {
    const s = give('Grizzly Bears');
    expect(names(s, 'ai', 'Battlefield')).toEqual(['Pyre of Heroes']);
    expect(count(s, 'ai', 'Library')).toBe(4);
  });
});

describe('Chaos Wand', () => {
  it('a computer seat casts the card while the ability resolves, the rest go under that library (CR 608.2g)', () => {
    const s = activate(table({ ai: { bf: ['Chaos Wand'], lib: ['Island', 'Island', 'Island'] }, ai2: { lib: ['Forest', 'Divination', 'Island'] } }), 'Chaos Wand', /Target/, { targets: ['ai2'] });
    expect(count(s, 'ai', 'Hand')).toBe(2);
    expect(names(s, 'ai2', 'Library')).toEqual(['Island', 'Forest']);
    expect(names(s, 'ai2', 'Exile')).toEqual([]);
  });
  it('with no such card the whole library is exiled and goes back under itself', () => {
    const s = activate(table({ ai: { bf: ['Chaos Wand'] }, ai2: { lib: ['Forest', 'Island'] } }), 'Chaos Wand', /Target/, { targets: ['ai2'] });
    expect([count(s, 'ai2', 'Library'), count(s, 'ai2', 'Exile')]).toEqual([2, 0]);
  });
});
