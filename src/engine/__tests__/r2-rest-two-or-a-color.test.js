// {2/B} is paid with {B} or with two mana of any kind (CR 107.4e), and a discount on generic mana reaches the two (CR 601.2f).
import { it, expect } from 'vitest';
import { card } from './r2-rest.fixture';
import { parseManaCost, formatManaCost, solveManaPayment } from '../../services/rules';
import { createEmptyManaPool } from '../../services/gameEngine';
import { adjustCost } from '../statics';

const pool = mana => ({ ...createEmptyManaPool(), ...mana });
const queen = parseManaCost(card('Beseech the Queen').manaCost);
const pays = (cost, mana, x = 0) => { const r = solveManaPayment(cost, pool(mana), [], x, {}); return r.ok ? Object.fromEntries(Object.entries(r.poolSpend).filter(([, n]) => n > 0)) : null; };

it('Beseech the Queen: three black, six of anything, or a mixture', () => {
  expect(formatManaCost(queen)).toBe('{2/B}{2/B}{2/B}');
  expect(pays(queen, { B: 3 })).toEqual({ B: 3 });
  expect(pays(queen, { R: 6 })).toEqual({ R: 6 });
  expect(pays(queen, { B: 1, G: 4 })).toEqual({ B: 1, G: 4 });
  expect([pays(queen, { R: 5 }), pays(queen, { B: 2, R: 1 })]).toEqual([null, null]);
});

it('the color comes first, so no mana is wasted', () => {
  expect(pays(queen, { B: 3, R: 6 })).toEqual({ B: 3 });
});

it('Reaper King: each symbol on its own, from lands too', () => {
  const king = parseManaCost('{2/W}{2/U}{2/B}{2/R}{2/G}');
  expect(pays(king, { W: 1, U: 1, B: 1, R: 1, G: 1 })).toEqual({ W: 1, U: 1, B: 1, R: 1, G: 1 });
  expect(pays(king, { W: 2, U: 1, B: 1, R: 1 })).toBe(null);
  const forests = n => Array.from({ length: n }, (_, i) => card('Forest', 'ai', { instanceId: `f${i}` }));
  expect(solveManaPayment(king, pool({}), forests(9), 0, { battlefield: forests(9) }).tapPlan).toHaveLength(9);
  expect(solveManaPayment(king, pool({}), forests(8), 0, { battlefield: forests(8) }).ok).toBe(false);
});

it('a discount lowers the two, never the color', () => {
  const cheaper = adjustCost(queen, -1);
  expect(pays(cheaper, { R: 5 })).toEqual({ R: 5 });
  expect(pays(cheaper, { B: 3 })).toEqual({ B: 3 });
  expect([pays(cheaper, { R: 4 }), pays(cheaper, { B: 2 })]).toEqual([null, null]);
  expect(pays(adjustCost(parseManaCost('{2}{G}'), -3), { G: 1 })).toEqual({ G: 1 });
});
