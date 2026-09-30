# EDHREC cluster 225 — backup

Backup (about 25 Commander-legal cards) was unread. "When this creature
enters, put N +1/+1 counters on target creature. If that's another creature,
it gains the following abilities until end of turn" (CR 702.165). The keyword
now compiles as that entry trigger. The following abilities are the lines
printed after the backup line. Keyword lines (Boon-Bringer Valkyrie's
flying, first strike and lifelink) become until-end-of-turn keyword grants.
Any other line, such as Archpriest of Shadows' combat-damage reanimation,
joins the target's rules text until the cleanup step restores it, so it
triggers and resolves as the target's own ability. Backing up the creature
itself gives only the counters. The human chooses the creature; an engine
seat backs up its own creatures.

Limits: a granted line is only as served as it is on the source; a line the
engine cannot read stays unread on the target too.

**Validation.** 7 focused tests cover all four seats: the compiled trigger and
the lines it grants, Boon-Bringer Valkyrie giving the Grizzly Bears a counter
and its three keywords until the cleanup removes them, Archpriest of Shadows'
triggered ability joining the Bears' text and leaving it at cleanup, the
self-backup that grants nothing, and a human's target. The browser drive
casts the Valkyrie and aims the backup at the Bears on the board. The full
suite passes 13,374 tests plus one expected failure across 752 files. A fresh
four-seat Practice game finishes in 71 seconds with zero stalls or validator
refusals.

Coverage has no regressions and no counted change: the backup cards rank
below the audited top 3,000.

This is the second cluster toward 0.48.0. Arbitrary valid Commander deck
support remains in progress.
