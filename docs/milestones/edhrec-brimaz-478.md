# EDHREC cluster 478 — A token that enters blocking

Brimaz, King of Oreskos: "Whenever Brimaz blocks a creature, create a 1/1
white Cat Soldier creature token with vigilance that's blocking that
creature." Its attack trigger was served before; now every line is.

**Reads.** A blocker's own trigger (cluster 440) by the card's name. The
token enters blocking the creature Brimaz blocks, if it is still
attacking: it was never declared as a blocker, so no block trigger fires
for it, and it is last in the attacker's damage order.

**Validation.** 3 focused tests at three engine seats: an attacking Craw
Wurm blocked by Brimaz is blocked by a new Cat Soldier too, and the pair's
4 damage kills it.

The browser drive `scripts/drive-keywords-469-478.mjs` (scenario
`keywords-469-478`) adds one flow: blocking AI's Craw Wurm, Brimaz makes a
Cat Soldier that blocks it too. The drive now plays ten flows, one for each
of clusters 469–478.

The full suite passes 17,403 tests plus one expected failure across 1,035
files. A fresh four-seat Practice game finishes in 287 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,188 to 9,189
served rows; its 4,541 executable buckets are unchanged.

This is the tenth of ten clusters toward 0.88.0. Arbitrary valid Commander
deck support remains in progress.
