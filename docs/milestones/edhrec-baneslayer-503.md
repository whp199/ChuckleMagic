# EDHREC cluster 503 — Protection from Demons and from Dragons

Baneslayer Angel: "Flying, first strike, lifelink, protection from Demons
and from Dragons".

**Reads.** Protection from creature types (cluster 271) was already read
off the keyword line and enforced: a Demon or a Dragon can't block it, its
damage to the Angel is prevented, and its abilities can't target it. The
coverage report's keyword-line reader now takes "and from Dragons" as the
continuation it is, and only when the engine reads each named type. With
it, Baneslayer Angel's line is served.

**Validation.** 4 focused tests:
- protection from Demons and from Dragons read off the keyword line;
- neither Shivan Dragon nor Archfiend of Despair can block it;
- the Dragon's damage to it is prevented, Lightning Bolt's is not;
- the Dragon can't target it; Lightning Bolt can.

The browser drive `scripts/drive-keywords-499-508.mjs` (scenario
`keywords-499-508`) adds one flow: Baneslayer Angel blocks AI's Shivan
Dragon; the Dragon's damage is prevented, first strike kills it, and the
human gains 5.

The full suite passes 17,555 tests plus one expected failure across 1,060
files. A fresh four-seat Practice game finishes in 133 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,553 to 4,554
executable buckets and from 9,220 to 9,221 served rows.

This is the fifth of ten clusters toward 0.91.0. Arbitrary valid Commander
deck support remains in progress.
