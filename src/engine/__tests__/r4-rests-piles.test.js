// A merged permanent that leaves the battlefield is its cards again, and every one of them goes where it goes
// (CR 729.3, 702.140). `settle` of the table fails on a card that is in two places or in none.
import { describe, it, expect } from 'vitest';
import { mergeOnto } from '../mutate';
import { activate, card, cast, names, table } from './r4-rests-table.fixture';

const LANDS = ['Forest', 'Forest', 'Forest', 'Forest'];
/** `player` controls Grizzly Bears with a Vulpikeet under or over them; `ai` has `hand`. */
const setup = (onTop, hand, more = {}) => {
  const s = table({ ai: { hand, lib: LANDS, ...more.ai }, player: { bf: [mergeOnto(card('Grizzly Bears', 'player'), card('Vulpikeet', 'player'), onTop)], lib: LANDS, ...more.player } });
  expect(s.playerBattlefield[0].mergedCards).toHaveLength(2);
  return s;
};
const PILE = ['Grizzly Bears', 'Vulpikeet'];
const cardsIn = (s, seat, zone) => names(s, seat, zone).filter(n => PILE.includes(n)).sort();
const where = s => Object.fromEntries(['player', 'ai'].flatMap(seat => ['Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library'].map(z => [`${seat} ${z}`, cardsIn(s, seat, z)])).filter(([, l]) => l.length));

for (const onTop of [true, false]) describe(`a Vulpikeet ${onTop ? 'on top of' : 'under'} Grizzly Bears`, () => {
  const aim = s => ({ targets: [s.playerBattlefield[0].instanceId] });
  const by = (spell, more) => { const s = setup(onTop, [spell], more); return where(cast(s, spell, aim(s))); };
  it.each([
    ['Murder', 'Graveyard'], ['Swords to Plowshares', 'Exile'], ['Unsummon', 'Hand'], ['Totally Lost', 'Library'], ['Time Ebb', 'Library']
  ])('%s: both to the %s', (spell, zone) => expect(by(spell)).toEqual({ [`player ${zone}`]: PILE }));
  it.each([['Wrath of God', 'Graveyard'], ['Evacuation', 'Hand'], ['Hallowed Burial', 'Library'], ['Living Death', 'Graveyard']])('%s: both to the %s', (spell, zone) =>
    expect(where(cast(setup(onTop, [spell]), spell))).toEqual({ [`player ${zone}`]: PILE }));
  it('Banisher Priest exiles both and gives both back when it leaves', () => {
    const s = setup(onTop, ['Banisher Priest', 'Murder']), away = cast(s, 'Banisher Priest', aim(s));
    expect(where(away)).toEqual({ 'player Exile': PILE });
    expect(where(cast(away, 'Murder', { targets: ['Banisher Priest'] }))).toEqual({ 'player Battlefield': PILE });
  });
  it('stolen and killed, both go to their owner\'s graveyard', () => {
    const s = setup(onTop, ['Control Magic', 'Murder']), id = s.playerBattlefield[0].instanceId;
    const taken = cast(s, 'Control Magic', aim(s));
    expect(taken.aiBattlefield.map(c => c.instanceId)).toContain(id);
    expect(where(cast(taken, 'Murder', { targets: [id] }))).toEqual({ 'player Graveyard': PILE });
  });
  it('sacrificed for a cost', () => {
    const s = table({ ai: { bf: ['Bubbling Cauldron', mergeOnto(card('Grizzly Bears'), card('Vulpikeet'), onTop)] } });
    expect(where(activate(s, 'Bubbling Cauldron', /Sacrifice a creature:/))).toEqual({ 'ai Graveyard': PILE });
  });
});
