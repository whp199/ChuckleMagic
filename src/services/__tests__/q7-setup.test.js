// 0.2.2 Q7 — setup options: starting life totals.

import { describe, it, expect } from 'vitest';
import { initializeGame } from '../gameEngine';

const deck = (prefix) => Array.from({ length: 60 }, (_, i) => ({
  name: `${prefix} Card ${i}`, typeLine: 'Creature — Bear', manaCost: '{1}{G}',
  cmc: 2, power: '2', toughness: '2', rulesText: '', imageUrl: ''
}));

describe('initializeGame — starting life (0.2.2 Q7)', () => {
  it('defaults both sides to 40', () => {
    const s = initializeGame(deck('P'), deck('A'), null, null);
    expect(s.playerLife).toBe(40);
    expect(s.aiLife).toBe(40);
  });

  it('honors per-side starting life options', () => {
    const s = initializeGame(deck('P'), deck('A'), null, null, {
      startingLife: { player: 20, ai: 60 }
    });
    expect(s.playerLife).toBe(20);
    expect(s.aiLife).toBe(60);
  });

  it('clamps invalid values to a sane default', () => {
    const s = initializeGame(deck('P'), deck('A'), null, null, {
      startingLife: { player: 0, ai: 'not-a-number' }
    });
    expect(s.playerLife).toBe(40);
    expect(s.aiLife).toBe(40);
  });
});
