import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { resolveCombatDamageStep } from '../combatDamage';
import { eliminateSeat } from '../elimination';
import { viewFor, fromView } from '../mirror';

const crown = (s, side) => applyMutations(s, [{ type: 'BECOME_MONARCH', controller: side }], side);
const resolve = s => {
  const result = resolveScriptedItem(s, s.stack.at(-1), {}); expect(result.handled).toBe(true); return result.state;
};

describe('Skyline Despot and monarch in the included precons', () => {
  it.each(seats)('%s becomes monarch through Despot’s entry trigger and creates a Dragon on its upkeep', side => {
    const s = podState(); const despot = card('Skyline Despot', side); s[`${side}Battlefield`] = [despot];
    const entered = emitEvent(s, { type: 'etb', controller: side, subject: despot }).state;
    expect(entered.stack).toHaveLength(1); expect(entered.monarch).toBeUndefined();
    const crowned = resolve(entered); expect(crowned.monarch).toBe(side);
    const upkeep = emitEvent(crowned, { type: 'upkeep', controller: side }).state;
    expect(upkeep.stack).toHaveLength(1); expect(upkeep[`${side}Battlefield`]).toHaveLength(1);
    const done = resolve(upkeep); const token = done[`${side}Battlefield`].find(c => c.isToken);
    expect(token).toMatchObject({ power: 5, toughness: 5, color: 'red', typeLine: 'Token Creature — Dragon' });
    expect(token.rulesText).toMatch(/flying/i);
  });

  it('Despot’s upkeep trigger needs the crown both when triggering and resolving', () => {
    const s = podState(); s.ai2Battlefield = [card('Skyline Despot')];
    expect(emitEvent(s, { type: 'upkeep', controller: 'ai2' }).state.stack).toEqual([]);
    const crowned = crown(s, 'ai2');
    expect(emitEvent(crowned, { type: 'upkeep', controller: 'ai3' }).state.stack).toEqual([]);
    const upkeep = emitEvent(crowned, { type: 'upkeep', controller: 'ai2' }).state;
    expect(resolve(crown(upkeep, 'ai3')).ai2Battlefield.filter(c => c.isToken)).toEqual([]);
  });

  it('beginning-of-step triggers fire immediately once, survive reload, and fire again in an extra end step', () => {
    const s = crown(podState(), 'ai2'); s.currentPhase = 'end'; s.ai2Library = [card('Forest'), card('Island')];
    const begun = beginPhaseTriggers(s); expect(begun.stack).toHaveLength(1);
    expect(beginPhaseTriggers(begun)).toBe(begun);
    const drawn = resolve(JSON.parse(JSON.stringify(begun)));
    expect(beginPhaseTriggers(drawn).stack).toEqual([]); expect(drawn.ai2Hand).toHaveLength(1);
    const extra = beginPhaseTriggers({ ...drawn, endStepOrdinal: 2 }); expect(extra.stack).toHaveLength(1);
    expect(resolve(extra).ai2Hand).toHaveLength(2);
  });

  it.each(seats)('the monarch’s end-step draw belongs to %s even after the crown changes', side => {
    const s = podState(); s[`${side}Library`] = [card('Forest', side)];
    const crowned = crown(s, side); const end = emitEvent(crowned, { type: 'endStep', controller: side }).state;
    expect(end.stack).toHaveLength(1); expect(end.stack[0].controller).toBe(side);
    const changed = crown(end, seats.find(x => x !== side));
    const done = resolve(changed); expect(done[`${side}Hand`].map(c => c.name)).toEqual(['Forest']);
    expect(done.monarch).not.toBe(side);
    expect(emitEvent(crowned, { type: 'endStep', controller: seats.find(x => x !== side) }).state.stack).toEqual([]);
  });

  it('combat damage stacks a source-free transfer ability controlled by the old monarch', () => {
    const s = podState(); s.ai2Battlefield = [creature('attacker', { owner: 'ai2', attacking: true, attackingPlayer: 'ai3' })];
    s.currentPhase = 'declareBlockers'; const damaged = resolveCombatDamageStep(crown(s, 'ai3'));
    expect(damaged.ai3Life).toBe(37); expect(damaged.monarch).toBe('ai3'); expect(damaged.stack).toHaveLength(1);
    expect(damaged.stack[0].controller).toBe('ai3'); expect(damaged.stack[0].card.originalCard).toBeUndefined();
    expect(resolve(damaged).monarch).toBe('ai2');
    const countered = { ...damaged, stack: [{ ...damaged.stack[0], countered: true }] };
    expect(resolve(countered).monarch).toBe('ai3');
  });

  it('noncombat or prevented damage does not transfer the crown', () => {
    const s = crown(podState(), 'ai3');
    const noncombat = applyMutations(s, [{ type: 'CHANGE_LIFE', target: 'ai3', amount: -3, isDamage: true,
      sourceCard: card('Spit Flame'), sourceSide: 'ai2' }], 'ai2');
    expect(noncombat.monarch).toBe('ai3'); expect(noncombat.stack).toEqual([]);
    s.ai2Battlefield = [creature('bear', { attacking: true, attackingPlayer: 'ai3' })];
    s.playerProtection = { ai3: { everything: true } }; s.currentPhase = 'declareBlockers';
    const prevented = resolveCombatDamageStep(s); expect(prevented.stack).toEqual([]); expect(prevented.monarch).toBe('ai3');
  });

  it('the designation persists without Despot and transfers correctly when the monarch leaves', () => {
    const s = crown(podState(), 'ai3'); s.activePlayer = 'ai2';
    const gone = eliminateSeat(s, 'ai3', 'concede'); expect(gone.monarch).toBe('ai2');
    const activeGone = eliminateSeat(crown(s, 'ai2'), 'ai2', 'concede'); expect(activeGone.monarch).toBe('ai3');
    expect(fromView(viewFor(s, 'ai3'), 'ai3')).toEqual(s);
  });

  it('lethal combat damage removes the departed monarch’s pending transfer and crowns the active player', () => {
    const s = crown(podState(), 'ai3'); s.ai3Life = 1; s.currentPhase = 'declareBlockers';
    s.ai2Battlefield = [creature('bear', { owner: 'ai2', attacking: true, attackingPlayer: 'ai3' })];
    const done = resolveCombatDamageStep(s); expect(done.seats.ai3.eliminated).toBeTruthy(); expect(done.monarch).toBe('ai2');
    expect(done.stack.some(i => i.card.monarchAction)).toBe(false);
  });
});
