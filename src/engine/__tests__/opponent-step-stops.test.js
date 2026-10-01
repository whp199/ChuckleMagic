// 0.51.0 — stops on OPPONENTS' turns: Arena's second row.
//
// Until now the empty-stack branch of `shouldStop` auto-passed every step of
// another seat's turn except its end step, with the reason "nothing to
// respond to" — reached only AFTER `canRespond` had said there was. The
// Beamtown Bullies is the reported case: its {T} targets "opponent whose turn
// it is", so it is legal ONLY on an opponent's turn, and the table never
// stopped anywhere it could be used. `opponentSteps` is the row that says
// where to wait; `stepStopPending` is the question the step-walking timers
// now ask before they end a step, so a stop that fires is not walked over a
// beat later.
//
// Every oracle string comes from the real fixture or is real Scryfall text.

import { describe, it, expect } from 'vitest';
import fixture from './fixtures/opponent-reanimation.json';
import { shouldStop, normalizeStops, stepStopPending, stopPlayHint, DEFAULT_STOPS, STOP_STEPS, STOP_MODES } from '../stops';
import { STOP_STEPS as PHASE_STOP_STEPS, STEPS } from '../phases';
import { noteSpellStopSeen } from '../../services/tableSeats';

const SEATS = ['player', 'ai', 'ai2', 'ai3'];
const emptyPool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });
const counterspell = { instanceId: 'player_c1', owner: 'player', name: 'Counterspell', typeLine: 'Instant', manaCost: '{U}{U}', cmc: 2, rulesText: 'Counter target spell.' };
const island = (id) => ({ instanceId: 'player_' + id, owner: 'player', name: 'Island', typeLine: 'Basic Land — Island', rulesText: '', tapped: false });
const bear = (seat, id, over = {}) => ({ instanceId: seat + '_' + id, owner: seat, name: 'Bear ' + id, typeLine: 'Creature — Bear', rulesText: '', keywords: [], power: '2', toughness: '2', counters: 0, tapped: false, summoningSickness: false, ...over });

/** A four-seat table, ai2's upkeep, the human holding Counterspell with UU up. */
const fourSeat = (over = {}) => {
  const s = {
    turnOrder: SEATS,
    seats: { player: { kind: 'human', personaId: null }, ai: { kind: 'ai', personaId: 'jace' }, ai2: { kind: 'ai', personaId: 'liliana' }, ai3: { kind: 'ai', personaId: 'chandra' } },
    stack: [], logHistory: [], turnNumber: 5, currentPhase: 'upkeep', activePlayer: 'ai2', priorityPlayer: 'player',
    passedInSuccession: 0, attackersDeclared: false, spellStopsThisTurn: 0, spellStopIds: []
  };
  SEATS.forEach(seat => {
    s[seat + 'Battlefield'] = []; s[seat + 'Hand'] = []; s[seat + 'Graveyard'] = []; s[seat + 'Exile'] = []; s[seat + 'Library'] = [];
    s[seat + 'Life'] = 40; s[seat + 'ManaPool'] = emptyPool(); s[seat + 'CommandZone'] = { commander: null, taxCount: 0, inZone: false };
  });
  s.playerHand = [counterspell];
  s.playerBattlefield = [island('l1'), island('l2')];
  return { ...s, ...over };
};
/** The same at two seats, the AI's turn. */
const twoSeat = (over = {}) => {
  const s = fourSeat();
  ['ai2', 'ai3'].forEach(seat => Object.keys(s).filter(k => k.startsWith(seat)).forEach(k => delete s[k]));
  delete s.turnOrder; delete s.spellStopsThisTurn; delete s.spellStopIds;
  s.seats = { player: { kind: 'human', personaId: null }, ai: { kind: 'ai', personaId: 'jace' } };
  s.activePlayer = 'ai';
  return { ...s, ...over };
};
/** Settings with exactly one opponents' step marked. */
const only = (step, extra = {}) => ({ ...DEFAULT_STOPS, opponentSteps: { ...Object.fromEntries(STOP_STEPS.map(s => [s, false])), [step]: true }, ...extra });
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: side + '_' + name.replace(/\W+/g, '_'), owner: side, enteredAt: 1, counters: {}, tapped: false, summoningSickness: false, ...extra });
const BULLIES = 'The Beamtown Bullies', REAPER = 'Ebonblade Reaper', TEYSA = 'Teysa Karlov';

