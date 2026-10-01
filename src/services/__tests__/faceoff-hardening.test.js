// Faceoff 2026-09-14 — what the four-model showcase game exposed on OUR side
// (the capture: two seats never played their turn-1 land):
//   · a model's reply cut off before its actions read as a pass → one retry
//     with a brevity nudge, and an explicit output cap on the request;
//   · a `faceIndex` on a single-faced land was refused as "not a land";
//   · a reply from an abandoned match landed in the next one as a failure and
//     marked that match's seat offline → a per-match abort signal, and a stale
//     abort is never a model failure.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k), clear: () => store.clear(), get length() { return store.size; }, key: (i) => [...store.keys()][i]
};
const { queryGeminiAi } = await import('../gemini');
const { setAiConfig } = await import('../aiConfig');
const { getAiHealth, resetAiHealth, AI_FAILURE } = await import('../aiHealth');
const { landFaceForPlay, hasLandFace } = await import('../../engine/modalFaces');
const { setDebugCapture, snapshot } = await import('../debugLog');

const ok = (content) => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content } }] }), text: async () => '' });
// Faceoff 2026-09-16 — a reply with the shape a reasoning model returns: the
// content, the reasoning beside it, the finish reason and the usage.
const shaped = ({ content = '', reasoning = null, finish = 'stop', usage = null } = {}) => ({ ok: true, status: 200, text: async () => '',
  json: async () => ({ choices: [{ finish_reason: finish, message: { content, ...(reasoning !== null ? { reasoning } : {}) } }], ...(usage ? { usage } : {}) }) });
const bodyOf = (call) => JSON.parse(call[1].body);
const ACTIONS = JSON.stringify({ thoughtProcess: 'short', dialogue: 'hi', actions: [{ type: 'PLAY_LAND', cardId: 'ai_x' }, { type: 'PASS_PHASE' }] });
const CUT_OFF = '{"thoughtProcess":"Step-by-step Rules Audit: 1. Land Drop Limit: NO, so I may play a land. 2. Stack empty. Planned moves: play Plains, then TAP_CARD for that Plai';
const state = {
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerCommandZone: { commander: null, taxCount: 0, inZone: false }, aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {}, stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'ai', turnNumber: 1
};
beforeEach(() => { resetAiHealth(); setAiConfig({ provider: 'openrouter', apiKey: 'k', model: 'm', baseUrl: 'https://example.invalid/api/v1' }); });
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

describe('the reply cut off before its actions', () => {
  it('is asked once more with a brevity nudge, and the second reply is used', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(ok(CUT_OFF)).mockResolvedValueOnce(ok(ACTIONS));
    vi.stubGlobal('fetch', fetchMock);
    const res = await queryGeminiAi('k', state, 'default', { seat: 'ai' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.actions.map(a => a.type)).toEqual(['PLAY_LAND', 'PASS_PHASE']);
    expect(res.failure).toBeUndefined();
    const second = bodyOf(fetchMock.mock.calls[1]);
    expect(second.messages[1].content).toMatch(/IMPORTANT: your previous reply was cut off before its "actions" array/);
    expect(bodyOf(fetchMock.mock.calls[0]).messages[1].content).not.toMatch(/IMPORTANT: your previous reply/);
    expect(getAiHealth('ai').down).toBe(false);
  });
  it('is a failure when the second reply is cut off too, and every request carries the output cap', async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok(CUT_OFF));
    vi.stubGlobal('fetch', fetchMock);
    const res = await queryGeminiAi('k', state, 'default', { seat: 'ai' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.actions).toEqual([{ type: 'PASS_PHASE' }]);
    expect(res.failure?.seat).toBe('ai');
    // 2026-09-16 — the first request carries the cap; the cut-off retry carries the room to finish.
    expect(bodyOf(fetchMock.mock.calls[0]).max_tokens).toBe(4096);
    expect(bodyOf(fetchMock.mock.calls[1]).max_tokens).toBe(16384);
    expect(getAiHealth('ai').down).toBe(true);
  });
  it('also retries a complete object that carries a thoughtProcess and no actions', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(ok('{"thoughtProcess":"Rules Audit: fine. Plan: play a land.","dialogue":"hm"}')).mockResolvedValueOnce(ok(ACTIONS));
    vi.stubGlobal('fetch', fetchMock);
    const res = await queryGeminiAi('k', state, 'default', { seat: 'ai' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.actions.map(a => a.type)).toEqual(['PLAY_LAND', 'PASS_PHASE']);
    expect(getAiHealth('ai').down).toBe(false);
  });
  it('does not retry a reply that carries no thoughtProcess string (nothing was cut off)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok('{"thoughtProcess":-1,"dialogue":-1,"actions":-1}'));
    vi.stubGlobal('fetch', fetchMock);
    const res = await queryGeminiAi('k', state, 'default', { seat: 'ai' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.actions).toEqual([{ type: 'PASS_PHASE' }]);
    expect(res.failure?.seat).toBe('ai');
  });
  it('asks for a short audit in the prompt', async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok(ACTIONS));
    vi.stubGlobal('fetch', fetchMock);
    await queryGeminiAi('k', state, 'default', { seat: 'ai' });
    const prompt = bodyOf(fetchMock.mock.calls[0]).messages[1].content;
    expect(prompt).toMatch(/one short line per check, a summary for the table rather than your private reasoning, not an essay/);
    expect(prompt).toMatch(/under 120 words in total/);
  });
});

