// 0.101.0 — the opening of a two-player match (engine/twoPlayerOpening.js):
// the starting player has no draw step on their first turn (CR 103.8a), and
// only there. Played on real states from the setup through `progressPhase`,
// with each player starting; a pod, an older save and a test board are the
// games in which nobody skips.
import { describe, it, expect } from 'vitest';
import { initializeGame, initializeGameFromSeats, progressPhase } from '../../services/gameEngine';
import { mulliganBottomCount } from '../../services/tableSeats';
import { beginOpeningHandActions } from '../openingHand';
import { stepsAhead } from '../phases';
import { viewFor, fromView } from '../mirror';
import { isTwoPlayerOpening } from '../twoPlayerOpening';
import { zoneKey, seatsOf } from '../seats';

const deck = (prefix, n = 30) => Array.from({ length: n }, (_, i) => ({ name: `${prefix} ${i}`, typeLine: 'Artifact', rulesText: '' }));
const duel = (firstSeat) => initializeGame(deck('P'), deck('A'), null, null, { firstSeat });
const pod = (n, firstSeat = 'player') => initializeGameFromSeats({ pod: {
  seats: ['player', 'ai', 'ai2', 'ai3'].slice(0, n).map(id => ({ id, kind: id === 'player' ? 'human' : 'ai', deck: deck(id) })), firstSeat
} });
const hand = (state, seat) => state[zoneKey(seat, 'Hand')].length;
const keep = (state) => beginOpeningHandActions({
  ...state, ...Object.fromEntries(seatsOf(state).map(seat => [zoneKey(seat, 'MulliganState'), 'kept']))
});

/** Walks from the untap step of turn 1 to the end of the `turns`th turn: per turn its seat, its steps and the hand it held in its main phase. */
const playTurns = (state, turns) => {
  const out = [];
  let s = state;
  for (let i = 0; i < turns; i++) {
    const seat = s.activePlayer;
    const steps = [];
    let main = null;
    do {
      steps.push(s.currentPhase);
      if (s.currentPhase === 'main1') main = hand(s, seat);
      s = progressPhase(s);
    } while (s.activePlayer === seat);
    out.push({ seat, steps, main });
  }
  return { turns: out, state: s };
};

describe('a two-player match: the starting player skips their first draw step', () => {
  it.each([['player', 'ai'], ['ai', 'player']])('%s starts: seven cards on turn 1, eight for %s, and both draw from then on', (first, second) => {
    const { turns, state } = playTurns(keep(duel(first)), 4);
    expect(turns.map(t => [t.seat, t.main])).toEqual([[first, 7], [second, 8], [first, 8], [second, 9]]);
    expect(turns.map(t => t.steps.includes('draw'))).toEqual([false, true, true, true]);
    expect(turns[0].steps.slice(0, 3)).toEqual(['untap', 'upkeep', 'main1']);
    const label = first === 'player' ? 'PLAYER' : 'AI';
    expect(state.logHistory.filter(l => /skips the draw step/.test(l))).toEqual([
      `${label} skips the draw step: in a two-player game, the player who goes first does not draw on their first turn.`
    ]);
    expect(state.logHistory.filter(l => /DRAW Phase/.test(l)).length).toBe(3);
  });

  it('the opening ends with the first turn, even when that turn never reaches its draw step', () => {
    const cutShort = { ...duel('player'), currentPhase: 'end' };       // "end the turn" in the upkeep
    const next = progressPhase(cutShort);
    expect([next.activePlayer, isTwoPlayerOpening(next)]).toEqual(['ai', false]);
    const drew = progressPhase(progressPhase(next));
    expect([drew.currentPhase, hand(drew, 'ai')]).toEqual(['draw', 8]);
  });

  it('a second draw step on that turn is a real one', () => {
    let s = progressPhase(progressPhase(keep(duel('player'))));        // untap, upkeep, main 1
    expect([s.currentPhase, hand(s, 'player')]).toEqual(['main1', 7]);
    s = progressPhase({ ...s, phaseQueue: ['draw', 'main2', 'end'] });
    expect([s.currentPhase, hand(s, 'player')]).toEqual(['draw', 8]);
  });

  it('a pass to "Main 1" does not count the step the turn does not have, so it stops there', () => {
    const upkeep = progressPhase(keep(duel('player')));
    expect(stepsAhead(upkeep).slice(0, 2)).toEqual(['main1', 'beginCombat']);
    let walked = upkeep;
    for (let i = stepsAhead(upkeep).indexOf('main1') + 1; i > 0; i--) walked = progressPhase(walked);
    expect(walked.currentPhase).toBe('main1');
    // Anywhere else the draw step is ahead as it always was, the additional ones too.
    expect(stepsAhead({ ...upkeep, twoPlayerOpening: undefined }).slice(0, 2)).toEqual(['draw', 'main1']);
    expect(stepsAhead({ ...upkeep, phaseQueue: ['draw', 'main1', 'draw', 'end'] })).toEqual(['main1', 'draw', 'end']);
  });

  it('the flag survives a save and names no seat, so the seat mirror leaves it alone', () => {
    const start = duel('ai');
    expect(isTwoPlayerOpening(JSON.parse(JSON.stringify(start)))).toBe(true);
    expect(isTwoPlayerOpening(viewFor(start, 'player'))).toBe(true);
    expect(isTwoPlayerOpening(fromView(viewFor(start, 'player'), 'player'))).toBe(true);
  });
});

describe('every other game: nobody skips', () => {
  it.each([[3, 'player'], [4, 'player'], [4, 'ai2']])('%i seats, %s first: everybody draws on their first turn', (n, first) => {
    const start = keep(pod(n, first));
    expect('twoPlayerOpening' in start).toBe(false);
    const { turns, state } = playTurns(start, n);
    expect(turns[0].seat).toBe(first);
    expect(turns.map(t => t.main)).toEqual(Array(n).fill(8));
    expect(state.logHistory.join('\n')).not.toMatch(/skips the draw step/);
    expect(mulliganBottomCount(start, 1)).toBe(0);
  });

  it('a match saved by an older version keeps the rules it was dealt under', () => {
    const old = keep(duel('player'));
    delete old.twoPlayerOpening;
    const { turns } = playTurns(old, 2);
    expect(turns.map(t => t.main)).toEqual([8, 8]);
    expect(mulliganBottomCount(old, 1)).toBe(0);
  });
});

describe('the log says who plays first', () => {
  it.each([['a duel', duel('player'), 'PLAYER'], ['a duel the AI leads', duel('ai'), 'AI'], ['a pod', pod(4, 'ai3'), 'AI3']])('%s', (_, start, label) => {
    expect(keep(start).logHistory.slice(-3)).toEqual(['Mulligan phase complete.', `${label} goes first.`, 'Turn 1 begins.']);
  });
});
