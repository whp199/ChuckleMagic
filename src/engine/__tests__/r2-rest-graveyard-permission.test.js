// "Once during each of your turns, you may cast … from your graveyard": one spell a turn, of the printed kind, and what
// the permission adds to it (CR 601.3b, 614.1c).
import { it, expect } from 'vitest';
import { table, names, play } from './r2-rest.fixture';
import { validateAiAction } from '../../services/aiValidation';
import { viewFor } from '../mirror';

const board = (source, gy) => table({ ai: { bf: [source], gy } }, { activePlayer: 'ai', priorityPlayer: 'ai' });
const cast = c => ({ type: 'CAST_SPELL', cardId: c.instanceId });
const may = (s, c) => validateAiAction(viewFor({ ...s, activePlayer: 'ai', priorityPlayer: 'ai' }, 'ai'), cast(c)).ok;

it('Overflow Submatrix: an artifact creature, with a finality counter, once', () => {
  const s = board('Overflow Submatrix', ['Stone Golem', 'Memnite', 'Hill Giant', 'Bonesplitter']), [golem, memnite, giant, splitter] = s.aiGraveyard;
  expect([golem, memnite, giant, splitter].map(c => may(s, c))).toEqual([true, true, false, false]);
  const after = play(s, cast(golem));
  expect(after.aiBattlefield.map(c => [c.name, c.counters?.finality || 0])).toEqual([['Overflow Submatrix', 0], ['Stone Golem', 1]]);
  expect(may(after, memnite)).toBe(false);
});

it('Lurrus: a seat that names no way to cast it still spends the permission', () => {
  const s = board('Lurrus of the Dream-Den', ['Memnite', 'Bonesplitter']), after = play(s, cast(s.aiGraveyard[0]));
  expect(names(after, 'ai', 'Battlefield')).toEqual(['Lurrus of the Dream-Den', 'Memnite']);
  expect(may(after, s.aiGraveyard[1])).toBe(false);
});
