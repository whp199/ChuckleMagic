// 3A — the table routes every seat (four-seat series, wave 3; plan §5's loop
// paragraph, §8.3, §9.3, §10.7, §0.4 M11–M15, R11, R16).
//
// Tabletop.jsx has no DOM runner, so every decision its loop, its phase
// automation, its mulligan, its blocks window and its auto-answer make is a
// pure function in services/tableSeats.js and is pinned HERE on applied
// state: a third seat acting, an eliminated seat, the human's chair played
// by an AI — and, beside every four-seat case, the two-seat regression: the
// value the two-seat game gets is the value it got before the step.

import { describe, it, expect } from 'vitest';
// 5A — the 3A delay shim (`TABLE_DELAYS` / `tableSpeedOf` / `delayForSpeed`)
// is gone from tableSeats.js: Tabletop reads `pacing.delayFor` directly, so
// the delay-table pins below read the pure module and assert that the shim
// is no longer exported (a second copy of the numbers is what the shim was).
import { INSTANT_MS, DELAYS, TRANSITION_KINDS, delayFor } from '../pacing';
import * as tableSeats from '../tableSeats';
import {
  hasPendingSlot, chairView, chairUpdate, aiHasResponseWindow, idleDeclarationWindow,
  passIsStale, stepStillArmed, stepArmedOn, responsePolicyFor, turnSeatOf, blockWindowOf,
  mulliganSeatOf, mulliganComplete, mulliganBottomCount, ANSWER_SLOT_ORDER, openPromptOf,
  LENS_REFUSED_SLOTS, answeringSeatOf, QUEUE_SEAT_TAG, tagQueue, untagAction, queueSeatOf,
  queueSeatsOf, queueForSeat, queueWithoutSeat, parkedQueue, adoptUntagged, flushDepartedSeats,
  defaultQueueSeat, noteSpellStopSeen, runOwnsQueued, isMidDecisionSnapshot, undoStepOf, undoHoldKeyOf
} from '../tableSeats';
import { viewFor, mirrorState, mirrorLogLine } from '../../engine/mirror';
import { PENDING_REQUEST_SLOTS } from '../../engine/requests';
import { applyAiAction } from '../../engine/aiExecutor';

const SEATS = ['player', 'ai', 'ai2', 'ai3'];
const card = (seat, id, name, over = {}) => ({
  instanceId: `${seat}_${id}`, owner: seat, name, typeLine: 'Creature — Bear',
  rulesText: '', keywords: [], power: '2', toughness: '2', counters: 0, tapped: false, ...over
});
const attacking = (c, defender) => ({ ...c, attacking: true, tapped: true, ...(defender ? { attackingPlayer: defender } : {}) });

/** A four-seat table on the human's turn, every seat live, nothing pending. */
const fourSeats = (over = {}) => {
  const s = {
    turnOrder: SEATS,
    seats: {
      player: { kind: 'human', personaId: null },
      ai: { kind: 'ai', personaId: 'jace' },
      ai2: { kind: 'ai', personaId: 'liliana' },
      ai3: { kind: 'ai', personaId: 'chandra' }
    },
    turnNumber: 4, activePlayer: 'player', priorityPlayer: 'player', passedInSuccession: 0,
    currentPhase: 'main1', stack: [], logHistory: [], mulliganPhase: false, attackersDeclared: false,
    blocksDeclared: false, blocksDeclaredBy: {}
  };
  for (const seat of SEATS) {
    s[`${seat}Battlefield`] = [];
    s[`${seat}Hand`] = [];
    s[`${seat}Graveyard`] = [];
    s[`${seat}Library`] = [];
    s[`${seat}Life`] = 40;
    s[`${seat}MulliganState`] = 'kept';
    s[`${seat}MulliganCount`] = 0;
  }
  return { ...s, ...over };
};
/** Today's two-seat table (no `turnOrder`, no extra keys). */
const twoSeats = (over = {}) => {
  const s = {
    seats: { player: { kind: 'human', personaId: null }, ai: { kind: 'ai', personaId: 'jace' } },
    turnNumber: 4, activePlayer: 'player', priorityPlayer: 'player', passedInSuccession: 0,
    currentPhase: 'main1', stack: [], logHistory: [], mulliganPhase: false, attackersDeclared: false,
    blocksDeclared: false,
    playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
    playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
    playerMulliganState: 'kept', aiMulliganState: 'kept', playerMulliganCount: 0, aiMulliganCount: 0
  };
  return { ...s, ...over };
};
const eliminated = (s, seat) => ({ ...s, seats: { ...s.seats, [seat]: { ...s.seats[seat], eliminated: { reason: 'life', turn: 3, sweep: 1, by: null } } } });
const aiPlayed = (s) => ({ ...s, seats: { ...s.seats, player: { kind: 'ai', personaId: 'vraska' } } });

describe('3A — the delay table (§10.7)', () => {
  // 5A — changed on purpose: the table this used to read through the shim is
  // `pacing.DELAYS`, at the same numbers, and the shim itself is gone.
  it("'normal' is exactly the constants that sat inline before the step", () => {
    const table = Object.fromEntries(TRANSITION_KINDS.map(kind => [kind, DELAYS[kind]]));
    expect(table).toEqual({
      action: 1200, stagger: 800, step: 800, endStep: 1000, passEmpty: 260, passStack: 700, queueResume: 800,
      response: 500, passPhase: 1000, mulliganAi: 1500, mulliganSeat: 1200, blocks: 600,
      autoStep: 350, autoAnswer: 350
    });
    for (const [kind, ms] of Object.entries(table)) expect(delayFor(kind, { speed: 'normal' })).toBe(ms);
  });
  it("'instant' is INSTANT_MS for every kind; an unknown kind gets the step beat", () => {
    for (const kind of TRANSITION_KINDS) expect(delayFor(kind, { speed: 'instant' })).toBe(INSTANT_MS);
    expect(delayFor('noSuchKind', { speed: 'normal' })).toBe(DELAYS.step);
  });
  it('5A — the two-speed shim is gone from tableSeats.js: no second copy of the numbers', () => {
    for (const name of ['TABLE_DELAYS', 'TABLE_SPEEDS', 'tableSpeedOf', 'delayForSpeed', 'INSTANT_MS']) {
      expect(tableSeats[name], name).toBeUndefined();
    }
  });
});

describe('3A — the one list of request slots (§0.4 M15)', () => {
  it('a pod slot (pendingPlayerChoice) pauses the loop and the autosave without a per-kind edit', () => {
    expect(hasPendingSlot(fourSeats())).toBe(false);
    expect(hasPendingSlot(fourSeats({ pendingPlayerChoice: { type: 'choosePlayer', who: 'player', among: ['ai', 'ai2'] } }))).toBe(true);
    expect(hasPendingSlot(fourSeats({ pendingLandRequests: [] }))).toBe(false);
    expect(hasPendingSlot(fourSeats({ pendingLandRequests: [{ type: 'shockChoice', controller: 'ai3' }] }))).toBe(true);
    expect(hasPendingSlot(null)).toBe(false);
  });
  it('two seats: the five slots pendingDecisionOf used to spell out are in the list', () => {
    for (const key of ['pendingDiscardRequest', 'pendingLookRequest', 'pendingKeepSacrifice', 'pendingCardPick']) {
      expect(hasPendingSlot(twoSeats({ [key]: { count: 1 } }))).toBe(true);
    }
    expect(hasPendingSlot(twoSeats({ pendingLandRequests: [{ type: 'karooBounce' }] }))).toBe(true);
    expect(PENDING_REQUEST_SLOTS.map(s => s.key)).toEqual(expect.arrayContaining(ANSWER_SLOT_ORDER));
  });
});

describe('3A — the transposition write (§8.3): chairUpdate', () => {
  const discardFirst = (view) => {
    const [top, ...rest] = view.playerHand;
    return {
      ...view,
      playerHand: rest,
      playerGraveyard: [...view.playerGraveyard, top],
      pendingDiscardRequest: null,
      logHistory: [...view.logHistory, `PLAYER discards "${top.name}".`]
    };
  };
  it("a request addressed to ai2, answered by the player chair's handler through the lens, lands on ai2's zones", () => {
    const prev = fourSeats({
      ai2Hand: [card('ai2', 'h1', 'Sign in Blood'), card('ai2', 'h2', 'Swamp')],
      playerHand: [card('player', 'p1', 'Forest')],
      pendingDiscardRequest: { side: 'ai2', count: 1, sourceName: 'Mind Rot' }
    });
    const lens = chairView(prev, 'ai2', 'player');
    expect(lens.playerHand.map(c => c.instanceId)).toEqual(['player_h1', 'player_h2']);
    expect(lens.pendingDiscardRequest.side).toBe('player');
    const next = chairUpdate(prev, 'ai2', 'player', discardFirst);
    expect(next.ai2Hand.map(c => c.name)).toEqual(['Swamp']);
    expect(next.ai2Graveyard.map(c => c.instanceId)).toEqual(['ai2_h1']);
    expect(next.pendingDiscardRequest).toBeNull();
    expect(next.logHistory).toEqual(['AI2 discards "Sign in Blood".']);
    // the real human's hand is untouched, and the view's `player` record was ai2's
    expect(next.playerHand.map(c => c.instanceId)).toEqual(['player_p1']);
    expect(next.seats.player.kind).toBe('human');
    expect(next.turnOrder).toEqual(SEATS);
  });
  it("the seat already in the chair is the identity path; an unchanged updater hands the same reference back", () => {
    const prev = fourSeats({ playerHand: [card('player', 'p1', 'Forest')], pendingDiscardRequest: { side: 'player', count: 1 } });
    expect(chairView(prev, 'player', 'player')).toBe(prev);
    const next = chairUpdate(prev, 'player', 'player', discardFirst);
    expect(next.playerGraveyard.map(c => c.instanceId)).toEqual(['player_p1']);
    expect(chairUpdate(prev, 'ai2', 'player', v => v)).toBe(prev);
    expect(chairUpdate(null, 'ai2', 'player', v => v)).toBeNull();
  });
  it("two seats: `setSeatState('player', …)` — chair 'ai' — is the 0.8.0 mirror write, byte for byte", () => {
    const prev = twoSeats({ playerHand: [card('player', 'p1', 'Forest'), card('player', 'p2', 'Island')], seats: { player: { kind: 'ai', personaId: 'vraska' }, ai: { kind: 'ai', personaId: 'jace' } } });
    // the machinery thinks as "ai": it sheds from aiHand and says so
    const updater = (view) => ({
      ...view, aiHand: view.aiHand.slice(1), aiGraveyard: [...view.aiGraveyard, view.aiHand[0]],
      logHistory: [...view.logHistory, 'AI discards "Forest".', 'the AI shrugs at the player']
    });
    // the pre-step inline body of setSeatState, verbatim
    const old = (() => {
      const before = mirrorState(prev);
      const after = updater(before);
      if (!after || after === before) return prev;
      const n = (before.logHistory || []).length;
      const logs = after.logHistory || [];
      const fixed = logs.length > n ? [...logs.slice(0, n), ...logs.slice(n).map(mirrorLogLine)] : logs;
      return mirrorState(fixed === logs ? after : { ...after, logHistory: fixed });
    })();
    const next = chairUpdate(prev, 'player', 'ai', updater);
    expect(next).toEqual(old);
    expect(next.playerGraveyard.map(c => c.instanceId)).toEqual(['player_p1']);
    // The second line is the mirror's own answer (0B's `mirrorLogLine`), and
    // this assertion MOVED in the 0.9.2 triage pass — the reason, in full, is
    // in engine/__tests__/mirror-legacy-prose. It used to read
    // 'the AI shrugs at the AI', because the legacy branch swapped the LABELS
    // before the PROSE and each pass ate the other's output: 'the AI' came
    // back unchanged and 'the player' was swapped into a second 'the AI'. The
    // line named one seat twice and the other not at all, and `chairUpdate`
    // WRITES it into the state, so that is what the game log said in the
    // shipped "let an AI play my seat" mode. The prose is taken out first
    // now, so the two halves swap exactly once each.
    expect(next.logHistory).toEqual(['PLAYER discards "Forest".', mirrorLogLine('the AI shrugs at the player')]);
    expect(next.logHistory[1]).toBe('the player shrugs at the AI');
    expect(chairView(prev, 'player', 'ai')).toEqual(mirrorState(prev));
  });
});

