# EDHREC cluster 445 — Counters enough to win

Darksteel Reactor: "When this artifact has twenty or more charge counters
on it, you win the game.".

**Reads.** A state trigger (CR 603.8), as Dark Depths' "has no ice
counters on it" (cluster 179) is: the state-based check raises it while the
Reactor has twenty or more charge counters and its trigger is not already
on the stack, whatever put the counters there — its own upkeep "may", a
proliferate, a counter spell. Its controller wins when it resolves.

**Validation.** 4 focused tests:
- the threshold read as twenty charge counters;
- the nineteenth counter raising nothing and the twentieth winning the game
  for the Reactor's controller (three engine seats).

The browser drive `scripts/drive-keywords-439-448.mjs` (scenario
`keywords-439-448`) adds one flow: the human's upkeep puts the twentieth
charge counter on their Darksteel Reactor, and the human wins the game.

The full suite passes 17,219 tests plus one expected failure across 1,002
files. A fresh four-seat Practice game finishes in 196 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,147 to 9,148
served rows; its 4,529 executable buckets are unchanged.

Not yet served: Helix Pinnacle's 100 tower counters, read at upkeep with an
intervening "if" rather than as a state trigger.

This is the seventh of ten clusters toward 0.85.0. Arbitrary valid Commander
deck support remains in progress.
