// A copy given a new creature as its target did nothing: it still remembered
// when the OLD target had entered and took the new one for another object.
import { describe, it, expect } from 'vitest';
import { table, spell } from './r3-person.fixture';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { pushPaidSpellToStack } from '../castPayment';
import { effectiveStats } from '../statics';

const cast = () => {
  const s = table({ player: { bf: ['Grizzly Bears', 'Hill Giant'] } });
  return pushPaidSpellToStack(s, spell('Giant Growth', 'player', { targetCardId: s.playerBattlefield[0].instanceId }), { tokensData: {} }).state;
};
const copied = (s, newTargetId) => applyMutations(s, [{ type: 'COPY_SPELL', stackItemId: 'stack_Giant Growth', controller: 'player', ...(newTargetId ? { newTargetId } : {}) }], 'player');
const top = s => s.stack.find(i => i.isCopy);
const power = (s, name) => { const hit = s.playerBattlefield.find(c => c.name === name); return effectiveStats(s, hit).power; };

describe('a copy of a spell with one target', () => {
  it('Giant Growth copied for another creature makes that one bigger', () => {
    const s = cast(), giant = s.playerBattlefield[1], both = copied(s, giant.instanceId);
    expect(top(both)).toMatchObject({ targetCardId: giant.instanceId, spellTargetEnteredAt: giant.enteredAt });
    const done = resolveScriptedItem(both, top(both), { tokensData: {} }).state;
    expect([power(done, 'Hill Giant'), power(done, 'Grizzly Bears')]).toEqual([6, 2]);
    expect(done.logHistory.some(l => /no legal targets/.test(l))).toBe(false);
  });
  it('a copy that keeps the target goes on watching that object', () => {
    const s = cast(), both = copied(s);
    expect(top(both).spellTargetEnteredAt).toBe(s.playerBattlefield[0].enteredAt);
    expect(power(resolveScriptedItem(both, top(both), { tokensData: {} }).state, 'Grizzly Bears')).toBe(5);
  });
  it('a creature that left and came back is another object and is not hit (CR 400.7)', () => {
    const s = cast(), giant = s.playerBattlefield[1], both = copied(s, giant.instanceId);
    const back = { ...both, playerBattlefield: both.playerBattlefield.map(c => c === giant || c.instanceId === giant.instanceId ? { ...c, enteredAt: 9999 } : c) };
    expect(power(resolveScriptedItem(back, top(back), { tokensData: {} }).state, 'Hill Giant')).toBe(3);
  });
});
