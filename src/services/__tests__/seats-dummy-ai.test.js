// 3C (the four-seat series) — the practice actor chooses whom to attack.
//
// The two-seat action lists are pinned against `__snapshots__/seats-dummy-ai.two-seat.json`,
// captured from the unmodified actor BEFORE this step touched dummyAi.js: at
// N=2 `chooseOpponent` has one answer, every opponent-set read has one member,
// and the practice opponent must emit exactly the list it emitted before.
//
// The four-seat tests run the actor on a VIEW — `viewFor(state, 'ai3')`, in
// which Chandra's seat IS `ai`, Jace's is `ai3`, and every `ai3_` id reads
// `ai_` — and un-swap what it emits with `swapAction` to assert the REAL seat
// it aimed at. Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { generateDummyActions, generateDummyResponse } from '../dummyAi';
import { validateAiAction } from '../aiValidation';
import { viewFor, swapAction } from '../../engine/mirror';
import { chooseOpponent } from '../../engine/threat';
// 3E landed the real `aimSeats`; the integrator re-pointed this import when the
// 3C shim in dummyAi.js was replaced (the contract test below is unchanged).
import { aimFieldKeys, aimSeats } from '../../engine/polarity';
import { parseZoneKey } from '../../engine/seats';
import { aimSeatsCases } from '../../engine/__tests__/aim-seats.fixture';
import {
  twoSeatState, fourSeatState, card, island, swamp, plains, forest,
  bears, elves, knight, serra, jaceWalker, chandraWalker, counterspell, murder, ripApart, rhys
} from './seats-prompts.fixture';

const PACIFISM = "Enchant creature\nEnchanted creature can't attack or block.";
const RANCOR = 'Enchant creature\nEnchanted creature gets +2/+0 and has trample.\nWhen Rancor is put into a graveyard from the battlefield, return Rancor to its owner\'s hand.';

const pacifism = (id, owner) => card(id, owner, 'Pacifism', 'Enchantment — Aura', { manaCost: '{1}{W}', cmc: 2, rulesText: PACIFISM });
const rancor = (id, owner) => card(id, owner, 'Rancor', 'Enchantment — Aura', { manaCost: '{G}', cmc: 1, rulesText: RANCOR });
// EDHREC cluster 142 — an Aura that neither helps nor hurts its creature. A
// helpful one (Rancor) is held with no creature of the seat's own now, so the
// guard tests below that aim an Aura at another seat's board use this one.
const vigil = (id, owner) => card(id, owner, 'Probe Vigil', 'Enchantment — Aura', { manaCost: '{G}', cmc: 1, rulesText: 'Enchant creature\nWhen enchanted creature dies, draw a card.' });

// Lightning Greaves grants SHROUD, and grants it through the STATICS layer —
// never off the host's own printed text. Any legality question about targeting
// the host therefore has to be asked with a statics map in hand.
const GREAVES = 'Equipped creature has haste and shroud.\nEquip {0}';
const greaves = (id, owner, hostId, hostName) =>
  card(id, owner, 'Lightning Greaves', 'Artifact — Equipment',
    { manaCost: '{1}', cmc: 1, rulesText: GREAVES, attachedTo: hostId, attachedToName: hostName });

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
    activePlayer: 'player', priorityPlayer: 'ai', currentPhase: 'declareBlockers', blocksDeclared: true, stack: [],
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

  it('a two-seat state carrying turnOrder and seat records gets the same lists', () => {
    const seated = (over) => twoSeatState({
      turnOrder: ['player', 'ai'],
      seats: { player: { kind: 'human', personaId: null }, ai: { kind: 'ai', personaId: 'jace' } },
      ...over
    });
    const boards = twoSeatBoards();
    expect(generateDummyActions(seated(boards.attack))).toEqual(generateDummyActions(boards.attack));
    expect(generateDummyActions(seated(boards.ripApartMain))).toEqual(generateDummyActions(boards.ripApartMain));
    expect(generateDummyResponse(seated(boards.removal))).toEqual(generateDummyResponse(boards.removal));
    expect(generateDummyResponse(seated(boards.counter))).toEqual(generateDummyResponse(boards.counter));
  });
});

describe('3C — the aimSeats contract, from the consumer\'s end', () => {
  // The same fixture 3E's polarity test imports: whatever polarity.js lands
  // must answer these lists, and so must the interim shim dummyAi.js codes
  // against until then.
  it.each(aimSeatsCases().map(c => [c.name, c]))('%s', (_name, c) => {
    expect(aimSeats(c.spec, c.effects, c.controller, c.state)).toEqual(c.expected);
  });

  it('at two seats it is exactly aimFieldKeys, read through parseZoneKey', () => {
    for (const c of aimSeatsCases().filter(c => c.twoSeat)) {
      expect(aimFieldKeys(c.spec, c.effects, c.controller).map(k => parseZoneKey(k).seat)).toEqual(c.expected);
    }
  });
});