describe('the request body', () => {
  it('bounds reasoning on OpenRouter only', async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok(ACTIONS));
    vi.stubGlobal('fetch', fetchMock);
    setAiConfig({ provider: 'openrouter', apiKey: 'k', model: 'm', baseUrl: 'https://openrouter.ai/api/v1' });
    await queryGeminiAi('k', state, 'default', { seat: 'ai' });
    expect(bodyOf(fetchMock.mock.calls[0]).reasoning).toEqual({ max_tokens: 1024, exclude: true });
    setAiConfig({ provider: 'openrouter', apiKey: '', model: 'gemma', baseUrl: 'http://localhost:1234/v1' });
    await queryGeminiAi('k', state, 'default', { seat: 'ai' });
    expect(bodyOf(fetchMock.mock.calls[1]).reasoning).toBeUndefined();
    expect(bodyOf(fetchMock.mock.calls[1]).max_tokens).toBe(4096);
  });
  it('asks for battlefield-only taps in the prompt', async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok(ACTIONS));
    vi.stubGlobal('fetch', fetchMock);
    await queryGeminiAi('k', state, 'default', { seat: 'ai' });
    expect(bodyOf(fetchMock.mock.calls[0]).messages[1].content).toMatch(/a land still in your hand must be played with 'PLAY_LAND' first/);
  });
});

