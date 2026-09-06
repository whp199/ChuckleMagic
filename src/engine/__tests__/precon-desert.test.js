import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { manuallyActivatedAbilities, triggerTargetSpec } from '../abilities';
import { validateCosts } from '../abilityCosts';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';
import { viewFor, fromView, swapAction } from '../mirror';
import { respondableOptions } from '../priority';
import { resolveScriptedItem } from '../resolution';

const abilityFor = source => manuallyActivatedAbilities(source).find(a => a.kind === 'activated');
const actionFor = source => ({ type: 'ACTIVATE_ABILITY', cardId: source.instanceId,
  abilityId: abilityFor(source).id, targetCardId: 'attacker' });
const activate = (s, source, side) => fromView(applyAiAction(viewFor(s, side),
  swapAction(actionFor(source), side, 'ai'), {}).state, side);

describe('Desert at end of combat', () => {
  it.each(seats)('%s can tap Desert to finish an attacker after combat damage', side => {
    const s = podState(); s.currentPhase = 'endCombat'; s.priorityPlayer = side;
    const source = card('Desert', side); s[`${side}Battlefield`] = [source];
    const attackerSeat = seats.find(id => id !== side);
    s[`${attackerSeat}Battlefield`] = [creature('attacker', { owner: attackerSeat, attacking: true, damageMarked: 2 })];
    const ability = abilityFor(source);
    expect(ability).toMatchObject({ timing: 'instant', activationStep: 'endCombat' });
    expect(validateCosts(ability, source, s, side).ok).toBe(true);
    expect(respondableOptions(s, side).abilities.some(o => o.ability.id === ability.id)).toBe(true);
    const activated = activate(s, source, side);
    expect(activated[`${side}Battlefield`][0].tapped).toBe(true);
    expect(activated.stack).toHaveLength(1);
    const done = resolveScriptedItem(activated, activated.stack.at(-1), {});
    expect(done.handled).toBe(true);
    expect(done.state[`${attackerSeat}Graveyard`].map(c => c.instanceId)).toEqual(['attacker']);
  });

  it.each(['main1', 'beginCombat', 'declareAttackers', 'declareBlockers', 'combatDamage', 'main2', 'end'])('cannot activate the damage ability during %s', phase => {
    const s = podState(); s.currentPhase = phase;
    const source = card('Desert', 'ai'); s.aiBattlefield = [source];
    s.playerBattlefield = [creature('attacker', { attacking: true })];
    expect(validateCosts(abilityFor(source), source, s, 'ai').ok).toBe(false);
    expect(validateAiAction(s, actionFor(source)).ok).toBe(false);
    expect(applyAiAction(s, actionFor(source), {}).state.stack).toHaveLength(0);
  });

  it('rejects nonattacking targets and rechecks attacking status when it resolves', () => {
    const s = podState(); s.currentPhase = 'endCombat'; s.priorityPlayer = 'ai';
    const source = card('Desert', 'ai'); s.aiBattlefield = [source];
    s.ai3Battlefield = [creature('attacker', { owner: 'ai3', attacking: false })];
    expect(triggerTargetSpec(abilityFor(source)).legal(s.ai3Battlefield[0])).toBe(false);
    expect(validateAiAction(s, actionFor(source)).ok).toBe(false);
    s.ai3Battlefield[0].attacking = true;
    const activated = activate(s, source, 'ai');
    activated.ai3Battlefield[0].attacking = false;
    const done = resolveScriptedItem(activated, activated.stack.at(-1), {}).state;
    expect(done.stack).toEqual([]);
    expect(done.ai3Battlefield[0].damageMarked || 0).toBe(0);
    expect(done.logHistory.some(l => l.includes('Fizzle'))).toBe(true);
  });
});
