# EDHREC cluster 484 — A party of eight

Champions from Beyond's Full Party: "Whenever you attack with eight or more
creatures, those creatures get +4/+4 until end of turn."

**Reads.** An attack-count trigger reads counts up to ten ("eight or more
creatures"), where it stopped at five. "Those creatures" are the creatures
that declaration attacked with, as Frontier Warmonger's grant reads them
(cluster 333); each gets +4/+4 until end of turn. A creature that stayed
home is not pumped. With Light Party's scry and draw, every line of the card
is served.

**Validation.** 8 focused tests at three engine seats and the human's:
- Full Party read as a pump of the declaration's attackers;
- eight attackers each get +4/+4, and Light Party still draws a card; seven
  get nothing;
- of nine creatures, the one left home is not pumped.

The browser drive `scripts/drive-keywords-479-488.mjs` (scenario
`keywords-479-488`) adds one flow: the human attacks AI with eight creatures;
Light Party scries 2 and draws, and Full Party gives each +4/+4.

The full suite passes 17,441 tests plus one expected failure across 1,041
files. A fresh four-seat Practice game finishes in 125 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,198 to 9,199
served rows; its 4,543 executable buckets are unchanged.

This is the sixth of ten clusters toward 0.89.0. Arbitrary valid Commander
deck support remains in progress.
