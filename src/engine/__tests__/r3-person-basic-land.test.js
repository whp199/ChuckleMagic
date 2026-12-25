// "Search your library for a basic Plains card": the person could take any
// Plains, and of "a basic Forest or Island card" only a Forest (CR 701.23a,
// 205.4c: basic is a supertype, no part of the land type).
import { describe, it, expect } from 'vitest';
import { card, table, fires, resolve, names } from './r3-person.fixture';
import { matchesSearchFilter } from '../abilities';
import { parseLandRamp } from '../effects';

const lands = ['Tundra', 'Plains', 'Island', 'Forest', 'Swamp'];
const asked = (name) => {
  const s = table({ player: { bf: [name], lib: lands }, ai: { bf: ['Forest', 'Forest'] } });
  return resolve(fires(s, name)).requests[0];
};
const takes = (request) => lands.filter(n => matchesSearchFilter(card(n), request.cardFilter));

describe('a search for a basic land of a named type', () => {
  it('Loyal Warhound finds a basic Plains, not Tundra', () => { expect(takes(asked('Loyal Warhound'))).toEqual(['Plains']); });
  it('Quandrix Cultivator finds a basic Forest or a basic Island', () => { expect(takes(asked('Quandrix Cultivator'))).toEqual(['Island', 'Forest']); });
  it('a computer seat is held to the same words', () => {
    const s = table({ ai: { bf: ['Loyal Warhound'], lib: ['Tundra', 'Plains'] }, player: { bf: ['Forest', 'Forest'] } }, { activePlayer: 'ai', priorityPlayer: 'ai' });
    const done = resolve(fires(s, 'Loyal Warhound', { seat: 'ai' })).state;
    expect(names(done.aiBattlefield)).toContain('Plains');
    expect(names(done.aiBattlefield)).not.toContain('Tundra');
  });
  it('"a Plains card" without "basic" still takes Tundra', () => {
    const spec = parseLandRamp('Search your library for a Plains card, put it onto the battlefield, then shuffle.');
    expect(spec).toMatchObject({ basicOnly: false, subtype: 'plains' });
    expect(spec.basic).toBeUndefined();
  });
});
