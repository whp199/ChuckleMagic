// Play report 2026-10-27 — the two ATTACKED stops (engine/stops.js
// `attackedStop`). Reported live: a pod opponent attacked the human with
// Chatterfang; the opponents' row leaves declare attackers and declare
// blockers off, so the declare attackers step auto-passed in ~0.3 s with
// Swords to Plowshares in hand and a white source up, the human cast it in
// declare blockers BEFORE blocks — the one window nobody has priority in —
// and the table hung. That cast is refused now (declaration-window.test.js);
// these are the two legal windows, waited at by default:
//
//   the attacker's declare attackers step, after the declaration — the last
//   window before blocks;
//   declare blockers, after the attacked seat's own blocks — the last
//   window before combat damage.
//
// Oracle text is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { fourSeatState, twoSeatState, human, perm, basic, elspeth } from './deckd.fixture';
import { shouldStop, stepStopPending, DEFAULT_STOPS, STOP_MODES, STOP_STEPS } from '../stops';
import { noteSpellStopSeen } from '../../services/tableSeats';

const CHATTERFANG_TEXT = "Forestwalk (This creature can't be blocked as long as defending player controls a Forest.)\nIf one or more tokens would be created under your control, those tokens plus that many 1/1 green Squirrel creature tokens are created instead.\n{B}, Sacrifice X Squirrels: Target creature gets +X/-X until end of turn.";
const swords = perm('player', 'stp', 'Swords to Plowshares', 'Instant',
  { manaCost: '{W}', cmc: 1, rulesText: 'Exile target creature. Its controller gains life equal to its power.' });
const plains = (id = 'plains', over = {}) => ({ ...basic('player', id, 'Plains', 'W'), ...over });
const squirrel = (seat, id = 'cf', over = {}) => perm(seat, id, 'Chatterfang, Squirrel General', 'Legendary Creature — Squirrel Warrior',
  { manaCost: '{2}{G}', cmc: 3, power: '3', toughness: '3', keywords: ['Landwalk', 'Forestwalk'], rulesText: CHATTERFANG_TEXT, ...over });
const attacking = (card, defender) => ({ ...card, attacking: true, tapped: true, ...(defender ? { attackingPlayer: defender } : {}) });

/** ai3's declare attackers step at four seats, after the declaration: the human holds Swords with W up. */
const fourSeat = (over = {}) => human(fourSeatState({
  currentPhase: 'declareAttackers', activePlayer: 'ai3', priorityPlayer: 'player', passedInSuccession: 1,
  attackersDeclared: true, spellStopsThisTurn: 0, spellStopIds: [],
  playerHand: [swords], playerBattlefield: [plains()],
  ai3Battlefield: [attacking(squirrel('ai3'), 'player')],
  ...over
}), 'player');
/** The same at two seats, the AI attacking with no stored defender (a 0.8.x save). */
const twoSeat = (over = {}) => twoSeatState({
  currentPhase: 'declareAttackers', priorityPlayer: 'player', passedInSuccession: 1, attackersDeclared: true,
  playerHand: [swords], playerBattlefield: [plains()],
  aiBattlefield: [attacking(squirrel('ai'))],
  ...over
});
/** ai3's declare blockers step after the human's blocks (none), everyone's in. */
const afterBlocks = (over = {}) => fourSeat({ currentPhase: 'declareBlockers', blocksDeclared: true, blocksDeclaredBy: { player: true }, ...over });

const REASON = 'AI3 attacks you with "Chatterfang, Squirrel General" — the last window before blocks';
const DAMAGE_REASON = 'AI3 attacks you with "Chatterfang, Squirrel General" — the last window before combat damage';

