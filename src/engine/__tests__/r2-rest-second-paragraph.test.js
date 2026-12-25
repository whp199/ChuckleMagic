// A spell follows all its instructions in the order written (CR 608.2c), also
// the ones in the paragraph after "deals damage to any target".
import { describe, it, expect } from 'vitest';
import { table, cast, names, named, life, idIn } from './r2-rest.fixture';

const lib = ['Island', 'Island', 'Island'];
describe('damage to any target, and then', () => {
  for (const [name, damage] of [['Zap', 1], ['Playful Shove', 1], ['Ember Shot', 3]]) {
    it(`${name} draws after its damage, at a player and at a creature`, () => {
      const start = () => table({ ai: { hand: [name], lib }, ai2: { bf: ['Craw Wurm'] } });
      const face = cast(start(), name, { targets: ['ai2'] });
      expect(life(face, 'ai2')).toBe(40 - damage);
      expect(names(face, 'ai', 'Hand')).toEqual(['Island']);
      const creature = cast(start(), name, { targets: ['Craw Wurm'] });
      expect(named(creature, 'ai2', 'Craw Wurm')[0].damageMarked ?? named(creature, 'ai2', 'Craw Wurm')[0].damage).toBe(damage);
      expect(names(creature, 'ai', 'Hand')).toEqual(['Island']);
    });
  }
  it('Choco-Comet makes its Bird', () => {
    const s = cast(table({ ai: { hand: ['Choco-Comet'], lib } }), 'Choco-Comet', { targets: ['ai2'], xValue: 2 });
    expect(life(s, 'ai2')).toBe(38);
    expect(s.aiBattlefield).toHaveLength(1);
  });
  it('Pyrrhic Blast deals damage equal to the power of the creature that was sacrificed for it (CR 608.2h)', () => {
    const s = table({ ai: { hand: ['Pyrrhic Blast'], lib, bf: ['Hill Giant'] } });
    const id = idIn(s, 'ai', 'Battlefield', 'Hill Giant');
    const r = cast(s, 'Pyrrhic Blast', { targets: ['ai2'], sacrificeCardIds: [id], costCardIds: [id] });
    expect(life(r, 'ai2')).toBe(37);
    expect(names(r, 'ai', 'Hand')).toEqual(['Island']);
  });
  it('Lightning Bolt still only deals its damage', () => {
    const s = cast(table({ ai: { hand: ['Lightning Bolt'], lib } }), 'Lightning Bolt', { targets: ['ai2'] });
    expect(life(s, 'ai2')).toBe(37);
    expect(names(s, 'ai', 'Hand')).toEqual([]);
  });
});