describe('0.51.0 — the two rows', () => {
  it('a stop can be set on every step that grants priority, on your turn and on opponents\'', () => {
    expect(STOP_STEPS).toEqual(['upkeep', 'draw', 'main1', 'beginCombat', 'declareAttackers', 'declareBlockers', 'combatDamage', 'endCombat', 'main2', 'end']);
    expect(STOP_STEPS).toBe(PHASE_STOP_STEPS);
    expect(STEPS.filter(s => !STOP_STEPS.includes(s))).toEqual(['untap']);
    expect(Object.isFrozen(STOP_STEPS)).toBe(true);
    expect(Object.keys(DEFAULT_STOPS.opponentSteps)).toEqual([...STOP_STEPS]);
    expect(STOP_STEPS.filter(s => DEFAULT_STOPS.opponentSteps[s])).toEqual(['end']);
    expect(normalizeStops(undefined)).toEqual(DEFAULT_STOPS);
  });
  it('a blob from before the row carries its end-step choice into it; once the row exists it is never re-derived', () => {
    expect(normalizeStops({ steps: { end: false } }).opponentSteps.end).toBe(false);
    expect(normalizeStops({ steps: { end: true } }).opponentSteps.end).toBe(true);
    expect(normalizeStops({ mode: STOP_MODES.FULL }).opponentSteps).toEqual(DEFAULT_STOPS.opponentSteps);
    expect(normalizeStops({ steps: { end: false }, opponentSteps: { end: true } }).opponentSteps.end).toBe(true);
    const partial = normalizeStops({ opponentSteps: { upkeep: true } });
    expect(partial.opponentSteps).toMatchObject({ upkeep: true, end: true, main1: false });
    expect(partial.steps).toEqual(DEFAULT_STOPS.steps);
    expect(normalizeStops({ opponentSteps: { upkeep: 'yes', end: 0, draw: null } }).opponentSteps).toMatchObject({ upkeep: true, end: false, draw: false });
    expect(normalizeStops({ opponentSteps: null, steps: { end: false } }).opponentSteps.end).toBe(false);
    // keys are limited to the stop steps
    expect(Object.keys(normalizeStops({ opponentSteps: { untap: true, cleanup: true, bogus: true } }).opponentSteps)).toEqual([...STOP_STEPS]);
    // a round trip through the stored JSON is the identity
    const set = normalizeStops({ opponentSteps: { beginCombat: true } });
    expect(normalizeStops(JSON.parse(JSON.stringify(set)))).toEqual(set);
  });
});

