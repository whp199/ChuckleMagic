import { describe, it, expect } from 'vitest';
import { generateDummyActions } from '../dummyAi';
import { validateAiAction } from '../aiValidation';
import { compileGameStatePrompt } from '../gemini';
import { applyAiAction } from '../../engine/aiExecutor';
import { viewFor, fromView, swapAction } from '../../engine/mirror';
import { preconCard, podState, creature, seats } from '../../engine/__tests__/precon-helpers';
import { fourSeatState } from './seats-prompts.fixture';

const effort = (side = 'ai', extra = {}) => preconCard('Collective Effort', side, extra);
const body = (id, extra = {}) => creature(id, { owner: 'ai', power: '1', toughness: '1', ...extra });
const threats = () => [creature('ai3_threat', { owner: 'ai3', power: '6', toughness: '6' }), preconCard('Black Market', 'ai3')];
const setup = (extra = {}) => ({ ...podState(), activePlayer: 'ai', priorityPlayer: 'ai',
  aiHand: [effort()], aiManaPool: { W: 2, C: 1 }, landsPlayedThisTurn: 1, ...extra });
const plannedCast = state => generateDummyActions(state).actions.find(a => a.type === 'CAST_SPELL');
const applyCast = (state, action = plannedCast(state)) => {
  expect(action).toBeTruthy();
  const validation = validateAiAction(state, action);
  expect(validation.ok, validation.reason).toBe(true);
  const result = applyAiAction(state, action);
  expect(result.shouldPause).toBe(true);
  expect(result.state.stack.at(-1)?.card.name).toBe('Collective Effort');
  expect(result.state.logHistory.some(line => /\[Validator\]/.test(line))).toBe(false);
  expect(result.notes).toEqual([]);   // 0.51.0 fix pass 2 — a refusal is a note now, not a log line
  return result.state;
};

describe('Practice Collective Effort mode and payment decisions', () => {
  it('chooses a useful removal mode with no creatures to pay escalate', () => {
    const state = setup({ ai3Battlefield: threats() });
    const action = plannedCast(state);
    expect(action).toMatchObject({ chosenModes: [0], targetCardIds: ['ai3_threat'], tapIds: [] });
    applyCast(state, action);
  });

  it('chooses only the counter mode and targets its own player seat', () => {
    const state = setup({ aiBattlefield: [body('ai_tapped', { tapped: true })] });
    const action = plannedCast(state);
    expect(action).toMatchObject({ chosenModes: [2], targetCardIds: ['ai'], tapIds: [] });
    applyCast(state, action);
  });

  it('holds the spell when every mode is blank', () => {
    const state = setup();
    expect(plannedCast(state)).toBeUndefined();
    expect(plannedCast(state)).toBeUndefined();
  });

  it('does not gift counters to an opponent when it has no creatures', () => {
    const state = setup({ ai3Battlefield: [body('ai3_small', { owner: 'ai3' })] });
    expect(plannedCast(state)).toBeUndefined();
  });

  it('pays one tap for two useful removal modes when only one creature is untapped', () => {
    const state = setup({ aiBattlefield: [body('ai_one')], ai3Battlefield: threats() });
    const action = plannedCast(state);
    expect(action).toMatchObject({ chosenModes: [0, 1], tapIds: ['ai_one'],
      targetCardIds: ['ai3_threat', 'ai3_Black Market'] });
    expect(applyCast(state, action).aiBattlefield[0].tapped).toBe(true);
  });

  it('pays two summoning-sick creatures for all three modes', () => {
    const state = setup({ aiBattlefield: [body('ai_one', { summoningSickness: true }),
      body('ai_two', { summoningSickness: true })], ai3Battlefield: threats() });
    const action = plannedCast(state);
    expect(action).toMatchObject({ chosenModes: [0, 1, 2], tapIds: ['ai_one', 'ai_two'],
      targetCardIds: ['ai3_threat', 'ai3_Black Market', 'ai'] });
    expect(applyCast(state, action).aiBattlefield.every(c => c.tapped)).toBe(true);
  });

  it('reduces its modes when a second escalate tap would consume the final mana source', () => {
    const state = setup({ aiManaPool: { W: 2 }, ai3Battlefield: threats(), aiBattlefield: [
      body('ai_elf', { rulesText: '{T}: Add {G}.', summoningSickness: false }),
      body('ai_spare', { summoningSickness: true })] });
    const action = plannedCast(state);
    expect(action).toMatchObject({ chosenModes: [0, 1], tapIds: ['ai_spare'] });
    const done = applyCast(state, action);
    expect(done.aiBattlefield.every(c => c.tapped)).toBe(true);
    expect(done.aiManaPool.W).toBe(0);
  });

  it('preserves the white mana creature while tapping two other creatures for all three modes', () => {
    const state = setup({ aiManaPool: { W: 1, C: 1 }, ai3Battlefield: threats(), aiBattlefield: [
      body('ai_mana', { rulesText: '{T}: Add {W}.', summoningSickness: false }),
      body('ai_spare1'), body('ai_spare2')] });
    const action = plannedCast(state);
    expect(action).toMatchObject({ chosenModes: [0, 1, 2], tapIds: ['ai_spare1', 'ai_spare2'] });
    expect(applyCast(state, action).aiBattlefield.every(c => c.tapped)).toBe(true);
  });

  it('uses already floated mana while tapping its now-untapped source for escalate', () => {
    const state = setup({ ai3Battlefield: threats(), aiBattlefield: [
      body('ai_mana', { rulesText: '{T}: Add {W}.', floatingFrom: { W: 1 } }), body('ai_spare')] });
    const action = plannedCast(state);
    expect(action.chosenModes).toEqual([0, 1, 2]);
    expect(new Set(action.tapIds)).toEqual(new Set(['ai_mana', 'ai_spare']));
    expect(applyCast(state, action).aiBattlefield.every(c => c.tapped)).toBe(true);
  });

  it('does not pay with phased-out or opposing creatures', () => {
    const state = setup({ aiBattlefield: [body('ai_phased', { phasedOut: true })], ai3Battlefield: threats() });
    const action = plannedCast(state);
    expect(action).toMatchObject({ chosenModes: [0], tapIds: [] });
    applyCast(state, action);
  });

  it('still pays escalate when casting for free from an opponent’s exile', () => {
    const state = setup({ aiHand: [], aiManaPool: {}, ai3Battlefield: threats(),
      playerExile: [effort('player', { castPermission: { by: 'ai', free: true } })],
      aiBattlefield: [body('ai_one'), body('ai_two')] });
    const action = plannedCast(state);
    expect(action).toMatchObject({ cardId: 'player_Collective Effort', chosenModes: [0, 1, 2], tapIds: ['ai_one', 'ai_two'] });
    expect(applyCast(state, action).aiBattlefield.every(c => c.tapped)).toBe(true);
  });

  it.each(seats)('keeps %s creature payments and self-target in the correct seat', side => {
    const state = podState(), opponent = seats.find(seat => seat !== side);
    state.activePlayer = side; state.priorityPlayer = side;
    state[side + 'Hand'] = [effort(side)]; state[side + 'ManaPool'] = { W: 2, C: 1 };
    state[side + 'Battlefield'] = [body(side + '_one', { owner: side }), body(side + '_two', { owner: side })];
    state[opponent + 'Battlefield'] = [creature(opponent + '_threat', { owner: opponent, power: '6', toughness: '6' }),
      preconCard('Black Market', opponent)];
    const view = viewFor(state, side), action = plannedCast(view);
    expect(swapAction(action, side, 'ai')).toMatchObject({ chosenModes: [0, 1, 2],
      tapIds: [side + '_one', side + '_two'], targetCardIds: [opponent + '_threat', opponent + '_Black Market', side] });
    const done = fromView(applyCast(view, action), side);
    expect(done[side + 'Battlefield'].every(c => c.tapped)).toBe(true);
  });
});