describe('3A — the response window on a view (§5)', () => {
  const combat = (over = {}) => fourSeats({
    currentPhase: 'declareAttackers', attackersDeclared: true,
    playerBattlefield: [attacking(card('player', 'b1', 'Grizzly Bears'), 'ai2'), attacking(card('player', 'b2', 'Yavimaya Elder'), 'ai')],
    ai2Battlefield: [card('ai2', 'w1', 'Wall of Omens')],
    ...over
  });
  it("a creature attacking ME opens the window in my view; one aimed elsewhere does not", () => {
    expect(aiHasResponseWindow(viewFor(combat(), 'ai2'))).toBe(true);
    expect(aiHasResponseWindow(viewFor(combat(), 'ai'))).toBe(true);
    expect(aiHasResponseWindow(viewFor(combat(), 'ai3'))).toBe(false);
    const onlyAi3 = combat({ playerBattlefield: [attacking(card('player', 'b1', 'Grizzly Bears'), 'ai3')] });
    expect(aiHasResponseWindow(viewFor(onlyAi3, 'ai2'))).toBe(false);
    expect(aiHasResponseWindow(viewFor(onlyAi3, 'ai3'))).toBe(true);
  });
  it("another seat's spell on the stack, another seat's end step: yes; my own turn: no", () => {
    const spell = fourSeats({ activePlayer: 'ai', stack: [{ instanceId: 'stack_1', controller: 'ai3', card: { name: 'Sign in Blood' } }] });
    expect(aiHasResponseWindow(viewFor(spell, 'ai2'))).toBe(true);
    expect(aiHasResponseWindow(viewFor(spell, 'ai3'))).toBe(false);
    expect(aiHasResponseWindow(viewFor(fourSeats({ activePlayer: 'ai3', currentPhase: 'end' }), 'ai2'))).toBe(true);
    expect(aiHasResponseWindow(viewFor(fourSeats({ activePlayer: 'ai2', currentPhase: 'end' }), 'ai2'))).toBe(false);
    expect(aiHasResponseWindow(viewFor(fourSeats({ activePlayer: 'ai2', currentPhase: 'main1' }), 'ai2'))).toBe(false);
  });
  it('two seats: the player attacking (no stored defender) opens the window; the AI on its own turn has none', () => {
    const s = twoSeats({ currentPhase: 'declareBlockers', playerBattlefield: [attacking(card('player', 'b1', 'Grizzly Bears'))] });
    expect(aiHasResponseWindow(viewFor(s, 'ai'))).toBe(true);
    expect(aiHasResponseWindow(viewFor(twoSeats({ activePlayer: 'ai', currentPhase: 'declareAttackers', aiBattlefield: [attacking(card('ai', 'b1', 'Bear'))] }), 'ai'))).toBe(false);
    expect(aiHasResponseWindow(viewFor(twoSeats({ currentPhase: 'end' }), 'ai'))).toBe(true);
  });
});

describe('3A — the idle declaration window (rule 10a, the three-seat combat fixture)', () => {
  const view = (over = {}) => ({ currentPhase: 'declareAttackers', activePlayer: 'ai', attackersDeclared: true, stack: [], ...over });
  it('an AI seat with the declaration made and nothing deciding, executing or parked holds an ordinary window', () => {
    expect(idleDeclarationWindow(view())).toBe(true);
    expect(idleDeclarationWindow(view(), { thinking: false, executing: false, queued: 0 })).toBe(true);
  });
  it('while a queue is running, parked or a decision is in flight the queue owns the step', () => {
    expect(idleDeclarationWindow(view(), { executing: true })).toBe(false);
    expect(idleDeclarationWindow(view(), { thinking: true })).toBe(false);
    expect(idleDeclarationWindow(view(), { queued: 2 })).toBe(false);
  });
  it('never before the declaration, never with a stack, never in another step, never on another seat’s turn', () => {
    expect(idleDeclarationWindow(view({ attackersDeclared: false }))).toBe(false);
    expect(idleDeclarationWindow(view({ stack: [{ instanceId: 'x' }] }))).toBe(false);
    expect(idleDeclarationWindow(view({ currentPhase: 'declareBlockers' }))).toBe(false);
    expect(idleDeclarationWindow(view({ activePlayer: 'player' }))).toBe(false);
    expect(idleDeclarationWindow(null)).toBe(false);
  });
});

describe('3A — rule 11 for a pass and a step timer', () => {
  it('a pass is applied only to the table it was decided on', () => {
    const live = fourSeats({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'draw', passedInSuccession: 0 });
    expect(passIsStale(live, live, 'ai2')).toBe(false);
    expect(passIsStale({ ...live }, live, 'ai2')).toBe(false);
    // the passive-step timer moved the game to main1 (priority re-granted to ai2, count reset): the draw-step pass is stale
    expect(passIsStale({ ...live, currentPhase: 'main1' }, live, 'ai2')).toBe(true);
    expect(passIsStale({ ...live, priorityPlayer: 'ai3' }, live, 'ai2')).toBe(true);
    expect(passIsStale({ ...live, passedInSuccession: 1 }, live, 'ai2')).toBe(true);
    expect(passIsStale({ ...live, stack: [{ instanceId: 'x' }] }, live, 'ai2')).toBe(true);
    expect(passIsStale({ ...live, turnNumber: 5 }, live, 'ai2')).toBe(true);
    expect(passIsStale({ ...live, activePlayer: 'ai3' }, live, 'ai2')).toBe(true);
    expect(passIsStale(null, live, 'ai2')).toBe(true);
  });
  it('two seats: the same pass on the same table is never stale', () => {
    const live = twoSeats({ priorityPlayer: 'ai', passedInSuccession: 1, currentPhase: 'main2' });
    expect(passIsStale(live, live, 'ai')).toBe(false);
    expect(passIsStale(live, live, 'player')).toBe(true);
  });
  it('a step advance is applied only to the step it was armed for', () => {
    const s = fourSeats({ activePlayer: 'ai2', currentPhase: 'upkeep', turnNumber: 6 });
    const armed = stepArmedOn(s);
    expect(armed).toEqual({ currentPhase: 'upkeep', turnNumber: 6, activePlayer: 'ai2' });
    expect(stepStillArmed(s, armed)).toBe(true);
    expect(stepStillArmed({ ...s, currentPhase: 'draw' }, armed)).toBe(false);
    expect(stepStillArmed({ ...s, turnNumber: 7 }, armed)).toBe(false);
    expect(stepStillArmed({ ...s, activePlayer: 'ai3' }, armed)).toBe(false);
    expect(stepStillArmed({ ...s, stack: [{ instanceId: 'x' }] }, armed)).toBe(false);
    expect(stepStillArmed(s, null)).toBe(false);
    expect(stepArmedOn(null)).toBeNull();
  });
});

describe('3A — the response policy (§8.5) and the turn seat (§8.3)', () => {
  // 0.51.0 — the model default is 'llm-relevant' (the model only in windows
  // that concern the seat); a stored 'llm' still asks in every window.
  it("'llm-relevant' at two live seats, 'practice-for-responses' at more, the stored setting first", () => {
    expect(responsePolicyFor(twoSeats(), null)).toBe('llm-relevant');
    expect(responsePolicyFor(fourSeats(), null)).toBe('practice-for-responses');
    expect(responsePolicyFor(eliminated(eliminated(fourSeats(), 'ai2'), 'ai3'), null)).toBe('llm-relevant');
    expect(responsePolicyFor(fourSeats(), { responsePolicy: 'llm' })).toBe('llm');
    expect(responsePolicyFor(twoSeats(), { responsePolicy: 'llm' })).toBe('llm');
    expect(responsePolicyFor(fourSeats(), { responsePolicy: 'llm-relevant' })).toBe('llm-relevant');
    expect(responsePolicyFor(twoSeats(), { responsePolicy: 'practice-for-responses' })).toBe('practice-for-responses');
  });
  it('the turn seat is the active AI still in the game; a departed active seat owes nothing; a human owns nothing here', () => {
    expect(turnSeatOf(fourSeats({ activePlayer: 'ai2' }))).toBe('ai2');
    expect(turnSeatOf(eliminated(fourSeats({ activePlayer: 'ai3' }), 'ai3'))).toBeNull();
    expect(turnSeatOf(fourSeats({ activePlayer: 'player' }))).toBeNull();
    expect(turnSeatOf(aiPlayed(fourSeats({ activePlayer: 'player' })))).toBe('player');
    expect(turnSeatOf(null)).toBeNull();
  });
  it('two seats: the opponent on its turn, the AI-played player on the player’s, else nobody', () => {
    expect(turnSeatOf(twoSeats({ activePlayer: 'ai' }))).toBe('ai');
    expect(turnSeatOf(twoSeats({ activePlayer: 'player' }))).toBeNull();
    expect(turnSeatOf(aiPlayed(twoSeats({ activePlayer: 'player' })))).toBe('player');
  });
});

describe('3A — the blocks window per attacked seat (CR 509.1a, §0.4 R16)', () => {
  const podCombat = (over = {}) => aiPlayed(fourSeats({
    currentPhase: 'declareBlockers', attackersDeclared: true,
    playerBattlefield: [attacking(card('player', 'b1', 'Grizzly Bears'), 'ai2'), attacking(card('player', 'b2', 'Yavimaya Elder'), 'ai')],
    aiBattlefield: [card('ai', 'd1', 'Deathrite Shaman')],
    ai2Battlefield: [card('ai2', 'w1', 'Wall of Omens')],
    ...over
  }));
  it('the attacked seats in APNAP order, one window each; the timer resolves when no live human is involved', () => {
    const w = blockWindowOf(podCombat());
    expect(w.attackerSeat).toBe('player');
    expect(w.attacked).toEqual(['ai', 'ai2']);
    expect(w.pendingSeat).toBe('ai');
    expect(w.humanInvolved).toBe(false);
    expect(blockWindowOf(podCombat({ blocksDeclaredBy: { ai: true } })).pendingSeat).toBe('ai2');
    const done = blockWindowOf(podCombat({ blocksDeclaredBy: { ai: true, ai2: true }, blocksDeclared: true }));
    expect(done.pendingSeat).toBeNull();
    expect(done.humanInvolved).toBe(false);
  });
  it('a human attacker or a human attacked seat keeps the Resolve button; a departed human does not', () => {
    const humanAttacks = fourSeats(podCombat());   // the player record is human again
    expect(blockWindowOf({ ...humanAttacks, seats: fourSeats().seats }).humanInvolved).toBe(true);
    const aiAttacksHuman = fourSeats({
      activePlayer: 'ai2', currentPhase: 'declareBlockers', attackersDeclared: true,
      ai2Battlefield: [attacking(card('ai2', 'b1', 'Bear'), 'player'), attacking(card('ai2', 'b2', 'Bear'), 'ai3')]
    });
    const w = blockWindowOf(aiAttacksHuman);
    expect(w.attacked).toEqual(['ai3', 'player']);
    expect(w.pendingSeat).toBe('ai3');
    expect(w.humanInvolved).toBe(true);
    expect(blockWindowOf({ ...aiAttacksHuman, blocksDeclaredBy: { ai3: true } }).pendingSeat).toBe('player');
    expect(blockWindowOf(eliminated(aiAttacksHuman, 'player')).attacked).toEqual(['ai3']);
    expect(blockWindowOf(eliminated(aiAttacksHuman, 'player')).humanInvolved).toBe(false);
  });
  it('two seats: the one other seat blocks when something attacks, the human at its own buttons', () => {
    const humanAttacks = twoSeats({ currentPhase: 'declareBlockers', attackersDeclared: true, playerBattlefield: [attacking(card('player', 'b1', 'Bear'))] });
    expect(blockWindowOf(humanAttacks)).toEqual({ attackerSeat: 'player', attacked: ['ai'], pendingSeat: 'ai', humanInvolved: true });
    expect(blockWindowOf({ ...humanAttacks, blocksDeclared: true }).pendingSeat).toBeNull();
    const aiAttacks = twoSeats({ activePlayer: 'ai', currentPhase: 'declareBlockers', attackersDeclared: true, aiBattlefield: [attacking(card('ai', 'b1', 'Bear'))] });
    expect(blockWindowOf(aiAttacks)).toEqual({ attackerSeat: 'ai', attacked: ['player'], pendingSeat: 'player', humanInvolved: true });
    const both = blockWindowOf(aiPlayed(aiAttacks));
    expect(both.pendingSeat).toBe('player');
    expect(both.humanInvolved).toBe(false);
  });
});

