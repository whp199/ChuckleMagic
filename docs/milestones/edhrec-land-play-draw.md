# EDHREC draw-step and land-play observers

Howling Mine now gives the additional card to the player whose draw step it
is, at every seat. The normal draw precedes its counterable trigger. Its
untapped condition is checked at trigger time and again on resolution; removal,
blinking, and phasing use the original object's last known tapped state.
Multiple Mines remain separate triggers and the extra draw passes through draw
replacements. The shared draw emitter now respects the triggering player as
its recipient. Conditional cross-seat step scans no longer create fallback
triggers when their intervening condition is false.

Burgeoning observes an actual land play from the shared human/AI action path.
Putting or returning a land onto the battlefield does not trigger it. Its
controller may put a land from hand without spending an ordinary land play.
All three opponents can respond independently; the lands they put do not
recursively count as land plays. This distinction follows the
[Edge of Eternities release notes](https://magic.wizards.com/en/news/feature/edge-of-eternities-release-notes).

Land-play and shared-exile observers wait for entry choices and state actions.
Playing Cavern of Souls now asks its creature type before entry; its pending
entry and land-play continuation survive capture/restore and seat mirroring.
A private completion mutation carries the land-play event and cannot be issued
by an enactor. Existing capture restrictions during paused AI action queues
remain in force.

Validation: 15 new behavioral tests, 83 passing targeted tests including
shared-exile and enactor-boundary coverage, and five browser scenarios through
the real controls. The full suite passes 9,571 tests plus one expected failure
across 509 files. Lint/build pass with standing warnings. The fixed top-1000
corpus has 875 executable card buckets and 1,541/1,764 served effect rows;
181 cards retain gaps. Version remains 0.14.0; corpus completion still gates
the authorized release.
