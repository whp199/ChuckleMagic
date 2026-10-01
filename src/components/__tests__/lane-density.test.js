// 0.51.0 — the column lane's board auto-fit (laneDensity.js): the first scale
// whose layout fits the measured battlefield box, level 0 being the two
// literals the lane always drew with.
import { describe, it, expect, vi } from 'vitest';
import { DENSITY, POD_DENSITY, POD_METRICS, COLUMN_METRICS, FAN_W, FAN_H, LANE_SETTLE_MS, tuckBox, chipScale, tapPad, laneDensity, boardHeight,
  sameFieldBox, settler } from '../laneDensity';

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

// 0.51.0 (fix pass) — what the integrated drive found at 1366x768,
// 1600x1000 and 1920x1080 on a busy board (ten non-lands with an equipped
// and an enchanted creature, seven lands with a tapped stack).
describe('laneDensity — the fix pass: pod lanes, land groups, attachment hosts', () => {
  const busy = {
    nonland: [...items(3), { tapped: true }, ...items(6)],
    lands: [{ grouped: true }, { grouped: true, tapped: true }, { grouped: true }, {}]
  };

  it('a pod lane fits on its own ladder, whose level 0 is exactly the old podScale', () => {
    const podScale = (s) => ({ s, my: -Math.round(182 * (1 - s) / 2), mx: -Math.round(130 * (1 - s) / 2) });
    expect(POD_DENSITY.focused[0]).toEqual({ nonland: podScale(0.72), land: podScale(0.36) });
    expect(POD_DENSITY.unfocused[0]).toEqual({ nonland: podScale(0.56), land: podScale(0.3) });
    for (const ladder of [POD_DENSITY.focused, POD_DENSITY.unfocused]) {
      for (let i = 1; i < ladder.length; i += 1) {
        expect(ladder[i].nonland.s).toBeLessThan(ladder[i - 1].nonland.s);
        expect(ladder[i].land.s).toBeLessThan(ladder[i - 1].land.s);
      }
    }
    // the 3-up pod's unfocused lane at 1920x1080 (~370x200): six creatures
    // and five lands did not fit at 0.56 / 0.30 — its lands were cut off.
    const board = { width: 372, height: 202, nonland: 6, lands: 5, landGrouped: 1 };
    const level = laneDensity({ ...board, ladder: POD_DENSITY.unfocused, metrics: POD_METRICS });
    expect(level).toBeGreaterThan(0);
    expect(boardHeight(level, { width: 372, nonland: items(6), lands: [{ grouped: true }, ...items(4)] }, POD_DENSITY.unfocused, POD_METRICS))
      .toBeLessThanOrEqual(202);
    // …while the column defaults are untouched
    expect(laneDensity({ ...board })).toBe(laneDensity({ ...board, ladder: DENSITY, metrics: COLUMN_METRICS }));
  });

  it('a grouped land costs its offset backs only: the ×N count sits on the card, not in a row under it', () => {
    for (let level = 0; level < DENSITY.length; level += 1) {
      const one = boardHeight(level, { width: 700, nonland: [], lands: items(1) });
      const grouped = boardHeight(level, { width: 700, nonland: [], lands: items(1, { grouped: true }) });
      expect(grouped - one).toBeLessThanOrEqual(5);
    }
  });

  it('the busy board fits my 1366x768 lane even with a spell on the stack (~166px), one level past the old last', () => {
    expect(DENSITY.at(-1).nonland.s).toBe(0.32);
    // (my 1366 battlefield box: ~730px wide; ~166px tall with the stack panel up, ~250px without)
    const level = laneDensity({ width: 730, height: 166, nonland: busy.nonland, lands: busy.lands });
    expect(boardHeight(level, { width: 730, ...busy })).toBeLessThanOrEqual(166);
    // …and the no-stack box fits it at a readable 0.44 or better
    expect(DENSITY[laneDensity({ width: 730, height: 250, ...busy })].nonland.s).toBeGreaterThanOrEqual(0.44);
  });

  it('a fanned-out host is as wide and as tall as its open panel; a collapsed tuck costs nothing', () => {
    const plain = boardHeight(0, { width: 700, nonland: items(1), lands: [] });
    expect(boardHeight(0, { width: 700, nonland: [{ fan: 0 }], lands: [] })).toBe(plain);
    expect(boardHeight(0, { width: 700, nonland: [{ fan: 1 }], lands: [] })).toBe(plain + FAN_H);
    // two fanned hosts no longer share a row that fits two plain cards
    const width = 24 + 2 * 114 + 12;
    expect(boardHeight(0, { width, nonland: items(2), lands: [] })).toBe(plain);
    expect(boardHeight(0, { width, nonland: [{ fan: 1 }, { fan: 1 }], lands: [] })).toBeGreaterThan(plain + FAN_H);
    expect(FAN_W(1)).toBeGreaterThan(114);
  });

  it('a tuck sits inside its host\'s drawn card, under the art and the strip, above the corners and the live P/T — at every scale', () => {
    for (const fit of [...DENSITY.map(d => d.nonland), ...POD_DENSITY.focused.map(d => d.nonland), ...POD_DENSITY.unfocused.map(d => d.nonland)]) {
      const slotH = 182 + 2 * fit.my;
      const drawnTop = -slotH + (slotH - 182 * fit.s) / 2;   // the host's drawn top, from the anchor
      const box = tuckBox(fit);
      expect(box.k).toBeCloseTo(0.5 * fit.s, 6);
      // vertical: card y 100..146 of the host, ending above the live P/T chip as it grows
      expect((box.top - drawnTop) / fit.s).toBeCloseTo(100, 6);
      const bottom = (box.top + box.height - drawnTop) / fit.s;
      expect(bottom).toBeLessThanOrEqual(146 + 1e-6);
      expect(bottom).toBeLessThanOrEqual(178 - 20 * chipScale(fit.s) - 2 + 1e-6);
      expect(bottom - 100).toBeGreaterThanOrEqual(30);
      // horizontal: centred, half the drawn card wide
      expect(box.left).toBeCloseTo(-box.width / 2, 6);
      expect(box.width).toBeCloseTo(130 * fit.s / 2, 6);
      // (0.51.0) a second attachment steps right and DOWN, still inside the card
      const next = tuckBox(fit, 1, { n: 2 });
      expect(next.top).toBeGreaterThan(tuckBox(fit, 0, { n: 2 }).top);
      expect(next.left).toBeGreaterThan(tuckBox(fit, 0, { n: 2 }).left);
      expect(next.left + next.width).toBeLessThanOrEqual(130 * fit.s / 2);
    }
  });
});

