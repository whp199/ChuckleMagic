// 4D — the human's stops on three opponents' turns (four-seat series, wave 4;
// plan §5's stops paragraph, §0.4 M11).
//
// A stop is a preference about EMPTY windows, and at two seats there is
// exactly one opponent, one end step per round and one opponent putting
// things on the stack. At four there are three of each, and the two-player
// answer — "wait at your opponent's end step, and whenever an opponent's
// object is on the stack" — is three waits a round plus a window after every
// spell three AIs cast. That is the "too eager" failure the whole stops
// module exists to avoid, arriving from the seat count rather than from a
// setting.
//
// Two settings answer it, and both default to today's behaviour at two seats:
//
//   endStepStopPolicy      'last' (default) | 'every' | 'none'
//   opponentSpellCapPerTurn 'auto' (default: unlimited at two seats, one per
//                           turn in a pod) | a number
//
// Every four-seat expectation below has its two-seat regression beside it,
// and the two-seat ones are written as deep equalities against the value the
// pre-4D module returned, reason string included: the two-player game must
// not move by one byte, because the seven deterministic scenario logs quote
// these reasons through the table's `player stops: …` trace.
//
// The 0.7.22 rule is pinned at the bottom and is not negotiable: neither
// setting can take away a window in which the human has something to DO.

import { describe, it, expect } from 'vitest';
import {
  shouldStop, normalizeStops, turnActionAvailable, hasTurnBasedAction,
  spellStopCapOf, endStepStopOwed,
  DEFAULT_STOPS, END_STEP_STOP_POLICIES, SPELL_CAP_AUTO, STOP_MODES
} from '../stops';

const SEATS = ['player', 'ai', 'ai2', 'ai3'];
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
const forest = (id) => ({
  instanceId: `player_${id}`, owner: 'player', name: 'Forest',
  typeLine: 'Basic Land — Forest', rulesText: '({T}: Add {G}.)', tapped: false
});
const bear = (seat, id, over = {}) => ({
  instanceId: `${seat}_${id}`, owner: seat, name: `Bear ${id}`,
  typeLine: 'Creature — Bear', rulesText: '', keywords: [],
  power: '2', toughness: '2', counters: 0, tapped: false, summoningSickness: false, ...over
});
const attacking = (card, defender) => ({ ...card, attacking: true, tapped: true, attackingPlayer: defender });

const spellBy = (seat) => ({ instanceId: `stack_${seat}`, controller: seat, card: { name: 'Cultivate' } });
const ownSpell = { instanceId: 'stack_own', controller: 'player', card: { name: 'Cultivate' } };

/**
 * A four-seat table at ai3's end step, the human holding priority with a
 * Counterspell and two untapped Islands — so `canRespond` is true and every
 * answer below is about POLICY, never about "nothing to respond with".
 */
const fourSeat = (over = {}) => {
  const s = {
    turnOrder: SEATS,
    seats: {
      player: { kind: 'human', personaId: null },
      ai: { kind: 'ai', personaId: 'jace' },
      ai2: { kind: 'ai', personaId: 'liliana' },
      ai3: { kind: 'ai', personaId: 'chandra' }
    },
    stack: [], logHistory: [], turnNumber: 5,
    currentPhase: 'end', activePlayer: 'ai3', priorityPlayer: 'player',
    passedInSuccession: 0, attackersDeclared: false,
    // The counter 4D reads: reset by the turn wrap (2A), raised by the table
    // (3A) only where `shouldStop` already returned a stop for an opponent's
    // object. A four-seat state always carries it.
    spellStopsThisTurn: 0
  };
  SEATS.forEach(seat => {
    s[`${seat}Battlefield`] = []; s[`${seat}Hand`] = []; s[`${seat}Graveyard`] = [];
    s[`${seat}Exile`] = []; s[`${seat}Library`] = []; s[`${seat}Life`] = 40;
    s[`${seat}ManaPool`] = emptyPool();
    s[`${seat}CommandZone`] = { commander: null, taxCount: 0, inZone: false };
  });
  s.playerHand = [counterspell];
  s.playerBattlefield = [island('l1'), island('l2')];
  return { ...s, ...over };
};