describe('3A — the pod mulligan (CR 103.5, §0.4 R11)', () => {
  const deciding = (s, ...seats) => {
    const next = { ...s, mulliganPhase: true };
    for (const seat of seats) next[`${seat}MulliganState`] = 'deciding';
    return next;
  };
  it('the AI seats decide in turn order from the first seat; the human is skipped; the phase ends when every live seat kept', () => {
    const all = deciding(fourSeats(), ...SEATS);
    expect(mulliganSeatOf(all)).toBe('ai');
    expect(mulliganSeatOf({ ...all, aiMulliganState: 'kept' })).toBe('ai2');
    expect(mulliganSeatOf({ ...all, aiMulliganState: 'kept', ai2MulliganState: 'kept' })).toBe('ai3');
    const aisKept = { ...all, aiMulliganState: 'kept', ai2MulliganState: 'kept', ai3MulliganState: 'kept' };
    expect(mulliganSeatOf(aisKept)).toBeNull();
    expect(mulliganComplete(aisKept)).toBe(false);
    expect(mulliganComplete({ ...aisKept, playerMulliganState: 'kept' })).toBe(true);
    expect(mulliganComplete({ ...aisKept, playerMulliganState: 'putting_back' })).toBe(false);
  });
  it('a rotated table starts at turnOrder[0]; an AI-played player chair decides too; the phase over means nobody', () => {
    const rotated = deciding(fourSeats({ turnOrder: ['ai2', 'ai3', 'player', 'ai'], activePlayer: 'ai2' }), ...SEATS);
    expect(mulliganSeatOf(rotated)).toBe('ai2');
    expect(mulliganSeatOf(aiPlayed({ ...rotated, ai2MulliganState: 'kept', ai3MulliganState: 'kept' }))).toBe('player');
    expect(mulliganSeatOf({ ...rotated, mulliganPhase: null })).toBeNull();
    expect(mulliganSeatOf(null)).toBeNull();
  });
  it("the human's Confirm Keep ends the phase only when the OTHER AI seats have kept too (the pod deadlock)", () => {
    const humanKept = { ...deciding(fourSeats(), 'ai2'), aiMulliganState: 'kept', playerMulliganState: 'kept' };
    expect(mulliganComplete(humanKept)).toBe(false);       // ai2 is still deciding: it must not be left with mulliganPhase null
    expect(mulliganSeatOf(humanKept)).toBe('ai2');
    expect(mulliganComplete({ ...humanKept, ai2MulliganState: 'kept' })).toBe(true);
    expect(mulliganComplete(eliminated(humanKept, 'ai2'))).toBe(true);   // a departed seat does not hold the table
  });
  it('two seats: the opponent decides, then the phase ends when the player has kept — the two 0.8.0 checks', () => {
    const s = deciding(twoSeats(), 'player', 'ai');
    expect(mulliganSeatOf(s)).toBe('ai');
    expect(mulliganSeatOf({ ...s, aiMulliganState: 'kept' })).toBeNull();
    expect(mulliganSeatOf(aiPlayed({ ...s, aiMulliganState: 'kept' }))).toBe('player');
    // the AI step's old check: `updated.playerMulliganState === 'kept'` once ai kept
    expect(mulliganComplete({ ...s, aiMulliganState: 'kept' })).toBe(false);
    expect(mulliganComplete({ ...s, aiMulliganState: 'kept', playerMulliganState: 'kept' })).toBe(true);
    // the human's old check: `updated.aiMulliganState === 'kept'` once the player kept
    expect(mulliganComplete({ ...s, playerMulliganState: 'kept' })).toBe(false);
  });
  it('the first mulligan is free in a multiplayer game and costs a card in a two-player one (CR 103.5c)', () => {
    expect([0, 1, 2, 3].map(n => mulliganBottomCount(fourSeats(), n))).toEqual([0, 0, 1, 2]);
    expect([0, 1, 2, 3].map(n => mulliganBottomCount(twoSeats({ twoPlayerOpening: true }), n))).toEqual([0, 1, 2, 3]);
    // A two-seat state that is not a match this version dealt keeps its rule,
    // and so does a pod with two players left.
    expect([0, 1, 2, 3].map(n => mulliganBottomCount(twoSeats(), n))).toEqual([0, 0, 1, 2]);
    expect(mulliganBottomCount(eliminated(eliminated(fourSeats(), 'ai2'), 'ai3'), 2)).toBe(1);
  });
  it('never asks for more cards than the seven there are, so a hand can always be confirmed', () => {
    expect([7, 8, 9, 12].map(n => mulliganBottomCount(fourSeats(), n))).toEqual([6, 7, 7, 7]);
    expect([7, 8, 12].map(n => mulliganBottomCount(twoSeats({ twoPlayerOpening: true }), n))).toEqual([7, 7, 7]);
  });
});

describe('3A — the auto-answer’s addressee (§8.3)', () => {
  it('a component prompt is the human chair’s; a state-carried request names its seat', () => {
    expect(openPromptOf(fourSeats(), { componentPromptOpen: true })).toEqual({ key: 'component', request: null, addressee: 'player' });
    const discard = openPromptOf(fourSeats({ pendingDiscardRequest: { side: 'ai2', count: 1 } }));
    expect(discard.key).toBe('pendingDiscardRequest');
    expect(discard.addressee).toBe('ai2');
    expect(openPromptOf(fourSeats({ pendingLandRequests: [{ type: 'shockChoice', controller: 'ai3' }] })).addressee).toBe('ai3');
    expect(openPromptOf(fourSeats({ pendingKeepSacrifice: { sourceCardName: 'Fleshbag Marauder', sacrifice: 1, audience: 'ai' } })).addressee).toBe('ai');
    expect(openPromptOf(fourSeats({ pendingPlayerChoice: { type: 'choosePlayer', who: 'player', among: ['ai', 'ai2'] } })).addressee).toBe('player');
    expect(openPromptOf(fourSeats())).toBeNull();
    expect(openPromptOf(null)).toBeNull();
  });
  it('the answerer’s own order decides which open request is taken first', () => {
    const both = fourSeats({ pendingDiscardRequest: { side: 'ai2', count: 1 }, pendingKeepSacrifice: { sourceCardName: 'x', sacrifice: 1 } });
    expect(openPromptOf(both).key).toBe('pendingKeepSacrifice');
    expect(openPromptOf(both).addressee).toBe('player');
    expect(openPromptOf(both, { componentPromptOpen: true }).key).toBe('component');
  });
  it('two seats: every request today is the player chair’s', () => {
    for (const key of ['pendingDiscardRequest', 'pendingLookRequest', 'pendingKeepSacrifice', 'pendingCardPick']) {
      expect(openPromptOf(twoSeats({ [key]: { count: 1 } })).addressee).toBe('player');
    }
    expect(openPromptOf(twoSeats({ pendingTaxRequests: [{ type: 'taxChoice', listenerController: 'ai', cost: '{1}' }] })).addressee).toBe('player');
  });
});

describe('3A — the queue’s seat tag (§8.3): a parked queue resumes for the seat that queued it', () => {
  const land = (seat, id) => card(seat, id, 'Swamp', { typeLine: 'Basic Land — Swamp', power: undefined, toughness: undefined, rulesText: '({T}: Add {B}.)' });
  /** The component's resume, on applied state: the remainder's seat from its tag, the entry applied on that seat's view. */
  const resumeOn = (state, remainder, fallback = 'ai') => {
    const seat = queueSeatOf(remainder, fallback);
    return { seat, state: chairUpdate(state, seat, 'ai', view => applyAiAction(view, untagAction(remainder[0]), { tokensData: {} }).state) };
  };
  // The actor decides on the seat's VIEW, so its ids are the view's: ai2's
  // `ai2_h1` is `ai_h1` there (the transposition rewrites id prefixes too) —
  // which is exactly why a remainder resumed on the wrong view plays the
  // wrong seat's card.
  it("ai2's queue is tagged ai2; its parked remainder resumes on ai2's view and the land lands on ai2's field", () => {
    const s = fourSeats({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Hand: [land('ai2', 'h1')], aiHand: [land('ai', 'h1')], landsPlayedThisTurn: 0 });
    const queue = tagQueue([{ type: 'PASS_PHASE' }, { type: 'PLAY_LAND', cardId: 'ai_h1' }], 'ai2');
    expect(queue.map(a => a[QUEUE_SEAT_TAG])).toEqual(['ai2', 'ai2']);
    const remainder = queue.slice(1);                       // parked after the first entry, as `setAiActionQueue(currentQueue.slice(index))` does
    const { seat, state: next } = resumeOn(s, remainder);
    expect(seat).toBe('ai2');
    expect(next.ai2Battlefield.map(c => c.instanceId)).toEqual(['ai2_h1']);
    expect(next.ai2Hand).toEqual([]);
    expect(next.aiBattlefield).toEqual([]);
    expect(next.aiHand.map(c => c.instanceId)).toEqual(['ai_h1']);
    expect(next.playerBattlefield).toEqual([]);
    expect(next.logHistory).toEqual(['AI2 plays land: "Swamp".']);
    // the misroute the tag closes: the same remainder resumed for the DEFAULT
    // seat is now also rejected by the land timing guard.
    const wrong = chairUpdate(s, 'ai', 'ai', view => applyAiAction(view, untagAction(remainder[0]), { tokensData: {} }).state);
    expect(wrong.aiBattlefield).toEqual([]);
    expect(wrong.aiHand.map(c => c.instanceId)).toEqual(['ai_h1']);
    expect(wrong.ai2Battlefield).toEqual([]);
    expect(wrong.ai2Hand.map(c => c.instanceId)).toEqual(['ai2_h1']);
  });
  it('the tag is stripped before the validator: untagAction hands back the model’s action exactly; the untagged reference is kept', () => {
    const action = { type: 'CAST_SPELL', cardId: 'ai3_h2', targets: [{ id: 'player_b1' }] };
    const [tagged] = tagQueue([action], 'ai3');
    expect(tagged).not.toBe(action);
    expect(untagAction(tagged)).toEqual(action);
    expect(untagAction(action)).toBe(action);
    expect(untagAction(null)).toBeNull();
    expect(untagAction('PASS')).toBe('PASS');
    // an entry already tagged for the seat is kept by reference; a foreign value is left alone
    expect(tagQueue([tagged], 'ai3')[0]).toBe(tagged);
    expect(tagQueue([null, 'x'], 'ai3')).toEqual([null, 'x']);
    expect(tagQueue(null, 'ai3')).toEqual([]);
  });
  it('the seat is read from the first tagged entry; a label or an untagged queue falls back to the ref', () => {
    expect(queueSeatOf(tagQueue([{ type: 'PASS_PHASE' }], 'ai3'), 'ai')).toBe('ai3');
    expect(queueSeatOf([{ type: 'PASS_PHASE' }], 'ai2')).toBe('ai2');
    expect(queueSeatOf([], 'player')).toBe('player');
    expect(queueSeatOf(null)).toBe('ai');
    expect(queueSeatOf([{ type: 'PASS_PHASE', [QUEUE_SEAT_TAG]: 'AI2' }], 'ai')).toBe('ai');   // a log label is not a seat
  });
  it("two seats: the AI-played player's remainder resumes for player and its land lands on the player's field; the opponent's for ai", () => {
    const s = aiPlayed(twoSeats({ playerHand: [land('player', 'h1')], landsPlayedThisTurn: 0 }));
    // the 0.8.0 mirror: the player's `player_h1` is `ai_h1` in its view
    const { seat, state: next } = resumeOn(s, tagQueue([{ type: 'PLAY_LAND', cardId: 'ai_h1' }], 'player'));
    expect(seat).toBe('player');
    expect(next.playerBattlefield.map(c => c.instanceId)).toEqual(['player_h1']);
    expect(next.aiBattlefield).toEqual([]);
    expect(next.logHistory).toEqual(['PLAYER plays land: "Swamp".']);
    const opp = twoSeats({ activePlayer: 'ai', priorityPlayer: 'ai', aiHand: [land('ai', 'h1')], landsPlayedThisTurn: 0 });
    const own = resumeOn(opp, tagQueue([{ type: 'PLAY_LAND', cardId: 'ai_h1' }], 'ai'));
    expect(own.seat).toBe('ai');
    expect(own.state.aiBattlefield.map(c => c.instanceId)).toEqual(['ai_h1']);
  });
});

