// 0.101: what a card object prints is read once and kept, which made a big
// board several times faster. A card that is written on in place is read
// again, and no caller can change what another one gets.
import { describe, it, expect } from 'vitest';
import { compileAbilities } from '../abilities';

const card = () => ({ instanceId: 'kept', owner: 'ai', name: 'A Bear', typeLine: 'Creature — Bear', rulesText: '{T}: Add {G}.', power: '2', toughness: '2' });
const kinds = (c) => compileAbilities(c).map(a => a.raw);

describe('the abilities kept for a card object', () => {
  it('are the same as a fresh reading', () => {
    const c = card();
    compileAbilities(c);
    expect(compileAbilities(c)).toEqual(compileAbilities({ ...c }));
  });

  it('are read again when a field is changed, added or taken away', () => {
    const c = card();
    expect(kinds(c)).toEqual(['{T}: Add {G}.']);
    c.rulesText = 'When this creature dies, draw a card.';
    expect(kinds(c)).toEqual(['When this creature dies, draw a card.']);
    c.name = 'Another Bear'; c.extra = true;
    expect(compileAbilities(c)).toEqual(compileAbilities({ ...c }));
    delete c.extra; delete c.rulesText;
    expect(kinds(c)).toEqual([]);
  });

  it('are a list of the caller\'s own', () => {
    const c = card();
    compileAbilities(c).length = 0;
    expect(kinds(c)).toEqual(['{T}: Add {G}.']);
  });
});
