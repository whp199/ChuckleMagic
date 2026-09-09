import { describe, it, expect, beforeEach } from 'vitest';
import { generateDummyActions } from '../dummyAi';
import { validateAiAction } from '../aiValidation';
import { applyAiAction } from '../../engine/aiExecutor';

// aiConfig touches localStorage: give the node test env a simple stub
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
  get length() { return store.size; },
  key: (i) => [...store.keys()][i]
};

const { getAiConfig, setAiConfig, clearAiConfig } = await import('../aiConfig');

const forest = (id) => ({
  instanceId: id, name: 'Forest', typeLine: 'Basic Land — Forest',
  rulesText: '({T}: Add {G}.)', tapped: false
});

const practiceState = () => ({
  activePlayer: 'ai',
  currentPhase: 'main1',
  turnNumber: 3,
  landsPlayedThisTurn: 0,
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiHand: [
    { instanceId: 'h_land', name: 'Forest', typeLine: 'Basic Land — Forest', rulesText: '({T}: Add {G}.)' },
    { instanceId: 'h_elf', name: 'Llanowar Elves', typeLine: 'Creature — Elf Druid', manaCost: '{G}', power: '1', toughness: '1' },
    { instanceId: 'h_big', name: 'Big Beast', typeLine: 'Creature — Beast', manaCost: '{6}{G}{G}', power: '8', toughness: '8' }
  ],
  aiBattlefield: [forest('b_f1'), forest('b_f2')],
  playerBattlefield: [],
  aiGraveyard: [],
  aiExile: [],
  aiLibrary: [],
  aiCommandZone: { commander: { instanceId: 'cmd', name: 'Aesi', manaCost: '{4}{G}{U}' }, inZone: true, taxCount: 0 }
});

describe('practice dummy AI', () => {
  it('plays a land and casts what it can afford in main phase', () => {
    const state = { ...practiceState(), logHistory: [] };
    const landPlan = generateDummyActions(state);
    expect(landPlan.actions).toEqual([{ type: 'PLAY_LAND', cardId: 'h_land' }]);
    const afterLand = applyAiAction(state, landPlan.actions[0]).state;
    const result = generateDummyActions(afterLand);
    const types = result.actions.map(a => a.type);
    expect(types).not.toContain('PLAY_LAND');
    expect(types).toContain('CAST_SPELL');
    expect(types[types.length - 1]).toBe('PASS_PHASE');
    // It should pick the affordable elf, not the 8-drop
    const cast = result.actions.find(a => a.type === 'CAST_SPELL');
    expect(cast.cardId).toBe('h_elf');
  });

  it('every generated action passes the validator', () => {
    const state = practiceState();
    const result = generateDummyActions(state);
    result.actions.forEach(action => {
      const check = validateAiAction(state, action);
      expect(check.ok, `${action.type} rejected: ${check.reason}`).toBe(true);
    });
  });

  it('attacks in combat when it out-muscles the defense', () => {
    const state = practiceState();
    state.currentPhase = 'combat';
    state.aiBattlefield = [
      { instanceId: 'atk1', name: 'Bear', typeLine: 'Creature — Bear', power: '4', toughness: '4', tapped: false, summoningSickness: false, rulesText: '' }
    ];
    const result = generateDummyActions(state);
    expect(result.actions.some(a => a.type === 'DECLARE_ATTACK')).toBe(true);
  });

  it('passes quietly when it is not its turn', () => {
    const state = practiceState();
    state.activePlayer = 'player';
    expect(generateDummyActions(state).actions).toEqual([{ type: 'PASS_PHASE' }]);
  });
});

describe('aiConfig migration', () => {
  beforeEach(() => store.clear());

  it('returns null when nothing is configured', () => {
    expect(getAiConfig()).toBeNull();
  });

  it('migrates a legacy gemini key', () => {
    store.set('gemini_api_key', 'AIzaSyTest123');
    const config = getAiConfig();
    expect(config).toMatchObject({ provider: 'gemini', apiKey: 'AIzaSyTest123' });
    expect(store.has('gemini_api_key')).toBe(false); // legacy key removed
  });

  it('migrates legacy openai-compatible settings to openrouter/custom', () => {
    store.set('ai_provider', 'openai-compatible');
    store.set('ai_base_url', 'https://openrouter.ai/api/v1');
    store.set('ai_api_key', 'sk-or-test');
    store.set('ai_model', 'meta-llama/llama-3-8b-instruct:free');
    expect(getAiConfig()).toMatchObject({ provider: 'openrouter', apiKey: 'sk-or-test' });

    store.clear();
    store.set('ai_provider', 'openai-compatible');
    store.set('ai_base_url', 'http://localhost:11434/v1');
    expect(getAiConfig()).toMatchObject({ provider: 'custom', baseUrl: 'http://localhost:11434/v1' });
  });

  it('ignores the dead sandbox_mock key', () => {
    store.set('gemini_api_key', 'sandbox_mock');
    expect(getAiConfig()).toBeNull();
  });

  it('round-trips set/clear', () => {
    setAiConfig({ provider: 'practice', apiKey: '', baseUrl: '', model: '', validatedAt: null });
    expect(getAiConfig().provider).toBe('practice');
    clearAiConfig();
    expect(getAiConfig()).toBeNull();
  });
});
