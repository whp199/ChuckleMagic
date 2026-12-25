// The person's card menu: a mana ability the tap already offers has no second
// entry (that entry only led to "the game cannot read this").
import { describe, it, expect } from 'vitest';
import { card, table } from './r3-person.fixture';
import { cardMenuModel } from '../../components/cardMenuModel';

const menu = (permanent) => { const s = table({ player: { bf: [permanent] } }); return cardMenuModel(s, { card: s.playerBattlefield[0] }).sections.flatMap(x => x.items); };

describe('the menu of a mana source', () => {
  it('Throne of Eldraine taps for four mana of its colour, and lists its draw', () => {
    const items = menu(card('Throne of Eldraine', 'player', { chosenColor: 'Green' }));
    expect(items.find(i => i.key === 'tap')).toMatchObject({ reason: null, detail: expect.stringContaining('{G}{G}{G}{G}') });
    expect(items.filter(i => i.action.type === 'activate').map(i => i.label)).toEqual(['{3}, {T}']);
  });
  it('an ability that does more keeps its entry (Zacama)', () => {
    expect(menu(card('Zacama, Primal Calamity')).filter(i => i.action.type === 'activate')).toHaveLength(3);
  });
});
