# EDHREC cluster 483 — A transform once the graveyard holds seven

Search for Azcanta: "At the beginning of your upkeep, surveil 1. Then if you
have seven or more cards in your graveyard, you may transform Search for
Azcanta."

**Reads.** The graveyard count first read in 0.7.7 now reads "if you have
seven or more cards in your graveyard" as well as "if there are …". The
count is read after the surveil, so a card surveilled into the graveyard
counts.

**Choice.** The transform is offered only when it is due: the human surveils
first, and with seven cards in their graveyard they choose to transform it or
leave it. An engine seat transforms it. With the transform served, Azcanta,
the Sunken Ruin's mana and its look at the top four cards are reached, and
every line of the card is served.

**Validation.** 8 focused tests at three engine seats:
- the surveil read with the transform offered after it;
- six cards and a surveilled Hill Giant make seven: Azcanta, the Sunken
  Ruin;
- six after the surveil: Search for Azcanta stays;
- the human surveils, then is offered the transform at seven, either answer
  kept, and is not asked at six.

The browser drive `scripts/drive-keywords-479-488.mjs` (scenario
`keywords-479-488`) adds one flow: the human surveils Hill Giant into a
graveyard of six and transforms Search for Azcanta.

The full suite passes 17,433 tests plus one expected failure across 1,040
files. A fresh four-seat Practice game finishes in 106 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,542 to 4,543
executable buckets and from 9,194 to 9,198 served rows.

This is the fifth of ten clusters toward 0.89.0. Arbitrary valid Commander
deck support remains in progress.