/**
 * Chandra (`ai3`) is the acting seat. Jace (`ai`) has only a walker and is at
 * 12; Liliana (`ai2`) has a 1/1 and is at 30; the human has an untapped 4/4
 * angel at 31. Chandra's 3/3 and 2/2 cannot be blocked profitably by Jace or
 * Liliana, and Jace is closest to lethal — so the policy names Jace.
 */
const chandraAttacks = (over = {}) => fourSeatState({
  activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'declareAttackers', attackersDeclared: false, turnNumber: 5,
  ai3Battlefield: [plains('ai3_l1', 'ai3'), plains('ai3_l2', 'ai3'), knight('ai3_knight', 'ai3'), bears('ai3_bear', 'ai3')],
  aiBattlefield: [chandraWalker('ai_chandra', 'ai', 2)], aiLife: 12,
  ai2Battlefield: [elves('ai2_elf', 'ai2')], ai2Life: 30,
  playerBattlefield: [serra('player_serra', 'player')], playerLife: 31,
  ...over
});

describe('3C — in a three-opponent view the practice actor attacks the seat chooseOpponent names', () => {
  it('sends the first creature at that seat\'s walker and the next at the seat, and every action un-swaps onto the real seat', () => {
    const state = chandraAttacks();
    const view = viewFor(state, 'ai3');
    const res = generateDummyActions(view);
    const attacks = res.actions.filter(a => a.type === 'DECLARE_ATTACK');
    expect(attacks).toHaveLength(2);
    // In the view Jace's seat is `ai3` and his walker carries the `ai3_` prefix.
    const knightInView = view.aiBattlefield.find(c => c.instanceId === 'ai_knight');
    const bearInView = view.aiBattlefield.find(c => c.instanceId === 'ai_bear');
    expect(chooseOpponent(view, 'ai', { purpose: 'attack', attacker: knightInView })).toBe('ai3');
    expect(chooseOpponent(view, 'ai', { purpose: 'attack', attacker: bearInView })).toBe('ai3');
    expect(attacks[0]).toEqual({ type: 'DECLARE_ATTACK', cardId: 'ai_knight', target: 'ai3_chandra' });
    expect(attacks[1]).toEqual({ type: 'DECLARE_ATTACK', cardId: 'ai_bear', target: 'ai3' });
    expect(res.thoughtProcess).toContain('1 sent at "Chandra, Torch of Defiance" (2 loyalty)');
    expect(res.thoughtProcess).toContain('Attacking AI3 with 2.');
    // Un-swapped: Chandra's creatures attack Jace's walker and Jace's seat.
    expect(attacks.map(a => swapAction(a, 'ai3', 'ai'))).toEqual([
      { type: 'DECLARE_ATTACK', cardId: 'ai3_knight', target: 'ai_chandra' },
      { type: 'DECLARE_ATTACK', cardId: 'ai3_bear', target: 'ai' }
    ]);
    expect(res.actions[res.actions.length - 1]).toEqual({ type: 'PASS_PHASE' });
  });

  it('every action it emits for seat ai3 passes validateAiAction on that view', () => {
    const attackView = viewFor(chandraAttacks(), 'ai3');
    for (const action of generateDummyActions(attackView).actions) {
      expect(validateAiAction(attackView, action).ok, JSON.stringify(action)).toBe(true);
    }
    const mainView = viewFor(chandraAttacks({
      currentPhase: 'main1', ai3Hand: [bears('ai3_h1', 'ai3')], hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1,
      ai3Battlefield: [forest('ai3_l1', 'ai3'), forest('ai3_l2', 'ai3'), knight('ai3_knight', 'ai3')]
    }), 'ai3');
    const main = generateDummyActions(mainView).actions;
    expect(main.find(a => a.type === 'CAST_SPELL')).toEqual({ type: 'CAST_SPELL', cardId: 'ai_h1' });
    for (const action of main) {
      expect(validateAiAction(mainView, action).ok, JSON.stringify(action)).toBe(true);
    }
    // 0.9.2 fix pass — and on a board where the biggest creature across the
    // table is UNTARGETABLE. The letter of this invariant was met from the
    // start; its purpose was not, because every board it ran over carried
    // plain creatures, and the Aura rung is precisely the one that never
    // asked `canTarget`. Jace holds only a walker and Chandra no creature of
    // her own, so the 1/1 on Liliana's board is the one legal host left once
    // the human's angel puts the Greaves on.
    const shroudedView = viewFor(chandraAttacks({
      currentPhase: 'main1', turnNumber: 6, hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1,
      ai3Hand: [vigil('ai3_vigil', 'ai3')],
      ai3Battlefield: [forest('ai3_l1', 'ai3')],
      playerBattlefield: [serra('player_serra', 'player'), greaves('player_greaves', 'player', 'player_serra', 'Serra Angel')]
    }), 'ai3');
    const shrouded = generateDummyActions(shroudedView).actions;
    expect(shrouded.find(a => a.type === 'CAST_SPELL'))
      .toEqual({ type: 'CAST_SPELL', cardId: 'ai_vigil', targetCardId: 'ai2_elf' });
    for (const action of shrouded) {
      expect(validateAiAction(shroudedView, action).ok, JSON.stringify(action)).toBe(true);
    }
  });

  it('splits its attackers when the open seats differ per creature', () => {
    // Jace now has a 3/3 untapped: it blocks the 2/2 profitably but not the
    // 3/3 (toughness 3 is not greater than power 3, power 3 is not at least
    // toughness 3 … it is — so the knight is blocked profitably too). Liliana
    // at 30 with a 1/1 is the open seat for both; Jace at 12 stays closer to
    // lethal only where he cannot block.
    const state = chandraAttacks({ aiBattlefield: [chandraWalker('ai_chandra', 'ai', 2), knight('ai_knight_j', 'ai')] });
    const view = viewFor(state, 'ai3');
    const attacks = generateDummyActions(view).actions.filter(a => a.type === 'DECLARE_ATTACK');
    expect(attacks.map(a => a.target)).toEqual(['ai2', 'ai2']);
  });

  it('holds its creatures when every opponent out-blocks it early, as before', () => {
    // Five power against seven toughness of untapped blockers at EVERY seat,
    // before turn 6: the two-seat gate, applied to the least defended seat.
    const state = chandraAttacks({
      turnNumber: 3,
      playerBattlefield: [serra('player_serra', 'player'), knight('player_knight', 'player')],
      aiBattlefield: [serra('ai_serra', 'ai'), knight('ai_knight', 'ai')],
      ai2Battlefield: [serra('ai2_serra', 'ai2'), knight('ai2_knight', 'ai2')]
    });
    const res = generateDummyActions(viewFor(state, 'ai3'));
    expect(res.actions.filter(a => a.type === 'DECLARE_ATTACK')).toEqual([]);
    expect(res.thoughtProcess).toContain('Holding my creatures back this turn.');
  });
});