/** The same table with two seats: no `turnOrder`, no extra seats, no counter. */
const twoSeat = (over = {}) => {
  const s = fourSeat();
  ['ai2', 'ai3'].forEach(seat => Object.keys(s).filter(k => k.startsWith(seat)).forEach(k => delete s[k]));
  delete s.turnOrder;
  delete s.spellStopsThisTurn;
  s.seats = { player: { kind: 'human', personaId: null }, ai: { kind: 'ai', personaId: 'jace' } };
  s.activePlayer = 'ai';
  return { ...s, ...over };
};

const eliminate = (state, ...seats) => ({
  ...state,
  seats: seats.reduce((acc, seat) => ({
    ...acc, [seat]: { ...acc[seat], eliminated: { reason: 'life', turn: 4, sweep: 1, by: null } }
  }), state.seats)
});

const withPolicy = (endStepStopPolicy) => ({ ...DEFAULT_STOPS, endStepStopPolicy });

// The value the pre-4D module returned at two seats for the opponent's end
// step and for an opponent's object — quoted by the scenario logs.
const END_STEP_STOP = { stop: true, reason: 'stop set for end' };
const OPPONENT_OBJECT_STOP = { stop: true, reason: 'an opponent object is on the stack' };

describe('4D — the fixtures carry what the counter needs', () => {
  it('a four-seat state carries `spellStopsThisTurn`; a two-seat state does not', () => {
    expect(fourSeat().spellStopsThisTurn).toBe(0);
    expect('spellStopsThisTurn' in twoSeat()).toBe(false);
    // ...and a two-seat state with no counter reads as zero, never as NaN.
    expect(shouldStop(twoSeat({ stack: [spellBy('ai')] }), 'player', DEFAULT_STOPS)).toEqual(OPPONENT_OBJECT_STOP);
  });
});