describe('0.51.0 — a stop on an opponent\'s step', () => {
  it.each(STOP_STEPS.filter(s => !['end', 'declareBlockers', 'combatDamage'].includes(s)))('%s stops at two seats and on every opponent\'s turn at four', step => {
    expect(shouldStop(twoSeat({ currentPhase: step }), 'player', only(step))).toEqual({ stop: true, reason: 'stop set for ' + step });
    ['ai', 'ai2', 'ai3'].forEach(seat =>
      expect(shouldStop(fourSeat({ currentPhase: step, activePlayer: seat }), 'player', only(step)), seat).toEqual({ stop: true, reason: 'stop set for ' + step }));
    // ...and nowhere without it — the old answer, with an honest reason.
    expect(shouldStop(fourSeat({ currentPhase: step }), 'player', DEFAULT_STOPS)).toEqual({ stop: false, reason: 'no stop set for ' + step + " on an opponent's turn" });
  });
  it('declare blockers and combat damage only exist with something attacking (CR 508.8)', () => {
    ['declareBlockers', 'combatDamage'].forEach(step => {
      expect(shouldStop(fourSeat({ currentPhase: step }), 'player', only(step)).reason).toMatch(/nothing is attacking/);
      const fight = fourSeat({ currentPhase: step, attackersDeclared: true, blocksDeclared: true, ai2Battlefield: [bear('ai2', 'a', { attacking: true, tapped: true, attackingPlayer: 'ai3' })] });
      expect(shouldStop(fight, 'player', only(step))).toEqual({ stop: true, reason: 'stop set for ' + step });
    });
  });
  it('is still gated on a play: nothing to respond with, no stop', () => {
    expect(shouldStop(fourSeat({ playerHand: [], playerBattlefield: [] }), 'player', only('upkeep'))).toEqual({ stop: false, reason: 'nothing to respond with' });
  });
  it('the rows never leak into each other', () => {
    const mine = { ...DEFAULT_STOPS, steps: { ...DEFAULT_STOPS.steps, upkeep: true } };
    expect(shouldStop(fourSeat({ activePlayer: 'player' }), 'player', mine).stop).toBe(true);
    expect(shouldStop(fourSeat(), 'player', mine).stop).toBe(false);
    expect(shouldStop(fourSeat({ activePlayer: 'player' }), 'player', only('upkeep')).stop).toBe(false);
  });
  it('the opponents\' End stop is the row\'s, filtered by whose end step you wait at', () => {
    const off = only('main1');
    ['ai', 'ai2', 'ai3'].forEach(seat => expect(shouldStop(fourSeat({ currentPhase: 'end', activePlayer: seat }), 'player', { ...off, endStepStopPolicy: 'every' }).stop, seat).toBe(false));
    expect(shouldStop(fourSeat({ currentPhase: 'end', activePlayer: 'ai3' }), 'player', DEFAULT_STOPS)).toEqual({ stop: true, reason: 'stop set for end' });
    expect(shouldStop(fourSeat({ currentPhase: 'end', activePlayer: 'ai2' }), 'player', DEFAULT_STOPS).reason).toMatch(/not the end step you wait at/);
    // your own end step is your row's alone
    expect(shouldStop(fourSeat({ currentPhase: 'end', activePlayer: 'player' }), 'player', off)).toEqual({ stop: true, reason: 'stop set for end' });
  });
  it('FULL, NEVER and holding priority answer as they always did', () => {
    expect(shouldStop(fourSeat({ playerHand: [], playerBattlefield: [] }), 'player', { ...DEFAULT_STOPS, mode: STOP_MODES.FULL }).stop).toBe(true);
    expect(shouldStop(fourSeat(), 'player', only('upkeep', { mode: STOP_MODES.NEVER })).stop).toBe(false);
    expect(shouldStop(fourSeat({ holdingPriority: true }), 'player', DEFAULT_STOPS)).toEqual({ stop: true, reason: 'holding priority' });
  });
  it('an empty-stack step stop never spends the opponent-spell budget (4D)', () => {
    const s = fourSeat();
    expect(shouldStop(s, 'player', only('upkeep')).stop).toBe(true);
    expect(noteSpellStopSeen({ turn: 5, ids: [] }, s, 'player').counted).toBe(false);
    const threat = { ...s, currentPhase: 'main1', stack: [{ instanceId: 'stack_x', controller: 'ai2', card: { name: 'Cultivate' } }] };
    expect(shouldStop(threat, 'player', only('upkeep'))).toEqual({ stop: true, reason: 'an opponent object is on the stack' });
  });
});

