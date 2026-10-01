import { describe, it, expect } from 'vitest';
import { generateDummyActions } from '../dummyAi';
import { validateAiAction } from '../aiValidation';
import { applyAiAction } from '../../engine/aiExecutor';
import { viewFor, fromView, swapAction } from '../../engine/mirror';
import { preconCard, podState, creature, seats } from '../../engine/__tests__/precon-helpers';

const mangler = (side = 'ai') => preconCard('Dusk Mangler', side);
const land = (id, extra = {}) => ({ instanceId: id, name: 'Swamp', owner: 'ai',
  typeLine: 'Basic Land — Swamp', rulesText: '({T}: Add {B}.)', ...extra });
const setup = (extra = {}) => ({ ...podState(), activePlayer: 'ai', priorityPlayer: 'ai',
  aiHand: [mangler()], aiManaPool: { B: 2, C: 5 }, landsPlayedThisTurn: 1, ...extra });
const plannedCast = state => generateDummyActions(state).actions.find(a => a.type === 'CAST_SPELL');
const applyCast = (state, action = plannedCast(state)) => {
  expect(action).toBeTruthy();
  expect(validateAiAction(state, action).ok).toBe(true);
  const result = applyAiAction(state, action);
  expect(result.shouldPause).toBe(true);
  expect(result.state.stack.some(item => item.card?.name === 'Dusk Mangler')).toBe(true);
  expect(result.state.logHistory.some(line => /\[Validator\]/.test(line))).toBe(false);
  expect(result.notes).toEqual([]);   // 0.51.0 fix pass 2 — a refusal is a note now, not a log line
  return result.state;
};

