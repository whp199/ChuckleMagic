import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { resolveCombatDamageStep } from '../combatDamage';
import { applyAiAction } from '../aiExecutor';
import { manuallyActivatedAbilities } from '../abilities';
import { viewFor, fromView, swapAction } from '../mirror';

const library = side => Array.from({ length: 20 }, (_, i) => card('Mountain', side, { instanceId: `${side}_lib_${i}` }));
const resolveCrank = state => {
  const item = state.stack.at(-1);
  expect(item.card.originalCard.name).toBe('Mindcrank');
  const result = resolveScriptedItem(state, item, {});
  expect(result.handled).toBe(true);
  return result.state;
};

describe('Mindcrank life-loss events', () => {
  it.each(seats)('%s loss still resolves deterministically after that recipient leaves the game', recipient => {
    const controller=seats.find(side=>side!==recipient);
    let s=podState();s[controller+'Battlefield']=[card('Mindcrank',controller)];
    for(const side of seats)s[side+'Library']=library(side);
    s=applyMutations(s,[{type:'CHANGE_LIFE',target:recipient,amount:-40}],controller);
    expect(s.seats[recipient].eliminated).toBeTruthy();expect(s.stack).toHaveLength(1);
    s=JSON.parse(JSON.stringify(s));
    for(const side of seats)expect(fromView(viewFor(s,side),side)).toEqual(s);
    const done=resolveCrank(s);expect(done.stack).toEqual([]);
    for(const side of seats)expect(done[side+'Library']).toEqual(s[side+'Library']);
  });

  it.each(seats)('%s observes each opponent’s loss and preserves that seat through transposition', side => {
    let s = podState(); s[`${side}Battlefield`] = [card('Mindcrank', side)];
    for (const seat of seats) s[`${seat}Library`] = library(seat);
    s = applyMutations(s, seats.map(seat => ({ type: 'CHANGE_LIFE', target: seat, amount: -3 })), side);
    expect(s.stack).toHaveLength(3);
    const local = viewFor(s, side);
    expect(fromView(local, side)).toEqual(s);
    for (let i = 0; i < 3; i++) s = resolveCrank(s);
    for (const seat of seats) expect(s[`${seat}Graveyard`]).toHaveLength(seat === side ? 0 : 3);
  });

  it('damage and non-damage loss both trigger; gaining life does not cancel a loss', () => {
    let s = podState(); s.ai2Battlefield = [card('Mindcrank')]; s.ai3Library = library('ai3');
    s = applyMutations(s, [
      { type: 'CHANGE_LIFE', target: 'ai3', amount: -4, isDamage: true, sourceCard: card('Fiendlash') },
      { type: 'CHANGE_LIFE', target: 'ai3', amount: 4 },
      { type: 'CHANGE_LIFE', target: 'ai3', amount: -2 }
    ], 'ai2');
    expect(s.stack).toHaveLength(2); expect(s.ai3Life).toBe(38);
    s = resolveCrank(resolveCrank(s));
    expect(s.ai3Graveyard).toHaveLength(6);
  });

  it('a trigger survives Mindcrank leaving later in the same resolution', () => {
    const s = podState(); const crank = card('Mindcrank'); s.ai2Battlefield = [crank]; s.ai3Library = library('ai3');
    const done = applyMutations(s, [{ type: 'CHANGE_LIFE', target: 'ai3', amount: -2 },
      { type: 'MOVE_CARD', cardId: crank.instanceId, to: 'graveyard' }], 'ai2');
    expect(resolveCrank(done).ai3Graveyard).toHaveLength(2);
  });

  it('simultaneous combat damage makes one trigger sized by the total loss', () => {
    const s = podState(); s.ai2Battlefield = [card('Mindcrank'), ...['one', 'two'].map(id => creature(id, { attacking: true, attackingPlayer: 'ai3' }))];
    s.ai3Library = library('ai3'); s.currentPhase = 'declareBlockers';
    const damage = resolveCombatDamageStep(s);
    expect(damage.stack).toHaveLength(1);
    expect(resolveCrank(damage).ai3Graveyard).toHaveLength(6);
  });

  it('Arco-Flagellant’s life payment stacks Mindcrank above the activated ability', () => {
    const s = podState(); const arco = card('Arco-Flagellant', 'ai3');
    s.ai2Battlefield = [card('Mindcrank')]; s.ai3Battlefield = [arco]; s.ai3Library = library('ai3');
    s.activePlayer = 'ai3'; s.priorityPlayer = 'ai3';
    const ability = manuallyActivatedAbilities(arco)[0];
    const action = { type: 'ACTIVATE_ABILITY', cardId: arco.instanceId, abilityId: ability.id };
    const done = fromView(applyAiAction(viewFor(s, 'ai3'), swapAction(action, 'ai3', 'ai'), {}).state, 'ai3');
    expect(done.ai3Life).toBe(37); expect(done.lifeLostThisTurn.ai3).toBe(3);
    expect(done.stack).toHaveLength(2); expect(done.stack[0].card.isAbility).toBe(true);
    expect(resolveCrank(done).ai3Graveyard).toHaveLength(3);
  });

  it('prevented damage and a locked life total produce no life-loss event', () => {
    const s = podState(); s.ai2Battlefield = [card('Mindcrank')];
    s.playerProtection = { ai3: { everything: true, lifeLocked: true } };
    const loss = applyMutations(s, [
      { type: 'CHANGE_LIFE', target: 'ai3', amount: -5, isDamage: true },
      { type: 'CHANGE_LIFE', target: 'ai3', amount: -2 }
    ], 'ai2');
    expect(loss.ai3Life).toBe(40); expect(loss.stack).toEqual([]);
    s.ai2Battlefield.push(creature('hit', { attacking: true, attackingPlayer: 'ai3' }));
    s.currentPhase = 'declareBlockers';
    const combat = resolveCombatDamageStep(s);
    expect(combat.ai3Life).toBe(40); expect(combat.stack).toEqual([]);
  });

  it('first-strike and regular damage produce separate mill triggers', () => {
    const s = podState(); s.ai2Battlefield = [card('Mindcrank'), creature('double', {
      attacking: true, attackingPlayer: 'ai3', keywords: ['Double strike'] })];
    s.ai3Library = library('ai3'); s.currentPhase = 'declareBlockers';
    const first = resolveCrank(resolveCombatDamageStep(s));
    expect(first.ai3Graveyard).toHaveLength(3); expect(first.pendingCombatDamage).toBeTruthy();
    const second = resolveCrank(resolveCombatDamageStep(first));
    expect(second.ai3Graveyard).toHaveLength(6); expect(second.pendingCombatDamage).toBeNull();
  });
});
