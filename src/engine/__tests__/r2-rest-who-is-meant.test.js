// "That player", "each other player" and X in the instructions of a spell.
import { describe, it, expect } from 'vitest';
import { table, cast, names, count, life } from './r2-rest.fixture';

const lib = ['Island', 'Island', 'Island', 'Island'];
describe('the player an instruction names', () => {
  it('Compulsive Research: the player who drew discards, not its caster (CR 608.2c)', () => {
    const s = cast(table({ ai: { hand: ['Compulsive Research', 'Hill Giant', 'Craw Wurm'], lib }, ai2: { hand: ['Hill Giant', 'Craw Wurm'], lib: ['Swamp', 'Divination', 'Forest', 'Island'] } }),
      'Compulsive Research', { targets: ['ai2'] });
    expect(names(s, 'ai', 'Hand')).toEqual(['Hill Giant', 'Craw Wurm']);
    // Five cards, and one land card discarded instead of two cards.
    expect(count(s, 'ai2', 'Hand')).toBe(4);
    expect(count(s, 'ai2', 'Graveyard')).toBe(1);
  });
  it('… also when its caster is that player', () => {
    const s = cast(table({ ai: { hand: ['Compulsive Research', 'Hill Giant'], lib } }), 'Compulsive Research', { targets: ['ai'] });
    expect(count(s, 'ai', 'Hand')).toBe(3);
  });
  it('Words of Wisdom: each other player draws a card', () => {
    const s = cast(table({ ai: { hand: ['Words of Wisdom'], lib }, ai2: { lib }, ai3: { lib }, player: { lib } }), 'Words of Wisdom');
    expect(['ai', 'ai2', 'ai3', 'player'].map(seat => count(s, seat, 'Hand'))).toEqual([2, 1, 1, 1]);
  });
  it('Psychic Drain mills the X that was paid and gains as much (CR 107.3a)', () => {
    const s = cast(table({ ai: { hand: ['Psychic Drain'] }, ai2: { lib } }), 'Psychic Drain', { targets: ['ai2'], xValue: 2 });
    expect([count(s, 'ai2', 'Graveyard'), count(s, 'ai2', 'Library'), life(s, 'ai')]).toEqual([2, 2, 42]);
  });
});
