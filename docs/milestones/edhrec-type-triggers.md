# EDHREC creature-type triggers

Ophiomancer checks for controlled Snake permanents at each player's upkeep
and again when its trigger resolves. Changelings and noncreature Snake
permanents count; opposing and phased permanents do not. Source removal does
not remove a queued trigger. This follows the [Modern Horizons 3 release notes](https://magic.wizards.com/en/news/feature/modern-horizons-3-release-notes).

Harmonic Prodigy adds one trigger for a controlled Shaman or another Wizard.
A permanent with both types gets only one additional trigger per Prodigy.
Its own Wizard type is excluded, but becoming a Shaman enables its own extra
triggers. Copies of Prodigy and other trigger doublers add their extra instances.
Each instance uses the stack and has its own response window.

The paired interaction creates two Ophiomancer triggers: the first normally
creates a Snake, so the second does nothing. Removing that Snake between
resolutions lets the second create one. The queued triggers survive exact
capture/restore and seat mirroring.

Prowess previously had keyword coverage credit without behavior. It now creates
a real trigger above each noncreature spell its controller casts, gives +1/+1
until cleanup, and follows Prodigy's type restrictions. An old self-pump trigger
cannot affect a creature that left and returned.

Validation: 19 new behavioral tests and five real browser scenarios. The full
suite passes 9,640 tests plus one expected failure across 513 files; lint and
build pass with standing warnings. The fixed corpus has 882 executable card
buckets and 1,549/1,764 served effect rows; 174 cards retain gaps. Version
remains 0.14.0; no release has been cut.
