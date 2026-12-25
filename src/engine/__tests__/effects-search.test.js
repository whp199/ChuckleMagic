// What a search finds, how the find enters, and what is printed around the
// search. CR 608.2c: the instructions of a spell or ability are followed in the
// order written, so what stands behind a search is done after it, and read off
// the board with the find on it.
import { describe, it, expect } from 'vitest';
import { card, table, cast, activate, named, names, has, human, resolveSpell } from './play-table.fixture';
import { soleSearchSpec, compileAbilities, matchesSearchFilter } from '../abilities';
import { completeLibraryEntry } from '../libraryEntry';

const lands = n => Array.from({ length: n }, () => 'Forest');

describe('a land search and what is printed behind it', () => {
  it('Fabled Passage untaps the land it finds with four or more lands, and only then', () => {
    const found = n => {
      const s = activate(table({ ai: { bf: ['Fabled Passage', ...lands(n)], lib: ['Grizzly Bears', 'Island'] } }), 'Fabled Passage', /search your library/i);
      return [names(s, 'ai', 'Graveyard'), named(s, 'ai', 'Island').map(c => c.tapped)];
    };
    // The land found counts itself: three others make four.
    expect(found(3)).toEqual([['Fabled Passage'], [false]]);
    expect(found(2)).toEqual([['Fabled Passage'], [true]]);
  });

  it('Demolition Field lets the land\'s controller and then you find a basic land', () => {
    const s = activate(table({ ai: { bf: ['Demolition Field'], lib: ['Forest'] }, ai2: { bf: ['Gruul Guildgate'], lib: ['Grizzly Bears', 'Island'] } }),
      'Demolition Field', /destroy target nonbasic land/i, { targets: ['Gruul Guildgate'] });
    expect([names(s, 'ai2', 'Graveyard'), names(s, 'ai2', 'Battlefield'), names(s, 'ai', 'Battlefield'), names(s, 'ai', 'Graveyard')])
      .toEqual([['Gruul Guildgate'], ['Island'], ['Forest'], ['Demolition Field']]);
    expect([named(s, 'ai2', 'Island')[0].tapped, named(s, 'ai', 'Forest')[0].tapped]).toEqual([false, false]);
  });

  it('Many Partings, Environmental Sciences and Attune with Aether do both halves', () => {
    const after = name => cast(table({ ai: { hand: [name], lib: ['Grizzly Bears', 'Forest'], life: 20 } }), name);
    const food = after('Many Partings'), life = after('Environmental Sciences'), energy = after('Attune with Aether');
    expect([names(food, 'ai', 'Hand'), names(food, 'ai', 'Battlefield').map(n => n.replace(' Token', '')), names(food, 'ai', 'Graveyard')])
      .toEqual([['Forest'], ['Food'], ['Many Partings']]);
    expect([names(life, 'ai', 'Hand'), life.aiLife]).toEqual([['Forest'], 22]);
    expect([names(energy, 'ai', 'Hand'), energy.playerCounters.ai.energy]).toEqual([['Forest'], 2]);
  });

  it('a person who searches gets the second half once the search is done', () => {
    const s = settleFor('Many Partings', ['Grizzly Bears', 'Forest']);
    expect(s.requests[0]).toMatchObject({ type: 'search', afterSearchEffects: [{ kind: 'token', subtype: 'Food' }] });
    expect(names(s, 'player', 'Battlefield')).toEqual([]);
    const lib = s.playerLibrary, done = completeLibraryEntry({ ...s, requests: undefined }, { controller: 'player', assignments: { hand: [lib[1]] }, newLibrary: [lib[0]],
      request: { ...s.requests[0], card: s.stack.at(-1).card, newStack: [] } });
    expect([names(done, 'player', 'Hand'), names(done, 'player', 'Battlefield').length, names(done, 'player', 'Graveyard')]).toEqual([['Forest'], 1, ['Many Partings']]);
  });

  it('Hour of Promise counts its Deserts after the search', () => {
    const zombies = bf => names(cast(table({ ai: { hand: ['Hour of Promise'], bf, lib: ['Desert', 'Forest'] } }), 'Hour of Promise'), 'ai', 'Battlefield').filter(n => /Zombie/.test(n)).length;
    expect([zombies(['Desert', 'Desert']), zombies(['Desert'])]).toEqual([2, 0]);
  });

  it('Savage Order protects the creature it found', () => {
    const s = resolveSpell(table({ ai: { hand: ['Savage Order'], lib: ['Grizzly Bears', card('Hill Giant', 'ai', { typeLine: 'Creature — Dinosaur' })] } }), 'Savage Order');
    expect([names(s, 'ai', 'Battlefield'), has(s, 'Hill Giant', 'indestructible')]).toEqual([['Hill Giant'], true]);
  });

  it('Proctor\'s Gaze and Ral\'s Dispersal bounce first', () => {
    const gaze = cast(table({ ai: { hand: ["Proctor's Gaze"], lib: ['Forest'] }, ai2: { bf: ['Grizzly Bears'] } }), "Proctor's Gaze", { targets: ['Grizzly Bears'] });
    expect([names(gaze, 'ai2', 'Hand'), names(gaze, 'ai', 'Battlefield'), named(gaze, 'ai', 'Forest')[0].tapped]).toEqual([['Grizzly Bears'], ['Forest'], true]);
    const ral = cast(table({ ai: { hand: ["Ral's Dispersal"], lib: ['Mind Stone', 'Ral, Caller of Storms'] }, ai2: { bf: ['Grizzly Bears'] } }), "Ral's Dispersal", { targets: ['Grizzly Bears'] });
    expect([names(ral, 'ai2', 'Hand'), names(ral, 'ai', 'Hand')]).toEqual([['Grizzly Bears'], ['Ral, Caller of Storms']]);
  });
});

