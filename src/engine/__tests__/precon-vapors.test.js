import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { resolveScriptedItem } from '../resolution';
import { resumeRequest } from '../requests';
import { stampPlayerProtection } from '../playerProtection';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { viewFor, fromView, swapAction } from '../mirror';
import { emitEvent } from '../events';

const spell = side => ({ instanceId: 'vapors-spell', controller: side, card: card('Consuming Vapors', side), castFrom: 'hand' });
const resolve = (s, item = s.stack.at(-1)) => {
  const result = resolveScriptedItem(s, item, {}); expect(result.handled).toBe(true); return result.state;
};

describe('Consuming Vapors targets a player, who chooses a sacrifice', () => {
  it.each(seats)('%s gains the sacrificed creature’s current toughness and rebounds', side => {
    const s = podState(); const target = seats.find(x => x !== side);
    const doomed = creature('sacrifice', { owner: target, power: '2', toughness: '3',
      counters: { '+1/+1': 2 }, tempToughness: 1 });
    s[`${target}Battlefield`] = [doomed, creature('big', { owner: target, power: '9', toughness: '9' })];
    s.stack = [{ ...spell(side), targetCardId: target }];
    const done = resolve(s);
    expect(done[`${side}Life`]).toBe(46);
    expect(done[`${target}Graveyard`].map(c => c.instanceId)).toEqual(['sacrifice']);
    expect(done[`${target}Battlefield`].map(c => c.instanceId)).toEqual(['big']);
    expect(done[`${side}Exile`][0].name).toBe('Consuming Vapors');
    expect(done.delayedRebound[0].controller).toBe(side);
  });

  it('lets the targeted human choose, saves the continuation, then gains life for the caster', () => {
    const s = podState(); s.seats.player.kind = 'human';
    s.playerBattlefield = [creature('player_small', { owner: 'player', toughness: '2' }),
      creature('player_big', { owner: 'player', toughness: '7' })];
    s.stack = [{ ...spell('ai3'), targetCardId: 'player' }];
    const pending = resolve(s);
    expect(pending.playerBattlefield).toHaveLength(2);
    expect(pending.ai3Life).toBe(40); expect(pending.ai3Exile).toEqual([]);
    expect(pending.pendingKeepSacrifice).toMatchObject({ side: 'player', sacrifice: 1 });
    const saved = JSON.parse(JSON.stringify(pending));
    for (const side of seats) expect(fromView(viewFor(saved, side), side)).toEqual(saved);
    for (const invalid of [[], ['unknown'], ['player_small', 'player_big']]) {
      const refused = resumeRequest(saved, saved.pendingKeepSacrifice, invalid, {}).state;
      expect(refused.pendingKeepSacrifice).toBeTruthy();
      expect(refused.playerBattlefield).toHaveLength(2);
      expect(refused.ai3Life).toBe(40); expect(refused.ai3Exile).toEqual([]);
    }
    const done = resumeRequest(saved, saved.pendingKeepSacrifice, ['player_big'], {}).state;
    expect(done.playerBattlefield[0].instanceId).toBe('player_small');
    expect(done.ai3Life).toBe(47); expect(done.ai3Exile[0].name).toBe('Consuming Vapors');
    expect(done.pendingKeepSacrifice).toBeNull();
    expect(done.delayedRebound).toHaveLength(1);
  });

  it('allows targeting yourself and sacrificing a token, which ceases to exist', () => {
    const s = podState(); s.ai2Battlefield = [creature('token', { owner: 'ai2', isToken: true, toughness: '5' })];
    s.stack = [{ ...spell('ai2'), targetCardId: 'ai2' }];
    const done = resolve(s);
    expect(done.ai2Life).toBe(45); expect(done.ai2Battlefield).toEqual([]); expect(done.ai2Graveyard).toEqual([]);
  });

  it('gains no life from an empty or phased-out creature board but still rebounds', () => {
    const s = podState(); s.ai3Battlefield = [creature('phased', { owner: 'ai3', phasedOut: true })];
    s.stack = [{ ...spell('ai2'), targetCardId: 'ai3' }];
    const done = resolve(s);
    expect(done.ai2Life).toBe(40); expect(done.ai3Battlefield).toEqual(s.ai3Battlefield);
    expect(done.delayedRebound).toHaveLength(1);
  });

  it.each(['protected', 'departed'])('a target that became %s makes the spell fail without rebound', kind => {
    let s = podState(); s.ai3Battlefield = [creature('bear', { owner: 'ai3' })];
    s.stack = [{ ...spell('ai2'), targetCardId: 'ai3' }];
    if (kind === 'protected') s = stampPlayerProtection(s, 'ai3', { everything: true });
    else s.seats.ai3.eliminated = { reason: 'concede' };
    const done = resolve(s);
    expect(done.ai2Graveyard[0].name).toBe('Consuming Vapors');
    expect(done.ai2Exile).toEqual([]); expect(done.delayedRebound).toBeUndefined();
    expect(done.ai3Battlefield).toEqual(s.ai3Battlefield);
  });

  it.each(seats)('%s’s cast names its target before paying and survives seat transposition', side => {
    const s = podState(); s.activePlayer = side; s.priorityPlayer = side;
    s[`${side}Hand`] = [card('Consuming Vapors', side)]; s[`${side}ManaPool`] = { C: 3, B: 1 };
    const target = seats.find(x => x !== side);
    const action = { type: 'CAST_SPELL', cardId: `${side}_Consuming Vapors`, targetCardId: target };
    const view = viewFor(s, side); const aim = swapAction(action, side, 'ai');
    expect(validateAiAction(view, aim).ok).toBe(true);
    const done = fromView(applyAiAction(view, aim).state, side);
    expect(done.stack[0].targetCardId).toBe(target);
    expect(Object.values(done[`${side}ManaPool`]).reduce((n, x) => n + x, 0)).toBe(0);
    expect(done[`${side}Life`]).toBe(40);
    const bad = { ...aim, targetCardId: undefined };
    expect(validateAiAction(view, bad).ok).toBe(false);
    const refused = applyAiAction(view, bad).state;
    expect(refused.aiManaPool).toEqual(view.aiManaPool); expect(refused.aiHand).toEqual(view.aiHand);
  });

  it('the practice AI chooses a player target for both its hand cast and free upkeep cast', () => {
    const s = podState(); s.activePlayer = 'ai'; s.priorityPlayer = 'ai';
    s.aiHand = [card('Consuming Vapors', 'ai')]; s.aiManaPool = { C: 3, B: 1 };
    s.ai3Battlefield = [creature('bear', { owner: 'ai3' })];
    const action = generateDummyActions(s).actions.find(a => a.type === 'CAST_SPELL');
    expect(action.targetCardId).toBe('ai3');
    let done = resolve(applyAiAction(s, action).state);
    done.ai3Battlefield = [creature('bear2', { owner: 'ai3' })];
    done = emitEvent({ ...done, currentPhase: 'upkeep' }, { type: 'upkeep', controller: 'ai' }, {}).state;
    done = resolve(done);
    expect(done.stack[0]).toMatchObject({ castFrom: 'exile', targetCardId: 'ai3' });
    done = resolve(done);
    expect(done.aiGraveyard[0].name).toBe('Consuming Vapors');
    expect(done.ai3Battlefield).toEqual([]);
  });
});
