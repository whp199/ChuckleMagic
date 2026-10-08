# EDHREC cluster 427 — Each player may put counters

Two triggers that offer every player two +1/+1 counters, at a price:
- Agitator Ant: "At the beginning of your end step, each player may put two
  +1/+1 counters on a creature they control. Goad each creature that had
  counters put on it this way.";
- Orzhov Advokist: "At the beginning of your upkeep, each player may put two
  +1/+1 counters on a creature they control. If a player does, creatures
  that player controls can't attack you or planeswalkers you control until
  your next turn.".

**Reads.** Every player answers in turn order (engine/eachPlayerCounters.js):
a human picks one of their creatures or none; an engine seat takes its most
powerful creature. The counters go on together, then Agitator Ant goads
each creature that got them, by its controller. For Orzhov Advokist each
other player who took them is locked out of attacking its controller and
their planeswalkers until its controller's next turn begins — the lock is
read by the statics layer for every creature that player controls,
including one that arrives later.

**Validation.** 7 focused tests:
- Agitator Ant: every seat's Hill Giant getting two counters and a goad by
  the Ant's controller, its Grizzly Bears none (three engine seats);
- Orzhov Advokist: an opponent's Hill Giant getting two counters and unable
  to attack the Advokist's controller while it can attack another player,
  one lock per opponent, and the lock over at its controller's next turn
  (three engine seats);
- the human declining the Ant's counters while the engine seats take
  theirs.

The browser drive `scripts/drive-keywords-419-428.mjs` (scenario
`keywords-419-428`) adds one flow: at the human's end step they put two
counters on their Hill Giant, and AI's Grizzly Bears gets two and is
goaded by the human.

The full suite passes 17,135 tests plus one expected failure across 984 files.
A fresh four-seat Practice game finishes in 104 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,841 to 2,842 executable
buckets and from 5,609 to 5,610 served rows (Agitator Ant); the fixed top
1,000, the presets and the supplied corpus are unchanged. The top 5,000 goes
from 4,514 to 4,516 executable buckets and from 9,121 to 9,123 served rows.

Not yet served: Noble Heritage's grant of the same offer to its owner's
commanders, with protection from each opponent who takes it.

This is the ninth of ten clusters toward 0.83.0. Arbitrary valid Commander
deck support remains in progress.
