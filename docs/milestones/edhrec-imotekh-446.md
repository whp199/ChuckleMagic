# EDHREC cluster 446 — Artifact cards leaving the graveyard

Imotekh the Stormlord: "Phaeron — Whenever one or more artifact cards
leave your graveyard, create two 2/2 black Necron Warrior artifact creature
tokens.".

**Reads.** A batch of cards leaving a graveyard was already one event per
graveyard (cluster 168, "Whenever one or more cards leave your graveyard"),
counting its creature cards; it counts its artifact cards now too, and
"artifact cards" is heard only when the batch held one. A cast from the
graveyard counts the same way.

**Validation.** 3 focused tests at three engine seats: Grizzly Bears
leaving its controller's graveyard makes nothing, Sol Ring two Necron
Warriors, and an opponent's Sol Ring nothing more.

The browser drive `scripts/drive-keywords-439-448.mjs` (scenario
`keywords-439-448`) adds one flow: the human's Regrowth returns Sol Ring
from their graveyard to their hand, and two Necron Warriors are created.

The full suite passes 17,222 tests plus one expected failure across 1,003
files. A fresh four-seat Practice game finishes in 128 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,148 to 9,149
served rows; its 4,529 executable buckets are unchanged.

Not yet served: Crawling Sensation's land cards put into its controller's
graveyard from anywhere, the first time each turn.

This is the eighth of ten clusters toward 0.85.0. Arbitrary valid Commander
deck support remains in progress.
