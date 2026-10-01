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
// padding, the non-land row (wrap, 12px gaps, at least 40px — 80 before the
// 0.51.0 fix pass) over the land row (wrap, 8px gaps, a 1px rule and 8px
// above it, at least 40px), 8px between the two. Rows are packed the way
// flex-wrap packs them, item by item in order, so a tapped card (which needs
// `tapPad` more room on each side, see below) or a grouped land (its offset
// backs) lands on the row it will really be drawn on.
//
// 0.51.0 (fix pass) — THE POD LANES FIT TOO. A pod opponent's lane kept its
// fixed `podScale` (0.72 / 0.36 focused, 0.56 / 0.30 off focus), so a busy
// opponent clipped: the 3-up pod at 1920x1080 cut its creatures at the lane's
// bottom and drew none of its lands. The model takes the lane's metrics and a
// ladder (`POD_METRICS`, `POD_DENSITY`), whose level 0 is exactly podScale,
// so a pod board that already fit draws the DOM it always drew. And an
// attachment host costs what it draws: the collapsed tuck now sits INSIDE
// the host's drawn card (AttachmentFan.jsx), so it adds nothing, while a
// fanned-out host is as wide and as tall as its open panel (`fan`).

export const CARD_W = 130;
export const CARD_H = 182;

// 0.51.0 (fix pass) — the window event SeatLane dispatches after a commit
// that moved its cards (a new level, a lane resized, a board changed), for
// the overlays that draw over the board (the block, attack and stack-target
// lines) to measure again.
export const BOARD_LAYOUT_EVENT = 'cm-board-layout';

// 0.51.0 — how long a pod lane's battlefield must hold still before it is
// measured again (SeatLane.jsx). A hover-focus change slides the pod row's
// columns for 0.4 s, and the observer fires on every frame of the slide; each
// frame pushes the commit back, so the lane is fitted once, to the box it
// settles in.
export const LANE_SETTLE_MS = 120;

/**
 * 0.51.0 — a debounced `commit`: every call (re)starts a `ms` timer, and
 * `commit` runs once the calls have stopped for that long. `.cancel()` drops
 * a pending commit (the observer's cleanup).
 */
export function settler(commit, ms = LANE_SETTLE_MS) {
  let timer = null;
  const nudge = () => {
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => { timer = null; commit(); }, ms);
  };
  nudge.cancel = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  return nudge;
}

/** 0.51.0 — two measured battlefield boxes (`{ w, h, focused }`) are the same fit. */
export const sameFieldBox = (a, b) => !!a && !!b && a.w === b.w && a.h === b.h && a.focused === b.focused;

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
  { nonland: fitted(0.38), land: fitted(0.32) },
  // 0.51.0 (fix pass) — one step deeper, for a busy board in a lane a
  // 1366x768 window squeezes with a spell on the stack (~168px): it fits at
  // 0.32 / 0.28 where 0.38 / 0.32 scrolled its lands out of sight.
  { nonland: fitted(0.32), land: fitted(0.28) }
];

// A tapped card is `.mtg-card.tapped` — rotate(90deg) scale(0.92) inside a
// layout box that keeps its portrait width, so it overhangs each side by
// half the difference between its drawn width (182 x 0.92) and the box's
// (130), at the lane's scale. That overhang is added to the card's
// horizontal margin, so a tapped attacker never covers its neighbour.
export const tapPad = (s) => Math.round((CARD_H * 0.92 - CARD_W) * s / 2);

// The column battlefield's CSS (SeatLane.jsx, `fieldRef` in the column layout).
export const COLUMN_METRICS = Object.freeze({
  padX: 12, padY: 12,    // the battlefield's padding, each side
  rowsGap: 8,            // between the non-land and the land row
  nonlandGap: 12,
  landGap: 8,
  landRule: 9,           // the land row's 1px border-top + 8px padding-top
  nonlandMin: 40,        // 0.51.0 fix pass: 80 was taller than a fitted row
  landMin: 40
});

// The pod lane's battlefield CSS (SeatLane.jsx, the 'lane' layout): 8px 10px
// padding, a 6px gap between the rows, 8px / 6px gaps in them, the land
// row's 1px rule + 6px above it, minimum heights 40 / 30.
export const POD_METRICS = Object.freeze({
  padX: 10, padY: 8, rowsGap: 6, nonlandGap: 8, landGap: 6, landRule: 7, nonlandMin: 40, landMin: 30
});

