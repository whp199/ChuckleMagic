// CR 614.5, 616.1f: a doubler applies once to a draw and never to the cards it added; the other doublers still do.
import { describe, it, expect } from 'vitest';
import { drawCards } from '../../services/gameEngine';
import { cast, table } from './r5-deaths-table.fixture';

const MANY = Array.from({ length: 30 }, () => 'Forest');
const divination = (bf, ai2 = {}) => cast(table({ ai: { bf, hand: ['Divination'], lib: MANY }, ai2: { lib: MANY, ...ai2 } }), 'Divination');
const drawn = (s, seat = 'ai') => 30 - s[`${seat}Library`].length;
const [A, T, R] = ["Alhammarret's Archive", "Teferi's Ageless Insight", 'Thought Reflection'];

describe('Divination draws two', () => {
  it.each([[[A], 4], [[A, T], 8], [[R, R], 8], [[A, T, R], 16], [['Phial of Galadriel'], 3], [['Phial of Galadriel', A], 6]])('with %j: %i cards', (bf, n) => {
    expect(drawn(divination(bf))).toBe(n);
  });
  it("a Notion Thief's own doublers count for the draws it takes", () => {
    const s = divination([A], { bf: ['Notion Thief', A, T] });
    expect([drawn(s), drawn(s, 'ai2')]).toEqual([0, 8]);
  });
});

it('the first card of the draw step is not doubled by the Archive, the one Thought Reflection adds is', () => {
  const draw = bf => drawn(drawCards(table({ ai: { bf, lib: MANY } }, { currentPhase: 'draw' }), 'ai', 1));
  expect([draw([A]), draw([A, T]), draw([R]), draw([R, A])]).toEqual([1, 1, 2, 3]);
});