describe('3C — the practice actor responds to any opponent', () => {
  it('counters ai2\'s spell', () => {
    const state = fourSeatState({
      activePlayer: 'ai2', priorityPlayer: 'ai3',
      ai3Hand: [counterspell('ai3_counter', 'ai3')],
      ai3Battlefield: [island('ai3_l1', 'ai3'), island('ai3_l2', 'ai3')],
      stack: [{ instanceId: 'stack_7', controller: 'ai2', card: card('ai2_x', 'ai2', 'Cultivate', 'Sorcery') }]
    });
    const res = generateDummyResponse(viewFor(state, 'ai3'));
    expect(res.actions).toEqual([{ type: 'CAST_SPELL', cardId: 'ai_counter', targetCardId: 'stack_7' }]);
    expect(res.thoughtProcess).toBe('Countering "Cultivate" with Counterspell.');
    // Its own spell is never countered.
    const own = { ...state, stack: [{ instanceId: 'stack_7', controller: 'ai3', card: card('ai3_x', 'ai3', 'Cultivate', 'Sorcery') }] };
    expect(generateDummyResponse(viewFor(own, 'ai3')).actions).toEqual([]);
  });

  it('removes the biggest creature attacking IT, not a bigger one attacking someone else', () => {
    const state = fourSeatState({
      activePlayer: 'player', priorityPlayer: 'ai3', currentPhase: 'declareBlockers', blocksDeclared: true,
      ai3Hand: [murder('ai3_murder', 'ai3')],
      ai3Battlefield: [swamp('ai3_l1', 'ai3'), swamp('ai3_l2', 'ai3'), swamp('ai3_l3', 'ai3')],
      // The human's angel attacks Liliana; Jace's bear attacks Chandra.
      playerBattlefield: [serra('player_serra', 'player', { attacking: true, attackingPlayer: 'ai2' })],
      aiBattlefield: [bears('ai_bear', 'ai', { attacking: true, attackingPlayer: 'ai3' })]
    });
    const res = generateDummyResponse(viewFor(state, 'ai3'));
    expect(res.actions).toEqual([{ type: 'CAST_SPELL', cardId: 'ai_murder', targetCardId: 'ai3_bear' }]);
    expect(swapAction(res.actions[0], 'ai3', 'ai')).toEqual({ type: 'CAST_SPELL', cardId: 'ai3_murder', targetCardId: 'ai_bear' });
    // Nothing attacking Chandra: the removal is held.
    const elsewhere = { ...state, aiBattlefield: [bears('ai_bear', 'ai', { attacking: true, attackingPlayer: 'player' })] };
    expect(generateDummyResponse(viewFor(elsewhere, 'ai3')).actions).toEqual([]);
  });
});

