// 0.7.19 — the AI's side of cycling: CYCLE_CARD.
//
// This is the first action that moves a card out of `aiHand` outside
// CAST_SPELL, so hand membership is re-checked in BOTH places — the validator
// when the proposal arrives, and the executor when the cost is actually paid.
// A proposal made against a stale board is the known LLM failure mode, and the
// two checks are not redundant: the executor runs after every earlier action in
// the same queue has already mutated the state.
//
// Multikicker's AI policy is here too. It is greedy-max, on squad's terms
// exactly: every payment buys a counter that is pure upside on both corpus
// cards, so there is nothing for a model to decide.

import { describe, it, expect } from 'vitest';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';
import { KNOWN_ACTION_TYPES, RESPONSE_ACTION_TYPES } from '../../services/gemini';
import { realCard } from './real-cards';

const mk = (key, id, owner = 'ai') => realCard(key, { instanceId: id, owner });

const island = (id) => ({
  instanceId: id, name: 'Island', typeLine: 'Basic Land — Island',
  rulesText: '({T}: Add {U}.)', tapped: false, counters: 0, owner: 'ai'
});
const mountain = (id) => ({
  instanceId: id, name: 'Mountain', typeLine: 'Basic Land — Mountain',
  rulesText: '({T}: Add {R}.)', tapped: false, counters: 0, owner: 'ai'
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  playerLife: 40, aiLife: 40,
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  stack: [], logHistory: [], currentPhase: 'main1',
  activePlayer: 'ai', turnNumber: 5, landsPlayedThisTurn: 0,
  ...over
});

describe('the action reaches the executor at all', () => {
  it('CYCLE_CARD is in the schema gate — otherwise it is silently dropped', () => {
    // The gate that swallowed ACTIVATE_ABILITY for a whole release.
    expect(KNOWN_ACTION_TYPES.has('CYCLE_CARD')).toBe(true);
  });

  it('…and in the priority-window set, because cycling is instant-speed', () => {
    expect(RESPONSE_ACTION_TYPES.has('CYCLE_CARD')).toBe(true);
  });
});

describe('the validator re-derives the ability from the card', () => {
  const withCave = (over = {}) => baseState({
    aiHand: [mk('forgotten cave', 'fc')],
    aiBattlefield: [mountain('m1')],
    ...over
  });

  it('accepts a real cycling card in hand and stamps the abilityId', () => {
    const r = validateAiAction(withCave(), { type: 'CYCLE_CARD', cardId: 'fc' });
    expect(r.ok).toBe(true);
    expect(r.action.abilityId).toBeTruthy();
  });

  it('refuses a card that is not in the AI\'s hand', () => {
    const s = baseState({ aiGraveyard: [mk('forgotten cave', 'fc')] });
    const r = validateAiAction(s, { type: 'CYCLE_CARD', cardId: 'fc' });
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/not in the AI's hand/i);
  });

  it('refuses a card with no cycling ability', () => {
    const s = baseState({ aiHand: [mk('sol ring', 'sr')] });
    const r = validateAiAction(s, { type: 'CYCLE_CARD', cardId: 'sr' });
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/no cycling ability/i);
  });

  it('refuses Shark Typhoon — the X-cost cycling fence binds the AI too', () => {
    const s = baseState({ aiHand: [mk('shark typhoon', 'st')] });
    expect(validateAiAction(s, { type: 'CYCLE_CARD', cardId: 'st' }).ok).toBe(false);
  });
});

