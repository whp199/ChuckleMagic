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
//                           turn in a pod) | 'unlimited' | a number
//
// Every four-seat expectation below has its two-seat regression beside it,
// and the two-seat ones are written as deep equalities against the value the
// pre-4D module returned, reason string included: the two-player game must
// not move by one byte.
//
// THIRD fix pass (problem 2) — that used to end "because the seven
// deterministic scenario logs quote these reasons through the table's
// `player stops: …` trace", and no scenario log has ever contained such a
// line. It cannot: all seven scenarios seat an AI in the player's chair, so
// the priority loop takes the `seatIsAi` branch for every seat and traces
// `player-seat AI …` (Tabletop.jsx) — `shouldStop` is never called. Both AI
// drives (`drive-aivai.mjs`, with and without `--seats 4`) seat an AI in
// every chair too. `grep -c stops <baseline>/*.log` is 0 for all seven.
//
// So: THIS FILE AND `w3-stops.test.js` ARE THE ONLY COVERAGE THIS MODULE HAS.
// No driven gate exercises one line of `stops.js` — not the pod-with-a-human
// the module was written for, and not the two-player human stop path either.
// A deep equality here is not "belt and braces beside a log diff"; it is the
// belt. Change one and nothing else in the project will tell you.
//
// The 0.7.22 rule is pinned at the bottom and is not negotiable: neither
// setting can take away a window in which the human has something to DO.

import { describe, it, expect } from 'vitest';
import {
  shouldStop, normalizeStops, turnActionAvailable, hasTurnBasedAction,
  spellStopCapOf, endStepStopOwed, isSpellObject, isBudgetedSpellStop, spellStopSpentOn,
  DEFAULT_STOPS, END_STEP_STOP_POLICIES, SPELL_CAP_AUTO, SPELL_CAP_UNLIMITED,
  SPELL_CAP_NAMED_VALUES, isSpellCapValue, STOP_MODES
} from '../stops';
import { noteSpellStopSeen } from '../../services/tableSeats';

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
// The two stamps engine/events.js and engine/aiExecutor.js actually mint —
// both wear the flag on the item AND on the wrapper card.
const triggerBy = (seat, id = 't1') => ({
  instanceId: `stack_${id}`, controller: seat, isTrigger: true,
  card: { name: 'Upkeep Trigger', typeLine: 'Triggered Ability', instanceId: `${seat}_${id}`, isTrigger: true }
});
const abilityBy = (seat, id = 'a1') => ({
  instanceId: `stack_${id}`, controller: seat, isAbility: true,
  card: { name: 'Ballista Ability', typeLine: 'Activated Ability', instanceId: `${seat}_${id}`, isAbility: true }
});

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
    // object. A four-seat state always carries it — and, since the FOURTH fix
    // pass, the ids of the objects it counted beside it: one record, so a
    // window already granted is never revoked by the count it caused.
    spellStopsThisTurn: 0,
    spellStopIds: []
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
  delete s.spellStopIds;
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

/**
 * What the table writes into the state when `shouldStop` grants a stop —
 * `noteSpellStop` in Tabletop.jsx, line for line: the writer's own predicate
 * decides whether the budget is spent, the count goes up by one and the
 * object's id joins the record, and the object must still be the one the
 * stop was granted for. The record is read back out of the state on the next
 * call, which is the whole point of the FOURTH fix pass.
 */
const noted = (state, side = 'player') => {
  const { seen, counted, instanceId } = noteSpellStopSeen(
    { turn: state.turnNumber ?? null, ids: state.spellStopIds || [] }, state, side);
  if (!counted) return state;
  const stack = state.stack || [];
  if (stack[stack.length - 1]?.instanceId !== instanceId) return state;
  return { ...state, spellStopsThisTurn: (state.spellStopsThisTurn || 0) + 1, spellStopIds: seen.ids };
};

// The value the pre-4D module returned at two seats for the opponent's end
// step and for an opponent's object. FOURTH fix pass (problem 2) — this used
// to end "— quoted by the scenario logs", the very claim the header above
// spends fifteen lines refuting; the third pass corrected the header and left
// its two restatements standing. No scenario log has ever contained a
// `player stops:` line. These are pre-4D values because THIS FILE is where
// the two-player answer is pinned, and nowhere else.
const END_STEP_STOP = { stop: true, reason: 'stop set for end' };
const OPPONENT_OBJECT_STOP = { stop: true, reason: 'an opponent object is on the stack' };

