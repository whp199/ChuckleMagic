import { describe, it, expect } from 'vitest';
import { validateAiAction, validateEnactorMutations } from '../aiValidation';
import { robustJsonParse } from '../gemini';

const state = () => ({
  aiHand: [
    { instanceId: 'ai_h1', name: 'Llanowar Elves', typeLine: 'Creature — Elf Druid', manaCost: '{G}' },
    { instanceId: 'ai_h2', name: 'Forest', typeLine: 'Basic Land — Forest' }
  ],
  aiBattlefield: [
    { instanceId: 'ai_b1', name: 'Forest', typeLine: 'Basic Land — Forest', rulesText: '({T}: Add {G}.)', tapped: false },
    { instanceId: 'ai_b2', name: 'Grizzly Bears', typeLine: 'Creature — Bear', rulesText: '', tapped: false, summoningSickness: false, counters: 0 },
    { instanceId: 'ai_b3', name: 'Sick Bear', typeLine: 'Creature — Bear', rulesText: '', tapped: false, summoningSickness: true, counters: 0 }
  ],
  playerBattlefield: [
    { instanceId: 'p_b1', name: 'Elf Token', typeLine: 'Token Creature — Elf', tapped: false, counters: 0 }
  ],
  aiGraveyard: [],
  aiExile: [],
  aiLibrary: [],
  aiCommandZone: { commander: { instanceId: 'ai_cmd1', name: 'Aesi' }, inZone: true, taxCount: 0 },
  landsPlayedThisTurn: 0
});

