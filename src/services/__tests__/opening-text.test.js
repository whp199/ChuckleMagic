// 0.101.0 — the opening screen's sentences (services/openingText.js), read
// off states the setup deals, so a sentence that stops matching the rule the
// table applies fails here.
import { describe, it, expect } from 'vitest';
import { initializeGame, initializeGameFromSeats } from '../gameEngine';
import { mulliganBottomCount } from '../tableSeats';
import { whoGoesFirst, mulliganRule, keepCost } from '../openingText';

const deck = Array.from({ length: 10 }, (_, i) => ({ name: `Card ${i}`, typeLine: 'Artifact' }));
const duel = (firstSeat, seats) => initializeGame(deck, deck, null, null, { firstSeat, seats });
const pod = (firstSeat) => initializeGameFromSeats({ pod: {
  seats: ['player', 'ai', 'ai2'].map(id => ({ id, kind: id === 'player' ? 'human' : 'ai', deck })), firstSeat
} });
const nameOf = (state, seat) => ({ player: 'Vraska', ai: 'Jace', ai2: 'Liliana' })[seat];

describe('who goes first', () => {
  it('a duel: names the player who starts and says they skip a draw', () => {
    expect(whoGoesFirst(duel('player'), nameOf)).toBe('You go first, so you do not draw a card on your first turn.');
    expect(whoGoesFirst(duel('ai'), nameOf)).toBe('Jace goes first and does not draw a card on that first turn.');
  });
  it('an AI in your seat is named, not called you', () => {
    expect(whoGoesFirst(duel('player', { player: { kind: 'ai', personaId: 'vraska' } }), nameOf)).toBe('Vraska goes first and does not draw a card on that first turn.');
  });
  it('a pod: only who starts — nobody skips a draw there', () => {
    expect(whoGoesFirst(pod('player'), nameOf)).toBe('You go first.');
    expect(whoGoesFirst(pod('ai2'), nameOf)).toBe('Liliana goes first.');
  });
});

describe('what a mulligan costs', () => {
  it('a duel never calls a mulligan free', () => {
    const s = duel('player');
    expect(mulliganRule(s)).toBe('Each mulligan draws a new seven. When you keep, put one card on the bottom for each mulligan.');
    expect([0, 1, 2].map(n => keepCost(s, n))).toEqual([
      'Keep these seven, or draw a new seven and put one on the bottom.',
      'Keeping puts 1 card on the bottom.',
      'Keeping puts 2 cards on the bottom.'
    ]);
  });
  it('a pod keeps its free first one, word for word', () => {
    const s = pod('player');
    expect(mulliganRule(s)).toBe('First mulligan is free; after that, draw seven and put one card on the bottom for each extra mulligan.');
    expect([0, 1, 2, 3].map(n => keepCost(s, n))).toEqual([
      'Keep these seven, or mulligan once for free.',
      'Your mulligan was free: keeping keeps all seven.',
      'Keeping puts 1 card on the bottom.',
      'Keeping puts 2 cards on the bottom.'
    ]);
  });
  it('the number said is the number asked for', () => {
    for (const s of [duel('player'), pod('ai')]) {
      for (let n = 0; n < 12; n++) {
        const bottom = mulliganBottomCount(s, n);
        expect(keepCost(s, n).includes(`Keeping puts ${bottom} card`)).toBe(bottom > 0);
      }
    }
  });
});
