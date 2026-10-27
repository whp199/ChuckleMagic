// 0.4.0 W4 — the AI holds priority.
//
// Until now `generateDummyActions` returned 'Not my turn.' → PASS_PHASE for
// every window where the AI was not the active player. Practice Mode's
// opponent had therefore never cast an instant on the player's turn, not once,
// not even when the player clicked the old "Ask AI to Respond" button. Every
// counterspell in its deck was decoration.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { generateDummyResponse, generateDummyActions } from '../dummyAi';
import { KNOWN_ACTION_TYPES, RESPONSE_ACTION_TYPES } from '../gemini';
import {preconCard} from '../../engine/__tests__/precon-helpers';

const emptyPool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });

const aiIsland = (id, tapped = false) => ({
  instanceId: `ai_${id}`, owner: 'ai', name: 'Island',
  typeLine: 'Basic Land — Island', rulesText: '', tapped
});

const counterspell = {
  instanceId: 'ai_counter', owner: 'ai', name: 'Counterspell',
  typeLine: 'Instant', manaCost: '{U}{U}', cmc: 2,
  rulesText: 'Counter target spell.'
};

const murder = {
  instanceId: 'ai_murder', owner: 'ai', name: 'Murder',
  typeLine: 'Instant', manaCost: '{1}{B}{B}', cmc: 3,
  rulesText: 'Destroy target creature.'
};

const baseState = (over = {}) => ({
  playerHand: [], aiHand: [],
  playerBattlefield: [], aiBattlefield: [aiIsland('l1'), aiIsland('l2'), aiIsland('l3')],
  playerGraveyard: [], aiGraveyard: [], playerLibrary: [], aiLibrary: [],
  playerManaPool: emptyPool(), aiManaPool: emptyPool(),
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  stack: [], currentPhase: 'main1', activePlayer: 'player',
  priorityPlayer: 'ai', passedInSuccession: 1, turnNumber: 3, logHistory: [],
  ...over
});

const playerSpell = {
  instanceId: 'stack_1', controller: 'player',
  card: { instanceId: 'player_x', name: 'Cultivate', typeLine: 'Sorcery' }
};

