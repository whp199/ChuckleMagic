# EDHREC combat prevention: Fog and Maze of Ith

Fog prevents all combat damage for the rest of the turn, across every seat and
both damage steps. Maze of Ith untaps its targeted attacking creature and
prevents combat damage to and from that battlefield object for the rest of the
turn. Untapping does not remove it from combat, consistent with Wizards'
[discussion of Maze of Ith](https://magic.wizards.com/en/news/making-magic/more-death-2020-01-20).

Both effects use the damage replacement layer, so prevention changes actual
marked damage, life totals, lifelink, commander damage, and damage-trigger
inputs. Noncombat damage and ordinary life loss remain unaffected. A live
"Damage can't be prevented" effect overrides prevention, including protection;
a phased or silenced source does not impose that prohibition.

Maze validates an attacking creature before paying and again at resolution.
Both human and AI activation paths remember the target's battlefield visit.
The resolved effect survives source removal and control changes, expires at
cleanup, and cannot protect a later visit after blinking. Resolved effects are
serializable records with mirrored controller fields and survive exact captures.

Validation: 17 new behavioral tests; 79 targeted tests; three real browser
scenarios for casting Fog during combat, activating/targeting Maze, and rejecting
a nonattacker before tapping. Full suite: 9,588 passing tests plus one expected
failure across 510 files. Lint/build pass with standing warnings. The fixed
corpus has 877 executable card buckets and 1,543/1,764 served effect rows;
179 cards retain gaps. Inkshield still needs its prevention reward and is not
credited as supported. Version remains 0.14.0; no release has been cut.