describe('4D — which opponent\'s end step the human waits at', () => {
  it('the default waits at the seat before the human and nowhere else', () => {
    // ai3 is the seat whose next live seat is the human: one wait per round,
    // immediately before the human's untap.
    expect(shouldStop(fourSeat({ activePlayer: 'ai3' }), 'player', DEFAULT_STOPS)).toEqual(END_STEP_STOP);
    expect(shouldStop(fourSeat({ activePlayer: 'ai' }), 'player', DEFAULT_STOPS))
      .toEqual({ stop: false, reason: "AI's end step — not the end step you wait at" });
    expect(shouldStop(fourSeat({ activePlayer: 'ai2' }), 'player', DEFAULT_STOPS))
      .toEqual({ stop: false, reason: "AI2's end step — not the end step you wait at" });
  });

  it('two-seat regression: the one opponent IS the seat before you, so nothing moves', () => {
    expect(shouldStop(twoSeat(), 'player', DEFAULT_STOPS)).toEqual(END_STEP_STOP);
    expect(endStepStopOwed(twoSeat(), 'player', DEFAULT_STOPS)).toBe(true);
    // Every policy agrees at two seats except the explicit 'none'.
    expect(shouldStop(twoSeat(), 'player', withPolicy('every'))).toEqual(END_STEP_STOP);
  });

  it("'every' waits at all three; two seats keep the same answer", () => {
    ['ai', 'ai2', 'ai3'].forEach(seat => {
      expect(shouldStop(fourSeat({ activePlayer: seat }), 'player', withPolicy('every')), seat).toEqual(END_STEP_STOP);
    });
    expect(shouldStop(twoSeat(), 'player', withPolicy('every'))).toEqual(END_STEP_STOP);
  });

  it("'none' waits at none of them — and never at a step that is not the end step", () => {
    ['ai', 'ai2', 'ai3'].forEach(seat => {
      const res = shouldStop(fourSeat({ activePlayer: seat }), 'player', withPolicy('none'));
      expect(res.stop, seat).toBe(false);
      expect(res.reason, seat).toMatch(/not the end step you wait at/);
    });
    expect(shouldStop(twoSeat(), 'player', withPolicy('none')).stop).toBe(false);
    // The other steps on another seat's turn keep their own older reason.
    expect(shouldStop(fourSeat({ activePlayer: 'ai2', currentPhase: 'main1' }), 'player', withPolicy('none')))
      .toEqual({ stop: false, reason: "main1 on the opponent's turn — nothing to respond to" });
  });

  it("the human's OWN end step is untouched by every policy", () => {
    // No policy is consulted on your own turn: `steps.end` alone governs it.
    END_STEP_STOP_POLICIES.forEach(policy => {
      expect(shouldStop(fourSeat({ activePlayer: 'player' }), 'player', withPolicy(policy)), policy).toEqual(END_STEP_STOP);
      expect(shouldStop(twoSeat({ activePlayer: 'player' }), 'player', withPolicy(policy)), policy).toEqual(END_STEP_STOP);
    });
    // ...and switching the end-step stop off still switches it off.
    const noEnd = { ...DEFAULT_STOPS, steps: { ...DEFAULT_STOPS.steps, end: false } };
    expect(shouldStop(fourSeat({ activePlayer: 'player' }), 'player', noEnd).stop).toBe(false);
    expect(shouldStop(fourSeat({ activePlayer: 'ai3' }), 'player', noEnd).stop).toBe(false);
  });

  it('an eliminated ai3 hands the wait to ai2 — the seat before you is a LIVE seat', () => {
    const s = eliminate(fourSeat(), 'ai3');
    expect(shouldStop({ ...s, activePlayer: 'ai2' }, 'player', DEFAULT_STOPS)).toEqual(END_STEP_STOP);
    expect(shouldStop({ ...s, activePlayer: 'ai' }, 'player', DEFAULT_STOPS).stop).toBe(false);
    // Down to two live seats the pod IS a two-player game again.
    const duel = eliminate(fourSeat(), 'ai2', 'ai3');
    expect(shouldStop({ ...duel, activePlayer: 'ai' }, 'player', DEFAULT_STOPS)).toEqual(END_STEP_STOP);
  });

  it('a third seat asks the same question about itself (the AI-played human chair)', () => {
    // `shouldStop` is seat-generic: on a seat's view the asking seat is
    // `player`, and on the real table an AI seat asking gets the same shape.
    const s = fourSeat({ activePlayer: 'ai', priorityPlayer: 'ai2', ai2Hand: [counterspell], ai2Battlefield: [island('l1'), island('l2')] });
    expect(endStepStopOwed(s, 'ai2', DEFAULT_STOPS)).toBe(true);   // ai precedes ai2
    expect(endStepStopOwed(s, 'ai3', DEFAULT_STOPS)).toBe(false);
    expect(endStepStopOwed(s, 'player', DEFAULT_STOPS)).toBe(false);
  });
});