describe('3C — the practice actor reads every opponent\'s board', () => {
  const main = (over, opts) => fourSeatState({
    activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main1', turnNumber: 6,
    hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1, ...over
  }, opts);

  it('puts a detrimental Aura on the biggest creature across the whole table', () => {
    const state = main({
      ai3Hand: [pacifism('ai3_pac', 'ai3')],
      ai3Battlefield: [plains('ai3_l1', 'ai3'), plains('ai3_l2', 'ai3')],
      playerBattlefield: [bears('player_bear', 'player')],
      ai2Battlefield: [serra('ai2_serra', 'ai2')]
    });
    const cast = generateDummyActions(viewFor(state, 'ai3')).actions.find(a => a.type === 'CAST_SPELL');
    // A host on ai2's board is accepted by the validator once 3B's
    // `findOnBattlefield` walks every seat; the aim is what this pins.
    expect(cast).toEqual({ type: 'CAST_SPELL', cardId: 'ai_pac', targetCardId: 'ai2_serra' });
  });

  it('casts a free card an opponent\'s exile holds for it, and aims a modal spell at a third seat', () => {
    const free = main({
      ai3Battlefield: [plains('ai3_l1', 'ai3')],
      ai2Exile: [bears('ai2_x1', 'ai2', { castPermission: { by: 'ai3', free: true } })]
    });
    const freeView = viewFor(free, 'ai3');
    expect(freeView.ai2Exile[0].castPermission.by).toBe('ai');
    expect(generateDummyActions(freeView).actions.find(a => a.type === 'CAST_SPELL')).toEqual({ type: 'CAST_SPELL', cardId: 'ai2_x1' });

    const modal = main({
      ai3Hand: [ripApart('ai3_rip', 'ai3')],
      ai3Battlefield: [plains('ai3_l1', 'ai3'), forest('ai3_l2', 'ai3')], ai3ManaPool: bigPool(),
      ai2Battlefield: [card('ai2_rock', 'ai2', 'Plain Rock', 'Artifact')]
    });
    const cast = generateDummyActions(viewFor(modal, 'ai3')).actions.find(a => a.type === 'CAST_SPELL');
    expect(cast).toMatchObject({ cardId: 'ai_rip', chosenModes: [1], targetCardIds: ['ai2_rock'] });
  });

  it('never reads an eliminated seat\'s board', () => {
    const state = main({
      ai3Hand: [pacifism('ai3_pac', 'ai3')],
      ai3Battlefield: [plains('ai3_l1', 'ai3'), plains('ai3_l2', 'ai3')],
      playerBattlefield: [bears('player_bear', 'player')],
      ai2Battlefield: [serra('ai2_serra', 'ai2')]
    }, { eliminated: ['ai2'] });
    const cast = generateDummyActions(viewFor(state, 'ai3')).actions.find(a => a.type === 'CAST_SPELL');
    expect(cast).toEqual({ type: 'CAST_SPELL', cardId: 'ai_pac', targetCardId: 'player_bear' });
  });
});

