# EDHREC cluster 465 — Back from any graveyard

Beacon of Unrest: "Put target artifact or creature card from a graveyard
onto the battlefield under your control. Shuffle Beacon of Unrest into its
owner's library."

**Reads.** The targeted return from any graveyard (cluster 328's The
Eldest Reborn) reads "artifact or creature card". The self-shuffle follows
the return as a rider, so the Beacon goes to its owner's library and that
library is shuffled. With its target gone the spell does not resolve and
goes to the graveyard.

**Validation.** 7 focused tests at three engine seats:
- an opponent's Sol Ring put onto the caster's battlefield, the Beacon
  shuffled into its owner's library;
- the caster's own Grizzly Bears returned, its Forest refused as a target;
- a target gone by resolution: no return, the Beacon in the graveyard.

The browser drive `scripts/drive-keywords-459-468.mjs` (scenario
`keywords-459-468`) adds one flow: the human aims Beacon of Unrest at the
Sol Ring in AI's graveyard, puts it onto their battlefield, and the Beacon
shuffles into their library.

The full suite passes 17,319 tests plus one expected failure across 1,022
files. A fresh four-seat Practice game finishes in 172 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,538 to 4,539
executable buckets and from 9,170 to 9,171 served rows.

This is the seventh of ten clusters toward 0.87.0. Arbitrary valid
Commander deck support remains in progress.
