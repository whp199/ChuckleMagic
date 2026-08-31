// 0.2.2 Q1 — Counters framework.
// Typed counter map, normalizeCounters shim, ADD/REMOVE_COUNTER honoring
// counterType, ETB counter seeding (vanishing/fading), upkeep counter
// removal + sacrifice, CardWidget chips (via normalizeCounters contract).

import { describe, it, expect } from 'vitest';
import { normalizeCounters, counterNet, getStats } from '../../services/rules';
import { applyMutations, enterBattlefield, seedEnterCounters } from '../mutations';
import { emitEvent } from '../events';

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `i_${name.replace(/\W+/g, '_')}`,
  name,
  typeLine: over.typeLine || 'Creature — Elf',
  manaCost: over.manaCost ?? '{G}',
  cmc: over.cmc ?? 1,
  power: over.power ?? '1',
  toughness: over.toughness ?? '1',
  rulesText: over.rulesText ?? '',
  counters: 0,
  tapped: false,
  summoningSickness: false,
  ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerHand: [], aiHand: [],
  playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40,
  playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], activePlayer: 'player',
  ...over
});

describe('normalizeCounters', () => {
  it('accepts the legacy number shape (old saves, enactor output)', () => {
    expect(normalizeCounters({ counters: 3 })).toEqual({ '+1/+1': 3 });
    expect(normalizeCounters({ counters: 0 })).toEqual({});
    expect(normalizeCounters({})).toEqual({});
  });

  it('passes through a typed map, dropping zero/negative entries', () => {
    expect(normalizeCounters({ counters: { '+1/+1': 2, time: 3, charge: 0 } }))
      .toEqual({ '+1/+1': 2, time: 3 });
  });

  it('accepts a bare counters object (no card wrapper)', () => {
    expect(normalizeCounters({ '+1/+1': 1, '-1/-1': 2 })).toEqual({ '+1/+1': 1, '-1/-1': 2 });
    expect(normalizeCounters(4)).toEqual({ '+1/+1': 4 });
    expect(normalizeCounters(undefined)).toEqual({});
  });
});

describe('counterNet + getStats', () => {
  it('nets +1/+1 against -1/-1', () => {
    expect(counterNet({ counters: { '+1/+1': 3, '-1/-1': 1 } })).toBe(2);
    expect(counterNet({ counters: { '-1/-1': 2 } })).toBe(-2);
    expect(counterNet({ counters: 2 })).toBe(2); // legacy
  });

  it('getStats includes net counters and temp deltas', () => {
    const c = card('Bear', { power: '2', toughness: '2', counters: { '+1/+1': 1, '-1/-1': 2 }, tempPower: 1 });
    expect(getStats(c)).toEqual({ power: 2, toughness: 1 });
  });
});

describe('ADD_COUNTER / REMOVE_COUNTER mutations', () => {
  it('honors counterType (charge, -1/-1, etc.)', () => {
    const c = card('Artifact', { instanceId: 'a1', typeLine: 'Artifact', power: null, toughness: null });
    const state = baseState({ playerBattlefield: [c] });
    const next = applyMutations(state, [
      { type: 'ADD_COUNTER', cardId: 'a1', counterType: 'charge', amount: 2 },
      { type: 'ADD_COUNTER', cardId: 'a1', counterType: '-1/-1', amount: 1 }
    ], 'player', {});
    const found = next.playerBattlefield[0];
    expect(normalizeCounters(found)).toEqual({ charge: 2, '-1/-1': 1 });
  });

  it('defaults counterType to +1/+1 and merges with legacy number counters', () => {
    const c = card('Bear', { instanceId: 'b1', counters: 2 });
    const state = baseState({ playerBattlefield: [c] });
    const next = applyMutations(state, [{ type: 'ADD_COUNTER', cardId: 'b1' }], 'player', {});
    expect(normalizeCounters(next.playerBattlefield[0])).toEqual({ '+1/+1': 3 });
  });

  it('REMOVE_COUNTER removes typed counters and deletes empty keys', () => {
    const c = card('Hermit', { instanceId: 'h1', counters: { time: 1, '+1/+1': 2 } });
    const state = baseState({ playerBattlefield: [c] });
    const next = applyMutations(state, [
      { type: 'REMOVE_COUNTER', cardId: 'h1', counterType: 'time' },
      { type: 'REMOVE_COUNTER', cardId: 'h1', counterType: '+1/+1', amount: 1 }
    ], 'player', {});
    expect(normalizeCounters(next.playerBattlefield[0])).toEqual({ '+1/+1': 1 });
  });

  it('REMOVE_COUNTER clamps at 0 (no negative counters)', () => {
    const c = card('Bear', { instanceId: 'b1', counters: { charge: 1 } });
    const state = baseState({ playerBattlefield: [c] });
    const next = applyMutations(state, [
      { type: 'REMOVE_COUNTER', cardId: 'b1', counterType: 'charge', amount: 5 }
    ], 'player', {});
    expect(normalizeCounters(next.playerBattlefield[0])).toEqual({});
  });
});

