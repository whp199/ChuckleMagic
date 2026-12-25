// "You may discard a card. If you do, …" / "When you do, …": without a card in
// hand it cannot be taken up (CR 608.2d), so nothing is asked and nothing
// follows. A person could say yes with an empty hand and got it for nothing.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { table, fires, resolve } from './r3-person.fixture';

const gate = (name, event, hand) => {
  const s = table({ player: { bf: [name], hand, lib: ['Craw Wurm', 'Forest'] } });
  return resolve(fires(s, name, event));
};
const cards = [['Formidable Speaker', {}], ['Inti, Seneschal of the Sun', { type: 'attackDeclared', subject: null }]];

describe('a discard that pays for something', () => {
  it.each(cards)('%s: an empty hand is not asked and gets nothing', (name, event) => {
    const r = gate(name, event, []);
    expect(r).toMatchObject({ handled: true });
    expect(r.requests).toBeUndefined();
    expect(r.state.playerLibrary).toHaveLength(2);
    expect(r.state.playerHand).toHaveLength(0);
    expect(r.state.playerExile).toHaveLength(0);
  });
  it.each(cards)('%s: with a card in hand the person is asked', (name, event) => {
    expect(gate(name, event, ['Forest']).requests).toMatchObject([{ type: 'payGate', discard: 1 }]);
  });
  it('the answer is checked against the hand too', () => {
    const source = readFileSync('src/components/Tabletop.jsx', 'utf8');
    const pays = source.slice(source.indexOf('const discardThenPayoff = '), source.indexOf('// Otherwise the DISCARD mutation opens the picker'));
    expect(pays).toContain('if (hand.length < req.discard) {');
    expect(pays.indexOf('if (hand.length < req.discard) {')).toBeLessThan(pays.indexOf('payoff('));
  });
});
