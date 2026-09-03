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
import {
  INSTANT_MS, TABLE_DELAYS, tableSpeedOf, delayForSpeed,
  hasPendingSlot, chairView, chairUpdate, aiHasResponseWindow, idleDeclarationWindow,
  passIsStale, stepStillArmed, stepArmedOn, responsePolicyFor, turnSeatOf, blockWindowOf,
  mulliganSeatOf, mulliganComplete, mulliganBottomCount, ANSWER_SLOT_ORDER, openPromptOf,
  LENS_REFUSED_SLOTS, answeringSeatOf, QUEUE_SEAT_TAG, tagQueue, untagAction, queueSeatOf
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
  it("'normal' is exactly the constants that sat inline before the step", () => {
    expect(TABLE_DELAYS).toEqual({
      action: 1200, stagger: 800, step: 800, endStep: 1000, passEmpty: 260, passStack: 700, queueResume: 800,
      response: 500, passPhase: 1000, mulliganAi: 1500, mulliganSeat: 1200, blocks: 600, resolveCombat: 900,
      autoStep: 350, autoAnswer: 350
    });
    for (const [kind, ms] of Object.entries(TABLE_DELAYS)) expect(delayForSpeed(kind, 'normal')).toBe(ms);
  });
  it("'instant' is INSTANT_MS for every kind; an unknown kind gets the step beat", () => {
    for (const kind of Object.keys(TABLE_DELAYS)) expect(delayForSpeed(kind, 'instant')).toBe(INSTANT_MS);
    expect(delayForSpeed('noSuchKind', 'normal')).toBe(TABLE_DELAYS.step);
  });
  it('the stored speed normalises: anything but instant is normal (brisk arrives with 5A)', () => {
    expect(tableSpeedOf(null)).toBe('normal');
    expect(tableSpeedOf(undefined)).toBe('normal');
    expect(tableSpeedOf('instant')).toBe('instant');
    expect(tableSpeedOf('brisk')).toBe('normal');
    expect(delayForSpeed('passEmpty', undefined)).toBe(260);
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
    // the second line is the mirror's own answer (0B's `mirrorLogLine`, pinned
    // by s2-mirror): the label swap runs before the case-insensitive prose
    // swap, so "the AI … the player" reads "the AI … the AI" — as before 3A
    expect(next.logHistory).toEqual(['PLAYER discards "Forest".', mirrorLogLine('the AI shrugs at the player')]);
    expect(next.logHistory[1]).toBe('the AI shrugs at the AI');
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
  it("'llm' at two live seats, 'practice-for-responses' at more, the stored setting first", () => {
    expect(responsePolicyFor(twoSeats(), null)).toBe('llm');
    expect(responsePolicyFor(fourSeats(), null)).toBe('practice-for-responses');
    expect(responsePolicyFor(eliminated(eliminated(fourSeats(), 'ai2'), 'ai3'), null)).toBe('llm');
    expect(responsePolicyFor(fourSeats(), { responsePolicy: 'llm' })).toBe('llm');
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
  it('the first mulligan is free at every table size today (a two-player fix must gate on N=2 — rule 11)', () => {
    for (const s of [twoSeats(), fourSeats()]) {
      expect([0, 1, 2, 3].map(n => mulliganBottomCount(s, n))).toEqual([0, 0, 1, 2]);
    }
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
    // seat plays the real `ai`'s Swamp and leaves ai2's in hand
    const wrong = chairUpdate(s, 'ai', 'ai', view => applyAiAction(view, untagAction(remainder[0]), { tokensData: {} }).state);
    expect(wrong.aiBattlefield.map(c => c.instanceId)).toEqual(['ai_h1']);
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
