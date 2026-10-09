# EDHREC cluster 475 — Sacrifice, then draw

Thalia and The Gitrog Monster: "Whenever Thalia and The Gitrog Monster
attacks, sacrifice a creature or land, then draw a card."

**Reads.** Its controller's own sacrifice (the keep-sacrifice walk of
cluster 179), of a creature or a land, then the draw, which comes whether or
not anything was sacrificed: with nothing else, it sacrifices itself. The
human picks from their creatures and lands; an engine seat gives up the one
it values least. The draw rides the walk as its after-effect; the table's
two-seat completion accepts a draw for one seat there, and still refuses
anything else.

**Validation.** 7 focused tests at three engine seats:
- attacking, one of its controller's creatures or lands sacrificed and a
  card drawn;
- with nothing else on its side, itself sacrificed and a card drawn;
- the table's completion of the human's pick drawing a card, and refusing a
  smuggled life gain.

The browser drive `scripts/drive-keywords-469-478.mjs` (scenario
`keywords-469-478`) adds one flow: attacking, the human sacrifices their
Forest and draws a card.

The full suite passes 17,388 tests plus one expected failure across 1,032
files. A fresh four-seat Practice game finishes in 171 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,184 to 9,185
served rows; its 4,540 executable buckets are unchanged.

This is the seventh of ten clusters toward 0.88.0. Arbitrary valid
Commander deck support remains in progress.
