import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { finishBlockDeclarations } from '../combatDeclarations';
import { resolveCombatDamageStep } from '../combatDamage';
import { resolveScriptedItem } from '../resolution';

describe('Guiltfeeder before combat damage', () => {
  it.each(seats)('%s stacks the unblocked trigger and counts the actual defender’s graveyard on resolution', defender => {
    const s = podState(); const side = seats.find(id => id !== defender);
    s.activePlayer = side; s.currentPhase = 'declareBlockers'; s.blocksDeclared = true;
    s[`${side}Battlefield`] = [card('Guiltfeeder', side, { attacking: true, attackingPlayer: defender }),
      creature('bear', { owner: side, attacking: true, attackingPlayer: defender })];
    s[`${defender}Graveyard`] = [card('Forest', defender), card('Island', defender)];
    const pending = finishBlockDeclarations(s);
    expect(pending.stack).toHaveLength(1);
    expect(pending[`${defender}Life`]).toBe(40);
    expect(pending.currentPhase).toBe('declareBlockers');
    expect(finishBlockDeclarations(pending)).toBe(pending);
    expect(resolveCombatDamageStep(pending)).toBe(pending);
    pending[`${defender}Graveyard`].push(card('Mountain', defender));
    const resolved = resolveScriptedItem(pending, pending.stack.at(-1), {});
    expect(resolved.handled).toBe(true);
    expect(resolved.state[`${defender}Life`]).toBe(37);
    const damage = resolveCombatDamageStep(resolved.state);
    expect(damage[`${defender}Life`]).toBe(34);
    expect(damage.stack).toHaveLength(0);
  });

  it('waits for all blockers and does not trigger for a blocked attacker whose blocker later leaves', () => {
    const s = podState(); s.currentPhase = 'declareBlockers'; s.blocksDeclared = false;
    s.ai2Battlefield = [card('Guiltfeeder', 'ai2', { attacking: true, attackingPlayer: 'ai3', blockedBy: ['gone'] })];
    expect(finishBlockDeclarations(s)).toBe(s);
    s.blocksDeclared = true;
    const done = finishBlockDeclarations(s);
    expect(done.stack).toHaveLength(0);
    done.ai2Battlefield[0].blockedBy = [];
    expect(finishBlockDeclarations(done)).toBe(done);
  });

  it('cannot bypass the trigger with the resolve-damage action, and countering prevents the drain', () => {
    const s = podState(); s.currentPhase = 'declareBlockers'; s.blocksDeclared = true;
    s.ai2Battlefield = [card('Guiltfeeder', 'ai2', { attacking: true, attackingPlayer: 'ai3' })];
    s.ai3Graveyard = [card('Forest', 'ai3')];
    const pending = resolveCombatDamageStep(s);
    expect(pending.stack).toHaveLength(1);
    expect(pending.currentPhase).toBe('declareBlockers');
    pending.stack[0].countered = true;
    const resolved = resolveScriptedItem(pending, pending.stack[0], {}).state;
    const done = resolveCombatDamageStep(resolved);
    expect(done.ai3Life).toBe(40);
    expect(done.stack).toHaveLength(0);
  });
});
