# EDHREC cluster 499 — Back into the library from the graveyard

Kogla and Yidaro: "{2}{R}{G}, Discard this card: Destroy up to one target
artifact or enchantment. Shuffle this card into your library from your
graveyard, then draw a card."

**Reads.** The card shuffles itself into its owner's library (Beacon of
Unrest's shuffle, cluster 465) from the graveyard its cost discarded it to,
and only while it is still there; the draw comes either way. With its entry
choice of trample and haste or a fight, every line of Kogla and Yidaro is
served.

**Validation.** 9 focused tests at every seat:
- the shuffle from the graveyard read, then the draw;
- discarded, it destroys an opponent's Sol Ring, is shuffled back, and its
  controller draws a card;
- exiled from the graveyard first, it stays in exile, and the draw still
  comes.

The browser drive `scripts/drive-keywords-499-508.mjs` (scenario
`keywords-499-508`) adds one flow: the human discards Kogla and Yidaro,
destroys AI's Sol Ring, shuffles it back and draws a card.

The full suite passes 17,532 tests plus one expected failure across 1,056
files. A fresh four-seat Practice game finishes in 188 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,639 to 5,640 served
rows (Kogla and Yidaro); the fixed top 1,000, the presets and the supplied
corpus are unchanged. The top 5,000 goes from 9,216 to 9,217 served rows; its
4,551 executable buckets are unchanged.

This is the first of ten clusters toward 0.91.0. Arbitrary valid Commander
deck support remains in progress.
