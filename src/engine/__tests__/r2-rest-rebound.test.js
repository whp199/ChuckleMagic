// Rebound: a spell cast from hand is exiled as it resolves (CR 702.88a), whatever its text could do.
import { describe, it, expect } from 'vitest';
import { table, card, names } from './r2-rest.fixture';
import { reboundsOnResolution } from '../rebound';
import { resolveWithFallback, applyEnactorResolution } from '../resolution';

const onStack = (name, over = {}) => ({ instanceId: 'st', card: card(name, 'player'), castFrom: 'hand', controller: 'player', ...over });
const withItem = item => ({ ...table({}), stack: [item] });

describe('rebound', () => {
  it("Great Teacher's Decree with no creature to pump is exiled all the same", () => {
    const item = onStack("Great Teacher's Decree"), s = resolveWithFallback(withItem(item), item);
    expect([names(s, 'player', 'Exile'), names(s, 'player', 'Graveyard')]).toEqual([["Great Teacher's Decree"], []]);
    expect(s.delayedRebound).toHaveLength(1);
  });
  it('not when it was cast from exile the second time (CR 702.88a: "from your hand")', () => {
    const item = onStack("Great Teacher's Decree", { castFrom: 'exile' }), s = resolveWithFallback(withItem(item), item);
    expect([names(s, 'player', 'Exile'), names(s, 'player', 'Graveyard')]).toEqual([[], ["Great Teacher's Decree"]]);
  });
  it('one whose effect was worked out for the table is exiled too', () => {
    const item = onStack("Great Teacher's Decree"), s = applyEnactorResolution(withItem(item), item, []);
    expect(names(s, 'player', 'Exile')).toEqual(["Great Teacher's Decree"]);
  });
  it('Emerge Unscathed rebounds from the hand only, a spell without rebound never', () => {
    expect(['Emerge Unscathed', 'Gods Willing'].map(name => reboundsOnResolution(onStack(name)))).toEqual([true, false]);
    expect(reboundsOnResolution(onStack('Emerge Unscathed', { castFrom: 'exile' }))).toBe(false);
  });
});