/**
 * 0.9.2 fix pass — `bestAuraHost` proposed a host the validator was
 * GUARANTEED to refuse.
 *
 * `canEnchant` answers one question only: "is this a legal HOST for this
 * enchant scope?". It says nothing about TARGETING legality, and an Aura
 * targets its host. The validator's Aura branch (aiValidation.js) asks
 * `canTarget` right after `canEnchant`, so a shrouded / cross-seat-hexproof /
 * protected creature is refused there — and the refusal costs the seat its
 * WHOLE decision cycle: `generateDummyActions` plans one spell per cycle
 * (`break`) and the activated-ability rung is gated on `!actions.some(a =>
 * a.type === 'CAST_SPELL')`. The Aura stays in hand, so it stays the cheapest
 * affordable candidate and the seat re-proposes it every main phase for the
 * rest of the game — the same "buried card" defect 0.7.14 fixed for instants
 * and 0.7.15 ZL fixed for the modal rung and the removal responder.
 *
 * The hole has been there since 0.7.0 P3 introduced `bestAuraHost`; it is NOT
 * pod-only (the two-seat case below reproduces it with `player`/`ai` alone).
 * 3C widened `theirs` from one opponent's field to three, which is what turned
 * it from latent into something a four-seat drive reaches: the practice decks
 * ship Lightning Greaves and Swiftfoot Boots.
 *
 * Both grants arrive through the STATICS layer, never off the creature's own
 * printed text, which is why `canTarget` has to be handed `computeStatics`.
 */
describe('0.9.2 — the practice actor asks canTarget before it proposes an Aura host', () => {
  const podMain = (over = {}, opts) => fourSeatState({
    activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main1', turnNumber: 6,
    hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1,
    ai3Hand: [vigil('ai3_vigil', 'ai3')],
    // No creature of its own: a non-detrimental Aura only reaches an
    // opponent's board when its own board has no legal host, which is
    // condition (2) of the flake.
    ai3Battlefield: [forest('ai3_l1', 'ai3')],
    ...over
  }, opts);

  const duelMain = (over = {}) => twoSeatState({
    aiHand: [vigil('ai_vigil', 'ai')],
    aiBattlefield: [forest('ai_l1', 'ai')],
    stack: [], playerExile: [], turnNumber: 6, hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1,
    ...over
  });

  it('at four seats it skips a shrouded 4/4 for a targetable 2/2 on a third seat', () => {
    const state = podMain({
      playerBattlefield: [serra('player_serra', 'player'), greaves('player_greaves', 'player', 'player_serra', 'Serra Angel')],
      ai2Battlefield: [bears('ai2_bear', 'ai2')]
    });
    const view = viewFor(state, 'ai3');
    const res = generateDummyActions(view);
    const cast = res.actions.find(a => a.type === 'CAST_SPELL');
    // Biggest by raw power is the angel; it is untargetable, so the bear wins.
    expect(cast).toEqual({ type: 'CAST_SPELL', cardId: 'ai_vigil', targetCardId: 'ai2_bear' });
    // The point of the fix: the cycle is SPENT, not wasted on a refusal.
    for (const action of res.actions) {
      expect(validateAiAction(view, action).ok, JSON.stringify(action)).toBe(true);
    }
  });

  it('at four seats it HOLDS the Aura when every host on the table is untargetable', () => {
    const state = podMain({
      playerBattlefield: [serra('player_serra', 'player'), greaves('player_greaves', 'player', 'player_serra', 'Serra Angel')]
    });
    const view = viewFor(state, 'ai3');
    const res = generateDummyActions(view);
    expect(res.actions.find(a => a.type === 'CAST_SPELL')).toBeUndefined();
    expect(res.thoughtProcess).toContain('Holding Probe Vigil — nothing legal to enchant.');
    for (const action of res.actions) {
      expect(validateAiAction(view, action).ok, JSON.stringify(action)).toBe(true);
    }
  });

  it('at four seats a shrouded creature of its OWN is skipped too (shroud stops every targeter)', () => {
    const state = podMain({
      ai3Battlefield: [
        forest('ai3_l1', 'ai3'), knight('ai3_knight', 'ai3'),
        greaves('ai3_greaves', 'ai3', 'ai3_knight', 'Silverback Knight')
      ],
      ai2Battlefield: [bears('ai2_bear', 'ai2')]
    });
    const view = viewFor(state, 'ai3');
    const cast = generateDummyActions(view).actions.find(a => a.type === 'CAST_SPELL');
    expect(cast).toEqual({ type: 'CAST_SPELL', cardId: 'ai_vigil', targetCardId: 'ai2_bear' });
    expect(validateAiAction(view, cast).ok).toBe(true);
  });

  it('at TWO seats the same board reproduces it — this was never a pod-only bug', () => {
    const state = duelMain({
      playerBattlefield: [
        serra('player_serra', 'player'), bears('player_bear', 'player'),
        greaves('player_greaves', 'player', 'player_serra', 'Serra Angel')
      ]
    });
    const res = generateDummyActions(state);
    const cast = res.actions.find(a => a.type === 'CAST_SPELL');
    expect(cast).toEqual({ type: 'CAST_SPELL', cardId: 'ai_vigil', targetCardId: 'player_bear' });
    for (const action of res.actions) {
      expect(validateAiAction(state, action).ok, JSON.stringify(action)).toBe(true);
    }
  });

  it('at TWO seats it holds the Aura when the only creature across the table is shrouded', () => {
    const state = duelMain({
      playerBattlefield: [serra('player_serra', 'player'), greaves('player_greaves', 'player', 'player_serra', 'Serra Angel')]
    });
    const res = generateDummyActions(state);
    expect(res.actions.find(a => a.type === 'CAST_SPELL')).toBeUndefined();
    expect(res.thoughtProcess).toContain('Holding Probe Vigil — nothing legal to enchant.');
  });

  it('a DETRIMENTAL Aura reads the same guard from the other direction', () => {
    // Pacifism goes at THEIRS first. The shrouded angel is skipped and the
    // knight on a third seat takes it. EDHREC cluster 251 — with no
    // targetable opponent creature it is held: since the engine enforces
    // its lock, the actor's own creature is no fallback.
    const state = podMain({
      ai3Hand: [pacifism('ai3_pac', 'ai3')],
      ai3Battlefield: [plains('ai3_l1', 'ai3'), plains('ai3_l2', 'ai3'), bears('ai3_bear', 'ai3')],
      playerBattlefield: [serra('player_serra', 'player'), greaves('player_greaves', 'player', 'player_serra', 'Serra Angel')],
      ai2Battlefield: [knight('ai2_knight', 'ai2')]
    });
    const view = viewFor(state, 'ai3');
    expect(generateDummyActions(view).actions.find(a => a.type === 'CAST_SPELL'))
      .toEqual({ type: 'CAST_SPELL', cardId: 'ai_pac', targetCardId: 'ai2_knight' });

    const noneTargetable = podMain({
      ai3Hand: [pacifism('ai3_pac', 'ai3')],
      ai3Battlefield: [plains('ai3_l1', 'ai3'), plains('ai3_l2', 'ai3'), bears('ai3_bear', 'ai3')],
      playerBattlefield: [serra('player_serra', 'player'), greaves('player_greaves', 'player', 'player_serra', 'Serra Angel')]
    });
    const fallbackView = viewFor(noneTargetable, 'ai3');
    expect(generateDummyActions(fallbackView).actions.find(a => a.type === 'CAST_SPELL')).toBeUndefined();
    // The validator still accepts the cast a model seat might name.
    expect(validateAiAction(fallbackView, { type: 'CAST_SPELL', cardId: 'ai_pac', targetCardId: 'ai_bear' }).ok).toBe(true);
  });
});

