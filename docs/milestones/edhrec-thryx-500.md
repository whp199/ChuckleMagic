# EDHREC cluster 500 — Cheaper and uncounterable at five

Two cards' last rows:
- Thryx, the Sudden Storm: "Spells you cast with mana value 5 or greater
  cost {1} less to cast and can't be countered.";
- Privileged Position: "({G/W} can be paid with either {G} or {W}.)".

**Reads.** One sentence, two rules: the spell cost discount by mana value
(It That Heralds the End's, cluster 157), and the can't-be-countered shield
(cluster 133) for its controller's spells of mana value 5 or greater only.
The hybrid reminder printed as a line of its own is a fact about paying the
cost, as the Phyrexian one is (0.8.2), not an effect. With Thryx's flash
and flying and Privileged Position's hexproof, every line of both cards is
served.

**Validation.** 5 focused tests at every seat:
- its controller's Craw Wurm (mana value 6) costs {1} less and can't be
  countered; Grizzly Bears neither; an opponent's Wurm neither;
- the hybrid reminder read as a property.

The browser drive `scripts/drive-keywords-499-508.mjs` (scenario
`keywords-499-508`) adds one flow: beside Thryx the human casts Craw Wurm
for five mana.

The full suite passes 17,537 tests plus one expected failure across 1,057
files. A fresh four-seat Practice game finishes in 189 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,551 to 4,552
executable buckets and from 9,217 to 9,218 served rows.

This is the second of ten clusters toward 0.91.0. Arbitrary valid Commander
deck support remains in progress.
