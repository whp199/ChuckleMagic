// 0.6.6 L1 — CR 704.3: state-based actions are checked whenever a player would
// receive priority.
//
// This engine checked them at the end of `applyMutations` and nowhere else. For
// every SBA that existed before 0.6.5 the difference was unobservable, because
// whatever makes a creature die is itself a mutation — the check and the cause
// arrived together. A Saga is the first whose CONDITION arrives without one: its
// final chapter resolves, the stack empties, and nothing else happens. 0.6.5 K4
// measured a finished Saga sitting on the battlefield through a full turn cycle
// including the opponent's combat, and patched it with a narrow Saga-only sweep.
// This is the general fix that workaround was standing in for.
//
// The cycle this had to break first is documented in engine/priorityCore.js:
// priority → sba → events → priority. The two pure grant primitives moved to a
// leaf, exactly as 0.6.3 H1 moved `hasKeywordWithStatics` to rules.js, and
// priority.js re-exports them so no import path changed.

import { describe, it, expect } from 'vitest';
import {
  passPriority, beginStepPriority, afterResolution, grantPriority,
  afterStackPush, opponentOf, PASS_RESULT
} from '../priority';
import * as core from '../priorityCore';
import { withStartingLoyalty, loyaltyOf } from '../planeswalkers';

// A planeswalker at zero loyalty is the cheapest SBA condition to state, and
// unlike a dying creature it needs no stats plumbing.
const deadWalker = {
  instanceId: 'l1_pw', owner: 'player', name: 'Daretti, Scrap Savant',
  typeLine: 'Legendary Planeswalker — Daretti', rulesText: '', counters: { loyalty: 0 }
};

const bystander = {
  instanceId: 'l1_bear', owner: 'player', name: 'Grizzly Bears',
  typeLine: 'Creature — Bear', rulesText: '', power: 2, toughness: 2, counters: 0
};

const state = (over = {}) => ({
  playerBattlefield: [deadWalker, bystander], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  activePlayer: 'player', currentPhase: 'main1',
  priorityPlayer: 'player', passedInSuccession: 0,
  ...over
});

const walkerGone = (s) =>
  !(s.playerBattlefield || []).some(c => c.instanceId === 'l1_pw') &&
  (s.playerGraveyard || []).some(c => c.instanceId === 'l1_pw');

describe('L1 — the cycle break kept every import path working', () => {
  it('priority.js still exports the primitives it re-exports', () => {
    expect(grantPriority).toBe(core.grantPriority);
    expect(afterStackPush).toBe(core.afterStackPush);
    expect(opponentOf).toBe(core.opponentOf);
  });

  it('the leaf still behaves as it did', () => {
    const s = grantPriority(state({ priorityPlayer: 'ai', passedInSuccession: 1 }), 'player');
    expect(s.priorityPlayer).toBe('player');
    expect(s.passedInSuccession).toBe(0);
  });
});

describe('L1 — SBAs are checked where a player receives priority', () => {
  it('when everyone has passed and the step is about to end', () => {
    const { state: settled, action } = passPriority(state({ passedInSuccession: 1 }));
    expect(action).toBe(PASS_RESULT.ADVANCE_STEP);
    expect(walkerGone(settled)).toBe(true);
  });

  it('when everyone has passed and the stack is about to resolve', () => {
    const s = state({ passedInSuccession: 1, stack: [{ instanceId: 'x', card: { name: 'Something' } }] });
    const { state: settled, action } = passPriority(s);
    expect(action).toBe(PASS_RESULT.RESOLVE);
    expect(walkerGone(settled)).toBe(true);
  });

  it('at the start of a step (CR 117.3a)', () => {
    expect(walkerGone(beginStepPriority(state({ currentPhase: 'upkeep' })))).toBe(true);
  });

  it('at the start of a step that grants NOBODY priority — the check still runs', () => {
    // CR 117.5: untap grants no priority. The SBA check is not conditional on
    // anyone receiving it; it is conditional on the game reaching that point.
    const s = beginStepPriority(state({ currentPhase: 'untap' }));
    expect(s.priorityPlayer).toBe(null);
    expect(walkerGone(s)).toBe(true);
  });

  it('after an object resolves (CR 117.3b)', () => {
    expect(walkerGone(afterResolution(state()))).toBe(true);
  });

  it('a single hand-over does NOT sweep — nothing has happened yet', () => {
    // One pass is not a moment the game state can have changed; only the
    // succession completing is. Checking here would be a sweep per pass.
    const { state: handed, action } = passPriority(state({ passedInSuccession: 0 }));
    expect(action).toBe(PASS_RESULT.HAND_OVER);
    expect(walkerGone(handed)).toBe(false);
  });

  it('leaves everything that is not an SBA condition alone', () => {
    const { state: settled } = passPriority(state({ passedInSuccession: 1 }));
    expect(settled.playerBattlefield.map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(settled.playerLife).toBe(40);
  });
});

describe('L1b — a walker at zero is not re-stamped back to life', () => {
  // `counters.loyalty` of ZERO is falsy, so the old truthiness guard in
  // `withStartingLoyalty` re-stamped it to printed loyalty — making the walker
  // immortal, the exact failure planeswalkers.js's header warns about one
  // function over. Latent until 0.6.4 J2b called it from the scenario loader,
  // and found by DRIVING 0.6.6 L1: a scenario board stating Daretti at loyalty
  // 0 loaded him at 3, so he survived the very SBA sweep this milestone added.
  const printed = { instanceId: 'l1b', owner: 'ai', name: 'Daretti, Scrap Savant',
    typeLine: 'Legendary Planeswalker — Daretti', rulesText: '', loyalty: '3' };

  it('stamps printed loyalty when the walker has none at all', () => {
    expect(loyaltyOf(withStartingLoyalty({ ...printed, counters: 0 }))).toBe(3);
  });

  it('leaves a walker legitimately AT zero at zero', () => {
    const atZero = withStartingLoyalty({ ...printed, counters: { loyalty: 0 } });
    expect(loyaltyOf(atZero)).toBe(0);
  });

  it('leaves a walker mid-game alone', () => {
    expect(loyaltyOf(withStartingLoyalty({ ...printed, counters: { loyalty: 2 } }))).toBe(2);
  });
});