describe('4D — the per-turn cap on opponent-spell stops', () => {
  it('binds at the second opponent object of a pod turn', () => {
    const first = fourSeat({ currentPhase: 'main1', stack: [spellBy('ai3')], spellStopsThisTurn: 0 });
    expect(shouldStop(first, 'player', DEFAULT_STOPS)).toEqual(OPPONENT_OBJECT_STOP);
    // The table raised the counter for that stop; the next object passes.
    const second = { ...first, stack: [spellBy('ai2')], spellStopsThisTurn: 1 };
    expect(shouldStop(second, 'player', DEFAULT_STOPS))
      .toEqual({ stop: false, reason: 'already stopped for an opponent 1× this turn' });
  });

  it('never binds at two seats, however many times the human stopped', () => {
    // The pre-4D value, and the one the scenario logs quote.
    expect(shouldStop(twoSeat({ currentPhase: 'main1', stack: [spellBy('ai')] }), 'player', DEFAULT_STOPS))
      .toEqual(OPPONENT_OBJECT_STOP);
    expect(shouldStop(twoSeat({ currentPhase: 'main1', stack: [spellBy('ai')], spellStopsThisTurn: 9 }), 'player', DEFAULT_STOPS))
      .toEqual(OPPONENT_OBJECT_STOP);
    expect(spellStopCapOf(twoSeat(), DEFAULT_STOPS)).toBe(Infinity);
  });

  it('`auto` reads LIVE seats, so a pod down to two players stops being capped', () => {
    expect(spellStopCapOf(fourSeat(), DEFAULT_STOPS)).toBe(1);
    expect(spellStopCapOf(eliminate(fourSeat(), 'ai3'), DEFAULT_STOPS)).toBe(1);
    expect(spellStopCapOf(eliminate(fourSeat(), 'ai2', 'ai3'), DEFAULT_STOPS)).toBe(Infinity);
    const duel = eliminate(fourSeat({ currentPhase: 'main1', stack: [spellBy('ai')], spellStopsThisTurn: 4 }), 'ai2', 'ai3');
    expect(shouldStop(duel, 'player', DEFAULT_STOPS)).toEqual(OPPONENT_OBJECT_STOP);
  });

  it('an explicit number overrides the table size in both directions', () => {
    const capped = (n) => ({ ...DEFAULT_STOPS, opponentSpellCapPerTurn: n });
    const two = (over) => twoSeat({ currentPhase: 'main1', stack: [spellBy('ai')], ...over });
    expect(shouldStop(two({ spellStopsThisTurn: 1 }), 'player', capped(2)).stop).toBe(true);
    expect(shouldStop(two({ spellStopsThisTurn: 2 }), 'player', capped(2)).stop).toBe(false);
    // Zero is "never stop for an opponent's object", the same answer
    // `opponentSpell: false` gives — with its own reason.
    expect(shouldStop(two({ spellStopsThisTurn: 0 }), 'player', capped(0)))
      .toEqual({ stop: false, reason: 'already stopped for an opponent 0× this turn' });
    // Four seats, uncapped by hand.
    expect(shouldStop(fourSeat({ currentPhase: 'main1', stack: [spellBy('ai')], spellStopsThisTurn: 7 }), 'player', capped(99)).stop).toBe(true);
  });

  it('caps stops for OPPONENTS only, and only the stack branch', () => {
    const spent = { currentPhase: 'main1', spellStopsThisTurn: 5 };
    // Your own object never stopped and still does not — the counter is not
    // consulted before the controller is.
    expect(shouldStop(fourSeat({ ...spent, stack: [ownSpell] }), 'player', DEFAULT_STOPS))
      .toEqual({ stop: false, reason: 'your own object is on the stack' });
    // A step stop is not a spell stop: ai3's end step still waits.
    expect(shouldStop(fourSeat({ ...spent, currentPhase: 'end', activePlayer: 'ai3' }), 'player', DEFAULT_STOPS))
      .toEqual(END_STEP_STOP);
    // And the human's own main phase is a turn-based window, decided before
    // the stack branch is ever reached.
    expect(shouldStop(fourSeat({ ...spent, activePlayer: 'player' }), 'player', DEFAULT_STOPS))
      .toEqual({ stop: true, reason: 'your main1' });
    // `opponentSpell: false` still wins over an unspent cap.
    expect(shouldStop(fourSeat({ currentPhase: 'main1', stack: [spellBy('ai')] }), 'player', { ...DEFAULT_STOPS, opponentSpell: false }))
      .toEqual({ stop: false, reason: 'opponent-spell stops are off' });
  });
});

