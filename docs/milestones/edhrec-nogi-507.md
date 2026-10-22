# EDHREC cluster 507 — Becomes a Dragon

Nogi, Draco-Zealot: "Whenever Nogi attacks, if you control three or more
Dragons, until end of turn, Nogi becomes a Dragon with base power and
toughness 5/5 and gains flying."

**Reads.** The self-animation of the creature lands (cluster 344), on a
creature that is one already: its creature types are replaced by Dragon
(CR 205.1b), not added to, and its base power and toughness become 5/5
with flying, until end of turn. "Nogi" names the card itself. With its
Dragon spell discount, every line of Nogi is served.

**Validation.** 3 focused tests at three engine seats: with three Dragons,
attacking Nogi becomes a 5/5 flying Legendary Creature — Dragon; with two,
it stays a 3/3 Kobold Shaman.

The browser drive `scripts/drive-keywords-499-508.mjs` (scenario
`keywords-499-508`) adds one flow: beside three Shivan Dragons the human's
Nogi attacks and becomes a 5/5 flying Dragon.

The full suite passes 17,573 tests plus one expected failure across 1,064
files. A fresh four-seat Practice game finishes in 101 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,224 to 9,225
served rows; its 4,557 executable buckets are unchanged.

This is the ninth of ten clusters toward 0.91.0. Arbitrary valid Commander
deck support remains in progress.