describe('the kicked search', () => {
  it('Grow from the Ashes puts one land onto the battlefield untapped, two when it was kicked', () => {
    const found = kicked => cast(table({ ai: { hand: ['Grow from the Ashes'], lib: ['Forest', 'Island', 'Mountain'] } }), 'Grow from the Ashes', kicked ? { kicked: true } : {}).aiBattlefield.map(c => [c.name, c.tapped]);
    expect([found(false), found(true)]).toEqual([[['Forest', false]], [['Forest', false], ['Island', false]]]);
  });
});

describe('a text with more in it than a land search', () => {
  it('Nissa\'s Renewal is not cut down to the search', () => {
    const s = cast(table({ ai: { hand: ["Nissa's Renewal"], lib: ['Forest', 'Island', 'Mountain'], life: 10 } }), "Nissa's Renewal");
    expect([names(s, 'ai', 'Battlefield').length, s.aiLife]).toEqual([3, 17]);
  });
});

describe('a search for a card by its name (CR 201.2a)', () => {
  const filterOf = name => soleSearchSpec([compileAbilities(card(name)).find(a => (a.effects || []).some(e => e.kind === 'search'))]).filter;
  it('Squadron Hawk finds Squadron Hawks and nothing else', () => {
    const s = cast(table({ ai: { hand: ['Squadron Hawk'], lib: ['Colossal Dreadmaw', 'Squadron Hawk', 'Mind Stone', 'Squadron Hawk'] } }), 'Squadron Hawk');
    expect(names(s, 'ai', 'Hand')).toEqual(['Squadron Hawk', 'Squadron Hawk']);
    const none = cast(table({ ai: { hand: ['Squadron Hawk'], lib: ['Colossal Dreadmaw', 'Mind Stone'] } }), 'Squadron Hawk');
    expect(names(none, 'ai', 'Hand')).toEqual([]);
  });
  it('Chandra\'s Outburst looks for its Chandra in the graveyard too', () => {
    const s = cast(table({ ai: { hand: ["Chandra's Outburst"], lib: ['Colossal Dreadmaw'], gy: ['Mind Stone', 'Chandra, Bold Pyromancer'] } }), "Chandra's Outburst", { targets: ['ai2'] });
    expect([s.ai2Life, names(s, 'ai', 'Hand')]).toEqual([36, ['Chandra, Bold Pyromancer']]);
  });
  it('a name beside a kind of card is either one', () => {
    const f = filterOf('Forging the Tyrite Sword');
    expect([card('Bonesplitter'), card('Mind Stone'), { ...card('Mind Stone'), name: 'Halvar, God of Battle' }].map(c => matchesSearchFilter(c, f))).toEqual([true, false, true]);
  });
});

function settleFor(name, lib) {
  return resolveSpell(human(table({ player: { hand: [name], lib } }, { activePlayer: 'player', priorityPlayer: 'player' }), 'player'), name, {}, 'player');
}
