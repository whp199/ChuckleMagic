# EDHREC cluster 417 — Numbers chosen

A number chosen as a permanent enters, or as a spell resolves:
- Talion, the Kindly Lord: "As Talion enters, choose a number between 1 and
  10." / "Whenever an opponent casts a spell with mana value, power, or
  toughness equal to the chosen number, that player loses 2 life and you
  draw a card.";
- Expel the Interlopers: "Choose a number between 0 and 10. Destroy all
  creatures with power greater than or equal to the chosen number.".

**Reads.** "Choose a number between N and M" is an as-enters choice when the
card reads "the chosen number": the human picks it in the entry dialog, and
an engine seat names the number its opponents' public cards show most as a
mana value, power or toughness. Talion's trigger compares that number with
the spell's mana value, power and toughness; the commas inside its trigger
are not its boundary. Expel the Interlopers asks its number as it resolves,
each number labelled with the creatures it destroys now. An engine seat
takes the number that costs the opposition the most for the least of its
own.

**Validation.** 9 focused tests at three engine seats:
- Talion choosing a number between 1 and 10 as it enters; a Hill Giant cast
  by an opponent costing them 2 life and drawing Talion's controller a card
  at 3, a Grizzly Bears nothing;
- an engine seat's Expel destroying an opponent's Serra Angel and Hill
  Giant and sparing its own Grizzly Bears;
- the human choosing 4: only the Serra Angel is destroyed.

The browser drive `scripts/drive-keywords-409-418.mjs` (scenario
`keywords-409-418`) adds two flows:
- the human casts Talion and chooses 4 in the entry dialog;
- the human's Expel the Interlopers at 4 destroys AI's Serra Angel and
  spares its Hill Giant.

The full suite passes 17,062 tests plus one expected failure across 974 files.
A fresh four-seat Practice game finishes in 158 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,831 to 2,833 executable
buckets and from 5,590 to 5,593 served rows (Talion, the Kindly Lord, Expel
the Interlopers); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,503 to 4,505 executable buckets and from
9,100 to 9,103 served rows.

Not yet served: Wheel of Misfortune's secret numbers.

This is the ninth of ten clusters toward 0.82.0. Arbitrary valid Commander
deck support remains in progress.
