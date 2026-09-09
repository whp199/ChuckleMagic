import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { viewFor } from '../mirror';
import { resolveCombatDamageStep } from '../combatDamage';
import {chooseZoneTriggerTarget,announcedTriggerSpec,zoneTargetCandidates} from '../zoneTargets';

describe('mana-value-limited graveyard returns in the precons', () => {
  it.each(seats)('Celestine reads life gained by %s and returns only that seat’s creature', side => {
    let s = podState(); const celestine = card('Celestine, the Living Saint', side);
    s[`${side}Battlefield`] = [celestine];
    s[`${side}Graveyard`] = [card('Solemn Simulacrum', side), card('Anger', side), card('Vrondiss, Rage of Ancients', side), card('Sol Ring', side)];
    s = applyMutations(s, [{ type: 'CHANGE_LIFE', target: side, amount: 4 }, { type: 'CHANGE_LIFE', target: side, amount: -2 }], side);
    const triggered = emitEvent(s, { type: 'endStep', controller: side }).state;
    expect(triggered.stack).toHaveLength(1);
    const done = resolveScriptedItem(triggered, triggered.stack[0], {}).state;
    expect(done[`${side}Battlefield`].map(c => c.name)).toContain('Solemn Simulacrum');
    expect(done[`${side}Graveyard`].map(c => c.name)).toContain('Vrondiss, Rage of Ancients');
    expect(viewFor(s, side).lifeGainedThisTurn.ai).toBe(4);
    for (const other of seats.filter(x => x !== side)) expect(emitEvent(s, { type: 'endStep', controller: other }).state.stack).toEqual([]);
  });

  it('Celestine’s combat lifelink pays for her end-step return', () => {
    const s = podState(); s.currentPhase = 'declareBlockers';
    const celestine = card('Celestine, the Living Saint', 'ai2', { attacking: true, attackingPlayer: 'ai3' });
    s.ai2Battlefield = [celestine]; s.ai2Graveyard = [card('Anger'), card("Pilgrim's Eye")];
    const combat = resolveCombatDamageStep(s);
    expect(combat.lifeGainedThisTurn.ai2).toBe(3);
    const triggered = emitEvent(combat, { type: 'endStep', controller: 'ai2' }).state;
    const done = resolveScriptedItem(triggered, triggered.stack[0], {}).state;
    // Anger costs four, so three life does not return it.
    expect(done.ai2Graveyard.map(c => c.name)).toContain('Anger');
    expect(done.ai2Battlefield.map(c => c.name)).toContain("Pilgrim's Eye");
  });

  it.each(['etb', 'attack'])('Sun Titan returns a permanent costing at most three on %s', type => {
    const s = podState(); const titan = card('Sun Titan'); s.ai2Battlefield = [titan];
    s.ai2Graveyard = [card('Sol Ring'), card('Solemn Simulacrum'), card('Chaos Warp')];
    const triggered = emitEvent(s, { type, controller: 'ai2', subject: titan }).state;
    expect(triggered.stack).toHaveLength(1);
    const result = resolveScriptedItem(triggered, triggered.stack[0], {});
    expect(result.handled).toBe(true);
    expect(result.state.ai2Battlefield.map(c => c.name)).toContain('Sol Ring');
    expect(result.state.ai2Graveyard).toHaveLength(2);
  });

  it('Sun Titan’s announced target includes lands and offers the optional return during resolution', () => {
    const s = podState(); const titan = card('Sun Titan', 'player'); s.playerBattlefield = [titan];
    s.seats.player.kind = 'human';
    s.playerGraveyard = [card('Sol Ring', 'player'), card('Mountain', 'player'), card('Solemn Simulacrum', 'player'), card('Chaos Warp', 'player')];
    const triggered = emitEvent(s, { type: 'attack', controller: 'player', subject: titan }).state;
    expect(triggered.pendingZoneTarget?.controller).toBe('player');
    expect(zoneTargetCandidates(triggered,announcedTriggerSpec(triggered.stack[0]),'player').map(c=>c.instanceId)).toEqual(s.playerGraveyard.slice(0,2).map(c=>c.instanceId));
    const chosen=chooseZoneTriggerTarget(triggered,'player_Sol Ring');
    const req=resolveScriptedItem(chosen,chosen.stack[0],{}).state.pendingResolutionChoice;
    expect(req.labels).toEqual(['Return Sol Ring','Do not return']);
  });

  it('an announced target exiled in response is not replaced with another card', () => {
    const s = podState(); const titan = card('Sun Titan'); s.ai2Battlefield = [titan];
    s.ai2Graveyard = [card('Sol Ring')];
    const triggered = emitEvent(s, { type: 'attack', controller: 'ai2', subject: titan }).state;
    const item = { ...triggered.stack[0], targetCardId: 'gone' }; triggered.stack = [item];
    const done = resolveScriptedItem(triggered, item, {}).state;
    expect(done.ai2Graveyard).toHaveLength(1);
  });

  it('zero life gained still permits a zero-mana creature', () => {
    const s = podState(); s.ai2Battlefield = [card('Celestine, the Living Saint')];
    s.ai2Graveyard = [creature('zero', { cmc: 0 }), card('Sol Ring')];
    const triggered = emitEvent(s, { type: 'endStep', controller: 'ai2' }).state;
    expect(resolveScriptedItem(triggered, triggered.stack[0], {}).state.ai2Battlefield.map(c => c.instanceId)).toContain('zero');
  });
});
