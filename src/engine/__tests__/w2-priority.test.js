// 0.4.0 W2 — priority, and the predicate that makes it affordable.
//
// Two halves, tested separately because they fail differently:
//
//   the state machine  — gets CR 117.4 "in succession" wrong and a counter war
//                        collapses the moment two passes accumulate
//   canRespond         — gets over-eager and every priority window costs an
//                        LLM round-trip; gets under-eager and the AI silently
//                        holds a Counterspell while it watches the spell
//                        resolve, which is the 0.3.x behaviour we are here to
//                        remove
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import {
  PASS_RESULT, passPriority, grantPriority, beginStepPriority,
  afterStackPush, afterResolution, hasPriority, opponentOf,
  stepGrantsPriority, canRespond, respondableOptions
} from '../priority';
import { initializeGame, progressPhase } from '../../services/gameEngine';
import { activatableAbilities } from '../abilities';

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

const island = (id, tapped = false) => ({
  instanceId: `player_${id}`, owner: 'player', name: 'Island',
  typeLine: 'Basic Land — Island', rulesText: '', tapped
});

// ---------------------------------------------------------------------------

describe('W2 — the priority state machine', () => {
  it('gives the active player priority at the start of a step', () => {
    const s = beginStepPriority(baseState({ activePlayer: 'ai', currentPhase: 'upkeep', priorityPlayer: null }));
    expect(s.priorityPlayer).toBe('ai');
    expect(s.passedInSuccession).toBe(0);
  });

  it('grants nobody priority during untap (CR 117.5)', () => {
    expect(stepGrantsPriority('untap')).toBe(false);
    ['upkeep', 'draw', 'main1', 'declareAttackers', 'declareBlockers', 'combatDamage', 'end']
      .forEach(s => expect(stepGrantsPriority(s)).toBe(true));

    const s = beginStepPriority(baseState({ currentPhase: 'untap' }));
    expect(s.priorityPlayer).toBeNull();
  });

  it('hands priority to the opponent on a single pass', () => {
    const { state, action } = passPriority(baseState({ priorityPlayer: 'player' }));
    expect(action).toBe(PASS_RESULT.HAND_OVER);
    expect(state.priorityPlayer).toBe('ai');
    expect(state.passedInSuccession).toBe(1);
    expect(hasPriority(state, 'ai')).toBe(true);
  });

  it('resolves the top of the stack when both players pass in succession', () => {
    const first = passPriority(baseState({ stack: [{ instanceId: 'x' }] }));
    const second = passPriority(first.state);
    expect(second.action).toBe(PASS_RESULT.RESOLVE);
    // Priority returns to the ACTIVE player once the object resolves.
    expect(second.state.priorityPlayer).toBe('player');
    expect(second.state.passedInSuccession).toBe(0);
  });

  it('ends the step when both players pass on an empty stack', () => {
    const second = passPriority(passPriority(baseState()).state);
    expect(second.action).toBe(PASS_RESULT.ADVANCE_STEP);
  });

  // CR 117.4 says "in succession", and this is the clause that makes counter
  // wars possible. Get it wrong and the stack empties as soon as two passes
  // accumulate, no matter what happened in between.
  it('restarts the count when a spell goes on the stack mid-round', () => {
    const passed = passPriority(baseState()).state;
    expect(passed.passedInSuccession).toBe(1);

    // The AI responds instead of passing.
    const responded = afterStackPush(passed, 'ai');
    expect(responded.passedInSuccession).toBe(0);
    expect(responded.priorityPlayer).toBe('ai'); // may respond to its own spell

    // Now one pass must NOT be enough to resolve anything.
    const next = passPriority(responded);
    expect(next.action).toBe(PASS_RESULT.HAND_OVER);
  });

  it('restarts the count after something resolves', () => {
    const passed = passPriority(baseState({ activePlayer: 'ai', priorityPlayer: 'ai' })).state;
    expect(passed.passedInSuccession).toBe(1);
    const settled = afterResolution(passed);
    expect(settled.priorityPlayer).toBe('ai');
    expect(settled.passedInSuccession).toBe(0);
  });

  // Every reset in this module funnels through grantPriority, and clearing
  // the count is the half that is easy to forget.
  it('clears the pass count every time priority is granted', () => {
    const s = grantPriority(baseState({ priorityPlayer: 'ai', passedInSuccession: 1 }), 'player');
    expect(s.priorityPlayer).toBe('player');
    expect(s.passedInSuccession).toBe(0);
  });

  it('does nothing when nobody holds priority', () => {
    const { state, action } = passPriority(baseState({ priorityPlayer: null }));
    expect(action).toBe(PASS_RESULT.NONE);
    expect(state.passedInSuccession).toBe(0);
  });

  it('knows who the opponent is, and answers null for nonsense', () => {
    expect(opponentOf('player')).toBe('ai');
    expect(opponentOf('ai')).toBe('player');
    expect(opponentOf(undefined)).toBeNull();
  });

  it('re-opens priority for the new active player as the turn passes', () => {
    let state = { ...initializeGame([], [], null, null), currentPhase: 'end', mulliganPhase: null };
    state = progressPhase(state); // → untap, opponent's turn
    expect(state.activePlayer).toBe('ai');
    expect(state.priorityPlayer).toBeNull(); // untap grants none
    state = progressPhase(state); // → upkeep
    expect(state.priorityPlayer).toBe('ai');
    expect(state.passedInSuccession).toBe(0);
  });

  it('starts a game with priority unopened', () => {
    const fresh = initializeGame([], [], null, null);
    expect(fresh.priorityPlayer).toBeNull();
    expect(fresh.passedInSuccession).toBe(0);
  });
});

