// "Whenever enchanted land is tapped for mana, its controller adds an additional
// {G} for each Elf on the battlefield" (Elvish Guidance): the number is counted as
// the mana is made (CR 605.4a, 608.2h), whoever controls the Elves.
import { describe, it, expect } from 'vitest';
import { dry, card, named } from './r5-blind.fixture';
import { getManaProduction } from '../../services/rules';
import { computeStatics, manaBonusServed } from '../statics';

const green = (aura, mine = [], theirs = []) => {
  const forest = card('Forest'), state = dry({ ai: { bf: [forest, card(aura, 'ai', { attachedTo: forest.instanceId }), ...mine] }, player: { bf: theirs } });
  const { options } = getManaProduction(named(state, 'ai', 'Forest')[0], { battlefield: state.aiBattlefield, staticsMap: computeStatics(state), seat: 'ai' });
  expect(options).toHaveLength(1);
  return options[0].bundle.G;
};

describe('Elvish Guidance', () => {
  it('adds {G} for each Elf, of every player', () => {
    expect(green('Elvish Guidance', ['Llanowar Elves'])).toBe(2);
    expect(green('Elvish Guidance', ['Llanowar Elves', 'Elvish Mystic'], ['Llanowar Elves'])).toBe(4);
  });
  it('and a creature of every type is an Elf (CR 702.73a)', () => {
    expect(green('Elvish Guidance', ['Realmwalker'])).toBe(2);
  });
  it('but nothing without an Elf', () => {
    expect(green('Elvish Guidance')).toBe(1);
    expect(green('Elvish Guidance', ['Grizzly Bears'], ['Grizzly Bears'])).toBe(1);
  });
  it('while an Aura without a count adds what it prints', () => {
    expect([green('Wild Growth', ['Llanowar Elves']), green('Overgrowth', ['Llanowar Elves'])]).toEqual([2, 3]);
  });
  it('and a line with words nobody reads is not claimed', () => {
    const line = 'Whenever enchanted land is tapped for mana, its controller adds an additional {G}';
    expect([`${line}.`, `${line} for each Elf on the battlefield.`, `${line} for each game you have won.`].map(manaBonusServed)).toEqual([true, true, false]);
  });
});
