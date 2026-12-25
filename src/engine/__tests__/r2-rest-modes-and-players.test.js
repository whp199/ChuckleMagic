// A chosen mode does its own work to its own target, and a player is a target only when the words describe them.
import { it, expect } from 'vitest';
import { table, cast, names, announce } from './r2-rest.fixture';
import { validateAiAction } from '../../services/aiValidation';
import { viewFor } from '../mirror';

it('a mode "target player sacrifices …" takes it from that player (CR 700.2, 701.21a)', () => {
  const s = spell => table({ ai: { hand: [spell], bf: ['Craw Wurm'] }, ai2: { bf: ['Hill Giant', 'Bonesplitter', 'Propaganda'] }, ai3: { bf: ['Hill Giant'] } });
  const left = (spell, mode) => { const after = cast(s(spell), spell, { chosenModes: [mode], targetCardIds: ['ai2'] }); return [names(after, 'ai2', 'Battlefield'), names(after, 'ai3', 'Battlefield')]; };
  expect(left("Angrath's Rampage", 0)).toEqual([['Hill Giant', 'Propaganda'], ['Hill Giant']]);
  expect(left("Angrath's Rampage", 1)).toEqual([['Bonesplitter', 'Propaganda'], ['Hill Giant']]);
  expect(left("Pharika's Libation", 1)).toEqual([['Hill Giant', 'Bonesplitter'], ['Hill Giant']]);
  expect(left('Umbral Juke', 0)).toEqual([['Bonesplitter', 'Propaganda'], ['Hill Giant']]);
});

it('Swirling Torrent with both modes on one creature: once in the library it is another object (CR 400.7)', () => {
  const s = table({ ai: { hand: ['Swirling Torrent'] }, ai2: { bf: ['Hill Giant', 'Craw Wurm'], lib: ['Forest'] } }), [giant, wurm] = s.ai2Battlefield.map(c => c.instanceId);
  const zones = targetCardIds => { const after = cast(s, 'Swirling Torrent', { chosenModes: [0, 1], targetCardIds }); return [names(after, 'ai2', 'Library'), names(after, 'ai2', 'Hand')]; };
  expect(zones([giant, giant])).toEqual([['Hill Giant', 'Forest'], []]);
  expect(zones([giant, wurm])).toEqual([['Hill Giant', 'Forest'], ['Craw Wurm']]);
});

it('Fire and Brimstone hits a player who attacked this turn, and may be aimed at nobody else (CR 115.1a)', () => {
  const s = table({ ai: { hand: ['Fire and Brimstone'] } }, { attackedWithThisTurn: { ai2: 1 }, activePlayer: 'ai', priorityPlayer: 'ai' });
  const after = cast(s, 'Fire and Brimstone', { targetCardId: 'ai2' });
  expect([after.ai2Life, after.aiLife]).toEqual([36, 36]);
  const may = (state, targetCardId) => validateAiAction(viewFor(state, 'ai'), { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId, ...(targetCardId ? { targetCardId } : {}) }).ok;
  expect([may(s, 'ai2'), may(s, 'ai3'), may(s), may({ ...s, attackedWithThisTurn: {} }, 'ai2')]).toEqual([true, false, false, false]);
  expect(announce(s, 'ai', 'Fire and Brimstone', { targetCardId: 'ai2' }).stack).toHaveLength(1);
});
