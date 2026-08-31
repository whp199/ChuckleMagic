// 0.7.3 S8 — the pure reorder behind drag-to-arrange.
import { describe, it, expect } from 'vitest';
import { reorderBattlefield } from '../reorderBattlefield';

const c = (id) => ({ instanceId: id, name: id });
const ids = (arr) => arr.map(x => x.instanceId);

describe('S8 — reorderBattlefield', () => {
  const field = [c('a'), c('b'), c('c'), c('d')];

  it('moves before a later card', () => {
    expect(ids(reorderBattlefield(field, 'a', 'c'))).toEqual(['b', 'a', 'c', 'd']);
  });
  it('moves before an earlier card', () => {
    expect(ids(reorderBattlefield(field, 'd', 'b'))).toEqual(['a', 'd', 'b', 'c']);
  });
  it('null target moves to the end', () => {
    expect(ids(reorderBattlefield(field, 'b', null))).toEqual(['a', 'c', 'd', 'b']);
  });
  it('dropping on itself is a no-op arrangement', () => {
    expect(ids(reorderBattlefield(field, 'b', 'b'))).toEqual(['a', 'b', 'c', 'd']);
  });
  it('an unknown dragged id returns the SAME array', () => {
    expect(reorderBattlefield(field, 'zz', 'b')).toBe(field);
  });
  it('never loses or duplicates a card', () => {
    const out = reorderBattlefield(field, 'c', 'a');
    expect(ids(out).sort()).toEqual(['a', 'b', 'c', 'd']);
  });
});