describe('3A — the lens refuses the tax and the ward for any seat but the player’s chair', () => {
  const tax = (side) => ({ type: 'taxChoice', side, cardName: 'Rhystic Study', listenerController: 'ai', cost: { generic: 1 } });
  const ward = (who) => ({ who, cardName: 'Toski', cost: { generic: 2 }, sourceName: 'Swords', targetSide: 'ai' });
  it('the two slots whose handlers read the real table are the refused ones — and only those', () => {
    expect([...LENS_REFUSED_SLOTS]).toEqual(['pendingTaxRequests', 'pendingWardRequests']);
    expect(PENDING_REQUEST_SLOTS.map(s => s.key)).toEqual(expect.arrayContaining([...LENS_REFUSED_SLOTS]));
  });
  it('a tax or a ward addressed to ai2 is left open and named as refused; a discard addressed to ai2 is answered through the lens', () => {
    expect(answeringSeatOf(fourSeats({ pendingTaxRequests: [tax('ai2')] }))).toEqual({ seat: null, key: 'pendingTaxRequests', refused: 'ai2' });
    expect(answeringSeatOf(fourSeats({ pendingWardRequests: [ward('ai3')] }))).toEqual({ seat: null, key: 'pendingWardRequests', refused: 'ai3' });
    expect(answeringSeatOf(fourSeats({ pendingDiscardRequest: { side: 'ai2', count: 1 } }))).toEqual({ seat: 'ai2', key: 'pendingDiscardRequest', refused: null });
    expect(answeringSeatOf(fourSeats({ pendingPlayerChoice: { type: 'choosePlayer', who: 'ai3', among: ['ai', 'ai2'] } }))).toEqual({ seat: 'ai3', key: 'pendingPlayerChoice', refused: null });
  });
  it('the AI-played player chair answers its own tax on the real table; a human chair answers nothing; a departed seat answers nothing', () => {
    expect(answeringSeatOf(aiPlayed(fourSeats({ pendingTaxRequests: [tax('player')] })))).toEqual({ seat: 'player', key: 'pendingTaxRequests', refused: null });
    expect(answeringSeatOf(fourSeats({ pendingTaxRequests: [tax('player')] }))).toBeNull();
    expect(answeringSeatOf(fourSeats({ pendingDiscardRequest: { side: 'player', count: 1 } }))).toBeNull();
    expect(answeringSeatOf(eliminated(fourSeats({ pendingDiscardRequest: { side: 'ai2', count: 1 } }), 'ai2'))).toBeNull();
    expect(answeringSeatOf(fourSeats())).toBeNull();
    expect(answeringSeatOf(null)).toBeNull();
    // a component prompt is the player chair's: answered only when an AI plays it
    expect(answeringSeatOf(aiPlayed(fourSeats()), { componentPromptOpen: true })).toEqual({ seat: 'player', key: 'component', refused: null });
    expect(answeringSeatOf(fourSeats(), { componentPromptOpen: true })).toBeNull();
  });
  it('two seats: every request today reaches the AI-played player chair as before, the tax and the ward included', () => {
    for (const key of ['pendingDiscardRequest', 'pendingLookRequest', 'pendingKeepSacrifice', 'pendingCardPick']) {
      expect(answeringSeatOf(aiPlayed(twoSeats({ [key]: { count: 1 } })))?.seat).toBe('player');
      expect(answeringSeatOf(twoSeats({ [key]: { count: 1 } }))).toBeNull();
    }
    expect(answeringSeatOf(aiPlayed(twoSeats({ pendingTaxRequests: [tax(undefined)] })))).toEqual({ seat: 'player', key: 'pendingTaxRequests', refused: null });
    expect(answeringSeatOf(aiPlayed(twoSeats({ pendingWardRequests: [ward(undefined)] })))).toEqual({ seat: 'player', key: 'pendingWardRequests', refused: null });
  });
});

// ─── Wave-4 fix pass — the adversarial review of 3A (d9f862d) ───────────────
//
// Four of the reviewer's findings are decisions that can be stated purely, so
// they are pinned here rather than described in a comment: what the one slot
// list now pauses the table for (problem 4), what a refused lens COSTS
// (problem 5), who owns which entries of the one shared queue (problem 2),
// and how often a stop counts (problem 7). Every case has its two-seat
// regression beside it.

describe('wave-4 fix pass (problem 4) — the one slot list pauses the loop for four slots the five hand-written checks never saw', () => {
  // `pendingDecisionOf` reads `hasPendingSlot`, so the loop, the phase
  // automation, the blocks window, the pass and the autosave all wait on
  // these. It is an UNDECLARED two-player change in 3A and it is kept
  // deliberately: before it, the AI's spell could resolve out from under an
  // unanswered Rhystic Study tax.
  const NEWLY_GATED = {
    pendingAsEntersChoice: { seat: 'player', card: { name: 'Sunhome Stalwart' }, options: ['a', 'b'] },
    pendingPlayerChoice: { type: 'choosePlayer', who: 'player', among: ['ai', 'ai2'] },
    pendingTaxRequests: [{ type: 'taxChoice', side: 'player', cost: { generic: 1 } }],
    pendingWardRequests: [{ who: 'player', cost: { generic: 2 } }]
  };
  it('each of the four pauses the table at four seats and at two, and an empty table pauses for none', () => {
    for (const [key, value] of Object.entries(NEWLY_GATED)) {
      expect(hasPendingSlot(fourSeats({ [key]: value })), key).toBe(true);
      expect(hasPendingSlot(twoSeats({ [key]: value })), `two seats: ${key}`).toBe(true);
    }
    expect(hasPendingSlot(fourSeats())).toBe(false);
    expect(hasPendingSlot(twoSeats())).toBe(false);
    // the five 3A replaced still pause, at both table sizes
    for (const key of ['pendingDiscardRequest', 'pendingLookRequest', 'pendingKeepSacrifice', 'pendingCardPick']) {
      expect(hasPendingSlot(fourSeats({ [key]: { count: 1 } })), key).toBe(true);
      expect(hasPendingSlot(twoSeats({ [key]: { count: 1 } })), `two seats: ${key}`).toBe(true);
    }
    expect(hasPendingSlot(twoSeats({ pendingLandRequests: [{ side: 'player' }] }))).toBe(true);
  });
  it('an empty list value is not a pending decision (a cleared slot must not stop the table)', () => {
    expect(hasPendingSlot(fourSeats({ pendingTaxRequests: [], pendingWardRequests: [], pendingLandRequests: [] }))).toBe(false);
    expect(hasPendingSlot(twoSeats({ pendingTaxRequests: [] }))).toBe(false);
  });
});

describe('wave-4 fix pass (problem 5) — a refused lens does not leave a request open, it STOPS THE TABLE', () => {
  const tax2 = (side) => ({ type: 'taxChoice', side, cardName: 'Rhystic Study', cost: { generic: 1 } });
  it('the same state is BOTH unanswerable and pending: nothing clears it, so the loop never runs again', () => {
    // the two halves the reviewer measured, in one assertion — this is the
    // price of `LENS_REFUSED_SLOTS`, and the reason the list may not grow
    // until the tax and the ward solve their payment inside the update (5A).
    const stuck = fourSeats({ pendingTaxRequests: [tax2('ai2')] });
    expect(answeringSeatOf(stuck)).toEqual({ seat: null, key: 'pendingTaxRequests', refused: 'ai2' });
    expect(hasPendingSlot(stuck)).toBe(true);
  });
  it('a refused slot MASKS every later slot in the answer order — the discard behind it is never answered either', () => {
    const masked = fourSeats({
      pendingTaxRequests: [tax2('ai2')],
      pendingDiscardRequest: { side: 'ai3', count: 1 }
    });
    expect(ANSWER_SLOT_ORDER.indexOf('pendingDiscardRequest')).toBeLessThan(ANSWER_SLOT_ORDER.indexOf('pendingTaxRequests'));
    // the discard sorts EARLIER, so it is answered first and the tax is only
    // reached once the discard is gone — the mask is the other order:
    expect(answeringSeatOf(masked)).toEqual({ seat: 'ai3', key: 'pendingDiscardRequest', refused: null });
    const behind = fourSeats({
      pendingKeepSacrifice: null,
      pendingTaxRequests: [tax2('ai2')],
      pendingWardRequests: [{ who: 'ai3', cost: { generic: 2 } }]
    });
    expect(answeringSeatOf(behind)).toEqual({ seat: null, key: 'pendingTaxRequests', refused: 'ai2' });   // the ward behind it is never reached
  });
  it('two seats: unreachable — the only chair a tax or a ward is raised for is the human one, and an AI in it answers on the real table', () => {
    expect(answeringSeatOf(aiPlayed(twoSeats({ pendingTaxRequests: [tax2('player')] })))).toEqual({ seat: 'player', key: 'pendingTaxRequests', refused: null });
    expect(answeringSeatOf(twoSeats({ pendingTaxRequests: [tax2('player')] }))).toBeNull();
  });
});

