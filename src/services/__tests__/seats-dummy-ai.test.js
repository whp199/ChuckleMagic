// 3C (the four-seat series) — the practice actor chooses whom to attack.
//
// The two-seat action lists are pinned against `__snapshots__/seats-dummy-ai.two-seat.json`,
// captured from the unmodified actor BEFORE this step touched dummyAi.js: at
// N=2 `chooseOpponent` has one answer, every opponent-set read has one member,
// and the practice opponent must emit exactly the list it emitted before.
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { generateDummyActions, generateDummyResponse } from '../dummyAi';
import {
  twoSeatState, emptySeat, emptyPool, card, island, swamp, plains, forest,
  bears, elves, knight, serra, jaceWalker, chandraWalker, counterspell, murder, ripApart
} from './seats-prompts.fixture';

const PACIFISM = "Enchant creature\nEnchanted creature can't attack or block.";
const RANCOR = 'Enchant creature\nEnchanted creature gets +2/+0 and has trample.\nWhen Rancor is put into a graveyard from the battlefield, return Rancor to its owner\'s hand.';

const pacifism = (id, owner) => card(id, owner, 'Pacifism', 'Enchantment — Aura', { manaCost: '{1}{W}', cmc: 2, rulesText: PACIFISM });
const rancor = (id, owner) => card(id, owner, 'Rancor', 'Enchantment — Aura', { manaCost: '{G}', cmc: 1, rulesText: RANCOR });

const bigPool = () => ({ W: 10, U: 10, B: 10, R: 10, G: 10, C: 10 });

/** The two-seat boards the pre-step capture ran over, one per rung of the actor. */
const twoSeatBoards = () => ({
  // The AI's main phase: a modal removal spell aimed by polarity (0.7.15 ZL).
  ripApartMain: twoSeatState({
    aiHand: [ripApart('ai_rip', 'ai')],
    aiBattlefield: [plains('ai_l1', 'ai'), plains('ai_l2', 'ai'), forest('ai_l3', 'ai'), knight('ai_knight', 'ai')],
    playerBattlefield: [plains('player_l1', 'player'), card('player_rock', 'player', 'Plain Rock', 'Artifact'), serra('player_serra', 'player')],
    stack: [], playerExile: [], turnNumber: 6, hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1, aiManaPool: bigPool()
  }),
  // The AI's main phase: a detrimental Aura goes on THEIR biggest creature, a buff on its own.
  auraMain: twoSeatState({
    aiHand: [pacifism('ai_pac', 'ai')],
    aiBattlefield: [plains('ai_l1', 'ai'), plains('ai_l2', 'ai'), knight('ai_knight', 'ai')],
    playerBattlefield: [serra('player_serra', 'player'), bears('player_bear', 'player')],
    stack: [], playerExile: [], turnNumber: 6, hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1
  }),
  rancorMain: twoSeatState({
    aiHand: [rancor('ai_rancor', 'ai')],
    aiBattlefield: [forest('ai_l1', 'ai'), knight('ai_knight', 'ai'), bears('ai_bear', 'ai')],
    playerBattlefield: [serra('player_serra', 'player')],
    stack: [], playerExile: [], turnNumber: 6, hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1
  }),
  // Declare attackers: a walker's loyalty budget, the rest at the player.
  attack: twoSeatState({
    currentPhase: 'declareAttackers', turnNumber: 7, stack: [],
    aiBattlefield: [knight('ai_knight', 'ai'), bears('ai_bear', 'ai'), elves('ai_elf', 'ai')],
    playerBattlefield: [jaceWalker('player_jace', 'player', 4), elves('player_elf', 'player'), chandraWalker('player_chandra', 'player', 5)]
  }),
  // A response window: the player's spell on the stack and a counter in hand.
  counter: twoSeatState({
    activePlayer: 'player', priorityPlayer: 'ai', aiHand: [counterspell('ai_counter', 'ai')],
    aiBattlefield: [island('ai_l1', 'ai'), island('ai_l2', 'ai'), island('ai_l3', 'ai')],
    stack: [{ instanceId: 'stack_1', controller: 'player', card: card('player_x', 'player', 'Cultivate', 'Sorcery') }]
  }),
  // A response window: the player's attackers and removal in hand.
  removal: twoSeatState({
    activePlayer: 'player', priorityPlayer: 'ai', currentPhase: 'declareBlockers', stack: [],
    aiHand: [murder('ai_murder', 'ai')],
    aiBattlefield: [swamp('ai_l1', 'ai'), swamp('ai_l2', 'ai'), swamp('ai_l3', 'ai')],
    playerBattlefield: [
      serra('player_serra', 'player', { attacking: true, tapped: false }),
      bears('player_bear', 'player', { attacking: true }),
      knight('player_knight', 'player')
    ]
  })
});

describe('3C — at two seats the practice actor emits exactly the pre-step lists', () => {
  it('main phases, the declaration and both response rungs', async () => {
    const boards = twoSeatBoards();
    const out = {
      ripApartMain: generateDummyActions(boards.ripApartMain),
      auraMain: generateDummyActions(boards.auraMain),
      rancorMain: generateDummyActions(boards.rancorMain),
      attack: generateDummyActions(boards.attack),
      notMyTurn: generateDummyActions(twoSeatState({ activePlayer: 'player' })),
      counter: generateDummyResponse(boards.counter),
      removal: generateDummyResponse(boards.removal)
    };
    // Sanity on the capture itself, so a blank list can never be "identical".
    expect(out.ripApartMain.actions.find(a => a.type === 'CAST_SPELL')).toMatchObject({ cardId: 'ai_rip', targetCardIds: ['player_rock'] });
    expect(out.auraMain.actions.find(a => a.type === 'CAST_SPELL')).toMatchObject({ cardId: 'ai_pac', targetCardId: 'player_serra' });
    expect(out.rancorMain.actions.find(a => a.type === 'CAST_SPELL')).toMatchObject({ cardId: 'ai_rancor', targetCardId: 'ai_knight' });
    expect(out.attack.actions.filter(a => a.type === 'DECLARE_ATTACK').map(a => a.target)).toEqual(['player_jace', 'player_jace', 'Player']);
    expect(out.counter.actions[0]).toMatchObject({ type: 'CAST_SPELL', cardId: 'ai_counter', targetCardId: 'stack_1' });
    expect(out.removal.actions[0]).toMatchObject({ type: 'CAST_SPELL', cardId: 'ai_murder', targetCardId: 'player_serra' });
    await expect(JSON.stringify(out, null, 2)).toMatchFileSnapshot('./__snapshots__/seats-dummy-ai.two-seat.json');
  });
});

// Silence the unused-import lint for helpers the four-seat describes below use.
void emptySeat; void emptyPool;
