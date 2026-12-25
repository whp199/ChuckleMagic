// A mode that does something to one creature and lets it deal damage to
// another has two targets, both chosen with the mode (CR 700.2, 601.2c). Read
// as two sentences the second target was never asked for and nothing was dealt.
import { describe, it, expect } from 'vitest';
import { table, card, cast, allowed, idOf, named, names, size, activate, line } from './play-table.fixture';

const at = (hand, theirs) => table({ ai: { hand: [hand], bf: ['Hill Giant'] }, ai2: { bf: theirs } });
const mode = (s, spell, index, targets) => cast(s, spell, { chosenModes: [index], targets });

describe('a counter or a pump, then the damage', () => {
  it('Archdruid\'s Charm: the counter first, the damage is the power after it', () => {
    const s = mode(at("Archdruid's Charm", ['Craw Wurm']), "Archdruid's Charm", 1, ['Hill Giant', 'Craw Wurm']);
    expect([size(s, 'Hill Giant'), names(s, 'ai2', 'Battlefield')]).toEqual(['4/4', []]);
  });
  it('Brokers Charm reaches a planeswalker too, and only until end of turn', () => {
    const start = table({ ai: { hand: ['Brokers Charm'], bf: ['Hill Giant'] }, ai2: { bf: [card('Nissa, Who Shakes the World', 'ai2', { counters: { loyalty: 5 } })] } });
    const s = mode(start, 'Brokers Charm', 0, ['Hill Giant', 'Nissa, Who Shakes the World']);
    expect([size(s, 'Hill Giant'), named(s, 'ai2', 'Nissa, Who Shakes the World')[0].counters.loyalty]).toEqual(['4/3', 1]);
  });
  it('is not cast without the second target', () => {
    const s = at("Archdruid's Charm", ['Craw Wurm']);
    const action = ids => ({ type: 'CAST_SPELL', cardId: idOf(s, "Archdruid's Charm"), chosenModes: [1], targetCardIds: ids });
    expect([allowed(s, action([idOf(s, 'Hill Giant')])), allowed(s, action([idOf(s, 'Craw Wurm'), idOf(s, 'Hill Giant')]))]).toEqual([false, false]);
  });
});

describe('what a loyalty ability says before its search', () => {
  it('Nissa, Who Shakes the World gives the emblem and finds every Forest', () => {
    const start = table({ ai: { bf: [card('Nissa, Who Shakes the World', 'ai', { counters: { loyalty: 9 } })], lib: ['Forest', 'Hill Giant', 'Forest', 'Island'] } });
    const s = activate(start, 'Nissa, Who Shakes the World', /^−8/);
    expect(named(s, 'ai', 'Forest').map(c => c.tapped)).toEqual([true, true]);
    expect(s.logHistory.some(l => /emblem/i.test(l) && /indestructible/.test(l))).toBe(true);
    expect(names(s, 'ai', 'Library').sort()).toEqual(['Hill Giant', 'Island']);
  });
});

describe('land types', () => {
  // CR 205.1a — the subtypes of a card type go only with that card type.
  it('Imprisoned in the Moon leaves a land the types of a land', () => {
    const under = name => { const host = card(name, 'ai2'); return line(table({ ai: { bf: [card('Imprisoned in the Moon', 'ai', { attachedTo: host.instanceId })] }, ai2: { bf: [host] } }), name); };
    expect([under('Gruul Guildgate'), under('Hill Giant')]).toEqual(['Land — Gate', 'Land']);
  });
  // CR 205.3i.
  it('Planar Nexus is a Planet and no Forest', () => {
    const s = table({ ai: { bf: ['Planar Nexus'] } });
    expect([/\bPlanet\b/.test(line(s, 'Planar Nexus')), /\bForest\b/.test(line(s, 'Planar Nexus'))]).toEqual([true, false]);
  });
});
