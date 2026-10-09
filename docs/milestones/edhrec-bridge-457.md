# EDHREC cluster 457 — Kept by a tap

Command Bridge: "When this land enters, sacrifice it unless you tap an
untapped permanent you control.".

**Reads.** The ransom of cluster 389 ("sacrifice it unless you discard a
card") reads a tap as its price: a human picks one untapped permanent they
control to tap, or none and the land is sacrificed; an engine seat taps its
least valuable untapped permanent — a noncreature nonland one first, then a
land, then a creature — and with none, sacrifices it.

**Validation.** 4 focused tests:
- an engine seat tapping its Sol Ring rather than its Forest or Grizzly
  Bears, and with nothing untapped losing the Bridge (three engine seats);
- the human tapping their Forest to keep it, or choosing none and
  sacrificing it.

The browser drive `scripts/drive-keywords-449-458.mjs` (scenario
`keywords-449-458`) adds one flow: the human plays Command Bridge and taps
their Forest to keep it; the Sol Ring stays untapped.

The full suite passes 17,267 tests plus one expected failure across 1,014
files. A fresh four-seat Practice game finishes in 189 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,157 to 9,158
served rows; its 4,532 executable buckets are unchanged.

Not yet served: Eiganjo Castle's shield against the next 2 damage to a
legendary creature.

This is the ninth of ten clusters toward 0.86.0. Arbitrary valid Commander
deck support remains in progress.
