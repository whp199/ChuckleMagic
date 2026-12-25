// "All creatures able to block it do so" under a condition is a blocking requirement only while the condition holds
// (CR 509.1c, 611.3a).
import { it, expect } from 'vitest';
import { table } from './r2-rest.fixture';
import { requiredBlockPlan } from '../blockRequirements';

const attack = (aura, host, over = {}) => {
  const s = table({ ai: { bf: [host, aura], ...(over.gy ? { gy: over.gy } : {}) }, ai2: { bf: ['Hill Giant', 'Memnite'] } });
  const [beast] = s.aiBattlefield;
  return { ...s, aiBattlefield: s.aiBattlefield.map(c => (c === beast ? { ...c, attacking: true, attackingPlayer: 'ai2' } : { ...c, attachedTo: beast.instanceId })) };
};
const forced = state => requiredBlockPlan(state, 'ai2').assignments.length;

it('Gift of the Deity asks for blocks of a green creature only', () => {
  expect([forced(attack('Gift of the Deity', 'Craw Wurm')), forced(attack('Gift of the Deity', 'Hill Giant'))]).toEqual([2, 0]);
});

it("Seton's Desire does with seven cards in its controller's graveyard, not with six", () => {
  const cards = n => Array(n).fill('Forest');
  expect([7, 6].map(n => forced(attack("Seton's Desire", 'Hill Giant', { gy: cards(n) })))).toEqual([2, 0]);
});

it('Lure needs no condition', () => {
  expect(forced(attack('Lure', 'Hill Giant'))).toBe(2);
});
