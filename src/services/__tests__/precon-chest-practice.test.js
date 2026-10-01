import { describe, it, expect, vi } from 'vitest';
import { generateDummyActions } from '../dummyAi';
import { validateAiAction } from '../aiValidation';
import { compileGameStatePrompt } from '../gemini';
import { loadScenario, toScenario } from '../scenario';
import { applyAiAction } from '../../engine/aiExecutor';
import { applyMutations } from '../../engine/mutations';
import { castableFromExile, castCostUnderPermission, playableExiledLands } from '../../engine/abilities';
import { parseManaCost, solveManaPayment } from '../rules';
import { viewFor, fromView, swapAction } from '../../engine/mirror';
import { preconCard, podState, creature, seats } from '../../engine/__tests__/precon-helpers';
import { fourSeatState } from './seats-prompts.fixture';

vi.mock('../scryfall', () => ({
  fetchCardDetails: vi.fn(async name => {
    const { preconCard } = await import('../../engine/__tests__/precon-helpers');
    return preconCard(name, 'player');
  }),
  fetchTokenDetails: vi.fn(async () => null)
}));

const chest = (side = 'ai') => preconCard("Dead Man's Chest", side);
const permission = (side = 'ai', extra = {}) => ({ by: side, free: false, anyColor: true, anyType: true,
  includeLands: false, maxMv: null, sourceName: "Dead Man's Chest", ...extra });
const setup = (extra = {}) => ({ ...podState(), activePlayer: 'ai', priorityPlayer: 'ai',
  aiHand: [chest()], aiManaPool: { B: 1, C: 1 }, landsPlayedThisTurn: 1, ...extra });
const plannedCast = state => generateDummyActions(state).actions.find(a => a.type === 'CAST_SPELL');
const applyCast = (state, action = plannedCast(state)) => {
  expect(action).toBeTruthy();
  const checked = validateAiAction(state, action);
  expect(checked.ok, checked.reason).toBe(true);
  const result = applyAiAction(state, action);
  expect(result.shouldPause).toBe(true);
  expect(result.state.stack.some(item => item.card.instanceId === action.cardId)).toBe(true);
  expect(result.state.logHistory.some(line => /\[Validator\]/.test(line))).toBe(false);
  expect(result.notes).toEqual([]);   // 0.51.0 fix pass 2 — a refusal is a note now, not a log line
  return result.state;
};
const exile = (names, side = 'ai', owner = 'ai3', extra = {}) => applyMutations({
  ...setup({ aiHand: [], aiManaPool: {} }), [owner + 'Library']: names.map(name => preconCard(name, owner)), ...extra
}, [{ type: 'EXILE_TOP', from: owner, amount: names.length, castPermission: permission(side) }], side);

describe('Practice Dead Man’s Chest Aura targeting', () => {
  it('targets a legal opposing creature instead of its larger friendly creature', () => {
    const state = setup({ aiBattlefield: [creature('ai_big', { owner: 'ai', power: '12', toughness: '12' })],
      ai3Battlefield: [creature('ai3_host', { owner: 'ai3' })] });
    const action = plannedCast(state);
    expect(action).toMatchObject({ targetCardId: 'ai3_host' });
    applyCast(state, action);
  });

  it('holds the Aura when only its own creatures exist, including ones owned by opponents', () => {
    const state = setup({ aiBattlefield: [creature('ai3_stolen', { owner: 'ai3' })] });
    expect(plannedCast(state)).toBeUndefined();
    expect(plannedCast(state)).toBeUndefined();
  });

  it('skips phased-out and hexproof opponents in favor of an available legal host', () => {
    const state = setup({ ai2Battlefield: [creature('ai2_hexproof', { owner: 'ai2', hexproof: true, power: '10' }),
      creature('ai2_phased', { owner: 'ai2', phasedOut: true, power: '9' })],
      ai3Battlefield: [creature('ai3_host', { owner: 'ai3' })] });
    expect(plannedCast(state)).toMatchObject({ targetCardId: 'ai3_host' });
    applyCast(state);
  });

  it.each(seats)('%s may enchant its own card while an opponent controls it', side => {
    const state = podState(), opponent = seats.find(seat => seat !== side);
    state.activePlayer = side; state.priorityPlayer = side;
    state[side + 'Hand'] = [chest(side)]; state[side + 'ManaPool'] = { B: 1, C: 1 };
    state[opponent + 'Battlefield'] = [creature(side + '_stolen', { owner: side })];
    const view = viewFor(state, side), action = plannedCast(view);
    expect(swapAction(action, side, 'ai')).toMatchObject({ cardId: side + "_Dead Man's Chest", targetCardId: side + '_stolen' });
    expect(fromView(applyCast(view, action), side).stack.at(-1).controller).toBe(side);
  });
});

