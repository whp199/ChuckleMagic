// A spell with several targets and further sentences does all of it, in the printed order (CR 608.2c).
import { it, expect } from 'vitest';
import { table, cast, names, said, count } from './r2-rest.fixture';
import { validateAiAction } from '../../services/aiValidation';
import { viewFor } from '../mirror';

const board = spell => table({ ai: { hand: [spell, 'Shock'], lib: ['Forest', 'Island', 'Swamp'], bf: ['Memnite'] }, ai2: { bf: ['Hill Giant', 'Craw Wurm'] } });
const both = s => ({ targetCardIds: s.ai2Battlefield.map(c => c.instanceId) });

it('Water Whip returns both creatures and draws two cards', () => {
  const s = board('Water Whip'), after = cast(s, 'Water Whip', both(s));
  expect([names(after, 'ai2', 'Hand'), names(after, 'ai', 'Hand')]).toEqual([['Hill Giant', 'Craw Wurm'], ['Shock', 'Forest', 'Island']]);
});

it('Water Whip with no target still draws (up to two, CR 115.6)', () => {
  const after = cast(board('Water Whip'), 'Water Whip', { targetCardIds: [] });
  expect([names(after, 'ai2', 'Hand'), count(after, 'ai', 'Hand')]).toEqual([[], 3]);
});

it('Water Whip takes no third target', () => {
  const s = board('Water Whip'), ids = [...s.ai2Battlefield, ...s.aiBattlefield].map(c => c.instanceId);
  expect(validateAiAction(viewFor(s, 'ai'), { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId, targetCardIds: ids }).ok).toBe(false);
});

it('Horses of the Bruinen returns them, scries, and the Ring tempts', () => {
  const s = board('Horses of the Bruinen'), after = cast(s, 'Horses of the Bruinen', both(s));
  expect(names(after, 'ai2', 'Hand')).toEqual(['Hill Giant', 'Craw Wurm']);
  expect(said(after)).toMatch(/Craw Wurm[^]*\[Scry\][^]*The Ring tempts/);
});

it('Calamitous Tide returns them, draws two, then discards one', () => {
  const s = board('Calamitous Tide'), after = cast(s, 'Calamitous Tide', both(s));
  expect([names(after, 'ai2', 'Hand').length, count(after, 'ai', 'Hand'), count(after, 'ai', 'Graveyard')]).toEqual([2, 2, 2]);
});

it('Expose Evil taps them and investigates', () => {
  const s = board('Expose Evil'), after = cast(s, 'Expose Evil', both(s));
  expect([after.ai2Battlefield.every(c => c.tapped), names(after, 'ai', 'Battlefield')]).toEqual([true, ['Memnite', 'Clue Token']]);
});
