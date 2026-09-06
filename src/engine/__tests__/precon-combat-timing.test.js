import { describe, expect, it } from 'vitest';
import { preconCard as card, creature, podState } from './precon-helpers';
import { resolveCombatDamageStep } from '../combatDamage';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { runStateBasedActions } from '../sba';
import { stripUntilEndOfTurn } from '../temporary';
import { progressPhase } from '../../services/gameEngine';

const combatState = (two = false) => {
  const s = podState(); s.currentPhase = 'declareBlockers';
  if (two) { s.turnOrder = ['player', 'ai']; s.seats = { player: { kind: 'ai' }, ai: { kind: 'ai' } }; s.activePlayer = 'player'; }
  return s;
};

describe('combat priority and persistent damage for the precons', () => {
  it.each([false, true])('a nonblocking first striker creates no extra damage step (two seats: %s)', two => {
    const s = combatState(two); const side = two ? 'player' : 'ai2'; const defender = two ? 'ai' : 'ai3';
    s[`${side}Battlefield`] = [creature('attacker', { owner: side, attacking: true, attackingPlayer: defender })];
    s[`${defender}Battlefield`] = [creature('spectator', { owner: defender, keywords: ['First strike'] })];
    const done = resolveCombatDamageStep(s);
    expect(done[`${defender}Life`]).toBe(37);
    expect(done.pendingCombatDamage).toBeNull();
    expect(done.combatDamageComplete).toBe(true);
    expect(resolveCombatDamageStep(done)).toBe(done);
  });

  it('combat status survives damage and ends when the end-of-combat step ends', () => {
    const s = combatState();
    s.ai2Battlefield = [creature('attacker', { owner: 'ai2', attacking: true, attackingPlayer: 'ai3', blockedBy: ['blocker'], toughness: '5' })];
    s.ai3Battlefield = [creature('blocker', { owner: 'ai3', blocking: 'attacker', toughness: '5' })];
    const damage = resolveCombatDamageStep(s);
    const end = progressPhase(damage);
    expect(end.currentPhase).toBe('endCombat');
    expect(end.ai2Battlefield[0]).toMatchObject({ attacking: true, attackingPlayer: 'ai3', blockedBy: ['blocker'], damageMarked: 3 });
    expect(end.ai3Battlefield[0].blocking).toBe('attacker');
    const main = progressPhase(end);
    expect(main.currentPhase).toBe('main2');
    expect(main.ai2Battlefield[0]).toMatchObject({ attacking: false, blockedBy: [], damageMarked: 3 });
    expect(main.ai2Battlefield[0].attackingPlayer).toBeUndefined();
    expect(main.ai3Battlefield[0].blocking).toBeNull();
    const nextCombat = progressPhase({ ...main, currentPhase: 'main1' });
    expect(nextCombat.combatDamageComplete).toBe(false);
  });

  it.each([false, true])('a double-striking Dragon Spirit sacrifices before regular damage (two seats: %s)', two => {
    const s = combatState(two); const side = two ? 'player' : 'ai2'; const defender = two ? 'ai' : 'ai3';
    const spirit = creature('spirit', { owner: side, isToken: true, power: '5', toughness: '4',
      rulesText: 'When this token deals damage, sacrifice it.', keywords: ['Double strike'], attacking: true, attackingPlayer: defender });
    s[`${side}Battlefield`] = [spirit];
    const first = resolveCombatDamageStep(s);
    expect(first[`${defender}Life`]).toBe(35);
    expect(first.pendingCombatDamage?.step).toBe('normal');
    expect(first.priorityPlayer).toBe(side);
    expect(first.stack).toHaveLength(1);
    expect(resolveCombatDamageStep(first)).toBe(first);
    const sacrificed = resolveScriptedItem(first, first.stack[0], {}).state;
    expect(sacrificed[`${side}Battlefield`]).toHaveLength(0);
    const normal = resolveCombatDamageStep(JSON.parse(JSON.stringify(sacrificed)));
    expect(normal[`${defender}Life`]).toBe(35);
    expect(normal.pendingCombatDamage).toBeNull();
  });

  it('damage marked before combat contributes to lethal combat damage', () => {
    const s = combatState();
    s.ai2Battlefield = [creature('attacker', { owner: 'ai2', attacking: true, attackingPlayer: 'ai3', power: '1', toughness: '5', blockedBy: ['blocker'] })];
    s.ai3Battlefield = [creature('blocker', { owner: 'ai3', damageMarked: 2 })];
    const done = resolveCombatDamageStep(s);
    expect(done.ai3Graveyard.map(c => c.instanceId)).toContain('blocker');
    expect(done.ai2Battlefield[0].damageMarked).toBe(3);
    expect(stripUntilEndOfTurn(done.ai2Battlefield[0]).damageMarked).toBeUndefined();
  });

  it('losing double strike after first-strike damage does not grant another strike', () => {
    const s = combatState();
    s.ai2Battlefield = [creature('striker', { owner: 'ai2', attacking: true, attackingPlayer: 'ai3', keywords: ['Double strike'] })];
    const first = resolveCombatDamageStep(s);
    first.ai2Battlefield[0].keywords = [];
    const done = resolveCombatDamageStep(first);
    expect(done.ai3Life).toBe(37);
  });

  it('gaining first strike in the window does not take away a regular strike', () => {
    const s = combatState();
    s.ai2Battlefield = [creature('first', { owner: 'ai2', attacking: true, attackingPlayer: 'ai3', keywords: ['First strike'] }),
      creature('regular', { owner: 'ai2', attacking: true, attackingPlayer: 'ai3' })];
    const first = resolveCombatDamageStep(s);
    const response = applyMutations(first, [{ type: 'GRANT_TEMP', cardIds: ['regular'], flags: ['first strike'] }], 'ai2', {});
    expect(resolveCombatDamageStep(response).ai3Life).toBe(34);
  });

  it('damage and a response between steps affect the regular damage result', () => {
    const s = combatState();
    s.ai2Battlefield = [creature('attacker', { owner: 'ai2', attacking: true, attackingPlayer: 'ai3', keywords: ['Double strike'], power: '2', toughness: '5', blockedBy: ['blocker'] })];
    s.ai3Battlefield = [creature('blocker', { owner: 'ai3', toughness: '5' })];
    const first = resolveCombatDamageStep(s);
    expect(first.ai3Battlefield[0].damageMarked).toBe(2);
    const response = applyMutations(first, [{ type: 'GRANT_TEMP', cardIds: ['blocker'], tempPower: 0, tempToughness: -3 }], 'ai2', {});
    expect(response.ai3Graveyard.map(c => c.instanceId)).toContain('blocker');
    const normal = resolveCombatDamageStep(response);
    expect(normal.ai3Life).toBe(40); // A blocked attacker stays blocked.
    expect(normal.ai2Battlefield[0].damageMarked || 0).toBe(0);
  });

  it('Vrondiss keeps damage marked after combat and can die to later damage', () => {
    const s = combatState(); const v = card('Vrondiss, Rage of Ancients', 'ai2', { attacking: true, attackingPlayer: 'ai3', blockedBy: ['blocker'] });
    s.ai2Battlefield = [v]; s.ai3Battlefield = [creature('blocker', { owner: 'ai3', power: '3', toughness: '8' })];
    const done = resolveCombatDamageStep(s);
    expect(done.ai2Battlefield[0].damageMarked).toBe(3);
    expect(done.stack).toHaveLength(1);
    const later = applyMutations(done, [{ type: 'DAMAGE_CREATURE', cardId: v.instanceId, amount: 2 }], 'ai3', {});
    expect(later.ai2Graveyard.map(c => c.instanceId)).toContain(v.instanceId);
    expect(later.stack).toHaveLength(2);
  });

  it('losing indestructible exposes lethal marked damage to state-based actions', () => {
    const s = combatState(); s.ai2Battlefield = [creature('shielded', { indestructible: true, damageMarked: 3 })];
    expect(runStateBasedActions(s).ai2Battlefield).toHaveLength(1);
    s.ai2Battlefield[0].indestructible = false;
    expect(runStateBasedActions(s).ai2Graveyard).toHaveLength(1);
  });
});
