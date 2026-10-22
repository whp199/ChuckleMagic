# EDHREC cluster 526 — Cards and life by creature type

Pact of the Serpent: "Choose a creature type. Target player draws X cards
and loses X life, where X is the number of creatures they control of the
chosen type."

**Reads.** Sign in Blood's target-player draw and loss, with X the
creatures the target controls of a type chosen as the spell resolves; a
Changeling counts for every type. The human aims it at any player as it is
cast and picks the type from every creature type, the target's most
numerous first. An engine seat aims it at itself when its most numerous
type draws it cards it survives (X under its life and within its library),
else at the opponent that loses the most; aimed at itself it takes the
most numerous type it survives, aimed at another player the type that
costs that player the most life. A target that has left the game makes the
spell do nothing.

**Validation.** 13 focused tests at three engine seats:
- the draw and loss read, with a player target;
- aimed at itself beside two Llanowar Elves and a Grizzly Bears, it draws 2
  and loses 2; at 2 life it takes the Bear type and draws 1;
- aimed at an opponent with Changeling Outcast, two Grizzly Bears and Craw
  Wurm, that player draws 3 and loses 3;
- a practice seat's target, and a target gone before it resolves;
- the human is asked the type, the target's types first.

The browser drive `scripts/drive-keywords-519-528.mjs` (scenario
`keywords-519-528`) adds one flow: the human aims it at AI, picks Bear, and
AI draws 3 and loses 3 life with its Changeling counted.

The full suite passes 17,842 tests plus one expected failure across 1,083
files. A fresh four-seat Practice game finishes in 147 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,861 to 2,862 executable
buckets and from 5,651 to 5,652 served rows (Pact of the Serpent); the fixed
top 1,000, the presets and the supplied corpus are unchanged. The top 5,000
goes from 4,572 to 4,573 executable buckets and from 9,247 to 9,248 served
rows.

This is the eighth of ten clusters toward 0.93.0. Arbitrary valid Commander
deck support remains in progress.
