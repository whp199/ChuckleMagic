import { afterEach, describe, expect, it, vi } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { emitEvent } from '../events';
import { emitDamageEvents } from '../damageEvents';
import { resolveScriptedItem } from '../resolution';
import { resumeRequest } from '../requests';
import * as gameEngine from '../../services/gameEngine';

afterEach(() => vi.restoreAllMocks());
const setup = () => {
  const s = podState(); const earth = card('Earth-Cult Elemental');
  for (const side of seats) s[`${side}Battlefield`] = [
    creature(`${side}_big`, { owner: side, power: '5' }),
    creature(`${side}_small`, { owner: side, power: '1' })
  ];
  s.ai2Battlefield.push(earth);
  const triggered = emitEvent(s, { type: 'etb', controller: 'ai2', subject: earth }, {}).state;
  expect(triggered.stack).toHaveLength(1);
  return triggered;
};

describe('included precon dice outcome choices', () => {
  it('Sword of Hours puts its attack counter on the equipped creature', () => {
    const s = podState(); const host = creature('host', { owner: 'ai2' });
    const sword = card('Sword of Hours', 'ai2', { attachedTo: host.instanceId });
    s.ai2Battlefield = [sword, host];
    const done = emitEvent(s, { type: 'attack', controller: 'ai2', subject: host }, {}).state;
    expect(done.ai2Battlefield[1].counters?.['+1/+1']).toBe(1);
    expect(done.ai2Battlefield[0].counters?.['+1/+1']).toBeUndefined();
  });

  it.each([[4, 5, 2], [5, 5, 2], [6, 5, 4], [12, 15, 4]])(
    'Sword roll %s against %s damage leaves %s counters', (roll, damage, counters) => {
      vi.spyOn(gameEngine, 'rollDice').mockReturnValue([roll]);
      const s = podState(); const host = creature('host', { owner: 'ai2', counters: { '+1/+1': 2 } });
      const sword = card('Sword of Hours', 'ai2', { attachedTo: host.instanceId });
      s.ai2Battlefield = [sword, host];
      const hit = { source: host, sourceSide: 'ai2', targetKind: 'permanent', targetSide: 'ai3', amount: damage };
      expect(emitDamageEvents(s, [hit]).stack).toHaveLength(0);
      const triggered = emitDamageEvents(s, [{ ...hit, step: 'normal' }]);
      expect(triggered.stack).toHaveLength(1);
      const result = resolveScriptedItem(triggered, triggered.stack[0], {});
      expect(result.handled).toBe(true);
      expect(result.state.ai2Battlefield[1].counters['+1/+1']).toBe(counters);
    }
  );

  it('Sword compares the roll with all combat damage dealt simultaneously', () => {
    vi.spyOn(gameEngine, 'rollDice').mockReturnValue([5]);
    const s = podState(); const host = creature('host', { owner: 'ai2', counters: { '+1/+1': 2 } });
    s.ai2Battlefield = [card('Sword of Hours', 'ai2', { attachedTo: host.instanceId }), host];
    const triggered = emitDamageEvents(s, [2, 4].map(amount => ({ source: host, sourceSide: 'ai2',
      targetKind: 'permanent', targetSide: 'ai3', amount, step: 'normal' })));
    expect(triggered.stack).toHaveLength(1);
    expect(resolveScriptedItem(triggered, triggered.stack[0], {}).state.ai2Battlefield[1].counters['+1/+1']).toBe(2);
  });
  it.each([[1, 1, true], [9, 1, true], [10, 1, false], [19, 1, false], [20, 2, false]])(
    'Earth-Cult roll %s applies its printed sacrifice audience and count', (roll, count, includesSelf) => {
      const spy = vi.spyOn(gameEngine, 'rollDice').mockReturnValue([roll]);
      const s = setup();
      const result = resolveScriptedItem(s, s.stack[0], {});
      expect(result.handled).toBe(true);
      for (const side of seats) expect(result.state[`${side}Graveyard`])
        .toHaveLength(side === 'ai2' && !includesSelf ? 0 : count);
      expect(spy).toHaveBeenCalledTimes(1);
    }
  );

  it('asks the human before applying any sacrifices, and resumes without rerolling', () => {
    const spy = vi.spyOn(gameEngine, 'rollDice').mockReturnValue([20]);
    const s = setup(); s.seats.player.kind = 'human';
    const parked = resolveScriptedItem(s, s.stack[0], {}).state;
    expect(parked.pendingKeepSacrifice.sacrifice).toBe(2);
    for (const side of seats) expect(parked[`${side}Graveyard`]).toHaveLength(0);
    const restored = JSON.parse(JSON.stringify(parked));
    const done = resumeRequest(restored, restored.pendingKeepSacrifice, ['player_big', 'player_small'], {}).state;
    expect(done.pendingKeepSacrifice).toBeNull();
    for (const side of ['player', 'ai', 'ai3']) expect(done[`${side}Graveyard`]).toHaveLength(2);
    expect(done.ai2Graveyard).toHaveLength(0);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('retains Vrondiss’s dice trigger even if the outcome sacrifices him', () => {
    vi.spyOn(gameEngine, 'rollDice').mockReturnValue([1]);
    const s = setup();
    const v = card('Vrondiss, Rage of Ancients', 'ai2', { power: '0' });
    s.ai2Battlefield.push(v);
    const done = resolveScriptedItem(s, s.stack[0], {}).state;
    expect(done.ai2Graveyard.map(c => c.instanceId)).toContain(v.instanceId);
    expect(done.stack.map(i => i.card.originalCard?.instanceId)).toContain(v.instanceId);
  });
});