describe('validateAiAction', () => {
  it('accepts PASS_PHASE', () => {
    expect(validateAiAction(state(), { type: 'PASS_PHASE' }).ok).toBe(true);
  });

  // 0.51.0 — the pass-through: `until: 'endOfTurn'` is the one field a pass keeps.
  it('keeps PASS_PHASE until endOfTurn and drops any other until or extra field', () => {
    expect(validateAiAction(state(), { type: 'PASS_PHASE', until: 'endOfTurn' })).toEqual({ ok: true, action: { type: 'PASS_PHASE', until: 'endOfTurn' } });
    expect(validateAiAction(state(), { type: 'PASS_PHASE', until: 'endOfTurn', cardId: 'ai_b2' }).action).toEqual({ type: 'PASS_PHASE', until: 'endOfTurn' });
    expect(validateAiAction(state(), { type: 'PASS_PHASE', until: 'forever' })).toEqual({ ok: true, action: { type: 'PASS_PHASE' } });
    expect(validateAiAction(state(), { type: 'PASS_PHASE', until: 'nextTurn', junk: { a: 1 } }).action).toEqual({ type: 'PASS_PHASE' });
    expect(validateAiAction(state(), { type: 'PASS_PHASE' }).action).toEqual({ type: 'PASS_PHASE' });
  });

  it('rejects malformed and unknown actions', () => {
    expect(validateAiAction(state(), null).ok).toBe(false);
    expect(validateAiAction(state(), { type: 'HACK_STATE' }).ok).toBe(false);
  });

  it('TAP_CARD requires an untapped AI permanent and normalizes addMana', () => {
    expect(validateAiAction(state(), { type: 'TAP_CARD', cardId: 'nope' }).ok).toBe(false);
    expect(validateAiAction(state(), { type: 'TAP_CARD', cardId: 'p_b1' }).ok).toBe(false);
    const fixed = validateAiAction(state(), { type: 'TAP_CARD', cardId: 'ai_b1', addMana: 'U' });
    expect(fixed.ok).toBe(true);
    expect(fixed.action.addMana).toBe('G'); // Forest can't make blue
  });

  it('CAST_SPELL requires hand or castable commander', () => {
    expect(validateAiAction(state(), { type: 'CAST_SPELL', cardId: 'ai_h1' }).ok).toBe(true);
    expect(validateAiAction(state(), { type: 'CAST_SPELL', cardId: 'ai_cmd1' }).ok).toBe(true);
    expect(validateAiAction(state(), { type: 'CAST_SPELL', cardId: 'p_b1' }).ok).toBe(false);
    const zoneOut = state();
    zoneOut.aiCommandZone.inZone = false;
    expect(validateAiAction(zoneOut, { type: 'CAST_SPELL', cardId: 'ai_cmd1' }).ok).toBe(false);
  });

  // The AI's queue is asynchronous: a decision made about main1 can come back
  // seconds later, in a step the game has since walked into, and the queue
  // executes it wherever it lands. In the reported 0.4.0 hang that was a
  // Lightning Greaves cast in the AI's OWN declare-attackers step. CR 307.1
  // applies to the opponent too.
  describe('CAST_SPELL timing (CR 307.1)', () => {
    const at = (over) => ({ ...state(), currentPhase: 'main1', activePlayer: 'ai', stack: [], ...over });
    const sorcerySpeed = { type: 'CAST_SPELL', cardId: 'ai_h1' };   // Llanowar Elves

    it('allows a sorcery-speed cast in the AI\'s own main phase, empty stack', () => {
      expect(validateAiAction(at({}), sorcerySpeed).ok).toBe(true);
      expect(validateAiAction(at({ currentPhase: 'main2' }), sorcerySpeed).ok).toBe(true);
    });

    it('rejects a sorcery-speed cast outside a main phase', () => {
      ['beginCombat', 'declareAttackers', 'declareBlockers', 'upkeep', 'end'].forEach(step => {
        const res = validateAiAction(at({ currentPhase: step }), sorcerySpeed);
        expect(res.ok, `${step} let a sorcery-speed spell through`).toBe(false);
        expect(res.reason).toMatch(/step/);
      });
    });

    it('rejects a sorcery-speed cast with anything on the stack', () => {
      const res = validateAiAction(at({ stack: [{ instanceId: 's1', controller: 'ai' }] }), sorcerySpeed);
      expect(res.ok).toBe(false);
      expect(res.reason).toMatch(/stack/);
    });

    it('rejects a sorcery-speed cast on the player\'s turn', () => {
      expect(validateAiAction(at({ activePlayer: 'player' }), sorcerySpeed).ok).toBe(false);
    });

    it('lets instants and flash through in every one of those windows', () => {
      const withInstant = (over) => {
        const s = at(over);
        s.aiHand = [
          { instanceId: 'ai_i1', name: 'Counterspell', typeLine: 'Instant', manaCost: '{U}{U}' },
          { instanceId: 'ai_f1', name: 'Ambush Viper', typeLine: 'Creature — Snake', keywords: ['Flash'] }
        ];
        return s;
      };
      ['ai_i1', 'ai_f1'].forEach(cardId => {
        expect(validateAiAction(withInstant({ currentPhase: 'declareBlockers', activePlayer: 'player' }),
          { type: 'CAST_SPELL', cardId }).ok).toBe(true);
        expect(validateAiAction(withInstant({ stack: [{ instanceId: 's1', controller: 'player' }] }),
          { type: 'CAST_SPELL', cardId }).ok).toBe(true);
      });
    });

    it('does not judge timing when the state does not say what step it is', () => {
      // Fixtures without a phase are not making a claim; reject only what is
      // provably illegal.
      expect(validateAiAction(state(), sorcerySpeed).ok).toBe(true);
    });
  });

  it('PLAY_LAND requires a land in hand', () => {
    expect(validateAiAction({...state(),currentPhase:'main1',activePlayer:'ai',priorityPlayer:'ai'}, { type: 'PLAY_LAND', cardId: 'ai_h2' }).ok).toBe(true);
    expect(validateAiAction({...state(),currentPhase:'main1',activePlayer:'ai',priorityPlayer:'ai'}, { type: 'PLAY_LAND', cardId: 'ai_h1' }).ok).toBe(false);
  });

  it('DECLARE_ATTACK enforces summoning sickness', () => {
    // 0.7.15 ZK — in the step where attacking is legal at all. This fixture used
    // to leave the step unset, which is how the validator came to have no
    // opinion about it.
    const combat = { ...state(), currentPhase: 'declareAttackers', activePlayer: 'ai' };
    expect(validateAiAction(combat, { type: 'DECLARE_ATTACK', cardId: 'ai_b2' }).ok).toBe(true);
    expect(validateAiAction(combat, { type: 'DECLARE_ATTACK', cardId: 'ai_b3' }).ok).toBe(false);
    expect(validateAiAction(combat, { type: 'DECLARE_ATTACK', cardId: 'ai_b1' }).ok).toBe(false); // a land
  });

  it('DECLARE_ATTACK is refused outside the AI\'s declare attackers step', () => {
    // CR 508.1, the AI half. The model is asked for actions in main1 and main2
    // too, and an accepted attack there TAPPED the creature and was then
    // discarded at beginCombat without untapping — the AI cheating itself out
    // of an attacker.
    const legal = { ...state(), currentPhase: 'declareAttackers', activePlayer: 'ai' };
    ['untap', 'upkeep', 'draw', 'main1', 'beginCombat', 'declareBlockers',
      'combatDamage', 'endCombat', 'main2', 'end'].forEach(step => {
      const res = validateAiAction({ ...legal, currentPhase: step },
        { type: 'DECLARE_ATTACK', cardId: 'ai_b2' });
      expect({ step, ok: res.ok }).toEqual({ step, ok: false });
    });
    // …and not on the PLAYER's declare attackers step either.
    expect(validateAiAction({ ...legal, activePlayer: 'player' },
      { type: 'DECLARE_ATTACK', cardId: 'ai_b2' }).ok).toBe(false);
  });

  it('CHANGE_LIFE bounds the swing', () => {
    const result = validateAiAction(state(), { type: 'CHANGE_LIFE', target: 'Player', amount: -999 });
    expect(result.ok).toBe(true);
    expect(result.action.amount).toBe(-40);
    expect(validateAiAction(state(), { type: 'CHANGE_LIFE', target: 'Player' }).ok).toBe(false);
  });

  it('ADD_COUNTER resolves the owning side and bounds amount', () => {
    const onPlayer = validateAiAction(state(), { type: 'ADD_COUNTER', cardId: 'p_b1', amount: 100 });
    expect(onPlayer.ok).toBe(true);
    expect(onPlayer.action.side).toBe('player');
    expect(onPlayer.action.amount).toBe(20);
    expect(validateAiAction(state(), { type: 'ADD_COUNTER', cardId: 'ghost' }).ok).toBe(false);
  });

  it('MOVE_ZONE verifies the source zone contents', () => {
    expect(validateAiAction(state(), { type: 'MOVE_ZONE', cardId: 'ai_h1', from: 'hand', to: 'graveyard' }).ok).toBe(true);
    expect(validateAiAction(state(), { type: 'MOVE_ZONE', cardId: 'ai_h1', from: 'battlefield', to: 'graveyard' }).ok).toBe(false);
    expect(validateAiAction(state(), { type: 'MOVE_ZONE', cardId: 'ai_h1', from: 'hand', to: 'moonbase' }).ok).toBe(false);
  });
});