// The pod scales pull the box in to EXACTLY the drawn card (podScale's own
// margins, no band), so level 0 is the old podScale to the pixel.
const podFit = (s) => ({ s, my: -Math.round(CARD_H * (1 - s) / 2), mx: -Math.round(CARD_W * (1 - s) / 2) });
const podLadder = (pairs) => pairs.map(([n, l]) => ({ nonland: podFit(n), land: podFit(l) }));
export const POD_DENSITY = Object.freeze({
  focused: podLadder([[0.72, 0.36], [0.64, 0.34], [0.56, 0.32], [0.5, 0.3], [0.44, 0.28], [0.38, 0.26], [0.32, 0.24]]),
  unfocused: podLadder([[0.56, 0.3], [0.5, 0.28], [0.44, 0.26], [0.38, 0.24], [0.32, 0.22], [0.28, 0.2]])
});

const GROUP_W = 8;       // a grouped land's padding-right (its offset backs)
const GROUP_H = 5;       // its padding-bottom (0.51.0 fix pass: the ×N button sits on the card's edge; it was under it, 26)
// A fanned-out attachment host (AttachmentFan.jsx, `fanned`): a panel of
// 92px columns (4px apart, 8px padding each side, the 1px border) and its
// ▲ button, under the card — 6px margin, 6px + 4px padding, the 0.62
// card (120px of layout), the name; 151px measured for one attachment.
export const FAN_W = (n) => 18 + n * 96 + 24;
export const FAN_H = 151;

// 0.51.0 (fix pass) — where a COLLAPSED attachment's thumbnail sits on its
// host (AttachmentFan.jsx), relative to a zero-size anchor at the host's
// slot bottom: always the same band of the host's DRAWN card — card y
// 100–146 of 182, under the art and the keyword strip, above the counters
// and the live P/T — centred, half the card wide. `hostFit` is the host's
// `{ s, my }`; returns the box in layout px, the thumbnail's scale `k`, and
// `centreY`, the host's drawn centre from the anchor (a tapped host's tucks
// turn about it).
//
// 0.51.0 — THE BAND NEVER RUNS INTO THE STRIP OR THE P/T. A second and third
// attachment stepped 7 card px UP each, into the keyword strip's row (y
// 80–100), and painted over its chips; a tapped host's band sat in the
// unrotated frame while its chips turned with the card, so it covered the
// fourth chip and the end of the standing P/T; a face-down host's strip
// hangs below its label, from y 90, into the band. Now, with `opts`
// (`{ n, tapped, faceDown }`: how many attachments the host shows, and the
// host's state):
//   - each further attachment (up to TUCK.max of them) steps right and DOWN
//     inside the band, so the earlier one's name bar shows above it, and the
//     stack is centred in the room the band has;
//   - a TAPPED host's band is the same card-local band — AttachmentFan turns
//     the tucks with the card — and it stops left of the standing P/T chip,
//     which runs up the card's right edge (20 card px wide, times the chip
//     factor) instead of lying along the bottom;
//   - a FACE-DOWN host (no name, no art: a card back) has its band above the
//     "Face down" label (y 69–86), under the corner badges — turned with the
//     card too when it is tapped, and far from the standing P/T.
export const TUCK = Object.freeze({ top: 100, height: 46, width: 0.5, step: 7, max: 4, faceDownTop: 24, faceDownBottom: 66 });
export const tuckBox = ({ s, my }, i = 0, { n = 1, tapped = false, faceDown = false } = {}) => {
  const slotH = CARD_H + 2 * my;
  const drawnTop = -slotH + (slotH - CARD_H * s) / 2;
  const k = TUCK.width * s;
  const chip = 20 * chipScale(s);
  // The band, in host card px. Untapped, the live P/T chip grows up from
  // card y 178 with the chip factor, and the band ends 2 card px above it.
  const top = faceDown ? TUCK.faceDownTop : TUCK.top;
  const bottom = faceDown ? TUCK.faceDownBottom
    : tapped ? TUCK.top + TUCK.height
    : Math.min(TUCK.top + TUCK.height, CARD_H - 4 - chip - 2);
  const left = 4;
  const right = tapped && !faceDown ? CARD_W - 4 - chip - 2 : CARD_W - 4;
  const thumb = CARD_W * TUCK.width;
  const shown = Math.max(1, Math.min(n, TUCK.max));
  const j = Math.min(Math.max(0, i), shown - 1);
  const stepY = shown > 1 ? Math.min(TUCK.step, (bottom - top) / (2 * (shown - 1))) : 0;
  const total = thumb + (shown - 1) * TUCK.step;
  const x = (total <= right - left ? left + (right - left - total) / 2 : left) + j * TUCK.step;
  const y = top + j * stepY;
  return {
    k, width: Math.min(thumb, right - x) * s, height: (bottom - y) * s,
    left: (x - CARD_W / 2) * s,
    top: drawnTop + y * s,
    centreY: -slotH / 2
  };
};

