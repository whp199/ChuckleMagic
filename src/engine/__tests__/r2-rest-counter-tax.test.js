// "Counter target spell unless its controller pays {X}": X is what the caster
// paid (CR 107.3a), and the sentence after it says where the spell goes.
import { describe, it, expect } from 'vitest';
import { table, act, settle, names, card, announce } from './r2-rest.fixture';

const answer = (name, { x, left }) => {
  const seats = table({ ai2: { hand: ['Divination'], lib: ['Island', 'Island', 'Island'] }, ai: { hand: [name] } });
  let s = announce(seats, 'ai2', 'Divination');
  s = { ...s, priorityPlayer: 'ai', ai2ManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: left } };
  return settle(act(s, { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId, targetCardId: s.stack[0].instanceId, ...(x === undefined ? {} : { xValue: x }) }));
};

describe('a counterspell that may be paid for', () => {
  for (const name of ['Clash of Wills', 'Logic Knot', 'Syncopate']) {
    it(`${name} with X = 3 counters when two mana are left and not when five are`, () => {
      const short = answer(name, { x: 3, left: 2 });
      expect(short.ai2Hand).toHaveLength(0);
      expect(names(answer(name, { x: 3, left: 5 }), 'ai2', 'Hand')).toHaveLength(2);
    });
  }
  it('Syncopate and No More Lies exile the spell, Mana Leak does not (CR 701.6a)', () => {
    for (const [name, x] of [['Syncopate', 3], ['No More Lies']]) {
      const s = answer(name, { x, left: 0 });
      expect(names(s, 'ai2', 'Exile')).toEqual(['Divination']);
      expect(names(s, 'ai2', 'Graveyard')).toEqual([]);
    }
    const leak = answer('Mana Leak', { left: 0 });
    expect(names(leak, 'ai2', 'Graveyard')).toEqual(['Divination']);
    expect(names(leak, 'ai2', 'Exile')).toEqual([]);
  });
  it('a printed amount is not touched', () => {
    expect(card('Mana Leak').rulesText).toMatch(/\{3\}/);
    expect(names(answer('Mana Leak', { left: 3 }), 'ai2', 'Hand')).toHaveLength(2);
  });
});
