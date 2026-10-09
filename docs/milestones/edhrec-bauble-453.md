# EDHREC cluster 453 — A look at a random card

Urza's Bauble: "{T}, Sacrifice this artifact: Look at a card at random in
target player's hand. You draw a card at the beginning of the next turn's
upkeep.".

**Reads.** Mishra's Bauble's private look (cluster 266) reads a card at
random in the target player's hand too: a human is shown that one card in a
view-only choice, never in the log, and an engine seat learns nothing it
acts on. "You draw a card at the beginning of the next turn's upkeep" is
the same delayed draw as "Draw a card …".

**Validation.** 5 focused tests:
- the look and the delayed draw read;
- the Bauble sacrificed, the look logged without naming the card, and the
  draw scheduled (three engine seats);
- a human shown one of the two cards in AI's hand, the hand unchanged.

The browser drive `scripts/drive-keywords-449-458.mjs` (scenario
`keywords-449-458`) adds one flow: the human looks at the Shivan Dragon in
AI's hand in a view-only choice, the upkeep draw is scheduled, and the log
never names it.

The full suite passes 17,248 tests plus one expected failure across 1,010
files. A fresh four-seat Practice game finishes in 129 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,851 to 2,852 executable
buckets and from 5,626 to 5,627 served rows (Urza's Bauble); the fixed top
1,000, the presets and the supplied corpus are unchanged. The top 5,000 goes
from 4,530 to 4,531 executable buckets and from 9,154 to 9,155 served rows.

Not yet served: Underrealm Lich's draw replaced by a look at the top three.

This is the fifth of ten clusters toward 0.86.0. Arbitrary valid Commander
deck support remains in progress.