/**
 * 0.9.2 SECOND FIX PASS — THE ACTIVATION HALF OF THE SAME CLASS.
 *
 * The Aura block above closed "the practice actor proposes what the validator
 * must refuse" for CASTS. It was still open for ACTIVATIONS, and that is what
 * made the four-seat drive gate flake one run in five: `pickAbility` emitted
 * `ACTIVATE_ABILITY` with no `targetCardId` for every ability the compiler
 * serves a single target spec for, `aiValidation` refused each one
 * (`… ability targets creature, and no target was named.`, CR 601.2c), and the
 * driver's allowlist for that refusal matched only the literal seat token `AI`
 * — so the identical benign refusal failed the gate whenever the log labelled
 * it AI2, AI3 or PLAYER.
 *
 * The corpus reach is small and worth writing down, because it is why this
 * changes nothing the deterministic scenarios can see: across all 765 cached
 * cards exactly FOUR activated abilities carry a single target spec AND an
 * effect the actor wants — Oko's +1 (already aimed by its own named policy
 * since 0.8.5 S19), `Chittering Witch` (harm, either side; `prosper`, the deck
 * seat ai2 is dealt — the card the drive actually broke on), `Immaculate
 * Magistrate` (gift, own side by its printed restriction; `elves`) and
 * `Pia Nalaar` (gift, either side; `osgir`). None of the seven scenarios
 * contains any of them.
 *
 * THE POLICY, and it is the same one the Aura rung follows: a HARM ability
 * reads the opponents' boards, a GIFT its own, a printed restriction outranks
 * both, ward is withheld rather than charged, and an ability with nothing
 * legal to aim at is HELD rather than proposed. There is no veto behind this
 * rung — it activates what it picks — so a side the polarity did not name is
 * not a fallback here, it is self-harm.
 */