// 0.51.0 (fix pass) — LEGIBLE AT EVERY LANE SCALE. A keyword chip is 20 card
// px, and a lane fitted to a 1366x768 window draws its cards at 0.44: the
// chips came out under 9px on screen, their glyphs a smudge. The lane sets
// `--cm-chip-k` on each permanent (SeatLane.jsx) and KeywordBadges scales
// the strip and the live P/T chip by it, so a chip is drawn at CHIP_MIN_PX on
// screen (up to CHIP_MAX_K, reached at the last level, 0.32). At 0.7 and up
// the factor is 1: nothing changes.
export const CHIP_MIN_PX = 14;
export const CHIP_MAX_K = 2.2;
export function chipScale(s) {
  return s > 0 ? Math.round(Math.min(CHIP_MAX_K, Math.max(1, CHIP_MIN_PX / (20 * s))) * 100) / 100 : 1;
}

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

// One item's slot at a scale: the card's pulled-in box, a tapped card's
// overhang, a grouped land's backs and ×N button, a fanned host's panel
// (`fan`: how many attachments it shows), and any `extraH`.
const slot = (f, item, group) => {
  const w = CARD_W + 2 * f.mx + (item.tapped ? 2 * tapPad(f.s) : 0) + (group && item.grouped ? GROUP_W : 0);
  const h = CARD_H + 2 * f.my + (group && item.grouped ? GROUP_H : 0) + (item.extraH || 0);
  return item.fan > 0 ? { w: Math.max(w, FAN_W(item.fan)), h: h + FAN_H } : { w, h };
};

/**
 * The battlefield's content height at `level` for these items, or Infinity
 * when an item cannot fit the width at all. Items are `{ tapped, grouped,
 * fan, extraH }` (grouped matters for lands, fan for attachment hosts).
 * `ladder` and `metrics` default to the column lane's (DENSITY,
 * COLUMN_METRICS); a pod lane passes POD_DENSITY[...] and POD_METRICS.
 */
export function boardHeight(level, { width, nonland = [], lands = [] }, ladder = DENSITY, metrics = COLUMN_METRICS) {
  const { nonland: n, land: l } = ladder[level];
  const m = metrics;
  const avail = width - m.padX * 2;
  const nonlandLines = lineHeights(nonland, avail, m.nonlandGap, (item) => slot(n, item, false));
  const landLines = lineHeights(lands, avail, m.landGap, (item) => slot(l, item, true));
  if (!nonlandLines || !landLines) return Infinity;
  return m.padY * 2
    + stackHeight(nonlandLines, m.nonlandGap, m.nonlandMin)
    + m.rowsGap + m.landRule
    + stackHeight(landLines, m.landGap, m.landMin);
}

/**
 * The first level of `ladder` (DENSITY unless given) whose board fits
 * `width` x `height` (the battlefield's clientWidth/clientHeight, padding
 * included), else the last. `nonland` / `lands` are item arrays or plain
 * counts; with counts, `tappedNonland` / `tappedLand` / `landGrouped` say
 * how many of them are tapped or grouped. An unmeasured box (0 x 0, not
 * laid out yet) is level 0.
 */
export function laneDensity({ width, height, nonland = 0, lands = 0, landGrouped = 0, tappedNonland = 0, tappedLand = 0,
  ladder = DENSITY, metrics = COLUMN_METRICS }) {
  if (!(width > 0) || !(height > 0)) return 0;
  const board = {
    width,
    nonland: asItems(nonland, tappedNonland),
    lands: asItems(lands, tappedLand, landGrouped)
  };
  for (let level = 0; level < ladder.length; level += 1) {
    if (boardHeight(level, board, ladder, metrics) <= height) return level;
  }
  return ladder.length - 1;
}
