# EDHREC cluster 469 — The Mind Sculptor

Jace, the Mind Sculptor's last two abilities:
- "+2: Look at the top card of target player's library. You may put that
  card on the bottom of that player's library.";
- "−12: Exile all cards from target player's library, then that player
  shuffles their hand into their library.".
Its 0 (Brainstorm) is served since cluster 464.

**Choice.** The +2 is Mishra's Bauble's look (cluster 266) with a choice
after it: the human sees the card and may pick it to put it on the bottom.
An engine seat puts an opponent's nonland card on the bottom; on its own
library, a land once it has five, or a spell it is more than two lands from
casting. The log says whether the card moved and never names it.

**Reads.** The −12 aims at a player as a mill does. The library is exiled
face up; the hand goes in unnamed, and the library is shuffled.

**Validation.** 10 focused tests at three engine seats:
- the +2 putting an opponent's Shivan Dragon on the bottom, loyalty 5, the
  card never named;
- the +2 on its own library leaving a needed land on top;
- the human's choice, both ways;
- the −12 exiling an opponent's library and shuffling their hand in, the
  hand's cards never named.

The browser driver `scripts/drive-keywords-469-478.mjs` (scenario
`keywords-469-478`) starts with one flow: the human's +2 puts the Shivan
Dragon from the top of AI's library on the bottom.

The full suite passes 17,348 tests plus one expected failure across 1,026
files. A fresh four-seat Practice game finishes in 148 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,174 to 9,176
served rows; its 4,539 executable buckets are unchanged.

This is the first of ten clusters toward 0.88.0. Arbitrary valid Commander
deck support remains in progress.
