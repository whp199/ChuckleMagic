// An alternative cost (CR 118.9) is paid in full or not at all (CR 601.2h). What a practice seat gives up for one: never its
// commander, and never more lands than stay with it, on its own turn and in answer to a spell. A tapped land goes first.
import { describe, it, expect } from 'vitest';
import cards from './fixtures/effect-cards.json';
import added from './fixtures/r6-costs.json';
import { act, card, idOf, table } from './r5-prices-table.fixture';
import { generateDummyActions, generateDummyResponse } from '../../services/dummyAi';
import { viewFor } from '../mirror';

for (const [name, printed] of Object.entries(added)) if (!cards[name]) cards[name] = printed;

const NO_MANA = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
const tapped = (name, n = 1) => Array.from({ length: n }, () => card(name, 'ai', { tapped: true }));
const broke = (hand, bf, over = {}) => ({ ...table({ ai: { hand, bf, lib: ['Shock', 'Opt'] } }, over), aiManaPool: NO_MANA });
const casts = plan => (plan?.actions || []).filter(a => a.type === 'CAST_SPELL').map(a => [a.cardId, !!a.pitched]);
const plays = s => casts(generateDummyActions(viewFor(s, 'ai')));
const answers = s => casts(generateDummyResponse(viewFor({ ...s, activePlayer: 'player', priorityPlayer: 'ai',
  stack: [{ instanceId: 'st1', card: card('Hill Giant', 'player'), controller: 'player', castBy: 'player' }] }, 'ai')));

describe('lands, returned or sacrificed', () => {
  it('Thwart is not cast for the last three Islands, and is with three more to stay', () => {
    expect(answers(broke(['Thwart'], tapped('Island', 3)))).toEqual([]);
    expect(answers(broke(['Thwart'], tapped('Island', 5)))).toEqual([]);
    const s = broke(['Thwart'], tapped('Island', 6));
    expect(answers(s)).toEqual([[idOf(s, 'Thwart'), true]]);
  });
  it('Gush leaves as many lands as it takes', () => {
    expect(plays(broke(['Gush'], tapped('Island', 3)))).toEqual([]);
    const s = broke(['Gush'], tapped('Island', 4));
    expect(plays(s)).toEqual([[idOf(s, 'Gush'), true]]);
  });
  it('a Borderpost gives back the mana of the one land it returns', () => {
    const s = { ...broke(['Fieldmist Borderpost'], tapped('Island')), aiManaPool: { ...NO_MANA, C: 1 } };
    expect(plays(s)).toEqual([[idOf(s, 'Fieldmist Borderpost'), true]]);
  });
  it('the tapped ones go first', () => {
    const [a, b] = [card('Mountain'), card('Mountain')], s = broke(['Pulverize'], [a, b, ...tapped('Mountain', 2)]);
    const paid = act(s, { type: 'CAST_SPELL', cardId: idOf(s, 'Pulverize'), pitched: true });
    expect(paid.aiBattlefield.map(c => c.instanceId)).toEqual([a.instanceId, b.instanceId]);
  });
});

describe('creatures', () => {
  const own = (over = {}) => card('Tymna the Weaver', 'ai', { tapped: true, ...over });
  it('Delraich takes three black creatures, but not the commander', () => {
    const s = broke(['Delraich'], [own(), ...tapped('Carnophage', 2)]);
    expect(plays(s)).toEqual([[idOf(s, 'Delraich'), true]]);
    expect(plays(broke(['Delraich'], [own({ isCommander: true }), ...tapped('Carnophage', 2)]))).toEqual([]);
  });
});
