# EDHREC cluster 451 — Gates with different names

Maze's End: "{3}, {T}, Return this land to its owner's hand: Search your
library for a Gate card, put it onto the battlefield, then shuffle. If you
control ten or more Gates with different names, you win the game.".

**Reads.** The cost is the source returning itself (cluster 449). "Ten or
more Gates with different names" counts the Gates its controller controls
once per name, and the win rides the search, read once the fetched Gate is
on the battlefield — a repeated name adds nothing.

**Validation.** 3 focused tests at three engine seats: with nine
Guildgates, fetching Simic Guildgate wins the game and Maze's End is back in
hand; fetching a second Azorius Guildgate does not win.

The browser drive `scripts/drive-keywords-449-458.mjs` (scenario
`keywords-449-458`) adds one flow: the human activates Maze's End beside
nine Guildgates, picks Simic Guildgate from their library, and wins the
game.

The full suite passes 17,240 tests plus one expected failure across 1,008
files. A fresh four-seat Practice game finishes in 94 seconds with zero stalls
or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,624 to 5,625 served
rows (Maze's End); the fixed top 1,000, the presets and the supplied corpus
are unchanged. The top 5,000 goes from 9,152 to 9,153 served rows; its 4,529
executable buckets are unchanged.

Not yet exact: an engine seat fetches the first Gate its search policy
ranks, not necessarily a new name.

This is the third of ten clusters toward 0.86.0. Arbitrary valid Commander
deck support remains in progress.
