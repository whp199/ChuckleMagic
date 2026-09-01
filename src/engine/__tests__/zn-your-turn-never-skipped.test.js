// 0.7.22 ZN — "If I remove stops … it forces me to skip my turn."
//
// The per-step stop toggles governed the player's OWN turn-based windows: with
// the main-phase stops off, `shouldStop` answered "no stop set for main1" and
// the loop auto-passed a main phase the player had lands and spells for. The
// toggle governs EMPTY windows now; a window with something to do holds.

import { describe, it, expect } from 'vitest';
import { shouldStop, turnActionAvailable, DEFAULT_STOPS } from '../stops';

const OFF = { ...DEFAULT_STOPS, steps: { ...DEFAULT_STOPS.steps, main1: false, main2: false, declareAttackers: false } };
const forest = (id) => ({ instanceId: `player_${id}`, owner: 'player', name: 'Forest', typeLine: 'Basic Land — Forest', rulesText: '({T}: Add {G}.)', counters: 0, tapped: false });
const bear = (id, over = {}) => ({ instanceId: `player_${id}`, owner: 'player', name: 'Grizzly Bears', typeLine: 'Creature — Bear', manaCost: '{1}{G}', cmc: 2, rulesText: '', power: '2', toughness: '2', counters: 0, tapped: false, summoningSickness: false, ...over });
const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [], playerLife: 40, aiLife: 40,
  playerManaPool: {}, aiManaPool: {}, playerCommandZone: { inZone: false, commander: null }, aiCommandZone: { inZone: false, commander: null },
  stack: [], logHistory: [], turnNumber: 3, activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1',
  landsPlayedThisTurn: 0, ...over
});

describe('ZN — with the main-phase stops OFF', () => {
  it('a land in hand holds the window', () => {
    const s = state({ playerHand: [forest('h')] });
    expect(turnActionAvailable(s, 'player')).toBe('a land to play');
    expect(shouldStop(s, 'player', OFF)).toEqual({ stop: true, reason: 'your main1 — a land to play' });
  });
  it('a land in hand after the drop is used is NOT a reason — but a castable spell is', () => {
    const s = state({ playerHand: [forest('h'), bear('b')], playerBattlefield: [forest('f1'), forest('f2')], landsPlayedThisTurn: 1 });
    expect(turnActionAvailable(s, 'player')).toBe('a spell you can cast');
    expect(shouldStop(s, 'player', OFF).stop).toBe(true);
  });
  it('an unaffordable spell and a used drop: nothing to do, the window passes', () => {
    const s = state({ playerHand: [forest('h'), bear('b')], playerBattlefield: [forest('f1')], landsPlayedThisTurn: 1 });
    expect(turnActionAvailable(s, 'player')).toBeNull();
    expect(shouldStop(s, 'player', OFF)).toEqual({ stop: false, reason: 'no stop set for main1 and nothing to do' });
  });
  it('a sorcery-speed ability counts (equip) — the response walk would have skipped it', () => {
    const sword = { instanceId: 'player_sw', owner: 'player', name: 'Short Sword', typeLine: 'Artifact — Equipment', rulesText: 'Equipped creature gets +1/+1.\nEquip {1}', counters: 0, tapped: false };
    const s = state({ playerBattlefield: [sword, bear('b'), forest('f1')], landsPlayedThisTurn: 1 });
    expect(turnActionAvailable(s, 'player')).toBe('an ability you can activate');
  });
  it('the stop that IS set still wins, with the plain reason', () => {
    expect(shouldStop(state({ playerHand: [forest('h')] }), 'player', DEFAULT_STOPS)).toEqual({ stop: true, reason: 'your main1' });
  });
});

describe('ZN — declare attackers with its stop OFF', () => {
  it('holds while a creature can attack, passes when none can', () => {
    const can = state({ currentPhase: 'declareAttackers', playerBattlefield: [bear('b')] });
    expect(shouldStop(can, 'player', OFF)).toEqual({ stop: true, reason: 'your declareAttackers — creatures that can attack' });
    const cannot = state({ currentPhase: 'declareAttackers', playerBattlefield: [bear('b', { summoningSickness: true })] });
    expect(shouldStop(cannot, 'player', OFF).stop).toBe(false);
  });
});
