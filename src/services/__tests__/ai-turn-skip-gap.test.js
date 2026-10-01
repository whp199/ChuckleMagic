// 0.51.0 — the practice actor behind the idle predicate (services/
// aiTurnSkip.js `idleWindowSkip`). When engine/turnIdle.js says "nothing to
// do" and the practice actor would still act on the same view, the window is
// a 'gap' — a hole in the predicate — and the table asks the seat as before
// (and records the gap). The predicate is stubbed to "idle" here so the
// shadow is the only thing deciding; the board is one where the actor plays
// a land and casts a creature.

import { describe, it, expect, vi } from 'vitest';

vi.mock('../../engine/turnIdle', () => ({ seatPlayAvailable: vi.fn(() => null) }));

const { idleWindowSkip } = await import('../aiTurnSkip');
const { twoSeatState, island, forest, bears, emptyPool } = await import('./seats-prompts.fixture');

describe('idleWindowSkip — the practice shadow', () => {
  it('a window the predicate calls idle while the practice actor acts is a gap, with what it would have done', () => {
    const s = twoSeatState({
      currentPhase: 'main1', activePlayer: 'ai', priorityPlayer: 'ai', stack: [],
      aiHand: [forest('ai_h1', 'ai'), bears('ai_h2', 'ai')], aiBattlefield: [forest('ai_l1', 'ai')],
      aiGraveyard: [], aiExile: [], playerExile: [], aiCommandZone: { commander: null, taxCount: 0, inZone: false },
      hasPlayedLandThisTurn: false, landsPlayedThisTurn: 0, aiManaPool: emptyPool()
    });
    const skip = idleWindowSkip(s);
    expect(skip.kind).toBe('gap');
    expect(skip.practice).toContain('PLAY_LAND');
  });
  it('a window where the shadow only passes stays idle', () => {
    const s = twoSeatState({
      currentPhase: 'main2', activePlayer: 'ai', priorityPlayer: 'ai', stack: [],
      aiHand: [], aiBattlefield: [island('ai_l1', 'ai', true)], aiGraveyard: [], aiExile: [], playerExile: [],
      aiCommandZone: { commander: null, taxCount: 0, inZone: false },
      hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1, aiManaPool: emptyPool()
    });
    expect(idleWindowSkip(s)).toEqual({ kind: 'idle', reason: 'no land, spell or ability to use' });
  });
});
