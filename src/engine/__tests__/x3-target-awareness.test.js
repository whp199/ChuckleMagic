// 0.4.1 X3 — canRespond stops counting a removal spell as a response once
// there is nothing on either battlefield it could legally hit. Carried from
// 0.4.0's §3: "an AI holding Counterspell with an empty stack correctly
// declines... but a removal instant with no legal creature to hit would
// still count as 'can respond'."
//
// The flip side matters just as much: a card the compiler can't read a
// target spec for must NOT be treated as targetless. Silence is the safe
// answer everywhere else in this engine (PROJECT_STATE §2b) and canRespond
// is not an exception — an unknown spec is evidence of nothing, so it stays
// respondable exactly as it was before this milestone.

import { describe, it, expect } from 'vitest';
import { canRespond, respondableOptions } from '../priority';

const emptyPool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });

const baseState = (over = {}) => ({
  playerHand: [], aiHand: [],
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [],
  playerLibrary: [], aiLibrary: [],
  playerManaPool: emptyPool(), aiManaPool: emptyPool(),
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  stack: [],
  currentPhase: 'main1',
  activePlayer: 'player',
  priorityPlayer: 'player',
  passedInSuccession: 0,
  logHistory: [],
  ...over
});

// Real Scryfall text.
const swordsToPlowshares = {
  instanceId: 'player_swords', owner: 'player', name: 'Swords to Plowshares',
  typeLine: 'Instant', manaCost: '{W}',
  rulesText: "Exile target creature. Its controller gains life equal to its power."
};

const counterspell = {
  instanceId: 'player_counter', owner: 'player', name: 'Counterspell',
  typeLine: 'Instant', manaCost: '{U}{U}',
  rulesText: 'Counter target spell.'
};

const untappedPlains = (id) => ({
  instanceId: `player_${id}`, owner: 'player', name: 'Plains',
  typeLine: 'Basic Land — Plains', rulesText: '', tapped: false
});

const untappedIsland = (id) => ({
  instanceId: `player_${id}`, owner: 'player', name: 'Island',
  typeLine: 'Basic Land — Island', rulesText: '', tapped: false
});

const bear = (id, side) => ({
  instanceId: `${side}_${id}`, owner: side, name: 'Grizzly Bears',
  typeLine: 'Creature — Bear', rulesText: '', power: '2', toughness: '2', tapped: false
});

describe('X3 — canRespond and a known but currently dead target spec', () => {
  it('declines a creature-removal instant when neither battlefield has a creature', () => {
    const state = baseState({
      playerHand: [swordsToPlowshares],
      playerBattlefield: [untappedPlains('l1')]
    });
    expect(canRespond(state, 'player')).toBe(false);
    expect(respondableOptions(state, 'player').spells).toHaveLength(0);
  });

  it('responds once a legal creature exists, on either side', () => {
    const withOwnCreature = baseState({
      playerHand: [swordsToPlowshares],
      playerBattlefield: [untappedPlains('l1'), bear('b1', 'player')]
    });
    expect(canRespond(withOwnCreature, 'player')).toBe(true);

    const withOpposingCreature = baseState({
      playerHand: [swordsToPlowshares],
      playerBattlefield: [untappedPlains('l1')],
      aiBattlefield: [bear('b1', 'ai')]
    });
    expect(canRespond(withOpposingCreature, 'player')).toBe(true);
  });

  it('does not touch spells the compiler has no target spec for (silence stays silence)', () => {
    const state = baseState({
      playerHand: [counterspell],
      playerBattlefield: [untappedIsland('l1'), untappedIsland('l2')]
    });
    // Empty board, no legal-target concept for a counterspell — still a
    // real response because "counter target spell" isn't a permanent-removal
    // shape getEffectTargetSpec knows how to read.
    expect(canRespond(state, 'player')).toBe(true);
  });
});
