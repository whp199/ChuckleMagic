# EDHREC cluster 520 — Bought back with a land

Constant Mists: "Buyback—Sacrifice a land. (You may sacrifice a land in
addition to any other costs as you cast this spell. If you do, put this
card into your hand as it resolves.) Prevent all combat damage that would
be dealt this turn."

**Reads.** The non-mana buyback is an optional additional cost chosen as
the spell is cast (CR 702.27a, 601.2b), bargain's choice shape (cluster
227): sacrifice a land, or don't. A land tapped for the spell's own mana
may be the one sacrificed (CR 601.2g–h). A cast that sacrificed one carries
buyback's stamp (cluster 214), so the spell returns to its owner's hand as
it resolves; countered, it still goes to the graveyard. The human is asked
and picks the land; an engine seat pays only with a land past its seventh,
giving up a tapped land first and a basic before the rest, and one that
names no choice declines. Reaping the Rewards and Pegasus Stampede share
the line; Walk the Aeons' three Islands and Forbid's discards stay unread.
With its fog, every line of Constant Mists is served.

**Validation.** 11 focused tests at three engine seats:
- the land buyback read as an additional-cost choice, the other non-mana
  buybacks still refused;
- with eight lands an engine seat buys it back with its tapped Forest, the
  Mists returns to its hand and an attacking Craw Wurm deals no damage;
  with seven it keeps its lands and the Mists goes to its graveyard;
- the human is offered both branches and any of their lands, taps both
  lands and sacrifices the Island; countered, a bought-back Mists still
  goes to the graveyard; with no land the buyback is refused;
- Reaping the Rewards bought back gains 2 life and returns to hand.
The cluster 214 test that said a non-mana buyback is not offered now
expects the land buyback as an additional-cost choice.

The browser drive `scripts/drive-keywords-519-528.mjs` (scenario
`keywords-519-528`) adds one flow: attacked by AI's Craw Wurm and Hill
Giant, the human casts Constant Mists, pays buyback by sacrificing Island
(only their lands are offered), the Mists returns to their hand and they
take no combat damage.

The full suite passes 17,749 tests plus one expected failure across 1,077
files. A fresh four-seat Practice game finishes in 114 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,859 to 2,860 executable
buckets (Constant Mists); the fixed top 1,000, the presets and the supplied
corpus are unchanged. The top 5,000 goes from 4,569 to 4,570 executable
buckets and from 9,242 to 9,242 served rows.

This is the second of ten clusters toward 0.93.0. Arbitrary valid Commander
deck support remains in progress.
