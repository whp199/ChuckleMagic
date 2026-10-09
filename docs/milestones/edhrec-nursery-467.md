# EDHREC cluster 467 — Treefolk and Forests

Sapling Nursery: "{1}{G}, Exile this enchantment: Treefolk and Forests you
control gain indestructible until end of turn."

**Reads.** A subtype's grant until end of turn (cluster 172's "Zombies you
control gain …") reads two types joined by "and", and reaches every
permanent its controller controls of either: a Treefolk creature, and a
Forest land.

**Validation.** 3 focused tests at three engine seats: Sapling Nursery
exiled, its controller's Treefolk Harbinger and Forest indestructible, its
Grizzly Bears and an opponent's Forest not, and both back to normal the
next turn.

The browser drive `scripts/drive-keywords-459-468.mjs` (scenario
`keywords-459-468`) adds one flow: the human exiles Sapling Nursery, and
their Treefolk Harbinger and Forest gain indestructible; their Grizzly
Bears does not.

The full suite passes 17,331 tests plus one expected failure across 1,024
files. A fresh four-seat Practice game finishes in 153 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,172 to 9,173
served rows; its 4,539 executable buckets are unchanged.

This is the ninth of ten clusters toward 0.87.0. Arbitrary valid Commander
deck support remains in progress.
