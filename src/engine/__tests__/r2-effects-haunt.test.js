// "When this creature enters or the creature it haunts dies" (CR 702.55): the
// creature it haunts, not any creature that dies while this one is in play.
import { describe, it, expect } from 'vitest';
import { table, cast, names } from './r2-effects-table.fixture';

describe('a haunt creature', () => {
  it.each([['Blind Hunter'], ['Belfry Spirit'], ['Orzhov Pontiff'], ['Exhumer Thrull']])('%s does nothing when another creature dies', haunter => {
    const s = table({ ai: { hand: ['Murder'], bf: [haunter], gy: ['Hill Giant'] }, ai2: { bf: ['Craw Wurm'] } });
    const z = cast(s, 'Murder', { targets: ['Craw Wurm'] });
    expect([z.aiLife, z.ai2Life, names(z, 'ai', 'Battlefield'), names(z, 'ai', 'Hand'), z.stack.length]).toEqual([40, 40, [haunter], [], 0]);
  });
  it('Blind Hunter drains as it enters', () => {
    const z = cast(table({ ai: { hand: ['Blind Hunter'] } }), 'Blind Hunter');
    expect([z.aiLife, z.playerLife + z.ai2Life + z.ai3Life]).toEqual([42, 118]);
  });
});
