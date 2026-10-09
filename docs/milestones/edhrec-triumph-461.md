# EDHREC cluster 461 — A Liliana's triumph

Liliana's Triumph: "Each opponent sacrifices a creature of their choice. If
you control a Liliana planeswalker, each opponent also discards a card.".

**Reads.** "If you control a Liliana planeswalker" is read as controlling a
permanent of that subtype, which only a planeswalker carries, and "each
opponent also discards a card" as the plain discard. The edict comes first,
each opponent choosing what to sacrifice, then the discard, under its
condition read as the spell resolves.

**Validation.** 3 focused tests at three engine seats: without a Liliana
each opponent sacrifices its Grizzly Bears and keeps its hand; with Liliana
of the Veil each also discards a card.

The browser drive `scripts/drive-keywords-459-468.mjs` (scenario
`keywords-459-468`) adds one flow: with the human's Liliana of the Veil,
each AI sacrifices its Grizzly Bears and discards a card.

The full suite passes 17,288 tests plus one expected failure across 1,018
files. A fresh four-seat Practice game finishes in 175 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,533 to 4,534
executable buckets and from 9,162 to 9,163 served rows.

Not yet served: Enter the Avatar State's grant of the Avatar type with its
four keywords.

This is the third of ten clusters toward 0.87.0. Arbitrary valid Commander
deck support remains in progress.