// 0.51.0 — the final review: the tucks covered the keyword strip (a second
// and third attachment stepped up into it; a tapped host's band sat in the
// unrotated frame while its chips turned; a face-down host's strip hangs
// below its label, into the band), and a focus change re-levelled a pod lane
// on every frame of the column slide.
describe('laneDensity — 0.51.0: tucks clear of the strip and the live P/T; a pod lane fits its settled box', () => {
  const FITS = [...DENSITY.map(d => d.nonland), ...POD_DENSITY.focused.map(d => d.nonland), ...POD_DENSITY.unfocused.map(d => d.nonland)];
  // A box in the host's card px (0..130 x 0..182), from tuckBox's layout px.
  const cardBox = (fit, box) => {
    const slotH = 182 + 2 * fit.my;
    const drawnTop = -slotH + (slotH - 182 * fit.s) / 2;
    const l = box.left / fit.s + 65, t = (box.top - drawnTop) / fit.s;
    return { l, t, r: l + box.width / fit.s, b: t + box.height / fit.s };
  };
  const overlaps = (a, b) => a.l < b.r - 1e-6 && b.l < a.r - 1e-6 && a.t < b.b - 1e-6 && b.t < a.b - 1e-6;
  // The strip's chips (KeywordBadges.jsx: left 4, first row bottom at y 100,
  // 20 px chips 2 apart, scaled by the chip factor about the strip's corner;
  // a face-down strip hangs from y 90 downward) and the live P/T (right 4,
  // bottom 4; standing up the right edge on a tapped card), in card px.
  const chips = (K, faceDown, count = 4) => Array.from({ length: count }, (_, n) => {
    const l = 4 + 22 * K * n;
    return faceDown ? { l, r: l + 20 * K, t: 90, b: 90 + 20 * K } : { l, r: l + 20 * K, t: 100 - 20 * K, b: 100 };
  }).filter(c => c.r <= 4 + Math.min(86, 122 / K) * K + 1e-6);
  const pt = (K, tapped, w = 34) => (tapped ? { l: 126 - 20 * K, r: 126, t: 178 - w * K, b: 178 } : { l: 126 - w * K, r: 126, t: 178 - 20 * K, b: 178 });

  it('every attachment of a host, up to four, stays below the strip, above the live P/T and inside the card — untapped', () => {
    for (const fit of FITS) {
      const K = chipScale(fit.s);
      for (const n of [1, 2, 3, 4]) {
        let lastTop = -Infinity;
        for (let i = 0; i < n; i += 1) {
          const c = cardBox(fit, tuckBox(fit, i, { n }));
          expect(c.t).toBeGreaterThanOrEqual(100 - 1e-6);          // never up into the strip's row
          expect(c.b).toBeLessThanOrEqual(178 - 20 * K - 2 + 1e-6);  // above the P/T chip as it grows
          expect(c.l).toBeGreaterThanOrEqual(4 - 1e-6);
          expect(c.r).toBeLessThanOrEqual(126 + 1e-6);
          expect(c.b - c.t).toBeGreaterThan(10);
          for (const chip of chips(K, false)) expect(overlaps(c, chip)).toBe(false);
          expect(overlaps(c, pt(K, false))).toBe(false);
          expect(c.t).toBeGreaterThan(lastTop);                      // each earlier name bar shows above the next
          lastTop = c.t;
        }
      }
    }
  });

  it('a TAPPED host: the band is the same card-local band (AttachmentFan turns it with the card), left of the standing P/T', () => {
    for (const fit of FITS) {
      const K = chipScale(fit.s);
      for (const n of [1, 2, 3]) for (let i = 0; i < n; i += 1) {
        const c = cardBox(fit, tuckBox(fit, i, { n, tapped: true }));
        expect(c.t).toBeGreaterThanOrEqual(100 - 1e-6);
        expect(c.b).toBeLessThanOrEqual(146 + 1e-6);
        expect(c.l).toBeGreaterThanOrEqual(4 - 1e-6);
        expect(c.r).toBeLessThanOrEqual(126 - 20 * K - 2 + 1e-6);
        for (const chip of chips(K, false)) expect(overlaps(c, chip)).toBe(false);
        // a double-digit P/T stands taller; the band still clears it sideways
        expect(overlaps(c, pt(K, true, 52))).toBe(false);
      }
    }
    // the turn's pivot is the host's drawn centre
    const fit = DENSITY[3].nonland;
    expect(tuckBox(fit).centreY).toBe(-(182 + 2 * fit.my) / 2);
  });

  it('a FACE-DOWN host: the band sits above the "Face down" label (y 69–86), clear of the strip that hangs below it', () => {
    for (const fit of FITS) {
      const K = chipScale(fit.s);
      for (const n of [1, 2]) for (let i = 0; i < n; i += 1) {
        const c = cardBox(fit, tuckBox(fit, i, { n, faceDown: true }));
        expect(c.t).toBeGreaterThanOrEqual(24 - 1e-6);   // under the corner badges
        expect(c.b).toBeLessThanOrEqual(69 - 1e-6);      // above the label
        for (const chip of chips(K, true)) expect(overlaps(c, chip)).toBe(false);
      }
    }
  });

  it('settler: a burst of calls commits once, LANE_SETTLE_MS after the last; cancel drops it', () => {
    vi.useFakeTimers();
    try {
      let commits = 0;
      const nudge = settler(() => { commits += 1; });
      // the 0.4 s column slide: one observer callback per frame
      for (let frame = 0; frame < 25; frame += 1) { vi.advanceTimersByTime(16); nudge(); }
      expect(commits).toBe(0);
      vi.advanceTimersByTime(LANE_SETTLE_MS - 1);
      expect(commits).toBe(0);
      vi.advanceTimersByTime(1);
      expect(commits).toBe(1);
      nudge();
      nudge.cancel();
      vi.advanceTimersByTime(LANE_SETTLE_MS * 2);
      expect(commits).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('sameFieldBox: a box is the same fit only with the same size AND the same focus', () => {
    const box = { w: 620, h: 290, focused: true };
    expect(sameFieldBox(box, { ...box })).toBe(true);
    expect(sameFieldBox(box, { ...box, w: 621 })).toBe(false);
    expect(sameFieldBox(box, { ...box, focused: false })).toBe(false);
    expect(sameFieldBox(null, box)).toBe(false);
  });
});
