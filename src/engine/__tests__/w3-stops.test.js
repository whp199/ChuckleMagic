// 0.4.0 W3 — stops and auto-pass.
//
// The failure modes are opposite and both fatal to playability:
//
//   too eager  — a window opens after every object and at every step start,
//                so the game asks "anything?" forty times a turn
//   too shy    — the player never gets offered the Counterspell in their hand
//                while the opponent's threat resolves, which is exactly the
//                0.3.x behaviour this release removes
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { shouldStop, normalizeStops, hasTurnBasedAction, DEFAULT_STOPS, STOP_MODES } from '../stops';

const emptyPool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });

const counterspell = {
  instanceId: 'player_c1', owner: 'player', name: 'Counterspell',
  typeLine: 'Instant', manaCost: '{U}{U}', cmc: 2,
  rulesText: 'Counter target spell.'
};

const island = (id, tapped = false) => ({
  instanceId: `player_${id}`, owner: 'player', name: 'Island',
  typeLine: 'Basic Land — Island', rulesText: '', tapped
});

/** A player holding Counterspell with the mana to cast it. */
const armed = (over = {}) => ({
  playerHand: [counterspell], aiHand: [],
  playerBattlefield: [island('l1'), island('l2')], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerLibrary: [], aiLibrary: [],
  playerManaPool: emptyPool(), aiManaPool: emptyPool(),
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  stack: [], currentPhase: 'main1', activePlayer: 'player',
  priorityPlayer: 'player', passedInSuccession: 0, logHistory: [],
  ...over
});

/** The same player with nothing castable — empty hand, empty board. */
const helpless = (over = {}) => armed({ playerHand: [], playerBattlefield: [], ...over });

const aiSpell = { instanceId: 'stack_1', controller: 'ai', card: { name: 'Cultivate' } };
const ownSpell = { instanceId: 'stack_2', controller: 'player', card: { name: 'Cultivate' } };

// canRespond answers "instant-speed play?", and a land drop is not one. Gate
// auto-pass on it alone and the player's own main phase passes itself by —
// the game plays itself and nobody ever gets to do anything. These are the
// windows that must stop whether or not anything is castable.
describe('W3 — turn-based decisions are not responses', () => {
  it('stops in your own main phase with an empty hand and an empty board', () => {
    ['main1', 'main2'].forEach(step => {
      const state = helpless({ currentPhase: step, activePlayer: 'player' });
      expect(hasTurnBasedAction(state, 'player')).toBe(true);
      expect(shouldStop(state, 'player', DEFAULT_STOPS).stop).toBe(true);
    });
  });

  it('stops in your own declare attackers step with nothing castable', () => {
    const state = helpless({ currentPhase: 'declareAttackers', activePlayer: 'player' });
    expect(shouldStop(state, 'player', DEFAULT_STOPS).stop).toBe(true);
  });

  it('stops to declare blocks when you are being attacked', () => {
    const state = helpless({
      currentPhase: 'declareBlockers', activePlayer: 'ai',
      aiBattlefield: [{ instanceId: 'ai_1', name: 'Grizzly Bears', attacking: true }]
    });
    expect(hasTurnBasedAction(state, 'player')).toBe(true);
    expect(shouldStop(state, 'player', DEFAULT_STOPS).stop).toBe(true);
  });

  it('does NOT stop to declare blocks when nothing is attacking', () => {
    const state = helpless({
      currentPhase: 'declareBlockers', activePlayer: 'ai',
      aiBattlefield: [{ instanceId: 'ai_1', name: 'Grizzly Bears', attacking: false }]
    });
    expect(hasTurnBasedAction(state, 'player')).toBe(false);
    expect(shouldStop(state, 'player', DEFAULT_STOPS).stop).toBe(false);
  });

  it('does not treat the opponent\'s main phase as your decision', () => {
    const state = helpless({ currentPhase: 'main1', activePlayer: 'ai' });
    expect(hasTurnBasedAction(state, 'player')).toBe(false);
    expect(shouldStop(state, 'player', DEFAULT_STOPS).stop).toBe(false);
  });

  it('is no longer a turn-based window once something is on the stack', () => {
    // A spell is resolving in your main phase: now it IS a response window,
    // and an empty hand means auto-pass rather than a pointless stop.
    const state = helpless({ currentPhase: 'main1', activePlayer: 'player', stack: [ownSpell] });
    expect(hasTurnBasedAction(state, 'player')).toBe(false);
    expect(shouldStop(state, 'player', DEFAULT_STOPS).stop).toBe(false);
  });

  // THE 0.4.0 DEADLOCK, from a reported game: the AI cast Lightning Greaves in
  // its own declare-attackers step. The main-phase branch checked the stack;
  // the two COMBAT branches did not. So this stayed true with a spell on the
  // stack, the priority loop deferred to the action queue ("queue owns it"),
  // and the queue was parked waiting for that same stack to drain. Neither
  // moved, and the game hung on the Greaves forever.
  //
  // The rule the whole thing turns on: a turn-based action is what you do when
  // NOTHING is resolving. Once an object is on the stack it is a response
  // window, whatever step it is.
  it('is not a turn-based window in your declare attackers step with a spell on the stack', () => {
    const cast = { instanceId: 'stack_3', controller: 'ai', card: { name: 'Lightning Greaves' } };
    const state = helpless({
      currentPhase: 'declareAttackers', activePlayer: 'ai',
      priorityPlayer: 'ai', stack: [cast]
    });
    expect(hasTurnBasedAction(state, 'ai')).toBe(false);
    // ...and with the window closed, the AI auto-passes instead of waiting.
    expect(shouldStop(state, 'ai', DEFAULT_STOPS).stop).toBe(false);
  });

  it('is not a turn-based window in declare blockers with a combat trick on the stack', () => {
    const trick = { instanceId: 'stack_4', controller: 'ai', card: { name: 'Giant Growth' } };
    const attacked = (over) => helpless({
      currentPhase: 'declareBlockers', activePlayer: 'ai',
      aiBattlefield: [{ instanceId: 'ai_1', name: 'Grizzly Bears', attacking: true }],
      ...over
    });
    expect(hasTurnBasedAction(attacked({}), 'player')).toBe(true);
    expect(hasTurnBasedAction(attacked({ stack: [trick] }), 'player')).toBe(false);
  });

  it('reopens the combat window the moment the stack drains', () => {
    // The other half of the guarantee: closing the window must not lose the
    // decision. Resolve the spell and the attack declaration is owed again.
    const resolved = helpless({
      currentPhase: 'declareAttackers', activePlayer: 'ai',
      priorityPlayer: 'ai', stack: []
    });
    expect(hasTurnBasedAction(resolved, 'ai')).toBe(true);
  });
});

