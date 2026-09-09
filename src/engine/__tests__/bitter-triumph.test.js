import { describe, it, expect } from 'vitest';
import printed from './fixtures/bitter-triumph.json';
import { podState, creature, preconCard as card } from './precon-helpers';
import { compileAbilities, additionalCastCosts, compiledSpellEffects } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { viewFor, fromView, swapAction } from '../mirror';

const setup = (targetType = 'Creature — Bear') => {
  const s = podState(); s.entryOrdinal = 1;
  s.ai2Hand = [{ ...printed, instanceId: 'triumph', owner: 'ai2' }, card('Island', 'ai2')];
  s.ai2ManaPool = { C: 1, B: 1 };
  s.ai3Battlefield = [creature('target', { owner: 'ai3', typeLine: targetType, enteredAt: 1,
    ...(/Planeswalker/.test(targetType) ? { loyalty: '5', counters: { loyalty: 5 }, power: null, toughness: null } : {}) })];
  return s;
};
const action = (option = 1, targetCardId = 'target') => ({ type: 'CAST_SPELL', cardId: 'triumph',
  targetCardId, additionalCostChoices: [option], ...(option === 0 ? { discardIds: ['ai2_Island'] } : {}) });
const cast = (s, a = action()) => fromView(applyAiAction(viewFor(s, 'ai2'), swapAction(a, 'ai2', 'ai')).state, 'ai2');
const checked = (s, a) => validateAiAction(viewFor(s, 'ai2'), swapAction(a, 'ai2', 'ai'));
const resolve = s => { const result = resolveScriptedItem(s, s.stack.at(-1), {}); expect(result.handled).toBe(true); return result.state; };

describe('Bitter Triumph printed alternative cost and targeted removal', () => {
  it('reads both complete cost choices and the separate destroy instruction', () => {
    expect(compileAbilities(printed)[0]).toMatchObject({ kind: 'additionalCost', effects: [] });
    expect(additionalCastCosts(printed, {}, 'ai2', [0])).toEqual([{ kind: 'discard', amount: 1 }]);
    expect(additionalCastCosts(printed, {}, 'ai2', [1])).toEqual([{ kind: 'life', amount: 3 }]);
    expect(compiledSpellEffects(printed)[0].effects).toMatchObject([{ kind: 'destroy', target: 'creature or planeswalker' }]);
  });
  it.each(['Creature — Bear', 'Legendary Planeswalker — Test'])('destroys a %s after either chosen cost has already been paid', targetType => {
    for (const option of [0, 1]) {
      const before = setup(targetType);
      expect(checked(before, action(option)).ok).toBe(true);
      let s = cast(before, action(option));
      expect(s.stack).toHaveLength(1); expect(s.stack[0].targetCardId).toBe('target');
      expect(s.ai3Battlefield).toHaveLength(1); expect(s.ai2ManaPool).toMatchObject({ C: 0, B: 0 });
      expect(s.ai2Life).toBe(option === 1 ? 37 : 40);
      expect(s.ai2Hand).toHaveLength(option === 0 ? 0 : 1);
      s = resolve(s);
      expect(s.ai3Battlefield).toEqual([]); expect(s.ai3Graveyard[0].instanceId).toBe('target');
      expect(s.ai2Graveyard.some(c => c.name === printed.name)).toBe(true);
    }
  });
  it.each([null, 'missing', 'ai2_Island', 'land', 'protected', 'phased'])('rejects %s target before any mana or additional cost is paid', target => {
    const s = setup();
    if (target === 'land') s.ai3Battlefield.push(card('Forest', 'ai3', { instanceId: 'land' }));
    if (target === 'protected') s.ai3Battlefield.push(creature('protected', { owner: 'ai3', hexproof: true }));
    if (target === 'phased') s.ai3Battlefield.push(creature('phased', { owner: 'ai3', phasedOut: true }));
    for (const option of [0, 1]) {
      const a = action(option, target);
      expect(checked(s, a).ok).toBe(false);
      const done = cast(s, a); expect(done.stack).toEqual([]);
      expect(done.ai2Hand).toEqual(s.ai2Hand); expect(done.ai2ManaPool).toEqual(s.ai2ManaPool); expect(done.ai2Life).toBe(40);
    }
  });
  it('can target a creature its caster controls and can cast during an opponent’s turn', () => {
    const s = setup(); s.activePlayer = 'ai3'; s.ai2Battlefield = s.ai3Battlefield.map(c => ({ ...c, owner: 'ai2' })); s.ai3Battlefield = [];
    expect(checked(s, action()).ok).toBe(true);
    expect(resolve(cast(s)).ai2Battlefield).toEqual([]);
  });
  it.each([0, 1])('countering the spell leaves chosen cost %s paid and target alive', option => {
    let s = cast(setup(), action(option)); s.stack[0].countered = true; s = resolve(s);
    expect(s.ai3Battlefield).toHaveLength(1); expect(s.ai2Life).toBe(option === 1 ? 37 : 40);
    expect(s.ai2Hand).toHaveLength(option === 0 ? 0 : 1); expect(s.ai2ManaPool).toMatchObject({ C: 0, B: 0 });
  });
  it.each(['departed', 'blinked', 'hexproof', 'became land'])('fizzles without refund when the target %s before resolution', change => {
    let s = cast(setup());
    if (change === 'departed' || change === 'blinked') {
      s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: 'target', to: 'exile' }], 'ai3');
      if (change === 'blinked') s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: 'target', to: 'battlefield', controller: 'ai3' }], 'ai3');
    } else s.ai3Battlefield = s.ai3Battlefield.map(c => ({ ...c,
      ...(change === 'hexproof' ? { hexproof: true } : { typeLine: 'Land' }) }));
    s = resolve(s); expect(s.ai2Life).toBe(37); expect(s.stack).toEqual([]);
    expect(s.ai3Battlefield).toHaveLength(change === 'departed' ? 0 : 1);
  });
  it('indestructible preserves a legal target without refunding the spell’s life cost', () => {
    const s = setup(); s.ai3Battlefield[0].indestructible = true;
    const done = resolve(cast(s)); expect(done.ai3Battlefield).toHaveLength(1); expect(done.ai2Life).toBe(37);
  });
  it('target object identity survives JSON and seat transposition', () => {
    const s = cast(setup()); expect(s.stack[0].spellTargetEnteredAt).toBe(1);
    const roundtrip = fromView(viewFor(JSON.parse(JSON.stringify(s)), 'ai3'), 'ai3');
    expect(roundtrip.stack[0].spellTargetEnteredAt).toBe(1); expect(resolve(roundtrip).ai3Battlefield).toEqual([]);
  });
});
