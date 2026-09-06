import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { applyMutations, enterBattlefield } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { replaceDamageAmount } from '../replacements';

const resolve = s => { const r = resolveScriptedItem(s, s.stack.at(-1), {}); expect(r.handled).toBe(true); return r.state; };
describe('Losheel observes artifact-creature entry once per turn and prevents their attacking combat damage', () => {
  it.each(seats)('%s draws once for a token batch, then can draw again on another player’s turn', side => {
    const s = podState(); s[`${side}Battlefield`] = [card('Losheel, Clockwork Scholar', side)];
    s[`${side}Library`] = [card('Island', side), card('Mountain', side)];
    const create = { type: 'CREATE_TOKEN', controller: side, name: 'Golem', typeLine: 'Artifact Creature — Golem', power: 3, toughness: 3, amount: 3 };
    let pending = applyMutations(s, [create], side);
    expect(pending.stack).toHaveLength(1); expect(pending[`${side}Hand`]).toEqual([]);
    let done = resolve(pending); expect(done[`${side}Hand`]).toHaveLength(1);
    done = applyMutations(done, [create], side); expect(done.stack).toEqual([]);
    const other = seats.find(x => x !== done.activePlayer);
    pending = applyMutations({ ...done, activePlayer: other }, [create], side);
    expect(pending.stack).toHaveLength(1); expect(resolve(pending)[`${side}Hand`]).toHaveLength(2);
  });
  it('requires both types and the same controller, including derived artifact types and itself', () => {
    const s = podState(); s.ai2Battlefield = [card('Losheel, Clockwork Scholar')]; s.ai2Library = [card('Island')];
    for (const [name, side] of [['Sol Ring', 'ai2'], ['Anger', 'ai2'], ['Spellskite', 'ai3']]) {
      expect(enterBattlefield(s, card(name, side), side).stack).toEqual([]);
    }
    s.ai2Battlefield = [card('The Flesh Is Weak')];
    const losheel = card('Losheel, Clockwork Scholar');
    losheel.rulesText += '\nThis creature enters with one +1/+1 counter on it.';
    const pending = enterBattlefield(s, losheel, 'ai2');
    expect(pending.stack.filter(i => i.card.originalCard?.name === 'Losheel, Clockwork Scholar')).toHaveLength(1);
  });
  it('prevents only combat damage to its controller’s attacking artifact creatures', () => {
    const s = podState(), target = creature('attacker', { owner: 'ai2', attacking: 'ai3', counters: 1 });
    s.ai2Battlefield = [card('Losheel, Clockwork Scholar'), card('The Flesh Is Weak'), target];
    const event = { amount: 5, sourceCard: creature('enemy'), sourceSide: 'ai3', targetCard: target,
      targetKind: 'permanent', targetSide: 'ai2', targetAttacking: true, isCombat: true };
    expect(replaceDamageAmount(s, event).amount).toBe(0);
    expect(replaceDamageAmount(s, { ...event, isCombat: false }).amount).toBe(5);
    expect(replaceDamageAmount(s, { ...event, targetAttacking: false }).amount).toBe(5);
    expect(replaceDamageAmount(s, { ...event, targetSide: 'ai3' }).amount).toBe(5);
  });
});
