# EDHREC cluster 422 — Token and death batches

Two triggers that read a whole batch:
- Kambal, Profiteering Mayor: "Whenever one or more tokens your opponents
  control enter, for each of them, create a tapped token that's a copy of
  it. This ability triggers only once each turn.";
- The Skullspore Nexus: "Whenever one or more nontoken creatures you
  control die, create a green Fungus Dinosaur creature token with base power
  and toughness each equal to the total power of those creatures.".

**Reads.** A token batch now names its tokens, and every seat's permanents
hear it, so "tokens your opponents control" listens across the table (the
matcher already read whose tokens a trigger names). Kambal's copies are
made together, tapped, from each token while it is there and from its
last-known values once it is gone; as one batch they wake Kambal's own
"tokens you control" drain once. "Whenever one or more nontoken creatures
you control die" is the departure batch of cluster 409: one trigger for
the creatures that died together, each at its last-known power. With "This
ability triggers only once each turn" the wording stays on the per-death
event, which that rider already makes exact (Homicide Investigator,
Scavenger's Talent).

**Validation.** 9 focused tests at three engine seats:
- Kambal copying both Soldiers an opponent made, tapped, draining once for
  the copies, and copying nothing for a second batch that turn;
- The Skullspore Nexus making one 5/5 Fungus Dinosaur when Grizzly Bears,
  Hill Giant and a 4/4 token die together (no trigger for each death), and
  a 2/2 for the Bears alone;
- Homicide Investigator still making one Clue for two deaths.

The browser drive `scripts/drive-keywords-419-428.mjs` (scenario
`keywords-419-428`) adds two flows:
- the human's Hunted Horror makes AI create two Centaurs; Kambal copies
  both, tapped, and drains each opponent 1 once;
- the human's Day of Judgment destroys their Grizzly Bears and Hill Giant;
  The Skullspore Nexus makes one 5/5 Fungus Dinosaur.

The full suite passes 17,100 tests plus one expected failure across 979 files.
A fresh four-seat Practice game finishes in 167 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,601 to 5,603 served
rows (Kambal, Profiteering Mayor, The Skullspore Nexus); the fixed top 1,000,
the presets and the supplied corpus are unchanged. The top 5,000 goes from
9,112 to 9,114 served rows; its 4,510 executable buckets are unchanged.

Not yet exact: Chainsaw's "Whenever one or more creatures die" names every
player's creatures, a batch the per-controller departure event cannot
express, so it still adds a rev counter for each death.

This is the fourth of ten clusters toward 0.83.0. Arbitrary valid Commander
deck support remains in progress.