describe('the attacked stop in the attacker\'s declare attackers step', () => {
  it('the reported state: attacked, Swords in hand, default stops — the game waits', () => {
    expect(DEFAULT_STOPS.opponentSteps.declareAttackers).toBe(false);
    expect(shouldStop(fourSeat(), 'player', DEFAULT_STOPS)).toEqual({ stop: true, reason: REASON });
    expect(shouldStop(fourSeat(), 'player', undefined)).toEqual({ stop: true, reason: REASON });
  });

  it('at two seats an unstamped attacker is aimed at the one opponent', () => {
    expect(shouldStop(twoSeat(), 'player', DEFAULT_STOPS))
      .toEqual({ stop: true, reason: 'AI attacks you with "Chatterfang, Squirrel General" — the last window before blocks' });
  });

  it('counts the attackers aimed at you when there is more than one', () => {
    const s = fourSeat({ ai3Battlefield: [attacking(squirrel('ai3', 'a'), 'player'), attacking(squirrel('ai3', 'b'), 'player'), attacking(squirrel('ai3', 'c'), 'ai')] });
    expect(shouldStop(s, 'player', DEFAULT_STOPS).reason).toBe('AI3 attacks you with 2 creatures — the last window before blocks');
  });

  it('an attack on a planeswalker you control is an attack on you', () => {
    const walker = elspeth('player');
    const s = fourSeat({ playerBattlefield: [plains(), walker], ai3Battlefield: [{ ...squirrel('ai3'), attacking: true, tapped: true, attackingWalkerId: walker.instanceId }] });
    expect(shouldStop(s, 'player', DEFAULT_STOPS)).toEqual({ stop: true, reason: REASON });
  });

  it('not when the attack is aimed at somebody else', () => {
    expect(shouldStop(fourSeat({ ai3Battlefield: [attacking(squirrel('ai3'), 'ai2')] }), 'player', DEFAULT_STOPS))
      .toEqual({ stop: false, reason: "no stop set for declareAttackers on an opponent's turn" });
  });

  it('not before the declaration, and not with nothing attacking', () => {
    expect(shouldStop(fourSeat({ attackersDeclared: false }), 'player', DEFAULT_STOPS).stop).toBe(false);
    expect(shouldStop(fourSeat({ ai3Battlefield: [squirrel('ai3')] }), 'player', DEFAULT_STOPS).stop).toBe(false);
  });

  it('still gated on a play: no mana, or nothing in hand, no stop', () => {
    expect(shouldStop(fourSeat({ playerBattlefield: [plains('plains', { tapped: true })] }), 'player', DEFAULT_STOPS))
      .toEqual({ stop: false, reason: 'nothing to respond with' });
    expect(shouldStop(fourSeat({ playerHand: [] }), 'player', DEFAULT_STOPS))
      .toEqual({ stop: false, reason: 'nothing to respond with' });
  });

  it('NEVER turns it off; FULL and the toggle answer as they always did', () => {
    expect(shouldStop(fourSeat(), 'player', { ...DEFAULT_STOPS, mode: STOP_MODES.NEVER })).toEqual({ stop: false, reason: 'auto-pass everything' });
    expect(shouldStop(fourSeat(), 'player', { ...DEFAULT_STOPS, mode: STOP_MODES.FULL })).toEqual({ stop: true, reason: 'full control' });
    const on = { ...DEFAULT_STOPS, opponentSteps: { ...DEFAULT_STOPS.opponentSteps, declareAttackers: true } };
    expect(shouldStop(fourSeat(), 'player', on)).toEqual({ stop: true, reason: 'stop set for declareAttackers' });
  });

  it('only the two declare steps: every other step keeps its row', () => {
    STOP_STEPS.filter(step => step !== 'declareAttackers' && step !== 'declareBlockers').forEach(step =>
      expect(shouldStop(fourSeat({ currentPhase: step }), 'player', DEFAULT_STOPS).reason, step).not.toMatch(/attacks you/));
  });

  it('your own declare attackers step is your row\'s, as before', () => {
    const own = fourSeat({ activePlayer: 'player', ai3Battlefield: [] });
    expect(shouldStop(own, 'player', DEFAULT_STOPS).reason).not.toMatch(/attacks you/);
  });

  it('a departed seat and a seat without priority are never stopped', () => {
    expect(shouldStop(fourSeat({ priorityPlayer: 'ai' }), 'player', DEFAULT_STOPS)).toEqual({ stop: false, reason: 'does not hold priority' });
    const gone = fourSeat();
    gone.seats = { ...gone.seats, player: { ...gone.seats.player, eliminated: { reason: 'life', turn: 4, sweep: 1, by: null } } };
    expect(shouldStop(gone, 'player', DEFAULT_STOPS).stop).toBe(false);
  });

  it('the per-turn spell cap neither blocks it nor is spent by it (4D)', () => {
    const s = fourSeat({ spellStopsThisTurn: 1, spellStopIds: ['stack_old'] });
    expect(shouldStop(s, 'player', DEFAULT_STOPS)).toEqual({ stop: true, reason: REASON });
    expect(shouldStop(s, 'player', { ...DEFAULT_STOPS, opponentSpellCapPerTurn: 0 })).toEqual({ stop: true, reason: REASON });
    expect(noteSpellStopSeen({ turn: 3, ids: [] }, s, 'player').counted).toBe(false);
  });

  it('an attack trigger on the stack is the opponent-object stop, not this one', () => {
    const trig = { instanceId: 'stack_t', controller: 'ai3', isTrigger: true, card: { name: 'Chatterfang, Squirrel General', isTrigger: true } };
    expect(shouldStop(fourSeat({ stack: [trig] }), 'player', DEFAULT_STOPS)).toEqual({ stop: true, reason: 'an opponent object is on the stack' });
  });

  it('stepStopPending agrees (asked ahead of the human in the round)', () => {
    expect(stepStopPending(fourSeat({ priorityPlayer: 'ai' }), 'player', DEFAULT_STOPS)).toBe(true);
    expect(stepStopPending(fourSeat({ priorityPlayer: 'ai' }), 'player', { ...DEFAULT_STOPS, mode: STOP_MODES.NEVER })).toBe(false);
  });
});