describe('Practice Dusk Mangler additional cost decisions', () => {
  it('pays life to retain valuable permanents and its only hand card', () => {
    const state = setup({ aiBattlefield: [creature('ai_big', { power: '6', toughness: '6', cmc: 6 })] });
    expect(plannedCast(state)).toMatchObject({ additionalCostChoices: [2] });
    const done = applyCast(state);
    expect(done.aiLife).toBe(36);
    expect(done.aiHand).toEqual([]);
    expect(done.aiBattlefield.map(c => c.instanceId)).toContain('ai_big');
  });

  it('sacrifices a small token before spending healthy life', () => {
    const state = setup({ aiBattlefield: [creature('ai_token', { power: '1', toughness: '1', isToken: true })] });
    expect(plannedCast(state)).toMatchObject({ additionalCostChoices: [0], sacrificeIds: ['ai_token'] });
    const done = applyCast(state);
    expect(done.aiLife).toBe(40);
    expect(done.aiBattlefield).toEqual([]);
  });

  it('discards a spare land after enough lands are already in play', () => {
    const state = setup({ aiHand: [mangler(), land('ai_spare')],
      aiBattlefield: Array.from({ length: 7 }, (_, i) => land(`ai_land_${i}`, { tapped: true })) });
    expect(plannedCast(state)).toMatchObject({ additionalCostChoices: [1], discardIds: ['ai_spare'] });
    const done = applyCast(state);
    expect(done.aiLife).toBe(40);
    expect(done.aiGraveyard.map(c => c.instanceId)).toContain('ai_spare');
  });

  it('prefers discarding an expensive card to paying life when low', () => {
    const state = setup({ aiLife: 8, aiHand: [mangler(),
      creature('ai_expensive', { owner: 'ai', cmc: 12, manaCost: '{12}' })] });
    expect(plannedCast(state)).toMatchObject({ additionalCostChoices: [1], discardIds: ['ai_expensive'] });
    const done = applyCast(state);
    expect(done.aiLife).toBe(8);
    expect(done.aiGraveyard.map(c => c.instanceId)).toContain('ai_expensive');
  });

  it.each([4, 0])('does not repeatedly propose casting its sole hand card at %i life', life => {
    const state = setup({ aiLife: life });
    expect(plannedCast(state)).toBeUndefined();
    expect(plannedCast(state)).toBeUndefined();
    expect(generateDummyActions(state).actions).toEqual([{ type: 'PASS_PHASE' }]);
  });

  it('holds the spell if its life total is locked and other costs are unavailable', () => {
    const state = setup({ playerProtection: { ai: { lifeLocked: true } },
      aiBattlefield: [creature('ai_phased', { phasedOut: true })] });
    expect(plannedCast(state)).toBeUndefined();
  });

  it('continues to another useful spell when Mangler has no acceptable additional payment', () => {
    const state = setup({ aiLife: 4, aiManaPool: { B: 2, C: 6 }, aiCommandZone: {
      inZone: true, taxCount: 0,
      commander: creature('ai_commander', { owner: 'ai', isCommander: true, manaCost: '{8}', cmc: 8 })
    } });
    expect(plannedCast(state)).toEqual({ type: 'CAST_SPELL', cardId: 'ai_commander' });
  });

  it('counts pain from its mana source before choosing to pay four life', () => {
    const state = setup({ aiLife: 5, aiManaPool: { B: 2, C: 4 }, aiBattlefield: [{
      instanceId: 'ai_pain_land', owner: 'ai', name: 'Caves of Koilos', typeLine: 'Land',
      rulesText: '{T}: Add {W} or {B}. This land deals 1 damage to you.'
    }] });
    expect(plannedCast(state)).toBeUndefined();
  });

  it('does not discard a land it has already planned to play', () => {
    const state = setup({ aiLife: 4, landsPlayedThisTurn: 0, aiHand: [mangler(), land('ai_drop')] });
    const actions = generateDummyActions(state).actions;
    expect(actions).toEqual([{ type: 'PLAY_LAND', cardId: 'ai_drop' }]);
    const afterLand = applyAiAction(state, actions[0]).state;
    expect(generateDummyActions(afterLand).actions).toEqual([{ type: 'PASS_PHASE' }]);
  });

  it('can play one land and discard a different spare land after replanning', () => {
    const state = setup({ aiLife: 4, landsPlayedThisTurn: 0,
      aiHand: [mangler(), land('ai_drop'), land('ai_spare')],
      aiBattlefield: Array.from({ length: 6 }, (_, i) => land(`ai_land_${i}`, { tapped: true })) });
    const actions = generateDummyActions(state).actions;
    expect(actions).toEqual([{ type: 'PLAY_LAND', cardId: 'ai_drop' }]);
    const afterLand = applyAiAction(state, actions[0]).state;
    const cast = plannedCast(afterLand);
    expect(cast).toMatchObject({ additionalCostChoices: [1], discardIds: ['ai_spare'] });
    const done = applyCast(afterLand, cast);
    expect(done.aiBattlefield.map(c => c.instanceId)).toContain('ai_drop');
    expect(done.aiGraveyard.map(c => c.instanceId)).toContain('ai_spare');
  });

  it('taps a mana creature before sacrificing it when that is its legal payment', () => {
    const elf = creature('ai_elf', { owner: 'ai', power: '1', toughness: '1',
      rulesText: '{T}: Add {G}.', summoningSickness: false });
    const state = setup({ aiLife: 4, aiManaPool: { B: 2, C: 4 }, aiBattlefield: [elf] });
    expect(plannedCast(state)).toMatchObject({ additionalCostChoices: [0], sacrificeIds: ['ai_elf'] });
    const done = applyCast(state);
    expect(done.aiGraveyard.map(c => c.instanceId)).toContain('ai_elf');
    expect(done.aiLife).toBe(4);
  });

  it('does not spend the same token as both a mana source and the creature cost', () => {
    const treasure = creature('ai_treasure', { owner: 'ai', power: '1', toughness: '1', isToken: true,
      typeLine: 'Artifact Creature — Treasure', rulesText: '{T}, Sacrifice this token: Add one mana of any color.' });
    const state = setup({ aiLife: 4, aiManaPool: { B: 2, C: 4 }, aiBattlefield: [treasure] });
    expect(plannedCast(state)).toBeUndefined();
  });

  it('tries another sacrifice if its preferred token must produce the last mana', () => {
    const treasure = creature('ai_treasure', { owner: 'ai', power: '1', toughness: '1', isToken: true,
      typeLine: 'Artifact Creature — Treasure', rulesText: '{T}, Sacrifice this token: Add one mana of any color.' });
    const state = setup({ aiLife: 4, aiManaPool: { B: 2, C: 4 },
      aiBattlefield: [treasure, creature('ai_other', { owner: 'ai', power: '2', toughness: '2' })] });
    expect(plannedCast(state)).toMatchObject({ additionalCostChoices: [0], sacrificeIds: ['ai_other'] });
    const done = applyCast(state);
    expect(done.aiBattlefield).toEqual([]);
    expect(done.aiGraveyard.map(c => c.instanceId)).toContain('ai_other');
  });

  it('still pays the additional cost when casting for free from an opponent’s exile', () => {
    const state = setup({ aiHand: [], aiManaPool: {}, playerExile: [mangler('player')] });
    state.playerExile[0].castPermission = { by: 'ai', free: true };
    expect(plannedCast(state)).toMatchObject({ cardId: 'player_Dusk Mangler', additionalCostChoices: [2] });
    expect(applyCast(state).aiLife).toBe(36);
  });

  it.each(seats)('keeps the %s caster and sacrifice correct through its AI view', side => {
    const state = podState();
    state.activePlayer = side;
    state.priorityPlayer = side;
    state[side + 'Hand'] = [mangler(side)];
    state[side + 'ManaPool'] = { B: 2, C: 5 };
    state[side + 'Battlefield'] = [creature(side + '_token', { owner: side, isToken: true, power: '1', toughness: '1' })];
    const view = viewFor(state, side);
    const action = plannedCast(view);
    expect(swapAction(action, side, 'ai')).toMatchObject({ cardId: side + '_Dusk Mangler', sacrificeIds: [side + '_token'] });
    const done = fromView(applyCast(view), side);
    expect(done[side + 'Battlefield']).toEqual([]);
    expect(done[side + 'Life']).toBe(40);
  });
});
