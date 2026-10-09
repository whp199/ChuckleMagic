# EDHREC cluster 447 — Lands to the graveyard, once a turn

Crawling Sensation: "Whenever one or more land cards are put into your
graveyard from anywhere for the first time each turn, create a 1/1 green
Insect creature token.".

**Reads.** The graveyard-arrival payoffs of cluster 370 (Crawling
Infestation's Insect "during your turn") read "for the first time each
turn" too: once each turn, on any player's turn, for a batch holding a land
card that reached its controller's own graveyard from anywhere — a mill, a
discard, a sacrifice.

**Validation.** 3 focused tests at three engine seats: on an opponent's
turn Grizzly Bears put into the graveyard makes nothing, the first Forest
an Insect and the second nothing more; the next turn's Forest makes
another.

The browser drive `scripts/drive-keywords-439-448.mjs` (scenario
`keywords-439-448`) adds one flow: the human's upkeep mills two Forests,
and one Insect is created for the batch.

The full suite passes 17,225 tests plus one expected failure across 1,004
files. A fresh four-seat Practice game finishes in 145 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,149 to 9,150
served rows; its 4,529 executable buckets are unchanged.

Not yet served: Yuna, Grand Summoner's counters moved from a permanent put
into a graveyard from the battlefield.

This is the ninth of ten clusters toward 0.85.0. Arbitrary valid Commander
deck support remains in progress.
