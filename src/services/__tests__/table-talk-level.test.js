// 0.29.0 — how much the table talks. Every decision a seat makes carries a
// `dialogue` line, and the table used to post every one: a seat passing
// through the steps of its turn narrated each one. The player now picks a
// level — chatty, "only when it matters" (the default) or quiet — which both
// shapes what the model is asked for and filters what the table posts.

import { describe, it, expect } from 'vitest';
import {
  TALK_LEVELS, DEFAULT_TALK_LEVEL, SELECTIVE_PLAY_LINES_PER_TURN, talkLevelFrom, nextTalkLevel,
  isNoteworthyDecision, playLineAllowed, passOnlyDecision
} from '../tableTalk';
import { dialogueInstruction, compileGameStatePrompt } from '../gemini';
import { twoSeatState } from './seats-prompts.fixture';

describe('the stored level', () => {
  it('reads a stored level, the old mute as quiet, and defaults to selective', () => {
    expect(TALK_LEVELS).toEqual(['chatty', 'selective', 'quiet']);
    expect(DEFAULT_TALK_LEVEL).toBe('selective');
    expect(talkLevelFrom('chatty', 'false')).toBe('chatty');
    expect(talkLevelFrom(null, 'false')).toBe('quiet');
    expect(talkLevelFrom(null, 'true')).toBe('selective');
    expect(talkLevelFrom('loud', null)).toBe('selective');
  });
  it('the header button cycles chatty → selective → quiet → chatty', () => {
    expect(nextTalkLevel('chatty')).toBe('selective');
    expect(nextTalkLevel('selective')).toBe('quiet');
    expect(nextTalkLevel('quiet')).toBe('chatty');
    expect(nextTalkLevel(undefined)).toBe('quiet');
  });
});

describe('which remarks are posted', () => {
  const pass = [{ type: 'PASS_PHASE' }];
  const land = [{ type: 'PLAY_LAND', cardId: 'x' }, { type: 'PASS_PHASE' }];
  const tap = [{ type: 'TAP_CARD', cardId: 'x', addMana: 'G' }];
  const cast = [{ type: 'TAP_CARD', cardId: 'x', addMana: 'G' }, { type: 'CAST_SPELL', cardId: 'y' }];
  const attack = [{ type: 'DECLARE_ATTACK', cardId: 'z' }];
  it('a pass, a land drop or a mana tap is nothing worth a remark; a spell, an ability or an attack is', () => {
    expect(isNoteworthyDecision(pass)).toBe(false);
    expect(isNoteworthyDecision(land)).toBe(false);
    expect(isNoteworthyDecision(tap)).toBe(false);
    expect(isNoteworthyDecision([])).toBe(false);
    expect(isNoteworthyDecision(undefined)).toBe(false);
    expect(isNoteworthyDecision(cast)).toBe(true);
    expect(isNoteworthyDecision(attack)).toBe(true);
    expect(isNoteworthyDecision([{ type: 'ACTIVATE_ABILITY', cardId: 'q', abilityId: 'a' }])).toBe(true);
  });
  it('chatty posts every remark that rode a play, quiet none', () => {
    expect(playLineAllowed('chatty', { actions: land, linesThisTurn: 9 })).toBe(true);
    expect(playLineAllowed('chatty', { actions: cast, linesThisTurn: 9 })).toBe(true);
    expect(playLineAllowed('quiet', { actions: cast, linesThisTurn: 0 })).toBe(false);
  });
  it('0.51.0 fix pass 2 (the AI poker face) — a remark that rode a PASS is never posted, at any level', () => {
    // a window the table answers without asking the model passes in silence,
    // so a chatty seat that spoke while passing told the table it was asked
    for (const level of ['chatty', 'selective', 'quiet']) {
      expect(playLineAllowed(level, { actions: pass, linesThisTurn: 0 }), level).toBe(false);
      expect(playLineAllowed(level, { actions: [], linesThisTurn: 0 }), level).toBe(false);
      expect(playLineAllowed(level, { actions: tap, linesThisTurn: 0 }), level).toBe(false);
      expect(playLineAllowed(level, { linesThisTurn: 0 }), level).toBe(false);
    }
    expect(passOnlyDecision(pass)).toBe(true);
    expect(passOnlyDecision([{ type: 'PASS_PHASE', until: 'endOfTurn' }])).toBe(true);
    expect(passOnlyDecision([...tap, { type: 'PASS_PHASE' }])).toBe(true);
    expect(passOnlyDecision(undefined)).toBe(true);
    expect(passOnlyDecision(land)).toBe(false);
    expect(passOnlyDecision(cast)).toBe(false);
    expect(passOnlyDecision(attack)).toBe(false);
  });
  it('selective posts a remark only on a noteworthy decision, and at most two per seat per turn', () => {
    expect(SELECTIVE_PLAY_LINES_PER_TURN).toBe(2);
    expect(playLineAllowed('selective', { actions: pass, linesThisTurn: 0 })).toBe(false);
    expect(playLineAllowed('selective', { actions: land, linesThisTurn: 0 })).toBe(false);
    expect(playLineAllowed('selective', { actions: cast, linesThisTurn: 0 })).toBe(true);
    expect(playLineAllowed('selective', { actions: attack, linesThisTurn: 1 })).toBe(true);
    expect(playLineAllowed('selective', { actions: cast, linesThisTurn: 2 })).toBe(false);
  });
});

describe('what the model is asked for', () => {
  it('the dialogue field says what the level wants', () => {
    expect(dialogueInstruction('chatty')).toMatch(/fun remark/);
    expect(dialogueInstruction('chatty')).toMatch(/empty \(""\) when you only pass/);
    expect(dialogueInstruction('selective')).toMatch(/^Usually empty/);
    expect(dialogueInstruction('selective')).toMatch(/Passing priority/);
    expect(dialogueInstruction('quiet')).toMatch(/Leave this empty/);
  });
  it('the actor prompt carries the level it was compiled for, chatty when none is named', () => {
    const state = twoSeatState();
    const field = (prompt) => prompt.match(/"dialogue": (".*"),\n/)[1];
    expect(JSON.parse(field(compileGameStatePrompt(state, 'jace')))).toBe(dialogueInstruction('chatty'));
    expect(JSON.parse(field(compileGameStatePrompt(state, 'jace', { talkLevel: 'selective' })))).toBe(dialogueInstruction('selective'));
    expect(JSON.parse(field(compileGameStatePrompt(state, 'jace', { talkLevel: 'quiet' })))).toBe(dialogueInstruction('quiet'));
  });
});
