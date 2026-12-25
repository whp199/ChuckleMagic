import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyAiAction } from '../aiExecutor';
import { resolveScriptedItem } from '../resolution';
import * as rules from '../../services/rules';
import * as gameEngine from '../../services/gameEngine';
import { card, table, times } from './r3-freeze-table.fixture';

afterEach(() => vi.restoreAllMocks());

describe('an X far past what a seat can pay', () => {
  it.each([7, 100, 1e6, 1e9])('X = %i becomes the most it can pay, without a try for every number between', x => {
    const spell = card('Mind Spring'), s = table({ ai: { bf: times(8, 'Island'), hand: [spell], lib: times(9, 'Island') } });
    const tries = vi.spyOn(rules, 'solveManaPayment');
    const after = applyAiAction(s, { type: 'CAST_SPELL', cardId: spell.instanceId, xValue: x }, { tokensData: {} }).state;
    // CR 107.3a: {X}{U}{U} with eight Islands
    expect(after.stack.at(-1).card.xValue ?? after.stack.at(-1).xValue).toBe(6);
    expect(after.aiBattlefield.every(c => c.tapped)).toBe(true);
    expect(tries.mock.calls.length).toBeLessThan(60);
  });
});

describe('"You may roll again" (Delina, Wild Mage)', () => {
  it('a computer seat stops at some point even if every roll lets it go on', () => {
    vi.spyOn(gameEngine, 'rollDice').mockReturnValue([20]);
    const delina = card('Delina, Wild Mage'), s = table({ ai: { bf: [delina, 'Grizzly Bears'] } }, { currentPhase: 'declareAttackers' });
    const asked = applyAiAction(s, { type: 'DECLARE_ATTACKERS', attackers: [{ cardId: delina.instanceId, target: 'player' }] }, { tokensData: {} }).state;
    expect(asked.stack).toHaveLength(1);
    const after = resolveScriptedItem(asked, asked.stack[0], { skipTargeting: true }).state;
    expect(after.stack).toEqual([]);
    expect(after.aiBattlefield.filter(c => c.isToken)).toHaveLength(50);
  });
});
