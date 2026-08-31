import { describe, it, expect } from 'vitest';
import { drawCards, progressPhase, generateInstanceId, shuffle, moveCardBetweenZones } from '../gameEngine';

const card = (name, id) => ({ name, instanceId: id });

const baseState = (over = {}) => ({
  playerLibrary: [card('A', 'a'), card('B', 'b')],
  playerHand: [],
  playerBattlefield: [],
  aiLibrary: [card('C', 'c')],
  aiHand: [],
  aiBattlefield: [],
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  playerDeckedOut: false,
  aiDeckedOut: false,
  currentPhase: 'main1',
  activePlayer: 'player',
  turnNumber: 1,
  hasPlayedLandThisTurn: false,
  landsPlayedThisTurn: 0,
  logHistory: [],
  ...over
});

describe('drawCards', () => {
  it('draws from the top of the library', () => {
    const next = drawCards(baseState(), 'player', 1);
    expect(next.playerHand.map(c => c.name)).toEqual(['A']);
    expect(next.playerLibrary).toHaveLength(1);
    expect(next.playerDeckedOut).toBe(false);
  });

  it('marks deckedOut when drawing from an empty library', () => {
    const next = drawCards(baseState({ playerLibrary: [] }), 'player', 1);
    expect(next.playerDeckedOut).toBe(true);
  });

  it('decks out mid-multidraw', () => {
    const next = drawCards(baseState(), 'player', 5);
    expect(next.playerHand).toHaveLength(2);
    expect(next.playerDeckedOut).toBe(true);
  });
});

describe('progressPhase', () => {
  it('advances through the phase order', () => {
    // 0.4.0 W1: main1 now leads into BEGIN COMBAT, the first of combat's five
    // steps, rather than into a single `combat` phase. See w1-phases.test.js.
    const next = progressPhase(baseState({ currentPhase: 'main1' }));
    expect(next.currentPhase).toBe('beginCombat');
  });

  it('empties mana pools on phase change', () => {
    const next = progressPhase(baseState({
      currentPhase: 'main1',
      playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 3, C: 0 }
    }));
    expect(next.playerManaPool.G).toBe(0);
  });

  it('flips active player and clears temp buffs at end of turn', () => {
    const next = progressPhase(baseState({
      currentPhase: 'end',
      playerBattlefield: [{ name: 'Elf', instanceId: 'e1', power: '1', toughness: '1', tempPower: 3, tempToughness: 3 }]
    }));
    expect(next.activePlayer).toBe('ai');
    expect(next.currentPhase).toBe('untap');
    expect(next.playerBattlefield[0].tempPower).toBeUndefined();
  });

  it('marks decking on the draw step with an empty library', () => {
    let state = baseState({ currentPhase: 'upkeep', playerLibrary: [] });
    state = progressPhase(state); // upkeep -> draw
    expect(state.currentPhase).toBe('draw');
    expect(state.playerDeckedOut).toBe(true);
  });
});

describe('moveCardBetweenZones', () => {
  it('moves normal cards and resets their state', () => {
    const state = baseState({
      playerBattlefield: [{ name: 'Bear', instanceId: 'b1', tapped: true, counters: 2 }],
      playerGraveyard: []
    });
    const next = moveCardBetweenZones(state, 'b1', 'battlefield', 'graveyard', 'player');
    expect(next.playerGraveyard).toHaveLength(1);
    expect(next.playerGraveyard[0]).toMatchObject({ tapped: false, counters: 0 });
  });

  it('tokens cease to exist when leaving the battlefield', () => {
    const state = baseState({
      playerBattlefield: [{ name: 'Elf Warrior', instanceId: 't1', isToken: true }],
      playerGraveyard: []
    });
    const next = moveCardBetweenZones(state, 't1', 'battlefield', 'graveyard', 'player');
    expect(next.playerBattlefield).toHaveLength(0);
    expect(next.playerGraveyard).toHaveLength(0); // gone entirely
    expect(next.logHistory.at(-1)).toMatch(/ceases to exist/);
  });
});

describe('generateInstanceId', () => {
  it('produces unique ids under load', () => {
    const seen = new Set();
    for (let i = 0; i < 5000; i++) {
      seen.add(generateInstanceId('x'));
    }
    expect(seen.size).toBe(5000);
  });
});

describe('shuffle', () => {
  it('preserves the multiset of cards', () => {
    const deck = Array.from({ length: 60 }, (_, i) => card(`c${i}`, `id${i}`));
    const shuffled = shuffle(deck);
    expect(shuffled).toHaveLength(60);
    expect(new Set(shuffled.map(c => c.instanceId)).size).toBe(60);
  });
});