describe('W3 — the gate that makes priority affordable', () => {
  it('never stops a player who has nothing to respond with', () => {
    // Every step, with an opponent spell resolving, and it still passes.
    ['upkeep', 'main1', 'declareBlockers', 'main2', 'end'].forEach(step => {
      const res = shouldStop(helpless({ currentPhase: step, stack: [aiSpell] }), 'player', DEFAULT_STOPS);
      expect(res.stop).toBe(false);
      expect(res.reason).toBe('nothing to respond with');
    });
  });

  it('stops for an opponent object when the player CAN respond', () => {
    const res = shouldStop(armed({ stack: [aiSpell] }), 'player', DEFAULT_STOPS);
    expect(res.stop).toBe(true);
    expect(res.reason).toMatch(/opponent/);
  });

  it('does not stop for the player\'s own object on the stack', () => {
    // You had your window when you cast it; Arena passes here too.
    expect(shouldStop(armed({ stack: [ownSpell] }), 'player', DEFAULT_STOPS).stop).toBe(false);
  });

  it('only answers for the side that actually holds priority', () => {
    const state = armed({ stack: [aiSpell], priorityPlayer: 'ai' });
    const res = shouldStop(state, 'player', DEFAULT_STOPS);
    expect(res.stop).toBe(false);
    expect(res.reason).toBe('does not hold priority');
  });
});

