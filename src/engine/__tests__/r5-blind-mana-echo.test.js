// "Whenever you tap a land for mana, add one mana of any type that land produced.
// (The types of mana are …)": Zendikar Resurgent explains itself in reminder text
// behind the sentence, which has no effect on what the ability does (CR 207.2).
// It triggers on a land its controller taps for mana and is itself a mana ability
// (CR 605.1b), so the mana is there at once.
import { describe, it, expect } from 'vitest';
import { dry, act, named, names, idOf, settle } from './r5-blind.fixture';
import { getManaProduction } from '../../services/rules';
import { computeStatics } from '../statics';
import { zoneKey } from '../seats';

const makes = (state, seat, name) => {
  const battlefield = state[zoneKey(seat, 'Battlefield')];
  return getManaProduction(named(state, seat, name)[0], { battlefield, staticsMap: computeStatics(state), seat }).options
    .map(o => Object.entries(o.bundle).filter(([, n]) => n > 0).map(([c, n]) => c.repeat(n)).join('')).sort();
};
const board = (n, over = {}) => dry({ ai: { bf: [...Array(n).fill('Zendikar Resurgent'), 'Forest', 'Azorius Chancery', 'Sol Ring'], hand: ['Grizzly Bears'], ...over }, player: { bf: ['Island'] } });

describe('Zendikar Resurgent, with its reminder text', () => {
  it('adds one mana of a type the land produced', () => {
    expect(makes(board(0), 'ai', 'Forest')).toEqual(['G']);
    expect(makes(board(1), 'ai', 'Forest')).toEqual(['GG']);
    expect(makes(board(2), 'ai', 'Forest')).toEqual(['GGG']);
  });
  it('of either type when the land produced two', () => {
    expect(makes(board(1), 'ai', 'Azorius Chancery')).toEqual(['WUU', 'WWU']);
  });
  it('but not for a permanent that is no land, nor for a land of another player', () => {
    expect(makes(board(1), 'ai', 'Sol Ring')).toEqual(['CC']);
    expect(makes(board(1), 'player', 'Island')).toEqual(['U']);
  });
  it('pays for a creature of two mana with one Forest', () => {
    const one = n => dry({ ai: { bf: [...Array(n).fill('Zendikar Resurgent'), 'Forest'], hand: ['Grizzly Bears'], lib: ['Island'] } });
    const cast = s => names(settle(act(s, { type: 'CAST_SPELL', cardId: idOf(s, 'Grizzly Bears') })), 'ai', 'Battlefield');
    expect(cast(one(0))).not.toContain('Grizzly Bears');
    expect(cast(one(1))).toContain('Grizzly Bears');
  });
});