describe('the attacked stop after your blocks, in declare blockers', () => {
  it('waits once your blocks are in: the last window before combat damage', () => {
    expect(DEFAULT_STOPS.opponentSteps.declareBlockers).toBe(false);
    expect(shouldStop(afterBlocks(), 'player', DEFAULT_STOPS)).toEqual({ stop: true, reason: DAMAGE_REASON });
    // A blocked attacker is still aimed at you.
    const blocked = afterBlocks({ ai3Battlefield: [{ ...attacking(squirrel('ai3'), 'player'), blockedBy: ['player_wall'] }] });
    expect(shouldStop(blocked, 'player', DEFAULT_STOPS)).toEqual({ stop: true, reason: DAMAGE_REASON });
  });

  it('before your blocks the window is the turn-based one, as it always was', () => {
    const owed = afterBlocks({ blocksDeclared: false, blocksDeclaredBy: {} });
    expect(shouldStop(owed, 'player', DEFAULT_STOPS)).toEqual({ stop: true, reason: 'your declareBlockers' });
  });

  it('not while another defender\'s blocks are owed — nobody can respond then', () => {
    const s = afterBlocks({ blocksDeclared: false, blocksDeclaredBy: { player: true },
      ai3Battlefield: [attacking(squirrel('ai3', 'a'), 'player'), attacking(squirrel('ai3', 'b'), 'ai2')] });
    expect(shouldStop(s, 'player', DEFAULT_STOPS)).toEqual({ stop: false, reason: 'nothing to respond with' });
  });

  it('not when nothing is aimed at you, nor with nothing to respond with', () => {
    expect(shouldStop(afterBlocks({ ai3Battlefield: [attacking(squirrel('ai3'), 'ai')], blocksDeclaredBy: { ai: true } }), 'player', DEFAULT_STOPS))
      .toEqual({ stop: false, reason: "no stop set for declareBlockers on an opponent's turn" });
    expect(shouldStop(afterBlocks({ playerHand: [] }), 'player', DEFAULT_STOPS))
      .toEqual({ stop: false, reason: 'nothing to respond with' });
  });

  it('NEVER turns it off, and the toggle\'s own answer stands when it is on', () => {
    expect(shouldStop(afterBlocks(), 'player', { ...DEFAULT_STOPS, mode: STOP_MODES.NEVER }).stop).toBe(false);
    const on = { ...DEFAULT_STOPS, opponentSteps: { ...DEFAULT_STOPS.opponentSteps, declareBlockers: true } };
    expect(shouldStop(afterBlocks(), 'player', on)).toEqual({ stop: true, reason: 'stop set for declareBlockers' });
  });

  it('at two seats too', () => {
    const s = twoSeat({ currentPhase: 'declareBlockers', blocksDeclared: true, blocksDeclaredBy: { player: true } });
    expect(shouldStop(s, 'player', DEFAULT_STOPS))
      .toEqual({ stop: true, reason: 'AI attacks you with "Chatterfang, Squirrel General" — the last window before combat damage' });
  });
});