describe('wave-4 fix pass (problem 2) — one queue, N seats, and a run consumes only what it OWNS', () => {
  const q = (seat, ...types) => tagQueue(types.map(type => ({ type })), seat);
  it('four seats: ai3 running its own list may not destroy ai2’s parked remainder', () => {
    const mine = q('ai3', 'CAST_SPELL');
    const mixed = [...q('ai2', 'PLAY_LAND', 'CAST_SPELL'), ...mine];
    expect(queueForSeat(mixed, 'ai3').map(a => a[QUEUE_SEAT_TAG])).toEqual(['ai3']);
    expect(queueWithoutSeat(mixed, 'ai3').map(a => a[QUEUE_SEAT_TAG])).toEqual(['ai2', 'ai2']);
    // ai3's run ends leaving nothing of its own: ai2's two entries survive,
    // in order, and `queueSeatOf` now names ai2 — so the resume is ai2's.
    const left = parkedQueue(mixed, mine);
    expect(left).toEqual(q('ai2', 'PLAY_LAND', 'CAST_SPELL'));
    expect(queueSeatOf(left, 'ai')).toBe('ai2');
    // ai3 parks its own remainder instead: its own work comes FIRST, so it
    // resumes first and ai2 waits its turn.
    const parked = parkedQueue(mixed, mine, mine);
    expect(parked.map(a => a[QUEUE_SEAT_TAG])).toEqual(['ai3', 'ai2', 'ai2']);
    expect(queueSeatOf(parked, 'ai')).toBe('ai3');
  });
  it('an UNTAGGED entry belongs to whoever is running (the pre-tag shape), and a foreign tag is never consumed', () => {
    const legacy = [{ type: 'PLAY_LAND' }, ...q('ai2', 'CAST_SPELL')];
    expect(queueForSeat(legacy, 'ai')).toEqual([{ type: 'PLAY_LAND' }]);
    expect(queueWithoutSeat(legacy, 'ai')).toEqual(q('ai2', 'CAST_SPELL'));
    expect(queueForSeat(null, 'ai')).toEqual([]);
    expect(queueWithoutSeat(undefined, 'ai')).toEqual([]);
    expect(parkedQueue(null, [])).toEqual([]);
  });
  // TRIAGE PASS, 0.9.2 — WHY THE COMPONENT FILTERS A MODEL'S LIST BEFORE THE
  // QUEUE SEES IT (reported by the wave-3 review of `5bb24cc`, P5). A falsy
  // entry has no tag and cannot be given one, so the two halves of ownership
  // both read it wrong: `queueForSeat` treats an untagged entry as the
  // running seat's — correct for the pre-tag shape, wrong for a null, which
  // EVERY seat then claims — and `parkedQueue` removes by `Set` membership,
  // and every null is the same member. So one seat's park deletes another
  // seat's null along with its own. The fix is at the source (`Tabletop.jsx`
  // filters both AI paths now, pinned in `triage-two-seat-source`); this is
  // the reason it has to be there rather than here — an entry with no
  // identity cannot be owned, and inventing an owner for it downstream would
  // only move the guess.
  it('a falsy entry is claimed by every seat and shared by every Set — which is why it never reaches the queue', () => {
    const mine = tagQueue([null, { type: 'CAST_SPELL' }], 'ai2');
    const theirs = tagQueue([null], 'ai3');
    const queue = [...mine, ...theirs];
    expect(tagQueue([null], 'ai2')).toEqual([null]);            // no tag can ride it
    expect(queueForSeat(queue, 'ai2')).toHaveLength(3);         // …so ai2 claims ai3's too
    expect(queueForSeat(queue, 'ai3')).toHaveLength(2);
    expect(parkedQueue(queue, mine)).toEqual([]);               // …and takes it on the way out
  });
});

// ─── The second fix pass (adversarial review of the first) ──────────────────

describe('second fix pass (problem 1) — ownership is the RUN’s list, not the TAG: a seat’s two runs share the queue', () => {
  const q = (seat, ...types) => tagQueue(types.map(type => ({ type })), seat);
  it('two seats: a response run may not consume the SAME seat’s parked turn queue', () => {
    // The first fix pass wrote "at two seats there is only ever one seat's
    // work in the queue"; its own problem-2 paragraph says the opposite, and
    // both miss the sharper case — the destroyer and the destroyed are the
    // same seat. `ai` parks its turn remainder on a busy stack, the human's
    // chair responds so the top of the stack is not `ai`'s, the loop opens
    // `ai`'s response window (it never gates on `isAiExecuting`), and that
    // fresh list runs to completion. `parkQueueFor('ai')` used to mean
    // "everything of mine is done".
    const parkedTurn = q('ai', 'CAST_SPELL', 'ATTACK', 'PASS_PHASE');
    const response = q('ai', 'CAST_SPELL');                      // a fresh model list, in no queue
    expect(parkedQueue(parkedTurn, response)).toEqual(parkedTurn);          // the response run ends: the turn queue stands
    expect(parkedQueue(parkedTurn, parkedTurn)).toEqual([]);                // the turn run itself ends: it consumed its own list
    expect(parkedQueue(parkedTurn, parkedTurn, parkedTurn.slice(1))).toEqual(parkedTurn.slice(1));  // …or parks its tail
    // a response run that parks its own remainder puts it in FRONT of the
    // turn queue, and the next resume runs both, in that order
    const parked = parkedQueue(parkedTurn, response, response);
    expect(parked).toEqual([...response, ...parkedTurn]);
    expect(queueForSeat(parked, 'ai')).toEqual(parked);
    // the AI-played player chair, the other two-seat owner, is untouched either way
    const mine = q('player', 'PLAY_LAND');
    expect(parkedQueue([...mine, ...parkedTurn], response)).toEqual([...mine, ...parkedTurn]);
    expect(parkedQueue([...mine, ...parkedTurn], parkedTurn)).toEqual(mine);
  });
  it('four seats: ai2’s response run leaves ai2’s parked turn AND ai3’s parked remainder alone', () => {
    const turn = q('ai2', 'CAST_SPELL', 'PASS_PHASE');
    const theirs = q('ai3', 'PLAY_LAND');
    const queue = [...turn, ...theirs];
    const response = q('ai2', 'CAST_SPELL');
    expect(parkedQueue(queue, response)).toEqual(queue);
    expect(parkedQueue(queue, response, response)).toEqual([...response, ...turn, ...theirs]);
    // and ai2's own turn run still consumes exactly its own list
    expect(parkedQueue(queue, turn)).toEqual(theirs);
    expect(parkedQueue(queue, turn, turn.slice(1))).toEqual([...turn.slice(1), ...theirs]);
  });
  it('identity, not equality: two entries that look alike are two entries', () => {
    const a = q('ai', 'PLAY_LAND');
    const twin = q('ai', 'PLAY_LAND');            // deep-equal, different objects
    expect(twin).toEqual(a);
    expect(parkedQueue(a, twin)).toEqual(a);      // the twin's run owns nothing of `a`
    expect(parkedQueue(a, a)).toEqual([]);
  });
  it('adoptUntagged makes the resume’s split identity-exact, and is a no-op on a tagged queue', () => {
    const tagged = q('ai2', 'PLAY_LAND', 'CAST_SPELL');
    expect(adoptUntagged(tagged, 'ai2')).toBe(tagged);                     // same array back
    const legacy = [{ type: 'PLAY_LAND' }, ...q('ai3', 'CAST_SPELL')];
    const shared = adoptUntagged(legacy, 'ai');
    expect(shared.map(a => a[QUEUE_SEAT_TAG])).toEqual(['ai', 'ai3']);
    expect(shared[1]).toBe(legacy[1]);                                     // a tagged entry is not copied
    // the whole point: what the run is handed IS what the queue holds, so
    // the run's completion actually empties it (before, tagQueue copied the
    // untagged entry and the original was never consumed — the resume gate
    // would arm itself on it forever).
    const mine = tagQueue(queueForSeat(shared, 'ai'), 'ai');
    expect(mine[0]).toBe(shared[0]);
    expect(parkedQueue(shared, mine)).toEqual(q('ai3', 'CAST_SPELL'));
    expect(adoptUntagged(null, 'ai')).toEqual([]);
  });
  it('two seats: a plain turn queue behaves exactly as before — park the tail, finish, empty', () => {
    const own = q('ai', 'PLAY_LAND', 'CAST_SPELL', 'PASS_PHASE');
    expect(adoptUntagged(own, 'ai')).toBe(own);
    expect(queueForSeat(own, 'ai')).toEqual(own);
    expect(parkedQueue(own, own, own.slice(1))).toEqual(own.slice(1));
    expect(parkedQueue(own, own)).toEqual([]);
    const mine = q('player', 'PLAY_LAND');
    expect(parkedQueue(mine, mine)).toEqual([]);
  });
});

describe('second fix pass (problem 2) — the elimination flush reads EVERY tag, not the first', () => {
  const q = (seat, ...types) => tagQueue(types.map(type => ({ type })), seat);
  it('four seats: a departed seat behind a live one is still flushed', () => {
    // the shape `parkedQueue` itself creates: the parking seat's own
    // remainder first, every other seat's behind it. `queueSeatOf` names
    // ai3, so the first pass early-returned and ai2's entries survived its
    // elimination.
    const queue = parkedQueue(q('ai2', 'CAST_SPELL', 'PASS_PHASE'), [], q('ai3', 'PLAY_LAND'));
    expect(queue.map(a => a[QUEUE_SEAT_TAG])).toEqual(['ai3', 'ai2', 'ai2']);
    expect(queueSeatOf(queue, 'ai')).toBe('ai3');
    const out2 = flushDepartedSeats(queue, eliminated(fourSeats(), 'ai2'), 'ai');
    expect(out2.departed).toEqual(['ai2']);
    expect(out2.queue).toEqual(q('ai3', 'PLAY_LAND'));
  });
  it('four seats: two seats leaving in the same sweep both go, in queue order', () => {
    const queue = [...q('ai2', 'CAST_SPELL'), ...q('ai3', 'PLAY_LAND'), ...q('ai2', 'PASS_PHASE')];
    const both = eliminated(eliminated(fourSeats(), 'ai2'), 'ai3');
    const out = flushDepartedSeats(queue, both, 'ai');
    expect(out.departed).toEqual(['ai2', 'ai3']);
    expect(out.queue).toEqual([]);
    // a live seat's entries stay, with the executing flag that wakes them
    const mixed = [...q('ai2', 'CAST_SPELL'), ...q('ai', 'PLAY_LAND')];
    const kept = flushDepartedSeats(mixed, both, 'ai');
    expect(kept.departed).toEqual(['ai2']);
    expect(kept.queue).toEqual(q('ai', 'PLAY_LAND'));
    expect(queueSeatOf(kept.queue, defaultQueueSeat(both))).toBe('ai');
  });
  it('nothing departed: the SAME array back, so the effect leaves the flags alone', () => {
    const queue = [...q('ai2', 'CAST_SPELL'), ...q('ai3', 'PLAY_LAND')];
    const out = flushDepartedSeats(queue, fourSeats(), 'ai');
    expect(out.queue).toBe(queue);
    expect(out.departed).toEqual([]);
    expect(flushDepartedSeats(null, fourSeats(), 'ai').queue).toEqual([]);
  });
  it('an untagged entry is attributed to the fallback seat, and kept when there is none', () => {
    const legacy = [{ type: 'PLAY_LAND' }, ...q('ai3', 'CAST_SPELL')];
    const gone = eliminated(fourSeats(), 'ai2');
    expect(flushDepartedSeats(legacy, gone, 'ai2').queue).toEqual(q('ai3', 'CAST_SPELL'));
    expect(flushDepartedSeats(legacy, gone, 'ai2').departed).toEqual(['ai2']);
    expect(flushDepartedSeats(legacy, gone).queue).toBe(legacy);           // no fallback: nothing is attributed
  });
  it('two seats: the opponent leaving flushes its queue and names a live seat as the default', () => {
    const own = q('ai', 'PLAY_LAND', 'CAST_SPELL');
    expect(flushDepartedSeats(own, twoSeats(), 'ai').queue).toBe(own);     // still in the game: untouched
    const out = flushDepartedSeats(own, eliminated(twoSeats(), 'ai'), 'ai');
    expect(out).toEqual({ queue: [], departed: ['ai'] });
    // the ref the first pass re-pointed at the literal 'ai' — which is the
    // seat that just left. `defaultQueueSeat` names one that is still here.
    expect(defaultQueueSeat(twoSeats())).toBe('ai');
    expect(defaultQueueSeat(aiPlayed(twoSeats()))).toBe('ai');
    expect(defaultQueueSeat(eliminated(aiPlayed(fourSeats()), 'ai'))).toBe('player');
    expect(defaultQueueSeat(eliminated(fourSeats(), 'ai'))).toBe('ai2');
    expect(defaultQueueSeat(null)).toBe('ai');
  });
});

