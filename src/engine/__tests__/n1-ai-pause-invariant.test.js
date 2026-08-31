// 0.6.8 N1 — the AI action queue pauses whenever an action stacks something.
//
// `applyAiAction`'s contract has said so since it was written: "shouldPause
// means the action put something on the stack, so the queue has to wait for it
// to resolve before the next action runs." It was maintained BY HAND at two
// branches — CAST_SPELL and ACTIVATE_ABILITY — and every other action that can
// stack something quietly violated it.
//
// PLAY_LAND is the one that showed, and it showed as an AI that looked bad at
// Magic. It routes through enterBattlefield, which fires ETB and LANDFALL, and a
// landfall trigger goes on the STACK — measured, Lotus Cobra returns
// `fired=[] stacked=["Lotus Cobra"]` with the mana pool untouched. With no pause
// the queue ran straight on: the AI tapped lands and paid for spells while its
// own mana trigger sat unresolved, so the mana arrived after everything was
// already paid for and emptied at end of phase.
//
// Asked of the STACK rather than added as a third branch, because "which actions
// can stack something" is not a list anyone keeps correct — DECLARE_ATTACK fires
// attack triggers too.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { applyAiAction } from '../aiExecutor';

const COBRA = 'Landfall — Whenever a land enters the battlefield under your control, add one mana of any color.';

const cobra = {
  instanceId: 'n1_cobra', owner: 'ai', name: 'Lotus Cobra',
  typeLine: 'Creature — Snake', rulesText: COBRA, manaCost: '{1}{G}', cmc: 2, counters: 0
};
const forestInHand = {
  instanceId: 'n1_forest', owner: 'ai', name: 'Forest',
  typeLine: 'Basic Land — Forest', rulesText: '', counters: 0
};
const bearInHand = {
  instanceId: 'n1_bear', owner: 'ai', name: 'Grizzly Bears',
  typeLine: 'Creature — Bear', rulesText: '', manaCost: '{1}{G}', cmc: 2, counters: 0,
  power: '2', toughness: '2'
};

const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerLibrary: [], aiLibrary: [],
  playerExile: [], aiExile: [],
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  landsPlayedThisTurn: 0, hasPlayedLandThisTurn: false,
  activePlayer: 'ai', currentPhase: 'main1',
  lifeLostThisTurn: { player: 0, ai: 0 },
  ...over
});

describe('N1 — a land drop that stacks a trigger pauses the queue', () => {
  it('pauses when a landfall trigger goes on the stack', () => {
    const res = applyAiAction(
      state({ aiBattlefield: [cobra], aiHand: [forestInHand] }),
      { type: 'PLAY_LAND', cardId: 'n1_forest' },
      { tokensData: {} }
    );
    expect(res.state.stack.length).toBeGreaterThan(0);
    expect(res.shouldPause).toBe(true);
  });

  it('does NOT pause on an ordinary land drop with nothing watching', () => {
    // The pause is not a blanket cost on every land: it is owed only when
    // something is actually waiting to resolve.
    const res = applyAiAction(
      state({ aiHand: [forestInHand] }),
      { type: 'PLAY_LAND', cardId: 'n1_forest' },
      { tokensData: {} }
    );
    expect(res.state.stack.length).toBe(0);
    expect(res.shouldPause).toBe(false);
  });

  it('the land still enters — pausing is not refusing', () => {
    const res = applyAiAction(
      state({ aiBattlefield: [cobra], aiHand: [forestInHand] }),
      { type: 'PLAY_LAND', cardId: 'n1_forest' },
      { tokensData: {} }
    );
    expect(res.state.aiBattlefield.map(c => c.name)).toContain('Forest');
    expect(res.state.aiHand).toEqual([]);
    expect(res.state.hasPlayedLandThisTurn).toBe(true);
  });

  it('an illegal second land neither enters nor pauses', () => {
    const res = applyAiAction(
      state({ aiBattlefield: [cobra], aiHand: [forestInHand], landsPlayedThisTurn: 1, hasPlayedLandThisTurn: true }),
      { type: 'PLAY_LAND', cardId: 'n1_forest' },
      { tokensData: {} }
    );
    expect(res.state.aiBattlefield.map(c => c.name)).not.toContain('Forest');
    expect(res.shouldPause).toBe(false);
  });
});

describe('N1 — the explicit branches still win', () => {
  it('a cast still pauses, as it always did', () => {
    const res = applyAiAction(
      state({ aiHand: [bearInHand], aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 2, C: 0 } }),
      { type: 'CAST_SPELL', cardId: 'n1_bear', payMana: { G: 2 } },
      { tokensData: {} }
    );
    expect(res.shouldPause).toBe(true);
  });

  it('tapping a land for mana stacks nothing and does not pause', () => {
    const land = { ...forestInHand, instanceId: 'n1_tapme', tapped: false };
    const res = applyAiAction(
      state({ aiBattlefield: [land] }),
      { type: 'TAP_CARD', cardId: 'n1_tapme', addMana: 'G' },
      { tokensData: {} }
    );
    expect(res.shouldPause).toBe(false);
    expect(res.state.aiManaPool.G).toBe(1);
  });
});
