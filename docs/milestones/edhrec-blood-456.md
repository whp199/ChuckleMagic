# EDHREC cluster 456 — Discard, then draw eight

Blood for the Blood God!: "This spell costs {1} less to cast for each
creature that died this turn. Discard your hand, then draw eight cards.
Blood for the Blood God! deals 8 damage to each opponent. Exile Blood for
the Blood God!".

**Reads.** "Discard your hand, then draw eight cards" is the two
instructions in order, as each is read apart. The discount counts the
creatures that died this turn, any player's (the turn's death count of
cluster 154). The general "for each <noun>" reader had taken "creature"
alone from this sentence and counted the caster's own creatures instead; the
death count is read first now.

**Validation.** 4 focused tests:
- no discount for two creatures on the caster's battlefield, {3} off after
  three deaths;
- the hand discarded, eight cards drawn, 8 damage to each opponent and the
  spell exiled (three engine seats).

The browser drive `scripts/drive-keywords-449-458.mjs` (scenario
`keywords-449-458`) adds one flow: the human discards Grizzly Bears and
Hill Giant, draws eight, deals 8 to each opponent and exiles the spell.

The full suite passes 17,263 tests plus one expected failure across 1,013
files. A fresh four-seat Practice game finishes in 171 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,531 to 4,532
executable buckets and from 9,157 to 9,157 served rows.

Not yet served: Ride the Shoopuf's enchantment that becomes a 7/7 Beast
creature for good, with no duration.

This is the eighth of ten clusters toward 0.86.0. Arbitrary valid Commander
deck support remains in progress.