describe('Dead Man’s Chest paid exile casting integration', () => {
  it('exiles lands without making them playable and never casts other cards for free', () => {
    const state = exile(['Forest', 'Sun Titan']);
    expect(state.ai3Exile[0].castPermission).toBeUndefined();
    expect(playableExiledLands(state, 'ai')).toEqual([]);
    expect(castableFromExile(state.ai3Exile[1], state, 'ai')).toBe(true);
    expect(plannedCast(state)).toBeUndefined();
  });

  it('uses off-color mana, spends the total cost, and consumes permission when cast', () => {
    const state = exile(['Sun Titan'], 'ai', 'ai3', { aiManaPool: { R: 6 } });
    const done = applyCast(state);
    expect(done.aiManaPool.R).toBe(0);
    expect(done.ai3Exile).toEqual([]);
    expect(done.stack.at(-1).card.castPermission).toBeUndefined();
    expect(done.stack.at(-1).card.owner).toBe('ai3');
    expect(done.stack.at(-1).controller).toBe('ai');
  });

  it('keeps additional costs when using any-type mana from exile', () => {
    const state = exile(['Dusk Mangler'], 'ai', 'ai3', { aiManaPool: { W: 7 } });
    const action = plannedCast(state);
    expect(action).toMatchObject({ additionalCostChoices: [2] });
    const done = applyCast(state, action);
    expect(done.aiLife).toBe(36);
    expect(done.aiManaPool.W).toBe(0);
  });

  it('does not waive an unpayable additional cost', () => {
    const state = exile(['Dusk Mangler'], 'ai', 'ai3', { aiManaPool: { W: 7 }, aiLife: 4 });
    expect(plannedCast(state)).toBeUndefined();
  });

  it('any-type permission also converts a required colorless pip, while any-color alone preserves it', () => {
    const state = exile(['Sol Ring']), card = state.ai3Exile[0], cost = parseManaCost('{1}{B}{C}');
    const anyType = castCostUnderPermission(card, state, 'ai', cost);
    expect(solveManaPayment(anyType, { R: 3 }, []).ok).toBe(true);
    card.castPermission.anyType = false;
    const anyColor = castCostUnderPermission(card, state, 'ai', cost);
    expect(solveManaPayment(anyColor, { R: 3 }, []).ok).toBe(false);
    expect(solveManaPayment(anyColor, { R: 2, C: 1 }, []).ok).toBe(true);
  });

  it.each(['declareAttackers', 'upkeep'])('does not authorize a sorcery-speed spell during %s', currentPhase => {
    const state = exile(['Sun Titan'], 'ai', 'ai3', { aiManaPool: { R: 6 }, currentPhase });
    expect(validateAiAction(state, { type: 'CAST_SPELL', cardId: 'ai3_Sun Titan' }).ok).toBe(false);
    expect(plannedCast(state)).toBeUndefined();
  });

  it('keeps sorcery timing on an opponent’s turn and permits instants with ordinary priority', () => {
    const state = exile(['Sun Titan', 'Terminate'], 'ai', 'ai3', {
      activePlayer: 'ai2', currentPhase: 'main1', aiManaPool: { U: 6 },
      ai2Battlefield: [creature('ai2_target', { owner: 'ai2' })]
    });
    expect(validateAiAction(state, { type: 'CAST_SPELL', cardId: 'ai3_Sun Titan' }).ok).toBe(false);
    applyCast(state, { type: 'CAST_SPELL', cardId: 'ai3_Terminate', targetCardId: 'ai2_target' });
  });

  it('survives later turns and JSON round trips without the Aura remaining on the battlefield', () => {
    const state = JSON.parse(JSON.stringify(exile(['Sun Titan'], 'ai', 'ai3', { aiManaPool: { R: 6 } })));
    state.turnNumber = 100;
    expect(castableFromExile(state.ai3Exile[0], state, 'ai')).toBe(true);
    applyCast(state);
  });

  it('survives scenario export/reload with new instance IDs and the original permission holder', async () => {
    const state = exile(['Sun Titan'], 'ai2', 'ai3', { activePlayer: 'ai2', priorityPlayer: 'ai2', ai2ManaPool: { R: 6 } });
    const spec = JSON.parse(JSON.stringify(toScenario(state)));
    const { state: loaded, warnings } = await loadScenario(spec);
    expect(warnings).toEqual([]);
    expect(loaded.ai3Exile[0].instanceId).not.toBe(state.ai3Exile[0].instanceId);
    expect(loaded.ai3Exile[0].castPermission).toEqual(permission('ai2'));
    const done = fromView(applyCast(viewFor(loaded, 'ai2')), 'ai2');
    expect(done.ai3Exile).toEqual([]);
    expect(done.stack.at(-1).controller).toBe('ai2');
    expect(done.stack.at(-1).card.owner).toBe('ai3');
  });

  it.each(seats)('%s pays for and controls a spell from another owner’s exile', side => {
    const owner = seats.find(seat => seat !== side);
    const state = exile(['Sun Titan'], side, owner, {
      activePlayer: side, priorityPlayer: side, [side + 'ManaPool']: { R: 6 }
    });
    const done = fromView(applyCast(viewFor(state, side)), side);
    expect(done[owner + 'Exile']).toEqual([]);
    expect(done[side + 'ManaPool'].R).toBe(0);
    expect(done.stack.at(-1)).toMatchObject({ controller: side, card: { owner } });
  });

  it('does not retain permission after the card leaves exile and is exiled again', () => {
    let state = exile(['Sun Titan']);
    state = applyMutations(state, [{ type: 'MOVE_CARD', cardId: 'ai3_Sun Titan', to: 'hand' }], 'ai');
    expect(state.ai3Hand[0].castPermission).toBeUndefined();
    state = applyMutations(state, [{ type: 'MOVE_CARD', cardId: 'ai3_Sun Titan', to: 'exile' }], 'ai');
    expect(castableFromExile(state.ai3Exile[0], state, 'ai')).toBe(false);
  });
});