describe('second fix pass (problem 6) — the slot with no answerer is a tripwire', () => {
  it('pendingAsEntersChoice is the ONE request slot outside ANSWER_SLOT_ORDER', () => {
    // A slot in `PENDING_REQUEST_SLOTS` with no answerer stops the table for
    // any non-human addressee exactly as a LENS_REFUSED_SLOT does — and
    // without even the note, since `answeringSeatOf` returns null for it.
    // Safe today only because mutations.js parks it under
    // `seatIsHuman(state, seat)`; this fails if a slot is added to one list
    // and not the other.
    const unanswered = PENDING_REQUEST_SLOTS.map(s => s.key).filter(k => !ANSWER_SLOT_ORDER.includes(k));
    expect(unanswered).toEqual(['pendingAsEntersChoice']);
    for (const key of ANSWER_SLOT_ORDER) expect(PENDING_REQUEST_SLOTS.map(s => s.key)).toContain(key);
  });
  it('four seats: an as-enters choice parked for ai2 is invisible to the answerer — the slot behind it is taken instead', () => {
    const state = fourSeats({
      pendingAsEntersChoice: { cardId: 'ai2_1', cardName: 'X', kind: 'mode', controller: 'ai2', options: [] },
      pendingDiscardRequest: { side: 'ai2', count: 1, sourceName: 'X' }
    });
    expect(openPromptOf(state).key).toBe('pendingDiscardRequest');
    expect(answeringSeatOf(state)).toEqual({ seat: 'ai2', key: 'pendingDiscardRequest', refused: null });
    // alone, it is not offered at all — and `hasPendingSlot` still stops the
    // table on it, which is the whole hazard.
    const alone = fourSeats({ pendingAsEntersChoice: { cardId: 'ai2_1', cardName: 'X', kind: 'mode', controller: 'ai2', options: [] } });
    expect(openPromptOf(alone)).toBeNull();
    expect(answeringSeatOf(alone)).toBeNull();
    expect(hasPendingSlot(alone)).toBe(true);
  });
  it('two seats: the human’s own as-enters choice is the component’s to answer, as before', () => {
    const state = twoSeats({ pendingAsEntersChoice: { cardId: 'player_1', cardName: 'X', kind: 'mode', controller: 'player', options: [] } });
    expect(openPromptOf(state)).toBeNull();
    expect(openPromptOf(state, { componentPromptOpen: true })).toEqual({ key: 'component', request: null, addressee: 'player' });
    expect(hasPendingSlot(state)).toBe(true);
  });
});
describe('wave-4 fix pass (problem 7) — a spell stop counts once per OBJECT per turn, not once per consecutive run', () => {
  const withStack = (base, ...items) => ({ ...base, stack: items });
  const obj = (instanceId, controller) => ({ instanceId, controller, card: { name: instanceId } });
  it('four seats: the human stops on ai2’s A, ai3 responds with B, B resolves, A is top again — A is counted ONCE', () => {
    const A = obj('A', 'ai2');
    const B = obj('B', 'ai3');
    let seen = { turn: null, ids: [] };
    const step = (state) => {
      const r = noteSpellStopSeen(seen, state, 'player');
      seen = r.seen;
      return r.counted;
    };
    expect(step(withStack(fourSeats(), A))).toBe(true);          // stop on A
    expect(step(withStack(fourSeats(), A))).toBe(false);         // the loop re-runs while the stop stands
    expect(step(withStack(fourSeats(), A, B))).toBe(true);       // stop on B
    expect(step(withStack(fourSeats(), A))).toBe(false);         // B resolved; A is top again — the 3A ref counted this twice
    expect(seen.ids).toEqual(['A', 'B']);
    expect(seen.turn).toBe(4);
  });
  it('4D fourth fix pass — the record lives in the STATE, so the cap’s reader shares it', () => {
    // The caller (Tabletop's `noteSpellStop`) no longer keeps a component
    // ref: it reads `{ turn, ids }` off the state it is about to update and
    // writes `seen.ids` back beside the count. That is what lets
    // `shouldStop` tell a re-ask about the window the human is SITTING IN
    // from a request for a new one — before it, the count the table raised
    // for an object revoked that object's own stop on the next re-render
    // that touched the stop settings or `holdingPriority`.
    const write = (state) => {
      const r = noteSpellStopSeen({ turn: state.turnNumber ?? null, ids: state.spellStopIds || [] }, state, 'player');
      return r.counted
        ? { ...state, spellStopsThisTurn: (state.spellStopsThisTurn || 0) + 1, spellStopIds: r.seen.ids }
        : state;
    };
    const four = write(withStack(fourSeats(), obj('A', 'ai2')));
    expect([four.spellStopsThisTurn, four.spellStopIds]).toEqual([1, ['A']]);
    expect(write(four)).toBe(four);              // the same window: nothing more is spent
    expect(write({ ...four, stack: [obj('B', 'ai3')] }).spellStopIds).toEqual(['A', 'B']);
    // Two seats take the identical path; the cap simply never reads it there.
    const two = write(withStack(twoSeats(), obj('A', 'ai')));
    expect([two.spellStopsThisTurn, two.spellStopIds]).toEqual([1, ['A']]);
    expect(write(two)).toBe(two);
  });

  it('the turn wrap clears the record, and the seat’s OWN object never counts', () => {
    const A = obj('A', 'ai');
    const first = noteSpellStopSeen({ turn: null, ids: [] }, withStack(fourSeats(), A), 'player');
    expect(first.counted).toBe(true);
    expect(noteSpellStopSeen(first.seen, withStack(fourSeats(), A), 'player').counted).toBe(false);
    expect(noteSpellStopSeen(first.seen, withStack(fourSeats({ turnNumber: 5 }), A), 'player').counted).toBe(true);
    // the human's own spell is not an opponent's
    expect(noteSpellStopSeen({ turn: null, ids: [] }, withStack(fourSeats(), obj('A', 'player')), 'player').counted).toBe(false);
    expect(noteSpellStopSeen({ turn: null, ids: [] }, fourSeats(), 'player')).toEqual({ seen: { turn: null, ids: [] }, counted: false, instanceId: null });
  });
  it('two seats: the same answers — one stop per opponent object, cleared by the wrap', () => {
    const A = obj('A', 'ai');
    const B = obj('B', 'ai');
    let seen = { turn: null, ids: [] };
    const step = (state) => { const r = noteSpellStopSeen(seen, state, 'player'); seen = r.seen; return r.counted; };
    expect(step(withStack(twoSeats(), A))).toBe(true);
    expect(step(withStack(twoSeats(), A))).toBe(false);
    expect(step(withStack(twoSeats(), A, B))).toBe(true);
    expect(step(withStack(twoSeats(), A))).toBe(false);
    expect(seen).toEqual({ turn: 4, ids: ['A', 'B'] });
  });
  it('second fix pass (problem 5): two objects with NO instanceId are two objects, not one', () => {
    // `ids.includes(undefined)` matched the second anonymous item, so it was
    // silently not counted and 4D's per-turn cap would UNDER-count. An
    // unidentifiable stop counts and is not recorded — it can never be
    // matched again. Unreachable while every stack item is minted with an id.
    const anon = (name, controller) => ({ controller, card: { name } });
    const first = noteSpellStopSeen({ turn: null, ids: [] }, withStack(fourSeats(), anon('A', 'ai2')), 'player');
    expect(first).toEqual({ seen: { turn: 4, ids: [] }, counted: true, instanceId: null });
    const second = noteSpellStopSeen(first.seen, withStack(fourSeats(), anon('B', 'ai3')), 'player');
    expect(second.counted).toBe(true);
    expect(second.seen.ids).toEqual([]);
    // and an identified object mixed in is still counted once
    const third = noteSpellStopSeen(second.seen, withStack(fourSeats(), obj('C', 'ai2')), 'player');
    expect(third.counted).toBe(true);
    expect(noteSpellStopSeen(third.seen, withStack(fourSeats(), obj('C', 'ai2')), 'player').counted).toBe(false);
    // two seats: the same answers
    expect(noteSpellStopSeen({ turn: null, ids: [] }, withStack(twoSeats(), anon('A', 'ai')), 'player').counted).toBe(true);
    expect(noteSpellStopSeen({ turn: 4, ids: [] }, withStack(twoSeats(), anon('A', 'ai')), 'player').counted).toBe(true);
  });
  it('4D fix pass (problem 2): only an opponent’s SPELL spends the budget', () => {
    // The counter feeds ONE reader — engine/stops.js's per-turn cap, which
    // governs opponents' spells. A trigger that spent it took the human's
    // only window for the whole turn and the threat cast afterwards was
    // auto-passed. Reader and writer share `isSpellObject`, so they cannot
    // drift apart again.
    const trigger = { instanceId: 'T', controller: 'ai2', isTrigger: true, card: { name: 'Upkeep', isTrigger: true } };
    const ability = { instanceId: 'B', controller: 'ai3', isAbility: true, card: { name: 'Ballista', isAbility: true } };
    const spell = obj('S', 'ai2');
    const seen = { turn: null, ids: [] };
    expect(noteSpellStopSeen(seen, withStack(fourSeats(), trigger), 'player'))
      .toEqual({ seen, counted: false, instanceId: null });
    expect(noteSpellStopSeen(seen, withStack(fourSeats(), ability), 'player'))
      .toEqual({ seen, counted: false, instanceId: null });
    // A spell under it does not save the trigger on top, and the spell does
    // count once it IS on top.
    expect(noteSpellStopSeen(seen, withStack(fourSeats(), spell, trigger), 'player').counted).toBe(false);
    expect(noteSpellStopSeen(seen, withStack(fourSeats(), trigger, spell), 'player').counted).toBe(true);
    // two seats: the same answers, where the cap is Infinity and the count
    // is only ever read as zero.
    expect(noteSpellStopSeen(seen, withStack(twoSeats(), { ...trigger, controller: 'ai' }), 'player').counted).toBe(false);
    expect(noteSpellStopSeen(seen, withStack(twoSeats(), obj('S', 'ai')), 'player').counted).toBe(true);
  });
  it('4D SECOND fix pass (problem 5): a counter-war over the human’s OWN spell spends nothing', () => {
    // The budget is "opponents' own spells I already interrupted this turn".
    // An opponent's spell sitting on top of one of the human's is a fight
    // over the HUMAN's spell, and engine/stops.js never caps that window —
    // so it must not spend the budget either, or the opponent's next threat
    // is auto-passed by a window the human never got to skip. Reader and
    // writer share `isBudgetedSpellStop`, which is the whole point.
    const seen = { turn: null, ids: [] };
    const mine = obj('M', 'player');
    const theirs = obj('T', 'ai2');
    const other = obj('O', 'ai3');
    expect(noteSpellStopSeen(seen, withStack(fourSeats(), mine, theirs), 'player'))
      .toEqual({ seen, counted: false, instanceId: null });
    // Anywhere beneath, not just directly beneath.
    expect(noteSpellStopSeen(seen, withStack(fourSeats(), other, mine, theirs), 'player').counted).toBe(false);
    // With nothing of the human's underneath it, the same spell counts.
    expect(noteSpellStopSeen(seen, withStack(fourSeats(), other, theirs), 'player').counted).toBe(true);
    // two seats: the same answers.
    expect(noteSpellStopSeen(seen, withStack(twoSeats(), mine, obj('T', 'ai')), 'player').counted).toBe(false);
    expect(noteSpellStopSeen(seen, withStack(twoSeats(), obj('T', 'ai')), 'player').counted).toBe(true);
  });
  it('4D THIRD fix pass (problem 3): the human’s own ABILITY beneath still spends the budget', () => {
    // The clause above says SPELL, and the second pass implemented "any
    // object of the human's". A trigger of the human's at the bottom of the
    // stack is a routine pod state — "at the beginning of each opponent's
    // upkeep", a dies trigger in someone else's combat — and while it sat
    // there NOTHING above it was counted, so the cap could never bind. The
    // writer and the reader share one predicate, so this test and its
    // partner in engine/__tests__/seats-stops.test.js move together.
    const seen = { turn: null, ids: [] };
    const myTrigger = { instanceId: 'MT', controller: 'player', isTrigger: true, card: { name: 'Upkeep', isTrigger: true } };
    const myAbility = { instanceId: 'MA', controller: 'player', isAbility: true, card: { name: 'Ballista', isAbility: true } };
    const theirs = obj('T', 'ai2');
    expect(noteSpellStopSeen(seen, withStack(fourSeats(), myTrigger, theirs), 'player').counted).toBe(true);
    expect(noteSpellStopSeen(seen, withStack(fourSeats(), myAbility, theirs), 'player').counted).toBe(true);
    // Deep, and mixed with the exemption that stands: a SPELL of the human's
    // above their own trigger still exempts everything over it.
    expect(noteSpellStopSeen(seen, withStack(fourSeats(), myTrigger, obj('O', 'ai3'), theirs), 'player').counted).toBe(true);
    expect(noteSpellStopSeen(seen, withStack(fourSeats(), myTrigger, obj('M', 'player'), theirs), 'player').counted).toBe(false);
    // two seats: the same answers, and the count is never read there anyway
    // (the `auto` cap is Infinity at two live seats).
    expect(noteSpellStopSeen(seen, withStack(twoSeats(), myTrigger, obj('T', 'ai')), 'player').counted).toBe(true);
    expect(noteSpellStopSeen(seen, withStack(twoSeats(), myTrigger, obj('M', 'player'), obj('T', 'ai')), 'player').counted).toBe(false);
  });
});

