# EDHREC cluster 433 — Mana taps watched

Two triggers on an opponent's mana:
- Vorinclex, Voice of Hunger: "Whenever an opponent taps a land for mana,
  that land doesn't untap during its controller's next untap step.";
- Treasure Nabber: "Whenever an opponent taps an artifact for mana, gain
  control of that artifact until the end of your next turn.".

**Reads.** The mana-tap watcher of cluster 185 (Manabarbs) now reads whose
permanent was tapped and what it was: a land or an artifact, any player's
or an opponent's. The tap is recorded as it happens on every payment path,
and the trigger hands the tapped permanent to its effect while it is the
same object: Vorinclex marks the land to skip its controller's next untap
step; Treasure Nabber takes the artifact until the end of its controller's
next turn, a new control duration returned at that turn's cleanup.

**Validation.** 6 focused tests at three engine seats:
- Vorinclex: the two Forests an opponent taps to cast Grizzly Bears marked
  to stay tapped through their next untap step;
- Treasure Nabber: the Sol Ring an opponent taps taken, kept through this
  turn's cleanup and returned at the cleanup of its new controller's next
  turn.

The browser drive `scripts/drive-keywords-429-438.mjs` (scenario
`keywords-429-438`) adds one flow: the human taps their two Forests for
Grizzly Bears beside AI's Vorinclex, and neither untaps during their next
untap step.

The full suite passes 17,164 tests plus one expected failure across 990 files.
A fresh four-seat Practice game finishes in 131 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,847 to 2,848 executable
buckets and from 5,615 to 5,617 served rows (Treasure Nabber, Vorinclex, Voice
of Hunger); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,521 to 4,522 executable buckets and from
9,128 to 9,130 served rows.

Not yet served: Extraplanar Lens's extra mana for lands sharing a name with
the card it exiled.

This is the fifth of ten clusters toward 0.84.0. Arbitrary valid Commander
deck support remains in progress.
