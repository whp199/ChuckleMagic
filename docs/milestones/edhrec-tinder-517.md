# EDHREC cluster 517 — Burning what it blocks

Tinder Wall: "{R}, Sacrifice this creature: It deals 2 damage to target
creature it's blocking."

**Reads.** The only legal target is the attacking creature the Wall is
blocking, so the ability can be activated only while it blocks; the target
is chosen before the sacrifice is paid. On resolution the Wall is gone: it
deals the damage as it last existed, and the creature it was blocking stays
a legal target while it remains on the battlefield. An unblocked attacker,
one removed from combat, or one with hexproof is never offered. The
priority stop now reads an ability's targets with its source, so the human
is offered the Wall's ability in the declare blockers step. Engine seats
never activate it; they hold it outside combat.

**Validation.** 10 focused tests at three engine seats:
- the damage and its source-bound target read;
- an engine seat's Wall blocking Grizzly Bears beside an unblocked Hill
  Giant aims at the Bears, the validator refuses the Giant, and the Bears
  die; outside combat the seat holds it;
- the human is offered it only while the Wall blocks, and only the Bears;
  a hexproof Gladecover Scout leaves no target, and a target bounced before
  resolution fizzles it.

The browser drive `scripts/drive-keywords-509-518.mjs` (scenario
`keywords-509-518`) adds one flow: in AI's declare blockers step the
human's Wall blocks Grizzly Bears beside an unblocked Hill Giant; the
Giant is refused as its target, and the Bears die to its 2 damage.

The full suite passes 17,697 tests plus one expected failure across 1,074
files. A fresh four-seat Practice game finishes in 204 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,857 to 2,858 executable
buckets and from 5,646 to 5,647 served rows (Tinder Wall); the fixed top
1,000, the presets and the supplied corpus are unchanged. The top 5,000 goes
from 4,566 to 4,567 executable buckets and from 9,237 to 9,238 served rows.

This is the ninth of ten clusters toward 0.92.0. Arbitrary valid Commander
deck support remains in progress.
