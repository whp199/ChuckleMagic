// 0.2.2 Q6 — AI chat & banter: the chat role has ZERO rules authority.

import { describe, it, expect } from 'vitest';

// aiConfig touches localStorage: give the node test env a simple stub
const store = new Map([['ai_config', JSON.stringify({ provider: 'practice' })]]);
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
  get length() { return store.size; },
  key: (i) => [...store.keys()][i]
};

const { queryAiChat, practiceTaunt } = await import('../../services/gemini');

describe('queryAiChat — practice mode', () => {
  it('returns a text-only reply with no mutation fields', async () => {
    const res = await queryAiChat('practice-key', {
      aiLife: 40, playerLife: 40,
      aiBattlefield: [], playerBattlefield: [],
      activePlayer: 'player', currentPhase: 'main1'
    }, [], 'hello there', 'chandra');
    expect(typeof res.reply).toBe('string');
    expect(res.reply.length).toBeGreaterThan(0);
    // Hard guard: no mutation-shaped leakage
    expect(res.mutations).toBeUndefined();
    expect(JSON.stringify(res)).not.toMatch(/MOVE_CARD|ADD_COUNTER|DESTROY_ALL|CHANGE_LIFE/);
  });

  it('keys practice banter by planeswalker', async () => {
    const chandra = await queryAiChat('k', {}, [], 'hi', 'chandra');
    const teferi = await queryAiChat('k', {}, [], 'hi', 'teferi');
    expect(chandra.reply).not.toBe(teferi.reply);
  });

  it('never throws on a missing/odd personality', async () => {
    const res = await queryAiChat('k', {}, [], 'hi', 'nonexistent');
    expect(typeof res.reply).toBe('string');
  });
});

describe('practiceTaunt', () => {
  it('returns personality-flavored lines for known events', () => {
    expect(practiceTaunt('chandra', 'boardWipe')).toContain('BOOM');
    expect(practiceTaunt('liliana', 'commanderCast')).toBeTruthy();
    expect(practiceTaunt('teferi', 'lowLife')).toBeTruthy();
  });

  it('falls back to the default planeswalker and null for unknown events', () => {
    expect(practiceTaunt('nonexistent', 'boardWipe')).toBeTruthy();
    expect(practiceTaunt('chandra', 'notAnEvent')).toBeNull();
  });
});


// 0.6.1 — the roster is what both the LLM prompt and Practice Mode read from,
// so a half-filled entry silently degrades one of the two. Every opponent the
// home screen offers must be playable in both modes.
describe('opponent roster', () => {
  it('gives every planeswalker a prompt, banter and all three taunts', async () => {
    const { OPPONENTS } = await import('../../services/opponents');
    expect(OPPONENTS.length).toBeGreaterThan(0);
    OPPONENTS.forEach(o => {
      expect(o.id, 'id').toMatch(/^[a-z]+$/);
      expect(o.prompt.length, `${o.id} prompt`).toBeGreaterThan(40);
      expect(o.banter.length, `${o.id} banter`).toBeGreaterThan(1);
      ['boardWipe', 'commanderCast', 'lowLife'].forEach(kind => {
        expect(practiceTaunt(o.id, kind), `${o.id} ${kind}`).toBeTruthy();
      });
      expect(o.greeting, `${o.id} greeting`).toBeTruthy();
    });
  });

  it('routes an unknown id to a real opponent rather than crashing', async () => {
    const { getOpponent, DEFAULT_OPPONENT_ID } = await import('../../services/opponents');
    expect(getOpponent(undefined).id).toBe(DEFAULT_OPPONENT_ID);
    expect(getOpponent('squee').id).toBe(DEFAULT_OPPONENT_ID);
  });
});
