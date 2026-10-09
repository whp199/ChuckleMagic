# EDHREC cluster 488 — A creature type of your choice, on entry

Selfless Safewright: "When this creature enters, choose a creature type.
Other permanents you control of that type gain hexproof and indestructible
until end of turn."

**Choice.** The creature-type choice that Kindred Dominance and Distant
Melody ask as they resolve is asked by a trigger too. Every other permanent its
controller controls of the chosen type gains hexproof and indestructible
until end of turn; Selfless Safewright itself does not. The human chooses
the type; an engine seat chooses the type the most of its other permanents
share. With its flash and convoke, every line of the card is served.

**Validation.** 5 focused tests at three engine seats:
- the entry read as the type choice for the other permanents;
- beside two Llanowar Elves and Grizzly Bears, the Elves' type chosen and
  both Elves granted hexproof and indestructible, the Bears and Safewright
  not;
- the human asked the type, each option naming only the other permanents
  of it.

The browser drive `scripts/drive-keywords-479-488.mjs` (scenario
`keywords-479-488`) adds one flow: the human casts Selfless Safewright,
chooses Elf, and the two other Elves gain hexproof and indestructible.

The full suite passes 17,464 tests plus one expected failure across 1,045
files. A fresh four-seat Practice game finishes in 163 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,203 to 9,204
served rows; its 4,545 executable buckets are unchanged.

This is the last of ten clusters toward 0.89.0. Arbitrary valid Commander
deck support remains in progress.
