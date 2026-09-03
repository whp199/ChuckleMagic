// 3C (the four-seat series) — the prompts seat every opponent.
//
// The two-seat prompts are pinned BYTE-FOR-BYTE against files captured from
// the builders BEFORE this step touched gemini.js (`__snapshots__/`, written
// by the first run of this file on the unmodified tree): every new section,
// label and line is emitted only when more than one opponent is live, so a
// 0.8.x game — and the 0.8.0 AI-in-the-human-seat harness, whose view is the
// same two-key shape — reads exactly the prompt it always read.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { twoSeatState, twoSeatStackItems } from './seats-prompts.fixture';

vi.mock('../debugLog', () => ({ record: vi.fn(), recordDecks: vi.fn() }));
vi.mock('../aiConfig', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, getAiConfig: vi.fn(() => ({ provider: 'openrouter', apiKey: 'k', model: 'test-model' })) };
});

import { record } from '../debugLog';
import { getAiConfig } from '../aiConfig';
import {
  compileGameStatePrompt, compileEnactResolutionPrompt, compileJudgePrompt,
  queryGeminiAi, queryAiResponse, queryAiChat, queryAiEnactor
} from '../gemini';

const SNAP = (name) => `./__snapshots__/seats-prompts.${name}.txt`;

/** A fetch that answers every LLM call with one PASS_PHASE actor reply. */
const installFetch = (body = { thoughtProcess: 'ok', dialogue: 'hm', actions: [{ type: 'PASS_PHASE' }] }) => {
  const fetch = vi.fn(async () => ({
    ok: true, status: 200,
    headers: { get: () => null },
    text: async () => '',
    json: async () => ({ choices: [{ message: { content: JSON.stringify(body) } }] })
  }));
  globalThis.fetch = fetch;
  return fetch;
};

const requests = () => record.mock.calls.filter(([kind]) => kind === 'ai-request').map(([, payload]) => payload);

beforeEach(() => {
  record.mockClear();
  getAiConfig.mockImplementation(() => ({ provider: 'openrouter', apiKey: 'k', model: 'test-model' }));
});

describe('3C — the two-seat prompts are byte-identical to the pre-step capture', () => {
  it('the actor prompt in the AI\'s own main phase', async () => {
    await expect(compileGameStatePrompt(twoSeatState(), 'jace')).toMatchFileSnapshot(SNAP('actor-ai-active'));
  });

  it('the actor prompt on the player\'s turn', async () => {
    const state = twoSeatState({ activePlayer: 'player', priorityPlayer: 'ai', currentPhase: 'declareBlockers', hasPlayedLandThisTurn: true });
    await expect(compileGameStatePrompt(state, 'jace')).toMatchFileSnapshot(SNAP('actor-player-active'));
  });

  it('the enactor prompt for a search spell, a targeted spell and a modal cast', async () => {
    const items = twoSeatStackItems();
    await expect(compileEnactResolutionPrompt(twoSeatState(), items.search)).toMatchFileSnapshot(SNAP('enactor-search'));
    await expect(compileEnactResolutionPrompt(twoSeatState(), items.targeted)).toMatchFileSnapshot(SNAP('enactor-targeted'));
    await expect(compileEnactResolutionPrompt(twoSeatState(), items.modal)).toMatchFileSnapshot(SNAP('enactor-modal'));
  });

  it('the judge prompt', async () => {
    const state = twoSeatState({ activePlayer: 'player' });
    await expect(compileJudgePrompt(state, state.logHistory, 'Can a tapped creature block?')).toMatchFileSnapshot(SNAP('judge'));
  });

  it('the chat prompt, as recorded on the request', async () => {
    installFetch({ reply: 'Indeed.' });
    await queryAiChat('k', twoSeatState(), [{ role: 'player', text: 'Nice board.' }, { role: 'ai', text: 'I know.' }], 'Your move?', 'jace');
    expect(requests()).toHaveLength(1);
    await expect(requests()[0].prompt).toMatchFileSnapshot(SNAP('chat'));
    installFetch({ reply: 'Indeed.' });
    record.mockClear();
    await queryAiChat('k', twoSeatState(), [], 'Your move?', 'jace', { speaker: 'Liliana' });
    await expect(requests()[0].prompt).toMatchFileSnapshot(SNAP('chat-across-table'));
  });
});

describe('3C — the query functions without options behave as before', () => {
  it('queryAiResponse(apiKey, state, persona) filters the reply to instant-speed actions', async () => {
    installFetch();
    const res = await queryAiResponse('k', twoSeatState(), 'jace');
    expect(res.actions).toEqual([]);
    expect(res.thoughtProcess).toBe('ok');
    expect(requests()).toHaveLength(1);
    expect(requests()[0].purpose).toBe('actor');
  });

  it('queryGeminiAi(apiKey, state, persona) returns the actor shape', async () => {
    installFetch();
    const res = await queryGeminiAi('k', twoSeatState(), 'jace');
    expect(res.actions).toEqual([{ type: 'PASS_PHASE' }]);
    expect(res.dialogue).toBe('hm');
  });

  it('queryAiEnactor(apiKey, state, item) returns the mutations', async () => {
    installFetch({ thoughtProcess: '', dialogue: '', mutations: [{ type: 'LOG_MESSAGE', message: 'x' }] });
    const res = await queryAiEnactor('k', twoSeatState(), twoSeatStackItems().targeted);
    expect(res.mutations).toEqual([{ type: 'LOG_MESSAGE', message: 'x' }]);
  });

  it('practice mode never records a request', async () => {
    getAiConfig.mockImplementation(() => ({ provider: 'practice' }));
    const res = await queryAiResponse('k', twoSeatState(), 'jace');
    expect(Array.isArray(res.actions)).toBe(true);
    expect(requests()).toHaveLength(0);
  });
});
