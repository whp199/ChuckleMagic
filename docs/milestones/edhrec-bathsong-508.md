# EDHREC cluster 508 — Back into the library, and blue mana

The Bath Song's chapter III: "Shuffle any number of target cards from your
graveyard into your library. Add {U}{U}."

**Reads.** Perpetual Timepiece's graveyard shuffle (cluster 439) as one
sentence of a Saga chapter, with fixed mana printed after it: the human
picks the cards as the chapter resolves (none still shuffles), an engine
seat its nonland cards, and the {U}{U} is added after. With its first two
chapters' draw and discard, every line of The Bath Song is served.

**Validation.** 5 focused tests at three engine seats:
- the shuffle read, then the mana;
- an engine seat's Lightning Bolt and Grizzly Bears go back into its
  library, its Island stays, and it adds {U}{U};
- the human picks Lightning Bolt alone and gets {U}{U}.

The browser drive `scripts/drive-keywords-499-508.mjs` (scenario
`keywords-499-508`) adds one flow: chapter III shuffles Lightning Bolt back
into the human's library and adds {U}{U}.

The full suite passes 17,578 tests plus one expected failure across 1,065
files. A fresh four-seat Practice game finishes in 195 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,225 to 9,226
served rows; its 4,557 executable buckets are unchanged.

This is the last of ten clusters toward 0.91.0. Arbitrary valid Commander
deck support remains in progress.
