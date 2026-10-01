// 0.51.0 — THE BOARD FITS ITS LANE. A pure function of the lane's box and of
// what the lane is about to draw; SeatLane measures the box (a
// ResizeObserver on the column layout's battlefield) and reads the scales.
//
// Reported by the survey: in a duel at 1600x1000 the player lane's
// battlefield was 528px of cards in a 303px box — six non-land permanents
// wrapped at five per row and pushed every land below the fold, so lands had
// to be scrolled to before they could be read or tapped (at 1366x768 the
// wrap started at three). The scales were two literals, 0.85 for non-lands
// and 0.68 for lands, whatever the window and whatever the board.
//
// DENSITY is a ladder of scales, each with the negative margins that pull a
// 130x182 CardWidget's layout box in to (roughly) its drawn size. Level 0 is
// EXACTLY the old literals, so a board that already fit draws the DOM it
// always drew; `laneDensity` returns the first level whose layout fits the
// box, or the last level (the lane still scrolls) when none does. The pod
// lanes never come here: their focused/unfocused `podScale` is its own rule.
//
// The layout model is the column battlefield's own CSS (SeatLane.jsx): 12px
// padding, the non-land row (wrap, 12px gaps, at least 80px) over the land
// row (wrap, 8px gaps, a 1px rule and 8px above it, at least 40px), 8px
// between the two. Rows are packed the way flex-wrap packs them, item by
// item in order, so a tapped card (which needs `tapPad` more room on each
// side, see below) or a grouped land (its offset backs and ×N button) lands
// on the row it will really be drawn on.

export const CARD_W = 130;
export const CARD_H = 182;

// The fitted levels pull the box in to the drawn card plus a 2px band top
// and bottom, and a little PAST it sideways (1px each side), so the visual
// gap between two cards shrinks with the scale (12px of CSS gap less 2px)
// instead of growing as the cards do.
const fitted = (s) => ({
  s,
  my: -Math.round(CARD_H * (1 - s) / 2) + 2,
  mx: -Math.round(CARD_W * (1 - s) / 2) - 1
});

export const DENSITY = [
  { nonland: { s: 0.85, mx: -8, my: -10 }, land: { s: 0.68, mx: -16, my: -22 } },
  { nonland: fitted(0.74), land: fitted(0.58) },
  { nonland: fitted(0.64), land: fitted(0.5) },
  { nonland: fitted(0.56), land: fitted(0.44) },
  { nonland: fitted(0.5), land: fitted(0.4) },
  { nonland: fitted(0.44), land: fitted(0.36) },
  { nonland: fitted(0.38), land: fitted(0.32) }
];

// A tapped card is `.mtg-card.tapped` — rotate(90deg) scale(0.92) inside a
// layout box that keeps its portrait width, so it overhangs each side by
// half the difference between its drawn width (182 x 0.92) and the box's
// (130), at the lane's scale. That overhang is added to the card's
// horizontal margin, so a tapped attacker never covers its neighbour.
export const tapPad = (s) => Math.round((CARD_H * 0.92 - CARD_W) * s / 2);

const PAD = 12;          // the battlefield's padding, each side
const ROWS_GAP = 8;      // between the non-land and the land row
const NONLAND_GAP = 12;
const LAND_GAP = 8;
const LAND_RULE = 9;     // the land row's 1px border-top + 8px padding-top
const NONLAND_MIN = 80;
const LAND_MIN = 40;
const GROUP_W = 8;       // a grouped land's padding-right (its offset backs)
const GROUP_H = 26;      // its padding-bottom + the ×N button under it (25 measured)

// `n` cards, the first `tapped` of them tapped, the first `grouped` grouped.
const asItems = (value, tapped = 0, grouped = 0) => (Array.isArray(value)
  ? value
  : Array.from({ length: Math.max(0, value || 0) }, (_, i) => ({ tapped: i < tapped, grouped: i < grouped })));

// flex-wrap's packing: an item starts a new line when it does not fit after
// the last one. Returns each line's height, or null when one item alone is
// wider than the box (it would overflow sideways, which never "fits").
const lineHeights = (items, avail, gap, size) => {
  const lines = [];
  let used = 0;
  let tall = 0;
  let open = false;
  for (const item of items) {
    const { w, h } = size(item);
    if (w > avail) return null;
    if (open && used + gap + w > avail) {
      lines.push(tall);
      used = w;
      tall = h;
    } else {
      used = open ? used + gap + w : w;
      tall = Math.max(tall, h);
      open = true;
    }
  }
  if (open) lines.push(tall);
  return lines;
};

const stackHeight = (lines, gap, min) => (lines.length
  ? Math.max(min, lines.reduce((sum, h) => sum + h, 0) + (lines.length - 1) * gap)
  : min);

/**
 * The battlefield's content height at `level` for these items, or Infinity
 * when an item cannot fit the width at all. Items are `{ tapped, grouped,
 * extraH }` (grouped and extraH matter for lands / attachment hosts only).
 */
export function boardHeight(level, { width, nonland = [], lands = [] }) {
  const { nonland: n, land: l } = DENSITY[level];
  const avail = width - PAD * 2;
  const nonlandLines = lineHeights(nonland, avail, NONLAND_GAP, (item) => ({
    w: CARD_W + 2 * n.mx + (item.tapped ? 2 * tapPad(n.s) : 0),
    h: CARD_H + 2 * n.my + (item.extraH || 0)
  }));
  const landLines = lineHeights(lands, avail, LAND_GAP, (item) => ({
    w: CARD_W + 2 * l.mx + (item.tapped ? 2 * tapPad(l.s) : 0) + (item.grouped ? GROUP_W : 0),
    h: CARD_H + 2 * l.my + (item.grouped ? GROUP_H : 0) + (item.extraH || 0)
  }));
  if (!nonlandLines || !landLines) return Infinity;
  return PAD * 2
    + stackHeight(nonlandLines, NONLAND_GAP, NONLAND_MIN)
    + ROWS_GAP + LAND_RULE
    + stackHeight(landLines, LAND_GAP, LAND_MIN);
}

/**
 * The first DENSITY level whose board fits `width` x `height` (the column
 * battlefield's clientWidth/clientHeight, padding included), else the last.
 * `nonland` / `lands` are item arrays or plain counts; with counts,
 * `tappedNonland` / `tappedLand` / `landGrouped` say how many of them are
 * tapped or grouped. An unmeasured box (0 x 0, not laid out yet) is level 0.
 */
export function laneDensity({ width, height, nonland = 0, lands = 0, landGrouped = 0, tappedNonland = 0, tappedLand = 0 }) {
  if (!(width > 0) || !(height > 0)) return 0;
  const board = {
    width,
    nonland: asItems(nonland, tappedNonland),
    lands: asItems(lands, tappedLand, landGrouped)
  };
  for (let level = 0; level < DENSITY.length; level += 1) {
    if (boardHeight(level, board) <= height) return level;
  }
  return DENSITY.length - 1;
}
