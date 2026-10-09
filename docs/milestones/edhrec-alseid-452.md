# EDHREC cluster 452 — Protection for an enchantment

Alseid of Life's Bounty: "{1}, Sacrifice this creature: Target creature or
enchantment you control gains protection from the color of your choice
until end of turn.".

**Reads.** The chosen-colour protection grant (Mother of Runes, Benevolent
Bodyguard) reads "creature or enchantment" as its target too: the target is
announced with the activation, among its controller's creatures and
enchantments, and the colour is asked as it resolves — a human picks, an
engine seat takes the colour that matters most against it.

**Validation.** 3 focused tests at three engine seats: Rhystic Study and
Grizzly Bears each given protection from a colour, Alseid sacrificed, and
Sol Ring (an artifact) refused as the target.

The browser drive `scripts/drive-keywords-449-458.mjs` (scenario
`keywords-449-458`) adds one flow: the human sacrifices Alseid, aims at
their Rhystic Study and gives it protection from red.

The full suite passes 17,243 tests plus one expected failure across 1,009
files. A fresh four-seat Practice game finishes in 351 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,850 to 2,851 executable
buckets and from 5,625 to 5,626 served rows (Alseid of Life's Bounty); the
fixed top 1,000, the presets and the supplied corpus are unchanged. The top
5,000 goes from 4,529 to 4,530 executable buckets and from 9,153 to 9,154
served rows.

Not yet served: Avatar's Wrath's airbending of every other creature.

This is the fourth of ten clusters toward 0.86.0. Arbitrary valid Commander
deck support remains in progress.
