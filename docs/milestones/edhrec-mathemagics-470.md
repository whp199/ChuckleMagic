# EDHREC cluster 470 — Two to the X

Mathemagics: "Target player draws 2ˣ cards."

**Reads.** The spell's X, raised as a power of two: X = 0 draws one card,
X = 3 draws eight. Like Stroke of Genius and Blue Sun's Zenith, the spell
is cast without a player target and its caster draws.

**Validation.** 6 focused tests at three engine seats:
- X = 3 drawing eight, X = 0 drawing one;
- with X = 2, the caster drawing four and no opponent drawing.

The browser drive `scripts/drive-keywords-469-478.mjs` (scenario
`keywords-469-478`) adds one flow: the human casts Mathemagics with X = 2
and draws four cards.

The full suite passes 17,354 tests plus one expected failure across 1,027
files. A fresh four-seat Practice game finishes in 159 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,539 to 4,540
executable buckets and from 9,176 to 9,177 served rows.

Not yet exact: a spell whose player target is "target player draws" (this
one, Stroke of Genius) cannot yet aim at another player.

This is the second of ten clusters toward 0.88.0. Arbitrary valid Commander
deck support remains in progress.
