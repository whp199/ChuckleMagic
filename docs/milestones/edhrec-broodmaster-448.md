# EDHREC cluster 448 — Monstrous by X

Hydra Broodmaster: "When this creature becomes monstrous, create X X/X
green Hydra creature tokens.".

**Reads.** Becoming monstrous was already an event carrying its X, and the
X X/X token already read it (the activation's X, in counters and in
tokens); the coverage probe now carries that X too, so the report sees the
trigger emit. A second activation, on a creature already monstrous, makes
nothing.

**Validation.** 3 focused tests at three engine seats: monstrosity 3 puts
three +1/+1 counters on it and makes three 3/3 green Hydras, and a second
activation makes none.

The browser drive `scripts/drive-keywords-439-448.mjs` (scenario
`keywords-439-448`) adds one flow: the human pays X=2 for monstrosity, the
Broodmaster gets two +1/+1 counters, and two 2/2 Hydras are created.

The full suite passes 17,228 tests plus one expected failure across 1,005
files. A fresh four-seat Practice game finishes in 123 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,150 to 9,151
served rows; its 4,529 executable buckets are unchanged.

Not yet served: Deeproot Pilgrimage's batch of nontoken Merfolk becoming
tapped, one trigger for the batch.

This is the last of ten clusters toward 0.85.0. Arbitrary valid Commander
deck support remains in progress.
