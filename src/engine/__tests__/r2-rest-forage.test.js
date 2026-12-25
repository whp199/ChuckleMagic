// "Forage" is "Exile three cards from your graveyard or sacrifice a Food" (CR 701.61a), and it is a cost like any other.
import { it, expect } from 'vitest';
import { card, table, names, play } from './r2-rest.fixture';
import { compileAbilities } from '../abilities';
import { getManaProduction } from '../../services/rules';

const food = () => card('Bonesplitter', 'ai', { name: 'Food', typeLine: 'Artifact — Food', rulesText: '' });
const board = z => table({ ai: { bf: ['Thornvault Forager', ...(z.bf || [])], gy: z.gy || [] } });
const forage = (s, way) => play(s, { type: 'ACTIVATE_ABILITY', cardId: s.aiBattlefield[0].instanceId, manaColors: 'WU',
  abilityId: compileAbilities(s.aiBattlefield[0]).find(a => a.costs.some(c => c.kind === way)).id });

it('Thornvault Forager: a tap alone makes one green mana, for a payment too', () => {
  expect(getManaProduction(card('Thornvault Forager'), {}).options.map(o => [o.bundle.G, Object.values(o.bundle).reduce((a, b) => a + b, 0)])).toEqual([[1, 1]]);
});

it('three cards of the graveyard pay for two mana, two do not', () => {
  const s = board({ gy: ['Forest', 'Hill Giant', 'Island'] }), after = forage(s, 'exile');
  expect(names(after, 'ai', 'Exile')).toEqual(['Forest', 'Hill Giant', 'Island']);
  const more = Object.keys(s.aiManaPool).reduce((n, k) => n + after.aiManaPool[k] - s.aiManaPool[k], 0);
  expect(more).toBe(2);
  expect(() => forage(board({ gy: ['Forest', 'Hill Giant'] }), 'exile')).toThrow(/3 cards/);
});

it('and so does a Food, but no other artifact', () => {
  expect(names(forage(board({ bf: [food()] }), 'sacrifice'), 'ai', 'Battlefield')).toEqual(['Thornvault Forager']);
  expect(() => forage(board({ bf: ['Bonesplitter'] }), 'sacrifice')).toThrow(/Food/);
});
