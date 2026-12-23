// 3C (the four-seat series) — the prompts seat every opponent.
//
// The two-seat prompts are pinned BYTE-FOR-BYTE against files captured from
// the builders BEFORE this step touched gemini.js (`__snapshots__/`, written
// by the first run of this file on the unmodified tree): every new section,
// label and line is emitted only when more than one opponent is live, so a
// 0.8.x game — and the 0.8.0 AI-in-the-human-seat harness, whose view is the
// same two-key shape — reads exactly the prompt it always read.
//
// The four-seat prompts are asserted on APPLIED STATE: the actor prompt on
// Jace's own view and on Liliana's (`viewFor(state, 'ai2')`, in which she IS
// `ai` and Jace is `ai2`), the enactor's schema and sections on the real
// state, the judge's, and the debug record every query function writes.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { twoSeatState, twoSeatStackItems, podState, murder, cultivate, forest } from './seats-prompts.fixture';
import { viewFor } from '../../engine/mirror';
import { getOpponent } from '../opponents';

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
const responses = () => record.mock.calls.filter(([kind]) => kind === 'ai-response').map(([, payload]) => payload);

beforeEach(() => {
  record.mockClear();
  getAiConfig.mockImplementation(() => ({ provider: 'openrouter', apiKey: 'k', model: 'test-model' }));
});

// Mana Drain follow-up: the enactor snapshots now include the live stack.
// The other builders retain the original seat-series baseline.
describe('3C — two-seat prompt regression snapshots', () => {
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

  it('a two-seat state that carries turnOrder and seat records renders the same prompts', () => {
    const seated = (over) => twoSeatState({
      turnOrder: ['player', 'ai'],
      seats: { player: { kind: 'human', personaId: null }, ai: { kind: 'ai', personaId: 'jace' } },
      ...over
    });
    expect(compileGameStatePrompt(seated(), 'jace')).toBe(compileGameStatePrompt(twoSeatState(), 'jace'));
    expect(compileEnactResolutionPrompt(seated(), twoSeatStackItems().targeted))
      .toBe(compileEnactResolutionPrompt(twoSeatState(), twoSeatStackItems().targeted));
    expect(compileJudgePrompt(seated(), [], 'q')).toBe(compileJudgePrompt(twoSeatState(), [], 'q'));
    // The AI went first: `turnOrder` rotated, the same text.
    expect(compileEnactResolutionPrompt(seated({ turnOrder: ['ai', 'player'] }), twoSeatStackItems().search))
      .toBe(compileEnactResolutionPrompt(twoSeatState(), twoSeatStackItems().search));
    expect(compileJudgePrompt(seated({ turnOrder: ['ai', 'player'] }), [], 'q')).toBe(compileJudgePrompt(twoSeatState(), [], 'q'));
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
    // No seat was named; the persona is the one the call was made with.
    expect(requests()[0]).toMatchObject({ seat: null, persona: 'jace' });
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
    expect(requests()[0]).toMatchObject({ purpose: 'enactor', seat: null, persona: null });
  });

  it('practice mode never records a request', async () => {
    getAiConfig.mockImplementation(() => ({ provider: 'practice' }));
    const res = await queryAiResponse('k', twoSeatState(), 'jace');
    expect(Array.isArray(res.actions)).toBe(true);
    expect(requests()).toHaveLength(0);
  });
});

