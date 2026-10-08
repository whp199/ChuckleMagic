# EDHREC cluster 430 — Damage that costs its source

Phyrexian Obliterator: "Whenever a source deals damage to this creature,
that source's controller sacrifices that many permanents of their
choice.".

**Reads.** This is the edict of cluster 153 (Phyrexian Negator's "sacrifice
that many permanents"), the number the damage event carried, asked of the
seat that controls the source: the damage event's own controller, or the
side a received-damage event names. A human picks the permanents; an
engine seat keeps its most valuable ones. Damage from its own controller's
source costs its own controller.

**Validation.** 3 focused tests at three engine seats: an opponent's
Lightning Bolt on it costing that opponent three permanents (its Hill Giant
kept), and its controller's own 2 damage costing two of its own.

The browser drive `scripts/drive-keywords-429-438.mjs` (scenario
`keywords-429-438`) adds one flow: the human's Lightning Bolt deals 3
damage to AI's Obliterator, and the human sacrifices three lands of their
choice.

The full suite passes 17,150 tests plus one expected failure across 987 files.
A fresh four-seat Practice game finishes in 122 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,844 to 2,845 executable
buckets and from 5,612 to 5,613 served rows (Phyrexian Obliterator); the fixed
top 1,000, the presets and the supplied corpus are unchanged. The top 5,000
goes from 4,518 to 4,519 executable buckets and from 9,125 to 9,126 served
rows.

Not yet exact: simultaneous combat damage to it is one event per recipient,
so blockers of two different controllers (which a single combat cannot
produce) would be read as one source.

This is the second of ten clusters toward 0.84.0. Arbitrary valid Commander
deck support remains in progress.