describe('wave-5 fix pass (problem 1) — an exit that leaves a FOREIGN remainder is a queue nothing wakes', () => {
  const q = (seat, ...types) => tagQueue(types.map(type => ({ type })), seat);

  it('four seats: a run’s exit hands back another seat’s entries, so `isAiExecuting` goes TRUE for work nobody scheduled', () => {
    // The three exits that end a run — the completion, the mid-run
    // elimination flush and the PASS_PHASE exit — all set the flag from this
    // very expression. The flag gates `triggerAiDecision`, so while it stands
    // NO seat is asked for a decision; the only wake-up in the component was
    // `resumeAiQueueIfIdle`, which a RESOLUTION reaches. The PASS_PHASE exit
    // is the sharp one: its updater returns early whenever the stack is
    // non-empty, so at the exit the stack is provably EMPTY and no resolution
    // is coming. This is the state that reaches it — ai2 runs, ai3's two
    // entries are parked — and the fix is that the exit ARMS the resume
    // itself (`parkRunExit` → `armQueueResume`, pinned in the source test).
    const mine = q('ai2', 'CAST_SPELL', 'PASS_PHASE');
    const theirs = q('ai3', 'CAST_SPELL', 'PLAY_LAND');
    const next = parkedQueue([...mine, ...theirs], mine, []);
    // SECOND fix pass (problem 7) — `expect(next.length > 0).toBe(true)` sat
    // here and was a tautology after the deep equality above it. What is
    // worth asserting is that the remainder is ai3's OWN OBJECTS, by
    // identity: that is what makes the exit's arm reach the entries ai3 will
    // be handed, and what `aiRunOwnsQueued` compares.
    expect(next).toEqual(theirs);
    theirs.forEach((entry, i) => expect(next[i]).toBe(entry));
    expect(next.some(entry => mine.includes(entry))).toBe(false);   // …and nothing of ai2's survives to be run twice
    expect(queueSeatOf(next, 'ai2')).toBe('ai3');           // …and it is ai3's turn round the loop, not ai2's
  });

  it('two seats: the same shape, because an AI in the player’s chair parks too', () => {
    // Not pod-only. `aiPlaysPlayer` gives two AI seats at a two-player table,
    // and the ownership fix made a response run HAND BACK the other seat's
    // parked turn queue instead of destroying it — the right thing to do, and
    // one more exit that needs a wake-up.
    const response = q('ai', 'CAST_SPELL');
    const parkedTurn = q('player', 'PLAY_LAND', 'PASS_PHASE');
    const next = parkedQueue([...response, ...parkedTurn], response, []);
    expect(next).toEqual(parkedTurn);
    parkedTurn.forEach((entry, i) => expect(next[i]).toBe(entry));   // identity, not shape (problem 7)
    expect(next.some(entry => response.includes(entry))).toBe(false);
    expect(queueSeatOf(next, 'ai')).toBe('player');
  });

  it('an exit that leaves NOTHING clears the flag and arms nothing — the two-seat game’s ordinary case', () => {
    const mine = q('ai', 'CAST_SPELL', 'PASS_PHASE');
    expect(parkedQueue(mine, mine, [])).toEqual([]);        // …the flag goes false; no wake-up is needed or armed
  });
});

describe('wave-5 SECOND fix pass (problem 5) — a wake-up may not hand a run its OWN entries a second time', () => {
  const q = (seat, ...types) => tagQueue(types.map(type => ({ type })), seat);

  it('four seats: a RESUMED run is protected, and the seat waiting behind it is not run twice', () => {
    // The hazard the wave-5 pass said its entry-time cancel had closed, and
    // had not: a resumed run is handed `queueForSeat(shared, seat)` — the
    // queue's OWN objects — and does not remove them until it parks. A
    // resolution during one of its awaits arms a wake-up (`isAiExecuting` is
    // true, the stack is empty, the queue is non-empty), and that timer used
    // to start a second run over the same objects.
    const mine = q('ai2', 'CAST_SPELL', 'PLAY_LAND');
    const theirs = q('ai3', 'PASS_PHASE');
    const shared = [...mine, ...theirs];
    expect(runOwnsQueued({ gen: 3, owned: mine }, shared, 3)).toBe(true);
    // …and once the run parks, the wake-up is free: `parkedQueue` removed
    // exactly those objects, which is the same identity relation.
    expect(runOwnsQueued({ gen: 3, owned: mine }, parkedQueue(shared, mine, []), 3)).toBe(false);
    // the BUSY-STACK park re-parks the run's own tail, which is why the token
    // is dropped explicitly rather than inferred from the queue's contents
    expect(runOwnsQueued({ gen: 3, owned: mine }, parkedQueue(shared, mine, mine.slice(1)), 3)).toBe(true);
    expect(runOwnsQueued(null, shared, 3)).toBe(false);
  });

  it('two seats: a RESPONSE run holds nothing the queue holds, so nothing waits on it', () => {
    // The narrowness that keeps the two-player beat: a fresh model list is in
    // no queue at all (`aiPlaysPlayer` gives two AI seats at a two-player
    // table, and this is the shape a response run has there), so a resume of
    // the OTHER seat's parked turn queue racing it is not delayed by a beat.
    const response = q('ai', 'CAST_SPELL');
    const parkedTurn = q('player', 'PLAY_LAND', 'PASS_PHASE');
    expect(runOwnsQueued({ gen: 0, owned: response }, parkedTurn, 0)).toBe(false);
    expect(runOwnsQueued({ gen: 0, owned: parkedTurn }, parkedTurn, 0)).toBe(true);
    // an equal-looking COPY is not the same entry — ownership is identity,
    // exactly as `parkedQueue` reads it
    expect(runOwnsQueued({ gen: 0, owned: parkedTurn.map(e => ({ ...e })) }, parkedTurn, 0)).toBe(false);
  });

  it('a run abandoned by the dev `load` verb cannot gate the next board’s queue', () => {
    const mine = q('ai', 'PASS_PHASE');
    expect(runOwnsQueued({ gen: 1, owned: mine }, mine, 2)).toBe(false);
    expect(runOwnsQueued({ gen: 2, owned: mine }, mine, 2)).toBe(true);
  });
});

describe('wave-5 fix pass (nit 5) — the parked-queue note names EVERY holder, not the first tag', () => {
  const q = (seat, ...types) => tagQueue(types.map(type => ({ type })), seat);

  it('four seats: two foreign remainders are two seats, and the note is the one surface a reader diagnoses a hang from', () => {
    const remainder = [...q('ai2', 'CAST_SPELL', 'PLAY_LAND'), ...q('ai3', 'PASS_PHASE')];
    expect(queueSeatsOf(remainder, 'ai')).toEqual(['ai2', 'ai3']);
    // interleaved, and each seat named ONCE, in queue order
    expect(queueSeatsOf([...q('ai3', 'A'), ...q('ai2', 'B'), ...q('ai3', 'C')], 'ai')).toEqual(['ai3', 'ai2']);
  });

  it('one holder is named exactly as before, so the two-seat dev trace is byte-identical', () => {
    expect(queueSeatsOf(q('player', 'PLAY_LAND', 'PASS_PHASE'), 'ai')).toEqual(['player']);
    expect(queueSeatOf(q('player', 'PLAY_LAND'), 'ai')).toBe('player');
  });

  it('an untagged entry is the fallback’s, and with no fallback it names no seat', () => {
    expect(queueSeatsOf([{ type: 'PASS_PHASE' }], 'ai2')).toEqual(['ai2']);
    expect(queueSeatsOf([{ type: 'PASS_PHASE' }])).toEqual([]);
    expect(queueSeatsOf(null, 'ai')).toEqual([]);
    expect(queueSeatsOf([{ type: 'X', [QUEUE_SEAT_TAG]: 'AI2' }], 'ai')).toEqual(['ai']);   // a log label is not a seat
  });
});

