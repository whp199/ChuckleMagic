import { describe, expect, it } from 'vitest';
import { seats, preconCard as card, creature, podState } from './precon-helpers';
import { applyMutations } from '../mutations';
import { emitDamageEvents } from '../damageEvents';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { resolveCombatSide } from '../../services/combat';

const resolveTop = s => {
  const result = resolveScriptedItem(s, s.stack.at(-1), {});
  expect(result.handled).toBe(true);
  expect(result.state).toBeTruthy();
  return result.state;
};
const damage = (s, target, amount, source = creature('source', { owner: 'ai3' })) =>
  applyMutations(s, [{ type: 'DAMAGE_CREATURE', cardId: target.instanceId, amount,
    sourceCard: source, sourceSide: source.owner }], source.owner, {});
const spiritFrom = (seat = 'ai2') => {
  const s = podState(); const v = card('Vrondiss, Rage of Ancients', seat);
  s[`${seat}Battlefield`] = [v];
  const done = resolveTop(damage(s, v, 1));
  return { s: done, spirit: done[`${seat}Battlefield`].find(c => c.isToken) };
};

describe('Vrondiss and damage-triggered abilities', () => {
  it.each(seats)('stacks enrage and creates the printed Dragon Spirit for %s', seat => {
    const s = podState(); const v = card('Vrondiss, Rage of Ancients', seat);
    s[`${seat}Battlefield`] = [v];
    const hit = damage(s, v, 1);
    expect(hit[`${seat}Battlefield`]).toHaveLength(1);
    expect(hit.stack).toHaveLength(1);
    expect(hit.stack[0].controller).toBe(seat);
    const token = resolveTop(hit)[`${seat}Battlefield`].find(c => c.isToken);
    expect(token).toMatchObject({ power: 5, toughness: 4, owner: seat });
    expect(token.colors).toEqual(['R', 'G']);
    expect(token.rulesText).toBe('When this token deals damage, sacrifice it.');
    expect(token.typeLine).toContain('Dragon Spirit');
  });

  it('still triggers when the damage kills Vrondiss', () => {
    const s = podState(); const v = card('Vrondiss, Rage of Ancients'); s.ai2Battlefield = [v];
    const hit = damage(s, v, 10);
    expect(hit.ai2Battlefield).toHaveLength(0);
    expect(hit.ai2Graveyard.map(c => c.instanceId)).toContain(v.instanceId);
    expect(resolveTop(hit).ai2Battlefield.filter(c => c.isToken)).toHaveLength(1);
  });

  it('triggers through indestructible, but zero damage creates no trigger', () => {
    const s = podState(); const v = card('Vrondiss, Rage of Ancients', 'ai2', { indestructible: true });
    s.ai2Battlefield = [v];
    expect(damage(s, v, 10).stack).toHaveLength(1);
    expect(damage(s, v, 0).stack).toHaveLength(0);
  });

  it('a die roll resolves through self-damage, then a separate enrage trigger', () => {
    const s = podState(); const v = card('Vrondiss, Rage of Ancients'); s.ai2Battlefield = [v];
    const rolled = emitEvent(s, { type: 'diceRolled', controller: 'ai2' }, {}).state;
    const hit = resolveTop(rolled);
    expect(hit.ai2Battlefield[0].damageMarked).toBe(1);
    expect(hit.stack).toHaveLength(1);
    expect(resolveTop(hit).ai2Battlefield.filter(c => c.isToken)).toHaveLength(1);
  });

  it.each(['player', 'permanent'])('a Spirit dealing damage to a %s stacks its sacrifice', targetKind => {
    const { s, spirit } = spiritFrom();
    const hit = emitDamageEvents(s, [{ source: spirit, sourceSide: 'ai2', targetKind, targetSide: 'ai3', amount: 5 }]);
    expect(hit.stack).toHaveLength(1);
    expect(hit.ai2Battlefield.some(c => c.instanceId === spirit.instanceId)).toBe(true);
    expect(resolveTop(hit).ai2Battlefield.some(c => c.instanceId === spirit.instanceId)).toBe(false);
    expect(resolveTop({ ...hit, stack: [{ ...hit.stack[0], countered: true }] }).ai2Battlefield
      .some(c => c.instanceId === spirit.instanceId)).toBe(true);
  });

  it('cannot sacrifice a Spirit that another player now controls', () => {
    const { s, spirit } = spiritFrom();
    const hit = emitDamageEvents(s, [{ source: spirit, sourceSide: 'ai2', targetKind: 'player', targetSide: 'ai3', amount: 5 }]);
    hit.ai2Battlefield = hit.ai2Battlefield.filter(c => c.instanceId !== spirit.instanceId);
    hit.ai3Battlefield = [spirit];
    expect(resolveTop(hit).ai3Battlefield).toHaveLength(1);
  });

  it('two blockers deal simultaneous damage for one enrage trigger', () => {
    const s = podState(); const v = card('Vrondiss, Rage of Ancients', 'ai2', { blockedBy: ['b1', 'b2'] });
    const blockers = [creature('b1', { power: '1' }), creature('b2', { power: '1' })];
    s.ai2Battlefield = [v]; s.ai3Battlefield = blockers;
    const combat = resolveCombatSide({ attackers: [v], defenders: blockers, attackerSide: 'ai2', defenderSide: 'ai3' });
    const done = emitDamageEvents(s, combat.damageHits);
    expect(done.stack.filter(i => i.card.originalCard?.instanceId === v.instanceId)).toHaveLength(1);
    expect(done.stack[0].triggerContext.payload.damage).toBe(2);
  });

  it('first-strike and regular damage are separate enrage events', () => {
    const s = podState(); const v = card('Vrondiss, Rage of Ancients', 'ai2', { blockedBy: ['b1'], indestructible: true });
    const blocker = creature('b1', { power: '1', toughness: '10', keywords: ['Double strike'] });
    s.ai2Battlefield = [v]; s.ai3Battlefield = [blocker];
    const combat = resolveCombatSide({ attackers: [v], defenders: [blocker], attackerSide: 'ai2', defenderSide: 'ai3' });
    expect(emitDamageEvents(s, combat.damageHits).stack).toHaveLength(2);
  });

  it('a Spirit hitting several recipients simultaneously sacrifices only once', () => {
    const { s, spirit } = spiritFrom();
    const done = emitDamageEvents(s, ['ai', 'ai3'].map(targetSide => ({ source: spirit, sourceSide: 'ai2',
      targetKind: 'player', targetSide, amount: 3 })));
    expect(done.stack).toHaveLength(1);
  });

  it('Dragonborn Champion watches each qualifying damage event by its controller', () => {
    const s = podState(); const champion = card('Dragonborn Champion'); s.ai2Battlefield = [champion];
    s.ai2Library = [creature('draw1'), creature('draw2'), creature('draw3')];
    const source = creature('blaster', { owner: 'ai2' });
    const hit = { source, sourceSide: 'ai2', targetKind: 'player', targetSide: 'ai3', amount: 5 };
    for (const change of [{ amount: 4 }, { targetKind: 'permanent' }, { sourceSide: 'ai3' }])
      expect(emitDamageEvents(s, [{ ...hit, ...change }]).stack).toHaveLength(0);
    let done = emitDamageEvents(s, ['player', 'ai', 'ai3'].map(targetSide => ({ ...hit, targetSide })));
    expect(done.stack).toHaveLength(3);
    while (done.stack.length) done = resolveTop(done);
    expect(done.ai2Hand).toHaveLength(3);
  });
});
