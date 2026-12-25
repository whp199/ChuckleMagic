// "Nonbasic lands are Mountains" and "… every basic land type in addition …" both work on the types of a
// land, so the later one has the last word (CR 613.7); a basic land type brings its mana ability (CR 305.6-7).
import { describe, it, expect } from 'vitest';
import { act, card, settle, table } from './r5-zones.fixture';
import { effectiveTypeLine } from '../replacements';
import { computeStatics } from '../statics';
import { getManaProduction } from '../../services/rules';

const MOON = 'Blood Moon', DRYAD = 'Dryad of the Ilysian Grove', ALL = ['Forest', 'Island', 'Mountain', 'Plains', 'Swamp'];
const look = (s, name, seat = 'ai') => {
  const statics = computeStatics(s), land = s[`${seat}Battlefield`].find(c => c.name === name);
  const line = effectiveTypeLine(land, statics);
  const mana = getManaProduction(land, { battlefield: s[`${seat}Battlefield`], staticsMap: statics, gameState: s, controller: seat });
  return [ALL.filter(t => line.includes(t)).join(' '), [...new Set((mana?.options || []).flatMap(o => Object.entries(o.bundle).filter(([, n]) => n > 0).map(([c]) => c)))].sort().join('')];
};
const BASIC = [ALL.join(' '), 'BGRUW'], MOUNTAIN = ['Mountain', 'R'];

describe('Blood Moon and the five basic land types', () => {
  it.each([DRYAD, 'Prismatic Omen'])('%s newer: a nonbasic land has all five types and their mana', name => {
    expect(look(table({ ai: { bf: [MOON, 'Command Tower', name] } }), 'Command Tower')).toEqual(BASIC);
    expect(look(table({ ai: { bf: ['Command Tower', name], }, ai2: { bf: ['Magus of the Moon'] } }), 'Command Tower')).toEqual(MOUNTAIN);
  });

  it('Blood Moon newer: Mountains, and a basic land keeps all five', () => {
    const s = table({ ai: { bf: ['Command Tower', 'Forest', DRYAD, MOON] } });
    expect([look(s, 'Command Tower'), look(s, 'Forest')]).toEqual([MOUNTAIN, BASIC]);
  });

  it("only the lands of its controller, and what the card itself could do stays lost", () => {
    const s = table({ ai: { bf: [MOON, 'Wasteland', DRYAD] }, ai2: { bf: ['Tropical Island'] } });
    expect([look(s, 'Tropical Island', 'ai2'), look(s, 'Wasteland')]).toEqual([MOUNTAIN, BASIC]);
  });

  it('it is the entry that counts: the Omen cast now is the later one', () => {
    const s = table({ ai: { bf: [MOON, 'Command Tower'], hand: ['Prismatic Omen'] } });
    const done = settle(act(s, { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId }));
    expect(look(done, 'Command Tower')).toEqual(BASIC);
  });
});

it('Stormtide Leviathan makes every land an Island too, after Blood Moon only when it is newer', () => {
  expect(look(table({ ai: { bf: [MOON, 'Command Tower', 'Stormtide Leviathan'] } }), 'Command Tower')).toEqual(['Island Mountain', 'RU']);
  expect(look(table({ ai: { bf: ['Command Tower', 'Stormtide Leviathan', MOON] } }), 'Command Tower')).toEqual(MOUNTAIN);
});

it('Urborg is a nonbasic land itself: under Blood Moon it adds no type, however new it is', () => {
  const s = table({ ai: { bf: [MOON, 'Command Tower', 'Urborg, Tomb of Yawgmoth'] } });
  expect([look(s, 'Command Tower'), look(s, 'Urborg, Tomb of Yawgmoth')]).toEqual([MOUNTAIN, MOUNTAIN]);
  expect(look(table({ ai: { bf: ['Command Tower', 'Urborg, Tomb of Yawgmoth'] } }), 'Command Tower')[0]).toBe('Swamp');
});

it('a land under Imprisoned in the Moon keeps its colorless mana beside the types a newer Dryad adds', () => {
  const bay = card('Tropical Island', 'ai'), aura = card('Imprisoned in the Moon', 'ai2', { attachedTo: bay.instanceId });
  const s = table({ ai: { bf: [bay, card(DRYAD, 'ai')] }, ai2: { bf: [aura] } });
  expect(look(s, 'Tropical Island')).toEqual([ALL.join(' '), 'BCGRUW']);
});