describe('3C — the four-seat actor prompt seats every opponent', () => {
  it('names the three opponents with their seat ids and life, in turn order after the acting seat', () => {
    const prompt = compileGameStatePrompt(podState(), 'jace');
    expect(prompt).toContain('at a 4-player table against Liliana (seat "ai2"), Chandra (seat "ai3"), a human player (seat "player").');
    expect(prompt).not.toContain('against a human player. ');
    expect(prompt).toContain('Your Life (AI): 40 HP\nLiliana (seat "ai2") Life: 18 HP\nChandra (seat "ai3") Life: 40 HP\nPlayer (seat "player") Life: 31 HP');
    expect(prompt).toContain('-- LILIANA BATTLEFIELD (opponent, seat "ai2", life 18, cmdr dmg from you 7, hand 4) --\n[ID: ai2_l1] "Swamp"');
    expect(prompt).toContain('-- CHANDRA BATTLEFIELD (opponent, seat "ai3", life 40, cmdr dmg from you 0, hand 0) --');
    expect(prompt).toContain('-- PLAYER BATTLEFIELD (the human player, seat "player", life 31, cmdr dmg from you 0, hand 1) --\n[ID: player_l1] "Plains"');
    expect(prompt).not.toContain('-- PLAYER BATTLEFIELD (Opponent) --');
    // Command zones, graveyards and exiles per seat.
    expect(prompt).toContain('-- COMMAND ZONE (Player (seat "player")) --\nCommander: "Muldrotha, the Gravetide"\nTimes Cast: 1');
    expect(prompt).toContain('-- COMMAND ZONE (Liliana (seat "ai2")) --\nCommander: "None"\nTimes Cast: 0');
    expect(prompt).toContain('Liliana (seat "ai2") Graveyard: [ID: ai2_g1] "Murder"');
    expect(prompt).toContain('Chandra (seat "ai3") Exile: Empty');
    // Jace's free card sitting in Liliana's exile is castable and listed.
    expect(prompt).toContain('-- CASTABLE FROM EXILE OR YOUR GRAVEYARD (AI) --');
    expect(prompt).toContain('[ID: ai2_x1] "Grizzly Bears"');
  });

  it('lists ai3\'s planeswalker with its controller and carries the suggested-target line', () => {
    const prompt = compileGameStatePrompt(podState(), 'jace');
    expect(prompt).toContain('[ID: ai3_chandra] "Chandra, Torch of Defiance" — 4 loyalty, controlled by Chandra (seat "ai3"). Attack it with DECLARE_ATTACK target: "ai3_chandra".');
    // Liliana: the lowest life, and the seven commander damage Jace already dealt her.
    expect(prompt).toContain('Suggested target this turn: ai2 (lowest life, 18; 7 commander damage from you) — the threat policy\'s advice');
    // The rules text and the schema speak seat ids.
    expect(prompt).toContain('Set `target` to the seat id of the opponent whose life total it attacks ("ai2", "ai3", "player"; "Player" also means the human\'s seat)');
    expect(prompt).not.toContain('Any `target` that isn\'t "Player"');
    expect(prompt).toContain('"target": "ai2" // a seat id ("ai2", "ai3", "player") or the instance ID of one of an opponent\'s planeswalkers');
    expect(prompt).toContain('"target": "ai2", // a seat id: "ai" (you), "ai2", "ai3", "player"');
    expect(prompt).toContain('Active Player: YOU (AI)');
  });

  it('omits an eliminated seat everywhere', () => {
    const prompt = compileGameStatePrompt(podState({}, { eliminated: ['ai3'] }), 'jace');
    expect(prompt).toContain('at a 3-player table against Liliana (seat "ai2"), a human player (seat "player").');
    expect(prompt).not.toContain('seat "ai3"');
    expect(prompt).not.toContain('ai3_chandra');
    expect(prompt).not.toContain('CHANDRA BATTLEFIELD');
    expect(prompt).toContain('-- OPPONENT PLANESWALKERS (attackable) --\nNone.');
    expect(prompt).toContain('a seat id ("ai2", "player")');
  });

  it('names the active opponent by persona and seat', () => {
    const prompt = compileGameStatePrompt(podState({ activePlayer: 'ai3', priorityPlayer: 'ai', currentPhase: 'declareBlockers' }), 'jace');
    expect(prompt).toContain('Active Player: OPPONENT (Chandra, seat "ai3")');
    const human = compileGameStatePrompt(podState({ activePlayer: 'player', priorityPlayer: 'ai' }), 'jace');
    expect(human).toContain('Active Player: OPPONENT (Player, seat "player")');
  });

  it('on Liliana\'s view she is the AI, Jace is the seat "ai2", and the suggestion is hers', () => {
    const view = viewFor(podState(), 'ai2');
    const prompt = compileGameStatePrompt(view, 'liliana');
    expect(prompt).toContain(getOpponent('liliana').prompt);
    expect(prompt).toContain('Your Life (AI): 18 HP');
    expect(prompt).toContain('at a 4-player table against Chandra (seat "ai3"), a human player (seat "player"), Jace (seat "ai2").');
    expect(prompt).toContain('-- JACE BATTLEFIELD (opponent, seat "ai2", life 40, cmdr dmg from you 0, hand 2) --\n[ID: ai2_l1] "Island"');
    // Her own board keeps the `ai_` ids the machinery expects.
    expect(prompt).toContain('-- YOUR BATTLEFIELD (AI) --\n[ID: ai_l1] "Swamp"');
    expect(prompt).toContain('-- YOUR PRIVATE HAND (AI) --\n[ID: ai_h1] "Grizzly Bears"');
    // Chandra's walker is still Chandra's; Jace's free card in her exile is not hers to cast.
    expect(prompt).toContain('controlled by Chandra (seat "ai3")');
    expect(prompt).not.toContain('-- CASTABLE FROM EXILE');
    // The human is the lowest life from her chair.
    expect(prompt).toContain('Suggested target this turn: player (lowest life, 31)');
  });
});