describe('W4 — the practice opponent finally responds', () => {
  it('does not use a graveyard-only modal exile on a battlefield attacker',()=>{
    const state=baseState({aiHand:[preconCard('Return to Nature','ai')],aiManaPool:{C:1,G:1},
      currentPhase:'combatDamage',playerBattlefield:[{instanceId:'attacker',name:'Attacker',typeLine:'Creature — Bear',
        power:4,toughness:4,attacking:true,attackingPlayer:'ai'}]});
    expect(generateDummyResponse(state).actions).toEqual([]);
  });
  it('still chooses the artifact mode against an artifact creature attacker',()=>{
    const state=baseState({aiHand:[preconCard('Return to Nature','ai')],aiManaPool:{C:1,G:1},
      currentPhase:'combatDamage',playerBattlefield:[{instanceId:'attacker',name:'Attacker',typeLine:'Artifact Creature — Golem',
        power:4,toughness:4,attacking:true,attackingPlayer:'ai'}]});
    expect(generateDummyResponse(state).actions[0]).toMatchObject({chosenModes:[0],targetCardIds:['attacker']});
  });
  it('counters the player\'s spell', () => {
    const res = generateDummyResponse(baseState({ aiHand: [counterspell], stack: [playerSpell] }));
    expect(res.actions).toHaveLength(1);
    expect(res.actions[0]).toMatchObject({
      type: 'CAST_SPELL',
      cardId: 'ai_counter',
      targetCardId: 'stack_1'   // the STACK item, not the card
    });
  });

  it('cannot counter with its lands tapped out', () => {
    const state = baseState({
      aiHand: [counterspell], stack: [playerSpell],
      aiBattlefield: [aiIsland('l1', true), aiIsland('l2', true)]
    });
    expect(generateDummyResponse(state).actions).toEqual([]);
  });

  it('does not counter its own spell', () => {
    const own = { instanceId: 'stack_9', controller: 'ai', card: { name: 'Brainstorm', typeLine: 'Instant' } };
    expect(generateDummyResponse(baseState({ aiHand: [counterspell], stack: [own] })).actions).toEqual([]);
  });

  it('does not spend a counter on a triggered ability', () => {
    const trigger = { instanceId: 'stack_2', controller: 'player', isAbility: true, card: { name: 'Some Trigger' } };
    expect(generateDummyResponse(baseState({ aiHand: [counterspell], stack: [trigger] })).actions).toEqual([]);
  });

  // 0.51.0 fix pass — the engine marks a TRIGGER `isTrigger` (events.js:
  // "<name> Cast Trigger"), not `isAbility`; a four-seat pod's practice seat
  // spent Counterspell on a Maddening Hex trigger.
  it('does not spend a counter on a cast trigger marked as a trigger', () => {
    const hex = { instanceId: 'stack_3', controller: 'player', isTrigger: true, card: { name: 'Maddening Hex Cast Trigger', isTrigger: true } };
    expect(generateDummyResponse(baseState({ aiHand: [counterspell], stack: [hex] })).actions).toEqual([]);
    const flagOnCard = { ...hex, isTrigger: undefined };
    expect(generateDummyResponse(baseState({ aiHand: [counterspell], stack: [flagOnCard] })).actions).toEqual([]);
  });

  const aiSwamp = (id) => ({
    instanceId: `ai_${id}`, owner: 'ai', name: 'Swamp',
    typeLine: 'Basic Land — Swamp', rulesText: '', tapped: false
  });

  it('kills the biggest attacker with instant-speed removal', () => {
    const state = baseState({
      aiHand: [murder],
      // Murder is {1}{B}{B}; three Islands cannot pay it, and canRespond is
      // right to say so. Real black sources here.
      aiBattlefield: [aiSwamp('s1'), aiSwamp('s2'), aiSwamp('s3')],
      currentPhase: 'declareBlockers', blocksDeclared: true,
      playerBattlefield: [
        { instanceId: 'player_a', name: 'Grizzly Bears', typeLine: 'Creature — Bear', power: 2, toughness: 2, attacking: true },
        { instanceId: 'player_b', name: 'Serra Angel', typeLine: 'Creature — Angel', power: 4, toughness: 4, attacking: true }
      ]
    });
    const res = generateDummyResponse(state);
    expect(res.actions[0]).toMatchObject({ type: 'CAST_SPELL', cardId: 'ai_murder', targetCardId: 'player_b' });
  });

  it('holds removal while nothing is attacking', () => {
    const state = baseState({
      aiHand: [murder],
      aiBattlefield: [aiSwamp('s1'), aiSwamp('s2'), aiSwamp('s3')],
      playerBattlefield: [
        { instanceId: 'player_b', name: 'Serra Angel', typeLine: 'Creature — Angel', power: 4, toughness: 4, attacking: false }
      ]
    });
    expect(generateDummyResponse(state).actions).toEqual([]);
  });

  it('passes with an empty hand rather than inventing something', () => {
    const res = generateDummyResponse(baseState({ stack: [playerSpell] }));
    expect(res.actions).toEqual([]);
    expect(res.thoughtProcess).toMatch(/nothing/i);
  });

  it('survives a missing state', () => {
    expect(generateDummyResponse(null).actions).toEqual([]);
  });

  // The behaviour being replaced, pinned so the contrast is on the record.
  it('the ACTOR path still refuses to act when it is not the AI\'s turn', () => {
    const actor = generateDummyActions(baseState({ aiHand: [counterspell], stack: [playerSpell] }));
    expect(actor.actions).toEqual([{ type: 'PASS_PHASE' }]);
    expect(actor.thoughtProcess).toBe('Not my turn.');
  });

  // Found by driving a game: the actor fired every Counterspell it drew into
  // an empty stack on its own turn — four in a row, each one "resolves, but
  // there was no spell to counter." A response policy is unreachable if the
  // actor throws the cards away first.
  it('does not cast instants at sorcery speed on its own turn', () => {
    const onOwnTurn = baseState({
      aiHand: [counterspell],
      activePlayer: 'ai', currentPhase: 'main1', priorityPlayer: 'ai'
    });
    const actor = generateDummyActions(onOwnTurn);
    expect(actor.actions.filter(a => a.type === 'CAST_SPELL')).toEqual([]);
  });

  it('still casts ordinary sorcery-speed spells on its own turn', () => {
    const onOwnTurn = baseState({
      aiHand: [{
        instanceId: 'ai_bears', owner: 'ai', name: 'Grizzly Bears',
        typeLine: 'Creature — Bear', manaCost: '{1}{G}', cmc: 2,
        rulesText: '', power: 2, toughness: 2
      }],
      aiBattlefield: [
        { instanceId: 'ai_f1', owner: 'ai', name: 'Forest', typeLine: 'Basic Land — Forest', rulesText: '', tapped: false },
        { instanceId: 'ai_f2', owner: 'ai', name: 'Forest', typeLine: 'Basic Land — Forest', rulesText: '', tapped: false }
      ],
      activePlayer: 'ai', currentPhase: 'main1', priorityPlayer: 'ai'
    });
    const actor = generateDummyActions(onOwnTurn);
    expect(actor.actions.some(a => a.type === 'CAST_SPELL' && a.cardId === 'ai_bears')).toBe(true);
  });
});

describe('W4 — the action schema gate', () => {
  // SHIPPED BUG, live since 0.3.0 R3: ACTIVATE_ABILITY was described in the
  // prompt, had a schema entry, and was fully validated — but was missing
  // from KNOWN_ACTION_TYPES, so queryGeminiAi dropped every one the model
  // returned before the validator ever saw it. R3's headline was "the AI can
  // use its own board"; with a connected provider it still could not.
  // Practice Mode was unaffected, which is why driving practice games never
  // caught it.
  //
  // Asserting the whole verb set rather than the one that broke, so the next
  // verb added to the executor cannot go missing the same way.
  const EXECUTOR_VERBS = [
    'TAP_CARD', 'CAST_SPELL', 'PLAY_LAND', 'DECLARE_ATTACK',
    'CHANGE_LIFE', 'ADD_COUNTER', 'ACTIVATE_ABILITY', 'MOVE_ZONE'
  ];

  it('admits every verb engine/aiExecutor.js can actually apply', () => {
    EXECUTOR_VERBS.forEach(verb => {
      expect(KNOWN_ACTION_TYPES.has(verb), `${verb} is dropped before validation`).toBe(true);
    });
  });

  it('admits PASS_PHASE, which is control flow rather than a mutation', () => {
    expect(KNOWN_ACTION_TYPES.has('PASS_PHASE')).toBe(true);
  });

  it('restricts a priority response to instant-speed verbs', () => {
    ['CAST_SPELL', 'ACTIVATE_ABILITY', 'TAP_CARD']
      .forEach(v => expect(RESPONSE_ACTION_TYPES.has(v)).toBe(true));
    // Not yours to do in someone else's window.
    ['PLAY_LAND', 'DECLARE_ATTACK', 'PASS_PHASE']
      .forEach(v => expect(RESPONSE_ACTION_TYPES.has(v)).toBe(false));
  });
});
