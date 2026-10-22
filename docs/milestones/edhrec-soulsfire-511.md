# EDHREC cluster 511 — A creature's power at any target

Soul's Fire: "Target creature you control deals damage equal to its power
to any target."

**Reads.** The one-sided bite (cluster 125) with "any target" as its
second target: a player, a creature or a planeswalker, both targets chosen
as the spell is cast. The human clicks their creature, then picks the
second target from the any-target picker; an engine seat takes the most
valuable creature or planeswalker its creature kills, and otherwise the
first opponent's face with its biggest creature. As the spell resolves the
creature deals damage equal to its power then, and it is the source: its
deathtouch, lifelink and infect apply. If the creature is no longer a legal
target, no damage is dealt (CR 608.2b); the same creature may be both
targets (CR 601.2c).

**Validation.** 8 focused tests at every seat:
- the bite read with any target as its second target;
- an engine seat's Craw Wurm kills an opponent's Hill Giant, and with
  nothing to kill deals 6 to the first opponent;
- the human is offered every face, creature and planeswalker, and Jace,
  the Mind Sculptor loses 6 loyalty;
- Vampire Nighthawk's deathtouch and lifelink, Glistener Elf's poison;
- a +1/+1 counter added after the cast counts; a creature gone first deals
  nothing; an opponent's creature is refused as the first target; Hill
  Giant may deal its 3 to itself.

The browser drive `scripts/drive-keywords-509-518.mjs` (scenario
`keywords-509-518`) adds one flow: the human aims Soul's Fire at their Craw
Wurm, picks AI's face from the any-target picker, and AI takes 6 while its
Grizzly Bears is untouched.

The full suite passes 17,620 tests plus one expected failure across 1,068
files. A fresh four-seat Practice game finishes in 271 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,855 to 2,856 executable
buckets and from 5,642 to 5,643 served rows (Soul's Fire); the fixed top
1,000, the presets and the supplied corpus are unchanged. The top 5,000 goes
from 4,561 to 4,562 executable buckets and from 9,230 to 9,231 served rows.

This is the third of ten clusters toward 0.92.0. Arbitrary valid Commander
deck support remains in progress.