describe('0.51.0 — The Beamtown Bullies, the reported case', () => {
  const at = (step, over = {}) => fourSeat({ currentPhase: step, playerHand: [], playerBattlefield: [card(BULLIES, 'player')], playerGraveyard: [card(REAPER, 'player')], ...over });
  it('its {T} is an opponent\'s-turn play, so an opponents\' Begin Combat stop waits for it', () => {
    expect(shouldStop(at('beginCombat'), 'player', DEFAULT_STOPS).stop).toBe(false);
    expect(shouldStop(at('beginCombat'), 'player', only('beginCombat'))).toEqual({ stop: true, reason: 'stop set for beginCombat' });
    expect(shouldStop(at('upkeep'), 'player', only('upkeep'))).toEqual({ stop: true, reason: 'stop set for upkeep' });
    expect(stopPlayHint(at('beginCombat'), 'player')).toEqual({ kind: 'ability', name: BULLIES });
  });
  it('and only while it can be activated: tapped, no target, or your own turn — no stop', () => {
    expect(shouldStop(at('beginCombat', { playerBattlefield: [card(BULLIES, 'player', { tapped: true })] }), 'player', only('beginCombat')).reason).toBe('nothing to respond with');
    expect(shouldStop(at('beginCombat', { playerGraveyard: [card(TEYSA, 'player')] }), 'player', only('beginCombat')).reason).toBe('nothing to respond with');
    const own = { ...DEFAULT_STOPS, steps: { ...DEFAULT_STOPS.steps, beginCombat: true } };
    expect(shouldStop(at('beginCombat', { activePlayer: 'player' }), 'player', own).reason).toBe('nothing to respond with');
    expect(stopPlayHint(at('beginCombat', { playerGraveyard: [] }), 'player')).toBe(null);
  });
  it('the hint names a spell when the play is a spell', () => {
    expect(stopPlayHint(fourSeat(), 'player')).toEqual({ kind: 'spell', name: 'Counterspell' });
  });
});

describe('0.51.0 — stepStopPending: what a step-walking timer asks', () => {
  it('holds the walk while the stop is still ahead of the human in the round', () => {
    const s = fourSeat({ priorityPlayer: 'ai2' });
    expect(stepStopPending(s, 'player', only('upkeep'))).toBe(true);
    expect(stepStopPending(s, 'player', DEFAULT_STOPS)).toBe(false);
    expect(stepStopPending({ ...s, priorityPlayer: 'player' }, 'player', only('upkeep'))).toBe(true);
    // an opponent's end step under the defaults is the one shipped stop the
    // 1-second AI end-step walk used to close (two seats: the one opponent)
    expect(stepStopPending(twoSeat({ currentPhase: 'end', priorityPlayer: 'ai' }), 'player', DEFAULT_STOPS)).toBe(true);
  });
  it('never holds for FULL or NEVER, an untap, a busy stack or a departed seat', () => {
    const s = fourSeat({ priorityPlayer: 'ai2' });
    expect(stepStopPending(s, 'player', only('upkeep', { mode: STOP_MODES.FULL }))).toBe(false);
    expect(stepStopPending(s, 'player', only('upkeep', { mode: STOP_MODES.NEVER }))).toBe(false);
    expect(stepStopPending({ ...s, priorityPlayer: null }, 'player', only('upkeep'))).toBe(false);
    expect(stepStopPending({ ...s, stack: [{ instanceId: 'x', controller: 'ai2', card: { name: 'C' } }] }, 'player', only('upkeep'))).toBe(false);
    const gone = { ...s, seats: { ...s.seats, player: { ...s.seats.player, eliminated: { reason: 'life' } } } };
    expect(stepStopPending(gone, 'player', only('upkeep'))).toBe(false);
    expect(stepStopPending({ ...s, gameOver: true }, 'player', only('upkeep'))).toBe(false);
    expect(stepStopPending(null, 'player', only('upkeep'))).toBe(false);
  });
  it('holds for a human holding priority, whatever the mode', () => {
    const s = fourSeat({ holdingPriority: true });
    expect(stepStopPending(s, 'player', { ...DEFAULT_STOPS, mode: STOP_MODES.NEVER })).toBe(true);
    // ...but a hold flag left on while someone ELSE holds priority is not a hold.
    expect(stepStopPending({ ...s, priorityPlayer: 'ai2' }, 'player', DEFAULT_STOPS)).toBe(false);
  });
  it('the empty combat steps do not hold the auto-advance (CR 508.8)', () => {
    expect(stepStopPending(fourSeat({ currentPhase: 'declareBlockers', priorityPlayer: 'ai2' }), 'player', only('declareBlockers'))).toBe(false);
    expect(stepStopPending(fourSeat({ currentPhase: 'beginCombat', priorityPlayer: 'ai2' }), 'player', only('beginCombat'))).toBe(true);
  });
});
