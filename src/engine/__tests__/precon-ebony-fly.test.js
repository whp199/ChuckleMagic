import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { enterBattlefield } from '../mutations';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { triggerTargetSpec } from '../abilities';
import { hasKeyword } from '../../services/rules';
import { stripUntilEndOfTurn } from '../temporary';

describe('Ebony Fly in a Commander pod', () => {
  it('enters tapped', () => {
    const done = enterBattlefield(podState(), card('Ebony Fly'), 'ai2');
    expect(done.ai2Battlefield[0].tapped).toBe(true);
  });
  it.each(seats)('grants flying to another attacker controlled by %s', side => {
    const s = podState(); const fly = card('Ebony Fly', side, { attacking: true });
    const ally = creature('ally', { attacking: true }); const idle = creature('idle');
    s[`${side}Battlefield`] = [fly, idle, ally];
    const triggered = emitEvent(s, { type: 'attack', controller: side, subject: fly }).state;
    expect(triggered.stack).toHaveLength(1);
    const spec = triggerTargetSpec(triggered.stack[0].card.ability, fly);
    expect(spec.legal(fly)).toBe(false);
    expect(spec.legal(idle)).toBe(false);
    expect(spec.legal(ally)).toBe(true);
    const result = resolveScriptedItem(triggered, triggered.stack[0], {});
    expect(result.handled).toBe(true);
    const recipient = result.state[`${side}Battlefield`].find(c => c.instanceId === ally.instanceId);
    expect(hasKeyword(recipient, 'flying')).toBe(true);
    expect(hasKeyword(stripUntilEndOfTurn(recipient), 'flying')).toBe(false);
    expect(hasKeyword(result.state[`${side}Battlefield`].find(c => c.instanceId === idle.instanceId), 'flying')).toBe(false);
  });
});
