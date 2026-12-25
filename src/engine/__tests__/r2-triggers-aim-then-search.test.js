// "Destroy target land. Its controller may search their library …": the search
// of an aimed trigger is done too, by the controller of what was aimed at
// (CR 608.2c, 608.2h), and what is found enters with the counters named.
import { describe, it, expect } from 'vitest';
import { card, table, settle, cast, names, human, named, activate, idOf } from './r2-triggers.fixture';

const enters = (name, { ai = {}, ...others }) => settle(cast(table({ ai: { hand: [name], ...ai }, ...others }), name));
const theirs = { bf: ['Command Tower'], lib: ['Shock', 'Plains'] };

describe('an aimed trigger that goes on to search', () => {
  it('the land it destroys is replaced: Sandworm, White Orchid Phantom, Magmatic Hellkite', () => {
    for (const name of ['Sandworm', 'White Orchid Phantom', 'Magmatic Hellkite']) {
      const s = enters(name, { ai2: theirs });
      expect([name, names(s, 'ai2', 'gy'), names(s, 'ai2', 'bf'), named(s, 'ai2', 'Plains')[0].tapped]).toEqual([name, ['Command Tower'], ['Plains'], true]);
      expect(names(s, 'ai', 'bf')).toEqual([name]);
    }
  });
  it('a person whose land it was is asked to search', () => {
    const s = settle(cast(human(table({ ai: { hand: ['Sandworm'] }, player: theirs }), 'player'), 'Sandworm'));
    expect(s.requests.map(r => [r.type, r.who])).toEqual([['search', 'player']]);
  });
  it('without a target nobody searches', () => {
    const s = enters('White Orchid Phantom', { ai2: { bf: ['Forest'], lib: ['Shock', 'Plains'] } });
    expect([names(s, 'ai2', 'bf'), names(s, 'ai2', 'lib').length]).toEqual([['Forest'], 2]);
  });
  it('Earthbender Ascension earthbends and then finds a land', () => {
    const s = enters('Earthbender Ascension', { ai: { bf: ['Forest'], lib: ['Shock', 'Plains'] } });
    expect([names(s, 'ai', 'bf').sort(), named(s, 'ai', 'Forest')[0].counters['+1/+1'], named(s, 'ai', 'Plains')[0].tapped])
      .toEqual([['Earthbender Ascension', 'Forest', 'Plains'], 2, true]);
  });
  it('the land found for Magmatic Hellkite has a stun counter, the one for Sandworm has none', () => {
    const stun = name => named(enters(name, { ai2: theirs }), 'ai2', 'Plains')[0].counters?.stun || 0;
    expect([stun('Magmatic Hellkite'), stun('Sandworm')]).toEqual([1, 0]);
  });
  it('the Spacecraft Captain Jean-Luc Picard finds has seven charge counters', () => {
    const crew = Array.from({ length: 6 }, () => card('Grizzly Bears', 'ai', { typeLine: 'Creature — Human Officer' }));
    const ship = card('Stone Golem', 'ai', { name: 'Probe Ship', typeLine: 'Artifact — Spacecraft', rulesText: '' });
    const s0 = table({ ai: { bf: ['Captain Jean-Luc Picard', ...crew], lib: ['Shock', ship] } });
    const s = settle(activate(s0, 'Captain Jean-Luc Picard', /Search/, { costChoices: { tapOther: [idOf(s0, 'Captain Jean-Luc Picard'), ...crew.map(c => c.instanceId)] } }));
    expect(named(s, 'ai', 'Probe Ship')[0]?.counters?.charge).toBe(7);
  });
});
