# EDHREC cluster 455 — Flash by colour

Yeva, Nature's Herald: "You may cast green creature spells as though they
had flash.".

**Reads.** The standing flash permissions (cluster 176's "colorless spells
and artifact spells") read a colour and a type together: "green creature
spells" admits a spell that is both green and a creature, its colour read
off the card. A red creature or a green sorcery keeps its timing.

**Validation.** 4 focused tests:
- the permission read as green and creature together;
- on an opponent's turn, Grizzly Bears cast and resolved while Goblin Guide
  is refused and Rampant Growth has no flash (three engine seats).

The browser drive `scripts/drive-keywords-449-458.mjs` (scenario
`keywords-449-458`) adds one flow: on AI's turn the human's Goblin Guide is
refused and their Grizzly Bears is cast as though it had flash.

The full suite passes 17,259 tests plus one expected failure across 1,012
files. A fresh four-seat Practice game finishes in 155 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,156 to 9,157
served rows; its 4,531 executable buckets are unchanged.

Not yet served: Timely Ward's flash only when it targets a commander.

This is the seventh of ten clusters toward 0.86.0. Arbitrary valid Commander
deck support remains in progress.
