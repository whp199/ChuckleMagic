# EDHREC cluster 485 — The fifth card each turn

Alandra, Sky Dreamer: "Whenever you draw your fifth card each turn, Alandra
and Drakes you control each get +X/+X until end of turn, where X is the
number of cards in your hand."

**Reads.** A draw trigger reads its ordinal past the second: the third, the
fourth or the fifth card each turn. A mass pump reads the card by name with
a creature type ("Alandra and Drakes you control"), sized by the cards in
hand as it resolves. With the second-card Drake, every line of Alandra is
served.

**Validation.** 5 focused tests at three engine seats and the human's:
- the pump read with the card's name, its type and the hand count;
- two cards make a Drake; four do nothing more; the fifth gives Alandra and
  the Drake +5/+5 for the five cards in hand, and Grizzly Bears nothing.

The browser drive `scripts/drive-keywords-479-488.mjs` (scenario
`keywords-479-488`) adds one flow: the human casts three Divinations; the
second card makes a Drake, and the fifth gives Alandra and the Drake +6/+6.

The full suite passes 17,446 tests plus one expected failure across 1,042
files. A fresh four-seat Practice game finishes in 274 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,636 to 5,637 served
rows (Alandra, Sky Dreamer); the fixed top 1,000, the presets and the supplied
corpus are unchanged. The top 5,000 goes from 9,199 to 9,200 served rows; its
4,543 executable buckets are unchanged.

This is the seventh of ten clusters toward 0.89.0. Arbitrary valid Commander
deck support remains in progress.
