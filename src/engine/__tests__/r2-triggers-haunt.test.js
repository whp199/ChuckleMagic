import { describe, it, expect } from 'vitest';
import { card, change, idOf, names, settle, table, waiting } from './r2-triggers.fixture';

const dies = (s, name) => change(s, [{ type: 'MOVE_CARD', cardId: idOf(s, name), to: 'graveyard' }]);
const HAUNT = ['Blind Hunter', 'Belfry Spirit', 'Orzhov Pontiff', 'Absolver Thrull', 'Orzhov Euthanist', 'Graven Dominator', 'Exhumer Thrull'];

describe('"the creature it haunts dies" is heard from exile only (CR 702.55c)', () => {
  it.each(HAUNT)('%s on the battlefield is not woken by another creature\'s death', name => {
    const s = dies(table({ ai: { bf: [name, 'Grizzly Bears'], gy: ['Hill Giant'] }, ai2: { bf: ['Savannah Lions'] } }), 'Grizzly Bears');
    expect(waiting(s)).toEqual([]);
    expect(waiting(dies(s, 'Savannah Lions'))).toEqual([]);
  });
  it('Belfry Spirit: its own death haunts a creature, and that one\'s death makes the Bats', () => {
    let s = dies(table({ ai: { bf: ['Belfry Spirit'] }, ai2: { bf: ['Savannah Lions'] } }), 'Belfry Spirit');
    expect(waiting(s)).toEqual(['Belfry Spirit']);
    s = settle(s);
    expect(names(s, 'ai', 'ex')).toEqual(['Belfry Spirit']);
    s = dies(s, 'Savannah Lions');
    expect(waiting(s)).toEqual(['Belfry Spirit']);
    expect(settle(s).aiBattlefield.map(c => c.typeLine)).toEqual(Array(2).fill(expect.stringMatching(/Bat/)));
  });
  it('and a different creature\'s death makes none', () => {
    const s = settle(dies(table({ ai: { bf: ['Belfry Spirit'] }, ai2: { bf: ['Savannah Lions'] } }), 'Belfry Spirit'));
    expect(waiting(dies({ ...s, ai3Battlefield: [card('Grizzly Bears', 'ai3')] }, 'Grizzly Bears'))).toEqual([]);
  });
});
