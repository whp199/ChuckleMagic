// "… and all other permanents with the same name as that permanent": one target, and its namesakes go with it as
// the spell resolves (CR 201.2a, 608.2c); "… and all Equipment attached to it" the same.
import { it, expect } from 'vitest';
import { card, table, cast, play, settle, names, idIn, said } from './r2-rest.fixture';
import { applyMutations } from '../mutations';
import { servedLines } from './r2-rest-report.fixture';

const board = (spell, them, mine = []) => table({ ai: { hand: [spell], bf: mine }, ai2: { bf: them }, ai3: { bf: them } });
const fields = s => ['ai', 'ai2', 'ai3'].map(seat => names(s, seat, 'Battlefield'));
const aimed = (spell, them, mine) => { const s = board(spell, them, mine); return cast(s, spell, { targetCardId: s.ai2Battlefield[0].instanceId }); };

it('Maelstrom Pulse destroys the permanent and everything of that name, whoever controls it', () => {
  expect(fields(aimed('Maelstrom Pulse', ['Hill Giant', 'Hill Giant', 'Memnite'], ['Hill Giant', 'Forest']))).toEqual([['Forest'], ['Memnite'], ['Memnite']]);
});

it('Wake of Destruction does it to lands, Echoing Ruin to artifacts, Echoing Truth returns them', () => {
  expect(fields(aimed('Wake of Destruction', ['Plains', 'Plains', 'Island'], ['Plains', 'Swamp']))).toEqual([['Swamp'], ['Island'], ['Island']]);
  expect(fields(aimed('Echoing Ruin', ['Stone Golem', 'Stone Golem', 'Memnite'], ['Stone Golem']))).toEqual([[], ['Memnite'], ['Memnite']]);
  const back = aimed('Echoing Truth', ['Hill Giant', 'Hill Giant', 'Memnite'], ['Hill Giant']);
  expect([fields(back), names(back, 'ai', 'Hand')]).toEqual([[[], ['Memnite'], ['Memnite']], ['Hill Giant']]);
});

it('Legions to Ashes takes only the tokens of that name that player controls', () => {
  const s = board('Legions to Ashes', []), giant = (seat, over) => card('Hill Giant', seat, over), them = seat => [giant(seat, { isToken: true }), giant(seat, { isToken: true }), giant(seat)];
  const set = { ...s, ai2Battlefield: them('ai2'), ai3Battlefield: them('ai3') };
  const after = cast(set, 'Legions to Ashes', { targetCardId: set.ai2Battlefield[0].instanceId });
  expect(after.ai2Battlefield.map(c => !!c.isToken)).toEqual([false]);
  expect(after.ai3Battlefield).toHaveLength(3);
});

it('a face-down permanent has no name and stays (CR 708.2a)', () => {
  const s = board('Maelstrom Pulse', ['Hill Giant', 'Hill Giant']), set = { ...s, ai2Battlefield: [s.ai2Battlefield[0], { ...s.ai2Battlefield[1], faceDown: true }] };
  expect(cast(set, 'Maelstrom Pulse', { targetCardId: set.ai2Battlefield[0].instanceId }).ai2Battlefield.map(c => !!c.faceDown)).toEqual([true]);
});

it('Deputy of Detention holds all of them until it leaves', () => {
  const s = table({ ai: { hand: ['Deputy of Detention'], bf: ['Hill Giant'] }, ai2: { bf: ['Hill Giant', 'Hill Giant', 'Memnite'] } });
  const held = settle(play(s, { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId }));
  expect([names(held, 'ai2', 'Battlefield'), names(held, 'ai2', 'Exile'), names(held, 'ai', 'Battlefield').includes('Hill Giant')]).toEqual([['Memnite'], ['Hill Giant', 'Hill Giant'], true]);
  const free = settle(applyMutations(held, [{ type: 'MOVE_CARD', cardId: idIn(held, 'ai', 'Battlefield', 'Deputy of Detention'), to: 'graveyard' }], 'ai', {}));
  expect(names(free, 'ai2', 'Battlefield').filter(n => n === 'Hill Giant')).toHaveLength(2);
});

it('Eaten by Spiders destroys the flier with the Equipment it wears, and no other Equipment', () => {
  const s = board('Eaten by Spiders', ['Wind Drake', 'Bonesplitter', 'Sword of Fire and Ice']), host = s.ai2Battlefield[0].instanceId;
  const set = { ...s, ai2Battlefield: s.ai2Battlefield.map((c, i) => (i === 1 ? { ...c, attachedTo: host } : c)) };
  expect(names(cast(set, 'Eaten by Spiders', { targetCardId: host }), 'ai2', 'Battlefield')).toEqual(['Sword of Fire and Ice']);
});

it('a condition on the exile, or an instruction after the target, is not read over', () => {
  expect(servedLines('Unified Strike')).toContain(false);
  expect(said(aimed('Maelstrom Pulse', ['Hill Giant']))).toMatch(/Hill Giant/);
});
