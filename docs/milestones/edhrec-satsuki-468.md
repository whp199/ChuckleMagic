# EDHREC cluster 468 — Lore for each Saga

Satsuki, the Living Lore: "{T}: Put a lore counter on each Saga you
control. Activate only as a sorcery."

**Reads.** A counter on each permanent of a kind (the counter sweep) names
Sagas too. Each lore counter it puts on a Saga triggers that Saga's
chapter, as the counter at its controller's precombat main phase does.

**Validation.** 6 focused tests at three engine seats:
- Satsuki putting a second lore counter on its controller's History of
  Benalia, whose chapter II makes a Knight, and none on an opponent's The
  Eldest Reborn;
- the ability refused outside its controller's main phase.

The browser drive `scripts/drive-keywords-459-468.mjs` (scenario
`keywords-459-468`) adds one flow: the human taps Satsuki, History of
Benalia gets its second lore counter, and chapter II makes a Knight. The
drive now plays ten flows, one for each of clusters 459–468.

The full suite passes 17,337 tests plus one expected failure across 1,025
files. A fresh four-seat Practice game finishes in 205 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,173 to 9,174
served rows; its 4,539 executable buckets are unchanged.

This is the tenth of ten clusters toward 0.87.0. Arbitrary valid Commander
deck support remains in progress.
