// "The number of differently named lands you control": the names among them,
// each counted once (CR 201.2), and only among lands.
import { describe, it, expect } from 'vitest';
import { table, activate, cast, names, size, life } from './r2-rest.fixture';
import { parseCountPhrase, evaluateCount } from '../statics';

describe('differently named lands', () => {
  it('size Awakened Amalgam and Captain Pike, not by twice the same name and not by a creature', () => {
    for (const name of ['Awakened Amalgam', 'Captain Pike, Fullness of Time']) {
      expect(size(table({ ai: { bf: [name, 'Forest', 'Plains', 'Forest', 'Hill Giant'] } }), name)).toBe('2/2');
      expect(size(table({ ai: { bf: [name, 'Forest', 'Plains', 'Island'] } }), name)).toBe('3/3');
    }
  });
  it('All-Fates Scroll draws and Christine Chapel gains as many', () => {
    const s = table({ ai: { hand: ['Christine Chapel, Combat Medic'], lib: ['Island', 'Island', 'Island', 'Island'], bf: ['All-Fates Scroll', 'Forest', 'Plains', 'Forest'] } });
    expect(names(activate(s, 'All-Fates Scroll', /Draw X/), 'ai', 'Hand').filter(n => n === 'Island')).toHaveLength(2);
    expect(life(cast(s, 'Christine Chapel, Combat Medic'), 'ai')).toBe(42);
  });
  it('a plain count is as it was', () => {
    const s = table({ ai: { bf: ['Forest', 'Plains', 'Forest'] } });
    expect(evaluateCount(parseCountPhrase('lands you control'), s, 'ai')).toBe(3);
    expect(evaluateCount(parseCountPhrase('differently named lands you control'), s, 'ai')).toBe(2);
  });
});