describe('3C — the enactor and the judge on a four-seat state', () => {
  const item = () => ({ instanceId: 'stack_9', controller: 'ai2', card: murder('ai2_s9', 'ai2'), targetCardId: 'ai3_chandra' });

  it('the enactor schema lists player|ai|ai2|ai3 verbatim and its sections every live seat', () => {
    const prompt = compileEnactResolutionPrompt(podState(), item());
    expect(prompt).toContain('"controller": "player|ai|ai2|ai3"');
    expect(prompt).toContain('"target": "player|ai|ai2|ai3"');
    expect(prompt).toContain('"from": "player|ai|ai2|ai3"');
    expect(prompt).toContain('"side": "player|ai|ai2|ai3|all"');
    expect(prompt).toContain('"zone": "playerGraveyard|aiGraveyard|ai2Graveyard|ai3Graveyard|playerHand|aiHand|ai2Hand|ai3Hand|playerBattlefield|aiBattlefield|ai2Battlefield|ai3Battlefield|playerExile|aiExile|ai2Exile|ai3Exile"');
    expect(prompt).not.toContain('player|ai|both');
    expect(prompt).toContain('use that seat\'s own key (ai2Graveyard for the seat "ai2")');
    // The target was found on ai3's battlefield.
    expect(prompt).toContain('[ID: ai3_chandra] "Chandra, Torch of Defiance"\n  Zone: AI3 Battlefield\n  Controller: AI3');
    expect(prompt).toContain('- Controller: AI2');
    expect(prompt).toContain('-- LIFE TOTALS --\nAI Life: 40 HP\nPlayer Life: 31 HP\nAI2 Life: 18 HP\nAI3 Life: 40 HP');
    expect(prompt).toContain('-- AI2 BATTLEFIELD --\n[ID: ai2_l1] "Swamp"');
    expect(prompt).toContain('-- AI3 HAND --\nEmpty');
    expect(prompt).toContain('AI2 Graveyard: [ID: ai2_g1] "Murder"');
    expect(prompt).toContain('AI2 Exile: [ID: ai2_x1] "Grizzly Bears"');
  });

  it('a search spell shows the RESOLVING seat\'s library, and an eliminated seat is dropped', () => {
    const search = compileEnactResolutionPrompt(podState(), { instanceId: 'stack_8', controller: 'ai2', card: cultivate('ai2_s8', 'ai2') });
    expect(search).toContain('-- RESOLVING PLAYER\'S LIBRARY (for the search; listed by name, NOT in its real order) --\n[ID: ai2_lib1] "Forest"');
    const gone = compileEnactResolutionPrompt(podState({}, { eliminated: ['ai3'] }), item());
    expect(gone).toContain('"controller": "player|ai|ai2"');
    expect(gone).toContain('"side": "player|ai|ai2|all"');
    expect(gone).not.toContain('-- AI3 BATTLEFIELD --');
    expect(gone).not.toContain('AI3 Life');
  });

  it('the schema is the same canonical list on any seat\'s view', () => {
    const prompt = compileEnactResolutionPrompt(viewFor(podState(), 'ai2'), item());
    expect(prompt).toContain('"controller": "player|ai|ai2|ai3"');
    expect(prompt).toContain('-- LIFE TOTALS --\nAI Life: 18 HP\nPlayer Life: 31 HP\nAI2 Life: 40 HP\nAI3 Life: 40 HP');
  });

  it('the judge officiates between the human player and N AI opponents', () => {
    const state = podState({ activePlayer: 'ai3' });
    const prompt = compileJudgePrompt(state, state.logHistory, 'Who attacked me?');
    expect(prompt).toContain('between a Human Player and 3 Strategic AI Opponents (seats "player", "ai", "ai2", "ai3"; the seat labels below are the game log\'s)');
    expect(prompt).toContain('Active Player: AI3');
    expect(prompt).toContain('-- LIFE TOTALS --\nPlayer Life: 31 HP | AI Life: 40 HP | AI2 Life: 18 HP | AI3 Life: 40 HP');
    expect(prompt).toContain('-- AI3 BATTLEFIELD --\n"Plains" (ID: ai3_l1)');
    expect(prompt).toContain('AI2 Graveyard: Murder');
    const gone = compileJudgePrompt(podState({}, { eliminated: ['ai2'] }), [], 'q');
    expect(gone).toContain('2 Strategic AI Opponents');
    expect(gone).not.toContain('AI2 Life');
  });
});