describe('4D — "blockers to declare" is owed to the attacked seat only', () => {
  const inCombat = (over = {}) => fourSeat({
    currentPhase: 'declareBlockers', activePlayer: 'ai', priorityPlayer: 'player',
    attackersDeclared: true, ...over
  });

  it('four seats: only the seat something is aimed at has a blocker window', () => {
    const s = inCombat({ aiBattlefield: [attacking(bear('ai', 'a'), 'ai2')] });
    expect(turnActionAvailable(s, 'ai2')).toBe('blockers to declare');
    expect(turnActionAvailable(s, 'player')).toBeNull();
    expect(turnActionAvailable(s, 'ai3')).toBeNull();
    // The same reader as the turn-based window, so the two never disagree.
    expect(hasTurnBasedAction(s, 'ai2')).toBe(true);
    expect(hasTurnBasedAction(s, 'player')).toBe(false);
    // And through `shouldStop`: an un-attacked armed human passes the step.
    expect(shouldStop(s, 'player', DEFAULT_STOPS))
      .toEqual({ stop: false, reason: "declareBlockers on the opponent's turn — nothing to respond to" });
  });

  it('four seats: the human being attacked gets the window, stop toggle or not', () => {
    const s = inCombat({ aiBattlefield: [attacking(bear('ai', 'a'), 'player')] });
    expect(turnActionAvailable(s, 'player')).toBe('blockers to declare');
    expect(shouldStop(s, 'player', DEFAULT_STOPS)).toEqual({ stop: true, reason: 'your declareBlockers' });
    const off = { ...DEFAULT_STOPS, steps: { ...DEFAULT_STOPS.steps, declareBlockers: false } };
    // 0.7.22 ZN — the toggle governs an EMPTY window, and this one is not.
    expect(shouldStop(s, 'player', off)).toEqual({ stop: true, reason: 'your declareBlockers — blockers to declare' });
  });

  it('two-seat regression: an unstamped attacker is aimed at the one opponent', () => {
    // No `attackingPlayer` anywhere in a 0.8.x save; `defenderOf` reads the
    // sole live opponent, so the pre-4D answer stands.
    const s = twoSeat({
      currentPhase: 'declareBlockers', attackersDeclared: true,
      aiBattlefield: [{ ...bear('ai', 'a'), attacking: true, tapped: true }]
    });
    expect(turnActionAvailable(s, 'player')).toBe('blockers to declare');
    expect(hasTurnBasedAction(s, 'player')).toBe(true);
    expect(shouldStop(s, 'player', DEFAULT_STOPS)).toEqual({ stop: true, reason: 'your declareBlockers' });
    // With nothing attacking, the window is empty and is not owed.
    expect(turnActionAvailable(twoSeat({ currentPhase: 'declareBlockers' }), 'player')).toBeNull();
  });
});

describe('4D — a stored settings blob from before the pod', () => {
  it('gains both keys at their defaults and keeps everything it had', () => {
    // Exactly what `localStorage.priority_stops` holds in a 0.9.1 install.
    const stored = {
      mode: STOP_MODES.AUTO,
      steps: { upkeep: false, draw: false, main1: true, beginCombat: false, declareAttackers: true, declareBlockers: true, combatDamage: false, endCombat: false, main2: false, end: true },
      opponentSpell: true
    };
    const merged = normalizeStops(stored);
    expect(merged.endStepStopPolicy).toBe('last');
    expect(merged.opponentSpellCapPerTurn).toBe(SPELL_CAP_AUTO);
    expect(merged.steps.main2).toBe(false);      // the user's own choice, kept
    expect(merged.opponentSpell).toBe(true);
    expect(normalizeStops(undefined)).toEqual(DEFAULT_STOPS);
    // The defaults ARE the two-player behaviour.
    expect(DEFAULT_STOPS.endStepStopPolicy).toBe('last');
    expect(DEFAULT_STOPS.opponentSpellCapPerTurn).toBe(SPELL_CAP_AUTO);
  });

  it('reads an explicit undefined, and any value that is not an answer, as the default', () => {
    // A spread copies an explicit `undefined` over the default; these are
    // the shapes a hand-edited or future settings file can have.
    expect(normalizeStops({ endStepStopPolicy: undefined, opponentSpellCapPerTurn: undefined }))
      .toMatchObject({ endStepStopPolicy: 'last', opponentSpellCapPerTurn: SPELL_CAP_AUTO });
    expect(normalizeStops({ endStepStopPolicy: 'sometimes' }).endStepStopPolicy).toBe('last');
    [-1, 1.5, 'lots', null, true].forEach(cap => {
      expect(normalizeStops({ opponentSpellCapPerTurn: cap }).opponentSpellCapPerTurn, String(cap)).toBe(SPELL_CAP_AUTO);
    });
    [0, 1, 3].forEach(cap => {
      expect(normalizeStops({ opponentSpellCapPerTurn: cap }).opponentSpellCapPerTurn, String(cap)).toBe(cap);
    });
    // An unknown policy is the DEFAULT, never "no policy" — a typo in the
    // blob must not silently stop the human waiting anywhere.
    expect(shouldStop(twoSeat(), 'player', { ...DEFAULT_STOPS, endStepStopPolicy: 'wat' })).toEqual(END_STEP_STOP);
    expect(END_STEP_STOP_POLICIES).toEqual(['last', 'every', 'none']);
  });
});

