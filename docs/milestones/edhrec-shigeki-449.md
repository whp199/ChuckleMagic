# EDHREC cluster 449 — Returning itself as a cost

Shigeki, Jukai Visionary: "{1}{G}, {T}, Return Shigeki to its owner's hand:
Reveal the top four cards of your library. You may put a land card from
among them onto the battlefield tapped. Put the rest into your
graveyard.".

**Reads.** "Return Shigeki to its owner's hand" (by its name, its short
name or "this creature") is a cost the source pays itself, as "Exile this
artifact" is: always payable, no pick, the source back in its owner's hand
before the ability resolves. Costs are still read all or nothing; this one
segment was what kept the whole line from being an ability. The dig is the
existing reveal-and-pick: a human picks the land, an engine seat its best.

**Validation.** 4 focused tests:
- the cost read as the source's own return;
- Shigeki back in its owner's hand, one land from the top four entering
  tapped and the other three in the graveyard (three engine seats).

The browser drive `scripts/drive-keywords-449-458.mjs` (scenario
`keywords-449-458`) starts with one flow: the human activates Shigeki,
which returns to their hand; they pick the Forest from the top four, which
enters tapped, and the rest go to the graveyard.

The full suite passes 17,233 tests plus one expected failure across 1,006
files. A fresh four-seat Practice game finishes in 180 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,623 to 5,624 served
rows (Shigeki, Jukai Visionary); the fixed top 1,000, the presets and the
supplied corpus are unchanged. The top 5,000 goes from 9,151 to 9,152 served
rows; its 4,529 executable buckets are unchanged.

Not yet served: Wall of Roots' -0/-1 counter cost, which can be paid with
the creature summoning sick.

This is the first of ten clusters toward 0.86.0. Arbitrary valid Commander
deck support remains in progress.
