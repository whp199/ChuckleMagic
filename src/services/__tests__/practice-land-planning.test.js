import {resolveScriptedItem} from '../../engine/resolution';
import { describe, it, expect } from 'vitest';
import { generateDummyActions } from '../dummyAi';
import { validateAiAction } from '../aiValidation';
import { applyAiAction } from '../../engine/aiExecutor';
import { viewFor, fromView } from '../../engine/mirror';
import { preconCard, podState, seats } from '../../engine/__tests__/precon-helpers';

const setup = (side = 'ai', basics = 0, name = 'Smoldering Marsh') => {
  const state = podState();
  state.activePlayer = side;
  state.priorityPlayer = side;
  state.currentPhase = 'main1';
  state.landsPlayedThisTurn = 0;
  state[side + 'Hand'] = [preconCard(name, side), preconCard('Hellish Rebuke', side)];
  state[side + 'ManaPool'] = { C: 2 };
  state[side + 'Battlefield'] = Array.from({ length: basics }, (_, i) =>
    ({ ...preconCard('Plains', side), instanceId: `${side}_plains_${i}`, tapped: true }));
  return state;
};

const planAfterLand = (state, side = 'ai') => {
  const view = viewFor(state, side);
  const first = generateDummyActions(view);
  expect(first.actions).toEqual([{ type: 'PLAY_LAND', cardId: view.aiHand[0].instanceId }]);
  expect(validateAiAction(view, first.actions[0]).ok).toBe(true);
  const afterLand = applyAiAction(view, first.actions[0]).state;
  expect(afterLand.currentPhase).toBe('main1');
  expect(afterLand.priorityPlayer).toBe('ai');
  expect(afterLand.landsPlayedThisTurn).toBe(1);
  return { afterLand, second: generateDummyActions(afterLand) };
};

const verifyCast = (afterLand, second) => {
  const cast = second.actions.find(a => a.type === 'CAST_SPELL');
  expect(cast).toMatchObject({ cardId: 'ai_Hellish Rebuke' });
  expect(validateAiAction(afterLand, cast).ok).toBe(true);
  const applied = applyAiAction(afterLand, cast);
  const done = applied.state;
  expect(done.stack.some(item => item.card?.name === 'Hellish Rebuke')).toBe(true);
  expect(done.logHistory.some(line => /\[Validator\]/.test(line))).toBe(false);
  expect(applied.notes).toEqual([]);   // 0.51.0 fix pass 2 — a refusal is a note now, not a log line
};

describe('Practice replans from the committed land entry', () => {
  it.each(seats.flatMap(side => [0, 1, 2].map(basics => [side, basics])))('%s with %i basics respects Smoldering Marsh’s actual entry', (side, basics) => {
    const { afterLand, second } = planAfterLand(setup(side, basics), side);
    const real = fromView(afterLand, side);
    expect(real[side + 'Battlefield'].find(c => c.name === 'Smoldering Marsh').tapped).toBe(basics < 2);
    if (basics < 2) expect(second.actions).toEqual([{ type: 'PASS_PHASE' }]);
    else verifyCast(afterLand, second);
  });

  it.each([0, 2])('also respects the conditional land in a legacy duel with %i basics', basics => {
    const state = setup('ai', basics);
    delete state.turnOrder;
    delete state.seats;
    const { afterLand, second } = planAfterLand(state);
    if (basics < 2) expect(second.actions).toEqual([{ type: 'PASS_PHASE' }]);
    else verifyCast(afterLand, second);
  });

  it('uses a normal untapped land in the next decision without passing the main phase', () => {
    const { afterLand, second } = planAfterLand(setup('ai', 0, 'Swamp'));
    expect(afterLand.aiBattlefield.find(c => c.name === 'Swamp').tapped).toBe(false);
    verifyCast(afterLand, second);
  });

  it('does not spend mana from the land a bounce land returned to hand', () => {
    const state = setup('ai', 0, 'Rakdos Carnarium');
    state.aiBattlefield = [preconCard('Swamp', 'ai')];
    const { afterLand: pending } = planAfterLand(state);
    expect(pending.aiBattlefield).toHaveLength(2);expect(pending.stack).toHaveLength(1);
    const afterLand=resolveScriptedItem(pending,pending.stack[0]).state,second=generateDummyActions(afterLand);
    expect(afterLand.aiBattlefield.map(c => c.name)).toEqual(['Rakdos Carnarium']);
    expect(afterLand.aiHand.map(c => c.name)).toContain('Swamp');
    expect(second.actions).toEqual([{ type: 'PASS_PHASE' }]);
  });
});