describe('3C — every AI request records its seat and persona', () => {
  it('the actor, on a view, with options {seat, persona, responsePolicy}', async () => {
    installFetch();
    const view = viewFor(podState(), 'ai2');
    const res = await queryGeminiAi('k', view, 'liliana', { seat: 'ai2', persona: 'liliana', responsePolicy: 'llm' });
    expect(res.actions).toEqual([{ type: 'PASS_PHASE' }]);
    expect(requests()).toHaveLength(1);
    expect(requests()[0]).toMatchObject({ purpose: 'actor', seat: 'ai2', persona: 'liliana', provider: 'openrouter', model: 'test-model' });
    expect(requests()[0].prompt).toContain('Your Life (AI): 18 HP');
    expect(responses()[0]).toMatchObject({ purpose: 'actor', seat: 'ai2', persona: 'liliana' });
  });

  it('the response window, the enactor and the chat', async () => {
    installFetch();
    // 4C — the policy was inert when 3C wrote this line ("accepted and unused
    // here"), so it asked for a MODEL call while passing
    // 'practice-for-responses'. That combination now means the opposite: a
    // non-active seat's window under that policy is answered by the practice
    // actor and records nothing (§8.5, pinned in `prompt-budget.test.js`).
    // What this case is really about — a response call records its seat and
    // persona — is asserted with the policy that still asks the model.
    await queryAiResponse('k', viewFor(podState(), 'ai3'), 'chandra', { seat: 'ai3', persona: 'chandra', responsePolicy: 'llm' });
    expect(requests()[0]).toMatchObject({ purpose: 'actor', seat: 'ai3', persona: 'chandra' });

    record.mockClear();
    installFetch({ thoughtProcess: '', dialogue: '', mutations: [] });
    await queryAiEnactor('k', podState(), { instanceId: 's', controller: 'ai3', card: forest('ai3_x', 'ai3') }, { seat: 'ai3', persona: 'chandra' });
    expect(requests()[0]).toMatchObject({ purpose: 'enactor', seat: 'ai3', persona: 'chandra' });

    record.mockClear();
    installFetch({ reply: 'Ha.' });
    await queryAiChat('k', viewFor(podState(), 'ai2'), [], 'Well played.', 'liliana', { speaker: 'Jace', seat: 'ai2', persona: 'liliana' });
    expect(requests()[0]).toMatchObject({ purpose: 'chat', seat: 'ai2', persona: 'liliana' });
    // The chat prompt stays pairwise until 4C: the other voice is the speaker named.
    expect(requests()[0].prompt).toContain('against Jace, another planeswalker who is playing the other seat');
  });

  it('a failed call records the seat on the error too', async () => {
    globalThis.fetch = vi.fn(async () => { throw new Error('offline'); });
    const res = await queryGeminiAi('k', podState(), 'jace', { seat: 'ai', persona: 'jace' });
    expect(res.actions).toEqual([{ type: 'PASS_PHASE' }]);
    const errors = record.mock.calls.filter(([kind]) => kind === 'ai-error').map(([, p]) => p);
    expect(errors[0]).toMatchObject({ purpose: 'actor', seat: 'ai', persona: 'jace' });
  });
});
