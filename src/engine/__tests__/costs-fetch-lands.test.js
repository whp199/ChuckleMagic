// Lands that fetch: the printed life is a cost, paid once as the ability is
// activated (CR 602.2b), and the ability activated is the one that resolves.
import { describe, it, expect } from 'vitest';
import { card, table, activate, drain, resolveTop, names, RICH } from './costs.fixture';
import { human, SEATS } from './deckd.fixture';
import { matchEffect } from '../effects';
import { buildSelectableCheck } from '../../components/librarySearchFilter';

const setup = (name, who, library, over = {}) => {
  const land = card(name, who);
  return { land, s: table(who, { [who + 'Battlefield']: [land], [who + 'Library']: library.map(n => card(n, who)), [who + 'ManaPool']: { ...RICH }, ...over }) };
};

describe('fetch lands pay their life once', () => {
  it.each(SEATS)('Polluted Delta costs %s one life, and finds an untapped Island', who => {
    const { land, s } = setup('Polluted Delta', who, ['Forest', 'Island', 'Swamp']);
    const activated = activate(s, who, land, 'Search your library');
    expect(activated[who + 'Life']).toBe(39);
    const done = drain(activated);
    expect(done[who + 'Life']).toBe(39);
    expect(done[who + 'Battlefield'].map(c => [c.name, c.tapped])).toEqual([['Island', false]]);
    expect(names(done[who + 'Graveyard'])).toEqual(['Polluted Delta']);
  });

  it('Prismatic Vista asks a person for a basic land and charges nothing more', () => {
    const { land, s } = setup('Prismatic Vista', 'player', ['Forest', 'Misty Rainforest']);
    const activated = human(activate(s, 'player', land, 'Search your library'), 'player');
    expect(activated.playerLife).toBe(39);
    const [request] = resolveTop(activated).requests;
    expect(request).toMatchObject({ type: 'fetchSearch', basicOnly: true, lifeCost: 0 });
    expect(request.slotConfig[0].tapped).toBe(false);
  });
});

describe('the ability activated is the one that resolves', () => {
  it.each(['ai', 'ai2'])('Foreboding Landscape cycled by %s draws a card and searches nothing', who => {
    const land = card('Foreboding Landscape', who);
    const s = table(who, { [who + 'Hand']: [land], [who + 'Library']: ['Divination', 'Forest', 'Island'].map(n => card(n, who)), [who + 'ManaPool']: { ...RICH } });
    const done = drain(activate(s, who, land, 'Cycling'));
    expect(names(done[who + 'Hand'])).toEqual(['Divination']);
    expect(names(done[who + 'Library'])).toEqual(['Forest', 'Island']);
    expect(done[who + 'Battlefield']).toEqual([]);
    expect(names(done[who + 'Graveyard'])).toEqual(['Foreboding Landscape']);
  });

  it('Foreboding Landscape and Bant Panorama find basic lands of their three types only', () => {
    for (const name of ['Foreboding Landscape', 'Bant Panorama']) {
      const { land, s } = setup(name, 'ai', ['Breeding Pool', 'Mountain', 'Island', 'Forest']);
      const done = drain(activate(s, 'ai', land, 'Search your library'));
      expect(done.aiBattlefield.map(c => [name, c.name, c.tapped])).toEqual([[name, 'Island', true]]);
    }
    const { land, s } = setup('Bant Panorama', 'player', ['Breeding Pool', 'Mountain', 'Island']);
    const [request] = resolveTop(human(activate(s, 'player', land, 'Search your library'), 'player')).requests;
    const offered = buildSelectableCheck({ ...request, sourceCard: land });
    expect(names(s.playerLibrary.filter(offered))).toEqual(['Island']);
  });

  it('Escape Tunnel’s other ability is no search', () => {
    const tunnel = card('Escape Tunnel');
    const item = raw => ({ name: 'Ability', typeLine: 'Activated Ability', isAbility: true, originalCard: tunnel, ability: { raw } });
    const [search, evasion] = tunnel.rulesText.split('\n');
    expect(matchEffect(item(search))?.id).toBe('fetch-land');
    expect(matchEffect(item(evasion))?.id).not.toBe('fetch-land');
  });
});

describe('the found land', () => {
  it('enters untapped from Rocky Tar Pit, which says so, and tapped from Evolving Wilds', () => {
    for (const [name, tapped] of [['Rocky Tar Pit', false], ['Evolving Wilds', true]]) {
      const { land, s } = setup(name, 'ai', ['Swamp']);
      const done = drain(activate(s, 'ai', land, 'Search your library'));
      expect(done.aiBattlefield.map(c => [name, c.name, c.tapped])).toEqual([[name, 'Swamp', tapped]]);
    }
  });

  it('has the named land type (CR 205.3i): Misty Rainforest is no Forest card', () => {
    const { land, s } = setup('Windswept Heath', 'ai', ['Misty Rainforest', 'Karplusan Forest', 'Breeding Pool']);
    expect(names(drain(activate(s, 'ai', land, 'Search your library')).aiBattlefield)).toEqual(['Breeding Pool']);
    const offered = buildSelectableCheck({ fetchSubtypes: ['forest', 'plains'], basicOnly: false });
    expect(names(s.aiLibrary.filter(offered))).toEqual(['Breeding Pool']);
  });
});
