// The person's search window reads the same filter as the engine: it took any
// land for "a snow land card" (Into the North), and a Wastes for "a land card
// with a basic land type" (Nervous Gardener).
import { describe, it, expect } from 'vitest';
import { card, table, spell, resolve } from './r3-person.fixture';
import { compileAbilities, matchesSearchFilter } from '../abilities';
import { buildSelectableCheck } from '../../components/librarySearchFilter';

const cards = ['Snow-Covered Forest', 'Forest', 'Wastes', 'Tundra', 'Grizzly Bears'];
const offered = (cardFilter) => cards.filter(n => buildSelectableCheck({ cardFilter })(card(n)));

describe('what the search window lets a person take', () => {
  it('Into the North: only the snow land', () => {
    const { requests } = resolve({ state: table({ player: { lib: cards } }), item: spell('Into the North') });
    expect(offered(requests[0].cardFilter)).toEqual(['Snow-Covered Forest']);
  });
  it('Nervous Gardener: a land with a basic land type, basic or not', () => {
    const search = compileAbilities({ ...card('Nervous Gardener'), instanceId: 'g' }).flatMap(a => a.effects || []).find(e => e.kind === 'search');
    expect(offered(search.filter)).toEqual(['Snow-Covered Forest', 'Forest', 'Tundra']);
  });
  it('is the engine\'s own answer, for a filter of several members too', () => {
    for (const filter of [{ any: true }, { types: ['land'] }, { types: ['land'], snow: true }, { anyOf: [{ types: ['creature'] }, { types: ['land'], basicOnly: true }] }, { types: ['creature'], powerMax: 1 }]) {
      expect(offered(filter)).toEqual(cards.filter(n => matchesSearchFilter(card(n), filter)));
    }
    expect(offered({ types: ['land'] })).toHaveLength(4);
  });
});
