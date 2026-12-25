// A mana ability lent to other permanents is lent whole: "Spend this mana only to …" is part of it (CR 106.6, 113.10a).
import { describe, it, expect } from 'vitest';
import { table } from './r2-rest.fixture';
import { computeStatics } from '../statics';
import { parseManaCost, solveManaPayment } from '../../services/rules';

/** Can `spell` be paid by those permanents alone? */
const pays = (bf, spell, over = {}) => {
  const s = table({ ai: { bf, hand: [spell] } }), field = s.aiBattlefield.map((c, i) => ({ ...c, summoningSickness: false, ...(i ? {} : over) }));
  const board = { ...s, aiBattlefield: field };
  return solveManaPayment(parseManaCost(s.aiHand[0].manaCost), { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 }, field, 0, { battlefield: field, staticsMap: computeStatics(board), spell: s.aiHand[0] }).ok;
};

it('Ambulatory Reactor lends artifact creatures mana for artifact spells, itself included', () => {
  expect([pays(['Ambulatory Reactor'], 'Sol Ring'), pays(['Ambulatory Reactor', 'Bronze Sable'], 'Mind Stone')]).toEqual([true, true]);
  expect([pays(['Ambulatory Reactor', 'Bronze Sable', 'Mountain'], 'Goblin Piker'), pays(['Bronze Sable'], 'Sol Ring')]).toEqual([false, false]);
});

it('a creature that is no artifact gets nothing from Ambulatory Reactor', () => {
  const s = table({ ai: { bf: ['Ambulatory Reactor', 'Hill Giant'] } });
  expect(computeStatics(s).get(s.aiBattlefield[1].instanceId)?.manaGrants || []).toEqual([]);
});

describe('the limit on lent mana holds', () => {
  it.each([
    ['Resonating Lute', ['Island', 'Island'], 'Divination', 'Hill Giant'],
    ['Clement, the Worrywort', [], 'Llanowar Elves', 'Giant Growth'],
    ['Battery Bearer', ['Hill Giant', 'Mountain'], 'Mind Stone', 'Goblin Piker'],
  ])('%s', (lender, others, may, mayNot) => { expect([pays([lender, ...others], may), pays([lender, ...others], mayNot)]).toEqual([true, false]); });
  it('Sorcerer Class at level 2', () => {
    const two = { classLevel: 2 };
    expect([pays(['Sorcerer Class', 'Hill Giant'], 'Shock', two), pays(['Sorcerer Class', 'Hill Giant'], 'Raging Goblin', two)]).toEqual([true, false]);
  });
});
