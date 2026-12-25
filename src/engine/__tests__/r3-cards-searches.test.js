// A search reads every word of its sentence: no instruction is lost, and no
// restriction on the card is dropped.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { table, card, cast, activate, human, names, named, settle } from './r3-cards-table.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { completeLibraryEntry } from '../libraryEntry';

const LIB = ['Forest', 'Island', 'Hill Giant'];
const luck = value => vi.spyOn(Math, 'random').mockReturnValue(value);
afterEach(() => vi.restoreAllMocks());
const total = (s, seat) => s[`${seat}Hand`].length;
const read = (name, over = {}) => compileAbilities(card(name, 'ai', over)).flatMap(a => a.effects || []).map(e => e.kind);
const sorcery = rulesText => read('Gamble', { rulesText });

describe('search, then discard a card at random', () => {
  // The card found is one of those that may be discarded.
  it.each([[0, 'Opt'], [0.99, null]])('Gamble with luck %s', (value, lost) => {
    luck(value);
    const s = cast(table({ ai: { hand: ['Gamble', 'Opt'], lib: LIB } }), 'Gamble');
    const gone = names(s, 'ai', 'Graveyard').filter(n => n !== 'Gamble');
    expect([total(s, 'ai'), gone.length, s.aiLibrary.length]).toEqual([1, 1, 2]);
    if (lost) expect(gone).toEqual([lost]);
    else expect(gone).not.toContain('Opt');
  });

  it('Gamble with an empty hand discards what it found', () => {
    const s = cast(table({ ai: { hand: ['Gamble'], lib: ['Hill Giant'] } }), 'Gamble');
    expect([names(s, 'ai', 'Hand'), names(s, 'ai', 'Graveyard').sort()]).toEqual([[], ['Gamble', 'Hill Giant']]);
  });

  it('a person who casts Gamble finds a card, then discards one at random', () => {
    luck(0.99);
    const s0 = human(table({ player: { hand: ['Gamble', 'Opt'], lib: LIB } }, { activePlayer: 'player', priorityPlayer: 'player' }), 'player');
    const spell = s0.playerHand[0], rest = s0.playerHand.slice(1);
    const on = { ...s0, playerHand: rest, stack: [{ instanceId: 'g', controller: 'player', targetCardId: null, countered: false, card: spell }] };
    const request = resolveScriptedItem(on, on.stack[0]).requests?.[0];
    expect(request?.type).toBe('search');
    const found = on.playerLibrary.find(c => c.name === 'Hill Giant');
    const done = completeLibraryEntry({ ...on, stack: [] }, { controller: 'player', assignments: { hand: [found] },
      newLibrary: on.playerLibrary.filter(c => c !== found), request: { ...request, card: spell, newStack: [] } });
    expect([names(done, 'player', 'Hand'), names(done, 'player', 'Graveyard').sort()]).toEqual([['Opt'], ['Gamble', 'Hill Giant']]);
  });

  it('Curse-Marred Demon does it as it enters', () => {
    luck(0);
    const s = cast(table({ ai: { hand: ['Curse-Marred Demon', 'Opt'], lib: LIB } }), 'Curse-Marred Demon');
    expect([named(s, 'ai', 'Curse-Marred Demon').length, total(s, 'ai'), names(s, 'ai', 'Graveyard')]).toEqual([1, 1, ['Opt']]);
  });

  it('Cool but Rude does it at level 3, and its level 2 sees the discard', () => {
    luck(0);
    let s = table({ ai: { bf: ['Cool but Rude'], hand: ['Opt'], lib: LIB } });
    s = activate(activate(s, 'Cool but Rude', /Level 2/), 'Cool but Rude', /Level 3/);
    expect([total(s, 'ai'), names(s, 'ai', 'Graveyard'), s.playerLife, s.ai2Life, s.ai3Life]).toEqual([1, ['Opt'], 38, 38, 38]);
  });
});

describe('the whole sentence is read, or none of it', () => {
  it.each([
    'Search your library for a card, put it into your hand, shuffle, then sing a song.',
    "Search your library for a basic land card that doesn't share a land type with a land you control, put that card onto the battlefield, then shuffle.",
    'Search your library for up to two basic land cards and/or Wizard cards with flying, put them onto the battlefield tapped, then shuffle.'
  ])('%s', text => expect(sorcery(text)).toEqual(['unparsed']));

  it.each([
    'Search your library for a creature card, reveal it, then shuffle and put the card on top.',
    'Search your library for a card, put that card into your hand, then shuffle.',
    'Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.'
  ])('still reads %s', text => expect(sorcery(text)).toEqual(['search']));

  it('Hiveheart Shaman no longer fetches a land of a type it has', () => {
    expect(read('Hiveheart Shaman')).not.toContain('search');
    expect(read('Hiveheart Shaman')).toContain('unparsed');
  });
});

describe('what a land search may find', () => {
  const fetched = (name, lib) => names(cast(table({ ai: { hand: [name], lib } }), name), 'ai', 'Battlefield').filter(n => n !== name).sort();

  it('"and/or Gate cards" are found too', () => {
    expect(fetched('Circuitous Route', ['Selesnya Guildgate', 'Forest', 'Breeding Pool'])).toEqual(['Forest', 'Selesnya Guildgate']);
    expect(fetched('Circuitous Route', ['Selesnya Guildgate', 'Breeding Pool'])).toEqual(['Selesnya Guildgate']);
    expect(fetched('Map the Frontier', ['Desert', 'Breeding Pool'])).toEqual(['Desert']);
  });

  it('Karametra finds a Forest or a Plains', () => {
    const at = lib => { const s = settle(cast(table({ ai: { bf: ['Karametra, God of Harvests'], hand: ['Hill Giant'], lib } }), 'Hill Giant')); return named(s, 'ai', lib[0]).length; };
    expect([at(['Plains']), at(['Forest']), at(['Breeding Pool']), at(['Island'])]).toEqual([1, 1, 1, 0]);
  });

  it('Quandrix Cultivator finds only a basic Forest or Island', () => {
    expect(fetched('Quandrix Cultivator', ['Breeding Pool'])).toEqual([]);
    expect(fetched('Quandrix Cultivator', ['Breeding Pool', 'Island'])).toEqual(['Island']);
  });

  it("Gaea's Balance finds one land of each basic type", () => {
    const lands = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'];
    const s = cast(table({ ai: { bf: Array(5).fill('Forest'), hand: ["Gaea's Balance"], lib: [...lands, 'Forest', 'Opt'] } }), "Gaea's Balance");
    expect(names(s, 'ai', 'Battlefield').sort()).toEqual([...lands].sort());
  });
});
