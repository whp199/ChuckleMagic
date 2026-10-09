# EDHREC cluster 463 — A keyword of your choice

Two grants of a keyword chosen as the ability resolves:
- Orcish Medicine: "Target creature gains your choice of lifelink or
  indestructible until end of turn. Amass Orcs 1.";
- Angelic Skirmisher: "At the beginning of each combat, choose first
  strike, vigilance, or lifelink. Creatures you control gain that ability
  until end of turn.".

**Choice.** The human is asked through the same prompt as a colour of
their choice, one option per keyword (`engine/keywordChoice.js`). An engine
seat picks indestructible when something on the stack aims at its target,
otherwise the first keyword printed. Orcish Medicine's amass follows the
grant. A target gone by resolution fizzles the spell.

**Validation.** 11 focused tests at three engine seats:
- Orcish Medicine giving lifelink and an Orc Army with a +1/+1 counter;
- against a Lightning Bolt aimed at the creature, choosing indestructible;
- the human's prompt for Orcish Medicine, and the chosen grant with the
  amass;
- Angelic Skirmisher's trigger in its controller's combat and an
  opponent's, granting first strike to its controller's creatures only;
- the human's prompt for Angelic Skirmisher's three keywords.

The browser drive `scripts/drive-keywords-459-468.mjs` (scenario
`keywords-459-468`) adds one flow: the human aims Orcish Medicine at their
Grizzly Bears, picks indestructible and amasses Orcs 1.

The full suite passes 17,305 tests plus one expected failure across 1,020
files. A fresh four-seat Practice game finishes in 115 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,535 to 4,537
executable buckets and from 9,165 to 9,167 served rows.

Not yet served: Inspirit, Flagship Vessel's choice of a +1/+1 counter or
two charge counters.

This is the fifth of ten clusters toward 0.87.0. Arbitrary valid Commander
deck support remains in progress.