describe('Paid-AI exile permission instructions', () => {
  const prompt = state => compileGameStatePrompt({ ...fourSeatState(), ...state }, 'jace');
  const exileSection = state => prompt(state).split('-- CASTABLE FROM EXILE OR YOUR GRAVEYARD (AI) --')[1]?.split('-- YOUR COMMANDER')[0];

  it('explains colored and colorless requirements, full cost, additional costs, and normal timing', () => {
    const text = exileSection(exile(['Sun Titan']));
    expect(text).toContain('any mana may pay colored requirements and printed {C} requirements');
    expect(text).toContain('Pay the total mana cost and any additional costs');
    expect(text).toContain('Normal spell timing still applies');
    expect(text).not.toContain('free ones cost no mana');
  });

  it('distinguishes an any-color permission that cannot replace colorless mana', () => {
    const state = exile(['Sun Titan']); state.ai3Exile[0].castPermission.anyType = false;
    expect(exileSection(state)).toContain('printed {C} still requires colorless mana');
  });

  it('filters expired, missing-source, wrong-holder, and wrong-zone permissions', () => {
    const state = setup({ aiHand: [], aiGraveyard: [preconCard('Sun Titan', 'ai', { castPermission: permission() })],
      ai3Exile: [preconCard('Anger', 'ai3', { castPermission: permission('ai2') }),
        preconCard('Sol Ring', 'ai3', { castPermission: permission('ai', { expiresAfterTurn: 0 }) }),
        preconCard('Mind Stone', 'ai3', { castPermission: permission('ai', { whileSourcePresent: 'missing' }) })] });
    expect(exileSection(state)).toBeUndefined();
  });

  it('keeps a third-seat actor’s permission and source IDs in its own view', () => {
    const state = exile(['Sun Titan'], 'ai2', 'player', { activePlayer: 'ai2', priorityPlayer: 'ai2' });
    const text = exileSection(viewFor(state, 'ai2'));
    expect(text).toContain('player_Sun Titan');
    expect(text).toContain('Exile mana permission');
  });
});
