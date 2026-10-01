// 0.51.0 — the column lane's board auto-fit (laneDensity.js): the first scale
// whose layout fits the measured battlefield box, level 0 being the two
// literals the lane always drew with.
import { describe, it, expect } from 'vitest';
import { DENSITY, tapPad, laneDensity, boardHeight } from '../laneDensity';

const items = (n, extra = {}) => Array.from({ length: n }, () => ({ tapped: false, grouped: false, ...extra }));

describe('laneDensity — the board fits its lane', () => {
  it('level 0 is exactly the old literals (0.85 / -8 / -10 and 0.68 / -16 / -22)', () => {
    expect(DENSITY[0]).toEqual({ nonland: { s: 0.85, mx: -8, my: -10 }, land: { s: 0.68, mx: -16, my: -22 } });
    // every deeper level is smaller than the one before it
    for (let i = 1; i < DENSITY.length; i += 1) {
      expect(DENSITY[i].nonland.s).toBeLessThan(DENSITY[i - 1].nonland.s);
      expect(DENSITY[i].land.s).toBeLessThan(DENSITY[i - 1].land.s);
    }
  });

  it('tapPad is half the overhang of a rotated card at the lane scale', () => {
    expect(tapPad(0.85)).toBe(16);
    expect(tapPad(0.68)).toBe(13);
    expect(tapPad(1)).toBe(19);
  });

  it('an empty board, and an unmeasured box, are level 0', () => {
    expect(laneDensity({ width: 708, height: 303, nonland: 0, lands: 0 })).toBe(0);
    expect(laneDensity({ width: 0, height: 0, nonland: 12, lands: 9 })).toBe(0);
  });

  it('the survey board (six non-lands, three land groups, two of them grouped) leaves level 0 in the 1600 duel box and fits', () => {
    const board = { width: 708, height: 303, nonland: 6, lands: 3, landGrouped: 2 };
    const level = laneDensity(board);
    expect(level).toBeGreaterThanOrEqual(1);
    expect(boardHeight(level, { width: 708, nonland: items(6), lands: [...items(2, { grouped: true }), ...items(1)] })).toBeLessThanOrEqual(303);
    // …and level 0 really did not fit
    expect(boardHeight(0, { width: 708, nonland: items(6), lands: [...items(2, { grouped: true }), ...items(1)] })).toBeGreaterThan(303);
  });

  it('a shorter box picks a deeper level for the same board', () => {
    const board = { nonland: 6, lands: 3, landGrouped: 2 };
    const roomy = laneDensity({ ...board, width: 708, height: 303 });
    const tight = laneDensity({ ...board, width: 722, height: 236 });
    expect(tight).toBeGreaterThan(roomy);
  });

  it('a board too big for any level gets the last level (the lane scrolls)', () => {
    expect(laneDensity({ width: 600, height: 200, nonland: 40, lands: 30 })).toBe(DENSITY.length - 1);
  });

  it('is monotonic: adding a card or tapping one never lowers the level', () => {
    for (const [width, height] of [[708, 303], [722, 236], [1000, 380], [560, 260]]) {
      let last = 0;
      for (let n = 0; n <= 16; n += 1) {
        const level = laneDensity({ width, height, nonland: n, lands: 5 });
        expect(level).toBeGreaterThanOrEqual(last);
        last = level;
      }
      const untapped = laneDensity({ width, height, nonland: 7, lands: 6 });
      const tapped = laneDensity({ width, height, nonland: 7, lands: 6, tappedNonland: 4, tappedLand: 6 });
      expect(tapped).toBeGreaterThanOrEqual(untapped);
    }
  });

  it('packs rows the way flex-wrap does: a tapped card takes a wider slot and can push a row over', () => {
    const width = 24 + 4 * 114 + 3 * 12;   // exactly four untapped level-0 non-lands across
    const four = boardHeight(0, { width, nonland: items(4), lands: [] });
    const fourTapped = boardHeight(0, { width, nonland: [...items(3), { tapped: true }], lands: [] });
    expect(fourTapped).toBeGreaterThan(four);   // the tapped one wrapped to a second row
  });

  it('accepts item arrays as well as counts', () => {
    const byCount = laneDensity({ width: 708, height: 303, nonland: 6, lands: 4, tappedLand: 2, landGrouped: 1 });
    const byItems = laneDensity({ width: 708, height: 303, nonland: items(6),
      lands: [{ tapped: true, grouped: true }, { tapped: true }, {}, {}] });
    expect(byItems).toBe(byCount);
  });
});