// 0.7.22 ZN, reported live: "If I remove stops … it forces me to skip my
// turn." Neither 4D setting is allowed to reintroduce it. Both are about
// windows on OTHER seats' turns; a window of the human's own with something
// in it stops whatever they are set to.
describe('4D — a stop setting still never skips a turn you can act in', () => {
  const OFF = {
    mode: STOP_MODES.AUTO,
    steps: { upkeep: false, draw: false, main1: false, beginCombat: false, declareAttackers: false, declareBlockers: false, combatDamage: false, endCombat: false, main2: false, end: false },
    opponentSpell: false,
    endStepStopPolicy: 'none',
    opponentSpellCapPerTurn: 0
  };

  it('the human\'s main phase with a land to play stops at four seats and at two', () => {
    const over = { activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', playerHand: [forest('h1')] };
    const expected = { stop: true, reason: 'your main1 — a land to play' };
    expect(shouldStop(fourSeat({ ...over, spellStopsThisTurn: 6 }), 'player', OFF)).toEqual(expected);
    expect(shouldStop(twoSeat(over), 'player', OFF)).toEqual(expected);
  });

  it('the human\'s main phase with a spell to cast stops', () => {
    const over = { activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' };
    expect(shouldStop(fourSeat(over), 'player', OFF)).toEqual({ stop: true, reason: 'your main1 — a spell you can cast' });
  });

  it('the human\'s declare-attackers step with a creature that can attack stops', () => {
    const over = {
      activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'declareAttackers',
      playerBattlefield: [island('l1'), island('l2'), bear('player', 'a')]
    };
    const expected = { stop: true, reason: 'your declareAttackers — creatures that can attack' };
    expect(shouldStop(fourSeat(over), 'player', OFF)).toEqual(expected);
    expect(shouldStop(twoSeat(over), 'player', OFF)).toEqual(expected);
  });

  it('the human\'s blocker window with something aimed at it stops', () => {
    const s = fourSeat({
      currentPhase: 'declareBlockers', activePlayer: 'ai2', attackersDeclared: true,
      ai2Battlefield: [attacking(bear('ai2', 'a'), 'player')]
    });
    expect(shouldStop(s, 'player', OFF)).toEqual({ stop: true, reason: 'your declareBlockers — blockers to declare' });
  });

  it('an empty window of the human\'s own is still passed, as it always was', () => {
    const bare = { activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', playerHand: [], playerBattlefield: [] };
    expect(shouldStop(fourSeat(bare), 'player', OFF))
      .toEqual({ stop: false, reason: 'no stop set for main1 and nothing to do' });
    expect(shouldStop(twoSeat(bare), 'player', OFF))
      .toEqual({ stop: false, reason: 'no stop set for main1 and nothing to do' });
  });

  it('holding priority outranks both new settings, as it outranks every other', () => {
    const s = fourSeat({ activePlayer: 'ai', holdingPriority: true, spellStopsThisTurn: 9, stack: [spellBy('ai')] });
    expect(shouldStop(s, 'player', OFF)).toEqual({ stop: true, reason: 'holding priority' });
  });
});
