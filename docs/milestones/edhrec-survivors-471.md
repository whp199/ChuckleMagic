# EDHREC cluster 471 — Stronger against the land-rich

Elturel Survivors: "As long as this creature is attacking, it gets +X/+0,
where X is the number of lands defending player controls."

**Reads.** "This creature is attacking" is a condition of a static (the
conditions of cluster 148). A self-boost sized by a count reads "+X/+0" as
well as "+X/+X", and counts the lands of the player the creature attacks.
Each myriad copy counts its own defending player's lands.

**Fixed.** Myriad's reminder text, "(Whenever this creature attacks, …)",
put an attack trigger of its own on the stack beside the myriad trigger,
for every myriad card. Myriad's trigger is now the only one.

**Validation.** 3 focused tests at three engine seats: Elturel Survivors
attacking a player with three Forests gets +3/+0 with its myriad trigger
alone on the stack, attacking a player with one gets +1/+0, and not
attacking gets nothing.

The browser drive `scripts/drive-keywords-469-478.mjs` (scenario
`keywords-469-478`) adds one flow: the human attacks AI, who controls three
Forests, declines the myriad copies, and the 0/4 shows 3/4 while it
attacks.

The full suite passes 17,357 tests plus one expected failure across 1,028
files. A fresh four-seat Practice game finishes in 117 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,177 to 9,178
served rows; its 4,540 executable buckets are unchanged.

Not yet served: Gimli's Reckless Might's attacking creature that fights up
to one creature; a triggered two-target fight has no announcement yet.

This is the third of ten clusters toward 0.88.0. Arbitrary valid Commander
deck support remains in progress.
