// A search for a payment tries thousands of plans. Whether mana with a condition
// may pay this spell is the same for all of them, so it is asked once (CR 106.6).
import { describe, it, expect } from 'vitest';
import { preconCard as card } from './precon-helpers';
import { parseManaCost, parseManaRestriction, solveManaPayment } from '../../services/rules';

const CRUCIBLE = 'Spend this mana only to cast Dragon spells or activate abilities of Dragons.';

describe('a payment with conditional mana', () => {
  const pay = (typeLine, cost) => {
    let times = 0;
    const spell = { ...card('Explore', 'ai'), get typeLine() { times++; return typeLine; } };
    const battlefield = Array.from({ length: 8 }, (_, i) => card('Forest', 'ai', { instanceId: `forest${i}` }));
    const pool = { C: 5, lots: [{ id: 'dragons', mana: { C: 5 }, restriction: parseManaRestriction(CRUCIBLE) }] };
    const result = solveManaPayment(parseManaCost(cost), pool, battlefield, 0, { battlefield, spell });
    return { result, times };
  };

  it('asks once what the condition allows, however many plans there are', () => {
    const { result, times } = pay('Sorcery', '{9}');
    expect(result.ok).toBe(false);
    expect(times).toBeLessThan(40);
  });

  it('spends the mana on a spell that meets the condition, and never on another', () => {
    const dragon = pay('Creature — Dragon', '{9}').result, sorcery = pay('Sorcery', '{8}').result;
    expect([dragon.ok, dragon.tapPlan.length, dragon.leftover.C]).toEqual([true, 4, 0]);
    expect([sorcery.ok, sorcery.tapPlan.length]).toEqual([true, 8]);
  });
});
