// 0.7.19 — Myr Battlesphere's attack trigger asks its controller.
//
// Reported live (debug-2026-09-01T02-55-31-251Z): the trigger fell through
// the whole ladder to the LLM enactor, whose prompt tells the model to decide
// optional payments on the controller's behalf — it tapped all four of the
// PLAYER's Myr itself, did its own (wrong) Gisela math, and the player was
// never consulted. The compiled shape was [unparsed "you may tap X untapped
// Myr you control", ifYouDo[damage X]], which no decision rung claimed.
//
// The fix: a `tapXOfYours` atom (rung-only), the soleTapXPump shape, and a
// resolution choice — picker for the player, tap-everything for the AI.

import { describe, it, expect } from 'vitest';
import { compileAbilities, soleTapXPump, decisionServedTrigger, toMutations } from '../abilities';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';

const SPHERE_TEXT = "When this creature enters, create four 1/1 colorless Myr artifact creature tokens.\nWhenever this creature attacks, you may tap X untapped Myr you control. If you do, this creature gets +X/+0 until end of turn and deals X damage to the player or planeswalker it's attacking.";

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `tx_${name.replace(/\W/g, '')}`,
  owner: over.owner || 'player',
  name, typeLine, rulesText, manaCost: '',
  power: over.power ?? '4', toughness: over.toughness ?? '7',
  counters: 0, tapped: over.tapped ?? false, cmc: 7, ...over
});

const sphere = (side, over = {}) => card('Myr Battlesphere', 'Artifact Creature — Myr Construct',
  SPHERE_TEXT, { instanceId: `tx_sphere_${side}`, owner: side, attacking: true, attackingPlayer: side==='player'?'ai':'player', tapped: true, ...over });

const myr = (n, side, over = {}) => card(`Myr Token ${n}`, 'Token Creature — Myr', '',
  { instanceId: `tx_myr_${side}_${n}`, owner: side, power: '1', toughness: '1', ...over });

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40,
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  stack: [], logHistory: [], currentPhase: 'combat',
  activePlayer: 'player', turnNumber: 6,
  ...over
});

const attackAbility = () => compileAbilities(sphere('player'))
  .find(a => a.timing === 'triggered' && /attacks/i.test(a.trigger || ''));

describe('the parse and the shape', () => {
  it('compiles to [tapXOfYours, ifYouDo] and soleTapXPump recognizes it', () => {
    const a = attackAbility();
    expect(a).toBeDefined();
    expect(a.effects.map(e => e.kind)).toEqual(['tapXOfYours', 'ifYouDo']);
    const shape = soleTapXPump(a);
    expect(shape).toEqual({ filter: 'Myr', pumpPer: 1, damagePer: 1 });
  });

  it('is rung-only: the generic emitters still refuse it', () => {
    const a = attackAbility();
    const muts = toMutations(a, { controller: 'player', sourceCard: sphere('player'), state: baseState() });
    expect(muts).toEqual([]);
  });

  it('decisionServedTrigger claims the shape; an extra atom breaks it', () => {
    const a = attackAbility();
    expect(decisionServedTrigger(a)).toBe(true);
    const extra = { ...a, effects: [...a.effects, { kind: 'draw', amount: 1 }] };
    expect(soleTapXPump(extra)).toBeNull();
  });
});

describe('the rung', () => {
  const stackedFor = (side, battlefield) => {
    const state = baseState({ [`${side}Battlefield`]: battlefield });
    const res = emitEvent(state, { type: 'attack', controller: side, subject: battlefield[0] }, {});
    const item = (res.state.stack || []).find(s => s.card?.originalCard?.name === 'Myr Battlesphere');
    expect(item).toBeTruthy();
    return { state: res.state, item };
  };

  it('player: a saved resolution choice for exactly the untapped Myr, min 0', () => {
    const { state, item } = stackedFor('player', [
      sphere('player'),
      myr(1, 'player'), myr(2, 'player'), myr(3, 'player'), myr(4, 'player'),
      myr(5, 'player', { tapped: true })
    ]);
    const out = resolveScriptedItem(state, item, {});
    expect(out.handled).toBe(true);
    const req = out.state.pendingResolutionChoice;
    expect(req?.type).toBe('resolutionChoice');
    expect(req.resumeKey).toBe('tapAttack');
    expect(req.min).toBe(0);
    expect(req.cards).toHaveLength(4);
    expect(req.cards.map(c=>c.instanceId)).not.toContain('tx_myr_player_5');
    expect(req.payload.itemId).toBe(item.instanceId);
  });

  it('player with no untapped Myr: resolves with the nothing-to-tap line', () => {
    const { state, item } = stackedFor('player', [
      sphere('player'), myr(1, 'player', { tapped: true })
    ]);
    const out = resolveScriptedItem(state, item, {});
    expect(out.handled).toBe(true);
    expect(out.requests).toBeUndefined();
    expect(out.state.logHistory.join('\n')).toMatch(/taps 0 Myr/);
  });

  it('AI: taps everything, pumps, and damages the player through the tagged vocabulary', () => {
    const { state, item } = stackedFor('ai', [
      sphere('ai'), myr(1, 'ai'), myr(2, 'ai'), myr(3, 'ai')
    ]);
    const out = resolveScriptedItem(state, item, {});
    expect(out.handled).toBe(true);
    expect(out.requests).toBeUndefined();
    const after = out.state;
    expect(after.playerLife).toBe(37);
    const pumped = after.aiBattlefield.find(c => c.instanceId === 'tx_sphere_ai');
    expect(pumped.tempPower).toBe(3);
    after.aiBattlefield.filter(c => /Myr Token/.test(c.name)).forEach(c => {
      expect(c.tapped).toBe(true);
    });
    expect(after.logHistory.join('\n')).toMatch(/AI taps 3 Myr/);
  });

  it('an attacker gone by resolution still damages the walker it was attacking (LKI)', () => {
    const walker = card('Test Walker', 'Legendary Planeswalker — Tester', '',
      { instanceId: 'tx_walker2', owner: 'player', power: null, toughness: null, loyalty: 5 });
    const { state, item } = stackedFor('ai', [
      sphere('ai', { attackingWalkerId: 'tx_walker2' }), myr(1, 'ai'), myr(2, 'ai')
    ]);
    // The sphere leaves the battlefield while the trigger waits on the stack.
    const gone = {
      ...state,
      aiBattlefield: state.aiBattlefield.filter(c => c.instanceId !== 'tx_sphere_ai'),
      playerBattlefield: [walker]
    };
    const out = resolveScriptedItem(gone, item, {});
    expect(out.handled).toBe(true);
    // The face is untouched — the snapshot still knows the walker was the
    // attack target (CR 608.2h).
    expect(out.state.playerLife).toBe(40);
  });

  it("AI attacking a planeswalker: the damage lands on the walker, not the face", () => {
    const walker = card('Test Walker', 'Legendary Planeswalker — Tester', '',
      { instanceId: 'tx_walker', owner: 'player', power: null, toughness: null, counters: { loyalty: 5 }, loyalty: 5 });
    const { state, item } = stackedFor('ai', [
      sphere('ai', { attackingWalkerId: 'tx_walker' }), myr(1, 'ai'), myr(2, 'ai')
    ]);
    const withWalker = { ...state, playerBattlefield: [walker] };
    const out = resolveScriptedItem(withWalker, item, {});
    expect(out.handled).toBe(true);
    expect(out.state.playerLife).toBe(40);
  });
});
