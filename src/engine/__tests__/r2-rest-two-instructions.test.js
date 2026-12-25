// One sentence with two instructions is both of them, and a filter is only the words that name the objects.
import { it, expect } from 'vitest';
import { table, cast, play, settle, names, has, size } from './r2-rest.fixture';
import { validateAiAction } from '../../services/aiValidation';
import { viewFor } from '../mirror';

it('Winterthorn Blessing taps the creature and it stays tapped in the next untap step', () => {
  const s = table({ ai: { hand: ['Winterthorn Blessing'], bf: ['Memnite'] }, ai2: { bf: ['Hill Giant'] } });
  const giant = cast(s, 'Winterthorn Blessing', { targetCardIds: [s.aiBattlefield[0].instanceId, s.ai2Battlefield[0].instanceId] }).ai2Battlefield[0];
  expect([giant.tapped, giant.skipNextUntap]).toEqual([true, true]);
});

it('Moku grows, and its creatures gain haste', () => {
  const after = cast(table({ ai: { hand: ['Shock'], bf: ['Moku, Meandering Drummer', 'Hill Giant'] } }), 'Shock', { targetCardId: 'ai2' });
  expect([size(after, 'Moku, Meandering Drummer'), has(after, 'Hill Giant', 'haste')]).toEqual(['4/3', true]);
});

it('"you may have Ally creatures you control get …" means the Allies', () => {
  const enter = name => { const s = table({ ai: { hand: [name], bf: ['Hill Giant'] } }); return settle(play(s, { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId })); };
  const singer = enter('Akoum Battlesinger');
  expect([size(singer, 'Akoum Battlesinger'), size(singer, 'Hill Giant')]).toEqual(['2/1', '3/3']);
  expect(['Highland Berserker', 'Joraga Bard', 'Seascape Aerialist'].map((name, i) => has(enter(name), name, ['first strike', 'vigilance', 'flying'][i]))).toEqual([true, true, true]);
  expect(has(enter('Seascape Aerialist'), 'Hill Giant', 'flying')).toBe(false);
});

it('Relic Crush destroys one or two, never a creature', () => {
  const s = table({ ai: { hand: ['Relic Crush'] }, ai2: { bf: ['Ghostly Prison', 'Bonesplitter', 'Hill Giant'] } }), ids = s.ai2Battlefield.map(c => c.instanceId);
  const left = n => names(cast(s, 'Relic Crush', { targetCardIds: ids.slice(0, n) }), 'ai2', 'Battlefield');
  expect([left(1), left(2)]).toEqual([['Bonesplitter', 'Hill Giant'], ['Hill Giant']]);
  const may = targetCardIds => validateAiAction(viewFor({ ...s, activePlayer: 'ai', priorityPlayer: 'ai' }, 'ai'), { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId, targetCardIds }).ok;
  expect([may([ids[2]]), may([]), may(ids)]).toEqual([false, false, false]);
});
