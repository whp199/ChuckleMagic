# EDHREC cluster 474 — A creature made a Treasure

Vraska, Betrayal's Sting: "−2: Target creature becomes a Treasure artifact
with "{T}, Sacrifice this artifact: Add one mana of any color" and loses all
other card types and abilities." With compleated (cluster 473), every line
of Vraska is served.

**Reads.** The permanent stamp of Oko, Thief of Crowns' +1 (0.8.5 S19,
`engine/vanilla.js`): the creature is an artifact — Treasure with the
Treasure's mana ability and nothing else, no power or toughness, its colours
kept, out of combat. Its controller keeps it and may sacrifice it for mana.
The stamp ends when it changes zones: destroyed, it is its printed card in
the graveyard. An engine seat aims it as it aims Oko's +1, at an opponent's
best creature.

**Validation.** 3 focused tests at three engine seats: an opponent's Serra
Angel made a white Treasure artifact, without flying, with one mana
ability, Vraska at 4 loyalty; destroyed, it is a Serra Angel creature card
again.

The browser drive `scripts/drive-keywords-469-478.mjs` (scenario
`keywords-469-478`) adds one flow: the human's −2 turns AI's Grizzly Bears
into a Treasure artifact.

The full suite passes 17,381 tests plus one expected failure across 1,031
files. A fresh four-seat Practice game finishes in 216 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,629 to 5,630 served
rows (Vraska, Betrayal's Sting); the fixed top 1,000, the presets and the
supplied corpus are unchanged. The top 5,000 goes from 9,183 to 9,184 served
rows; its 4,540 executable buckets are unchanged.

This is the sixth of ten clusters toward 0.88.0. Arbitrary valid Commander
deck support remains in progress.