describe('a lone action object', () => {
  it('is read as an actions array of one, and a bare action too', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(ok('{"thoughtProcess":"x","dialogue":"y","actions":{"type":"PLAY_LAND","cardId":"ai_x"}}'))
      .mockResolvedValueOnce(ok('{"type":"PASS_PHASE"}'));
    vi.stubGlobal('fetch', fetchMock);
    const one = await queryGeminiAi('k', state, 'default', { seat: 'ai' });
    expect(one.actions).toEqual([{ type: 'PLAY_LAND', cardId: 'ai_x' }]);
    expect(one.failure).toBeUndefined();
    const bare = await queryGeminiAi('k', state, 'default', { seat: 'ai' });
    expect(bare.actions).toEqual([{ type: 'PASS_PHASE' }]);
    expect(bare.failure).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('what the prompt says is legal right now', () => {
  const sick = { instanceId: 'ai_bears', owner: 'ai', name: 'Grizzly Bears', typeLine: 'Creature — Bear', manaCost: '{1}{G}', cmc: 2, power: '2', toughness: '2', summoningSickness: true, counters: {}, keywords: [] };
  const promptFor = async (over) => {
    const fetchMock = vi.fn().mockResolvedValue(ok(ACTIONS));
    vi.stubGlobal('fetch', fetchMock);
    await queryGeminiAi('k', { ...state, ...over }, 'default', { seat: 'ai' });
    return bodyOf(fetchMock.mock.calls[0]).messages[1].content;
  };
  it('names the main phase, the attack shortcut, the closed combat, the attack step and the priority window', async () => {
    expect(await promptFor({ activePlayer: 'ai', currentPhase: 'main1' })).toMatch(/FIRST MAIN PHASE .* the game moves to combat for you/);
    expect(await promptFor({ activePlayer: 'ai', currentPhase: 'main2' })).toMatch(/SECOND MAIN PHASE .* Combat is OVER this turn/);
    expect(await promptFor({ activePlayer: 'ai', currentPhase: 'declareAttackers' })).toMatch(/DECLARE ATTACKERS step: DECLARE_ATTACK/);
    expect(await promptFor({ activePlayer: 'player', currentPhase: 'main1' })).toMatch(/PRIORITY WINDOW on PLAYER's turn: .* PLAY_LAND, DECLARE_ATTACK and sorcery-speed spells .* are ILLEGAL now/);
    expect(await promptFor({ activePlayer: 'ai', currentPhase: 'upkeep' })).toMatch(/PRIORITY WINDOW in your .* step/);
    expect(await promptFor({ activePlayer: 'ai', currentPhase: 'main1', stack: [{ instanceId: 's', card: { name: 'X', typeLine: 'Instant', rulesText: '' }, controller: 'player' }] })).toMatch(/PRIORITY WINDOW .* with something on the stack/);
  });
  // 0.51.0 — the pass-through, said where the step's rules are, and only there:
  // the OUTPUT FORMAT example keeps a plain pass (models copy the example).
  it('offers PASS_PHASE until endOfTurn in the own main phases, the attack step and the priority window — never in the example', async () => {
    const legalNow = (prompt) => /-- WHAT YOU MAY DO RIGHT NOW --\n([^\n]*)/.exec(prompt)[1];
    for (const over of [{ activePlayer: 'ai', currentPhase: 'main1' }, { activePlayer: 'ai', currentPhase: 'main2' }, { activePlayer: 'ai', currentPhase: 'declareAttackers' }]) {
      const line = legalNow(await promptFor(over));
      expect(line).toContain('{"type": "PASS_PHASE", "until": "endOfTurn"}');
      expect(line).toContain('unless a new card reaches your hand');
    }
    const window = legalNow(await promptFor({ activePlayer: 'player', currentPhase: 'main1' }));
    expect(window).toContain('return "actions": [] — or [{"type": "PASS_PHASE", "until": "endOfTurn"}] to sit out the rest of this turn');
    const prompt = await promptFor({ activePlayer: 'ai', currentPhase: 'main1' });
    expect(prompt).toMatch(/7\. \*\*Passing\*\*:[^\n]*Add "until": "endOfTurn" to it only when you are finished for the whole turn/);
    const format = prompt.slice(prompt.indexOf('OUTPUT FORMAT (STRICT JSON)'));
    expect(format).toMatch(/\{\n\s*"type": "PASS_PHASE"\n\s*\}/);
    expect(format).not.toContain('until');
  });
  // 0.51.0 fix pass — but not in a priority window on the seat's OWN turn:
  // a sit-out there would also give up the attack and the second main phase
  // still to come (and the table no longer records one from a response).
  it('a priority window on the seat\'s own turn offers no sit-out', async () => {
    const legalNow = (prompt) => /-- WHAT YOU MAY DO RIGHT NOW --\n([^\n]*)/.exec(prompt)[1];
    const onStack = [{ instanceId: 's', card: { name: 'X', typeLine: 'Instant', rulesText: '' }, controller: 'player' }];
    for (const over of [{ activePlayer: 'ai', currentPhase: 'main1', stack: onStack }, { activePlayer: 'ai', currentPhase: 'beginCombat', stack: onStack }, { activePlayer: 'ai', currentPhase: 'upkeep' }]) {
      const line = legalNow(await promptFor(over));
      expect(line).toMatch(/^A PRIORITY WINDOW in your /);
      expect(line).not.toContain('until');
      expect(line).not.toContain('sit out');
      expect(line).toMatch(/With nothing worth doing, return "actions": \[\]\.$/);
    }
  });
  it('marks a summoning-sick creature on the battlefield line', async () => {
    const prompt = await promptFor({ activePlayer: 'ai', currentPhase: 'main1', aiBattlefield: [sick, { ...sick, instanceId: 'ai_old', name: 'Old Bear', summoningSickness: false }] });
    expect(prompt).toMatch(/"Grizzly Bears"[^\n]*SUMMONING SICK: cannot attack/);
    expect(prompt).not.toMatch(/"Old Bear"[^\n]*SUMMONING SICK/);
  });
});

describe('a faceIndex on a single-faced land', () => {
  it('means "play this land": the front face, whatever the index', () => {
    const forest = { name: 'Forest', typeLine: 'Basic Land — Forest', layout: 'normal', rulesText: '({T}: Add {G}.)' };
    expect(landFaceForPlay(forest, 1)).toBe(forest);
    expect(landFaceForPlay(forest, 0)).toBe(forest);
    expect(landFaceForPlay(forest)).toBe(forest);
    expect(hasLandFace(forest)).toBe(true);
    const signet = { name: 'Simic Signet', typeLine: 'Artifact', layout: 'normal' };
    expect(landFaceForPlay(signet, 1)).toBeNull();
    expect(landFaceForPlay(signet)).toBeNull();
  });
});

describe('a request the match abandoned', () => {
  it('is aborted through the per-match signal, counts as no failure, and is never retried', async () => {
    const ac = new AbortController();
    const fetchMock = vi.fn().mockImplementation((url, opts) => new Promise((resolve, reject) => {
      opts.signal.addEventListener('abort', () => reject(Object.assign(new Error('The operation was aborted.'), { name: 'AbortError' })));
    }));
    vi.stubGlobal('fetch', fetchMock);
    const pending = queryGeminiAi('k', state, 'default', { seat: 'ai', signal: ac.signal });
    await new Promise(r => setTimeout(r, 20));
    ac.abort();
    const res = await pending;
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.actions).toEqual([{ type: 'PASS_PHASE' }]);
    expect(res.failure).toBeUndefined();
    expect(getAiHealth('ai').down).toBe(false);
  });
  it('an already-aborted signal never sends the request', async () => {
    const ac = new AbortController(); ac.abort();
    const fetchMock = vi.fn().mockResolvedValue(ok(ACTIONS));
    vi.stubGlobal('fetch', fetchMock);
    const res = await queryGeminiAi('k', state, 'default', { seat: 'ai', signal: ac.signal });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(res.failure).toBeUndefined();
    expect(getAiHealth('ai').down).toBe(false);
  });
});

// Faceoff 2026-09-16 — round 2's capture: MiniMax M3 returned an empty
// completion on 17 of 42 actor calls and DeepSeek on 3 of 40 (the reasoning
// spent the whole output cap), DeepSeek wrote its reasoning into the content
// and was cut off before the JSON five times, and a chat reply's text sat on
// an actor error's raw head.
// Faceoff 2026-09-17 — the round-3 game: Claude Fable 5.1 behind OpenRouter
// returned `finish_reason: "content_filter"` and no content on twelve of
// twelve actor calls, in two to four seconds each, while its chat calls went
// through. That is the model's safety classifier declining the request (an
// HTTP 200 refusal), not an empty completion: the roomy retry paid for
// another full prompt and came back refused again, the seat was told the
// model "returned an empty completion", and it passed every turn.
// Round-3 game (2026-09-18) — Claude Fable 5.1 counts its thinking against
// max_tokens and ignores the reasoning budget: three of eight first attempts
// hit the 4,096 cap with no content and paid for the roomy retry.
describe('an Anthropic model’s first attempt', () => {
  it('gets twice the room; another model keeps the cap', async () => {
    const fetchMock = vi.fn().mockResolvedValue(shaped({ content: ACTIONS }));
    vi.stubGlobal('fetch', fetchMock);
    setAiConfig({ provider: 'openrouter', apiKey: 'k', model: 'anthropic/claude-fable-5.1', baseUrl: 'https://openrouter.ai/api/v1' });
    await queryGeminiAi('k', state, 'default', { seat: 'ai' });
    expect(bodyOf(fetchMock.mock.calls[0]).max_tokens).toBe(8192);
    setAiConfig({ provider: 'openrouter', apiKey: 'k', model: 'openai/gpt-6-astra', baseUrl: 'https://openrouter.ai/api/v1' });
    await queryGeminiAi('k', state, 'default', { seat: 'ai' });
    expect(bodyOf(fetchMock.mock.calls[1]).max_tokens).toBe(4096);
  });
});

describe('a refusal', () => {
  const refusedReply = (extra = {}) => ({ ok: true, status: 200, text: async () => '',
    json: async () => ({ choices: [{ finish_reason: 'content_filter', native_finish_reason: 'refusal', message: { content: '', ...extra.message },
      ...(extra.stop_details ? { stop_details: extra.stop_details } : {}) }], usage: { prompt_tokens: 4000, completion_tokens: 0 } }) });
  it('is not asked again, fails as a refusal, and the capture carries the provider\'s reason', async () => {
    const fetchMock = vi.fn().mockResolvedValue(refusedReply({ message: { refusal: 'I can\'t help with that.' }, stop_details: { type: 'refusal', category: 'reasoning_extraction' } }));
    vi.stubGlobal('fetch', fetchMock);
    setDebugCapture(true);
    setAiConfig({ provider: 'openrouter', apiKey: 'k', model: 'anthropic/claude-fable-5.1', baseUrl: 'https://openrouter.ai/api/v1' });
    const res = await queryGeminiAi('k', state, 'default', { seat: 'ai' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.actions).toEqual([{ type: 'PASS_PHASE' }]);
    expect(res.failure?.seat).toBe('ai');
    expect(res.failure?.kind).toBe(AI_FAILURE.REFUSAL);
    const err = snapshot().entries.find(e => e.kind === 'ai-error');
    expect(err).toMatchObject({ seat: 'ai', finishReason: 'content_filter', nativeFinishReason: 'refusal', refusal: 'I can\'t help with that.', stopDetails: { category: 'reasoning_extraction' } });
    expect(typeof err.bodyHead).toBe('string');
    expect(snapshot().entries.some(e => e.kind === 'ai-retry')).toBe(false);
    setDebugCapture(false);
  });
  it('a refusal without a text or details still fails at once and is named', async () => {
    const fetchMock = vi.fn().mockResolvedValue(refusedReply());
    vi.stubGlobal('fetch', fetchMock);
    const res = await queryGeminiAi('k', state, 'default', { seat: 'ai' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.failure?.kind).toBe(AI_FAILURE.REFUSAL);
    expect(getAiHealth('ai').down).toBe(true);
  });
});

describe('an empty completion', () => {
  it('is asked again with four times the output room, the reasoning included, and the second reply is used', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(shaped({ content: '', finish: 'length', usage: { completion_tokens: 4096 } })).mockResolvedValueOnce(shaped({ content: ACTIONS }));
    vi.stubGlobal('fetch', fetchMock);
    setDebugCapture(true);
    setAiConfig({ provider: 'openrouter', apiKey: 'k', model: 'm', baseUrl: 'https://openrouter.ai/api/v1' });
    const res = await queryGeminiAi('k', state, 'default', { seat: 'ai' });
    expect(res.actions.map(a => a.type)).toEqual(['PLAY_LAND', 'PASS_PHASE']);
    expect(res.failure).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const first = bodyOf(fetchMock.mock.calls[0]), second = bodyOf(fetchMock.mock.calls[1]);
    expect(first.max_tokens).toBe(4096);
    expect(first.reasoning).toEqual({ max_tokens: 1024, exclude: true });
    expect(second.max_tokens).toBe(16384);
    expect(second.reasoning).toEqual({ max_tokens: 1024, exclude: false });
    expect(second.messages[1].content).toBe(first.messages[1].content);
    // The capture says why: the retry carries the first reply's finish reason and usage.
    const entries = snapshot().entries;
    const retry = entries.find(e => e.kind === 'ai-retry' && e.reason === 'empty content');
    expect(retry).toMatchObject({ seat: 'ai', finishReason: 'length', usage: { completion_tokens: 4096 } });
    expect(entries.find(e => e.kind === 'ai-response')).toMatchObject({ finishReason: 'stop' });
    setDebugCapture(false);
  });
  it('reads the JSON from the reasoning when the content is empty twice', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(shaped({ content: '' })).mockResolvedValueOnce(shaped({ content: '', reasoning: 'Let me think. The land drop is free. Final answer:\n' + ACTIONS }));
    vi.stubGlobal('fetch', fetchMock);
    setDebugCapture(true);
    const res = await queryGeminiAi('k', state, 'default', { seat: 'ai' });
    expect(res.actions.map(a => a.type)).toEqual(['PLAY_LAND', 'PASS_PHASE']);
    expect(res.failure).toBeUndefined();
    expect(getAiHealth('ai').down).toBe(false);
    expect(snapshot().entries.some(e => e.kind === 'ai-retry' && /read from the reasoning/.test(e.reason))).toBe(true);
    setDebugCapture(false);
  });
  it('is a failure when the content is empty twice and the reasoning holds no object', async () => {
    const fetchMock = vi.fn().mockResolvedValue(shaped({ content: '', reasoning: 'still thinking about lands', finish: 'length' }));
    vi.stubGlobal('fetch', fetchMock);
    const res = await queryGeminiAi('k', state, 'default', { seat: 'ai' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.actions).toEqual([{ type: 'PASS_PHASE' }]);
    expect(res.failure?.seat).toBe('ai');
    expect(getAiHealth('ai').down).toBe(true);
  });
  it('a cut-off reply is asked again with the same room', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(ok('We need answer JSON only. Need plan. We have 9 mana. Hand includes')).mockResolvedValueOnce(ok(ACTIONS));
    vi.stubGlobal('fetch', fetchMock);
    const res = await queryGeminiAi('k', state, 'default', { seat: 'ai' });
    expect(res.actions.map(a => a.type)).toEqual(['PLAY_LAND', 'PASS_PHASE']);
    expect(bodyOf(fetchMock.mock.calls[0]).max_tokens).toBe(4096);
    expect(bodyOf(fetchMock.mock.calls[1]).max_tokens).toBe(16384);
  });
  it("the raw head on an actor error is that call's own text, never another call's", async () => {
    const { queryAiChat } = await import('../gemini');
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(ok('{"reply":"*flips hair* Saving bullets?"}'))
      .mockResolvedValue(shaped({ content: '' }));
    vi.stubGlobal('fetch', fetchMock);
    setDebugCapture(true);
    await queryAiChat('k', { ...state, logHistory: ['hi'] }, [], 'hi', 'default', { seat: 'ai2', persona: 'default' }).catch(() => null);
    await queryGeminiAi('k', state, 'default', { seat: 'ai' });
    const errors = snapshot().entries.filter(e => e.kind === 'ai-error' && e.purpose === 'actor');
    expect(errors.length).toBeGreaterThan(0);
    for (const e of errors) expect(e.rawHead).toBeUndefined();
    setDebugCapture(false);
  });
});


describe('local backend request time', () => {
  it('lets a local main-phase plan finish after 60 seconds, recording its budget', async () => {
    vi.useFakeTimers();
    try {
      setAiConfig({ provider: 'custom', baseUrl: 'http://localhost:1234/v1', model: 'local' });
      setDebugCapture(true);
      vi.stubGlobal('fetch', vi.fn((_url, { signal }) => new Promise((resolve, reject) => {
        const timer = setTimeout(() => resolve(ok(ACTIONS)), 80_000);
        signal.addEventListener('abort', () => { clearTimeout(timer); reject(new DOMException('Aborted', 'AbortError')); });
      })));
      const request = queryGeminiAi('', state, 'default', { seat: 'ai' });
      await vi.advanceTimersByTimeAsync(80_000);
      expect((await request).actions[0].type).toBe('PLAY_LAND');
      expect(snapshot().entries.find(e => e.kind === 'ai-request').timeoutMs).toBe(180_000);
      expect(getAiHealth('ai').down).toBe(false);
    } finally { vi.useRealTimers(); setDebugCapture(false); }
  });
  it('keeps the timeout and match cancellation active after response headers arrive', async () => {
    vi.useFakeTimers();
    try {
      setAiConfig({provider:'custom',baseUrl:'http://localhost:1234/v1',model:'local'});
      vi.stubGlobal('fetch',vi.fn(async (_url,{signal})=>({ok:true,status:200,
        json:()=>new Promise((_resolve,reject)=>{
          if(signal.aborted)reject(new DOMException('Aborted','AbortError'));
          else signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')),{once:true});
        })})));
      const request=queryGeminiAi('',state,'default',{seat:'ai'});
      await vi.advanceTimersByTimeAsync(180_000);expect((await request).failure.kind).toBe(AI_FAILURE.TIMEOUT);
      const controller=new AbortController();
      const abandoned=queryGeminiAi('',state,'default',{seat:'ai2',signal:controller.signal});
      await vi.advanceTimersByTimeAsync(10);controller.abort();
      expect((await abandoned).failure).toBeUndefined();expect(getAiHealth('ai2').failures).toBe(0);
    } finally {vi.useRealTimers();}
  });
  it('still times out a custom backend and cancels abandoned matches promptly', async () => {
    vi.useFakeTimers();
    try {
      setAiConfig({ provider: 'custom', baseUrl: 'http://localhost:1234/v1', model: 'local' });
      vi.stubGlobal('fetch', vi.fn((_url, { signal }) => new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
      })));
      const request = queryGeminiAi('', state, 'default', { seat: 'ai' });
      await vi.advanceTimersByTimeAsync(180_000);
      expect((await request).failure.kind).toBe(AI_FAILURE.TIMEOUT);
      const controller = new AbortController();
      const abandoned = queryGeminiAi('', state, 'default', { seat: 'ai2', signal: controller.signal });
      controller.abort();
      expect((await abandoned).failure).toBeUndefined();
      expect(getAiHealth('ai2').failures).toBe(0);
    } finally { vi.useRealTimers(); }
  });
});
