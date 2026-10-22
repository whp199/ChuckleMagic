# EDHREC cluster 504 — Under the chosen creature's power

Mandate of Abaddon: "Choose target creature you control. Destroy all
creatures with power less than that creature's power."

**Reads.** The spell targets one of its caster's creatures and, as it
resolves, destroys every creature of every seat whose power is less than
that creature's power then; the target itself, and anything as strong,
stays. If the target is gone, nothing is destroyed.

**Validation.** 5 focused tests at every seat:
- the target and the destruction read;
- aimed at its own Hill Giant (power 3), Llanowar Elves and an opponent's
  Grizzly Bears die, the Giant and the opponent's Craw Wurm stay.

The browser drive `scripts/drive-keywords-499-508.mjs` (scenario
`keywords-499-508`) adds one flow: aimed at the human's Hill Giant,
Grizzly Bears and Llanowar Elves die and Craw Wurm stays.

The full suite passes 17,560 tests plus one expected failure across 1,061
files. A fresh four-seat Practice game finishes in 185 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,554 to 4,555
executable buckets and from 9,221 to 9,222 served rows.

This is the sixth of ten clusters toward 0.91.0. Arbitrary valid Commander
deck support remains in progress.