describe('the executor pays for real', () => {
  const cycleCave = (lands) => {
    const s = baseState({
      aiHand: [mk('forgotten cave', 'fc')],
      aiBattlefield: Array.from({ length: lands }, (_, i) => mountain(`m${i}`)),
      aiLibrary: [mk('sol ring', 'lib1')]
    });
    return applyAiAction(s, { type: 'CYCLE_CARD', cardId: 'fc' }, {});
  };

  it('discards the card, taps for the cost and pushes the ability', () => {
    const { state } = cycleCave(1);
    expect(state.aiHand.map(c => c.instanceId)).not.toContain('fc');
    expect(state.aiGraveyard.map(c => c.instanceId)).toContain('fc');
    expect(state.aiBattlefield.every(c => c.tapped)).toBe(true);
    expect(state.stack).toHaveLength(1);
    expect(state.stack[0].card.isAbility).toBe(true);
    expect(state.stack[0].controller).toBe('ai');
  });

  it('is BLOCKED when the mana cannot be solved — nothing is spent', () => {
    const res = cycleCave(0);
    const { state } = res;
    expect(state.aiHand.map(c => c.instanceId)).toContain('fc');
    expect(state.aiGraveyard).toHaveLength(0);
    expect(state.stack).toHaveLength(0);
    // 0.51.0 fix pass 2 — the refusal is the seat's own (`notes`), not a public log line.
    expect(res.notes.some(l => /\[Validator\] Blocked AI cycling/.test(l))).toBe(true);
    expect(state.logHistory.some(l => /\[Validator\]/.test(l))).toBe(false);
  });

  it('refuses a stale proposal — the card left the hand earlier in the queue', () => {
    const s = baseState({
      aiHand: [],
      aiGraveyard: [mk('forgotten cave', 'fc')],
      aiBattlefield: [mountain('m1')]
    });
    const { state } = applyAiAction(s, { type: 'CYCLE_CARD', cardId: 'fc' }, {});
    expect(state.stack).toHaveLength(0);
    expect(state.aiBattlefield[0].tapped).toBe(false);
  });

  it('emits the cycle event — Fractured Sanity mills the player', () => {
    const s = baseState({
      aiHand: [mk('fractured sanity', 'fs')],
      aiBattlefield: [island('i1'), island('i2')],
      playerLibrary: [1, 2, 3, 4, 5].map(n => realCard('sol ring', { instanceId: `p${n}`, owner: 'player' }))
    });
    const { state } = applyAiAction(s, { type: 'CYCLE_CARD', cardId: 'fs' }, {});
    expect(state.aiGraveyard.map(c => c.instanceId)).toContain('fs');
    expect(state.playerLibrary).toHaveLength(1);
    expect(state.playerGraveyard).toHaveLength(4);
  });

  it('a landcycling card resolves its search deterministically for the AI', () => {
    const s = baseState({
      aiHand: [mk('ash barrens', 'ab')],
      aiBattlefield: [mountain('m1')],
      aiLibrary: [
        { instanceId: 'basic1', name: 'Forest', typeLine: 'Basic Land — Forest', owner: 'ai', counters: 0 },
        { instanceId: 'spell1', name: 'Sol Ring', typeLine: 'Artifact', owner: 'ai', counters: 0 }
      ]
    });
    const cycled = applyAiAction(s, { type: 'CYCLE_CARD', cardId: 'ab' }, {});
    expect(cycled.state.aiGraveyard.map(c => c.instanceId)).toContain('ab');
    // The ability is on the stack; the search rung answers it when it pops.
    expect(cycled.state.stack).toHaveLength(1);
    expect(cycled.state.stack[0].card.ability.keyword).toBe('landcycling');
  });
});

describe('multikicker: the side with no prompt', () => {
  const castChalice = (lands) => {
    const s = baseState({
      aiHand: [mk('everflowing chalice', 'ec')],
      aiBattlefield: Array.from({ length: lands }, (_, i) => mountain(`m${i}`))
    });
    return applyAiAction(s, { type: 'CAST_SPELL', cardId: 'ec' }, {});
  };

  it('takes as many kicks as it can afford (greedy-max, squad\'s policy)', () => {
    // Chalice costs {0}; multikicker is {2}. Six lands buys three kicks.
    const { state } = castChalice(6);
    expect(state.stack[0].card.timesKicked).toBe(3);
    expect(state.logHistory.some(l => /\[Multikicker\].*3 extra time/.test(l))).toBe(true);
  });

  it('kicks zero times with no mana, and stamps nothing', () => {
    const { state } = castChalice(0);
    expect(state.stack[0].card.timesKicked).toBeUndefined();
  });

  it('pays the real cost — the lands are actually tapped', () => {
    const { state } = castChalice(4);
    expect(state.stack[0].card.timesKicked).toBe(2);
    expect(state.aiBattlefield.filter(c => c.tapped)).toHaveLength(4);
  });
});