describe('wave-5 fix pass (problem 4) — a pass is stale when the OBJECT under it changed, not only the height', () => {
  const withStack = (base, ...items) => ({ ...base, stack: items });
  const A = { instanceId: 'A', controller: 'ai2', card: { name: 'A' } };
  const B = { instanceId: 'B', controller: 'ai3', card: { name: 'B' } };

  it('four seats: A resolves and its own trigger B takes its place in the same tick', () => {
    // Every other compared field is equal and the height is equal, so the
    // guard used to return false and the pass decided against A was applied
    // to B — and in the RESOLVE branch it is B that then resolves.
    const base = fourSeats({ priorityPlayer: 'ai2', activePlayer: 'ai', turnNumber: 7, passedInSuccession: 1 });
    expect(passIsStale(withStack(base, B), withStack(base, A), 'ai2')).toBe(true);
    expect(passIsStale(withStack(base, A), withStack(base, A), 'ai2')).toBe(false);
    // the height change the guard already caught is still caught
    expect(passIsStale(withStack(base, A, B), withStack(base, A), 'ai2')).toBe(true);
    // and only the TOP matters: at the same height, what is UNDER the top is
    // not what the pass was decided on, so the guard leaves it alone
    const C = { instanceId: 'C', controller: 'ai', card: { name: 'C' } };
    expect(passIsStale(withStack(base, C, A), withStack(base, B, A), 'ai2')).toBe(false);
  });

  it('two seats: the same replacement, and two empty stacks are still equal', () => {
    const base = twoSeats({ priorityPlayer: 'player', activePlayer: 'ai', currentPhase: 'main1' });
    expect(passIsStale(withStack(base, B), withStack(base, A), 'player')).toBe(true);
    expect(passIsStale(withStack(base, A), withStack(base, A), 'player')).toBe(false);
    // The overwhelming majority of live stale-pass records are phase changes
    // at height 0; nothing about them moves.
    expect(passIsStale(base, base, 'player')).toBe(false);
    expect(passIsStale({ ...base, currentPhase: 'main2' }, base, 'player')).toBe(true);
  });

  it('SECOND fix pass (problem 6): an anonymous top is NOT an identity, so it never compares equal to another', () => {
    // CHANGED ON PURPOSE. This test used to assert the opposite ("absent
    // identity is one value") and so recorded a hole as intended behaviour:
    // two DIFFERENT anonymous objects compared equal and a stale pass went
    // through — the very "two objects both carrying undefined counted as one"
    // defect the same commit's problem 5 fixed in `noteSpellStopSeen`. One
    // series must not answer one question two ways. An object that cannot be
    // named cannot be shown to be the same object, and that is also the safe
    // direction: a dropped pass costs one decision cycle, a stale pass
    // applied to the wrong object resolves it.
    const base = fourSeats({ priorityPlayer: 'ai2' });
    const anon = (name) => ({ controller: 'ai3', card: { name } });
    expect(passIsStale(withStack(base, anon('A')), withStack(base, anon('B')), 'ai2')).toBe(true);
    // …including against an identified one, in both directions
    expect(passIsStale(withStack(base, anon('A')), withStack(base, A), 'ai2')).toBe(true);
    expect(passIsStale(withStack(base, A), withStack(base, anon('A')), 'ai2')).toBe(true);
    // two seats: the same answer
    const two = twoSeats({ priorityPlayer: 'player', activePlayer: 'ai', currentPhase: 'main1' });
    expect(passIsStale(withStack(two, anon('A')), withStack(two, anon('B')), 'player')).toBe(true);
    // and the EMPTY stack is still an identity — "nothing" — so the case
    // every live stale-pass record is about (a phase change at height 0) does
    // not move, at either table size.
    expect(passIsStale(base, base, 'ai2')).toBe(false);
    expect(passIsStale(two, two, 'player')).toBe(false);
  });
});

describe('wave-5 SECOND fix pass (problem 3) — the unidentifiable stop COUNTS, and ONE function decides it', () => {
  const withStack = (base, ...items) => ({ ...base, stack: items });
  // CHANGED ON PURPOSE, and the helper this block used to carry is deleted.
  //
  // It re-implemented Tabletop.jsx's "commit-time re-check" and asserted its
  // negative cases — but that guard read `prev.stack`'s top and compared it
  // against an id the line above had computed from `prev.stack`'s top, so it
  // could never fail. The tests therefore read as end-to-end coverage of a
  // branch the table cannot reach in the false direction, which is the
  // message-vs-code class this series keeps paying for. The guard is gone
  // (there is only one state inside a functional update — architecture rule
  // 11 — so there is nothing to re-check against), and what is left to pin is
  // the contract itself, in the ONE function that owns it: an unidentifiable
  // stop COUNTS and is NOT recorded, because it can never be matched again.
  // The source pin in services/__tests__/tabletop-seats-source.test.js holds
  // the component to reading this answer and to nothing else.

  it('four seats: a stack top with no instanceId counts once and is not recorded', () => {
    const state = withStack(fourSeats(), { controller: 'ai2', card: { name: 'X' }, type: 'spell' });
    const { seen, counted, instanceId } = noteSpellStopSeen({ turn: null, ids: [] }, state, 'player');
    expect({ counted, instanceId }).toEqual({ counted: true, instanceId: null });
    expect(seen.ids).toEqual([]);                       // not recordable — it can never be matched again
    // and the NEXT anonymous top counts too: two of them are two stops, which
    // is the half `spellStopSpentOn` keeps (an `ids` of [] can match nothing).
    const again = noteSpellStopSeen(seen, withStack(fourSeats(), { controller: 'ai3', card: { name: 'Y' } }), 'player');
    expect(again.counted).toBe(true);
    expect(again.seen.ids).toEqual([]);
  });

  it('two seats: the same answer, and an identified object still counts exactly once', () => {
    const anon = withStack(twoSeats(), { controller: 'ai', card: { name: 'X' }, type: 'spell' });
    expect(noteSpellStopSeen({ turn: null, ids: [] }, anon, 'player').counted).toBe(true);

    const named = withStack(twoSeats(), { instanceId: 'S', controller: 'ai', card: { name: 'S' } });
    const two = noteSpellStopSeen({ turn: null, ids: [] }, named, 'player');
    expect(two).toEqual({ seen: { turn: 4, ids: ['S'] }, counted: true, instanceId: 'S' });
    expect(noteSpellStopSeen(two.seen, named, 'player').counted).toBe(false);   // the same object, not twice
    // a DIFFERENT object in the same turn counts, and the record grows
    const other = withStack(twoSeats(), { instanceId: 'T', controller: 'ai', card: { name: 'T' } });
    expect(noteSpellStopSeen(two.seen, other, 'player').seen.ids).toEqual(['S', 'T']);
  });
});

// Play report 2026-10-27 — Undo pressed twelve times never got back past
// Rhystic Study's tax. The tax handler records BEFORE it answers, so the
// newest snapshot was the question still open: Undo brought the modal back
// over the Undo button, answering it recorded the same snapshot again, and
// the snapshot before the cast was never reached. `undoStepOf` walks past
// every snapshot taken mid-decision.
describe('undo never lands on a question (play report 2026-10-27)', () => {
  const swords = { instanceId: 'stp1', name: 'Swords to Plowshares', controller: 'player', type: 'spell', target: 'ai3_cf' };
  const tax = { type: 'taxChoice', side: 'player', cardName: 'Rhystic Study', cost: { generic: 1 }, listenerController: 'ai2' };
  const S0 = fourSeats({ currentPhase: 'declareBlockers', logHistory: ['S0'] });
  const preCast = fourSeats({ currentPhase: 'declareBlockers', logHistory: ['S0', 'preCast'] });
  const modal = fourSeats({ currentPhase: 'declareBlockers', stack: [swords], pendingTaxRequests: [tax], logHistory: ['S0', 'preCast', 'cast'] });
  const slotValue = (spec) => (spec.list ? [{ side: 'player' }] : { who: 'player' });

  it('the reported history: one Undo lands before the cast, not on the tax', () => {
    const step = undoStepOf([S0, preCast, modal]);
    expect(step.target).toBe(preCast);
    expect(step.remaining).toEqual([S0]);
    expect(step.rewound).toBe(2);
    expect(isMidDecisionSnapshot(modal)).toBe(true);
    expect(isMidDecisionSnapshot(preCast)).toBe(false);
  });

  it('the twelve-press loop is gone: the question is never the target, and every press shrinks the history', () => {
    // Models the answers only (an answer re-records a restored question, as
    // handleTaxChoice does), not the loop resolving a restored stack again.
    let history = [S0, preCast, modal];
    const seen = [];
    for (let press = 0; press < 3 && history.length > 0; press += 1) {
      const before = history.length;
      const step = undoStepOf(history);
      seen.push(step.target);
      history = isMidDecisionSnapshot(step.target) ? [...step.remaining, step.target] : step.remaining;
      expect(history.length).toBeLessThan(before);
    }
    expect(seen).toEqual([preCast, S0]);
    expect(seen).not.toContain(modal);
  });

  it('every request slot is a question, at four seats and at two — pendingResolutionCast among them', () => {
    expect(PENDING_REQUEST_SLOTS.map(s => s.key)).toContain('pendingResolutionCast');
    for (const spec of PENDING_REQUEST_SLOTS) {
      const four = fourSeats({ [spec.key]: slotValue(spec) });
      const two = twoSeats({ [spec.key]: slotValue(spec) });
      expect(isMidDecisionSnapshot(four), spec.key).toBe(true);
      expect(isMidDecisionSnapshot(two), `two seats: ${spec.key}`).toBe(true);
      expect(undoStepOf([S0, four]).target, spec.key).toBe(S0);
      expect(undoStepOf([twoSeats(), two]).rewound, `two seats: ${spec.key}`).toBe(2);
    }
  });

  it('an open picker (library search, Brainstorm, choose, Ponder) is a question too', () => {
    for (const flag of ['isSearchingLibrary', 'isBrainstorming']) {
      const open = fourSeats({ [flag]: true });
      expect(isMidDecisionSnapshot(open), flag).toBe(true);
      expect(undoStepOf([preCast, open]).target, flag).toBe(preCast);
    }
  });

  it('chained questions are walked past together', () => {
    const land = fourSeats({ pendingLandRequests: [{ type: 'shockChoice', controller: 'player' }] });
    expect(undoStepOf([S0, land, modal])).toEqual({ target: S0, remaining: [], rewound: 3 });
  });

  it('with nothing clean below, Undo still moves to the oldest; an empty history is null', () => {
    expect(undoStepOf([modal])).toEqual({ target: modal, remaining: [], rewound: 1 });
    expect(undoStepOf([])).toBeNull();
    expect(undoStepOf(null)).toBeNull();
  });

  it('two seats: a clean top pops exactly one snapshot, as it always did', () => {
    const a = twoSeats({ logHistory: ['a'] }), b = twoSeats({ logHistory: ['a', 'b'] });
    expect(undoStepOf([a, b])).toEqual({ target: b, remaining: [a], rewound: 1 });
    // An emptied list slot is not a question (the cleared tax must not be walked past).
    const cleared = twoSeats({ pendingTaxRequests: [] });
    expect(isMidDecisionSnapshot(cleared)).toBe(false);
    expect(undoStepOf([a, cleared]).target).toBe(cleared);
  });

  it('the Judge rewinds `steps`, then past a question; more steps than snapshots lands on the oldest', () => {
    const x = fourSeats({ logHistory: ['x'] });
    expect(undoStepOf([S0, preCast, x, modal], 3)).toMatchObject({ target: preCast, rewound: 3 });
    expect(undoStepOf([S0, modal, x, preCast], 3)).toMatchObject({ target: S0, rewound: 4 });
    expect(undoStepOf([S0, preCast], 5)).toEqual({ target: S0, remaining: [], rewound: 2 });
  });

  it('two seats: a landing with a stack and no question is returned as it is, and names its stack for the hold', () => {
    const item = { instanceId: 'edict1', name: 'Diabolic Edict', controller: 'ai', type: 'spell' };
    const preResolution = twoSeats({ activePlayer: 'ai', priorityPlayer: 'ai', stack: [item] });
    const asked = twoSeats({ pendingKeepSacrifice: { side: 'player', sourceCardName: 'Diabolic Edict' } });
    const step = undoStepOf([twoSeats(), preResolution, asked]);
    expect(step.target).toBe(preResolution);
    expect(undoHoldKeyOf(step.target)).toBe('edict1');
    // A different stack is a different key; an empty one holds nothing.
    expect(undoHoldKeyOf({ ...preResolution, stack: [item, { instanceId: 'gg1' }] })).toBe('edict1|gg1');
    expect(undoHoldKeyOf(twoSeats())).toBeNull();
    expect(undoHoldKeyOf(null)).toBeNull();
    expect(undoHoldKeyOf({ stack: [{ name: 'anonymous' }] })).toBe('#0');
  });
});
