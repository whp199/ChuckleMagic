# EDHREC cluster 442 — Artifacts to an opponent's graveyard

Viridian Revel: "Whenever an artifact is put into an opponent's graveyard
from the battlefield, you may draw a card.".

**Reads.** "Is put into an opponent's graveyard from the battlefield" is a
death heard by its listener when an opponent owns the card, as "your
graveyard" (cluster 403) is when the listener owns it: a card goes to its
owner's graveyard, whoever controlled it. An artifact its controller owns,
or an opponent's creature, draws nothing.

**Validation.** 3 focused tests at three engine seats: an opponent's Sol
Ring destroyed draws a card, then its controller's own Sol Ring and an
opponent's Grizzly Bears draw none.

The browser drive `scripts/drive-keywords-439-448.mjs` (scenario
`keywords-439-448`) adds one flow: the human's Shatter destroys AI's Sol
Ring, and the human takes the offered draw.

The full suite passes 17,205 tests plus one expected failure across 999 files.
A fresh four-seat Practice game finishes in 162 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,528 to 4,529
executable buckets and from 9,140 to 9,141 served rows.

Not yet served: Crawling Sensation's land cards put into its controller's
graveyard from anywhere, the first time each turn.

This is the fourth of ten clusters toward 0.85.0. Arbitrary valid Commander
deck support remains in progress.
