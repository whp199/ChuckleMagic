# EDHREC cluster 428 — Targets of different players

Run Away Together: "Choose two target creatures controlled by different
players. Return those creatures to their owners' hands.".

**Reads.** This is the fixed-target bounce of two creatures with its
controllers distinct: the selection is refused when two targets share a
controller, at the table (the second creature of a player already chosen
is turned away with a line) and in the engine's cast check alike. An engine
seat aims at the most expensive creature of each of two opponents; a human
may return one of their own creatures beside an opponent's.

**Validation.** 4 focused tests:
- Run Away Together returning one opponent's Serra Angel and another's
  Grizzly Bears to their owners' hands, admitting creatures of two players
  and refusing two of one player at the cast (three engine seats);
- an engine seat aiming it at the biggest creature of each of two
  opponents.

The browser drive `scripts/drive-keywords-419-428.mjs` (scenario
`keywords-419-428`) adds one flow: the human aims at AI's Hill Giant, AI's
Serra Angel is refused as the second target, and their own Grizzly Bears
is the other; both go back to their owners' hands.

The full suite passes 17,139 tests plus one expected failure across 985 files.
A fresh four-seat Practice game finishes in 95 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,842 to 2,843 executable
buckets and from 5,610 to 5,611 served rows (Run Away Together); the fixed top
1,000, the presets and the supplied corpus are unchanged. The top 5,000 goes
from 4,516 to 4,517 executable buckets and from 9,123 to 9,124 served rows.

Not yet served: Shadrix Silverquill's and Balor's modes, each of which must
target a different player.

This is the tenth of ten clusters toward 0.83.0. Arbitrary valid Commander
deck support remains in progress.
