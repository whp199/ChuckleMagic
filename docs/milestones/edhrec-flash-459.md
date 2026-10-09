# EDHREC cluster 459 — Flash for every spell, and for creature cards

Two flash permissions:
- Tidal Barracuda: "Any player may cast spells as though they had flash.";
- Teferi, Mage of Zhalfir: "Creature cards you own that aren't on the
  battlefield have flash.".

**Reads.** The every-player permission of cluster 335 (Quick Sliver's
"Sliver spells") reads "spells", every spell of every player, while the
Barracuda is on any battlefield. Teferi's is its controller's standing
permission for creature spells, as "You may cast creature spells as though
they had flash" is.

**Validation.** 7 focused tests:
- both permissions read;
- with the Barracuda, an opponent's Rampant Growth and its controller's
  Grizzly Bears given flash, and without it none (three engine seats);
- with Teferi, its controller's Grizzly Bears given flash, not their
  Rampant Growth nor an opponent's Grizzly Bears (three engine seats).

The browser drive `scripts/drive-keywords-459-468.mjs` (scenario
`keywords-459-468`) starts with one flow: on AI2's turn, with AI's Tidal
Barracuda and the human's Teferi, the human casts Grizzly Bears and Rampant
Growth.

The full suite passes 17,282 tests plus one expected failure across 1,016
files. A fresh four-seat Practice game finishes in 135 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,159 to 9,161
served rows; its 4,532 executable buckets are unchanged.

Not yet exact: Teferi's permission covers its controller's creature spells
cast from anywhere, so a creature card owned by someone else that its
controller may cast has flash too.

This is the first of ten clusters toward 0.87.0. Arbitrary valid Commander
deck support remains in progress.