// ---------------------------------------------------------------------------

describe('W2 — canRespond finds real instant-speed plays', () => {
  const counterspell = {
    instanceId: 'player_c1', owner: 'player', name: 'Counterspell',
    typeLine: 'Instant', manaCost: '{U}{U}', cmc: 2,
    rulesText: 'Counter target spell.'
  };

  it('sees a counterspell backed by untapped lands', () => {
    const state = baseState({
      playerHand: [counterspell],
      playerBattlefield: [island('l1'), island('l2')]
    });
    expect(canRespond(state, 'player')).toBe(true);
    expect(respondableOptions(state, 'player').spells[0].card.name).toBe('Counterspell');
  });

  it('does NOT see it when the lands are tapped', () => {
    const state = baseState({
      playerHand: [counterspell],
      playerBattlefield: [island('l1', true), island('l2', true)]
    });
    expect(canRespond(state, 'player')).toBe(false);
  });

  it('does NOT see it with only one land — the cost is two blue', () => {
    const state = baseState({
      playerHand: [counterspell],
      playerBattlefield: [island('l1')]
    });
    expect(canRespond(state, 'player')).toBe(false);
  });

  it('spends mana already floating in the pool', () => {
    const state = baseState({
      playerHand: [counterspell],
      playerManaPool: { ...emptyPool(), U: 2 }
    });
    expect(canRespond(state, 'player')).toBe(true);
  });

  // A sorcery is a legal play in your main phase and never a response. If
  // canRespond said yes here, every main-phase window would stop the player
  // and wake the AI for nothing.
  it('ignores a sorcery even when it is affordable and legal to cast', () => {
    const state = baseState({
      playerHand: [{
        instanceId: 'player_s1', owner: 'player', name: 'Rampant Growth',
        typeLine: 'Sorcery', manaCost: '{1}{G}', cmc: 2,
        rulesText: 'Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.'
      }],
      playerBattlefield: [
        { instanceId: 'player_f1', owner: 'player', name: 'Forest', typeLine: 'Basic Land — Forest', rulesText: '', tapped: false },
        { instanceId: 'player_f2', owner: 'player', name: 'Forest', typeLine: 'Basic Land — Forest', rulesText: '', tapped: false }
      ]
    });
    expect(canRespond(state, 'player')).toBe(false);
  });

  it('sees a creature with flash', () => {
    const state = baseState({
      playerHand: [{
        instanceId: 'player_a1', owner: 'player', name: 'Ambush Viper',
        typeLine: 'Creature — Snake', manaCost: '{1}{G}', cmc: 2,
        rulesText: 'Flash\nDeathtouch'
      }],
      playerBattlefield: [
        { instanceId: 'player_f1', owner: 'player', name: 'Forest', typeLine: 'Basic Land — Forest', rulesText: '', tapped: false },
        { instanceId: 'player_f2', owner: 'player', name: 'Forest', typeLine: 'Basic Land — Forest', rulesText: '', tapped: false }
      ]
    });
    expect(canRespond(state, 'player')).toBe(true);
  });

  // The whole point of a pitch spell is being castable with lands tapped out.
  // These are top-200 cards and the reason free casts are checked before mana.
  it('sees a free cast with the board completely tapped out', () => {
    const state = baseState({
      playerHand: [{
        instanceId: 'player_fg', owner: 'player', name: 'Fierce Guardianship',
        typeLine: 'Instant', manaCost: '{2}{U}', cmc: 3,
        rulesText: 'If you control a commander, you may cast this spell without paying its mana cost.\nCounter target noncreature spell.'
      }],
      playerBattlefield: [
        island('l1', true),
        { instanceId: 'player_cmd', owner: 'player', name: 'Aesi, Tyrant of Gyre Strait', typeLine: 'Legendary Creature — Serpent', rulesText: '', isCommander: true, tapped: false }
      ]
    });
    expect(canRespond(state, 'player')).toBe(true);
    expect(respondableOptions(state, 'player').spells[0].free).toBe(true);
  });

  it('does not offer that free cast when its condition is false', () => {
    const state = baseState({
      playerHand: [{
        instanceId: 'player_fg', owner: 'player', name: 'Fierce Guardianship',
        typeLine: 'Instant', manaCost: '{2}{U}', cmc: 3,
        rulesText: 'If you control a commander, you may cast this spell without paying its mana cost.\nCounter target noncreature spell.'
      }],
      playerBattlefield: [island('l1', true)] // no commander, no untapped mana
    });
    expect(canRespond(state, 'player')).toBe(false);
  });

  it('finds nothing in an empty hand on an empty board', () => {
    expect(canRespond(baseState(), 'player')).toBe(false);
  });

  it('answers for each side independently', () => {
    const state = baseState({
      aiHand: [{ ...counterspell, instanceId: 'ai_c1', owner: 'ai' }],
      aiBattlefield: [
        { instanceId: 'ai_l1', owner: 'ai', name: 'Island', typeLine: 'Basic Land — Island', rulesText: '', tapped: false },
        { instanceId: 'ai_l2', owner: 'ai', name: 'Island', typeLine: 'Basic Land — Island', rulesText: '', tapped: false }
      ]
    });
    expect(canRespond(state, 'ai')).toBe(true);
    expect(canRespond(state, 'player')).toBe(false);
  });

  it('stays quiet once the game is over or during mulligans', () => {
    const armed = {
      playerHand: [counterspell],
      playerBattlefield: [island('l1'), island('l2')]
    };
    expect(canRespond(baseState({ ...armed, gameOver: { winner: 'ai' } }), 'player')).toBe(false);
    expect(canRespond(baseState({ ...armed, mulliganPhase: true }), 'player')).toBe(false);
  });
});

