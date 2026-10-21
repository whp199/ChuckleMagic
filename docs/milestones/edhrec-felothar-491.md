# EDHREC cluster 491 — Toughness drawn, power discarded

Felothar the Steadfast: "{3}, {T}, Sacrifice another creature: Draw cards
equal to the sacrificed creature's toughness, then discard cards equal to
its power."

**Reads.** Both halves read the creature the cost sacrificed, as it was
(Momentous Fall's record, cluster 140): the draw by its toughness, then the
discard by its power. A human discarding fewer cards than they hold
chooses which; an engine seat discards by its usual policy. With its
toughness damage and defender attacks (cluster 360), every line of the card
is served.

**Validation.** 5 focused tests at three engine seats:
- the draw and the discard read off the sacrificed creature;
- Grizzly Bears sacrificed: two drawn, two discarded; Wall of Omens: four
  drawn, none discarded;
- the human, holding a card, draws two and is asked to discard two of the
  three.

The browser drive `scripts/drive-keywords-489-498.mjs` (scenario
`keywords-489-498`) adds one flow: the human sacrifices Grizzly Bears to
Felothar, draws two and discards two, keeping their Plains.

The full suite passes 17,483 tests plus one expected failure across 1,048
files. A fresh four-seat Practice game finishes in 130 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,545 to 4,546
executable buckets and from 9,206 to 9,207 served rows.

This is the third of ten clusters toward 0.90.0. Arbitrary valid Commander
deck support remains in progress.
