# EDHREC cluster 506 — Everything but the sea

Slinn Voda, the Rising Deep: "When Slinn Voda enters, if it was kicked,
return all creatures to their owners' hands except for Merfolk, Krakens,
Leviathans, Octopuses, and Serpents."

**Reads.** The mass bounce reads a list of creature types it spares, each
plural read as its type (Octopuses as Octopus); a Changeling is each of
them and stays. Slinn Voda itself, a Leviathan, stays. Unkicked, the
trigger does nothing (its intervening "if it was kicked").

**Validation.** 5 focused tests at every seat:
- the bounce read with its five spared types;
- kicked, both Grizzly Bears go to their owners' hands; Coral Merfolk, an
  opponent's Changeling Outcast and Slinn Voda stay; unkicked, nothing
  moves.

The browser drive `scripts/drive-keywords-499-508.mjs` (scenario
`keywords-499-508`) adds one flow: the human casts Slinn Voda kicked; AI's
Grizzly Bears goes home, the human's Coral Merfolk and AI's Changeling
stay.

The full suite passes 17,570 tests plus one expected failure across 1,063
files. A fresh four-seat Practice game finishes in 189 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,556 to 4,557
executable buckets and from 9,223 to 9,224 served rows.

This is the eighth of ten clusters toward 0.91.0. Arbitrary valid Commander
deck support remains in progress.
