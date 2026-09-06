import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { effectiveStats } from '../statics';

const resolve = state => {
  const result = resolveScriptedItem(state, state.stack.at(-1), {});
  expect(result.handled).toBe(true);
  return result.state;
};
const board = (side = 'ai2', name = 'Spellskite') => {
  const s = podState(); s.activePlayer = side; s.currentPhase = 'upkeep';
  const host = card(name, side);
  const aura = card('Endless Evil', side, { attachedTo: host.instanceId });
  s[`${side}Battlefield`] = [host, aura];
  return { s, host, aura };
};

describe('Endless Evil resolves both abilities with attachment information', () => {
  it.each(seats)('%s creates a 1/1 copy only after priority, without counters or temporary boosts', side => {
    const { s, host } = board(side);
    host.counters = 3; host.tempPower = 4;
    const pending = emitEvent(s, { type: 'upkeep', controller: side }).state;
    expect(pending.stack).toHaveLength(1);
    expect(pending[`${side}Battlefield`]).toHaveLength(2);
    const done = resolve(pending), token = done[`${side}Battlefield`].find(c => c.isToken);
    expect(token).toMatchObject({ name: 'Spellskite', power: 1, toughness: 1, manaCost: '{2}' });
    expect(effectiveStats(done, token)).toMatchObject({ power: 1, toughness: 1 });
    expect(token.rulesText).toContain('Change a target');
  });
  it('does not copy a replaced CDA but keeps ordinary bonuses', () => {
    const { s } = board('ai2', 'Consuming Aberration');
    s.ai3Graveyard = Array.from({ length: 5 }, (_, i) => creature(`dead${i}`));
    const done = resolve(emitEvent(s, { type: 'upkeep', controller: 'ai2' }).state);
    const token = done.ai2Battlefield.find(c => c.isToken);
    expect(effectiveStats(done, token)).toMatchObject({ power: 1, toughness: 1 });
    expect(token.rulesText).not.toContain('power and toughness');
    const other = board('ai2', 'Nighthowler'); other.s.ai3Graveyard = [creature('dead')];
    const boosted = resolve(emitEvent(other.s, { type: 'upkeep', controller: 'ai2' }).state);
    expect(effectiveStats(boosted, boosted.ai2Battlefield.find(c => c.isToken)))
      .toMatchObject({ power: 2, toughness: 2 });
  });
  it('copies the current host, and uses its last known copiable information after removal', () => {
    const { s, host, aura } = board();
    let pending = emitEvent(s, { type: 'upkeep', controller: 'ai2' }).state;
    pending = applyMutations(pending, [{ type: 'MOVE_CARD', cardId: host.instanceId, to: 'exile' }], 'ai3');
    expect(pending.ai2Graveyard.map(c => c.name)).toContain('Endless Evil');
    const done = resolve(pending);
    expect(done.ai2Battlefield.find(c => c.isToken)).toMatchObject({ name: host.name, power: 1, toughness: 1 });
    const changed = emitEvent(s, { type: 'upkeep', controller: 'ai2' }).state;
    const second = card('Anger', 'ai2');
    changed.ai2Battlefield = [host, second, { ...aura, attachedTo: second.instanceId }];
    expect(resolve(changed).ai2Battlefield.find(c => c.isToken).name).toBe('Anger');
  });
  it('returns the Aura to its owner after a Horror dies, including a simultaneous wipe', () => {
    for (const wipe of [false, true]) {
      const { s, host, aura } = board(); aura.owner = 'ai3';
      const pending = applyMutations(s, [wipe ? { type: 'DESTROY_ALL', filter: {} } :
        { type: 'MOVE_CARD', cardId: host.instanceId, to: 'graveyard' }], 'ai2');
      expect(pending.stack).toHaveLength(1);
      expect(pending.ai3Graveyard.map(c => c.name)).toContain('Endless Evil');
      const done = resolve(pending);
      expect(done.ai3Hand.map(c => c.name)).toContain('Endless Evil');
      expect(done.ai2Hand).toEqual([]);
    }
  });
  it('does not trigger for a non-Horror or a different Horror, or return an exiled Aura', () => {
    const other = board('ai2', 'Anger');
    expect(applyMutations(other.s, [{ type: 'MOVE_CARD', cardId: other.host.instanceId, to: 'graveyard' }], 'ai2').stack).toEqual([]);
    const { s, host, aura } = board(); s.ai3Battlefield = [card('Hunted Horror', 'ai3')];
    expect(applyMutations(s, [{ type: 'MOVE_CARD', cardId: s.ai3Battlefield[0].instanceId, to: 'graveyard' }], 'ai2').stack).toEqual([]);
    const pending = applyMutations(s, [{ type: 'MOVE_CARD', cardId: host.instanceId, to: 'graveyard' }], 'ai2');
    const exiled = applyMutations(pending, [{ type: 'MOVE_CARD', cardId: aura.instanceId, to: 'exile' }], 'ai3');
    expect(resolve(exiled).ai2Hand).toEqual([]);
  });
});
