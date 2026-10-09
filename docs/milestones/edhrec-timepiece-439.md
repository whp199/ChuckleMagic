# EDHREC cluster 439 — Graveyards shuffled back

Perpetual Timepiece: "{2}, Exile this artifact: Shuffle any number of
target cards from your graveyard into your library.".

**Reads.** The cards are picked as the ability resolves, as Emry's
graveyard pick is (engine/graveyardShuffle.js): a human chooses any number
of the cards in their graveyard, an engine seat its nonland cards. The
chosen cards go into the library together and the library is shuffled;
choosing none still shuffles. "Shuffle up to N target cards from your
graveyard into your library" reads the same, capped at N.

**Validation.** 5 focused tests:
- the shuffle read with "any number" and with a printed count;
- the Timepiece exiled for {2} and its controller's nonland cards shuffled
  in, the Forest left in the graveyard (three engine seats);
- the human shuffling in two of three cards, and choosing none.

The browser drive `scripts/drive-keywords-439-448.mjs` (scenario
`keywords-439-448`) starts with one flow: the human exiles Perpetual
Timepiece for {2} and shuffles Grizzly Bears and Lightning Bolt from their
graveyard into their library; the Forest stays.

The full suite passes 17,189 tests plus one expected failure across 996 files.
A fresh four-seat Practice game finishes in 161 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,622 to 5,623 served
rows; the supplied corpus goes from 559 to 560 served rows; the fixed top
1,000 and the presets are unchanged. The top 5,000 goes from 9,135 to 9,136
served rows; its 4,524 executable buckets are unchanged.

Not yet served: The Bath Song's third chapter, which shuffles the cards and
adds {U}{U}.

This is the first of ten clusters toward 0.85.0. Arbitrary valid Commander
deck support remains in progress.
