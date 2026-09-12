# EDHREC shared creature-type bonuses

Coat of Arms counts other creatures sharing at least one creature type across
every seat. Sharing two types still contributes one bonus. Changelings match
every creature type, but creatures with no creature subtypes and noncreature
Kindred permanents do not contribute. Current type changes, tokens, and
multiple Coats are included. This follows the [Lost Caverns release notes](https://magic.wizards.com/en/news/feature/the-lost-caverns-of-ixalan-release-notes).

The bonus is derived from the current battlefield. Phasing, ability loss,
removal, and control changes update it immediately. Damage already marked on
a creature can become lethal when a matching creature leaves. Combat,
capture/restore, and every seat perspective use the same derived values.

Validation: 13 behavioral tests and three browser scenarios with paid casts,
global bonuses, changelings, saved state, and a removal spell. The full suite
passes 9,693 tests plus one expected failure across 517 files; lint and build
pass with standing warnings.
The fixed audit has 884 executable card buckets, 1,553/1,764 served effect rows,
and 171 cards with gaps. Version remains 0.14.0.