describe('4D — the fixtures carry what the counter needs', () => {
  it('a four-seat state carries `spellStopsThisTurn`; a two-seat state does not', () => {
    expect(fourSeat().spellStopsThisTurn).toBe(0);
    expect('spellStopsThisTurn' in twoSeat()).toBe(false);
    // FOURTH fix pass — the record travels with the count, in both directions.
    expect(fourSeat().spellStopIds).toEqual([]);
    expect('spellStopIds' in twoSeat()).toBe(false);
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
    // The other steps on another seat's turn are the opponents' row's
    // (0.51.0), and none of them is marked by default.
    expect(shouldStop(fourSeat({ activePlayer: 'ai2', currentPhase: 'main1' }), 'player', withPolicy('none')))
      .toEqual({ stop: false, reason: "no stop set for main1 on an opponent's turn" });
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
    // 0.51.0 — your own End no longer silences the opponents' end step; that
    // is the opponents' row's End, and the two rows never leak.
    expect(shouldStop(fourSeat({ activePlayer: 'ai3' }), 'player', noEnd).stop).toBe(true);
    const noTheirEnd = { ...DEFAULT_STOPS, opponentSteps: { ...DEFAULT_STOPS.opponentSteps, end: false } };
    expect(shouldStop(fourSeat({ activePlayer: 'ai3' }), 'player', noTheirEnd).stop).toBe(false);
    expect(shouldStop(fourSeat({ activePlayer: 'player' }), 'player', noTheirEnd)).toEqual(END_STEP_STOP);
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
  // Fix pass, problem 2 — this title said "object". The cap is named for
  // spells, the plan asks for "the second opponent SPELL of a turn", and an
  // object is not a spell: see the trigger test below for what the wider
  // reading cost. The fixtures are unchanged, because `spellBy` was always a
  // spell; only the claim they pin is narrower.
  it('binds at the second opponent spell of a pod turn', () => {
    const first = fourSeat({ currentPhase: 'main1', stack: [spellBy('ai3')], spellStopsThisTurn: 0 });
    expect(shouldStop(first, 'player', DEFAULT_STOPS)).toEqual(OPPONENT_OBJECT_STOP);
    // The table raised the counter for that stop; the next object passes.
    const second = { ...first, stack: [spellBy('ai2')], spellStopsThisTurn: 1 };
    expect(shouldStop(second, 'player', DEFAULT_STOPS))
      .toEqual({ stop: false, reason: 'already stopped for an opponent 1× this turn' });
  });

  it('never binds at two seats, however many times the human stopped', () => {
    // The pre-4D value. (FOURTH fix pass, problem 2 — "…and the one the
    // scenario logs quote" stood here too; no log quotes any of them.)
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
    // Zero is "never stop for an opponent's SPELL on another seat's turn".
    // SECOND fix pass (problem 2) — this pinned "already stopped for an
    // opponent 0× this turn", which is nonsense: at a cap of 0 nothing was
    // ever stopped for. The reason changed; the answer did not.
    // THIRD fix pass (problem 1) — this comment used to add "in a string the
    // table's auto-pass trace shows the player", and that is false. A
    // `stop: false` reason is shown nowhere and traced nowhere: `Tabletop.jsx`
    // renders `s.reason` only inside `if (s.stop)`, and `playerStoppedIn`
    // keeps `.stop` alone. The string is for 5A and for this file's reader.
    expect(shouldStop(two({ spellStopsThisTurn: 0 }), 'player', capped(0)))
      .toEqual({ stop: false, reason: "the opponent-spell cap is 0 on another seat's turn" });
    // …and the counted reason is still the counted one.
    expect(shouldStop(two({ spellStopsThisTurn: 3 }), 'player', capped(1)))
      .toEqual({ stop: false, reason: 'already stopped for an opponent 3× this turn' });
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

  // ── Fix pass, problem 1: the budget is spent on OTHER seats' turns ──────
  //
  // The plan's words are "1 per OPPONENT TURN when liveSeats > 2", and the
  // first draft read the counter on every turn. On your own turn an
  // opponent's object is a RESPONSE to something you just did, which is the
  // window you least want taken away: you cast, it is countered, you decline
  // to fight over it — and the cap then auto-passed you off the next fight
  // that same turn with the answer still in your hand.
  it("your OWN turn is never capped — a response to your own spell always stops", () => {
    const mine = (over) => fourSeat({
      activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1',
      stack: [ownSpell, spellBy('ai2')], ...over
    });
    expect(shouldStop(mine({ spellStopsThisTurn: 1 }), 'player', DEFAULT_STOPS)).toEqual(OPPONENT_OBJECT_STOP);
    expect(shouldStop(mine({ spellStopsThisTurn: 9 }), 'player', DEFAULT_STOPS)).toEqual(OPPONENT_OBJECT_STOP);
    // An explicit cap does not reach your own turn either.
    expect(shouldStop(mine({ spellStopsThisTurn: 4 }), 'player', { ...DEFAULT_STOPS, opponentSpellCapPerTurn: 1 }))
      .toEqual(OPPONENT_OBJECT_STOP);
    // The same table, the same spent counter, on an OPPONENT's turn: capped
    // — with nothing of the human's under the opponent's spell. (SECOND fix
    // pass, problem 5: this line used to keep the human's own spell
    // underneath, which is now an exemption of its own, so it proved the
    // turn condition and the stack condition at once and neither cleanly.)
    expect(shouldStop(fourSeat({
      activePlayer: 'ai2', priorityPlayer: 'player', currentPhase: 'main1',
      stack: [spellBy('ai'), spellBy('ai2')], spellStopsThisTurn: 1
    }), 'player', DEFAULT_STOPS))
      .toEqual({ stop: false, reason: 'already stopped for an opponent 1× this turn' });
  });

  it('two-seat regression: your own turn answered the same before and after', () => {
    const mine = (over) => twoSeat({
      activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1',
      stack: [ownSpell, spellBy('ai')], ...over
    });
    expect(shouldStop(mine(), 'player', DEFAULT_STOPS)).toEqual(OPPONENT_OBJECT_STOP);
    expect(shouldStop(mine({ spellStopsThisTurn: 3 }), 'player', DEFAULT_STOPS)).toEqual(OPPONENT_OBJECT_STOP);
    expect(shouldStop(mine({ spellStopsThisTurn: 3 }), 'player', { ...DEFAULT_STOPS, opponentSpellCapPerTurn: 1 }))
      .toEqual(OPPONENT_OBJECT_STOP);
  });

  // ── Fix pass, problem 2: an ability is not a spell ──────────────────────
  it("an opponent's trigger neither binds the cap nor spends it", () => {
    const theirTurn = (over) => fourSeat({ currentPhase: 'main1', activePlayer: 'ai3', ...over });
    // The budget is spent: their SPELL is capped away…
    expect(shouldStop(theirTurn({ stack: [spellBy('ai3')], spellStopsThisTurn: 1 }), 'player', DEFAULT_STOPS).stop).toBe(false);
    // …and their trigger and their activated ability are not, whatever the
    // counter says. They keep the two-player answer exactly.
    expect(shouldStop(theirTurn({ stack: [triggerBy('ai3')], spellStopsThisTurn: 1 }), 'player', DEFAULT_STOPS))
      .toEqual(OPPONENT_OBJECT_STOP);
    expect(shouldStop(theirTurn({ stack: [abilityBy('ai2')], spellStopsThisTurn: 5 }), 'player', DEFAULT_STOPS))
      .toEqual(OPPONENT_OBJECT_STOP);
    // Two seats: unchanged, as the cap is Infinity there anyway.
    expect(shouldStop(twoSeat({ currentPhase: 'main1', stack: [triggerBy('ai')] }), 'player', DEFAULT_STOPS))
      .toEqual(OPPONENT_OBJECT_STOP);
  });

  it('the reported failure, reader and writer together: an upkeep trigger no longer eats the turn', () => {
    // ai3's turn. The human stops on its upkeep trigger, declines, and then
    // ai3 casts the threat. Walk the counter exactly as the table does:
    // every stop this function returns is offered to `noteSpellStopSeen`,
    // and the counter is raised only when it says the stop counted.
    let seen = { turn: 5, ids: [] };
    let counter = 0;
    const step = (stack) => {
      const s = fourSeat({ currentPhase: 'main1', activePlayer: 'ai3', stack, spellStopsThisTurn: counter });
      const res = shouldStop(s, 'player', DEFAULT_STOPS);
      if (res.stop) {
        const note = noteSpellStopSeen(seen, s, 'player');
        seen = note.seen;
        if (note.counted) counter += 1;
      }
      return res;
    };
    expect(step([triggerBy('ai3')])).toEqual(OPPONENT_OBJECT_STOP);   // the trigger
    expect(counter).toBe(0);                                          // …spends nothing
    expect(step([spellBy('ai3')])).toEqual(OPPONENT_OBJECT_STOP);     // the threat, still stopped
    expect(counter).toBe(1);                                          // …and this is what spends it
    expect(step([spellBy('ai2')]).stop).toBe(false);                  // the second spell passes
    expect(counter).toBe(1);
  });

  // ── SECOND fix pass, problem 1: what a cap of `0` actually means ────────
  //
  // The setting's doc block said "`0` is never" two lines above saying that
  // neither your own turn nor an ability is governed by the cap. Both could
  // not be true, and 5A is going to build a settings control from that
  // comment. These are the answers a cap of 0 really gives, so the label it
  // ships with can be checked against them rather than against prose.
  it('a cap of 0 is "never for an opponent SPELL on another seat\'s turn", not "never"', () => {
    const nil = { ...DEFAULT_STOPS, opponentSpellCapPerTurn: 0 };
    const theirs = (over) => fourSeat({ currentPhase: 'main1', activePlayer: 'ai3', ...over });
    // The one window it governs is gone…
    expect(shouldStop(theirs({ stack: [spellBy('ai3')] }), 'player', nil))
      .toEqual({ stop: false, reason: "the opponent-spell cap is 0 on another seat's turn" });
    // …and everything outside that window answers as it always did: your own
    // turn, an opponent's trigger, an opponent's activated ability, a
    // counter-war over your own spell, and every step stop.
    expect(shouldStop(fourSeat({ currentPhase: 'main1', activePlayer: 'player', stack: [spellBy('ai3')] }), 'player', nil))
      .toEqual(OPPONENT_OBJECT_STOP);
    expect(shouldStop(theirs({ stack: [triggerBy('ai3')] }), 'player', nil)).toEqual(OPPONENT_OBJECT_STOP);
    expect(shouldStop(theirs({ stack: [abilityBy('ai2')] }), 'player', nil)).toEqual(OPPONENT_OBJECT_STOP);
    expect(shouldStop(theirs({ stack: [ownSpell, spellBy('ai3')] }), 'player', nil)).toEqual(OPPONENT_OBJECT_STOP);
    expect(shouldStop(fourSeat(), 'player', nil)).toEqual(END_STEP_STOP);
    expect(shouldStop(fourSeat({ holdingPriority: true }), 'player', nil)).toEqual({ stop: true, reason: 'holding priority' });
  });

  it('two-seat regression: a hand-set 0 takes the stack stop and nothing else', () => {
    const nil = { ...DEFAULT_STOPS, opponentSpellCapPerTurn: 0 };
    expect(shouldStop(twoSeat({ currentPhase: 'main1', stack: [spellBy('ai')] }), 'player', nil))
      .toEqual({ stop: false, reason: "the opponent-spell cap is 0 on another seat's turn" });
    expect(shouldStop(twoSeat({ currentPhase: 'main1', stack: [triggerBy('ai')] }), 'player', nil))
      .toEqual(OPPONENT_OBJECT_STOP);
    expect(shouldStop(twoSeat(), 'player', nil)).toEqual(END_STEP_STOP);
    // The DEFAULT at two seats is untouched by any of this.
    expect(shouldStop(twoSeat({ currentPhase: 'main1', stack: [spellBy('ai')] }), 'player', DEFAULT_STOPS))
      .toEqual(OPPONENT_OBJECT_STOP);
  });

  // ── SECOND fix pass, problem 5: the counter-war over YOUR OWN spell ─────
  //
  // The first fix pass wrote this failure into the comment beside the cap —
  // "you cast, get countered, decline to fight over it, and then be
  // auto-passed off the next fight that same turn with the answer still in
  // hand" — and then exempted only your own TURN, which is not when you cast
  // instants. On an opponent's turn the same sentence still described the
  // shipped behaviour. The exemption is now the shape the argument asks for:
  // an opponent's spell sitting on top of one of YOURS.
  it("an opponent's spell on top of YOURS is never capped away — the fight is yours", () => {
    const war = (over) => fourSeat({
      currentPhase: 'main1', activePlayer: 'ai3', priorityPlayer: 'player',
      stack: [ownSpell, spellBy('ai2')], ...over
    });
    expect(shouldStop(war({ spellStopsThisTurn: 1 }), 'player', DEFAULT_STOPS)).toEqual(OPPONENT_OBJECT_STOP);
    expect(shouldStop(war({ spellStopsThisTurn: 9 }), 'player', { ...DEFAULT_STOPS, opponentSpellCapPerTurn: 1 }))
      .toEqual(OPPONENT_OBJECT_STOP);
    // Anywhere beneath, not just directly beneath: [their spell, your
    // response, their counter] is the same fight.
    expect(shouldStop(war({ stack: [spellBy('ai'), ownSpell, spellBy('ai2')], spellStopsThisTurn: 3 }), 'player', DEFAULT_STOPS))
      .toEqual(OPPONENT_OBJECT_STOP);
    // …and with nothing of yours on the stack the cap binds, as it must.
    expect(shouldStop(war({ stack: [spellBy('ai'), spellBy('ai2')], spellStopsThisTurn: 1 }), 'player', DEFAULT_STOPS))
      .toEqual({ stop: false, reason: 'already stopped for an opponent 1× this turn' });
  });

  it('reader and writer together: the counter-war spends nothing, so the next threat still stops', () => {
    // ai3's turn. The human casts an instant, ai2 answers it, the human
    // stops on that answer; then ai3 casts a threat and then ai casts one.
    // Walk the counter exactly as the table does.
    let seen = { turn: 5, ids: [] };
    let counter = 0;
    const step = (stack) => {
      const s = fourSeat({ currentPhase: 'main1', activePlayer: 'ai3', stack, spellStopsThisTurn: counter });
      const res = shouldStop(s, 'player', DEFAULT_STOPS);
      if (res.stop) {
        const note = noteSpellStopSeen(seen, s, 'player');
        seen = note.seen;
        if (note.counted) counter += 1;
      }
      return res;
    };
    expect(step([ownSpell, spellBy('ai2')])).toEqual(OPPONENT_OBJECT_STOP); // the counter-war
    expect(counter).toBe(0);                                                // …spends nothing
    expect(step([spellBy('ai3')])).toEqual(OPPONENT_OBJECT_STOP);           // ai3's own threat, stopped
    expect(counter).toBe(1);                                                // …and THAT spends it
    expect(step([spellBy('ai')]).stop).toBe(false);                         // the second one passes
    expect(counter).toBe(1);
  });

  it('two-seat regression: the counter-war and the writer answer the same before and after', () => {
    const war = (over) => twoSeat({
      currentPhase: 'main1', activePlayer: 'ai', priorityPlayer: 'player',
      stack: [ownSpell, spellBy('ai')], ...over
    });
    expect(shouldStop(war(), 'player', DEFAULT_STOPS)).toEqual(OPPONENT_OBJECT_STOP);
    expect(shouldStop(war({ spellStopsThisTurn: 5 }), 'player', DEFAULT_STOPS)).toEqual(OPPONENT_OBJECT_STOP);
    // The writer's two-seat answer for a plain opponent spell is unchanged,
    // and the counter is never read there anyway.
    const seen = { turn: 4, ids: [] };
    expect(noteSpellStopSeen(seen, twoSeat({ stack: [spellBy('ai')] }), 'player').counted).toBe(true);
    expect(spellStopCapOf(twoSeat(), DEFAULT_STOPS)).toBe(Infinity);
  });
});

// ── FOURTH fix pass, problem 1: the human's own stop was SELF-REVOKING ────
//
// The cap read a bare count, and the table raises that count FOR THE OBJECT
// IT JUST STOPPED ON. The priority effect re-asks `shouldStop` whenever any
// of its deps changes, and two of them are live in-game controls — the stop
// settings (`updateStops`) and `holdingPriority` (its toggle). So one click
// of any stop toggle, or hold-priority on and off, re-ran the ask against the
// IDENTICAL stack, found the count its own first answer had caused, and
// auto-passed the human off the window they were sitting in with the answer
// in hand: the first opponent spell of a pod turn, lost to a click.
//
// Every pin above missed it because every one of them asks its second
// question about a DIFFERENT stack — the shape the fix must not break, and
// the first test below asks both.
//
// THE INVARIANT, and the thing to test for in future: `shouldStop` is stable
// while the window stands. A count cannot give that ("how many" does not
// answer "is this a NEW one?"), so the state carries WHICH as well as HOW
// MANY and `spellStopSpentOn` is the one test the reader and the writer
// share for it.
describe('4D FOURTH fix pass — a window already granted is never revoked', () => {
  const opening = (over) => fourSeat({
    currentPhase: 'main1', activePlayer: 'ai3', priorityPlayer: 'player',
    stack: [spellBy('ai2')], spellStopsThisTurn: 0, ...over
  });

  it('four seats: the stop the table just counted survives every re-ask', () => {
    const s = opening();
    expect(shouldStop(s, 'player', DEFAULT_STOPS)).toEqual(OPPONENT_OBJECT_STOP);
    const paid = noted(s);
    expect([paid.spellStopsThisTurn, paid.spellStopIds]).toEqual([1, ['stack_ai2']]);
    // The identical stack, asked again — this is the repro, and it used to
    // answer `{ stop: false, reason: 'already stopped for an opponent 1×…' }`,
    // i.e. `passPriorityFor`.
    expect(shouldStop(paid, 'player', DEFAULT_STOPS)).toEqual(OPPONENT_OBJECT_STOP);
    // …through the two deps a player can move mid-window.
    const toggled = { ...DEFAULT_STOPS, steps: { ...DEFAULT_STOPS.steps, upkeep: true } };
    expect(shouldStop(paid, 'player', toggled)).toEqual(OPPONENT_OBJECT_STOP);
    expect(shouldStop({ ...paid, holdingPriority: true }, 'player', DEFAULT_STOPS))
      .toEqual({ stop: true, reason: 'holding priority' });
    expect(shouldStop({ ...paid, holdingPriority: false }, 'player', DEFAULT_STOPS))
      .toEqual(OPPONENT_OBJECT_STOP);
    // …and the writer does not charge for it twice, so the budget is intact.
    expect(noted(paid)).toEqual(paid);
  });

  it('four seats: the cap still binds — a record is per OBJECT, not per turn', () => {
    const paid = noted(opening());
    expect(shouldStop({ ...paid, stack: [spellBy('ai')] }, 'player', DEFAULT_STOPS))
      .toEqual({ stop: false, reason: 'already stopped for an opponent 1× this turn' });
    // An opponent's answer stacked ON TOP of the paid-for spell is a new
    // object too: the exemption for a fight is about a spell of YOURS.
    expect(shouldStop({ ...paid, stack: [spellBy('ai2'), spellBy('ai')] }, 'player', DEFAULT_STOPS))
      .toEqual({ stop: false, reason: 'already stopped for an opponent 1× this turn' });
    // …and the paid-for object exposed again (the one above it resolved) is
    // the window already bought, which is exactly what the writer says too.
    expect(shouldStop(paid, 'player', DEFAULT_STOPS)).toEqual(OPPONENT_OBJECT_STOP);
    expect(noted(paid).spellStopsThisTurn).toBe(1);
  });

  it('four seats: lowering the cap mid-turn does not take back the window you are in', () => {
    const nil = { ...DEFAULT_STOPS, opponentSpellCapPerTurn: 0 };
    const paid = noted(opening());
    expect(shouldStop(paid, 'player', nil)).toEqual(OPPONENT_OBJECT_STOP);
    // A FRESH spell under the same setting gets nothing, which is what 0 says.
    expect(shouldStop({ ...paid, stack: [spellBy('ai')] }, 'player', nil))
      .toEqual({ stop: false, reason: "the opponent-spell cap is 0 on another seat's turn" });
  });

  it('four seats, the table\'s whole loop: every window answers the same twice', () => {
    let s = fourSeat({ currentPhase: 'main1', activePlayer: 'ai3', stack: [] });
    const ask = (stack) => {
      s = { ...s, stack };
      const first = shouldStop(s, 'player', DEFAULT_STOPS);
      if (first.stop) s = noted(s);
      // The priority effect re-runs on any dep — the same window, twice.
      expect(shouldStop(s, 'player', DEFAULT_STOPS)).toEqual(first);
      return first;
    };
    expect(ask([spellBy('ai3')])).toEqual(OPPONENT_OBJECT_STOP);
    expect(s.spellStopsThisTurn).toBe(1);
    expect(ask([spellBy('ai3'), spellBy('ai')]).stop).toBe(false);
    // The counter-war over the human's own spell is outside the budget and
    // still is: it stops, twice, and spends nothing.
    expect(ask([ownSpell, spellBy('ai2')])).toEqual(OPPONENT_OBJECT_STOP);
    expect([s.spellStopsThisTurn, s.spellStopIds]).toEqual([1, ['stack_ai3']]);
  });

  it('two-seat regression: the record is written and changes nothing', () => {
    const two = (over) => twoSeat({ currentPhase: 'main1', activePlayer: 'ai', stack: [spellBy('ai')], ...over });
    expect(shouldStop(two(), 'player', DEFAULT_STOPS)).toEqual(OPPONENT_OBJECT_STOP);
    const paid = noted(two());
    expect([paid.spellStopsThisTurn, paid.spellStopIds]).toEqual([1, ['stack_ai']]);
    // The cap is Infinity at two live seats, so neither half of the record is
    // ever consulted: the same stop, a new object, a hand-set count — all
    // the pre-4D answer.
    expect(shouldStop(paid, 'player', DEFAULT_STOPS)).toEqual(OPPONENT_OBJECT_STOP);
    expect(shouldStop({ ...paid, stack: [spellBy('ai'), spellBy('ai')] }, 'player', DEFAULT_STOPS))
      .toEqual(OPPONENT_OBJECT_STOP);
    expect(shouldStop(two({ spellStopsThisTurn: 9 }), 'player', DEFAULT_STOPS)).toEqual(OPPONENT_OBJECT_STOP);
    // A two-seat state that never met the table carries no record at all, and
    // `shouldStop` reads its absence as "nothing paid for", never as a hit.
    expect('spellStopIds' in twoSeat()).toBe(false);
    expect(shouldStop(two({ spellStopsThisTurn: 1 }), 'player', { ...DEFAULT_STOPS, opponentSpellCapPerTurn: 1 }))
      .toEqual({ stop: false, reason: 'already stopped for an opponent 1× this turn' });
  });

  it('the shared predicate: an id that is in the record, and nothing else', () => {
    expect(spellStopSpentOn(['a', 'b'], 'b')).toBe(true);
    expect(spellStopSpentOn(['a'], 'b')).toBe(false);
    expect(spellStopSpentOn(undefined, 'a')).toBe(false);
    expect(spellStopSpentOn([], 'a')).toBe(false);
    // An object with no id can never be matched again — the writer counts
    // such a stop WITHOUT recording it — so "no id" is never a hit, even
    // against a record that somehow holds the same nothing.
    expect(spellStopSpentOn([undefined], undefined)).toBe(false);
    expect(spellStopSpentOn([null], null)).toBe(false);
  });
});

// ── FOURTH fix pass, problem 3: the value space, and what 0 does not mean ──
describe('4D FOURTH fix pass — the cap value space 5A builds a control from', () => {
  it('the named values are enumerable, and are exactly what normalizeStops keeps', () => {
    expect(SPELL_CAP_NAMED_VALUES).toEqual([SPELL_CAP_AUTO, SPELL_CAP_UNLIMITED]);
    expect(Object.isFrozen(SPELL_CAP_NAMED_VALUES)).toBe(true);
    SPELL_CAP_NAMED_VALUES.forEach(v => {
      expect(isSpellCapValue(v)).toBe(true);
      expect(normalizeStops({ opponentSpellCapPerTurn: v }).opponentSpellCapPerTurn).toBe(v);
    });
    [0, 1, 7].forEach(n => {
      expect(isSpellCapValue(n)).toBe(true);
      expect(normalizeStops({ opponentSpellCapPerTurn: n }).opponentSpellCapPerTurn).toBe(n);
    });
    [-1, 1.5, '2', null, 'never', NaN].forEach(v => expect(isSpellCapValue(v)).toBe(false));
    // `Infinity` is the one value a control must NOT offer and normalizeStops
    // still accepts: it cannot survive the stored blob's JSON round trip, so
    // it is rewritten to the sentinel rather than kept.
    expect(isSpellCapValue(Infinity)).toBe(false);
    expect(normalizeStops({ opponentSpellCapPerTurn: Infinity }).opponentSpellCapPerTurn).toBe(SPELL_CAP_UNLIMITED);
    ['never', -1, 1.5, null].forEach(v =>
      expect(normalizeStops({ opponentSpellCapPerTurn: v }).opponentSpellCapPerTurn).toBe(SPELL_CAP_AUTO));
  });

  it('a cap of 0 is not a floor on opponent-spell stops in an opponent\'s turn', () => {
    // The measurement problem 3 asked to be written down: with the cap at 0
    // and one SPELL of the human's at the bottom of the stack, four opponent
    // spells stacked over it ALL stop and the counter never moves. `0` means
    // "no stop for a FRESH opponent spell on another seat's turn"; it never
    // means "at most nothing". A control that reads it as a number of waits
    // per turn will be wrong in the window the human cares about most.
    const nil = { ...DEFAULT_STOPS, opponentSpellCapPerTurn: 0 };
    let s = fourSeat({ currentPhase: 'main1', activePlayer: 'ai3', stack: [ownSpell] });
    ['ai', 'ai2', 'ai3', 'ai'].forEach((seat, i) => {
      s = { ...s, stack: [...s.stack, { ...spellBy(seat), instanceId: `stack_war${i}` }] };
      expect(shouldStop(s, 'player', nil)).toEqual(OPPONENT_OBJECT_STOP);
      s = noted(s);
    });
    expect([s.spellStopsThisTurn, s.spellStopIds]).toEqual([0, []]);
    // Two seats: the same four windows, for the ordinary reason (no cap).
    expect(shouldStop(twoSeat({ currentPhase: 'main1', stack: [ownSpell, spellBy('ai')] }), 'player', nil))
      .toEqual(OPPONENT_OBJECT_STOP);
  });
});

describe('4D SECOND fix pass — a seat that has left the game is never waited for', () => {
  // The guard the first fix pass added to `turnActionAvailable`, applied to
  // the far larger export beside it. Today's one caller filters a dead seat
  // out (Tabletop's `playerStoppedIn` resolves the human seat through
  // `liveSeats`, and the loop only asks about a seat holding priority), so
  // none of these is reachable from the table — but 4D's own
  // `endStepStopPolicy: 'every'` invented the state, and an engine policy
  // function must not depend on its caller's filter to avoid the 0.4.0 W4 /
  // 0.7.20 deadlock shape.
  const GONE = { stop: false, reason: 'you have left the game' };
  const dead = (over = {}) => eliminate(fourSeat(over), 'player');

  it('four seats: every branch that used to stop for a departed seat now passes', () => {
    expect(shouldStop(dead({ currentPhase: 'end', activePlayer: 'ai3' }), 'player', withPolicy('every'))).toEqual(GONE);
    expect(shouldStop(dead({ currentPhase: 'main1', activePlayer: 'ai3', stack: [spellBy('ai3')] }), 'player', DEFAULT_STOPS)).toEqual(GONE);
    expect(shouldStop(dead({ currentPhase: 'main1', activePlayer: 'player' }), 'player', DEFAULT_STOPS)).toEqual(GONE);
    // It is checked before the two answers that outrank every setting.
    expect(shouldStop(dead({ holdingPriority: true }), 'player', DEFAULT_STOPS)).toEqual(GONE);
    expect(shouldStop(dead(), 'player', { ...DEFAULT_STOPS, mode: STOP_MODES.FULL })).toEqual(GONE);
    // A live seat at a table where somebody else left is untouched.
    expect(shouldStop(eliminate(fourSeat(), 'ai2'), 'player', DEFAULT_STOPS)).toEqual(END_STEP_STOP);
  });

  it('two-seat regression: a live seat answers exactly as it did, and gameOver still answers first', () => {
    expect(shouldStop(twoSeat(), 'player', DEFAULT_STOPS)).toEqual(END_STEP_STOP);
    expect(shouldStop(twoSeat({ currentPhase: 'main1', stack: [spellBy('ai')] }), 'player', DEFAULT_STOPS))
      .toEqual(OPPONENT_OBJECT_STOP);
    // At two seats an elimination IS the end of the game, so the line above
    // the new guard answers first. (FOURTH fix pass, problem 2 — and not
    // "…and no scenario log line can move": no scenario log reaches this
    // function at all, which is why this file is the only belt there is.)
    expect(shouldStop(twoSeat({ gameOver: true }), 'player', DEFAULT_STOPS))
      .toEqual({ stop: false, reason: 'no live game' });
  });
});

describe('4D — what the cap counts as a spell', () => {
  it('a card being cast or a copy of one; never a trigger and never an ability', () => {
    expect(isSpellObject(spellBy('ai'))).toBe(true);
    // A copy of a spell IS a spell on the stack, and worth the same window.
    expect(isSpellObject({ instanceId: 'c', controller: 'ai', card: { name: 'Cultivate', isCopy: true } })).toBe(true);
    expect(isSpellObject(triggerBy('ai'))).toBe(false);
    expect(isSpellObject(abilityBy('ai'))).toBe(false);
    // Either stamp alone is enough — a scenario blob carries only the item's.
    expect(isSpellObject({ controller: 'ai', isTrigger: true, card: { name: 'x' } })).toBe(false);
    expect(isSpellObject({ controller: 'ai', isAbility: true, card: { name: 'x' } })).toBe(false);
    expect(isSpellObject({ controller: 'ai', card: { name: 'x', isTrigger: true } })).toBe(false);
    expect(isSpellObject({ controller: 'ai', card: { name: 'x', isAbility: true } })).toBe(false);
    // No card at all is not a spell, and neither is nothing.
    expect(isSpellObject({ controller: 'ai' })).toBe(false);
    expect(isSpellObject(undefined)).toBe(false);
  });

  // SECOND fix pass — the ONE predicate the cap's reader and its writer both
  // call. `isSpellObject` is the primitive; this is the window.
  it('the budgeted window: an opponent SPELL with no SPELL of yours beneath it', () => {
    const at = (...stack) => fourSeat({ stack });
    expect(isBudgetedSpellStop(at(spellBy('ai2')), 'player')).toBe(true);
    expect(isBudgetedSpellStop(at(spellBy('ai'), spellBy('ai2')), 'player')).toBe(true);
    expect(isBudgetedSpellStop(at(triggerBy('ai2'), spellBy('ai3')), 'player')).toBe(true);
    // Not a spell on top.
    expect(isBudgetedSpellStop(at(triggerBy('ai2')), 'player')).toBe(false);
    expect(isBudgetedSpellStop(at(abilityBy('ai2')), 'player')).toBe(false);
    // Yours on top, and a SPELL of yours anywhere beneath.
    expect(isBudgetedSpellStop(at(ownSpell), 'player')).toBe(false);
    expect(isBudgetedSpellStop(at(ownSpell, spellBy('ai2')), 'player')).toBe(false);
    expect(isBudgetedSpellStop(at(spellBy('ai'), ownSpell, spellBy('ai2')), 'player')).toBe(false);
    // THIRD fix pass (problem 3) — but an ABILITY of yours beneath is not a
    // fight over a spell of yours, and it used to exempt the whole stack
    // above it. Your own upkeep trigger sits at the bottom of a routine pod
    // exchange; while it did, the budget was unspendable and the cap was
    // inert. Both stamps, both depths, and the deep stack that measured it.
    expect(isBudgetedSpellStop(at(triggerBy('player'), spellBy('ai2')), 'player')).toBe(true);
    expect(isBudgetedSpellStop(at(abilityBy('player'), spellBy('ai2')), 'player')).toBe(true);
    expect(isBudgetedSpellStop(
      at(triggerBy('player'), spellBy('ai'), spellBy('ai2'), spellBy('ai3')), 'player')).toBe(true);
    // A spell of yours ABOVE your own trigger still exempts — the fight is
    // over the spell, wherever the trigger is.
    expect(isBudgetedSpellStop(
      at(triggerBy('player'), ownSpell, spellBy('ai2')), 'player')).toBe(false);
    // Nothing on the stack, and no state at all.
    expect(isBudgetedSpellStop(at(), 'player')).toBe(false);
    expect(isBudgetedSpellStop(undefined, 'player')).toBe(false);
    // Seat-generic: ai2 asks the same question about its own objects.
    expect(isBudgetedSpellStop(at(spellBy('ai2'), spellBy('ai3')), 'ai2')).toBe(false);
    expect(isBudgetedSpellStop(at(spellBy('ai'), spellBy('ai3')), 'ai2')).toBe(true);
    expect(isBudgetedSpellStop(at(triggerBy('ai2'), spellBy('ai3')), 'ai2')).toBe(true);
  });

  // ── THIRD fix pass, problem 3: end to end, at four seats and at two ─────
  //
  // The predicate above is the unit; this is the answer a player gets. The
  // state is the routine one: a trigger of the human's on the bottom of the
  // stack for the whole of an opponent's turn, opponents casting over it.
  it("your own TRIGGER beneath no longer makes the cap unspendable", () => {
    const overMyTrigger = (stack, over) => fourSeat({
      currentPhase: 'main1', activePlayer: 'ai3', priorityPlayer: 'player',
      stack: [triggerBy('player'), ...stack], ...over
    });
    // The first opponent spell over it still gets its window…
    expect(shouldStop(overMyTrigger([spellBy('ai2')], { spellStopsThisTurn: 0 }), 'player', DEFAULT_STOPS))
      .toEqual(OPPONENT_OBJECT_STOP);
    // …and the second, with the budget spent, does not. Before this pass all
    // of them stopped, however many there were.
    expect(shouldStop(overMyTrigger([spellBy('ai2')], { spellStopsThisTurn: 1 }), 'player', DEFAULT_STOPS))
      .toEqual({ stop: false, reason: 'already stopped for an opponent 1× this turn' });
    expect(shouldStop(
      overMyTrigger([spellBy('ai'), spellBy('ai2'), spellBy('ai3')], { spellStopsThisTurn: 9 }),
      'player', DEFAULT_STOPS
    )).toEqual({ stop: false, reason: 'already stopped for an opponent 9× this turn' });
    // Your own ACTIVATED ability beneath is the same answer.
    expect(shouldStop(fourSeat({
      currentPhase: 'main1', activePlayer: 'ai3', priorityPlayer: 'player',
      stack: [abilityBy('player'), spellBy('ai2')], spellStopsThisTurn: 3
    }), 'player', DEFAULT_STOPS))
      .toEqual({ stop: false, reason: 'already stopped for an opponent 3× this turn' });
    // The counter-war exemption is untouched: a SPELL of yours beneath still
    // stops, budget or no budget. This is what the clause was FOR.
    expect(shouldStop(fourSeat({
      currentPhase: 'main1', activePlayer: 'ai3', priorityPlayer: 'player',
      stack: [ownSpell, spellBy('ai2')], spellStopsThisTurn: 9
    }), 'player', DEFAULT_STOPS)).toEqual(OPPONENT_OBJECT_STOP);
    // And the WRITER agrees, which is the whole reason the two share one
    // predicate: the window that is now capped is now also counted.
    expect(noteSpellStopSeen(null, overMyTrigger([spellBy('ai2')], {}), 'player').counted).toBe(true);
    expect(noteSpellStopSeen(null, fourSeat({
      stack: [ownSpell, spellBy('ai2')]
    }), 'player').counted).toBe(false);
  });

  it('two-seat regression: a trigger of yours beneath answers as it always did', () => {
    // The default cap at two live seats is Infinity, so the branch this pass
    // changed cannot bind and every answer is byte-identical.
    const two = (over) => twoSeat({
      currentPhase: 'main1', activePlayer: 'ai', priorityPlayer: 'player',
      stack: [triggerBy('player'), spellBy('ai')], ...over
    });
    expect(shouldStop(two(), 'player', DEFAULT_STOPS)).toEqual(OPPONENT_OBJECT_STOP);
    expect(shouldStop(two({ spellStopsThisTurn: 9 }), 'player', DEFAULT_STOPS)).toEqual(OPPONENT_OBJECT_STOP);
    expect(shouldStop(two({ spellStopsThisTurn: 9 }), 'player', { ...DEFAULT_STOPS, opponentSpellCapPerTurn: SPELL_CAP_UNLIMITED }))
      .toEqual(OPPONENT_OBJECT_STOP);
    // A HAND-SET number at two seats is the one place the answer moves, and
    // it is unreachable: nothing writes a non-`auto` value (there is no
    // settings surface yet), and `auto` is Infinity here. Pinned so that the
    // day 5A adds the control, the change is a decision and not a surprise.
    expect(shouldStop(two({ spellStopsThisTurn: 2 }), 'player', { ...DEFAULT_STOPS, opponentSpellCapPerTurn: 1 }))
      .toEqual({ stop: false, reason: 'already stopped for an opponent 2× this turn' });
    // The counter-war, at two seats, with the same hand-set cap: still stops.
    expect(shouldStop(twoSeat({
      currentPhase: 'main1', activePlayer: 'ai', priorityPlayer: 'player',
      stack: [ownSpell, spellBy('ai')], spellStopsThisTurn: 2
    }), 'player', { ...DEFAULT_STOPS, opponentSpellCapPerTurn: 1 })).toEqual(OPPONENT_OBJECT_STOP);
  });

  // ── THIRD fix pass, problem 4: a value that means "unlimited" ───────────
  //
  // `'auto'` is the only non-numeric answer there used to be, and above two
  // live seats it means 1. `Infinity` — what a reader writes — was rejected
  // by `normalizeStops` and fell back to `'auto'`, so the value meaning "no
  // cap" produced the tightest cap there is. There was no way to say it.
  it("`unlimited` means unlimited at every table size, and `Infinity` is accepted for it", () => {
    const unlimited = { ...DEFAULT_STOPS, opponentSpellCapPerTurn: SPELL_CAP_UNLIMITED };
    expect(SPELL_CAP_UNLIMITED).toBe('unlimited');
    expect(spellStopCapOf(fourSeat(), unlimited)).toBe(Infinity);
    expect(spellStopCapOf(twoSeat(), unlimited)).toBe(Infinity);
    // The measured old answer for the natural spelling was 1 at four seats.
    expect(spellStopCapOf(fourSeat(), { ...DEFAULT_STOPS, opponentSpellCapPerTurn: Infinity })).toBe(Infinity);
    expect(normalizeStops({ opponentSpellCapPerTurn: Infinity }).opponentSpellCapPerTurn).toBe(SPELL_CAP_UNLIMITED);
    expect(normalizeStops({ opponentSpellCapPerTurn: SPELL_CAP_UNLIMITED }).opponentSpellCapPerTurn).toBe(SPELL_CAP_UNLIMITED);
    // …and it survives the round trip through the stored blob, which is why
    // the stored value is a string: `JSON.stringify(Infinity)` is `null`.
    const stored = JSON.parse(JSON.stringify(normalizeStops({ opponentSpellCapPerTurn: Infinity })));
    expect(spellStopCapOf(fourSeat(), stored)).toBe(Infinity);
    // Still nonsense in, default out — `-Infinity` and `NaN` are not answers.
    [-Infinity, NaN].forEach(cap => {
      expect(normalizeStops({ opponentSpellCapPerTurn: cap }).opponentSpellCapPerTurn, String(cap)).toBe(SPELL_CAP_AUTO);
    });
    // The answer a pod actually gets: three opponents casting all turn, and
    // the human waiting on every one of them because they asked to.
    const spent = fourSeat({ currentPhase: 'main1', activePlayer: 'ai3', stack: [spellBy('ai2')], spellStopsThisTurn: 12 });
    expect(shouldStop(spent, 'player', DEFAULT_STOPS)).toEqual({ stop: false, reason: 'already stopped for an opponent 12× this turn' });
    expect(shouldStop(spent, 'player', unlimited)).toEqual(OPPONENT_OBJECT_STOP);
    // Two seats: `unlimited` and `auto` are the same answer there, so the
    // two-player game cannot tell the new value from the old default.
    const twoSpent = twoSeat({ currentPhase: 'main1', stack: [spellBy('ai')], spellStopsThisTurn: 12 });
    expect(shouldStop(twoSpent, 'player', unlimited)).toEqual(shouldStop(twoSpent, 'player', DEFAULT_STOPS));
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
    // Play report 2026-10-27 — while ai2's blocks are owed nothing can be
    // cast at all (CR 509.1, engine/declarationWindow.js); once they are in,
    // the opponents' row answers, and the attacked stop is not the human's.
    expect(shouldStop(s, 'player', DEFAULT_STOPS))
      .toEqual({ stop: false, reason: 'nothing to respond with' });
    expect(shouldStop({ ...s, blocksDeclaredBy: { ai2: true } }, 'player', DEFAULT_STOPS))
      .toEqual({ stop: false, reason: "no stop set for declareBlockers on an opponent's turn" });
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

  // Fix pass, problem 3 — `shouldStop` only asks `turnActionAvailable` after
  // `hasTurnBasedAction` said yes, so on that path an eliminated seat and a
  // non-empty stack are already excluded. But this is an EXPORT, and 4A/5A
  // may ask it directly for a banner or a button label; the comment beside
  // it claimed the two readers "can never disagree", and they did. These are
  // the two states where they did.
  it('the two readers agree on an eliminated seat and on a non-empty stack', () => {
    const aimed = inCombat({ aiBattlefield: [attacking(bear('ai', 'a'), 'ai2')] });
    const gone = eliminate(aimed, 'ai2');
    expect(hasTurnBasedAction(gone, 'ai2')).toBe(false);
    expect(turnActionAvailable(gone, 'ai2')).toBeNull();

    const resolving = inCombat({ aiBattlefield: [attacking(bear('ai', 'a'), 'player')], stack: [spellBy('ai')] });
    expect(hasTurnBasedAction(resolving, 'player')).toBe(false);
    expect(turnActionAvailable(resolving, 'player')).toBeNull();

    // A combat trick resolving does not make the human's own main phase a
    // turn-based window either — the same rule, on the other branch.
    const mainWithStack = fourSeat({
      activePlayer: 'player', currentPhase: 'main1',
      playerHand: [forest('h1')], stack: [spellBy('ai')]
    });
    expect(hasTurnBasedAction(mainWithStack, 'player')).toBe(false);
    expect(turnActionAvailable(mainWithStack, 'player')).toBeNull();
  });

  it('two-seat regression: the ordinary blocker window is untouched by the two guards', () => {
    const two = twoSeat({
      currentPhase: 'declareBlockers', attackersDeclared: true,
      aiBattlefield: [{ ...bear('ai', 'a'), attacking: true, tapped: true }]
    });
    expect(turnActionAvailable(two, 'player')).toBe('blockers to declare');
    expect(turnActionAvailable({ ...two, stack: [spellBy('ai')] }, 'player')).toBeNull();
    // …and the 0.7.22 main-phase answers, which have no stack and no seats
    // record at all, are the same as they were.
    const own = twoSeat({ activePlayer: 'player', currentPhase: 'main1', playerHand: [forest('h1')] });
    expect(turnActionAvailable(own, 'player')).toBe('a land to play');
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
    // 0.51.0 — and the opponents' row, its End carried over from `steps.end`
    expect(merged.opponentSteps).toEqual(DEFAULT_STOPS.opponentSteps);
    expect(normalizeStops({ ...stored, steps: { ...stored.steps, end: false } }).opponentSteps.end).toBe(false);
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
