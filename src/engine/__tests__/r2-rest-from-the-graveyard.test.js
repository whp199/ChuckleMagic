// An ability that works in the graveyard and does more than return its card is offered as well (CR 113.6m, 602.1).
import { it, expect } from 'vitest';
import { table, names, play, life } from './r2-rest.fixture';
import { compileAbilities } from '../abilities';
import { validateAiAction } from '../../services/aiValidation';
import { viewFor } from '../mirror';

const use = c => ({ type: 'ACTIVATE_ABILITY', cardId: c.instanceId, abilityId: compileAbilities(c)[0].id });
const board = (name, over = {}) => table({ ai: { gy: [name] } }, { activePlayer: 'ai', priorityPlayer: 'ai', ...over });

it('Chronosavant returns tapped, and its player skips a turn', () => {
  const s = board('Chronosavant'), after = play(s, use(s.aiGraveyard[0]));
  expect([names(after, 'ai', 'Battlefield'), after.aiBattlefield[0].tapped]).toEqual([['Chronosavant'], true]);
  expect(after.logHistory.join('\n')).toMatch(/will skip their next turn/);
});

it('Fleshless Gladiator returns for 1 life, and only against three poison counters', () => {
  const s = board('Fleshless Gladiator', { playerCounters: { ai2: { poison: 3 } } }), after = play(s, use(s.aiGraveyard[0]));
  expect([names(after, 'ai', 'Battlefield'), life(after, 'ai')]).toEqual([['Fleshless Gladiator'], 39]);
  const two = board('Fleshless Gladiator', { playerCounters: { ai2: { poison: 2 } } });
  expect(validateAiAction(viewFor(two, 'ai'), use(two.aiGraveyard[0])).ok).toBe(false);
});
