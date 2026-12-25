// "Counter target spell unless its controller pays …": the X its caster chose,
// and what else happens to a spell countered this way.
import { describe, it, expect } from 'vitest';
import { table, card, settle, names, human } from './r2-effects-table.fixture';

const none = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
// `ai` has cast `name` at the Grizzly Bears `ai2` is casting, with `mana` left to `ai2`.
const taxed = (name, { x, mana = 0, seat = 'ai2' } = {}) => {
  const s = table({}), bears = card('Grizzly Bears', seat);
  s[`${seat}ManaPool`] = { ...none, C: mana };
  s.stack = [
    { instanceId: 'theirs', controller: seat, targetCardId: null, countered: false, card: bears },
    { instanceId: 'mine', controller: 'ai', targetCardId: 'theirs', countered: false, xValue: x, card: card(name, 'ai', { xValue: x }) }
  ];
  return s;
};

describe('a tax of {X}', () => {
  // CR 107.3a, 107.3i: X is the value its controller chose for the spell.
  it.each(['Syncopate', 'Clash of Wills', 'Logic Knot'])('%s asks for the X it was cast with', name => {
    const at = mana => settle(taxed(name, { x: 3, mana }));
    expect(names(at(2), 'ai2', 'Battlefield')).toEqual([]);
    expect(names(at(3), 'ai2', 'Battlefield')).toEqual(['Grizzly Bears']);
    expect(at(3).ai2ManaPool.C).toBe(0);
  });
  it('shows a person the amount', () => {
    const s = human(taxed('Clash of Wills', { x: 4, mana: 4, seat: 'player' }), 'player');
    expect(JSON.stringify(settle(s))).toContain('{4}');
  });
});

describe('"exile it instead of putting it into its owner\'s graveyard"', () => {
  it.each([['Syncopate', { x: 1 }], ['Reject', {}], ['No More Lies', {}], ['Spell Shrivel', {}]])('%s', (name, how) => {
    const s = settle(taxed(name, how));
    expect([names(s, 'ai2', 'Exile'), names(s, 'ai2', 'Graveyard')]).toEqual([['Grizzly Bears'], []]);
  });
  it('and a tax without those words sends it to the graveyard', () => {
    const s = settle(taxed('Mana Leak'));
    expect([names(s, 'ai2', 'Exile'), names(s, 'ai2', 'Graveyard')]).toEqual([[], ['Grizzly Bears']]);
  });
});
