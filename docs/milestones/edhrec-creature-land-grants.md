# EDHREC cluster 92 — creatures become lands

Ashaya makes controlled nontoken creatures Forest lands in addition to
their other types. This includes Ashaya itself. Tokens, phased permanents,
opponents' creatures and cards outside the battlefield are excluded.
Control changes and departure immediately change the derived result.

The mana solver and human payment flow can tap these creatures for green,
subject to summoning sickness and haste. Nontoken entries trigger landfall;
existing creatures becoming lands do not. Simultaneous entries see the
entire arriving group. Ashaya's base stats count the derived lands, as do
Forest-check land conditions. Nonland targeting rejects creature lands.

The type grant applies before ordinary ability loss, while conversion to
a basic land can remove the granting ability in layer four. A later
creature-subtype change preserves land types; a later full type change
can overwrite them. Tests cover Lignify, Song of the Dryads and Oko.
The [Zendikar Rising release notes](https://magic.wizards.com/en/news/feature/zendikar-rising-release-notes-2020-09-10)
confirm that Ashaya counts itself and that entry triggers see continuous
effects on the arriving permanent.

Eleven focused tests and two browser scenarios cover these paths. The
browser pays for a Bear using two creature lands, restores the cast, then
verifies a creature-entry landfall trigger and the human's Treasure choice.
The full suite passes 11,176 tests plus one expected failure in 606 files.
Thirty-four browser scenarios pass across this development session.
Lint/build pass with existing warnings. The fixed audit has 953 executable
buckets, 1,731/1,830 served rows and 78 gap cards. There are no measured
card/ability regressions; the supplied corpus and all presets are unchanged,
and all five included precons retain zero classified gaps.

Harnesses: `scripts/drive-creature-land-grants.mjs` and
`src/engine/__tests__/edhrec-creature-land-grants.test.js`.