describe('0.9.2 fix pass — the practice actor aims every targeted ability, or holds it', () => {
  const WITCH = 'When this creature enters, create a number of 1/1 black Rat creature tokens equal to the number of opponents you have.\n{1}{B}, Sacrifice a creature: Target creature gets -2/-2 until end of turn.';
  const witch = (id, owner) => card(id, owner, 'Chittering Witch', 'Creature — Human Warlock',
    { manaCost: '{3}{B}', cmc: 4, power: '2', toughness: '3', rulesText: WITCH });
  const PIA = 'When Pia Nalaar enters, create a 1/1 colorless Thopter artifact creature token with flying.\n{1}{R}: Target artifact creature gets +1/+0 until end of turn.\n{1}{R}, Sacrifice an artifact: Target creature can\'t block this turn.';
  const pia = (id, owner) => card(id, owner, 'Pia Nalaar', 'Legendary Creature — Human Artificer',
    { manaCost: '{2}{R}', cmc: 3, power: '2', toughness: '2', rulesText: PIA });
  const MAGISTRATE = '{T}: Put a +1/+1 counter on target creature for each Elf you control.';
  const magistrate = (id, owner) => card(id, owner, 'Immaculate Magistrate', 'Creature — Elf Shaman',
    { manaCost: '{3}{G}', cmc: 4, power: '2', toughness: '2', rulesText: MAGISTRATE });
  const thopter = (id, owner) => card(id, owner, 'Thopter', 'Artifact Creature — Thopter',
    { power: '1', toughness: '1', rulesText: 'Flying' });
  const bigPool = () => ({ W: 10, U: 10, B: 10, R: 10, G: 10, C: 10 });

  /** An AI main phase with an EMPTY hand, so the ability rung is the one that decides. */
  const duelAbility = (over = {}) => twoSeatState({
    aiHand: [], playerHand: [], stack: [], aiExile: [], playerExile: [],
    currentPhase: 'main1', activePlayer: 'ai', priorityPlayer: 'ai',
    turnNumber: 6, hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1,
    aiManaPool: bigPool(), aiCommandZone: { commander: null, taxCount: 0, inZone: false },
    ...over
  });

  const podAbility = (over = {}, opts) => fourSeatState({
    activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main1', turnNumber: 6,
    hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1, ai3Hand: [],
    ai3ManaPool: bigPool(),
    ...over
  }, opts);

  it('at TWO seats the -2/-2 lands on the opponent’s best creature, and the validator accepts it', () => {
    const state = duelAbility({
      aiBattlefield: [swamp('ai_l1', 'ai'), swamp('ai_l2', 'ai'), witch('ai_witch', 'ai'), bears('ai_bear', 'ai')],
      playerBattlefield: [serra('player_serra', 'player'), bears('player_bear', 'player')]
    });
    const res = generateDummyActions(state);
    const activate = res.actions.find(a => a.type === 'ACTIVATE_ABILITY');
    expect(activate).toEqual({
      type: 'ACTIVATE_ABILITY', cardId: 'ai_witch', abilityId: 'ai_witch#1', targetCardId: 'player_serra'
    });
    // The point of the whole fix: the activation is SPENT, not refused.
    for (const action of res.actions) {
      expect(validateAiAction(state, action).ok, JSON.stringify(action)).toBe(true);
    }
  });

  it('at TWO seats it HOLDS the ability when every opponent creature is untargetable — it never points -2/-2 at its own', () => {
    const state = duelAbility({
      aiBattlefield: [swamp('ai_l1', 'ai'), swamp('ai_l2', 'ai'), witch('ai_witch', 'ai'), bears('ai_bear', 'ai')],
      playerBattlefield: [serra('player_serra', 'player'), greaves('player_greaves', 'player', 'player_serra', 'Serra Angel')]
    });
    const res = generateDummyActions(state);
    expect(res.actions.find(a => a.type === 'ACTIVATE_ABILITY')).toBeUndefined();
    for (const action of res.actions) {
      expect(validateAiAction(state, action).ok, JSON.stringify(action)).toBe(true);
    }
  });

  it('at FOUR seats the aim un-swaps onto a THIRD seat’s creature, and every action validates', () => {
    const state = podAbility({
      ai3Battlefield: [swamp('ai3_l1', 'ai3'), swamp('ai3_l2', 'ai3'), witch('ai3_witch', 'ai3'), bears('ai3_bear', 'ai3')],
      playerBattlefield: [bears('player_bear', 'player')],
      ai2Battlefield: [serra('ai2_serra', 'ai2')]
    });
    const view = viewFor(state, 'ai3');
    const res = generateDummyActions(view);
    const activate = res.actions.find(a => a.type === 'ACTIVATE_ABILITY');
    // In the view Chandra's seat is `ai`; Liliana's angel is the best target
    // on the table and keeps its own `ai2_` prefix.
    expect(activate).toEqual({
      type: 'ACTIVATE_ABILITY', cardId: 'ai_witch', abilityId: 'ai_witch#1', targetCardId: 'ai2_serra'
    });
    expect(swapAction(activate, 'ai3', 'ai')).toEqual({
      type: 'ACTIVATE_ABILITY', cardId: 'ai3_witch', abilityId: 'ai3_witch#1', targetCardId: 'ai2_serra'
    });
    for (const action of res.actions) {
      expect(validateAiAction(view, action).ok, JSON.stringify(action)).toBe(true);
    }
  });

  it('at FOUR seats it holds the ability when every opponent creature on the table is untargetable', () => {
    const state = podAbility({
      ai3Battlefield: [swamp('ai3_l1', 'ai3'), swamp('ai3_l2', 'ai3'), witch('ai3_witch', 'ai3'), bears('ai3_bear', 'ai3')],
      playerBattlefield: [serra('player_serra', 'player'), greaves('player_greaves', 'player', 'player_serra', 'Serra Angel')],
      ai2Battlefield: [knight('ai2_knight', 'ai2'), greaves('ai2_greaves', 'ai2', 'ai2_knight', 'Silverback Knight')]
    });
    const view = viewFor(state, 'ai3');
    const res = generateDummyActions(view);
    expect(res.actions.find(a => a.type === 'ACTIVATE_ABILITY')).toBeUndefined();
    for (const action of res.actions) {
      expect(validateAiAction(view, action).ok, JSON.stringify(action)).toBe(true);
    }
  });

  it('a GIFT with no printed restriction stays on its OWN board (two seats and four)', () => {
    // Pia Nalaar's +1/+0 is spec-legal on the player's Thopter. Aiming it
    // there is the Boros Charm landmine (0.7.15 ZL) in activated form.
    const duel = duelAbility({
      aiBattlefield: [swamp('ai_l1', 'ai'), pia('ai_pia', 'ai'), thopter('ai_thopter', 'ai')],
      playerBattlefield: [thopter('player_thopter', 'player'), serra('player_serra', 'player')]
    });
    expect(generateDummyActions(duel).actions.find(a => a.type === 'ACTIVATE_ABILITY'))
      .toMatchObject({ cardId: 'ai_pia', targetCardId: 'ai_thopter' });

    const pod = podAbility({
      ai3Battlefield: [swamp('ai3_l1', 'ai3'), pia('ai3_pia', 'ai3'), thopter('ai3_thopter', 'ai3')],
      playerBattlefield: [thopter('player_thopter', 'player')],
      ai2Battlefield: [thopter('ai2_thopter', 'ai2')]
    });
    const view = viewFor(pod, 'ai3');
    const activate = generateDummyActions(view).actions.find(a => a.type === 'ACTIVATE_ABILITY');
    expect(activate).toMatchObject({ cardId: 'ai_pia', targetCardId: 'ai_thopter' });
    expect(validateAiAction(view, activate).ok).toBe(true);
  });

  it('a PRINTED own-side restriction is obeyed, and holds when its own board has nothing', () => {
    const withElves = duelAbility({
      aiBattlefield: [forest('ai_l1', 'ai'), magistrate('ai_mag', 'ai'), elves('ai_elf', 'ai')],
      playerBattlefield: [serra('player_serra', 'player')]
    });
    const activate = generateDummyActions(withElves).actions.find(a => a.type === 'ACTIVATE_ABILITY');
    expect(activate).toMatchObject({ cardId: 'ai_mag', targetCardId: 'ai_mag' });
    expect(validateAiAction(withElves, activate).ok).toBe(true);
  });

  it('an ability that targets NOTHING is still emitted bare, exactly as before', () => {
    const state = duelAbility({
      aiBattlefield: [forest('ai_l1', 'ai'), plains('ai_l2', 'ai'), rhys('ai_rhys', 'ai')],
      playerBattlefield: [bears('player_bear', 'player')]
    });
    const res = generateDummyActions(state);
    const activate = res.actions.find(a => a.type === 'ACTIVATE_ABILITY');
    expect(activate).toEqual({ type: 'ACTIVATE_ABILITY', cardId: 'ai_rhys', abilityId: 'ai_rhys#0' });
    for (const action of res.actions) {
      expect(validateAiAction(state, action).ok, JSON.stringify(action)).toBe(true);
    }
  });
});
