# EDHREC cluster 492 — Unspent green mana

Omnath, Locus of Mana: "Omnath gets +1/+1 for each unspent green mana you
have."

**Reads.** A self-boost's count (cluster 138's counts a static alone reads)
counts the mana of a colour left in its controller's mana pool, read as the
statics are, so the creature grows and shrinks with the pool. With "Green
mana doesn't empty from your mana pool as steps and phases end" (cluster
146), every line of Omnath is served.

**Validation.** 6 focused tests at every seat:
- Omnath 1/1 with no mana, 4/4 with three green, 2/2 with three red and one
  green;
- another seat's green mana not counted;
- the green mana kept as the step ends, the red emptied, and Omnath still
  3/3.

The browser drive `scripts/drive-keywords-489-498.mjs` (scenario
`keywords-489-498`) adds one flow: with three green mana floating the
human's Omnath shows 4/4, and still does after the step ends.

The full suite passes 17,489 tests plus one expected failure across 1,049
files. A fresh four-seat Practice game finishes in 306 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,546 to 4,547
executable buckets and from 9,207 to 9,208 served rows.

This is the fourth of ten clusters toward 0.90.0. Arbitrary valid Commander
deck support remains in progress.
