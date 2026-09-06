import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { resolveCombatDamageStep } from '../combatDamage';
import { stampPlayerProtection } from '../playerProtection';

const resolveAll = state => {
  let next = state;
  for (let i = 0; next.stack.length && i < 20; i++) {
    const result = resolveScriptedItem(next, next.stack.at(-1), {});
    expect(result.handled).toBe(true); next = result.state;
  }
  return next;
};

describe('Assault Intercessor observes the controller of each dying opposing creature', () => {
  it('groups all simultaneous death triggers in APNAP order above the existing stack', () => {
    const s = podState(); s.activePlayer = 'ai2';
    s.stack = [{ instanceId: 'existing', card: { name: 'Existing spell' }, controller: 'ai' }];
    s.ai2Battlefield = [card('Assault Intercessor', 'ai2')];
    s.ai3Battlefield = [card('Assault Intercessor', 'ai3')];
    s.playerBattlefield = [creature('player_bear')]; s.aiBattlefield = [creature('ai_bear')];
    const pending = applyMutations(s, [{ type: 'DESTROY_ALL', filter: { types: ['creature'] } }], 'ai2');
    expect(pending.stack[0]).toEqual(s.stack[0]);
    expect(pending.stack.slice(1).map(i => i.controller)).toEqual(['ai2', 'ai2', 'ai2', 'ai3', 'ai3', 'ai3']);
  });
  it.each(seats)('%s sees opposing casualties even when it dies in the same wipe', side => {
    const s = podState();
    for (const seat of seats) s[`${seat}Battlefield`] = [creature(`${seat}_bear`, { owner: seat })];
    s[`${side}Battlefield`].push(card('Assault Intercessor', side));
    const pending = applyMutations(s, [{ type: 'DESTROY_ALL', filter: { types: ['creature'] } }], side);
    expect(pending.stack).toHaveLength(3);
    for (const seat of seats) expect(pending[`${seat}Life`]).toBe(40);
    const done = resolveAll(pending);
    for (const seat of seats) expect(done[`${seat}Life`]).toBe(seat === side ? 40 : 38);
  });

  it('sees simultaneous deaths from zero toughness and combat damage', () => {
    const s = podState(); s.activePlayer = 'ai2'; s.currentPhase = 'combatDamage';
    const intercessor = card('Assault Intercessor', 'ai2', { power: '3', toughness: '2' });
    s.ai2Battlefield = [intercessor]; s.ai3Battlefield = [creature('bear', { owner: 'ai3', toughness: '2' })];
    const zero = applyMutations(s, [{ type: 'GRANT_TEMP', cardIds: [intercessor.instanceId, 'bear'], tempToughness: -2 }], 'ai2');
    expect(zero.stack).toHaveLength(1); expect(resolveAll(zero).ai3Life).toBe(38);
    const attacker = { ...intercessor, rulesText: intercessor.rulesText.replace('First strike, menace\n', ''),
      keywords: [], attacking: 'ai3', blockedBy: ['bear'] };
    const combat = { ...s, ai2Battlefield: [attacker], ai3Battlefield: [{ ...s.ai3Battlefield[0], blocking: attacker.instanceId }] };
    const afterDamage = resolveCombatDamageStep(combat);
    expect(afterDamage.ai2Battlefield).toEqual([]); expect(afterDamage.ai3Battlefield).toEqual([]);
    expect(afterDamage.stack).toHaveLength(1);
    expect(resolveAll(afterDamage).ai3Life).toBe(38);
  });

  it('does not trigger on exile, noncreatures, its own creatures, or while phased out', () => {
    for (const mode of ['exile', 'artifact', 'own', 'phased']) {
      const s = podState(); s.ai2Battlefield = [card('Assault Intercessor', 'ai2', { phasedOut: mode === 'phased' })];
      const side = mode === 'own' ? 'ai2' : 'ai3';
      const target = mode === 'artifact' ? card('Sol Ring', side) : creature('bear', { owner: side });
      s[`${side}Battlefield`].push(target);
      const done = applyMutations(s, [{ type: 'MOVE_CARD', cardId: target.instanceId, to: mode === 'exile' ? 'exile' : 'graveyard' }], 'ai2');
      expect(done.stack).toEqual([]);
    }
  });

  it('uses the creature’s controller, includes tokens, and life loss bypasses protection from everything', () => {
    let s = podState(); s.ai2Battlefield = [card('Assault Intercessor')];
    s.ai3Battlefield = [creature('stolen', { owner: 'player', isToken: true })];
    s = stampPlayerProtection(s, 'ai3', { everything: true });
    const done = resolveAll(applyMutations(s, [{ type: 'MOVE_CARD', cardId: 'stolen', to: 'graveyard' }], 'ai2'));
    expect(done.ai3Life).toBe(38); expect(done.playerLife).toBe(40);
  });
});