describe('validateEnactorMutations', () => {
  it('bounds token, draw, life and counter magnitudes', () => {
    const { accepted, rejected } = validateEnactorMutations(state(), [
      { type: 'CREATE_TOKEN', name: 'Plant', count: 500 },
      { type: 'DRAW_CARDS', amount: 99 },
      { type: 'CHANGE_LIFE', target: 'Player', amount: -500 },
      { type: 'ADD_COUNTER', cardId: 'ai_b2', amount: 99 }
    ]);
    expect(rejected).toHaveLength(0);
    expect(accepted[0].count).toBe(20);
    expect(accepted[0].amount).toBe(20); // the applier reads `amount`
    expect(accepted[1].amount).toBe(10);
    expect(accepted[2].amount).toBe(-40);
    expect(accepted[3].amount).toBe(20);
  });

  it('rejects mutations for nonexistent cards and unknown types', () => {
    const { accepted, rejected } = validateEnactorMutations(state(), [
      { type: 'ADD_COUNTER', cardId: 'ghost' },
      { type: 'TAP_UNTAP_CARD', cardId: 'ghost' },
      { type: 'SET_LIFE_TO_ZERO' },
      { type: 'LOG_MESSAGE', message: 'ok' }
    ]);
    expect(accepted).toHaveLength(1);
    expect(rejected).toHaveLength(3);
  });
});

describe('robustJsonParse', () => {
  it('parses clean JSON', () => {
    expect(robustJsonParse('{"a":1}')).toEqual({ a: 1 });
  });

  it('strips markdown fences', () => {
    expect(robustJsonParse('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });

  it('extracts JSON from surrounding prose containing braces', () => {
    const text = 'Sure! Here {is} my answer:\n{"actions":[{"type":"PASS_PHASE"}]}\nHope that helps.';
    expect(robustJsonParse(text).actions[0].type).toBe('PASS_PHASE');
    const clean = 'Here is my answer:\n{"actions":[{"type":"PASS_PHASE"}]}\nDone.';
    expect(robustJsonParse(clean).actions[0].type).toBe('PASS_PHASE');
  });

  it('repairs trailing commas', () => {
    expect(robustJsonParse('{"a":[1,2,],}')).toEqual({ a: [1, 2] });
  });

  it('handles strings containing braces and escapes', () => {
    const text = 'noise {"dialogue":"I win \\" }{ ha","actions":[]} trailing';
    expect(robustJsonParse(text).dialogue).toContain('ha');
  });

  it('throws on garbage', () => {
    expect(() => robustJsonParse('no json here at all')).toThrow();
  });
});
