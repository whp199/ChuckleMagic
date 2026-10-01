// 0.51.0 — the practice actor's pass-through (services/dummyAi.js): in its
// declare-attackers step, a seat that holds its creatures back, has no
// further combat queued, and whose second main phase would only pass on the
// same board closes with `{ type: 'PASS_PHASE', until: 'endOfTurn' }` — the
// table then does not ask it for that main phase. Every other pass is the
// plain one it always was. Every oracle string is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { generateDummyActions } from '../dummyAi';
import { validateAiAction } from '../aiValidation';
import { viewFor } from '../../engine/mirror';
import { twoSeatState, fourSeatState, forest, bears, serra, knight, cultivate, emptyPool } from './seats-prompts.fixture';

/**
 * The AI's declare-attackers step on turn 3: one Grizzly Bears against the
 * player's untapped Serra Angel and Silverback Knight — out-blocked, so the
 * practice actor holds back. `over` changes the hand, the lands, the turn.
 */
const holdBack = (over = {}) => twoSeatState({
  currentPhase: 'declareAttackers', activePlayer: 'ai', priorityPlayer: 'ai', stack: [], turnNumber: 3,
  aiHand: [], aiBattlefield: [bears('ai_b1', 'ai'), forest('ai_l1', 'ai', true), forest('ai_l2', 'ai', true), forest('ai_l3', 'ai', true)],
  playerBattlefield: [serra('player_serra', 'player'), knight('player_knight', 'player')],
  aiGraveyard: [], aiExile: [], playerExile: [], aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1, aiManaPool: emptyPool(), attackersDeclared: false,
  ...over
});
const last = (res) => res.actions[res.actions.length - 1];

describe('practice pass-through from declare attackers', () => {
  it('holding back with nothing to cast afterwards: the closing pass sits out the turn', () => {
    const res = generateDummyActions(holdBack());
    expect(res.actions.filter(a => a.type === 'DECLARE_ATTACK')).toEqual([]);
    expect(res.thoughtProcess).toContain('Holding my creatures back this turn.');
    expect(last(res)).toEqual({ type: 'PASS_PHASE', until: 'endOfTurn' });
    // …and the validator keeps it, so the table's executor sees it.
    expect(validateAiAction(holdBack(), last(res)).action).toEqual({ type: 'PASS_PHASE', until: 'endOfTurn' });
  });
  it('holding back with a spell the second main phase would cast: a plain pass', () => {
    const res = generateDummyActions(holdBack({
      aiHand: [cultivate('ai_h1', 'ai')],
      aiBattlefield: [bears('ai_b1', 'ai'), forest('ai_l1', 'ai'), forest('ai_l2', 'ai'), forest('ai_l3', 'ai')]
    }));
    expect(res.actions.filter(a => a.type === 'DECLARE_ATTACK')).toEqual([]);
    expect(last(res)).toEqual({ type: 'PASS_PHASE' });
  });
  it('holding back with another combat queued: a plain pass', () => {
    const res = generateDummyActions(holdBack({ extraCombats: [{ after: 'main2' }] }));
    expect(last(res)).toEqual({ type: 'PASS_PHASE' });
  });
  it('attacking: a plain pass (the second main phase is still asked)', () => {
    const res = generateDummyActions(holdBack({ turnNumber: 7 }));
    expect(res.actions.some(a => a.type === 'DECLARE_ATTACK')).toBe(true);
    expect(last(res)).toEqual({ type: 'PASS_PHASE' });
  });
  it('a main-phase pass is unchanged', () => {
    expect(last(generateDummyActions(holdBack({ currentPhase: 'main2' })))).toEqual({ type: 'PASS_PHASE' });
    expect(last(generateDummyActions(holdBack({ currentPhase: 'main1' })))).toEqual({ type: 'PASS_PHASE' });
  });
  it('the same on a pod seat\'s view', () => {
    const view = viewFor(fourSeatState({
      currentPhase: 'declareAttackers', activePlayer: 'ai3', priorityPlayer: 'ai3', stack: [], turnNumber: 3,
      ai3Battlefield: [bears('ai3_b1', 'ai3'), forest('ai3_l1', 'ai3', true)],
      playerBattlefield: [serra('player_serra', 'player'), knight('player_knight', 'player')],
      aiBattlefield: [serra('ai_serra', 'ai'), knight('ai_knight', 'ai')],
      ai2Battlefield: [serra('ai2_serra', 'ai2'), knight('ai2_knight', 'ai2')],
      hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1
    }), 'ai3');
    expect(last(generateDummyActions(view))).toEqual({ type: 'PASS_PHASE', until: 'endOfTurn' });
  });
});
