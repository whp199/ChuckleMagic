// The enters ability and the offspring trigger are put on the stack together,
// each with its target (CR 603.3d, 702.175a): the original's cannot be meant
// for the token, which is not there yet. The token's own may be.
import { describe, it, expect } from 'vitest';
import { card, table, human, settle, size, named } from './r2-triggers.fixture';
import { resolveSpell } from './play-table.fixture';
import { triggerTargetSpec } from '../abilities';
import { computeStatics } from '../statics';

const cast = (name, copies, seat = 'player') => {
  const s = table({ [seat]: { bf: ['Elite Vanguard'], hand: [card(name, seat, { squadCount: copies })] } });
  return resolveSpell(seat === 'player' ? human(s, seat) : s, name, {}, seat);
};
const aims = (s, item, seat = 'player') => {
  const spec = triggerTargetSpec(item.card.ability, item.card.originalCard);
  return s[`${seat}Battlefield`].filter(c => spec.legal(c, computeStatics(s), s, seat, item.card.originalCard)).map(c => `${c.isToken ? 'token ' : ''}${c.name}`);
};

describe('a trigger is aimed before the copies of its permanent come', () => {
  it.each(['Splash Lasher', 'Intrepid Rabbit', 'Finch Formation'])('%s cannot aim at its offspring, the offspring can', name => {
    const s = cast(name, 1);
    expect(s.stack).toHaveLength(2);
    expect(aims(s, s.stack[0])).toEqual(['Elite Vanguard', name]);
    expect(aims(s, s.stack[1])).toEqual(['Elite Vanguard', name, `token ${name}`]);
  });
  it('without offspring nothing is kept out', () => {
    const s = cast('Intrepid Rabbit', 0);
    expect(aims(s, s.stack[0])).toEqual(['Elite Vanguard', 'Intrepid Rabbit']);
  });
  it('a person who names the token anyway pumps nothing', () => {
    const s = cast('Intrepid Rabbit', 1), token = s.playerBattlefield.find(c => c.isToken);
    const done = settle({ ...s, stack: [{ ...s.stack[0], targetCardId: token.instanceId }] });
    expect(size(done, token.instanceId)).toBe('1/1');
    const vanguard = named(s, 'player', 'Elite Vanguard')[0].instanceId;
    expect(size(settle({ ...s, stack: [{ ...s.stack[0], targetCardId: vanguard }] }), vanguard)).toBe('3/2');
  });
});