describe('W2 — canRespond and activated abilities', () => {
  it('sees an instant-speed activated ability', () => {
    const state = baseState({
      playerBattlefield: [
        island('l1'),
        {
          instanceId: 'player_p1', owner: 'player', name: 'Prodigal Pyromancer',
          typeLine: 'Creature — Human Wizard', rulesText: '{T}: This creature deals 1 damage to any target.',
          tapped: false, summoningSickness: false, power: 1, toughness: 1
        }
      ]
    });
    expect(canRespond(state, 'player')).toBe(true);
    expect(respondableOptions(state, 'player').abilities).toHaveLength(1);
  });

  it('does not see it while the creature is summoning sick', () => {
    const state = baseState({
      playerBattlefield: [{
        instanceId: 'player_p1', owner: 'player', name: 'Prodigal Pyromancer',
        typeLine: 'Creature — Human Wizard', rulesText: '{T}: This creature deals 1 damage to any target.',
        tapped: false, summoningSickness: true, power: 1, toughness: 1
      }]
    });
    expect(canRespond(state, 'player')).toBe(false);
  });

  it('does not see it once the creature is tapped', () => {
    const state = baseState({
      playerBattlefield: [{
        instanceId: 'player_p1', owner: 'player', name: 'Prodigal Pyromancer',
        typeLine: 'Creature — Human Wizard', rulesText: '{T}: This creature deals 1 damage to any target.',
        tapped: true, summoningSickness: false, power: 1, toughness: 1
      }]
    });
    expect(canRespond(state, 'player')).toBe(false);
  });

  // Tapping a land for mana is a mana ability: it resolves immediately, never
  // uses the stack, and is not a response to anything. A board of nothing but
  // lands must never wake the AI.
  it('does not treat a mana ability as a response', () => {
    const state = baseState({
      playerBattlefield: [island('l1'), island('l2'), island('l3')]
    });
    expect(canRespond(state, 'player')).toBe(false);
  });

  it('does not treat a sorcery-speed ability as a response', () => {
    const bonesplitter = {
      instanceId: 'player_e1', owner: 'player', name: 'Bonesplitter',
      typeLine: 'Artifact — Equipment',
      rulesText: 'Equipped creature gets +2/+0.\nEquip {1}',
      tapped: false
    };
    // Guard against passing for the wrong reason: equip must actually COMPILE
    // and then be excluded on timing. If it stopped compiling, the assertion
    // below would still pass while proving nothing.
    const equip = activatableAbilities(bonesplitter);
    expect(equip).toHaveLength(1);
    expect(equip[0].timing).toBe('sorcery');

    const state = baseState({
      playerBattlefield: [island('l1'), island('l2'), island('l3'), bonesplitter]
    });
    expect(canRespond(state, 'player')).toBe(false);
  });
});
