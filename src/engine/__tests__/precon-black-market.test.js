import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { resolveScriptedItem } from '../resolution';

const resolve = s => {
  const r = resolveScriptedItem(s, s.stack.at(-1), {});
  expect(r.handled).toBe(true); return r.state;
};
describe('Black Market death counters and first-main mana', () => {
  it.each(seats)('%s adds charge counters through the stack and receives mana only in its first main phase', side => {
    let s = podState(); s.currentPhase = 'main2'; s.activePlayer = side;
    const market = card('Black Market', side); s[`${side}Battlefield`] = [market];
    for (const other of seats) s[`${other}Battlefield`].push(creature(`${other}_bear`, { owner: other }));
    s = applyMutations(s, [{ type: 'DESTROY_ALL', filter: { types: ['creature'] } }], side);
    expect(s.stack).toHaveLength(4);
    expect(s[`${side}Battlefield`][0].counters).toBeUndefined();
    for (let i = 0; i < 4; i++) s = resolve(s);
    expect(s[`${side}Battlefield`][0].counters.charge).toBe(4);
    expect(beginPhaseTriggers(s).stack).toHaveLength(0);
    let pending = beginPhaseTriggers({ ...s, currentPhase: 'main1', turnNumber: 5 });
    expect(pending.stack).toHaveLength(1);
    expect(beginPhaseTriggers(pending).stack).toHaveLength(1);
    expect(pending[`${side}ManaPool`]).toEqual({});
    const done = resolve(pending);
    expect(done[`${side}ManaPool`].B).toBe(4);
    for (const other of seats.filter(x => x !== side)) {
      expect(beginPhaseTriggers({ ...s, currentPhase: 'main1', activePlayer: other }).stack).toEqual([]);
    }
  });
  it('reads current counters at resolution, or last known counters when the enchantment leaves', () => {
    const s = podState(), market = card('Black Market', 'ai2', { counters: { charge: 2 } });
    s.ai2Battlefield = [market];
    let pending = beginPhaseTriggers(s);
    pending.ai2Battlefield = [{ ...market, counters: { charge: 5 } }];
    expect(resolve(pending).ai2ManaPool.B).toBe(5);
    pending = applyMutations(pending, [{ type: 'MOVE_CARD', cardId: market.instanceId, to: 'graveyard' }], 'ai3');
    expect(resolve(pending).ai2ManaPool.B).toBe(5);
  });
  it('does not count noncreature departures or exile, and its mana trigger can be countered', () => {
    const s = podState(); s.ai2Battlefield = [card('Black Market')]; s.ai3Battlefield = [card('Sol Ring', 'ai3'), creature('bear')];
    const next = applyMutations(s, [{ type: 'MOVE_CARD', cardId: s.ai3Battlefield[0].instanceId, to: 'graveyard' },
      { type: 'MOVE_CARD', cardId: 'bear', to: 'exile' }], 'ai2');
    expect(next.stack).toEqual([]);
    const pending = beginPhaseTriggers(next); pending.stack[0].countered = true;
    expect(resolve(pending).ai2ManaPool).toEqual({});
  });
});
