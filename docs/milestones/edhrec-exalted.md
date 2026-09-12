# EDHREC exalted

Noble Hierarch and Ignoble Hierarch now create real exalted triggers when
exactly one creature is declared attacking. The bonus goes on the attacking
creature, including the Hierarch itself, and expires at cleanup. Creatures
that join combat later do not change the original declaration condition.
This follows the [Modern Masters release notes](https://magic.wizards.com/en/news/feature/modern-masters-2015-edition-release-notes-2015-05-12).

Each trigger has a response window and survives source removal and exact
capture/restore. The bonus follows the original attacker through a control
change, but cannot affect a creature that left and returned. Multiple exalted
sources and Harmonic Prodigy's creature-type restrictions are covered.

Validation: 12 behavioral tests and three browser scenarios. The full suite
passes 9,652 tests plus one expected failure across 514 files; lint and build
pass with standing warnings. The fixed audit remains at 882 executable card
buckets and 1,549/1,764 served effect rows, with 174 cards retaining gaps:
exalted previously received keyword credit without executable behavior.
Version remains 0.14.0; no release has been cut.