describe('W3 — step stops', () => {
  it('stops on a step the player asked for, with an empty stack', () => {
    expect(shouldStop(armed({ currentPhase: 'main1' }), 'player', DEFAULT_STOPS).stop).toBe(true);
    expect(shouldStop(armed({ currentPhase: 'declareBlockers' }), 'player', DEFAULT_STOPS).stop).toBe(true);
  });

  it('passes through steps the player did not ask for', () => {
    ['upkeep', 'draw', 'beginCombat', 'combatDamage', 'endCombat'].forEach(step => {
      expect(shouldStop(armed({ currentPhase: step }), 'player', DEFAULT_STOPS).stop).toBe(false);
    });
  });

  // Shipped deadlock: the defaults switch on main1/main2 meaning YOUR main
  // phases, but this branch never checked whose turn it was. Holding any
  // instant during the AI's main phase stopped the game there — and on the
  // opponent's turn the player had no control on screen to pass with.
  it('does not stop on an empty stack during the opponent\'s turn', () => {
    ['main1', 'main2', 'declareAttackers', 'combatDamage'].forEach(step => {
      const res = shouldStop(armed({ currentPhase: step, activePlayer: 'ai' }), 'player', DEFAULT_STOPS);
      expect(res.stop, `${step} stranded the player`).toBe(false);
      expect(res.reason).toMatch(/opponent's turn/);
    });
  });

  it('still stops at the opponent\'s end step — the window players want', () => {
    expect(shouldStop(armed({ currentPhase: 'end', activePlayer: 'ai' }), 'player', DEFAULT_STOPS).stop).toBe(true);
  });

  it('still stops for an opponent spell on their turn — the stack is what matters', () => {
    const state = armed({ currentPhase: 'main1', activePlayer: 'ai', stack: [aiSpell] });
    expect(shouldStop(state, 'player', DEFAULT_STOPS).stop).toBe(true);
  });

  it('honours a step stop the player switched on', () => {
    const settings = { ...DEFAULT_STOPS, steps: { ...DEFAULT_STOPS.steps, upkeep: true } };
    expect(shouldStop(armed({ currentPhase: 'upkeep' }), 'player', settings).stop).toBe(true);
  });

  it('reads a legacy `combat` phase as declare attackers', () => {
    expect(shouldStop(armed({ currentPhase: 'combat' }), 'player', DEFAULT_STOPS).stop).toBe(true);
  });
});

describe('W3 — the three modes', () => {
  it('FULL stops at every window the player holds, castable or not', () => {
    const settings = { ...DEFAULT_STOPS, mode: STOP_MODES.FULL };
    expect(shouldStop(helpless({ currentPhase: 'upkeep' }), 'player', settings).stop).toBe(true);
    expect(shouldStop(helpless({ stack: [ownSpell] }), 'player', settings).stop).toBe(true);
  });

  it('NEVER passes everything, even an opponent spell it could counter', () => {
    const settings = { ...DEFAULT_STOPS, mode: STOP_MODES.NEVER };
    expect(shouldStop(armed({ stack: [aiSpell] }), 'player', settings).stop).toBe(false);
  });

  it('AUTO is the default', () => {
    expect(DEFAULT_STOPS.mode).toBe(STOP_MODES.AUTO);
  });
});

describe('W3 — holding priority', () => {
  // An explicit "wait, I am not done" from one window ago. It outranks every
  // setting including NEVER, because nothing has happened since they asked.
  it('stops even in NEVER mode with nothing castable', () => {
    const settings = { ...DEFAULT_STOPS, mode: STOP_MODES.NEVER };
    const state = helpless({ holdingPriority: true, stack: [ownSpell] });
    const res = shouldStop(state, 'player', settings);
    expect(res.stop).toBe(true);
    expect(res.reason).toBe('holding priority');
  });

  it('still respects who holds priority', () => {
    const state = armed({ holdingPriority: true, priorityPlayer: 'ai' });
    expect(shouldStop(state, 'player', DEFAULT_STOPS).stop).toBe(false);
  });
});

describe('W3 — settings hygiene', () => {
  it('fills in a partial stored blob rather than losing steps', () => {
    const stored = { mode: STOP_MODES.FULL, steps: { upkeep: true } };
    const merged = normalizeStops(stored);
    expect(merged.mode).toBe(STOP_MODES.FULL);
    expect(merged.steps.upkeep).toBe(true);
    expect(merged.steps.main1).toBe(true);     // kept from defaults
    expect(merged.steps.draw).toBe(false);     // kept from defaults
    expect(merged.opponentSpell).toBe(true);
  });

  it('survives undefined settings entirely', () => {
    expect(normalizeStops(undefined)).toEqual(DEFAULT_STOPS);
    expect(shouldStop(armed({ stack: [aiSpell] }), 'player', undefined).stop).toBe(true);
  });

  it('stays quiet when there is no live game', () => {
    expect(shouldStop(armed({ stack: [aiSpell], gameOver: { winner: 'ai' } }), 'player', DEFAULT_STOPS).stop).toBe(false);
    expect(shouldStop(armed({ stack: [aiSpell], mulliganPhase: true }), 'player', DEFAULT_STOPS).stop).toBe(false);
    expect(shouldStop(null, 'player', DEFAULT_STOPS).stop).toBe(false);
  });

  it('can switch off opponent-spell stops without touching step stops', () => {
    const settings = { ...DEFAULT_STOPS, opponentSpell: false };
    expect(shouldStop(armed({ stack: [aiSpell] }), 'player', settings).stop).toBe(false);
    expect(shouldStop(armed({ currentPhase: 'main1' }), 'player', settings).stop).toBe(true);
  });
});
