# EDHREC cluster 512 — Two of a kind, unblocked

Secret Tunnel: "{4}, {T}: Two target creatures you control that share a
creature type can't be blocked this turn."

**Reads.** The activation targets two creatures its controller controls
that share a creature type (a Changeling shares every one) and makes both
unblockable until end of turn. The human picks them one at a time: first
any creature that shares a type with another of theirs, then only those
that share one with the first. An engine seat takes the pair that could
attack, the most valuable first, and holds the ability when no pair
shares a type; a model seat's pair that shares none is refused. As it
resolves, each target is checked alone: if one is gone or no longer the
same creature, the other still can't be blocked; if both remain but no
longer share a creature type, neither is a legal target and it does
nothing.

**Validation.** 10 focused tests at three engine seats:
- the pair of targets and its shared-type restriction read;
- an engine seat picks Craw Wurm and Woodland Changeling over Grizzly
  Bears and Hill Giant, and neither can be blocked;
- the validator refuses a pair that shares no type, and an opponent's
  creature; with no such pair the ability is held;
- the human is offered only Elvish Mystic beside Llanowar Elves, only
  Woodland Changeling beside Grizzly Bears, and both Elves slip through;
- one target gone or re-entered, the other still can't be blocked;
- two that no longer share a type: it does nothing.

The browser drive `scripts/drive-keywords-509-518.mjs` (scenario
`keywords-509-518`) adds one flow: the human pays {4}, picks Grizzly Bears,
is offered only Woodland Changeling beside it, and neither can be blocked
this turn.

The full suite passes 17,630 tests plus one expected failure across 1,069
files. A fresh four-seat Practice game finishes in 200 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,643 to 5,644 served
rows (Secret Tunnel); the fixed top 1,000, the presets and the supplied corpus
are unchanged. The top 5,000 goes from 9,231 to 9,232 served rows; its 4,562
executable buckets are unchanged.

This is the fourth of ten clusters toward 0.92.0. Arbitrary valid Commander
deck support remains in progress.