describe('Collective Effort instructions for model opponents', () => {
  const prompt = state => compileGameStatePrompt({ ...fourSeatState(), ...state }, 'jace');
  const section = state => prompt(state).split('-- ESCALATE CAST COSTS (AI) --')[1]?.split('-- YOUR BATTLEFIELD')[0];

  it('explains zero, one, and two tap costs plus the self-player counter target', () => {
    const text = section(setup({ aiBattlefield: [body('ai_ready'), body('ai_sick', { summoningSickness: true }),
      body('ai_tapped', { tapped: true }), body('ai_phased', { phasedOut: true })] }));
    expect(text).toContain('exactly zero, one, or two distinct tapIds');
    expect(text).toContain('summoning-sick creatures can pay this cost');
    expect(text).toContain('Do not use the same creature to tap for mana and to pay escalate');
    expect(text).toContain('Eligible tapIds: ["ai_ready","ai_sick"]');
    expect(text).toContain('Mode 2 targets a player seat, not a creature');
    expect(text).toContain('targetCardIds entry should be "ai"');
    expect(text).toContain('cast without paying its mana cost');
  });

  it('includes permitted exile casts and hides an opponent’s hand', () => {
    const state = setup({ aiHand: [], playerHand: [effort('player')],
      ai3Exile: [effort('ai3', { castPermission: { by: 'ai', free: true } })] });
    expect(section(state)).toContain('[ID: ai3_Collective Effort]');
    expect(section(state)).not.toContain('player_Collective Effort');
    delete state.ai3Exile[0].castPermission;
    expect(section(state)).toBeUndefined();
  });

  it('uses the acting seat’s view for eligible tap IDs', () => {
    const state = setup({ aiHand: [], ai2Hand: [effort('ai2')], activePlayer: 'ai2',
      ai2Battlefield: [body('ai2_sick', { owner: 'ai2', summoningSickness: true })],
      aiBattlefield: [body('ai_other')] });
    const text = section(viewFor(state, 'ai2'));
    expect(text).toContain('Eligible tapIds: ["ai_sick"]');
    expect(text).not.toContain('ai2_other');
  });
});