describe('seedEnterCounters (ETB seeding)', () => {
  it('seeds time counters from vanishing N oracle', () => {
    const hermit = card('Deep Forest Hermit', {
      rulesText: 'Vanishing 3 (This creature enters the battlefield with three time counters on it. At the beginning of your upkeep, remove a time counter from it. When the last is removed, sacrifice it.) When Deep Forest Hermit enters the battlefield, create four 1/1 green Squirrel creature tokens.'
    });
    const seeded = seedEnterCounters(hermit);
    expect(normalizeCounters(seeded)).toEqual({ time: 3 });
  });

  it('seeds fade counters from fading N oracle', () => {
    const beast = card('Blastoderm', {
      rulesText: 'Fading 4 (This creature enters the battlefield with four fade counters on it. At the beginning of your upkeep, remove a fade counter from it. If you can\'t, sacrifice it.) Shroud.'
    });
    expect(normalizeCounters(seedEnterCounters(beast))).toEqual({ fade: 4 });
  });

  it('does not seed for cards without "enters with counters" text', () => {
    const bear = card('Grizzly Bears', { rulesText: '' });
    expect(normalizeCounters(seedEnterCounters(bear))).toEqual({});
  });

  it('enterBattlefield seeds counters on arrival', () => {
    const hermit = card('Deep Forest Hermit', {
      rulesText: 'Vanishing 3 (This creature enters the battlefield with three time counters on it.) When Deep Forest Hermit enters the battlefield, create four 1/1 green Squirrel creature tokens.'
    });
    const state = baseState();
    const next = enterBattlefield(state, hermit, 'player', {});
    expect(normalizeCounters(next.playerBattlefield[0])).toEqual({ time: 3 });
  });
});

describe('vanishing upkeep (preScan)', () => {
  const hermit = () => card('Deep Forest Hermit', {
    instanceId: 'h1',
    rulesText: 'Vanishing 3 (This creature enters the battlefield with three time counters on it. At the beginning of your upkeep, remove a time counter from it. When the last is removed, sacrifice it.) When Deep Forest Hermit enters the battlefield, create four 1/1 green Squirrel creature tokens.',
    counters: { time: 3 }
  });

  it('removes one time counter on each upkeep', () => {
    const state = baseState({ playerBattlefield: [hermit()] });
    const res = emitEvent(state, { type: 'upkeep', controller: 'player' }, {});
    expect(normalizeCounters(res.state.playerBattlefield[0])).toEqual({ time: 2 });
    // No stack trigger for the removal itself (mechanic, not a trigger)
    expect(res.state.stack.filter(i => (i.card?.name || '').includes('Vanishing'))).toHaveLength(0);
  });

  it('sacrifices the permanent when the last counter would be removed, firing dies', () => {
    const h = hermit();
    h.counters = { time: 1 };
    const artist = card('Blood Artist', {
      instanceId: 'ba1',
      rulesText: 'Whenever Blood Artist or another creature dies, target player loses 1 life and you gain 1 life.'
    });
    const state = baseState({ playerBattlefield: [h, artist] });
    const res = emitEvent(state, { type: 'upkeep', controller: 'player' }, {});
    // Hermit is gone, in the graveyard
    expect(res.state.playerBattlefield.find(c => c.instanceId === 'h1')).toBeUndefined();
    expect(res.state.playerGraveyard.some(c => c.instanceId === 'h1')).toBe(true);
    // Blood Artist is registry-known (triggers.js) so its dies trigger
    // auto-fires: opponent loses 1 life, controller gains 1
    expect(res.state.aiLife).toBe(39);
    expect(res.state.playerLife).toBe(41);
    // Log mentions the sacrifice
    expect(res.state.logHistory.some(l => /sacrificed/i.test(l))).toBe(true);
  });

  it('leaves non-vanishing permanents untouched', () => {
    const bear = card('Grizzly Bears', { instanceId: 'g1' });
    const state = baseState({ playerBattlefield: [bear] });
    const res = emitEvent(state, { type: 'upkeep', controller: 'player' }, {});
    expect(res.state.playerBattlefield).toHaveLength(1);
    expect(normalizeCounters(res.state.playerBattlefield[0])).toEqual({});
  });
});
