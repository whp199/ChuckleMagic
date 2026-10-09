# EDHREC cluster 487 — Non-Phyrexian

Phyrexian Censor's two statics:
- "Each player can't cast more than one non-Phyrexian spell each turn.";
- "Non-Phyrexian creatures enter tapped.".

**Reads.** The one-spell limit of Rule of Law and Archon of Emeria reads
"non-Phyrexian": a Phyrexian spell, one with the Phyrexian type, is not
limited, and the count of spells cast this turn keeps the Phyrexian ones
apart. The refusal and the model seats' rules say "non-Phyrexian". A
non-Phyrexian creature enters tapped at every seat, Phyrexian Censor's
controller's too.

**Validation.** 5 focused tests at three engine seats and the human's:
- the limit and a Phyrexian spell read;
- one Lightning Bolt a turn, a second refused by name, Phyrexian Rager cast
  beside it, and a Phyrexian spell first leaving room for the Bolt;
- Grizzly Bears enters tapped and Phyrexian Rager untapped at each seat.

The browser drive `scripts/drive-keywords-479-488.mjs` (scenario
`keywords-479-488`) adds one flow: with Phyrexian Censor on AI's side, the
human's second Lightning Bolt is refused, and Phyrexian Rager is cast and
enters untapped.

The full suite passes 17,459 tests plus one expected failure across 1,044
files. A fresh four-seat Practice game finishes in 116 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,544 to 4,545
executable buckets and from 9,201 to 9,203 served rows.

This is the ninth of ten clusters toward 0.89.0. Arbitrary valid Commander
deck support remains in progress.
